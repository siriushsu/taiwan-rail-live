// 聖誕列車裝（設計稿，還不是出貨碼）：照每一節車自己的外形（車頭在哪、車頂多高、側邊在哪）掛上可愛、稀疏的聖誕裝飾。
// 每種車型一套擺法（RECIPES）；裝飾加在每節車的 car 群組裡，跟著車身走、跟著車身縮放（單位是車模的公尺）。
// 用法：const o = dressConsist(consist, family); … o.update(period, time); … o.dispose();
import * as THREE from '../../rail-3d/vendor/three.module.js';

// ── 量車身：車頭的 x、車頂高、側邊的屋簷高（都在 car 群組的座標裡；+x 是這一節自己的車頭端） ──
function probe(c) {
 const p = c.asset.geometry.getAttribute('position'),o = c.body.position,n = p.count,X = new Float32Array(n),Y = new Float32Array(n),Z = new Float32Array(n);
 let x0 = 1e9,x1 = -1e9,y0 = 1e9,y1 = -1e9,z1 = -1e9;
 for (let i = 0;i < n;i++) {const x = p.getX(i) + o.x,y = p.getY(i) + o.y,z = p.getZ(i) + o.z;X[i] = x;Y[i] = y;Z[i] = z;x0 = Math.min(x0,x);x1 = Math.max(x1,x);y0 = Math.min(y0,y);y1 = Math.max(y1,y);z1 = Math.max(z1,z);}
 const L = x1 - x0,W = y1 - y0,H = z1,band = L * .035;
 const scan = (test,pick) => {let best = -1e9;for (let i = 0;i < n;i++) if (test(i)) best = Math.max(best,pick(i));return best;};
 const roofAt = x => scan(i => Math.abs(X[i] - x) < band,i => Z[i]);
 const eaveAt = x => scan(i => Math.abs(X[i] - x) < band && Math.abs(Y[i]) > W * .38,i => Z[i]);
 const frontAt = (za,zb) => scan(i => Z[i] >= za && Z[i] <= zb && Math.abs(Y[i]) < W * .45,i => X[i]);
 const mids = [];for (let k = 0;k < 7;k++) mids.push(roofAt(x0 + L * (.3 + .4 * k / 6)));mids.sort((a,b) => a - b);
 const roof = mids[3];let cabX = x1;for (let x = x1 - band;x > x0 + L * .2;x -= band) if (roofAt(x) >= roof * .93) {cabX = x;break;}
 return {x0,x1,L,W,H,roof,cabX,roofAt,eaveAt,frontAt,half:W / 2};
}

// ── 零件（低多邊形、圓滾滾、顏色柔一點） ──
export const COLORS = {red:'#d8473f',redDark:'#b5332f',white:'#fbf7ef',green:'#3f8f55',greenDark:'#2f7444',gold:'#e8bf55',wire:'#2e5a3c',bulbs:['#ff6a5c','#ffd25a','#7fd88f','#7fc6ff','#ffb3d1']};
export function createOutfitKit() {
 const geos = [],mats = new Map(),bulbMats = [],halos = [];
 const geo = g => (geos.push(g),g);
 const mat = (color,extra = {}) => {const k = color + JSON.stringify(extra);if (!mats.has(k)) mats.set(k,new THREE.MeshStandardMaterial({color,roughness:.7,flatShading:true,...extra}));return mats.get(k);};
 const G = {ball:geo(new THREE.IcosahedronGeometry(1,1)),smooth:geo(new THREE.SphereGeometry(1,14,10)),cone:geo(new THREE.ConeGeometry(1,1,12).translate(0,.5,0).rotateX(Math.PI / 2)),
  torus:geo(new THREE.TorusGeometry(1,.34,7,18)),ring:geo(new THREE.TorusGeometry(1,.3,6,20)),box:geo(new THREE.BoxGeometry(1,1,1)),cyl:geo(new THREE.CylinderGeometry(1,1,1,10).rotateX(Math.PI / 2))};
 const bulbMat = color => {const m = new THREE.MeshStandardMaterial({color,roughness:.35,emissive:color,emissiveIntensity:.25});bulbMats.push(m);return m;};
 const haloMat = new THREE.MeshBasicMaterial({color:'#fff1c8',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
 const add = (parent,g,m,pos,scale,rot = [0,0,0]) => {const o = new THREE.Mesh(g,m);o.position.set(...pos);o.scale.set(...(Array.isArray(scale) ? scale : [scale,scale,scale]));o.rotation.set(...rot);o.castShadow = true;parent.add(o);return o;};
 function bulb(parent,pos,r,color) {const m = bulbMat(color);add(parent,G.smooth,m,pos,[r,r,r * 1.25]);add(parent,G.cyl,mat('#c9c2b0',{metalness:.5,roughness:.4}),[pos[0],pos[1],pos[2] + r * 1.1],[r * .45,r * .45,r * .5]);
  const h = add(parent,G.smooth,haloMat,pos,r * 2.6);h.castShadow = false;halos.push(h);}
 // 聖誕帽：紅色圓錐歪一邊、白毛邊、尖端白球。s＝帽口半徑。
 function hat(parent,[x,y,z],s,tilt = .45) {
  const g = new THREE.Group();g.position.set(x,y,z);g.rotation.set(tilt * .55,-tilt,0);parent.add(g);
  add(g,G.cone,mat(COLORS.red),[0,0,s * .12],[s,s,s * 2.1]);add(g,G.ring,mat(COLORS.white),[0,0,s * .16],[s * 1.02,s * 1.02,s * 1.25]);add(g,G.ball,mat(COLORS.white),[0,0,s * 2.25],s * .32);return g;}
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
 // 禮物緞帶：在 x 處繞車身一圈（兩側＋車頂），車頂放一個大蝴蝶結。
 function ribbon(parent,P,x,w,color = COLORS.red) {
  const m = mat(color,{roughness:.5}),e = Math.max(P.eaveAt(x),P.H * .6),top = P.roofAt(x);
  for (const s of [-1,1]) add(parent,G.box,m,[x,s * (P.half + .03),e * .55],[w,.06,e * .9]);
  add(parent,G.box,m,[x,0,top + .03],[w,P.W * .8,.06]);bow(parent,[x,0,top + P.W * .16],P.W * .2,'+y',color);
 }
 // 小聖誕樹（林鐵客車頂）
 function tree(parent,[x,y,z],s) {for (let k = 0;k < 3;k++) add(parent,G.cone,mat(k % 2 ? COLORS.green : COLORS.greenDark),[x,y,z + k * s * .55],[s * (.75 - k * .18),s * (.75 - k * .18),s * .95]);add(parent,G.cyl,mat('#8a5a3a'),[x,y,z - s * .2],[s * .16,s * .16,s * .3]);
  const star = add(parent,G.ball,bulbMat(COLORS.gold),[x,y,z + s * 2.05],s * .17);bulb(parent,[x + s * .45,y - s * .25,z + s * .55],s * .1,COLORS.bulbs[0]);bulb(parent,[x - s * .3,y + s * .3,z + s * 1.0],s * .1,COLORS.bulbs[3]);return star;}
 function update(period) {const night = period === 'night',k = night ? 1.15 : period === 'sunset' ? .7 : .22;for (const m of bulbMats) m.emissiveIntensity = k;haloMat.opacity = night ? .12 : period === 'sunset' ? .05 : 0;}
 function dispose() {geos.forEach(g => g.dispose());mats.forEach(m => m.dispose());bulbMats.forEach(m => m.dispose());haloMat.dispose();}
 return {G,mat,add,bulb,hat,wreath,bow,swag,ribbon,tree,update,dispose,haloMat};
}

// ── 每種車型的擺法。cars 是 [頭車, 中間車, 尾車]；每節的 +x 是它自己的車頭端（尾車的 +x 朝後）。 ──
const LOCO = new Set(['electric','hood','steam','forestloco']);
function front(P,za = .3,zb = .62) {return P.frontAt(P.H * za,P.H * zb);}
// 側面一段垂墜燈串（兩側各一段）
function sideSwags(k,c,P,span = .5,n = 3,off = 0) {const xa = -P.L * span / 2,xb = P.L * span / 2;
 for (const s of [-1,1]) {const za = P.eaveAt(xa) - P.H * .04,zb = P.eaveAt(xb) - P.H * .04;k.swag(c.car,[xa,s * (P.half + .05),za],[xb,s * (P.half + .05),zb],P.H * .1,P.W * .045,n,off + (s > 0 ? 2 : 0));}}
export const RECIPES = {
 // 城際（自強、普悠瑪、太魯閣、高鐵）：頭車駕駛室上一頂聖誕帽、車頭花圈；每節側面一段燈串；尾車車頭一個蝴蝶結。
 express(k,cars,Ps) {const [h,m,t] = cars,[Ph,Pm,Pt] = Ps;
  k.hat(h.car,[Ph.cabX - Ph.W * .3,0,Ph.roofAt(Ph.cabX - Ph.W * .3) - Ph.W * .02],Ph.W * .21);
  const fx = front(Ph,.28,.5);k.wreath(h.car,[fx + .02,0,Ph.H * .42],Ph.W * .15,{tilt:fx < Ph.x1 - Ph.L * .08 ? -.55 : 0});
  cars.forEach((c,i) => sideSwags(k,c,Ps[i],.46,3,i));
  const tx = front(Pt,.35,.6);k.bow(t.car,[tx + .03,0,Pt.H * .5],Pt.W * .14,'+x');},
 // 區間車、柴聯：頭車花圈掛兩顆鈴鐺；每節車頂中線三顆大燈泡；中間車側面各一個蝴蝶結。
 railcar(k,cars,Ps) {const [h,m] = cars,[Ph,Pm] = Ps;
  k.wreath(h.car,[front(Ph) + .03,0,Ph.H * .5],Ph.W * .15,{bells:true});
  cars.forEach((c,i) => {const P = Ps[i];[-.25,0,.25].forEach((u,j) => {const x = P.L * u;k.bulb(c.car,[x,0,P.roofAt(x) + P.W * .08],P.W * .07,COLORS.bulbs[(i + j) % 5]);});});
  for (const s of [-1,1]) k.bow(m.car,[0,s * (Pm.half + .04),Pm.H * .55],Pm.W * .16,s > 0 ? '+y' : '-y');},
 // 捷運：車頭上緣一小段燈串、花圈；每節側面一個蝴蝶結。
 metro(k,cars,Ps) {const [h,m,t] = cars,[Ph,Pm,Pt] = Ps,fx = front(Ph,.55,.8);
  k.swag(h.car,[fx + .04,-Ph.half * .8,Ph.H * .86],[fx + .04,Ph.half * .8,Ph.H * .86],Ph.H * .08,Ph.W * .045,4);
  k.wreath(h.car,[front(Ph,.3,.5) + .03,0,Ph.H * .38],Ph.W * .13);
  cars.forEach((c,i) => {const P = Ps[i];k.bow(c.car,[0,-(P.half + .04),P.H * .6],P.W * .15,'-y');k.bow(c.car,[0,P.half + .04,P.H * .6],P.W * .15,'+y');});},
 // 輕軌：車頭一頂聖誕帽、前面一個大蝴蝶結；中間那節側面一段燈串。
 tram(k,cars,Ps) {const [h,m] = cars,[Ph,Pm] = Ps;
  k.hat(h.car,[Ph.cabX - Ph.W * .32,0,Ph.roofAt(Ph.cabX - Ph.W * .32) - Ph.W * .02],Ph.W * .22);k.bow(h.car,[front(Ph,.35,.6) + .03,0,Ph.H * .45],Ph.W * .17,'+x');sideSwags(k,m,Pm,.6,3);},
 // 機車拉客車（電力、柴電、蒸汽、林鐵）：機車戴帽、掛花圈；客車綁成禮物（林鐵客車頂上改放小聖誕樹）。
 loco(k,cars,Ps,family) {const [h,...rest] = cars,Ph = Ps[0];
  if (family === 'steam') {let best = -1,bx = 0;for (let x = Ph.x1 - Ph.L * .08;x > Ph.x1 - Ph.L * .45;x -= Ph.L * .02) {const z = Ph.roofAt(x);if (z > best) {best = z;bx = x;}}k.hat(h.car,[bx,0,best - Ph.W * .03],Ph.W * .17,.3);k.wreath(h.car,[front(Ph,.45,.75) + .03,0,Ph.H * .55],Ph.W * .17);}
  else {let best = -1,bx = 0;for (let x = Ph.x1 - Ph.L * .06;x > Ph.x1 - Ph.L * .4;x -= Ph.L * .02) {const z = Ph.roofAt(x);if (z > best + .05) {best = z;bx = x;}}
   if (family === 'electric') {bx = Ph.x1 - Ph.L * .08;best = Ph.roofAt(bx);}   // 電力機車車頂中段是集電弓，帽子戴在駕駛室那一角
   k.hat(h.car,[bx,-Ph.W * .18,best - Ph.W * .03],Ph.W * .2);k.wreath(h.car,[front(Ph) + .03,0,Ph.H * .48],Ph.W * .16,{bells:true});}
  rest.forEach((c,i) => {const P = Ps[i + 1];
   if (family === 'forestloco') {k.tree(c.car,[P.L * .12,0,P.roofAt(P.L * .12) + .02],P.W * .3);sideSwags(k,c,P,.4,3,i);}
   else k.ribbon(c.car,P,0,P.L * .045,i ? COLORS.gold : COLORS.red);});}
};
export function familyOf(family) {return LOCO.has(family) || family === 'coach' || family === 'forestcoach' ? 'loco' : RECIPES[family] ? family : 'railcar';}
// consist：garage-model.js createConsist 的回傳；family：車款的 family；lead：機車拉的客車要看牽引機車的 family（COACH_LEAD）。
export function dressConsist(consist,family,{leadFamily} = {}) {
 const k = createOutfitKit(),cars = consist.cars,Ps = cars.map(probe),r = familyOf(family),fam = r === 'loco' ? (LOCO.has(family) ? family : leadFamily || 'electric') : family;
 RECIPES[r](k,cars,Ps,fam);
 return {update:k.update,dispose:k.dispose,recipe:r,probes:Ps.map(P => ({L:+P.L.toFixed(2),W:+P.W.toFixed(2),H:+P.H.toFixed(2),roof:+P.roof.toFixed(2),cabX:+P.cabX.toFixed(2),x1:+P.x1.toFixed(2)}))};
}
