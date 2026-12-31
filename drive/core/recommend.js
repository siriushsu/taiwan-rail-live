// 推薦只用車庫裡已有的車。秒數是各段白天自由駕駛的 arr - dep，選單不用為每款車下載軌道。
// 車款、方向、起訖站、秒數、推薦理由。起訖站用名字，站序變了不會開錯段；兩站都要是這款車平常會停的（scripts/check_drive_halts.mjs 會對）。
import { byId, lineStatus, consistsFor } from '../data/vehicles.js';
import { toleranceOf } from './trip.js';

const ROUTES = {
  first: ['c371', 'mrt-R_XBT-a', '北投', '新北投', 170],
  river: ['danhai', 'ntdlrt-V-a', '紅樹林', '竿蓁林', 85],
  tram: ['caf', 'krtc-C-a', '籬仔內', '凱旋瑞田', 80],
  local: ['emu500', 'tra-west-north-a', '五堵', '汐止', 115],
  lever: ['c321', 'mrt-BL-a', '頂埔', '永寧', 155],
  aim: ['c321', 'mrt-BL-a', '西門', '台北車站', 115],
  fast: ['700t', 'thsr-main-a', '台北', '板橋', 325],
  hill: ['dl39', 'afr-zhaoping-a', '阿里山', '沼平', 265],
  branch: ['dr1000', 'tra-pingxi-a', '十分', '望古', 250],
  long: ['e500', 'tra-west-north-a', '八堵', '七堵', 200],
  steam: ['ct273', 'tra-west-north-a', '五堵', '汐止', 160],
};
const ORDER = {
  easy: ['first', 'river', 'tram', 'local', 'fast', 'hill'],
  own: ['local', 'first', 'river', 'long', 'branch', 'fast', 'tram'],
  standard: ['lever', 'fast', 'hill', 'local', 'steam', 'branch', 'long', 'tram'],
  real: ['aim', 'long', 'hill', 'steam', 'fast', 'branch', 'local', 'river'],
};
const FAR = 15000;                                         // 再練一次的那一段最長幾公尺
const NEXT = { easy: 'own', own: 'standard', standard: 'real' };
export const LEVELS = [...Object.keys(ORDER), 'duty'];

// 最佳紀錄不能回答「上一趟有沒有靠代停」。只留最近一次實際停妥的站間，不影響成績或解鎖。
export function lastDrive(result, vehicleId, previous) {
  const v = byId(vehicleId), stop = result?.stops?.findLast(s => s.complete && s.stops && Number.isFinite(s.error));
  if (!v || !stop?.dirId || result.failed || !LEVELS.includes(result.assist)) return previous;
  // 從上一個停過的站算起，中間通過的不算
  const { dirId, to, error } = stop, { assist } = result, k = result.stops.indexOf(stop), first = result.stops.findLastIndex((s, i) => i < k && (s.stops || s.dirId !== dirId)) + 1, { from } = result.stops[first];
  const retry = !!stop.helped || stop.deductions?.some(d => d.code === 'again') ||
    Math.abs(error) > toleranceOf(v, assist === 'duty' ? 'real' : assist) || !['you', 'jia'].includes(stop.grade);
  const steady = !retry && ['real', 'duty'].includes(assist) ? Math.min(2, (previous?.steady || 0) + 1) : 0;
  return { vehicleId, dirId, from, to, assist, retry, steady };
}

export function recommendedLevel({ lastDrive: last, runs }, preference) {
  if (!last) return runs && ORDER[preference] ? preference : 'easy';
  if (last.assist === 'duty' || last.steady >= 2) return 'duty';
  return last.retry ? last.assist : NEXT[last.assist] ?? 'real';
}

const plain = name => name.replace(/台/g, '臺');
// 同難度換一趟。推薦升級時先留在熟悉的車站，上一趟需要幫忙時則先重試。
export function routesFor(lines, open, level, last, halts = () => null) {
  const out = [];
  function add([vehicleId, dirId, a, b, sec], reason) {
    const vehicle = byId(vehicleId);
    if (!vehicle || !open(vehicleId) || lineStatus(vehicle, dirId) !== 'real') return;
    const line = lines.find(l => l.dirs.some(d => d.id === dirId));
    const dir = line?.dirs.find(d => d.id === dirId);
    if (!dir) return;
    const st = dir.stations, names = halts(vehicle, dir)?.map(plain), after = k => st.findIndex((s, i) => i > k && plain(s.name) === plain(b));
    const fromStop = st.findIndex((s, k) => plain(s.name) === plain(a) && after(k) > 0), toStop = after(fromStop);
    // 上一趟停的站，可能是這款車平常不停的，也可能離上一站很遠：都不拿來再練
    if (fromStop < 0 || names && !(names.includes(plain(a)) && names.includes(plain(b))) || Math.abs(st[toStop].s - st[fromStop].s) > FAR) return;
    const duplicate = out.find(r => r.vehicle.id === vehicleId && r.dir === dir && r.fromStop === fromStop);
    if (duplicate) { duplicate.sec ??= sec; return; }
    const sets = consistsFor(vehicle, dirId);
    const consistId = (sets?.find(c => c.default) ?? sets?.[0])?.id ?? null;
    if (vehicle.consist && !consistId) return;
    out.push({ line, dir, vehicle, fromStop, toStop, consistId, sec, reason });
  }
  if (last && last.assist !== 'duty' && (level === last.assist && last.retry || !last.retry && level === NEXT[last.assist])) {
    add([last.vehicleId, last.dirId, last.from, last.to], last.retry ? 'retry' : level);
  }
  const keys = ORDER[level] ?? [];
  // 熟悉把手後，先試另一種控制方式。
  const lastType = byId(last?.vehicleId)?.control;
  const sorted = level === 'standard' && lastType ? [...keys].sort((a, b) =>
    Number(byId(ROUTES[a][0])?.control === lastType) - Number(byId(ROUTES[b][0])?.control === lastType)) : keys;
  for (const key of sorted) add(ROUTES[key], key);
  return out;
}
