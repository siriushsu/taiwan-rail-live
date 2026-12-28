import { mask137, door137 } from "./livery.mjs";
import * as T from "../../three.js";
export const tiles = {
  face: [2, 2, 458, 528],
  window: [466, 2, 346, 212],
  cab: [818, 2, 202, 214],
  door: [466, 222, 232, 360],
  crew: [704, 222, 140, 360],
  vent: [850, 222, 170, 108],
  air: [850, 336, 170, 246],
  back: [2, 536, 244, 306],
  screen: [254, 592, 480, 80],
  rib: [742, 592, 92, 238],
  case: [842, 592, 178, 248],
  inside: [254, 678, 480, 156],
  side: [2, 850, 430, 86]
};
const glass = "#fc00ee", rubber = "#141c22", steel = "#aeb6b9", line = "#414b50", chrome = "#ebece7";
const grad = (c, a, b, xs) => {
  let g = c.createLinearGradient(...a, ...b);
  xs.forEach((x, i) => g.addColorStop(i / (xs.length - 1), x));
  return g;
};
function pen(c) {
  function rect(x, y, w, h, r, col, lw = 0, border) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (col) {
      c.fillStyle = col;
      c.fill();
    }
    if (lw) {
      c.strokeStyle = border;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  function path(col, p, fill = true, w = 1) {
    const a = new Path2D(p);
    if (fill) {
      c.fillStyle = col;
      c.fill(a);
    } else {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke(a);
    }
  }
  function text(str, x, y, h, col, limit, w = 600) {
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = col;
    const font = (n) => w + " " + n + 'px "PingFang TC","Noto Sans TC",sans-serif';
    c.font = font(h);
    c.font = font(Math.min(h, h * limit / Math.max(1, c.measureText(str).width)));
    c.fillText(str, x, y);
  }
  function circle(x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function bolt(x, y) {
    circle(x, y, 2.9, line);
    circle(x, y - 0.4, 1.75, chrome);
  }
  function lamp(x, y, r) {
    circle(x, y, r + 6, rubber);
    circle(x, y, r + 3, steel);
    circle(x, y, r, "#434b50");
    circle(x, y, r - 2, "#ebe7d7");
    circle(x, y, r * 0.62, "#fffded");
    circle(x - r * 0.38, y - r * 0.43, r * 0.25, "#fff");
  }
  function frame(x, y, w, h, r = 12) {
    rect(x, y, w, h, r, "#4b555b", 2, "#eef0e9");
    rect(x + 3, y + 3, w - 6, h - 6, r - 1, rubber);
    rect(x + 8, y + 9, w - 16, h - 16, r - 5, glass, 1.5, "#778387");
  }
  return { rect, text, circle, lamp, bolt, frame, path };
}
function nose(c, p, dest) {
  const { m, x, d } = p, { rect, text, circle, lamp, bolt, frame, path } = pen(c);
  const silver = grad(c, [0, 0], [458, 0], ["#9ca6ad", "#dbddd8", "#b3bfc2", "#d9dcda", "#969faa"]);
  rect(0, 0, 458, 528, 0, x ? "#f4f3ee" : silver);
  if (d) {
    rect(0, 32, 458, 496, 0, "#f7c333");
    rect(0, 308, 458, 93, 0, "#e27828");
    rect(0, 398, 458, 8, 0, "#fbca4f");
    rect(0, 464, 458, 64, 0, "#b9b8a7");
    rect(155, 30, 148, 434, 7, "#3a4345", 5, steel);
    rect(172, 39, 114, 416, 4, "#e2ae36", 5, rubber);
    rect(177, 319, 104, 82, 1, "#dc671e");
    frame(183, 100, 92, 202, 10);
    rect(186, 51, 85, 37, 3, "#263337");
    for (const z of [0, 1]) {
      const a = z ? 318 : 13, b = a + 63;
      frame(a, 105, 127, 191, 14);
      lamp(b, 68, 20);
      rect(a + 16, 337, 96, 36, 4, "#d56b1d", 1.7, "#fca335");
      for (let k = 0; k < 6; k++) rect(a + 22, 341 + k * 5, 84, 2, 0, "#93431c");
      circle(b, 429, 14, rubber);
      circle(b, 429, 10, "#8c1b10");
      for (let i = 0; i < 4; i++) bolt(z ? 305 : 153, 94 + 93 * i);
    }
    rect(262, 313, 8, 32, 2, chrome, 2, line);
    for (const a of [26, 327]) {
      rect(a, 480, 103, 25, 3, "#303a3e");
      for (let k = 0; k < 3; k++) rect(a + 5, 483 + 7 * k, 93, 2, 1, steel);
    }
  } else if (m) {
    path("#939fa3", "M-4 45 Q229 -44 462 45 V358 L230 406 L-4 358Z");
    path("#152027", "M0 74 Q229 -26 458 74 L430 304 Q220 362 28 304Z");
    path(glass, "M26 99 L140 71 L140 315 L37 290Z M318 71 L432 99 L421 290 L318 315Z");
    rect(148, 53, 162, 399, 9, rubber, 3, "#88939a");
    rect(156, 62, 146, 382, 4, silver);
    frame(161, 91, 136, 224, 11);
    path("#145091", "M0 333 Q70 321 154 369 H304 Q382 321 458 333 V405 Q374 383 304 420 H154 Q61 381 0 405Z");
    rect(161, 366, 136, 53, 3, "#185694");
    rect(186, 422, 84, 9, 2, steel, 2, line);
    for (const s of [0, 1]) {
      c.save();
      if (s) {
        c.translate(458, 0);
        c.scale(-1, 1);
      }
      path(rubber, "M14 334 Q18 323 43 333 L121 368 Q141 389 104 409 L47 402 Q17 393 14 334Z");
      lamp(51, 362, 17);
      circle(94, 381, 14, "#a11d16");
      circle(94, 381, 8, "#591616");
      c.restore();
    }
    rect(0, 471, 458, 57, 0, "#65737a");
    rect(144, 462, 170, 66, 10, rubber);
    rect(137, 22, 184, 57, 5, "#071016");
    p.sign = [229, 50, 184, 57];
    text(dest, 229, 51, 35, "#ff542e", 173);
  } else if (x) {
    path("#101a20", "M-1 0 H460 V203 Q380 348 229 349 Q78 348 -1 203 Z");
    path(glass, "M12 101 Q229 40 446 101 L414 223 Q229 293 44 223 Z");
    path("#26323a", "M22 245 Q229 332 436 245 Q388 330 229 337 Q70 330 22 245Z");
    for (const k of [0, 1]) {
      c.save();
      if (k) {
        c.translate(458, 0);
        c.scale(-1, 1);
      }
      path("#182229", "M9 221 Q51 305 176 335 L158 366 Q42 353 14 279Z");
      path("#d1d7d4", "M31 278 L145 336 L124 345 L57 326Z");
      lamp(83, 315, 10);
      lamp(119, 333, 9);
      rect(22, 375, 83, 19, 5, "#192028");
      for (let r = 0; r < 3; r++) rect(28, 378 + r * 5, 71, 1, 0, "#839098");
      c.restore();
    }
    rect(114, 393, 230, 111, 35, null, 1.6, "#899396");
    rect(0, 510, 458, 18, 0, "#717c80");
  } else {
    path("#f2c431", "M0 23 H458 V214 Q408 418 229 438 Q50 418 0 214Z");
    path("#185193", "M0 43 Q229 -38 458 43 V202 Q391 389 229 393 Q67 389 0 202Z");
    path("#111d29", "M17 83 Q229 17 441 83 L413 270 Q229 330 45 270Z");
    path(glass, "M30 108 Q229 52 428 108 L400 256 Q229 302 58 256Z");
    rect(132, 39, 194, 53, 7, "#090f14");
    p.sign = [229, 66, 194, 53];
    text(dest, 229, 66, 37, "#ffb24d", 180);
    for (const z of [0, 1]) {
      lamp(z ? 385 : 73, 67, 14);
      const b = z ? 385 : 73;
      rect(b - 42, 316, 84, 55, 22, "#1b324a", 2, steel);
      lamp(b + (z ? -11 : 11), 344, 17);
      circle(b + (z ? 22 : -22), 344, 10, "#ad3029");
    }
    rect(0, 478, 458, 50, 2, "#626e77");
    rect(132, 422, 194, 101, 26, grad(c, [0, 423], [0, 524], ["#c5ced0", "#eceeeb", "#8b9599"]), 2, "#636e72");
    rect(228, 422, 2, 100, 0, "#626b73");
    for (const i of [143, 312]) bolt(i, 478);
  }
  for (const a of d ? [47, 350] : m ? [58, 354] : [106, 282]) {
    const b = d ? 285 : m ? 280 : 244;
    path("#10171a", "M" + a + " " + b + " l60 -68 m-52 42 l83 -13", false, 5);
  }
}
export const headTile = (i) => [2 + i % 4 * 108, 941 + Math.floor(i / 4) * 27, 105, 25];
export const numberTile = (i) => [440 + i % 3 * 191, 850 + Math.floor(i / 3) * 42, 184, 38];
export function paint(cars, dest, low) {
  const cn = document.createElement("canvas"), N = low ? 512 : 1024;
  cn.width = cn.height = N;
  const p = cars[0], raw = cn.getContext("2d", { willReadFrequently: true }), c = p.ink?.(raw) || raw, { x, m, d } = p; // ink：下筆前先換顏色（自製列車的塗裝）
  const { rect, text, circle, frame, bolt } = pen(c);
  c.scale(N / 1024, N / 1024);
  c.fillStyle = "#8c999d";
  c.fillRect(0, 0, 1024, 1024);
  function tile(name, draw) {
    const [l, t, w, h] = typeof name === "string" ? tiles[name] : name;
    c.save();
    c.translate(l, t);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    draw(w, h);
    c.restore();
  }
  tile("face", () => p.ext || p.mask ? mask137(c, p, dest, pen(c), grad, glass) : nose(c, p, dest));
  for (const name of ["window", "cab"]) tile(name, (w, h) => {
    frame(0.5, 0.5, w - 1, h - 1, x ? 30 : m ? 15 : p.hsr ? 54 : p.tram ? 21 : p.metro ? 18 : p.ext && p.id.startsWith("temu") ? 31 : 10);
    rect(5, h - 8, w - 10, 1.5, 0.5, "#e8eceb");
    if (!p.ext && !x && !m && !d && name === "window") {
      rect(6, 53, w - 12, 5, 1, rubber);
      rect(6, 53, w - 12, 1, 0, steel);
      rect(w / 2 - 19, 48, 38, 6, 2, line);
    }
    if (d) {
      rect(5, 60, w - 10, 6, 1, rubber);
      rect(5, 60, w - 10, 2, 0, steel);
    }
    if (name === "cab") {
      rect(w * 0.6, 2, 5, h - 4, 1, rubber);
      rect(w * 0.6 + 1, 6, 2, h - 12, 0, steel);
    }
  });
  for (const name of ["door", "crew"]) tile(name, (w, h) => {
    if (p.ext) return door137(c, p, name, pen(c), grad, glass, w, h);
    const double = name === "door" && !x && !d;
    rect(0, 0, w, h, 1, rubber);
    for (let k = 0; k < (double ? 2 : 1); k++) {
      const u = w / (double ? 2 : 1), a = u * k;
      const g = grad(c, [a, 0], [a + u, 0], x ? ["#bbbeba", "#fffef8", "#ebece7"] : ["#899096", "#d8dad6", "#b3bdbf", "#cbd2d3", "#adb4b7"]);
      rect(a + 3, 4, u - 6, h - 8, 3, g, 1.5, chrome);
      if (!x) {
        const bar = m ? "#15528b" : d ? "#f6b833" : "#f5cf50", bottom = d ? "#db6b23" : "#175596";
        const H = name === "crew" ? 1.84 : m ? 1.904 : d ? 1.844 : 1.884;
        const edge = name === "crew" ? 3.01 : p.base + H - 0.022;
        const band = (top, base, color) => rect(a + 3, 360 * (edge - top) / H, u - 6, 360 * (top - base) / H, 0, color);
        if (m) {
          band(1.753, 1.508, bar);
          band(1.452, 1.395, bottom);
        } else if (d) {
          band(1.758, 1.608, bar);
          band(1.608, 1.47, bottom);
        } else {
          band(1.774, 1.618, bar);
          band(1.618, 1.462, bottom);
        }
      }
      frame(a + u * 0.13, 35, u * 0.74, 169, 12);
      if (!x) {
        rect(a + u * 0.23, 190, u * 0.54, 11, 1, "#efc544");
        text("小心夾手", a + u * 0.5, 195, 8, "#28262a", u * 0.51);
      }
      if (double) {
        for (const i of [0, 1]) {
          const px = a + (k ? 1 : u - 1);
          rect(px - 2, 281 + 12 * i, 4, 7, 0, steel);
        }
      }
      for (let i = 0; i < 2; i++) {
        rect(a + 4, 16 + i * 307, u - 8, 1, 0, "#e5e5e0");
        rect(a + 4, 17 + i * 307, u - 8, 1, 0, "#848e8f");
      }
      if (!double) {
        rect(a + u - 26, 214, 14, 44, 5, rubber);
        rect(a + u - 25, 216, 6, 38, 3, chrome);
        if (x) rect(14, 239, 18, 8, 2, "#b43032");
      }
      if (double) rect(a + (k ? 4 : u - 7), 6, 3, 341, 0, "#dca92c");
      for (const z of [13, 334]) bolt(a + 9, z);
      for (let j = 0; j < 5; j++) rect(a + 6, 345 + j * 2, u - 12, 1, 0, line);
    }
  });
  tile("vent", (w, h) => {
    rect(0, 0, w, h, 0, line);
    for (let j = 3; j < h; j += 8) {
      rect(3, j, w - 6, 3, 0, steel);
      rect(3, j + 3, w - 6, 3, 0, "#243239");
    }
  });
  tile("air", (w, h) => {
    rect(0, 0, w, h, 1, "#8e9697");
    for (const y of [63, 183]) {
      circle(85, y, 56, rubber);
      for (let r = 4; r <= 56; r += 5) {
        c.beginPath();
        c.arc(85, y, r, 0, 2 * Math.PI);
        c.strokeStyle = steel;
        c.lineWidth = 1.5;
        c.stroke();
      }
      for (let i = 0; i < 12; i++) {
        c.save();
        c.translate(85, y);
        c.rotate(i * Math.PI / 6);
        rect(0, 0, 1.5, 54, 0, "#aeb3b5");
        c.restore();
      }
    }
  });
  tile("back", (w, h) => {
    rect(0, 0, w, h, 0, p.endSkin || steel);
    rect(41, 23, 162, 283, 2, line);
    frame(56, 35, 128, 142);
    for (const a of [9, 209]) for (let j = 0; j < 12; j++) rect(a, 43 + j * 18, 23, 4, 0, rubber);
  });
  tile("rib", (w, h) => {
    for (let j = 0; j < w; j += 18) rect(j, 0, 18, h, 0, grad(c, [j, 0], [j + 18, 0], ["#0d1216", "#404649", "#151b20"]));
  });
  tile("case", (w, h) => {
    rect(0, 0, w, h, 2, "#3b4447");
    for (let j = 0; j < 2; j++) {
      rect(5, 7 + 121 * j, 168, 112, 3, "#62696a", 3, "#818a8a");
      for (let i = 0; i < 7; i++) rect(24, 26 + 121 * j + 9 * i, 130, 6, 0, "#2b3337");
      rect(74, 97 + 121 * j, 32, 8, 1, steel);
    }
  });
  for (const k of ["screen", "side"]) tile(k, (w, h) => {
    rect(0, 0, w, h, 2, d ? "#fffcec" : "#080f14", 4, line);
    if (p.ext) {
      text(dest, w * 0.5, h * 0.51, 52, "#ffad47", w - 18);
      return;
    }
    const label = x ? "自強號" : m ? "R" : d ? "" : "區間車", space = x || !d && !m ? 132 : m ? 67 : 0;
    if (m) rect(6, 7, 57, h - 14, 1, "#bd273b");
    if (label) text(label, space / 2, h / 2, 40, x || m ? "#fdfbf4" : "#ffd765", space - 8);
    text(dest, (space + w) / 2, h / 2, 54, d ? "#15242b" : x ? "#ff5843" : "#ff9830", w - space - 10);
  });
  tile("inside", (w, h) => {
    rect(0, 0, w, h, 0, grad(c, [0, 0], [0, h], ["#515d64", "#c2c5b4", "#758386", "#4f5656"]));
    rect(0, 9, w, 10, 0, "#fff9dd");
    for (let a = -38; a < w; a += 159) {
      rect(a, 35, 147, 69, 8, "#2d414f", 5, "#dedacb");
      rect(a + 6, 41, 134, 25, 2, "#435863");
      rect(a + 32, 25, 2, 97, 0, "#cad0c7");
    }
    if (p.ext && p.metro) for (let a = 14; a < w; a += 46) {
      rect(a, 23, 2, 22, 1, "#bdb9ab");
      c.beginPath();
      c.arc(a + 1, 49, 6, 0, Math.PI * 2);
      c.strokeStyle = "#efe4d6";
      c.lineWidth = 2;
      c.stroke();
    }
    for (let a = 3; a < w; a += 52) {
      rect(a, 107, 48, 50, 10, x ? "#725a54" : d ? "#21594c" : p.ext && p.metro ? p.band : p.ext && (p.hsr || p.drawn || p.id.startsWith("temu")) ? "#7d4c54" : "#315273");
      if (x || p.ext && (p.hsr || p.drawn || p.id.startsWith("temu"))) rect(a + 6, 107, 35, 16, 2, "#d4d5cb");
      if (a % 3 === 0) {
        circle(a + 22, 81, 12, "#29323a");
        rect(a + 4, 93, 39, 29, 12, "#374549");
      }
    }
  });
  for (const car of cars) if (!car.ext) tile(numberTile(car.i), (w, h) => {
    rect(0, 0, w, h, 0, x ? "#edede8" : "#c3cacb");
    text(car.number || "", w / 2, h / 2, 32, "#192637", w - 5);
  });
  for (const car of cars) if (car.cab && !car.ext && !m) tile(headTile(car.i), (w, h) => {
    rect(0, 0, w, h, 0, x ? "#101a20" : d ? "#263337" : "#185193");
    const label = car.number ? d ? "DRC " + car.number.slice(-4) : car.number : "";
    text(label, w / 2, h / 2, 21, "#ecefe9", w - 4);
  });
  const img = c.getImageData(0, 0, N, N), v = img.data;
  for (let j = 0; j < v.length; j += 4) {
    if (v[j] > 215 && v[j + 1] < 58 && v[j + 2] > 193) {
      v[j] = 20;
      v[j + 1] = 38;
      v[j + 2] = 47;
      v[j + 3] = 0;
    } else if (p.ext) {
      const spill = Math.min(v[j], v[j + 2]) - v[j + 1];
      if (spill > 98 || spill > 14 && Math.abs(v[j] - v[j + 2]) < 13) {
        v[j] = v[j + 1] * 0.89;
        v[j + 2] = v[j + 1] + 9;
      }
    }
  }
  const ya = new Uint8Array(2 * N * N), chroma = new Uint8ClampedArray(N * N / 2);
  for (let y = 0; y < N; y += 2) for (let x2 = 0; x2 < N; x2 += 2) {
    let b = 0, r = 0;
    for (let t = 0; t < 4; t++) {
      const i = (y + (t >> 1)) * N + x2 + (t & 1), j = i * 4;
      const l = v[j] * 0.299 + v[j + 1] * 0.587 + v[j + 2] * 0.114;
      ya[i * 2] = Math.round(l);
      ya[i * 2 + 1] = v[j + 3];
      b += (v[j + 2] - l) * 0.564;
      r += (v[j] - l) * 0.713;
    }
    const n = y * N / 2 + x2;
    chroma[n] = 128 + b * 0.25;
    chroma[n + 1] = 128 + r * 0.25;
  }
  const make = (data, n) => {
    const t = new T.DataTexture(new Uint8Array(data.buffer), n, n, T.RGFormat);
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    t.name = p.title + (n === N ? " 車身亮度與玻璃" : " 車身色度");
    return t;
  };
  return { light: make(ya, N), chroma: make(chroma, N / 2) };
}
