// 台鐵雙線站間裡的「單線咽喉」表（data/tra_section_throats.json），班表階段（index.html planConflictFreeRuns）
// 用它判斷對向兩班的會車點能不能落在這一段。
//
// 為什麼要有這張表：data/tra_track_sections.json 對每個站對只給一個股道數。兩站之間大半是雙線、兩端卻各有一段
// 單線（例：南迴線枋野－大武，中段雙線、兩端各約 2.7 km 單線）時，整段被標成雙線，交會推論就以為對向車可以在
// 站間任何地方錯車；畫車端走的是實體股道，兩班在那段單線上迎面相疊。
//
// 判法（只看實體路網與派車表，不靠區間表的股道數）：
//   * 站對的進路取派車表（dispatch.json）裡班表列車真的派過的 pathIds；兩個方向各取被派最多次的那一條
//     （同一方向偶爾派到別股的進路不代表常態配線）。路徑用 withVerifiedSidings(withDirectionalTracks(net))
//     校正後的版本，與畫車端（rail-3d/physical）同一份。
//   * 去程進路上，凡是回程進路也走的邊（同一對節點、方向相反）就是兩個方向共用的單線。
//   * 沿去程累計距離，把共用邊合併成區間（間隙 < MERGE_M 視為連續），長度 < MIN_M 的丟掉（站內渡線、道岔）。
//   * 只收區間表判成雙線（tracks=2）的站對：單線站對整段本來就當單線處理。
//   * 位置以「距鍵的第一站多遠」佔整條路徑的比例表示（0＝鍵的第一站，1＝第二站），鍵同 lib/parallel_tracks.mjs 的 sectionKey()。
//
// 跑法：node scripts/build_tra_section_throats.mjs  → 寫 data/tra_section_throats.json 並印每個有咽喉的站對。
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sectionKey, normSta } from './lib/parallel_tracks.mjs';
import { withVerifiedSidings } from '../rail-3d/physical/verified-sidings.js';
import { withDirectionalTracks } from '../rail-3d/physical/directional-tracks.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const net = JSON.parse(readFileSync(path.join(ROOT, 'rail-3d/physical/network.json'), 'utf8'));
const dispatch = JSON.parse(readFileSync(path.join(ROOT, 'rail-3d/physical/dispatch.json'), 'utf8'));
const sections = JSON.parse(readFileSync(path.join(ROOT, 'data/tra_track_sections.json'), 'utf8')).pairs;
const directed = withVerifiedSidings(withDirectionalTracks(net));
const MIN_M = 300, MERGE_M = 50;

const dist = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180); return Math.hypot((a[0] - b[0]) * k, a[1] - b[1]) * 111320; };
function edges(pid) {
  const p = directed.paths[pid] || net.paths[pid]; if (!p) return null;
  const ways = directed.ways || net.ways, out = [];
  let prev = null, prevC = null;
  for (const [wi, start, count] of p.walk) {
    const w = ways[wi]; const sign = count > 0 ? 1 : -1;
    for (let j = 0; j < Math.abs(count); j++) {
      const i = start + j * sign, a = i + (sign < 0 ? 1 : 0), b = i + (sign > 0 ? 1 : 0);
      if (prev == null) { prev = w.nodes[a]; prevC = w.coordinates[a]; }
      out.push([prev, w.nodes[b], dist(prevC, w.coordinates[b])]);
      prev = w.nodes[b]; prevC = w.coordinates[b];
    }
  }
  return out;
}
// 站對（有方向）→ 路徑被派次數
const use = new Map();
for (const [key, plan] of Object.entries(dispatch.plans)) {
  if (!key.startsWith('tra_sched:')) continue;
  const sig = JSON.parse(plan.stopSignature);
  for (let i = 0; i + 1 < sig.length; i++) {
    const a = normSta(sig[i][0].split(':')[1]), b = normSta(sig[i + 1][0].split(':')[1]), pid = String(plan.pathIds[i]);
    const m = use.get(a + '>' + b) || use.set(a + '>' + b, new Map()).get(a + '>' + b);
    m.set(pid, (m.get(pid) || 0) + 1);
  }
}
const top = m => m && [...m].sort((x, y) => y[1] - x[1])[0]?.[0];
const out = {};
for (const [k, v] of Object.entries(sections)) {
  if (v.tracks !== 2) continue;
  const [a, b] = k.split('|');
  const fw = top(use.get(a + '>' + b)), bw = top(use.get(b + '>' + a));
  if (!fw || !bw) continue;
  const E = edges(fw), R = edges(bw); if (!E || !R) continue;
  const rev = new Set(R.map(([x, y]) => y + '>' + x));
  const total = E.reduce((s, e) => s + e[2], 0); if (!(total > 0)) continue;
  const iv = []; let cum = 0;
  for (const [x, y, l] of E) {
    if (rev.has(x + '>' + y)) {
      const last = iv[iv.length - 1];
      if (last && cum - last[1] < MERGE_M) last[1] = cum + l; else iv.push([cum, cum + l]);
    }
    cum += l;
  }
  const single = iv.filter(([p, q]) => q - p >= MIN_M).map(([p, q]) => [+(p / total).toFixed(4), +(q / total).toFixed(4)]);
  if (!single.length) continue;
  out[k] = { lengthM: Math.round(total), single, paths: [fw, bw] };
  console.log(k, Math.round(total), 'm', single.map(([p, q]) => `${(p * total / 1000).toFixed(2)}–${(q * total / 1000).toFixed(2)} km`).join('、'));
}
writeFileSync(path.join(ROOT, 'data/tra_section_throats.json'), JSON.stringify({ version: 1,
  source: 'scripts/build_tra_section_throats.mjs（rail-3d/physical/network.json＋dispatch.json）', sections: out }, null, 1) + '\n');
console.log('站對數', Object.keys(out).length);
