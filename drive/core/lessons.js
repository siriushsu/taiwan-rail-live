// 五課教學。每一步看快照判定做到沒有，做到才往下；距離與速度門檻都是遊戲設定。
const cfg = (dirId, fromStop, toStop, vehicleId) => ({
  mode: 'lesson', dirId, fromStop, toStop, vehicleId, service: null, date: null, startSec: 36000,
  weather: { cloud: 0, rain: 0, fog: 0 }, assist: 'standard', simple: false,
});

const kmh = (s) => Math.abs(s.v || 0) * 3.6;
const still = (s) => Math.abs(s.v || 0) < 0.1;
const power = (s) => s.input?.power > 0 || s.notch?.power > 0;
const brake = (s) => s.input?.brake > 0 || s.notch?.brake > 0 || !!s.input?.emergency;
const fwd = (r) => r === undefined || r === null || [1, 'F', 'fwd', 'forward'].includes(r);
const answered = (s) => (s.guard === 'ready' && !s.act) || kmh(s) > 1;   // 回應過出發號訊，或已經開走
const held = (m, key, ok, dt, sec) => { m[key] = ok ? (m[key] || 0) + (dt || 0) : 0; return m[key] >= sec; };

// step：{ key, done(snap, mem), hint?(snap, mem) → 字串鍵, view?(snap, mem) → {dist?, lamp?, kmh?} }
export const LESSONS = [
  {
    id: 'start-stop',
    config: cfg('mrt-BL-a', '頂埔', '永寧', 'c321'),
    steps: [
      { key: 'close', done: (s) => s.doors === 'closed' },
      { key: 'power', done: (s) => power(s) && s.v > 1 },
      { key: 'speed', done: (s) => kmh(s) >= 30 },
      { key: 'coast', done: (s, m) => held(m, 'a', !power(s) && !brake(s) && s.v > 2, s.dt, 2),
        hint: (s) => (still(s) ? 'lesson.hint.again' : null) },
      { key: 'brake', done: (s) => brake(s) && kmh(s) <= 15 },
      { key: 'stop', done: (s) => still(s) && !power(s) },
    ],
  },
  {
    id: 'limit-signal',
    config: cfg('tra-mountain-a', '竹南', '造橋', 'emu800'),
    steps: [
      { key: 'run', done: (s) => kmh(s) >= 55 },
      // 練習速限牌：300 公尺後限 40，通過後維持 150 公尺
      { key: 'board',
        done(s, m) {
          m.at ??= s.s + 300;
          if (s.s < m.at) return false;
          if (kmh(s) > 41) { m.at = s.s + 300; m.missed = true; return false; }
          return s.s >= m.at + 150;
        },
        hint: (s, m) => (m.missed ? 'lesson.hint.tooFast' : null),
        view: (s, m) => ({ kmh: 40, dist: Math.max(0, (m.at ?? s.s + 300) - s.s) }) },
      // 練習號誌：停在紅燈前 80 公尺內，衝過就往前重設
      { key: 'red',
        done(s, m) {
          m.at ??= s.s + 400;
          if (s.s > m.at) { m.at = s.s + 400; m.missed = true; return false; }
          return still(s) && s.s >= m.at - 80;
        },
        hint: (s, m) => (m.missed ? 'lesson.hint.passed' : still(s) && s.s < m.at - 80 ? 'lesson.hint.closer' : null),
        view: (s, m) => ({ lamp: 'red', dist: Math.max(0, (m.at ?? s.s + 400) - s.s) }) },
      { key: 'wait', done: (s, m) => held(m, 'a', still(s), s.dt, 5),
        view: (s, m) => ({ lamp: (m.a || 0) >= 3 ? 'green' : 'red' }) },
      { key: 'go', done: (s) => kmh(s) >= 20, view: () => ({ lamp: 'green' }) },
    ],
  },
  {
    id: 'stop-doors',
    config: cfg('tra-shalun-a', '中洲', '長榮大學', 'emu800'),
    steps: [
      { key: 'leave', done: (s) => kmh(s) >= 40 },
      { key: 'approach', done: (s) => s.toStop <= 200 && kmh(s) <= 45,
        hint: (s) => (s.toStop < 120 && kmh(s) > 45 ? 'lesson.hint.tooFast' : null),
        view: (s) => ({ dist: s.toStop }) },
      { key: 'mark', done: (s) => still(s) && Math.abs(s.toStop) <= 2,
        hint: (s) => (!still(s) ? null : s.toStop > 2 ? 'lesson.hint.creep' : s.toStop < -2 ? 'lesson.hint.back' : null),
        view: (s) => ({ dist: s.toStop }) },
      { key: 'open', done: (s) => s.doors === 'open' },
      { key: 'close', done: (s) => s.doors === 'closed' },
      { key: 'answer', done: answered },
      { key: 'depart', done: (s) => kmh(s) >= 10 },
    ],
  },
  {
    id: 'protection',
    config: cfg('tra-yilan-a', '蘇澳', '蘇澳新', 'emu500'),
    steps: [
      { key: 'trip', done: (s) => !!(s.safety?.warn || s.safety?.penalty || s.input?.emergency),
        view: (s) => (s.safety?.allowKmh ? { kmh: Math.round(s.safety.allowKmh) } : null) },
      { key: 'recover', done: (s) => still(s) && !power(s) && !s.input?.emergency && !s.safety?.penalty,
        hint: (s) => (still(s) ? s.input?.emergency ? 'lesson.hint.ebOff' : 'lesson.hint.reset' : null) },
      { key: 'resume', done: (s, m) => held(m, 'a', kmh(s) >= 20 && !s.safety?.warn && !s.safety?.penalty, s.dt, 5) },
    ],
  },
  {
    id: 'steam',
    config: cfg('tra-taitung-a', '臺東', '山里', 'ct273'),
    steps: [
      { key: 'reverser', done: (s) => still(s) && fwd(s.input?.reverser) },
      { key: 'whistle', done: answered },
      { key: 'gentle', done: (s, m) => kmh(s) >= 15 && !(m.slipAt !== undefined && s.t - m.slipAt < 3),
        event: (type, s, m) => { if (type === 'slip') m.slipAt = s?.t ?? 0; },
        hint: (s, m) => (m.slipAt !== undefined && s.t - m.slipAt < 6 ? 'lesson.hint.slip' : null) },
      { key: 'run', done: (s) => kmh(s) >= 30 },
      { key: 'early', done: (s) => brake(s) && kmh(s) <= 20 },
      { key: 'halt', done: (s) => still(s) },
    ],
  },
];

export const lessonById = (id) => LESSONS.find((l) => l.id === id) ?? null;

export function createLesson(lesson) {
  let index = 0, mem = {}, last = null;
  const total = lesson.steps.length;
  const state = () => {
    const step = lesson.steps[index];
    return {
      id: lesson.id, index, total, done: index >= total, key: step?.key ?? null,
      hint: (step && last && step.hint?.(last, mem)) || null,
      view: (step && last && step.view?.(last, mem)) || null,
    };
  };
  return {
    state,
    // 回傳這一格有沒有過一步；一格最多過一步，玩家看得到每一步
    feed(snap) {
      if (index >= total || !snap?.leg || snap.phase === 'loading') return false;
      last = snap;
      if (!lesson.steps[index].done(snap, mem)) return false;
      index++; mem = {};
      return true;
    },
    event(type) { lesson.steps[index]?.event?.(type, last, mem); },
  };
}
