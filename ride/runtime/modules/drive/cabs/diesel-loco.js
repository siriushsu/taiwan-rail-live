// 柴油機車：R20 到 R200、調車用的 S200、S400，和日本製的 DHL100。
// 外形、顏色與配置照公開照片的版型擺，尺寸與刻度都是遊戲設定，不是量過的實車數據。
// 規格寫 sketch:true 的，是車內照片不全、照外觀與同系車推的。
(() => {
  'use strict';
  const {C, mark, line, box, clamp, mix, turned, slab, outline, pill} = window.DriveCabParts;
  const {dmi, talk, panel, ringed, dialed, alarm, mic, black} = window.DriveCabParts.modern;
  const RAD = Math.PI/180, PALE = '#f2f2ea', INK = '#15181a', RED = '#ff5a45', CRIMSON = '#b3261e';
  const ORANGE = 0x9a3310, RAIL = 0xa9aaa4, BROWN = 0x3c1c13;   // 前兩個是窗外的件，照得比較亮，顏色先壓暗
  const kmh = s => Math.abs(s.v)*3.6, rpm = s => 600 + 1300*(s.engine?.rpm ?? s.input.power);

  // ── 圓錶：dark 是黑面白字，不然是米白面黑字 ──
  const dials = (dark, rim) => {
    const ink = dark ? PALE : INK, red = dark ? RED : CRIMSON, own = (name, unit, max, hands, o) => ({dark, rim, name, unit, max, major:max/5, minor:4, hands, ...o});
    return {
      speed:{dark, rim}, duplex:own('總風・軔管', 'kg/cm²', 10, [['main', red], ['pipe', ink]]), cylinder:own('軔缸', 'kg/cm²', 10, [['cylinder', ink]]),
      amps:own('負載電流', 'A ×100', 10, [[s => Math.abs(s.amps)/100, ink]]),
      rpm:own('引擎轉速', '×100', 20, [[s => rpm(s)/100, ink]], {major:5, minor:5}),
    };
  };
  // 一批圓錶 [種類, u, v, 半徑]，名牌在錶的下面
  function meters(b, look, on, list, {color = PALE, back, h = .013, gap = .02} = {}) {
    for (const [kind, u, v, r] of list) {
      const {name, ...o} = look[kind];
      b.gauge({...o, on, at:[u, v], r});
      if (name) b.label({on, at:[u, v - r - gap], text:name, h, color, back});
    }
  }

  // ── 平轉的把手：軸座、鐵臂、圓柱握把。角度 0 是朝司機，負的往左 ──
  function handle(b, {bind, deg:[off, full, most = full], arm = .06, grip = .1, r = .0135, color = BROWN, metal = C.grey, hub = .022, ...o}) {
    const {T} = b, m = b.place(o), angle = v => v > 1 ? most : mix(off, full, v), part = b.part(m, 'z', s => angle(b.value(bind, s))), deg = [off, full, most];
    b.grab(part, m, {type:bind, bind, kind:'turn', grip:'arm', color, deg, brake:bind === 'reverser' ? deg.map(x => -x) : deg, marks:[], angle, r, ends:[[[0, -arm*.8, .014], [0, -arm - grip, .014]]]});
    const put = (s, x, y, z, c, gloss, tip = 0) => b.put(s, m.clone().multiply(new T.Matrix4().makeRotationX(tip*RAD).setPosition(x, y, z)), c, {gloss, part});
    put(turned([[hub, 0], [hub, .02], [hub*.7, .027], [0, .027]], 14), 0, 0, 0, C.iron, .5);
    put(slab(T, outline([[-.009, 0], [-.009, -arm - .01], [.009, -arm - .01], [.009, 0]], .003, 1), .012, .003), 0, 0, .008, metal, .6);
    put(turned(pill(r, grip), 12), 0, -arm, .014, color, .5, 90);
  }

  // ── 美系操縱台：司機在左、台在右。沿台面往右 u、高 y、往司機 n，換成駕駛室座標 ──
  const along = ([x, z], yaw) => {
    const c = Math.cos(yaw*RAD), s = Math.sin(yaw*RAD);
    return Object.assign((u, y, n = 0) => [x + u*c + n*s, y, z - u*s + n*c], {yaw});
  };
  // 立方塊，三個方向各給起迄。name 登記朝司機的那一面，原點在面的中心
  const slabs = (b, at, [u0, u1], [y0, y1], [n0, n1], o) => b.block({at:at((u0 + u1)/2, (y0 + y1)/2, n0), face:[at.yaw, 0], size:[u1 - u0, y1 - y0, n1 - n0], r:.008, ...o});
  // 台身：上面 18 公分登記成 desk，下面補到地板
  function stand(b, at, [u0, u1], top, o, low = o) {
    slabs(b, at, [u0, u1], [top - .18, top], [-.3, 0], {...o, name:'desk'}); slabs(b, at, [u0, u1], [.1, top - .18], [-.3, -.01], low);
  }
  const bolts = (b, on, list) => { for (const at of list) b.round({on, at, seg:6, color:C.steel, gloss:.5, prof:[[.012, 0], [.012, .007], [.0085, .01], [0, .01]]}); };

  // 刻字板：上面兩顆旋鈕，下面六個、四個小開關
  function switches(b, on, [u, v], [w, h]) {
    b.block({name:'switches', on, at:[u, v], size:[w, h, .005], r:.004, color:C.black, gloss:.25});
    for (const k of [-.24, .2]) b.key({on:'switches', kind:'rotary', r:.0105, color:C.coal, at:[w*k, h*.27]});
    [6, 4].forEach((n, j) => { for (let k = 0; k < n; k++) b.block({on:'switches', at:[w*(k - 2.5)*.155, h*(-.08 - .25*j)], size:[.007, .015, .011], r:0, bevel:.002, color:C.steel, gloss:.7}); });
    for (const [text, y] of [['照　明', .43], ['引擎・激磁・控制', .06], ['斷路器', -.2]]) b.label({on:'switches', at:[0, h*y], text, h:.009, color:PALE});
  }
  // 電門：半月形段位盤從台面伸出來，握把繞著它轉；上面小窗亮出現在的段位
  function throttle(b, at, u, y, {up = 60, ink = '#ff6a50', plate = C.black, show, deg = [-64, 34], ...o}) {
    const {T} = b, spot = {at:at(u, y, .012), face:[at.yaw, up]}, m = b.place(spot), R = .085;
    b.round({...spot, seg:28, color:plate, gloss:.3, prof:[[R, 0], [R, .007], [0, .007]]});
    handle(b, {bind:'power', ...spot, lift:.007, deg, arm:.075, grip:.09, ...o});
    for (let j = 0; j <= 8; j++) {
      const w = mix(...deg, j/8)*RAD, p = new T.Vector3(R*.8*Math.sin(w), -R*.8*Math.cos(w), .0078).applyMatrix4(m);
      b.label({at:p.toArray(), face:spot.face, text:j || '怠', h:.014, color:ink}); b.notch(j/8, {at:p.toArray()});
    }
    if (show) b.screen({at:at(...show, .001), face:[at.yaw, 0], size:[.03, .034], edge:.006, d:.006, hz:6, draw(c, s, w, h) { mark(c, s.notch.power || '怠', w/2, h*.54, h*.74, {color:'#ffe9b0', weight:700}); }});
  }
  // 軔閥：直立圓筒，自閥的長把在上、單閥在下。y 是長把的高度
  function valve(b, at, u, y, n, {body = C.iron, lead, ...o}) {
    const [x,, z] = at(u, y, n), turn = (y, bind, more) => handle(b, {bind, at:[x, y, z], face:[at.yaw, 90], ...o, ...more});
    b.round({at:[x, y - .13, z], face:[0, 90], seg:18, color:body, gloss:.35, prof:[[.03, 0], [.043, .012], [.043, .1], [.05, .106], [.05, .122], [.03, .128], [.03, .14], [0, .14]]});
    b.round({at:[x, y - .25, z], face:[0, 90], seg:16, color:body, gloss:.35, prof:[[.034, 0], [.042, .01], [.042, .05], [.028, .058], [.028, .07], [0, .07]]});
    turn(y, 'brake', {deg:[-64, -12, 20], arm:.09, grip:.115, r:.015, hub:.026, ...lead && {color:lead}}); turn(y - .18, 'independent', {deg:[-60, 0], arm:.06, grip:.07, r:.012, hub:.02});
  }
  // 軔機座：切角厚板鎖六角螺栓，軔閥伸在前面
  function valves(b, at, [u0, u1], [y0, y1], {bay, plate = bay, u, y, ...o}) {
    slabs(b, at, [u0, u1], [.1, y1], [-.28, .02], {color:bay, name:'bay'});
    const w = u1 - u0, h = y1 - y0, k = .02;
    b.plate({name:'plate', on:'bay', at:[0, (y0 - .1)/2], points:[[-w/2 + k, -h/2], [w/2 - k, -h/2], [w/2 - k, h/2 - .07], [w/2 - k - .05, h/2 - k], [-w/2 + k + .02, h/2 - k], [-w/2 + k, h/2 - .05]], r:.01, d:.014, color:plate});
    bolts(b, 'plate', [[-w/2 + .045, h/2 - .06], [w/2 - .05, h/2 - .1], [w/2 - .05, -h/2 + .05], [-w/2 + .045, -h/2 + .05]]);
    b.block({at:at(u, y - .075, .03), face:[at.yaw, 0], size:[.05, .07, .1], color:o.body ?? C.iron, gloss:.3});
    valve(b, at, u, y, .12, o);
  }

  // ── 螢幕 ──
  // 紅字速度顯示器
  function led(b, {size:[w, h] = [.15, .078], d = .05, ...o}) {
    b.block({...o, name:'led', size:[w, h, d], r:.006, color:C.black, gloss:.3});
    b.screen({on:'led', at:[0, -h*.1], size:[w*.8, h*.6], edge:0, back:'#160605', hz:8, draw(c, s, W, H) {
      mark(c, '888', W/2, H*.54, H*.92, {color:'#2a0b08', weight:700}); mark(c, Math.round(kmh(s)), W*.875, H*.54, H*.92, {align:'right', color:'#ff4a36', weight:700});
    }});
    b.label({on:'led', at:[0, h*.34], text:'速度 km/h', h:.0115, color:'#ff8a78'});
  }
  // 灰底小液晶的 ATP：速度、允許、目標、距離
  function lcd(c, s, w, h) {
    const {allowKmh:allow = s.limit.now, targetKmh:goal, targetDist:dist, penalty, warn} = s.safety, red = '#a3140c', ink = '#1a2622';
    c.fillStyle = '#c4cfc6'; c.fillRect(0, 0, w, h);
    mark(c, 'ATP', w*.04, h*.13, h*.16, {align:'left', color:ink}); mark(c, penalty ? '煞車' : warn ? '注意' : s.safety.mode === 'isolated' ? '隔離' : '監督中', w*.96, h*.13, h*.16, {align:'right', color:penalty || warn ? red : ink});
    mark(c, Math.round(kmh(s)), w*.25, h*.52, h*.42, {color:kmh(s) > allow + 1 ? red : ink, weight:700, max:w*.46}); mark(c, 'km/h', w*.25, h*.85, h*.14, {color:ink});
    [['允許', allow], ['目標', goal], ['距離', dist]].forEach(([a, v], j) => { const y = h*(.4 + j*.22); mark(c, a, w*.51, y, h*.14, {align:'left', color:ink}); mark(c, v == null ? '—' : Math.round(v), w*.97, y, h*.17, {align:'right', color:ink, weight:700, max:w*.24}); });
  }

  // 灰藍底的弧形速度尺：紅標是允許速度，橫的螢幕把目標放右邊，直的放下面
  function dial(c, s, w, h, {back = '#26333f'} = {}) {
    const {allowKmh:allow = s.limit.now, targetKmh:goal, targetDist:dist, penalty, warn} = s.safety, v = kmh(s), top = 140, wide = w > h, R = wide ? h*.4 : w*.44, x = wide ? w*.34 : w/2, y = wide ? h*.54 : h*.34;
    const at = k => (150 + 240*clamp(k/top))*RAD, spot = (k, r) => [x + Math.cos(at(k))*R*r, y + Math.sin(at(k))*R*r], ink = '#e9eff2', hot = '#ff6b57', tone = v > allow + 1 ? hot : ink;
    const ring = (a, z, color) => { c.strokeStyle = color; c.lineWidth = R*.18; c.beginPath(); c.arc(x, y, R*.88, at(a), at(z)); c.stroke(); };
    c.fillStyle = back; c.fillRect(0, 0, w, h);
    ring(0, top, '#4b5b67'); ring(0, v, tone);
    for (let k = 0; k <= top; k += 20) mark(c, k, ...spot(k, .62), R*.15, {color:'#b8c6ce'});
    line(c, ...spot(allow, .74), ...spot(allow, 1.06), R*.07, hot);
    mark(c, Math.round(v), x, y, R*.46, {color:tone, weight:700}); mark(c, 'km/h', x, y + R*.36, R*.15, {color:'#b8c6ce'});
    const u = wide ? h*.085 : w*.1, X = wide ? w*.68 : w*.1, W = wide ? w*.28 : w*.8;
    [['允許', Math.round(allow)], ['目標', goal == null ? '—' : Math.round(goal)], ['距離', dist == null ? '—' : Math.round(dist)]].forEach(([a, k], j) => { const q = wide ? h*(.3 + j*.17) : h*(.68 + j*.085); mark(c, a, X, q, u, {align:'left', color:'#9fb0ba'}); mark(c, k, X + W, q, u*1.15, {align:'right', color:ink, max:W - u*2.3}); });
    const [text, color] = penalty ? ['保安煞車', hot] : warn ? ['注意限速', '#ffc861'] : [s.safety.mode === 'isolated' ? '保安隔離' : '監督中', '#8fe0a8'];
    mark(c, text, wide ? w*.83 : w/2, wide ? h*.12 : h*.95, u*1.1, {color, max:w*.4});
  }

  // R200 的機車監控主畫面：左邊牽引力與把手兩根直條，中間一格格數值，下排功能名
  function lcms(c, s, w, h) {
    c.scale(w/100, h/72);
    const pull = Math.abs(s.forces.traction), t = Math.max(0, s.t || 0), W = '#e6ecef', bar = (x, k, top, step, title, unit) => {
      mark(c, title, x + 3, 12, 3.6); mark(c, unit, x + 9, 15.5, 3.2); c.lineWidth = .6; c.strokeStyle = W; c.strokeRect(x, 14, 4.4, 32); box(c, x + .5, 46 - 32*clamp(k/top), 3.4, 32*clamp(k/top), '#5fd0ff', 0);
      for (let v = 0; v <= top; v += step) { const y = 46 - 32*v/top; line(c, x + 4.6, y, x + 5.8, y, .5, W); mark(c, v, x + 7, y, 3.2, {align:'left'}); }
    };
    c.lineWidth = .5; c.strokeStyle = '#9fb0b8'; c.strokeRect(2, 1.5, 96, 7.5); line(c, 22, 1.5, 22, 9, .5, '#9fb0b8'); line(c, 78, 1.5, 78, 9, .5, '#9fb0b8');
    mark(c, `${Math.round((s.m || 0)/1000)} km`, 12, 5.4, 3.6); mark(c, '主畫面', 50, 5.4, 4.6, {weight:700}); mark(c, new Date(t*1e3).toISOString().slice(11, 19), 88, 5.4, 3.6);
    bar(6, pull, 400, 80, '牽引力', 'kN'); bar(24, s.notch.power || 0, 8, 2, '把手', '');
    c.strokeStyle = W; c.strokeRect(46, 13, 22, 5); box(c, 46, 13, 3, 5, '#ff5a45', 0);
    [['主電池電壓', '27.0 V'], ['直流鏈電壓', `${900 + Math.round(clamp(pull/400)*60)} V`], ['引擎', `${Math.round(rpm(s))} rpm`], ['軔缸', `${(s.pressure.cylinder/100).toFixed(1)} bar`], ['總風', `${(s.pressure.main/100).toFixed(1)} bar`], ['軔管', `${(s.pressure.pipe/100).toFixed(1)} bar`]].forEach(([n, v], j) => { const x = 46 + j%2*19, y = 23 + (j >> 1)*9.4; mark(c, n, x, y, 3.2, {color:'#a9b8c0'}); mark(c, v, x, y + 4.2, 4.2, {color:W, weight:700}); });
    mark(c, '速度', 87, 23, 3.4, {color:'#a9b8c0'}); mark(c, Math.round(kmh(s)), 87, 31, 9, {color:W, weight:700}); mark(c, 'km/h', 87, 38, 3.2, {color:'#a9b8c0'});
    const say = s.safety.penalty || s.input.emergency ? ['緊急緊軔', '#ff5a45'] : s.safety.warn ? ['注意限速', '#ffd22e'] : ['引擎運轉中', W];
    for (let j = 0; j < 9; j++) { c.strokeStyle = '#6f7f88'; c.strokeRect(2 + j*10.66, 49, 10.66, 6); c.strokeRect(2 + j*10.66, 63.5, 10.66, 7); mark(c, ['', '狀態', '空調', '引擎', '監視', '軔機', '重連', '設定', '主畫面'][j], 7.3 + j*10.66, 67.3, 3.2, {max:10}); }
    mark(c, say[0], 50, 59.4, 4, {color:say[1], weight:700});
  }

  // ── 門與牆上的小件 ──
  const seam = (b, on, [u0, v0], [u1, v1]) => b.block({on, at:[(u0 + u1)/2, (v0 + v1)/2], size:[Math.abs(u1 - u0) || .006, Math.abs(v1 - v0) || .006, .002], r:0, bevel:0, color:0x3a4244});
  function door(b, on, [u0, u1], {top = 1.88, hand = u1 - .08, y = .78, way = -1, text} = {}) {
    for (const u of [u0, u1]) seam(b, on, [u, .06], [u, top]);
    seam(b, on, [u0, top], [u1, top]);
    b.round({on, at:[hand, y], seg:12, color:C.steel, gloss:.9, prof:[[.03, 0], [.028, .008], [0, .01]]});
    b.pipe({on, pts:[[hand, y, 0], [hand, y, .045], [hand + way*.13, y - .012, .05]], r:.0105, bend:.025, color:C.steel, gloss:.9});
    if (text) b.label({on, at:[hand + way*.12, y + .09], text, h:.016, color:'#b3261e', back:'#e9e9e2', glow:.2});
  }

  // ── 窗外看得到的車身 ──
  // 引擎罩：俯視的外形。prow 是中間往前尖出多少
  function hood(b, {half = .68, top = 1.04, long = 1.02, prow = .1, bevel = .05}) {
    b.plate({name:'hood', at:[0, .1, -.06], face:[0, 90], points:[[-half, 0], [half, 0], [half, long, .1], ...prow ? [[0, long + prow]] : [], [-half, long, .1]], d:top - .1, bevel, step:.5, color:ORANGE, gloss:0});
  }
  // 走道的白扶手，k 是左右
  const railing = (b, k, {long = 1} = {}) => b.pipe({pts:[[k*1.28, .96, -.05], [k*1.28, .96, -long], [k*1.28, -.5, -long - .12]], r:.016, seg:6, bend:.14, color:RAIL, gloss:.1});

  // 美系側走道機車共用：短鼻、四片前窗，左右外側兩片開在前門上
  const road = {
    floor:1.5, eye:[-.9, 1.42, 1.04], look:{down:9, turn:10, wide:1}, wiper:'emu500',
    shell:{w:2.8, h:2.12, depth:2, corner:.34},
    side:{panes:[[.34, 1.3, 1, 1.72, .03]], rim:{w:.024, color:C.light, gloss:.7}},
    seats:[{at:[-.95, 1.7]}, {at:[.9, 1.35]}],
  };
  const four = (inner, outer) => ({sill:1, panes:[[-outer[1], -outer[0], ...outer.slice(2)], [-inner[1], -inner[0], ...inner.slice(2)], inner, outer]});
  // 引擎退速慢，收掉電門後還有幾千牛頓的餘力，牽引燈過 5 kN 才亮
  const LIGHTS = [['車門', C.green, 'closed'], ['牽引', C.white, s => Math.abs(s.forces.traction) > 5], ['軔機', C.amber, 'brake'], ['限速', C.amber, 'warn'], ['氣壓', C.red, 'air'], ['緊急', C.red, 'emergency']];

  // ── R20：EMD G12。短鼻跟車頂一樣高，前窗只剩左右各一條，司機沿著引擎罩側面看出去。淺色台、鉻圈圓錶一字排開，白面段位盤、短圓頭電門 ──
  const r20 = {
    ...road, sketch:true, vmax:100, eye:[-1, 1.42, 1], look:{down:10, turn:12, wide:1},
    colors:{wall:0xa9b8a6, ceil:0xc9d0c2, floor:0x35322d, rear:0x95a592, frame:C.rubber},
    front:{sill:1, panes:[[-1.33, -.82, 1, 1.86, .13], [.82, 1.33, 1, 1.86, .13]]},
    side:{panes:[[.36, .8, 1, 1.7, .03], [.86, 1.3, 1, 1.7, .03]], rim:{w:.034, color:0x7d8c7b}},
    lamps:[{on:'front', at:[-1.25, .925], step:[.066, 0], lift:.03, r:.0125, h:.0125, below:-.028, items:LIGHTS}],
    blocks:[{on:'front', at:[-1.085, .932], size:[.42, .075, .03], r:.012, color:0x33382f}],
    build(b) {
      hood(b, {half:.74, top:2.04, long:1.45, prow:0, bevel:.09}); railing(b, -1, {long:1.35});
      b.block({name:'flank', at:[-.742, 1, -.8], face:[-90, 0], size:[1.2, 1.8, .003], r:.01, bevel:0, color:0xb8441a, gloss:0});
      b.block({on:'flank', at:[0, -.14], size:[1.2, .13, .002], r:0, bevel:0, color:RAIL, gloss:0});
      for (const u of [-.3, .22]) { b.block({on:'flank', at:[u, 0], size:[.007, 1.7, .003], r:0, bevel:0, color:0x5a1d08, gloss:0}); b.block({on:'flank', at:[u + .05, .28], size:[.05, .02, .012], r:.004, color:0x5a1d08, gloss:0}); }
      door(b, 'front', [-1.37, -.77], {hand:-.86}); door(b, 'front', [.77, 1.37], {hand:.86, way:1}); door(b, 'front', [-.42, .42], {hand:-.32, way:1, y:1.3, top:1.8});
      for (let j = 0; j < 7; j++) b.block({on:'front', at:[.08, 1.34 + j*.043], size:[.42, .029, .014], r:.004, color:0x8b9a88});
      b.label({on:'front', at:[.06, 1.68], text:'行駛中請關妥', h:.026, color:'#b3261e', back:'#e6e4d8', glow:.2});
      const at = along([-.74, .16], -48), cream = 0xb9b7a3;
      stand(b, at, [0, .42], 1.04, {color:0x7c8a78});
      slabs(b, at, [-.03, .5], [1.04, 1.25], [-.22, -.07], {name:'dials', color:cream, r:.03, bevel:.012});
      meters(b, dials(true, C.chrome), 'dials', [['speed', -.18, .004, .078], ['duplex', -.035, .014, .047], ['cylinder', .08, .014, .047], ['amps', .195, .014, .047]], {color:INK, back:'#d5d0bb'});
      throttle(b, at, .17, .985, {plate:0xd8d4c2, ink:INK, color:C.black, arm:.08, grip:.05, r:.02});
      handle(b, {bind:'reverser', at:at(.17, .875, 0), face:[at.yaw, 60], deg:[0, 34], arm:.045, grip:.05, color:C.black});
      valves(b, at, [.33, .58], [.62, 1.08], {bay:0x7c8a78, plate:cream, u:.43, y:1.03});
    },
  };

  // ── R100：EMD G22U。短鼻低、四片前窗；淺藍灰內裝、黑色操縱台、灰綠軔機座、棕色電木握把，窗柱上是紅字速度，右上角小液晶是 ATP ──
  const r100 = {
    ...road, vmax:100,
    colors:{wall:0xa4b9c1, ceil:0xc6d0d2, floor:0x2d3032, rear:0x8fa3aa, frame:C.rubber},
    front:four([.06, .54, 1.12, 1.84, .07], [.68, 1.32, 1.02, 1.86, .13]),
    build(b) {
      hood(b, {}); railing(b, -1); railing(b, 1);
      door(b, 'front', [-1.36, -.62], {text:'行駛中勿開車門'}); door(b, 'front', [.62, 1.36], {hand:.7, way:1});
      const at = along([-.64, .16], -50);
      stand(b, at, [0, .4], 1.05, {color:C.black, gloss:.3}, {color:0x8fb0bd});
      slabs(b, at, [0, .3], [1.05, 1.245], [-.26, -.07], {name:'dials', color:C.black, gloss:.3});
      meters(b, dials(true, C.dark), 'dials', [['duplex', -.098, -.022, .04], ['cylinder', 0, -.022, .04], ['amps', .098, -.022, .04]]);
      b.lamp({on:'dials', at:[-.12, .049], step:[.048, 0], r:.0075, h:.0125, below:-.0225, items:LIGHTS});
      switches(b, 'desk', [-.145, 0], [.1, .165]);
      throttle(b, at, .19, .96, {show:[.19, 1.024]});
      handle(b, {bind:'reverser', at:at(.2, .87, 0), face:[at.yaw, 60], deg:[0, 34], arm:.05, grip:.06, color:C.black});
      valves(b, at, [.33, .58], [.62, 1.1], {bay:0x71807a, u:.45, y:1.05});
      led(b, {on:'front', at:[-.64, 1.13]});
      b.block({name:'atp', at:at(.39, 1.195, -.1), face:[-44, 4], size:[.15, .12, .05], r:.006, color:0x27496e, gloss:.3});
      b.screen({on:'atp', at:[-.01, .006], size:[.114, .084], edge:0, draw:lcd, hz:6});
      for (let j = 0; j < 5; j++) b.block({on:'atp', at:[.061, .041 - j*.018], size:[.014, .011, .004], r:.002, color:C.light});
    },
  };

  // ── R150：EMD G22CU。短鼻中間尖出來。依臺鐵 113 年出國報告附的實拍：黑色電木操縱台、天藍色箱體、深青綠內裝，
  // 上面一排四只錶（綠面負載、兩只氣壓、橘面車速），電門的弧槽從右邊停車位往左拉到 8 段，紅色長把是自閥 ──
  const r150 = {
    ...road, vmax:110,
    colors:{wall:0x6d8f92, ceil:0xb9c4c2, floor:0x35393a, rear:0x55787c, frame:0x15181a},
    front:four([.05, .58, 1.1, 1.82, .1], [.72, 1.32, 1, 1.8, .16]),
    side:{panes:[[.34, 1.3, 1, 1.7, .03]], rim:{w:.03, color:0x3f6064}},
    build(b) {
      hood(b, {half:.7, top:1.03, long:.98, prow:.26, bevel:.035}); railing(b, -1); railing(b, 1);
      door(b, 'front', [-1.36, -.66]); door(b, 'front', [.66, 1.36], {hand:.74, way:1});
      const at = along([-.64, .15], -48), sky = 0x6fabc4;
      stand(b, at, [0, .42], 1.03, {color:0x1a2326, gloss:.35}, {color:sky, gloss:.3});
      // 一排四只錶：綠面負載、兩只白心氣壓、橘面車速
      slabs(b, at, [-.04, .42], [1.03, 1.19], [-.26, -.06], {name:'dials', color:0x20292c, gloss:.35});
      const look = dials(true, C.steel);
      for (const v of [-.035, .035]) b.key({on:'dials', at:[-.2, v], r:.008, color:C.light});
      b.gauge({...look.amps, name:'負載', dark:false, paper:'#9cc3ae', on:'dials', at:[-.125, .004], r:.046});
      meters(b, look, 'dials', [['duplex', -.018, .004, .046], ['cylinder', .084, .004, .046]].map(o => o), {gap:.0165, h:.0115});
      b.gauge({dark:false, paper:'#e0885a', rim:C.steel, major:20, on:'dials', at:[.183, .004], r:.042});
      // 上面的黑盒：兩顆紅鈕、喇叭、限速備援的小液晶；窗台上是紅字車速
      slabs(b, at, [.06, .42], [1.19, 1.3], [-.27, -.1], {name:'box', color:C.black, gloss:.25});
      b.key({on:'box', at:[-.15, -.02], r:.012, color:C.red, bind:'eb'}); b.key({on:'box', at:[-.09, -.01], r:.019, color:C.red, bind:'ack'}); b.screen({on:'box', at:[.075, .006], size:[.15, .084], edge:.006, d:.006, draw:lcd, hz:6});
      // 電木面板：左邊兩排斷路器，右邊電門在上、逆轉機在下
      switches(b, 'desk', [-.145, -.005], [.115, .168]); b.print({on:'desk', at:[-.05, .058], size:[.05, .05], glow:.1, draw(c, w, h) { box(c, 0, 0, w, h, '#0d1112', 2); box(c, 12, 12, w - 24, h - 24, '#000', 1); line(c, 0, 0, 12, 12, 1, '#3a4649'); line(c, w, 0, w - 12, 12, 1, '#3a4649'); line(c, 0, h, 12, h - 12, 1, '#3a4649'); line(c, w, h, w - 12, h - 12, 1, '#3a4649'); }});
      throttle(b, at, .2, .965, {deg:[38, -60], ink:PALE, color:C.black, metal:C.steel, plate:0x1c2022, show:[.34, 1.0]});
      handle(b, {bind:'reverser', at:at(.22, .872, 0), face:[at.yaw, 60], deg:[0, 34], arm:.045, grip:.05, color:0x4a4136});
      b.lamp({on:'dials', at:[-.145, .069], step:[.055, 0], r:.0055, h:.0085, below:-.014, items:LIGHTS});
      valves(b, at, [.43, .68], [.62, 1.07], {bay:sky, plate:0xa39a94, u:.56, y:1.03, color:C.black, lead:C.red, metal:C.black});
    },
  };

  // ── R180：EMD G22CU-2。短鼻平頭、窗角方；藍綠內裝、淺藍前門、全黑操縱台，台頂是弧形速度的大螢幕，軔把是紅銅色 ──
  const r180 = {
    ...road, vmax:110,
    colors:{wall:0x6d9fa3, ceil:0xa7c0c0, floor:0x23282a, rear:0x5c898d, frame:C.rubber},
    front:four([.07, .55, 1.12, 1.84, .045], [.7, 1.32, 1.02, 1.84, .06]),
    build(b) {
      hood(b, {half:.7, top:1, long:1, prow:0, bevel:.025}); railing(b, -1); railing(b, 1);
      for (const k of [-1, 1]) b.block({on:'front', at:[k*1.01, .5], size:[.7, .86, .003], r:.02, bevel:.001, color:0x8cc0cc});
      door(b, 'front', [-1.37, -.64], {y:.76}); door(b, 'front', [.64, 1.37], {hand:.72, way:1, y:.76});
      const at = along([-.62, .16], -50), black = 0x191c1e;
      stand(b, at, [0, .42], 1.03, {color:black, gloss:.35});
      slabs(b, at, [0, .36], [1.03, 1.165], [-.26, -.06], {name:'dials', color:black, gloss:.35});
      const look = dials(true, C.steel);
      meters(b, look, 'dials', [['duplex', -.125, .013, .04], ['cylinder', -.03, .013, .04]], {gap:.018});
      b.gauge({...look.amps, name:'負載', on:'dials', at:[.095, .002], r:.055});
      slabs(b, at, [.03, .33], [1.165, 1.2], [-.25, -.07], {name:'strip', color:C.black, gloss:.3});
      b.lamp({on:'strip', at:[-.119, 0], step:[.0476, 0], square:[.041, .021], items:LIGHTS});
      slabs(b, at, [.03, .33], [1.2, 1.4], [-.25, -.11], {name:'atp', color:C.black, gloss:.3});
      b.screen({on:'atp', at:[-.036, .021], size:[.2, .142], edge:0, draw:dial, hz:8});
      b.key({on:'atp', at:[-.1, -.075], step:[.075, 0], kind:'mushroom', r:.0105, items:[[null, 0, 'ack'], [null, 0, 'eb']]});
      b.key({on:'atp', at:[.108, .04], kind:'rotary', r:.012}); b.key({on:'atp', at:[.108, -.025], kind:'key', r:.01});
      led(b, {on:'front', at:[-.67, .985], size:[.14, .074]});
      switches(b, 'desk', [-.155, -.006], [.1, .162]);
      throttle(b, at, .19, .94, {ink:PALE, color:C.black, metal:C.steel, show:[.19, 1.006]});
      handle(b, {bind:'reverser', at:at(.2, .85, 0), face:[at.yaw, 60], deg:[0, 34], arm:.05, grip:.075, r:.008, color:C.steel});
      valves(b, at, [.34, .59], [.62, 1.08], {bay:black, u:.44, y:1.03, metal:0x9c5530, color:0x4c1c12});
      b.print({on:'front', at:[0, 1.36], size:[.078, .3], draw(c, w, h) {   // 時刻表夾
        c.fillStyle = '#e9e7dc'; c.fillRect(0, 0, w, h); box(c, w*.3, 0, w*.4, h*.05, '#50585c'); mark(c, '時刻表', w/2, h*.1, h*.045, {color:INK});
        for (let j = 0; j < 14; j++) { const y = h*(.17 + j*.057); line(c, w*.06, y, w*.94, y, .4, '#8b8f8c'); box(c, w*.1, y + h*.016, w*(.3 + .06*(j*5%3)), h*.02, '#4b5054', 0); box(c, w*.66, y + h*.016, w*.22, h*.02, '#4b5054', 0); }
      }});
    },
  };

  // ── S400：EMD GA18。車頭沒有短鼻，兩側往後折、外上角切掉；整室淺藍，白面速度表配黑底兩顆氣壓錶，車頂吊著調車號誌複示器 ──
  const ice = 0x98bfca, cut = [[-1.28, 1.02], [-.42, 1.02], [-.42, 1.8], [-1.06, 1.8], [-1.28, 1.56]];
  // 五組燈由上往下 2、3、3、2、4 顆，這裡拿來複示前方號誌、超速預警與後退
  function hump(b, [x, y, z], yaw) {
    b.block({name:'hump', at:[x, y + .185, z], face:[yaw, 0], size:[.125, .71, .11], color:ice});
    b.block({on:'hump', name:'slots', at:[0, -.185], size:[.105, .325, .004], color:0x2a2621, gloss:.2});
    const N = [0, 1], S = [0, -1], W = [-1, 0], E = [1, 0];
    [['clear', N, S], ['caution', N, W, S], ['warn', W, E, S], ['stop', W, E], ['reverse', N, W, E, S]].forEach(([bind, ...list], j) => {
      const v = .124 - j*.062;
      b.round({on:'slots', at:[0, v], seg:20, color:0x3b352e, gloss:.2, prof:[[.029, 0], [.027, .003], [0, .003]]});
      for (const [p, q] of list) b.lamp({on:'slots', at:[p*.015, v + q*.015], lift:.002, r:.0072, color:0xfff1cf, bind});
    });
  }
  const s400 = {
    ...road, vmax:75, eye:[-.88, 1.42, 1.04], look:{down:9, turn:12, wide:1},
    colors:{wall:ice, ceil:0xbfd6da, floor:0x2b3032, rear:0x86adb8, frame:C.rubber},
    front:{sill:1, bow:.16, panes:[{pts:cut, r:.05}, [-.2, .2, 1.14, 1.8, .06], {pts:cut.map(([x, y]) => [-x, y]).reverse(), r:.05}]},
    build(b) {
      const at = along([-.59, .18], -52);
      stand(b, at, [0, .42], 1.04, {color:ice});
      slabs(b, at, [-.02, .4], [1.04, 1.25], [-.27, -.08], {name:'dials', color:ice});
      LIGHTS.forEach(([text, color, bind], j) => {
        const u = -.187 + (j > 2)*.035, v = .062 - j%3*.056;
        b.lamp({on:'dials', at:[u, v], color, bind}); b.label({on:'dials', at:[u, v - .022], text, h:.0125, color:INK, back:'#bdd6dc'});
      });
      switches(b, 'desk', [-.153, -.006], [.104, .164]);
      b.block({name:'black', on:'dials', at:[.113, 0], size:[.182, .182, .004], color:0x1d1b19, gloss:.3});
      b.gauge({on:'dials', at:[-.06, 0], r:.066, rim:ice, major:15});
      const look = dials(true, C.dark);
      for (const [kind, u, lines] of [['duplex', -.045, ['紅—總風', '白—軔管']], ['cylinder', .045, ['白—軔缸']]]) {
        b.gauge({...look[kind], name:'', on:'black', at:[u, -.012], r:.036});
        lines.forEach((text, j) => b.label({on:'black', at:[u, .079 - j*.0155], text, h:.0125}));
      }
      slabs(b, at, [.2, .35], [1.25, 1.375], [-.26, -.1], {name:'top', color:ice});
      b.gauge({...look.amps, name:'負載', on:'top', r:.05});
      b.label({on:'desk', at:[.042, .066], text:'S400 型柴電機車', h:.0125, color:'#e0d3b2', back:'#33291f', glow:.2});
      throttle(b, at, .21, .925, {up:70, plate:0xcfe0e3, ink:INK, color:C.black, show:[.115, 1.012]});
      handle(b, {bind:'reverser', at:at(.215, .84, 0), face:[at.yaw, 70], deg:[0, 34], arm:.05, grip:.055, color:C.black});
      valves(b, at, [.36, .61], [.6, 1.09], {bay:ice, body:0x7da3ae, u:.47, y:1.05, color:C.black, metal:0x7da3ae});
      hump(b, [-.2, 1.595, .24], -38);
    },
  };

  // ── S200：EMD GL8。駕駛室在車頭最前端，三片大圓角窗直接貼著軌道；淺青內裝、圓肩的錶罩、米白錶面、黃銅把手 ──
  const s200 = {
    ...road, sketch:true, vmax:100, eye:[-.86, 1.42, 1.06],
    colors:{wall:0xb7d3d3, ceil:0xd6e2e1, floor:0x373a38, rear:0xa2c0c1, frame:0x1a1c1d},
    front:{sill:1, bow:.05, panes:[[-1.27, -.34, 1, 1.8, .1], [-.21, .21, 1.08, 1.8, .08], [.34, 1.27, 1, 1.8, .1]]},
    side:{panes:[[.36, .8, 1, 1.7, .03], [.86, 1.3, 1, 1.7, .03]], rim:{w:.034, color:0xb5532a}},
    build(b) {
      const at = along([-.57, .18], -52), teal = 0x4d6f74, look = dials(false, C.brass);
      stand(b, at, [0, .4], 1.02, {color:teal});
      b.plate({name:'cowl', at:at(.17, 1.01, -.24), face:[at.yaw, 0], points:[[-.23, 0], [.23, 0], [.23, .2, .12], [.17, .285, .1], [-.17, .285, .1], [-.23, .2, .12]], d:.17, bevel:.014, step:.12, color:teal});
      meters(b, look, 'cowl', [['speed', -.133, .168, .073], ['duplex', .013, .174, .05], ['cylinder', .138, .174, .05]]);
      b.lamp({on:'cowl', at:[-.165, .055], step:[.066, 0], r:.0095, h:.0135, below:.0235, items:LIGHTS});
      b.gauge({...look.amps, name:'負載', on:'desk', at:[-.138, .02], r:.05});
      throttle(b, at, .2, .92, {plate:0xb08f45, ink:INK, color:C.black, metal:C.brass, arm:.085, grip:.045, r:.02});
      handle(b, {bind:'reverser', at:at(.205, .835, 0), face:[at.yaw, 60], deg:[0, 34], arm:.045, grip:.04, r:.014, color:C.black, metal:C.brass});
      const [x,, z] = at(.45, 0, .06);   // 軔閥自己一根立柱
      b.round({at:[x, 0, z], face:[0, 90], seg:18, color:teal, prof:[[.11, 0], [.11, .02], [.055, .05], [.055, .765], [.07, .78], [.07, .795], [0, .795]]});
      valve(b, at, .45, 1.045, .06, {body:0x35514a, color:C.black, metal:C.brass});
    },
  };

  // ── DHL100：日本製液力機車。引擎罩高到中間兩片窗的下緣，左右外側的窗比較低；淺綠內裝，錶排在前牆中央，左手軔閥、右手主控制器，沒有電流表、看引擎轉速 ──
  const dhl100 = {
    sketch:true, vmax:75, floor:1.5, eye:[-1, 1.5, 1.02], look:{down:8, turn:8, wide:1}, wiper:'emu500',
    colors:{wall:0xa9b998, ceil:0xd5dbc8, floor:0x3b413a, rear:0x94a484, frame:C.rubber},
    shell:{w:2.8, h:2.2, depth:2.2, corner:.3},
    front:{sill:1, panes:[[-1.32, -.84, 1, 1.68, .13], [-.7, -.14, 1.38, 1.98, .08], [.14, .7, 1.38, 1.98, .08], [.84, 1.32, 1, 1.68, .13]]},
    side:{panes:[[.32, 1.08, 1, 1.74, .02], [1.14, 1.9, 1, 1.74, .02]], rim:{w:.024, color:C.light, gloss:.8}},
    seats:[{at:[-1, 1.75], color:0x2f4a63}, {at:[.9, 1.4], color:0x2f4a63}],
    build(b) {
      hood(b, {half:.74, top:1.3, long:1.25, prow:0, bevel:.05}); railing(b, -1, {long:1.55}); railing(b, 1, {long:1.55});
      for (const side of ['left', 'right']) for (const z of [.7, 1.52]) b.block({on:side, at:[z, 1.37], lift:-.02, size:[.034, .75, .026], color:C.light, gloss:.8});   // 四片拉窗的中梃
      const green = 0x7f9474;
      b.block({name:'dash', at:[-.42, 1.155, 0], size:[.72, .31, .07], r:.012, color:green});
      meters(b, dials(false, C.black), 'dash', [['speed', -.255, -.028, .088], ['rpm', -.068, -.022, .07], ['duplex', .098, -.012, .06], ['cylinder', .255, -.012, .06]], {color:INK, back:'#d9d8c6', h:.0145, gap:.024});
      b.lamp({on:'dash', at:[-.3, .125], step:[.12, 0], r:.009, square:[.062, .025], items:LIGHTS});
      b.block({name:'bench', at:[-.72, .1, .36], face:[0, 90], size:[1.3, .46, .84], r:.03, bevel:.012, color:green});
      // 左手：自閥、單閥各一支立筒
      for (const [bind, x, y, deg, o] of [['brake', -1.13, 1.1, [-58, 0, 26], {arm:.085, grip:.105, r:.0145, hub:.026}], ['independent', -.88, 1.04, [-46, 20], {arm:.06, grip:.07, r:.012, hub:.02}]]) {
        b.round({at:[x, .94, .38], face:[0, 90], seg:18, color:C.brass, gloss:.7, prof:[[.062, 0], [.062, .014], [.036, .03], [.036, y - .99], [.046, y - .98], [.046, y - .955], [0, y - .94]]});
        handle(b, {bind, at:[x, y, .38], face:[0, 90], deg, color:C.black, metal:C.brass, ...o});
      }
      // 右手：主控制器與逆轉把手
      b.block({name:'master', at:[-.66, .94, .38], face:[0, 90], size:[.25, .2, .09], r:.014, bevel:.008, color:C.iron, gloss:.3});
      b.lever({type:'throttle', on:'master', at:[-.045, 0], kind:'tilt', grip:'ball', deg:[-30, 32], len:.13, plate:[.07, .17], marks:[[0, '停'], [.5, '4'], [1, '8']]});
      b.lever({type:'reverser', on:'master', at:[.07, 0], kind:'tilt', grip:'ball', deg:[0, -24], len:.075, plate:[.05, .15]});
    },
  };

  // ── R200：歐洲製新車。依臺鐵 113 年兩份監造出國報告的駕駛室與操縱台照片：L 形黑色台面、三片螢幕，
  // 左手一組軔機（紅色橫握把自閥、黑球長桿單閥），右手圓頭主控制器，右翼兩只圓錶、防護無線電與三欄圓鈕。小字與刻度的細節是示意 ──
  const r200 = {
    vmax:110, floor:1.6, eye:[-.44, 1.5, 1.34], look:{down:11, turn:7, wide:1}, wiper:'emu800',
    colors:{wall:0xe4e6e6, ceil:0xd9dcdd, floor:0x3c4144, rear:0xcfd2d2, desk:0x24272a, panel:0x1a1d20, brow:0x3a3f43, shelf:0x2b2f32, kick:0x1f2224, frame:C.black, front:0xc9cdcf},
    shell:{w:2.9, h:2.25, depth:2.3, lean:3, corner:.3},
    front:{sill:1, tilt:15, bow:.12, panes:[{pts:[[-1.24, 1.04], [1.24, 1.04], [1.13, 1.86], [-1.13, 1.86]], r:.05}], rim:{w:.07, h:.014, color:C.black}},
    side:{panes:[{pts:[[.5, 1.05], [.88, 1.05], [.88, 1.72], [.66, 1.72]], r:.03}, [.94, 1.36, 1.05, 1.72, .03]], rim:{w:.034, color:C.black}},
    desk:{x:-.44, w:1.0, y:1, top:[.29, 3], panel:[.27, 62], brow:[.05, .02], wings:{R:[56, .6]}, bend:.15, gloss:.25},
    seats:[{at:[-.44, 2.05], color:0x3d4148}, {at:[1.0, 1.95], color:0x3d4148}],
    build(b) {
      const dark = 0x24282b, top = (u, v, text) => b.label({on:'top', at:[u, v], text, h:.0085});
      // 三片螢幕：行車調度無線電、ATP（深藍框）、機車監控（四周一圈軟鍵）與下面兩排小燈
      panel(b, 'talk', [-.345, 0], [.262, .246], {color:dark}); b.screen({on:'talk', at:[0, .022], size:[.216, .162], draw:talk, hz:2, edge:.004, d:.004});
      for (const u of [-.03, 0, .03]) b.key({on:'talk', at:[u, -.096], r:.005, color:C.white}); b.label({on:'talk', at:[0, -.08], text:'背光　電源　自動', h:.0085});
      panel(b, 'atp', [-.07, 0], [.262, .246], {color:dark}); b.screen({on:'atp', at:[0, .012], size:[.2, .15], draw:dmi, hz:10, edge:.02, d:.01, frame:0x26324a}); b.block({on:'atp', at:[-.01, -.088], size:[.04, .013, .011], r:.001, step:9, color:C.light});
      panel(b, 'lcms', [.22, .022], [.29, .206], {color:0x1e2a35});
      b.print({on:'lcms', size:[.276, .192], glow:.55, draw(c, w, h) {
        c.strokeStyle = '#dfe6ea'; c.lineWidth = 1; const key = (x, y, t) => { c.beginPath(); c.roundRect(x - 6.5, y - 5.5, 13, 11, 2); c.stroke(); if (t) mark(c, t, x, y + .5, 6, {color:'#dfe6ea'}); };
        for (let j = 0; j < 10; j++) { key(40 + j*22, 10, ['⏻', '', 'i', '', '', '', '', '☼', '◐', '↔'][j]); key(40 + j*22, h - 10, String((j + 1)%10)); }
        for (let j = 0; j < 6; j++) { key(13, 32 + j*25.6, 'F' + (j + 1)); key(w - 13, 32 + j*25.6, ['C', '◂', '▸', '▴', '▾', 'E'][j]); }
      }});
      b.screen({on:'lcms', size:[.206, .148], draw:lcms, hz:6, edge:.003, d:.003});
      panel(b, 'strip', [.22, -.109], [.29, .046], {color:C.black});
      for (let j = 0; j < 24; j++) if (j !== 19 && j !== 20) b.print({on:'strip', at:[-.115 + j%12*.0185, j < 12 ? .009 : -.009], size:[.013, .013], glow:.5, draw(c, w, h) { c.lineWidth = .8; c.strokeStyle = '#7d868a'; c.strokeRect(1, 1, w - 2, h - 2); }});
      [['brake', C.white], ['emergency', C.red]].forEach(([bind, color], j) => b.lamp({on:'strip', at:[.0145 + j*.0185, -.009], square:[.011, .011], color, bind})); b.key({on:'strip', at:[.125, .004], kind:'rotary', r:.008, color:C.black});
      // 軔機：左邊紅色橫握把是自閥，右邊黑球長桿是單閥，中間一塊刻度板
      b.block({name:'unit', on:'top', at:[-.35, -.012], size:[.15, .2, .026], r:.006, color:C.black, gloss:.3});
      b.print({on:'unit', at:[0, .022], size:[.128, .128], glow:.5, draw(c, w, h) {
        c.lineWidth = 1.4; c.strokeStyle = '#e8e8e2'; c.strokeRect(1, 1, w - 2, h - 2);
        ['運轉', '最小', '常用', '全緊軔', '抑制', '緊急'].forEach((t, j) => { const y = 24 + j*18; line(c, 4, y, 12, y, 1, '#e8e8e2'); mark(c, t, 15, y, 8, {align:'left', color:j > 4 ? '#ff6a5a' : '#e8e8e2'}); });
        ['緩解', '', '單軔', '', '', '全緊'].forEach((t, j) => { const y = 24 + j*18; line(c, w - 12, y, w - 4, y, 1, '#e8e8e2'); mark(c, t, w - 15, y, 8, {align:'right'}); }); mark(c, '自動', 24, 10, 8); mark(c, '單獨', w - 24, 10, 8);
      }});
      b.lever({type:'auto', on:'top', at:[-.446, -.012], low:0, kind:'tilt', grip:'bar', deg:[-30, 22, 38], len:.085, wide:.095, plate:[.03, .15], color:C.red, marks:[]});
      b.lever({type:'independent', on:'top', at:[-.258, -.012], low:0, kind:'tilt', grip:'ball', deg:[-26, 30], len:.14, plate:[.026, .15], color:C.black, stem:0xb79a5a, marks:[]});
      for (const u of [-.446, -.258]) b.put(turned([[0, 0], [.036, 0], [.036, .018], [0, .018]], 26), b.spot('top', [u, -.012]).multiply(new b.T.Matrix4().makeRotationY(Math.PI/2).setPosition(-.009, 0, 0)), 0xcfc8b2, {gloss:.4});
      // 上緣一排白圈轉鈕，兩顆大鈕
      [['後端', undefined], ['前燈', 'lights'], ['暗光', 'high'], ['雨刷', 'wiper'], ['室燈', 'cabin']].forEach(([text, bind], j) => { dialed(b, 'top', [-.205 + j*.066, .1], {r:.0125, bind}); top(-.205 + j*.066, .066, text); });
      b.key({on:'top', at:[-.185, .02], r:.0165, color:C.red, bind:'ack'}); top(-.185, -.009, 'ATP確認'); b.key({on:'top', at:[-.185, -.048], r:.0125, color:C.blue, bind:'call'}); top(-.185, -.073, '通話');
      // 主控制器：黑色弧面，左邊刻出力 0 到 8，右邊刻定速 0 到 110；往司機拉是加
      const R = .056, hub = [.09, -.03], deg = [-40, 34], side = new b.T.Matrix4().makeRotationY(Math.PI/2);
      b.block({on:'top', at:hub, size:[.145, .14, .004], r:.004, color:C.black, gloss:.3});
      b.lever({type:'power', on:'top', at:hub, low:0, kind:'tilt', grip:'pistol', cone:true, deg, len:.165, plate:[.03, .11], color:C.black, marks:[]});
      for (const x of [-.062, .016]) b.put(turned([[0, 0], [R, 0], [R, .046], [0, .046]], 36), b.spot('top', hub).multiply(side.clone().setPosition(x, 0, 0)), C.black, {gloss:.35});
      for (let j = 0; j <= 8; j++) {
        b.faces.scale = b.spot('top', hub).multiply(new b.T.Matrix4().makeRotationX(mix(...deg, j/8)*RAD));
        for (const k of [-1, 1]) { b.notch(j/8, {on:'scale', at:[k*.039, 0], lift:R}); b.print({on:'scale', at:[k*.039, 0], lift:R + .0006, size:[.044, .0085], glow:.55, draw(c, w, h) { const l = 5 + j; box(c, k < 0 ? w - l - 2 : 2, h/2 - 1.6, l, 3.2, '#f0f0ea', 0); mark(c, k < 0 ? j || '怠' : [0, 5, 25, 35, 45, 60, 75, 100, 110][j], k < 0 ? 12 : w - 11, h*.54, 7.4); }}); }
      }
      top(.09, -.112, '主控制器　出力　km/h');
      b.lever({type:'reverser', on:'top', at:[.27, -.02], len:.07}); b.lever({on:'top', at:[.35, .05], grip:'ball', bind:'horn', deg:[0, 18], len:.05, plate:[.044, .044], marks:[]}); top(.35, .018, '汽笛');
      // 右翼：兩只黑面圓錶、防護無線電與紅蘑菇、三欄圓鈕
      const wing = (name, u, w) => panel(b, name, [u, .0], [w, .246], {on:'panelR', color:0x2f3336});
      wing('air', -.25, .1); black(b, 'air', [0, -.008], {r:.032, gap:.053});
      wing('mid', -.07, .24); alarm(b, {on:'mid', at:[-.03, .055]}, 1.2); b.key({on:'mid', at:[.06, -.058], kind:'mushroom', r:.021}); b.lamp({on:'mid', at:[-.085, -.03], step:[.032, 0], r:.0075, h:.0085, below:.0165, items:[['車門', C.green, 'closed'], ['切電', C.white, 'cut'], ['警示', C.amber, 'warn']]}); b.key({on:'mid', at:[-.06, -.085], kind:'rotary', r:.012, color:C.black});
      wing('keys', .17, .2);
      [[C.black, C.red, C.yellow], [C.black, C.green, C.red], [C.black, C.light, C.light], [C.yellow, C.light, C.light]].forEach((row, j) => row.forEach((color, k) => ringed(b, 'keys', [-.055 + k*.055, .085 - j*.047], color, {r:.0115, rim:color === C.black ? C.steel : C.white}))); b.key({on:'keys', at:[-.03, -.1], step:[.05, 0], kind:'rotary', r:.01, items:[[], []]});
      mic(b, 'shelf', [.4, .0], .2);
      for (const u of [.1, .2]) b.round({on:'topR', at:[u, -.02], seg:24, color:C.rubber, prof:[[.04, 0], [.04, .002], [.034, .002], [.032, .0005], [0, .0005]]});
      // 窗上緣：深灰沖孔板與圓形出風口、遮陽簾
      b.block({name:'head', at:[0, 2.03, .6], face:[0, -58], size:[2.5, .36, .03], r:.01, color:0x59616a, gloss:.15});
      for (const u of [-1.02, -.78, .78, 1.02]) b.round({on:'head', at:[u, .02], seg:20, color:0x0e1011, prof:[[.05, 0], [.05, .004], [.042, .006], [.038, .001], [0, .001]]});
      b.block({at:[0, 1.87, .5], size:[2.2, .05, .05], r:.02, color:C.rubber});
      b.block({name:'aside', at:[1.08, 0, .62], face:[0, 90], size:[.7, .86, .98], r:.02, color:0x2a2d30});
    },
  };

  window.DriveCab.add({r20, r100, r150, r180, r200, s200, s400, dhl100});
})();
