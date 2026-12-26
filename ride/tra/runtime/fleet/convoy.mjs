// 地圖送來的行車資料 → 車窗裡該畫的鄰車。位置與時間照地圖，橫向走哪一股由 lanes.mjs 安排。
// 不碰畫面，車窗與離線驗收共用。行車資料的欄位見 trip/feed.mjs 檔首。
import {plane, pointAt, smooth, createRuler, laneOn} from '../trip/track.mjs';
import {createGrid, createTraffic, sample, spread, STEP, AHEAD, SHIFT, HORIZON, LASTS} from './lanes.mjs';
export const BEFORE = 1240, BACK = 900, LOOK = 8000;
// JITTER：地圖每送一包資料，車窗的時鐘會跟著校正，可能往回退零點幾秒。退這麼一點不是跳時間。BUDGE：班表秒跳了一段時，位置差這麼多公尺以內算沒動
const TICK = 5, REPLAN = 10, LEAP = 25, BUDGE = 3, GAP = 30, READY = 3500, JITTER = 2, GAUGE = 4, HASTE = 3;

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
  // gap 為兩個站間的起點差多少里程；地圖把本車拉回上一站間時是負的
  function adopt(last, gap = last.length) { state = last.state; carry(last.traffic, last.axis, gap); }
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
  // 調過時差的車畫在班表第幾秒。提早到終點站的停在那裡，等地圖上那班也到了才一起收掉
  const drawn = (c, shift) => Math.min(later(c, shift), Math.max(c.sec, c.run.t.at(-1)));
  const course = (c, now, a, b, pace = 1) => { const out = []; for (let u = a; u <= b; u += TICK) { const e = ends(c.run, later(c, u) + (c.hold ? 0 : (pace - 1) * Math.max(0, Math.min(u, LASTS)))); if (e) out.push([now + u, e[0], e[1]]); } return out; };
  const spot = (run, sec) => { const P = prepare(run); return pointAt(P.plane, P.curve.at(sec).x); };
  // 地圖停在站裡等，車窗裡那班已經提早開走了
  const early = (c, shift) => shift > 0 && prepare(c.run).curve.at(c.sec + shift).x - prepare(c.run).curve.at(c.sec).x > BUDGE;
  // 跟上一刻接不起來＝在地圖上瞬移（官方誤點更新）。剛起步就被拉回月台的只差幾公尺，也算。停在站裡時更新的，位置沒變、開車時刻變了：馬上重排
  function follow(key, c, now, own) {
    const s = state.get(key), e = ends(c.run, c.sec); let rev = s?.rev ?? 0, leap = false;
    if (s) {
      // rest：地圖上還停在站裡，班表鐘卻走得快或慢（把停站時間縮短或拉長）
      const u = now - s.now, wait = c.hold || s.hold, rest = c.run === s.run && Math.abs(prepare(c.run).curve.at(c.sec).x - prepare(c.run).curve.at(s.sec).x) <= Math.max(.01, u), d = c.sec - s.sec - u, jump = Math.abs(d) > JITTER && !(wait && d < 0 && d >= -u), a = spot(c.run, c.sec), b = spot(s.run, later(s, u));
      if (u < -JITTER || u > GAP || Math.hypot(a[0] - b[0], a[1] - b[1]) > (jump && !own ? BUDGE : LEAP)) { rev++; leap = true; } else if (jump || wait || rest && d) { if (jump) sign = null; traffic.slip(key, d, wait, wait && early(c, traffic.shiftAt(key, now))); } else if (d) traffic.drag(key, -d);
    }
    // pace：地圖上這班車走得比班表快或慢多少（跟在別班後面、起步、追回落後），每 GAUGE 秒量一次
    let {pace = 1, mark} = s || {};
    if (!mark || leap || c.hold || now < mark.now - JITTER) { pace = 1; mark = {now, sec: c.sec}; }
    else if (now - mark.now >= GAUGE) { pace = Math.max(.1, Math.min(1.3, (c.sec - mark.sec) / (now - mark.now))); if (Math.abs(pace - 1) < .1) pace = 1; mark = {now, sec: c.sec}; }
    state.set(key, {run: c.run, sec: c.sec, hold: c.hold, now, rev, pace, mark}); return {e, rev, leap, pace};
  }
  // now 為地圖時刻；own、cars 的 sec 為該車此刻的班表秒
  function step(now, own, cars) {
    // own.still：看的人站在 r 不動（月台），沒有車身，也不佔股道
    const stay = own.still, me = stay == null ? follow(own.run.no, own, now, true) : {e: [stay, stay], rev: 0, leap: false}, near = [], out = {me: me.e, leap: me.leap, bodies: [], keep: new Map()}; if (!me.e) return out;
    const head = me.e[0], len = own.run.len; let s = me.rev + '|' + ids.get(own.run) + (own.hold ? 'h' : '');
    // 要有車身的車：在地圖上或在車窗裡，有一個位置離本車 READY 公尺以內。只看地圖的話，停著等本車的會等到一半不見
    const keep = (run, a, b) => { const d = Math.max(0, a - head, head - len - b), v = out.keep.get(run.no); if (d < READY && !(v?.d <= d)) out.keep.set(run.no, {run, d}); };
    // 停著等本車的鄰車，在地圖上可能早就開遠了：行車資料換新或不再送來，都照停下來那時候的走，等到會過車為止
    const {held} = traffic, late = c => { const h = held.get(c.run.no)?.stop, s = h && state.get(c.run.no); return s && c.run.t[0] > h.sec - 60 ? {...c, run: s.run} : c; }, list = cars.map(late), sent = new Set(cars.map(c => c.run.no));
    // 晚到的也一樣：地圖上已經到終點站收掉了，車窗裡讓它開完
    for (const [no, h] of held) if (!sent.has(no) && (h.stop || h.shown && traffic.shiftAt(no, now) < 0)) { const s = state.get(no); if (s && now >= s.now - JITTER && now - s.now <= GAP) list.push({run: s.run, sec: s.sec + now - s.now, hold: false}); }
    for (const c of list) {
      const f = follow(c.run.no, c, now), h = held.get(c.run.no), wait = h?.stop, e = wait ? f.e : h && !h.away && ends(c.run, drawn(c, traffic.shiftAt(c.run.no, now))) || f.e; if (!e && !wait) continue; if (f.e) keep(c.run, Math.min(...f.e), Math.max(...f.e));
      // 車窗裡還在附近的車，地圖上開遠了也不能收掉
      if (!wait) { const p = f.e || e; if (Math.max(...p, ...e) - head < -len - 2500 || Math.min(...p, ...e) - head > AHEAD + 5500) continue; }
      const hold = c.hold && (!!wait || !early(c, traffic.shiftAt(c.run.no, now))); near.push({...c, ...f, hold, key: c.run.no}); s += '|' + ids.get(c.run) + ',' + f.rev + (hold ? 'h' : '');
    }
    if (!near.length) traffic.run = me.rev; // 一直看著、旁邊沒有車：之後才出現的車不能冒在眼前
    if (near.length && (s !== sign || now - planned >= (traffic.tight ? HASTE : REPLAN) || now < planned - JITTER)) {
      planned = now; sign = s;
      const points = stay == null ? course(own, now, 0, HORIZON + SHIFT, me.pace) : [[now, stay, stay], [now + HORIZON + SHIFT, stay, stay]];
      if (points.length > 1) traffic.plan(now, {len, over: own.run?.over, rev: me.rev, sec: own.sec, hold: !!own.hold, points, still: stay != null, lane: stay == null ? lane(own.run).at : () => 0, behind: len + BACK}, near.map(c => ({key: c.key, rev: c.rev, sec: c.sec, pace: c.hold ? 1 : c.pace, points: course(c, now, -Math.max(SHIFT, Math.ceil(60 + (held.get(c.key)?.stop ? c.sec - held.get(c.key).stop.sec : -traffic.shiftAt(c.key, now)))), HORIZON + SHIFT), gone: c.hold ? Infinity : now + c.run.t.at(-1) + 1 - c.sec, lane: lane(c.run).at})).filter(c => c.points.length > 1));
      for (const [k, v] of state) if (now - v.now > GAP) state.delete(k);
    }
    for (const c of near) {
      const h = traffic.held.get(c.key), z = h?.z; if (!z) continue;
      const stop = traffic.stopAt(c.key, now, c.sec), shift = stop ? stop.sec - c.sec : traffic.shiftAt(c.key, now), at = stop ? stop.sec : drawn(c.hold && early(c, shift) ? {...c, hold: false} : c, shift), e = shift ? ends(c.run, at) : c.e; if (!e) continue;
      const way = Math.sign(e[0] - e[1]), move = traffic.moveOf(c.key) * way, front = e[0] + move, rear = e[1] + move, a = Math.min(front, rear), b = Math.max(front, rear); keep(c.run, a, b);
      if (b < head - len - BACK || a > head + AHEAD || a > end) continue;
      const cell = r => z.path[Math.round(r / STEP) - z.ka], real = i => { const p = z.path[i - z.ka]; return !!p && !p.away; }, mix = (r, f) => { const k = r / STEP, i = Math.floor(k), u = z.path[i - z.ka], v = z.path[i + 1 - z.ka]; return u && v ? f(u) + (f(v) - f(u)) * (k - i) : u || v ? f(u || v) : null; };
      const lat = r => { const d = mix(r, p => p.lat); if (d == null || !(r > seam && seam < end && r <= end)) return d; const u = axis(r), v = here.section(r); return (u.E + u.cs * d - v.E) * v.cs + (u.N + u.sn * d - v.N) * v.sn; };
      out.bodies.push({key: c.key, run: c.run, rev: c.rev, leap: c.leap, front, rear, a, b, way, shift, move, from: c.e || e, wait: !!stop && !stop.map && !stop.pace, cost: h.cost, v: c.hold && shift >= 0 ? 0 : prepare(c.run).curve.at(at).v * (stop ? stop.pace : 1),
        lat, dy: r => mix(r, p => p.dy), map: r => !!cell(r)?.map, rock: r => !!cell(r)?.rock, inside: r => { const k = r / STEP, i = Math.floor(k); return r <= end && real(i) && (k === i || real(i + 1)); }});
    }
    return out;
  }
  // section 是畫面用的本線
  // 換到下一站間、安排接過去之後放手。不放的話每一站間都拉著下一站間的整個場景
  function release() { beyond = null; }
  return {step, ends, lane, adopt, extend, release, get traffic() { return traffic; }, get state() { return state; }, length, axis, section: r => r > end ? axis(r) : here.section(r)};
}
