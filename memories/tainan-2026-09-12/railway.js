// 鐵路本體：道碴、軌枕、鋼軌、電車線、臺南站月台與天橋、平交道、跨線橋、地下道。
// 股道線形照封存快照（data.rails），月台與雨棚輪廓照快照的 OSM 平面；其餘尺寸（高度、柱距、設備）是示意。單位公尺。
import {soup,car,triangulate,Z} from './city.js';
export const RAIL_Z=.30,PLATFORM_Z=1.25;
const SLEEPER_TOP=RAIL_Z-.15,WIRE_Z=RAIL_Z+5.1,MESSENGER_Z=WIRE_Z+1.15;
const CONCRETE=[176,172,160],CONCRETE_D=[150,146,134],STEEL=[126,133,133],WHITE=[232,230,222],WALL=[218,213,200],GLASS=[70,92,104],ASPHALT=[116,118,121],YELLOW=[224,178,58],DARK=[44,49,54];
const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c;};
// 道碴貼圖：寬 5 m、長 2.4 m（4 根枕木），兩肩是碎石。
function ballastTexture(THREE,anisotropy){const W=512,H=256,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');let seed=20260912;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;g.fillStyle='#8f897c';g.fillRect(0,0,W,H);
 const tone=['#a39d8f','#7c766a','#989184','#6d685e','#b0aa9c','#8a8376','#857b6b'];for(let i=0;i<5200;i++){const x=rnd()*W,y=rnd()*H,r=1.4+rnd()*2.6;g.fillStyle=tone[Math.floor(rnd()*tone.length)];for(const d of [0,-H,H]){g.beginPath();g.ellipse(x,y+d,r,r*(.6+rnd()*.4),rnd()*3,0,7);g.fill();}}
 const rust=g.createLinearGradient(W*.25,0,W*.75,0);rust.addColorStop(0,'rgba(112,84,58,0)');rust.addColorStop(.3,'rgba(104,76,52,.42)');rust.addColorStop(.7,'rgba(104,76,52,.42)');rust.addColorStop(1,'rgba(112,84,58,0)');g.fillStyle=rust;g.fillRect(W*.2,0,W*.6,H);
 for(let i=0;i<4;i++){const y=(i+.5)*H/4,h=26;g.fillStyle='rgba(40,36,30,.42)';g.fillRect(W*.25-3,y-h/2-2,W*.5+6,h+6);const l=g.createLinearGradient(0,y-h/2,0,y+h/2);l.addColorStop(0,'#c0bbae');l.addColorStop(1,'#9c978a');g.fillStyle=l;g.fillRect(W*.25,y-h/2,W*.5,h);for(const u of [-.5335,.5335]){g.fillStyle='#6f5a48';g.fillRect(W*(.5+u/5)-13,y-h/2+3,26,h-6);}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.ClampToEdgeWrapping;t.wrapT=THREE.RepeatWrapping;t.anisotropy=anisotropy;return t;}
export function signTexture(THREE,lines,{w=512,h=128,bg='#f4f2ea',fg='#1f3b57',band='#1f5f9c',font=68}={}){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,w,h);if(band){g.fillStyle=band;g.fillRect(0,h*.84,w,h*.16);}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
 lines.forEach(([text,size,x,y,weight=700])=>{g.font=`${weight} ${size}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;g.fillText(text,x*w,y*h);});const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}

export function buildRailway(THREE,{data,world,model,solidMaterial,anisotropy=8}){
 const group=new THREE.Group(),rails=data.rails.map(r=>r.coordinates.map(world)).map(p=>p.filter((q,i)=>!i||Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.02)),glow=[],lights=[];
 const near=new THREE.Group(),wires=[],people=soup();near.name='rail-near';group.add(near);
 // ── 靜態零件依位置分塊，看不到的塊不畫
 const chunks=new Map(),at=(x,y)=>{const k=Math.floor(x/480)+','+Math.floor(y/480);if(!chunks.has(k))chunks.set(k,soup());return chunks.get(k);};
 // ── 股道
 const bed={P:[],N:[],U:[],I:[]},SECT=[[-2.5,.035,0],[-1.7,SLEEPER_TOP-.02,.16],[1.7,SLEEPER_TOP-.02,.84],[2.5,.035,1]],sleepers=[];
 const frames=p=>{const out=[];let s=0;for(let i=0;i<p.length;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[Math.min(p.length-1,i+1)],la=Math.hypot(b[0]-a[0],b[1]-a[1])||1,lc=Math.hypot(c[0]-b[0],c[1]-b[1])||1;let nx=-(b[1]-a[1])/la*(i>0)-(c[1]-b[1])/lc*(i<p.length-1),ny=(b[0]-a[0])/la*(i>0)+(c[0]-b[0])/lc*(i<p.length-1);const l=Math.hypot(nx,ny)||1;if(i)s+=la;out.push({x:b[0],y:b[1],nx:nx/l,ny:ny/l,s});}return out;};
 const cross=model.crossings,gapAt=(x,y)=>cross.some(c=>{const dx=x-c.x,dy=y-c.y;return Math.abs(-dx*Math.sin(c.a)+dy*Math.cos(c.a))<c.w/2+.2&&Math.abs(dx*Math.cos(c.a)+dy*Math.sin(c.a))<30;});
 for(const p of rails){const f=frames(p);let base=bed.P.length/3;f.forEach(q=>{for(const [o,z,u] of SECT){bed.P.push(q.x+q.nx*o,q.y+q.ny*o,z);bed.N.push(q.nx*(o<-2?-.3:o>2?.3:0),q.ny*(o<-2?-.3:o>2?.3:0),1);bed.U.push(u,q.s/2.4);}});
  for(let i=1;i<f.length;i++){const a=base+(i-1)*4,b=base+i*4;for(let k=0;k<3;k++)bed.I.push(a+k,b+k+1,b+k,a+k,a+k+1,b+k+1);}
  for(let i=1;i<f.length;i++){const a=f[i-1],b=f[i],S=at((a.x+b.x)/2,(a.y+b.y)/2),P=(q,o,z)=>[q.x+q.nx*o,q.y+q.ny*o,z];for(const o of [-.5335,.5335]){const w=.036,zb=SLEEPER_TOP,zt=RAIL_Z;S.quad(P(b,o-w,zt),P(b,o+w,zt),P(a,o+w,zt),P(a,o-w,zt),[172,168,160],.7);for(const [m,c] of [[-1,[104,82,62]],[1,[116,92,70]]]){const u=P(a,o+m*w,zt),v=P(b,o+m*w,zt),lo=P(a,o+m*w*1.9,zb),lp=P(b,o+m*w*1.9,zb);m<0?S.quad(lp,lo,u,v,c):S.quad(lo,lp,v,u,c);}}}
  const total=f.at(-1).s;let i=1;for(let s=.3;s<total;s+=.6){while(i<f.length-1&&f[i].s<s)i++;const a=f[i-1],b=f[i],t=(s-a.s)/(b.s-a.s||1),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;if(!gapAt(x,y))sleepers.push([x,y,Math.atan2(b.y-a.y,b.x-a.x)]);}
  for(let i=1;i<f.length;i++)for(const [z] of [[WIRE_Z],[MESSENGER_Z]])wires.push(f[i-1].x,f[i-1].y,z,f[i].x,f[i].y,z);}
 {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(bed.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(bed.N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(bed.U,2));g.setIndex(bed.I);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:ballastTexture(THREE,anisotropy),roughness:.96,side:THREE.DoubleSide}));m.name='ballast';m.receiveShadow=true;group.add(m);}
 {const cells=new Map();for(const s of sleepers){const k=Math.floor(s[0]/160)+','+Math.floor(s[1]/160);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);}
  const g=new THREE.BoxGeometry(.25,2.42,.14),mat=new THREE.MeshStandardMaterial({color:'#b7b2a5',roughness:.9}),M=new THREE.Matrix4();for(const l of cells.values()){const m=new THREE.InstancedMesh(g,mat,l.length);l.forEach(([x,y,a],i)=>{M.makeRotationZ(a);M.setPosition(x,y,SLEEPER_TOP-.055);m.setMatrixAt(i,M);});m.receiveShadow=true;m.computeBoundingSphere();near.add(m);}}
 // ── 在某一點作鐵路的橫斷面，回傳各股離中心的偏移（右手邊為負）
 const section=(x,y,ux,uy,reach)=>{const nx=-uy,ny=ux,out=[];for(const p of rails)for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],ax=(a[0]-x)*ux+(a[1]-y)*uy,bx=(b[0]-x)*ux+(b[1]-y)*uy;if(ax*bx>0||ax===bx)continue;const t=ax/(ax-bx),o=(a[0]+(b[0]-a[0])*t-x)*nx+(a[1]+(b[1]-a[1])*t-y)*ny;if(Math.abs(o)<reach&&!out.some(v=>Math.abs(v-o)<.6))out.push(o);}return out.sort((a,b)=>a-b);};
 // ── 臺南站的局部座標：u 沿鐵路往南、v 往東，原點在站中
 const F=model.station,[ux,uy]=F.u,W=(u,v)=>[F.x+ux*u-uy*v,F.y+uy*u+ux*v],UV=(x,y)=>[(x-F.x)*ux+(y-F.y)*uy,-(x-F.x)*uy+(y-F.y)*ux],yaw=Math.atan2(uy,ux);
 const stationBox=(x,y)=>{const [u,v]=UV(x,y);return u>-240&&u<150&&v>-46&&v<34;};
 const S=soup(),block=(u,v,z0,z1,hu,hv,c,g=0,bottom=false)=>{const [x,y]=W(u,v);S.box(x,y,z0,z1,hu,hv,yaw,c,g,bottom);};
 const polyV=(p,u)=>{const v=[];for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[0]>u)!==(b[0]>u))v.push(a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]));}return v.length>1?[Math.min(...v),Math.max(...v)]:null;};
 const railV=u=>{const [x,y]=W(u,0);return section(x,y,ux,uy,40);},PZ=PLATFORM_Z,plats=[],PAVE=[186,182,170],EDGE=[214,210,198];
 const nearRailAt=(vs,v,side)=>{let best=null;for(const r of vs){const d=(r-v)*side;if(d>-3&&d<4.2&&(best===null||d<best))best=d;}return best;};
 for(const f of data.features.filter(f=>f.tags.railway==='platform')){const p=f.coordinates.slice(0,-1).map(c=>UV(...world(c))),us=p.map(q=>q[0]),u0=Math.min(...us)+.4,u1=Math.max(...us)-.4,N=Math.max(2,Math.round((u1-u0)/6)),rows=[];
  for(let i=0;i<=N;i++){const u=u0+(u1-u0)*i/N,v=polyV(p,Math.min(u1-.01,Math.max(u0+.01,u)));if(!v)continue;const vs=railV(u),a=nearRailAt(vs,v[0],-1),b=nearRailAt(vs,v[1],1);let lo=v[0],hi=v[1];if(a!==null)lo=v[0]-a+1.62;if(b!==null)hi=v[1]+b-1.62;if(f.tags.name==='第一月台')lo=Math.min(lo,hi-12.4);/* 圖資只描了月台邊緣，寬度照正射影像量 */if(hi-lo>1.4)rows.push({u,lo,hi,a:a!==null,b:b!==null});}
  plats.push({name:f.tags.name,rows});const P=(r,v,z)=>[...W(r.u,v),z];
  for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];S.quad(P(a,a.lo,PZ),P(b,b.lo,PZ),P(b,b.hi,PZ),P(a,a.hi,PZ),PAVE);
   for(const [k,s,on] of [['lo',1,a.a],['hi',-1,a.b]]){const q=(r,o,z)=>P(r,r[k]+s*o,z),face=(z0,z1,o,c)=>s>0?S.quad(q(b,o,z0),q(a,o,z0),q(a,o,z1),q(b,o,z1),c):S.quad(q(a,o,z0),q(b,o,z0),q(b,o,z1),q(a,o,z1),c),band=(o0,o1,z,c)=>s>0?S.quad(q(a,o0,z),q(b,o0,z),q(b,o1,z),q(a,o1,z),c):S.quad(q(b,o0,z),q(a,o0,z),q(a,o1,z),q(b,o1,z),c);
    face(0,PZ-.22,.18,CONCRETE_D);face(PZ-.22,PZ,0,EDGE);if(on){band(0,.42,PZ+.008,EDGE);band(.78,1.12,PZ+.012,YELLOW);}}}
  const cap=(r,s)=>s<0?S.quad(P(r,r.lo,0),P(r,r.hi,0),P(r,r.hi,PZ),P(r,r.lo,PZ),CONCRETE):S.quad(P(r,r.hi,0),P(r,r.lo,0),P(r,r.lo,PZ),P(r,r.hi,PZ),CONCRETE);cap(rows[0],1);cap(rows.at(-1),-1);
  // 兩端斜坡
  for(const [r,d] of [[rows[0],-1],[rows.at(-1),1]]){const e={...r,u:r.u+d*8},A=P(r,r.lo,PZ),B=P(r,r.hi,PZ),C=P(e,r.hi,.05),D=P(e,r.lo,.05);d>0?S.quad(A,D,C,B,PAVE):S.quad(B,C,D,A,PAVE);const w0=[A,D,[A[0],A[1],0]],w1=[B,C,[B[0],B[1],0]];d>0?(S.tri(w0[2],w0[1],w0[0],CONCRETE_D),S.tri(w1[0],w1[1],w1[2],CONCRETE_D)):(S.tri(w0[0],w0[1],w0[2],CONCRETE_D),S.tri(w1[2],w1[1],w1[0],CONCRETE_D));}}
 const rowAt=(pl,u)=>{const r=pl.rows;if(!r.length||u<r[0].u||u>r.at(-1).u)return null;let i=1;while(i<r.length-1&&r[i].u<u)i++;const a=r[i-1],b=r[i],t=(u-a.u)/(b.u-a.u||1);return{lo:a.lo+(b.lo-a.lo)*t,hi:a.hi+(b.hi-a.hi)*t,a:a.a,b:a.b};};
 // ── 月台雨棚：照快照的雨棚輪廓取寬度；山形鋼架、浪板、兩排燈管
 const R0=PZ+3.35;let rs=20260912;const rnd=()=>(rs=rs*16807%2147483647)/2147483647;
 for(const f of data.features.filter(f=>f.tags.building==='roof'&&f.tags.amenity==='shelter')){const p=f.coordinates.slice(0,-1).map(c=>UV(...world(c))),us=p.map(q=>q[0]),u0=Math.min(...us)+.5,u1=Math.max(...us)-.5,mid=(u0+u1)/2,pl=plats.find(q=>{const r=rowAt(q,mid),v=polyV(p,mid);return r&&v&&(v[0]+v[1])/2>r.lo-2&&(v[0]+v[1])/2<r.hi+2;})||plats[0];
  const wood=pl.name==='第二月台',col=wood?[158,146,130]:[190,193,188],under=wood?[134,122,106]:[160,163,158],N=Math.round((u1-u0)/8.4),st=(u1-u0)/N;let prev=null;
  for(let i=0;i<=N;i++){const u=u0+i*st,v=polyV(p,Math.min(u1-.01,Math.max(u0+.01,u))),r=rowAt(pl,Math.max(pl.rows[0].u,Math.min(pl.rows.at(-1).u,u)));if(!v||!r)continue;const lo=Math.max(v[0],r.a?r.lo-.05:v[0]),hi=Math.min(v[1],r.b?r.hi+.05:v[1]);const q={u,lo,hi,c:(lo+hi)/2,ze:R0,zr:R0+.3+Math.min(.55,(hi-lo)*.055)};
   const w=q.hi-q.lo,posts=w>7?[q.c-w*.24,q.c+w*.24]:[q.c];for(const v of posts){block(u,v,PZ,q.ze+.25,.11,.11,STEEL,.3);block(u,v,PZ,PZ+.32,.24,.24,CONCRETE);}
   {const [x,y]=W(u,q.c);S.box(x,y,q.ze-.02,q.ze+.14,.07,w/2-.1,yaw,STEEL,.2,true);}
   if(prev){const a=prev,b=q,P=(k,v,z)=>[...W(k.u,v),z],t=.09,face=(l,h,zl,zh,c,g)=>{S.quad(P(a,l(a),zl(a)),P(b,l(b),zl(b)),P(b,h(b),zh(b)),P(a,h(a),zh(a)),c,g);};
    // 浪板：每片 1.05 m 深淺相間；屋脊蓋板
    const M=8,at=j=>({u:a.u+(b.u-a.u)*j/M,lo:a.lo+(b.lo-a.lo)*j/M,hi:a.hi+(b.hi-a.hi)*j/M,c:a.c+(b.c-a.c)*j/M,ze:a.ze,zr:a.zr+(b.zr-a.zr)*j/M});for(let j=0;j<M;j++){const p=at(j),q=at(j+1),k=j%2?1:.93;S.quad(P(p,p.lo,p.ze+t),P(q,q.lo,q.ze+t),P(q,q.c,q.zr+t),P(p,p.c,p.zr+t),mul(col,k),.2);S.quad(P(p,p.c,p.zr+t),P(q,q.c,q.zr+t),P(q,q.hi,q.ze+t),P(p,p.hi,p.ze+t),mul(col,k*.96),.2);}
    S.quad(P(a,a.c-.32,a.zr+t+.06),P(b,b.c-.32,b.zr+t+.06),P(b,b.c+.32,b.zr+t+.06),P(a,a.c+.32,a.zr+t+.06),mul(col,1.12),.2);
    face(k=>k.hi,k=>k.c,k=>k.ze,k=>k.zr,under,0);face(k=>k.c,k=>k.lo,k=>k.zr,k=>k.ze,under,0);
    S.quad(P(b,b.lo,b.ze-.12),P(a,a.lo,a.ze-.12),P(a,a.lo,a.ze+t),P(b,b.lo,b.ze+t),mul(col,.8));S.quad(P(a,a.hi,a.ze-.12),P(b,b.hi,b.ze-.12),P(b,b.hi,b.ze+t),P(a,a.hi,a.ze+t),mul(col,.8));
    const m=(a.u+b.u)/2,c=(a.c+b.c)/2,w=(a.hi-a.lo)/2;for(const v of w>3.4?[c-w*.45,c+w*.45]:[c]){block(m,v,a.ze+.02,a.ze+.1,1.25,.07,[255,252,240],1,true);const [x,y]=W(m,v);glow.push([x,y,5.4,Math.max(3,w*.9),yaw,.9,-2]);}
    // 設備：長椅、垃圾桶、販賣機、候車的人
    const R=rnd(),r=rowAt(pl,m);if(r){if(R<.62){block(m,c,PZ+.40,PZ+.47,1.1,.22,[96,132,160],.3);block(m,c,PZ+.47,PZ+.86,1.1,.03,[96,132,160],.3);for(const e of [-.9,.9])block(m+e,c,PZ,PZ+.4,.04,.2,STEEL);}
     else if(R<.74){for(const e of [-.62,.62]){block(m+e,c,PZ,PZ+1.85,.52,.38,e<0?[196,66,56]:[66,112,164],.4);for(const s of [-1,1]){const [x,y]=W(m+e,c+s*.39);S.box(x,y,PZ+.75,PZ+1.7,.42,.02,yaw,[236,240,236],1);}}}
     for(let k=0;k<3;k++)if(rnd()<.5){const side=rnd()<.5&&r.a||!r.b?r.lo+1.3+rnd()*1.1:r.hi-1.3-rnd()*1.1,[x,y]=W(a.u+rnd()*st,side);person(people,x,y,PZ,rnd()*6.28,rnd);}}}
   prev=q;}}
 // 站名牌（雙面）與吊牌
 const board=(tex,u,v,z,w,h,rot,parent=group)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:'#ffffff',emissiveIntensity:0,roughness:.6,side:THREE.DoubleSide})),[x,y]=W(u,v);m.position.set(x,y,z);m.rotation.order='ZXY';m.rotation.set(Math.PI/2,0,yaw+rot);parent.add(m);lights.push(m.material);return m;};
 const name=signTexture(THREE,[['臺 南',74,.5,.36],['Tainan',26,.5,.70,600]],{w:640,h:160});
 for(const pl of plats)for(const u of [-96,-44,24,74]){const r=rowAt(pl,u);if(!r)continue;const v=(r.lo+r.hi)/2;board(name,u,v,PZ+2.15,3.1,.78,0);for(const e of [-1.45,1.45])block(u+e,v,PZ,PZ+2.56,.04,.04,STEEL);}
 // ── 站內跨線天橋與電梯、跨站天橋（位置照影像與 OSM；u、v 公尺）
 const BZ=RAIL_Z+6.3,BH=2.7,tube=(u0,u1,v0,v1,roof=[226,224,216],legs=true)=>{const hu=(u1-u0)/2,hv=(v1-v0)/2,u=(u0+u1)/2,v=(v0+v1)/2,alongV=hv>hu;block(u,v,BZ-.42,BZ,hu,hv,CONCRETE_D,0,true);block(u,v,BZ,BZ+BH,hu-.08,hv-.08,WALL);block(u,v,BZ+BH,BZ+BH+.24,hu+.2,hv+.2,roof);
  for(const s of [-1,1])alongV?block(u+s*(hu-.05),v,BZ+1.0,BZ+2.15,.06,hv-.5,GLASS,.75):block(u,v+s*(hv-.05),BZ+1.0,BZ+2.15,hu-.5,.06,GLASS,.75);
  if(alongV)for(let q=v0+1.6;q<v1;q+=2.4)for(const s of [-1,1])block(u+s*(hu-.02),q,BZ+1,BZ+2.15,.07,.05,WHITE);
  if(legs){const n=Math.max(1,Math.round((alongV?hv:hu)*2/11));for(let i=0;i<=n;i++){const a=alongV?u:u0+(u1-u0)*i/n,b=alongV?v0+(v1-v0)*i/n:v;if(railV(a).every(r=>Math.abs(r-b)>2.1))block(a,b,0,BZ-.4,.34,.34,CONCRETE);}}};
 const lift=(u,v)=>{block(u,v,PZ,BZ+BH+.5,1.5,1.5,WALL);block(u,v,PZ+.2,PZ+2.3,1.52,.62,GLASS,.75);block(u,v,BZ+BH+.5,BZ+BH+.7,1.75,1.75,[214,212,204]);};
 tube(-16,-9,-23,3);lift(-12.5,1.5);lift(-12.5,-21);tube(130,137,-1,44);tube(120,137,-20,-1,[186,188,182]);
 // 天橋下月台的樓梯：踏階與斜頂
 const stairs=(u0,u1,v,w,zHi,zLo)=>{const n=26,d=u1>u0?1:-1;for(let i=0;i<n;i++){const a=u0+(u1-u0)*(i+.5)/n,z=zHi+(zLo-zHi)*(i+1)/n;block(a,v,Math.max(0,z-.5),z,Math.abs(u1-u0)/n/2,w/2,i%2?CONCRETE:mul(CONCRETE,.93));}const P=(u,o,z)=>[...W(u,v+o),z],h=2.55;const q=(o0,o1,z,c)=>{const A=P(u0,o0,zHi+z),B=P(u1,o0,zLo+z),C=P(u1,o1,zLo+z),D=P(u0,o1,zHi+z);d>0?S.quad(A,B,C,D,c):S.quad(D,C,B,A,c);d>0?S.quad(D,C,B,A,mul(c,.7)):S.quad(A,B,C,D,mul(c,.7));};q(-w/2-.15,w/2+.15,h,[214,212,204]);for(const s of [-1,1]){const A=P(u0,s*w/2,zHi),B=P(u1,s*w/2,zLo),C=P(u1,s*w/2,zLo+1.1),D=P(u0,s*w/2,zHi+1.1);S.quad(A,B,C,D,WALL);S.quad(D,C,B,A,WALL);for(let i=0;i<=5;i++){const t=i/5,u=u0+(u1-u0)*t,z=zHi+(zLo-zHi)*t;block(u,v+s*w/2,z+1.1,z+h,.05,.05,STEEL);}}};
 stairs(119,100,.6,3,BZ,PZ);stairs(119,103,-14.5,4,BZ,PZ);
 // 地下道出入口（站內人行地下道）
 for(const v of [1.3,-15]){block(38,v,PZ,PZ+2.3,4.6,1.7,WALL);block(38,v,PZ+1.1,PZ+1.95,4.62,1.72,GLASS,.75);block(38,v,PZ+2.3,PZ+2.48,4.9,1.95,CONCRETE);}
 // 站前：計程車排班
 for(let i=0;i<7;i++){const [x,y]=W(-22+i*5.4,-73);if(i!==3)car(S,x,y,Z.road+.01,yaw+Math.PI,11);}
 // ── 電桿與電車線：每 45 公尺一座門型架，跨過該處所有股道；平交道、天橋、跨線橋旁不立
 const longest=data.routes.map(r=>r.coordinates).sort((a,b)=>b.length-a.length)[0].map(world),deckPts=model.decks.flatMap(d=>{const o=[];for(let i=0;i<d.p.length;i+=3)if(d.p[i+2]>4.5)o.push([d.p[i],d.p[i+1]]);return o;});
 const blocked=(x,y)=>{const [u,v]=UV(x,y);return gapAt(x,y)||(Math.abs(v)<30&&((u>-19&&u<-6)||(u>117&&u<140)))||deckPts.some(q=>Math.hypot(q[0]-x,q[1]-y)<13);};
 {const f=frames(longest);let i=1,next=20;const L=f.at(-1).s;while(next<L){while(i<f.length-1&&f[i].s<next)i++;const a=f[i-1],b=f[i],t=(next-a.s)/(b.s-a.s||1),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,l=Math.hypot(b.x-a.x,b.y-a.y)||1,dx=(b.x-a.x)/l,dy=(b.y-a.y)/l;if(blocked(x,y)){next+=6;continue;}next+=45;
   const o=section(x,y,dx,dy,26);if(!o.length)continue;const T=at(x,y),h=Math.atan2(dy,dx),lo=o[0]-3.05,hi=o.at(-1)+3.05,P=v=>[x-dy*v,y+dx*v],top=MESSENGER_Z+.75;
   for(const v of [lo,hi]){const [px,py]=P(v);T.box(px,py,0,top+.35,.13,.13,h,STEEL,.2);T.box(px,py,0,.42,.34,.34,h,CONCRETE);}
   {const [px,py]=P((lo+hi)/2),w=(hi-lo)/2;for(const z of [top-.38,top])T.box(px,py,z,z+.09,.06,w,h,STEEL,.2,true);const n=Math.max(3,Math.round(w*2/1.1));for(let k=0;k<n;k++){const v0=lo+(hi-lo)*k/n,v1=lo+(hi-lo)*(k+1)/n,A=P(v0),B=P(v1),z0=k%2?top-.34:top+.04,z1=k%2?top+.04:top-.34;T.quad([...A,z0-.03],[...B,z1-.03],[...B,z1+.03],[...A,z0+.03],STEEL);T.quad([...B,z1-.03],[...A,z0-.03],[...A,z0+.03],[...B,z1+.03],STEEL);}}
   for(const v of o){const [px,py]=P(v);T.box(px,py,MESSENGER_Z,top-.38,.05,.05,h,[142,96,72],.3);const [ax,ay]=P(v+.55);T.box(ax,ay,WIRE_Z+.02,WIRE_Z+.07,.03,.62,h,STEEL);T.box(...P(v+1.1),WIRE_Z,MESSENGER_Z+.05,.03,.03,h,STEEL);}}}
 const wireGeo=new THREE.BufferGeometry();wireGeo.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));const wire=new THREE.LineSegments(wireGeo,new THREE.LineBasicMaterial({color:'#40474a',transparent:true,opacity:.7,depthWrite:false}));wire.name='wires';group.add(wire);
 // ── 平交道：鋪面、引道、警示標線；遮斷機另外做成會動的網格
 const gates=[];
 for(const c of cross){const cs=Math.cos(c.a),sn=Math.sin(c.a),T=at(c.x,c.y),P=(u,v,z)=>[c.x+cs*u-sn*v,c.y+sn*u+cs*v,z],o=section(c.x,c.y,-sn,cs,34).map(v=>-v).sort((a,b)=>a-b);if(!o.length)continue;const a=o[0]-1.9,b=o.at(-1)+1.9,w=c.w/2,zt=RAIL_Z-.015,flat=(u0,u1,z0,z1,col,v0=-w,v1=w)=>T.quad(P(u0,v0,z0),P(u1,v0,z1),P(u1,v1,z1),P(u0,v1,z0),col);
  flat(a,b,zt,zt,[104,104,102]);flat(a-6,a,.02,zt,ASPHALT);flat(b,b+6,zt,.02,ASPHALT);for(const r of o)for(const e of [-.5335,.5335])flat(r+e-.09,r+e+.09,zt+.006,zt+.006,[70,70,68]);for(const s of [-1,1]){T.quad(P(a,s*w,0),P(b,s*w,0),P(b,s*w,zt),P(a,s*w,zt),CONCRETE);T.quad(P(b,s*w,0),P(a,s*w,0),P(a,s*w,zt),P(b,s*w,zt),CONCRETE);}
  for(let v=-w+.4;v<w-.6;v+=1.5)for(const [u,s] of [[a-1.6,1],[b+1.6,-1]]){const z=.02+(zt-.02)*(6-1.6)/6+.014;T.quad(P(u-.45,v,z),P(u+.45,v+.45,z),P(u+.45,v+.95,z),P(u-.45,v+.5,z),YELLOW);}
  for(const [u,s] of [[a-2.6,-1],[b+2.6,1]])for(const side of [-1,1]){const v=side*(w+.55),[x,y]=P(u,v,0);T.tube(x,y,0,3.3,.07,[232,186,60],0,6);T.box(x,y,0,1.15,.24,.3,c.a,[228,226,216]);T.box(x,y,2.5,2.86,.1,.62,c.a,DARK);T.box(...P(u,v,0).slice(0,2),3.0,3.16,.03,.62,c.a+.0,[240,214,70]);gates.push({x,y,a:c.a,side,len:Math.min(w*.98,8.5),s,u:Math.random});}
  glow.push([c.x,c.y,b-a+8,c.w+4,c.a,.55,-1]);}
 for(const g of gates)delete g.u;
 const arms=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.6}),gates.length*8),lamps=new THREE.InstancedMesh(new THREE.BoxGeometry(.07,.26,.26),new THREE.MeshBasicMaterial(),gates.length*2),state=cross.map(()=>0);arms.name='crossing-arms';lamps.name='crossing-lamps';arms.castShadow=true;arms.frustumCulled=lamps.frustumCulled=false;group.add(arms,lamps);
 const Mx=new THREE.Matrix4(),Qx=new THREE.Quaternion(),Ex=new THREE.Euler(0,0,0,'ZYX'),Vx=new THREE.Vector3(),Sx=new THREE.Vector3(),red=new THREE.Color('#c23b2e'),pale=new THREE.Color('#f1ede0'),lit=new THREE.Color(3.2,.35,.25),off=new THREE.Color('#4a1a16');
 for(let i=0;i<gates.length*8;i++)arms.setColorAt(i,i%2?pale:red);
 // trains＝目前在畫面資料裡的列車世界座標；離平交道 420 公尺內就放下遮斷機
 const gateOf=gates.map(g=>cross.reduce((m,c,i)=>Math.hypot(c.x-g.x,c.y-g.y)<Math.hypot(cross[m].x-g.x,cross[m].y-g.y)?i:m,0));
 function updateCrossings(trains,dt,sec){cross.forEach((c,i)=>{const down=trains.some(t=>Math.hypot(t[0]-c.x,t[1]-c.y)<420);state[i]+=Math.max(-dt/1.6,Math.min(dt/1.6,(down?1:0)-state[i]));});
  gates.forEach((g,k)=>{const t=state[gateOf[k]],e=t*t*(3-2*t),ang=(1-e)*1.42,dir=-g.side;for(let j=0;j<8;j++){const r=(j+.5)*g.len/8,l=Math.cos(ang)*r*dir,x=g.x-Math.sin(g.a)*l,y=g.y+Math.cos(g.a)*l,z=1.05+Math.sin(ang)*r;Ex.set(ang*dir,0,g.a);Qx.setFromEuler(Ex);Mx.compose(Vx.set(x,y,z),Qx,Sx.set(.06,g.len/8,.11));arms.setMatrixAt(k*8+j,Mx);}
   for(let j=0;j<2;j++){const v=(j?1:-1)*.36;Ex.set(0,0,g.a);Qx.setFromEuler(Ex);Mx.compose(Vx.set(g.x-Math.sin(g.a)*v+Math.cos(g.a)*g.s*.12,g.y+Math.cos(g.a)*v+Math.sin(g.a)*g.s*.12,2.68),Qx,Sx.set(1,1,1));lamps.setMatrixAt(k*2+j,Mx);lamps.setColorAt(k*2+j,t>.02&&Math.floor(sec*2.4)%2===j?lit:off);}});
  arms.instanceMatrix.needsUpdate=lamps.instanceMatrix.needsUpdate=true;if(lamps.instanceColor)lamps.instanceColor.needsUpdate=true;}
 // ── 跨線橋：橋面、標線、護欄、橋墩
 for(const d of model.decks){const p=[];for(let i=0;i<d.p.length;i+=3)p.push(d.p.slice(i,i+3));const f=frames(p),h=d.w/2;f.forEach((q,i)=>q.z=Math.max(p[i][2],.03));
  for(let i=1;i<f.length;i++){const a=f[i-1],b=f[i],T=at((a.x+b.x)/2,(a.y+b.y)/2),P=(q,o,z)=>[q.x+q.nx*o,q.y+q.ny*o,z],lo=q=>q.z<2.4?-.05:q.z-1.15,side=(o,z0,z1,c)=>T.quad(P(b,o,z0(b)),P(a,o,z0(a)),P(a,o,z1(a)),P(b,o,z1(b)),c),back=(o,z0,z1,c)=>T.quad(P(a,o,z0(a)),P(b,o,z0(b)),P(b,o,z1(b)),P(a,o,z1(a)),c),band=(o,w,dz,c)=>T.quad(P(b,o-w/2,b.z+dz),P(b,o+w/2,b.z+dz),P(a,o+w/2,a.z+dz),P(a,o-w/2,a.z+dz),c);
   band(0,d.w,0,ASPHALT);if(d.two){band(.13,.12,.016,YELLOW);band(-.13,.12,.016,YELLOW);}else if(i%2)band(0,.13,.016,[224,222,212]);for(const o of [h-.5,-h+.5])band(o,.12,.016,[224,222,212]);
   T.quad(P(a,-h-.25,lo(a)),P(a,h+.25,lo(a)),P(b,h+.25,lo(b)),P(b,-h-.25,lo(b)),CONCRETE_D);side(h+.25,lo,q=>q.z+.95,CONCRETE);back(-h-.25,lo,q=>q.z+.95,CONCRETE);side(-h,q=>q.z,q=>q.z+.95,WALL);back(h,q=>q.z,q=>q.z+.95,WALL);band(h+.125,.25,.95,WALL);band(-h-.125,.25,.95,WALL);}
  let nextPier=18,nextLamp=10;for(let i=1;i<f.length;i++){const q=f[i],c=Math.atan2(-q.nx,q.ny);if(q.s>nextLamp&&q.z>1){nextLamp=q.s+34;const T=at(q.x,q.y),x=q.x+q.nx*(h+.12),y=q.y+q.ny*(h+.12);T.tube(x,y,q.z+.9,q.z+8,.08,STEEL,.3,5,.05);T.box(x-q.nx*1.1,y-q.ny*1.1,q.z+7.9,q.z+8.02,.05,1.1,c,STEEL);T.box(x-q.nx*2.2,y-q.ny*2.2,q.z+7.82,q.z+7.96,.16,.4,c,[232,234,230],1,true);glow.push([q.x,q.y,7,7,c,.9,-1,q.z+.03]);}
   if(q.s<nextPier||q.z<3.2)continue;if(rails.some(r=>r.some((a,k)=>k&&segD(q.x,q.y,r[k-1],a)<6.4)))continue;nextPier=q.s+26;const T=at(q.x,q.y);T.box(q.x,q.y,q.z-2.05,q.z-1.1,.85,h*.94,c,CONCRETE);for(const v of d.w>8?[-h*.55,h*.55]:[0])T.tube(q.x+q.nx*v,q.y+q.ny*v,0,q.z-2,.72,CONCRETE_D,0,10);}}
 // ── 地下道：車道下挖、中隔牆、鐵路下方的箱涵頂板
 for(const c of model.underpasses){const P=(u,v,z)=>[c.c[0]+c.ax*u-c.ay*v,c.c[1]+c.ay*u+c.ax*v,z],T=at(...c.c),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},o=section(...c.c,-c.ay,c.ax,40).map(v=>-v),u0=Math.min(...o,0)-6,u1=Math.max(...o,0)+6,deck=RAIL_Z-1.05,h=Math.atan2(c.ay,c.ax);
  const depth=(u,clear)=>{const d=u<u0?(u+c.LW)/(u0+c.LW):u>u1?(c.LE-u)/(c.LE-u1):1;return Z.road+(deck-clear-Z.road)*smooth(d);},steps=[];for(let u=-c.LW;u<c.LE;u+=4)if(Math.abs(u-u0)>.5&&Math.abs(u-u1)>.5)steps.push(u);steps.push(u0,u1,c.LE);steps.sort((a,b)=>a-b);
  const edges=[c.o0,...c.L.flatMap(l=>[l[0]-l[1]/2,l[0]+l[1]/2]),c.o1];
  for(let i=1;i<steps.length;i++){const a=steps[i-1],b=steps[i],top=a>u0-.01&&b<u1+.01?deck:.45;/* 鐵軌下方的牆只到箱涵頂板 */for(const [v,w,clear] of c.L){const z0=depth(a,clear),z1=depth(b,clear),l=v-w/2,r=v+w/2;T.quad(P(a,l,z0),P(b,l,z1),P(b,r,z1),P(a,r,z0),mul(ASPHALT,.92));if(w>6&&i%2)T.quad(P(a,v-.07,z0+.015),P(b,v-.07,z1+.015),P(b,v+.07,z1+.015),P(a,v+.07,z0+.015),[214,212,202]);
     T.quad(P(b,l,z1),P(a,l,z0),P(a,l,top),P(b,l,top),[196,192,180]);T.quad(P(a,l,z0),P(b,l,z1),P(b,l,top),P(a,l,top),[196,192,180]);T.quad(P(a,r,z0),P(b,r,z1),P(b,r,top),P(a,r,top),[206,202,190]);T.quad(P(b,r,z1),P(a,r,z0),P(a,r,top),P(b,r,top),[206,202,190]);}
   for(let k=0;k<edges.length;k+=2)if(edges[k+1]-edges[k]>.02)T.quad(P(a,edges[k],top),P(b,edges[k],top),P(b,edges[k+1],top),P(a,edges[k+1],top),CONCRETE);}
  const [mx,my]=P((u0+u1)/2,(c.o0+c.o1)/2,0);T.box(mx,my,deck,.035,(u1-u0)/2,(c.o1-c.o0)/2,h,[138,131,116],0,true);for(const u of [u0,u1]){const [x,y]=P(u,(c.o0+c.o1)/2,0);T.box(x,y,deck,1.25,.2,(c.o1-c.o0)/2,h,CONCRETE,0,true);T.box(x,y,.34,.62,.24,(c.o1-c.o0)/2,h,YELLOW);}}
 // ── 收尾
 {const g=S.geometry(THREE),m=new THREE.Mesh(g,solidMaterial);m.name='tainan-platforms';m.castShadow=m.receiveShadow=true;group.add(m);}
 const crowd=new THREE.Mesh(people.geometry(THREE),solidMaterial);crowd.name='people';crowd.castShadow=true;group.add(crowd);
 for(const [k,c] of chunks){const g=c.geometry(THREE);if(!g)continue;const m=new THREE.Mesh(g,solidMaterial);m.name='rail-'+k;m.castShadow=m.receiveShadow=true;group.add(m);}
 return{group,near,wire,crowd,glow,signs:lights,updateCrossings,gates:state,stationBox,toWorld:W,toStation:UV};}
function segD(x,y,a,b){const vx=b[0]-a[0],vy=b[1]-a[1],l=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/l));return Math.hypot(x-a[0]-t*vx,y-a[1]-t*vy);}
const CLOTH=[[196,72,60],[58,96,140],[232,228,218],[64,70,76],[212,166,72],[104,140,118],[168,152,136],[126,96,128]],SKIN=[214,176,146],HAIR=[42,38,36];
function person(S,x,y,z,yaw,rnd){const c=CLOTH[Math.floor(rnd()*CLOTH.length)],l=CLOTH[Math.floor(rnd()*4)+2],h=.94+rnd()*.12;S.tube(x,y,z,z+.82*h,.13,mul(l,.6),0,6,.16);S.tube(x,y,z+.80*h,z+1.42*h,.19,c,0,6,.15);S.tube(x,y,z+1.42*h,z+1.5*h,.06,SKIN,0,5);S.tube(x,y,z+1.48*h,z+1.64*h,.105,SKIN,0,7,.11);S.tube(x,y,z+1.62*h,z+1.74*h,.12,HAIR,0,7,.05);if(rnd()<.35)S.box(x+Math.cos(yaw)*.25,y+Math.sin(yaw)*.25,z,z+.55,.17,.12,yaw,CLOTH[Math.floor(rnd()*CLOTH.length)]);}
