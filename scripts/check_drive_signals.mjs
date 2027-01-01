// 開列車：台鐵的黃燈、紅燈與感應子照規章和 ATP 的紀錄走。不開瀏覽器，只跑保安裝置。
// 用法：node scripts/check_drive_signals.mjs
// 依據在 drive/core/safety.js 的 CAUTION、BALISE、RELEASE。
const { createSafety } = await import('../drive/core/safety.js'), { byId } = await import('../drive/data/vehicles.js');
const vehicle = byId('emu800'), LONG = 20000;
const track = { id: 'tra-test-a', limits: [{ m: 0, kmh: 120 }], stations: [{ m: 0, name: '甲' }, { m: LONG, name: '乙' }], legs: [{}], limit: () => 120, grade: () => 0 };
const lamp = (m, aspect, kind) => ({ m, aspect, kmh: { green: null, yellow: 60, double: 60, red: 0 }[aspect], kind, name: '乙', wayside: true, why: aspect === 'red' ? 'train' : null });

/** lamps(t, m)：那一刻前方的號誌；speed(m)：想開多快，煞車與加速都用 0.8。回傳每格的 [m, kmh, 保安] */
function run(assist, from, to, lamps, speed, start = speed(from)) {
  const events = [], safety = createSafety({ vehicle, track, assist, vigilance: false, emit: (type, data) => events.push([type, data]) }), log = [];
  let m = from, v = start / 3.6, t = 0;
  while (m < to && t < 600) {
    const s = safety.update(0.1, { m, v, t, a: 0, phase: 'running', leg: { stops: false }, toStop: LONG, doors: 'closed', signals: lamps(t, m).filter((p) => p.m > m), input: { power: 0.5, brake: 0, reverser: 1 }, forces: {}, limit: {} });
    log.push([m, v * 3.6, s]);
    const goal = speed(m, s, t) / 3.6;
    v = goal > v ? Math.min(goal, v + 0.08) : Math.max(goal, v - 0.08);
    m += v * 0.1; t += 0.1;
  }
  return { log, events, at: (x) => log.find(([y]) => y >= x)?.[2], penalties: events.filter(([k]) => k === 'penalty').length, over: events.filter(([k]) => k === 'overspeed').length };
}
let failed = 0;
const must = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'ok' : '紅'}  ${text}`); };

for (const assist of ['standard', 'real']) {
  const lamps = () => [lamp(3000, 'yellow', 'block'), lamp(5500, 'red', 'block')], calm = (m) => (m < 3000 ? 58 : m < 5200 ? 45 : 14);
  let r = run(assist, 1000, 5448, lamps, calm);
  must(r.over === 0 && r.at(2990).guideKmh <= 61, `${assist}：黃燈前的建議速度降到 60（${r.at(2990).guideKmh.toFixed(0)}），照著開不扣分`);
  must(Math.abs(r.at(2990).allowKmh - 80) < 3 && r.at(3100).allowKmh === 80, `${assist}：黃燈前後 ATP 壓到 80，不是 60（${r.at(2990).allowKmh.toFixed(0)}、${r.at(3100).allowKmh}）`);
  must(r.at(4480).allowKmh === 80 && r.at(4520).allowKmh > 80, `${assist}：離下一架 1000 公尺的感應子過了才解除（${r.at(4480).allowKmh}→${r.at(4520).allowKmh.toFixed(0)}）`);
  must(r.at(5446).allowKmh === 15 && !r.penalties, `${assist}：紅燈前壓到 15（${r.at(5446).allowKmh}），沒有被煞停`);
  r = run(assist, 1000, 3500, lamps, () => 72);
  must(r.over === 1 && r.penalties === 0, `${assist}：用 72 通過黃燈，扣一次分，ATP 不煞車（扣 ${r.over}、煞 ${r.penalties}）`);
  r = run(assist, 1000, 3500, lamps, () => 95);
  must(r.penalties > 0, `${assist}：用 95 衝黃燈，ATP 煞車`);
}
{ // 進側線的雙黃：60 是道岔的限速，ATP 照壓
  const r = run('real', 1000, 4000, () => [lamp(3000, 'double', 'home')], () => 58);
  must(r.at(2990).allowKmh < 63 && r.at(3500).allowKmh === 60, `real：雙黃前後都是 60（${r.at(2990).allowKmh.toFixed(0)}、${r.at(3500).allowKmh}）`);
}
{ // 開到紅燈前 400 公尺，燈變綠：站內要到 150 公尺的感應子才放開
  const lamps = (t, m) => [lamp(3000, (lamps.on ||= m > 2600) ? 'green' : 'red', 'home')], r = run('real', 1500, 3300, lamps, (m, s) => Math.min(40, (s?.guideKmh ?? 40)));
  must(r.at(2650).stale && r.at(2650).allowKmh < 120, `real：燈變綠了，還沒過感應子，照紅燈壓（${r.at(2650).allowKmh.toFixed(0)}）`);
  must(!r.at(2705).stale && r.at(2705).allowKmh === 120, `real：過了 300 公尺的感應子就放開（${r.at(2705).allowKmh}）`);
  lamps.on = false;
  const s = run('standard', 1500, 3300, lamps, (m, x) => Math.min(40, x?.guideKmh ?? 40));
  must(!s.at(2650).stale && s.at(2650).allowKmh === 120, `standard：燈變綠就放開（${s.at(2650).allowKmh}）`);
}
{ // 停在出發號誌前 100 公尺，燈變綠才開車：到 30 公尺的感應子之前最多 15
  const lamps = (t) => [lamp(3000, t > 5 ? 'green' : 'red', 'start')], r = run('real', 2900, 3200, lamps, (m, s, t) => (t < 6 ? 0 : s.stale ? 14 : 60), 0);
  must(r.at(2950).stale && r.at(2950).allowKmh === 15 && r.at(2950).guideKmh <= 12, `real：出站到感應子之前最多 15（${r.at(2950).allowKmh}）`);
  must(!r.at(2972).stale && r.at(2972).allowKmh === 120 && r.penalties === 0, `real：過了感應子放開到當下的速限（${r.at(2972).allowKmh}），中途沒有被煞車（${r.penalties}）`);
  const g = run('real', 2900, 3200, () => [lamp(3000, 'green', 'start')], () => 60, 0);
  must(!g.log.some(([, , s]) => s.stale), 'real：一直是綠燈的站，出站不用慢慢爬');
}
console.log(failed ? `\n${failed} 項不對` : '\n全部對');
process.exit(failed ? 1 : 0);
