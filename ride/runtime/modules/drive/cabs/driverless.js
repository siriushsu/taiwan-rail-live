// 無人駕駛的車：文湖線、馬特拉、環狀線、三鶯線、中捷綠線，和聖誕老人的雪橇。
// 平常沒有司機，這裡畫的是隨車人員掀開車頭的手動操作台。外形與配色照公開照片的版型擺，尺寸與刻度都是遊戲設定；
// sketch:true 的手動台內部沒有照片可對，是示意。
(() => {
  'use strict';
  const {C, Batch, mark, line, box, outline, rect, slab, turned, pipe, ball, mix, clamp} = window.DriveCabParts;
  const RAD = Math.PI/180, kmh = s => Math.round(Math.abs(s.v)*3.6), allowed = s => s.safety.allowKmh ?? s.limit.now;

  // 點矩陣顯示器：寫好字再蓋上格線
  const matrix = color => (c, s, w, h) => {
    mark(c, s.leg.to ? '下一站　' + s.leg.to : '手動駕駛', w/2, h*.54, h*.74, {color, weight:700, max:w*.95});
    c.fillStyle = 'rgba(8,8,9,.6)';
    for (let x = 0; x < w; x += h/18) c.fillRect(x, 0, h/70, h);
    for (let y = 0; y < h; y += h/18) c.fillRect(0, y, w, h/70);
  };
  // 七段數字，沒亮的筆畫留一點底色
  const SEG = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111];
  function seven(c, text, right, top, h, color) {
    const w = h*.52, t = h*.12;
    [...text].reverse().forEach((n, j) => {
      const x = right - w - j*w*1.6, m = h/2;
      [[x, top, 1], [x, top, 0], [x + w, top, 0], [x, top + m, 1], [x, top + m, 0], [x + w, top + m, 0], [x, top + h, 1]].forEach(([a, b, flat], k) => {
        c.globalAlpha = n !== ' ' && SEG[n] >> k & 1 ? 1 : .1;
        flat ? line(c, a + t*.7, b, a + w - t*.7, b, t, color) : line(c, a, b + t*.7, a, b + m - t*.7, t, color);
      });
    });
    c.globalAlpha = 1;
  }

  // 印出來的面板：底色、分組框線。pts 是輪廓、groups 是 [左, 下, 右, 上]，單位跟著面走（公尺，中心為原點）
  const panel = (pts, groups = [], color = '#33383c', ink = 'rgba(220,226,226,.35)') => (c, w, h) => {
    const at = ([x, y]) => [w/2 + x*1000, h/2 - y*1000];
    c.beginPath(); pts.forEach((p, j) => c[j ? 'lineTo' : 'moveTo'](...at(p))); c.closePath();
    c.fillStyle = color; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(0,0,0,.5)'; c.stroke();
    for (const [l, b, r, t] of groups) { c.beginPath(); c.roundRect(w/2 + l*1000, h/2 - t*1000, (r - l)*1000, (t - b)*1000, 6); c.lineWidth = 1; c.strokeStyle = ink; c.stroke(); }
  };

  // 面板上的字：[左右, 上下, 字, 字高]，公尺，從面板中心量
  const write = (c, w, h, list, color = '#e8e8e2') => { for (const [x, y, text, size = .015] of list) mark(c, text, w/2 + x*1000, h/2 - y*1000, size*1000, {color}); };

  // 掀開的蓋子，上車時自己打開。m 在鉸鏈上：x 沿著鉸鏈、y 朝掀過去的那一側、z 離開台面。
  // 回傳 put(形狀, 沿鉸鏈的位置, 離鉸鏈多遠, 顏色, 選項)，把東西裝在蓋子內側
  function lid(b, m, w, h, {open = 165, r = .02, color, inner = color}) {
    const {T} = b, edge = outline(rect(w, h), r, 3), part = b.part(m, 'x', () => -open, 3);
    b.moves[part].now = 0;
    const skin = m.clone().multiply(new T.Matrix4().makeTranslation(0, -h/2, 0)), back = skin.clone().multiply(new T.Matrix4().makeRotationX(Math.PI));
    b.put(slab(T, edge, .014, .004), skin, color, {gloss:.25, part});
    b.put(slab(T, edge, .003, .001), back, inner, {gloss:.2, part});
    return (s, x, y, tone, o) => b.put(s, back.clone().multiply(new T.Matrix4().makeTranslation(x, y - h/2, .003)), tone, {gloss:.3, ...o, part});
  }
  // 蓋子內側的提把、鉸鏈和扣子
  function fittings(b, put, w, h, hinges, clips) {
    const {T} = b, bar = (a, c, d) => slab(T, outline(rect(a, c), .006, 2), d, .003);
    put(bar(.15, .024, .022), 0, h*.56, C.black);
    for (const x of hinges) put(bar(.06, .034, .01), x, .022, C.steel, {gloss:.9});
    for (const x of clips) put(bar(.016, .02, .006), x, h - .02, C.light, {gloss:.8});
  }

  // 文湖線：圓角黑框的單片窗、窗上紅字顯示器、兩側斜板。手動台像掀開的盒子，儀表在蓋子內側
  const wenhu = {
    sketch:true, vmax:70, floor:1.1, eye:[0, 1.44, 1.46], wiper:'bt370', look:{down:9},
    colors:{wall:0xebe8df, front:0xf1eee6, ceil:0xf3f3ef, floor:0x7f93a6, frame:0x26292c},
    shell:{w:2.38, h:2.04, depth:1.7, corner:.2},
    front:{sill:.86, tilt:3, panes:[[-.94, .94, .87, 1.82, .158]], rim:{w:.055, h:.022, d:.06}},
    side:{panes:[[.46, 1.1, .98, 1.76, .04]], rim:{w:.04}},
    blocks:[
      {name:'top', at:[0, .76, .29], face:[0, 90], size:[2.4, .58, .05], r:.02, bevel:.014, step:.6, color:0xe2dbcb, gloss:.25},
      {name:'body', at:[0, .37, .5], size:[2.4, .74, .03], step:9, color:0xd9d1c0},
      {name:'led', on:'front', at:[0, 1.935], size:[1.06, .11, .09], r:.014, color:0x6d7274, gloss:.2},
      {name:'wingL', at:[-1.1, 1.36, .2], face:[60, 0], size:[.44, 1.1, .012], r:.05, step:9, color:0xf6f4ee, gloss:.2},
      {name:'wingR', at:[1.1, 1.36, .2], face:[-60, 0], size:[.44, 1.1, .012], r:.05, step:9, color:0xf6f4ee, gloss:.2},
    ],
    plates:[
      {name:'tray', on:'top', at:[0, -.15], points:[[-.47, -.125], [.47, -.125], [.42, .125], [-.42, .125]], r:.03, d:.014, bevel:.005, color:0xc9c2b1, gloss:.25},
      {name:'lid', at:[0, .815, .312], face:[0, 28], points:[[-.42, 0], [.42, 0], [.375, .185], [-.375, .185]], r:.03, d:.03, bevel:.006, color:0xc9c2b1, gloss:.25},
    ],
    pipes:[
      ...[-1, 1].map(k => ({pts:[[k*.448, .815, .37], [k*.408, .955, .23]], r:.004, seg:5})),
      ...[-1, 1].map(k => ({pts:[[k*1.178, .92, .34], [k*1.178, .92, 1.7]], r:.015, seg:6})),
    ],
    rounds:[{on:'ceil', at:[.68, .2], seg:12, color:0x15171a, gloss:.9, prof:[[.055, 0], [.055, .02], [.044, .042], [.026, .06], [0, .068]]}],
    prints:[
      {on:'tray', size:[.92, .23], gloss:.12, draw:panel([[-.445, -.103], [.445, -.103], [.402, .106], [-.402, .106]], [[-.21, -.05, -.09, .07], [-.07, -.05, .16, .07]])},
      {on:'lid', at:[0, .0925], size:[.82, .17], gloss:.12, draw:panel([[-.4, -.078], [.4, -.078], [.362, .078], [-.362, .078]])},
      {on:'top', at:[0, .235], size:[1.7, .026], draw(c, w, h) { for (let x = 8; x < w - 12; x += 26) box(c, x, h*.2, 14, h*.6, '#4b4a45', 4); }},
      {on:'body', at:[0, -.02], size:[1.5, .54], px:400, draw(c, w, h) { c.lineWidth = 5; c.strokeStyle = 'rgba(70,64,52,.55)'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 40); c.stroke(); line(c, w/2, 6, w/2, h - 6, 5, 'rgba(70,64,52,.55)'); for (const x of [.46, .54]) { c.beginPath(); c.arc(w*x, h*.3, 16, 0, 7); c.fillStyle = '#5f6468'; c.fill(); } }},
      {on:'top', at:[.72, -.2], size:[.2, .06], r:.006, draw(c, w, h) { box(c, 0, 0, w, h, '#c5281f', 0); mark(c, '非緊急時請勿開啟', w/2, h*.36, h*.3); mark(c, '工作人員專用', w/2, h*.72, h*.2); }},
    ],
    screens:[
      {on:'led', size:[.98, .078], edge:0, hz:1, draw:matrix('#ff4326')},
      {on:'lid', at:[.03, .0925], size:[.25, .118], d:.006, hz:10, draw(c, s, w, h) {
        const v = kmh(s), max = Math.min(70, allowed(s)), over = v > max + 1;
        seven(c, String(v).padStart(2, ' '), w*.6, h*.12, h*.56, over ? '#ff3a26' : '#ff7a2e');
        mark(c, s.notch.label || '', w*.8, h*.25, h*.24, {color:'#ffd9b8', weight:700, max:w*.34});
        mark(c, 'km/h', w*.8, h*.56, h*.16, {color:'#c9a184'});
        for (let j = 0; j < 35; j++) box(c, w*.05 + j*w*.0258, h*.82, w*.018, h*.11, j*2 < v ? '#ff7a2e' : j*2 > max ? '#4a1512' : '#2c2622', .3);
      }},
    ],
    gauges:[{on:'lid', at:[.265, .0925], r:.058, dark:true, rim:C.dark, unit:'bar', max:10, major:2, minor:2, name:'總風 軔缸', hands:[['main', '#ff5a3c'], ['cylinder', '#f4f4ee']]}],
    lamps:[
      {on:'lid', at:[-.3, .125], step:[.071, 0], square:[.058, .034], items:[['車門', C.green, 'closed'], ['牽引', C.white, 'power'], ['煞車', C.amber, 'brake']]},
      {on:'lid', at:[-.3, .062], step:[.071, 0], square:[.058, .034], items:[['過速', C.red, 'warn'], ['確認', C.blue, 'ack'], ['緊急', C.red, 'emergency']]},
    ],
    levers:[{type:'master', on:'tray', at:[-.39, -.012], lift:.003, len:.11, wide:.12, plate:[.07, .17], marks:[[1, '牽引'], [0, '惰行'], [-1, '煞車'], [-1.2, '緊急']]}],
    keys:[
      {on:'tray', at:[-.15, .025], lift:.003, kind:'key', r:.013, text:'手動', h:.018, below:.037},
      {on:'tray', at:[-.01, .025], lift:.003, step:[.11, 0], r:.015, h:.018, below:.037, items:[['開門', C.green], ['關門', C.yellow]]},
      {on:'tray', at:[.33, .02], lift:.003, kind:'mushroom', r:.019, text:'緊急停車', h:.016, below:.062},
    ],
    screws:[
      {on:'wingL', r:.009, at:[[-.15, .47], [.15, .47], [-.15, -.47], [.15, -.47]]}, {on:'wingR', r:.009, at:[[-.15, .47], [.15, .47], [-.15, -.47], [.15, -.47]]},
    ],
  };

  // 馬特拉：寬窗細黑邊、灰褐色金屬台、不銹鋼圓緣。手動台兩側是推開的羅紋蓋，全用圓錶和平轉的把手
  const slats = side => ({on:'bench', at:[side*.79, -.03], size:[.44, .4], gloss:.55, px:900, draw(c, w, h) {
    for (let x = 0; x < w; x += 22) { const g = c.createLinearGradient(x, 0, x + 22, 0); g.addColorStop(0, '#6f7472'); g.addColorStop(.35, '#d5d9d7'); g.addColorStop(.75, '#a5aaa8'); g.addColorStop(1, '#565b59'); c.fillStyle = g; c.fillRect(x, 0, 22, h); }
  }});
  const val256 = {
    sketch:true, vmax:70, floor:1.05, eye:[0, 1.43, 1.5], wiper:'emu500',
    colors:{wall:0xe3d9c4, front:0xe6ddc9, ceil:0xece5c6, floor:0x6d655d, frame:0x17191a},
    shell:{w:2.5, h:2.06, depth:1.75, corner:.3},
    front:{sill:.82, bow:.05, panes:[{pts:[[-1.13, .86], [1.13, .86], [1.13, 1.87, .19], [-1.13, 1.87, .19]], r:.05}], rim:{w:.024, h:.01, d:.05}},
    side:{panes:[[.42, 1.1, .96, 1.74, .19]], rim:{w:.035, color:0xb9bdbc, gloss:.8}},
    blocks:[
      {name:'bench', at:[0, .75, .27], face:[0, 90], size:[2.46, .52, .05], r:.004, step:.5, color:0x9a9d97, gloss:.5},
      {name:'body', at:[0, .37, .47], size:[2.46, .74, .03], step:9, color:0x7e7d70, gloss:.15},
      {name:'dash', at:[0, .776, .32], face:[0, 60], size:[1.06, .33, .13], r:.02, bevel:.006, color:0xa9aeac, gloss:.55},
      {name:'led', at:[0, 1.93, .3], size:[.96, .12, .07], r:.01, color:0xb5b9b8, gloss:.6},
      {on:'ceil', at:[-.72, .85], size:[.13, 1.5, .03], r:.02, step:9, color:0xfdf6e2, glow:1}, {on:'ceil', at:[.72, .85], size:[.13, 1.5, .03], r:.02, step:9, color:0xfdf6e2, glow:1},
      {on:'left', at:[1.32, 1], size:[.1, 2, .05], step:9, color:0x1c1e1f, gloss:.3}, {on:'right', at:[1.32, 1], size:[.1, 2, .05], step:9, color:0x1c1e1f, gloss:.3},
    ],
    pipes:[{pts:[[-1.23, .775, .53], [1.23, .775, .53]], r:.034, seg:10, color:0xc9cdcc, gloss:1}],
    prints:[
      slats(-1), slats(1),
      {on:'body', at:[0, -.03], size:[1.7, .56], px:400, draw(c, w, h) {
        c.lineWidth = 6; c.strokeStyle = 'rgba(30,30,24,.7)'; c.beginPath(); c.roundRect(w/2 - 300, 6, 600, h - 12, 60); c.stroke();
        c.beginPath(); c.arc(w/2, 60, 14, 0, 7); c.fillStyle = '#c4c8c6'; c.fill(); line(c, w/2, 50, w/2, 70, 5, '#333');
        for (const x of [120, w - 420]) for (let y = 60; y < h - 60; y += 34) box(c, x, y, 300, 15, 'rgba(24,24,20,.75)', 7);
      }},
      {on:'dash', size:[1.02, .3], gloss:.5, px:1400, draw(c, w, h) {
        c.strokeStyle = 'rgba(30,34,34,.55)'; c.lineWidth = 1.2;
        for (const [x, y, W, H] of [[14, 14, 222, 176], [250, 14, 536, 176], [14, 204, 772, 82], [800, 14, 206, 272]]) { c.beginPath(); c.roundRect(x, y, W, H, 8); c.stroke(); }
        write(c, w, h, [...['車門', '牽引', '煞車', '過速', '確認', '緊急'].map((t, j) => [-.455 + j%3*.07, j < 3 ? .068 : -.012, t, .018]),
          [-.363, -.108, '緊急停車', .016], ...[['前燈', -.29], ['雨刷', -.215], ['室燈', -.14], ['開門', -.045], ['關門', .04], ['鳴笛', .125], ['手動', .22]].map(([t, x]) => [x, -.07, t, .017]), [.39, .118, '主控制器', .017]], '#1d2224');
      }},
      {on:'right', at:[.2, 1.3], size:[.15, .5], r:.02, px:700, draw(c, w, h) { c.fillStyle = '#c9c3b3'; c.fillRect(0, 0, w, h); for (let x = 16; x < w - 12; x += 14) box(c, x, 24, 6, h - 48, '#4a463c', 3); }},
      {on:'bench', at:[-.75, -.222], size:[.36, .058], r:.004, draw(c, w, h) { box(c, 0, 0, w, h, '#f4f2ea', 0); mark(c, '檯內裝有精密設備　請勿乘坐或置物', w/2, h*.52, h*.3, {color:'#c5281f', max:w*.94}); }},
    ],
    screens:[{on:'led', size:[.9, .085], edge:0, hz:1, draw:matrix('#ff3a22')}],
    gauges:[
      {on:'dash', at:[-.19, .05], lift:.002, r:.058, unit:'bar', max:10, major:2, minor:4, name:'總風 軔缸', hands:[['main', '#b3261e'], ['cylinder', '#15181a']]},
      {on:'dash', at:[.004, .05], lift:.002, r:.078, max:80, major:10, minor:2, zones:[[70, 80, '#c0392b']]},
      {on:'dash', at:[.198, .05], lift:.002, r:.058, unit:'A', min:-300, max:300, major:100, minor:2, name:'電流', hands:[[s => s.amps, '#15181a']]},
    ],
    lamps:[
      {on:'dash', at:[-.455, .102], step:[.07, 0], r:.014, items:[[null, C.green, 'closed'], [null, C.white, 'power'], [null, C.amber, 'brake']]},
      {on:'dash', at:[-.455, .022], step:[.07, 0], r:.014, items:[[null, C.red, 'warn'], [null, C.blue, 'ack'], [null, C.red, 'emergency']]},
    ],
    keys:[
      {on:'dash', at:[-.43, -.108], lift:.002, kind:'mushroom', r:.016},
      {on:'dash', at:[-.29, -.108], step:[.075, 0], kind:'toggle', r:.014, items:[[null, 0, 'lights'], [null, 0, 'wiper'], [null, 0, 'cabin']]},
      {on:'dash', at:[-.045, -.108], step:[.085, 0], r:.014, items:[[null, C.green], [null, C.black], [null, C.white]]},
      {on:'dash', at:[.22, -.108], kind:'key', r:.014},
    ],
    rounds:[{on:'dash', at:[.395, -.02], seg:24, color:0x23282a, gloss:.35, prof:[[.1, 0], [.098, .003], [0, .003]]}],
    labels:[[0, '0'], [64, '牽引'], [-46, '煞車'], [-74, '緊急', '#ff7a66']].map(([a, text, color]) => ({on:'dash', at:[.395 + .08*Math.sin(a*RAD), -.02 + .08*Math.cos(a*RAD)], lift:.0045, text, h:text.length > 1 ? .017 : .02, pad:.1, color})),
    levers:[{type:'master', on:'dash', at:[.395, -.02], lift:.003, kind:'turn', grip:'ball', len:.12, deg:[0, 52], brake:[0, -46, -74], marks:[]}],
    screws:[{on:'dash', r:.006, at:[[-.51, .148], [.51, .148], [-.51, -.148], [.51, -.148]]}],
  };

  // 環狀線：上寬下窄的切角窗、黃橫桿。白色檯面中間的長箱裡是四塊黑面板，蓋子往窗側掀，把手在最右邊
  const y100 = {
    vmax:80, floor:1.08, eye:[0, 1.46, 1.6], wiper:'y100',
    colors:{wall:0xe4e5e5, front:0xeceded, ceil:0xf4f4ee, floor:0xb9bab8, frame:0x3b3e41},
    shell:{w:2.54, h:2.08, depth:1.85, waist:.95, lean:4, corner:.26},
    front:{sill:.84, tilt:12, bow:.12, panes:[{pts:[[-.98, .87], [.98, .87], [1.13, 1.6], [.95, 1.88], [-.95, 1.88], [-1.13, 1.6]], r:.05}], rim:{w:.045, h:.016, d:.05}},
    side:{panes:[[.6, 1.35, .98, 1.72, .08]]},
    blocks:[
      {name:'bench', at:[0, .75, .31], face:[0, 90], size:[2.48, .62, .05], r:.02, bevel:.012, step:.5, color:0xe9ebea, gloss:.25},
      {name:'body', at:[0, .37, .55], size:[2.48, .74, .03], step:9, color:0xe2e4e3, gloss:.2},
      {name:'box', at:[0, .717, .432], face:[0, 69], size:[1.1, .3, .15], r:.012, bevel:.005, color:0xf0f1f0, gloss:.25},
      ...[[-.39, .235], [-.177, .175], [.077, .317], [.381, .275]].map(([x, w], j) => ({name:'m' + j, on:'box', at:[x, -.004], size:[w, .262, .004], r:.004, bevel:.001, step:9, color:0x1c1f21, gloss:.3})),
      {name:'cradle', on:'m0', at:[-.03, -.092], size:[.158, .058, .003], r:.006, color:0x0c0d0e, gloss:.1},
      {on:'cradle', size:[.138, .032, .024], r:.012, bevel:.007, color:0x232629, gloss:.4},
      {on:'ceil', at:[-1.02, .9], size:[.36, 1.6, .02], step:9, color:0xf2ca25}, {on:'ceil', at:[1.02, .9], size:[.36, 1.6, .02], step:9, color:0xf2ca25},
      {on:'ceil', at:[-.55, .9], size:[.12, 1.6, .02], step:9, color:0xfdfdf6, glow:1}, {on:'ceil', at:[.55, .9], size:[.12, 1.6, .02], step:9, color:0xfdfdf6, glow:1},
    ],
    pipes:[{pts:[[-1.12, .79, .56], [-1.06, .835, .72], [-.5, .84, .755], [.5, .84, .755], [1.06, .835, .72], [1.12, .79, .56]], r:.018, bend:.08, seg:10, color:0xf2ca25, gloss:.45}],
    prints:[
      {on:'body', at:[0, -.04], size:[2.2, .56], px:400, draw(c, w, h) { for (const x of [0, 1, 2, 3]) { const X = 8 + x*(w - 16)/4; c.lineWidth = 5; c.strokeStyle = 'rgba(80,84,86,.6)'; c.strokeRect(X, 6, (w - 16)/4 - 10, h - 12); c.beginPath(); c.arc(X + 480, 70, 17, 0, 7); c.fillStyle = '#8b9194'; c.fill(); c.beginPath(); c.arc(X + 480, 70, 7, 0, 7); c.fillStyle = '#33383a'; c.fill(); } }},
    ],
    screens:[
      {on:'m1', at:[0, -.012], size:[.148, .172], d:.004, edge:.007, hz:10, back:'#0a1a2e', draw(c, s, w, h) {
        const v = kmh(s), max = allowed(s), pull = s.input.emergency ? -1 : s.input.brake > 0 ? -s.input.brake : s.input.power, H = h*.5;
        box(c, 0, 0, w, h*.14, '#1d4f86', 0); mark(c, '手動駕駛', w*.05, h*.075, h*.085, {align:'left'}); mark(c, s.notch.label || '', w*.95, h*.075, h*.095, {align:'right', color:'#ffe06a', weight:700});
        mark(c, v, w*.6, h*.38, h*.37, {color:v > max + 1 ? '#ff6a55' : '#ffffff', weight:700}); mark(c, 'km/h', w*.6, h*.61, h*.075, {color:'#9fc0dd'});
        if (max < 200) mark(c, '容許 ' + Math.round(max), w*.6, h*.73, h*.09, {color:'#ffcf3a'});
        box(c, w*.06, h*.2, w*.1, H, '#1b2c3f', 1); box(c, w*.06, h*.2 + H/2*(1 - Math.max(0, pull)), w*.1, H/2*Math.abs(pull), pull > 0 ? '#4fb3ff' : s.input.emergency ? '#ff4b3e' : '#ffb23a', 0); line(c, w*.05, h*.2 + H/2, w*.17, h*.2 + H/2, 1, '#fff');
        box(c, 0, h*.8, w, h*.2, '#102842', 0); mark(c, '下一站', w*.05, h*.9, h*.075, {align:'left', color:'#9fc0dd'}); mark(c, s.leg.to || '—', w*.95, h*.9, h*.1, {align:'right', max:w*.6});
      }},
      {on:'m2', at:[.073, .088], size:[.15, .042], d:.003, edge:.005, hz:5, draw(c, s, w, h) {
        [['總風', s.pressure.main/1000, '#4fe08a'], ['軔缸', s.pressure.cylinder/500, '#ff8a3a']].forEach(([a, k, color], j) => { const y = h*(.28 + j*.46); mark(c, a, w*.03, y, h*.27, {align:'left'}); for (let n = 0; n < 12; n++) box(c, w*(.27 + n*.06), y - h*.13, w*.042, h*.26, n/12 < k ? color : '#22282b', .6); });
      }},
    ],
    lamps:[
      ...[[['左門', C.amber, 'open'], ['右門', C.amber, 'open'], ['手動', C.amber, 'on']], [['牽引', C.amber, 'power'], ['煞車', C.amber, 'brake'], ['電軔', C.amber, 'electric']], [['低壓', C.amber, 'air'], ['確認', C.amber, 'ack'], ['夜燈', C.amber, s => s.night > .5]]]
        .map((items, j) => ({on:'m0', at:[-.09, .1 - j*.044], step:[.049, 0], square:[.04, .033], items})),
      {on:'m0', at:[.082, .101], step:[0, -.037], square:[.037, .026], items:[['過速', C.red, 'warn'], ['緊急', C.red, 'emergency'], ['保安', C.red, 'service'], ['關妥', C.green, 'closed']]},
      {on:'m1', at:[-.057, .108], step:[.038, 0], r:.006, items:[[null, C.green, 'on'], [null, C.green, 'closed'], [null, C.amber, 'caution'], [null, C.red, 'stop']]},
    ],
    keys:[
      {on:'m0', at:[.08, -.085], step:[0, -.028], kind:'rotary', r:.009, items:[[null], [null]]},
      {on:'m2', at:[-.105, .082], kind:'mushroom', r:.016, text:'緊急停車', h:.011, below:.041},
      {on:'m2', at:[-.045, .088], r:.0125, text:'復歸', h:.011, color:C.white, below:.024},
      {on:'m2', at:[-.132, .0], step:[.044, 0], r:.0125, h:.011, below:.025, items:[['開門', C.green], ['選擇', C.coal], ['廣播', C.white], ['空調', C.coal], ['對講', C.white], ['室燈', C.coal], ['關門', C.red]]},
      {on:'m2', at:[-.136, -.078], step:[.039, 0], r:.0125, h:.011, below:.025, items:[['停放', C.red], ['確認', C.white], ['前燈', C.green], ['雨刷', C.green], ['鳴笛', C.white]]},
      {on:'m2', at:[.059, -.078], step:[.039, 0], kind:'key', r:.011, h:.011, below:.027, items:[['模式', C.coal], ['鑰匙', C.coal]]},
      {on:'m2', at:[.137, -.078], r:.0125, text:'洩壓', h:.011, color:C.red, below:.025},
      {on:'m3', at:[-.095, .088], r:.015, text:'啟動', h:.013, color:C.green, below:.031},
    ],
    levers:[
      {type:'reverser', on:'m3', at:[-.085, -.035], kind:'tilt', grip:'bar', deg:[0, -20], brake:[0, 20], len:.05, wide:.045, low:.03, plate:[.06, .1], marks:[[1, '前'], [0, '中'], [-1, '後']]},
      {type:'master', on:'m3', at:[.05, -.006], grip:'ball', len:.09, plate:[.1, .2]},
    ],
    screws:[[-.105, .105], [-.075, .075], [-.147, .147], [-.126, .126]].map(xs => xs.flatMap(x => [[x, .121], [x, -.121]])).map((at, j) => ({on:'m' + j, at, r:.0038})),
    build(b) {
      // 把手換成大圓頭
      b.put(turned([[.018, 0], ...ball(.034, 8).slice(1)], 18), b.place({on:'m3', at:[.05, -.006], lift:.052}), C.black, {gloss:.5, part:b.moves.length - 1});
      const m = b.place({on:'box', at:[0, .158], lift:.004}), w = 1.06, h = .235;
      fittings(b, lid(b, m, w, h, {open:186, color:0xf0f1f0, inner:0xd7dada}), w, h, [-.36, 0, .36], [-.42, -.21, 0, .21, .42]);
      for (const k of [-1, 1]) b.pipe({pts:[[k*.535, -.1, .002], [k*.515, h*.9, -.02]].map(p => new b.T.Vector3(...p).applyMatrix4(m).toArray()), r:.0025, seg:5});
    },
  };

  // 三鶯線：寬圓角窗粗黑框、檯面兩角斜切加藍色飾邊、天藍色吊環。一整片寬液晶，蓋子往左右兩邊翻開，把手在左手
  const HULL = [[-1.24, 0], [-1.24, -.4], [-1.0, -.68], [1.0, -.68], [1.24, -.4], [1.24, 0]];
  const sanying = {
    sketch:true, vmax:80, floor:1.08, eye:[0, 1.46, 1.6], wiper:'y100',
    colors:{wall:0xe7e5e5, front:0xe3e6ea, ceil:0xeef0f2, floor:0x54537b, frame:0x131517},
    shell:{w:2.52, h:2.1, depth:1.85, corner:.3, lean:2},
    front:{sill:.82, tilt:8, bow:.1, panes:[[-1.1, 1.1, .86, 1.9, .115]], rim:{w:.075, h:.02, d:.05, gloss:.4}},
    side:{panes:[[.62, 1.4, .8, 1.76, .1]], rim:{w:.09, h:.014, color:0x3d9ad4, gloss:.3}},
    plates:[
      {name:'bench', at:[0, .75, 0], face:[0, 90], points:HULL, r:.06, d:.05, bevel:.01, step:.5, color:0xe9ebee, gloss:.25},
      {name:'body', at:[0, 0, 0], face:[0, 90], points:HULL.map(([x, y]) => [x*.985, y*.93]), r:.05, d:.75, step:.6, color:0xd6dade, gloss:.2},
      {name:'glass', at:[0, .835, .405], face:[0, 46], points:[[-.5, 0], [.5, 0], [.46, .185], [-.46, .185]], r:.028, d:.02, bevel:.006, color:0x0f141a, gloss:.3},
      {name:'pad', on:'bench', at:[0, -.54], points:[[-.5, -.115], [.5, -.115], [.5, .125], [-.5, .125]], r:.03, d:.006, color:0x252b33, gloss:.25},
    ],
    pipes:[
      {on:'bench', pts:HULL.slice(1, 5).map(([x, y]) => [x, y + .005, -.022]), r:.02, bend:.05, seg:8, color:0x2f7fc4, gloss:.4},
      {pts:[[-.52, .84, .4], [-.48, .955, .28]], r:.009, seg:6, color:C.steel}, {pts:[[.52, .84, .4], [.48, .955, .28]], r:.009, seg:6, color:C.steel},
    ],
    screens:[{on:'glass', at:[0, .095], size:[.6, .145], edge:0, d:0, hz:10, back:'#060c14', draw(c, s, w, h) {
      const v = kmh(s), max = Math.min(80, allowed(s)), over = v > max + 1, R = h*.62, at = k => (180 + 180*clamp(k/80))*RAD;
      // 左：半圓速度
      c.save(); c.translate(R*1.12, h*.76); c.lineWidth = R*.16;
      for (const [k, color] of [[80, '#1b2a3a'], [max, '#2f4c68'], [v, over ? '#ff5a45' : '#35a8f0']]) { c.strokeStyle = color; c.beginPath(); c.arc(0, 0, R*.9, at(0), at(k)); c.stroke(); }
      for (let k = 0; k <= 80; k += 20) mark(c, k, R*.64*Math.cos(at(k)), R*.64*Math.sin(at(k)) + 1, R*.15, {color:'#8fb2cc'});
      c.restore();
      // 中：大數字與段位
      mark(c, v, w*.44, h*.4, h*.6, {weight:700, color:over ? '#ff6a55' : '#fff'}); mark(c, 'km/h', w*.44, h*.82, h*.13, {color:'#8fb2cc'});
      const pull = s.input.emergency ? -1 : s.input.brake > 0 ? -s.input.brake : s.input.power, x = w*.575;
      box(c, x, h*.1, w*.022, h*.8, '#16222f', 1); box(c, x, h*(.5 - .4*Math.max(0, pull)), w*.022, h*.4*Math.abs(pull), pull > 0 ? '#35a8f0' : s.input.emergency ? '#ff4b3e' : '#ffb23a', 0); line(c, x - 3, h*.5, x + w*.022 + 3, h*.5, 1, '#fff');
      mark(c, s.notch.label || '', x + w*.062, h*.5, h*.16, {color:'#ffe06a', weight:700, max:w*.062});
      // 右：下一站與兩節車
      const L = w*.68, W = w*.3, shut = s.doors === 'closed';
      mark(c, '下一站', L, h*.17, h*.13, {align:'left', color:'#8fb2cc'}); mark(c, s.leg.to || '—', L + W, h*.17, h*.2, {align:'right', max:W*.66});
      for (const j of [0, 1]) { box(c, L + j*W*.51, h*.36, W*.49, h*.24, '#1f6ba8', 3); for (const k of [.2, .5, .8]) box(c, L + j*W*.51 + W*.49*k - 5, h*.4, 10, h*.16, shut ? '#6fe0a0' : '#ffb23a', 1); }
      mark(c, '總風 ' + Math.round(s.pressure.main), L, h*.78, h*.13, {align:'left', color:'#cfe0ee'}); mark(c, '軔缸 ' + Math.round(s.pressure.cylinder), L + W, h*.78, h*.13, {align:'right', color:s.pressure.cylinder > 20 ? '#ffb23a' : '#cfe0ee'});
    }}],
    lamps:[
      {on:'glass', at:[-.41, .125], step:[.052, 0], square:[.042, .034], items:[['車門', C.green, 'closed'], ['牽引', C.blue, 'power']]},
      {on:'glass', at:[-.41, .066], step:[.052, 0], square:[.042, .034], items:[['煞車', C.amber, 'brake'], ['電軔', C.amber, 'electric']]},
      {on:'glass', at:[.358, .125], step:[.052, 0], square:[.042, .034], items:[['限速', C.amber, 'warn'], ['確認', C.blue, 'ack']]},
      {on:'glass', at:[.358, .066], step:[.052, 0], square:[.042, .034], items:[['保安', C.red, 'service'], ['緊急', C.red, 'emergency']]},
    ],
    keys:[
      {on:'pad', at:[-.13, .045], step:[.072, 0], kind:'square', r:.016, h:.016, below:.034, items:[['前燈', 0x4a5b6c], ['雨刷', 0x4a5b6c], ['鳴笛', 0x4a5b6c]]},
      {on:'pad', at:[-.13, -.045], step:[.072, 0], kind:'square', r:.016, h:.016, below:.034, items:[['開門', C.green], ['關門', C.yellow], ['確認', C.white]]},
      {on:'pad', at:[.18, .01], kind:'key', r:.015, text:'手動', h:.016, below:.042},
      {on:'pad', at:[.37, .015], kind:'mushroom', r:.019, text:'緊急停車', h:.016, below:.06},
    ],
    levers:[{type:'master', on:'pad', at:[-.36, .005], grip:'pistol', len:.09, plate:[.09, .19], marks:[[1, '牽引'], [0, '惰行'], [-1, '煞車'], [-1.2, '緊急']]}],
    build(b) {
      for (const k of [-1, 1]) {
        const w = .24, h = .49, m = b.place({at:[k*.515, .812, .54], face:[0, 90], turn:-90*k});
        const put = lid(b, m, w, h, {open:180, color:0xe9ebee, inner:0xcfd6dc});
        put(slab(b.T, outline(rect(w - .05, h - .07), .015, 2), .003, .001), 0, h/2, 0x9dbfd8, {gloss:.12});
        put(slab(b.T, outline(rect(.05, .02), .005, 2), .008, .002), 0, h - .018, C.steel, {gloss:.8});
        // 吊環
        for (const z of [.36, 1.0]) b.pipe({pts:[[k*.86, 2.1, z], [k*.86, 1.92, z], [k*.86 - .07, 1.8, z], [k*.86 + .07, 1.8, z], [k*.86, 1.92, z]], r:.011, seg:6, color:0x3d9ad4, gloss:.4});
      }
    },
  };

  // 中捷綠線：倒梯形窗、右低左高的白色檯面、左側 D 形扶手與紅色告示。台在左邊，兩片白側板中間是儀表，雙針速度表
  const noHand = (c, x, y, r) => {
    c.fillStyle = '#2a2d2f'; c.beginPath(); c.roundRect(x - r*.36, y - r*.1, r*.7, r*.62, r*.2); c.fill();
    for (const [k, top] of [[-.28, .42], [-.1, .56], [.08, .54], [.26, .4]]) line(c, x + k*r, y, x + k*r*1.15, y - top*r, r*.15, '#2a2d2f');
    line(c, x + r*.3, y + r*.3, x + r*.56, y + r*.02, r*.16, '#2a2d2f');
    c.lineWidth = r*.17; c.strokeStyle = '#c8242b'; c.beginPath(); c.arc(x, y, r*.9, 0, 7); c.stroke(); line(c, x - r*.62, y - r*.62, x + r*.62, y + r*.62, r*.17, '#c8242b');
  };
  const taichung = {
    sketch:true, vmax:75, floor:1.12, eye:[-.42, 1.46, 1.56], wiper:'tmrt-green', look:{down:8, turn:1.5},
    colors:{wall:0xe5e6e3, front:0xeff0ee, ceil:0xf0f1ee, floor:0x238567, frame:0x1d2022},
    shell:{w:2.66, h:2.1, depth:1.85, waist:.9, lean:4, corner:.24},
    front:{sill:.84, tilt:9, bow:.06, panes:[{pts:[[-.88, .9], [.9, .9], [1.14, 1.8], [1.08, 1.9], [-1.08, 1.9], [-1.14, 1.8]], r:.045}], rim:{w:.022, h:.008, d:.06}},
    side:{panes:[[.6, 1.4, .98, 1.74, .1]], rim:{w:.03, color:0x2a2e30}},
    blocks:[
      {name:'low', at:[.7, .69, .27], face:[0, 90], size:[1.2, .54, .05], r:.015, bevel:.01, step:.5, color:0xe3e6e2, gloss:.25},
      {name:'drawer', at:[.7, .34, .46], size:[1.2, .68, .03], step:9, color:0xd5d9d4, gloss:.2},
      {name:'bench', at:[-.6, .75, .31], face:[0, 90], size:[1.42, .62, .05], r:.015, bevel:.01, step:.5, color:0xe6e9e5, gloss:.25},
      {name:'body', at:[-.6, .37, .57], size:[1.42, .74, .03], step:9, color:0xdcdfda, gloss:.2},
      {name:'panel', at:[-.42, .87, .345], face:[0, 42], size:[1.0, .19, .02], r:.006, step:9, color:0x2b3032, gloss:.2},
      {name:'pad', on:'bench', at:[.18, -.185], size:[1.0, .23, .006], r:.006, step:9, color:0x2b3032, gloss:.2},
      {name:'notice', on:'bench', at:[-.49, -.12], size:[.2, .3, .003], r:.004, step:9, color:0xf7f7f4},
    ],
    plates:[-1, 1].map(k => ({at:[-.42 + k*.515, .8, .44], face:[k*90, 0], points:k < 0 ? [[-.2, 0], [.18, 0], [.16, .03], [-.13, .17], [-.2, .17]] : [[-.18, 0], [.2, 0], [.2, .17], [.13, .17], [-.16, .03]], r:.012, d:.03, bevel:.006, color:0xf0f2ef, gloss:.25})),
    pipes:[{pts:[[-1.335, .92, .48], [-1.12, .92, .48], [-1.12, 1.5, .48], [-1.3, 1.5, .48]], r:.017, bend:.08, seg:8, color:0xc3c7c6, gloss:1}, {on:'drawer', pts:[[-.3, .12, .01], [-.3, .12, .05], [.3, .12, .05], [.3, .12, .01]], r:.01, bend:.03, seg:6}],
    rails:[{on:'low', r:.016, bend:.05, pts:[[-.5, -.2, 0], [-.5, -.2, .07], [.5, -.2, .07], [.5, -.2, 0]]}],
    prints:[
      {on:'low', at:[0, .16], size:[1.0, .05], draw(c, w, h) { for (let x = 6; x < w - 10; x += 17) box(c, x, 4, 9, h - 8, '#3b403e', 4); }},
      {on:'panel', at:[.17, -.01], size:[.11, .11], r:.055, draw(c, w, h) { c.fillStyle = '#15181a'; c.fillRect(0, 0, w, h); c.fillStyle = '#4c5357'; for (let y = 10; y < h; y += 9) for (let x = 10; x < w; x += 9) if (Math.hypot(x - w/2, y - h/2) < 46) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); } }},
      {on:'notice', size:[.19, .29], draw(c, w, h) {
        box(c, 0, 0, w, h*.035, '#c8242b', 0); box(c, 0, h*.965, w, h*.035, '#c8242b', 0); noHand(c, w/2, h*.31, w*.3);
        mark(c, '非工作人員', w/2, h*.61, h*.085, {color:'#222', weight:700}); mark(c, '禁止操作', w/2, h*.71, h*.085, {color:'#222', weight:700}); line(c, w*.15, h*.78, w*.85, h*.78, .8, '#222'); mark(c, 'NON-STAFF', w/2, h*.83, h*.05, {color:'#222'}); mark(c, 'DO NOT OPERATE', w/2, h*.89, h*.05, {color:'#222'});
      }},
    ],
    gauges:[{on:'panel', at:[0, 0], r:.076, max:80, major:10, minor:2, dark:true, rim:C.dark, hands:[['limit', '#ff4a3a'], ['speed', '#f6f6f0']]}],
    screens:[{on:'panel', at:[-.225, 0], size:[.21, .145], d:.008, draw:'train', cars:2, hz:4}],
    lamps:[
      {on:'panel', at:[-.455, .066], step:[0, -.044], square:[.056, .033], items:[['車門', C.green, 'closed'], ['牽引', C.white, 'power'], ['煞車', C.amber, 'brake'], ['電軔', C.amber, 'electric']]},
      {on:'panel', at:[-.386, .066], step:[0, -.044], square:[.056, .033], items:[['限速', C.amber, 'warn'], ['確認', C.blue, 'ack'], ['保安', C.red, 'service'], ['緊急', C.red, 'emergency']]},
    ],
    labels:[{on:'panel', at:[.3, .07], text:'隨車人員操作台', h:.017}],
    keys:[
      {on:'pad', at:[-.4, .012], kind:'mushroom', r:.024, text:'緊急停車', h:.018, below:.075},
      {on:'pad', at:[-.265, .02], kind:'key', r:.015, text:'鑰匙', h:.017, below:.042},
      {on:'pad', at:[-.165, .02], step:[.08, 0], r:.0155, h:.017, below:.042, items:[['開門', C.green], ['關門', C.yellow], ['鳴笛', C.white]]},
      {on:'pad', at:[.09, .02], step:[.07, 0], kind:'toggle', r:.015, h:.017, below:.042, items:[['前燈', 0, 'lights'], ['雨刷', 0, 'wiper']]},
    ],
    levers:[{type:'master', on:'pad', at:[.33, 0], grip:'block', len:.1, wide:.14, color:0x2f7f54, plate:[.09, .2], marks:[[1, '牽引'], [0, '切'], [-1, '煞車'], [-1.2, '緊急']]}],
    build(b) {
      const w = 1.0, h = .24, put = lid(b, b.place({on:'panel', at:[0, .105], lift:.004}), w, h, {open:217, color:0xf0f2ef, inner:0xe3e6e2}), bar = (a, c, d) => slab(b.T, outline(rect(a, c), .005, 2), d, .002);
      for (const x of [-.34, .34]) put(bar(.075, .036, .012), x, .024, C.steel, {gloss:.9});
      put(bar(w - .1, h - .11, .003), 0, h*.58, 0xd3d8d3);
    },
  };

  // 聖誕老人的雪橇（虛構）：露天，木板拼的彎弧前板、金色捲邊。手套拉著韁繩當把手，前面兩頭馴鹿
  const WOOD = [0x8f5d35, 0x7d4f2c, 0x9a673c], GOLD = 0xd9a441, RED = 0xb0252a, FUR = 0xf4eee0, HIDE = 0x9c6135, MANE = 0xe6d3b1, HORN = 0xcfb488, REIN = 0x5d2019;
  const sleigh = {
    sketch:true, vmax:400, floor:1.3, eye:[0, 1.42, 1.5],
    colors:{wall:0xffffff}, shell:{w:2.3, h:2.2, depth:2.4}, front:{sill:.4},
    build(b) {
      const {T} = b, put = (s, m, color, gloss, o) => b.put(s, m, color, {gloss, ...o}), glow = read => b.lamps.push(read) - 1;
      b.body = new Batch();      // 露天的，不要牆和車頂，也沒有玻璃跟雨刷
      b.panes.length = 0;

      // 前板：平面是一段弧，中間低、兩側高。u 從左 −1 到右 1
      const N = 13, edge = u => [1.04*Math.sin(u*1.25)/Math.sin(1.25), .85 + .42*u*u, .88 - .6*Math.cos(u*1.25)], ring = Array.from({length:N + 1}, (_, j) => edge(j/N*2 - 1));
      for (let j = 0; j < N; j++) {
        const [a, c] = [ring[j], ring[j + 1]], w = Math.hypot(c[0] - a[0], c[2] - a[2]), at = [(a[0] + c[0])/2, 0, (a[2] + c[2])/2], face = [Math.atan2(a[2] - c[2], c[0] - a[0])/RAD, 0];
        b.plate({at, face, points:[[-w/2, 0], [w/2, 0], [w/2, c[1]], [-w/2, a[1]]], r:0, d:.02, bevel:.004, step:.4, color:WOOD[j%3], gloss:.2});
        b.plate({at, face, points:[[-w/2, a[1] - .1], [w/2, c[1] - .1], [w/2, c[1]], [-w/2, a[1]]], r:0, d:.03, bevel:.001, step:9, color:RED, gloss:.45});
      }
      const along = (u, n, lift) => Array.from({length:n + 1}, (_, j) => { const [x, y, z] = edge(mix(-u, u, j/n)); return [x, y + lift, z + .015]; });
      b.pipe({pts:along(1, 24, .012), r:.024, bend:0, seg:8, color:GOLD, gloss:1});
      b.pipe({pts:along(.985, 24, -.1).map(([x, y, z]) => [x, y, z + .018]), r:.006, bend:0, seg:5, color:GOLD, gloss:1});
      // 松枝和小燈泡：綠的是走、黃的是煞車、紅的是緊急；都沒有的時候輪流亮
      along(.98, 150, .015).forEach((at, j) => put(turned([[.017, 0], [0, .085]], 4), b.place({at, face:[j*137, j*61 % 75 - 5]}), j%3 ? 0x2f6b45 : 0x1f4b32, .05));
      const busy = s => s.input.emergency ? 2 : s.input.brake > 0 ? 1 : s.input.power > 0 ? 0 : -1;
      along(.94, 20, .055).forEach(([x, y, z], j) => {
        const k = j%3, lit = glow(s => busy(s) === k ? (k === 2 ? .5 + .5*Math.sin(s.t*12) : 1) : busy(s) < 0 && (s.t*1.5 + j) % 3 < 1 ? .7 : .06);
        put(turned(ball(.017, 5), 8), b.place({at:[x, y, z + .035]}), [0x1a7845, 0x7f5715, 0x7f1d17][k], .5, {lit});
      });

      for (const k of [-1, 1]) {
        // 側板、扶手、捲起來的金色渦形
        const top = [[.62, 1.17], [1.0, 1.06], [1.5, 1.06], [2.35, 1.2]], side = [[.62, 0], [2.35, 0], ...[...top].reverse()].map(([z, y]) => [k*z, y]);
        b.plate({at:[k*1.06, 0, 0], face:[-90*k, 0], points:k > 0 ? side : side.reverse(), r:0, d:.03, step:9, color:RED, gloss:.45});
        b.pipe({pts:top.map(([z, y]) => [k*1.05, y, z]), r:.024, bend:.2, seg:8, color:GOLD, gloss:1});
        b.pipe({pts:Array.from({length:26}, (_, j) => { const w = j*.42, r = .15*Math.exp(-w*.16); return [k*(.98 + .02*j/25), 1.2 + r*Math.sin(w), .5 + r*Math.cos(w)]; }), r:.016, bend:0, seg:6, color:GOLD, gloss:1});
        // 提燈
        const ringed = (y, prof, color, gloss, o) => put(turned(prof, 6), b.place({at:[k*.8, y, .42], face:[0, 90]}), color, gloss, o);
        ringed(1.0, [[.05, 0], [.055, .02], [.03, .03], [0, .03]], C.brass, .5);
        ringed(1.03, [[.038, 0], [.046, .06], [.038, .12]], 0x8a5a20, .5, {lit:glow(s => .4 + .6*(s.night > .5) + .04*Math.sin(s.t*9 + k))});
        ringed(1.15, [[.06, 0], [.02, .045], [.012, .06], [0, .062]], C.brass, .5);
        for (let g = 0; g < 6; g++) b.pipe({pts:[1.03, 1.15].map(y => [k*.8 + .047*Math.cos(g*Math.PI/3), y, .42 + .047*Math.sin(g*Math.PI/3)]), r:.0035, seg:4, color:C.brass});
      }

      // 三塊木牌貼著前板的弧：煞車表、速度表、羊皮紙
      for (const [name, x, y, z, turn, w] of [['left', -.63, .8, .475, 21, .3], ['middle', 0, .78, .4, 0, .3], ['right', .63, .8, .475, -21, .4]]) {
        const o = {at:[x, y, z], face:[turn, 32], step:9};
        b.block({...o, size:[w, .225, .02], r:.07, color:GOLD, gloss:.8});
        b.block({...o, name, lift:.01, size:[w - .03, .195, .02], r:.055, color:0x6b4023, gloss:.35});
      }
      b.gauge({on:'middle', at:[0, 0], r:.09, rim:C.brass, major:50, minor:4, hands:[['speed', '#5a1512']]});
      b.gauge({on:'left', at:[0, 0], r:.076, rim:C.brass, unit:'kPa', max:500, major:100, minor:2, name:'煞車', hands:[['cylinder', '#5a1512']]});
      for (const k of [-1, 1]) b.pipe({on:'right', pts:[[-.17, k*.079, .012], [.17, k*.079, .012]], r:.01, seg:8, color:GOLD, gloss:.8});
      b.screen({on:'right', at:[0, 0], size:[.3, .148], edge:0, d:.004, hz:2, back:'#ecdcb4', draw(c, s, w, h) {
        const ink = '#5a2c17', far = Math.max(0, s.toStop);
        mark(c, '下一站', w/2, h*.17, h*.15, {color:'#a3271f', weight:700}); mark(c, s.leg.to || '北極', w/2, h*.5, h*.34, {color:ink, weight:700, max:w*.86});
        mark(c, far > 1000 ? `還有 ${(far/1000).toFixed(1)} 公里` : `還有 ${Math.round(far)} 公尺`, w/2, h*.83, h*.16, {color:ink});
      }});

      // 韁繩穿過前板上的金環。拉起來是煞車，往前放是走
      const hub = b.place({at:[0, .92, .3]}), angle = p => p < -1 ? -23 : p < 0 ? 13*p - 4 : 7*p, pull = b.part(hub, 'x', s => angle(b.value('master', s)), 7);
      b.grab(pull, hub, {type:'master', bind:'master', kind:'tilt', grip:'bar', color:C.red, marks:[[1, '快跑'], [0, '慢走'], [-1, '停'], [-1.2, '緊急']], deg:[0, 7], brake:[-4, -17, -23], angle, r:.045, ends:[-.17, .17].map(x => [[x, .07, .45], [x, .07, .52]])});
      for (const k of [-1, 1]) {
        const eye = [k*.2, .92, .3], hand = [k*.17, .99, .79], fist = b.place({at:hand, face:[180, -8]}), arm = b.along(hand, [k*.29, .58, 1.12]);
        const hold = (s, at, color, gloss) => put(s, at, color, gloss, {part:pull});
        put(turned([[.022, 0], [.028, .006], [.034, 0], [.028, -.006], [.022, 0]], 14), b.place({at:eye}), GOLD, 1);
        hold(pipe([hand, eye], .007, 5), new T.Matrix4(), REIN, .3);
        hold(turned([[0, -.055], [.036, -.05], [.047, -.02], [.049, .025], [.04, .055], [.02, .072], [0, .074]], 14), fist, 0x1f5a3a, .08);
        hold(turned(ball(.02, 5), 8), fist.clone().multiply(new T.Matrix4().makeScale(1, 1, 1.7).setPosition(k*.038, .03, -.01)), 0x1f5a3a, .08);
        hold(turned([[.045, .02], [.066, .035], [.072, .062], [.066, .09], [.045, .1]], 12), arm, FUR, .02);
        hold(turned([[.056, .09], [.075, .25], [.09, .6]], 12), arm, RED, .06);
        b.pipe({pts:[eye, [k*.45, .3, -1.4], [k*.72, .02, -3.6]], r:.007, bend:.8, seg:4, color:REIN, gloss:.2});
      }

      // 馴鹿：y 從軌面算、z 從臀部往前算。後腿被前板和身體擋住，不做
      // 步伐跟著車速：越快腳步越密、跨得越大。再快也不超過一秒五步，不然看起來會倒著跑；步數自己累加，車速一變才不會跳一下
      let steps = 0, last = 0;
      const gait = s => Math.min(1, Math.abs(s.v)/5)*(1 + .5*Math.min(1, Math.abs(s.v)/80));
      const stride = s => { const dt = s.t - last; last = s.t; if (dt > 0 && dt < 1) steps += dt*(5 + 27*(1 - Math.exp(-Math.abs(s.v)/28))); return steps; };
      for (const k of [-1, 1]) {
        const spot = (x, y, z) => [k*.74 + x, y - 1.3, -2.7 - z], beat = k*.95, body = b.place({at:spot(0, .98, 0), face:[180, 0]}), rock = b.part(body, 'x', s => 2.2*gait(s)*Math.sin(stride(s) + beat), 60);
        const on = (s, m, color, gloss) => put(s, m, color, gloss, {part:rock}), off = (m, x, y, z) => m.clone().multiply(new T.Matrix4().makeTranslation(x, y, z));
        on(turned([[0, 0], [.11, .02], [.18, .1], [.2, .28], [.18, .55], [.195, .8], [.2, .95], [.15, 1.1], [0, 1.16]], 14), body, HIDE, .06);
        on(turned([[0, -.05], [.045, -.03], [.05, .01], [.02, .05]], 8), off(body, 0, .1, 0), MANE, .03);
        on(turned([[.19, .4], [.214, .41], [.207, .72], [.19, .73]], 14), body, RED, .12);
        for (const z of [.4, .72]) on(turned([[.2, z - .012], [.219, z], [.2, z + .012]], 14), body, GOLD, .9);
        for (const a of [40, 90, 140]) on(turned(ball(.026, 4), 8), off(body, .225*Math.cos(a*RAD), .225*Math.sin(a*RAD), .56), GOLD, 1);
        on(turned([[.15, 0], [.125, .18], [.095, .42], [0, .5]], 12), b.along(spot(0, 1.04, .94), spot(0, 1.46, 1.28)), MANE, .03);
        const head = b.place({at:spot(0, 1.46, 1.27), face:[180 + k*16, -16]}), out = (...p) => new T.Vector3(...p).applyMatrix4(head).toArray();
        on(turned([[0, -.1], [.07, -.07], [.088, .02], [.076, .13], [.05, .24], [.046, .3], [0, .335]], 12), head, HIDE, .06);
        for (const e of [-1, 1]) {
          on(turned([[0, 0], [.034, .03], [.03, .08], [0, .15]], 6), b.along(out(e*.05, .04, 0), out(e*.2, .07, -.04)), HIDE, .05);
          for (const [r, ...pts] of [[.016, [.045, .06, 0], [.11, .22, -.07], [.23, .36, -.11], [.27, .52, -.05], [.2, .66, .04]], [.012, [.1, .2, -.06], [.12, .3, .12]], [.012, [.23, .36, -.11], [.37, .43, -.15]], [.012, [.27, .5, -.06], [.38, .59, -.1]]])
            on(pipe(pts.map(([x, y, z]) => [e*x, y, z]), r, 5, .08), head, HORN, .1);
          const hip = b.place({at:spot(e*.1, .95, .92), face:[180, -90]});
          put(turned([[.075, -.02], [.062, .2], [.034, .46], [.027, .76], [.036, .85], [.04, .94], [0, .95]], 8), hip, 0x6f4124, .05, {part:b.part(hip, 'x', s => 30*gait(s)*Math.sin(stride(s) + beat + e*.6), 60)});
        }
        b.pipe({pts:[spot(-k*.2, .9, .56), [k*.42, -.62, -.2]], r:.009, seg:4, color:REIN, gloss:.2});
      }

      // 後面是一大袋禮物
      put(turned([[.5, 0], [.62, .25], [.58, .6], [.36, .86], [.13, .98], [.2, 1.1], [0, 1.08]], 16), b.place({at:[0, .1, 2.6], face:[0, 90]}), 0x8c2a24, .05);
      b.block({at:[0, -.02, 1.3], face:[0, 90], size:[2.1, 2.2, .03], step:9, color:0x5a3a22});
    },
  };

  window.DriveCab.add({wenhu, val256, y100, sanying, taichung, 'xmas-sleigh':sleigh});
})();
