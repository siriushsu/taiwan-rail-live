// 開列車的車內廣播（drive/audio/announce.js）：不開瀏覽器，用真的線路、真的行駛規則與假的喇叭把 94 個方向從頭開到尾，約兩三分鐘。
// 用法：node scripts/check_drive_announce.mjs [路線方向] [--log]   全過離開碼 0。ANNOUNCE=<檔> 換一份站名資料
// 看：每次離站、到站各報一輪，順序對、不重疊，停妥前講完，到站那輪沒有「下一站」的錄音，通過的站不報，最短的站間也有國語。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHUT } from '../drive/core/stopping.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DATE = '2026-12-24', DT = 1 / 20;
const args = process.argv.slice(2), LOG = args.includes('--log'), only = args.find((x) => !x.startsWith('--'));
// 自動駕駛借 check_drive_trips.mjs 的。它從參數看要用哪一種手，所以每種手各載一份
const hands = {};
for (const [name, flags] of Object.entries({ standard: [], guided: ['--guided'], own: ['--own'], casual: ['--casual'], fast: ['--fast', '--guided'], half: ['--fast', '4', '--guided'] })) {
  process.argv = [process.argv[0], 'announce', ...flags];
  hands[name] = (await import(`./check_drive_trips.mjs?${name}`)).ride;
}
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ createAnnounce, wording, LANGS }, { VEHICLES, byId, vehiclesForLine }, { loadTrack }, { listServices }, { takeover }] = await Promise.all(['audio/announce.js', 'data/vehicles.js', 'core/track.js', 'core/services.js', 'core/takeover.js'].map(load));
const FILE = process.env.ANNOUNCE ?? path.join(ROOT, 'drive/data/announce.json'), book = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const dirIds = fs.readdirSync(path.join(ROOT, 'drive/data/track')).filter((f) => /-[ab]\.json$/.test(f)).map((f) => f.slice(0, -5)).filter((id) => !only || id === only);
const usual = (id) => vehiclesForLine(id, { realOnly: true }).sort((a, b) => b.active - a.active)[0] ?? vehiclesForLine(id)[0];
const DEFAULT = ['zh', 'nan', 'hak', 'en'], bad = [];
let passed = 0;
const starts = { tra: [], thsr: [] };
const fail = (where, why) => bad.push(`${where}：${why}`);
const long = (parts) => parts.reduce((a, p) => a + p.sec, 0) + 0.16 * (parts.length - 1);

// 假的喇叭：時鐘由外面撥，講過的都記下來。lost：抓不到的網址
function speaker(lost = () => false) {
  const said = [];
  let t = 0, end = 0;
  return { said, tick(dt) { t += dt; }, get t() { return t; }, open: true, lost: false, get left() { return Math.max(0, end - t); },
    load() {}, muted: false, place([gain]) { if (gain < 0.5 && t < end) this.faint = true; }, faint: false, mute(on) { this.muted = !!on && on === true; if (typeof on !== 'boolean') fail('喇叭', '開關聲音收到的不是是或否'); },
    say(ways, lang) {
      const parts = ways.find((list) => !list.some((p) => lost(p.url)));
      if (!parts) return false;
      if (t < end) fail('喇叭', `${lang} 疊在前一句上`);
      end = t + long(parts);
      said.push({ lang, at: t, end, urls: parts.map((p) => p.url + (p.from ? '#from' : p.to ? '#to' : '')) });
      return true;
    },
    stop() { if (t < end) said.at(-1).end = end = t; }, end() { this.stop(); } };
}
// 這一句是離站的還是到站的、講的是哪一站：只看它放了哪些檔
const kindOf = ({ urls }) => (urls.some((u) => /prompt\/\w+-soon|\/arrival\/|#from$/.test(u)) ? 'soon' : 'next');
const NEXT = (u) => /prompt\/\w+-next/.test(u) || (/\/announce\/(zh|en|ja|ko)_\w+\/(?!soon\/)/.test(u) && !u.endsWith('#from')) || (/\/soon\//.test(u) && !u.endsWith('#to'));

// 單開客語也要有兩句。直接對站名和提示檔，不能用「有檔才能播」那一份清單核對自己。
for (const [code, row] of Object.entries(book.stations)) {
  const name = `hak/${row.hak?.[0]}.m4a`;
  for (const [kind, want] of [['next', ['prompt/hak-next.m4a', name]], ['soon', [name, 'prompt/hak-soon.m4a']]]) {
    const parts = wording(book, code, 'hak', kind)[0];
    if (!parts || parts.length !== want.length || !parts.every((p, i) => p.url.endsWith('/' + want[i]))) fail(code, `客語 ${kind} 缺句或順序錯誤`);
  }
}

/** 開一趟，回傳每一個停靠站：離站那串、到站那串、幾秒停妥 */
async function trip(where, id, vehicle, options, { hand = 'standard', langs = DEFAULT, lost, heard, poke } = {}) {
  const player = speaker(lost), calls = [];
  let announce, legs, was = null, from = null, gone;       // gone：一開始已經離站幾秒，從月台開始的是 0
  const r = await hands[hand](id, vehicle, { ...options, watch(snap, input, now) {
    announce ??= createAnnounce({ legs: (legs = now.run.legs), lines: now.lines, vehicle, audio: null, langs: () => (typeof langs === 'function' ? langs() : langs), book, player, heard,
      onArrival: side => { player.said.at(-1).side = side; },
    });
    gone ??= snap.phase === 'running' ? snap.t - legs[0].dep : 0;
    player.tick(DT);
    const n = player.said.length;
    const berth = hand === 'guided' && snap.leg.stops && !snap.leg.turn && snap.toStop < 25;   // 簡單級快停妥會自動切到月台，那時回報的視角是車外
    announce.update({ ...snap, view: berth ? 'outside' : 'pano' }, DT, berth);
    poke?.({ announce, player, snap });
    const k = snap.leg.index, open = !/running|stopped/.test(snap.phase);
    if (player.said.length > n) Object.assign(player.said.at(-1), { k, open });
    if (was === null && !open) from = player.t;
    if (snap.leg.stops && !snap.leg.turn && /opening/.test(snap.phase) && was !== 'opening') calls.push({ k, door: snap.doorSide, doors: player.t, halt: from ?? player.t });
    from = Math.abs(snap.v) > 0 ? null : from ?? player.t;
    was = snap.phase;
  } });
  announce.stop();
  if (player.faint) fail(where, '切到月台鏡頭後廣播變小聲');
  if (poke) return player.said;                           // 中途動過手腳的，由那一項自己看
  if (r.bad.length) fail(where, `開不完 ${r.bad[0]}`);
  let at = 0;
  for (const call of calls) {
    const mine = player.said.slice(at).filter((x) => x.at < call.doors + 0.5), at0 = at, name = `${where} ${legs[call.k].to}`;
    at += mine.length;
    Object.assign(call, { next: mine.filter((x) => kindOf(x) === 'next'), soon: mine.filter((x) => kindOf(x) === 'soon'), name, first: at0 === 0 });
    const code = book.lines[legs[call.k].dirId]?.[legs[call.k].legIndex + 1], own = book.stations[code] ?? {};
    const can = (kind) => LANGS.filter((lang) => langs.includes(lang) && wording(book, code, lang, kind).length);
    for (const kind of ['next', 'soon']) {
      const list = call[kind], want = can(kind);
      if (kind === 'next' && call.first && (heard || gone > 14)) { if (list.length) fail(name, heard ? '列車視角剛報過下一站，又報一次' : `離站 ${Math.round(gone)} 秒才接手，又報一次下一站`); continue; }
      if (!want.length) { if (list.length) fail(name, `沒有錄音的站報了 ${kind}`); continue; }
      if (kind === 'next' && call.first && Math.abs(gone - 14) < 0.2) continue;   // 剛好在分界上，報不報都行
      if (!list.length) { fail(name, kind === 'next' ? `離站沒報${call.first && gone ? `，離站 ${gone.toFixed(1)} 秒接手` : ''}` : '到站沒報'); continue; }
      const heardIt = list.map((x) => x.lang).join();
      if (heardIt !== want.slice(0, list.length).join()) fail(name, `${kind} 順序 ${heardIt}，應該是 ${want.join()}`);
      for (const x of list) for (const u of x.urls) if (/\/(announce|arrival)\/(zh|en|ja|ko)/.test(u) && !u.includes(`/${code}.m4a`) || /\/(nan|hak)\/(?!.*prompt)/.test(u) && !u.includes(`/${own[x.lang]?.[0]}.m4a`)) fail(name, `報成別站 ${u}`);
      call[`${kind}All`] = list.length === want.length;
    }
    if (mine.some((x, i) => i && kindOf(x) === 'next' && kindOf(mine[i - 1]) === 'soon')) fail(name, '到站報完又報離站');
    for (const x of call.soon) if (x.urls.some(NEXT)) fail(name, `到站那輪有「下一站」：${x.urls}`);
    if (mine.some((x) => x.open)) fail(name, '開門了還開新的一句');
    if (call.soon.length) {
      const sys = legs[call.k].dirId.split('-')[0], first = call.soon[0];
      // 喇叭每格走 0.05 秒。用格數相減，避免累加浮點誤差把正好 70 秒判成超過。
      const lead = (Math.round(call.halt / DT) - Math.round(first.at / DT)) * DT;
      if (first.side !== (['left', 'right'].includes(call.door) ? call.door : undefined) || mine.some(x => x !== first && x.side)) fail(name, '開門方向或提示時機不對');
      call.room = call.halt - call.soon.at(-1).end;
      if (call.room < 1 || (!starts[sys] && call.room > 20)) fail(name, `到站那串在停妥前 ${call.room.toFixed(1)} 秒講完`);
      if (starts[sys] && call.halt - (call.next.at(-1)?.end ?? 0) >= 61) {
        starts[sys].push(lead);
        if (lead < 50 || lead > 70) fail(name, `長站間在停妥前 ${lead.toFixed(1)} 秒開始報站`);
      }
      if (LOG) console.log(`${name.padEnd(28)} 離站 ${call.next.map((x) => x.lang).join(' ')}｜到站 ${call.soon.map((x) => x.lang).join(' ')} 停妥前 ${lead.toFixed(1)} 秒開始、${call.room.toFixed(1)} 秒講完`);
    }
  }
  if (player.said.length > at) fail(where, `多報 ${player.said.slice(at).map((x) => x.lang)}`);
  const due = legs.filter((l) => l.stops && !l.turn && !SHUT.test(l.to)).length;
  if (calls.length !== due && !r.bad.length) fail(where, `停了 ${calls.length} 站，應該 ${due}`);
  passed += legs.filter((l) => !l.stops).length;
  return calls;
}
const show = (title, calls, most) => {
  const room = calls.map((c) => c.room).filter(Number.isFinite).sort((a, b) => a - b), q = (p) => room[Math.min(room.length - 1, Math.floor(p * room.length))].toFixed(1), full = calls.filter((c) => c.nextAll !== false && c.soonAll !== false).length;
  if (most && calls.length - full > Math.max(1, 0.05 * calls.length)) fail(title, `${calls.length} 站裡只有 ${full} 站講全`);
  if (room.length) console.log(`${title}：${calls.length} 站，兩輪都講全 ${full} 站；到站那串停妥前幾秒講完：最少 ${q(0)}、一成 ${q(0.1)}、中位 ${q(0.5)}、九成 ${q(0.9)}、最多 ${q(1)}`);
  return calls;
};

// 一直開不受速限或號誌控制。換一段路、改變倍速，經過站點的預告仍依實際經過的秒數。
for (const rate of [1, 4]) for (const [where, grade, signals] of [['下坡', -30, []], ['前車', 0, [{ m: 500, kmh: 0, why: 'train' }]]]) {
  const player = speaker(), track = { limit: () => 72, grade: () => grade }, vehicle = { vmaxKmh: 120, free: true, roam: true };
  const legs = [{ dirId: 'tra-example', legIndex: 0, stops: true, dep: 0 }];
  const sample = { lines: { 'tra-example': ['A', 'B'] }, stations: { B: { zh: [2] } }, prompts: {} };
  const announce = createAnnounce({ legs, lines: [{ last: 0, track }], vehicle, langs: () => ['zh'], book: sample, player, heard: true });
  const snap = { leg: { index: 0 }, phase: 'running', through: true, free: true, assist: 'easy', rate, scale: rate, v: 20, limit: { now: 72 }, safety: {}, signals };
  for (let i = 0; i * DT <= 12 && !player.said.length; i++) {
    const t = i * DT * rate, m = t * snap.v;
    announce.update({ ...snap, t, m, toStop: 66 * rate * snap.v - m }, DT);
    player.tick(DT);
  }
  if (player.said[0]?.lang !== 'zh' || Math.abs(player.said[0].at - 6) > DT) fail('一直開 ' + where + ' ' + rate + ' 倍', '未依目前車速提前一分鐘報站');
  announce.stop();
}

// 站數不給就從頭開到尾
const all = async (title, options, stations = Infinity) => {
  const calls = [];
  for (const id of dirIds) calls.push(...await trip(`${title} ${id}`, id, usual(id), { to: Math.min(stations, (await loadTrack(id)).legs.length) }, options));
  return show(title, calls, !/fast|half/.test(options.hand));   // 快轉時一站只剩二十幾秒，後面的語言會省掉；每站至少一句由 trip() 看
};
await all('全部路線', {});
await all('照指示開', { hand: 'guided' }, 3);
await all('自己停車', { hand: 'own' }, 3);
await all('邊開邊快轉', { hand: 'fast' }, 3);
await all('邊開邊快轉 4 倍', { hand: 'half' }, 3);

// 最短的站間：四種語言、六種語言都要有國語，其他的從後面省
const spans = [];
for (const id of dirIds) { const track = await loadTrack(id); track.legs.forEach((l, i) => spans.push({ id, i, m: l.stopB - l.stopA })); }
const short = spans.sort((a, b) => a.m - b.m).slice(0, 40);
for (const [title, langs] of [['最短的站間', DEFAULT], ['最短的站間、六種語言', LANGS]]) {
  const calls = [];
  for (const { id, i } of short) calls.push(...await trip(`${title} ${id}`, id, usual(id), { from: i, to: i + 1 }, { hand: 'guided', langs }));
  show(`${title}（${Math.round(short[0].m)}～${Math.round(short.at(-1).m)} 公尺）`, calls);
}

// 跨線、通過不停的班次，與從半路接手的班次
const real = [], taken = [];
for (const id of dirIds) {
  const list = await listServices({ dirId: id, date: DATE }), s = list[Math.floor(list.length / 2)], legs = s?.legs.filter((l) => l.dirId === id) ?? [], l = legs[Math.floor(legs.length / 2)];
  if (!s) continue;
  for (const x of new Set([list.find((x) => x.legs.some((l) => l.dirId !== id)), list.find((x) => x.legs.some((l) => !l.stops)), s])) if (x) real.push(...await trip(`真的班次 ${id} ${x.no ?? ''}`, id, byId(x.vehicleId) ?? usual(id), { from: x.fromStop, to: x.toStop, service: x }));
  const { stopA, length } = (await loadTrack(id)).legs[l.legIndex], near = { s: stopA + Math.min(120, length / 4), v: 38 };
  for (const [at, seen] of [[0.05, near], [0.05, null], [0.4, null]]) {     // 從列車視角剛離站接手、從地圖剛離站接手、開到一半接手
    const t = await takeover(new URLSearchParams({ line: id, stop: l.legIndex, sec: l.dep + (l.arr - l.dep) * at }), { date: DATE, seen });
    if (t) taken.push(...await trip(`半路接手 ${id}`, id, byId(t.vehicleId) ?? usual(id), { taken: t }, { hand: 'guided', heard: !!t.at }));
  }
}
show('真的班次', real, true); show('半路接手', taken);
console.log(`其中通過不停的站間 ${passed} 段`);

// 號誌站不能上下車：停在那裡等的時候，開出來才報下一站；不停的，過了才說快到了。兩個方向、平常速度與快轉都一樣
for (const id of dirIds) {
  const { stations } = await loadTrack(id), hut = stations.findIndex((s) => SHUT.test(s.name) && !/分道/.test(s.name)), car = vehiclesForLine(id).find((v) => v.id === 'emu500');
  if (hut < 1) continue;
  for (const service of [null, (await listServices({ dirId: id, date: DATE })).find((s) => s.legs.some((l) => l.dirId === id && l.to === stations[hut + 1].name && l.stops))]) for (const hand of ['guided', 'fast']) {
    const title = `號誌站 ${id} ${service?.no ?? '每站停'} ${hand}`, seen = [];
    await trip(title, id, service ? byId(service.vehicleId) ?? car : car, { from: hut - 1, to: hut + 1, service }, { hand, poke({ player, snap }) { while (seen.length < player.said.length) seen.push({ ...player.said[seen.length], leg: snap.leg }); } });
    const first = (kind) => seen.find((x) => kindOf(x) === kind)?.leg.from, name = stations[hut].name, next = service ? stations[hut - 1].name : name;
    if (first('soon') !== name || first('next') !== next) fail(title, `下一站在${first('next')}之後報、快到了在${first('soon')}之後報，應該是${next}與${name}`);
  }
}

// 中途動手腳：暫停換語言、關聲音、喇叭重接、抓不到檔
const R = 'mrt-R-a', two = { to: 2 }, car = usual(R), said = (list, i) => list.slice(i).map((x) => x.lang).join();
{
  let on = ['zh', 'en', 'ko'], done = 0, left = false;
  const list = await trip('暫停換語言', R, car, two, { langs: () => on, poke({ announce, player }) {
    if (!done && player.said.length === 1 && player.left < 1) { announce.mute(true); on = ['zh', 'en', 'ja']; announce.mute(false); done = 1; left = player.muted; }
  } });
  if (left) fail('暫停換語言', '繼續之後還是靜音');
  // 關掉的當場就不念，新開的從下一輪開始念
  if (!said(list, 1).startsWith('en,zh,en') || !said(list, 1).includes('ja') || said(list, 1).includes('ko')) fail('暫停換語言', `接著念 ${said(list, 1)}`);
}
{
  const list = await trip('關著聲音', R, car, two, { poke({ player, snap }) { player.open = snap.leg.index > 0; } });
  if (kindOf(list[0]) !== 'next' || list[0].k !== 1) fail('關著聲音', '開聲音之後補念了前一站');
}
{
  let once = 0;
  const list = await trip('喇叭重接', R, car, two, { langs: ['zh', 'en'], poke({ player }) { player.lost = false; if (!once && player.said.length === 2 && player.left < 0.5) { once = 1; player.lost = true; } } });
  if (!said(list, 0).startsWith('zh,en,en,')) fail('喇叭重接', `念成 ${said(list, 0)}，被切掉的那句要重念`);
}
if ((await trip('全部關掉', R, car, two, { langs: [], poke() {} })).length) fail('全部關掉', '還是有念');
{
  const list = await trip('抓不到檔', R, car, two, { lost: (u) => /zh-soon|\/nan\//.test(u), poke() {} });
  const soon = list.filter((x) => kindOf(x) === 'soon');
  if (!soon[0]?.urls[0].includes('/arrival/zh_') || list.some((x) => x.lang === 'nan')) fail('抓不到檔', `念成 ${said(list, 0)} ${soon[0]?.urls}`);
}

for (const [sys, times] of Object.entries(starts)) {
  if (times.length) console.log(sys, '長站間', times.length, '站，停妥前', Math.min(...times).toFixed(1), '～', Math.max(...times).toFixed(1), '秒開始');
  else if (!only) fail(sys, '沒有驗到長站間');
}
for (const b of [...new Set(bad)].slice(0, 40)) console.log('✗', b);
console.log(bad.length ? `${bad.length} 處不對` : '全部照預期');
process.exit(bad.length ? 1 : 0);
