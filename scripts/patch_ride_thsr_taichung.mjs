// 台中站遠側側線。node scripts/patch_ride_thsr_taichung.mjs [--write]
// 接頭的目標橫距取自 curve90 套用後的鄰軌，verify_ride_network_geometry.mjs 會獨立重算。
import assert from 'node:assert/strict';
import {repack} from './patch_ride_third_rail.mjs';
import {fileURLToPath} from 'node:url';

const joints = {
  // 站間、距離、接入的股道、原橫距、鄰軌橫距（公尺）
  'thsr-main-a/5': [61372, '500436549', 35.1122, 34.4918],
  'thsr-main-a/6': [522, '500436549', 35.1126, 34.4745],
  'thsr-main-b/4': [27694, '500436550', 34.6773, 33.7567],
};

// 車包每兩公尺畫一段。將吸附差分配到接頭往側線的 40 m，兩端修正量的導數都為零。
function blend(points, s, from, to) {
  const result = points.filter(([m]) => Math.abs(m - s) > 40);
  for (let offset = 0; offset <= 40; offset += 2) {
    const m = points[0][0] === s ? s + offset : s - offset;
    const i = Math.max(1, points.findIndex(([x]) => x >= m));
    const [a, y] = points[i - 1], [b, z] = points[i];
    assert(a <= m && m <= b);
    const u = 1 - offset / 40, d = y + (z - y) * (m - a) / (b - a) + (to - from) * u * u * (3 - 2 * u);
    result.push([m, +d.toFixed(5)]);
  }
  return result.sort((a, b) => a[0] - b[0]);
}

function fix(src) {
  const match = src.match(/const spurs1221=(\{[^\n]+?\})\[/);
  assert(match, '找不到側線表');
  const data = JSON.parse(match[1]), active = {};
  for (const [leg, [s, way, from, to]] of Object.entries(joints)) {
    if (!data[leg]) continue;
    const row = data[leg].find(([, side]) => side > 0);
    const [, , ends, pts] = row, last = pts[0][0] !== s, tip = last ? pts.at(-1) : pts[0];
    assert(ends[+last] === way && tip[0] === s, leg + ' 接點已變動');
    active[leg] = [s, way];
    if (tip[1] === to) continue;
    assert.equal(tip[1], from, leg + ' 橫距已變動');
    row[3] = blend(pts, s, from, to);
  }
  assert(Object.keys(active).length);
  let out = src.replace(match[1], JSON.stringify(data));
  if (out.includes('function sharedWall1227(')) return out;

  // 兩片高架橋面重疊時，保留外緣，略過彼此相對的內牆。
  // 岔尖兩軌共用同一個點，須比對整段 pair，不能只靠第一個點辨識。
  const insert = (key, text) => {
    assert.equal(out.split(key).length, 2, '找不到唯一的 ' + key);
    out = out.replace(key, text);
  };
  insert('function guard1221(pt,k){', `const joint1227=${JSON.stringify(active)}[t.id+"/"+t.i],shared1227=new Map();
function sharedWall1227(pair,side){
  const cell=shared1227.get(pair[0].s);
  if(!cell)return false;
  return pair===cell.spur ? side<0 : pair[0]===cell.neighbor && side>0;
}
function guard1221(pt,k){`);
  insert('const pair=[q,to.q];', `const pair=[q,to.q];
    if(side>0&&joint1227&&Math.abs(j-joint1227[0])<150){
      const neighbor=l1.next.find(v=>String(v.type.way)===joint1227[1]);
      if(neighbor&&d>=neighbor.delta-.001&&d-neighbor.delta<2*(2.35+.53))
        shared1227.set(l1.s,{spur:pair,neighbor});
    }`);
  insert('guard1221(e1,v1)||', 'sharedWall1227(c1,x1)||guard1221(e1,v1)||');
  return out;
}

const args = process.argv.slice(2), write = args[0] === '--write';
assert(!args.length || write && args.length === 1, '用法：node scripts/patch_ride_thsr_taichung.mjs [--write]');
const {changed, total} = repack(fileURLToPath(new URL('../', import.meta.url)), [['ride/all/packs', /^thsr-main-/]], fix, write);
assert.equal(total, 2);
console.log(`${write ? '已修正' : '待修正'} ${changed} / ${total} 包`);
if (changed && !write) process.exitCode = 1;
