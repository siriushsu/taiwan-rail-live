const dark = "#12202a", ink = "#0c171e", silver = "#c4cdd0", white = "#f6f5ee", shadow = "#414c53";
export function mask137(c, p, dest, pen, grad, glass) {
  const { rect, text, circle, bolt, path, frame } = pen;
  const { style: f, skin: S, band: B, accent: A } = p;
  if (p.mask) return p.mask(c, p, dest, pen, grad, glass);
  const metal = grad(c, [0, 0], [458, 0], ["#859198", "#dce1df", "#b7c1c1", "#cfd6d7", "#899499"]);
  const sign = (x = 229, y = 74, w = 186, h = 39) => {
    rect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 6, shadow, 2, "#758184");
    rect(x - w / 2, y - h / 2, w, h, 4, ink);
    p.sign = [x, y, w, h]; // 夜裡只有這一格會亮
    text(dest, x, y, h * 0.78, "#ffac38", w - 13, 600);
    for (let i = 0; i < h; i += 4) rect(x - w / 2, y - h / 2 + i, w, 0.6, 0, "#13202b55");
  };
  function wipe(x, y, v = 1, w = 105) {
    c.save();
    c.translate(x, y);
    c.scale(v * w / 105, 1);
    path("#0b1016", "M0 0 L8 -3 L59 -58 M11 -4 L24 -8 L60 -55 M7 -53 L102 -63", false, 4);
    path("#93a1ac", "M8 -4 L56 -56", false, 1);
    circle(0, 0, 5, dark);
    bolt(0, 0);
    c.restore();
  }
  const duo = (fn) => {
    for (const v of [1, -1]) {
      c.save();
      if (v < 0) {
        c.translate(458, 0);
        c.scale(-1, 1);
      }
      fn(v);
      c.restore();
    }
  };
  const strip = (y, h, t) => rect(0, y, 458, h, 0, t);
  const solid = p.metro && !p.subway || ["bullet", "pp", "puyuma", "taroko", "forest", "electric"].includes(f);
  rect(0, 0, 458, 528, 0, solid ? S : metal);
  if (p.subway || f === "gang" || f === "diesel" || f === "siemens" || f === "electric") {
    const high = f === "c371", green = f === "siemens", old = f === "c301", elec = f === "electric";
    if (green) {
      strip(0, 484, "#d6dad8");
      rect(7, 24, 444, 390, 61, "#009775");
      rect(12, 38, 434, 241, 47, dark);
    }
    if (elec) {
      strip(0, 528, B);
      strip(0, 110, S);
      path("#ffedc7", "M0 287 L229 359 L458 287 V308 L229 383 L0 308Z");
    }
    if (high) rect(5, 33, 448, 262, 42, dark);
    const framed = !high && !green && p.subway;
    if (framed) {
      rect(10, 49, 438, 239, old ? 19 : 30, "#53606a", 4, "#909a9f");
      rect(16, 55, 426, 227, old ? 17 : 27, dark);
    }
    if (!elec) {
      strip(green ? 298 : 310, green ? 44 : 49, B);
      strip(green ? 348 : 369, green ? 12 : 8, A);
      if (f === "diesel") strip(288, 20, A);
      if (green) path("#7dca41", "M6 320 Q210 408 452 320 L452 345 Q218 438 6 345Z");
    }
    if (!elec) {
      const mid = high ? 123 : old ? 106 : 111;
      rect(229 - mid / 2 - 5, 36, mid + 10, 438, 10, shadow, 2, silver);
      rect(229 - mid / 2, 41, mid, 429, 9, green ? "#128a77" : metal);
      rect(229 - mid / 2, 310, mid, 49, 0, B);
      rect(229 - mid / 2, 369, mid, 8, 0, A);
      frame(229 - mid / 2 + 8, 108, mid - 16, old ? 142 : 162, 10);
      rect(229 + mid / 2 - 13, 296, 7, 14, 3, silver, 2, shadow);
      for (const a of [0, 1]) rect(229 - mid / 2 + 7, 178 + a * 214, 6, 25, 1, shadow);
      sign(229, 77, mid - 7, f === "c341" ? 39 : 32);
    }
    duo(() => {
      if (elec) {
        frame(36, 82, 181, 163, 20);
        wipe(56, 245, 1, 118);
      } else {
        const ex = old ? 33 : 22;
        frame(ex, high ? 82 : 100, high ? 131 : 148 - ex + 9, high ? 185 : 168, green ? 20 : old ? 8 : 14);
        wipe(ex + 13, 264, 1, 102);
      }
      if (!green && !high && !elec) {
        rect(39, 61, 95, 31, 7, ink, 1, silver);
        for (const v of [0, 1, 2]) rect(45, 66 + 8 * v, 82, 3, 1, shadow);
      }
      if (green) path(ink, "M23 302 Q50 326 102 334 L89 399 Q31 407 20 355Z");
      else rect(21, 338, 102, 59, old ? 8 : 25, dark, 4, "#899497");
      circle(94, 366, 11, "#893333");
      circle(94, 366, 6, "#c04336");
      for (const y of [420, 427, 434]) rect(35, y, 74, 3, 1, shadow);
    });
    if (f === "diesel") duo(() => {
      rect(29, 48, 107, 45, 12, dark, 2, shadow);
      for (const x of [60, 104]) pen.lamp(x, 70, 14);
    });
    if (elec || f === "gang") {
      rect(186, 22, 86, 40, 18, dark);
      for (const x of [209, 249]) pen.lamp(x, 42, 11);
    }
  } else if (f === "bubble") {
    strip(0, 42, "#596b75");
    rect(13, 29, 432, 285, 53, ink);
    rect(27, 51, 404, 244, 47, glass);
    rect(36, 66, 386, 64, 20, "#202d35");
    sign(229, 97, 183, 38);
    wipe(117, 288, 1, 189);
    strip(323, 14, A);
    strip(342, 26, B);
    duo(() => {
      rect(15, 363, 99, 64, 27, dark, 3, "#516779");
      circle(87, 395, 10, "#b24043");
    });
    rect(127, 384, 204, 67, 10, null, 2, "#627986");
  } else if (["wave", "citadis", "urbos", "hitachi", "bud", "airport", "smile", "beak"].includes(f)) {
    const tm = f === "bud", yellow = f === "hitachi", tram = p.tram, air = f === "airport", local = p.local;
    const field = tm || yellow || air ? B : f === "urbos" ? white : p.tram ? S : metal;
    strip(0, 528, field);
    if (tm || yellow) path(white, "M0 108 L43 151 Q92 309 229 356 Q366 309 417 151 L458 108 V528 H0Z");
    const side = f === "citadis" ? 59 : tm ? 37 : air ? 24 : 17;
    const bottom = f === "wave" ? 356 : yellow ? 342 : tm ? 350 : f === "urbos" ? 372 : air ? 300 : f === "smile" ? 341 : 303;
    const brow = air ? 45 : f === "urbos" ? 31 : 19;
    const win = (d, y) => "M" + (side + d + 50) + " " + (brow + d) + " H" + (408 - side - d) + " Q" + (458 - side - d) + " " + (brow + d) + " " + (458 - side - d) + " " + (98 + d) + " L" + (433 - side - d) + " " + (y - 68) + " Q" + (420 - side - d) + " " + y + " 229 " + y + " Q" + (38 + side + d) + " " + y + " " + (25 + side + d) + " " + (y - 68) + " L" + (side + d) + " " + (98 + d) + " Q" + (side + d) + " " + (brow + d) + " " + (side + d + 50) + " " + (brow + d) + " Z";
    path(ink, win(0, bottom));
    path(glass, win(10, bottom - 34));
    rect(side + 14, brow + 12, 430 - side * 2, 73, 24, dark);
    sign(229, brow + 48, air ? 164 : 197, 42);
    if (f === "urbos") {
      strip(0, 22, B);
      path("#52a939", "M0 293 L98 367 Q229 427 360 367 L458 293 V367 Q229 498 0 367 Z");
    }
    if (f === "citadis") {
      duo(() => path("#86c53d", "M0 55 L89 16 C24 175 78 341 175 377 Q90 381 0 300 Z"));
      path(white, "M0 328 Q205 443 458 328 V528 H0 Z");
    }
    if (f === "wave") {
      path(A, "M0 331 Q240 433 458 331 V347 Q225 454 0 347Z");
      path(B, "M0 340 Q244 448 458 340 V368 Q210 463 0 368Z");
    }
    if (yellow) path(B, "M0 297 Q220 442 458 297 L458 353 Q220 463 0 353Z");
    if (tm) path(B, "M0 146 Q83 362 229 356 Q369 362 458 146 L458 288 Q382 391 229 401 Q65 383 0 288Z");
    if (air) {
      strip(437, 91, "#667480");
      rect(149, 330, 160, 90, 12, B, 2, "#294c72");
      rect(224, 127, 10, 168, 2, dark);
    }
    if (f === "beak") {
      strip(307, 18, A);
      strip(332, 52, B);
      rect(117, 306, 224, 161, 46, metal, 3, shadow);
      rect(127, 356, 204, 68, 16, B);
    }
    if (f === "smile") {
      path(B, "M0 256 Q228 455 458 256 V290 Q228 477 0 290Z");
      rect(149, 392, 160, 82, 20, null, 2, shadow);
    }
    if (!tram && !tm && !local) {
      const y = air ? 125 : 103;
      rect(166, y, 126, 455 - y, 13, null, 3, "#203343");
      rect(169, y + 4, 120, 449 - y, 13, null, 1, "#899ca6");
    }
    if (tm || f === "wave" || f === "citadis") {
      wipe(165, bottom - 35, 1, 174);
    } else duo(() => wipe(87, bottom - 42, 1, 116));
    duo(() => {
      const [cx, cy] = lights(p);
      if (tm || yellow || f === "smile" || tram) path(ink, "M" + (cx - 38) + " " + (cy - 51) + " q35 24 84 32 l-17 44 q-65 0 -67 -76Z");
      else rect(cx - 26, cy - 33, 93, 61, 26, ink, 3, shadow);
      circle(cx + 29, cy + 1, 10, "#9c3132");
      if (f === "beak") pen.lamp(67, 69, 16);
      if (air || tm) for (let i = 0; i < 4; i++) rect(22, 420 + i * 5, 70, 2, 1, shadow);
    });
  } else if (["bullet", "taroko", "puyuma", "pp"].includes(f)) {
    const high = f === "bullet", pp = f === "pp";
    if (pp) {
      strip(0, 528, B);
      strip(77, 221, "#fff3d3");
      strip(310, 9, white);
    }
    if (f === "taroko") {
      strip(0, 325, "#595e61");
      strip(325, 19, B);
    }
    if (f === "puyuma") {
      path(B, "M0 107 H458 V293 Q229 375 0 293Z");
      path(B, "M0 321 Q229 416 458 321 V333 Q229 427 0 333Z");
    }
    if (high) {
      strip(315, 12, B);
      strip(328, 5, A);
      strip(478, 50, "#8f9999");
    }
    const X = high ? 94 : pp ? 36 : 65, Y = high ? 48 : pp ? 59 : 31, H = high ? 116 : pp ? 176 : 188;
    if (f === "puyuma") {
      path(ink, "M94 23 Q229 -1 364 23 L409 147 L376 239 Q229 263 82 239 L49 147 Z");
      path(glass, "M104 34 Q229 14 354 34 L392 147 L364 227 Q229 244 94 227 L66 147 Z");
      duo(() => {
        rect(27, 322, 49, 25, 10, dark);
        circle(49, 335, 8, "#b51e24");
      });
    } else {
      rect(X - 11, Y - 13, 480 - X * 2, H + 27, high ? 34 : 48, ink, 3, shadow);
      rect(X, Y, 458 - X * 2, H, high ? 29 : 37, glass);
    }
    if (!high) rect(225, Y, 8, H, 0, dark);
    duo(() => {
      wipe(X + 13, Y + H - 7, 1, high ? 92 : 113);
      const [u, v] = lights(p);
      rect(u - 32, v - 23, 84, 45, 22, dark, 3, silver);
      circle(u + 30, v, 9, "#8e333b");
    });
    if (!high) {
      rect(139, 341, 180, 112, 24, null, 2, "#756f6b");
      if (pp) sign(229, 270, 146, 33);
    } else {
      rect(147, 297, 164, 134, 42, null, 2, "#a0a29e");
      rect(228, 298, 2, 127, 0, "#adb4b8");
    }
  } else if (f === "forest") {
    strip(0, 528, S);
    strip(0, 34, "#797d76");
    frame(32, 54, 188, 173, 6);
    frame(238, 54, 188, 173, 6);
    rect(71, 209, 316, 281, 9, S, 3, shadow);
    rect(96, 263, 266, 123, 4, dark);
    for (let i = 0; i < 16; i++) rect(103, 269 + i * 7, 252, 3, 1, "#646866");
    strip(392, 20, B);
    strip(416, 8, A);
    duo(() => {
      wipe(58, 214, 1, 118);
      for (let i = 0; i < 3; i++) rect(12, 433 + i * 23, 75, 6, 0, ink);
    });
  }
  if (!p.hsr) {
    strip(484, 44, "#495158");
    rect(178, 459, 102, 69, 13, dark, 2, "#65717a");
    duo(() => {
      for (const x of [21, 117]) bolt(x, 506);
    });
  }
}
export function lights(p) {
  return p.lamp || { siemens: [52, 362, 16], bubble: [46, 392, 17], bud: [55, 363, 14], hitachi: [52, 370, 15], airport: [51, 352, 15], wave: [59, 367, 14], citadis: [61, 359, 14], urbos: [61, 382, 15], beak: [60, 366, 16], smile: [61, 345, 15], bullet: [111, 196, 12], pp: [62, 272, 15], puyuma: [72, 274, 14], taroko: [73, 259, 13], forest: [126, 240, 15] }[p.style] || [54, 365, 16];
}
export function door137(c, p, name, pen, grad, glass, w, h) {
  if (p.leaf) return p.leaf(c, p, name, pen, grad, glass, w, h);
  const { rect, frame, bolt } = pen;
  const double = name === "door" && (p.local || p.metro && p.id !== "express");
  const painted = p.plain || p.tram || p.rubber || p.style === "hitachi" || p.forest || p.drawn || p.hsr || p.style === "pp" || p.id.startsWith("temu");
  const color = p.tram || p.style === "hitachi" && !p.plain ? p.band : p.skin;
  rect(0, 0, w, h, 0, ink);
  const leaves = double ? 2 : 1;
  for (let i = 0; i < leaves; i++) {
    const a = w * i / leaves, b = w / leaves;
    const s = grad(c, [a, 0], [a + b, 0], painted ? [color, color, "#b1bab7"] : ["#76878c", "#d5dadc", "#b9c6c7", "#dee1e1", "#9daaad"]);
    rect(a + 3, 3, b - 6, h - 6, 3, s, 2, shadow);
    if (name === "door") {
      const belt = (y, ht, col) => rect(a + 3, h * (1 - (y + ht / 2 - p.base) / 1.886), b - 6, ht * h / 1.886, 0, col);
      if (p.subway) {
        belt(1.631, 0.245, p.band);
        belt(1.423, 0.054, p.accent);
      }
      if (p.rubber) {
        belt(1.315, 0.178, p.band);
        belt(1.485, 0.102, p.accent);
      }
      if (p.hsr) {
        belt(1.449, 0.236, p.band);
        belt(1.629, 0.085, p.accent);
      }
      if (p.id === "emu700") {
        belt(1.512, 0.313, p.band);
        belt(1.51, 0.05, white);
        belt(1.753, 0.056, p.accent);
      }
      if (p.id === "emu500" || p.diesel) {
        belt(1.631, 0.274, p.band);
        belt(1.817, 0.057, p.accent);
      }
      if (p.id === "emu900") {
        belt(1.675, 0.182, p.band);
        belt(1.535, 0.049, p.accent);
      }
      if (p.id === "temu2000") belt(1.507, 0.192, p.band);
      if (p.id === "temu1000") belt(1.569, 0.129, p.band);
      if (p.id === "e1000") belt(1.37, 0.32, p.band);
      if (p.id === "chu") belt(2.33, 1.16, p.band);
      if (p.id === "krtc") {
        belt(1.617, 0.225, p.band);
        belt(1.772, 0.061, p.accent);
      }
      if (p.id === "tmrt" && !p.plain) belt(1.604, 0.29, p.band);
      for (const [y, ht, col] of p.belts || []) belt(y, ht, col);
      if (p.style === "airport") {
        belt(1.412, 0.426, p.band);
        belt(1.721, 0.094, p.accent);
      }
    }
    if (p.tram) rect(a + 6, 12, b - 12, h - 25, 6, ink);
    const H = p.tram ? 255 : p.rubber ? 171 : p.local ? 166 : p.metro ? 170 : p.forest ? 158 : 137;
    frame(a + b * 0.106, 27, b * 0.788, H, p.hsr ? 30 : 14);
    if (double) {
      rect(a + b * 0.145, 27 + H - 20, b * 0.71, 10, 1, "#ffca42");
      pen.text("小心夾手", a + b * 0.5, 27 + H - 15, 7, ink, b * 0.7);
      rect(a + (i ? 4 : b - 8), 5, 3, 346, 1, "#eeb737");
    } else {
      rect(a + b - 26, 205, 13, 43, 6, shadow);
      rect(a + b - 23, 209, 5, 34, 3, silver);
    }
    for (const y of [12, 332]) {
      rect(a + 6, y, b - 12, 1, 0, silver);
      bolt(a + 10, y + 6);
    }
    for (let y = 341; y <= 351; y += 3) rect(a + 5, y, b - 10, 1, 0, shadow);
  }
}
