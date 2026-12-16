// 把已出貨派車表在「站座標修正清單」站上的停車點／通過切點搬回月台（issue #137 汐科；原案 docs/tra-overlap-rootcause-0914.md §9.11 F18b）。
//
// 為什麼不重跑 build_physical_routes → 求解 → assemble → pack：那是整包重解，會連帶重排別站的月台與待避，
// pack 也會丟掉後來補進、沒被派車用到的台鐵路徑（同 splice_thsr_physical.mjs 的理由）。這支只動清單站的進站段與出站段。
//
// 規則：
//   * 清單＝scripts/fixtures/tra-station-coord-overrides.json；每站的座標必須等於 data/tra.json 該站的值。
//   * 要搬誰＝每一份台鐵計畫裡經過該站（停靠與通過都算）、而節點離清單座標超過 maxGapM 的。
//     通過車也要搬：它在該站的節點是進站段／出站段的切點，只搬停靠車，兩類車在同一站間被拉出不同的速度（F18b 第一輪的教訓）。
//   * 候選＝topology.stopCandidates(清單座標) 在 maxGapM 內的 OSM railway=stop 節點，必須正好是清單 evidence 寫的那幾個（不憑空造月台）。
//   * 搬到同一條股道（g.trackGroups 相同）上的候選：股道血統不變，派車原本排開的同股衝突也跟著不變；
//     進出兩段都要走方向模型的順向路徑（track_directions.mjs 的 cleanRoute），前一站、本站、下一站三個接點都要接得上（g.canTurn）。
//   * 同股沒有候選、或路徑接不上的，留原地並記原因；結尾斷言沒有留原地的。
//   * 冪等：拿自己的輸出再跑一次，要搬 0 筆。
// 不動：時刻、stopSignature、holds、ways、別站的節點。舊路徑留在 network.json（別的補足資料可能引用編號）。
//
// 用法：node scripts/relocate_physical_station_stops.mjs（就地改 rail-3d/physical/{network,dispatch}.json；NETWORK=／DISPATCH=／OUT_DIR= 可換）
// 之後：level-profiles.json 換 network.json 雜湊 → build_tra_track_sections → build_run_profiles → build_tra_overtake_tracks → build_data_manifest。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { makeDirectionModel } from './lib/track_directions.mjs';
import { distanceM } from '../rail-3d/integration/train-path.js';

const SYS = 'tra_sched';
const NET = process.env.NETWORK || 'rail-3d/physical/network.json', DISP = process.env.DISPATCH || 'rail-3d/physical/dispatch.json';
const OUT_DIR = process.env.OUT_DIR || 'rail-3d/physical';
const net = JSON.parse(fs.readFileSync(NET, 'utf8')), dispatch = JSON.parse(fs.readFileSync(DISP, 'utf8'));
const list = JSON.parse(fs.readFileSync('scripts/fixtures/tra-station-coord-overrides.json', 'utf8')).stations;
const tra = JSON.parse(fs.readFileSync('data/tra.json', 'utf8'));

const M = makeDirectionModel({ net, dispatch });
const { g, paths, cleanRoute, turnOK, newPaths } = M, { clean } = M.classify(), memo = new Map();
const report = [];
for (const st of list) {
  const C = [st.lon, st.lat], key = SYS + ':' + st.name;
  for (const ln of tra.lines) for (const s of ln.stations) if (s.name === st.name) assert.deepEqual([s.lon, s.lat], C, `${st.name} 的清單座標與 data/tra.json 不同`);
  const cands = g.stopCandidates({ name: st.name, lat: st.lat, lon: st.lon }, SYS).filter(c => distanceM(c.coordinate, C) <= st.maxGapM);
  assert.deepEqual(cands.map(c => c.nodeId).sort(), [...st.evidence.osmStopNodes].sort(), `${st.name} 的月台停車點與清單 evidence 不同`);
  const groupOf = n => g.trackGroups.get(n) || n;
  const out = { station: st.name, moved: 0, kept: 0, stays: [], byMove: {} };
  for (const [pk, plan] of Object.entries(dispatch.plans)) {
    if (!pk.startsWith(SYS + ':')) continue;
    const sig = JSON.parse(plan.stopSignature), ids = plan.pathIds, last = sig.length - 1;
    for (let i = 0; i <= last; i++) {
      if (sig[i][0] !== key) continue;
      const cur = i < last ? paths[ids[i]].from : paths[ids[i - 1]].to;
      if (distanceM(g.nodes.get(cur).coordinate, C) <= st.maxGapM) { out.kept++; continue; }
      const prev = i > 0 ? paths[ids[i - 1]].from : null, next = i < last ? paths[ids[i]].to : null;
      let best = null, why = '同股沒有月台停車點';
      for (const c of cands.filter(c => groupOf(c.nodeId) === groupOf(cur))) {
        const inR = i > 0 ? cleanRoute(prev, c.nodeId, paths[ids[i - 1]].lengthM, clean, memo) : null;
        const outR = i < last ? cleanRoute(c.nodeId, next, paths[ids[i]].lengthM, clean, memo) : null;
        if ((i > 0 && !inR) || (i < last && !outR)) { why = '無順向路徑'; continue; }
        const ids2 = ids.slice(); if (i > 0) ids2[i - 1] = inR.id; if (i < last) ids2[i] = outR.id;
        if ((i > 1 && !turnOK(ids2[i - 2], ids2[i - 1])) || (i > 0 && i < last && !turnOK(ids2[i - 1], ids2[i])) || (i + 1 < last && !turnOK(ids2[i], ids2[i + 1]))) { why = '道岔接不上'; continue; }
        const len = (inR?.lengthM || 0) + (outR?.lengthM || 0);
        if (!best || len < best.len) best = { c, ids2, len };
      }
      if (!best) { out.stays.push({ plan: pk, i, node: cur, why }); continue; }
      ids.splice(0, ids.length, ...best.ids2); out.moved++;
      const mk = cur + '→' + best.c.nodeId + (sig[i][2] > sig[i][1] || i === 0 || i === last ? '（停）' : '（過）');
      out.byMove[mk] = (out.byMove[mk] || 0) + 1;
    }
  }
  report.push(out);
}
// 收尾自檢：改過的計畫仍首尾相接、每個接點接得上
for (const [pk, plan] of Object.entries(dispatch.plans)) if (pk.startsWith(SYS + ':'))
  for (let i = 1; i < plan.pathIds.length; i++) assert.equal(paths[plan.pathIds[i - 1]].to, paths[plan.pathIds[i]].from, pk + ' 第 ' + i + ' 段不相接');
for (const r of report) assert.equal(r.stays.length, 0, `${r.station} 有 ${r.stays.length} 筆留原地：${JSON.stringify(r.stays.slice(0, 5))}`);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'network.json'), JSON.stringify({ ...net, paths: { ...net.paths, ...newPaths } }));
fs.writeFileSync(path.join(OUT_DIR, 'dispatch.json'), JSON.stringify(dispatch));
console.log(JSON.stringify({ report, newPaths: Object.fromEntries(Object.entries(newPaths).map(([id, p]) => [id, `${p.from}→${p.to} ${p.lengthM.toFixed(1)} m`])) }, null, 1));
