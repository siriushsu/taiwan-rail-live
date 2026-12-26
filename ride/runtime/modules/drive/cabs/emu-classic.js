// 早期電聯車：EMU100、200、300、400、1200 與 TEMU1000。
// 外形、顏色與儀表排列照公開照片的版型擺；尺寸、刻度、按鈕文字都是遊戲設定，不是實車數據。
// EMU200 沒找到駕駛室照片，照同廠的 EMU400 與由它改造的 EMU1200 推，標 sketch。
(() => {
  'use strict';
  const {C, SAYS, mark, line, box, slab, pipe, turned, ball, outline, mix} = window.DriveCabParts;
  const RAD = Math.PI/180;

  // ── 這幾款共用的件 ──
  const READ = {
    power:s => s.input.power,
    brake:s => s.input.emergency ? 1.2 : s.input.brake,
    hold:(s, vmax) => s.input.holdKmh != null ? s.input.holdKmh/vmax : s.input.power,
    reverser:s => s.input.reverser,
  };
  // 平轉把手：臂從軸心伸出去，端頭一顆黑頭。way 是 [不作用, 最大, 緊急] 的方位：0 朝前、90 朝右、180 朝司機。dial 是底下那片扇形刻度
  function crank(b, {bind, way, len = .17, post = .045, rise = .02, r = .008, flat, arm = C.steel, hub = C.steel, foot = .038, knob = ball(.024, 12), dial, ...o}) {
    const {T} = b, m = b.place(o), [rest, full, urgent = full] = way, read = READ[bind], top = post + .008, angle = k => -(k > 1 ? urgent : mix(rest, full, k));
    const part = b.part(m, 'z', s => angle(read(s, b.vmax)));
    b.put(turned([[foot, 0], [foot*.9, post*.4], [foot*.62, post], [0, post]], 20), m, hub, {gloss:.6});
    b.put(turned([[foot*.55, post], [foot*.55, top + .008], [foot*.3, top + .014], [0, top + .014]], 14), m, arm, {gloss:.7, part});
    const out = m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, top - .004)).multiply(new T.Matrix4().makeRotationX(Math.atan(rise/len)));
    if (flat) b.put(slab(T, outline([[-flat*.6, -flat*.6], [flat*.6, -flat*.6], [flat*.4, len], [-flat*.4, len]], flat*.35, 3), .014, .003), out, arm, {gloss:.5, part});
    else b.put(pipe([[0, 0, .004], [0, len, .004]], r, 8), out, arm, {gloss:.85, part});
    b.put(turned(knob, 28), m.clone().multiply(new T.Matrix4().makeTranslation(0, len, top + rise - knob.at(-1)[1]*.3)), C.black, {gloss:.32, part});
    const mid = dial && mix(...dial.band, .72);
    b.grab(part, m, {type:'crank', bind:bind === 'hold' ? 'speedset' : bind, kind:'turn', grip:'ball', color:C.black, marks:dial?.text ?? [], deg:way.map(a => 180 - a), brake:way.map(a => 180 - a), angle, r:Math.min(.024, len*.13),
      ends:[[[0, len*.45, top + rise*.5], [0, len, top + rise + .004]]], spots:(dial?.text ?? []).map(([k]) => [k, [-mid*Math.sin(angle(k)*RAD), mid*Math.cos(angle(k)*RAD), .002]])});
  }
  const MUSHROOM = [[.009, 0], [.009, .032], [.022, .034], [.032, .04], [.036, .048], [.033, .056], [.023, .062], [.011, .0645], [0, .065]];   // 扁蘑菇形的握頭
  // 扇形刻度板，跟把手同一個軸心、同一組方位
  function fan(b, {way, band:[near, far], steps = 5, text = [], back = '#e4dfd0', ink = '#1c1d1e', hot, ...o}) {
    b.print({glow:.7, ...o, size:[2*far, 2*far], r:far, draw(c, w) {
      const at = k => (mix(way[0], way[1], k) - 90)*RAD, end = way[2] == null ? at(1) : (way[2] - 90)*RAD, turn = way[1] < way[0], pad = 9*RAD*(turn ? -1 : 1), i = near*1000, e = w/2;
      const zone = (a, z, color) => { c.beginPath(); c.arc(0, 0, e, a, z, turn); c.arc(0, 0, i, z, a, !turn); c.closePath(); c.fillStyle = color; c.fill(); };
      c.translate(e, e);
      zone(at(0) - pad, end + pad, back);
      if (hot) zone(at(1) + pad*.4, end + pad, hot);
      for (let j = 0; j <= steps; j++) { const a = at(j/steps), x = Math.cos(a), y = Math.sin(a); line(c, x*i*1.06, y*i*1.06, x*mix(i, e, .45), y*mix(i, e, .45), 1.4, ink); }
      for (const [k, s] of text) { const a = at(k); mark(c, s, Math.cos(a)*mix(i, e, .72), Math.sin(a)*mix(i, e, .72), (e - i)*.42, {color:ink, weight:700}); }
    }});
  }
  // 右手邊：高一階的主控制器座（鋼板、扇形刻度、平轉把手、逆轉機），再靠近司機一座軔機
  function stands(b, {bind = 'power', color, deck = 0x8f979c, scale, arm, ped, pedCorner = .03, cap}) {
    const [x, y, z] = b.spec.eye, way = [190, 118], turn = [-46, -18, -7], dial = {band:[.068, .108], text:[[.1, '切'], [1, '5']], hot:'#c9473a', ...scale}, seven = {band:[.05, .1], steps:7, text:[[0, '緩'], [1, '7']], hot:'#c9473a'};
    b.block({name:'ctl', at:[x + .135, y - .512, z - .55], face:[0, 90], size:[.23, .19, .155], r:.012, color});
    b.block({name:'deck', on:'ctl', size:[.21, .17, .004], r:.004, color:deck, gloss:.45});
    fan(b, {on:'deck', at:[-.005, .045], way, ...dial});
    crank(b, {on:'deck', at:[-.005, .045], bind, way, len:.138, dial, ...arm});
    crank(b, {on:'deck', at:[-.08, -.04], bind:'reverser', way:[0, 40], len:.06, post:.02, rise:.004, r:.005, foot:.018, knob:ball(.009, 6)});
    b.block({name:'ped', at:[x + .428, y - .96, z - .37], face:[0, 90], size:[.29, .24, .6], r:pedCorner, color:ped, gloss:.2});
    if (cap) {
      b.block({name:'ped', on:'ped', size:[.27, .22, .004], r:Math.min(pedCorner, .012), color:cap, gloss:.55});
      fan(b, {on:'ped', way:turn, ...seven});
    }
    crank(b, {on:'ped', bind:'brake', way:turn, len:.18, rise:.03, foot:.045, dial:cap && seven});
  }

  // 七段數字，沒亮的段留暗影
  const SEVEN = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  function seven(c, text, x, y, h, color, off) {
    const w = h*.5, g = h*.07, seg = {a:[g, 0, w - g, 0], b:[w, g, w, h/2 - g], c:[w, h/2 + g, w, h - g], d:[g, h, w - g, h], e:[0, h/2 + g, 0, h - g], f:[0, g, 0, h/2 - g], g:[g, h/2, w - g, h/2]};
    [...text].forEach((n, j) => { for (const [k, [a, d, e, f]] of Object.entries(seg)) line(c, x + j*h*.78 + a, y + d, x + j*h*.78 + e, y + f, h*.115, SEVEN[n].includes(k) ? color : off); });
  }
  const kmh = s => String(Math.round(Math.abs(s.v)*3.6)).padStart(3, '0');
  const redDigits = (c, s, x, y, h) => seven(c, kmh(s), x, y, h, '#ff4a35', '#3a1a1c');
  const target = (c, s, x, y, h, max) => mark(c, s.leg.to || '回送', x, y, h, {color:'#d6ee3c', weight:700, max});   // 點陣目的地，黃綠字
  // 後來加裝的數位速度盒：紅字三位數，下面一顆綠燈
  function speedbox(b, {on, at, w = .125, h = .085, color = 0x2c4468}) {
    b.block({on, at, size:[w, h, .045], r:.006, color, gloss:.25, name:'speedbox'});
    b.screen({on:'speedbox', at:[0, .006], size:[w*.8, h*.62], edge:0, back:'#141923', hz:5, draw(c, s, W, H) {
      mark(c, '速度 km/h', W/2, H*.15, H*.17, {color:'#ff6a55'}); redDigits(c, s, W*.17, H*.32, H*.52);
    }});
    b.lamp({on:'speedbox', at:[-w*.34, -h*.37], r:.0035, color:C.green, bind:'on'});
  }

  // 名字印在圓心下方，零點與滿格之間，指針走不到
  function dial(b, {name, ...o}) {
    b.gauge(o);
    if (name) b.label({on:o.on, at:[o.at[0], o.at[1] - o.r*.7], lift:(o.lift || 0) + .0024, text:name, h:o.r*.19, pad:0, color:o.dark ? '#eef0ea' : '#16181a', glow:.85});
  }
  // 黑方框圓錶
  function boxed(b, {on, at, w = .145, ...o}) {
    b.block({on, at, size:[w, w, .014], r:.008, color:C.black, gloss:.22});
    dial(b, {on, at, lift:.014, rim:C.coal, dark:true, ...o});
    const k = w/2 - .011;
    b.screws({on, lift:.0148, r:.0036, at:[[-k, -k], [k, -k], [-k, k], [k, k]].map(([x, y]) => [at[0] + x, at[1] + y])});
  }
  // 速度表下半嵌一個照時刻走的小鐘
  function clock(b, {r, dark, ...o}) {
    const ink = dark ? '#eef0ea' : '#16181a';
    b.print({...o, lift:.003, size:[2*r, 2*r], r, glow:.85, draw(c, w) {
      c.translate(w/2, w/2); c.beginPath(); c.arc(0, 0, w*.47, 0, 7); c.lineWidth = w*.04; c.strokeStyle = ink; c.stroke();
      for (let j = 0; j < 12; j++) { const a = j*30*RAD; line(c, Math.cos(a)*w*.36, Math.sin(a)*w*.36, Math.cos(a)*w*.44, Math.sin(a)*w*.44, w*(j%3 ? .02 : .045), ink); }
    }});
    for (const [rate, len] of [[30/3600, .5], [6/60, .8]]) {
      const m = b.place({...o, lift:.0038}), part = b.part(m, 'z', s => -s.t*rate, 30);
      b.put(slab(b.T, outline([[-.07*r, -.15*r], [.07*r, -.15*r], [.05*r, len*r], [-.05*r, len*r]], 0), .0005, 0), m, dark ? 0xf4f4ee : 0x15181a, {glow:.8, part});
    }
  }
  // 方座按鈕：一片銘板配一顆鈕，items:[[字, 顏色, 種類, 綁定], …]
  function framed(b, {items, step = .05, at, size = .036, tag, ...o}) {
    items.forEach(([text, tint, kind = 'push', bind = SAYS[text]?.[0]], j) => {
      const p = [at[0] + step*j, at[1]];
      b.block({...o, at:p, size:[size, size, .004], r:.003, color:C.light, gloss:.45});
      b.key({...o, at:p, lift:.004, kind, color:tint, bind, r:size*.27});
      if (text) b.label({...o, at:[p[0], p[1] - size*.5 - .009], text, h:.0095, ...tag});
    });
  }
  const PAPER = {back:'#e9e7de', color:'#1b1c1e'};   // 白底黑字的銘條
  const paper = rows => (c, w, h) => { c.fillStyle = '#e9e8e2'; c.fillRect(0, 0, w, h); for (let j = 0; j < rows; j++) line(c, w*.08, h*(j + 1)/(rows + 1), w*(.92 - j%3*.13), h*(j + 1)/(rows + 1), 1.1, '#9a9c9c'); };
  const radio = (c, w, h) => {
    c.fillStyle = '#6db7d8'; c.fillRect(0, 0, w, h); box(c, w*.08, h*.3, w*.33, h*.42, '#26352c'); mark(c, '列車無線電', w*.25, h*.16, h*.11, {color:'#12313f'});
    for (let j = 0; j < 12; j++) box(c, w*(.5 + j%4*.12), h*(.15 + (j/4 | 0)*.26), h*.16, h*.16, j === 3 ? '#d8553c' : '#e8eef0', h*.08);
  };

  // 中間是貫通門的車，駕駛室只有左半邊；窗外右側看得到貫通門凸出去的側面
  const HALF = {w:2.7, h:2.16, depth:1.8, corner:.3, right:-.2}, SEAT = [-.8, 1.36, 1.0];
  const porch = (color, d = .4) => ({at:[0, 1.05, -d], size:[.74, 2.1, d - .02], step:9, r:.03, color, gloss:.3});
  const door = color => [
    {name:'door', on:'right', at:[1.12, 1], size:[.66, 1.94, .014], step:9, r:.03, color},
    {on:'door', at:[-.27, 0], size:[.03, .13, .032], r:.01, color:C.steel, gloss:.7},
  ];
  const AIR = {unit:'kg/cm²', max:10, major:2};

  // ── EMU100：黑台，凸起的藍框螢幕、一直排三顆方框燈、兩個方框圓錶；灰曲柄主控制器，米白座上的銀臂軔機把手 ──
  const emu100 = {
    vmax:120, floor:1.2, eye:SEAT, wiper:'emu500',
    colors:{wall:0xcdc6b5, ceil:0xd3cdbd, floor:0x2a2b2b, desk:0x282b2d, panel:0x212426, brow:0x1a1c1e, frame:0x54402f},
    shell:HALF,
    front:{sill:1.08, tilt:2, panes:[[-1.17, -.43, 1.12, 2, .13]], rim:{w:.034, h:.016}},
    side:{L:{panes:[[.13, .92, 1.1, 1.8, .15]], rim:{w:.03, h:.014, color:C.steel, gloss:.7}}},
    desk:{x:-.775, w:1.14, y:.89, top:[.23, 10], panel:[.23, 66], brow:[.012, .016]},
    blocks:[
      porch(0xc9742a), ...door(0xb9b2a2),
      {on:'front', at:[-.8, 1.915, .03], size:[.7, .15, .012], r:.02, color:0x5b4636},
      {name:'atp', on:'panel', at:[-.305, .004], size:[.27, .212, .028], r:.012, color:0x272a2d},
      {on:'front', at:[-1.265, 1.41], size:[.13, .2, .006], r:.004, color:0x8fa0ac},
      {name:'radio', on:'front', at:[-.305, 1.2], size:[.17, .092, .05], r:.006, color:0x5aa3c4},
      {name:'well', on:'top', at:[-.26, -.05], size:[.23, .1, .004], r:.006, color:C.black},
    ],
    phones:[{on:'panel', at:[-.5, 0], cord:.03}],
    seats:[{at:[-.8, 1.32]}],
    prints:[{on:'radio', size:[.16, .082], r:.004, draw:radio}, {on:'well', at:[.03, 0], size:[.1, .07], draw:paper(6)}],
    screens:[{on:'atp', size:[.205, .152], draw:'atp', frame:0x2d4d8f}],
    lamps:[{on:'panel', at:[.3, .085], step:[.055, 0], r:.0095, h:.011, items:[['車門', C.green, 'closed'], ['電軔', C.amber, 'electric'], ['緊急', C.red, 'emergency']]}],
    labels:[{on:'panel', at:[.355, .015], text:'EMU100', h:.016, back:'#8d9498', color:'#16181a', glow:.3}],
    build(b) {
      // 窗框裡再走一圈銀色細條
      const [l, r, d, u, round] = this.front.panes[0], ring = outline([[l, d], [r, d], [r, u], [l, u]], round).map(([x, y, a, c]) => [x + a*.008, y + c*.008, .018]);
      b.pipe({on:'front', pts:[...ring, ring[0]], r:.006, seg:6, bend:0, gloss:.8});
      speedbox(b, {on:'front', at:[-1.265, 1.43]});
      b.block({on:'front', at:[-.3, 1.46], size:[.1, .075, .05], color:C.coal, gloss:.3});
      for (const u of [-.325, -.3, -.275]) b.pipe({on:'front', pts:[[u, 1.5, .03], [u, 1.62, .045], [u + .06, 1.8, .03], [u + .06, 2.15, .03]], r:.005, seg:5, bend:.05, color:C.rubber, gloss:.2});
      b.pipe({on:'front', pts:[[-1.265, 1.39, .02], [-1.265, 1.2, .02], [-1.25, 1.02, .02]], r:.007, color:C.rubber, gloss:.2});
      [['牽引', C.amber, 'power'], ['煞車', C.red, 'brake'], ['確認', C.blue, 'ack']].forEach(([text, color, bind], j) => {
        const at = [-.118, .072 - j*.066];
        b.block({on:'panel', at, size:[.04, .04, .005], r:.003, color:C.light, gloss:.5});
        b.lamp({on:'panel', at, lift:.005, r:.0125, h:.0115, below:.0255, color, bind, text});
      });
      boxed(b, {on:'panel', at:[.002, .036], r:.056});
      boxed(b, {on:'panel', at:[.154, .036], r:.056, ...AIR, name:'總風 軔缸', hands:[['main', '#ff6a4a'], ['cylinder', '#f4f4ee']]});
      framed(b, {on:'top', at:[-.34, .055], items:[['隔離', C.black], ['復位', C.black], ['降弓', C.red], ['開門', C.black]]});
      b.key({on:'well', at:[-.08, 0], kind:'mushroom', r:.011});
      stands(b, {color:0x25282a, arm:{flat:.034, len:.128, arm:0x868e94, knob:MUSHROOM}, ped:0xcfc7b2, pedCorner:.07});
    },
  };

  // ── EMU200：灰綠台、全指針。中間大速度表，左邊米黃盒子兩個方框氣壓表 ──
  const emu200 = {
    sketch:true, vmax:120, floor:1.2, eye:SEAT, wiper:'emu500',
    colors:{wall:0xd6cfb8, ceil:0xdcd7c6, floor:0x2b2c2a, desk:0x6f7b6e, panel:0x667264, brow:0x2a2f2b, kick:0x59645a, frame:C.rubber},
    shell:{...HALF, corner:.24},
    front:{sill:1.08, tilt:3, panes:[[-1.2, -.37, 1.12, 1.95, .06]], rim:{w:.028, h:.012}},
    side:{L:{panes:[[.14, .98, 1.1, 1.82, .06]], rim:{w:.024, color:C.rubber}}},
    desk:{x:-.775, w:1.14, y:.88, top:[.22, 7], panel:[.235, 64], brow:[.05, .026]},
    blocks:[
      porch(0xd3a236), ...door(0xc3bda8),
      {name:'air', on:'panel', at:[-.37, .004], size:[.3, .17, .05], r:.01, color:0xcfc08e, gloss:.2},
      {name:'dial', on:'panel', at:[-.07, .008], size:[.225, .215, .03], r:.014, color:0x55604f},
    ],
    phones:[{on:'right', at:[.3, 1.42], cord:.43}],
    seats:[{at:[-.8, 1.32]}],
    prints:[{on:'top', at:[-.28, -.02], size:[.14, .1], draw:paper(7)}],
    lamps:[
      {on:'panel', at:[.1, .09], step:[.056, 0], r:.0095, h:.011, items:[['車門', C.green, 'closed'], ['牽引', C.white, 'power'], ['電軔', C.amber, 'electric'], ['煞車', C.amber, 'brake'], ['緊急', C.red, 'emergency']]},
      {on:'panel', at:[.1, .042], step:[.056, 0], r:.0095, h:.011, items:[['空壓', C.red, 'air'], ['切電', C.amber, 'cut'], ['警醒', C.blue, 'vigilance']]},
    ],
    keys:[{on:'top', at:[-.36, .08], step:[.05, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin']]}],
    build(b) {
      boxed(b, {on:'air', at:[-.073, 0], w:.138, r:.054, ...AIR, name:'總風 軔缸', hands:[['main', '#ff6a4a'], ['cylinder', '#f4f4ee']]});
      boxed(b, {on:'air', at:[.073, 0], w:.138, r:.054, ...AIR, name:'軔管', hands:[['pipe', '#f4f4ee']]});
      b.gauge({on:'dial', r:.086, dark:true, major:20, unit:'', name:'km/h', zones:[[110, 120, '#c0392b']]});
      clock(b, {on:'dial', at:[0, -.046], r:.024, dark:true});
      dial(b, {on:'panel', at:[.395, .056], r:.042, dark:true, rim:C.coal, unit:'A', max:400, major:100, minor:5, bind:'amps', name:'電流'});
      stands(b, {color:0x667264, ped:0x667264, pedCorner:.05});
    },
  };

  // ── EMU300：黑台、白銘板。藍灰框大螢幕、窗右直板上下兩個氣壓表、左柱白底速度表；粗黑臂定速把手 ──
  const emu300 = {
    vmax:130, floor:1.2, eye:SEAT, wiper:'emu500',
    colors:{wall:0xd9d2c2, ceil:0xdedacf, floor:0x2b2c2d, desk:0x1f2123, panel:0x1b1d1f, brow:0x151617, kick:0x1b1d1f, frame:0x6b7377},
    shell:{...HALF, corner:.26},
    front:{sill:1.08, tilt:2, panes:[[-1.19, -.37, 1.12, 1.96, .09]], rim:{w:.045, h:.02, gloss:.4}},
    side:{L:{panes:[[.1, .68, 1.06, 1.84, .07], [.8, 1.55, 1.06, 1.84, .07]], rim:{w:.034, h:.016, color:C.steel, gloss:.6}}},
    desk:{x:-.775, w:1.14, y:.885, top:[.22, 6], panel:[.235, 64], brow:[.03, .018]},
    blocks:[
      porch(0xd9a024), ...door(0xc4bfb2),
      {name:'atp', on:'panel', at:[-.05, .012], size:[.27, .222, .045], r:.01, color:0x16181a},
      {name:'switch', on:'panel', at:[-.435, .012], size:[.15, .165, .004], r:.004, color:0xdcdad0, gloss:.3},
      {name:'wing', at:[-1.235, .8, .6], face:[0, 90], size:[.22, .5, .18], r:.01, color:0x1f2123},
      {name:'board', at:[-.41, 1.22, .22], size:[.125, .4, .1], r:.006, color:0x17191b},
      {name:'meter', on:'front', at:[-1.275, 1.44], size:[.135, .16, .05], r:.006, color:0x2c2f28},
      {name:'stick', on:'wing', at:[-.045, .19], size:[.07, .07, .004], r:.003, color:0xdcdad0, gloss:.3},
    ],
    seats:[{at:[-.8, 1.32], color:C.black}],
    phones:[{on:'wing', at:[0, -.1], cord:.03}],
    screens:[{on:'atp', size:[.215, .165], draw:'atp', frame:0x5c6c80}],
    lamps:[
      {on:'panel', at:[-.317, .092], step:[.052, 0], r:.009, h:.0105, items:[['車門', C.green, 'closed'], ['牽引', C.white, 'power'], ['切電', C.amber, 'cut']]},
      {on:'panel', at:[.15, .086], step:[.06, 0], r:.0115, h:.011, items:[['煞車', C.amber, 'brake'], ['定速', C.blue, 'hold'], ['緊急', C.red, 'emergency']]},
    ],
    prints:[
      {on:'shelf', size:[.3, .05], draw:paper(3)},
      {on:'switch', size:[.14, .155], glow:.5, draw(c, w, h) { for (const [j, s] of ['前燈', '雨刷', '室燈'].entries()) { box(c, w*(.19 + j*.31) - 6, h*.16, 12, h*.5, '#17191b', 6); mark(c, s, w*(.19 + j*.31), h*.8, h*.1, {color:'#1b1c1e'}); } }},
    ],
    keys:[
      {on:'switch', at:[-.0434, .012], step:[.0434, 0], kind:'toggle', r:.016, items:[[null, 0, 'lights'], [null, 0, 'wiper'], [null, 0, 'cabin']]},
      {on:'wing', at:[.045, .18], kind:'mushroom', r:.012},
      {on:'wing', at:[-.06, .1], step:[.04, 0], items:[[null, C.amber], [null, C.red], [null, C.green], [null, C.white]]},
    ],
    build(b) {
      b.round({on:'stick', prof:[[.012, 0], [.01, .012], [.005, .016], [.005, .06], ...ball(.017, 6).slice(1).map(([r, z]) => [r, z + .058])], color:C.black, gloss:.5});
      dial(b, {on:'panel', at:[-.272, -.013], r:.048, unit:'A', max:400, major:100, minor:5, bind:'amps', name:'電流'});
      b.gauge({on:'meter', at:[0, .008], r:.055, max:140, major:20, unit:'', name:'km/h', every:2}); clock(b, {on:'meter', at:[0, -.02], r:.015});
      for (const [y, o] of [[0, {name:'總風 軔管', hands:[['main', '#ff6a4a'], ['pipe', '#f4f4ee']]}], [-.125, {name:'軔缸', hands:[['cylinder', '#f4f4ee']]}]]) dial(b, {on:'board', at:[0, y], r:.049, dark:true, rim:C.coal, ...AIR, ...o});
      b.label({on:'board', at:[0, .13], text:'EMU300', h:.014});
      stands(b, {bind:'hold', color:0x17191b, deck:0xd2d1c8, scale:{steps:13, text:[[0, '0'], [40/130, '40'], [80/130, '80'], [1, '130']]}, arm:{r:.014, len:.13, arm:C.black, hub:C.coal, knob:ball(.032, 14)}, ped:0xa9a596, cap:0x9da19c});
    },
  };

  // ── EMU400：米黃牆、米黃台，粗黑膠條的大圓角窗；左柱一疊黑盒，台上銀框方鈕，黑色螢幕箱 ──
  const emu400 = {
    vmax:110, floor:1.2, eye:SEAT, wiper:'emu500',
    colors:{wall:0xe0d5b8, ceil:0xe6dfca, floor:0x2f2e2b, desk:0xddd0ae, panel:0xdacca9, brow:0xddd0ae, shelf:0xe0d5b6, kick:0xc0b18c, frame:0x131415},
    shell:HALF,
    front:{sill:1.09, tilt:2, panes:[[-1.18, -.41, 1.13, 1.95, .15]], rim:{w:.055, h:.024, gloss:.25}},
    side:{L:{panes:[[.12, .94, 1.08, 1.8, .17]], rim:{w:.034, h:.016, color:C.steel, gloss:.7}}},
    desk:{x:-.775, w:1.14, y:.885, top:[.22, 9], panel:[.225, 62], brow:[0, 0]},
    blocks:[
      porch(0x4a5156), ...door(0xccc0a0),
      {name:'rack', on:'front', at:[-1.275, 1.43], size:[.13, .35, .06], r:.006, color:C.black},
      {name:'plate', on:'panel', at:[-.193, .004], size:[.115, .19, .005], r:.004, color:0xa99a78},
      {name:'radio', on:'front', at:[-1.255, 1.2], size:[.165, .092, .09], r:.006, color:0x5aa3c4},
      {name:'atp', on:'panel', at:[-.02, .02], size:[.215, .2, .06], r:.008, color:0x1b1d1f},
      {name:'keys', on:'top', at:[-.27, -.03], size:[.24, .11, .004], r:.004, color:0xd9d3b8},
    ],
    seats:[{at:[-.8, 1.32], color:0x20314a}],
    phones:[{on:'left', at:[.62, .92], cord:.3}],
    screens:[
      {on:'atp', size:[.185, .15], draw:'atp', edge:.008, frame:C.coal},
      {on:'rack', at:[0, .075], size:[.105, .18], edge:0, back:'#0b0d0f', hz:4, draw(c, s, w, h) {
        box(c, 3, 3, w - 6, h*.4, '#23262b', 2); redDigits(c, s, w*.22, h*.12, h*.2); mark(c, 'km/h', w/2, h*.38, h*.05, {color:'#ff6a55'});
        box(c, 3, h*.5, w - 6, h*.36, '#050706', 2); target(c, s, w/2, h*.68, h*.17, w*.86);
      }},
    ],
    prints:[
      {on:'radio', size:[.155, .082], r:.004, draw:radio},
      {on:'rack', at:[0, -.095], size:[.1, .14], glow:.6, draw(c, w, h) { c.fillStyle = '#15181a'; c.fillRect(0, 0, w, h); for (let j = 0; j < 12; j++) box(c, w*(.12 + j%3*.29), h*(.08 + (j/3 | 0)*.23), w*.19, h*.13, ['#e0803a', '#3e6fae', '#3e6fae', '#e0803a', '#3f9a5c', '#e0803a', '#3e6fae', '#e0803a', '#3f9a5c', '#c5362c', '#39414a', '#3f9a5c'][j], 1.5); }},
    ],
    build(b) {
      dial(b, {on:'panel', at:[-.475, .004], r:.056, dark:true, rim:C.black, ...AIR, name:'總風 軔缸', hands:[['main', '#ff6a4a'], ['cylinder', '#f4f4ee']]});
      dial(b, {on:'panel', at:[-.33, .004], r:.056, dark:true, rim:C.black, ...AIR, name:'軔管', hands:[['pipe', '#f4f4ee']]});
      [['車門', C.green, 'closed'], ['牽引', C.white, 'power'], ['煞車', C.red, 'brake'], ['確認', C.blue, 'ack'], ['電軔', C.amber, 'electric'], ['緊急', C.red, 'emergency']].forEach(([text, color, bind], j) => {
        const u = -.027 + j%2*.054, v = .068 - (j/2 | 0)*.06;
        b.lamp({on:'plate', at:[u, v], r:.012, color, bind});
        b.label({on:'plate', at:[u, v - .0235], text, h:.0105, ...PAPER});
      });
      framed(b, {on:'top', at:[-.42, .07], size:.04, tag:PAPER, items:[['前燈', C.black, 'rotary'], ['室燈', C.black, 'rotary'], ['雨刷', C.black, 'rotary']]});
      b.key({on:'keys', at:[.055, 0], kind:'mushroom', r:.011}); b.round({on:'keys', at:[-.02, 0], seg:18, color:C.black, prof:[[.022, 0], [.022, .012], [.016, .016], [0, .016]]});
      framed(b, {on:'panel', at:[.26, .07], step:.052, size:.03, tag:PAPER, items:[['撒砂', C.white, 'toggle', 'sand'], ['遠光', C.white, 'toggle', 'high'], ['雨刷', C.white, 'toggle', 'wiper']]});
      b.label({on:'panel', at:[.312, .012], text:'EMU400', h:.015, ...PAPER, glow:.3});
      stands(b, {color:0xdacca9, deck:0x777f84, scale:{back:'#1b1d1f', ink:'#f0efe8', text:[[0, '0'], [.4, '45'], [.7, '75'], [1, '100']]}, arm:{flat:.03, arm:0x4a5054}, ped:0xddd0ae, pedCorner:.012, cap:0x9aa1a5});
    },
  };

  // ── EMU1200：全寬、兩片前窗夾一根粗米色窗柱。黑斜台、時刻表夾、米黃盒子兩個方框氣壓表 ──
  const emu1200 = {
    vmax:120, floor:1.2, eye:[-.68, 1.36, 1.05], wiper:'emu500',
    colors:{wall:0xd6cdb4, ceil:0xdcd6c4, floor:0x2b2c2b, desk:0x26292a, panel:0x1f2223, brow:0x17191a, frame:C.rubber},
    shell:{w:2.8, h:2.2, depth:2, corner:.3},
    front:{sill:1.06, tilt:7, bow:.04, panes:[
      {pts:[[-1.27, 1.11, .2], [-.12, 1.11, .04], [-.12, 1.94, .04], [-1.27, 1.94, .2]], r:.04},
      {pts:[[.12, 1.11, .04], [1.27, 1.11, .2], [1.27, 1.94, .2], [.12, 1.94, .04]], r:.04},
    ], rim:{w:.026, h:.012}},
    side:{panes:[[.2, 1.0, 1.08, 1.84, .1]], rim:{w:.028, color:C.steel, gloss:.6}},
    desk:{x:-.74, w:1.3, y:.88, top:[.22, 8], panel:[.23, 62], brow:[.02, .018]},
    blocks:[
      {on:'front', at:[0, 1.52], size:[.2, 1.0, .07], r:.03, color:0xcdbd90},
      {on:'front', at:[-.66, 1.84, .02], size:[1.04, .18, .01], r:.01, color:0x1c1e20}, {on:'front', at:[.66, 1.84, .02], size:[1.04, .18, .01], r:.01, color:0x1c1e20},
      {name:'meter', on:'front', at:[-1.31, 1.33], size:[.15, .18, .06], r:.008, color:0x77827a},
      {name:'air', on:'panel', at:[.35, .055], size:[.3, .18, .075], r:.01, color:0xd0bf86, gloss:.2},
      {name:'bell', on:'panel', at:[-.43, .055], size:[.12, .085, .02], r:.006, color:0xd6cba6},
      {name:'clip', on:'panel', at:[-.29, .004], size:[.125, .2, .008], r:.004, color:0x3f6fae},
      {at:[.66, 0, .4], face:[0, 90], size:[1.34, .5, .84], step:9, r:.03, color:0xcabd98}, {name:'radio', at:[.42, .945, .3], size:[.34, .2, .2], r:.012, color:0x1b1d1f},
    ],
    phones:[{on:'panel', at:[-.57, 0], cord:.03}],
    seats:[{at:[-.68, 1.4]}, {at:[.72, 1.4]}],
    screens:[
      {on:'panel', at:[-.09, .0], size:[.2, .15], draw:'atp', frame:C.black},
      {on:'panel', at:[-.43, -.035], size:[.1, .05], edge:.008, hz:3, draw:(c, s, w, h) => target(c, s, w/2, h*.54, h*.56, w*.9)},
    ],
    prints:[{on:'radio', size:[.22, .12], r:.005, draw:radio}, {on:'clip', at:[0, -.012], size:[.11, .165], glow:.3, draw:paper(11)}, {on:'clip', at:[0, .083], size:[.11, .022], glow:.3, draw(c, w, h) { c.fillStyle = '#3c8f5c'; c.fillRect(0, 0, w, h); mark(c, '行車時刻表', w/2, h*.54, h*.6); }}],
    lamps:[
      {on:'panel', at:[.062, .088], step:[.047, 0], r:.0095, h:.011, items:[['車門', C.green, 'closed'], ['牽引', C.yellow, 'power'], ['電軔', C.yellow, 'electric']]},
      {on:'panel', at:[.062, .036], step:[.047, 0], r:.0095, h:.011, items:[['煞車', C.red, 'brake'], ['警醒', C.blue, 'vigilance'], ['緊急', C.red, 'emergency']]},
    ],
    build(b) {
      b.gauge({on:'meter', at:[0, .012], r:.062, max:140, major:20, dark:true, unit:'', name:'km/h', every:2}); clock(b, {on:'meter', at:[0, -.02], r:.017, dark:true});
      b.round({on:'bell', at:[-.02, 0], seg:18, color:C.red, gloss:.3, prof:[[.028, 0], [.028, .006], [.022, .01], [0, .01]]});
      boxed(b, {on:'air', at:[-.073, 0], w:.138, r:.054, ...AIR, name:'總風 軔缸', hands:[['main', '#ff6a4a'], ['cylinder', '#f4f4ee']]});
      boxed(b, {on:'air', at:[.073, 0], w:.138, r:.054, ...AIR, name:'軔管', hands:[['pipe', '#f4f4ee']]});
      framed(b, {on:'top', at:[-.42, .078], items:[['前燈', C.black, 'rotary'], ['室燈', C.black, 'rotary'], ['雨刷', C.black, 'rotary'], ['降弓', C.red], ['升弓', C.white], ['復位', C.amber]]});
      stands(b, {color:0x26292a, deck:0x7f878b, ped:0x33383a, cap:0x9aa1a5});
    },
  };

  // ── TEMU1000：一整片流線前窗、兩根細柱、低矮的深藍灰台；中間螢幕配上下兩個白底氣壓表，兩翼方鍵 ──
  function tcms(c, s, w, h) {
    const shut = s.doors === 'closed', on = Math.abs(s.forces.traction) > 1, held = s.pressure.cylinder > 20, tone = [shut ? '#3fbf6a' : '#f0a13a', on ? '#7be08f' : '#2f7a49', held ? '#f0a13a' : '#2f7a49'];
    box(c, 0, 0, w, h*.13, '#d9792b', 0); mark(c, '列車監視', w*.03, h*.07, h*.085, {align:'left', color:'#1b1206'}); mark(c, s.notch.label || 'N', w*.97, h*.07, h*.09, {align:'right', color:'#1b1206', weight:700});
    ['車門', '動力', '軔機'].forEach((text, j) => {
      const y = h*(.34 + j*.19);
      mark(c, text, w*.03, y + h*.065, h*.075, {align:'left', color:'#cfe6d6'});
      for (let k = 0; k < 8; k++) box(c, w*(.2 + k*.097), y, w*.084, h*.13, tone[j], 1.5);
    });
    for (let k = 0; k < 8; k++) mark(c, k + 1, w*(.242 + k*.097), h*.245, h*.08, {color:'#cfe6d6'});
    mark(c, `軔缸 ${Math.round(s.pressure.cylinder)} kPa`, w*.03, h*.94, h*.075, {align:'left', color:'#8fd6a8'}); mark(c, `總風 ${Math.round(s.pressure.main)}`, w*.97, h*.94, h*.075, {align:'right', color:'#8fd6a8'});
  }
  const temu1000 = {
    vmax:130, floor:1.25, eye:[0, 1.36, 1.5], wiper:'temu2000',
    colors:{wall:0x8e979b, front:0x59656b, ceil:0xa7aeb1, floor:0x24282b, desk:0x36434a, panel:0x2c373d, brow:0x1c2529, kick:0x29343a, frame:0x12181b},
    shell:{w:2.84, h:2.05, depth:2.3, waist:.95, lean:7, corner:.3},
    front:{sill:.92, tilt:34, bow:.16, panes:[{pts:[[-1.2, .96, .1], [1.2, .96, .1], [1.0, 1.68, .16], [-1.0, 1.68, .16]], r:.1}], rim:{w:.03, h:.012}},
    side:{panes:[[.95, 1.6, 1.06, 1.6, .1]]},
    desk:{w:.6, y:.865, top:[.22, 4], panel:[.21, 64], brow:[.05, .028], wings:{L:[22, .5], R:[22, .5]}, bend:.08},
    blocks:[
      {name:'bell', on:'panel', at:[-.312, .05], size:[.085, .065, .006], r:.004, color:0xb79a55, gloss:.4},
      {name:'padL', on:'panelL', at:[.135, -.022], size:[.19, .125, .006], r:.008, color:0x222b30},
      {name:'padR', on:'panelR', at:[-.135, .02], size:[.19, .125, .006], r:.008, color:0x222b30},
    ],
    seats:[{at:[0, 1.85], color:0x7d2a26}],
    screens:[
      {on:'panel', at:[-.137, -.012], size:[.19, .142], draw:'atp', edge:.009},
      {on:'panel', at:[.172, -.004], size:[.185, .142], draw:tcms, back:'#101a14'},
      {on:'panelL', at:[.135, .07], size:[.16, .036], edge:.006, hz:3, draw:(c, s, w, h) => target(c, s, w/2, h*.54, h*.7, w*.94)},
    ],
    lamps:[
      {on:'panel', at:[-.222, .083], step:[.026, 0], r:.0075, items:[[null, C.red, 'emergency'], [null, C.yellow, 'cut'], [null, C.blue, 'hold'], [null, C.yellow, 'brake']]},
      {on:'panel', at:[-.1, .083], step:[.026, 0], r:.0075, items:[[null, C.amber, 'warn'], [null, C.red, 'service'], [null, C.green, 'closed']]},
    ],
    build(b) {
      // 立柱照視線擺，從座位看過去是直的
      for (const k of [-1, 1]) {
        b.pipe({on:'front', pts:[[k*.8, .93, .03], [k*.487, 1.7, .03]], r:.022, color:0x1f282c, gloss:.35});
        b.pipe({on:'front', pts:[[k*.775, .94, .045], [k*.472, 1.7, .045]], r:.005, color:C.light, gloss:.8});
      }
      speedbox(b, {on:'panel', at:[-.312, -.035], w:.085, h:.078, color:0x223a63});
      b.round({on:'bell', at:[-.005, 0], seg:16, color:C.red, gloss:.3, prof:[[.02, 0], [.02, .008], [.014, .011], [0, .011]]});
      [C.green, C.red, C.coal, C.yellow].forEach((color, j) => b.key({on:'panel', at:[-.252, .05 - j*.036], color, r:.0085}));
      for (const [v, o] of [[.045, {name:'總風', hands:[['main', '#b3261e'], ['pipe', '#15181a']]}], [-.05, {name:'軔缸', hands:[['cylinder', '#15181a']]}]]) dial(b, {on:'panel', at:[.022, v], r:.04, rim:C.coal, unit:'bar', max:12, major:4, minor:4, ...o});
      for (const k of ['padL', 'padR']) for (let j = 0; j < 8; j++) b.block({on:k, at:[-.066 + j%4*.044, .026 - (j/4 | 0)*.05], size:[.036, .038, .009], r:.005, color:j ? 0x82908f : 0xd9832c, gloss:.25});
      b.lever({type:'speedset', on:'top', at:[.288, .04], len:.14, wide:.08, deg:[-22, 8], marks:[[0, '切'], [40/130, '40'], [80/130, '80'], [1, '130']]});
      b.lever({type:'brake', on:'topR', at:[-.215, .03], len:.145, grip:'ball', color:C.black});
      b.lever({type:'reverser', on:'top', at:[.1, -.01]});
      b.key({on:'top', at:[-.22, .02], kind:'mushroom', r:.012}); b.key({on:'top', at:[-.1, .02], step:[.05, 0], kind:'rotary', items:[['前燈', C.coal], ['雨刷', C.coal]]});
    },
  };

  window.DriveCab.add({emu100, emu200, emu300, emu400, emu1200, temu1000});
})();
