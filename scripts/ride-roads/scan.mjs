// 全線量測：node scan.mjs [改過的圖磚資料夾]   輸出件數與最差清單
import {load,rails,cut,road,tri,W} from './base.mjs';import fs from 'node:fs'
const t0=Date.now(),dirs=process.argv.slice(2).filter(x=>!x.startsWith('--')),M=load(dirs),R=rails();cut(M,R);console.log('載入',M.size,'張',R.S.length,'段軌',Date.now()-t0,'ms')
const NEAR=250,A={len:0,g:{},kink:{},poke:0,float:0,cross:0},D={len:0,g:{},kink:{},n:0,raised:0},worst=[],dw=[]
const bin=(o,v,l,e)=>{for(const x of e)if(v>x)o[x]=(o[x]||0)+l}
for(const t of M.values())for(let n=0;n<t.d[3].length;n++){const k=t.d[3][n],r=road(t,k,R),{L,v,b}=r;let seen=0,mg=0,mk=0,at=null,ml=0,bad=0,run=0,bump=0
 for(let q=1;q<L.length;q++){const a=L[q-1],c=L[q],mx=(a.x+c.x)/2,my=(a.y+c.y)/2,o=R.near(t.E+mx,t.N+my,NEAR,true);if(!o)continue
  seen+=c.len;const g=Math.abs(c.top-a.top)/(c.len||1),z=L[q+1],k2=z&&z.len>2&&c.len>2?Math.abs((z.top-c.top)/z.len-(c.top-a.top)/c.len):0
  if(!b&&o.d<4)continue
  const S=b?D:A;S.len+=c.len;bin(S.g,g,c.len,[.08,.12,.16,.2,.3,.5]);bin(S.kink,k2,c.len,[.03,.06,.1,.16,.25])
  if(g*c.len>0&&g>.12)bad+=c.len;if(k2>.1)bump+=c.len
  if(g>mg&&c.len>3){mg=g;at=[t.E+mx,t.N+my,o.id,Math.round(o.s),Math.round(o.d)]}mk=Math.max(mk,k2)
  if(!b){const w=Math.hypot(c.x-a.x,c.y-a.y)||1,nx=-(c.y-a.y)/w,ny=(c.x-a.x)/w,top=(a.top+c.top)/2
   let hi=-9,lo=9;for(const s of [-1,-.5,0,.5,1]){const e=tri(t.h,Math.max(0,Math.min(1280,mx+nx*v*s)),Math.max(0,Math.min(1280,my+ny*v*s)))-top;hi=Math.max(hi,e);lo=Math.min(lo,e)}
   if(hi>.03)A.poke+=c.len;if(lo<-1)A.float+=c.len;if(hi-lo>.1*2*v)A.cross+=c.len}}
 if(b&&seen){D.n++;D.raised+=r.raised.length?1:0;dw.push({id:t.id,n,w:2*v,len:Math.round(seen),mg:+mg.toFixed(2),mk:+mk.toFixed(2),bad:Math.round(bad),bump:Math.round(bump),raised:r.raised.length,at})}
 else if(seen)worst.push({id:t.id,n,w:2*v,len:Math.round(seen),mg:+mg.toFixed(2),mk:+mk.toFixed(2),bad:Math.round(bad),bump:Math.round(bump),at})}
const pc=(o,l)=>Object.entries(o).sort((a,b)=>a[0]-b[0]).map(([k,v])=>`>${(k*100).toFixed(0)}%: ${(v/1000).toFixed(1)}km(${(100*v/l).toFixed(1)}%)`).join('  ')
console.log('平面路 離軌250m內',(A.len/1000).toFixed(0),'km\n 縱坡',pc(A.g,A.len),'\n 坡度突變',pc(A.kink,A.len),`\n 地面冒出路面 ${(A.poke/1000).toFixed(1)}km(${(100*A.poke/A.len).toFixed(1)}%)  路面懸空>1m ${(A.float/1000).toFixed(1)}km(${(100*A.float/A.len).toFixed(1)}%)  橫向地形>10% ${(A.cross/1000).toFixed(1)}km(${(100*A.cross/A.len).toFixed(1)}%)`)
console.log('高架',D.n,'列',(D.len/1000).toFixed(0),'km 其中被抬過軌',D.raised,'\n 縱坡',pc(D.g,D.len),'\n 坡度突變',pc(D.kink,D.len))
worst.sort((a,b)=>b.bad-a.bad);dw.sort((a,b)=>b.bump+b.bad-a.bump-a.bad)
fs.writeFileSync(new URL('./'+(dirs.length?'after':'before')+'.json',import.meta.url).pathname.split('/').map(decodeURIComponent).join('/'),JSON.stringify({worst,dw}))
console.log('平面最差');for(const x of worst.slice(0,12))console.log(JSON.stringify(x));console.log('高架最差');for(const x of dw.slice(0,16))console.log(JSON.stringify(x))
console.log((Date.now()-t0)/1000,'秒')
