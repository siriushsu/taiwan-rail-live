// 糖鐵的柴油機車：溪湖與橋頭的日立（機房顏色照路線換）、蒜頭與烏樹林的德馬 B 型（烏樹林是駕駛室那一端朝前），
// 以及新營線的單節客車勝利號。蒸汽 346 在 steam.js。
// 窗、引擎罩與駕駛室的大小跟車外的模型同一組尺寸（outside/shed-sugar.mjs）。車內沒有可靠的照片，
// 台面照同年代窄軌小型柴油機車的樣子擺，是示意，不是量過的實車。勝利號照駕駛台的實車照片擺，把手的作用照遊戲的操作對應。
(() => {
  'use strict';
  const {C, clamp, mark, turned} = window.DriveCabParts;
  const LINE = /[?&]line=tsc-(\w+)/.exec(globalThis.location?.search)?.[1];
  const CREAM = 0xb9b5a6, BLACK = 0x17191b, INK = '#15181a', CRIMSON = '#b3261e', both = f => { f(-1); f(1); };
  const rpm = s => 600 + 1200*(s.engine?.rpm ?? s.input.power);
  const upright = (b, x, y, z, prof, o) => b.round({at:[x, y, z], face:[0, 90], seg:16, prof, color:BLACK, gloss:.3, ...o});
  // 平放在車架上的箱子：top 是頂面高度
  const deck = (b, [x0, x1], [z0, z1], top, o) => b.block({at:[(x0 + x1)/2, -.1, (z0 + z1)/2], face:[0, 90], size:[x1 - x0, z1 - z0, top + .1], r:.05, bevel:.03, step:.5, gloss:.12, ...o});
  const LIGHTS = [['充電', C.red, s => s.engine?.on === false], ['機油', C.amber, () => false], ['軔機', C.amber, 'brake'], ['限速', C.amber, 'warn'], ['氣壓', C.red, 'air']];
  const own = (name, unit, max, hands, o) => ({name, unit, max, major:max/5, minor:4, hands, rim:C.black, ...o});

  // 儀表箱、台座、把手：兩款機車共用，x 是司機的位置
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
      const ciaotou = LINE === 'qiaotou', RED = ciaotou ? 0xa9620f : 0x7a2a1d, LID = ciaotou ? 0x86500f : 0x4d231b, PIPE = ciaotou ? 0xb0680f : 0x8f3118;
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

  // 烏樹林把駕駛室那一端朝前開：前面沒有機房，兩片大窗直接看軌道，側窗的前後也對調
  if (LINE === 'wushulin') Object.assign(tscdiema, {
    colors:{...tscdiema.colors, frame:C.rubber}, look:{down:8, turn:4, wide:1},
    front:{sill:.92, panes:[[-.7, -.12, .95, 1.49, .07], [.12, .7, .95, 1.49, .07]], rim:{w:.026, h:.012}},
    shell:{...tscdiema.shell, corner:.26}, side:{panes:[[.29, .71, .9, 1.42, .04], [1.06, 1.62, .9, 1.42, .04]], rim:{w:.026}},
    build(b) { works(b, {x:-.4, sill:.92, paint:0x9a9a80, wall:0xa9a88f}); side(b, {x:.42, sill:.92, paint:0x9a9a80}); ceiling(b); b.cord({at:[-.16, 1.4, .32], long:.3}); },
  });

  // ── 勝利號（新營）：駕駛台就在客室最前面的左邊，一片湖水綠，沒有隔間 ──
  const TEAL = 0x1f9c89, DEEP = 0x187f70, DASH = 0x6d7478, x = -.53;
  const tscvictory = {
    sketch:true, vmax:40, floor:.95, eye:[x, 1.16, .68], look:{down:8, turn:-5, wide:1.02},
    colors:{wall:TEAL, ceil:0x9fd3c8, floor:0x5a4838, rear:TEAL, frame:DEEP},
    shell:{w:2.04, h:1.93, depth:8.4, corner:.3},
    front:{sill:.62, panes:[[-.2, .2, .67, 1.51, .01], [-.78, -.28, .84, 1.36, .13], [-.76, -.30, .69, .79, .045], [.315, .775, .73, 1.35, .01]], rim:{w:.03, h:.014}},
    // 側窗開著，沒有玻璃
    side:{open:true, panes:[[.275, .775], [.855, 1.355], [1.575, 1.915, .67, 1.43], ...Array.from({length:8}, (_, k) => [2.175 + k*.6, 2.675 + k*.6]), [7.655, 8.155]].map(([a, c, lo = .73, hi = 1.35]) => [a, c, lo, hi, .01]), rim:{w:.04, h:.02, color:DEEP}},
    seats:[{at:[x, 1.34], y:.47, color:0x1f2325}],
    build(b) {
      const plank = (at, size, color = TEAL, o) => b.block({at, size, r:.006, bevel:.003, color, gloss:.3, ...o});
      // 前牆：貫通門的門框與格子窗、司機窗的黑膠條
      both(k => plank([k*.255, .98, .012], [.05, 1.5, .03], DEEP)); plank([0, 1.09, .004], [.02, .84, .02], 0xe6e3d6); for (const y of [.88, 1.09, 1.3]) plank([0, y, .004], [.4, .016, .02], 0xe6e3d6);
      const ring = (w, h, r) => { const p = [], q = [[w/2 - r, h/2 - r, 0], [r - w/2, h/2 - r, 90], [r - w/2, r - h/2, 180], [w/2 - r, r - h/2, 270]]; for (const [u, v, a] of q) for (let k = 0; k <= 4; k++) { const t = (a + k*22.5)*Math.PI/180; p.push([u + r*Math.cos(t), v + r*Math.sin(t)]); } return [...p, p[0]]; };
      for (const [u, y, w, h, r] of [[x, 1.1, .5, .52, .13], [x, .74, .46, .1, .045]]) b.pipe({pts:ring(w, h, r).map(([p, q]) => [u + p, y + q, .012]), r:.014, seg:6, bend:0, color:C.rubber, gloss:.25});
      // 斜的灰色台面：一大一小兩個圓表、一排按鈕、中間兩支拉桿
      b.block({name:'dash', at:[x + .02, .6, .23], face:[0, 66], size:[.62, .4, .05], r:.012, bevel:.005, color:DASH, gloss:.25});
      plank([x + .02, .27, .22], [.56, .56, .3], DEEP); for (let k = 0; k < 6; k++) plank([x - .2 + k*.088, .27, .374], [.006, .54, .006], 0x125f54);
      b.gauge({kind:'speed', on:'dash', at:[-.215, .065], r:.078, rim:C.black, major:10, minor:5});
      b.gauge({...own('引擎轉速', '×100', 20, [[s => rpm(s)/100, INK]], {major:5, minor:5}), on:'dash', at:[-.09, .13], r:.046}); b.label({on:'dash', at:[-.09, .068], text:'引擎轉速', h:.012, color:INK, back:'#d9d6c6'});
      b.lamp({on:'dash', at:[-.245, -.105], step:[.05, 0], r:.0085, h:.0095, below:.021, items:LIGHTS.slice(0, 3)});
      b.block({name:'slot', on:'dash', at:[.055, -.03], size:[.19, .25, .012], r:.012, bevel:.004, color:TEAL, gloss:.3});
      b.lever({type:'throttle', on:'slot', at:[-.045, 0], kind:'tilt', grip:'ball', deg:[-32, 32], len:.17, plate:[.07, .2], color:TEAL, marks:[[0, '怠'], [.5, '半'], [1, '全']]});
      b.lever({type:'reverser', on:'slot', at:[.05, 0], kind:'tilt', grip:'ball', deg:[0, -26], len:.12, plate:[.05, .16], color:TEAL});
      [['前燈', 'lights', C.red], ['室燈', 'cabin', C.amber], ['雨刷', 'wiper', C.blue]].forEach(([text, bind, color], k) => b.key({on:'dash', kind:'rotary', r:.012, at:[.02 + k*.062, .142], color, bind, text, h:.0105}));
      // 立著的自閥與單閥，在台面右前方
      for (const [bind, u, z, h, len] of [['auto', x + .30, .42, .24, .14], ['independent', x + .43, .33, .2, .11]]) {
        upright(b, u, .5, z, [[.034, 0], [.05, .045], [.03, .085], [.046, .13], [.03, .17], [.05, h - .03], [.05, h - .008], [.02, h], [0, h]], {color:TEAL, gloss:.4});
        b.lever({type:bind, at:[u, .5 + h, z], face:[0, 90], len, color:C.brass, marks:[]}); b.pipe({pts:[[u, .5, z], [u, .02, z]], r:.016, seg:6, color:TEAL, gloss:.4});
      }
      // 側牆的手軔機：蛋形飾板、曲柄與木頭搖把
      const wall = -1.0;
      b.put(turned([[.15, 0], [.15, .02], [.14, .035], [0, .04]], 28), b.place({at:[wall, .86, .42], face:[90, 0]}), TEAL, {gloss:.35}); b.block({at:[wall + .02, .4, .42], face:[90, 0], size:[.15, .78, .03], r:.02, bevel:.006, color:TEAL, gloss:.3});
      b.round({at:[wall + .04, .88, .42], face:[90, 0], seg:14, color:DEEP, prof:[[.045, 0], [.045, .02], [.026, .026], [0, .028]]}); b.block({at:[wall + .072, .79, .42], face:[90, 0], size:[.035, .22, .014], r:.014, bevel:.003, color:TEAL, gloss:.35}); b.round({at:[wall + .08, .70, .42], face:[90, 0], seg:12, color:0x3d2b1e, gloss:.35, prof:[[.013, 0], [.021, .03], [.019, .06], [.012, .085], [0, .088]]});
      // 窗柱上一直排小圓表
      b.block({name:'post', at:[-.905, 1.08, .1], face:[42, 0], size:[.12, .72, .05], r:.01, bevel:.005, color:TEAL, gloss:.3});
      b.gauge({...own('總風・軔管', 'kg/cm²', 10, [['main', CRIMSON], ['pipe', INK]]), on:'post', at:[0, .2], r:.046}); b.gauge({...own('軔缸', 'kg/cm²', 10, [['cylinder', INK]]), on:'post', at:[0, .05], r:.046});
      for (const [v, text] of [[.138, '總風・軔管'], [-.012, '軔缸']]) b.label({on:'post', at:[0, v], text, h:.0115, color:INK, back:'#d9d6c6'});
      for (const v of [-.08, -.17]) b.round({on:'post', at:[0, v], seg:18, color:C.black, gloss:.5, prof:[[.034, 0], [.034, .012], [.028, .014], [0, .013]]});
      // 右前方的短椅、司機背後的半高隔板、客室兩側的長椅與行李架
      plank([.79, .4, .7], [.42, .036, .9]); plank([.6, .2, .7], [.022, .38, .9], DEEP);
      plank([-.66, .48, 1.245], [.72, .96, .03]); plank([-.30, .48, 1.02], [.03, .96, .46]); plank([-.66, .975, 1.245], [.75, .03, .05], DEEP);
      both(k => { plank([k*.82, .402, 4.515], [.42, .036, 4.58]); plank([k*.64, .19, 4.515], [.022, .38, 4.58], DEEP); for (const u of [.72, 1.0]) plank([k*u, 1.45, 4.515], [.018, .022, 4.58], DEEP); for (const z of [2.23, 6.8]) b.pipe({pts:[[k*.64, .42, z], [k*.64, .72, z], [k*.99, .72, z]], r:.016, seg:7, bend:.09, color:TEAL, gloss:.4}); });
      for (let k = 0; k < 24; k++) both(j => plank([j*.86, 1.45, 2.3 + k*.193], [.27, .008, .01], DEEP));
      for (let k = 1; k < 14; k++) plank([-1.02 + k*.1457, .002, 4.2], [.006, .004, 8.3], 0x33281f);
      plank([-.52, 1.09, 8.39], [.46, .62, .006], 0xcfdcdc); plank([0, 1.09, 8.39], [.4, .84, .006], 0xcfdcdc); plank([.53, 1.1, 8.39], [.46, .46, .006], 0xcfdcdc);
      b.cord({at:[x + .2, 1.5, .3], long:.3});
    },
  };

  window.DriveCab.add({tschitachi, tscdiema, tscvictory});
})();
