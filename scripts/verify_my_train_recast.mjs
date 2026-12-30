#!/usr/bin/env node
// 空想地圖（my-train-recast.js）：換車先後、存檔清洗、帳號分開、換上去的車組得出來且不比原本那班車長。純 Node，幾秒內跑完。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), store = new Map(), at = (...p) => path.join(ROOT, ...p);
let uid = null, bad = 0;
const box = { localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, userDataActiveUid: () => uid };
vm.createContext(box);
vm.runInContext(fs.readFileSync(at('my-train-recast.js'), 'utf8'), box, { filename: 'my-train-recast.js' });
const R = box.MyTrainRecast;
const same = (label, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want), ok = a === b; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `\n      得到 ${a}\n      應為 ${b}`}`); };
const rule = (scope, sys, key, modelId, more = {}) => ({ scope, sys, key, line: '', day: null, modelId, own: null, ...more });
const DAY = '2026-12-29', carOf = r => (r.own === 'my:gone0000' ? null : { modelId: r.modelId, design: r.own ? { no: r.own } : null, name: r.modelId });
const trip = (...ids) => ({ stops: ids.map(id => ({ segLn: { id } })) });
const ask = (rules, id, meta, tr, on = true) => { const c = R.compile({ on, rules }, { day: DAY, carOf }), hit = c.any ? R.pick(c, id, meta, tr) : null; return hit && hit.modelId; };

// ── 規則先後 ──
const tra = no => ({ systemId: 'tra_sched', trainNo: no }), metro = routeId => ({ systemId: 'mrt', routeId });
const all = [rule('sys', 'tra_sched', '', 'ct273'), rule('line', 'tra_sched', 'PINGXI', 'dl25'), rule('train', 'tra_sched', '1234', 'emu3000')];
same('先換系統、再換一條線、再換一班：各自看到最後換的', [ask(all, 'x', tra('1234'), trip('PINGXI')), ask(all, 'x', tra('9'), trip('PINGXI')), ask(all, 'x', tra('9'), trip('yilan'))], ['emu3000', 'dl25', 'ct273']);
same('最後換整個系統，前面單獨換過的一起變', ask([...all].reverse(), 'x', tra('1234'), trip('PINGXI')), 'ct273');
same('走過好幾條線的車整趟都換；兩條都換過就看後來設的', [ask([rule('line', 'tra_sched', 'yilan', 'dl25')], 'x', tra('1'), trip('north', 'yilan', 'beihui')), ask([rule('line', 'tra_sched', 'yilan', 'dl25'), rule('line', 'tra_sched', 'north', 'emu3000')], 'x', tra('1'), trip('north', 'yilan'))], ['dl25', 'emu3000']);
same('中和新蘆線的兩個分支算同一條', [R.lineKey('O_LUZHOU'), R.lineKey('O_XINZHUANG'), R.lineKey('BL'), ask([rule('line', 'mrt', 'O', 'ct273')], 'x', metro('O_LUZHOU'))], ['O', 'O', 'BL', 'ct273']);
same('別條線、別的系統不受影響', [ask([rule('line', 'mrt', 'O', 'ct273')], 'x', metro('R')), ask([rule('sys', 'mrt', '', 'ct273')], 'x', { systemId: 'krtc', routeId: 'KR' })], [null, null]);
same('捷運的單班認那台車，只到當天', [ask([rule('train', 'mrt', 'BR:7', 'dl25', { day: DAY })], 'BR:7', metro('BR')), ask([rule('train', 'mrt', 'BR:7', 'dl25', { day: DAY })], 'BR:8', metro('BR')), ask([rule('train', 'mrt', 'BR:7', 'dl25', { day: '2026-12-28' })], 'BR:7', metro('BR'))], ['dl25', null, null]);
same('關掉就全部是真的車', ask(all, 'x', tra('1234'), trip('PINGXI'), false), null);
same('設計過的車拿走了就略過那一條', ask([rule('sys', 'mrt', '', 'e200', { own: 'my:gone0000' }), rule('line', 'mrt', 'R', 'dl25')], 'x', metro('BL')), null);
{ const c = R.compile({ on: true, rules: all }, { day: DAY, carOf }), a = R.pick(c, 'x', tra('1234'), null), b = R.pick(c, 'x', tra('1234'), null); same('同一班車每一幀拿到同一份（換一份就會重做車模）', a === b, true); }

// ── 存檔 ──
same('壞資料丟掉，同一個範圍只留最後一次', R.save({ v: 1, on: true, rules: [null, rule('all', 'mrt', '', 'dl25'), rule('line', 'mrt', '', 'dl25'), rule('sys', '<b>', '', 'dl25'), rule('sys', 'mrt', '', '<img>'), rule('sys', 'mrt', '', 'dl25'), rule('sys', 'mrt', '', 'ct273', { own: 'x' })] }) && R.load(), { v: 1, on: true, rules: [rule('sys', 'mrt', '', 'ct273')] });
same('最多留 80 條，舊的先走', (r => [r.length, r[0].key])((R.save({ v: 1, on: true, rules: Array.from({ length: 90 }, (_, i) => rule('train', 'tra_sched', String(i), 'dl25')) }), R.load().rules)), [80, '10']);
store.set('trainmap-my-fleet-owner', 'A'); uid = 'B';
same('換另一個帳號看不到前一個人的', R.load(), { v: 1, on: false, rules: [] });
uid = 'A';
same('同一個人登入後接手登入前的', R.load().rules.length, 80);
R.forget('A');
same('刪帳號會清乾淨', [...store.keys()].filter(k => k.startsWith('trainmap-my-recast')), ['trainmap-my-recast-v1:uid:B']);
store.set('trainmap-my-recast-v1:uid:A', '{壞');
same('讀到壞檔當作沒換過', R.load(), { v: 1, on: false, rules: [] });

// ── 編組：每種原本的車 × 每款車 ──
const { formationFor, assembleFormation } = await import(pathToFileURL(at('rail-3d/integration/formations.js')));
const { qFormation } = await import(pathToFileURL(at('rail-3d/integration/q-trains.js')));
const catalog = JSON.parse(fs.readFileSync(at('rail-3d/assets/blender-map-v1/manifest.json'), 'utf8')), sum = a => a.reduce((x, y) => x + y, 0);
const REAL = { 文湖線: { systemId: 'mrt', routeId: 'BR' }, 淡水信義線: { systemId: 'mrt', routeId: 'R' }, 台中捷運: { systemId: 'tmrt' }, 淡海輕軌: { systemId: 'ntdlrt' }, 高鐵: { systemId: 'thsr_sched' }, 區間車: { systemId: 'tra_sched', carName: '區間車' }, 自強3000: { systemId: 'tra_sched', carName: '自強(3000障)' }, 阿里山林鐵: { systemId: 'afr_sched' }, 集集線: { systemId: 'tra_sched', carName: '區間車', branchId: 'jiji' } };
const body = more => ({ paint: { body: '#1E6EC4' }, pattern: 0, coach: null, count: null, no: '', bare: false, ...more });
const OWN = [['自己畫的電車', { nose: 'round' }], ['自己畫的高速車', { nose: 'round', rail: 'hsr' }], ['自己畫的機車頭', { nose: 'round', kind: 'loco' }], ['自己畫的觀光列車', { nose: 'round', kind: 'loco', cars: ['bag', 'sleep', 'diner', 'view', 'tail'] }]].map(([label, own]) => [label, body({ body: own })]);
const casts = [...Object.keys(catalog.models).map(modelId => ({ label: modelId, modelId, design: null })), ...['e100', 'dl25', 'ct273'].map(modelId => ({ label: modelId + '＋換客車', modelId, design: body({ coach: 'bluecoach', count: 4 }) })), ...OWN.map(([label, design]) => ({ label, modelId: 'emu800', design }))];
let built = 0; const fail = [];
for (const [name, v] of Object.entries(REAL)) {
  const real = formationFor(v), len = sum(real.lengths);
  for (const { label, ...cast } of casts) for (const mode of ['actual', 'three']) {
    const spec = formationFor({ ...v, cast }, mode); built++;
    try {
      if (spec === formationFor(v, mode)) throw Error('沒有換');
      if (spec !== formationFor({ ...v, cast }, mode)) throw Error('同一班車拿到兩份');
      if (mode === 'actual' && sum(spec.lengths) > len + .01) throw Error(`比原本長：${sum(spec.lengths).toFixed(1)} > ${len.toFixed(1)}`);
      if (spec.own) { if (spec.own.length !== spec.lengths.length) throw Error(`節數對不上：${spec.own.length} / ${spec.lengths.length}`); if (spec.own.filter(c => c.type === 'tail').length > 1) throw Error('尾車重複'); continue; }
      const model = assembleFormation(spec, catalog); qFormation(model, catalog);
      if (model.parts.some(p => !catalog.meshes[p.mesh] || !(p.bodyLengthM > 0))) throw Error('缺部件');
    } catch (e) { fail.push(`${name} 換 ${label}（${mode}）：${e.message}`); }
  }
  if (formationFor(v) !== real) fail.push(name + '：原本的編組被動到');
}
same(`${built} 種換法都組得出來，沒有一種比原本的車長`, fail.slice(0, 6), []);
same('聖誕雪橇不換', formationFor({ xmasSleigh: true, cast: { modelId: 'dl25', design: null } }), formationFor({ xmasSleigh: true }));
console.log(bad ? `\n${bad} 項沒過` : '\n全部通過');
process.exit(bad ? 1 : 0);
