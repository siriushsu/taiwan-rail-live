// 旅客事故回報「人在鐵道附近」的判斷：網頁（incident-report.js）拿來列出可以選的車站，Worker（scripts/incident_report.mjs）拿來驗。
// 路線資料是 data/incident_places.json：{ id, sys, stations: [[站名, lat, lon, 英, 日, 縣市]], path: [[lat, lon]] }。
export const ACC_MAX_M = 2000;                        // 定位誤差大過這個就不收
const NEAR_LINE_M = 500, NEAR_STATION_M = 800;        // 離軌道或車站多近才算在附近
const ACC_SLACK_M = 1000;                             // 地下站的定位誤差大，最多放寬這麼多
const VOTE_KM = { trtc: 5, ntmetro: 5, tymc: 8, tmrt: 5, krtc: 5, klrt: 5, afr: 20, tra: 30, thsr: 50 }; // 回覆現況時車可能已經開走

export const metres = (la1, lo1, la2, lo2) => Math.hypot((la2 - la1) * 110540, (lo2 - lo1) * 111320 * Math.cos((la1 + la2) / 2 * Math.PI / 180));
function metresToPath(lat, lon, path) {
  const k = 111320 * Math.cos(lat * Math.PI / 180);
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1][1] - lon) * k, ay = (path[i - 1][0] - lat) * 110540, bx = (path[i][1] - lon) * k, by = (path[i][0] - lat) * 110540;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(ax + u * dx, ay + u * dy));
  }
  return best;
}
const slackOf = pos => Math.min(pos.acc, ACC_SLACK_M);

// 這條線上可以回報哪些站，近的在前：站在附近；或人在這條線旁邊時，最近的三站
export function stationsForReport(pos, line) {
  const near = line.stations.map(s => ({ s, d: metres(pos.lat, pos.lon, s[1], s[2]) })).sort((a, b) => a.d - b.d);
  const onLine = metresToPath(pos.lat, pos.lon, line.path) <= NEAR_LINE_M + slackOf(pos);
  return near.filter((x, i) => x.d <= NEAR_STATION_M + slackOf(pos) || (onLine && i < 3));
}
// 附近的線，近的在前；這班車此刻算在哪條線（台鐵的車不分線，取離人最近的那條）
export const nearLines = (pos, lines) => lines.map(line => ({ line, near: stationsForReport(pos, line) })).filter(x => x.near.length).sort((a, b) => a.near[0].d - b.near[0].d);
export const lineOf = (near, t) => near.find(x => x.line.cat === t.cat && (!t.line || x.line.id === t.line));
// 回覆現況：還在同一個系統的軌道附近、離那一站不太遠
export function nearForVote(pos, ev, lines) {
  const d = metres(pos.lat, pos.lon, ev.lat, ev.lon);
  if (d <= NEAR_STATION_M + slackOf(pos)) return true;
  if (d > VOTE_KM[ev.sys] * 1000) return false;
  return lines.some(l => l.sys === ev.sys && metresToPath(pos.lat, pos.lon, l.path) <= NEAR_LINE_M + slackOf(pos));
}

// ── 人在哪班車上、哪一站 ─────────────────────────────────────────────────────────────
// 車要多近才可能是你搭的那班：地圖上的位置是推算的，慢報一分鐘，高鐵就差好幾公里。
const TRAIN_M = { thsr: 6000, tra: 3000, afr: 2000 }, METRO_TRAIN_M = 1500;
const AT_STATION_M = 250, MOVING_MPS = 4, TURN_DEG = 75, TURN_MINE_DEG = 120; // 正在跟的車放寬：同一班車前後差五到十分鐘，光是彎道就有一成會差超過 75 度
export const bearing = (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI + 360) % 360;
const turn = (a, b) => Math.abs((a - b + 540) % 360 - 180);
// pos：{ lat, lon, acc, speed 公尺／秒, head 度 }，速度與方向不知道就給 null。
// near：nearLines 的結果。trains：地圖上此刻的車 [{ cat, line, no, to, lat, lon, head, mine }]。
// 回傳最可能的排第一：{ train, line, s } 是在那班車上（s＝離人最近的站），{ line, s } 是在那一站。
export function placeOptions(pos, near, trains) {
  const moving = pos.speed != null && pos.speed >= MOVING_MPS;
  const all = trains.flatMap(t => {
    const c = lineOf(near, t); if (!c) return [];
    const d = metres(pos.lat, pos.lon, t.lat, t.lon), back = moving && pos.head != null && t.head != null && turn(pos.head, t.head) > (t.mine ? TURN_MINE_DEG : TURN_DEG);
    return [{ train: t, line: c.line, s: c.near[0].s, d, back, fit: !back && d <= (TRAIN_M[c.line.sys] || METRO_TRAIN_M) }];
  });
  // 正在跟的那班車離得再遠也要列出來：出事或誤點時，地圖推算的位置正好會差好幾公里。只是排在附近的車後面。
  const cars = [...all.filter(x => x.fit).sort((a, b) => !!b.train.mine - !!a.train.mine || a.d - b.d).slice(0, 3), ...all.filter(x => x.train.mine && !x.fit)];
  const seen = new Set();
  const stops = near.flatMap(x => x.near.map(n => ({ line: x.line, s: n.s, d: n.d }))).sort((a, b) => a.d - b.d)
    .filter(x => { const k = x.line.sys + '|' + x.s[0]; return !seen.has(k) && seen.add(k); });
  const atStation = stops[0].d <= AT_STATION_M + Math.min(pos.acc, AT_STATION_M);
  // 有在移動，或正在跟的那班車就在附近、人又不在車站，才先選列車；其他情況先選車站，列車列在下面讓他點
  const c = cars[0], aboard = c && (moving ? !c.back : c.fit && c.train.mine && !atStation);
  return aboard ? [...cars, stops[0]] : [...stops.slice(0, 2), ...cars.filter((x, i) => i < 2 || x.train.mine)];
}

// ── 該找誰（data/incident_help.json）─────────────────────────────────────────────────
// w：{ sys, line, at: 'car' 或 'station', kind, stock 車型 }。卡片由上而下，條件全部符合的第一張就是；條件沒寫代表不限
export const helpFor = (help, w) => help.cards.find(c => c.sys === w.sys && (!c.at || c.at === w.at) && (!c.lines || c.lines.includes(w.line))
  && (!c.kinds || c.kinds.includes(w.kind)) && (!c.stock || c.stock.includes(w.stock))) || null;
// 塗滿的是哪一支：受傷、火警打 119；衝突、可疑物品打 110（這兩種多一個簡訊報警）
export const urgentCall = kind => ({ injury: '119', smoke: '119', conflict: '110', suspicious: '110' })[kind] || null;
