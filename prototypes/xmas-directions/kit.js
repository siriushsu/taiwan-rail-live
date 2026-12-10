// 聖誕島「參考方向小樣」的共用零件。原型，不是出貨碼：挑定方向之後才往正式場景寫。
// 用法見同資料夾 README.md。這支被當成車庫場景模組的鄰檔載入（/rail-3d/garage-scenes/xmas-proto-kit.js），所以 three 的路徑照場景模組寫。
// 座標 z 朝上；單位同車庫場景（列車車寬 1.25）。島一律照「長 72」做，要小的整組縮（方向 B）。
import * as THREE from '../vendor/three.module.js';

export const THEMES = {
 day:{background:'#dfe9ee',sun:'#fff4dc',ambient:'#cfe1ee',ground:'#8f9a7c',power:3.0,exposure:1.02,sunPos:[-45,-60,80],glow:0},
 sunset:{background:'#f0cdb0',sun:'#ffa565',ambient:'#d9b8b4',ground:'#6f6a66',power:2.5,exposure:.95,sunPos:[-77,-64,26],glow:.6},
 night:{background:'#101b2c',sun:'#8fb0dc',ambient:'#566f95',ground:'#1f2733',power:.8,exposure:.84,sunPos:[40,-60,70],glow:1}
};

// ── 平面多邊形小工具（點是 [x,y]） ──
export const poly = {
 area(p) {let a = 0;for (let i = 0;i < p.length;i++) {const [x1,y1] = p[i],[x2,y2] = p[(i + 1) % p.length];a += x1 * y2 - x2 * y1;}return a / 2;},
 inside(p,x,y) {let c = false;for (let i = 0,j = p.length - 1;i < p.length;j = i++) {const [xi,yi] = p[i],[xj,yj] = p[j];if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;}return c;},
 dist(p,x,y) {let d = 1e9;for (let i = 0;i < p.length;i++) {const [x1,y1] = p[i],[x2,y2] = p[(i + 1) % p.length],dx = x2 - x1,dy = y2 - y1,t = Math.max(0,Math.min(1,((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1))),ex = x1 + dx * t - x,ey = y1 + dy * t - y;d = Math.min(d,ex * ex + ey * ey);}return Math.sqrt(d);},
 // 往外推 d（負的往內縮）：每個點沿自己的法線走。輪廓夠圓滑才能這樣做。
 offset(p,d) {const s = Math.sign(poly.area(p)) || 1,n = p.length;return p.map(([x,y],i) => {const [ax,ay] = p[(i + n - 1) % n],[bx,by] = p[(i + 1) % n],tx = bx - ax,ty = by - ay,l = Math.hypot(tx,ty) || 1;return [x + ty / l * d * s,y - tx / l * d * s];});},
 smooth(pts,n) {const c = new THREE.CatmullRomCurve3(pts.map(([x,y]) => new THREE.Vector3(x,y,0)),true,'centripetal');return c.getSpacedPoints(n).slice(0,n).map(v => [v.x,v.y]);},
 chaikin(p) {const o = [];for (let i = 0;i < p.length;i++) {const [x1,y1] = p[i],[x2,y2] = p[(i + 1) % p.length];o.push([x1 * .75 + x2 * .25,y1 * .75 + y2 * .25],[x1 * .25 + x2 * .75,y1 * .25 + y2 * .75]);}return o;},
 resample(p,n) {const acc = [0];for (let i = 0;i < p.length;i++) {const [x1,y1] = p[i],[x2,y2] = p[(i + 1) % p.length];acc.push(acc[i] + Math.hypot(x2 - x1,y2 - y1));}
  const L = acc[p.length],o = [];let k = 0;for (let i = 0;i < n;i++) {const s = L * i / n;while (acc[k + 1] < s) k++;const t = (s - acc[k]) / (acc[k + 1] - acc[k] || 1),[x1,y1] = p[k],[x2,y2] = p[(k + 1) % p.length];o.push([x1 + (x2 - x1) * t,y1 + (y2 - y1) * t]);}return o;},
 relax(p) {const n = p.length;return p.map(([x,y],i) => {const [ax,ay] = p[(i + n - 1) % n],[bx,by] = p[(i + 1) % n];return [ax * .25 + x * .5 + bx * .25,ay * .25 + y * .5 + by * .25];});},
 minRadius(p,k = 5) {let r = 1e9;const n = p.length;for (let i = 0;i < n;i++) {const [ax,ay] = p[(i + n - k) % n],[bx,by] = p[i],[cx,cy] = p[(i + k) % n],a = Math.hypot(bx - ax,by - ay),b = Math.hypot(cx - bx,cy - by),c = Math.hypot(cx - ax,cy - ay),s = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;if (s > 1e-9) r = Math.min(r,a * b * c / (4 * s));}return r;},
 shape(p) {const s = new THREE.Shape();p.forEach(([x,y],i) => i ? s.lineTo(x,y) : s.moveTo(x,y));s.closePath();return s;},
 roundRect(w,d,r,cx = 0,cy = 0,seg = 10) {const o = [];for (const [sx,sy,a0] of [[1,-1,-Math.PI / 2],[1,1,0],[-1,1,Math.PI / 2],[-1,-1,Math.PI]])for (let i = 0;i <= seg;i++) {const a = a0 + i / seg * Math.PI / 2;o.push([cx + sx * (w / 2 - r) + Math.cos(a) * r,cy + sy * (d / 2 - r) + Math.sin(a) * r]);}return o;}
};

// 閉合折線 → 車庫要的路徑 {sample(s)→{x,y,z,heading}, length}。z 是軌頂。
export function makePath(pts,z) {
 const n = pts.length,acc = [0];for (let i = 0;i < n;i++) {const [x1,y1] = pts[i],[x2,y2] = pts[(i + 1) % n];acc.push(acc[i] + Math.hypot(x2 - x1,y2 - y1));}
 const L = acc[n];
 function sample(s) {s = ((s % L) + L) % L;let lo = 0,hi = n;while (hi - lo > 1) {const mid = (lo + hi) >> 1;if (acc[mid] <= s) lo = mid;else hi = mid;}
  const t = (s - acc[lo]) / (acc[lo + 1] - acc[lo] || 1),[x1,y1] = pts[lo],[x2,y2] = pts[(lo + 1) % n];return {x:x1 + (x2 - x1) * t,y:y1 + (y2 - y1) * t,z,heading:Math.atan2(y2 - y1,x2 - x1)};}
 // 離 (x,y) 最近的那一點在路徑上的位置
 function nearest(x,y) {let best = 0,d = 1e9;for (let i = 0;i < n;i++) {const e = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;if (e < d) {d = e;best = i;}}return acc[best];}
 return {sample,nearest,length:L,points:pts,outward:poly.area(pts) < 0 ? 1 : -1};
}
// 繞著輪廓外圍 gap 遠的一圈，磨到最小半徑夠大（列車轉得過去）。
export function loopAround(outline,{gap = 4.5,minR = 8,n = 420} = {}) {
 let g = gap,pts;
 for (let round = 0;round < 5;round++) {
  pts = poly.resample(poly.offset(outline,g),n);
  for (let it = 0;it < 900 && poly.minRadius(pts) < minR;it++) pts = poly.resample(poly.relax(pts),n);
  const clear = Math.min(...pts.map(([x,y]) => poly.dist(outline,x,y)));
  if (clear >= gap * .72) break;g += gap * .72 - clear + .2;
 }
 return pts;
}
// 島照「長 72」做好之後整組縮到 len（車庫裡三節列車長 12.86，島長取 3～4 倍）。回傳縮過的輪廓、經緯度換算與繞島軌道。
// 燈泡在縮之前先放大 1/F 倍，縮完跟軌道邊的燈一樣大；軌道、外島、漁船不縮（跟列車同比例）。
export function smallIsland(build,{len = 46,gap = 4.2,minR = 8,z = 0} = {}) {
 const F = len / 72,ik = createKit({bulb:1 / F}),isl = build(ik);ik.commit();ik.group.scale.setScalar(F);ik.group.position.z = z;
 const outline = isl.outline.map(([x,y]) => [x * F,y * F]),ll = (lon,lat) => isl.ll(lon,lat).map(v => v * F),loop = loopAround(outline,{gap,minR});
 const xs = loop.map(p => p[0]),ys = loop.map(p => p[1]),box = [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 return {F,ik,isl,outline,ll,loop,box,center:[(box[0] + box[2]) / 2,(box[1] + box[3]) / 2]};
}
// 繞島軌道外側 d 遠、軌道上 s 那一點的位置（外島、漁船用）
export function beside(path,s,d) {const q = path.sample(s),o = path.outward * d;return [q.x - Math.sin(q.heading) * o,q.y + Math.cos(q.heading) * o];}
// 等值線：f 是 nx×ny 的格點值，回傳 level 那一圈圈的閉合折線。
export function isoLoops(f,nx,ny,x0,y0,step,level) {
 const P = new Map(),adj = new Map(),v = (i,j) => f[j * nx + i] - level;
 const pt = (key,ax,ay,bx,by,va,vb) => {if (!P.has(key)) {const t = va / (va - vb);P.set(key,[x0 + (ax + (bx - ax) * t) * step,y0 + (ay + (by - ay) * t) * step]);}return key;};
 const link = (a,b) => {if (!adj.has(a)) adj.set(a,[]);if (!adj.has(b)) adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a);};
 for (let j = 0;j < ny - 1;j++) for (let i = 0;i < nx - 1;i++) {
  const a = v(i,j),b = v(i + 1,j),c = v(i + 1,j + 1),d = v(i,j + 1),code = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);if (!code || code === 15) continue;
  const B = () => pt(`h${i},${j}`,i,j,i + 1,j,a,b),R = () => pt(`v${i + 1},${j}`,i + 1,j,i + 1,j + 1,b,c),T = () => pt(`h${i},${j + 1}`,i,j + 1,i + 1,j + 1,d,c),Lf = () => pt(`v${i},${j}`,i,j,i,j + 1,a,d);
  switch (code) {case 1:case 14:link(Lf(),B());break;case 2:case 13:link(B(),R());break;case 3:case 12:link(Lf(),R());break;case 4:case 11:link(R(),T());break;case 6:case 9:link(B(),T());break;case 7:case 8:link(Lf(),T());break;case 5:link(Lf(),T());link(B(),R());break;case 10:link(Lf(),B());link(R(),T());break;}
 }
 const loops = [],seen = new Set();
 for (const start of adj.keys()) {if (seen.has(start)) continue;const loop = [];let cur = start,prev = null;
  while (cur && !seen.has(cur)) {seen.add(cur);loop.push(P.get(cur));const next = adj.get(cur).find(k => k !== prev && !seen.has(k));prev = cur;cur = next;}
  if (loop.length >= 8) loops.push(loop);}
 return loops;
}

const BED = .22,RAIL = .40,RAIL_H = .12,RAIL_W = .10,GAUGE = .46,TIE = .42;   // 軌道斷面同其他車庫場景
const based = g => {g.computeBoundingBox();g.translate(0,0,-g.boundingBox.min.z);return g;};

// ── 一套零件箱：同形同色的東西合成一批；燈泡另外一批（夜裡才有光暈） ──
export function createKit({bulb: bulbK = 1} = {}) {
 const group = new THREE.Group(),geos = new Set(),mats = new Set(),cache = new Map(),batches = new Map(),glowMats = [],bulbs = [],halos = [],beams = [];
 const geo = g => (geos.add(g),g),zup = g => geo(based(g.rotateX(Math.PI / 2)));
 // 幾何一律「底在 z=0」：放東西時位置就是它站的地方。
 const G = {
  box:geo(based(new THREE.BoxGeometry(1,1,1))),cyl:zup(new THREE.CylinderGeometry(1,1,1,14)),taper:zup(new THREE.CylinderGeometry(.78,1,1,14)),
  cone:zup(new THREE.ConeGeometry(1,1,12)),dome:zup(new THREE.SphereGeometry(1,12,5,0,Math.PI * 2,0,Math.PI / 2)),ball:geo(new THREE.IcosahedronGeometry(1,1)),
  pyr:zup(new THREE.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI / 4)),                    // 四角錐，底邊 1
  tier:zup(new THREE.CylinderGeometry(Math.SQRT1_2,Math.SQRT1_2 * .76,1,4).rotateY(Math.PI / 4)), // 上寬下窄的斗，上緣邊長 1
  prism:geo(based(new THREE.CylinderGeometry(1,1,1,3).scale(1 / Math.sqrt(3),1,1 / 1.5)))      // 三角柱（屋頂）：長軸 y、寬 1、高 1
 };
 const mat = (color,extra = {}) => {const key = color + JSON.stringify(extra);let m = cache.get(key);if (!m) {m = new THREE.MeshStandardMaterial({color,roughness:.86,flatShading:true,...extra});mats.add(m);cache.set(key,m);}return m;};
 // 夜裡會亮的面（窗、燈籠）：亮度照時段開。
 const lit = (color,glow = color,k = 1.4) => {const key = 'lit' + color + glow + k;let m = cache.get(key);if (!m) {m = new THREE.MeshStandardMaterial({color,roughness:.7,flatShading:true,emissive:glow,emissiveIntensity:0});m.userData.k = k;mats.add(m);glowMats.push(m);cache.set(key,m);}return m;};
 const put = (g,m,pos,scale,rot = [0,0,0]) => {let by = batches.get(g);if (!by) batches.set(g,by = new Map());let l = by.get(m);if (!l) by.set(m,l = []);l.push([pos,scale,rot]);};
 const bulb = (x,y,z,color = '#ffd9a0',r = .16) => bulbs.push([x,y,z,color,r * bulbK]);
 // 一件小物自己的座標：原點、放大倍數、繞 z 轉。P(幾何, 材質, 位置, 大小, 轉角)。
 const local = (ox,oy,oz,s = 1,rz = 0) => {const c = Math.cos(rz),n = Math.sin(rz),at = (x,y,z) => [ox + (x * c - y * n) * s,oy + (x * n + y * c) * s,oz + z * s];
  const P = (g,m,p,[sx,sy,sz],[rx = 0,ry = 0,r = 0] = []) => put(g,m,at(...p),[sx * s,sy * s,sz * s],[rx,ry,r + rz]);
  P.bulb = (x,y,z,color,r = .16) => bulb(...at(x,y,z),color,r * s);P.at = at;P.s = s;return P;};
 const mesh = (g,m,name) => {const o = new THREE.Mesh(geo(g),m);o.castShadow = o.receiveShadow = true;o.userData.skipCoplanar = true;if (name) o.name = name;group.add(o);return o;};
 // 輪廓往上長 h；bevel＝上緣磨圓（黏土感）。m 給 [頂面, 側面] 就分兩種材質（木片的切邊）。
 function extrude(pts,z0,h,m,{bevel = 0,name} = {}) {
  const g = new THREE.ExtrudeGeometry(poly.shape(pts),bevel ? {depth:h - bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:3} : {depth:h,bevelEnabled:false});
  const o = mesh(g,m,name);o.position.z = z0;return o;
 }
 // 沿路徑拉一條帶子。parts：[[左右位置1, 高1, 左右位置2, 高2], …]，由右往左寫，面才朝外。高度是相對軌頂。
 function ribbon(path,parts,m,s0 = 0,s1 = path.length,step = .5) {
  const n = Math.max(2,Math.round((s1 - s0) / step)),v = [],idx = [];
  for (const [o1,z1,o2,z2] of parts) {const b = v.length / 3;
   for (let i = 0;i <= n;i++) {const q = path.sample(s0 + (s1 - s0) * i / n),sx = -Math.sin(q.heading),cx = Math.cos(q.heading);v.push(q.x + sx * o1,q.y + cx * o1,q.z + z1,q.x + sx * o2,q.y + cx * o2,q.z + z2);
    if (i < n) {const k = b + i * 2;idx.push(k,k + 2,k + 1,k + 1,k + 2,k + 3);}}}
  const g = new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m);
 }
 // 軌道：道碴、木枕、鋼軌。wall＝{h, color, lights}：把軌道墊在海堤上（海面在軌頂下 RAIL+h）；bridges＝[[s0,s1],…] 那幾段改成小鐵橋。
 function track(path,{wall = null,bridges = []} = {}) {
  const ballast = mat('#6f695f'),sleeper = mat('#74654f'),steel = mat('#a3acad',{metalness:.6,roughness:.34}),web = mat('#6e6259'),top = -RAIL;
  ribbon(path,[[-1.18,top - .04,-.9,top + BED],[-.9,top + BED,.9,top + BED],[.9,top + BED,1.18,top - .04]],ballast);
  for (let s = 0;s < path.length - TIE / 2;s += TIE) {const q = path.sample(s);put(G.box,sleeper,[q.x,q.y,q.z + top + BED - .04],[.18,1.4,.10],[0,0,q.heading]);}
  ribbon(path,[-GAUGE,GAUGE].map(o => [o - RAIL_W / 2,0,o + RAIL_W / 2,0]),steel);
  ribbon(path,[-GAUGE,GAUGE].flatMap(o => [[o - RAIL_W / 2,-RAIL_H,o - RAIL_W / 2,0],[o + RAIL_W / 2,0,o + RAIL_W / 2,-RAIL_H]]),web);
  if (!wall) return;
  const {h,color = '#bdb6a6'} = wall,stone = mat(color),w = 1.5,sl = .6,cuts = [...bridges].sort((a,b) => a[0] - b[0]),ranges = [];let from = 0;
  for (const [a,b] of cuts) {if (a > from) ranges.push([from,a]);from = b;}if (from < path.length) ranges.push([from,path.length]);
  for (const [a,b] of ranges) ribbon(path,[[-w - sl,top - h,-w,top],[-w,top,w,top],[w,top,w + sl,top - h]],stone,a,b);
  const iron = mat(wall.bridge || '#b4533f'),pier = mat('#a9a69b'),deck = mat('#5c5f60');
  for (const [a,b] of cuts) {
   ribbon(path,[[-1.3,top - .3,-1.3,top],[-1.3,top,1.3,top],[1.3,top,1.3,top - .3]],deck,a,b);
   const n = Math.max(2,Math.round((b - a) / 1.7)),p = (b - a) / n,hyp = Math.hypot(p,1.5),pitch = Math.atan2(1.5,p);
   for (let i = 0;i <= n;i++) {const q = path.sample(a + i * p),sx = -Math.sin(q.heading),cx = Math.cos(q.heading);
    for (const o of [-1.3,1.3]) put(G.box,iron,[q.x + sx * o,q.y + cx * o,q.z + top],[.14,.14,1.6],[0,0,q.heading]);
    if (i % Math.max(1,Math.round(n / 2)) === 0) put(G.box,pier,[q.x,q.y,q.z + top - h],[1.1,2.5,h - .3],[0,0,q.heading]);
    if (i === n) break;const c = path.sample(a + (i + .5) * p),tx = -Math.sin(c.heading),ty = Math.cos(c.heading);
    for (const o of [-1.3,1.3]) {put(G.box,iron,[c.x + tx * o,c.y + ty * o,c.z + top + 1.5],[p + .14,.16,.16],[0,0,c.heading]);
     put(G.box,iron,[c.x + tx * o,c.y + ty * o,c.z + top + .75],[hyp,.1,.1],[0,(i % 2 ? 1 : -1) * pitch,c.heading]);}
    put(G.box,iron,[c.x,c.y,c.z + top + 1.5],[.12,2.6,.12],[0,0,c.heading]);}
  }
  if (wall.lights) {const colors = wall.lights;let i = 0;for (const [a,b] of ranges) for (let s = a + 1;s < b - 1;s += 2.1) {const q = path.sample(s),sx = -Math.sin(q.heading),cx = Math.cos(q.heading),o = i % 2 ? 1.62 : -1.62;bulb(q.x + sx * o,q.y + cx * o,q.z + top + .14,colors[i++ % colors.length],.14);}}
 }
 // 燈塔的光束：兩片扁長的三角，夜裡慢慢轉。
 function beam([x,y,z],len = 15) {
  const g = geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,len,-1.2,0,len,1.2,0,0,0,0,-len,1.2,0,-len,-1.2,0],3));
  const m = new THREE.MeshBasicMaterial({color:'#fff1b8',transparent:true,opacity:.16,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});mats.add(m);
  const o = new THREE.Mesh(g,m);o.position.set(x,y,z);o.userData.skipCoplanar = true;group.add(o);beams.push(o);
 }
 function commit() {
  const d = new THREE.Object3D();d.rotation.order = 'ZYX';
  for (const [g,by] of batches) for (const [m,list] of by) {const im = new THREE.InstancedMesh(g,m,list.length);
   list.forEach(([p,s,r],i) => {d.position.set(...p);d.scale.set(...s);d.rotation.set(r[0],r[1],r[2]);d.updateMatrix();im.setMatrixAt(i,d.matrix);});im.castShadow = im.receiveShadow = true;group.add(im);}
  batches.clear();if (!bulbs.length) return;
  const c = new THREE.Color(),layer = (k,opacity) => {
   const m = opacity ? new THREE.MeshBasicMaterial({transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}) : new THREE.MeshBasicMaterial({toneMapped:false});mats.add(m);
   const im = new THREE.InstancedMesh(G.ball,m,bulbs.length);d.rotation.set(0,0,0);
   bulbs.forEach(([x,y,z,col,r],i) => {d.position.set(x,y,z);d.scale.setScalar(r * k);d.updateMatrix();im.setMatrixAt(i,d.matrix);im.setColorAt(i,c.set(col));});
   im.userData.skipCoplanar = true;im.userData.o = opacity;group.add(im);return im;};
  layer(1,0);halos.push(layer(2.3,.3),layer(4.2,.12));bulbs.length = 0;
 }
 function update(time,period) {
  const g = (THEMES[period] || THEMES.day).glow;
  for (const m of glowMats) m.emissiveIntensity = m.userData.k * g;
  for (const h of halos) {h.visible = g > 0;h.material.opacity = h.userData.o * g;}
  for (const b of beams) {b.visible = g > 0;b.rotation.z = time * .45;}
 }
 function dispose() {geos.forEach(g => g.dispose());mats.forEach(m => m.dispose());}
 return {group,G,mat,lit,put,bulb,local,mesh,extrude,ribbon,track,beam,commit,update,dispose};
}

// ── 台灣：番薯形輪廓（26 個岸邊的點磨圓）與七座山 ──
const COAST = [[121.537,25.298],[121.75,25.17],[122.00,25.01],[121.84,24.85],[121.87,24.60],[121.80,24.42],[121.63,23.98],[121.50,23.50],[121.38,23.10],[121.17,22.75],[120.90,22.35],[120.86,21.90],[120.74,21.93],[120.70,22.08],[120.60,22.37],[120.45,22.46],[120.27,22.62],[120.07,23.08],[120.12,23.45],[120.20,23.80],[120.40,24.07],[120.52,24.28],[120.72,24.62],[120.92,24.85],[121.08,25.05],[121.38,25.17]];
// [名字, 經度, 緯度, 山腳半徑, 黏土的高, 木片的層數]。參考實際哪裡高，造型是重新捏的。
const PEAKS = [['大屯',121.55,25.16,2.5,1.5,1.3],['雪山',121.25,24.42,5.0,5.2,4.6],['合歡',121.30,24.02,4.4,4.5,4.0],['玉山',120.98,23.47,5.3,6.8,5.6],['阿里山',120.74,23.52,3.1,2.9,2.0],['關山',120.95,22.98,4.2,4.3,3.6],['北大武',120.86,22.62,2.9,3.4,2.8]];
const SPINE = [[121.25,24.42],[121.30,24.02],[120.98,23.47],[120.95,22.98],[120.77,22.62]];
export function taiwan(L = 72,fat = 1.08) {
 const k = L / 377,ll = (lon,lat) => [(lon - 120.98) * 101.7 * k * fat,(lat - 23.6) * 111 * k];
 return {k,ll,outline:poly.smooth(COAST.map(([a,b]) => ll(a,b)),180),peaks:PEAKS.map(([name,lon,lat,r,h,layers]) => ({name,at:ll(lon,lat),r,h,layers}))};
}

// 方向 A、B：黏土手作感的島。沙灘一圈、草地一片、山是一顆顆圓丘（玉山頂上一點雪）。
export function clayIsland(kit,{shallow = false,ring = false} = {}) {
 const T = taiwan(),{G,mat,put,extrude} = kit,{outline,peaks,ll} = T,TOP = 1.25,grassLine = poly.offset(outline,-1.0);
 if (shallow) extrude(poly.offset(outline,1.9),0,.1,mat('#86d6dc',{flatShading:false,roughness:.5}),{bevel:.08});
 extrude(outline,0,.6,mat('#ecdcb4',{flatShading:false}),{bevel:.3});
 extrude(grassLine,0,TOP,mat('#93c872',{flatShading:false}),{bevel:.45});
 const greens = ['#5fa863','#539c5c','#6db36a'],lumps = [];let seed = 77;const rand = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
 peaks.forEach((p,i) => {
  lumps.push({x:p.at[0],y:p.at[1],r:p.r,h:p.h,c:greens[i % 3]});
  for (let j = 0;j < 2;j++) {const a = rand() * 6.28,d = p.r * (.55 + rand() * .25);lumps.push({x:p.at[0] + Math.cos(a) * d * .8,y:p.at[1] + Math.sin(a) * d,r:p.r * (.42 + rand() * .12),h:p.h * (.32 + rand() * .15),c:greens[(i + j + 1) % 3]});}
  if (p.name === '玉山') put(G.dome,mat('#fbfaf4'),[p.at[0],p.at[1],TOP + p.h * .87],[p.r * .34,p.r * .34,p.h * .19]);
 });
 for (const l of lumps) put(G.dome,mat(l.c),[l.x,l.y,TOP - .05],[l.r,l.r,l.h + .05]);
 if (ring) poly.resample(poly.offset(outline,.15),64).forEach(([x,y],i) => kit.bulb(x,y,.72,['#ffd9a0','#ff6b5a','#ffd9a0','#8fe0a0'][i % 4],.15));
 const heightAt = (x,y) => {let z = TOP;for (const l of lumps) {const q = 1 - ((x - l.x) ** 2 + (y - l.y) ** 2) / (l.r * l.r);if (q > 0) z = Math.max(z,TOP + l.h * Math.sqrt(q));}return z;};
 return {...T,grassLine,heightAt,rand,top:TOP};
}

// 方向 C：分層木雕島。高度場是「離岸多遠＋七座山＋一條脊」，每一層是一片照等高線切的木片。
export function woodIsland(kit,{t = .7,z0 = 0} = {}) {
 const T = taiwan(),{mat,extrude,bulb} = kit,{outline,peaks,ll} = T,spine = SPINE.map(([a,b]) => ll(a,b));
 const ridge = (x,y) => {let d = 1e9;for (let i = 0;i < spine.length - 1;i++) {const [x1,y1] = spine[i],[x2,y2] = spine[i + 1],dx = x2 - x1,dy = y2 - y1,u = Math.max(0,Math.min(1,((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));d = Math.min(d,Math.hypot(x1 + dx * u - x,y1 + dy * u - y));}return d;};
 const E = (x,y) => {if (!poly.inside(outline,x,y)) return -1;let m = 0;for (const p of peaks) m = Math.max(m,p.layers * (1 - ((x - p.at[0]) ** 2 + (y - p.at[1]) ** 2) / (p.r * p.r * 1.25)));
  return Math.min(poly.dist(outline,x,y) / 1.25,1.45) + m + 1.2 * Math.exp(-((ridge(x,y) / 3.4) ** 2));};
 const step = .4,x0 = -24,y0 = -40,nx = Math.ceil(50 / step),ny = Math.ceil(80 / step),f = new Float32Array(nx * ny);
 for (let j = 0;j < ny;j++) for (let i = 0;i < nx;i++) f[j * nx + i] = E(x0 + i * step,y0 + j * step);
 const edge = mat('#8b5a36',{flatShading:false}),tone = k => new THREE.Color('#d6b383').lerp(new THREE.Color('#f3e2c0'),k / 8).getStyle(),snow = mat('#fbf8ef',{flatShading:false});
 const colors = ['#ffd9a0','#ffd9a0','#ff6b5a','#ffd9a0','#8fe0a0','#ffd9a0','#7fc8ff'];let nb = 0;
 const lights = (loop,z,gap) => {const pts = poly.resample(loop,Math.max(3,Math.round(Math.abs(perimeter(loop)) / gap)));for (const [x,y] of pts) bulb(x,y,z,colors[nb++ % colors.length],.1);};
 const perimeter = p => p.reduce((s,[x,y],i) => s + Math.hypot(p[(i + 1) % p.length][0] - x,p[(i + 1) % p.length][1] - y),0);
 extrude(outline,z0,t,[mat(tone(0),{flatShading:false}),edge]);lights(outline,z0 + t + .13,3.2);
 let layers = 1;
 for (let k = 1;k <= 8;k++) {const loops = isoLoops(f,nx,ny,x0,y0,step,k).filter(l => Math.abs(poly.area(l)) > 1.2);if (!loops.length) break;layers = k + 1;
  for (const l of loops) {const p = poly.chaikin(l);extrude(p,z0 + t * k,t,[k >= 7 ? snow : mat(tone(k),{flatShading:false}),edge]);if (k % 2 === 0 || k >= 6) lights(p,z0 + t * (k + 1) + .13,3.6);}}
 const heightAt = (x,y) => z0 + t * (1 + Math.max(0,Math.floor(E(x,y))));
 let seed = 77;const rand = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
 return {...T,grassLine:poly.offset(outline,-1.6),heightAt,rand,layers,top:z0 + t};
}

// ── 招牌小物（各自的座標：原點在腳下、正面朝 −y） ──
function tree101(k,P) {
 const {G,mat,lit} = k,a = mat('#3d8f66'),b = mat('#57a978'),gold = lit('#f2cf6a','#ffcc55',1.3),ribbon = mat('#fff6e0');
 P(G.box,mat('#d9d6cc'),[0,0,0],[3.1,3.1,.5]);P(G.box,a,[0,0,.5],[1.7,1.7,1.3]);
 let z = 1.8;
 for (let i = 0;i < 8;i++) {const w = 2.1 - i * .07;P(G.tier,i % 2 ? b : a,[0,0,z],[w,w,.74]);P(G.box,gold,[0,0,z + .74],[w * .78,w * .78,.06]);
  [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([sx,sy],j) => P.bulb(sx * w * .5,sy * w * .5,z + .72,['#ff5a4d','#ffd060','#6fd3ff','#ffffff'][(i + j) % 4],.16));z += .8;}
 P(G.box,b,[0,0,z],[.9,.9,.5]);P(G.cyl,gold,[0,0,z + .5],[.09,.09,1.3]);P(G.ball,gold,[0,0,z + 1.9],[.34,.34,.34]);P.bulb(0,0,z + 1.9,'#fff3b0',.34);
 for (const [x,y,c,s] of [[2.1,-1.3,'#d9534a',.75],[2.6,-.3,'#3f7fbf',.6],[-2.2,-1.3,'#e8b04a',.65]]) {P(G.box,mat(c),[x,y,0],[s,s,s * .8]);P(G.box,ribbon,[x,y,0],[s * 1.03,s * .2,s * .82]);P(G.box,ribbon,[x,y,0],[s * .2,s * 1.03,s * .82]);}
}
function sky85(k,P) {
 const {G,mat,lit} = k,glass = mat('#86aac4'),dark = mat('#5d7f9b'),win = lit('#dfe9f0','#ffdf9a',1.1),river = mat('#63b4dc',{roughness:.35});
 for (const s of [-1,1]) {P(G.box,glass,[s * .95,0,0],[1.1,1.3,3.4]);P(G.box,win,[s * .95,-.66,.4],[.8,.04,2.7]);}
 P(G.box,glass,[0,0,3.4],[3.0,1.3,1.1]);P(G.box,dark,[0,0,4.5],[1.3,1.1,2.6]);P(G.box,win,[0,-.56,4.7],[.9,.04,2.2]);P(G.pyr,dark,[0,0,7.1],[1.3,1.1,.9]);P(G.cyl,mat('#d8dde0'),[0,0,8.0],[.06,.06,1.3]);P.bulb(0,0,9.35,'#ff6a5a',.17);
 // 愛河往西南流進海，岸邊一排燈、一座小白橋
 for (let i = 0;i < 5;i++) {const u = i / 4,x = -.9 - u * 2.6,y = -1.5 - Math.sin(u * 2.2) * .7;P(G.box,river,[x,y,.02],[1.2,.8,.05],[0,0,.3 - u * .5]);if (i % 2 === 0) {P.bulb(x,y + .6,.2,'#ffd98a',.1);P.bulb(x,y - .6,.2,'#ffd98a',.1);}}
 P(G.box,mat('#f1ede2'),[-2.2,-2.1,.05],[.34,1.5,.3]);
}
function wanjin(k,P) {
 const {G,mat,lit} = k,w = mat('#f4efe3'),r = mat('#b5694a'),win = lit('#6d8fb0','#ffd88a',1),gold = mat('#c9a24a');
 P(G.box,w,[0,1.6,0],[2.0,3.2,1.7]);P(G.prism,r,[0,1.6,1.7],[2.2,3.3,.8]);
 P(G.box,w,[0,-.2,0],[2.6,.7,2.3]);P(G.prism,w,[0,-.2,2.3],[1.4,.7,.7]);
 for (const s of [-1,1]) {P(G.box,w,[s * 1.25,-.2,0],[.8,.8,3.0]);P(G.pyr,r,[s * 1.25,-.2,3.0],[.9,.9,.6]);P(G.box,win,[s * 1.25,-.62,2.2],[.3,.04,.5]);}
 P(G.box,mat('#8a4b36'),[0,-.57,0],[.6,.04,1.0]);P(G.box,win,[0,-.57,1.4],[.4,.04,.5]);
 P(G.box,gold,[0,-.2,3.0],[.08,.08,.7]);P(G.box,gold,[0,-.2,3.4],[.4,.08,.08]);
 for (let i = 0;i < 7;i++) P.bulb(-1.5 + i * .5,-.75,2.5 - Math.sin(i / 6 * Math.PI) * .35,i % 2 ? '#ffd98a' : '#ff6a5a',.11);
}
function lighthouse(k,P) {
 const {G,mat,lit} = k,w = mat('#f6f3ea'),bk = mat('#2f3538');
 P(G.cyl,mat('#d8d2c2'),[0,0,0],[1.0,1.0,.25]);P(G.taper,w,[0,0,.25],[.62,.62,3.0]);P(G.cyl,bk,[0,0,3.25],[.72,.72,.12]);P(G.cyl,lit('#fff2c0','#ffe9a0',2),[0,0,3.37],[.4,.4,.5]);P(G.cone,bk,[0,0,3.87],[.5,.5,.4]);
 P(G.box,w,[.2,1.3,0],[1.0,.8,.6]);P(G.prism,mat('#c0553f'),[.2,1.3,.6],[.9,1.1,.35],[0,0,Math.PI / 2]);
 P.bulb(0,0,3.62,'#fff2c0',.3);k.beam(P.at(0,0,3.62),7 * P.s);
}
function alishan(k,P) {
 const {G,mat} = k,bark = mat('#8b5e3f'),leaf = mat('#2f7a52'),leaf2 = mat('#3b8a5c'),red = mat('#c8452f'),blk = mat('#2c2f31'),wood = mat('#c98d55'),cream = mat('#f1e3c3');
 P(G.taper,bark,[0,0,0],[.6,.6,2.2]);for (let i = 0;i < 4;i++) P(G.cone,i % 2 ? leaf2 : leaf,[0,0,1.6 + i],[1.7 - i * .33,1.7 - i * .33,1.7]);P.bulb(0,0,6.45,'#fff0a8',.26);
 for (let i = 0;i < 12;i++) {const a = i * 2.4,rr = .35 + i * .1;P.bulb(Math.cos(a) * rr,Math.sin(a) * rr,5.9 - i * .34,['#ffd060','#ff5a4d','#ffffff'][i % 3],.12);}
 for (const [x,y,s] of [[1.9,.9,1.1],[-1.7,1.2,.9],[-2.1,-.3,1]]) {P(G.taper,bark,[x,y,0],[.16 * s,.16 * s,.6 * s]);P(G.cone,leaf2,[x,y,.5 * s],[.7 * s,.7 * s,1.6 * s]);}
 // 紅色小火車拉兩節檜木色客車，停在神木前
 P(G.cyl,mat('#86b274'),[.1,-1.5,-.9],[3.0,1.5,.9]);P(G.box,mat('#6f695f'),[.1,-1.6,0],[4.6,.7,.08]);
 P(G.box,blk,[1.5,-1.6,.12],[1.1,.44,.2]);P(G.cyl,blk,[1.3,-1.6,.54],[.2,.2,.75],[0,Math.PI / 2,0]);P(G.cyl,blk,[1.9,-1.6,.7],[.07,.07,.32]);P(G.box,red,[1.1,-1.6,.32],[.45,.5,.52]);P(G.box,blk,[1.1,-1.6,.84],[.56,.56,.06]);
 for (let i = 0;i < 2;i++) {const x = .15 - i * 1.05;P(G.box,wood,[x,-1.6,.12],[.92,.46,.52]);P(G.box,cream,[x,-1.6,.36],[.94,.48,.16]);P(G.box,red,[x,-1.6,.64],[.98,.5,.06]);}
}
function sunmoon(k,P) {
 const {G,mat} = k,c = mat('#f1e3c3'),r = mat('#b9503b');
 P(G.cyl,mat('#ead9b0',{flatShading:false}),[0,0,0],[2.9,2.2,.06]);P(G.cyl,mat('#62b6de',{roughness:.3,flatShading:false}),[0,0,.02],[2.6,1.9,.08]);
 P(G.dome,mat('#6fa26b'),[.3,.1,.08],[.4,.32,.3]);P(G.cone,mat('#2f7a52'),[.3,.1,.3],[.2,.2,.5]);
 for (let i = 0;i < 4;i++) {P(G.box,c,[2.3,1.6,i * .42],[.5 - i * .07,.5 - i * .07,.34]);P(G.pyr,r,[2.3,1.6,i * .42 + .3],[.74 - i * .08,.74 - i * .08,.14]);}
 P(G.box,mat('#f6f3ea'),[-1.1,-.4,.1],[.7,.3,.14]);P(G.box,mat('#3f7fbf'),[-1.2,-.4,.24],[.3,.24,.16]);
 for (let i = 0;i < 10;i++) {const a = i / 10 * Math.PI * 2;P.bulb(Math.cos(a) * 2.78,Math.sin(a) * 2.08,.2,'#ffe0a0',.09);}
}
function temple(k,P) {
 const {G,mat,lit} = k,red = mat('#c4452f'),roof = mat('#e2793d');
 P(G.box,mat('#d9d2c2'),[0,0,0],[3.0,2.2,.25]);P(G.box,mat('#f1e3c3'),[0,.2,.25],[2.4,1.5,1.1]);
 for (const x of [-1,-.35,.35,1]) P(G.cyl,red,[x,-.62,.25],[.09,.09,1.1]);
 P(G.prism,roof,[0,.1,1.35],[2.0,3.1,.7],[0,0,Math.PI / 2]);for (const s of [-1,1]) P(G.box,roof,[s * 1.5,.1,1.78],[.7,.14,.12],[0,-s * .5,0]);
 P(G.box,lit('#f0c95a','#ffcf66',1.2),[0,.1,2.03],[.5,.1,.14]);P(G.box,mat('#8a4b36'),[0,-.56,.25],[.5,.04,.8]);
 for (const x of [-.7,.7]) {P(G.ball,lit('#e23b2e','#ff5236',1.6),[x,-.78,1.0],[.17,.17,.2]);P.bulb(x,-.78,1.0,'#ff5a40',.1);}
}
export function boat(k,P,c = '#3f7fbf') {
 const {G,mat} = k,w = mat('#f6f3ea');P(G.box,mat(c),[0,0,0],[1.7,.62,.3]);P(G.box,w,[0,0,.3],[1.8,.68,.08]);P(G.box,w,[-.35,0,.38],[.55,.46,.42]);P(G.cyl,mat('#6b6f70'),[.35,0,.38],[.03,.03,.8]);
 for (const x of [-.1,.3,.7]) P.bulb(x,0,1.05,'#f4ffe0',.14);
}
export function tatala(k,P) {
 const {G,mat} = k,w = mat('#f6f3ea'),r = mat('#c8402f'),b = mat('#262a2c');P(G.box,w,[0,0,0],[1.5,.42,.28]);P(G.box,r,[0,0,.28],[1.52,.44,.06]);
 for (const s of [-1,1]) {P(G.box,w,[s * .95,0,.1],[.8,.34,.24],[0,-s * .75,0]);P(G.box,r,[s * .95,0,.34],[.8,.36,.05],[0,-s * .75,0]);P(G.box,b,[s * 1.26,0,.5],[.22,.3,.2],[0,-s * .75,0]);}
}
export function islet(k,P,[rx,ry,h],c = '#7fae72') {const {G,mat} = k;P(G.cyl,mat('#ecdcb4',{flatShading:false}),[0,0,0],[rx + .5,ry + .5,.14]);P(G.dome,mat(c),[0,0,.1],[rx,ry,h]);}

// 把六個招牌小物、一座廟、小樹、幾塊田擺上島（isl＝clayIsland 或 woodIsland 的回傳）。
export function decorate(kit,isl,{trees = 46,fields = true} = {}) {
 const {G,mat} = kit,{ll,heightAt,grassLine,rand} = isl,spots = [];
 const at = (lon,lat,s = 1,rz = 0) => {const [x,y] = ll(lon,lat);spots.push([x,y,2.6 * s]);return kit.local(x,y,heightAt(x,y),s,rz);};
 tree101(kit,at(121.50,24.93,1.7));sky85(kit,at(120.44,22.76,1.5));wanjin(kit,at(120.69,22.50,1.5,.25));lighthouse(kit,at(120.835,22.0,1.4));alishan(kit,at(120.74,23.52,1.4));sunmoon(kit,at(120.82,23.93,1.3));temple(kit,at(120.26,23.05,1.7,-.3));
 if (fields) for (const [lon,lat,r,c] of [[120.38,23.62,.3,'#d8e59a'],[120.50,23.34,-.2,'#c6dd8c'],[120.55,24.02,.5,'#d8e59a'],[120.34,23.30,.1,'#e6e3a0'],[120.72,24.42,.6,'#c6dd8c'],[121.72,24.72,-.4,'#d8e59a']]) {const [x,y] = ll(lon,lat);kit.put(G.box,mat(c),[x,y,heightAt(x,y) - .02],[2.3,1.5,.06],[0,0,r]);spots.push([x,y,1.6]);}
 const bark = mat('#8b5e3f'),leaves = [mat('#4f9a62'),mat('#63ab6c'),mat('#3f8a58')];
 for (let i = 0,n = 0;i < 4000 && n < trees;i++) {const x = -22 + rand() * 46,y = -38 + rand() * 76;if (!poly.inside(grassLine,x,y) || poly.dist(grassLine,x,y) < .8 || spots.some(([sx,sy,r]) => Math.hypot(x - sx,y - sy) < r)) continue;
  const z = heightAt(x,y),s = 1.15 + rand() * .7;n++;kit.put(G.taper,bark,[x,y,z - .05],[.09 * s,.09 * s,.4 * s]);
  if (rand() < .55) kit.put(G.cone,leaves[n % 3],[x,y,z + .25 * s],[.36 * s,.36 * s,.95 * s]);else kit.put(G.ball,leaves[n % 3],[x,y,z + .62 * s],[.4 * s,.4 * s,.36 * s]);}
 return spots;
}
