// 柴油車五型與推拉自強的動力車。
// 外形、顏色與配置照公開照片的版型擺，尺寸與刻度都是遊戲設定，不是量過的實車數據。
(() => {
  'use strict';
  const {C, VALUE, mark, line, box, turned, slab, outline, ball, shape, vert, quad, mix, clamp} = window.DriveCabParts;
  const RAD = Math.PI/180, INK = '#17191b', TAPE = 0xdedbd0, TINT = {b:C.blue, a:C.amber, y:C.yellow, g:C.green, r:C.red};
  const gear = n => s => (s.engine?.gear ?? 0) === n, rpm = s => 6 + 15*VALUE.rpm(s), heat = s => 72 + 14*(s.engine?.load ?? 0);

  // ── 共用零件 ──
  // 平轉的把手：臂從軸心往司機伸，角度正的往右，deg 是 [不作用, 全開, 緊急]。
  // tip：ball 臂端立一顆球、grip 順著臂的握柄、沒寫就是光臂。沒有 bind 的只跟著 read 轉，手拉不動
  function crank(b, {on, at, face = [0, 90], turn = 0, deg, bind, read = s => b.value(bind, s), marks = [], len, wide = .018, r = .028, h = .028, color = C.brass, base = C.steel, tip, grip = C.black, wrap}) {
    const {T} = b, m = b.place({on, at, face, turn}), angle = p => p > 1 ? deg[2] : mix(deg[0], deg[1], p), R = r + .022;
    b.put(turned([[R, 0], [R, .005], [r + .002, .006], [r, h], [0, h]], 18), m, base, {gloss:.6});
    b.print({on, at, face, turn, lift:.0062, size:[2*R, 2*R], r:R, gloss:.3, draw(c, w) {
      c.translate(w/2, w/2); c.fillStyle = '#c3c7c4'; c.fillRect(-w, -w, 2*w, 2*w);
      for (const [p, s] of marks) {
        const a = (90 - angle(p))*RAD, x = Math.cos(a), y = Math.sin(a), q = r*1000, color = p > 1 ? '#b3261e' : INK;
        line(c, x*(q + 3), y*(q + 3), x*(q + 7), y*(q + 7), 1.4, color);
        c.save(); c.translate(x*(q + 14), y*(q + 14)); c.rotate(turn*RAD); mark(c, s, 0, 0, s.length > 1 ? 8 : 12, {color}); c.restore();
      }
    }});
    const hub = m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, h)), part = b.part(hub, 'z', s => angle(read(s)));
    if (bind) b.grab(part, m, {type:bind, bind, kind:'turn', grip:tip === 'ball' ? 'ball' : 'arm', color:tip ? grip : color, deg, brake:bind === 'reverser' ? deg.map(x => -x) : deg, marks, angle, r:tip === 'ball' ? .02 : .016,
      ends:[[[0, -len*.45, h + .012], [0, tip === 'grip' ? -len - .085 : -len, h + (tip === 'ball' ? .034 : .014)]]], spots:marks.map(([p]) => { const a = (90 - angle(p))*RAD; return [p, [(r + .014)*Math.cos(a), (r + .014)*Math.sin(a), .006]]; })});
    const add = (s, y, z, color, gloss, tilt = 0) => b.put(s, hub.clone().multiply(new T.Matrix4().makeRotationX(tilt).setPosition(0, y, z)), color, {gloss, part});
    add(turned([[r - .003, 0], [r - .003, .022], [r - .009, .028], [0, .028]], 16), 0, 0, color, .6);
    add(slab(T, outline([[-r*.7, .004], [-wide/2, -len], [wide/2, -len], [r*.7, .004]], .008, 2), .018, .004), 0, .005, color, .6);
    if (tip === 'ball') add(turned([[.007, 0], [.008, .018], ...ball(.02, 7).slice(1).map(([q, z]) => [q, z + .016])], 14), -len + .012, .021, grip, .55);
    if (tip === 'grip') {
      add(turned([[.009, 0], [.012, .01], [.0145, .03], [.016, .07], [.0135, .088], [.007, .096], [0, .098]], 12), -len + .008, .014, grip, .4, Math.PI/2);
      if (wrap) add(turned([[.0135, .008], [.0162, .012], [.0168, .042], [.0155, .046]], 12), -len + .008, .014, wrap, .1, Math.PI/2);
    }
  }
  // 司軔閥：漆色的方箱上立著閥體，上半截是深色罩
  function brakeStand(b, {at:[x, y, z] = [-1.03, .945, .42], size:[w, d] = [.17, .2], color, shade = 0x23282a, head = C.brass, body = C.iron, grip = C.black, wrap}) {
    b.block({at:[x, .06, z], face:[0, 90], size:[w - .02, d - .02, y - .38], r:.012, step:9, color});
    b.block({at:[x, y - .32, z], face:[0, 90], size:[w - .02, d - .02, .3], r:.012, step:9, color:shade, gloss:.6});
    b.block({at:[x, y - .022, z], face:[0, 90], size:[w, d, .022], r:.018, step:9, color, gloss:.3});
    b.round({at:[x, y, z], face:[0, 90], seg:18, color:body, gloss:.6, prof:[[.03, 0], [.028, .03], [.042, .034], [.042, .045], [0, .045]]});
    crank(b, {at:[x, y + .044, z], turn:-36, deg:[-42, 38, 64], bind:'brake', marks:[[0, '緩'], [.5, '常'], [1, '全'], [1.2, '急']], len:.082, color:head, base:C.chrome, tip:'grip', grip, wrap});
  }
  // 主控制器：圓角櫃，由左到右是逆轉把手、油門、變速把手
  function controller(b, {at:[x, y, z] = [-.555, .955, .44], size:[w, d] = [.35, .2], color, grip = C.black, brass = C.brass, knob}) {
    b.block({at:[x, .06, z], face:[0, 90], size:[w - .016, d - .016, y - .08], r:.085, step:9, color, gloss:.3});
    b.block({at:[x, y - .022, z], face:[0, 90], size:[w, d, .022], r:.09, step:9, color, gloss:.4});
    crank(b, {at:[x - .112, y, z], turn:-20, deg:[0, 34], bind:'reverser', marks:[[1, '前'], [0, '中'], [-1, '後']], len:.08, r:.022, color:brass});
    crank(b, {at:[x, y, z - .02], turn:-4, deg:[-54, 46], bind:'power', marks:[[0, '停'], [.2, '1'], [.4, '2'], [.6, '3'], [.8, '4'], [1, '5']], len:.125, wide:.026, r:.032, h:.032, color:brass, tip:'ball', grip});
    crank(b, {at:[x + .112, y, z], turn:12, deg:[-40, 40], read:s => (s.engine?.gear ?? 0)/2, marks:[[0, '中'], [.5, '變'], [1, '直']], len:knob ? .05 : .08, r:.024, color:knob ? C.chrome : brass, wide:.014});
  }
  // ATP 的畫面：圓盤中央是速度，灰環到允許速度為止；右邊軟鍵、下面狀態列
  function mmi(c, s, w, h) {
    const u = h/12, x = w*.45, y = h*.46, R = h*.41, kmh = Math.abs(s.v)*3.6, {allowKmh, targetKmh, targetDist, penalty, warn, lamps} = s.safety;
    const allow = allowKmh ?? s.limit.now, goal = targetKmh ?? s.limit.next?.kmh, dist = targetDist ?? s.limit.next?.dist, at = v => (140 + 260*clamp(v/130))*RAD;
    const arc = (a, e, color) => { c.beginPath(); c.arc(x, y, R*.92, at(a), at(e)); c.lineWidth = R*.15; c.strokeStyle = color; c.stroke(); };
    arc(0, 130, '#2a333b'); arc(0, allow, kmh > allow + 1 ? '#ff4b3e' : '#a9b4bb');
    for (let v = 0; v <= 130; v += 10) { const a = at(v), big = v%20 === 0, r = R*(big ? .72 : .77), X = Math.cos(a), Y = Math.sin(a); line(c, x + r*X, y + r*Y, x + R*.83*X, y + R*.83*Y, R*.022, '#dfe6e9'); if (big && v) mark(c, v, x + R*.58*X, y + R*.58*Y, R*.13, {color:'#dfe6e9'}); }
    const a = at(kmh); line(c, x, y, x + R*.84*Math.cos(a), y + R*.84*Math.sin(a), R*.05, '#fff');
    c.beginPath(); c.arc(x, y, R*.36, 0, 7); c.fillStyle = '#eef2f3'; c.fill(); mark(c, Math.round(kmh), x, y + R*.02, R*.4, {color:'#0c0f12', weight:700});
    if (dist != null) { const k = clamp(Math.log10(1 + dist/50)/1.62), H = h - u*4.4; box(c, u*.7, u*1.5, u*.9, H, '#20292f', .4); box(c, u*.7, u*1.5 + H*(1 - k), u*.9, H*k, '#6fc3ff', .4); mark(c, Math.round(dist), u*.5, u*.8, u, {align:'left', color:'#cfe9ff'}); }
    const ask = lamps.ack || lamps.vigilance, W = w - x - R - u*1.4;
    [[goal != null ? '目標 ' + goal : '目標 —', '#3d4a86'], [s.notch.label || '—', '#3d4a86'], ['確認', ask ? '#ffcf3a' : '#5a4a78'], ['復歸', lamps.release ? '#62e39a' : '#5a4a78']].forEach(([text, back], j) => { box(c, w - W - u*.5, u*(.7 + j*2.3), W, u*1.9, back, 1); mark(c, text, w - W/2 - u*.5, u*(1.7 + j*2.3), u*1.05, {color:/^#(ff|62)/.test(back) ? '#111' : '#fff', max:W - 2}); });
    const text = penalty === 'emergency' ? '緊急煞車' : penalty ? '常用煞車' : warn ? '注意速度' : s.input.emergency ? '緊急緊軔' : s.safety.mode === 'isolated' ? '保安隔離' : 'ATP 監督中';
    box(c, 0, h - u*1.7, w, u*1.7, penalty || s.input.emergency ? '#a3261c' : warn ? '#b87a10' : '#1d4f86', 0); mark(c, text, u*.7, h - u*.8, u*1.15, {align:'left', color:'#fff'}); mark(c, s.leg.to ? '往 ' + s.leg.to : '', w - u*.7, h - u*.8, u*1.05, {align:'right', color:'#dcecff', max:w*.5});
  }
  // ATP 螢幕箱，兩側可以有提把
  function atp(b, {at:[u, v] = [.075, .03], on = 'panel', size:[w, h] = [.19, .14], edge = .017, d = .014, color = C.black, bars}) {
    b.block({name:'atp', on, at:[u, v], size:[w + 2*edge, h + 2*edge, d], r:.008, color, gloss:.35});
    b.screen({on:'atp', size:[w, h], edge:0, draw:mmi, hz:8});
    if (bars) for (const k of [-1, 1]) b.pipe({on:'atp', pts:[[k*(w/2 + edge*.5), -h*.36, 0], [k*(w/2 + edge*.5), -h*.36, .02], [k*(w/2 + edge*.5), h*.36, .02], [k*(w/2 + edge*.5), h*.36, 0]], r:.0035, seg:6, bend:.01, color:C.iron, gloss:.5});
  }
  // 行調鍵盤機
  function keypad(b, o) {
    b.block({name:'pad', size:[.2, .088, .05], r:.006, color:0x3a78ad, gloss:.25, ...o});
    b.print({on:'pad', size:[.194, .082], glow:.5, draw(c) {
      const dot = (x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };
      box(c, 32, 13, 56, 33, '#22302a', 2); box(c, 35, 16, 50, 27, '#8fb39a', 1); mark(c, '待機中', 60, 30, 11, {color:'#1d2b22'});
      for (let j = 0; j < 4; j++) { dot(17, 15 + j*17, 4.6, '#e07b2a'); dot(38 + j*15, 66, 4.6, '#e07b2a'); }
      for (let j = 0; j < 16; j++) { const x = 113 + j%4*21, y = 14 + (j >> 2)*18; dot(x, y, 6.4, j === 15 ? '#c03325' : j%4 === 3 ? '#e07b2a' : '#e9e9e2'); if (j%4 < 3) mark(c, '123456789*0#'[(j >> 2)*3 + j%4], x, y + .5, 8.5, {color:INK}); }
    }});
  }
  // 停留軔機盒：綠燈亮＝已鬆軔
  function parking(b, {color, ...o}) {
    b.block({name:'park', size:[.105, .145, .034], r:.008, color, ...o});
    b.lamp({on:'park', at:[0, .046], r:.012, color:C.green, bind:s => s.doors === 'closed' || Math.abs(s.v) > .1});
    b.key({on:'park', at:[-.026, -.02], r:.011, color:C.yellow}); b.key({on:'park', at:[.026, -.02], r:.011, color:C.green});
    for (const o of tags('park', .0125, '#cfd1c8', [['停留軔機', 0, .02], ['制動', -.026, -.048], ['鬆軔', .026, -.048]])) b.label(o);
  }
  // 窗簾：直褶的布，at 是上緣中點；tie 是束帶的位置（0 上、1 下）
  function curtain(b, {at, w, h, yaw = 0, color, folds = 5, tie}) {
    const s = shape(), n = folds*6, rows = tie ? [[0, 1], [tie*.6, .82], [tie, .42], [tie + (1 - tie)*.4, .72], [1, .86]] : [[0, 1], [1, 1]];
    for (const [k, q] of rows) for (let j = 0; j <= n; j++) {
      const a = j/6*2*Math.PI, d = .014*folds*2*Math.PI/(w*q)*Math.cos(a), l = Math.hypot(d, 1);
      vert(s, (j/n - .5)*w*q, -h*k, .014*Math.sin(a), -d/l, 0, 1/l);
    }
    for (let g = 0; g < rows.length - 1; g++) for (let j = 0; j < n; j++) { const a = g*(n + 1) + j; quad(s, a + n + 1, a + n + 2, a + 1, a); }
    b.put(s, b.place({at, face:[yaw, 0]}), color, {gloss:.02});
  }
  // 時刻表夾板
  function board(b, {size:[w, h], color = C.iron, paper = '#e9e6da', ...o}) {
    b.block({name:'clip', size:[w, h, .008], r:.006, step:9, color, ...o});
    b.print({on:'clip', size:[w - .016, h - .016], glow:.3, draw(c, W, H) {
      c.fillStyle = paper; c.fillRect(0, 0, W, H); mark(c, '運轉時刻表', W/2, 9, 9, {color:INK});
      for (let y = 18; y < H - 4; y += 9) line(c, 5, y, W - 5, y, .5, '#8a8a80');
      for (const k of [.36, .6, .82]) line(c, W*k, 18, W*k, H - 6, .5, '#8a8a80');
      for (let y = 23; y < H - 8; y += 9) for (const [x, l] of [[.06, .2], [.42, .1], [.66, .1]]) box(c, W*x, y - 2, W*l*(.6 + .4*((y*37 + x*910)%17)/17), 3, '#4a4d50', .5);
    }});
  }
  // 木紋：只畫紋路，底色是牆
  function grain(b, o) {
    b.print({...o, px:360, draw(c, w, h) {
      for (let x = 3; x < w; x += 5 + 6*Math.abs(Math.sin(x*1.7))) {
        c.beginPath(); c.moveTo(x, 0);
        for (let y = 0; y <= h; y += 40) c.lineTo(x + 4*Math.sin(y*.006 + x*.8) + 2*Math.sin(y*.017 + x), y);
        c.lineWidth = 1 + 1.6*Math.abs(Math.sin(x)); c.strokeStyle = `rgba(92, 56, 20, ${.12 + .2*Math.abs(Math.sin(x*3))})`; c.stroke();
      }
    }});
  }
  // 右邊隔牆上的門
  function doorway(b, {color, trim = C.steel, glass = 0x3b4648}) {
    b.block({on:'right', at:[1.28, .98], size:[.68, 1.86, .012], r:.03, step:9, color});
    b.block({on:'right', at:[1.28, 1.45], lift:.012, size:[.4, .52, .004], r:.05, step:9, color:glass, gloss:.7});
    b.block({on:'right', at:[1.02, 1.02], lift:.012, size:[.05, .12, .01], r:.01, color:trim, gloss:.8});
    b.pipe({on:'right', pts:[[1.02, 1.04, .02], [1.02, 1.04, .05], [1.1, 1.04, .05]], r:.008, seg:6, bend:.015, color:trim});
  }
  const tags = (on, h, back, list) => list.map(([text, u, v]) => ({on, at:[u, v], text, h, back, color:INK, glow:.45}));
  const air = [['main', '#c0281e'], ['cylinder', '#15181a']], pipeOnly = [['pipe', '#15181a']];
  const dial = o => ({r:.06, rim:C.iron, unit:'kg/cm²', max:10, major:2, minor:4, ...o});
  // 小表：引擎轉速、水溫、機油壓力
  const tach = o => ({r:.029, rim:C.iron, unit:'×100', max:25, major:5, minor:5, name:'轉速', hands:[[rpm, o.dark ? '#f4f4ee' : '#15181a']], ...o});
  const water = o => ({r:.029, rim:C.iron, unit:'℃', min:40, max:120, major:40, minor:4, from:200, to:-20, name:'水溫', zones:[[100, 120, '#c0392b']], hands:[[heat, o.dark ? '#f4f4ee' : '#15181a']], ...o});
  const oil = o => dial({r:.027, max:8, minor:2, name:'油壓', hands:[[s => 290 + 250*VALUE.rpm(s), '#15181a']], ...o});
  const switches = o => ({step:[.037, 0], kind:'toggle', h:.0105, items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin'], ['撒砂', 0, 'sand']], ...o});
  const post = color => ({on:'front', at:[-.222, 1.52], size:[.15, 1.04, .006], r:.008, step:.16, color});   // 前窗右邊的飾板
  // 一排字印在燈罩上的小圓燈，tint 每盞一個色碼
  const row = (on, [u, v], step, r, tint, binds) => ({on, at:[u, v], step:[step, 0], r, items:[...tint].map((k, j) => [null, TINT[k], binds[j]])});
  const words = (on, [u, v], step, h, text) => [...text].map((x, j) => ({on, at:[u + j*step, v], text:x, h, pad:.1, lift:.0088, color:'#0a0c10', glow:0}));
  // 五型的車室一樣大：左半室，右邊是走道的隔牆
  const half = {vmax:120, floor:1.2, eye:[-.78, 1.36, 1], shell:{w:2.7, h:2.14, depth:1.9, corner:.22, right:-.12}, wiper:'dr1000'};
  const slope = {x:-.735, w:1.24, z:.42, y:.905, top:[.03, 0], panel:[.262, 55], brow:[0, 0]};

  // ── DR1000：淡粉內裝、黑面板分三塊、兩只深色圓表、灰綠窗簾 ──
  const dr1000 = {
    ...half,
    colors:{wall:0xdccfc4, ceil:0xe8e3da, floor:0x55595a, desk:0x1b1d1f, panel:0x15171a, brow:C.rubber, frame:C.rubber, kick:0x2a2d2f},
    front:{sill:1.05, tilt:0, panes:[[-1.24, -.33, 1.08, 1.97, .09]], rim:{w:.024, h:.01}},
    side:{L:{panes:[[.22, 1, 1.08, 1.86, .1]], rim:{w:.034, h:.016, color:C.light, gloss:.8}}},
    desk:{...slope, brow:[.034, .022]},
    blocks:[...[-.385, -.04, .195].map(u => ({on:'panel', at:[u, 0], size:[.003, .25, .001], r:0, color:0x050606})),
      {name:'radio', on:'panel', at:[.32, .098], size:[.215, .028, .008], r:.003, color:0xb9bcb6}],
    rails:[{on:'front', pts:[[-1.29, 1.42, .05], [-1.29, 1.9, .05]], r:.011}],
    phones:[{on:'left', at:[.78, .95]}],
    seats:[{at:[-.78, 1.42], color:0x35506b}],
    gauges:[
      {on:'panel', at:[-.295, .024], r:.064, dark:true, major:20, minor:4},
      dial({on:'panel', at:[-.13, .024], r:.064, dark:true, rim:C.chrome, hands:[['main', '#ff5a45'], ['cylinder', '#f4f4ee']]}),
      tach({on:'panel', at:[.255, .036], dark:true}), water({on:'panel', at:[.332, .036], dark:true}),
    ],
    lamps:[
      {on:'panel', at:[-.565, .092], step:[.046, 0], r:.011, h:.0115, items:[['機壓', C.blue, 'on'], ['前進', C.blue, 'forward'], ['後退', C.amber, 'reverse'], ['液變', C.blue, gear(1)]]},
      {on:'panel', at:[-.565, .042], step:[.046, 0], r:.011, h:.0115, items:[['中立', C.green, gear(0)], ['直結', C.blue, gear(2)], ['水溫', C.blue, 'on'], ['車門', C.green, 'closed']]},
      {on:'panel', at:[.405, .044], r:.012, h:.0115, color:C.red, bind:'ack', text:'警醒'},
    ],
    keys:[
      switches({on:'panel', at:[-.572, -.022]}),
      {on:'radio', at:[-.085, 0], kind:'square', r:.007, color:C.red}, {on:'radio', at:[-.045, 0], step:[.032, 0], kind:'rotary', r:.0085, items:[[null], [null]]}, {on:'radio', at:[.03, 0], step:[.026, 0], kind:'square', r:.006, items:[[null], [null], [null]]},
    ],
    labels:tags('panel', .012, '#d8d5c8', [['速度', -.295, .112], ['空氣壓力', -.13, .112]]),
    screws:[{on:'panel', at:[[-.6, .112], [-.4, .112], [-.37, -.11], [-.055, -.11], [-.37, .112], [-.055, .112], [.21, -.11], [.42, -.03]]}],
    build(b) {
      atp(b, {at:[.077, .036]});
      brakeStand(b, {color:0x87939a, grip:0x4a2c1c, wrap:TAPE});
      controller(b, {color:0x87939a, knob:true});
      keypad(b, {at:[-1.27, 1.47, .09], face:[36, 0]});
      parking(b, {on:'left', at:[.12, 1.24], color:0xc9bbb0});
      curtain(b, {at:[-.235, 1.96, .09], w:.17, h:.86, yaw:-12, color:0x7f8f89});
      doorway(b, {color:0xd2c5ba});
    },
  };

  // ── DR2700：全室薄荷綠，窗柱掛速度表，右邊是後裝的 ATP 箱 ──
  const mint = 0x74c29c;
  const dr2700 = {
    ...half,
    colors:{wall:mint, ceil:0xa9d3bd, floor:0x3a4440, desk:mint, panel:mint, shelf:mint, frame:0xaeb5ad, kick:0x4b8f70},
    front:{sill:1.05, tilt:0, panes:[[-1.2, -.35, 1.07, 1.93, .14]], rim:{w:.024, h:.014, gloss:.5}},
    side:{L:{panes:[[.09, .2, 1.1, 1.84, .015], [.3, 1.1, 1.07, 1.86, .02]], rim:{w:.024, h:.016, color:C.light, gloss:.7}}},
    desk:slope,
    plates:[{name:'dash', on:'panel', points:[[-.58, -.125], [-.045, -.125], [-.045, .118], [-.58, .118]], r:.012, color:0x17191b}],
    blocks:[
      {on:'left', at:[.7, 1.46], size:[.8, .045, .018], r:.004, step:9, color:C.light, gloss:.7},
      {name:'speedbox', at:[-1.22, 1.38, .06], face:[14, 0], size:[.165, .27, .05], r:.012, color:0x5fa884},
      {name:'steelbox', at:[-.8, 1.085, .15], size:[.075, .062, .06], r:.006, color:C.light, gloss:.8},
      {at:[-.4, 1.05, .1], face:[0, 90], size:[.13, .07, .075], r:.01, color:0x6f8579, gloss:.4},
      post(mint), {name:'fuse', on:'panel', at:[.35, .06], size:[.2, .062, .012], r:.005, color:0x17191b},
      {at:[-.185, .06, .62], face:[0, 90], size:[.12, .7, .86], r:.012, step:9, color:0x62ab88}, {at:[-.185, .92, .62], face:[0, 90], size:[.13, .72, .014], r:.012, step:9, color:C.steel, gloss:.7},
    ],
    pipes:[
      {pts:[[-1.27, 1.9, .06], [-1.27, 1.52, .07]], r:.012, color:C.rubber, gloss:.3}, {pts:[[-1.24, 1.25, .08], [-1.28, 1.14, .1], [-1.3, .92, .16]], r:.012, bend:.06, color:C.rubber, gloss:.3},
      {pts:[[-1.12, 1.06, .05], [-1.12, 1.1, .05], [-.95, 1.1, .05], [-.95, 1.04, .05]], r:.008, bend:.02},
      {pts:[[-.34, 1.1, .1], [-.22, 1.12, .08], [-.18, 1.04, .06]], r:.007, bend:.04, color:C.copper},
    ],
    phones:[{on:'right', at:[.2, 1.4]}],
    seats:[{at:[-.78, 1.42], color:0x5d6264}],
    gauges:[
      {on:'speedbox', at:[0, .04], r:.062, major:20, minor:4, rim:C.iron},
      dial({on:'dash', at:[-.302, .036], hands:air, name:'總風 軔缸'}), dial({on:'dash', at:[-.128, .012], hands:pipeOnly, name:'軔　管'}),
      tach({on:'dash', at:[-.445, .064]}), water({on:'dash', at:[-.525, .064]}),
    ],
    keys:[
      switches({on:'dash', at:[-.555, -.014]}), {on:'dash', at:[-.215, .09], r:.0105, color:C.green, text:'電鈴', h:.0105}, {on:'steelbox', r:.012, kind:'mushroom'},
      {on:'fuse', at:[-.075, .008], step:[.03, 0], kind:'toggle', r:.0085, items:[[null], [null], [null], [null], [null], [null]]},
    ],
    labels:[...tags('speedbox', .015, '#c9c8bc', [['限速 100', 0, -.06]]), ...tags('fuse', .0095, '#dedcd0', ['控制', '尾燈', '標誌', '風扇', '暖氣', '備用'].map((x, j) => [x, j*.03 - .075, -.017]))],
    build(b) {
      // ATP 箱比面板高出一截，上緣貼黃條、一排燈
      b.block({name:'chest', on:'panel', at:[.095, .008], size:[.272, .272, .05], r:.012, color:0x1a1d21, gloss:.3});
      b.label({on:'chest', at:[0, .126], size:[.258, .008], text:'', back:'#d9b92f'});
      b.lamp(row('chest', [-.1215, .108], .027, .0085, 'bbbabbbgrr', ['on', 'forward', gear(1), 'reverse', gear(2), 'on', 'power', 'closed', 'brake', 'emergency']));
      b.print({on:'chest', at:[0, .091], size:[.262, .013], glow:.7, draw(c, w, h) { [...'機前液後直電力門軔急'].forEach((x, j) => mark(c, x, w/2 - 121.5 + j*27, h/2, 11)); }});
      atp(b, {on:'chest', at:[-.02, -.006], size:[.188, .138], color:0x24354f, d:.01, bars:true});
      brakeStand(b, {color:mint, shade:0x2b3a33, grip:0x2a5fae, wrap:TAPE});
      controller(b, {color:mint});
      keypad(b, {at:[-1.24, 1.67, .1], face:[30, -6]});
      doorway(b, {color:0x68b48f});
    },
  };

  // ── DR2800：米白內裝，一整片右上斜切的黑面板，兩只氣壓表左低右高 ──
  const dr2800 = {
    ...half,
    colors:{wall:0xe6dfcf, ceil:0xece8dc, floor:0x474c4e, desk:0xd9d1bf, panel:0xd9d1bf, shelf:0xc8c2b2, frame:0xb9bebf, kick:0xb8b09e},
    front:{sill:1.05, tilt:0, panes:[[-1.24, -.34, 1.08, 1.96, .07]], rim:{w:.034, h:.016, gloss:.8}},
    side:{L:{panes:[[.2, .62, 1.08, 1.86, .03], [.68, 1.12, 1.08, 1.86, .03]], rim:{w:.028, h:.018, color:0xb9bebf, gloss:.8}}},
    desk:slope,
    plates:[{name:'dash', on:'panel', points:[[-.595, -.126], [.475, -.126], [.475, -.03], [.33, .126], [-.595, .126]], r:.01, color:0x17191b}],
    blocks:[{at:[-1.08, 1.05, .1], face:[0, 90], size:[.12, .07, .075], r:.01, color:0x59605c, gloss:.4}, post(0xe6dfcf)],
    pipes:[{pts:[[-1.02, 1.1, .1], [-.9, 1.11, .07], [-.86, 1.04, .05]], r:.006, bend:.04, color:C.rubber, gloss:.3}],
    phones:[{on:'left', at:[.78, .95]}],
    seats:[{at:[-.78, 1.42], color:0x5a4436}],
    gauges:[
      dial({on:'dash', at:[-.302, .012], hands:air, name:'總風 軔缸', zones:[[6.5, 7.5, '#c0392b']]}), dial({on:'dash', at:[-.146, .042], hands:pipeOnly, name:'軔　管'}),
      water({on:'dash', at:[-.545, .068], dark:true}), oil({on:'dash', at:[-.392, .082]}),
      tach({on:'dash', at:[.3, .03], r:.034}),
    ],
    keys:[switches({on:'dash', at:[-.555, -.02]}), {on:'dash', at:[-.468, .078], r:.0125, kind:'mushroom'}, {on:'dash', at:[.385, .02], r:.011, color:C.green, text:'電鈴', h:.0115}, {on:'dash', at:[.43, -.05], r:.011, color:C.coal}],
    lamps:[row('dash', [-.045, .111], .0265, .0095, 'bbabybbbrr', ['on', 'forward', 'reverse', gear(1), gear(0), gear(2), 'on', 'closed', 'brake', 'emergency'])],
    labels:[...words('dash', [-.045, .111], .0265, .0125, '機前後液中直水門軔急'), ...tags('dash', .0115, '#c3a767', [['雙針壓力錶', -.306, .096], ['單針壓力錶', -.146, -.05]]), {on:'dash', at:[-.243, .113], text:'DR2800', h:.017, color:'#f2f2ea'}],
    screws:[{on:'dash', at:[[-.58, -.11], [-.23, -.112], [.46, -.112], [.44, -.02], [.325, .108]]}],
    build(b) {
      atp(b, {on:'dash', at:[.078, .009], color:0x24354f, bars:true});
      brakeStand(b, {color:0xe0d7c2, head:C.chrome, body:C.chrome});
      controller(b, {color:0xe0d7c2, brass:0x8d5d38});
      keypad(b, {at:[-1.27, 1.47, .09], face:[36, 0]});
      board(b, {on:'right', at:[.28, 1.36], size:[.22, .3], color:0x1f3a30});
      doorway(b, {color:0xddd5c4});
    },
  };

  // ── DR3000：木紋內裝，黑面板上緣一條亮鋁邊，兩只氣壓表左高右低 ──
  const wood = 0xcfa765;
  const dr3000 = {
    ...half,
    colors:{wall:wood, ceil:0xe2dccb, floor:0x3f4346, desk:0xb8925a, panel:0x17191b, shelf:C.light, frame:C.rubber, kick:0x9a7c4c},
    front:{sill:1.05, tilt:0, panes:[[-1.25, -.32, 1.08, 1.96, .12]], rim:{w:.022, h:.012}},
    side:{L:{panes:[[.24, 1.12, 1.08, 1.86, .03]], rim:{w:.044, h:.022, color:C.light, gloss:.8}}},
    desk:slope,
    blocks:[
      {on:'panel', at:[0, .126], size:[1.23, .02, .014], r:.003, step:9, color:0xc4c9ca, gloss:.9},
      {on:'left', at:[.68, 1.82], size:[.86, .1, .03], r:.01, step:9, color:0x5b3d22},
      {name:'strip', on:'panel', at:[-.482, -.012], size:[.2, .034, .004], r:.003, color:0x0c0d0e},
      {at:[-.42, 1.05, .1], face:[0, 90], size:[.13, .075, .08], r:.008, color:0x64807a, gloss:.4},
    ],
    pipes:[{pts:[[-.48, 1.1, .1], [-.54, 1.13, .08], [-.6, 1.04, .05]], r:.007, bend:.04, color:C.light}],
    phones:[{on:'left', at:[.78, .95]}],
    seats:[{at:[-.78, 1.42], color:0x3c6d9c}],
    gauges:[
      dial({on:'panel', at:[-.302, .036], r:.058, hands:air, name:'雙針'}), dial({on:'panel', at:[-.152, -.006], r:.058, hands:pipeOnly, name:'軔　管'}),
      water({on:'panel', at:[-.545, .066], dark:true}), tach({on:'panel', at:[.27, .03], r:.034}),
    ],
    keys:[switches({on:'strip', at:[-.074, .001], items:[[null, 0, 'lights'], [null, 0, 'high'], [null, 0, 'wiper'], [null, 0, 'cabin'], [null, 0, 'sand']]}), {on:'panel', at:[-.4, .082], r:.0125, kind:'mushroom'}, {on:'panel', at:[-.2, .095], r:.0115, color:C.green, bind:'bell'}],
    lamps:[
      {on:'panel', at:[-.47, .08], r:.0115, color:C.amber, bind:'ack', text:'警醒', h:.0115},
      row('panel', [-.012, .102], .0295, .0105, 'bbabgbb', ['on', 'forward', 'reverse', gear(1), 'closed', gear(2), 'on']),
      {on:'panel', at:[.35, .045], step:[.05, 0], r:.0115, h:.0115, items:[['軔機', C.red, 'brake'], ['緊急', C.red, 'emergency']]},
    ],
    labels:words('panel', [-.012, .102], .0295, .0135, '機前後液門直水').concat(tags('panel', .0115, '#dedcd0', [['前燈', -.556, -.044], ['遠光', -.519, -.044], ['雨刷', -.482, -.044], ['室燈', -.445, -.044], ['撒砂', -.408, -.044], ['雙針壓力錶', -.262, -.055], ['電鈴', -.2, .0715], ['單針壓力錶', -.152, -.091]]), tags('panel', .014, '#d9b92f', [['限速 110', .39, -.02]])),
    screws:[{on:'panel', at:[[-.6, -.11], [-.23, -.11], [-.045, -.11], [.215, -.11], [.46, -.11], [-.6, .1], [.46, .1]]}],
    build(b) {
      atp(b, {at:[.077, .004], size:[.182, .132]});
      b.pipe({on:'panel', pts:[[-.046, -.06, 0], [-.046, -.06, .026], [-.046, .056, .026], [-.046, .056, 0]], r:.004, seg:6, bend:.012, color:C.iron, gloss:.5});
      brakeStand(b, {color:0xe2d6b4, head:C.chrome, body:C.iron});
      controller(b, {color:0xe2d6b4, grip:0x8f9698});
      keypad(b, {at:[-1.27, 1.47, .09], face:[36, 0]});
      board(b, {at:[-.27, 1.235, .15], face:[-24, -8], size:[.17, .25], color:0x5d4029});
      for (const o of [{on:'front', at:[-.21, 1.5], size:[.16, 1.1]}, {on:'left', at:[.1, 1.45], size:[.16, .94]}, {on:'left', at:[.72, .72], size:[1.2, .6]}, {on:'right', at:[.45, 1.2], size:[.86, 1.5]}, {on:'right', at:[1.76, 1.1], size:[.24, 1.9]}]) grain(b, o);
      doorway(b, {color:0xc29a5a});
    },
  };

  // ── DR3100：米灰內裝配淺綠護板，上緣灰鋁帽，左前掛黑話筒，紫椅 ──
  const sage = 0xa3b094;
  const dr3100 = {
    ...half,
    colors:{wall:0xd9d5c9, ceil:0xe5e3db, floor:0x2f3336, desk:0x87939a, panel:0x87939a, brow:0xa2a9ab, frame:C.rubber, kick:0x6c787e},
    front:{sill:1.05, tilt:0, panes:[[-1.24, -.34, 1.08, 1.95, .06]], rim:{w:.03, h:.014}},
    side:{L:{panes:[[.25, 1.08, 1.08, 1.86, .12]], rim:{w:.036, h:.018, color:C.light, gloss:.7}}},
    desk:{...slope, brow:[.03, .03]},
    plates:[{name:'dash', on:'panel', points:[[-.59, -.126], [.5, -.126], [.41, .118], [-.5, .118]], r:.008, color:0x17191b}, {name:'strip', on:'dash', at:[-.462, .02], points:[[-.098, -.017], [.098, -.017], [.098, .017], [-.098, .017]], d:.004, color:0x050606}],
    blocks:[
      {on:'front', at:[-.79, 2.02], size:[1.02, .09, .09], r:.02, step:9, color:0x8e918a},
      {on:'left', at:[1, .54], size:[1.7, .94, .01], r:.01, step:9, color:sage}, {on:'right', at:[.95, .54], size:[1.8, .94, .01], r:.01, step:9, color:sage},
      {at:[-.46, 1.05, .1], face:[0, 90], size:[.14, .07, .085], r:.008, color:0x2f6b57, gloss:.4}, post(0xd9d5c9),
    ],
    pipes:[{pts:[[-.4, 1.1, .1], [-.3, 1.13, .07], [-.24, 1.04, .05]], r:.007, bend:.04, color:C.rubber, gloss:.3}],
    phones:[{on:'left', at:[.12, 1.31]}],
    seats:[{at:[-.78, 1.42], color:0x6b4a80}],
    gauges:[
      dial({on:'dash', at:[-.292, -.006], r:.056, hands:air, name:'總風 軔缸'}), dial({on:'dash', at:[-.15, -.006], r:.056, hands:pipeOnly, name:'軔　管'}),
      water({on:'dash', at:[-.352, .09], r:.022, dark:true}), oil({on:'dash', at:[-.215, .09], r:.024, from:180, to:0}),
      tach({on:'dash', at:[.27, .03], r:.034, dark:true}),
    ],
    keys:[
      switches({on:'strip', at:[-.074, .001], items:[[null, 0, 'lights'], [null, 0, 'high'], [null, 0, 'wiper'], [null, 0, 'cabin'], [null, 0, 'sand']]}),
      {on:'dash', at:[-.283, .092], r:.0125, color:0x6e2230}, {on:'dash', at:[.35, .03], r:.011, color:C.green, text:'電鈴', h:.0115}, {on:'dash', at:[.4, .03], r:.012, kind:'key', color:C.steel},
    ],
    lamps:[
      {on:'dash', at:[-.45, .09], step:[.034, 0], r:.0095, items:[[null, C.green, 'closed'], [null, C.red, 'emergency']]},
      {...row('dash', [-.16, .098], .03, 0, 'bbabg', ['forward', gear(1), 'reverse', gear(2), 'closed']), square:[.024, .015]},
      {on:'dash', at:[.265, -.045], step:[.034, 0], square:[.026, .015], items:[['軔機', C.red, 'brake'], ['警醒', C.amber, 'ack'], ['出力', C.blue, 'power']]},
    ],
    labels:tags('dash', .0115, '#dedcd0', [['前燈', -.536, -.012], ['遠光', -.499, -.012], ['雨刷', -.462, -.012], ['室燈', -.425, -.012], ['撒砂', -.388, -.012]]),
    screws:[{on:'dash', at:[[-.57, -.112], [-.49, .104], [.48, -.112], [.4, .104]]}],
    build(b) {
      atp(b, {on:'dash', at:[.085, .009], size:[.192, .143], edge:.014});
      brakeStand(b, {color:0x76848c, body:C.iron, head:C.chrome});
      controller(b, {color:sage, knob:true});
      keypad(b, {at:[-1.27, 1.53, .09], face:[36, 0]});
      board(b, {at:[-.27, 1.235, .15], face:[-24, -8], size:[.17, .25]});
      doorway(b, {color:0xcfcbbf});
    },
  };

  // ── E1000：兩大片後傾的擋風玻璃夾中柱，司機在左席，灰藍色環抱台；主把手沒有照片依據 ──
  const slate = 0x86a0af, tap = o => ({square:[.034, .021], step:[.044, 0], ...o});
  const e1000 = {
    sketch:true, wiper:'temu2000',
    vmax:140, floor:1.4, eye:[-.62, 1.32, 1.42],
    colors:{wall:0xe3dcc6, front:0xd9d3bf, ceil:0xe9e4d4, floor:0x2f4a40, desk:slate, panel:slate, brow:C.rubber, frame:C.rubber, kick:0x50636f},
    shell:{w:2.86, h:2.12, depth:2.5, waist:1, lean:6, corner:.32},
    front:{sill:.93, tilt:33.5, bow:.1, panes:[{pts:[[-1.24, .95], [-.05, .95], [-.05, 1.64], [-1.17, 1.64]], r:.09}, {pts:[[.05, .95], [1.24, .95], [1.17, 1.64], [.05, 1.64]], r:.09}], rim:{w:.03, h:.014}},
    side:{panes:[{pts:[[.72, 1.02], [1.46, 1.02], [1.46, 1.62], [1.02, 1.62]], r:.05}], rim:{w:.03, h:.014}},
    desk:{w:.68, wings:{L:[34, .46], R:[30, .5]}, bend:.05, panel:[.21, 68]},
    plates:[
      {name:'taps', on:'panel', at:[-.235, .002], points:[[-.092, -.09], [.092, -.09], [.092, .09], [-.092, .09]], color:0x17191b},
      {name:'left', on:'panelL', at:[.115, 0], points:[[-.105, -.09], [.105, -.09], [.105, .09], [-.105, .09]], color:0x17191b},
      {name:'talk', on:'panelR', at:[-.125, 0], points:[[-.125, -.09], [.125, -.09], [.125, .09], [-.125, .09]], color:0x17191b},
    ],
    rails:[{on:'front', pts:[[-1.33, 1.06, .07], [-1.3, 1.5, .07]]}, {on:'front', pts:[[1.33, 1.06, .07], [1.3, 1.5, .07]]}],
    screens:[
      {on:'panel', at:[0, .006], size:[.21, .15], edge:.022, d:.03, draw:'speed', max:140, hz:10},
      {on:'panel', at:[.24, .002], size:[.165, .125], edge:.014, d:.012, draw:'stops', hz:3},
      {at:[-.1, 1.135, .5], face:[-20, 4], size:[.185, .14], edge:.018, d:.04, draw:mmi, hz:8},
    ],
    gauges:[
      dial({on:'taps', at:[-.046, -.037], r:.036, dark:true, name:'總風 軔缸', hands:[['main', '#ff5a45'], ['cylinder', '#f4f4ee']]}), dial({on:'taps', at:[.046, -.037], r:.036, dark:true, name:'軔　管', hands:[['pipe', '#f4f4ee']]}),
    ],
    lamps:[
      tap({on:'taps', at:[-.066, .064], items:[['電源', C.white, 'on'], ['出力', C.amber, 'power'], ['中性', C.amber, 'neutral'], ['切電', C.amber, 'cut']]}),
      tap({on:'taps', at:[-.066, .033], items:[['車門', C.green, 'closed'], ['軔機', C.red, 'brake'], ['緊急', C.red, 'emergency'], ['警醒', C.white, 'ack']]}),
      ...Array.from({length:8}, (_, j) => ({on:'left', at:[.08, j*.0185 - .065], square:[.022, .011], color:j > 5 ? C.red : C.amber, bind:s => Math.abs(s.amps)/600*8 > j + .3})),
    ],
    keys:[
      {on:'talk', at:[.0, .012], r:.0135, color:C.red, text:'▲', h:.013, below:-.026}, {on:'talk', at:[.042, .012], r:.0135, color:C.amber, text:'▼', h:.013, below:-.026},
      {on:'talk', at:[-.006, -.045], step:[.045, 0], kind:'rotary', r:.012, h:.0105, items:[['頭燈'], ['空調'], ['廣播']]}, {on:'talk', at:[.092, .03], kind:'toggle', bind:'lights', text:'ON', h:.0105},
      {on:'topL', at:[.1, .02], kind:'mushroom', r:.014},
    ],
    prints:[{on:'talk', at:[-.07, .018], size:[.08, .08], draw(c, w) { c.fillStyle = '#050606'; for (let y = 6; y < w; y += 7) for (let x = 6; x < w; x += 7) { c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); } }}],
    labels:[{on:'left', at:[.08, .08], text:'電流', h:.0095}],
    levers:[{type:'power', on:'top', at:[.345, .0], deg:[-14, 20]}, {type:'brake', on:'top', at:[-.36, .0], wide:.085, color:C.black}],
    seats:[{at:[-.62, 1.78], color:0x202326}, {at:[.72, 1.78], color:0x202326}],
    build(b) {
      b.block({at:[-.1, .95, .49], face:[-20, 4], size:[.235, .2, .012], r:.004, color:C.light, gloss:.7});
      crank(b, {on:'top', at:[-.15, .03], turn:-10, deg:[0, 40], bind:'reverser', marks:[[1, '前'], [0, '中'], [-1, '後']], len:.075, r:.022, color:C.steel});
      const pad = (on, u, v, cols, rows, color) => { for (let j = 0; j < cols*rows; j++) b.block({on, at:[u + j%cols*.028, v + (j/cols | 0)*.025], size:[.025, .021, .007], r:.002, step:9, color}); };
      pad('left', -.08, -.06, 4, 5, 0x34383b); pad('top', -.13, -.075, 3, 3, 0xdedbd0); pad('top', .02, -.075, 4, 3, 0x2b2e31);
      keypad(b, {at:[.17, 1.06, .62], face:[-34, 10]});
      for (const k of [-1, 1]) { b.block({on:'front', at:[k*.62, 1.66], size:[1.1, .09, .05], r:.02, step:9, color:0x8e9189}); curtain(b, {at:[k*1.27, 1.78, .56], w:.2, h:.88, yaw:-k*40, color:0xd9ceb0, tie:.72}); b.pipe({pts:[[k*1.36, 1.775, .64], [k*1.18, 1.775, .48]], r:.008, seg:6}); }
    },
  };

  window.DriveCab.add({dr1000, dr2700, dr2800, dr3000, dr3100, e1000});
})();
