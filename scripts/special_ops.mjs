// 臨時營運調整:把 data/special_ops.json 描述的「特定日期例外班表」套進已建好的 *_times.json。
// 為什麼獨立一層:build_metro_times.mjs 每次都從 TDX 全量重建,例外若寫在資料檔裡會被靜默洗掉
// (幽靈列車家族的老坑)。這一層在寫檔前套用,重建幾次都在。
// 產出:lines[id].sets[setName] = 例外班表;lines[id].dates = { 'YYYY-MM-DD': setName }。
// 前端 prepFreqTimes() 先查 dates,命中就用該 set,沒命中才走原本的 週幾/國定假日 判定。
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const toSec = hm => { const [h, m, s = 0] = hm.split(':').map(Number); return h * 3600 + m * 60 + s; };
const depOf = tr => tr[1];                       // 首站發車秒
const endOf = tr => tr[tr.length - 1];           // 末站到達秒
const ascOf = tr => tr[tr.length - 2] > tr[0];   // 站索引遞增 = asc

// 該班次在「站索引 >= from」的支線上最晚出現的時刻(沒經過支線回 -Infinity)
function branchLast(tr, from) {
  let t = -Infinity;
  for (let i = 0; i < tr.length; i += 2) if (tr[i] >= from) t = Math.max(t, tr[i + 1]);
  return t;
}

// 班距稀釋:from 之後的班次,同方向只留間隔 >= headway 的
function thin(trains, fromSec, headwaySec) {
  const keep = [], byDir = new Map();
  for (const tr of [...trains].sort((a, b) => depOf(a) - depOf(b))) {
    if (depOf(tr) < fromSec) { keep.push(tr); continue; }
    const d = ascOf(tr) ? 'a' : 'd', last = byDir.get(d);
    // 允許 60 秒寬容:官方班表本來就不是整分對齊,嚴格比會多砍一班
    if (last != null && depOf(tr) - last < headwaySec - 60) continue;
    byDir.set(d, depOf(tr)); keep.push(tr);
  }
  return keep;
}

// 支線停駛:from 起支線(站索引 >= branchFrom)不再有車;from 之後也不再有本線發車
function suspend(trains, fromSec, branchFrom) {
  return trains.filter(tr => depOf(tr) < fromSec && branchLast(tr, branchFrom) < fromSec);
}

// 加密:from 之後改用固定班距,行駛型態沿用同方向停站最多的一班當模板,服務時間跨度不變
function densify(trains, fromSec, headwaySec) {
  const keep = trains.filter(tr => depOf(tr) < fromSec);
  const out = [...keep];
  for (const asc of [true, false]) {
    const same = trains.filter(tr => ascOf(tr) === asc);
    if (!same.length) continue;
    const spanEnd = Math.max(...same.map(depOf));   // 末班發車時刻:官方沒說要延長,跨度照舊
    if (spanEnd < fromSec) continue;
    const tpl = same.reduce((a, b) => (b.length > a.length ? b : a));
    const rel = []; for (let i = 0; i < tpl.length; i += 2) rel.push([tpl[i], tpl[i + 1] - depOf(tpl)]);
    for (let dep = fromSec; dep <= spanEnd; dep += headwaySec) {
      const tr = []; for (const [idx, off] of rel) tr.push(idx, dep + off);
      out.push(tr);
    }
  }
  return out;
}

// 常態加班(op 沒有 dates):官方公告的新增班次 TDX 還沒上架時,直接併進基準 set(不是例外日)。
// 例外日(op 有 dates)也走這裡,加進該日的例外 set。
// 行駛型態複製同 set 裡「從同一站、於 like 發車」的那班,整班平移到 dep;kinds 同步插入同一位置。
// 同一型態多班時用 deps 列出各班起站發車時刻(照官方時刻表字面抄)。
// TDX 已有同站同刻發車的班次 ⇒ 跳過並提示可刪,不會疊出兩班。
function addTrips(L, setName, adds, id, log) {
  const trains = L.sets[setName];
  for (const a of adds) {
    const from = a.from ?? 0, like = toSec(a.like);
    let added = 0;
    for (const hm of a.deps || [a.dep]) {
      const dep = toSec(hm);
      if (trains.some(tr => tr[0] === from && depOf(tr) === dep)) {
        log(`  ⚑ ${id}: ${setName} 已有 ${hm} 發車班次(TDX 已上架),本條可刪`);
        continue;
      }
      const ti = trains.findIndex(tr => tr[0] === from && depOf(tr) === like);
      if (ti < 0) throw new Error(`special_ops ${id}: ${setName} 找不到 ${a.like} 發車的模板班次`);
      const tr = trains[ti].map((v, i) => (i % 2 ? v - like + dep : v));
      let at = trains.findIndex(t => depOf(t) > dep); if (at < 0) at = trains.length;
      trains.splice(at, 0, tr);
      const ks = L.kinds?.[setName];
      if (ks) L.kinds[setName] = ks.slice(0, at) + ks[ti] + ks.slice(at);
      added++;
    }
    if (added) log(`  ⚑ ${id}: ${setName} 加 ${a.deps ? `${added} 班` : `${a.dep} 班`}(型態同 ${a.like})`);
  }
}

// 例外日取消班次(官方那天沒開的):用「起站 + 發車時刻」逐班指名(照官方時刻表字面抄),只刪該日的例外 set。
// 找不到或同刻多班 ⇒ 直接失敗:基準 set 換版了,這條要重新對官網,不能默默少刪或多刪。
function dropTrips(trains, drops, id, setName) {
  for (const d of drops) {
    const from = d.from ?? 0;
    for (const hm of d.deps) {
      const dep = toSec(hm), hit = trains.filter(tr => tr[0] === from && depOf(tr) === dep);
      if (hit.length !== 1) throw new Error(`special_ops ${id}: ${setName} 站 ${from} ${hm} 發車的班次有 ${hit.length} 班(要恰好 1 班才能取消)`);
      trains.splice(trains.indexOf(hit[0]), 1);
    }
  }
  return trains;
}

// 例外日提早發車(官方公告「原首班車前」的逐站時刻表):rule.early = [{ from, step, hm, join?, joinLine? }]。
// hm＝從站索引 from 起沿 step(±1)逐站的離站時刻,照官方表字面抄。
// join:官方表只列到基準首班車前,同一班車過了首班車時刻就是基準裡「從下一站、於 join 發車」的中途始發車
//   ⇒ 接成同一班,不另外多一台車。joinLine:那班掛在共線的另一條線(站索引相同),那條線要自己 drop 掉。
// 沒有 join:表列之後到終點照同方向停站最多的一班的站間時分往下推(多數只剩終點站到達,官方表不列)。
function addEarly(trains, early, base, linesOut, baseName, id, lid) {
  for (const e of early) {
    const tr = e.hm.split(' ').flatMap((hm, i) => [e.from + i * e.step, toSec(hm)]);
    const last = tr[tr.length - 2], next = last + e.step, same = t => (t[t.length - 2] - t[0]) * e.step > 0;
    if (e.join) {
      const pool = e.joinLine ? linesOut[e.joinLine].sets[baseName] : trains;
      const hit = pool.filter(t => t[0] === next && depOf(t) === toSec(e.join) && same(t));
      if (hit.length !== 1) throw new Error(`special_ops ${id}: ${lid} 站 ${next} ${e.join} 發車的基準班次有 ${hit.length} 班(要恰好 1 班才能接)`);
      if (e.joinLine) trains.push([...tr, ...hit[0]]); else hit[0].unshift(...tr);
      continue;
    }
    const tpl = base.filter(same).reduce((a, b) => (b.length > a.length ? b : a));
    const at = tpl.findIndex((v, i) => i % 2 === 0 && v === last);
    for (let i = at + 2; i < tpl.length; i += 2) tr.push(tpl[i], tr[tr.length - 1] + tpl[i + 1] - tpl[i - 1]);
    trains.push(tr);
  }
}

// 例外日從某時起改成固定班距或補到公告末班,可只開一段:rule.runs = [{ like, dir, cutFrom?, from?, to?, arr?, first, last?, headwayMin? }]。
// dir:站索引遞增 1、遞減 -1(環線跨首末站接縫也算同一方向);like:拿基準同方向、這個時刻從端點發車的全程車當站間時分。
// cutFrom:這個時刻起的原班次先拿掉。from／to:只開這一段的起訖站索引,first、last 是 from 站的發車時刻。
// arr:官方有給第一班到 to 站的時刻時,站間時分按比例對齊;沒有 last＝只有 first 這一班。
function addRuns(trains, runs, base, id, lid) {
  const N = Math.max(...base.flatMap(idxOf));
  const dirOf = tr => { const d = tr[2] - tr[0]; return Math.abs(d) === N && N > 1 ? -Math.sign(d) : Math.sign(d); };
  for (const r of runs) {
    if (r.cutFrom) trains = trains.filter(tr => dirOf(tr) !== r.dir || depOf(tr) < toSec(r.cutFrom));
    const hit = base.filter(tr => dirOf(tr) === r.dir && depOf(tr) === toSec(r.like)).reduce((a, b) => (a && a.length >= b.length ? a : b), null);
    if (!hit) throw new Error(`special_ops ${id}: ${lid} 找不到 ${r.like} 發車的模板班次`);
    const st = idxOf(hit), a = r.from == null ? 0 : st.indexOf(r.from), b = r.to == null ? st.length - 1 : st.indexOf(r.to, a + 1);
    if (a < 0 || b <= a) throw new Error(`special_ops ${id}: ${lid} ${r.like} 那班沒有 ${r.from}→${r.to} 這一段`);
    const seg = shifted(hit.slice(a * 2, b * 2 + 2), -hit[a * 2 + 1]), first = toSec(r.first), k = r.arr ? (toSec(r.arr) - first) / endOf(seg) : 1;
    for (let dep = first; dep <= toSec(r.last || r.first); dep += r.headwayMin * 60) {
      trains.push(seg.map((v, i) => (i % 2 ? Math.round(dep + v * k) : v)));
      if (!r.last) break;
    }
  }
  return trains;
}

// 徹夜不收班(跨年):營運日在 04:00 切換(前端 taipeiServiceDayStr、Worker trtcServiceSecOfEpoch 同一切點),所以一夜要寫進兩個 set——
//   前一天的例外 set 收到 28:00 為止、隔天的例外 set(op.dawn)從 04:00 起。多寫一秒都會在「前一天清晨／隔天深夜」憑空冒出車。
// 04:00 還在路上的車在最近的站切成兩段(整班平移到剛好 04:00 在那站,差不到半個站間):前段在該站結束、後段從該站同一秒接著開,畫面不斷車也不重疊。
// rule.overnight 的二元陣列都是 [站索引遞增, 遞減]:
//   ref／headwaySec:共線參考站／官方班距;from:固定班距第一班的起站發車時刻,此前(看 ref 的通過時刻,留半個班距)沿用基準班次;like:隔天基準裡當型態的全程車(省略＝op.overnight.until 那班,即首班車)
//   lateSec:官方 24 時後另有班距時,起站 24:00 起改用這個
//   沒有 headwaySec(官方只公告末班後的班距)＝原班次全部保留、沒有加密段,只從 night 起補班;ref、from 也不用寫
//   night:官方「3時至6時」那段的第一班,之後每 op.overnight.nightMin 分一班;extend:過了這站的車一律延駛到站 0
//   shortTurn:[遞增, 遞減] 半途折返站;op.overnight.from 之後開到這站為止的站站停車延駛到終點,站間時分照模板
//   kind:線有 kinds(機捷)時,補的與延駛的班次標這個車種
//   joins:06:00 還在路上的車接到隔天原班表 06:00 起的哪班中途始發車 [起站發車, 站索引, 該站時刻, 另一條共線(可省)],同一台車不重複;那班中間沒列的站照模板補
const DAY = 86400, SPLIT = 4 * 3600;
const idxOf = tr => tr.filter((_, i) => i % 2 === 0), timeAt = (tr, st) => { const i = tr.findIndex((v, j) => j % 2 === 0 && v === st); return i < 0 ? null : tr[i + 1]; };
const shifted = (tr, d) => tr.map((v, i) => (i % 2 ? v + d : v));
function overnight(trains, dawnTrains, rule, op, id, lid, linesOut) {
  const O = op.overnight, start = toSec(O.from), end = DAY + toSec(O.to), R = rule.overnight, eve = [], dawn = dawnTrains.slice();
  for (const [k, asc] of [[0, true], [1, false]]) {
    const same = trains.filter(tr => ascOf(tr) === asc);
    const full = (pool, hm) => {
      const hit = pool.filter(tr => ascOf(tr) === asc && depOf(tr) === toSec(hm)).reduce((a, b) => (a && a.length >= b.length ? a : b), null);
      if (!hit) throw new Error(`special_ops ${id}: ${lid} 找不到 ${hm} 發車的模板班次`);
      return shifted(hit, -depOf(hit));
    };
    const tpl = full(dawnTrains, R.like?.[k] || O.until), night0 = DAY + toSec(R.night[k]);
    const first = R.headwaySec ? toSec(R.from[k]) : night0, refFrom = R.headwaySec ? first + timeAt(tpl, R.ref) - R.headwaySec / 2 : Infinity;
    for (const tr of same) {
      if ((timeAt(tr, R.ref) ?? depOf(tr)) >= refFrom) continue;
      const last = tr[tr.length - 2];
      if (depOf(tr) >= start && last === R.shortTurn?.[k] && tr.length / 2 === Math.abs(last - tr[0]) + 1) {
        eve.push([...tr, ...idxOf(tpl).filter(s => (asc ? s > last : s < last)).flatMap(s => [s, endOf(tr) + timeAt(tpl, s) - timeAt(tpl, last)])]);
        continue;
      }
      // 延駛:過了 extend 站(且在 from 之後)的車補上到站 0 那一段,站間時分照首班車
      const at = R.extend == null ? null : timeAt(tr, R.extend), base = at - timeAt(tpl, R.extend ?? 0);
      if (at == null || Math.min(at, base) < start || (asc ? tr[0] : tr[tr.length - 2]) !== R.extend) { eve.push(tr); continue; }
      const seg = idxOf(tpl).filter(s => s < R.extend).flatMap(s => [s, base + timeAt(tpl, s)]);
      eve.push(asc ? [...seg, ...tr] : [...tr, ...seg]);
    }
    const gap = dep => (R.lateSec && dep >= DAY ? R.lateSec : R.headwaySec);
    if (R.headwaySec) for (let dep = first; dep <= end && dep <= night0 - Math.min(gap(dep), O.nightMin * 60); dep += gap(dep)) eve.push(shifted(tpl, dep));
    for (let dep = night0; dep < DAY + toSec(O.until); dep += O.nightMin * 60) {
      let tr = shifted(tpl, dep - DAY);
      if (depOf(tr) < SPLIT && endOf(tr) > SPLIT) {
        let c = 1;
        for (let i = 1; i < tr.length; i += 2) if (Math.abs(tr[i] - SPLIT) < Math.abs(tr[c] - SPLIT)) c = i;
        tr = shifted(tr, SPLIT - tr[c]);
        if (c > 1) eve.push(shifted(tr.slice(0, c + 1), DAY));
        if (c < tr.length - 1) dawn.push(tr.slice(c - 1));
        continue;
      }
      if (endOf(tr) <= SPLIT) { eve.push(shifted(tr, DAY)); continue; }
      const j = (R.joins?.[k] || []).find(x => toSec(x[0]) === depOf(tr));
      if (!j) { if (tr[tr.length - 3] > toSec(O.until) && R.joins) throw new Error(`special_ops ${id}: ${lid} ${asc ? '遞增' : '遞減'} ${dep - DAY} 秒發車的班次過了 ${O.until} 還在路上,沒有指定接哪一班`); dawn.push(tr); continue; }
      const pool = j[3] ? linesOut[j[3]].sets[op.dawn.setName] : dawn;
      const hits = pool.filter(t => ascOf(t) === asc && t[0] === j[1] && Math.floor(depOf(t) / 60) * 60 === toSec(j[2]));
      if (hits.length !== 1) throw new Error(`special_ops ${id}: ${lid} 站 ${j[1]} ${j[2]} 發車的隔日班次有 ${hits.length} 班(要恰好 1 班才能接)`);
      // 接點時刻是官方班表的,前段按比例伸縮去對齊
      const d0 = depOf(tr), ratio = (depOf(hits[0]) - d0) / (timeAt(tr, j[1]) - d0);
      const cut = tr.findIndex((v, i) => i % 2 === 0 && v === j[1]), hit = hits[0];
      const rest = idxOf(tr.slice(cut)).flatMap(s => [s, timeAt(hit, s) ?? timeAt(tr, s)]);
      const tail = rest.slice(0, rest.findIndex((v, i) => i % 2 === 0 && v === hit[hit.length - 2]) + 2);
      pool.splice(pool.indexOf(hits[0]), 1);
      dawn.push([...tr.slice(0, cut).map((v, i) => (i % 2 ? Math.round(d0 + (v - d0) * ratio) : v)), ...tail]);
    }
  }
  return [eve, dawn];
}

// 臺北日期;SPECIAL_OPS_TODAY=YYYY-MM-DD 覆寫(測過期路徑)
const taipeiToday = () => process.env.SPECIAL_OPS_TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());

// 回傳要接在 source_notes 後面的說明(改版區間真的套用時才有)
export function applySpecialOps(out, outPath, ROOT, log = console.log) {
  let cfg, notes = '';
  try { cfg = JSON.parse(readFileSync(path.join(ROOT, 'data/special_ops.json'), 'utf8')); }
  catch { return notes; }                           // 沒有例外檔就什麼都不做
  const today = taipeiToday();
  for (const op of cfg.ops || []) {
    if (op.out !== outPath) continue;
    // 例外日全都過了、而基準已換版(TDX 改點)套不上 ⇒ 跳過並提示可刪,不擋整個建置:
    // 否則沒人記得刪的過期條目會讓巡檢的 sync-metro 在 TDX 換版那天整批失敗,新班表同步不進來。
    // 還沒過的例外套不上照樣直接失敗——那是要重新對官網的訊號。
    const expired = !!op.dates && op.dates.every(d => d < today);
    // 過了的例外日是歷史,照當時套好的班表留著:TDX 之後換版,不拿新班表去重算過去那幾天
    if (expired && op.setName && (op.dawn?.dates || []).every(d => d < today) && keepPast(out, op, outPath, ROOT)) {
      log(`  ⚑ ${op.id}: 例外日 ${op.dates.join(' ')} 都已過,「${op.setName}」沿用現有檔案`);
      continue;
    }
    for (const [lid, rule] of Object.entries(op.lines)) {
      const L = out.lines[lid];
      if (op.snapshot) { if (applyRange(L, lid, rule, op, outPath, ROOT, log) && !notes.includes(op.sourceNote || '')) notes += op.sourceNote; continue; }
      try { applyLine(L, lid, rule, op, outPath, out, log); }
      catch (e) {
        if (!expired) throw e;
        if (L) { delete L.sets[op.setName]; if (op.dawn) delete L.sets[op.dawn.setName]; if (L.kinds) { delete L.kinds[op.setName]; if (op.dawn) delete L.kinds[op.dawn.setName]; } }
        log(`  ⚑ ${op.id}: 例外日 ${op.dates.join(' ')} 都已過、基準已換版套不上,這次不套用,本條可刪(${e.message})`);
      }
    }
  }
  return notes;
}

// 每條線的現有檔案都有這個例外 set 才沿用(沒有就照常套),回傳有沒有沿用。
// 先放 dawn 再放當天,跟 applyLine 的順序一樣:順序不同會被當成班表變了
function keepPast(out, op, outPath, ROOT) {
  let prev;
  try { prev = JSON.parse(readFileSync(path.join(ROOT, outPath), 'utf8')).lines; } catch { return false; }
  const days = [...(op.dawn ? [op.dawn] : []), op], lids = Object.keys(op.lines);
  if (!lids.every(lid => out.lines[lid] && days.every(d => prev[lid]?.sets?.[d.setName]))) return false;
  for (const lid of lids) for (const { setName, dates } of days) {
    const L = out.lines[lid], P = prev[lid];
    L.sets[setName] = P.sets[setName];
    if (L.kinds && P.kinds?.[setName]) L.kinds[setName] = P.kinds[setName];
    for (const d of dates) (L.dates ||= {})[d] = setName;
  }
  return true;
}

function applyLine(L, lid, rule, op, outPath, out, log) {
  if (!L) throw new Error(`special_ops ${op.id}: 線 ${lid} 不存在於 ${outPath}`);
  // 例外日整天改跑另一種既有日型(官方公告「某日採週六時刻表」):只把 dates 指過去,不複製班表
  if (op.use) {
    if (!L.sets[op.use]) throw new Error(`special_ops ${op.id}: ${lid} 沒有 set「${op.use}」`);
    L.dates = L.dates || {};
    for (const d of op.dates) L.dates[d] = op.use;
    log(`  ⚑ ${lid} 例外日 ${op.dates.join(' ')} 改跑「${op.use}」`);
    return;
  }
  // 同一則公告跨多條線、各線假日 set 名稱不同時逐線指定;那天已改版就以改版後的班表為基準
  const baseName = revised(L, rule.base || op.base, op.dates?.[0]);
  const base = L.sets[baseName];
  if (!base) throw new Error(`special_ops ${op.id}: ${lid} 沒有基準 set「${baseName}」`);
  if (!op.dates) { addTrips(L, baseName, rule.add || [], op.id, log); return; }
  let trains = base.map(tr => tr.slice());
  // 車種(目前只有機捷有 kinds)跟著班次走:前端要求 kinds 與 set 等長同序,缺了那天整天留白。
  // 稀釋/停駛只是挑掉班次;加密生出的新班不知車種,記 '0'(前端當未標)。
  const bk = L.kinds?.[baseName], kindOf = new Map(bk ? trains.map((tr, i) => [tr, bk[i]]) : []);
  if (rule.thin) trains = thin(trains, toSec(rule.thin.from), rule.thin.headwayMin * 60);
  if (rule.suspend) trains = suspend(trains, toSec(rule.suspend.from), rule.suspend.branchFrom);
  if (rule.densify) trains = densify(trains, toSec(rule.densify.from), rule.densify.headwaySec);
  if (rule.drop) trains = dropTrips(trains, rule.drop, op.id, op.setName);
  // trimBefore:基準裡早於這個時刻的站是建置時回推的始發站(官方沒有那筆發車),例外日照官方拿掉
  if (rule.trimBefore) for (const tr of trains) while (depOf(tr) < toSec(rule.trimBefore)) tr.splice(0, 2);
  if (rule.overnight) {
    const dawnBase = revised(L, rule.dawnBase || op.dawn.base, op.dawn.dates[0]), pre = L.sets[dawnBase].map(tr => tr.slice()), dk = L.kinds?.[dawnBase];
    if (dk) pre.forEach((tr, i) => kindOf.set(tr, dk[i]));
    let dawn;
    [trains, dawn] = overnight(trains, pre, rule, op, op.id, lid, out.lines);
    L.sets[op.dawn.setName] = dawn.sort((a, b) => depOf(a) - depOf(b) || endOf(a) - endOf(b));
    if (dk) {
      for (const tr of [...trains, ...dawn]) if (!kindOf.has(tr)) kindOf.set(tr, rule.overnight.kind);
      L.kinds[op.dawn.setName] = dawn.map(tr => kindOf.get(tr)).join('');
    }
    for (const d of op.dawn.dates) (L.dates ||= {})[d] = op.dawn.setName;
    log(`  ⚑ ${lid} 例外日 ${op.dawn.dates.join(' ')} 用「${op.dawn.setName}」: ${dawn.length} 班`);
  }
  if (rule.early) addEarly(trains, rule.early, base, out.lines, op.base, op.id, lid);
  if (rule.runs) trains = addRuns(trains, rule.runs, base, op.id, lid);
  trains.sort((a, b) => depOf(a) - depOf(b) || endOf(a) - endOf(b));
  L.sets[op.setName] = trains;
  if (bk) L.kinds[op.setName] = trains.map(tr => kindOf.get(tr) ?? '0').join('');
  addTrips(L, op.setName, rule.add || [], op.id, log);
  L.dates = L.dates || {};
  for (const d of op.dates) L.dates[d] = op.setName;
  log(`  ⚑ ${lid} 例外「${op.setName}」${base.length}→${trains.length} 班 (${op.dates.join(' ')})`);
}

// 改版區間(op 有 from/until、沒有 dates):官方某日起整份班表換版,TDX 卻還掛著舊版(TDX 班表沒有生效日期)。
// op.snapshot 是新版各日型的完整班表(含車種),rule.replace = { 基準日型: 輸出 set 名 }。要排在同一條線的其他 op 前面。
// from～until 每一天照前端 prepFreqTimes() 的挑法(國定假日/補假→holiday、補班→days[1]、其餘看週幾)
// 算出原本走哪個日型,有對應的就在 dates 改指快照。單日例外之後會蓋過去。
// 沒有 from/until＝官方這一版已經在跑、整份換底:replace 寫成 { 平日: 平日 },直接換掉基準 set、不寫 dates。
// 排在它前面的 op 用的還是 TDX 的基準,排在後面的(跨年)接在官方班表上。快照含兩條線時放在 lines[線].sets。
// 什麼時候停用,逐日型看基準(TDX)的內容、不看版本號:
//   跟快照逐站時刻與車種完全相同 → TDX 已換成新版,不再套,印「本條可刪」
//   還是舊版(rule.known 的指紋)   → 照套
//   兩個都不像(TDX 給了壞資料,或官方又改了一版)→ 照套並印警告;現有檔案的基準認得出來就沿用它,不收這份
const contentKey = (set, kinds) => createHash('sha256').update((set || []).flatMap((tr, i) => {
  const at = [];
  for (let j = 0; j < tr.length - 2; j += 2) at.push(`${STOP[tr[j]]}${ascOf(tr) ? 'S' : 'N'} ${hm24(tr[j + 1])} ${kinds?.[i] ?? '-'}`);
  return at;   // 終點站只有到站,官方出發時刻表沒有那筆
}).sort().join('\n')).digest('hex');
const STOP = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14a', 'A15', 'A16', 'A17', 'A18', 'A19', 'A20', 'A21', 'A22'];
const hm24 = s => { const m = Math.floor(s / 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const RANGES = new WeakMap();                       // 線 → { 基準日型: 改版後的 set 名 }
const revised = (L, name, date) => { const s = RANGES.get(L)?.[name]; return s && L.dates?.[date] === s ? s : name; };
function applyRange(L, lid, rule, op, outPath, ROOT, log) {
  if (!L) throw new Error(`special_ops ${op.id}: 線 ${lid} 不存在於 ${outPath}`);
  const J = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
  const file = J(op.snapshot), snap = file.lines?.[lid] || file, DT = J('data/tw_daytype.json');
  let prev = null;
  try { prev = J(outPath).lines[lid]; } catch { /* 第一次建置還沒有舊檔 */ }
  const live = {};
  for (const [day, setName] of Object.entries(rule.replace)) {
    if (!L.sets[day]) throw new Error(`special_ops ${op.id}: ${lid} 沒有基準 set「${day}」`);
    const sp = snap.sets?.[day], ks = snap.kinds?.[day];
    if (!sp?.length) throw new Error(`special_ops ${op.id}: 快照 ${op.snapshot} 沒有「${day}」`);
    if (L.kinds && ks?.length !== sp.length) throw new Error(`special_ops ${op.id}: 快照「${day}」車種 ${ks?.length} 字、班表 ${sp.length} 班,要等長`);
    const want = contentKey(sp, ks), old = rule.known[day], key = contentKey(L.sets[day], L.kinds?.[day]);
    if (key === want) {
      log(`  ⚑ ${op.id}: 基準「${day}」已跟官網快照逐筆相同(TDX 已換版),不再套「${setName}」,本條可刪`);
      continue;
    }
    if (key !== old) {
      const keep = setName !== day && [old, want].includes(contentKey(prev?.sets?.[day], prev?.kinds?.[day]));
      log(`  ⚠ ${op.id}: TDX 的「${day}」(${L.sets[day].length} 班)既不是舊版、也對不上官網快照,${op.from ? `${op.from} 起` : ''}繼續用快照${keep ? `,「${day}」沿用現有檔案` : ''}。請比對官網${op.recheck ? `:${op.recheck}` : ''}`);
      if (keep) { L.sets[day] = prev.sets[day]; if (L.kinds) L.kinds[day] = prev.kinds[day]; }
    }
    L.sets[setName] = sp.map(tr => tr.slice());
    if (L.kinds) L.kinds[setName] = ks;
    live[day] = setName;
  }
  if (!Object.keys(live).length) return false;
  RANGES.set(L, live);
  if (!op.from) { log(`  ⚑ ${lid} 基準「${Object.keys(live).join('／')}」改照官網快照`); return true; }
  L.dates = L.dates || {};
  const next = d => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
  let n = 0;
  for (let d = op.from; d <= op.until; d = next(d)) {
    const day = DT[d] === 1 ? (L.holiday || L.days[0]) : DT[d] === 2 ? L.days[1] : L.days[new Date(d + 'T00:00:00Z').getUTCDay()];
    if (!live[day] || L.dates[d]) continue;
    L.dates[d] = live[day]; n++;
  }
  log(`  ⚑ ${lid} 改版「${Object.values(live).join('／')}」${op.from}～${op.until} 共 ${n} 天`);
  return true;
}
