// 台鐵鄰車在車窗裡走哪一股。位置與時間照地圖；這裡只決定橫向走哪一條真的存在的股道。
// 本車固定在本線（橫距 0）。鄰車的股道會跟本車或別的鄰車重疊時，沿實際接得上的股道找另一條走。
// 當地沒有別股可走（道岔咽喉、單線），差幾秒的把那班鄰車整段提早或延後；單線上迎面碰到的，對向車停在前一個有別股的地方，等本車整列過去再開。本車永遠不動。
// 純函式，車窗與離線驗收共用。r 為站間公尺（起點站為 0），橫距以本車行進方向右側為正。
export const STEP = 10, WIDTH = 2.9, AHEAD = 900, SHIFT = 420, HORIZON = 240;
const BAN = 1e4, TIGHT = 5, JUMP = 2500, HOLD = 1e5, JOIN = 1.6, TIP = 2.4, CLEAR = .4, RATE = .25, HURRY = .6, PAD = 5, SLIDE = 30, LATE = 15, FAR = 15, NEAR = 1.2, CLOSE = 720, LINGER = 400, YARD = 2000, BLEND = 400;
// 地圖上走得比班表快或慢的車，LASTS 秒內照現在的快慢算，再往後當作照班表
export const LASTS = 30;
export const SKY = 40;
// 單線會車：差 NUDGE 秒以內的直接挪，本車還沒開、對方就要進站的提早 EARLY 秒以內（本車晚不到 KEEP 秒時，地圖會自己等）；其餘停下來等，停在離道岔 FOUL 公尺的地方，煞停與加速各花 BRAKE、GAIN 秒，最多等 WAIT 秒
const WAIT = 900, NUDGE = 45, EARLY = 120, KEEP = 130, FOUL = 30, BRAKE = 30, GAIN = 40, OPEN = WIDTH + .15, EXTRA = 20, SOON = 5, EDGE = 4, SPARE = 3;

// 停下來等的走法 h：at 停在行駛曲線上的哪一刻、go 再開的時刻、brake 與 gain 煞停與加速的秒數（地圖上本來就停在那裡的是 0）、lag 煞車前已經晚了幾秒、early 停之前比地圖早幾秒。
// halt 由畫面時刻求曲線時刻，reach 反過來
export function halt(t, h) {
  const x = h.at + h.lag + h.brake / 2 - t, y = t - h.go;
  if (x >= h.brake) return t - h.lag;
  if (x > 0) return h.at - x * x / (2 * h.brake);
  return y <= 0 ? h.at : y < h.gain ? h.at + y * y / (2 * h.gain) : h.at + y - h.gain / 2;
}
export function reach(c, h) {
  const y = c - h.at;
  if (y <= -h.brake / 2) return c + h.lag;
  if (y <= 0) return h.at + h.lag + h.brake / 2 - Math.sqrt(-2 * h.brake * y);
  return y < h.gain / 2 ? h.go + Math.sqrt(2 * h.gain * y) : h.go + y + h.gain / 2;
}

// 隧道裡看得到的橫距範圍：本車這一孔，雙線隧道連同一孔裡的另一股；offset 為那一股的橫距。範圍外隔著岩壁或月台牆，看不見。
export const bore = offset => [Math.min(0, offset || 0) - 1, Math.max(0, offset || 0) + 1];
// 挪過位置的車多留一格，車頭才不會停在兩股匯合、只差幾公分就碰到的地方
const room = move => move ? 2 * PAD : PAD;
const behind = (cell, lat) => !!cell.bored && (lat < cell.bored[0] || lat > cell.bored[1]);

// 站間場景的股道格網。rails(r) 回傳本線以外已繪股道 [{lat,dy,id}]（id 相同就是同一條股道），bored(r) 為隧道裡看得到的範圍（bore），不在隧道內回 null。
export function createGrid({rails, bored = () => null}) {
  const cells = new Map(), raw = new Map(), full = new Map(), same = (a, b) => Math.abs(a - b) < 1, look = k => { let v = raw.get(k); if (!v) raw.set(k, v = rails(k * STEP)); return v; };
  // 兩條折線首尾相接、這一格剛好落在接縫上：前後兩格都有的，當作接著
  const at = k => {
    let v = full.get(k); if (v) return v; full.set(k, v = [...look(k)]);
    for (const p of look(k - 1)) { const q = look(k + 1).find(q => same(q.lat, p.lat)), lat = q && (p.lat + q.lat) / 2; if (q && !v.some(o => same(o.lat, lat))) v.push({lat, dy: (p.dy + q.dy) / 2, id: p.id}); }
    return v;
  }, has = (k, id) => at(k).some(q => q.id === id);
  return k => {
    let v = cells.get(k);
    // born、ends：這一條股道從這一格開始、到這一格為止（道岔岔出、匯入的地方）
    if (!v) { v = [{lat: 0, dy: 0, id: 0}]; for (const q of at(k)) v.push({...q, born: !has(k - 1, q.id), ends: !has(k + 1, q.id)}); v.bored = bored(k * STEP); cells.set(k, v); }
    return v;
  };
}
// 離本線越遠，畫面與地圖量橫距的方向差得越多，認定是同一股的範圍跟著放寬
const wide = w => NEAR + Math.min(1.8, Math.max(0, Math.abs(w) - FAR) * .15);

// 地圖股道投影到站間座標：每 STEP 公尺車行里程一點的 r（track.s）與橫距（track.d）。
export function sample(track, chain, out = {}) {
  const n = track.s.length - 1, end = n * STEP, c = Math.max(0, Math.min(end, chain)) / STEP, i = Math.min(n - 1, Math.floor(c)), f = c - i;
  const a = track.s[i], b = track.s[i + 1], over = chain < 0 ? chain : chain > end ? chain - end : 0;
  out.r = a + (b - a) * f + over * (Math.sign(b - a) || 1);
  out.lat = track.d[i] + (track.d[i + 1] - track.d[i]) * f;
  return out;
}

// 某條地圖股道在各格的橫距；離開本線走廊的地方沒有值。
export function spread(track) {
  if (track.cells) return track.cells;
  const at = new Map(), {s, d} = track;
  for (let i = 1; i < s.length; i++) {
    const a = Math.min(s[i - 1], s[i]), b = Math.max(s[i - 1], s[i]);
    if (!(b - a < 60) || Number.isNaN(d[i - 1] + d[i])) continue;
    for (let k = Math.ceil(a / STEP); k * STEP <= b; k++) at.set(k, d[i - 1] + (d[i] - d[i - 1]) * (b > a ? (k * STEP - s[i - 1]) / (s[i] - s[i - 1]) : 0));
  }
  return track.cells = at;
}

// 一列車在各格的占用時段。points 依時間遞增：[秒, 車頭 r, 車尾 r]；move 為沿行進方向挪動的公尺，pad 為車身前後多留的公尺，
// gone 為終到後從地圖上消失的時刻。
export function occupy(raw, ka, kb, move = 0, pad = 0, gone = Infinity) {
  const n = kb - ka + 1, way = raw.length ? Math.sign(raw[0][1] - raw[0][2]) || Math.sign(raw.at(-1)[1] - raw[0][1]) || 1 : 1, points = move || pad ? raw.map(p => [p[0], p[1] + way * (move + pad), p[2] + way * (move - pad)]) : raw;
  const on = new Float64Array(n).fill(Infinity), off = new Float64Array(n).fill(-Infinity);
  if (!points.length) return {ka, kb, on, off};
  const dir = Math.sign(points.at(-1)[1] - points[0][1]) || Math.sign(points[0][1] - points[0][2]) || 1;
  const pass = (j, set) => {
    let p = points[0], top = p[j] * dir;
    for (let i = 1; i < points.length; i++) {
      const q = points[i], to = q[j] * dir;
      if (to <= top) { p = q; continue; }
      for (let c = Math.ceil(top / STEP); c * STEP < to; c++) { const k = c * dir - ka; if (k >= 0 && k < n) set(k, p[0] + (q[0] - p[0]) * Math.max(0, Math.min(1, (c * STEP - p[j] * dir) / (to - p[j] * dir)))); }
      top = to; p = q;
    }
    return top;
  };
  const front = points[0][1] * dir, rear = points[0][2] * dir, t0 = points[0][0];
  for (let c = Math.ceil(rear / STEP); c * STEP < front; c++) { const k = c * dir - ka; if (k >= 0 && k < n) on[k] = -Infinity; }
  pass(1, (k, t) => { if (t < on[k]) on[k] = t; });
  const last = pass(2, (k, t) => { off[k] = t; }), end = points.at(-1)[1] * dir;
  for (let c = Math.ceil(last / STEP); c * STEP < Math.max(end, front); c++) { const k = c * dir - ka; if (k >= 0 && k < n && on[k] < Infinity) off[k] = gone; }
  return {ka, kb, on, off, t0, dir};
}

// 地圖上本車不在本線的區段，本線與本車那一股整段對調，先後與間隔都不變。
// moved＝整個站場跟著本車平移，改看相對位置（站場已改線，車窗仍是舊線形）。
// yard＝本車只在這個車站離開本線：先後用同一條側線的鄰車留在側線上，不搬到本線。地圖臨時讓它多停一會兒，本車才不會開到它身上。
// 回傳 [橫距, 走法]；走法相同的相鄰兩格是同一條股道，本車那一股幾乎貼著本線的地方不分走法。
export function wanted(lat, own, moved = false, yard = false) {
  if (lat == null || own == null || Math.abs(own) < .3) return [lat, 0];
  if (moved) return [lat - own, 1];
  const a = Math.abs(lat), b = Math.abs(lat - own);
  return Math.min(a, b) >= 1.6 ? [lat, 0] : a <= b ? [own, 2] : yard ? [lat, 0] : [0, 3];
}

// 沿股道找一條走法。wish 想走的 [橫距, 走法]、seen 乘客看得到（1 在畫面內、2 剛離開畫面）、ban 要避開的橫距清單、keep 已經走在哪、
// mine 本車在地圖上走的那一股（車窗裡本車走本線，那一股是空的）。都以格為單位。
export function thread(grid, ka, kb, {wish, seen, ban, keep, mine, exact}) {
  const N = kb - ka + 1, layers = Array(N), from = Array(N), want = Array(N), way = Array(N), away = new Uint8Array(N);
  for (let n = 0, v = null; n < N; n++) { const [w, x] = wish(ka + n); if (w == null) away[n] = 1; want[n] = v = w ?? v; way[n] = x; }
  for (let n = N - 1, v = null; n >= 0; n--) want[n] = v = want[n] ?? v;
  let cost = null;
  // 離洞口三格以上的隧道裡面，整節車都看不見
  const deep = k => { for (let i = k - 3; i <= k + 2; i++) if (!grid(i).bored) return false; return true; };
  // 前後三格內有別班車：在這裡橫移，斜著的那節車會掃到它
  const crowd = k => { for (let i = Math.max(ka, k - 3); i <= Math.min(kb, k + 2); i++) if (ban(i)) return true; return false; };
  for (let n = 0; n < N; n++) {
    const k = ka + n, list = grid(k), w = want[n], vis = seen(k), nodes = [], {bored} = list, inner = bored && deep(k), leap = JUMP + (vis === 1 && crowd(k) ? 150 : 0);
    // 離本線太遠的地方只跟著地圖走，畫面上也不畫。畫面上的線形做過平滑，跟地圖差 NEAR 公尺以內就是同一股；off 為差多少
    if (away[n]) nodes.push({lat: w ?? 99, dy: 0, away: true, off: 0});
    else for (const q of list) nodes.push({lat: q.lat, dy: q.dy, id: q.id, born: q.born, ends: q.ends, off: w != null && Math.abs(q.lat - w) < wide(w) ? q.lat - w : null});
    // 地圖上真的有、車窗沒畫出來的股道，優先走畫出來的
    const fresh = v => v != null && !nodes.some(q => Math.abs(q.lat - v) < wide(v));
    // 整站平移的路段只有相對位置可靠：同一側有畫出來的股道就優先走那一股，接不過去才照相對位置
    if (!away[n] && (fresh(w) || exact)) nodes.push({lat: w, dy: 0, map: true, off: 0, spare: way[n] === 1 && Math.abs(w) > JOIN && list.some(q => q.lat * w > 0 && Math.abs(q.lat) > JOIN)});
    if (!away[n] && fresh(mine?.(k))) nodes.push({lat: mine(k), dy: 0, map: true, mine: true, off: null});
    if (bored) for (const q of nodes) q.rock = !q.away && behind(list, q.lat);
    // by：這一格和上一格旁邊的車。一格之間橫跳時，斜著走的那 10 公尺會不會掃到
    const stay = keep?.(k), shut = vis ? ban(k) : null, by = vis === 1 ? [...n && ban(k - 1) || [], ...shut || []] : [];
    const now = nodes.map(q => {
      let c = w == null ? 0 : Math.min(8, Math.abs(q.lat - w)) * .05;
      if (q.map && !q.rock) c += q.spare ? 2 : list.some(o => Math.abs(o.lat - q.lat) < 2.5) ? .3 : .1;
      // 多留十幾公分給車角。本車是直的，隔得比車寬寬就過得去：有寬一點的就走寬的，不為了它橫移
      if (shut && !q.rock && !q.away) shut.forEach((o, i) => { const d = Math.abs(q.lat - o); if (d < WIDTH + .15) c += d >= WIDTH && shut.own && !i ? TIGHT : BAN; });
      if (stay != null && Math.abs(q.lat - stay) > .8) c += HOLD;
      return c;
    });
    const back = new Int16Array(nodes.length);
    if (cost) {
      const old = layers[n - 1], before = cost, same = way[n] === way[n - 1] || Math.abs(mine?.(k) ?? 9) < JOIN;
      cost = now.map((c, j) => {
        let best = Infinity, at = 0;
        for (let i = 0; i < old.length; i++) {
          // 同一條折線彎得再急都是同一股；換到另一條折線、但兩條都貼著地圖那一股的也接得上，只是橫向跳得越多越不划算，免得在兩條之間來回跳；隧道裡看不見的地方怎麼接都行
          const p = old[i], q = nodes[j], d = Math.abs(p.lat - q.lat), out = p.away || q.away, one = p.id != null ? p.id === q.id : p.map && q.map && !p.mine === !q.mine, on = same && p.off != null && q.off != null && Math.abs(p.off - q.off) < wide(q.lat) + .1, join = p.ends || q.born ? TIP : JOIN, m = before[i] + (one || out && Math.abs(old[i].lat) > FAR && Math.abs(nodes[j].lat) > FAR ? 0 : inner && (old[i].rock && nodes[j].rock || old[i].off != null && nodes[j].off != null) ? .5 : on || d <= join ? Math.min(1, .1 * d * d) : vis === 1 ? leap + d * 50 + (by.some(o => o > Math.min(p.lat, q.lat) - WIDTH && o < Math.max(p.lat, q.lat) + WIDTH) ? BAN : 0) : vis ? 20 + d : .5);
          if (m < best) { best = m; at = i; }
        }
        back[j] = at; return best + c;
      });
    } else cost = now;
    layers[n] = nodes; from[n] = back;
  }
  let j = cost.indexOf(Math.min(...cost));
  const total = cost[j], path = Array(N);
  for (let n = N - 1; n >= 0; n--) { path[n] = layers[n][j]; j = from[n][j]; }
  return {ka, kb, path, cost: total, at: k => k < ka || k > kb ? null : path[k - ka].lat};
}

// 一個站間裡所有鄰車的走法。own、cars 的 points 是照地圖推算的行駛曲線，lane(k) 是地圖股道橫距。
export function createTraffic(grid, from, to) {
  const ka = Math.floor(from / STEP), kb = Math.ceil(to / STEP), held = new Map();
  let me = null, clock = 0, limit = 0, heed = 0, run = null; // heed：只管這個時刻以前的衝突
  // 兩車在同一格的時段有沒有碰到；只看 HORIZON 內會發生的
  const near = (o, k, a, b) => { const j = k - o.ka; return o.off[j] > -Infinity && o.on[j] - CLEAR < b && a < o.off[j] + CLEAR && Math.max(o.on[j], a) < heed; };
  // 本車能從上方飛過去的格子：前後 SKY 公尺都不在隧道裡。那裡的鄰車照地圖留在本車這一股
  const above = k => { if (!me.over) return false; for (let i = -SKY / STEP; i <= SKY / STEP; i++) if (grid(k + i).bored) return false; return true; };
  // 每格看得到的時段：車頭走到它後方 ahead 起，到越過它 behind 為止；more 為前後再多看幾公尺
  function sight(points, ahead, behind) {
    const most = LINGER + 400, near = Math.ceil((ahead + most) / STEP), far = Math.ceil((behind + most) / STEP), base = ka - near, end = kb + far, head = points[0][1];
    const at = occupy(points.map(p => [p[0], p[1], p[1]]), base, end).on;
    for (let i = 0; i < at.length; i++) if ((i + base) * STEP <= head) at[i] = -Infinity;
    return (k, more) => { const m = Math.floor((most - Math.min(most, more)) / STEP); return [at[k - near + m - base], at[k + far - m - base]]; };
  }
  // 地圖曲線上的時刻 → 畫面時刻。已在眼前的車不瞬移，時差從 start 起以 rate（平常是 RATE）慢慢加上去。
  const when = (c, x) => {
    if (x.stop) return reach(c, x.stop);
    if (x.was === x.shift || c === Infinity || c === -Infinity) return c - x.shift;
    const s = Math.sign(x.shift - x.was), t = x.start + (c - x.start - x.was) / (1 + s * x.rate);
    return t < x.start ? c - x.was : (t - x.start) * x.rate < Math.abs(x.shift - x.was) ? t : c - x.shift;
  };
  // 這班車自己的時鐘 → 畫面時刻：它走得比班表慢（pace 小於 1）時，同一段路要花比較久
  const real = (car, t) => { const w = t - clock, p = car.pace ?? 1; return p === 1 || !(w > 0) ? t : w < LASTS * p ? clock + w / p : t + LASTS * (1 - p); };
  // 提早到終點站的車停在那裡，等地圖上那班也到了才一起收掉
  const till = (car, off, t) => off === car.gone ? Math.max(off, t) : t;
  // 照某個時差與挪動量試一次；late 代表現在先不動，晚一點才開始加；stop 代表停下來等
  function attempt(car, shift, fixed, move = car.move, late = false, rate = RATE, stop = null) {
    const {lane} = car, occ = move === car.move ? car.occ : occupy(car.points, ka, kb, move, room(move), car.gone), n = kb - ka + 1, seen = new Uint8Array(n), on = new Float64Array(n), off = new Float64Array(n);
    // 停著的車要多停一會兒、或還沒到發車時刻，時差可以直接加，畫面上不會動
    const time = {shift, was: late ? car.now : car.shown ? Math.max(car.still[0], Math.min(car.still[1], shift)) : shift, start: late ? clock + LATE : clock, rate, stop};
    let lo = Infinity, hi = -Infinity;
    for (let k = ka; k <= kb; k++) {
      const j = k - ka; if (occ.on[j] === Infinity) { on[j] = Infinity; off[j] = -Infinity; continue; }
      const a = on[j] = stop ? when(occ.on[j], time) : real(car, when(occ.on[j], time)), b = off[j] = till(car, occ.off[j], stop ? when(occ.off[j], time) : real(car, when(occ.off[j], time))), into = more => { const [u, v] = me.see(k, more); return a < v && u < b && Math.max(a, u) < limit; };
      // 已經離開的格子不再算。2＝畫面外、只為了晚點放手才留著的
      if (b >= clock - 1 && (seen[j] = into(car.long) ? 1 : car.shown && into(car.long + LINGER) ? 2 : 0)) { if (k < lo) lo = k; hi = k; }
    }
    const out = {shift, move, was: time.was, rate, stop, cost: 0, seen, z: null, bans: null, occ: {ka, kb, on, off}};
    if (hi < lo) return out;
    // 剛才還看不到的車，不能這一刻忽然冒在近處，也不能從本車前方換到後方（或反過來）：乘客會等不到它，或再會一次
    if (car.hidden && (close(on, off, car.wish, car.hidden, shift !== car.last) || car.where * side(spot(car.points, stop ? halt(clock, stop) : clock + time.was)) < 0)) { out.cost = Infinity; return out; }
    const bans = Array(n), same = calm(car, time) && !move;
    for (let k = lo; k <= hi; k++) {
      const j = k - ka; if (!seen[j]) continue; let l = null;
      if (near(me.occ, k, on[j], off[j]) && !above(k) && !(same && trust(car, me, k))) { l = [0]; l.own = true; }
      for (const o of fixed) { if (!o.z || !o.seen[j]) continue; const p = o.z.path[k - o.z.ka]; if (p && !p.rock && !p.away && !(same && o.calm && trust(car, o, k)) && near(o.occ, k, on[j], off[j])) (l ||= []).push(p.lat); }
      if (l) bans[j] = l;
    }
    out.z = thread(grid, Math.max(ka, lo - 1), Math.min(kb, hi + 1), {wish: car.wish, seen: k => seen[k - ka], ban: k => bans[k - ka], keep: car.keep, mine: me.lane, exact: car.exact});
    out.cost = out.z.cost; out.bans = bans; return out;
  }
  // 此刻有看得見的車身在本車前後 CLOSE 公尺內；level 為 1 只看車頭前方。moved 為換了時差，挪到旁邊另一條路線上也算，馬上就會匯進來
  function close(on, off, wish, level, moved) {
    for (let k = Math.max(ka, Math.ceil((level > 1 ? me.rear - CLOSE : me.head) / STEP)); k <= Math.min(kb, (me.head + CLOSE) / STEP); k++) if (on[k - ka] <= clock && off[k - ka] >= clock) { const w = wish(k)[0]; if (w == null ? moved : !behind(grid(k), w)) return true; }
    return false;
  }
  // 忽然冒出來雖然難看，仍好過兩車疊在一起。真的沒辦法時，先准它在遠處換到本車的另一頭，再來才准冒在近處，先試車頭後方
  function best(car, fixed) {
    let x = search(car, fixed);
    const early = x => { if (car.hidden) for (const hidden of [2, 1, 0]) { if (x.cost < BAN) break; const y = search({...car, where: 0, kept: null, hidden}, fixed); if (y.cost < x.cost) x = y; } return x; };
    // 眼前那班佔著本車的本線、地圖又讓它停在那裡等，SOON 秒內就要碰到了：先准它換到旁邊的股道；換不過去的，照地圖上兩車的相對位置擺（地圖上本來就沒碰到）。都比穿過去好。
    // 還早的先不動：地圖多半會讓其中一班停下來，提早換股反而是平白在眼前橫跳。還沒進到眼前的隨時可以換
    if (x.cost < BAN) return early(x);
    let spare = null;
    // 怎麼排都排不開：遠的留給地圖自己解（多半會讓其中一班停下來），先照原本的走、只避開 LASTS 秒內的。為了躲遠的硬排，眼前反而會碰到
    if (car.keep) { heed = clock + LASTS; const y = asis(car, fixed); heed = limit; if (y.cost < BAN || calm(car, y) && !hits(car, y, fixed)) spare = y; else if (!hits(car, x, fixed)) spare = early(x); if (spare) return spare; }
    // 兩種都行就選眼前車身移得少的
    const moved = y => { let d = 0; if (car.keep) for (let k = y.z.ka; k <= y.z.kb; k++) { const v = car.keep(k); if (v != null) d = Math.max(d, Math.abs(y.z.path[k - y.z.ka].lat - v)); } return d; };
    const two = [car.keep && search({...car, keep: null}, fixed), search({...car, keep: null, exact: true, wish: k => { const w = car.lane(k), o = me.lane(k); return w == null || o == null ? car.wish(k) : [w - o, 1]; }}, fixed)].filter((y, i) => y && y.cost < BAN && y.z && !(i && y.away));
    if (two[1] && moved(two[1]) < moved(two[0]) - 1) two.shift();
    return two[0] ? early(two[0]) : spare || early(x);
  }
  // 就畫在地圖上的位置
  const calm = (car, x) => !x.shift && !x.stop && !car.now;
  // 兩班都畫在地圖上的位置、地圖上也在同一股：先後與距離地圖會顧好（該等的會讓它等），不必照班表推估去避開
  // 只在一格上碰頭、前後都岔開的是立體交叉，地圖不會讓它們互等
  const near1 = (car, o, k) => Math.abs((car.lane(k) ?? 99) - (o.lane(k) ?? -99)) < WIDTH, trust = (car, o, k) => near1(car, o, k) && (near1(car, o, k - 1) || near1(car, o, k + 1));
  // 照這樣走，SOON 秒內會不會碰到本車或別班車（own 往內縮 PAD，抵掉對方身上多留的）
  // 對方已經擺在本車要經過的地方、地圖上卻不跟本車同一股：地圖不會讓本車停下來等它，far 秒前就換，不要拖到眼前
  function hits(car, x, fixed) {
    if (!x.z) return false; const {on, off} = x.occ, own = me.bare ??= occupy(me.still ? [] : me.points, ka, kb, 0, -PAD), same = calm(car, x), soon = clock + (me.hold ? 8 * SOON : SOON), far = Math.max(soon, clock + 4 * SOON); // 地圖讓本車停著等：確定會碰到，趁對方還遠就換
    for (let k = x.z.ka; k <= x.z.kb; k++) {
      const j = k - ka, p = x.z.path[k - x.z.ka]; if (!x.seen[j] || p.away || p.rock || on[j] >= soon) continue;
      const meet = (o, lat, by = soon) => Math.abs(p.lat - lat) < WIDTH && o.on[j] < by && Math.max(clock, o.on[j], on[j]) + .5 < Math.min(o.off[j], off[j]);
      if (!above(k) && !(same && trust(car, me, k)) && meet(own, 0, on[j] <= clock ? far : soon)) return true;
      for (const o of fixed) { if (same && o.calm && trust(car, o, k)) continue; const q = o.seen[j] && o.z?.path[k - o.z.ka]; if (q && !q.rock && !q.away && meet(o.occ, q.lat)) return true; }
    }
    return false;
  }
  // 跟本車並排不下的地方，一前一後經過最少差幾秒
  function spare(car, {z, seen, occ}) {
    let min = Infinity; if (!z) return min; const own = me.occ;
    for (let k = z.ka; k <= z.kb; k++) {
      const j = k - ka, p = z.path[k - z.ka]; if (seen[j] !== 1 || p.away || p.rock || Math.abs(p.lat) >= OPEN || own.off[j] <= clock || own.on[j] === Infinity || above(k)) continue;
      min = Math.min(min, Math.max(own.on[j] - occ.off[j], occ.on[j] - own.off[j]));
    }
    return min;
  }
  // 這一格有沒有別股讓得開本車：畫面上畫出來的，或地圖上那班車本來就走在別股
  const open = (car, k) => grid(k).some(q => Math.abs(q.lat) >= OPEN) || Math.abs(car.wish(k)[0] ?? 0) >= OPEN;
  // 某一刻的 [車頭, 車尾]
  function spot(points, t) {
    let i = 1; while (i < points.length - 1 && points[i][0] < t) i++;
    const p = points[i - 1], q = points[i], f = Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0]))); return [p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
  }
  // 照某個時差，此刻有沒有車身在可視範圍
  const inView = (car, shift) => { const e = spot(car.points, clock + shift); return Math.min(...e) < me.head + me.front && Math.max(...e) > me.head - me.back; };
  // 在本車的前方 1、後方 -1，還是並排 0
  const side = e => Math.min(...e) > me.head ? 1 : Math.max(...e) < me.rear ? -1 : 0;
  // 對向車照這些時段走（再提早 early 秒），within 秒內會在哪一格單線上碰到本車。attempt 只看 HORIZON 秒，差一點點就放行的話，越靠近越不夠
  function meets(car, {on, off}, early, within) {
    if (car.way > 0) return null;
    for (let k = ka; k <= kb; k++) { const j = k - ka, a = Math.max(clock, me.occ.on[j], on[j] - early); if (a < clock + within && a < me.occ.off[j] + CLEAR && a < off[j] - early + CLEAR && car.wish(k)[0] != null && !open(car, k)) return k; }
    return null;
  }
  // 本車停過站、開出去才會碰頭：開車那一刻對方已經在視野裡，或班表上對方先過，就讓它先進站。
  // 本車沒什麼誤點、對方又一路不停的，地圖會把本車留在站裡等它，照地圖就好
  function facing(car, k) {
    const {points} = me, j = k - ka, hit = me.occ.on[j]; let go = null, r = 0;
    for (let i = 1; i < points.length && points[i][0] < hit; i++) if (points[i][1] - points[i - 1][1] < .2) [go, r] = points[i];
    if (go == null) return false; if (spot(car.points, go)[0] - r < AHEAD + 50) return true;
    return car.occ.on[j] + car.sec < hit + me.sec && (clock - me.sec > KEEP || car.points.some((p, i) => i && p[0] > go && p[1] > r && car.points[i - 1][1] - p[1] < .2));
  }
  // 本車車尾讓出第 k 格的時刻；這段時間內到不了的回 Infinity
  const clear = k => k * STEP < me.rear ? clock : me.occ.off[k - ka] > -Infinity ? me.occ.off[k - ka] : Infinity;
  // 停在從第 from 格開始的那段有別股的地方：地圖上本來就停在這裡的多停一會兒，否則停在道岔前
  function park(car, from) {
    const {points} = car, line = from * STEP + FOUL, lag = car.shown ? -car.now : 0; let at = null, brake = BRAKE, gain = GAIN;
    for (let i = points.length - 1; i > 0; i--) {
      const [t, a, b] = points[i]; if (Math.abs(a - points[i - 1][1]) >= .2 || a < from * STEP + PAD || a > line + 800) continue;
      let k = Math.floor(a / STEP); while (k * STEP < b && open(car, k)) k++; if (k * STEP < b) continue;
      at = t; brake = gain = 0; break;
    }
    for (let i = 1; at == null && i < points.length; i++) { const p = points[i - 1], q = points[i]; if (p[1] <= line) return null; if (q[1] <= line) at = p[0] + (q[0] - p[0]) * (p[1] - line) / (p[1] - q[1]); }
    if (at == null || car.shown && clock > at + lag - brake / 2) return null;
    // 等到本車車尾出了單線
    const go = Math.max(clock, clear(from) + 2), full = at + lag + brake / 2;
    return go < full || go - at > WAIT ? null : {at, brake, gain, lag, early: Math.max(0, -lag), go, sec: car.sec + at - clock, shift: at - go - gain / 2};
  }
  // 同一個停法接著用，本車晚到就等久一點；地圖上那班還沒開到這裡也不能先走。redo 為本車在地圖上瞬移過、還沒跟它會過，要重新等
  function again(car, h, redo) {
    const full = Math.max(h.at + h.lag + h.brake / 2, h.at - h.early), done = go => ({...h, go, shift: h.at - go - h.gain / 2}); if (h.go <= clock && !redo) return done(Math.max(full, h.go));
    let k = Math.floor(spot(car.points, h.at)[0] / STEP); while (k > ka && open(car, k - 1)) k--;
    return done(Math.max(clock, full, Math.min(clear(k) + 2, clock + HORIZON + SHIFT)));
  }
  // 由近到遠，停得下整列的地方
  function waits(car, k) {
    const out = [];
    for (let from = null; k <= kb && out.length < 3; k++) {
      if (!open(car, k) || car.wish(k)[0] == null) { from = null; continue; } from ??= k;
      if ((k - from) * STEP < car.long + 2 * FOUL) continue;
      const w = park(car, from); if (w) out.push(w);
      while (k < kb && open(car, k + 1)) k++;
    }
    return out;
  }
  // 先照地圖；不行就挪 SLIDE 公尺以內；差幾秒的整段提早或延後。單線上碰頭的停下來等，等不成才加大時差。需要的時差晚點再加也來得及時，現在先照地圖走。
  // 沿用現在的安排
  const asis = (car, fixed) => { const {kept} = car; return kept ? attempt(car, kept.shift, fixed, car.move, false, RATE, kept.stop) : attempt(car, car.shift, fixed, car.move, false, car.rate, car.stop); };
  function search(car, fixed) {
    // 畫面上的先後跟地圖不同（在等本車、或已經提早會過了）：安排沿用到兩邊一致為止，才不會不見或再會一次
    const {kept} = car, base = kept ? kept.shift : car.shift, plain = asis(car, fixed); let top = plain;
    if (top.cost < JUMP && car.since == null) {
      // 地圖讓本車停著等，多半就是等這班對向車過去：它在車窗裡晚到的，趁現在追回地圖的位置，免得本車開走時它還擋在前面
      if (me.hold && car.way < 0 && car.shift < 0 && !car.stop && !kept) { const x = attempt(car, 0, fixed); if (x.cost < top.cost + TIGHT) return x; }
      // 剛好隔一個車寬的，車角會擦到：還沒看到的車先前後挪幾公尺。對向車只往後挪：它可能在道岔外停下來等，往前挪車頭就伸進本車的路
      if (!car.shown && !kept && !car.stop && top.bans?.some(l => l?.own) && top.cost >= TIGHT) for (let m = 5; m <= SLIDE; m += 5) for (const v of car.way < 0 ? [-m] : [m, -m]) { const x = attempt(car, base, fixed, v); if (x.cost < top.cost - TIGHT / 2) return x; }
      // 對向車剛讓出道岔、本車就開進來（或反過來）：畫面卡一下、本車稍微超前就會擦到。前後挪 EDGE 秒以內，讓兩車多隔一點時間；
      // 地圖多半等對方快過完才放本車走，只剩幾秒，隔不到 SPARE 秒也盡量拉開。時段明顯疊在一起的，地圖會讓其中一班等，不插手
      if (car.way < 0 && !car.stop && !kept && !car.wait && !me.still) {
        let far = spare(car, top); const {cost} = top;
        if (far < SPARE && far > -2) for (let d = 2; d <= EDGE && far < SPARE; d += 2) for (const s of [base + d, base - d]) { const x = attempt(car, s, fixed), v = spare(car, x); if (x.cost <= cost + 1 && v > far + .5) { top = x; far = v; } }
      }
      return top;
    }
    const good = x => { if (x.cost < JUMP) return true; if (x.cost < top.cost - JUMP) top = x; return false; };
    if (car.past) { const x = attempt(car, car.past, fixed); if (good(x)) return x; }
    // 停著等的車多等一會兒，畫面上不會動：等到再開之後不會碰上別班車
    const hold = w => { for (const d of [0, 20, 40, 60, 90, 120, 180, 240, 300]) { const x = attempt(car, w.shift - d, fixed, car.move, false, RATE, {...w, go: w.go + d, shift: w.shift - d}); if (good(x)) return x; } }; let x;
    const standing = car.stop || kept?.stop || car.wait; if (standing && standing.go >= clock && (x = hold(standing))) return x;
    // 往前找一個等得下的地方；附近還沒有就先留在視野外，再往前開就有了
    const elsewhere = k => {
      for (const w of waits(car, k)) { const x = hold(w); if (x) return x; }
      return car.shown ? null : away(car.since);
    };
    if (!car.shown && (car.since || standing && standing.go >= clock)) return elsewhere(Math.max(ka, Math.ceil(me.head / STEP)));
    const k = car.stop || kept?.stop ? null : meets(car, plain.occ, 0, HORIZON);
    if (!car.shown && k == null) for (let m = 5; m <= SLIDE; m += 5) for (const v of [m, -m]) { x = attempt(car, base, fixed, v); if (good(x)) return x; }
    // 提早（1）或延後（-1）a 到 b 秒
    const nudge = (a, b, ...ways) => {
      for (let d = a; d <= b; d += d < 30 ? 2 : 5) for (const w of ways) {
        const s = base + w * d; if (Math.abs(s) > SHIFT || k != null && !car.shown && meets(car, car.occ, s, HORIZON + SHIFT) != null) continue;
        const x = attempt(car, s, fixed); if (!good(x) || k != null && meets(car, x.occ, 0, HORIZON + SHIFT) != null) continue;
        const y = attempt(car, s, fixed, car.move, true); if (y.cost >= JUMP) return x;
        y.shift = car.now; y.wait = s; return y;
      }
    };
    // 同向匯進同一股：地圖上誰先到匯合點就照誰先走。本車先到的讓它延後跟在後面，它先到的才提早；這樣排不開再試另一邊
    let lead = 0; if (car.way > 0) for (let j = 0; j <= kb - ka; j++) if (plain.bans?.[j]?.own && Math.abs(plain.z.path[j + ka - plain.z.ka]?.lat ?? 9) < WIDTH) { lead = me.occ.on[j] < real(car, car.occ.on[j]) ? -1 : 1; break; }
    x = lead ? nudge(2, NUDGE, lead) || nudge(2, NUDGE, -lead) : nudge(2, NUDGE, 1, -1);
    // 要延後的車，算出來剛好讓得開的秒數會越跑越不夠：前面那班在地圖上起步常比班表曲線慢。還停著的多停幾秒、還沒看到的晚幾秒出現，畫面上看不出來；原本看得到的不能因此退到畫面外
    if (x && k == null && (x.wait ?? x.shift) < base) for (const d of [EXTRA, EXTRA / 2]) {
      const s = (x.wait ?? x.shift) - d; if (car.shown ? s < car.still[0] : inView(car, x.shift) && !inView(car, s)) continue;
      const y = attempt(car, s, fixed); if (y.cost < JUMP) return y;
    }
    // 提早出站的也一樣：本車在地圖上追回落後時走得比班表快，會追上去
    if (x && k == null && (x.wait ?? x.shift) > base && (!car.shown || car.still[1] > car.now)) for (const d of [EXTRA / 2, EXTRA / 4]) { const y = attempt(car, (x.wait ?? x.shift) + d, fixed); if (y.cost < JUMP) return y; }
    if (x) return x;
    if (k != null) {
      if (facing(car, k) && (x = nudge(NUDGE + 5, EARLY, 1))) return x;
      if (x = elsewhere(k)) return x;
    }
    // 還看不到的對向車寧可晚到；已經在等的不改成提早，免得還沒會車就先不見
    x = car.way < 0 && !car.shown || car.last < 0 ? nudge(NUDGE + 5, SHIFT, -1) || nudge(NUDGE + 5, SHIFT, 1) : nudge(NUDGE + 5, SHIFT, 1, -1); if (x) return x;
    // 慢慢加來不及：已在眼前的車加減速再明顯一點
    if (car.shown && top.cost >= BAN) for (let d = 5; d <= SHIFT; d += 10) for (const s of [base + d, base - d]) if (Math.abs(s) <= SHIFT) { const x = attempt(car, s, fixed, car.move, false, HURRY); if (good(x)) return x; }
    if (kept) { const x = attempt(car, 0, fixed); if (x.cost < top.cost) return x; }
    // 晚到的上限也用完了：還沒看到的對向車先停在前面等，不要冒在旁邊。站在月台上看的，車照地圖進站，不藏
    return !me.still && car.hidden > 1 && car.way < 0 && car.where > 0 && top.cost >= BAN ? elsewhere(Math.max(ka, Math.ceil(me.head / STEP))) : top;
  }
  // 留在視野外
  const away = (since = clock) => { const n = kb - ka + 1; return {shift: -SHIFT, move: 0, was: -SHIFT, rate: RATE, stop: null, cost: 0, seen: new Uint8Array(n), z: null, away: true, since: since ?? clock, occ: {ka, kb, on: new Float64Array(n).fill(Infinity), off: new Float64Array(n).fill(-Infinity)}}; };
  const drawn = (k, w) => grid(k).some(q => Math.abs(q.lat - w) < 1);
  // 本車在地圖上離開這條走廊、走另一條路線的格子：前後都有投影、中間沒有
  function parted(lane) {
    if (parted.lane === lane) return parted.set;
    const set = new Set(); let last = null;
    for (let k = ka; k <= kb; k++) if (lane(k) != null) { if (last != null) for (let j = last + 1; j < k; j++) set.add(j); last = k; }
    parted.lane = lane; return parted.set = set;
  }
  // 本車的股道在這個場景裡的頭尾兩格
  function extent(lane) {
    if (extent.lane === lane) return extent.at;
    let a = ka, b = kb; while (a <= kb && lane(a) == null) a++; while (b >= ka && lane(b) == null) b--;
    extent.lane = lane; return extent.at = [a, b];
  }
  // 本車在地圖上走別股、而那一股在車窗裡大半沒畫出來的每一段 [起, 迄)。隧道裡本來就只畫自己這一孔，不算
  function strange(lane) {
    if (strange.lane === lane) return strange.list;
    const list = [], yards = new Set(); let from = null, all = 0, hit = 0;
    for (let k = ka; k <= kb + 1; k++) {
      const w = k > kb ? null : lane(k);
      if (w != null && Math.abs(w) >= .3) { from ??= k; if (Math.abs(w) >= 1.6 && !grid(k).bored) { all++; if (drawn(k, w)) hit++; } continue; }
      if (from != null && hit < all / 2) list.push([from, k]);
      else if (from != null && (k - from) * STEP < YARD) for (let j = from; j < k; j++) yards.add(j);
      from = null; all = hit = 0;
    }
    strange.lane = lane; strange.yards = yards; return strange.list = list;
  }
  // 鄰車想走的股道。上面那種路段，看地圖原位置與相對位置哪一個在車窗裡真的有股道
  const wishes = new WeakMap();
  function wishOf(lane) {
    const own = me.lane; let v = wishes.get(lane); if (v?.own === own) return v.at;
    const moved = strange(own).filter(([a, b]) => { let abs = 0, rel = 0; for (let k = a; k < b; k++) { const w = lane(k); if (w == null) continue; if (Math.abs(w) >= 1.6 && drawn(k, w)) abs++; if (drawn(k, w - own(k))) rel++; } return rel >= abs; });
    const far = parted(own), {yards} = strange;
    // 本車從這樣的車站發車（或開到這裡為止），再過去沒有它的股道可以比：BLEND 公尺內慢慢接回地圖原位，不在一格之間橫跳
    const [first, last] = extent(own), rest = k => { const t = k < first && moved.some(([a]) => a === first) ? first : k > last && moved.some(([, b]) => b === last + 1) ? last : null; return t == null ? 0 : own(t) * Math.max(0, 1 - Math.abs(k - t) * STEP / BLEND); };
    wishes.set(lane, v = {own, at: k => {
      const x = rest(k); if (Math.abs(x) >= .3 && lane(k) != null) return [lane(k) - x, 4];
      // 本車另走一條路線時，地圖上走本線的車不在本車旁邊
      if (far.has(k) && Math.abs(lane(k) ?? 9) < 1.6) return [null, 0];
      const w = wanted(lane(k), own(k), moved.some(([a, b]) => k >= a && k < b), false);
      // 後面看不到的地方不必再對調，照地圖原位；看得到的這一段一律對調，不然跟來的車會跟還沒走遠的車擠在同一股
      return w[1] > 1 && k * STEP < me.head - me.back - SLIDE && !me.swap.has(k) ? [lane(k), 0] : w;
    }}); return v.at;
  }
  // 現在這一刻已經加上去的時差
  const live = (h, now) => { if (h.stop) return halt(now, h.stop) - now; const d = h.shift - h.was; return h.was + Math.sign(d) * Math.min(Math.abs(d), Math.max(0, now - h.from) * h.rate); };
  // 停在原地不動的這段時間，時差在這個範圍內怎麼改，畫面上都不會動
  function still(points, now, at) {
    let i = 0; while (i < points.length - 1 && points[i + 1][0] <= now + at) i++;
    const x = points[i][1], next = points[i + 1], same = j => Math.abs(points[j][1] - x) < .2; if (!next || Math.abs(next[1] - x) * (now + at - points[i][0]) > .5 * (next[0] - points[i][0])) return [at, at];
    let a = i, b = same(i + 1) ? i + 1 : i; while (a > 0 && same(a - 1)) a--; while (b < points.length - 1 && same(b + 1)) b++;
    return [Math.min(at, points[a][0] - now), Math.max(at, points[b][0] - now)];
  }
  // 上一次的安排接到現在。本車過去了、它也追上地圖（或根本還沒走到停的地方）：不用等了，照地圖走。redo 為本車在地圖上瞬移過，得重新看。
  // 地圖上這班車瞬移（leap）或停住時 at 會往後跑：已經站著的照樣站著、等地圖也開到這裡才一起走；還在路上又晚到的趁這時候追上；煞車煞到一半的接著煞，不從頭來過
  function resume(h, sec, now, redo, leap) {
    if (!h.stop) return h; const {stop: s} = h, at = now + s.sec - sec, late = s.stood ? Math.min(s.lag, now - at - s.brake / 2) : !leap && now > s.at + s.lag - s.brake / 2 ? s.lag - Math.max(0, at - s.at) : s.lag > 0 && !leap ? Math.max(0, s.lag - Math.max(0, at - s.at)) : s.lag, stop = {...s, at, lag: late};
    return stop.go <= now && !redo && at <= now + s.early && halt(now, stop) - now >= s.early ? {...h, stop: null, shift: s.early, was: s.early} : {...h, stop};
  }
  // now 為現在秒數。points 要涵蓋 −SHIFT 到 HORIZON＋SHIFT（本車從 0 起）。rev 變了代表這班車在地圖上瞬移（誤點更新），畫面會淡出重排，不受原本股道限制。
  function plan(now, own, cars) {
    clock = now; heed = limit = now + HORIZON; const first = run !== own.rev; if (first) for (const [key, h] of held) if (!h.stop) held.delete(key); run = own.rev;
    me = {still: !!own.still, hold: own.hold, sec: own.sec, points: own.points, occ: occupy(own.still ? [] : own.points, ka, kb, 0, PAD), lane: own.lane, over: own.over, head: own.points[0][1], rear: own.points[0][2], swap: new Set()}; const front = own.ahead ?? AHEAD, back = own.behind ?? own.len + 80;
    Object.assign(me, {front, back, see: sight(own.points, front, back)});
    const list = cars.map(c => {
      // 地圖上瞬移的車重新安排；已經停著等的不受影響，照樣停在那裡
      const h = held.get(c.key), leap = !!h && h.rev !== c.rev, old = !h || leap && !(h.stop && (h.stop.sec <= c.sec || h.stop.stood)) ? null : resume(h, c.sec, now, first, leap), move = old?.z ? old.move : 0, occ = occupy(c.points, ka, kb, move, room(move), c.gone), car = {...c, occ, old, move, wish: wishOf(c.lane), long: Math.abs(c.points[0][1] - c.points[0][2]) || 0, way: Math.sign(c.points[0][1] - c.points[0][2]), stop: null, wait: null, kept: null, since: null, shown: false, now: 0, shift: 0, last: old && !old.away ? live(old, now) : 0, rate: old?.rate || RATE};
      if (old?.z) {
        // 已經在乘客眼前的車身不換股。車身有一部分進到可視範圍，整列都畫；剛駛出範圍的多留 LINGER 公尺才放手，免得重排時又回到眼前
        const at = live(old, now), rock = k => old.z.path[k - old.z.ka]?.rock, body = k => { const j = k - ka; return old.seen[j] && !rock(k - 1) && !rock(k) && !rock(k + 1) && occ.on[j] - at <= now + 1 && till(c, occ.off[j], occ.off[j] - at) >= now - 1; }, here = k => { if (!body(k)) return false; const [u, v] = me.see(k, old.shown ? LINGER : 0); return u <= now + 1 && v >= now - 1; };
        for (let k = old.z.ka; k <= old.z.kb; k++) if (here(k)) { car.shown = true; break; }
        if (car.shown) { car.now = at; car.shift = old.shift; if (old.stop) { car.stop = again(car, old.stop, first && side(spot(c.points, now + at)) >= 0); car.shift = car.stop.shift; } car.still = still(c.points, now, at); car.keep = k => body(k) ? old.z.at(k) : null; for (let k = old.z.ka; k <= old.z.kb; k++) if (body(k) && Math.abs(old.z.at(k) - (c.lane(k) ?? old.z.at(k))) >= 1.6) me.swap.add(k); }
      }
      // where 為車窗裡這班車在本車的前方或後方
      car.where = old ? old.away ? 1 : side(spot(c.points, now + car.last)) : 0;
      // 已經交會過、離開畫面的車：地圖上還在附近時沿用原本的時差，不再回到眼前交會一次
      car.past = !car.shown && old && (old.shown || old.past || car.way < 0 && car.where < 0) ? live(old, now) : 0;
      if (old && !car.shown && (old.stop || car.last)) {
        car.wait = old.stop && again(car, old.stop, first && side(spot(c.points, now + car.last)) >= 0);
        if (car.where !== side(spot(c.points, now))) car.kept = {shift: car.wait ? car.wait.shift : car.last, stop: car.wait};
      }
      // 先留在視野外的車，地圖上已經會過了：照樣找地方等，免得一趟下來都沒看到它；太久就算了
      if (old?.away && now - old.since < WAIT && side(spot(c.points, now)) !== 1) car.since = old.since;
      // 半路才出現的車照地圖本來就在近處的，不算忽然冒出來
      car.hidden = !car.shown && (old || !first && !h && !close(occ.on, occ.off, car.wish, 2)) ? 2 : 0; return car;
    });
    list.sort((a, b) => !!b.shown - !!a.shown || (a.old?.no ?? 1e9) - (b.old?.no ?? 1e9));
    const pass = order => {
      const out = []; let cost = 0;
      for (const car of order) { const x = best(car, out); Object.assign(x, {key: car.key, lane: car.lane, calm: calm(car, x) && !x.move, rev: car.rev, no: car.old?.no ?? now, from: now, shown: car.shown, past: car.past && x.shift === car.past ? car.past : 0}); const late = x.wait ?? x.shift; cost += x.cost + (x.stop || x.away || late < 0 && car.way < 0 && !car.shown ? -late : Math.abs(late) * 10) + Math.abs(x.move); out.push(x); }
      return [out, cost];
    };
    let [done, sum] = pass(list);
    // 有車得移動時，換一班當最後決定的車再試，取整體移動最少的一組。
    const fixed = list.filter(c => c.shown), free = list.filter(c => !c.shown);
    if (sum >= 20 && free.length > 1) for (const last of free.slice(0, 5)) {
      const [x, v] = pass([...fixed, ...free.filter(c => c !== last), last]);
      if (v < sum) { done = x; sum = v; }
    }
    // 還有車過不去：讓它先選，其他車再避開它
    for (const {key} of sum < JUMP ? [] : done.filter(x => x.cost >= JUMP).slice(0, 3)) {
      const [x, v] = pass([...list.filter(c => c.key === key), ...list.filter(c => c.key !== key)]);
      if (v < sum) { done = x; sum = v; }
    }
    held.clear(); for (const x of done) held.set(x.key, x);
    return held;
  }
  // 換到下一個站間：還在眼前的安排搬到新座標，乘客才不會看到鄰車橫移。place(r, 橫距) 把舊站間的位置換成這個站間的 [r, 橫距]。
  function take(old, place) {
    run = old.run;
    for (const [key, h] of old.held) {
      held.set(key, {...h, seen: new Uint8Array(kb - ka + 1), occ: null, z: null}); if (!h.z) continue;
      const seen = new Uint8Array(kb - ka + 1), cells = []; let a = null, first = Infinity;
      h.z.path.forEach((p, i) => {
        const to = place((h.z.ka + i) * STEP, p.lat), b = to && {...p, at: to[0] / STEP, lat: to[1], seen: h.seen[h.z.ka + i - old.ka]};
        if (a && b && b.at > a.at && b.at - a.at < 6) for (let k = Math.max(ka, Math.ceil(a.at)); k <= Math.min(kb, b.at); k++) {
          const f = (k - a.at) / (b.at - a.at), near = Math.abs(a.lat - b.lat) <= JOIN;
          cells[k - ka] = near ? {lat: a.lat + (b.lat - a.lat) * f, dy: a.dy + (b.dy - a.dy) * f, map: a.map && b.map, rock: a.rock && b.rock} : f < .5 ? a : b;
          if (k < first) first = k; if (a.seen || b.seen) seen[k - ka] = 1;
        }
        a = b;
      });
      if (first === Infinity) continue;
      const path = cells.slice(first - ka); for (let i = 1; i < path.length; i++) path[i] ||= path[i - 1];
      const last = first + path.length - 1;
      held.set(key, {...h, seen, occ: null, z: {ka: first, kb: last, path, cost: h.cost, at: k => k < first || k > last ? null : path[k - first].lat}});
    }
  }
  // 鄰車停在站裡時班表秒比時鐘多走了 d 秒：官方更新誤點，或地圖讓它停住等（wait，d 為負）。地圖上的位置沒動，時差跟著扣掉，畫面才接得上；
  // 晚到的車照樣開進站、提早開走的（gone）照樣往前開，都不會陪著地圖凍在半路
  function slip(key, d, wait, gone) {
    const h = held.get(key), to = v => v < 0 ? Math.min(0, v - d) : wait && !gone ? 0 : v && v - d;
    if (h && !h.stop && !h.away && (h.shift || h.was)) held.set(key, {...h, shift: to(h.shift), was: to(h.was), from: wait && d < 0 ? h.from - d : h.from}); // 地圖停住時，加到一半的時差先停在那裡，不然畫面會倒退
  }
  // 地圖上這班車走得比時鐘慢 d 秒（快為負）：正在加的時差跟著它自己的快慢加。照時鐘加的話，它慢下來時畫面會停住、甚至往回退
  function drag(key, d) { const h = held.get(key); if (h && !h.stop && h.shift !== h.was) held.set(key, {...h, from: h.from + d}); }
  return {plan, take, slip, drag, held, ka, get tight() { for (const h of held.values()) if (h.z && h.cost >= BAN) return true; return false; }, get run() { return run; }, set run(v) { run = v; }, shiftAt: (key, now) => { const h = held.get(key); return h ? live(h, now) : 0; },
    // 停下來等的車：此刻該畫在班表第幾秒的位置、走得多快（1 為照常）；還沒開始煞車或沒在等的回 null。sec 為地圖上此刻的班表秒：停等只會讓車比地圖晚，地圖上還沒開走就照樣站著
    stopAt(key, now, sec) {
      const h = held.get(key)?.stop; if (!h || now <= h.at + h.lag - h.brake / 2) return null;
      const x = h.at + h.lag + h.brake / 2 - now, y = now - h.go; const s = h.sec + halt(now, h) - h.at, top = Math.max(sec + h.early, (h.stood ||= Math.min(s, sec + h.early) >= h.sec - .01) ? h.sec : -Infinity); return s > top ? {sec: top, pace: 1, map: true} : {sec: s, pace: x > 0 ? x / h.brake : y <= 0 ? 0 : y < h.gain ? y / h.gain : 1};
    }, moveOf: key => held.get(key)?.move || 0};
}

// 開列車：同方向的車平常跟本車走同一條本線，在 zones（由近到遠的 [從, 到] 公尺）裡沿接得上的股道讓開。ban(k) 是那一格另外要避開的橫距，line(r) 是它該走的那一股。
// dead：哪幾段讓不開；stray：每一段離 line 最遠多少；gap：接不上、要硬併過去的橫移合計；room：在 r 橫移 d 公尺，前後各有多長可以緩和，不伸進 zones 掃到停著的車。
const REACH = 1200;
export function aside(grid, zones, ban = () => null, line = () => 0) {
  const ka = Math.floor((zones[0][0] - REACH) / STEP), kb = Math.ceil((zones.at(-1)[1] + REACH) / STEP), own = k => zones.some(([a, b]) => k * STEP > a && k * STEP < b);
  const {path} = thread(grid, ka, kb, {wish: k => [line(k * STEP), 0], seen: () => 1, ban: k => own(k) ? Object.assign([0, ...ban(k) || []], {own: true}) : ban(k)});
  const at = r => path[Math.max(0, Math.min(kb - ka, Math.round(r / STEP) - ka))];
  const dead = zones.map(([a, b]) => { let seen = false; for (let k = Math.floor(a / STEP) + 1; k * STEP < b; k++) { const q = path[k - ka]; if (q.rock) continue; seen = true; if ([0, ...ban(k) || []].some(o => Math.abs(q.lat - o) < WIDTH)) return true; } return !seen; });
  const stray = zones.map(([a, b]) => { let far = 0; for (let k = Math.floor(a / STEP) + 1; k * STEP < b; k++) far = Math.max(far, Math.abs(path[k - ka].lat - line(k * STEP))); return far; });
  const gap = path.reduce((sum, q, i) => { const d = i ? Math.abs(q.lat - path[i - 1].lat) : 0; return d > TIP && !q.rock && !path[i - 1].rock ? sum + d : sum; }, 0);
  const room = (r, d) => {
    const L = Math.min(600, Math.max(60, 43 * d)); if (zones.some(([a, b]) => r > a && r < b)) return [L / 2, L / 2];
    const before = Math.min(...zones.map(([, b]) => b <= r ? r - b : Infinity)), after = Math.min(...zones.map(([a]) => a >= r ? a - r : Infinity)), fwd = Math.min(after, Math.max(L / 2, L - before));
    return [Math.min(before, L - fwd), fwd];
  };
  return {at, dead, stray, gap, room};
}
