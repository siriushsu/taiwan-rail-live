// 新自強以外各款車的本車外觀需要的零件：轉向架、車燈位置、車頭弧面。整列車怎麼擺、日光、影子與雨水都在 own.mjs。
import { bogieParts } from './bogie.mjs';
import { bogiesOf } from './cars.mjs';
// 同尺寸的轉向架共用一份幾何。各款依輪徑等比例縮放；低地板電車的框架壓低，不頂到車廂地板
// 蒸汽機車一節有好幾組輪子：more 是另外幾組，wheel 自己做輪對，wheels 是每一對離中心幾個半軸距，motion 是跟著動輪轉的連桿
export function trucksOf(T, parts, simple) {
  const sets = new Map(), unit = (p, b) => { const key = b.key || [b.R, b.axle, b.rail, p.tram, b.three, !!b.make].join(); let s = sets.get(key);
    if (!s && b.wheel) sets.set(key, s = { body: b.make(T, simple), set: b.wheel(T, simple), rods: b.motion?.make(T, simple) || [], R: b.R, n: 0, wheels: b.wheels });
    if (!s) { const k = b.R / .42, long = b.three ? 1.42 : 1, g = bogieParts(T, { wheel: .84, axle: b.axle / k / long, rail: b.rail / k }, simple), m = new T.Matrix4().makeScale(k, k, k); g.body.applyMatrix4(p.tram ? new T.Matrix4().makeScale(k, k * .5, k) : new T.Matrix4().makeScale(k, k, k * long)); g.set.applyMatrix4(m); if (b.tyre) tyres(T, g, b); if (b.make) { g.body.dispose(); g.body = b.make(T, simple); b.tone?.(g.set); } sets.set(key, s = { ...g, rods: [], R: b.R, n: 0, wheels: b.three ? [1, 0, -1] : [1, -1] }); }
    return { set: s, axle: b.axle, at: b.z.map(z => ({ z, k: s.n++ })) }; };
  const cars = parts.map(p => { const b = bogiesOf(p), units = [b, ...b.more || []].map(e => unit(p, e)); return { units, chord: b.chord || (p.tram ? p.bodyLengthM * .4 : Math.max(2, Math.abs(b.z[0] - b.z.at(-1)) / 2)) }; });
  return { sets: [...sets.values()], cars };
}
// 膠輪系統的走行輪是輪胎
function tyres(T, g, b) {
  const c = new T.Color('#1b1d1f'), hub = new T.Color('#777d80'), P = g.set.attributes.position, C = g.set.attributes.color;
  for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getY(i), P.getZ(i)), side = Math.sign(P.getX(i)), x = Math.abs(P.getX(i)); if (r > b.R * .62) { C.setXYZ(i, c.r, c.g, c.b); const mid = b.rail / 2 + .036; P.setX(i, side * (mid + (x - mid) * 2.4)); P.setY(i, P.getY(i) * Math.min(1, b.R / r)); P.setZ(i, P.getZ(i) * Math.min(1, b.R / r)); } else if (r > .1) C.setXYZ(i, hub.r, hub.g, hub.b); }
}
// 車頭車尾燈：直接從車身幾何的燈片取位置，左右各併成一兩顆
export function lampsOf(T, parts, body, last) {
  const g = body.geometry, P = g.attributes.position, tag = g.attributes.tag136, out = [];
  for (const [i, modes] of [[0, [7]], [last, [8]]]) {
    const at = []; for (let v = 0; v < tag.count; v += 1) { if (tag.getX(v) !== i || !modes.includes(tag.getY(v))) continue; at.push([P.getX(v), P.getY(v), P.getZ(v)]); }
    const lamps = []; for (let k = 0; k + 3 < at.length; k += 4) { const q = at.slice(k, k + 4), c = [0, 1, 2].map(a => q.reduce((s, e) => s + e[a], 0) / 4); if (c[2] < 0) continue; const near = lamps.find(l => Math.hypot(l[0] - c[0], l[1] - c[1]) < .16); if (!near) lamps.push(c); }
    for (const [x, y, z] of lamps.slice(0, 6)) out.push({ i, at: new T.Vector3(x, y, z + .02) });
  }
  return out;
}
// 車頭由一片片平面拼成，同一點的法線取平均，明暗與反光才會順著弧度走。轉折超過約 40 度的邊保留
export function smooth(parts, body) {
  const g = body.geometry, P = g.attributes.position, N = g.attributes.normal, tag = g.attributes.tag136, at = new Map(), list = [];
  for (let v = 0; v < P.count; v++) { const c = parts[tag.getX(v)], m = tag.getY(v); if (!c.nose || !c.cab || m !== 5 && m !== 9 && m !== 10 || Math.abs(P.getZ(v)) < c.bodyLengthM / 2 - c.nose - .02) continue; const k = [tag.getX(v), ...[P.getX(v), P.getY(v), P.getZ(v)].map(e => Math.round(e * 200))].join(); (at.get(k) || at.set(k, []).get(k)).push(v); list.push([v, k]); }
  const next = list.map(([v, k]) => { const a = [N.getX(v), N.getY(v), N.getZ(v)], s = [0, 0, 0]; for (const w of at.get(k)) { const b = [N.getX(w), N.getY(w), N.getZ(w)]; if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > .76) for (const e of [0, 1, 2]) s[e] += b[e]; } const l = Math.hypot(...s) || 1; return s.map(e => e / l); });
  for (const [i, [v]] of list.entries()) N.setXYZ(v, ...next[i]); N.needsUpdate = true;
}
// 車頭中央的前緣（依高度）與前窗上下緣，擺駕駛台用
// 車頭在某個高度、某個位置的半寬。駕駛台與地板照這個收窄，才不會從車頭兩側戳出來
function halfOf(all) {
  const levels = new Map(); for (const [x, y, z] of all) { const k = Math.round(y * 200); (levels.get(k) || levels.set(k, []).get(k)).push([Math.abs(x), z]); }
  const list = [...levels].map(([k, a]) => [k / 200, a.sort((p, q) => p[0] - q[0])]).filter(l => l[1].at(-1)[0] - l[1][0][0] > .3).sort((a, b) => a[0] - b[0]);
  const read = (a, z) => { if (a.at(-1)[1] >= z) return Infinity; for (let j = a.length - 1; j > 0; j--) { const [x1, z1] = a[j], [x0, z0] = a[j - 1]; if (z0 >= z && z1 < z) return x0 + (x1 - x0) * (z0 - z) / (z0 - z1); } return 0; };
  return (y, z) => { if (!list.length) return Infinity; const j = list.findIndex(l => l[0] >= y), k = j < 0 ? list.length - 1 : j; return Math.min(read(list[k][1], z), read(list[Math.max(0, k - 1)][1], z)); };
}
export function noseOf(parts, body, atlas, i) {
  if (!parts[i].cab) return null; const g = body.geometry, P = g.attributes.position, U = g.attributes.uv, tag = g.attributes.tag136, pts = [], all = [];
  for (let v = 0; v < P.count; v++) if (tag.getX(v) === i && tag.getY(v) === 5 && P.getZ(v) > 0 && U.getX(v) < 461 / 1024 && U.getY(v) < 531 / 1024) { all.push([P.getX(v), P.getY(v), P.getZ(v)]); if (Math.abs(P.getX(v)) < .5) pts.push([P.getY(v), P.getZ(v), U.getY(v)]); }
  if (pts.length < 4) return null; pts.sort((a, b) => a[0] - b[0]); const read = (key, x, out) => { const q = [...pts].sort((a, b) => a[key] - b[key]); let k = q.findIndex(p => p[key] >= x); if (k < 1) return q[k ? q.length - 1 : 0][out]; const [a, b] = [q[k - 1], q[k]], d = b[key] - a[key]; return d < 1e-5 ? Math.max(a[out], b[out]) : a[out] + (b[out] - a[out]) * (x - a[key]) / d; };
  const { data, width: N } = atlas.light.image, k = N / 1024; let lo = 1e9, hi = -1; for (const x of [150, 231, 312]) for (let y = 40; y < 420; y++) if (data[(Math.round(y * k) * N + Math.round(x * k)) * 2 + 1] < 110) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
  if (hi < 0) return null; return { at: y => read(0, y, 1), half: halfOf(all), glass: [read(2, hi / 1024, 0), read(2, lo / 1024, 0)] };
}
