// 機務段裡的自製列車，給選單挑：排了班的、只停著的都算，照停的股道排。存檔的格式與帳號分區在 my-train-plan.js、my-train-yard.js。
import { vehicleOf } from './consist.js';
import { account } from './account.js';
import { boot, inApp } from './app.js';
import { t } from '../i18n/index.js';

const FLEET = 'trainmap-my-fleet-v1', YARD = 'trainmap-my-yard-v1', UID = 'trainmap-account-uid';   // 跟主站同一份，誰登入就讀誰的
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const whose = () => { try { return account.user?.uid || localStorage.getItem(UID) || null; } catch { return null; } };

/** 帶去開的那張票（core/mine.js） */
function ticketOf({ id, train, item }) {
  const { name = '', modelId, look } = train ?? item.park, mark = look?.mark ?? null;
  return { v: 1, id, name, modelId, design: item?.design ?? null, mark, badge: mark ? t(`mark.${mark}`) : '' };
}
/** 換成選單認得的車輛資料。id 是存檔的 id */
function carOf(mine) {
  const v = vehicleOf(mine);
  return v && { ...v, id: mine.id, mine, name: mine.name ? Array(4).fill(mine.name) : v.name, consist: null, trait: null, urls: [] };
}

/** 沒有自製列車的人不載那兩支程式 */
export async function ownTrains() {
  if (inApp) return (boot.trains ?? []).map(carOf).filter(Boolean);   // App 的機務段是 App 自己的，開頁時每一列給一張票
  const uid = whose(), tail = uid ? `:uid:${uid}` : '', fleet = read(FLEET + tail)?.trains, saved = read(YARD + tail);
  if (!fleet?.length && !saved?.items?.length) return [];
  await import('../../my-train-plan.js');
  await import('../../my-train-yard.js');
  const { MODELS } = globalThis.MyTrainPlan, known = (Array.isArray(fleet) ? fleet : []).filter((x) => typeof x?.id === 'string' && MODELS[x.modelId]);
  const { rows, standby } = globalThis.MyTrainYard.layout(known, saved ? globalThis.MyTrainYard.load(uid) : { items: [] });
  return [...rows, ...standby].filter(Boolean).map(ticketOf).map(carOf).filter(Boolean);
}
