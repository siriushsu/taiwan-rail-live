// node scripts/verify_ride_tra_power.mjs 核對台鐵車窗的本線及鄰股。加 --list 印出 view.js 的清單。
// 南迴電化後環島幹線全線電化。只將兩方向實際走過的 way 納入，保留明示非電化的股道。
// https://www.rb.gov.tw/zh-TW/main_28/main_28/20250505_152320/20251104_134001/20250505_155256/
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../ride/tra/', import.meta.url);
const ctx = vm.createContext({
  URL, URLSearchParams, history: {replaceState() {}},
  location: {search: '?line=tra-west-north-a', pathname: '/ride/tra/view/'}
});
ctx.window = ctx;
const load = file => vm.runInContext(fs.readFileSync(new URL(file, root), 'utf8'), ctx);
load('routes.js');
load('view.js');
const lines = Object.keys(ctx.rideRoutes.routes).filter(id => id.endsWith('-a')).map(id => id.slice(0, -2));
const loop = new Set('west-north mountain coast west-south pingtung south-link taitung north-link yilan'.split(' ').map(k => 'tra-' + k));
for (const id of loop) assert(lines.includes(id), '缺少 ' + id);
const net = JSON.parse(fs.readFileSync(new URL('../../rail-3d/physical/network.json', root), 'utf8'));
const traces = new Map(net.ways.filter(w => w.system === 'tra_sched').map(w => [String(w.id), w.tags]));
// 改停有月台的那一股之後（reroute_ride_stops.mjs），列車不再走、但仍然架著電車線的股道。
const beside = {
  'tra-west-south': ['1168322976', '213099737', '1061049286', '1061049289', '1061049290', '1228832683', '1228836683', '1228836688', '161507827', '161507828', '161507832', '628285541', '628285542', '628285543'],
  'tra-south-link': ['574743824'],
  'tra-coast': ['106915429', '1214414569', '1214414570', '211870602', '211870609', '841983987'],
  'tra-yilan': ['694420234', '694420235', '694420238']
};
let spans = 0, meters = 0;
const all = new Set();
for (const line of lines) {
  const pair = ['a', 'b'].map(d => {
    load('runtime/physical/' + line + '-' + d + '.js');
    return ctx.railPhysical;
  });
  const ways = new Set();
  if (loop.has(line)) for (const {runs, types} of pair) for (const [start, end, i] of runs) {
    if (types[i].power != null) continue;
    const {way} = types[i], tags = traces.get(way);
    assert.equal(tags?.railway, 'rail', line + ' ' + way + ' 缺少現行台鐵軌道');
    assert(tags.electrified == null || tags.electrified === 'contact_line', line + ' ' + way + ' 與路網電力標記有衝突');
    ways.add(way);
    all.add(way);
    spans++;
    meters += end - start;
  }
  for (const way of beside[line] || []) ways.add(way);
  if (process.argv.includes('--list')) {
    if (ways.size) console.log('  "' + line + '": "' + [...ways].sort().join(' ') + '",');
    continue;
  }
  for (const {id, types} of pair) {
    // 同一股明示 no、只有 main 標籤的陌生股道、同一 way 出現在支線，均不可補。
    const way = ways.values().next().value ?? '710700935';
    const source = [...types, {way, power:'no'}, {way:'other', usage:'main', power:null}, {way, power:null}].map(t => Object.freeze(t));
    const physical = {types:source};
    const expected = source.map(t => t.power == null && ways.has(t.way) ? 'contact_line' : t.power);
    // rail1221 也會沿站間找雙線隧道的缺口。電力測試只傳股道標記，用無隧道的空站間隔離線形資料。
    ctx.rideRoutes.rail1221({id, i:-1, physical, length:0, kind:()=>0, style:{boreOffset:()=>0}});
    for (const [i, t] of physical.types.entries()) {
      assert.equal(t.power, expected[i], id + ' way ' + t.way);
    }
  }
}
if (!process.argv.includes('--list')) console.log('通過台鐵 ' + lines.length + ' 線雙向，環島幹線補 ' + all.size + ' 個 way，' + spans + ' 段，雙向合計 ' + meters.toFixed(2) + ' m');
