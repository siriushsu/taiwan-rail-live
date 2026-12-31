// 糖鐵的柴油機車：溪湖與橋頭的日立（機房顏色照路線換）、蒜頭與烏樹林的德馬 B 型。蒸汽 346 在 steam.js。
// 窗、引擎罩與駕駛室的大小跟車外的模型同一組尺寸（outside/shed-sugar.mjs）。車內沒有可靠的照片，
// 台面照同年代窄軌小型柴油機車的樣子擺，是示意，不是量過的實車。
(() => {
  'use strict';
  const {C, clamp, mark, turned} = window.DriveCabParts;
  const CREAM = 0xb9b5a6, BLACK = 0x17191b, INK = '#15181a', CRIMSON = '#b3261e', both = f => { f(-1); f(1); };
  const rpm = s => 600 + 1200*(s.engine?.rpm ?? s.input.power);
  const upright = (b, x, y, z, prof, o) => b.round({at:[x, y, z], face:[0, 90], seg:16, prof, color:BLACK, gloss:.3, ...o});
  // 平放在車架上的箱子：top 是頂面高度
  const deck = (b, [x0, x1], [z0, z1], top, o) => b.block({at:[(x0 + x1)/2, -.1, (z0 + z1)/2], face:[0, 90], size:[x1 - x0, z1 - z0, top + .1], r:.05, bevel:.03, step:.5, gloss:.12, ...o});
  const LIGHTS = [['充電', C.red, s => s.engine?.on === false], ['機油', C.amber, () => false], ['軔機', C.amber, 'brake'], ['限速', C.amber, 'warn'], ['氣壓', C.red, 'air']];
  const own = (name, unit, max, hands, o) => ({name, unit, max, major:max/5, minor:4, hands, rim:C.black, ...o});

  // 儀表箱、台座、把手：兩款共用，x 是司機的位置
  function works(b, {x, sill, paint, wall}) {
    // 前窗下是引擎室的隔板，中間一扇檢修門
    b.block({name:'hatch', at:[0, sill*.44, .0], size:[.62, sill*.72, .02], r:.02, bevel:.004, color:wall});
    for (let k = 0; k < 9; k++) b.block({on:'hatch', at:[0, .1 - k*.034], size:[.44, .016, .014], r:0, bevel:.004, step:9, color:wall});
    both(k => b.round({on:'hatch', at:[k*.26, -.02], seg:10, color:C.steel, gloss:.8, prof:[[.018, 0], [.016, .012], [0, .014]]}));
    // 儀表箱貼著窗台：速度、轉速、總風與軔管、軔缸
    b.block({name:'dash', at:[x + .04, sill - .165, .02], size:[.66, .27, .1], r:.012, bevel:.005, color:paint});
    const look = {speed:{rim:C.black, major:10, minor:5}, rpm:own('引擎轉速', '×100', 20, [[s => rpm(s)/100, INK]], {major:5, minor:5}), duplex:own('總風・軔管', 'kg/cm²', 10, [['main', CRIMSON], ['pipe', INK]]), cylinder:own('軔缸', 'kg/cm²', 10, [['cylinder', INK]])};
    for (const [kind, u, v, r] of [['speed', -.215, .012, .084], ['rpm', -.035, .026, .058], ['duplex', .11, .026, .058], ['cylinder', .25, .026, .058]]) {
      const {name, ...o} = look[kind]; b.gauge({...o, on:'dash', at:[u, v], r});
      if (name) b.label({on:'dash', at:[u, v - r - .021], text:name, h:.0125, color:INK, back:'#d9d6c6'});
    }
    b.lamp({on:'dash', at:[-.066, -.1], step:[.082, 0], r:.0085, h:.0105, below:.022, items:LIGHTS});
    // 台座與手把。左手自閥、單閥，右手油門與逆轉機
    b.block({name:'bench', at:[x - .02, .06, .33], face:[0, 90], size:[.66, .3, .66], r:.02, bevel:.008, color:paint});
    for (const [bind, u, deg, len, h] of [['auto', x - .24, null, .15, .2], ['independent', x - .075, null, .11, .15]]) {
      upright(b, u, .72, .33, [[.05, 0], [.05, .012], [.03, .026], [.03, h - .03], [.042, h - .02], [.042, h], [0, h]], {color:C.brass, gloss:.7});
      b.lever({type:bind, at:[u, .72 + h, .33], face:[0, 90], len, color:C.black, marks:[]});
    }
    b.block({name:'master', at:[x + .15, .72, .33], face:[0, 90], size:[.2, .22, .07], r:.012, bevel:.006, color:C.iron, gloss:.3});
    b.lever({type:'throttle', on:'master', at:[-.035, 0], kind:'tilt', grip:'ball', deg:[-32, 32], len:.16, plate:[.066, .19], color:C.red, marks:[[0, '怠'], [.5, '半'], [1, '全']]});
    b.lever({type:'reverser', on:'master', at:[.06, 0], kind:'tilt', grip:'ball', deg:[0, -26], len:.09, plate:[.05, .16]});
    b.pipe({pts:[[x - .24, .7, .2], [x - .24, .5, .16], [x - .24, .1, .16]], r:.014, seg:6, color:C.brass, gloss:.6}); b.pipe({pts:[[x - .3, .6, .06], [x - .3, .02, .06]], r:.012, seg:6, color:C.steel});
  }
  // 右側：手軔機的立柱與手輪、滅火器、開關箱
  function side(b, {x, sill, paint}) {
    upright(b, x, 0, .44, [[.075, 0], [.075, .025], [.03, .05], [.03, .84], [.045, .86], [0, .86]], {color:C.iron});
    b.put(turned([[.15, -.012], [.162, 0], [.15, .012], [.138, 0], [.15, -.012]], 28), b.place({at:[x, .88, .44], face:[0, 78]}), 0x8f2a20, {gloss:.45});
    for (const a of [0, 60, 120]) b.block({at:[x, .88, .44], face:[0, 78], turn:a, size:[.29, .02, .014], r:.004, step:9, color:0x8f2a20, gloss:.4});
    upright(b, x + .2, .04, .2, [[.062, 0], [.062, .34], [.045, .39], [.018, .4], [.018, .44], [0, .44]], {color:0xb2271d, gloss:.6});
    b.block({name:'box', at:[x + .02, sill - .17, .02], size:[.34, .2, .09], r:.008, bevel:.004, color:paint});
    [['前燈', 'lights'], ['室燈', 'cabin'], ['雨刷', 'wiper']].forEach(([text, bind], k) => { b.key({on:'box', kind:'rotary', r:.016, at:[-.1 + k*.1, .018], color:C.black, bind}); b.label({on:'box', at:[-.1 + k*.1, -.045], text, h:.0135, color:INK, back:'#d9d6c6'}); });
    b.pipe({on:'box', pts:[[.14, .1, .03], [.14, .3, .03]], r:.01, seg:6, color:C.grey});
  }
  function ceiling(b, h) {
    b.round({on:'ceil', at:[0, .86], seg:18, color:0xe9e6d8, prof:[[.085, 0], [.085, .02], [.06, .045], [0, .052]]});
    b.block({on:'ceil', at:[0, .3], size:[1.1, .035, .03], r:.004, step:9, color:0xb7b4a4}); b.block({on:'ceil', at:[0, 1.35], size:[1.1, .035, .03], r:.004, step:9, color:0xb7b4a4});
  }

  // ── 日立（溪湖、橋頭）：前面紅色或橘色機房，正中一支進氣筒，兩片前窗 ──
  const tschitachi = {
    sketch:true, vmax:40, floor:1, eye:[-.47, 1.32, .62], look:{down:9, turn:4, wide:1},
    colors:{wall:0xaab49c, ceil:0xc9c6b4, floor:0x35312c, rear:0x99a48c, frame:BLACK},
    shell:{w:1.76, h:1.76, depth:1.85, corner:.3},
    front:{sill:1.02, panes:[[-.83, -.27, 1.04, 1.48, .05], [.27, .83, 1.04, 1.48, .05]], rim:{w:.026, h:.012}},
    side:{panes:[[.3, 1, .83, 1.41, .04], [1.25, 1.69, .83, 1.41, .04]], rim:{w:.026}},
    seats:[{at:[-.47, 1.42], y:.52, color:0x2c3a34}],
    build(b) {
      const ciaotou = /[?&]line=tsc-qiaotou/.test(globalThis.location?.search), RED = ciaotou ? 0xa9620f : 0x7a2a1d, LID = ciaotou ? 0x86500f : 0x4d231b, PIPE = ciaotou ? 0xb0680f : 0x8f3118;
      deck(b, [-.7, .7], [-2.47, -.04], 1.03, {color:RED}); deck(b, [-.86, .86], [-3.07, -2.47], 1.04, {color:RED}); deck(b, [-.54, .54], [-2.36, -.16], 1.085, {color:LID, bevel:.012, r:.02});
      upright(b, 0, 1.0, -.27, [[.2, 0], [.2, 1.02], [.21, 1.03], [.21, 1.06], [0, 1.06]], {color:PIPE, seg:26, gloss:.2}); upright(b, 0, 1.28, -.27, [[.2, 0], [.212, .005], [.212, .03], [.2, .035]], {color:PIPE, seg:26});
      upright(b, 0, 1.08, -.95, [[.1, 0], [.1, .06], [.17, .065], [.17, .14], [0, .15]], {color:0x7d5228}); b.round({at:[0, 1.28, -2.74], face:[0, 0], seg:20, color:C.steel, gloss:.5, prof:[[.12, -.12], [.12, 0], [.08, .05], [0, .07]]});
      both(k => { b.pipe({pts:[[k*.6, 1.02, -2.3], [k*.6, 1.15, -2.3], [k*.6, 1.15, -.36], [k*.6, 1.02, -.36]], r:.016, seg:6, bend:.05, color:CREAM, gloss:.3}); b.pipe({pts:[[k*.93, .1, -3.12], [k*.93, 1.0, -3.12], [k*.84, 1.06, -3.0]], r:.017, seg:6, bend:.05, color:CREAM, gloss:.3}); });
      works(b, {x:-.47, sill:1.02, paint:0x8a9a86, wall:0x9aa58d}); side(b, {x:.47, sill:1.02, paint:0x8a9a86}); ceiling(b);
      b.cord({at:[-.2, 1.4, .34], long:.32});
    },
  };

  // ── 德馬 B 型（蒜頭、烏樹林）：橘黃機房，右前方一支黑色排氣管，屋頂兩側切斜 ──
  const tscdiema = {
    sketch:true, vmax:40, floor:1, eye:[-.4, 1.27, .6], look:{down:9, turn:4, wide:1},
    colors:{wall:0xb8b7a2, ceil:0xcfcbb6, floor:0x35312c, rear:0xa7a690, frame:BLACK},
    shell:{w:1.6, h:1.7, depth:1.75, corner:.3},
    front:{sill:1, panes:[[-.69, -.15, 1.03, 1.42, .04], [.15, .69, 1.03, 1.42, .04]], rim:{w:.026, h:.012}},
    side:{panes:[[.18, .74, .8, 1.32, .04], [1.09, 1.51, .8, 1.32, .04]], rim:{w:.026}},
    seats:[{at:[-.4, 1.36], y:.5, color:0x3a332c}],
    build(b) {
      const YELLOW = 0xa8700f;
      deck(b, [-.7, .7], [-3.13, -.04], 1.0, {color:YELLOW}); deck(b, [-.62, .62], [-2.6, -.55], 1.035, {color:YELLOW, bevel:.012, r:.02});
      upright(b, .32, 1.0, -.2, [[.055, 0], [.055, .5], [.075, .505], [.075, .54], [0, .55]], {color:BLACK});
      both(k => { b.round({at:[k*.13, 1.14, -2.88], face:[0, 0], seg:18, color:C.steel, gloss:.5, prof:[[.105, -.1], [.105, 0], [.07, .045], [0, .06]]}); b.pipe({pts:[[k*.64, .98, -3.0], [k*.64, 1.1, -3.0], [k*.64, 1.1, -.3], [k*.64, .98, -.3]], r:.014, seg:6, bend:.05, color:BLACK, gloss:.3}); });
      b.round({at:[-.34, 1.15, -.42], face:[180, 0], seg:14, color:0x8e2419, gloss:.4, prof:[[0, 0], [.025, .01], [.025, .3], [.055, .4], [.045, .395], [.02, .3]]});
      works(b, {x:-.4, sill:1, paint:0x9a9a80, wall:0xa9a88f}); side(b, {x:.42, sill:1, paint:0x9a9a80}); ceiling(b);
      b.cord({at:[-.16, 1.36, .32], long:.3});
    },
  };

  window.DriveCab.add({tschitachi, tscdiema});
})();
