// 開列車：停在月台等會車時，旁邊那班車有停靠就要開門、停夠了關好門才開走；只通過、只是在等的不開。
// 前半看遊戲給的狀態（core/signals.js 的 shut），後半看車窗頁怎麼照著開（ride/runtime/modules/passing/doors.mjs）。
// 用法：node --no-warnings scripts/check_drive_meet_doors.mjs      約 20 秒
import fs from 'node:fs';
import { ride } from './check_drive_trips.mjs';
import { byId } from '../drive/data/vehicles.js';
import { loadTrack } from '../drive/core/track.js';
import { listServices } from '../drive/core/services.js';

const bad = [], DT = 1 / 20;

/** 照班次開一趟，看每一班對向車在月台上的門：回傳看到幾次停靠、幾次關好門才開走、幾班沒停靠的 */
async function beside(dirId, service, date, from, to) {
  const names = (await loadTrack(dirId)).stations.map((s) => s.name), { no } = service;
  const was = new Map(), seen = { calls: 0, left: 0, waits: 0 };
  let last = null;
  const watch = (snap, _, { trip }) => {
    for (const x of trip.trains) {
      const p = was.get(x.id);
      if (x.standing && x.shut === undefined) { bad.push(`${dirId} ${no}：${x.no} 停在月台，遊戲沒說門開不開`); was.set(x.id, { told: true }); continue; }
      if (p?.told) continue;
      const now = { ...x, at: p?.standing ? p.at : x.head, shutFor: x.shut ? (p?.shutFor ?? 0) + Math.max(0, snap.t - last) : 0, calls: x.standing ? x.shut !== null : p?.calls };
      if (x.standing && !p?.standing) seen[x.shut === null ? 'waits' : 'calls']++;
      if (x.standing && x.shut === false && p?.standing && Math.abs(x.head - p.head) > 0.5) bad.push(`${dirId} ${no}：${x.no} 門還開著就動了`);
      if (p?.standing && !x.standing && x.head !== null && p.calls) { if (p.shutFor >= 4) seen.left++; else bad.push(`${dirId} ${no}：${x.no} 只關門 ${p.shutFor.toFixed(1)} 秒就開走`); }
      was.set(x.id, now);
    }
    last = snap.t;
  };
  const r = await ride(dirId, byId(service.vehicleId), { service, made: { mode: 'service', dirId, fromStop: names.indexOf(from), toStop: names.indexOf(to), service, vehicleId: service.vehicleId, date, startSec: 0, assist: 'standard', pace: 1 }, watch });
  if (r.bad.length) bad.push(`${dirId} ${no} 開不完：${r.bad[0]}`);
  console.log(`${dirId} ${no} ${from}→${to}　停靠 ${seen.calls} 次、關好門開走 ${seen.left} 次、只是停著等 ${seen.waits} 次`);
  return seen;
}
const all = { calls: 0, left: 0, waits: 0 };
for (const [dirId, no, date, from, to] of [['tra-jiji-b', '2708', '2026-12-24', '集集', '源泉'], ['tra-pingxi-a', '4824', '2026-12-24', '三貂嶺', '平溪'], ['tra-south-link-a', '3001', '2026-12-24', '枋寮', '大武']]) {
  const service = (await listServices({ dirId, date })).find((s) => s.no === no);
  if (!service) { bad.push(`${dirId} ${date} 沒有 ${no} 次，換一班來驗`); continue; }
  const got = await beside(dirId, service, date, from, to);
  for (const k in all) all[k] += got[k];
}
if (!all.calls || !all.left) bad.push('沒有遇到停靠的車，等於沒驗');

const file = new URL('../ride/runtime/modules/passing/doors.mjs', import.meta.url);
if (!fs.existsSync(file)) bad.push('車窗頁的對向車不會開門');
else {
  const { opening, deck } = await import(file);
  /** 一班車到站停 hold 秒，遊戲說 told(秒)；回傳每 0.1 秒的門 */
  const play = (row, told, upto) => {
    const tr = { t: { st: [row] } }, out = [];
    opening(tr, { k: 0, dwell: false }, row[1] - 30, undefined);      // 還在開過來
    for (let t = row[1]; t < upto; t += 0.1) out.push([t - row[1], opening(tr, { k: 0, at: 1, dwell: true }, t, told?.(t - row[1]))]);
    return (sec) => out.findLast(([t]) => t <= sec + 1e-6)[1];
  };
  const say = (ok, what) => { if (!ok) bad.push(what); };
  const timed = play([0, 1000, 1060, 1], null, 1060);                     // 照班表停一分鐘
  say(timed(1) === 0 && timed(6) === 1 && timed(50) === 1 && timed(59) === 0, '照班表停一分鐘的車：沒有停妥才開、開走前關好');
  const held = play([0, 1000, 1060, 1], (t) => t >= 200, 1210);           // 被號誌擋著
  say(held(100) === 1 && held(199) === 1 && held(204) === 0, '被號誌擋著的車：門要一直開到放行');
  say(play([0, 1000, 1004, 0], null, 1004)(3) === 0, '通過的車開了門');
  say(play([0, 1000, 1200, 1], () => null, 1200)(100) === 0, '只是在等的車開了門');
  // 本車在 0、對向車在右邊 x 公尺，鄰軌也在那裡：隔得遠中間是島式月台，靠得近月台在外側
  const side = (x, rails) => Math.sign(deck({ style: { crossSection: () => ({ x: 0, y: 0, z: 0, cs: 1, sn: 0 }), neighbors: () => rails.map((d) => ({ x: d, y: 0, z: 0 })) } }, 0, { x, y: 0, z: 0 })[0]);
  say(side(12, [12]) === -1, '中間隔著月台，門要開在靠本車這邊');
  say(side(4, [4]) === 1, '兩股道並排，門要開在外側');
  say(side(10.1, [10.1, 7.6]) === -1, '它自己那股畫的位置差一點，不算另一股道');
}
if (bad.length) { console.error([...new Set(bad)].map((x) => `✗ ${x}`).join('\n')); process.exit(1); }
console.log('✓ 停靠的車開門、停夠關好才走，通過與只是在等的不開');
process.exit(0);
