// 台鐵鄰車在車窗裡走哪一股。位置與時間照地圖；這裡只決定橫向走哪一條真的存在的股道。
// 本車固定在本線（橫距 0）。鄰車的股道會跟本車或別的鄰車重疊時，沿實際接得上的股道找另一條走。
// 當地沒有別股可走（單線、道岔咽喉），才把那班鄰車整段提早或延後幾秒，讓會車落在有別股的地方；本車永遠不動。
// 純函式，車窗與離線驗收共用。r 為站間公尺（起點站為 0），橫距以本車行進方向右側為正。
export const STEP = 10, WIDTH = 2.9, AHEAD = 900, SHIFT = 420, HORIZON = 240;
const BAN = 1e4, TIGHT = 5, JUMP = 2500, HOLD = 1e5, JOIN = 1.6, TIP = 2.4, CLEAR = .4, RATE = .25, HURRY = .6, PAD = 5, SLIDE = 30, LATE = 15, FAR = 15, NEAR = 1.2, CLOSE = 720, LINGER = 400, YARD = 2000, BLEND = 400;
export const SKY = 40;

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
export function thread(grid, ka, kb, {wish, seen, ban, keep, mine}) {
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
    if (!away[n] && fresh(w)) nodes.push({lat: w, dy: 0, map: true, off: 0, spare: way[n] === 1 && Math.abs(w) > JOIN && list.some(q => q.lat * w > 0 && Math.abs(q.lat) > JOIN)});
    if (!away[n] && fresh(mine?.(k))) nodes.push({lat: mine(k), dy: 0, map: true, mine: true, off: null});
    if (bored) for (const q of nodes) q.rock = !q.away && behind(list, q.lat);
    const stay = keep?.(k), shut = vis ? ban(k) : null;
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
          const p = old[i], q = nodes[j], d = Math.abs(p.lat - q.lat), out = p.away || q.away, one = p.id != null ? p.id === q.id : p.map && q.map && !p.mine === !q.mine, on = same && p.off != null && q.off != null && Math.abs(p.off - q.off) < wide(q.lat) + .1, join = p.ends || q.born ? TIP : JOIN, m = before[i] + (one || out && Math.abs(old[i].lat) > FAR && Math.abs(nodes[j].lat) > FAR ? 0 : inner && (old[i].rock && nodes[j].rock || old[i].off != null && nodes[j].off != null) ? .5 : on || d <= join ? Math.min(1, .1 * d * d) : vis === 1 ? leap + d * 50 : vis ? 20 + d : .5);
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
  let me = null, clock = 0, limit = 0, run = null;
  // 兩車在同一格的時段有沒有碰到；只看 HORIZON 內會發生的
  const near = (o, k, a, b) => { const j = k - o.ka; return o.off[j] > -Infinity && o.on[j] - CLEAR < b && a < o.off[j] + CLEAR && Math.max(o.on[j], a) < limit; };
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
    if (x.was === x.shift || c === Infinity || c === -Infinity) return c - x.shift;
    const s = Math.sign(x.shift - x.was), t = x.start + (c - x.start - x.was) / (1 + s * x.rate);
    return t < x.start ? c - x.was : (t - x.start) * x.rate < Math.abs(x.shift - x.was) ? t : c - x.shift;
  };
  // 照某個時差與挪動量試一次；late 代表現在先不動，晚一點才開始加
  function attempt(car, shift, fixed, move = car.move, late = false, rate = RATE) {
    const {lane} = car, occ = move === car.move ? car.occ : occupy(car.points, ka, kb, move, room(move), car.gone), n = kb - ka + 1, seen = new Uint8Array(n), on = new Float64Array(n), off = new Float64Array(n);
    // 停著的車要多停一會兒、或還沒到發車時刻，時差可以直接加，畫面上不會動
    const time = {shift, was: late ? car.now : car.shown ? Math.max(car.still[0], Math.min(car.still[1], shift)) : shift, start: late ? clock + LATE : clock, rate};
    let lo = Infinity, hi = -Infinity;
    for (let k = ka; k <= kb; k++) {
      const j = k - ka; if (occ.on[j] === Infinity) { on[j] = Infinity; off[j] = -Infinity; continue; }
      const a = on[j] = when(occ.on[j], time), b = off[j] = when(occ.off[j], time), into = more => { const [u, v] = me.see(k, more); return a < v && u < b && Math.max(a, u) < limit; };
      // 已經離開的格子不再算。2＝畫面外、只為了晚點放手才留著的
      if (b >= clock - 1 && (seen[j] = into(car.long) ? 1 : car.shown && into(car.long + LINGER) ? 2 : 0)) { if (k < lo) lo = k; hi = k; }
    }
    const out = {shift, move, was: time.was, rate, cost: 0, seen, z: null, occ: {ka, kb, on, off}};
    if (hi < lo) return out;
    // 剛才還看不到的車，不能這一刻忽然冒在近處
    if (car.hidden && close(on, off, car.wish, car.hidden, shift !== car.last)) { out.cost = Infinity; return out; }
    const bans = Array(n);
    for (let k = lo; k <= hi; k++) {
      const j = k - ka; if (!seen[j]) continue; let l = null;
      if (near(me.occ, k, on[j], off[j]) && !above(k)) { l = [0]; l.own = true; }
      for (const o of fixed) { if (!o.z || !o.seen[j]) continue; const p = o.z.path[k - o.z.ka]; if (p && !p.rock && !p.away && near(o.occ, k, on[j], off[j])) (l ||= []).push(p.lat); }
      if (l) bans[j] = l;
    }
    out.z = thread(grid, Math.max(ka, lo - 1), Math.min(kb, hi + 1), {wish: car.wish, seen: k => seen[k - ka], ban: k => bans[k - ka], keep: car.keep, mine: me.lane});
    out.cost = out.z.cost; return out;
  }
  // 此刻有看得見的車身在本車前後 CLOSE 公尺內；level 為 1 只看車頭前方。moved 為換了時差，挪到旁邊另一條路線上也算，馬上就會匯進來
  function close(on, off, wish, level, moved) {
    for (let k = Math.max(ka, Math.ceil((level > 1 ? me.rear - CLOSE : me.head) / STEP)); k <= Math.min(kb, (me.head + CLOSE) / STEP); k++) if (on[k - ka] <= clock && off[k - ka] >= clock) { const w = wish(k)[0]; if (w == null ? moved : !behind(grid(k), w)) return true; }
    return false;
  }
  // 忽然冒出來雖然難看，仍好過兩車疊在一起；非得冒出來時，先試車頭後方
  function best(car, fixed) {
    let x = search(car, fixed);
    for (let hidden = car.hidden - 1; hidden >= 0 && x.cost >= BAN; hidden--) { const y = search({...car, hidden}, fixed); if (y.cost < x.cost) x = y; }
    return x;
  }
  // 先照地圖；不行就挪 SLIDE 公尺以內；再不行才整段提早或延後。需要的時差晚點再加也來得及時，現在先照地圖走。
  function search(car, fixed) {
    const base = car.shift; let top = attempt(car, base, fixed, car.move, false, car.rate);
    if (top.cost < JUMP) return top;
    const good = x => { if (x.cost < JUMP) return true; if (x.cost < top.cost - JUMP) top = x; return false; };
    if (car.past) { const x = attempt(car, car.past, fixed); if (good(x)) return x; }
    if (!car.shown) for (let m = 5; m <= SLIDE; m += 5) for (const v of [m, -m]) { const x = attempt(car, base, fixed, v); if (good(x)) return x; }
    for (let d = 2; d <= SHIFT; d += d < 30 ? 2 : 5) for (const s of [base + d, base - d]) {
      if (Math.abs(s) > SHIFT) continue;
      const x = attempt(car, s, fixed); if (!good(x)) continue;
      const y = attempt(car, s, fixed, car.move, true); if (y.cost >= JUMP) return x;
      y.shift = car.now; y.wait = s; return y;
    }
    // 慢慢加來不及：已在眼前的車加減速再明顯一點
    if (car.shown && top.cost >= BAN) for (let d = 5; d <= SHIFT; d += 10) for (const s of [base + d, base - d]) if (Math.abs(s) <= SHIFT) { const x = attempt(car, s, fixed, car.move, false, HURRY); if (good(x)) return x; }
    return top;
  }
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
  // 本車在地圖上走別股、而那一股在車窗裡大半沒畫出來的每一段 [起, 迄)
  function strange(lane) {
    if (strange.lane === lane) return strange.list;
    const list = [], yards = new Set(); let from = null, all = 0, hit = 0;
    for (let k = ka; k <= kb + 1; k++) {
      const w = k > kb ? null : lane(k);
      if (w != null && Math.abs(w) >= .3) { from ??= k; if (Math.abs(w) >= 1.6) { all++; if (drawn(k, w)) hit++; } continue; }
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
      const w = wanted(lane(k), own(k), moved.some(([a, b]) => k >= a && k < b), yards.has(k));
      // 本車已經開過去的地方不必再對調，照地圖原位
      return w[1] > 1 && k * STEP < me.rear - SLIDE ? [lane(k), 0] : w;
    }}); return v.at;
  }
  // 現在這一刻已經加上去的時差
  const live = (h, now) => { const d = h.shift - h.was; return h.was + Math.sign(d) * Math.min(Math.abs(d), Math.max(0, now - h.from) * h.rate); };
  // 停在原地不動的這段時間，時差在這個範圍內怎麼改，畫面上都不會動
  function still(points, now, at) {
    let i = 0; while (i < points.length - 1 && points[i + 1][0] <= now + at) i++;
    const x = points[i][1], next = points[i + 1], same = j => Math.abs(points[j][1] - x) < .2; if (!next || Math.abs(next[1] - x) * (now + at - points[i][0]) > .5 * (next[0] - points[i][0])) return [at, at];
    let a = i, b = same(i + 1) ? i + 1 : i; while (a > 0 && same(a - 1)) a--; while (b < points.length - 1 && same(b + 1)) b++;
    return [Math.min(at, points[a][0] - now), Math.max(at, points[b][0] - now)];
  }
  // now 為現在秒數。points 要涵蓋 −SHIFT 到 HORIZON＋SHIFT（本車從 0 起）。rev 變了代表這班車在地圖上瞬移（誤點更新），畫面會淡出重排，不受原本股道限制。
  function plan(now, own, cars) {
    clock = now; limit = now + HORIZON; const first = run !== own.rev; if (first) held.clear(); run = own.rev;
    me = {occ: occupy(own.points, ka, kb, 0, PAD), lane: own.lane, over: own.over, head: own.points[0][1], rear: own.points[0][2]}; const front = own.ahead ?? AHEAD, back = own.behind ?? own.len + 80;
    me.see = sight(own.points, front, back);
    const list = cars.map(c => {
      const h = held.get(c.key), old = h && h.rev === c.rev ? h : null, move = old?.z ? old.move : 0, occ = occupy(c.points, ka, kb, move, room(move), c.gone), car = {...c, occ, old, move, wish: wishOf(c.lane), long: Math.abs(c.points[0][1] - c.points[0][2]) || 0, shown: false, now: 0, shift: 0, last: old ? live(old, now) : 0, rate: old?.rate || RATE};
      if (old?.z) {
        // 已經在乘客眼前的車身不換股。車身有一部分進到可視範圍，整列都畫；剛駛出範圍的多留 LINGER 公尺才放手，免得重排時又回到眼前
        const at = live(old, now), rock = k => old.z.path[k - old.z.ka]?.rock, body = k => { const j = k - ka; return old.seen[j] && !rock(k - 1) && !rock(k) && !rock(k + 1) && occ.on[j] - at <= now + 1 && occ.off[j] - at >= now - 1; }, here = k => { if (!body(k)) return false; const [u, v] = me.see(k, old.shown ? LINGER : 0); return u <= now + 1 && v >= now - 1; };
        for (let k = old.z.ka; k <= old.z.kb; k++) if (here(k)) { car.shown = true; break; }
        if (car.shown) { car.now = at; car.shift = old.shift; car.still = still(c.points, now, at); car.keep = k => body(k) ? old.z.at(k) : null; }
      }
      // 已經交會過、離開畫面的車：地圖上還在附近時沿用原本的時差，不再回到眼前交會一次
      car.past = !car.shown && old && (old.shown || old.past) ? live(old, now) : 0;
      // 半路才出現的車照地圖本來就在近處的，不算忽然冒出來
      car.hidden = !car.shown && (old || !first && !h && !close(occ.on, occ.off, car.wish, 2)) ? 2 : 0; return car;
    });
    list.sort((a, b) => !!b.shown - !!a.shown || (a.old?.no ?? 1e9) - (b.old?.no ?? 1e9));
    const pass = order => {
      const out = []; let cost = 0;
      for (const car of order) { const x = best(car, out); Object.assign(x, {key: car.key, rev: car.rev, no: car.old?.no ?? now, from: now, shown: car.shown, past: car.past && x.shift === car.past ? car.past : 0}); cost += x.cost + Math.abs(x.wait ?? x.shift) * 10 + Math.abs(x.move); out.push(x); }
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
  return {plan, take, held, ka, get run() { return run; }, set run(v) { run = v; }, shiftAt: (key, now) => { const h = held.get(key); return h ? live(h, now) : 0; }, moveOf: key => held.get(key)?.move || 0};
}
