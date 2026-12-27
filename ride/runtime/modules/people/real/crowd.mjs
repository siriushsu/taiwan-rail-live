// 月台上的人：走進月台、等車、坐著、滑手機、聊天，車停妥後先下後上，下車的人走出去。每個人各自照一段「劇本」（產生器）走。
// 座標沿用月台視角：s 沿線、j 離本線月台邊；way 1 面向本線、-1 面向另一側。
import { lamp, createPeople, outfit, WOMEN, MEN, KIDS } from './people.mjs';
import { createSelf } from './self.mjs';
import { createCats } from './cat.mjs';
import { createProps } from './guest.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], mix = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
const OLD = /^(platform-st6-people|platform-st6-feet|月台旅客135|月台候車示意)$/;

export async function createCrowd({ T, kind, scene, world, spot, end, grid, route, me, trains, doorsOf, camera, lite = false, guest = null, cats: strays = [], glow = 0, up: hall = null }) {
  lamp.value = glow;
  const metro = kind === 'metro', [K, C] = await Promise.all([createPeople(T, { lite }), createCats(T, { lite })]), props = createProps(T);
  const women = mix(WOMEN).slice(0, lite ? 5 : 9), men = mix(MEN).slice(0, lite ? 5 : 9), cast = [...women, ...men, ...mix(KIDS).slice(0, lite ? 1 : 2)];
  await Promise.all(cast.map(id => K.look(id)));
  const CAP = lite ? (metro ? 20 : 9) : (metro ? 44 : 14), full = metro ? (lite ? 11 : 24) : lite ? 5 : 7;
  const list = [], cats = [], tracks = new Map(), root = new T.Group(); root.name = '月台人物'; scene.add(root);
  const v = new T.Vector3(), sphere = new T.Sphere(), view = new T.Frustum(), proj = new T.Matrix4();

  // ── 接觸陰影 ──
  const blob = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 2, 32, 32, 31); a.addColorStop(0, 'rgba(0,0,0,.62)'); a.addColorStop(.45, 'rgba(0,0,0,.3)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64);
    const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), CAP + 12); m.name = '人影'; m.frustumCulled = false; m.renderOrder = 2; m.count = 0; root.add(m); return m;
  })(), mat = new T.Matrix4();

  // ── 方向換算 ──
  const angle = (s, ds, dj) => { const q = spot(s); return Math.atan2(-q.n * ds + end.side * q.c * dj, -q.c * ds - end.side * q.n * dj); };
  const edge = (s, way, d) => way > 0 ? d : grid.width(s) - d;
  const toward = (p, s, j) => { const l = Math.hypot(s - p.s, j - p.j) || 1; return angle(p.s, (s - p.s) / l, (j - p.j) / l); };
  const ends = () => { const out = []; for (const k of [-1, 1]) for (let R = Math.min(grid.reach, k * (k > 0 ? grid.ends[1] : grid.ends[0])), r = R - .5; r > R - 6; r -= .5) { const j = [...Array(20)].map((_, i) => grid.width(k * r) * (i + .5) / 20).filter(j => grid.free(k * r, j)); if (j.length) { out.push([k * r, j[j.length >> 1]]); break; } } return out; };
  // 站廳：人從閘門進出，搭手扶梯上下。lv 1 是站廳那一層
  const N9 = hall?.nodes, at9 = lv => N9?.[lv].hall || lv < 0 && hall.under || hall.tier?.[lv - 1] || hall, top9 = N9 ? hall.main : hall?.tier?.length || 1, G = p => N9 && p.lv ? N9[p.lv].grid : p.lv < 0 ? hall.deck : p.lv ? at9(p.lv).grid : grid, floor = p => N9 ? N9[p.lv || 0].y : p.lv < 0 ? hall.under.base : p.lv ? (at9(p.lv).base || 0) + at9(p.lv).floor : 0, put = (p, h, out) => (p.lv ? hall.world : world)(p.s, p.j, h, out);
  const up = grid.stair, gates = up ? [up.foot] : ends();
  const seen = (s, j) => { world(s, j, .9, v); sphere.set(v, 1.1); return view.intersectsSphere(sphere) && v.distanceTo(camera().position) < 70; };
  // 有人坐著看風景時，不站在他正前方擋住
  const blocks = (s, j) => { if (!me.seat && !me.still) return false; const c = camera(), f = c.getWorldDirection(new T.Vector3()); world(s, j, 1, v).sub(c.position); const d = Math.hypot(v.x, v.z); return d < 3.8 && (v.x * f.x + v.z * f.z) / d / Math.hypot(f.x, f.z) > .8; };
  const spotFree = (s, j, gap = .7) => !blocks(s, j) && !list.some(p => !p.inside && Math.hypot(p.s - s, p.j - j) < gap || p.goal && Math.hypot(p.goal[0] - s, p.goal[1] - j) < gap) && (me.lv || Math.hypot(me.s - s, me.j - j) > 1.3);

  // ── 一個人 ──
  let busy = false;
  async function build(id, wear, size) { return K.make(id, size ?? (id[0] === 'k' ? rnd(.94, 1.04) : rnd(.97, 1.03)), wear ?? outfit(id)); }
  function add(P, s, j, rot = 0) {
    const p = { P, s, j, y: 0, rot, v: 0, fade: 0, want: 1, brisk: rnd(.86, 1.12), look: 0, lookT: 0, seed: Math.random() * 99, n: list.length, wind: 0 };
    p.walk = pick(P.sex === 'f' ? ['walk_neutral_01', 'walk_neutral_02'] : ['walk_neutral_01', 'walk_neutral_01', 'walk_neutral_02']);
    const c = K.clips.get(P.sex + '_' + p.walk); p.natural = c.stride * (P.look.leg / c.leg) * P.size / c.dur;
    P.fade9(0); if (!P.clip) P.play('idle_neutral_01', { at: -1 }); root.add(P.mesh); list.push(p); return p;
  }
  function remove(p) { const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); if (p.fone) p.fone.removeFromParent(); p.P.cat?.dispose(); p.P.dispose(); if (p.seat) p.seat.by = null; if (p.mate) p.mate.mate = null; }
  const play = (p, name, o) => { if (p.P.name !== name || o?.at != null) p.P.play(name, o); p.fone && (p.fone.want = name === 'cell_phone_textmessage' ? 1 : 0); };

  // ── 走路：照路徑走，靠近別人就側身讓開 ──
  function* go(p, path, { raw = false, pace = 1, until = null } = {}) {
    let stuck = 0; const target = path[path.length - 1]; p.goal = target; path = [...path];
    if (p.P.name !== p.walk) play(p, p.walk, { fade: .35, at: rnd(0, 1) }); p.moving = true;
    while (path.length) {
      const dt = yield; if (until?.()) break;
      let q = path[0], ds = q[0] - p.s, dj = q[1] - p.j, d = Math.hypot(ds, dj), left = d; for (let i = 1; i < path.length; i++) left += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      if (path.length > 1 && d < .35) { path.shift(); continue; }
      if (path.length === 1 && d < (raw ? .06 : .12)) break;
      ds /= d; dj /= d; let ps = 0, pj = 0, slow = 1;
      if (!p.boarding) for (const o of [...list, me]) {
        if (o === p || o.inside || o.seat || (o.lv || 0) !== (p.lv || 0) || o.ride) continue; const a = p.s - o.s, b = p.j - o.j, r = Math.hypot(a, b), R = o === me ? 1.25 : .82; if (r > R + .5 || r < .001) continue;
        const ahead = -(a * ds + b * dj) / r; if (ahead < -.2) continue;
        const f = clamp((R + .5 - r) / .9), side = Math.sign(a * -dj + b * ds) || (p.seed > 50 ? 1 : -1); ps += -dj * side * f * 1.3 * Math.max(0, ahead) + a / r * clamp((R - r) / .5) * .8; pj += ds * side * f * 1.3 * Math.max(0, ahead) + b / r * clamp((R - r) / .5) * .8; if (ahead > .6 && r < .75) slow = Math.min(slow, .45);
      }
      let ms = ds + ps, mj = dj + pj; const ml = Math.hypot(ms, mj) || 1; ms /= ml; mj /= ml;
      const top = p.natural * p.brisk * pace * slow * Math.min(1, .35 + left * .9); p.v += clamp(top - p.v, -dt * 2.4, dt * 1.7);
      const want = angle(p.s, ms, mj), turn = wrap(want - p.rot); p.rot += clamp(turn, -dt * 3.6, dt * 3.6); const step = p.v * dt * clamp(1.25 - Math.abs(turn) * .55, .15, 1), s = p.s + ms * step, j = p.j + mj * step;
      const { free } = G(p); if (raw || free(s, j)) { p.s = s; p.j = j; stuck = 0; } else if (free(s, p.j)) { p.s = s; stuck += dt * .5; } else if (free(p.s, j)) { p.j = j; stuck += dt * .5; } else { if (!free(p.s, p.j)) { p.s += ds * step; p.j += dj * step; } stuck += dt; }
      if (slow < 1) stuck += dt * .3; p.moved = step;
      if (stuck > 1.6 && !raw) { stuck = 0; const r = route([p.s, p.j], target, G(p)); if (r && !p.again) { p.again = 1; path = [...r]; } else break; }
    }
    p.again = 0; p.goal = null; p.moving = false; p.v = 0;
  }
  function* travel(p, s, j, o) { while (busy) yield; busy = true; const path = G(p).free(p.s, p.j) || !p.entered ? route([p.s, p.j], [s, j], G(p)) : [[s, j]]; p.entered = true; if (path) yield* go(p, path, o); }
  // 手扶梯：站著不動，前一個人走遠一點才踏上去；沒有手扶梯的方向走樓梯
  function* lift(p, link, rising) {
    const path = link.path(rising), a = path[0], b = path.at(-1); p.y = floor(p);
    while (list.some(o => o !== p && o.ride === link && o.rising === rising && Math.hypot(o.s - a[0], o.j - a[1]) < .75)) { if (p.P.name !== 'idle_neutral_01') play(p, 'idle_neutral_01', { at: -1, fade: .3 }); yield; }
    if (hall.below || hall.lid) p.P.mesh.traverse(o => { o.renderOrder = -3; }); // 在樓梯口底下的人要跟著站廳先畫
    p.ride = link; p.rising = rising; p.boarding = true; const walk = !!a.walk; if (!walk) play(p, p.mood === 'phone' ? 'cell_phone_textmessage' : 'idle_neutral_01', { at: -1, fade: .4 });
    for (const q of path) for (;;) { const dt = yield, ds = q[0] - p.s, dj = q[1] - p.j, d = Math.hypot(ds, dj), step = (walk ? p.natural * .7 : hall.pace) * dt; if (d <= step) { p.s = q[0]; p.j = q[1]; p.y = q.y; break; } p.s += ds / d * step; p.j += dj / d * step; p.y += (q.y - p.y) * step / d; if (walk) p.moved = step; const w = wrap(angle(p.s, ds / d, dj / d) - p.rot); p.rot += clamp(w, -dt * 3, dt * 3); }
    p.ride = null; p.boarding = false; p.lv = N9 ? rising ? link.hi : link.lo : (p.lv || 0) + (rising ? 1 : -1); p.y = floor(p); if (!p.lv) p.P.mesh.traverse(o => { o.renderOrder = 0; });
  }
  const lifts = (rising, s, lv) => N9 ? hall.edges.filter(k => k.has(rising) && (rising ? k.lo === (lv || 0) && hall.hops(k.hi, top9) < hall.hops(k.lo, top9) : lv == null ? !k.lo : k.hi === lv && hall.hops(k.lo, 0) < hall.hops(lv, 0))).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s)) : lifts9(rising, s, lv);
  const lifts9 = (rising, s, lv = rising ? 0 : 1) => hall && lv + rising <= top9 ? at9(lv + rising).links.filter(k => !k.two && k.has(rising)).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s)) : [];
  const thru = (w, a, b = 0) => w.thru ? w.thru(a, b) : w.v ? [w.g + b, w.j + w.d * a] : [w.g + w.d * a, w.j + b]; // 閘門通道前後 a 公尺
  const wayOut = (out, s) => { const H = at9(top9), l = H.ways.filter(w => w.out === out && Math.sign(w.g - H.mid) === Math.sign(s - H.mid)); return pick(l.length ? l : H.ways.filter(w => w.out === out)); };
  // 天橋樓梯：一個跟一個走，隔一點距離
  function* climb(p, goingUp) {
    const at = goingUp ? up.base[0] : up.top[0]; if (!goingUp) p.want = 0;
    while (list.some(o => o !== p && o.onStair && Math.abs(o.s - at) < 1.2)) { if (p.P.name !== 'idle_neutral_01') play(p, 'idle_neutral_01', { at: -1, fade: .3 }); yield; }
    p.climb = p.onStair = p.boarding = true; p.want = 1; const x = up.foot[1] + (goingUp ? -.22 : .22) + rnd(-.03, .03); // 上下樓各靠一邊
    yield* go(p, goingUp ? [[up.base[0], x], [up.top[0], x]] : [[up.base[0], x], [up.foot[0], x]], { raw: true, pace: .66 }); p.onStair = false; if (!goingUp) { p.climb = p.boarding = false; p.y = 0; }
  }
  // 轉身：小角度直接帶過去，大角度踏步轉
  function* face(p, rot, quick = false) {
    const a = wrap(rot - p.rot);
    if (Math.abs(a) < .55 || quick) { if (p.P.clip.stride) play(p, 'idle_neutral_01', { fade: .4, at: -1 }); let t = 0; const from = p.rot, T0 = .35 + Math.abs(a) * .5; while (t < T0) { t += yield; const k = clamp(t / T0); p.rot = from + a * k * k * (3 - 2 * k); } return; }
    p.P.play(a > 0 ? 'turn_left_90' : 'turn_right_90', { loop: false, fade: .25, rate: 1.35 }); const from = p.rot, total = a > 0 ? 1.571 : -1.571; p.fone && (p.fone.want = 0);
    while (!p.P.over) { yield; p.rot = from + p.P.turned / total * a; } p.rot = from + a; const r = p.P.root, x = r[0] * p.P.size, z = r[2] * p.P.size, c = Math.cos(p.rot), n = Math.sin(p.rot);
    if (Math.hypot(x, z) > .01) { nudge(p, x * c + z * n, z * c - x * n); p.P.rebase(-r[0], -r[2]); } play(p, 'idle_neutral_01', { fade: .35, at: -1 }); if (Math.hypot(x, z) > .01) p.P.rebase(r[0] * 0, r[2] * 0);
  }
  // 世界方向的小位移換成月台座標
  function nudge(p, x, z) { const q = spot(p.s); p.s += -x * q.n - z * q.c; p.j += (x * q.c - z * q.n) * end.side; }
  function* rest(p, sec, stop) { while (sec > 0 && !stop?.()) sec -= yield; }

  // ── 坐下、起身 ──
  // 小孩腿短：臀部抬到椅面高度、坐前面一點，腳懸空
  const perch = (p, seat) => p.P.look.id[0] === 'k' ? [(seat.y + .07 - K.hip(p.P.look, K.clips.get(p.P.sex + '_sit_chair_idle_neutral_01'), 0) * p.P.size) / p.P.size, .08] : [0, 0];
  function* sit(p, seat) {
    const w = seat.way, [lift, fore] = perch(p, seat), back = .455 * p.P.size * (p.P.look.leg / .82) + fore;
    yield* go(p, [[seat.s, seat.j - w * back]], { raw: true, pace: .8 }); yield* face(p, angle(p.s, 0, -w)); p.s = seat.s; p.j = seat.j - w * back; p.rot = angle(p.s, 0, -w);
    p.P.play('sit_down_chair_01', { loop: false, fade: .3, rate: 1.25 }); while (!p.P.over) { yield; const k = clamp(p.P.t / p.P.clip.dur); p.y = .03 * k; p.P.drop = lift * k; } settle(p, seat);
  }
  function settle(p, seat) { const w = seat.way, r = p.P.clip && p.P.name === 'sit_down_chair_01' ? p.P.root[2] : 0; const [lift, fore] = perch(p, seat); p.s = seat.s; p.j = seat.j - w * fore; p.rot = angle(p.s, 0, -w); p.y = floor(p) + .03; p.P.drop = lift; p.P.play('sit_chair_idle_neutral_01', { at: -1, fade: r ? .5 : 0 }); if (r) p.P.rebase(0, -r); p.seat = seat; seat.by = p; }
  function* rise(p) { const seat = p.seat, lift = p.P.drop; p.P.play('sit_stand_up_chair_01', { loop: false, fade: .4, rate: 1.3 }); while (!p.P.over) { yield; const k = 1 - clamp(p.P.t / p.P.clip.dur); p.y = .03 * k; p.P.drop = lift * k; } p.P.drop = 0; const r = p.P.root[2]; p.y = 0; nudge(p, Math.sin(p.rot) * r * p.P.size, Math.cos(p.rot) * r * p.P.size); p.P.play('idle_neutral_01', { at: -1, fade: .35 }); p.P.rebase(0, -r); p.seat = null; seat.by = null; }

  // ── 等車 ──
  function* linger(p) {
    if (p.seat) { if (p.mood === 'phone' || Math.random() < .5) p.P.play(Math.random() < .3 ? 'sit_chair_idle_look_around' : 'sit_chair_idle_neutral_01', { at: -1, fade: .8 }); yield* rest(p, rnd(9, 20), () => p.called || p.leave); return; }
    if (p.mate && !p.mate.moving && !p.moving && Math.hypot(p.mate.s - p.s, p.mate.j - p.j) < 1.3) {
      yield* face(p, toward(p, p.mate.s, p.mate.j) + rnd(-.15, .15), true); const mine = Math.floor((p.seed + clock9) / 6.5) % 2 === (p.lead ? 0 : 1);
      p.P.play(mine ? pick(['gestic_talk_neutral_01', 'gestic_talk_relaxed_01']) : pick(['gestic_listen_neutral_01', 'gestic_listen_relaxed_01']), { at: -1, fade: .7 }); yield* rest(p, rnd(5, 8), () => p.called); return;
    }
    if (p.P.guest) { yield* rest(p, rnd(12, 30)); return; }
    const c = p.mood === 'phone' && Math.random() < .85 ? 'cell_phone_textmessage' : p.mood === 'music' && Math.random() < .7 ? 'headphones_idle' : pick(['idle_neutral_01', 'idle_neutral_02', 'idle_waiting_01', 'idle_look_around_01', 'idle_look_around_02', 'idle_shake_leg_01', p.P.sex === 'f' ? 'idle_touch_hair_01' : 'idle_neutral_04']);
    play(p, c, { at: -1, fade: .8 }); yield* rest(p, c === 'cell_phone_textmessage' ? rnd(18, 45) : rnd(8, 18), () => p.called);
    if (!p.called && Math.random() < .12) { const s = p.s + rnd(-2.5, 2.5), j = p.j + rnd(-.3, .3); if (grid.free(s, j) && spotFree(s, j, 1)) { yield* travel(p, s, j, { pace: .75 }); yield* face(p, angle(p.s, rnd(-.3, .3), -p.way)); } }
  }
  function* passenger(p, seeded) {
    if (!seeded) {
      const [s, j] = p.place; yield* travel(p, s, j); if (p.wish) { if (!p.wish.by || p.wish.by === p) yield* sit(p, p.wish); p.wish = null; } else yield* face(p, angle(p.s, rnd(-.35, .35), -p.way));
    } else if (p.wish) { settle(p, p.wish); p.wish = null; }
    for (;;) {
      while (!p.called) yield* linger(p);
      if (p.seat) { yield* rest(p, rnd(0, 1.5)); yield* rise(p); }
      const on = yield* board(p, p.called); if (on) return; p.called = null; yield* face(p, angle(p.s, rnd(-.3, .3), -p.way));
    }
  }
  function* board(p, tr) {
    const w = tr.side, d = tr.doors.slice().sort((a, b) => Math.abs(a.s - p.s) + a.line * 1.6 - Math.abs(b.s - p.s) - b.line * 1.6)[0]; if (!d) return false; const turn = d.line++, lane = turn % 2 ? 1 : -1, k = Math.floor(turn / 2);
    const s = d.s + lane * (.72 + k * .12), at = metro ? .85 : .7; let j = edge(s, w, at + k * .62); if (!grid.free(s, j)) j = edge(s, w, at + .15);
    if (Math.hypot(s - p.s, j - p.j) > .6) yield* travel(p, s, j, { pace: 1.12, until: () => tr.shut });
    yield* face(p, toward(p, d.s, edge(d.s, w, -.6)), true); play(p, 'idle_waiting_01', { at: -1 });
    while (d.out > 0 || d.next < turn) { if (tr.closing || tr.shut) { d.next = Math.max(d.next, turn + 1); return false; } if (d.next < turn && (d.idle = (d.idle || 0) + (yield)) > 4) { d.next++; d.idle = 0; } else yield; }
    if (tr.closing || tr.shut) { d.next = Math.max(d.next, turn + 1); return false; }
    p.boarding = true; const x = lane * rnd(.12, .3); yield* go(p, [[d.s + x, edge(d.s, w, .15)]], { raw: true }); d.next = Math.max(d.next, turn + 1); d.idle = 0;
    yield* go(p, [[d.s + x, edge(d.s, w, -.95)], [d.s + rnd(-1.6, 1.6), edge(d.s, w, -1.5 - rnd(0, .5))]], { raw: true }); p.inside = tr; yield* face(p, angle(p.s, rnd(-1, 1), w), true); while (!tr.shut) yield; p.want = 0; p.fade = 0; p.gone = true; return true;
  }
  function* alight(p, tr, d, k) {
    p.inside = tr; p.boarding = true; yield* rest(p, .25 + k * rnd(.75, 1)); const w = tr.side, x = rnd(-.28, .28);
    yield* go(p, [[d.s + x, edge(d.s, w, -.5)]], { raw: true }); p.inside = null; yield* go(p, [[d.s + x, edge(d.s, w, metro ? .95 : .75)]], { raw: true }); p.boarding = false; d.out--; yield* leave(p);
  }
  function* leave(p) {
    p.leaving = true; const [el, el2] = lifts(true, p.s);
    if (el) { // 搭手扶梯上去；看得到站廳的時候一路走出閘門
      const k = el2 && Math.random() < .2 ? el2 : el; if (Math.random() < .35) p.mood = 'phone'; yield* travel(p, ...k.foot(true), { pace: 1.05 }); if (Math.hypot(p.s - k.foot(true)[0], p.j - k.foot(true)[1]) < 1.5) { yield* lift(p, k, true); for (let k; p.lv < top9 && (me.lv || me.ride) && (k = lifts(true, p.s, p.lv)[0]);) { yield* travel(p, ...k.foot(true), { pace: 1.05 }); if (Math.hypot(p.s - k.foot(true)[0], p.j - k.foot(true)[1]) > 1.5) break; yield* lift(p, k, true); } if ((me.lv || me.ride) && p.lv === top9 && at9(top9).ways.length) { const w = wayOut(true, p.s); yield* travel(p, ...thru(w, -1.5), { pace: 1.05 }); if (w.thru ? Math.hypot(p.s - w.g, p.j - w.j) < 2.6 : Math.abs((w.v ? p.j - w.j : p.s - w.g)) < 2.6) yield* go(p, [thru(w, -1.2), thru(w, 3.4, rnd(-.4, .4))], { raw: true }); } }
      p.want = 0; while (p.fade > 0) yield; p.gone = true; return;
    }
    const near = gates.slice().sort((a, b) => Math.abs(a[0] - p.s) - Math.abs(b[0] - p.s)), g = near[Math.random() < .7 ? 0 : near.length - 1]; if (Math.random() < .35) p.mood = 'phone';
    yield* travel(p, g[0], clamp(g[1] + rnd(-.8, .8), grid.rim(g[0]) + .1, grid.width(g[0]) - grid.rim(g[0]) - .1), { pace: 1.05 }); if (up && Math.hypot(p.s - up.foot[0], p.j - up.foot[1]) < 1.6) yield* climb(p, true); p.want = 0; while (p.fade > 0) yield; p.gone = true;
  }
  // 彩蛋人物：不上車，偶爾換個地方站
  function* resident(p) { for (;;) { yield* linger(p); if (Math.random() < .45) for (let k = 0; k < 12; k++) { const s = clamp(p.home + rnd(-9, 9), -grid.reach + 2, grid.reach - 2), j = rnd(.9, grid.width(s) - .9); if (!grid.free(s, j) || !spotFree(s, j, 1.4)) continue; yield* travel(p, s, j, { pace: .72 }); p.way = Math.random() < .5 ? 1 : -1; yield* face(p, angle(p.s, rnd(-.6, .6), -p.way)); play(p, 'idle_neutral_01', { at: -1 }); break; } } }

  // ── 站在哪裡等 ──
  function place(way) {
    const doors = metro ? trains.gates(way) : null;
    if (Math.random() < (metro ? .22 : .5)) { const l = mix(grid.list.filter(c => !c.by && c !== me.seat && c !== me.goal && Math.abs(c.s - me.s) + Math.abs(c.j - me.j) > .9 && !list.some(p => p.wish === c) && Math.abs(c.s - me.s) < (metro ? 48 : 30))); if (l.length) { const c = l.find(c => c.way === way) || l[0]; return { s: c.s, j: c.front, seat: c }; } }
    for (let k = 0; k < 40; k++) {
      let s, j; if (doors?.length) { const near = doors.filter(d => Math.abs(d - me.s) < 42 && Math.abs(d) < grid.reach - 1), d = pick(near.length ? near : doors); s = d + pick([-1, 1]) * rnd(.72, .95); j = edge(s, way, .9 + Math.floor(Math.random() * Math.random() * 3.4) * .68 + rnd(-.06, .06)); }
      else { s = clamp(me.s + rnd(-24, 24), 2 - grid.reach, grid.reach - 2); j = edge(s, way, rnd(.75, Math.max(.8, grid.width(s) * .6))); }
      if (grid.free(s, j) && spotFree(s, j, .62)) return { s, j };
    } return null;
  }
  const from = to => { const [el] = lifts(false, to.s); if (el && Math.random() < .7) { const w = me.lv === top9 && at9(top9).ways.length && wayOut(false, el.s + el.dir * 12); return w ? Object.assign(thru(w, 3.2), { el, way: w }) : Object.assign(el.head(false), { el }); } if (up && Math.random() < .55) return [up.top[0], up.foot[1]]; const l = mix(gates).sort((a, b) => Math.abs(a[0] - to.s) - Math.abs(b[0] - to.s)); // 遠的人從看不到的地方進來，不用等一分鐘
    for (let k = 0; k < 14; k++) { const s = to.s + pick([-1, 1]) * rnd(9, 22), j = rnd(.6, grid.width(clamp(s, -grid.reach, grid.reach)) - .6); if (Math.abs(s) < grid.reach - 1 && grid.free(s, j) && !seen(s, j) && Math.hypot(s - me.s, j - me.j) > 6) return [s, j]; } return pick(l.slice(0, 2)); };

  // 優先挑月台上最少的那幾位，同一個人才不會並排出現
  const used = new Map(); let calls = 0;
  function fresh() { const n = id => list.reduce((k, p) => k + (p.P.look.id === id ? 1 : 0), 0) * 100 + 30 / (1 + calls - (used.get(id) ?? -99)); const id = mix(cast).sort((a, b) => n(a) - n(b))[0]; used.set(id, ++calls); return id; }

  let making = 0, round = 0;
  async function come(way, seeded) {
    const to = place(way); if (!to || list.length + making >= CAP) return; making++; const now = round; if (to.seat) to.seat.by ??= { hold: 1 };
    try {
      const P = await build(fresh()); if (now !== round) { P.dispose(); if (to.seat) to.seat.by = null; return; } const at = seeded ? (to.seat ? [to.seat.s, to.seat.front] : [to.s, to.j]) : from(to);
      const p = add(P, at[0], at[1], angle(at[0], seeded ? rnd(-.35, .35) : 0, -way)); p.way = way; p.place = [to.s, to.j]; p.mood = pick(['phone', 'phone', 'phone', 'idle', 'idle', 'idle', 'music']); if (to.seat) { to.seat.by = null; p.wish = to.seat; }
      p.fone = props.phone(); p.fone.visible = false; p.fone.want = p.fone.k = 0; P.mesh.add(p.fone); p.act = passenger(p, seeded); if (up && at[0] === up.top[0]) { const act = p.act; p.climb = true; p.rot = angle(p.s, -1, 0); p.act = (function* () { yield* climb(p, false); yield* act; })(); }
      if (at.el) { const act = p.act, w = at.way; p.lv = w ? top9 : at.el.hi ?? 1; p.y = floor(p); p.rot = w?.v ? angle(p.s, 0, -w.d) : !w && at.el.v ? angle(p.s, 0, -at.el.dir) : angle(p.s, w ? -w.d : -at.el.dir, 0); p.act = (function* () { if (w) { yield* go(p, [thru(w, -1.6)], { raw: true }); for (let k; (N9 ? p.lv !== at.el.hi : p.lv > 1) && (k = lifts(false, p.s, p.lv)[0]);) { yield* travel(p, ...k.head(false)); yield* lift(p, k, false); } yield* travel(p, ...at.el.head(false)); } yield* lift(p, at.el, false); yield* act; })(); }
      // 有時候是兩個人一起來，站著聊天
      if (!to.seat && !at.el && Math.random() < .3 && list.length + making < CAP) for (const k of [-1, 1]) { const s = to.s + k * .78, j = to.j + rnd(-.12, .12); if (!grid.free(s, j) || !spotFree(s, j, .5)) continue; const Q = await build(fresh()); if (now !== round || p.gone) { Q.dispose(); break; } const q = add(Q, seeded ? s : at[0] + .7, seeded ? j : at[1], p.rot); q.way = way; q.place = [s, j]; q.mood = 'idle'; q.mate = p; p.mate = q; p.lead = true; q.seed = p.seed; q.act = passenger(q, seeded); break; }
    } catch (e) { console.warn('[月台] 人物', e); } finally { making--; }
  }
  async function off(tr, d, n) { for (let k = 0; k < n; k++) { if (list.length + making >= CAP) return; d.out++; making++; const now = round; try { const P = await build(fresh()); if (now !== round || tr.closing) { P.dispose(); d.out--; continue; } const p = add(P, d.s + rnd(-.3, .3), edge(d.s, tr.side, -1.3 - k * .3), angle(d.s, 0, tr.side)); p.fade = 1; p.way = tr.side; p.mood = 'idle'; p.act = alight(p, tr, d, k); p.d = d; } catch (e) { d.out--; } finally { making--; } } }

  // ── 列車到站 ──
  // 哪一側的車：貼著本線、貼著月台另一側，或是停在別座月台（不關這座月台的事）
  const sideAt = lat => (lat == null ? 0 : Math.abs(lat) < 1 ? 1 : Math.abs(lat * end.side - 2 * end.d - grid.width(0)) < 1.3 ? -1 : 0), sideOf = t => sideAt(t.lat);
  function doorsAt(t) {
    if (metro) return trains.gates(sideOf(t)).filter(s => Math.abs(s) < grid.reach - .3);
    return (trains.doorsAt?.(t.key) || []).filter(s => Math.abs(s) < grid.reach - .3 && (!up || s < up.foot[0] - .3));
  }
  let clock9 = 0, was = null, quiet = 0, tick = 0, purge = 0;
  function reset() { round++; for (const p of [...list]) if (!p.P.guest && !p.stay) remove(p); for (const s of grid.list) s.by = null; tracks.clear(); }
  function fill(next, clock, seeded) {
    const ours = next.filter(n => n.stop && !n.ends && (metro || trains.latOf?.(n) !== null));
    const sides = metro && sideAt(trains.latOf?.({ own: false })) !== -1 ? [1] : [1, -1]; // 側式月台只有一側靠車
    for (const way of sides) {
      const n = ours.find(n => (metro ? n.own : Math.abs(trains.latOf?.(n) ?? (n.own ? 0 : 9)) < 1) === (way > 0) && n.dep - clock > 8), wait = n ? n.arr - clock : 1e9, H = metro ? 330 : 1500;
      const h = (clock / 3600) % 24, busyHour = metro ? (h >= 7 && h < 9.3 || h >= 17 && h < 19.5 ? 1 : h < 6 || h > 23.4 ? .3 : .68) : 1, want = Math.round(full / (sides.length > 1 ? 2 : 1.4) * busyHour * clamp(1.12 - wait / H, metro ? .25 : .3, 1)), have = list.filter(p => p.way === way && !p.leaving && !p.inside && !p.P.guest && !p.called).length;
      if (seeded) { for (let i = have; i < want; i++) come(way, true); } else if (have + making < want && Math.random() < .5) come(way, false);
    }
  }
  let isle = null;
  function hide() { scene.traverse(o => { if (o.isMesh && (OLD.test(o.name) || OLD.test(o.parent?.name)) && o.layers.mask) o.layers.disableAll(); }); }

  // ── 貓 ──
  function* prowl(c) {
    for (;;) {
      yield* c.nap(rnd(20, 55));
      for (let k = 0; k < 20; k++) { const s = clamp(c.home + rnd(-8, 8), 2 - grid.reach, grid.reach - 2), j = rnd(.7, grid.width(s) - .7); if (!grid.free(s, j) || !spotFree(s, j, 1)) continue; const path = route([c.s, c.j], [s, j]); if (!path) continue; c.pose('walk'); const l = [...path];
        while (l.length) { const dt = yield, ds = l[0][0] - c.s, dj = l[0][1] - c.j, d = Math.hypot(ds, dj); if (d < .12) { l.shift(); continue; } const w = angle(c.s, ds / d, dj / d), a = wrap(w - c.rot); c.rot += clamp(a, -dt * 3.2, dt * 3.2); c.v += (.55 - c.v) * Math.min(1, dt * 3); const step = Math.min(d, c.v * dt * clamp(1.2 - Math.abs(a) * .6, .1, 1)); c.s += ds / d * step; c.j += dj / d * step; c.moved = step; } c.v = 0; break; }
    }
  }
  function cat(o) {
    const form = o.pose || 'sit', c = { s: o.s, j: o.j, home: o.s, rot: angle(o.s, o.ds ?? .3, o.dj ?? -1), coat: o.coat || 'orange', v: 0, moved: 0, old: null, now: C.make(form, o.coat || 'orange', o.size || 1) }; root.add(c.now.mesh); c.now.fade9(1);
    c.pose = f => { if (c.now.pose === f) return; if (c.old) c.old.dispose(); c.old = c.now; c.old.k = 1; c.now = C.make(f, c.coat, o.size || 1); c.now.level = undefined; c.now.fade9(0); c.now.k = 0; root.add(c.now.mesh); };
    c.nap = function* (sec) { const l = mix(['sit', 'loaf', 'nap']).slice(0, 2); c.pose('sit'); yield* rest(c, rnd(6, 14)); for (const f of l) { c.pose(f); yield* rest(c, sec / 2); } }; c.act = prowl(c); c.act.next(); cats.push(c);
  }

  const self = await createSelf({ T, K, root, world, angle, perch, me, facing: () => { const y = (me.yaw + me.turn) * Math.PI / 180; return angle(me.s, Math.sin(y) * end.side, -Math.cos(y)); } });

  // ── 每格 ──
  function frame(dt, clock, rate, next) {
    clock9 += dt; tick++; busy = false; const cam = camera(); view.setFromProjectionMatrix(proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if ((purge -= dt) < 0) { purge = 1.2; hide(); } if (isle?.parent !== scene) isle = scene.children.find(o => /^島式月台/.test(o.name)); if (isle) for (const o of isle.children) if (OLD.test(o.name) && o.layers.mask) o.layers.disableAll(); // 舊的示意乘客一長出來就收掉
    // 時間快轉時先讓人淡出，停下來再重新排
    const jump = was != null && Math.abs(clock - was - dt * Math.max(0, rate)) > 8; was = clock; if (rate > 4 || jump) { quiet = .25; for (const p of list) if (!p.P.guest && !p.stay) p.want = 0; }
    if (quiet > 0) { quiet -= dt; if (quiet <= 0) { reset(); fill(next, clock, true); } }
    else if (tick % 20 === 0) fill(next, clock, false);
    let gust = 0; const passing = [];
    for (const t of trains.list) {
      const at = me.s < t.a ? t.a : me.s > t.b ? t.b : me.s, d = Math.abs(at - me.s); passing.push(t); if (t.v > 3 && d < 25) gust = Math.max(gust, t.v / 25);
      let tr = tracks.get(t.key); if (!tr) tracks.set(t.key, tr = { key: t.key, side: sideOf(t), last: 0 });
      if (t.open > .3 && !tr.doors && quiet <= 0 && sideOf(t)) { // 停在對面月台的車不關這座月台的事
        tr.side = sideOf(t); tr.doors = doorsAt(t).map(s => ({ s, line: 0, next: 0, out: 0 })); const near = tr.doors.slice().sort((a, b) => Math.abs(a.s - me.s) - Math.abs(b.s - me.s)), young = t.open < .99;
        if (young) near.slice(0, metro ? (lite ? 3 : 7) : 5).forEach((d, i) => { const n = metro ? (i < 3 ? 1 + Math.round(Math.random()) : Math.round(Math.random())) : Math.random() < .4 ? 1 : 0; if (n) off(tr, d, n); });
        for (const p of list) if (p.act && p.way === tr.side && !p.leaving && !p.inside && !p.P.guest) p.called = tr;
      }
      if (tr.doors) { if (t.open < tr.last - 1e-4 && t.open < .97) tr.closing = true; if (t.open <= .02 && tr.closing) tr.shut = true; } tr.last = t.open;
    }
    for (const [k, tr] of tracks) if (!trains.list.some(t => t.key === k)) { tr.shut = tr.closing = true; tracks.delete(k); }
    const eye = cam.position; let n = 0;
    for (const p of [...list]) {
      p.moved = 0; p.act?.next(dt); if (p.gone) { remove(p); continue; }
      const P = p.P; p.fade = clamp(p.fade + Math.sign(p.want - p.fade) * dt / .5); if (p.climb) p.y = up.rise(p.s); put(p, p.y, v); P.mesh.position.copy(v); P.mesh.rotation.y = p.rot; const far = v.distanceTo(eye); sphere.set(v, 2); const show = (view.intersectsSphere(sphere) || far < 3) && !(me.out > .3 && Math.hypot(v.x - eye.x, v.z - eye.z) < .85); // 鏡頭退到別人身上時，那個人先不畫
      // 車進站或有人靠近時轉頭看
      let gaze = 0; if (!p.moving && !p.P.arms && !p.lv && !p.ride) { let best = null; for (const t of passing) { if (t.v < 1.5 && t.open < .02 || t.v < .3) continue; const s = clamp(p.s, t.a, t.b), d = Math.abs(s - p.s); if (d < 90 && (!best || d < best[0])) best = [d, t.way > 0 ? t.b : t.a, t]; }
        if (best && (p.mood !== 'phone' || Math.sin(p.seed * 7) > .2)) { const [, s, t] = best, a = wrap(angle(p.s, clamp((s - p.s) / 14, -1, 1) * .95, sideOf(t) > 0 ? -.5 : .5) - p.rot); if (Math.abs(a) < 1.9) gaze = clamp(a, -1.15, 1.15); }
        else if (!best && !p.mate && p.mood !== 'phone') { const m = Math.hypot(me.s - p.s, me.j - p.j); if (m < 2.6 && Math.sin(clock9 * .5 + p.seed) > .75) { const a = wrap(toward(p, me.s, me.j) - p.rot); if (Math.abs(a) < 1.4) gaze = clamp(a, -1, 1); } } }
      if (!P.arms) P.gaze += (gaze - P.gaze) * (1 - Math.exp(-dt * 3.2));
      P.step(dt, p.moved); P.extra?.(dt, p.moved, gust); if (P.cat && passing.length) { const t = passing.find(t => t.v > 2 && Math.abs(clamp(p.s, t.a, t.b) - p.s) < 60); P.cat.eye = t ? .7 * Math.sin(clock9 * .6) : null; }
      const skip = far > 45 ? 4 : far > 22 ? 2 : 1; if (show && ((tick + p.n) % skip === 0 || !p.posed)) { P.pose(); p.posed = true; }
      P.detail(far); P.mesh.visible = show; if (p.fade !== p.shown) { P.fade9(p.fade); p.shown = p.fade; }
      if (p.fone) { p.fone.k += ((p.fone.want && P.fade >= 1 ? 1 : 0) - p.fone.k) * Math.min(1, dt * 8); p.fone.visible = p.fone.k > .5 && far < 30; if (p.fone.visible) props.hold(P, p.fone); }
      if (show && !p.inside && far < 50 && n < blob.instanceMatrix.count) { const r = P.root, z = P.size, c = Math.cos(p.rot), e = Math.sin(p.rot), w = p.seat ? .95 : .72; mat.makeRotationY(p.rot).scale(v.set(w * p.fade, 1, w * p.fade)); put(p, (p.climb || p.ride ? p.y : floor(p)) + .012, v); mat.setPosition(v.x + (r[0] * c + r[2] * e) * z, v.y, v.z + (r[2] * c - r[0] * e) * z); blob.setMatrixAt(n++, mat); }
    }
    for (const c of cats) {
      c.moved = 0; c.act.next(dt); let look = null; for (const t of passing) if (t.v > 1.5) { const s = clamp(c.s, t.a, t.b); if (Math.abs(s - c.s) < 45) { const a = wrap(angle(c.s, clamp((s - c.s) / 6, -1, 1), sideOf(t) > 0 ? -.6 : .6) - c.rot); if (Math.abs(a) < 2) look = a; } }
      for (const o of [c.now, c.old]) if (o) { if (o === c.now) o.k = Math.min(1, (o.k ?? 1) + dt / .35); else o.k -= dt / .35; o.fade9(clamp(o.k)); world(c.s, c.j, c.y || 0, v); o.mesh.position.copy(v); o.mesh.rotation.y = c.rot; o.step(dt, c.moved, look); o.detail(v.distanceTo(eye)); }
      if (c.old && c.old.k <= 0) { c.old.dispose(); c.old = null; } if (n < blob.instanceMatrix.count) { mat.makeRotationY(c.rot).scale(v.set(.3, 1, .46)); world(c.s, c.j, .012, v); mat.setPosition(v); blob.setMatrixAt(n++, mat); }
    }
    const { own } = self; if (self.frame(dt, eye) && n < blob.instanceMatrix.count) { const w = (own.mode === 'sit' ? .95 : .72) * own.k; mat.makeRotationY(own.rot).scale(v.set(w, 1, w)); (me.world || world)(own.s, own.j, (own.base || 0) + .012, v); mat.setPosition(v); blob.setMatrixAt(n++, mat); }
    blob.count = n; blob.instanceMatrix.needsUpdate = true;
  }

  for (const o of strays) { const j = o.j ?? grid.width(o.s) / 2; let at = [o.s, j]; for (let r = 0; r < 4 && !grid.free(...at); r += .25) for (const k of [-1, 1]) for (const e of [-.4, 0, .4]) if (grid.free(o.s + k * r, j + e)) at = [o.s + k * r, j + e]; cat({ ...o, s: at[0], j: at[1] }); }
  if (guest) { const P = await props.guest(guest.kind, K, C); let at = null; for (let k = 0; k < 200 && !at; k++) { const s = guest.s + rnd(-3, 3), j = guest.j != null ? guest.j + rnd(-.5, .5) : rnd(.9, grid.width(s) - .9); if (grid.free(s, j)) at = [s, j]; } at ||= gates[0]; const p = add(P, at[0], at[1], angle(at[0], .2, -(guest.way || 1))); p.home = guest.s; p.way = guest.way || 1; p.mood = 'idle'; p.act = resident(p); }
  // 站廳裡坐著、站著等人的幾位，一直都在
  if (hall) for (const [k, seat] of [...mix(at9(top9).grid.list).slice(0, lite ? 1 : 3).map(c => [1, c]), ...Array(lite ? 1 : 3).fill([0])]) {
    const P = await build(fresh()); let s, j; if (seat) { s = seat.s; j = seat.j; } else for (let n = 0; n < 60; n++) { const g = pick(at9(top9).view); s = g.s + rnd(-3.5, 1) * g.dir; j = at9(top9).jc + rnd(-6, 6); if (at9(top9).grid.free(s, j) && !list.some(p => p.lv && Math.hypot(p.s - s, p.j - j) < 1.5)) break; }
    const p = add(P, s, j, rnd(-3, 3)); p.lv = top9; p.y = floor(p); p.stay = true; p.mood = seat ? 'idle' : 'phone'; p.fone = props.phone(); p.fone.visible = false; p.fone.want = p.fone.k = 0; P.mesh.add(p.fone); p.way = 0;
    if (seat) settle(p, seat); else play(p, pick(['cell_phone_textmessage', 'cell_phone_textmessage', 'idle_waiting_01']), { at: -1 }); p.act = (function* () { for (;;) { if (p.seat) yield* linger(p); else yield* rest(p, 20); } })();
  }
  hide();
  return { frame, list, cats, root, reset, self: self.own, get size() { return list.length; }, fillNow(next, clock) { fill(next, clock, true); } };
}
