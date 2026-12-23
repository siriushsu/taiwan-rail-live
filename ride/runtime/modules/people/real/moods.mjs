import { reach } from './chopsticks.mjs';
// 坐著的人在做什麼：滑手機、看窗外、睡覺、吃便當。車內與車外都問這裡，同一個人兩邊看到的是同一件事。
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k), mix = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k);
export const draw = (look, n) => { let s = Math.imul((look ^ look >>> 16) + n * 0x9e3779b9 | 0, 2654435761); s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d); return ((s ^ s >>> 13) >>> 0) / 4294967296; };
export const habit = look => { const t = draw(look, 1); return t < .37 ? 'phone' : t < .68 ? 'phone2' : t < .85 ? 'window' : 'plain'; };
// 一天裡打瞌睡的比例（對號列車）：清晨與深夜最多，午飯後也多
const NAP = [[0, .5], [5.5, .5], [7, .36], [9, .18], [11.5, .10], [13, .20], [14, .28], [15.5, .20], [17.5, .12], [20, .20], [22, .36], [24, .5]];
const nap = h => { const i = NAP.findIndex(p => p[0] > h), [a, u] = NAP[i - 1], [b, v] = NAP[i]; return u + (v - u) * (h - a) / (b - a); };
// 午餐與晚餐：開始吃的時間從幾點起、前後錯開多久、有多少人會吃。一個便當吃二十分鐘上下
const MEALS = [[11.25, 1.7, .72], [17.25, 1.8, .6]];
// kind 是車廂類型：對號列車（end）與林鐵（forest）可以吃便當，捷運車廂內禁止飲食
export function moodAt(look, sec, kind) {
  const h = (sec / 3600 % 24 + 24) % 24;
  if (kind === 'end' || kind === 'forest') for (const [i, [from, spread, share]] of MEALS.entries()) { const t = h - from - draw(look, 5 + i) * spread; if (t >= 0 && t < .3 + .14 * draw(look, 8) && draw(look, 3 + i) < share) return 'eat'; }
  return draw(look, 2) < nap(h) * (kind === 'end' || kind === 'forest' ? 1 : kind === 'local' ? .7 : .4) ? 'sleep' : habit(look);
}
// 睡姿：往前點頭、靠窗、頭歪一邊、仰靠椅背。side 是窗戶在人的哪一邊（1 左、-1 右、0 沒靠窗）
export const nook = (look, side) => { const t = draw(look, 9); return side && t < .62 ? 'window' : t < .72 ? 'nod' : t < .86 ? 'side' : 'back'; };
const lean = (look, side) => side || (draw(look, 10) < .5 ? 1 : -1);
const NAPS = { nod: { nod: .62, torso: [.13, 0] }, window: { nod: .16, roll: .42, torso: [.02, .15] }, side: { nod: .30, roll: .40, torso: [.03, .05] }, back: { nod: -.24, roll: .16, torso: [-.03, 0] } };

// 一口便當：0 在盒子裡夾菜，1 送到嘴邊。seed 讓每個人快慢不一
export const bite = (t, seed) => { const x = (t / (4.8 + seed * 2.4) + seed * 7) % 1; return ease(clamp((x - .30) / .15)) - ease(clamp((x - .55) / .17)); };
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(c => c / l); };
// 坐姿的細節。P 是 people.mjs 的 Person（已經坐好、至少擺過一次），t 是他自己的秒數
// k9 有給就停在那個動作（0 夾菜、1 送到嘴邊）
export function act(P, mood, look, t, side, k9) {
  const seed = draw(look, 11), out = { nod: 0, gaze: 0, roll: 0, torso: [0, 0] };
  if (mood === 'sleep') { const s = lean(look, side), n = NAPS[nook(look, side)], sway = Math.sin(t * .21 + seed * 9), jerk = Math.max(0, Math.sin(t * .17 + seed * 5)) ** 30; out.nod = n.nod + .035 * sway - .16 * jerk; out.roll = -s * ((n.roll || 0) + .02 * sway); out.torso = [n.torso[0] + .006 * Math.sin(t * 1.25), -s * n.torso[1]]; }
  else if (mood === 'eat') {
    const k = k9 ?? bite(t, seed), B = P.look.bind, C = P.on(4, [0, B[4 * 7 + 5], B[4 * 7 + 6]]), E = P.look.eye, small = P.look.id[0] === 'k' ? .8 : 1, box = [C[0] + .005, C[1] - .165 * small, C[2] + .235 * small], M = P.on(6, [0, E[1] - .072, E[2] + .088]);
    const food = [box[0] - .03 + .02 * Math.sin(t * .9), box[1] + .03 + .006 * Math.sin(t * 9) * (1 - k), box[2] + .01 * Math.sin(t * 1.3)], tip = mix(food, M, k), dir = unit(mix([.50, -.78, .16], [.62, .20, -.74], k));
    Object.assign(out, { nod: .36 - .20 * k + .02 * Math.sin(t * 7.5) * (1 - k), torso: [.07, 0], box, k, arms: [{ side: 'l', at: [box[0] + .085, box[1] - .055, box[2] - .045], elbow: [.7, -1, -.3], point: [-.72, .10, .62], palm: [.05, 1, -.05] }, { side: 'r', twist: .6, elbow: [-.8, -.9, -.3], ...reach(P.grip, tip, dir, [-.55, -.65, -.52]) }] });
  }
  return out;
}

// 滑手機的手：右手拿著，兩手的人左手扶著。C 是胸口、low 是手機比胸口低多少
export function texting(C, low, thumb, k, both) {
  const X = C[0] - .03, Y = C[1] - low, Z = C[2] + .27, arms = [{ side: 'r', at: [X - .055, Y - .075, Z - .035 + thumb], elbow: [-.75, -1, -.1], point: [.35, .62, .66], palm: [.35, .62, -.6], k }];
  if (both) arms.push({ side: 'l', at: [X + .06, Y - .085, Z - .03], elbow: [.8, -1, -.1], point: [-.4, .6, .66], palm: [-.3, .62, -.6], k }); return { arms, grab: [{ side: 'r', k }] };
}

// 便當：紙盒、白飯、排骨、滷蛋、青菜、醃蘿蔔。每塊是 [中心 x y z, 寬 高 深, 顏色]，原點在盒底中央
export const BENTO = [
  [0, .003, 0, .172, .006, .122, '#d9c7a3'], [-.084, .022, 0, .004, .040, .122, '#e6d7b8'], [.084, .022, 0, .004, .040, .122, '#e6d7b8'], [0, .022, -.059, .172, .040, .004, '#d23f33'], [0, .022, .059, .172, .040, .004, '#d23f33'],
  [0, .018, 0, .162, .028, .112, '#f5f2e8'], [.026, .036, -.008, .090, .012, .074, '#8a4f2a'], [.038, .044, -.014, .052, .006, .046, '#9c5d33'], [-.052, .037, -.028, .036, .014, .036, '#a9703f'], [-.052, .045, -.028, .022, .003, .022, '#f0a83a'], [-.050, .035, .026, .046, .010, .042, '#4f7d3a'], [.052, .035, .041, .034, .009, .022, '#efc63c'],
];
