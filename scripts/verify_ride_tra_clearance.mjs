#!/usr/bin/env node
// node scripts/verify_ride_tra_clearance.mjs [tra-pingtung-b ...]
// 台鐵站間的柱位與月台端燈座。50 公尺一根的架線柱因起點而異，每 2 公尺一種相位。
// 全部 25 種相位都查。未計入陸橋下主程式另外拿掉的柱位，按每一根都會立起來檢查。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {loadCab, loadPlatforms, readYards, readMapYards, readJoints, variants} from './lib/ride-map-yards.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const cab = loadCab(root), scene = loadPlatforms(root, {scene:true});
const routes = {yards1221:readYards(root), yardsMap:readMapYards(root + 'ride/tra/yards-map.js')};
const read = file => fs.readFileSync(root + 'ride/tra/' + file, 'utf8');
const row = JSON.parse(read('routes.js').split(' = ')[1].replace(/;\s*$/, '')).routes['tra-west-north-a'];
const pack = read('packs/' + row.pack + '.js'), signals = read('runtime/modules/signals/ride-sg7.js');
function part(src, start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a);
  assert(a >= 0 && b > a, '找不到 ' + start);
  return src.slice(a, b);
}
// 與 loadPlatforms 共用代表車包。執行實際的月台鋪面、架線柱及號誌配置，不載入 WebGL。
const w = {window:{}};
vm.runInNewContext([
  part(pack, 'function aw(n,t)', 'function cA(n,t,'),
  part(signals, 'const S = ', '  // ───────────────────────── 外觀')
].join('\n'), w);
// 電車線與沿線標誌由共用模組立柱。照實際的繪圖入口叫，只記下每根落地的柱子，不產生模型。
for (const file of [root + 'ride/tra/marks.js', root + 'ride/runtime/modules/wayside/wayside.js']) vm.runInContext(fs.readFileSync(file, 'utf8'), w);
const {RideWayside:wayside} = w.window, mold = wayside.Mold.prototype;
let stood = [];
mold.face = () => {};
mold.turn = function(a, b) { if (a[1] < -.4 && b[1] > a[1] && Math.abs(a[0] - b[0]) < .01) stood.push([this.f, a[0], a[2], b[1]]); };
mold.box = function([J, K, B], [, height]) { if (K - height / 2 < -.4) stood.push([this.f, J, B, K + height / 2]); };
const ids = process.argv.length > 2 ? process.argv.slice(2) : cab.ids;
for (const id of ids) assert(cab.ids.includes(id), '沒有台鐵路線 ' + id);
const jobs = ids.flatMap(line => cab.lines.get(line).stations.slice(1).map((_, i) => ({line, i})));
const other = variants(cab, readJoints(root)).filter(v => ids.includes(v.line));
let cells = 0, poles = 0, signs = 0, lights = 0, bases = 0, shared = 0, bad = 0;
function fail(t, s, kind, gap) {
  if (++bad <= 12) console.error(t.scene23, t.a.name + '→' + t.b.name, s.toFixed(1), kind, gap.toFixed(3));
}

function checkSignals(t, stops) {
  const {from, to} = t.style, p = stops.leg(t.id, t.i);
  t.clock = time => ({s: time ? t.length + p.b : p.a});
  const rows = [from, to].map(e => w.aw(t, e));
  t.stations25 = rows.map(q => ({narrow:+Math.min(...q.map(v => v.width)).toFixed(2)}));
  for (let phase = 0; phase < 50; phase += 2) {
    t.phase23 = phase;
    for (const x of w.layout(t).list) {
      if (t.terminalEnd1221 != null && x.way > 0 && (x.at === to || x.s >= t.terminalEnd1221))
        fail(t, x.s, '車擋處有出發號誌', t.terminalEnd1221 - x.s);
      if (x.kind === 'go') {
        if (phase) continue;
        bases++;
        const floor = rows[x.at === from ? 0 : 1], depth = x.J * x.at.side - x.at.d;
        const width = Math.min(...floor.filter(v => Math.abs(v.s - x.s) <= 1.12).map(v => v.width));
        if (!Number.isFinite(width) || depth < .12 || depth + .12 > width || x.s + .12 > floor.at(-1).s)
          fail(t, x.s, '開車燈基座超出月台', width - depth);
        continue;
      }
      lights++;
      const gap = Math.min(Math.abs(x.J), ...w.rails(t, x.s).map(([d]) => Math.abs(d - x.J)));
      if (!(gap >= 1.85)) fail(t, x.s, '號誌侵入股道', gap);
      if (t.kind(x.s) === 1 && gap + .25 > 2.28) fail(t, x.s, '號誌基座超出橋面', gap);
    }
  }
}

function checkPoles(t) {
  // 站場門架要看得到共用模組才會排
  t.yardMast1221.constructor('return globalThis')().RideWayside = {state:{on:true}};
  const st = t.style, wire = {span() {}};
  function section(s) {
    const h = st.crossSection(s);
    h.s = s;
    h.next = st.neighbors(s, h);
    return h;
  }
  let a = section(0);
  for (let s = 0; s < t.length; s += 2) {
    cells++;
    const b = section(s + 2), h = a;
    a = b;
    if (t.kind(s + 1) === 2) continue;
    const yard = t.yardSpans1221?.(s, h) ?? [];
    const tracks = [0, ...yard, ...h.next.filter(v => v.type.kind !== 2 && Math.abs(v.delta) >= 1.45).map(v => v.delta)];
    // 佳冬往林邊，鄰股已畫出、正線還沒換到另一側立柱的區間，兩條接觸線要共柱。
    // 線形重算後分岔點會移動，以實際橫距找出這段，並確認至少量到一次。
    const fork = t.scene23 === 'tra-pingtung-b/2' && s > 3400 && s < 3480 &&
      h.next.some(v => v.delta >= 1.45 && v.delta <= 2.15), count = poles;
    if (fork) shared++;
    let ties = 0;
    // 畫一次就把落地的柱子按實際角度投影回本線橫斷面，量到每一股的距離
    const measure = (least, kind) => {
      for (const [f, x, z, top] of stood) {
        const offset = (f.x - h.x + x * f.cs + z * f.sn) * h.cs - (f.z - h.z - x * f.sn + z * f.cs) * h.sn;
        const gap = Math.min(...tracks.map(d => Math.abs(d - offset)));
        if (kind === '標誌') signs++;
        else if (top > 6) poles++;
        if (!(gap >= least)) fail(t, s, kind + '侵入股道', gap);
      }
      stood = [];
    };
    // 車包的繪圖批次，兩股共柱時由補畫股道的程式直接加上連接的橫臂
    const masts = {done() {}, add(f, angle, x, y, z, width, height, depth, color) {
      if (fork && color === '#6b6c71' && Math.abs(z) > .04 && depth >= Math.abs(z) * 2) ties++;
    }};
    const kit = [0, 0, 0, 0];
    function put(f, g, type, side) {
      if (!side || st.power(type) !== 'wire' || type.kind === 2) return;
      w.wire1228.draw({trip1228:t, kit1228:kit, pair:[f, g], wire, masts, side, power:'wire', kind:type.kind, edge:2.28,
        far:f !== h, yardPole1221:t.yardMast1221, phase$23:-s});
      measure(1.8, '架線柱');
    }
    // 與車包選邊規則一致，月台優先，鄰股只在最外側立柱。
    const near = h.next.find(v => Math.abs(v.delta) > 2.15 && Math.abs(v.delta) < 7.25 && Math.abs(v.y - h.y) < 1.75);
    const dir = near ? Math.sign(near.delta) : 0, station = t.railStationAt(s + 1);
    put(h, b, st.at(s + 1), station?.spec ? dir === -station.side ? 0 : -station.side : dir ? -dir : station ? -station.side : 1);
    for (const v of h.next) {
      const n = b.next.find(q => q.path === v.path);
      if (!n || Math.abs(v.delta) < 1.45 || Math.abs(n.delta) < 1.45 || Math.hypot(v.x - n.x, v.z - n.z) > 7) continue;
      const side = Math.sign(v.delta);
      if (!h.next.some(q => side * (q.delta - v.delta) > .12 && side * (q.delta - v.delta) < 7)) put(v, n, v.type, side);
    }
    if (fork && (poles - count !== 1 || ties !== 2)) fail(t, s, '共柱或橫臂接合異常', poles - count);
    const own = st.at(s + 1);
    w.wire1228.signs({trip1228:t, kit1228:kit, pair:[h, b], masts, side:station?.spec ? dir === -station.side ? 0 : -station.side : dir ? -dir : station ? -station.side : 1, kind:own.kind, edge:2.28});
    measure(1.9, '標誌');
    assert(!wayside.state.error, wayside.state.error);
  }
}

for (const {line, i, ends} of [...jobs, ...other]) {
  const {trip, stops} = scene(line, i, routes, ends);
  checkSignals(trip, stops);
  checkPoles(trip);
}
console.log(`台鐵方向別 ${ids.length} 條，${jobs.length} 站間、${other.length} 種接續，${cells} 個斷面、${poles} 個架線柱位、${signs} 面標誌、${lights} 個號誌位置、${bases} 個開車燈座，異常 ${bad} 處`);
assert(cells && lights && bases && (poles && signs || ids.length < cab.ids.length), '檢查未執行');
if (ids.includes('tra-pingtung-b')) assert(shared, '佳冬往林邊沒有量到分岔共柱區間');
if (bad) process.exitCode = 1;
