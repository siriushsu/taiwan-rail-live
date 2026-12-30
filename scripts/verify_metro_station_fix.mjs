// node scripts/verify_metro_station_fix.mjs
// 逐方向核對道岔資料。另以開列車的實際網址執行車窗曲線，檢查班別選股及讀快取後還原的結果。
// 月台網格、門檻及間隙由 check_drive_platforms.mjs 實測。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { lines } from './lib/metro_station_fix_switches.mjs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
function page(base, search, files) {
  const w = vm.createContext({ URL, URLSearchParams, location: {search}, document:{ baseURI:'http://localhost/ride/runtime/' }, console });
  w.window = w;
  for (const f of files) vm.runInContext(read(base + f + '.js'),w,{filename:f});
  return w;
}
const fileOf = id => 'drive/data/track/' + id + '.json';
const catalog = {}, lamps = {};
for (const base of ['ride/','ride/all/']) {
  const w = page(base,'',['runtime/catalog',base === 'ride/' ? 'runtime/modules/signals/switches' : 'switches']);
  Object.assign(lamps,w.rideSwitches);
  for (const t of w.catalog) catalog[t.id] = t;
}
let count = 0;
for (const [id, rows] of Object.entries(lines)) {
  const start = catalog[id].stations[0].s;
  const drive = JSON.parse(read(fileOf(id))).turnouts.map(([m,dir]) => [start+m,dir]);
  const points = rows.flatMap(([way,a,b,u,v]) => {
    if (id === 'ntalrt-K-a' && [1137756553,1137756554].includes(way)) return [];
    if (u === 2) return [[a,1],[b,-1]];
    if (u === 0) return [[a,1]];
    if (v === 0) return [[b,-1]];
    return [];
  });
  // 7B 在 11 號渡線範圍內，卻是通往 3 面的另一個岔尖。
  if (id === 'mrt-R-b') points.push([9767.9,1], [9965.3,-1]);
  for (const [label, events, tolerance] of [['駕駛',drive,.66],['鎖定燈',lamps[id],.16]]) {
    if (!events) continue;
    if (id === 'mrt-R-a' || id === 'mrt-R-b') {
      // 逐盞核對編號次序、朝向、左右與正反位，同時排除舊位置的事件殘留。
      const up = id === 'mrt-R-a';
      const expected = up ? [[19888.8,-1,1,0],[19896.8,1,1,0]] // 9A、11A
        : [[9706.9,1,1,0],[9767.9,1,-1,0],[9903.7,-1,1,0],[9965.3,-1,-1,0]]; // 11B、7B、9B、5B
      const actual = events.filter(([m]) => up ? m > 19700 && m < 20010 : m > 9660 && m < 9980);
      assert.equal(actual.length,expected.length,id + ' 北投 ' + label);
      actual.forEach(([m,...a],i) => {
        const [s,...b] = expected[i];
        assert(Math.abs(m-s) <= tolerance && a.every((x,j) => x === b[j]),id + ' 北投 ' + label + ' ' + m);
      });
    }
    for (const [s,dir] of points) {
      const match = events.filter(([m]) => Math.abs(s-m) <= tolerance);
      assert(match.length === 1 && match[0][1] === dir, id + ' ' + label + ' 岔尖缺漏、重複或方向不合 ' + s);
    }
    for (const [m] of events) {
      if (!rows.some(([,a,b]) => m >= a-.6 && m <= b+.6)) continue;
      assert(points.some(([s]) => Math.abs(s-m) <= tolerance),id + ' ' + label + ' 多餘的道岔 ' + m);
    }
  }
  count += points.length;
}
assert.equal(lamps['mrt-BR-b'].filter(([s]) => s > 2460 && s < 2525).length, 2);

// 七筆複核另查未列為正線渡線的端點。要保留同區的機廠道岔，不能整片清空。
for (const [id, absent, depot] of [
  ['mrt-R-a', 26285.1, [20122.5]], ['mrt-R-b', 3284, []],
  ['krtc-KR-a', 28618.7, []], ['krtc-KR-b', 1213.4, [1158.3, 1247.1]],
  ['krtc-C-a', 3266, []], ['krtc-C-b', 18718.8, []],
]) {
  const start = catalog[id].stations[0].s;
  const drive = JSON.parse(read(fileOf(id))).turnouts.map(([m]) => [start + m]);
  // 高雄輕軌沒有捷運道岔鎖定燈，另核對車輪事件及正線軌頂。
  if (id.startsWith('krtc-C-')) assert.equal(lamps[id], undefined);
  for (const events of id.startsWith('krtc-C-') ? [drive] : [drive, lamps[id]]) {
    const countNear = s => events.filter(([m]) => Math.abs(s - m) <= 2.61).length;
    assert.equal(countNear(absent), 0, id + ' 誤觸發道岔 ' + absent);
    for (const s of depot) assert.equal(countNear(s), 1, id + ' 機廠岔尖缺漏或重複 ' + s);
  }
}

// 使用遊戲原本的 loadTrack、openLines、rideUrl，只有班表與沿途景物不需要讀。
globalThis.fetch = async url => {
  if (!String(url).startsWith('file:') || !fs.existsSync(new URL(url))) return {ok:false, status:404};
  const {spots,...data} = JSON.parse(fs.readFileSync(new URL(url),'utf8'));
  return {ok:true,json:async () => data};
};
const {openLines,rideUrl} = await import('../drive/core/journey.js');
const {VEHICLES} = await import('../drive/data/vehicles.js');
let checked = 0;
async function test(id, code, vehicle, expected, right, starts = false) {
  const row = catalog[id], k = row.stations.findIndex(x => x.code === code), s = row.stations[k].s;
  const v = VEHICLES.find(x => x.id === vehicle), first = starts ? k : 0;
  const legs = Array.from({length:row.stations.length - 1 - first}, (_,i) => ({
    dirId:id,legIndex:first+i,stops:true,dep:36000+i*180,arr:36100+i*180
  }));
  const run = {date:'2026-12-30',dep:36000,legs};
  const services = await openLines(run,v), {url} = rideUrl(run,services,v);
  const track = services[0].track, search = new URL(url,'http://localhost/').search;
  const base = id.startsWith('mrt-') ? 'ride/runtime/' : 'ride/all/runtime/';
  const w = page(base,search,['modules/curves/curve90','modules/curves/data/js/'+id,'lines/'+id,'physical/'+id,
    ...(id === 'mrt-R-b' ? ['modules/signals/switches'] : [])]);
  const path = w.curve90.path(w.railPath,row), at = w.curve90.position(path,row,{s:0});
  const {runs,types} = w.curve90.physical(w.railPhysical);
  const way = types[runs.find(r => r[0] <= s && r[1] > s)[2]].way;
  assert.equal(way,String(expected),url);
  assert.equal(track.stations[k].side,right ? 'right' : 'left',url);
  if (id === 'mrt-R-b') {
    const lights = w.rideSwitches[id].filter(([m]) => m > s && m < s+260);
    assert.equal(lights.length,starts ? 2 : 1);
    for (const [m,d] of lights) assert(track.turnouts.some(p => Math.abs(p.m+row.stations[0].s-m) < .51 && p.way===d),url);
  }
  if (code === 'A1') {
    const inner = way === '170432840' || way === '198163706';
    const switches = track.turnouts.filter(p => Math.abs(p.m + row.stations[0].s - s) < 385);
    assert.equal(switches.length, inner ? 3 : 4, url + ' 台北端道岔數');
    const nearby = w.curve90.physical(w.railPhysical).parallel.filter(r => r[0][3] <= s && r.at(-1)[3] >= s);
    assert.equal(nearby.length,3,url + ' 台北端鄰軌數');
  }
  const lo = Math.max(-450, Math.ceil(row.stations[0].s - s)), hi = Math.min(450, Math.floor(row.stations.at(-1).s - s));
  let a = at(s+lo), b = at(s+lo+1);
  for(let i=lo+2; i<=hi; i++) {
    const c = at(s+i), u = b[0]-a[0], v = b[1]-a[1], x = c[0]-b[0], y = c[1]-b[1];
    const step = Math.hypot(x,y);
    assert(step>.6 && step<1.2 && x*u+y*v>0, id+' '+code+' 進出站跳點 '+i);
    a=b; b=c;
  }
  checked++;
  return at(s);
}
const distance = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]);
const local = await test('mrt-R-b','R22','c371',265150566,true,true);
const thru = await test('mrt-R-b','R22','c371',131588139,false);
assert(distance(local,thru)>10);
for (const dir of ['a','b']) {
  const id = 'tymc-A-'+dir;
  const fast = await test(id,'A8','airportexpress',dir==='a'?111203717:447950984,true);
  const all = await test(id,'A8','airportlocal',dir==='a'?447951019:447950992,false);
  assert(distance(fast,all)>9);
  const exp = await test(id,'A1','airportexpress',dir==='a'?170432840:619251069,true);
  const std = await test(id,'A1','airportlocal',dir==='a'?619251068:198163706,true);
  assert(distance(exp,std)>20);
}
await test('tymc-A-a','A17','airportlocal',479042997,true);
await test('ntalrt-K-a','K06','ankeng',1137755252,false);
// 大順路每個方向停在自己的中央側式月台，兩者分列路口前後。
const stops = {};
for (const dir of ['a','b']) {
  const id = 'krtc-C-'+dir, base = 'ride/all/runtime/';
  const w = page(base,'',['modules/curves/curve90','modules/curves/data/js/'+id,'lines/'+id]);
  const row = catalog[id], drive = JSON.parse(read(fileOf(id))).stations;
  const at = w.curve90.position(w.curve90.path(w.railPath,row),row,{s:0});
  for (let j=24; j<=31; j++) {
    const code = 'C'+j, k = row.stations.findIndex(s => s.code === code), {s} = row.stations[k];
    const pos = at(s);
    assert.equal(drive[k].side, 'left', id+' '+code);
    assert(Math.abs(drive[k].m+row.stations[0].s-s)<.1);
    if (dir==='a') stops[code] = pos;
    else assert(distance(stops[code],pos)>75 && distance(stops[code],pos)<120, code + ' 兩向停點未錯開');
  }
}
console.log('驗過 '+Object.keys(lines).length+' 個方向、'+count+' 個本車岔尖，另驗 '+checked+' 組班別進路及開門側。');
