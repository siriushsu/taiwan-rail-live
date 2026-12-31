// 右手拿筷子：食指、中指、拇指夾著上面那根，下面那根靠在虎口與無名指上，小指跟著收起來。
// 每個人的手大小不同，都從自己的手骨算起。算出來的筷子固定在手上，擺手勢時由筷尖反推手腕。
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mix = (a, b, k) => add(a, sub(b, a), k), len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(c => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], off = (a, n) => unit(add(a, n, -dot(a, n)));
const times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const back = q => [-q[0], -q[1], -q[2], q[3]], rot = (q, v) => { const t = cross(q, v).map(c => c * 2); return add(add(v, t, q[3]), cross(q, t)); }, about = (n, a) => [...n.map(c => c * Math.sin(a / 2)), Math.cos(a / 2)];
const arc = (a, b) => { const c = cross(a, b), w = 1 + dot(a, b), l = Math.hypot(...c, w); return l < 1e-4 ? [0, 1, 0, 0] : [...c, w].map(v => v / l); };
const HAND = 14, THUMB = 38, DEG = Math.PI / 180;
// 四指每一節彎幾度、整根往拇指那邊靠幾度
const CURL = [[41, [34, 40, 16], 3], [44, [44, 48, 22], 3], [47, [56, 66, 34], 2], [50, [60, 72, 36], 0]];
export const STICK = .215, THICK = .0052; const AHEAD = .128; // 筷子全長、粗細；手指到筷尖

export function grip(look, parent) {
  if (look.grip) return look.grip;
  const B = look.bind, q = i => [...B.subarray(i * 7, i * 7 + 4)], p = i => [...B.subarray(i * 7 + 4, i * 7 + 7)], H = p(HAND), at = i => sub(p(i), H), F = unit(at(44)), N = unit(cross(at(THUMB), F)), S = cross(F, N), big = len(at(44)) / .089;
  const local = new Float32Array(60), save = (b, turn) => local.set(times(times(back(q(parent[b])), turn), q(b)), (b - THUMB) * 4), tips = [];
  for (const [b, bend, side] of CURL) {
    const axis = unit(cross(unit(sub(p(b + 1), p(b))), N)); let D = [0, 0, 0, 1], x = at(b); const joints = [x];
    for (let j = 0; j < 3; j++) { let A = about(axis, bend[j] * DEG); if (!j) A = times(about(N, side * DEG), A); save(b + j, A); D = times(D, A); x = add(x, rot(D, sub(p(b + Math.min(j, 1) + 1), p(b + Math.min(j, 1))))); joints.push(x); }
    tips.push({ joints, pad: off(rot(D, N), unit(sub(joints[3], joints[2]))) });
  }
  // 上面那根：從虎口穿過食指指腹底下
  const [ix, , rg] = tips, web = add(mix(at(41), at(THUMB + 1), .30), S, .016 * big), pinch = add(mix(ix.joints[2], ix.joints[3], .62), ix.pad, .0085 * big), dir = unit(sub(pinch, web));
  // 下面那根：離上面那根一點點，靠在無名指側邊，筷尖併攏
  const under = off(sub(mix(rg.joints[2], rg.joints[3], .3), pinch), dir), tip = add(pinch, dir, AHEAD), tip2 = add(tip, under, .0062), low = add(web, under, .0095 * big), sticks = [[tip, dir], [tip2, unit(sub(tip2, low))]];
  // 拇指：指腹從另一邊壓住上面那根
  { const press = off(add(ix.pad, S, .55), dir), goal = add(add(pinch, dir, -.012 * big), press, .0098 * big), bone = [at(THUMB), at(THUMB + 1), at(THUMB + 2)], end = add(bone[2], sub(bone[2], bone[1]), .62), D = [[0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1]], X = [...bone, end];
    for (let n = 0; n < 60; n++) for (let j = 2; j >= 0; j--) { let r = arc(unit(sub(X[3], X[j])), unit(sub(goal, X[j]))); const k = [.5, .35, .25][j]; r = [r[0] * k, r[1] * k, r[2] * k, 1 - k + r[3] * k]; const l = Math.hypot(...r); r = r.map(c => c / l); for (let i = j; i < 3; i++) { D[i] = times(r, D[i]); X[i + 1] = add(X[j], rot(r, sub(X[i + 1], X[j]))); } }
    let was = [0, 0, 0, 1]; for (let j = 0; j < 3; j++) { save(THUMB + j, times(back(was), D[j])); was = D[j]; } }
  const home = back(q(HAND)), z = [0, 0, 1];
  return look.grip = { q: local, F, N, dir, tip: mix(tip, tip2, .5), sticks: sticks.map(([t, d]) => { const e = rot(home, d); return [rot(home, t), arc(z, e)]; }) };
}
// 筷尖要在 tip、筷子朝 dir：手腕的位置與方向。手腕盡量順著前臂，elbow 是手肘的方向
export function reach(g, tip, dir, elbow) {
  const a = [g.dir, off(g.F.map(c => -c), g.dir)], b = [unit(dir), off(elbow, unit(dir))]; a.push(cross(a[0], a[1])); b.push(cross(b[0], b[1]));
  const R = v => a.reduce((s, e, i) => add(s, b[i], dot(e, v)), [0, 0, 0]); return { at: sub(tip, R(g.tip)), point: R(g.F), palm: R(g.N) };
}
// 兩根筷子現在的位置與方向。palm 是 Person 的 palm，後七個數是右手
export const held = (g, palm) => g.sticks.map(([t, r]) => { const q = [...palm.subarray(7, 11)]; return [add([...palm.subarray(11, 14)], rot(q, t)), times(q, r)]; });
export { dot, add, sub, mix, len, unit, cross, times, back, rot, about, arc };
