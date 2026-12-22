// 補線核對：(a) 既有路徑在插點前後節點序（去掉新節點）、起訖、幾何長度不變；(b) 新路徑無折返、列出最大轉折角。
// 用法：node scripts/k_path_check.mjs <基準 verified-sidings.js 的絕對路徑> <新路徑編號>...
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const phys=path.join(here,'../rail-3d/physical');
const {withDirectionalTracks}=await import(pathToFileURL(path.join(phys,'directional-tracks.js')));
const {withVerifiedSidings}=await import(pathToFileURL(path.join(phys,'verified-sidings.js')));
const baseSrc=readFileSync(process.argv[2],'utf8').replace("'../integration/train-path.js'",JSON.stringify(pathToFileURL(path.join(phys,'../integration/train-path.js')).href));
const dir=mkdtempSync(path.join(process.env.TMPDIR||tmpdir(),'kbase-')); writeFileSync(path.join(dir,'vs.mjs'),baseSrc);
const base=await import(pathToFileURL(path.join(dir,'vs.mjs')));
const src=JSON.parse(readFileSync(path.join(phys,'network.json')));
const directed=withDirectionalTracks(src), A=base.withVerifiedSidings(directed), B=withVerifiedSidings(directed);
if (A===directed || B===directed) { console.log('版本守衛退回', A===directed, B===directed); process.exit(1); }
const R=6371008.8, rad=x=>x*Math.PI/180;
const dist=(a,b)=>{const dl=rad(b[1]-a[1]),dn=rad(b[0]-a[0]),m=rad((a[1]+b[1])/2);return R*Math.hypot(dl,dn*Math.cos(m));};
function unfold(pack,id){const p=pack.paths[id],nodes=[],co=[];
  for(const [wi,s,n] of p.walk){const w=pack.ways[wi],sg=Math.sign(n);for(let j=0;j<Math.abs(n);j++){const i=s+j*sg,a=i+(sg<0?1:0),b=i+(sg>0?1:0);if(!nodes.length){nodes.push(w.nodes[a]);co.push(w.coordinates[a]);}
    if(w.nodes[a]!==nodes.at(-1)) throw new Error(id+' 斷開 '+w.id); nodes.push(w.nodes[b]);co.push(w.coordinates[b]);}}
  let L=0;for(let i=1;i<co.length;i++)L+=dist(co[i-1],co[i]);return {nodes,co,L,p};}
let changed=0,bad=0;
for (const id of Object.keys(A.paths)) {
  const a=unfold(A,id), b=unfold(B,id);
  if (a.nodes.join()===b.nodes.join()) continue;
  changed++; (globalThis.ch||=[]).push(id+':'+(b.L-a.L).toExponential(1));
  const keep=new Set(a.nodes), f=b.nodes.filter(n=>keep.has(n));
  const ok=f.join()===a.nodes.join() && Math.abs(a.L-b.L)<1e-3 && a.p.from===b.p.from && a.p.to===b.p.to;
  if(!ok){bad++;console.log('既有路徑改變',id,(b.L-a.L).toFixed(4),f.length,a.nodes.length);}
}
console.log('既有路徑節點序有變（插點）',changed,'條，幾何不符',bad,'條',(globalThis.ch||[]).join(' '));
for (const id of process.argv.slice(3)) {
  const {nodes,co,L,p}=unfold(B,id);
  const xy=co.map(c=>[rad(c[0])*Math.cos(rad(co[0][1]))*R,rad(c[1])*R]);
  let maxTurn=0,at=null;const turns=[];
  for(let i=1;i<xy.length-1;i++){const u=[xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]],v=[xy[i+1][0]-xy[i][0],xy[i+1][1]-xy[i][1]];
    const nu=Math.hypot(...u),nv=Math.hypot(...v);if(nu<1e-6||nv<1e-6)continue;
    const ang=Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/nu/nv)))*180/Math.PI;turns.push([ang,nodes[i]]);if(ang>maxTurn){maxTurn=ang;at=nodes[i];}}
  let folds=0;
  for(let i=0;i<xy.length-1;i++)for(let j=i+5;j<xy.length-1;j++){
    if(Math.hypot(xy[i][0]-xy[j][0],xy[i][1]-xy[j][1])>=15)continue;
    const u=[xy[i+1][0]-xy[i][0],xy[i+1][1]-xy[i][1]],v=[xy[j+1][0]-xy[j][0],xy[j+1][1]-xy[j][1]];
    const d=(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)||1);if(d<-0.5)folds++;}
  const dup=nodes.length-new Set(nodes).size;
  const top=turns.sort((a,b)=>b[0]-a[0]).slice(0,3).map(([a,n])=>n+':'+a.toFixed(2)+'°').join(' ');
  console.log('新路徑',id,p.from,'→',p.to,'長',L.toFixed(3),'(lengthM',p.lengthM.toFixed(3)+')','折返',folds,'重複節點',dup,'前三大轉折',top);
}
