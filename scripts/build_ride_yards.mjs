// 列車視角：車窗外的機廠、基地、尾軌、側線，以及高鐵與捷運旁邊看得到的臺鐵股道，寫成 ride/runtime/modules/yards/data/<方向>.js。
// 用法：node --max-old-space-size=8000 scripts/build_ride_yards.mjs            缺量測的方向先量，再全部重算
//       node --max-old-space-size=8000 scripts/build_ride_yards.mjs mrt-R-b     本線股道改過之後，指定的方向重量一次
//       加 --check 只比對，跟現有檔案不同就離開碼 1
// 量測把整條線的車窗頁真的蓋出來，看圖資上的每一股有沒有畫。漏掉的才補，所以本線、渡線、月台要先定案再跑。
// 臺鐵與林鐵自己的車窗不在這裡補臺鐵站場。高度與橋面寬度是推估：接頭跟著已畫的股道，平面段貼地形，其餘平順相連。
// 量測結果與地形磚放在 .cache/ride-yards/，刪掉就全部重來，約 10 分鐘。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { centreline, loadWays, measure, sample } from './lib/ride_yards.mjs';

const SELF=fileURLToPath(import.meta.url), ROOT=path.join(path.dirname(SELF),'..'), CACHE=path.join(ROOT,'.cache/ride-yards/'), OUT=path.join(ROOT,'ride/runtime/modules/yards');
const both=s=>s.split(' ').flatMap(l=>[l+'-a',l+'-b']);
const DIRS=both('afr-main-1 afr-main-2 afr-main-3 afr-shenmu afr-zhaoping afr-zhushan krtc-C krtc-KO krtc-KR mrt-BL mrt-BR mrt-G mrt-G_XBT mrt-O_LUZHOU mrt-O_XINZHUANG mrt-R mrt-R_XBT mrt-Y ntalrt-K ntdlrt-V ntdlrt-VB sanying-LB thsr-main tmrt-TG tymc-A');
const TRA_DIRS=both('tra-chengzhui tra-coast tra-jiji tra-liujia tra-mountain tra-neiwan tra-north-link tra-pingtung tra-pingxi tra-shalun tra-shenao tra-south-link tra-taitung tra-west-north tra-west-south tra-yilan');
const SUGAR=both('tsc-wushulin tsc-xinying tsc-suantou tsc-huwei'); // 糖鐵由 scripts/ride-sugar/yards.mjs 產生，這裡只留著
const args=process.argv.slice(2), CHECK=args.includes('--check'), only=args.filter(a=>!a.startsWith('--'));
const elements=loadWays(path.join(ROOT,'scripts/fixtures/ride-yards-osm-1231.json.gz'));
for(const d of ['measure','axis','tiles'])fs.mkdirSync(CACHE+d,{recursive:true});
// 一個方向一個程序，整條線的場景很吃記憶體
if(process.env.RIDE_YARD_ONE){const [kind,id]=process.env.RIDE_YARD_ONE.split(' ');fs.writeFileSync(CACHE+kind+'/'+id+'.json',JSON.stringify(kind==='axis'?await centreline(id):await measure(id,elements)));process.exit(0);}
for(const [kind,ids] of [['measure',DIRS],['axis',TRA_DIRS]])for(const id of ids){
 if(!only.includes(id)&&fs.existsSync(CACHE+kind+'/'+id+'.json'))continue;
 console.log('量測',id);execFileSync(process.execPath,[...process.execArgv,'--no-warnings',SELF],{env:{...process.env,RIDE_YARD_ONE:kind+' '+id},stdio:'inherit'});
}

const all=sample(elements), byId=new Map(all.map(w=>[w.id,w]));
// 不是 yard、spur，但車窗漏畫的正線、渡線與袋形軌
const S=s=>new Set(s.trim().split(/\s+/).map(Number));
const EXTRA={
 'krtc-KR':S('500029391 500030624 500030625'),'krtc-KO':S('542835037'),
 'mrt-R':S('658152872 658195688 370685167 605457779 658152869 658152870 658152871 658195689 198456582 24836068 131588134 131588131 131588133 435011163 435011164 131648172 499883146 499883148 131588128'),
 'mrt-R_XBT':S('33072375 131588139 88190175 51903983 131588125 131588128 131588126 131588136'),
 'mrt-Y':S('482263710 482263709 225078892 225078890 1274452620 1274452621 525679919 525679922 1137756551 1137756552 550980672'),
 'ntalrt-K':S('501328678 615801665 550980672 550980673 499988192 198159377 209145430 499988193 499988194 1137757768 1137757767 1137757772 1137757771'),
 'ntdlrt-V':S('194611513 194611502 194611505 194611507 605463612 1512776523'),
 'ntdlrt-VB':S('194611513 194611502 194611505 194611507 658195693 605463614 1501064749 1501064750 1501064745 1501064746'),
 'thsr-main':S('776406723 479042997 776406725 471171770 497402819 497405855 501102955 197666423 501139165 593892011 593895712 593895710 501139166 706691359 605073281 605073284 789148127 789148128 1482263381 1482263382 1482263373 1482263374'),
 'tmrt-TG':S('445447803 506314056'),'tymc-A':S('722563434 722563435 1016225560 1016225558'),
 'sanying-LB':S('1315490630 1315490636 1315490637 1315490634 1136774768 1136774767 1315490632 1156270818 1315490633 1320105961'),
};
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
class Grid{constructor(c){this.c=c;this.m=new Map()}k(x,y){return Math.floor(x/this.c)*4194304+Math.floor(y/this.c)}add(x,y,v){const k=this.k(x,y);let b=this.m.get(k);if(!b)this.m.set(k,b=[]);b.push([x,y,v])}
 near(x,y,r,f){const n=Math.ceil(r/this.c),X=Math.floor(x/this.c),Y=Math.floor(y/this.c);for(let u=-n;u<=n;u++)for(let v=-n;v<=n;v++){const b=this.m.get((X+u)*4194304+Y+v);if(b)for(const q of b){const d=Math.hypot(q[0]-x,q[1]-y);if(d<=r)f(q[2],d,q)}}}}
// ── 地形與房子 ──
const LAND='https://tiles.railisland.tw/street/1/roads-95f7c2f604b65586/tile/',tiles=new Map();
function tile(a,b){const id=`E${a}_N${b}`;if(tiles.has(id))return tiles.get(id);const f=CACHE+'tiles/'+id+'.bin';if(!fs.existsSync(f)){try{execFileSync('curl',['-sf','--retry','2','-o',f,LAND+id+'.bin'])}catch{fs.writeFileSync(f,'')}}
 const raw=fs.readFileSync(f);let v=null;if(raw.length){const [H,L,B]=JSON.parse(zlib.gunzipSync(raw));v={H:H.map((h,i)=>!L[i]&&h<95?-1.2:Math.max(.67,h*.1)),B:B.map(b=>{const r=[];for(let k=2;k+1<b.length;k+=2)r.push([a*1280+b[k]*.25,b2(b)+b[k+1]*.25]);return r})};}
 function b2(){return b*1280}
 if(v)v.B=v.B.map(r=>({r,x0:Math.min(...r.map(p=>p[0])),x1:Math.max(...r.map(p=>p[0])),y0:Math.min(...r.map(p=>p[1])),y1:Math.max(...r.map(p=>p[1]))}));tiles.set(id,v);return v;}
function ground(E,N){const a=Math.floor(E/1280),b=Math.floor(N/1280),t=tile(a,b);if(!t)return null;const x=Math.min(63.9999,(E-a*1280)/20),y=Math.min(63.9999,(N-b*1280)/20),i=x|0,j=y|0,u=x-i,v=y-j,k=i+65*j,H=t.H;return(H[k]*(1-u)+H[k+1]*u)*(1-v)+(H[k+65]*(1-u)+H[k+66]*u)*v;}
// 房子離本線太近時車包不畫（中心離軌 < 8 m＋半條對角線），裡面的股道就不用裁掉
function shown(q,g){q.on||={};return q.on[g]??=(()=>{const x=(q.x0+q.x1)/2,y=(q.y0+q.y1)/2,R=8+Math.hypot(q.x1-q.x0,q.y1-q.y0)/2;let hit=false;axis.near(x,y,R,o=>{if(o.g===g)hit=true});return !hit})()}
function indoors(E,N){const out=[];const a=Math.floor(E/1280),b=Math.floor(N/1280);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){if((u||v)&&!(Math.abs(E-(a+(u>0))*1280)<120||!u)||(v&&Math.abs(N-(b+(v>0))*1280)>120))continue;const t=tile(a+u,b+v);if(!t)continue;for(const q of t.B){if(E<q.x0||E>q.x1||N<q.y0||N>q.y1)continue;let c=false;const r=q.r;for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>N!==r[j][1]>N&&E<(r[j][0]-r[i][0])*(N-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;if(c)out.push(q);}}return out.length?out:null;}
// ── 讀比對結果 ──
const files=DIRS.map(id=>JSON.parse(fs.readFileSync(CACHE+'measure/'+id+'.json')));
const group=id=>id.replace(/-[ab]$/,''),axis=new Grid(10),drawn=new Map();   // drawn: way -> Map(pi,[o,y])
const lay=(A,g)=>A.forEach((a,i)=>{const p=A[i-1]&&Math.hypot(A[i-1][0]-a[0],A[i-1][1]-a[1])<9?A[i-1]:A[i+1]||a,l=Math.hypot(a[0]-p[0],a[1]-p[1])||1;axis.add(a[0],a[1],{y:a[2],k:a[3],g,u:[(a[0]-p[0])/l,(a[1]-p[1])/l]})});
const TRA=new Set(elements.filter(e=>e.tra).map(e=>e.id));
for(const J of files){lay(J.axis,group(J.id));
 for(const leg of J.legs)for(const w in leg.rows){let m=drawn.get(+w);if(!m)drawn.set(+w,m=new Map());for(const r of leg.rows[w])if(r[4]!=null){const p=m.get(r[0]);if(!p||Math.abs(r[4])<Math.abs(p[0]))m.set(r[0],[r[4],r[5]]);}}}
// 新左營站北這 900 m，臺鐵車窗的軌面比地面高約 3 m，圖資在這裡沒有橋、地形也是平的。高鐵窗外不照抄，改貼地形，兩端接回原高度
const hump=(E,N)=>Math.hypot(E-179006,N-2510008)<450;
for(const id of TRA_DIRS)lay(JSON.parse(fs.readFileSync(CACHE+'axis/'+id+'.json')).axis.filter(p=>!hump(p[0],p[1])),'tra');
for(const m of drawn.values()){const k=[...m.keys()].sort((a,b)=>a-b);for(let i=0;i<k.length;){let j=i;while(j+1<k.length&&k[j+1]-k[j]<=2&&Math.abs(m.get(k[j+1])[1]-m.get(k[j])[1])<.3)j++;if(j-i<5)for(let z=i;z<=j;z++)m.delete(k[z]);i=j+1;}}
const auto=w=>{const t=w.tags,tun=t.tunnel==='yes'||String(t.layer||0).startsWith('-');return !tun&&(TRA.has(w.id)||t.service==='yard'||t.service==='spur')};
const wanted=(g,w)=>auto(w)||EXTRA[g]?.has(w.id);
// 每一股、每一點：哪些「方向/站間」看得到卻沒畫
const pick=new Map();
for(const J of files){const g=group(J.id);J.legs.forEach(leg=>{for(const wid in leg.rows){const w=byId.get(+wid);if(!wanted(g,w))continue;const key=J.id+'/'+leg.i;
  const st=new Uint8Array(w.pts.length),off=new Float32Array(w.pts.length);for(const [pi,s,d,k,o] of leg.rows[wid]){st[pi]=o!=null?2:k===2?3:1;off[pi]=Math.abs(o??9)}
  // 夾在中間的短缺口補平
  const N=st.length,run=(v,max,to)=>{for(let i=0;i<N;){let j=i;while(j<N&&st[j]===st[i])j++;if(st[i]===v&&j-i<=max&&i&&j<N&&st[i-1]===to&&st[j]===to)st.fill(to,i,j);i=j;}};run(2,6,1);run(1,3,2);
  const on=new Uint8Array(N);let any=0;
  for(let i=0;i<N;){if(st[i]!==1){i++;continue}let j=i;while(j<N&&st[j]===1)j++;
   if(j-i>=5||j-i>=N-1){any=1;on.fill(1,i,j);
    const grow=(p,dir)=>{let q=p+dir,n=0;while(q>=0&&q<N&&st[q]===2&&n<30){q+=dir;n++}const toEnd=q<0||q>=N;let len=toEnd?n:Math.min(n,4);while(!toEnd&&len<n&&off[p+dir*len]>.7)len++;for(let k=1;k<=len;k++)on[p+dir*k]=1;};
    grow(i,-1);grow(j-1,1);}
   i=j;}
  if(any){if(!pick.has(w.id))pick.set(w.id,new Map());pick.get(w.id).set(key,on);}
 }});}
console.log('選到',pick.size,'股');
// ── 高度 ──
const P=[],nodeAt=new Grid(2);   // 解的點
const ids=[...pick.keys()],first=new Map();
for(const id of ids){const w=byId.get(id);first.set(id,P.length);const t=w.tags,br=!!t.bridge&&t.bridge!=='no';w.pts.forEach((p,i)=>P.push({w:id,i,E:p[0],N:p[1],br,g:ground(p[0],p[1]),y:null,fix:null,wt:0,to:0,adj:[]}));}
const link=(a,b,k)=>{P[a].adj.push([b,k]);P[b].adj.push([a,k])};
for(const id of ids){const w=byId.get(id),f=first.get(id);for(let i=1;i<w.pts.length;i++)link(f+i-1,f+i,1/Math.max(.5,Math.hypot(w.pts[i][0]-w.pts[i-1][0],w.pts[i][1]-w.pts[i-1][1])));}
// 圖資節點相接的地方
const osmNode=new Grid(2);for(const w of all)w.node.forEach((n,i)=>{if(n)osmNode.add(w.pts[i][0],w.pts[i][1],[w.id,i])});
P.forEach((p,a)=>{const w=byId.get(p.w),own=drawn.get(p.w)?.get(p.i);if(own&&Math.abs(own[0])<2.2){p.fix=own[1];p.own=1}if(!w.node[p.i])return;let deg=0;
 osmNode.near(p.E,p.N,.06,([id,i])=>{if(id===p.w&&i===p.i)return;deg+=id===p.w?0:(i===0||i===byId.get(id).pts.length-1?1:2);if(first.has(id)){const b=first.get(id)+i;if(b>a)link(a,b,10)}else{const d=drawn.get(id)?.get(i);if(d&&p.fix==null){p.fix=d[1];p.own=1}}});p.deg=deg;});
// 別條線的正線：高度照那條線自己的
const along=p=>{const w=byId.get(p.w).pts,a=w[Math.max(0,p.i-1)],b=w[Math.min(w.length-1,p.i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,own=TRA.has(p.w);return q=>(q.g==='tra')===own&&Math.abs(q.u[0]*(b[0]-a[0])+q.u[1]*(b[1]-a[1]))/l>.94};
for(const p of P){const w=byId.get(p.w),t=w.tags;if(t.service)continue;const ok=along(p);let best=9;axis.near(p.E,p.N,3.5,(q,d)=>{if(q.k!==2&&ok(q)&&d<best){best=d;p.fix=q.y;p.main=q.k}});
 if(p.fix==null){let b2=7;axis.near(p.E,p.N,7,(q,d)=>{if(q.k!==2&&ok(q)&&d<b2){b2=d;p.fix=q.y;p.main=q.k}})}}
// 平面段的正線旁邊跟著正線的高度
for(const p of P){if(p.br||p.fix!=null)continue;const own=TRA.has(p.w);let b=40,y=null;axis.near(p.E,p.N,40,(q,d)=>{if(q.k===0&&(q.g==='tra')===own&&d<b){b=d;y=q.y}});if(y!=null){p.wt=.2*(1-smooth(10,40,b));p.to=y;}}
// 並排的股道同高
const pg=new Grid(8);P.forEach((p,a)=>{if(!p.br)pg.add(p.E,p.N,a)});
P.forEach((p,a)=>{if(p.br||p.i%3)return;pg.near(p.E,p.N,7.5,(b,d)=>{const q=P[b];if(b>a&&q.w!==p.w&&d>1&&!(q.i%3))link(a,b,.06)})});
const LAM=70,RIDE=.5;
for(const p of P)p.y=p.fix??(p.g??3)+RIDE;
for(let round=0;round<9;round++){
// 共軛梯度解最小平方：相鄰點高度差要小、平面段貼著地面
{const n=P.length,D=new Float64Array(n),R=new Float64Array(n),x=Float64Array.from(P,p=>p.y),A=new Float64Array(n),mul=(v,o)=>{for(let i=0;i<n;i++){if(P[i].fix!=null){o[i]=0;continue}let s=D[i]*v[i];for(const [j,c] of P[i].adj)if(P[j].fix==null)s-=c*v[j];o[i]=s}};
 P.forEach((p,i)=>{if(p.fix!=null){D[i]=1;x[i]=p.fix;return}let w=1e-9,r=1e-9*x[i];for(const [j,c] of p.adj){w+=c;if(P[j].fix!=null)r+=c*P[j].fix}if(!p.br&&!p.free&&p.g!=null){const c=2/LAM**2;w+=c;r+=c*(p.g+RIDE)}if(p.wt){w+=p.wt;r+=p.wt*p.to}D[i]=w;R[i]=r;});
 mul(x,A);const r=R.map((v,i)=>P[i].fix!=null?0:v-A[i]),z=r.map((v,i)=>v/D[i]),q=Float64Array.from(z);let rz=r.reduce((s,v,i)=>s+v*z[i],0),it=0,mx=1;
 for(;it<20000&&mx>2e-4;it++){mul(q,A);let pq=0;for(let i=0;i<n;i++)pq+=q[i]*A[i];if(!(pq>0))break;const al=rz/pq;mx=0;let nz=0;for(let i=0;i<n;i++){x[i]+=al*q[i];r[i]-=al*A[i];z[i]=r[i]/D[i];nz+=r[i]*z[i];if(it%25===0)mx=Math.max(mx,Math.abs(z[i]))}if(it%25)mx=1;const be=nz/rz;rz=nz;for(let i=0;i<n;i++)q[i]=z[i]+be*q[i];}
 P.forEach((p,i)=>p.y=x[i]);console.log('高度',round,it,mx.toExponential(1));}
 // 超過 3.5% 的坡：兩側各再放開 24 m
 const hit=[];P.forEach((p,a)=>{for(const [b,c] of p.adj)if(P[b].w===p.w&&b>a&&Math.abs(P[b].y-p.y)*c>.036)hit.push(a)});const n0=P.filter(p=>p.free).length;
 for(const a of hit){const q=P[a],f=first.get(q.w),n=byId.get(q.w).pts.length;for(let k=-12;k<=12;k++){const i=q.i+k;if(i>=0&&i<n)P[f+i].free=1;else{const e=P[f+(i<0?0:n-1)];for(const [b] of e.adj)if(P[b].w!==q.w){const g=first.get(P[b].w),m=byId.get(P[b].w).pts.length,left=12-Math.abs(i<0?q.i:n-1-q.i),d=P[b].i<m/2?1:-1;for(let z=0;z<left;z++)if(P[g+P[b].i+d*z]?.w===P[b].w)P[g+P[b].i+d*z].free=1;}break}}}
 const n1=P.filter(p=>p.free).length;console.log('坡度過陡',hit.length,'點，放開',n1);if(!hit.length||n1===n0)break;}
for(const p of P){if(p.br||p.own||p.main===1||p.g==null)continue;const w=byId.get(p.w).pts,a=w[Math.max(0,p.i-1)],b=w[Math.min(w.length-1,p.i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let top=p.g;for(const d of [-2,2])top=Math.max(top,ground(p.E+d*(b[1]-a[1])/l,p.N-d*(b[0]-a[0])/l)??-9);p.min=top+.36;}
{const up=P.map(p=>p.min!=null?Math.max(0,p.min-p.y):0);for(const id of ids){const f=first.get(id),n=byId.get(id).pts.length;for(let i=0;i<n;i++){let m=0;for(let k=-12;k<=12;k++)if(i+k>=0&&i+k<n)m=Math.max(m,up[f+i+k]*(.5+.5*Math.cos(Math.PI*k/13)));P[f+i].lift=m;}}let n=0;for(const p of P)if(p.lift>0&&!p.own&&p.main!==1){p.y+=p.lift;n+=p.lift>.02}console.log('為避開地面抬高',n,'點');}
// ── 位置對齊：靠近已畫的股道時，跟著它的偏移 ──
const dg=new Grid(12);for(const [id,m] of drawn){const w=byId.get(id);for(const [i,[o,y]] of m){if(Math.abs(o)>2.6)continue;const a=w.pts[Math.max(0,i-1)],b=w.pts[Math.min(w.pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;dg.add(w.pts[i][0],w.pts[i][1],[o*(b[1]-a[1])/l,-o*(b[0]-a[0])/l,y,id]);}}
for(const p of P){let sx=0,sy=0,sw=0,best=60;dg.near(p.E,p.N,60,([x,y,h,id],d)=>{if(Math.abs(h-p.y)>1.6)return;const c=Math.exp(-((d/6)**2))+1e-6*(id===p.w);sx+=x*c;sy+=y*c;sw+=c;best=Math.min(best,d)});const f=sw>1e-5?1-smooth(5,55,best):0;p.sx=sw?sx/sw*f:0;p.sy=sw?sy/sw*f:0;p.held=sw>1e-5&&best<1.2;}
// 位移沿著股道慢慢變：跟已畫的股道重合的點固定，其餘跟前後的點取平均，不然每換一股參考就扭一下
for(let r=0;r<900;r++)for(const k of ['sx','sy']){for(const p of P){if(p.held||!p.adj.length){p.t=p[k];continue}let m=0;for(const a of p.adj)m+=P[a[0]][k];p.t=p[k]*.5+m/p.adj.length*.5}for(const p of P)p[k]=p.t}
for(const p of P){p.x=p.E+p.sx;p.z=p.N+p.sy}
for(const p of P)p.in=p.g!=null&&p.y-p.g<4&&indoors(p.x,p.z);
for(const p of P)p.kind=p.main===1?1:p.main===0?0:p.y-(p.g??p.y)>(TRA.has(p.w)?4:2.6)||p.br&&p.y-(p.g??p.y)>1.2?1:0;
const tg=new Grid(6);P.forEach((p,a)=>tg.add(p.x,p.z,[p.w,p.y]));for(const [id,m] of drawn){if(first.has(id))continue;const w=byId.get(id);for(const [i,[o,y]] of m){const a=w.pts[Math.max(0,i-1)],b=w.pts[Math.min(w.pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,s=Math.abs(o)>2.6?0:o/l;tg.add(w.pts[i][0]+s*(b[1]-a[1]),w.pts[i][1]-s*(b[0]-a[0]),[id,y,1])}}
// 平面股道離車包畫的那股多遠（右正左負），道碴靠過去時收窄，不蓋到另一側
for(const p of P){p.side=0;p.hug=null;const w=byId.get(p.w).pts,a=w[Math.max(0,p.i-1)],b=w[Math.min(w.length-1,p.i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l;tg.near(p.x,p.z,6,([id,y,packed],d,q)=>{if(id===p.w||Math.abs(y-p.y)>.9)return;const la=(q[0]-p.x)*uy-(q[1]-p.z)*ux,lo=Math.abs((q[0]-p.x)*ux+(q[1]-p.z)*uy);if(!p.kind){if(packed&&lo<1.6&&Math.abs(la)<Math.min(3.6,Math.abs(p.hug??9)))p.hug=la;return}if(lo<1.6&&Math.abs(la)>.02)p.side|=(la>0?2:1)|(packed&&Math.abs(la)<4.2?4:0)});}
// ── 切段、化簡、寫檔 ──
const dirs=new Map();
const far=p=>Math.abs(p[4]??3.6), simp=(pts)=>{const keep=new Uint8Array(pts.length);keep[0]=keep[pts.length-1]=1;const st=[[0,pts.length-1]];while(st.length){const [a,b]=st.pop();if(b-a<2)continue;const A=pts[a],B=pts[b],dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1;let m=0,at=-1;for(let i=a+1;i<b;i++){const q=pts[i],u=((q[0]-A[0])*dx+(q[1]-A[1])*dy)/L/L,e=Math.max(Math.abs((q[0]-A[0])*dy-(q[1]-A[1])*dx)/L/.025,Math.abs(q[2]-A[2]-(B[2]-A[2])*u)/.035,Math.abs(far(q)-far(A)-(far(B)-far(A))*u)/.25);if(e>m){m=e;at=i}}if(m>1||L>60){if(at<0)at=(a+b)>>1;if(m<=1)at=(a+b)>>1;keep[at]=1;st.push([a,at],[at,b])}}return pts.filter((_,i)=>keep[i])};
const hook=/^(mrt|tmrt|tymc|krtc|nt[ad]lrt|sanying)-/,where=new Map();
for(const J of files)for(const leg of J.legs)for(const wid in leg.rows)if(pick.has(+wid))for(const r of leg.rows[wid])where.set(J.id+'/'+leg.i+' '+wid+' '+r[0],[r[2],r[5],r[3]]);
for(const id of ids){const w=byId.get(id),f=first.get(id),N=w.pts.length,kinds=P.slice(f,f+N).map(p=>p.kind);
 for(let i=0;i<N;){let j=i;while(j<N&&kinds[j]===kinds[i])j++;if(j-i<7&&i&&j<N)kinds.fill(kinds[i-1],i,j);i=j;}
 // 每個方向各自分：貼著本線、同高的交給車包原本的鋪軌（near），其他的自己畫
 const byDir=new Map();for(const [key,on] of pick.get(id)){const [d,leg]=key.split('/');if(!byDir.has(d))byDir.set(d,[]);byDir.get(d).push([+leg,on,key]);}
 for(const [d,list] of byDir){const G=group(d),inn=k=>{const q=P[f+Math.max(0,Math.min(N-1,k))].in;return q&&q.some(b=>shown(b,G))};
  const sets=[];for(let i=0;i<N;i++){let s=list.filter(l=>l[1][i]).map(l=>l[0]).join(' ');const p=P[f+i];if(inn(i)&&inn(i-1)&&inn(i+1))s='';
   let near=0,by=99;if(hook.test(d))for(const l of list){const q=where.get(l[2]+' '+id+' '+i);if(q&&Math.abs(q[0])<(q[2]===1?9.4:6.4)&&Math.abs(q[1]-p.y)<.55){near=1;by=Math.min(by,Math.abs(q[0]))}}sets.push([s,near,by]);}
  for(let i=0;i<N;){let j=i;while(j<N&&sets[j][1]===sets[i][1])j++;if(sets[i][1]&&(j-i<6||Math.min(...sets.slice(i,j).map(v=>v[2]))>5.4))for(let k=i;k<j;k++)sets[k][1]=0;i=j;}
  for(let i=0;i+1<N;){const S=sets[i];if(!S[0]||S[0]!==sets[i+1][0]){i++;continue}let j=i+1;while(j+1<N&&sets[j+1][0]===S[0]&&sets[j+1][1]===S[1]&&kinds[j+1]===kinds[i])j++;
   const J=j;if(j+1<N&&sets[j+1][0])j++; // 後面還有別段就多接一步，中間才不會空一格
   if(j-i>=2){const near=S[1],pts=P.slice(f+i,f+j+1).map(p=>[p.x,p.z,p.y,p.side]),end=k=>P[f+k].deg===0&&!inn(k)&&(k===0||k===N-1)?1:0;
    // 高架的左右遮牆有變化的地方要留點
    let q;if(kinds[i]&&!near){for(let k=0;k<pts.length;){let e=k;while(e<pts.length&&pts[e][3]===pts[k][3])e++;if(e-k<8&&k&&e<pts.length)for(let z=k;z<e;z++)pts[z][3]=pts[k-1][3];k=e}q=[];for(let k=0;k<pts.length;){let e=k;while(e+1<pts.length&&pts[e+1][3]===pts[k][3])e++;const part=simp(pts.slice(k,Math.min(pts.length,e+2)));q.push(...(q.length?part.slice(1):part));k=e+1}}else{pts.forEach((p,k)=>{const o=P[f+i+k];let m=0;for(let z=-9;z<=9;z++){const q=P[f+Math.max(0,Math.min(N-1,i+k+z))];if(q.g!=null)m=Math.max(m,q.y-q.g)}p[3]=Math.max(0,Math.min(9,Math.ceil((m-.9)*2)));if(!near)p[4]=o.hug});q=simp(pts);}
    const flag=(kinds[i]?1:0)|(end(i)?2:0)|(end(j)?4:0)|(w.tags.railway==='narrow_gauge'?8:0)|(near?16:0)|(TRA.has(w.id)?32:0),row=[flag,q];
    if(kinds[i]&&!near){const base=[];let run=12;for(let k=i;k<=j;k++){const p=P[f+k];if(k>i)run+=Math.hypot(p.x-P[f+k-1].x,p.z-P[f+k-1].z);if(run>=28&&p.g!=null&&p.y-p.g>3&&!(p.side&1&&!(p.side&2)&&p.w>0&&0)){base.push([p.x,p.z,p.y,p.g]);run=0}}row.push(base);}
    if(!dirs.has(d))dirs.set(d,{legs:{},p:[]});const D=dirs.get(d),n=D.p.length;D.p.push(row);
    for(const leg of S[0].split(' ')){(D.legs[leg]||=[]).push(n);}
   }
   i=J+(J===i||j>J?1:0);}
 }
}
const span=new Map();for(const J of files)span.set(J.id,J.legs.map(l=>l.c));
const written=new Map();
for(const [d,D] of [...dirs].sort()){const O=[Math.round(D.p[0][1][0][0]),Math.round(D.p[0][1][0][1])];
 const pack=(q,w)=>{let last=new Array(w).fill(0);const o=[];for(const p of q){const v=[Math.round((p[0]-O[0])*100),Math.round((p[1]-O[1])*100),Math.round(p[2]*100)];if(w>3)v.push(Math.round((p[3])*100));v.forEach((x,i)=>{o.push(x-last[i]);last[i]=x})}return o};
 const enc=D.p.map(([flag,q,base])=>base?[flag,pack(q,3),q.map(p=>p[3]).join(''),pack(base,4)]:!(flag&16)&&q.some(p=>p[4]!=null)?[flag,pack(q,3),q.map(p=>p[3]).join(''),0,q.map(p=>p[4]==null?0:(1+Math.round((p[4]+3.6)/.225)).toString(36)).join('')]:!(flag&16)&&q.some(p=>p[3])?[flag,pack(q,3),q.map(p=>p[3]).join('')]:[flag,pack(q,3)]);
 written.set(d,`// 由 scripts/build_ride_yards.mjs 產生，請勿手改。股道位置：© OpenStreetMap contributors（ODbL）\nwindow.rideYardData=${JSON.stringify({id:d,o:O,legs:Object.fromEntries(Object.entries(D.legs).map(([k,v])=>[span.get(d)[k]?.join(',')??k,v])),p:enc})};\n`);}
let changed=0;
const write=(file,text)=>{if(fs.existsSync(file)&&fs.readFileSync(file,'utf8')===text)return;changed++;console.log((CHECK?'不同 ':'寫入 ')+path.relative(ROOT,file));if(!CHECK)fs.writeFileSync(file,text)};
fs.mkdirSync(OUT+'/data',{recursive:true});
for(const [id,text] of written)write(`${OUT}/data/${id}.js`,text);
for(const f of fs.readdirSync(OUT+'/data'))if(!written.has(f.slice(0,-3))&&!SUGAR.includes(f.slice(0,-3))){changed++;console.log('多出 '+f);if(!CHECK)fs.unlinkSync(`${OUT}/data/${f}`)}
const main=fs.readFileSync(OUT+'/yards.js','utf8'),next=main.replace(/new Set\('[^']*'\.split\(' '\)\)/,`new Set('${[...written.keys(),...SUGAR].sort().join(' ')}'.split(' '))`);
write(OUT+'/yards.js',next);
console.log(`場線 ${written.size} 個方向，${changed} 檔不同`);
if(CHECK&&changed)process.exitCode=1;
