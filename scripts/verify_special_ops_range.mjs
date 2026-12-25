// 改版區間(special_ops 的 from/until 條目)什麼時候停用:看 TDX 的內容,不看版本號。
// 用法:node scripts/verify_special_ops_range.mjs   (自帶小班表,在暫存目錄跑 scripts/special_ops.mjs,不碰 data/)
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { applySpecialOps } from './special_ops.mjs';

const H = 3600, OUT = 'data/tymc_times.json';
const run = (dep, step = 1) => [0, 1, 2].flatMap(i => [step > 0 ? i : 2 - i, dep + i * 300]);
const day = (...deps) => ({ set: deps.flatMap(d => [run(d), run(d + 60, -1)]), kinds: '1'.repeat(deps.length * 2) });
const OLD = { 平日: day(6 * H, 18 * H, 22 * H), 假日: day(6 * H, 22 * H) };
const NEW = { 平日: day(6 * H, 18 * H, 22 * H + 120), 假日: day(6 * H, 22 * H + 120) };   // 深夜晚 2 分
// 指紋照官網那種「站+方向 時:分 車種」寫,跟 special_ops.mjs 各算各的
const hm = s => new Date(s * 1000).toISOString().slice(11, 16);
const key = ({ set, kinds }) => createHash('sha256').update(set.flatMap((t, i) => [0, 2].map(j => `A${t[j] + 1}${t[4] > t[0] ? 'S' : 'N'} ${hm(t[j + 1])} ${kinds[i]}`)).sort().join('\n')).digest('hex');
const pack = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, structuredClone(v)]));
const line = d => ({ days: ['假日', '平日', '平日', '平日', '平日', '平日', '假日'], holiday: '假日', sets: { 平日: d.平日.set, 假日: d.假日.set }, kinds: { 平日: d.平日.kinds, 假日: d.假日.kinds } });

// 改點前一天到之後第二天:12/30(三)、12/31(四,跨年整夜)、1/1(五,國定假日)、1/2(六)、1/4(一)
function build(tdx, onDisk = OLD) {
  const root = mkdtempSync(path.join(tmpdir(), 'ops-range-')), put = (f, v) => writeFileSync(path.join(root, f), JSON.stringify(v));
  mkdirSync(path.join(root, 'data'));
  put('data/tw_daytype.json', { '2027-01-01': 1 });
  put('data/snap.json', { sets: { 平日: NEW.平日.set, 假日: NEW.假日.set }, kinds: { 平日: NEW.平日.kinds, 假日: NEW.假日.kinds } });
  put('data/special_ops.json', { ops: [
    { id: 'range', out: OUT, from: '2026-12-31', until: '2027-01-10', snapshot: 'data/snap.json', sourceNote: ';NOTE',
      lines: { A: { replace: { 平日: '改點平日', 假日: '改點假日' }, known: { 平日: key(OLD.平日), 假日: key(OLD.假日) } } } },
    { id: 'one-day', out: OUT, setName: '單日', base: '平日', dates: ['2026-12-31'], lines: { A: { add: [{ from: 0, like: '18:00', dep: '19:00' }] } } },
  ] });
  put(OUT, { lines: { A: line(pack(onDisk)) } });
  const out = { lines: { A: line(pack(tdx)) } }, log = [];
  const note = applySpecialOps(out, OUT, root, m => log.push(m));
  rmSync(root, { recursive: true });
  const L = out.lines.A;
  const at = d => { const s = L.dates?.[d] || (d === '2027-01-01' ? L.holiday : L.days[new Date(d + 'T00:00:00Z').getUTCDay()]); return { set: L.sets[s], kinds: L.kinds[s] }; };
  return { L, at, note, warn: log.filter(m => m.includes('⚠')), retired: log.filter(m => m.includes('TDX 已換版')) };
}

let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) fail++; console.log(`  ${c ? '✓' : '✗'} ${m}`); };
const shows = (r, d, want) => key(r.at(d)) === key(want);
// 不管 TDX 給什麼,網站 12/31 起都要是官網新時刻,之前都要是舊時刻
function dates(r, before = OLD.平日) {
  ok(shows(r, '2026-12-30', before), '12/30 是改點前的平日班表');
  ok(shows(r, '2027-01-04', NEW.平日) && shows(r, '2027-01-02', NEW.假日) && shows(r, '2027-01-01', NEW.假日), '1/1、1/2、1/4 是官網改點後的班表');
  const eve = r.at('2026-12-31'), extra = eve.set.filter(t => t[1] === 19 * H);
  const rest = { set: eve.set.filter(t => t[1] !== 19 * H), kinds: '1'.repeat(6) };
  ok(extra.length === 1 && key(rest) === key(NEW.平日), '12/31 單日例外接在改點後的班表上');
}

console.log('[TDX 還是舊版]');
{ const r = build(OLD); dates(r); ok(!r.warn.length && !r.retired.length && r.note === ';NOTE', '照套快照、不警告、有來源附註'); }

console.log('[TDX 給壞資料:平日變成假日的內容,時刻還是舊的]');
{ const r = build({ 平日: OLD.假日, 假日: OLD.假日 }); dates(r); ok(r.warn.length === 1 && r.warn[0].includes('平日') && !r.retired.length && r.note === ';NOTE', '不停用、只對平日警告'); }

console.log('[TDX 給壞資料:平日變成新的假日內容]');
{ const r = build({ 平日: NEW.假日, 假日: NEW.假日 }); dates(r); ok(r.warn.length === 1 && r.retired.length === 1 && r.retired[0].includes('假日'), '假日停用、平日照套並警告'); }

console.log('[TDX 換成新時刻]');
{ const r = build(NEW); dates(r, NEW.平日); ok(!r.warn.length && r.retired.length === 2 && r.note === '' && !r.L.sets.改點平日 && !r.L.sets.改點假日, '兩個日型都停用、沒有多餘的 set 與附註'); }

console.log('[TDX 給壞資料,現有檔案也不認得]');
{ const r = build({ 平日: OLD.假日, 假日: OLD.假日 }, { 平日: OLD.假日, 假日: OLD.假日 }); ok(r.warn.length === 1 && shows(r, '2027-01-04', NEW.平日), '照套快照並警告'); }

console.log(`\n${fail ? '✗' : '✓'} ${n - fail} 過 / ${fail} 失敗`);
process.exit(fail ? 1 : 0);
