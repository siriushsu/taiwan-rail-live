// 輕軌四款：淡海、安坑、高雄 Urbos 3 與 Citadis，加上 0 系新幹線。
// 外形、顏色與配置照公開照片的版型擺，尺寸、刻度與按鈕名稱都是遊戲設定，不是實車數據。
// 規格寫 sketch:true 的，有照片拍不到、照同型車推的部分。
(() => {
  'use strict';
  const {C, VALUE, SAYS, mark, line, box, shape, vert, quad, fill, outline, rect, slab, turned, pipe, pill, ball, clamp, mix} = window.DriveCabParts;
  const RAD = Math.PI/180;

  // ── 幾款共用的件 ──
  // 內彎的台：側面輪廓沿平面折線掃過去。cells 由左到右 [面名, 寬, 往司機轉幾度, 整格另外上色]，mid 那一格的前緣中點放在 at。
  // prof 由下往上 [往前多遠, 高, 這一段的顏色, true＝掛儀表的面]。
  function sweep(b, {at, mid, cells, prof, gloss = .14}) {
    const {T} = b, dirs = cells.map(([,, a]) => [Math.cos(a*RAD), Math.sin(a*RAD)]), path = [[0, 0]];
    cells.forEach(([, w], j) => path.push([path[j][0] + w*dirs[j][0], path[j][1] + w*dirs[j][1]]));
    const off = at.map((x, k) => x - (path[mid][k] + path[mid + 1][k])/2);
    const ahead = path.map((_, j) => { const a = dirs[j - 1] ?? dirs[j], c = dirs[j] ?? a, k = 1 + a[0]*c[0] + a[1]*c[1]; return [(a[1] + c[1])/k, -(a[0] + c[0])/k]; });
    const point = (j, [d, h]) => { const x = path[j][0] + off[0] + ahead[j][0]*d; return [x, h, Math.max(path[j][1] + off[1] + ahead[j][1]*d, b.wall(x, h) + .004)]; };
    prof.slice(1).forEach((q, k) => {
      const p = prof[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]), f = (p[1] - q[1])/l, u = (q[0] - p[0])/l, nv = Math.ceil(l/.12);
      cells.forEach(([name, w,, own], j) => {
        const e = [point(j, p), point(j + 1, p), point(j, q), point(j + 1, q)], s = shape(), nu = Math.ceil(w/.12);
        const n = [j, j + 1].map(i => { const g = Math.hypot(...ahead[i]); return [ahead[i][0]/g*f, u, ahead[i][1]/g*f]; });
        for (let g = 0; g <= nv; g++) for (let i = 0; i <= nu; i++) vert(s, ...[0, 1, 2].map(a => mix(mix(e[0][a], e[1][a], i/nu), mix(e[2][a], e[3][a], i/nu), g/nv)), ...[0, 1, 2].map(a => mix(n[0][a], n[1][a], i/nu)));
        for (let g = 0; g < nv; g++) for (let i = 0; i < nu; i++) { const a = g*(nu + 1) + i; quad(s, a, a + 1, a + nu + 2, a + nu + 1); }
        b.put(s, new T.Matrix4(), own ?? q[2], {gloss});
        if (!q[3] || !name) return;
        const [x, z] = dirs[j], U = new T.Vector3(x, 0, z), V = new T.Vector3(z*u, -f, -x*u);
        b.faces[name] = new T.Matrix4().makeBasis(U, V, U.clone().cross(V)).setPosition(...[0, 1, 2].map(a => (e[0][a] + e[1][a] + e[2][a] + e[3][a])/4));
      });
    });
    const tri = fill(T, prof);
    for (const [j, side] of [[0, -1], [cells.length, 1]]) {
      const s = shape(), cell = cells.at(side < 0 ? 0 : -1), d = dirs.at(side < 0 ? 0 : -1);
      for (const q of prof) vert(s, ...point(j, q), side*d[0], 0, side*d[1]);
      for (let i = 0; i < tri.length; i += 3) s.i.push(tri[i], ...side > 0 ? [tri[i + 1], tri[i + 2]] : [tri[i + 2], tri[i + 1]]);
      b.put(s, new T.Matrix4(), cell[3] ?? prof[1][2], {gloss});
    }
  }

  // 銀圈環鈕。list：[u, v, 顏色, 燈的綁定, 文字, 按下去的綁定]，沒有綁定就是不亮；按下去的沒寫就照字認
  const studs = (b, on, list, o) => list.forEach(([u, v, color, bind, text, press = !!SAYS[text]]) => b.lamp({on, at:[u, v], color, bind:bind ?? (() => 0), text, press, r:.0105, h:.0088, below:-.0205, ...o}));
  // 旋鈕，to 是 snap → 角度
  function knob(b, {to, bind = to === lights ? 'lights' : to && 'wiper', r = .011, color = C.black, base = C.steel, text, h = .0088, ...o}) {
    const m = b.place(o), turns = to && b.part(m, 'z', to, 12), push = b.button(m, {bind, text, r:r*1.4, high:.017, deep:.002, part:turns}), part = turns || push;
    b.put(turned([[r*1.4, 0], [r*1.32, .004], [0, .004]], 14), m, base, {gloss:.6});
    b.put(slab(b.T, outline(rect(r*.62, r*2.2), .002, 1), .017, .002), m, color, {gloss:.35, part});
    if (text) b.label({...o, at:[o.at[0], o.at[1] + .0205], text, h});
  }
  const lights = s => 40 - 40*(s.lights ?? 1), wipers = s => 40 - 40*(s.wiper ?? 0);
  // 鵝頸麥克風，pts 由座到頭
  function mic(b, pts, {r = .0045, head = .011} = {}) {
    b.pipe({pts, r, bend:.07, seg:6, color:C.black, gloss:.35});
    b.put(turned([[r*3.4, 0], [r*3, .012], [0, .014]], 12), b.along(pts[0], pts[1]), C.black, {gloss:.3});
    b.put(turned(pill(head, .045), 10), b.along(pts.at(-2), pts.at(-1)).setPosition(...pts.at(-1)), C.black, {gloss:.25});
  }
  // 遮陽簾：半透明的一片，下緣一根桿、右邊一條拉線
  function blind(b, {at, face, size:[w, h], color, cord}) {
    b.print({at, face, size:[w, h], px:90, gloss:.03, draw(c, W, H) { c.fillStyle = color; c.fillRect(0, 0, W, H); }});
    const m = b.place({at, face}), foot = [-1, 1].map(k => new b.T.Vector3(k*(w/2 + .012), -h/2, 0).applyMatrix4(m).toArray());
    b.pipe({pts:foot, r:.007, seg:6, color:C.black, gloss:.3});
    if (cord) b.pipe({pts:cord, r:.0022, seg:5, color:C.black, gloss:.2});
  }

  // 後照鏡的鏡面
  function chrome(c, w, h) { const g = c.createLinearGradient(0, 0, w, h); [[0, '#a9c3c8'], [.45, '#6e8a8c'], [.5, '#27343a'], [1, '#10171b']].forEach(a => g.addColorStop(...a)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  // 窗下的平台（前緣順著前牆的弧度）、下面的踢腳板、兩側接到側窗的檯塊 [中心 x, 寬, 中心 z, 長]
  function ledge(b, y, {kick, sides, ...o}) {
    const front = Array.from({length:9}, (_, j) => 1.27 - j*.3175).map(x => [x, -b.wall(x, y) - .012]);
    b.plate({at:[0, y, 0], face:[0, 90], points:[[-1.27, -.62], [1.27, -.62], ...front], r:0, d:.02, step:.3, ...o});
    b.block({at:[0, y/2, .6], size:[2.2, y, .02], color:kick});
    for (const [x, w, z, l] of sides) b.block({at:[x, 0, z], face:[0, 90], size:[w, l, y + .015], step:.4, r:.035, ...o});
  }
  // 腳踏板與警醒踏板
  function feet(b, z) {
    b.block({name:'feet', at:[0, .1, z], face:[0, 52], size:[.52, .3, .02], r:.02, color:0x3b3f42});
    b.print({on:'feet', size:[.48, .26], px:300, draw(c, w, h) { for (let j = 0; j < 8; j++) box(c, 14, 14 + j*h*.115, w - 28, 9, '#1c1f21', 4); }});
    b.block({on:'feet', at:[.1, .03], size:[.1, .16, .03], r:.012, bevel:.006, color:C.black});
  }
  // 這一側的門關著
  const shut = side => s => s.doors === 'closed' || s.doorSide !== side;

  // ── 螢幕內容，單位毫米 ──
  const kmh = s => Math.round(Math.abs(s.v)*3.6);
  const clock = s => [s.t/3600%24, s.t/60%60].map(x => String(x | 0).padStart(2, '0')).join(':');
  const far = m => m >= 1000 ? (m/1000).toFixed(1) + ' km' : Math.max(0, Math.round(m)) + ' m';
  const drift = s => { const x = Math.round(s.late || 0); return (x < 0 ? '−' : '+') + (Math.abs(x)/60 | 0) + ':' + String(Math.abs(x)%60).padStart(2, '0'); };
  const urgent = s => s.input.emergency || s.safety.lamps.emergency;
  const poly = (c, color, ...pts) => { c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fillStyle = color; c.fill(); };

  // 電子後視鏡：往後看的車側，電桿照里程往後退；開門的那一側看得到月台與亮著的車門
  const rear = (side, paint, stripe, lean = 0) => (c, s, w, h) => {
    const dark = s.tunnel ? .3 : s.night ? .4 : 1, tone = hex => `rgb(${[16, 8, 0].map(k => (hex >> k & 255)*dark | 0)})`, K = h*.62, x = w*(.5 - side*lean), y = h*.36;
    const at = (out, up, d) => [x + side*out*K/d, y - (up - 2.4)*K/d], wall = (color, lo, hi, a, z, out = -.35) => poly(c, color, at(out, lo, a), at(out, hi, a), at(out, hi, z), at(out, lo, z));
    const open = s.doors !== 'closed' && s.doorSide === (side < 0 ? 'left' : 'right');
    c.fillStyle = tone(0xb0cbdb); c.fillRect(0, 0, w, y); c.fillStyle = tone(0x6f8560); c.fillRect(0, y, w, h - y);
    poly(c, tone(0x8f8c84), at(.6, 0, 60), at(3, 0, 60), at(3, 0, 1.2), at(.6, 0, 1.2));
    if (open) poly(c, tone(0xd2cdbf), at(0, .3, 40), at(4, .3, 40), at(4, .3, 1), at(0, .3, 1));
    for (let k = 0; k < 4; k++) { const d = ((s.m + k*22)%88 + 88)%88 + 3, [u, v] = at(3.6, 0, d); line(c, u, v, u, at(3.6, 6, d)[1], .16*K/d, tone(0x4a4f54)); }
    wall(tone(paint), .3, 3.6, .5, 60); wall(tone(stripe), .3, .8, .5, 60);
    for (const [a, z] of [[.6, 1.5], [1.9, 3], [3.6, 5.4], [6.4, 9], [10.5, 15]]) wall(tone(0x26333b), 1.5, 3, a, z);
    if (open) { wall('#ffe0a0', .4, 3, 1.55, 1.85); wall('#ffe0a0', .4, 3, 5.5, 6.3); box(c, w*(.5 + side*.3) - h*.11, h*.88, h*.22, h*.11, 'rgba(0,0,0,.7)', 1); mark(c, '開門', w*(.5 + side*.3), h*.94, h*.085, {color:'#ffcf3a'}); }
  };
  // 左右兩支鏡頭併在同一片
  const both = (paint, stripe) => (c, s, w, h) => [-1, 1].forEach((k, j) => {
    c.save(); c.translate(j*w/2, 0); c.beginPath(); c.rect(j*2, 0, w/2 - 2, h); c.clip();
    rear(k, paint, stripe, .14)(c, s, w/2, h);
    mark(c, j ? '右側' : '左側', j ? w/2 - 4 : 4, h*.08, h*.09, {align:j ? 'right' : 'left', color:s.night || s.tunnel ? '#dfe8ec' : '#10181c'});
    c.restore();
  });
  // 車內監視：每六秒換一支鏡頭
  const cabin = seat => (c, s, w, h) => {
    const n = (s.t/6 | 0)%5, x = w*(.5 + .06*(n%3 - 1)), y = h*.34, dark = s.night || s.tunnel, day = dark ? '#20303c' : '#bfd8e2';
    c.fillStyle = '#cfd2cd'; c.fillRect(0, 0, w, h);
    poly(c, '#6d7680', [x - w*.09, y + h*.12], [x + w*.09, y + h*.12], [w*.86, h], [w*.14, h]);
    poly(c, '#eef0ec', [x - w*.06, y - h*.1], [x + w*.06, y - h*.1], [w*.72, 0], [w*.28, 0]);
    for (const k of [-1, 1]) {
      const e = k < 0 ? 0 : w;
      poly(c, day, [x + k*w*.13, y - h*.06], [e, h*.06], [e, h*.56], [x + k*w*.13, y + h*.05]);
      for (let j = 0; j < 3; j++) { const z = 1 - j*.32, u = x + k*w*(.14 + .3*z), v = y + h*(.1 + .4*z); box(c, u - w*.075*z, v - h*.24*z, w*.15*z, h*.3*z, seat, 2); }
      line(c, x + k*w*.16, 0, x + k*w*.13, h*.72, 1.2, '#454c50');
    }
    if (dark) box(c, 0, 0, w, h, 'rgba(0,0,0,.4)', 0);
    box(c, 0, h - h*.12, w, h*.12, 'rgba(0,0,0,.55)', 0); mark(c, `車內 ${n + 1}`, 4, h*.94, h*.085, {align:'left'}); mark(c, clock(s), w - 4, h*.94, h*.085, {align:'right'});
  };
  // 列車監控：上排圖示、左邊狀態、右邊出力與煞車兩條
  function cms(c, s, w, h) {
    const u = h/11, rows = [['牽引', Math.abs(s.forces.traction) > 1], ['電軔', s.forces.electric > 1], ['軔缸', s.pressure.cylinder > 20], ['車門', s.doors === 'closed']];
    c.fillStyle = '#122033'; c.fillRect(0, 0, w, h);
    for (let j = 0; j < 7; j++) box(c, 3 + j*(w - 6)/7, 2.5, (w - 6)/7 - 2, u*1.25, j === 6 && urgent(s) ? '#ff4b3e' : j < 3 ? '#3d8bd0' : '#4a5a6a');
    rows.forEach(([text, on], j) => { box(c, 5, u*(2.7 + j*2), 7, u*1.1, on ? '#3fe08a' : '#33475a', 1); mark(c, text, 17, u*(3.3 + j*2), u*1.25, {align:'left', color:on ? '#eafff2' : '#7f95a8'}); });
    [['出力', s.input.power, '#ffd23a'], ['煞車', urgent(s) ? 1 : s.input.brake, urgent(s) ? '#ff4b3e' : '#ffd23a']].forEach(([text, k, color], j) => {
      const x = w*(.62 + j*.2), y = u*2.6, H = u*6.4;
      box(c, x, y, w*.13, H, '#0a1420', 1); box(c, x, y + H*(1 - clamp(k)), w*.13, H*clamp(k), color, 1); mark(c, text, x + w*.065, u*10, u*1.05, {color:'#a9bccb'});
    });
  }
  // 速度模組上面的小液晶：實速與限速
  function lcd(c, s, w, h) { mark(c, kmh(s), w*.4, h*.54, h*.86, {align:'right', color:'#0d1f0c', weight:700}); mark(c, `限 ${Math.round(VALUE.limit(s))}`, w*.95, h*.58, h*.48, {align:'right', color:'#24421f'}); }
  // 司機員介面：亮底、紅色電車圖、下一站與早晚分
  const dmi = paper => (c, s, w, h) => {
    const u = h/11, dark = s.night || s.tunnel, ink = dark ? '#e4e9ea' : '#1c2630', grey = dark ? '#8fa0a8' : '#5b6a72';
    c.fillStyle = dark ? '#1a2229' : paper; c.fillRect(0, 0, w, h);
    box(c, 0, 0, w, u*1.7, '#30566b', 0); mark(c, clock(s), 4, u*.9, u*1.15, {align:'left'}); mark(c, '司機員介面', w - 4, u*.9, u*.95, {align:'right', color:'#d9ecf4'});
    mark(c, '下一站', 4, u*2.7, u, {align:'left', color:grey}); mark(c, s.leg.to || '—', 4, u*4.4, u*1.9, {align:'left', color:ink, max:w - 8});
    for (let j = 0; j < 5; j++) box(c, w*.08 + j*w*.17, u*5.7, w*.16, u*1.35, s.doors === 'closed' ? '#c8322c' : '#e59a1f', 1.5);
    mark(c, '距離', 4, u*8, u*.95, {align:'left', color:grey}); mark(c, far(s.toStop), 4, u*9.6, u*1.45, {align:'left', color:ink});
    mark(c, '早晚分', w - 4, u*8, u*.95, {align:'right', color:grey}); mark(c, drift(s), w - 4, u*9.6, u*1.45, {align:'right', color:s.late > 60 ? dark ? '#ff8a72' : '#b3261e' : ink});
    if (urgent(s)) { box(c, 0, u*5.4, w, u*2, '#c8322c', 0); mark(c, '緊急煞車', w/2, u*6.45, u*1.4, {color:'#fff'}); }
  };

  // 高雄兩款的主螢幕：速度、下一站、車上電容（站間沒有架空線，靠站充電；電量照站間進度示意）
  const klrt = ({head, back, tint}) => (c, s, w, h) => {
    const u = h/12, x = 5 + u*3.6, open = s.doors !== 'closed', left = open ? 1 : clamp(.35 + .65*(s.toStop || 0)/(s.leg.length || 600));
    c.fillStyle = back; c.fillRect(0, 0, w, h);
    box(c, 0, 0, w, u*1.7, head, 0); mark(c, '列車資訊', 5, u*.9, u, {align:'left'}); mark(c, clock(s), w - 5, u*.9, u*1.1, {align:'right'});
    mark(c, kmh(s), w*.31, u*4.3, u*3.4, {align:'right', color:urgent(s) ? '#ff6a5a' : '#fff', weight:700}); mark(c, 'km/h', w*.34, u*5.2, u, {align:'left', color:tint});
    mark(c, `限速 ${Math.round(VALUE.limit(s))}`, w*.34, u*3.3, u, {align:'left', color:tint});
    const [text, color] = urgent(s) ? ['緊急煞車', '#d9372a'] : s.input.brake > 0 ? ['煞車', '#c98a17'] : s.input.power > 0 ? ['牽引', '#2f8f58'] : [kmh(s) ? '惰行' : '停車', '#4a5a64'];
    box(c, w*.62, u*2.5, w*.35, u*3.3, color); mark(c, text, w*.795, u*3.6, u*1.3, {color:'#fff', max:w*.33}); mark(c, s.notch.label || '', w*.795, u*5, u*.9, {color:'#ffffffcc'});
    mark(c, '下一站', 5, u*7.1, u, {align:'left', color:tint}); mark(c, s.leg.to || '—', x, u*7.1, u*1.45, {align:'left', color:'#ffe08a', max:w*.68 - x}); mark(c, far(s.toStop), w - 5, u*7.1, u*1.15, {align:'right'});
    mark(c, '電容', 5, u*9.3, u, {align:'left', color:tint});
    box(c, x, u*8.7, w*.72 - x, u*1.2, '#0008', 1); box(c, x, u*8.7, (w*.72 - x)*left, u*1.2, open ? '#ffd23a' : '#45d07c', 1); mark(c, open ? '充電' : Math.round(left*100) + '%', w - 5, u*9.3, u*1.1, {align:'right'});
    mark(c, '早晚分', 5, u*11.1, u, {align:'left', color:tint}); mark(c, drift(s), x, u*11.1, u*1.1, {align:'left', color:s.late > 60 ? '#ff9a7a' : '#fff'}); mark(c, open ? '車門開啟' : '車門關妥', w - 5, u*11.1, u, {align:'right', color:open ? '#ffb547' : '#62e39a'});
  };
  // 路口號誌：白色直條通行、橫條停止
  function crossing(c, s, w, h) {
    const go = /green|proceed/.test(s.signal?.aspect), d = s.signal?.dist;
    c.fillStyle = '#10181d'; c.fillRect(0, 0, w, h); mark(c, '路口號誌', 4, h*.15, h*.15, {align:'left', color:'#9fb4bf'});
    c.beginPath(); c.arc(w*.24, h*.6, h*.28, 0, 7); c.fillStyle = '#000'; c.fill(); c.lineWidth = .8; c.strokeStyle = '#53636c'; c.stroke();
    if (s.signal) go ? line(c, w*.24, h*.4, w*.24, h*.8, h*.09, '#fff') : line(c, w*.24 - h*.2, h*.6, w*.24 + h*.2, h*.6, h*.09, '#fff');
    mark(c, !s.signal ? '—' : go ? '通行' : '停止', w*.7, h*.5, h*.24, {color:go ? '#62e39a' : '#ffb547'}); if (d > 0) mark(c, far(d), w*.7, h*.8, h*.18);
  }
  // 紅色光點圍成的圓錶，中間是數字，下面是里程
  function led(c, s, w) {
    const R = w/2, v = kmh(s), red = '#ff4030', at = (r, n) => { const a = (225 - n*2.7)*RAD; return [R*r*Math.cos(a), -R*r*Math.sin(a)]; };
    c.translate(R, R);
    for (let n = 0; n <= 100; n += 2) { c.beginPath(); c.arc(...at(.84, n), R*.034, 0, 7); c.fillStyle = v && n <= v + 1 ? red : '#40201c'; c.fill(); }
    for (let n = 0; n <= 100; n += 20) mark(c, n, ...at(.62, n), R*.18, {color:'#dcdcd6'});
    c.beginPath(); c.arc(...at(.95, VALUE.limit(s)), R*.045, 0, 7); c.fillStyle = '#ffd23a'; c.fill();
    mark(c, v, 0, -R*.06, R*.5, {color:red, weight:700}); mark(c, 'km/h', 0, R*.27, R*.15, {color:'#dcdcd6'}); mark(c, String(Math.abs(s.m) | 0).padStart(6, '0'), 0, R*.74, R*.15, {color:red});
  }

  // ── 淡海、安坑：同一個平台 ──
  // 七格內彎的弧台：後視鏡、車內監視、列車監控、速度、司機員介面、按鈕、後視鏡。左扶手台橫握把。
  const newTaipei = ({trim, wall, paint, paper, chair, collar, mirror:[gw, gh], shade, ...rest}) => ({
    vmax:70, floor:.6, eye:[0, 1.25, 1.6], look:{down:8, wide:.92, tall:.84},
    colors:{wall, front:0x2f393e, ceil:0xb9bdb8, floor:0x24282a, frame:C.rubber},
    shell:{w:2.6, h:2.2, depth:2.45, waist:.95, lean:5, corner:.3},
    front:{sill:.82, tilt:24, bow:.2, panes:[[-1.0, 1.0, .84, 1.96, .1]], rim:{w:.02, h:.008}},
    side:{panes:[[.75, 1.6, .84, 1.72, .12]], rim:{w:.02, h:.008}},
    seats:[{at:[0, 1.98], color:0x191b1d}],
    ...rest,
    build(b) {
      const face = C.coal, cap = 0x34393c;
      sweep(b, {at:[0, .8], mid:3, cells:[[null, .024, -21, trim], ['left', .3, -21], ['cms', .18, -8], ['speed', .14, 0], ['dmi', .18, 8], ['keys', .16, 17], ['mirrorR', .12, 26], [null, .024, 26, trim]],
        prof:[[.3, .775], [.05, .742, C.black], [0, .75, trim], [-.014, .766, trim], [-.014, .788, trim], [0, .8, trim], [.115, 1.016, face, true], [.12, 1.03, cap], [.138, 1.036, cap], [.62, .93, cap]]});
      const view = {d:.005, hz:8}, near = rear(-1, paint, trim), inside = cabin(chair);
      feet(b, .62);
      // 左邊兩片合成一張畫，中間用隔板分開，省一次繪製
      b.screen({...view, on:'left', at:[-.002, 0], size:[.262, .13], edge:.011, draw(c, s, w, h) {
        c.save(); c.beginPath(); c.rect(0, 0, 88, h); c.clip(); near(c, s, 88, h); c.restore();
        c.translate(120, 11); inside(c, s, 142, 108); c.translate(-120, -11);
      }});
      b.block({on:'left', at:[-.029, 0], size:[.032, .152, .0068], r:.002, color:C.coal}); for (const k of [-1, 1]) b.block({on:'left', at:[.0585, k*.0595], size:[.146, .013, .0068], r:.001, color:C.black, gloss:.35});
      b.screen({...view, on:'mirrorR', size:[.088, .13], edge:.009, draw:rear(1, paint, trim)});
      b.screen({...view, on:'cms', size:[.142, .108], edge:.014, draw:cms});
      b.screen({...view, on:'dmi', size:[.142, .112], edge:.014, hz:3, draw:dmi(paper)});
      b.screen({...view, on:'speed', at:[0, .083], size:[.094, .034], edge:.006, back:'#7fc06a', draw:lcd});
      studs(b, 'speed', [[-.033, .045, C.yellow], [-.011, .045, C.blue], [.011, .045, C.white], [.033, .045, C.red]], {r:.0055});
      studs(b, 'speed', [[-.058, .03, C.green, 'on'], [.058, .03, C.green, 'closed']], {r:.0045});
      b.gauge({on:'speed', at:[0, -.043], r:.053, dark:true, rim:C.black, max:90, major:10, minor:2, every:2, hands:[['limit', '#ff4a38'], ['speed', '#f6f6f0']]});
      for (const on of ['cms', 'dmi']) b.screws({on, at:[[-.08, .064], [.08, .064], [-.08, -.064], [.08, -.064]], r:.0034});
      // 三欄四排
      const [x, y] = [[-.047, 0, .047], [.081, .03, -.021, -.072]];
      if (collar) b.round({on:'keys', at:[x[0], y[0]], seg:20, prof:[[.0205, 0], [.0205, .002], [0, .002]], color:C.yellow});
      b.key({on:'keys', at:[x[0], y[0]], lift:.002, kind:'mushroom', r:.009}); b.label({on:'keys', at:[x[0], y[0] + .0275], text:'安全煞車', h:.0088});
      studs(b, 'keys', [[x[1], y[0], C.red, 'service', '抑制'], [x[2], y[0], C.amber, 'warn', '警示'], [x[0], y[1], C.blue, 'ack', '確認'], [x[2], y[1], C.green, 'closed', '關門'], [x[2], y[2], C.amber, s => s.input.horn, '喇叭'], [x[2], y[3], C.green, 'release', '復歸']]);
      knob(b, {on:'keys', at:[x[1], y[1]], to:lights, text:'頭燈'}); knob(b, {on:'keys', at:[x[0], y[2]], to:wipers, text:'雨刷'});
      for (const [u, v, text] of [[1, 2, '室燈'], [0, 3, '空調'], [1, 3, '方向']]) knob(b, {on:'keys', at:[x[u], y[v]], text});
      // 右下的五顆與扶手
      b.block({name:'low', at:[.265, .728, .85], face:[-12, 34], size:[.27, .055, .014], r:.012, color:face});
      studs(b, 'low', [[-.1, 0, C.green, shut('left')], [0, 0, C.green, shut('right')], [.05, 0, C.white], [.1, 0, C.white]], {r:.0125});
      knob(b, {on:'low', at:[-.05, 0]});
      b.pipe({on:'low', pts:[[-.15, -.02, -.02], [-.15, -.05, .05], [.15, -.05, .05], [.15, -.02, -.02]], r:.015, bend:.05, color:C.black, gloss:.3});
      // 左扶手台
      b.block({name:'arm', at:[-.45, .3, 1.3], face:[0, 90], size:[.36, .74, .53], r:.05, bevel:.012, color:trim, gloss:.2});
      b.block({name:'armTop', on:'arm', at:[.0, .21], size:[.32, .28, .006], r:.03, color:face});
      b.block({on:'arm', at:[.03, -.17], size:[.17, .34, .045], r:.05, bevel:.015, color:0x191b1d});
      b.lever({type:'tram', on:'armTop', at:[.085, .065], grip:'bar', wide:.12, len:.075, deg:[0, -20], brake:[0, 16, 24], plate:[.1, .14], marks:[[1, '牽引'], [0, '0'], [-1, '煞車'], [-1.2, '緊急']]});
      b.key({on:'armTop', at:[-.02, .06], kind:'rotary'}); b.key({on:'armTop', at:[-.02, -.02], kind:'key', r:.012});
      studs(b, 'armTop', [0, 1, 2, 3].flatMap(j => [[-.075, .09 - j*.05, C.white], [-.12, .09 - j*.05, C.white]]));
      // 窗邊
      for (const k of [-1, 1]) b.block({at:[k*.95, 0, .85], face:[0, 90], size:[.62, 1.4, .68], step:.3, r:.06, color:trim, gloss:.2});
      blind(b, {at:[0, 1.77, .55], face:[0, -24], size:[1.7, .38], color:shade, cord:[[.88, 1.95, .62], [.9, 1.35, .36], [.9, .95, .2]]});
      mic(b, [[.33, .99, .5], [.34, 1.16, .5], [.3, 1.19, .52], [.23, 1.15, .54]]);
      b.block({name:'mirror', at:[.93, 1.45, .43], face:[-42, 0], size:[gw, gh, .02], r:.03, bevel:.006, color:C.black, gloss:.3});
      b.print({on:'mirror', size:[gw - .016, gh - .016], r:.024, gloss:.9, draw:chrome});
      b.pipe({pts:[[.96, 1.45, .43], [1.12, 1.45, .46]], r:.008, color:C.black, gloss:.3});
      b.print({on:'ceil', at:[0, 1.15], size:[1.5, .2], px:300, draw(c, w, h) { for (let j = 0; j < 9; j++) { c.beginPath(); c.arc(w*(j + .5)/9, h/2, h*.3, 0, 7); c.fillStyle = '#15181a'; c.fill(); } }});
    },
  });

  // ── 高雄 Urbos 3 ──
  // 中間一座圓角的儀表罩，兩旁看得到路面；左右各一張豆形台，加一片獨立的斜螢幕
  const caf = {
    vmax:50, floor:.6, eye:[0, 1.3, 1.62], wiper:'klrt-urbos3', look:{down:8, wide:.94, tall:.84},
    colors:{wall:0xe6e8e3, ceil:0xe2e4e0, floor:0x2a2c2e, frame:C.rubber, rear:0xc9ccc7},
    shell:{w:2.65, h:2.25, depth:2.5, waist:1, lean:4, corner:.34},
    front:{sill:.72, tilt:22, bow:.24, panes:[[-1.02, 1.02, .74, 2.0, .2]], rim:{w:.016, h:.006}},
    side:{panes:[[.72, 1.75, .74, 1.76, .18]], rim:{w:.016, h:.006}},
    seats:[{at:[0, 2.0], color:0x1a1c1e}],
    build(b) {
      const body = 0x303437, pad = 0x17191b, view = {d:.006, hz:8};
      ledge(b, .7, {color:C.black, gloss:.45, kick:0x222527, sides:[[-1.14, .34, 1.2, 1.2], [1.14, .34, 1.2, 1.2]]});
      feet(b, .72);
      // 儀表罩
      b.plate({name:'pod', at:[0, .895, .629], face:[0, 22], d:.12, bevel:.016, color:body, points:[[-.46, -.15, .03], [.46, -.15, .03], [.487, .03, .4], [.4, .152, .12], [0, .176, 2], [-.4, .152, .12], [-.487, .03, .4]]});
      b.print({on:'pod', size:[.9, .29], px:900, draw(c) {
        c.strokeStyle = '#15171a'; c.lineWidth = 1.3;
        for (const [x, y, w, h, r] of [[24, 16, 318, 206, [110, 8, 8, 8]], [346, 10, 232, 212, 8], [582, 16, 294, 206, [8, 110, 8, 8]], [70, 226, 760, 56, 8]]) { c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); }
      }});
      b.screen({...view, on:'pod', at:[-.262, .07], size:[.116, .116], edge:.011, draw:led});
      b.screen({...view, on:'pod', at:[.012, .034], size:[.192, .144], edge:.012, draw:klrt({head:'#1d4e74', back:'#0c1a26', tint:'#8fb4cc'})});
      b.screen({...view, on:'pod', at:[.262, .066], size:[.13, .082], edge:.01, hz:4, draw:crossing});
      studs(b, 'pod', [[-.405, .078, C.green, 'closed', '關門'], [-.42, .02, C.yellow, 'open', '月台燈'], [-.42, -.038, C.yellow, null, '渡板']]);
      studs(b, 'pod', [[-.262, -.024, C.red, 'brake'], [-.3, -.052, C.green, s => !s.safety.lamps.cut], [-.224, -.052, C.white, s => s.v === 0]], {r:.0125});
      studs(b, 'pod', [[.195, -.02, C.yellow], [.262, -.02, C.yellow, 'clear'], [.329, -.02, C.yellow]], {r:.0125});
      ['↖', '↑', '↗'].forEach((text, j) => b.label({on:'pod', at:[.195 + j*.067, -.02], lift:.0102, text, h:.015, color:'#1c1a10', glow:.2}));
      studs(b, 'pod', [[.41, .072, C.blue, s => (s.lights ?? 1) > 0, '車燈'], [.425, .012, C.green, 'ack', '確認']]);
      studs(b, 'pod', [[-.31, -.108, C.red, urgent, '緊急'], [-.265, -.108, C.green, shut('left'), '左門'], [-.22, -.108, C.yellow, 'warn', '警示'],
        [-.04, -.108, C.green, shut('right'), '右門'], [.005, -.108, C.green, 'release', '復歸'], [.05, -.108, C.red, 'open', '開門'], [.095, -.108, C.green, 'power', '牽引']], {below:.0215});
      knob(b, {on:'pod', at:[-.165, -.108], to:lights}); knob(b, {on:'pod', at:[-.105, -.108], to:wipers, r:.013}); knob(b, {on:'pod', at:[.16, -.108], color:C.steel, r:.015});
      b.screws({on:'pod', at:[[-.42, -.085], [-.115, -.085], [.145, -.085], [.42, -.085], [-.115, .12], [.145, .12]], r:.0036});
      mic(b, b.trace('pod', [[-.36, .115, 0], [-.36, .115, .035], [-.335, .15, .06], [-.3, .165, .07]]), {r:.0035, head:.009});
      // 左右豆形台
      for (const k of [-1, 1]) {
        const bean = [[-.36, -.36, .06], [.14, -.36, .2], [.31, -.16, .2], [.3, .1, .14], [.2, .3, .1], [-.36, .34, .04]].map(([u, v, r]) => [-k*u, v, r]);
        b.plate({name:k < 0 ? 'west' : 'east', at:[k*.62, .77, 1.08], face:[0, 90], points:k < 0 ? bean : bean.reverse(), d:.11, bevel:.014, color:body, gloss:.18});
        const [on, u] = [k < 0 ? 'west' : 'east', k*.03];
        b.round({on, at:[u, .22], seg:14, prof:[[.05, 0], [.045, .012], [.018, .02], [.018, .05], [0, .05]], color:C.black});
        b.block({name:on + 'Hood', at:[k*.645, 1.02, .72], face:[-k*27, 10], size:[.2, .27, .055], r:.022, bevel:.012, color:0x26292b, gloss:.2});
        b.screen({...view, on:on + 'Hood', size:[.15, .205], edge:.007, draw:rear(k, 0xeceeea, 0x1f6b48)});
      }
      b.lever({type:'tram', on:'west', at:[.19, .055], grip:'bar', wide:.12, len:.085, stem:C.black, deg:[0, -20], brake:[0, 16, 24], plate:[.075, .14], marks:[[1, '牽引'], [0, '0'], [-1, '煞車'], [-1.2, '緊急']]});
      b.block({on:'west', at:[.2, -.2], turn:18, size:[.12, .27, .05], r:.055, bevel:.018, color:pad, gloss:.3});
      b.round({on:'west', at:[.03, .1], prof:[[.018, 0], [.018, .022], [0, .022]], color:C.yellow}); b.key({on:'west', at:[.03, .1], lift:.02, kind:'mushroom', r:.012});
      b.key({on:'west', at:[-.08, .02], kind:'key', r:.014}); b.key({on:'west', at:[-.07, -.08], kind:'rotary', r:.013});
      studs(b, 'west', [[.1, .1, C.white], [.1, .05, C.red]]);
      studs(b, 'east', [[-.21, .1, C.green], [-.17, .125, C.white], [-.22, .05, C.white], [-.175, .075, C.red], [-.215, 0, C.blue], [-.165, .025, C.white, s => s.wiper > 0, null, 'wiper'], [-.205, -.05, C.red], [-.155, -.025, C.yellow, s => s.input.horn, null, 'horn']], {r:.0125});
      b.round({on:'east', at:[-.085, .06], seg:22, prof:[[.012, 0], [.012, .016], [.036, .02], [.037, .027], [.028, .036], [0, .04]], color:0xc2453c, gloss:.35});
      b.block({name:'foot', on:'east', at:[-.06, .2], size:[.07, .05, .006], color:C.dark}); mic(b, b.trace('foot', [[0, 0, 0], [0, 0, .12], [0, .01, .25], [0, -.012, .28]]), {r:.0055, head:.015});
      // 遮陽簾與右上後照鏡
      const grey = 'rgba(58,62,64,.93)';
      blind(b, {at:[0, 1.8, .56], face:[0, -22], size:[1.72, .4], color:grey, cord:[[.9, 1.95, .62], [.92, 1.35, .34], [.92, .85, .15]]});
      b.block({name:'mirror', at:[.94, 1.5, .45], face:[-42, 0], size:[.13, .2, .03], r:.05, bevel:.008, color:C.black, gloss:.3}); b.pipe({pts:[[.95, 1.6, .45], [.99, 1.8, .55]], r:.007, color:C.black, gloss:.3});
      b.print({on:'mirror', size:[.11, .18], r:.042, gloss:.9, draw:chrome});
    },
  };

  // ── 高雄 Citadis 305 ──
  // 白色台罩從中間一路包到右翼，右下是一塊斜放的按鈕台；左邊獨立一張台，直立握把
  const citadis = {
    vmax:50, floor:.6, eye:[0, 1.28, 1.6], wiper:'klrt-urbos3', look:{down:8, wide:.92, tall:.84}, sketch:true,
    colors:{wall:0xd3d8d6, ceil:0xc9cecc, floor:0x3d4a4a, frame:C.rubber, rear:0xbfc5c3},
    shell:{w:2.65, h:2.25, depth:2.5, waist:1, lean:4, corner:.3},
    front:{sill:.76, tilt:26, bow:.22, panes:[[-1.02, 1.02, .78, 1.96, .16]], rim:{w:.018, h:.006}},
    side:{panes:[[.78, 1.75, .78, 1.74, .14]], rim:{w:.018, h:.006}},
    seats:[{at:[0, 1.98], color:0x1b2a26}],
    build(b) {
      const cover = 0xe1e5e2, face = 0x212426, body = 0xb4bbb9, view = {d:.005, hz:8};
      ledge(b, .74, {color:cover, gloss:.2, kick:0x2a2d2f, sides:[[-.82, .9, .95, .7], [1, .7, .95, .7]]});
      sweep(b, {at:[-.07, .8], mid:1, cells:[['meter', .15, -9], ['main', .235, 0], ['view', .22, 12], [null, .05, 31], ['wing', .25, 50], [null, .02, 50, cover]],
        prof:[[.3, .8], [.03, .79, face], [0, .815, face], [0, .86, face], [.085, 1.062, face, true], [.068, 1.066, cover], [.062, 1.08, cover], [.078, 1.096, cover], [.17, 1.1, cover], [.7, .9, cover]]});
      feet(b, .76);
      // 左上小圓錶、四周一圈按鍵的主螢幕、側面鏡頭
      b.block({name:'dial', on:'meter', at:[-.021, .034], size:[.1, .1, .006], color:C.black}); b.gauge({on:'dial', r:.039, dark:true, rim:C.black, max:80, major:20, minor:4, hands:[['speed', '#f6f6f0']]});
      studs(b, 'meter', [[-.052, -.046, C.red, urgent], [-.016, -.046, C.white, 'closed'], [-.052, -.082, C.white, 'electric']], {r:.0125});
      b.block({on:'meter', at:[.034, -.064], size:[.056, .072, .004], color:cover}); knob(b, {on:'meter', at:[.034, -.064], lift:.004, to:lights, r:.015});
      mic(b, b.trace('meter', [[.052, .078, 0], [.052, .085, .03], [.03, .125, .05], [-.01, .13, .06]]), {r:.0035, head:.009});
      b.print({on:'main', size:[.222, .196], r:.008, lift:.0004, draw(c, w, h) {
        c.fillStyle = '#131516'; c.fillRect(0, 0, w, h);
        const tile = (x, y) => { c.lineWidth = .9; c.strokeStyle = '#c9cfcd'; c.strokeRect(x - 5, y - 5, 10, 10); };
        for (let j = 0; j < 10; j++) for (const y of [11, h - 11]) tile(31 + j*17.8, y);
        for (let j = 0; j < 6; j++) for (const x of [12, w - 12]) tile(x, 36 + j*24.8);
      }});
      b.screen({...view, on:'main', size:[.172, .142], edge:.004, d:.003, draw:klrt({head:'#1f6a4b', back:'#0a1c15', tint:'#8fd0ae'})});
      b.screen({...view, on:'view', at:[0, .014], size:[.196, .142], edge:.008, draw:both(0xeceeea, 0x1f6b48)});
      // 右下的斜台與右翼
      b.plate({name:'pult', at:[.25, .85, .95], face:[0, 68], d:.014, bevel:.004, color:face, points:[[-.02, -.15, .04], [.13, -.19, .05], [.2, -.1, .03], [.05, .105, .01], [-.19, .15, .02]]});
      const row = (v, from, ...list) => studs(b, 'pult', list.map(([color, bind], j) => [from + j*.043, v, color, bind]), {r:.0125});
      row(.098, -.13, [C.white], [C.yellow, 'warn'], [C.yellow, 'open'], [C.yellow]); row(.052, -.105, [C.blue, 'ack'], [C.yellow, shut('left')], [C.white, 'closed'], [C.yellow, shut('right')]);
      row(.006, -.075, [C.white, s => s.wiper > 0], [C.white], [C.yellow, s => s.input.horn], [C.amber, 'vigilance']); row(-.04, -.045, [C.white], [C.blue, 'release'], [C.white]);
      b.round({on:'pult', at:[.105, -.045], prof:[[.018, 0], [.018, .022], [0, .022]], color:C.yellow}); b.key({on:'pult', at:[.105, -.045], lift:.02, kind:'mushroom', r:.012});
      b.screen({...view, on:'wing', at:[-.055, .045], size:[.1, .072], edge:.007, hz:4, draw:crossing});
      studs(b, 'wing', [[-.085, -.03, C.white], [-.05, -.03, C.white, 'power'], [-.015, -.03, C.red, 'service'], [-.085, -.07, C.white], [-.05, -.07, C.amber, 'brake'], [-.015, -.07, C.white]], {r:.0115});
      for (const [v, to] of [[.045, wipers], [-.04]]) { b.round({on:'wing', at:[.058, v], seg:20, prof:[[.034, 0], [.033, .003], [0, .003]], color:cover}); knob(b, {on:'wing', at:[.058, v], lift:.003, to, r:.015}); }
      b.phone({at:[.6, .93, 1.12], face:[-62, 12], cord:.26});
      // 左邊獨立的台
      b.block({name:'west', at:[-.72, 0, 1.12], face:[0, 90], size:[.66, .72, .845], step:.3, r:.05, bevel:.014, color:body, gloss:.2});
      b.block({name:'westTop', on:'west', at:[.06, .05], size:[.46, .46, .005], r:.03, color:face});
      b.block({name:'stand', at:[-.7, .915, .76], face:[14, 24], size:[.5, .15, .03], r:.02, bevel:.004, color:face});
      studs(b, 'stand', [[-.02, .035, C.white], [.03, .035, C.green, shut('left')], [.08, .035, C.white], [.14, .035, C.amber, 'open'], [.19, .035, C.green, shut('right')], [.03, -.03, C.green, 'closed'], [.09, -.03, C.white]], {r:.0125});
      b.block({on:'stand', at:[-.045, -.028], size:[.05, .06, .004], color:cover}); knob(b, {on:'stand', at:[-.045, -.028], lift:.004, r:.014});
      b.lever({type:'tram', on:'westTop', at:[.205, .075], len:.105, deg:[0, -20], brake:[0, 16, 24], plate:[.08, .13], marks:[[1, '牽引'], [0, '0'], [-1, '煞車'], [-1.2, '緊急']]});
      // 遮陽簾與右上後照鏡
      blind(b, {at:[0, 1.77, .6], face:[0, -26], size:[1.74, .48], color:'rgba(30,34,33,.94)', cord:[[.9, 1.95, .7], [.92, 1.35, .4], [.92, .88, .2]]});
      b.block({name:'mirror', at:[.86, 1.47, .5], face:[-42, 0], size:[.15, .17, .03], r:.03, bevel:.008, color:C.black, gloss:.3}); b.print({on:'mirror', size:[.13, .15], r:.022, gloss:.9, draw:chrome});
      b.pipe({pts:[[.89, 1.53, .5], [1.0, 1.7, .6]], r:.007, color:C.black, gloss:.3});
    },
  };

  // ── 0 系 ──
  // 駕駛座在左。橫條速度表在遮光罩裡，左手平轉的軔機把，右手前後扳的彎桿電門
  // 橫條速度表：上排是車內信號，亮的那一格是現在的允許速度；下面紅帶伸到現在的速度
  function ribbon(c, s, w, h) {
    const dark = s.night || s.tunnel, ink = '#18231d', at = v => w*(.07 + .86*v/260), list = [30, 70, 120, 170, 220], now = list.filter(x => x <= VALUE.limit(s) + 1).at(-1);
    c.fillStyle = dark ? '#8fae8c' : '#cfe3c6'; c.fillRect(0, 0, w, h);
    mark(c, '×', at(0), h*.17, h*.24, {color:now ? '#93a88c' : '#c81f16', weight:700});
    for (const x of list) {
      const on = x === now;
      c.beginPath(); c.arc(at(x), h*.17, h*.13, 0, 7); c.fillStyle = on ? '#fffbe6' : 'rgba(0,0,0,.05)'; c.fill();
      c.lineWidth = on ? 1 : .4; c.strokeStyle = on ? ink : '#93a88c'; c.stroke();
      mark(c, x, at(x), h*.18, h*.13, {color:on ? ink : '#7f967a', weight:700});
    }
    box(c, at(0), h*.38, at(260) - at(0), h*.13, '#f2f5ea', 0); box(c, at(0), h*.38, at(Math.min(260, kmh(s))) - at(0), h*.13, '#d3281b', 0);
    for (let x = 0; x <= 260; x += 5) line(c, at(x), h*.53, at(x), h*(x%10 ? .6 : .66), x%10 ? .5 : .9, ink);
    for (const x of [0, 30, 70, 120, 170, 220, 260]) mark(c, x, at(x), h*.8, h*.18, {color:ink, weight:700});
    mark(c, 'km/h', w*.955, h*.94, h*.09, {color:ink});
  }
  // 前後扳的細桿：pts 是桿子的形狀（原點在轉軸），頂端一顆黑球。marks：[[沿槽的位置, 字, 值], …]
  function rod(b, {on, at, bind, angle, marks, pts, r = .008, size = .022, slot:[w, h] = [.055, .15]}) {
    const T = b.T, m = b.place({on, at, lift:-.04}), part = b.part(m, 'x', s => angle(b.value(bind, s))), end = pts.at(-1), u = at[0] + (bind === 'power' ? .075 : .055);
    b.grab(part, m, {type:bind, bind, kind:'tilt', grip:'ball', color:C.black, marks:marks.map(([, text, p]) => [p, text]), deg:[angle(0), angle(1)], brake:[angle(0), angle(-1)], angle, r:size, ends:[[end, end]]});
    for (const [v, text, p] of marks) { b.label({on, at:[u, v], text, h:.013}); b.notch(p, {on, at:[u, v]}); }
    b.block({on, at, size:[w, h, .004], r:.004, color:0x7a5a3a, gloss:.6}); b.print({on, at, size:[.018, h - .02], r:.008, lift:.0046, draw(c, W, H) { c.fillStyle = '#0a0b0b'; c.fillRect(0, 0, W, H); }});
    b.put(pipe(pts, r, 8, .05), m, C.steel, {gloss:1, part});
    b.put(turned(ball(size), 14), m.clone().multiply(new T.Matrix4().makeTranslation(end[0], end[1], end[2] - size*.4)), C.black, {gloss:.5, part});
  }
  const shinkansen0 = {
    vmax:220, floor:1.3, eye:[-.62, 1.35, 1.35], wiper:'c371', look:{down:8, wide:.92, tall:.9},
    colors:{wall:0xa9bba5, front:0x86a08a, ceil:0xdad6c6, floor:0x4a4a3c, frame:0x5d7a68, desk:0x1d4a3b, panel:0x2a5e4e, brow:0x1d4a3b, shelf:0x1d4a3b, kick:0x7f967f, rear:0x9db09a},
    shell:{w:3, h:2.1, depth:2.3, waist:1.05, lean:14, corner:.4},
    front:{sill:.96, tilt:36, bow:.3, panes:[{pts:[[-1.2, .99], [-.05, .99], [-.05, 1.68], [-.98, 1.68]], r:.05}, {pts:[[.05, .99], [1.2, .99], [.98, 1.68], [.05, 1.68]], r:.05}], rim:{w:.024, h:.008}},
    side:{panes:[{pts:[[.44, .99], [.84, .99], [.84, 1.54], [.81, 1.54]], r:.03}, [.93, 1.55, 1.0, 1.54, .07]], rim:{w:.03, color:C.steel, gloss:.9}},
    desk:{x:0, z:.85, w:2.94, y:.88, top:[.2, 3], panel:[.25, 62], brow:[.02, .03], gloss:.45},
    seats:[{at:[-.62, 1.76], color:0x6d605c}],
    rails:[{on:'left', pts:[[.9, .84, .06], [1.6, .84, .06]]}, {on:'ceil', pts:[[-.2, 1.3, .08], [.9, 1.3, .08]]}],
    build(b) {
      const deep = 0x1d4a3b, green = 0x2a5e4e, x = -.6;
      // 淺綠錶面的圓錶
      const dial = (at, r, o) => {
        b.gauge({on:'panel', at, r, rim:C.dark, minor:5, ...o});
        b.print({on:'panel', at, size:[2*r, 2*r], r, lift:.0026, px:300, glow:.85, draw(c, w) { c.fillStyle = 'rgba(96,186,132,.42)'; c.fillRect(0, 0, w, w); }});
      };
      // 遮光罩與橫條速度表
      b.block({name:'hood', on:'panel', at:[x, .038], size:[.43, .15, .028], color:green, gloss:.35});
      b.screen({on:'hood', size:[.33, .104], edge:.012, d:.006, frame:0x3a6d5b, hz:12, draw:ribbon});
      for (const k of [-1, 1]) {
        b.pipe({on:'hood', pts:[[k*.192, -.045, 0], [k*.192, -.045, .024], [k*.192, .045, .024], [k*.192, .045, 0]], r:.0045, bend:.02, seg:6, gloss:1});
        b.faces.cheek = b.spot('panel', [x + k*.224 - .006, .04]).multiply(new b.T.Matrix4().makeRotationY(Math.PI/2));
        b.plate({on:'cheek', points:[[-.045, -.08], [0, -.08], [0, .09], [-.095, .09]], d:.012, color:deep, gloss:.35});
      }
      b.block({on:'panel', at:[x, .13], size:[.46, .012, .095], color:deep, gloss:.35});
      const bar = [['緊急', C.red, urgent], ['電軔', C.amber, 'electric'], ['切電', C.amber, 'cut'], ['ATC', C.white, 'service'], ['滑行', C.amber, s => s.slide > .3], ['空轉', C.amber, s => s.slip > .3],
        ['力行', C.white, 'power'], ['軔機', C.amber, 'brake'], ['關門', C.white, 'closed'], ['超速', C.red, 'overspeed'], ['低壓', C.red, 'air']];
      b.lamp({on:'panel', at:[x - .165, -.066], step:[.033, 0], square:[.013, .03], items:bar.map(([, ...q]) => [null, ...q])});
      bar.forEach(([text], j) => b.label({on:'panel', at:[x - .165 + j*.033, -.095], text, h:.0095, color:'#dfe6d6'}));
      // 兩顆小壓力表、電壓與電流
      dial([-.885, .064], .036, {rim:C.brass, unit:'kg/cm²', max:10, major:5, name:'總風', hands:[['main', '#b3261e']]});
      dial([-.885, -.034], .036, {rim:C.brass, unit:'kg/cm²', max:10, major:5, name:'軔缸', hands:[['cylinder', '#15181a']]});
      dial([-.303, .056], .042, {unit:'kV', max:30, major:10, name:'電壓', hands:[[s => s.safety.lamps.neutral ? 0 : 25 - s.input.power, '#15181a']]});
      dial([-.203, .056], .042, {unit:'A', max:400, major:100, name:'電流', hands:[['amps', '#15181a']]});
      // 紅色圓燈鈕、旋鈕與扳鈕，下面都有小銘牌
      b.round({on:'panel', at:[-.112, .056], seg:20, prof:[[.034, 0], [.032, .008], [.02, .01], [0, .01]], color:C.black, gloss:.4}); studs(b, 'panel', [[-.112, .056, C.red, 'ack', null, 'ack']], {r:.013, lift:.008});
      ['前燈', '雨刷', '室燈', '撒砂', '確認'].forEach((text, j) => b.label({on:'panel', at:[-.33 + j*.052, -.088], text, h:.0095, color:'#20281f', back:'#cfc8a4', glow:.5}));
      b.key({on:'panel', at:[-.33, -.048], step:[.052, 0], kind:'toggle', r:.012, items:[[null, 0, 'lights'], [null, 0, 'wiper'], [null, 0, 'cabin'], [null, 0, 'sand']]}); knob(b, {on:'panel', at:[-.122, -.048], r:.013, bind:'ack'});
      // 中央話筒與第二座速度表
      b.block({on:'panel', at:[-.02, .004], size:[.1, .225, .004], color:C.yellow}); b.phone({on:'panel', at:[-.02, .01], lift:.003, color:0xbdb59c, cord:.09});
      b.block({name:'mate', at:[-.06, 1.165, .3], face:[-16, 10], size:[.34, .13, .1], r:.01, color:deep, gloss:.35}); b.block({on:'mate', at:[0, .07], size:[.36, .012, .06], color:deep, gloss:.35});
      b.screen({on:'mate', size:[.29, .092], edge:.01, d:.005, frame:0x3a6d5b, hz:3, draw:ribbon});
      // 副座那一側：斷路器、電流棒、旋鈕
      b.print({on:'panel', at:[.67, 0], size:[1.06, .22], px:900, glow:.3, draw(c, w) {
        for (let j = 0; j < 30; j++) {
          const u = 240 + j*21, v = 24 + j*.6;
          box(c, u, v, 13, 24, '#141617', 2); box(c, u + 3, v + 3, 7, 9, j%9 === 3 ? '#b3261e' : '#54595b', 1); box(c, u, v + 29, 13, 20, '#cfc8a4', .5);
        }
        box(c, 210, 110, 220, 84, '#17392e', 4); box(c, 224, 120, 192, 58, '#c9bd8e', 1);
        for (let j = 0; j < 5; j++) { line(c, 250 + j*35, 128, 250 + j*35, 172, 1.4, '#2c2a20'); line(c, 240 + j*35, 150, 260 + j*35, 150, 3, '#2c2a20'); }
        for (let j = 0; j < 9; j++) { c.beginPath(); c.arc(560 + j*28, 128, 9, 0, 7); c.fillStyle = '#121414'; c.fill(); box(c, 551 + j*28, 144, 18, 11, '#cfc8a4', .5); }
        box(c, w - 210, 118, 160, 60, '#17392e', 4);
      }});
      dial([.16, .05], .042, {unit:'V', max:150, major:50, name:'控制', hands:[[() => 100, '#15181a']]}); knob(b, {on:'panel', at:[.27, .06], r:.022}); knob(b, {on:'panel', at:[.27, -.04], r:.022});
      // 左手平轉軔機把、逆轉桿、右手彎桿電門
      b.round({on:'top', at:[-.99, .03], seg:20, prof:[[.052, 0], [.052, .012], [.042, .016], [.04, .032], [0, .032]], color:deep, gloss:.5});
      b.lever({type:'auto', on:'top', at:[-.99, .03], lift:.03, len:.15, color:C.steel, deg:[92, 34, 6], marks:[]});
      rod(b, {on:'top', at:[-.72, -.01], bind:'reverser', angle:p => 22*p - 2, marks:[[.035, '前', 1], [0, '中', 0], [-.035, '後', -1]], pts:[[0, 0, 0], [0, 0, .115]], r:.0055, size:.015, slot:[.045, .1]});
      rod(b, {on:'top', at:[-.42, -.01], bind:'power', angle:p => mix(-20, 14, p), marks:[[.05, '切', 0], [-.05, '全', 1]], pts:[[0, 0, 0], [0, 0, .07], [.012, .03, .13], [.03, .035, .185]], slot:[.07, .15]});
      // 藍色遮陽板
      for (const k of [-1, 1]) b.print({at:[k*.58, 1.7, .7], face:[0, -58], size:[1.04, .27], r:.03, px:60, gloss:.7, draw(c, w, h) { c.fillStyle = 'rgba(16,44,160,.8)'; c.fillRect(0, 0, w, h); }});
      b.pipe({pts:[[-1.1, 1.66, .6], [1.1, 1.66, .6]], r:.012, color:0x5d7a68, gloss:.3});
    },
  };

  window.DriveCab.add({
    caf, citadis, shinkansen0,
    danhai:newTaipei({trim:0x2f9f93, wall:0x3b4648, paint:0xe8eeec, paper:'#e9ecea', chair:'#2f8fae', mirror:[.1, .2], shade:'rgba(16,22,25,.9)', wiper:'danhai-lrt'}),
    ankeng:newTaipei({trim:0xb49a63, wall:0x3a423c, paint:0xd6be82, paper:'#efe8d4', chair:'#b99a5b', collar:true, mirror:[.16, .1], shade:'rgba(20,22,22,.94)', wiper:'ankeng-lrt', sketch:true}),
  });
})();
