// 車窗與開車共用站場。node scripts/hsr_station_fix.mjs [--write]
// 更新後以 node scripts/build_drive_track.mjs thsr-main afr-main-1 afr-main-2 afr-main-3 afr-shenmu afr-zhushan afr-zhaoping 重建駕駛資料。
// 資料採既有 network.json 的 OpenStreetMap 股道（© OpenStreetMap contributors，ODbL）。
import {dulishan,forestPacks,hsrPacks,addCrossovers} from './hsr_station_fix_yards.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tm2, smooth, find} from './lib/ride-map-yards.mjs';
import {repack} from './patch_ride_third_rail.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const write = process.argv.includes('--write');
const read = f => fs.readFileSync(root + f, 'utf8');
const ways = new Map(JSON.parse(read('rail-3d/physical/network.json')).ways.map(w => [w.id, w]));
const changes = [];
function asset(folder, id) {
  const f = 'ride/all/runtime/' + folder + '/' + id + '.js', src = read(f), first = src.lastIndexOf('=') + 1;
  const i = folder.startsWith('modules') ? src.indexOf('"]={') + 3 : src.indexOf('=') + 1;
  assert(i > 0 && i <= first && src.endsWith(';\n'));
  const data = JSON.parse(src.slice(i, -2));
  return {data, save() {
    const out = src.slice(0, i) + JSON.stringify(data) + ';\n';
    if (src !== out) changes.push([f, out]);
  }};
}
const round = n => +n.toFixed(4);
const mix = (p, s) => {
  const j = Math.min(find(p, s, 3), p.length - 2), a = p[j], b = p[j + 1], q = (s - a[3]) / (b[3] - a[3]);
  return [0, 1, 2].map(k => a[k] + q * (b[k] - a[k]));
};
// 板橋站 https://www.thsrc.com.tw/event/map/Banqiao.pdf
// 南下 1A、北上 2B 皆有靠站開右門的實錄。沿用可停靠也可通過的同層正線，
// 同層另一股供島式月台另一面使用。跨層的相交點不能當成轉轍器。
// 保留站心與端點里程，量兩股各自的實際水平位置。北上車的較低站層用 6 m 示意，
// 在站外隧道內漸變回既有縱坡。這個高度差不代表量測的月台標高。
function banqiao(id, station, own, alt, part, rest) {
  const physical = asset('physical', id), raw = asset('lines', id), curves = asset('modules/curves/data/js', id);
  const {types, runs, parallel} = physical.data, d = curves.data, line = raw.data;
  const k = runs.findIndex(([a,b]) => a <= station && station < b), way = r => types[r[2]].way;
  const layer = id.endsWith('a') ? -2 : -3;
  // 原平滑資料曾把反向軌道跨層拉到本站的側線，裁回分層前的原末點。
  if (layer === -2) {
    d.parallel[3] = d.parallel[3].filter(v => v[3] <= parallel[3].at(-1)[3]);

  }
  if (way(runs[k]) === own) {
    assert.equal(types[runs[k][2]].layer, layer);
    assert.equal(types[parallel[rest][0][4]].way, alt);
    curves.save();
    return;
  }
  assert.equal(way(runs[k]), layer === -2 ? '593874819' : '593874820');
  const [before, after] = [runs[k-1], runs[k+1]];
  assert(way(before) === own && way(after) === own);
  const start = before[0], end = after[1];
  const main = ways.get(own), siding = ways.get(alt);
  assert([main,siding].every(w => Number(w.tags.layer) === layer));
  for (const j of [0,-1]) assert.equal(main.nodes.at(j), siding.nodes.at(j));
  const lower = m => layer === -2 ? 0 : 6 * smooth((1000 - Math.abs(m - station)) / 700);
  const points = w => {
    const p = w.coordinates.map(c => tm2(...c)), ss = [0];
    for(let i=1; i<p.length; i++) ss.push(ss[i-1] + Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1]));
    return p.map(([x,y],i) => {
      const s = start + ss[i] / ss.at(-1) * (end - start);
      return [round(x), round(y), round(mix(line,s)[2] - lower(s)), round(s), 2];
    });
  };
  const through = points(main), island = points(siding);
  const adjust = (rows, source) => rows.forEach(q => {
    const s = q[3];
    if (Math.abs(s - station) > 1000) return;
    q[2] = round(q[2] - lower(s));
    if (s <= start - 50 || s >= end + 50) return;
    // 平滑既有曲線與同層正線的橫移差。攤到前後各 50 公尺，保持里程與原有曲率連續。
    for (const axis of [0,1]) {
      let v = 0, total = 0;
      for (let j=-50;j<=50;j+=2) {
        const m = s + j, weight = 1 + Math.cos(Math.PI * j / 50);
        total += weight;
        if (m > start && m < end) v += weight * (mix(through,m)[axis] - mix(source,m)[axis]);
      }
      q[axis] = round(q[axis] + v/total);
    }
  });
  adjust(d.p, line); adjust(d.c, line);
  for (const q of line) if (lower(q[3])) q[2] = round(q[2] - lower(q[3]));
  const first = line.findIndex(q => q[3] === start), last = line.findIndex(q => q[3] === end);
  assert(first > 0 && last > first);
  line.splice(first, last - first + 1, ...through);
  d.source = {n:line.length, sum:line.reduce((v,[x,y,z,s]) => v + (x+y+z+s), 0)};
  runs.splice(k - 1, 3, [start, end, before[2], 0]);
  let index = types.findIndex(t => t.way === alt);
  if (index < 0) index = types.push({...types[before[2]], way:alt, service:'siding', usage:null}) - 1;
  // 保留鄰股陣列的編號，其他站的接軌表依此索引。
  // 兩段在站外切分，站內全段使用同一個物件，避免會車程式改選另一條線。
  const rows = island.map(([x,y,h,s]) => [x,y,h,s,index]);
  for (const [i, p] of [[part,rows.slice(0,2)], [rest,rows.slice(1)]]) {
    parallel[i] = p;
    d.parallel[i] = p;
    d.parallelSource[i] = p.length;
  }
  physical.save(); raw.save(); curves.save();
}
banqiao('thsr-main-a', 16353.15, '199771909', '593874820', 4, 104);
banqiao('thsr-main-b', 332057.06, '706686405', '593874819', 75, 93);

// 阿里山第 1 股的月台見運安會第 664 次事實資料報告圖 1.13-2。
// 左營只校正現行兩條固定路徑（501139166、197666421），不代表其他到發股也開右門。
function platforms(src) {
  for (const [line, side] of Object.entries({zhushan:-1, zhaoping:-1, shenmu:1})) {
    for (const dir of ['a','b']) {
      const header = '"afr-' + line + '-' + dir + '":[{name:';
      const start = src.indexOf(header), end = src.indexOf(']',start);
      assert(start >= 0 && end > start);
      const rows = src.slice(start, end);
      const part = /code:"378",en:"Alishan",side:-?1,/g;
      assert.equal(rows.match(part)?.length,1);
      src = src.slice(0,start) + rows.replace(part, 'code:"378",en:"Alishan",side:' + (dir==='a'?side:-side) + ',') + src.slice(end);
    }
  }
  for(const key of ['1010",en:"Banqiao','1070",en:"Zuoying']) {
    const marker = 'code:"' + key + '"', fixed = marker + ',side:1,h:1.08,d:1.78,w:5.8,back:155,front:155,layout:"island"}';
    src = src.replaceAll(marker + '}', fixed);
    assert.equal(src.split(fixed).length,3);
  }
  // 交通部《高速鐵路建設技術標準規範》8.1.5 以車廂地板等高為原則。
  // 讓其餘六站也採此車包的新竹等站台高，避免套到傳統鐵路的預設高度。
  if (src.includes('function approachHSR(')) {
    const tag = 'i.spec=o,o.side?(', fix = 'e.family==="hsr"&&(i.h=1.25,o.code==="1010"&&(i.d=1.84),o.code==="0990"&&(i.cap=Math.max(155,i.cap)))';
    if (!src.includes(fix)) {
      assert.equal(src.split(tag).length,2);
      const end = src.indexOf('}return e}}',src.indexOf(tag));
      assert(end>0 && end-src.indexOf(tag)<800);
      src = src.slice(0,end)+','+fix+src.slice(end);
    }
  }
  return addCrossovers(hsrPacks(src));
}
dulishan({asset,mix,round,smooth,read});
const packs = repack(root, [['ride/all/packs', /^(thsr-main|afr-shenmu|afr-zhushan|afr-zhaoping)-/]], platforms, write);
assert.equal(packs.total,4);
const afr = repack(root, [['ride/all/packs', /^afr-main-1-/]], forestPacks, write);
assert.equal(afr.total,2);
packs.changed += afr.changed;
for (const [f,out] of changes) if (write) fs.writeFileSync(root+f,out);
console.log('站場車包',packs.changed,'，線形和股道',changes.length,write?'已更新':'待更新');
if (!write && (packs.changed || changes.length)) process.exitCode = 1;
