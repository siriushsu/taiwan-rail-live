// EMU500、高鐵 700T、CK124 的駕駛室，以及借用同型車駕駛室的車款對照。
// 外形、顏色與配置照公開照片的版型擺，尺寸與刻度都是遊戲設定，不是量過的實車數據。
(() => {
  'use strict';
  const {C, mark, box} = window.DriveCabParts;

  // 沖孔的圓形通風板
  function vent(c, w) {
    c.fillStyle = '#c9c1ad'; c.fillRect(0, 0, w, w); c.fillStyle = '#2c2a26';
    for (let y = 10; y < w; y += 14) for (let x = 10; x < w; x += 14) if (Math.hypot(x - w/2, y - w/2) < w*.43) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
  }

  // 左半室：中間是貫通門的通道，司機右邊就是隔牆
  const emu500 = {
    vmax:120, floor:1.2, eye:[-.8, 1.36, 1.0], wiper:'emu500',
    colors:{wall:0xe3dac6, ceil:0xe6e2d6, floor:0x2b2d2f, desk:0x43494d, panel:0x2e3235, brow:C.rubber, frame:0x4f7a66},
    shell:{w:2.7, h:2.16, depth:1.8, corner:.24, right:-.2},
    front:{sill:1.1, tilt:3, panes:[[-1.26, -.34, 1.12, 2, .06]], rim:{w:.02, h:.008}},
    side:{L:{panes:[[.14, .92, 1.1, 1.9, .06]], rim:{w:.022, color:C.rubber}}},
    desk:{x:-.775, w:1.14},
    blocks:[
      {on:'front', at:[-.8, 2.06], size:[.96, .07, .07], r:.02, color:0x8d8a80},
      {on:'panel', at:[.49, .083], size:[.1, .025, .002], r:.002, color:0xd9d4c4},
      {name:'pad', on:'top', at:[-.44, .02], size:[.17, .13, .012], color:C.black},
    ],
    rails:[{on:'front', pts:[[-1.3, 1.2, .06], [-1.3, 1.8, .06]]}, {on:'front', pts:[[-.27, 1.2, .06], [-.27, 1.8, .06]]}],
    phones:[{on:'right', at:[.24, 1.36]}],
    seats:[{at:[-.8, 1.3]}],
    prints:[
      {on:'right', at:[.62, 1.5], size:[.26, .26], r:.13, draw:vent},
      {on:'pad', size:[.15, .11], glow:.7, draw(c, w, h) { for (let j = 0; j < 12; j++) { const x = (j%4 + .5)*w/4, y = ((j/4 | 0) + .5)*h/3; box(c, x - 15, y - 14, 30, 28, '#c9ccc6', 3); mark(c, '123F456E789C'[j], x, y, 15, {color:'#1b1d1f'}); } }},
    ],
    labels:[{on:'panel', at:[.49, .083], lift:.0028, text:'EMU500', h:.014, color:'#1a1c1e', glow:.2}],
    screws:[{on:'panel', at:[[-.555, .095], [.555, .095], [-.555, -.095], [.555, -.095], [-.13, .085], [.06, .085], [-.13, -.085], [.06, -.085]]}],
    gauges:[
      {on:'panel', at:[-.245, 0], r:.062, unit:'kg/cm²', max:10, major:2, minor:4, name:'總風 軔缸', hands:[['main', '#b3261e'], ['cylinder', '#15181a']]},
      {on:'panel', at:[-.035, 0], r:.09, major:20, minor:4, zones:[[110, 120, '#c0392b']]},
      {on:'panel', at:[.155, -.022], r:.052, unit:'kg/cm²', max:10, major:2, minor:4, name:'軔管', hands:[['pipe', '#15181a']]},
    ],
    screens:[{on:'panel', at:[-.445, 0], size:[.17, .15], draw:'atp', d:.01}],
    lamps:[
      {on:'panel', at:[.115, .076], step:[.04, 0], r:.0095, items:[['車門', C.green, 'closed'], ['電軔', C.amber, 'electric'], ['軔機', C.red, 'brake']]},
      {on:'panel', at:[.275, .046], step:[.068, 0], r:.021, h:.012, below:-.036, items:[['警示', C.red, 'warn'], ['確認', C.blue, 'ack'], ['復歸', C.amber, 'service']]},   // 字放上面，才不會被把手擋住
    ],
    keys:[{on:'top', at:[-.29, .03], step:[.05, 0], kind:'toggle', items:[['前燈', 0, 'lights'], ['遠光', 0, 'high'], ['雨刷', 0, 'wiper'], ['室燈', 0, 'cabin'], ['撒砂', 0, 'sand']]}],
    levers:[
      {type:'speedset', on:'top', at:[.26, .02], grip:'block', wide:.1},
      {type:'brake', on:'top', at:[.41, .02], grip:'block', wide:.1},
      {type:'reverser', on:'top', at:[.09, .02]},
    ],
  };

  const t700 = {
    vmax:300, floor:1.25, eye:[0, 1.36, 1.62], wiper:'thsr-700t', look:{down:8, wide:1.02},
    colors:{wall:0xa9b0b4, front:0x8d959a, ceil:0xc3c8ca, floor:0x25282b, desk:0x6a737a, panel:0x3a4147, brow:0x15171a, frame:0x121416},
    shell:{w:2.9, h:2, depth:2.4, waist:.9, lean:9, corner:.34},
    front:{sill:.95, tilt:42, bow:.24, panes:[[-1.12, 1.12, .97, 1.64, .17]]},
    side:{panes:[[1.1, 1.75, 1.08, 1.6, .09]]},
    desk:{w:.56, wings:{L:[32, .62], R:[32, .62]}, bend:.14, panel:[.22, 64], top:[.23, 4]},
    gauges:[{on:'panelL', at:[.2, 0], r:.078, dark:true, rim:C.dark, unit:'kPa', max:1000, major:200, minor:4, name:'氣壓', hands:[['main', '#ff6a4a'], ['cylinder', '#f4f4ee']]}],
    screens:[
      {on:'panel', at:[0, .002], size:[.27, .18], draw:'speed', max:300, major:50, hz:10},
      {on:'panelR', at:[-.165, 0], size:[.23, .165], draw:'stops', hz:3},
      {on:'panelL', at:[-.05, 0], size:[.22, .16], draw:'train', cars:12, hz:4},
    ],
    lamps:[
      {on:'panel', at:[-.2, .076], step:[0, -.037], r:.009, below:0, items:[[null, C.green, 'closed'], [null, C.green, 'power'], [null, C.amber, 'brake'], [null, C.amber, 'cut'], [null, C.red, 'emergency']]},
      {on:'panel', at:[.2, .076], step:[0, -.037], r:.009, below:0, items:[[null, C.white, 'on'], [null, C.blue, 'hold'], [null, C.amber, 'warn'], [null, C.amber, 'vigilance'], [null, C.red, 'service']]},
    ],
    labels:[
      ...['關門', '牽引', '煞車', '切電', '緊急'].map((text, j) => ({on:'panel', at:[-.243, .076 - j*.037], text, h:.011})),
      ...['電源', '定速', '限速', '警醒', '常用'].map((text, j) => ({on:'panel', at:[.243, .076 - j*.037], text, h:.011})),
    ],
    blocks:[
      {name:'keys', on:'top', at:[0, -.02], size:[.32, .13, .006], r:.012, color:0x2b3035},
      {at:[-1.2, 0, 1.05], face:[0, 90], size:[.5, 1.3, .88], step:9, r:.05, color:0x5d666c}, {at:[1.2, 0, 1.05], face:[0, 90], size:[.5, 1.3, .88], step:9, r:.05, color:0x5d666c},
    ],
    keys:[
      {on:'keys', at:[-.12, .028], step:[.048, 0], kind:'square', h:.009, r:.0095, items:[['通話', 0xd9d6cc], ['定速', 0x3b8f5a], ['確認', 0xd2a21a], ['汽笛', 0xd9d6cc], ['乘務', 0xd9d6cc], ['復歸', 0xd9d6cc]]},
      {on:'keys', at:[-.12, -.034], step:[.048, 0], kind:'toggle', items:[[null], [null], [null], [null], [null], [null]]},
      {on:'topL', at:[-.1, 0], kind:'mushroom', r:.014, text:'緊急停車', h:.01, below:.04}, {on:'topR', at:[.1, 0], kind:'key', r:.012, text:'鑰匙', h:.01},
    ],
    seats:[{at:[0, 1.95]}],
    screws:[{on:'panel', at:[[-.28, .098], [.28, .098], [-.28, -.098], [.28, -.098]]}, {on:'panelL', at:[[.29, .09], [.11, .09], [.29, -.09], [.11, -.09]]}],
    levers:[
      {type:'brake', on:'top', at:[-.3, .02], color:C.black, marks:[[0, '緩解'], [1, 'B7'], [1.2, '緊急']]},
      {type:'power', on:'top', at:[.3, .02], marks:[[0, 'OFF'], [.5, 'P7'], [1, 'P13']]},
      {type:'reverser', on:'topR', at:[-.12, 0]},
    ],
    phones:[{at:[1.18, .98, 1.3], face:[-62, 8]}],
  };

  const ck124 = {
    vmax:85, floor:1.3, eye:[-.86, 1.4, 1.0], look:{down:8, turn:6, wide:1},
    colors:{wall:0x4b534c, ceil:0x3a403b, floor:0x3b2f25, frame:C.brass, rear:0x2b2f2c},
    shell:{w:2.56, h:2.3, depth:1.9, corner:.5},
    front:{sill:1.1, panes:[{pts:[[-1.18, 1.12], [-.66, 1.12], [-.66, 1.86, .24], [-1.18, 1.86, .24]], r:.03}, {pts:[[.66, 1.12], [1.18, 1.12], [1.18, 1.86, .24], [.66, 1.86, .24]], r:.03}], rim:{w:.026, h:.014, gloss:.9}},
    side:{open:true, panes:[[.3, 1.12, 1.0, 1.78, .04]], rim:{color:0x2a2e2b}},
    build(b) {
      const steel = {color:C.steel, gloss:.8}, hot = {color:C.copper, gloss:.75};
      // 窗外看得到的車身：鍋爐、煙囪、側水櫃、導煙板
      b.round({at:[0, 1.0, 0], face:[180, 0], seg:28, color:0x17191a, gloss:.35, prof:[[.6, 0], [.6, 3.9], [.66, 3.92], [.66, 5.3], [.6, 5.36], [0, 5.4]]});
      b.round({at:[0, 1.5, -4.7], face:[0, 90], seg:18, color:0x17191a, gloss:.3, prof:[[.2, 0], [.16, .12], [.16, .5], [.21, .56], [.21, .64], [.17, .64]]});
      b.spec.chimney = [0, 2.14, -4.7];   // 煙從這裡冒（tra/runtime/modules/outside/smoke.mjs）
      for (const z of [-1.5, -3]) b.round({at:[0, 1.5, z], face:[0, 90], seg:18, color:0x17191a, gloss:.35, prof:[[.27, 0], [.26, .2], [.2, .32], [.1, .37], [0, .38]]});
      for (const k of [-1, 1]) {
        b.block({at:[k*.98, .1, -1.06], face:[0, 90], size:[.58, 2.1, .86], step:9, r:.02, color:0x1b1d1e, gloss:.3});
        b.block({at:[k*1.27, .3, -5.3], face:[k*90, 0], size:[1.3, 1.1, .012], step:9, r:.02, color:0x1b1d1e});
        b.pipe({pts:[[k*.7, 1.3, -.05], [k*.7, 1.3, -4.6]], r:.014, color:C.iron, gloss:.3});
      }
      // 鍋爐後端板：焰門、水位計、汽壓表、汽門桿
      b.plate({name:'back', at:[0, 0, 0], points:[[-.6, .1], [.6, .1], [.6, 1.62, .6], [-.6, 1.62, .6]], r:.05, d:.36, bevel:.03, color:0x202324, gloss:.3});
      for (let j = 0; j < 22; j++) { const a = (-20 + j*220/21)*Math.PI/180; b.round({on:'back', at:[.55*Math.cos(a), 1.02 + .55*Math.sin(a)], seg:8, color:0x2a2d2e, gloss:.4, prof:[[.012, 0], [.009, .008], [0, .01]]}); }
      b.fire({on:'back', at:[0, .48]});
      b.water({on:'back', at:[-.36, 1.16]}); b.water({on:'back', at:[.36, 1.16]});
      b.gauge({at:[-.42, 1.72, .3], face:[-24, -6], r:.085, rim:C.brass, unit:'kg/cm²', max:16, major:2, minor:4, name:'鍋爐', zones:[[14, 16, '#c0392b']], hands:[[s => (s.steam?.boiler ?? .92)*1373, '#15181a']]});
      b.gauge({at:[-.16, 1.76, .3], face:[-18, -6], r:.062, rim:C.brass, unit:'kg/cm²', max:16, major:4, minor:4, name:'汽室', hands:[[s => (s.steam?.chest ?? .6*s.input.power)*1373, '#15181a']]});
      b.lever({at:[-.02, 1.38, .37], kind:'turn', grip:'ball', bind:'power', deg:[-96, -58], len:.5, color:C.red});
      for (const [x, y, c] of [[-.2, 1.42, C.red], [.18, 1.42, C.red], [-.12, .86, C.blue], [.14, .86, C.blue], [.3, .8, C.red]]) b.valve({on:'back', at:[x, y], color:c});
      b.pipe({pts:[[-.2, 1.42, .4], [-.5, 1.42, .42], [-.56, .7, .42], [-.56, .1, .42]], r:.016, bend:.08, ...hot});
      b.pipe({pts:[[.18, 1.42, .4], [.5, 1.42, .42], [.56, .7, .42], [.56, .1, .42]], r:.016, bend:.08, ...hot});
      b.pipe({pts:[[-.12, .86, .4], [-.3, .86, .43], [-.44, .6, .43], [-.44, .1, .43]], r:.012, bend:.06, ...hot});
      b.pipe({pts:[[-.42, 1.62, .27], [-.42, 1.5, .3], [-.3, 1.46, .34]], r:.006, bend:.04, ...hot});
      // 司機前方：軔機座（自閥在上、單閥在下）、氣壓表、速度表、逆轉機
      b.block({name:'dash', at:[-.92, 1.03, .02], face:[0, 12], size:[.6, .2, .05], r:.02, color:0x262a28});
      b.gauge({on:'dash', at:[-.18, .02], r:.07, rim:C.brass, major:20, minor:4});
      b.gauge({on:'dash', at:[.0, .02], r:.062, rim:C.brass, unit:'kg/cm²', max:10, major:2, minor:4, name:'總風 軔管', hands:[['main', '#b3261e'], ['pipe', '#15181a']]});
      b.gauge({on:'dash', at:[.17, .02], r:.062, rim:C.brass, unit:'kg/cm²', max:10, major:2, minor:4, name:'軔缸', hands:[['cylinder', '#15181a']]});
      b.block({name:'stand', at:[-.6, .1, .4], face:[0, 90], size:[.16, .16, .92], r:.05, color:0x262a28, gloss:.25});
      b.lever({type:'auto', on:'stand', at:[0, 0], lift:.06}); b.lever({type:'independent', on:'stand', at:[0, 0]});
      b.wheel({at:[-1.14, .86, .4], face:[14, 34], r:.12, bind:'cutoff', deg:[0, 480]});
      b.cord({at:[-.6, 1.59, .38]});
    },
  };

  // 塗裝與改造車借同型車的駕駛室
  window.DriveCab.add({
    emu500, '700t':t700, ck124,
    haifeng:'emu500', shanlan:'emu500', emu800r:'emu800', 'emu900-rescue':'emu900', 'xmas-emu3000':'emu3000',
    cr381a:'c381', blue:'r100', mingri:'e400', shanhai:'e400', pingyuan:'e400', n700st:'700t',
  });
})();
