// 車窗外場線的圖資與量測，build_ride_yards.mjs 用。
import fs from 'node:fs';
import zlib from 'node:zlib';
import { tm2 } from './ride-map-yards.mjs';

export function loadWays(file) {
  const {ways}=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  return ways.map(([id,tags,c,tra])=>({id,tags,tra:!!tra,geometry:Array.from({length:c.length/2},(_,i)=>[c[2*i]/1e7,c[2*i+1]/1e7])}));
}
// 圖資折線取樣成每 2 m 一點；轉折處用 Catmull-Rom 圓滑，原本的節點都留著
export function sample(elements){
 const out=[];
 for(const e of elements){const g=e.tags;if(!e.geometry||/construction|disused|proposed|abandoned/.test(g.railway))continue;
  const n=e.geometry.map(v=>tm2(...v)),p=n.filter((q,i)=>!i||Math.hypot(q[0]-n[i-1][0],q[1]-n[i-1][1])>.05),pts=[],node=[];
  for(let i=0;i+1<p.length;i++){const a=p[i],b=p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(L/2));
   // 切線取前後兩段的方向平均；轉角太大（岔道的折角）就不圓滑。圖資的折線離真的股道通常不到 1 m，
   // 所以每一段最多只鼓出約 1 m：長直線保持直的，彎度留給短的那段，兩段都放不下才留一點折角給下面磨圓
   const ang=(u,v)=>Math.atan2(v[1]-u[1],v[0]-u[0]),A=ang(a,b),tan=(j)=>{if(j<=0||j>=p.length-1)return[Math.cos(A),Math.sin(A)];let t=ang(p[j],p[j+1])-ang(p[j-1],p[j]);t=Math.atan2(Math.sin(t),Math.cos(t));const l1=Math.hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1]),l2=Math.hypot(p[j+1][0]-p[j][0],p[j+1][1]-p[j][1]),f=Math.abs(t),c1=5/l1,c2=5/l2;
     if(f>.348)return[Math.cos(A),Math.sin(A)];let x=f*l1/(l1+l2),y=f-x;if(x>c1){x=c1;y=Math.min(c2,f-x)}else if(y>c2){y=c2;x=Math.min(c1,f-y)}
     const z=A+Math.sign(t)*(j===i+1?x:-y);return[Math.cos(z),Math.sin(z)]},t0=tan(i),t1=tan(i+1);
   if(!i){pts.push([...a]);node.push(1)}
   for(let k=1;k<=m;k++){const u=k/m,h=[2*u**3-3*u*u+1,(u**3-2*u*u+u)*L,3*u*u-2*u**3,(u**3-u*u)*L];pts.push([0,1].map(z=>h[0]*a[z]+h[1]*t0[z]+h[2]*b[z]+h[3]*t1[z]));node.push(k===m?1:0);}}
  // 圖資的折角太硬（半徑小於 40 m）就把前後磨圓，兩端不動
  for(let pass=0;pass<60;pass++){let any=0;const q=pts.map(p=>[...p]);for(let i=1;i+1<pts.length;i++){let bad=0;for(let k=Math.max(1,i-3);k<=Math.min(pts.length-2,i+3);k++){const u=[q[k][0]-q[k-1][0],q[k][1]-q[k-1][1]],v=[q[k+1][0]-q[k][0],q[k+1][1]-q[k][1]],l=Math.hypot(...u)*Math.hypot(...v)||1;if(Math.abs(u[0]*v[1]-u[1]*v[0])/l>.05){bad=1;break}}
    if(bad){any=1;for(const z of [0,1])pts[i][z]=q[i][z]*.5+(q[i-1][z]+q[i+1][z])*.25;}}if(!any)break;}
  if(pts.length>1)out.push({id:e.id,tags:g,pts,node,ends:[n[0],n.at(-1)]});}
 return out;
}

const AHEAD=230, WIDE=300;
const key=(E,N)=>Math.floor(E/200)+','+Math.floor(N/200);
// 逐站間把車窗頁真的蓋出來。圖資每 2 m 一點，記下在本線哪裡、有沒有畫、畫在哪、多高。
export async function measure(id, elements) {
 const {open,journey,trio,data}=await import('../check_drive_platforms.mjs');
 const ways=sample(elements),grid=new Map();
 ways.forEach((w,i)=>w.pts.forEach((p,j)=>{const c=key(p[0],p[1]);if(!grid.has(c))grid.set(c,[]);grid.get(c).push([i,j])}));
 const afr=id.startsWith('afr'),pair=afr?.83:id.startsWith('mrt-BR')?2.9:1.503;
 const last=data(id).legs.length-1,{url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
 const page=open(url,plan,{lineEnds:!id.startsWith('mrt-')}),out=[],axis=[];
 for(let i=0;i<=last;i++){
  const t=page.trip(i),{list,draw}=await page.build(t,{rails:true}),L=t.length,F=[],cells=new Set();
  let E0,N0;
  for(let s=-AHEAD;s<=L+AHEAD;s+=2){let P,a;try{P=t.position(s);a=t.at(s)}catch{continue}if(!P||!Number.isFinite(P[0]))continue;E0=P[0]-a.x;N0=P[1]+a.z;let k=0;try{k=t.kind(s)}catch{}F.push([s,P[0],P[1],a.y,k]);if(s>=0&&s<=L)axis.push([+P[0].toFixed(2),+P[1].toFixed(2),+a.y.toFixed(2),k]);
   if(!(F.length%20))for(let x=-300;x<=300;x+=200)for(let y=-300;y<=300;y+=200)cells.add(key(P[0]+x,P[1]+y));}
  const seen=new Set(),vs=new Map(),put=(E,N,y)=>{const c=Math.floor(E/3)*1e6+Math.floor(N/3);let b=vs.get(c);if(!b)vs.set(c,b=[]);b.push(E,N,y)};
  for(let c=-AHEAD+60;c-60<=L+AHEAD;c+=120){draw(c);for(const o of list)if(o.name==='section')o.traverseVisible(m=>{if(!m.isMesh||m.name!=='rail'||seen.has(m.geometry.uuid))return;seen.add(m.geometry.uuid);
    const p=m.geometry.attributes.position,had=new Set();for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),h=Math.round(x*50)+','+Math.round(z*50)+','+Math.round(y*50);if(had.has(h))continue;had.add(h);put(E0+x,N0-z,y);}})}
  const fg=new Map();F.forEach((f,j)=>{const c=Math.floor(f[1]/50)+','+Math.floor(f[2]/50);if(!fg.has(c))fg.set(c,[]);fg.get(c).push(j)});
  const near=(E,N)=>{const x=Math.floor(E/50),y=Math.floor(N/50);let bd=(WIDE+20)**2,bi=-1;for(let r=0;r<=7;r++){for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){if(Math.max(Math.abs(u),Math.abs(v))!==r)continue;for(const j of fg.get((x+u)+','+(y+v))||[]){const d=(F[j][1]-E)**2+(F[j][2]-N)**2;if(d<bd){bd=d;bi=j}}}if(bi>=0&&bd<(r*50)**2)break;}return bi;};
  const rows={};
  for(const c of cells)for(const [wi,pi] of grid.get(c)||[]){
   const w=ways[wi],q=w.pts[pi],j=near(q[0],q[1]);if(j<1||j>=F.length-1)continue;
   const a=F[j-1],b=F[j+1],l=Math.hypot(b[1]-a[1],b[2]-a[2]),ux=(b[1]-a[1])/l,uy=(b[2]-a[2])/l,dx=q[0]-F[j][1],dy=q[1]-F[j][2],s=F[j][0]+dx*ux+dy*uy,d=dx*uy-dy*ux;
   if(Math.abs(d)>WIDE)continue;
   // 這一點的行向，左右找一對鋼軌
   const A=w.pts[Math.max(0,pi-1)],B=w.pts[Math.min(w.pts.length-1,pi+1)],m=Math.hypot(B[0]-A[0],B[1]-A[1])||1,vx=(B[0]-A[0])/m,vy=(B[1]-A[1])/m,got=[];
   for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){const r=vs.get((Math.floor(q[0]/3)+u)*1e6+Math.floor(q[1]/3)+v);if(r)for(let k=0;k<r.length;k+=3){const ex=r[k]-q[0],ey=r[k+1]-q[1],lo=ex*vx+ey*vy,la=ex*vy-ey*vx;if(Math.abs(lo)<1.15&&Math.abs(la)<3.2+pair/2)got.push([la,r[k+2]]);}}
   let best=null;got.sort((x,y)=>x[0]-y[0]);
   for(let x=0;x<got.length;x++)for(let y=x+1;y<got.length&&got[y][0]-got[x][0]<pair+.1;y++)if(Math.abs(got[y][0]-got[x][0]-pair)<.09&&Math.abs(got[y][1]-got[x][1])<.06){const o=(got[x][0]+got[y][0])/2;if(Math.abs(o)<2.6&&(!best||Math.abs(o)<Math.abs(best[0])-.05||Math.abs(Math.abs(o)-Math.abs(best[0]))<=.05&&got[x][1]>best[1]))best=[o,got[x][1]];}
   (rows[w.id]||=[]).push([pi,Math.round(s*10)/10,Math.round(d*100)/100,F[j][4],best?+best[0].toFixed(2):null,best?+best[1].toFixed(2):+F[j][3].toFixed(2)]);
  }
  for(const k in rows)rows[k].sort((a,b)=>a[0]-b[0]);
  out.push({i,c:[+t.a.s.toFixed(1),+t.b.s.toFixed(1)],L:+L.toFixed(1),a:t.a.name,b:t.b.name,rows});
 }
 return {id,legs:out,axis};
}
// 臺鐵只需要各方向的中心線與軌面高度。
export async function centreline(id) {
 const {open,journey,trio,data}=await import('../check_drive_platforms.mjs');
 const last=data(id).legs.length-1,{url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v),page=open(url,plan,{lineEnds:true}),axis=[];
 for(let i=0;i<=last;i++){const t=page.trip(i);for(let s=0;s<=t.length;s+=4){const P=t.position(s),a=t.at(s);axis.push([+P[0].toFixed(2),+P[1].toFixed(2),+a.y.toFixed(2),t.kind(s)])}}
 return {id,axis};
}
