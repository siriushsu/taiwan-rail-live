// 台鐵對號車的客室。底子只留車身牆面、窗洞與兩端隔間，椅子、天花板、燈、行李架、窗簾照各車款的實車重做。
// 座標沿用底子：眼睛在 y=0，地板在 y=FLOOR，z 往車頭是負的。下面的高度都從地板算起。
export const FLOOR = -1.4955;
const WHITE = 0xe6e6e2, STEEL = 0xa9b0b2, BLACK = 0x1b1d1f, X = [-1.135, -.655, .655, 1.135];

// seat：椅布顏色與花樣；cover：頭枕布與垂在後面的長度；shell：椅背硬殼；arm：扶手側板；grip：椅背提把
// 同一班車每次進來都一樣：車次換成種子。捲簾放下多少（0～1），row 從車尾數、side 是面向車頭的右 1 左 -1。車外看到的同一扇窗也問這裡
export const seedOf = train => [...String(train)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
export const blind = (seed, row, side) => { let h = Math.imul(seed ^ (row * 2 + (side > 0) + 1) * 0x9e3779b9, 2246822519); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = (h ^ h >>> 13) >>> 0; return h % 1000 < 130 ? .2 + (h >>> 12) % 1000 / 1700 : 0; };
export const CARS = {
  // 新自強：灰底細點織布、薄頭枕布、淺灰桌板與車廂圖；封閉式行李架、正中間接光頂板、兩側一段段的燈條
  emu3000: { rows: 13, seat: [0x595a5f, 25], cover: [0x96999a, .012], shell: 0xb3b8b8, arm: 0x2a2c2f, grip: 'knob', back: 'table', floor: [0x3d3f43, 0x26282b], wall: 0xe9e9e6, end: 0xdcdcd8, ring: 0xe2e2de, roof: 'shell', lamp: 'line', blinds: 1 },
  // 太魯閣：黑底湖水綠碎花、白頭枕布、灰藍硬殼；封閉式行李架、發光頂板、兩排斜格燈；橘木色端牆
  temu1000: { rows: 13, seat: [0x1f3b41, 26], cover: [0xe9e8e2, .20], shell: 0x6b7890, arm: 0x7d7a86, grip: 'slot', back: 'net', floor: [0x55565a, 0x3a3b3e], wall: 0xe6e8ea, end: 0xb8703a, ring: 0xdfe1e3, roof: 'shell', lamp: 'grid', blinds: 1 },
  // 推拉式：紅絨布、灰頭枕布、深橄欖色椅背、米色側板；綠地板、淺綠窗簾、金屬條行李架
  'pp-e1000': { rows: 14, seat: [0xa01d24, 27], cover: [0x93969a, .17], shell: 0x3f3c31, arm: 0xb3ab95, grip: 'loop', back: 'plain', floor: [0x3c7a58, 0x34393a], wall: 0xe2e1da, end: 0xdad9d1, ring: 0x9aa1a3, roof: 'dome', lamp: 'panel', drape: 0xc3cdb0, wide: 1 },
  // DR3100：同型的椅子，紅地板、米色窗簾
  dr3100: { rows: 14, seat: [0xa81d2e, 27], cover: [0xe3e1da, .17], shell: 0x5a5335, arm: 0xbab29c, grip: 'loop', back: 'plain', floor: [0x9a3a34, 0x4b4644], wall: 0xdadbd6, end: 0xd2d4d0, ring: 0x9aa1a3, roof: 'dome', lamp: 'panel', drape: 0xdccfae, wide: 1 },
  // 莒光號：深藍底海浪紋、黃頭枕布、米色側板；紅褐地板、褐色牆、淺色印花窗簾
  'e200-chukuang': { rows: 13, seat: [0x1e3450, 28], cover: [0xe5a913, .17], shell: 0x2d3238, arm: 0xcdbd97, grip: 'loop', back: 'plain', floor: [0x6a3a33, 0x4a3230], wall: 0xb48a5e, end: 0xa87c50, ring: 0xaab0b0, roof: 'dome', lamp: 'panel', warm: 1, drape: 0xcfd3cd, wide: 1 },
  // 藍皮普快：深綠塑膠皮高背椅、黑扶手；米色拱頂、吊扇、藍色窗間牆
  blue: { name: '普快車（藍皮客車）', rows: 13, seat: [0x23392d, 29], cover: null, shell: 0x23392d, arm: 0x23292a, grip: null, back: 'bare', floor: [0x77736a, 0x5f5c55], wall: 0x4d86b5, sky: 0xc9bb9c, end: 0x4a80ad, ring: 0x9c8f78, roof: 'arch', lamp: 'tube', fans: 1 },
  // EMU100：亮藍底小點椅布連扶手一起包、奶油色側板、白頭枕布；藍地毯、椅下深灰綠，淺綠印花窗簾
  emu100: { rows: 14, seat: [0x1c5cb4, 31], cover: [0xeeeadb, .19], shell: 0x24406e, arm: 0xdfd3a4, pad: 1, grip: null, back: 'net', floor: [0x1d4f7c, 0x3a4240], wall: 0xd6d6cc, end: 0xd3d5c8, ring: 0x9ba0a0, roof: 'dome', lamp: 'panel', drape: 0xa9b8a6, wide: 1 },
  // 鳴日號：木紋車頂與行李架底、中間奶油色頂板；寶藍與灰色椅交錯、深藍頭枕布，褐紅地毯
  mingri: { name: '鳴日號（莒光號客車改造）', rows: 13, seat: [0x1f3f9a, 32], mix: [0xa9a7a4, 32], cover: [0x2c3a5c, .19], shell: 0x4b4d55, arm: 0x5b4a40, grip: null, back: 'net', floor: [0x8a5a4a, 0x7d5245], wall: 0x8d604a, pier: 0xcbbfb0, sky: 0x8f6249, deck: 0xe6dccb, end: 0x655850, ring: 0xc9c2b8, roof: 'dome', lamp: 'panel', warm: 1, rack: 0x8d604a, drape: 0xb7b0aa, wide: 1 },
  // EMU1200：深藍底藍綠碎花、白頭枕布、米灰扶手與提把；藍地板、奶油色車頂與整片斜面行李架、駝色窗簾
  emu1200: { rows: 14, seat: [0x1d3350, 26], cover: [0xe9e6da, .20], shell: 0x8f918c, arm: 0xa79a80, grip: 'loop', back: 'net', floor: [0x2c5c97, 0x4a5a68], wall: 0xdad6c8, end: 0xe0dccd, ring: 0x2b2d2f, roof: 'dome', lamp: 'panel', rack: 0xd9d3bf, drape: 0xc79f76, wide: 1 },
  // EMU200（動力車）：草綠燈芯絨、白頭枕布、奶油色扶手側板；深藍地毯、米黃車頂，行李架前緣草綠、底面深褐，紅褐拼色窗簾
  emu200: { rows: 14, seat: [0x476b22, 25], cover: [0xe4ebe4, .20], shell: 0x34501a, arm: 0xd8cfae, grip: null, back: 'net', floor: [0x1d3557, 0x3b3f3c], wall: 0xc9bfa0, end: 0xd3c8a4, ring: 0xa8acaa, sky: 0xcfc6a2, deck: 0x8d9088, roof: 'dome', lamp: 'panel', rack: 0x5c5046, rim: 0x5d7f35, drape: 0xa06a52, wide: 1 },
  // EMU300：寶藍絨布、米色頭枕布、灰色椅背與網袋；深紅走道、米色側板與車頂，行李架前緣一道深綠，小碎花窗簾
  emu300: { rows: 14, seat: [0x1f3fa6, 31], cover: [0xe6dfc4, .20], shell: 0x84878a, arm: 0xcfc7ae, grip: 'loop', back: 'net', floor: [0x6e1f2a, 0x4a4243], wall: 0xe0d9c4, end: 0xd9d1ba, ring: 0x9aa09f, sky: 0xe6dfcf, roof: 'dome', lamp: 'panel', rack: 0xd2cdb9, rim: 0x1c5a4a, drape: 0xa9a88c, wide: 1 },
  // DR2700：橄欖綠塑膠皮椅與淺一階的椅頂套、銀灰車頂、淺綠窗間牆、紅褐走道、吊扇；車廂正中有一道圓拱門
  dr2700: { rows: 13, seat: [0x4b4a3a, 29], cover: [0x606c36, .20], shell: 0x46463a, arm: 0x8d9290, grip: null, back: 'bare', floor: [0x7d4038, 0x5d554c], wall: 0x6fa377, pier: 0x8f928e, sky: 0xb4b5ae, end: 0x9a9c97, ring: 0x9da3a2, roof: 'arch', lamp: 'tube', fans: 1, moon: [0x8d908c, 0x74a881], band: 0x2b4a96 }
};

// 椅布與塑膠皮的花樣，接在內裝材質的編號後面。遠看都收斂成平均色
export const CLOTH = `
  if(t6==25.){
   vec2 q=flat6*145.,aa=fwidth(q);float a6=max(aa.x,aa.y);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);
   outgoingLight=mix(base6*mix(.74,1.5,smoothstep(.33+a6,.33-a6,max(f.x,f.y))),base6*1.07,clamp(a6*1.7-.35,0.,1.));
  }else if(t6==26.){
   // 黑底上的湖水綠碎片
   vec2 q=flat6*52.;float aa=length(fwidth(q)),d1=9.,d2=9.,h=0.;vec2 c=floor(q);
   for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=c+vec2(i,j),o=g+vec2(hash6(g),hash6(g+7.1))-q;float d=dot(o,o);if(d<d1){d2=d1;d1=d;h=hash6(g+3.7);}else d2=min(d2,d);}
   float in6=smoothstep(.04,.12+aa,sqrt(d2)-sqrt(d1));vec3 k=h<.34?vec3(1.9,2.5,2.35):h<.6?vec3(1.05,1.5,1.5):vec3(.30,.32,.36);
   outgoingLight=mix(base6*mix(vec3(.16),k,in6),base6*vec3(.86,1.08,1.06),clamp(aa*.8-.3,0.,1.));
  }else if(t6==27.){
   // 紅絨布上的細短斜紋
   vec2 q=flat6*vec2(150.,52.);q.x+=q.y*.55;float r=floor(q.y);q.x+=hash6(vec2(r,3.))*9.;vec2 c=floor(q),f=fract(q),aa=fwidth(q);
   float m=step(.72,hash6(c))*smoothstep(.12,.3,f.x)*smoothstep(.62,.42,f.x)*smoothstep(.05,.2,f.y)*smoothstep(.95,.75,f.y)*clamp(1.4-aa.x*1.1,0.,1.);
   outgoingLight=mix(base6,base6*vec3(.42,.36,.72),m*.75)*(.96+.10*noise6(flat6*vec2(9.,5.)));
  }else if(t6==28.){
   // 深藍底的海浪
   vec2 q=flat6*vec2(9.,34.);float w=noise6(q*vec2(.55,.5))*2.4+noise6(q*vec2(2.1,1.2))*.9,aa=length(fwidth(q));
   float a=smoothstep(.25+aa,.25-aa,abs(fract(q.y*.23+w*.62)-.5)),b=smoothstep(.12+aa,.12-aa,abs(fract(q.y*.31-w*.5)-.5));
   vec3 k=mix(vec3(.45),vec3(1.05,1.5,1.55),a);k=mix(k,vec3(3.,3.1,2.7),b*step(.42,noise6(q*vec2(.9,.4)+31.)));
   outgoingLight=mix(base6*k,base6*vec3(.95,1.15,1.15),clamp(aa*.5-.4,0.,1.));
  }else if(t6==29.){
   // 塑膠皮：坐出來的皺紋與車頂燈的反光
   float y=noise6(flat6*vec2(5.,23.))*.6+noise6(flat6*vec2(13.,41.))*.4;vec3 r=reflect(d6,normalize(n6+vec3(0.,(y-.5)*.25,0.)));
   float run=(in6A.z-P6.y)/max(r.y,.05),x=abs(P6.x+r.x*run),w=.12+.12*run,l=smoothstep(in6A.x-w,in6A.x+w*.5,x)*(1.-smoothstep(in6A.y-w*.5,in6A.y+w,x))*smoothstep(.02,.25,r.y);
   outgoingLight=base6*(.86+.26*y)+vec3(1.,.97,.9)*l*(.05+.22*pow(1.-clamp(-dot(d6,n6),0.,1.),3.));
  }else if(t6==31.){
   // 亮藍底的細格，隔幾格一顆深色或白色小點
   vec2 q=flat6*96.;float aa=length(fwidth(q));vec2 r=vec2(q.x+q.y,q.x-q.y)*.7071,g=abs(fract(r)-.5);float m=smoothstep(.40-aa,.40+aa,max(g.x,g.y));
   vec2 s=flat6*30.;s.x+=.5*mod(floor(s.y),2.);float d=length(fract(s)-.5),h=hash6(floor(s)),bb=length(fwidth(s));vec3 k=mix(vec3(.86,.90,.94),vec3(1.35,1.30,1.16),m);
   k=mix(k,h<.72?vec3(.14,.16,.26):vec3(5.5,3.2,1.7),smoothstep(.17+bb,.17-bb,d)*clamp(1.5-bb*2.,0.,1.));outgoingLight=mix(base6*k,base6,clamp(aa*.7-.3,0.,1.));
  }else if(t6==32.){
   // 底布上幾道細長的亮線，方向不一
   vec2 q=flat6*7.5;float aa=length(fwidth(q)),d1=9.,d2=9.;vec2 c=floor(q);
   for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 g=c+vec2(i,j),o=g+vec2(hash6(g),hash6(g+7.1))-q;float d=dot(o,o);if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);}
   float l=smoothstep(.025+aa,.008,sqrt(d2)-sqrt(d1));outgoingLight=base6*(.94+.12*noise6(flat6*70.))*mix(vec3(1.),vec3(1.9,1.8,1.6),l*clamp(1.2-aa*2.,0.,1.));
  }else if(t6==30.){
   // 間接光頂板：靠兩邊的燈槽最亮
   outgoingLight=diffuseColor.rgb*mix(.80,1.16,exp(-max(0.,in6D.x-side6)*9.));
  }
  // 燈在車頂`;

const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const rnd = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0, (s >>> 0) / 4294967296);

// 任意四角的面，n 給想要的朝向，順序錯了自動翻過來
export function face(k, P, N, hex, type) {
  const [a, b, , d] = P, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n0 = Array.isArray(N[0]) ? N : [N, N, N, N];
  const c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], s = k.p.length / 3, flip = c[0] * n0[0][0] + c[1] * n0[0][1] + c[2] * n0[0][2] < 0;
  P.forEach((q, i) => { k.col.setHex(Array.isArray(hex) ? hex[i] : hex); k.put(...q, ...n0[i], type * 4 + .5, .5); });
  k.i.push(...flip ? [s, s + 2, s + 1, s, s + 3, s + 2] : [s, s + 1, s + 2, s, s + 2, s + 3]);
}
// 沿車長拉出去的斷面，左右對稱。點是 [x, y, 顏色]，由牆邊往車頂正中排；轉折小於 35 度的地方法線接順
export function sweep(k, L, z0, z1, type, sides = [-1, 1]) {
  const N = L.slice(1).map((q, i) => { const p = L[i], x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1, n = [y / l, -x / l]; return n[0] * -(p[0] + q[0]) / 2 + n[1] * (1.25 - (p[1] + q[1]) / 2) < 0 ? [-n[0], -n[1]] : n; });
  const join = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > .82 ? [a[0] + b[0], a[1] + b[1]] : null;
  for (const s of sides) N.forEach((n, i) => {
    const p = L[i], q = L[i + 1], a = join(N[i - 1], n) || n, b = join(n, N[i + 1]) || n;
    face(k, [[s * p[0], p[1], z0], [s * p[0], p[1], z1], [s * q[0], q[1], z1], [s * q[0], q[1], z0]], [[s * a[0], a[1], 0], [s * a[0], a[1], 0], [s * b[0], b[1], 0], [s * b[0], b[1], 0]], q[2] ?? p[2], type);
  });
}
// 圓角窗框：外圈平面加上往玻璃的斜邊
export function ring(k, s, x, y, z, w, h, band, r, deep, hex, dark, n) {
  const at = (W, H, R) => { const o = []; for (const [a, b, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const t = (q + i / n) * PI / 2; o.push([a * (W / 2 - R) + R * Math.cos(t), b * (H / 2 - R) + R * Math.sin(t), Math.cos(t), Math.sin(t)]); } return o; };
  const A = at(w + band * 2, h + band * 2, r + band), B = at(w, h, r), C = at(w - .05, h - .05, Math.max(.01, r - .025)), m = A.length;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m, p = (Q, e, d) => [s * (x + d), y + Q[e][1], z + Q[e][0]];
    face(k, [p(A, i, 0), p(A, j, 0), p(B, j, 0), p(B, i, 0)], [-s, 0, 0], hex, 0);
    face(k, [p(B, i, 0), p(B, j, 0), p(B, j, deep), p(B, i, deep)], [[0, -B[i][3], -B[i][2]], [0, -B[j][3], -B[j][2]], [0, -B[j][3], -B[j][2]], [0, -B[i][3], -B[i][2]]], hex, 0);
    face(k, [p(B, i, deep), p(B, j, deep), p(C, j, deep), p(C, i, deep)], [-s, 0, 0], dark, 4);
  }
}

export function build({ T, b, k, room, group, main, book, spec: S, tier, undo, seed = 7 }) {
  const F = room.floor = FLOOR, fine = tier !== 'light', seg = { fine: 12, standard: 8, light: 5 }[tier], R = rnd(seed);
  const mul = (...a) => a.reduce((q, n) => q.multiply(n), new T.Matrix4().makeTranslation(0, F, 0)), at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), rx = a => new T.Matrix4().makeRotationX(a), ry = a => new T.Matrix4().makeRotationY(a), rz = a => new T.Matrix4().makeRotationZ(a);
  const home = () => k.at(mul()), near = (a, c, e = .012) => Math.abs(a - c) < e, all = f => { for (const h of [...b.runs.keys()]) b.hide(b.pick(h, f)); };

  // ── 底子：窗的位置、車廂兩端 ──
  const panes = b.pick(0xa4acac, p => near(p.h, .93, .02) && p.w < .02), zs = [...new Set(panes.map(p => p.z.toFixed(2)))].map(Number).sort((a, c) => c - a), pitch = zs[0] - zs[1], n = zs.length, y0 = panes[0].y - F, gx = 1.43, open = [panes[0].d - .14, .79];
  const back = b.pick([...b.runs.keys()], p => near(p.w, 1.04, .03) && p.h > 2), solid = [...new Set([...b.pick([0xf6f6f5, 0xecece7]), ...back])], slab = b.pick([...b.runs.keys()], p => p.d > 20 && p.w > 2.9 && p.hi[1] < F + .01);
  // 內灣、平溪、深澳、集集、六家線的車包比較舊：車廂兩端沒有客室隔間，窗已經是兩格併一扇的寬窗
  const ends = b.pick(0x838b89), old = !ends.length, span = old ? slab : ends;
  const za = zs[0] + (old ? pitch / 2 - .04 : .555), zb = zs[n - 1] - (old ? pitch / 2 - .04 : .557), z0 = Math.max(...span.map(p => old ? p.hi[2] : p.z)), z1 = Math.min(...span.map(p => old ? p.lo[2] : p.z));
  // 椅子、窗簾、行李架、車頂、假人的腿腳都拿掉；車頂以下只留牆、窗框、兩端隔間與門
  const keep = new Set([...solid, ...slab, ...ends, ...panes]);
  all(p => !keep.has(p) && p.z < za - .08 && p.z > zb + .08 && Math.abs(p.x) < 1.4 && p.d < 3 && !(p.w < .03 && Math.abs(p.x) > 1.39));
  all(p => !keep.has(p) && p.d > 15); b.hide(b.pick([0xc6cbcb, 0x737d82, 0x606c74]));
  for (const o of group.parent.children) { const j = o.children.find(c => c.isMesh && c.geometry.attributes.position.count > 2000); if (o !== group && j && j.material.vertexColors) { o.visible = false; undo.push(() => { o.visible = true; }); } }
  const flat = group.children.filter(o => o.isMesh && o !== main), away = o => { o.visible = false; undo.push(() => { o.visible = true; }); };
  for (const o of flat) { const m = o.material; if (m.map && m.isMeshPhongMaterial) away(o); else if (m.isMeshBasicMaterial && !m.map) away(o); }
  // 單色的金屬件另外一塊：座椅與行李架的部分已經併在裡面，照高度挑掉
  const metal = flat.find(o => o.material.isMeshPhongMaterial && !o.material.map && o.geometry.index);

  // ── 牆、地板、兩端 ──
  b.tint(solid, S.wall); b.tint(solid.filter(p => p.y > .3), S.pier ?? S.sky ?? S.wall); b.tint(back, S.end); b.tint(solid.filter(p => near(p.w, .84, .02)), S.end); b.tint(slab, S.floor[0], 6);
  home(); for (const s of [-1, 1]) face(k, [[s * .44, .004, za], [s * .44, .004, zb], [s * 1.42, .004, zb], [s * 1.42, .004, za]], [0, 1, 0], S.floor[1], 6);
  sweep(k, [[1.405, .14, STEEL], [1.38, .12, STEEL], [1.37, .006, STEEL]], za, zb, 0);
  // 隔間的裝飾：踢腳與門框
  for (const [z, e] of old ? [[z1 + .045, 1]] : [[zb, 1], [za, -1]]) for (const s of [-1, 1]) { k.box(s * (old ? .60 : .455), .98, z + e * .008, .05, 1.96, .02, STEEL, 0); if (!S.blinds) { k.box(s * .92, 1.28, z + e * .008, .50, .36, .012, 0x4d5557, 0); face(k, [[s * .92 - .23, 1.12, z + e * .016], [s * .92 + .23, 1.12, z + e * .016], [s * .92 + .23, 1.44, z + e * .016], [s * .92 - .23, 1.44, z + e * .016]], [0, 0, e], s > 0 ? [0x7fa77c, 0x9cbf86, 0xb9d7e2, 0xa3c9dc] : [0xb7583f, 0xd08a4a, 0xe8d6a2, 0xe2c787], 0); } }

  // ── 窗 ──
  const wide = !!S.wide && !old, wins = []; for (let i = 0; i < n; i++) { if (wide && i % 2 === 0 && i + 1 < n) { wins.push([(zs[i] + zs[i + 1]) / 2, open[0] + pitch]); i++; } else wins.push([zs[i], open[0]]); }
  if (wide) {
    b.hide(solid.filter(p => near(p.h, .8, .02) && p.d < .3 && wins.some(w => near(w[0], p.z, .1))));
    b.hide(b.pick(0xa4acac, p => near(p.h, .93, .02))); b.hide(b.pick(0x182027, p => near(p.h, .79, .02) && p.w < .02));
  } else b.tint(b.pick(0xa4acac, p => near(p.h, .93, .02)), S.ring);
  if (metal) { const q = book(metal), h = metal.material.color.getHex(); q.hide(q.pick(h, p => p.z < za && p.z > zb && (p.y > .28 || Math.abs(p.x) > 1.3 && p.y > -1.2 && (wide || p.h < .05)))); }
  home(); if (wide) for (const s of [-1, 1]) for (const [z, w] of wins) ring(k, s, 1.402, y0, z, w - .02, .765, .05, .085, .026, S.ring, BLACK, fine ? 5 : 3);
  // 玻璃：每側一片網格，雨滴與夜裡的倒影才接得上
  const glass = flat.find(o => o.material.isMeshBasicMaterial && o.material.transparent && o.geometry.attributes.position.count > 64 && Math.max(...o.geometry.attributes.position.array.filter((_, i) => i % 3 === 0)) > 1.4);
  if (glass) {
    const g = glass.geometry, P = g.attributes.position.array, U = g.attributes.uv.array, parts = [[], [], []];
    for (let v = 0; v < P.length / 3; v += 4) { const x = P[v * 3], z = (P[v * 3 + 2] + P[v * 3 + 5] + P[v * 3 + 8] + P[v * 3 + 11]) / 4, side = Math.abs(x) > 1.3 && z < za && z > zb; if (!side) parts[2].push([v, null]); else { const i = zs.findIndex(q => near(q, z, .1)), w = wins.find(q => near(q[0], zs[i], .7) && Math.abs(q[0] - zs[i]) < q[1] / 2); if (w && (!wide || w[1] < 1.2 || w[0] < zs[i])) parts[x < 0 ? 0 : 1].push([v, w, z]); } }
    away(glass);
    for (const L of parts) if (L.length) {
      const q = new T.BufferGeometry(), p = [], u = [], i = []; for (const [v, w, z] of L) { const s = p.length / 3; for (let c = 0; c < 4; c++) { p.push(P[(v + c) * 3], P[(v + c) * 3 + 1], w ? w[0] + Math.sign(P[(v + c) * 3 + 2] - z) * (w[1] / 2 - .04) : P[(v + c) * 3 + 2]); u.push(U[(v + c) * 2], U[(v + c) * 2 + 1]); } const I = g.index.array, base = v / 4 * 6; for (let c = 0; c < 6; c++) i.push(s + I[base + c] - v); }
      q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); q.setIndex(i); q.computeVertexNormals();
      const m = new T.Mesh(q, glass.material); m.renderOrder = glass.renderOrder; m.name = '車窗'; group.add(m); m.updateMatrixWorld(true); undo.push(() => { m.removeFromParent(); q.dispose(); });
    }
  }

  // ── 車頂與燈 ──
  const pale = S.sky ?? 0xeeeeea, dim = S.sky ? 0xbfb092 : 0xdededa, lampHex = S.warm ? 0xfff0cf : 0xfffdf4; let lamp;
  const seams = (L, z) => sweep(k, L.map(([x, y]) => [x - .003, y - .004, S.sky ? 0xbfb79f : 0xc6c9c9]), z - .004, z + .004, 0);
  if (S.roof === 'shell') {
    const upper = [[1.41, 1.80, pale], [1.40, 1.90, pale], [1.33, 2.02, pale], [1.16, 2.115, pale], [.86, 2.165, pale], [.655, 2.185, pale]];
    sweep(k, upper, z0, z1, 0); sweep(k, [[.655, 2.185, 0x8f9495], [.645, 2.172, 0x8f9495]], z0, z1, 0); sweep(k, [[.645, 2.172, dim], [.56, 2.180, dim], [.43, 2.205, dim], [.405, 2.225, dim]], z0, z1, 0);
    sweep(k, [[.44, 2.262, 0xfffaf0], [.30, 2.268, 0xf4f2ec], [0, 2.27, 0xeceae5]], z0, z1, 30); room.glow = .40;
    if (S.lamp === 'line') for (let z = za - .15; z > zb + .5; z -= .92) for (const s of [-1, 1]) for (const [o, l] of [[0, .46], [.52, .26]]) face(k, [[s * .522, 2.181, z - o], [s * .506, 2.184, z - o], [s * .506, 2.184, z - o - l], [s * .522, 2.181, z - o - l]], [0, -1, 0], lampHex, 20);
    else for (let z = za - .12; z > zb + .1; z -= .115) for (const s of [-1, 1]) face(k, [[s * .565, 2.176, z], [s * .445, 2.199, z - .02], [s * .445, 2.199, z - .075], [s * .565, 2.176, z - .055]], [0, -1, 0], lampHex, 20);
    for (let z = zs[0] + pitch / 2; z > zb; z -= pitch * 2) seams(upper, z); for (let z = zs[0]; z > zb; z -= 2.4) face(k, [[-.44, 2.26, z - .004], [.44, 2.26, z - .004], [.44, 2.26, z + .004], [-.44, 2.26, z + .004]], [0, -1, 0], 0xbdbcb8, 0);
    for (let z = zs[1]; z > zb + .6; z -= pitch * 3) { for (const x of [-.13, .13]) { k.box(x, 2.262, z, .22, .012, .34, 0xd9d8d3, 0); if (fine) for (let j = -5; j < 6; j++) k.box(x, 2.254, z + j * .028, .19, .006, .009, 0xa9aaa6, 0); } k.lathe(0, 2.262, z + .36, [[.045, 0], [.045, -.012], [.03, -.028], [0, -.034]].map(([r, h]) => [r, h]).reverse(), seg, 0xe9e9e4, 0); }
    // 封閉式行李架
    sweep(k, [[1.41, 1.725, pale], [1.20, 1.752, pale], [.955, 1.790, pale], [.925, 1.803, 0xd2d3d0], [.922, 1.822, 0xd2d3d0], [.94, 1.834, 0xd2d3d0]], za, zb, 0);
    for (const s of [-1, 1]) face(k, [[s * .94, 1.834, za], [s * .94, 1.834, zb], [s * 1.40, 1.816, zb], [s * 1.40, 1.816, za]], [0, 1, 0], dim, 0);
    for (const z of zs) for (const s of [-1, 1]) if (S.lamp === 'line') { k.at(mul(at(s * 1.075, 1.7705, z), rz(s * -.154))); k.box(0, 0, 0, .075, .006, .17, 0xd5d6d3, 0); for (const e of [-.036, .036]) { k.box(0, -.004, e, .040, .003, .046, 0x4d5052, 4); k.box(.004, -.006, e, .013, .002, .013, 0xfff3d6, 20); } home(); }
      else { k.at(mul(at(s * 1.13, 1.7615, z), rz(s * -.154))); for (const e of [-.21, .21]) { k.lathe(0, .002, e, [[0, -.003], [.030, -.004], [.075, -.006], [.082, -.001]], seg, 0xc4c8cb, 0); k.box(0, -.007, e, .016, .003, .016, 0xfff3d6, 20); } home(); }
    lamp = [.40, .56, 2.19, 1];
  } else {
    const arch = S.roof === 'arch', prof = arch ? [[1.41, 1.80, pale], [1.40, 1.92, pale], [1.33, 2.03, pale], [1.18, 2.125, pale], [.92, 2.20, pale], [.55, 2.255, pale], [0, 2.285, pale]] : [[1.41, 1.80, pale], [1.41, 1.95, pale], [1.37, 2.03, pale], [1.27, 2.105, pale], [1.08, 2.165, pale], [.74, 2.205, pale], [.525, 2.215, pale]];
    sweep(k, prof, z0, z1, 0); if (!arch) sweep(k, [[.285, 2.215, S.deck ?? pale], [0, 2.217, S.deck ?? pale]], z0, z1, 0);
    if (arch) { // 一對一對的日光燈管與風扇
      for (let z = za - .9; z > zb + .5; z -= 2.42) for (const s of [-1, 1]) { k.box(s * .50, 2.243, z, .13, .03, 1.02, 0xb9b3a4, 0); for (const e of [-.03, .03]) { k.at(mul(at(s * .50 + e, 2.212, z), rx(PI / 2))); k.lathe(0, 0, 0, [[.0145, -.48], [.0145, .48]], seg, lampHex, 20); home(); } }
      for (let z = zs[0]; z > zb; z -= pitch * 2) seams(prof, z + pitch / 2); lamp = [.43, .57, 2.21, .7];
    } else {
      const la = old ? z0 : za, lb = old ? z1 : zb; // 沒有隔間的車包，燈槽一路看得到車頭那端
      for (const s of [-1, 1]) { k.box(s * .532, 2.206, (la + lb) / 2, .018, .022, la - lb, 0x6c7274, 0); k.box(s * .278, 2.206, (la + lb) / 2, .018, .022, la - lb, 0x6c7274, 0); }
      const L = (la - lb - .1) / Math.round((la - lb) / 1.22), pan = [[.522, 2.207, lampHex], [.485, 2.178, lampHex], [.405, 2.165, lampHex], [.325, 2.178, lampHex], [.288, 2.207, lampHex]];
      for (let z = la - .05; z > lb + .3; z -= L) { sweep(k, pan, z, z - L + .016, 20); sweep(k, pan.map(([x, y]) => [x, y + .004, S.warm ? 0x8c7a56 : 0x9aa0a2]), z - L + .016, z - L, 0); }
      for (let i = 0; i < n; i += 2) seams(prof, zs[i] + pitch / 2); for (let z = zs[2]; z > zb + 1; z -= pitch * 4) { k.box(0, 2.212, z, .40, .012, .52, 0xc9cbc7, 0); if (fine) for (let j = -7; j < 8; j++) k.box(0, 2.203, z + j * .032, .36, .006, .012, 0x8e9391, 0); }
      lamp = [.29, .52, 2.175, 1];
    }
    // 金屬條行李架、支架與前緣的管子；下面一條鋁料當窗簾軌
    const rail = S.sky ? 0x9b9d98 : 0xb4babc;
    if (S.rack) { // 底面是一整片斜板，前緣收成圓邊
      sweep(k, [[1.41, 1.735, S.rack], [1.27, 1.752, S.rack], [1.08, 1.80, S.rack], [.955, 1.848, S.rack]], za, zb, 0); sweep(k, [[.955, 1.848, S.rim ?? S.rack], [.925, 1.868, S.rim ?? S.rack], [.918, 1.888, S.rim ?? S.rack], [.93, 1.902, S.rim ?? S.rack]], za, zb, 0);
      for (const s of [-1, 1]) { face(k, [[s * .93, 1.902, za], [s * .93, 1.902, zb], [s * 1.40, 1.86, zb], [s * 1.40, 1.86, za]], [0, 1, 0], dim, 0); for (let i = 0; i < n; i += 2) k.box(s * 1.13, 1.786, zs[i] + pitch / 2, .30, .004, .010, 0xb7b09b, 0); sweep(k, [[1.412, 1.74, STEEL], [1.372, 1.735, STEEL], [1.366, 1.70, STEEL], [1.412, 1.695, STEEL]], za, zb, 0, [s]); }
    } else for (const s of [-1, 1]) {
      for (let j = 0; j < 9; j++) k.box(s * (1.385 - j * .046), 1.835 + j * .003, (za + zb) / 2, .011, .010, za - zb - .06, j ? rail : STEEL, 0);
      k.at(mul(at(s * .945, 1.866, (za + zb) / 2), rx(PI / 2))); k.lathe(0, 0, 0, [[.017, -(za - zb) / 2 + .03], [.017, (za - zb) / 2 - .03]], seg, 0xc6cbcc, 0); home();
      for (let i = 0; i <= n; i++) { const z = Math.min(za - .05, Math.max(zb + .05, zs[0] + pitch / 2 - i * pitch)); face(k, [[s * 1.40, 1.70, z], [s * .95, 1.85, z], [s * .95, 1.868, z], [s * 1.40, 1.83, z]], [0, 0, 1], rail, 0); face(k, [[s * 1.40, 1.70, z - .012], [s * .95, 1.85, z - .012], [s * .95, 1.868, z - .012], [s * 1.40, 1.83, z - .012]], [0, 0, -1], rail, 0); face(k, [[s * 1.40, 1.70, z], [s * .95, 1.85, z], [s * .95, 1.85, z - .012], [s * 1.40, 1.70, z - .012]], [0, -1, 0], rail, 0); }
      sweep(k, [[1.412, 1.765, STEEL], [1.372, 1.76, STEEL], [1.366, 1.715, STEEL], [1.412, 1.71, STEEL]], za, zb, 0, [s]);
    }
  }
  room.lamp = lamp;

  // ── 行李 ──
  const hues = [0x2c3644, 0x7a3b34, 0x3d4a3c, 0x4b4f55, 0x8a7a58, 0x27303a, 0x5a6d84], up = S.roof === 'shell' ? 1.838 : S.rack ? 1.885 : 1.848;
  for (let z = zs[0]; z > zb + .5; z -= .55 + R() * 1.9) { const s = R() < .5 ? -1 : 1, w = .30 + R() * .22, h = .15 + R() * .10, d = .2 + R() * .06; k.at(mul(at(s * 1.2, up, z), ry(s * PI / 2 + (R() - .5) * .3), at(0, 0, d / 2))); k.pad(w, h, d, .045, hues[R() * hues.length | 0], 0); }

  // ── 窗簾 ──
  const drape = (s, z, toward, hex) => { // 上寬、腰收、下襬微開，折子用正弦
    const nu = fine ? 16 : 8, nv = fine ? 8 : 4, x = 1.352, top = 1.72, low = .86, W = v => v < .55 ? lerp(.25, .115, Math.sin(v / .55 * PI / 2)) : lerp(.115, .175, (v - .55) / .45), P = (i, j) => { const u = i / nu, v = j / nv, w = W(v); return [s * (x - .022 * Math.sin(u * 15 + v * .7) * (1 - .35 * Math.abs(v - .55))), top + (low - top) * v, z + toward * u * w]; };
    k.col.setHex(hex); const o = k.p.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = i / nu * 15 + j / nv * .7; k.put(...P(i, j), -s, 0, .9 * Math.cos(t) * toward, .5, .5); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, q = [a, a + 1, a + nu + 2, a + nu + 1]; k.i.push(...(s * toward < 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); }
    k.box(s * 1.335, top + (low - top) * .55, z + toward * .06, .035, .03, .14, 0x6c5a44, 0);
  };
  home(); if (S.drape) for (const s of [-1, 1]) for (const [z, w] of wins) { drape(s, z + w / 2 + .02, -1, S.drape); if (w > 1.2) drape(s, z - w / 2 - .02, 1, S.drape); }
  if (S.blinds) for (const s of [-1, 1]) zs.forEach((z, r) => { // 捲簾：盒子加一片可以放下的布
    k.box(s * 1.392, y0 + .365, z, .045, .05, open[0] - .09, 0xc9cac5, 0); const x = s * 1.402, t = y0 + .34, h = open[0] / 2 - .06, low = Math.max(.002, .68 * blind(seed, r, s));
    face(k, [[x, t, z - h], [x, t, z + h], [x, t - low, z + h], [x, t - low, z - h]], [-s, 0, 0], 0xb7b5ab, 0);
    face(k, [[x - s * .004, t - low + .012, z - h], [x - s * .004, t - low + .012, z + h], [x - s * .004, t - low, z + h], [x - s * .004, t - low, z - h]], [-s, 0, 0], 0x9da09e, 0);
  });

  // ── 椅子 ──
  const rows = rowsOf(S, { w0: zs[0], pitch, n }), vinyl = S.back === 'bare';
  for (const [r, z] of rows.entries()) for (const [c, x] of X.entries()) {
    const [cloth, kind] = S.mix && (r + c) % 3 === 1 ? S.mix : S.seat; // 兩種椅布交錯
    const side = Math.sign(x), out = Math.abs(x) > .8, isle = out ? side : -side, base = mul(at(x, 0, z), ry(PI)), rest = base.clone().multiply(at(0, .42, -.165)).multiply(rx(-.13)), rear = rest.clone().multiply(at(0, 0, -.1)).multiply(ry(PI));
    // 椅面、椅背
    k.at(base.clone().multiply(at(0, .45, -.17)).multiply(rx(PI / 2)).multiply(ry(PI))); k.pad(.455, .48, .12, .07, cloth, kind); k.at(base); k.box(0, .305, .05, .41, .05, .38, BLACK, 4);
    k.at(rest); if (vinyl) k.pad(.445, .76, .085, .045, cloth, kind); else { k.pad(.45, .74, .105, .075, cloth, kind); if (S.grip !== 'knob') for (const e of [-1, 1]) { k.at(rest.clone().multiply(at(e * .185, .07, .012)).multiply(ry(-e * .35))); k.pad(.075, .60, .07, .03, cloth, kind); } }
    // 頭枕布：從前面繞過椅頂垂到後面
    if (S.cover) { const [hex, d] = S.cover, w = S.grip === 'knob' ? .18 : .172, f = S.grip === 'knob' ? .27 : .21; k.at(rest); k.strip([[.745 - d - .02, -.1105], [.70, -.110], [.728, -.104], [.7455, -.078], [.7455, -.028], [.728, .006], [.70, .010], [.745 - f, .010]], -w, w, hex, 0); }
    // 椅背後面
    k.at(rear);
    if (S.back === 'table') {
      k.box(0, .425, .012, .345, .285, .024, S.shell, 0); k.lathe(0, .568, .02, [[.046, 0], [.046, .012], [.04, .017], [0, .017]], seg, 0xc3c8c7, 0, 2); k.box(0, .558, .042, .014, .058, .012, 0xa6abab, 0);
      if (fine) for (let r = 0; r < 4; r++) { k.box(0, .508 - r * .034, .0245, .26, .0022, .002, 0x55595b, 0); for (let i = 0; i < (r < 3 ? 8 : 4); i++) k.box(-.118 + i * .034, .514 - r * .034, .0252, .009, .009, .002, 0x5f6467, 0); }
      for (const e of [-1, 1]) k.box(e * .168, .18, .006, .014, .3, .014, 0x9da2a3, 0); k.box(0, .268, .012, .35, .012, .014, 0x9da2a3, 0); k.box(0, .15, .008, .31, .17, .014, 0x17191b, 4); if (fine) for (let i = 0; i < 6; i++) k.box(0, .078 + i * .028, .019, .31, .012, .006, 0x2e3134, 4);
    } else if (S.back === 'net') { k.at(rear.clone().multiply(at(0, .02, -.004))); k.pad(.425, .50, .03, .05, S.shell, 24); k.at(rear); k.box(0, .20, .034, .30, .19, .006, 0x4a5262, 0); if (fine) for (let i = -5; i < 6; i++) for (const e of [-1, 1]) { k.at(rear.clone().multiply(at(i * .027, .20, .039)).multiply(rz(e * .6))); k.box(0, 0, 0, .0025, .17, .002, 0x20242c, 0); } k.at(rear); k.box(0, .30, .038, .31, .016, .012, 0x59647a, 0); k.box(0, .42, .031, .33, .16, .010, 0x76839a, 0); }
    else if (S.back === 'plain') { k.at(rear.clone().multiply(at(0, .0, -.006))); k.pad(.43, .54, .03, .035, S.shell, 0); k.at(rear); k.box(0, .33, .030, .36, .24, .010, S.shell + 0x0a0a08, 0); for (const e of [-1, 1]) k.box(e * .186, .27, .032, .016, .44, .014, S.shell + 0x141410, 0); k.box(0, .14, .032, .33, .012, .016, S.shell + 0x1c1c16, 0); k.box(0, .455, .040, .05, .018, .012, 0x8c8c82, 0); }
    // 提把
    if (S.grip === 'knob') { k.at(rest); k.lathe(-isle * .19, .728, -.05, [[.02, -.02], [.02, .012], [.036, .02], [.042, .034], [.036, .046], [0, .05]], seg, 0x1f2123, 4); }
    else if (S.grip === 'slot') { k.at(rear.clone().multiply(at(isle * .158, .565, .012))); k.pad(.075, .165, .05, .035, 0x2b2e34, 24); k.pad(.040, .115, .02, .018, 0x101114, 4); }
    else if (S.grip === 'loop') { const e = isle; k.at(rest.clone().multiply(at(-e * .243, .50, -.055)).multiply(ry(PI / 2))); const L = []; for (const [a, c, q] of [[.032, .085, 0], [-.032, .085, 1], [-.032, -.085, 2], [.032, -.085, 3]]) for (let i = 0; i <= 3; i++) { const t = (q + i / 3) * PI / 2; L.push([a + .022 * Math.cos(t), c + .022 * Math.sin(t)]); } k.tube(L, .0095, fine ? 7 : 4, S.arm, 0); }
    // 扶手與側板
    k.at(base);
    for (const e of out ? [-.25, .25] : [isle * -.25]) {
      const edge = !out; if (S.back === 'table') { k.box(e, .655, .03, .05, .022, .38, BLACK, 4); k.box(e, .636, .03, .044, .018, .36, 0x8f9496, 0); k.box(e, .49, -.14, .032, .3, .07, S.arm, 4); continue; }
      k.at(base.clone().multiply(at(e, .625, -.16)).multiply(rx(PI / 2)).multiply(ry(PI))); S.pad ? k.pad(.075, .37, .075, .034, cloth, kind) : k.pad(.052, .36, .035, .018, BLACK, 24); k.at(base); if (vinyl) { k.at(base.clone().multiply(at(e, .47, -.05)).multiply(rx(.35))); k.box(0, 0, 0, .022, .30, .035, 0x8f938f, 0); k.at(base); continue; }
      k.box(e, .575, .0, .042, .038, .33, S.arm, 0); k.box(e, .43, -.12, .034, .28, .08, S.arm, 0);
      if (edge) { k.at(base.clone().multiply(at(e, .20, .245)).multiply(ry(PI / 2))); k.pad(.42, .20, .035, .05, S.arm, 0); k.at(base.clone().multiply(at(e, .40, .16)).multiply(rx(-.5))); k.box(0, 0, 0, .030, .30, .05, S.arm, 0); k.at(base); }
    }
    if (out) { k.at(mul(at(side * .895, 0, z))); k.box(0, .27, .02, .74, .05, .30, BLACK, 4); for (const e of [-.30, .24]) { k.box(side * e, .13, .02, .045, .26, .20, 0x3a3d3f, 0); k.box(side * e, .012, .02, .07, .02, .42, 0x4d5153, 0); } if (S.back !== 'table') { k.at(mul(at(side * .895, .13, z + .30), rx(-.6))); k.box(0, 0, 0, .70, .10, .016, 0x4a4d4c, 0); } }
  }
  home();

  // ── 圓拱門：車廂正中的隔牆，開一個到地板的圓洞 ──
  if (S.band) sweep(k, [[1.408, 1.70, S.band], [1.40, 1.62, S.band]], za, zb, 0);
  if (S.moon) {
    const z = rows[rows.length >> 1] + .47, Y = 1.075, R0 = 1.035, half = .05, N = fine ? 48 : 28, top = [[1.41, 1.80], [1.40, 1.92], [1.33, 2.03], [1.18, 2.125], [.92, 2.20], [.55, 2.255], [0, 2.285]];
    const wide = y => { if (y <= 1.8) return 1.41; for (let i = 1; i < top.length; i++) if (y <= top[i][1]) return lerp(top[i - 1][0], top[i][0], (y - top[i - 1][1]) / (top[i][1] - top[i - 1][1])); return 0; };
    const rim = a => { const c = Math.cos(a), s = Math.sin(a); let r = R0; while (r < 2.4 && Y + s * r > .001 && Math.abs(c * r) < wide(Y + s * r)) r += .01; return [c * r, Math.max(0, Y + s * r)]; }, hole = (a, r = R0) => [Math.cos(a) * r, Y + Math.sin(a) * r];
    for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, c = (i + 1) / N * 2 * PI, A = hole(a), B = hole(c), P = rim(a), Q = rim(c), E = hole(a, R0 + .055), G = hole(c, R0 + .055);
      for (const e of [-1, 1]) { const q = z + e * half; face(k, [[...A, q], [...B, q], [...Q, q], [...P, q]], [0, 0, e], S.moon[0], 0); if (E[1] > 0 && G[1] > 0) face(k, [[...A, q + e * .006], [...B, q + e * .006], [...G, q + e * .006], [...E, q + e * .006]], [0, 0, e], S.moon[1], 0); }
      face(k, [[...A, z - half - .006], [...B, z - half - .006], [...B, z + half + .006], [...A, z + half + .006]], [[-Math.cos(a), -Math.sin(a), 0], [-Math.cos(c), -Math.sin(c), 0], [-Math.cos(c), -Math.sin(c), 0], [-Math.cos(a), -Math.sin(a), 0]], S.moon[1], 0); }
  }

  // ── 吊扇 ──
  if (S.fans) for (let z = zs[1]; z > zb + 1; z -= pitch * 3) {
    k.lathe(0, 0, z, [[.05, 2.285], [.05, 2.25], [.018, 2.24], [.018, 2.15], [.055, 2.13], [.06, 2.07], [.03, 2.03], [0, 2.02]], seg, 0x8f918c, 0);
    for (const [r, y] of [[.205, 2.10], [.225, 2.06], [.20, 2.02], [.12, 1.99]]) { k.at(mul(at(0, y, z), rx(PI / 2))); const L = []; for (let i = 0; i < (fine ? 20 : 12); i++) { const t = i / (fine ? 20 : 12) * PI * 2; L.push([r * Math.cos(t), r * Math.sin(t)]); } k.tube(L, .0032, 4, 0xa9aba5, 0); }
    if (fine) for (let i = 0; i < 12; i++) { const t = i / 12 * PI * 2, c = Math.cos(t), s = Math.sin(t); k.at(mul(at(0, 0, z), ry(-t))); face(k, [[.05, 2.125, -.0025], [.205, 2.10, -.0025], [.205, 2.10, .0025], [.05, 2.125, .0025]], [0, -1, 0], 0xa9aba5, 0); face(k, [[.225, 2.06, -.0025], [.12, 1.99, -.0025], [.12, 1.99, .0025], [.225, 2.06, .0025]], [0, -1, 0], 0xa9aba5, 0); }
    for (let i = 0; i < 3; i++) for (const e of [-1, 1]) { k.at(mul(at(0, 2.062, z), ry(i * PI * 2 / 3), rx(.32))); face(k, [[.045, 0, -.030], [.045, 0, .030], [.186, 0, .056], [.186, 0, -.056]], [0, e, 0], 0x9fa39c, 0); } home(); // 冬天不開，葉片靜止
  }
  return { rows, zs, za, zb, z0, z1 };
}

// 底子的尺寸：車廂兩端、客室兩端的隔間、第一扇窗與窗距。乘客模組在客室建好以前就要座位表，所以寫在這裡
const FRAME = { z0: 3.11, z1: -17.38, za: .585, zb: -14.855, w0: .03, pitch: 1.194, n: 13 }, FRAMES = { emu3000: { ...FRAME, z1: -17.56, zb: -15.035, pitch: 1.209 } };
const OLD = /^tra-(neiwan|pingxi|shenao|jiji|liujia)$/, FRAME_OLD = { z0: 1.6, z1: -20.19, za: -1.43, zb: -17.99, w0: -2.43, pitch: 2.08, n: 8, doors: [-.82, -18.6] };
export const frame = (id, line) => OLD.test(line) ? FRAME_OLD : FRAMES[id] || FRAME;
export const rowsOf = (S, { w0, pitch, n }) => Array.from({ length: S.rows }, (_, r) => S.rows === n ? w0 - r * pitch + .10 : lerp(w0 + .12, w0 - (n - 1) * pitch - .02, r / (S.rows - 1)));
// 給乘客模組的座位表：d 沿行車方向、車廂正中是 0，f 是左右側
export function table(id, line) {
  const S = CARS[id], at = frame(id, line), mid = at.w0 - (at.n - 1) / 2 * at.pitch, seats = [];
  for (const s of [-1, 1]) for (const z of rowsOf(S, at).reverse()) for (const x of s < 0 ? [X[0], X[1]] : [X[3], X[2]]) seats.push({ i: seats.length, x, d: mid - z + .072, f: s, yaw: PI, bench: false, id: id + '-' + (seats.length + 1), h: .462, rise: 0 });
  const doors = at.doors ? at.doors.map(z => mid - z) : [mid - at.z0 + 1.03, mid - at.z1 - 1.45], end = Math.min(at.z0 - mid, mid - at.z1) - .3;
  return { id, kind: 'end', cap: 8, W: 1.36, H: 2.17, d0: -end, end, doors, gap: .8, doorH: 1.86, seatY: .462, depth: .454, partition: Math.min(at.za - mid, mid - at.zb), aisle: 0, origin: { x: 0, d: -mid }, cam139: { x: 0, d: mid }, seats, holds: [], stands: [], leaves: [-1, 1].flatMap(f => doors.map((d, k) => ({ f, door: k, d, start: d, dir: k ? -1 : 1, size: .88, stroke: .86 }))), decks: [] };
}
