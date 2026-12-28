// 退役與通勤的臺鐵電聯車：EMU100、EMU200、EMU300、EMU400、EMU600、EMU1200。車身沿用電聯車那一套（shape137），這裡給塗裝、門窗位置、車頭那一面，和貼在車身外面的立體件。
// 節數、車長、集電弓在哪一節照公開諸元，分色與燈具照實車照片量。不畫鐵路公司的標誌。
import { openings } from '../../fleet/c137/fleet.mjs';
import { shape137, outline } from '../../fleet/c137/shape137.mjs';
const { max, min, abs } = Math, sides = [-1, 1]; export const INK = '#12191d'; const SNOW = '#eeeeea', LINEN = '#f4f6f4';
export const twice = (c, f) => { for (const s of [0, 1]) { c.save(); if (s) { c.translate(458, 0); c.scale(-1, 1); } f(s); c.restore(); } };
const wide = c => { const P = outline(c); return y => { for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, x] = P[i - 1], [b, u] = P[i]; return x + (u - x) * max(0, (y - a) / (b - a)); } return 0; }; };
// 貼在側牆外的色塊：由下到上切成薄片，edge(y) 給 [後緣, 前緣]
export const patch = (g, c, s, lo, hi, edge, color, lift = .008) => { const X = wide(c), cuts = [...new Set([lo, ...outline(c).map(p => p[0]).filter(y => y > lo + .01 && y < hi - .01), ...Array.from({ length: 7 }, (_, i) => lo + (hi - lo) * i / 7), hi])].sort((a, b) => a - b); for (let i = 1; i < cuts.length; i++) { const [a, b] = [cuts[i - 1], cuts[i]], [p, q] = edge(a), [t, u] = edge(b), A = s * (X(a) + lift), B = s * (X(b) + lift); if (max(q - p, u - t) > .004) g.face([B, b, t], [B, b, max(t, u)], [A, a, max(p, q)], [A, a, p], color, 10, null, [s, 0, 0]); } };
// 門板上的色帶：貼圖不會反光，斜看會跟車身的漆差很多，所以用同一種漆再畫一次。rows 是 [下緣, 上緣, 顏色]，leaves 幾片門板
const doorPaint = (g, c, rows, leaves) => { const { doors, dw } = openings(c), w = dw / leaves; for (const s of sides) for (const z of doors) for (let i = 0; i < leaves; i++) for (const [a, b, col] of rows) patch(g, c, s, a, b, () => [z - dw / 2 + w * i + .02, z - dw / 2 + w * (i + 1) - .02], col, .018); };
// 車身照原本的畫，外面再加自己的。每四節一組的車，尾車整節轉半圈，加上去的也要跟著轉
export const plus = more => (g, c, fine, low) => { shape137(g, { ...c, build: null }, fine, low); const from = g.p.length; if (!fine) more(g, c, low); if (c.id === 'emu500' && c.i % 4 === 3 && !c.last) for (let j = from; j < g.p.length; j += 3) for (const a of [j, j + 2]) { g.p[a] *= -1; g.n[a] *= -1; } };
const hazard = (rect, path, y, base, dark = '#1d2225') => { rect(0, y, 458, 528 - y, 0, base); const h = 528 - y; for (let x = -h; x < 229; x += 52) { path(dark, `M${x} 528 L${x + h} ${y} H${x + h + 26} L${x + 26} 528Z`); path(dark, `M${458 - x} 528 L${458 - x - h} ${y} H${458 - x - h - 26} L${432 - x} 528Z`); } };

// ── EMU600：藍面、銀色厚框的貫通道，車側是不鏽鋼壓條配藍白帶 ──
const BLUE = '#2a5cb4', SILVER = '#c9ced0', BARK = '#8b7263';
const blueFace = (c, p, dest, { rect, text, path, circle, frame, lamp, bolt }) => {
  rect(0, 0, 458, 528, 0, BLUE);
  twice(c, s => {
    frame(24, 104, 122, 172, 16); path('#0b1016', 'M62 270 L72 266 L126 196', false, 4);
    for (const y of [316, 334]) path(LINEN, `M0 ${y} H92 L118 ${y + 26} V${y + 96}`, false, 8);
    circle(64, 392, 25, SILVER); circle(64, 392, 20, '#1b2b48'); circle(64, 392, 14, '#b23329'); circle(59, 387, 4, '#e98a7c'); rect(12, 90, 40, 13, 2, LINEN); bolt(130, 300); bolt(18, 300);
  });
  rect(146, 62, 166, 418, 9, SILVER, 2, '#7d868a'); rect(168, 88, 122, 390, 5, '#1c2f55'); rect(180, 96, 98, 380, 5, BLUE, 2, '#1f468c'); frame(192, 112, 74, 160, 12); rect(200, 316, 58, 34, 12, LINEN); circle(268, 330, 4, SILVER);
  rect(166, 12, 126, 54, 20, '#2a3238'); for (const x of [203, 255]) lamp(x, 40, 16);
  rect(40, 116, 66, 26, 4, '#0a1116'); p.sign = [73, 129, 66, 26]; text(dest, 73, 129, 18, '#ffb24d', 60, 600); hazard(rect, path, 482, '#e4bd36');
};
const LINES = [[1.725, .075, BLUE], [1.672, .03, LINEN], [1.617, .08, BLUE], [1.56, .03, LINEN]];
const emu600 = p => ({ band: BLUE, accent: BLUE, lid: BARK, belts: [[3.33, .1, BLUE], ...LINES], ...p.cab && { mask: blueFace, lamp: [203, 40, 16] }, build: plus((g, c, low) => {
    if (!low) doorPaint(g, c, LINES.map(([y, h, col]) => [y - h / 2, y + h / 2, col]), 2); if (!p.cab) return;
    const L = c.bodyLengthM / 2, r = L - c.nose, back = y => y > 1.9 ? .1 : y > 1.72 ? .1 + 1.5 * (1.9 - y) / .18 : max(0, 1.6 * (y - 1.04) / .68);
    for (const s of sides) { patch(g, c, s, 1.9, 3.38, () => [r - .1, r + .01], BLUE); patch(g, c, s, 1.05, 1.9, y => [r - back(y), r + .01], BLUE); for (let i = 0; i < 4; i++) { const y = 1.60 - i * .115; patch(g, c, s, y - .024, y + .024, v => [r - back(v) * .86 + .06, r + .012], LINEN, .012); } }
    // 貫通道的框突出車頭，兩根立柱、上緣與裡面的陰影
    for (const s of sides) g.box(s * .475, 2.1, L + .01, .1, 2.24, .2, SILVER, 1); g.box(0, 3.25, L + .01, 1.05, .1, .2, SILVER, 1); g.box(0, 1.0, L + .02, 1.05, .08, .24, '#4b5357', 1);
  }) });

// ── EMU100：橘面黃門、門框兩側的斜紋，額頭一個橢圓燈箱；米黃車身配靠車頂的一道橘線 ──
const RED = '#f0603a', OCHRE = '#c4842a', CREAM = '#e6d48e', YOLK = '#f2c433';
const orangeFace = (c, p, dest, { rect, text, path, circle, frame, lamp, bolt }) => {
  rect(0, 0, 458, 528, 0, RED); path(OCHRE, 'M0 0 H458 V88 Q229 34 0 88Z');
  twice(c, () => {
    for (const [y, h] of [[300, 22], [340, 22]]) path(YOLK, `M150 ${y} L0 ${y + 74} V${y + 74 + h} L150 ${y + h}Z`);
    rect(52, 104, 78, 134, 26, '#2a2320'); rect(58, 110, 66, 122, 21, '#141c22', 2, '#8b8f8c'); rect(64, 117, 54, 108, 16, '#fc00ee'); path('#0b1016', 'M70 232 L78 228 L112 168', false, 4);
    circle(74, 420, 22, '#d9d6cb'); circle(74, 420, 16, '#5b1a15'); circle(74, 420, 11, '#b23329'); circle(70, 416, 3.4, '#e98a7c'); bolt(22, 470); bolt(128, 470); rect(24, 250, 5, 150, 2, '#d9d6cb');
  });
  rect(148, 82, 162, 410, 26, '#2a2320'); rect(156, 90, 146, 398, 20, YOLK); rect(172, 104, 114, 384, 10, YOLK, 2.4, '#b98f1e'); rect(196, 120, 66, 124, 26, '#2a2320'); rect(202, 126, 54, 112, 21, '#fc00ee'); circle(276, 330, 5, '#d9d6cb'); rect(206, 262, 46, 6, 2, '#b98f1e');
  rect(172, 16, 114, 54, 27, '#2a2320'); rect(177, 21, 104, 44, 22, '#5b625f'); for (const x of [204, 254]) lamp(x, 43, 14);
  rect(0, 492, 458, 36, 0, '#20262a'); rect(206, 82, 46, 4, 0, '#2a2320'); p.sign = [229, 98, 70, 16]; text(dest, 229, 98, 13, '#2a2320', 66, 700);
};
// 摺疊門：兩片窄門板，上半各一扇小窗
const folding = (skin, line) => (c, p, name, { rect }, grad, glass, w, h) => { rect(0, 0, w, h, 0, INK); for (const a of [0, w / 2]) { rect(a + 3, 3, w / 2 - 5, h - 6, 3, skin, 1.6, line); rect(a + 18, 26, w / 2 - 36, 142, 12, '#59646a'); rect(a + 21, 29, w / 2 - 42, 136, 10, INK); rect(a + 27, 35, w / 2 - 54, 124, 7, glass); rect(a + 14, 206, w / 2 - 28, 118, 4, null, 1.6, line); } rect(w / 2 + 8, 184, 5, 60, 2, '#8f979b'); };
// 一排同寬的大窗，前後留給車門與駕駛室
const row = (a, b, n, w) => Array.from({ length: n }, (_, i) => ({ z: a + (b - a) * (i + .5) / n, w }));
const emu100 = p => { const cab = p.i === 0 || p.last, ep = p.i === 0, nose = cab ? .3 : 0, bodyLengthM = 19.84, L = bodyLengthM / 2, r = L - nose; return { id: 'emu100', local: false, plain: true, cab, cabEnd: cab ? 1 : 0, nose, lengthM: 20.36, bodyLengthM, height: ep ? 4.17 : 3.86, pantograph: ep, nd: 1, nw: 7, skin: CREAM, band: OCHRE, accent: OCHRE, lid: '#5f6568', belts: [[3.04, .1, OCHRE]],
  paneY: 2.42, windowH: .8, cabW: .72, cabT: .74, cabY: 2.42, round: .1, leaf: folding(CREAM, '#a99a5f'), open: () => ({ doors: [-L + .98], dw: .86, r, glass: row(-L + 1.65, r - (cab ? 1.55 : .4), cab ? 7 : 8, 1.62), tall: [] }),
  ...cab && { mask: orangeFace, lamp: [204, 43, 14], build: plus((g, c, low) => {
    // 淺黃的柵狀排障器，左右往後收
    const y0 = .2, y1 = .74; for (let i = -6; i <= 6; i++) { const x = i * .125, z = L + .16 - .028 * abs(i); g.box(x, (y0 + y1) / 2, z, .05, y1 - y0, .04, '#ead27a', 10); }
    for (const y of [y0 + .03, y1]) for (const s of sides) g.face([0, y + .04, L + .185], [s * .8, y + .04, L + .01], [s * .8, y - .04, L + .01], [0, y - .04, L + .185], '#ead27a', 10, null, [0, 0, 1]);
    for (const s of sides) g.box(s * .6, .82, L - .2, .1, .16, .7, '#3a4144', 1); }) } }; };

// ── EMU1200：白色圓頭、整片黑框大窗，窗下四道橘線；車側下半深紅，駕駛室後面一道橘斜線 ──
const CRIMSON = '#b8323f', CORAL = '#ee6a3c';
const whiteFace = (c, p, dest, { rect, text, path, circle, lamp, bolt }, grad) => {
  rect(0, 0, 458, 528, 0, grad(c, [0, 0], [0, 500], [SNOW, SNOW, '#e4e5e2']));
  rect(186, 34, 86, 40, 20, '#2b3338'); for (const x of [210, 248]) lamp(x, 54, 11);
  rect(52, 108, 354, 182, 34, INK, 2.5, '#6b7478'); rect(66, 122, 326, 154, 24, '#fc00ee'); rect(228, 122, 2.5, 154, 0, '#1c2429'); twice(c, () => path('#0b1016', 'M96 282 L108 276 L206 226', false, 4.5));
  for (const y of [306, 328, 398, 420]) rect(0, y, 458, 12, 0, CORAL); twice(c, () => { rect(14, 346, 122, 50, 24, '#14191c', 2, '#59646a'); lamp(104, 371, 15); circle(50, 371, 17, '#cfd3d2'); circle(50, 371, 13, '#5b1a15'); circle(50, 371, 8, '#b5362f'); });
  rect(80, 130, 104, 24, 4, '#0a1116'); p.sign = [132, 142, 104, 24]; text(dest, 132, 142, 17, '#7fd8b4', 96, 600);
  hazard(rect, path, 448, '#eba02d'); path('#1b2125', 'M168 528 L182 462 Q184 452 196 452 H262 Q274 452 276 462 L290 528Z'); rect(0, 440, 458, 9, 0, SNOW);
};
// 單片車門：上白下紅，中間一扇直的圓角窗
const single = (c, p, name, { rect }, grad, glass, w, h) => { rect(0, 0, w, h, 0, INK); rect(3, 3, w - 6, h - 6, 3, SNOW, 1.6, '#9aa1a0'); rect(3, h * (1 - (1.56 - p.base) / 1.886), w - 6, h, 0, CRIMSON); rect(62, 42, w - 124, 150, 26, '#59646a'); rect(66, 46, w - 132, 142, 23, INK); rect(74, 54, w - 148, 126, 17, glass); rect(w - 36, 214, 12, 46, 5, '#8f979b'); rect(3, h - 9, w - 6, 5, 0, '#8f979b'); };
const emu1200 = p => { const cab = p.i === 0 || p.last, ep = p.i % 3 === 1, nose = cab ? .62 : 0, bodyLengthM = 19.6, L = bodyLengthM / 2, r = L - nose; return { id: 'emu1200', style: cab ? 'smile' : p.style, local: false, plain: true, cab, cabEnd: cab ? 1 : 0, nose, lengthM: 20.1, bodyLengthM, height: ep ? 4.17 : 3.88, pantograph: ep, nd: 2, nw: 7, skin: SNOW, band: CRIMSON, accent: CORAL, lid: '#6b7174', belts: [[1.25, .62, CRIMSON], [3.2, .1, CORAL]],
  paneY: 2.36, windowH: .86, cabW: .74, cabT: .66, cabY: 2.52, round: .12, leaf: single, open: () => { const a = -L + .82, b = cab ? r - 2.0 : L - .82; return { doors: [a, b], dw: .8, r, glass: row(a + .56, b - .56, 7, cab ? 1.72 : 1.92), tall: [] }; },
  ...cab && { mask: whiteFace, lamp: [104, 371, 15] }, build: plus((g, c, low) => {
    doorPaint(g, c, [[p.base + .04, 1.56, CRIMSON]], 1); if (!cab) return;
    // 斜線往前往下，斜線前面是白底，車頭的橘線繞過來
    const back = y => r - 1.05 + (3.16 - y) * .34 - .22, slope = y => [back(y) - .17, back(y)];
    for (const s of sides) { patch(g, c, s, .97, 1.57, y => [back(y), r + .012], SNOW, .006); patch(g, c, s, 1.57, 3.15, slope, CORAL, .009); patch(g, c, s, .97, 1.57, slope, CORAL, .010);
      const F = c.floor, H = c.roof; for (const y of [312, 334, 404, 426]) { const v = H - y / 528 * (H - F); patch(g, c, s, v - .031, v + .031, e => [back(e) - .02, r + .014], CORAL, .011); }
      // 黃黑斜紋的裙板
      const hz = i => r - .72 + i * .12; for (let i = 0; i < 6; i++) patch(g, c, s, F + .01, F + .3, y => [hz(i) + (y - F) * .3, min(r + .013, hz(i + 1) + (y - F) * .3)], i % 2 ? '#1d2225' : '#eba02d', .013); }
  }) }; };
// ── EMU200、EMU300：車身上半淺石黃、下半淺棕，兩端各一塊淺米色往中間收尖；駕駛室黃底橘紅，兩道斜紋繞到正面 ──
const STONE = '#ecdf9e', BEIGE = '#d2bfa6', AMBER = '#f4bd28', FLAME = '#e4552f', BLACK = '#26211e';
const amberFace = K => (c, p, dest, { rect, text, path, circle, lamp, bolt }) => {
  const low = K.stripe, H = 528; rect(0, 0, 458, H, 0, AMBER); path(FLAME, `M0 0 H458 V${K.dome} Q229 ${K.dome - 62} 0 ${K.dome}Z`); rect(0, low, 458, H - low, 0, FLAME);
  twice(c, () => {
    path(AMBER, `M0 ${low} H60 L150 ${low + 46} H0Z`); path(FLAME, `M0 ${low + 2} H62 L150 ${low + 44} V${low + 66} L56 ${low + 24} H0Z`); path(AMBER, `M0 ${low + 24} H56 L150 ${low + 66} V${low + 90} L50 ${low + 46} H0Z`);
    const [x, y, w, h] = K.pane; rect(x - 6, y - 6, w + 12, h + 12, 20, BLACK); rect(x - 1, y - 1, w + 2, h + 2, 16, '#141c22', 2, '#8b8f8c'); rect(x + 5, y + 5, w - 10, h - 10, 12, '#fc00ee'); path('#0b1016', `M${x + 12} ${y + h - 4} L${x + 20} ${y + h - 8} L${x + w - 14} ${y + h * .5}`, false, 4);
    for (const [cx, lit] of K.lamps) { circle(cx, K.lampY, 20, '#d3d0c5'); if (lit) lamp(cx, K.lampY, 14); else { circle(cx, K.lampY, 15, '#5b1a15'); circle(cx, K.lampY, 10, '#b23329'); circle(cx - 4, K.lampY - 4, 3, '#e98a7c'); } } bolt(24, 478); bolt(134, 478);
  });
  // 中央貫通門
  rect(150, 78, 158, 414, 8, BLACK); rect(166, 94, 126, 396, 6, '#5a4410'); rect(176, 100, 106, 388, 5, K.door, 2.2, '#a87c12'); rect(196, 116, 66, 140, 20, BLACK); rect(202, 122, 54, 128, 15, '#fc00ee'); circle(272, 330, 5, '#d9d6cb');
  if (K.oval) { rect(172, 18, 114, 48, 24, BLACK); rect(177, 23, 104, 38, 19, '#5b625f'); for (const x of [204, 254]) lamp(x, 42, 13); } else for (const x of [200, 258]) { circle(x, 38, 19, '#c96a45'); lamp(x, 38, 14); }
  const [bx, by, bw, bh] = K.board; for (const x of [bx, 458 - bx - bw]) rect(x - 3, by - 3, bw + 6, bh + 6, 9, BLACK); rect(458 - bx - bw, by, bw, bh, 7, '#dcdcd2'); rect(bx, by, bw, bh, 7, K.dark ? '#0a1116' : '#dcdcd2'); p.sign = [bx + bw / 2, by + bh / 2, bw, bh]; text(dest, bx + bw / 2, by + bh / 2, 15, K.dark ? '#ffb24d' : '#1b2125', bw - 8, 700);
  rect(0, 494, 458, 34, 0, '#20262a');
};
// 摺疊門：上淺米、下淺棕；EMU300 後來換成整片淺米的單片門
const twoTone = tan => (c, p, name, { rect }, grad, glass, w, h) => { folding(BEIGE, '#9c8b74')(c, p, name, { rect }, grad, glass, w, h); for (const a of [0, w / 2]) rect(a + 4, h * .72, w / 2 - 7, h * .28 - 4, 2, tan); };
const slab = (c, p, name, { rect }, grad, glass, w, h) => { rect(0, 0, w, h, 0, INK); rect(3, 3, w - 6, h - 6, 5, BEIGE, 1.6, '#9c8b74'); rect(w / 2 - 34, 40, 68, 168, 24, '#59646a'); rect(w / 2 - 30, 44, 60, 160, 21, INK); rect(w / 2 - 23, 52, 46, 144, 15, glass); rect(w - 34, 226, 10, 44, 5, '#8f979b'); };
const express = ({ id, tan, nose: snout, cabLen, side, height, leaf, dw, face, roof }) => p => { const cab = p.i === 0 || p.last, ep = !cab, nose = cab ? snout : 0, bodyLengthM = 19.5, L = bodyLengthM / 2, r = L - nose, sill = 1.93, top = 3.24;
  const rear = -L + .86, front = cab ? r - cabLen : L - .86, a = -L + 4.45, b = cab ? r - cabLen - 1.62 : L - 2.5; return { id, local: false, plain: true, cab, cabEnd: cab ? 1 : 0, nose, lengthM: 20, bodyLengthM, height: ep ? 4.17 : height, pantograph: ep, nd: 1, nw: 7, skin: STONE, band: tan, accent: tan, lid: roof, belts: [[(p.floor + sill) / 2, sill - p.floor, tan]],
    paneY: 2.42, windowH: .78, cabW: side[0], cabT: side[1], cabY: 2.46, round: .1, leaf, open: () => ({ doors: ep ? [rear, front] : [rear], dw, r, tall: [], glass: ep ? row(-L + 1.75, L - 1.75, 7, 1.62) : [{ z: rear + 1.02, w: .4 }, { z: rear + 1.66, w: .4 }, { z: rear + 2.72, w: .84 }, ...row(a, b, 5, 1.68), { z: r - cabLen - 1.12, w: .5 }] }),
    ...cab && { mask: amberFace(face), lamp: face.oval ? [204, 42, 13] : [200, 38, 14] }, build: plus((g, c, low) => {
      const F = c.floor, tip = y => .62 * (y > sill ? (y - sill) / (top - sill) : (sill - y) / (sill - F));
      // 兩端的淺米色：尖端落在窗下緣那條分界線上
      const ends = [[-1, y => [-L + .01, rear + 1.0 - tip(y)]], [1, cab ? y => [r - cabLen - .62 + tip(y), r - cabLen] : y => [front - 1.0 + tip(y), L - .01]]], cut = (lo, hi, f, col, lift) => { for (const s of sides) patch(g, c, s, lo, hi, f, col, lift); };
      const holes = openings(c); for (const [e, f] of ends) { cut(F + .01, sill, f, BEIGE, .009); cut(sill, 2.42 - .47, f, BEIGE, .009); cut(2.42 + .47, top, f, BEIGE, .009);
        // 跟窗同高的那一段避開窗與門
        const gaps = [...holes.glass.map(({ z, w }) => [z - w / 2 - .06, z + w / 2 + .06]), ...holes.doors.map(z => [z - holes.dw / 2 - .02, z + holes.dw / 2 + .02])].sort((m, n) => m[0] - n[0]); let from = -L; for (const [m, n] of [...gaps, [L, L]]) { const q = from; cut(2.42 - .47, 2.42 + .47, y => { const [u, v] = f(y); return [max(u, q), max(max(u, q), min(v, m))]; }, BEIGE, .009); from = n; } }
      if (!low) for (const s of sides) for (const z of holes.doors) if (leaf !== slab) doorPaint(g, { ...c }, [[F + .05, F + .6, tan]], 2);
      if (!cab) return;
      // 駕駛室側面：黃底、橘紅下半與兩道斜紋、車頂一塊橘紅；側窗留空
      const v = y => c.roof - y / 528 * (c.roof - F), z0 = r - cabLen, w0 = r - side[0] - .16, w1 = r - .02, wy = [2.46 - side[1] / 2 - .06, 2.46 + side[1] / 2 + .06], s0 = v(face.stripe), R = .012;
      cut(F + .01, s0, () => [z0, r + R], FLAME, .010); cut(v(face.stripe + 46), v(face.stripe + 24), () => [z0, r + R], AMBER, .013); cut(s0, wy[0], () => [z0, r + R], AMBER, .010); cut(wy[0], wy[1], () => [z0, w0], AMBER, .010); cut(wy[0], wy[1], () => [w1, r + R], AMBER, .010); cut(wy[1], v(face.dome), () => [z0, r + R], AMBER, .010); cut(v(face.dome), c.roof - .04, () => [z0, r + R], FLAME, .010);
      // 安全門的門縫、突出車頭的貫通道風擋
      for (const s of sides) { const z = z0 - 1.12, x = s * (wide(c)(2) + .012); for (const d of sides) g.box(x, 2.0, z + d * .36, .012, 1.96, .014, '#8d7a4c', 10); g.box(x, 2.98, z, .012, .014, .72, '#8d7a4c', 10); }
      for (const s of sides) g.box(s * .47, 2.02, L + .12, .13, 2.2, .34, BLACK, 0); g.box(0, 3.14, L + .1, 1.07, .12, .38, BLACK, 0); g.box(0, .95, L + .1, 1.07, .1, .36, '#3a3f42', 1);
      for (let i = -5; i <= 5; i++) { const q = i * .16; g.box(q, .5, L + .1 - .02 * abs(i), .07, .4, .04, i % 2 ? '#1d2225' : '#d9a92c', 10); } for (const s of sides) g.box(s * .62, .8, L - .2, .1, .18, .7, '#3a4144', 1);
    }) }; };
const emu200 = express({ id: 'emu200', tan: '#b9783a', nose: .3, cabLen: 1.3, side: [.52, .84], height: 3.93, leaf: twoTone('#b9783a'), dw: .94, roof: '#8d9291', face: { stripe: 322, dome: 104, pane: [40, 128, 92, 126], lamps: [[52, 0], [100, 1]], lampY: 424, oval: true, board: [34, 84, 78, 24], door: AMBER } });
const emu300 = express({ id: 'emu300', tan: '#d3872b', nose: .46, cabLen: 1.72, side: [.94, .74], height: 3.88, leaf: slab, dw: .8, roof: '#9aa0a2', face: { stripe: 318, dome: 82, pane: [34, 118, 104, 126], lamps: [[56, 0], [104, 1]], lampY: 432, oval: false, board: [36, 86, 88, 22], dark: true, door: '#eda51f' } });

// ── EMU400：灰車身配深藍，窗下兩道藍夾一道白，車門只有兩處、靠近車廂中央；藍面白紋繞過頭燈 ──
const NAVY = '#2f55c0', CLOUD = '#f1f2ef', FOG = '#bfc6cd';
const navyFace = (c, p, dest, { rect, text, path, circle, frame, lamp, bolt }) => {
  rect(0, 0, 458, 528, 0, NAVY);
  twice(c, s => {
    frame(26, 142, 112, 148, 16); path('#0b1016', 'M60 284 L70 280 L120 214', false, 4); path(CLOUD, 'M0 300 H146 V322 H112 Q92 322 88 344 L84 376 H0Z');
    for (const y of [318, 346]) path(NAVY, `M0 ${y} H78 Q94 ${y} 92 ${y + 24} L90 ${y + 40} H76 V${y + 24} Q78 ${y + 13} 66 ${y + 13} H0Z`);
    circle(54, 412, 29, '#24459c'); circle(54, 412, 22, NAVY, 2, '#1c3a86'); circle(54, 412, 9, '#1a1d22'); circle(110, 402, 21, '#8f979b'); lamp(110, 402, 15); rect(105, 424, 11, 46, 3, '#dfe2e2'); rect(s ? 30 : 30, 90, 62, 20, 9, '#d9d8cc', 2, '#2a3238'); rect(112, 66, 18, 32, 3, '#d8a93a');
  });
  rect(148, 96, 162, 396, 6, NAVY, 2.5, '#1f3f94'); rect(166, 112, 126, 378, 4, '#142759'); rect(178, 118, 102, 370, 4, NAVY, 2, '#1f3f94'); frame(194, 136, 70, 142, 14); rect(180, 296, 98, 78, 0, CLOUD); rect(203, 320, 52, 34, 17, '#3a2c2a'); circle(270, 304, 4, '#1a1d22');
  rect(176, 26, 106, 44, 22, '#1c2f55'); rect(181, 31, 96, 34, 17, '#6b7478'); for (const x of [206, 252]) lamp(x, 48, 13);
  rect(40, 152, 76, 22, 3, '#0a1116'); p.sign = [78, 163, 76, 22]; text(dest, 78, 163, 16, '#ff5a3c', 70, 600); hazard(rect, path, 484, '#e2a32d');
};
const WAIST = [[1.915, .085, NAVY], [1.852, .032, CLOUD], [1.79, .085, NAVY]];
const emu400 = p => { const cab = p.i === 0 || p.last, ep = p.i === 1, nose = cab ? .3 : 0, bodyLengthM = 19.5, L = bodyLengthM / 2, r = L - nose, d = 3.35, w = 1.3; return { id: 'emu400', local: false, plain: true, cab, cabEnd: cab ? 1 : 0, nose, lengthM: 20, bodyLengthM, height: ep ? 4.17 : 3.93, pantograph: ep, nd: 2, nw: 7, skin: FOG, band: NAVY, accent: NAVY, lid: '#a9b0b5', belts: [[3.27, .11, NAVY], ...WAIST],
  paneY: 2.4, windowH: .76, cabW: .5, cabT: .92, cabY: 2.4, round: .1, open: () => ({ doors: [-d, d], dw: w, r, tall: [], glass: [{ z: -8.3, w: 1.5 }, { z: -5.75, w: 1.35 }, ...row(-2.4, 2.4, 3, 1.05), { z: 5.75, w: 1.35 }, ...cab ? [{ z: r - 1.55, w: .46 }] : [{ z: 8.3, w: 1.5 }]] }),
  ...cab && { mask: navyFace, lamp: [206, 48, 13] }, build: plus((g, c, low) => {
    if (!low) doorPaint(g, c, WAIST.map(([y, h, col]) => [y - h / 2, y + h / 2, col]), 2); const F = c.floor;
    // 車門下緣往下多一截踏階
    for (const s of sides) for (const z of [-d, d]) g.box(s * (wide(c)(F + .02) - .1), F - .13, z, .2, .26, w + .1, '#9aa2a8', 10);
    if (!cab) return; const back = r - 1.92, cut = (lo, hi, f, col, lift = .010) => { for (const s of sides) patch(g, c, s, lo, hi, f, col, lift); }, slope = y => y > 1.72 ? .1 : .1 + (1.72 - y) / (1.72 - F) * .95;
    // 駕駛室側面整片藍，避開門窗與側窗
    cut(2.92, 3.33, () => [back, r + .012], NAVY); cut(1.96, 2.92, () => [back, r - 1.55 - .3], NAVY); cut(1.96, 2.92, () => [r - 1.55 + .3, r - .66], NAVY); cut(1.96, 2.92, () => [r - .04, r + .012], NAVY); cut(1.96, 1.98, () => [back, r + .012], NAVY); cut(1.72, 1.96, () => [r - .95, r + .012], NAVY); cut(F + .01, 1.72, y => [r - .95 + slope(y) * .5, r + .012], NAVY);
    for (const [y, h] of [[1.9, .05], [1.8, .05]]) cut(y - h / 2, y + h / 2, () => [r - .9, r + .014], CLOUD, .013); for (let i = 0; i < 4; i++) { const y = 1.62 - i * .085; cut(y - .02, y + .02, v => [r - .95 + slope(v) * .5 + .05, r - .95 + slope(v) * .5 + .3], CLOUD, .013); }
    for (const s of sides) { const x = s * (wide(c)(2) + .012); for (const e of sides) g.box(x, 2.0, r - 1.55 + e * .33, .012, 1.96, .014, '#1c3a86', 10); }
    for (const s of sides) g.box(s * .475, 2.02, L + .05, .1, 2.2, .3, NAVY, 0); g.box(0, 3.12, L + .05, 1.05, .1, .3, NAVY, 0); g.box(0, .97, L + .05, 1.05, .1, .3, NAVY, 0);
  }) }; };
// ── VAL256：文湖線第一代的膠輪車。正面一整片深色大窗，右上寫編號，下緣一圈藍，圓燈在藍帶裡 ──
const VAL = '#2a6db6', VALD = '#1d5190';
const valFace = (c, p, dest, { rect, text, path, circle, bolt }) => { rect(0, 0, 458, 528, 0, SNOW); rect(20, 46, 418, 262, 44, '#9aa1a4'); rect(25, 51, 408, 252, 40, INK); rect(33, 59, 392, 236, 34, '#fc00ee'); path('#0b1016', 'M229 60 L229 74 L262 190', false, 5); text(p.last ? '06' : '05', 372, 96, 50, LINEN, 90, 700);
  rect(0, 404, 458, 60, 0, VAL); rect(0, 464, 458, 64, 0, VALD); rect(146, 476, 166, 52, 8, '#1f262a'); twice(c, () => { rect(24, 414, 96, 44, 22, '#13447e'); circle(50, 436, 17, '#c9ced0'); circle(98, 436, 16, '#c9ced0'); circle(98, 436, 13, '#a3271f'); circle(94, 432, 4, '#e98a7c'); bolt(40, 330); bolt(40, 384); bolt(180, 330); bolt(180, 384); }); };
const val256 = p => ({ mask: valFace, lamp: [50, 436, 13], skin: SNOW, band: VAL, accent: VALD, plain: true, width: 2.56, nose: p.cab ? .42 : 0, belts: [[.915, .29, VAL], [.625, .29, VALD], [2.72, .05, '#c9cecf']], build: plus((g, c, low) => { if (!low) doorPaint(g, c, [[.87, 1.06, VAL]], 2); }) });
export const units = {
  emu100: { n: 5, tint: emu100 }, emu600: { n: 4, tint: emu600 }, emu1200: { n: 9, tint: emu1200 },
  emu200: { n: 3, tint: emu200 }, emu300: { n: 3, tint: emu300 }, emu400: { n: 4, tint: emu400 }, val256: { n: 4, tint: val256 },
};
