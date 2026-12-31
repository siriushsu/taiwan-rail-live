// 手怎麼拿東西：手機、吊環、立桿、平放在大腿上。
// 都先決定東西的位置與方向，再反推手腕，手指照各人自己的手骨擺；左手用右手的鏡像。
import { dot, add, sub, mix, len, unit, cross, times, back, rot, about, arc } from './chopsticks.mjs';
const HAND = 14, THUMB = 38, DEG = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const PHONE = [.074, .152, .0085]; // 手機的寬、高、厚

// 手指各節彎幾度（掌指、近端、遠端）、整根往拇指那邊靠幾度
const LAP = [[41, [4, 12, 8], 3], [44, [4, 13, 8], 0], [47, [4, 14, 9], -2], [50, [5, 15, 10], -5]];
const BAR = [[41, [52, 84, 40], 2], [44, [56, 88, 42], 1], [47, [59, 88, 42], -1], [50, [62, 84, 40], -3]];
// 手機：lean 是手指在背面往上斜幾度；at 是手機中心在手掌上的位置（往指尖、往拇指、離手骨多遠）；thumb 是拇指按在螢幕的哪裡（往拿的那邊、往上）
const ONE = { curl: [[41, [2, 14, 10], 5], [44, [2, 30, 34], 2], [47, [4, 40, 40], -1], [50, [8, 44, 40], -5]], lean: 42, at: [.095, .012, .021], thumb: [.012, .004] };
const TWO = { curl: [[41, [1, 10, 8], 5], [44, [1, 14, 12], 2], [47, [2, 20, 16], -1], [50, [5, 26, 20], -5]], lean: 46, at: [.092, .020, .021], thumb: [.017, -.024] };
const PROP = { curl: [[41, [1, 8, 6], 5], [44, [1, 10, 8], 2], [47, [2, 14, 10], -1], [50, [4, 18, 12], -5]], lean: 46, at: [.092, .020, .036], thumb: [.017, -.024] };

function basis(look) {
  if (look.hand9) return look.hand9; const B = look.bind, p = i => [...B.subarray(i * 7 + 4, i * 7 + 7)], H = p(HAND), at = i => sub(p(i), H), F = unit(at(44)), N = unit(cross(at(THUMB), F));
  return look.hand9 = { at, p, q: i => [...B.subarray(i * 7, i * 7 + 4)], F, N, S: cross(F, N), big: len(at(44)) / .089, made: new Map() };
}
const place = (h, [f, s, n]) => add(add(h.F.map(c => c * f * h.big), h.S, s * h.big), h.N, n * h.big);
const slant = (h, lean) => { const s = Math.sin(lean * DEG), c = Math.cos(lean * DEG); return { up: add(h.F.map(x => x * s), h.S, c), far: add(h.F.map(x => x * c), h.S, -s) }; }; // 手機的上方、手指伸過去的那一側

// 十五節手指的方向。goal 是拇指指腹要按的位置（手自己的座標）
function fingers(look, parent, curl, goal) {
  const h = basis(look), { at, p, q, N } = h, local = new Float32Array(60), save = (b, turn) => local.set(times(times(back(q(parent[b])), turn), q(b)), (b - THUMB) * 4);
  for (const [b, bend, side] of curl) { const axis = unit(cross(unit(sub(p(b + 1), p(b))), N)); for (let j = 0; j < 3; j++) { let a = about(axis, bend[j] * DEG); if (!j) a = times(about(N, side * DEG), a); save(b + j, a); } }
  const bone = [at(THUMB), at(THUMB + 1), at(THUMB + 2)], end = add(bone[2], sub(bone[2], bone[1]), .62), D = [[0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1]], X = [...bone, end];
  if (goal) for (let n = 0; n < 60; n++) for (let j = 2; j >= 0; j--) { let r = arc(unit(sub(X[3], X[j])), unit(sub(goal, X[j]))); const k = [.4, .35, .3][j]; r = [r[0] * k, r[1] * k, r[2] * k, 1 - k + r[3] * k]; const l = len(r); r = r.map(c => c / l); for (let i = j; i < 3; i++) { D[i] = times(r, D[i]); X[i + 1] = add(X[j], rot(r, sub(X[i + 1], X[j]))); } }
  let was = [0, 0, 0, 1]; for (let j = 0; j < 3; j++) { save(THUMB + j, times(back(was), D[j])); was = D[j]; } return local;
}
const kept = (look, name, make) => { const { made } = basis(look); let v = made.get(name); if (!v) made.set(name, v = make()); return v; };
export const lapHand = (look, parent) => kept(look, 'lap', () => fingers(look, parent, LAP));
export const barHand = (look, parent) => kept(look, 'bar', () => fingers(look, parent, BAR, place(basis(look), [.082, .012, .052])));
// 拿手機的手指：up 是拇指往上滑到哪裡（0 下、1 上）
function phoneHand(look, parent, way, up) {
  const pose = i => kept(look, way.curl[0][1].join() + way.lean + way.at[2] + i, () => { const h = basis(look), { up: U, far } = slant(h, way.lean); return fingers(look, parent, way.curl, add(add(add(place(h, way.at), far, -way.thumb[0]), U, way.thumb[1] - .008 + .02 * i), h.N, PHONE[2] / 2 + .0085 * h.big)); });
  if (!up) return pose(0); const a = pose(0), b = pose(1), out = look.thumb9 ||= new Float32Array(60); out.set(a); for (let i = 0; i < 12; i += 4) { const s = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -1 : 1; let l = 0; for (let c = 0; c < 4; c++) { out[i + c] = a[i + c] + (b[i + c] * s - a[i + c]) * up; l += out[i + c] ** 2; } l = Math.sqrt(l); for (let c = 0; c < 4; c++) out[i + c] /= l; } return out;
}

const turned = (x, y, z) => { // 三個軸轉成四元數
  const t = x[0] + y[1] + z[2]; let q; if (t > 0) q = [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t]; else if (x[0] > y[1] && x[0] > z[2]) q = [1 + x[0] - y[1] - z[2], y[0] + x[1], z[0] + x[2], y[2] - z[1]]; else if (y[1] > z[2]) q = [y[0] + x[1], 1 + y[1] - x[0] - z[2], z[1] + y[2], z[0] - x[2]]; else q = [z[0] + x[2], z[1] + y[2], 1 + z[2] - x[0] - y[1], x[1] - y[0]]; const l = len(q); return q.map(c => c / l);
};
// 手機在右手上的位置與方向。palm 是 Person 的 palm，後七個數是右手
export function phoneAt(P, both = false) {
  const { look, palm } = P, way = both ? TWO : ONE, [at, turn] = kept(look, 'at' + way.lean, () => { const h = basis(look), home = back(h.q(HAND)), { up, far } = slant(h, way.lean); return [rot(home, place(h, way.at)), times(home, turned(far.map(c => -c), up, h.N))]; }), q = [...palm.subarray(7, 11)];
  return [add([...palm.subarray(11, 14)], rot(q, at)), times(q, turn)];
}
// 滑手機。C 是胸口、low 是手機比胸口低多少（負的是高）。手機在胸前、離肚子一個手掌遠，螢幕朝向眼睛，前臂往上抬，手腕才不必折
export function texting(P, C, { low, swipe = 0, k = 1, both = false }) {
  const l = P.look, h = basis(l), size = l.tall / 1.68, E = P.on(6, [0, l.eye[1], l.eye[2]]), at = [C[0] + (both ? 0 : -.075 * size), C[1] - low * size, C[2] + Math.max(.29 * size, l.belly + .15 * size)], see = unit(sub(E, at)), n = unit(add(see, [0, -.13, -.06])), roll = both ? 0 : -.10, side = unit(cross([0, 1, 0], n)), x = unit(add(side, cross(n, side), roll)), up = cross(n, x), arms = [], grab = [];
  for (const [s, way] of both ? [['r', TWO], ['l', PROP]] : [['r', ONE]]) {
    const e = s === 'l' ? 1 : -1, a = way.lean * DEG, point = add(up.map(c => c * Math.sin(a)), x, e * Math.cos(a)), web = add(up.map(c => c * Math.cos(a)), x, -e * Math.sin(a)), [f, b, d] = way.at.map(c => c * h.big);
    arms.push({ side: s, at: add(add(add(at, point, -f), web, -b), n, -d), elbow: [e * .95, -1, -.2], point, palm: n, k }); grab.push({ side: s, k, own: phoneHand(l, P.parent, way, s === 'r' ? swipe : 0) });
  }
  return { arms, grab };
}
// 抓吊環或立桿。at 是抓的位置（人自己的座標），比胸口高的當吊環，低的當立桿；e 是哪隻手，1 左、-1 右
export function grasp(P, at, k, high, e = at[0] > 0 ? 1 : -1) {
  const side = e > 0 ? 'l' : 'r', { big } = basis(P.look), elbow = high ? [e * .9, -.8, -.1] : [e * .55, -1, -.25]; let point, palm;
  if (high) { point = [e * .1, .97, .2]; palm = [-e * .55, -.05, .83]; }
  else { // 立桿：拇指在上，手掌從外側貼住桿子，手順著前臂
    const u = e > 0 ? 8 : 12, B = P.look.bind, S = P.on(u, [B[u * 7 + 4], B[u * 7 + 5], B[u * 7 + 6]]), to = sub(at, S), out = unit([to[0] + e * .06, 0, Math.max(.05, to[2])]), rise = clamp(Math.atan2(to[1] + .24, Math.hypot(to[0], to[2])) * .7, -.3, .6);
    point = add(out.map(c => c * Math.cos(rise)), [0, 1, 0], Math.sin(rise)); palm = unit(cross(out, [0, e, 0]));
  }
  return { arm: { side, at: add(add(at, point, -.085 * big), palm, -.030 * big), elbow, point, palm, k }, grab: { side, k, own: barHand(P.look, P.parent) } };
}
