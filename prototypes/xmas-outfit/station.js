// 聖誕車站裝（設計稿，還不是出貨碼）：在車庫場景的車站掛上可愛、稀疏的聖誕裝飾，跟列車裝用同一套零件（outfit.js）。
// 每景最多三個重點、不滿場佈置：站前一棵小聖誕樹、站房正面一個花圈、月台雨棚朝鏡頭那側一小段垂墜燈（只掛站房前那一段）。
// 位置不逐景手擺：從場景的 anchors（station、platform）出發，往場景幾何打射線找「平的空地」「正面牆」「雨棚邊」；
// 自動找不好的景在 PLACE 表裡覆寫。全景鏡頭在 −y 側，所以花圈朝 −y、燈串掛在雨棚 −y 那條邊。
import * as THREE from '../../rail-3d/vendor/three.module.js';
import {createOutfitKit,COLORS} from './outfit.js';

// 個別場景的覆寫（場景座標）：tree／wreath／platformTree 給 [x,y] 或 false（不放）；lights false＝不掛燈串；station＝改用這個點當車站。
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

// ── 零件：站前大聖誕樹（高約 2.5，約 6 公尺）、盆栽小樹、禮物盒 ──
function starGeometry(r) {const s = new THREE.Shape();for (let i = 0;i < 10;i++) {const a = Math.PI / 2 + i * Math.PI / 5,k = i % 2 ? r * .45 : r;s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k,Math.sin(a) * k);}
 const g = new THREE.ExtrudeGeometry(s,{depth:r * .3,bevelEnabled:true,bevelThickness:r * .08,bevelSize:r * .06,bevelSegments:1});g.translate(0,0,-r * .15);g.rotateX(Math.PI / 2);return g;}
function createStationKit() {
 const k = createOutfitKit(),{G,mat,add} = k,extra = [];
 const star = (() => {const g = starGeometry(1);extra.push(g);return g;})();
 const starMat = new THREE.MeshStandardMaterial({color:COLORS.gold,emissive:'#ffcf4a',emissiveIntensity:.3,roughness:.35,metalness:.3});
 G.disc = (() => {const g = new THREE.CircleGeometry(1,28);extra.push(g);return g;})();
 // 樹下的暖光（夜裡才亮）：圓盤加法混色、中心亮邊緣淡。
 const glowTex = (() => {const c = document.createElement('canvas');c.width = c.height = 64;const x = c.getContext('2d'),gr = x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,214,150,1)');gr.addColorStop(1,'rgba(255,214,150,0)');x.fillStyle = gr;x.fillRect(0,0,64,64);const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;return t;})();
 const glowMat = new THREE.MeshBasicMaterial({map:glowTex,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
 // 禮物：方盒＋十字緞帶＋頂上小蝴蝶結。
 function gift(parent,[x,y,z],[w,d,h],color,ribbon,yaw = 0) {
  const g = new THREE.Group();g.position.set(x,y,z);g.rotation.z = yaw;parent.add(g);
  add(g,G.box,mat(color,{roughness:.6}),[0,0,h / 2],[w,d,h]);add(g,G.box,mat(ribbon,{roughness:.5}),[0,0,h / 2],[w * 1.02,d * .18,h * 1.02]);add(g,G.box,mat(ribbon,{roughness:.5}),[0,0,h / 2],[w * .18,d * 1.02,h * 1.02]);
  k.bow(g,[0,0,h + Math.min(w,d) * .12],Math.min(w,d) * .32,'+z',ribbon);return g;}
 // 聖誕樹：三層圓錐、頂上金星、幾顆彩球、幾顆會亮的小燈泡；gifts＝底下放禮物；pot＝盆栽（月台上那棵）。
 function xmasTree(parent,[x,y,z],h = 2.5,{gifts = false,pot = false,yaw = 0} = {}) {
  const g = new THREE.Group();g.position.set(x,y,z);g.rotation.z = yaw;g.scale.setScalar(h / 2.5);parent.add(g);
  let base = 0;
  if (pot) {add(g,G.cyl,mat(COLORS.red,{roughness:.55}),[0,0,.28],[.5,.5,.56]);add(g,G.ring,mat(COLORS.white),[0,0,.54],[.5,.5,.5]);base = .5;}
  else add(g,G.cyl,mat('#8a5a3a'),[0,0,.2],[.16,.16,.4]);
  const tiers = [[1.0,1.05,.32],[.78,.95,.92],[.55,.85,1.45]];
  tiers.forEach(([r,hh,zz],i) => add(g,G.cone,mat(i % 2 ? COLORS.green : COLORS.greenDark),[0,0,base + zz],[r,r,hh]));
  add(g,star,starMat,[0,0,base + 2.42],.26);   // 星星正面朝 ±y（全景鏡頭在 −y）
  // 彩球：每層錐面上幾顆，位置固定（看起來像隨手掛的）。
  const balls = [[.0,.36,.85,COLORS.red],[3.3,.4,.82,COLORS.gold],[1.6,1.02,.62,COLORS.red],[4.6,1.05,.6,COLORS.white]];
  for (const [a,zz,r,c] of balls) add(g,G.smooth,mat(c,{roughness:.3,metalness:.25}),[Math.cos(a - Math.PI / 2) * r,Math.sin(a - Math.PI / 2) * r,base + zz],.085);
  const lights = [[1.6,.55,.92],[4.8,.6,.88],[.4,1.16,.68],[3.1,1.2,.66],[2.2,1.7,.44]];
  lights.forEach(([a,zz,r],i) => k.bulb(g,[Math.cos(a - Math.PI / 2) * r,Math.sin(a - Math.PI / 2) * r,base + zz],.1,COLORS.bulbs[i % 5]));
  if (!pot) {const p = add(g,G.disc,glowMat,[0,0,.03],[2.1,2.1,1]);p.castShadow = false;p.receiveShadow = false;}
  if (gifts) {gift(g,[.75,-.78,0],[.46,.4,.36],COLORS.red,COLORS.gold,.3);gift(g,[-.62,-.85,0],[.36,.36,.42],COLORS.green,COLORS.white,-.2);gift(g,[-.05,-1.12,0],[.3,.26,.24],'#7fb6d9',COLORS.red,.1);}
  return g;}
 // 大花圈（站房正面）：朝 −y；r 是半徑。
 function facadeWreath(parent,[x,y,z],r) {const g = new THREE.Group();g.position.set(x,y,z);g.rotation.z = -Math.PI / 2;parent.add(g);k.wreath(g,[0,0,0],r,{bells:true});return g;}
 const baseUpdate = k.update;
 function update(period) {baseUpdate(period);const night = period === 'night';starMat.emissiveIntensity = night ? 1.6 : period === 'sunset' ? .8 : .3;glowMat.opacity = night ? .55 : period === 'sunset' ? .2 : 0;k.haloMat.opacity = night ? .2 : period === 'sunset' ? .08 : 0;}
 const baseDispose = k.dispose;
 function dispose() {baseDispose();extra.forEach(g => g.dispose());starMat.dispose();glowMat.dispose();glowTex.dispose();}
 return {...k,gift,xmasTree,facadeWreath,update,dispose};
}

// ── 找位置 ──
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
// 平的空地：中心＋一圈 8 點往下打，全都落在同一個高度、不是柏油或水，才算。
function flatSpot(R,x,y,r,G,{lo = .1,hi = .45,slope = .08} = {}) {
 // G＝null：不限高度（山坡、地形上的小站），只看這一圈平不平。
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
// 月台面範圍：沿中線往下打，落在月台面（±.06）上的 x 範圍。
function platformSpan(R,[px,py,pz]) {let x0 = null,x1 = null;for (let x = px - 34;x <= px + 34;x += .5) {const h = R.down(x,py,pz + .6);if (h && Math.abs(h.p.z - pz) < .08) {if (x0 == null) x0 = x;x1 = x;}}return x0 == null ? null : {x0,x1};}

// 軌道走廊：主路徑與對向路徑每 .5 取一點，樹不能種在離軌道中心 2.2 以內。
function trackPoints(world) {const pts = [];for (const p of [world.path,world.opposingPath]) {if (!p?.sample) continue;const a = p.trackStart ?? 0,L = p.trackLength ?? p.length;for (let s = a;s <= a + L;s += .5) {const q = p.sample(s);pts.push([q.x,q.y]);}}return pts;}
const clearOf = (pts,x,y,r) => pts.every(([px,py]) => (px - x) ** 2 + (py - y) ** 2 > (2.2 + r) ** 2);

export function decorateScene(world,sceneId,{place = PLACE[sceneId] || {}} = {}) {
 const t0 = performance.now(),R = caster(world.group),kit = createStationKit(),group = new THREE.Group();group.name = 'xmas-station';
 const val = v => typeof v === 'function' ? v(world) : v,tracks = trackPoints(world);
 const report = {scene:sceneId,targets:R.count},A = val(place.station) || world.anchors?.station,P = val(place.platform) || world.anchors?.platform;
 const tr = (place.treeH ?? 2.6) * .42,treeAt = ([x,y],G,o) => {const z = flatSpot(R,x,y,tr,G,o);return z !== false && clearOf(tracks,x,y,tr) ? [x,y,z] : null;};
 if (A) {
  report.station = A.map(v => +v.toFixed(2));
  const G = place.ground ?? groundNear(R,A) ?? A[2] - 1.5;report.ground = +G.toFixed(2);
  const F = place.wreath === false && place.tree ? null : facade(R,A,G);report.facade = F && {y:+F.y.toFixed(2),top:+F.top.toFixed(2)};
  // 花圈：正面牆上、門口上方。矮站房掛在樓高六成；高的站房（捷運站廳、大站）掛在牆頂下 .6，才不會被入口雨棚擋住。
  // 掛的高度再打一次水平射線，貼在那個高度真正的牆面上（上下層不一定齊）。
  if (place.wreath !== false) {
   let w = Array.isArray(val(place.wreath)) ? val(place.wreath) : null;
   if (!w && F) {const tall = F.top - G > 2.4,z = tall ? F.top - .6 : G + Math.max(1.0,(F.top - G) * .62),h = R.first([A[0],A[1] - 40,z],[0,1,0]);
    const y = h && h.p.y > F.y - 1.5 && h.p.y < F.y + 3 ? h.p.y : F.y;w = [A[0],y - .07,z];}
   if (w) {kit.facadeWreath(group,w,.5);report.wreath = w.map(v => +v.toFixed(2));}
  }
  // 站前聖誕樹：正面牆前方 1.6～7、左右 2～10 之間找平地（不在軌道上），偏好站房斜前方，不擋正門與花圈。
  if (place.tree !== false) {
   let spot = null;const t = val(place.tree),near = val(place.near);
   if (Array.isArray(t)) spot = [t[0],t[1],t[2] ?? R.down(t[0],t[1])?.p.z ?? G];
   else if (near) {for (let r = 0;r <= 8 && !spot;r += .5) for (let k = 0,n = Math.max(1,Math.round(r * 4));k < n && !spot;k++) {const a = k * 2 * Math.PI / n;spot = treeAt([near[0] + Math.cos(a) * r,near[1] + Math.sin(a) * r],near[2] ?? null,{slope:.16});}}
   else {
    const fy = F ? F.y : A[1],cand = [];
    for (let dy = 1.6;dy <= 7.01;dy += .6) for (let dx = 2;dx <= 10.01;dx += .6) for (const sx of [1,-1]) cand.push([A[0] + sx * dx,fy - dy,Math.abs(dx - 3.5) + Math.abs(dy - 2.4) * .8 + (sx < 0 ? .3 : 0)]);
    cand.sort((a,b) => a[2] - b[2]);
    for (const c of cand) if ((spot = treeAt(c,G))) break;
   }
   if (spot) {kit.xmasTree(group,spot,place.treeH ?? 2.6);report.tree = spot.map(v => +v.toFixed(2));}
  }
 }
 if (P) {
  // 月台：雨棚 −y 那條邊、站房前那一段掛一小串垂墜燈（最多五段、每段一顆）。
  if (place.lights !== false) {
   const C = canopyEdge(R,P);report.canopy = C && {x0:C.x0,x1:C.x1,y:+C.y.toFixed(2),z:+C.z.toFixed(2)};
   const step = 3.2,n = C ? Math.min(5,Math.floor((C.x1 - C.x0 - 1) / step)) : 0;
   if (n >= 2) {const half = n * step / 2,cx = Math.max(C.x0 + .5 + half,Math.min(C.x1 - .5 - half,A ? A[0] : (C.x0 + C.x1) / 2)),a0 = cx - half;
    for (let i = 0;i < n;i++) {const a = a0 + i * step,b = a + step;kit.swag(group,[a,C.y - .05,C.z - .06],[b,C.y - .05,C.z - .06],.3,.13,1,i);}}
  }

 }
 report.ms = Math.round(performance.now() - t0);
 return {group,update:(period) => kit.update(period),dispose() {group.removeFromParent();kit.dispose();},report};
}
