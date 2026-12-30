// 聖誕換裝（兌換品）：列車頭頂一對鹿角（含小耳朵）、車鼻一圈紅項圈掛一顆金鈴鐺；車站另一支（xmas-stations.js：站前大樹、正面花圈、雨棚燈串，花圈與燈串用這裡的零件）。車庫與立體地圖共用這一份零件。
// 兌換品一個系統一項、列車與車站分開（見 OUTFIT_ITEMS）；錢包 outfits（chips-me 的換裝欄）有那一項，那個系統的全部車款（或車站）就換裝。
// 只穿頭車（裝飾從少開始）。不做紅鼻子（會聯想到有版權的馴鹿角色）。
// 車庫：dressConsist 掛在 createConsist 的第一節車上（單位是車模的公尺）。
// 地圖：createMapOutfit 給列車兩端那節各做一份，合併成一個網格；map3d.js 只顯示朝前那一端。
import * as THREE from './vendor/three.module.js';

// ── 兌換品與系統 ──
// 兌換品 id（規則檔 chips.items 的鍵、錢包 outfits[].item）。前面帶不帶分類前綴（例如 outfit:）都認。
export const OUTFIT_ITEMS = {
 train:{tra:'xmas-train-tra',metro:'xmas-train-metro',thsr:'xmas-train-thsr',forest:'xmas-train-forest'},
 station:{tra:'xmas-station-tra',metro:'xmas-station-metro',thsr:'xmas-station-thsr',forest:'xmas-station-forest'},
};
// 車款目錄（train-garage-catalog.js）的 system 對兌換品的系統。台糖收藏車（tsc346、wufen）跟著林鐵那一項換裝，兌換品名稱只寫「林鐵」（地圖上沒有台糖的列車、場景、車站）。
const SYSTEMS = {'台鐵':'tra','台北捷運':'metro','桃園捷運':'metro','新北捷運':'metro','台中捷運':'metro','高雄捷運':'metro','高雄輕軌':'metro','台灣高鐵':'thsr','阿里山林鐵':'forest','台糖':'forest'};
export const outfitSystem = name => SYSTEMS[name] || null;
// 某款車（車款目錄 id）穿哪一項的列車換裝。聖誕燈光列車本身就是聖誕彩繪（跑馬燈、戴帽車長），不再套一層。
const OWN_LIVERY = new Set(['xmas-emu3000']);
export const modelOutfitSystem = (id,system) => OWN_LIVERY.has(id) ? null : outfitSystem(system);
// 地圖上的列車（rail-3d.js 送的 vehicle）屬於哪一項：班表系統、各捷運與輕軌、自己的列車照車款目錄。
const METRO_IDS = new Set(['mrt','trtc','sanying','tmrt','tymc','ntdlrt','ntalrt','krtc']);
export function vehicleOutfitSystem(v) {
 const id = v.cast?.modelId || v.modelId;
 if (id) return modelOutfitSystem(id,globalThis.RailGarageCatalog?.[id]?.system);
 return {tra_sched:'tra',thsr_sched:'thsr',afr_sched:'forest'}[v.systemId] || (METRO_IDS.has(v.systemId) ? 'metro' : null);
}
// ── 什麼時候穿：每年 12/1～1/6（台北日期）、車庫的「聖誕換裝」開關開著（預設開，記在這台裝置）。 ──
// 車庫、立體地圖的列車與車站、新地景的車站都問 wornOutfits 這一支，季節與開關只在這裡判斷。
export const OUTFIT_SWITCH_KEY = 'trainmap-garage-xmas-outfit-v1';
export function outfitSeason(now = Date.now()) {const d = new Date(now + 8 * 3600e3),md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();return md >= 1201 || md <= 106;}
export function outfitSwitchOn() {try {return localStorage.getItem(OUTFIT_SWITCH_KEY) !== 'off';} catch {return true;}}
export function setOutfitSwitch(on) {try {localStorage.setItem(OUTFIT_SWITCH_KEY,on ? 'on' : 'off');} catch {}}
// 錢包 outfits → 現在穿哪些系統的列車、車站；季節外、開關關著、沒有清單（沒登入）回 null＝都不穿。
export function wornOutfits(items,now = Date.now()) {return Array.isArray(items) && outfitSeason(now) && outfitSwitchOn() ? ownedOutfits(items) : null;}
// 錢包 outfits（字串或 {item}）→ 換了哪些系統的列車、哪些系統的車站。
export function ownedOutfits(items) {
 const ids = (Array.isArray(items) ? items : []).map(x => String(x && typeof x === 'object' ? x.item : x));
 const has = id => ids.some(x => x === id || x.endsWith(':' + id));
 const pick = kind => new Set(Object.entries(OUTFIT_ITEMS[kind]).filter(([,id]) => has(id)).map(([s]) => s));
 return {train:pick('train'),station:pick('station')};
}
// ── 量車身：車頭的 x、車頂高、側邊的屋簷高（+x 是這一節自己的車頭端） ──
// position：車模頂點；o：車模在這節車座標裡的位移；s：縮放（地圖的車模 x、yz 縮放不同）；sign −1＝車頭在 −x 那端，先鏡射再量。
function probeVertices(position,o = {x:0,y:0,z:0},s = {x:1,y:1,z:1},sign = 1) {
 const p = position,n = p.count,X = new Float32Array(n),Y = new Float32Array(n),Z = new Float32Array(n);
 let x0 = 1e9,x1 = -1e9,y0 = 1e9,y1 = -1e9,z1 = -1e9;
 for (let i = 0;i < n;i++) {const x = sign * (p.getX(i) * s.x + o.x),y = p.getY(i) * s.y + o.y,z = p.getZ(i) * s.z + o.z;X[i] = x;Y[i] = y;Z[i] = z;x0 = Math.min(x0,x);x1 = Math.max(x1,x);y0 = Math.min(y0,y);y1 = Math.max(y1,y);z1 = Math.max(z1,z);}
 const L = x1 - x0,W = y1 - y0,H = z1,band = L * .035;
 const scan = (test,pick) => {let best = -1e9;for (let i = 0;i < n;i++) if (test(i)) best = Math.max(best,pick(i));return best;};
 const roofAt = x => scan(i => Math.abs(X[i] - x) < band,i => Z[i]);
 const eaveAt = x => scan(i => Math.abs(X[i] - x) < band && Math.abs(Y[i]) > W * .38,i => Z[i]);
 const frontAt = (za,zb) => scan(i => Z[i] >= za && Z[i] <= zb && Math.abs(Y[i]) < W * .45,i => X[i]);
 const mids = [];for (let k = 0;k < 7;k++) mids.push(roofAt(x0 + L * (.3 + .4 * k / 6)));mids.sort((a,b) => a - b);
 const roof = mids[3];let cabX = x1;for (let x = x1 - band;x > x0 + L * .2;x -= band) if (roofAt(x) >= roof * .93) {cabX = x;break;}
 // 車頂避開集電弓這類凸起：從 x 往兩邊找最近一處不高過一般車頂的位置（找不到就原地）。
 const flatX = x => {for (let d = 0;d < L * .3;d += band) for (const s of [1,-1]) {const xx = x + s * d;if (xx > x0 + band && xx < x1 - band && roofAt(xx) <= roof + W * .06) return xx;}return x;};
 // 車鼻在某個 y、某段高度的最前緣（鈴鐺項圈沿著車鼻繞）。
 const frontAtY = (y,za,zb) => scan(i => Z[i] >= za && Z[i] <= zb && Math.abs(Y[i] - y) < W * .07,i => X[i]);
 return {x0,x1,L,W,H,roof,cabX,roofAt,eaveAt,frontAt,frontAtY,flatX,half:W / 2};
}
const probe = c => probeVertices(c.asset.geometry.getAttribute('position'),c.body.position);

// ── 零件（低多邊形、圓滾滾、顏色柔一點） ──
export const COLORS = {red:'#d8473f',redDark:'#b5332f',white:'#fbf7ef',green:'#3f8f55',greenDark:'#2f7444',gold:'#e8bf55',wire:'#2e5a3c',bulbs:['#ff6a5c','#ffd25a','#7fd88f','#7fc6ff','#ffb3d1']};
export function createOutfitKit() {
 const geos = [],mats = new Map(),bulbMats = [],halos = [];
 const geo = g => (geos.push(g),g);
 const mat = (color,extra = {}) => {const k = color + JSON.stringify(extra);if (!mats.has(k)) mats.set(k,new THREE.MeshStandardMaterial({color,roughness:.7,flatShading:true,...extra}));return mats.get(k);};
 const G = {ball:geo(new THREE.IcosahedronGeometry(1,1)),smooth:geo(new THREE.SphereGeometry(1,14,10)),cone:geo(new THREE.ConeGeometry(1,1,12).translate(0,.5,0).rotateX(Math.PI / 2)),
  torus:geo(new THREE.TorusGeometry(1,.34,7,18)),ring:geo(new THREE.TorusGeometry(1,.3,6,20)),box:geo(new THREE.BoxGeometry(1,1,1)),cyl:geo(new THREE.CylinderGeometry(1,1,1,10).rotateX(Math.PI / 2))};
 const bulbMat = color => {const m = new THREE.MeshStandardMaterial({color,roughness:.35,emissive:color,emissiveIntensity:.25});m.userData.bulb = true;bulbMats.push(m);return m;};
 const haloMat = new THREE.MeshBasicMaterial({color:'#fff1c8',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 haloMat.userData.halo = true;
 const add = (parent,g,m,pos,scale,rot = [0,0,0]) => {const o = new THREE.Mesh(g,m);o.position.set(...pos);o.scale.set(...(Array.isArray(scale) ? scale : [scale,scale,scale]));o.rotation.set(...rot);o.castShadow = true;parent.add(o);return o;};
 const V = (x,y,z) => new THREE.Vector3(x,y,z);
 function bulb(parent,pos,r,color) {const m = bulbMat(color);add(parent,G.smooth,m,pos,[r,r,r * 1.25]);add(parent,G.cyl,mat('#c9c2b0',{metalness:.5,roughness:.4}),[pos[0],pos[1],pos[2] + r * 1.1],[r * .45,r * .45,r * .5]);
  const h = add(parent,G.smooth,haloMat,pos,r * 2.6);h.castShadow = false;halos.push(h);}
 // 花圈：綠色甜甜圈、五顆紅果、底下紅蝴蝶結。朝 +x。
 function wreath(parent,[x,y,z],r,{bells = false,tilt = 0} = {}) {
  const g = new THREE.Group();g.position.set(x,y,z);g.rotation.set(0,tilt,0);parent.add(g);const f = new THREE.Group();f.rotation.y = Math.PI / 2;g.add(f);
  add(f,G.torus,mat(COLORS.green),[0,0,0],[r,r,r * 1.3]);
  for (let i = 0;i < 5;i++) {const a = Math.PI / 2 + (i - 2) * .9;add(f,G.ball,mat(COLORS.red),[Math.cos(a) * r,Math.sin(a) * r,r * .32],r * .14);}
  bow(g,[r * .3,0,-r * .95],r * .55,'+x');
  if (bells) for (const s of [-1,1]) {add(g,G.cone,mat(COLORS.gold,{metalness:.55,roughness:.35}),[r * .25,s * r * .28,-r * 1.75],[r * .26,r * .26,r * .36],[Math.PI,0,0]);add(g,G.ball,mat(COLORS.gold,{metalness:.55,roughness:.35}),[r * .25,s * r * .28,-r * 2.17],r * .08);}
  return g;}
 // 蝴蝶結：兩個扁圈、兩條尾巴、中間一顆結。face：'+x'／'+y'／'-y'／'+z'。
 function bow(parent,[x,y,z],s,face = '+y',color = COLORS.red) {
  const g = new THREE.Group();g.position.set(x,y,z);g.rotation.set(...{'+x':[0,0,Math.PI / 2],'+y':[0,0,0],'-y':[0,0,Math.PI],'+z':[-Math.PI / 2,0,0]}[face]);parent.add(g);
  const m = mat(color);for (const k of [-1,1]) {add(g,G.smooth,m,[k * s * .5,0,s * .12],[s * .5,s * .16,s * .34],[0,-k * .35,0]);add(g,G.box,m,[k * s * .24,0,-s * .5],[s * .2,s * .07,s * .7],[0,k * .38,0]);}
  add(g,G.smooth,mat(color === COLORS.red ? COLORS.redDark : color),[0,0,s * .06],[s * .2,s * .2,s * .22]);return g;}
 // 垂墜燈串：從 a 垂到 b，中間 n 顆大燈泡。
 function swag(parent,a,b,sag,r,n,offset = 0) {
  const A = new THREE.Vector3(...a),B = new THREE.Vector3(...b),pts = [];for (let i = 0;i <= 12;i++) {const t = i / 12,p = A.clone().lerp(B,t);p.z -= Math.sin(t * Math.PI) * sag;pts.push(p);}
  const curve = new THREE.CatmullRomCurve3(pts),tube = new THREE.Mesh(geo(new THREE.TubeGeometry(curve,24,r * .18,5,false)),mat(COLORS.wire));parent.add(tube);
  for (let i = 1;i <= n;i++) {const p = curve.getPoint(i / (n + 1));bulb(parent,[p.x,p.y,p.z - r * 1.1],r,COLORS.bulbs[(i + offset) % COLORS.bulbs.length]);}
 }
 // 麋鹿角：一對胖胖的鹿角（主幹往外往上、兩根分叉往前，+x 是前），角底一對小耳朵。s＝整組大小（高約 1.05 s）。
 // userData.fit＝'scale'：超過電車線就整組照比例縮（角底不動）。lod 'map'＝地圖用的低面數。
 function antlers(parent,[x,y,z],s,{lod = 'garage'} = {}) {
  const g = new THREE.Group();g.position.set(x,y,z);g.userData.fit = 'scale';parent.add(g);
  const fine = lod !== 'map',m = mat('#a8754b'),r = s * .095,tseg = fine ? 10 : 6,rseg = fine ? 7 : 5;
  const tube = pts => {const c = new THREE.CatmullRomCurve3(pts);add(g,geo(new THREE.TubeGeometry(c,tseg,r,rseg,false)),m,[0,0,0],1);add(g,G.ball,m,[...c.getPoint(1).toArray()],r * 1.18);add(g,G.ball,m,[...c.getPoint(0).toArray()],r * 1.05);return c;};
  for (const sd of [-1,1]) {
   const main = tube([V(0,sd * .2 * s,0),V(-.04 * s,sd * .3 * s,.42 * s),V(-.1 * s,sd * .5 * s,.78 * s),V(-.2 * s,sd * .62 * s,.98 * s)]);
   const a = main.getPoint(.42),b = main.getPoint(.72);
   tube([a,V(a.x + .14 * s,a.y + sd * .03 * s,a.z + .16 * s),V(a.x + .24 * s,a.y + sd * .02 * s,a.z + .34 * s)]);
   tube([b,V(b.x + .12 * s,b.y - sd * .04 * s,b.z + .12 * s),V(b.x + .18 * s,b.y - sd * .06 * s,b.z + .26 * s)]);
   const ear = new THREE.Group();ear.position.set(.2 * s,sd * .44 * s,.08 * s);ear.rotation.set(sd * -1.3,0,0);g.add(ear);
   add(ear,G.smooth,mat('#8a5a3a'),[0,0,.22 * s],[.07 * s,.16 * s,.3 * s]);add(ear,G.smooth,mat('#f0b9a6'),[.05 * s,0,.22 * s],[.035 * s,.1 * s,.2 * s]);
  }
  return g;}
 // 鈴鐺：金色大鈴（車床輪廓）、底下一顆鈴舌、頂上一個紅蝴蝶結（朝 +x 車頭）。r＝鈴口半徑；鈴口朝下（−z），掛點在頂上。
 const bellGeo = geo(new THREE.LatheGeometry([[0,1.02],[.22,1.0],[.38,.9],[.46,.68],[.52,.42],[.62,.2],[.8,.06],[.84,0],[.74,-.03],[0,-.03]].reverse().map(([a,b]) => new THREE.Vector2(a,b)),14).rotateX(Math.PI / 2));
 function bell(parent,[x,y,z],r,{bowColor = COLORS.red} = {}) {
  const g = new THREE.Group();g.position.set(x,y,z);parent.add(g);
  const gold = mat('#f0b02a',{metalness:.2,roughness:.38});
  add(g,bellGeo,gold,[0,0,-r * 1.02],r);add(g,G.ball,gold,[0,0,-r * 1.12],r * .2);add(g,G.ring,gold,[0,0,r * .02],[r * .16,r * .16,r * .2],[Math.PI / 2,0,0]);
  bow(g,[r * .05,0,r * .08],r * .75,'+x',bowColor);
  return g;}
 function update(period) {const night = period === 'night',k = night ? 1.15 : period === 'sunset' ? .7 : .22;for (const m of bulbMats) m.emissiveIntensity = k;haloMat.opacity = night ? .12 : period === 'sunset' ? .05 : 0;}
 const materials = () => [...mats.values(),...bulbMats,haloMat];
 function dispose() {geos.forEach(g => g.dispose());materials().forEach(m => m.dispose());}
 return {G,geo,mat,add,bulb,wreath,bow,swag,antlers,bell,update,dispose,materials,haloMat};
}

// ── 擺法：頭車頭頂一對鹿角、車鼻紅項圈掛金鈴鐺（+x 是這一節自己的車頭端） ──
const LOCO = new Set(['electric','hood','steam','forestloco']);
function front(P,za = .3,zb = .62) {return P.frontAt(P.H * za,P.H * zb);}
// ── 電車線：車庫有電車線的場景，接觸線在車模座標 4.73（車頂集電弓升到那裡）；裝飾最高到 WIRE_CLEAR，留一點間隙。 ──
export const WIRE_CLEAR = 4.5;
// 這一份裝飾（光暈不算）在 inv 座標裡的最高點。
function topOf(o,inv) {
 const v = new THREE.Vector3(),m = new THREE.Matrix4();let top = -Infinity;o.updateMatrixWorld(true);
 o.traverse(x => {if (!x.isMesh || x.material.userData.halo) return;m.multiplyMatrices(inv,x.matrixWorld);const p = x.geometry.getAttribute('position');for (let i = 0;i < p.count;i++) top = Math.max(top,v.fromBufferAttribute(p,i).applyMatrix4(m).z);});
 return top;
}
// 超過 WIRE_CLEAR 的零件：鹿角整組照比例縮小（角底位置不動）；其他往下沉，最多 30 公分。
function fitUnderWire(slot) {
 slot.updateMatrixWorld(true);const inv = slot.matrixWorld.clone().invert();
 for (const g of slot.children) {
  const top = topOf(g,inv);if (top <= WIRE_CLEAR) continue;
  if (g.userData.fit === 'scale') {const z0 = g.position.z;g.scale.multiplyScalar(Math.max(.3,(WIRE_CLEAR - z0) / (top - z0)));continue;}
  g.position.z -= Math.min(.3,top - WIRE_CLEAR);
 }
}
// 鹿角戴哪：一般車在駕駛室後面車頂；蒸汽車在車頂最高處（煙囪）、電力機車在駕駛室那一角（車頂中段是集電弓）、柴電與林鐵機車在機頭最高處；
// 只看一節客車（coach）時在車頂中間。
function headSpot(P,family,coach) {
 if (coach) return [0,0,P.roofAt(0) - P.W * .02];
 if (family === 'steam') {let best = -1,bx = 0;for (let x = P.x1 - P.L * .08;x > P.x1 - P.L * .45;x -= P.L * .02) {const z = P.roofAt(x);if (z > best) {best = z;bx = x;}}return [bx,0,best - P.W * .03];}
 if (family === 'electric') {const bx = P.x1 - P.L * .08;return [bx,-P.W * .12,P.roofAt(bx) - P.W * .03];}
 if (family === 'hood' || family === 'forestloco') {let best = -1,bx = 0;for (let x = P.x1 - P.L * .06;x > P.x1 - P.L * .4;x -= P.L * .02) {const z = P.roofAt(x);if (z > best + .05) {best = z;bx = x;}}return [bx,0,best - P.W * .03];}
 const hx = P.cabX - P.W * .3;return [hx,0,P.roofAt(hx) - P.W * .02];
}
// 車鼻一圈紅色項圈（沿著車鼻的形狀繞到兩側）、正中間垂一顆金鈴鐺。
function bellCollar(k,root,P,{K = 1} = {}) {
 const z = P.H * .4,pts = [],ys = [];for (let i = 0;i <= 10;i++) ys.push(-P.half * .96 + P.half * 1.92 * i / 10);
 for (const y of ys) {const fx = P.frontAtY(y,z - P.H * .05,z + P.H * .05);if (fx > -1e8) pts.push(new THREE.Vector3(fx + .04,y,z));}
 if (pts.length < 3) {const fx = front(P,.25,.42);for (const y of [-P.half,0,P.half]) pts.push(new THREE.Vector3(fx + .04,y,z));}
 const a = pts[0],b = pts.at(-1);pts.unshift(new THREE.Vector3(a.x - P.W * .2,-(P.half + .04),z));pts.push(new THREE.Vector3(b.x - P.W * .2,P.half + .04,z));
 const curve = new THREE.CatmullRomCurve3(pts);k.add(root,k.geo(new THREE.TubeGeometry(curve,20,P.W * .04 * K,6,false)),k.mat(COLORS.red),[0,0,0],1);
 const c = pts[Math.floor(pts.length / 2)],r = P.W * .17 * K;k.bell(root,[c.x + r * .6,0,z - P.W * .02],r);
}
// 一節頭車的換裝；K＝零件放大倍數（地圖 MAP_K）。只看一節客車（coach）時只戴鹿角。
function dressLead(k,root,P,family,coach,{K = 1,lod = 'garage'} = {}) {
 const [x,y,z] = headSpot(P,family,coach);k.antlers(root,[x,y,z],P.W * .3 * K,{lod});
 if (!coach) bellCollar(k,root,P,{K});
}
// consist：garage-model.js createConsist 的回傳（或只有一節的 {cars:[{car,body,asset}]}）；family：車款的 family；
// leadFamily：機車拉的客車要看牽引機車的 family（COACH_LEAD）。裝飾掛在頭車自己的 xmas-outfit 群組，dispose 整組拿掉。
export function dressConsist(consist,family,{leadFamily} = {}) {
 const k = createOutfitKit(),coachOnly = consist.cars.length === 1 && (family === 'coach' || family === 'forestcoach');
 const pulled = family === 'coach' || family === 'forestcoach',fam = LOCO.has(family) ? family : pulled ? leadFamily || (family === 'forestcoach' ? 'forestloco' : 'electric') : family;
 const lead = consist.cars[0],slot = new THREE.Group();slot.name = 'xmas-outfit';lead.car.add(slot);
 dressLead(k,slot,probe(lead),fam,coachOnly);fitUnderWire(slot);
 return {update:k.update,materials:k.materials,dispose() {slot.removeFromParent();k.dispose();}};
}

// ── 地圖：列車兩端那節各一份（鹿角、項圈與鈴鐺），合併成一個網格；只畫朝前那一端（map3d.js） ──
// 地圖從高處看，零件照車寬放大 MAP_K 倍才看得出來；中間車廂不掛（稀疏）。
const MAP_K = 1.35;
// 合併：每個零件的頂點轉到根座標，顏色寫成頂點色，燈泡多一個 glow＝1（夜裡發光），其餘 .12（夜裡被自己的燈照著，暗處還看得出樹與花圈）；
// 帶 twinkle 屬性的燈泡（廣場大樹的燈串）glow＝1＋相位（1～2 之間＝會閃）。光暈不畫。sign −1 時整份鏡射到 −x 端（三角形繞向要反過來）。
export function mergeOutfit(root,sign = 1) {
 root.updateMatrixWorld(true);const pos = [],nor = [],col = [],glow = [],v = new THREE.Vector3(),n = new THREE.Vector3(),nm = new THREE.Matrix3(),mirror = new THREE.Matrix4().makeScale(sign,1,1),m = new THREE.Matrix4();
 root.traverse(o => {
  if (!o.isMesh || o.material.userData.halo) return;
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry,p = g.getAttribute('position'),q = g.getAttribute('normal'),c = o.material.color,b = o.material.userData.bulb ? 1 : .12,tw = o.material.userData.bulb && g.getAttribute('twinkle');
  m.multiplyMatrices(mirror,o.matrixWorld);nm.getNormalMatrix(m);
  const tri = sign < 0 ? [0,2,1] : [0,1,2];
  for (let i = 0;i < p.count;i += 3) for (const j of tri) {v.fromBufferAttribute(p,i + j).applyMatrix4(m);n.fromBufferAttribute(q,i + j).applyMatrix3(nm).normalize();pos.push(v.x,v.y,v.z);nor.push(n.x,n.y,n.z);col.push(c.r,c.g,c.b);glow.push(tw ? 1.001 + tw.getX(i + j) * .99 : b);}
  if (g !== o.geometry) g.dispose();
 });
 const out = new THREE.BufferGeometry();
 out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));out.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
 out.setAttribute('color',new THREE.Float32BufferAttribute(col,3));out.setAttribute('glow',new THREE.Float32BufferAttribute(glow,1));out.computeBoundingSphere();return out;
}
// 一節端車的裝飾（+x 是車頭端）：跟車庫頭車同一份擺法，零件照 MAP_K 放大、低面數。
function mapEnd(k,root,P) {dressLead(k,root,P,'express',false,{K:MAP_K,lod:'map'});}
// 合併網格用的材質：頂點色；glow＝1 的頂點（燈泡、星星）夜裡自己發光，亮度由 userData.glow.value 調（同一份材質所有網格一起）；
// glow 大於 1 的照小數部分當相位閃爍，時間是 userData.time.value（秒，呼叫端每格更新；不重畫的畫面就停在那一下）。
// T：用哪一份 three.js（新地景 engine 有自己的一份，網格與材質要跟它的場景同一份）。
export function createGlowMaterial(T = THREE) {
 const glowK = {value:.25},timeK = {value:0},m = new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.7});m.userData.glow = glowK;m.userData.time = timeK;
 m.onBeforeCompile = s => {
  s.uniforms.outfitGlow = glowK;s.uniforms.outfitTime = timeK;
  s.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow;');
  s.fragmentShader = 'uniform float outfitGlow;\nuniform float outfitTime;\nvarying float vGlow;\n' + s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;','float xg=vGlow>1.0?.3+.7*pow(.5+.5*sin(outfitTime*2.4+fract(vGlow)*6.2832),1.5):vGlow;\nvec3 totalEmissiveRadiance = emissive+vColor.rgb*xg*outfitGlow;');
 };
 m.customProgramCacheKey = () => 'xmas-glow';return m;
}
// 地圖列車裝飾的材質：跟車體同一個做法（map3d.js 的 trainClipMatrix），投影在 CPU 用雙精度先合成。
// 地圖場景的原點在 [121,24]，北部、南部的車離原點約十萬公尺，GPU 單精度算出來的頂點與螢幕微分法線會差將近一公分，拉近就變成雜點與缺角。
// 這裡把合成好的投影放進每個物件一定會上傳的 modelViewMatrix（所有列車共用一份材質，自訂 uniform 不會每節重傳）；
// 法線改用幾何裡算好的面法線（normalMatrix 在改寫之前就算好了），視線方向固定從上方看。
function createMapOutfitMaterial() {
 const m = createGlowMaterial(),compile = m.onBeforeCompile;m.flatShading = false;
 m.onBeforeCompile = s => {compile(s);s.vertexShader = s.vertexShader.replace('#include <project_vertex>','vec4 mvPosition = modelViewMatrix*vec4(transformed,1.0);\ngl_Position = mvPosition;').replace('vViewPosition = - mvPosition.xyz;','vViewPosition = vec3(0.0,0.0,1.0);');};
 m.customProgramCacheKey = () => 'xmas-glow-map';
 m.onBeforeRender = (_renderer,_scene,camera,_geometry,mesh) => mesh.modelViewMatrix.premultiply(camera.projectionMatrix);
 return m;
}
export function createMapOutfit() {
 const cache = new Map(),material = createMapOutfitMaterial();
 function geometryFor(key,geometry,scale,offset,sign) {
  let g = cache.get(key);if (g) return g;
  const k = createOutfitKit(),root = new THREE.Group();
  mapEnd(k,root,probeVertices(geometry.getAttribute('position'),offset,scale,sign));
  g = mergeOutfit(root,sign);g.computeVertexNormals();k.dispose();cache.set(key,g);return g;   // 非索引幾何：一面一個法線，跟原本的 flatShading 同一種稜角
 }
 return {
  material,
  // car：地圖的一節車（THREE.Group）；mesh：它的車體（縮放與位移照 map3d.js ensureModel）；side：車頭在這節的 +x（1）還是 −x（−1）；name：車模名。
  // 同一種車模、同樣縮放的同一端共用一份幾何。回傳掛上去的網格。
  attach(car,mesh,side,name) {
   const key = [name,side,...[mesh.scale.x,mesh.scale.y,mesh.scale.z,mesh.position.x,mesh.position.z].map(v => v.toFixed(3))].join(':');
   const o = new THREE.Mesh(geometryFor(key,mesh.geometry,mesh.scale,mesh.position,side),material);o.name = 'xmas-outfit';o.renderOrder = 3;car.add(o);return o;
  },
  // night：0～1（地圖的日夜，train-lighting.js nightAmount）。
  update(night) {material.userData.glow.value = .25 + night * 1.6;material.userData.time.value = performance.now() / 1000;},
  dispose() {cache.forEach(g => g.dispose());cache.clear();material.dispose();},
 };
}
