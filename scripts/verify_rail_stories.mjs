// 沿線小故事（網站版）的規則對照：rail-stories.js 是 App railcore story/RailStoryRules.kt 的移植。
// 前半照 App 的 RailStoryRulesTest（native m9/release-210-1126）重點案例，後半用網站自己的資料跑真車次，
// 最後檢查網站有接上（script 標籤、資料清單、App 打包清單、CSP 放行配音網域）。
// 跑法：node scripts/verify_rail_stories.mjs（不需要 server、不開瀏覽器）。
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const R = require(path.join(ROOT, 'rail-stories.js'));
const readJson = rel => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

let pass = 0; const fails = [];
function check(name, fn) {
  try { fn(); pass++; } catch (e) { fails.push(name + '：' + (e && e.message || e)); }
}
function eq(a, b, msg) {
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) throw new Error((msg ? msg + '：' : '') + '得到 ' + ja + '，應為 ' + jb);
}
function ok(v, msg) { if (!v) throw new Error(msg || '應為真'); }
const near = (a, b, msg) => ok(Math.abs(a - b) < 1e-6, (msg || '') + ' 得到 ' + a + '，應為 ' + b);

// ── 一、App 規則測試的移植（假資料：宜蘭線七站，車由北往南） ──
function item(id, stations, visible = '車上看得到', sys = 'tra_sched', line = '宜蘭線') {
  return { id, name: '故事' + id, category: '車站', storyType: '歷史', system: sys, lineId: line, nearStations: stations,
    lat: 24.9, lon: 121.9, visibleFromTrain: visible, intro: '介紹' + id, story: '內文' + id, confidence: '已查證',
    lineLabel: '台鐵｜宜蘭線（蘇澳–八堵）', sources: [{ title: '出處' + id, url: 'https://example.org/' + id }] };
}
const book = (...items) => R.parseBook(items);
const LINE = ['頭城', '外澳', '龜山', '大溪', '大里', '石城', '福隆'];
const NAMES = LINE.slice().reverse();
const DEP = NAMES.map((_, i) => 32400 + i * 360);
const ARR = NAMES.map((_, i) => (i === 0 ? 32400 : 32400 + i * 360 - 60));
const at = (i, plus = 0) => DEP[i] + plus;
const route = (b, n = NAMES) => R.schedRoute(b, 'tra_sched', n, ARR.slice(0, n.length), DEP.slice(0, n.length), id => (id === '宜蘭線' ? LINE : null));
const follow = (b, sec) => R.follow(route(b), sec, 1_800_000_000);
const cur = (f, read) => { const p = f && f.current(read || new Set()); return p ? p.story.id : null; };

check('解析：欄位不齊的條目不收、記下 id', () => {
  const b = R.parseBook([item('a', ['外澳']), { id: 'bad', name: '缺站' }, item('c', ['大溪', '大溪'])]);
  eq(b.stories.map(s => s.id), ['a']); eq(b.skipped, ['bad', 'c']);
  const s = b.story('a'); eq(s.lineName, '宜蘭線'); eq(s.rank, 0); eq(s.sources[0].title, '出處a');
  eq(R.parseBook({ not: 'array' }), null); eq(R.parseBook('not json'), null);
});
check('節目解析：只收完整的 HTTPS 集數，去重、略過缺集、按集數倒序、分鐘四捨五入', () => {
  const valid = { ep: 2, title: '原標題', note: '一句介紹', date: '2023-08-11', durationSec: 90, url: 'https://example.org/2' };
  const raw = { show: { name: '節目' }, stories: { a: [1, 2, 2, 3, 4, 5, 99], b: [99] }, episodes: [
    { ...valid, ep: 1 }, valid, { ...valid, ep: 3, url: 'http://example.org/3' },
    { ...valid, ep: 4, title: '' }, { ...valid, ep: 5, durationSec: null },
  ] };
  const parsed = R.parsePodcasts(raw);
  eq(parsed.byStory.get('a').map(e => [e.ep, e.minutes]), [[2, 2], [1, 2]]);
  ok(!parsed.byStory.has('b'));
  for (const bad of [null, {}, { ...raw, show: {} }, { ...raw, episodes: null }, { ...raw, stories: [] }]) eq(R.parsePodcasts(bad), null);
});
check('實際節目表的連結皆指向 SoundOn，配對的故事在網站上都有全文', () => {
  const raw = readJson('data/podcast_links.json');
  const parsed = R.parsePodcasts(raw);
  const ids = new Set(readJson('data/rail_stories.json').map(s => s.id));
  ok(raw.episodes.length > 0 && raw.episodes.every(e => new URL(e.url).origin === 'https://player.soundon.fm'));
  eq([...parsed.byStory.keys()].sort(), Object.keys(raw.stories).sort());
  ok([...parsed.byStory.keys()].every(id => ids.has(id)));
});
check('台鐵以外的線名帶營運者', () => {
  const m = { ...item('m', ['劍潭'], undefined, 'mrt', 'R'), lineLabel: '台北捷運｜淡水信義線' };
  eq(book(m).story('m').lineName, '台北捷運 淡水信義線');
  const k = { ...item('k', ['雙城'], undefined, 'ntalrt', 'K'), lineLabel: '安坑輕軌｜安坑輕軌' };
  eq(book(k).story('k').lineName, '安坑輕軌');
});
check('綁一站：離開前一站到離開這一站', () => {
  const b = book(item('s', ['大溪'])); const k = NAMES.indexOf('大溪');
  eq(cur(follow(b, at(k - 1, -1))), null, '還沒離開前一站');
  eq(cur(follow(b, at(k - 1))), 's'); eq(cur(follow(b, at(k, -1))), 's'); eq(cur(follow(b, at(k))), null);
  const p = follow(b, at(k)).passes[0]; eq(p.place, '大溪'); eq(p.placeLine, '宜蘭線・大溪'); eq(p.tag, '大溪・車上看得到');
});
check('起站的故事：還沒開車就算', () => {
  const b = book(item('o', ['福隆']));
  eq(cur(follow(b, DEP[0] - 600)), 'o'); eq(cur(follow(b, DEP[0])), null);
});
check('綁兩站、中間隔站：照行車方向顯示', () => {
  const b = book(item('g', ['外澳', '大溪'])); const lo = NAMES.indexOf('大溪'), hi = NAMES.indexOf('外澳');
  eq(cur(follow(b, at(lo, -1))), null); eq(cur(follow(b, at(lo))), 'g'); eq(cur(follow(b, at(lo + 1, -30))), 'g');
  eq(cur(follow(b, ARR[hi] - 1)), 'g'); eq(cur(follow(b, ARR[hi])), null);
  const p = follow(b, at(lo)).passes[0]; eq(p.place, '大溪–外澳'); eq(p.placeLine, '宜蘭線・大溪–外澳之間');
});
check('只坐到半路的車也出得來；只碰一端或中間走別線不算', () => {
  const b = book(item('w', ['頭城', '福隆']));
  const f = R.follow(route(b, NAMES.slice(0, 3)), at(1), 0);
  eq(cur(f), 'w'); eq(f.passes[0].place, '福隆–頭城');
  eq(route(b, ['福隆', '別線甲', '別線乙']).passes.length, 0); eq(route(b, ['福隆', '別線甲', '頭城']).passes.length, 0);
});
check('同一段好幾則：看得到的先、範圍小的先，讀過的換下一則', () => {
  const b = book(item('off', ['大溪'], '要下車'), item('see', ['大溪']), item('part', ['大溪'], '部分路段看得到'), item('wide', ['頭城', '福隆']));
  const f = follow(b, at(NAMES.indexOf('大溪') - 1, 10));
  eq(cur(f), 'see'); eq(cur(f, new Set(['see'])), 'wide'); eq(cur(f, new Set(['see', 'wide'])), 'part');
  eq(cur(f, ['see', 'wide', 'part']), 'off'); eq(cur(f, ['see', 'wide', 'part', 'off']), null);
  eq(f.count, 4); eq(f.seenCount, 3);
});
check('換段就換、沒有就收起', () => {
  const b = book(item('a', ['石城']), item('b', ['大溪'])); const k = NAMES.indexOf('石城');
  eq(cur(follow(b, at(k, -1))), 'a'); eq(cur(follow(b, at(k, 1))), null); eq(cur(follow(b, at(NAMES.indexOf('大里'), 1))), 'b');
});
check('跳到一段中間：車開出這一段前念不完的跳過，換念得完的（12-10 白沙屯→好望角）', () => {
  const b = book(item('a', ['石城']), item('wide', ['頭城', '福隆'])); const k = NAMES.indexOf('石城');
  const f = follow(b, at(k, -5)); // 再 5 秒開出石城
  const a = f.passes.find(p => p.story.id === 'a'), need = R.readSec(a);
  ok(need > 5 && need < 60, '念完要 ' + need + ' 秒');
  near(f.leftSec(a), 5);
  const pick = speed => { const p = f.current(new Set(), x => R.fitsLeft(f.leftSec(x), speed, R.readSec(x))); return p ? p.story.id : null; };
  eq(cur(f), 'a', '不判斷時照舊');
  eq(pick(1), 'wide', '1 倍速只剩 5 秒：跳過 a');
  eq(pick(0), 'a', '時鐘停住：怎樣都來得及');
  const g = follow(b, at(k, -300)); // 還有 300 秒
  const pg = speed => { const p = g.current(new Set(), x => R.fitsLeft(g.leftSec(x), speed, R.readSec(x))); return p ? p.story.id : null; };
  eq(pg(1), 'a'); eq(pg(300 / need - 1), 'a', '快轉但還來得及');
  eq(pg(300 / need + 1), 'wide', '快轉到念不完');
});
check('清單的狀態與時刻', () => {
  const b = book(item('a', ['石城']), item('b', ['大溪']), item('c', ['頭城']));
  const f = follow(b, at(NAMES.indexOf('大里'), 1));
  eq(f.passes.map(f.state), ['past', 'now', 'ahead']); eq(f.next().story.id, 'c');
  near(f.epochSec(f.passes[1]), 1_800_000_000 - 1);
});
check('捷運：照站序、下一站與方向', () => {
  const st = ['甲', '乙', '丙', '丁'];
  const b = book(item('s', ['丙'], undefined, 'mrt', 'R'), item('p', ['乙', '丙'], '要下車', 'mrt', 'R'),
    item('x', ['丙'], undefined, 'mrt', 'BL'), item('y', ['丙'], undefined, 'krtc', 'R'));
  eq(R.metroStep(st, '乙', '丁', null, null), 1); eq(R.metroStep(st, '乙', '甲', null, null), -1);
  eq(R.metroStep(st, '丁', '丁', null, null), 1); eq(R.metroStep(st, '甲', '甲', null, null), -1);
  eq(R.metroStep(st, '丙', '丙', null, null), 0); eq(R.metroStep(st, '丙', '丙', null, false), -1);
  eq(R.metroStep(st, '乙', null, -1, null), -1);
  const fwd = R.metroRoute(b, 'mrt', 'R', st, 1); eq(fwd.passes.map(p => p.story.id), ['p', 's']);
  const f = next => R.follow(fwd, 0, 0, fwd.names.indexOf(next));
  eq(cur(f('乙')), null); eq(cur(f('丙')), 's'); eq(cur(f('丙'), ['s']), 'p'); eq(cur(f('丁')), null);
  eq(f('丙').epochSec(fwd.passes[0]), null);
  const back = R.metroRoute(b, 'mrt', 'R', st, -1); const g = R.follow(back, 0, 0, back.names.indexOf('乙'));
  eq(cur(g), 'p'); eq(g.current(new Set()).place, '丙–乙'); eq(g.state(back.passes.find(p => p.story.id === 's')), 'past');
});
check('車站卡只列綁單一車站的', () => {
  const b = book(item('off', ['大溪'], '要下車'), item('see', ['大溪']), item('pair', ['大溪', '外澳']), item('metro', ['大溪'], undefined, 'mrt', 'R'));
  eq(b.atStation('大溪').map(s => s.id), ['see', 'metro', 'off']); eq(b.atStation('大溪', ['tra_sched']).map(s => s.id), ['see', 'off']);
  eq(b.atStation('外澳').length, 0); eq(b.story('pair').place, '大溪–外澳之間');
});
check('字幕頁只切不改、長句在逗號分開、每頁時間照字數', () => {
  const long = '它用鉚釘一顆顆組起來，棚架上還雕著日式唐草花紋，被鐵道迷比成縮小版的門司港站，站前還有一座圓環。';
  const b = R.parseBook([{ id: 'p', name: '基隆車站', system: 'tra_sched', lineId: '宜蘭線', nearStations: ['大溪'],
    intro: '月台上有座百年雨棚。', story: '他說：「真的嗎？」沒有人回答。' + long + '尾巴沒有句號' }]);
  const pages = R.playPages(route(b).passes[0]);
  eq(pages[0], '基隆車站'); eq(pages[1], '月台上有座百年雨棚。'); eq(pages[2], '他說：「真的嗎？」'); eq(pages[3], '沒有人回答。');
  eq(pages[pages.length - 1], '尾巴沒有句號');
  eq(pages.join(''), '基隆車站月台上有座百年雨棚。他說：「真的嗎？」沒有人回答。' + long + '尾巴沒有句號');
  const split = pages.slice(4, -1); eq(split.length, 2);
  ok(split.every(s => s.length <= R.PLAY_PAGE_MAX && (s.endsWith('，') || s.endsWith('。'))), JSON.stringify(split));
  eq(R.playPageMs('短句。'), 3500); eq(R.playPageMs('一'.repeat(20)), 1500 + 180 * 20); eq(R.playPageMs('一'.repeat(80)), 9000);
});

const dir = (toward, side, from, to, text, audio) => ({ toward, side, say: '', from, to, story: text, key: 'k', audio });
const dirs = obj => ({ 說明: '…', stories: obj });
const dirStory = (line, north, south) => ({ line, name: 'x', byDirection: { 北上: north, 南下: south } });
const turtle = dirStory('tra_sched|宜蘭線', dir('福隆', '右側', '頭城', '外澳', '北上版', 't_up'), dir('頭城', '左側', '福隆', '石城', '南下版', 't_down'));

check('方向版跟著車走、移動開始的地方', () => {
  const b = R.parseBook([item('t', ['外澳', '大溪'])], dirs({ t: turtle }));
  eq(b.directionSkipped, []);
  const s = route(b).passes[0];
  eq(s.direction.label, '南下'); eq(s.text, '南下版'); eq(s.direction.audio, 't_down'); eq(s.tag, '大溪–外澳・左側看得到');
  eq(s.place, '大溪–外澳'); eq(s.enterSec, DEP[0]); eq(s.exitSec, ARR[NAMES.indexOf('外澳')]);
  eq(R.playPages(s), ['故事t', '介紹t', '南下版']);
  const n = R.schedRoute(b, 'tra_sched', LINE, ARR, DEP, id => (id === '宜蘭線' ? LINE : null)).passes[0];
  eq(n.direction.label, '北上'); eq(n.text, '北上版'); eq(n.tag, '外澳–大溪・右側看得到');
  eq(n.enterSec, DEP[0]); eq(n.exitSec, ARR[LINE.indexOf('大溪')]);
});
check('沒坐到兩端的區間車也判得出方向；開始站沒經過就照綁的站', () => {
  const b = R.parseBook([item('t', ['外澳', '大溪'])], dirs({ t: turtle }));
  const short = ['大里', '大溪', '龜山', '外澳']; const p = route(b, short).passes[0];
  eq(p.direction.label, '南下'); eq(p.enterSec, DEP[short.indexOf('大溪')]); eq(p.exitSec, ARR[short.indexOf('外澳')]);
});
check('線上相鄰兩站的故事平均分在行車時間裡', () => {
  const b = book(item('a', ['大溪', '龜山'], '要下車'), item('b', ['龜山', '大溪']), item('c', ['大溪', '龜山']),
    item('solo', ['石城', '大里']), item('one', ['大里']), item('wide', ['大溪', '外澳']));
  const r = route(b); const from = DEP[3], run = ARR[4] - DEP[3];
  eq(r.passes.filter(p => p.lo === 3 && p.hi === 4).map(p => [p.story.id, p.enterSec]),
    [['b', from + run * 1 / 4], ['c', from + run * 2 / 4], ['a', from + run * 3 / 4]]);
  ok(r.passes.filter(p => p.lo === 3 && p.hi === 4).every(p => p.exitSec === ARR[4]));
  eq(r.passes.find(p => p.story.id === 'solo').enterSec, DEP[1] + (ARR[2] - DEP[1]) / 2);
  eq(r.passes.find(p => p.story.id === 'one').enterSec, DEP[1]);
  eq(r.passes.find(p => p.story.id === 'wide').enterSec, DEP[3]);
  const f = R.follow(r, from + run / 4 + 1, 1_800_000_000);
  eq(['b', 'c', 'a'].map(id => f.state(r.passes.find(p => p.story.id === id))), ['now', 'ahead', 'ahead']);
});
check('綁一站的方向版', () => {
  const same = dirStory('tra_sched|宜蘭線', dir('福隆', '右側', '大溪', '大溪', '北', 'a_up'), dir('頭城', '左側', '大溪', '大溪', '南', 'a_down'));
  const after = dirStory('tra_sched|宜蘭線', dir('福隆', '右側', '大溪', '大里', '北', 'b_up'), dir('頭城', null, '大溪', '龜山', '南', 'b_down'));
  const b = R.parseBook([item('a', ['大溪']), item('b', ['大溪'])], dirs({ a: same, b: after }));
  const k = NAMES.indexOf('大溪'); const ps = Object.fromEntries(route(b).passes.map(p => [p.story.id, p]));
  eq(ps.a.text, '南'); eq(ps.a.enterSec, DEP[k - 1]); eq(ps.a.exitSec, DEP[k]);
  eq(ps.b.enterSec, DEP[k]); eq(ps.b.exitSec, ARR[k + 1]); eq(ps.b.tag, '大溪・車上看得到');
});
check('方向掛在別條線上：走山線照線判、走海線看端點站', () => {
  const mountain = ['竹南', '豐原', '成功', '彰化'];
  const house = { line: 'tra_sched|山線', name: 'h', byDirection: { 南下: dir('彰化', '右側', '彰化', '彰化', '南下版', 'h_down'), 北上: dir('竹南', '左側', '彰化', '彰化', '北上版', 'h_up') } };
  const b = R.parseBook([item('h', ['彰化'], undefined, 'tra_sched', '縱貫線南段')], dirs({ h: house }));
  const pick = n => { const p = R.schedRoute(b, 'tra_sched', n, ARR.slice(0, n.length), DEP.slice(0, n.length), id => (id === '山線' ? mountain : null)).passes[0]; return p.direction ? p.direction.label : null; };
  eq(pick(['竹南', '豐原', '成功', '彰化', '花壇']), '南下'); eq(pick(['花壇', '彰化', '成功', '豐原']), '北上');
  eq(pick(['竹南', '大甲', '追分', '彰化', '花壇']), '南下'); eq(pick(['花壇', '彰化', '追分', '大甲', '竹南']), '北上');
  eq(pick(['員林', '花壇', '彰化']), null);
});
check('對不上的方向資料記下來、整則用通用版', () => {
  const half = { line: 'tra_sched|宜蘭線', name: 'x', byDirection: { 北上: dir('福隆', null, null, null, '北', 'x_up'), 南下: { toward: '頭城' } } };
  const wrongSys = dirStory('mrt|R', dir('福隆', null, null, null, '北', 'y_up'), dir('頭城', null, null, null, '南', 'y_down'));
  const missing = dirStory('tra_sched|宜蘭線', dir('福隆', null, null, null, '北', 'z_up'), dir('頭城', null, null, null, '南', 'z_down'));
  const b = R.parseBook([item('x', ['大溪']), item('y', ['大溪'])], dirs({ x: half, y: wrongSys, z: missing }));
  eq(b.directionSkipped.slice().sort(), ['x', 'y', 'z']); ok(b.stories.every(s => !s.directions.length));
  ok(route(b).passes.every(p => !p.direction && p.text === p.story.story));
  eq(R.parseBook([item('x', ['大溪']), item('y', ['大溪'])], 'not json').stories.length, 2);
});
check('捷運方向版：往哪個端點站開就用哪一版', () => {
  const st = ['甲', '乙', '丙', '丁'];
  const d = { m: { line: 'mrt|R', name: 'm', byDirection: { 往丁: dir('丁', null, null, null, '往丁版', 'm_d'), 往甲: dir('甲', null, null, null, '往甲版', 'm_a') } } };
  const b = R.parseBook([item('m', ['乙'], undefined, 'mrt', 'R')], dirs(d));
  eq(R.metroRoute(b, 'mrt', 'R', st, 1).passes[0].text, '往丁版'); eq(R.metroRoute(b, 'mrt', 'R', st, -1).passes[0].text, '往甲版');
});
check('配音網址、頁、切點', () => {
  const b = R.parseBook([item('t', ['外澳', '大溪']), item('s', ['大溪'])], dirs({ t: turtle }));
  const ps = Object.fromEntries(route(b).passes.map(p => [p.story.id, p]));
  eq(R.voiceUrl(ps.t), 'https://tiles.railisland.tw/rail-stories/voice/zh_pulcherrima/t_down.m4a');
  eq(R.voiceUrl(ps.s, ''), 'https://tiles.railisland.tw/rail-stories/voice/zh_pulcherrima/s.m4a');
  eq(R.voicePages(ps.t), ['故事t', '南下版']);
  const cuts = R.voiceCuts(['甲乙丙', '一二三四五六七八。', '完成了。'], 20000); eq(cuts, [5000, 15000, 20000]);
  eq(R.voicePage(cuts, 0), 0); eq(R.voicePage(cuts, 5000), 1); eq(R.voicePage(cuts, 19999), 2); eq(R.voicePage(cuts, 25000), 2);
});
check('補通過站：兩個停靠站之間照里程內插', () => {
  const line = [{ name: 'A', d: 0 }, { name: 'B', d: 10 }, { name: 'C', d: 30 }, { name: 'D', d: 40 }];
  const r = R.withPassStations(['A', 'D'], [0, 400], [0, 400], line);
  eq(r.names, ['A', 'B', 'C', 'D']); eq(r.arrSec, [0, 100, 300, 400]); eq(r.depSec, [0, 100, 300, 400]);
  const back = R.withPassStations(['D', 'B'], [0, 300], [0, 300], line);
  eq(back.names, ['D', 'C', 'B']); eq(back.arrSec, [0, 100, 300]);
});

// ── 一之二、英日韓與朗讀／字幕的語言（2026-11-29 網站跟上 App 2.1.1；照 App RailStoryRulesTest 的多語案例） ──
const tr = (lang, entries) => ({ lang, stories: Object.fromEntries(Object.entries(entries).map(([k, [title, story]]) => [k, { title, story, say: 'x' }])) });
const stationNames = (sys, name, lang) => {
  const v = { 大溪: 'Daxi', 外澳: "Wai'ao", 頭城: 'Toucheng' }[name];
  return v ? (lang === 'ja' ? name + '駅' : v) : '';
};
check('語言：介面→故事語言、各語言預設聲音', () => {
  eq(['zh-TW', 'en', 'ja', 'ko'].map(R.storyLang), ['zh', 'en', 'ja', 'ko']);
  eq(['zh', 'en', 'ja', 'ko'].map(R.defaultVoice), ['pulcherrima', 'sulafat', 'sadachbia', 'sulafat']);
});
check('朗讀聲音：四個聲音、有通行證才照選的、每種語言各記一個（同 App speaker）', () => {
  eq(R.VOICES, ['pulcherrima', 'leda', 'sadachbia', 'sulafat']);
  eq(R.speaker('zh', 'leda', true), 'leda'); eq(R.speaker('zh', 'leda', false), 'pulcherrima');
  eq(R.speaker('en', null, true), 'sulafat'); eq(R.speaker('ja', 'nobody', true), 'sadachbia'); eq(R.speaker('ko', 'pulcherrima', true), 'pulcherrima');
  eq(['zh', 'ko'].map(R.speakerKey), ['trainmap-story-speaker-zh', 'trainmap-story-speaker-ko']);
  eq(R.VOICES.map(R.voiceLabel), ['中性', '年輕女聲', '生動男聲', '溫暖女聲']);
});
check('換語言或聲音接著念：第 n 頁在新音檔裡從哪一秒開始', () => {
  const cuts = R.voiceCuts(['菁桐車站', '第一句比較長一點', '第二句'], 10000);
  eq(R.voicePageStart(cuts, 0), 0); eq(R.voicePageStart(cuts, 1), cuts[0] / 1000); eq(R.voicePageStart(cuts, 2), cuts[1] / 1000);
  eq(R.voicePage(cuts, R.voicePageStart(cuts, 2) * 1000), 2, '從那一秒開始念，字幕就在那一頁');
  eq(R.voicePageStart(cuts, 9), cuts[2] / 1000); eq(R.voicePageStart([], 3), 0);
});
check('朗讀音量：存整數百分比、沒存過或認不得＝100（同 App volumeStoredAsPercent）', () => {
  eq([null, undefined, '', 'abc', '30.5', '1e2'].map(R.volume), [1, 1, 1, 1, 1, 1]);
  eq(['0', '30', ' 45 ', '100', '150', '-5', '+20'].map(R.volume), [0, 0.3, 0.45, 1, 1, 0, 0.2]);
  eq([0, 0.3, 0.304, 0.306, 1, 1.5, -1, NaN].map(R.volumeStored), ['0', '30', '30', '31', '100', '100', '0', '100']);
  eq(R.volume(R.volumeStored(0.42)), 0.42);
});
check('朗讀的語言：沒選跟介面、選了固定、選回跟介面不存', () => {
  eq(R.voiceLang('zh', null), 'zh'); eq(R.voiceLang('zh', 'ja'), 'ja'); eq(R.voiceLang('en', 'zh'), 'zh');
  eq(R.voiceLang('zh', 'ko'), 'ko'); eq(R.voiceLang('en', 'fr'), 'en');
  eq(R.voiceLangStored('ja', 'zh'), 'ja'); eq(R.voiceLangStored('zh', 'zh'), null); eq(R.voiceLangStored('fr', 'zh'), null);
  // 中文故事配日文的聲音：資料夾換語言，檔名照中文那一則（方向版也一樣）
  const b = R.parseBook([item('t', ['外澳', '大溪']), item('s', ['大溪'])], dirs({ t: turtle }));
  const ps = Object.fromEntries(route(b).passes.map(p => [p.story.id, p]));
  eq(R.voiceUrl(ps.t, null, 'ja'), 'https://tiles.railisland.tw/rail-stories/voice/ja_sadachbia/t_down.m4a');
  // 試聽（12-01，同 App FollowVoice.previewFile）：那種語言的預設聲音念菁桐車站那一句，檔案要真的在 assets/voice-preview/
  eq(R.previewUrl('en'), 'assets/voice-preview/voice-preview-en_sulafat.m4a');
  eq(R.previewUrl('ja'), 'assets/voice-preview/voice-preview-ja_sadachbia.m4a');
  for (const l of ['zh', 'en', 'ja', 'ko']) ok(existsSync(path.join(ROOT, R.previewUrl(l))), `試聽檔 ${R.previewUrl(l)} 不存在`);
  // 12-07：試聽也照選的聲音；四種語言 × 四個聲音 16 檔都要在
  eq(R.previewUrl('zh', 'leda'), 'assets/voice-preview/voice-preview-zh_leda.m4a');
  for (const l of ['zh', 'en', 'ja', 'ko']) for (const v of R.VOICES) ok(existsSync(path.join(ROOT, R.previewUrl(l, v))), `試聽檔 ${R.previewUrl(l, v)} 不存在`);
  eq(R.voiceUrl(ps.s, null, 'en'), 'https://tiles.railisland.tw/rail-stories/voice/en_sulafat/s.m4a');
  eq(R.voiceUrl(ps.s, null, null, 'leda'), 'https://tiles.railisland.tw/rail-stories/voice/zh_leda/s.m4a');
  eq(R.voiceUrl(ps.s, 'http://localhost:58462/'), 'http://localhost:58462/zh_pulcherrima/s.m4a', '除錯的根網址後面照樣接聲音資料夾');
});
check('英文那份：名稱、故事、線名、分類、地點、標籤都換、沒有介紹', () => {
  const en = tr('en', { t: ['Turtle Island', 'First sentence. Second one!'], t_up: ['Turtle Island', 'Up version.'],
    t_down: ['Turtle Island', 'Down version.'], s: ['Daxi', 'A station.'] });
  const b = R.parseBook([item('t', ['外澳', '大溪']), item('s', ['大溪'], '要下車')], dirs({ t: turtle }), en, stationNames);
  eq(b.lang, 'en'); eq(b.untranslated, []);
  const t = b.story('t');
  eq(t.name, 'Turtle Island'); eq(t.intro, ''); eq(t.story, 'First sentence. Second one!'); eq(t.lineName, 'Yilan Line');
  eq(t.category, 'Station'); eq(t.visibleLabel, 'Visible from the train'); eq(t.place, "between Wai'ao and Daxi");
  eq(t.placeLine, "Yilan Line · between Wai'ao and Daxi");
  eq(b.story('s').visibleLabel, 'Get off to see'); eq(b.story('s').rank, 3, '可見度照原字判，不看翻過的字');
  const ps = Object.fromEntries(route(b).passes.map(p => [p.story.id, p]));
  eq(ps.t.text, 'Down version.'); eq(ps.t.tag, "Daxi–Wai'ao · Visible on the left"); eq(ps.t.seen, 'Visible on the left');
  eq(ps.t.placeLine, "Yilan Line · between Daxi and Wai'ao");
  eq(R.playPages(ps.t), ['Turtle Island', 'Down version.'], '沒有介紹那一頁');
  eq(R.voiceUrl(ps.t), 'https://tiles.railisland.tw/rail-stories/voice/en_sulafat/t_down.m4a');
  eq(ps.s.tag, 'Daxi · Get off to see');
});
check('重錄過的配音讀新檔名：故事與方向版照資料的 voice，翻譯稿照樣用 audio 找字', () => {
  const again = JSON.parse(JSON.stringify(turtle)); again.byDirection['南下'].voice = 't_down-261222';
  const items = [item('t', ['外澳', '大溪']), { ...item('s', ['大溪']), voice: 's-261222' }];
  const urls = b => route(b).passes.map(p => R.voiceUrl(p).split('/voice/')[1]).sort();
  eq(urls(R.parseBook(items, dirs({ t: again }))), ['zh_pulcherrima/s-261222.m4a', 'zh_pulcherrima/t_down-261222.m4a']);
  const ja = R.parseBook(items, dirs({ t: again }), tr('ja', { t: ['亀山島', '島。'], t_up: ['亀山島', '上り。'], t_down: ['亀山島', '下り。'], s: ['大渓駅', '駅です。'] }), stationNames);
  eq(ja.untranslated, []); eq(route(ja).passes.find(p => p.story.id === 't').text, '下り。');
  eq(urls(ja), ['ja_sadachbia/s-261222.m4a', 'ja_sadachbia/t_down-261222.m4a']);
});
check('日文那份：線名照表、地點用「間」、字幕在「、」與句點分頁', () => {
  const ja = tr('ja', { t: ['亀山島', '一文目です。二文目、です。'], t_up: ['亀山島', '上り。'], t_down: ['亀山島', '下り。'], s: ['大渓駅', '駅です。'] });
  const j = R.parseBook([item('t', ['外澳', '大溪']), item('s', ['大溪'])], dirs({ t: turtle }), ja, stationNames);
  eq(j.story('t').lineName, '宜蘭線'); eq(j.story('t').place, '外澳駅–大溪駅間');
  eq(route(j).passes.find(p => p.story.id === 't').tag, '大溪駅–外澳駅・左側に見える');
  eq(R.playPages({ story: j.story('t'), text: j.story('t').story, direction: null }), ['亀山島', '一文目です。', '二文目、です。']);
});
check('字幕的語言：換成那份的同一則、方向版照音檔名對、缺稿用原本那一則', () => {
  eq(R.captionLang('zh', 'en'), 'en'); eq(R.captionLang('ja', 'ko'), 'ko'); eq(R.captionLang('ja', 'fr'), 'ja');
  eq(R.captionLangStored('zh', 'zh'), null); eq(R.captionLangStored('ja', 'zh'), 'ja');
  const items = [item('t', ['外澳', '大溪']), item('s', ['大溪']), item('u', ['大溪'])];
  const zh = R.parseBook(items, dirs({ t: turtle }));
  const en = R.parseBook(items, dirs({ t: turtle }), tr('en', { t: ['Turtle Island', 'Generic.'], t_up: ['Turtle Island', 'Up.'],
    t_down: ['Turtle Island', 'Down version.'], s: ['Daxi', 'A station.'] }), stationNames);
  const ps = Object.fromEntries(route(zh).passes.map(p => [p.story.id, p]));
  const south = R.captionPass(ps.t, en);
  eq(south.story.lang, 'en'); eq(south.direction.audio, 't_down'); eq(south.text, 'Down version.');
  eq(south.tag, "Daxi–Wai'ao · Visible on the left"); eq(south.enterSec, ps.t.enterSec);
  eq(R.voicePages(south), ['Turtle Island', 'Down version.']);
  eq(R.captionPass(ps.s, en).text, 'A station.');
  ok(R.captionPass(ps.u, en) === ps.u, '英文稿缺這一則＝中文原本那一則');
  ok(R.captionPass(ps.s, null) === ps.s); ok(R.captionPass(ps.s, zh) === ps.s, '同一種語言不換');
  const en2 = R.parseBook(items, dirs({ t: turtle }), tr('en', { t: ['Turtle Island', 'Generic.'], t_up: ['Turtle Island', 'Up.'] }), stationNames);
  const g = R.captionPass(ps.t, en2); eq(g.direction, null); eq(g.text, 'Generic.');
});
check('缺翻譯：那一則不收、缺一個方向就整則用通用版；翻譯檔壞了整份不出', () => {
  const en = tr('en', { t: ['Turtle Island', 'Generic.'], t_up: ['Turtle Island', 'Up.'] });
  const b = R.parseBook([item('t', ['外澳', '大溪']), item('s', ['大溪'])], dirs({ t: turtle }), en, stationNames);
  eq(b.story('s'), null); eq(b.story('t').directions, []); eq(b.untranslated.slice().sort(), ['s', 't_down']); eq(b.directionSkipped, []);
  eq(R.parseBook([item('s', ['大溪'])], null, '{bad', stationNames), null);
  eq(R.parseBook([item('s', ['大溪'])], null, { lang: 'fr', stories: {} }, stationNames), null);
});
check('英文字幕：照句子分頁、長句在逗號或空白切、接回去等於原文、不在 3.3 斷', () => {
  const long = 'The island is about 10 kilometers off the coast, 3.3 kilometers long and 1.7 kilometers wide, with cliffs, hot springs, sea caves and a lake.';
  const text = 'Mt. Ali rises high. ' + long + ' Done!';
  const s = R.parseBook([item('s', ['大溪'])], null, tr('en', { s: ['Daxi', text] }), stationNames).story('s');
  const pages = R.playPages({ story: s, text: s.story, direction: null });
  eq(pages[0], 'Daxi'); eq(pages[1], 'Mt.', '縮寫後面有空白會斷成一頁（只切不改）');
  eq(pages.slice(1).join(' '), text);
  ok(pages.every(p => p.length <= 68), JSON.stringify(pages));
  ok(!pages.some(p => p.endsWith('3.') || p.endsWith('1.')), JSON.stringify(pages));
  eq(R.playPageMs('Short.', 'en'), 3500); eq(R.playPageMs('x'.repeat(60), 'en'), 1500 + 75 * 60);
  eq(R.playPageMs('一'.repeat(20), 'zh'), R.playPageMs('一'.repeat(20)), '中文照舊');
});

// ── 二、網站自己的資料 ──
const BOOK = R.parseBook(readJson('data/rail_stories.json'), readJson('data/rail_story_directions.json'));
const CATALOG = readJson('i18n/stations.json');
const TBOOK = Object.fromEntries(['en', 'ja', 'ko'].map(l => [l, R.parseBook(readJson('data/rail_stories.json'),
  readJson('data/rail_story_directions.json'), readJson('data/rail_stories_' + l + '.json'), R.catalogNames(CATALOG))]));
const LINE_FILES = { tra_sched: 'tra', thsr_sched: 'thsr_track', afr_sched: 'afr', mrt: 'trtc', krtc: 'krtc', ntalrt: 'ntalrt',
  ntdlrt: 'ntdlrt', sanying: 'sanying', tmrt: 'tmrt', tymc: 'tymc' };
const LINES = Object.fromEntries(Object.entries(LINE_FILES).map(([sys, f]) => [sys, readJson('data/' + f + '.json').lines]));
const lineNames = (sys, id) => { const l = (LINES[sys] || []).find(x => x.id === id); return l ? l.stations.map(s => s.name) : null; };
const hms = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.round(s % 60)].map(v => String(v).padStart(2, '0')).join(':');

// 方向版有兩種：每個方向各有自己的字與音檔的，和只標站房（地標）在哪一側的（字與音檔照通用版，audio＝故事 id）。
const sideOnly = s => s.directions.length > 0 && s.directions.every(d => d.audio === s.id);
check('資料：386 則都收得進來；方向版 21 則各有自己的字、30 則只標左右', () => {
  eq(BOOK.stories.length, 386); eq(BOOK.skipped, []); eq(BOOK.directionSkipped, []);
  eq(new Set(BOOK.stories.map(s => s.id)).size, 386);
  eq([...new Set(BOOK.stories.map(s => s.rank + s.visibleLabel))].sort(), ['0車上看得到', '1部分路段看得到', '2不一定看得到', '3要下車']);
  const directed = BOOK.stories.filter(s => s.directions.length), sides = directed.filter(sideOnly);
  eq([directed.length - sides.length, sides.length], [21, 30]);
  eq(sides.filter(s => !s.notifiable || s.directions.some(d => d.story !== s.story) ||
    s.directions.map(d => d.side).sort().join() !== ['右側', '左側'].sort().join()).map(s => s.id), [], '只標左右的要看得到、字照通用版、兩個方向相反');
});
check('資料：中文寫法統一（西元年、中文和數字之間不空格、介紹有句尾標點、公制單位、古蹟用「指定」）', () => {
  const RULES = [['民國年', /民國[\d一二三四五六七八九十百、]+年/], ['中文和數字之間有空格', /[\u4e00-\u9fff，。、；：（）「」] +\d|\d +[\u4e00-\u9fff（「]/],
    ['立方米', /[立平]方米/], ['定古蹟用「登錄」', /登錄為(國|直轄市|市|縣)定古蹟/]];
  const bad = [];
  for (const s of BOOK.stories) {
    for (const [name, re] of RULES) for (const v of [s.name, s.intro, s.story]) if (re.test(v)) bad.push(s.id + ' ' + name + '「' + re.exec(v)[0] + '」');
    if (!/[。！？」]$/.test(s.intro)) bad.push(s.id + ' 介紹沒有句尾標點');
  }
  eq(bad, []);
});
check('資料：「聽完說說看」每則一句問句或一件事，最長 40 字', () => {
  const ask = readJson('data/rail_story_ask.json');
  eq(Object.keys(ask).sort(), BOOK.stories.map(s => s.id).sort());
  eq(Object.entries(ask).filter(([, q]) => typeof q !== 'string' || q.length < 8 || q.length > 40 || !/[？。]$/.test(q)).map(([id]) => id), []);
});
check('資料：每一則的線與站在網站的線檔找得到', () => {
  const bad = [];
  for (const s of BOOK.stories) {
    const names = lineNames(s.system, s.lineId);
    if (!names) { bad.push(s.id + ' 找不到線 ' + s.system + '|' + s.lineId); continue; }
    for (const n of s.stations) if (!names.includes(n)) bad.push(s.id + ' ' + s.lineId + ' 沒有站 ' + n);
  }
  eq(bad, []);
});
check('資料：方向版的 toward 是那條線的兩端、開始站找得到', () => {
  const bad = [];
  for (const s of BOOK.stories.filter(x => x.directions.length)) {
    const names = lineNames(s.system, s.directions[0].lineId);
    if (!names) { bad.push(s.id + ' 找不到線 ' + s.directions[0].lineId); continue; }
    const ends = new Set([names[0], names[names.length - 1]]);
    if (s.directions.length !== 2 || !s.directions.every(d => ends.has(d.toward))) bad.push(s.id + ' toward 不是兩端');
    const all = new Set(LINES[s.system].flatMap(l => l.stations.map(x => x.name)));
    for (const d of s.directions) for (const n of [d.from, d.to]) if (n && !all.has(n)) bad.push(s.id + ' ' + d.label + ' 找不到站 ' + n);
  }
  eq(bad, []);
});
check('資料：386 則字幕頁接起來等於原文、最長一頁不超過 44 字', () => {
  let longest = '';
  for (const s of BOOK.stories) {
    const p = { story: s, text: s.story, direction: null };
    const pages = R.playPages(p);
    eq(pages.join(''), s.name + s.intro + s.story, s.id);
    ok(pages.length >= 3, s.id + ' 只有 ' + pages.length + ' 頁');
    for (const x of pages) if (x.length > longest.length) longest = x;
  }
  ok(longest.length <= 44, '最長一頁 ' + longest.length + ' 字：' + longest);
});

const TRA = readJson('data/tra_schedule_dense.json').trains;
function traRoute(train) {
  const tr = TRA.find(t => t.train === train);
  ok(tr, '班表裡沒有 ' + train);
  const r = R.schedRoute(BOOK, 'tra_sched', tr.stops.map(s => s.name), tr.stops.map(s => s.arrSec), tr.stops.map(s => s.depSec), id => lineNames('tra_sched', id));
  return { tr, r, dep: n => tr.stops.find(s => s.name === n).depSec };
}
check('2173 次（基隆→嘉義）：沿途 82 則、三義–泰安三則平均分', () => {
  const { r, dep } = traRoute('2173');
  eq(r.passes.length, 82);
  const seg = r.passes.filter(p => p.place === '三義–泰安' || p.place === '泰安–三義');
  eq(seg.map(p => hms(p.enterSec)), ['12:31:45', '12:33:30', '12:35:15']);
  const fire = r.passes.find(p => p.story.id === 'w-015');
  eq(fire.direction && fire.direction.label, '南下'); ok(fire.text !== fire.story.story);
  ok(r.passes.every((p, i, a) => i === 0 || a[i - 1].enterSec <= p.enterSec), '照時間排');
  eq(dep('三義'), 45000);
});
check('4172 次（往蘇澳）：龜山島南下版、離開福隆就開始', () => {
  const { r, dep } = traRoute('4172');
  const t = r.passes.find(p => p.story.id === 'n-024');
  eq(t.direction.label, '南下'); eq(t.place, '大溪–外澳'); eq(t.placeLine, '宜蘭線・大溪–外澳之間');
  eq(t.tag, '大溪–外澳・左側看得到'); ok(t.text.includes('左手邊')); eq(t.enterSec, dep('福隆'));
  eq(R.playPages(t).join(''), t.story.name + t.story.intro + t.text);
});
check('4171 次（往樹林）：龜山島北上版、離開頭城才開始', () => {
  const { r, dep } = traRoute('4171');
  const t = r.passes.find(p => p.story.id === 'n-024');
  eq(t.direction.label, '北上'); eq(t.place, '外澳–大溪'); eq(t.enterSec, dep('頭城'));
});
check('高鐵：只停靠站的班表補上通過站，直達車也碰得到綁在跳過站的故事', () => {
  const trains = readJson('data/thsr_schedule_dense.json').trains;
  const line = LINES.thsr_sched.find(l => l.id === 'THSR').stations;
  const fast = trains.slice().sort((a, b) => a.stops.length - b.stops.length)[0];
  const stops = fast.stops.map(s => s.name);
  const full = R.withPassStations(stops, fast.stops.map(s => s.arrSec), fast.stops.map(s => s.depSec), line);
  const skipped = full.names.filter(n => !stops.includes(n));
  ok(skipped.length > 0, fast.train + ' 沒有跳站');
  ok(full.arrSec.every((t, i, a) => i === 0 || a[i - 1] <= t), '時刻要遞增');
  const r = R.schedRoute(BOOK, 'thsr_sched', full.names, full.arrSec, full.depSec, id => lineNames('thsr_sched', id));
  const raw = R.schedRoute(BOOK, 'thsr_sched', stops, fast.stops.map(s => s.arrSec), fast.stops.map(s => s.depSec), id => lineNames('thsr_sched', id));
  const hit = r.passes.filter(p => p.story.stations.length === 1 && skipped.includes(p.story.stations[0]));
  ok(hit.length > 0, fast.train + ' 跳過 ' + skipped.join('、') + '，但沒有綁在那幾站的故事');
  ok(r.passes.length > raw.passes.length, '補站後沒有多出故事');
});
check('高捷紅線：世運站分往岡山、往小港兩版', () => {
  const st = lineNames('krtc', 'KR');
  const up = R.metroRoute(BOOK, 'krtc', 'KR', st, 1).passes.find(p => p.story.id === 'm-053');
  const down = R.metroRoute(BOOK, 'krtc', 'KR', st, -1).passes.find(p => p.story.id === 'm-053');
  eq(new Set([up.direction.label, down.direction.label]).size, 2);
  eq([up.direction.label, down.direction.label].sort(), ['往小港', '往岡山'].sort());
});

check('資料：重錄過的配音檔名＝原本的名字加日期（舊檔留給已上架的 App）；只標左右的跟通用版同一支', () => {
  const names = BOOK.stories.flatMap(s => [[s.id, s.voice], ...s.directions.map(d => [d.audio, d.voice])]);
  eq(names.filter(([k, v]) => v !== k && !(v.startsWith(k + '-') && /^\d{6}$/.test(v.slice(k.length + 1)))), []);
  eq(BOOK.stories.filter(s => sideOnly(s) && s.directions.some(d => d.voice !== s.voice)).map(s => s.id), []);
});
check('只標左右的：真車次兩個方向標出相反的一側，字與音檔照通用版；綁支線的車站照主線看', () => {
  const pass = (id, ...stops) => { // 班表裡照順序停或通過這幾站的第一班
    const tr = TRA.find(t => { let at = -1; return stops.every(n => (at = t.stops.findIndex((s, i) => i > at && s.name === n)) >= 0); });
    ok(tr, '班表裡沒有 ' + stops.join('→'));
    return traRoute(tr.train).r.passes.find(p => p.story.id === id);
  };
  for (const [id, down, up, side] of [['n-017', ['竹北', '新竹', '香山'], ['香山', '新竹', '竹北'], '右側'], ['s-015', ['嘉北', '嘉義', '水上'], ['水上', '嘉義', '嘉北'], '左側'],
    ['c-029', ['田中', '二水', '林內'], ['林內', '二水', '田中'], '右側'], ['c-015', ['大肚', '追分', '彰化'], ['彰化', '追分', '大肚'], '左側']]) {
    const a = pass(id, ...down), b = pass(id, ...up);
    eq([a.seen, b.seen], [side + '看得到', (side === '右側' ? '左側' : '右側') + '看得到'], id);
    eq([a.text, b.text], [a.story.story, a.story.story], id);
    // 介面中文、字幕選英文：左右要跟著這班車（兩個方向共用一個音檔名，照音檔名找方向會拿錯邊）
    const cap = p => /left|right/.exec(R.captionPass(p, TBOOK.en).tag)?.[0];
    eq([cap(a), cap(b)], side === '右側' ? ['right', 'left'] : ['left', 'right'], id + ' 英文字幕');
    ok(R.voiceUrl(a).endsWith('/' + a.story.voice + '.m4a') && R.voiceUrl(b) === R.voiceUrl(a), id + ' 音檔 ' + R.voiceUrl(a));
  }
});

check('資料：英日韓 386 則與每一則方向版都有翻譯；英韓的字（名稱、地點、標籤、故事）沒有中文字', () => {
  const han = /[㐀-鿿]/;
  const zh = new Map(BOOK.stories.map(s => [s.id, s]));
  for (const l of ['en', 'ja', 'ko']) {
    const b = TBOOK[l];
    ok(b, l + ' 解析失敗'); eq(b.lang, l); eq(b.stories.length, 386, l); eq(b.untranslated, [], l); eq(b.directionSkipped, [], l);
    eq(b.stories.filter(s => s.directions.length).length, BOOK.stories.filter(s => s.directions.length).length, l);
    for (const s of b.stories) {
      ok(s.intro === '' && s.story !== zh.get(s.id).story, l + ' ' + s.id + ' 不是翻譯稿');
      eq(s.rank, zh.get(s.id).rank, l + ' ' + s.id);
      ok(s.directions.every(d => zh.get(s.id).directions.some(z => z.audio === d.audio && z.story !== d.story)), l + ' ' + s.id + ' 方向版');
    }
    if (l === 'en' || l === 'ko') {
      const leak = b.stories.flatMap(s => [s.name, s.story, s.lineName, s.place, s.placeLine, s.category, s.visibleLabel].concat(s.directions.map(d => d.story)))
        .filter(v => han.test(v));
      eq(leak.slice(0, 10), [], l + ' 裡有中文字（' + leak.length + '）');
    }
  }
});
check('資料：英日韓字幕頁接起來等於原文、每頁不超過上限', () => {
  const pagesOf = s => R.playPages({ story: s, text: s.story, direction: null });
  for (const [l, max] of [['en', 68], ['ko', 40]]) for (const s of TBOOK[l].stories) {
    const pages = pagesOf(s);
    eq(pages[0], s.name, l + ' ' + s.id);
    eq(pages.slice(1).join(' '), s.story.split(/\s+/).join(' '), l + ' ' + s.id);
    const over = pages.slice(1).filter(p => p.length > max);
    eq(over, [], l + ' ' + s.id);
  }
  let longest = '';
  for (const s of TBOOK.ja.stories) {
    const pages = pagesOf(s);
    eq(pages.join(''), s.name + s.story, 'ja ' + s.id);
    for (const p of pages) if (p.length > longest.length) longest = p;
  }
  ok(longest.length <= 44, '日文最長的一頁 ' + longest.length + ' 字：' + longest);
});
check('4172 次英文：龜山島用南下版英文、地點與哪一側是英文、音檔是英文預設聲音', () => {
  const tr0 = TRA.find(t => t.train === '4172');
  const r = R.schedRoute(TBOOK.en, 'tra_sched', tr0.stops.map(s => s.name), tr0.stops.map(s => s.arrSec), tr0.stops.map(s => s.depSec), id => lineNames('tra_sched', id));
  const t = r.passes.find(p => p.story.id === 'n-024');
  eq(t.direction.label, '南下'); eq(t.tag, "Daxi–Wai'ao · Visible on the left"); eq(t.placeLine, "Yilan Line · between Daxi and Wai'ao");
  ok(t.text.includes('left'), t.text);
  eq(R.voiceUrl(t), 'https://tiles.railisland.tw/rail-stories/voice/en_sulafat/n-024_down.m4a');
  // 中文介面、字幕選英文、朗讀選日文：字幕是英文那一則、音檔是日文資料夾的同一個檔名
  const z = traRoute('4172').r.passes.find(p => p.story.id === 'n-024');
  const cap = R.captionPass(z, TBOOK.en);
  eq(cap.text, t.text); eq(cap.tag, t.tag);
  eq(R.voiceUrl(z, null, 'ja'), 'https://tiles.railisland.tw/rail-stories/voice/ja_sadachbia/n-024_down.m4a');
});

check('中文字幕只在詞語之間換行：切完接回去是原文、標點不落行首、常見詞不拆', () => {
  const pages = new Set(BOOK.stories.flatMap(s => [s.story, ...s.directions.map(d => d.story)].filter(Boolean).flatMap(text => R.playPages({ story: s, text }))));
  ok(pages.size > 2000, '頁數 ' + pages.size);
  const whole = ['月台', '車站', '內灣', '台鐵', '觀景台', '地標', '一起', '鐵路', '隧道', '站房', '阿里山', '車庫', '新北市', '自行車道', '草間彌生'];
  const at = {};
  for (const page of pages) {
    const parts = R.phrases(page);
    eq(parts.join(''), page);
    ok(!parts.slice(1).some(p => /^[，。、；：！？）」』》]/.test(p)), JSON.stringify(parts));
    const cuts = new Set(); let n = 0;
    for (const p of parts) cuts.add(n += p.length);
    for (const w of whole) for (let i = page.indexOf(w); i >= 0; i = page.indexOf(w, i + 1)) {
      at[w] = (at[w] || 0) + 1;
      for (let k = i + 1; k < i + w.length; k++) ok(!cuts.has(k), w + '：' + parts.join('|'));
    }
  }
  for (const w of whole) ok(at[w], '資料裡沒有 ' + w);
  eq(R.phrases('把文化路和建國路兩邊接在一起，每天約有一萬八千人進出。').join('|'), '把文化路|和建國路|兩邊接在一起，|每天|約有一萬八千人|進出。');
});

// ── 三、網站有接上 ──
const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
check('index.html 載入 rail-stories.js', () => ok(html.includes('<script src="./rail-stories.js"></script>')));
check('資料檔用 ./data/ 字面路徑（data_manifest 掃得到）', () => {
  const files = ['rail_stories', 'rail_story_directions', 'rail_stories_en', 'rail_stories_ja', 'rail_stories_ko', 'rail_story_ask'].map(n => 'data/' + n + '.json');
  for (const f of files) ok(html.includes("'./" + f + "'"), 'index.html 沒有 ' + f);
  const m = readJson('data/data_manifest.json');
  for (const f of files) ok(m[f], 'data_manifest 沒有 ' + f);
});
check('故事畫面的字典有載入', () => ok(html.includes('<script src="./i18n/rail-stories-translations.js"></script>')));
check('App 打包清單有 rail-stories.js', () => ok(readFileSync(path.join(ROOT, 'app/scripts/prepare-web.mjs'), 'utf8').includes("'rail-stories.js'")));
check('CSP 的 media-src 放行配音網域', () => {
  const line = readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n').find(l => l.includes('Content-Security-Policy')) || '';
  const media = (line.match(/media-src[^;]*/) || [''])[0];
  ok(media.includes('https://tiles.railisland.tw'), media || '找不到 media-src');
});

console.log(`verify_rail_stories：${pass} 項通過，${fails.length} 項失敗`);
if (fails.length) { for (const f of fails) console.log('  ✘ ' + f); process.exit(1); }
