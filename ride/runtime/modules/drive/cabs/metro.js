// 捷運：北捷高運量五款、高雄捷運、機場捷運兩款。
// 版型與配置照公開照片，尺寸、刻度與螢幕內容都是遊戲設定；標 sketch 的沒有駕駛台照片，配置是推想。
(() => {
  'use strict';
  const {C, mark, line, box, slab, outline, rect, turned, pipe, fill, shape, vert, quad, clamp} = window.DriveCabParts;
  const RAD = Math.PI/180, TAU = Math.PI*2, INK = '#1a1c1e', KEY = 0xe2e0d6;
  const list = (n, f) => Array.from({length:n}, (_, j) => f(j));

  // ── 螢幕。單位毫米 ──
  const RED = '#ff5a45', AMBER = '#ffb23a', GREEN = '#3fd38a', BLUE = '#5fb6ff', PALE = '#8fa6b3';
  const kmh = s => Math.abs(s.v)*3.6, allow = s => s.safety.allowKmh ?? s.limit.now, over = s => kmh(s) > allow(s) + 1, shut = s => s.doors === 'closed';
  const far = m => m >= 1000 ? (m/1000).toFixed(1) + ' km' : Math.max(0, Math.round(m/10)*10) + ' m';
  // 現在的出力 [名稱, 幾成, 顏色]。保安與輔助煞車時把手沒有動，要另外判斷
  const effort = ({input:i, notch, safety:{penalty, brake}}) => i.emergency || penalty === 'emergency' ? ['緊急煞車', 1, RED] : penalty ? ['保安煞車', 1, RED] : brake > i.brake ? ['輔助煞車', brake, AMBER]
    : i.brake > 0 ? ['煞車 ' + notch.label, i.brake, AMBER] : i.power > 0 ? ['牽引 ' + notch.label, i.power, BLUE] : ['惰行', 0, BLUE];
  const dot = (c, x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = color; c.fill(); };
  const bar = (c, x, y, w, h, k, color, back = '#1d2a32') => { box(c, x, y, w, h, back, .6); box(c, x, y, Math.max(.1, w*clamp(k)), h, color, .6); };
  const title = (c, w, u, left, right, back = '#17324a') => { box(c, 0, 0, w, u*1.8, back, 0); mark(c, left, u*.6, u*.95, u*1.05, {align:'left'}); mark(c, right, w - u*.6, u*.95, u*1.05, {align:'right'}); };

  // 圓弧刻度、中央數字的速度錶。lcd：數字放在灰綠的液晶窗裡
  const speedo = ({max = 90, lit = '#f2b33d', lcd} = {}) => (c, s, w) => {
    const R = w/2, v = kmh(s), color = over(s) ? RED : lit, spot = (x, r) => { const t = (135 + 270*clamp(x/max))*RAD; return [Math.cos(t)*R*r, Math.sin(t)*R*r]; };
    c.translate(R, R);
    for (let x = 0; x <= max; x += 1.5) line(c, ...spot(x, .83), ...spot(x, .95), R*.024, x <= v ? color : '#4b5357');
    for (let x = 0; x <= max; x += 10) mark(c, x, ...spot(x, .69), R*.145);
    if (allow(s) < max) line(c, ...spot(allow(s), .78), ...spot(allow(s), 1), R*.05, '#ff4a3a');
    if (lcd) {
      box(c, -R*.4, -R*.27, R*.8, R*.5, '#8fa08a', 1); mark(c, Math.round(v), 0, -R*.01, R*.5, {color:'#141a14', weight:700});
      mark(c, '實際速度', 0, R*.4, R*.13); mark(c, 'Kph', 0, R*.56, R*.12);
    } else { mark(c, Math.round(v), 0, -R*.02, R*.56, {color, weight:700}); mark(c, 'km/h', 0, R*.4, R*.15); }
  };
  const centred = draw => (c, s, w, h) => { c.translate((w - h)/2, 0); draw(c, s, h); };
  // 點矩陣字幕：畫好字再蓋一層格子
  const matrix = (color, read = s => s.leg.to || '—') => (c, s, w, h) => {
    mark(c, read(s), w/2, h*.54, h*.74, {color, weight:700, max:w*.94});
    for (let x = 0; x < w; x += 1.7) line(c, x, 0, x, h, .45, 'rgba(6,8,9,.55)');
    for (let y = 0; y < h; y += 1.7) line(c, 0, y, w, y, .45, 'rgba(6,8,9,.55)');
  };
  // 列車監控：車門、出力、氣壓。light 是淺色畫面
  const monitor = (cars, light) => (c, s, w, h) => {
    const u = h/12, W = w - u*1.2, d = W/cars, ink = light ? '#1c2a30' : '#e8eef0', track = light ? '#7f9294' : '#1d2a32', [name, k, tint] = effort(s);
    if (light) box(c, 0, 0, w, h, '#a9b9ba', 0);
    title(c, w, u, '列車監控', shut(s) ? '車門關妥' : '車門開啟', light ? '#4f6d78' : undefined);
    for (let j = 0; j < cars; j++) {
      const x = u*.6 + j*d;
      box(c, x + .8, u*2.4, d - 1.6, u*2.9, light ? '#6f8a94' : '#24414f', 1); mark(c, j + 1, x + d/2, u*3.55, u*1.5);
      box(c, x + d*.22, u*4.6, d*.56, u*.4, shut(s) ? GREEN : AMBER, .4);
    }
    mark(c, name, u*.6, u*6.5, u*1.15, {align:'left', color:ink}); bar(c, u*.6, u*7.3, W, u*.75, k, tint, track);
    [['總風', s.pressure.main, 1000, '#35b37a'], ['軔缸', s.pressure.cylinder, 500, '#e39a2a']].forEach(([text, kPa, top, color], j) => {
      const y = u*(9.2 + j*1.6);
      mark(c, text, u*.6, y, u*1.05, {align:'left', color:ink}); bar(c, u*3.4, y - u*.4, w - u*8.6, u*.8, kPa/top, color, track); mark(c, Math.round(kPa), w - u*.6, y, u*1.05, {align:'right', color:ink});
    });
  };
  // 到站資訊
  const next = (c, s, w, h) => {
    const u = h/12, a = u*1.6, z = w - a, x = a + (z - a)*clamp(1 - s.toStop/1500), y = u*9.6;
    title(c, w, u, '到站資訊', '');
    mark(c, '下一站', w/2, u*3, u*1.05, {color:PALE}); mark(c, s.leg.to || '—', w/2, u*5, u*2.1, {color:'#ffd86b', max:w - u*1.4}); mark(c, far(s.toStop), w/2, u*7.3, u*1.5);
    line(c, a, y, z, y, u*.22, '#5b7480'); line(c, a, y, x, y, u*.3, '#ffd86b'); dot(c, a, y, u*.35, '#e8eef0'); dot(c, z, y, u*.35, '#e8eef0'); dot(c, x, y, u*.5, '#ffd86b');
  };
  const note = (first, second, color) => (c, s, w, h) => { mark(c, first, w/2, h*.32, h*.24, {color}); mark(c, second, w/2, h*.7, h*.24, {color:'#62e39a'}); };

  // ── 零件 ──
  const flat = color => (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); };
  const sign = (b, {back = '#f0ede2', ...o}) => b.label({h:.011, back, color:INK, glow:.35, ...o});
  // 沒有字的燈 {綁定:顏色}，沒有字的圓鈕 [顏色, …]
  const lights = (b, o, set) => b.lamp({...o, items:Object.entries(set).map(([bind, color]) => [null, color, bind])});
  const buttons = (b, o, colors) => b.key({...o, items:colors.map(color => [null, color])});
  // 方鍵的矩陣：每一格是顏色，或 [字, 顏色]
  function pad(b, {on, at:[u, v], rows, step:[p, q] = [.025, .024], size:[w, h] = [.02, .018]}) {
    rows.forEach((row, j) => row.forEach((k, i) => {
      const [text, color] = Array.isArray(k) ? k : [null, k], at = [u + (i - (row.length - 1)/2)*p, v - (j - (rows.length - 1)/2)*q];
      const part = b.button(b.place({on, at}), {text, r:h/2, high:.006, deep:.003});
      b.block({on, at, size:[w, h, .006], r:0, bevel:.0018, color, gloss:.25, glow:.22, part});
      if (text) b.label({on, at, lift:.0064, text, h:Math.min(h*.55, w*.9/[...text].length), color:INK, glow:.15, part});
    }));
  }
  const grid = (wide, tall, color = KEY) => list(tall, () => list(wide, () => color));
  // 方板挖一個圓孔，孔底是螢幕
  function dial(b, {r, size, ring = C.dark, draw, ...o}) {
    const s = shape(), d = .006, edge = outline(rect(...size), .008), hole = list(32, j => { const x = Math.cos(-j/32*TAU), y = Math.sin(-j/32*TAU); return [r*x, r*y, -x, -y]; });
    for (const [x, y] of [...edge, ...hole]) vert(s, x, y, d, 0, 0, 1);
    s.i = fill(b.T, edge, [hole]);
    for (const loop of [edge, hole]) {
      const at = loop.map(([x, y, nx, ny]) => [vert(s, x, y, 0, nx, ny, 0), vert(s, x, y, d, nx, ny, 0)]);
      at.forEach((p, j) => { const q = at[(j + 1)%at.length]; quad(s, p[0], q[0], q[1], p[1]); });
    }
    b.put(s, b.place(o), C.black, {gloss:.3});
    b.round({...o, prof:[[r + .007, d], [r + .005, d + .004], [r, d + .003], [r, d - .003]], seg:32, color:ring, gloss:.7});
    b.screen({...o, size:[2*r, 2*r], edge:0, back:'#0d1012', draw, hz:12});
  }
  // 黃黑斜紋，沿著長的那一邊排
  const hazard = (c, w, h) => {
    const long = Math.max(w, h), t = Math.min(w, h);
    flat('#d9a51e')(c, w, h); c.fillStyle = INK;
    for (let x = -t; x < long; x += t*1.5) { c.beginPath(); for (const [a, e] of [[x, t], [x + t*.75, t], [x + t*1.5, 0], [x + t*.75, 0]]) w > h ? c.lineTo(a, e) : c.lineTo(e, a); c.fill(); }
  };
  // 台面：前緣削角的厚板，蓋住套件的台面，零件都擺在 deck 上。z 是前緣
  function deck(b, {x = -.885, w = 1.05, z = .6, deep = .3, thick = .06, cut:[l, r] = [.07, .09], gloss = .1}) {
    const k = w/2, g = deep/2, y = b.spec.eye[1] - .447;
    b.plate({name:'deck', at:[x, y - thick, z - g], face:[0, 90], points:[[l - k, -g], [k - r, -g], [k, r - g], [k, g], [-k, g], [-k, l - g]], r:.008, d:thick, bevel:.006, color:b.spec.colors.desk, gloss});
  }
  // 中央逃生門的縫，給 color 就加一塊門板
  function hatch(b, half, color) {
    const {sill} = b.spec.front, top = 1.96, seam = {r:0, step:9, color:C.black};
    for (const [y0, y1] of [[.03, sill], [sill, top]]) for (const k of [-half, half]) b.block({on:'front', at:[k, (y0 + y1)/2], size:[.014, y1 - y0, .006], ...seam});
    b.block({on:'front', at:[0, top], size:[2*half + .014, .014, .006], ...seam});
    if (color) b.block({on:'front', at:[0, (sill + top)/2 + .01], size:[2*half - .08, top - sill - .1, .014], r:.02, color, gloss:.1});
  }
  // 逃生門上的操作說明
  const exit = (b, {head = '#2f7d5b', color = '#fff', text = '緊急出口', ...o} = {}) => b.print({on:'front', at:[-.15, 1.47], size:[.22, .19], lift:.016, r:.004, glow:.12, ...o, draw(c, w, h) {
    flat('#eeebe0')(c, w, h); box(c, 0, 0, w, h*.26, head, 0); mark(c, text, w/2, h*.14, h*.15, {color});
    for (let j = 0; j < 4; j++) { const x = w*(.05 + j*.235); box(c, x, h*.34, w*.2, h*.38, '#c9cdc4', 1); mark(c, j + 1, x + w*.1, h*.53, h*.2, {color:'#54605a'}); line(c, x + w*.02, h*.82, x + w*.18, h*.82, h*.03, '#6a6f6c'); }
  }});
  // 在一個面上再傾幾度，登記成新的面
  const tilted = (b, name, o, deg) => { b.faces[name] = b.place(o).multiply(new b.T.Matrix4().makeRotationX(deg*RAD)); };
  // 斜放在台面上的通訊盤，screen 是 [寬, 高, 中心多高]
  function radio(b, {at, size:[w, h] = [.2, .2], color, trim, lift = .026, tip = 14, screen:[sw, sh, y], draw}) {
    tilted(b, 'base', {on:'deck', at, lift}, tip);
    b.block({name:'radio', on:'base', lift:-.09, size:[w, h, .09], r:.01, bevel:.004, color, gloss:.25});
    if (trim) b.print({on:'radio', size:[w - .012, h - .012], glow:.4, draw(c, W, H) { c.lineWidth = .9; c.strokeStyle = trim; c.beginPath(); c.roundRect(1, 1, W - 2, H - 2, 6); c.stroke(); }});
    b.screen({on:'radio', at:[0, y], size:[sw, sh], edge:.008, d:.004, draw, hz:2});
  }
  function extinguisher(b, [x, y, z]) {
    b.round({at:[x, y, z], face:[0, 90], prof:[[.05, 0], [.055, .02], [.055, .36], [.03, .42], [.018, .44], [.018, .47], [0, .47]], seg:14, color:C.red, gloss:.5});
    b.block({at:[x, y + .47, z - .01], size:[.03, .035, .06], color:C.black});
    sign(b, {at:[x, y + .2, z + .0555], text:'滅火器', h:.02});
  }

  // 主控把手，轉軸在台面下 low。實車往前推是牽引、往司機拉是煞車。deg：牽引到底、常用煞車到底、緊急。hold 是握把：{ends, r, grip, color}
  function handle(b, {deg:[go, stop, full] = [-18, 20, 30], low, lift = 0, hold, ...o}) {
    const {T} = b, hub = b.place({...o, lift:lift - low}), part = b.part(hub, 'x', ({input:i}) => i.emergency ? full : i.brake > 0 ? stop*i.brake : go*i.power), angle = p => p < -1 ? full : p < 0 ? -p*stop : p*go;
    b.grab(part, hub, {type:'master', bind:'master', kind:'tilt', marks:[[1, '牽引'], [0, '惰行'], [-1, '煞車'], [-1.2, '緊急']], deg:[0, go], brake:[0, stop, full], angle, ...hold});
    return {hub, angle, at:(x, y, z, tip = 0) => new T.Matrix4().makeRotationX(tip*RAD).setPosition(x, y, z), put:(s, m, color, gloss) => b.put(s, hub.clone().multiply(m), color, {gloss, part})};
  }
  // 北捷與高捷：弧形座、彎鋼臂，圓握把順著行進方向躺著
  function master(b, {wide = .1, slot = .02, r = .0175, len = .13, grip = C.black, cap = C.steel, ribs, scale = true, ...o}) {
    const {T} = b, R = .1, low = .055, top = R + .06, x = slot - .03, {hub, angle, at, put} = handle(b, {...o, low, hold:{grip:'bar', color:grip, r, ends:[[[x, -len*.55, top], [x, len*.55, top]]]}}), end = Math.acos(low/R);
    const arc = list(9, j => end*(1 - j/4)).map(a => [R*Math.sin(a), R*Math.cos(a) - low]), side = new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)).setPosition(-wide/2, 0, low);
    b.put(slab(T, outline(arc, .03, 1), wide, .004), hub.clone().multiply(side), C.black, {gloss:.3});
    if (scale) {
      const v = p => -angle(p)*RAD*R, last = v(1) + .007;
      b.faces.gate = (u, v) => hub.clone().multiply(at(0, 0, 0, -v/R/RAD)).multiply(at(u, 0, R));   // 弧面，v 是沿著弧走多遠
      for (let y = v(-1.2) - .007; y < last; y += .011) b.print({on:'gate', at:[slot, y + .0055], size:[.016, .0114], draw:flat('#050606')});
      for (const p of [1, .75, .5, .25, 0, -1/6, -1/3, -.5, -2/3, -5/6, -1, -1.2]) { b.notch(p, {on:'gate', at:[slot - .017, v(p)]}); b.print({on:'gate', at:[slot - .017, v(p)], size:[p ? .011 : .016, .0016], glow:.6, draw:flat(p < -1 ? RED : '#e8e8e2')}); }
      for (const [text, p, h] of [['POWER', .7, .0072], ['BRAKE', -.62, .0072], ['↓', -.95, .009]]) { if (h < .009) b.notch(Math.sign(p), {on:'gate', at:[slot - .048, v(p)]}); b.label({on:'gate', at:[slot - .048, v(p)], text, h}); }
    }
    const ring = ribs ? list(7, j => .006 + j*len*.13).flatMap(z => [[r, z], [r, z + .009], [r - .0025, z + .0105], [r - .0025, z + .0145]]) : [[r, .0025]];
    put(pipe([[slot, 0, R - .012], [slot, 0, R + .025], [x, 0, top - .018], [x, 0, top]], .0075, 7, .014), at(0, 0, 0), C.steel, .85);
    put(turned([[0, 0], [r - .0025, 0], ...ring, [r, len], [0, len]], 16), at(x, -len*.55, top, -90), grip, .4);
    put(turned([[r + .0012, 0], [r + .0012, .012], [r - .004, .016], [0, .016]], 16), at(x, len*.45, top, -90), cap, .85);
    put(turned([[.0075, 0], [.0075, .0014], [0, .0014]], 10), at(x, -len*.55, top, 90), C.steel, .8);
  }

  // ── 北捷高運量共通：司機在左、中央逃生門、米白內牆、黑台面 ──
  const taipei = ({colors, desk, ...o}) => ({
    vmax:90, floor:1.15, eye:[-.86, 1.38, 1], look:{down:10}, seats:[{at:[-.86, 1.36]}], shell:{w:2.9, h:2.06, depth:1.8, corner:.22}, ...o,
    colors:{wall:0xd8cfba, ceil:0xdedacd, floor:0x37393a, desk:0x141517, panel:0x1a1c1e, brow:0x17181a, kick:0xcdc4ae, frame:C.rubber, ...colors},
    desk:{x:-.885, z:.5, w:1.05, top:[.16, 3], ...desk},
  });
  const DOOR = 0xddd5c2;
  const posts = (x0, x1, y1 = 1.75) => [x0, x1].map(x => ({on:'front', pts:[[x, 1.12, .07], [x, y1, .07]]}));
  // 台面上兩塊彩色鍵盤
  function tiles(b, left, right) {
    const [K, Y, B, G, O] = [KEY, 0xc79a36, 0x5d93a8, 0x7f9b83, 0xb8653a], o = {on:'deck', step:[.032, .026], size:[.027, .021]};
    pad(b, {...o, at:left, rows:[[K, B, K, Y], [O, K, G, K], [K, Y, K, B]]});
    pad(b, {...o, at:right, rows:[[O, K], [K, G], [Y, K]]});
  }

  // 淡水信義線：三折的儀表板、紅字站名盒、小圓錶、琥珀大數字
  const c301 = taipei({
    wiper:'c371', desk:{w:.6, wings:{L:[24, .165], R:[24, .2]}},
    front:{sill:1.02, bow:.05, panes:[[-1.34, -.45, 1.04, 1.86, .06], [.45, 1.34, 1.04, 1.86, .06]], rim:{w:.034, h:.014}},
    side:{panes:[[.16, .78, 1.02, 1.74, .06]]}, rails:posts(-1.395, -.405),
    build(b) {
      hatch(b, .35, DOOR); exit(b); deck(b, {x:-.87, w:1.08, z:.7, deep:.38, cut:[.1, .12]});
      b.screen({on:'panel', at:[-.235, .042], size:[.19, .062], edge:.009, d:.006, back:'#1a0807', draw:matrix('#ff4632'), hz:2});
      b.gauge({on:'panel', at:[-.062, .035], r:.05, unit:'bar', max:10, major:2, minor:4, name:'軔缸', hands:[['cylinder', '#15181a']]});
      b.screen({on:'panel', at:[.118, .032], size:[.205, .1], edge:.01, d:.006, hz:12, draw(c, s, w, h) {
        const color = over(s) ? RED : AMBER, x = w*(.06 + .88*clamp(allow(s)/90));
        mark(c, Math.round(kmh(s)), w*.62, h*.45, h*.78, {align:'right', color, weight:700}); mark(c, 'km/h', w*.66, h*.68, h*.18, {align:'left', color:AMBER}); mark(c, '允許 ' + Math.round(allow(s)), w*.66, h*.28, h*.16, {align:'left'});
        bar(c, w*.06, h*.88, w*.88, h*.05, kmh(s)/90, color); line(c, x, h*.84, x, h*.97, h*.02, RED);
      }});
      b.print({on:'panel', at:[0, -.092], size:[.7, .014], glow:.3, draw:hazard}); b.print({on:'panel', at:[.295, .092], size:[.1, .011], glow:.3, draw:hazard});
      sign(b, {on:'panel', at:[-.287, -.036], size:[.088, .046], text:'限速手動', h:.015, back:'#d3a127'}); sign(b, {on:'panel', at:[-.187, -.036], size:[.088, .046], text:'車門切離', h:.015, back:'#4c8199'});
      lights(b, {on:'panel', at:[.262, .05], step:[0, -.045], r:.011}, {closed:C.green, power:C.white, brake:C.amber});
      lights(b, {on:'panel', at:[.322, .05], step:[0, -.045], r:.011}, {on:C.white, warn:C.amber, emergency:C.red});
      b.gauge({on:'panelL', at:[0, -.02], r:.05, dark:true, rim:C.black, unit:'bar', max:12, major:4, minor:4, name:'總風', hands:[['main', '#ff4a3a']]});
      lights(b, {on:'panelL', at:[-.06, .066], step:[.12, 0]}, {closed:C.green, service:C.red});
      b.key({on:'panelR', at:[-.09, .08], step:[.047, 0], r:.012, h:.011, items:[['頭燈', KEY], ['室燈', KEY]]}); b.key({on:'panelR', at:[-.09, .03], step:[.047, 0], r:.012, h:.011, items:[['左門', KEY], ['右門', KEY]]});
      tiles(b, [-.19, .075], [.03, .075]);
      b.key({on:'deck', at:[-.41, .07], kind:'mushroom', r:.013}); pad(b, {on:'deck', at:[-.345, .05], rows:grid(2, 2)});
      b.key({on:'deck', at:[.17, .1], kind:'key', r:.012, h:.011, text:'總開關'}); b.key({on:'deck', at:[.27, .1], kind:'rotary', r:.016, h:.011, text:'模式'});
      master(b, {on:'deck', at:[.415, .07], lift:.014});
    },
  });

  // 板南線：左氣壓錶、中間大圓速度錶、右邊兩排指示燈
  const c321 = taipei({
    wiper:'c321',
    front:{sill:1.02, tilt:3, bow:.08, panes:[{pts:[[-1.35, 1.04], [-.45, 1.04], [-.45, 1.86], [-1.25, 1.86]], r:.1}, {pts:[[.45, 1.04], [1.35, 1.04], [1.25, 1.86], [.45, 1.86]], r:.1}], rim:{w:.03, h:.014}},
    side:{panes:[[.2, .8, 1.02, 1.72, .08]]}, rails:posts(-1.4, -.405),
    build(b) {
      hatch(b, .35, DOOR); exit(b); deck(b, {cut:[.05, .1]});
      b.gauge({on:'panel', at:[-.385, .01], r:.062, dark:true, rim:C.chrome, unit:'bar', max:10, major:2, minor:4, name:'總風 軔缸', hands:[['main', '#ff5a3c'], ['cylinder', '#f1f1ea']]});
      sign(b, {on:'panel', at:[-.385, -.085], text:'氣壓', h:.013});
      for (const x of [-.215, .082]) b.block({on:'panel', at:[x, 0], size:[.004, .19, .003], r:0, color:C.steel, gloss:.8});
      dial(b, {on:'panel', at:[-.067, 0], r:.092, size:[.21, .205], ring:C.chrome, draw:speedo()});
      b.lamp({on:'panel', at:[.135, .06], step:[.063, 0], r:.0115, h:.0125, items:[['電源', C.green, 'on'], ['關門', C.green, 'closed'], ['牽引', C.blue, 'power'], ['煞車', C.amber, 'brake'], ['緊急', C.red, 'emergency']]});
      b.lamp({on:'panel', at:[.135, -.018], step:[.063, 0], r:.0115, h:.0125, items:[['電軔', C.green, 'electric'], ['確認', C.white, 'ack'], ['限速', C.yellow, 'warn'], ['保安', C.red, 'service'], ['低壓', C.red, 'air']]});
      const Y = 0xc79a36, plate = {on:'deck', r:.004, color:0x0f1011};
      b.block({...plate, name:'keys', at:[-.27, .055], size:[.2, .11, .004]});
      pad(b, {on:'keys', at:[0, 0], step:[.046, .033], size:[.04, .026], rows:[[['車頭', KEY], ['車內', KEY], ['廣播', KEY], ['復歸', 0xb5392e]], [['行控', KEY], ['車站', KEY], ['對講', KEY], ['音量', KEY]], [['選擇', Y], ['左門', Y], ['右門', Y], ['確認', Y]]]});
      b.block({...plate, name:'switches', at:[-.03, .06], size:[.17, .1, .004]});
      b.key({on:'switches', at:[-.053, .02], step:[.053, 0], kind:'toggle', h:.0125, items:[['頭燈', 0, 'lights'], ['遠光', 0, 'high'], ['室燈', 0, 'cabin']]});
      b.key({on:'deck', at:[.13, .03], kind:'key', r:.012, h:.011, text:'主控'}); b.key({on:'deck', at:[.24, .05], kind:'rotary', r:.016, h:.011, text:'模式'});
      b.phone({on:'deck', at:[-.46, -.03], turn:4, cord:.02}); extinguisher(b, [.44, .5, .065]);
      master(b, {on:'deck', at:[.445, .05]});
    },
  });

  // 板南線早期車：米色大氣壓錶、綠字站名盒、黑底指針速度錶，粗圓角門框
  const c341 = taipei({
    sketch:true, wiper:'c321', desk:{panel:[.22, 66], brow:[.055, .036]},
    front:{sill:1.02, bow:.06, panes:[[-1.35, -.46, 1.04, 1.84, .13], [.46, 1.35, 1.04, 1.84, .13]], rim:{w:.045, h:.022}},
    side:{panes:[[.18, .8, 1.02, 1.72, .12]], rim:{w:.045, h:.022}}, rails:posts(-1.415, -.415, 1.6),
    pipes:[{on:'front', pts:[[-.365, .05, .012], [-.365, 1.94, .012], [.365, 1.94, .012], [.365, .05, .012]], r:.022, bend:.16, seg:7, color:C.rubber, gloss:.25}],
    build(b) {
      exit(b, {at:[-.13, 1.47], lift:.004}); deck(b, {cut:[.12, .12]});
      b.gauge({on:'panel', at:[-.405, -.004], r:.075, rim:C.black, unit:'bar', max:10, major:2, minor:4, name:'總風 軔缸', hands:[['main', '#b3261e'], ['cylinder', '#15181a']]});
      b.screen({on:'panel', at:[-.24, .058], size:[.115, .042], edge:.008, d:.006, back:'#061008', draw:matrix('#46f08a'), hz:2});
      b.gauge({on:'panel', at:[-.065, -.006], r:.088, dark:true, rim:C.dark, major:10, minor:2, name:'', unit:'', hands:[['limit', '#ff4a3a'], ['speed', '#f4f4ee']]});
      b.screen({on:'panel', at:[-.065, -.058], size:[.052, .026], edge:0, lift:.003, hz:12, draw(c, s, w, h) { mark(c, Math.round(kmh(s)), w/2, h*.54, h*.95, {color:over(s) ? RED : '#7ff0b0', weight:700}); }});
      b.screen({on:'panel', at:[.142, -.004], size:[.18, .135], draw:next, hz:3});
      lights(b, {on:'panel', at:[.275, .066], step:[.036, 0], r:.008}, {closed:C.green, power:C.blue, brake:C.amber, emergency:C.red, on:C.white});
      lights(b, {on:'panel', at:[.275, .034], step:[.036, 0], r:.008}, {electric:C.green, ack:C.white, warn:C.amber, service:C.red, air:C.red});
      tiles(b, [-.17, .06], [.06, .06]);
      b.key({on:'deck', at:[-.33, .04], kind:'mushroom', r:.018, text:'緊急停車', h:.011, below:.046}); b.phone({on:'deck', at:[-.46, -.03], turn:4, cord:.02});
      b.key({on:'deck', at:[.18, .04], kind:'key', r:.012, h:.011, text:'總開關'}); b.key({on:'deck', at:[.28, .04], kind:'rotary', r:.016, h:.011, text:'模式'});
      extinguisher(b, [.5, .5, .065]);
      master(b, {on:'deck', at:[.445, .05]});
    },
  });

  // 松山新店、中和新蘆線：左邊列車監控螢幕，中間號誌面板連圓速度錶，右邊白底氣壓錶
  const c371 = taipei({
    wiper:'c371',
    front:{sill:1.0, tilt:2, bow:.06, panes:[[-1.37, -.44, 1.02, 1.93, .015], [.44, 1.37, 1.02, 1.93, .015]], rim:{w:.04, h:.016}},
    side:{panes:[[.17, .8, 1.0, 1.78, .03]]}, rails:posts(-1.425, -.385),
    build(b) {
      hatch(b, .35, DOOR); exit(b, {head:'#e2b021', color:INK, text:'← 緊急出口'}); deck(b, {});
      b.screen({on:'panel', at:[-.345, -.004], size:[.235, .165], edge:.014, d:.008, draw:monitor(6, true), hz:4});
      const board = {on:'panel', r:.006, color:0x141618, gloss:.3}, small = {on:'atc', size:[.021, .016], step:[.026, .021]};
      b.block({...board, name:'atc', at:[.035, -.012], size:[.37, .17, .005]}); b.screws({on:'atc', at:[[-.176, .076], [.176, .076], [-.176, -.076], [.176, -.076]]});
      pad(b, {...small, at:[-.104, .052], rows:grid(5, 2)}); pad(b, {...small, at:[-.143, .006], rows:grid(2, 1)});
      b.screen({on:'atc', at:[-.1, -.02], size:[.135, .016], edge:0, back:'#2a0b0a', draw:matrix('#ff5a3c', s => '下一站 ' + (s.leg.to || '—')), hz:2});
      for (const [x, text] of [[-.147, '000'], [-.1, '052'], [-.055, '06']]) { b.block({on:'atc', at:[x, -.056], size:[.036, .028, .006], r:.002, color:C.black}); b.label({on:'atc', at:[x, -.056], lift:.0064, text, h:.012, glow:.4}); }
      dial(b, {on:'atc', at:[.098, -.003], r:.07, size:[.158, .158], draw:speedo({lit:'#e8e4d2', lcd:true})});
      b.block({...board, name:'air', at:[.33, -.008], size:[.152, .152, .006]});
      b.gauge({on:'air', r:.058, rim:C.black, unit:'bar', max:12, major:2, minor:4, name:'氣壓', zones:[[0, 5, '#c0302a'], [5, 7, '#d98a14'], [7, 9.5, '#2b8a4e'], [9.5, 12, '#c0302a']], hands:[['main', '#c3211d'], ['cylinder', '#c98a10']]});
      lights(b, {on:'panel', at:[-.03, .091]}, {emergency:C.red}); sign(b, {on:'panel', at:[.02, .091], text:'緊急煞車'});
      lights(b, {on:'panel', at:[.295, .091], step:[.075, 0]}, {closed:C.green, electric:C.green});
      radio(b, {at:[-.215, 0], color:0x17191b, trim:'#d9dcd6', screen:[.115, .075, .035], draw:next});
      pad(b, {on:'radio', at:[-.02, -.035], rows:grid(4, 2), step:[.025, .021], size:[.02, .016]}); buttons(b, {on:'radio', at:[.072, -.02], step:[0, -.03], kind:'rotary', r:.009}, [C.coal, C.coal]);
      b.key({on:'deck', at:[-.365, .085], kind:'mushroom', r:.013}); pad(b, {on:'deck', at:[-.365, .02], rows:grid(2, 2)}); b.phone({on:'deck', at:[-.465, -.035], cord:.02});
      b.print({on:'deck', at:[.12, .05], size:[.12, .075], glow:.2, draw(c, w, h) { flat('#e0a31d')(c, w, h); mark(c, '注意事項', w/2, h*.2, h*.22, {color:INK}); [.92, .8, .9, .6].forEach((k, j) => line(c, w*.08, h*(.42 + j*.14), w*k, h*(.42 + j*.14), h*.035, '#5a430f')); }});
      b.key({on:'deck', at:[-.03, .05], kind:'key', r:.012, h:.011, text:'總開關'}); b.key({on:'deck', at:[.28, .05], kind:'rotary', r:.018, h:.011, text:'模式選擇器'});
      master(b, {on:'deck', at:[.43, .05]});
    },
  });

  // 淡水信義、松山新店線：三片並排的液晶、兩側燈柱、掛在左端的話筒，灰框通訊盤
  const c381 = taipei({
    wiper:'c381', desk:{brow:[.06, .034], panel:[.22, 72]}, colors:{panel:0x24272a, desk:0x1a1c1e},
    front:{sill:1.0, tilt:6, bow:.14, panes:[{pts:[[-1.36, 1.02], [-.43, 1.02], [-.43, 1.92], [-1.33, 1.92, .26]], r:.08}, {pts:[[.43, 1.02], [1.36, 1.02], [1.33, 1.92, .26], [.43, 1.92]], r:.08}], rim:{w:.034, h:.016}},
    side:{panes:[[.32, .92, 1.0, 1.74, .14]]}, rails:posts(-1.41, -.385),
    build(b) {
      hatch(b, .34); b.block({name:'ramp', on:'front', at:[0, 1.5], size:[.5, .8, .05], r:.03, color:0xe0d9c7});
      exit(b, {on:'ramp', at:[-.16, 0], size:[.16, .18], lift:.0008, head:'#1f7a4f'});
      for (const x of [-.215, .215]) { b.block({name:'grab', on:'ramp', at:[x, -.24], size:[.034, .22, .03], r:.01, color:C.black}); b.print({on:'grab', size:[.03, .2], r:.006, glow:.2, draw:hazard}); }
      deck(b, {thick:.12});
      b.print({on:'panel', at:[0, .1], size:[.8, .009], draw(c, w, h) { for (let x = 2; x < w; x += 5) box(c, x, 0, 2.6, h, '#050606', 1); }});
      [[monitor(6), 4], [centred(speedo()), 12], [next, 3]].forEach(([draw, hz], j) => {
        b.screen({on:'panel', at:[-.225 + j*.225, .002], size:[.195, .15], edge:.011, d:.007, back:'#0d161b', draw, hz});
        b.print({on:'panel', at:[-.225 + j*.225, -.094], size:[.16, .007], glow:.5, draw(c, w, h) { for (let k = 0; k < 8; k++) box(c, k*20 + 2, 0, 15, h, k === 1 ? '#4fc58a' : '#39434a', 1); }});
      });
      lights(b, {on:'panel', at:[-.375, .066], step:[0, -.044], r:.011}, {closed:C.green, electric:C.white, power:C.blue, brake:C.amber});
      lights(b, {on:'panel', at:[.375, .066], step:[0, -.044], r:.011}, {emergency:C.red, warn:C.amber, ack:C.white});
      const [Y, O, R] = [0xd0a02c, 0xc9742a, 0xb4392c];
      radio(b, {at:[-.27, 0], size:[.24, .2], color:0x8c9194, screen:[.13, .065, .045], draw:note('車隊無線電', '待機', '#8fd6ff')});
      pad(b, {on:'radio', at:[-.03, -.035], step:[.03, .024], size:[.026, .019], rows:[[Y, Y, Y, Y, O], [O, Y, Y, O, R]]}); buttons(b, {on:'radio', at:[.09, .045], step:[0, -.055], kind:'rotary', r:.011}, [C.coal, C.coal]);
      b.block({name:'switches', on:'deck', at:[.03, .04], size:[.2, .15, .005], r:.005, color:0x26292c});
      b.key({on:'switches', at:[-.06, .048], step:[.06, 0], kind:'toggle', h:.0115, items:[['頭燈', 0, 'lights'], ['遠光', 0, 'high'], ['室燈', 0, 'cabin']]});
      b.key({on:'switches', at:[-.06, -.026], kind:'key', r:.011, h:.0115, text:'總開關'}); b.key({on:'switches', at:[0, -.026], kind:'rotary', r:.015, h:.0115, text:'模式'}); b.key({on:'switches', at:[.06, -.026], r:.014, h:.0115, color:C.red, text:'復歸'});
      b.phone({on:'panel', at:[-.47, .01], cord:.1});
      b.block({on:'deck', at:[.435, .02], size:[.15, .22, .018], r:.015, color:0x7b8083, gloss:.3});
      master(b, {on:'deck', at:[.435, .05], lift:.018, ribs:true, cap:C.chrome});
    },
  });

  // 高雄捷運：灰台面、中央大螢幕、左邊燈與旋鈕、右邊上下兩只圓錶，灰色圓握把
  const kaohsiung = {
    vmax:90, floor:1.13, eye:[-.86, 1.38, 1], look:{down:10}, wiper:'krtc-siemens', seats:[{at:[-.86, 1.36], color:0x7c2a2c}],
    colors:{wall:0xdcdacf, ceil:0xe3e2d9, floor:0x3b3e3f, desk:0x4d5654, panel:0x3f4846, brow:0x59625f, kick:0x59625f, frame:0x15181a},
    shell:{w:2.88, h:2.05, depth:1.8, corner:.24}, desk:{x:-.885, z:.5, w:1.05, top:[.16, 3], panel:[.23, 68], brow:[.03, .03]},
    front:{sill:1.03, tilt:8, bow:.1, panes:[{pts:[[-1.35, 1.06], [-.43, 1.05], [-.43, 1.95], [-1.22, 1.86]], r:.05}, {pts:[[.43, 1.05], [1.35, 1.06], [1.22, 1.86], [.43, 1.95]], r:.05}], rim:{w:.022, h:.012}},
    side:{panes:[[.5, 1.1, 1.06, 1.74, .06]]}, rails:posts(-1.4, -.39),
    build(b) {
      hatch(b, .35, 0xe4e2d8); exit(b, {at:[-.18, 1.47], size:[.18, .2], head:'#2c8a72'}); deck(b, {cut:[.03, .1], gloss:.16});
      b.block({name:'side', on:'panel', at:[-.405, 0], size:[.205, .212, .004], r:.004, color:0x4a5452, gloss:.2}); b.screws({on:'side', at:[[-.093, .097], [.093, .097], [-.093, -.097], [.093, -.097]]});
      b.lamp({on:'side', at:[-.069, .07], step:[.046, 0], r:.0125, h:.0115, items:[['緊急', C.red, 'emergency'], ['限速', C.amber, 'warn'], ['關門', C.white, 'closed'], ['煞車', C.amber, 'brake']]});
      b.key({on:'side', at:[-.069, .006], step:[.046, 0], r:.0125, h:.0115, items:[['復歸', C.amber], ['左門', C.black], ['右門', C.black], ['確認', 0x2f6fd0]]});
      b.key({on:'side', at:[-.055, -.06], step:[.055, 0], r:.012, h:.0115, kind:'rotary', items:[['頭燈', C.black], ['室燈', C.black], ['雨刷', C.black]]});
      b.screen({on:'panel', at:[-.1, -.016], size:[.32, .168], edge:.016, d:.006, frame:0x1a2126, back:'#0c161d', hz:12, draw(c, s, w, h) {
        const x = w*.57, W = w*.4, u = h/12, [name, k, tint] = effort(s), {targetKmh:goal, targetDist:near} = s.safety, row = (text, y, size, color) => mark(c, text, x, u*y, u*size, {align:'left', color, max:W});
        row('允許速度', 1.5, 1.1, PALE); row(Math.round(allow(s)) + ' km/h', 3.3, 1.8); row(goal == null ? '前方無限制' : '目標 ' + goal + '・' + far(near ?? 0), 5.2, 1.15, '#ffd86b');
        row(name, 7.3, 1.25, tint); bar(c, x, u*8.2, W, u*.8, k, tint); row(shut(s) ? '車門關閉' : '車門開啟', 10.4, 1.25, shut(s) ? GREEN : AMBER);
        c.translate(0, h*.02); speedo()(c, s, h);
      }});
      b.lamp({on:'panel', at:[-.163, .097], step:[.018, 0], square:[.012, .008], items:['closed', 'power', 'electric', 'brake', 'warn', 'ack', 'service', 'emergency'].map((bind, j) => [null, j < 4 ? C.amber : C.red, bind])});
      const small = {on:'panel', r:.041, dark:true, rim:C.black, unit:'bar', minor:4};
      b.gauge({...small, at:[.148, .053], max:12, major:4, name:'總風', hands:[['main', '#f1f1ea']]}); b.gauge({...small, at:[.148, -.055], max:6, major:2, name:'軔缸', hands:[['cylinder', '#ff6a4a']]});
      b.screen({on:'panel', at:[.3, .035], size:[.14, .105], edge:.01, d:.006, draw:next, hz:3});
      b.block({name:'set', on:'deck', at:[-.33, .055], size:[.25, .125, .006], r:.004, color:0x9a9d96, gloss:.35});
      b.screen({on:'set', at:[-.012, 0], size:[.12, .08], edge:.004, d:.003, frame:0x2a2f2f, back:'#23302f', draw:note('車載電話', '待機', '#b9d8c4'), hz:1});
      pad(b, {on:'set', at:[.082, 0], step:[.03, .027], size:[.026, .018], rows:[[0xc98a24], [0xc98a24], [0xc2622a], [0xb23a34]]}); buttons(b, {on:'set', at:[-.1, .035], step:[0, -.04], r:.009}, [C.black, C.black]);
      b.key({on:'deck', at:[-.42, -.045], r:.017, color:0xd9c21f}); buttons(b, {on:'deck', at:[-.365, -.045], step:[.045, 0], r:.013}, [KEY, KEY, KEY, KEY]);
      b.key({on:'deck', at:[-.12, .075], kind:'mushroom', r:.014}); b.key({on:'deck', at:[-.125, .008], r:.015, color:C.red}); buttons(b, {on:'deck', at:[-.06, .03], step:[.004, -.042], r:.015}, [0x1d3a30, 0x1d3a30]);
      b.round({on:'deck', at:[.03, .065], prof:[[.018, 0], [.016, .008], [0, .013]], color:C.chrome, gloss:1});
      sign(b, {on:'deck', at:[.14, .085], size:[.14, .02], text:'保安切離須先通報行控'}); sign(b, {on:'deck', at:[.15, .02], size:[.17, .034], text:'限速手動 25 km/h 以下', h:.013});
      b.block({on:'deck', at:[.06, -.12], size:[.4, .018, .012], r:.006, bevel:.005, color:0x59625f});
      b.print({on:'deck', at:[.345, .045], size:[.07, .15], glow:.6, draw(c, w, h) { for (const [text, y] of [['牽引', .1], ['惰行', .4], ['煞車', .68], ['緊急', .92]]) mark(c, text, w*.38, h*y, 12, {color:y > .9 ? '#ff8a78' : '#eef0ea'}); wedges(c, w, h, '#eef0ea'); }});
      b.key({on:'deck', at:[.487, -.02], r:.015, color:C.red});
      for (const [z, cord] of [[.245, .2], [.345, .4]]) b.phone({on:'left', at:[z, 1.42], cord});
      master(b, {on:'deck', at:[.43, .055], wide:.034, slot:0, scale:false, grip:0x6a6f73, r:.019, len:.14});
      for (const [p, v] of [[1, .105], [0, .06], [-1, .018]]) b.notch(p, {on:'deck', at:[.337, v]});
    },
  };
  // 標示牌上的出力楔形：上牽引、下煞車
  function wedges(c, w, h, color) {
    c.fillStyle = color;
    for (const [a, z] of [[.38, .04], [.48, .84]]) { c.beginPath(); c.moveTo(w*.95, h*a); c.lineTo(w*.95, h*z); c.lineTo(w*.73, h*z); c.fill(); }
  }

  // ── 機場捷運：兩型同一種台子。司機在右、中門有小窗、三片螢幕，右手邊兩支把手 ──
  const lcd = (b, x, w, draw, hz = 4) => b.screen({on:'panel', at:[x, .01], size:[w, .165], edge:.012, d:.005, frame:0x191b1d, back:'#0d161b', draw, hz});
  // 四周一圈鍵的方螢幕
  function terminal(b, {at, size:[w, h], draw}) {
    b.block({name:'bezel', on:'panel', at, size:[w, h, .006], r:.006, color:0x15161c, gloss:.35});
    b.print({on:'bezel', size:[w - .008, h - .008], glow:.45, draw(c, W, H) {
      const key = (x, y) => { c.lineWidth = .7; c.strokeStyle = '#cfd3d6'; c.strokeRect(x - 4, y - 3.4, 8, 6.8); line(c, x - 1.8, y, x + 1.8, y, .8, '#cfd3d6'); };
      for (let j = 0; j < 10; j++) { key(W*(.1 + j*.089), 6.5); key(W*(.1 + j*.089), H - 6.5); }
      for (let j = 0; j < 7; j++) key(W - 8, H*(.2 + j*.1));
    }});
    b.screen({on:'bezel', at:[-.006, 0], size:[w - .048, h - .05], edge:.003, d:.002, draw, hz:12});
  }
  // 車載號誌畫面：四分之一圓弧的速度、右上是目標速度與距離
  function quarter(c, s, w, h) {
    const v = kmh(s), x = w*.66, y = h*.77, R = h*.66, {targetKmh:goal, targetDist:near, penalty} = s.safety, [name, , color] = effort(s);
    const at = k => (180 + 90*clamp(k/110))*RAD, spot = (k, r) => [x + Math.cos(at(k))*R*r, y + Math.sin(at(k))*R*r], arc = (k, color) => { c.lineWidth = R*.1; c.strokeStyle = color; c.beginPath(); c.arc(x, y, R*.9, at(0), at(k)); c.stroke(); };
    box(c, 0, 0, w, h, '#8d979c', 0); box(c, w*.15, h*.06, w*.62, h*.82, '#1c262c', 1);
    for (let j = 0; j < 4; j++) box(c, w*.02, h*(.08 + j*.2), w*.1, h*.15, j === 1 && s.safety.warn ? '#ffcf3a' : '#cdd3d3', .6);
    arc(110, '#3c4a52'); arc(v, over(s) ? RED : '#e9eef0');
    for (let k = 0; k <= 110; k += 10) { line(c, ...spot(k, .78), ...spot(k, .84), R*.018, '#cfd8dc'); if (k%20 === 0) mark(c, k, ...spot(k, .66), R*.11); }
    line(c, ...spot(allow(s), .82), ...spot(allow(s), 1), R*.05, '#ff4a3a');
    dot(c, x, y - R*.02, R*.4, '#0d1418'); mark(c, Math.round(v), x, y - R*.1, R*.4, {color:over(s) ? RED : '#fff', weight:700}); mark(c, 'km/h', x, y + R*.13, R*.1);
    box(c, w*.81, h*.06, w*.17, h*.5, '#23549a', 1); dot(c, w*.895, h*.17, w*.055, penalty ? RED : '#e8c23a');
    if (goal != null) { mark(c, goal, w*.895, h*.36, h*.13); mark(c, far(near ?? 0), w*.895, h*.48, h*.07, {max:w*.16}); }
    box(c, w*.02, h*.9, w*.96, h*.085, penalty ? '#b3322a' : '#2b373d', .6); mark(c, name, w*.05, h*.945, h*.07, {align:'left', color:penalty ? '#fff' : color});
  }
  // 右手邊的箱：左邊圓頭是模式，右邊扁握把是主控
  function twins(b, at) {
    const {T} = b, slot = {on:'stand', size:[.018, .15], r:.004, draw:flat('#050606')}, plate = {on:'stand', size:[.052, .15], glow:.45};
    b.block({name:'stand', on:'deck', at, size:[.285, .26, .014], r:.006, color:0x1c1e20, gloss:.18});
    b.print({...plate, at:[-.118, .02], draw(c, w, h) { flat('#eceae1')(c, w, h); ['自動', '手動', '限速', '切離', '關'].forEach((text, j) => { const y = h*(.12 + j*.19); mark(c, text, w*.42, y, 10.5, {color:INK}); line(c, w*.8, y, w, y, 1, INK); }); }});
    b.print({...plate, at:[.012, .02], draw(c, w, h) { flat('#eceae1')(c, w, h); wedges(c, w, h, INK); for (const [text, y] of [['牽引', .12], ['惰行', .43], ['煞車', .7], ['緊急', .93]]) mark(c, text, w*.36, h*y, 10.5, {color:y > .9 ? '#b3261e' : INK}); }});
    b.print({...slot, at:[-.074, .02]}); b.print({...slot, at:[.056, .02]});
    b.print({on:'stand', at:[-.05, -.095], size:[.07, .045], glow:.35, draw:flat('#f0ede2')}); b.key({on:'stand', at:[-.05, -.095], kind:'key', r:.011});
    const mode = b.place({on:'stand', at:[-.074, .02], lift:-.05}).multiply(new T.Matrix4().makeRotationX(-10*RAD));
    b.put(turned([[.007, .04], [.011, .13], [0, .13]], 10), mode, C.steel, {gloss:.85});
    b.put(turned([[0, .122], [.013, .125], [.021, .134], [.0225, .143], [.02, .154], [.012, .162], [0, .164]], 14), mode, C.black, {gloss:.55});
    const {put, at:to} = handle(b, {on:'stand', at:[.056, .02], deg:[-20, 20, 32], low:.05, hold:{grip:'block', color:C.black, r:.02, ends:[[[.026, 0, .115], [.026, 0, .195]]],
      spots:[[1, .12], [0, .43], [-1, .7], [-1.2, .93]].map(([p, y]) => [p, [-.044, .15*(.5 - y), .05]])}});
    put(pipe([[0, 0, .04], [0, 0, .08], [.026, 0, .125]], .009, 7, .02), to(0, 0, 0), C.black, .4);
    put(slab(T, outline(rect(.036, .105), .017, 4), .03, .009), to(.026, .015, .152, 90), C.black, .5);
  }
  const airport = ({colors, build, ...o}) => ({
    vmax:110, floor:1.133, eye:[.8, 1.38, 1.02], look:{down:10}, wiper:'tymc-commuter', seats:[{at:[.8, 1.38]}], ...o,
    colors:{wall:0xe2dfd3, ceil:0xe9e8e0, floor:0x54595a, desk:0x141517, panel:0x1d2022, brow:0x17181a, kick:0x1a1c1e, frame:C.rubber, ...colors},
    shell:{w:2.84, h:2.05, depth:1.85, corner:.26}, desk:{x:.83, z:.53, w:1.08, top:[.17, 3], panel:[.225, 70], brow:[.04, .02]},
    front:{sill:.99, tilt:9, bow:.15, rim:{w:.03, h:.014}, panes:[
      {pts:[[-1.27, 1.12], [-.54, 1.02], [-.43, 1.5], [-.43, 1.94], [-1.15, 1.8, .22]], r:.06}, [-.13, .13, 1.2, 1.72, .06], {pts:[[.54, 1.02], [1.27, 1.12], [1.15, 1.8, .22], [.43, 1.94], [.43, 1.5]], r:.06}]},
    side:{panes:[[.36, 1.0, 1.04, 1.72, .08]]},
    build(b) {
      hatch(b, .3); deck(b, {x:.83, w:1.08, z:.62, deep:.31, cut:[.06, .03]}); twins(b, [.295, .015]);
      // 逃生門的紅拉桿與箭頭
      b.print({on:'front', at:[.06, 1.085], size:[.13, .05], glow:.1, draw(c, w, h) { c.lineWidth = h*.24; c.strokeStyle = c.fillStyle = '#c23a30'; c.beginPath(); c.arc(w*.42, h*1.5, h*1.15, -2.3, -.85); c.stroke(); c.beginPath(); c.moveTo(w*.98, h*.95); c.lineTo(w*.92, h*.2); c.lineTo(w*.68, h*.72); c.fill(); }});
      b.round({on:'front', at:[.05, 1.0], prof:[[.032, 0], [.032, .006], [0, .006]], color:C.black}); b.pipe({on:'front', pts:[[.05, 1.0, .004], [.05, 1.0, .05], [-.04, .985, .09]], r:.011, seg:7, color:C.red, gloss:.4});
      b.block({name:'chest', on:'right', at:[.37, 1.5], size:[.12, .34, .035], r:.008, color:0xf0efe9});
      build(b);
    },
  });
  const [SKY, LEAF, GOLD, FLAME, LEMON] = [0x2f78c8, 0x2f9a6a, 0xd0a02c, 0xd0862a, 0xd9c21f];
  const air = {dark:true, rim:C.black, unit:'bar', max:12, minor:4, hands:[['main', '#e8c23a'], ['cylinder', '#ff5a3c']]};
  const comms = {size:[.22, .2], tip:5, lift:.012, color:0x17181a}, square = {on:'radio', step:[.036, .03], size:[.018, .014]};

  // 普通車：螢幕下面掛白色標示牌，右邊一列綠燈，氣壓錶在窗柱上，銀灰話筒
  const airportlocal = airport({build(b) {
    lcd(b, -.375, .215, (c, s, w, h) => {
      const u = h/12, W = (w - u*1.2)/3;
      title(c, w, u, '通訊', '待機');
      ['行控', '車站', '對講', '車內', '車外', '廣播', '音量', '測試', '返回'].forEach((text, j) => { const x = u*.8 + j%3*W, y = u*(2.6 + (j/3 | 0)*3.1); box(c, x, y, W - u*.4, u*2.6, '#1f3d4d', 1); mark(c, text, x + W/2 - u*.2, y + u*1.35, u*1.2); });
    }, 1);
    terminal(b, {at:[-.112, .008], size:[.226, .19], draw:quarter}); lcd(b, .115, .2, monitor(4));
    for (const [x, text] of [[-.112, '行車'], [.115, '車輛']]) sign(b, {on:'panel', at:[x, -.0965], size:[.05, .014], text, h:.012});
    lights(b, {on:'panel', at:[.325, .072], step:[0, -.044], r:.012}, {closed:C.green, power:C.green, electric:C.green, brake:C.amber});
    lights(b, {on:'panel', at:[.37, .072], step:[0, -.044], r:.008}, {on:C.green, warn:C.amber, emergency:C.red});
    b.block({name:'plate', on:'front', at:[.385, 1.29], size:[.125, .17, .05], r:.008, color:0xe5e2d6}); b.screws({on:'plate', at:[[-.05, .072], [.05, .072], [-.05, -.072], [.05, -.072]]});
    b.gauge({...air, on:'plate', at:[0, .01], r:.042, major:4});
    radio(b, {...comms, at:[-.1, 0], screen:[.125, .08, .035], draw:next}); pad(b, {...square, at:[.09, .036], rows:grid(1, 3, FLAME)}); pad(b, {...square, at:[.01, -.03], rows:grid(3, 1, FLAME)});
    b.key({on:'deck', at:[-.265, .08], kind:'mushroom', r:.015}); buttons(b, {on:'deck', at:[-.3, .02], step:[.045, .008], r:.012}, [SKY, SKY]); buttons(b, {on:'deck', at:[-.285, -.025], step:[.045, .008], r:.012}, [LEAF, GOLD]);
    buttons(b, {on:'deck', at:[.04, .02], step:[.04, .008], r:.012}, [GOLD, LEAF]); b.key({on:'deck', at:[.115, .075], r:.018, color:LEMON});
    tilted(b, 'cradle', {on:'deck', at:[-.45, -.045], lift:.004, turn:-10}, 6); b.phone({on:'cradle', cord:.02, color:0x9aa0a3});
    b.block({name:'handy', on:'deck', at:[-.405, .095], size:[.17, .055, .03], r:.008, color:0x1a1c1e}); pad(b, {on:'handy', at:[.042, 0], step:[.015, .011], size:[.012, .008], rows:grid(5, 4, 0x3c4043)});
    b.print({on:'handy', at:[-.045, 0], size:[.056, .036], glow:.9, draw(c, w, h) { flat('#4d79a8')(c, w, h); mark(c, '車隊', w/2, h*.3, h*.3); mark(c, 'CH 1', w/2, h*.7, h*.34); }});
    lights(b, {on:'chest', at:[-.032, .12], step:[.032, 0], r:.009}, {on:C.green, closed:C.green, open:C.amber}); lights(b, {on:'chest', at:[-.032, .03], step:[.032, 0], r:.009}, {power:C.green, electric:C.green, air:C.red});
  }});

  // 直達車：台左白板圓錶，方螢幕上兩顆紅燈，藍灰台面一排彩色圓鈕，黑話筒平放，右邊黃扶手
  const airportexpress = airport({
    colors:{wall:0xdfe2e4, ceil:0xe9ebec, desk:0x59626c, panel:0x1b1f24, brow:0x1b1f24, kick:0x3a4149},
    rails:[{on:'right', pts:[[.19, 1.0, .05], [.31, 1.8, .05]], color:0xe2a51c, gloss:.35}],
    build(b) {
      b.block({name:'plate', on:'panel', at:[-.47, .012], size:[.125, .15, .008], r:.01, color:0xe8e7e0}); b.gauge({...air, on:'plate', at:[0, .006], r:.048, major:2});
      lcd(b, -.293, .19, monitor(5)); terminal(b, {at:[-.082, -.01], size:[.2, .168], draw:centred(speedo({max:110, lit:'#e9eef0'}))}); lcd(b, .125, .18, next);
      lights(b, {on:'panel', at:[-.117, .088], step:[.07, 0], r:.0095}, {service:C.red, emergency:C.red});
      for (const [x, text] of [[-.159, '保安煞車'], [-.005, '緊急煞車']]) sign(b, {on:'panel', at:[x, .088], text, h:.0105, pad:.2});
      for (const x of [.029, .221]) b.block({on:'panel', at:[x, .02], size:[.008, .03, .008], r:0, color:KEY});
      b.block({name:'strip', on:'deck', at:[-.13, .1], size:[.56, .042, .004], r:.006, color:0x17191c});
      buttons(b, {on:'strip', at:[-.23, 0], step:[.042, 0], r:.0115}, [SKY, SKY, KEY, GOLD, KEY, LEAF, LEAF, 0x85898b]); b.key({on:'strip', at:[.108, 0], kind:'rotary', r:.013}); buttons(b, {on:'strip', at:[.152, 0], step:[.042, 0], r:.0115}, [LEAF, GOLD, KEY]);
      b.key({on:'deck', at:[-.45, .095], kind:'mushroom', r:.016});
      radio(b, {...comms, at:[-.13, -.035], screen:[.12, .075, .035], draw:note('車載通訊', '行控待機', '#8fd6ff')}); pad(b, {...square, at:[.085, .036], rows:grid(1, 3, FLAME)});
      tilted(b, 'cradle', {on:'deck', at:[-.42, -.045], lift:.004, turn:-12}, 4); b.phone({on:'cradle', cord:.02});
      lights(b, {on:'chest', at:[-.032, .1], step:[.032, 0], r:.009}, {on:C.green, closed:C.green, open:C.amber}); buttons(b, {on:'chest', at:[-.032, 0], step:[.032, 0], r:.009}, [C.black, LEAF, GOLD]);
    },
  });

  window.DriveCab.add({c301, c321, c341, c371, c381, kaohsiung, airportlocal, airportexpress});
})();
