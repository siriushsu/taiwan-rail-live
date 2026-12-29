// 自製列車的駕駛室：照機務段挑的台形、儀表、錶面、把手、椅子、配色、燈色與小物，配上車頭的外形，組成跟現有車款一樣的規格物件。
// 選項的清單在 rail-3d/train-spec.js 的 CAB；cabId(d) 把一列車變成 'own:' + JSON，cab-kit.js 遇到這種 id 才載入這個檔。
(() => {
  'use strict';
  const {C, slab, turned, outline, rect, ball, dome, mark, line, box, clamp, mix} = window.DriveCabParts;
  const RAD = Math.PI/180, hex = s => parseInt(s.slice(1), 16);
  // 顏色往黑（k<0）或往白（k>0）調
  const tint = (c, k) => [16, 8, 0].reduce((n, q) => n | Math.round(mix(c >> q & 255, k < 0 ? 0 : 255, Math.abs(k))) << q, 0);
  const kmh = s => Math.abs(s.v)*3.6, hms = t => { t = Math.max(0, t || 0)%86400; return [t/3600, t/60%60, t%60].map(x => String(x | 0).padStart(2, '0')).join(':'); };
  const allowed = s => Math.round(s.safety.allowKmh ?? s.limit.now), shut = s => s.doors === 'closed';

  // ── 車頭 → 前窗：sill 窗台高、tilt 後傾、bow 弧度、top 窗頂、half 半寬、r 圓角。w h 是車室的寬高 ──
  const FRONT = {
    flat:{sill:1.03, tilt:4, bow:.04, top:1.8, half:1.17, r:.07},
    round:{sill:1.03, tilt:9, bow:.15, top:1.78, half:1.15, r:.1},
    knee:{sill:1.02, tilt:16, bow:.1, top:1.76, half:1.15, r:.06},
    brow:{sill:1.03, tilt:25, bow:.1, top:1.76, half:1.16, r:.08},
    rake:{sill:.98, tilt:34, bow:.2, top:1.7, half:1.14, r:.12},
    arc:{sill:.97, tilt:39, bow:.26, top:1.66, half:1.1, r:.17},
    bubble:{sill:.88, tilt:34, bow:.24, top:1.76, half:1.18, r:.2},
    lounge:{sill:.94, tilt:44, bow:.2, top:1.52, half:.98, r:.14, w:2.36, h:1.74},
    long:{sill:.95, tilt:42, bow:.24, top:1.63, half:1.12, r:.17, w:2.9, h:2},
    short:{sill:.96, tilt:37, bow:.18, top:1.6, half:.84, r:.16, w:2.9, h:2},
  };
  // 台形 → 台面。wings [轉幾度, 多長]，bend 轉角的半徑，top [深, 斜]
  const DESK = {
    flat:{w:1.3, top:[.21, 3], lean:72},
    wrap:{w:.56, wings:[32, .6], bend:.14, top:[.22, 4], lean:65},
    wide:{w:1.02, wings:[42, .44], bend:.3, top:[.27, 3], lean:54, lip:.09},
  };
  const FACE = {black:{dark:true}, white:{paper:'#f2f1ea'}, cream:{paper:'#e6d8b4'}};
  const NEEDLE = {white:'#f4f4ee', amber:'#ffb13d', green:'#7df08c', blue:'#86c6ff'};
  // 夜裡儀表的燈色，cab-parts.js 的 tint 用
  const GLOW = {white:[1, 1, 1], amber:[1.35, .82, .34], green:[.5, 1.3, .55], blue:[.5, .88, 1.5]};
  // 螢幕的配色跟著錶面：黑底、白底、米底是琥珀單色
  const HOT = {white:'#dfe9ee', amber:'#ffb13d', green:'#5fe08a', blue:'#6fc3ff'};
  const theme = ({face, glow}) => face === 'white' ? {bg:'#e8ecee', bar:'#c3ced5', ink:'#14202a', dim:'#566773', track:'#cbd4da', hot:{white:'#2a62a8', amber:'#c97708', green:'#1f8a4c', blue:'#1f6fd0'}[glow], good:'#1f9a55', warn:'#c97708', bad:'#d0342a'}
    : face === 'cream' ? {bg:'#1c1407', bar:'#4a3612', ink:'#ffd58a', dim:'#c1933f', track:'#3a2b10', hot:'#ffb13d', good:'#f0d36a', warn:'#ff9d3a', bad:'#ff6a3c'}
      : {bg:'#070b0e', bar:'#17324a', ink:'#eef3f5', dim:'#8fa6b3', track:'#26313a', hot:HOT[glow], good:'#62e39a', warn:'#ffb547', bad:'#ff5a45'};
  const SIGNAL = {red:'#ff4b3e', stop:'#ff4b3e', yellow:'#ffcf3a', double:'#ffcf3a', green:'#4fe08a', proceed:'#4fe08a'};

  // ── 螢幕畫面，單位毫米。th 是配色 ──
  const said = s => s.safety.penalty ? (s.safety.penalty === 'emergency' ? '緊急煞車' : '常用煞車') : s.safety.warn ? '注意速度' : s.safety.mode === 'restricted' ? '限速運轉' : s.safety.mode === 'isolated' ? '保安隔離' : '監督中';
  function ring(c, s, w, h, {th, max, major = max > 160 ? 50 : 20}) {
    const u = h/12, x = w*.58, y = h*.5, R = Math.min(h*.45, w*.38), v = kmh(s), a = allowed(s), at = k => (140 + 260*clamp(k/max))*RAD, over = v > a + 1;
    const arc = (r, from, to, k, color) => { c.beginPath(); c.arc(x, y, r, at(from), at(to)); c.lineWidth = k; c.strokeStyle = color; c.stroke(); };
    arc(R*.95, 0, max, R*.1, th.track); arc(R*.95, 0, Math.min(a, max), R*.1, over ? th.bad : th.dim); arc(R*.83, 0, v, R*.08, over ? th.bad : th.hot);
    for (let k = 0; k <= max; k += major/2) { const e = at(k), big = k%major === 0, p = big ? .68 : .73; line(c, x + p*R*Math.cos(e), y + p*R*Math.sin(e), x + R*.77*Math.cos(e), y + R*.77*Math.sin(e), R*.02, th.ink); if (big) mark(c, k, x + R*.55*Math.cos(e), y + R*.55*Math.sin(e), R*.13, {color:th.ink}); }
    mark(c, Math.round(v), x, y - R*.02, R*.4, {color:th.ink, weight:700}); mark(c, 'km/h', x, y + R*.27, R*.11, {color:th.dim}); mark(c, s.notch.label || 'N', x, y + R*.68, R*.2, {color:th.hot, weight:700});
    const dist = s.safety.targetDist ?? s.limit.next?.dist, goal = s.safety.targetKmh ?? s.limit.next?.kmh;
    box(c, u*.9, u*1.9, u*.9, u*7, th.track, .5);
    if (dist != null) { const k = clamp(Math.log10(1 + dist/50)/1.62); box(c, u*.9, u*1.9 + u*7*(1 - k), u*.9, u*7*k, th.hot, .5); mark(c, Math.round(dist), u*1.35, u*1, u*.9, {color:th.ink}); mark(c, goal ?? '', u*3, u*8.4, u*1.1, {color:th.warn}); }
    c.beginPath(); c.arc(w - u*1.1, u*1.2, u*.65, 0, 7); c.fillStyle = SIGNAL[s.signal?.aspect] || th.track; c.fill();
    mark(c, said(s), u*.7, h - u*.8, u*.95, {align:'left', color:s.safety.penalty ? th.bad : s.safety.warn ? th.warn : th.dim});
  }
  function cars(c, s, w, h, {th, cars:n = 4}) {
    const u = h/12, m = Math.min(n, 12), d = (w - u*1.4)/m, good = shut(s);
    box(c, 0, 0, w, u*1.8, th.bar, 0); mark(c, '列車狀態', u*.7, u*.95, u, {align:'left', color:th.ink}); mark(c, good ? '車門關妥' : '車門開啟', w - u*.7, u*.95, u, {align:'right', color:good ? th.good : th.warn});
    for (let j = 0; j < m; j++) { const X = u*.7 + j*d, k = Math.min(1.2, d*.1); box(c, X + k/2, u*2.6, d - k, u*2, th.track, j ? .8 : u*.7); mark(c, j + 1, X + d/2, u*3.35, u*.85, {color:th.ink}); box(c, X + d*.2, u*4.1, d*.6, u*.3, good ? th.good : th.warn, .2); }
    [['出力', s.input.power > 0 ? s.input.power : 0, s.input.power > 0 ? s.notch.label : '—', th.hot], ['軔缸', s.pressure.cylinder/500, Math.round(s.pressure.cylinder) + ' kPa', th.warn], ['總風', s.pressure.main/1000, Math.round(s.pressure.main) + ' kPa', th.good]].forEach(([a, k, t, color], j) => {
      const y = u*(6.2 + j*1.95);
      mark(c, a, u*.7, y, u, {align:'left', color:th.dim}); box(c, u*3.4, y - u*.45, w - u*8.9, u*.9, th.track, .5); box(c, u*3.4, y - u*.45, (w - u*8.9)*clamp(k), u*.9, color, .5); mark(c, t, w - u*.7, y, u, {align:'right', color:th.ink});
    });
  }
  function next(c, s, w, h, {th}) {
    const u = h/12, gap = s.late || 0, far = Math.max(0, s.toStop);
    box(c, 0, 0, w, u*1.8, th.bar, 0); mark(c, '下一站', u*.7, u*.95, u, {align:'left', color:th.ink}); mark(c, hms(s.t).slice(0, 5), w - u*.7, u*.95, u, {align:'right', color:th.ink});
    mark(c, s.leg.to || '—', w/2, u*3.7, u*2.4, {color:th.hot, weight:700, max:w - u*1.6});
    // 這一段走到哪裡
    const p = 1 - clamp(far/3000), X = u*1.4, L = w - u*2.8;
    line(c, X, u*6.2, X + L, u*6.2, u*.3, th.track); line(c, X, u*6.2, X + L*p, u*6.2, u*.3, th.hot);
    for (const [k, r, color] of [[0, .42, th.dim], [1, .5, th.ink], [p, .62, th.hot]]) { c.beginPath(); c.arc(X + L*k, u*6.2, u*r, 0, 7); c.fillStyle = color; c.fill(); }
    [['距離', far > 1000 ? (far/1000).toFixed(1) + ' km' : Math.round(far) + ' m'], ['到站', s.due?.arr != null ? hms(s.due.arr).slice(0, 5) : '—'], ['準點', gap > 15 ? `晚 ${Math.round(gap)} 秒` : gap < -15 ? `早 ${Math.round(-gap)} 秒` : '準點']].forEach(([a, t], j) => {
      const x = w*(j + .5)/3; mark(c, a, x, u*8.2, u*.85, {color:th.dim}); mark(c, t, x, u*9.9, u*1.2, {color:j === 2 && gap > 15 ? th.warn : th.ink, max:w/3 - u*.6});
    });
  }
  // 玻璃面板中間那一片：大數字車速、橫的速度帶、四格狀態
  function tape(c, s, w, h, {th, max, major = max > 160 ? 50 : 20}) {
    const u = h/12, v = kmh(s), a = allowed(s), over = v > a + 1, X = u*8.6, L = w - X - u*1.2, at = k => X + L*clamp(k/max);
    mark(c, Math.round(v), u*7.4, u*3.8, u*5.4, {align:'right', color:over ? th.bad : th.ink, weight:700}); mark(c, 'km/h', u*7.3, u*7, u, {align:'right', color:th.dim});
    box(c, X, u*2.3, L, u*1.9, th.track, u*.4); box(c, X, u*2.3, at(v) - X, u*1.9, over ? th.bad : th.hot, u*.4);
    for (let k = 0; k <= max; k += major/2) { const big = k%major === 0; line(c, at(k), u*4.5, at(k), u*(big ? 5.2 : 4.9), u*.09, th.dim); if (big) mark(c, k, at(k), u*5.9, u*.85, {color:th.dim}); }
    if (a < max) { line(c, at(a), u*1.7, at(a), u*4.6, u*.22, th.bad); mark(c, a, at(a), u*1.05, u, {color:th.bad}); }
    [['段位', s.notch.label || 'N', th.hot], ['定速', s.input.holdKmh == null ? '—' : Math.round(s.input.holdKmh), th.ink], ['軔缸', Math.round(s.pressure.cylinder), th.ink], ['保安', said(s), s.safety.warn || s.safety.penalty ? th.bad : th.good]].forEach(([t, k, color], j) => {
      const d = (w - u*2)/4, x = u + d*j; box(c, x + u*.12, u*8.2, d - u*.24, u*3, th.track, u*.35); mark(c, t, x + d/2, u*9, u*.8, {color:th.dim}); mark(c, k, x + d/2, u*10.3, u*1.25, {color, max:d - u*.8, weight:700});
    });
  }

  // ── 共用的小件 ──
  const plateLabel = (b, o, text, h, back = '#c9cdca', ink = '#1c1f21') => { const w = Math.min(.3, h*(1.2 + [...text].reduce((n, x) => n + (x > '\u2e80' ? 1.05 : .62), 0)));
    b.block({...o, size:[w, h*1.9, .003], r:.003, bevel:.001, step:9, color:hex(back), gloss:.7, name:'nameplate'}); b.label({on:'nameplate', at:[0, 0], text, h, color:ink, glow:.25, size:[w*.94, h*1.6]}); };
  const lid = (b, on, [u, v], [w, h], color, name = 'lid') => {   // 鎖螺絲的蓋板
    b.block({on, at:[u, v], size:[w, h, .004], r:.005, bevel:.0014, step:.3, color, gloss:.2, name});
    b.screws({on:name, at:[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [p*(w/2 - .01), q*(h/2 - .01)]), r:.0036});
  };
  const grille = (b, on, at, [w, h]) => b.print({on, at, size:[w, h], r:.008, px:900, glow:.1, draw(c, W, H) { c.fillStyle = '#2a2d2f'; c.fillRect(0, 0, W, H); for (let y = 8; y < H - 4; y += 9) line(c, 8, y, W - 8, y, 4, '#0b0c0d'); } });
  // 照光的方格燈，cols 個一排
  function tiles(b, on, [u, v], items, {cols = 3, w = .044, h = .021} = {}) {
    items.forEach(([text, color, bind], j) => b.lamp({on, at:[u + (j%cols - (cols - 1)/2)*(w + .006), v - (j/cols | 0)*(h + .0065)], square:[w, h], text, color, bind}));
  }
  const STATE = [['車門', C.green, 'closed'], ['牽引', C.white, 'power'], ['軔機', C.amber, 'brake'], ['警示', C.amber, 'warn'], ['確認', C.blue, 'ack'], ['緊急', C.red, 'emergency']];

  // 鵝頸麥克風：座在窗台上，往司機彎
  function mic(b, [x, y, z], way) {
    const pts = [[0, 0, 0], [-.01*way, .07, .015], [.012*way, .13, .055], [.034*way, .15, .1]].map(p => [x + p[0], y + p[1], z + p[2]]);
    b.round({at:[x, y, z], face:[0, 90], seg:14, color:C.black, prof:[[.02, 0], [.02, .008], [.01, .016], [0, .016]]}); b.pipe({pts, r:.0042, bend:.045, seg:6, color:C.rubber, gloss:.3});
    b.put(turned([[.006, 0], [.012, .008], [.0135, .03], [.009, .044], [0, .047]], 12), b.along(pts[3], pts[3].map((q, j) => 2*q - pts[2][j])), C.rubber, {gloss:.15});
  }

  // 木紋：一條條的板子，深淺不一
  const grain = (b, on, at, size, color, px = 700) => b.print({on, at, size, px, gloss:.3, glow:0, draw(c, w, h) {
    const css = (k) => '#' + tint(color, k).toString(16).padStart(6, '0'); c.fillStyle = css(0); c.fillRect(0, 0, w, h);
    for (let y = 0, j = 0; y < h; y += 1.7, j++) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 24) c.lineTo(x, y + 2.2*Math.sin(x*.011 + j*.35) + 1.1*Math.sin(x*.037 + j)); c.lineWidth = .4 + (j*7%5)*.18; c.strokeStyle = css(j%3 ? -.22 : .1); c.stroke(); }
  }});

  // ── 儀表的配置。M L R 是台面上三塊位置 {on, u, w}，w 是那一塊有多寬 ──
  const DASH = {
    dials(b, {M, L, R, o, k}) {
      const g = (s, x, y, r, more) => b.gauge({...o.look, on:s.on, at:[s.u + x*k, y], r:r*k, ...more});
      g(M, 0, 0, .092, {major:o.major, minor:4, max:o.max, hands:[['speed', o.pin]]});
      g(M, -.168, -.012, .058, {unit:'kg/cm²', max:10, major:2, minor:4, name:'總風 軔管', hands:[['main', '#d0382b'], ['pipe', o.pin]]});
      g(M, .168, -.012, .058, {unit:'kg/cm²', max:10, major:2, minor:4, name:'軔缸', hands:[['cylinder', o.pin]]});
      if (o.diesel) g(L, .07, .0, .058, {unit:'×100 rpm', max:20, major:5, minor:5, name:'轉速', hands:[[s => (s.engine?.rpm ?? .35 + .65*s.input.power)*18, o.pin]]});
      else g(L, .07, .0, .058, {unit:'A', max:400, major:100, minor:4, name:'電流', hands:[['amps', o.pin]]});
      g(L, -.066, .0, .058, {major:o.major, minor:2, max:o.max, name:'容許速度', hands:[['limit', '#d0382b']]});
      tiles(b, R.on, [R.u - .0, .05*k], STATE, {cols:3, w:.05*k, h:.025*k});
      b.screen({on:R.on, at:[R.u, -.052*k], size:[.17*k, .062*k], edge:.008, d:.008, hz:2, back:o.th.bg, draw(c, s, w, h) { mark(c, '下一站', 5, h*.27, h*.24, {align:'left', color:o.th.dim}); mark(c, hms(s.t).slice(0, 5), w - 5, h*.27, h*.24, {align:'right', color:o.th.dim}); mark(c, s.leg.to || '—', w/2, h*.68, h*.44, {color:o.th.hot, weight:700, max:w - 10}); }});
    },
    // 中間一只大錶，罩子高出台面
    dome(b, {M, L, R, o, k}) {
      const r = .112*k, up = .012, far = .055;   // far：往前推，錶面才不會被遮光罩擋住
      b.round({on:M.on, at:[M.u, up], lift:-.05, seg:44, color:o.trim, gloss:.45, prof:[[r + .034, 0], [r + .034, .05 + far], [r + .03, .064 + far], [r + .018, .07 + far], [r + .012, .068 + far], [r + .012, .058 + far], [0, .058 + far]]});
      b.gauge({...o.look, on:M.on, at:[M.u, up], lift:.009 + far, r, major:o.major, minor:4, max:o.max, hands:[['speed', o.pin]]});
      b.screen({on:M.on, at:[M.u, up - r*.62], lift:.0115 + far, size:[.05*k, .022*k], edge:.003, d:.002, hz:6, back:o.th.bg, draw(c, s, w, h) { mark(c, Math.round(kmh(s)), w/2, h*.54, h*.9, {color:o.th.hot, weight:700}); }});
      for (const [x, more] of [[-1, {unit:'kg/cm²', max:10, major:2, minor:4, name:'總風 軔管', hands:[['main', '#d0382b'], ['pipe', o.pin]]}], [1, {unit:'kg/cm²', max:10, major:2, minor:4, name:'軔缸', hands:[['cylinder', o.pin]]}]]) b.gauge({...o.look, on:M.on, at:[M.u + x*.232*k, -.03], r:.045*k, ...more});
      const n = STATE.length; STATE.forEach(([text, color, bind], j) => { const s = j < n/2 ? L : R, i = j%(n/2); b.lamp({on:s.on, at:[s.u + (i - 1)*.056*k, .064*k], r:.0125*k, h:.0125*k, text, color, bind}); });
      b.screen({on:L.on, at:[L.u, -.032*k], size:[.2*k, .098*k], draw:next, th:o.th, hz:2, d:.008, edge:.009, back:o.th.bg});
      b.screen({on:R.on, at:[R.u, -.032*k], size:[.2*k, .098*k], draw:cars, th:o.th, cars:o.cars, hz:3, d:.008, edge:.009, back:o.th.bg});
    },
    mix(b, {M, L, R, o, k}) {
      b.gauge({...o.look, on:M.on, at:[M.u - .118*k, 0], r:.088*k, major:o.major, minor:4, max:o.max, hands:[['speed', o.pin]]});
      b.screen({on:M.on, at:[M.u + .108*k, 0], size:[.205*k, .16*k], draw:ring, max:o.max, th:o.th, hz:10, back:o.th.bg});
      b.screen({on:L.on, at:[L.u, 0], size:[.232*k, .16*k], draw:cars, th:o.th, cars:o.cars, hz:3, back:o.th.bg});
      for (const [x, more] of [[-.066, {name:'總風 軔管', hands:[['main', '#d0382b'], ['pipe', o.pin]]}], [.066, {name:'軔缸', hands:[['cylinder', o.pin]]}]]) b.gauge({...o.look, on:R.on, at:[R.u + x*k, .026*k], r:.055*k, unit:'kg/cm²', max:10, major:2, minor:4, ...more});
      tiles(b, R.on, [R.u, -.062*k], STATE, {cols:6, w:.037*k, h:.02*k});
    },
    screens(b, {M, L, R, o, k}) {
      const it = (s, draw, size, hz) => b.screen({on:s.on, at:[s.u, 0], size:size.map(x => x*k), draw, max:o.max, cars:o.cars, th:o.th, hz, back:o.th.bg, edge:.014});
      it(M, ring, [.3, .178], 10); it(L, cars, [.245, .168], 3); it(R, next, [.245, .168], 2);
      // 螢幕下緣一排軟鍵
      for (const [s, w] of [[M, .3], [L, .245], [R, .245]]) for (let j = 0; j < 7; j++) b.block({on:s.on, at:[s.u + (j - 3)*w*k/7.6, -.0965*k], lift:.0142, size:[.02*k, .0075, .003], r:.0015, bevel:.001, step:9, color:C.light, gloss:.3});
      for (const x of [-1, 1]) b.lamp({on:M.on, at:[M.u + x*.187*k, .068*k], step:[0, -.045*k], r:.0085, below:0, items:(x < 0 ? STATE.slice(0, 3) : STATE.slice(3)).map(([, color, bind]) => [null, color, bind])});
    },
    glass(b, {M, L, R, o, k, flat}) {
      const h = .19*k, sheet = (s, w) => b.block({on:s.on, at:[s.u, 0], size:[w, h + .012, .006], r:.014, bevel:.002, color:0x050607, gloss:1});
      if (flat) sheet({on:M.on, u:M.u}, R.u - L.u + .39*k); else { sheet(M, M.w); sheet(L, L.w); sheet(R, R.w); }
      const it = (s, draw, w, hz) => b.screen({on:s.on, at:[s.u, 0], lift:.0062, edge:0, size:[w, h*.93], draw, max:o.max, cars:o.cars, th:o.th, hz, back:o.th.bg});
      it(M, tape, flat ? .405*k : M.w - .03, 10); it(L, cars, flat ? .36*k : L.w - .03, 3); it(R, next, flat ? .36*k : R.w - .03, 2);
      b.lamp({on:M.on, at:[M.u - .05*k, .122*k], step:[.05*k, 0], r:.0062, below:0, items:[[null, C.green, 'closed'], [null, C.amber, 'warn'], [null, C.red, 'emergency']]});
    },
  };

  // ── 把手 ──
  function levers(b, {control, max, notches}, {grip, wood, spot, k, th}) {
    const metal = wood ? C.brass : C.steel, brown = 0x7a4a26;
    const hold = (red, wide) => ({stem:metal, ...{bar:{grip:'bar', wide, color:red ? C.red : C.black}, pistol:{grip:'pistol', color:red ? C.red : C.black}, ball:{grip:'ball', color:red ? C.red : C.black}, wood:{grip:'pistol', cone:true, color:red ? 0x8f3a22 : brown}}[grip]});
    const plate = [.08*k, .185*k], [bu, bv] = spot.brake, [pu, pv] = spot.power;
    if (control === 'loco') {
      const arm = grip === 'wood' ? brown : C.black;
      if (grip === 'bar' || grip === 'pistol') b.lever({type:'power', on:'top', at:[pu, pv], ...hold(false, .1), plate, marks:[[0, '0'], [.5, '4'], [1, '8']]});
      else b.lever({type:'throttle', on:'top', at:[pu, pv + .03], color:arm, stem:metal, len:.15*k});
      b.lever({type:'auto', on:spot.auto[0], at:spot.auto.slice(1), color:grip === 'wood' ? 0x8f3a22 : C.red, len:.14*k});
      b.lever({type:'independent', on:spot.solo[0], at:spot.solo.slice(1), color:arm, len:.11*k});
    } else if (control === 'one') b.lever({type:'master', on:'top', at:spot.master, ...hold(false, .22*k), len:.11, plate, marks:[[1, 'P' + notches.power], [0, 'N'], [-1, 'B' + notches.brake], [-1.2, '緊急']]});
    else {
      b.lever({type:'brake', on:'top', at:[bu, bv], ...hold(true, .1), plate, marks:[[0, '緩解'], [1, 'B' + notches.brake], [1.2, '緊急']]});
      if (control === 'speedset') {   // 拉到哪裡就定在哪個速度，旁邊一塊小螢幕寫著設定值
        b.lever({type:'speedset', on:'top', at:[pu, pv], ...hold(false, .1), ...(grip !== 'wood' && {color:0x2b5f97}), plate, marks:[0, .25, .5, .75, 1].map(x => [x, String(Math.round(x*max/5)*5)])});
        b.screen({on:'top', at:[pu - .085*k, -.03], lift:.004, size:[.062*k, .044*k], edge:.006, d:.008, hz:6, back:th.bg, draw(c, s, w, h) { const v = s.input?.holdKmh; mark(c, '定速', w/2, h*.24, h*.24, {color:th.dim}); mark(c, v ?? '—', w/2, h*.66, h*.56, {color:v == null ? th.dim : th.hot, weight:700, max:w - 4}); }});
      } else b.lever({type:'power', on:'top', at:[pu, pv], ...hold(false, .1), plate, marks:[[0, 'OFF'], [1, 'P' + notches.power]]});
    }
    b.lever({type:'reverser', on:spot.rev[0], at:spot.rev.slice(1), color:grip === 'wood' ? brown : C.black, len:.07});
  }

  // ── 椅子 ──
  function chair(b, kind, [x, z], color, wood) {
    const {T} = b, up = (X, Y, Z, tip = 0) => new T.Matrix4().makeRotationX(tip*RAD - Math.PI/2).setPosition(x + X, Y, z + Z), back = m => m.multiply(new T.Matrix4().makeRotationY(Math.PI)), foot = turned([[.2, 0], [.18, .03], [.045, .05], [.04, .4], [0, .4]], 18), 
      pad = (w, h, r, d, m, c = color) => { const half = slab(T, outline(rect(w, h), r, 4), d/2, .028); for (const flip of [0, Math.PI]) b.put(half, m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, d/2)).multiply(new T.Matrix4().makeRotationY(flip)), c); };   // 板子沒有底，兩片背對背才前後都看得到
    if (kind === 'round') {
      b.put(turned([[.19, 0], [.17, .025], [.035, .04], [.03, .5], [.12, .52], [.12, .53], [0, .53]], 20), up(0, 0, 0), wood ? C.brass : C.steel, {gloss:.8});
      b.put(turned([[.17, 0], [.19, .02], [.19, .055], [.165, .075], [0, .08]], 26), up(0, .53, 0), color, {gloss:.25});
      return b.pipe({pts:Array.from({length:17}, (_, j) => [x + .15*Math.cos(j*Math.PI/8), .2, z + .15*Math.sin(j*Math.PI/8)]), r:.009, bend:0, color:wood ? C.brass : C.steel});
    }
    b.put(foot, up(0, 0, 0), C.dark, {gloss:.3});
    pad(.5, .48, .07, .1, up(0, .4, 0));
    if (kind === 'plain') { pad(.47, .52, .08, .08, back(up(0, .72, .27, 98))); return b.pipe({pts:[[x - .17, .44, z + .2], [x - .17, .62, z + .3], [x - .17, .9, z + .33]], r:.012, color:C.dark}); }
    const dark = tint(color, -.35);
    for (const k of [-1, 1]) { pad(.09, .5, .04, .13, up(k*.235, .41, 0), dark); b.block({at:[x + k*.3, .64, z + .02], face:[0, 90], size:[.07, .32, .045], r:.025, color:C.black}); b.pipe({pts:[[x + k*.3, .64, z + .15], [x + k*.27, .5, z + .24]], r:.013, color:C.dark}); }
    pad(.5, .74, .1, .1, back(up(0, .84, .3, 97)));
    for (const k of [-1, 1]) pad(.1, .56, .045, .13, back(up(k*.205, .76, .28, 97)), dark);
    pad(.3, .19, .07, .1, back(up(0, 1.29, .33, 97)), dark); for (const k of [-.08, .08]) b.pipe({pts:[[x + k, 1.13, z + .36], [x + k, 1.24, z + .37]], r:.008});
  }

  // ── 台上的小物。at 是放的位置 [x, y, z]，朝司機 ──
  const TOY = {
    watch(b, [x, y, z], {yaw}) {
      b.block({at:[x, y + .02, z - .01], face:[yaw, 0], size:[.05, .05, .02], r:.004, step:9, color:0x5a3823}); y += .062;
      b.block({at:[x, y, z - .02], face:[yaw, 18], size:[.1, .1, .02], r:.02, color:0x5a3823, gloss:.35, name:'watch'});
      b.round({on:'watch', at:[0, 0], seg:28, color:C.brass, gloss:1, prof:[[.037, 0], [.039, .006], [.036, .013], [.032, .013], [.0315, .006], [0, .006]]}); b.round({on:'watch', at:[0, .044], seg:10, color:C.brass, gloss:1, prof:[[.006, .003], [.006, .011], [0, .011]]});
      b.print({on:'watch', at:[0, 0], lift:.0066, size:[.063, .063], r:.0315, glow:.8, px:3600, draw(c, w) { c.translate(w/2, w/2); c.fillStyle = '#f6f1e2'; c.fillRect(-w, -w, 2*w, 2*w); for (let j = 1; j <= 12; j++) { const a = (j*30 - 90)*RAD; mark(c, j, 23*Math.cos(a), 23*Math.sin(a), 6.4, {color:'#1b1a18'}); } for (let j = 0; j < 60; j++) { const a = j*6*RAD; line(c, 28.6*Math.cos(a), 28.6*Math.sin(a), 30*Math.cos(a), 30*Math.sin(a), j%5 ? .3 : .8, '#1b1a18'); } }});
      const m = b.place({on:'watch', at:[0, 0], lift:.008}), hand = (l, w, f, z) => b.put(slab(b.T, outline([[-w, -.004], [w, -.004], [w*.4, l], [-w*.4, l]], 0), .0008, 0), m.clone().multiply(new b.T.Matrix4().makeTranslation(0, 0, z)), 0x15181a, {part:b.part(m, 'z', f, 1e3)});
      hand(.017, .0014, s => -s.t/120%360, 0); hand(.026, .001, s => -s.t/10%360, .001);
    },
    card(b, [x, y, z], {yaw}) {
      b.block({at:[x, y + .07, z], face:[yaw, 16], size:[.115, .165, .006], r:.004, color:0x3f4a44, gloss:.3, name:'card'}); b.block({on:'card', at:[0, .074], size:[.05, .014, .008], r:.003, step:9, color:C.steel, gloss:.9});
      b.print({on:'card', at:[0, -.006], size:[.102, .142], glow:.4, draw(c, w, h) {
        c.fillStyle = '#f3efdf'; c.fillRect(0, 0, w, h); mark(c, '行車時刻表', w/2, 9, 8.5, {color:'#22262a'}); c.lineWidth = .5; c.strokeStyle = '#6d7276'; c.strokeRect(4, 16, w - 8, h - 21);
        for (let j = 0; j < 14; j++) { const Y = 20 + j*8.2; line(c, 4, Y + 4.4, w - 4, Y + 4.4, .3, '#9aa0a2'); line(c, 9, Y, 26 + j*7%15, Y, 2.2, '#3a4046'); mark(c, `${8 + (j >> 2)}:${String((7 + j*11)%60).padStart(2, '0')}`, 55, Y, 5.4, {color:'#22262a'}); mark(c, `${8 + (j >> 2)}:${String((8 + j*11)%60).padStart(2, '0')}`, 82, Y, 5.4, {color:'#22262a'}); }
        for (const X of [42, 68]) line(c, X, 16, X, h - 5, .3, '#9aa0a2');
      }});
    },
    cup(b, [x, y, z], {accent}) {
      b.round({at:[x, y, z], face:[0, 90], seg:24, color:accent, gloss:.5, prof:[[.033, 0], [.035, .006], [.035, .115], [.031, .122], [.031, .126], [0, .126]]}); b.round({at:[x, y + .126, z], face:[0, 90], seg:24, color:C.steel, gloss:1, prof:[[.032, 0], [.033, .004], [.033, .036], [.029, .042], [0, .042]]});
      b.round({at:[x, y + .05, z], face:[0, 90], seg:24, color:C.white, gloss:.5, prof:[[.0352, 0], [.0354, .001], [.0354, .013], [.0352, .014]]}); b.pipe({pts:[[x + .03, y + .1, z], [x + .062, y + .094, z], [x + .062, y + .04, z], [x + .03, y + .032, z]], r:.0055, bend:.02, color:C.black, gloss:.3});
    },
    fan(b, [x, y, z], {yaw}) {
      const {T} = b, r = .075; b.round({at:[x, y, z], face:[0, 90], seg:22, color:0x3f5f5a, gloss:.4, prof:[[.045, 0], [.043, .012], [.012, .02], [.008, .07], [0, .07]]});
      const m = b.place({at:[x, y + .13, z + .01], face:[yaw, 6]}), at = p => new T.Vector3(...p).applyMatrix4(m).toArray(), hoop = (R, Z) => b.pipe({pts:Array.from({length:21}, (_, j) => at([R*Math.cos(j*Math.PI/10), R*Math.sin(j*Math.PI/10), Z])), r:.0021, seg:4, bend:0, color:C.steel});
      b.put(turned([[0, -.05], [.024, -.05], [.029, -.01], [.014, .008], [0, .008]], 16), m, 0x3f5f5a, {gloss:.4}); hoop(r, .008); hoop(r, .036); hoop(r*.55, .046);
      for (let j = 0; j < 12; j++) { const a = j*Math.PI/6, e = [Math.cos(a), Math.sin(a)]; b.pipe({pts:[[r, .008], [r, .036], [r*.55, .046], [0, .048]].map(([R, Z]) => at([R*e[0], R*e[1], Z])), r:.0012, seg:3, bend:0, color:C.steel}); }
      const up = a => m.clone().multiply(new T.Matrix4().makeRotationZ(a*RAD).setPosition(0, 0, .02)), part = b.part(up(0), 'z', s => s.t*600%360, 1e3);
      for (const a of [0, 120, 240]) b.put(slab(T, outline([[.008, -.008], [r*.8, -r*.34], [r*.9, r*.12], [.008, .01]], .01, 2), .0016, 0), up(a).multiply(new T.Matrix4().makeRotationX(.35)), 0xc9d4cf, {gloss:.3, part});
    },
    charm(b, at, {hang:[x, y, z]}) {
      const {T} = b, m = new T.Matrix4().setPosition(x, y, z), part = b.part(m, 'z', s => 7*Math.sin(s.t*2.1)*clamp(kmh(s)/60) + 3*Math.sin(s.t*1.3), 6), put = (s, c, y0, o, z0 = 0, tall) => b.put(s, m.clone().multiply(new T.Matrix4().makeTranslation(0, y0, z0)).multiply(new T.Matrix4().makeRotationX(tall ? -Math.PI/2 : 0)), c, {part, ...o});
      put(turned([[.0016, 0], [.0016, .105]], 5), 0xe7c65a, -.105, {}, 0, true); put(turned(ball(.0075), 10), 0xe7c65a, -.112, {gloss:.6});
      put(slab(T, outline([[-.026, -.075], [.026, -.075], [.026, -.02], [.013, 0], [-.013, 0], [-.026, -.02]], .005, 2), .009, .003), 0xa8231f, -.112, {gloss:.12}); put(slab(T, outline(rect(.034, .05), .003, 1), .0015, 0), 0xe7c65a, -.156, {gloss:.5}, .0088);
      b.print({at:[x, y - .156, z + .0106], size:[.031, .047], glow:.4, part, draw(c, w, h) { c.fillStyle = '#a8231f'; c.fillRect(0, 0, w, h); mark(c, '平', w/2, h*.28, h*.4, {color:'#f1d678'}); mark(c, '安', w/2, h*.72, h*.4, {color:'#f1d678'}); }});
      for (const k of [-.006, 0, .006]) put(turned([[.0024, 0], [.0018, .04], [0, .04]], 5), 0xe7c65a, -.227, {}, .004 + k*.3, true);
    },
    plant(b, [x, y, z]) {
      const {T} = b; b.round({at:[x, y, z], face:[0, 90], seg:20, color:0xa65a3a, gloss:.15, prof:[[.03, 0], [.04, .055], [.045, .056], [.045, .072], [.039, .072], [.036, .062], [0, .062]]}); b.round({at:[x, y + .062, z], face:[0, 90], seg:14, color:0x3a2a1e, gloss:.02, prof:[[.036, 0], [0, .004]]});
      for (let j = 0; j < 15; j++) { const a = j*137.5*RAD, t = 18 + j*4.4, l = .075 + .02*Math.sin(j*2.1), m = new T.Matrix4().makeRotationY(a).setPosition(x, y + .062, z).multiply(new T.Matrix4().makeRotationX(t*RAD)); b.put(slab(T, outline([[-.004, 0], [.004, 0], [.015, l*.55], [0, l, 0], [-.015, l*.55]], .008, 2), .0016, .0006), m, [0x3f8a4c, 0x58a35c, 0x2f7541][j%3], {gloss:.2}); }
    },
    cat(b, [x, y, z], {yaw}) {
      const {T} = b, base = new T.Matrix4().makeRotationY(yaw*RAD).setPosition(x, y, z), at = (X, Y, Z) => base.clone().multiply(new T.Matrix4().makeTranslation(X, Y, Z)), tall = m => m.multiply(new T.Matrix4().makeRotationX(-Math.PI/2)), white = 0xefece2, put = (s, m, c, o = {}) => b.put(s, m, c, {gloss:.45, ...o});
      put(turned([[.034, 0], [.04, .012], [.037, .04], [.028, .062], [0, .07]], 20), tall(at(0, 0, 0)), white); put(turned([[.024, 0], [.0265, .004], [.024, .009], [0, .009]], 20), tall(at(0, .056, 0)), 0xb3261e);
      const head = turned(ball(.034, 10), 20); put(head, tall(at(0, .055, .002)).multiply(new T.Matrix4().makeScale(1.12, 1, 1)), white);
      for (const k of [-1, 1]) { put(slab(T, outline([[-.012, 0], [.012, 0], [0, .024]], .003, 2), .01, .003), at(k*.021, .108, -.004).multiply(new T.Matrix4().makeRotationZ(-k*.3)), white); put(slab(T, outline([[-.006, 0], [.006, 0], [0, .013]], .002, 1), .001, 0), at(k*.021, .111, .0062).multiply(new T.Matrix4().makeRotationZ(-k*.3)), 0xd98a8a); put(turned(ball(.012, 5), 10), at(k*.02, .006, .034), white); }
      put(turned(ball(.0065, 5), 10), at(0, .053, .027), 0xd4aa1c, {gloss:.9}); put(slab(T, outline(rect(.024, .034), .012, 4), .004, .0015), at(-.012, .03, .036), 0xd4aa1c, {gloss:.8});
      b.faces.cat = at(0, .09, .0365); b.print({on:'cat', size:[.052, .034], px:3600, glow:.2, draw(c, w, h) { c.clearRect(0, 0, w, h); c.lineCap = 'round'; for (const k of [-1, 1]) { c.beginPath(); c.arc(w/2 + k*12, h*.45, 4.4, Math.PI*1.1, Math.PI*1.9); c.lineWidth = 1.5; c.strokeStyle = '#1b1a18'; c.stroke(); for (const j of [-1, 0, 1]) line(c, w/2 + k*15, h*.66 + j*2.4, w/2 + k*23, h*.64 + j*4, .6, '#5a5650'); } c.beginPath(); c.arc(w/2, h*.6, 1.7, 0, 7); c.fillStyle = '#c4574f'; c.fill(); for (const k of [-1, 1]) { c.beginPath(); c.arc(w/2 + k*2.6, h*.68, 2.6, 0, Math.PI); c.lineWidth = .8; c.strokeStyle = '#5a3a34'; c.stroke(); } }});
      const m = at(.034, .05, .004), part = b.part(m, 'x', s => 24 + 24*Math.sin(s.t*3.4), 1e3); put(turned([[.0095, 0], [.0105, .03], [.0095, .046], [0, .054]], 12), tall(m.clone()), white, {part}); put(turned([[.0112, 0], [.0118, .003], [.0112, .006]], 12), tall(m.clone().multiply(new T.Matrix4().makeTranslation(0, .034, 0))), 0xb3261e, {part});
    },
  };

  // ── 立式操縱台：台身在司機右前方斜著朝他，錶在上面，窗台上再放一塊 ──
  function stand(b, [ex, , ez], {desk, panel, trim, gloss}) {
    const yaw = -34, c = Math.cos(yaw*RAD), s = Math.sin(yaw*RAD), X = ex + .56, Z = ez - .52, at = (u, y, n = 0) => [X + u*c + n*s, y, Z - u*s + n*c];
    b.block({at:at(0, .46, -.3), face:[yaw, 0], size:[.66, .84, .3], r:.02, color:desk, gloss, name:'trunk'});
    b.block({at:at(0, .04, -.33), face:[yaw, 0], size:[.7, .08, .36], r:.02, color:trim, gloss:.2});
    b.block({at:at(0, .85, -.17), face:[yaw, 64], size:[.68, .3, .05], r:.025, color:trim, gloss, name:'top'});
    b.block({at:at(0, 1.075, -.4), face:[yaw, 14], size:[.68, .25, .17], r:.03, color:panel, gloss, name:'panel'});
    b.block({at:at(0, 1.21, -.35), face:[yaw, 14], size:[.7, .02, .2], r:.008, step:9, color:trim, gloss:.15});
    lid(b, 'trunk', [0, -.12], [.5, .42], tint(desk, -.14)); grille(b, 'lid', [0, .06], [.3, .14]);
    b.block({at:[ex - .16, 1.0, .06], face:[14, 10], size:[.33, .215, .13], r:.02, color:panel, gloss, name:'panelL'});
    b.block({at:[ex + .2, 1.0, .06], face:[-8, 10], size:[.33, .215, .13], r:.02, color:panel, gloss, name:'panelR'});
    b.block({at:[ex + .02, .84, .02], face:[0, 0], size:[.8, .1, .2], r:.02, color:desk, gloss});
  }

  window.DriveCab.own = p => {
    const N = FRONT[p.nose] || FRONT.round, tone = Object.fromEntries(Object.entries(p.tone).map(([k, v]) => [k, typeof v === 'string' ? hex(v) : v])), hood = !!p.hood, half = p.pane === 'door' && !hood, hsr = p.rail === 'hsr', upright = p.desk === 'stand', wood = !!tone.wood, lively = tone.brass;
    // 外形：斜度、弧度照車頭的兩個滑桿
    const w = N.w ?? 2.76, h = N.h ?? 2.16, tilt = hood ? 3 : Math.min(48, N.tilt*mix(.75, 1.25, clamp((p.rake - .55)/.8))), bow = hood ? .02 : N.bow*mix(.7, 1.3, clamp((p.bow - .6)/.75)), sill = hood ? 1.02 : N.sill, top = hood ? 1.8 : N.top;
    const ex = hood ? -.86 : half ? -.8 : hsr || p.nose === 'lounge' ? 0 : p.pane === 'two' ? -.62 : -.46, off = (1.36 - sill)*Math.tan(tilt*RAD) + bow*(2*ex/w)**2, ez = 1.02 + 1.65*off + (upright ? .1 : 0), depth = ez + .86, eye = [ex, 1.38, ez];
    const y0 = sill + .025, H = Math.min(N.half, w/2 - .16), mid = .045 + N.r*.25;
    const panes = hood ? [[-.62, -.05, 1.12, 1.8, .07], [.05, .62, 1.12, 1.8, .07], [-1.24, -.74, 1.04, 1.8, .07], [.74, 1.24, 1.04, 1.8, .07]] : half ? [[-1.24, -.3, y0 + .02, top, Math.min(N.r, .1)]] : p.pane === 'two' ? [[-H, -mid, y0, top, N.r], [mid, H, y0, top, N.r]] : [[-H, H, y0, top, N.r]];
    const lean = hsr ? 9 : p.section === 'tilt' ? 7 : p.section === 'round' ? 5 : 2, corner = hsr ? .34 : p.section === 'round' ? .42 : .28, wall = (x, y) => Math.max(0, y - sill)*Math.tan(tilt*RAD) + bow*(2*x/w)**2;
    const z0 = Math.max(.2, wall(w/2, 1.7) + .13), z1 = Math.max(z0 + .5, ez + .12), D = DESK[p.desk], small = half ? .8 : 1;
    // 台面：半室的窄一點，兩翼收短
    const desk = D && {x:half ? -.78 : ex, y:eye[1] - .47, w:half ? {flat:1.1, wrap:.46, wide:.78}[p.desk] : D.w, top:D.top, panel:[p.dash === 'dome' ? .205 : .225, D.lean], lip:D.lip ?? .05, bend:half && D.bend ? .06 : D.bend, gloss:wood ? .3 : .16, brow:p.dash === 'glass' ? [.012, .014] : [.05, .028], ...(D.wings && {wings:half ? {L:[42, p.desk === 'wide' ? .2 : .34], R:[42, p.desk === 'wide' ? .2 : .34]} : {L:D.wings, R:D.wings}})};
    const wings = !!desk?.wings, vmax = p.vmax, max = [120, 140, 160, 200, 250, 300, 350, 400].find(x => x >= vmax) ?? 400, accent = hex(p.accent), trim = p.dash === 'glass' ? 0x0c0e10 : tint(tone.panel, -.3);
    const look = {...FACE[p.face], rim:lively ? C.brass : p.face === 'black' ? C.dark : C.chrome};
    const o = {look, pin:FACE[p.face].dark ? NEEDLE[p.glow] : '#15181a', th:theme(p), max, major:max > 200 ? 50 : 20, cars:p.cars, diesel:p.diesel, trim};

    return {
      vmax, floor:p.kind === 'loco' ? 1.55 : 1.25, eye, wiper:hsr ? 'thsr-700t' : hood || half || p.nose === 'flat' ? 'emu500' : 'emu900', tint:GLOW[p.glow],
      look:{down:upright ? 12 : 10, turn:upright ? 12 : hood ? 8 : 0, wide:1, tall:1.03},
      colors:{wall:tone.wall, front:tint(tone.wall, -.08), ceil:tone.ceil, floor:wood ? 0x4a2f1e : 0x2b2e30, desk:tone.desk, panel:tone.panel, brow:p.dash === 'glass' ? 0x0c0e10 : tint(tone.panel, -.45), kick:tone.kick, frame:tone.frame, shelf:tint(tone.panel, -.2), rear:tint(tone.wall, -.06)},
      shell:{w, h, depth, corner, waist:.95, lean, ...(half && {right:-.2})},
      front:{sill, tilt, bow, panes, rim:{w:lively ? .026 : .03, h:.012, gloss:lively ? .95 : .2}},
      side:{panes:[[z0, z1, 1.06, Math.min(top, h - corner - .06), .07]], rim:{w:.028, gloss:lively ? .95 : .2}},
      desk,
      build(b) {
        const paint = {desk:tone.desk, panel:tone.panel, trim, gloss:wood ? .3 : .2};
        if (upright) stand(b, eye, paint);
        // 三塊儀表的位置。兩翼的台子一翼一塊；直台三塊都在同一面
        // 環抱台與立式台兩側各有自己的一塊；直台與大弧台三塊都在正面
        const sided = upright || p.desk === 'wrap', size = half ? (sided ? .84 : p.desk === 'wide' ? .69 : .8) : p.desk === 'wide' ? .86 : 1, side = sided ? (half ? .32 : .37) : .37*size, inward = p.desk !== 'wrap' || half ? 0 : (D.wings[1] - .38)/2, gap = .42*size;
        const M = {on:'panel', u:0, w:sided && !upright ? desk.w + (half ? .02 : -.02) : .42*size}, L = sided ? {on:'panelL', u:inward, w:side} : {on:'panel', u:-gap, w:side}, R = sided ? {on:'panelR', u:-inward, w:side} : {on:'panel', u:gap, w:side};
        // 每一塊自己一片鎖螺絲的面板；整片玻璃的不用
        const tall = (upright ? .2 : desk.panel[0] - .012);
        if (p.dash !== 'glass') for (const [s, name] of [[M, 'slotM'], [L, 'slotL'], [R, 'slotR']]) { lid(b, s.on, [s.u, 0], [s === M ? (sided ? .5 : gap*2 - side) : side - .008, upright && s !== M ? .195 : tall], tint(tone.panel, .07), name); Object.assign(s, {on:name, u:0}); }
        DASH[p.dash](b, {M, L, R, o, k:size*(upright ? .92 : 1), flat:!sided});
        if (wood && desk) grain(b, 'top', [0, 0], [desk.w - .01, desk.top[0] - .01], tone.desk);
        const reach = upright ? .2 : sided ? Math.min(.215, desk.w/2 - .05) : .235*size;
        // 把手與按鈕的位置：[面, 左右, 前後]
        const wing = sided ? 'topL' : 'top', far = sided ? 'topR' : 'top', out = sided ? 0 : .46*size;
        const spot = {brake:[-reach, 0], power:[reach, 0], master:[0, -.045], rev:upright ? ['top', p.control === 'one' ? .17 : .03, .01] : sided ? [far, -.1*size, 0] : ['top', .39*size, .02],
          auto:sided ? [far, .06, .01] : ['top', .2*size, .01], solo:sided ? [far, .2, .0] : ['top', .42*size, .0]};
        if (p.control === 'loco') Object.assign(spot, {power:[upright ? -.22 : -.2, 0], rev:['top', upright ? -.09 : .01, -.02]}, upright && {auto:['top', .06, .02], solo:['top', .21, .0]});
        levers(b, {control:p.control, max, notches:p.notches}, {grip:p.grip, wood:lively, spot, k:upright ? .85 : 1, th:o.th});
        const right = p.control === 'loco', keys = upright ? ['trunk', -.09, .36] : [wing, -out, .035], more = upright ? ['trunk', -.09, .28] : right ? [wing, -out, -.035] : p.control === 'one' ? [far, sided ? .05 : .2*size + .015, .04] : ['top', 0, p.dash === 'dome' ? .012 : .05];
        b.key({on:keys[0], at:[keys[1] - .1*size, keys[2]], step:[.05*size, 0], kind:'toggle', h:.0088, items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin'], ['撒砂', 0, 'sand']]});
        const five = [['汽笛', C.yellow], ['確認', C.blue], ['開門', C.green], ['關門', C.light], ['通話', C.light]], square = {kind:'square', r:.0105, h:.0085, step:[size < .75 ? .031 : .036, 0]};
        if (sided && !upright && p.control === 'one') { b.key({on:'top', at:[-.2, .035], ...square, items:five.slice(0, 2)}); b.key({on:'top', at:[.164, .035], ...square, items:five.slice(2, 4)}); b.key({on:'topR', at:[.05, .035], kind:'rotary', r:.012, text:'前燈', h:.0085}); b.key({on:'topR', at:[.1, .035], kind:'rotary', r:.012, text:'雨刷', h:.0085}); }
        else b.key({on:more[0], at:[more[1] - .072, more[2]], ...square, items:five});
        b.key({on:upright ? 'trunk' : far, at:upright ? [.22, .335] : [sided ? (half ? .11 : .2) : .57*size, .045], kind:'mushroom', r:.014, h:.009, text:'緊急停車', below:.036});
        room(b);
        if (!upright) { const [x, y, z] = seats()[0]; mic(b, [x + (half ? .1 : .13), y - .012, z - .01], 1); }
        p.toys.forEach((name, j) => { const spots = upright ? [[ex - .3, 1.11, .1], [ex + .1, 1.11, .1], [ex + .26, 1.11, .1]] : seats(), at = spots[j]; TOY[name]?.(b, at, {yaw:clamp((ex - at[0])*48, -34, 34), accent, hang:[clamp(ex + .5, -H + .1, (half ? -.3 : H) - .12), Math.min(top - .01, h - .3), wall(ex + .5, top) + .05]}); });

        // 小物擺窗台：離司機兩側，擋不到前面
        function seats() {
          const m = b.faces.shelf.elements, y = m[13], put = x => { const lim = half ? [-1.2, -.34] : [-H + .06, H - .06], X = clamp(x, ...lim); return [X, y, Math.max(wall(X, y + .16) + .09, m[14] - .005)]; }, d = half ? .4 : sided ? .44 : .56;
          return [put(ex - d), put(ex + d), put(half ? ex + .24 : ex + d + .17)];
        }
      },
    };

    // ── 車室：牆板、扶手、話筒、遮陽簾、頂燈、銘板、椅子，還有機器罩 ──
    function room(b) {
      const {T} = b, edge = tint(tone.kick, -.1), right = half ? -.2 : w/2, steel = lively ? C.brass : C.steel;
      if (hood) {
        const color = hex(p.hoodColor), long = p.hood === 'croc' ? 2.7 : 1.7, dark = tint(color, -.35);
        b.plate({name:'bonnet', at:[0, .1, -.06], face:[0, 90], points:[[-.68, 0], [.68, 0], [.68, long, .14], [-.68, long, .14]], d:.93, bevel:.05, step:.5, color, gloss:.08});
        for (let z = .3; z < long - .3; z += .42) for (const x of [-1, 1]) { b.block({on:'bonnet', at:[x*.34, z + .12], size:[.42, .3, .012], r:.02, step:9, color:dark, gloss:.1}); }
        b.round({at:[0, 1.02, -long*.62], face:[0, 90], seg:18, color:0x1b1d1f, gloss:.2, prof:[[.13, 0], [.12, .12], [.14, .13], [.14, .16], [.1, .16], [.09, .05], [0, .05]]});
        for (const x of [-1, 1]) b.pipe({pts:[[x*1.26, .98, -.06], [x*1.26, .98, -long], [x*1.26, -.4, -long - .1]], r:.016, seg:6, bend:.12, color:0xe4e4de, gloss:.1});
      }
      // 腰線以下的牆板與分格，木紋的再加壓條
      for (const [on, x1] of [['left', depth - .04], ['right', depth - .04]]) {
        const a = Math.max(.1, wall(w/2, .5) + .06), n = Math.max(2, Math.round((x1 - a)/.55));
        for (let j = 0; j < n; j++) { const s = (x1 - a)/n; b.block({on, at:[(on === 'left' ? 1 : 1)*(a + s*(j + .5)), .5], size:[s - .012, .78, .006], r:.012, step:.3, color:wood ? tint(tone.wall, -.18) : edge, gloss:wood ? .45 : .08}); if (wood) b.screws({on, at:[[a + s*j + .03, .86], [a + s*(j + 1) - .03, .86]], r:.005}); }
        b.block({on, at:[(a + x1)/2, .915], size:[x1 - a, .022, .014], r:.004, step:9, color:lively ? C.brass : tint(tone.frame, .12), gloss:lively ? .9 : .3});
      }
      if (!p.open) { b.block({name:'door', on:'rear', at:[half ? .78 : -ex*.6, .98], size:[.68, 1.84, .02], r:.05, color:tint(tone.wall, -.14), gloss:.15}); b.block({on:'door', at:[0, .42], size:[.36, .56, .012], r:.05, color:0x15191c, gloss:.9}); b.block({on:'door', at:[.27, -.05], size:[.035, .15, .03], r:.01, color:steel, gloss:.9}); }
      // 窗上：遮陽簾、銘板；兩側：扶手
      const pull = [-1, -.6, -.2, .2, .6, 1].map(x => half ? mix(-1.26, -.27, (x + 1)/2) : x*(H + .02));
      b.pipe({on:'front', pts:pull.map(x => [x, Math.min(top + .055, h - corner*.4), .03]), r:.026, bend:.02, color:tint(tone.wall, -.45), gloss:.08}); b.pipe({on:'front', pts:pull.map(x => [x, top + .022, .034]), r:.006, seg:5, bend:.02, color:steel});
      const post = half ? -1.31 : -(H + .09); if (!hood && w/2 - Math.abs(post) > .03) b.rail({on:'front', pts:[[post, sill + .12, .05], [post, top - .1, .05]], r:.011, color:steel});
      if (hood) b.rail({on:'front', pts:[[-.68, 1.16, .045], [-.68, 1.7, .045]], r:.011, color:steel});
      // 頂上：燈、出風口、喇叭
      const cx = half ? ex : 0; b.block({on:'ceil', at:[cx, ez - .06], size:[half ? .5 : .74, .15, .03], r:.03, color:0xf4f3ec, gloss:.3, glow:.5}); b.block({on:'ceil', at:[cx, ez - .06], size:[half ? .54 : .78, .19, .012], r:.035, step:9, color:steel, gloss:.6}); grille(b, 'ceil', [cx, ez + .3], [.34, .2]);
      if (!hood && !half) b.round({on:'ceil', at:[ex + .02, ez + .62], seg:22, color:tint(tone.ceil, -.2), gloss:.2, prof:[[.1, 0], [.1, .012], [.07, .02], [.06, .008], [0, .008]]});
      // 左牆：話筒、告示、掛鉤；右邊：設備櫃與副座
      const back = Math.min(depth - .14, z1 + .2); half ? b.phone({on:'right', at:[Math.max(.28, wall(-.2, 1.4) + .16), 1.42], color:lively ? 0x2a1c14 : C.black}) : b.phone({on:'left', at:[back, 1.4], color:lively ? 0x2a1c14 : C.black}); lid(b, 'left', [back, 1.72], [.18, .11], 0xd9d6ca); b.label({on:'lid', at:[0, .018], text:'行車注意', h:.017, color:'#b3261e', glow:.2}); b.label({on:'lid', at:[0, -.02], text:'確認號誌　呼喚應答', h:.0115, color:'#22262a', glow:.2});
      if (p.title) plateLabel(b, {on:half ? 'right' : 'front', at:half ? [.72, 1.62] : hood ? [.68, 1.42] : [ex, Math.min(top + .13, h - .11)]}, p.title, half ? .03 : hood ? .02 : .024, lively ? '#b99146' : '#c9cdca');
      chair(b, p.chair, [ex, ez + .4], tone.chair, lively);
      if (half) { b.rail({on:'right', pts:[[.5, .98, .05], [.98, .98, .05]], r:.013, color:steel}); lid(b, 'right', [.6, 1.3], [.34, .4], tint(tone.wall, -.1)); grille(b, 'lid', [0, .09], [.24, .12]); return; }
      const sx = ex < 0 ? .78 : null;
      if (sx) {
        b.block({name:'chest', at:[sx, .02, Math.max(.44, wall(sx, 1) + .3)], face:[0, 90], size:[.84, hood ? .3 : .42, .84], r:.03, color:tone.desk, gloss:wood ? .5 : .16}); b.block({at:[sx, .86, Math.max(.44, wall(sx, 1) + .3)], face:[0, 90], size:[.88, hood ? .33 : .46, .022], r:.03, step:.3, color:trim, gloss:.3});
        if (!hood) chair(b, p.chair, [sx, ez + .3], tone.chair, lively);
      } else for (const x of [-1, 1]) b.block({at:[x*(w/2 - .2), .02, ez - .3], face:[0, 90], size:[.3, .9, .8], r:.05, color:tone.desk, gloss:.16});
      b.round({at:[w/2 - .13, .02, depth - .16], face:[0, 90], seg:18, color:C.red, gloss:.4, prof:[[0, 0], [.07, 0], [.07, .36], [.03, .43], [.03, .47], [0, .47]]});
    }
  };
})();
