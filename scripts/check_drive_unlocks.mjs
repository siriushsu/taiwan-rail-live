// 開列車的解鎖：16 款直接開、61 款各在一組，每款早一步不給、到門檻才給，只開手上有的車就拿得到全部，舊紀錄讀進來要補發，今日任務的題目檔還夠用。
// 用法：node scripts/check_drive_unlocks.mjs   有一項不對離開碼就是 1。
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = (url) => fileURLToPath(String(url));
globalThis.fetch = async (url) => ({ ok: true, text: async () => fs.readFileSync(file(url), 'utf8'), json: async () => JSON.parse(fs.readFileSync(file(url))) });
const memory = (seed = {}) => { const box = new Map(Object.entries(seed)); return { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)) }; };
const web = memory();
globalThis.location = { search: '?lang=en' };
Object.defineProperty(globalThis, 'localStorage', { value: web, configurable: true });
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ VEHICLES, byId, lineStatus }, { GROUPS }, { status, suggest }, { createProgress, KEY }, { default: WORDS }, { t }, { loadLines }, { loadTrack }] =
  await Promise.all(['data/vehicles.js', 'data/unlocks.js', 'core/unlock.js', 'core/progress.js', 'i18n/unlock.js', 'i18n/index.js', 'core/lines.js', 'core/track.js'].map(load));

const errors = [], must = (ok, text) => { if (!ok) errors.push(text); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const taipei = (n = 0) => new Date(Date.now() + 288e5 + n * 864e5).toISOString().slice(0, 10);

// 一、每款車剛好在一組，或在直接開的名單；直接開的車每條路線、每個方向都有一款能開
const FREE = 'emu500 dr1000 700t c371 c321 wenhu y100 airportlocal sanying taichung kaohsiung danhai ankeng caf dl39 tschitachi'.split(' ');
const locked = GROUPS.flatMap((g) => g.cars.map(([, id]) => id));
must(FREE.length === 16 && locked.length === 61, `應該是 16 款直接開、61 款要條件，現在 ${FREE.length}、${locked.length}`);
for (const id of [...FREE, ...locked]) must(VEHICLES.some((v) => v.id === id), `車表沒有 ${id}`);
for (const { id } of VEHICLES) must([...FREE, ...locked].filter((x) => x === id).length === 1, `${id} 應該剛好出現一次`);
const lines = await loadLines(), dirs = lines.flatMap((l) => l.dirs), at = (id) => dirs.find((d) => d.id === id);
for (const { id } of dirs) must(FREE.some((car) => lineStatus(byId(car), id)), `${id} 沒有一開始就能開的車`);
const cover = /COVER = \[([^\]]+)\]/.exec(fs.readFileSync(file(new URL('../drive/ui/menu.js', import.meta.url)), 'utf8'))[1].match(/\w+/g);
must(cover.every((id) => FREE.includes(id)), `首頁「挑一款車」的圖要用一開始就能開的車，現在是 ${cover}`);

// 二、四語文字
for (const [key, row] of Object.entries(WORDS)) {
  must(row.length === 4 && row.every((x) => x.trim()), `${key} 四語沒有寫齊`);
  const holes = row.map((x) => [...new Set(x.match(/\{\w+/g))].sort().join());
  must(holes.every((x) => x === holes[0]), `${key} 四語要填的空格不一樣`);
}
const used = new Set(['unlock.loco.first']);
for (const g of GROUPS) {
  used.add(`unlock.${g.id}.name`);
  for (const [need, id] of g.cars) for (const part of ['how', 'left', 'now', 'done', 'next', 'goal']) {
    const base = `unlock.${g.id}.${part}`, key = WORDS[`${base}.${id}`] ? `${base}.${id}` : base, line = `unlock.${g.id}.at.${id}`;
    used.add(key);
    if (!WORDS[key]) { errors.push(`少了 ${key}`); continue; }
    if (WORDS[key][0].includes('{at}')) { used.add(line); must(WORDS[line], `少了 ${line}`); }
    for (const n of [1, need]) must(!/[{}|]/.test(t(key, { n, at: t(line), name: id })), `${key} 填完還有括號`);
  }
}
for (const key of Object.keys(WORDS)) must(used.has(key), `${key} 沒有人用`);
must(t('unlock.emu.left', { n: 1 }) === '1 more run to unlock' && t('unlock.emu.left', { n: 2 }) === '2 more runs to unlock', '英文單複數不對');

// 三、每款車從 0 推到滿。一步加一點，到門檻才給、早一步不給、回頭開同一段不多算
const hops = (dir) => dir.stations.slice(1).map((st, i) => ({ dirId: dir.id, from: dir.stations[i].name, to: st.name }));
const stop = (hop, more) => ({ ...hop, stops: true, complete: true, error: 0.1, late: 0, length: 1000, total: 85, points: 85, grade: 'jia', ...more });
const run = (stops, { m = 0, car = 'emu500', greets = [], task, won = true, gap = null, points = 80 } = {}) =>
  [{ stops, distance: m, assist: 'easy', failed: false, total: 80, grade: 'yi', points, gap, greet: { list: greets.map((id) => ({ id, kind: 'crossing', name: id })) }, ...(task && { mission: { state: won ? 'won' : 'lost' } }) }, { vehicleId: car, dirId: stops[0]?.dirId, taskId: task }];
const pass = (hop, more) => stop(hop, { stops: false, error: null, ...more });
// 停過的站：通過不停的不算；倒著開再停一次同樣的站不能再加
const newStops = (ids) => {
  const seen = new Set();
  return ids.flatMap((id) => hops(at(id))).flatMap((hop) => { const plus = !seen.has(hop.to); seen.add(hop.to); return [[0, run([pass(hop)])], [plus, run([stop(hop)])]]; });
};
const newLines = (ids) => {
  const seen = new Set();
  return ids.flatMap((id) => { const line = id.replace(/-[ab]$/, ''), plus = !seen.has(line); seen.add(line); return [[0, run([pass(hops(at(id))[0])])], [plus, run([stop(hops(at(id))[0])])]]; });
};
const first = hops(at('tra-coast-a'));
const far = (none, cars, n) => [...none.map((car) => [0, run([], { m: 9e5, car })]), ...Array.from({ length: n * 2 }, (_, i) => [0.5, run([], { m: 500, car: cars[i % cars.length] })])];
const plans = {
  runs: (n) => [[0, run([stop(first[0], { complete: false })], { m: 900 })], [0, run([stop(first[0], { error: null })])], ...Array.from({ length: n }, () => [1, run([stop(first[0])])])],
  stops: (n, on) => newStops(on), lines: (n, on) => newLines(on),
  km: (n) => far(['caf', 'dl39', '700t'], ['emu500', 'dr1000', 'e200', 'ct273'], n), loco: (n) => far(['emu500', 'dl39', 'tsc346'], ['e200', 'e1000', 'r20', 'ct273'], n),
  you: () => dirs.flatMap(hops).flatMap((hop) => [[0, run([stop(hop)])], [1, run([stop(hop, { grade: 'you', points: 97 })])], [0, run([stop(hop, { points: 104 })])]]),
  greets: (n) => Array.from({ length: n }, (_, i) => [[1, run([], { greets: [`x${i}`] })], [0, run([], { greets: [`x${i}`, `r-${i}`] })]]).flat(),
  daily: (n) => Array.from({ length: n }, (_, i) => [[0, run([], { task: `daily ${taipei(i * 3)}`, won: false })], [1, run([], { task: `daily ${taipei(i * 3)}` })], [0, run([], { task: `fun-${i}` })]]).flat(),
};
const read = (p, id) => status(p).groups.find((g) => g.id === id);
for (const g of GROUPS) for (const on of new Set(g.cars.map(([, , own]) => own ?? g.on))) {   // 同一組裡看的線不同，就分開推
  const cars = g.cars.filter(([, , own]) => (own ?? g.on) === on), need = Math.max(...cars.map(([n]) => n)), p = createProgress({ storage: memory() });
  let want = 0;
  for (const [plus, step] of plans[g.count](need, dirs.map((d) => d.id).filter((id) => on?.test(id.replace(/-[ab]$/, ''))))) {
    const had = want, got = p.record(...step).newCars.filter((id) => cars.some(([, car]) => car === id));
    want += +plus;
    const due = cars.filter(([n]) => had < n && n <= want).map(([, id]) => id), now = read(p, g.id).cars.filter((c) => cars.some(([, id]) => id === c.id));
    if (now.some((c) => c.have !== want || c.got !== status(p).open(c.id)) || !same(got, due)) { errors.push(`${g.id}：應該是 ${want}、拿到 ${due}，現在 ${now[0].have}、${got}`); break; }
    if (want >= need) break;
  }
  must(want >= need, `${cars.map(([, id]) => id)} 最多只推得到 ${want}，要 ${need}`);
}
{
  const p = createProgress({ storage: memory() });
  p.record(...run([stop(first[0])]));
  p.record(...run([pass(first[0], { points: 999 })]));
  must(read(p, 'local').cars[0].have === 1, '通過不停的成績不能蓋掉停過的紀錄');
}

// 四、舊紀錄補發、兩個分頁、清除、車庫、當天差最少秒的一次
{
  const old = { v: 1, legs: Object.fromEntries(hops(at('thsr-main-a')).slice(0, 4).map((h) => [`${h.dirId}|${h.from}>${h.to}`, { dirId: h.dirId, score: 95, points: 95, grade: 'you', error: 0.2 }])),
    vehicles: { ck101: { runs: 3, m: 31000 } }, tasks: { 'daily 2026-12-25': { won: true, points: 90 } }, totalM: 31000, runs: 3 };
  const store = memory({ [KEY]: JSON.stringify(old) }), p = createProgress({ storage: store }), due = ['emu400', 'e200', 'r200', 'emu800r', 'shinkansen0'];
  must(same(Object.keys(p.data().cars).sort(), due.sort()) && !p.recovered, `舊紀錄應該補發 ${due}，現在 ${Object.keys(p.data().cars)}`);
  must(same(JSON.parse(store.getItem(KEY)).cars, p.data().cars), '補發的車沒有存檔');
  must(status(p).owned === 21 && status(p).total === 77 && !status(p).open('ck101'), `能開的應該是 21／77，以前開過但條件沒到的車不算，現在 ${status(p).owned}／${status(p).total}`);
  const twin = createProgress({ storage: store });
  p.record(...run([stop(first[0])]));
  twin.record(...run([stop(first[1])]));
  must(p.data().runs === 5 && createProgress({ storage: store }).data().runs === 5 && status(p).owned === 21, '兩個分頁各開一趟，不能互相蓋掉');
  p.reset();
  must(!Object.keys(p.data().cars).length && status(p).owned === 16, '清除紀錄要連拿到的車一起清');
  must(same(status(p).near, { id: 'emu400', left: 1, group: 'emu' }), '新玩家最接近的應該是再開一趟拿 EMU400');
  web.setItem('railisland.drive.garage', '["emu400","juguang","ct273"]');
  must(status(p).owned === 18 && status(p).open('ct273') && !read(p, 'steam').cars[4].got, '車庫有的車要直接能開');
  // 本來就能開的車達成了放 reached，不說成新拿到
  const once = () => { const q = createProgress({ storage: memory() }); return [q, () => { const { newCars, reached } = q.record(...run([stop(first[0])])); return [newCars, reached]; }]; };
  must(same(once()[1](), [[], ['emu400']]), '車庫已經有的車，達成時不能說成新拿到');
  web.setItem('railisland.drive.garage', '');
  must(same(once()[1](), [['emu400'], []]), '第一次達成要說新拿到');
  const task = `daily ${taipei()}`, legs = first.slice(0, 2).map((h) => stop(h));
  for (const [gap, points, won] of [[90, 80, true], [40, 70, false], [null, 95, true], [60, 90, true]]) p.record(...run(legs, { task, gap, points, won }));
  must(same([p.task(task).gap, p.task(task).n, p.task(task).points, p.task(task).won], [40, 2, 95, true]), '當天差最少秒的一次要跟分數最好的一次分開留');
  must(!('gap' in createProgress({ storage: memory({ [KEY]: JSON.stringify(old) }) }).task('daily 2026-12-25')), '沒有秒數就不寫');
}

// 五、不會卡關：從 16 款出發，只開手上有的車（不試開、不接手，今日任務只記過關、站與公里都不算），照建議開，每一趟那一組的數字都要變多
const tracks = new Map(await Promise.all(dirs.map(async (d) => [d.id, await loadTrack(d.id)]))), clock = Date.now, log = process.argv.includes('--log') ? console.log : () => {};
let later = 0;
Date.now = () => clock() + later * 864e5;                    // 今日任務一天一題，拿它就要過一天
const have = (p, group, id) => read(p, group).cars.find((c) => c.id === id).have;
/** 朝這一款開一趟，回傳開了什麼；做不到就記下來、回傳 null */
function trip(p, group, id) {
  const go = suggest(group, p, { lines, id }), before = have(p, group, id), loco = VEHICLES.some((v) => v.system === 'tra' && v.loco && status(p).open(v.id));
  if (go === 'daily') { p.record(...run([], { task: `daily ${new Date(Date.now() + 288e5).toISOString().slice(0, 10)}` })); later++; } else {
    const { dirId, fromStop, vehicleId } = go === 'quick' ? { dirId: 'tra-yilan-a', fromStop: 0, vehicleId: 'emu500' } : go, dir = at(dirId);
    if (!dir || !status(p).open(vehicleId) || !lineStatus(byId(vehicleId), dirId)) { errors.push(`${id} 建議 ${JSON.stringify(go)} 不能開`); return null; }
    const { stations, spots } = tracks.get(dirId), to = Math.min(fromStop + 3, dir.stations.length - 1);
    p.record(...run(hops(dir).slice(fromStop, to).map((h) => stop(h, { grade: 'you' })), { m: Math.abs(dir.stations[to].s - dir.stations[fromStop].s), car: vehicleId, greets: spots.filter((x) => x.m >= stations[fromStop].m && x.m < stations[to].m).map((x) => x.id) }));
  }
  if (have(p, group, id) <= before && (group !== 'loco' || loco)) { errors.push(`${id} 照建議開了 ${JSON.stringify(go)}，數字沒有變多`); return null; }   // 還沒有機車頭時，先去拿第一台
  return go;
}
function chase(p, group, id) {
  let n = 0;
  while (!status(p).open(id) && n < 80 && trip(p, group, id)) n++;
  must(status(p).open(id), `${id} 照建議開 ${n} 趟還沒拿到`);
  return n;
}
const fresh = () => createProgress({ storage: memory() }), every = GROUPS.flatMap((g) => g.cars.map(([, id]) => [g.id, id]));
log(`從頭直接衝那一款要幾趟：${every.map(([group, id]) => `${id} ${chase(fresh(), group, id)}`).join('、')}`);
for (const [name, order] of [['照表一組一組開', every], ['倒著一組一組開', [...every].reverse()]]) {
  const p = fresh(), n = order.reduce((sum, [group, id]) => sum + chase(p, group, id), 0);
  must(status(p).owned === 77, `${name}，${n} 趟只有 ${status(p).owned} 款`);
  log(`${name}：${n} 趟全拿到`);
}
{
  const p = fresh();
  let n = 0;
  for (let near; (near = status(p).near) && n < 300 && trip(p, near.group, near.id);) n++;
  must(status(p).owned === 77, `照首頁提示開 ${n} 趟只有 ${status(p).owned} 款`);
  must(n >= 80 && n <= 110, `照首頁提示全拿要 ${n} 趟，應該在 80～110 趟`);
  log(`照首頁提示一路開：${n} 趟全拿到`);
}
Date.now = clock;
must(suggest('daily', fresh(), { lines }) === 'daily' && suggest('emu', fresh(), { lines }) === 'quick', '今日任務與老電車的建議不對');

// 六、今日任務的題目檔，從今天起還要連著夠用 60 天
const book = new URL('../drive/data/daily.json', import.meta.url), { days } = fs.existsSync(book) ? JSON.parse(fs.readFileSync(book)) : { days: {} };
let left = 0;
while (days[taipei(left)]) left++;
must(left >= 60, `今日任務的題目只排到 ${left} 天後（重產：node scripts/build_drive_daily.mjs）`);

if (errors.length) { console.error(`開列車解鎖檢查沒過（${errors.length} 項）\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log(`開列車解鎖檢查通過：${FREE.length} 款直接開、${locked.length} 款分 ${GROUPS.length} 組，照建議開每一款都拿得到，今日任務還有 ${left} 天的題目`);
