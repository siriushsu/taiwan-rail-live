// 以已驗證的歷史摘要補缺測跑段。只適用同車次、同一種班表，正式停車時刻不可變。
import { createHash } from 'node:crypto';

const norm = s => s.replaceAll('台', '臺').trim();
const sameSchedule = tr => createHash('sha256').update(JSON.stringify([
  String(tr.train), tr.typeName, tr.carName,
  tr.stops.map(s => s.stop === false ? [norm(s.name)] : [norm(s.name), s.arrSec, s.depSec]),
])).digest('hex');

function matches(schedule, r, model, gps, reports) {
  const choices = schedule.trains.filter(x => String(x.train) === r.train);
  if (!choices.length || choices.some(t => sameSchedule(t) !== r.signature)) return null;
  const indexes = new Set(choices.map(t => schedule.trains.indexOf(t)));
  const days = Object.entries(schedule.dates).filter(([, entries]) => entries.some(i => indexes.has(i)));
  if (!days.length || days.some(([d]) => d <= r.through || !r.weekdays.includes(new Date(d).getUTCDay()))) return null;
  const s = choices[0].stops, i = s.findIndex(v => norm(v.name) === r.from);
  const j = s.findIndex((v, k) => k > i && v.stop !== false);
  if (i < 0 || s[i].stop === false || j < 0 || norm(s[j].name) !== r.to || r.fractions.length !== j-i-1) return null;
  const via = s.slice(i+1, j).map(v => norm(v.name));
  if (new Set(s.map(v => norm(v.name))).size !== s.length || via.some(k => model[r.train]?.[k] != null)) return null;
  if (Object.keys(gps?.runs || {}).some(key => norm(key).startsWith(r.from + '|' + r.to + '|'))) return null;
  if (Object.values(reports || {}).some(obs => obs[r.train]?.[r.to])) return null;
  return { s, i, j, via };
}

export function restorePrior({ summaries, schedule, layerA, gps, reports, result, gates, segDist }) {
  const used = [];
  for (const item of summaries) {
    if (!Number.isInteger(item.samples) || item.samples < gates.minDays || !(item.madSec <= gates.madSec)) continue;
    const run = matches(schedule, item, layerA, gps, reports);
    if (!run) continue;
    const { s, i, j, via } = run;
    const f = [0, ...item.fractions, 1000], T = s[j].arrSec - s[i].depSec;
    if (!f.every((v, k) => {
      if (!k) return true;
      const dt = (v - f[k-1]) * T / 1000;
      const speed = 3600 * segDist(s[i+k-1], s[i+k]) / dt;
      return Number.isInteger(v) && dt > 0 && speed >= gates.vLo && speed <= gates.vFinalHi;
    })) continue;
    const slots = result[item.train] ??= {};
    via.forEach((k, p) => { slots[k] = item.fractions[p]; });
    used.push({ train: item.train, from: item.from, to: item.to, through: item.through });
  }
  return used;
}

// 只匯出已確認的完整訓練版，供審核後另行納入。舊日紀錄與個別回報不進檔案。
export function summarizePrior(audit, schedule) {
  return audit.changes.map(r => {
    const i = schedule.trains.findIndex(t => String(t.train) === r.train);
    const tr = schedule.trains[i];
    const days = Object.entries(schedule.dates).filter(([, ids]) => ids.includes(i)).map(([day]) => day);
    const anchors = Object.values(r.anchors);
    const through = audit.history.map(h => h.date).sort().at(-1);
    if (!tr || !days.includes(audit.serviceDay) || through >= audit.serviceDay || anchors.length < 2) throw Error('摘要來源不符');
    const fractions = tr.stops.slice(r.start+1,r.end).map(s => r.fractions[norm(s.name)]);
    if (tr.stops[r.start].name !== r.from || tr.stops[r.end].name !== r.to ||
        tr.stops[r.end].arrSec - tr.stops[r.start].depSec !== r.duration ||
        !fractions.every(n => Number.isInteger(n) && n>0 && n<1000)) throw Error('跑段與摘要不符');
    return { train: r.train, from: norm(r.from), to: norm(r.to), through,
      weekdays: [...new Set(days.map(d => new Date(d).getUTCDay()))].sort(),
      samples: Math.min(...anchors.map(x => x.dates.length)), madSec: Math.max(...anchors.map(x => x.mad)),
      signature: sameSchedule(tr), fractions };
  });
}
