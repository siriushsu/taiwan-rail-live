// 開列車停哪些站：自強號這類不是每站都停的車，自己選路線時照平常的停法；安排好的題目（任務、今日任務、本週挑戰、推薦路線）起訖與中途停站也要對。
// 用法：node scripts/check_drive_halts.mjs            有一項不對離開碼就是 1
//       node scripts/check_drive_halts.mjs --drift    另外跟現在的官方班表比，差很多的站列出來（重產：node scripts/build_drive_services.mjs）
import fs from 'node:fs';
import { tally } from './drive_halts.mjs';
import { VEHICLES, byId, lineStatus, withConsist } from '../drive/data/vehicles.js';
import { callsAt, loadHalts, patternOf, usualHalts } from '../drive/core/halts.js';
import { buildRun } from '../drive/core/services.js';
import { loadLines } from '../drive/core/lines.js';
import { loadTrack } from '../drive/core/track.js';
import { MISSIONS } from '../drive/core/missions.js';
import { routesFor } from '../drive/core/recommend.js';
import { onward } from '../drive/core/onward.js';
import { later, weeklies } from '../drive/core/weekly.js';
import WEEKS from '../drive/data/weekly.js';

const bad = [], must = (ok, text) => { if (!ok) bad.push(text); };
const same = (a, b, text) => must(JSON.stringify(a) === JSON.stringify(b), `${text}：是 ${JSON.stringify(a)}，應該是 ${JSON.stringify(b)}`);
const halts = await loadHalts(), lines = await loadLines(), dirs = new Map(lines.flatMap((l) => l.dirs.map((d) => [d.id, d])));
const usual = (car, dirId) => usualHalts(halts, car, dirId, dirs.get(dirId).stations);
const at = (dirId, name) => dirs.get(dirId).stations.findIndex((s) => s.name === name);
const trip = (car, dirId, a, b, more) => buildRun({ mode: 'free', date: '2027-01-12', startSec: 36000, dirId, vehicleId: car, fromStop: at(dirId, a), toStop: at(dirId, b), ...more });
const calls = (run) => run.legs.filter((l) => l.stops).map((l) => l.to);

// 一、選了路線就開：每種車停在該停的站
const NORTH = 'tra-west-north-a', SOUTH = 'tra-west-south-a';
same(calls(await trip('emu3000', NORTH, '臺北', '新竹')), ['板橋', '樹林', '桃園', '中壢', '新竹'], '自強 3000 臺北到新竹');
same(calls(await trip('emu800', NORTH, '桃園', '新竹')).length, 13, '區間車桃園到新竹停幾站');
same(calls(await trip('emu300', SOUTH, '彰化', '高雄')), calls(await trip('e1000', SOUTH, '彰化', '高雄')), '退役自強號照推拉式自強號');
same(calls(await trip('e500', 'tra-mountain-a', '苗栗', '豐原', { consistId: 'bh35-14' })), ['豐原'], '貨車中途不停');
same(calls(await trip('700t', 'thsr-main-a', '台中', '左營')), ['嘉義', '台南', '左營'], '高鐵台中到左營');
same(calls(await trip('emu3000', NORTH, '臺北', '桃園', { stops: 'all' })).length, 9, '選了每站都停，臺北到桃園停幾站');
same(calls(await trip('emu800', NORTH, '臺北', '桃園', { stops: 'none' })), ['桃園'], '選了中途不停');
same(calls(await trip('emu3000', NORTH, '臺北', '桃園', { stops: ['萬華', '鶯歌'] })), ['萬華', '鶯歌', '桃園'], '自己選的站');
for (const v of VEHICLES) for (const { dirs: [dir] } of lines) {
  if (v.free || lineStatus(v, dir.id) !== 'real' || dir.id.startsWith('afr-main-2')) continue;   // 分道之間只有換向
  const names = usual(v, dir.id);
  must(!names || names.length, `${v.id} 在 ${dir.id} 沒有一站會停`);
  if (/^(emu[4-9]00|dr1000)$/.test(v.id)) must(!names, `${v.id} 是區間車，應該每站都停`);
}

// 二、往下開：停在這款車會停的站；自己選的站只管那一段
for (const [stops, end] of [[undefined, '新竹'], [['萬華'], '中壢'], ['none', '新竹'], ['all', '北新竹']]) {
  const config = { mode: 'free', dirId: NORTH, fromStop: at(NORTH, '臺北'), toStop: at(NORTH, '桃園'), vehicleId: 'emu3000', date: '2027-01-12', startSec: 36000, ...(stops && { stops }) }, run = await buildRun(config);
  const next = onward(config, run, [{ dirId: NORTH, track: await loadTrack(NORTH) }], run.legs.length - 1), to = dirs.get(NORTH).stations[next.toStop].name;
  must(stops === 'all' || usual(byId('emu3000'), NORTH).includes(to), `往下開（${stops ?? '平常的停法'}）停在 ${to}`);
  must(!Array.isArray(next.stops), '往下開還帶著自己選的站');
  if (stops === undefined || Array.isArray(stops)) same(callsAt(dirs.get(NORTH).stations, usual(byId('emu3000'), NORTH), next.fromStop, next.toStop).length, Math.min(calls(run).length, 2), `往下開停幾站（${stops ?? '平常的停法'}）`);
}

// 三、安排好的題目。平常不停、但真的有這一班的寫在 REAL
const REAL = { 'beihui-rain': '普悠瑪 224 次停蘇澳新、南澳', 'xinma-curve': '普悠瑪 224、235 次停蘇澳新' };
function fits(label, { dirId, vehicleId, consistId, fromStop, toStop, stops }) {
  const v = withConsist(byId(vehicleId), consistId), st = dirs.get(dirId).stations, names = usual(v, dirId), index = (x) => (typeof x === 'number' ? x : at(dirId, x)), [a, b] = [index(fromStop), index(toStop)];
  must(a >= 0 && b > a, `${label} 找不到起訖站`);
  if (!names || !['tra', 'thsr'].includes(v.system) || patternOf(v) === 'none') return;   // 林鐵本線真的有每站都停的班次
  for (const i of [a, b]) must(names.includes(st[i].name), `${label}：${v.id} 平常不停 ${st[i].name}`);
  if (stops !== undefined) for (let i = a + 1; i < b; i++) must((stops === 'all' || stops.includes(st[i].name)) === names.includes(st[i].name), `${label}：${v.id} 中途的 ${st[i].name} 停站不對`);
}
for (const m of MISSIONS) if (!REAL[m.id]) fits(`任務 ${m.id}`, m.config);
for (let i = 0; i < WEEKS.length; i++) for (const m of weeklies(later('2027-01-04', i))) if (m.config.vehicleId !== '700t') fits(`本週挑戰 ${m.board}`, m.config);   // 高鐵真的有站站停的班次
for (const [date, q] of Object.entries(JSON.parse(fs.readFileSync(new URL('../drive/data/daily.json', import.meta.url))).days)) fits(`今日任務 ${date}`, { dirId: q.dir, vehicleId: q.car, fromStop: q.from[0], toStop: q.to[0], stops: q.via ?? 'all' });
const picks = (v, dir) => usualHalts(halts, v, dir.id, dir.stations);
for (const level of ['easy', 'own', 'standard', 'real']) for (const r of routesFor(lines, () => true, level)) fits(`推薦 ${r.reason}`, { dirId: r.dir.id, vehicleId: r.vehicle.id, consistId: r.consistId, fromStop: r.fromStop, toStop: r.toStop });
const again = (from, to) => routesFor(lines, () => true, 'own', { vehicleId: 'emu3000', dirId: NORTH, from, to, assist: 'easy', retry: false }, picks)[0];
same([again('桃園', '中壢')].map((r) => [r.vehicle.id, r.reason, r.toStop - r.fromStop])[0], ['emu3000', 'own', at(NORTH, '中壢') - at(NORTH, '桃園')], '再開一次剛才那一段，中間通過的站照樣通過');
must(again('五堵', '汐止').vehicle.id !== 'emu3000', '以前停過小站的紀錄不拿來推薦自強號');

if (process.argv.includes('--drift')) {
  const far = [];
  for (const [line, cars] of Object.entries(await tally())) for (const [car, row] of Object.entries(cars)) for (const [name, [stop, all]] of Object.entries(row)) {
    const was = halts[line]?.[car] ? halts[line][car][0].includes(name) : true;
    if (was ? stop < 0.3 * all : stop > 0.7 * all) far.push(`${line} ${car} ${name}：檔裡${was ? '會停' : '通過'}，現在 ${all} 班停 ${stop} 班`);
  }
  console.log(far.length ? `官方班表跟 halts.json 差很多的 ${far.length} 站：\n${far.join('\n')}` : 'halts.json 跟現在的官方班表相符');
}
console.log(bad.length ? bad.map((x) => `✗ ${x}`).join('\n') : '停站檢查通過：各車種的停法、往下開、任務、今日任務、本週挑戰、推薦路線');
process.exitCode = bad.length ? 1 : 0;
