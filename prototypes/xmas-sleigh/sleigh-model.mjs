// 聖誕老人雪橇列車（xmas-sleigh-1210）：麋鹿隊＋聖誕老人雪橇的地圖網格，程式生成、不經 Blender。
// 輸出格式同 rail-3d/assets/blender-map-v1：非索引三角形，每頂點 Float32×10 [x,y,z,nx,ny,nz,r,g,b,gloss]，
// +X 前、+Y 左、+Z 上，最低點 z=0；顏色直接寫 sRGB（同 blender-map-v1，不做線性轉換）。
// 麋鹿照聖誕換裝丙的畫風（rail-3d/xmas-outfit.js：胖胖的管狀鹿角＋往前的分叉、紅項圈掛金鈴鐺），**不做紅鼻子**。
// 聖誕老人是一般民俗造型（紅衣白毛邊、白鬍子、紅帽白毛球），不像任何授權角色。
// 地圖跟車距離要認得出來：麋鹿與雪橇都是 Q 版大尺寸（一頭鹿約 4.5 m 長、鹿角尖約 4.5 m 高），輪廓大、顏色分明。
import * as THREE from '../../rail-3d/vendor/three.module.js';

// ── 顏色（sRGB hex）與光澤（地圖 shader 的 gloss；>.78 且深藍色會被 prepareWindowLighting 當車窗，夜裡發暖光） ──
export const C = {
 fur:0x9a6440,furDark:0x7a4c30,belly:0xf1dcc0,muzzle:0xc99a6c,nose:0x3d2a22,hoof:0x3b2a20,eye:0x241a16,
 antler:0xd8ad73,earIn:0xf0b9a6,tail:0xfbf7ef,
 red:0xd23a33,redDark:0xa82b27,gold:0xf0b02a,
 sleigh:0xc8322c,sleighIn:0x8e2420,trim:0xe8bf55,runner:0xe0b04a,cushion:0x2f6b45,
 suit:0xd8352f,fur2:0xfbf7ef,skin:0xf3c9a8,cheek:0xe89a86,beard:0xf8f6f0,boot:0x2a2422,belt:0x26201e,mitten:0x2f6b45,
 sack:0xd9b98c,sackDark:0xbf9b6c,gift:0x3f8f55,pane:0x2b3340,
};
const GLOSS = {matte:.18,fur:.22,cloth:.28,lacquer:.58,metal:.72,pane:.86};

// ── 小工具：在一個 Group 裡擺零件，最後 bake() 合成一個網格 ──
export function createKit() {
 const root = new THREE.Group(),geos = [];
 const V = (x,y,z) => new THREE.Vector3(x,y,z);
 const meshOf = (g,color,gloss) => {geos.push(g);const m = new THREE.Mesh(g);m.userData = {color,gloss};return m;};
 function place(parent,g,color,gloss,pos = [0,0,0],scale = 1,rot = [0,0,0]) {
  const m = meshOf(g,color,gloss);m.position.set(...pos);m.scale.set(...(Array.isArray(scale) ? scale : [scale,scale,scale]));m.rotation.set(...rot);parent.add(m);return m;}
 // 橢球（球體依三軸半徑縮放），seg：[經線,緯線]
 const ell = (parent,c,r,color,gloss = GLOSS.fur,rot = [0,0,0],seg = [12,8]) => place(parent,new THREE.SphereGeometry(1,seg[0],seg[1]),color,gloss,c,r,rot);
 // 小顆（半徑 < .2 m）用 20 面，地圖距離看不出差別，三角形省四倍
 const ico = (parent,c,r,color,gloss = GLOSS.matte) => place(parent,new THREE.IcosahedronGeometry(1,r < .2 ? 0 : 1),color,gloss,c,r);
 // 兩點之間的圓柱（四肢、支柱），r0 在 a 端、r1 在 b 端
 // open：不封兩端（關節球蓋得住）；joint＝false：b 端不補關節球。
 function limb(parent,a,b,r0,r1,color,gloss = GLOSS.fur,seg = 8,{open = false,joint = true} = {}) {
  const A = V(...a),B = V(...b),d = B.clone().sub(A),len = d.length(),g = new THREE.CylinderGeometry(r1,r0,len,seg,1,open);
  const m = meshOf(g,color,gloss);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());parent.add(m);
  if (joint) ico(parent,b,r1 * 1.02,color,gloss);return m;}
 function tube(parent,pts,r,color,gloss = GLOSS.fur,{tseg = 10,rseg = 6,caps = true} = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)));place(parent,new THREE.TubeGeometry(c,tseg,r,rseg,false),color,gloss);
  if (caps) {ico(parent,c.getPoint(0).toArray(),r * 1.04,color,gloss);ico(parent,c.getPoint(1).toArray(),r * 1.1,color,gloss);}return c;}
 const box = (parent,c,s,color,gloss = GLOSS.lacquer,rot = [0,0,0]) => place(parent,new THREE.BoxGeometry(1,1,1),color,gloss,c,s,rot);
 // 甜甜圈：預設圈面朝 z（水平一圈），rot 轉
 const torus = (parent,c,R,r,color,gloss = GLOSS.cloth,rot = [0,0,0],sc = [1,1,1]) => place(parent,new THREE.TorusGeometry(R,r,5,14),color,gloss,c,sc,rot);
 // 圓錐：底在 c、尖朝 +z（rot 再轉）
 const cone = (parent,c,r,h,color,gloss = GLOSS.cloth,rot = [0,0,0]) => place(parent,new THREE.ConeGeometry(r,h,12).translate(0,h / 2,0).rotateX(Math.PI / 2),color,gloss,c,1,rot);
 // 金鈴鐺（同 xmas-outfit.js 的車床輪廓），鈴口朝下，掛點在頂上
 const bellGeo = () => new THREE.LatheGeometry([[0,1.02],[.22,1.0],[.38,.9],[.46,.68],[.52,.42],[.62,.2],[.8,.06],[.84,0],[.74,-.03],[0,-.03]].reverse().map(([a,b]) => new THREE.Vector2(a,b)),12).rotateX(Math.PI / 2);
 function bell(parent,[x,y,z],r) {place(parent,bellGeo(),C.gold,GLOSS.metal,[x,y,z - r * 1.02],r);ico(parent,[x,y,z - r * 1.12],r * .2,C.gold,GLOSS.metal);}
 // 合併：轉到根座標、寫成 blender-map-v1 的 10 個 float。ground＝true 時最低點歸到 z=0；
 // 麋鹿身體與各格腳是同一頭鹿拆開的，地面固定在 z=0（站著的蹄底），不能各自歸零，傳 false。
 function bake({ground = true} = {}) {
  root.updateMatrixWorld(true);const out = [],v = new THREE.Vector3(),n = new THREE.Vector3(),nm = new THREE.Matrix3();
  root.traverse(o => {
   if (!o.isMesh) return;const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry,p = g.getAttribute('position');
   if (!g.getAttribute('normal')) g.computeVertexNormals();const q = g.getAttribute('normal'),{color,gloss} = o.userData;
   const r = (color >> 16 & 255) / 255,gg = (color >> 8 & 255) / 255,b = (color & 255) / 255;nm.getNormalMatrix(o.matrixWorld);
   for (let i = 0;i < p.count;i++) {v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);n.fromBufferAttribute(q,i).applyMatrix3(nm).normalize();out.push(v.x,v.y,v.z,n.x,n.y,n.z,r,gg,b,gloss);}
   if (g !== o.geometry) g.dispose();
  });
  let data = new Float32Array(out);
  // 地面歸零：最低點 z=0
  let zmin = Infinity,xmin = Infinity,xmax = -Infinity;for (let i = 0;i < data.length;i += 10) {zmin = Math.min(zmin,data[i + 2]);xmin = Math.min(xmin,data[i]);xmax = Math.max(xmax,data[i]);}
  if (ground) for (let i = 0;i < data.length;i += 10) data[i + 2] -= zmin;
  geos.forEach(g => g.dispose());return data;
 }
 return {root,V,place,ell,ico,limb,tube,box,torus,cone,bell,bake};
}

// ── 麋鹿的四條腿：奔跑循環（橫向襲步：左後 0、右後 .12、左前 .5、右前 .62），每條腿前半圈蹄踩地往後划、後半圈抬起往前送 ──
// 蹄的軌跡先定好，再用兩節腿（大腿 L1、小腿 L2）反解膝蓋：前腳膝蓋往前彎、後腳往後彎。蹄心 z=.15（蹄底貼地 z=0）。
const LEG = {L1:.88,L2:.86,hoofZ:.15,
 front:{hx:.95,hz:1.75,c:.15,A:.5,H:.55,bend:1},hind:{hx:-1.0,hz:1.85,c:-.15,A:.5,H:.45,bend:-1}};
const GAIT = [['hind',1,0],['hind',-1,.12],['front',1,.5],['front',-1,.62]];   // [前／後, 左(+1)／右(-1), 相位偏移]
export function hoofAt(kind,phase) {
 const L = LEG[kind],base = L.hx + L.c;
 if (phase === 'stand') return [base,LEG.hoofZ];
 const p = ((phase % 1) + 1) % 1;
 if (p < .5) return [base + L.A * (1 - 4 * p),LEG.hoofZ];                     // 踩地：前→後
 const u = (p - .5) * 2;return [base - L.A * Math.cos(Math.PI * u),LEG.hoofZ + L.H * Math.sin(Math.PI * u)];   // 抬腳：後→前
}
export function kneeOf([hx,hz],[fx,fz],bend) {
 let dx = fx - hx,dz = fz - hz,d = Math.hypot(dx,dz);const {L1,L2} = LEG,dmax = L1 + L2 - .002;
 if (d > dmax) {fx = hx + dx / d * dmax;fz = hz + dz / d * dmax;dx = fx - hx;dz = fz - hz;d = dmax;}
 const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d),h = Math.sqrt(Math.max(0,L1 * L1 - a * a)),ux = dx / d,uz = dz / d;
 return {knee:[hx + a * ux + bend * h * -uz,hz + a * uz + bend * h * ux],hoof:[fx,fz]};
}
function gallopLegs(k,g,legs) {
 const {limb,ico} = k;
 for (const [kind,sd,off] of GAIT) {
  const L = LEG[kind],y = sd * .32,phase = legs === 'stand' ? 'stand' : legs + off;
  const {knee,hoof} = kneeOf([L.hx,L.hz],hoofAt(kind,phase),L.bend);
  const H3 = [L.hx,y,L.hz],K3 = [knee[0],y,knee[1]],F3 = [hoof[0],y,hoof[1]];
  // 腳每格都要重畫一份（九格），圓柱少邊、不封口、蹄心不補關節球，一格約 500 三角形
  limb(g,H3,K3,.25,.17,C.fur,GLOSS.fur,6,{open:true});limb(g,K3,F3,.16,.13,C.furDark,GLOSS.fur,6,{open:true,joint:false});ico(g,F3,.15,C.hoof,GLOSS.lacquer);
 }
}

// ── 一頭麋鹿：原點在四蹄中間的地面、朝 +x；s＝大小（1＝身長約 4.5 m、鹿角尖約 4.5 m 高） ──
// body：畫身體（腳以外全部）；legs：null＝不畫腳、'stand'＝站著、0～1 的數字＝奔跑循環的相位。
// 地圖上身體一個網格、腳另外八格奔跑＋一格站立，照時間換格（見 rail-3d/integration/map3d.js 的雪橇段）。
export function reindeer(k,parent,[x0,y0],s = 1,{body = true,legs = null} = {}) {
 const g = new THREE.Group();g.position.set(x0,y0,0);g.scale.setScalar(s);parent.add(g);
 const {ell,ico,limb,tube,torus,bell,V} = k;
 if (legs !== null) gallopLegs(k,g,legs);
 if (!body) return g;
 // 身體（前高後低一點）、肚子與胸口奶油色
 ell(g,[0,0,2.0],[1.5,.6,.7],C.fur,GLOSS.fur,[0,-.1,0]);
 ell(g,[.75,0,1.72],[.75,.5,.5],C.belly,GLOSS.fur,[0,-.1,0],[10,7]);
 // 脖子、頭、口鼻、鼻頭（深棕，不做紅鼻子）、眼睛、耳朵
 limb(g,[1.1,0,2.3],[1.7,0,3.05],.38,.3,C.fur);
 ell(g,[1.92,0,3.22],[.5,.42,.42],C.fur);
 ell(g,[2.36,0,3.08],[.36,.27,.25],C.muzzle,GLOSS.fur,[0,.12,0],[10,7]);
 ico(g,[2.7,0,3.12],.1,C.nose,GLOSS.lacquer);
 for (const sd of [-1,1]) ico(g,[2.2,sd * .27,3.36],.07,C.eye,GLOSS.lacquer);
 for (const sd of [-1,1]) {
  ell(g,[1.78,sd * .44,3.5],[.12,.32,.1],C.furDark,GLOSS.fur,[sd * -.5,0,0],[8,6]);
  ell(g,[1.8,sd * .46,3.5],[.06,.22,.07],C.earIn,GLOSS.fur,[sd * -.5,0,0],[8,6]);
 }
 // 鹿角：同換裝丙（主幹往外往上往後、兩根分叉往前），粗一點、顏色淺一點才看得出來
 const r = .1;
 for (const sd of [-1,1]) {
  const main = tube(g,[V(1.86,sd * .16,3.58),V(1.8,sd * .3,4.0),V(1.68,sd * .55,4.35),V(1.5,sd * .7,4.55)],r,C.antler,GLOSS.matte,{tseg:8,rseg:6});
  const a = main.getPoint(.42),b = main.getPoint(.74);
  tube(g,[a,V(a.x + .16,a.y + sd * .03,a.z + .16),V(a.x + .28,a.y + sd * .02,a.z + .34)],r * .85,C.antler,GLOSS.matte,{tseg:6,rseg:5});
  tube(g,[b,V(b.x + .14,b.y - sd * .04,b.z + .12),V(b.x + .22,b.y - sd * .06,b.z + .26)],r * .8,C.antler,GLOSS.matte,{tseg:6,rseg:5});
 }
 // 白色短尾巴
 ell(g,[-1.52,0,2.35],[.2,.16,.24],C.tail,GLOSS.fur,[0,.5,0],[8,6]);
 // 紅項圈＋正中一顆金鈴鐺（同換裝丙），背上一條紅色挽帶
 torus(g,[1.32,0,2.5],.46,.09,C.red,GLOSS.cloth,[0,Math.PI / 2 - .55,0],[1,1.05,1]);
 bell(g,[1.72,0,2.2],.26);
 torus(g,[-.05,0,2.02],.7,.08,C.red,GLOSS.cloth,[0,Math.PI / 2,0],[1,.9,1.05]);
 return g;
}

// ── 經典紅雪橇＋聖誕老人（＋可選一個禮物袋）：原點在雪橇中間的地面，朝 +x ──
export function sleigh(k,parent,{sack = true,lantern = false} = {}) {
 const g = new THREE.Group();parent.add(g);const {ell,ico,limb,tube,box,torus,cone,place,V} = k;
 // 側板：側面輪廓（x,z）擠出一片，左右各一片
 const prof = [[-3.1,.72],[2.1,.72],[2.85,.95],[3.3,1.45],[3.45,2.05],[3.3,2.45],[2.95,2.5],[2.75,2.2],[2.35,1.72],[1.4,1.5],[-.6,1.55],[-1.9,1.85],[-2.7,2.55],[-3.15,2.95],[-3.5,2.85],[-3.45,2.2],[-3.3,1.3]];
 const shape = new THREE.Shape(prof.map(([x,z]) => new THREE.Vector2(x,z)));
 const side = new THREE.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:1,curveSegments:4});side.rotateX(Math.PI / 2);   // shape 的 y → z；擠出方向 z → −y
 for (const sd of [-1,1]) place(g,side.clone(),C.sleigh,GLOSS.lacquer,[0,sd > 0 ? 1.34 : -1.12,0]);
 side.dispose();
 // 側板上緣金邊（沿輪廓上緣）、前端金色捲花
 const rim = [[-3.4,2.88],[-3.0,2.9],[-2.6,2.5],[-1.85,1.83],[-.6,1.57],[1.4,1.52],[2.35,1.74],[2.8,2.25],[3.0,2.52],[3.32,2.45]];
 for (const sd of [-1,1]) {
  tube(g,rim.map(([x,z]) => V(x,sd * 1.34,z)),.07,C.trim,GLOSS.metal,{tseg:40,rseg:5,caps:false});
  const c = [2.55,sd * 1.37,1.6],pts = [];for (let i = 0;i <= 14;i++) {const a = i / 14 * Math.PI * 1.7,rr = .38 * (1 - i / 20);pts.push(V(c[0] + Math.cos(a + 2.2) * rr,c[1],c[2] + Math.sin(a + 2.2) * rr));}
  tube(g,pts,.06,C.trim,GLOSS.metal,{tseg:16,rseg:5,caps:false});
 }
 // 車身內：地板、後座靠背、前擋板（紅）、綠絨座墊
 box(g,[-.4,0,1.0],[5.2,2.3,.5],C.sleighIn);
 box(g,[-3.2,0,1.95],[.35,2.3,1.9],C.sleigh,GLOSS.lacquer,[0,-.22,0]);
 box(g,[2.45,0,1.42],[.3,2.3,.9],C.sleigh,GLOSS.lacquer,[0,.35,0]);
 box(g,[-2.2,0,1.42],[1.6,2.2,.44],C.cushion,GLOSS.cloth);
 // 滑板（金色，前端往上捲）與支柱
 for (const sd of [-1,1]) {
  const y = sd * 1.12;
  tube(g,[V(-3.55,y,.42),V(-3.4,y,.16),V(-2.4,y,.11),V(1.8,y,.11),V(2.9,y,.22),V(3.6,y,.62),V(3.95,y,1.25),V(3.8,y,1.75),V(3.45,y,1.78),V(3.4,y,1.45),V(3.62,y,1.35)],.13,C.runner,GLOSS.metal,{tseg:36,rseg:6});
  for (const x of [-2.6,-.4,1.7]) limb(g,[x,y,.15],[x,y * 1.02,.8],.07,.07,C.runner,GLOSS.metal,6);
 }
 // 聖誕老人：坐在座墊上，面朝前
 const sx = -2.0;
 ell(g,[sx,0,2.42],[.78,.82,.86],C.suit,GLOSS.cloth);                         // 身體
 ell(g,[sx + .7,0,2.0],[.12,.22,.36],C.fur2,GLOSS.cloth,[0,-.08,0],[8,6]);     // 前襟白毛邊（腰帶以下）
 torus(g,[sx + .02,0,2.2],.79,.08,C.belt,GLOSS.lacquer,[0,0,0],[1,1.03,1]);    // 黑腰帶
 box(g,[sx + .82,0,2.2],[.06,.26,.2],C.gold,GLOSS.metal);                       // 金扣
 for (const sd of [-1,1]) {                                                       // 腿伸向前、黑靴
  limb(g,[sx + .35,sd * .36,1.85],[sx + 1.2,sd * .38,1.95],.3,.26,C.suit,GLOSS.cloth);
  limb(g,[sx + 1.2,sd * .38,1.95],[sx + 1.35,sd * .38,1.45],.24,.22,C.suit,GLOSS.cloth);
  ell(g,[sx + 1.5,sd * .38,1.35],[.34,.2,.18],C.boot,GLOSS.lacquer,[0,0,0],[10,6]);
 }
 for (const sd of [-1,1]) {                                                       // 手臂往前握韁繩
  limb(g,[sx + .1,sd * .72,2.9],[sx + .8,sd * .62,2.55],.22,.2,C.suit,GLOSS.cloth);
  ell(g,[sx + .95,sd * .58,2.55],[.17,.15,.15],C.mitten,GLOSS.cloth,[0,0,0],[8,6]);
  torus(g,[sx + .72,sd * .63,2.6],.2,.06,C.fur2,GLOSS.cloth,[0,Math.PI / 2 - .5,0]);
 }
 ell(g,[sx + .05,0,3.52],[.44,.44,.44],C.skin,GLOSS.fur);                       // 臉
 ell(g,[sx + .3,0,3.2],[.4,.52,.46],C.beard,GLOSS.fur,[0,.2,0]);               // 白鬍子（圓胖）
 for (const sd of [-1,1]) ell(g,[sx + .46,sd * .15,3.43],[.12,.17,.08],C.beard,GLOSS.fur,[sd * .3,0,0],[8,6]);   // 八字鬍
 ico(g,[sx + .48,0,3.56],.09,C.cheek,GLOSS.fur);                                // 鼻子（膚色偏粉，不是紅鼻子）
 for (const sd of [-1,1]) ico(g,[sx + .4,sd * .17,3.68],.05,C.eye,GLOSS.lacquer);
 ell(g,[sx + .35,0,3.84],[.12,.32,.07],C.beard,GLOSS.fur,[0,0,0],[8,6]);        // 眉毛
 torus(g,[sx + .02,0,3.86],.42,.12,C.fur2,GLOSS.cloth);                         // 帽緣白毛
 cone(g,[sx,0,3.9],.43,.95,C.suit,GLOSS.cloth,[0,-.55,0]);                      // 紅帽往後倒
 ico(g,[sx - .95 * Math.sin(.55),0,3.9 + .95 * Math.cos(.55)],.17,C.fur2,GLOSS.cloth);   // 帽尖白毛球（圓錐尖）
 // 韁繩：手套往前到車頭
 for (const sd of [-1,1]) tube(g,[V(sx + .95,sd * .58,2.55),V(1.2,sd * .55,2.3),V(2.7,sd * .55,2.15),V(3.65,sd * .7,1.95)],.035,C.redDark,GLOSS.cloth,{tseg:12,rseg:4,caps:false});
 // 挽繩：雪橇前端兩條紅繩往前接麋鹿隊（跟麋鹿那節後緣的挽繩同高同位置）
 for (const sd of [-1,1]) tube(g,[V(2.9,sd * .78,1.55),V(3.5,sd * .78,1.75),V(3.98,sd * .78,1.85)],.07,C.red,GLOSS.cloth,{tseg:6,rseg:5,caps:false});
 // 一個禮物袋（後座、聖誕老人背後偏一側），袋口紅繩
 if (sack) {
  ell(g,[-2.85,.5,2.45],[.6,.62,.75],C.sack,GLOSS.cloth,[0,.25,.3],[12,8]);
  ell(g,[-3.05,.55,3.25],[.24,.26,.22],C.sackDark,GLOSS.cloth,[0,.4,0],[8,6]);
  torus(g,[-2.98,.53,3.07],.22,.06,C.red,GLOSS.cloth,[0,-.4,0]);
 }
 // 前擋板上一盞提燈（深藍玻璃側面，夜裡照地圖既有的車窗發光規則亮暖光）
 if (lantern) {
  limb(g,[2.45,-.95,1.8],[2.45,-.95,2.42],.04,.04,C.trim,GLOSS.metal,6);
  box(g,[2.45,-.95,2.66],[.32,.32,.4],C.pane,GLOSS.pane);
  box(g,[2.45,-.95,2.44],[.4,.4,.06],C.trim,GLOSS.metal);cone(g,[2.45,-.95,2.86],.28,.22,C.trim,GLOSS.metal);ico(g,[2.45,-.95,3.12],.06,C.trim,GLOSS.metal);
 }
 return g;
}

// ── 小禮物雪橇（尾車）：金色小雪橇載一個大禮物袋 ──
export function giftSled(k,parent) {
 const g = new THREE.Group();parent.add(g);const {ell,tube,box,torus,limb,V} = k;
 box(g,[0,0,.95],[3.2,2.3,.55],C.gift,GLOSS.lacquer);
 for (const sd of [-1,1]) {box(g,[0,sd * 1.1,1.3],[3.3,.16,.5],C.gift,GLOSS.lacquer);tube(g,[V(-1.65,sd * 1.18,1.58),V(1.65,sd * 1.18,1.58)],.06,C.trim,GLOSS.metal,{tseg:2,rseg:5,caps:false});}
 for (const sd of [-1,1]) {const y = sd * 1.0;tube(g,[V(-1.9,y,.35),V(-1.7,y,.13),V(1.2,y,.11),V(1.9,y,.3),V(2.25,y,.8),V(2.05,y,1.15),V(1.8,y,1.0)],.11,C.runner,GLOSS.metal,{tseg:24,rseg:6});
  for (const x of [-1.2,.9]) limb(g,[x,y,.14],[x,y,.7],.06,.06,C.runner,GLOSS.metal,6);}
 ell(g,[-.1,0,2.2],[1.05,.98,1.05],C.sack,GLOSS.cloth,[0,.15,0],[14,10]);
 ell(g,[-.25,0,3.28],[.36,.38,.3],C.sackDark,GLOSS.cloth,[0,.3,0],[8,6]);
 torus(g,[-.2,0,3.05],.32,.08,C.red,GLOSS.cloth);
 // 拖桿：往前接雪橇
 for (const sd of [-1,1]) tube(g,[V(1.7,sd * .5,1.0),V(2.3,sd * .5,1.15)],.06,C.red,GLOSS.cloth,{tseg:2,rseg:5,caps:false});
 return g;
}

// ── 麋鹿隊（頭車）：pairs＝1（兩頭並排）或 2（四頭兩排）；後緣兩條挽繩接雪橇 ──
// body／legs 同 reindeer；並排兩頭的相位錯開 .25（不然兩頭腳步一模一樣，看起來像鏡子）。
export function team(k,parent,pairs,{body = true,legs = null} = {}) {
 const g = new THREE.Group();parent.add(g);const {tube,V} = k;
 const xs = pairs === 2 ? [2.6,-2.45] : [0],Y = .8,at = (i,o) => legs === null || legs === 'stand' ? legs : legs + o + i * .5;
 xs.forEach((x,i) => {reindeer(k,g,[x,Y],1,{body,legs:at(i,0)});reindeer(k,g,[x + .25,-Y],1,{body,legs:at(i,.25)});});
 if (!body) return g;
 // 挽繩：最後一排的挽帶往後到這節後緣；四頭時前排的挽帶也接到後排
 const rearX = Math.min(...xs) - 1.75;
 for (const sd of [-1,1]) {
  tube(g,[V(Math.min(...xs) + .1,sd * Y,2.0),V(Math.min(...xs) - 1.0,sd * .78,1.85),V(rearX,sd * .78,1.85)],.07,C.red,GLOSS.cloth,{tseg:6,rseg:5,caps:false});
  if (pairs === 2) tube(g,[V(xs[0] - .1,sd * Y,2.0),V((xs[0] + xs[1]) / 2,sd * Y,2.15),V(xs[1] + 1.4,sd * Y,2.45)],.06,C.red,GLOSS.cloth,{tseg:6,rseg:5,caps:false});
 }
 return g;
}

// ── 三款外觀 ──
export const VARIANTS = {
 a:{name:'A 兩頭並排＋紅雪橇（後座一個禮物袋）',pairs:1,cars:['team','sleigh'],sack:true},
 // 四頭分成兩節（每節兩頭並排，共用同一個網格）：一節四頭會超過每個網格 8,000 三角形，兩節在彎道也比較順。
 b:{name:'B 四頭（兩節各兩頭）＋紅雪橇（不放禮物袋）',pairs:1,cars:['team','team','sleigh'],sack:false},
 c:{name:'C 兩頭並排＋紅雪橇＋小禮物雪橇（尾車一個大禮物袋）',pairs:1,cars:['team','sleigh','gift'],sack:false},
};

const bounds = data => {const min = [Infinity,Infinity,Infinity],max = [-Infinity,-Infinity,-Infinity];
 for (let i = 0;i < data.length;i += 10) for (let j = 0;j < 3;j++) {min[j] = Math.min(min[j],data[i + j]);max[j] = Math.max(max[j],data[i + j]);}return {min,max};};
// 地圖上麋鹿的腳換幾格（奔跑一圈）；另有一格站立（停站時用）。
export const LEG_FRAMES = 8;
// 產一款的每個網格：{part,family,data(Float32Array),tris,min,max,widthM}。part：team（麋鹿身體）、legs-0…legs-7、legs-stand、sleigh、gift。
// 錨點：每個網格補兩個零面積三角形（畫不出東西），錨在「同一節」所有網格聯集外框的兩個對角，y 用全款共同的 ±W/2。
// 地圖（rail-3d/integration/map3d.js）與 App 都用每個網格自己的外框算縮放與位移：錨齊之後，
// 同一節的身體與每一格腳外框完全相同、疊得剛好；各節寬度也一樣，widthM＝W 時都是 1:1。
export function buildVariant(id,{lantern = false} = {}) {
 const v = VARIANTS[id];if (!v) throw Error('沒有這款：' + id);
 const make = (part,fn,opt) => {const k = createKit();fn(k);return {part,data:k.bake(opt)};};
 const raw = [];
 for (const car of [...new Set(v.cars)]) {
  if (car === 'team') {
   raw.push({...make('team',k => team(k,k.root,v.pairs,{body:true,legs:null}),{ground:false}),family:'team'});
   for (let f = 0;f < LEG_FRAMES;f++) raw.push({...make('legs-' + f,k => team(k,k.root,v.pairs,{body:false,legs:f / LEG_FRAMES}),{ground:false}),family:'team'});
   raw.push({...make('legs-stand',k => team(k,k.root,v.pairs,{body:false,legs:'stand'}),{ground:false}),family:'team'});
  } else if (car === 'sleigh') raw.push({...make('sleigh',k => sleigh(k,k.root,{sack:v.sack,lantern})),family:'sleigh'});
  else raw.push({...make('gift',k => giftSled(k,k.root)),family:'gift'});
 }
 const half = Math.ceil(Math.max(...raw.map(r => {const b = bounds(r.data);return Math.max(-b.min[1],b.max[1]);})) * 100) / 100;
 const box = {};for (const r of raw) {const b = bounds(r.data),f = box[r.family] ||= {min:[Infinity,-half,0],max:[-Infinity,half,-Infinity]};
  f.min[0] = Math.min(f.min[0],b.min[0]);f.max[0] = Math.max(f.max[0],b.max[0]);f.min[2] = Math.min(f.min[2],b.min[2]);f.max[2] = Math.max(f.max[2],b.max[2]);}
 return raw.map(({part,family,data}) => {
  const f = box[family],extra = [];for (const c of [f.min,f.max]) for (let k = 0;k < 3;k++) extra.push(c[0],c[1],c[2],0,0,1,0,0,0,0);
  const d = new Float32Array(data.length + extra.length);d.set(data);d.set(extra,data.length);const b = bounds(d);
  return {part,family,data:d,tris:d.length / 30 - 2,...b,widthM:half * 2};
 });
}
