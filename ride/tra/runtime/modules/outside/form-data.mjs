// Blender 做的車身檔：讀進來、每節用哪一種車廂、門窗與車頭的形狀。材質與擺放在 form.mjs。
import { gunzip } from './cab-kit.mjs';
const HERE = new URL('./', import.meta.url);

// ── 讀檔：標頭之後每一欄排在一起，存跟前一個的差 ──
function unpack(s) {
  const n0 = new DataView(s.buffer, s.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(s.subarray(4, 4 + n0))), base = 4 + n0;
  for (const k of Object.values(head.kinds)) k.lods = k.lods.map(({ n, m, at }) => {
    let o = base + at; const P = new Int16Array(n * 4), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), F = new Uint32Array(m);
    const wide = j => { let v = 0; for (let i = 0; i < n; i++) { const d = s[o + i] | s[o + n + i] << 8; v = v + (d >> 1 ^ -(d & 1)) << 16 >> 16; P[i * 4 + j] = v; } o += n * 2; }, slim = (A, j) => { let v = 0; for (let i = 0; i < n; i++) A[i * 4 + j] = v = v + s[o + i] & 255; o += n; };
    for (const j of [0, 1, 2]) wide(j); for (const j of [0, 1, 2]) slim(N, j); for (const j of [0, 1, 2, 3]) slim(C, j); slim(P, 3);
    let v = 0; for (let i = 0; i < m; i++) { const d = s[o + i] | s[o + m + i] << 8 | s[o + 2 * m + i] << 16; v += d >> 1 ^ -(d & 1); F[i] = v; } return { P, N, C, F };
  });
  return head;
}
const seen = new Map();
export function loadForm(id) {
  if (!seen.has(id)) seen.set(id, (async () => { const r = await fetch(new URL(`forms/${id}.bin`, HERE)); if (!r.ok) throw Error(`forms/${id}.bin ${r.status}`); return unpack(await gunzip(await r.arrayBuffer())); })().catch(e => { seen.delete(id); throw e; }));
  return seen.get(id);
}

// ── 每節用哪一種車廂、門窗在哪裡 ──
export const kindOf = (data, p, n) => { const list = data.train?.[n] || data.train?.any, k = list && (typeof list[0] === 'string' ? list[p.i] : null); return data.kinds[k] ? k : p.cab && data.kinds.cab ? 'cab' : data.kinds.end && p.i === n - 1 ? 'end' : p.pantograph && data.kinds.pan ? 'pan' : data.kinds.mid ? 'mid' : Object.keys(data.kinds)[0]; };
export const tintOf = (data, more) => p => { const base = typeof more === 'function' ? more(p) : more || {}, k = data.kinds[kindOf(data, p, p.count)]; return { ...base, form: k, bodyLengthM: k.L * 2, ...k.len && { lengthM: k.len }, nose: k.L - k.r, roof: k.prof.at(-1)[0], floor: k.prof[0][0], width: k.width, base: k.base, outline: k.prof, gear: k.gear || undefined, ...k.turn && p.i > (p.count - 1) / 2 && { flip: true }, paneY: k.cy, windowH: k.ch }; };
export function shapeOfForm(p) {
  const k = p.form, mid = v => (v[0] + v[1]) / 2, lo = k.doorGlassY?.[0] ?? 0, hi = k.doorGlassY?.[1] ?? 0, cabs = k.cabs.map(([z, w, y, h]) => ({ z, w, y, h }));
  return { p, L: k.L, r: k.r, m: 1, f: p.flip ? -1 : 1, glass: k.glass.map(([z, w]) => ({ z, w })), doors: k.doors, dw: k.dw, doorY: mid(k.doorY), doorH: k.doorY[1] - k.base, cy: k.cy, ch: k.ch, cabs, cabH: k.cabH, cabY: k.cabY, front: k.front, back: k.back, round: k.round, empty: !!k.empty, loco: k.loco, crews: k.crews, hood: k.hood,
    arc: [90, 91], low: k.prof[0][0], skin: p.width / 2 - .03, base: k.base, tall: (k.tall || []).map(([z, w, y, h]) => ({ z, w, y, h })), doorGlass: { spans: k.doorGlass, lo, hi }, cabGlass: { spans: cabs.map(({ z, w }) => [z - w / 2 + .03, z + w / 2 - .03]), lo: k.cabY - k.cabH / 2 + .03, hi: k.cabY + k.cabH / 2 - .03 } };
}
// 車頭前緣與各深度的半寬，擺駕駛台用。nose 每列：高度、前緣 z、由前緣到車頭根部七個深度的半寬
export function frontOf(p) {
  const k = p.form; if (!k.nose) return null; const T = k.nose, r = k.r, row = y => { let j = T.findIndex(t => t[0] >= y); if (j < 0) j = T.length - 1; if (!j) return T[0]; const a = T[j - 1], b = T[j], f = (y - a[0]) / (b[0] - a[0]); return a.map((v, i) => v + (b[i] - v) * Math.min(1, f)); };
  return { at: y => row(y)[1], half: (y, z) => { const t = row(y), d = Math.min(5.999, Math.max(0, (t[1] - z) / Math.max(.01, t[1] - r) * 6)), i = Math.floor(d); return z > t[1] ? 0 : t[2 + i] + (t[3 + i] - t[2 + i]) * (d - i); }, glass: k.glassY };
}
