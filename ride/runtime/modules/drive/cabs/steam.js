// 蒸汽機車：CK101、CT250、CT273、DT668、騰雲號、Shay 31、台糖 346。
// 尺寸、儀表滿格、速度表與氣壓表的位置都是遊戲設定；標 sketch 的內裝沒有依據，是示意。
(() => {
  'use strict';
  const {C, turned, slab, outline, rect, pill, ball, mark} = window.DriveCabParts;
  const SOOT = 0x0f1112, WOOD = 0x6b4628, GOLD = 0xa9832c, RAD = Math.PI/180;
  const cutoff = s => (s.input.cutoff ?? s.notch.power/6)*(s.input.reverser || 1);
  const both = f => { f(-1); f(1); };
  // 左右對稱的一對前窗，top、foot 是上下兩端的圓角
  const pair = (l, r, lo, hi, top, foot = top) => [[l, r], [-r, -l]].map(([l, r]) => ({r:foot, pts:[[l, lo], [r, lo], [r, hi, top], [l, hi, top]]}));
  // 鍋爐上方的一對圓窗；兩邊差 3 公厘，切三角形時才不會落在同一條線上
  const ports = (x, y, r) => [-1, 1].map(k => [k*x - r, k*x + r, y - r + k*.0015, y + r + k*.0015, r]);

  // ── 儀表的刻度 ──
  const AIR = {unit:'kg/cm²', max:10, major:2, minor:4}, DUPLEX = {...AIR, name:'總風 軔管', hands:[['main', '#b3261e'], ['pipe', '#15181a']]}, BRAKE = {...AIR, name:'軔缸', hands:[['cylinder', '#15181a']]}, BOTH = {...AIR, name:'軔管 軔缸', hands:[['cylinder', '#b3261e'], ['pipe', '#15181a']]};
  // kg：鍋爐滿壓；max：表的滿格
  const steam = (kg, max, major = 5) => ({unit:'kg/cm²', max, major, zones:[[kg, max, '#c0392b']], name:'鍋爐', hands:[[s => (s.steam?.boiler ?? .92)*kg*98.07, '#15181a']]});
  const chest = (kg, max, major = 5) => ({unit:'kg/cm²', max, major, name:'汽室', hands:[[s => (s.steam?.chest ?? .6*s.input.power)*kg*98.07, '#15181a']]});
  const CUTOFF = {unit:'%', name:'逆轉機', min:-80, max:80, major:40, minor:4, hands:[[s => 100*cutoff(s), '#b3261e']]};

  // ── 窗外的車身 ──
  // 往前躺的圓筒，prof 是 [[半徑, 離前牆], …]
  const barrel = (b, x, y, prof, o) => b.round({at:[x, y, 0], face:[180, 0], seg:28, color:SOOT, gloss:.16, prof, ...o});
  const upright = (b, x, y, z, prof, o) => b.round({at:[x, y, z], face:[0, 90], seg:18, color:SOOT, gloss:.16, prof, ...o});
  // 煙囪：頂端記下來，煙從那裡冒（tra/runtime/modules/outside/smoke.mjs）
  const funnel = (b, x, y, z, prof) => { upright(b, x, y, z, prof); b.spec.chimney = [x, y + prof.at(-1)[1], z]; };
  const cap = (r, h) => [[r, 0], [r, h*.5], [r*.8, h*.82], [r*.42, h*.97], [0, h]];
  // 帶煤水車的大型機車：走板鑲白邊、窗上小遮簷。導煙板從駕駛室看過去只剩一條直線，擋在路中間，不畫
  function express(b, {r, front, y = 1, stack = .5}) {
    const len = 4.7;
    barrel(b, 0, y, [[r, 0], [r, 1.4], [front - .03, 1.8], [front - .03, len - 1.2], [front, len - 1.18], [front, len - .06], [front - .07, len], [0, len + .03]]);
    funnel(b, 0, y + front - .04, -len + .55, [[.24, 0], [.18, .1], [.17, stack - .06], [.21, stack - .05], [.21, stack], [.17, stack]]);
    both(k => {
      b.block({at:[k*1.06, .16, -len/2 - .02], face:[0, 90], size:[.62, len, .05], step:9, color:0x202324});
      b.block({at:[k*1.36, .16, -len/2 - .02], face:[0, 90], size:[.03, len, .06], step:9, color:C.white});
      b.block({at:[k*1.1, 1.93, -.19], face:[0, 90], size:[.6, .34, .012], step:9, color:0x1d2021});
      b.pipe({pts:[[k*(r + .05), 1.2, 0], [k*(front + .05), 1.2, .4 - len]], r:.013, seg:6, color:C.iron, gloss:.3});
    });
  }

  // ── 後端板與上面的件 ──
  function backhead(b, {x = 0, w, top, d = .2, color = 0x202324, n = 21}) {
    b.plate({name:'back', at:[x, 0, 0], points:[[-w/2, .1], [w/2, .1], [w/2, top, w/2], [-w/2, top, w/2]], d, bevel:.03, color, gloss:.3});
    studs(b, 'back', Array.from({length:n}, (_, j) => { const a = j/(n - 1)*Math.PI, r = w/2 - .05; return [r*Math.cos(a), top - w/2 + r*Math.sin(a)]; }), color);
  }
  const studs = (b, on, list, color) => list.forEach(at => b.round({on, at, seg:6, color, gloss:.4, prof:[[.013, 0], [.009, .008], [0, .011]]}));
  const row = (n, [x0, y0], [x1, y1]) => Array.from({length:n}, (_, j) => [x0 + (x1 - x0)*j/(n - 1), y0 + (y1 - y0)*j/(n - 1)]);
  // 貼在面上的細條：木板縫、水櫃的金線
  const strip = (b, o, w, l, color) => b.plate({...o, points:rect(w, l), r:0, d:.002, bevel:0, step:9, color, gloss:.4});
  const planks = (b, w, depth) => { for (const [x] of row(7, [-w/2, 0], [w/2, 0])) strip(b, {on:'ceil', at:[x, depth/2]}, .006, depth, 0x24160f); };
  // 分汽箱：一排手輪
  function turret(b, {at, w, n, color}) {
    b.block({name:'turret', on:'back', at, size:[w, .1, .1], r:.03, step:9, color:C.black, gloss:.35});
    for (const [u] of row(n, [-w/2 + .06, 0], [w/2 - .06, 0])) b.valve({on:'turret', at:[u, 0], r:.042, color});
  }
  // 焰門，paint 是門板顏色；holes 是門板上的進風孔
  function firedoor(b, {at, paint, holes}) {
    b.fire({on:'back', at});
    both(k => {
      if (paint) b.plate({on:'back', at, lift:.041, points:[[.012, -.15], [.1, -.12], [.155, 0], [.1, .12], [.012, .15]].map(([x, y]) => [k*x, k*y]), r:.02, d:.006, step:9, color:paint, gloss:.35});
      if (holes) b.print({on:'back', at:[at[0] + k*.095, at[1]], lift:paint ? .048 : .041, size:[.07, .17], glow:0, draw(c) {
        c.fillStyle = '#07090a';
        for (const [x, y] of [[20, 30], [48, 30], [34, 57], [20, 85], [50, 85], [34, 113], [20, 140], [48, 140]]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
      }});
    });
  }
  // 有罐身的圓表
  const dial = (b, {d = .05, can = C.black, r = .07, ...o}) => { b.round({...o, lift:-d, seg:24, color:can, gloss:.5, prof:[[r + .009, 0], [r + .009, d]]}); b.gauge({r, rim:C.brass, ...o}); };

  // ── 會動的把手 ──
  // 汽門長桿：支點 at、握把 to，開大時往司機拉。tee 是橫握把
  function regulator(b, {at, to, pull = 13, r = .013, color = C.steel, grip = C.black, tee}) {
    const {T} = b, x = new T.Vector3(...to).sub(new T.Vector3(...at)), L = x.length(), z = x.normalize().clone().cross(new T.Vector3(0, 0, 1)).normalize();
    const m = new T.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(...at), angle = p => pull*p, part = b.part(m, 'z', s => angle(s.input.power), 6);
    b.grab(part, m, {type:'regulator', bind:'power', kind:'tilt', grip:'bar', color:grip, marks:[[0, '關'], [1, '全開']], deg:[0, pull], brake:[0, pull], angle, r:.02, ends:[tee ? [[L, 0, -.08], [L, 0, .08]] : [[L - .13, 0, 0], [L + .03, 0, 0]]]});
    const along = d => m.clone().multiply(new T.Matrix4().makeRotationY(Math.PI/2).setPosition(d, 0, 0));
    b.put(turned([[r*1.7, 0], [r, L*.4], [r, L - .02], [0, L - .02]], 10), along(0), color, {gloss:.7, part});
    b.put(turned(ball(.036), 14), along(-.036), C.iron, {gloss:.5, part});
    b.put(turned(pill(.019, .16), 12), tee ? m.clone().multiply(new T.Matrix4().makeTranslation(L, 0, -.08)) : along(L - .13), grip, {gloss:.35, part});
  }
  // 雙頭扳手，繞面的法線轉。有 teeth 是逆轉機的齒盤，柄朝司機；沒有就是兩端圓球的汽門
  function twin(b, {r = .13, bind = 'cutoff', angle = p => 480*p, teeth, color = C.black, knob = color, rate = 4, ...o}) {
    const {T} = b, m = b.place(o), up = (x, z) => m.clone().multiply(new T.Matrix4().makeTranslation(x, 0, z)), part = b.part(m, 'z', s => angle(b.value(bind, s)), rate);
    b.grab(part, m, {type:teeth ? 'wheel' : 'regulator', bind, kind:'turn', grip:teeth ? 'wheel' : 'ball', color:knob, marks:[], deg:[angle(0), angle(1)], brake:[angle(0), angle(-1)], angle, r:teeth ? .014 : .026, ends:[1, -1].map(k => [k*(r - .012), 0]).map(p => [[...p, .04], [...p, teeth ? .12 : .05]])});
    if (teeth) {
      b.round({...o, lift:-.16, seg:14, color:C.black, gloss:.3, prof:[[.055, 0], [.045, .15], [.07, .16]]});
      b.plate({...o, points:Array.from({length:36}, (_, j) => { const q = j*10*RAD, R = j%3 ? .088 : .08; return [R*Math.cos(q), R*Math.sin(q)]; }), r:0, d:.012, bevel:.001, step:9, color:C.steel, gloss:.6});
    }
    b.put(slab(T, outline([[-r, -.014], [0, -.032], [r, -.014], [r, .014], [0, .032], [-r, .014]], .012, 2), .014, .003), up(0, .03), color, {gloss:.45, part});
    b.put(turned([[.026, 0], [.026, .05], [.012, .056], [0, .056]], 14), up(0, .01), C.steel, {gloss:.8, part});
    both(k => b.put(turned(teeth ? pill(.013, .085) : ball(.026), 12), up(k*(r - .012), .036), knob, {gloss:.6, part}));
  }
  // 直立的逆轉桿與有缺口的扇板，往前推是前進
  function johnson(b, {at:[x, y, z], len = 1.05, side = 1, grip = C.steel, plate = C.iron}) {
    const {T} = b, R = len*.74, arc = 20, a = 25, n = 26, edge = (r, q) => [r*Math.sin(q*RAD), r*Math.cos(q*RAD)], X = x + (side > 0 ? .003 : -.031);
    const teeth = Array.from({length:n + 1}, (_, j) => edge(R + (j%2 ? .03 : .016), a - 2*a*j/n)), under = [-1, -.5, 0, .5, 1].map(k => edge(R - .022, k*a));
    b.plate({at:[X, y, z], face:[90, 0], points:[...teeth, ...under], r:0, d:.028, bevel:.001, step:9, color:plate, gloss:.5});
    both(k => { const [u, v] = edge(R, k*a); b.pipe({pts:[[X + .014, y + v, z + u], [X + .014, .02, z + u*.8]], r:.012, seg:6, color:plate, gloss:.4}); });
    const m = new T.Matrix4().makeTranslation(x, y, z), angle = p => -arc*p, part = b.part(m, 'x', s => angle(cutoff(s)), 5), up = (h, d = 0) => m.clone().multiply(new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(-.007, h, d));
    b.grab(part, m, {type:'reverser', bind:'cutoff', kind:'tilt', grip:'bar', color:grip, marks:[[.75, '前'], [0, '中'], [-.75, '後']], deg:[0, -arc], brake:[0, arc], angle, r:.019, ends:[[[-.007, len - .04, 0], [-.007, len + .11, 0]]]});
    b.put(slab(T, outline([[-.022, 0], [.022, 0], [.014, len], [-.014, len]], .006, 2), .014, .003), m.clone().multiply(new T.Matrix4().makeRotationY(-Math.PI/2)), C.steel, {gloss:.7, part});
    b.put(turned(pill(.018, .15), 12), up(len - .04), grip, {gloss:.6, part});
    b.put(turned([[.0055, 0], [.0055, len - R], [0, len - R]], 6), up(R, .032), C.steel, {gloss:.8, part});
    b.put(turned(pill(.008, .1), 8), up(len, .038), C.steel, {gloss:.8, part});
  }
  // 軔機座：上面自閥、下面單閥
  function airbrake(b, {at:[x, y, z], color = C.brass, body = C.black, r = .07}) {
    b.round({at:[x, 0, z], face:[0, 90], seg:18, color:body, gloss:.4, prof:[[r + .04, 0], [r + .04, .02], [r - .01, .05], [r - .01, y - .33], [r + .025, y - .32], [r + .025, y - .29], [r, y - .28], [r, y - .15], [r + .025, y - .14], [r + .025, y - .11], [r, y - .1], [r, y - .03], [r + .02, y - .02], [r + .02, y], [0, y]]});
    b.lever({type:'independent', at:[x, y - .26, z], face:[0, 90], color, len:.18, marks:[]});
    b.lever({type:'auto', at:[x, y, z], face:[0, 90], color, len:.2});
  }
  const copper = {color:C.copper, gloss:.75};

  // ── CT273：木板車頂、紅手輪、黃銅軔把、鍋爐上方兩個圓窗 ──
  const ct273 = {
    vmax:120, floor:1.5, eye:[-1.12, 1.5, 1.05], look:{down:8, turn:8, wide:1},
    colors:{wall:0x4f4c3c, ceil:0x644a33, floor:0x2f2b27, frame:0x1c1f20, rear:0x1f2223},
    shell:{w:2.8, h:2.35, depth:1.7, corner:.5},
    front:{sill:1, panes:[...pair(-1.34, -.86, 1.1, 1.88, .03), ...ports(.42, 1.98, .12)], rim:{w:.03, h:.016}},
    side:{open:true, panes:[[.3, 1.15, 1.04, 1.74, .03]]},
    build(b) {
      express(b, {r:.78, front:.72});
      b.plate({at:[0, 1.6, -3], points:[[-.36, 0], [.36, 0], [.3, .34, .2], [-.3, .34, .2]], d:1.35, bevel:.1, step:9, color:SOOT, gloss:.3});
      planks(b, 1.6, 1.7);
      backhead(b, {w:1.62, top:1.8});
      firedoor(b, {at:[0, .5], holes:true});
      turret(b, {at:[0, 1.42], w:1, n:5, color:C.red});
      both(k => b.water({on:'back', at:[k*.42, 1.14]}));
      dial(b, {at:[-.46, 1.63, .25], face:[-26, -4], r:.08, ...steam(16, 25)});
      dial(b, {at:[-.25, 1.68, .25], face:[-20, -4], r:.058, ...chest(16, 25)});
      regulator(b, {at:[-.04, 1.6, .3], to:[-.88, 1.42, .45]});
      b.pipe({pts:[[-.44, 1.4, .3], [-.53, 1.3, .24], [-.54, .7, .24], [-.54, .1, .24]], r:.015, bend:.09, ...copper});
      b.pipe({pts:[[.44, 1.4, .3], [.62, 1.32, .27], [.64, .7, .27], [.64, .1, .27]], r:.015, bend:.09, ...copper});
      // 司機前面：黑箱速度表、黃銅架上的兩個氣壓表、軔機座、逆轉機
      b.block({name:'meter', at:[-1, 1.14, .02], face:[0, 8], size:[.215, .215, .22], r:.035, color:0x16181a, gloss:.35});
      b.gauge({on:'meter', r:.088, rim:C.brass, minor:4});
      b.block({name:'air', at:[-.735, 1.15, .2], face:[-10, 6], size:[.33, .165, .02], r:.08, color:C.brass, gloss:.9});
      b.gauge({on:'air', at:[-.08, 0], r:.064, rim:C.brass, ...DUPLEX}); b.gauge({on:'air', at:[.08, 0], r:.064, rim:C.brass, ...BRAKE});
      b.pipe({pts:[[-.735, 1.07, .21], [-.735, .9, .21], [-.62, .82, .3]], r:.01, ...copper});
      airbrake(b, {at:[-.58, 1.06, .36]});
      b.cord({at:[-.8, 1.68, .43]});
      twin(b, {at:[-1.265, 1.09, .2], face:[14, 6], teeth:true});
      dial(b, {at:[-1, .96, .22], face:[0, 14], r:.045, ...CUTOFF});
      b.block({on:'left', at:[.72, .99], size:[.86, .06, .09], r:.02, color:0x2d5945});
    },
  };

  // ── CT250：紅色的內側與車頂、拱頂窗、圓筒速度表 ──
  const ct250 = {
    vmax:100, floor:1.5, eye:[-1.12, 1.5, 1.05], look:{down:8, turn:8, wide:1},
    colors:{wall:0x7c2c23, front:0x272b2d, ceil:0x8a3026, floor:0x34302b, frame:0x16181a, rear:0x5c231d},
    shell:{w:2.8, h:2.35, depth:1.7, corner:.5},
    front:{sill:1, panes:[...pair(-1.33, -.88, 1.06, 1.88, .12, .02), ...ports(.34, 2, .08)], rim:{w:.026, h:.014}},
    side:{open:true, panes:[[.3, 1.15, 1.04, 1.74, .03]], rim:{color:0x231917}},
    build(b) {
      express(b, {r:.75, front:.7, stack:.62});
      upright(b, 0, 1.64, -2.2, cap(.34, .34));
      backhead(b, {w:1.56, top:1.76, color:0x1b1e20});
      firedoor(b, {at:[0, .5]});
      turret(b, {at:[.06, 1.36], w:.92, n:3, color:C.steel});
      both(k => b.water({on:'back', at:[k*.4, 1.1]}));
      b.block({name:'high', at:[-.37, 1.665, .2], face:[-22, -4], size:[.4, .19, .04], r:.03, color:0x16181a});
      b.gauge({on:'high', at:[-.095, 0], r:.076, ...steam(14, 25)}); b.gauge({on:'high', at:[.1, 0], r:.06, ...chest(14, 25)});
      regulator(b, {at:[-.04, 1.5, .3], to:[-.84, 1.45, .45], tee:true, r:.015});
      b.pipe({pts:[[-.36, 1.36, .28], [-.6, 1.28, .27], [-.62, .6, .27], [-.62, .1, .27]], r:.015, bend:.09, ...copper});
      dial(b, {at:[-1.02, 1.16, .25], face:[0, 8], r:.092, d:.12, rim:C.chrome, major:20, minor:4});
      b.pipe({pts:[[-1.02, 0, .19], [-1.02, 1.08, .19]], r:.02, color:C.black, gloss:.4});
      b.block({name:'air', at:[-.76, 1.14, .2], face:[-12, 6], size:[.17, .34, .03], r:.03, color:0x16181a});
      b.gauge({on:'air', at:[0, .083], r:.066, ...DUPLEX}); b.gauge({on:'air', at:[0, -.083], r:.066, ...BRAKE});
      airbrake(b, {at:[-.54, 1.04, .34], color:C.chrome});
      b.cord({at:[-.8, 1.68, .43]});
      twin(b, {at:[-1.275, 1.07, .24], face:[20, 6], r:.12, teeth:true, color:C.steel});
      dial(b, {at:[-1.02, .965, .23], face:[0, 14], r:.045, rim:C.chrome, ...CUTOFF});
      b.block({on:'left', at:[.72, .99], size:[.86, .06, .09], r:.02, color:0x3a2a20});
    },
  };

  // ── DT668：灰色後端板、棕木窗框、一排黃手輪、紅色圓焰門、煙箱上橫著的給水加熱器 ──
  const dt668 = {
    vmax:100, floor:1.5, eye:[-1.12, 1.5, 1.05], look:{down:8, turn:8, wide:1},
    colors:{wall:0x6f7673, ceil:0x7a5a3c, floor:0x3a3632, frame:WOOD, rear:0x4a4f4e},
    shell:{w:2.8, h:2.35, depth:1.7, corner:.5},
    front:{sill:1, panes:pair(-1.33, -.9, 1.14, 1.8, .02), rim:{w:.045, h:.022, gloss:.15}},
    side:{open:true, panes:[[.32, 1.13, 1.05, 1.72, .02]], rim:{w:.045, h:.022, gloss:.15}},
    build(b) {
      express(b, {r:.86, front:.78, y:1.02, stack:.34});
      b.round({at:[-.62, 1.92, -4.35], face:[90, 0], seg:16, color:SOOT, gloss:.2, prof:[[0, 0], [.2, 0], [.2, 1.24], [0, 1.24]]});
      b.plate({at:[0, 1.72, -3.6], points:[[-.38, 0], [.38, 0], [.32, .32, .2], [-.32, .32, .2]], d:2.4, bevel:.1, step:9, color:SOOT, gloss:.16});
      planks(b, 1.6, 1.7);
      backhead(b, {w:1.72, top:1.86, color:0x565d5f});
      firedoor(b, {at:[0, .52], paint:C.red, holes:true});
      turret(b, {at:[.04, 1.44], w:1.06, n:5, color:C.yellow});
      both(k => b.water({on:'back', at:[k*.42, 1.14]}));
      dial(b, {at:[-.5, 1.68, .25], face:[-26, -4], r:.075, can:0x565d5f, ...steam(15, 20)});
      dial(b, {at:[-.3, 1.73, .25], face:[-20, -4], r:.058, can:0x565d5f, ...chest(15, 20)});
      regulator(b, {at:[-.02, 1.62, .3], to:[-.9, 1.44, .45], color:C.black, r:.017});
      b.pipe({pts:[[-.42, 1.42, .3], [-.56, 1.34, .24], [-.57, .7, .24], [-.57, .1, .24]], r:.015, bend:.09, ...copper});
      // 黑底速度表，兩個白色氣壓表立在軔機座的銅管上
      b.block({name:'meter', at:[-1.04, 1.13, .02], face:[2, 8], size:[.21, .21, .2], r:.02, color:0x16181a, gloss:.35});
      b.gauge({on:'meter', r:.088, rim:C.steel, dark:true, minor:4});
      airbrake(b, {at:[-.6, 1.04, .36]});
      b.cord({at:[-.8, 1.68, .43]});
      for (const [x, o] of [[-.83, DUPLEX], [-.665, BRAKE]]) {
        dial(b, {at:[x, 1.19, .26], face:[-12, 6], r:.066, can:C.brass, ...o});
        b.pipe({pts:[[x, 1.13, .24], [x, .92, .24], [-.63, .8, .32]], r:.009, seg:6, ...copper});
      }
      twin(b, {at:[-1.27, 1.05, .22], face:[14, 8], r:.12, teeth:true});
      dial(b, {at:[-1.04, .95, .22], face:[0, 14], r:.045, ...CUTOFF});
    },
  };

  // ── CK101：金框圓頂窗四扇、長水櫃鑲金線、木架上的銅殼圓表、雙頭汽門桿 ──
  const ck101 = {
    sketch:true, vmax:80, floor:1.35, eye:[-.92, 1.5, 1], look:{down:8, turn:6, wide:1},
    colors:{wall:0x23352b, ceil:0xb3a888, floor:0x3a2f26, frame:GOLD, rear:0x1f2723},
    shell:{w:2.6, h:2.3, depth:1.7, corner:.5},
    front:{sill:1, panes:[...pair(-1.16, -.72, 1.12, 1.84, .22, .03), ...pair(-.44, -.22, 1.74, 2, .11, .02)], rim:{w:.028, h:.014, gloss:.9}},
    side:{open:true, panes:[[.3, 1.12, 1.03, 1.72, .04]], rim:{color:0x17201b}},
    build(b) {
      const paint = 0x1a211d;
      barrel(b, 0, .98, [[.56, 0], [.56, 3], [.6, 3.02], [.6, 4.1], [.52, 4.16], [0, 4.2]]);
      funnel(b, 0, 1.5, -3.6, [[.2, 0], [.14, .1], [.13, .48], [.21, .62], [.21, .67], [.16, .67]]);
      for (const z of [-1.3, -2.5]) upright(b, 0, 1.44, z, cap(.27, .42));
      barrel(b, -.34, 1.585, [[0, 3.3], [.08, 3.31], [.12, 3.5], [0, 3.52]], {seg:12});
      both(k => {
        b.block({at:[k*.9, .04, -1.5], face:[0, 90], size:[.56, 2.94, .78], step:9, r:.02, color:SOOT, gloss:.2});
        for (const u of [-.25, .25]) strip(b, {at:[k*.9 + u, .82, -1.5], face:[0, 90]}, .012, 2.84, GOLD);
        for (const z of [-.08, -2.92]) strip(b, {at:[k*.9, .82, z], face:[0, 90]}, .5, .012, GOLD);
      });
      backhead(b, {w:1.16, top:1.56, d:.24, color:paint});
      firedoor(b, {at:[0, .48]});
      twin(b, {on:'back', at:[-.02, 1.3], lift:.06, r:.46, color:C.steel, knob:C.brass, rate:6, bind:'power', angle:p => -20 + 40*p});
      both(k => b.water({on:'back', at:[k*.33, 1.02]}));
      for (const [x, y] of [[-.2, 1.46], [.2, 1.46], [.02, .84]]) b.valve({on:'back', at:[x, y], r:.036, color:C.black});
      both(k => b.pipe({pts:[[k*.2, 1.46, .28], [k*.42, 1.42, .28], [k*.5, 1.2, .27], [k*.5, .1, .27]], r:.014, bend:.07, color:C.brass}));
      dial(b, {at:[-.58, 1.5, .06], face:[-14, 0], r:.076, can:C.brass, ...steam(12, 16, 4)});
      dial(b, {at:[-.58, 1.31, .06], face:[-14, 2], r:.058, can:C.brass, ...chest(12, 16, 4)});
      // 窗下的木架上立著三個銅殼圓鐘
      b.block({at:[-.93, .9, .1], face:[0, 90], size:[.68, .17, .03], r:.02, step:9, color:WOOD, gloss:.3});
      for (const [x, y, r, o] of [[-1.15, 1.01, .066, DUPLEX], [-.93, 1.045, .092, {minor:4}], [-.71, 1.01, .066, BRAKE]]) {
        dial(b, {at:[x, y, .13], face:[0, 10], r, d:.09, can:C.brass, ...o});
        b.block({at:[x, .93, .09], face:[0, 90], size:[r, .06, .02], step:9, color:C.brass, gloss:.9});
      }
      both(k => b.pipe({pts:[[-.93 + k*.25, .9, .16], [-.93 + k*.25, .76, .02]], r:.011, seg:6, color:C.brass}));
      airbrake(b, {at:[-.5, 1.08, .38], body:paint, r:.06});
      b.cord({at:[-.68, 1.69, .4]});
      johnson(b, {at:[-1.2, .12, .46], len:1.06, grip:C.brass});
    },
  };

  // ── 騰雲號：小圓弧頂、兩片方窗、兩側敞開；手軔機用搖的 ──
  const tengyun = {
    sketch:true, vmax:60, floor:1, eye:[-.72, 1.5, 1], look:{down:8, turn:6, wide:1},
    colors:{wall:0x24282a, ceil:0x2e3231, floor:0x4a3524, frame:0x34383a, rear:0x1c1e1f},
    shell:{w:2.24, h:2.15, depth:1.7, corner:.5},
    front:{sill:1, panes:pair(-.98, -.46, 1.14, 1.72, .015), rim:{w:.022, h:.012}},
    side:{open:true, panes:[{pts:[[.2, .14], [1.42, .14], [1.42, 1.6, .4], [.2, 1.6, .4]], r:.02}], rim:{w:.02, h:.01}},
    build(b) {
      const brass = {color:C.brass, gloss:.9};
      barrel(b, 0, .92, [[.42, 0], [.42, 2.2], [.46, 2.22], [.46, 2.85], [.4, 2.9], [0, 2.93]]);
      for (const z of [.7, 1.6]) barrel(b, 0, .92, [[.425, z], [.425, z + .045]], brass);
      funnel(b, 0, 1.32, -2.5, [[.13, 0], [.09, .08], [.09, .42], [.24, .82], [.25, .88], [.2, .88]]);
      upright(b, 0, 1.28, -1.2, cap(.19, .4), brass);
      b.block({at:[0, -.06, -1.72], face:[0, 90], size:[2.1, 3.36, .06], step:9, color:SOOT});
      b.block({at:[0, .02, -3.4], size:[2.1, .26, .06], step:9, r:.01, color:C.red});
      both(k => {
        b.block({at:[k*.74, 0, -.56], face:[0, 90], size:[.52, 1.04, .7], step:9, r:.02, color:SOOT, gloss:.2});
        upright(b, k*.9, .15, -3.36, [[.07, 0], [.07, .16], [.04, .2], [.04, .24], [0, .24]], brass);
      });
      b.pipe({pts:[[1.1, .2, .13], [1.07, .3, .13], [1.07, 1.4, .13], [1.1, 1.5, .13]], r:.013, seg:6, ...brass});
      backhead(b, {w:.92, top:1.38, n:15});
      firedoor(b, {at:[0, .44]});
      b.lever({at:[-.02, 1.2, .28], kind:'turn', grip:'ball', bind:'power', deg:[-124, -98], len:.42, color:C.brass});
      b.water({on:'back', at:[-.1, .96]});
      for (const y of [.86, .96, 1.06]) b.valve({on:'back', at:[.26, y], r:.018, color:C.black});
      b.pipe({pts:[[-.22, 1.48, .035], [-.2, 1.28, .1]], r:.008, seg:6, ...copper});
      dial(b, {at:[-.22, 1.57, .06], face:[-20, 0], r:.095, can:C.brass, ...steam(10, 12, 3)});
      // 木盒裡兩個圓表
      b.block({name:'board', at:[-.75, 1, .02], face:[0, 12], size:[.44, .21, .1], r:.015, color:WOOD, gloss:.3});
      b.gauge({on:'board', at:[-.1, 0], r:.09, rim:C.brass, major:10, minor:5});
      b.gauge({on:'board', at:[.115, 0], r:.075, rim:C.brass, ...BOTH});
      b.wheel({at:[-.42, 1.04, .36], face:[8, 48], r:.1, bind:'brake', deg:[0, 420], color:C.brass, foot:.05});
      b.cord({at:[-.42, 1.69, .38]});
      b.pipe({pts:[[-.42, 1, .33], [-.42, .9, .26], [-.42, 0, .26]], r:.022, bend:.05, color:C.iron, gloss:.5});
      johnson(b, {at:[-.99, .12, .44], len:1.03, grip:C.brass});
    },
  };

  // ── Shay 31：司機在右、鍋爐偏左，直立汽缸就在前窗外 ──
  const shay31 = {
    vmax:30, floor:1.1, eye:[.78, 1.5, 1.05], look:{down:8, turn:-8, wide:1},
    colors:{wall:0x272b2d, ceil:0x33261e, floor:0x35291f, frame:0x111415, rear:0x1c1e1f},
    shell:{w:2.4, h:2.2, depth:1.7, corner:.3},
    front:{sill:1, panes:[[.34, .6, 1.12, 1.6, .012], [.64, 1.12, 1.12, 1.6, .012], [.34, .6, 1.64, 1.86, .012], [.64, 1.12, 1.64, 1.86, .012], [-1.1, -.84, 1.2, 1.8, .012]], rim:{w:.018, h:.016}},
    side:{open:true, panes:[[.3, 1.2, 1.04, 1.72, .02]]},
    build(b) {
      const x = -.28, brass = {color:C.brass, gloss:.9};
      barrel(b, x, 1, [[.45, 0], [.45, 1.9], [.42, 2.1], [.42, 2.7], [.46, 2.72], [.46, 3.5], [.4, 3.54], [0, 3.57]]);
      funnel(b, x, 1.42, -3.1, [[.16, 0], [.12, .08], [.13, .6], [.19, .74], [.19, .8], [.14, .8]]);
      upright(b, x, 1.4, -1.1, cap(.24, .4)); upright(b, x, 1.38, -2.2, cap(.2, .34));
      // 三支直立汽缸：缸蓋、活塞桿與進汽管
      for (const z of [-.5, -.9, -1.3]) {
        upright(b, .93, .2, z, [[.13, 0], [.13, .54], [.165, .56], [.165, .64], [.12, .66], [.05, .68], [.05, .78], [0, .78]], {gloss:.3});
        b.pipe({pts:[[.62, .68, z], [.9, .68, z]], r:.03, seg:6, color:SOOT, gloss:.3});
      }
      b.pipe({pts:[[.14, 1.1, -.3], [.62, .8, -.3], [.62, .68, -.5], [.62, .68, -1.4]], r:.045, bend:.1, color:SOOT, gloss:.3});
      planks(b, 1.9, 1.7);
      backhead(b, {x, w:.98, top:1.48, d:.24, color:0x17191b, n:17});
      firedoor(b, {at:[0, .5]});
      b.water({on:'back', at:[.34, 1.04]});
      // 黃銅分汽閥，上面一排閥
      b.block({name:'turret', on:'back', at:[.06, 1.42], size:[.56, .09, .1], r:.04, step:9, ...brass});
      for (const u of [-.19, 0, .19]) b.valve({on:'turret', at:[u, 0], r:.036, color:C.black});
      b.pipe({pts:[[.03, 1.4, .3], [.12, 1.3, .27], [.15, .7, .27], [.15, .1, .27]], r:.014, bend:.08, ...copper});
      regulator(b, {at:[-.22, 1.27, .3], to:[.5, 1.31, .42], pull:16, r:.014, grip:C.steel});
      dial(b, {at:[.15, 1.54, .06], face:[18, 0], r:.085, can:C.black, ...steam(14, 20)});
      dial(b, {at:[-.05, 1.62, .06], face:[22, 0], r:.066, can:C.black, ...DUPLEX});
      // 前窗下的黑板：速度表、軔管與軔缸
      b.block({name:'board', at:[.84, 1, .02], face:[0, 12], size:[.42, .21, .05], r:.02, color:0x141617});
      b.gauge({on:'board', at:[-.095, 0], r:.088, rim:C.steel, major:5, minor:5});
      b.gauge({on:'board', at:[.105, 0], r:.07, rim:C.steel, ...BOTH});
      airbrake(b, {at:[1.07, 1.08, .3], r:.06});
      b.cord({at:[.46, 1.69, .43]});
      johnson(b, {at:[.44, .12, .5], len:.94, side:-1});
    },
  };

  // ── 台糖 346：鉚釘黑牆、紅邊側門、數位小盒、紅色手軔機 ──
  const tsc346 = {
    vmax:40, floor:.95, eye:[-.76, 1.5, 1], look:{down:8, turn:6, wide:1},
    colors:{wall:0x2b2f31, ceil:0x24282a, floor:0x2f2b28, frame:0x15181a, rear:0x222527},
    shell:{w:2.24, h:2.15, depth:1.7, corner:.5},
    front:{sill:1, panes:pair(-1, -.5, 1.18, 1.72, .1), rim:{w:.024, h:.014}},
    side:{open:true, panes:[[.46, 1.34, .3, 1.6, .18]], rim:{w:.03, h:.018, color:C.red}},
    build(b) {
      barrel(b, 0, .98, [[.46, 0], [.46, 2.5], [.49, 2.52], [.49, 3.1], [.42, 3.15], [0, 3.18]]);
      funnel(b, 0, 1.4, -2.8, [[.16, 0], [.11, .06], [.11, .5], [.19, .58], [.19, .76], [.12, .76]]);
      for (const z of [-1.1, -2]) upright(b, 0, 1.36, z, [[.21, 0], [.21, .32], [.17, .4], [.08, .44], [0, .45]]);
      both(k => {
        b.block({at:[k*.8, .02, -1.24], face:[0, 90], size:[.5, 2.4, .8], step:9, r:.02, color:SOOT, gloss:.2});
        b.pipe({pts:[[k*1.09, .8, .4], [k*1.05, .9, .4], [k*1.05, 1.45, .4], [k*1.09, 1.55, .4]], r:.013, seg:6, color:C.red, gloss:.5});
      });
      studs(b, 'front', [...row(6, [-.42, 1.12], [-.42, 1.82]), ...row(6, [.42, 1.12], [.42, 1.82]), ...row(13, [-1, 1.86], [1, 1.86])], 0x2b2f31);
      backhead(b, {w:1.04, top:1.42, d:.26, color:0x1e2122, n:17});
      firedoor(b, {at:[0, .48], paint:0x6e3b2f});
      both(k => {
        b.water({on:'back', at:[k*.24, .98]});
        // 注水器：直立閥身與黑手輪
        b.round({at:[k*.43, .62, .3], face:[0, 90], seg:12, color:0x4b5557, gloss:.6, prof:[[.03, 0], [.045, .04], [.045, .3], [.055, .32], [.055, .36], [0, .38]]});
        b.valve({at:[k*.43, .86, .33], r:.05, color:C.black});
        b.pipe({pts:[[k*.43, .64, .3], [k*.43, .02, .3]], r:.02, seg:6, ...copper});
      });
      for (const x of [-.26, .15]) { b.valve({at:[x, 1.52, .02], r:.036, color:C.red}); b.pipe({pts:[[x, 1.5, .05], [x, 1.32, .08]], r:.012, seg:6, color:C.brass}); }
      b.lever({at:[-.02, 1.24, .28], kind:'turn', bind:'power', grip:'ball', deg:[-152, -98], len:.42, color:C.steel});
      dial(b, {at:[-.115, 1.655, .06], face:[-20, -2], r:.09, rim:C.steel, can:C.dark, ...steam(12, 20), zones:[[11.4, 11.9, '#c0392b'], [13.4, 13.9, '#c0392b']]});
      b.block({at:[.32, 1.5, .02], size:[.21, .14, .1], r:.01, step:9, color:C.black, gloss:.3});
      // 數位小盒：車速、軔管、軔缸
      b.block({name:'box', at:[-.84, 1.04, .02], face:[4, 10], size:[.24, .2, .12], r:.01, color:0x4a4f52, gloss:.3});
      b.screen({on:'box', size:[.2, .155], edge:.006, d:.004, draw:readout});
      b.gauge({at:[-.6, 1.06, .12], face:[-10, 10], r:.075, rim:C.steel, ...DUPLEX});
      b.round({at:[-.48, 0, .42], face:[0, 90], seg:12, color:C.iron, gloss:.4, prof:[[.07, 0], [.07, .02], [.026, .05], [.026, 1], [.088, 1.04], [.088, 1.07], [0, 1.07]]});
      b.lever({type:'auto', at:[-.48, 1.07, .42], face:[0, 90], color:C.steel, len:.18});
      b.cord({at:[-.46, 1.69, .38]});
      johnson(b, {at:[-1.0, .12, .44], len:1.05, plate:0x3a4043});
      // 右側的紅色手軔機
      b.round({at:[.74, 0, .5], face:[0, 90], seg:12, color:C.iron, gloss:.4, prof:[[.08, 0], [.08, .03], [.035, .06], [.035, 1.08], [0, 1.08]]});
      b.pipe({pts:[[.52, 1.12, .5], [.74, 1.1, .5], [.96, 1.12, .5], [.96, 1.22, .5]], r:.014, bend:.03, color:C.red, gloss:.5});
    },
  };
  function readout(c, s, w, h) {
    const rows = [['時速', Math.round(Math.abs(s.v)*3.6), 'km/h'], ['軔管', (s.pressure.pipe/98.07).toFixed(1), 'kg/cm²'], ['軔缸', (s.pressure.cylinder/98.07).toFixed(1), 'kg/cm²']];
    rows.forEach(([a, v, u], j) => {
      const big = j === 0, y = h*(big ? .27 : .5 + j*.18);
      mark(c, a, w*.05, y, h*.1, {align:'left', color:'#b9c0c0'}); mark(c, v, w*.72, y, h*(big ? .42 : .17), {align:'right', color:'#ff4a30', weight:700}); mark(c, u, w*.76, y, h*.085, {align:'left', color:'#b9c0c0'});
    });
  }

  window.DriveCab.add({ck101, ct250, ct273, dt668, tengyun, shay31, tsc346});
})();
