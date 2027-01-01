// 環島接力：繞台灣一圈，分成八段，開到哪站就從哪站接下去。每停好一站存一次，換車換手都行。
// 紀錄 { way, start: { sec, at, f }, gone 走完幾段, at 現在在哪一站, f 在這一段走了幾成, m 開了幾公尺, sec 開了幾秒, stamps, days, done, turn 第幾次開始 }，跟著開車的存檔走（free.js 的 createBook）。
import { SECTIONS, WIDE, TALL } from '../data/ring.js';

export const WAYS = ['ccw', 'cw'];
export const TOTAL = SECTIONS.reduce((sum, x) => sum + x.m, 0);
export const WIDE_BOX = [WIDE, TALL];
const N = SECTIONS.length;
/** 這個方向的八段。逆時針每段照 ring.js 的順序走 -a；順時針整個倒過來走 -b */
export const sections = (way) => (way === 'cw'
  ? SECTIONS.map(({ line, from, to, stops, m, path }) => ({ dirId: line + '-b', from: to, to: from, stops: [...stops].reverse(), m, path: path.flatMap((_, i) => (i % 2 ? [] : [path[path.length - 2 - i], path[path.length - 1 - i]])) })).reverse()
  : SECTIONS.map((x) => ({ ...x, dirId: x.line + '-a' })));
/** 蓋得到章的站：每段的起站與中間的大站 */
export const PLACES = SECTIONS.flatMap((x) => [x.from, ...x.stops]);
/** 能從哪幾站開始：每段的起站，還有臺北 */
export const starts = (way) => sections(way).flatMap((x, sec) => [{ sec, at: x.from }, ...(x.stops.includes('臺北') ? [{ sec, at: '臺北' }] : [])]);

/** f：起站在那一段的第幾成，選單照車站里程算 */
export const begin = (way, { sec, at }, f = 0) => ({ way, start: { sec, at, f }, gone: 0, at, f, m: 0, sec: 0, stamps: [at], done: false });
/** 現在這一棒：開哪條線、從哪站到哪站 */
export function stint({ way, start, gone, at }) {
  const x = sections(way)[(start.sec + gone) % N];
  return { ...x, begin: at, end: gone === N ? start.at : x.to, last: gone === N || gone === N - 1 && start.at === sections(way)[start.sec].from };
}
/** 走了幾成 */
export function share({ way, start, gone, f, done }) {
  if (done) return 1;
  const all = sections(way), m = Array.from({ length: gone }, (_, i) => all[(start.sec + i) % N].m).reduce((a, b) => a + b, 0) + f * all[(start.sec + gone) % N].m - start.f * all[start.sec].m;
  return Math.min(1, Math.max(0, m / TOTAL));
}
const sound = (x) => Number.isInteger(x?.start?.sec) && Number.isInteger(x.gone);
/** 兩台裝置的環島留哪一份。turn 大的是後來才重新開始或開完的，蓋過舊的；一樣就留還在路上的、走得遠的。a 沒有更差就留 a */
export function ahead(a, b) {
  if (!sound(a) || !sound(b)) return sound(b) ? b : a;
  return ((b.turn ?? 0) - (a.turn ?? 0) || !!a.done - !!b.done || share(b) - share(a)) > 0 ? b : a;
}
/** 停好了一站。f：這一站在這一段的第幾成；m、sec：上次存到現在開了多少。回傳新的紀錄，fresh 是新蓋到的章 */
export function reach(state, { at, f, m, sec }) {
  const now = stint(state), fresh = PLACES.includes(at) && !state.stamps.includes(at), next = { ...state, at, f, m: state.m + m, sec: state.sec + sec, stamps: fresh ? [...state.stamps, at] : state.stamps };
  if (at === now.end) {
    if (now.last) Object.assign(next, { done: true, turn: (state.turn ?? 0) + 1 });
    else Object.assign(next, { gone: state.gone + 1, f: 0 });
  }
  return { state: next, fresh, turned: at === now.end };
}
/** 地圖上走過的那一段折線：[x, y, x, y …] */
export function trail(state) {
  const all = sections(state.way), out = [], cut = (x, a, b) => {
    const n = x.path.length / 2 - 1, at = (f) => { const i = Math.min(n - 1, Math.floor(f * n)), k = f * n - i; return [0, 1].map((j) => x.path[2 * i + j] + (x.path[2 * i + 2 + j] - x.path[2 * i + j]) * k); };
    out.push(...at(a));
    for (let i = Math.floor(a * n) + 1; i < b * n; i++) out.push(x.path[2 * i], x.path[2 * i + 1]);
    out.push(...at(b));
  };
  const { start, gone, f, done } = state;
  for (let i = 0; i < Math.min(N, gone + 1); i++) cut(all[(start.sec + i) % N], i ? 0 : start.f, i < gone || done && !start.f ? 1 : f);
  if (gone === N) cut(all[start.sec], 0, done ? start.f : f);
  return out;
}
/** 整圈的外框 */
export const outline = SECTIONS.flatMap((x) => x.path);

export function createRing({ run, lines, state, save, emit = () => {} }) {
  const [{ track }] = lines, last = track.legs.length, at = track.stations.map((s, k) => (k < last ? track.at(k, track.legs[k].stopA ?? 0) : track.at(k - 1, track.legs[k - 1].stopB ?? track.legs[k - 1].length)));
  const where = (name) => at[track.stations.findIndex((s) => s.name === name)], x = stint(state), a = where(x.from), b = where(x.to), end = where(x.end);
  let m = 0, sec = 0, was = null, all = 0;
  const first = state.stamps.length;
  return {
    get state() { return state; },
    get metres() { return all; },
    get stamps() { return state.stamps.slice(first); },
    /** 每格一次，real 是真實秒。回傳 { share 整圈走了幾成, left 這一棒還有幾公尺 } */
    update(snap, real) {
      sec += real;
      if (was !== null && snap.m > was && snap.m - was < 100) { m += snap.m - was; all += snap.m - was; }
      was = snap.m;
      return { share: state.done || state.at === x.end ? share(state) : share({ ...state, f: Math.min(1, Math.max(state.f, (snap.m - a) / (b - a))) }), left: Math.max(0, end - snap.m) };
    },
    arrive(station) {
      const got = reach(state, { at: station, f: (where(station) - a) / (b - a), m: Math.round(m), sec: Math.round(sec) });
      m = sec = 0;
      state = got.state;
      save(state);
      if (got.fresh) emit('stamp', { station, n: state.stamps.length });
    },
  };
}
