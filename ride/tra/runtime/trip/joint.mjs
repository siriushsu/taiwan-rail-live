import {yardFill} from './yard-fill.mjs';
import {chechengApproach,chechengPlatform} from './checheng.mjs';
import {northYard,alignNorth,northOriginal} from './north-yard.mjs';
import {centralYard,alignCentral} from './central-yard.mjs';
import {southYard,alignSouth} from './south-yard.mjs';
import {westRails,levelWestYards} from './west-rails.mjs';
import {eastRails} from './east-rails.mjs';
import {surfaceRails} from './surface-rails.mjs';
// 換線車站與線路端點：前後兩個場景照同一條路徑走，換景時本車、月台與旁邊的股道都在原位。
// 資料 rideRoutes.joints 由 scripts/build_ride_joints.mjs 產生。純函式，車窗與離線驗收共用。
import {decks} from './decks.mjs';
import {crossings} from './crossings.mjs';
import {always, assignedSide, joined, passingTrack, selectTracks, terminalTrack} from './station-tracks.mjs';
import {passing} from './passing-tracks.mjs';
import {mainLine, mainRoutes} from './main-line.mjs';
const SOFT = 40, made = new WeakMap(), ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, u) => a + (b - a) * u;
export const name = l => l ? l.line + '/' + l.leg : '';

// 解開一處的資料。at(x) 回傳離站 x 公尺的 [東, 北, 高]，行進方向為正。
export function joint(table, key) {
  const own = table?.[key]; if (!own) return null;
  if (own.as) return joint(table, own.as);
  if (made.has(own)) return made.get(own);
  const {o, path} = own, P = []; for (let i = 0; i < path.length; i += 4) P.push([o[0] + path[i + 1] / 100, o[1] + path[i + 2] / 100, path[i + 3] / 100, path[i] / 10]);
  // 三次曲線通過每一點，斜率取前後兩段的加權平均，轉彎時車頭方向才會連續
  const n = P.length, D = P.map((p, i) => [0, 1, 2].map(k => { const a = P[i - 1], b = P[i + 1], l = a && (p[k] - a[k]) / (p[3] - a[3]), r = b && (b[k] - p[k]) / (b[3] - p[3]); return !a ? r : !b ? l : (l * (b[3] - p[3]) + r * (p[3] - a[3])) / (b[3] - a[3]); }));
  let last = 0;
  const J = {key, from: own.from, to: own.to, kind: own.kind, seat: own.seat, site: own.site, points: P, at(x) {
    if (x <= P[0][3] || x >= P[n - 1][3]) { const i = x <= P[0][3] ? 0 : n - 1; return [0, 1, 2].map(k => P[i][k] + D[i][k] * (x - P[i][3])); }
    if (!(P[last][3] <= x && x < P[last + 1][3])) { let a = 0, b = n - 1; while (a + 1 < b) { const m = a + b >> 1; if (P[m][3] <= x) a = m; else b = m; } last = a; }
    const p = P[last], q = P[last + 1], h = q[3] - p[3], u = (x - p[3]) / h, A = D[last], B = D[last + 1];
    return [0, 1, 2].map(k => { const d = q[k] - p[k], a = A[k] * h, b = B[k] * h; return p[k] + u * (a + u * (3 * d - 2 * a - b + u * (a + b - 2 * d))); });
  }};
  made.set(own, J); return J;
}
// 整趟行程第 i 個站間頭尾接的是哪一處。id 是這個場景的名字，補畫股道照它查。
export function around(table, legs, i) {
  const a = legs[i - 1], l = legs[i], b = legs[i + 1], head = a?.line === l.line ? null : joint(table, name(a) + '>' + name(l)), tail = b?.line === l.line ? null : joint(table, name(l) + '>' + name(b));
  const sides = [l.a, l.b].map((x, k) => x?.stop && l.serviceNo !== 'drive' ? assignedSide(l.line, l.leg + k, l.serviceNo, l.index || k ? x.arrSec : null, x.depSec, !!globalThis.tainanGround) : undefined);
  // 龜山北上 4171、4191、4235 待避時，通過車走中間 2A。其餘時段保留原調度。
  if (l.line === 'tra-yilan-a') for (const [k, stop] of [l.a, l.b].entries()) {
    if (l.leg + k !== 13 || stop?.stop !== false) continue;
    // 遊戲依車型重算通過秒數，以慢車實際待避區間比對。
    const window = ({217:[44280,44640],273:[56130,56460],439:[73530,74220]})[l.serviceNo];
    if (window && stop.arrSec > window[0] && stop.arrSec < window[1]) sides[k] = -1;
  }
  // 開列車的行程每一站都有 track（drive/core/journey.js），別班車走哪一股也要知道，沒有超車的站是 null
  const tracks = [l.a, l.b].map((x, k) => {
    const spot = l.line + '/' + (l.leg + k); if (x?.track === undefined || (k ? tail : head) || !passing[spot]) return null;
    const own = passingTrack(spot, x.track, x.stop); if (own?.side) sides[k] = own.side;
    return {...passing[spot], own};
  });
  return {head, tail, sides, tracks, main: mainRoutes(legs, i), terminal: terminalTrack(l.line, l.leg, l.serviceNo, l.a?.depSec), id: head || tail ? [head?.key.split('>')[0], name(l), tail?.key.split('>')[1]].map(v => v || '').join('>') : name(l)};
}
// 站間場景改走共用路徑：線形，以及站外那一側的地面、橋、隧道。要在主程式讀線路資料（n.physical）之前呼叫。
// 離開共用範圍的 40 公尺內交回自己的中心線（兩者本來就重合，只差幾公分）。
export function lay(n, ends) {
  join(n, ends);
  mainLine(n, joint, ends.main);
  selectTracks(n, ends);
  chechengApproach(n);
  n.surfaceRails = yardFill(n,northYard(n,surfaceRails(n).concat(eastRails(n),westRails(n),centralYard(n),southYard(n))));
  if (n.id==='tra-west-north-b' && (n.i===20 || n.i===21))
    n.originalYards = lines=>northOriginal(n,lines);
  const align = n.alignSurface;
  n.alignSurface = lines => {
    const previous = align ? align.call(n,lines) : lines;
    return alignSouth(n,alignCentral(n,levelWestYards(n,alignNorth(n,previous))));
  };
  const key = n.id + '/' + n.i;
  if (decks[n.a?.code] || decks[n.b?.code]) n.stationDecks = decks;
  if (!globalThis.tainanGround?.legs.has(key)) n.crossings = crossings[key];
}
function join(n, {head, tail}) {
  if (!head && !tail) return;
  const base = n.position, points = n.points, len = n.length, s = n.a.s;
  const put = p => {
    const r = p[3]; let q = p;
    for (const [J, x, d] of [[head, r, head && r - head.to], [tail, r - len, tail && tail.from - r + len]]) if (J && d < SOFT) { const v = J.at(x), w = ease(d / SOFT); q = [mix(v[0], q[0], w), mix(v[1], q[1], w), mix(v[2], q[2], w), ...p.slice(3)]; }
    return q;
  };
  n.position = r => put(base(r));
  n.points = (a, b) => {
    const inside = r => head && r < head.to || tail && r - len > tail.from, more = [];
    if (head) more.push(...head.points.map(p => p[3]).filter(x => x < head.to), ...head.kind.map(k => k[0]).filter(x => x < 0));
    if (tail) more.push(...tail.points.map(p => len + p[3]).filter(x => x > len + tail.from), ...tail.kind.map(k => len + k[0]).filter(x => x > len));
    return [...points(a, b).filter(p => p[3] <= a || p[3] >= b || !inside(p[3])), ...more.filter(r => r > a && r < b).map(base)].map(put).sort((p, q) => p[3] - q[3]);
  };
  let physical; Object.defineProperty(n, 'physical', {configurable: true, enumerable: true, get: () => physical, set(t) {
    const types = t.types.slice(), runs = [], lo = head ? s : -Infinity, hi = tail ? s + len : Infinity, add = (J, at, a, b) => { for (const [u, v, type] of J.kind) if (u < b && v > a) runs.push([at + Math.max(u, a), at + Math.min(v, b), types.push(type) - 1, 0]); };
    if (head) add(head, s, -Infinity, 0);
    for (const r of t.runs) if (r[0] < hi && r[1] > lo) runs.push([Math.max(r[0], lo), Math.min(r[1], hi), ...r.slice(2)]);
    if (tail) add(tail, s + len, 0, Infinity);
    physical = Object.assign(t, {types, runs});
  }});
}
// 現場改線後月台換了位置的站：[在行進方向的右（1）左（-1）哪一側, 軌道中心到月台邊, 月台寬]。
// 內壢 2026-04-26 起兩個方向都停原第三月台的兩側（realigned-tracks.js），島式月台都在右手邊
// 新馬只有一座夾在兩股中間的島式月台（國土測繪正射影像），站模投影貼到了外側
const MOVED = {'tra-west-north-a/內壢': [1, 1.77, 5.2], 'tra-west-north-b/內壢': [1, 1.77, 5.2], 'tra-yilan-a/新馬': [1, 1.78, 3.6], 'tra-yilan-b/新馬': [1, 1.78, 3.6],
  // 頭城、吉安、志學、知本、瑞穗：正射影像上兩股之間才是月台，站模投影貼到了沒有月台的另一側；南平是島式月台只算到靠近的一截
  // 東竹往北：列車走靠月台的那一股，月台在右手邊，站模投影貼到了左側
  'tra-yilan-a/頭城': [1, 1.78, 4.8], 'tra-taitung-a/吉安': [1, 1.65, 4.6], 'tra-taitung-a/志學': [1, 1.78, 5.8], 'tra-south-link-a/知本': [1, 1.78, 5.8], 'tra-taitung-b/瑞穗': [1, 1.78, 5.2], 'tra-taitung-a/南平': [1, 1.78, 5.8],
  'tra-coast-b/白沙屯': [1, 1.78, 5.2], 'tra-coast-b/通霄': [1, 1.78, 5], 'tra-taitung-b/東竹': [1, 1.78, 4.5],
  // 大甲往南停第一月台（岸式），追分往南停 2A、成追線到追分停 1B，集集線從二水 2B 發車，月台都在右手邊
  'tra-coast-a/大甲': [1, 1.78, 5], 'tra-coast-a/追分': [1, 1.78, 6.5], 'tra-chengzhui-b/追分': [1, 1.78, 7], 'tra-jiji-a/二水': [1, 1.78, 6],
  // 成功往臺中停 1B、成追線雙向停 2B（station-tracks.mjs）
  'tra-mountain-b/成功': [1, 1.78, 4], 'tra-chengzhui-b/成功': [-1, 1.78, 5], 'tra-chengzhui-a/成功': [1, 1.78, 5]};
const EDGE = 1.78;   // 月台邊最多離軌道中心這麼遠：站模投影有幾公分到十幾公分的誤差，太遠的車門口會空半公尺
const NEAR = {'嶺腳': 1.76};   // 彎道上車門口離月台會多幾公分，月台邊跟著靠近，縫才跟鄰站一樣
// 停靠的月台，前後兩個場景用同一份；往站間裡面最多伸到一半不到。回傳起站的那一份。
// move＝起訖兩站的月台中心要沿線挪多少公尺（地圖停車的地方離車窗的站點很遠時）。
// stops＝停點表：月台多長照它（scripts/build_ride_platforms.mjs），站模貼錯邊的站也照它換側，跟停車點才是同一份。
export function platformRows(id, i, head) {
  const came = head?.key.split('>')[0];
  return [came ? [came.split('/')[0], +came.split('/')[1] + 1] : [id, i], [id, i + 1]];
}
export function dress(n, {head, tail, sides, terminal}, move, stops = globalThis.stop90) {
  // 換線車站前後兩個場景是同一座月台，停點表照來的那條線查
  const rows = platformRows(n.id, n.i, head);
  // 挪過去會被岔心的股道擠掉的，挪到放得下的地方為止
  move = move?.map((d, k) => { const r = d && stops?.room?.(...rows[k]); return r ? Math.max(r[0], Math.min(r[1], d)) : d; });
  // 停車的地方往前移，場景的軌道也跟著畫遠一點（主程式畫到站間末端外約 1 公里）
  if (move) { n.style.from.s = move[0]; n.style.to.s = n.length + move[1]; n.style.trackEnd = Math.floor((n.length + Math.max(0, move[1]) + 1024) / 128) * 128; }
  for (const [at, stop] of [[n.style.from, n.a], [n.style.to, n.b]]) { const m = MOVED[n.id + '/' + stop.name]; if (m) { const [side, d, w] = m; Object.assign(at, {side, d, w, source: `現況（${side > 0 ? '右' : '左'}）`}); if (at.spec) at.spec = {...at.spec, side, d, w}; } }
  const seat = (J, inner) => {
    const [side, d, w, ...reach] = J.seat, h = 1.05; reach[inner] = Math.min(reach[inner], n.length * .45); const [front, back] = reach;
    return {side, d, w, h, front, back, cap: Math.max(front, back), source: `站模投影（${side > 0 ? '右' : '左'}）`, spec: {...J.site, side, d, w, h, front, back}};
  };
  if (tail) Object.assign(n.style.to, seat(tail, 1));
  if (head) Object.assign(n.style.from, seat(head, 0));
  for (const [k, at] of [n.style.from, n.style.to].entries()) {
    const p = stops?.platform?.(...rows[k]); if (!p) continue;
    const back = Math.min(-p[0], k ? n.length * .45 : Infinity), front = Math.min(p[1], k ? Infinity : n.length * .45), side = (k ? tail : head) ? at.side : stops.side?.(n.id, n.i + k) || at.side;
    const d = Math.min(at.d, NEAR[(k ? n.b : n.a).name] || EDGE); Object.assign(at, {side, d, back, front, cap: Math.max(back, front)}, at.spec && {spec: {...at.spec, side, d, back, front}});
  }
  for (const [k, at] of [n.style.from, n.style.to].entries()) {
    const J = k ? tail : head && !terminal && head, spot = n.id + '/' + (n.i + k), v = J && joined[J.key];
    const dock = n.docks?.[n.i + k], side = J ? v?.[0] : sides?.[k] ?? dock?.[0] ?? (spot === 'tra-south-link-a/2' ? 1 : always[spot]);
    if (!side) continue;
    const more = v ? {side, w: 5, back: v[3][0], front: v[3][1], cap: Math.max(...v[3])} : dock ? {side, d: dock[1], w: dock[2]} : {side};
    Object.assign(at, more, at.spec && {spec: {...at.spec, ...more}});
  }
  chechengPlatform(n);
  return head ? n.style.from : null;
}
