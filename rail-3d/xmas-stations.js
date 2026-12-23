// 聖誕換裝車站（兌換品）：每座站最多三個重點、不滿場佈置——站前一棵廣場大聖誕樹（滿身燈串會閃）、站房正面一個花圈、月台雨棚朝鏡頭那側一小段垂墜燈。
// 車庫場景（decorateScene）：從場景的 anchors（station、platform）出發往場景幾何打射線找「平的空地」「正面牆」「雨棚邊」；
// 自動找不好的景在 PLACE 表裡覆寫。全景鏡頭在 −y 側，所以花圈朝 −y、燈串掛在雨棚 −y 那條邊。裝飾在自己的 group，不進 world.group。
// 立體地圖（decorateMapStation）：站房前放一棵廣場大樹（16～30 公尺，跟站房高度走）、正面掛一個花圈（單位公尺），合併成一個網格。
import * as THREE from './vendor/three.module.js';
import {createOutfitKit,createGlowMaterial,mergeOutfit,COLORS} from './xmas-outfit.js';

// 個別場景的覆寫（場景座標）：tree／wreath 給座標或 false（不放）；lights false＝不掛燈串；station＝改用這個點當車站；near＝從這點開始找空地。
export const PLACE = {
 // 地下月台：雨棚邊其實是街面樓板的切口，不掛燈串。
 'taipei-under':{lights:false},
 // 南迴小站：站房前面就是軌道，樹種在站房右邊的空地。
 'south-coast':{near:[1.2,-.6]},
 // 沒有 station 錨點的場景：站房位置照場景模組裡的座標（alishan.js station()、duoliang.js 門、shifen.js hx/hy、default-paddy.js hx/hy）。
 alishan:{station:[-23,-10.9,1],ground:1,tree:[-20.6,-12.6,1.34],treeH:1.4},   // 山坡不平又有樹，直接放在站房前月台的右端（小一號）
 duoliang:{station:[-7.1,7.5,3.65],ground:3.65,near:[-3.6,4.9,3.65],treeH:1.9},   // 站房前的草地只有 2 單位寬，樹小一號
 shifen:{station:[13.5,-10.55,-.7],ground:-.7},
 paddy:{station:w => {let fy = 1e9;for (let s = 0;s < w.path.length;s += .5) fy = Math.min(fy,w.path.sample(s).y);return [8.5,fy - 4.9,-.7];},ground:-.7},
 // 不是車站的台鐵場景（平交道、光華街）：只在街角放一棵樹。
 crossing:{station:w => [...(w.focus || [0,0,0])],wreath:false,near:[10,-8,0]},
 guanghua:{station:[0,0,1.2],wreath:false,near:[0,-6]},
 // 站前廣場擺滿東西的：指定從哪裡開始找空地。
 viaduct:{near:[-7,-21,-.7]},
 thsr:{near:[-6,-13.5]},
 'kaohsiung-lrt':{near:[2,-12,-.7]},
 // 美麗島站：站體在地下，花圈沒有牆可掛；樹放在穹頂旁的廣場上。
 'kaohsiung-metro':{lights:false,wreath:false,near:[7.5,2.5,-.27]},
 'taichung-metro':{near:[-1.5,-11.2,-.66]},
 // 集集、勝興：正面是低矮的門廊，花圈會看起來像平躺在屋頂上，只放樹和燈。
 jiji:{wreath:false},
 shengxing:{wreath:false},
};
// 車庫場景 → 兌換品的系統（場景規則的 system 對 xmas-outfit.js outfitSystem）。季節限定的場景（新春老街、聖誕環島）本身就是節慶佈置，不套。
export const SEASONAL = new Set(['spring-2027','xmas-2026']);

// ── 射線：只打實心的網格（略過光池、透明玻璃、細線淡出層） ──
function caster(group) {
 group.updateMatrixWorld(true);
 const targets = [];group.traverse(o => {if (!(o.isMesh) || !o.visible) return;const m = Array.isArray(o.material) ? o.material[0] : o.material;if (!m || m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < .6) || m.colorWrite === false) return;targets.push(o);});
 const rc = new THREE.Raycaster(),v = new THREE.Vector3(),d = new THREE.Vector3();
 const first = (o,dir) => {rc.set(v.set(...o),d.set(...dir).normalize());rc.far = 400;const h = rc.intersectObjects(targets,false)[0];return h ? {p:h.point.clone(),obj:h.object,mat:Array.isArray(h.object.material) ? h.object.material[0] : h.object.material,dist:h.distance} : null;};
 const all = (o,dir) => {rc.set(v.set(...o),d.set(...dir).normalize());rc.far = 400;return rc.intersectObjects(targets,false).map(h => ({p:h.point.clone(),obj:h.object}));};
 const down = (x,y,from = 60) => first([x,y,from],[0,0,-1]);
 return {first,all,down,count:targets.length};
}
// 柏油路、水面不種樹：深灰低彩度或不是一般材質的都算。
function plainGround(h) {
 if (!h || !h.mat || !h.mat.isMeshStandardMaterial) return false;
 if (h.mat.transparent) return false;
 const c = h.mat.color,mx = Math.max(c.r,c.g,c.b),mn = Math.min(c.r,c.g,c.b);
 return !(mx < .2 && mx - mn < .04);   // 線性色彩：#6b6d68 的柏油約 .15
}

// ── 零件：站前廣場大樹（車庫高約 4.6，約 14 公尺）、正面花圈 ──
function starGeometry(r) {const s = new THREE.Shape();for (let i = 0;i < 10;i++) {const a = Math.PI / 2 + i * Math.PI / 5,k = i % 2 ? r * .45 : r;s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k,Math.sin(a) * k);}
 const g = new THREE.ExtrudeGeometry(s,{depth:r * .3,bevelEnabled:true,bevelThickness:r * .08,bevelSize:r * .06,bevelSegments:1});g.translate(0,0,-r * .15);g.rotateX(Math.PI / 2);return g;}
// glow＝false：不畫樹下那圈暖光（地圖用，合併成一個網格時加法混色的圓盤畫不進去）。
function createStationKit({glow = true} = {}) {
 const k = createOutfitKit(),{G,mat,add} = k;
 const star = k.geo(starGeometry(1));
 const starMat = new THREE.MeshStandardMaterial({color:COLORS.gold,emissive:'#ffcf4a',emissiveIntensity:.3,roughness:.35,metalness:.3});starMat.userData.bulb = true;
 G.disc = k.geo(new THREE.CircleGeometry(1,28));
 // 樹下的暖光（夜裡才亮）：圓盤加法混色、中心亮邊緣淡。
 const glowTex = glow ? (() => {const c = document.createElement('canvas');c.width = c.height = 64;const x = c.getContext('2d'),gr = x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,214,150,1)');gr.addColorStop(1,'rgba(255,214,150,0)');x.fillStyle = gr;x.fillRect(0,0,64,64);const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;return t;})() : null;
 const glowMat = new THREE.MeshBasicMaterial({map:glowTex,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});glowMat.userData.halo = true;
 // 廣場大樹（像城市廣場上那種）：六層圓錐疊成細高的樹形、紅色花台、兩圈螺旋燈串（暖白、金，零星紅）各自閃爍、
 // 三十顆彩球、頂上大金星。h＝含星星的高；lod 'map'＝地圖用的低面數（一座城幾十棵）。
 // 燈泡與彩球同色合併成一個網格（上百顆不拆成上百個 draw call），每顆燈帶一個閃爍相位（twinkle 屬性）。
 const twTime = {value:0},twMats = [];
 const twinkleMat = color => {
  const m = new THREE.MeshStandardMaterial({color,roughness:.3,emissive:color,emissiveIntensity:.35});m.userData.bulb = true;
  m.onBeforeCompile = sh => {
   sh.uniforms.twTime = twTime;
   sh.vertexShader = 'attribute float twinkle;\nvarying float vTw;\n' + sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTw=twinkle;');
   sh.fragmentShader = 'uniform float twTime;\nvarying float vTw;\n' + sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;','vec3 totalEmissiveRadiance = emissive*(.3+.7*pow(.5+.5*sin(twTime*2.4+vTw*6.2832),1.5));');
  };
  m.customProgramCacheKey = () => 'xmas-twinkle';twMats.push(m);return m;
 };
 // 一堆同樣大小的小球合成一個幾何；pts＝[[x,y,z,相位 0～1]]。
 function dots(pts,r,detail) {
  const b = new THREE.IcosahedronGeometry(1,detail),bp = b.getAttribute('position'),bn = b.getAttribute('normal'),n = bp.count;
  const pos = new Float32Array(pts.length * n * 3),nor = new Float32Array(pts.length * n * 3),tw = new Float32Array(pts.length * n);
  pts.forEach(([x,y,z,ph = 0],i) => {for (let j = 0;j < n;j++) {const o = (i * n + j) * 3;pos[o] = x + bp.getX(j) * r;pos[o + 1] = y + bp.getY(j) * r;pos[o + 2] = z + bp.getZ(j) * r;nor[o] = bn.getX(j);nor[o + 1] = bn.getY(j);nor[o + 2] = bn.getZ(j);tw[i * n + j] = ph;}});
  b.dispose();const g = new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('twinkle',new THREE.BufferAttribute(tw,1));return k.geo(g);
 }
 const TIERS = [0,1,2,3,4,5].map(i => ({z:.8 + i * 1.35,h:2.6 - i * .05,r:3.3 * (1 - i / 6.2)}));   // 高 10 的樹（最後整棵縮放）
 const surfR = z => Math.max(0,...TIERS.filter(t => z >= t.z && z <= t.z + t.h).map(t => t.r * (1 - (z - t.z) / t.h)));
 let seed = 7;const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
 function plazaTree(parent,[x,y,z],h = 4.6,{lod = 'garage'} = {}) {
  const g = new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(h / 10.9);parent.add(g);seed = 7;
  const fine = lod !== 'map';
  add(g,G.cyl,mat(COLORS.red),[0,0,.4],[2.2,2.2,.8]);add(g,G.ring,mat(COLORS.gold,{metalness:.5,roughness:.35}),[0,0,.8],[2.2,2.2,1.2]);
  TIERS.forEach((t,i) => add(g,G.cone,mat(i % 2 ? COLORS.green : COLORS.greenDark),[0,0,t.z],[t.r,t.r,t.h]));
  // 兩圈螺旋燈串（相差半圈），沿著樹面每 .5 一顆。
  const lamps = {[COLORS.white]:[],[COLORS.gold]:[],[COLORS.red]:[]},z0 = 1.05,z1 = 9.7,turns = 5.5;
  for (const [off,col] of [[0,'#fff4d6'],[Math.PI,'#ffcf5a']]) {
   let last = null,n = 0;
   for (let t = 0;t <= 1;t += .0008) {
    const zz = z0 + (z1 - z0) * t,a = off + t * turns * 2 * Math.PI,rr = surfR(zz) + .1,p = [Math.cos(a) * rr,Math.sin(a) * rr,zz];
    if (last && Math.hypot(p[0] - last[0],p[1] - last[1],p[2] - last[2]) < .5) continue;
    last = p;n++;const c = n % 7 === 0 ? COLORS.red : col === '#fff4d6' ? COLORS.white : COLORS.gold;(lamps[c] ??= []).push([...p,rnd()]);
   }
  }
  const lampR = fine ? .13 : .17;
  for (const [c,pts] of Object.entries(lamps)) if (pts.length) {const m = add(g,dots(pts,lampR,fine ? 1 : 0),twinkleMat(c === COLORS.white ? '#fff4d6' : c),[0,0,0],1);m.castShadow = false;}
  if (fine) {const hl = add(g,dots(Object.values(lamps).flat().filter((_,i) => i % 3 === 0),lampR * 2.8,1),k.haloMat,[0,0,0],1);hl.castShadow = false;}
  // 彩球：黃金角繞一圈，紅、金、銀輪流。
  const balls = {[COLORS.red]:[],[COLORS.gold]:[],'#dfe4ea':[]},bc = Object.keys(balls);
  for (let i = 0;i < 30;i++) {const zz = 1.4 + 7.4 * (i + .5) / 30,a = i * 2.39996,rr = surfR(zz) + .14;balls[bc[i % 3]].push([Math.cos(a) * rr,Math.sin(a) * rr,zz]);}
  for (const [c,pts] of Object.entries(balls)) add(g,dots(pts,.27,fine ? 2 : 1),mat(c,{roughness:.25,metalness:.45,flatShading:!fine}),[0,0,0],1);
  add(g,star,starMat,[0,0,10.25],.85);
  if (fine) {const sh = add(g,G.smooth,k.haloMat,[0,0,10.25],1.3);sh.castShadow = false;}
  if (glow) {const p = add(g,G.disc,glowMat,[0,0,.03],[5.2,5.2,1]);p.castShadow = false;p.receiveShadow = false;}
  return g;
 }
 // 大花圈（站房正面）：朝 −y；r 是半徑。
 function facadeWreath(parent,[x,y,z],r) {const g = new THREE.Group();g.position.set(x,y,z);g.rotation.z = -Math.PI / 2;parent.add(g);k.wreath(g,[0,0,0],r,{bells:true});return g;}
 const baseUpdate = k.update;
 function update(period) {baseUpdate(period);const night = period === 'night';starMat.emissiveIntensity = night ? 2 : period === 'sunset' ? 1 : .4;glowMat.opacity = night ? .6 : period === 'sunset' ? .22 : 0;k.haloMat.opacity = night ? .22 : period === 'sunset' ? .08 : 0;
  for (const m of twMats) m.emissiveIntensity = night ? 1.8 : period === 'sunset' ? 1 : .45;twTime.value = performance.now() / 1000;}
 const materials = () => [...k.materials(),starMat,glowMat,...twMats];
 const baseDispose = k.dispose;
 function dispose() {baseDispose();starMat.dispose();glowMat.dispose();glowTex?.dispose();for (const m of twMats) m.dispose();}
 return {...k,plazaTree,facadeWreath,update,dispose,materials};
}

// ── 找位置（車庫場景） ──
// 站房正面：從 −y 側水平打向 +y，沿路每個打到的面都檢查「是不是一整面牆」——高 1 單位、左右各 .6 的五條射線都落在同一個 y（±.25）。
// 公車、雕塑、路燈、樹、矮牆都過不了這關；過了的第一面就是站房正面，回傳牆的 y 與牆頂高。
function facade(R,[x,y],G) {
 // 先用一般站房的門檻（牆高 1、寬 1.2），找不到再放寬給小木造站房（屋簷低：牆高 .55、寬 .8）。
 for (const [h1,h2,w] of [[.9,1.9,.6],[.55,1.1,.4]]) {
  const z1 = G + h1,hits = R.all([x,y - 40,z1],[0,1,0]).filter(h => h.p.y > y - 16 && h.p.y < y + 8);
  for (const h of hits) {
   const wy = h.p.y,same = o => {const k = R.all([o[0],y - 40,o[1]],[0,1,0]).find(q => q.p.y > wy - .6);return k && Math.abs(k.p.y - wy) < .25;};
   if (!same([x,G + h2]) || !same([x - w,z1]) || !same([x + w,z1]) || !same([x - w,G + h2]) || !same([x + w,G + h2])) continue;
   let top = G + h2;for (let z = G + h2 + .2;z < G + 12;z += .2) {const k = R.all([x,y - 40,z],[0,1,0]).find(q => q.p.y > wy - .6);if (!k || Math.abs(k.p.y - wy) > .5) break;top = z;}
   return {y:wy,top};
  }
 }
 return null;
}
// 地面高：站房前一整片（左右 ±7、前方 1～14）往下打，取打在一般地面上的最低值（避開屋頂、車頂；水面與柏油不算）。
function groundNear(R,[x,y]) {let g = Infinity;for (let dx = -7;dx <= 7;dx += 1.75) for (let dy = 1;dy <= 14;dy += 1.5) {const h = R.down(x + dx,y - dy);if (h && plainGround(h)) g = Math.min(g,h.p.z);}return Number.isFinite(g) ? g : null;}
// 平的空地：中心＋一圈 8 點往下打，全都落在同一個高度、不是柏油或水，才算。G＝null：不限高度（山坡、地形上的小站），只看這一圈平不平。
function flatSpot(R,x,y,r,G,{lo = .1,hi = .45,slope = .08} = {}) {
 const c = R.down(x,y);if (!c || !plainGround(c) || (G != null && (c.p.z < G - lo || c.p.z > G + hi))) return false;
 for (let i = 0;i < 8;i++) {const a = i * Math.PI / 4,h = R.down(x + Math.cos(a) * r,y + Math.sin(a) * r);if (!h || Math.abs(h.p.z - c.p.z) > slope || !plainGround(h)) return false;}
 return c.p.z;
}
// 月台頂上的雨棚：沿月台中線往下打，第一下打在月台面上方 1 以上的就是棚頂；回傳棚頂的 x 範圍與 −y 那條邊。
function canopyEdge(R,[px,py,pz]) {
 const roofAt = (x,y) => {const h = R.down(x,y,pz + 14);return h && h.p.z > pz + 1 && h.p.z < pz + 5 ? h.p.z : null;};
 let x0 = null,x1 = null;for (let x = px - 30;x <= px + 30;x += .5) if (roofAt(x,py) != null) {if (x0 == null) x0 = x;x1 = x;}
 if (x0 == null || x1 - x0 < 6) return null;
 const xm = (x0 + x1) / 2;let ey = py;for (let y = py;y > py - 4;y -= .05) {if (roofAt(xm,y) == null) break;ey = y;}
 const ez = roofAt(xm,ey + .05);return {x0,x1,y:ey,z:ez};
}
// 軌道走廊：主路徑與對向路徑每 .5 取一點，樹不能種在離軌道中心 2.2 以內。
function trackPoints(world) {const pts = [];for (const p of [world.path,world.opposingPath]) {if (!p?.sample) continue;const a = p.trackStart ?? 0,L = p.trackLength ?? p.length;for (let s = a;s <= a + L;s += .5) {const q = p.sample(s);pts.push([q.x,q.y]);}}return pts;}
const clearOf = (pts,x,y,r) => pts.every(([px,py]) => (px - x) ** 2 + (py - y) ** 2 > (2.2 + r) ** 2);

// world：場景模組 createScene() 的回傳；回傳的 group 由呼叫端加進場景。
export function decorateScene(world,sceneId,{place = PLACE[sceneId] || {}} = {}) {
 const t0 = performance.now(),R = caster(world.group),kit = createStationKit(),group = new THREE.Group();group.name = 'xmas-station';
 const val = v => typeof v === 'function' ? v(world) : v,tracks = trackPoints(world);
 const report = {scene:sceneId,targets:R.count},A = val(place.station) || world.anchors?.station,P = val(place.platform) || world.anchors?.platform;
 let tr = 0;const treeAt = ([x,y],G,o) => {const z = flatSpot(R,x,y,tr,G,o);return z !== false && clearOf(tracks,x,y,tr) ? [x,y,z] : null;};
 if (A) {
  report.station = A.map(v => +v.toFixed(2));
  const G = place.ground ?? groundNear(R,A) ?? A[2] - 1.5;report.ground = +G.toFixed(2);
  const F = place.wreath === false && place.tree ? null : facade(R,A,G);report.facade = F && {y:+F.y.toFixed(2),top:+F.top.toFixed(2)};
  // 花圈：正面牆上、門口上方。矮站房掛在樓高六成；高的站房（捷運站廳、大站）掛在牆頂下 .6，才不會被入口雨棚擋住。
  // 掛的高度再打一次水平射線，貼在那個高度真正的牆面上（上下層不一定齊）。
  if (place.wreath !== false && F) {
   const tall = F.top - G > 2.4,z = tall ? F.top - .6 : G + Math.max(1.0,(F.top - G) * .62),h = R.first([A[0],A[1] - 40,z],[0,1,0]);
   const y = h && h.p.y > F.y - 1.5 && h.p.y < F.y + 3 ? h.p.y : F.y,w = [A[0],y - .07,z];
   kit.facadeWreath(group,w,.5);report.wreath = w.map(v => +v.toFixed(2));
  }
  // 站前廣場大樹：正面牆前方 1.6～7、左右 2～10 之間找平地（不在軌道上），偏好站房斜前方，不擋正門與花圈。
  // 樹越大要的平地越大：先找放得下 4.6 高的，找不到再試 3.6、2.6（PLACE 指定 treeH 的只試那個高）。
  for (const th of place.tree === false ? [] : place.treeH ? [place.treeH] : [4.6,3.6,2.6]) {
   let spot = null;const t = val(place.tree),near = val(place.near);tr = th * .3;
   if (Array.isArray(t)) spot = [t[0],t[1],t[2] ?? R.down(t[0],t[1])?.p.z ?? G];
   else if (near) {for (let r = 0;r <= 8 && !spot;r += .5) for (let k = 0,n = Math.max(1,Math.round(r * 4));k < n && !spot;k++) {const a = k * 2 * Math.PI / n;spot = treeAt([near[0] + Math.cos(a) * r,near[1] + Math.sin(a) * r],near[2] ?? null,{slope:.16});}}
   else {
    const fy = F ? F.y : A[1],cand = [];
    for (let dy = 1.6;dy <= 7.01;dy += .6) for (let dx = 2;dx <= 10.01;dx += .6) for (const sx of [1,-1]) cand.push([A[0] + sx * dx,fy - dy,Math.abs(dx - 3.5) + Math.abs(dy - 2.4) * .8 + (sx < 0 ? .3 : 0)]);
    cand.sort((a,b) => a[2] - b[2]);
    for (const c of cand) if ((spot = treeAt(c,G))) break;
   }
   if (spot) {kit.plazaTree(group,spot,th);report.tree = spot.map(v => +v.toFixed(2));report.treeH = th;break;}
  }
 }
 // 月台：雨棚 −y 那條邊、站房前那一段掛一小串垂墜燈（最多五段、每段一顆）。
 if (P && place.lights !== false) {
  const C = canopyEdge(R,P);report.canopy = C && {x0:C.x0,x1:C.x1,y:+C.y.toFixed(2),z:+C.z.toFixed(2)};
  const step = 3.2,n = C ? Math.min(5,Math.floor((C.x1 - C.x0 - 1) / step)) : 0;
  if (n >= 2) {const half = n * step / 2,cx = Math.max(C.x0 + .5 + half,Math.min(C.x1 - .5 - half,A ? A[0] : (C.x0 + C.x1) / 2)),a0 = cx - half;
   for (let i = 0;i < n;i++) {const a = a0 + i * step,b = a + step;kit.swag(group,[a,C.y - .05,C.z - .06],[b,C.y - .05,C.z - .06],.3,.13,1,i);}}
 }
 report.ms = Math.round(performance.now() - t0);
 return {group,update:period => kit.update(period),materials:kit.materials,dispose() {group.removeFromParent();kit.dispose();},report};
}

// ── 立體地圖的站房（station-layer.js 的 Blender 建物，單位公尺、+x 東、+y 北、+z 上） ──
// 哪幾座站房、各屬哪些系統（有買任一個系統的車站換裝就佈置）。
export const MAP_STATIONS = {
 'taipei-main-v1':['tra','thsr','metro'],'tra-taichung-v1':['tra'],'kaohsiung-main-v1':['tra','metro'],'xinwuri-complex-v1':['thsr','tra','metro'],
 'zuoying-complex-v1':['thsr','tra','metro'],'nangang-v1':['tra','thsr','metro'],'banqiao-v1':['tra','thsr','metro'],'taoyuan-hsr-v1':['thsr','metro'],
 'hsinchu-hsr-v1':['thsr','tra'],'tainan-hsr-v1':['thsr','tra'],'hualien-v1':['tra'],'taitung-v1':['tra'],'hsinchu-tra':['tra'],
 'chiayi-hsr-v1':['thsr'],'yunlin-hsr-v1':['thsr'],'changhua-hsr-v1':['thsr'],'miaoli-hsr-v1':['thsr'],'hexing-old':['tra'],
};
// 新地景的地標組裡、本身就是營運中車站的站房（其他地標與舊站不佈置）。
const LANDMARK_STATIONS = Object.fromEntries([
 ...['alishan-station','zhaoping-station','duigaoyue-station','zhushan-station','fenqihu-station-hall','zhuqi-station','lumachan-station','zhangnaoliao-station','dulishan-station','jiaoliping-station','shuisheliao-station','duolin-station','shizilu-station','erwanping-station'].map(id => [id,['forest']]),
 ...['danhai-fishermans-wharf-station','danhai-tumt-station','danhai-kanding-station','shanbi-station','taoci-old-street-station','world-games-station','houjing-station','beitun-main-station','ntip-circular-station'].map(id => [id,['metro']]),
]);
// 新地景圖磚的站房 id 屬於哪幾個系統（兌換品「某系統的車站」）：上面兩張表，其餘看 id 開頭；地下站的出入口、附屬建物不佈置。
export function stationSystems(id) {
 if (MAP_STATIONS[id] || LANDMARK_STATIONS[id]) return MAP_STATIONS[id] || LANDMARK_STATIONS[id];
 if (/^island-(ug|annex)-/.test(id)) return null;
 if (/^(island-)?tra-/.test(id)) return ['tra'];
 if (/^island-afr/.test(id)) return ['forest'];
 if (/^(mrt|airport|island)-/.test(id)) return ['metro'];
 return null;
}
// 個別站房的覆寫（站房正面朝鏡頭轉正之後的座標，公尺；x＝沿正面往右、y＝離正面往前是負）：
// tree＝[x,往前幾公尺]；x＝花圈與樹的中心線；front＝正面朝哪個方位角（預設是站區鏡頭 bearing 的反方向）；
// axis 'peak'＝花圈與樹的中心線改用站房最高點（鐘樓、塔頂）的 x：新舊地景的模型與座標不同，寫死 x 只對得上其中一邊；
// z＝花圈中心離地幾公尺（預設是正面牆高的六成、3～14 公尺），有寫 z 的站，花圈貼的牆只看花圈自己那一段寬度（旁邊的雨棚、柱子不算）；
// dx＝中心線再往右挪幾公尺（負＝往左）；web＝只給新地景的覆寫（裡面同樣是 front、axis、dx、z；舊地景 station-layer 不讀，新舊地景的站房模型不一樣）。
// small＝地下站出入口這種矮小的站體：樹改 7 公尺、種在出入口旁邊幾公尺（街上的大樹會落在馬路或別人家裡）。
export const MAP_PLACE = {
 // 新竹（新舊地景同一座）：站區沒有預設鏡頭；從月台推會推成朝北（月台往南長，平均點落在站房正南方），花圈掛到北端背面。
 // 正面朝西北、對著站前廣場：軌道走向約 56°（新地景圖磚 E193_N2143 的 rails.json）、舊地景模型長軸 57.5°（blender-buildings-v1/placement.json rotationDeg 32.5），站房在軌道西北側。
 // 花圈掛在鐘樓那條中軸（正門上方）：預設中線是站房外框中點，新地景偏左約 6 公尺、舊地景偏左約 1.6 公尺。
 'hsinchu-tra':{front:327,axis:'peak'},
 // 以下只在新地景從正面拍過、量過，只改新地景（web）。front＝站房主要立面朝哪（站房網格垂直面的外法向、面積加權的方位角）：
 // 站區鏡頭（bearing）是為了取景，跟立面差 20～50 度的站，預設規則會把花圈貼到側翼或轉角。dx、z 是從正面照與立面深度量的。
 'taipei-main-v1':{web:{front:190}},   // 南立面朝 190°（鏡頭推的是 169°）：轉歪了，中線偏到主入口右邊約 22 公尺；改回兩片紅雨棚的主入口正上方
 'tra-chiayi':{web:{front:130,dx:-4,z:7.5}},   // 站前白色波浪雨棚在中央站樓前 15 公尺，原本掛在雨棚上；改掛站樓正門上方、時鐘下
 'tra-pingtung':{web:{front:8,dx:-5,z:5.5}},   // 原本對著高架站體的端牆；改朝站前廣場那面，掛在「屏東車站」招牌下、入口雨棚前緣正中
 'hualien-v1':{web:{front:114,dx:-9.5,z:7.2}},   // 原本在棕色屋頂那棟的山牆轉角；改朝站前廣場，掛在「花蓮車站」那段正面中間、招牌下
 'tra-changhua':{web:{front:121,dx:6.5}},   // 騎樓那面朝 121°（鏡頭推的是 171°），原本在騎樓左段；改掛「彰化車站」招牌那段突出的門廳正中
 'tra-taoyuan':{web:{front:160,dx:-18,z:8}},   // 正面朝停車場，原本半埋在走廊雨棚裡；改掛在有站名的出入口正上方
 'kaohsiung-main-v1':{web:{front:182,z:10.5}},   // 帝冠式舊站房朝 182°（鏡頭推的是 163°），原本貼在門廊右角；改掛門廊後面主樓正中的牆、站名牌上方
 'tra-yilan':{web:{front:289,z:8.5}},   // 正面朝 289°（鏡頭推的是 242°），原本貼在右翼低樓；改掛山牆塔正下方、門廊上方的牆
 'tra-taichung-v1':{web:{axis:'peak',z:26.9}},   // 原本在拱形玻璃正面的右柱上；拱頂就是最高點。低處會被站名標籤蓋住、拱下的矮牆被站前建物擋住，所以掛到玻璃拱面放得下的最高處：拱的鋼構下緣在中軸約離地 30.7 公尺，減 0.5 公尺間隔、減花圈外圈半徑 3.22（1.34×2.4）
 'zuoying-complex-v1':{web:{dx:-8}},   // 站體外框的中線偏右，入口雨棚的中線在左邊 8 公尺
 'tainan-hsr-v1':{web:{axis:'peak'}},   // 原本躲在下客雨棚底下；大廳玻璃正面的中線就是屋頂最高點
};
// 站房每個三角形（轉正之後的座標）丟給 fn(A,B,C)。Blender 建物共用一份頂點、各部件用 drawRange 分段。
function eachTriangle(model,rot,fn) {
 const m = new THREE.Matrix4(),A = new THREE.Vector3(),B = new THREE.Vector3(),C = new THREE.Vector3();model.updateMatrixWorld(true);
 model.traverse(o => {
  if (!o.isMesh || !o.visible) return;m.multiplyMatrices(rot,o.matrixWorld);
  const p = o.geometry.getAttribute('position'),idx = o.geometry.index,r = o.geometry.drawRange,n = idx ? idx.count : p.count,a = Math.max(0,r.start),b = Math.min(n,r.start + r.count);
  const at = i => idx ? idx.getX(i) : i;
  for (let i = a;i + 2 < b;i += 3) {A.fromBufferAttribute(p,at(i)).applyMatrix4(m);B.fromBufferAttribute(p,at(i + 1)).applyMatrix4(m);C.fromBufferAttribute(p,at(i + 2)).applyMatrix4(m);fn(A,B,C);}
 });
}
// 正面線：每 2 公尺一層高度（取那層中間的水平面），中心線左右 halfW 公尺內，站房切面最前面（y 最小）在哪。
function frontProfile(model,rot,cx,halfW,G,top) {
 const rows = [];for (let z = G;z < top;z += 2) rows.push(Infinity);
 const cut = (P,Q,zc,out) => {if ((P.z - zc) * (Q.z - zc) > 0 || P.z === Q.z) return;const t = (zc - P.z) / (Q.z - P.z);out.push([P.x + (Q.x - P.x) * t,P.y + (Q.y - P.y) * t]);};
 eachTriangle(model,rot,(A,B,C) => {
  const lo = Math.min(A.z,B.z,C.z),hi = Math.max(A.z,B.z,C.z),k0 = Math.max(0,Math.ceil((lo - G - 1) / 2)),k1 = Math.min(rows.length - 1,Math.floor((hi - G - 1) / 2));
  for (let k = k0;k <= k1;k++) {
   const zc = G + k * 2 + 1,pts = [];cut(A,B,zc,pts);cut(B,C,zc,pts);cut(C,A,zc,pts);if (pts.length < 2) continue;
   // 切出來的線段只留中心線左右 halfW 內那一段，取那段最前面的 y。
   let [[x0,y0],[x1,y1]] = pts;if (x0 > x1) [x0,y0,x1,y1] = [x1,y1,x0,y0];
   const xa = Math.max(x0,cx - halfW),xb = Math.min(x1,cx + halfW);if (xa > xb) continue;
   const y = x1 === x0 ? Math.min(y0,y1) : Math.min(y0 + (y1 - y0) * (xa - x0) / (x1 - x0),y0 + (y1 - y0) * (xb - x0) / (x1 - x0));
   if (y < rows[k]) rows[k] = y;
  }
 });
 return rows;
}
// 站房最高那一點（轉正之後）的 x。
function peakX(model,rot) {let x = 0,z = -Infinity;eachTriangle(model,rot,(...T) => {for (const P of T) if (P.z > z) {z = P.z;x = P.x;}});return x;}
// 某一點上空有沒有站房（樹不能種在屋簷或天棚底下）：中心與四周 r 公尺的五個點，有沒有落在離地 1～h 公尺之間某個三角形的正下方。
function covered(model,rot,x,y,r,G,h) {
 const pts = [[x,y],[x + r,y],[x - r,y],[x,y + r],[x,y - r]];let hit = false;
 const side = (ax,ay,bx,by,px,py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
 eachTriangle(model,rot,(A,B,C) => {
  if (hit || Math.max(A.z,B.z,C.z) < G + 1 || Math.min(A.z,B.z,C.z) > G + h) return;
  for (const [px,py] of pts) {const d1 = side(A.x,A.y,B.x,B.y,px,py),d2 = side(B.x,B.y,C.x,C.y,px,py),d3 = side(C.x,C.y,A.x,A.y,px,py);
   if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) {hit = true;return;}}
 });
 return hit;
}
// 花圈外圈（甜甜圈加鈴鐺）是半徑參數的幾倍。
const WREATH_R = 1.34;
// 樹圍：廣場大樹最下層樹冠的半徑（高 10.9 的樹是 3.3＋燈串 .1，跟著樹高縮放）再留 2 公尺。
export const treeRadius = th => th * 3.4 / 10.9 + 2;
// 圓（x,y,r）碰不碰到多邊形（[[x,y],…]，頭尾不用重複）：圓心在裡面，或離任一邊不到 r。
export function circleHitsRing(ring,x,y,r) {
 let inside = false;
 for (let i = 0,j = ring.length - 1;i < ring.length;j = i++) {
  const [ax,ay] = ring[j],[bx,by] = ring[i];
  if ((by > y) !== (ay > y) && x < (ax - bx) * (y - by) / (ay - by) + bx) inside = !inside;
  const dx = bx - ax,dy = by - ay,L = dx * dx + dy * dy,t = L ? Math.max(0,Math.min(1,((x - ax) * dx + (y - ay) * dy) / L)) : 0;
  if (Math.hypot(ax + dx * t - x,ay + dy * t - y) < r) return true;
 }
 return inside;
}
// 別座站房的網格在 frame 座標裡的地面投影：高出地面 1 公尺以上的三角形，[{ring,x0,y0,x1,y1}]（同一格圖磚裡的捷運出入口、隔壁的站房）。
export function modelFootprint(model,frame,G) {
 const out = [];
 eachTriangle(model,frame,(A,B,C) => {
  if (Math.max(A.z,B.z,C.z) < G + 1) return;
  out.push({ring:[[A.x,A.y],[B.x,B.y],[C.x,C.y]],x0:Math.min(A.x,B.x,C.x),y0:Math.min(A.y,B.y,C.y),x1:Math.max(A.x,B.x,C.x),y1:Math.max(A.y,B.y,C.y)});
 });
 return out;
}
// model：站房網格；bearing：站區預設鏡頭的方位角（度），站房正面朝鏡頭那側。
// frame：把 model 的世界座標換成「公尺、+x 東、+y 北、+z 上」的矩陣（舊地景 station-layer 的場景本來就是，不用給；新地景的 y 朝上，要給）；
// ground：那個座標裡的地面高（不給就用 model.position.z）；center：站房本體的中心 [x,y]（frame 的座標，不給就用整座模型含月台的外框中心）。
// blocked(x,y,r,th)：frame 座標裡圓心 (x,y)、樹圍半徑 r、高 th 的樹種得下嗎（新地景給圖磚裡的建物外框、車道、鐵軌與別座站房；舊地景給 3D 建物圖層；不給就只避開站房自己）。
// onTrack(x,y,z,R,theta)：frame 座標裡圓心 (x,y,z)、外圈半徑 R、面朝 theta 轉正後 −y 的花圈會不會卡在軌道上；會就回傳那段軌道的方位角（不掛花圈，記在 report.wreathTrack），不會回 null。place.tree 給 false＝不種樹；place.wall＝花圈正後方要有牆才掛。
// 回傳合併好的幾何（同一個座標、z 以地面為 0）與找到的位置（report.treeAt 是 frame 座標、report.treeR 是樹圍半徑）。
export function decorateMapStation(model,{id,bearing = 0,place = MAP_PLACE[id] || {},frame = null,ground = null,center = null,blocked = null,onTrack = null}) {
 const kit = createStationKit({glow:false}),root = new THREE.Group(),G = ground ?? model.position.z;
 // 把站房轉成「正面朝 −y」：正面朝向＝鏡頭在的那一側（bearing 的反方向）。
 const b = (place.front ?? bearing + 180) * Math.PI / 180,ux = Math.sin(b),uy = Math.cos(b),theta = -Math.PI / 2 - Math.atan2(uy,ux);
 const rot = new THREE.Matrix4().makeRotationZ(theta);if (frame) rot.multiply(frame);
 const box = new THREE.Box3();eachTriangle(model,rot,(A,B,C) => {box.expandByPoint(A);box.expandByPoint(B);box.expandByPoint(C);});
 const cx = (place.x ?? (place.axis === 'peak' ? peakX(model,rot) : center ? Math.cos(theta) * center[0] - Math.sin(theta) * center[1] : (box.min.x + box.max.x) / 2)) + (place.dx || 0),top = box.max.z,rows = frontProfile(model,rot,cx,8,G,top);
 const front = Math.min(...rows.filter(Number.isFinite));
 const report = {id,front:+front.toFixed(1),height:+(top - G).toFixed(1)};
 if (Number.isFinite(front)) {
  // 花圈：最前面那一層牆（離最前緣 4 公尺內）的六成高、介於 3～14 公尺，貼在那個高度的牆面上；平房小站的花圈跟著牆高縮小（半徑 1.2～2.4 公尺）。
  let wallTop = G;rows.forEach((y,k) => {if (y < front + 4) wallTop = Math.max(wallTop,G + k * 2 + 2);});
  const wr = Math.max(1.2,Math.min(2.4,(wallTop - G) * .22)),z = G + (place.z ?? Math.max(3,Math.min(14,(wallTop - G) * .6)));
  const row = Math.floor((z - G) / 2);let wy = (place.z != null ? frontProfile(model,rot,cx,wr,G,top) : rows)[row];
  if (place.wall && !(frontProfile(model,rot,cx,wr / 2,G,top)[row] < wy + 4)) wy = Infinity;   // 圓心左右半個半徑內、後方 4 公尺內（門廊深度，同 wallTop）沒有牆＝掛在站體外的半空中
  const wf = wy - .4,hit = place.wreath !== false && Number.isFinite(wy) ? onTrack?.(Math.cos(theta) * cx + Math.sin(theta) * wf,-Math.sin(theta) * cx + Math.cos(theta) * wf,z,wr * WREATH_R,theta) ?? null : null;
  if (hit !== null) report.wreathTrack = hit;
  else if (place.wreath !== false && Number.isFinite(wy)) {kit.facadeWreath(root,[cx,wy - .4,z],wr);report.wreath = [+cx.toFixed(1),+(wy - .4).toFixed(1),+(z - G).toFixed(1)];}
  // 樹：正面前方 16 公尺、中心線右邊 22 公尺（不擋正門）；那裡上空有站房（雨棚、天棚）或樹圍碰到別的建物（blocked）就換左邊、再往前。
  // 八處都不行就照同樣八個方向往外 1.5、2 倍再找；還是不行就把樹縮成 3/4、1/2 重找一輪；都不行這座不種樹（花圈照掛）。
  // 樹高跟著站房：平房小站 16 公尺、大站最高 30；地下站出入口旁 7 公尺。樹越大離站房越遠，上空有站房的位置要避開整個樹圍。
  const th0 = place.small ? 7 : Math.max(16,Math.min(30,12 + (top - G) * .4)),c = Math.cos(theta),s = Math.sin(theta);
  search: for (const th of place.tree === false ? [] : place.tree ? [th0] : [th0,th0 * .75,th0 * .5]) {
   const k = place.small ? .35 : Math.max(1,th / 18),base = th * .3,R = treeRadius(th);
   for (const m of place.tree ? [1] : [1,1.5,2]) for (const [dx,dy] of place.tree ? [place.tree] : [[22,16],[-22,16],[22,26],[-22,26],[34,20],[-34,20],[22,38],[-22,38]].map(([x,y]) => [x * k * m,y * k * m])) {
    const x = cx + dx,y = front - dy,fx = c * x + s * y,fy = -s * x + c * y;   // (fx,fy)＝轉正之前（frame）的座標
    if (!place.tree && (covered(model,rot,x,y,base,G,th) || blocked?.(fx,fy,R,th))) continue;
    kit.plazaTree(root,[x,y,G],th,{lod:'map'});
    report.tree = [+dx.toFixed(1),+dy.toFixed(1)];report.treeH = +th.toFixed(1);report.treeAt = [+fx.toFixed(2),+fy.toFixed(2)];report.treeR = +R.toFixed(1);
    break search;
   }
  }
 }
 // 轉回 frame 的方位、合併成一個網格（燈泡與星星夜裡發光），z 改成以地面為 0。
 root.rotation.z = -theta;
 const geometry = mergeOutfit(root).translate(0,0,-G);kit.dispose();
 return {geometry,report};
}
// 舊地景（station-layer.js）：同一個 scene 裡的網格，高度由呼叫端跟著站房的地面（地形開關會改）。
export function mapStationMesh(model,opts) {
 const {geometry,report} = decorateMapStation(model,opts),mesh = new THREE.Mesh(geometry,createGlowMaterial());mesh.name = 'xmas-station';mesh.position.z = model.position.z;
 return {mesh,report,update(night) {mesh.material.userData.glow.value = .25 + night * 1.6;mesh.material.userData.time.value = performance.now() / 1000;},dispose() {mesh.removeFromParent();geometry.dispose();mesh.material.dispose();}};
}
