import "../../../../runtime/modules/motion/near.js";
import "../../../../runtime/modules/motion/still-text.js";
import { apart } from "../../../../runtime/modules/motion/depth.js";
import { gauges } from "../../../../runtime/modules/motion/gauges.js";
import { mask, watch } from "../../../../runtime/modules/motion/cabin-mask.js";
import { mirror, ripple } from "../../../../runtime/modules/motion/water-mirror.js";
const TINY = 0.6;
const LEAF = 1;
const SLACK = 48;
const STEP = 16;
const CELL = 160;
const BUDGET = 1;
const tile = /^E-?\d+_N-?\d+$/;
let now = null;
function view(c, height = 1) {
  c.updateMatrixWorld();
  const p = c.projectionMatrix.elements, v = c.matrixWorldInverse.elements, e = c.matrixWorld.elements, m = new Float64Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) m[j * 4 + i] += p[k * 4 + i] * v[j * 4 + k];
  const planes = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]].map(([r, s]) => {
    const q = [0, 1, 2, 3].map((j) => m[j * 4 + 3] + s * m[j * 4 + r]), n = Math.hypot(q[0], q[1], q[2]);
    return q.map((x) => x / n);
  });
  const clear = (q, s, extra) => q[0] * s[0] + q[1] * s[1] + q[2] * s[2] + q[3] > -s[3] - extra;
  return {
    x: e[12],
    y: e[13],
    z: e[14],
    yaw: Math.atan2(-e[8], -e[10]),
    focal: p[5] * height / 2,
    span: p[0],
    inView: (box, extra) => {
      for (let i = 0; i < planes.length; i++) {
        const p = planes[i];
        if (p[0] * box[p[0] < 0 ? 0 : 3] + p[1] * box[p[1] < 0 ? 1 : 4] + p[2] * box[p[2] < 0 ? 2 : 5] + p[3] < -extra) return false;
      }
      return true;
    },
    sees: (s, extra = 0) => planes.every((q) => clear(q, s, extra)),
    side: (s, extra) => clear(planes[0], s, extra) && clear(planes[1], s, extra) && clear(planes[4], s, extra)
  };
}
const away = (q, s) => Math.max(0, Math.hypot(s[0] - q.x, s[1] - q.y, s[2] - q.z) - s[3]);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const root = (a) => {
  let C = a.constructor;
  for (; ; ) {
    const P = Object.getPrototypeOf(C);
    if (P === Function.prototype) return C;
    C = P;
  }
};
const simple = (o) => o.isMesh && !Array.isArray(o.material) && !o.material.transparent && !o.customDepthMaterial && !o.morphTexture && !Object.hasOwn(o, "onBeforeRender") && !!o.geometry.index;
const still = (o) => simple(o) && o.matrixWorld.elements.every((x, i) => x === (i % 5 ? 0 : 1));
const sign = (o) => [o.name, o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, o.isInstancedMesh ? o.geometry.uuid + !!o.instanceColor : Object.entries(o.geometry.attributes).map(([k, a]) => k + a.itemSize + a.array.constructor.name)].join();
function ball(n, at, span) {
  const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], v = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    at(i, v);
    for (let k = 0; k < 3; k++) {
      if (v[k] < a[k]) a[k] = v[k];
      if (v[k] > b[k]) b[k] = v[k];
    }
  }
  if (span) span.box = a.concat(b);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2];
}
function like(o, mesh) {
  mesh.name = o.name;
  mesh.castShadow = o.castShadow;
  mesh.receiveShadow = o.receiveShadow;
  mesh.renderOrder = o.renderOrder;
  mesh.layers.mask = o.layers.mask;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
class Strip {
  constructor(parent, fixed) {
    this.parent = parent;
    this.fixed = fixed;
    this.parts = [];
    this.i = this.vs = this.is = 0;
    this.mesh = null;
  }
  // 每個 yield 都可以停下來等下一格；接好之前原本的小網格照畫，接好那一刻才換過來。
  *add(list, wait) {
    const fresh = [];
    for (const o of list) {
      const p = o.geometry.attributes.position, n = p.count;
      fresh.push({ o, n, wait, m: o.geometry.index.count, ball: ball(n, (i, v) => {
        v[0] = p.array[i * 3];
        v[1] = p.array[i * 3 + 1];
        v[2] = p.array[i * 3 + 2];
      }) });
      yield;
    }
    let full = !this.mesh;
    for (const p of fresh) {
      if (full || (full = !this.place(p))) break;
      if (wait) yield;
    }
    if (full) {
      const all = [...this.parts, ...fresh.filter((p) => !this.parts.includes(p))];
      if (this.mesh) for (const _ of this.grow(all)) ;
      else yield* this.grow(all);
    }
    for (const p of fresh) {
      p.o.visible = false;
      p.o.lean90 = true;
      p.o.geometry.dispose();
    }
    if (!this.mesh.parent) {
      this.parent.add(this.mesh);
      this.mesh.updateMatrixWorld(true);
    }
  }
  place(p) {
    let v = 0;
    for (const r of [...this.parts].sort((a, b) => a.v - b.v)) {
      if (r.v - v >= p.n) break;
      v = r.v + r.n;
    }
    if (v + p.n > this.vs) return false;
    p.v = v;
    if (this.i + p.m > this.is) {
      if (this.parts.reduce((s2, r) => s2 + r.m, p.m) > this.is) return false;
      this.i = 0;
      for (const r of this.parts) this.index(r);
    }
    this.parts.push(p);
    this.index(p);
    const s = p.o.geometry.attributes, g = this.mesh.geometry.attributes;
    for (const k in s) {
      const a = g[k], w = a.itemSize;
      a.array.set(s[k].array, v * w);
      a.addUpdateRange(v * w, p.n * w);
      a.needsUpdate = true;
    }
    return true;
  }
  // 往前開只會從最前面收段；跳站會抽掉中間的，索引就得重排。
  drop(x) {
    const left = this.parts.filter((p) => p.o.parent !== x), head = this.parts.length - left.length;
    const gap = left.length && head && left[0] !== this.parts[head];
    this.parts = left;
    if (gap) {
      this.i = 0;
      for (const r of left) this.index(r);
    }
  }
  index(p) {
    const a = this.mesh.geometry.index, from = p.o.geometry.index.array;
    for (let j = 0; j < p.m; j++) a.array[this.i + j] = from[j] + p.v;
    a.addUpdateRange(this.i, p.m);
    a.needsUpdate = true;
    p.i = this.i;
    this.i += p.m;
  }
  // 同時最多 14 段，隧道裡的設備比平地密；餘裕抓足，行進中就不必重配置。
  *grow(parts) {
    const o = parts[0].o, g = new o.geometry.constructor(), Attr = root(o.geometry.index), old = this.mesh?.geometry, total = (k) => {
      const sum = parts.reduce((s, p) => s + p[k], 0);
      return this.fixed ? sum : Math.ceil(Math.max(1.6 * sum, 15 * Math.max(...parts.map((p) => p[k]))));
    };
    this.vs = total("n");
    this.is = total("m");
    for (const [k, a] of Object.entries(o.geometry.attributes)) g.setAttribute(k, new Attr(new a.array.constructor(this.vs * a.itemSize), a.itemSize, a.normalized));
    g.setIndex(new Attr(new Uint32Array(this.is), 1));
    o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
    g.boundingSphere = o.geometry.boundingSphere.clone();
    if (this.mesh) {
      this.mesh.geometry = g;
      old.dispose();
    } else this.mesh = like(o, new o.constructor(g, o.material));
    this.parts = [];
    this.i = 0;
    for (const p of parts) {
      this.place(p);
      yield;
    }
    for (const a of [g.index, ...Object.values(g.attributes)]) a.clearUpdateRanges();
  }
  show(q, sun) {
    let a = null, b = null;
    for (const p of this.parts) if (!p.wait && (q.sees(p.ball) || this.mesh.castShadow && sun?.sees(p.ball))) {
      a ??= p;
      b = p;
    }
    if (this.mesh.visible = !!a) {
      this.mesh.geometry.setDrawRange(a.i, b.i + b.m - a.i);
      this.mesh.geometry.boundingSphere.center.set(a.ball[0], a.ball[1], a.ball[2]);
    }
  }
}
function pick(runs, q, sun, limit, wide, kept) {
  const out = [];
  for (const r of runs) {
    const d = away(q, r.ball), shade = sun?.sees(r.ball, SLACK);
    if (!shade && !wide && !q.side(r.ball, SLACK + 0.1 * d)) continue;
    let to = r.from;
    for (const [size, end] of r.cut) {
      if (!shade && size * q.focal < limit * Math.max(0.1, d - SLACK)) break;
      to = end;
    }
    if (to === r.from) continue;
    if (kept) { r.to = to; kept.push(r); continue; }
    const last = out.at(-1);
    if (last?.[1] === r.from) last[1] = to;
    else out.push([r.from, to]);
  }
  return out;
}
function stale(at, q, main, step2) {
  if (!at) return 2;
  const d = Math.hypot(q.x - at.x, q.z - at.z), t = at.wide ? 0 : turn(q.yaw, at.yaw);
  // 手機從直拿轉成橫拿，左右突然變寬，兩側的樹要一次補齊。
  if (d > SLACK || t > 0.08 || main && !at.wide && q.span < at.span * 0.96) return 2;
  return main && (d > step2 || t > 0.03 || Math.abs(q.focal / at.focal - 1) > 0.04) ? 1 : 0;
}
const mark = (q, wide) => ({ x: q.x, z: q.z, yaw: q.yaw, focal: q.focal, span: q.span, wide });
class Boxes {
  constructor(parent) {
    this.parent = parent;
    this.parts = [];
    this.cap = 0;
    this.mesh = null;
  }
  *add(list, wait) {
    for (const o of list) yield* this.put(o, wait);
  }
  *put(o, wait) {
    this.limit = o.name === "equipment" ? TINY : 0;
    const a = o.instanceMatrix.array, c = o.instanceColor?.array, n = o.count, size = new Float32Array(n), order = [...Array(n).keys()];
    const dx = a[n * 16 - 4] - a[12], dz = a[n * 16 - 2] - a[14], along = (j) => a[j * 16 + 12] * dx + a[j * 16 + 14] * dz;
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (const k of [0, 4, 8]) s = Math.max(s, Math.hypot(a[j * 16 + k], a[j * 16 + k + 1], a[j * 16 + k + 2]));
      size[j] = Math.round(s * 1e3) / 1e3;
    }
    yield;
    order.sort((i, j) => (this.limit ? size[j] - size[i] : 0) || along(i) - along(j));
    yield;
    const m = new Float32Array(n * 16), col = c && new Float32Array(n * 3), runs = [];
    order.forEach((j, k) => {
      m.set(a.subarray(j * 16, j * 16 + 16), k * 16);
      col?.set(c.subarray(j * 3, j * 3 + 3), k * 3);
    });
    yield;
    for (let from = 0; from < n; ) {
      let to = from + 1, big = size[order[from]];
      while (to < n && to - from < 24 && (!this.limit || size[order[to]] === big)) {
        big = Math.max(big, size[order[to]]);
        to++;
      }
      const b = ball(to - from, (i, v) => {
        v[0] = m[(from + i) * 16 + 12];
        v[1] = m[(from + i) * 16 + 13];
        v[2] = m[(from + i) * 16 + 14];
      });
      b[3] += big;
      runs.push({ from, cut: [[big, to]], ball: b });
      from = to;
    }
    this.parts.push({ o, m, col, runs, n, wait });
    this.sample = o;
    o.visible = false;
    o.lean90 = true;
    o.dispose();
  }
  drop(x) {
    this.parts = this.parts.filter((p) => p.o.parent !== x);
  }
  fill(q, wide) {
    const o = this.sample;
    let total = 0, k = 0;
    for (const p of this.parts) total += p.n;
    if (!this.mesh && !total && (typeof location === "undefined" || new URLSearchParams(location.search).get("im15") !== "0")) return;
    if (total > this.cap) {
      const old = this.mesh;
      this.cap = Math.ceil(total * 1.6);
      const mesh = this.mesh = apart(like(o, new o.constructor(o.geometry, o.material, this.cap)));
      mesh.instanceMatrix.usage = 35048;
      if (o.instanceColor) {
        mesh.instanceColor = new o.instanceColor.constructor(new Float32Array(this.cap * 3), 3);
        mesh.instanceColor.usage = 35048;
      }
      o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
      mesh.boundingSphere = o.geometry.boundingSphere.clone();
      this.parent.add(mesh);
      mesh.updateMatrixWorld(true);
      if (old) {
        old.removeFromParent();
        old.dispose();
      }
    }
    const M = this.mesh.instanceMatrix, C = this.mesh.instanceColor;
    for (const p of this.parts) if (!p.wait) for (const [a, b] of pick(p.runs, q, null, this.limit, wide)) {
      M.array.set(p.m.subarray(a * 16, b * 16), k * 16);
      C?.array.set(p.col.subarray(a * 3, b * 3), k * 3);
      k += b - a;
    }
    this.mesh.count = k;
    this.mesh.visible = k > 0;
    for (const a of [M, C]) if (a && k) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, k * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
const level = (e) => Math.max(0, Math.min(31, Math.floor(4 * Math.log2(64 / Math.max(e, 1e-6)))));
const widest = (l) => l ? 64 / 2 ** (l / 4) : 1e9;
class Cut {
  constructor(o, limit) {
    this.o = o;
    this.leaf = limit;
    this.at = null;
    this.work = limit ? this.sort() : this.slice();
  }
  // 畫質較低時，遠處的小葉片提早省略。行駛中可以隨時改。
  get limit() {
    return this.leaf && this.leaf * (globalThis.rideQuality?.leaf || 1);
  }
  // 植被：依格子與大小重排。分批做，途中載入時不會卡住一格。
  *sort() {
    const g = this.o.geometry, p = g.attributes.position.array, ix = g.index.array, n = ix.length / 3, cells = /* @__PURE__ */ new Map(), cell = new Uint16Array(n), lv = new Uint8Array(n);
    for (let t = 0; t < n; t++) {
      const a = ix[t * 3] * 3, b = ix[t * 3 + 1] * 3, c = ix[t * 3 + 2] * 3, e = Math.max((p[a] - p[b]) ** 2 + (p[a + 1] - p[b + 1]) ** 2 + (p[a + 2] - p[b + 2]) ** 2, (p[c] - p[b]) ** 2 + (p[c + 1] - p[b + 1]) ** 2 + (p[c + 2] - p[b + 2]) ** 2, (p[a] - p[c]) ** 2 + (p[a + 1] - p[c + 1]) ** 2 + (p[a + 2] - p[c + 2]) ** 2);
      const key = Math.floor(p[a] / CELL) * 4096 + Math.floor(p[a + 2] / CELL);
      let k = cells.get(key);
      if (k === void 0) cells.set(key, k = cells.size);
      cell[t] = k;
      lv[t] = level(Math.sqrt(e));
      if (t % 4e3 === 3999) yield;
    }
    const count = new Uint32Array(cells.size * 32 + 1), src = new ix.constructor(n * 3), runs = [];
    for (let t = 0; t < n; t++) count[cell[t] * 32 + lv[t] + 1]++;
    for (let k = 1; k < count.length; k++) count[k] += count[k - 1];
    const put = count.slice();
    for (let t = 0; t < n; t++) {
      const k = put[cell[t] * 32 + lv[t]]++ * 3;
      src[k] = ix[t * 3];
      src[k + 1] = ix[t * 3 + 1];
      src[k + 2] = ix[t * 3 + 2];
    }
    yield;
    for (let k = 0; k < cells.size; k++) {
      const cut2 = [];
      for (let l = 0; l < 32; l++) if (count[k * 32 + l + 1] > count[k * 32 + l]) cut2.push([widest(l), count[k * 32 + l + 1] * 3]);
      runs.push({ from: count[k * 32] * 3, cut: cut2 });
      yield* this.round(runs.at(-1), src, p);
    }
    this.src = src;
    this.runs = runs;
  }
  // 遠山：照原本的先後順序切小段，畫的順序完全不變。
  *slice() {
    const g = this.o.geometry, p = g.attributes.position.array, src = g.index.array.slice(), runs = [];
    for (let from = 0; from < src.length; from += 384) {
      runs.push({ from, cut: [[1e9, Math.min(src.length, from + 384)]] });
      yield* this.round(runs.at(-1), src, p);
    }
    this.src = src;
    this.runs = runs;
  }
  *round(r, src, p) {
    const e = this.o.matrixWorld.elements;
    r.ball = ball(r.cut.at(-1)[1] - r.from, (i, v) => {
      const k = src[r.from + i] * 3;
      v[0] = p[k] + e[12];
      v[1] = p[k + 1] + e[13];
      v[2] = p[k + 2] + e[14];
    }, this.kept ? r : null);
    yield;
  }
  // 預先算出視距跨過哪個值才需要改變細節。以涵蓋整群物件的球保守檢查陰影。
  prepareMirror(q) {
    let margin = Infinity, extent = 0;
    const bound = ball(this.runs.length, (i, v) => {
      const r = this.runs[i];
      for (let j = 0; j < 3; j++) v[j] = r.ball[j];
      extent = Math.max(extent, r.ball[3]);
      if (!this.limit) return;
      const d = away(q, r.ball) - SLACK;
      for (const [size] of r.cut) {
        const edge = size * q.focal / this.limit;
        if (edge >= .1) margin = Math.min(margin, Math.abs(d - edge));
      }
    });
    this.ball = bound.slice();
    bound[3] += extent;
    this.warm = {q, margin, bound};
  }
  adoptMirror(q, sun) {
    const {q: old, margin, bound} = this.warm;
    this.warm = null;
    const moved = Math.hypot(q.x - old.x, q.y - old.y, q.z - old.z);
    if (this.limit && (q.focal !== old.focal || moved + 1e-5 >= margin ||
        (this.o.castShadow && sun?.sees(bound, SLACK)))) this.fill(q, sun, true);
    else this.at = mark(q, true);
  }
  need(q, main) {
    if (!this.src) return 0;
    this.ball ??= ball(this.runs.length, (i, v) => {
      v[0] = this.runs[i].ball[0];
      v[1] = this.runs[i].ball[1];
      v[2] = this.runs[i].ball[2];
    });
    return stale(this.at, q, main, Math.max(STEP, Math.min(SLACK * 0.8, away(q, this.ball) * 0.05)));
  }
  // 完全在視錐及陰影之外才省略。沿用原本每格的細節分級和三角形順序。
  clipForest(q, sun, fresh = false) {
    if (!this.kept || (!fresh && (!this.at || this.clipView === q))) return;
    this.clipView = q;
    const { o, kept } = this;
    const active = q.forest && !(o.castShadow && sun) && o.matrixWorld.elements.every((x, i) => x === this.fixedWorld[i]);
    // 只有原本要換索引時才縮小範圍。鏡頭轉回來時一次恢復，避免來回上傳。
    if (fresh || (this.missing && (!active || kept.some(r => !r.keep &&
        (q.inView(r.box, 2) || (o.castShadow && sun?.sees(r.ball, 2))))))) {
      const ix = o.geometry.index;
      let k = 0;
      this.missing = false;
      for (const r of kept) {
        const slack = active ? 9 + .055 * away(q, r.ball) : 0;
        r.keep = !fresh || !active || q.inView(r.box, slack) || !!(o.castShadow && sun?.sees(r.ball, 9));
        if (!r.keep) { this.missing = true; continue; }
        ix.array.set(this.src.subarray(r.from, r.to), k);
        r.start = k;
        k += r.to - r.from;
        r.end = k;
      }
      if (k) {
        ix.clearUpdateRanges();
        ix.addUpdateRange(0, k);
        ix.needsUpdate = true;
      }
    }
    // 移除連續的頭尾只需更新繪製範圍。兩公尺遠大於樹梢風擺，影子也要保留。
    const skip = r => !r.keep || (active && !q.inView(r.box, 2) && !(o.castShadow && sun?.sees(r.ball, 2)));
    let first = 0, last = kept.length - 1;
    while (first <= last && skip(kept[first])) first++;
    while (last > first && skip(kept[last])) last--;
    o.visible = first <= last;
    const start = o.visible ? kept[first].start : 0;
    o.geometry.setDrawRange(start, o.visible ? kept[last].end - start : 0);
  }
  fill(q, sun, wide) {
    const { o } = this, ix = o.geometry.index;
    let k = 0;
    if (this.kept) {
      this.kept.length = 0;
      pick(this.runs, q, o.castShadow ? sun : null, this.limit, wide, this.kept);
      this.clipForest(q, sun, true);
      this.at = mark(q, wide);
      return;
    }
    for (const [a, b] of pick(this.runs, q, o.castShadow ? sun : null, this.limit, wide)) {
      ix.array.set(this.src.subarray(a, b), k);
      k += b - a;
    }
    o.geometry.setDrawRange(0, k);
    o.visible = k > 0;
    if (k) {
      ix.clearUpdateRanges();
      ix.addUpdateRange(0, k);
      ix.needsUpdate = true;
    }
    this.at = mark(q, wide);
  }
}
function start({ renderer, scene, camera, trip }) {
  let sun = null;
  scene.traverse((o) => {
    if (o.isDirectionalLight && o.castShadow) sun = o;
  });
  const s = {
    renderer,
    scene,
    camera,
    sun,
    forest: (trip?.id || globalThis.core90?.line?.id || "").startsWith("afr-"),
    strips: /* @__PURE__ */ new Map(),
    boxes: /* @__PURE__ */ new Map(),
    sections: /* @__PURE__ */ new Set(),
    blocks: /* @__PURE__ */ new Map(),
    cuts: [],
    jobs: [],
    turn: 0,
    at: null,
    first: true,
    // 下一塊地景掛上之前先整理，由每格的 update 一點一點做；回傳 true＝還沒好。
    block(x) {
      if (!s.blocks.has(x)) {
        s.next = x;
        block(s, x);
      }
      return s.jobs.length > 0;
    },
    // 前方還沒掛上的那一段：先接好、先不畫，掛上的那一格只要打開。回傳 false＝做完了。
    soon(x) {
      if (s.soonest !== x) {
        s.forget();
        s.soonest = x;
        s.soonJob = join(x.children.filter(still), scene, s.strips, s.boxes, true);
      }
      return !s.soonJob.next().done;
    },
    take(x) {
      if (s.soonest !== x) return;
      for (const _ of s.soonJob) ;
      for (const m of [s.strips, s.boxes]) for (const r of m.values()) for (const p of r.parts) if (p.o.parent === x) p.wait = false;
      s.sections.add(x);
      s.soonest = null;
    },
    forget() {
      if (s.soonest) for (const m of [s.strips, s.boxes]) for (const r of m.values()) r.drop(s.soonest);
      s.soonest = null;
    }
  };
  return s;
}
export function lean(v) {
  const { renderer, scene } = v;
  now = globalThis.lean90 = scene.userData.lean90 ??= start(v);
  watch();
  ripple(now);
  if (renderer.lean90) return;
  renderer.lean90 = true;
  const draw = renderer.render;
  renderer.render = function(s, c) {
    if (mirror(s, c)) return;
    gauges(renderer, s, now.scene);
    if (s === now.scene && c.isPerspectiveCamera) update(now, c);
    return mask(this, draw, s, c, now);
  };
}
export function* ahead(v, pose) {
  const s = v.scene.userData.lean90 = start(v);
  s.first = false;
  find(s, false);
  while (s.early && !s.early.next().done) yield;
  s.early = null;
  while (s.jobs.length) {
    step(s);
    yield;
  }
  const c = pose();
  if (!c || now === s) return;
  const q = view(c, now.renderer.domElement.height);
  // 換段時若先繪製水面反射，沿用上一段同一視角的投影和水面高度。
  const mirror = /^thsr-main-[ab]$/.test(v.trip.id) && Number.isFinite(v.trip.s90a) && now.hsrMirror;
  if (mirror) {
    q.y = mirror.level - q.y;
    q.focal = mirror.focal;
  }
  const sun = { sees: (b, extra = 0) => Math.hypot(b[0] - q.x, b[2] - q.z) < 220 + b[3] + extra };
  for (const r of s.cuts) {
    if (now === s) return;
    r.fill(q, mirror ? null : sun, !!mirror);
    if (mirror) r.prepareMirror(q);
    yield;
  }
  for (const r of s.boxes.values()) if (r.parts.length) {
    if (now === s) return;
    r.fill(q, false);
    yield;
  }
  for (const m of [s.strips, ...s.blocks.values()]) for (const r of m.values()) r.mesh && r.show(q, sun);
  // 電桿等實例在正式換段時才加入，第一次仍須由實際鏡頭重整。
  s.at = mirror ? null : mark(q, false);
}
function* join(list, parent, strips, boxes, wait = false) {
  const sets = /* @__PURE__ */ new Map();
  for (const o of list) {
    const k = sign(o);
    sets.has(k) ? sets.get(k).push(o) : sets.set(k, [o]);
  }
  for (const [k, l] of sets) {
    const m = l[0].isInstancedMesh ? boxes : strips;
    if (!m.has(k)) m.set(k, l[0].isInstancedMesh ? new Boxes(parent) : new Strip(parent, !boxes));
    yield* m.get(k).add(l, wait);
  }
}
function* cut(s, r) {
  yield* r.work;
  r.work = null;
}
function block(s, x) {
  globalThis.river93?.block(x, s.scene);
  const strips = /* @__PURE__ */ new Map();
  s.blocks.set(x, strips);
  x.updateMatrixWorld(true);
  x.traverse((o) => {
    if (!simple(o) || o.isInstancedMesh || !o.visible) return;
    let r = null;
    if (o.name === "vegetation" && tile.test(o.parent.name)) r = new Cut(o, LEAF);
    else if (o.name === "ridges" && still(o)) r = new Cut(o, 0);
    if (r) {
      if (s.forest && o.matrixWorld.elements.slice(0, 12).every((x, i) => x === (i % 5 ? 0 : 1))) {
        r.kept = [];
        r.fixedWorld = o.matrixWorld.elements.slice();
      }
      s.cuts.push(r);
      s.jobs.push(cut(s, r));
    }
  });
  s.jobs.push(join(x.children.filter((o) => (o.name === "ground" || o.name === "vegetation") && !o.isInstancedMesh && still(o)), x, strips));
}
function find(s, live = true) {
  const { scene } = s, fresh = [];
  for (const x of [...scene.children]) {
    if (x.name === "section" && !s.sections.has(x)) {
      s.sections.add(x);
      x.updateMatrixWorld(true);
      fresh.push(...x.children.filter(still));
    } else if (x.isGroup && !x.name && !s.blocks.has(x) && x.children.some((y) => tile.test(y.name))) block(s, x);
  }
  if (fresh.length) {
    const j = join(fresh, scene, s.strips, s.boxes);
    if (live) for (const _ of j) ;
    else s.early = j;
  }
}
const step = (s) => {
  if (s.jobs[0]?.next().done) s.jobs.shift();
};
function update(s, c) {
  const { scene, renderer } = s;
  for (const x of s.sections) if (x.parent !== scene) {
    s.sections.delete(x);
    for (const m of [s.strips, s.boxes]) for (const r of m.values()) r.drop(x);
  }
  if (s.early) {
    for (const _ of s.early) ;
    s.early = null;
  }
  find(s);
  for (const x of s.blocks.keys()) if (x === s.next && x.parent === scene) s.next = null;
  else if (x !== s.next && x.parent !== scene) {
    for (const r of s.blocks.get(x).values()) r.mesh?.geometry.dispose();
    s.blocks.delete(x);
    s.cuts = s.cuts.filter((r) => r.o.parent !== x && r.o.parent?.parent !== x);
  }
  const end = s.first ? Infinity : performance.now() + BUDGET;
  while (s.jobs.length && performance.now() < end) step(s);
  s.first = false;
  const main = c === s.camera, q = view(c, (renderer.getRenderTarget() ?? renderer.domElement).height);
  // 倒影畫在小畫布上，照它自己的大小會把主畫面要用的葉片一起省掉。拖曳轉視角時倒影每格重畫，樹就整片不見。
  if (!main) q.focal = Math.max(q.focal, s.camera.projectionMatrix.elements[5] * renderer.domElement.height / 2);
  q.forest = s.forest && main && q.y > 1441 && globalThis.core90?.line?.id?.startsWith("afr-");
  if (!main && !renderer.shadowMap.autoUpdate && /^thsr-main-[ab]$/.test(window.core90?.line?.id)) {
    s.hsrMirror = {level: q.y + s.camera.position.y, focal: q.focal};
  }
  let sun = null;
  if (s.sun?.castShadow && renderer.shadowMap.enabled) {
    s.sun.updateMatrixWorld();
    s.sun.target.updateMatrixWorld();
    s.sun.shadow.updateMatrices(s.sun);
    sun = view(s.sun.shadow.camera);
  }
  for (const m of [s.strips, ...s.blocks.values()]) for (const r of m.values()) if (r.mesh?.parent) r.show(q, sun);
  const b = stale(s.at, q, main, STEP);
  if (b) {
    const wide = b === 2 && !!s.at;
    for (const r of s.boxes.values()) if (r.parts.length) r.fill(q, wide);
    else if (r.mesh) r.mesh.visible = false;
    s.at = mark(q, wide);
  }
  let one = null;
  const n = s.cuts.length;
  for (let j = 0; j < n; j++) {
    const r = s.cuts[(s.turn + j) % n], need = r.need(q, main);
    if (r.warm) r.adoptMirror(q, sun);
    else if (need === 2) r.fill(q, sun, !!r.at);
    else if (need && !one) {
      one = r;
      s.after = (s.turn + j + 1) % n;
    }
  }
  if (one && !b) {
    one.fill(q, sun, false);
    s.turn = s.after;
  }
  if (s.forest && c.layers.mask) for (const r of s.cuts) r.clipForest(q, sun);
}
