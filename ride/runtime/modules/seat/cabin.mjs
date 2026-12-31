// 從月台走進車廂、從車廂走回月台，在同一個畫面裡走完，中間不換場景。
// 月台這一頁本來就載著一節車廂的內部：車停妥開門時把它畫在車門裡面，鏡頭直接走進去。
// 時刻、行駛、轉頭與車上的介面由列車視角那一頁（以下叫「本車」）負責；這裡照它的鏡頭把本站與車廂畫出來，
// 等車開進兩邊畫面相同的路段，地圖端再換成本車自己畫。下車倒過來。地圖端見 ride/seat.js。
const FLOOR = -1.49; // 車內場景的地板高度，每一款車廂都一樣（見 people/cast.js）
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };

export function createCabin({ T, kit, args, end, trip, me, trains, plain, film, side: flip, lite, folk = () => null, locate }) {
  const inside = args[3], N = args[5], params = args[6], core = window.core90, line = core.trip, R = window.lean90.renderer, own = line.clock;
  const V = () => new T.Vector3(), Q = () => new T.Quaternion(), M = () => new T.Matrix4(), ONE = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0), nil = Q();
  const eye = new T.PerspectiveCamera(), far = new T.PerspectiveCamera(), out = new T.Scene(); // eye：車廂裡的眼睛；far、out：給乘客程式的替身，車外的人由月台自己的人潮負責
  let car = null, phase = 'off', key = null, gate = null, gates = null, show = 0, want = 0, fix = null, weight = 1, run = null, path = null, crowd = null, crowdOf = null, crowdBy, hold = null, saved = null, shut = null, last = null, home = null, facing = null, blend = null; // blend：剛接上本車，兩邊眼睛的位置與方向慢慢靠過去。home：這款車廂裡預設站的位置與看的方向

  // ── 本車現在的樣子，換算到這一頁的座標。兩頁各有自己的原點，差一段平移 ──
  function read() {
    if (!car && key) return last = alone(); const w = car?.w, e = w?.RideWindow?.eye, c = w?.ride?.cam90, k = w?.core90; if (!e || !c || k.changing) return last;
    const cam = w.lean90.camera, mine = solo || origin(), st = w.ride.state, t = k.trip, off = V().set(c.x - cam.position.x - mine.x, 0, mine.z - (c.z + cam.position.z));
    const p = V().copy(cam.position).add(off), q = Q().copy(cam.quaternion), np = V().copy(e.p), nq = Q().copy(e.q), there = k.t >= t.duration / 2, stop = there ? t.style.to : t.style.from, now = t.clock(k.t);
    const base = M().compose(p, q, ONE).multiply(M().compose(np, nq, ONE).invert());
    let s = last?.t === t ? last.s : there ? stop.s : now.s; for (let i = 0; i < 8; i++) { const a = t.at(s), n = t.angle(s), ds = -(p.x - off.x - a.x) * Math.sin(n) - (p.z - off.z - a.z) * Math.cos(n); s += ds; if (Math.abs(ds) < .002) break; }
    const go = there ? t.clock(t.duration).s - now.s : now.s - t.clock(0).s;
    return last = { w, t, st, off, np, nq, fov: e.fov, base, s, there, go, v: now.v, door: st?.door ?? now.door, side: sided() || stop.side || end.side, view: st?.view };
  }
  const origin = () => { const c = window.ride.cam90, p = window.lean90.camera.position; return { x: c.x - p.x, z: c.z + p.z }; };
  // 本車那一頁還沒備好，或手機放不下第二頁：先照月台上停著的那班車自己畫
  const fovOf = () => { const f = a => 2 * Math.atan(.87 / Math.max(a, 1.18)) * 180 / Math.PI; return home.fov + f(innerWidth / innerHeight) - f(home.aspect); };
  function alone() {
    const c = trains.list.find(c => c.key === key), way = c?.way || last?.way || 1, open = c?.open ?? 1, n = trip.angle(end.s + gate.s);
    const f = twin(c?.way), own9 = legs9?.key === key ? legs9 : null, stay = stayOf(f, own9); // 上車：旅客都上下完、快要開的樣子，跟等一下換過去的那一頁一樣。下車：從剛才停住的那一刻接著走
    return { w: null, t: line, folk: f.t, plan: own9 || f.plan, st: { ...window.ride.state, t: line.duration + (sat == null ? stay - 4 : sat.since + (performance.now() - sat.at) / 1000) }, off: V(), np: V().copy(spot || home.p), nq: (facing || home.q).clone(), fov: fovOf(), base: stand(gate, V().set(-Math.sin(n) * way, 0, -Math.cos(n) * way)), s: end.s + gate.s, there: false, go: 0, v: 0, door: open, side: sideOf(c), way };
  }
  // ── 輕軌：整列是一間客室 ──
  // 別的車車內只有一節，從哪扇門上車都對到離預設位置最近的那一扇就好；輕軌這樣對，整間客室會跟車身錯開幾扇門，一頭的人跑到車外、另一頭少一截。
  // 所以從第幾扇門上車，就從車內的同一扇門進去，人站在那扇門旁邊。match9：車內的那扇門在哪裡，不是這種車就沒有
  let spot = null; // 站的位置跟預設的不一樣時才有
  function match9(k, c, g) {
    const made = trains.madeOf(k), all = [], side = sideOf(c); if (!(made?.cars.length > 1) || made.cabin && !made.cabin.plans.some(L => L.tram)) return null;
    const l = window.RideWindow.doors(inside, { position: home.p }, side, 99).l.sort((a, b) => b - a); if (l.length < 2) return null; // 車頭在 -z：從車尾排起
    trains.gate(k, 0, true, s => { all.push(s); return true; }); all.sort((a, b) => (a - b) * (c.way || 1)); // 月台上看到的那幾扇，也從車尾排起
    return all.length === l.length && all.every((s, i) => Math.abs(Math.abs(s - all[0]) - (l[0] - l[i])) < .8) ? l[all.reduce((a, s, i) => Math.abs(s - g.s) < Math.abs(all[a] - g.s) ? i : a, 0)] : null;
  }
  // 人要走的那扇門 g 對到車內的哪一扇、進去站在哪裡
  function berth9(k, c, g) {
    const side = sideOf(c), near9 = window.RideWindow.doors(inside, { position: home.p }, side), l = near9.l, d = match9(k, c, g); spot = null;
    if (d != null && l.length && Math.abs(d - l[0]) > .3) { const far9 = window.RideWindow.doors(inside, { position: home.p }, side, 99).l, by = home.p.z - l[0], z = d + by; spot = V().copy(home.p).setZ(z > Math.min(...far9) && z < Math.max(...far9) ? z : d - by); } // 最前面那扇門再往前就是駕駛室：站到門的後面
    gates = spot ? window.RideWindow.doors(inside, { position: spot }, side) : near9; gate = gates.l.length ? { ...g, d: gates.l[0] } : null; return !!gate;
  }
  // 交給車包的走動程式（salon/walk.js）：車內那一頁也站在同一個地方
  const footing = () => { if (!spot) return null; const e = new T.Euler().setFromQuaternion(home.q, 'YXZ'); return { x: spot.x, y: spot.y, z: spot.z, yaw: e.y, pitch: e.x, fov: home.fov }; };
  // 手機只有這一頁，車上的人要自己找對那一份名單。對面方向的車是另一批人，站序也反過來
  let sat = null, legs9 = null; const twins = new Map(); // legs9：這班車各站停幾秒。名單是照它排的，差一站就是另一批人
  // 兩條支線共用的月台，另一條支線開來的車也是（root：哪條路線、第幾段，地圖端給的）
  function twin(way, k = key) {
    const root = window.RideSeat?.roots?.get(k), id = root?.id || line.id.replace(/-[ab]$/, d => d === '-a' ? '-b' : '-a'), P = (root || way < 0) && window.catalog?.find(r => r.id === id), i = P ? root?.i ?? P.stations.length - 3 - core.leg : -1; if (i < 0) return { t: line };
    if (!twins.has(id)) { const to = Object.create(line.style.to, { side: { get: () => last?.side ?? end.side } }); twins.set(id, { plan: window.run92?.source(P) || window.dwell93?.source(P), t: Object.create(line, { id: { value: id }, i: { value: i }, crowd135: { value: null, writable: true }, style: { value: Object.create(line.style, { to: { value: to } }) } }) }); }
    return twins.get(id);
  }
  const stayOf = (f, own9) => own9?.legs.find(l => l.line === f.t.id && l.leg === f.t.i)?.dwell ?? f.t.crowd135?.dwells?.[f.t.i + 1] ?? 30;
  const sideOf = c => (!c || Math.abs(trains.berthOf?.(c.key) ?? c.lat) < 1 ? end.side : -end.side) * (c?.way || 1); // 月台在這班車的左邊還是右邊
  // 本車那一頁只認得自己那條線的月台；停到同一座月台另一邊的車，門要照這裡看到的開
  const sided = () => { const c = key && trains.list.find(c => c.key === key); return c ? sideOf(c) : solo ? solo.side : 0; };
  // 人還在跨過車門、本車卻要關門了：畫面停在門還開著的那一刻，等人進去以後放快一點追上，中間不跳
  let tape = [], head = 0, clock = 0, open9 = 0, zero = null; // zero：補過錯過的那幾秒以後，第一格照本車的時刻對準
  function replay(dt) {
    const b = read(); if (!b) return null; clock = zero == null ? clock + dt : b.w.core90.t - zero; zero = null; tape.push([clock, b]); const wait = !b.there && (phase === 'show' && want || phase === 'in'), k0 = Math.max(0, tape.findIndex(q => q[0] >= head)), now9 = tape[k0][1];
    open9 = wait ? Math.max(open9, now9.door) : 0;
    if (!(wait && (now9.door < open9 - .04 || now9.go > .01 && !now9.there))) { const late = clock - dt - head; head = Math.min(clock, head + dt * (1 + clamp(late * .4, late > 1e-6 ? .03 : 0))); }
    if (clock - head < .0006) { head = clock; tape = [[clock, b]]; return b; }
    while (tape.length > 2 && tape[1][0] <= head) tape.shift(); const [[t0, p], [t1, q]] = tape; if (p.t !== q.t || t1 <= t0) return { ...p, np: b.np, nq: b.nq, fov: b.fov };
    const k = clamp((head - t0) / (t1 - t0)), mix = (x, y) => x + (y - x) * k, base = p.base.clone(); base.elements.forEach((x, i) => { base.elements[i] = mix(x, q.base.elements[i]); });
    return { ...p, np: b.np, nq: b.nq, fov: b.fov, base, s: mix(p.s, q.s), go: mix(p.go, q.go), v: mix(p.v, q.v), door: mix(p.door, q.door) };
  }
  const rewind = () => { tape = []; clock = head = open9 = 0; zero = null; };
  // 本車接上的時候已經關門或開走了：把錯過的那幾秒照它的時刻補出來，從門開著的地方接著放
  function recall(b) {
    const t = b.w.core90.t, t0 = -4; if (b.there || t <= t0 + .2 || b.door > .95) return; const now = b.t.clock(t), local = track(b, b.s).invert().multiply(b.base); zero = t0; clock = t - t0; head = 0; tape = [];
    for (let x = t0; x < t; x += .1) { const c = b.t.clock(x), s = b.s + c.s - now.s; tape.push([x - t0, { ...b, s, base: track(b, s).multiply(local), go: c.s - b.t.clock(0).s, v: c.v, door: c.door, st: b.st && { ...b.st, t: x, s: b.st.s + c.s - now.s, v: c.v, door: c.door } }]); }
  }
  const track = (b, s) => { const p = b.t.at(s); return M().compose(V().set(p.x + b.off.x, p.y, p.z + b.off.z), Q().setFromAxisAngle(UP, b.t.angle(s)), ONE); };
  const along = (b, p, s) => { for (let i = 0; i < 8; i++) { const a = b.t.at(s), n = b.t.angle(s), ds = -(p.x - b.off.x - a.x) * Math.sin(n) - (p.z - b.off.z - a.z) * Math.cos(n); s += ds; if (Math.abs(ds) < .002) break; } return s; };

  // ── 停在月台時，車廂要擺在哪裡：車門對車門、地板對地板、放平 ──
  // 本車自己停的位置跟月台上那班車差一小段（人從哪一扇門上車就差多少），記下來，開動以後慢慢還回去
  function stand(g, ahead) {
    let p = g.p; // 還沒停妥：把車門沿著軌道往前推到停妥的位置
    if (Math.abs(g.more) > .01) { const f0 = trip.at(g.s + end.s - g.more), a0 = trip.angle(g.s + end.s - g.more), f1 = trip.at(g.s + end.s), a1 = trip.angle(g.s + end.s), x = (p.x - f0.x) * Math.cos(a0) - (p.z - f0.z) * Math.sin(a0); p = V().set(f1.x + x * Math.cos(a1), f1.y + p.y - f0.y, f1.z - x * Math.sin(a1)); }
    p = V().copy(p); p.y = Math.max(p.y, trip.at(end.s + g.s).y + end.h); // 低地板的輕軌，車身模型的門片蓋到地板以下：地板照月台的高度，走過車門頭才不會撞到門楣
    const n = trip.angle(end.s + g.s), axis = V().set(Math.sin(n), 0, Math.cos(n)); if (axis.dot(ahead) > 0) axis.negate(); // axis：車廂的正後方
    const rest = M().makeBasis(V().crossVectors(UP, axis).normalize(), UP, axis); return rest.setPosition(V().copy(p).sub(V().set(0, FLOOR, g.d).applyMatrix4(rest)));
  }
  function solve(b, g) {
    const rest = stand(g, V().set(0, 0, -1).transformDirection(b.base).setY(0).normalize());
    const local = track(b, b.s).invert().multiply(b.base), at = z => V().set(0, FLOOR, z), togo = b.there ? b.go : 0, s = along(b, at(b.np.z).applyMatrix4(rest), b.s + togo), s0 = along(b, at(b.np.z).applyMatrix4(b.base), b.s) + togo;
    const shift = s - s0, turn = track(b, b.s + togo + shift).invert().multiply(rest).multiply(local.invert()), P = V(), O = Q(), K = V(); turn.decompose(P, O, K);
    return { shift, p: P, q: O, rest };
  }
  // k：離停妥的樣子多近。1 是照月台上那班車，0 是照本車
  function place(b, k) {
    if (!fix || k <= 0) return b.base.clone();
    const local = track(b, b.s).invert().multiply(b.base);
    return track(b, b.s + fix.shift * k).multiply(M().compose(V().copy(fix.p).multiplyScalar(k), Q().copy(nil).slerp(fix.q, k), ONE)).multiply(local);
  }
  // 離站時還多少：位置在一百多公尺內還完，中間沒有忽快忽慢
  const spread = d => Math.max(60, Math.min(150, 70 + Math.abs(fix?.shift || 0)));

  // ── 走進去、走出來的路線：先跨進門，到走道中間再順著車廂轉 ──
  function lay(from, to, x, stand) { // from、to 是車廂座標；x 是車門在哪一側；stand 是車廂裡那一端
    const inn = stand === to, a = inn ? from : to, z = stand, door = V().set(a.x + (z.x - a.x) * .8, a.y, a.z), hall = V().set(z.x, z.y, z.z + (a.z - z.z) * .5), P = inn ? [from, door, hall, to] : [from, hall, door, to];
    const far = Math.abs(a.z - z.z) > 3.4 || slabs.some(s => (s.z - a.z) * (s.z - z.z) < 0); // 車門在車廂兩端、隔著門廳的車（高鐵、特急、林鐵）：沿著走道走到底才轉彎，不從座位和隔間牆穿過去
    const bend = Math.min(.85, Math.abs(a.x - z.x) * .9), span = Math.abs(a.x - z.x) - bend, turn = bend * 1.62, rest = Math.abs(a.z - z.z) - bend, sx = Math.sign(a.x - z.x) || 1, sz = Math.sign(z.z - a.z) || 1;
    const pt = (u, o = V()) => {
      if (far) { const d = (inn ? u : 1 - u) * (span + turn + rest), k = clamp((d - span) / turn), y = a.y + (z.y - a.y) * ease((d - span - turn) / 1.6); return d < span ? o.set(a.x - sx * d, y, a.z) : d < span + turn ? o.set(z.x + sx * bend * (1 - k) ** 2, y, a.z + sz * bend * k * k) : o.set(z.x, y, a.z + sz * (bend + d - span - turn)); }
      const v = 1 - u; return o.set(0, 0, 0).addScaledVector(P[0], v * v * v).addScaledVector(P[1], 3 * v * v * u).addScaledVector(P[2], 3 * v * u * u).addScaledVector(P[3], u * u * u);
    };
    const n = far ? 120 : 48, len = [0]; let was = pt(0); for (let i = 1; i <= n; i++) { const p = pt(i / n); len.push(len[i - 1] + p.distanceTo(was)); was = p; }
    return { L: len[n], far, face(d) { const p = this.at(d - .3), q = this.at(d + .9); return Q().setFromAxisAngle(UP, Math.atan2(p.x - q.x, p.z - q.z)); }, at(d) { d = clamp(d, 0, len[n]); let i = 1; while (i < n && len[i] < d) i++; return pt((i - 1 + (d - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])) / n); } };
  }

  // ── 車上的人：跟本車同一趟、同一批、站在同樣的位置 ──
  const plan = window.line90 && Object.getOwnPropertyDescriptor(window.line90, 'plan');
  function lend(on) { if (!plan) return; try { if (on) Object.defineProperty(window.line90, 'plan', { configurable: true, enumerable: true, get: () => (last?.w === window ? null : last?.w?.line90?.plan) ?? last?.plan ?? plan.get?.call(window.line90) ?? plan.value }); else Object.defineProperty(window.line90, 'plan', plan); } catch {} }
  const passes = { get: k => k === 'train135' ? params.get(k) || (last?.w === window ? null : last?.w?.line90?.plan?.train) || (last && (!last.w || solo) && !trains.pool ? key : null) : params.get(k), has: k => params.has(k) };
  // 乘客程式會把整份名單掛在班次上。本車的班次是車廂頁的東西：掛在自己的副本上，不然月台收掉以後還被它抓著
  function riders(b, cam, box) {
    const t = b.folk || b.t; if (crowdOf !== t || crowdBy !== b.plan) { crowdOf = t; crowdBy = b.plan; try { crowd = kit.install(T, b.folk || Object.create(t, { crowd135: { value: null, writable: true } }), out, inside, far, eye, passes); } catch (e) { crowd = null; console.warn('[車廂] 乘客', e); } }
    far.position.copy(cam.position); far.quaternion.copy(cam.quaternion); far.updateMatrixWorld();
    const seen = box && phase !== 'ride' && phase !== 'near' && folk()?.take ? inside.children.filter(o => o.name === '人物' && o.visible).map(o => [o, o.position.clone(), o.rotation.y]) : [];
    if (b.st) crowd?.({ ...b.st, view: 'salon', rear90: false });
    // 剛走出車門的人換月台那邊接著走
    for (const [o, p, a] of seen) if (o.parent === out) { const e = box.elements, r = window.riders9?.part(o), q = r && locate(p.applyMatrix4(box).x, p.z, gate.s); if (r) folk().take(r, q.s, q.j, a + Math.atan2(e[8], e[10])); }
    // 剛好站在眼睛前面的人先不畫
    if (phase === 'in' || phase === 'out') for (const o of inside.children) if (o.visible && o.name === '人物' && Math.hypot(o.position.x - eye.position.x, o.position.z - eye.position.z) < .5) o.visible = false;
  }

  // ── 車窗裡看得到的人 ──
  // 車還在進站，就先把走進去會看到的那一批人排好，交給那班車的客室（near.mjs 的 crew）：從月台看窗裡、走進車門以後，是同一批人坐在同樣的位子
  function roster(c) {
    const f = twin(c.way, c.key), own9 = legs9?.key === c.key ? legs9 : null, real = window.riders9, was = [last, key], ghost = { pose() {}, geometry: { userData: {}, place9() {} }, gear: {} }; let got = null;
    last = { w: null, folk: f.t, plan: own9 || f.plan, side: sideOf(c), way: c.way }; key = c.key; lend(true);
    try {
      const step = kit.install(T, f.t, out, inside, far, eye, passes); // 只要名單：把畫人的那一份換成空的，排好就還回去
      window.riders9 = { begin: o => { got = { list: [...o.list], people: o.people, cabin: o.cabin }; }, end() {}, actor: () => ghost, waiting: () => ghost };
      step?.({ ...window.ride.state, t: line.duration + stayOf(f, own9) - 4, view: 'salon', rear90: false });
    } catch (e) { console.warn('[車廂] 名單', e); } finally { window.riders9 = real; lend(false); [last, key] = was; }
    return got;
  }
  // 名單照車內頁那一節車廂排。人走的是哪一節的哪一扇門，就把那一扇門對過去；換到別節車廂，等那一節不在畫面裡、或真的要從那裡上車才換
  let metAt = 0; const met = new WeakMap();
  function meet(only = null, s = me.path?.at(-1)?.[0] ?? me.s) {
    if (!home || changing || !window.riders9) return; const now = performance.now(); if (!only) { if (now - metAt < 400) return; metAt = now; }
    for (const c of trains.list) {
      if (only ? c.key !== only : Math.abs(c.s) > 260) continue; const made = trains.madeOf(c.key), rooms = made?.cabin; if (!rooms) continue;
      const g = trains.gate(c.key, s, true); if (!g || !made.cars[g.car].object.visible) continue;
      const legs = legs9?.key === c.key ? legs9 : null, root = JSON.stringify(window.RideSeat?.roots?.get(c.key)); let m = met.get(made); if (m?.key !== c.key || m.unit !== wears.unit || m.root !== root || legs && m.legs !== legs) { m = { key: c.key, unit: wears.unit, root, legs, ...roster(c) }; met.set(made, m); made.crew = null; if (!only) metAt = now + 200; }
      if (!made.fits(m.cabin?.id) || made.crew?.car === g.car && made.crew.door === g.z) continue;
      if (made.crew && !only && rooms.rooms.get(g.car)?.visible) continue;
      const L = rooms.plans[g.car], D = L.t.doors, d0 = -(match9(c.key, c, g) ?? window.RideWindow.doors(inside, { position: home.p }, sideOf(c)).l[0] ?? 0) - (m.cabin.origin?.d || 0), to = f => D.reduce((a, b) => f(b) < f(a) ? b : a, D[0]);
      const a = to(d => Math.abs(d - d0)), z = to(d => Math.abs(L.to(d) - g.z * L.s.m)), rail = made.cars[g.car].object.userData.rail; // a：車內頁那扇門，z：這節車廂的這扇門，都用座位表的位置
      const way = rail && rail[1] * c.way * L.f * L.s.m < 0 ? -1 : 1, on = new Map(); // way：-1 是整列倒過來推著走的車
      if (L.tram) rooms.plans.forEach((_, i) => on.set(i, z - way * a));
      else if (L.rows) { // 門在車廂兩端：從另一頭的門上去，座位在隔壁那一節
        const dd = L.t.seats.map(t => t[1]), mid = (Math.min(...dd) + Math.max(...dd)) / 2, n = Math.sign(mid - a), near = n === way * Math.sign(mid - z) ? g.car : g.car - way * n; on.set(rooms.plans[near] && !rooms.plans[near].empty ? near : g.car, way < 0 ? 2 * mid : 0);
      } else { const P = D.length > 1 ? (Math.max(...D) - Math.min(...D)) / (D.length - 1) * D.length : 1e3; for (const n of [0, 1, -1]) on.set(g.car - way * n, z - way * (a + P * n)); } // 門對門擺上去，車內那一節會跨到隔壁車廂去
      made.crew = { ...m, car: g.car, door: g.z, way, on };
    }
  }

  // ── 每格 ──
  let at9 = false, doorAt = 0, inView = false; // inView：車包這一格自己會不會畫車廂
  const door = b => phase === 'show' ? trains.list.find(c => c.key === key)?.open ?? b.door : b.door;
  function frame(cam, st, dt) {
    if (saved) drawn(); if (!primed && !changing && (!lite || trains.list.some(c => c.open > 0))) prime(); if (phase === 'off') { meet(); return false; } // 手機等車門開了才備，沒要上車就不佔記憶體
    let b = replay(dt); if (!b) return false; if (blend) { const k = ease((blend.t += dt) / 1.2); if (k >= 1) blend = null; else b = { ...b, np: V().copy(blend.np).lerp(b.np, k), nq: Q().copy(blend.nq).slerp(b.nq, k), fov: blend.fov + (b.fov - blend.fov) * k }; } inView = st.view === 'salon';
    trains.pin = phase === 'show' && want || phase === 'in' ? key : null; trains.dock = b.w && (phase === 'near' && at9 || phase === 'out') ? { key, door: b.door } : null;
    show = clamp(show + (want ? dt / .6 : -dt / .35)); if (!show && !want) { stop(); return false; }
    if (phase === 'show' || phase === 'in' && !run || phase === 'ride' && !fix) { const g = trains.gate(key, gate.s); if (g) { gate = { ...g, d: gate.d }; fix = solve(b, gate); } weight = 1; }
    if (phase === 'near') arrive(b);
    if (run) weight = 1 - ease((b.t === run.t ? b.go - run.go : 1e9) / spread());
    const box = place(b, weight), back = box.clone().invert(); let inn = phase === 'in' || phase === 'ride' || phase === 'near' || phase === 'out';
    if (phase === 'show' && want && me.aboard === key) { // 走到車門口了，從這裡接著走進去
      const e = pose(back, cam), to = V().copy(b.np); path = { ...e, d: 0, v: clamp(me.pace || 0, .4, 2.6), way: lay(e.p, to, b.side, to), to }; phase = 'in'; inn = true;
    }
    eye.fov = cam.fov; slide(dt);
    if (phase === 'in') {
      const left = path.way.L - path.d, top = Math.min(1.5, .1 + Math.sqrt(2 * .7 * Math.max(0, left))); path.v += clamp(top - path.v, -3 * dt, 1.5 * dt); path.d += Math.max(.12, path.v) * dt; const u = clamp(path.d / path.way.L), k = ease((u - .1) / .86);
      eye.position.copy(path.way.at(path.d)).addScaledVector(V().copy(b.np).sub(path.to), ease(u)); step(dt, path.v); eye.position.y += sway(path.v); look(path, b.nq, k); eye.fov = path.fov + (b.fov - path.fov) * k;
      if (path.d >= path.way.L) { phase = 'ride'; path = null; }
    } else if (phase === 'out') {
      const to = pose(back, cam); if (!path.near || path.near.distanceTo(to.p) > .004) { path.way = lay(path.p, to.p, b.side, path.p); path.near = to.p; }
      path.v += clamp((path.way.far ? 1.7 : 1.1) - path.v, -3 * dt, 1.1 * dt); path.d += Math.max(.06, path.v) * dt; const u = clamp(path.d / path.way.L), k = ease(u / .82);
      eye.position.copy(path.way.at(path.d)); step(dt, path.v); eye.position.y += sway(path.v) * (1 - ease((u - .8) / .2)); look(path, to.q, k); eye.fov = path.fov + (to.fov - path.fov) * k;
      if (path.d + path.v * dt * .5 >= path.way.L) { phase = 'show'; path = null; inn = false; me.pace = 1.1; me.held = false; eye.quaternion.copy(to.q); eye.position.copy(to.p); }
    } else if (inn) { eye.position.copy(b.np); eye.quaternion.copy(b.nq); eye.fov = b.fov; }
    else { const e = pose(back, cam); eye.position.copy(e.p); eye.quaternion.copy(e.q); }
    // 開動了：從這一刻起把差的那一段慢慢還回去
    if (phase === 'ride' && !run && b.w && !b.there && b.go > .02) run = { t: b.t, go: b.go };
    const sill = gates.edge + .12, indoors = inn && Math.abs(eye.position.x) < sill - .02; // 跨過門面了
    if (inn) { cam.position.copy(eye.position).applyMatrix4(box); cam.quaternion.setFromRotationMatrix(box).multiply(eye.quaternion); cam.fov = eye.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(); eye.near = cam.near; eye.far = cam.far; eye.aspect = cam.aspect; eye.updateProjectionMatrix(); eye.updateMatrixWorld();
    room(indoors); trains.hidden = indoors ? key : null; cut(key && trains.reveal(key, indoors ? 0 : ease(show), near(back)), back);
    if (indoors) { // 天光、隧道、分塊載入都照車廂現在的位置算
      let s = hold?.at ?? end.s; for (let i = 0; i < 6; i++) { const a = line.at(s), n = line.angle(s), ds = -(cam.position.x - a.x) * Math.sin(n) - (cam.position.z - a.z) * Math.cos(n); s += ds; if (Math.abs(ds) < .01) break; }
      const far9 = (line.s90b ?? line.length) + 215, more = window.views19?.current === 'salon' ? window.rideDoors?.offset ?? Math.min(32, line.length * .08) : 0; hold = { at: s, s: Math.min(s, far9) + more, v: b.v, door: b.door };
    } else hold = null;
    if (inView) { saved = { p: N.position.clone(), q: N.quaternion.clone(), fov: N.fov }; N.position.copy(eye.position); N.quaternion.copy(eye.quaternion); N.fov = eye.fov; N.updateProjectionMatrix(); N.updateMatrixWorld(); }
    if (indoors) { const g = trains.madeOf(key)?.group; if (g) g.visible = false; }
    doorAt += clamp(door(b) - doorAt, -dt / 2, dt / 2); lend(true); riders(b, cam, box); lend(false);
    return true;
  }

  // ── 手機只有這一頁：人走進車廂以後，同一頁換到下一站間接著開 ──
  // 時刻、眼睛、車廂內與介面這時都是車包自己的了，只有窗外還畫月台這一站間：車包的鏡頭換算到這裡、對準剛才走進來的那扇門，
  // 車開出去的途中把差的那一段還完。clear 以後兩邊畫面一樣，就換成車包自己的窗外（見 seat.js 的 go90）
  let solo = null, far9 = null; // solo：月台這一站間的原點，以及車上那批人的名單。far9：眼睛現在在這條線的哪裡
  function over() {
    const { folk: f, plan: l } = last || {}; solo = { ...origin(), side: sided(), folk: f, plan: l, dwell: last?.st?.t }; drawn(); if (fade) unfade(); room(true); window.RideWalk?.put(footing());
    car = { w: window }; last = fix = run = path = hold = blend = null; trains.dock = null; trains.hidden = key; rewind();
  }
  // to：要擺好的鏡頭。車還停著時就是車包自己的那一台，換過去以後是月台那一站間的
  function carry(to) {
    const b = read(), here = b?.t === line, cam = window.lean90.camera; if (!b) return false;
    if (!fix) { const g = trains.gate(key, gate.s); if (g) gate = { ...g, d: gate.d }; fix = solve(b, gate); }
    if (!run && !b.there && b.go > .02) run = { t: b.t, go: b.go };
    trains.pin = here ? key : null; const g = trains.madeOf(key)?.group; if (g) g.visible = false;
    weight = run ? 1 - ease((b.t === run.t ? b.go - run.go : 1e9) / spread()) : 1; const box = place(b, weight), rest = M().compose(V().copy(cam.position).add(b.off), cam.quaternion, ONE); // b.off：換到下一站間以後，兩段路的原點不同
    box.multiply(b.base.clone().invert()).multiply(rest).decompose(to.position, to.quaternion, V()); // 車內視角的眼睛就是這台鏡頭；換到別的視角也照同一段差移過去
    if (to !== cam) { to.fov = cam.fov; to.aspect = cam.aspect; to.near = cam.near; to.far = cam.far; to.updateProjectionMatrix(); } to.updateMatrixWorld();
    far9 = along({ t: line, off: V() }, to.position, far9 ?? end.s);
    if (here && b.st?.view === 'salon') { b.folk = solo.folk; b.plan = solo.plan; b.st = { ...b.st, t: solo.dwell ?? b.st.t }; eye.position.copy(b.np); eye.quaternion.copy(b.nq); eye.updateMatrixWorld(); lend(true); riders(b, to, null); lend(false); } // 還沒開車：同一批人站在原地
    return true;
  }

  function pose(back, cam) { return { p: V().copy(cam.position).applyMatrix4(back), q: Q().setFromRotationMatrix(back).multiply(cam.quaternion), fov: cam.fov }; }
  // 走得遠的車先轉向要走的方向，快到了才轉成最後看的方向
  const look = (w, end, k) => { eye.quaternion.copy(w.q); if (w.way.far) eye.quaternion.slerp(w.way.face(w.d), ease(w.d / 1.3)).slerp(end, ease((w.d - w.way.L + 1.9) / 1.8)); else eye.quaternion.slerp(end, k); };
  const step = (dt, v) => { me.step += Math.min(v, 1.35 + (v - 1.35) * .35) * dt; me.pace = v; }, sway = v => clamp(v / 1.3) * .018 * Math.sin(me.step * 8.4);
  // 這扇門後面有沒有真的車廂可看：車廂場景只有一節多，其餘的門照舊用畫的
  const near = back => p => { p.applyMatrix4(back); return gates.l.some(z => Math.abs(z - p.z) < .7); };
  function room(on) { // 人在車廂裡就切到車包的「車內」，玻璃倒影、雨滴、燈光才會跟本車一樣
    if (shut === on) return; shut = on; window.views19?.select(on ? 'salon' : 'front'); if (!on) whole();
  }
  // 車包照車內鏡頭的位置拿掉了背對的面。從門外看要整個還原
  function whole() {
    for (const i of inside.cabin64?.items || []) { i.attr.array.set(i.src); i.g.setDrawRange(0, i.src.length); i.attr.clearUpdateRanges(); i.attr.needsUpdate = true; i.last.set(1 / 0, 1 / 0, 1 / 0); }
  }

  // ── 進站：車廂的位置在煞車途中對準月台上那班車的車門 ──
  function arrive(b) {
    if (!b.w) { weight = 1; at9 = true; fix = solve(b, gate); return; } // 沒有本車那一頁：車已經停在月台上
    if (!b.there && b.go > .5) { weight = 0; return; } // 剛開走
    if (!fix && key) { const g = pick(b); if (g) { gate = g; fix = solve(b, g); fix.from = b.there ? Math.max(b.go, 0) : 0; } }
    else if (fix) fix = Object.assign(solve(b, gate), { from: fix.from }); // 本車離軌面的高度進站途中會變，每格重算，停妥時才剛好對齊
    weight = fix ? fix.from < 3 ? 1 : ease(1 - b.go / Math.min(fix.from, 140)) : 0; at9 = fix && b.go < .03;
  }
  // 車廂裡離眼睛最近的那扇門，對到月台上那班車離它最近、出得去的那一扇
  function pick(b) {
    gates = window.RideWindow.doors(inside, { position: b.np }, b.side); if (!gates.l.length) return null; const togo = b.there ? b.go : 0; let at0 = null;
    for (const d of gates.l.slice(0, 5)) {
      const p = V().set(0, FLOOR, d).applyMatrix4(b.base), s = along(b, p, b.s) + togo, a = b.t.at(s), n = trip.at(end.s), m = trip.angle(end.s), at = -(a.x + b.off.x - n.x) * Math.sin(m) - (a.z + b.off.z - n.z) * Math.cos(m), g = trains.gate(key, at, true);
      if (g && (!flip || flip(key, g.s))) return { ...g, d }; at0 ??= at;
    }
    // 這節車廂停在月台外面：進站時多滑一段，對到最近一扇出得去的門，下車才不用穿過隔壁車廂
    const g = trains.gate(key, at0, true, s => flip(key, s)) || trains.gate(key, 0, true); return g && { ...g, d: gates.l[0] };
  }

  function stop() { for (const s of slabs) s.set(0); if (fade) unfade(); trains.pin = trains.dock = sat = null; if (key) { trains.reveal(key, 0); if (trains.hidden === key) trains.hidden = null; } room(false); car = last = fix = run = path = hold = gate = key = facing = blend = spot = null; phase = 'off'; show = want = 0; at9 = false; rewind(); crowd = crowdOf = null; for (const o of inside.children) if (o.name === '人物') o.visible = false; }

  // ── 畫 ──
  const sheet = (uniforms, body, more, head = '') => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D z;uniform float a;varying vec2 u;' + head + 'void main(){' + body + '}', ...more })); m.frustumCulled = false; return m; };
  let depth = null, fade = null, young = 0; // young：剛接手的頭兩格先不畫，叫出車上的人跟第一次畫分開做；這時畫面還是本車的
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // 真的車廂只能從車身開著的門洞裡看到：內裝的牆比車身模型凸出一點，不擋的話走近時整節車身會換成內裝的白牆。
  // 門洞以外的地方，把遠近墊到車身外面 skin.y 那麼遠；跨在門外的人比那裡更外側，還是畫得出來
  const holes = { on: { value: 0 }, m: { value: M() }, v: { value: M() }, e: { value: V() }, skin: { value: new T.Vector2() }, tall: { value: new T.Vector2() }, half9: { value: 1 }, g: { value: new Float32Array(8) } };
  const HOLES = 'uniform sampler2D tag;uniform mat4 m,v;uniform vec3 e;uniform vec2 skin,tall;uniform float on,half9,g[8];';
  const CUT = `float d=texture2D(z,u).x;
if(on>.5){vec4 q=m*vec4(vec3(u,d)*2.-1.,1.);vec3 p=q.xyz/q.w,r=p-e;float s=e.x<0.?-1.:1.,x=e.x*s,k=r.x*s;
 if(k<0.&&x>skin.x){vec3 c=e+r*((skin.x-x)/k);bool open=false;
  if(p.x*s<skin.x-.25&&c.y>tall.x&&c.y<tall.y)for(int i=0;i<8;i++)if(abs(c.z-g[i])<half9)open=true;
  if(!open){float t=(skin.y-x)/k;if(t<=0.)d=0.;else if(t<1.){vec4 w=v*vec4(e+r*t,1.);d=min(d,w.z/w.w*.5+.5);}}
  else if(abs(texture2D(tag,u).a-.5)<.15)d=1.;}} // 那班車自己的客室（near.mjs）：真的車廂蓋上去，不讓它擋
gl_FragDepth=d;gl_FragColor=vec4(0.);`;
  function cut(doors, back) {
    const made = key && trains.madeOf(key); holes.on.value = doors && made?.skin && !shut ? 1 : 0; if (!holes.on.value) return;
    holes.g.value.fill(1e4); doors.slice(0, 8).forEach((q, i) => { holes.g.value[i] = q.applyMatrix4(back).z; }); holes.half9.value = made.door || made.half; holes.skin.value.set(made.skin, clamp(wall + .02, made.skin + .16, made.skin + .45)); holes.tall.value.set(FLOOR - .4, FLOOR + made.top - made.sill + .04);
    holes.e.value.copy(eye.position); holes.v.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); holes.m.value.copy(holes.v.value).invert();
  }
  // 車廂跟世界不在同一個場景。先把世界的遠近抄到畫布上，再用同一顆鏡頭畫車廂，擋在前面的人和柱子才會擋得住
  function draw(r) {
    if (phase === 'off' || inView || !show) return; if (young > 0) { young--; return; }
    const f = film(); if (!f?.depthTexture) return;
    depth ??= sheet({ z: { value: null }, tag: { value: null }, ...holes }, CUT, { depthFunc: T.AlwaysDepth, colorWrite: false }, HOLES);
    const k = ease(show), auto = r.autoClear;
    if (k < 1) { // 門洞裡還看得到原本畫的那一層：先把這一格留下來，畫完車廂再疊回去、慢慢淡掉。別的地方兩張一樣，疊了沒差別
      const { x, y } = r.getDrawingBufferSize(new T.Vector2()); if (fade && (fade.map.image.width !== x || fade.map.image.height !== y)) unfade();
      if (!fade) { const map = new T.FramebufferTexture(x, y); fade = sheet({ z: { value: map }, a: { value: 1 } }, 'gl_FragColor=vec4(texture2D(z,u).rgb,a);', { transparent: true, depthTest: false, depthWrite: false }); fade.map = map; }
      r.copyFramebufferToTexture(fade.map); fade.material.uniforms.a.value = 1 - k;
    } else if (fade) unfade();
    depth.material.uniforms.z.value = f.depthTexture; depth.material.uniforms.tag.value = f.texture; r.autoClear = false; r.clearDepth(); plain.call(r, depth, flat); plain.call(r, inside, eye); if (shut) behind(r, eye); if (k < 1) plain.call(r, fade, flat); r.autoClear = auto;
  }
  // 後端開口的車款：上車轉頭會看到開口外面的鐵軌。看得到開口時，把同一節內裝轉過來接在後面再畫一次
  let twin9 = null;
  function behind(r, cam) {
    if (rear == null) return; const m = cam.matrixWorld.elements, dir = Math.atan2(-m[8], -m[10]), half9 = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), z = Math.max(.05, rear - m[14]);
    const a = Math.atan2(-wall - m[12], z), b = Math.atan2(wall - m[12], z); if (![-1, 0, 1].some(k => dir - half9 + k * 2 * Math.PI < b && dir + half9 + k * 2 * Math.PI > a)) return;
    twin9 ||= new T.PerspectiveCamera(); twin9.matrixAutoUpdate = twin9.matrixWorldAutoUpdate = false; twin9.matrixWorld.makeRotationY(Math.PI).setPosition(0, 0, 2 * rear).multiply(cam.matrixWorld); twin9.matrixWorldInverse.copy(twin9.matrixWorld).invert(); twin9.projectionMatrix.copy(cam.projectionMatrix); twin9.projectionMatrixInverse.copy(cam.projectionMatrixInverse); twin9.layers.mask = cam.layers.mask;
    const folks = inside.children.filter(o => o.visible && /^(人物|車內旅客)/.test(o.name)), auto = r.autoClear; for (const o of folks) o.visible = false;
    r.autoClear = false; try { plain.call(r, inside, twin9); } finally { r.autoClear = auto; for (const o of folks) o.visible = true; }
  }
  function unfade() { fade.map.dispose(); fade.geometry.dispose(); fade.material.dispose(); fade = null; }
  // 車內鏡頭畫完要還回去：部分車款不會每格重設位置
  function drawn() { if (saved) { N.position.copy(saved.p); N.quaternion.copy(saved.q); N.fov = saved.fov; N.updateProjectionMatrix(); N.updateMatrixWorld(); saved = null; } }

  line.clock = t => { const c = own.call(line, t); return hold ? { ...c, s: hold.s, v: hold.v, door: hold.door } : c; };
  let side0 = null, look9 = false;
  // 本線月台在另一邊時，開門那一刻先把站的左右換過來。車包是等車內更新回傳以後才移門板，換回來要等那之後
  function turn(on) { const to = line.style.to; if (!on) { if (side0 != null) { to.side = side0; side0 = null; } } else if (phase !== 'off' && last && to.side !== last.side) { side0 = to.side; to.side = last.side; } }

  // ── 先備好 ──
  // 第一次畫到的材質要編譯、貼圖要送進顯示卡，全擠在同一格會停三分之一秒。分成一小段一小段先做完
  async function warm(scene, cam, onto, dress) {
    const seen = new Set(), maps = new Set(), l = [], wait = []; let t = performance.now(); const rest = async () => { if (performance.now() - t > 5) { await new Promise(r => setTimeout(r, 12)); t = performance.now(); } };
    scene.traverse(o => { if (!o.geometry) return; for (const m of [o.material].flat()) { if (!m) continue; const k = m.uuid + (o.isInstancedMesh ? 'i' : '') + (o.isSkinnedMesh ? 's' : ''); if (seen.has(k)) continue; seen.add(k); l.push(o); for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u?.value)].flat()) if (v?.isTexture && !v.isRenderTargetTexture && v.version && v.image) maps.add(v); } });
    for (const o of l) { const was = R.getRenderTarget(), undo = dress?.(); R.setRenderTarget(onto); try { wait.push(R.compileAsync(o, cam, scene).catch(() => {})); } catch {} finally { R.setRenderTarget(was); undo?.(); } await rest(); }
    for (const m of maps) { if (R.properties.get(m).__version !== m.version) try { R.initTexture(m); } catch {} await rest(); }
    if (!lite) { // 形狀資料也先送上顯示卡，不然全擠在第一次畫的那一格：拿一點大的畫布、最簡單的材質各畫一次。手機不做，看不到的東西送上去白佔記憶體
      const dot = new T.WebGLRenderTarget(1, 1), look = new T.OrthographicCamera(), stage = new T.Scene(), flat9 = new T.MeshBasicMaterial(), did = new Set(), geo = []; look.layers.enableAll(); stage.matrixWorldAutoUpdate = false; stage.overrideMaterial = flat9;
      scene.traverse(o => { if (o.isMesh && o.geometry?.attributes.position && !did.has(o.geometry) && !Object.hasOwn(o, 'onBeforeRender')) { did.add(o.geometry); geo.push(o); } });
      for (const o of geo) { const was = [R.getRenderTarget(), o.visible, o.frustumCulled]; stage.children = [o]; o.visible = true; o.frustumCulled = false; R.setRenderTarget(dot); try { R.render(stage, look); } catch {} finally { [, o.visible, o.frustumCulled] = was; R.setRenderTarget(was[0]); } await rest(); }
      stage.children = []; dot.dispose(); flat9.dispose();
    }
    await Promise.race([Promise.all(wait), new Promise(r => setTimeout(r, 3000))]); return [l.length, maps.size];
  }
  let primed = null, primed2 = null;

  // ── 換成那班車的客室 ──
  // 這一頁的客室照路線的代表車蓋，但台鐵同一座月台什麼車都停，機捷還有直達車。車進站前先換好，走進去、開出站接到本車的畫面才會是同一節車廂。
  // 蓋過的留著，兩款輪流來不用重蓋。line 是這班車的行程從哪條路線起算，跟本車那一頁用同一個算法挑車款
  const fleet = line.fleet39, hull = () => inside.children.filter(o => o.isGroup)[2], rooms = new Map(), seats = globalThis.passengerCar78;
  let wears = { unit: fleet?.id, stock: window.trip23?.stock || null }, changing = null;
  const LOCAL = { 'tra-yilan': 'emu900', 'tra-liujia': 'emu500', 'tra-neiwan': 'dr1000', 'tra-pingxi': 'dr1000', 'tra-shenao': 'dr1000', 'tra-jiji': 'dr1000' }; // 區間車跟著路線走的那幾條，其餘是 EMU800（同車包的代表車）
  async function kindOf(k, from) {
    if (trains.pool) { const id = trains.pool.get(k)?.model?.id, two = id && { 'tymc-A': id === 'airportexpress' ? 'tymc-express' : 'tymc-commuter', 'krtc-C': id === 'citadis' ? 'klrt-citadis' : 'klrt-urbos3' }[line.id.slice(0, -2)]; return two ? { unit: two, stock: null } : null; }
    const run = trains.state?.map?.get(k)?.run, group = from?.replace(/-[ab]$/, ''); if (!run || !/^tra-/.test(group)) return null;
    const { stockOf } = await import(new URL('../../../tra/runtime/trip/stock.mjs', import.meta.url)), stock = stockOf(run, group); return { unit: stock?.unit || LOCAL[group] || 'emu800', stock, group };
  }
  // 車上的標示寫這個名字，換了車款要一起換
  const TITLE = { emu3000: '台鐵 EMU3000', temu2000: '普悠瑪', temu1000: '太魯閣', 'pp-e1000': '推拉式自強號', dr3100: '台鐵 DR3100', 'e200-chukuang': '莒光號（E200 機車＋客車）', dr1000: '台鐵 DR1000', emu500: '台鐵 EMU500', emu700: '台鐵 EMU700', emu800: '台鐵 EMU800', emu900: '台鐵 EMU900', 'tymc-express': '桃園機捷 直達車', 'tymc-commuter': '桃園機捷 普通車' };
  async function wear(s) {
    while (changing) await changing; if (!s?.unit || !fleet || phase !== 'off' || s.unit === wears.unit && s.stock?.salon === wears.stock?.salon) return;
    await (changing = (async () => {
      const h = hull(); window.RideSalon?.leave?.(); window.RideBoards?.leave?.(); rooms.set(wears.unit, { kids: [...h.children], info: line.salonInfo39 }); h.clear(); if (lite) for (const o of rooms.get(wears.unit).kids) o.traverse(o => o.geometry?.dispose());
      const was = rooms.get(s.unit); fleet.id = line.salon39 = s.unit; fleet.name = TITLE[s.unit] || fleet.name; line.salonInfo39 = was?.info || null; if (was) h.add(...was.kids); if (window.trip23) window.trip23.stock = s.stock;
      globalThis.passengerCar78 = s.stock?.salon ? () => { window.RailCrowd135.seats135([]); return s.stock.coach.table(s.stock.salon, s.group); } : seats; wears = s;
      home = lit9 = primed = crowd = crowdOf = null; await window.ride.sample(1, 'salon'); await window.ride.sample(1, 'front');
    })().catch(e => console.warn('[車廂] 換車款', e)).finally(() => { changing = null; }));
  }
  // 平常這組場景是藏起來的，連燈都關著，照那個樣子編譯等於沒做：先擺成坐在車裡的樣子。車上的人也先叫出來一次
  let lit9 = null; const dress = () => { const was = lit9?.map(([o]) => o.visible); lit9?.forEach(([o, v]) => { o.visible = v; }); return () => lit9?.forEach(([o], i) => { o.visible = was[i]; }); };
  // 客室兩端的自動門跟車廂是同一塊模型，平常關著。先找出門板是哪些點，走過去的時候往旁邊滑進牆裡
  let slabs = [], wall = 0, rear = null; // wall：內裝最外側離中線多遠。rear：內裝只蓋到平常站的位置後面幾公尺，後端是開口的車款，開口在哪裡
  async function leaves() {
    slabs = []; wall = 0; rear = null; if (!home) return; const all = [], nap = () => new Promise(r => setTimeout(r, 12)); inside.updateMatrixWorld(true);
    for (const c of inside.children) if (c.name !== '人物') c.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry?.attributes.position?.array?.length) all.push(o); });
    const rc = new T.Raycaster(), kept = new Map(); rc.camera = N; rc.far = 24;
    const pts = o => { let w = kept.get(o); if (!w) { const a = o.geometry.attributes.position, v = V(); w = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).toArray(w, i * 3); kept.set(o, w); } return w; };
    const tris = (o, f) => { const x = o.geometry.index?.array, n = x ? x.length : o.geometry.attributes.position.count; for (let i = 0; i + 2 < n; i += 3) x ? f(x[i], x[i + 1], x[i + 2]) : f(i, i + 1, i + 2); };
    const room9 = new Set(), wide9 = [], tail = []; hull()?.traverse(o => room9.add(o)); for (const o of all) { const w = pts(o); for (let i = 0; i < w.length; i += 3) if (Math.abs(w[i]) > 1 && w[i + 1] > FLOOR + .1 && w[i + 1] < FLOOR + 2.1) { wide9.push(Math.abs(w[i])); if (room9.has(o)) tail.push(w[i + 2]); } } wall = wide9.sort((a, b) => b - a)[8] || 0; const end9 = tail.sort((a, b) => b - a)[8]; await nap(); // 每款車都有一兩個落單的點在兩公尺外，不算
    const found = []; for (const w of [-1, 1]) { rc.set(V().set(0, FLOOR + .5, home.p.z), V().set(0, 0, w)); const l = rc.intersectObjects(all, false); if (w > 0 && end9 > home.p.z && !l.some(h => room9.has(h.object))) rear = end9; // 駕駛室也在這個場景裡，只看客室 
      found.push(...l); await nap(); }
    for (const { object: o, point: { z }, face } of found) {
      if (slabs.some(s => Math.abs(s.z - z) < .15)) continue; const w = pts(o), id = i => [0, 1, 2].map(k => Math.round(w[i * 3 + k] * 500)).join(), at = new Map(), flat = i => Math.abs(w[i * 3 + 2] - z) < .012;
      tris(o, (a, b, c) => { if (flat(a) && flat(b) && flat(c)) { const t = [a, b, c].map(i => [i, id(i)]); for (const [, k] of t) (at.get(k) || at.set(k, []).get(k)).push(t); } });
      const box = [9, -9, -9], did = new Set(), todo = [id(face.a)]; while (todo.length) { const k = todo.pop(); if (did.has(k)) continue; did.add(k); for (const t of at.get(k) || []) for (const [i, j] of t) { box[0] = Math.min(box[0], w[i * 3]); box[1] = Math.max(box[1], w[i * 3]); box[2] = Math.max(box[2], w[i * 3 + 1]); if (!did.has(j)) todo.push(j); } }
      await nap(); const [x0, x1, top] = box, wide = x1 - x0; if (!(wide > .4 && wide < 1.3 && top > FLOOR + 1.5 && top < FLOOR + 2.2)) continue; // 不像一扇門
      const parts = []; for (const m of all) {
        const p = pts(m), set = new Set(), into = i => p[i * 3] > x0 - .015 && p[i * 3] < x1 + .015 && p[i * 3 + 1] < top + .015 && Math.abs(p[i * 3 + 2] - z) < .16; const key = i => [0, 1, 2].map(k => Math.round(p[i * 3 + k] * 500)).join(), all9 = [], held = new Set();
        tris(m, (a, b, c) => { const n = into(a) + into(b) + into(c); if (n === 3) all9.push([a, b, c].map(i => [i, key(i)])); else if (n) for (const i of [a, b, c]) held.add(key(i)); }); if (!all9.length) continue;
        for (let more = true; more;) { more = false; for (const t of all9) { const n = t.filter(([, k]) => held.has(k)).length; if (n && n < 3) { more = true; for (const [, k] of t) held.add(k); } } } // 整個零件都在門洞裡的才跟著門走，門邊座椅伸進來的不算
        for (const t of all9) if (!held.has(t[0][1])) for (const [i] of t) set.add(i); if (!set.size) continue;
        const l = [...set], a = m.geometry.attributes.position, was = l.map(i => [a.getX(i), a.getY(i), a.getZ(i), p[i * 3]]), ax = V().set(1, 0, 0).applyMatrix3(new T.Matrix3().setFromMatrix4(M().copy(m.matrixWorld).invert())), lo = Math.min(...l), hi = Math.max(...l);
        parts.push(k => { l.forEach((i, n) => { const [x, y, z, w] = was[n], d = Math.min(k * wide, Math.max(0, x1 - w)); a.setXYZ(i, x + ax.x * d, y + ax.y * d, z + ax.z * d); }); if (a.updateRanges.length > 40) a.clearUpdateRanges(); a.addUpdateRange(lo * 3, (hi - lo + 1) * 3); a.needsUpdate = true; });
      }
      slabs.push({ z, k: 0, wide, parts, set(k) { if (k !== this.k) { this.k = k; const e = ease(k); for (const f of parts) f(e); } } }); await nap();
    }
  }
  // 走在門廳與走道上的時候，快到門前打開，過去了再關上
  function slide(dt) { for (const s of slabs) { const near9 = path?.way?.far && (s.z - path.way.at(0).z) * (s.z - path.way.at(path.way.L).z) < 0 && Math.abs(eye.position.z - s.z) < 1.7; s.set(clamp(s.k + (near9 ? dt / .55 : -dt / .7))); } }
  const prime = () => primed ??= (async () => {
    if (home && phase === 'off') { eye.position.copy(home.p); eye.quaternion.copy(home.q); eye.updateMatrixWorld(); riders({ t: line, st: { ...window.ride.state, t: line.duration, s: line.length } }, window.lean90.camera); for (const o of inside.children) if (o.name === '人物') { lit9?.push([o, true]); o.visible = false; } }
    const h = hull(), was = h.visible; h.visible = true; try { window.RideSalon?.early?.(inside); window.RideBoards?.early?.(inside); } finally { h.visible = was; } // 內裝細修先掛好：不然會擠在走進車門的那一格，門上的飾條也趕不上找門板
    await leaves().catch(e => console.warn('[車廂] 隔間門', e)); return warm(inside, N, null, dress);
  })();
  return {
    // 換成 k 那班車的客室；like：換成跟本車那一頁一樣的
    fit: async (k, from, legs) => { await wear(await kindOf(k, from)); if (legs9?.key !== k) legs9 = legs ? { key: k, train: k, legs } : null; }, like: w => { const s = w.trip23?.stock || null; return wear({ unit: w.core90?.trip?.fleet39?.id, stock: s, group: w.trip23?.line }); }, get wears() { return wears.stock?.salon || wears.unit; }, get slabs() { return slabs; },
    // 車廂備好；world：連車廂開進站時看得到的隧道也備好
    ready: async world => { while (changing) await changing; return Promise.all([prime(), world && (primed2 ??= warm(window.lean90.scene, window.lean90.camera, film() || null))]); },
    get phase() { return phase; }, get inside() { return !!shut || phase === 'in' || phase === 'out' || phase === 'ride' || phase === 'near'; }, get on() { return phase !== 'off'; }, scene: inside, eye, N, draw, drawn, behind, frame, get rear() { return rear; }, stop, mine: (s, c) => phase !== 'off' && inView && s === inside && c === N,
    get shift() { return fix?.shift ?? 0; }, get weight() { return weight; }, get gate() { return gate; }, get spot() { return footing(); }, get moved() { return !!run; }, get car() { return last; }, 
    // 車已經開出這一站，兩邊的畫面一樣了：可以換成本車自己畫
    get clear() { return solo ? !!run && weight === 0 && (Math.abs(far9 - end.s) > end.cap + 22 || last.t !== run.t) : phase === 'ride' && !!run && weight === 0 && head === clock && !!hold && (Math.abs(hold.at - end.s) > end.cap + 22 || last.t !== run.t); },
    // 停妥、對準車門了，可以走出去
    get docked() { return phase === 'near' && at9; },
    // 交給車包的車內更新：門開多少、哪一側
    state(st) { if (phase === 'off' || !last) { if (st.view === 'salon') home = { p: N.position.clone(), q: N.quaternion.clone(), fov: N.fov, aspect: innerWidth / innerHeight }; look9 = st.view === 'salon' && !lit9; return st; } turn(true); return { ...st, view: 'salon', door: doorAt }; },
    after() { if (look9) { look9 = false; lit9 = []; inside.traverse(o => { if (o.name !== '人物') lit9.push([o, o.visible]); }); } turn(false); }, turn,
    // 上車：k 是哪一班，s 是人要走的那扇門
    enter(k, s) {
      const c = trains.list.find(c => c.key === k), g = home && c && trains.gate(k, s); if (!g || phase !== 'off') return false; meet(k, g.s); if (!berth9(k, c, g)) return false;
      car = last = fix = run = path = null; key = k; rewind(); doorAt = c.open; phase = 'show'; want = 1; show = 0; shut = null; room(false); return true;
    },
    // w 是已經備好、對到這一刻的本車：從這裡起照它的時刻走
    attach(w) { const was = car, old = last; w.RideWalk?.put(footing()); car = { w }; last = null; const b = read(); if (!b) { car = was; return false; } if (old) blend = { t: 0, np: old.np, nq: old.nq, fov: old.fov }; rewind(); recall(b); fix = null; return true; },
    unlink() { want = 0; },
    // 不用走完，直接站到車廂裡
    land() { if (phase === 'in') path.d = path.way.L; },
    over, carry,
    // 在車上：從本車接手畫面。k 是月台上看到的同一班車，還沒出現就先不給
    take(w, k) { car = { w }; last = null; key = k ?? null; const b = read(); if (!b) { car = key = null; return false; } gates = window.RideWindow.doors(inside, { position: b.np }, b.side); fix = run = path = null; rewind(); doorAt = b.door; phase = 'near'; show = want = 1; weight = 0; at9 = false; shut = null; young = 2; return true; },
    set key(k) { if (phase === 'near' && !key) key = k; }, get key() { return key; },
    // 沒有本車那一頁，直接坐回停著的那班車裡：k 是哪一班，s 是剛才在月台的哪個位置，look 是看著的方向，since 是那時候車停妥幾秒了
    sit(k, s, look, since = 1) {
      const c = trains.list.find(c => c.key === k), g = home && c?.open > .5 && trains.gate(k, s); if (!g || phase !== 'off' || !berth9(k, c, g)) return false;
      car = last = fix = run = path = null; key = k; facing = look && new T.Quaternion().fromArray(look); sat = { since, at: performance.now() }; rewind(); doorAt = c.open; phase = 'near'; show = want = 1; shut = null; return true;
    },
    // 走出車門。me 已經擺在門外
    leave() { if (phase !== 'near' && (phase !== 'ride' || run) || !last || !fix) return false; phase = 'out'; run = null; me.held = true; path = { p: V().copy(last.np), q: Q().copy(last.nq), fov: last.fov, d: 0, v: 0, way: null, near: null }; return true; }
  };
}
