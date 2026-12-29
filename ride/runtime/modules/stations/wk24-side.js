import { pace } from "../motion/pace.js";
import { alignment, atStop } from "./align.js";
const { elevatedCast, platformLevel78, elapsed78 } = globalThis.RailCrowd135;
const cells = {
  name: [381, 563, 721, 148],
  band0: [1, 1, 1508, 179],
  band1: [1, 187, 1508, 179],
  go0: [1519, 1, 1118, 179],
  go1: [1519, 187, 1118, 179],
  exit: [1, 563, 374, 109],
  route: [1, 1751, 1618, 292],
  help: [2411, 1751, 650, 284]
};
const signs = [-1, 1], pitch = 5.875;
const { abs, min, max, ceil, round, sin, cos, hypot } = Math;
const ink = 1583411, steel = 5728115, aluminium = 12109001, silver = 14870758;
const rubber = 2239280, warning = 16038977, light = 16775395;
function geometry(T, trip, data, root, side, d, h, texture) {
  const origin = trip.at(data.s), frames = /* @__PURE__ */ new Map(), colours = /* @__PURE__ */ new Map(), batches = /* @__PURE__ */ new Map();
  root.position.set(origin.x, origin.y + h, origin.z);
  function point([x, y, s]) {
    let frame = frames.get(s);
    if (!frame) {
      const at = data.s + s, p = trip.at(at), a = trip.angle(at);
      frame = [p.x - origin.x, p.y - origin.y, p.z - origin.z, side * cos(a), -side * sin(a)];
      frames.set(s, frame);
    }
    return [frame[0] + (x + d) * frame[3], frame[1] + y, frame[2] + (x + d) * frame[4]];
  }
  const low = !!trip.style?.low;
  let slide = 0;
  function quad(a, b, c, e, col, kind = "body", shade = 1, uv = null) {
    if (low && (kind === "signal" || kind === "lamp")) kind = "body";
    const key = slide && !low ? "leaf-" + kind : kind;
    let g = batches.get(key);
    if (!g) {
      g = { kind, p: [], rgb: [], uv: [], idx: [], end: slide || low ? [] : null };
      batches.set(key, g);
    }
    const start = g.p.length / 3;
    let rgb = colours.get(col);
    if (!rgb) {
      rgb = new T.Color(col);
      colours.set(col, rgb);
    }
    let i = 0;
    for (const v of [a, b, c, e]) {
      g.p.push(...point(v));
      if (g.end) g.end.push(...point([v[0], v[1], v[2] + slide]));
      const k = typeof shade === "number" ? shade : shade[i++];
      if (uv) continue;
      if (kind === "glass") g.rgb.push(rgb.r, rgb.g, rgb.b, k);
      else g.rgb.push(rgb.r * k, rgb.g * k, rgb.b * k);
    }
    if (uv) g.uv.push(...uv);
    g.idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  function prism(a, b, c, e, f, g, i, j, col, kind) {
    quad(a, b, c, e, col, kind, 0.87);
    quad(f, j, i, g, col, kind, 0.8);
    quad(a, e, j, f, col, kind, [0.73, 1, 1, 0.73]);
    quad(b, g, i, c, col, kind, [0.71, 0.71, 0.94, 0.94]);
    quad(e, c, i, j, col, kind, 1.08);
    quad(a, f, g, b, col, kind, 0.62);
  }
  function box(x, y, s, w, H, l, col, kind) {
    if (w <= 0 || H <= 0 || l <= 0) return;
    const a = x - w / 2, b = x + w / 2, u = y - H / 2, v = y + H / 2, i = s - l / 2, j = s + l / 2;
    if (low && w <= 0.29 && l > w * 1.44 && H > 0.017) {
      quad([a, u, i], [a, u, j], [a, v, j], [a, v, i], col, kind);
      quad([a, v, i], [a, v, j], [b, v, j], [b, v, i], col, kind);
      return;
    }
    if (low && l < 0.18 && w > 0.28) {
      quad([a, u, i], [a, v, i], [b, v, i], [b, u, i], col, kind);
      quad([a, v, i], [a, v, j], [b, v, j], [b, v, i], col, kind);
      return;
    }
    prism([a, u, i], [b, u, i], [b, v, i], [a, v, i], [a, u, j], [b, u, j], [b, v, j], [a, v, j], col, kind);
  }
  function beam(a, b, w, H, col, kind) {
    const x = b[0] - a[0], y = b[1] - a[1], s = b[2] - a[2], k = hypot(x, s), l = hypot(k, y);
    if (k < 1e-7) return box(a[0], a[1] + y / 2, a[2], w, l, H, col, kind);
    const edge = (p, u, v) => [p[0] + (s * w * u - x * y / l * H * v) / (2 * k), p[1] + v * H * k / (2 * l), p[2] - (x * w * u + s * y / l * H * v) / (2 * k)];
    const end = (p) => [edge(p, -1, -1), edge(p, 1, -1), edge(p, 1, 1), edge(p, -1, 1)];
    prism(...end(a), ...end(b), col, kind);
  }
  async function finish(pause) {
    let body78;
    const moving = [], materials = /* @__PURE__ */ new Map();
    for (const [name, b] of batches) {
      if (pause.due()) await pause();
      const g = new T.BufferGeometry(), k = b.kind, glass = k === "glass", art = k === "art";
      const attr = new T.Float32BufferAttribute(b.p, 3);
      g.setAttribute("position", attr);
      g.setAttribute(art ? "uv" : "color", new T.Float32BufferAttribute(art ? b.uv : b.rgb, art ? 2 : glass ? 4 : 3));
      g.setIndex(b.idx);
      if (k === "body") { g.computeVertexNormals(); if (name === "body") body78 = g; }
      g.computeBoundingSphere();
      if (b.end) {
        g.boundingSphere.radius += 1.1;
        moving.push({ attr, closed: attr.array.slice(), open: new Float32Array(b.end) });
      }
      if (!materials.has(k)) {
        const opt = { side: T.DoubleSide, vertexColors: !art };
        const m = k === "body" ? new T.MeshLambertMaterial({ ...opt, emissive: 1448219 }) : new T.MeshBasicMaterial({
          ...opt,
          transparent: glass,
          depthWrite: !glass,
          toneMapped: false,
          ...art ? { map: texture, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -3 } : {}
        });
        m.forceSinglePass = true;
        materials.set(k, m);
      }
      const mesh = new T.Mesh(g, materials.get(k));
      mesh.name = "側式月台 " + name;
      mesh.receiveShadow = k === "body";
      root.add(mesh);
    }
    frames.clear();
    batches.clear();
    root.userData.leaves = moving; // 對面那座月台照抄時，門要用關著的樣子
    let last = 0, posed;
    return {
      move(amount, time, now) {
        // 等車的人站著不動。姿勢的時間沒變，算出來就跟上次一樣，不必每格重算再重傳。
        const idle = globalThis.rideIdle35();
        if (body78 && people78.length && idle !== posed) {
          posed = idle;
          const {position, normal} = body78.attributes;
          position.clearUpdateRanges(); normal.clearUpdateRanges();
          for (const {actor, yaw, anchor, idx, i} of people78) {
            const t=idle+idx*2.37, ph=.78*t, phone=idx%2?.87-.21*cos(t*.7):0;
            actor.pose({time:t,shift:.017*sin(.7*ph),breath:sin(1.5*t),turn:(phone?.09:.34)*sin(.58*ph),phone,swipe:Math.max(0,sin(2.7*t))**4});
            actor.geometry.rotateY(yaw).translate(...anchor);
            const a=actor.geometry.attributes;
            position.array.set(a.position.array,i*3); normal.array.set(a.normal.array,i*3);
            position.addUpdateRange(i*3,a.position.array.length); normal.addUpdateRange(i*3,a.normal.array.length);
          }
          position.needsUpdate=normal.needsUpdate=true;
        }
        if (last !== amount) {
          for (const { attr, closed, open } of moving) {
            for (let i = 0; i < closed.length; i++) attr.array[i] = closed[i] + amount * (open[i] - closed[i]);
            attr.needsUpdate = true;
          }
          last = amount;
        }
        const flash = materials.get("signal");
        if (flash) flash.color.setHex(amount > 0 ? cos(time * 8) > 0 ? 16757291 : 6898731 : 9430206);
      },
      release() {
        for (const p of people78) p.actor.geometry.dispose();
        for (const mesh of root.children) mesh.geometry.dispose();
        for (const m of materials.values()) m.dispose();
        moving.length = 0;
        root.clear();
      }
    };
  }
  const people78 = [];
  function combine(geo, actor, yaw, anchor, idx) {
    const b = batches.get("body"), i = b.p.length / 3;
    if (!trip.style?.low) people78.push({ actor, yaw, anchor, idx, i });
    for (const v of geo.attributes.position.array) {
      b.p.push(v);
      b.end?.push(v);
    }
    const attr = geo.attributes.color;
    for (let n = 0; n < attr.count; n++) b.rgb.push(attr.getX(n), attr.getY(n), attr.getZ(n));
    for (const v of geo.index.array) b.idx.push(i + v);
  }
  return { point, combine, quad, box, beam, finish, set slide(v) {
    slide = v;
  } };
}
export async function makeStation(T, trip, data, base, quick) {
  if (data.headOffset == null && !data.doorCenters && /^mrt-(Y|BR)-/.test(trip.id) && Number.isFinite(trip.length)) {
    const br2 = trip.id.startsWith("mrt-BR"), offset = min(32, trip.length * 0.08);
    const centers = br2 ? [-3.1, 3.1] : [-5.8875, 0, 5.8875];
    data = { ...data, doorCenters: Array.from({ length: 10 }, (_, i) => i - 4).flatMap((n) => centers.map((x) => x + (br2 ? 6.98 : 13.4075) - offset + n * (br2 ? 13.78 : 16.76))) };
  }
  // 中和站的側式月台採停車表的月台範圍，避免末端的門片遭裁切。
  if (trip.id.startsWith("mrt-Y-") && data.spec?.code === "Y12") {
    const pf = window.stop90.platform(trip.id, trip.i + Number(!!data.s));
    if (pf) data = { ...data, cap: Math.max(data.cap, -pf[0], pf[1]) };
  }
  const align = alignment(trip.id, data.headOffset);
  if (align) data = { ...data, doorCenters: data.doorCenters ?? align.doorCenters };
  const spec = data.spec || {}, p = data.palette ?? spec.palette ?? {}, roof = data.roof ?? spec.roof ?? {};
  const low = !!trip.style?.low, br = !!trip.style?.rubber, dir = trip.id?.endsWith("-b") ? -1 : 1;
  const side = data.side ?? spec.side, w = data.w ?? spec.w, cap = data.cap ?? spec.cap ?? spec.len / 2;
  const d = data.d ?? spec.d, h = data.h ?? spec.h;
  if (abs(side) !== 1 || ![data.s, w, cap, d, h].every(Number.isFinite) || w <= 0 || cap <= 0) throw Error("側式月台 需要行車側別與月台完整尺寸");
  const psd = data.psd ?? spec.psd ?? spec.psdHint ?? (br ? "full" : "half");
  const full = psd === "full", gated = full || psd === "half";
  const line = data.colour ?? spec.colour ?? trip.color ?? p.fascia ?? 4358807;
  const fascia = p.fascia ?? p.orange ?? p.roofEdge ?? p.tileBand ?? line;
  const ceilCol = p.ceil ?? p.soffit ?? p.tile ?? 15001571, post = p.column ?? p.col ?? p.body ?? 13950686;
  const floor = p.floor ?? p.platformTop ?? 13290438, wall = p.wall ?? p.tile ?? p.clad ?? 12766413;
  const glass = p.glass ?? 8366770, nameBoard = p.nameBoard ?? ink;
  const root = new T.Group();
  root.name = "側式月台 " + (spec.code ?? "") + " 高架側式月台";
  const art = data.art91 ?? data.art;
  const borrowed = art?.isTexture ? art : art?.texture;
  const image = art?.canvas ?? art?.image ?? (art?.getContext ? art : null);
  const texture = borrowed ?? (image ? new T.Texture(image) : null);
  if (texture && !borrowed) {
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = low ? 4 : 8;
    texture.needsUpdate = true;
  }
  const kit = geometry(T, trip, data, root, side, d, h, texture);
  const { box, quad, beam } = kit;
  const slots = [], columns = [], doors = [];
  const band = dir > 0 ? "band0" : "band1", go = dir > 0 ? "go0" : "go1";
  const rect = (id) => art?.uv?.[id] ?? art?.rects?.[id] ?? cells[id];
  const height = (id, width) => width * rect(id)[3] / rect(id)[2];
  function label(id, x, y, s, width, nx2 = -1, ns = 0) {
    const [u, v, W, H2] = rect(id), dy = height(id, width) / 2;
    const dx = -ns * side * width / 2, ds = nx2 * side * width / 2;
    slots.push({ id, x, y, s, width, height: 2 * dy, nx: nx2, ns });
    const left2 = u / 3072, right2 = (u + W) / 3072, top2 = 1 - v / 2048, bottom = 1 - (v + H2) / 2048;
    const uv = texture ? [left2, bottom, right2, bottom, right2, top2, left2, top2] : null;
    quad(
      [x - dx, y - dy, s - ds],
      [x + dx, y - dy, s + ds],
      [x + dx, y + dy, s + ds],
      [x - dx, y + dy, s - ds],
      id === band ? line : nameBoard,
      texture ? "art" : "body",
      1,
      uv
    );
  }
  function panel(id, x, y, s, width) {
    const H2 = height(id, width);
    box(x + 0.043, y, s, 0.084, H2 + 0.075, width + 0.08, nameBoard);
    box(x + 0.019, y - H2 / 2 - 0.027, s, 0.045, 0.016, width + 0.04, line);
    label(id, x - 5e-3, y, s, width);
  }
  function pane(x, y0, y1, a, b, col = glass, alpha = 0.27) {
    quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a], col, "glass", [alpha * 1.22, alpha * 1.22, alpha * 0.61, alpha * 0.61]);
  }
  function strip(x, y, s, width, length2, col, shade = 1) {
    quad(
      [x - width / 2, y, s - length2 / 2],
      [x + width / 2, y, s - length2 / 2],
      [x + width / 2, y, s + length2 / 2],
      [x - width / 2, y, s + length2 / 2],
      col,
      "body",
      shade
    );
  }
  const pause = pace(quick);
  const wellW = min(1.65, max(0.72, w - 1.84)), back = w - 0.46, front = back - wellW;
  const wellL = min(6.4, cap * 0.28);
  const wells = signs.map((j) => ({ s: j * cap * 0.57, dir: j, length: wellL, auto: j === 1 }));
  // 樓梯口佔掉月台裡側：告訴人物那支，經過時靠外側走
  (trip.well135 ??= [])[+!!data.s] = { front, spans: wells.map((q) => [data.s + q.s - q.length / 2, data.s + q.s + q.length / 2]) };
  const lift = -cap * 0.245;
  const free = (s, r) => abs(s - lift) > 1.24 + r && wells.every((q) => abs(s - q.s) > q.length / 2 + 0.16 + r);
  const divisions = ceil(cap / (low ? 2.1 : 0.61)), step = cap / divisions;
  const cuts = Array.from({ length: 2 * divisions + 1 }, (_, i) => (i - divisions) * step);
  for (const q of wells) for (const j of signs) cuts.push(q.s + j * q.length / 2);
  cuts.sort((a, b) => a - b);
  const nx = max(2, round(w / (low ? 1.04 : 0.62))), tile = w / nx;
  for (let i = 1; i < cuts.length; i++) {
    if (pause.due()) await pause();
    let pave = function(left2, right2) {
      box((left2 + right2) / 2, -(h + 0.42) / 2, s, right2 - left2, h + 0.42, l, 7962493);
      for (let j = 0; j < nx; j++) {
        const u = max(left2, tile * j), v = min(right2, tile * (j + 1));
        if (v - u < 6e-3) continue;
        const dim = (x) => 0.98 - 0.24 * max(0, 1 - abs(w - x) / 0.85) - 0.27 * max(0, 1 - x / 0.53);
        const k = 0.94 + 0.055 * sin(73 * i + 31 * j);
        strip((u + v) / 2, 2e-3, s, v - u - 5e-3, l - 5e-3, floor, [dim(u) * k, dim(v) * k, dim(v) * k, dim(u) * k]);
      }
    };
    const a = cuts[i - 1], b = cuts[i], l = b - a, s = (a + b) / 2;
    if (l < 1e-5) continue;
    const hole = wells.some((q) => abs(s - q.s) < q.length / 2);
    if (hole) {
      pave(0, front);
      pave(back, w);
    } else pave(0, w);
    box(0.178, -(h + 0.55) / 2, s, 0.36, h + 0.29, l, p.platformSide ?? steel);
    box(0.053, -0.086, s, 0.112, 0.16, l, aluminium);
    strip(0.102, 6e-3, s, 0.196, l, 15656654);
    strip(0.367, 6e-3, s, 0.041, l, ink);
    strip(0.554, 9e-3, s, 0.265, l - 8e-3, warning);
    strip(0.717, 7e-3, s, 0.043, l, steel);
    if (!low) {
      for (const offset of [-0.083, 0, 0.083]) strip(0.554 + offset, 0.012, s, 0.032, l - 0.043, 16767607);
      box(0.025, -0.291, s, 0.08, 0.041, l, rubber);
    }
  }
  if (!quick) await pause();
  const H = roof.height ?? (br ? 4.22 : 4.77), cover = roof.halfLength || cap;
  const opposite = max(2.3, min(5.6, (roof.halfWidth || 6) - w * 0.22));
  const left = -d - opposite, right = w, mid = (left + right) / 2;
  const slope = roof.slope ?? 0.124, top = (x) => H + slope * min(x - left, right - x);
  const roofCol = p.roof ?? p.canopy ?? p.tileDark ?? 8690079;
  const rib = p.tileBand ?? 9675429;
  const segments = ceil(cover / (low ? 5 : 2.55)), span = cover / segments;
  for (let k = -segments; k < segments; k++) {
    if (pause.due()) await pause();
    const s = (k + 0.5) * span;
    for (const end of [left - 0.31, right + 0.31]) {
      const run = end - mid, slopeLength = hypot(run, top(end) - top(mid));
      beam([mid, top(mid) + 0.07, s], [end, top(end) + 0.07, s], span + 1e-3, 0.14, ceilCol);
      beam([mid, top(mid) + 0.18, s], [end, top(end) + 0.18, s], span, 0.08, roofCol);
      box(end, H - 0.045, s, 0.164, 0.42, span, fascia);
      box(end, H - 0.29, s, 0.126, 0.056, span, steel);
      box(end, H + 0.171, s, 0.194, 0.05, span, silver);
      if (!low) box(end, H - 0.18, s, 0.176, 0.031, span, line);
      const n = ceil(slopeLength / (low ? 1.42 : 0.71));
      for (let i = 1; i < n; i++) {
        const x = mid + run * i / n;
        box(x, top(x) - 0.038, s, 0.061, 0.084, span, rib);
        if (!low) box(x, top(x) + 0.235, s, 0.039, 0.059, span, aluminium);
      }
      beam([mid, top(mid) - 0.044, k * span], [end, top(end) - 0.044, k * span], 0.047, 0.103, steel);
    }
    box(mid, top(mid) + 0.212, s, 0.47, 0.096, span, aluminium);
    const bottom = full ? 3.1 : H - 0.56;
    box(0.154, (top(0.154) + bottom) / 2, s, 0.22, top(0.154) - bottom, span, ceilCol);
    box(0.154, bottom + 0.106, s, 0.258, 0.187, span, fascia);
    box(0.154, bottom - 0.026, s, 0.271, 0.071, span, ink);
    box(0.154, bottom + 0.237, s, 0.23, 0.032, span, line);
    for (const x of [0.658, min(w - 0.53, max(1.43, w * 0.48) + 0.51)]) {
      box(x, H - 0.37, s, 0.263, 0.142, span, steel);
      box(x, H - 0.445, s, 0.207, 0.047, span - 0.126, light, "lamp");
      if (!low) {
        box(x, (top(x) + H - 0.3) / 2, s, 0.055, top(x) - H + 0.3, 0.052, aluminium);
        for (const j of signs) box(x + j * 0.124, H - 0.42, s, 0.028, 0.084, span, silver);
      }
    }
  }
  const colX = w - 0.22;
  const bay = cap / ceil(cap / 3.1);
  for (let n = -ceil(cover / bay); n <= ceil(cover / bay); n += 1) {
    if (pause.due()) await pause();
    const s = (n + 0.5) * bay;
    if (n % (low ? 4 : 3) === 0 && abs(s) < min(cap, cover) - 1.1) columns.push(s);
  }
  const endPost = min(cap, cover) - 0.32;
  for (const j of signs) if (columns.every((s) => abs(s - j * endPost) > 1.65)) columns.push(j * endPost);
  columns.sort((a, b) => a - b);
  function truss(s) {
    const bottom = H - 0.63;
    box(mid, bottom, s, right - left + 0.51, 0.115, 0.21, steel);
    for (const end of [left - 0.25, right + 0.25]) {
      beam([mid, top(mid) - 0.123, s], [end, top(end) - 0.123, s], 0.207, 0.16, aluminium);
      const count2 = low ? 4 : 6;
      for (let i = 0; i < count2; i++) {
        const a = mid + (end - mid) * i / count2, b = mid + (end - mid) * (i + 1) / count2;
        beam([a, i % 2 ? bottom : top(a) - 0.144, s], [b, i % 2 ? top(b) - 0.144 : bottom, s], 0.072, 0.085, rib);
      }
    }
    if (!low) box(mid, bottom - 0.076, s, right - left + 0.53, 0.048, 0.238, aluminium);
  }
  for (const s of columns) {
    if (pause.due()) await pause();
    truss(s);
    box(colX, (H - 0.62) / 2, s, 0.322, H - 0.62, 0.41, post);
    box(colX, 0.255, s, 0.407, 0.51, 0.485, steel);
    box(colX, 1.714, s, 0.343, 0.223, 0.432, line);
    box(colX, H - 0.78, s, 0.43, 0.32, 0.682, fascia);
    beam([colX, H - 1.38, s], [colX - 1.29, H - 0.654, s], 0.183, 0.14, post);
    if (!low) {
      for (const y of [0.54, 1.57, 1.856, H - 0.98]) box(colX, y, s, 0.37, 0.046, 0.453, aluminium);
      for (const j of signs) {
        box(colX - 0.167, 1.049, s + j * 0.168, 0.015, 0.966, 0.018, ink);
        beam([colX, H - 1.15, s], [colX, H - 0.29, s + j * min(1.25, cover - abs(s))], 0.117, 0.122, aluminium);
      }
    }
  }
  for (const j of signs) {
    if (pause.due()) await pause();
    const s = j * (cover - 0.11);
    truss(s);
    for (const end of [left - 0.34, right + 0.34]) {
      beam([mid, top(mid) + 0.025, s], [end, top(end) + 0.025, s], 0.221, 0.353, fascia);
      beam([mid, top(mid) - 0.156, s], [end, top(end) - 0.156, s], 0.241, 0.047, silver);
      beam([mid, top(mid) + 0.21, s], [end, top(end) + 0.21, s], 0.245, 0.06, roofCol);
    }
  }
  const cellsPerSide = ceil(cap / (low ? 3.22 : 1.61)), length = cap / cellsPerSide;
  for (let k = -cellsPerSide; k < cellsPerSide; k++) {
    if (pause.due()) await pause();
    const s = (k + 0.5) * length;
    box(w - 5e-3, 0.257, s, 0.157, 1.146, length, wall);
    box(w - 0.058, 0.103, s, 0.109, 0.196, length, steel);
    box(w - 0.016, 0.866, s, 0.189, 0.094, length, fascia);
    box(w - 0.021, 1.069, s, 0.089, 0.062, length, aluminium);
    box(w, 1.85, k * length, 0.094, 2.075, 0.075, steel);
    box(w, 2.822, s, 0.136, 0.119, length, aluminium);
    if (p.louvre) {
      for (let j = 0; j < 10; j++) box(w, 1.15 + j * 0.169, s, 0.104, 0.094, length, p.louvre);
    } else {
      pane(w, 0.908, 2.8, k * length, (k + 1) * length, glass, 0.35);
      if (!low) {
        box(w, 1.356, s, 0.041, 0.046, length, silver);
        box(w, 1.275, s, 0.041, 0.017, length, silver);
      }
    }
  }
  for (const j of signs) {
    if (pause.due()) await pause();
    const s = j * (cap - 0.066);
    box(w / 2, -(h + 0.421) / 2, s, w, h + 0.419, 0.138, p.platformSide ?? steel);
    const r = ceil(w / 0.97);
    for (let i = 0; i <= r; i++) box(0.078 + (w - 0.156) * i / r, 0.642, s, 0.073, 1.29, 0.078, aluminium);
    for (const y of [0.113, 0.65, 1.233]) box(w / 2, y, s, w, 0.072, 0.086, steel);
    box(w / 2, 1.288, s, w, 0.036, 0.088, fascia);
    for (let i = 0; i < r; i++) {
      const x = 0.078 + (w - 0.156) * i / r, t = (w - 0.156) / r;
      quad([x, 0.161, s], [x + t, 0.161, s], [x + t, 1.2, s], [x, 1.2, s], glass, "glass", 0.32);
    }
  }
  if (!quick) await pause();
  for (const { s, dir: j, length: l, auto } of wells) {
    if (pause.due()) await pause();
    const start = s - j * l / 2, end = s + j * l / 2, center = (front + back) / 2;
    const count2 = ceil(l / (auto ? 0.38 : 0.316)), tread = l / count2, rise = tread * (auto ? 0.54 : 0.51);
    const width = wellW - 0.18;
    box(center, -1.21, end - j * 0.06, wellW, 2.4, 0.11, ink);
    box(center, -2.42, s, wellW, 0.08, l, ink);
    for (let i = 0; i < count2; i++) {
      const z = start + j * (i + 0.5) * tread, y2 = -(i + 1) * rise;
      box(center, y2 - 0.102, z, width, 0.204, tread, auto ? steel : wall);
      box(center, y2 + 4e-3, z - j * (tread / 2 - 0.018), width, 0.01, 0.034, auto ? warning : silver);
      if (!low && auto) for (let m = 1; m < 9; m++) strip(center + width * (m / 9 - 0.5), y2 + 7e-3, z, 9e-3, tread - 0.073, ink);
    }
    for (const x of [front + 0.04, back - 0.04]) {
      box(x, -1.2, s, 0.082, 2.38, l, steel);
      box(x, 0.116, s, 0.094, 0.224, l, aluminium);
      pane(x, 0.218, 1.071, s - l / 2, s + l / 2, glass, 0.52);
      for (let i = 0; i <= 4; i++) box(x, 0.572, start + j * i * l / 4, 0.069, 1.13, 0.056, steel);
      box(x, 1.108, s, 0.098, 0.069, l + 0.058, silver);
      const inward = x === front + 0.04 ? 1 : -1;
      const a = x + inward * 0.091;
      beam([a, 0.896, start], [a, 0.896 - l * rise / tread, end], auto ? 0.097 : 0.054, 0.061, auto ? rubber : silver);
      if (auto) {
        beam([a, 0.791, start], [a, 0.791 - l * rise / tread, end], 0.087, 0.112, aluminium);
        box(x, 0.52, start, 0.139, 1.034, 0.158, steel);
        box(x, 0.874, start - j * 0.084, 0.084, 0.064, 0.019, 8771763, "lamp");
      } else {
        box(a, 0.448, start, 0.043, 0.893, 0.052, steel);
        beam([a, 0.63, start], [a, 0.63 - l * rise / tread, end], 0.047, 0.047, silver);
      }
    }
    box(center, 0.53, end, wellW, 1.06, 0.084, wall);
    box(center, 1.109, end, wellW, 0.068, 0.093, silver);
    for (let i = 0; i < 3; i++) strip(center, 0.017, start - j * (0.069 + i * 0.083), wellW, 0.061, warning);
    const boardW2 = min(1.34, wellW + 0.11), y = 2.49;
    box(center, y, start, boardW2 + 0.067, height("exit", boardW2) + 0.065, 0.122, ink);
    for (const n of signs) {
      label("exit", center, y, start + n * 0.066, boardW2, 0, n);
      const x = center + n * boardW2 * 0.31;
      box(x, (top(x) + y) / 2, start, 0.032, top(x) - y, 0.032, steel);
    }
  }
  const face = w - min(1.92, w - 1.48), depth = back - face;
  box((face + back) / 2, 1.48, lift, depth, 2.96, 2.14, wall);
  box(face - 0.028, 1.179, lift, 0.073, 2.358, 1.63, ink);
  for (const j of signs) {
    if (pause.due()) await pause();
    box(face - 0.076, 1.089, lift + j * 0.331, 0.031, 2.176, 0.648, aluminium);
    box(face - 0.115, 1.121, lift + j * 0.735, 0.162, 2.242, 0.124, steel);
    box(face - 0.088, 1.101, lift + j * 0.068, 0.017, 2.147, 0.031, silver);
  }
  box(face - 0.112, 2.294, lift, 0.155, 0.158, 1.584, steel);
  box(face - 0.146, 0.031, lift, 0.293, 0.047, 1.54, aluminium);
  box(face - 0.052, 1.106, lift + 0.917, 0.111, 0.312, 0.133, ink);
  for (const j of signs) box(face - 0.11, 1.106 + j * 0.056, lift + 0.917, 0.017, 0.037, 0.039, light, "lamp");
  panel("name", face - 0.107, 2.654, lift, 1.78);
  function bench(s) {
    const x = w - 0.858;
    box(x, 0.296, s, 0.128, 0.139, 1.76, steel);
    for (const j of signs) {
      box(x, 0.159, s + j * 0.63, 0.18, 0.318, 0.084, aluminium);
      box(x, 0.027, s + j * 0.63, 0.547, 0.044, 0.116, steel);
    }
    for (let i = -1; i <= 1; i++) {
      const z = s + i * 0.565, col = i ? aluminium : fascia;
      beam([x - 0.265, 0.469, z], [x - 0.185, 0.428, z], 0.529, 0.057, col);
      beam([x - 0.185, 0.428, z], [x + 0.149, 0.417, z], 0.529, 0.057, col);
      beam([x + 0.149, 0.417, z], [x + 0.229, 0.49, z], 0.529, 0.063, col);
      beam([x + 0.229, 0.49, z], [x + 0.326, 0.913, z], 0.529, 0.057, col);
      if (!low) for (let k = -2; k <= 2; k++) box(x + 0.252 + k * 0.01, 0.745 + k * 0.044, z, 0.052, 0.012, 0.34, steel);
    }
    for (const j of signs) {
      box(x, 0.514, s + j * 0.867, 0.042, 0.321, 0.047, steel);
      box(x, 0.679, s + j * 0.867, 0.41, 0.041, 0.061, silver);
    }
  }
  const spacing = max(8, min(13, cap / 4));
  const shift = br && side === 1 ? 0.35 : full ? 0.84 : 0.83;
  for (let k = -4; k <= 4; k++) {
    if (pause.due()) await pause();
    const s = k * spacing + shift;
    if (abs(s) > min(cover, cap) - 2.55 || abs(abs(s) - (min(cap, cover) - 14)) < 4.6) continue;
    const id = k % 2 ? go : band, size = k % 2 ? 3.04 : 4.04;
    const x = full ? 8e-3 : min(1.27, front - 0.12), y = full ? 2.77 : 2.748;
    panel(id, x, y, s, size);
    if (!full) for (const j of signs) {
      const z = s + j * size * 0.357;
      box(x + 0.038, (y + top(x)) / 2, z, 0.041, top(x) - y, 0.055, steel);
      box(x + 0.038, y + height(id, size) / 2 + 0.065, z, 0.086, 0.116, 0.074, aluminium);
    }
  }
  const bounds = [-cap, ...columns, cap];
  let count = 0;
  for (let i = 1; i < bounds.length; i++) {
    if (pause.due()) await pause();
    const a = bounds[i - 1] + 0.43, b = bounds[i] - 0.43;
    if (b - a < 2.96) continue;
    const centers = [(a + b) / 2, a + 1.45, b - 1.45];
    const s = centers.find((z) => free(z, 1.43));
    if (s == null) continue;
    const id = ["name", "route", "name", "help"][count++ % 4], size = id === "help" ? 1.57 : 2.77;
    for (const j of signs) box(w - 0.153, 1.37, s + j * size * 0.39, 0.114, 1.695, 0.049, steel);
    panel(id, w - 0.265, 1.716, s, size);
    if (id === "name") bench(s);
  }
  if (!quick) await pause();
  if (gated) {
    let fixed = function(a, b) {
      const l = b - a;
      if (l < 5e-3) return;
      const n2 = max(1, ceil(l / (low ? 4.3 : 2.28))), q = l / n2;
      for (let i = 0; i < n2; i++) {
        const s = a + (i + 0.5) * q;
        pane(edge, 0.189, y - 0.054, s - q / 2, s + q / 2, glass, 0.29);
        box(edge, 0.102, s, 0.143, 0.204, q, aluminium);
        box(edge, 0.042, s, 0.147, 0.054, q + 6e-3, steel);
        box(edge, y - 0.056, s, 0.126, 0.112, q, steel);
        box(edge, y - 0.023, s, 0.134, 0.037, q + 6e-3, line);
        box(edge, full ? 1.142 : 0.803, s, 0.059, 0.032, q, silver);
        // 門柱頂收進蓋板裡：兩片同高會搶著顯示，走動時一直閃；飾條兩頭各多 3 公厘，跟蓋板的端面錯開
        box(edge, y / 2 - 0.01, s - q / 2, 0.106, y - 0.02, 0.053, aluminium);
        if (!low) {
          box(edge, 0.224, s, 0.067, 0.025, q, ink);
          box(edge, full ? 1.213 : 0.861, s, 0.048, 0.019, q, silver);
          box(edge, y - 0.113, s, 0.049, 0.02, q - 6e-3, rubber);
        }
      }
    };
    const config = spec.train ?? {}, n = (config.cars ?? (br ? 4 : 6)) * (config.doorsPerCar ?? (br ? 2 : 4));
    const plan = data.doorCenters ?? Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * (config.lengthM ?? pitch * n) / n);
    for (const s of plan) if (abs(s) + (br ? 1.37 : 1.246) <= cap) doors.push(s);
    const edge = 0.197, y = full ? 2.341 : 1.259, half = br ? 1.12 : 1.002, postWidth = 0.244;
    let last = -cap;
    for (let i = 0; i < doors.length; i++) {
      if (pause.due()) await pause();
      const s = doors[i];
      fixed(last, s - half - postWidth);
      last = s + half + postWidth;
      box(0.205, 0.016, s, 0.312, 0.024, half * 2, aluminium);
      if (!low) for (let r = -1; r <= 1; r++) for (let k = -11; k <= 11; k++) {
        const x = 0.554 + r * 0.081, z2 = s + k * 0.081;
        strip(x, 0.014, z2, 0.042, 0.045, 13078064);
        strip(x - 6e-3, 0.015, z2 - 4e-3, 0.033, 0.034, 16767856);
      }
      for (const j of signs) {
        const z2 = s + j * (half + postWidth / 2);
        box(edge, y / 2, z2, 0.194, y, postWidth, aluminium);
        box(edge, 0.087, z2, 0.204, 0.174, postWidth + 0.012, steel);
        box(edge, y + 0.033, z2, 0.205, 0.093, postWidth + 0.01, line);
        for (const n2 of signs) {
          box(edge + n2 * 0.099, y * 0.556, z2, 0.017, y * 0.786, 0.126, ink);
          box(edge + n2 * 0.112, y - 0.124, z2, 0.015, 0.061, 0.143, 16777215, "signal");
          if (!low) {
            box(edge + n2 * 0.113, y * 0.598, z2, 0.012, 0.013, 0.069, aluminium);
            box(edge + n2 * 0.112, 0.414, z2, 0.014, 0.055, 0.055, 12602427);
          }
        }
        kit.slide = j * half;
        const t = s + j * half / 2, x = 0.061;
        pane(x, 0.15, y - 0.086, t - half / 2, t + half / 2, glass, 0.227);
        box(x, 0.102, t, 0.068, 0.181, half, aluminium);
        box(x, y - 0.059, t, 0.065, 0.119, half, steel);
        box(x, y - 0.128, t, 0.062, 0.04, half, line);
        box(x, y / 2 - 25e-4, s + j * 0.026, 0.083, y - 5e-3, 0.049, rubber);
        box(x, y / 2 - 25e-4, s + j * (half - 0.025), 0.068, y - 5e-3, 0.048, aluminium);
        box(x, full ? 1.142 : 0.803, t, 0.043, 0.029, half, light);
        if (!low) {
          box(x, 0.063, t, 0.074, 0.027, half, steel);
          for (let k = 0; k < 7; k++) box(x, full ? 1.213 : 0.861, t + (k - 3) * 0.129, 0.037, 0.025, 0.074, light);
        }
        kit.slide = 0;
        // 門片正面跟門柱背面差 5 公厘，斜斜看會從中間看穿出去：貼著門柱內角墊一條，門片照樣從旁邊滑過
        box(0.09745, y / 2 + 0.084, s + j * (half + 8e-3), 5.3e-3, y - 0.172, 0.024, aluminium);
        strip(1.098, 0.014, s + j * 1.029, 0.621, 0.044, ink);
        strip(1.416, 0.014, s + j * 1.254, 0.044, 0.492, ink);
      }
      if (full) {
        box(edge, 2.41, s, 0.217, 0.151, 2.49, ink);
        box(edge - 0.116, 2.412, s, 0.023, 0.045, 1.89, 16777215, "signal");
      }
      const z = (s + (doors[i + 1] ?? s + pitch)) / 2;
      if (z + 1.74 < cap && i + 1 < doors.length && doors[i + 1] - s > 4.88) {
        const id = i % 3 === 2 ? "route" : "name";
        if (full) panel(id, 0.132, 1.648, z, 2.059);
        else if (i % 2 === 0) panel("route", 0.131, 0.611, z, 1.589);
      }
    }
    fixed(last, cap);
    if (full) {
      const n2 = ceil(cap / (low ? 3 : 1.455)), q = cap / n2;
      for (let i = -n2; i < n2; i++) {
        const s = (i + 0.5) * q;
        box(edge, 2.706, s, 0.143, 0.728, q, ceilCol);
        box(edge, 2.441, s, 0.168, 0.138, q, steel);
        box(edge, 2.548, s, 0.18, 0.048, q, line);
        if (!low) for (let k = 0; k < 4; k++) box(edge, 2.679 + k * 0.068, s, 0.147, 0.029, q - 0.147, aluminium);
      }
    }
  }
  const boardW = min(4.45, cap * 0.13);
  for (const j of signs) {
    if (pause.due()) await pause();
    const z = j * (min(cap, cover) - 11.4);
    const px = full ? 0.012 : 1.014, py = full ? 2.77 : 2.805;
    panel("name", px, py, z, boardW);
    for (const u of signs) box(px + 0.03, (py + H) / 2, z + u * boardW * 0.398, 0.052, H - py, 0.066, steel);
  }
  const waiting = [];
  if (data.waiting !== false) {
    const used = /* @__PURE__ */ new Set();
    const stand = doors.slice(1).map((s, i) => (s + doors[i]) / 2);
    const level78 = platformLevel78(trip, !!data.s);
    const limit78 = (low ? [4,2,3,4,5] : [10,4,7,10,14])[level78];
    for (const target of [-16, -22, -28, -10, -4, 3, 9, 16, 23, 29, ...(level78===4 ? [-34,35,-40,41] : [])]) {
      if (waiting.length >= limit78) break;
      const s = stand.filter((x2) => !used.has(x2) && abs(x2) < cap - 1.4).sort((a, b) => abs(a - target) - abs(b - target))[0];
      if (s == null || abs(s - target) > 6) continue;
      used.add(s);
      const i = waiting.length, x = min(1.12 + i % 3 * 0.07, front - 0.43);
      if (x < 0.76) continue;
      const anchor = kit.point([x, 0.022, s]);
      if (pause.due()) await pause();
      const actor = elevatedCast(T, i, low, spec.code ?? (trip.i + Number(!!data.s)));
      const yaw = trip.angle(data.s + s) - side * Math.PI / 2 + (i % 3 - 1) * 0.32;
      actor.geometry.rotateY(yaw).translate(...anchor);
      kit.combine(actor.geometry, actor, yaw, anchor, i);
      if (low) actor.geometry.dispose();
      strip(x, 0.016, s, 0.426, 0.441, 7499625);
      waiting.push([x, s]);
    }
  }
  root.userData.wait135 = waiting.map(([x, s]) => [data.s + s, d + x]);
  const { move, release } = await kit.finish(pause);
  const info = {
    waiting,
    code: spec.code,
    side,
    dir,
    low,
    width: w,
    cap,
    columns,
    doors,
    pitch: align ? null : pitch,
    align,
    slots,
    gate: gated ? psd : "none",
    open: 0,
    calls: root.children.length,
    triangles: root.children.reduce((n, o) => n + o.geometry.index.count / 3, 0)
  };
  function update(st, cam) {
    const open = gated && !!data.s === (st.t >= trip.duration / 2) ? max(0, min(1, st.door || 0)) : 0;
    info.open = open;
    move(open, st.t || 0, elapsed78(trip, !!data.s, st.t || 0));
  }
  function dispose() {
    root.removeFromParent();
    release();
    if (!borrowed) texture?.dispose();
  }
  return { root, info, update, dispose };
}
