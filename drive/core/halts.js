// 每款車平常停哪些站。不照班次開的時候（自由行駛、任務、推薦路線、每日與每週的題目）用這一份，照班次開的照那班車自己的停站。
// data/services/halts.json 由 scripts/build_drive_services.mjs 從官方班表算：同一款車經過這一站，有一半以上會停，才算平常會停。
import { byId } from '../data/vehicles.js';

/** 班表上沒有這款車，或它不跑這一站，就往後問下一款。退役的自強號照推拉式自強號，莒光號客車照莒光號 */
const LIKE = {
  emu3000: ['emu3000', 'e1000'], temu1000: ['temu1000', 'temu2000', 'emu3000', 'e1000'], temu2000: ['temu2000', 'emu3000', 'e1000'],
  e1000: ['e1000', 'emu3000'], dr3100: ['dr3100', 'e1000', 'emu3000'], juguang: ['juguang', 'e1000', 'emu3000'],
  haifeng: ['haifeng', 'emu3000', 'e1000'], shanlan: ['shanlan', 'emu3000', 'e1000'], blue: ['blue'],
};
const RETIRED = /^(emu100|emu200|emu300|emu1200|dr2800|dr2900|dr3000)$/, TOUR = /^(mingri|shanhai|pingyuan)$/;
const COACH = { ppcoach: 'e1000', juguang: 'juguang', fuxing: 'juguang', pc32701: 'juguang', sa32820: 'juguang', mingricoach: 'emu3000' };

/** 這款車照哪一種停法：null 每站都停，'none' 中途不停，其他是班表上的車種 */
export function patternOf(vehicle) {
  const v = byId(vehicle.mine?.modelId ?? vehicle.id) ?? vehicle, id = v.fictional || LIKE[v.id] ? v.id : v.base ?? v.id;
  if (vehicle.freight) return 'none';                       // 貨車沒有旅客上下，車站都是通過
  if (v.system === 'thsr') return '700t';
  if (id === 'airportexpress') return id;
  if (v.system === 'afr') return 'dl45';
  if (v.system !== 'tra' || v.free || v.kind === 'steam') return null;
  if (LIKE[v.id]) return v.id;
  if (LIKE[v.base]) return v.base;
  if (RETIRED.test(v.id)) return 'e1000';
  if (TOUR.test(v.id) || TOUR.test(v.base)) return 'emu3000';
  if (!v.loco) return null;                                 // 區間車、支線小車
  const coach = /^(?:own-)?([a-z0-9]+)-\d+$/.exec(vehicle.consistId ?? v.consist?.[0].id)?.[1];
  return COACH[coach] ?? null;                              // 藍皮客車是普快，每站都停
}

const table = () => table.file ??= fetch(new URL('../data/services/halts.json', import.meta.url)).then((r) => r.json()).catch((e) => { table.file = null; throw e; });
export const loadHalts = () => table();

/** 這款車在這個方向平常停的站名；每站都停的回 null。book：loadHalts() 的結果 */
export function usualHalts(book, vehicle, dirId, stations) {
  const how = patternOf(vehicle), line = book[dirId.replace(/-[ab]$/, '')];
  if (how === 'none') return [];
  if (!how || !line) return null;
  const rows = (LIKE[how] ?? [how]).map((id) => line[id]).filter(Boolean);
  if (!rows.length) return null;                            // 這種車不跑這條線（支線）：沒有平常可言，每站都停
  // 班表上沒有這類車開到的站（蘇澳）當作會停；機捷直達車本來就不開到老街溪
  return stations.filter(({ name }) => { const row = rows.find(([stop, pass]) => stop.includes(name) || pass.includes(name)); return row ? row[0].includes(name) : how !== 'airportexpress'; }).map((s) => s.name);
}

/** 從第 from 站開到第 to 站，會停的站序；終點一定停。halts 是 null 就每站都停 */
export const callsAt = (stations, halts, from, to) => stations.map((_, i) => i).filter((i) => i > from && i <= to && (i === to || !halts || halts.includes(stations[i].name)));
/** 從第 from 站開出去，可以開到哪幾站收尾。平常不停的線路盡頭，前面沒有別的站才算 */
export function endsAt(stations, halts, from) {
  const last = stations.length - 1, list = callsAt(stations, halts, from, last);
  return list.length > 1 && halts && !halts.includes(stations[last].name) ? list.slice(0, -1) : list;
}
