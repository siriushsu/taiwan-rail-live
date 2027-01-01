// 臺鐵地下段（板橋到南港、臺南、左營到鳳山）往前看有沒有破圖。不開瀏覽器，把車包與車站程式畫出來的網格真的蓋出來量。
// 量兩件事：牆：離軌面 1.6 公尺切一刀，有沒有牆橫在哪一股鋼軌上。天空：在月台頭尾與隧道交界往前、往左右看，有沒有一塊什麼都沒蓋到。
// 用法：node --no-warnings scripts/check_ride_tunnel_walls.mjs [路線代號開頭…]   四個程序同時算，全部約半分鐘
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, journey, trio, data, dirIds } from './check_drive_platforms.mjs';

const UNDER = new Set(['0980', '0990', '1000', '1010', '1020', '4220', '4350', '4360', '4370', '4380', '4390', '4400', '4410', '4420', '4430', '4440', '6200']);
// 南港、臺北的站場股道自己橫移一大步，牆跟著它走。這是配線資料的事，不算牆畫錯：[路線/段, 起, 迄]
const KNOWN = [['tra-west-north-a/8', 430, 440], ['tra-west-north-a/8', 512, 520], ['tra-west-north-b/27', 2142, 2152], ['tra-west-north-b/27', 2246, 2254], ['tra-west-north-b/28', 410, 418]];
const WORKERS = 4, HIGH = 1.6, HALF = 1.3, W = 120, H = 68;

const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
function triangles(roots, hand) {
  for (const root of roots) {
    root.updateMatrixWorld?.(true);
    (function walk(x) {
      if (x.visible === false) return;
      if (x.isMesh && x.geometry?.attributes?.position) {
        const g = x.geometry, V = g.attributes.position, I = g.index, n = I ? I.count : V.count;
        for (let k = 0, each = x.isInstancedMesh ? x.count : 1; k < each; k++) {
          const m = x.isInstancedMesh ? mul(x.matrixWorld.elements, x.instanceMatrix.array.subarray(k * 16, k * 16 + 16)) : x.matrixWorld.elements, P = new Array(V.count);
          const at = (i) => P[i] ??= [m[0] * V.getX(i) + m[4] * V.getY(i) + m[8] * V.getZ(i) + m[12], m[1] * V.getX(i) + m[5] * V.getY(i) + m[9] * V.getZ(i) + m[13], m[2] * V.getX(i) + m[6] * V.getY(i) + m[10] * V.getZ(i) + m[14]];
          for (let i = 0; i + 2 < n; i += 3) hand(at(I ? I.getX(i) : i), at(I ? I.getX(i + 1) : i + 1), at(I ? I.getX(i + 2) : i + 2), x);
        }
      }
      x.children?.forEach(walk);
    })(root);
  }
}
/** 把世界座標換成 [沿線, 離本線幾公尺, 比軌面高多少] */
function ruler(t) {
  const F = [], grid = new Map, key = (x, z) => `${Math.floor(x / 24)},${Math.floor(z / 24)}`, L = t.length;
  for (let s = -240; s <= L + 240; s++) { const q = t.at(s), a = t.angle(s); if (!((s + 240) % 4)) { const k = key(q.x, q.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(F.length); } F.push([q.x, q.y, q.z, Math.cos(a), Math.sin(a)]); }
  return ([x, y, z], k) => {
    if (k === undefined) { let best = Infinity; const gx = Math.floor(x / 24), gz = Math.floor(z / 24); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) for (const c of grid.get(`${gx + u},${gz + v}`) ?? []) { const d = (F[c][0] - x) ** 2 + (F[c][2] - z) ** 2; if (d < best) { best = d; k = c; } } if (k === undefined) return null; }
    let d = 0; for (let n = 0; n < 5; n++) { const f = F[k]; d = -(x - f[0]) * f[4] - (z - f[2]) * f[3]; const m = Math.max(0, Math.min(F.length - 1, k + Math.round(d))); if (m === k) break; k = m; }
    const f = F[k]; d = -(x - f[0]) * f[4] - (z - f[2]) * f[3];
    return [k - 240 + d, (x - f[0]) * f[3] - (z - f[2]) * f[4], y - f[1], k];
  };
}

/** 牆橫在鋼軌上的地方。岔進自己那一孔的股道，洞口那片黑的（branches）本來就在鋼軌上，車站程式登記在 t.mouths1228 */
function blocked(t, sections, decks) {
  const to = ruler(t), walls = [], bars = new Map, L = t.length;
  const eat = (list, deck) => triangles(list, (A, B, C, x) => {
    if (/^(wire|mast|light)$/.test(x.name) || (x.name === 'equipment' && !deck)) return;
    const p = to(A); if (!p || p[0] < -20 || p[0] > L + 20 || Math.abs(p[1]) > 54) return;
    const rail = x.name === 'rail'; if (rail && deck) return;
    const up = p[2] - A[1]; if (!rail && (Math.max(A[1], B[1], C[1]) + up < HIGH - 1 || Math.min(A[1], B[1], C[1]) + up > HIGH + 1)) return;
    const P = [p, to(B, p[3]), to(C, p[3])];
    if (rail) { const y = P.map((q) => q[2]); if (Math.max(...y) - Math.min(...y) < .02 && Math.abs(y[0]) < .9) { const x0 = (P[0][1] + P[1][1] + P[2][1]) / 3, s = P.map((q) => q[0]); for (let k = Math.ceil(Math.min(...s) / 2) * 2; k <= Math.max(...s) + .01; k += 2) { if (!bars.has(k)) bars.set(k, []); bars.get(k).push(x0); } } return; }
    const X = []; for (let e = 0; e < 3; e++) { const q = P[e], r = P[(e + 1) % 3]; if ((q[2] < HIGH) !== (r[2] < HIGH)) { const u = (HIGH - q[2]) / (r[2] - q[2]); X.push([q[0] + u * (r[0] - q[0]), q[1] + u * (r[1] - q[1])]); } }
    if (X.length === 2) walls.push([...X[0], ...X[1]]);
  });
  eat(sections, false); eat(decks, true);
  const tracks = (s) => { const u = (bars.get(s) ?? []).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > .06), c = []; for (const a of u) for (const b of u) if (Math.abs(b - a - 1.1) < .11) c.push((a + b) / 2); return c; };
  const bad = [];
  for (const [s0, x0, s1, x1] of walls) {
    const s = Math.round((s0 + s1) / 4) * 2; if (s < 0 || s > L || t.kind(s) !== 2) continue;
    for (const x of tracks(s)) if (Math.max(x0, x1) > x - HALF && Math.min(x0, x1) < x + HALF && !t.mouths1228?.some((m) => Math.abs(m.s - s) < 6 && Math.abs(m.d - x) < 2)) bad.push([s, x]);
  }
  return bad.filter(([s]) => !KNOWN.some(([k, a, b]) => k === `${t.id}/${t.i}` && s >= a && s <= b));
}

/** 從駕駛座高度往前看，沒有任何面蓋住的畫素有幾個。正前方遠處還沒蓋的那一小塊不算 */
function sky(t, s, turn, list) {
  const q = t.at(s), yaw = t.angle(s) + turn, cy = Math.cos(yaw), sy = Math.sin(yaw), F = H / 2 / Math.tan(31 * Math.PI / 180), eye = [q.x, q.y + 2.6, q.z], hit = new Uint8Array(W * H);
  const view = (p) => { const x = p[0] - eye[0], z = p[2] - eye[2]; return [cy * x - sy * z, p[1] - eye[1], -(sy * x + cy * z)]; };
  triangles(list, (a, b, c) => {
    let P = [view(a), view(b), view(c)]; if (P.every((p) => p[2] < .1) || P.every((p) => p[2] > 1200)) return;
    if (P.some((p) => p[2] < .1)) { const out = []; for (let i = 0; i < 3; i++) { const p = P[i], r = P[(i + 1) % 3]; if (p[2] >= .1) out.push(p); if ((p[2] >= .1) !== (r[2] >= .1)) { const k = (.1 - p[2]) / (r[2] - p[2]); out.push([p[0] + k * (r[0] - p[0]), p[1] + k * (r[1] - p[1]), .1]); } } P = out; }
    const S = P.map((p) => [W / 2 + F * p[0] / p[2], H / 2 - F * p[1] / p[2]]);
    for (let i = 1; i + 1 < S.length; i++) {
      const [A, B, C] = [S[0], S[i], S[i + 1]], D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(D) < 1e-9) continue;
      for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0]))); x++) {
        const k = y * W + x; if (hit[k]) continue; const u = ((x + .5 - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y + .5 - A[1])) / D, v = ((B[0] - A[0]) * (y + .5 - A[1]) - (x + .5 - A[0]) * (B[1] - A[1])) / D;
        if (u >= 0 && v >= 0 && u + v <= 1) hit[k] = 1;
      }
    }
  });
  let far = Infinity; for (let u = s; u < t.length + 600; u += 8) if (t.kind(u) !== 2) { far = u - s; break; }
  let open = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!hit[y * W + x] && (turn || Math.hypot(x - W / 2, y - H / 2) > (far < 400 ? 30 : 7))) open++;
  return open;
}

function report(n, failed) {
  console.log(`臺鐵地下段 ${n} 段：${failed.length ? `${failed.length} 處不對` : '牆沒有擋到鋼軌，站體與隧道之間沒有縫'}`);
  if (failed.length || !n) { for (const f of failed) console.error(f); process.exitCode = 1; }
}

const args = process.argv.slice(2), share = args.find((a) => a.startsWith('--share='))?.slice(8).split('/').map(Number), only = args.filter((a) => !a.startsWith('--'));
const long = ([id, i]) => data(id).legs[i].length;
const todo = dirIds.filter((id) => /^tra-(west-north|west-south|pingtung)-/.test(id) && (!only.length || only.some((o) => id.startsWith(o)))).flatMap((id) => data(id).legs.map((_, i) => [id, i])).filter(([id, i]) => { const S = data(id).stations; return UNDER.has(S[i].code) || UNDER.has(S[i + 1].code); });
if (share) { const list = todo.splice(0).sort((a, b) => long(b) - long(a)); todo.push(...list.filter((_, k) => (k % (2 * WORKERS) < WORKERS ? k % WORKERS : WORKERS - 1 - k % WORKERS) === share[0]).sort(([a], [b]) => (a < b ? -1 : 1))); }
else if (todo.length > WORKERS) {   // 分給幾個程序同時算，長短站間搭著分
  const out = await Promise.all(Array.from({ length: WORKERS }, (_, k) => new Promise((done) => execFile(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), ...only, `--share=${k}/${WORKERS}`], { maxBuffer: 1e8 }, (error, text, err) => done({ rc: error ? error.code ?? 1 : 0, text, err })))));
  const count = out.reduce((n, o) => n + (+/地下段 (\d+) 段/.exec(o.text)?.[1] || 0), 0), red = out.flatMap((o) => o.err.split('\n').filter(Boolean));
  if (count !== todo.length) red.push(`應該量 ${todo.length} 段，只量到 ${count} 段`);
  report(count, red); process.exit(process.exitCode ?? (out.some((o) => o.rc) ? 1 : 0));
}
const pages = new Map, failed = [];
for (const [id, i] of todo) {
  if (!pages.has(id)) { const { url, plan } = await journey([{ dirId: id, first: 0, last: data(id).legs.length - 1 }], trio(id)[0].v); pages.set(id, open(url, plan)); }
  const p = pages.get(id), t = p.trip(i), { list, draw } = await p.build(t, { rails: true }), decks = (await p.build(t, { detail: true })).flat(), name = `${id}/${i} ${t.a.name}→${t.b.name}`, L = t.length;
  const sections = new Set; for (let s = 0; s <= L + 1200; s += 1024) { draw(Math.min(s, L)); for (const o of list) if (o.name === 'section') sections.add(o); }
  const walls = blocked(t, sections, decks);
  if (walls.length) failed.push(`${name}：牆橫在鋼軌上 ${[...new Set(walls.map(([s, x]) => `${s} 公尺處右 ${x.toFixed(1)}`))].slice(0, 4).join('、')}`);
  const spots = new Set; for (const [home, dir, st] of [[0, 1, t.a], [L, -1, t.b]]) if (UNDER.has(st.code)) for (const e of [-40, -14, 14]) { const cap = dir > 0 ? t.style.from.front : t.style.to.back; spots.add(Math.round(home + dir * (cap + e))); }
  for (const s of spots) {
    if (s < 2 || s > L - 2 || t.kind(s) !== 2) continue; draw(s);
    for (const turn of [0, -.8, .8]) { const n = sky(t, s, turn, [...list.filter((o) => o.name === 'section'), ...decks]); if (n > 5) failed.push(`${name}：${s} 公尺處往${turn ? (turn > 0 ? '左' : '右') : '前'}看得到天空（${n} 格）`); }
  }
}
report(todo.length, failed);
