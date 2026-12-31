// 台鐵列車視角的行車資料入口。地圖（網頁或 App）只送純 JSON；補間、瞬移的淡接、鄰車走哪一股都在車窗這邊做。
//
// window.rideFeed.open(開場包) 回傳 Promise，備妥時完成；之後每秒數次 window.rideFeed.push(行駛包)。
// window.rideFeed.on(fn) 收通知 {type: 'ready' | 'leave' | 'error', …}。
//
// 開場包 {v:1, plan:{train, date?, parts, stops, start}, at, rate, own:{sec, hold?, run}}
// 行駛包 {v:1, at, rate, own:{sec, hold?, pace?, run?}, cars:[{no, sec, hold?}], runs?:{編號: run}}
//   at    地圖時刻（當日秒數，可超過 86400）；rate 為倍速，暫停為 0
//   sec   那班車此刻的班表秒，已扣誤點；始發前停在月台時照樣倒數。hold 表示班表鐘停住（待避中等前車）；
//         pace 是班表鐘走得比地圖時刻快或慢幾倍，沒送就是 1（待避完起步加速、追回落後的時候）
//   cars  本車附近的每一班車；沒列到就是不在附近。run、runs 只在第一次出現、快用完或改派股道時送
// 一班車的行車資料 run {no, train, type, car, to, len, over?, named?, stock?, branch?, track:{xy:[經,緯,…], m:[里程,…]}, t:[班表秒,…], c:[里程,…]}
//   no 為這班車的編號（同一天不重複）、train 為車次、to 為終點、len 為編組長（公尺）
//   over 只有本車會帶：遇到同一股的車從上方飛過去（聖誕老人雪橇），露天的地方鄰車不必讓出本車這一股；len 送 0，里程就是雪橇本身
//   track 是它在地圖上走的股道，m 從 0 起、單位公尺；t 與 c 一一對應，是整列車中心在各班表秒的里程，
//   行駛中約每 5 秒一點，停站只要頭尾兩點。範圍至少涵蓋現在 −420 秒到 +660 秒（排會車要往前看 240 秒、時差最多 420 秒），
//   到離站時刻都要有點；本車最好涵蓋目前與下一個站間，沒涵蓋到的地方車窗用自己的行駛曲線接上
import {createLine, pointAt, smooth} from './track.mjs';
import {around, platformRows} from './joint.mjs';
import {prepare} from '../fleet/convoy.mjs';

// 收到的時刻與畫面上的差在這以內就慢慢補回來，超過就是地圖上的瞬移
const SNAP = 1.5;
export function createFeed(clock = () => performance.now()) {
  const runs = new Map(), near = new Map();
  let now = null, from = 0, rate = 0, own = null, cars = new Map(), old = null, before = null, after = null;
  const since = t => (t - from) / 1000 * rate;
  const sec = (c, t) => {
    const w = Math.max(1, 3 * Math.abs(c.off || 0)), u = (t - c.then) / 1000 / w;
    return c.sec + (c.hold ? 0 : since(t) * (c.pace ?? 1)) + (c.off && u < 1 ? c.off * (1 - u) ** 2 : 0);
  };
  // 接在畫面上原本的位置之後；回傳是不是瞬移
  function join(was, next, t, still) {
    const d = was ? sec(was, t) - next.sec : 0, hop = Math.abs(d) > SNAP;
    if (!hop && still) next.sec += d; else next.off = hop ? 0 : d;
    next.then = t; return hop;
  }
  function take(p, t = clock()) {
    if (p?.v !== 1 || !p.own) throw Error('行車資料格式不符');
    for (const [no, run] of Object.entries(p.runs || {})) runs.set(no, run);
    const me = {run: p.own.run || own?.run, sec: p.own.sec, hold: !!p.own.hold, pace: p.own.pace}, list = new Map(), still = !p.rate; let seen = false, fresh = false;
    if (!me.run) throw Error('開場包缺少本車的行車資料');
    const leap = join(old || own, me, t, still);
    // 地圖時刻也一樣慢慢補。直接換上去的話，時鐘每收一包就前後抖零點幾秒，停下來等本車的鄰車也跟著抖
    const tick = {sec: p.at}; join(now, tick, t, still);
    for (const c of p.cars || []) {
      const run = runs.get(c.no); if (!run) continue;
      const x = {run, sec: c.sec, hold: !!c.hold}, was = cars.get(c.no), hop = join(was, x, t, still);
      if (hop && near.get(c.no) < 600) seen = true; if (hop || was?.run !== run) fresh = true;
      list.set(c.no, x);
    }
    for (const [no, d] of near) if (d < 600 && cars.has(no) && !list.has(no)) seen = true;
    for (const no of cars.keys()) if (!list.has(no)) fresh = true;
    // 瞬移之前先留住現在的畫面
    if (own && (leap || seen)) before?.(leap);
    if (leap && own) old ??= {...own, sec: sec(own, t), off: 0, then: t, rate, from: t}; else if (!leap) old = null;
    const swapped = own && me.run !== own.run;
    own = me; cars = list; now = tick; from = t; rate = p.rate;
    for (const no of runs.keys()) if (!cars.has(no)) runs.delete(no);
    if (after) after({leap: leap && !!old, run: swapped ? me.run : null, fresh});
  }
  return {
    take, near, on(a, b) { before = a; after = b; },
    get rate() { return rate; }, get paused() { return !rate; },
    // 地圖時刻、本車該在的班表秒、畫面上本車的班表秒（換段還沒準備好時先照原本的走）
    at: (t = clock()) => sec(now, t), goal: (t = clock()) => sec(own, t), run: () => own.run,
    me: (t = clock()) => old ? old.sec + (old.hold ? 0 : (t - old.from) / 1000 * old.rate) : sec(own, t),
    get pending() { return !!old; }, land() { old = null; },
    hold: () => !!own?.hold, pace: () => own?.hold ? 0 : own?.pace ?? 1, others: (t = clock()) => [...cars.values()].map(c => ({run: c.run, sec: sec(c, t), hold: c.hold}))
  };
}

// 本車照地圖走。地圖的里程是整列車中心，車窗的里程是車頭；每個站間的起訖與行駛曲線都由地圖那條曲線投影到車窗線路。
// 行車資料只涵蓋一段時間，還沒涵蓋到的地方先用原本的停車點與行駛曲線，涵蓋到了再換；站間只涵蓋一部分也可以。
// 地圖的停車點離車窗的站點超過 FAR 公尺（兩邊站點座標來源不同）時，月台搬到車停的地方。
const FAR = 60;
// 地圖里程記整列中心，車窗里程記車頭。月台不以站點為中點時，將
// 車窗端換算到同一股的可用停車區間。保留落在區間內的投影和通過進路，
// 不更動地圖上的列車、班表時刻、月台長度或原本的月台可移量。
export function berthHead(row, call, len, head, move, stops = globalThis.stop90) {
  if (!call || !(len > 0) || !row[0].startsWith('tra-')) return head;
  const pf = stops?.platform?.(...row);
  if (!pf) return head;
  const room = stops.room?.(...row);
  const offset = room ? Math.max(room[0], Math.min(room[1], move)) : move;
  const spare = (pf[1] - pf[0] - len) / 2;
  if (spare < 0) return offset + stops.stopFor(...row, len);
  const g = Math.min(stops.data?.[row[0]]?.m ?? 0, spare);
  return Math.min(offset + pf[1] - g, Math.max(head, offset + pf[0] + len + g));
}

export function steer(model, paths, joints) {
  const {legs, parts} = model, ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const lines = parts.map((_, i) => { const own = legs.filter(l => l.part === i), a = own[0], b = own.at(-1), {head} = around(joints, legs, a.index), {tail} = around(joints, legs, b.index); return createLine(paths[i], {head: head && [head, a.s], tail: tail && [tail, b.s + b.len]}); });
  const rows = legs.map(l => platformRows(l.line, l.leg, around(joints, legs, l.index).head));
  let P = null, run = null, top = 0;
  const covers = t => t >= run.t[0] - 1 && t <= run.t.at(-1) + 1, mid = t => P.curve.at(t).x, head = t => pointAt(P.plane, mid(t) + run.len / 2);
  function follow(next) {
    run = next; P = prepare(run);
    for (const l of legs) {
      if (run.t[0] > l.b.arrSec || run.t.at(-1) < l.a.depSec) continue;
      const line = lines[l.part], to = [l.A, l.B];
      [[l.a.depSec, l.s], [l.b.arrSec, l.s + l.len]].forEach(([t, s], i) => {
        if (!covers(t)) return;
        const d = line.project(...pointAt(P.plane, mid(t)), s).s - s;
        to[i] = line.project(...head(t), s + run.len / 2).s - l.s;
        l.seat[i] = Math.abs(d) > FAR ? d : 0;
        l.projected[i] = to[i];
        to[i] = s - l.s + berthHead(rows[l.index][i], (i ? l.b : l.a).stop, run.len, to[i] - (s - l.s), l.seat[i]);
      });
      l.A = to[0]; l.B = Math.max(l.A + 1, to[1]); l.M = l.B - l.A; l.curve = null; l.from = run;
    }
    let sum = 0; for (const l of legs) { l.distance = sum; sum += l.M; } model.distance = sum;
    for (let i = 1; i < run.t.length; i++) if (run.t[i] - run.t[i - 1] > 2) top = Math.max(top, (run.c[i] - run.c[i - 1]) / (run.t[i] - run.t[i - 1]));
  }
  // 這個站間的車頭里程曲線，用到才算
  function curve(l) {
    if (l.curve) return l.curve;
    const p = prepare(l.from), line = lines[l.part], U = [], S = []; let hint = null, x = l.A;
    for (const t of l.from.t) {
      const u = t - l.a.depSec; if (u <= .5 || u >= l.run - .5) continue;
      const c = p.curve.at(t).x, q = line.project(...pointAt(p.plane, c + l.from.len / 2), hint == null ? l.s + l.A + l.M * l.share(u) : hint + c, hint == null ? 3000 : 1500); hint = q.s - c;
      // 中間各點也用同一個站間比例換算，避免只改首尾而在出站瞬移或提前停住。
      const [a, b] = l.projected;
      const along = b > a ? l.A + (q.s - l.s - a) * l.M / (b - a) : q.s - l.s;
      x = Math.max(x, Math.min(l.B, along)); U.push(u); S.push(x);
    }
    // 沒涵蓋到的頭尾照原本的行駛曲線接上
    const T = [0], X = [l.A], fill = (u0, x0, u1, x1) => { const a = l.share(u0), b = l.share(u1) - a; if (u1 - u0 > 15) for (let u = u0 + 5; u < u1 - 4; u += 5) { T.push(u); X.push(x0 + (x1 - x0) * (b ? (l.share(u) - a) / b : 0)); } };
    if (U.length) { fill(0, l.A, U[0], S[0]); T.push(...U); X.push(...S); }
    fill(T.at(-1), X.at(-1), l.run, l.B);
    T.push(l.run); X.push(l.B); return l.curve = smooth(T, X);
  }
  for (const l of legs) {
    const plain = l.clock;
    // 原本的行駛曲線走到第 t 秒時走了全程的幾成
    l.share = t => { const {A, M} = l; l.A = 0; l.M = l.M0; const x = plain(t).s / l.M0; l.A = A; l.M = M; return x; };
    l.seat = [0, 0]; l.projected = [l.A, l.B];
    l.clock = t => {
      const door = t < 0 && l.a.stop ? ease((-t - .4) / Math.min(2.4, Math.max(.1, -l.start - .4))) : t > l.run && l.b.stop ? ease((t - l.run - .4) / Math.min(2.4, Math.max(.1, l.hold - .4))) : 0;
      if (!l.from) { const p = plain(t); return {s: l.A + (p.s - l.A0) * l.M / l.M0, v: p.v, door}; }
      const p = curve(l).at(t); return {s: p.x, v: p.v * 3.6, door};
    };
    l.A0 = l.A; l.M0 = l.M;
  }
  return {follow, get top() { return top * 3.6; }};
}
