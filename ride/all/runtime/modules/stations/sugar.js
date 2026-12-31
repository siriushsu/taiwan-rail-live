// 糖鐵的車站。場景包蓋站時（路線代號 tsc-）改叫這裡，尺寸跟地圖上的同一份。
// u：沿線公尺，往路線的 b 端為正；v：離軌道中心，往 a 方向的右手邊為正。高度從軌頂算
(() => {
  'use strict';
  const WOOD = 0x6b3527, BEAM = 0x8a5a32, TILE = 0xa5483a, IRON = 0x3d4a46, STONE = 0x9c8f80, FRAME = 0x4c5256;
  const PARTS = {
    // 磚鋪面跟軌面齊平，沒有高起的月台；軌道旁一條橘線、紅褐色木棚
    '溪湖': [['apron', -40, 34, 1.18, 5.4], ['line', -40, 34, 1.42], ['shed', 5, 12, 3, 7.2], ['bench', 7, 6.2], ['bench', 10, 6.2],
      ['lamp', -32, 5], ['lamp', -18, 5], ['lamp', 20, 5], ['lamp', 32, 5], ['sign', -6, 4.6], ['sign', 24, 4.6], ['mill', 94]],
    // 單線折返點，田邊只有一面站名牌
    '草埔': [['sign', 0, -2.1, .5]],
  };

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
  function ribs(sheet) {
    return sheet(256, 128, (c, box) => {
      box(0, 0, 256, 128, '#e6e4dc');
      for (let x = 0; x < 256; x += 16) { box(x, 0, 4, 128, '#b9b7ae'); box(x + 4, 0, 2, 128, '#fbf9f1'); }
      for (let x = 0; x < 256; x += 37) box(x, 0, 9, 128, '#8b6f5a18');
    });
  }

  window.sugarStation = ({ put, solid, light, sheet, lit, flat, trip, end, spec, near, info }) => {
    const dir = trip.id.endsWith('-b') ? -1 : 1, { s, side } = end;
    // put 的橫向以月台那一側為正、斜度跟著翻
    const at = (mat, u, v, y, w, h, len, color, roll = 0) => put(mat, s + dir * u, v * dir * side, y, w, h, len, color, roll * dir * side);
    const box = (...a) => at(solid, ...a);
    const make = {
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
      bench(u, v) {
        for (const k of [-.17, 0, .17]) box(u, v + k, .43, .14, .05, 1.8, 0xa5825a);
        for (const k of [.62, .8]) box(u, v + .27, k, .05, .13, 1.8, 0xa5825a);
        for (const k of [-.7, .7]) box(u + k, v, .2, .4, .42, .09, IRON);
      },
      lamp(u, v) {
        box(u, v, .15, .22, .36, .22, IRON); box(u, v, 1.6, .09, 3.2, .09, IRON); box(u, v, 3.62, .34, .06, .34, IRON);
        at(light, u, v, 3.42, .22, .32, .22, 0xfff2cf);
      },
      // 站名牌立在軌道邊，兩面都有字。low：地面比軌頂低多少
      sign(u, v, low = 0) {
        for (const k of [-.86, .86]) box(u + k, v, (2.02 - low) / 2, .09, 2.02 + low, .09, FRAME);
        box(u, v, 1.5, .05, 1.02, 1.94, FRAME);
        at(face, u, v, 1.5, .066, .93, 1.86, null);
      },
      mill(origin) {
        const wall = lit(cladding(sheet)), roof = lit(ribs(sheet)), LOW = -1.2;
        // 整座廠區用同一個原點與方向，不跟著軌道彎
        const far = (mat, k, v, y, w, h, len, color, roll = 0, yaw = 0) => put(mat, s + dir * origin, v * dir * side, y, w, h, len, color, roll * dir * side, yaw, 0, dir * k);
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
    const top = paving(sheet), face = flat(board(sheet, spec, near));
    for (const [kind, ...a] of PARTS[spec.name] ?? []) make[kind](...a);
    info.form = '糖鐵'; info.panels = 1;
  };
})();
