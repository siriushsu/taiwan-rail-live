// 車窗站模是已編譯的車包。更新車包後執行 node scripts/patch_metro_station_fixes.mjs --write，
// 不加 --write 只驗證。沿用原封包的分組及內容雜湊，未使用該條線的車包不必重打。
// 完成後用 build_drive_track.mjs 重產該方向的開列車資料。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const changes = new Map();
function station(id, code, props) {
  if (!changes.has(id)) changes.set(id, new Map());
  changes.get(id).set(code, props);
}
const face = (side, layout) => ({ side, ...(layout && { layout: JSON.stringify(layout) }), sideSource: '"survey"' });
for (const dir of ['a', 'b']) {
  // 新北產業園區、坑口有兩座島式月台。崁頂進出沿同一股折返，出站方向右開。
  station('tymc-A-' + dir, 'A3', { ...face(1,'island'), w: dir === 'a' ? 9.55 : 10.85 });
  station('tymc-A-' + dir, 'A11', { ...face(1,'island'), w: dir === 'a' ? 9.15 : 7.35 });
  station('ntdlrt-V-' + dir, 'V11', { ...face(dir === 'a' ? -1 : 1,'island'), w: 5.5 });
  // 長庚醫院兩座島台，普通停外股 1、4，直達停內股 2、3。大園兩側各一座。
  station('tymc-A-' + dir, 'A8', { ...face('new URLSearchParams(location.search).get("unit")==="tymc-express"?1:-1', 'island'), w: dir === 'a' ? 8.11 : 8.9 });
  station('tymc-A-' + dir, 'A15', face(1, 'side'));
  // 大順路段錯開的兩座單面月台在中央。美術館、內惟藝術中心只有順行在左。
  for (const code of ['C25','C26','C27','C28','C29','C31', ...dir === 'a' ? ['C21A','C21'] : []]) station('krtc-C-' + dir, code, face(-1, 'side'));
  for (const line of ['V','VB']) station('ntdlrt-' + line + '-' + dir, 'V02', face(1, 'side'));
  station('ntdlrt-VB-' + dir, 'V27', { ...face(-1, 'island'), w: 4.5 });
  // 紅樹林 1 月台往崁頂、2 月台往淡水漁人碼頭，兩股夾一座島台。藍海線出站時月台在右。
  for (const line of ['V','VB']) station('ntdlrt-' + line + '-' + dir, 'V01', { ...face(line === 'VB' && dir === 'a' ? 1 : -1, 'island'), w: 6.65 });
  // 兩方向使用同一股折返，進出各看相反一面。
  station('krtc-KO-' + dir, 'OT1', face(dir === 'a' ? -1 : 1, 'island'));
  station('ntalrt-K-' + dir, 'K09', { ...face(dir === 'a' ? -1 : 1, 'island'), w: 5.15 });
  station('mrt-G_XBT-' + dir, 'G03A', face(dir === 'a' ? 1 : -1, 'side'));
  // 文湖線的車身寬與車門檻高度和高運量車不同。用車模實際尺寸，保留彎道餘裕。
  for (let k = 1; k <= 24; k++) station('mrt-BR-' + dir, 'BR' + String(k).padStart(2, '0'), { d: 1.37, h: .87, sideSource: '"clearance"' });
}
station('ntalrt-K-a', 'K06', { ...face(-1, 'island'), w: 5.3 }); // 全程車 3 面
station('ntalrt-K-b', 'K06', face(1, 'side')); // 1 面
// 領航兩側都是島台，旅客靠內側 2、3 面。外緣由鄰股間距沿線夾縮。
station('tymc-A-a', 'A17', { ...face(1, 'island'), w: 6.7 });
station('tymc-A-b', 'A17', { ...face(1, 'island'), w: 7.1 });
station('mrt-O_LUZHOU-b', 'O54', face(-1, 'island'));
// 北投全程車停第 2 面，從北投始發往大安的班次在第 3 面。
station('mrt-R-b', 'R22', face('new URLSearchParams(location.search).get("beitouStart")==="1"?1:-1', 'island'));
// 開到北投為止的區間車停第 3 月台，島式月台在左。全程車停第 1 月台的側式月台。
const arrive = (yes, no) => 'new URLSearchParams(location.search).get("beitouEnd")==="1"?' + yes + ':' + no;
station('mrt-R-a', 'R22', { side: -1, w: arrive(8.84, 3.07), layout: arrive('"island"', 'null'), sideSource: '"survey"' });
// 新北投支線來回都停第 4 月台，回程朝另一邊走，月台在左。
station('mrt-R_XBT-b', 'R22', { side: -1, w: 3.72, sideSource: '"survey"' });
// 徐匯中學的車門、景安的車身端角在彎道會掃到原本月台邊緣。
station('mrt-O_LUZHOU-a', 'O52', { d: 1.84, sideSource: '"clearance"' });
for (const line of ['LUZHOU','XINZHUANG']) station('mrt-O_' + line + '-b', 'O02', { d: 1.836, sideSource: '"clearance"' });

// 大東站長車的車尾原本會擦過側式月台。
station('krtc-KO-b', 'O13', { d: 1.81 });

function apply(src, id, edits) {
  const marker = '"' + id + '":[{code:', head = src.indexOf(marker);
  if (head < 0 || src.indexOf(marker, head + 1) >= 0) throw Error(id + ' 車站表不唯一');
  for (const [code, props] of edits) {
    const start = src.indexOf('{code:"' + code + '",', head), end = src.indexOf(',transfers:', start);
    if (start < 0 || end < 0 || src.slice(head, start).includes('],"') || src.slice(start, end).includes(',{code:')) throw Error(id + ' 找不到 ' + code);
    let row = src.slice(start, end);
    for (const [key, value] of Object.entries(props)) {
      const re = new RegExp(',' + key + ':[^,]+(?=,|$)', 'g');
      if (row.match(re)?.length !== 1) throw Error(id + '/' + code + ' 欄位不唯一 ' + key);
      row = row.replace(re, ',' + key + ':' + value);
    }
    src = src.slice(0, start) + row + src.slice(end);
  }
  return src;
}

// 北投站體原本回程照第 3 月台排，改成兩向都從第 4 股往裡看，鄰股在月台的另一側。
function beitou(src) {
  const rows = [
    ['d=c.code==="R22A",u=e.id.endsWith("-a"),', 'd=c.code==="R22A",u=!0,'],
    ['E1.type.kind===e.kind($)&&E1.delta<0),x1=_1?-_1.delta:a1===0?d?15.17:5.2', 'E1.type.kind===e.kind($)&&E1.delta*(d?1:o)<0),x1=_1?Math.abs(_1.delta):a1===0?d?15.17:5.2'],
  ];
  for (const [from, to] of rows) {
    if (src.includes(to)) continue;
    if (src.split(from).length !== 2) throw Error('北投站體找不到 ' + from.slice(0, 30));
    src = src.replace(from, () => to);
  }
  return src;
}

function packs(write) {
  let count = 0;
  for (const base of ['ride','ride/all']) {
    const w = {};
    new Function('window','location',fs.readFileSync(path.join(root, base, 'routes.js'), 'utf8'))(w, {search: '?line=mrt-R-b'});
    const groups = new Map();
    for (const [id, edits] of changes) {
      if (id.startsWith('mrt-') !== (base === 'ride')) continue;
      const key = base === 'ride' ? id.slice(0, -2) : id, {pack} = w.rideRoutes.routes[key];
      if (!groups.has(pack)) groups.set(pack, {key: base === 'ride' ? pack : key, edits: []});
      groups.get(pack).edits.push([id, edits]);
    }
    for (const {key, edits} of groups.values()) {
      const fix = src => edits.reduce((text, [id, rows]) => apply(text, id, rows), key === 'mrt-R_XBT' ? beitou(src) : src);
      const { changed, total } = repack(root, [[base + '/packs', new RegExp('^' + key + '$')]], fix, write);
      if (total !== 1) throw Error(key + ' 應對應到一個車包');
      count += changed;
    }
  }
  return count;
}
const write = process.argv.includes('--write');
const n = packs(write);
console.log('捷運輕軌站模' + (write ? '已更新 ' : '待更新 ') + n + ' 個車包');
if (!write && n) process.exitCode = 1;
