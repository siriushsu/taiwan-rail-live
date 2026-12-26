// 電力機車（E100 到 E500）與阿里山林鐵的柴油機車。
// 外形、顏色與配置照公開照片的版型擺，尺寸與刻度都是遊戲設定，不是量過的實車數據。
// 規格寫 sketch:true 的，是車內照片不全、照外觀與同系車推的。
(() => {
  'use strict';
  const {C, mark, line, box, clamp, turned, slab, outline} = window.DriveCabParts;
  const RAD = Math.PI/180, PALE = '#f2f2ea', INK = '#15181a', RED = '#ff5a45', CRIMSON = '#b3261e';
  const kmh = s => Math.abs(s.v)*3.6;

  // ── 儀表：dark 是黑面白字，不然是米白面黑字 ──
  const dials = (dark, rim) => {
    const ink = dark ? PALE : INK, red = dark ? RED : CRIMSON, own = (name, unit, max, hands, o) => ({dark, rim, name, unit, max, major:max/5, minor:4, hands, ...o});
    const live = v => s => s.safety.lamps.neutral ? 0 : v;   // 過中性區間時沒電
    return {
      speed:{dark, rim}, duplex:own('總風・軔管', 'kg/cm²', 10, [['main', red], ['pipe', ink]]), main:own('總風', 'kg/cm²', 10, [['main', ink]]), pipe:own('軔管', 'kg/cm²', 10, [['pipe', ink]]), cylinder:own('軔缸', 'kg/cm²', 10, [['cylinder', ink]]),
      amps:own('牽引電流', 'A ×100', 10, [[s => Math.abs(s.amps)/100, ink]]), wire:own('電車線', 'kV', 30, [[live(25), ink]], {major:10, minor:5}), supply:own('客車供電', 'V ×100', 6, [[live(4.4), ink]], {major:2}),
      rpm:own('引擎', 'rpm ×100', 20, [[s => 6 + 13*(s.engine?.rpm ?? s.input.power), ink]], {major:5, minor:5}),
    };
  };
  // 一批圓錶 [種類, u, v, 半徑]，名牌在錶的下面
  function meters(b, look, on, list, plate = {color:PALE}) {
    for (const [kind, u, v, r] of list) {
      const {name, ...o} = look[kind];
      b.gauge({...o, on, at:[u, v], r});
      if (name) b.label({on, at:[u, v - r - .02], text:name, h:.0115, ...plate});
    }
  }

  // ── 螢幕 ──
  // 機車用的 ATP 顯示器：左邊一圈亮到允許速度，右邊兩排三格功能
  function atp(c, s, w, h, {max = 120}) {
    const {allowKmh:allow = s.limit.now, targetKmh:goal, targetDist:dist, lamps, penalty, warn, mode} = s.safety, v = kmh(s), over = v > allow + 1;
    const R = Math.min(h*.45, w*.3), x = R + w*.03, y = h/2, at = k => (135 + 270*clamp(k/max))*RAD;
    for (let k = 0; k <= max; k += 2) {
      const a = at(k), [X, Y] = [Math.cos(a), Math.sin(a)], big = k%20 === 0, r = R*(big ? .8 : .86);
      line(c, x + r*X, y + r*Y, x + R*X, y + R*Y, R*.045, k > allow ? '#2c3539' : over ? '#ff5a45' : '#ffe9a6');
      if (big) mark(c, k, x + R*.63*X, y + R*.63*Y, R*.17, {color:'#c9d2d6'});
    }
    mark(c, Math.round(v), x, y - R*.02, R*.56, {color:over ? '#ff5a45' : '#fff', weight:700}); mark(c, 'km/h', x, y + R*.38, R*.15, {color:'#93a4ac'});
    const left = 2*R + w*.07, W = (w*.98 - left)/2, H = h*.22, size = Math.min(H*.44, W*.4), far = goal != null && dist != null;
    mark(c, goal != null ? `目標 ${Math.round(goal)}` : 'ATP', left + W, h*.11, h*.11, {color:'#ffd86b', max:2*W}); mark(c, far ? Math.round(dist) + ' m' : '監督中', left + W, h*.235, h*.1, {color:'#cfe9ff', max:2*W});
    [['確認', lamps.ack || lamps.vigilance, '#ffcf3a'], ['緩解', lamps.release, '#62e39a'], ['限制', mode === 'restricted', '#ffcf3a'], ['隔離', mode === 'isolated', '#ff6a5a'], ['警示', warn, '#ffcf3a'], ['緊急', penalty === 'emergency' || lamps.emergency, '#ff6a5a']].forEach(([text, lit, color], j) => {
      const X = left + j%2*W, Y = h*.31 + (j >> 1)*H;
      box(c, X + 1, Y + 1, W - 2, H - 2, lit ? color : '#1d262b', 2); mark(c, text, X + W/2, Y + H/2, size, {color:lit ? '#101315' : j > 3 ? '#ff9a8c' : '#dfe6e8'});
    });
  }
  // 橫條狀態頁：rows(s) 回傳 [[名稱, 值, 滿格, 單位, 顏色], …]，最下面一行是段位與狀態
  const bars = (title, rows) => (c, s, w, h) => {
    const u = h/12, list = rows(s), off = s.safety.lamps.neutral;
    box(c, 0, 0, w, u*1.8, '#0d3b52', 0); mark(c, title, u*.6, u*.95, u, {align:'left', color:'#bfe6f5'}); mark(c, `${Math.round(kmh(s))} km/h`, w - u*.6, u*.95, u, {align:'right'});
    list.forEach(([name, v, max, unit, color], j) => {
      const y = u*(2.9 + (j + .3)*8/list.length);
      mark(c, name, u*.6, y, u*.95, {align:'left', color:'#9fb4bd'}); box(c, u*4, y - u*.45, w - u*8.4, u*.9, '#17252d', .5); box(c, u*4, y - u*.45, (w - u*8.4)*clamp(v/max), u*.9, color, .5); mark(c, `${Math.round(v)} ${unit}`, w - u*.5, y, u*.9, {align:'right', max:u*3.6});
    });
    mark(c, s.input.emergency ? '緊急煞車' : off ? '過中性區間' : s.notch.label || '惰行', w/2, u*11.2, u*1.05, {color:s.input.emergency ? '#ff6a5a' : '#ffe08a'});
  };
  // 綠底小液晶：下一站與剩下的距離
  function lcd(c, s, w, h) {
    mark(c, s.leg.to || '待命', w/2, h*.32, h*.34, {color:'#142008', max:w*.92});
    mark(c, s.toStop > 1000 ? (s.toStop/1000).toFixed(1) + ' km' : Math.max(0, Math.round(s.toStop)) + ' m', w/2, h*.73, h*.3, {color:'#142008'});
  }

  // ── 幾款共用的件 ──
  // 台面上的一排扳鈕，跟著真的車燈、雨刷與撒砂動
  const switches = (at, step = .045) => ({on:'top', at, step:[step, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin'], ['撒砂', 0, 'sand']]});
  const twin = (pts, r) => [{pts, r}, {pts:pts.map(([x, ...a]) => [-x, ...a]).reverse(), r}];
  // 從正面往後長的箱子：at 是正面中心
  function pod(b, {at, face:[yaw, up], size, ...o}) {
    const n = [Math.sin(yaw*RAD)*Math.cos(up*RAD), Math.sin(up*RAD), Math.cos(yaw*RAD)*Math.cos(up*RAD)];
    b.block({...o, face:[yaw, up], size, at:at.map((x, k) => x - n[k]*size[2])});
  }
  // 剛做好的平轉把手外圈的字。turn、deg 跟把手一樣寫
  function arc(b, {on, at = [0, 0], turn = 0, deg, R = .076, marks, h = .012, color = PALE}) {
    for (const [p, text] of marks) {
      const w = (turn + (p > 1 ? deg[2] : deg[0] + (deg[1] - deg[0])*p))*RAD, spot = [at[0] + R*Math.sin(w), at[1] - R*Math.cos(w)];
      b.label({on, at:spot, text, h, color:p > 1 ? RED : color}); b.notch(Math.max(0, p), {on, at:spot});
    }
  }
  // 26LA 軔機座：自閥在上、單閥在下，兩支平轉；turn 是握把朝哪邊
  function valves(b, {turn, color = C.black, ...o}) {
    pod(b, {name:'valves', size:[.19, .21, .2], r:.03, color, gloss:.3, ...o});
    b.lever({type:'independent', on:'valves', turn, marks:[]});
    b.lever({type:'auto', on:'valves', turn, lift:.055, marks:[]});
    arc(b, {on:'valves', turn, deg:[-42, 40, 66], marks:[[turn > 0 ? -.3 : 0, '緩解'], [1, '全制'], [1.2, '非常']]});   // 左邊的座，緩解的字讓開單閥把手
  }
  // 前後扳的單閥：只煞機車，短一截的黑球把
  const SOLO = {type:'brake', bind:'independent', grip:'ball', color:C.black, deg:[10, -28], len:.1, plate:[.05, .14], marks:[[0, '緩解'], [1, '單軔']]};
  // 鼓形電門：圓筒橫擺，握把沿筒面前後扳，段位印在筒面
  function drum(b, {at:[x, y, z], r = .085, w = .15, color, deg = [-4, 52], ...o}) {
    b.round({at:[x - w/2, y, z], face:[90, 0], seg:28, color, gloss:.25, prof:[[0, 0], [r, 0], [r, w], [0, w]]});
    b.round({at:[x - .017, y, z], face:[90, 0], seg:28, color:C.black, prof:[[r + .0015, 0], [r + .0015, .034]]});
    b.lever({type:'power', at:[x, y + r, z], face:[0, 90], low:r, deg, plate:[.02, .02], marks:[], ...o});
    for (let j = 0; j <= 8; j += 2) { const up = 90 - deg[0] - (deg[1] - deg[0])*j/8, e = [Math.sin(up*RAD), Math.cos(up*RAD)], at = [x + .047, y + (r + .0006)*e[0], z + (r + .0006)*e[1]]; b.label({at, face:[0, up], text:j || 'OFF', h:.016}); b.notch(j/8, {at}); }
  }
  // 小電扇：機車的駕駛室幾乎都有一台
  function fan(b, {r = .11, color = 0x8fa3a0, ...o}) {
    const m = b.place(o), {T} = b, up = (z, a = 0) => m.clone().multiply(new T.Matrix4().makeRotationZ(a*RAD).setPosition(0, 0, z)), ring = (R, z) => Array.from({length:17}, (_, j) => new T.Vector3(R*Math.cos(j*Math.PI/8), R*Math.sin(j*Math.PI/8), z).applyMatrix4(m).toArray());
    b.put(turned([[0, -.05], [.04, -.05], [.045, 0], [.02, .012], [0, .012]], 14), m, color, {gloss:.3});
    for (const [R, z] of [[r, .02], [r, .055], [r*.55, .068]]) b.pipe({pts:ring(R, z), r:.0022, seg:4, bend:0});
    for (let j = 0; j < 8; j++) { const a = j*Math.PI/4, e = [Math.cos(a), Math.sin(a)]; b.pipe({pts:[[r, .055], [r*.55, .068], [0, .07]].map(([R, z]) => new T.Vector3(R*e[0], R*e[1], z).applyMatrix4(m).toArray()), r:.0015, seg:3, bend:0}); }
    const part = b.part(up(.03), 'z', s => s.t*500%360, 1e3);
    for (const a of [0, 120, 240]) b.put(slab(T, outline([[.012, -.012], [r*.8, -r*.34], [r*.9, r*.12], [.012, .014]], .012, 2), .002, 0), up(.03, a).multiply(new T.Matrix4().makeRotationX(.35)), 0xc3ccc9, {gloss:.3, part});
  }

  // 助理側牆邊的滅火器
  const bottle = (x, z) => ({at:[x, 0, z], face:[0, 90], seg:18, color:C.red, gloss:.4, prof:[[0, 0], [.075, 0], [.075, .36], [.03, .43], [.03, .47], [0, .47]]});

  // ── E100：英國 GEC。兩片圓角窗、中間窗柱很寬，淺藍內裝，直立的黑色錶板，左手軔機、右手電門 ──
  const e100 = {
    sketch:true, vmax:110, floor:1.6, eye:[-.74, 1.36, 1.14], wiper:'emu500',
    colors:{wall:0x8fb4c2, ceil:0xd5dcdd, floor:0x34383a, desk:0x6d777b, panel:0x1a1c1e, shelf:0x565f63},
    shell:{w:2.7, h:2.14, depth:2, corner:.3},
    front:{sill:1.02, tilt:4, bow:.05, panes:twin([[-1.21, 1.05], [-.27, 1.05], [-.27, 1.74], [-1.21, 1.74, .3]], .1)},
    side:{panes:[{pts:[[.17, 1.08], [.5, 1.08], [.5, 1.7], [.25, 1.7]], r:.07}, [.66, 1.12, 1.02, 1.74, .02], [1.3, 1.6, 1.02, 1.72, .12]]},
    desk:{w:1.24, y:.86, top:[.2, 2], panel:[.27, 76], brow:[.03, .03], gloss:.3},
    prints:[{on:'front', at:[-.74, 1.65], lift:-.01, size:[.94, .2], draw(c, w, h) { c.fillStyle = 'rgba(60,96,140,.38)'; c.fillRect(0, 0, w, h); }}],   // 遮陽片
    rails:[{on:'front', pts:[[-1.18, 1.55, .02], [-.3, 1.55, .02]], r:.008, color:C.light, foot:.01}],
    lamps:[
      {on:'panel', at:[-.31, .108], step:[.066, 0], r:.0105, h:.0135, items:[['主斷', C.white, 'on'], ['送風', C.green, 'on'], ['客電', C.green, 'on']]},
      {on:'panel', at:[.1, .108], step:[.066, 0], r:.0105, h:.0135, items:[['牽引', C.white, 'power'], ['軔機', C.amber, 'brake'], ['車門', C.green, 'closed'], ['限速', C.amber, 'warn'], ['氣壓', C.red, 'air'], ['緊急', C.red, 'emergency']]},
    ],
    keys:[switches([-.1, -.02])], seats:[{at:[-.74, 1.75]}, {at:[.72, 1.5]}],
    phones:[{on:'front', at:[.1, 1.4]}], rounds:[bottle(1.2, 1.35)],
    build(b) {
      meters(b, dials(true, C.chrome), 'panel', [['duplex', -.25, -.022, .056], ['speed', -.035, -.022, .092], ['cylinder', .118, -.018, .044], ['amps', .224, -.018, .044], ['wire', .33, -.018, .044]]);
      valves(b, {at:[-1.16, 1.0, .53], face:[14, 62], turn:62});
      b.lever({type:'power', on:'top', at:[.415, .01], deg:[-30, 2], wide:.09});
      b.lever({type:'reverser', on:'top', at:[.3, .03]});
      pod(b, {name:'box', at:[-.287, 1.28, .34], face:[-20, 4], size:[.2, .145, .14], r:.012, color:C.black, gloss:.3});
      b.screen({on:'box', at:[0, 0], size:[.175, .117], edge:0, draw:atp, hz:8});
      b.block({at:[.75, .1, .62], face:[0, 90], size:[1.1, .5, .82], r:.02, step:9, color:0x6d777b});
    },
  };

  // ── E200、E300、E400：美國 GE 同一種車身。前窗後傾、兩片、窗柱細；側窗的分法不同 ──
  const e42 = {
    vmax:110, floor:1.6, eye:[-.68, 1.36, 1.3], wiper:'emu500',
    shell:{w:2.74, h:2.16, depth:2.1, corner:.3},
    front:{sill:.98, tilt:20, bow:.1, panes:twin([[-1.24, 1], [-.085, 1], [-.085, 1.69], [-1.16, 1.69]], .11)},
    seats:[{at:[-.68, 1.95]}, {at:[.7, 1.7]}], rounds:[bottle(1.22, .42)],
  };
  const teal = 0x77a8a2;

  // E200：側窗改成鋁框兩片梯形；黑色斜錶板上一排橘燈，左邊鼓形電門、右邊軔機座，再過去是鋁側板的 ATP 箱，窗柱上一片綠色小液晶
  const e200 = {
    ...e42, sketch:true,
    colors:{wall:teal, ceil:0xc6d2cf, floor:0x2f3335, desk:0x5b8c87, panel:0x17191b, shelf:0x24282a, rear:0x6d9d98},
    side:{panes:[{pts:[[.22, 1.02], [1.45, 1.02], [1.45, 1.7], [.47, 1.7]], r:.02}], rim:{w:.024, color:C.light, gloss:.8}},
    desk:{w:1.24, panel:[.23, 64], top:[.21, 3]},
    lamps:[
      {on:'panel', at:[-.385, .092], step:[.062, 0], r:.0095, h:.0135, items:[['主斷', C.amber, 'on'], ['客電', C.amber, 'on'], ['送風', C.amber, 'on'], ['牽引', C.amber, 'power'], ['軔機', C.amber, 'brake']]},
      {on:'panel', at:[.075, .092], step:[.062, 0], r:.0095, h:.0135, items:[['車門', C.green, 'closed'], ['警示', C.amber, 'warn'], ['確認', C.white, 'ack'], ['氣壓', C.red, 'air'], ['緊急', C.red, 'emergency']]},
    ],
    screens:[{on:'front', at:[0, 1.47], size:[.1, .045], back:'#93b83c', edge:.01, draw:lcd, hz:2}],
    keys:[switches([-.02, -.03])],
    build(b) {
      for (const k of ['left', 'right']) b.block({on:k, at:[.96, 1.36], size:[.03, .7, .012], lift:-.012, r:.002, color:C.light, gloss:.8});
      meters(b, dials(true, C.black), 'panel', [['duplex', -.235, -.024, .05], ['speed', -.04, -.022, .08], ['amps', .1, -.024, .046], ['supply', .212, -.024, .046]]);
      drum(b, {at:[-1.09, .97, .6], color:0x5b8c87, grip:'ball', len:.075});
      b.lever({type:'reverser', on:'top', at:[-.13, .02]});
      valves(b, {at:[-.31, .97, .72], face:[0, 62], turn:-68});
      pod(b, {name:'box', at:[-.216, 1.24, .46], face:[-24, 6], size:[.215, .152, .2], r:.006, color:C.light, gloss:.7});
      b.screen({on:'box', at:[0, 0], size:[.183, .12], edge:.008, d:.004, draw:atp, hz:8});
    },
  };

  // E300：沒有客車供電，偏貨運。前側是獨立的圓角小斜窗；錶板漆成車室的淺藍綠、米白圓錶，左邊兩排四顆氣壓與電壓，右手平轉電門，窗柱前一台電扇
  const e300 = {
    ...e42, sketch:true,
    colors:{wall:0x9cc6c0, ceil:0xd3dbd6, floor:0x3a3d3c, desk:0x7fb1aa, panel:0x8dbdb6, shelf:0x6f9f99, brow:0x4f7f7a, kick:0x557f7a},
    side:{panes:[{pts:[[.24, 1.06], [.6, 1.06], [.6, 1.66], [.44, 1.66]], r:.07}, [.74, 1.42, 1.0, 1.7, .02]]},
    desk:{w:1.24, y:.87, panel:[.27, 70], top:[.19, 3], brow:[.03, .026]},
    lamps:[{on:'panel', at:[.118, .1], step:[0, -.05], square:[.05, .03], items:[['主斷', C.white, 'on'], ['牽引', C.green, 'power'], ['軔機', C.amber, 'brake'], ['警示', C.amber, 'warn'], ['緊急', C.red, 'emergency']]}],
    keys:[switches([-.16, -.02])],
    build(b) {
      for (const k of ['left', 'right']) b.block({on:k, at:[1.08, 1.35], size:[.03, .7, .012], lift:-.012, r:.002, color:C.light, gloss:.8});
      meters(b, dials(false, C.chrome), 'panel', [['main', -.285, .07, .04], ['pipe', -.17, .07, .04], ['cylinder', -.285, -.058, .04], ['wire', -.17, -.058, .04], ['speed', -.01, -.005, .09], ['amps', .222, .005, .064]], {back:'#22302e'});
      valves(b, {at:[-1.12, .99, .68], face:[10, 62], turn:62, color:0x2c3a3a});
      pod(b, {name:'quad', at:[-.275, .97, .7], face:[-6, 60], size:[.22, .2, .22], r:.08, color:0x44716c});
      b.lever({type:'throttle', on:'quad', at:[0, -.03], turn:180, deg:[56, -56], len:.13, marks:[]});
      arc(b, {on:'quad', at:[0, -.03], turn:180, deg:[56, -56], R:.092, h:.015, marks:[[0, '0'], [.25, '2'], [.5, '4'], [.75, '6'], [1, '8']]});
      b.lever({type:'reverser', on:'top', at:[.13, .02]});
      pod(b, {name:'box', at:[-1.17, 1.27, .5], face:[34, 6], size:[.2, .145, .1], r:.012, color:C.black, gloss:.3});
      b.screen({on:'box', at:[0, 0], size:[.175, .117], edge:0, draw:atp, hz:8});
      b.block({at:[-.07, .98, .36], face:[0, 90], size:[.12, .1, .2], r:.02, color:0x6f9f99});
      fan(b, {at:[-.07, 1.29, .38], face:[-26, 0], r:.1});
    },
  };

  // E400：環抱台。中間一顆大速度表配 ATP 螢幕，兩翼放氣壓與電流；左手兩支前後扳的軔機把手，右手方頭電門
  const e400 = {
    ...e42, sketch:true,
    colors:{wall:0xa9b9b1, ceil:0xd9ddd8, floor:0x2c2f30, desk:0x45524f, panel:0x1b1f20, brow:C.rubber, shelf:0x2a3130},
    side:{panes:[{pts:[[.24, 1.06], [.6, 1.06], [.6, 1.66], [.44, 1.66]], r:.05}, [.74, 1.42, 1.0, 1.7, .02]], rim:{color:0x2a2e2f}},
    desk:{w:.42, wings:{L:[34, .42], R:[34, .5]}, bend:.04, panel:[.22, 66], top:[.22, 3]},
    screens:[{on:'panel', at:[.098, 0], size:[.2, .138], draw:atp, hz:8, d:.01}],
    lamps:[
      {on:'panelL', at:[.102, .084], step:[.05, 0], square:[.043, .022], items:[['主斷', C.green, 'on'], ['車門', C.green, 'closed'], ['牽引', C.white, 'power']]},
      {on:'panelR', at:[-.226, .089], step:[.05, 0], square:[.043, .021], items:[['緊急', C.red, 'emergency'], ['軔機', C.amber, 'brake']]}, {on:'panelR', at:[-.226, .062], step:[.05, 0], square:[.043, .021], items:[['警示', C.amber, 'warn'], ['確認', C.white, 'ack']]},
    ],
    keys:[{on:'top', at:[-.05, .05], step:[.045, 0], kind:'square', r:.0125, items:[['確認', C.yellow], ['升弓', C.green], ['降弓', C.light], ['供電', C.light]]}],
    build(b) {
      const look = dials(true, C.steel);
      meters(b, look, 'panel', [['speed', -.105, 0, .088]]);
      meters(b, look, 'panelL', [['duplex', .199, -.016, .046], ['cylinder', .096, -.016, .044]]);
      meters(b, look, 'panelR', [['amps', -.22, -.016, .047], ['supply', -.115, -.016, .045]]);
      b.lever({type:'brake', on:'top', at:[-.215, 0], wide:.075, marks:[[0, '緩解'], [1, '全制'], [1.2, '非常']]});
      b.lever({...SOLO, on:'top', at:[-.132, -.03]});
      b.lever({type:'power', grip:'block', on:'top', at:[.236, 0], deg:[-32, 4], wide:.075});
      b.lever({type:'reverser', on:'topR', at:[-.17, .02]});
    },
  };

  // ── E500：東芝。整片曲面前窗、淺灰內裝與灰色金屬台，三片螢幕；窗邊深灰鑄件上斜出一支紅色圓柱握把的軔機 ──
  const e500 = {
    sketch:true, vmax:130, floor:1.6, eye:[-.68, 1.38, 1.5], wiper:'emu800',
    colors:{wall:0xd2d6d7, front:0xb9c0c2, ceil:0xc3c9cb, floor:0x5c6264, desk:0x8f999d, panel:0x343a3d, brow:0x4a5154, shelf:0x7d878b, kick:0x6f797d},
    shell:{w:2.8, h:2.2, depth:2.3, corner:.24},
    front:{sill:1, tilt:12, bow:.3, panes:[{pts:[[-1.02, 1.02, .16], [1.02, 1.02, .16], [1.22, 1.24], [1.25, 1.62], [1.04, 1.88], [-1.04, 1.88], [-1.25, 1.62], [-1.22, 1.24]], r:.07}], rim:{w:.05, h:.016}},
    side:{panes:[[.62, 1.52, 1.02, 1.74, .03]], rim:{w:.05, h:.016}},
    desk:{x:-.68, w:.82, wings:{L:[24, .24], R:[34, .42]}, bend:.12, panel:[.235, 62], top:[.24, 3], brow:[.06, .03], gloss:.5},
    screens:[
      {on:'panel', at:[-.23, -.022], size:[.195, .134], draw:atp, max:130, hz:8, d:.01}, {on:'panel', at:[0, -.02], size:[.215, .152], draw:'speed', max:130, major:20, hz:10, d:.01},
      {on:'panel', at:[.23, -.022], size:[.195, .134], hz:4, d:.01, draw:bars('機車狀態', ({forces:{traction, electric}, pressure, safety}) => [['電車線', safety.lamps.neutral ? 0 : 25, 30, 'kV', '#7fd4ff'], ['牽引力', Math.max(0, traction), 280, 'kN', '#5fb6ff'], ['電軔力', Math.max(0, electric), 280, 'kN', '#62e39a'], ['軔缸', pressure.cylinder, 500, 'kPa', '#ffb547'], ['總風', pressure.main, 1000, 'kPa', '#cdd6da']])},
    ],
    lamps:[
      {on:'panel', at:[-.29, .083], step:[.052, 0], square:[.044, .022], items:[['車門', C.green, 'closed'], ['定速', C.blue, 'hold'], ['牽引', C.white, 'power']]},
      {on:'panel', at:[.186, .083], step:[.052, 0], square:[.044, .022], items:[['電軔', C.amber, 'electric'], ['警示', C.amber, 'warn'], ['緊急', C.red, 'emergency']]},
    ],
    keys:[
      switches([-.1, -.02]),
      {on:'panelR', at:[-.2, -.04], step:[.05, 0], kind:'rotary', r:.011, items:[['暖氣'], ['除霧'], ['音量'], ['列車'], ['模式']]},
      {on:'panelR', at:[-.2, .05], step:[.05, 0], kind:'square', r:.011, items:[['確認', C.yellow], ['升弓', C.green], ['降弓', C.light], ['主斷', C.red], ['復歸', C.blue]]},
    ],
    seats:[{at:[-.68, 2.05], color:0x3a3f42}, {at:[.75, 1.8], color:0x3a3f42}],
    rounds:[{at:[-.02, 1.79, .42], face:[0, -90], prof:[[.045, 0], [.045, .02], [.036, .045], [.018, .06], [0, .064]], color:C.white, gloss:.6}],
    blocks:[{at:[-.02, 1.86, .37], size:[.13, .12, .12], r:.012, color:0xb9c0c2}],   // 吊在窗上緣的攝影機
    prints:[{on:'front', at:[.86, 1.74], lift:-.014, size:[.3, .1], draw(c, w, h) { c.translate(w, 0); c.scale(-1, 1); mark(c, 'E500', w/2, h/2, h*.9, {color:'#eef1f1'}); }}],   // 印在玻璃外側，從裡面看是反的
    build(b) {
      for (const k of ['left', 'right']) b.block({on:k, at:[1.06, 1.38], size:[.045, .74, .014], lift:-.012, r:.002, color:C.rubber, gloss:.2});
      pod(b, {name:'air', at:[-1.18, 1.265, .66], face:[24, 8], size:[.13, .15, .07], r:.02, color:C.black, gloss:.3});
      meters(b, dials(true, C.steel), 'air', [['duplex', 0, .016, .05]]);
      // 軔機鑄件與紅色握把
      pod(b, {name:'cast', at:[-1.13, 1.0, .84], face:[14, 66], size:[.13, .25, .16], r:.03, color:0x3b4144, gloss:.3});
      b.lever({type:'brake', on:'cast', at:[0, .02], wide:.085, len:.12, plate:[.07, .17], marks:[[0, '緩解'], [1, '常用'], [1.2, '緊急']]});
      b.lever({...SOLO, on:'top', at:[-.3, .02]});
      b.lever({type:'power', grip:'block', on:'top', at:[.388, 0], deg:[-32, 2], wide:.085});
      b.lever({type:'reverser', on:'top', at:[.24, .02]});
      // 助理側的平台：紅色緊急鈕在小盒上，黑色梨形頭短桿與黃色按鈕
      b.block({name:'side', at:[.75, .1, .66], face:[0, 90], size:[1.04, .72, .9], step:.3, r:.012, color:0x98a2a6, gloss:.5});
      b.block({name:'stop', on:'side', at:[-.36, .17], size:[.2, .13, .075], r:.006, color:0x7a8488, gloss:.4});
      b.key({on:'stop', kind:'mushroom', r:.016});
      b.lever({on:'side', at:[.2, -.2], grip:'ball', bind:'horn', deg:[0, 18], len:.07, plate:[.07, .07], marks:[]});
      b.round({on:'side', at:[.32, -.2], prof:[[.018, 0], [.018, .014], [.036, .02], [.034, .03], [0, .034]], color:C.yellow});
      // 右後方的黑色機架：灰液晶、一排燈、黃色無線電
      b.block({name:'rack', at:[1.36, 1.24, 1.3], face:[-90, 0], size:[.44, .46, .1], r:.006, color:C.black});
      b.print({on:'rack', size:[.4, .42], draw(c, w, h) { box(c, 20, 16, w - 40, 62, '#39413f', 3); ['#d23b2f', '#d6a11d', '#2f9a57', '#d23b2f', '#2f9a57', '#d6a11d'].forEach((k, j) => box(c, 40 + j*56, 104, 14, 14, k, 7)); box(c, 60, 150, w - 120, 150, '#d1ad2c', 8); box(c, 84, 176, 120, 60, '#22302c', 4); box(c, 60, 330, w - 120, 60, '#3a4043', 4); }});
      b.phone({on:'right', at:[.5, 1.5], color:C.black});
    },
  };

  // ── 阿里山林鐵：窄車身、青綠色高櫃、成列方燈、獨立的黑面速度錶。各代的窗、燈列與把手不同 ──
  const GREEN = 0x388575, DEEP = 0x225952, TILE = [0xb4453a, 0xcc7530, 0xe2d7a7, 0x2f8564, 0x4a9292, 0xc45638];
  const geared = n => s => s.engine?.gear === n, over = s => kmh(s) > s.limit.now + 1;
  // 高櫃前的台面淺：把手長一點才露得出來，擺幅小一點才不會插進錶板
  const TALL = {power:{len:.18, plate:[.06, .17], deg:[-28, 2], marks:[[1, '全開'], [0, '怠速']]}, brake:{len:.18, plate:[.06, .17], deg:[8, -20, -28]}};
  // 紅色短罩：前窗外看得到的那一截
  const hood = color => ({at:[0, .3, -.6], face:[0, 90], size:[1.96, 1.12, .56], r:.05, bevel:.02, color, gloss:.05});
  const forest = ({colors, front, keys = [], hull = 0x6a1512, ...o}) => ({
    sketch:true, vmax:40, floor:1.15, eye:[-.5, 1.34, 1.12], wiper:'c381',
    colors:{wall:0xbcc5a4, ceil:0xdcdecb, floor:0x3a3f3c, desk:0x2f7264, panel:GREEN, brow:0x2b6b5e, kick:DEEP, shelf:DEEP, ...colors},
    shell:{w:2.24, h:2.1, depth:1.95, corner:.36}, front:{sill:.99, tilt:5, bow:.06, ...front},
    desk:{x:-.42, w:1.36, y:.855, top:[.16, 3], panel:[.29, 66], brow:[.02, .022]},
    blocks:[hood(hull), {at:[.72, .1, .5], face:[0, 90], size:[.66, .6, .78], step:.4, r:.02, color:DEEP}],
    keys:[switches([-.32, -.02], .042), ...keys], seats:[{at:[-.5, 1.7]}], rounds:[bottle(.98, 1.1)],
    ...o,
  });
  // 速度錶裝在自己的黑殼裡，橘色指針
  function clock(b, at, r, max = 40) {
    b.block({name:'clock', on:'panel', at, size:[2*r + .046, 2*r + .046, .014], r:.012, color:0x23292b, gloss:.3});
    b.screws({on:'clock', at:[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x*(r + .01), y*(r + .01)])});
    b.gauge({on:'clock', r, dark:true, rim:C.black, max, major:10, minor:5, hands:[['speed', '#ff6533']]});
  }
  // 類比紀錄器：圓紙盤，筆尖跟著車速
  function chart(b, o) {
    pod(b, {name:'log', size:[.18, .195, .1], r:.012, color:0x4a5553, gloss:.3, ...o});
    b.print({on:'log', at:[0, .006], size:[.16, .16], r:.08, glow:.3, draw(c, w) {
      const q = w/2, at = (r, a) => [q + r*Math.cos(a), q + r*Math.sin(a)];
      c.fillStyle = '#ebe5cf'; c.fillRect(0, 0, w, w); c.strokeStyle = '#b98f6a'; c.lineWidth = .35;
      for (let r = 26; r < 74; r += 7) { c.beginPath(); c.arc(q, q, r, 0, 7); c.stroke(); }
      for (let j = 0; j < 24; j++) { const a = j*Math.PI/12; line(c, ...at(26, a), ...at(68, a + .16), .35, '#b98f6a'); if (j%3 === 0) mark(c, j, ...at(74, a + .18), 6.5, {color:'#7a5b3f'}); }
      c.beginPath(); for (let j = 0; j < 260; j++) c.lineTo(...at(28 + 24*clamp(1.5*Math.sin(j*.19) + .5) + 5*Math.sin(j*.047), -3.4 + j*.013)); c.strokeStyle = '#2b3f8f'; c.lineWidth = .7; c.stroke();
      c.beginPath(); c.arc(q, q, 9, 0, 7); c.fillStyle = '#7d8488'; c.fill();
    }});
    const hub = b.place({on:'log', at:[.076, .062], lift:.004}), part = b.part(hub, 'z', s => 208 + 24*clamp(kmh(s)/40), 4);
    b.put(slab(b.T, outline([[0, -.002], [.082, -.001], [.082, .001], [0, .002]], 0), .001, 0), hub, 0x9b2d24, {part});
  }

  // DL25（第三代）：前窗方正、黑膠條；十二格方燈，左邊大的米白轉速表，右手兩支橫握把手：黑的油門、紅的軔機
  const dl25 = forest({
    front:{bow:.14, panes:twin([[-1, 1.01], [-.09, 1.01], [-.09, 1.68], [-1, 1.6]], .07)},
    side:{panes:[[.36, .7, 1.0, 1.62, .07], [.86, 1.7, 1.0, 1.6, .02]]},
    lamps:[{on:'panel', at:[-.585, .118], step:[.084, 0], square:[.062, .029], items:[['主風', TILE[0], 'air'], ['軔機', TILE[1], 'brake'], ['油門', TILE[2], 'power'], ['前進', TILE[3], 'forward'], ['後退', TILE[4], 'reverse'], ['超速', TILE[5], over], ['緊急', TILE[0], 'emergency'], ['撒砂', TILE[1], 'sand'], ['電源', TILE[2], 'on'], ['變速', TILE[3], geared(1)], ['直結', TILE[4], geared(2)], ['開門', TILE[5], 'open']]}],
    build(b) {
      meters(b, dials(false, C.chrome), 'panel', [['rpm', -.53, -.012, .072], ['cylinder', .064, -.012, .055]]);
      meters(b, dials(true, C.chrome), 'panel', [['duplex', -.34, -.012, .064]]);
      clock(b, [-.132, -.016], .08);
      b.lever({type:'power', on:'top', at:[.158, 0], ...TALL.power, wide:.08});
      b.lever({...SOLO, on:'top', at:[.214, -.02], len:.12});
      b.lever({type:'brake', on:'top', at:[.27, 0], ...TALL.brake, wide:.08});
      b.lever({type:'reverser', on:'top', at:[.06, .02]});
    },
  });

  // DL38（第六代試作）：斜頂窗、米白金屬框；一排圓燈，左手平轉油門、右手軔機座，左窗邊掛圓紙盤的類比紀錄器
  const slanted = {panes:twin([[-.98, 1.01], [-.1, 1.01], [-.1, 1.7], [-.94, 1.57]], .05), rim:{w:.028, color:0xcfcab4, gloss:.4}}, sashes = {panes:[[.4, .74, 1.0, 1.6, .06], [.9, 1.74, 1.0, 1.6, .02]], rim:{color:0xb9bdb8, gloss:.7}};
  const dl38 = forest({
    hull:0x7a2410, front:slanted, side:sashes,
    lamps:[{on:'panel', at:[-.4, .118], step:[.06, 0], r:.012, h:.0135, items:[['前進', C.green, 'forward'], ['變速', C.green, geared(1)], ['直結', C.green, geared(2)], ['油門', C.white, 'power'], ['軔機', C.amber, 'brake'], ['超速', C.red, over], ['氣壓', C.red, 'air'], ['緊急', C.red, 'emergency']]}],
    build(b) {
      meters(b, dials(true, C.steel), 'panel', [['rpm', -.3, -.024, .056], ['duplex', .085, .062, .04], ['cylinder', .085, -.058, .04]]);
      clock(b, [-.115, -.022], .078);
      pod(b, {name:'quad', at:[-.885, .985, .54], face:[8, 62], size:[.21, .2, .2], r:.03, color:0x2f7264});
      b.lever({type:'throttle', on:'quad', at:[0, -.03], turn:180, deg:[42, -60], len:.12, marks:[]});
      arc(b, {on:'quad', at:[0, -.03], turn:180, deg:[42, -60], R:.088, h:.014, marks:[[0, '怠'], [.25, '2'], [.5, '4'], [.75, '6'], [1, '8']]});
      valves(b, {at:[-.17, .985, .55], face:[-6, 62], turn:-68, color:0x26302e});
      b.lever({type:'reverser', on:'top', at:[.02, .02]});
      chart(b, {at:[-1.0, 1.26, .27], face:[26, 6]});
    },
  });

  // DL39（第六代）：同樣的窗，多了客車供電的發電機；左手軔機座、右手鼓形油門，紀錄器換到窗柱
  const dl39 = forest({
    front:slanted, side:sashes,
    lamps:[{on:'panel', at:[-.4, .118], step:[.072, 0], square:[.056, .029], items:[['主風', TILE[0], 'air'], ['軔機', TILE[1], 'brake'], ['油門', TILE[2], 'power'], ['前進', TILE[3], 'forward'], ['變速', TILE[4], geared(1)], ['直結', TILE[4], geared(2)], ['超速', TILE[5], over], ['緊急', TILE[0], 'emergency'], ['發電', TILE[3], 'on']]}],
    build(b) {
      meters(b, dials(false, C.steel), 'panel', [['duplex', -.275, .044, .037], ['cylinder', -.275, -.066, .037], ['supply', .08, -.02, .056]]);
      clock(b, [-.115, -.022], .078);
      valves(b, {at:[-.96, .985, .5], face:[10, 62], turn:62, color:0x26302e});
      drum(b, {at:[-.17, .965, .46], color:0x2f7264, grip:'bar', wide:.1, len:.08});
      b.lever({type:'reverser', on:'top', at:[.06, .02]});
      chart(b, {at:[-.05, 1.26, .27], face:[-24, 6]});
    },
  });

  // DL45（第七代）：大圓角窗配灰膠條；引擎狀態螢幕、數位車速、照光按鈕，兩支方頭把手分在兩邊，窗柱上一台電扇
  const dl45 = forest({
    vmax:50, hull:0x6b1418,
    front:{panes:twin([[-1, 1.01], [-.13, 1.01], [-.13, 1.72], [-.96, 1.62, .2]], .12), rim:{w:.036, color:0x70777a}},
    side:{panes:[[.4, .74, 1.0, 1.6, .08], [.9, 1.74, 1.0, 1.6, .02]], rim:{color:0xcfcab4, gloss:.4}},
    screens:[
      {on:'panel', at:[-.33, -.016], size:[.2, .145], d:.01, hz:4, draw:bars('引擎狀態', s => [['轉速', 600 + 1300*(s.engine?.rpm ?? s.input.power), 2000, 'rpm', '#7fd4ff'], ['總風', s.pressure.main, 1000, 'kPa', '#cdd6da'], ['軔管', s.pressure.pipe, 600, 'kPa', '#62e39a'], ['軔缸', s.pressure.cylinder, 500, 'kPa', '#ffb547']])},
      {on:'panel', at:[.065, .052], size:[.1, .046], edge:.008, d:.006, draw:'digits', hz:8},
    ],
    lamps:[{on:'panel', at:[-.4, .118], step:[.07, 0], square:[.054, .028], items:[['前進', TILE[3], 'forward'], ['變速', TILE[4], geared(1)], ['直結', TILE[4], geared(2)], ['軔機', TILE[1], 'brake'], ['超速', TILE[5], over], ['緊急', TILE[0], 'emergency']]}],
    keys:[{on:'panel', at:[.06, .124], step:[.05, 0], kind:'square', r:.012, h:.0105, below:.026, items:[['起動', C.green], ['停機', C.red], ['連控', C.white], ['撒砂', C.yellow]]}],
    build(b) {
      meters(b, dials(true, C.black), 'panel', [['duplex', .065, -.04, .046], ['cylinder', .176, .002, .046]]);
      clock(b, [-.115, -.022], .078, 50);
      b.lever({type:'power', grip:'block', on:'top', at:[-.488, 0], ...TALL.power, wide:.075});
      b.lever({...SOLO, on:'top', at:[.196, -.02], len:.12});
      b.lever({type:'brake', grip:'block', on:'top', at:[.262, 0], ...TALL.brake, wide:.075});
      b.lever({type:'reverser', on:'top', at:[.1, .02]});
      fan(b, {at:[-.03, 1.58, .2], face:[-24, -10], r:.085});
    },
  });

  window.DriveCab.add({e100, e200, e300, e400, e500, dl25, dl38, dl39, dl45});
})();
