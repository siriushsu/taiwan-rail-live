// 列車視角道路離線量測共用：讀正式站同一版圖磚與軌道，照場景包 EC() 的規則重算每條路的路面。
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';import vm from 'node:vm'
import {fileURLToPath} from 'node:url'
export const W=fileURLToPath(new URL('../..',import.meta.url)).replace(/\/$/,'')
// 輸入資料夾，內容見 README.md
export const DATA=process.env.RIDE_ROADS_DATA;if(!DATA)throw Error('請用 RIDE_ROADS_DATA 指定輸入資料夾，內容見 scripts/ride-roads/README.md')
const T=JSON.parse(fs.readFileSync(path.join(DATA,'tiles.json')))
export const where={...T.met,...T.all,...T.tra}
export const B=1280,key=(i,j)=>'E'+i+'_N'+j
export function load(dirs=[]){const M=new Map
 for(const [id,p0] of Object.entries(where)){const p=dirs.map(d=>d+'/'+id+'.bin').find(q=>fs.existsSync(q))||p0
  const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(p))),[i,j]=id.match(/\d+/g).map(Number)
  const h=Float32Array.from(d[0],(v,k)=>!d[1][k]&&v<95?-1.2:Math.max(.67,v*.1))
  M.set(id,{id,i,j,E:i*B,N:j*B,d,uncut:h,h:h.slice(),hT:h.slice()})}
 return M}
export function lines(){const out=[]
 for(const root of ['ride/runtime','ride/tra/runtime','ride/all/runtime'])for(const f of fs.readdirSync(`${W}/${root}/lines`)){
  const id=f.slice(0,-3),c={window:{}};c.globalThis=c.window
  vm.runInNewContext(fs.readFileSync(`${W}/${root}/lines/${f}`,'utf8'),c)
  let p=c.window.railPath;const q=`${W}/${root}/modules/curves/data/js/${f}`
  if(fs.existsSync(q)){const k={window:{}};vm.runInNewContext(fs.readFileSync(q,'utf8'),k);const e=k.window.curve90Data[id];p=e.c||e.p}
  if(p)out.push({id,p})}
 return out}
// 最近軌道索引（64 m 格）
export function rails(L=lines()){const C=64,g=new Map,S=[]
 for(const {id,p} of L)for(let k=1;k<p.length;k++){const a=p[k-1],b=p[k],n=S.push([a[0],a[1],a[2],a[3],b[0],b[1],b[2],b[3],a[4],b[4],id])-1
  const m=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/32)),seen=new Set
  for(let t=0;t<=m;t++){const q=Math.floor((a[0]+(b[0]-a[0])*t/m)/C)+Math.floor((a[1]+(b[1]-a[1])*t/m)/C)*1e5;if(!seen.has(q)){seen.add(q);g.has(q)||g.set(q,[]);g.get(q).push(n)}}}
 const near=(x,y,R=320,open=false)=>{let best=null,r=Math.ceil(R/C),cx=Math.floor(x/C),cy=Math.floor(y/C)
  for(let q=0;q<=r;q++){if(best&&best.d<(q-1)*C)break
   for(let i=-q;i<=q;i++)for(let j=-q;j<=q;j++){if(Math.max(Math.abs(i),Math.abs(j))!==q)continue
    for(const n of g.get(cx+i+(cy+j)*1e5)||[]){const s=S[n];if(open&&s[8]===2&&s[9]===2)continue
     const dx=s[4]-s[0],dy=s[5]-s[1],t=Math.max(0,Math.min(1,((x-s[0])*dx+(y-s[1])*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(x-s[0]-dx*t,y-s[1]-dy*t)
     if(!best||d<best.d)best={d,y:s[2]==null||s[6]==null?null:t<.5?s[2]:s[6],yy:s[2]==null||s[6]==null?null:s[2]+(s[6]-s[2])*t,s:s[3]+(s[7]-s[3])*t,kind:t<.5?s[8]:s[9],id:s[10],dx,dy}}}}
  return best&&best.d<=R?best:null}
 return {S,near}}
export const bil=(n,t,e)=>{const a=Math.max(0,Math.min(63.999999,t/20)),i=Math.max(0,Math.min(63.999999,e/20)),o=a|0,r=i|0,s=o+r*65,d=a-o,c=i-r;return (n[s]*(1-d)+n[s+1]*d)*(1-c)+(n[s+65]*(1-d)+n[s+66]*d)*c}
export const tri=(n,t,e)=>{const a=Math.min(63.99999,Math.max(0,t/20)),i=Math.min(63.99999,Math.max(0,e/20)),o=(a|0)+(i|0)*65,r=a%1,s=i%1;return r+s<=1?n[o]*(1-r-s)+n[o+1]*r+n[o+65]*s:n[o+66]*(r+s-1)+n[o+65]*(1-r)+n[o+1]*(1-s)}
// 軌道旁地形壓低（場景包規則：非隧道段附近的格點 ≤ 軌面−0.64）
export function cut(M,R){for(const s of R.S){if(s[2]==null||s[8]===2)continue
  const m=Math.max(1,Math.ceil(Math.hypot(s[4]-s[0],s[5]-s[1])/4))
  for(let w=0;w<=m;w++){const x=(s[0]+(s[4]-s[0])*w/m)/20,y=(s[1]+(s[5]-s[1])*w/m)/20,k=s[2]+((s[6]??s[2])-s[2])*w/m-.64
   for(let a=Math.floor(x-.46);a<=Math.ceil(x+.46);a++)for(let b=Math.floor(y-.46);b<=Math.ceil(y+.46);b++)
    for(const [i,j] of [[Math.floor(a/64),Math.floor(b/64)],[Math.ceil(a/64)-1,Math.floor(b/64)],[Math.floor(a/64),Math.ceil(b/64)-1],[Math.ceil(a/64)-1,Math.ceil(b/64)-1]]){const t=M.get(key(i,j));if(!t)continue
     const q=a-i*64+(b-j*64)*65;if(k<t.h[q])t.h[q]=k;if(k<t.hT[q]&&s[10].startsWith('tra-'))t.hT[q]=k}}}}
// 一條路的路面取樣點，回傳 {b:橋列, v:半寬, L:[{x,y,top,g:地面}]}；x,y 為 TWD97
export function road(t,k,R){const E=k[0]<0?3:2,v=Math.abs(k[0])*.05,b=E===3&&k.some((q,o)=>o>0&&o%3===0&&q>=12),L=[]
 const z=(q,o,h)=>{const top=(b?bil(t.uncut,q,o):bil(t.h,q,o))+h+.22,w=L.at(-1),len=w?Math.hypot(w.x-q,w.y-o):0;w&&len<.08||L.push({x:q,y:o,top,len,lift:h})}
 z(k[1]*.25,k[2]*.25,b?k[3]*.1:0)
 for(let q=1;q+E<k.length;q+=E){const o=k[q]*.25,h=k[q+1]*.25,g=k[q+E]*.25-o,w=k[q+E+1]*.25-h,n=Math.max(1,Math.ceil(Math.hypot(g,w)/(b?10:15)))
  for(let x=1;x<=n;x++)z(o+g*x/n,h+w*x/n,b?(k[q+2]+(k[q+E+2]-k[q+2])*x/n)*.1:0)}
 const raised=[]
 if(b&&R){for(const p of L)p.r=R.near(t.E+p.x,t.N+p.y,60)
  // 整列離軌道都超過半寬＋2 m 的不抬（場景包的 __p5）
  let near=1e9;for(let q=1;q+E<k.length;q+=E){const x=k[q]*.25,y=k[q+1]*.25,dx=k[q+E]*.25-x,dy=k[q+E+1]*.25-y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/2));for(let i=0;i<=n;i++){const r=R.near(t.E+x+dx*i/n,t.N+y+dy*i/n,v+3);if(r&&r.d<near)near=r.d}if(near-v<=2)break}
  if(near-v<=2)for(const p of L)p.keep=1
  for(let q=1;q<L.length;q++){const o=L[q-1],h=L[q],r=R.near(t.E+(o.x+h.x)/2,t.N+(o.y+h.y)/2,60);if(!r||r.y==null||r.d>7+v+h.len/2||near-v>2&&r.id.startsWith('tra-'))continue
   if(Math.max(o.top,h.top)<r.y-1.4)continue
   if(o.top<r.y+7.55||h.top<r.y+7.55)raised.push(q);o.top=Math.max(o.top,r.y+7.55);h.top=Math.max(h.top,r.y+7.55)
   if(r.kind===2){o.top=Math.max(o.top,r.y+8.4);h.top=Math.max(h.top,r.y+8.4)}}
  for(let q=1;q<L.length;q++)L[q].top=Math.max(L[q].top,L[q-1].top-.14*L[q].len)
  for(let q=L.length-2;q>=0;q--)L[q].top=Math.max(L[q].top,L[q+1].top-.14*L[q+1].len)}
 // 台鐵包：不抬的橋列整列跟著挖過的地面下沉
 if(b&&R)for(const p of L)if(!p.keep)p.top+=(p.sink=bil(t.hT,p.x,p.y)-bil(t.uncut,p.x,p.y))
 return {b,v,L,raised}}
