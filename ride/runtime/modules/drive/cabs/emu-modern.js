// 台鐵近代電聯車六款，和台面同一路數的 E500 電力機車。
// 外形、顏色與儀表的種類、排列照公開照片的版型擺；尺寸、刻度與螢幕內容都是遊戲設定，不是量過的實車數據。
// sketch:true 的規格有些地方查不到照片，用同年代車種的樣子補。
(() => {
  'use strict';
  const {C, SAYS, mark, line, box, turned, slab, outline, clamp, mix} = window.DriveCabParts;
  const RAD = Math.PI/180, SILVER = 0xb0b3ae, PLATE = 0x282a2c;
  const kmh = s => Math.abs(s.v)*3.6, hms = s => new Date(1e3*Math.max(0, s.t || 0)).toISOString().slice(11, 19), far = m => m > 999 ? (m/1000).toFixed(1) + 'k' : String(Math.max(0, Math.round(m)));
  const dot = (c, x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };

  // ── 螢幕。都用寬 100、高 75 的格子畫 ──
  // 七段數字，沒亮的段留一點影子
  const STROKE = {a:[0, 0, 1, 0], b:[1, 0, 1, .5], c:[1, .5, 1, 1], d:[0, 1, 1, 1], e:[0, .5, 0, 1], f:[0, 0, 0, .5], g:[0, .5, 1, .5]};
  const DIGIT = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  function led(c, text, x, y, h, on, off) {
    [...text].forEach((d, j) => {
      for (const [k, [a, b, e, f]] of Object.entries(STROKE)) {
        const p = (e - a)*.16, q = (f - b)*.16, X = v => x + h*(j*.8 + v*.52), Y = v => y + h*v;
        line(c, X(a + p), Y(b + q), X(e - p), Y(f - q), h*.13, DIGIT[d]?.includes(k) ? on : off);
      }
    });
  }
  // 數位車速窗：三位數，下面一小排是里程
  const speedo = (b, o, on = '#ff5a45') => b.screen({size:[.1, .075], edge:.008, d:.008, hz:10, back:'#0d0f10', ...o, draw(c, s, w, h) {
    c.scale(w/100, h/75);
    c.lineWidth = 1.4; c.strokeStyle = '#8c9294'; c.strokeRect(14, 9, 72, 38);
    led(c, String(Math.round(kmh(s))).padStart(3), 21, 13.5, 29, on, '#23282a');
    led(c, String((s.m || 0)/1000 | 0).padStart(6, '0'), 24, 55, 10, '#ff3b30', '#2a1615');
    mark(c, 'km/h', 80, 60, 7, {color:'#9aa1a3'}); dot(c, 9, 66, 4, '#2fd67c');
  }});

  // 車上保安：白色圓弧到允許速度為止，黃色直條是到目標的距離
  const WARN = {doors:'車門未關', vigilance:'請按警醒', neutral:'前方無電', rollback:'列車後溜'};
  function dmi(c, s, w, h) {
    c.scale(w/100, h/75);
    const v = kmh(s), {safety:o, limit} = s, allow = o.allowKmh ?? limit.now, goal = o.targetKmh ?? limit.next?.kmh, dist = o.targetDist ?? limit.next?.dist;
    const X = 36, Y = 41, at = k => (125 + 290*clamp(k/180))*RAD;
    const ring = (a, b, color) => { c.beginPath(); c.arc(X, Y, 23.5, at(a), at(b)); c.lineWidth = 5; c.strokeStyle = color; c.stroke(); };
    ring(0, 180, '#454b4f'); ring(0, allow, '#f0f3f4');
    if (v > allow + .5) ring(allow, v, '#ff3d30');
    for (let k = 0; k <= 180; k += 10) {
      const q = Math.cos(at(k)), p = Math.sin(at(k)), big = k%30 === 0;
      line(c, X + q*(big ? 17.4 : 18.8), Y + p*(big ? 17.4 : 18.8), X + q*20.4, Y + p*20.4, .6, '#dfe5e7');
      if (big) mark(c, k, X + q*13.7, Y + p*13.7, 3.8, {color:'#dfe5e7'});
    }
    line(c, X, Y, X + 20*Math.cos(at(v)), Y + 20*Math.sin(at(v)), 1.6, '#fff');
    dot(c, X, Y, 9, '#f0f3f4'); mark(c, Math.round(v), X, Y + .2, 9.4, {color:'#101214', weight:700});
    box(c, X - 11, Y + 19.5, 22, 6, '#b99be6', .8); mark(c, s.leg.to || '—', X, Y + 22.7, 4.6, {color:'#1c1326', max:21});
    mark(c, 'ATP 模式', 26, 5, 4.4, {align:'left'}); mark(c, hms(s), 4, 5, 3.6, {align:'left', color:'#aeb7bb'}); mark(c, o.mode === 'restricted' ? '限速運轉' : o.mode === 'isolated' ? '保安隔離' : '完全監控', 26, 11, 4.2, {align:'left'});
    if (dist != null) {
      const k = 36*clamp(Math.log10(1 + dist/50)/1.62);
      line(c, 70, 20, 70, 56, .8, '#7c8488'); line(c, 70, 56 - k, 70, 56, 2.8, '#f4d23c');
      box(c, 64.5, 12, 11, 7, '#f4d23c', .6); mark(c, goal ?? '', 70, 15.7, 5.4, {color:'#15130a', weight:700}); mark(c, far(dist), 70, 60.5, 5, {color:'#f4d23c'});
    }
    const a = s.signal?.aspect || '';
    dot(c, 88, 22, 6, /red|stop/.test(a) ? '#ff4436' : /yellow|double/.test(a) ? '#ffd22e' : /green|proceed/.test(a) ? '#3fe07f' : '#2b3336');
    const [say, color] = o.penalty || s.input.emergency ? [o.penalty === 'service' ? '常用緊軔' : '緊急緊軔', '#ff5647'] : o.warn ? [WARN[o.warn] || '超速', '#ffd22e'] : ['監控中', '#e4eaec'];
    mark(c, say, 88, 38, 5.2, {color, weight:700, max:22});
    ['ATP', '模式', '測試', '查詢', '資料'].forEach((t, j) => { box(c, 4 + j*13, 68, 12.4, 6, j ? '#4aa3e8' : '#f0f3f4', .3); mark(c, t, 10.2 + j*13, 71.2, 4.2, {color:'#0c1a26'}); });
  }

  // 列車資訊：編組、車門、軔缸、出力，右邊兩根是電門與軔機的段位
  function tcms(c, s, w, h, {cars = 8, stripe = '#d8392e'}) {
    c.scale(w/100, h/75);
    const G = '#25a24f', shut = s.doors === 'closed', stop = s.input.emergency ? 8 : 7*s.input.brake, d = 72/cars;
    const text = (t, x, y, k, color = '#e9efe9', align = 'left', max) => mark(c, t, x, y, k, {color, align, max}), cell = (x, y, a, b, color) => box(c, x, y, a, b, color, .4);
    text(hms(s), 3, 4.4, 4.4, '#7df0a0'); text('速度', 27, 4.4, 4); text(Math.round(kmh(s)) + ' km/h', 37, 4.4, 5, '#7df0a0'); text(s.leg.to || '', 62, 4.4, 4.6, '#fff', 'left', 21);
    line(c, 2, 9, 84, 9, .7, '#ee6a2c'); line(c, 84, 9, 84, 12, .7, '#ee6a2c'); cell(86, 1.5, 12, 10.5, '#2c58da'); text('ID', 92, 7, 8, '#fff', 'center');
    ['車輛', '車門', '軔缸', '出力'].forEach((t, j) => text(t, 2, [16.5, 28, 39.5, 50][j], 4, '#cdd6d0'));
    for (let j = 0; j < cars; j++) {
      const x = 12 + j*d, m = x + d/2 - .3;
      cell(x, 13, d - .6, 7, '#f1f1ec'); cell(x, 17.6, d - .6, 1.6, stripe); text(j + 1, m, 15.4, 3.8, '#23272a', 'center');
      cell(x, 24, d - .6, 8, shut ? G : '#f3d62f'); text(shut ? 'C' : 'O', m, 28.3, 5, shut ? '#eafff0' : '#222', 'center');
      cell(x, 36.5, d - .6, 6, '#123021'); cell(x, 36.5, (d - .6)*clamp(s.pressure.cylinder/500), 6, '#45ef80');
      cell(x, 47, d - .6, 6, s.forces.traction > 1 ? G : s.forces.electric > 1 ? '#e39a24' : '#24352b');
    }
    for (const [x, t, k, color] of [[86.5, 'MC', s.input.power, '#58b8ff'], [93, 'BV', stop/8, '#f0a8e6']]) {
      c.lineWidth = .5; c.strokeStyle = '#cfd6d2'; c.strokeRect(x, 22, 4.4, 34); cell(x, 56 - 34*clamp(k), 4.4, 34*clamp(k), color); text(t, x + 2.2, 18.4, 3.8, '#e9efe9', 'center');
    }
    const say = s.input.emergency || s.safety.penalty ? '緊急緊軔作用' : s.safety.warn ? WARN[s.safety.warn] || '超過允許速度' : shut ? '' : '車門開啟';
    cell(2, 59.5, 96, 6, say ? '#ffd43a' : '#eef0ee'); text(say || `總風 ${Math.round(s.pressure.main)}　軔管 ${Math.round(s.pressure.pipe)}　軔缸 ${Math.round(s.pressure.cylinder)} kPa`, 95, 62.7, 4.6, '#1b1b18', 'right');
    for (let j = 0; j < 8; j++) { cell(2 + j*12.1, 68, 11.3, 6, j ? '#2b57d6' : '#e8ebe6'); text(['主畫面', '壓力', '馬達', '電源', '變流', '監控', '空調', '更多'][j], 7.6 + j*12.1, 71.2, 3.8, j ? '#fff' : '#20252a', 'center'); }
  }

  // E500 的機車狀態：車頭圖示、主電路、下排功能鍵
  function ddu(c, s, w, h) {
    c.scale(w/100, h/75);
    const G = '#3fd06a', live = !s.safety.lamps.neutral, pull = s.forces.traction > 1, box3 = (x, y, a, b, color) => box(c, x, y, a, b, color, .6), wire = (...p) => { for (let j = 0; j < p.length - 2; j += 2) line(c, p[j], p[j + 1], p[j + 2], p[j + 3], .5, live ? '#e9efe9' : '#666e6a'); };
    mark(c, hms(s), 3, 4.6, 4.4, {align:'left', color:'#7df0a0'}); mark(c, `電車線 ${live ? 25 : 0} kV`, 24, 4.6, 4.2, {align:'left'}); mark(c, `速度 ${Math.round(kmh(s))}`, 56, 4.6, 4.2, {align:'left'}); line(c, 2, 8.6, 98, 8.6, .6, '#e08a2c');
    box3(4, 12, 20, 9, '#d9e6ee'); box3(6, 13.6, 6, 4, '#3f7fc4'); for (let j = 0; j < 6; j++) dot(c, 6 + j*3.2, 22.4, 1.2, '#e9efe9');
    wire(30, 16, 30, 26, 44, 26, 44, 34); wire(30, 26, 14, 26, 14, 44); wire(44, 34, 72, 34, 72, 44); wire(58, 34, 58, 44);
    [[27, 13, '#dfe5e7'], [40, 23, '#3f7fc4'], [54, 31, '#dfe5e7'], [68, 31, '#3f7fc4']].forEach(([x, y, color]) => box3(x, y, 8, 5, color));
    [[10, 44], [54, 44], [68, 44]].forEach(([x, y], j) => { box3(x, y, 9, 6, pull ? G : s.forces.electric > 1 ? '#e39a24' : '#3a4441'); mark(c, 'M' + (j + 1), x + 4.5, y + 3.3, 4, {color:'#0d1512'}); });
    [['牽引', Math.max(0, s.forces.traction), '#58b8ff'], ['電軔', Math.max(0, s.forces.electric), G]].forEach(([name, v, color], j) => { const x = 86 + j*7; mark(c, name, x, 14, 3.4); c.lineWidth = .5; c.strokeStyle = '#cfd6d2'; c.strokeRect(x - 2, 17, 4, 34); box3(x - 2, 51 - 34*clamp(v/280), 4, 34*clamp(v/280), color); });
    mark(c, `總風 ${Math.round(s.pressure.main)}　軔管 ${Math.round(s.pressure.pipe)}　軔缸 ${Math.round(s.pressure.cylinder)} kPa`, 4, 58, 4.4, {align:'left', color:'#cfe9d6'}); box3(2, 62, 96, 3.6, '#eef0ee');
    for (let j = 0; j < 9; j++) { box3(2 + j*10.7, 67.4, 10, 6, j > 7 ? '#d8392e' : j === 5 ? '#e8ebe6' : '#2b57d6'); mark(c, ['主畫面', '電路', '牽引', '軔機', '輔助', '狀態', '紀錄', '測試', '返回'][j], 7 + j*10.7, 70.6, 3.2, {color:j === 5 ? '#20252a' : '#fff'}); }
  }

  // 行車無線電的觸控螢幕
  function talk(c, s, w, h) {
    c.scale(w/100, h/75);
    box(c, 0, 0, 100, 75, '#8db0e8', 0); box(c, 0, 0, 100, 7, '#c4d8f6', 0); mark(c, '列車無線電', 3, 3.8, 4.4, {align:'left', color:'#123'}); mark(c, hms(s), 82, 3.8, 4.4, {align:'right', color:'#123'});
    for (const [x, y, a, b] of [[3, 10, 36, 14], [42, 10, 42, 20], [42, 36, 42, 18], [3, 57, 81, 15]]) { box(c, x, y, a, b, '#5f86c9', 1); box(c, x + .7, y + .7, a - 1.4, b - 1.4, '#eaf1fb', .8); }
    box(c, 42, 31, 42, 4.4, '#2f6ad0', .4); mark(c, '群組模式', 45, 15, 4.4, {align:'left', color:'#123'}); mark(c, s.leg.to ? '往 ' + s.leg.to : '主線通話組', 45, 22, 4.6, {align:'left', color:'#123', max:36});
    for (let j = 0; j < 12; j++) { const x = 3 + j%3*12.3, y = 27 + (j/3 | 0)*7.2; box(c, x, y, 11.4, 6.2, j === 9 ? '#ff8a3c' : '#dfe5ea', 1.4); mark(c, ['選站', '直通', '群組', '會車', '廠修', '行調', '電話', '個別', '通話', '緊急', '結束', '確認'][j], x + 5.7, y + 3.3, 3.6, {color:'#1c2a3a'}); }
    ['自動', '設定', '訊息', '功能', '音量', '背光'].forEach((t, j) => { box(c, 86.5, 11 + j*10.2, 11.5, 8, j ? '#3f74cf' : '#e0325c', 1.6); mark(c, t, 92.2, 15.2 + j*10.2, 3.8); });
    mark(c, '速度', 6, 64.8, 5, {align:'left', color:'#123'}); mark(c, Math.round(kmh(s)) + ' km/h', 80, 64.8, 7, {align:'right', color:'#0b3a86', weight:700});
  }
  // 旅客資訊：下一站、距離、到站、準點
  const span = sec => sec < 60 ? sec + ' 秒' : Math.floor(sec/60) + ' 分';
  function stop(c, s, w, h) {
    c.scale(w/60, w/60);
    const H = 60*h/w, gap = Math.round(s.late || 0), rows = [['距離', s.toStop > 999 ? (s.toStop/1000).toFixed(1) + ' km' : Math.max(0, Math.round(s.toStop)) + ' m'], ['到站', s.due?.arr != null ? hms({t:s.due.arr}).slice(0, 5) : '—'], ['時分', gap > 15 ? '晚 ' + span(gap) : gap < -15 ? '早 ' + span(-gap) : '準點']];
    box(c, 0, 0, 60, 10, '#1e56a8', 0); mark(c, '下一站', 4, 5.4, 6, {align:'left', color:'#fff'}); mark(c, hms(s).slice(0, 5), 56, 5.4, 6, {align:'right', color:'#fff'});
    mark(c, s.leg.to || '回送', 30, 20, 13, {color:'#ffe08a', weight:700, max:54});
    rows.forEach(([name, value], j) => { const y = 34 + j*(H - 32)/3; mark(c, name, 5, y, 6, {align:'left', color:'#8fb2cc'}); mark(c, value, 55, y, 7.4, {align:'right', color:'#eef4f6', max:36}); });
  }
  // 舊型的單色監視器：車速、段位、各車車門與軔缸
  function monitor(c, s, w, h) {
    c.scale(w/100, h/75);
    const A = '#8ff0c0', shut = s.doors === 'closed', say = s.input.emergency || s.safety.penalty ? '緊急緊軔' : s.safety.warn ? WARN[s.safety.warn] || '超速' : s.input.holdKmh != null ? '定速 ' + Math.round(s.input.holdKmh) : s.input.brake > 0 ? '緊軔' : s.input.power > 0 ? '力行' : '惰行';
    mark(c, '列車監視', 4, 6, 5, {align:'left', color:A}); mark(c, hms(s), 96, 6, 5, {align:'right', color:A}); line(c, 3, 10.5, 97, 10.5, .5, A);
    mark(c, Math.round(kmh(s)), 47, 26, 27, {align:'right', color:'#eafff3', weight:700}); mark(c, 'km/h', 50, 32, 6, {align:'left', color:A});
    mark(c, say, 97, 20, 7.6, {align:'right', color:/緊急|超|未/.test(say) ? '#ff7a5c' : '#ffe27a', weight:700}); mark(c, s.notch.label || 'N', 97, 32, 8, {align:'right', color:'#eafff3'});
    for (let j = 0; j < 4; j++) { const x = 16 + j*20.5; box(c, x, 42, 19, 7, '#12382a', .8); c.lineWidth = .5; c.strokeStyle = A; c.strokeRect(x, 42, 19, 7); mark(c, j + 1, x + 9.5, 45.8, 5.4, {color:'#eafff3'}); box(c, x, 52, 19, 6, shut ? '#2c9a5e' : '#ffd23c', .5); mark(c, shut ? '關' : '開', x + 9.5, 55.3, 4.8, {color:shut ? '#eafff3' : '#222'}); box(c, x, 62, 19, 5, '#12382a', .5); box(c, x, 62, 19*clamp(s.pressure.cylinder/500), 5, '#ffb547', .5); }
    ['車輛', '車門', '軔缸'].forEach((n, j) => mark(c, n, 3, 45.8 + j*9.5, 5, {align:'left', color:A}));
  }
  // 綠字小液晶：下一站
  const sign = (b, o) => b.screen({size:[.1, .034], edge:.006, d:.006, hz:1, back:'#0a130c', ...o, draw(c, s, w, h) { mark(c, s.leg.to || '回送', w/2, h*.54, h*.68, {color:'#8dff5a', weight:700, max:w*.92}); }});

  // ── 台鐵各型共用的裝置 ──
  // 儀表板上一塊塊的面板，四角鎖螺絲；name 就是它的面
  function panel(b, name, at, [w, h], {on = 'panel', color = PLATE} = {}) {
    b.block({on, at, size:[w, h, .004], r:.004, bevel:.0012, color, gloss:.2, name});
    const x = w/2 - .009, y = h/2 - .009;
    b.screws({on:name, at:[[-x, -y], [x, -y], [x, y], [-x, y]], r:.0036});
  }
  // 一只錶兩根針：紅針總風、黑針軔管，字印在軸心兩邊
  function duplex(b, {on, at:[u, v], r, ...o}) {
    b.gauge({on, at:[u, v], r, hands:[['main', '#b3261e'], ['pipe', '#15181a']], ...o});
    [['總風', -1, '#b3261e'], ['軔管', 1, '#15181a']].forEach(([text, k, color]) => b.label({on, at:[u + k*.36*r, v - .17*r], text, h:.17*r, pad:.1, color, lift:.003, px:3200, glow:.85}));
  }
  // 上下兩只白底圓錶
  function dials(b, on, [u, v], {r, gap, unit = 'bar', max = 12}) {
    const o = {on, r, unit, max, major:2, minor:4};
    duplex(b, {...o, at:[u, v + gap]}); b.gauge({...o, at:[u, v - gap], name:'軔缸', hands:[['cylinder', '#15181a']]});
  }
  // 米黃色的防護無線電：小液晶、紅框圓鈕、喇叭孔、兩顆旋鈕
  function radio(b, o, k = 1) {
    b.block({...o, size:[.13*k, .078*k, .012], r:.005, color:0xc0ae7e, gloss:.2, name:'radio'});
    b.print({on:'radio', size:[.124*k, .072*k], glow:.6, draw(c, w, h) {
      c.scale(w/124, h/72);
      c.lineWidth = 1; c.strokeStyle = '#8f8157'; c.strokeRect(5, 3, 114, 66); box(c, 10, 8, 42, 17, '#22261f', 2); mark(c, '收信', 31, 17, 10, {color:'#a7d98c'});
      box(c, 34, 28, 40, 38, '#a5281f', 2); dot(c, 54, 47, 16, '#cdbd92'); dot(c, 54, 47, 12.5, '#7e2a22'); dot(c, 54, 47, 4.5, '#c9b98d');
      for (let j = 0; j < 25; j++) dot(c, 84 + j%5*4.6, 25 + (j/5 | 0)*4.6, 1.4, '#4b442f');
      dot(c, 86, 58, 6.6, '#17181a'); dot(c, 108, 58, 6.6, '#17181a'); dot(c, 84, 12, 2.6, '#7dff5c'); dot(c, 98, 12, 2.6, '#6b2a22'); mark(c, '電源', 20, 48, 7, {color:'#4b442f'});
    }});
  }
  // 一排藍色撥桿
  function bank(b, o, n = 5) {
    b.block({...o, size:[n*.017 + .008, .03, .004], r:.002, step:9, color:0x2a78be, gloss:.3, name:'bank'});
    for (let j = 0; j < n; j++) b.block({on:'bank', at:[(j - (n - 1)/2)*.017, j%2 ? .006 : -.002], size:[.008, .011, .013], r:.002, step:9, color:0xd9dcd6, gloss:.3});
  }
  // 主要指示燈，幾款共用
  const STATE = [['關門', C.green, 'closed'], ['電軔', C.amber, 'electric'], ['軔機', C.red, 'brake'], ['警示', C.white, 'warn']];
  // 時刻表夾
  function clip(b, o, [w, h] = [.1, .115]) {
    b.block({...o, size:[w, h, .003], r:.002, color:0x9b9e9a, gloss:.45, name:'clip'});
    b.print({on:'clip', size:[w - .014, h - .012], glow:.35, draw(c, W, H) {
      c.fillStyle = '#e4e2d6'; c.fillRect(0, 0, W, H); mark(c, '行車時刻表', W/2, 8, 8, {color:'#22262a'});
      for (let y = 16; y < H - 4; y += 8.4) { line(c, 4, y, W - 4, y, .5, '#6d7276'); line(c, 10, y + 4.4, W*.42, y + 4.4, 2, '#8d9296'); line(c, W*.56, y + 4.4, W*.84, y + 4.4, 2, '#8d9296'); }
      for (const x of [4, W*.5, W - 4]) line(c, x, 16, x, H - 4, .5, '#6d7276');
    }});
  }
  // 鵝頸話筒：座鎖在窗台上，往上伸 h 再朝司機彎
  function mic(b, on, at, h) {
    const [x, y, z] = b.trace(on, [at])[0], pts = [[0, 0, 0], [-.008, .45*h, .02], [.024, .86*h, .07], [.06, h, .125]].map(([p, q, r]) => [x + p, y + q, z + r]);
    b.pipe({pts, r:.0045, bend:.05, seg:6, color:C.rubber, gloss:.3});
    b.round({on, at, prof:[[.018, 0], [.018, .008], [.01, .016], [0, .016]], seg:12, color:C.black});
    b.put(turned([[.006, 0], [.012, .008], [.0135, .03], [.009, .044], [0, .047]], 12), b.along(pts[3], pts[3].map((q, j) => 2*q - pts[2][j])), C.rubber, {gloss:.15});
  }
  // 遮光罩：螢幕上緣一片、兩側各一片
  function hood(b, on, [u, v], [w, h], color = PLATE) {
    b.block({on, at:[u, v + h/2], size:[w + .012, .005, .055], r:.001, step:9, color}); for (const k of [-1, 1]) b.block({on, at:[u + k*(w/2 + .004), v], size:[.005, h, .038], r:.001, step:9, color});
  }
  // 前窗上緣的橫條，跟著前牆的弧度走
  const blind = (b, v, r, color) => b.pipe({on:'front', pts:[-3, -2, -1, 0, 1, 2, 3].map(j => [j*.36, v, r*.7]), r, bend:.02, color, gloss:.12});
  // 防滑鋼板
  const tread = (b, x, z, w, d, base, ink) => b.print({at:[x, .002, z], face:[0, 90], size:[w, d], px:420, gloss:.5, draw(c, W, H) {
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let y = 0, j = 0; y < H; y += 26, j++) for (let X = j%2*26; X < W; X += 52) line(c, X - 8, y + (j%2 ? 8 : -8), X + 8, y + (j%2 ? -8 : 8), 6, ink);
  }});

  // 黑色方向把手，指向左邊的 F、0、R
  function wing(b, on, [u, v]) {
    const m = b.spot(on, [u, v]), up = m.clone().multiply(new b.T.Matrix4().makeTranslation(0, 0, .008)), angle = p => 90 - 42*p, part = b.part(m, 'z', s => angle(s.input.reverser)), marks = [['F', .03, .028], ['0', .041, 0], ['R', .03, -.028]];
    b.put(turned([[.02, 0], [.02, .005], [.016, .009], [0, .009]], 18), m, C.black, {gloss:.4});
    b.put(slab(b.T, outline([[-.011, -.013], [.011, -.013], [.006, .032], [-.006, .032]], .006, 2), .016, .005), up, C.black, {gloss:.45, part});
    marks.forEach(([text, x, y]) => b.label({on, at:[u - x, v + y], text, h:.01, color:'#1c1f21', glow:.3}));
    b.grab(part, m, {type:'reverser', bind:'reverser', kind:'turn', grip:'arm', color:C.black, deg:[-90, -132], brake:[-90, -48], marks:marks.map(([text], j) => [1 - j, text]), angle, r:.012,
      ends:[[[0, .006, .016], [0, .032, .016]]], spots:marks.map(([, x, y], j) => [1 - j, [-x, y, 0]])});
  }
  // 銀色底板上的鼓形把手：兩片鼓夾著 T 形把手，鼓面印刻度，旁邊是鑰匙與方向把手。scale 是 [[值, 字], …]
  function drum(b, {at, size = [.19, .13], color = SILVER, scale, ...o}) {
    const r = .05, x0 = -size[0]/2 + .066, side = new b.T.Matrix4().makeRotationY(Math.PI/2), row = [-1, 1];
    b.block({on:'top', at, size:[...size, .006], r:.006, color, gloss:.5, name:'base'});
    b.screws({on:'base', at:row.flatMap(p => row.map(q => [p*(size[0]/2 - .009), q*(size[1]/2 - .009)]))});
    b.key({on:'base', at:[size[0]/2 - .034, size[1]/2 - .028], kind:'key', r:.009});
    wing(b, 'base', [size[0]/2 - .028, -.026]);
    const {deg, brake = deg} = {deg:[-38, 26], ...o};
    b.lever({on:'base', at:[x0, 0], low:0, len:.128, wide:.12, plate:[.018, .09], ...o, deg, brake, marks:[]});
    for (const x of [-.042, .012]) b.put(turned([[0, 0], [r, 0], [r, .03], [0, .03]], 32), b.spot('base', [x0, 0]).multiply(side.clone().setPosition(x, 0, 0)), 0xcfd0ca, {gloss:.45});
    for (const [v, text] of scale) {
      const angle = v < -1 ? brake[2] : v < 0 ? mix(brake[0], brake[1], -v) : mix(deg[0], deg[1], v);
      b.faces.scale = b.spot('base', [x0, 0]).multiply(new b.T.Matrix4().makeRotationX(angle*RAD));
      for (const k of row) b.notch(v, {on:'scale', at:[k*.027, 0], lift:r});
      for (const k of row) b.print({on:'scale', at:[k*.027, 0], lift:r + .0006, size:[.029, .0062], glow:.5, draw(c, w, h) {
        line(c, k < 0 ? w - 7 : 0, h/2, k < 0 ? w : 7, h/2, .7, '#1c1f21');
        if (text) mark(c, text, k < 0 ? 10 : w - 10, h*.54, 6, {color:v < -1 ? '#b3261e' : '#1c1f21', max:17});
      }});
    }
  }
  const speeds = max => Array.from({length:max/10 + 1}, (_, j) => [j*10/max, j%2 ? '' : j*10]);
  // 平轉的軔機把手：緩解時朝左前方，往司機這邊拉是煞車。銀色底板、銅軸頭、銀臂黑球
  function ball(b, {at, block, on = 'top'}) {
    b.block({on, at, size:[.2, .17, block], r:.012, color:C.black, gloss:.25, name:'stand'});
    b.block({on:'stand', size:[.17, .15, .005], r:.07, color:SILVER, gloss:.5, name:'seat'});
    b.lever({type:'brake', kind:'turn', grip:'ball', color:C.black, on:'seat', at:[0, 0], deg:[-112, -50, -22], len:.15, marks:[]});
    [['緩解', -112], ['常用', -64], ['緊急', -22]].forEach(([text, a], j) => {
      const at = [.064*Math.sin(a*RAD), -.06*Math.cos(a*RAD)];
      b.label({on:'seat', at, text, h:.009, color:j > 1 ? '#b3261e' : '#1c1f21', glow:.3});
      b.notch([0, 1, 1.2][j], {on:'seat', at});
    });
    b.round({on:'seat', at:[0, 0], lift:.066, seg:14, color:C.brass, gloss:.9, prof:[[.017, 0], [.017, .016], [.011, .024], [.011, .034], [.006, .038], [0, .038]]});
  }
  // 斜著伸出來的座：at 是正面的中心
  function pod(b, {at, face:[yaw, up], size, ...o}) {
    const n = [Math.sin(yaw*RAD)*Math.cos(up*RAD), Math.sin(up*RAD), Math.cos(yaw*RAD)*Math.cos(up*RAD)];
    b.block({...o, face:[yaw, up], size, at:at.map((x, k) => x - n[k]*size[2])});
  }
  // 黑色蛇腹小搖桿
  const joy = (b, on, at) => b.round({on, at, seg:12, color:C.rubber, gloss:.3, prof:[[.021, 0], [.021, .004], [.013, .009], [.017, .014], [.011, .02], [.014, .025], [.007, .032], [.006, .05], [.013, .056], [.014, .066], [.009, .074], [0, .076]]});
  // 銀色方座上的旋鈕
  function knob(b, on, at, text, bind = SAYS[text]?.[0]) {
    b.block({on, at, size:[.044, .044, .003], r:.003, step:9, color:SILVER, gloss:.45}); b.key({on, at, lift:.003, kind:'rotary', r:.012, color:C.black, bind});
    if (text) b.label({on, at:[at[0], at[1] - .031], text, h:.0085});
  }
  // 司機右手邊高起來的副盤：車速窗、防護無線電、撥桿、燈鈕、旋鈕
  function annex(b, {color = PLATE, inset = 0x1b1d1f, digits, lamps, ...o}) {
    b.block({name:'side', size:[.27, .32, .07], r:.01, color, ...o});
    panel(b, 'num', [-.066, .1], [.124, .104], {on:'side', color:inset});
    speedo(b, {on:'num', at:[0, .003]}, digits);
    radio(b, {on:'side', at:[.068, .108]}, .92);
    bank(b, {on:'side', at:[-.077, .024]});
    b.print({on:'side', at:[.022, .002], size:[.078, .092], glow:.5, draw(c, w, h) { c.lineWidth = .9; c.strokeStyle = '#c9ccc6'; c.strokeRect(1, 1, w - 2, h - 2); line(c, 1, h/2, w - 1, h/2, .6, '#c9ccc6'); }});
    lamps.forEach(([text, tint, bind], j) => b.lamp({on:'side', at:[.004 + j%2*.036, .028 - (j >> 1)*.046], r:.01, h:.0075, below:.0165, text, color:tint, bind}));
    b.lamp({on:'side', at:[.1, .046], r:.009, h:.0075, text:'副燈', color:C.green, bind:'on', below:.0165});
    knob(b, 'side', [.1, -.004], '前燈'); knob(b, 'side', [.1, -.07], '緊急', 'eb');
    b.key({on:'side', at:[-.108, -.03], step:[.021, 0], kind:'toggle', r:.008, items:[[], [], [], []]});
  }

  // 左半室，右邊是貫通門通道的隔牆
  const emu600 = {
    vmax:110, floor:1.15, eye:[-.8, 1.36, 1.0], wiper:'emu500',
    colors:{wall:0xd2bdb0, ceil:0xe0d5cb, floor:0x2b2d2f, desk:0x232527, panel:0x1c1e20, brow:0x232527, frame:0x1a1b1c},
    shell:{w:2.7, h:2.16, depth:1.8, corner:.24, right:-.2},
    front:{sill:1.1, tilt:3, panes:[[-1.24, -.4, 1.12, 1.98, .05]], rim:{w:.024, h:.008}},
    side:{L:{panes:[[.17, .98, 1.08, 1.72, .13]], rim:{w:.05, h:.016, color:C.steel, gloss:.85}}},
    desk:{x:-.775, w:1.14, y:.885, panel:[.24, 70]},
    seats:[{at:[-.8, 1.32], color:0x1f4a86}],
    phones:[{on:'left', at:[.98, .86]}],
    build(b) {
      const at = (dx, v = 0) => [dx - .025, v];
      // 牆上：綠色窗邊條、滑窗直桿、銘板、捲簾、停留軔機鈕
      const edge = outline([[.09, 1.015], [1.06, 1.015], [1.06, 1.785], [.09, 1.785]], .17, 6).map(([x, y]) => [x, y, .004]);
      b.pipe({on:'left', pts:[...edge, edge[0]], r:.006, bend:.004, seg:6, color:0x2c6b45, gloss:.3});
      b.block({on:'left', at:[.58, 1.4], lift:-.012, size:[.024, .72, .014], step:9, color:C.dark});
      b.block({on:'left', at:[.36, .93], size:[.3, .1, .003], step:9, color:C.grey, gloss:.4});
      b.block({on:'front', at:[-.8, 2.03], size:[1.0, .1, .13], r:.012, color:0xc4b0a4}); b.block({on:'front', at:[-.82, 1.955], size:[.9, .06, .06], r:.028, step:9, color:C.rubber});
      b.block({on:'front', at:[-1.275, 1.5], size:[.03, .8, .014], step:9, color:C.steel, gloss:.8});
      // 隔牆上通往貫通門的門
      b.block({name:'door', on:'right', at:[1.12, .95], size:[.62, 1.8, .012], r:.02, color:0xc9b3a6}); b.block({on:'door', at:[0, .45], size:[.34, .5, .004], r:.03, step:9, color:0x39454d, gloss:.7});
      b.block({on:'door', at:[.25, 0], size:[.05, .15, .006], step:9, color:C.steel, gloss:.8}); b.round({on:'door', at:[.25, .03], prof:[[.024, 0], [.02, .012], [.03, .03], [.026, .048], [0, .05]], color:C.steel, gloss:.8});
      // 儀表板
      b.screen({on:'panel', at:at(-.49, 0), size:[.09, .16], edge:.012, d:.014, hz:3, draw:stop});
      b.lamp({on:'panel', at:at(-.4, .066), step:[0, -.044], r:.0095, h:.008, below:.0175, items:[['緊急', C.red, 'emergency'], ['警示', C.red, 'warn'], ['關門', C.green, 'closed']]});
      b.lamp({on:'panel', at:at(-.362, .066), step:[0, -.044], r:.0095, h:.008, below:.0175, items:[['電源', C.white, 'on'], ['切電', C.white, 'cut'], ['電軔', C.amber, 'electric']]});
      panel(b, 'mon', at(-.235), [.2, .205]); b.screen({on:'mon', at:[0, .012], size:[.172, .129], edge:0, lift:.002, hz:8, draw:monitor}); hood(b, 'mon', [0, .014], [.184, .16]);
      dials(b, 'panel', at(-.06), {r:.043, gap:.056, unit:'kg/cm²', max:10});
      // 隔牆托架上的 ATP 箱、數位車速、無線電鍵盤
      b.block({name:'atp', at:[-.51, 1.165, .3], face:[-16, 8], size:[.236, .186, .1], r:.012, color:0x17191a, gloss:.3}); b.screen({on:'atp', at:[0, .002], size:[.2, .15], draw:dmi, hz:10, edge:.004, d:.002});
      b.block({at:[-.31, 1.09, .3], face:[-90, 0], size:[.06, .3, .1], step:9, color:C.steel, gloss:.6});
      b.block({name:'num', at:[-.46, 1.33, .3], face:[-18, 4], size:[.12, .105, .05], color:0x17191a, gloss:.3}); speedo(b, {on:'num', at:[0, .004], edge:.004, d:.003});
      b.block({name:'pad', at:[-.3, 1.3, .4], face:[-34, 4], size:[.17, .11, .04], color:0x4f7fa6, gloss:.25});
      b.print({on:'pad', size:[.16, .1], glow:.5, draw(c, w, h) { box(c, 6, 10, 56, 34, '#5d6b52', 2); for (let j = 0; j < 12; j++) { const x = 82 + j%4*20, y = 18 + (j/4 | 0)*28; dot(c, x, y, 8, '#e9ebe6'); mark(c, '123F456E789C'[j], x, y + .5, 10, {color:'#22303c'}); } for (let j = 0; j < 4; j++) dot(c, 14 + j*14, 70, 5, j ? '#f0a03a' : '#e9ebe6'); }});
      radio(b, {at:[-.4, 1.7, .2], face:[-20, -8]});
      b.block({at:[-1.12, 1.135, .2], face:[0, 90], size:[.07, .05, .05], step:9, color:0xd6c98f}); b.key({at:[-1.12, 1.16, .225], kind:'mushroom', r:.018});
      // 台面
      panel(b, 'left1', at(-.42), [.19, .16], {on:'top'}); panel(b, 'left2', at(-.245), [.13, .16], {on:'top'});
      joy(b, 'left1', [-.05, .034]); joy(b, 'left1', [.05, .034]); b.key({on:'left1', at:[-.042, -.036], step:[.042, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['室燈', 0, 'cabin']]});
      b.print({on:'left1', at:[0, -.01], size:[.12, .014], glow:.4, draw(c, w, h) { box(c, 0, 0, w/2, h, '#e6c93a', 1); box(c, w/2, 0, w/2, h, '#5fae4a', 1); }});
      b.key({on:'left2', at:[-.026, .034], step:[.052, 0], r:.013, items:[['', C.red], ['', C.amber]]}); b.key({on:'left2', at:[-.026, -.036], step:[.052, 0], r:.013, items:[['', C.blue], ['', C.red]]});
      drum(b, {type:'speedset', at:at(.09), size:[.19, .15], color:0xc9c4b6, scale:speeds(110)});
      ball(b, {at:at(.36, .02), block:.05});
      b.key({on:'top', at:at(.505, .05), step:[0, -.04], kind:'square', r:.012, items:[['', C.white], ['', C.white], ['', C.white]]});
    },
  };

  const emu700 = {
    vmax:110, floor:1.15, eye:[-.42, 1.38, 1.2], wiper:'emu800',
    colors:{wall:0xdcdad2, ceil:0xe4e3dd, floor:0x2f3234, desk:0x342e2b, panel:0x2c2725, brow:0x1f1b19, frame:0x1a1c1d, rear:0xd0cec6},
    shell:{w:2.8, h:2.2, depth:2.0, lean:2, corner:.26},
    front:{sill:1.04, tilt:14, panes:[[-1.2, 1.2, 1.06, 1.86, .09]]},
    side:{panes:[[.85, 1.5, 1.05, 1.75, .1]], rim:{w:.04, h:.014, color:0x7b8488, gloss:.6}},
    desk:{x:-.27, w:.82, wings:{L:[28, .52]}, panel:[.235, 68]},
    seats:[{at:[-.42, 1.55], color:0xa9303c}, {at:[.72, 1.3], color:0xa9303c, yaw:-20}],
    build(b) {
      const at = (dx, v = 0) => [dx - .15, v], warm = 0x38322f;
      // 左翼：斜排的兩只圓錶、小視窗、藍底鍵盤、方鈕
      const dial = {on:'panelL', r:.044, rim:C.black, unit:'kg/cm²', max:10, major:2, minor:4};
      duplex(b, {...dial, at:[.2, .056]});
      b.gauge({...dial, at:[.135, -.054], name:'軔缸', hands:[['cylinder', '#15181a']]});
      b.block({on:'panelL', at:[.04, .06], size:[.09, .06, .003], step:9, color:0x5d4f41, gloss:.6});
      b.block({name:'pad', on:'panelL', at:[-.1, .0], size:[.12, .17, .022], color:0x4c84ba, gloss:.25});
      b.print({on:'pad', size:[.11, .16], glow:.5, draw(c, w, h) { box(c, 12, 12, w - 24, 36, '#39424a', 2); for (let j = 0; j < 20; j++) dot(c, 15 + j%4*27, 64 + (j/4 | 0)*22, 7, j%4 === 3 || j > 15 ? '#f08a2c' : '#e9ebe6'); }});
      // 中段：列車資訊螢幕、有遮光罩的 ATP、時刻表夾
      panel(b, 'info', at(-.15, .018), [.212, .182], {color:warm}); b.screen({on:'info', at:[0, .002], size:[.186, .14], draw:tcms, cars:8, stripe:'#2f62c4', back:'#0b1a2c', hz:4, edge:.006, d:.005});
      b.lamp({on:'panel', at:at(-.215, -.09), step:[.046, 0], r:.0095, h:.008, below:.0175, items:STATE});
      panel(b, 'atp', at(.058, .004), [.2, .2], {color:warm}); b.screen({on:'atp', at:[0, 0], size:[.176, .132], draw:dmi, hz:10, edge:0, lift:.002}); hood(b, 'atp', [0, .002], [.186, .162], 0x2a2523);
      clip(b, {on:'panel', at:at(.205, .03)}, [.085, .115]);
      annex(b, {at:[.03, 1.1, .53], face:[-20, 17], color:0x2f2a27, inset:0x221e1c, digits:'#c4f7cf', lamps:[['緊急', C.red, 'emergency'], ['電軔', C.amber, 'electric'], ['關門', C.green, 'closed'], ['確認', C.yellow, 'ack']]});
      drum(b, {type:'speedset', at:at(.2), size:[.19, .14], scale:speeds(110)});
      ball(b, {at:at(.42, -.015), block:.03});
      // 台面：圓鈕、搖桿、旋鈕、紅蘑菇、四顆方燈
      panel(b, 'deck', at(-.1), [.36, .15], {on:'top', color:warm});
      b.key({on:'deck', at:[-.15, .04], step:[0, -.036], r:.013, items:[['', C.green], ['', 0xc98a94], ['', C.red]]}); joy(b, 'deck', [.045, .035]);
      b.key({on:'deck', at:[-.105, -.035], step:[.036, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin']]});
      knob(b, 'deck', [-.095, .04]); knob(b, 'deck', [-.035, .04]); b.key({on:'deck', at:[.12, -.02], kind:'mushroom', r:.018, text:'緊急停車', h:.009, below:.045});
      b.key({on:'deck', at:[.1, .046], step:[.034, 0], r:.012, items:[['', C.red], ['', C.amber]]});
      panel(b, 'wing', [.03, 0], [.42, .16], {on:'topL', color:warm});
      b.key({on:'wing', at:[-.12, .03], step:[.05, 0], kind:'square', r:.012, items:[['', C.yellow], ['', C.green], ['', C.white], ['', C.red]]}); bank(b, {on:'wing', at:[.1, -.02]}, 3);
      // 副盤上的白色鵝頸燈，天黑會亮
      b.pipe({pts:[[.12, 1.22, .4], [.12, 1.42, .4], [.1, 1.45, .46], [.08, 1.41, .5]], r:.007, bend:.06, color:0xe6e6e0, gloss:.4});
      const tip = b.along([.08, 1.41, .5], [.05, 1.32, .53]);
      b.put(turned([[.009, -.02], [.012, 0], [.026, .04], [.022, .04], [.01, .012]], 16), tip, 0xe6e6e0, {gloss:.4}); b.put(turned([[.021, .036], [0, .037]], 12), tip, 0xfff0cc, {glow:3});
      // 左前柱扶手、上緣橫樑與捲簾、右牆上兩支話筒
      b.rail({pts:[[-1.27, 1.12, .2], [-1.27, 1.75, .36]], r:.014});
      b.block({at:[0, 1.98, .3], size:[2.5, .14, .08], r:.02, color:0xcac8c0}); b.block({at:[0, 1.885, .3], size:[2.3, .045, .045], r:.02, color:C.rubber});
      for (const u of [.5, .6]) { b.block({name:'hook', on:'right', at:[u, 1.36], size:[.055, .22, .02], r:.008, color:C.coal}); b.block({on:'hook', size:[.034, .2, .024], r:.014, step:9, color:C.black, gloss:.35}); }
      b.block({name:'aside', at:[.86, 0, .5], face:[0, 90], size:[1.0, .95, .84], r:.02, color:0x2b2624});
      tread(b, .1, 1.35, 2.2, 1.1, '#4a4e50', '#6a6f71');
    },
  };

  const emu800 = {
    vmax:130, floor:1.15, eye:[-.45, 1.38, 1.3], wiper:'emu800',
    colors:{wall:0xdcddd8, ceil:0xe6e6e1, floor:0x34373a, desk:0x2a2c2e, panel:0x1f2123, brow:0x17181a, frame:0x111213, rear:0xd2d3ce},
    shell:{w:2.8, h:2.2, depth:2.1, lean:4, corner:.3},
    front:{sill:1.02, tilt:27, bow:.08, panes:[{pts:[[-1.08, 1.04], [1.08, 1.04], [1.26, 1.8], [-1.26, 1.8]], r:.1}]},
    side:{panes:[[1.0, 1.6, 1.05, 1.75, .07]]},
    desk:{x:-.36, w:1.1, wings:{L:[24, .42]}, panel:[.23, 70]},
    seats:[{at:[-.45, 1.65], color:0xa8431f}, {at:[.75, 1.4], color:0xa8431f}],
    build(b) {
      const at = (dx, v = 0) => [dx - .09, v];   // 眼睛正前方是 0
      sign(b, {on:'panelL', at:[-.03, .06]}); b.screen({on:'panelL', at:[.115, .004], size:[.13, .0975], draw:talk, hz:2, d:.006});
      b.lamp({on:'panelL', at:[-.07, .02], step:[.02, 0], r:.0055, items:[[null, C.green, 'on'], [null, C.yellow, 'late'], [null, C.red, 'open'], [null, C.white, 'on']]});
      panel(b, 'info', at(-.325, .017), [.225, .178]); b.screen({on:'info', at:[0, .003], size:[.193, .145], draw:tcms, cars:8, stripe:'#3a6fd0', hz:4, edge:.006, d:.005});
      b.lamp({on:'panel', at:at(-.394, -.09), step:[.046, 0], r:.0095, h:.008, below:.0175, items:STATE});
      panel(b, 'atp', at(-.082), [.236, .205]); b.screen({on:'atp', at:[0, .004], size:[.2, .15], draw:dmi, hz:10, edge:.012, d:.006});
      dials(b, 'panel', at(.092), {r:.041, gap:.054});
      clip(b, {on:'panel', at:at(.2, .03)});
      annex(b, {at:[-.01, 1.1, .635], face:[-20, 16], digits:'#ff5a45', lamps:[['緊急', C.red, 'emergency'], ['切電', C.white, 'cut'], ['關門', C.green, 'closed'], ['確認', C.yellow, 'ack']]});
      drum(b, {type:'speedset', at:at(.2), scale:speeds(130)});
      ball(b, {at:at(.42, -.015), block:.03});
      // 台面左半：扳鈕、搖桿、紅蘑菇
      panel(b, 'deck', at(-.2, .0), [.36, .14], {on:'top'});
      b.key({on:'deck', at:[-.15, .03], step:[.042, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin']]}); joy(b, 'deck', [.03, .025]); b.key({on:'deck', at:[.12, .0], kind:'mushroom', r:.018, text:'緊急停車', h:.009, below:.045});
      b.key({on:'deck', at:[-.15, -.036], step:[.042, 0], r:.011, items:[['', C.red], ['', C.amber], ['', 0xc98a94], ['', C.blue]]});
      // 左前柱三個圓孔的小盒、上緣橫樑與捲簾、鵝頸話筒
      b.block({name:'trio', on:'front', at:[-1.3, 1.45], size:[.1, .27, .06], r:.012, color:0xcfd0cb});
      for (const v of [-.08, 0, .08]) b.round({on:'trio', at:[0, v], prof:[[.034, 0], [.034, .004], [.028, .006], [.026, .001], [0, .001]], seg:18, color:0x3d4144});
      b.block({at:[0, 1.94, .46], size:[2.4, .13, .1], r:.02, color:0xc9cac5}); b.block({at:[0, 1.86, .47], size:[2.2, .045, .045], r:.02, color:C.rubber});
      mic(b, 'shelf', [-.53, -.14], .21);
      // 右邊的助手台與監視器
      b.block({name:'aside', at:[.86, 0, .55], face:[0, 90], size:[1.0, 1.0, .84], r:.02, color:0x232527});
      b.block({name:'cctv', at:[.36, .99, .5], face:[-20, 4], size:[.24, .27, .2], r:.01, color:0xc3c6c3, gloss:.2});
      b.print({on:'cctv', at:[.02, .02], size:[.14, .15], glow:1, draw(c, w, h) { box(c, 0, 0, w, h, '#101416', 3); box(c, 5, 5, w - 10, h - 10, '#f3efe2', 1); box(c, 5, 5, w - 10, 16, '#ef8a2c', 1); mark(c, '旅客資訊', w/2, 13.5, 11); for (let j = 0; j < 12; j++) box(c, 9 + j%3*42, 26 + (j/3 | 0)*24, 38, 19, j%2 ? '#f6b26b' : '#fff', 2); box(c, 9, 122, w - 18, 16, '#e2572b', 2); }});
      for (let j = 0; j < 3; j++) b.key({on:'cctv', at:[-.088, .08 - j*.06], kind:'rotary', r:.011, color:C.black});
      b.phone({at:[.135, 1.08, .65], face:[66, 0], cord:.1});
    },
  };

  // ── 黑色面板上的共用件（EMU900、E500）──
  // 黑底圓錶兩只：上面總風白針、軔管紅針，下面軔缸
  function black(b, on, [u, v], {r, gap, name = true}) {
    const o = {on, r, unit:'bar', major:2, minor:5, dark:true, rim:C.black};
    b.gauge({...o, at:[u, v + gap], max:12, hands:[['pipe', '#e8402f'], ['main', '#f4f4ee']]}); b.gauge({...o, at:[u, v - gap], max:10, hands:[['cylinder', '#e8402f']]});
    if (name) for (const [k, text] of [[1, '總風缸／軔管'], [-1, '軔缸壓力']]) b.label({on, at:[u, v + k*gap + r + .013], text, h:.0075});
  }
  // 白框圓鈕
  const ringed = (b, on, at, color, {r = .012, rim = C.white, ...o} = {}) => { b.round({on, at, seg:22, color:rim, gloss:.3, prof:[[r + .006, 0], [r + .006, .002], [0, .002]]}); b.key({on, at, lift:.002, r, color, ...o}); };
  // 白字刻度圈的轉鈕
  function dialed(b, on, at, {r = .014, bind, text} = {}) {
    b.print({on, at, size:[r*3.4, r*3.4], r:r*1.7, glow:.5, draw(c, w) { c.translate(w/2, w/2); for (let j = -4; j <= 4; j++) { const a = (j*30 - 90)*RAD, q = w*.4, p = w*.47; line(c, q*Math.cos(a), q*Math.sin(a), p*Math.cos(a), p*Math.sin(a), 1, '#e8e8e2'); } }});
    b.key({on, at, kind:'rotary', r, color:C.black, bind});
    if (text) b.label({on, at:[at[0], at[1] - r*1.7 - .008], text, h:.008});
  }
  // 白底方錶：充電機、電車線這類電壓電流
  function volts(b, on, at, {max, value, size = .06, unit = 'V'}) {
    b.block({on, at, size:[size, size, .004], r:.003, step:9, color:C.white, gloss:.3});
    b.gauge({on, at, lift:.003, r:size*.39, max, major:max/4, minor:5, unit, rim:C.steel, hands:[[value, '#15181a']]});
  }
  // 米白的防護無線電：藍字小液晶、紅底白圈的發報鈕、喇叭孔、兩顆旋鈕
  function alarm(b, o, k = 1) {
    b.block({...o, size:[.128*k, .07*k, .01], r:.004, color:0xd8d0a6, gloss:.25, name:'alarm'});
    b.print({on:'alarm', size:[.124*k, .066*k], glow:.6, draw(c, w, h) {
      c.scale(w/124, h/66);
      box(c, 12, 4, 52, 17, '#10161f', 1.5); mark(c, '待機中', 38, 13, 11, {color:'#4a7ce0'}); box(c, 32, 24, 38, 38, '#c4261d', 1.5); mark(c, '發　報', 51, 27.6, 5.4);
      dot(c, 51, 45, 14.5, '#e6dcb4'); dot(c, 51, 45, 6.6, '#2a2c2e'); dot(c, 51, 45, 4.4, '#d8283c');
      for (let j = 0; j < 20; j++) dot(c, 80 + j%5*4.6, 29 + (j/5 | 0)*4.6, 1.3, '#3a372a'); for (const x of [80, 105]) { dot(c, x, 55, 6, '#17181a'); dot(c, x, 55, 3, '#3b3f42'); }
      dot(c, 84, 11, 2.4, '#e7f04c'); dot(c, 98, 11, 2.4, '#7a2222'); mark(c, '電源', 84, 4.8, 5, {color:'#2a3a7a'}); mark(c, '故障', 98, 4.8, 5, {color:'#2a3a7a'}); c.lineWidth = .8; c.strokeStyle = '#a59d74'; c.strokeRect(106, 14, 13, 28);
    }});
  }
  // 紅字：上面日期時間、中間三位數車速、下面里程
  const redspeed = (b, o) => b.screen({size:[.082, .066], edge:.004, d:.005, hz:8, back:'#14171a', ...o, draw(c, s, w, h) {
    c.scale(w/82, h/66); mark(c, hms(s), 41, 8, 9, {color:'#ff4632'}); c.lineWidth = 1; c.strokeStyle = '#aeb4b6'; c.strokeRect(9, 15, 50, 27);
    led(c, String(Math.round(kmh(s))).padStart(3), 14, 18.5, 20, '#ff4632', '#2a1917'); mark(c, 'km/h', 70, 24, 6); dot(c, 70, 34, 2.6, '#d9f03c');
    led(c, String((s.m || 0)/1000 | 0).padStart(6, '0'), 14, 50, 9, '#ff4632', '#2a1917');
  }});

  // 依臺鐵 114 年新駕駛模擬器出國報告的 1:1 面板照片：四塊面板、定速型主控制器在右、司軔閥在右翼、台面左半的鈕。
  // 內裝、座椅與左前柱照首航照片；尺寸與刻度的細節是示意
  const emu900 = {
    vmax:130, floor:1.15, eye:[-.45, 1.4, 1.3], look:{down:10}, wiper:'emu900',
    colors:{wall:0xe2e3de, ceil:0xebebe7, floor:0x7f8485, desk:0x1d1f21, panel:0x24272a, brow:0x1b1d1f, shelf:0x2a2d30, frame:0x0f1011, kick:0x2a2c2f, rear:0xdcddd8},
    shell:{w:2.8, h:2.25, depth:2.2, lean:5, corner:.3},
    front:{sill:1.02, tilt:24, bow:.1, panes:[[-1.18, 1.18, 1.06, 1.78, .18]]},
    side:{panes:[[.95, 1.5, 1.04, 1.78, .17]], rim:{w:.045, h:.01, color:0x121314}},
    desk:{x:-.33, w:1, wings:{L:[30, .44], R:[42, .3]}, bend:.1, panel:[.235, 68], gloss:.2},
    seats:[{at:[-.45, 1.65], color:0x2242ac}, {at:[.72, 1.4], color:0x2242ac}],
    build(b) {
      const at = (dx, v = 0) => [dx - .12, v], glass = 0x343b40;
      // 左翼：三只白底方錶、站名顯示器、停留軔機兩顆大鈕、行車調度無線電
      panel(b, 'left', [.0, .0], [.42, .214], {on:'panelL', color:glass});
      [[160, () => 108], [30, s => s.safety.lamps.neutral ? 0 : 25], [60, () => 14]].forEach(([max, value], j) => volts(b, 'left', [-.176, .068 - j*.068], {max, value, unit:['V', 'kV', 'A'][j]}));
      b.print({on:'left', at:[-.085, .088], size:[.07, .018], glow:.6, draw(c, w, h) { box(c, 0, 0, w, h, '#ef8b1e', 1); mark(c, '注意電源', w/2, h*.54, h*.6, {color:'#3a1d05', max:w*.9}); }});
      b.screen({on:'left', at:[-.085, .058], size:[.094, .024], edge:.003, d:.004, hz:1, back:'#1a0c0c', draw(c, s, w, h) { mark(c, s.leg.to || '回送', w/2, h*.54, h*.84, {color:'#ff4a4a', weight:700, max:w*.92}); }});
      [[-.122, .026, C.white], [-.085, .026, C.yellow], [-.05, .02, C.green], [-.122, .002, C.white], [-.085, .002, C.red]].forEach(([u, v, color]) => b.key({on:'left', at:[u, v], r:.0055, color}));
      ringed(b, 'left', [-.11, -.062], C.red); ringed(b, 'left', [-.06, -.062], C.green); b.label({on:'left', at:[-.085, -.09], text:'停留軔機　緊軔　鬆軔', h:.008});
      b.screen({on:'left', at:[.092, .024], size:[.19, .1425], draw:talk, hz:2, edge:.005, d:.005}); b.key({on:'left', at:[.05, -.078], step:[.036, 0], r:.0075, items:[['', C.blue], ['', C.blue], ['', C.blue]]});
      // 正面三塊：列車資訊、ATP 與兩只圓錶、燈與紅字車速
      panel(b, 'info', at(-.215), [.305, .2], {color:0x5d6467}); b.screen({on:'info', at:[.006, .002], size:[.21, .1575], draw:tcms, cars:10, stripe:'#6fbf3f', hz:4, edge:.004, d:.004});
      b.key({on:'info', at:[.134, -.03], r:.006, color:C.white}); for (const v of [.02, 0, -.02]) b.key({on:'info', at:[-.128, v], r:.004, color:C.light});
      panel(b, 'atp', at(.105), [.305, .2], {color:glass}); b.screen({on:'atp', at:[-.04, 0], size:[.2, .15], draw:dmi, hz:10, edge:.005, d:.005}); black(b, 'atp', [.111, -.008], {r:.028, gap:.047});
      panel(b, 'aux', at(.425), [.305, .2], {color:glass});
      [[C.green, 'closed'], [C.red, 'emergency'], [C.white, 'cut'], [C.green, 'on'], [C.red, 'open'], [C.white, 'warn'], [C.amber, 'electric'], [C.red, 'brake'], [C.white, 'sand']].forEach(([color, bind], j) => b.lamp({on:'aux', at:[-.13 + j%3*.026, .078 - (j/3 | 0)*.031], r:.0055, h:.0062, below:.0125, color, bind, text:['車門', '緊急', '切電', '供電', '門開', '警示', '電軔', '軔機', '撒砂'][j]}));
      redspeed(b, {on:'aux', at:[-.012, .048]}); alarm(b, {on:'aux', at:[.092, .052]}, .84);
      dialed(b, 'aux', [-.122, -.048], {r:.0125, text:'閱讀燈'}); dialed(b, 'aux', [-.074, -.048], {r:.0125});
      [[C.green, '升弓'], [C.yellow, '切斷'], [C.red, '降弓'], [C.yellow, '復位']].forEach(([color, text], j) => { ringed(b, 'aux', [-.03 + j*.035, -.05], color, {r:.0095}); b.label({on:'aux', at:[-.03 + j*.035, -.074], text, h:.0085}); });
      dialed(b, 'aux', [.125, -.012], {r:.0105}); dialed(b, 'aux', [.125, -.062], {r:.0105, bind:'cabin', text:'室燈'});
      b.key({on:'panelR', at:[.02, .04], kind:'mushroom', r:.017});
      // 台面左半：頭燈兩顆、電氣喇叭、ATP 確認；下排空調、通話、汽笛、除霧、雨刷
      const label = (u, v, text) => b.label({on:'top', at:at(u, v), text, h:.0085});
      knob(b, 'top', at(-.225, .05), '前燈'); knob(b, 'top', at(-.168, .05), '遠光');
      b.key({on:'top', at:at(-.106, .05), r:.018, color:C.yellow, bind:'horn'}); label(-.106, .02, '電氣喇叭'); b.key({on:'top', at:at(-.052, .05), r:.018, color:C.red, bind:'ack'}); label(-.052, .02, 'ATP確認');
      dialed(b, 'top', at(-.28, -.035)); b.key({on:'top', at:at(-.225, -.035), r:.013, color:C.blue, bind:'call'}); label(-.225, -.06, '通話');
      b.lever({on:'top', at:at(-.168, -.035), grip:'ball', bind:'horn', deg:[0, 18], len:.04, plate:[.044, .044], marks:[]}); label(-.168, -.066, '汽笛');
      ringed(b, 'top', at(-.112, -.035), C.yellow, {r:.013}); label(-.112, -.064, '除霧'); knob(b, 'top', at(-.056, -.035), '雨刷');
      drum(b, {type:'speedset', at:at(.275, -.015), size:[.19, .15], color:0xc4c6c1, len:.112, wide:.12, scale:speeds(130)});
      ball(b, {on:'topR', at:[.0, .0], block:.006});
      // 左前柱三顆圓形件、上緣白色橫樑、鵝頸話筒、右手邊的白色扶手台與助手台
      for (const v of [0, .075, .15]) b.round({on:'front', at:[-1.29, 1.32 + v], seg:18, color:0x24272a, gloss:.5, prof:[[.031, 0], [.031, .012], [.026, .016], [.022, .008], [0, .008]]});
      b.print({on:'front', at:[-1.29, 1.58], size:[.06, .09], glow:.2, draw(c, w, h) { box(c, 0, 0, w, h, '#f4f4ee', 1); for (let y = 10; y < h - 6; y += 9) line(c, 6, y, w - 6, y, 2, '#8d9296'); }});
      b.block({at:[0, 1.96, .46], size:[2.4, .16, .1], r:.03, color:0xe6e7e2}); b.block({at:[0, 1.85, .48], size:[1.9, .03, .02], r:.008, step:9, color:0xcfd1cc});
      mic(b, 'shelf', [-.4, -.16], .16);
      b.block({name:'aside', at:[.88, 0, .55], face:[0, 90], size:[.86, .95, 1.0], r:.03, color:0x24272a});
      b.block({name:'arm', at:[.36, .2, 1.36], face:[0, 90], size:[.2, .62, .72], r:.05, color:0xd9d6cb, gloss:.2});
      tread(b, 0, 1.4, 2.4, 1.2, '#a4a9a9', '#d6dad9');
    },
  };

  // 依臺鐵 114 年電力機車監造出國報告的駕駛室照片：黑色儀表板三片螢幕、右轉角兩只圓錶、右邊一整塊直立面板、銀灰台面。
  // 窗邊深灰鑄件上斜出一支紅色圓柱握把的軔機照外觀照片，刻度是示意
  const e500 = {
    vmax:130, floor:1.6, eye:[-.62, 1.42, 1.46], look:{down:14, turn:9}, wiper:'emu800',
    colors:{wall:0xd2d6d7, front:0xb9c0c2, ceil:0xc3c9cb, floor:0x3f6076, desk:0x9a9fa1, panel:0x1c1e20, brow:0x202325, shelf:0xb4b8b8, kick:0x4a4f52},
    shell:{w:2.8, h:2.2, depth:2.3, corner:.24},
    front:{sill:1, tilt:12, bow:.3, panes:[{pts:[[-1.02, 1.02, .16], [1.02, 1.02, .16], [1.22, 1.24], [1.25, 1.62], [1.04, 1.88], [-1.04, 1.88], [-1.25, 1.62], [-1.22, 1.24]], r:.07}], rim:{w:.05, h:.016, color:C.black}},
    side:{panes:[[.62, 1.52, 1.02, 1.74, .03]], rim:{w:.05, h:.016}},
    desk:{x:-.62, w:.98, wings:{L:[24, .2], R:[42, .24]}, bend:.05, panel:[.235, 70], top:[.24, 3], brow:[.03, .02], gloss:.45},
    seats:[{at:[-.62, 2.0], color:0x3b3a4c}, {at:[.86, 1.75], color:0x3b3a4c}],
    rounds:[{at:[-.02, 1.79, .42], face:[0, -90], prof:[[.045, 0], [.045, .02], [.036, .045], [.018, .06], [0, .064]], color:C.white, gloss:.6}],
    blocks:[{at:[-.02, 1.86, .37], size:[.13, .12, .12], r:.012, color:0x8d9496}],   // 吊在窗上緣的攝影機
    prints:[{on:'front', at:[.86, 1.74], lift:-.014, size:[.3, .1], draw(c, w, h) { c.translate(w, 0); c.scale(-1, 1); mark(c, 'E500', w/2, h/2, h*.9, {color:'#eef1f1'}); }}],   // 印在玻璃外側，從裡面看是反的
    build(b) {
      for (const k of ['left', 'right']) b.block({on:k, at:[1.06, 1.38], size:[.045, .74, .014], lift:-.012, r:.002, color:C.rubber, gloss:.2});
      const black2 = 0x1f2224;
      // 三片螢幕：無線電、ATP、機車狀態
      b.screen({on:'panelL', at:[.02, .01], size:[.15, .176], draw:talk, hz:2, edge:.01, d:.012});
      b.screen({on:'panel', at:[-.27, .008], size:[.222, .1665], draw:dmi, hz:10, edge:.02, d:.016, frame:0x26303a});
      panel(b, 'ddu', [.11, .002], [.36, .222], {color:black2}); b.screen({on:'ddu', at:[-.03, .006], size:[.226, .1695], draw:ddu, hz:4, edge:.006, d:.004});
      b.block({on:'ddu', at:[.13, .0], size:[.016, .07, .003], r:.002, step:9, color:0x9aa0a2});
      // 右轉角：兩只圓錶與最上面的紅色緊急鈕
      panel(b, 'air', [.0, -.004], [.17, .222], {on:'panelR', color:black2}); black(b, 'air', [0, -.004], {r:.036, gap:.05, name:false}); b.key({on:'shelfR', at:[-.02, -.03], kind:'mushroom', r:.015});
      // 銀灰台面：左邊蘑菇與三顆小鈕，中間主控制器，右邊燈與開關
      b.key({on:'top', at:[-.40, .085], r:.013, color:C.yellow}); b.key({on:'top', at:[-.33, .085], r:.02, color:C.red, bind:'eb'}); b.key({on:'top', at:[-.265, .085], step:[.05, 0], r:.011, items:[['', C.red], ['', C.green]]});
      drum(b, {type:'power', deg:[-38, 26], at:[-.045, -.012], size:[.2, .17], color:0xb7babb, len:.112, wide:.15, scale:Array.from({length:11}, (_, j) => [j/10, j%2 ? '' : j*10])});
      b.block({name:'keys', on:'top', at:[.27, .0], size:[.36, .2, .003], r:.004, step:9, color:0xa9adae, gloss:.5});
      [[C.red, 'emergency', '緊急'], [C.red, 'open', '車門'], [C.red, 'cut', '切電'], [C.amber, 'warn', '警示']].forEach(([color, bind, text], j) => b.lamp({on:'keys', at:[-.075 + j*.048, .068], r:.0115, h:.0085, below:.021, color, bind, text}));
      b.key({on:'keys', at:[-.135, .03], r:.018, color:C.yellow, bind:'horn'}); b.lever({on:'keys', at:[-.13, -.045], grip:'ball', bind:'sand', deg:[0, 18], len:.035, plate:[.034, .034], marks:[]});
      const box2 = (u, v, bind, text) => { b.block({on:'keys', at:[u, v], size:[.032, .032, .004], r:.002, step:9, color:C.black}); b.key({on:'keys', at:[u, v], lift:.004, kind:'rotary', r:.0095, color:C.black, bind}); if (text) b.label({on:'keys', at:[u, v - .0235], text, h:.0085, color:'#15181a'}); };
      box2(-.075, .018, 'lights', '前燈'); for (const [j, bind] of ['electric', 'hold', 'ack'].entries()) b.lamp({on:'keys', at:[-.027 + j*.048, .018], r:.0115, color:C.amber, bind}); box2(.117, .018, 'wiper', '雨刷'); box2(.16, .046);
      b.key({on:'keys', at:[-.075, -.046], r:.0135, color:C.blue, bind:'ack'}); [['high', '遠光'], [undefined, '暖氣'], [undefined, '除霧'], ['cabin', '室燈']].forEach(([bind, text], j) => box2(-.027 + j*.05, -.046, bind, text));
      // 左手邊的軔機座：自閥在上、單閥在台面
      pod(b, {name:'cast', at:[-1.13, 1.0, .84], face:[14, 66], size:[.13, .25, .16], r:.03, color:0x3b4144, gloss:.3});
      b.lever({type:'brake', on:'cast', at:[0, .02], wide:.085, len:.12, plate:[.07, .17], marks:[[0, '緩解'], [1, '常用'], [1.2, '緊急']]});
      b.lever({type:'independent', kind:'tilt', grip:'ball', on:'top', at:[-.36, -.01], deg:[-22, 24], len:.075, plate:[.05, .12], color:C.black, marks:[]});
      // 右邊直立的黑色面板，朝司機斜過來；下面是藍色小桌
      b.block({name:'rack', at:[.43, 1.035, 1.0], face:[-64, 14], size:[.62, .35, .09], r:.02, color:0x8f9496, gloss:.4}); b.block({at:[.56, .86, 1.0], face:[-64, 0], size:[.62, .9, .1], r:.01, color:0x7d8385, gloss:.3});
      panel(b, 'r1', [-.2, .078], [.19, .15], {on:'rack', color:black2}); panel(b, 'r2', [-.2, -.08], [.19, .15], {on:'rack', color:0x1d2b3a});
      panel(b, 'r3', [.005, .078], [.2, .15], {on:'rack', color:black2}); panel(b, 'r4', [.005, -.08], [.2, .15], {on:'rack', color:black2}); panel(b, 'r5', [.2, 0], [.15, .31], {on:'rack', color:C.black});
      [C.red, C.black, C.green].forEach((color, j) => ringed(b, 'r1', [-.07 + j*.034, .046], color, {r:.009})); b.key({on:'r1', at:[.034, .046], r:.012, color:C.yellow}); b.key({on:'r1', at:[.074, .046], kind:'square', r:.012, color:C.black});
      for (let j = 0; j < 3; j++) b.key({on:'r1', at:[-.07 + j*.026, .004], kind:'rotary', r:.0095, color:C.black}); for (const u of [.026, .068]) b.key({on:'r1', at:[u, -.028], kind:'square', r:.0125, color:C.black});
      redspeed(b, {on:'r2', at:[.012, .006], size:[.104, .084]}); b.lamp({on:'r2', at:[-.068, -.046], r:.006, color:C.green, bind:'on'});
      sign(b, {on:'r3', at:[.006, .028], size:[.13, .042]}); b.key({on:'r3', at:[-.05, -.044], kind:'rotary', r:.009, color:C.light}); b.key({on:'r3', at:[-.022, -.044], step:[.019, 0], kind:'square', r:.006, items:[['', C.yellow], ['', C.green], ['', C.red], ['', C.white], ['', C.blue]]});
      alarm(b, {on:'r4', at:[0, 0]}, 1.3);
      for (const v of [.1, .02]) dialed(b, 'r5', [0, v], {r:.017}); b.round({on:'r5', at:[0, -.066], seg:20, color:0x2b2e30, gloss:.4, prof:[[.026, 0], [.026, .006], [.019, .007], [.019, .002], [0, .002]]}); b.label({on:'r5', at:[0, -.112], text:'插座', h:.0095});
      b.block({name:'shelf2', at:[.27, .74, 1.24], face:[26, 90], size:[.26, .56, .05], r:.02, color:0x1c57a8, gloss:.5});
      b.block({name:'side', at:[.92, .1, .62], face:[0, 90], size:[.8, .72, .86], step:.3, r:.012, color:0x98a2a6, gloss:.5});
      b.phone({on:'right', at:[.5, 1.5], color:C.black});
      tread(b, 0, 1.6, 2.4, 1.3, '#3c5f7a', '#7f9fb2');
    },
  };

  // 全黑內裝、大後傾前窗、一整條直的儀表板
  const emu3000 = {
    vmax:130, floor:1.3, eye:[-.468, 1.36, 1.58], look:{down:10}, wiper:'temu2000',
    colors:{wall:0x2c2e30, ceil:0x313335, floor:0x26282a, desk:0x25272a, panel:0x17181a, brow:0x17181a, frame:0x0c0d0e, shelf:0xb9bcb8, rear:0x292b2d, front:0x2a2c2e},
    shell:{w:2.8, h:2.05, depth:2.5, waist:.95, lean:8, corner:.34},
    front:{sill:.97, tilt:43, bow:.18, panes:[{pts:[[-1.0, 1.02], [1.0, 1.02], [1.16, 1.24], [1.1, 1.6], [-1.1, 1.6], [-1.16, 1.24]], r:.09}]},
    side:{panes:[{pts:[[1.08, 1.06], [1.8, 1.06], [1.8, 1.44], [1.4, 1.44]], r:.05}]},
    desk:{x:-.448, w:1.2, y:.885, wings:{L:[40, .3], R:[40, .3]}, panel:[.242, 70], bend:.06},
    seats:[{at:[-.468, 1.95], color:0x34373a}, {at:[.6, 1.7], color:0x34373a}],
    build(b) {
      const at = (dx, v = 0) => [dx - .02, v], dark = 0x222426;
      // 左組：綠字液晶、小車速窗、無線電機、觸控螢幕
      panel(b, 'comm', at(-.415), [.29, .226], {color:dark});
      sign(b, {on:'comm', at:[-.075, .078]}); speedo(b, {on:'comm', at:[.068, .072], size:[.084, .063], edge:.005}); radio(b, {on:'comm', at:[-.077, -.012]}, .86);
      b.screen({on:'comm', at:[.068, -.04], size:[.13, .0975], draw:talk, hz:2, edge:.006, d:.005});
      b.lamp({on:'comm', at:[-.115, -.075], step:[.026, 0], r:.0055, items:[[null, C.green, 'on'], [null, C.yellow, 'late'], [null, C.red, 'open'], [null, C.white, 'on']]});
      // 中組：直排四燈、ATP、紅蘑菇、兩只圓錶
      panel(b, 'atp', at(-.045), [.4, .226], {color:dark});
      b.lamp({on:'atp', at:[-.172, .06], step:[0, -.045], r:.0105, h:.0085, below:.0185, items:[['關門', C.green, 'closed'], ['緊急', C.red, 'emergency'], ['切電', C.white, 'cut'], ['電軔', C.amber, 'electric']]});
      b.screen({on:'atp', at:[-.036, -.017], size:[.2, .15], draw:dmi, hz:10, edge:.01, d:.005});
      b.lamp({on:'atp', at:[-.06, .092], step:[.05, 0], r:.0085, h:.008, below:.0, items:[[null, C.amber, 'warn'], [null, C.amber, 'ack']]});
      b.key({on:'atp', at:[.138, .082], kind:'mushroom', r:.0145}); dials(b, 'atp', [.138, -.03], {r:.032, gap:.0425});
      // 右組：一排六燈、列車資訊
      panel(b, 'info', at(.32), [.29, .226], {color:dark});
      b.lamp({on:'info', at:[-.09, .09], step:[.036, 0], r:.0085, items:[[null, C.white, 'on'], [null, C.red, 'brake'], [null, C.green, 'power'], [null, C.green, 'closed'], [null, C.yellow, 'service'], [null, C.yellow, 'late']]});
      b.screen({on:'info', at:[0, -.004], size:[.2, .15], draw:tcms, cars:12, stripe:'#c8322b', hz:4, edge:.009, d:.005});
      b.key({on:'panelR', at:[-.04, .05], kind:'mushroom', r:.015}); b.key({on:'panelR', at:[-.04, -.04], kind:'key', r:.011});
      drum(b, {type:'speedset', at:at(.205, -.015), size:[.2, .14], len:.112, wide:.104, scale:speeds(130)});
      ball(b, {at:at(.465, -.02), block:.03});
      // 台面：扳鈕、小搖桿、紅色大蘑菇和幾顆圓鈕
      panel(b, 'deckL', at(-.4), [.3, .16], {on:'top', color:dark}); panel(b, 'deckR', at(-.09), [.27, .16], {on:'top', color:dark});
      b.key({on:'deckL', at:[-.11, .035], step:[.042, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin']]}); joy(b, 'deckL', [.09, .01]); b.key({on:'deckL', at:[-.1, -.045], r:.013, color:C.white}); knob(b, 'deckL', [.0, -.04]);
      b.key({on:'deckR', at:[-.04, -.01], kind:'mushroom', r:.026, text:'三合一緊急按鈕', h:.009, below:.052});
      b.key({on:'deckR', at:[-.105, .045], r:.012, color:C.white}); b.key({on:'deckR', at:[.04, .045], step:[.036, 0], r:.012, items:[['', C.yellow], ['', 0xd79aa4]]}); b.key({on:'deckR', at:[.05, -.01], r:.013, color:C.blue});
      // 前牆與側牆、車頂的接縫：內裝全黑，白天一點漏光就很明顯，沿縫收一條邊
      const eave = 2.05 - .34, seam = [...[.9, 1.3, eave].map(y => [b.half(y), y]), ...[30, 60, 90].map(a => [b.half(eave) - .34 + .34*Math.cos(a*RAD), eave + .34*Math.sin(a*RAD)]), [.6, 2.05], [.3, 2.05], [0, 2.05]];
      for (const k of [-1, 1]) b.pipe({pts:seam.map(([x, y]) => [k*x, y, b.wall(x, y)]), r:.007, bend:.02, seg:5, color:0x26282a, gloss:.05});
      // 遮簾、斜桿、鵝頸話筒、助手側的台面
      blind(b, 1.66, .034, 0x7d8285); for (const k of [-1, 1]) b.pipe({on:'front', pts:[[k*1.19, 1.02, .03], [k*1.21, 1.3, .03], [k*1.14, 1.64, .04]], r:.012, color:C.coal, gloss:.4});
      mic(b, 'shelf', [-.36, -.22], .16);
      b.block({name:'aside', at:[.85, 0, .8], face:[0, 90], size:[.95, .9, .84], r:.04, color:0x1f2123});
    },
  };

  // 灰牆、窗下白色內襯、六角形前窗
  const temu2000 = {
    vmax:130, floor:1.3, eye:[-.42, 1.36, 1.55], look:{down:10}, wiper:'temu2000',
    colors:{wall:0xa4a9aa, front:0xc6cac8, ceil:0xbcc0c0, floor:0x4a4542, desk:0x2e3133, panel:0x242729, brow:0x1c1e1f, frame:0x0f1011, shelf:0xe4e5e0, rear:0x9da2a3},
    shell:{w:2.8, h:2.05, depth:2.5, waist:1, lean:7, corner:.34},
    front:{sill:.97, tilt:41, bow:.15, panes:[{pts:[[-.46, 1.01], [.46, 1.01], [1.02, 1.11], [1.2, 1.32], [1.0, 1.62], [-1.0, 1.62], [-1.2, 1.32], [-1.02, 1.11]], r:.05}], rim:{w:.034}},
    side:{panes:[{pts:[[.88, 1.05], [1.6, 1.05], [1.6, 1.46], [1.25, 1.46, .2]], r:.05}], rim:{w:.024, color:0xc9cccb}},
    desk:{x:-.32, w:.9, y:.88, wings:{L:[20, .38], R:[24, .36]}, panel:[.25, 68]},
    seats:[{at:[-.42, 1.95], color:0xb3282b}, {at:[.62, 1.75], color:0xb3282b}],
    build(b) {
      const at = (dx, v = 0) => [dx - .1, v];
      b.screen({on:'panelL', at:[.085, .0], size:[.156, .117], draw:talk, hz:2, edge:.014, d:.008}); sign(b, {on:'panelL', at:[-.09, .06]});
      b.lamp({on:'panelL', at:[-.12, .02], step:[.024, 0], r:.006, items:[[null, C.green, 'on'], [null, C.yellow, 'late'], [null, C.red, 'open']]});
      radio(b, {on:'panel', at:at(-.272, .068)}, .9); panel(b, 'num', at(-.272, -.055), [.122, .12]); speedo(b, {on:'num', at:[0, .006], size:[.094, .078]}, '#ffc24a');
      b.lamp({on:'panel', at:at(-.187, .058), step:[0, -.047], r:.0105, h:.0085, below:.0185, items:[['關門', C.green, 'closed'], ['緊急', C.red, 'emergency'], ['切電', C.white, 'cut'], ['確認', C.yellow, 'ack']]});
      panel(b, 'atp', at(-.06, -.02), [.226, .19]); b.screen({on:'atp', at:[0, .002], size:[.196, .147], draw:dmi, hz:10, edge:.011, d:.006});
      b.lamp({on:'panel', at:at(-.115, .105), step:[.036, 0], r:.0105, items:[[null, C.red, 'emergency'], [null, C.blue, 'hold'], [null, C.red, 'brake'], [null, C.yellow, 'electric']]});
      dials(b, 'panel', at(.107, -.02), {r:.041, gap:.054});
      b.lamp({on:'panel', at:at(.06, .105), step:[.032, 0], r:.0095, items:[[null, C.red, 'air'], [null, C.amber, 'cut'], [null, C.amber, 'warn'], [null, C.red, 'service']]});
      panel(b, 'info', at(.31, .008), [.23, .22]); b.screen({on:'info', at:[0, .016], size:[.196, .147], draw:tcms, cars:8, stripe:'#d8392e', hz:4, edge:.012, d:.006});
      drum(b, {type:'speedset', at:at(.215, -.015), size:[.19, .14], len:.112, wide:.104, color:0x9fa3a1, scale:speeds(130)});
      ball(b, {at:at(.445, -.02), block:.012});
      // 台面：黑翹板、白框喇叭、旋鈕、搖桿、紅蘑菇、藍燈鈕
      panel(b, 'deck', at(-.14), [.44, .17], {on:'top'});
      for (let j = 0; j < 3; j++) b.block({on:'deck', at:[-.02 + j*.045, .05], size:[.034, .05, .008], r:.002, step:9, color:C.rubber, gloss:.35});
      b.round({on:'deck', at:[-.185, .02], seg:22, color:0xdfe0da, gloss:.35, prof:[[.03, 0], [.03, .004], [.021, .006], [.018, .002], [0, .002]]}); knob(b, 'deck', [-.095, .035]); joy(b, 'deck', [-.05, -.02]);
      b.key({on:'deck', at:[.03, -.035], kind:'mushroom', r:.018}); b.lamp({on:'deck', at:[.1, -.035], r:.014, color:C.blue, bind:'on'});
      b.key({on:'deck', at:[-.19, -.05], step:[.032, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin']]});
      // 左翼窗台的小話筒、窗邊斜桿、上緣橫樑、右邊球形接頭支架上的小螢幕
      mic(b, 'shelfL', [.054, -.27], .145);
      for (const k of [-1, 1]) b.pipe({on:'front', pts:[[k*1.1, 1.05, .02], [k*1.27, 1.3, .02], [k*1.08, 1.68, .03]], r:.01, color:0x8d9294, gloss:.5});
      blind(b, 1.69, .04, 0xa9aeae);
      b.block({name:'aside', at:[.86, 0, .8], face:[0, 90], size:[.95, .9, .8], r:.03, color:0x2a2d2f});
      b.pipe({pts:[[.3, .82, .72], [.33, 1.06, .7], [.24, 1.13, .68]], r:.014, bend:.05, color:0xc9ccca, gloss:.6}); b.round({at:[.3, .81, .72], face:[0, 90], seg:14, color:0xc9ccca, prof:[[.04, 0], [.034, .02], [.018, .03], [0, .03]]});
      b.block({name:'pis', at:[.21, 1.15, .66], face:[-34, 8], size:[.2, .155, .03], r:.006, color:C.black, gloss:.3});
      b.print({on:'pis', size:[.18, .135], glow:1, draw(c, w, h) { box(c, 0, 0, w, h, '#dfe9f3', 2); box(c, 0, 0, w, 16, '#3a78c8', 2); mark(c, '旅客資訊', w/2, 8.6, 10); for (let j = 0; j < 15; j++) box(c, 6 + j%3*57, 22 + (j/3 | 0)*21, 53, 17, j === 3 || j === 13 ? '#d8453a' : '#fff', 1.5); }});
    },
  };

  window.DriveCabParts.modern = {dmi, talk, panel, ringed, dialed, alarm, mic, black};   // 新柴電機車的台面也用這幾件
  window.DriveCab.add({emu600, emu700, emu800, emu900, emu3000, temu2000, e500});
})();
