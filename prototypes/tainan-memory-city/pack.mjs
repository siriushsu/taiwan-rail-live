// 第二段（node --max-old-space-size=8000 pack.mjs）：街廓、用地、樹、標線、路口、路燈、車輛、平交道、陸橋，連同建物打包成分塊的 Int16 資料流。
import {WORK,TRACE,tool,snap,osm,world,area,inPoly,dSeg} from './lib.mjs';import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto';
const T0=Date.now(),log=(...a)=>console.log(((Date.now()-T0)/1000).toFixed(1)+'s',...a);
const {loops,dp}=await tool('raster.mjs');const M=await tool('mosaic.mjs');
const G=.5,X0=-960,Y0=-8000,X1=4160,Y1=4480,NX=(X1-X0)/G,NY=(Y1-Y0)/G,TILE=320,TC=TILE/G;
const rd=n=>new Uint8Array(fs.readFileSync(`${WORK}/${n}.u8`));const ROAD=rd('ROAD'),RAIL=rd('RAIL'),LAND=rd('LAND'),OCC=rd('OCC'),COV=rd('COV'),IN=rd('IN');
const get=(m,x,y)=>{const i=Math.floor((x-X0)/G),j=Math.floor((y-Y0)/G);return i<0||j<0||i>=NX||j>=NY?0:m[j*NX+i];};
const {list,CUTS,FS}=JSON.parse(fs.readFileSync(WORK+'/stage1.json','utf8'));const d=snap('2026-10-16'),rails=d.rails.map(r=>r.coordinates.map(world)),W=osm();
const hash=(x,y)=>{let h=Math.imul(Math.round(x*7)^0x9e37,0x85ebca6b)^Math.imul(Math.round(y*13)^0xc2b2,0xc2b2ae35);h^=h>>>13;h=Math.imul(h,0x27d4eb2f);return((h^h>>>15)>>>0)/4294967296;};
let sd=20261227;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
const O=[120.21295,22.99681],sx=111320*Math.cos(O[1]*Math.PI/180),toPx=(x,y)=>M.llToPx(y/111320+O[1],x/sx+O[0]);
const photo=fs.readFileSync(TRACE+'/photo.raw');
const TX=NX/TC,TY=NY/TC,tiles=[];for(let j=0;j<TY;j++)for(let i=0;i<TX;i++){let n=0;for(let b=0;b<TC;b+=8)for(let a=0;a<TC;a+=8)n+=IN[(j*TC+b)*NX+i*TC+a];if(n)tiles.push({i,j,x:X0+(i+.5)*TILE,y:Y0+(j+.5)*TILE,blocks:[],over:[],ground:[],rail:[],bld:[],trees:[],lines:[],zebra:[],stop:[],lamps:[],poles:[],signals:[],cars:[]});}
const at=new Map(tiles.map(t=>[t.i+','+t.j,t])),tileOf=(x,y)=>at.get(Math.floor((x-X0)/TILE)+','+Math.floor((y-Y0)/TILE));
// ── 多邊形：遮罩描邊（角點在格線上），y 向上，外圈逆時針、洞順時針
// 簡化時固定住「離開塊邊」的那幾個點，相鄰兩塊的切口才對得起來
const open=(p,eps)=>{const keep=new Set([0,p.length-1]),st=[[0,p.length-1]];while(st.length){const [a,b]=st.pop();if(b<=a+1)continue;const A=p[a],B=p[b],L=Math.hypot(B[0]-A[0],B[1]-A[1]);let m=-1,w=eps;for(let i=a+1;i<b;i++){const e=L?Math.abs((B[0]-A[0])*(A[1]-p[i][1])-(A[0]-p[i][0])*(B[1]-A[1]))/L:Math.hypot(p[i][0]-A[0],p[i][1]-A[1]);if(e>w){w=e;m=i;}}if(m>=0){keep.add(m);st.push([a,m],[m,b]);}}return p.filter((_,i)=>keep.has(i));};
function simplify(p,eps,edge){const n=p.length,A=[];for(let i=0;i<n;i++)if(edge(p[i])&&!(edge(p[(i+1)%n])&&edge(p[(i+n-1)%n])&&(p[(i+1)%n][0]-p[i][0])*(p[i][1]-p[(i+n-1)%n][1])===(p[(i+1)%n][1]-p[i][1])*(p[i][0]-p[(i+n-1)%n][0])))A.push(i);if(A.length<2)return dp(p,eps);
 const out=[];for(let k=0;k<A.length;k++){const a=A[k],b=A[(k+1)%A.length],c=[];for(let i=a;;i=(i+1)%n){c.push(p[i]);if(i===b&&c.length>1)break;}out.push(...open(c,eps).slice(0,-1));}return out;}
function trace(t,ok,eps,min,minHole=min){const ox=t.i*TC,oy=t.j*TC,isIn=(x,y)=>x>=0&&y>=0&&x<TC&&y<TC&&ok((oy+y)*NX+ox+x);const raw=loops(isIn,-1,-1,TC,TC).map(p=>({p,a:area(p)}));
 const lim=TC,edge=v=>v[0]===0||v[1]===0||v[0]===lim||v[1]===lim;
 const rings=[];for(const r of raw){const A=Math.abs(r.a)*G*G;if(A<(r.a>0?min:minHole))continue;const q=simplify(r.p,eps,edge);if(q.length<3)continue;rings.push({p:q,a:r.a});}
 // loops() 的座標 y 向下為正；這裡 y 本來就向上，外圈面積正＝逆時針
 const outer=rings.filter(r=>r.a>0).sort((a,b)=>a.a-b.a),out=outer.map(r=>({p:r.p,a:r.a*G*G,h:[]}));
 for(const h of rings.filter(r=>r.a<0)){const q=h.p[0];const k=out.find(o=>o.a>Math.abs(h.a)*G*G&&inPoly([q[0]+.01,q[1]+.01],o.p));if(k)k.h.push(h.p);}
 const conv=p=>p.map(([x,y])=>[t.x-TILE/2+x*G,t.y-TILE/2+y*G]);return out.map(o=>({a:o.a,p:conv(o.p),h:o.h.map(conv)}));}
const NEUTRAL=[196,190,177];
for(const t of tiles){
 const base=n=>IN[n]&&!ROAD[n]&&!RAIL[n];
 for(const b of trace(t,base,1.25,5,8)){
  let R=0,Gc=0,B=0,n=0;const xs=b.p.map(q=>q[0]),ys=b.p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),st=Math.max(1,Math.sqrt(b.a/300));
  for(let y=y0;y<y1;y+=st)for(let x=x0;x<x1;x+=st){if(!inPoly([x,y],b.p)||!get(COV,x,y)||get(OCC,x,y))continue;const [px,py]=toPx(x,y),i=((py|0)*M.W+(px|0))*4;R+=photo[i];Gc+=photo[i+1];B+=photo[i+2];n++;}
  const c=b.p[0],k=hash(c[0],c[1])*14-7,mix=n>6?[R/n,Gc/n,B/n].map((v,i)=>v*.5+NEUTRAL[i]*.5):NEUTRAL.map(v=>v+k);
  const flag=(a,q)=>{const l=Math.hypot(q[0]-a[0],q[1]-a[1])||1,nx=(q[1]-a[1])/l,ny=-(q[0]-a[0])/l,m=[(a[0]+q[0])/2+nx*.8,(a[1]+q[1])/2+ny*.8];
   const ex=v=>Math.abs(Math.abs(v)-TILE/2)<.01;if((ex(a[0]-t.x)&&Math.abs(a[0]-q[0])<.01)||(ex(a[1]-t.y)&&Math.abs(a[1]-q[1])<.01))return 0;if(!get(IN,...m))return 4;if(get(RAIL,...m))return 3;const r=get(ROAD,...m);return r===3?5:r===2?2:1;};
  t.blocks.push({c:mix.map(v=>Math.max(0,Math.min(255,Math.round(v)))),r:[b.p,...b.h].map(p=>p.map((q,i)=>[...q,flag(q,p[(i+1)%p.length])]))});}
 for(const k of [1,2,3,4,5,6])for(const b of trace(t,n=>IN[n]&&LAND[n]===k&&!ROAD[n]&&!RAIL[n],1.4,k===1?20:30,20))t.over.push({k,r:[b.p,...b.h]});
 let cut=false,full=true;for(let b=0;b<TC;b+=1)for(let a=0;a<TC;a+=1){const n=(t.j*TC+b)*NX+t.i*TC+a;if(ROAD[n]===3)cut=true;if(!IN[n])full=false;if(cut&&!full)break;}
 if(full&&!cut){const h=TILE/2;t.ground.push([[[t.x-h,t.y-h],[t.x+h,t.y-h],[t.x+h,t.y+h],[t.x-h,t.y+h]]]);}else for(const b of trace(t,n=>IN[n]&&ROAD[n]!==3,1.2,4,4))t.ground.push([b.p,...b.h]);
 for(const b of trace(t,n=>IN[n]&&RAIL[n]&&ROAD[n]!==3,1.2,4,4))t.rail.push([b.p,...b.h]);}
log('blocks',tiles.length,'tiles',tiles.reduce((s,t)=>s+t.blocks.length,0),'verts',tiles.reduce((s,t)=>s+t.blocks.reduce((u,b)=>u+b.r.reduce((v,r)=>v+r.length,0),0),0),'overlays',tiles.reduce((s,t)=>s+t.over.length,0));
// ── 建物
const palette=list.filter(b=>b.rgb).map(b=>b.rgb);let kc=[0,0,0];
for(const b of list){const t=tileOf(...b.c);if(!t)continue;const p=b.p,n=p.length,R=hash(b.c[0],b.c[1]);const rgb=b.rgb||palette[Math.floor(hash(b.c[1],b.c[0])*palette.length)];
 const kinds=p.map((a,i)=>{const q=p[(i+1)%n],l=Math.hypot(q[0]-a[0],q[1]-a[1])||1,nx=(q[1]-a[1])/l,ny=-(q[0]-a[0])/l;let party=0,street=false;for(const f of [.25,.5,.75]){const m=[a[0]+(q[0]-a[0])*f,a[1]+(q[1]-a[1])*f];for(const e of [.9,1.5]){const z=[m[0]+nx*e,m[1]+ny*e];if(get(OCC,...z)&&!inPoly(z,p)){party++;break;}}for(const e of [1.2,2.4,3.6,5])if(get(ROAD,m[0]+nx*e,m[1]+ny*e))street=true;}const k=party>=2?0:street&&l>=2.4&&!b.b?2:1;kc[k]++;return k;});
 // 造型：0 街屋（鐵窗）、1 公寓（陽台）、2 大樓（橫帶窗）、3 廠房／鐵皮
 const fl=(b.h-b.b)/3.3,style=b.a>1500&&fl<4.5?3:b.a>700&&fl>4.5||fl>11?2:fl>5.6||(b.a>260&&fl>3.4)?1:R<.1&&fl<2.3?3:0;
 t.bld.push({src:b.src,h:b.h,b:b.b,rgb,style,p,kinds});}
log('buildings',tiles.reduce((s,t)=>s+t.bld.length,0),'walls',kc);
// ── 樹：描圖範圍用正射影像的樹冠，其餘依用地與行道樹
const trees=[];
{const WW=M.W,HH=M.H,N=WW*HH,mask=new Uint8Array(N);for(let i=0;i<N;i++){const r=photo[i*4],g=photo[i*4+1],b=photo[i*4+2],s=r+g+b;if(g-r>=10&&s<345&&b-g<16&&s>60)mask[i]=1;}
 const inv=(x,y)=>{const [la,lo]=M.pxToLL(x+.5,y+.5);return world([lo,la]);};
 for(let y=0;y<HH;y++)for(let x=0;x<WW;x++){const i=y*WW+x;if(!mask[i])continue;const q=inv(x,y);if(!get(COV,...q)||get(OCC,...q)||get(RAIL,...q)||ROAD[(Math.floor((q[1]-Y0)/G))*NX+Math.floor((q[0]-X0)/G)]===3)mask[i]=0;}
 const er=m=>{const o=new Uint8Array(N);for(let y=1;y<HH-1;y++)for(let x=1;x<WW-1;x++){const i=y*WW+x;if(m[i]&&m[i-1]&&m[i+1]&&m[i-WW]&&m[i+WW])o[i]=1;}return o;},dl=m=>{const o=new Uint8Array(m);for(let y=1;y<HH-1;y++)for(let x=1;x<WW-1;x++){const i=y*WW+x;if(!m[i]&&(m[i-1]||m[i+1]||m[i-WW]||m[i+WW]))o[i]=1;}return o;};
 let m2=mask;for(let k=0;k<4;k++)m2=er(m2);for(let k=0;k<4;k++)m2=dl(m2);
 const D=new Float32Array(N);for(let i=0;i<N;i++)D[i]=m2[i]?1e6:0;
 for(let y=1;y<HH-1;y++)for(let x=1;x<WW-1;x++){const i=y*WW+x;if(D[i])D[i]=Math.min(D[i],D[i-1]+1,D[i-WW]+1,D[i-WW-1]+1.41,D[i-WW+1]+1.41);}
 for(let y=HH-2;y>0;y--)for(let x=WW-2;x>0;x--){const i=y*WW+x;if(D[i])D[i]=Math.min(D[i],D[i+1]+1,D[i+WW]+1,D[i+WW+1]+1.41,D[i+WW-1]+1.41);}
 const cand=[];for(let i=0;i<N;i++)if(D[i]>=6)cand.push(i);cand.sort((a,b)=>D[b]-D[a]);const gr=new Map(),cell=40;
 for(const i of cand){const x=i%WW,y=(i/WW)|0,r=Math.min(D[i],20),cx=(x/cell)|0,cy=(y/cell)|0;let ok=true;for(let a=-1;a<=1&&ok;a++)for(let b=-1;b<=1&&ok;b++)for(const t of gr.get((cx+a)*1e5+cy+b)||[])if(Math.hypot(t[0]-x,t[1]-y)<(t[2]+r)*.7){ok=false;break;}if(!ok)continue;
  const q=inv(x,y);if(get(ROAD,...q)&&[[4,0],[-4,0],[0,4],[0,-4]].every(([u,v])=>get(ROAD,q[0]+u,q[1]+v)))continue;const k=cx*1e5+cy;if(!gr.has(k))gr.set(k,[]);gr.get(k).push([x,y,r]);trees.push([...q,Math.max(1.5,r*.27*1.12)]);}}
const traced=trees.length;const tg=new Map(),tk=(x,y)=>Math.floor(x/12)+','+Math.floor(y/12);const freeTree=(x,y,r)=>{if(!get(IN,x,y)||get(COV,x,y)||get(ROAD,x,y)||get(RAIL,x,y))return false;for(const [u,v] of [[0,0],[r*.6,0],[-r*.6,0],[0,r*.6],[0,-r*.6]])if(get(OCC,x+u,y+v)||get(LAND,x+u,y+v)===2)return false;const cx=Math.floor(x/12),cy=Math.floor(y/12);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const t of tg.get((cx+a)+','+(cy+b))||[])if(Math.hypot(t[0]-x,t[1]-y)<(t[2]+r)*.75)return false;return true;};
const add=(x,y,r)=>{if(!freeTree(x,y,r))return false;const k=tk(x,y);if(!tg.has(k))tg.set(k,[]);tg.get(k).push([x,y,r]);trees.push([x,y,r]);return true;};
for(const w of W)if(w.t.natural==='tree_row')for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=3;s<L;s+=6.5)add(a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L,2+hash(s,a[0])*1.1);}
for(let j=0;j<NY;j+=9)for(let i=0;i<NX;i+=9){const n=j*NX+i;if(!IN[n]||COV[n]||OCC[n]||ROAD[n]||RAIL[n])continue;const k=LAND[n],p=k===1?.055:k===7?.03:k===0?.012:k===8?.01:k===4?.0015:k===3?.002:k===6?.003:0;const x=X0+(i+hash(i,j)*8)*G,y=Y0+(j+hash(j,i)*8)*G,c=.55+.9*(Math.sin(x*.021+3)*Math.sin(y*.017)+1)/2;if(rnd()<p*c)add(x,y,1.7+rnd()*2.3);}
for(const t of trees){const q=tileOf(t[0],t[1]);if(q)q.trees.push(t);}
log('trees',trees.length,'from photo',traced);
// ── 道路：路口、標線、斑馬線、路燈、電桿、車
const RW={trunk:11,primary:15,secondary:12,tertiary:9.5,unclassified:7.5,residential:6.4,living_street:5,trunk_link:7,primary_link:7,secondary_link:7,tertiary_link:6.5};const OW={trunk:11,primary:11,secondary:10,tertiary:7.4};
const major=new Set(['trunk','primary','secondary','tertiary','primary_link','secondary_link','trunk_link']);
const width=t=>{const n=parseInt(t.lanes,10);return n>0?n*3.3+1.2:(t.oneway==='yes'&&OW[t.highway])||RW[t.highway];};
const up=w=>w.t.bridge&&w.t.bridge!=='no',down=w=>w.t.tunnel&&w.t.tunnel!=='no';const net=W.filter(w=>RW[w.t.highway]&&w.p.length>1&&!up(w)&&!down(w));
const key=c=>c[0]+','+c[1],node=new Map();for(const w of net)w.c.forEach((c,i)=>{const k=key(c);if(!node.has(k))node.set(k,[]);node.get(k).push([w,i]);});
const arms=k=>node.get(k).flatMap(([w,i])=>[[w,i,1],[w,i,-1]].filter(([w,i,s])=>i+s>=0&&i+s<w.p.length));
const junc=new Map();for(const [k,l] of node){const a=arms(k);if(a.length>=3)junc.set(k,{a,maj:a.filter(([w])=>major.has(w.t.highway)).length,p:l[0][0].p[l[0][1]],r:Math.max(...a.map(([w])=>width(w.t)))/2});}
const jl=[...junc.values()],jg=new Map();for(const q of jl){const k=Math.floor(q.p[0]/40)+','+Math.floor(q.p[1]/40);if(!jg.has(k))jg.set(k,[]);jg.get(k).push(q);}
const nearJ=(x,y,pad,m=1)=>{const cx=Math.floor(x/40),cy=Math.floor(y/40);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const q of jg.get((cx+a)+','+(cy+b))||[])if(q.maj>=m&&Math.hypot(q.p[0]-x,q.p[1]-y)<q.r+pad)return true;return false;};
const road=(x,y)=>{const r=get(ROAD,x,y);return r&&r!==3&&!get(RAIL,x,y)&&get(IN,x,y);};
const probe=(x,y,nx,ny,max=17)=>{let s=.5;while(s<max&&road(x+nx*s,y+ny*s))s+=.5;return s-.5;};
const walk=(w,i,s,dist)=>{let k=i,r=dist;while(k+s>=0&&k+s<w.p.length){const a=w.p[k],b=w.p[k+s],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(r<=l&&l>0)return{x:a[0]+(b[0]-a[0])*r/l,y:a[1]+(b[1]-a[1])*r/l,ux:(b[0]-a[0])/l,uy:(b[1]-a[1])/l};r-=l;k+=s;}return null;};
const zs=[];let zb=0;
for(const q of jl){if(q.maj<3||q.a.length<3)continue;for(const [w,i,s] of q.a){if(!major.has(w.t.highway)&&w.t.highway!=='unclassified'&&w.t.highway!=='residential')continue;const wd=width(w.t);let hit=null;for(let e=3;e<30;e+=1){const o=walk(w,i,s,e);if(!o)break;if(!road(o.x,o.y))break;const l=probe(o.x,o.y,-o.uy,o.ux),r=probe(o.x,o.y,o.uy,-o.ux);if(l+r<wd*1.35+3.5&&l+r>4){hit={...o,l,r,e};break;}}
  if(!hit)continue;const o=walk(w,i,s,hit.e+2.2);if(!o||!road(o.x,o.y))continue;const l=probe(o.x,o.y,-o.uy,o.ux),r=probe(o.x,o.y,o.uy,-o.ux);if(l+r<4||l+r>32)continue;const cx=o.x-o.uy*(l-r)/2,cy=o.y+o.ux*(l-r)/2;if(zs.some(z=>Math.hypot(z[0]-cx,z[1]-cy)<7))continue;zs.push([cx,cy]);const t=tileOf(o.x,o.y);if(!t)continue;t.zebra.push([o.x,o.y,o.ux,o.uy,l-.35,r-.35]);zb++;
  // 往路口開的車道：右側通行。單行道看方向，雙向道取右半（從路口往外看是左手邊）
  const one=w.t.oneway==='yes',inbound=one?s===-1:true;if(inbound&&major.has(w.t.highway)){const L=one?l:Math.min(l,(l+r)/2),lo=one?-r+.3:(l-r)/2+.2;t.stop.push([o.x+o.ux*3.1,o.y+o.uy*3.1,o.ux,o.uy,l-.35,lo]);t.signals.push([o.x+o.ux*2.6-o.uy*(l+.7),o.y+o.uy*2.6+o.ux*(l+.7),Math.atan2(-o.uy,-o.ux)]);}}}
let nl=0;const line=(ty,pts)=>{ // 依塊切開
 let cur=[],ct=null;const flush=()=>{if(cur.length>1&&ct){const q=dp2(cur);ct.lines.push([ty,q]);nl++;}cur=[];};for(const p of pts){if(!p){flush();ct=null;continue;}const t=tileOf(...p);if(t!==ct){const l=cur.at(-1);flush();ct=t;if(l)cur=[l];}cur.push(p);}flush();};
const dp2=p=>{const keep=new Set([0,p.length-1]);const run=(a,b)=>{if(b<=a+1)return;const A=p[a],B=p[b],L=Math.hypot(B[0]-A[0],B[1]-A[1])||1;let m=-1,w=.12;for(let i=a+1;i<b;i++){const e=Math.abs((B[0]-A[0])*(A[1]-p[i][1])-(A[0]-p[i][0])*(B[1]-A[1]))/L;if(e>w){w=e;m=i;}}if(m>=0){keep.add(m);run(a,m);run(m,b);}};run(0,p.length-1);return p.filter((_,i)=>keep.has(i));};
const samp=(w,st)=>{const out=[];let carry=0;for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;for(let s=carry;s<L;s+=st)out.push({x:a[0]+(b[0]-a[0])*s/L,y:a[1]+(b[1]-a[1])*s/L,ux:(b[0]-a[0])/L,uy:(b[1]-a[1])/L});carry=(st-(L-carry)%st)%st;}return out;};
let lamps=0,cars=0,poles=0;const used=[];const clearSpot=(x,y,r)=>!used.some(u=>Math.hypot(u[0]-x,u[1]-y)<r);
const railNear=(x,y,r)=>{for(let a=-r;a<=r;a+=3)for(let b=-r;b<=r;b+=3)if(get(RAIL,x+a,y+b))return true;return false;};
for(const w of net){const h=w.t.highway,mj=major.has(h),one=w.t.oneway==='yes',S2=samp(w,2),n=parseInt(w.t.lanes,10)||(one?(h==='primary'||h==='trunk'?3:2):h==='primary'?4:2),wd=width(w.t);
 if(mj){const off=(o)=>S2.map(q=>{const x=q.x-q.uy*o,y=q.y+q.ux*o;return road(x,y)&&!nearJ(x,y,3.4,2)?[x,y]:null;});
  if(!one)line(n>=2&&!/tertiary/.test(h)||n>=4?0:1,off(0));const lw=Math.min(3.4,(wd-1)/n);
  if(one)for(let k=1;k<n;k++)line(2,off((k-n/2)*lw));else for(let k=1;k<Math.floor(n/2);k++)for(const s of [1,-1])line(2,off(s*k*lw));}
 let acc=8,side=1;for(const q of S2){acc+=2;if(acc<(mj?34:42))continue;side=-side;const s=mj?side:1,l=probe(q.x,q.y,-q.uy*s,q.ux*s);if(l>=15||l<1.4)continue;const x=q.x-q.uy*s*(l+.7),y=q.y+q.ux*s*(l+.7);if(get(OCC,x,y)||get(RAIL,x,y)||get(ROAD,x,y)||!get(IN,x,y))continue;acc=0;const t=tileOf(x,y);if(!t)continue;(mj?t.lamps:t.poles).push([x,y,Math.atan2(-q.ux*s,q.uy*s)]);mj?lamps++:poles++;}
 // 車：右側通行；主要道路多、巷子少，巷子的車靠邊停
 let gap=6+hash(w.p[0][0],w.p[0][1])*20;for(const q of S2){gap-=2;if(gap>0)continue;const R=hash(q.x,q.y),dir=one?1:R<.5?1:-1,o=one?-((Math.floor(hash(q.y,q.x)*n)+.5-n/2)*Math.min(3.4,(wd-1)/n)):-dir*(mj?(n>=4?(R*10%1<.5?1.7:5):Math.min(2.6,wd/4)):wd/2-1.15);const x=q.x-q.uy*o,y=q.y+q.ux*o,yaw=Math.atan2(q.uy*dir,q.ux*dir);gap=mj?(h==='tertiary'?18:12)+R*30:26+R*90;
  if(!road(x,y)||!road(x+q.ux*2.6-q.uy*.8,y+q.uy*2.6+q.ux*.8)||!road(x-q.ux*2.6+q.uy*.8,y-q.uy*2.6-q.ux*.8)||nearJ(x,y,mj?2:4,mj?2:0)||railNear(x,y,9)||get(OCC,x,y))continue;const t=tileOf(x,y);if(!t||t.cars.some(c=>Math.hypot(c[0]-x,c[1]-y)<6.2))continue;t.cars.push([x,y,yaw,Math.floor(hash(x,yaw)*100)]);cars++;}}
log('zebra',zb,'lines',nl,'lamps',lamps,'poles',poles,'cars',cars,'signals',tiles.reduce((s,t)=>s+t.signals.length,0));
// ── 平交道、陸橋
const hit=(a,b,c,e)=>{const r=[b[0]-a[0],b[1]-a[1]],s=[e[0]-c[0],e[1]-c[1]],x=r[0]*s[1]-r[1]*s[0];if(Math.abs(x)<1e-9)return null;const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/x,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/x;return t>=0&&t<=1&&u>=0&&u<=1?[a[0]+r[0]*t,a[1]+r[1]*t]:null;};
const railX=p=>{const out=[];for(const r of rails)for(let i=1;i<p.length;i++)for(let j=1;j<r.length;j++){const q=hit(p[i-1],p[i],r[j-1],r[j]);if(q){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);out.push({q,u:[(p[i][0]-p[i-1][0])/l,(p[i][1]-p[i-1][1])/l]});}}return out;};
const crossings=[];for(const w of net.concat(W.filter(w=>w.t.highway==='service'&&!up(w)&&!down(w)&&w.id===108037263))){const h=railX(w.p);if(h.length<4||!get(IN,...h[0].q))continue;const c=[0,1].map(k=>h.reduce((s,o)=>s+o.q[k],0)/h.length),u=h[0].u;const wd=width(w.t)||5;const same=crossings.find(q=>Math.hypot(q.c[0]-c[0],q.c[1]-c[1])<16);if(same){const o=(c[0]-same.c[0])*-same.u[1]+(c[1]-same.c[1])*same.u[0];same.lo=Math.min(same.lo,o-wd/2);same.hi=Math.max(same.hi,o+wd/2);continue;}crossings.push({n:w.t.name||'',c,u,lo:-wd/2,hi:wd/2});}
const CX=crossings.map(q=>({n:q.n,x:+(q.c[0]-q.u[1]*(q.lo+q.hi)/2).toFixed(2),y:+(q.c[1]+q.u[0]*(q.lo+q.hi)/2).toFixed(2),a:+Math.atan2(q.u[1],q.u[0]).toFixed(4),w:+(q.hi-q.lo).toFixed(1)}));
log('crossings',CX.map(c=>c.n+'@'+(c.y|0)+' w'+c.w).join(' '));
const decks=[],BW=W.filter(w=>up(w)&&RW[w.t.highway]&&w.p.some(q=>get(IN,...q)));const endK=w=>[key(w.c[0]),key(w.c.at(-1))],cnt=new Map();for(const w of BW)for(const k of endK(w))cnt.set(k,(cnt.get(k)||0)+1);
const L=p=>p.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-p[i][0],b[1]-p[i][1]),0);
// 沿著接在橋頭的同名平面道路往外延伸 need 公尺，當引道
const approach=(w,atEnd,need)=>{const out=[];let k=key(atEnd?w.c.at(-1):w.c[0]),left=need,last=w;while(left>1){const n=W.find(q=>q!==last&&!up(q)&&!down(q)&&RW[q.t.highway]&&q.t.name&&q.t.name===w.t.name&&(key(q.c[0])===k||key(q.c.at(-1))===k));if(!n)break;const f=key(n.c[0])===k,p=f?n.p:n.p.slice().reverse();for(let i=1;i<p.length&&left>1;i++){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;const t=Math.min(1,left/l);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);left-=l;}k=key(f?n.c.at(-1):n.c[0]);last=n;}return out;};
const along=(p,q)=>{let a=0;for(let i=1;i<p.length;i++){const f=p[i-1],g=p[i],l=Math.hypot(g[0]-f[0],g[1]-f[1]);if(dSeg(q,f,g)<.1)return a+Math.hypot(q[0]-f[0],q[1]-f[1]);a+=l;}return a;};
for(const w0 of BW){if(L(w0.p)<60)continue;const w={...w0},x0=railX(w.p);if(x0.length&&w.id!==413128684){const s=x0.map(h=>along(w.p,h.q)),n=L(w.p),a=approach(w0,false,78-(Math.min(...s)-9)),b=approach(w0,true,78-(n-Math.max(...s)-9));w.p=[...a.reverse(),...w.p,...b];}const len=L(w.p),x=railX(w.p),e=endK(w);const main=x.length>0,ramp=/東門/.test(w.t.name||'')&&!main;if(!main&&!ramp)continue;
 const zAt=s=>{const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};if(w.id===413128684){const crest=len*.82;return s<crest-14?7.6*(s/(crest-14)*.45+smooth(s/(crest-14))*.55):s<crest+7?7.6:7.6+(5.2-7.6)*(s-crest-7)/(len-crest-7);}
  if(ramp){const t=cnt.get(e[0])>1?1-s/len:s/len;return 5.2*(t*.5+smooth(t)*.5);}
  // 橋頂平段蓋住所有股道，兩側各多 9 公尺
  const at=x.map(h=>along(w.p,h.q)),up1=Math.min(150,Math.max(20,Math.min(...at)-9)),up2=Math.min(150,Math.max(20,len-Math.max(...at)-9));return 7.6*Math.min(smooth(s/up1)*.5+Math.min(1,s/up1)*.5,smooth((len-s)/up2)*.5+Math.min(1,(len-s)/up2)*.5);};
 const P=[];let s0=0;for(let i=1;i<w.p.length;i++){const f=w.p[i-1],g=w.p[i],l=Math.hypot(g[0]-f[0],g[1]-f[1]),n=Math.max(1,Math.ceil(l/9));for(let k=0;k<n;k++){const s=s0+l*k/n;P.push([f[0]+(g[0]-f[0])*k/n,f[1]+(g[1]-f[1])*k/n,zAt(s)]);}s0+=l;}P.push([...w.p.at(-1),zAt(len)]);const inside=P.filter(q=>get(IN,q[0],q[1]));if(inside.length<2)continue;
 decks.push({n:w.t.name||'',w:w.id===413128684?11.2:ramp?6.6:w.t.highway==='tertiary'?7.6:w.t.highway==='trunk'?10.5:10.4,two:w.t.oneway!=='yes',p:inside.flatMap(q=>q.map(v=>+v.toFixed(2)))});}
log('decks',decks.map(q=>q.n+' '+q.p.length/3).join(', '));
// ── 橋面與引道所在的位置：拿掉會從橋面穿出來的房子、樹、桿子與地面的車
const deckAt=new Map();for(const d of decks){const p=[];for(let i=0;i<d.p.length;i+=3)p.push(d.p.slice(i,i+3));for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=Math.ceil(l),h=d.w/2+.8;for(let k=0;k<=n;k++)for(let o=-h;o<=h;o+=.8){const t=k/n,x=a[0]+(b[0]-a[0])*t-(b[1]-a[1])/l*o,y=a[1]+(b[1]-a[1])*t+(b[0]-a[0])/l*o,z=a[2]+(b[2]-a[2])*t,c=Math.floor(x)+','+Math.floor(y);if(z>.15)deckAt.set(c,Math.min(deckAt.get(c)??99,z));}}}
const deckZ=(x,y)=>deckAt.get(Math.floor(x)+','+Math.floor(y)),hitDeck=b=>{const xs=b.p.map(q=>q[0]),ys=b.p.map(q=>q[1]);for(let x=Math.floor(Math.min(...xs));x<=Math.max(...xs);x++)for(let y=Math.floor(Math.min(...ys));y<=Math.max(...ys);y++){const z=deckZ(x+.5,y+.5);if(z!==undefined&&b.h>z-1.4&&inPoly([x+.5,y+.5],b.p))return true;}return b.p.some(q=>{const z=deckZ(...q);return z!==undefined&&b.h>z-1.4;});};
const cleared={bld:0,trees:0,lamps:0,poles:0,cars:0};for(const t of tiles){const keep=(k,f)=>{const n=t[k].length;t[k]=t[k].filter(q=>!f(q));cleared[k]+=n-t[k].length;};keep('bld',hitDeck);for(const k of ['trees','lamps','poles'])keep(k,q=>deckZ(q[0],q[1])!==undefined);keep('cars',q=>(deckZ(q[0],q[1])??9)<3.2);}log('cleared under decks',JSON.stringify(cleared));
// ── 打包：座標以塊中心為原點、5 公分一格
const Q=v=>Math.round(v*20),out=[],index=[];const put=(...v)=>{for(const x of v){if(!Number.isFinite(x)||x<-32768||x>65535)throw Error('range '+x);out.push(x&0xffff);}};
const stat={blocks:0,buildings:0,trees:0};
for(const t of tiles){const at0=out.length,px=v=>Q(v-t.x),py=v=>Q(v-t.y),pen=[0,0],pt=q=>{const a=px(q[0]),b=py(q[1]);put(a-pen[0],b-pen[1]);pen[0]=a;pen[1]=b;},ring=(r,f)=>{put(r.length);for(const q of r)pt(q);if(f)for(let i=0;i<r.length;i+=5){let v=0;for(let j=0;j<5&&i+j<r.length;j++)v|=r[i+j][2]<<j*3;put(v);}},rings=rs=>{put(rs.length);rs.forEach(r=>ring(r));},an=a=>Math.round(a*1000);
 put(t.ground.length);t.ground.forEach(rings);put(t.rail.length);t.rail.forEach(rings);
 put(t.blocks.length);for(const b of t.blocks){put(b.c[0]<<8|b.c[1],b.c[2],b.r.length);b.r.forEach(r=>ring(r,true));}
 put(t.over.length);for(const o of t.over){put(o.k);rings(o.r);}
 put(t.bld.length);for(const b of t.bld){let k=0;put(Math.round(b.h*10),Math.round(b.b*10),b.rgb[0]<<8|b.rgb[1],b.rgb[2]|b.style<<8,b.p.length);b.p.forEach(pt);for(let i=0;i<b.kinds.length;i+=8){let v=0;for(let j=0;j<8&&i+j<b.kinds.length;j++)v|=b.kinds[i+j]<<j*2;put(v);}}
 put(t.trees.length);for(const q of t.trees.sort((a,b)=>(Math.floor(a[1]/20)-Math.floor(b[1]/20))||a[0]-b[0])){pt(q);put(Math.round(q[2]*20));}
 put(t.lines.length);for(const [ty,p] of t.lines){put(ty,p.length);for(const q of p)pt(q);}
 put(t.zebra.length);for(const z of t.zebra)pt(z),put(an(Math.atan2(z[3],z[2])),Q(z[4]),Q(z[5]));
 put(t.stop.length);for(const z of t.stop)pt(z),put(an(Math.atan2(z[3],z[2])),Q(z[4]),Q(z[5]));
 for(const k of ['lamps','poles','signals']){put(t[k].length);for(const q of t[k])pt(q),put(an(q[2]));}
 put(t.cars.length);for(const q of t.cars)pt(q),put(an(q[2]),q[3]);
 stat.blocks+=t.blocks.length;stat.buildings+=t.bld.length;stat.trees+=t.trees.length;index.push([t.x,t.y,at0,out.length-at0,t.bld.length]);}
// 有號數折成無號（zigzag），再把低位元組與高位元組分兩段放，gzip 才壓得下去
const nW=out.length,bin=Buffer.alloc(nW*2);out.forEach((v,i)=>{const s=v<<16>>16,z=((s<<1)^(s>>15))&0xffff;bin[i]=z&255;bin[nW+i]=z>>8;});const gz=zlib.gzipSync(bin,{level:9});fs.mkdirSync(WORK+'/out',{recursive:true});fs.writeFileSync(WORK+'/out/city.bin',bin);fs.writeFileSync(WORK+'/out/city.bin.gz',gz);
const nSrc=k=>tiles.reduce((n,t)=>n+t.bld.filter(b=>b.src===k).length,0),cnts={traced:nSrc(0),osm:nSrc(1),infill:nSrc(2)};
const model={schema:1,encoding:'zigzag16-planar',unitM:.05,tileM:TILE,corridorHalfM:560,sha256:crypto.createHash('sha256').update(bin).digest('hex'),byteLength:bin.length,gzipBytes:gz.length,counts:{...stat,...cnts,treesFromPhoto:traced},station:FS,crossings:CX,decks,underpasses:CUTS,tiles:index};
fs.writeFileSync(WORK+'/out/model.json',JSON.stringify(model));log('bin',bin.length,'gz',gz.length,'model',JSON.stringify(model).length,JSON.stringify(model.counts));
