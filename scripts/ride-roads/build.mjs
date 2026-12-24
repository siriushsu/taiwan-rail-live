// 重做列車視角圖磚的道路：node build.mjs <輸出資料夾>
// 1 平面路串成鏈、縱斷面平滑限坡  2 路帶內 20 m 格點整平到路面  3 高架橋跨圖磚接成鏈、重算橋面與引道
import {load,rails,lines,B,DATA,bil} from './base.mjs';import {hit} from './match.mjs';import {ghost} from './gone.mjs';import {gapPairs,insert} from './gap.mjs';import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto'
const OUT=process.argv[2];if(!OUT)throw Error('用法：RIDE_ROADS_DATA=<輸入資料夾> node build.mjs <輸出資料夾>');fs.mkdirSync(OUT,{recursive:true})
const T0=Date.now(),say=(...a)=>console.log(((Date.now()-T0)/1e3).toFixed(1)+'s',...a)
const M=load(),R=rails(),TRA=lines().filter(l=>l.id.startsWith('tra-'));say('載入',M.size,'張',R.S.length,'段軌')
// 逐處核對過的橋梁修正（bridges.json）：在其他步驟之前先把缺的橋面、錯的列型補正
const FIX=JSON.parse(fs.readFileSync(new URL('./bridges.json',import.meta.url)))
{const row=q=>{const [id,n]=q.split('#'),t=M.get(id);if(!t?.d[3][n])throw Error('bridges.json 找不到 '+q);return [t.d[3],+n]},g=(x,y)=>{const t=M.get('E'+Math.floor(x/B)+'_N'+Math.floor(y/B));return t?bil(t.uncut,x-t.E,y-t.N):0}
 // 橋面兩端沿用原本那一列的高度
 const tip=new Map;for(const t of M.values())for(const k of t.d[3])if(k[0]<0){const m=(k.length-1)/3;for(const i of [0,m-1]){const q=(t.i*5120+k[1+i*3])+','+(t.j*5120+k[2+i*3]);tip.set(q,Math.max(tip.get(q)??0,k[3+i*3]*.1))}}
 const line=(w,pts,deck)=>{const f=z=>Math.abs(z-Math.round(z))<1e-6?Math.round(z):Math.round(z*100)/100,Q=[];for(let i=0;i<pts.length;i++){const [x,y,h]=pts[i],X=Math.round(x*4),Y=Math.round(y*4);Q.push([X,Y,h??tip.get(X+','+Y)??0])}
  let r=null,t0=null;for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i],C=[0,1],za=g(a[0]/4,a[1]/4)+a[2],zb=g(b[0]/4,b[1]/4)+b[2],l=Math.hypot(b[0]-a[0],b[1]-a[1])/4;const gap=deck?2.5:20;for(let k=1;k<l/gap;k++)C.push(k/Math.ceil(l/gap));for(const k of [0,1])for(let q=Math.floor(Math.min(a[k],b[k])/5120)+1;q*5120<Math.max(a[k],b[k]);q++)C.push((q*5120-a[k])/(b[k]-a[k]));C.sort((x,y)=>x-y)
   if(deck)r=null;for(let c=1;c<C.length;c++){if(C[c]-C[c-1]<1e-7)continue;const A=C[c-1],D=C[c],P=u=>u===0?a:u===1?b:[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],p0=P(A),p1=P(D),t=M.get('E'+Math.floor((p0[0]+p1[0])/10240)+'_N'+Math.floor((p0[1]+p1[1])/10240));if(!t){r=null;continue}
    const put=(p,u)=>{const x=f(p[0]-t.i*5120),y=f(p[1]-t.j*5120);deck?r.push(x,y,Math.max(12,Math.round((za+(zb-za)*u-g(p[0]/4,p[1]/4))*10))):r.push(x,y)};if(t!==t0||!r){r=[deck?-w*10:w*10];t.d[3].push(r);t0=t;put(p0,A)}put(p1,D)}}}
 for(const q of FIX.drop){const [L,n]=row(q),k=L[n];L[n]=[Math.abs(k[0]),k[1],k[2],k[1],k[2]]}
 for(const q of FIX.asRoad){const [L,n]=row(q),o=[Math.abs(L[n][0])];for(let i=1;i<L[n].length;i+=3)o.push(L[n][i],L[n][i+1]);L[n]=o}
 for(const q of FIX.asDeck){const [L,n]=row(q),k=L[n],S=k[0]<0?3:2,o=[-Math.abs(k[0])];for(let i=1;i<k.length;i+=S)o.push(k[i],k[i+1],12);L[n]=o}
 for(const [w,...p] of FIX.deck)line(w,p,1);for(const [w,...p] of FIX.road)line(w,p,0)
 for(const [w0,w1,...p] of FIX.shift)for(const t of M.values())t.d[3]=t.d[3].map(k=>{const w=Math.abs(k[0])*.1;if(w<w0||w>w1)return k;const S=k[0]<0?3:2;let o=null;for(let i=1;i<k.length;i+=S){const x=t.E+k[i]/4,y=t.N+k[i+1]/4;let b=null;for(let q=1;q<p.length;q++){const [ax,ay,ao]=p[q-1],[bx,by,bo]=p[q],dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy),u=((x-ax)*dx+(y-ay)*dy)/l/l;if(u<-1e-6||u>1+1e-6)continue;const d=Math.abs((x-ax)*dy-(y-ay)*dx)/l;if(d<4&&(!b||d<b[0]))b=[d,(ao+(bo-ao)*u)*4,-dy/l,dx/l]}if(b){o=o||k.slice();o[i]=Math.round(k[i]+b[1]*b[2]);o[i+1]=Math.round(k[i+1]+b[1]*b[3])}}return o||k})
 // 橋端搭在別座橋中段卻沒有共用點：在那座橋上插一點，兩邊才會同高
 for(const [x,y] of FIX.knot){const X=Math.round(x*4),Y=Math.round(y*4);let own=null,b=null;for(const t of M.values()){if(x<t.E||x>t.E+B||y<t.N||y>t.N+B)continue;t.d[3].forEach((k,n)=>{if(!(k[0]<0))return;const m=(k.length-1)/3,P=i=>[t.i*5120+k[1+i*3],t.j*5120+k[2+i*3]];for(const i of [0,m-1])if(Math.hypot(P(i)[0]-X,P(i)[1]-Y)<3)own=[t,n,i]})
   t.d[3].forEach((k,n)=>{if(!(k[0]<0)||own&&own[0]===t&&own[1]===n)return;const m=(k.length-1)/3;for(let i=1;i<m;i++){const ax=t.i*5120+k[i*3-2],ay=t.j*5120+k[i*3-1],dx=t.i*5120+k[1+i*3]-ax,dy=t.j*5120+k[2+i*3]-ay,l2=dx*dx+dy*dy;if(!l2)continue;const u=Math.max(0,Math.min(1,((X-ax)*dx+(Y-ay)*dy)/l2)),d=Math.hypot(ax+dx*u-X,ay+dy*u-Y);if(!b||d<b[0])b=[d,t,n,i,u,Math.round(ax+dx*u),Math.round(ay+dy*u)]}})}
  if(!own||!b||b[0]>28)throw Error('bridges.json knot 找不到 '+x+','+y);const [,t,n,i,u,qx,qy]=b,k=t.d[3][n].slice();k.splice(1+i*3,0,qx-t.i*5120,qy-t.j*5120,Math.round(k[i*3]+(k[3+i*3]-k[i*3])*u));t.d[3][n]=k;const [s,sn,si]=own,o=s.d[3][sn].slice();o[1+si*3]=qx-s.i*5120;o[2+si*3]=qy-s.j*5120;s.d[3][sn]=o}
 for(const [x,y] of FIX.tee){let b=null;for(const t of M.values()){if(x<t.E||x>t.E+B||y<t.N||y>t.N+B)continue;t.d[3].forEach((k,n)=>{if(k[0]<0)return;for(let i=3;i<k.length;i+=2){const ax=t.E+k[i-2]/4,ay=t.N+k[i-1]/4,dx=t.E+k[i]/4-ax,dy=t.N+k[i+1]/4-ay,l2=dx*dx+dy*dy;if(!l2)continue;const u=((x-ax)*dx+(y-ay)*dy)/l2;if(u<=0||u>=1)continue;const d=Math.hypot(ax+dx*u-x,ay+dy*u-y);if(!b||d<b[0])b=[d,t,n,i]}})}if(!b||b[0]>2)throw Error('bridges.json tee 找不到 '+x+','+y);const [,t,n,i]=b,k=t.d[3][n].slice();k.splice(i,0,Math.round((x-t.E)*4),Math.round((y-t.N)*4));t.d[3][n]=k}
 say('逐處修正',Object.entries(FIX).filter(q=>Array.isArray(q[1])).map(([k,v])=>k+v.length).join(' '))}
// 公路隧道不鋪在山坡上：沿路每 8 m 對照開放街圖的隧道標記，加上 tunnels.json 核對過的路段；貼圖上真的畫了路的地方留著
{let cut=0;const LIST=JSON.parse(fs.readFileSync(new URL('./tunnels.json',import.meta.url)));for(const t of M.values()){const out=[],list=LIST[t.id]||[];t.d[3].forEach((r,n)=>{const E=r[0]<0?3:2,m=(r.length-1)/E,S=[0];for(let i=1;i<m;i++)S.push(S[i-1]+Math.hypot(r[1+i*E]-r[1+(i-1)*E],r[2+i*E]-r[2+(i-1)*E])*.25);const end=S[m-1],mine=list.filter(q=>q[0]===n&&q[1]===r.length);if(!(end>1)){out.push(r);return}
  // 取樣：1 隧道、0 不是、-1 是橋或貼圖有畫（不准補缺口）
  const N=Math.max(1,Math.round(end/8)),F=new Int8Array(N),own=new Uint8Array(N),D=new Uint8Array(N);for(let k=0,i=1;k<N;k++){const s=(k+.5)*end/N;while(i<m-1&&S[i]<s)i++;const a=1+(i-1)*E,L=S[i]-S[i-1]||1,dx=(r[a+E]-r[a])*.25/L,dy=(r[a+E+1]-r[a+1])*.25/L,x=t.E+r[a]*.25+dx*(s-S[i-1]),y=t.N+r[a+1]*.25+dy*(s-S[i-1]);if(E===3&&r[a+2]+(r[a+E+2]-r[a+2])*(s-S[i-1])/L>=12){F[k]=-1;continue} // 橋列只拿貼地的那段
   D[k]=(ghost(x,y)??1)<=.6
   if(mine.some(q=>s>q[2]&&s<q[3])){F[k]=own[k]=1;continue}const h=hit(x,y,dx,dy,5)?.w;F[k]=!h?0:h[0]==='T'||h[0]==='P'&&h[2].includes('隧道')?1:h[0]==='B'?-1:0}
  const runs=(f,A=F)=>{const o=[];for(let i=0;i<N;){let j=i;while(j<N&&A[j]===A[i])j++;o.push([i,j,A[i]]);i=j}return f===undefined?o:o.filter(q=>q[2]===f)}
  // 灰色山壁也會被認成有畫路：連續 40 m 以上才算數
  for(const v of [1,0])for(const [i,j] of runs(v,D))if((j-i)*end/N<40&&(v||i>0&&j<N))D.fill(1-v,i,j)
  for(let k=0;k<N;k++)if(D[k])F[k]=-1
  for(const [i,j,v] of runs())if(v===0&&i>0&&j<N&&F[i-1]===1&&F[j]===1&&(j-i)*end/N<60)F.fill(1,i,j)
  // 短的單獨一段多半是地下道入口或涵洞，留著；接到圖磚邊的可能是隔壁隧道的尾巴，照拿
  const rim=k=>{const a=1+k*E;return r[a]<=0||r[a]>=5120||r[a+1]<=0||r[a+1]>=5120};for(const [i,j] of runs(1))if((j-i)*end/N<80&&!own.subarray(i,j).some(q=>q)&&!(i===0&&(j===N||rim(0)))&&!(j===N&&rim(m-1)))F.fill(0,i,j)
  if(!F.includes(1)){out.push(r);return}
  const at=s=>{let i=1;while(i<m-1&&S[i]<s)i++;const f=(s-S[i-1])/(S[i]-S[i-1]||1),a=1+(i-1)*E;return Array.from({length:E},(_,k)=>Math.round((r[a+k]+(r[a+E+k]-r[a+k])*f)*100)/100)}
  let i=0;while(i<N){let j=i;while(j<N&&(F[j]===1)===(F[i]===1))j++;const a=i*end/N,b=j*end/N;if(F[i]===1)cut+=b-a;else if(b-a>2){const o=[r[0]];o.push(...i?at(a):r.slice(1,1+E));for(let k=1;k<m-1;k++)if(S[k]>a+.1&&S[k]<b-.1)o.push(...r.slice(1+k*E,1+(k+1)*E));o.push(...j<N?at(b):r.slice(1+(m-1)*E));out.push(o)}i=j}});t.d[3]=out}say('拿掉隧道段',(cut/1e3).toFixed(1)+'km')}
// 原始資料在鐵路旁把橋面切掉 20–40 m：兩端對得上的接回來，對不上的往後縮到不碰軌道淨空
{const {out,left,ins}=gapPairs(M,R);insert(ins);let add=0,trim=0;for(const {a,b} of out){const v=Math.round((a.w+b.w)/2);let p=a.a,g=0;const x1=b.a[0]-p[0],y1=b.a[1]-p[1],C2=[0,1];for(const [q,d,n0] of [[p[0],x1,0],[p[1],y1,1]]){if(!d)continue;for(let k=Math.floor(Math.min(q,q+d)/5120)+1;k*5120<Math.max(q,q+d);k++)C2.push((k*5120-q)/d)}C2.sort((x,y)=>x-y)
  for(let i=1;i<C2.length;i++){const P0=C2[i-1]?[p[0]+x1*C2[i-1],p[1]+y1*C2[i-1]]:p,P1=C2[i]<1?[p[0]+x1*C2[i],p[1]+y1*C2[i]]:b.a,t=M.get('E'+Math.floor((P0[0]+P1[0])/10240)+'_N'+Math.floor((P0[1]+P1[1])/10240));if(!t)continue
   const f=z=>Math.abs(z-Math.round(z))<1e-6?Math.round(z):z;t.d[3].push([-v,f(P0[0])-t.i*5120,f(P0[1])-t.j*5120,12,f(P1[0])-t.i*5120,f(P1[1])-t.j*5120,12]);add++}}
 for(const e of left){if(e.r.kind===2)continue;const r=e.t.d[3][e.n],m=(r.length-1)/3,far=8+e.v+6;let k=0;const P=i=>[e.t.E+r[1+3*(e.e?m-1-i:i)]*.25,e.t.N+r[2+3*(e.e?m-1-i:i)]*.25];while(k<m-2){const q=R.near(...P(k),far);if(!q||q.kind===2)break;k++}if(k&&r[e.e?r.length-1:3]<=10&&Array.from({length:k+1},(_,i)=>R.near(...P(i),e.v+3)).every(q=>!q))k=0;if(k){trim++;e.t.d[3][e.n]=e.e?r.slice(0,1+3*(m-k)):[r[0],...r.slice(1+3*k)];if(!e.t.d[3][e.n].some((q,o)=>o>0&&o%3===0&&q>=12)){const w=e.t.d[3][e.n];w[e.e?3:w.length-1]=Math.max(12,w[e.e?3:w.length-1])}}}
 say('接回鐵路缺口',out.length,'處',add,'列，縮短',trim)}
// 夾在兩座橋之間的短平面路：真實是同一座橋，併成橋列（軌道 40 m 內放寬到 120 m）
{let cv=0,m0=0;for(let pass=0;pass<3;pass++){const ends=new Map,rows=[];for(const t of M.values())t.d[3].forEach((r,n)=>{const S=r[0]<0?3:2,m=(r.length-1)/S,deck=r[0]<0&&r.some((q,o)=>o>0&&o%3===0&&q>=12),P=i=>[t.i*5120+r[1+i*S],t.j*5120+r[2+i*S]];if(m<2||r.every((q,o)=>o===0||o<=S||(o-1)%S>1||Math.abs(q-r[1+(o-1)%S])<2))return;const o={t,n,deck,v:Math.abs(r[0])*.05,e:[]};for(const e of [0,1]){const a=P(e?m-1:0);let k=1;while(k<m-1&&Math.hypot(P(e?m-1-k:k)[0]-a[0],P(e?m-1-k:k)[1]-a[1])<24)k++;const b=P(e?m-1-k:k),l=Math.hypot(a[0]-b[0],a[1]-b[1])||1,x={q:a[0]*16777216+a[1],a,u:[(a[0]-b[0])/l,(a[1]-b[1])/l],o};o.e.push(x);(ends.get(x.q)||ends.set(x.q,[]).get(x.q)).push(x)}
   if(!deck&&o.v>=1.4){let L=0;for(let i=1;i<m;i++)L+=Math.hypot(P(i)[0]-P(i-1)[0],P(i)[1]-P(i-1)[1])/4;o.L=L;if(L<=120)rows.push(o)}})
  // 一端直接接橋，另一端接橋或接另一段也很短的平面路再接橋
  const next=(x,skip)=>(ends.get(x.q)||[]).filter(y=>y.o!==skip&&x.u[0]*y.u[0]+x.u[1]*y.u[1]<-.8&&Math.abs(y.o.v-x.o.v)<=.35*(y.o.v+x.o.v)).sort((a,b)=>b.o.deck-a.o.deck)[0];let n0=0
  for(const o of rows){const a=next(o.e[0],o),b=next(o.e[1],o);if(!a||!b)continue;let L=o.L;const reach=y=>{if(y.o.deck)return 1;if(!(y.o.L<=120))return 0;L+=y.o.L;const z=next(y.o.e[y.o.e[0]===y?1:0],y.o);return z&&z.o.deck};if(!reach(a)||!reach(b))continue;const mx=(o.e[0].a[0]+o.e[1].a[0])/8,my=(o.e[0].a[1]+o.e[1].a[1])/8,r=R.near(mx,my,40+o.L/2);if(L>(r&&r.kind!==2?120:45))continue
   const k=o.t.d[3][o.n],S=k[0]<0?3:2,w=[-Math.abs(k[0])];for(let i=1;i<k.length;i+=S)w.push(k[i],k[i+1],12);(o.w=w);n0++;m0+=o.L}
  for(const o of rows)if(o.w)o.t.d[3][o.n]=o.w;cv+=n0;if(!n0)break}
 say('兩橋間短路併成橋',cv,'段',Math.round(m0)+'m')}
// ---------- 全域格點 ----------
const blk=new Map;for(const t of M.values())for(const a of [0,1])for(const b of [0,1]){const k=(t.i+a)+(t.j+b)*1024;blk.has(k)||blk.set(k,blk.size)}
const NV=blk.size*4096,Z0=new Float32Array(NV).fill(NaN),LU=new Uint8Array(NV),CAP=new Float32Array(NV).fill(Infinity),FRZ=new Uint8Array(NV)
const BA=new Int32Array(1024*4096).fill(-1);for(const [k,b] of blk)BA[k]=b
const vid=(a,b)=>{const k=BA[(a>>6)+(b>>6)*1024];return k===undefined||k<0?-1:k*4096+(a&63)+(b&63)*64}
for(const t of M.values())for(let j=0;j<65;j++)for(let i=0;i<65;i++){const q=vid(t.i*64+i,t.j*64+j);Z0[q]=t.uncut[i+j*65];LU[q]=t.d[1][i+j*65]}
// 軌道旁壓低上限、隧道保護
const near={};{const mark=new Set
 for(const s of R.S){if(s[2]==null)continue;const len=Math.hypot(s[4]-s[0],s[5]-s[1]),m=Math.max(1,Math.ceil(len/4)),tun=s[8]===2||s[9]===2,port=s[8]!==s[9]&&tun
  for(let w=0;w<=m;w++){const X=s[0]+(s[4]-s[0])*w/m,Y=s[1]+(s[5]-s[1])*w/m,x=X/20,y=Y/20,k=s[2]+((s[6]??s[2])-s[2])*w/m
   mark.add(Math.floor(X/160)+Math.floor(Y/160)*16384)
   if(!(s[8]===2))for(let a=Math.floor(x-.46);a<=Math.ceil(x+.46);a++)for(let b=Math.floor(y-.46);b<=Math.ceil(y+.46);b++){const q=vid(a,b);if(q>=0&&k-.64<CAP[q])CAP[q]=k-.64}
   if(tun)for(let a=Math.ceil(x-(port?2.2:1.4));a<=x+(port?2.2:1.4);a++)for(let b=Math.ceil(y-(port?2.2:1.4));b<=y+(port?2.2:1.4);b++){const q=vid(a,b);if(q>=0&&(port||!(Z0[q]>k+13)))FRZ[q]=1}}}
 const C=new Set;for(const q of mark){const a=q%16384,b=(q-a)/16384;for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)if(i*i+j*j<30)C.add(a+i+(b+j)*16384)}
 near.has=(x,y)=>C.has(Math.floor(x/160)+Math.floor(y/160)*16384)}
const Z=new Float32Array(NV);for(let q=0;q<NV;q++)Z[q]=Math.min(Z0[q],CAP[q])
const bz=(A,x,y)=>{const a=x/20,b=y/20,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,g=(c,d)=>{const q=vid(c,d);return q<0?NaN:A[q]}
 const p=u?g(i+1,j):0,r=v?g(i,j+1):0,s=u&&v?g(i+1,j+1):0;return g(i,j)*(1-u)*(1-v)+(u?p*u*(1-v):0)+(v?r*(1-u)*v:0)+(u&&v?s*u*v:0)}
// ---------- 路線：每條折線、端點接成鏈 ----------
const P=[];for(const t of M.values())t.d[3].forEach((k,n)=>{const E=k[0]<0?3:2,deck=E===3&&k.some((q,o)=>o>0&&o%3===0&&q>=12),p=[]
 for(let q=1;q+1<k.length;q+=E){const x=t.i*5120+k[q],y=t.j*5120+k[q+1],a=p.at(-1);if(!a||a[0]!==x||a[1]!==y)p.push([x,y,E===3?k[q+2]*.1:0])}
 if(p.length<2)return;if(!deck&&!p.some(a=>near.has(a[0]/4,a[1]/4)))return
 P.push({t,n,deck,v:Math.abs(k[0])*.05,p,c:-1,E})})
say('折線',P.length)
const K=(x,y)=>x*16777216+y,endsAt=new Map
P.forEach((r,i)=>{for(const e of [0,1]){const a=r.p[e?r.p.length-1:0],b=r.p[e?r.p.length-2:1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),k=K(a[0],a[1])+(r.deck?.5:0);endsAt.has(k)||endsAt.set(k,[]);endsAt.get(k).push({i,e,x:(b[0]-a[0])/l,y:(b[1]-a[1])/l})}})
const link=new Map // poly*2+end -> poly*2+end
for(const L of endsAt.values()){if(L.length<2)continue;const Q=[];for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++){if(L[a].i===L[b].i)continue;const c=-(L[a].x*L[b].x+L[a].y*L[b].y);if(c>.75)Q.push([c-.25*Math.abs(P[L[a].i].v-P[L[b].i].v)/(P[L[a].i].v+P[L[b].i].v),a,b])}
 const u=new Set;for(const [,a,b] of Q.sort((x,y)=>y[0]-x[0]))if(!u.has(a)&&!u.has(b)){u.add(a);u.add(b);link.set(L[a].i*2+L[a].e,L[b].i*2+L[b].e);link.set(L[b].i*2+L[b].e,L[a].i*2+L[a].e)}}
const C=[],nx=[],ny=[],ns=[],nk=[],nl=[] // 節點：座標 m、里程、原頂點鍵、原離地高
const STEP=10
function walk(i,e){ // 從折線 i 的端 e 出發走到底
 const L=[],seen=new Set;while(true){if(seen.has(i))break;seen.add(i);L.push([i,e]);const o=link.get(i*2+(1-e));if(o===undefined)break;i=o>>1;e=o&1}return L}
// 高架橋平面折角修圓（共用頂點不動）
const uses=new Map;for(const r of P)r.p.forEach(a=>{const k=K(a[0],a[1]);uses.set(k,(uses.get(k)||0)+1)})
function round(p){const o=[p[0]];for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],c=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.hypot(c[0]-b[0],c[1]-b[1]),ang=Math.acos(Math.max(-1,Math.min(1,((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(l*m))))
  if(uses.get(K(b[0],b[1]))>1||ang<.05||ang>1.2){o.push(b);continue}
  const w=Math.min(.45*l,.45*m,64,3.2/Math.tan(ang/4)/Math.max(.2,Math.sin(ang/2))*2),A=[b[0]-(b[0]-a[0])*w/l,b[1]-(b[1]-a[1])*w/l,b[2]+(a[2]-b[2])*w/l],D=[b[0]+(c[0]-b[0])*w/m,b[1]+(c[1]-b[1])*w/m,b[2]+(c[2]-b[2])*w/m],n=Math.max(2,Math.min(6,Math.ceil(ang/.09)))
  for(let s=0;s<=n;s++){const u=s/n;o.push([0,1,2].map(q=>(1-u)*(1-u)*A[q]+2*u*(1-u)*b[q]+u*u*D[q]))}}
 o.push(p.at(-1));return o}
{const done=new Uint8Array(P.length);for(let i=0;i<P.length;i++){if(done[i])continue
 let s=i,e=0;{const back=walk(i,1);const [a,b]=back.at(-1);s=a;e=1-b}
 let L=walk(s,e);if(L.some(q=>done[q[0]]))L=[[i,0]]
 const c={n0:nx.length,deck:P[i].deck,polys:[],v:0,w:0};let S=0
 for(const [q,f] of L){done[q]=1;const r=P[q],p0=r.deck?round(r.p):r.p,p=f?[...p0].reverse():p0;r.c=C.length;r.rev=f;r.n0=nx.length===c.n0?nx.length:nx.length-1
  p.forEach((a,j)=>{const key=Number.isInteger(a[0])&&Number.isInteger(a[1])?K(a[0],a[1]):0;if(!j){if(nx.length===c.n0){nx.push(a[0]/4);ny.push(a[1]/4);ns.push(S);nk.push(key);nl.push(a[2])}else nl[nl.length-1]=Math.max(nl.at(-1),a[2]);return}
   const b=p[j-1],l=Math.hypot(a[0]-b[0],a[1]-b[1])/4,m=Math.max(1,Math.ceil(l/STEP));if(l<.02)return
   for(let w=1;w<=m;w++){S+=l/m;nx.push((b[0]+(a[0]-b[0])*w/m)/4);ny.push((b[1]+(a[1]-b[1])*w/m)/4);ns.push(S);nk.push(w===m?key:0);nl.push(b[2]+(a[2]-b[2])*w/m)}})
  r.n1=nx.length-1;c.polys.push(q);const l=ns[r.n1]-ns[r.n0];c.v+=r.v*l;c.w+=l}
 c.n1=nx.length;c.v/=c.w||1;C.push(c)}}
say('鏈',C.length,'橋鏈',C.filter(c=>c.deck).length,'節點',nx.length)
const N=nx.length,nz=new Float64Array(N),nt=new Float64Array(N),chain=new Int32Array(N);C.forEach((c,i)=>chain.fill(i,c.n0,c.n1))
const dir=(c,i)=>{const a=Math.max(c.n0,i-1),b=Math.min(c.n1-1,i+1),x=nx[b]-nx[a],y=ny[b]-ny[a],l=Math.hypot(x,y)||1;return [x/l,y/l]}
// 五對角平滑：Σ f(z−t)² + Λ Σ (坡度差)²/d
const bufs=['a','b','c','r','d'].reduce((o,k)=>(o[k]=new Float64Array(2e5),o),{})
function smooth(n0,n1,t,f,lam,z){const n=n1-n0,{a,b,c,r}=bufs;for(let i=0;i<n;i++){a[i]=f(n0+i);r[i]=a[i]*t[n0+i];b[i]=c[i]=0}
 for(let i=1;i<n-1;i++){const p=1/Math.max(.5,ns[n0+i]-ns[n0+i-1]),q=1/Math.max(.5,ns[n0+i+1]-ns[n0+i]),w=2*lam*p*q/(p+q),u=p,v=-(p+q),x=q;a[i-1]+=w*u*u;a[i]+=w*v*v;a[i+1]+=w*x*x;b[i-1]+=w*u*v;b[i]+=w*v*x;c[i-1]+=w*u*x}
 for(let i=0;i<n;i++){ // LDLt
  const D=a[i],l1=b[i]/D,l2=c[i]/D;if(i+1<n){a[i+1]-=l1*b[i];b[i+1]-=l1*c[i];r[i+1]-=l1*r[i]}if(i+2<n){a[i+2]-=l2*c[i];r[i+2]-=l2*r[i]}bufs.d[i]=D;b[i]=l1;c[i]=l2}
 for(let i=n-1;i>=0;i--)z[n0+i]=r[i]/bufs.d[i]-(i+1<n?b[i]*z[n0+i+1]:0)-(i+2<n?c[i]*z[n0+i+2]:0)}
// 坡度上下包絡
function lip(n0,n1,t,g,o,hi){for(let i=n0;i<n1;i++)o[i]=t[i];const s=hi?1:-1;for(let i=n0+1;i<n1;i++){const q=o[i-1]-s*g*(ns[i]-ns[i-1]);if(s*q>s*o[i])o[i]=q}for(let i=n1-2;i>=n0;i--){const q=o[i+1]-s*g*(ns[i+1]-ns[i]);if(s*q>s*o[i])o[i]=q}return o}
// ---------- 1 平面路縱斷面 ----------
const jid=new Int32Array(N).fill(-1),J=[];{const m=new Map;for(let i=0;i<N;i++)if(nk[i]&&!C[chain[i]].deck){const q=m.get(nk[i]);if(q===undefined)m.set(nk[i],i);else{if(jid[q]<0){jid[q]=J.length;J.push([q])}jid[i]=jid[q];J[jid[q]].push(i)}}}
say('路口',J.length)
const ZN=new Float32Array(NV),chg=new Uint8Array(NV),ZC=new Float32Array(NV),ci=new Int32Array(NV).fill(-1),cs=[]
const CK=DATA+'/cache-'+crypto.createHash('sha1').update(fs.readFileSync(new URL(import.meta.url),'utf8').split('// ---------- 3 '+'高架橋')[0]+R.S.reduce((a,s)=>a+(s[2]||0)+s[0]%1e3,0).toFixed(3)+N+','+NV+fs.readFileSync(new URL('./gap.mjs',import.meta.url))+JSON.stringify(FIX)).digest('hex').slice(0,12)
const CA=[['nz',nz],['ZN',ZN],['ZC',ZC],['chg',chg],['LU',LU]]
if(fs.existsSync(CK+'.ok')&&!process.env.DIAG){for(const [k,A] of CA)new Uint8Array(A.buffer).set(fs.readFileSync(CK+'.'+k));say('平面段讀快取')}else{
const U=new Float64Array(N),D0=new Float64Array(N),RAW=new Float64Array(N)
for(const c of C){if(c.deck)continue;for(let i=c.n0;i<c.n1;i++){const [x,y]=dir(c,i);let s=0,w=0;for(const [o,q] of [[0,2],[-c.v,1],[c.v,1],[-c.v-6,.5],[c.v+6,.5]]){const z=bz(Z,nx[i]-y*o,ny[i]+x*o);if(z===z&&z>.3){s+=z*q;w+=q}}nt[i]=w?s/w:Math.max(.67,bz(Z,nx[i],ny[i])||.67)}
 for(let i=c.n0;i<c.n1;i++)RAW[i]=nt[i];const g=c.v>=5?.07:c.v>=2.9?.1:.14,cap=c.v>=2.9?8:6;lip(c.n0,c.n1,nt,g,U,1);lip(c.n0,c.n1,nt,g,D0,0);for(let i=c.n0;i<c.n1;i++){const u=(U[i]+D0[i])/2;nt[i]=Math.max(nt[i]-(c.v>=5?20:cap),Math.min(nt[i]+cap,c.v>=5?u+(D0[i]-u)*Math.min(1,Math.max(0,(nt[i]-u)/6)):u))}}
const jz=new Float64Array(J.length)
const LAM=30**4;for(let it=0;it<14;it++){for(const c of C)if(!c.deck)smooth(c.n0,c.n1,it?ntj:nt,i=>5+(it&&jid[i]>=0?220:0),c.v<2.5?20**4*10:LAM*10/2,nz)
 J.forEach((L,j)=>{let s=0,w=0;for(const i of L){const v=C[chain[i]].v**1.5;s+=nz[i]*v;w+=v}jz[j]=s/w});var ntj=ntj||new Float64Array(N);for(let i=0;i<N;i++)ntj[i]=jid[i]>=0?(5*nt[i]+220*jz[jid[i]])/225:nt[i]}
for(let i=0;i<N;i++)if(!C[chain[i]].deck)nz[i]=Math.max(RAW[i]-(C[chain[i]].v>=5?20:7),Math.min(RAW[i]+7,nz[i]))
say('平面縱斷面完成')
// ---------- 2 整平路帶 ----------
const cv=[];{const last=new Int32Array(NV).fill(-1)
 for(let ck=0;ck<C.length;ck++){const c=C[ck];if(c.deck)continue;for(let i=c.n0+1;i<c.n1;i++){const ax=nx[i-1],ay=ny[i-1],dx=nx[i]-ax,dy=ny[i]-ay,l=Math.hypot(dx,dy)||1,hv=c.v+1.6,m=Math.max(1,Math.ceil(l/4)),w=Math.max(1,Math.ceil(2*hv/4))
  for(let a=0;a<=m;a++)for(let b=0;b<=w;b++){const o=-hv+2*hv*b/w,x=ax+dx*a/m-dy/l*o,y=ay+dy*a/m+dx/l*o,gi=Math.floor(x/20),gj=Math.floor(y/20)
   for(let q=0;q<4;q++){const vx=gi+(q&1),vy=gj+(q>>1),k=vid(vx,vy);if(k<0||last[k]===i)continue;last[k]=i
    const t=Math.max(0,Math.min(1,((vx*20-ax)*dx+(vy*20-ay)*dy)/(l*l))),d=Math.hypot(vx*20-ax-dx*t,vy*20-ay-dy*t),z=nz[i-1]+(nz[i]-nz[i-1])*t
    if(ci[k]<0){ci[k]=cs.length;cs.push([]);cv.push(k)}const L=cs[ci[k]],h=L.find(e=>e[0]===ck);if(!h)L.push([ck,d,z]);else if(d<h[1]){h[1]=d;h[2]=z}}}}}}
say('路帶格點',cv.length)
let sea=0;for(let n=0;n<cv.length;n++){const k=cv[n];if(FRZ[k]||!(Z0[k]===Z0[k]))continue;let s=0,w=0,md=1e9;for(const [c,d,z] of cs[n]){const v=C[c].v,q=Math.sqrt(v)/(Math.max(0,d-v)+2)**3;s+=z*q;w+=q;md=Math.min(md,d-v)}
 if(Z0[k]<0){sea++;if(md>12)continue}Z[k]=Math.min(s/w,CAP[k])}
// 露天軌道 14 m 內、原本接近軌面的地面最多降 2.5 m，路基邊坡不會寬到蓋住旁邊的路
const FLR=new Float32Array(NV).fill(-1e9);for(const s of R.S){if(s[2]==null||s[8]===2)continue;const m=Math.max(1,Math.ceil(Math.hypot(s[4]-s[0],s[5]-s[1])/8));for(let w=0;w<=m;w++){const X=s[0]+(s[4]-s[0])*w/m,Y=s[1]+(s[5]-s[1])*w/m,y=s[2]+((s[6]??s[2])-s[2])*w/m;for(let a=Math.ceil((X-14)/20);a*20<=X+14;a++)for(let b=Math.ceil((Y-14)/20);b*20<=Y+14;b++){if((a*20-X)**2+(b*20-Y)**2>196)continue;const k=vid(a,b);if(k<0)continue;const z=Math.min(Z0[k],CAP[k]);if(z>y-3)FLR[k]=Math.max(FLR[k],z-2.5)}}}
for(const k of cv)if(Z[k]<FLR[k])Z[k]=FLR[k]
const LOW=new Float32Array(NV),TOP=new Float32Array(NV);for(let k=0;k<NV;k++){const z=Math.min(Z0[k],CAP[k]);LOW[k]=Math.max(FLR[k],z-24);TOP[k]=Math.min(CAP[k],z+10)}
for(const k of cv)if(Z[k]===Z[k]&&Z0[k]>=0)Z[k]=Math.max(LOW[k],Math.min(TOP[k],Z[k]))
const free=k=>k>=0&&ci[k]>=0&&!FRZ[k]&&(Z0[k]>=0||Z[k]>0)
{const q=new Int32Array(4),w=new Float64Array(4),fr=new Uint8Array(4)
for(let it=0;it<6;it++){let e1=0,e2=0,cn=0;for(const c of C){if(c.deck)continue;for(let i=c.n0;i<c.n1;i++){const a0=Math.max(c.n0,i-1),b0=Math.min(c.n1-1,i+1);let dx=nx[b0]-nx[a0],dy=ny[b0]-ny[a0];const l=Math.sqrt(dx*dx+dy*dy)||1;dx/=l;dy/=l;for(let s=-1;s<2;s++){const o=s*c.v,x=(nx[i]-dy*o)/20,y=(ny[i]+dx*o)/20,a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;let ok=1;for(let n=0;n<4;n++){const k=q[n]=vid(a+(n&1),b+(n>>1));if(k<0||!(Z[k]===Z[k])){ok=0;break}}if(!ok)continue
   w[0]=(1-u)*(1-v);w[1]=u*(1-v);w[2]=(1-u)*v;w[3]=u*v;const e=nz[i]-(Z[q[0]]*w[0]+Z[q[1]]*w[1]+Z[q[2]]*w[2]+Z[q[3]]*w[3]);let ww=0;for(let n=0;n<4;n++)if(fr[n]=free(q[n])?1:0)ww+=w[n]*w[n];cn++;e1+=Math.abs(e);if(Math.abs(e)>.5)e2++;if(ww<.02)continue;ww=Math.max(ww,.25)
   for(let n=0;n<4;n++)if(fr[n])Z[q[n]]=Math.max(LOW[q[n]],Math.min(TOP[q[n]],Z[q[n]]+.45*e*w[n]/ww))}}}
 if(it===0||it===5)say('整平',it,'平均誤差',(e1/cn).toFixed(3),'>0.5m',(100*e2/cn).toFixed(2)+'%')}}
// 後段：路面左右等高優先（正規投影，會收斂），縱斷面只輕輕拉回
{const row=(x,y,g,K,V)=>{x/=20;y/=20;const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;for(let n=0;n<4;n++){const k=vid(a+(n&1),b+(n>>1)),w=(n&1?u:1-u)*(n>>1?v:1-v)*g;if(k<0||!(Z[k]===Z[k]))return false;const h=K.indexOf(k);if(h<0){K.push(k);V.push(w)}else V[h]+=w}return true}
 const put=(K,V,want,r,min)=>{let h=0,ww=0;for(let n=0;n<K.length;n++){h+=Z[K[n]]*V[n];if(free(K[n]))ww+=V[n]*V[n]}const e=want(h);if(!e)return;const f=r*e/Math.max(min,ww);for(let n=0;n<K.length;n++)if(free(K[n]))Z[K[n]]=Math.max(LOW[K[n]],Math.min(TOP[K[n]],Z[K[n]]+f*V[n]))}
 for(let it=0;it<20;it++)for(const c of C){if(c.deck)continue;if(it%4===3){for(let i=c.n0;i<c.n1;i++){const z=bz(Z,nx[i],ny[i]);nt[i]=z===z?z:nz[i]}smooth(c.n0,c.n1,nt,()=>5,(c.v<2.5?14:20)**4*5,nz)}
  for(let i=c.n0;i<c.n1;i++){const [dx,dy]=dir(c,i),x=nx[i],y=ny[i];let K=[],V=[];if(!row(x,y,1,K,V))continue;put(K,V,h=>nz[i]-h,it<3?.06:.35,.25)
  for(const o of [-c.v,c.v]){K=[];V=[];if(row(x-dy*o,y+dx*o,1,K,V)&&row(x,y,-1,K,V))put(K,V,h=>h>.06?.06-h:h<-.35?-.35-h:0,.8,.04)}}}}
// 路帶外往外兩圈漸變
{let F=cv.filter(k=>!FRZ[k]&&Z0[k]===Z0[k]&&(Z0[k]>=0||Z[k]>0)),pos=new Map;for(const [k,b] of blk)pos.set(b,[k%1024,(k-k%1024)/1024]);const xy=k=>{const b=pos.get(k>>12);return [b[0]*64+(k&63),b[1]*64+(k>>6&63)]}
 const dz=new Map;for(const k of F){const d=Z[k]-Math.min(Z0[k],CAP[k]);if(Math.abs(d)>.15)dz.set(k,d)}
 let front=[...dz.keys()];for(const fall of [.55,.45,.35]){const A=new Map;for(const k of front){const [x,y]=xy(k),d=dz.get(k);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const q=vid(x+a,y+b);if(q<0||ci[q]>=0||FRZ[q]||dz.has(q)||!(Z0[q]>=0))continue;const e=A.get(q)||[0,0];e[0]+=d;e[1]++;A.set(q,e)}}
  front=[];for(const [q,[s,n]] of A){const d=s/Math.max(2,n)*fall;if(Math.abs(d)<.1)continue;dz.set(q,d);Z[q]=Math.max(FLR[q],Math.min(Math.max(.67,Z0[q]+d),CAP[q]));front.push(q)}}
 say('海面格點落在路帶',sea,'帶外漸變',dz.size)}
// 輸出用高程：路帶與漸變點用新值，其餘原值（未壓軌道旁）
for(let k=0;k<NV;k++){const base=Math.min(Z0[k],CAP[k]);if(Z[k]===Z[k]&&Math.abs(Z[k]-base)>.02){ZN[k]=Math.round(Z[k]*100)/100;chg[k]=1;if(!LU[k]&&Z0[k]>=0&&ZN[k]<9.52)ZN[k]=9.52}else ZN[k]=Z0[k]}
for(let k=0;k<NV;k++)if(chg[k]&&Z0[k]<0){let f=0;for(const d of [1,-1,64,-64,2,-2,128,-128])if(LU[k+d]){f=LU[k+d];break}if(f)LU[k]=f;else{ZN[k]=Z0[k];chg[k]=0}}
for(let k=0;k<NV;k++)ZC[k]=Math.min(ZN[k],CAP[k])
for(const c of C)if(!c.deck)for(let i=c.n0;i<c.n1;i++){const z=bz(ZC,nx[i],ny[i]);if(z===z)nz[i]=z}
for(const [k,A] of CA)fs.writeFileSync(CK+'.'+k,new Uint8Array(A.buffer));fs.writeFileSync(CK+'.ok','');say('平面段存快取')}
if(process.env.DIAG){const K={},add=(k,l)=>{K[k]=K[k]||[0,0];K[k][0]+=l;K[k][1]++},TZ=(x,y)=>{const a=x/20,b=y/20,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,g=(c,d)=>ZC[vid(c,d)];return u+v<=1?g(i,j)*(1-u-v)+g(i+1,j)*u+g(i,j+1)*v:g(i+1,j+1)*(u+v-1)+g(i,j+1)*(1-u)+g(i+1,j)*(1-v)};let tot=0
 for(const c of C){if(c.deck)continue;for(let i=c.n0+1;i<c.n1;i++){const l=ns[i]-ns[i-1];tot+=l;const [dx,dy]=dir(c,i);let hi=0,F={};for(const o of [-c.v,-c.v/2,0,c.v/2,c.v]){const x=nx[i]-dy*o,y=ny[i]+dx*o,a=Math.floor(x/20),b=Math.floor(y/20),e=TZ(x,y)-bz(ZC,nx[i],ny[i])-.22;if(e>hi)hi=e
   for(let q=0;q<4;q++){const k=vid(a+(q&1),b+(q>>1));if(k<0)F.out=1;else{if(FRZ[k])F.frz=1;if(CAP[k]<Z0[k]-.3)F.cap=1;if(Z0[k]<0)F.sea=1;const L=ci[k]>=0?cs[ci[k]]:[];let m=1e9,M2=-1e9;for(const [,,z] of L){m=Math.min(m,z);M2=Math.max(M2,z)}if(M2-m>1.2)F.multi=1}}}
  if(hi>.03)add('冒出 '+(F.out?'外':F.frz?'隧道':F.cap?'軌旁':F.sea?'海':F.multi?'多路':'其他')+(hi>.5?' >0.5m':''),l)
  const g=Math.abs(nz[i]-nz[i-1])/(l||1);if(g>.12&&l>3)add('陡12% '+(F.out?'外':F.frz?'隧道':F.cap?'軌旁':F.sea?'海':F.multi?'多路':'其他'),l)}}
 console.log('總長',tot/1e3|0,Object.entries(K).sort((a,b)=>b[1][0]-a[1][0]).map(([k,v])=>k+' '+(v[0]/1e3).toFixed(0)+'km').join('\n '))}
// 路經過軌道旁被挖低的那圈地：維持原本的路面高度跨過去，不跟著掉進溝裡。原地面比 13% 陡的地方削平，補畫的橋面才不會因坡度上限斷掉
const DN=new Uint8Array(N);{let l=0,n=0;const by=new Map;for(const c of C)if(c.deck)for(const i of [c.n0,c.n1-1])if(nk[i])by.set(nk[i],c.v)
 for(const c of C){if(c.deck||c.v<2.4)continue;for(let i=c.n0;i<c.n1;i++){if(!nk[i]||!by.has(nk[i])||Math.abs(by.get(nk[i])-c.v)>1.5)continue;for(const d of [1,-1]){const W=[];let j=i,ok=0;while(j>=c.n0&&j<c.n1&&Math.abs(ns[j]-ns[i])<=90){const z=bz(ZN,nx[j],ny[j]);if(!(z-nz[j]>.8)){ok=1;break}W.push([j,z]);j+=d}if(!ok||!W.length)continue;{let p=[j,nz[j]];const cut=e=>{e[1]=Math.max(nz[e[0]],Math.min(e[1],p[1]+.13*Math.abs(ns[e[0]]-ns[p[0]])));p=e};for(let k=W.length-1;k>=0;k--)cut(W[k]);for(const e of W)cut(e)}n++;for(const [q,z] of W){if(!DN[q]){DN[q]=1;l+=Math.abs((ns[q+d]??ns[q])-ns[q])}nz[q]=z}}}}
 say('橋頭接到挖低處，直接跨過',n,'處',l|0,'m')}
say('地形改動',chg.reduce((a,b)=>a+b,0))
// ---------- 3 高架橋 ----------
const SK=new Float32Array(NV),DIG=[],dug=new Uint8Array(NV);
// 軌道旁該挖的地先挖好：執行時不再挖第二次，台鐵的橋就不會跟著地面下沉。洞口往隧道那側 46 m 內留給程式自己處理
{const G=new Map;for(const s of R.S)if(s[8]!==s[9]&&(s[8]===2||s[9]===2))for(const o of [0,4]){const k=Math.floor(s[o]/64)+Math.floor(s[o+1]/64)*1e5;(G.get(k)||G.set(k,[]).get(k)).push([s[o],s[o+1],...(l=>[l*(s[4]-s[0]),l*(s[5]-s[1])])((s[9]===2?1:-1)/(Math.hypot(s[4]-s[0],s[5]-s[1])||1))])}
 let n=0,w=0;for(const [bk,b] of blk){const bx=(bk%1024)*64,by=(bk>>10)*64;for(let q=b*4096;q<b*4096+4096;q++){if(!(CAP[q]<ZN[q]-.02))continue;const x=(bx+(q&63))*20,y=(by+((q>>6)&63))*20;let port=0;for(let a=-1;a<2&&!port;a++)for(let c=-1;c<2&&!port;c++)for(const [X,Y,ux,uy] of G.get(Math.floor(x/64)+a+(Math.floor(y/64)+c)*1e5)||[])if((X-x)**2+(Y-y)**2<46*46&&(x-X)*ux+(y-Y)*uy>-20){port=1;break}
  if(port){w++;continue}const z=Math.floor(CAP[q]*10-.001)/10;if(!LU[q]&&z<9.6||z<.7)continue;DIG.push([q,z]);dug[q]=1;n++}}
 for(let q=0;q<NV;q++)if(CAP[q]<ZN[q]&&!dug[q])SK[q]=ZN[q]-CAP[q];say('洞口留給程式挖',w,'點')}
const at=new Map;for(let i=0;i<N;i++)if(nk[i]){at.has(nk[i])||at.set(nk[i],[]);at.get(nk[i]).push(i)}
// 橋與下方道路／橋的交叉
const DG=new Map,cell=(x,y)=>Math.floor(x/40)+Math.floor(y/40)*65536
for(const c of C)if(c.deck)for(let i=c.n0+1;i<c.n1;i++)for(const k of new Set([cell(nx[i-1],ny[i-1]),cell(nx[i],ny[i])]))(DG.get(k)||DG.set(k,[]).get(k)).push(i)
let mrg=0;const cross=new Map // 橋節點段 i -> [[對方段 j, 位置t, 共用點時的層級差]]
for(const c of C)for(let j=c.n0+1;j<c.n1;j++){const seen=new Set;for(const k of new Set([cell(nx[j-1],ny[j-1]),cell(nx[j],ny[j])]))for(const i of DG.get(k)||[]){if(seen.has(i)||i===j||chain[i]===chain[j])continue;seen.add(i)
 const ax=nx[i-1],ay=ny[i-1],bx=nx[i]-ax,by=ny[i]-ay,px=nx[j-1],py=ny[j-1],qx=nx[j]-px,qy=ny[j]-py,D=bx*qy-by*qx;if(Math.abs(D)<.05*Math.hypot(bx,by)*Math.hypot(qx,qy))continue
 const t=((px-ax)*qy-(py-ay)*qx)/D,u=((px-ax)*by-(py-ay)*bx)/D;if(t<0||t>1||u<0||u>1)continue
 let up=0;if(C[chain[j]].deck&&[i-1,i].some(p=>[j-1,j].some(q=>nk[p]===nk[q]&&Math.abs(nl[p]-nl[q])<3))){// 共用同一個點、原高又相近＝匯合；開放街圖的層級不同才是上下交叉
  const L1=(x,y,a,b)=>{const l=Math.hypot(a,b)||1,w=hit(x,y,a/l,b/l,6)?.w;return w&&w[0]==='B'?parseInt(w[3])||1:0},a=L1(ax+bx*t,ay+by*t,bx,by),b=L1(ax+bx*t,ay+by*t,qx,qy);if(!a||!b||a===b){mrg++;continue}up=a-b;if(process.env.MRG)console.log('層級不同',(ax+bx*t).toFixed(0),(ay+by*t).toFixed(0),a,b)}
 cross.has(i)||cross.set(i,[]);cross.get(i).push([j,u,up])}}
const RG=new Map;R.S.forEach((s,n)=>{if(s[2]==null)return;const m=Math.ceil(Math.hypot(s[4]-s[0],s[5]-s[1])/20)||1,S=new Set;for(let w=0;w<=m;w++)S.add(cell(s[0]+(s[4]-s[0])*w/m,s[1]+(s[5]-s[1])*w/m));for(const k of S)(RG.get(k)||RG.set(k,[]).get(k)).push(n)})
const tracks=(x,y,r)=>{const o=[],s0=new Set;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const n of RG.get(cell(x+a*40,y+b*40))||[]){if(s0.has(n))continue;s0.add(n);const s=R.S[n],dx=s[4]-s[0],dy=s[5]-s[1],t=Math.max(0,Math.min(1,((x-s[0])*dx+(y-s[1])*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(x-s[0]-dx*t,y-s[1]-dy*t);if(d<=r)o.push([Math.max(s[2],s[6]??s[2]),Math.min(s[2],s[6]??s[2]),s[8]===2&&s[9]===2,d,s[10].startsWith('tra-')])}return o}
// 開放街圖的上下層：公路在鐵路上方 1、下方 -1、不明 0
const RL=JSON.parse(fs.readFileSync(DATA+'/osm_rail.json')),RLG=new Map;RL.forEach(([,,p],n)=>{for(let i=2;i<p.length;i+=2){const m=Math.ceil(Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1])/20)||1,S=new Set;for(let w=0;w<=m;w++)S.add(cell(p[i-2]+(p[i]-p[i-2])*w/m,p[i-1]+(p[i+1]-p[i-1])*w/m));for(const k of S)(RLG.get(k)||RLG.set(k,[]).get(k)).push([n,i])}})
const level=(x,y,ux,uy)=>{const h=hit(x,y,ux,uy,8);let b=null;for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(const [n,i] of RLG.get(cell(x+a*40,y+c*40))||[]){const p=RL[n][2],dx=p[i]-p[i-2],dy=p[i+1]-p[i-1],t=Math.max(0,Math.min(1,((x-p[i-2])*dx+(y-p[i-1])*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(x-p[i-2]-dx*t,y-p[i-1]-dy*t);if(d<14&&(!b||d<b[0]))b=[d,RL[n]]}
 if(!b)return 0;const w=h?.w,rl=w?(parseInt(w[3])||(w[0]==='B'?1:w[0]==='T'?-1:0)):null;if(rl===null)return b[1][0]==='B'&&b[1][1]>0?-1:0;return Math.sign(rl-b[1][1])}
const decks=C.filter(c=>c.deck),g0=new Float64Array(N),lb=new Float64Array(N).fill(-1e9),ub=new Float64Array(N).fill(1e9),lift0=new Float64Array(N),done=new Uint8Array(C.length)
for(const c of decks){let m=0;for(let i=c.n0;i<c.n1;i++){const z=bz(ZN,nx[i],ny[i]);g0[i]=z===z?Math.max(0,z):0;lift0[i]=nl[i];m=Math.max(m,nl[i])}c.top=m;c.len=ns[c.n1-1]-ns[c.n0]}
decks.sort((a,b)=>Math.round(a.top/3)-Math.round(b.top/3)||b.v-a.v||b.len-a.len)
const ext=[],st={ends:{},lv:{},ext:0,extLen:0,steep:0,g:{}},tmp=new Float64Array(N),tg=new Float64Array(N),orig=new Map;const count=(o,k)=>o[k]=(o[k]||0)+1
const wait=c=>[c.n0,c.n1-1].some(i=>(at.get(nk[i])||[]).some(j=>{const q=C[chain[j]];return q!==c&&q.deck&&!done[chain[j]]&&j>q.n0&&j<q.n1-1})),order=[];{const O=decks.slice();const isDone=done.slice();while(O.length){let k=O.findIndex(c=>!wait(c));if(k<0)k=0;const [c]=O.splice(k,1);order.push(c);done[chain[c.n0]]=1}done.set(isDone)}
// 整批解完檢查一次：橋面還卡在軌道淨空裡的地方，換一個上下層判定重解，留最好的一次
const OVR=new Uint8Array(N);for(const c of decks){for(let i=c.n0;i<c.n1;i++)if(tracks(nx[i],ny[i],c.v+12.5).some(q=>!q[4]||q[3]<c.v+3.5)){for(let k=i;k>=c.n0&&ns[i]-ns[k]<45;k--)OVR[k]=1;for(let k=i;k<c.n1&&ns[k]-ns[i]<45;k++)OVR[k]=1}}
for(const c of decks)for(const q of c.polys){const r=P[q];let on=0;for(let i=r.n0;i<=r.n1&&!on;i++)if(tracks(nx[i],ny[i],c.v+2.5).length)on=1;if(on)OVR.fill(1,r.n0,r.n1+1)}
// 場景包會抬橋的距離：台鐵只抬壓到軌道的那一列（寫回時單獨切成一列），高鐵捷運平行的路段寫成 2.5 m 一點，離軌半寬＋8.3 m 外就不抬
const lifts=(q,v,l)=>q[3]<=(q[4]?v+2.3+l/2:Math.min(v+8.3,7+v+l/2))
// 台鐵只看這一段路離軌道最近的地方：跟鐵路並行的線段再長也不算壓軌
const lies=(q,v,l,i,j)=>{if(!lifts(q,v,l))return false;if(!q[4]||q[3]<=v+2.3)return true;const m=Math.max(1,Math.ceil(l/2));for(let k=0;k<=m;k++)if(tracks(nx[j]+(nx[i]-nx[j])*k/m,ny[j]+(ny[i]-ny[j])*k/m,v+2.3).some(t=>t[4]))return true;return false}
const force=new Map,FORCE=new Map;for(const [x,y,s] of [...FIX.above.map(q=>[...q,1]),...FIX.below.map(q=>[...q,-1])]){let b=null;for(const c of decks)for(let i=c.n0;i<c.n1;i++){const d=Math.hypot(nx[i]-x,ny[i]-y);if(d<12&&(!b||d<b[0]))b=[d,chain[i],i]}if(b)(FORCE.get(b[1])||FORCE.set(b[1],[]).get(b[1])).push([b[2],s]);else say('above／below 找不到',x,y)}
// 上下層的指定與試算只管出問題的那個交會點，不牽動同一條橋上的其他交會點
const LOC=new Map,fixed=(id,a,b)=>{let r=0;for(const [k,s] of FORCE.get(id)||[])if(k>=a-4&&k<b+4)r=s;return r}
const pick=(id,a,b)=>{const f=force.get(id)||0,c=C[id];if(!f||c.len<600)return f;const L=LOC.get(id);if(!L)return f;for(const [x,y] of L)for(let i=a;i<b;i++)if(Math.hypot(nx[i]-x,ny[i]-y)<300)return f;return 0}
// 半空中兩邊都比較高的淺凹（4 m 以內）填到只剩 2% 的緩坡；碰到地面的谷、要從軌道下方穿過的地方不動
const fillDip=(s,z,g,hi)=>{const n=z.length,A=new Float64Array(n),D=new Float64Array(n);A[0]=z[0];D[n-1]=z[n-1];for(let i=1;i<n;i++)A[i]=Math.max(z[i],A[i-1]-.02*(s[i]-s[i-1]));for(let i=n-2;i>=0;i--)D[i]=Math.max(z[i],D[i+1]-.02*(s[i+1]-s[i]))
 for(let i=0;i<n;i++){if(Math.min(A[i],D[i])<=z[i]+.05)continue;let j=i,m=0,ok=1;while(j<n&&Math.min(A[j],D[j])>z[j]+.05){const f=Math.min(A[j],D[j]);m=Math.max(m,f-z[j]);if(z[j]-g[j]<1.5||hi&&f>hi[j])ok=0;j++}if(ok&&m<=4)for(let k=i;k<j;k++)z[k]=Math.min(A[k],D[k]);i=j-1}return z}
// 離原始高度太遠、跟圖資的上下層相反都要扣分，免得為了接好一個橋頭把整座橋抬上去
const shape=(id,runs)=>{const c=C[id];let up=0,dn=0;for(let i=c.n0;i<c.n1;i++){const d=nz[i]-g0[i]-nl[i];up=Math.max(up,d);dn=Math.max(dn,-d)}let w=0;for(const r of runs)if(r[0]===id&&r[5]&&r[3]&&r[5]!==r[3])w+=8;return w+.8*Math.max(0,up-7)+.8*Math.max(0,dn-7)}
let bestN=1e9,best=null;const G0=[g0,lb,ub,nz].map(A=>A.slice())
const clash=(mg=0)=>{const o=[];for(const c of decks)for(let i=c.n0+1;i<c.n1;i++){if(!OVR[i])continue;const x=(nx[i]+nx[i-1])/2,y=(ny[i]+ny[i-1])/2,top=Math.max(nz[i],nz[i-1])+.22;const l=ns[i]-ns[i-1];for(const [hi,lo,ug] of tracks(x,y,7+c.v+mg+l/2).filter(q=>lies(q,c.v+(q[4]?mg:mg*.3),l,i,i-1)))if(top>=lo-1.4-mg*.05&&Math.min(nz[i],nz[i-1])+.22<hi+(ug?8.2:7.3)){o.push([x,y,i,hi+(ug?8.4:7.55)-Math.min(nz[i],nz[i-1])-.22]);break}}
 for(const L of ext)for(let k=1;k<L.length;k++){const [i,a]=L[k-1],[j,b]=L[k],l=Math.hypot(nx[i]-nx[j],ny[i]-ny[j]);if(l<.1)continue;const v=C[chain[j]].v,x=(nx[i]+nx[j])/2,y=(ny[i]+ny[j])/2;for(const [hi,lo,ug] of tracks(x,y,7+v+mg+l/2).filter(q=>lies(q,v+(q[4]?mg:mg*.3),l,i,j)))if(Math.max(a,b)+.22>=lo-1.4-mg*.05&&Math.min(a,b)+.22<hi+(ug?8.2:7.3)){o.push([x,y,j,hi+(ug?8.4:7.55)-Math.min(a,b)-.22,L,k]);break}}
 return o}
const runs=[]
// 懸在半空的橋端：離軌 40 m 內、離地 3 m 以上，附近又沒有同高的橋接著
const cliffs=()=>{const hasExt=new Set(ext.map(L=>L.id+':'+L.end));const Gd=new Map,add=(i,z,id)=>{const k=cell(nx[i],ny[i]);(Gd.get(k)||Gd.set(k,[]).get(k)).push([nx[i],ny[i],z,id])},E=[];for(const c of decks){const id=chain[c.n0];for(let i=c.n0;i<c.n1;i++)add(i,nz[i],id);for(const [k,i] of [[0,c.n0],[1,c.n1-1]])if(!hasExt.has(id+':'+k))E.push([i,nz[i],id,id])}ext.forEach((L,q)=>{for(const [i,z] of L)add(i,z,L.id);E.push([L.at(-1)[0],L.at(-1)[1],L.id,L.id])})
 return E.filter(([i,z,id])=>{if(z-(C[chain[i]].deck?g0[i]:nz[i])<3||!R.near(nx[i],ny[i],250))return 0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of Gd.get(cell(nx[i]+a*40,ny[i]+b*40))||[])if(o[3]!==id&&Math.hypot(o[0]-nx[i],o[1]-ny[i])<11&&Math.abs(o[2]-z)<1.2)return 0;return 1})}
const tried=new Map
// 從橋頭沿平路往外走：到第一個路口為止；far＝穿過路口、接到同方向的下一條路，最遠 320 m
// 引道走到這一點時，場景包會不會抬它：會的話回傳要到多高才不受影響（隧道離地面很淺時也會抬）
const need0=(i,v,z)=>{let h=-1e9;for(const [hi,lo,ug,d,tra] of tracks(nx[i],ny[i],v+8.3))if((!tra||d<=v+2.4)&&z>lo-1.6)h=Math.max(h,hi+(ug?8.4:7.55)-.12);return h}
const walkOut=(e,s0,k,LB,lbp,near,far,under,all)=>{const path=[];let [j,d]=e.go,l=0,zone=1,q=C[chain[j]];while(true){let a=j+d;if(a<q.n0||a>=q.n1){if(!far)break;const ux=nx[j]-nx[j-d],uy=ny[j]-ny[j-d],ul=Math.hypot(ux,uy)||1;let b=null,bc=.7;for(const m of at.get(nk[j])||[]){const r=C[chain[m]];if(r.deck||chain[m]===chain[j]||r.v<1.4)continue;for(const f of [1,-1]){const o=m+f;if(o<r.n0||o>=r.n1)continue;const w=Math.hypot(nx[o]-nx[m],ny[o]-ny[m])||1,cs=((nx[o]-nx[m])*ux+(ny[o]-ny[m])*uy)/w/ul;if(cs>bc){bc=cs;b=[m,f]}}}if(!b||path.some(q=>q[0]===b[0]))break;[j,d]=b;q=C[chain[j]];path.push([j,l]);continue}
 l+=Math.abs(ns[a]-ns[j]);path.push([a,l]);if(all){const h=need0(a,q.v,nz[a]);if(h>nz[a]+.3&&!under(h-7.4,a))lbp.set(a,h)}if(zone){let h=-1e9;for(const [hi,lo,ug,dd,tra] of tracks(nx[a],ny[a],q.v+12.5))if(!ug&&dd<q.v+(tra?2.4:8.8)&&!under?.(lo,a))h=Math.max(h,hi+7.65-.22);if(h>-1e8){lbp.set(a,h);LB.push([h,s0+(k?l:-l)])}else if(l>12)zone=0}
  if(l>(zone||far?320:190)||jid[a]>=0&&!zone&&!far&&!(l<70&&near))break;j=a}return path}
// 場景包把橋面坡度限在 14%：照樣算一次，接平路的端點因此離地時沿平路往外接引道
const ENDS=new Map,gap=(L,i)=>Math.hypot(nx[L[i][0]]-nx[L[i-1][0]],ny[L[i][0]]-ny[L[i-1][0]])
// 這一段就算跟壓軌段寫在同一列，也不會被抬高
const calm=(x0,y0,z0,x1,y1,z1,v)=>{for(const q of tracks((x0+x1)/2,(y0+y1)/2,7.5+v+Math.hypot(x1-x0,y1-y0)/2))if(q[4]&&Math.max(z0,z1)+.22>=q[1]-1.5&&Math.min(z0,z1)<q[0]+(q[2]?8.4:7.55)-.5)return 0;return 1}
// 沒壓到軌道、但在洞口挖低範圍內的台鐵橋段：場景包先限坡再下沉，所以限坡要用加上下沉量的高度算
const SKR=new Map;for(const c of C)for(const pi of c.polys){const r=P[pi];let a=-1;for(let i=r.n0;i<=r.n1+1;i++){const s=i<=r.n1&&bz(SK,nx[i],ny[i])>.2&&R.near(nx[i],ny[i],64)?.id.startsWith('tra-')&&!R.near(nx[i],ny[i],c.v+2.1);if(s&&a<0)a=i;if(!s&&a>=0){const lo=Math.max(r.n0,a-3),hi=Math.min(r.n1,i+2);(SKR.get(chain[r.n0])||SKR.set(chain[r.n0],[]).get(chain[r.n0])).push([lo,hi]);a=-1}}}
const sunk=(J,get,set,v)=>{const F=J.map(i=>R.near(nx[i],ny[i],v+2.1)?.id.startsWith('tra-')?1:0);for(const d of [1,-1])for(let k=d>0?1:J.length-2;k>=0&&k<J.length;k+=d)if(!F[k]&&F[k-d]&&calm(nx[J[k-d]],ny[J[k-d]],get(J[k-d]),nx[J[k]],ny[J[k]],get(J[k]),v))F[k]=1
 for(let p=0;p<J.length;p++){if(F[p])continue;let q=p;while(q+1<J.length&&!F[q+1])q++;const I=J.slice(Math.max(0,p-1),q+2);p=q
  const z=I.map(i=>get(i)+(bz(SK,nx[i],ny[i])||0)),D=(a,b)=>Math.hypot(nx[I[a]]-nx[I[b]],ny[I[a]]-ny[I[b]]);for(let k=1;k<I.length;k++)z[k]=Math.max(z[k],z[k-1]-.138*D(k,k-1));for(let k=I.length-2;k>=0;k--)z[k]=Math.max(z[k],z[k+1]-.138*D(k,k+1));I.forEach((i,k)=>set(i,Math.max(get(i),z[k]-(bz(SK,nx[i],ny[i])||0))))}}
const limit=(c,X)=>{const {n0,n1}=c;for(const [a,b] of SKR.get(chain[n0])||[])sunk(Array.from({length:b-a+1},(_,k)=>a+k),i=>nz[i],(i,z)=>{nz[i]=z},c.v);for(const L of X)for(const ch of new Set(L.map(q=>chain[q[0]])))for(const [a,b] of SKR.get(ch)||[]){const m=new Map(L.map((q,k)=>[q[0],k])),I=[];for(let i=a;i<=b;i++)if(m.has(i))I.push(i);if(I.length>1)sunk(I,i=>L[m.get(i)][1],(i,z)=>{L[m.get(i)][1]=z},C[ch].v)}
 for(const L of X){const e=L.end?n1-1:n0;for(let i=L.length-2;i>=0;i--)L[i][1]=Math.max(L[i][1],L[i+1][1]-.138*gap(L,i+1));nz[e]=Math.max(nz[e],L[0][1])}
 for(let i=n0+1;i<n1;i++)nz[i]=Math.max(nz[i],nz[i-1]-.138*(ns[i]-ns[i-1]));for(let i=n1-2;i>=n0;i--)nz[i]=Math.max(nz[i],nz[i+1]-.138*(ns[i+1]-ns[i]))
 for(const L of X){L[0][1]=Math.max(L[0][1],nz[L.end?n1-1:n0]);for(let i=1;i<L.length;i++)L[i][1]=Math.max(L[i][1],L[i-1][1]-.138*gap(L,i))}}
const land=c=>{ENDS.get(chain[c.n0]).forEach((e,k)=>{if(e.inside&&nz[k?c.n1-1:c.n0]-e.z>.6)NOIN.add(chain[c.n0])});for(let r=0;r<3&&land1(c);r++);},land1=c=>{const {n0,n1}=c,id=chain[n0],X=ext.filter(L=>L.id===id);let got=0;limit(c,X);ENDS.get(id).forEach((e,k)=>{const i0=k?n1-1:n0,old=X.filter(L=>L.end===k),h=old.length?Math.max(...old.map(L=>L.at(-1)[1]-nz[L.at(-1)[0]]),...old.map(L=>L.slice(1).some(([i,z])=>z<need0(i,C[chain[i]].v,z)-.4)?1:0)):nz[i0]-e.z;if(e.z===undefined||e.deck||h<.4)return
 // 橋頭正對丁字路口：橫向那條路兩側都做引道
 const side=(i,skip)=>{const o=[];for(const j of at.get(nk[i])||[]){const q=C[chain[j]];if(q.deck||q.v<1.4||chain[j]===skip)continue;for(const d of [1,-1])if(j+d>=q.n0&&j+d<q.n1)o.push([j,d])}return o}
 const go=e.go?[e.go]:h<1.5?[]:side(i0,-1),z0=nz[i0],mine=[],under=lo=>z0<lo-1.4
 const GS=[[.06,1],[.08,1],[.1,1],[.136,1],[.06],[.08],[.1],[.136]],lay=(g0,path,lbp,gs=GS)=>{for(const [g,clear] of gs){const z=[];let ok=0;for(let q=0;q<path.length;q++){const [a,l]=path[q],top=Math.max(z0-g*l,lbp.get(a)??-1e9,z.length?z.at(-1)-g*(l-path[q-1][1]):-1e9);if(top<=nz[a]+.12){z.push(nz[a]);ok=1;break}if(clear&&lbp.has(a))break;z.push(top)}
  if(!ok)continue;for(let q=z.length-2;q>=0;q--)z[q]=Math.max(z[q],z[q+1]-g*(path[q+1][1]-path[q][1]));if(z[0]-g*path[0][1]>z0+.3)continue;const L=[[g0[0],z0],...z.map((v,q)=>[path[q][0],v])];L.id=id;L.end=k;mine.push(L);return 1}return 0}
 for(const g0 of go){let ok=0,path,lbp;for(const far of [0,1]){lbp=new Map;path=walkOut({go:g0},ns[i0],k,[],lbp,1,far,under,1);if(ok=lay(g0,path,lbp))break}
  // 直走到底還沒落地、盡頭是丁字路口：轉進橫向的路，兩邊各試一次
  if(!ok&&path.length&&h>1.5&&h<10&&path.at(-1)[1]<90){const [a,l0]=path.at(-1);const W=side(a,chain[a]).map(g1=>{const l2=new Map(lbp);return [[...path,[g1[0],l0],...walkOut({go:g1},ns[i0],k,[],l2,1,1,under,1).map(([q,l])=>[q,l+l0]).filter(q=>q[1]<160)],l2]}),m0=mine.length;for(const G of [...GS,0]){mine.length=m0;if(W.reduce((n,[p,l])=>n+lay(g0,p,l,G?[G]:GS.slice(-1)),0)===W.length)break}}}
 if(!mine.length)return;for(const L of old)ext.splice(ext.indexOf(L),1);ext.push(...mine);got=1;st.land=(st.land||0)+1});return got}
const NOIN=new Set;const alt=new Map,sc=new Map;let PB=null,ALT=[-1,1,2,3],step=0;
for(let round=0;round<16;round++){runs.length=0;if(round){[g0,lb,ub,nz].forEach((A,k)=>A.set(G0[k]));done.fill(0);ext.length=0;Object.assign(st,{ends:{},lv:{},ext:0,extLen:0,steep:0,g:{}})}
for(const c of order){const {n0,n1}=c,ci0=chain[n0]
 // 兩端：接平路＝落地；接已算好的橋＝同高；圖磚外或未算的橋＝自由
 const end=[n0,n1-1].map((i,e)=>{const L=(at.get(nk[i])||[]).filter(j=>chain[j]!==ci0),pl=L.filter(j=>!C[chain[j]].deck),dk=L.filter(j=>C[chain[j]].deck)
  if(pl.length){const [dx,dy]=dir(c,i),s=e?1:-1;let best=null;if(pl.length===1||pl.every(j=>chain[j]===chain[pl[0]])){const j=pl[0],q=C[chain[j]];for(const d of [1,-1]){const a=j+d;if(a<q.n0||a>=q.n1)continue;const l=Math.hypot(nx[a]-nx[j],ny[a]-ny[j])||1,cs=((nx[a]-nx[j])*dx+(ny[a]-ny[j])*dy)/l*s;if(cs>.8&&!(j-d>=q.n0&&j-d<q.n1))best=[j,d]}}
   // 橋頭就在路口：順著同方向的那條路繼續下坡
   if(!best){let bc=.7;for(const j of pl){const q=C[chain[j]];if(q.v<1.4)continue;for(const d of [1,-1]){const a=j+d;if(a<q.n0||a>=q.n1)continue;const l=Math.hypot(nx[a]-nx[j],ny[a]-ny[j])||1,cs=((nx[a]-nx[j])*dx+(ny[a]-ny[j])*dy)/l*s;if(cs>bc){bc=cs;best=[j,d,1]}}}if(best)count(st.ends,'穿過路口')}
   count(st.ends,best?'平路可延伸':'平路');return {z:nz[pl[0]],go:best}}
  const j=dk.find(j=>done[chain[j]]);if(j!==undefined){count(st.ends,'接橋');return {z:nz[j],deck:1}}
  if(dk.length){count(st.ends,'橋未算');return {}}
  const edge=!M.has('E'+Math.floor((nx[i]-.01)/B)+'_N'+Math.floor((ny[i]-.01)/B))||!M.has('E'+Math.floor((nx[i]+.01)/B)+'_N'+Math.floor((ny[i]+.01)/B));count(st.ends,edge?'圖外':'斷頭');return edge?{}:nl[i]>3?{}:{z:g0[i]+nl[i]}})
 ENDS.set(ci0,end)
 // 維持原始離地高，只套上程式自己的過軌抬高
 if(force.get(ci0)===3&&!FORCE.has(ci0)){const low3=new Float64Array(n1-n0).fill(-1e9);for(let i=n0;i<n1;i++)nz[i]=g0[i]+Math.max(.02,nl[i]);for(let i=n0+1;i<n1;i++){if(!OVR[i])continue;for(const [hi,lo,ug] of tracks((nx[i]+nx[i-1])/2,(ny[i]+ny[i-1])/2,7+c.v+(ns[i]-ns[i-1])/2).filter(q=>lifts(q,c.v,ns[i]-ns[i-1]))){if(Math.max(nz[i],nz[i-1])+.22<lo-1.4)continue;const z=hi+(ug?8.4:7.55)-.19;low3[i-n0]=Math.max(low3[i-n0],z);low3[i-1-n0]=Math.max(low3[i-1-n0],z);nz[i]=Math.max(nz[i],z);nz[i-1]=Math.max(nz[i-1],z)}}
  for(let i=n0+1;i<n1;i++)nz[i]=Math.max(nz[i],nz[i-1]-.14*(ns[i]-ns[i-1]));for(let i=n1-2;i>=n0;i--)nz[i]=Math.max(nz[i],nz[i+1]-.14*(ns[i+1]-ns[i]));{ // 原始高度跟著山坡起伏：坑填平、尖峰抹圓，兩端與過軌高度不動
   const m=n1-n0,z0=nz.slice(n0,n1),S=i=>ns[n0+i],A=Array.from(z0);for(let i=1;i<m;i++)A[i]=Math.max(A[i],A[i-1]-.05*(S(i)-S(i-1)));for(let i=m-2;i>=0;i--)A[i]=Math.max(A[i],A[i+1]-.05*(S(i+1)-S(i)))
   const cap=i=>Math.min(z0[0]+.09*(S(i)-S(0)),z0[m-1]+.09*(S(m-1)-S(i)));for(let i=0;i<m;i++)A[i]=Math.max(z0[i],Math.min(A[i],cap(i)))
   let Bz=A.slice();for(let k=0;k<2;k++){const o=Bz.slice();for(let i=1;i<m-1;i++){const w=Math.min(45,S(i)-S(0),S(m-1)-S(i));let q=0,u=0;for(let j=i;j>=0&&S(i)-S(j)<=w;j--){const g=1.02-(S(i)-S(j))/(w||1);q+=g*o[j];u+=g}for(let j=i+1;j<m&&S(j)-S(i)<=w;j++){const g=1.02-(S(j)-S(i))/(w||1);q+=g*o[j];u+=g}Bz[i]=q/u}}
   let up=Bz.map((z,i)=>Math.max(g0[n0+i]+.02,low3[i])-z);for(let i=1;i<m;i++)up[i]=Math.max(up[i],up[i-1]-.04*(S(i)-S(i-1)));for(let i=m-2;i>=0;i--)up[i]=Math.max(up[i],up[i+1]-.04*(S(i+1)-S(i)))
   for(let i=1;i<m-1;i++)nz[n0+i]=Bz[i]+Math.max(0,up[i])}
  // 接平路的那端先在橋上降到路面，過軌高度擋著的部分留給 land
  {const E3=Array.from(low3);for(let i=1;i<E3.length;i++)E3[i]=Math.max(E3[i],E3[i-1]-.12*(ns[n0+i]-ns[n0+i-1]));for(let i=E3.length-2;i>=0;i--)E3[i]=Math.max(E3[i],E3[i+1]-.12*(ns[n0+i+1]-ns[n0+i]))
   end.forEach((e,k)=>{const i0=k?n1-1:n0;if(e.z===undefined||e.deck||nz[i0]-e.z<.3)return;for(let i=n0;i<n1;i++)nz[i]=Math.max(Math.min(nz[i],e.z+.09*Math.abs(ns[i]-ns[i0])),E3[i-n0],g0[i]+(i===i0?0:.02))})}
  {const z=fillDip(ns.slice(n0,n1),Array.from(nz.subarray(n0,n1)),g0.subarray(n0,n1));for(let i=n0;i<n1;i++)nz[i]=z[i-n0]}
  land(c)
  st.keep=(st.keep||0)+1;done[ci0]=1;continue}
 // 淨空
 // 高鐵捷運旁的平行段：超出場景包抬橋的距離就不受軌道高度限制
 const NM=new Float32Array(n1-n0+1);for(let i=n0+1;i<n1;i++){const l=ns[i]-ns[i-1];if(tracks((nx[i]+nx[i-1])/2,(ny[i]+ny[i-1])/2,c.v+9).some(t=>!t[2]&&!t[4]&&t[3]<=Math.min(c.v+8.3,7+c.v+l/2)+.1))NM[i-n0]=l}
 const TR=[];for(let i=n0;i<n1;i++){const l=Math.max(NM[i-n0],NM[i-n0+1]);TR.push(tracks(nx[i],ny[i],7+c.v+10.5).filter(t=>t[2]||t[4]||l&&t[3]<=c.v+8.4+l/2))}const LV=new Int8Array(n1-n0);for(let i=0;i<TR.length;){if(!TR[i].some(q=>!q[2])){i++;continue}let j=i,b=1e9,m=i;while(j<TR.length&&TR[j].some(q=>!q[2])){for(const q of TR[j])if(!q[2]&&q[3]<b){b=q[3];m=j}j++}if(b>c.v+3.5){let left=0;for(let q=i;q<j;q++){TR[q]=TR[q].filter(t=>t[2]||!t[4]);left+=TR[q].some(t=>!t[2])}if(!left){i=j;continue}}else{ // 台鐵只抬壓到軌道的那一段：跨過去之後沿著鐵路並行的部分不必維持高度
   const T=[];for(let q=i;q<j;q++)if(TR[q].some(t=>!t[2]&&(!t[4]||t[3]<=c.v+2.6)))T.push(ns[n0+q]);for(let q=i;q<j;q++)if(T.every(s=>Math.abs(s-ns[n0+q])>16))TR[q]=TR[q].filter(t=>t[2]||!t[4])}
  {const s0=b<6?level(nx[n0+m],ny[n0+m],...dir(c,n0+m)):0,fx=fixed(ci0,n0+i,n0+j),f=fx||pick(ci0,n0+i,n0+j);let s=s0;if(f)s=f===2?0:f;if(s<0)for(let q=i;q<j&&s<0;q++)for(const t of TR[q])if(!t[2]&&t[3]<=c.v+12.5&&t[1]-1.7<g0[n0+q]){s=f<0&&!fx?-2:1;break}if(s===-2)s=-1;LV.fill(s,i,j);if(b<6)count(st.lv,s);let low=1e9;for(let q=i;q<j;q++)for(const t of TR[q])if(!t[2]&&t[3]<=c.v+12.5)low=Math.min(low,t[1]-g0[n0+q]);runs.push([ci0,nx[n0+m],ny[n0+m],s,low,fx?0:s0])}i=j}
 for(let i=n0;i<n1;i++){const o0=g0[i]+nl[i];for(const [hi,lo,ug,d] of TR[i-n0]){let o=Math.max(o0,g0[i]+c.top*.9);if(!ug&&LV[i-n0]){if(LV[i-n0]<0&&d>c.v+12.5)continue;o=LV[i-n0]>0||lo-2.2<g0[i]?1e9:-1e9}if(ug){if(o>=lo-1.4&&d<=7.4+c.v+Math.max(i>n0?ns[i]-ns[i-1]:0,i<n1-1?ns[i+1]-ns[i]:0)/2)lb[i]=Math.max(lb[i],hi+8.45-.22);continue}
   if(o<lo-1.4)ub[i]=Math.min(ub[i],Math.max(lo-4.6,g0[i]+.6));else lb[i]=Math.max(lb[i],hi+7.65-.22)}}
 const soft=new Map;for(let i=n0+1;i<n1;i++)for(const [j,u,up] of cross.get(i)||[]){const q=C[chain[j]];if(q.deck){if(!done[chain[j]]||up<0||g0[i]+nl[i]<g0[j]+nl[j]-3)continue;if(end.some((e,k)=>e.z===undefined||e.deck?Math.abs(ns[i]-ns[k?n1-1:n0])<60:0)||Math.min(ns[j]-ns[q.n0],ns[q.n1-1]-ns[j])<60)continue}else if(q.v<1.9)continue;const z=nz[j-1]+(nz[j]-nz[j-1])*u+(q.deck?6.2:5.6);for(const a of [i-1,i])soft.set(a,Math.max(soft.get(a)??-1e9,z))}
 for(const [i,z] of soft){let q=z;end.forEach((e,k)=>{if(e.z!==undefined)q=Math.min(q,e.z+.075*Math.abs(ns[i]-ns[k?n1-1:n0]))});lb[i]=Math.max(lb[i],q)}
 // 引道：軌道淨空讓橋頭高於地面時，沿平路往外延伸到第一個路口為止
 const LB=[],lbp=new Map;for(let i=n0;i<n1;i++)if(lb[i]>-1e8)LB.push([lb[i],ns[i]])
 const need=(g,s)=>{let m=-1e9;for(const [v,q] of LB)m=Math.max(m,v-g*Math.abs(q-s));return m}
 // 寬路的橋尾落在凹地、後面馬上陡上坡：橋面直接延伸到坡上再落地
 const over=e=>{if(!e.go||c.v<5)return;let [j,d]=e.go,m=3,b=-1;const q=C[chain[j]],P=[];if(q.v<5)return;while(true){const a=j+d;if(a<q.n0||a>=q.n1)break;const l=Math.abs(ns[a]-ns[e.go[0]]);if(l>170)break;P.push([a,l]);const u=nz[a]-e.z-.05*l;if(u>m){m=u;b=P.length}if(jid[a]>=0)break;j=a}if(b>0){e.path=P.slice(0,b);e.g=.06;count(st.g,'平過凹地')}}
 const run=[];end.forEach((e,k)=>{if(e.z===undefined||e.deck){return}const s0=ns[k?n1-1:n0];if(need(.06,s0)<=e.z+.2)return over(e)
  // 引道還在軌道淨空範圍內就不下坡，離開後才開始降
  const lv=LV[k?n1-1-n0:0],under=(lo,a)=>lv<0||!lv&&!FORCE.has(ci0)&&nz[a]+c.top*.9<lo-1.4;const own=LB.length;let path=e.go?walkOut(e,s0,k,LB,lbp,TR.some(q=>q.length),0,under):[];
  // 引道會再貼到軌道、但橋身內就降得到路面：直接在橋頭落地，不往外延伸
  if(path.length&&!NOIN.has(ci0)){const more=LB.splice(own),g=!(more.length||path.some(([a,l])=>{const z=need(.06,s0+(k?l:-l));return z>nz[a]+.15&&need0(a,C[chain[a]].v,z)>z+.3}))?0:[.06,.07,.08,.1,.12,.135].find(g=>need(g,s0)<=e.z+.2);if(g){e.g=g;e.inside=1;count(st.g,'橋身內落地');return}LB.push(...more)}
  for(const g of [.06,.07,.08,.1,.12]){const h=path.findIndex(([a,l])=>need(g,s0+(k?l:-l))<=nz[a]+.15);if(need(g,s0)<=e.z+.2){e.g=g;break}if(h>=0){e.g=g;e.path=path.slice(0,h+1);break}}
  if(!e.g&&e.go){const p2=walkOut(e,s0,k,LB,lbp,1,1,under);for(const g of [.07,.09,.11,.13]){const h=p2.findIndex(([a,l])=>need(g,s0+(k?l:-l))<=nz[a]+.15);if(h>=0){e.g=g;e.path=p2.slice(0,h+1);count(st.g,'穿過路口');break}}}
  if(!e.g){e.g=.14;const a=path.findIndex(([a,l])=>need(.14,s0+(k?l:-l))<=nz[a]+.15);if(a>=0)e.path=path.slice(0,a+1);else{e.path=path.length&&path.length<20?path:undefined;st.steep++}}
  count(st.g,e.g)})
 // 合併成一條：引道(左)＋橋＋引道(右)
 const Q=[];if(end[0].path)for(const [a,l] of [...end[0].path].reverse())Q.push([a,ns[n0]-l,1]);for(let i=n0;i<n1;i++)Q.push([i,ns[i],0]);if(end[1].path)for(const [a,l] of end[1].path)Q.push([a,ns[n1-1]+l,1])
 const n=Q.length,s=Q.map(q=>q[1]),zg=Q.map(q=>q[2]?nz[q[0]]:g0[q[0]]),lo=Q.map(q=>q[2]?lbp.get(q[0])??-1e9:lb[q[0]]),hi=Q.map(q=>q[2]?1e9:ub[q[0]])
 const e0=end[0].path?nz[Q[0][0]]:end[0].z,e1=end[1].path?nz[Q[n-1][0]]:end[1].z
 const env=(A,g)=>{const o=A.slice();for(let i=1;i<n;i++)o[i]=Math.max(o[i],o[i-1]-g*(s[i]-s[i-1]));for(let i=n-2;i>=0;i--)o[i]=Math.max(o[i],o[i+1]-g*(s[i+1]-s[i]));return o}
 // 目標＝原橋面絕對高；圖磚縫假落地的凹陷以 4.5% 填平，最多填到前後 150 m 內的離地高＋3 m
 const wm=Q.map((q,i)=>{if(q[2])return 0;let m=0;for(let a=i;a>=0&&s[i]-s[a]<150;a--)if(!Q[a][2])m=Math.max(m,nl[Q[a][0]]);for(let a=i;a<n&&s[a]-s[i]<150;a++)if(!Q[a][2])m=Math.max(m,nl[Q[a][0]]);return m})
 const W0=zg.map((z,i)=>z+(Q[i][2]?0:nl[Q[i][0]])),We=env(W0,.045),two=e0!==undefined&&e1!==undefined,L=s[n-1]-s[0]
 const W=W0.map((w,i)=>{const top=zg[i]+wm[i],a=e0===undefined?-1e9:e0-.05*(s[i]-s[0]),b=e1===undefined?-1e9:e1-.05*(s[n-1]-s[i]);return Math.max(w,Math.min(We[i],top+(Q[i][2]?0:3)),two?Math.max(a,b):Math.min(Math.max(a,b),top+8))})
 const gm=two?Math.max(.05,1.08*Math.abs(e1-e0)/L):e0===undefined&&e1===undefined?.05:Math.min(.12,Math.max(.05,1.08*Math.abs(e0===undefined?W0[0]-e1:W0[n-1]-e0)/L)),G=Math.max(end[0].g||0,end[1].g||0,gm),// 從橋頭緩升的上限：中途被土丘或軌道淨空頂高之後，從那個高度接著算，不再掉回橋頭的坡度線
  cap=(e,g,r)=>{const o=new Float64Array(n).fill(1e9);if(e===undefined)return o;let q=e,p=r?n-1:0;for(let k=0;k<n;k++){const i=r?n-1-k:k;q+=g*Math.abs(s[i]-s[p]);p=i;o[i]=q;q=Math.max(q,zg[i]+(k?.15:0),lo[i])}return o},ramp=(gA,gB)=>{const a=cap(e0,gA,0),b=cap(e1,gB,1);return W.map((w,i)=>Math.min(w,a[i],b[i]))}
 let t=ramp(Math.max(end[0].g||0,gm),Math.max(end[1].g||0,gm));const E=env(lo.map((v,i)=>v>-1e8?v:-1e9),Math.max(.06,G));const HE=hi.slice();for(let i=1;i<n;i++)HE[i]=Math.min(HE[i],HE[i-1]+.045*(s[i]-s[i-1]));for(let i=n-2;i>=0;i--)HE[i]=Math.min(HE[i],HE[i+1]+.045*(s[i+1]-s[i]));t=t.map((w,i)=>Math.min(Math.max(Math.min(w,HE[i]),E[i],zg[i]+(i&&i<n-1?.15:0)),hi[i]))
 // 平滑；端點釘住、淨空不足處逐次加壓
 const nsB=ns.slice(0,0);const z=new Float64Array(n),tt=Float64Array.from(t),ff=new Float64Array(n).fill(5);ff[0]=ff[n-1]=120;if(e0!==undefined)ff[0]=4e3,tt[0]=e0;if(e1!==undefined)ff[n-1]=4e3,tt[n-1]=e1
 for(let i=1;i<n-1;i++)if(!Q[i][2]&&nk[Q[i][0]]){const j=at.get(nk[Q[i][0]]).find(j=>chain[j]!==ci0&&C[chain[j]].deck&&done[chain[j]]);if(j!==undefined){tt[i]=nz[j];ff[i]=900}}
 const T0=tt.slice(),F0=ff.slice(),peak=new Float64Array(n);for(let i=0;i<n;i++){let m=T0[i];for(let a=i;a>=0&&s[i]-s[a]<45;a--)m=Math.max(m,T0[a]);for(let a=i;a<n&&s[a]-s[i]<45;a++)m=Math.max(m,T0[a]);peak[i]=m}
 for(let lam=(c.len>260?42:28)**4*5,go=0;go<5;go++,lam/=10){tt.set(T0);ff.set(F0);for(let it=0;it<10;it++){solve(s,tt,ff,lam,z);let bad=0;for(let i=1;i<n-1;i++){const d=Math.max(lo[i],zg[i]+.1)-z[i],h=z[i]-hi[i];if(d>.01){tt[i]=Math.max(tt[i],z[i])+d*1.4;ff[i]=Math.max(ff[i],40);bad++}else if(h>.01){tt[i]=Math.min(tt[i],z[i])-h;ff[i]=40;bad++}}if(!bad)break}let over=0;for(let i=0;i<n;i++)over=Math.max(over,z[i]-peak[i]);if(over<1)break;st.soft=(st.soft||0)+1}
 let zz=Array.from(z);const fix=env(zz.map((v,i)=>v<lo[i]?lo[i]:-1e9),Math.max(.06,...end.map(e=>e.inside?e.g:0)));zz=zz.map((v,i)=>Math.max(v,fix[i],zg[i]+(i&&i<n-1?.02:0)))
 fillDip(s,zz,zg,hi);for(let i=0;i<n;i++)if(!Q[i][2])nz[Q[i][0]]=zz[i]
 if(process.env.DIAG){let m=0,at=0;for(let i=0;i<n;i++)if(!Q[i][2]){const d=zz[i]-zg[i]-c.top;if(d>m){m=d;at=i}}if(m>7)(globalThis.HI??=[]).push([+m.toFixed(1),'長'+Math.round(c.len),'原高'+c.top.toFixed(1),'地'+zg[at].toFixed(1),'W0 '+W0[at].toFixed(1),'We '+We[at].toFixed(1),'t '+t[at].toFixed(1),'E '+E[at].toFixed(1),'fix '+fix[at].toFixed(1),'端',e0?.toFixed(1),e1?.toFixed(1),'地範圍',Math.min(...zg).toFixed(0),Math.max(...zg).toFixed(0),'lo',Math.max(...lo).toFixed(1),'s',Math.round(s[at]-s[0]),nx[Q[at][0]]|0,ny[Q[at][0]]|0])}
 done[ci0]=1;end.forEach((e,k)=>{if(!e.path)return;st.ext++;st.extLen+=e.path.at(-1)[1];const L=(k?Q.map((q,i)=>i).filter(i=>i>=n-e.path.length-1):Q.map((q,i)=>i).filter(i=>i<=e.path.length).reverse()).map(i=>[Q[i][0],zz[i]]);L[0]=[e.go[0],L[0][1]];L.id=ci0;L.end=k;ext.push(L)});land(c)}
{const bad=clash(),own=b=>b[4]?b[4].id:chain[b[2]],K=new Set(bad.map(own)),F=cliffs(),S=new Map;const at1=(id,x,y)=>(P1.get(id)||P1.set(id,[]).get(id)).push([x,y]),P1=new Map;for(const b of bad){S.set(own(b),Math.max(S.get(own(b))||0,b[3]*1.5));at1(own(b),b[0],b[1])}for(const c of decks){let w=0;for(let i=c.n0+1;i<c.n1;i++){const d=Math.max(0,Math.abs(nz[i]-nz[i-1])-.16*(ns[i]-ns[i-1])-.05);w+=d;if(d>.1)at1(chain[c.n0],nx[i],ny[i])}if(w>.8)S.set(chain[c.n0],(S.get(chain[c.n0])||0)+w*1.5)}for(const L of ext){let w=0;for(let i=1;i<L.length;i++)w+=Math.max(0,Math.abs(L[i][1]-L[i-1][1])-.16*Math.hypot(nx[L[i][0]]-nx[L[i-1][0]],ny[L[i][0]]-ny[L[i-1][0]])-.05);if(w>.8){S.set(L.id,(S.get(L.id)||0)+w*1.5);at1(L.id,nx[L[0][0]],ny[L[0][0]])}}for(const [i,z,,id] of F){S.set(id,(S.get(id)||0)+z-(C[chain[i]].deck?g0[i]:nz[i]));at1(id,nx[i],ny[i])}let n=0;for(const v of S.values())n+=v;const SH=id=>(S.get(id)||0)+shape(id,runs);for(const id of sc.keys())n+=shape(id,runs);say('第',round+1,'輪淨空衝突',K.size,'條，懸空端',F.length,'分',n.toFixed(0));if(process.env.DBG){for(const q of process.env.DBG.split(';')){const [X,Y]=q.split(',').map(Number);let id=-1,m=30;for(const c of decks)for(const i of [c.n0,c.n1-1]){const d=Math.hypot(nx[i]-X,ny[i]-Y);if(d<m){m=d;id=chain[i]}}if(id<0)continue;const c=C[id];console.log('DBG',round+1,id,'分',(S.get(id)||0).toFixed(1),'撞',K.has(id),runs.filter(r=>r[0]===id).map(r=>r[3]+'/'+r[4].toFixed(1)).join(' '),'z',[0,.25,.5,.75,1].map(f=>c.n0+Math.round((c.n1-1-c.n0)*f)).map(i=>nz[i].toFixed(1)+'(地'+g0[i].toFixed(1)+' 限'+(lb[i]>-1e8?'≥'+lb[i].toFixed(1):'')+(ub[i]<1e8?'≤'+ub[i].toFixed(1):'')+')').join(' '))}}
 if(n<bestN){bestN=n;best={nz:nz.slice(),ext:ext.map(L=>Object.assign(L.map(q=>q.slice()),{id:L.id,end:L.end})),lb:lb.slice(),st:JSON.parse(JSON.stringify(st))}}
 if(round===15||!n)break
 // 有問題的橋把走上面／走下面／照原始資料都試一次，各自留最好的，再處理新冒出來的
 if(PB&&step){const a=ALT[step-1];for(const id of PB){const v=SH(id),b=sc.get(id);if(v<b[0]-.5)sc.set(id,[v,a])}}
 if(!PB||step===4){if(PB&&step===4){step=5}else{PB=new Set([...S.keys()].filter(k=>!sc.has(k)));if(!PB.size)break;for(const id of PB){sc.set(id,[SH(id),alt.get(id)||0]);LOC.set(id,P1.get(id))}step=0}}else if(step===5){PB=new Set([...S.keys()].filter(k=>!sc.has(k)));if(!PB.size)break;for(const id of PB){sc.set(id,[SH(id),0]);LOC.set(id,P1.get(id))}step=0}
 force.clear();for(const [id,[,a]] of sc)force.set(id,PB.has(id)&&step<4?ALT[step]:a);if(step<4)step++}}
if(process.env.CLIFF){for(const [i,z,,id] of cliffs()){const c=C[id];console.log('崖',(z-(C[chain[i]].deck?g0[i]:nz[i])).toFixed(1),nx[i]|0,ny[i]|0,'鏈'+id,'長'+Math.round(c.len),'寬'+(c.v*2).toFixed(0),'原高'+c.top.toFixed(1),'此端原離地'+(nl[i]||0).toFixed(1),'跨軌',runs.filter(r=>r[0]===id).map(r=>[r[1]|0,r[2]|0,'判'+r[3],'軌離地'+r[4].toFixed(1)].join(',')).join(' | '))}process.exit()}
nz.set(best.nz);lb.set(best.lb);ext.length=0;ext.push(...best.ext);Object.assign(st,best.st)
function solve(s,t,f,lam,z){const n=s.length,{a,b,c,r,d}=bufs;for(let i=0;i<n;i++){a[i]=f[i];r[i]=f[i]*t[i];b[i]=c[i]=0}
 for(let i=1;i<n-1;i++){const p=1/Math.max(.5,s[i]-s[i-1]),q=1/Math.max(.5,s[i+1]-s[i]),w=2*lam*p*q/(p+q),v=-(p+q);a[i-1]+=w*p*p;a[i]+=w*v*v;a[i+1]+=w*q*q;b[i-1]+=w*p*v;b[i]+=w*v*q;c[i-1]+=w*p*q}
 for(let i=0;i<n;i++){const D=a[i],l1=b[i]/D,l2=c[i]/D;if(i+1<n){a[i+1]-=l1*b[i];b[i+1]-=l1*c[i];r[i+1]-=l1*r[i]}if(i+2<n){a[i+2]-=l2*c[i];r[i+2]-=l2*r[i]}d[i]=D;b[i]=l1;c[i]=l2}
 for(let i=n-1;i>=0;i--)z[i]=r[i]/d[i]-(i+1<n?b[i]*z[i+1]:0)-(i+2<n?c[i]*z[i+2]:0)}
// 接點對齊：匝道端點跟主線差幾公尺的，用一段緩和的位移補上
{let fixd=0;for(let pass=0;pass<2;pass++)for(const c of order)for(const e of [0,1]){const i=e?c.n1-1:c.n0;let tz=null,bv=-1;for(const j of at.get(nk[i])||[]){const q=C[chain[j]];if(q===c||!q.deck)continue;const mid=j>q.n0&&j<q.n1-1?100:0;if(mid+q.v>bv&&(mid||q.v>c.v||q.v===c.v&&chain[j]<chain[i])){bv=mid+q.v;tz=nz[j]}}
  if(tz===null)continue;const d=tz-nz[i];if(Math.abs(d)<.12||Math.abs(d)>8)continue;const L=Math.min(ns[c.n1-1]-ns[c.n0],Math.max(40,Math.abs(d)*28));let ok=1;const o=[];for(let k=c.n0;k<c.n1;k++){const s=Math.abs(ns[k]-ns[i]);if(s>=L)continue;const w=1-s/L,z=nz[k]+d*w*w*(3-2*w);if(d<0&&z<lb[k]-.4&&nz[k]>=lb[k]-.4&&s>3){ok=0;break}o.push([k,z])}
  if(ok){fixd++;for(const [k,z] of o)nz[k]=Math.max(z,g0[k]+.02)}}say('接點對齊',fixd)}
{let nb=0,up=0;for(let it=0;it<5;it++){const bad=clash(1),ids=new Set;for(const [,,i,h,L,k] of bad){if(L){const top=Math.min(L[k][1],L[k-1][1])+h+.03;L[k][1]=Math.max(L[k][1],top);L[k-1][1]=Math.max(L[k-1][1],top);ids.add(L.id);continue}const top=Math.min(nz[i],nz[i-1])+h+.03;nz[i]=Math.max(nz[i],top);nz[i-1]=Math.max(nz[i-1],top);ids.add(chain[i])}
  for(const c of order)for(const i of [c.n0,c.n1-1])for(const j of at.get(nk[i])||[]){const q=C[chain[j]];if(q===c||!q.deck)continue;const d=nz[i]-nz[j];if(Math.abs(d)<.3||Math.abs(d)>8||Math.max(nz[i]-g0[i],nz[j]-g0[j])<2)continue;const [lo,hi]=d<0?[i,j]:[j,i];nz[lo]=nz[hi];const p=C[chain[lo]];for(let k=lo-1;k>=p.n0&&nz[k]<nz[k+1]-.1*(ns[k+1]-ns[k]);k--)nz[k]=nz[k+1]-.1*(ns[k+1]-ns[k]);for(let k=lo+1;k<p.n1&&nz[k]<nz[k-1]-.1*(ns[k]-ns[k-1]);k++)nz[k]=nz[k-1]-.1*(ns[k]-ns[k-1]);ids.add(chain[lo]);up++}
  if(!ids.size)break;for(const id of ids){nb++;land(C[id])}}
 say('接點往上補齊',up)
 say('併入過軌抬高',nb,'剩',clash().length)}
say('橋鏈',decks.length,JSON.stringify(st));if(globalThis.HI){HI.sort((a,b)=>b[0]-a[0]);console.log('過高鏈',HI.length);for(let i=0;i<HI.length;i+=Math.ceil(HI.length/24))console.log(HI[i].join(' '))}
if(process.env.AT){for(const at0 of process.env.AT.split(";")){console.log("@",at0);const [X,Y,r]=at0.split(",").map(Number),ids=new Set;for(let i=0;i<nx.length;i++)if(Math.hypot(nx[i]-X,ny[i]-Y)<r)ids.add(chain[i]);for(const id of ids){const c=C[id];if(c.v<+(process.env.MV||3))continue;const o=[];for(let i=c.n0;i<c.n1;i++)if(Math.hypot(nx[i]-X,ny[i]-Y)<r)o.push((nx[i]|0)%10000+','+(ny[i]|0)%10000+'='+nz[i].toFixed(1)+'/'+(g0[i]||0).toFixed(1)+(i===c.n0||i===c.n1-1?'端':''));console.log('鏈'+id,c.deck?'橋':'平','寬'+c.v*2,'長'+Math.round(c.len),'走法',force.get(id),o.join(' '));for(const L of ext)if(L.id===id||L.some(([i])=>chain[i]===id))console.log('   引道 屬'+L.id+'端'+L.end+': '+L.map(([i,z])=>(nx[i]|0)%10000+','+(ny[i]|0)%10000+'='+z.toFixed(1)).join(' '))}}process.exit()}
// ---------- 4 寫回 ----------
for(const [q,z] of DIG){ZN[q]=z;chg[q]=1}say('先挖好軌道旁',DIG.length,'點')
const q2=x=>Math.round(x*100)/100,// 程式每 10 m 取一點，中間能用直線代表的點就不寫，省圖磚與手機記憶體
thin=L=>{const o=[L[0]];let a=0;for(let i=1;i<L.length-1;i++){const [x0,y0,z0]=L[a],[x1,y1,z1]=L[i+1],dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy);let ok=l<=9.9&&l>.01;for(let k=a+1;ok&&k<=i;k++){const [x,y,z]=L[k],t=((x-x0)*dx+(y-y0)*dy)/(l*l);if(Math.abs((x-x0)*dy-(y-y0)*dx)/l>.08||Math.abs(z-z0-(z1-z0)*t)>.03)ok=0}if(!ok){o.push(L[i]);a=i}}if(L.length>1)o.push(L.at(-1));return o},rec=(t,v,L0)=>{// 洞口旁留給程式挖的地，台鐵的橋會跟著下沉，先把下沉量加回去（貼近軌道會被抬的列不用）
 let sk=0;for(const [x,y] of L0)sk=Math.max(sk,bz(SK,x,y)||0);if(sk>.2&&!pressed(L0,v)&&L0.every(([x,y])=>!(bz(SK,x,y)>.2)||R.near(x,y,64)?.id?.startsWith('tra-')))L0=L0.map(([x,y,z])=>[x,y,z+(bz(SK,x,y)||0)]);{const o=[L0[0]],g=(x,y)=>bz(ZN,x,y);for(let i=1;i<L0.length;i++){const a=L0[i-1],b=L0[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.min(4,Math.ceil(l/2.6));let bend=0;for(let k=1;k<n;k++){const u=k/n;bend=Math.max(bend,Math.abs(g(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u)-g(a[0],a[1])*(1-u)-g(b[0],b[1])*u))}if(bend>.3)for(let k=1;k<n;k++)o.push([0,1,2].map(q=>a[q]+(b[q]-a[q])*k/n));o.push(b)}L0=o}const L=L0.some(([x,y])=>R.near(x,y,v+14))?L0:thin(L0), // 軌道旁不合併：線段變長會多觸發過軌抬高
 k=[-Math.round(v*20)];let m=0;for(const [x,y,z] of L){const X=q2(x*4-t.i*5120),Y=q2(y*4-t.j*5120),g=bz(ZN,t.E+X/4,t.N+Y/4),h=Math.max(0,q2((z-(g===g?g:0))*10));m=Math.max(m,h);k.push(X,Y,h)}
 if(m<12)k.push(k.at(-3),k.at(-2),12);return k} // 末點重複一次只為標示成橋，零長度不會畫出來
const pressed=(L,v)=>{for(let i=1;i<L.length;i++){const [x0,y0]=L[i-1],[x1,y1]=L[i],l=Math.hypot(x1-x0,y1-y0),m=Math.max(1,Math.ceil(l/2));for(let k=0;k<=m;k++)if(tracks(x0+(x1-x0)*k/m,y0+(y1-y0)*k/m,v+2).some(q=>q[4]))return 1}return 0}
// 一列橋裡只要有一處壓到軌道，場景包就把整列靠近軌道的點都抬高：壓軌的那段單獨切成一列，其他段不受影響。高鐵捷運不看有沒有壓到，平行段改成 2.5 m 一點就在抬高範圍外
const split=(L,v)=>{const n=L.length,on=new Uint8Array(n),bad=new Uint8Array(n);let cut=0,dense=0;for(let i=1;i<n;i++){const [x0,y0,z0]=L[i-1],[x1,y1,z1]=L[i],l=Math.hypot(x1-x0,y1-y0);if(l<.05)continue;const A=tracks((x0+x1)/2,(y0+y1)/2,7.5+v+l/2);if(!A.length)continue;if(A.some(q=>q[4])){let m=1e9;for(let k=0;k<=l;k+=2)for(const q of tracks(x0+(x1-x0)*k/l,y0+(y1-y0)*k/l,v+3))if(q[4])m=Math.min(m,q[3]);if(m<=v+2.05)on[i]=1}
   for(const q of A)if(Math.max(z0,z1)+.22>=q[1]-1.5&&Math.min(z0,z1)+.22<q[0]+(q[2]?8.4:7.55)){if(q[4]&&!on[i])cut=1;if(!q[4]&&q[3]>v+8.3)dense=bad[i]=1}}
 if(!cut&&!dense)return [L];for(const d of [1,-1])for(let i=d>0?2:n-2;i>0&&i<n;i+=d)if(!on[i]&&on[i-d]&&Math.max(bz(SK,L[i][0],L[i][1])||0,bz(SK,L[i-1][0],L[i-1][1])||0)>.2&&calm(...L[i-1],...L[i],v))on[i]=1
 let any=0;for(let i=1;i<n;i++)any+=on[i]
 const out=[];let c=[L[0]];for(let i=1;i<n;i++){if(cut&&any&&i>1&&on[i]!==on[i-1]){out.push(c);c=[L[i-1]]}if(bad[i]){const l=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]),m=Math.ceil(l/2.5);for(let k=1;k<m;k++)c.push([0,1,2].map(q=>L[i-1][q]+(L[i][q]-L[i-1][q])*k/m))}c.push(L[i])}
 out.push(c);SPN+=out.length-1;return out.filter(c=>c.length>1)};let SPN=0
const roads=new Map;for(const t of M.values())roads.set(t,t.d[3].slice())
// 對岸沒有路可接的斷頭：往回 150 m 內橋面就貼地的，拿掉懸在半空的尾段
const DEL=new Uint8Array(N);{let n=0,l=0;const at0=[];for(const [i,z,,id] of cliffs()){const c=C[id];if(!c.deck||i!==c.n0&&i!==c.n1-1||z-g0[i]<3)continue;const d=i===c.n0?1:-1,W=[];let j=i,ok=0;while(j>=c.n0&&j<c.n1&&Math.abs(ns[j]-ns[i])<=150){if(nz[j]-g0[j]<1.2){ok=1;break}if(j!==i&&(at.get(nk[j])||[]).some(q=>chain[q]!==id&&C[chain[q]].deck))break;W.push(j);j+=d}if(!ok&&j>=c.n0&&j<c.n1)continue;n++;for(const q of W)DEL[q]=1;const w=Math.abs(ns[i]-ns[W.at(-1)]);l+=w;at0.push([nx[i]|0,ny[i]|0,Math.round(z-g0[i])+'m高',Math.round(w)+'m長','寬'+c.v*2].join(','))}say('拿掉半空尾段',n,l.toFixed(0)+'m',at0.join(' '))}
P.forEach(r=>{if(!r.deck)return;let L=[];const G=[L];for(let i=r.n0;i<=r.n1;i++)if(DEL[i]){if(L.length)G.push(L=[])}else L.push([nx[i],ny[i],nz[i]]);const K=G.filter(L=>L.length>1).flatMap(L=>split(L,r.v)).map(L=>rec(r.t,r.v,r.rev?L.reverse():L));roads.get(r.t)[r.n]=K[0]||null;for(const k of K.slice(1))roads.get(r.t).push(k)})
// 引道：平路前段改成橋列，剩下的留平路
{const byNode=new Map;for(const L of ext)for(const ch of new Set(L.slice(1).map(q=>chain[q[0]]))){const c=C[ch];for(const pi of c.polys){const r=P[pi],I=L.filter(([i])=>i>=r.n0&&i<=r.n1);if(I.length<2)continue;(byNode.get(pi)||byNode.set(pi,[]).get(pi)).push(I)}}
 let add=0,ov=0;globalThis.RNG=new Map;for(const [pi,Ls0] of byNode){const r=P[pi],E=r.E;let a=r.n0,b=r.n1;
  // 兩側引道在同一段路上重疊：取高者併成一條
  let Ls=Ls0;if(Ls.length>1){const m=new Map;let hit2=0;for(const I of Ls)for(const [i,z] of I){if(m.has(i))hit2++;m.set(i,Math.max(m.get(i)??-1e9,z))}if(hit2>1){ov++;const K=[...m].sort((x,y)=>x[0]-y[0]);if(K.length===K.at(-1)[0]-K[0][0]+1)Ls=[K]}}
  // 兩側引道面對面、中間剩一小段而橋頭還懸著：直接接成一座
  if(Ls.length===2){const [A,D]=Ls.map(I=>[...I].sort((x,y)=>x[0]-y[0])).sort((x,y)=>x[0][0]-y[0][0]),a1=A.at(-1),d0=D[0],g=ns[d0[0]]-ns[a1[0]];if(d0[0]>a1[0]&&g<=45&&Math.max(a1[1]-nz[a1[0]],d0[1]-nz[d0[0]])>1.5){const F=[];for(let i=a1[0]+1;i<d0[0];i++)F.push([i,Math.max(nz[i]+.02,a1[1]+(d0[1]-a1[1])*(ns[i]-ns[a1[0]])/g)]);Ls=[[...A,...F,...D]];globalThis.JN=(globalThis.JN||0)+1}}
const cover=[];for(const I of Ls){const lo=Math.min(...I.map(q=>q[0])),hi=Math.max(...I.map(q=>q[0]));cover.push([lo,hi]);for(const L of split(I.map(([i,z])=>[nx[i],ny[i],z]),r.v))roads.get(r.t).push(rec(r.t,r.v,L));add++;}
  cover.sort((x,y)=>x[0]-y[0]);const rest=[];for(const [lo,hi] of cover){if(lo>a)rest.push([a,lo]);a=Math.max(a,hi)}if(b>a)rest.push([a,b]);RNG.set(pi,rest);roads.get(r.t)[r.n]=null
  rest.forEach(([a,b],n)=>{const k=[Math.sign(r.t.d[3][r.n][0])*Math.round(r.v*20)];for(let i=a;i<=b;i++){if(i>a&&i<b&&!nk[i])continue;k.push(q2(nx[i]*4-r.t.i*5120),q2(ny[i]*4-r.t.j*5120));if(E===3)k.push(0)}if(n)roads.get(r.t).push(k);else roads.get(r.t)[r.n]=k})}
 say('壓軌段另切',SPN,'列');say('引道延伸列',add,'重疊',ov,'面對面接起',globalThis.JN||0)}
// 軌道旁街廓貼圖沒畫到的路：程式在貼圖範圍內不畫平面路，改寫成貼地的橋列才看得見。平交處留缺口給對向道路
{const need=new Uint8Array(N),info=[];P.forEach((r,pi)=>{if(!r.deck&&r.v>=1.4)for(const [a,b] of RNG.get(pi)||[[r.n0,r.n1]])fill(r,pi,a,b)});function fill(r,pi,a,b){if(b-a<1)return;const F=[];let any=0
  for(let i=a+1;i<=b;i++){const x=(nx[i]+nx[i-1])/2,y=(ny[i]+ny[i-1])/2,l=Math.hypot(nx[i]-nx[i-1],ny[i]-ny[i-1])||1,g=ghost(x,y);let f=0,dn=DN[i]||DN[i-1]
   if((g>.6&&r.v>=2.4||dn)&&R.near(x,y,146,true)){const h=hit(x,y,(nx[i]-nx[i-1])/l,(ny[i]-ny[i-1])/l);if(!h||h.w[0]!=='T'&&h.w[0]!=='P'){f=1;const z=Math.max(nz[i],nz[i-1])+.45;for(const [hi,lo,ug] of tracks(x,y,8.5+r.v+l/2))if(z>lo-1.6&&z<hi+(ug?8.6:7.8)){f=2;break}}}
   if(f===1&&Math.max(bz(SK,nx[i],ny[i]),bz(SK,nx[i-1],ny[i-1]))>.8)f=2 // 洞口旁執行時還會再挖，補畫的路會斷成一截一截
   if(f===1&&Math.abs(nz[i]-nz[i-1])>.15*l+.05)f=2 // 程式畫橋列時坡度上限 14%，比這陡的補畫段低處會離地
   F.push(f);any+=f===1}
  if(!any)return;for(let i=0;i<F.length;){let j=i;while(j<F.length&&(F[j]===1)===(F[i]===1))j++;let l=0;for(let q=i;q<j;q++)l+=ns[a+1+q]-ns[a+q];if(F[i]!==1&&i&&j<F.length&&l<=20&&!F.slice(i,j).includes(2))F.fill(1,i,j);i=j}
  for(let i=0;i<F.length;){let j=i;while(j<F.length&&(F[j]===1)===(F[i]===1))j++;if(F[i]===1){let l=ns[a+j]-ns[a+i];if(l>=16||(i===0&&a===r.n0)||(j===F.length&&b===r.n1))for(let q=i;q<j;q++)need[a+1+q]=1}i=j}
  info.push([pi,a,b])}
 const HG=new Map;for(const [pi,a,b] of info)for(let i=a+1;i<=b;i++)if(need[i])for(const k of new Set([cell(nx[i-1],ny[i-1]),cell(nx[i],ny[i])]))(HG.get(k)||HG.set(k,[]).get(k)).push(i)
 const gaps=new Map;for(const c of C){if(c.deck)continue;for(let j=c.n0+1;j<c.n1;j++){const seen=new Set;for(const k of new Set([cell(nx[j-1],ny[j-1]),cell(nx[j],ny[j])]))for(const i of HG.get(k)||[]){if(seen.has(i)||chain[i]===chain[j])continue;seen.add(i)
   const ax=nx[i-1],ay=ny[i-1],bx=nx[i]-ax,by=ny[i]-ay,px=nx[j-1],py=ny[j-1],qx=nx[j]-px,qy=ny[j]-py,D=bx*qy-by*qx,sn=Math.abs(D)/(Math.hypot(bx,by)*Math.hypot(qx,qy)||1);if(sn<.2)continue
   const t=((px-ax)*qy-(py-ay)*qx)/D,u=((px-ax)*by-(py-ay)*bx)/D;if(t<-.001||t>1.001||u<-.001||u>1.001)continue
   const m=C[chain[i]],s=ns[j-1]+(ns[j]-ns[j-1])*u;if(need[j]&&(c.v<m.v||c.v===m.v&&chain[j]<chain[i]))continue
   const end=Math.min(s-ns[c.n0],ns[c.n1-1]-s)<1,si=ns[i-1]+(ns[i]-ns[i-1])*t,mine=Math.min(si-ns[m.n0],ns[m.n1-1]-si)<1;if(end&&!mine)continue
   (gaps.get(chain[i])||gaps.set(chain[i],[]).get(chain[i])).push([si,(c.v+.5)/sn])}}}
 let km=0,cnt=0;for(const [pi,a,b] of info){const r=P[pi],ch=chain[a+1],G=gaps.get(ch)||[];let L=[];const flush=()=>{if(L.length>1&&Math.hypot(L[0][0]-L.at(-1)[0],L[0][1]-L.at(-1)[1])>3){roads.get(r.t).push(rec(r.t,r.v,L));cnt++;for(let q=1;q<L.length;q++)km+=Math.hypot(L[q][0]-L[q-1][0],L[q][1]-L[q-1][1])}L=[]}
  for(let i=a+1;i<=b;i++){if(!need[i]){flush();continue}const s0=ns[i-1],s1=ns[i],at2=s=>{const f=(s-s0)/(s1-s0||1);return [nx[i-1]+(nx[i]-nx[i-1])*f,ny[i-1]+(ny[i]-ny[i-1])*f,nz[i-1]+(nz[i]-nz[i-1])*f+.15]}
   let S=[[s0,s1]];for(const [s,w] of G)S=S.flatMap(([p,q])=>s+w<=p||s-w>=q?[[p,q]]:[[p,s-w],[s+w,q]].filter(([x,y])=>y>x+.01))
   if(!S.length){flush();continue}for(const [p,q] of S){if(!L.length||p>s0+.01){if(p>s0+.01)flush();L.length||L.push(at2(p))}L.push(at2(q));if(q<s1-.01)flush()}}
  flush()}
 say('補畫貼圖漏掉的路',(km/1e3).toFixed(1)+'km',cnt,'列，平交缺口',[...gaps.values()].reduce((a,b)=>a+b.length,0))}
// 鄰格貼邊的道路（只供種樹避讓）
const side=new Map;for(const t of M.values())side.set(t,[]);for(const t of M.values())for(const k of roads.get(t)){if(!k)continue;const E=k[0]<0?3:2,m=(Math.abs(k[0])*.05+9)*4;for(let q=1;q+E<k.length;q+=E){const x0=Math.min(k[q],k[q+E]),x1=Math.max(k[q],k[q+E]),y0=Math.min(k[q+1],k[q+E+1]),y1=Math.max(k[q+1],k[q+E+1])
 for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){if(!a&&!b)continue;if(a<0&&x0>m||a>0&&x1<5120-m||b<0&&y0>m||b>0&&y1<5120-m)continue;const o=M.get('E'+(t.i+a)+'_N'+(t.j+b));if(!o)continue;const f=z=>Math.round(z);side.get(o).push(E===3?[k[0],f(k[q]-a*5120),f(k[q+1]-b*5120),f(k[q+2]),f(k[q+E]-a*5120),f(k[q+E+1]-b*5120),f(k[q+E+2])]:[k[0],f(k[q]-a*5120),f(k[q+1]-b*5120),f(k[q+E]-a*5120),f(k[q+E+1]-b*5120)])}}}
let b0=0,b1=0;for(const t of M.values()){const H=t.d[0].slice(),L=t.d[1].slice();for(let j=0;j<65;j++)for(let i=0;i<65;i++){const k=vid(t.i*64+i,t.j*64+j);if(chg[k]){H[i+j*65]=Math.round(ZN[k]*100)/10;L[i+j*65]=LU[k]}}
 const d=[H,L,t.d[2],roads.get(t).filter(k=>k&&k.length>4),t.d[4],side.get(t)],z=zlib.gzipSync(JSON.stringify(d),{level:9});b1+=z.length;fs.writeFileSync(OUT+'/'+t.id+'.bin',z)}
say('寫出',M.size,'張',(b1/1e6).toFixed(1)+'MB')
