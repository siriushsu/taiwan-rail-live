// 開列車的官方公告（drive/core/notices.js）：讀不讀得懂、對不對得到路段、套上單線與限速之後開不開得完。
// 句型照近一個月真的發過的公告，時刻與地點是樣本。用法：node scripts/check_drive_notices.mjs
import { ride } from './check_drive_trips.mjs';

const L = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ read, span, locate, enforce, readNotices }, { byId, vehiclesForLine }, { listServices, buildRun, today }, { openLines }, { loadTrack }] = await Promise.all(['core/notices.js', 'data/vehicles.js', 'core/services.js', 'core/journey.js', 'core/track.js'].map(L));
let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? '✓' : '✗'} ${name}${pass ? '' : `：${more}`}`); };
const tra = (desc, title = '路線障礙', lines = ['西部幹線']) => ({ status: 2, title, desc, lines });

const SINGLE = tra('苗栗 <--> 銅鑼 : 受苗栗=銅鑼間外物入侵影響,臺鐵公司自19:40起,苗栗=銅鑼間以西正線單線雙向行車,上、下行列車均有延誤\n');
const kinds = (a) => read(a).map((x) => x.kind).join();
ok('全線正常不算公告', !read({ status: 1, title: '全線營運正常', lines: [] }).length);
ok('單線雙向行車', kinds(SINGLE) === 'single' && read(SINGLE)[0].a === '苗栗' && read(SINGLE)[0].b === '銅鑼', JSON.stringify(read(SINGLE)));
ok('已恢復雙線：只留原文', kinds(tra('富岡 <--> 楊梅 : 自15:08起,富岡=楊梅間已恢復雙線正常行車')) === 'other');
ok('預計幾點恢復雙線：現在還是單線', kinds(tra('苗栗 <--> 銅鑼 : 以西正線單線雙向行車,預計23時恢復雙線')) === 'single');
ok('不通：只留原文，不改速限', kinds(tra('十分 <--> 菁桐 : 4715次運轉中斷事故,菁桐=十分間路線不通', '平溪線(菁桐=十分間)運轉中斷事故', ['平溪線'])) === 'other');
ok('寫明限速幾公里：照數字', kinds(tra('瑞穗 <--> 玉里 : 地震後巡軌,限速60公里行駛')) === 'slow' && read(tra('瑞穗 <--> 玉里 : 地震後巡軌,限速60公里行駛'))[0].kmh === 60);
ok('只說慢行沒寫數字：不猜', kinds(tra('瑞穗 <--> 玉里 : 地震後巡軌,列車慢行,約延誤30分')) === 'other');
ok('限速只在某個里程：不套到整個站間', kinds(tra('龜山 <--> 大里 : K44+700~800處鋼軌異常,限速40公里')) === 'other');
ok('一則寫兩個區間：分成兩件', kinds(tra('苗栗 <--> 銅鑼 : 單線雙向行車\n三義 <--> 后里 : 列車延誤')) === 'single,other');
ok('颱風時軌島自己彙整的不當成官方公告', !read({ ...SINGLE, status: 0, bulletin: true, sysLabel: '軌島' }).length);
ok('演練不算', !read({ status: 0, title: '測試115/12/05夜間異常事故模擬練測試-單線運轉測試', desc: '' }).length);

const names = async (id) => (await loadTrack(id)).stations.map((s) => s.name), on = async (a, id) => span(read(a)[0], id, await names(id));
const both = tra('竹南 <--> 彰化 : 單線雙向行車'), sea = tra('竹南 <--> 彰化 : 海線單線雙向行車');
ok('竹南到彰化沒寫山線海線：兩條都不套', !(await on(both, 'tra-mountain-a')) && !(await on(both, 'tra-coast-a')));
ok('寫明海線：只有海線', !(await on(sea, 'tra-mountain-a')) && !!(await on(sea, 'tra-coast-a')));
ok('不在這條線上', !(await on(SINGLE, 'tra-yilan-a')));

// 套上去開：公告區間附近的班次兩個方向都開，照指示開、不冒進、不卡住
for (const id of ['tra-mountain-a', 'tra-mountain-b']) {
  const news = read(SINGLE), all = await listServices({ dirId: id, date: '2026-12-24' }), [a] = await on(SINGLE, id);
  const pool = all.filter((s) => s.dep > 6 * 3600 && s.dep < 22 * 3600 && s.legs.some((l) => l.dirId === id && l.legIndex === a)), picked = pool.filter((_, i) => i % Math.ceil(pool.length / 8) === 0);
  let meets = 0, wait = 0, most = 0; const wrong = [];
  for (const s of picked) {
    const at = s.legs.findIndex((l) => l.dirId === id && l.legIndex === a), stop = s.legs.findLastIndex((l, i) => i < at && l.stops), next = s.legs.findIndex((l, i) => i > at && l.stops);
    const legs = s.legs.slice(Math.max(0, stop - 1), next < 0 ? undefined : next + 1).filter((l) => l.dirId === id), where = { from: legs[0].legIndex, to: legs.at(-1).legIndex + 1, service: s };
    let red = 0;
    const r = await ride(id, byId(s.vehicleId) ?? vehiclesForLine(id)[0], { ...where, assist: 'easy', news, watch: (snap) => { if (snap.signals?.some((x) => x.why === 'meet' && x.m - snap.m < 1500) && Math.abs(snap.v) < 0.1) red += 0.05 * (snap.scale || 1); } });
    if (red > 5) { meets++; wait += red; most = Math.max(most, red); }
    if (r.bad.length) wrong.push(`${s.no}：${r.bad.join('、')}`);
  }
  ok(`${id} 單線雙向開 ${picked.length} 班：${meets} 班等了對向車，最久 ${Math.round(most / 60)} 分`, !wrong.length, wrong.join('；'));
}

// 官方寫限速 60：速限真的變 60，慢掉的時間不算玩家的
{
  const id = 'tra-taitung-a', news = read(tra('瑞穗 <--> 玉里 : 地震後巡軌,限速60公里行駛', '地震', ['東部幹線'])), list = await listServices({ dirId: id, date: '2026-12-24' }), [a, b] = span(news[0], id, await names(id));
  const s = list.find((x) => x.dep > 8 * 3600 && x.legs.some((l) => l.dirId === id && l.legIndex === a)), vehicle = byId(s.vehicleId), run = await buildRun({ mode: 'service', dirId: id, fromStop: a, toStop: b, service: s, vehicleId: s.vehicleId, date: '2026-12-24', startSec: s.dep, assist: 'easy', pace: 1 });
  const lines = await openLines(run, vehicle, { news }), found = locate(news, { run, lines }), set = enforce(found, { run, lines, vehicle }), mid = (found[0].from + found[0].to) / 2;
  ok('限速 60：整段都是 60', lines[0].track.limit(mid) === 60 && set.slow.length === b - a, `${lines[0].track.limit(mid)} ${set.slow.length}`);
  let top = 0;
  const r = await ride(id, vehicle, { from: a, to: b, service: s, assist: 'easy', news, watch: (snap) => { top = Math.max(top, snap.v * 3.6); } });
  ok(`限速 60：照指示開，最快 ${Math.round(top)}`, top < 63 && !r.bad.length, r.bad.join('、'));
}

// 只有「現在」這班車才看；抓不到就當沒有
{
  const real = globalThis.fetch, now = new Date(), sec = (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + 8 * 3600) % 86400;
  const run = (date, dep) => ({ date, dep, arr: dep + 1200, legs: [{ dirId: 'tra-mountain-a' }] }), config = { service: { no: '9999' } }, asked = [];
  const answer = { 'tra-alert': { alerts: [SINGLE] }, 'tra-daily-trains': { date: today(), trains: Array.from({ length: 900 }, (_, i) => String(i + 1)) } };
  globalThis.fetch = async (url) => { const name = String(url).split('/api/')[1]; if (!name) return real(url); asked.push(name); return { ok: true, json: async () => answer[name] }; };
  const at = async (r, c = config) => { asked.length = 0; const x = await readNotices({ config: c, run: r }); return { ...x, n: x.list.length, asked: asked.length }; };
  const live = await at(run(today(), sec)); ok('現在這班：有公告，名冊沒有這班＝停駛', live.n === 1 && live.off, JSON.stringify(live));
  ok('名冊有這班：不說停駛', !(await at(run(today(), sec), { service: { no: '123' } })).off);
  ok('別的日期不看', (await at(run('2026-01-01', sec))).asked === 0);
  ok('今天別的時刻不看', (await at(run(today(), (sec + 6 * 3600) % 86400))).asked === 0);
  ok('今日任務不看', (await at(run(today(), sec), { ...config, daily: {} })).asked === 0);
  globalThis.fetch = async () => { throw new Error('斷線'); };
  const cut = await readNotices({ config, run: run(today(), sec) }); ok('抓不到：當沒有公告', !cut.list.length && !cut.off);
  globalThis.fetch = real;
}
process.exit(bad ? 1 : 0);
