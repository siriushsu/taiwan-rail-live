// 微縮台灣島：整座本島縮成一座模型島（1 單位約 3.2 公里，資料檔的 km），軌道是一圈真的環島鐵路（西部幹線、南迴、台東線、北迴、宜蘭線）。
// 這支是可以重複用的「底」：地形、海、底座、環島軌道、城鎮、列車開到哪亮到哪的點燈機制、三個時段。
// 季節佈置 import 這支、往 group 加自己的東西、用 lights 登記自己的燈（第一套是 xmas-2026.js，新的一套照它的寫法加）。
// 地形、海岸、線形都是資料檔 taiwan-island-data.js 來的（scripts/build_garage_island.mjs 產生，出處寫在那裡）。
// 材質只用 MeshStandardMaterial 與名字叫 lamp-pool 的加法光池（App 的烘焙格式只認這兩種）。
import * as THREE from '../vendor/three.module.js';
import {ISLAND} from './taiwan-island-data.js';

// 太陽位置 sunPos 是場景座標（島的長軸順 +y，正北偏 +y 往 −x 轉 15°）。lights＝點起來的燈、glow＝燈底下的光暈、path＝海面上那道光。
export const THEMES = {
 day:{background:'#dfe9ee',sun:'#fff4dc',ambient:'#cfe1ee',ground:'#8f9a7c',power:3.0,exposure:1.02,sunPos:[-45,-60,80],sea:'#ffffff',land:'#ffffff',lights:0,glow:0,path:0},
 sunset:{background:'#f0cdb0',sun:'#ffa565',ambient:'#d9b8b4',ground:'#6f6a66',power:2.6,exposure:.95,sunPos:[-77,-64,26],sea:'#ffd9c0',land:'#fff0e2',lights:.85,glow:.3,path:.5},
 night:{background:'#0d1524',sun:'#8fb0dc',ambient:'#4c6386',ground:'#1f2733',power:.75,exposure:.78,sunPos:[40,-60,70],sea:'#7f97bd',land:'#c9d6ea',lights:1,glow:.42,path:.25}
};

export const DEFAULTS = {
 relief:7,            // 山的高度誇張幾倍（1＝照比例，玉山不到 1 單位）
 snowLine:null,       // 幾公尺以上是雪；null＝沒有雪
 towns:true,          // 蓋不蓋城鎮的小房子
 townLights:[['warm',.7],['amber',.3]],   // 城鎮的燈用哪幾種顏色、各佔多少；null＝底不放燈，全由佈置登記
 themes:null,         // 佈置自己的三個時段（沒給用這支的 THEMES）
 reserved:[],         // 佈置要用的地：[[經度, 緯度, 半徑], …]，底的房子與燈不放進去
 level:[],            // 要推平的地：[[經度, 緯度, 半徑], …]（坡地上蓋東西用；半徑內推成中心的高度）
 label:'環島微縮島'
};

// 燈的顏色。佈置可以用 lights.color(名字, 色碼) 加自己的。
export const LIGHT_COLORS = {warm:'#ffd9a0',amber:'#ffb060',white:'#fff4e0',red:'#ff5038',green:'#46e07a',gold:'#ffc23c',blue:'#58a8ff',pink:'#ff8fb0',cool:'#cfe6ff'};

// 城鎮：[代號, 名稱, 經度, 緯度, 規模]。位置是火車站的經緯度；規模決定房子與燈的多寡（6＝雙北、高雄）。
export const CITIES = [
 ['keelung','基隆',121.739,25.132,2],['taipei','臺北',121.517,25.048,6],['banqiao','板橋',121.463,25.014,4],['taoyuan','桃園',121.313,24.989,3],
 ['zhongli','中壢',121.225,24.954,2],['hsinchu','新竹',120.972,24.802,3],['miaoli','苗栗',120.822,24.570,1.5],['taichung','臺中',120.685,24.137,5],
 ['changhua','彰化',120.538,24.082,2],['yuanlin','員林',120.570,23.959,1.5],['douliu','斗六',120.541,23.712,1.5],['chiayi','嘉義',120.441,23.479,3],
 ['tainan','臺南',120.213,22.997,4.5],['kaohsiung','高雄',120.302,22.639,6],['pingtung','屏東',120.486,22.669,2.5],['chaozhou','潮州',120.536,22.550,1.5],
 ['taitung','臺東',121.123,22.794,2.5],['yuli','玉里',121.312,23.332,1],['hualien','花蓮',121.601,23.993,3],['suao','蘇澳',121.827,24.595,1],
 ['luodong','羅東',121.767,24.678,1.5],['yilan','宜蘭',121.758,24.755,2]
];

const G = ISLAND.grid,NX = G.nx,NY = G.ny,STEP = G.step,NN = NX * NY;
const bytes = s => {const bin = atob(s),a = new Uint8Array(bin.length);for (let i = 0;i < a.length;i++) a[i] = bin.charCodeAt(i);return a;};
const smooth = t => {t = Math.max(0,Math.min(1,t));return t * t * (3 - 2 * t);};
const rgb = h => {const c = new THREE.Color(h);return [c.r,c.g,c.b];};
const mix = (a,b,t) => [a[0] + (b[0] - a[0]) * t,a[1] + (b[1] - a[1]) * t,a[2] + (b[2] - a[2]) * t];
// 色階：[[值, 色碼], …] → 值落在哪兩階之間就照比例混。
const ramp = stops => {const s = stops.map(([v,h]) => [v,rgb(h)]);return v => {if (v <= s[0][0]) return s[0][1];
 for (let i = 1;i < s.length;i++) if (v <= s[i][0]) return mix(s[i - 1][1],s[i][1],(v - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));return s[s.length - 1][1];};};

// 經緯度 → 場景座標（跟資料檔同一個投影）。
export function project(lon,lat) {
 const e = (lon - ISLAND.lon0) * ISLAND.kx / ISLAND.km,n = (lat - ISLAND.lat0) * ISLAND.ky / ISLAND.km,c = Math.cos(ISLAND.rot),s = Math.sin(ISLAND.rot);
 return [e * c - n * s,e * s + n * c];
}
// 場景座標 → 經緯度（佈置要在場景裡算好位置、再交給 reserved／level 時用）。
export function unproject(x,y) {
 const c = Math.cos(ISLAND.rot),s = Math.sin(ISLAND.rot);
 return [ISLAND.lon0 + (x * c + y * s) * ISLAND.km / ISLAND.kx,ISLAND.lat0 + (y * c - x * s) * ISLAND.km / ISLAND.ky];
}
// 場景裡的東南西北（單位向量）。
export const COMPASS = {north:[-Math.sin(ISLAND.rot),Math.cos(ISLAND.rot)],east:[Math.cos(ISLAND.rot),Math.sin(ISLAND.rot)]};

// 軌道斷面（跟其他場景同一組數字；軌距 ±.46 是車模輪對量來的）：地面 → 道碴頂 .22 → 軌頂 .40。path 的 z 是軌頂。
const BED = .22,RAIL = .40,RAIL_H = .12,RAIL_W = .10,GAUGE = .46,TIE = .42;
// 軌道兩側多寬是平的（比道碴底寬再多一點）、往外多遠接回原本的地形。
const BALLAST = [1.18,.9],SLEEPER = 1.4;   // 道碴底、頂的半寬；枕木長
const FLAT = 1.5,BLEND = 1.9,MAX_CLIMB = .8,MIN_GROUND = .16;
const SEA_EDGE = -.3,SHALLOW = -2.0,LEVEL_BLEND = .9;

export function createIsland(params = {}) {
 const p = {...DEFAULTS,...params},themes = p.themes || THEMES;
 const group = new THREE.Group(),geometries = new Set(),materials = new Set(),textures = new Set();
 let seed = 20261224;const rand = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
 const geo = g => (geometries.add(g),g),mat = (color,extra = {}) => {const m = new THREE.MeshStandardMaterial({color,roughness:.88,...extra});materials.add(m);return m;};
 const mesh = (g,m,name) => {const o = new THREE.Mesh(g,m);o.castShadow = o.receiveShadow = true;if (name) o.name = name;group.add(o);return o;};
 const VZ = p.relief / (ISLAND.km * 1000);
 const PW = (NX - 1) * STEP + 2,PL = (NY - 1) * STEP + 2,PR = 25,plinthTop = -.75;   // 底座：資料範圍外加一圈

 // ── 格點：高度（公尺）、到海岸的距離（陸地為正）、畫出來的高度 ──
 const hq = bytes(G.h),dq = new Int8Array(bytes(G.d).buffer),HM = new Float32Array(NN),DC = new Float32Array(NN),Z = new Float32Array(NN);
 for (let k = 0;k < NN;k++) {HM[k] = (hq[k] / 255) ** 2 * G.hMax;DC[k] = dq[k] * G.dStep;}
 // 岸邊：海岸線剛好在海面，往內 .3 單位升到 .18，山的高度往內 .6 單位才全算（岸邊不會是一道牆）。
 const shore = d => Math.max(-.4,Math.min(.3,d)) * .6;
 for (let k = 0;k < NN;k++) Z[k] = shore(DC[k]) + HM[k] * VZ * smooth(DC[k] / .6);
 const gridAt = (A,x,y) => {const fx = Math.max(0,Math.min(NX - 1.001,(x - G.x0) / STEP)),fy = Math.max(0,Math.min(NY - 1.001,(y - G.y0) / STEP)),i = Math.floor(fx),j = Math.floor(fy),u = fx - i,v = fy - j,k = j * NX + i;
  return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + NX] * (1 - u) + A[k + NX + 1] * u) * v;};

 // ── 環島路徑：資料檔的點（間距約 .25）用 Catmull-Rom 接起來；軌面高度照地形走，但山區只爬到 MAX_CLIMB，其餘用路塹切過去 ──
 const R = ISLAND.rail.points,N = R.length / 3,L = ISLAND.rail.length,PX = new Float32Array(N),PY = new Float32Array(N);let PG = new Float32Array(N);
 for (let i = 0;i < N;i++) {PX[i] = R[i * 3];PY[i] = R[i * 3 + 1];PG[i] = Math.max(MIN_GROUND,Math.min(MAX_CLIMB,gridAt(Z,PX[i],PY[i])));}
 for (let pass = 0,w = Math.round(3 / (L / N));pass < 3;pass++) {const next = new Float32Array(N);let sum = 0;for (let i = -w;i <= w;i++) sum += PG[(i + N) % N];
  for (let i = 0;i < N;i++) {next[i] = sum / (2 * w + 1);sum += PG[(i + w + 1) % N] - PG[(i - w + N) % N];}PG = next;}
 function sample(s) {
  const f = ((s % L) + L) % L / L * N,i = Math.floor(f) % N,t = f - Math.floor(f),a = (i - 1 + N) % N,b = i,c = (i + 1) % N,d = (i + 2) % N;
  const at = A => .5 * (2 * A[b] + (A[c] - A[a]) * t + (2 * A[a] - 5 * A[b] + 4 * A[c] - A[d]) * t * t + (3 * A[b] - A[a] - 3 * A[c] + A[d]) * t * t * t);
  const slope = A => .5 * ((A[c] - A[a]) + 2 * (2 * A[a] - 5 * A[b] + 4 * A[c] - A[d]) * t + 3 * (3 * A[b] - A[a] - 3 * A[c] + A[d]) * t * t);
  return {x:at(PX),y:at(PY),z:at(PG) + RAIL,heading:Math.atan2(slope(PY),slope(PX))};
 }
 const path = {sample,length:L};
 // 離軌道最近的那一點：{s, distance, ground（那裡的路基高）}。
 function trackAt(x,y) {let best = 0,bd = Infinity;for (let i = 0;i < N;i++) {const dx = PX[i] - x,dy = PY[i] - y,d = dx * dx + dy * dy;if (d < bd) {bd = d;best = i;}}
  return {s:best * L / N,distance:Math.sqrt(bd),ground:PG[best]};}

 // ── 佈置保留的地（底的房子與燈不放進去）與要推平的地（半徑之內推成中心那裡的高度，再往外 LEVEL_BLEND 接回原本的地形）。 ──
 const reserved = p.reserved.map(([lon,lat,r]) => [...project(lon,lat),r]),taken = (x,y) => reserved.some(([rx,ry,r]) => (x - rx) ** 2 + (y - ry) ** 2 < r * r);
 for (const [lon,lat,r] of p.level) {const [rx,ry] = project(lon,lat),h0 = Math.max(.12,gridAt(Z,rx,ry)),far = r + LEVEL_BLEND;
  for (let j = Math.max(0,Math.floor((ry - far - G.y0) / STEP));j <= Math.min(NY - 1,Math.ceil((ry + far - G.y0) / STEP));j++) for (let i = Math.max(0,Math.floor((rx - far - G.x0) / STEP));i <= Math.min(NX - 1,Math.ceil((rx + far - G.x0) / STEP));i++) {
   const k = j * NX + i,d = Math.hypot(G.x0 + i * STEP - rx,G.y0 + j * STEP - ry);if (DC[k] > 0 && d < far) Z[k] = h0 + (Z[k] - h0) * smooth((d - r) / LEVEL_BLEND);}}

 // ── 挖填路基：軌道兩側 FLAT 之內是平的（跟路基同高），再往外 BLEND 接回原本的地形。貼著海的路段，路基往海裡填出一道海堤。 ──
 const LAND = new Float32Array(NN),FILL = new Uint8Array(NN);   // LAND：到「海岸或海堤外緣」的距離；FILL＝這格是填出來的
 for (let k = 0;k < NN;k++) {
  LAND[k] = DC[k];if (DC[k] < -FLAT - .6) continue;
  const i = k % NX,j = (k - i) / NX,t = trackAt(G.x0 + i * STEP,G.y0 + j * STEP);if (t.distance > FLAT + BLEND) continue;
  const w = smooth((t.distance - FLAT) / BLEND),bank = FLAT - .25 - t.distance;   // bank>0：在路基範圍裡
  if (bank > DC[k]) {LAND[k] = bank;if (DC[k] < .05) FILL[k] = 1;}
  const base = DC[k] > 0 ? Z[k] : shore(LAND[k]);Z[k] = LAND[k] > 0 ? t.ground + (Math.max(base,shore(LAND[k])) - t.ground) * w : shore(LAND[k]);
  if (LAND[k] > 0 && LAND[k] < .3 && FILL[k]) Z[k] = Math.min(Z[k],t.ground * smooth(LAND[k] / .3) + .02);   // 海堤外緣斜下去
 }
 const heightAt = (x,y) => Math.max(0,gridAt(Z,x,y)),coastAt = (x,y) => gridAt(LAND,x,y);
 // 海上的點：在底座裡、離岸至少 off。
 const seaAt = (x,y,off = .3) => {const m = 1,hx = PW / 2 - m,hy = PL / 2 - m,r = PR - m,dx = Math.max(0,Math.abs(x) - (hx - r)),dy = Math.max(0,Math.abs(y) - (hy - r));
  return Math.abs(x) <= hx && Math.abs(y) <= hy && dx * dx + dy * dy <= r * r && coastAt(x,y) < -off;};

 // ── 等值面：格點場 F≥0 的部分切出來（marching squares），頂點共用。 ──
 function surface(F,zOf,colorOf) {
  const pos = [],col = [],idx = [],nodeV = new Int32Array(NN).fill(-1),edgeV = new Map();
  const node = k => {if (nodeV[k] < 0) {nodeV[k] = pos.length / 3;const i = k % NX,j = (k - i) / NX;pos.push(G.x0 + i * STEP,G.y0 + j * STEP,zOf(k));col.push(...colorOf(k));}return nodeV[k];};
  const edge = (a,b) => {if (a > b) [a,b] = [b,a];const key = a * NN + b;let v = edgeV.get(key);if (v === undefined) {
   const t = F[a] / (F[a] - F[b]),ia = a % NX,ja = (a - ia) / NX,ib = b % NX,jb = (b - ib) / NX,ca = colorOf(a),cb = colorOf(b);v = pos.length / 3;edgeV.set(key,v);
   pos.push(G.x0 + (ia + (ib - ia) * t) * STEP,G.y0 + (ja + (jb - ja) * t) * STEP,zOf(a) + (zOf(b) - zOf(a)) * t);col.push(...mix(ca,cb,t));}return v;};
  for (let j = 0;j < NY - 1;j++) for (let i = 0;i < NX - 1;i++) {
   const k = j * NX + i,ks = [k,k + 1,k + NX + 1,k + NX],inside = ks.map(q => F[q] >= 0),n = inside.filter(Boolean).length;if (!n) continue;
   const poly = [];for (let e = 0;e < 4;e++) {const a = ks[e],b = ks[(e + 1) % 4];if (inside[e]) poly.push(node(a));if (inside[e] !== inside[(e + 1) % 4]) poly.push(edge(a,b));}
   // 整格都在裡面時挑高度差小的那條對角線切，山脊才不會被切成鋸齒。
   if (n === 4 && Math.abs(zOf(ks[0]) - zOf(ks[2])) > Math.abs(zOf(ks[1]) - zOf(ks[3]))) poly.push(poly.shift());
   for (let m = 1;m < poly.length - 1;m++) idx.push(poly[0],poly[m],poly[m + 1]);
  }
  const g = geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }

 // ── 陸地：顏色照高度（平原淺綠 → 丘陵 → 深山 → 高山裸岩），岸邊一圈沙，雪線以上是雪，海堤是石頭色 ──
 const green = ramp([[0,'#a3b874'],[60,'#8fae66'],[400,'#6b9556'],[1300,'#47774a'],[2500,'#3c6249'],[3050,'#6c7466'],[3500,'#918f86']]);
 const SAND = rgb('#dbd0aa'),SNOW = rgb('#f5f8fc'),ROCK = rgb('#a09b8d');
 const tone = new Float32Array(NN);for (let k = 0;k < NN;k++) tone[k] = .94 + rand() * .12;
 const landColor = k => {
  if (FILL[k]) return ROCK;
  let c = mix(SAND,green(HM[k]),smooth((DC[k] - .08) / .3));
  if (p.snowLine != null) c = mix(c,SNOW,smooth((HM[k] - (p.snowLine - 120) + (tone[k] - 1) * 900) / 260));
  return c.map(v => v * tone[k]);
 };
 const landField = new Float32Array(NN);for (let k = 0;k < NN;k++) landField[k] = LAND[k] - SEA_EDGE;
 const landMat = mat('#ffffff',{vertexColors:true,roughness:.95,flatShading:true});landMat.name = 'island-land';
 // 地形與海面的三角形每片朝向都不同，不會跟別的東西共面；跳過共面檢查（separate-coplanar.js），省下大半建場景的時間。
 mesh(surface(landField,k => Z[k],landColor),landMat,'island-land').userData.skipCoplanar = true;

 // ── 海：靠岸一圈照離岸多遠上色（淺灘青綠 → 深藍），更外面是一整塊深色的海，一路鋪到底座邊 ──
 const seaRamp = ramp([[SHALLOW,'#1d5e8e'],[-1.2,'#2a7ea4'],[-.35,'#4aa8b4'],[.1,'#7fd0c4']]),DEEP = seaRamp(SHALLOW);
 const seaField = new Float32Array(NN);for (let k = 0;k < NN;k++) seaField[k] = Math.min(.25 - LAND[k],LAND[k] - SHALLOW);
 const seaMat = mat('#ffffff',{vertexColors:true,roughness:.3,metalness:.12});seaMat.name = 'island-sea';
 {const o = mesh(surface(seaField,() => 0,k => seaRamp(LAND[k])),seaMat,'island-sea');o.castShadow = false;o.userData.skipCoplanar = true;}
 // 底座：圓角長條。木座在下，上面一整塊海（側面看得到厚度）。
 function rounded(w,h,r) {const s = new THREE.Shape();s.moveTo(-w / 2 + r,-h / 2);s.lineTo(w / 2 - r,-h / 2);s.quadraticCurveTo(w / 2,-h / 2,w / 2,-h / 2 + r);s.lineTo(w / 2,h / 2 - r);s.quadraticCurveTo(w / 2,h / 2,w / 2 - r,h / 2);
  s.lineTo(-w / 2 + r,h / 2);s.quadraticCurveTo(-w / 2,h / 2,-w / 2,h / 2 - r);s.lineTo(-w / 2,-h / 2 + r);s.quadraticCurveTo(-w / 2,-h / 2,-w / 2 + r,-h / 2);return s;}
 const place = (g,z) => {g.translate(0,0,z);return g;};
 mesh(place(geo(new THREE.ExtrudeGeometry(rounded(PW + 1.2,PL + 1.2,PR + .6),{depth:1.05,bevelEnabled:true,bevelSize:.28,bevelThickness:.2,bevelSegments:2,steps:1,curveSegments:20})),-2),mat('#a28c6a'),'plinth');
 mesh(place(geo(new THREE.ExtrudeGeometry(rounded(PW + 1.8,PL + 1.8,PR + .9),{depth:.23,bevelEnabled:true,bevelSize:.13,bevelThickness:.1,bevelSegments:2,curveSegments:20})),-2.16),mat('#614f3a'),'plinth-foot');
 {const g = place(geo(new THREE.ExtrudeGeometry(rounded(PW,PL,PR),{depth:-.012 - plinthTop,bevelEnabled:false,steps:1,curveSegments:28})),plinthTop);
  const n = g.getAttribute('position').count,c = new Float32Array(n * 3);for (let i = 0;i < n;i++) c.set(DEEP,i * 3);g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));mesh(g,seaMat,'island-sea-slab').castShadow = false;}

 // ── 軌道：道碴梯形斷面、木枕、鋼軌（軌頭＋軌腰）。高度跟著路基走。 ──
 const batches = new Map(),dummy = new THREE.Object3D();
 const put = (g,m,pos,scale,rot = [0,0,0],color) => {let by = batches.get(g);if (!by) batches.set(g,by = new Map());let list = by.get(m);if (!list) by.set(m,list = []);list.push({pos,scale,rot,color});};
 const box = geo(new THREE.BoxGeometry(1,1,1));
 function strips(material,parts,n = N) {
  const v = [],idx = [];
  for (const [o1,z1,o2,z2] of parts) {const base = v.length / 3;
   for (let i = 0;i <= n;i++) {const q = sample(i / n * L),sx = -Math.sin(q.heading),cx = Math.cos(q.heading),g0 = q.z - RAIL;
    v.push(q.x + sx * o1,q.y + cx * o1,g0 + z1,q.x + sx * o2,q.y + cx * o2,g0 + z2);
    if (i < n) {const k = base + i * 2;idx.push(k,k + 2,k + 1,k + 1,k + 2,k + 3);}}}
  const g = geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,material);
 }
 const ballast = mat('#6f695f'),sleeper = mat('#74654f'),steel = mat('#a3acad',{metalness:.6,roughness:.34}),railSide = mat('#6e6259',{metalness:.35,roughness:.6});sleeper.name = 'sleeper';
 strips(ballast,[[-BALLAST[0],-.04,-BALLAST[1],BED],[-BALLAST[1],BED,BALLAST[1],BED],[BALLAST[1],BED,BALLAST[0],-.04]]).name = 'ballast';
 for (let s = 0;s < L - TIE / 2;s += TIE) {const q = sample(s);put(box,sleeper,[q.x,q.y,q.z - RAIL + BED + .01],[.18,SLEEPER,.10],[0,0,q.heading]);}
 strips(steel,[-GAUGE,GAUGE].map(o => [o - RAIL_W / 2,RAIL,o + RAIL_W / 2,RAIL])).name = 'rail-head';
 strips(railSide,[-GAUGE,GAUGE].flatMap(o => [[o - RAIL_W / 2,RAIL - RAIL_H,o - RAIL_W / 2,RAIL],[o + RAIL_W / 2,RAIL,o + RAIL_W / 2,RAIL - RAIL_H]])).name = 'rail-web';

 // ── 城鎮與車站 ──
 const cities = CITIES.map(([id,name,lon,lat,size]) => {const [x,y] = project(lon,lat),t = trackAt(x,y);return {id,name,x,y,z:heightAt(x,y),size,s:t.s,off:t.distance,radius:.55 + .3 * size};});
 const stations = ISLAND.stations.map(([name,s,x,y]) => ({name,s,x,y,z:heightAt(x,y)}));
 // 能不能放東西：在陸地上（離岸 margin 以上）、不壓到軌道。
 const clear = (x,y,margin = .12,gap = BALLAST[0] + .3) => coastAt(x,y) > margin && !taken(x,y) && trackAt(x,y).distance > gap;
 const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;   // 約 −1～1，中間多
 if (p.towns) {
  const wall = mat('#ffffff'),roof = mat('#ffffff',{roughness:.7}),tower = mat('#ffffff',{roughness:.6,metalness:.1});wall.name = 'town-wall';roof.name = 'town-roof';tower.name = 'town-tower';
  const gable = geo(new THREE.ConeGeometry(.74,1,4,1));gable.rotateX(Math.PI / 2);gable.rotateZ(Math.PI / 4);   // 四坡屋頂，尖朝上
  const WALLS = ['#efe7d6','#e3ddd0','#d9d2c2','#f3ecdf','#cfd3d0'],ROOFS = ['#a8594a','#8f4f44','#6f7a82','#59646b','#b0705a'],TOWERS = ['#c9d2d6','#b7c2c9','#d8d4c8','#aeb9c2'];
  const house = (x,y,k) => {const w = (.16 + rand() * .16) * k,d = (.16 + rand() * .14) * k,h = (.12 + rand() * .14) * k,a = rand() * Math.PI,z = heightAt(x,y);
   put(box,wall,[x,y,z + h / 2 - .02],[w,d,h + .04],[0,0,a],WALLS[Math.floor(rand() * WALLS.length)]);put(gable,roof,[x,y,z + h + h * .28],[w * 1.08,d * 1.08,h * .56],[0,0,a],ROOFS[Math.floor(rand() * ROOFS.length)]);};
  for (const c of cities) {
   // 蓋到數量夠為止（車站貼著軌道或海邊的城市，很多位置不能蓋）。
   for (let i = 0,k = 0,n = Math.round(c.size * 16);i < n * 6 && k < n;i++) {const x = c.x + gauss() * c.radius,y = c.y + gauss() * c.radius;if (clear(x,y)) {house(x,y,1);k++;}}
   // 大城市中間幾棟樓。
   for (let i = 0,k = 0,n = Math.round(Math.max(0,c.size - 2) * 3.5);i < n * 6 && k < n;i++) {const x = c.x + gauss() * c.radius * .5,y = c.y + gauss() * c.radius * .5;if (!clear(x,y)) continue;k++;
    const w = .2 + rand() * .16,h = .45 + rand() * (.25 + c.size * .09);put(box,tower,[x,y,heightAt(x,y) + h / 2 - .02],[w,w * (.8 + rand() * .4),h + .04],[0,0,rand() * Math.PI],TOWERS[Math.floor(rand() * TOWERS.length)]);}
  }
  for (const st of stations) for (let i = 0;i < 2;i++) {const x = st.x + gauss() * .5,y = st.y + gauss() * .5;if (clear(x,y)) house(x,y,.85);}
 }

 // ── 燈：加法混色的小光點（lamp-pool）。每一盞有自己的「at」＝列車開到路徑哪裡時亮；同顏色同形狀的合成一批，批內照 at 排序。 ──
 // 列車開過去，批的實例數跟著加，燈就沿著軌道一路亮過去。always 的燈不等車（漁火、佈置自己要一直亮的）。
 const poolTex = typeof document === 'undefined' ? null : (() => {const c = document.createElement('canvas');c.width = c.height = 64;const g = c.getContext('2d'),r = g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle = r;g.fillRect(0,0,64,64);const t = new THREE.CanvasTexture(c);textures.add(t);return t;})();
 const flat = geo(new THREE.PlaneGeometry(1,1));
 // 立體的光點：三片互相垂直的面，從哪個角度看都是一顆。直立的兩片正反面都要有（光池只畫正面）。
 const star = geo(new THREE.BufferGeometry());
 {const v = [],n = [],uv = [],idx = [],quad = (a,b,c,d,nx,ny,nz) => {const k = v.length / 3;v.push(...a,...b,...c,...d);for (let i = 0;i < 4;i++) n.push(nx,ny,nz);uv.push(0,0,1,0,1,1,0,1);idx.push(k,k + 1,k + 2,k,k + 2,k + 3);},h = .5;
  quad([-h,-h,0],[h,-h,0],[h,h,0],[-h,h,0],0,0,1);
  quad([-h,0,-h],[h,0,-h],[h,0,h],[-h,0,h],0,-1,0);quad([h,0,-h],[-h,0,-h],[-h,0,h],[h,0,h],0,1,0);
  quad([0,-h,-h],[0,h,-h],[0,h,h],[0,-h,h],1,0,0);quad([0,h,-h],[0,-h,-h],[0,-h,h],[0,h,h],-1,0,0);
  star.setAttribute('position',new THREE.Float32BufferAttribute(v,3));star.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));star.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));star.setIndex(idx);}
 const SHAPES = {dot:flat,glow:flat,path:flat,star},GAIN = {dot:1.7,star:2.3,glow:.8,path:1.4},colors = {...LIGHT_COLORS},lightBatches = new Map(),triggers = [];let committed = false;
 const lights = {
  colors,
  color(name,hex) {colors[name] = hex;},
  // kind：dot（貼地的光點）、star（立體的光點，掛在建築上）、glow（一大片淡淡的光暈）、path（海面上的光，只在 opts.slot 那個時段亮）。
  // size＝直徑，或 [長, 寬]（橢圓，長邊朝 opts.spin）。
  // at：路徑的 s，列車頭到那裡就亮；沒給＝最近的軌道位置再晚一點（離軌道越遠越晚，光往外擴）。always:true＝一直亮。trail:true＝只有拖光的列車才有（車尾過了才亮）。
  add(kind,color,x,y,z,size,opts = {}) {
   if (committed) throw Error('lights.add 要在 commit 之前');if (!SHAPES[kind] || !colors[color]) throw Error(`沒有這種燈：${kind} ${color}`);
   const always = !!opts.always || kind === 'path';let at = opts.at;if (at === undefined && !always) {const t = trackAt(x,y);at = t.s + Math.max(0,t.distance - BALLAST[0]) * 1.4;}
   const key = `${kind}-${color}${kind === 'path' ? '-' + opts.slot : always ? '-always' : opts.trail ? '-trail' : ''}`;let b = lightBatches.get(key);
   if (!b) lightBatches.set(key,b = {key,kind,color,always,trail:!!opts.trail,slot:opts.slot,items:[]});
   const [sx,sy] = Array.isArray(size) ? size : [size,size];
   b.items.push({x,y,z,sx,sy,at:always ? 0 : ((at % L) + L) % L,spin:opts.spin ?? (kind === 'star' ? 0 : rand() * Math.PI)});
  },
  // 一座城鎮的燈：n 顆光點撒在半徑 r 之內（中間密）、幾片光暈。palette＝[[顏色, 比重], …]。
  town(x,y,r,n,palette,opts = {}) {
   const total = palette.reduce((a,c) => a + c[1],0),pick = () => {let t = rand() * total;for (const [c,w] of palette) if ((t -= w) <= 0) return c;return palette[0][0];};
   for (let i = 0;i < n;i++) {const px = x + gauss() * r,py = y + gauss() * r;if (coastAt(px,py) < .1 || (!opts.anywhere && taken(px,py)) || trackAt(px,py).distance < BALLAST[0] + .05) continue;
    lights.add('dot',pick(),px,py,heightAt(px,py) + .05 + rand() * .08,(opts.size ?? .34) * (.7 + rand() * .7),opts);}
   for (let i = 0,g = Math.round(n / 40);i < g;i++) {const px = x + gauss() * r * .9,py = y + gauss() * r * .9;if (coastAt(px,py) < .25) continue;
    lights.add('glow',palette[0][0],px,py,heightAt(px,py) + .14 + rand() * .05,(opts.glow ?? 2.4) * (.7 + rand() * .6),opts);}
  },
  commit() {
   if (committed) return;committed = true;
   for (const b of lightBatches.values()) {
    b.items.sort((u,v) => u.at - v.at);
    // 顏色乘上增益（超過 1 的亮度交給色調映射壓回來，光點中心才夠亮）。
    const m = new THREE.MeshBasicMaterial({color:new THREE.Color(colors[b.color]).multiplyScalar(GAIN[b.kind]),map:poolTex,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});m.name = 'lamp-pool';
    m.userData.light = {kind:b.kind,color:b.color,slot:b.slot,phase:materials.size * 1.7};materials.add(m);
    const o = new THREE.InstancedMesh(SHAPES[b.kind],m,b.items.length);o.name = 'lights-' + b.key;o.frustumCulled = false;o.userData.skipCoplanar = true;   // 加法混色、不寫深度，疊在一起也不會閃
    const order = new Float32Array(b.items.length * 16),at = new Float32Array(b.items.length);
    b.items.forEach((it,i) => {dummy.position.set(it.x,it.y,it.z);dummy.rotation.set(0,0,it.spin);dummy.scale.set(it.sx,it.sy,b.kind === 'star' ? it.sx : 1);dummy.updateMatrix();dummy.matrix.toArray(order,i * 16);at[i] = it.at;});
    o.instanceMatrix.array.set(order);o.instanceMatrix.needsUpdate = true;group.add(o);
    // 給點燈與 App 烘焙用：at＝每個實例在路徑哪裡亮（已排序）；lead＝對車頭（head）還是車尾（tail）；always 的不進 triggers。
    o.userData.trigger = b.always ? null : {at,lead:b.trail ? 'tail' : 'head',trail:b.trail,sorted:order,keys:at.slice()};
    if (!b.always) triggers.push(o);else o.userData.always = true;
   }
  }
 };
 if (p.townLights) {
  for (const c of cities) lights.town(c.x,c.y,c.radius * 1.5,Math.round(c.size * 60),p.townLights);
  for (const st of stations) lights.town(st.x,st.y,.7,9,p.townLights,{size:.3,glow:1.6});
 }

 // 列車開到哪亮到哪：origin＝場景建好後第一次拿到的行駛距離，從那裡開始算；每一批的實例先轉成「從起點往前」的順序，之後只改實例數。
 let origin = null,last = 0,trailOn = false;
 function progress(ctx) {
  if (!ctx || ctx.distance === undefined) {for (const o of triggers) {o.count = o.userData.trigger.at.length;o.visible = !o.userData.trigger.trail;}return null;}   // 沒有列車資訊（烘焙、工具）：全亮
  if (origin === null || ctx.distance < last - 1) {
   origin = ctx.distance;const s0 = ((origin % L) + L) % L;
   for (const o of triggers) {const t = o.userData.trigger,n = t.at.length;let i0 = 0;while (i0 < n && t.at[i0] < s0) i0++;
    const a = o.instanceMatrix.array;a.set(t.sorted.subarray(i0 * 16),0);a.set(t.sorted.subarray(0,i0 * 16),(n - i0) * 16);o.instanceMatrix.needsUpdate = true;
    for (let i = 0;i < n;i++) t.keys[i] = (t.at[(i + i0) % n] - s0 + L) % L;}
  }
  last = ctx.distance;const d = ctx.distance - origin,half = (ctx.length ?? 8) / 2;
  for (const o of triggers) {const t = o.userData.trigger,reach = d + (t.lead === 'head' ? half : -half);let lo = 0,hi = t.keys.length;
   while (lo < hi) {const mid = (lo + hi) >> 1;if (t.keys[mid] <= reach) lo = mid + 1;else hi = mid;}
   // 繞滿一圈之後全部亮著（車頭那一批的 reach 超過一圈長）。
   o.count = d + half >= L && t.lead === 'head' ? t.keys.length : lo;o.visible = t.trail ? trailOn : true;}
  return {lit:d,lap:d / L};
 }

 const anchors = Object.fromEntries(cities.map(c => [c.id,[c.x,c.y,c.z]]));
 function finish() {
  for (const [geometry,byMaterial] of batches) for (const [material,items] of byMaterial) {
   const o = new THREE.InstancedMesh(geometry,material,items.length);
   items.forEach((it,i) => {dummy.position.set(...it.pos);dummy.rotation.set(...it.rot,'ZYX');dummy.scale.set(...it.scale);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);if (it.color) o.setColorAt(i,new THREE.Color(it.color));});
   o.castShadow = o.receiveShadow = true;o.instanceMatrix.needsUpdate = true;if (o.instanceColor) o.instanceColor.needsUpdate = true;o.name = material.name || '';group.add(o);
  }
  batches.clear();lights.commit();
 }

 return {
  group,path,anchors,cities,stations,lights,triggers,params:p,label:p.label,themes,
  focus:[0,0,1.5],camera:{yaw:-Math.PI / 2 + ISLAND.rot,elevation:.85},
  project,unproject,heightAt,coastAt,seaAt,trackAt,compass:COMPASS,plinth:{width:PW,length:PL,top:plinthTop},
  // 佈置用：put(幾何, 材質, 位置, 縮放, 轉角, 實例色) 登記一個合批的靜態物件（finish 時一起建）；mat／geo 會在 dispose 時一起收。
  put,mat,geo,mesh,box,rand,gauss,clear,taken,sample,ballast:BALLAST,
  // 佈置把自己的東西都登記完之後呼叫一次：建合批、建燈。
  finish,
  // 拖光的列車（佈置決定哪幾款車算）：開進來時 trail 那幾批燈才畫。
  setTrail(on) {trailOn = !!on;},
  // ctx＝{distance:列車行駛距離, length:編組長度}；沒給＝全亮。
  update(time,period = 'day',ctx) {
   const t = themes[period] || themes.day;landMat.color.set(t.land);seaMat.color.set(t.sea);
   // 光點微微閃（每種顏色各自的拍子）；光暈不閃；海面的光只在自己的時段亮。
   for (const m of materials) {const l = m.userData.light;if (!l) continue;
    m.opacity = l.kind === 'glow' ? t.glow : l.kind === 'path' ? (l.slot === period ? t.path * (.8 + .2 * Math.sin(time * 1.6 + l.phase)) : 0) : t.lights * (.86 + .14 * Math.sin(time * 2.3 + l.phase));}
   return progress(ctx);
  },
  // 量一量（驗收與交接用）。
  debug() {let grade = 0;for (let i = 0;i < N;i++) grade = Math.max(grade,Math.abs(PG[(i + 1) % N] - PG[i]) / (L / N));
   return {grid:[NX,NY],plinth:[PW,PL],maxGrade:+grade.toFixed(3),groundRange:[Math.min(...PG),Math.max(...PG)].map(v => +v.toFixed(2)),lights:Object.fromEntries([...lightBatches.values()].map(b => [b.key,b.items.length])),
    fill:FILL.reduce((a,b) => a + b,0),cities:cities.map(c => [c.id,+c.s.toFixed(1),+c.off.toFixed(2)])};},
  dispose() {group.clear();geometries.forEach(g => g.dispose());materials.forEach(m => m.dispose());textures.forEach(t => t.dispose());}
 };
}

// 單獨當一座場景用（沒有佈置）：車庫與 App 烘焙要的介面跟其他場景模組一樣。
export function createScene(params = {}) {const island = createIsland(params);island.finish();return island;}
