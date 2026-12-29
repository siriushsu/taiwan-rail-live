// 產生 ride/runtime/modules/rivers/river93/*.json：全台圖磚拼起來，替每條河算一條只往下游降的水位，沿水流挖出河道。
// 圖磚裡的河只是跟著地形起伏的地面，沒有水位；寬的河道沒有分類，低於 9.5 公尺的還會被車包壓到海平面。
// 圖磚改版後要重跑，沒重跑的那幾塊頁面會照原樣畫。
// node scripts/build_ride_rivers.mjs <圖磚夾> [輸出夾]　圖磚夾放素材站 street/1/roads-…/tile/ 的 E###_N####.bin，內容要跟素材站現在的一樣
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [DIR, OUT = ROOT + "/ride/runtime/modules/rivers/river93"] = process.argv.slice(2);
if (!DIR) throw Error("要給圖磚夾");
// 一格 20 公尺，全台格號 x+y*B
const B = 1 << 16, G = 20;
const ids = () => fs.readdirSync(DIR).filter((f) => /^E\d+_N\d+\.bin$/.test(f)).map((f) => f.slice(0, -4));
const tile = (id) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, id + ".bin"))));
const read = (f, n) => {
  const w = {};
  new Function("window", fs.readFileSync(f, "utf8"))(w);
  if (!w[n]) throw Error("沒有 " + n);
  return w[n];
};
// 每格離軌道最近的距離與軌面高。隧道不算
function rails(R = 45) {
  const near = /* @__PURE__ */ new Map();
  let n = 0;
  for (const d of ["", "all/", "tra/"]) for (const f of fs.readdirSync(`${ROOT}/ride/${d}runtime/lines`)) {
    if (!/-[ab]\.js$/.test(f)) continue;
    let P, H;
    try {
      P = read(`${ROOT}/ride/${d}runtime/lines/${f}`, "railPath");
      H = read(`${ROOT}/ride/${d}runtime/physical/${f}`, "railPhysical");
    } catch {
      continue;
    }
    n++;
    let run = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1];
      if (a[2] == null || b[2] == null) continue;
      const len = b[3] - a[3] || 1;
      for (let s = 0; s < len; s += 8) {
        while (run < H.runs.length - 1 && H.runs[run + 1][0] <= a[3] + s) run++;
        if (H.types[H.runs[run][2]].kind === 2) continue;
        const t = s / len, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
        for (let q = Math.ceil((y - R) / 20); q * 20 <= y + R; q++) for (let p = Math.ceil((x - R) / 20); p * 20 <= x + R; p++) {
          const e = Math.hypot(p * 20 - x, q * 20 - y);
          if (e > R) continue;
          const k = p + q * B, o = near.get(k);
          if (!o || e < o.d) near.set(k, { d: e, z, f, deck: H.types[H.runs[run][2]].kind === 1 });
        }
      }
    }
  }
  console.log("路線檔", n);
  return near;
}
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
class Heap {
  constructor() {
    this.k = [];
    this.v = [];
  }
  push(k, v) {
    const K = this.k, V = this.v;
    let i = K.length;
    K.push(k);
    V.push(v);
    while (i) {
      const p = i - 1 >> 1;
      if (K[p] <= k) break;
      K[i] = K[p];
      V[i] = V[p];
      i = p;
    }
    K[i] = k;
    V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length;
    if (n) {
      let i = 0;
      for (; ; ) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && K[c + 1] < K[c]) c++;
        if (K[c] >= k) break;
        K[i] = K[c];
        V[i] = V[c];
        i = c;
      }
      K[i] = k;
      V[i] = v;
    }
    return r;
  }
  get size() {
    return this.k.length;
  }
}
const gauss = (a, s) => {
  const r = Math.ceil(s * 2.5), k = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / (2 * s * s)));
  return a.map((_, i) => {
    let t = 0, u = 0;
    const m = Math.min(r, i, a.length - 1 - i);
    for (let j = -m; j <= m; j++) {
      t += k[j + r] * a[i + j];
      u += k[j + r];
    }
    return t / u;
  });
};
// 每條河算連續水位，把河床順著水流挖出河道。out：格 → {h 新高度, w 水位（都是 0.1 公尺，沒有水位就是 undefined）, l 新地類, sea 沉到海面下, fade 淡出接海, keep 岸坡}
function solve() {
  const page = /* @__PURE__ */ new Map();
  const rail = rails();
  const H = /* @__PURE__ */ new Map(), L = /* @__PURE__ */ new Map(), all = /* @__PURE__ */ new Set(), sunk = /* @__PURE__ */ new Map();
  for (const id of ids()) {
    const [e, n] = id.slice(1).split("_N").map(Number);
    all.add(e + n * B);
    const [h, l] = tile(id);
    for (let k = 0; k < 4225; k++) {
      const c = l[k] % 64;
      if (l[k] === 0 || c === 1 || c === 34 || c === 35) {
        const q = e * 64 + k % 65 + (n * 64 + (k / 65 | 0)) * B, t = rail.get(q);
        if (l[k] === 0 && h[k] < 95 && h[k] > 15) sunk.set(q, h[k]);
        if (t && h[k] > t.z * 10 - 25 && h[k] > 15) continue;
        H.set(q, h[k]);
        L.set(q, l[k]);
      }
    }
  }
  const cover = (x, y) => all.has((x >> 6) + (y >> 6) * B) || all.has((x - 1 >> 6) + (y >> 6) * B) || all.has((x >> 6) + (y - 1 >> 6) * B) || all.has((x - 1 >> 6) + (y - 1 >> 6) * B);
  const link = /* @__PURE__ */ new Map();
  join();
  const out = /* @__PURE__ */ new Map(), seen = /* @__PURE__ */ new Set(), stat2 = { 河: 0, 池: 0, 略過: 0, 低地水: 0, 岸: 0, 岸太低: 0, 主流公里: 0, 支流公里: 0, 水格: 0, 河床格: 0 };
  for (const q0 of H.keys()) {
    if (seen.has(q0) || link.has(q0)) continue;
    const st = [q0], cs = [];
    seen.add(q0);
    while (st.length) {
      const a = st.pop();
      cs.push(a);
      const x = a % B, y = a / B | 0;
      for (const [i, j] of N8) {
        const b = x + i + (y + j) * B;
        if (H.has(b) && !seen.has(b)) {
          seen.add(b);
          st.push(b);
        }
      }
    }
    body(cs);
  }
  pits();
  shore();
  bank();
  return { out, stat: stat2, H, L };
  // 9.5 公尺以下、圖磚標成水面卻沒算到水位的格子（小池塘、軌道旁的水邊），頁面會沉到海平面，在高處的地面上挖出一個底下是海的深坑。
  // 給它水位：旁邊有河就跟河，沒有就是比自己最低的格子低 0.3 公尺的池塘。貼著平面軌道的是路堤，留著地面
  function pits() {
    const left = /* @__PURE__ */ new Set();
    for (const [q, h] of sunk) {
      if (out.has(q)) continue;
      const t = rail.get(q);
      if (t && !t.deck && t.d < 16 && h > t.z * 10 - 25) {
        out.set(q, { h: Math.min(h, t.z * 10 - 7), l: 35 });
        stat2.路堤 = (stat2.路堤 || 0) + 1;
      } else left.add(q);
    }
    for (const q0 of [...left]) {
      if (!left.has(q0)) continue;
      const cs = [q0];
      let lo = 1e9, s = 0, m = 0, top = 1e9;
      left.delete(q0);
      for (let i = 0; i < cs.length; i++) {
        const a = cs[i], t = rail.get(a);
        lo = Math.min(lo, sunk.get(a));
        if (t) top = Math.min(top, t.z * 10 - 13);
        for (const [x, y] of N8) {
          const b = a + x + y * B, o = out.get(b);
          if (left.has(b)) {
            left.delete(b);
            cs.push(b);
          } else if (o?.w !== void 0 && o.h < o.w) {
            s += o.w;
            m++;
          } else if (!o && !sunk.has(b)) top = Math.min(top, rim(b));
        }
      }
      const w = Math.min(m ? s / m : lo - 3, top);
      // 要挖 1 公尺以上才裝得住水的是坡上的零星格子，當成乾的
      if (lo - w > 13 && lo > 15) {
        for (const a of cs) out.set(a, { h: sunk.get(a), l: 35 });
        stat2.乾坡格 = (stat2.乾坡格 || 0) + cs.length;
        continue;
      }
      if (!(w > 9)) continue;
      for (const a of cs) out.set(a, { h: Math.min(sunk.get(a), w) - 10, w, l: 34 });
      stat2.小池 = (stat2.小池 || 0) + 1;
      stat2.小池格 = (stat2.小池格 || 0) + cs.length;
    }
  }
  // 有水的格子往外多一圈：水面伸進岸坡，跟地面相交才是岸線。旁邊是海就淡出
  function shore() {
    const add = /* @__PURE__ */ new Map(), dike = /* @__PURE__ */ new Set();
    for (const [a, o] of out) if (o.w !== void 0 && o.h < o.w) for (const [i, j] of N8) {
      const b = a + i + j * B;
      if (out.get(b)?.w !== void 0 || !cover(b % B, b / B | 0)) continue;
      const t = add.get(b) ?? [0, 0];
      t[0] += o.w;
      t[1]++;
      add.set(b, t);
    }
    for (const [b, [s, m]] of add) {
      const w = s / m, o = out.get(b);
      if (o?.sea) {
        o.fade = 1;
        o.w = w;
        continue;
      }
      const l = L.get(b), h = land(b), sink = rail.get(b) && rim(b) < w - 10;
      if (o && !sink) {
        o.w = w;
        if (o.h < w + 2) o.h = w + 2;
        continue;
      }
      if (!o && l === 0 && h < 95 && !link.has(b)) {
        out.set(b, { fade: 1, w });
        continue;
      }
      if (h === void 0) continue;
      // 外面太低、墊不起來：改把水的最外圈抬成堤
      if (w + 3 - h > 25 || sink) {
        stat2.岸太低++;
        for (const [i, j] of N8) {
          const a = out.get(b + i + j * B);
          if (a?.w !== void 0 && a.h < a.w && !a.sea && !a.fade) dike.add(a);
        }
        continue;
      }
      stat2.岸++;
      out.set(b, { h: Math.max(h, w + 3), w, keep: 1 });
    }
    for (const o of dike) o.h = o.w + 3;
    stat2.堤 = dike.size;
  }
  // 整條河道都是水的寬河，岸線原本沿著 20 公尺的方格走成鋸齒。靠岸那一圈照平滑過的水面範圍抬成淺灘，水邊才會順
  function bank() {
    const wet = (q) => {
      const o = out.get(q);
      return o ? o.sea || o.fade || o.w > o.h ? 1 : 0 : cover(q % B, q / B | 0) ? 0 : 1;
    }, K = [1, 4, 6, 4, 1], memo = /* @__PURE__ */ new Map();
    const soft = (q) => {
      let v = memo.get(q);
      if (v === void 0) {
        v = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) v += K[i + 2] * K[j + 2] * wet(q + i + j * B);
        memo.set(q, v /= 256);
      }
      return v;
    };
    const set = [];
    for (const [q, o] of out) {
      if (!o.full || !(o.w > o.h)) continue;
      const v = soft(q);
      if (v > 0.97) continue;
      let open = 0;
      for (let j = -2; j <= 2 && !open; j++) for (let i = -2; i <= 2; i++) if (wet(q + i + j * B) && soft(q + i + j * B) > 0.96) {
        open = 1;
        break;
      }
      if (open) set.push([o, Math.max(7, o.w + (0.8 - v) * 50)]);
    }
    for (const [o, h] of set) {
      o.h = h;
      stat2.淺灘 = (stat2.淺灘 || 0) + 1;
    }
  }
  // 岸邊這一格容得下多高的水：岸最多墊高 1.5 公尺；平面軌道旁會被車包挖到軌面下 1.6 公尺，墊不起來
  function rim(q) {
    const g = land(q), t = rail.get(q);
    return g === void 0 ? 1e9 : !t || t.deck ? g + 15 : g < t.z * 10 + 10 ? Math.min(g, t.z * 10 - 16) : g;
  }
  function land(q) {
    const x = q % B, y = q / B | 0, e = x >> 6, n = y >> 6;
    for (const [a, b] of [[e, n], [e - 1, n], [e, n - 1], [e - 1, n - 1]]) {
      const i = x - a * 64, j = y - b * 64;
      if (i > 64 || j > 64 || !all.has(a + b * B)) continue;
      const k = a + b * B;
      if (!page.has(k)) page.set(k, tile(`E${a}_N${b}`)[0]);
      return page.get(k)[i + 65 * j];
    }
  }
  // 兩大塊之間不到 80 公尺的缺口：補一條水流過得去的格子
  function join() {
    const lab = /* @__PURE__ */ new Map(), size = [];
    for (const q0 of H.keys()) {
      if (lab.has(q0)) continue;
      const k = size.length, st = [q0];
      let m = 0;
      lab.set(q0, k);
      while (st.length) {
        const a = st.pop();
        m++;
        for (const [i, j] of N8) {
          const b = a + i + j * B;
          if (H.has(b) && !lab.has(b)) {
            lab.set(b, k);
            st.push(b);
          }
        }
      }
      size.push(m);
    }
    const best = /* @__PURE__ */ new Map();
    for (const [a, k] of lab) {
      if (size[k] < 150) continue;
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
        const r = i * i + j * j;
        if (r < 3 || r > 17) continue;
        const b = a + i + j * B, m = lab.get(b);
        if (m === void 0 || m <= k || size[m] < 150) continue;
        if (Math.abs(H.get(a) - H.get(b)) > 80) continue;
        const z = r + Math.max(H.get(a), H.get(b)) * 0.01, t = k + "|" + m;
        if (!(best.get(t)?.z <= z)) best.set(t, { z, a, i, j });
      }
    }
    for (const { a, i, j } of best.values()) {
      const m = Math.max(Math.abs(i), Math.abs(j)), h = Math.max(H.get(a), H.get(a + i + j * B));
      for (let t = 0; t <= m; t++) {
        const b = a + Math.round(i * t / m) + Math.round(j * t / m) * B;
        for (const c of [b, b + 1]) if (!H.has(c)) {
          H.set(c, h);
          L.set(c, 35);
          link.set(c, 1);
        }
      }
    }
  }
  // 海平面附近、圖磚標成水面的格子：沉到海面下，露出車包那片有倒影的海面
  function low(cs) {
    for (const a of cs) if (L.get(a) !== 0 && L.get(a) % 64 === 1 && H.get(a) <= 15) {
      out.set(a, { sea: 1 });
      stat2.低地水++;
    }
  }
  function body(cs) {
    let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0, lo = 1e9, hi = -1e9, zero = 0;
    for (const a of cs) {
      const x = a % B, y = a / B | 0, h2 = H.get(a);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      lo = Math.min(lo, h2);
      hi = Math.max(hi, h2);
      if (L.get(a) % 64 < 2) zero++;
    }
    if (hi <= 9 || cs.length < 4 || zero < cs.length * 0.1) {
      if (cs.length >= 4) low(cs);
      stat2.略過++;
      return;
    }
    const X = x1 - x0 + 3, Y = y1 - y0 + 3, n = X * Y, h = new Float32Array(n).fill(NaN), lc = new Uint8Array(n), id = (a) => a % B - x0 + 1 + ((a / B | 0) - y0 + 1) * X, qq = (c) => c % X + x0 - 1 + ((c / X | 0) + y0 - 1) * B;
    const D = [1, -1, X, -X, X + 1, -X - 1, 1 - X, X - 1], C = new Int32Array(cs.length);
    cs.forEach((a, i) => {
      const c = id(a);
      C[i] = c;
      h[c] = H.get(a);
      lc[c] = L.get(a) % 64;
    });
    // 到岸邊幾格（1、√2 近似）
    const dt = new Float32Array(n);
    for (const c of C) dt[c] = 1e3;
    for (let c = X + 1; c < n - X - 1; c++) if (dt[c]) dt[c] = Math.min(dt[c], dt[c - 1] + 1, dt[c - X] + 1, dt[c - X - 1] + 1.41, dt[c - X + 1] + 1.41);
    for (let c = n - X - 2; c > X; c--) if (dt[c]) dt[c] = Math.min(dt[c], dt[c + 1] + 1, dt[c + X] + 1, dt[c + X + 1] + 1.41, dt[c + X - 1] + 1.41);
    const put = (c, o) => {
      if (!link.has(qq(c))) out.set(qq(c), o);
    };
    // 池塘、湖：整片同一個水位
    if (hi - lo < 6 || x1 - x0 <= 25 && y1 - y0 <= 25 && zero > cs.length * 0.8 && hi - lo < 40) {
      const v = Float32Array.from(C, (c) => h[c]).sort();
      let w = v[v.length * 0.35 | 0];
      if (w <= 15) {
        low(cs);
        return void stat2.略過++;
      }
      let top = 1e9;
      for (const c of C) for (const d of D) if (h[c + d] !== h[c + d]) {
        top = Math.min(top, rim(qq(c + d)));
      }
      if (w > top && top > 15) {
        if (top < lo - 13 && cs.length < 40) {
          for (const c of C) put(c, { h: h[c], l: 35 });
          stat2.乾坡格 = (stat2.乾坡格 || 0) + cs.length;
          return;
        }
        w = Math.max(top, lo - 10);
        stat2.池壓低 = (stat2.池壓低 || 0) + 1;
      }
      stat2.池++;
      for (const c of C) put(c, { h: Math.min(h[c], w) - 4 - Math.min(10, dt[c] * 6), w, l: 34 });
      return;
    }
    stat2.河++;
    // 邊界：圖磚蓋不到的地方。最低的一段（或海）當出口，其餘是上游進來的水
    const edge = [];
    for (const c of C) {
      const a = qq(c), x = a % B, y = a / B | 0;
      if (N8.some(([i, j]) => !cover(x + i, y + j))) edge.push(c);
    }
    const es = new Set(edge), clus = [];
    while (es.size) {
      const s = [es.values().next().value], m = [];
      es.delete(s[0]);
      while (s.length) {
        const c = s.pop();
        m.push(c);
        for (const d of D) if (es.has(c + d)) {
          es.delete(c + d);
          s.push(c + d);
        }
      }
      let b = m[0];
      for (const c of m) if (h[c] < h[b]) b = c;
      clus.push({ m, b, h: h[b] });
    }
    clus.sort((a, b) => a.h - b.h);
    const sea = C.filter((c) => h[c] <= 5 && lc[c] < 2), fill = new Float32Array(n).fill(NaN), up = new Int32Array(n).fill(-1), order = [];
    // 只有一段邊界、而且比河段裡最低的地方高 5 公尺以上：那是上游進來的水，不是出口
    const pit = C.reduce((a, c) => h[c] < h[a] ? c : a, C[0]), out1 = clus.length && clus[0].h < h[pit] + 50;
    const pass = (cost, f, u, ord) => {
      const q = new Heap(), src = sea.length > 8 ? sea : out1 ? clus[0].m : [pit];
      f.fill(NaN);
      for (const c of src) {
        f[c] = cost(c);
        u[c] = -1;
        q.push(f[c], c);
      }
      while (q.size) {
        const c = q.pop();
        ord?.push(c);
        for (const d of D) {
          const e = c + d;
          if (h[e] === h[e] && f[e] !== f[e]) {
            f[e] = Math.max(cost(e), f[c] + 4e-3);
            u[e] = c;
            q.push(f[e], e);
          }
        }
      }
    };
    const bias = (c) => h[c] - (lc[c] === 35 ? 1.5 : 0);
    pass(bias, fill, up, order);
    const acc = new Float32Array(n);
    for (const c of order) acc[c] = 1;
    const wide = (c) => {
      let m = 0;
      const x = c % X, y = c / X | 0;
      for (let j = -12; j <= 12; j += 3) for (let i = -12; i <= 12; i += 3) {
        const a = x + i, b = y + j;
        if (a > 0 && b > 0 && a < X && b < Y) m = Math.max(m, dt[a + b * X]);
      }
      return m;
    };
    const seaTouch = sea.length > 8, inlets = (seaTouch ? clus.filter((k) => k.h > 9) : clus.slice(out1 ? 1 : 0)).filter((k) => k.m.length > 1).map((k) => k.b);
    if (!inlets.length && order.length) {
      let t = order[0];
      for (const c of order) if (fill[c] > fill[t]) t = c;
      const top = order.filter((c) => fill[c] > fill[t] - 6);
      inlets.push(top.reduce((a, c) => h[c] < h[a] ? c : a, top[0]));
    }
    const paths = [], taken = new Uint8Array(n);
    const trace = (c, u, f, kind) => {
      const p = [];
      while (c >= 0) {
        p.push(c);
        if (taken[c] === 2 || taken[c] === 1 && kind !== 2) break;
        c = u[c];
      }
      for (const c2 of p) taken[c2] = Math.max(taken[c2], kind === 2 ? 0 : 1);
      const lv = p.map((c2) => f[c2]);
      if (p.length > 4 && (kind !== 3 || p.length > 11 && lv[0] - lv.at(-1) > p.length * 0.12)) paths.push({ p, kind, lv });
    };
    for (const c of inlets) trace(c, up, fill, 1);
    const main = paths.flatMap((q) => q.p);
    // 寬河床再走第二道：避開第一道附近，會分岔再會合
    if (main.length > 30) {
      const near = new Uint8Array(n);
      for (const c of main) if (dt[c] === dt[c] && wide(c) > 9) for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
        const e = c + i + j * X;
        if (e > 0 && e < n && i * i + j * j < 40) near[e] = 1;
      }
      const f2 = new Float32Array(n), u2 = new Int32Array(n).fill(-1), c2 = (c) => bias(c) + (near[c] ? 9 : 0) + (dt[c] < 3 ? 6 : 0);
      pass(c2, f2, u2);
      taken.fill(0);
      for (const c of inlets) if (wide(c) > 9) {
        const p = [];
        let e = c;
        while (e >= 0) {
          p.push(e);
          e = u2[e];
        }
        for (const c3 of p) taken[c3] = 1;
        let run = [];
        const cut = () => {
          if (run.length > 12) paths.push({ p: run, kind: 2, lv: run.map((c3) => fill[c3]) });
          run = [];
        };
        for (const c3 of p) if (wide(c3) > 8) run.push(c3);
        else cut();
        cut();
      }
      for (const c of main) taken[c] = 1;
    }
    // 河床裡自己匯出來的小水流
    for (let i = order.length - 1; i >= 0; i--) {
      const c = order[i];
      if (up[c] >= 0) acc[up[c]] += acc[c];
    }
    const A = 260;
    for (const c of order) if (acc[c] >= A && !taken[c] && !D.some((d) => up[c + d] === c && acc[c + d] >= A)) trace(c, up, fill, 3);
    const lvl = new Float32Array(n).fill(NaN), gap = new Float32Array(n).fill(1e9);
    for (const { p, kind, lv } of paths) {
      const px = gauss(p.map((c) => c % X), 3), py = gauss(p.map((c) => c / X | 0), 3);
      let W = lv.slice();
      for (let i = W.length - 2; i >= 0; i--) W[i] = Math.max(W[i], W[i + 1]);
      W = gauss(W, 7);
      const hw = gauss(p.map((c) => {
        const b = wide(c) * 2 * G;
        return kind === 1 ? Math.max(15, Math.min(46, b * 0.075 + 6)) : kind === 2 ? Math.max(14, Math.min(26, b * 0.04 + 4)) : 14;
      }), 6);
      stat2[kind === 3 ? "支流公里" : "主流公里"] += p.length * 0.022;
      for (let i = 0; i < p.length - 1; i++) for (let t = 0; t < 1; t += 0.25) {
        const x = px[i] + (px[i + 1] - px[i]) * t, y = py[i] + (py[i + 1] - py[i]) * t, w = W[i] + (W[i + 1] - W[i]) * t, r = hw[i] * (1 + 0.22 * Math.sin(i * 0.31 + kind) + 0.13 * Math.sin(i * 0.83)), R = r / G + 3.2;
        for (let b = Math.max(1, Math.ceil(y - R)); b <= Math.min(Y - 2, y + R); b++) for (let a = Math.max(1, Math.ceil(x - R)); a <= Math.min(X - 2, x + R); a++) {
          const c = a + b * X, d = Math.hypot(a - x, b - y) * G - r;
          if (d < gap[c]) {
            gap[c] = d;
            lvl[c] = w;
          }
        }
      }
    }
    let bad = 0;
    // 還沒有水位的格子跟最近的水流
    // 海面自己就是 0，不跟溪水
    for (const c of C) if (h[c] <= 5 && lc[c] < 2 && gap[c] > 30) lvl[c] = 0;
    {
      const q = [];
      for (const c of C) if (lvl[c] === lvl[c]) q.push(c);
      for (let i = 0; i < q.length; i++) for (const d of D) {
        const e = q[i] + d;
        if (h[e] === h[e] && lvl[e] !== lvl[e]) {
          lvl[e] = lvl[q[i]];
          q.push(e);
        }
      }
      for (let r = 0; r < 6; r++) {
        const v = lvl.slice();
        for (const c of C) {
          let s = v[c] * 2, m = 2;
          for (const d of D) if (h[c + d] === h[c + d] && v[c + d] === v[c + d]) {
            s += v[c + d];
            m++;
          }
          lvl[c] = s / m;
        }
      }
    }
    // 水位只准往下游降，碰到地形資料裡的隆起會把上游整段墊高，水面就懸在旁邊的低地上。
    // 外側地面太低、岸墊不起來的地方把水位壓下來，往四周每格少壓 0.2 公尺接回去（傳的是壓低的量，溪原本的坡度不變）；
    // 壓到低於原本河床的部分每格再少壓 0.6 公尺，免得把好好的河挖成深溝
    const was = lvl.slice(), drop = new Float32Array(n), heap = new Heap();
    for (const c of C) {
      if (!(lvl[c] > 15)) continue;
      let t = lvl[c] - h[c] > 100 ? h[c] + 100 : 1e9;
      for (const d of D) if (h[c + d] !== h[c + d]) t = Math.min(t, rim(qq(c + d)));
      const v = lvl[c] - Math.max(16, t);
      if (v > 0) heap.push(-(drop[c] = v), c);
    }
    while (heap.size) {
      const c = heap.pop(), v = drop[c];
      for (const d of D) {
        const e = c + d;
        let z = v - (Math.abs(d) === 1 || Math.abs(d) === X ? 2 : 2.8);
        const under = z - Math.max(0, lvl[e] - h[e]);
        if (under > 0) z -= Math.min(under, 6);
        if (h[e] === h[e] && lvl[e] > 15 && z > drop[e]) heap.push(-(drop[e] = z), e);
      }
    }
    for (const c of C) if (drop[c]) lvl[c] = Math.max(16, lvl[c] - drop[c]);
    const real = (w) => w <= 15 ? 8 : w < 40 ? 8 + (w - 15) * 32 / 25 : w;
    for (const c of C) {
      const W0 = lvl[c];
      if (!(W0 === W0)) continue;
      const W = real(W0), old = real(was[c]);
      if (W < old - 1) stat2.壓低 = (stat2.壓低 || 0) + 1;
      const full = lc[c] < 2 && (h[c] < 95 || dt[c] <= 1 && wide(c) <= 3 || wide(c) <= 3);
      if (W - h[c] > 30 || h[c] - old > 45 && (gap[c] < 0 || full || lc[c] === 1)) {
        bad++;
        if (h[c] > old) {
          stat2.陡岸 = (stat2.陡岸 || 0) + 1;
          put(c, { h: h[c], l: 35 });
        } else if (W - h[c] <= 100) put(c, { h: h[c], w: W, l: 34 });
        else stat2.低窪 = (stat2.低窪 || 0) + 1;
        continue;
      }
      if (W0 <= 15 && full) {
        // 離水道遠、比水面高 3 公尺以上的是岸上的池塘，留在原本的高度
        if (h[c] > 30 && gap[c] > 0) stat2.高處池塘 = (stat2.高處池塘 || 0) + 1;
        else if (L.get(qq(c)) !== 0) put(c, { sea: 1 });
        continue;
      }
      if (full || lc[c] === 1) {
        put(c, { h: Math.min(h[c], W) - 5 - Math.min(14, dt[c] * 7), w: W, l: 34, full: 1 });
        stat2.水格++;
        continue;
      }
      const g = gap[c];
      let z = h[c];
      if (g < 0) z = Math.min(z, W + Math.max(-16, g * 0.85));
      else {
        z = Math.max(z, W + Math.min(5, g * 0.4 + 0.6));
      }
      const o = { h: z, w: g < 70 ? W : void 0, l: g < 30 ? 34 : 35 };
      if (g < 0) stat2.水格++;
      stat2.河床格++;
      put(c, o);
    }
  }
}
// 地類的檢查碼，跟 river93.js 同一個算法：圖磚換了內容就對不上，頁面會照原樣畫
const lkey = (L) => {
  let h = 2166136261;
  for (let k = 0; k < 4225; k++) h = Math.imul(h ^ L[k], 16777619);
  return h >>> 0;
};
// 一塊圖磚：檢查碼 4 位元組、每格代號（連續長度＋代號）、再來是每格的水位與高度差。
// 代號 1／2 河床（近水／高處）、3／4 同上但有水位、5 岸坡、6 淡出接海、7 海
function pack() {
  const { out, stat: stat2 } = solve(), res2 = {};
  for (const id of ids()) {
    const [e, n] = id.slice(1).split("_N").map(Number), [H, L] = tile(id), code = new Uint8Array(4225), b = [];
    let any = 0;
    const v = (x) => {
      x = x < 0 ? -2 * x - 1 : 2 * x;
      while (x > 127) {
        b.push(x & 127 | 128);
        x >>= 7;
      }
      b.push(x);
    }, at = (k) => out.get(e * 64 + k % 65 + (n * 64 + (k / 65 | 0)) * B);
    for (let k = 0; k < 4225; k++) {
      const o = at(k);
      if (!o) continue;
      any = 1;
      code[k] = o.fade ? 6 : o.sea ? 7 : o.keep ? 5 : (o.l === 34 ? 1 : 2) + (o.w !== void 0 ? 2 : 0);
    }
    if (!any) continue;
    const s = lkey(L);
    b.push(s >>> 24, s >>> 16 & 255, s >>> 8 & 255, s & 255);
    for (let k = 0; k < 4225; ) {
      let m = k;
      while (m < 4225 && code[m] === code[k]) m++;
      v(m - k);
      b.push(code[k]);
      k = m;
    }
    let w = 0;
    for (let k = 0; k < 4225; k++) if (code[k]) {
      const o = at(k), h = Math.round(o.h);
      if (code[k] === 7) continue;
      if (code[k] > 2) {
        const W = Math.round(o.w);
        v(W - w);
        w = W;
        if (code[k] === 5) v(h - Math.round(H[k]));
        else if (code[k] !== 6) v(W - h);
      } else v(h - Math.round(H[k]));
    }
    res2[id] = zlib.deflateRawSync(Buffer.from(b), { level: 9 }).toString("base64");
  }
  return { res: res2, stat: stat2 };
}
// 一檔是南北 20 公里
const { res, stat } = pack(), by = {};
for (const id in res) (by[+id.split("_N")[1] >> 4] ??= {})[id] = res[id];
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/^\d+\.json$/.test(f) && !by[f.slice(0, -5)]) fs.unlinkSync(path.join(OUT, f));
for (const n in by) fs.writeFileSync(path.join(OUT, n + ".json"), JSON.stringify(by[n]).replace(/","/g, '",\n"'));
console.log(stat, Object.keys(res).length + " 塊圖磚");
