// 糖鐵的車站。場景包蓋站時（路線代號 tsc-）改叫這裡，尺寸跟地圖上的同一份。
// u：沿線公尺，往路線的 b 端為正；v：離軌道中心，往 a 方向的右手邊為正。高度從軌頂算
(() => {
  'use strict';
  const WOOD = 0x6b3527, BEAM = 0x8a5a32, TILE = 0xa5483a, IRON = 0x3d4a46, STONE = 0x9c8f80, FRAME = 0x4c5256;
  const BRIGHT = [0xb9a6d6, 0x6fc08d, 0xe0763a, 0x3f8fb5, 0x4aa79b, 0x6fa7d8];
  const BRICK = 0x9a5a44, ORANGE = 0xe0702f, YELLOW = 0xe3ab2d, TEAL = 0x2fa7ae;
  const PARTS = {
    // 磚鋪面跟軌面齊平，沒有高起的月台；軌道旁一條橘線、紅褐色木棚
    '溪湖': [['apron', -40, 34, 1.18, 5.4], ['line', -40, 34, 1.42], ['shed', 5, 12, 3, 7.2], ['bench', 7, 6.2], ['bench', 10, 6.2],
      ['lamp', -32, 5], ['lamp', -18, 5], ['lamp', 20, 5], ['lamp', 32, 5], ['sign', -6, 4.6], ['sign', 24, 4.6], ['mill', 94]],
    // 單線折返點，田邊只有一面站名牌
    '草埔': [['sign', 0, -2.1, .5]],
    // 石板月台與深灰單斜棚在西南側；往前沿線是花圃的黑色遮光網
    '花卉中心': [['platform', -26, 16, 3.4, .3], ['canopy', -14, 6, 2.4, 7.4, 2.9, .8], ['bench', -10, -2.7, .3], ['bench', -5, -2.7, .3], ['bench', 0, -2.7, .3],
      ['sign', 11, -2.8, -.3], ['lamp', -22, -3.2, .3], ['lamp', 14, -3.2, .3], ['nets']],
    // 高架捷運站旁的窄月台，靠台鐵那一側有湖水綠欄杆。長度與欄杆為推估
    '捷運橋頭糖廠': [['platform', -18, 18, 3.2, .28], ['fence', -18, 18, -3.1, .28], ['bench', -10, -2.6, .28], ['bench', -2, -2.6, .28], ['bench', 6, -2.6, .28],
      ['sign', 11, -2.7, -.28], ['viaduct']],
    // 磚收邊的窄島式月台，兩側各一條橘線；隔一股側線是木造站房：白雨淋板、湖水綠窗框與欄杆、褐瓦。站房長寬為推估
    '烏樹林': [['deck', -20.9, 25.4, 1.18, 3.02, .26, { top: 'asphalt', rim: BRICK, lines: [[1.55, .09, ORANGE], [2.65, .09, ORANGE]] }], ['deck', -19, 20, 5.38, 7, .4, { rim: BRICK }],
      ['rail', -19, 20, 5.6, .4, TEAL, [[-5.6, -3.5]]], ['sign', 23.5, 2.1, 0], ['lamp', -17, 2.1, .26], ['lamp', 17, 2.1, .26], ['cars', 'cane', [[-2.4, -40.2, 1.19], [-.3, -35.4, 1.16], [1.7, -30.6, 1.18]]],
      ['house', { u: 0, v: 13.4, len: 21, dep: 6.6, wall: 3.4, floor: .41, pitch: .55, eave: .5, paint: { wall: '#eceae3', lap: '#cfccc3', trim: '#2e9aa3', dado: '#2e9aa3', sash: '#eceae3' }, roof: 0x8a6a4e, tile: true, letters: '烏樹林車站',
        lean: { dep: 2.9, high: 3, low: 2.35, over: .5, every: 3.6 },
        front: [[-8.4, 2, 1.35], [-4.8, 1, 2.05, 1], [-1.4, 1.7, 1.35], [2.2, 1.9, 2.15, 1], [5.6, 1.7, 1.35], [8.8, 1.7, 1.35]], back: [[-7.4, 1.9, 1.35], [-3.4, 1.9, 1.35], [.4, 1.6, 2.2, 1], [4.4, 1.9, 1.35], [8, 1.9, 1.35]], ends: [[-1.3, 1.5, 1.35], [1.3, 1.5, 1.35]] }]],
    // 一百公尺長的低月台，後面是六十公尺的米白長棚，中間三座小棚相連（正射影像）。欄杆與椅子為推估
    '新頂埤': [['deck', -50.4, 52.8, 1.18, 3.7, .28, { rim: BRICK, lines: [[1.55, .12, YELLOW]] }], ['bench', -40, 3.1, .28], ['bench', -28, 3.1, .28], ['bench', -16, 3.1, .28], ['bench', -4, 3.1, .28],
      ['lamp', -46, 3.45, .28], ['lamp', -24, 3.45, .28], ['lamp', -10, 3.45, .28], ['lamp', 50, 3.45, .28], ['sign', -34, 3.1, 0],
      ['house', { u: 33.5, v: 9.4, len: 60, dep: 5.8, wall: 2.9, floor: 0, pitch: .34, eave: .35, open: 4.3, roof: 0xd6d0c0, under: 0xdcd6c4, post: 0x8d9699 }], ['cover', 8.4, 5, 3.6, 3.4], ['cover', 19.6, 5, 3.6, 3.4], ['cover', 31.4, 5, 3.6, 3.4]],
    // 台鐵新營站西側的小站：磚收邊的水泥月台，後面一層的混凝土站房。站房外觀為推估
    '新營': [['deck', -12.1, 12.1, 1.18, 3.9, .32, { rim: BRICK, lines: [[1.7, .12, YELLOW]] }], ['sign', -10, 3.2, 0], ['bench', -5, 3.3, .32], ['bench', 8.5, 3.3, .32], ['lamp', -11, 3.6, .32], ['lamp', 11, 3.6, .32],
      ['house', { u: 1.2, v: 10.9, len: 12.4, dep: 12, wall: 3.6, floor: .33, flat: true, eave: .75, paint: { wall: '#c6c2b8', trim: '#dcd6c4', sash: '#8d9699' }, roof: 0xb9b5ab,
        front: [[-4.2, 2.4, 1.5], [0, 3, 2.3, 1], [4.2, 2.4, 1.5]], back: [[-4, 2.2, 1.5], [0, 2.6, 2.3, 1], [4, 2.2, 1.5]], ends: [[-3.6, 2.2, 1.5], [0, 2.2, 1.5], [3.6, 2.2, 1.5]] }]],
    // 本線旁一座短月台，隔壁股道是八十八公尺的長棚月台：柱子一根一色、立在外側，透光浪板往軌道挑出，背後彩色欄杆，再後面是山牆朝軌道的灰色大屋。
    // 往新營方向依序是人行天橋、停放的客車與整排車庫。長廊、天橋與車輛位置照正射影像，樣式照照片，尺寸為推估
    '中興': [['deck', -10.6, 12.1, -3.6, -1.18, .32, { lines: [[-1.6, .12, YELLOW]] }], ['rail', -10.6, 12.1, -3.5, .32, 0x3f8fb5, [[-1, 2]]], ['sign', 9, -2.8, 0],
      ['hall', { u: -67.2, v: -5.1, a: .101 }], ['overpass', { u: -108, v: 13, a: -1.168, len: 71.5 }], ['depot', -312.5, -277, -16, 1.75],
      ['cars', 'coach', [[-195.9, -14.6, .32], [-200.9, -16.4, .34], [-205.8, -18.3, .4], [-210.6, -20.4, .44], [-215.1, -22.7, .47]]], ['cars', 'coach', [[-338.3, -6.3, -.05], [-332.6, -6.6, -.05], [-327, -6.9, -.03], [-321.3, -7, 0]]],
      ['cars', 'loco', [[-40.2, 3.3, .07], [-35, 3.9, .13], [-29.8, 4.7, .15], [-24.6, 5.5, .16]]], ['cars', 'cane', [[-19.4, 6.3, .15], [-14.2, 7, .13], [-9, 7.4, .06], [-3.8, 7.7, .03], [1.4, 7.9, .03], [6.6, 8.1, .03], [11.8, 8.3, .03]]], ['cars', 'loco', [[-280.8, 5.3, 0], [-286, 5.2, 0]]],
      ['wire', -84, -13, -1.95], ['pots', -62, -44, 2.6], ['heap', 8, 104, -29, -15.5]],
    // 省道旁的終點：磚收邊的石板月台，後面藍綠色欄杆，沒有雨棚
    '火燒店': [['deck', -19.9, 21, -5.2, -1.18, .32, { top: 'stone', rim: BRICK, lines: [[-1.75, .12, YELLOW]] }], ['rail', -19.9, 21, -5.1, .32, TEAL, [[-2, 2]]], ['bench', -15, -4.5, .32], ['bench', -8, -4.5, .32], ['bench', 7, -4.5, .32], ['bench', 14, -4.5, .32],
      ['lamp', -17, -4.8, .32], ['lamp', -4, -4.8, .32], ['lamp', 5, -4.8, .32], ['lamp', 18, -4.8, .32], ['sign', 10.5, -4.2, 0]],
  };

  // 高捷紅線在終點站上方的兩條高架，以終點站的軌道中心為原點：[沿線, 橫向, 軌面高]。跟高捷列車視角同一份股道座標
  const METRO = [
    [[-425, 15.8, 9.46], [-350, 16.8, 9.18], [-276, 17.8, 9.06], [-207, 18.7, 8.91], [-137, 19.6, 8.79], [-83, 20.3, 8.59], [-48, 20.7, 8.59], [-9, 20.7, 8.65], [29, 20.3, 8.29], [67, 19.9, 7.73], [106, 19.5, 7.12], [164, 18.9, 6.49], [221, 18.5, 6.12], [258, 19.9, 5.44]],
    [[-429, 11, 9.46], [-351, 11.3, 9.2], [-273, 11.6, 9.06], [-214, 11.8, 8.94], [-175, 11.9, 8.84], [-137, 10.1, 8.63], [-99, 7.9, 8.3], [-42, 4.7, 7.99], [-6, 4.4, 7.86], [29, 4.3, 7.53], [64, 4.2, 7.13], [102, 4.2, 6.74], [160, 4, 6.26], [219, 4.4, 5.82], [255, 8.4, 5.39]],
  ];
  // 花圃的遮光網，照航照描的外框：[從花卉中心起算的里程, 橫向]
  const NETS = [
    [[1124, -20], [1116, -5], [976, -5], [974, -23], [930, -23], [914, -6], [905, -6], [895, -27], [894, -53], [854, -87], [849, -115], [910, -92], [1021, -47], [1116, -25]],
    [[797, 29], [805, 150], [737, 130], [737, 36]],
    [[574, 18], [583, 39], [574, 88], [562, 96], [518, 44], [508, 19]],
    [[494, 18], [426, 41], [399, 14], [430, 13]],
  ];

  // 溪湖糖廠：站房東側的廠房、圓拱倉庫、煙囪，西側的紅頂庫房。輪廓照圖資與航照，高度、開窗為推估
  // [種類, 南北起訖, 東西起訖, 簷高, 屋脊再高多少, 跨數, 牆色, 屋頂色]，以沿線 94 公尺處的軌道中心為原點：南正北負、西正東負
  const MILL = [
    ['gable', -13, 49, -59.5, -5.8, 8.6, 1.9, 4, 0xa9b3a3, 0x7f9783],
    ['gable', -71, -13, -39, -18.6, 8.2, 1.8, 2, 0xb9ae98, 0xb79f77],
    ['gable', -56, -13, -100, -39, 9.4, 1.9, 5, 0xaeb29f, 0x93a088],
    ['gable', -104, -84, -27, -8, 5.2, 1.4, 1, 0x9d8f84, 0x7a4038],
    ['gable', -17, 30.5, 6.6, 19.6, 4.6, 2.5, 1, 0xa79c90, 0x9c463d],
    ['gable', 19, 30.5, 19.8, 32.6, 4.2, 1.8, 1, 0xa79c90, 0x9c463d],
    ['gable', 33.4, 57, 9, 44.6, 4.8, 1.6, 3, 0xb3ab9a, 0xc4b898],
    ['arch', -71, -40.6, -14, -4, 3, 2.7, 0xd6c996],
    ['stack', -13, -25.8, 1.5, 32],
    ['tank', -77, -6, 1.7, 3.2], ['tank', -73, -6, 1.7, 3.2],
  ];

  // 人字鋪的灰磚，一張約 1.7 公尺見方
  function paving(sheet) {
    let s = 7;
    const r = () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
    return sheet(256, 256, (c, box) => {
      box(0, 0, 256, 256, '#81776b');
      for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) {
        const k = 160 + r() * 26 | 0, red = r() < .16 ? 10 : 0;
        box((i * 32 + (j % 2) * 16) % 256, j * 16, 30.6, 14.6, `rgb(${k + 12 + red},${k + 2},${k - 12 - red / 2})`);
        if (i === 7 && j % 2) box(0, j * 16, 14.6, 14.6, `rgb(${k + 12},${k + 2},${k - 12})`);
      }
      for (let k = 0; k < 900; k++) box(r() * 256, r() * 256, 1.4, 1.2, r() < .6 ? '#2a251f22' : '#ffffff22');
    });
  }
  function board(sheet, { name, en }, [back, next]) {
    return sheet(768, 384, (c, box, text) => {
      box(0, 0, 768, 384, '#f1ede1');
      box(0, 0, 768, 26, '#2f7f5f');
      text(name, 384, 132, 138, '#2b3033', 700, 700);
      text(en, 384, 232, 50, '#4a5054', 660, 600);
      box(0, 286, 768, 98, '#2f7f5f');
      text('台糖五分車', 384, 335, 38, '#f1ede1', 230);
      if (back) text(`◀ ${back}`, 128, 335, 40, '#f1ede1', 220);
      if (next) text(`${next} ▶`, 640, 335, 40, '#f1ede1', 220);
    });
  }

  // 浪板牆：直條浪紋、下緣水泥、上方一排氣窗。一張 6 公尺寬
  function cladding(sheet) {
    return sheet(256, 256, (c, box) => {
      box(0, 0, 256, 256, '#e4e2da');
      for (let x = 0; x < 256; x += 8) { box(x, 0, 3, 256, '#c9c7be'); box(x + 3, 0, 1, 256, '#f6f4ec'); }
      box(0, 224, 256, 32, '#aaa69c');
      for (let x = 20; x < 236; x += 56) { box(x, 44, 46, 40, '#5b6664'); box(x + 21, 44, 4, 40, '#d6d3c8'); box(x, 62, 46, 4, '#d6d3c8'); }
      for (let x = 6; x < 256; x += 40) box(x, 84, 5, 60, '#8b6f5a22');
      box(0, 200, 256, 24, '#7d776b22');
    });
  }
  // 遮光網：黑色細網，透一點後面的盆栽
  function mesh(sheet) {
    let s = 3;
    const r = () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
    return sheet(256, 128, (c, box) => {
      box(0, 0, 256, 128, '#3a403e');
      for (let k = 0; k < 90; k++) box(r() * 256, 78 + r() * 44, 5 + r() * 9, 4 + r() * 9, r() < .5 ? '#3d5138' : '#46583f');
      for (let x = 0; x < 256; x += 4) box(x, 0, 1.6, 128, '#15191abb');
      for (let y = 0; y < 128; y += 4) box(0, y, 256, 1.6, '#15191abb');
    });
  }
  // 高捷站的側面：直條玻璃與白框
  function glazing(sheet) {
    return sheet(256, 128, (c, box) => {
      box(0, 0, 256, 128, '#d9dcda');
      for (let x = 6; x < 256; x += 32) { box(x, 14, 22, 84, '#5f7f88'); box(x + 3, 18, 6, 76, '#8fb0b6'); }
      box(0, 104, 256, 24, '#c3c6c3');
    });
  }
  function ribs(sheet) {
    return sheet(256, 128, (c, box) => {
      box(0, 0, 256, 128, '#e6e4dc');
      for (let x = 0; x < 256; x += 16) { box(x, 0, 4, 128, '#b9b7ae'); box(x + 4, 0, 2, 128, '#fbf9f1'); }
      for (let x = 0; x < 256; x += 37) box(x, 0, 9, 128, '#8b6f5a18');
    });
  }

  // 站房的一面牆：窗、門、腰板、木板縫都畫在同一張圖上。holes：[中心, 寬, 高, 門?]，flip：從外面看左右相反
  function facade(sheet, long, high, paint, holes = [], flip = false) {
    const k = Math.min(48, 1024 / long), W = Math.round(long * k), H = Math.round(high * k);
    return sheet(W, H, (c, box) => {
      const at = (x, y, w, h, color) => box(x * k, (high - y - h) * k, w * k, h * k, color);
      at(0, 0, long, high, paint.wall);
      if (paint.lap) for (let y = .3; y < high; y += .3) at(0, y, long, .035, paint.lap);
      if (paint.rib) for (let x = 0; x < long; x += .24) at(x, 0, .07, high, paint.rib);
      if (paint.dado) at(0, 0, long, 1.12, paint.dado);
      at(0, 0, long, .3, '#a9a59b'); at(0, high - .22, long, .22, paint.trim);
      for (const x of [0, long - .14]) at(x, 0, .14, high, paint.trim);
      for (const [mid, w, h, door] of holes) {
        const x = long / 2 + (flip ? -mid : mid) - w / 2, y = door ? .04 : .95, n = Math.max(2, Math.round(w / .5));
        at(x - .1, y - (door ? 0 : .1), w + .2, h + (door ? .1 : .2), paint.trim); at(x, y, w, h, '#39474c'); at(x, y + h * .55, w, h * .45, '#55686e');
        for (let i = 1; i < n; i++) at(x + w * i / n - .025, y, .05, h, paint.sash);
        for (const j of door ? [.42, .74] : [.36, .68]) at(x, y + h * j - .025, w, .05, paint.sash);
        if (door) at(x, y, w, h * .3, paint.trim);
      }
    });
  }
  // 屋瓦：往屋簷的瓦溝與一層層的橫縫。一張 4 公尺見方
  function tiles(sheet, metal) {
    let s = 11;
    const r = () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
    return sheet(256, 256, (c, box) => {
      box(0, 0, 256, 256, '#e2dfd6');
      if (metal) for (let y = 0; y < 256; y += 16) { box(0, y, 256, 4, '#b7b4aa'); box(0, y + 4, 256, 3, '#f7f5ee'); }
      else for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) { const k = 196 + r() * 44 | 0; box(x * 21.4, y * 16, 20.6, 15, `rgb(${k},${k - 4},${k - 10})`); box(x * 21.4, y * 16, 3, 15, '#7a7468'); }
    });
  }
  // 車庫山牆的黑底橘斜紋
  function stripes(sheet) {
    return sheet(256, 64, (c, box) => {
      box(0, 0, 256, 64, '#2b2d2f');
      c.fillStyle = '#e0812f';
      for (let x = -64; x < 256; x += 64) { c.beginPath(); c.moveTo(x, 64); c.lineTo(x + 32, 64); c.lineTo(x + 96, 0); c.lineTo(x + 64, 0); c.fill(); }
    });
  }

  window.sugarStation = ({ put, solid, light, sheet, lit, flat, trip, end, spec, near, info }) => {
    const dir = trip.id.endsWith('-b') ? -1 : 1, { s, side } = end;
    // put 的橫向以月台那一側為正、斜度跟著翻；它的高度從月台面起算，這裡的 y 一律從軌面起算
    const at = (mat, u, v, y, w, h, len, color, roll = 0) => put(mat, s + dir * u, v * dir * side, y - end.h, w, h, len, color, roll * dir * side);
    const box = (...a) => at(solid, ...a);
    // 直的局部座標：x 沿長邊，d 橫向（往 v 的正向為正），整組再轉 a 弧度。站房、天橋、停放的車用這個，不跟著軌道彎
    const frame = (u0, v0, a = 0) => {
      const c = Math.cos(a), n = Math.sin(a);
      return (mat, x, d, y, w, h, len, color, roll = 0, yaw = 0) => put(mat, s + dir * u0, (v0 + x * n + d * c) * dir * side, y - end.h, w, h, len, color, roll * dir * side, -a - yaw, 0, dir * (x * c - d * n));
    };
    const paint = new Map(), skin = (key, draw) => paint.get(key) ?? paint.set(key, lit(draw())).get(key), LOW = -1.3;
    const make = {
      // 月台：v0、v1 是兩條邊，top 是鋪面，rim 是收邊的磚，lines 是 [橫向, 寬, 顏色]
      deck(a, b, v0, v1, h, { top: face = 'concrete', rim, lines = [] } = {}) {
        const n = Math.ceil((b - a) / 1.7), step = (b - a) / n, mid = (v0 + v1) / 2, w = v1 - v0;
        for (let i = 0; i < n; i++) {
          const u = a + (i + .5) * step;
          if (face === 'stone') at(slab, u, mid, h - .06, w - .02, .12, step + .02, null); else box(u, mid, h - .06, w - .02, .12, step + .02, face === 'asphalt' ? 0x6f6d68 : i % 3 ? 0xb7b2a7 : 0xafaa9f);
          box(u, mid, (h - .12 + LOW) / 2, w - .06, h - .12 - LOW, step + .02, rim ? 0x85503f : 0xa39d92);
          if (rim) for (const v of [v0 + .12, v1 - .12]) box(u, v, h - .055, .24, .125, step + .02, rim);
          for (const [v, wide, color] of lines) box(u, v, h + .008, wide, .012, step + .02, color);
        }
        for (const u of [a - .02, b + .02]) box(u, mid, (h + LOW) / 2, w, h - LOW, .06, rim ?? 0xa39d92);
      },
      rail(a, b, v, y, color, gaps = []) {
        const n = Math.round((b - a) / 1.9), step = (b - a) / n, shut = u => gaps.some(([p, q]) => u > p && u < q);
        for (let i = 0; i <= n; i++) if (!shut(a + i * step)) box(a + i * step, v, y + .52, .08, 1.04, .08, color);
        for (let i = 0; i < n; i++) {
          const u = a + (i + .5) * step; if (shut(u)) continue;
          for (const k of [.16, .92]) box(u, v, y + k, .05, .06, step, color);
          for (let k = 1; k < 6; k++) box(a + (i + k / 6) * step, v, y + .54, .025, .74, .035, color);
        }
      },
      // 站房或長棚。front 是靠軌道那一面，x 的正向往路線的 b 端
      house({ u, v, a = 0, len, dep, wall, floor, pitch = .5, eave, paint: P, roof, tile, flat: level, open, under = 0x6b5a46, post = 0x7a5a3e, letters, lean, front, back, ends }) {
        const f = frame(u, v, a), near = -Math.sign(v), half = dep / 2, top = floor + wall, trim = P ? parseInt(P.trim.slice(1), 16) : post, key = spec.name + u;
        if (open) {
          const n = Math.round(len / open);
          for (let i = 0; i <= n; i++) for (const k of [-1, 1]) { const x = -len / 2 + .2 + (len - .4) * i / n; f(solid, x, k * (half - .12), (top + LOW) / 2, .12, top - LOW, .12, post); f(solid, x, k * (half - .5), top - .35, .9, .07, .07, post, -k * .7); }
          f(solid, 0, 0, floor - .06, dep - .3, .12, len, 0xa8a49a); f(solid, 0, 0, (floor - .12 + LOW) / 2, dep - .4, floor - .12 - LOW, len - .1, 0x9a968c);
          for (let i = 1; i < n; i += 2) f(light, -len / 2 + len * i / n, 0, top - .12, .16, .06, 1.2, 0xfff2cf);
          for (let i = 0; i < n; i++) f(solid, -len / 2 + len * (i + .5) / n, half * .55, floor + .43, .42, .06, 1.9, 0xa5825a);
        } else {
          for (const k of [-1, 1]) f(skin(key + k, () => facade(sheet, len, wall, P, k === near ? front : back, k < 0)), 0, k * half, floor + wall / 2, .16, wall, len, null);
          for (const k of [-1, 1]) f(skin(key + 'end', () => facade(sheet, dep, wall, P, ends)), k * len / 2, 0, floor + wall / 2, .16, wall, dep, null, 0, Math.PI / 2);
          f(solid, 0, 0, (floor + LOW) / 2, dep + .2, floor - LOW, len + .2, 0xa09c92);
        }
        if (level) {
          f(solid, 0, 0, top + .11, dep + 2 * eave, .22, len + 2 * eave, roof);
          for (const k of [-1, 1]) { f(solid, 0, k * (half - .1), top + .5, .16, .6, len, 0xc6c2b8); f(solid, k * (len / 2 - .1), 0, top + .5, dep, .6, .16, 0xc6c2b8); }
          f(solid, len * .22, half * .3, top + .9, 2.6, 1.5, 3, 0xbdb9ae); f(solid, -len * .25, -half * .2, top + 1, 1.3, 1.6, 1.3, 0x9fa8aa);
        } else {
          const rise = half * pitch, tilt = Math.atan2(rise, half), over = eave + .02, slope = Math.hypot(half + over, (half + over) * pitch), cover = skin('tile' + !!tile, () => tiles(sheet, !tile)), n = Math.max(1, Math.round((len + 2 * over) / 4)), step = (len + 2 * over) / n;
          for (const k of [-1, 1]) {
            const d = k * (half + over) / 2, y = top + rise - (half + over) * pitch / 2;
            for (let i = 0; i < n; i++) { f(cover, -len / 2 - over + (i + .5) * step, d, y + .06, slope, .1, step + .01, roof, -k * tilt); f(solid, -len / 2 - over + (i + .5) * step, d, y - .02, slope - .06, .08, step + .01, under, -k * tilt); }
            f(solid, 0, k * (half + over), top - over * pitch, .1, .2, len + 2 * over, trim);
            for (const e of [-1, 1]) f(solid, e * (len / 2 + over), d, y + .02, slope, .22, .08, trim, -k * tilt);
            const deep = rise * Math.cos(tilt);
            if (!open) for (const e of [-1, 1]) f(solid, e * len / 2, k * (half / 2 - Math.sin(tilt) * deep / 2), top + rise / 2 - Math.cos(tilt) * deep / 2, Math.hypot(half, rise), deep, .14, parseInt(P.wall.slice(1), 16), -k * tilt);
          }
          f(solid, 0, 0, top + rise + .14, .36, .16, len + 2 * over, tile ? 0x6d6a64 : roof);
        }
        // 靠軌道那一側的雨廊
        if (lean) {
          const y0 = floor + lean.high, y1 = floor + lean.low, tilt = Math.atan2(y0 - y1, lean.dep), slope = Math.hypot(y0 - y1, lean.dep), d = near * (half + lean.dep / 2), long = len + 2 * lean.over, n = Math.round(long / 4), m = Math.round(long / lean.every);
          for (let i = 0; i < n; i++) f(skin('tile' + !!tile, () => tiles(sheet, !tile)), -long / 2 + (i + .5) * long / n, d, (y0 + y1) / 2 + .06, slope + .3, .1, long / n + .01, roof, -near * tilt);
          f(solid, 0, d, (y0 + y1) / 2 - .02, slope + .2, .06, long, 0xe4e1d6, -near * tilt);
          f(solid, 0, near * (half + lean.dep), y1 - .06, .1, .2, long, trim); f(solid, 0, d, floor - .06, lean.dep, .12, len, 0xa8a49a); f(solid, 0, d, (floor - .1 + LOW) / 2, lean.dep - .06, floor - .1 - LOW, len - .1, 0x9a968c);
          for (let i = 0; i <= m; i++) { const x = -long / 2 + .4 + (long - .8) * i / m, e = near * (half + lean.dep - .3); f(solid, x, e, (floor + y1) / 2, .15, y1 - floor, .15, trim); for (const k of [-1, 1]) f(solid, x, e - near * .02, y1 - .38, .07, .07, .85, trim, 0, 0); }
          for (let i = 0; i < m; i++) f(solid, -long / 2 + .4 + (long - .8) * (i + .5) / m, near * (half + .5), floor + .43, .4, .06, 1.7, 0xa5825a);
        }
        if (letters) [...letters].forEach((word, i, all) => { const x = (i - (all.length - 1) / 2) * 1.75 * (near < 0 ? -1 : 1), y = top + half * pitch * .32 + .5; f(skin('word' + word, () => sheet(128, 128, (c, b, text) => { b(0, 0, 128, 128, '#f1ede1'); b(0, 0, 128, 6, '#2e9aa3'); b(0, 122, 128, 6, '#2e9aa3'); text(word, 64, 66, 92, '#2b3033', 116, 700); })), x, near * half * .8, y, .07, 1, 1, null); f(solid, x, near * (half * .8 - .06), y - .1, .05, 1.1, .9, 0x7a5a3e); });
      },
      // 連接長棚與月台的平頂小棚
      cover(u, v, w, len) { box(u, v, 2.62, w, .1, len, 0x8f9896); for (const p of [-1, 1]) for (const q of [-1, 1]) box(u + p * (len / 2 - .2), v + q * (w / 2 - .2), .75, .09, 3.7, .09, 0x8d9699); box(u, v, .2, w, .12, len, 0xb7b2a7); },
      // 中興站的長棚月台
      hall({ u, v, a }) {
        const f = frame(u, v, a), L = 88.6, TRIM = 0x8d7fae, clear = 0xb6cfbd, h = .32;
        for (let i = 0; i < 22; i++) { const x = -L / 2 + (i + .5) * L / 22; f(solid, x, -2.54, h - .06, 2.7, .12, L / 22, i % 3 ? 0xb7b2a7 : 0xafaa9f); f(solid, x, -2.54, (h - .12 + LOW) / 2, 2.66, h - .12 - LOW, L / 22, 0xa39d92); f(solid, x, -1.31, h - .055, .24, .125, L / 22, BRICK); }
        const rise = .6, w = 3, tilt = Math.atan2(rise, w), slope = Math.hypot(rise, w), y = 2.85 + rise / 2, cover = skin('clear', () => tiles(sheet, true));
        for (let i = 0; i < 21; i++) f(cover, -43 + (i + .5) * 4, -2.8, y + .04, slope, .05, 4.01, clear, tilt);
        for (let x = -42.5; x <= 41; x += 1.05) f(solid, x, -2.8, y - .03, slope, .07, .05, TRIM, tilt);
        f(solid, -1, -1.32, 2.85 + rise - .02, .09, .16, 84, TRIM); f(solid, -1, -4.28, 2.83, .09, .16, 84, TRIM);
        for (let i = 0; i <= 20; i++) { const x = -42.5 + i * 4.15, POST = BRIGHT[i % 6]; f(solid, x, -3.6, 1.62, .17, 2.7, .17, POST); f(solid, x, -2.75, y - .14, slope - .1, .13, .09, POST, tilt); f(solid, x, -3.05, 2.62, 1.2, .08, .08, POST, .72); if (i % 2) f(light, x + 2, -2.8, y - .13, .14, .05, 1.2, 0xfff2cf); }
        for (const x of [-38, -30, -22, -14, -6, 10, 18, 26, 34]) { for (const k of [-.17, 0, .17]) f(solid, x, -3.1 + k, h + .43, .14, .05, 1.8, 0xa5825a); for (const k of [-.7, .7]) f(solid, x + k, -3.1, h + .2, .4, .42, .09, IRON); }
        // 欄杆一段一色，兩條橫桿、四根直桿
        for (let i = 0; i < 40; i++) { const x = -44 + i * 2.2; if (Math.abs(x + 1) < 3) continue; const color = BRIGHT[(i * 5 + 2) % 6]; for (const y of [.5, .95]) f(solid, x + 1.03, -3.85, h + y, .035, .07, 2.06, color); for (const e of [.03, .7, 1.37, 2.03]) f(solid, x + e, -3.85, h + .48, .035, .96, .07, color); }
        const plain = { wall: '#c9c3b2', trim: '#aaa494', sash: '#6b6257' }, sheet45 = { wall: '#6b7175', rib: '#5f6569', trim: '#d9cfae', sash: '#c9a878' };
        make.house({ u: u - 7, v: v - 16.5, a: a + Math.PI / 2, len: 17, dep: 15, wall: 6.6, floor: -.1, pitch: .36, eave: .12, roof: 0x7a8184, under: 0x59616a, paint: sheet45, front: [[-5, 3, 1.6], [2, 3, 1.6]], back: [[-5, 3, 1.6], [2, 3, 1.6]], ends: [[-4.4, 3.2, 2.6], [1.2, 3, 2.4], [5, 1.6, 1.8]] });
        make.house({ u: u + 20, v: v - 12.6, a, len: 38, dep: 7, wall: 3.6, floor: -.1, flat: true, eave: .5, roof: 0xb6b2a6, paint: plain, front: [[-15, 1.1, 2.2, 1], [-10.5, 3, 1.4], [-5, 3, 1.4], [0, 1.2, 2.2, 1], [4, 2.6, 1.4], [9, 2.6, 1.4], [14, 1.8, 1.4]], back: [[-12, 2.4, 1.4], [-4, 2.4, 1.4], [4, 2.4, 1.4], [12, 2.4, 1.4]], ends: [[0, 2, 1.4]] });
      },
      // 跨過站場的人行天橋：白色欄板、中段有湖水綠棚頂，兩端是階梯
      overpass({ u, v, a, len }) {
        const f = frame(u, v, a), WHITE = 0xe4e4de, y = 5.4;
        f(solid, len / 2, 0, y - .3, 2.8, .5, len, 0xc9c7be);
        for (const k of [-1, 1]) { f(solid, len / 2, k * 1.36, y + .5, .1, 1.1, len, WHITE); f(solid, len / 2, k * 1.42, y - .3, .06, .56, len, 0xd6d5cd); }
        for (const x of [6, 20.5, 46, 66]) { f(solid, x, 0, (y - .5 + LOW) / 2, 1.1, y - .5 - LOW, .8, 0xc4c1b7); f(solid, x, 0, y - .8, 2.6, .5, 1, 0xc4c1b7); }
        for (let x = 21; x < 46; x += 3) { f(skin('clear', () => tiles(sheet, true)), x + 1.5, 0, y + 2.75, 3.1, .08, 3.01, 0x7d8a86); for (const k of [-1, 1]) f(solid, x, k * 1.36, y + 1.6, .08, 2.3, .08, 0x9fb1ae); }
        // 階梯往兩端外側下去
        for (const [x0, way] of [[0, -1], [len, 1]]) for (let i = 0; i < 18; i++) { const x = x0 + way * (i + .5) * .56, h = y - (i + 1) * .33; f(solid, x, 0, h - .2, 2.4, .4, .58, 0xbdbab0); for (const k of [-1, 1]) f(solid, x, k * 1.24, h + .5, .08, 1.3, .58, WHITE); }
      },
      // 本線穿過去的車庫：鐵皮屋頂、柱子立在股道之間，兩頭是黑底橘斜紋的橫板
      depot(a, b, v0, v1) {
        const len = b - a, u = (a + b) / 2, h = 4.5, w = v1 - v0, mid = (v0 + v1) / 2, n = Math.round(len / 4), cover = skin('tilefalse', () => tiles(sheet, true)), band = skin('stripes', () => stripes(sheet)), POST = 0x4a5054;
        for (let i = 0; i < n; i++) for (const k of [-1, 1]) at(cover, a + (i + .5) * len / n, mid + k * w / 4, h + .75, w / 2 + .3, .1, len / n + .02, 0x7b8082, -k * .1);
        for (let i = 0; i <= 6; i++) { const p = a + .3 + (len - .6) * i / 6; for (const v of [v0 + .15, -9.05, -5.45, -1.95, v1 - .1]) box(p, v, (h + LOW) / 2, .2, h - LOW, .2, POST); box(p, mid, h + .1, w, .26, .16, POST); for (const k of [-1, 1]) box(p, mid + k * w / 4, h + .55, w / 2, .12, .1, POST, -k * .1); }
        for (const p of [a - .05, b + .05]) for (let i = 0; i < 4; i++) at(band, p, v0 + (i + .5) * w / 4, h + .35, w / 4, 1, .1, null);
        for (let i = 0; i < n; i++) at(skin('clad', () => cladding(sheet)), a + (i + .5) * len / n, v0 - .05, (h + LOW) / 2, .14, h - LOW, len / n + .01, 0x8f9698);
        for (let i = 1; i < n; i += 2) for (const v of [-7.2, -2]) at(light, a + i * len / n, v, h - .1, .16, .06, 1.4, 0xfff2cf);
      },
      // 停在側線上的車：coach 湖水綠頂的敞篷客車、cane 橘色蔗車、loco 黃色柴油機車。list 是 [沿線, 橫向, 相對本線的弧度]
      cars(kind, list) {
        for (const [u, v, a] of list) {
          const f = frame(u, v, a);
          for (const k of [-1.35, 1.35]) { for (const e of [-.24, .24]) f(solid, k + e, 0, .2, .8, .42, .4, 0x2c2b29); f(solid, k, 0, .4, 1.1, .12, 1.2, 0x3a3835); }
          if (kind === 'coach') {
            f(solid, 0, 0, .6, 1.8, .16, 5, 0x35524f); f(solid, 0, 0, 2.42, 1.95, .1, 5.2, 0x5fb8ab); f(solid, 0, 0, 2.5, 1.3, .1, 5.1, 0x74c6b9);
            for (const k of [-.86, .86]) { f(solid, 0, k, 1.02, .05, .66, 5, 0x3f8f86); for (const x of [-2.44, -.82, .82, 2.44]) f(solid, x, k, 1.5, .08, 1.8, .08, 0xe6e7e2); }
            for (let x = -1.9; x < 2; x += .95) f(solid, x, 0, .98, 1.5, .5, .34, 0xa5825a);
          } else if (kind === 'loco') {
            const Y = 0xd9a02a, D = 0x2b2f31;
            f(solid, 0, 0, .66, 1.7, .3, 4.6, D); f(solid, .75, 0, 1.4, 1.35, 1.15, 2.9, Y); f(solid, .75, 0, 2, 1.1, .08, 2.7, 0xb98622);
            f(solid, -1.45, 0, 1.3, 1.6, .95, 1.5, Y); f(solid, -1.45, 0, 2.62, 1.75, .1, 1.7, 0xe6ded0); f(solid, -1.45, 0, 2.1, 1.5, .62, 1.4, 0x33424a);
            for (const x of [-2.18, -.72]) for (const k of [-.76, .76]) f(solid, x, k, 2.15, .1, .85, .1, Y);
            for (const x of [-.2, .5, 1.2]) for (const k of [-.69, .69]) f(solid, x, k, 1.45, .03, .6, .5, D);
            f(solid, 2.22, 0, 1.45, .9, .7, .05, D); f(solid, 2.33, 0, .6, 1.7, .5, .08, 0x9c3a2a);
          } else {
            f(solid, 0, 0, .56, 1.5, .16, 4.7, 0xb5651f);
            for (const x of [-2.3, 2.3]) { for (const k of [-.72, 0, .72]) f(solid, x, k, 1.25, .08, 1.3, .08, 0xd97b26); for (const y of [.95, 1.5, 1.9]) f(solid, x, 0, y, 1.5, .08, .06, 0xd97b26); }
            for (const x of [-.8, .8]) for (const k of [-.74, .74]) f(solid, x, k, 1.2, .07, 1.2, .07, 0xd97b26);
          }
        }
      },
      // 矮鐵柱與兩條鐵絲
      wire(a, b, v) { const n = Math.round((b - a) / 2.4), step = (b - a) / n; for (let i = 0; i <= n; i++) box(a + i * step, v, .32, .08, 1.25, .08, 0x6e7476); for (let i = 0; i < n; i++) for (const y of [.5, .85]) box(a + (i + .5) * step, v, y, .02, .02, step, 0x8d9396); },
      // 一排開著花的九重葛盆栽
      pots(a, b, v) { for (let u = a, i = 0; u <= b; u += 3.4, i++) { box(u, v, .1, .62, .56, .62, 0x7a4632); for (const [p, q, y, w] of [[-.35, .1, .75, .8], [.3, -.15, .95, .9], [0, .1, 1.35, .75], [.1, .3, .7, .7]]) at(solid, u + p, v + q, y, w, w * .7, w, i % 3 ? 0xb8327a : 0xc4502f, 0, 0, .5); box(u, v, .6, .9, .5, .9, 0x3f6b35); } },
      // 草地上成排停放、生鏽的蔗車：底架、兩側圍板與兩端，上面沒有蓋。圍板高度為推估
      heap(a, b, v0, v1) {
        for (let v = v0, j = 0; v <= v1; v += 2.7, j++) for (let u = a + j % 2 * 1.7; u < b; u += 4.9) { const c = [0x54403a, 0x4a3b35, 0x5d4638][(j * 7 + Math.round(u)) % 3 | 0] || 0x54403a; box(u, v, .22, 1.5, .16, 4.3, c); for (const k of [-1.25, 1.25]) box(u + k, v, -.12, .9, .52, .8, 0x2f2b29); for (const k of [-.74, .74]) { box(u, v + k, .85, .05, .5, 4.3, c); box(u, v + k, 1.42, .07, .1, 4.3, c); for (const p of [-2.1, -.7, .7, 2.1]) box(u + p, v + k, .9, .08, 1.2, .08, 0x3b302c); } for (const k of [-2.13, 2.13]) box(u + k, v, .88, 1.46, 1.1, .05, c); }
      },
      apron(a, b, v0, v1) {
        const w = v1 - v0, v = (v0 + v1) / 2, tile = Array.from({ length: Math.ceil(w / 1.7) }, () => lit(top)), n = Math.ceil((b - a) / 1.7), step = (b - a) / n;
        for (let i = 0; i < n; i++) tile.forEach((m, k) => at(m, a + (i + .5) * step, v0 + (k + .5) * w / tile.length, -.09, w / tile.length + .004, .12, step + .03, null));
        for (let u = a + 1; u < b; u += 2) box(u, v, -.55, w, .8, 2.04, STONE);
        for (let u = a + 1; u < b; u += 2) box(u, v1 + .06, -.05, .14, .2, 2.04, STONE);
      },
      line(a, b, v) { for (let u = a + .5; u < b; u++) box(u, v, -.026, .16, .012, 1.02, 0xe0702f); },
      // 兩坡屋頂，屋脊沿著軌道
      shed(a, b, v0, v1) {
        const mid = (v0 + v1) / 2, half = (v1 - v0) / 2, h = 2.7, rise = 1.05, tilt = Math.atan2(rise, half), slope = Math.hypot(rise, half), u = (a + b) / 2, len = b - a;
        for (const k of [-1, 1]) {
          box(u, mid + k * half / 2, h + rise / 2, slope + .06, .09, len, BEAM, -k * tilt);
          for (let j = 0; j < Math.round(len / .3); j++) box(a + .15 + j * .3, mid + k * half / 2, h + rise / 2 + .1, slope + .16, .09, .24, j % 2 ? TILE : 0x9a4136, -k * tilt);
          box(u, mid + k * half, h + .02, .1, .2, len + .1, WOOD);
          box(u, mid + k * (half - .6), h - .02, .16, .2, len - .3, WOOD);
          for (let p = a + .5; p <= b - .4; p += (len - 1) / 2) {
            box(p, mid + k * (half - .6), h / 2, .2, h, .2, WOOD);
            box(p, mid + k * (half - .6), .12, .32, .26, .32, STONE);
            box(p, mid + k * (half - 1.05), h - .42, .1, .1, .1, BEAM);
            box(p, mid + k * (half - 1), h - .34, 1, .1, .1, WOOD, k * .75);
          }
        }
        box(u, mid, h + rise + .16, .3, .14, len + .1, 0x8d3b31);
        for (let p = a + .5; p <= b - .4; p += (len - 1) / 2) { box(p, mid, h - .02, 2 * half - 1, .18, .16, WOOD); box(p, mid, h + rise / 2, .12, rise, .12, WOOD); }
        at(light, u, mid, h - .16, .16, .06, 1.2, 0xfff2cf);
      },
      bench(u, v, y = 0) {
        for (const k of [-.17, 0, .17]) box(u, v + k, y + .43, .14, .05, 1.8, 0xa5825a);
        for (const k of [.62, .8]) box(u, v + (y ? -.27 : .27), y + k, .05, .13, 1.8, 0xa5825a);
        for (const k of [-.7, .7]) box(u + k, v, y + .2, .4, .42, .09, IRON);
      },
      lamp(u, v, y = 0) {
        box(u, v, y + .15, .22, .36, .22, IRON); box(u, v, y + 1.6, .09, 3.2, .09, IRON); box(u, v, y + 3.62, .34, .06, .34, IRON);
        at(light, u, v, y + 3.42, .22, .32, .22, 0xfff2cf);
      },
      // 左側的窄月台：石板面、軌道側一條收邊與黃線。w 是外緣離軌道中心多遠
      platform(a, b, w, h) {
        const n = Math.ceil((b - a) / 1.7), step = (b - a) / n, mid = (1.18 + w) / 2;
        for (let i = 0; i < n; i++) at(slab, a + (i + .5) * step, -mid, h - .06, w - 1.18, .12, step + .02, null);
        for (let u = a + 1; u < b; u += 2) { box(u, -mid, h / 2 - .5, w - 1.2, h + .88, 2.04, STONE); box(u, -1.24, h + .004, .14, .02, 2.04, 0xc9c2b2); box(u, -1.62, h + .006, .12, .014, 2.04, 0xe0b23a); }
      },
      // 單斜鋼棚，靠軌道那一側比較高
      canopy(a, b, v0, v1, h, rise) {
        const len = b - a, u = (a + b) / 2, mid = (v0 + v1) / 2, w = v1 - v0, tilt = Math.atan2(rise, w), slope = Math.hypot(rise, w), ROOF = 0x3b4247;
        box(u, -mid, h + rise / 2, slope, .07, len, ROOF, tilt);
        for (let k = a + .35; k < b; k += .7) box(k, -mid, h + rise / 2 + .055, slope, .04, .06, 0x4a5258, tilt);
        box(u, -v0, h + rise - .06, .08, .2, len + .04, 0x596268); box(u, -v1, h - .06, .08, .2, len + .04, 0x596268);
        for (let k = a + .3; k <= b; k += (len - .6) / 4) {
          for (const v of [v0 + .5, v1 - .5]) { const top = h + rise * (v1 - v) / w; box(k, -v, (top - .62) / 2, .13, top + .62, .13, 0x596268); }
          box(k, -mid, h + rise / 2 - .12, slope - .2, .14, .08, 0x596268, tilt);
        }
        for (const k of [.25, .75]) at(light, a + k * len, -mid, h + rise / 2 - .2, .16, .06, 1.2, 0xfff2cf);
      },
      fence(a, b, v, y) {
        for (const k of [.14, 1.02]) box((a + b) / 2, v, y + k, .05, .05, b - a, 0x2f9aa2);
        for (let u = a; u <= b + .01; u += 1.8) box(u, v, y + .53, .07, 1.06, .07, 0x2a8c94);
        for (let u = a + .3; u < b; u += .3) box(u, v, y + .58, .02, .86, .02, 0x2f9aa2);
      },
      // 站名牌立在軌道邊，兩面都有字。low：地面比軌頂低多少
      sign(u, v, low = 0) {
        for (const k of [-.86, .86]) box(u + k, v, (2.02 - low) / 2, .09, 2.02 + low, .09, FRAME);
        box(u, v, 1.5, .05, 1.02, 1.94, FRAME);
        at(face, u, v, 1.5, .066, .93, 1.86, null);
      },
      // 遮光網：平頂、外圈垂下來的網牆、細鐵柱。沿線每 6 公尺一條
      nets() {
        const wall = lit(mesh(sheet)), STEP = 6, TOP = 2.9;
        for (const ring of NETS) {
          const span = u => { const v = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (p[0] <= u !== q[0] <= u) v.push(p[1] + (u - p[0]) / (q[0] - p[0]) * (q[1] - p[1])); }); return v.sort((p, q) => p - q); };
          const from = Math.min(...ring.map(p => p[0])), to = Math.max(...ring.map(p => p[0])), n = Math.round((to - from) / STEP), step = (to - from) / n;
          for (let i = 0; i < n; i++) {
            const u = from + (i + .5) * step, v = span(u);
            for (let j = 0; j + 1 < v.length; j += 2) {
              const [p, q] = [v[j], v[j + 1]], w = q - p, near = Math.abs(p) < Math.abs(q) ? p : q, away = near === p ? 1 : -1;
              if (w < 2) continue;
              box(u, (p + q) / 2, TOP, w, .03, step + .02, i % 3 ? 0x262b2c : 0x2d3334);
              for (const e of [p, q]) { at(wall, u, e, TOP / 2 - .5, .03, TOP + 1, step + .01, null); box(u - step / 2, e, TOP / 2 - .4, .06, TOP + .9, .06, 0x8d9698); }
              for (let k = 6; k < Math.min(w, 38); k += 6) box(u - step / 2, near + away * k, TOP / 2 - .4, .05, TOP + .9, .05, 0x7d8688);
            }
            // 頭尾兩端的網牆
            for (const [k, side] of [[from, -1], [to, 1]]) if (i === (side < 0 ? 0 : n - 1)) for (let j = 0; j + 1 < v.length; j += 2) for (let x = v[j]; x < v[j + 1]; x += 6) at(wall, k, Math.min(x + 3, v[j + 1]), TOP / 2 - .5, Math.min(6, v[j + 1] - x), TOP + 1, .03, null);
          }
        }
      },
      // 高捷高架與橋頭糖廠站：兩條單軌橋各自一排橋柱，站體夾在中間
      viaduct() {
        const DECK = 0xb9b6ac, WALL = 0xc9c6bc, PIER = 0xaeaba1, LOW = -2;
        const far = (mat, u, v, y, w, h, len, color, roll = 0, yaw = 0) => put(mat, s, v * dir * side, y - end.h, w, h, len, color, roll * dir * side, yaw, 0, dir * u);
        METRO.forEach((line, k) => {
          const pos = u => { let i = 1; while (i < line.length - 1 && line[i][0] < u) i++; const [p, q] = [line[i - 1], line[i]], t = (u - p[0]) / (q[0] - p[0]); return [p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2]), Math.atan2(q[1] - p[1], q[0] - p[0])]; };
          for (let u = line[0][0]; u < line.at(-1)[0] - 6; u += 6) {
            const m = u + 3, [v, y, a] = pos(m), turn = -a, len = 6.04;
            far(solid, m, v, y - .55, 4.7, .5, len, DECK, 0, turn); far(solid, m, v, y - 1.35, 2.3, 1.2, len, PIER, 0, turn);
            for (const e of [-1, 1]) far(solid, m, v + e * 2.3, y + .05, .18, 1.1, len, WALL, 0, turn);
            for (const e of [-.72, .72]) far(solid, m, v + e, y - .09, .075, .15, len, 0x7c7067, 0, turn);
          }
          // 橋柱每 30 公尺一支。軌道從橋下斜穿過去的那一段，跨到兩側不擋路
          for (let u = -410 + k * 4; u < line.at(-1)[0]; u += 30) {
            const [v, y] = pos(u), own = track(u), clear = Math.abs(v - own);
            if (clear < 3) continue;
            far(solid, u, v, (y - 2.6 + LOW) / 2, 1.5, y - 2.6 - LOW, 1.7, PIER); far(solid, u, v, y - 2.25, 3.4, .7, 1.9, PIER);
          }
        });
        // 站體：島式月台、兩側玻璃牆、灰白弧頂。輪廓照航照，立面為推估
        const glass = lit(glazing(sheet)), roof = lit(ribs(sheet)), a = 12, b = 154, len = b - a, mid = (a + b) / 2, v0 = 1.2, v1 = 23, c = (v0 + v1) / 2, half = (v1 - v0) / 2, y = 7.6, n = 24;
        far(solid, mid, c, y - .1, 10, 1, len, 0xc6c2b6);
        for (const v of [v0, v1]) for (let i = 0; i < n; i++) far(glass, a + (i + .5) * len / n, v, y + 2.4, .16, 4.2, len / n + .01, null);
        for (const u of [a, b]) for (let j = 0; j < 9; j++) { const x = v0 + (j + .5) * (v1 - v0) / 9; far(solid, u, x, y + 5.2, (v1 - v0) / 9 + .01, .5 + 2.2 * Math.sin(Math.PI * (j + .5) / 9), .14, 0xd2d5d2); }
        for (let j = 0; j < 9; j++) {
          const P = t => [c - (half + .9) * Math.cos(t), y + 4.6 + 2.6 * Math.sin(t)], [x, h] = P(Math.PI * j / 9), [X, H] = P(Math.PI * (j + 1) / 9);
          for (let i = 0; i < n; i++) far(roof, a + (i + .5) * len / n, (x + X) / 2, (h + H) / 2, Math.hypot(X - x, H - h) + .06, .12, len / n + .01, 0xb7c4c9, Math.atan2(H - h, X - x));
        }
        for (const v of [v0 - .7, v1 + .7]) far(solid, mid, v, y + 4.5, .2, .34, len + .3, 0xdedad0);
        // 橋下的穿堂與出入口
        far(solid, mid, c + 1.4, 1.5, 10, 6.6, len - 40, 0xd0ccc0);
        for (let i = 0; i < 16; i++) far(solid, a + 24 + i * (len - 48) / 15, c - 3.64, 1.9, .06, 2.2, 3.6, 0x5f7f88);
        for (let u = a + 8; u < b; u += 21) for (const v of [v0 + 2.2, v1 - 2.2]) far(solid, u, v, 2.4, 1, 8.8, 1, PIER);
      },
      mill(origin) {
        const wall = lit(cladding(sheet)), roof = lit(ribs(sheet)), LOW = -1.2;
        // 整座廠區用同一個原點與方向，不跟著軌道彎
        const far = (mat, k, v, y, w, h, len, color, roll = 0, yaw = 0) => put(mat, s + dir * origin, v * dir * side, y - end.h, w, h, len, color, roll * dir * side, yaw, 0, dir * k);
        const gable = (a, b, v0, v1, eave, rise, bays, paint, top) => {
          const len = b - a, mid = (a + b) / 2, w = (v1 - v0) / bays, n = Math.max(1, Math.round(len / 6)), m = Math.max(1, Math.round((v1 - v0) / 6)), h = eave - LOW, y = (eave + LOW) / 2;
          for (const v of [v0, v1]) for (let i = 0; i < n; i++) far(wall, a + (i + .5) * len / n, v, y, .16, h, len / n, paint);
          for (const k of [a, b]) for (let i = 0; i < m; i++) far(wall, k, v0 + (i + .5) * (v1 - v0) / m, y, .16, h, (v1 - v0) / m, paint, 0, Math.PI / 2);
          for (let i = 0; i < bays; i++) {
            const c = v0 + (i + .5) * w, tilt = Math.atan2(rise, w / 2), slope = Math.hypot(rise, w / 2) + .2;
            for (const k of [-1, 1]) for (let j = 0; j < n; j++) far(roof, a + (j + .5) * len / n, c + k * w / 4, eave + rise / 2, slope, .12, len / n + .01, top, -k * tilt);
            // 山牆：屋頂下斜著貼兩片，下半截藏在牆裡
            const d = rise * Math.cos(tilt);
            for (const e of [a, b]) for (const k of [-1, 1]) far(solid, e, c + k * (w / 4 - Math.sin(tilt) * d / 2), eave + rise / 2 - Math.cos(tilt) * d / 2, slope - .2, d, .15, paint, -k * tilt);
            far(solid, mid, c, eave + rise + .1, .5, .16, len + .3, top);
            for (let j = 1; j < n; j += 2) far(solid, a + (j + .5) * len / n, c, eave + rise + .42, .8, .6, 1.4, 0x8d9088);
          }
        };
        // 圓拱：半橢圓切成十段
        const arch = (a, b, v0, v1, eave, rise, paint) => {
          const len = b - a, mid = (a + b) / 2, c = (v0 + v1) / 2, r = (v1 - v0) / 2, h = eave - LOW, P = t => [c - r * Math.cos(t), eave + rise * Math.sin(t)], n = Math.round(len / 5);
          for (const v of [v0, v1]) for (let i = 0; i < n; i++) far(roof, a + (i + .5) * len / n, v, (eave + LOW) / 2, .16, h, len / n + .01, paint);
          for (const k of [a, b]) { far(solid, k, c, (eave + LOW) / 2, 2 * r, h, .16, paint); for (let j = 0; j < 8; j++) far(solid, k, c, eave + (j + .5) * rise / 8, 2 * r * Math.sqrt(1 - ((j + .5) / 8) ** 2), rise / 8 + .01, .16, paint); }
          for (let j = 0; j < 10; j++) {
            const [x, y] = P(Math.PI * j / 10), [X, Y] = P(Math.PI * (j + 1) / 10);
            for (let i = 0; i < n; i++) far(roof, a + (i + .5) * len / n, (x + X) / 2, (y + Y) / 2, Math.hypot(X - x, Y - y) + .06, .12, len / n + .01, paint, Math.atan2(Y - y, X - x));
          }
          for (const k of [.2, .5, .8]) far(solid, a + k * len, c, eave + rise + .3, .9, .6, .9, 0x77736a);
          for (const k of [a, b]) far(solid, k, c, 1.5, 3.4, 3, .24, 0x7b8a86);
        };
        // 十四片圍成一圈
        const round = (k, v, r, y0, y1, paint) => { for (let j = 0; j < 14; j++) { const t = j * Math.PI / 7; far(solid, k + r * Math.cos(t), v + r * Math.sin(t), (y0 + y1) / 2, 2 * r * Math.tan(Math.PI / 14) + .02, y1 - y0, .12, paint, 0, -t * dir * side); } };
        const stack = (k, v, r, h) => { for (let i = 0; i < 8; i++) round(k, v, r * (1.35 - .45 * i / 7), LOW + (h - LOW) * i / 8, LOW + (h - LOW) * (i + 1) / 8, 0xb7afa2); round(k, v, r, h - .5, h + .15, 0x8f877b); };
        const tank = (k, v, r, h) => { round(k, v, r, LOW, h, 0x98a09c); far(solid, k, v, h - .3, 1.4 * r, .1, 1.4 * r, 0x6a7270); round(k, v, r * 1.06, h - .25, h, 0x7d8683); };
        for (const [kind, ...a] of MILL) ({ gable, arch, stack, tank })[kind](...a);
      },
    };
    const top = paving(sheet), slab = lit(top), face = flat(board(sheet, spec, near));
    // 本線的軌道在終點站直角座標裡的橫向位置，橋柱用來避開軌道
    const track = u => { const m = Math.max(0, Math.min(trip.length, s + dir * u)), p = trip.at(m), o = trip.at(s), h = trip.angle(s); return ((p.x - o.x) * Math.cos(h) - (p.z - o.z) * Math.sin(h)) * dir; };
    for (const [kind, ...a] of PARTS[spec.name] ?? []) make[kind](...a);
    info.form = '糖鐵'; info.panels = 1;
  };
})();
