// 聖誕老人雪橇、山海號、平原號不在官方班表裡：地圖與列車視角（ride/entry.js 的 handTrip）把這一趟的停站表放在 sessionStorage，這裡換成 takeover 看得懂的一班車。
import { byId } from '../data/vehicles.js';
import { legsOf } from './mine.js';

const TICKET = 'railisland.drive.special';

/** 網址寫著 special=哪一款車時的那一趟；票拿不到、不是同一款車或路線對不上就回 null，讓選單接手 */
export async function special(id) {
  let trip = null;
  try { trip = JSON.parse(sessionStorage.getItem(TICKET)); } catch {}
  const vehicle = byId(id), legs = vehicle && trip?.vehicleId === id && await legsOf(trip);
  if (!legs) return null;
  const { dirId, legIndex } = legs[0];
  // loose：雪橇不趕時刻，地圖上又飛得慢，照它真的跑得多快重排
  return { id, no: '', type: vehicle.name, special: true, loose: !!vehicle.free, vehicleId: id, legs, from: legs[0].from, to: legs.at(-1).to, dirId, fromStop: legIndex, toStop: legIndex + 1 };
}
