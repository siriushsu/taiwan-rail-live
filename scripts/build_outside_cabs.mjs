#!/usr/bin/env node
// 車外視角看進去的駕駛室：把開列車的駕駛室（ride/runtime/modules/drive/cabs/*.js）做出來，拿掉牆面與看不見的小件，
// 存成車外用的小檔。改了開列車的駕駛室之後要重跑，車外才會跟著變。
// 用法：node scripts/build_outside_cabs.mjs            只檢查有沒有跟上：加 --check
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { gzipSync, gunzipSync } from 'node:zlib'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), FROM = ROOT + '/ride/runtime/modules/drive/', TO = ROOT + '/ride/tra/runtime/modules/outside/cabs/', check = process.argv.includes('--check');
if (process.argv.slice(2).some(a => a !== '--check')) throw Error('只認得 --check');
const T = await import(ROOT + '/ride/runtime/three.js'), { CAB_OF, unpackCab } = await import(ROOT + '/ride/tra/runtime/modules/outside/cab-kit.mjs');

// ── 印刷面與螢幕只要大概的顏色：用很粗的格子代替畫布，記每一格最後被塗成什麼 ──
const css = (c, was) => { let m; if (typeof c !== 'string') return c?.stop || was; if ((m = /^#([\da-f]{3})$/i.exec(c))) return [...m[1]].map(h => parseInt(h + h, 16)).concat(1); if ((m = /^#([\da-f]{6})([\da-f]{2})?$/i.exec(c))) return [0, 2, 4].map(k => parseInt(m[1].slice(k, k + 2), 16)).concat(m[2] ? parseInt(m[2], 16) / 255 : 1); if ((m = /^rgba?\(([^)]+)\)/.exec(c))) { const v = m[1].split(/[,\s/]+/).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; } return c === 'white' ? [255, 255, 255, 1] : c === 'black' ? [0, 0, 0, 1] : was; };
function rough(w, h, nx, ny, draw) {
  const S = 4, W = nx * S, H = ny * S, px = new Float32Array(W * H * 4); let m = [1, 0, 0, 1, 0, 0], path = [], cur = null; const stack = [], st = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '10px x', textAlign: 'start' };
  const to = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], mul = (a, b, c, d, e, f) => { m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; };
  const inside = (x, y) => { let odd = false; for (const p of path) for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd; return odd; };
  const lay = (style, k = 1) => { const c = css(style, [128, 128, 128, 1]), a = c[3] * k * st.globalAlpha; if (!(a > 0)) return; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (inside((i + .5) * w / W, (j + .5) * h / H)) { const o = (j * W + i) * 4; for (let e = 0; e < 3; e++) px[o + e] += (c[e] - px[o + e]) * a; px[o + 3] += (1 - px[o + 3]) * a; } };
  const poly = pts => { cur = pts.map(p => to(...p)); path.push(cur); }, box = (x, y, a, b) => poly([[x, y], [x + a, y], [x + a, y + b], [x, y + b]]), one = (f, paint) => { const keep = path; path = []; f(); paint(); path = keep; };
  const c = { save() { stack.push([m, { ...st }]); }, restore() { const s = stack.pop(); if (s) { m = s[0]; Object.assign(st, s[1]); } }, translate: (x, y) => mul(1, 0, 0, 1, x, y), scale: (x, y = x) => mul(x, 0, 0, y, 0, 0), rotate: a => mul(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0), transform: mul, setTransform(a = 1, b = 0, C = 0, d = 1, e = 0, f = 0) { m = [a, b, C, d, e, f]; },
    beginPath() { path = []; cur = null; }, closePath() {}, moveTo(x, y) { poly([[x, y]]); }, lineTo(x, y) { cur ? cur.push(to(x, y)) : poly([[x, y]]); }, rect: box, roundRect: box, quadraticCurveTo(a, b, x, y) { this.lineTo(a, b); this.lineTo(x, y); }, bezierCurveTo(a, b, d, e, x, y) { this.lineTo(a, b); this.lineTo(d, e); this.lineTo(x, y); }, arcTo(a, b, x, y) { this.lineTo(a, b); this.lineTo(x, y); },
    arc(x, y, r, a, b, back) { if (!cur) { cur = []; path.push(cur); } const n = 20, d = back ? (b > a ? b - 2 * Math.PI : b) - a : b - a; for (let k = 0; k <= n; k++) cur.push(to(x + r * Math.cos(a + d * k / n), y + r * Math.sin(a + d * k / n))); }, ellipse(x, y, r, q, t, a, b) { this.arc(x, y, (r + q) / 2, a, b); },
    fill() { lay(st.fillStyle); }, fillRect(x, y, a, b) { one(() => box(x, y, a, b), () => lay(st.fillStyle)); }, clearRect() {}, stroke() {}, strokeRect() {}, clip() {}, fillText(t, x, y) { const s = parseFloat(/([\d.]+)px/.exec(st.font)?.[1] || 10), l = [...String(t)].reduce((n, e) => n + (e > '\u2e80' ? 1 : .58), 0) * s, X = /center/.test(st.textAlign) ? x - l / 2 : /right|end/.test(st.textAlign) ? x - l : x; one(() => box(X, y - s / 2, l, s), () => lay(st.fillStyle, .4)); }, strokeText() {}, measureText: t => ({ width: [...String(t)].length * parseFloat(/([\d.]+)px/.exec(st.font)?.[1] || 10) * .6, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0 }),
    createLinearGradient: () => { const g = { addColorStop(k, v) { const e = css(v, [128, 128, 128, 1]); g.stop = g.stop ? g.stop.map((x, i) => (x + e[i]) / 2) : e; } }; return g; }, drawImage() {}, setLineDash() {}, canvas: { width: w, height: h } };
  c.createRadialGradient = c.createConicGradient = c.createLinearGradient; for (const k of Object.keys(st)) Object.defineProperty(c, k, { get: () => st[k], set: v => { st[k] = v; } });
  draw(c); const out = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const s = [0, 0, 0, 0]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let e = 0; e < 4; e++) s[e] += px[((j * S + y) * W + i * S + x) * 4 + e] / S / S; out.push(s); } return out;
}

// ── 在 node 裡把開列車的駕駛室做出來 ──
const dumb = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 0 : dumb(), apply: () => dumb(), set: () => true });
const w = { THREE: T, console, setTimeout, performance, devicePixelRatio: 1, matchMedia: () => ({ matches: false }), addEventListener() {}, URL, rideQuality: { loaded: 'light' } }; w.window = w; vm.createContext(w);
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw Error('駕駛室套件的接點對不上：' + a); return s.replace(a, () => b); };
const run = f => { let s = fs.readFileSync(FROM + f, 'utf8'); if (f === 'cab-kit.js') { s = swap(s, "import(new URL('three.js', document.baseURI).href)", 'Promise.resolve(window.THREE)'); s = swap(s, 'room(b, spec);\n', 'room(b, spec); b.walls = b.kit9.length;\n'); } w.document.currentScript = { src: 'http://x/' + f }; vm.runInContext(s, w, { filename: f }); };
w.document = { baseURI: 'http://x/', head: { append(t) { queueMicrotask(() => { run(t.src.slice(9)); t.onload(); }); } }, createElement: n => n === 'canvas' ? { getContext: dumb } : {}, getElementById: () => null, addEventListener() {} };
run('cab-parts.js'); const { Maker } = w.DriveCabParts, { put, seat: chair } = Maker.prototype;
Maker.prototype.put = function (s, m, color, o) { const v = this.body.p.length / 3, i = this.body.i.length; put.call(this, s, m, color, o); (this.kit9 ??= []).push({ v, i, V: this.body.p.length / 3, I: this.body.i.length, color, part: o?.part, seat: this.seat9 }); };
Maker.prototype.seat = function (o) { this.seat9 = o; chair.call(this, o); this.seat9 = null; };
run('cab-kit.js');

const SMALL = .045, hexOf = c => [c >> 16 & 255, c >> 8 & 255, c & 255];
async function build(id) {
  const cab = await w.DriveCab.make(id); if (!cab) throw Error('沒有這個駕駛室：' + id);
  const { eye, floor, shell, front, seats = [] } = cab.spec, P = [], N = [], C = [], I = [], rest = w.DriveCab.tidy({ input: { power: 0, brake: .6, emergency: false, reverser: 1, holdKmh: null, independent: 0 }, notch: { power: 0, brake: 4, label: 'B4' }, clock: 36000 });
  const held = new Set(cab.grips.map(g => g.part)), turn = cab.moves.map(o => o ? o.to(rest) : 0), spun = (part, p) => cab.moves[part] && turn[part] ? cab.swing(part, p, turn[part]) : p;
  // 掛在牆上、天花板上的件（門縫、雨刷、窗簾、對講機），車外的牆不在同一個位置，留著會浮在半空中。窗台以下的櫃子留著
  const hung = (lo, hi) => lo[1] > front.sill + .45 || lo[1] > front.sill + .02 && hi[2] < cab.wall((lo[0] + hi[0]) / 2, lo[1]) + .2 || lo[1] > shell.h - .5, NEAR = .14;
  const flat = (pts, lo, hi) => { const by = [true, true, true]; for (const [x, y, z] of pts) { if (z - cab.wall(x, y) > NEAR) by[0] = false; if (Math.min(cab.half(y) + x, cab.east(y) - x) > NEAR) by[1] = false; if (shell.depth - z > NEAR) by[2] = false; } return by.some(Boolean) && (hi[1] > front.sill + .08 || hi.map((x, j) => x - lo[j]).sort((a, b) => a - b)[1] < .05); };
  // 貼著側牆的壁板、窗柱與窗簾也一樣：車外有自己的側牆
  const clad = (pts, lo, hi) => Math.min(...pts.map(([x, y]) => Math.min(cab.half(y) + x, cab.east(y) - x))) < .03 && (hi[0] - lo[0] < .03 && hi[1] - lo[1] > .3 || lo[1] > .6 && hi[1] > front.sill + .5);
  // 司機的椅子在開列車時往後擺，才不會擋到視線；從車外看要坐到手搆得著把手的地方
  const seat = [...seats].sort((a, b) => Math.abs(a.at[0] - eye[0]) - Math.abs(b.at[0] - eye[0]))[0], reach = cab.grips.filter(g => ['master', 'power', 'speedset', 'brake'].includes(g.bind)).map(g => Math.max(...g.ends.flat().map(p => cab.swing(g.part, p, turn[g.part])[2])));
  const pull = seat ? Math.max(0, Math.min(.6, seat.at[1] - Math.max(eye[2] + .02, Math.max(...reach) + .44))) : 0;
  let drop = 0;
  for (const q of cab.kit9.slice(cab.walls)) {
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let k = q.v * 3; k < q.V * 3; k++) { lo[k % 3] = Math.min(lo[k % 3], cab.body.p[k]); hi[k % 3] = Math.max(hi[k % 3], cab.body.p[k]); }
    const pts = Array.from({ length: q.V - q.v }, (_, k) => [0, 1, 2].map(j => cab.body.p[(q.v + k) * 3 + j]));
    if (!q.seat && (hung(lo, hi) || flat(pts, lo, hi) || clad(pts, lo, hi)) || Math.max(...hi.map((x, j) => x - lo[j])) < SMALL && !held.has(q.part)) { drop++; continue; }
    const at = P.length / 3; for (let k = q.v; k < q.V; k++) { const p = [0, 1, 2].map(j => cab.body.p[k * 3 + j]), n = [0, 1, 2].map(j => cab.body.n[k * 3 + j]), a = q.part ? spun(q.part, p) : p, b = q.part ? spun(q.part, p.map((x, j) => x + n[j])).map((x, j) => x - a[j]) : n; if (q.seat && q.seat === seat) a[2] -= pull; P.push(...a); N.push(...b); C.push(...hexOf(q.color), 0); }
    for (let k = q.i; k < q.I; k++) I.push(cab.body.i[k] - q.v + at);
  }
  const face = (m, w, h, nx, ny, colors, kind, lift) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = colors[j * nx + i]; if (c[3] < .4) continue; const at = P.length / 3, n = new T.Vector3(0, 0, 1).transformDirection(m).toArray(); for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 0]]) { P.push(...new T.Vector3((-.5 + (i + a) / nx) * w, (.5 - (j + b) / ny) * h, lift).applyMatrix4(m)); N.push(...n); C.push(...c.slice(0, 3).map(Math.round), kind); } I.push(at, at + 1, at + 2, at, at + 2, at + 3); } };
  for (const o of cab.prints) { if (Math.min(o.w, o.h) < .05 || hung(...[0, 1].map(() => o.m.elements.slice(12, 15))) || flat([o.m.elements.slice(12, 15)], [0, 0, 0], [1, o.m.elements[13], 1])) continue; const n = Math.max(o.w, o.h) > .2 ? 3 : 1; face(o.m, o.w * (o.r > .02 ? .86 : 1), o.h * (o.r > .02 ? .86 : 1), n, n, rough(o.w * 1e3, o.h * 1e3, n, n, c => o.draw(c, o.w * 1e3, o.h * 1e3)), 0, .003); }
  for (const o of cab.screens) { if (o.m.elements[13] > front.sill + .45) continue; const nx = 6, ny = Math.max(2, Math.round(6 * o.h / o.w)); face(o.m, o.w, o.h, nx, ny, rough(o.w * 1e3, o.h * 1e3, nx, ny, c => o.draw(c, rest)), 1, .003); }
  // 司機兩隻手放的地方：出力與煞車的把手，離身體近的那兩支
  const sit = seat ? [seat.at[0], seat.at[1] - pull, seat.y ?? .46] : null;
  const hands = cab.grips.filter(g => g.kind !== 'key').map(g => { const ends = g.ends.flat().map(p => cab.swing(g.part, p, turn[g.part])), p = [0, 1, 2].map(j => ends.reduce((s, e) => s + e[j], 0) / ends.length); return [g.bind, ...p.map(x => +x.toFixed(3))]; });
  const r = x => +x.toFixed(3); return { head: { floor: r(floor), eye: eye.map(r), sill: r(front.sill), tilt: r(front.tilt || 0), bow: r(front.bow || 0), wide: r(shell.w), deep: r(shell.depth), sit: sit?.map(r) ?? null, hands, back: hexOf(cab.spec.colors.rear ?? cab.spec.colors.wall) }, P, N, C, I, drop, all: cab.body.i.length / 3 };
}
// 檔案：[標頭長度 u32][標頭 json][位置 i16×3 公釐][法線 i8×3][顏色 u8×4][三角形 u16]，每一欄排在一起、存跟前一個的差，再 gzip
function pack({ head, P, N, C, I }) {
  const n = P.length / 3, out = [], lane = (get, m, wide) => { const lo = Buffer.alloc(m), hi = Buffer.alloc(m); let was = 0; for (let k = 0; k < m; k++) { const x = get(k), d = (x - was) << 16 >> 16; was = x; if (wide) { const z = (d << 1 ^ d >> 15) & 65535; lo[k] = z; hi[k] = z >> 8; } else lo[k] = d; } out.push(lo); if (wide) out.push(hi); };
  if (n > 65535) throw Error('頂點超過 65535'); for (let j = 0; j < 3; j++) lane(k => Math.round(P[k * 3 + j] * 1e3), n, true); for (let j = 0; j < 3; j++) lane(k => { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; return Math.round(N[k * 3 + j] / l * 127); }, n); for (let j = 0; j < 4; j++) lane(k => C[k * 4 + j], n); lane(k => I[k], I.length, true);
  const spec = Buffer.from(JSON.stringify({ ...head, n, m: I.length })), len = Buffer.alloc(4); len.writeUInt32LE(spec.length); return gzipSync(Buffer.concat([len, spec, ...out]), { level: 9 });
}
fs.mkdirSync(TO, { recursive: true }); const ids = [...new Set(Object.values(CAB_OF))], late = []; let sum = 0;
for (const id of ids) {
  const o = await build(id), z = pack(o), f = `${TO}${id}.bin`, back = await unpackCab(Uint8Array.from(z).buffer); sum += z.length;
  if (back.n * 3 !== o.P.length || o.P.some((x, i) => Math.abs(x - back.p[i]) > 6e-4) || o.I.some((x, i) => x !== back.t[i]) || o.C.some((x, i) => x !== back.c[i])) throw Error(id + ' 存檔後讀回來不一樣');
  if (check) { if (!fs.existsSync(f) || !gunzipSync(fs.readFileSync(f)).equals(gunzipSync(z))) late.push(id); } else { fs.writeFileSync(f, z); console.log(id.padEnd(15), `三角形 ${o.I.length / 3}（原 ${o.all}）　頂點 ${o.P.length / 3}　丟掉小件 ${o.drop}　${(z.length / 1e3).toFixed(1)} KB　座位 ${JSON.stringify(o.head.sit)}　手 ${o.head.hands.map(h => h[0]).join(',')}`); }
}
for (const f of fs.readdirSync(TO)) if (!ids.includes(f.replace(/\.bin$/, ''))) late.push('多出來的 ' + f);
if (late.length) { console.error('❌ 車外的駕駛室沒跟上：' + late.join('、') + ' → 跑 node scripts/build_outside_cabs.mjs'); process.exit(1); }
console.log(`✅ 車外駕駛室 ${ids.length} 款，共 ${(sum / 1e3).toFixed(0)} KB`);
