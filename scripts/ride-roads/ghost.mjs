// RIDE_ROADS_DATA=<輸入資料夾> node ghost.mjs <素材資料夾…>：取樣街廓貼圖，看圖磚的平面路有沒有畫在貼圖上，寫 ghost_raw.json
import sharp from 'sharp';import fs from 'node:fs';import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {load,rails,B,DATA} from './base.mjs'
// 街廓貼圖的素材資料夾（各自含 cell/ 與 img/ 或 plot/），由命令列給
const dirs=process.argv.slice(2)
const cells=()=>{const out=[];for(const d of dirs)if(fs.existsSync(d+'/cell'))for(const f of fs.readdirSync(d+'/cell')){if(!f.endsWith('.json'))continue;const k=f.slice(0,-5),s=fs.readFileSync(d+'/cell/'+f,'utf8').slice(0,90),m=s.match(/"X": ?(-?[\d.]+), ?"Y": ?(-?[\d.]+), ?"size": ?([\d.]+)/);if(!m){console.log('格式',f,s);continue}out.push({k,X:+m[1],Y:+m[2],size:+m[3],img:[d+'/img/'+k+'.webp',d+'/plot/'+k+'.webp'].find(p=>fs.existsSync(p))})}return out}
if(!isMainThread){sharp.concurrency(1);parentPort.on('message',async({img,pts,size})=>{const {data,info}=await sharp(img).removeAlpha().raw().toBuffer({resolveWithObject:true}),w=info.width,k=w/size,out=new Uint8Array(pts.length/2*3)
  for(let i=0;i<pts.length/2;i++){const x=Math.round(pts[2*i]*k),y=Math.round(pts[2*i+1]*k),s=[0,0,0];let n=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=info.height)continue;const q=(X+Y*w)*3;n++;for(let c=0;c<3;c++)s[c]+=data[q+c]}for(let c=0;c<3;c++)out[i*3+c]=n?s[c]/n:0}
  parentPort.postMessage(out)})}
else{const t0=Date.now(),C=cells(),M=load(),R=rails(),seen=new Set,U=C.filter(c=>!seen.has(c.X+','+c.Y)&&seen.add(c.X+','+c.Y))
 const G=new Map;for(const c of U){const x=c.X+c.size/2,y=c.Y-c.size/2;for(let a=Math.floor((x-176)/176);a<=Math.floor((x+176)/176);a++)for(let b=Math.floor((y-176)/176);b<=Math.floor((y+176)/176);b++){const k=a+','+b;G.has(k)||G.set(k,[]);G.get(k).push(c)}c.pts=[];c.ref=[];c.x=x;c.y=y}
 const P=[] // [id,row,seg]
 for(const t of M.values())t.d[3].forEach((r,n)=>{const E=r[0]<0?3:2;if(E===3&&r.some((q,o)=>o>0&&o%3===0&&q>=12))return
  for(let i=1,s=0;i+E<r.length;i+=E,s++){const x=t.E+r[i]*.25,y=t.N+r[i+1]*.25,X=t.E+r[i+E]*.25,Y=t.N+r[i+E+1]*.25,L=Math.hypot(X-x,Y-y),m=Math.max(1,Math.round(L/6))
   for(let q=0;q<m;q++){const e=x+(X-x)*(q+.5)/m,f=y+(Y-y)*(q+.5)/m,c=G.get(Math.floor(e/176)+','+Math.floor(f/176))?.find(c=>Math.abs(c.x-e)<=176&&Math.abs(c.y-f)<=176);if(!c)continue
    c.pts.push(e-c.X,c.Y-f);c.ref.push(P.push([t.id,n,s,L/m,Math.abs(r[0])*.05,e|0,f|0,0,0,0])-1)}}})
 console.log('格',U.length,'取樣',P.length,((Date.now()-t0)/1e3).toFixed(0)+'s');const Q=U.filter(c=>c.pts.length);let done=0
 await new Promise(ok=>{let live=8;for(let w=0;w<8;w++){const W=new Worker(new URL(import.meta.url));let c;const next=()=>{c=Q.pop();if(!c){W.terminate();if(!--live)ok();return}W.postMessage({img:c.img,pts:c.pts,size:c.size})};W.on('message',o=>{c.ref.forEach((p,i)=>{P[p][7]=o[i*3];P[p][8]=o[i*3+1];P[p][9]=o[i*3+2]});next()});W.on('error',e=>{console.log(String(e));next()});next()}})
 fs.writeFileSync(DATA+'/ghost_raw.json',JSON.stringify(P));console.log('完成',((Date.now()-t0)/1e3).toFixed(0)+'s')
 const H={};let tot=0;for(const p of P){const d=Math.max(p[7],p[8],p[9])-Math.min(p[7],p[8],p[9]),k=Math.min(80,Math.floor(d/8)*8);H[k]=(H[k]||0)+p[3];tot+=p[3]}console.log('彩度分布 km',Object.entries(H).map(([k,v])=>k+':'+(v/1e3).toFixed(0)).join(' '),'共',(tot/1e3).toFixed(0))}
