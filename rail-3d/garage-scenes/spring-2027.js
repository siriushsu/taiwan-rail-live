// 平溪線十分老街的新春版（季節限定場景 spring-2027）。街、車站、河、吊橋、山跟十分老街（shifen.js）是同一份，這裡只加年節的東西：
// 門口的大紅燈籠、春聯、門上的「春」「福」、鞭炮串、滿地的紅紙屑、街心加密的燈籠串、街口兩座「恭賀新禧」牌樓、
// 月台與吊橋的燈籠、幾棵開花的山櫻。加的全部不會動；天燈、遊客、植栽沿用 shifen.js 的做法（天燈多放幾盞）。
// 匯出的介面跟 shifen.js 一樣（createScene／THEMES／createSkyLanterns／createVegetation／createVisitors），
// 網頁的 garage-diorama.js 與 App 的烘焙腳本都拿它當十分老街那一種場景處理。
import * as THREE from '../vendor/three.module.js';
import * as base from './shifen.js';

// 多兩個鍵：festive＝新加的燈籠自發光、banner＝牌樓匾額的字夜裡打亮。其餘照十分老街。
export const THEMES = {
 day:{...base.THEMES.day,festive:.1,banner:0},
 sunset:{...base.THEMES.sunset,festive:.75,banner:.25},
 night:{...base.THEMES.night,festive:1.7,banner:.6}
};

export const DEFAULTS = {...base.DEFAULTS,label:'平溪線十分老街・新春'};

// 春聯用的是流傳已久的通用對子；牌樓與門上只寫吉祥話，不寫年份與生肖（場景換到之後一直留著）。
const COUPLET = ['天增歲月人增壽','春滿乾坤福滿門'],BANNER = '恭賀新禧',CLOTHS = ['新年快樂','大吉大利','恭賀新禧'];
const RED = '#c5271f',GOLD = '#f6d77e',INK = '#2a1712';
// 牌樓的位置：老街兩頭各往外一點。
const gatesOf = (x0,x1) => [x0 - .9,x1 + .45];

export function createScene(params = {}) {
 const p = {...DEFAULTS, ...params};
 const world = base.createScene(p),S = world.street,gz = S.groundZ,ty = S.trackY;
 const festival = new THREE.Group();festival.name = 'spring-festival';world.group.add(festival);
 const geometries = new Set(),materials = new Set(),textures = new Set();
 let seed = 20270206;const rand = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
 const geo = g => (geometries.add(g),g),mat = (color,extra = {}) => {const m = new THREE.MeshStandardMaterial({color,roughness:.85,...extra});materials.add(m);return m;};
 const box = geo(new THREE.BoxGeometry(1,1,1)),plane = geo(new THREE.PlaneGeometry(1,1)),puff = geo(new THREE.IcosahedronGeometry(.5,0));
 const ball = geo(new THREE.SphereGeometry(.5,8,5)),drum = geo(new THREE.CylinderGeometry(.5,.5,1,6));ball.rotateX(Math.PI / 2);drum.rotateX(Math.PI / 2);   // 軸朝上
 // 菱形的春貼：四個角在邊的中點，貼圖照正的取（字不跟著轉）。
 const diamond = geo(new THREE.BufferGeometry());
 diamond.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0, 0,-.5,0, .5,0,0, 0,.5,0],3));
 diamond.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1, 0,0,1, 0,0,1, 0,0,1],3));
 diamond.setAttribute('uv',new THREE.Float32BufferAttribute([0,.5, .5,0, 1,.5, .5,1],2));diamond.setIndex([0,1,2,0,2,3]);

 const paper = mat(RED),gold = mat('#e2b04a',{metalness:.35,roughness:.5}),lacquer = mat('#a82a22',{roughness:.6}),roofTile = mat('#cf9433',{roughness:.55}),stone = mat('#b9b3a4');
 const doorMat = mat('#4a3528'),trunk = mat('#5b4a3d'),cord = mat('#4a3b30'),post = mat('#6b6f6a'),petal = mat('#ffffff',{roughness:.9});
 const lanternRed = mat('#d7342b',{emissive:'#ff5a36',emissiveIntensity:0,roughness:.7}),lanternGold = mat('#f0c04e',{emissive:'#ffb830',emissiveIntensity:0,roughness:.7});
 paper.name = 'spring-paper';lanternRed.name = 'spring-lantern';lanternGold.name = 'spring-lantern-gold';lacquer.name = 'spring-arch';petal.name = 'spring-blossom';

 // 字：畫在畫布上當貼圖。沒有 DOM 的環境（純 Node 的數學檢查）沒有貼圖，整片紅紙。
 const tex = (w,h,draw) => {if (typeof document === 'undefined') return null;const c = document.createElement('canvas');c.width = w;c.height = h;draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;textures.add(t);return t;};
 const textMat = (name,map,lit) => {const m = new THREE.MeshStandardMaterial({color:map ? '#ffffff' : RED,map,roughness:.85,emissive:lit && map ? '#ffffff' : '#000000',emissiveMap:lit ? map : null,emissiveIntensity:0});m.name = name;materials.add(m);return m;};
 const square = ch => tex(128,128,g => {g.fillStyle = RED;g.fillRect(0,0,128,128);g.strokeStyle = GOLD;g.lineWidth = 5;g.beginPath();g.moveTo(64,9);g.lineTo(119,64);g.lineTo(64,119);g.lineTo(9,64);g.closePath();g.stroke();
  g.fillStyle = GOLD;g.font = 'bold 62px sans-serif';g.textAlign = 'center';g.textBaseline = 'middle';g.fillText(ch,64,67);});
 const scroll = text => tex(64,448,g => {g.fillStyle = RED;g.fillRect(0,0,64,448);g.fillStyle = INK;g.font = 'bold 50px sans-serif';g.textAlign = 'center';g.textBaseline = 'middle';
  [...text].forEach((ch,i) => g.fillText(ch,32,(i + .5) * 448 / text.length + 2));});
 const board = text => tex(512,96,g => {g.fillStyle = RED;g.fillRect(0,0,512,96);g.strokeStyle = GOLD;g.lineWidth = 6;g.strokeRect(7,7,498,82);
  g.fillStyle = GOLD;g.font = 'bold 62px sans-serif';g.textAlign = 'center';g.textBaseline = 'middle';[...text].forEach((ch,i) => g.fillText(ch,256 + (i - (text.length - 1) / 2) * 112,51));});
 const chun = textMat('spring-chun',square('春')),fu = textMat('spring-fu',square('福'));
 const scrollUp = textMat('spring-couplet-a',scroll(COUPLET[0])),scrollDown = textMat('spring-couplet-b',scroll(COUPLET[1]));
 const banner = textMat('spring-banner',board(BANNER),true),cloths = CLOTHS.map((t,i) => t === BANNER ? banner : textMat('spring-cloth-' + i,board(t),true));

 // 同幾何、同材質的合成一批畫。轉角順序 ZYX：先繞 x 把紙立起來，再繞 z 轉到牆的朝向。
 const batches = new Map(),dummy = new THREE.Object3D();
 const put = (g,m,pos,scale,rot = [0,0,0],color) => {let by = batches.get(g);if (!by) batches.set(g,by = new Map());let list = by.get(m);if (!list) by.set(m,list = []);list.push({pos,scale,rot,color});};
 const block = (m,size,pos,rot) => put(box,m,pos,size,rot);
 // 一面牆：f 是牆朝哪（0 朝 −y、面向觀者，同 props.js 的 facing）；at(a,o,z)＝沿牆往看的人右手邊 a、往外 o、離地 z。
 const wall = (x,y,f = 0) => {const c = Math.cos(f),s = Math.sin(f);return {f,rot:[Math.PI / 2,0,f],at:(a,o,z) => [x + c * a + s * o,y + s * a - c * o,gz + z]};};

 let pasted = 0,hung = 0,lastHung = -2;
 // 門兩側一對春聯（上聯在看的人右手邊）、門上一張春或福（輪流）、門楣一條橫批。
 const couplets = (w,gap,z,h,o = .014,size = .1) => {put(plane,scrollUp,w.at(gap,o,z),[size,h,1],w.rot);put(plane,scrollDown,w.at(-gap,o,z),[size,h,1],w.rot);};
 const charm = (w,o,z,size) => put(diamond,pasted++ % 2 ? fu : chun,w.at(0,o,z),[size,size,1],w.rot);
 const lintel = (w,z,width = .62) => put(box,paper,w.at(0,.014,z),[width,.012,.1],[0,0,w.f]);
 // 大紅燈籠：燈身、上下露出來的金蓋、掛繩與流蘇。
 function lantern(x,y,z,s = .24) {put(ball,lanternRed,[x,y,z],[s,s,s * 1.12]);put(drum,gold,[x,y,z],[s * .36,s * .36,s * 1.36]);block(cord,[.012,.012,s * .45],[x,y,z + s * .9]);block(paper,[s * .1,s * .1,s * .5],[x,y,z - s * .92]);}
 // 鞭炮串：一條繩子左右交錯掛著小紅炮，上面一塊金紙。
 function crackers(x,y,top,len) {block(cord,[.012,.012,len],[x,y,top - len / 2]);block(gold,[.1,.05,.06],[x,y,top]);
  for (let i = 0,n = Math.round(len / .07);i < n;i++) {const side = i % 2 ? 1 : -1;block(paper,[.09,.035,.035],[x + side * .045,y,top - .05 - i * .07],[0,side * .5,0]);}}

 // 老街兩排：遠排正面、近排正面都朝鐵軌；近排的背面朝觀者，後門也貼。
 S.shops.forEach((s,i) => {
  const far = s.row === 'far',front = wall(s.x,far ? S.farFront : S.nearFront,s.facing),w = s.width;
  if (s.ground === 'arcade') {couplets(front,w / 2 - .22,.52,.72,-.006);charm(front,-1.008,.5,.34);}   // 騎樓：春聯貼兩根外柱，春貼在裡面的門上
  else {couplets(front,w * .455,.44,.64);charm(front,.062,.45,.32);}
  for (const side of [-1,1]) lantern(...front.at(side * w * .27,.3,.84));
  if (far && s.ground !== 'arcade' && i % 2 === 0) crackers(...front.at(-w / 2 + .1,.12,1.0),.72);
  if (far && s.balcony === 'rail' && hung < cloths.length && i - lastHung >= 2) {put(plane,cloths[hung++],front.at(0,.476,1.37),[Math.min(w * .9,2.1),.36,1],front.rot);lastHung = i;}   // 二樓欄杆外的紅布條，字朝鐵軌；不連著兩戶掛
  if (!far) {const nw = Math.max(1,Math.round((w - .5) / .85)),back = wall(s.x - (nw - 1) / 2 * .85,s.y - s.depth / 2,0);   // 後門在背面最右一格（props.js townhouse 的 back）
   couplets(back,.34,.45,.7,.014);charm(back,.062,.52,.28);lintel(back,.93);for (const side of [-1,1]) lantern(...back.at(side * .52,.22,.86),.2);}
 });
 // 滿地紅：兩側石板上的鞭炮紙屑。
 for (let i = 0;i < 110;i++) {const far = rand() < .5,x = S.x0 + .3 + rand() * (S.x1 - S.x0 - .6),y = far ? S.farFront - .08 - rand() * .55 : S.nearFront + .08 + rand() * .55;
  block(paper,[.05 + rand() * .05,.03 + rand() * .03,.004],[x,y,gz + .243],[0,0,rand() * Math.PI]);}

 // 街心的燈籠串：十分老街原本每 3.6 一條，這裡在每兩條中間再拉一條（紅金相間），兩側各一條順著街走的長串接到牌樓。高度都在車頂之上。
 for (let x = S.x0 + 3.0;x < S.x1 - .5;x += 3.6) {
  block(cord,[.03,3.5,.03],[x,ty,S.stringZ]);block(post,[.09,.09,S.stringZ + .1 - gz],[x,S.nearFront + .12,(gz + S.stringZ + .1) / 2]);
  for (let k = -2;k <= 2;k++) put(drum,k % 2 ? lanternGold : lanternRed,[x,ty + k * .62,S.stringZ - .16],[.19,.19,.23]);
 }
 const gateX = gatesOf(S.x0,S.x1);
 for (const side of [-1,1]) {const y = ty + side * 1.38;
  block(cord,[gateX[1] - gateX[0],.025,.025],[(gateX[0] + gateX[1]) / 2,y,S.stringZ + .2]);
  for (let x = gateX[0] + .5,k = 0;x < gateX[1] - .3;x += .7,k++) put(drum,k % 3 === 1 ? lanternGold : lanternRed,[x,y,S.stringZ + .09],[.14,.14,.17]);
 }

 // 牌樓：街的兩頭各一座，列車從下面穿過。下枋底在地面上 2.83，高過最高的台鐵車頂（軌頂上 1.98＝地面上 2.38）與原本的燈籠串。
 for (const x of gateX) {
  for (const side of [-1,1]) {const y = ty + side * 2.15;
   block(stone,[.42,.42,.24],[x,y,gz + .12]);block(lacquer,[.26,.26,3.54],[x,y,gz + .24 + 1.77]);
   for (const d of [-1,1]) put(plane,side * d > 0 ? scrollUp : scrollDown,[x + d * .132,y,gz + 1.45],[.19,1.4,1],[Math.PI / 2,0,d * Math.PI / 2]);   // 柱聯，兩面都貼
   lantern(x,ty + side * 1.55,gz + 2.83 - .3,.3);
   block(roofTile,[.74,.62,.09],[x,ty + side * 2.84,gz + 3.97],[side * .38,0,0]);block(lacquer,[.12,.3,.1],[x,ty + side * 3.08,gz + 4.12],[side * .7,0,0]);   // 兩端翹起來的簷角
  }
  block(lacquer,[.2,4.56,.14],[x,ty,gz + 2.9]);block(lacquer,[.1,3.3,.6],[x,ty,gz + 3.3]);block(lacquer,[.24,4.9,.16],[x,ty,gz + 3.7]);
  for (const d of [-1,1]) put(plane,banner,[x + d * .052,ty,gz + 3.3],[3.1,.52,1],[Math.PI / 2,0,d * Math.PI / 2]);
  block(roofTile,[.74,5.2,.09],[x,ty,gz + 3.86]);block(roofTile,[.44,5.0,.09],[x,ty,gz + 3.95]);block(lacquer,[.13,5.1,.08],[x,ty,gz + 4.03]);
 }

 // 十分站：雨棚下一排燈籠，站房朝外那面牆貼一張大春與一對春聯。
 for (const dx of [-2.2,-.75,.75,2.2]) lantern(S.station.x + dx,S.station.y - .45,S.station.platTop + 1.66,.22);
 {const w = wall(S.station.house[0],S.station.house[1] - 1.1,0);charm(w,.014,.86,.5);couplets(w,.52,.8,.9,.014,.13);}
 // 三間農舍：補一扇門，貼春聯、掛燈籠。
 for (const [x,y,,depth,f] of S.farms) {const w = wall(x + Math.sin(f) * depth / 2,y - Math.cos(f) * depth / 2,f);
  put(box,doorMat,w.at(0,.025,.43),[.46,.05,.86],[0,0,f]);couplets(w,.33,.45,.7);charm(w,.056,.52,.28);lintel(w,.93);for (const side of [-1,1]) lantern(...w.at(side * .52,.2,.95),.2);}
 // 靜安吊橋：兩側扶手索掛一排小燈籠。
 {const b = S.bridge;let k = 0;for (const dx of [-.5,.5]) for (let y = b.y0 + .4;y < b.y1 - .2;y += .62) put(drum,k++ % 3 === 1 ? lanternGold : lanternRed,[b.x + dx,y,b.deckZ + .38],[.13,.13,.16]);}

 // 山櫻：環線裡面與河岸的平地樹，隔一棵換成開花的（從植栽清單拿掉那幾棵，改畫在這裡）。
 const flat = world.treeSpots.filter(t => Math.abs(t.z - gz) < 1e-6),inner = flat.filter(t => t.y >= 1 && t.y <= 6.3),bank = flat.filter(t => t.y >= 10.2 && t.y <= 11.25);
 const cherries = new Set([...inner,...bank].filter((_,i) => i % 2 === 0));
 for (let i = world.treeSpots.length - 1;i >= 0;i--) if (cherries.has(world.treeSpots[i])) world.treeSpots.splice(i,1);
 const pinks = ['#e77a9e','#d95f8a','#f09bb6'].map(c => new THREE.Color(c));let tree = 0;
 for (const t of cherries) {const f = t.h / 1.6;tree++;
  block(trunk,[.09 * f,.09 * f,.78 * f],[t.x,t.y,t.z + .39 * f]);
  for (const [a,len] of [[.7,.5],[2.6,.42],[4.6,.46]]) block(trunk,[.05 * f,.05 * f,len * f],[t.x + Math.cos(a + t.yaw) * .14 * f,t.y + Math.sin(a + t.yaw) * .14 * f,t.z + .86 * f],[Math.sin(a + t.yaw) * -.6,Math.cos(a + t.yaw) * .6,0]);
  for (let j = 0;j < 4;j++) {const r = (.74 - j * .09) * f;put(puff,petal,[t.x + (rand() - .5) * .62 * f,t.y + (rand() - .5) * .62 * f,t.z + (.9 + j * .2) * f],[r,r * .92,r * .66],[0,0,rand() * Math.PI],pinks[(j + tree) % 3]);}
 }

 // 牌樓下各一盞暖光，夜裡把匾額與柱聯打亮。
 const lights = gateX.map((x,i) => {const l = new THREE.PointLight('#ff9a6a',0,7,2);l.position.set(x,ty,gz + 2.5);l.name = 'lamp-spring-' + i;festival.add(l);return l;});

 const flatShaded = new Set([plane,diamond]);   // 紙片不投影
 for (const [g,by] of batches) for (const [m,items] of by) {
  const o = new THREE.InstancedMesh(g,m,items.length);
  items.forEach((it,i) => {dummy.position.set(...it.pos);dummy.rotation.set(...it.rot,'ZYX');dummy.scale.set(...it.scale);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);if (it.color) o.setColorAt(i,it.color);});
  o.castShadow = !flatShaded.has(g);o.receiveShadow = true;o.instanceMatrix.needsUpdate = true;if (o.instanceColor) o.instanceColor.needsUpdate = true;o.name = m.name || 'spring-part';festival.add(o);
 }

 const baseUpdate = world.update,baseDispose = world.dispose;
 return {
  ...world,params:p,label:p.label,themes:THEMES,
  festival:{group:festival,gates:gateX,cherries:cherries.size,lanternMaterials:[lanternRed,lanternGold]},
  update(time,period = 'day',...rest) {
   baseUpdate(time,period,...rest);
   const t = THEMES[period] || THEMES.day;
   lanternRed.emissiveIntensity = t.festive;lanternGold.emissiveIntensity = t.festive * .9;for (const c of [banner,...cloths]) c.emissiveIntensity = t.banner;   // 牌樓匾額與二樓紅布條的字，夜裡一起打亮
   for (const l of lights) l.intensity = t.lamp * 5;
  },
  dispose() {festival.clear();geometries.forEach(g => g.dispose());materials.forEach(m => m.dispose());textures.forEach(t => t.dispose());baseDispose();}
 };
}

// 天燈比平常多放幾盞；放燈的位置離牌樓至少 1.3（天燈自己左右飄 .5），才不會從牌樓的枋與屋頂穿上去。植栽與遊客照十分老街。
// 光暈是固定像素大小、疊加混色的點：盞數多了，手機直向全景（整座島只有四百多像素寬）會糊成一團白光，
// 所以每盞的光暈縮小，讓總面積不超過十分老街那 12 盞。
const SKY_COUNT = 18,GLOW_SIZE = 26;
export function createSkyLanterns(kit,scale,zone,params = {}) {
 const rig = base.createSkyLanterns(kit,scale,zone,{count:SKY_COUNT,...params});
 for (const gate of gatesOf(zone.x0,zone.x0 + (params.streetLength ?? DEFAULTS.streetLength))) for (const l of rig.lanternSet) if (Math.abs(l.x - gate) < 1.3) l.x = gate + (l.x < gate ? -1.3 : 1.3);
 const glow = rig.group.getObjectByName('sky-lantern-glow');if (glow) glow.material.size = GLOW_SIZE;
 rig.update(0,'day');return rig;
}
export const createVegetation = base.createVegetation,createVisitors = base.createVisitors;
