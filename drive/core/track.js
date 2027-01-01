// 一條路線一個方向的線路資料。m 是全線里程（公尺，起站 0，沿行車方向遞增），s 是車窗頁的站間里程。
// 資料檔由 scripts/build_drive_track.mjs 產生，來源與標法寫在 data/track/index.json。坡度全部是推算值。
const DATA = new URL('../data/track/', import.meta.url);
const STOCK = { temu1000: 'tilting', temu2000: 'puyuma' };   // 傾斜式列車過彎另有速限
const SIGNAL = ['home', 'start', 'block'];
const files = new Map();

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// 由小到大的里程裡，最後一個不超過 m 的位置；都超過回 -1
function index(starts, m) {
  let a = 0, b = starts.length;
  while (a < b) { const c = (a + b) >> 1; if (starts[c] <= m) a = c + 1; else b = c; }
  return a - 1;
}
const inside = (spans) => {
  const starts = spans.map((x) => x[0]);
  return (m) => { const i = index(starts, m); return i >= 0 && m < spans[i][1]; };
};

/** 整條都在地下、沒有天氣的路線 */
export const underground = (dirId) => /^mrt-(BL|G|O_XINZHUANG|O_LUZHOU)-/.test(dirId);

// 台鐵：站點是地圖上整列車中心停的位置，車頭停在前面半列；車頭或車尾會出月台才往回夾，短月台優先讓客車靠台。
// 跟車窗頁的 stop90.js 是同一條規則，build_drive_track.mjs --check 會兩邊對一次
export function haltAt({ m, platform: [a, b] = [m, m] }, spare, length) {
  const back = m - a, front = b - m, gap = Math.min(spare, (back + front - length) / 2);
  // 推拉式自強號的兩端是無客門的機車，可由兩端分攤超出月台的長度。
  if (gap < 0) return gap >= -16 && length >= 274 && length <= 278 ? front - gap : front;
  return Math.min(front - gap, Math.max(length - back + gap, length / 2));
}

export function forestHead(vehicle) {
  if (!vehicle || !/^((dl(25|38|39|45))|shay31|tsc346)$/.test(vehicle.id) || vehicle.freight) return;
  // 車外模型的機車長與客車第一扇門距。短編組用第二座起，機車前端仍在站心前方。
  const engine = { shay31: 9, tsc346: 7 }[vehicle.id] ?? 10.4;
  return engine + 1.075 + (vehicle.cars === 6 ? 22.6 : 11.3);
}

// 借車只移車頭目標，站心、鋪面、月台門和本線班車的位置不動。車身長取遊戲實際外觀。
// 三鶯原車兩節置中。較長的借車靠近前緣，月台後方的車門保持關閉。
// 大坪林站體鋪面足夠六節車置中，只有中央的月台門可用。新北產業園區發車端
// 正好是坡度轉折，避開以一節車中段跨在坡頂、門檻過高的位置。
function guestStops(data, vehicle) {
  if (!vehicle) return;
  const long = /^c(?:301|321|341|371|381|r381a)$/.test(vehicle.id);
  const medium = ['taichung', 'sanying'].includes(vehicle.id);
  if (/^sanying-LB-[ab]$/.test(data.id)) {
    // 以三鶯原有六個月台門為準，車體與門位不同，靠前的距離也不同。
    const head = long ? 25.25 : { y100: 25.25, taichung: 22.5, kaohsiung: 24.5 }[vehicle.id];
    if (head) return data.stations.map(() => head);
    return;
  }
  if (/^mrt-Y-[ab]$/.test(data.id) && (long || medium || vehicle.id === 'kaohsiung')) {
    return data.stations.map(s => {
      const slope = s.code === 'Y20' && data.id.endsWith('-b');
      if (medium) return 22;
      if (!long) return slope ? 28 : 33;
      if (s.code === 'Y07') return 70.5;
      if (slope) return 42;
      return s.code === 'Y12' ? 36 : 34.5;  // 中和鋪面較長
    });
  }
}

// 糖鐵：勝利號只有一節，車頭停在站點前面半節車；機車拉客車的停在半列車，虎尾線的甘蔗車有 40 節。跟車窗頁的 stopping/afr-berth.js 同一組數字
const sugarHead = (data, vehicle) => vehicle && /^tsc-/.test(data.id) && (/^tsc-huwei/.test(data.id) ? 91 : vehicle.id === 'tscvictory' ? 4.4 : 14.5);

export function createTrack(data, stock = 'regular', length = null, vehicle) {
  const guest = guestStops(data, vehicle);
  const stepHead = data.id.startsWith('afr-main-1-') && forestHead(vehicle);
  const steps = k => /^(獨立山|多林|十字路)$/.test(data.stations[k].name), sugar = sugarHead(data, vehicle);
  const { grade: profile, bends } = data, cells = bends.k.length;
  const stations = data.stations, limits = (data.limits[stock] ?? data.limits.regular).map(([m, kmh, src, radius]) => ({ m, kmh, src, radius }));
  const limitAt = limits.map((x) => x.m), profileAt = profile.map((x) => x[0]);
  const here = (m) => Math.max(0, index(limitAt, m));

  const height = (m) => {
    const i = clamp(index(profileAt, m), 0, profile.length - 2), [a, from] = profile[i], [b, to] = profile[i + 1];
    return from + (to - from) * clamp((m - a) / (b - a), 0, 1);
  };
  // 曲率先累加起來，問多長的一段都一樣快
  const size = [0], lean = [0];
  bends.k.forEach((k, i) => { size.push(size[i] + Math.abs(k)); lean.push(lean[i] + k); });
  const upTo = (sums, m) => { const x = clamp(m / bends.every + 0.5, 0, cells), i = Math.min(Math.floor(x), cells - 1); return sums[i] + (sums[i + 1] - sums[i]) * (x - i); };

  // 車窗頁的電桿從這趟的起點每 50 公尺數一根，號誌機立在兩根中間，所以從哪裡發車會差幾十公尺。
  // origin 是這趟的 0 公尺落在本線的里程；換線後的那條線是「開進來的里程減已走的距離」，可以是負的
  const signalsFrom = (origin) => (data.posts ?? []).flatMap((ways, i) => {
    const m0 = stations[i].m, row = ways[(Math.round((m0 - origin) / 2) % 25 + 25) % 25];
    return Array.from({ length: row.length / 2 }, (_, k) => ({ m: m0 + row[2 * k], kind: SIGNAL[row[2 * k + 1]] }));
  });

  return {
    id: data.id, system: data.system, line: data.line, length: data.length, reverse: !!data.reverse, stations, limits,
    ...(guest && { guestStops: guest }),
    legs: data.legs.map((leg, i) => ({ ...leg, from: stations[i].name, to: stations[i + 1].name,
      ...(stepHead && steps(i) && { stopA: stepHead }),
      ...(stepHead && steps(i + 1) && { stopB: leg.length + stepHead }),
      ...(guest && { stopA: guest[i], stopB: leg.length + guest[i + 1] }),
      ...(sugar && { stopA: sugar, stopB: leg.length + sugar }),
      ...(data.spare && length && { stopA: haltAt(stations[i], data.spare, length), stopB: leg.length + haltAt(stations[i + 1], data.spare, length) }) })),
    signals: signalsFrom(0), signalsFrom, crossings: data.crossings, switchbacks: data.switchbacks ?? [],
    ...(data.expressTurnouts && { expressTurnouts: data.expressTurnouts.map(([m, way]) => ({ m, way })) }),
    ...(data.beitouTurnouts && { beitouTurnouts: data.beitouTurnouts.map(([m, way]) => ({ m, way })) }),
    turnouts: data.turnouts.map(([m, way]) => ({ m, way })), tunnels: data.tunnels, bridges: data.bridges, spots: data.spots ?? [],

    at: (legIndex, s) => stations[legIndex].m + s,
    tunnel: inside(data.tunnels),
    bridge: inside(data.bridges),
    /** 這一點的速限（km/h）。整列離開才解除，由保安那邊往車尾多看一個車長 */
    limit: (m) => limits[here(m)].kmh,
    /** 前方第一個比現在低的速限 */
    nextLimit(m) {
      const i = here(m), next = limits.find((x, k) => k > i && x.kmh < limits[i].kmh);
      return next ? { kmh: next.kmh, m: next.m, dist: next.m - m } : null;
    },
    /** 兩點之間的平均坡度（‰），上坡為正 */
    grade(m0, m1) { const d = Math.max(1, m1 - m0); return (height(m0 + d) - height(m0)) / d * 1000; },
    /** 兩點之間的平均曲率（1/公尺），右彎為正；大小用絕對值平均，S 彎才不會互相抵消 */
    curvature(m0, m1) {
      const d = Math.max(1, m1 - m0), of = (sums) => (upTo(sums, m0 + d) - upTo(sums, m0)) * bends.every / d / 1e5;
      return Math.sign(of(lean)) * of(size);
    },
  };
}

// 臺南段開哪一份：現在的地下線，或 2026-10-17 切換前的地面線（車窗頁帶 tainan=ground）。一次只開一趟，載入前由 main.js 設定
export const tainan = { ground: false };
// 兩份不一樣的站間：大橋－臺南－保安
const TAINAN = { 'tra-west-south-a': [29, 30], 'tra-west-south-b': [14, 15] };
export const inTainan = (dirId, legIndex) => !!TAINAN[dirId]?.includes(legIndex);

let names;
const spotNames = () => names ??= fetch(new URL('../spot_names.json', DATA)).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

// 打招呼的地方照目前語言補上名稱
async function named(data) {
  const [{ t, pickText }, views] = await Promise.all([import('../i18n/index.js'), spotNames()]);
  const name = (x) => {
    if (x.kind === 'view') return pickText(views[x.id]);
    const n = data.crossings.find((c) => c.m === x.m)?.name;
    return n ? t('greet.crossingNamed', { n: n.replace(/平交道$/, '') }) : t('greet.crossing');
  };
  return { ...data, spots: data.spots.map((x) => ({ ...x, name: name(x) })) };
}

export function loadTrackData(dirId, ground) {
  const key = ground && TAINAN[dirId] ? `../track_ground/${dirId}` : dirId;
  if (!files.has(key)) {
    const file = fetch(new URL(`${key}.json`, DATA)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`線路資料 ${dirId}：${r.status}`))));
    file.catch(() => files.delete(key));
    files.set(key, file);
  }
  return files.get(key);
}

const localized = new WeakMap();
export async function loadTrack(dirId, { vehicle } = {}) {
  const data = await loadTrackData(dirId, tainan.ground);
  if (data.spots && !localized.has(data)) localized.set(data, named(data).catch(e => { localized.delete(data); throw e; }));
  return createTrack(data.spots ? await localized.get(data) : data, STOCK[vehicle?.id], vehicle?.lengthM, vehicle);
}
