// 第一段（node --max-old-space-size=8000 masks.mjs）。沿線城市資料：描圖（車站南北約 2 公里）＋OSM（其餘）→ 分塊的 Int16 資料流。座標：頁面世界公尺（x 東、y 北，原點＝封存 origin）。
import {ROOT,WORK,TRACE,tool,snap,osm,world,enW,enLL,area,inPoly,dSeg} from './lib.mjs';import fs from 'node:fs';import zlib from 'node:zlib';
const T0=Date.now(),log=(...a)=>console.log(((Date.now()-T0)/1000).toFixed(1)+'s',...a);
const M=await tool('mosaic.mjs');const {loops,dp}=await tool('raster.mjs');
const d=snap('2026-10-16'),rails=d.rails.map(r=>r.coordinates.map(world)),W=osm(),HALF=560,TILE=320,G=.5;
const X0=-960,Y0=-8000,X1=4160,Y1=4480,NX=(X1-X0)/G,NY=(Y1-Y0)/G,ix=x=>Math.floor((x-X0)/G),iy=y=>Math.floor((y-Y0)/G);
const cls=()=>new Uint8Array(NX*NY);
const hash=(x,y)=>{let h=Math.imul(Math.round(x*7)^0x9e37,0x85ebca6b)^Math.imul(Math.round(y*13)^0xc2b2,0xc2b2ae35);h^=h>>>13;h=Math.imul(h,0x27d4eb2f);return((h^h>>>15)>>>0)/4294967296;};
function fill(m,p,v,only){let y0=1e9,y1=-1e9;for(const q of p){y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}const a=Math.max(0,iy(y0)),b=Math.min(NY-1,iy(y1));for(let j=a;j<=b;j++){const yc=Y0+(j+.5)*G,xs=[];for(let i=0,k=p.length-1;i<p.length;k=i++){const A=p[i],B=p[k];if((A[1]>yc)!==(B[1]>yc))xs.push(A[0]+(B[0]-A[0])*(yc-A[1])/(B[1]-A[1]));}xs.sort((u,w)=>u-w);
 for(let k=0;k+1<xs.length;k+=2){const u=Math.max(0,Math.ceil((xs[k]-X0)/G-.5)),w=Math.min(NX-1,Math.floor((xs[k+1]-X0)/G-.5));for(let i=u;i<=w;i++){const n=j*NX+i;if(!only||only(n))m[n]=v;}}}}
function ribbon(m,p,w,v,only,cap=true){for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const nx=-(b[1]-a[1])/l*w/2,ny=(b[0]-a[0])/l*w/2;fill(m,[[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]],v,only);
 if(cap&&i<p.length-1){const c=[];for(let k=0;k<10;k++)c.push([b[0]+Math.cos(k*.628)*w/2,b[1]+Math.sin(k*.628)*w/2]);fill(m,c,v,only);}}}
const get=(m,x,y)=>{const i=ix(x),j=iy(y);return i<0||j<0||i>=NX||j>=NY?0:m[j*NX+i];};
// ── 走廊：離軌道 HALF 公尺以內
const railIdx=new Map(),RC=80;for(const r of rails)for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/40)||1;for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,y=a[1]+(b[1]-a[1])*k/n;for(const q of [Math.floor(x/RC)+','+Math.floor(y/RC)]){if(!railIdx.has(q))railIdx.set(q,new Set());railIdx.get(q).add(r[i-1]===a?i+'@'+rails.indexOf(r):0);}}}
const railDist=(x,y,R=HALF+60)=>{let best=1e9;const n=Math.ceil(R/RC),cx=Math.floor(x/RC),cy=Math.floor(y/RC);for(let q=0;q<=n;q++){if((q-1)*RC>best)break;for(let i=-q;i<=q;i++)for(let j=-q;j<=q;j++){if(Math.max(Math.abs(i),Math.abs(j))!==q)continue;const s=railIdx.get((cx+i)+','+(cy+j));if(s)for(const k of s){const [e,r]=k.split('@').map(Number);best=Math.min(best,dSeg([x,y],rails[r][e-1],rails[r][e]));}}}return best;};
const ROAD=cls(),RAIL=cls(),LAND=cls(),OCC=cls(),COV=cls(),IN=cls();
// 每段軌道外擴 HALF 的膠囊形逐列填滿（凸形，每列一段區間）
for(const r of rails)for(let e=1;e<r.length;e++){const a=r[e-1],b=r[e],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)continue;const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;
 for(let j=Math.max(0,iy(Math.min(a[1],b[1])-HALF));j<=Math.min(NY-1,iy(Math.max(a[1],b[1])+HALF));j++){const y=Y0+(j+.5)*G;let lo=1e9,hi=-1e9;for(const c of [a,b]){const h=HALF*HALF-(y-c[1])**2;if(h>0){const q=Math.sqrt(h);lo=Math.min(lo,c[0]-q);hi=Math.max(hi,c[0]+q);}}
  // 矩形段的四個角連線與這一列的交點
  const K=[[a[0]-uy*HALF,a[1]+ux*HALF],[b[0]-uy*HALF,b[1]+ux*HALF],[b[0]+uy*HALF,b[1]-ux*HALF],[a[0]+uy*HALF,a[1]-ux*HALF]];for(let k=0;k<4;k++){const p=K[k],q=K[(k+1)%4];if((p[1]>y)!==(q[1]>y)){const x=p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]);lo=Math.min(lo,x);hi=Math.max(hi,x);}}
  if(hi>lo)IN.fill(1,j*NX+Math.max(0,ix(lo)),j*NX+Math.min(NX,ix(hi)+1));}}
log('corridor');
// ── 描圖覆蓋範圍與路面
const traced=JSON.parse(fs.readFileSync(TRACE+'/bld-raw.json','utf8')).map(b=>({...b,p:b.p.map(enW),c:enW(b.c)}));
const rmask=new Uint8Array(fs.readFileSync(TRACE+'/road.mask')),photo=fs.readFileSync(TRACE+'/photo.raw'),have=new Set(M.tiles.map(t=>(t[0]-M.Y0)*100+(t[1]-M.X0)));
const O=[120.21295,22.99681],sx=111320*Math.cos(O[1]*Math.PI/180),toPx=(x,y)=>M.llToPx(y/111320+O[1],x/sx+O[0]);
// 覆蓋範圍往內縮 6 公尺（圖磚邊的房子切一半）
const covered=(px,py)=>px>=0&&py>=0&&px<M.W&&py<M.H&&have.has(((py/256)|0)*100+((px/256)|0));
for(let j=Math.max(0,iy(-1420));j<iy(820);j++)for(let i=ix(-420);i<ix(450);i++){const x=X0+(i+.5)*G,y=Y0+(j+.5)*G,[px,py]=toPx(x,y);if(covered(px,py)&&covered(px-22,py)&&covered(px+22,py)&&covered(px,py-22)&&covered(px,py+22)){COV[j*NX+i]=1;if(rmask[(py|0)*M.W+(px|0)])ROAD[j*NX+i]=1;}}
// 描圖南端只有鐵路旁有路面資料的部分才可信：以描到的建物範圍為準
log('coverage',COV.reduce((a,b)=>a+b,0)*G*G|0,'m2');
// ── 道路（描圖範圍外照 OSM 中線與等級鋪寬）
const RW={motorway:11,trunk:11,primary:15,secondary:12,tertiary:9.5,unclassified:7.5,residential:6.4,living_street:5,service:4.4,trunk_link:7,primary_link:7,secondary_link:7,tertiary_link:6.5,construction:9,pedestrian:6,track:3.5};
const OW={motorway:11,trunk:11,primary:11,secondary:10,tertiary:7.4};
const major=new Set(['trunk','primary','secondary','tertiary','primary_link','secondary_link','trunk_link','motorway']);
const width=t=>{const n=parseInt(t.lanes,10),v=parseFloat(t.width);if(v>2&&v<40)return v;if(n>0)return n*3.3+1.2;return (t.oneway==='yes'&&OW[t.highway])||RW[t.highway];};
const roads=W.filter(w=>RW[w.t.highway]&&w.p.length>1),up=w=>w.t.bridge&&w.t.bridge!=='no',down=w=>w.t.tunnel&&w.t.tunnel!=='no';
const outside=n=>!COV[n]&&IN[n];
// 描圖的「路面」是把電子地圖的白底灌滿得來的，離道路中線太遠的其實是工區、停車場與空地：改列用地
const CORE=cls();for(const w of roads)if(!up(w)&&!down(w))ribbon(CORE,w.p,width(w.t)+(w.t.highway==='service'?6:w.t.oneway==='yes'?13:9),1,n=>COV[n]);const YARD=cls();
for(let n=0;n<ROAD.length;n++)if(COV[n]&&ROAD[n]&&!CORE[n]){ROAD[n]=0;YARD[n]=1;}
for(const w of roads){if(up(w)||down(w)||w.t.covered)continue;ribbon(ROAD,w.p,width(w.t),1,outside);}
for(const w of roads)if(major.has(w.t.highway)&&!up(w)&&!down(w))ribbon(ROAD,w.p,Math.max(width(w.t)+3,12),2,n=>ROAD[n]===1);
// ── 地下道的路塹：[中心, 軸向, 西長, 東長, [[偏移,寬,淨高],…]]，偏移以軸向左側為正
const CUTS=[];
{const T=(ids,name,LW,LE,lanes)=>{const ws=ids.map(i=>W.find(w=>w.id===i));let ax=0,ay=0;for(const w of ws){let a=w.p[0],b=w.p.at(-1);if(a[0]>b[0])[a,b]=[b,a];const l=Math.hypot(b[0]-a[0],b[1]-a[1]);ax+=(b[0]-a[0])/l;ay+=(b[1]-a[1])/l;}const l=Math.hypot(ax,ay);ax/=l;ay/=l;
  const mids=ws.map(w=>{const a=w.p[0],b=w.p.at(-1);return[(a[0]+b[0])/2,(a[1]+b[1])/2];}),c=[0,1].map(k=>mids.reduce((s,m)=>s+m[k],0)/mids.length);
  const L=ws.map((w,i)=>[(mids[i][0]-c[0])*-ay+(mids[i][1]-c[1])*ax,...lanes[i]]).sort((p,q)=>p[0]-q[0]);const o0=L[0][0]-L[0][1]/2-1,o1=L.at(-1)[0]+L.at(-1)[1]/2+1;
  const at=(u,v)=>[c[0]+ax*u-ay*v,c[1]+ay*u+ax*v];const R=[at(-LW,o0),at(LE,o0),at(LE,o1),at(-LW,o1)];fill(ROAD,R,3);CUTS.push({name,c,ax,ay,LW,LE,o0,o1,L});};
 T([1176542365,1176542366,1176542367,1176542364],'小東路地下道',66,72,[[6.6,2.3],[7,4.3],[6,4.3],[6.4,2.3]]);
 T([347015855,152086644,347015857],'四維地下道',58,52,[[4.6,2.3],[13.4,3.9],[4.6,2.3]]);
 T([160911822],'光華街',34,34,[[6,2.5]]);T([152193615],'府連路',44,44,[[7,2.9]]);T([160911835],'大同路一段197巷',32,32,[[4.6,2.3]]);}
// ── 鐵路用地
for(const r of rails)ribbon(RAIL,r,11.6,1,n=>IN[n]);
const plats=d.features.filter(f=>f.tags.railway==='platform').map(f=>f.coordinates.map(world)),roofs=d.features.filter(f=>['roof','bridge'].includes(f.tags.building)&&f.id!==572138487).map(f=>f.coordinates.map(world));
for(const p of plats)fill(RAIL,p,1);
// ── 用地
const LU=t=>t.natural==='water'||t.landuse==='aquaculture'||t.landuse==='reservoir'?2:t.leisure==='pitch'||t.leisure==='track'||t.leisure==='playground'?3:['park','garden','golf_course','nature_reserve'].includes(t.leisure)||['grass','village_green','forest','cemetery','recreation_ground','meadow'].includes(t.landuse)||['heath','grassland','scrub','wood'].includes(t.natural)?1:['farmland','orchard','farmyard','plant_nursery','greenhouse_horticulture'].includes(t.landuse)?4:t.amenity==='parking'&&!t.building?5:['construction','brownfield','greenfield'].includes(t.landuse)?6:['school','university','hospital','college','kindergarten','place_of_worship','grave_yard'].includes(t.amenity)||['industrial','military','religious','railway','institutional','education'].includes(t.landuse)?7:['residential','commercial','retail'].includes(t.landuse)?8:0;
const closed=w=>w.p.length>3&&w.c[0][0]===w.c.at(-1)[0]&&w.c[0][1]===w.c.at(-1)[1];
const lands=W.filter(w=>closed(w)&&LU(w.t)&&!w.t.highway).map(w=>({k:LU(w.t),p:w.p.slice(0,-1),a:Math.abs(area(w.p)),id:w.id})).sort((a,b)=>(b.k===8)-(a.k===8)||b.a-a.a);
for(const l of lands)fill(LAND,l.p,l.k,n=>IN[n]);
for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const n=j*NX+i;if(YARD[n]&&(!LAND[n]||LAND[n]>=7))LAND[n]=railDist(X0+i*G,Y0+j*G,70)<62?6:7;}
log('land',lands.length);
// ── 建物
const stationId=6477070,near=(p,m)=>railDist(p[0],p[1],m+80)<m;
function square(p){const n=p.length;if(n<4)return p;let sxx=0,sy=0;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),t=Math.atan2(dy,dx)*4;sxx+=l*Math.cos(t);sy+=l*Math.sin(t);}const th=Math.atan2(sy,sxx)/4;let es=[];
 for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<1e-6)continue;let ang=Math.atan2(dy,dx),q=Math.round((ang-th)/(Math.PI/2)),e=ang-(th+q*Math.PI/2);e=Math.atan2(Math.sin(e),Math.cos(e));const s=Math.abs(e)<.21,dir=s?th+q*Math.PI/2:ang;es.push({m:[(a[0]+b[0])/2,(a[1]+b[1])/2],d:[Math.cos(dir),Math.sin(dir)],l,snap:s,q:s?((q%4)+4)%4:-1});}
 for(let k=0;k<3;k++){const keep=[];for(let i=0;i<es.length;i++){const e=es[i],a=es[(i+es.length-1)%es.length],b=es[(i+1)%es.length],dot=Math.abs(a.d[0]*b.d[0]+a.d[1]*b.d[1]);keep.push({...e,drop:e.l<2.2&&dot<.35&&a.l>e.l&&b.l>e.l&&!(keep.at(-1)?.drop)});}es=keep.filter(e=>!e.drop);if(es.length<3)return p;}
 const m=[];for(const e of es){const l=m.at(-1);if(l&&l.snap&&e.snap&&l.q===e.q){const ox=e.m[0]-l.m[0],oy=e.m[1]-l.m[1];if(Math.abs(ox*l.d[1]-oy*l.d[0])<.9){const w=l.l+e.l;l.m=[(l.m[0]*l.l+e.m[0]*e.l)/w,(l.m[1]*l.l+e.m[1]*e.l)/w];l.l=w;continue;}}m.push({...e});}
 if(m.length<3)return p;const out=[];for(let i=0;i<m.length;i++){const a=m[(i+m.length-1)%m.length],b=m[i],den=a.d[0]*b.d[1]-a.d[1]*b.d[0];if(Math.abs(den)<.05){out.push([(a.m[0]+a.d[0]*a.l/2+b.m[0]-b.d[0]*b.l/2)/2,(a.m[1]+a.d[1]*a.l/2+b.m[1]-b.d[1]*b.l/2)/2]);continue;}const t=((b.m[0]-a.m[0])*b.d[1]-(b.m[1]-a.m[1])*b.d[0])/den;out.push([a.m[0]+a.d[0]*t,a.m[1]+a.d[1]*t]);}
 const A0=Math.abs(area(p)),A1=Math.abs(area(out));if(A1<A0*.82||A1>A0*1.18)return p;for(const q of out)if(p.reduce((s,v)=>Math.min(s,Math.hypot(v[0]-q[0],v[1]-q[1])),1e9)>4.5)return p;return out;}
const cen=p=>{let x=0,y=0;for(const q of p){x+=q[0];y+=q[1];}return[x/p.length,y/p.length];};
const norm=p=>{let q=p.filter((v,i)=>{const w=p[(i+p.length-1)%p.length];return Math.hypot(v[0]-w[0],v[1]-w[1])>.12;});if(area(q)<0)q=q.reverse();return q.filter((v,i)=>{const a=q[(i+q.length-1)%q.length],b=q[(i+1)%q.length];return Math.abs((v[0]-a[0])*(b[1]-a[1])-(v[1]-a[1])*(b[0]-a[0]))>.04*Math.hypot(b[0]-a[0],b[1]-a[1]);});};
const osmB=W.filter(w=>closed(w)&&(w.t.building||w.t['building:part'])&&!['roof','bridge','construction'].includes(w.t.building)).map(w=>({t:w.t,id:w.id,p:w.p.slice(0,-1),a:Math.abs(area(w.p)),c:cen(w.p.slice(0,-1))}));
// 封存快照裡車站周邊的建物，樓高標籤以它為準（封存當天的狀態）
const snapB=d.features.filter(f=>f.tags.building&&!['roof','bridge','construction'].includes(f.tags.building)&&f.id!==stationId).map(f=>({t:f.tags,id:f.id,p:f.coordinates.slice(0,-1).map(world)})).map(b=>({...b,a:Math.abs(area(b.p)),c:cen(b.p)}));
const parts=JSON.parse(fs.readFileSync(ROOT+'/prototypes/tiny-trains/blender/tainan-memory-v1/tower-parts-source.json','utf8')).elements.map(e=>({t:e.tags,id:e.id,p:e.coordinates.slice(0,-1).map(world)})).map(b=>({...b,a:Math.abs(area(b.p)),c:cen(b.p),part:true}));
const hOf=t=>{const h=parseFloat(t.height),l=parseFloat(t['building:levels']);return h>2&&h<=200?h:l>0&&l<70?3.8+(l-1)*3.3:0;};
const grid=new Map(),gk=(x,y)=>Math.floor(x/60)+','+Math.floor(y/60);const tagged=[...osmB.filter(b=>!b.t['building:part']),...snapB].filter(b=>hOf(b.t));for(const b of tagged){const xs=b.p.map(q=>q[0]),ys=b.p.map(q=>q[1]);for(let x=Math.floor(Math.min(...xs)/60);x<=Math.floor(Math.max(...xs)/60);x++)for(let y=Math.floor(Math.min(...ys)/60);y<=Math.floor(Math.max(...ys)/60);y++){const k=x+','+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);}}
const tagH=(c,a)=>{let r=0;for(const b of grid.get(gk(...c))||[])if(a>=b.a*.12&&inPoly(c,b.p))r=hOf(b.t);return r;};
const est=(a,c)=>{const R=hash(...c);let f=a<22?1:a<45?(R<.6?1:2):a<110?(R<.15?2:R<.68?3:4):a<300?(R<.3?3:R<.75?4:5):a<900?(R<.4?4:R<.8?5:6):(R<.5?3:5);if(a>=45&&[[14,0],[-14,0],[0,14],[0,-14],[22,0],[-22,0],[0,22],[0,-22]].some(([x,y])=>get(ROAD,c[0]+x,c[1]+y)===2))f+=R<.5?1:2;return f*3.3+.6;};
const list=[],stationP=d.features.find(f=>f.id===stationId)?.coordinates.map(world),stC=world([120.21250864666669,22.99717456]);
// 舊站房用模型：影像上落在站房範圍的描圖一律不收
const {F_STATION}=await tool('layout.mjs');const layout=await tool('layout.mjs');
const o0=enW(layout.coToEN(0,0)),o1=enW(layout.coToEN(100,0)),oE=enW(layout.coToEN(0,50));
const FS=(()=>{const a=enW(layout.coToEN(-186,0)),b=enW(layout.coToEN(128,0)),l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l],s=(o0[0]-a[0])*u[0]+(o0[1]-a[1])*u[1];return{x:a[0]+u[0]*s,y:a[1]+u[1]*s,u};})();
const stuv=p=>{const x=p[0]-FS.x,y=p[1]-FS.y;return[x*FS.u[0]+y*FS.u[1],-(x*FS.u[1]*-1+y*FS.u[0])];}; // v：東正（往南走的左手邊）
const inStation=c=>{const x=c[0]-stC[0],y=c[1]-stC[1],r=102*Math.PI/180,X=x*Math.cos(r)-y*Math.sin(r),Y=x*Math.sin(r)+y*Math.cos(r);return X>-27&&X<28&&Y>-17&&Y<27;};
const onPlat=c=>plats.some(p=>inPoly(c,p))||roofs.some(p=>inPoly(c,p));
let drop=0;
for(const b of traced){if(!get(IN,...b.c)||!get(COV,...b.c))continue;if(inStation(b.c)||onPlat(b.c)||near(b.c,4.2)||parts.some(q=>inPoly(b.c,q.p))){drop++;continue;}
 const p=norm(square(b.p));if(p.length<3)continue;if(p.some(q=>near(q,2.3))){drop++;continue;}const h=tagH(b.c,b.a)||est(b.a,b.c);list.push({p,h,b:0,rgb:b.rgb,a:b.a,c:b.c,src:0});fill(OCC,p,1);}
log('traced',list.length,'dropped',drop);
let n1=0;for(const b of [...osmB.filter(b=>!b.t['building:part']),...parts]){if(b.id===stationId||!get(IN,...b.c)||b.a<9)continue;if(!b.part&&(get(COV,...b.c)||b.p.some(q=>get(COV,...q))&&b.p.filter(q=>get(OCC,...q)).length>b.p.length/2))continue;if(onPlat(b.c)||b.p.some(q=>near(q,2.6)))continue;const p=norm(b.p);if(p.length<3)continue;const mh=parseFloat(b.t.min_height)||0;list.push({p,h:Math.max(hOf(b.t)||est(b.a,b.c),mh?mh+3.2*(parseFloat(b.t['building:levels'])||1):0),b:mh,rgb:null,a:b.a,c:b.c,src:1,part:b.part});fill(OCC,p,1);n1++;}
log('osm',n1);
// ── 示意街屋：描圖範圍外、離鐵路 430 公尺內，住商用地或沒有標示的街廓，沿路邊一格一格補。不蓋在已知建物、公園、學校、農地、水面、停車場上。
let n2=0;const okLand=v=>v===0||v===8;
const resid=[];for(const w of roads){if(!['residential','living_street','tertiary','secondary','primary','unclassified'].includes(w.t.highway)&&!(w.t.highway==='service'&&/[巷弄街]/.test(w.t.name||''))||up(w)||down(w))continue;resid.push(w);}
// 同一條街要有「街區感」：附近 60 公尺內的路夠密才補（田間小路、廠區道路不補）
const dens=new Map(),dk=(x,y)=>Math.floor(x/60)+','+Math.floor(y/60);for(const w of resid)if(/residential|living|service/.test(w.t.highway))for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<L;t+=6){const k=dk(a[0]+(b[0]-a[0])*t/L,a[1]+(b[1]-a[1])*t/L);dens.set(k,(dens.get(k)||0)+6);}}
const dense=(x,y)=>{let s=0;const cx=Math.floor(x/60),cy=Math.floor(y/60);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)s+=dens.get((cx+i)+','+(cy+j))||0;return s;};
const WALLRGB=[[178,172,160],[190,186,176],[160,150,136],[150,152,150],[170,120,96],[140,146,150],[186,178,150]];
for(const w of resid){const hw=width(w.t)/2;for(const side of [1,-1])for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<9)continue;const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,nx=-uy*side,ny=ux*side;let t=2+hash(a[0],a[1]+side)*5;let run=3+Math.floor(hash(b[0],a[1])*7),hh=0;
 while(t<L-6){const R=hash(a[0]+t,a[1]-t*side),fw=4.3+R*1.3,dep=11+hash(b[0]+t,b[1])*6,s0=hw+.7+(R<.2?1.6:0),at=(u,v)=>[a[0]+ux*u+nx*v,a[1]+uy*u+ny*v];
  if(run--<=0){run=3+Math.floor(R*8);t+=1.6+R*4;hh=0;continue;}
  const q=[at(t,s0),at(t+fw,s0),at(t+fw,s0+dep),at(t,s0+dep)],c=at(t+fw/2,s0+dep/2);let ok=get(IN,...c)&&!get(COV,...c)&&dense(...c)>300&&railDist(...c,440)<400;
  if(ok)for(let u=.3;u<fw&&ok;u+=.8)for(let v=.2;v<dep+1.4&&ok;v+=.8){const z=at(t+u,s0+v);if(get(OCC,...z)||get(ROAD,...z)||get(RAIL,...z)||!okLand(get(LAND,...z)))ok=false;}
  if(ok){if(!hh)hh=(hash(c[0]*.1|0,c[1]*.1|0)<.25?2:hash(t,c[1])<.72?3:4)+(major.has(w.t.highway)?1:0);const f=Math.max(1,hh+(R<.14?-1:R>.9?1:0));list.push({p:norm(q),h:f*3.3+.5,b:0,rgb:null,a:fw*dep,c,src:2});fill(OCC,q,1);n2++;t+=fw+.02;}else{t+=1.7;}}}}
log('infill',n2,'total',list.length);
fs.writeFileSync(WORK+'/stage1.json',JSON.stringify({CUTS,list:list.map(b=>({...b,p:b.p.map(q=>q.map(v=>+v.toFixed(2)))})),FS,lands:lands.length}));
for(const [n,m] of Object.entries({ROAD,RAIL,LAND,OCC,COV,IN}))fs.writeFileSync(WORK+'/'+n+'.u8',m);
log('done');
