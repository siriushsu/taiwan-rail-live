#!/usr/bin/env node
// 列車視角常設驗收：重演整天每一班車的車窗，量的是車窗真正擺出來的車，不是地圖股道。
// 用車窗自己的模組（trip/feed、trip/joint、fleet/convoy、fleet/lanes、view.js 的補畫股道），逐班逐刻檢查：
//   穿車    本車與鄰車、鄰車與鄰車的車身有沒有碰到（車身重疊且橫距小於車寬；過道岔時車身是歪的，車角掃到也算）——有就不通過。隧道裡隔著岩壁、月台牆的車不畫，不算
//   本車    車頭與地圖車頭沿線差多少，超過 20 m 不通過
//   鄰車    沿線離地圖位置多遠；超過 30 m 的另列（單線旁邊沒有第二股，會車移到有側線的地方）
//   缺車    地圖上在旁邊、車窗沒有擺出來的車——有就不通過
//   會兩次  同一班對向車會過之後又從前面來一次——有就不通過。本車或對方在地圖上退回去重走的不算
//   會跳    看得到的鄰車沿線忽前忽後、或一下衝出一段——有就不通過。地圖上自己瞬移的不算（畫面會淡接）
//   停住    車速還在，畫面上卻沒往前走；不見：上一刻還看得到，忽然沒了——有就不通過
//   閃不見  在本車旁邊、有位置卻沒有走法，車身畫不出來——有就不通過
//   另外列出眼前橫移、憑空出現、走在沒畫出來的股道
//
//   node scripts/dump_tra_day_positions.mjs …        先匯出整天的地圖位置
//   node scripts/verify_ride_cab_day.mjs <匯出夾> <日期…> [--step 1] [--slices 14,21,36] [--only 1203,218] [--jobs 7] [--top 12] [--json 夾]
// 一天切成 48 片（每片半小時）分給 --jobs 個程序，整天約三分鐘。--step 是每幾秒一格，真的頁面一秒好幾格：隔太久，走得比班表慢的車會被當成瞬移，量出假的「不見、停住、會兩次」；--modules 指定另一份 ride/tra/runtime 的模組（比較前後版本用）；--trace 1 印出每一組穿車第一格的兩車走法與當地股道。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), flags = {}, list = [];
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[++i]; else list.push(args[i]);
const world = (S, r, lat) => { const c = S.section(r); return [c.E + c.cs * lat, c.N + c.sn * lat]; };
// 平面上一點離某班車上一刻的走法多遠（車身範圍內），離車身太遠回 0
function off(c, [E, N]) {
  let best = Infinity, p = null;
  for (let r = Math.floor(c.a / 10) * 10; r <= c.b + 10; r += 10) { const lat = c.lat(r), q = lat == null ? null : world(c.S, r, lat); if (p && q) { const x = q[0] - p[0], y = q[1] - p[1], t = ((E - p[0]) * x + (N - p[1]) * y) / (x * x + y * y || 1); if (t > -.1 && t < 1.1) best = Math.min(best, Math.abs((E - p[0]) * y - (N - p[1]) * x) / (Math.hypot(x, y) || 1)); } p = q; }
  return best === Infinity ? 0 : best;
}
const [dir, ...dates] = list, KNOWN = ['step', 'slices', 'only', 'jobs', 'top', 'json', 'modules', 'trace', 'worker'], odd = Object.keys(flags).filter(k => !KNOWN.includes(k));
if (odd.length || !dir || !dates.length) { console.error(odd.length ? '不認得的參數 ' + odd : '用法見檔首'); process.exit(2); }
const HITCH = [4, 8, 16, 50, 100]; // 排班超過幾毫秒各有幾格
const MOD = path.resolve(flags.modules || ROOT + '/ride/tra/runtime'), SLICE = 1800;

async function replay(date, from, to, step, only, trace) {
  const {cabDay} = await import(ROOT + '/scripts/lib/ride-cab-day.mjs'), D = await cabDay({root: ROOT, dir, date, modules: MOD}), {J, at, pointAt} = D, {prepare, BACK} = D.convoys, {WIDTH, STEP, AHEAD} = D.lanes, {sweep} = D;
  const out = {frames: 0, cars: 0, lost: 0, slowest: 0, ms: 0, took: [0, 0, 0, 0, 0], own: {n: 0, worst: 0, sum: 0}, hit: {}, far: {}, gone: {}, twice: {}, hop: {}, stall: {}, vanish: {}, blank: {}, shift: {}, slide: {}, pop: {}, bare: {}}, note = (o, k, first) => { const v = o[k] ||= {n: 0, first: first()}; v.n++; }, t0 = Date.now();
  for (const O of J.trains) {
    if (only && !only.includes(O.no)) continue; let prev = new Map(), gone = 0; const met = new Map(), ahead = new Map(), spots = new Map();
    for (const {sec, first, me, all, raw, l, run, S, convoy, changed, took, ends, leap, bodies} of D.frames(O, from, to, step)) {
      if (first < 120 && (sec < 120 || run.c.at(-1) - run.c[0] < 1)) continue; // 前一晚的車在零點只剩半段資料，或只剩停在終點那幾分鐘
      out.frames++; if (took > out.slowest) out.slowest = took; HITCH.forEach((v, i) => { if (took > v) out.took[i]++; });
      if (changed && !changed.on) prev = new Map();
      if (!ends) { out.lost++; continue; } if (leap) prev = new Map();
      const head = ends[0], went = l.distance + head; if (went < gone - 50) for (const [k, v] of met) if (went < v - 50) met.delete(k); gone = went;
      for (const o of all) { if (o === me || Math.abs(o.x - me.x) > 9000 || Math.abs(o.y - me.y) > 9000) continue; const w = convoy.ends(o.car.run, o.car.sec), on = w && (w[0] + w[1]) / 2 > head - run.len / 2, z = spots.get(o.t.no); if (on && ahead.get(o.t.no) === false || w && z?.S === S && (w[0] - z.r) * Math.sign(w[0] - w[1]) < -50) met.delete(o.t.no); if (w) { ahead.set(o.t.no, on); spots.set(o.t.no, {S, r: w[0]}); } }
      const len = run.len, now = new Map(), near = r => S.name.slice(0, -2) + ' ' + (r < S.length / 2 ? S.a : S.b) + ' ', where = r => `${sec} r${r.toFixed(0)}/${S.length.toFixed(0)}`;
      // 本車：車窗相機照的車頭位置與地圖車頭，沿行進方向差多少
      { const P = prepare(run), s = l.clock(raw - l.a.depSec).s, c = S.section(s), [x, y] = pointAt(P.plane, P.curve.at(me.car.sec).x + run.len / 2), d = Math.abs((x - c.E) * -c.sn + (y - c.N) * c.cs); out.own.n++; out.own.sum += d; if (d > out.own.worst) out.own.worst = d; if (d > 20) note(out.far, near(s) + O.no, () => `${where(s)} 差${d.toFixed(0)}m 班表秒${raw.toFixed(0)}`); }
      const cars = [{key: O.no, a: head - len, b: head, lat: () => 0, inside: () => true, shift: 0}];
      for (const c of bodies) {
        out.cars++; cars.push(c); now.set(c.key, Object.assign(c, {S: convoy})); const mid = (c.a + c.b) / 2, lat = c.lat(mid), x = prev.get(c.key), spot = lat == null ? null : world(convoy, mid, lat), dev = Math.abs(c.front + c.rear - c.from[0] - c.from[1]) / 2, tag = near(mid) + O.no + '-' + c.key;
        if (dev > 30 && c.inside(mid)) note(out.shift, tag, () => `${where(mid)} 移${Math.round(c.shift)}s ${dev.toFixed(0)}m`);
        // 排了位置卻沒有走法：車身不會畫，乘客看到它閃一下不見
        if (lat == null && mid > head - len - 100 && mid < Math.min(head + AHEAD - 100, S.end)) note(out.blank, tag, () => `${where(mid)} 移${Math.round(c.shift)}s`);
        // 對向車從本車前方變成後方＝會過一次。記住那時本車開到哪裡
        const over = mid - head + len / 2, place = Math.abs(over) < 30 && x ? x.place : Math.sign(over) || 1; if (c.way < 0 && x?.place === 1 && place < 0 && c.inside(mid) && !c.rock(mid)) { const was = met.get(c.key); if (was != null) note(out.twice, tag, () => `${where(mid)} 上次會車後本車又開了 ${(went - was).toFixed(0)} m`); met.set(c.key, went); } c.place = place;
        // 乘客看得到：車身中央在前後視野內、沒隔著岩壁。next 為照這一刻的走法，下一刻會不會還看得到
        const seen = (r, h) => c.inside(r) && ![r - STEP, r, r + STEP].some(c.rock) && r > h - len - BACK && r < h + AHEAD; Object.assign(c, {spot, went, seen: seen(mid, head), next: seen(mid + c.way * c.v * step, head + (me.car.hold ? 0 : prepare(run).curve.at(me.car.sec).v * step))});
        // 沿線一步走了多遠：不會倒退，也不會比車速走得到的還遠（調時差最多讓它快六成），車速還在就不會停住。站著等的車，地圖上瞬移也不能動。用平面座標比，換場景那一刻也量得到
        if (x?.spot && spot && !(c.leap && !x.wait) && c.seen && x.seen && x.next) { const n = convoy.section(mid), step1 = ((spot[0] - x.spot[0]) * -n.sn + (spot[1] - x.spot[1]) * n.cs) * c.way, over = Math.max(-step1, step1 - Math.max(x.v, c.v) * step * 1.6 - 15), tell = () => `${where(mid)} 這一步走了 ${step1.toFixed(0)} m，時速 ${(x.v * 3.6).toFixed(0)}→${(c.v * 3.6).toFixed(0)}`; if (over > 3) note(out.hop, tag, tell); else if (step1 < Math.min(x.v, c.v) * step * .4 - 10) note(out.stall, tag, tell); }
        // 車身中央跟上一刻走的那條路徑差多遠；換場景也照平面座標比。離本線走廊太遠的車不會畫
        if (x && !c.leap && spot && c.inside(mid) && !c.rock(mid) && !x.rock((x.a + x.b) / 2) && mid > head - len && mid < head + BACK) { const d = off(x, spot); if (d > .6 && d > Math.abs(mid - head) * .002) note(out.slide, tag, () => `${where(mid)} 移${d.toFixed(1)}m 現在橫${lat.toFixed(1)} 離本車${Math.round(mid - head)}m`); }
        // 沒有從遠處開過來、直接出現在眼前。地圖上自己瞬移的、剛開進軌道盡頭的不算
        if (!x && !c.leap && !leap && !(changed && !changed.on) && sec - step >= Math.max(from, first < 120 ? 120 : first) && at(sec - step).some(o => o.t.no === c.key)) { const y = all.find(o => o.t.no === c.key), z = at(sec - step).find(o => o.t.no === c.key), was = y && Math.hypot(y.x - z.x, y.y - z.y) < 60 * step && convoy.ends(c.run, y.car.sec + c.shift - step), h = convoy.ends(run, me.car.sec - step)?.[0]; if (was && h != null && Math.min(...was) < Math.min(h + 700, S.end) && Math.max(...was) > h - len && c.a < head + 700 && c.b > head - len && c.inside(mid) && !c.rock(mid)) note(out.pop, tag, () => `${where(mid)} 距車頭${(c.a - head).toFixed(0)}`); }
        for (let r = Math.ceil(c.a / STEP) * STEP; r <= c.b; r += STEP) if (c.map(r) && c.inside(r) && !S.bored(r)) { note(out.bare, near(r) + '橫' + Math.round(c.lat(r)), () => `${where(r)} 看${O.no} 的 ${c.key}`); break; }
      }
      // 地圖上在旁邊的車，車窗都要有
      for (const o of all) { if (o === me || now.has(o.t.no) || Math.abs(o.x - me.x) > 9000 || Math.abs(o.y - me.y) > 9000) continue; const w = convoy.ends(o.car.run, o.car.sec); if (!w) continue; const mid = (w[0] + w[1]) / 2; if (mid > head - len - 100 && mid < Math.min(head + AHEAD - 100, S.length + 800) && mid > -1000 && convoy.lane(o.car.run).at(Math.round(mid / STEP)) != null) { const h = convoy.traffic.shiftAt(o.t.no, sec); note(h ? out.shift : out.gone, near(mid) + O.no + '-' + o.t.no, () => `${where(mid)} ${h ? `移${Math.round(h)}s 到視野外` : `距車頭${(mid - head).toFixed(0)}`}`); } }
      // 上一刻還看得到、照走法這一刻也該看得到，卻不見了。地圖上自己瞬移的不算；停著的時候跟地圖一起收掉的、照自己的時刻已經開到終點站的也不算
      for (const [key, x] of prev) {
        if (now.has(key) || !x.seen || !x.next) continue; const o = all.find(o => o.t.no === key), z = at(sec - step).find(o => o.t.no === key), r = (x.a + x.b) / 2 + x.way * x.v * step - (went - x.went), h = x.head; if (!z || r < h - len - 100 || r > h + 700 || !o && (x.v < 1 || z.car.sec + step + x.shift >= z.car.run.t.at(-1))) continue;
        const d = o ? o.car.sec - z.car.sec : step; if (d < -1 || d > step + 1) continue; note(out.vanish, near(head) + O.no + '-' + key, () => `${where(head)} 上一刻距車頭 ${((x.a + x.b) / 2 - h).toFixed(0)}`);
      }
      for (const c of now.values()) c.head = head; prev = now;
      for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
        const u = cars[i], v = cars[j], lo = Math.max(u.a, v.a), hi = Math.min(u.b, v.b); if (lo >= hi) continue; let gap = Infinity, r = 0;
        for (let x = lo; x <= hi; x += 5) { if (!u.inside(x) || !v.inside(x) || u.rock?.(x) || v.rock(x)) continue; const p = u.lat(x), q = v.lat(x); if (p != null && q != null && Math.abs(p - q) < gap) { gap = Math.abs(p - q); r = x; } }
        // 中心線隔得開，再看車角
        if (gap >= WIDTH && gap < 5) for (let x = Math.ceil(lo / 5) * 5; x <= hi; x += 5) { if (u.rock?.(x) || v.rock(x)) continue; const p = sweep(S, u, x), q = sweep(S, v, x), d = Math.max(p[0] - q[1], q[0] - p[1]); if (d < WIDTH) { gap = d; r = x; break; } }
        if (trace && gap < WIDTH && !out.hit[near(r) + u.key + '-' + v.key + (i ? '' : '（本車）')]) {
          const f = x => x == null ? '-' : x.toFixed(1), run = k => all.find(o => o.t.no === k).car.run, tell = c => { const h = convoy.traffic.held.get(c.key); return `${c.key} 車身 ${c.a.toFixed(0)}..${c.b.toFixed(0)} 向${c.b - c.a ? c.way ?? 1 : ''}${h ? ` 時差${Math.round(c.shift)} 挪${c.move} 成本${h.cost.toFixed(0)}${h.wait != null ? ' 等' + h.wait : ''}` : ''}`; };
          console.log(`【${date} ${sec}】看 ${O.no}（${S.name} ${S.a}→${S.b}，全長 ${S.length.toFixed(0)}，車頭 ${head.toFixed(0)}） ${tell(u)}；${tell(v)}；最近 ${gap.toFixed(2)} m 在 r${r.toFixed(0)}`);
          for (let k = Math.round(r / STEP) - 12; k <= Math.round(r / STEP) + 12; k += 2) console.log(`   r${k * STEP}  本車地圖 ${f(convoy.lane(run(O.no))?.at(k))}｜${u.key} 地圖 ${f(convoy.lane(run(u.key))?.at(k))} 走 ${f(u.lat(k * STEP))}${u.map?.(k * STEP) ? '*' : ''}｜${v.key} 地圖 ${f(convoy.lane(run(v.key))?.at(k))} 走 ${f(v.lat(k * STEP))}${v.map?.(k * STEP) ? '*' : ''}｜股 ${S.rails(k * STEP).map(x => x.lat.toFixed(1)).sort((a, b) => a - b).join(' ')}`);
        }
        if (gap < WIDTH) note(out.hit, near(r) + u.key + '-' + v.key + (i ? '' : '（本車）'), () => `${sec} 看${O.no} r${r.toFixed(0)}/${S.length.toFixed(0)} 車頭${head.toFixed(0)} 距${gap.toFixed(2)} 移${Math.round(u.shift)},${Math.round(v.shift)} 股[${[0, ...S.rails(Math.round(r / STEP) * STEP).map(x => x.lat)].map(x => x.toFixed(1))}]`);
      }
    }
  }
  out.ms = Date.now() - t0; return out;
}

if (flags.worker) { const [date, from, to] = flags.worker.split(','); fs.writeFileSync(flags.json, JSON.stringify(await replay(date, +from, +to, +flags.step, flags.only?.split(','), !!flags.trace))); process.exit(0); }

const step = flags.step || '1', slices = flags.slices ? flags.slices.split(',').map(Number) : [...Array(34).keys()].map(i => i + 12).concat([...Array(12).keys()], 46, 47), top = +(flags.top || 12), tmp = fs.mkdtempSync(os.tmpdir() + '/ride-cab-day-'), jobs = dates.flatMap(date => slices.map(i => ({date, i, file: `${tmp}/${date}.${i}.json`})));
const run = async () => { for (let j; j = jobs.shift();) await new Promise((ok, no) => spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), dir, j.date, '--worker', [j.date, j.i * SLICE, (j.i + 1) * SLICE], '--step', step, '--json', j.file, '--modules', MOD, ...(flags.only ? ['--only', flags.only] : []), ...(flags.trace ? ['--trace', '1'] : [])], {stdio: 'inherit'}).on('exit', c => c ? no(Error(`${j.date} 第 ${j.i} 片失敗`)) : ok())); };
await Promise.all(Array.from({length: +(flags.jobs || 7)}, run));
const LABEL = {hit: '穿車', far: '本車離地圖超過 20 m', gone: '缺車', twice: '同一班車會兩次', hop: '鄰車在眼前跳', stall: '該走卻停住', vanish: '忽然不見', blank: '鄰車閃一下不見', shift: '鄰車離地圖超過 30 m', slide: '眼前橫移', pop: '憑空出現', bare: '走在沒畫出來的股道'}; let bad = false;
for (const date of dates) {
  const sum = {frames: 0, cars: 0, lost: 0, slowest: 0, ms: 0, took: HITCH.map(() => 0), own: {n: 0, worst: 0, sum: 0}}, kinds = Object.fromEntries(Object.keys(LABEL).map(k => [k, {}]));
  for (const i of slices) { const r = JSON.parse(fs.readFileSync(`${tmp}/${date}.${i}.json`)); for (const k of ['frames', 'cars', 'lost', 'ms']) sum[k] += r[k]; sum.slowest = Math.max(sum.slowest, r.slowest); r.took.forEach((v, i) => { sum.took[i] += v; }); sum.own.n += r.own.n; sum.own.sum += r.own.sum; sum.own.worst = Math.max(sum.own.worst, r.own.worst); for (const k in kinds) for (const [a, v] of Object.entries(r[k])) (kinds[k][a] ||= {n: 0, first: v.first}).n += v.n; }
  console.log(`${date}　本車 ${sum.frames} 格，鄰車 ${sum.cars} 格；本車沿線差平均 ${(sum.own.sum / (sum.own.n || 1)).toFixed(2)} m、最大 ${sum.own.worst.toFixed(1)} m；沒有行車資料 ${sum.lost}；排班最慢 ${sum.slowest.toFixed(0)} ms（${HITCH.map((v, i) => `>${v} ms ${sum.took[i]} 格`).join('、')}），運算 ${(sum.ms / 1000).toFixed(0)} 秒`);
  if (!sum.cars) { console.log('  沒有掃到任何車，這次不算數'); bad = true; }
  for (const [k, name] of Object.entries(LABEL)) { const E = Object.entries(kinds[k]).sort((a, b) => b[1].n - a[1].n); console.log(`  ${name} ${E.length} 組，${E.reduce((n, v) => n + v[1].n, 0)} 格`); for (const [a, v] of E.slice(0, top)) console.log('     ', a, v.n, '｜', v.first); if (E.length && ['hit', 'far', 'gone', 'twice', 'hop', 'stall', 'vanish', 'blank', 'pop'].includes(k)) bad = true; }
  if (flags.json) fs.writeFileSync(path.join(flags.json, date + '.json'), JSON.stringify({...sum, ...kinds}));
}
fs.rmSync(tmp, {recursive: true}); console.log(bad ? '未通過' : '通過'); process.exitCode = bad ? 1 : 0;
