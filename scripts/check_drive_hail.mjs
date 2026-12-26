// 開列車：跟對向列車鳴笛打招呼的時機，不開瀏覽器。用法：node scripts/check_drive_hail.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

globalThis.location = { search: '?lang=zh-TW' };
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(fileURLToPath(url))) });
const load = (f) => import(new URL(`../drive/core/${f}`, import.meta.url));
const [{ createHail }, { createSteps }, { createScore }] = await Promise.all(['hail.js', 'steps.js', 'score.js'].map(load));
const DT = 1 / 20;

// 本車定速 30 公尺每秒往前開。trains：[{ id, gap, v 它的速度, from 幾秒起看得到, dark 哪幾秒看不到, sys }]；press(t, 狀態) 回傳這一格按不按著笛
function play({ trains, press = () => false, sec = 20, snap = () => ({}), folk = () => [], guided = true, dt = DT }) {
  const log = [], score = createScore({ assist: 'easy', run: { tolerance: 1, legs: [{ from: '甲', to: '乙', stops: true, dep: 0, arr: 99 }] } });
  const emit = (type, d) => { log.push([type, +t.toFixed(2), d.id]); score.event(type, d); };
  const hail = createHail({ run: { legs: [{ dirId: 'tra-yilan-a' }, { dirId: 'tra-yilan-a' }] }, guided, emit }), steps = createSteps(), seen = {};
  let t = 0, list = [], from = null, to = null, asked = [];
  for (; t < sec; t += dt) {
    const more = snap(t), still = more.dt === 0;
    if (still) t -= dt;                                    // 暫停：時間不走
    const s = { phase: 'running', v: 30, t, m: 1000 + 30 * t, s: 30 * t, dt, toStop: 9000 - 30 * t, reach: 5, grade: 0, late: 0, tunnel: 0, leg: { index: 0, stops: true, to: '乙' }, limit: { now: 110 },
      safety: { park: { brakeIn: 60 }, guideKmh: 110 }, ...more, input: { horn: press(t, list, asked), ...more.input } };
    const facing = trains.map((x) => ({ id: x.id, sys: x.sys ?? 'tra', car: '區間車', side: 'right', far: 4, gap: x.gap - (s.v + (x.v ?? 30)) * t + (more.jump ?? 0), seen: t >= (x.from ?? 0) && !(x.dark && t >= x.dark[0] && t < x.dark[1]) })).filter((x) => x.gap < 900 && x.gap > -300);
    const people = folk(t);
    list = hail.update(s, facing.map((x) => ({ ...x, seen: x.seen && x.gap > 0 && x.gap <= 500 })), people, s.dt);
    s.friends = [...people, ...list];
    const step = steps.next(s);
    if (step.id === 'hail' || step.id === 'horn') { from ??= t; to = t; if (asked.at(-1)?.[0] !== step.vars.name || t - asked.at(-1)[2] > 0.2) asked.push([step.vars.name, t, t]); asked.at(-1)[2] = t; }
    if (still && (seen.still = (seen.still ?? 0) + 1) > 100) { more.end?.(); }
  }
  return { greets: log.filter(([k]) => k === 'greet'), replies: log.filter(([k]) => k === 'hail'), misses: log.filter(([k]) => k === 'greetMiss'), asked, from, to, score: score.result() };
}

let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(ok ? '✓' : '✗', what, more); };
const at = (a, b) => (t) => t >= a && t < b;               // 幾秒到幾秒按著
const one = { id: '412', gap: 400 };                       // 每秒接近 60 公尺，6.67 秒錯開

let r = play({ trains: [one] });
check(r.asked.length === 1 && r.asked[0][0] === '對向 412 次' && r.asked[0][1] < 0.2 && Math.abs(r.asked[0][2] - 6.6) < 0.1, '看到車就提示，錯開就收掉', JSON.stringify(r.asked));
check(!r.greets.length && !r.misses.length && r.score.greet.total === 0, '沒按到不算漏掉');
r = play({ trains: [one], press: at(2, 2.4) });
check(r.greets.length === 1 && r.replies.length === 1 && r.replies[0][1] - r.greets[0][1] > 0.6 && r.replies[0][1] - r.greets[0][1] < 1, '按了算一次，不到一秒後回一聲', JSON.stringify([r.greets, r.replies]));
check(r.asked.at(-1)[2] <= 2.01, '按了提示就收掉');
r = play({ trains: [one], press: at(6.5, 6.6) });
check(r.greets.length === 1, '錯開前一刻按到算');
r = play({ trains: [one], press: at(6.75, 7.2) });
check(!r.greets.length, '剛錯開才按不算');
r = play({ trains: [{ ...one, from: 1 }], press: at(-1, 9) });
check(r.greets.length === 1, '看到前一秒就按住的那一聲算');
r = play({ trains: [{ ...one, from: 3 }], press: at(-1, 9) });
check(!r.greets.length, '按住超過 2 秒不放不算');
r = play({ trains: [{ id: '139', gap: 500, v: 90 }], press: at(3, 3.3) });
check(r.asked.length === 1, '4 秒多的提示', JSON.stringify(r.asked));
r = play({ trains: [{ id: '0139', gap: 420, v: 120, sys: 'thsr' }], press: at(1.5, 1.8) });
check(!r.asked.length && r.greets.length === 1, '高鐵剩不到 3 秒不提示，按到照樣算', JSON.stringify(r.asked));
r = play({ trains: [{ ...one, v: 0 }], sec: 12, press: at(3, 3.3) });
check(!r.asked.length && !r.greets.length, '停在站裡的車不算');
r = play({ trains: [one], snap: () => ({ tunnel: 1 }) });
check(!r.asked.length, '隧道裡不提示');
r = play({ trains: [one], snap: (t) => ({ safety: { park: { brakeIn: 8 - t }, guideKmh: 110 } }) });
check(!r.asked.length, '快到站該煞車時不提示');
r = play({ trains: [one], snap: (t) => ({ safety: { park: { brakeIn: 10 - t }, guideKmh: 110 } }) });
check(r.asked.length === 1 && r.asked[0][2] < 4.1, '提示到一半該煞車了就收回', JSON.stringify(r.asked));
r = play({ trains: [one], snap: () => ({ backing: true, v: -5 }) });
check(!r.asked.length, '倒退時不提示');
r = play({ trains: [one], snap: () => ({ taking: 2 }) });
check(!r.asked.length, '半路接手、還沒接過去之前不提示');
r = play({ trains: [{ id: '412', gap: 150 }], press: at(1, 1.3) });
check(!r.asked.length && r.greets.length === 1, '接手時車已經很近：不提示，按到算');
r = play({ trains: [{ ...one, dark: [1, 4] }] });
check(r.asked.length === 1 && r.asked[0][2] < 2.7, '被山或房子擋住就收回，再出來時來不及就不提示', JSON.stringify(r.asked));
r = play({ trains: [one, { id: '414', gap: 900 }], press: (t, list, asked) => asked.some(([, a]) => t >= a + 1 && t < a + 1.3) });
check(r.greets.length === 2 && r.replies.length === 2 && r.asked.length === 2, '兩班連著來：各打一次、各回一聲', JSON.stringify([r.asked, r.greets]));
r = play({ trains: [one, { id: '414', gap: 460 }], press: at(2, 2.4) });
check(r.greets.length === 2 && r.asked.length === 1, '兩班同時看得到：一聲都算，只請他按一次', JSON.stringify(r.asked));
r = play({ trains: [one], dt: 3 / 20, press: at(2, 2.4) });
check(r.greets.length === 1 && r.asked.length === 1, '快轉三倍時照算');
r = play({ trains: [one], sec: 8, press: at(3, 3.3), snap: (() => { let n = 0; return (t) => (t >= 2 && n++ < 60 ? { dt: 0 } : {}); })() });
check(r.asked.length === 1 && r.greets.length === 1, '暫停三秒：提示還在，回來按照算', JSON.stringify(r.asked));
const person = (near) => (t) => { const dist = near - 30 * t; return dist < -200 ? [] : [{ id: 'p', kind: 'crossing', name: '平交道', dist, state: dist < 40 ? 'missed' : t > 2.3 ? 'done' : dist <= 220 ? 'now' : 'ahead' }]; };
r = play({ trains: [one], folk: person(210), press: at(2, 2.4) });
check(r.asked.length === 1 && r.asked[0][0] === '平交道' && r.greets.length === 1, '跟路邊的人同時：只請他按一次，一聲兩邊都算', JSON.stringify(r.asked));
r = play({ trains: [one], folk: (t) => [{ id: 'p', kind: 'crossing', name: '平交道', dist: 310 - 30 * t, state: 310 - 30 * t <= 220 ? 'now' : 'ahead' }] });
check(r.asked[0][0] === '平交道', '路邊的人馬上就到：等他一起，不先提示列車', JSON.stringify(r.asked));
r = play({ trains: [one], guided: false, press: at(2, 2.4) });
check(!r.asked.length && r.greets.length === 1, '標準與實車：不提示，按到照算');
r = play({ trains: [{ id: 'R下0600#週0', gap: 300, v: 0.5 + 15, sys: 'metro' }] });
check(r.asked[0]?.[0] === '對向列車', '捷運的內部編號不唸出來', JSON.stringify(r.asked));
console.log(bad ? `有 ${bad} 個不對` : '都對');
process.exit(bad ? 1 : 0);
