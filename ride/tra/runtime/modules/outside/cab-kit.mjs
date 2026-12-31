// 車外視角看進去的駕駛室，照各車款自己的樣子：台面、儀表、把手、椅子跟開列車時坐的那一間同一份。
// 檔案由 scripts/build_outside_cabs.mjs 從開列車的駕駛室產生。車款 → 駕駛室
export const CAB_OF = {
  emu3000: 'emu3000', temu2000: 'temu2000', temu1000: 'temu1000', 'pp-e1000': 'e1000', dr3100: 'dr3100', dr3000: 'dr3000', dr2800: 'dr2800', dr2700: 'dr2700', dr1000: 'dr1000',
  'e200-chukuang': 'e200', mingri: 'e400', shanhai: 'e400', pingyuan: 'e400', blue: 'r100', emu900: 'emu900', 'emu900-rescue': 'emu900', emu800: 'emu800', emu800r: 'emu800', emu700: 'emu700',
  emu500: 'emu500', 'emu500-blue': 'emu500', haifeng: 'emu500', shanlan: 'emu500', 'thsr-700t': '700t', n700st: '700t', 'alishan-dl': 'dl39', c381: 'c381', cr381a: 'c381', c371: 'c371', c341: 'c341', c321: 'c321', c301: 'c301',
  bt370: 'wenhu', y100: 'y100', sanying: 'sanying', 'tmrt-green': 'taichung', 'tymc-commuter': 'airportlocal', 'tymc-express': 'airportexpress', 'krtc-siemens': 'kaohsiung',
  'klrt-urbos3': 'caf', 'klrt-citadis': 'citadis', 'danhai-lrt': 'danhai', 'ankeng-lrt': 'ankeng',
  emu100: 'emu100', emu600: 'emu600', emu1200: 'emu1200', r20: 'r20', r100: 'r100', r150: 'r150', r180: 'r180', dhl100: 'dhl100', r200: 'r200', e500: 'e500', ck124: 'ck124', ct273: 'ct273', dt668: 'dt668',
  'xmas-emu3000': 'emu3000', emu200: 'emu200', emu300: 'emu300', emu400: 'emu400', e100: 'e100', s200: 's200', s400: 's400', ck101: 'ck101', ct250: 'ct250', tengyun: 'tengyun', shinkansen0: 'shinkansen0', val256: 'val256', shay31: 'shay31', tsc346: 'tsc346', tschitachi: 'tschitachi', tscdiema: 'tscdiema', tscvictory: 'tscvictory',
};
const HERE = new URL('./', import.meta.url), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export async function gunzip(b) {
  if (typeof DecompressionStream === 'function') try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); } catch {}
  const { gunzipSync } = await import('../../../../../rail-3d/vendor/fflate-gunzip.js'); return gunzipSync(new Uint8Array(b));
}
// 標頭，後面每一欄排在一起、存跟前一個的差：位置（公釐）、法線、顏色與材質、三角形。座標：地板 y=0、前牆 z=0、往後是 +z、面向前方時右手邊是 +x
export async function unpackCab(b) {
  const s = await gunzip(b), n0 = new DataView(s.buffer, s.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(s.subarray(4, 4 + n0))), { n, m } = head; let at = 4 + n0;
  const wide = (out, step, o, k, len) => { let v = 0; for (let i = 0; i < len; i++) { const d = s[at + i] | s[at + len + i] << 8; v = v + (d >> 1 ^ -(d & 1)) << 16 >> 16; out[i * step + o] = v * k; } at += len * 2; }, slim = (out, step, o, sign) => { let v = 0; for (let i = 0; i < n; i++) { v = v + s[at + i] & 255; out[i * step + o] = sign ? v << 24 >> 24 : v; } at += n; };
  const p = new Float32Array(n * 3), q = new Int8Array(n * 3), c = new Uint8Array(n * 4), t = new Uint16Array(m); for (let j = 0; j < 3; j++) wide(p, 3, j, .001, n); for (let j = 0; j < 3; j++) slim(q, 3, j, true); for (let j = 0; j < 4; j++) slim(c, 4, j); wide(t, 1, 0, 1, m);
  return { ...head, p, q, c, t };
}
export async function loadCab(key) { const r = await fetch(new URL(`cabs/${CAB_OF[key]}.bin`, HERE)); if (!r.ok) throw Error(`cabs/${CAB_OF[key]}.bin ${r.status}`); return unpackCab(await r.arrayBuffer()); }

// 擺進車頭：前牆貼著前窗下緣，左右照車頭收窄。at(y) 前緣、half(y, z) 半寬、sill 前窗下緣、low 地板最低、back 駕駛室後牆、wall 側牆。
// 回傳司機坐的位置與兩隻手放的地方；無人駕駛的車沒有司機
// 超出車頭的部分往裡擠，但前後次序不變：全壓在同一個面上會互相閃
const squeeze = (v, lim, d) => v > lim - d && d > 0 ? lim - d * Math.exp((lim - d - v) / d) : Math.min(v, lim);
export function placeCab(b, k, { at, half, sill, low, high = low + .75, back, wall }) {
  const floor = clamp(sill - k.sill, low, high), front = at(Math.max(floor + k.sill, sill)) - .05, room = front - back - .04, need = k.sit ? k.sit[1] + .36 : k.deep, s = Math.min(1, room / need), n = k.n, X = new Float32Array(n * 3);
  const spot = (x, y, z) => { const Y = floor + y, Z = Math.max(back + .02, squeeze(front - z * s, at(Y) - .04, .12)), w = Math.max(0, Math.min(wall, half(Y, Z) - .05, half(Y, Math.min(Z + .05, at(Y))) - .01)); return [Math.sign(-x) * squeeze(Math.abs(x), w, Math.min(.06, w / 2)), Y, Z]; };
  for (let i = 0; i < n; i++) X.set(spot(k.p[i * 3], k.p[i * 3 + 1], k.p[i * 3 + 2]), i * 3);
  for (const v of k.t) { b.p.push(X[v * 3], X[v * 3 + 1], X[v * 3 + 2]); b.n.push(-k.q[v * 3] / 127, k.q[v * 3 + 1] / 127, -k.q[v * 3 + 2] / 127); b.c.push(k.c[v * 4], k.c[v * 4 + 1], k.c[v * 4 + 2], k.c[v * 4 + 3]); }
  if (!k.sit) return { floor, front, s, driver: null };
  const [x, , z] = spot(k.sit[0], 0, k.sit[1]), me = { x, y: floor, z: z - .02 }, grip = Object.fromEntries(k.hands.map(([name, ...p]) => { const g = spot(...p); return [name, [g[0] - me.x, g[1] - floor, g[2] - me.z]]; }));
  // 一手出力、一手煞車；只有一支主控把手的車，另一手放在腿上。哪隻手照把手在哪一邊，手搆不到就停在手臂伸直的地方
  const pair = [grip.master ?? grip.power ?? grip.speedset, grip.brake].filter(Boolean).sort((p, q) => q[0] - p[0]), one = pair.length === 1 ? pair[0][0] >= 0 ? [pair[0], null] : [null, pair[0]] : pair;
  const hand = (g, e) => { if (!g) return [e * .13, .62, .32]; const sh = [e * .19, 1.0, .04], v = [g[0] - sh[0], g[1] + .035 - sh[1], g[2] - .085 - sh[2]], l = Math.hypot(...v), r = Math.min(1, .5 / l); return sh.map((o, i) => o + v[i] * r); };
  return { floor, front, s, driver: { ...me, hands: [hand(one[0], 1), hand(one[1], -1)] } };
}
