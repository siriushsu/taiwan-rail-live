// 自製列車「自己開」：機務段（index.html 的 ownTrainDrive）把那列車與這一趟放在 sessionStorage，這裡換成開列車的設定，開完把里程記回那列車。
// 一份 mine：{ id, name, modelId, design, sys, stops 停站表, to 開到第幾站, now 正在路上時的位置, map 從地圖的跟車面板來的, garage 從車庫進的機務段 }；沒排班的車沒有停站表，改帶 free: { line, from, to }。
import { byNames, network, today } from './services.js';
import { takeover } from './takeover.js';
import { register } from '../i18n/index.js';
import { inApp } from './app.js';

const TICKET = 'railisland.drive.mine', LOG = 'railisland.drive.mine.log';
const HOME = ['回機務段', 'Back to depot', '機務段に戻る', '기관구로'];
const HOME_SURE = ['回機務段？', 'Go back to the depot?', '機務段に戻りますか？', '기관구로 돌아갈까요?'];
const MAP = { say: ['回地圖', 'Back to map', '地図に戻る', '지도로 돌아가기'], sure: ['回地圖？', 'Go back to the map?', '地図に戻りますか？', '지도로 돌아갈까요?'] };
const SPELL = 600;                                       // 往下開：一次大約開幾秒，停靠站收尾

/** 停站表對到車窗的路線；有一段對不上就回 null，不能照班表開 */
export const legsOf = async ({ sys, stops }) => byNames(await network(), sys.split('_')[0], stops);
/** 從第 from 段開始，開 SPELL 秒左右會停在哪一段的終點 */
export function reachOf(legs, from = 0) {
  const start = legs[from].dep, halts = legs.map((l, i) => i).filter(i => i >= from && (legs[i].stops || i === legs.length - 1));
  return halts.reduce((best, i) => (Math.abs(legs[i].arr - start - SPELL) < Math.abs(legs[best].arr - start - SPELL) ? i : best), halts[0]);
}

const PLAIN = { weather: 'auto', assist: 'easy', simple: true, events: false, midway: 0, at: null, spot: null, jump: null };
const span = (service, first, last) => {
  let edge = first;                                      // 分享的連結只認得一條線
  while (edge < last && service.legs[edge + 1].dirId === service.legs[edge].dirId) edge++;
  const { dirId, legIndex, dep } = service.legs[first];
  return { dirId, fromStop: legIndex, toStop: service.legs[edge].legIndex + 1, span: last - first + 1, startSec: dep };
};

/** 從機務段開出來的，離開的鈕寫「回機務段」 */
export const signHome = (mine) => { if (!mine.map) register({ 'intro.back': HOME, 'main.back': HOME, 'main.sure.back': HOME_SURE, 'result.back': HOME }); };
/** 在網頁上從地圖開出來的，離開的鈕寫「回地圖」，回到出發時那一頁。App 自己收，不走這裡 */
export const signMap = () => register({ 'intro.back': MAP.say, 'main.back': MAP.say, 'main.sure.back': MAP.sure, 'result.back': MAP.say });
export function mapHome() {
  signMap();
  let url; try { url = new URL(sessionStorage.getItem('railisland.drive.map')); } catch { /* 沒記到就開地圖首頁 */ }
  return { toMap: true, back: url?.origin === location.origin ? url.href : new URL('../', location.href.split('?')[0]).href };
}

/** 從選單挑的：車外那一頁照票上的塗裝畫，出發時寫好 */
export const carry = (mine) => { try { sessionStorage.setItem(TICKET, JSON.stringify(mine)); } catch { /* 存不了就畫原廠的樣子 */ } };
const ticket = () => { try { return JSON.parse(sessionStorage.getItem(TICKET)); } catch { return null; } };
/** 自己的列車網址都一樣，看票才知道是不是同一趟 */
export const sameTrip = (mine) => JSON.stringify(ticket()) === JSON.stringify(mine);

/** 網址有 mine 時的這一趟。票拿不到或路線對不上就回 null，讓選單接手 */
export async function mineConfig() {
  const mine = ticket();
  if (!mine?.id || !mine.modelId) return null;
  signHome(mine);
  const base = { ...PLAIN, mine, vehicleId: mine.modelId, date: today(), ...(!mine.map ? { back: new URL(`../?garage=depot&own=${encodeURIComponent(mine.id)}${mine.garage ? '&via=garage' : ''}`, location.href.split('?')[0]).href } : inApp ? { back: null } : mapHome()) };
  if (mine.free) {
    const { line, from, to } = mine.free, d = new Date(Date.now() + 288e5);   // 臺灣時間現在幾點，就幾點開
    return { ...base, mode: 'free', dirId: line, fromStop: from, toStop: to, startSec: d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 };
  }
  const legs = await legsOf(mine);
  if (!legs) return null;
  const service = { id: mine.id, no: '', type: mine.name, vehicleId: mine.modelId, legs, from: legs[0].from, to: legs.at(-1).to, dirId: legs[0].dirId, fromStop: legs[0].legIndex, toStop: legs[0].legIndex + 1 };
  if (mine.now) {
    const { sec, lat, lon, kmh, halt } = mine.now, k = Math.max(0, legs.findIndex(l => sec < l.arr)), leg = legs[k];
    const q = new URLSearchParams({ line: leg.dirId, stop: leg.legIndex, sec: Math.round(sec), from: 'map', kmh: Math.round(kmh), f: Math.max(0, Math.min(1, (sec - leg.dep) / (leg.arr - leg.dep))).toFixed(4) });
    if (lat && lon) q.set('at', `${lon.toFixed(6)},${lat.toFixed(6)}`);
    if (halt) q.set('halt', 1);
    const config = await takeover(q, { service }).catch(console.warn);
    if (config) return { ...base, ...config };
  }
  return { ...base, mode: 'service', service, ...span(service, 0, Math.min(legs.length, mine.to || reachOf(legs) + 1) - 1) };
}

/** 照班表開的往下開到再過幾站；done 是停好的最後一段（core/onward.js 的 reached）。沒有下一段回 null */
export function onward(config, run, done) {
  const { service } = config, last = run.legs[done];
  if (!last) return null;
  const next = service.legs.findIndex(l => l.dirId === last.dirId && l.legIndex === last.legIndex) + 1;
  if (!service.legs[next]) return null;
  return { ...config, ...PLAIN, assist: config.assist, simple: config.simple, challenge: false, intro: null, ...span(service, next, reachOf(service.legs, next)) };
}

/** 這一趟的里程表：每次叫都把多出來的公里與停站記進收件匣，主站下次打開時收進那列車 */
export function meter(mine, [m, stops, counted] = [0, 0, 0]) {
  return Object.assign(result => {
    const halts = result.stops.filter(s => s.stops && s.complete).length;
    if (result.distance < 100 || (result.distance === m && halts === stops)) return;
    try {
      const log = JSON.parse(localStorage.getItem(LOG) || '{}'), old = log[mine.id] ?? { n: 0, km: 0, stops: 0 };
      log[mine.id] = { n: old.n + 1 - counted, km: old.km + (result.distance - m) / 1000, stops: old.stops + halts - stops };
      localStorage.setItem(LOG, JSON.stringify(log));
      m = result.distance; stops = halts; counted = 1;
    } catch {}
  }, { save: () => [m, stops, counted] });
}
