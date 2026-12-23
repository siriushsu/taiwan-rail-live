// 地圖送來的行車資料 → 車窗裡該畫的鄰車。位置與時間照地圖，橫向走哪一股由 lanes.mjs 安排。
// 不碰畫面，車窗與離線驗收共用。行車資料的欄位見 trip/feed.mjs 檔首。
import {plane, pointAt, smooth, createRuler, laneOn} from '../trip/track.mjs';
import {createGrid, createTraffic, sample, spread, STEP, AHEAD, SHIFT, HORIZON} from './lanes.mjs';
export const BEFORE = 1240, BACK = 900, LOOK = 8000;
const TICK = 5, REPLAN = 10, LEAP = 25, GAP = 30;

const ready = new WeakMap();
// 一班車的股道與行駛曲線，同一份資料只換算一次。
// 股道長、半列車長、終到時刻不另外存成欄位：量到 V8 偶爾會把這種欄位的小數換成別班車的值，要用時從原始資料算
export function prepare(run) {
  let v = ready.get(run);
  if (!v) ready.set(run, v = {plane: plane(run.track), curve: smooth(run.t, run.c)});
  return v;
}

// 一個站間的鄰車。end 為場景的軌道畫到哪裡；section(r) 為本線橫斷面（TWD97），rails(r) 為本線以外畫出來的股道 [{lat,dy}]，bored(r) 為隧道裡看得到的橫距範圍（不在隧道回 null）。
// last 為上一個站間的 convoy：還在眼前的車沿用原本的安排。
export function createConvoy(here, last) {
  const {length, end} = here, ids = new WeakMap(), q = {}; let beyond = null, seam = end;
  // 畫面只到 end；下一個站間備妥後（extend）安排的範圍再往前接，會車落在下一站間也來得及先避開。
  // 兩邊的本線從車站往前到 seam 都相同；再過去這個場景的本線不是列車真正要走的，安排照下一個站間，畫的時候換算回來。axis 是安排用的本線。
  const on = f => r => beyond && r > seam ? beyond[f](r - length) : here[f](r), axis = on('section'), apart = (a, b) => Math.abs(a.E - b.E) + Math.abs(a.N - b.N);
  let ruler, lanes, traffic, state = new Map(), planned = -Infinity, sign = '', count = 0;
  function open(to) {
    ruler = createRuler(axis, -BEFORE - 60, to + 60); lanes = new WeakMap(); sign = '';
    traffic = createTraffic(createGrid({rails: on('rails'), bored: on('bored')}), -BEFORE, to);
  }
  // 原本的安排換到現在的座標。同一條線接著走只差里程；兩邊本線不同的地方要經過平面座標換算
  function carry(old, from, gap) {
    let hint = null;
    traffic.take(old, (r, lat) => {
      const c = from(r); if (apart(c, axis(r - gap)) < .1) return [r - gap, lat];
      const x = ruler.locate(c.E + c.cs * lat, c.N + c.sn * lat, hint); hint = x?.i ?? null; return x && [x.r, x.d];
    });
  }
  function extend(next) {
    const to = length + Math.min(next.end, LOOK), old = traffic; if (beyond || to <= end) return;
    for (let r = Math.ceil(length / STEP) * STEP; r <= end; r += STEP) if (apart(here.section(r), next.section(r - length)) > .3) { seam = Math.max(length, r - STEP); break; }
    beyond = next; open(to); carry(old, here.section, 0);
  }
  function adopt(last) { state = last.state; carry(last.traffic, last.axis, last.length); }
  open(end); if (last) adopt(last);
  const lane = run => { let v = lanes.get(run); if (v === undefined) { v = laneOn(ruler, prepare(run).plane); if (v) { const cells = spread(v); v.at = k => cells.get(k); } lanes.set(run, v); ids.set(run, ++count); } return v; };
  // 班表秒 → 車頭、車尾的 r；整列車都離這個站間太遠，或已經跑完，回 null
  function ends(run, sec) {
    const L = lane(run), half = run.len / 2; if (!L || sec > run.t.at(-1) + 1) return null;
    const c = prepare(run).curve.at(sec).x, a = sample(L, c + half, q).r, b = sample(L, c - half, q).r;
    return Number.isNaN(a + b) ? null : [a, b];
  }
  // hold＝班表鐘停住（待避中等前車），之後的位置先當作不動
  const later = (c, u) => c.sec + (c.hold && u > 0 ? 0 : u);
  const course = (c, now, a, b) => { const out = []; for (let u = a; u <= b; u += TICK) { const e = ends(c.run, later(c, u)); if (e) out.push([now + u, e[0], e[1]]); } return out; };
  const spot = (run, sec) => { const P = prepare(run); return pointAt(P.plane, P.curve.at(sec).x); };
  // 跟上一刻接不起來＝在地圖上瞬移（官方誤點更新）
  function follow(key, c, now) {
    const s = state.get(key), e = ends(c.run, c.sec); let rev = s?.rev ?? 0, leap = false;
    if (s) { const a = spot(c.run, c.sec), b = spot(s.run, later(s, now - s.now)); if (now < s.now || now - s.now > GAP || Math.hypot(a[0] - b[0], a[1] - b[1]) > LEAP) { rev++; leap = true; } }
    state.set(key, {run: c.run, sec: c.sec, hold: c.hold, now, rev}); return {e, rev, leap};
  }
  // now 為地圖時刻；own、cars 的 sec 為該車此刻的班表秒
  function step(now, own, cars) {
    const me = follow(own.run.no, own, now), near = [], out = {me: me.e, leap: me.leap, bodies: []}; if (!me.e) return out;
    const head = me.e[0], len = own.run.len; let s = me.rev + '|' + ids.get(own.run) + (own.hold ? 'h' : '');
    for (const c of cars) {
      const f = follow(c.run.no, c, now); if (!f.e) continue;
      const lo = Math.min(f.e[0], f.e[1]) - head, hi = Math.max(f.e[0], f.e[1]) - head; if (hi < -len - 2500 || lo > AHEAD + 5500) continue;
      near.push({...c, ...f, key: c.run.no}); s += '|' + ids.get(c.run) + ',' + f.rev + (c.hold ? 'h' : '');
    }
    if (!near.length) traffic.run = me.rev; // 一直看著、旁邊沒有車：之後才出現的車不能冒在眼前
    if (near.length && (s !== sign || now - planned >= REPLAN || now < planned)) {
      planned = now; sign = s;
      const points = course(own, now, 0, HORIZON + SHIFT);
      if (points.length > 1) traffic.plan(now, {len, over: own.run.over, rev: me.rev, points, lane: lane(own.run).at, behind: len + BACK}, near.map(c => ({key: c.key, rev: c.rev, points: course(c, now, -SHIFT, HORIZON + SHIFT), gone: c.hold ? Infinity : now + c.run.t.at(-1) + 1 - c.sec, lane: lane(c.run).at})).filter(c => c.points.length > 1));
      for (const [k, v] of state) if (now - v.now > GAP) state.delete(k);
    }
    for (const c of near) {
      const h = traffic.held.get(c.key), z = h?.z; if (!z) continue;
      const shift = traffic.shiftAt(c.key, now), at = later(c, shift), e = shift ? ends(c.run, at) : c.e; if (!e) continue;
      const way = Math.sign(e[0] - e[1]), move = traffic.moveOf(c.key) * way, front = e[0] + move, rear = e[1] + move, a = Math.min(front, rear), b = Math.max(front, rear);
      if (b < head - len - BACK || a > head + AHEAD || a > end) continue;
      const cell = r => z.path[Math.round(r / STEP) - z.ka], real = i => { const p = z.path[i - z.ka]; return !!p && !p.away; }, mix = (r, f) => { const k = r / STEP, i = Math.floor(k), u = z.path[i - z.ka], v = z.path[i + 1 - z.ka]; return u && v ? f(u) + (f(v) - f(u)) * (k - i) : u || v ? f(u || v) : null; };
      const lat = r => { const d = mix(r, p => p.lat); if (d == null || !(r > seam && seam < end && r <= end)) return d; const u = axis(r), v = here.section(r); return (u.E + u.cs * d - v.E) * v.cs + (u.N + u.sn * d - v.N) * v.sn; };
      out.bodies.push({key: c.key, run: c.run, rev: c.rev, leap: c.leap, front, rear, a, b, way, shift, move, from: c.e, cost: h.cost, v: c.hold && shift >= 0 ? 0 : prepare(c.run).curve.at(at).v,
        lat, dy: r => mix(r, p => p.dy), map: r => !!cell(r)?.map, rock: r => !!cell(r)?.rock, inside: r => { const k = r / STEP, i = Math.floor(k); return r <= end && real(i) && (k === i || real(i + 1)); }});
    }
    return out;
  }
  // section 是畫面用的本線
  // 換到下一站間、安排接過去之後放手。不放的話每一站間都拉著下一站間的整個場景
  function release() { beyond = null; }
  return {step, ends, lane, adopt, extend, release, get traffic() { return traffic; }, get state() { return state; }, length, axis, section: r => r > end ? axis(r) : here.section(r)};
}
