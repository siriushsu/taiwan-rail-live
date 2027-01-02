// 開列車自由行駛：緊跟在真實班次後面開，那一班由本車頂替，號誌不管它，窗外也不能再畫一班，不然會直接穿過去。
// 挑鄰車那一段直接跑 ride/runtime/modules/drive/scene.js 的原文。用法：node scripts/check_drive_replaced.mjs
import fs from 'node:fs';
import { createBlocks } from '../drive/core/signals.js';
const src = fs.readFileSync(new URL('../ride/runtime/modules/drive/scene.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf("const {G, pick, routeId, i} = others, {from, to, dir} = pick.seg"), src.indexOf('    met.sort('));
const pickOthers = new Function('others', 'plan', 'w', 'query', 'due', 'guest', 'hour', 'plain', 'found', body + '\nreturn met.map(({t}) => t.n);');
const RUN = 300, service = (no, dep, dwell = 60) => ({ id: no, no, legs: [0, 1].map((k) => ({ dirId: 'tra-test-a', legIndex: k, dep: dep + k * (RUN + dwell), arr: dep + k * (RUN + dwell) + RUN, stops: true })) });
let bad = 0;
for (const serviceNo of ['drive', undefined]) for (const [gap, slower, drawn] of [[50, 0, false], [50, 90, false], [85, 0, false], [130, 0, true]]) {
  const T = 40000, front = service('4171', T - gap, drawn ? 400 : 60), legs = service('', T).legs.map((l, k) => ({ ...l, dep: l.dep + k * slower, arr: l.arr + slower }));
  const track = { id: 'tra-test-a', stations: [0, 4000, 8000].map((m, k) => ({ m, name: '甲乙丙'[k] })), legs: [0, 1].map(() => ({ length: 4000, stopA: 0, stopB: 4000, tracks: 2 })), at: (k, x) => k * 4000 + x, limit: () => 100 };
  const blocks = createBlocks(track, [front], { run: { legs } });
  const st = front.legs.flatMap((l, k) => (k ? [[k, front.legs[0].arr, l.dep], [k + 1, l.arr, l.arr]] : [[0, l.dep, l.dep]]));
  const G = { stations: track.stations.map(({ m, name }) => ({ s: m, name })), trains: [{ n: '4171', dir: 1, st }, { n: 'drive', dir: 1, st: [0, 1, 2].map((k) => [k, k * 1e4 - 1e7, k * 1e4 - 1e7]) }] };
  legs.forEach((l, i) => {
    const plan = { legs: [{ line: 'tra-test-a', leg: i, serviceNo, a: { arrSec: l.dep - 30, depSec: l.dep }, b: { arrSec: l.arr, depSec: l.arr + 60 } }] };
    const met = pickOthers({ G, pick: { seg: { from: i, to: i + 1, dir: 1 }, t: G.trains[1] }, routeId: 'tra-test-a', i }, plan, { driveOwn: (_, no) => blocks.replaced(no) }, new URLSearchParams(), new WeakMap(), {}, l.dep, String, []);
    const ok = met.includes('4171') === drawn && !met.includes('drive') && blocks.replaced('4171') === !drawn;
    if (!ok) bad++;
    console.log(`${ok ? 'ok' : '紅'}  前車早 ${gap} 秒${drawn ? '（中途停很久）' : ''}、本車第二段晚 ${slower} 秒、第 ${i + 1} 段（${serviceNo ?? '沒帶車次'}）：窗外 ${met.join('、') || '沒有同向車'}，${blocks.replaced('4171') ? '由本車頂替' : '照常開'}`);
  });
}
process.exit(bad ? 1 : 0);
