// 沿線即時天氣：跟列車視角看同一份氣象署觀測、用同一套換算（ride/entry.js 的 weather() 與 cloudAt()，改一邊要改兩邊）。
const STALE = 1800e3;                                      // 觀測超過半小時就不算
const PATIENCE = 6000;

/** 抓一次現在的觀測，回傳 (lon, lat) => { rain, fog, cloud }。抓不到或太舊回 null */
export async function observe() {
  const [res] = await Promise.all([fetch('/api/weather', { signal: AbortSignal.timeout(PATIENCE) }), import('../../my-train-plan.js')]);
  if (!res.ok) return null;
  const body = await res.json(), { weatherFrame, weatherAt } = globalThis.MyTrainPlan, frame = weatherFrame(body);
  return frame && Date.now() - frame.at <= STALE ? (lon, lat) => mix(weatherAt(frame, lon, lat, true), cloudAt(body.obs, lon, lat)) : null;
}

function mix(a, sky) {
  const rain = a.rain ? a.amount : sky?.wet ? 0.25 : 0;    // 測站說有雨、雷達還沒掃到：毛毛雨
  return { rain, fog: Math.min(1, Math.max(0, a.fog || 0)), cloud: Math.max(sky?.cloud ?? 0, rain ? 0.9 : 0) };
}

// 40 公里內最近的測站怎麼說
function cloudAt({ fields = [], rows } = {}, lon, lat) {
  if (!Array.isArray(rows)) return null;
  const [x, y, w] = ['lon', 'lat', 'weather'].map((k) => fields.indexOf(k)), kx = 111.32 * Math.cos(lat * Math.PI / 180);
  let text = null, near = 1600;
  for (const r of rows) {
    const d = ((r[x] - lon) * kx) ** 2 + ((r[y] - lat) * 110.57) ** 2;
    if (typeof r[w] === 'string' && d < near) { near = d; text = r[w]; }
  }
  if (text === null) return null;
  return { cloud: text.startsWith('晴') ? 0 : text.startsWith('多雲') ? 0.55 : text.startsWith('陰') ? 0.95 : 0.6, wet: text.includes('雨') };
}

/** 車窗的路線折線 [x, y, 高, 里程]（TWD97 二度分帶）上，里程 s 那一點的經緯度。只給天氣用，誤差幾百公尺 */
export function placeAt(path, s) {
  const p = path?.find((q) => q[3] >= s) ?? path?.at(-1);
  if (!p) return null;
  const lat = 23.5 + (p[1] - 2600000) / 110760;
  return [121 + (p[0] - 250000) / (111320 * Math.cos(lat * Math.PI / 180)), lat];
}
