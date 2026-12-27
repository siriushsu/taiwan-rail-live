// 開列車的挑戰：拿真的某一天的逐站誤點，讓自動駕駛一班一班開完，不開瀏覽器。
// 用法：node scripts/check_drive_duty.mjs <delay-replay 存成的 json> [路線方向…] [--list 只列班次] [--log] [--fast]
//       存檔：curl 'https://railisland.tw/api/delay-replay?date=2026-12-25' > replay-2026-12-25.json
// 有一班開不完、闖紅燈，列出來的狀況跟真的遇到的對不上，或等太久，離開碼就是 1。
// 對不對得上只在不加 --fast 時判斷：快轉時手不動，車會越走越慢，晚到或一路慢慢跟車，就不會在紅燈前停下。
import fs from 'node:fs';
import { ride } from './check_drive_trips.mjs';

const args = process.argv.slice(2), has = (x) => args.includes(x), [file, ...only] = args.filter((x) => !x.startsWith('--'));
const replay = JSON.parse(fs.readFileSync(file)), read = globalThis.fetch;
globalThis.fetch = async (url) => {
  const date = /delay-replay\?date=(.*)$/.exec(url)?.[1];
  return !date ? read(url) : { ok: date === replay.day, status: date === replay.day ? 200 : 404, json: async () => replay };
};
const { createLog, listDuties, loadDay } = await import('../drive/core/duty.js'), { byId } = await import('../drive/data/vehicles.js');
const ids = only.length ? only : fs.readdirSync(new URL('../drive/data/track/', import.meta.url)).filter((f) => f.startsWith('tra-')).map((f) => f.slice(0, -5));
const clock = (t) => [t / 3600 % 24, t / 60 % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
const NAMES = { train: '前車', meet: '會車', overtake: '待避', hold: '那天自己多停' };
await loadDay(replay.day);

let bad = 0, runs = 0, met = 0;
const off = [];                                           // 紅燈剛擋下來時說還要幾秒，跟真的等了幾秒差多少
const kinds = {};
for (const dirId of ids) {
  const began = performance.now(), { list, all } = await listDuties({ dirId, date: replay.day });
  console.log(`${dirId}：${all} 班有紀錄，挑出 ${list.length} 班（${Math.round(performance.now() - began)} ms）`);
  for (const d of list) {
    const legs = d.service.legs.slice(d.service.legs.findIndex((l) => l.dirId === dirId && l.legIndex === d.from)), last = legs[d.span - 1];
    const say = d.waits.map((w) => `${legs[w.leg].from}${w.near ? '' : '外'}${NAMES[w.why]}${w.who ?? ''} ${w.sec}s`).join('、');
    console.log(`  ${clock(d.begin)} ${d.service.no} ${d.service.type[0]} ${d.service.vehicleId} ${legs[0].from}→${last.to} ${d.span} 段 ${Math.round(d.sec / 60)} 分 起點晚 ${Math.round(d.late / 60)} 難度 ${d.score.toFixed(1)}｜${say}`);
    if (has('--list')) continue;
    const log = createLog(), said = [];
    let held = 0;
    const made = { mode: 'service', dirId, fromStop: d.from, toStop: d.to, span: d.span, service: d.service, vehicleId: d.service.vehicleId, date: replay.day, assist: byId(d.service.vehicleId).loco ? 'standard' : 'real', duty: { date: replay.day } };
    const out = await ride(dirId, byId(d.service.vehicleId), { made, assist: made.assist, watch(snap, input, { lines }) {
      const { red } = snap;
      if (snap.safety.warn === 'vigilance' || snap.safety.lamps.ack) for (const l of lines) l.safety.ack();   // 實車的警醒裝置，自動駕駛不會自己按
      log.update(snap);
      const n = log.list.length - 1, now = log.list[n];
      if (red && now?.sec > 5) said[n] ??= { left: red.left, sec: now.sec };   // 剛停妥就說，中間還有表定的停車時間，不算等
      if (red?.why === 'hold' && !(red.left > 0)) held++;
    } });
    const waits = log.list.map((x, i) => ({ ...x, off: said[i] && said[i].left - (x.sec - said[i].sec) })).filter((x) => x.sec >= 10), wrong = out.bad.filter((x) => !/^停偏|rollback/.test(x));   // 機車拉的停到一公尺內、坡上先補軔，是自動駕駛的手不夠好
    for (const w of waits) kinds[w.why] = (kinds[w.why] ?? 0) + 1;
    for (const w of waits) if (w.off !== undefined) off.push(w.off);
    if (!has('--fast') && d.waits.reduce((sum, w) => sum + w.sec, 0) > 120 && !waits.length) wrong.push('說會遇到，結果一路順');   // 只等一下的，開慢一點就錯過
    if (waits.some((w) => w.sec > 1500)) wrong.push('等太久');
    if (held) wrong.push('多停的那段沒有預告時間');
    runs++; met += waits.length; bad += wrong.length > 0;
    console.log(`     開完：${out.mark.total} 分，準點 ${out.mark.items.time}，最後晚 ${Math.round(out.late / 60 * 10) / 10} 分（那天 ${Math.round(last.seen / 60)}），花 ${Math.round(out.real)} 分｜${waits.map((w) => `${w.at}${w.short ? '外' : ''}${NAMES[w.why]}${w.who ?? ''} ${Math.round(w.sec)}s`).join('、')}${wrong.length ? `　✗ ${wrong.join('；')}` : ''}`);
  }
}
off.sort((a, b) => a - b);
if (runs) console.log(`\n${runs} 班開完，遇到 ${met} 次：${JSON.stringify(kinds)}，${bad} 班有問題。預告還要等多久，一半差在 ${Math.round(off[off.length >> 2])} 到 ${Math.round(off[off.length * 3 >> 2])} 秒內，九成在 ${Math.round(off[Math.floor(off.length * 0.05)])} 到 ${Math.round(off[Math.floor(off.length * 0.95)])} 秒內`);
process.exit(bad ? 1 : 0);
