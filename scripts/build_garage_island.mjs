#!/usr/bin/env node
// 車庫「微縮島」的資料：把整座台灣本島縮成一座場景用的地形格、海岸距離格與環島鐵路的路徑。
// 產出 rail-3d/garage-scenes/taiwan-island-data.js（場景模組 taiwan-island.js 同步 import，網頁與 App 的烘焙讀同一份）。
//
// 來源（都在這個 repo，產品裡已有署名，見 data-sources/）：
//   高程：rail-3d/terrain/*.bin（內政部 20 公尺網格數值地形模型，經 Mapterhorn 封裝；政府資料開放授權條款第 1 版）
//   海岸：data/taiwan_land.json（內政部 直轄市、縣市界線；政府資料開放授權條款第 1 版）
//   鐵路：data/tra.json 的線形與車站座標（© OpenStreetMap 貢獻者，ODbL；局部 TDX）
//
// 用法：node scripts/build_garage_island.mjs            產生資料檔
//       node scripts/build_garage_island.mjs --check    重算後跟已提交的檔逐字比對
//       node scripts/build_garage_island.mjs --debug <資料夾>   另存疊圖用的 JSON（真實海岸、真實鐵路、縮小後的路徑）
import {closeSync,mkdirSync,openSync,readFileSync,readSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import sharp from 'sharp';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const OUT=path.join(ROOT,'rail-3d/garage-scenes/taiwan-island-data.js');
const args=process.argv.slice(2),CHECK=args.includes('--check'),DEBUG=args.includes('--debug')?args[args.indexOf('--debug')+1]:null;

// ── 參數 ──────────────────────────────────────────────────────────────
const KM=3.2;               // 一個場景單位＝幾公里（車寬固定 1.25 單位，環線最小半徑 7.5 單位＝24 公里）
const LON0=120.97,LAT0=23.654;  // 投影中心：本島南北置中；東西留給綠島，本島偏西一點
const ROT=15*Math.PI/180;   // 本島長軸偏東北 15°：轉正，讓長軸順著場景的 +y，底座才不會留一大片空海
const STEP=.5;              // 地形格距（單位）＝1.6 公里
const HALF_X=30,HALF_Y=63.5;    // 資料範圍（單位）：本島、綠島、小琉球、龜山島外加一圈海（蘭嶼、澎湖在範圍外）
const R_MIN=7.5;            // 環線最小曲率半徑（單位），同十分老街的環線
const DS=.25;               // 路徑點距（單位）
const COAST_MARGIN=.55;     // 路徑離海岸至少這麼遠（單位），道床才不會懸在海上
const ZOOM=8;               // 高程圖磚層級：一格約 280 公尺，格距 1.6 公里內取 5×5 點平均

// 環島的順序（逆行：台北沿西部幹線南下、南迴、花東、北迴、宜蘭線回台北）。[線 id, 起站, 迄站]，照 data/tra.json 的線形切。
const RING=[['縱貫線北段','八堵','竹南'],['山線','竹南','彰化'],['縱貫線南段','彰化','高雄'],['屏東線','高雄','枋寮'],['南迴線','枋寮','臺東'],['臺東線','臺東','花蓮'],['北迴線','花蓮','蘇澳新'],['宜蘭線','蘇澳新','八堵']];
// 路徑的 s＝0 放在這一站（列車從這裡出發，第一個經過的是台北）。
const START='南港';
// 路徑要優先貼近的城市（站名照 data/tra.json）與權重：四處聖誕地標所在的台北、板橋、高雄、潮州（萬金聖母聖殿在它東邊）最重。
const CITIES=[['臺北',6],['板橋',6],['高雄',5],['潮州',3],['屏東',2],['臺中',3],['臺南',3],['新竹',2],['嘉義',2],['花蓮',3],['臺東',3],['宜蘭',2],['桃園',1.5],['彰化',1],['苗栗',1]];

// ── 投影 ──────────────────────────────────────────────────────────────
const KX=111.32*Math.cos(LAT0*Math.PI/180),KY=110.57,C=Math.cos(ROT),S=Math.sin(ROT);
const project=(lon,lat)=>{const e=(lon-LON0)*KX/KM,n=(lat-LAT0)*KY/KM;return [e*C-n*S,e*S+n*C];};
const unproject=(x,y)=>{const e=x*C+y*S,n=-x*S+y*C;return [LON0+e*KM/KX,LAT0+n*KM/KY];};

// ── 高程圖磚（PMTiles 分片當成一個連續的檔讀）──────────────────────────
const TDIR=path.join(ROOT,'rail-3d/terrain'),man=JSON.parse(readFileSync(path.join(TDIR,'manifest.json'),'utf8'));
const ctx={console,TextDecoder,DecompressionStream:globalThis.DecompressionStream,Response,fetch,AbortController,URL,setTimeout};vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(ROOT,'rail-3d/vendor/pmtiles.js'),'utf8')+';globalThis.pmtiles=pmtiles;',ctx);
const pm=new ctx.pmtiles.PMTiles({getKey:()=>'taiwan-terrain',async getBytes(offset,length){
 const out=Buffer.alloc(length);let done=0;
 while(done<length){const at=offset+done,i=Math.floor(at/man.chunkSize),fd=openSync(path.join(TDIR,man.chunks[i].file),'r');
  const n=readSync(fd,out,done,Math.min(length-done,man.chunkSize-at%man.chunkSize),at%man.chunkSize);closeSync(fd);if(!n)break;done+=n;}
 return {data:out.buffer.slice(out.byteOffset,out.byteOffset+done)};}});
const tiles=new Map();
async function tile(tx,ty){const key=tx+'/'+ty;if(!tiles.has(key)){const t=await pm.getZxy(ZOOM,tx,ty);
  tiles.set(key,t?await sharp(Buffer.from(t.data)).raw().toBuffer({resolveWithObject:true}):null);}return tiles.get(key);}
async function elevation(lon,lat){const n=2**ZOOM,fx=(lon+180)/360*n,r=lat*Math.PI/180,fy=(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n,tx=Math.floor(fx),ty=Math.floor(fy),t=await tile(tx,ty);
 if(!t)return 0;const {data,info}=t,px=Math.min(info.width-1,Math.floor((fx-tx)*info.width)),py=Math.min(info.height-1,Math.floor((fy-ty)*info.height)),k=(py*info.width+px)*info.channels;
 return data[k]*256+data[k+1]+data[k+2]/256-32768;}

// ── 海岸（多邊形 → 場景座標）與「到海岸的帶號距離」（陸地為正）────────────
const land=JSON.parse(readFileSync(path.join(ROOT,'data/taiwan_land.json'),'utf8'));
const polys=land.geometry.coordinates.map(rings=>rings.map(ring=>ring.map(([lon,lat])=>project(lon,lat))))
 .filter(rings=>rings[0].every(([x,y])=>Math.abs(x)<HALF_X-1&&Math.abs(y)<HALF_Y-1));   // 整塊都在範圍裡的才留，不然會被格邊切一刀
const segs=[];for(const rings of polys)for(const ring of rings)for(let i=0;i+1<ring.length;i++)segs.push([ring[i][0],ring[i][1],ring[i+1][0],ring[i+1][1]]);
// 線段丟進 2 單位的格子，查最近距離時只看附近的格子。
const CELL=2,bins=new Map();
segs.forEach((s,i)=>{const x0=Math.floor(Math.min(s[0],s[2])/CELL),x1=Math.floor(Math.max(s[0],s[2])/CELL),y0=Math.floor(Math.min(s[1],s[3])/CELL),y1=Math.floor(Math.max(s[1],s[3])/CELL);
 for(let a=x0;a<=x1;a++)for(let b=y0;b<=y1;b++){const k=a+','+b;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i);}});
const segDist=(x,y,[ax,ay,bx,by])=>{const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L)):0;return Math.hypot(x-ax-dx*t,y-ay-dy*t);};
function coastDistance(x,y,reach=6){let best=reach;const cx=Math.floor(x/CELL),cy=Math.floor(y/CELL),r=Math.ceil(reach/CELL);
 for(let a=cx-r;a<=cx+r;a++)for(let b=cy-r;b<=cy+r;b++){const l=bins.get(a+','+b);if(l)for(const i of l){const d=segDist(x,y,segs[i]);if(d<best)best=d;}}
 return best;}
function inside(x,y){let on=false;for(const rings of polys){let c=false;for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;}if(c){on=true;break;}}return on;}
const signed=(x,y,reach)=>{const d=coastDistance(x,y,reach);return inside(x,y)?d:-d;};

// ── 地形格 ────────────────────────────────────────────────────────────
const NX=Math.round(HALF_X*2/STEP)+1,NY=Math.round(HALF_Y*2/STEP)+1;
const H=new Float32Array(NX*NY),D=new Float32Array(NX*NY);
for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){
 const x=-HALF_X+i*STEP,y=-HALF_Y+j*STEP,k=j*NX+i;
 D[k]=signed(x,y,3.2);
 if(D[k]>-STEP){let sum=0,n=0;for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const [lon,lat]=unproject(x+a*STEP/5,y+b*STEP/5);sum+=await elevation(lon,lat);n++;}H[k]=Math.max(0,sum/n);}
}
// 高度 8 位元：開根號再量化（低地解析度高、高山粗一點，3952 公尺誤差約 ±16 公尺）。距離 8 位元：±3.175 單位、每格 .025。
const H_MAX=4000,hq=new Uint8Array(NX*NY),dq=new Int8Array(NX*NY);
for(let k=0;k<H.length;k++){hq[k]=Math.round(Math.sqrt(Math.min(H[k],H_MAX)/H_MAX)*255);dq[k]=Math.max(-127,Math.min(127,Math.round(D[k]/.025)));}
const heightAt=(x,y)=>{const fx=(x+HALF_X)/STEP,fy=(y+HALF_Y)/STEP,i=Math.max(0,Math.min(NX-2,Math.floor(fx))),j=Math.max(0,Math.min(NY-2,Math.floor(fy))),u=fx-i,v=fy-j,k=j*NX+i;
 return (H[k]*(1-u)+H[k+1]*u)*(1-v)+(H[k+NX]*(1-u)+H[k+NX+1]*u)*v;};

// ── 環島鐵路：照真實線形接成一圈，再放寬成列車轉得過去的弧 ────────────────
const tra=JSON.parse(readFileSync(path.join(ROOT,'data/tra.json'),'utf8')),lineOf=id=>tra.lines.find(l=>l.id===id);
const nearestIndex=(shape,st)=>{let best=0,bd=Infinity;shape.forEach(([lat,lon],i)=>{const d=(lat-st.lat)**2+(lon-st.lon)**2;if(d<bd){bd=d;best=i;}});return best;};
const real=[],stations=[];
for(const [id,from,to] of RING){const l=lineOf(id),a=l.stations.find(s=>s.name===from),b=l.stations.find(s=>s.name===to);if(!a||!b)throw Error(`${id}：找不到 ${from} 或 ${to}`);
 const i0=nearestIndex(l.shape,a),i1=nearestIndex(l.shape,b),part=i0<=i1?l.shape.slice(i0,i1+1):l.shape.slice(i1,i0+1).reverse();
 for(const [lat,lon] of part)real.push(project(lon,lat));
 const d0=Math.min(a.d,b.d),d1=Math.max(a.d,b.d);for(const s of l.stations)if(s.d>=d0-1e-6&&s.d<=d1+1e-6&&!stations.some(t=>t.name===s.name))stations.push({name:s.name,lon:s.lon,lat:s.lat,xy:project(s.lon,s.lat)});}
// 接縫的重複點拿掉；首尾接成環。
const ring=real.filter((p,i)=>!i||Math.hypot(p[0]-real[i-1][0],p[1]-real[i-1][1])>1e-4);
const lengthOf=pts=>{let L=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];L+=Math.hypot(b[0]-a[0],b[1]-a[1]);}return L;};
function resample(pts,ds){const L=lengthOf(pts),n=Math.round(L/ds),step=L/n,out=[];let i=0,acc=0,a=pts[0],b=pts[1],seg=Math.hypot(b[0]-a[0],b[1]-a[1]);
 for(let k=0;k<n;k++){const target=k*step;while(acc+seg<target){acc+=seg;i++;a=pts[i%pts.length];b=pts[(i+1)%pts.length];seg=Math.hypot(b[0]-a[0],b[1]-a[1]);}
  const t=seg?(target-acc)/seg:0;out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}return out;}
// 三點外接圓半徑（跨 span 個點量，點距 DS）。
const radiusAt=(pts,i,span)=>{const n=pts.length,a=pts[(i-span+n)%n],b=pts[i],c=pts[(i+span)%n],ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]),ca=Math.hypot(a[0]-c[0],a[1]-c[1]),
 area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;return area<1e-12?Infinity:ab*bc*ca/(4*area);};
let pts=resample(ring,DS);
// 到海岸的距離：放寬時查地形格內插（每一輪都重算多邊形太慢），量測時才用精確值。
const coastAt=(x,y)=>{const fx=(x+HALF_X)/STEP,fy=(y+HALF_Y)/STEP,i=Math.max(0,Math.min(NX-2,Math.floor(fx))),j=Math.max(0,Math.min(NY-2,Math.floor(fy))),u=fx-i,v=fy-j,k=j*NX+i;
 return (D[k]*(1-u)+D[k+1]*u)*(1-v)+(D[k+NX]*(1-u)+D[k+NX+1]*u)*v;};
const relax=(list,w)=>{const n=list.length;return list.map((p,i)=>{const a=list[(i-1+n)%n],b=list[(i+1)%n];return [p[0]+((a[0]+b[0])/2-p[0])*w,p[1]+((a[1]+b[1])/2-p[1])*w];});};
// 先把真實線形的小彎（幾百公尺的曲線，縮小後比車身還短）整條抹平：20 輪約等於 .8 單位的高斯。這條是要貼近的目標。
for(let k=0;k<20;k++)pts=relax(pts,.5);
const goal=resample(pts,1),SPAN=Math.round(1/DS);
// 路徑＝封閉的三次 B 樣條（K 個控制點）：本身就平滑，不會有折角。調控制點讓它貼近目標線，
// 同時每一點的曲率半徑 ≥ R_MIN、離海岸 ≥ COAST_MARGIN（兩個都當成很重的罰分，最後再驗一次硬條件）。
// 半徑 30 公里的弧轉不進東北角與恆春半島，一定得抄近路；抄哪裡由 CITIES 的權重決定：要點燈的城市優先貼著走。
const K=56,ctrl=resample(pts,lengthOf(pts)/K).slice(0,K);
const cities=CITIES.map(([name,w])=>{const st=stations.find(s=>s.name===name);if(!st)throw Error('CITIES：沒有這一站 '+name);return [st.xy[0],st.xy[1],w];}),cityW=cities.reduce((n,c)=>n+c[2],0);
function spline(c,per){const n=c.length,out=new Float64Array(n*per*3);   // 每點 x、y、曲率
 for(let i=0;i<n;i++){const p0=c[i],p1=c[(i+1)%n],p2=c[(i+2)%n],p3=c[(i+3)%n];
  for(let k=0;k<per;k++){const t=k/per,t2=t*t,t3=t2*t,b0=(1-3*t+3*t2-t3)/6,b1=(4-6*t2+3*t3)/6,b2=(1+3*t+3*t2-3*t3)/6,b3=t3/6,
   d0=(-1+2*t-t2)/2,d1=(-4*t+3*t2)/2,d2=(1+2*t-3*t2)/2,d3=t2/2,e0=1-t,e1=3*t-2,e2=1-3*t,e3=t,
   x=b0*p0[0]+b1*p1[0]+b2*p2[0]+b3*p3[0],y=b0*p0[1]+b1*p1[1]+b2*p2[1]+b3*p3[1],
   vx=d0*p0[0]+d1*p1[0]+d2*p2[0]+d3*p3[0],vy=d0*p0[1]+d1*p1[1]+d2*p2[1]+d3*p3[1],ax=e0*p0[0]+e1*p1[0]+e2*p2[0]+e3*p3[0],ay=e0*p0[1]+e1*p1[1]+e2*p2[1]+e3*p3[1],
   o=(i*per+k)*3;out[o]=x;out[o+1]=y;out[o+2]=Math.abs(vx*ay-vy*ax)/Math.pow(vx*vx+vy*vy,1.5);}}
 return out;}
function cost(c,hard){const q=spline(c,6),m=q.length/3,kMax=1/(R_MIN*1.05);let dev=0,bend=0,wet=0,far=0,city=0;
 const near=(gx,gy)=>{let bd=Infinity;for(let i=0;i<m;i++){const dx=q[i*3]-gx,dy=q[i*3+1]-gy,d=dx*dx+dy*dy;if(d<bd)bd=d;}return bd;};
 for(const g of goal)dev+=near(g[0],g[1]);
 for(const [x,y,w] of cities)city+=w*near(x,y);
 for(let i=0;i<m;i++){const x=q[i*3],y=q[i*3+1],over=q[i*3+2]-kMax;if(over>0)bend+=over*over;const d=COAST_MARGIN+.05-coastAt(x,y);if(d>0)wet+=d*d;
  let bd=Infinity;for(const g of goal){const dx=x-g[0],dy=y-g[1],dd=dx*dx+dy*dy;if(dd<bd)bd=dd;}far+=bd;}
 return dev/goal.length+.3*far/m+3*city/cityW+hard*(4000*bend+300*wet);}
let rounds=0;
for(const [hard,step0,sweeps] of [[1,.6,80],[10,.2,80],[400,.06,80]]){
 let best=cost(ctrl,hard),step=step0;
 for(let sweep=0;sweep<sweeps;sweep++){let gained=0;
  for(let i=0;i<K;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]]){
   const keep=ctrl[i];ctrl[i]=[keep[0]+dx*step,keep[1]+dy*step];const c=cost(ctrl,hard);rounds++;
   if(c<best-1e-9){gained+=best-c;best=c;}else ctrl[i]=keep;}
  if(gained<best*1e-4)step*=.6;if(step<.004)break;}
}
{const q=spline(ctrl,12);pts=[];for(let i=0;i<q.length/3;i++)pts.push([q[i*3],q[i*3+1]]);}
pts=resample(pts,DS);
// s＝0 搬到起點站；方向照 RING 的順序。
{const st=stations.find(s=>s.name===START);let best=0,bd=Infinity;pts.forEach((p,i)=>{const d=Math.hypot(p[0]-st.xy[0],p[1]-st.xy[1]);if(d<bd){bd=d;best=i;}});pts=[...pts.slice(best),...pts.slice(0,best)];}
const LEN=lengthOf(pts),N=pts.length;
// 每站落在路徑的哪個 s、離路徑多遠。
const nearestS=([x,y])=>{let best=0,bd=Infinity;pts.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;best=i;}});return [best*LEN/N,bd];};
for(const s of stations){[s.s,s.off]=nearestS(s.xy);}
// 沿線的原始地面高（公尺）：場景模組拿它定軌面高、挖填路基。
const railH=pts.map(p=>Math.round(heightAt(p[0],p[1])));

// ── 量一量 ────────────────────────────────────────────────────────────
let minR=Infinity,minD=Infinity,devMax=0,devSum=0;
for(let i=0;i<N;i++){minR=Math.min(minR,radiusAt(pts,i,SPAN));minD=Math.min(minD,signed(pts[i][0],pts[i][1],3));}
{const fine=resample(ring,.1);for(const p of fine){let bd=Infinity;for(const q of pts){const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<bd)bd=d;}devMax=Math.max(devMax,bd);devSum+=bd;}devSum/=fine.length;}
const stats={grid:[NX,NY],step:STEP,km:KM,pathLength:+LEN.toFixed(2),pathPoints:N,realLength:+lengthOf(ring).toFixed(2),minRadius:+minR.toFixed(2),minCoast:+minD.toFixed(2),
 deviationKm:{mean:+(devSum*KM).toFixed(1),max:+(devMax*KM).toFixed(1)},maxHeight:Math.round(Math.max(...H)),stations:stations.length};
stats.rounds=rounds;console.log(JSON.stringify(stats));

// ── 寫檔 ──────────────────────────────────────────────────────────────
const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
const round2=v=>Math.round(v*100)/100;
const text=`// 這個檔是 scripts/build_garage_island.mjs 產生的，不要手改。
// 微縮島的資料：台灣本島的地形格、到海岸的距離格、環島鐵路的路徑與沿線車站。一個場景單位＝${KM} 公里。
// 來源：高程＝內政部 20 公尺網格數值地形模型（經 Mapterhorn；政府資料開放授權條款第 1 版）；
// 海岸＝內政部直轄市、縣市界線（政府資料開放授權條款第 1 版）；鐵路線形與車站座標＝© OpenStreetMap 貢獻者（ODbL）。
export const ISLAND={
 km:${KM},lon0:${LON0},lat0:${LAT0},rot:${ROT},kx:${KX},ky:${KY},
 // 地形格：nx×ny 個格點，左下角 (x0,y0)、格距 step。h＝高度（開根號量化：公尺＝(值/255)²×hMax）；d＝到海岸的帶號距離（陸地為正，單位＝值×dStep）。
 grid:{nx:${NX},ny:${NY},x0:${-HALF_X},y0:${-HALF_Y},step:${STEP},hMax:${H_MAX},dStep:.025,
  h:'${b64(hq)}',
  d:'${b64(dq)}'},
 // 環島鐵路：封閉路徑，點距約 ${DS}，[x,y,沿線原始地面高（公尺）]×n。s＝0 在${START}，往台北、西部幹線南下。
 rail:{length:${round2(LEN)},points:[${pts.map((p,i)=>`${round2(p[0])},${round2(p[1])},${railH[i]}`).join(',')}]},
 // 沿線車站：[站名, 路徑 s, x, y]（x,y 是車站真正的位置，不一定在放寬後的路徑上）。
 stations:[${stations.map(s=>`['${s.name}',${round2(s.s)},${round2(s.xy[0])},${round2(s.xy[1])}]`).join(',')}]
};
`;
if(CHECK){const now=readFileSync(OUT,'utf8');if(now!==text){console.error('taiwan-island-data.js 跟重算的不一樣');process.exit(1);}console.log('check ok');}
else{writeFileSync(OUT,text);console.log('wrote',path.relative(ROOT,OUT),(text.length/1024).toFixed(1)+' KB');}
if(DEBUG){mkdirSync(DEBUG,{recursive:true});writeFileSync(path.join(DEBUG,'island-debug.json'),JSON.stringify({stats,coast:polys.map(r=>r[0].map(p=>p.map(round2))),real:resample(ring,.1).map(p=>p.map(round2)),path:pts.map(p=>p.map(round2)),stations:stations.map(s=>({name:s.name,s:round2(s.s),xy:s.xy.map(round2),off:round2(s.off)}))}));}
