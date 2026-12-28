#!/usr/bin/env node
// 機務段存檔（my-train-yard.js）：排 12 股、停車、塗裝與編組的格式、開一趟記里程、兩台裝置合併。純 Node，一秒內跑完。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), store = new Map();
const box = { localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } };
vm.createContext(box);
for (const f of ['my-train-plan.js', 'my-train-yard.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), box, { filename: f });
const Y = box.MyTrainYard, P = box.MyTrainPlan;
let bad = 0;
const same = (label, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want), ok = a === b; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `\n      得到 ${a}\n      應為 ${b}`}`); };
const id = n => 'my:test' + String(n).padStart(6, '0'), park = (name, more = {}) => ({ name, modelId: 'e200', firstDay: null, hand: {}, earned: {}, look: {}, ...more });
const train = (n, track) => ({ id: id(n), name: '車' + n, modelId: 'emu800', sys: 'tra_sched', track });
const names = rows => rows.map(r => (r ? r.id.slice(-2) : '--')).join(' ');
const empty = { v: 1, items: [], gone: [] };

// 排股
let yard = Y.put(Y.put(empty, id(21), { slot: 7, park: park('停八') }, 10), id(22), { slot: 0, park: park('想停一') }, 10);
same('排了班的車照股號坐，停著的車被佔走就往下找空股', names(Y.layout([train(1, 0), train(2, 3), train(3, null)], yard).rows), '01 03 22 02 -- -- -- 21 -- -- -- --');
same('第一條空股', Y.freeSlot([train(1, 0), train(2, 3), train(3, null)], yard), 4);
same('自己記的股號比車隊那邊的優先', names(Y.layout([train(1, 0)], Y.put(empty, id(1), { slot: 11 }, 10)).rows), '-- -- -- -- -- -- -- -- -- -- -- 01');
const full = Array.from({ length: 11 }, (_, i) => train(i + 1, i < 6 ? i : null));
let both = Y.put(Y.put(empty, id(31), { park: park('最後一股') }, 10), id(32), { park: park('停不下') }, 10);
same('12 股停滿，多的待命，不會不見', (({ rows, standby }) => [rows.filter(Boolean).length, standby.map(e => e.id)])(Y.layout(full, both)), [12, [id(32)]]);
same('停滿就沒有空股', Y.freeSlot(full, both), -1);
same('同一列車排了班就不再當停著的車算第二次', Y.layout([train(21, null)], yard).rows.filter(Boolean).length, 2);

// 設計的格式
same('色碼轉大寫、認不得的丟掉、腰帶可以跟車身', Y.design({ paint: { body: '#1e6ec4', band: 'body', roof: 'red', nose: '#FFFFFF' }, pattern: 99, no: ' 1234567 ' }), { paint: { body: '#1E6EC4', band: 'body' }, pattern: 0, coach: null, count: null, no: '123456', bare: false });
same('客車跟節數要成對', [Y.design({ coach: 'fuxing', pattern: 1 }).coach, Y.design({ coach: 'fuxing', count: 5 }).count], [null, 5]);
const { AREAS, PATTERNS } = await import('../rail-3d/livery-paint.js'), kept = Y.design({ paint: Object.fromEntries(AREAS.map(([k]) => [k, '#123456'])), pattern: 1 });
same('塗裝公式裡的每一種圖案、每一個部位都存得進去', [PATTERNS.map((_, i) => Y.design({ paint: { body: '#123456' }, pattern: i }).pattern), Object.keys(kept.paint)], [PATTERNS.map((_, i) => i), AREAS.map(([k]) => k)]);
// 自己設計的車體：train-spec.js 認得的每一種樣子都要存得進去，壞值丟掉，兩台裝置來回不變
const S = await import('../rail-3d/train-spec.js'), { STARTS } = await import('../my-train-designer.js'), keep = d => Y.design(JSON.parse(JSON.stringify(S.pack(d))));
for (const st of STARTS) { const d = S.tidy({ ...S.BASE, ...st.d }), back = S.unpack(keep(d)); same(`設計頁的「${st.name}」存了讀得回來`, back, S.unpack(S.pack(d))); }
same('車體的壞值丟掉、節數有上限', (b => [Object.keys(b).sort(), b.cars.length])(Y.design({ body: { nose: 'round', '<b>': 1, win: '<script>', L: 'x y', H: 3.5, topLamp: true, cars: Array(40).fill('seat').concat('<i>') } }).body), [['H', 'cars', 'nose', 'topLamp'], 11]);
same('沒有車頭的不算車體', Y.design({ body: { L: 9 } }), null);
same('什麼都沒改就是沒有設計', Y.design({ paint: {}, pattern: 0, no: ' ' }), null);

// 開一趟
const day1 = Y.addRun(park('海風'), 'dev-a', { km: 12.34, stops: 3 }, '2026-12-27'), day2 = Y.addRun(day1, 'dev-a', { n: 0, km: 5, stops: 1 }, '2026-12-28');
same('第一趟拿到首航，公里與站數累加，接著開不多算一趟', [day2.firstDay, day2.earned, day2.hand['dev-a']], ['2026-12-27', { maiden: '2026-12-27' }, { n: 1, km: 17.3, stops: 4, meets: 0 }]);

// 讀寫
box.MyTrainYard.save(Y.put(empty, id(40), { slot: 3, design: { no: 'E215' }, park: park('存檔') }, 99));
same('存了讀得回來', (({ items }) => items.map(x => [x.slot, x.design.no, x.park.name, x.u]))(Y.load()), [[3, 'E215', '存檔', 99]]);
store.set('trainmap-my-yard-v1', '{壞掉');
same('存檔壞掉就當成空的', Y.load().items.length, 0);

// 兩台裝置合併
const cloudOf = y => { const c = Y.toCloud(y); return { ...c, items: c.items.map(i => ({ ...i, value: Y.cloudValue(i.value) })) }; };
for (const st of STARTS) { const y = Y.put(empty, id(41), { slot: 1, park: park('設計'), design: S.pack(S.tidy({ ...S.BASE, ...st.d })) }, 100), c = cloudOf(y); same(`「${st.name}」雲端來回一趟內容不變`, Y.fromCloud(Y.merge(c, c)).items[0].design, Y.design(y.items[0].design)); }
const phone = Y.put(empty, id(50), { slot: 2, design: { no: 'A' }, park: park('手機改的', { hand: { 'device-p': { n: 3, km: 30, stops: 6, meets: 0 } }, firstDay: '2026-12-20' }) }, 200);
const desk = Y.put(empty, id(50), { slot: 5, design: { no: 'B' }, park: park('桌機改的', { hand: { 'device-d': { n: 1, km: 8, stops: 2, meets: 0 } }, firstDay: '2026-12-25', earned: { maiden: '2026-12-25' } }) }, 300);
const one = Y.merge(cloudOf(phone), cloudOf(desk)), two = Y.merge(cloudOf(desk), cloudOf(phone));
same('兩邊先後順序不同，合併結果一樣', one, two);
same('名字、設計、股道用後改的；里程兩台都算；首航取早的', (v => [v.park.name, v.design.no, v.slot, Object.keys(v.park.hand).sort(), v.park.firstDay])(one.items[0].value), ['桌機改的', 'B', 5, ['device-d', 'device-p'], '2026-12-20']);
same('一邊刪了、另一邊沒再改，就是刪了', Y.merge(cloudOf(Y.drop(desk, id(50), 400)), cloudOf(phone)).items.length, 0);
same('刪掉之後又改過的留著', Y.merge(cloudOf(Y.drop(phone, id(50), 250)), cloudOf(desk)).items.length, 1);
same('雲端來回一趟內容不變', Y.fromCloud(cloudOf(desk)).items, JSON.parse(JSON.stringify(desk.items)).map(({ id, u, slot, design, park }) => ({ id, slot, design: Y.design(design), park: Y.cloudValue({ id, u, slot, design, park }).park, u })));

// 停著的車排了班
const moved = Y.absorb([{ ...train(50, null), hand: {}, earned: {}, firstDay: null, look: {} }], desk);
same('排了班就把停車時的里程與成就帶過去，設計留著', [moved.trains[0].hand, moved.trains[0].earned, moved.yard.items[0].park, moved.yard.items[0].design.no], [{ 'device-d': { n: 1, km: 8, stops: 2, meets: 0 } }, { maiden: '2026-12-25' }, null, 'B']);
same('沒有要搬的就不動存檔', Y.absorb([train(1, 0)], desk), null);

// 手機開了停著的車還沒同步，桌機先把它排了班：手機那趟要併進車隊，不管哪一台先同步
const rode = Y.put(desk, id(50), { park: Y.addRun(desk.items[0].park, 'device-p', { km: 25, stops: 5 }, '2026-12-28') }, 300), sched = Y.put(desk, id(50), { park: null }, 500);
for (const [who, l, c] of [['手機先', rode, sched], ['桌機先', sched, rode]]) {
  const m = Y.merge(cloudOf(l), cloudOf(c)), out = Y.absorb([{ ...train(50, null), hand: desk.items[0].park.hand, earned: {}, firstDay: null, look: {} }], Y.fromCloud(m), m.late);
  same(`排班前在另一台開的那趟不會不見（${who}同步）`, [m.items[0].value.park, Object.fromEntries(Object.entries(out.trains[0].hand).map(([k, h]) => [k, h.km]))], [null, { 'device-d': 8, 'device-p': 25 }]);
}
same('排了班的車沒有遺漏的紀錄時，合併不會多帶東西', Y.merge(cloudOf(sched), cloudOf(sched)).late, []);

// 同一趟回來過再接著開：公里多的是新的，雲端的舊值蓋不掉
const more = Y.put(rode, id(50), { park: Y.addRun(rode.items[0].park, 'device-p', { n: 0, km: 7, stops: 1 }, '2026-12-28') }, 300);
same('同一趟後來又開的公里留得住', [[more, rode], [rode, more]].map(([l, c]) => Y.merge(cloudOf(l), cloudOf(c)).items[0].value.park.hand['device-p'].km), [32, 32]);
const ft = km => { const f = train(1, 0); return { trains: [{ ...f, name: '車', from: 'a', to: 'b', via: null, dir: null, pattern: 'all', depSec: 1, color: '#000', ...P.fleetFields({ u: 9, hand: { 'device-p': { n: 1, km, stops: 2, meets: 0 } } }) }], earned: {}, gone: [] }; };
same('車隊那邊也一樣', [[17, 10], [10, 17]].map(([l, c]) => P.fleetMerge(P.fleetToCloud(ft(l)), P.fleetToCloud(ft(c))).items[0].value.hand['device-p'].km), [17, 17]);

// 舊分頁不認得新車款：存檔與同步都原樣留著，只是不排股、不算進來
const future = Y.put(empty, id(60), { slot: 1, park: { ...park('新車'), modelId: 'model-2030' } }, 100), back = Y.fromCloud(Y.merge(cloudOf(Y.put(empty, id(61), { slot: 2, park: park('舊車') }, 200)), cloudOf(future)));
same('不認得的車款同步後原樣留著', back.items.find(x => x.id === id(60)).park, JSON.parse(JSON.stringify(Y.fromCloud(cloudOf(future)).items[0].park)));
same('不認得的車款不排股、不當成一列車', [names(Y.layout([], back).rows), Y.asFleet([], back).map(x => x.id), Y.asTrain(back.items.find(x => x.id === id(60)))], ['-- -- 61 -- -- -- -- -- -- -- -- --', [id(61)], null]);
same('車款代號不像樣的還是丟掉', Y.cloudValue({ id: id(62), park: { ...park('壞'), modelId: '<b>' } }).park, null);
console.log(bad ? `\n${bad} 條沒過` : '\n全部通過');
process.exit(bad ? 1 : 0);
