// 聖誕環島・全島點燈（季節限定場景 xmas-2026）。底是微縮台灣島（taiwan-island.js），這裡只加聖誕的佈置：
// 高山的雪、城鎮的聖誕燈、四處地標（台北 101、板橋的廣場燈海、高雄駁二與愛河、屏東萬金聖母聖殿）、各城的聖誕樹、海上的漁火、
// 海面上的夕陽／月光／日出、燈光列車開過之後留在軌道兩側的燈串。列車開到哪、哪裡就點燈，是底的機制（lights 的 at）；這裡只決定哪些燈、什麼顏色、在哪裡。
// 三個時段沿用車庫的三顆鈕：day＝聖誕清晨（太陽從太平洋升起）、sunset＝平安夜黃昏（夕陽落在台灣海峽）、night＝聖誕夜。
// 地標的位置是實際經緯度，造型自己建模（比例放大，才看得到）；不放任何授權角色，也不寫活動名稱。
import * as THREE from '../vendor/three.module.js';
import * as base from './taiwan-island.js';

// 太陽的方位照冬至前後：日出東南東（方位約 115°）、日落西南西（約 245°），都很低；夜裡是東南方高處的月光。
// festive＝地標的玻璃與窗自己發的光（不等列車）。
export const THEMES = {
 day:{background:'#f1dcd6',sun:'#ffc2a0',ambient:'#b4bfe2',ground:'#6c7088',power:2.7,exposure:1.0,hemi:1.5,sunPos:[108,-19,24],sea:'#ffe2da',land:'#ffffff',lights:.5,glow:.1,path:.55,festive:.25},
 sunset:{background:'#d9a995',sun:'#ff9552',ambient:'#d9a9a4',ground:'#5e5670',power:2.6,exposure:.86,hemi:1.7,sunPos:[-84,-71,25],sea:'#ffe9e0',land:'#ffeede',lights:.95,glow:.34,path:.7,festive:.6},
 night:{background:'#0a1220',sun:'#8eb0e0',ambient:'#3d5278',ground:'#182030',power:.8,exposure:.8,hemi:1.0,sunPos:[50,-50,84],sea:'#6f89b4',land:'#bccbe4',lights:1,glow:.3,path:.3,festive:1}
};

// 方位角（正北起順時針，度）→ 場景裡的單位向量。
const [NX,NY] = base.COMPASS.north,[EX,EY] = base.COMPASS.east;
const bearing = deg => {const a = deg * Math.PI / 180;return [NX * Math.cos(a) + EX * Math.sin(a),NY * Math.cos(a) + EY * Math.sin(a)];};
// 一處地標的座標架：中心（場景座標）與正面朝哪個方向。spot(a,b)＝面對正面時往右 a、往後 b 的場景座標。
const frame = ([x,y],[fx,fy]) => {const angle = Math.atan2(fx,-fy),c = Math.cos(angle),s = Math.sin(angle);return {x,y,angle,spot:(a,b) => [x + a * c - b * s,y + a * s + b * c]};};
// 四處地標在哪、正面朝哪（照實際的朝向）。模型比實物放大很多，擠在一起會互相擋住、也會壓到軌道，所以有幾處從實際位置挪開一點：
// 板橋的市府大樓往東南挪約 2.5 公里（樓前的廣場朝西北、朝車站，整組的中心仍在板橋）；85 大樓往東南挪約 2 公里，讓出愛河；
// 駁二做成一座伸進海裡的碼頭（模型的海岸沒有高雄港，愛河口以西只剩一小塊地），倉庫面向南邊的水面。
const PLACES = {
 taipei101:frame(base.project(121.5654,25.0339),bearing(180)),
 banqiao:frame(base.project(121.4810,24.9989),bearing(315)),
 wanjin:frame(base.project(120.6106,22.5932),bearing(270)),
 pier2:frame([-14.0,-39.6],[0,-1]),
 tower85:frame(base.project(120.3069,22.6074),bearing(180))
};
// 愛河：從出海口往上游（頭兩點是把河口接到模型的海岸）。模型的軌道在這裡比實際靠海，上游貼著鐵路的那一段畫不出來，只有河口往上約 6 公里。
const LOVE_RIVER = [[120.2603,22.6093],[120.2731,22.6142],[120.2832,22.6185],[120.2868,22.6245],[120.2884,22.6307],[120.2876,22.6370],[120.2893,22.6440],[120.2935,22.6520],[120.2985,22.6585],[120.3060,22.6640]];
const keep = (F,r,...spots) => spots.map(([a,b]) => [...base.unproject(...F.spot(a,b)),r]);

export const DEFAULTS = {...base.DEFAULTS,label:'聖誕環島・全島點燈',snowLine:3080,
 // 城鎮的燈：暖白為主，夾聖誕的紅、綠、金、藍。
 townLights:[['warm',.34],['gold',.18],['red',.18],['green',.16],['blue',.08],['white',.06]],themes:THEMES,
 // 地標佔的地（貼著輪廓圈，城裡的房子才會圍著地標蓋）與要推平的地。
 reserved:[...keep(PLACES.taipei101,.95,[0,0],[.75,0]),...keep(PLACES.banqiao,.8,[-.6,.1],[.6,.1]),...keep(PLACES.banqiao,1.05,[-.5,-1.55],[.5,-1.55]),
  ...keep(PLACES.wanjin,.9,[-.55,.1],[.55,.1],[0,1.3],[0,2.2],[-.5,-1.2],[.5,-1.2]),...keep(PLACES.pier2,.6,[1.5,0]),...keep(PLACES.tower85,.6,[0,0]),...LOVE_RIVER.map(q => [...q,.5])],
 level:[...keep(PLACES.taipei101,1.7,[0,0]),...keep(PLACES.banqiao,2.3,[0,-.8]),...keep(PLACES.wanjin,2.4,[0,.4]),...keep(PLACES.tower85,.8,[0,0])]};

// 開進來會在軌道兩側留下燈串的車款（聖誕環島燈光列車）。
export const TRAIL_CARS = new Set(['xmas-emu3000']);

export function createScene(params = {}) {
 const p = {...DEFAULTS,...params},island = base.createIsland(p),{lights,rand,gauss,put,mat,geo,heightAt,coastAt,seaAt,trackAt,project,path} = island;
 const L = path.length;

 // ── 零件：底面在 z＝0 的方塊、四角錐台、圓錐、圓柱、山牆屋頂 ──
 const flatten = g => {const n = g.toNonIndexed();n.computeVertexNormals();g.dispose();return geo(n);};
 const upright = g => {g.rotateX(Math.PI / 2);g.translate(0,0,.5);return g;};   // 軸轉成朝上、底面放到 z＝0
 const block = geo(new THREE.BoxGeometry(1,1,1).translate(0,0,.5));
 const tapers = new Map(),taper = r => {if (!tapers.has(r)) {const g = new THREE.CylinderGeometry(r * Math.SQRT1_2,Math.SQRT1_2,1,4,1);g.rotateY(Math.PI / 4);tapers.set(r,flatten(upright(g)));}return tapers.get(r);};   // 底 1×1、頂 r×r
 const cone = flatten(upright(new THREE.ConeGeometry(.5,1,9,1))),cyl = geo(upright(new THREE.CylinderGeometry(.5,.5,1,14,1)));
 const prism = geo(new THREE.BufferGeometry());   // 屋脊順著 x、寬 1、高 1
 prism.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,0,1,-.5,0,1, .5,.5,0,-.5,.5,0,-.5,0,1,.5,0,1, -.5,.5,0,-.5,-.5,0,-.5,0,1, .5,-.5,0,.5,.5,0,.5,0,1],3));
 prism.setIndex([0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,11,12,13]);prism.computeVertexNormals();

 const named = (name,color,extra) => {const m = mat(color,extra);m.name = name;return m;};
 const paving = named('xmas-paving','#989284'),stone = named('xmas-stone','#b9b3a6'),white = named('xmas-white','#f1ece0'),brick = named('xmas-brick','#9a4a36'),tile = named('xmas-tile','#8d5a48',{roughness:.7});
 const steel = named('xmas-steel','#c3c8cc',{metalness:.6,roughness:.35}),dark = named('xmas-dark','#2e3238'),gold = named('xmas-gold','#e2b04a',{metalness:.4,roughness:.45});
 const pine = named('xmas-pine','#2f6b45',{roughness:.9}),trunk = named('xmas-trunk','#5b4636'),paint = named('xmas-paint','#ffffff',{roughness:.7});
 // 自己發光的（update 依時段調）：101 的玻璃、市府的玻璃帷幕、教堂與倉庫的窗。
 const glass = named('xmas-glass','#4e8d8c',{metalness:.35,roughness:.3,emissive:'#2f8f86',emissiveIntensity:0});
 const curtain = named('xmas-curtain','#4f7fae',{metalness:.3,roughness:.28,emissive:'#3f78c8',emissiveIntensity:0});
 const windowLit = named('xmas-window','#f3d9a8',{emissive:'#ffc878',emissiveIntensity:0}),river = named('xmas-river','#2f7fa0',{roughness:.25,metalness:.2});
 const festive = [[glass,.55],[curtain,.6],[windowLit,1.6]];

 // 一處地標的地：at(a,b,h)＝面對正面時往右 a、往後 b、離地 h。地已經由底推平；z 沒給就是那裡的地面。s＝離它最近的軌道位置（車頭到那裡就開始亮）。
 function siteOf(F,z = heightAt(F.x,F.y) + .03) {const t = trackAt(F.x,F.y);return {...F,z,s:t.s,off:t.distance,rot:[0,0,F.angle],at:(a,b,h = 0) => [...F.spot(a,b),z + h]};}
 // 掛在地標上的燈：delay＝車頭到了之後再晚多少（單位是行駛距離）亮，用來做「一路亮上去」。
 const bulb = (S,color,a,b,h,size = .14,delay = 0,kind = 'star') => lights.add(kind,color,...S.at(a,b,h),size,{at:S.s + delay});
 const string = (S,from,to,n,colors,size,delay = 0,step = 0) => {for (let i = 0;i < n;i++) {const t = n > 1 ? i / (n - 1) : .5;
  bulb(S,colors[i % colors.length],from[0] + (to[0] - from[0]) * t,from[1] + (to[1] - from[1]) * t,from[2] + (to[2] - from[2]) * t,size,delay + step * i);}};
 // 聖誕樹：三層圓錐、樹幹、一圈圈繞上去的燈、樹頂一顆大的。
 function tree(x,y,z,h,r,at,colors = ['gold','red','white','blue']) {
  put(cyl,trunk,[x,y,z],[r * .32,r * .32,h * .16]);
  for (let k = 0;k < 3;k++) put(cone,pine,[x,y,z + h * (.1 + k * .25)],[r * 2 * (1 - k * .24),r * 2 * (1 - k * .24),h * (.52 - k * .07)],[0,0,k * .4]);
  const n = Math.round(14 + h * 26);
  for (let i = 0;i < n;i++) {const t = i / n,a = i * 2.4,rr = r * (1 - t) * .98 + .03;lights.add('star',colors[i % colors.length],x + Math.cos(a) * rr,y + Math.sin(a) * rr,z + h * (.14 + t * .8),.09 + h * .035,{at:at + t * 1.6});}
  lights.add('star','gold',x,y,z + h * 1.0 + .06,.2 + h * .12,{at:at + 1.7});lights.add('glow','gold',x,y,z + .1,h * 1.7,{at:at + .4});
 }

 // ── 台北 101：底部一段往上收，上面八節往外張的「斗」，塔頂與塔尖。燈從底下一節一節亮上去。 ──
 {const S = siteOf(PLACES.taipei101),up = h => h * .55;
  put(cyl,paving,S.at(.3,0,-.3),[3.3,3.3,.3]);
  put(block,stone,S.at(.72,-.05,0),[1.25,1.3,.3],S.rot);put(block,dark,S.at(.72,-.71,.06),[.9,.02,.16],S.rot);   // 裙樓
  put(taper(.74),glass,S.at(0,0,0),[1.24,1.24,1.25],S.rot);
  for (let k = 0;k < 8;k++) {const z = 1.25 + k * .36;put(taper(1.25),glass,S.at(0,0,z),[.82,.82,.36],S.rot);put(block,steel,S.at(0,0,z + .345),[1.06,1.06,.03],S.rot);
   const c = k % 2 ? 'red' : 'green',e = .54,top = z + .37;
   for (const [a,b] of [[-e,-e],[e,-e],[e,e],[-e,e]]) bulb(S,'white',a,b,top,.15,up(top));
   for (const [a,b] of [[0,-e],[e,0],[0,e],[-e,0],[-e / 2,-e],[e / 2,-e],[e,-e / 2],[e,e / 2],[e / 2,e],[-e / 2,e],[-e,e / 2],[-e,-e / 2]]) bulb(S,c,a,b,top,.12,up(top));}
  put(block,glass,S.at(0,0,4.13),[.62,.62,.36],S.rot);put(block,glass,S.at(0,0,4.49),[.4,.4,.24],S.rot);put(cyl,steel,S.at(0,0,4.73),[.07,.07,.8]);
  for (const [a,b] of [[-.32,-.32],[.32,-.32],[.32,.32],[-.32,.32],[0,-.32],[.32,0],[0,.32],[-.32,0]]) bulb(S,'gold',a,b,4.5,.14,up(4.5));
  for (let i = 0;i < 5;i++) bulb(S,'white',0,0,4.8 + i * .16,.1,up(4.8 + i * .16));
  bulb(S,'red',0,0,5.56,.3,up(5.6));
  // 底部四面各兩排燈、裙樓的暖光、地上兩片光暈。
  for (let j = 0;j < 2;j++) for (let i = 0;i < 5;i++) {const u = -.5 + i * .25,h = .35 + j * .5,w = .62 - h * .13;
   for (const [a,b] of [[u * w * 2,-w],[w,u * w * 2],[u * w * 2,w],[-w,u * w * 2]]) bulb(S,'cool',a,b,h,.11,up(h));}
  string(S,[.12,-.72,.22],[1.32,-.72,.22],9,['warm','gold'],.12,0,.03);
  bulb(S,'cool',0,0,.12,2.6,.2,'glow');bulb(S,'green',0,0,.14,1.6,1.2,'glow');
 }

 // ── 板橋：市府大樓（兩座石材塔樓夾一片藍玻璃帷幕）與樓前廣場的燈海：一棵大樹、一道拱門隧道、滿地的小燈、帷幕上一棵燈做的樹。 ──
 {const S = siteOf(PLACES.banqiao);   // 正面朝西北（廣場與車站那一側）
  put(block,stone,S.at(0,.05,0),[2.2,.95,.3],S.rot);
  put(block,stone,S.at(-.66,.1,0),[.6,.66,2.3],S.rot);put(cyl,stone,S.at(-.66,.1,2.3),[.5,.5,.2]);put(block,stone,S.at(.66,.1,0),[.6,.66,2.75],S.rot);
  put(block,curtain,S.at(0,.12,0),[.74,.5,2.25],S.rot);put(block,stone,S.at(0,.16,2.25),[.9,.4,.12],S.rot);
  // 塔樓的窗（一格格的暖光）與頂上的紅燈。
  for (const [a,top] of [[-.66,2.2],[.66,2.65]]) {for (let h = .5;h < top;h += .3) for (const u of [-.16,.16]) put(block,windowLit,S.at(a + u,-.235,h),[.1,.02,.12],S.rot);bulb(S,'red',a,.1,top + .32,.16,1.2);}
  // 帷幕上的樹：一排排往上收，頂上一顆金色。
  for (let r = 0;r < 7;r++) {const h = .5 + r * .24,half = (6 - r) * .05 + .02,n = 7 - r;for (let i = 0;i < n;i++) bulb(S,r === 6 ? 'gold' : i % 3 === 1 ? 'white' : 'green',n > 1 ? -half + i * half * 2 / (n - 1) : 0,-.14,h,.1,.4 + r * .12);}
  bulb(S,'gold',0,-.14,2.2,.2,1.4);
  // 廣場：鋪面、大樹、兩道拱門隧道、鋪滿地的藍白小燈、幾棵小樹。
  lights.color('led','#2a62ff');
  const P = S.at(0,-1.6,0),pz = .03;put(block,paving,S.at(0,-1.55,-.27),[2.5,2.0,.3],S.rot);
  // 廣場中央的大樹：一支細長的圓錐（燈飾做的樹，不是真的樹），一圈圈燈繞上去，底下一圈綠色的燈床。
  put(cyl,stone,[P[0],P[1],S.z + pz],[1.1,1.1,.06]);put(cone,paint,[P[0],P[1],S.z + pz + .06],[.62,.62,1.75],[0,0,0],'#efe6cf');
  for (let i = 0;i < 64;i++) {const t = i / 64,a = i * 1.9,rr = .31 * (1 - t) + .03;lights.add('star',['gold','white','pink','blue'][i % 4],P[0] + Math.cos(a) * rr,P[1] + Math.sin(a) * rr,S.z + pz + .12 + t * 1.68,.11,{at:S.s + .6 + t * 1.6});}
  lights.add('star','white',P[0],P[1],S.z + pz + 1.92,.32,{at:S.s + 2.3});
  for (let i = 0;i < 26;i++) {const a = i / 26 * Math.PI * 2;lights.add('dot','green',P[0] + Math.cos(a) * .47,P[1] + Math.sin(a) * .47,S.z + pz + .1,.17,{at:S.s + .5});}
  for (let k = 0;k < 5;k++) {const b = -.75 - k * .13;for (let i = 0;i < 7;i++) {const a = Math.PI * i / 6;bulb(S,k % 2 ? 'gold' : 'warm',-.95 + Math.cos(a) * .2,b,pz + .04 + Math.sin(a) * .26,.09,.2 + k * .08);bulb(S,k % 2 ? 'pink' : 'blue',.95 + Math.cos(a) * .2,b,pz + .04 + Math.sin(a) * .26,.09,.2 + k * .08);}}
  for (let a = -1.14;a <= 1.15;a += .19) for (let b = -2.44;b <= -.7;b += .19) {const d = Math.hypot(a,b + 1.6);if (d < .56 || (Math.abs(Math.abs(a) - .95) < .26 && b > -1.4)) continue;
   bulb(S,rand() < .78 ? 'led' : rand() < .6 ? 'cool' : 'white',a + (rand() - .5) * .06,b + (rand() - .5) * .06,pz + .04,.17,.3 + d * .5,'dot');}
  for (const [a,b] of [[-.8,-2.25],[.8,-2.25],[-1.0,-1.6],[1.0,-1.6]]) {const q = S.at(a,b,pz);tree(q[0],q[1],q[2],.5,.15,S.s + 1.2,['white','gold']);}
  bulb(S,'blue',0,-1.6,pz + .1,2.4,.5,'glow');bulb(S,'gold',0,-1.6,pz + .12,1.4,1,'glow');
 }

 // ── 屏東萬金聖母聖殿：白色的正面、左右兩座方塔（右塔高，頂上有鐘樓）、中間山牆與十字架、磚紅的尖拱窗；殿前一棵大聖誕樹，整個村子都點燈。 ──
 {const S = siteOf(PLACES.wanjin);   // 正面朝西
  put(block,paving,S.at(0,.35,-.3),[3.0,5.0,.3],S.rot);
  put(block,white,S.at(0,1.5,0),[1.1,2.3,.95],S.rot);put(prism,tile,S.at(0,1.5,.95),[2.36,1.22,.42],[0,0,S.angle + Math.PI / 2]);   // 殿身與屋頂
  put(block,white,S.at(0,.12,0),[1.0,.5,1.3],S.rot);put(prism,white,S.at(0,.12,1.3),[.5,1.0,.32],[0,0,S.angle + Math.PI / 2]);        // 中間與山牆
  put(block,gold,S.at(0,.0,1.62),[.035,.035,.32],S.rot);put(block,gold,S.at(0,.0,1.8),[.17,.035,.035],S.rot);                                   // 十字架
  put(block,white,S.at(-.82,0,0),[.72,.72,1.5],S.rot);put(block,white,S.at(-.82,0,1.5),[.8,.8,.1],S.rot);                                       // 左塔與欄杆
  put(block,white,S.at(.82,0,0),[.76,.76,1.9],S.rot);put(block,white,S.at(.82,0,1.9),[.84,.84,.1],S.rot);                                        // 右塔與欄杆
  put(block,white,S.at(.82,-.2,2.0),[.36,.1,.34],S.rot);put(prism,white,S.at(.82,-.2,2.34),[.1,.36,.1],[0,0,S.angle + Math.PI / 2]);put(block,dark,S.at(.82,-.255,2.06),[.12,.02,.2],S.rot);   // 鐘樓與鐘
  // 尖拱窗與門：磚紅的框、暖光的窗。
  const arch = (a,b,h,w,t) => {put(block,brick,S.at(a,b,h),[w,.03,t],S.rot);put(prism,brick,S.at(a,b,h + t),[.03,w,w * .55],[0,0,S.angle + Math.PI / 2]);put(block,windowLit,S.at(a,b - .012,h + .03),[w * .6,.02,t - .02],S.rot);};
  for (const a of [-.82,.82]) {arch(a,-.37,.32,.2,.34);arch(a,-.37,a < 0 ? .95 : 1.2,.2,.34);}
  arch(0,-.14,.78,.2,.26);put(block,brick,S.at(0,-.14,0),[.34,.03,.52],S.rot);put(block,dark,S.at(0,-.152,0),[.2,.02,.42],S.rot);
  for (const a of [-1.2,-.44,.42,1.22]) put(block,brick,S.at(a,-.4,0),[.1,.1,.2],S.rot);
  // 沿著塔頂、山牆、屋脊的燈串；車頭到了之後由下往上亮。
  for (const [a,top,w] of [[-.82,1.62,.4],[.82,2.02,.42]]) {string(S,[a - w,-w,top],[a + w,-w,top],6,['gold','warm'],.11,.5);string(S,[a - w,-w,top],[a - w,w,top],5,['gold','warm'],.11,.5);string(S,[a + w,-w,top],[a + w,w,top],5,['gold','warm'],.11,.5);
   string(S,[a - w,-w,.1],[a - w,-w,top],6,['white'],.1,.1,.06);string(S,[a + w,-w,.1],[a + w,-w,top],6,['white'],.1,.1,.06);}
  string(S,[-.5,-.14,1.32],[0,-.14,1.64],5,['blue','white'],.1,.6);string(S,[.5,-.14,1.32],[0,-.14,1.64],5,['blue','white'],.1,.6);
  string(S,[0,.5,1.4],[0,2.6,1.4],12,['warm','red','warm','green'],.1,.7,.03);
  bulb(S,'gold',0,0,1.86,.26,.9);bulb(S,'warm',0,-.5,.1,2.2,.3,'glow');bulb(S,'gold',0,.8,.12,1.6,.9,'glow');
  const q = S.at(-1.0,-1.25,0);tree(q[0],q[1],q[2],1.3,.36,S.s + .5,['red','gold','white','red']);
  lights.town(S.x,S.y,1.5,90,[['warm',.5],['gold',.2],['red',.15],['green',.15]],{at:S.s + 1,anywhere:true});
 }

 // ── 高雄：愛河（兩岸一路的燈、幾座橋）、伸進海裡的駁二碼頭（三棟山牆長倉庫、彩色貨櫃、碼頭燈）、河東岸的 85 大樓。 ──
 {// 愛河：每 .12 取一點，兩岸各一排燈。燈跟其他的一樣由近到遠亮（靠軌道的先亮）。
  const pts = LOVE_RIVER.map(q => project(...q)),W = .2,v = [],idx = [],RIVER = ['warm','pink','blue','warm','gold'];let n = 0;
  let joined = false;   // 上一點有沒有畫（貼著鐵路的那一段不畫）
  for (let i = 1;i < pts.length;i++) {const [px,py] = pts[i - 1],[qx,qy] = pts[i],len = Math.hypot(qx - px,qy - py),tx = (qx - px) / len,ty = (qy - py) / len;
   for (let u = 0;u < len;u += .12,n++) {const x = px + tx * u,y = py + ty * u;if (trackAt(x,y).distance < island.ballast[0] + .12) {joined = false;continue;}
    const z = Math.max(heightAt(x,y),heightAt(x - ty * W,y + tx * W),heightAt(x + ty * W,y - tx * W)) + .04,k = v.length / 3;
    v.push(x - ty * W,y + tx * W,z,x + ty * W,y - tx * W,z);if (joined) idx.push(k - 2,k - 1,k,k,k - 1,k + 1);joined = true;
    if (n % 2 === 0 && coastAt(x,y) > .15) for (const side of [-1,1]) lights.add('star',RIVER[(n >> 1) % 5],x - ty * (W + .05) * side,y + tx * (W + .05) * side,z + .07,.12);
    if (n % 10 === 6 && coastAt(x,y) > .3 && trackAt(x,y).distance > island.ballast[0] + .5) put(block,white,[x,y,z],[.06,W * 2 + .12,.05],[0,0,Math.atan2(ty,tx)]);}}
  const g = geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();island.mesh(g,river,'xmas-river').castShadow = false;
  // 駁二：碼頭面（側面沒入海裡）、三棟倉庫頭尾相接、門前的貨櫃、沿著碼頭邊的燈、碼頭尖端一盞紅燈。
  const S = siteOf(PLACES.pier2,.24);put(block,paving,S.at(0,0,-.6),[3.5,1.3,.6],S.rot);
  const WALL = ['#a79f90','#b08a6e','#9aa39c'],DOOR = ['#b5462f','#2f6f8f','#d9a531'];
  for (let k = 0;k < 3;k++) {const a = (k - 1) * 1.08;put(block,paint,S.at(a,.2,0),[.98,.5,.28],S.rot,WALL[k]);put(prism,tile,S.at(a,.2,.28),[.98,.56,.2],S.rot);
   for (let i = 0;i < 3;i++) {put(block,paint,S.at(a - .3 + i * .3,-.055,0),[.15,.02,.18],S.rot,DOOR[(i + k) % 3]);put(block,windowLit,S.at(a - .15 + i * .3,-.055,.16),[.09,.02,.06],S.rot);}
   string(S,[a - .46,-.08,.3],[a + .46,-.08,.3],8,['gold','warm','gold','red'],.1,.3 + k * .25,.02);string(S,[a - .46,.2,.5],[a + .46,.2,.5],6,['warm'],.1,.4 + k * .25,.02);}
  for (const [a,b,h,r,c] of [[-1.2,-.36,0,.2,'#d6452f'],[-.85,-.42,0,-.15,'#2f7fb0'],[-1.02,-.39,.12,.5,'#e0b030'],[.1,-.42,0,.08,'#3a9a6a'],[.48,-.38,0,-.2,'#d6452f'],[1.1,-.4,0,.1,'#2f7fb0'],[.3,-.4,.12,.3,'#e8e2d2']]) put(block,paint,S.at(a,b,h),[.3,.12,.12],[0,0,S.angle + r],c);
  for (let a = -1.6;a <= 1.61;a += .2) bulb(S,'amber',a,-.6,.07,.12,.2 + Math.abs(a) * .2);
  put(cyl,steel,S.at(-1.68,0,0),[.05,.05,.36]);bulb(S,'red',-1.68,0,.44,.2,.8);
  bulb(S,'warm',0,-.1,.1,2.4,.4,'glow');bulb(S,'pink',.3,-.4,.12,1.4,1,'glow');
  // 85 大樓：兩座塔身在上面併成一座，再往上收成尖頂。
  const T = siteOf(PLACES.tower85);put(cyl,paving,T.at(0,0,-.3),[1.5,1.5,.3]);
  for (const a of [-.27,.27]) put(block,stone,T.at(a,0,0),[.3,.34,1.25],T.rot);put(block,stone,T.at(0,0,1.25),[.84,.34,.3],T.rot);put(block,stone,T.at(0,0,1.55),[.4,.34,1.5],T.rot);
  put(taper(.3),stone,T.at(0,0,3.05),[.4,.34,.32],T.rot);put(cyl,steel,T.at(0,0,3.37),[.05,.05,.55]);
  for (const a of [-.43,.43]) string(T,[a,-.18,.15],[a,-.18,1.5],8,['cool','blue'],.1,.1,.06);
  for (const a of [-.21,.21]) string(T,[a,-.18,1.6],[a,-.18,3.0],8,['cool','blue'],.1,.9,.06);
  bulb(T,'red',0,0,3.95,.22,1.5);bulb(T,'cool',0,0,.12,1.4,.3,'glow');
 }

 // ── 其他城市：車站旁各一棵小聖誕樹（有空地才放）。 ──
 for (const c of island.cities) {if (['taipei','banqiao','kaohsiung'].includes(c.id)) continue;
  for (let i = 0;i < 24;i++) {const x = c.x + gauss() * .9,y = c.y + gauss() * .9;if (!island.clear(x,y,.25,island.ballast[0] + .55)) continue;
   tree(x,y,heightAt(x,y),.62 + c.size * .07,.19 + c.size * .012,trackAt(x,y).s,['gold','red','white','green']);break;}}

 // ── 鄉間的燈：平地上零星的聚落，全島的平原亮起來才連成一片。離軌道越遠越晚亮。 ──
 for (let i = 0,n = 0;i < 9000 && n < 900;i++) {
  const x = (rand() - .5) * island.plinth.width,y = (rand() - .5) * island.plinth.length;if (coastAt(x,y) < .2 || heightAt(x,y) > .75 || island.taken(x,y) || trackAt(x,y).distance < island.ballast[0] + .1) continue;
  n++;lights.add('dot',rand() < .8 ? 'warm' : rand() < .5 ? 'gold' : 'red',x,y,heightAt(x,y) + .05 + rand() * .08,.26 + rand() * .18);
 }

 // ── 沿線的燈：軌道兩旁的人家，越靠近軌道越密。車一過就亮，跟車看的時候燈是貼著車尾一路亮起來的。 ──
 const LINESIDE = [['warm',.42],['gold',.2],['red',.15],['green',.13],['blue',.1]];
 for (let s = 0;s < L;s += .16) {const q = path.sample(s),off = (island.ballast[0] + .25 + rand() ** 1.8 * 3.6) * (rand() < .5 ? -1 : 1),x = q.x - Math.sin(q.heading) * off,y = q.y + Math.cos(q.heading) * off;
  if (coastAt(x,y) < .15 || heightAt(x,y) > 1.1 || island.taken(x,y) || trackAt(x,y).distance < island.ballast[0] + .15) continue;
  let t = rand(),c = LINESIDE[0][0];for (const [name,w] of LINESIDE) {if ((t -= w) <= 0) {c = name;break;}}
  lights.add('dot',c,x,y,heightAt(x,y) + .05 + rand() * .08,.28 + rand() * .2,{at:s + Math.abs(off) * .5});
 }

 // ── 漁火：近海的小船，一直亮著（不等列車）。東北角與宜蘭外海最密（冬天的夜釣），其餘零星。 ──
 const hull = named('boat-hull','#3a4652',{roughness:.7}),cabin = named('boat-cabin','#e9e4d6',{roughness:.8});
 const boat = (x,y) => {const a = rand() * Math.PI,c = rand() < .6 ? 'cool' : rand() < .5 ? 'green' : 'white';
  put(island.box,hull,[x,y,.035],[.42,.14,.09],[0,0,a]);put(island.box,cabin,[x + Math.cos(a) * .08,y + Math.sin(a) * .08,.11],[.13,.1,.08],[0,0,a]);
  lights.add('star',c,x,y,.24,.34,{always:true});lights.add('glow',c,x,y,.03 + rand() * .01,1.3,{always:true});};
 const fleet = (lon,lat,r,n) => {const [cx,cy] = project(lon,lat);for (let i = 0,k = 0;i < n * 12 && k < n;i++) {const x = cx + gauss() * r,y = cy + gauss() * r;if (seaAt(x,y,.9)) {boat(x,y);k++;}}};
 fleet(121.95,25.15,4.5,14);fleet(122.05,24.75,3.5,9);fleet(121.75,23.6,4,5);fleet(121.35,22.6,3.5,4);fleet(120.3,22.35,3.5,7);fleet(120.0,23.4,3,5);fleet(120.75,24.75,3.5,5);fleet(121.3,25.3,3,5);

 // ── 海面上的光：夕陽落在台灣海峽（西南西）、月光在東南、日出在太平洋（東南東）。一長條淡光加一片碎光，越靠近太陽越寬。 ──
 const shimmer = (slot,color,from,deg,len,width) => {
  const [dx,dy] = bearing(deg),ang = Math.atan2(dy,dx);
  // 淡光一段一段鋪：兩頭都還在海上、在底座裡的才放（不然會伸出底座外）。
  for (let i = 0;i < 9;i++) {const t = (i + .5) / 9,half = len / 9,x = from[0] + dx * len * t,y = from[1] + dy * len * t;
   if (seaAt(x - dx * half,y - dy * half,.05) && seaAt(x + dx * half,y + dy * half,.05)) lights.add('path',color,x,y,.02,[half * 2.6,width * (.5 + t * .9)],{slot,spin:ang});}
  for (let i = 0;i < 130;i++) {const t = Math.sqrt(rand()),o = gauss() * width * (.2 + t * .6),x = from[0] + dx * len * t - dy * o,y = from[1] + dy * len * t + dx * o;
   if (seaAt(x,y,.25)) lights.add('path',color,x,y,.03 + rand() * .01,[.5 + rand() * .9,.16 + rand() * .1],{slot,spin:ang + Math.PI / 2});}
 };
 lights.color('sunpath','#ff9a55');lights.color('moonpath','#bcd4ff');lights.color('dawnpath','#ff9468');
 shimmer('sunset','sunpath',project(120.12,22.75),245,24,4.2);
 shimmer('night','moonpath',project(121.2,22.62),150,22,3.4);
 shimmer('day','dawnpath',project(121.62,23.75),115,13,4.2);

 // ── 燈光列車留下的燈串：軌道兩側各一排彩色小燈，中間一道暖光。車尾過了才亮，繞一圈整條環島線都亮著。 ──
 const STRING = ['gold','red','green','white','blue'];
 for (let s = 0,i = 0;s < L;s += .62,i++) {const q = path.sample(s),sx = -Math.sin(q.heading),sy = Math.cos(q.heading),g0 = q.z - .4;
  for (const side of [-1,1]) {const o = side * (island.ballast[0] + .14);lights.add('star',STRING[(i + (side > 0 ? 2 : 0)) % STRING.length],q.x + sx * o,q.y + sy * o,g0 + .16,.3,{at:s,trail:true});}
  if (i % 3 === 0) lights.add('glow','warm',q.x,q.y,g0 + .26,2.6,{at:s,trail:true});}

 island.finish();
 const update = island.update;
 return {...island,
  update(time,period = 'day',ctx) {
   const t = THEMES[period] || THEMES.day;for (const [m,k] of festive) m.emissiveIntensity = t.festive * k;
   island.setTrail(!!ctx && TRAIL_CARS.has(ctx.id));return update(time,period,ctx);
  }
 };
}
