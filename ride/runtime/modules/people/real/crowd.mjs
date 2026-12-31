// 月台上的人：走進月台、等車、坐著、滑手機、聊天，車停妥後先下後上，下車的人走出去。每個人各自照一段「劇本」（產生器）走。
// 座標沿用月台視角：s 沿線、j 離本線月台邊；way 1 面向本線、-1 面向另一側。
import { texting } from './hands.mjs';
import { lamp, createPeople, outfit, WOMEN, MEN, KIDS } from './people.mjs';
import { createSelf } from './self.mjs';
import { createCats } from './cat.mjs';
import { createProps } from './guest.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], mix = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
const OLD = /^(platform-st6-(people|feet)|月台候車示意|旅客腳底接觸影|(\S+ )?月台旅客(135)?)$/; // 地下站自己附的那批叫「BL12 月台旅客」

// 人物的模型、動作與貼圖，跟是哪一站無關：頁面一開就能先載，不必等月台蓋好
export async function loadCrowd(T, lite = false) {
  const women = mix(WOMEN).slice(0, lite ? 5 : 9), men = mix(MEN).slice(0, lite ? 5 : 9), cast = [...women, ...men, ...mix(KIDS).slice(0, lite ? 1 : 2)], priority = 'low'; // 讓場景先下載
  const [K, C] = await Promise.all([createPeople(T, { lite, priority }).then(async K => { await Promise.all(cast.map(id => K.look(id))); return K; }), createCats(T, { lite, priority })]); return { K, C, cast };
}

export async function createCrowd({ T, data, kind, scene, world, spot, end, grid, route, clear, me, trains, doorsOf, camera, lite = false, guest = null, cats: strays = [], flow = null, glow = 0, up: hall = null, unseen: open9 = () => false }) {
  lamp.value = glow;
  const metro = kind === 'metro', { K, C, cast } = await (data || loadCrowd(T, lite)), props = createProps(T);
  // 最多同時畫幾個人；月台又短又窄就站不下那麼多，一個人至少要四平方公尺，才走得動
  const { size, at: busy9, out: out9 } = flow || { size: metro ? 44 : 14, at: () => 1, out: () => 1 }, CAP = lite ? (metro ? 34 : 22) : metro ? 88 : 58, room = Math.min(56, grid.reach * 2) * Math.max(.8, grid.width(0) - grid.rim(0) * 2), full = Math.min(size * (lite ? .45 : 1), room / 4);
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
  const toward9 = (p, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return angle(p.s, (b[0] - a[0]) / l, (b[1] - a[1]) / l); };
  const ends = () => { const out = []; for (const k of [-1, 1]) for (let R = Math.min(grid.reach, k * (k > 0 ? grid.ends[1] : grid.ends[0])), r = R - .5; r > R - 6; r -= .5) { const j = [...Array(20)].map((_, i) => grid.width(k * r) * (i + .5) / 20).filter(j => grid.free(k * r, j)); if (j.length) { out.push([k * r, j[j.length >> 1]]); break; } } return out; };
  // 站廳：人從閘門進出，搭手扶梯上下。lv 1 是站廳那一層
  const N9 = hall?.nodes, at9 = lv => N9?.[lv].hall || lv < 0 && hall.under || hall.tier?.[lv - 1] || hall, top9 = N9 ? hall.main : hall?.tier?.length || 1, wide = g => g.wide || g, G = p => N9 && p.lv ? wide(N9[p.lv].grid) : p.lv < 0 ? hall.deck : p.lv ? wide(at9(p.lv).grid) : grid, floor = p => N9 ? N9[p.lv || 0].y : p.lv < 0 ? hall.under.base : p.lv ? (at9(p.lv).base || 0) + at9(p.lv).floor : 0, put = (p, h, out) => (p.lv ? hall.world : world)(p.s, p.j, h, out);
  const up = grid.stair, gates = up ? [up.foot] : ends();
  const seen = (s, j, lv = 0) => { (lv ? hall.world : world)(s, j, .9, v); sphere.set(v, 1.1); return view.intersectsSphere(sphere) && v.distanceTo(camera().position) < 70; };
  // 有人坐著看風景時，不站在他正前方擋住
  const blocks = (s, j) => { if (!me.seat && !me.still) return false; const c = camera(), f = c.getWorldDirection(new T.Vector3()); world(s, j, 1, v).sub(c.position); const d = Math.hypot(v.x, v.z); return d < 3.8 && (v.x * f.x + v.z * f.z) / d / Math.hypot(f.x, f.z) > .8; };
  // 離一個人多遠。坐著的人從椅子到腳尖都算；booked 是已經挑好位置、人物還在載入的人
  const booked = [], apart = (p, s, j) => { const c = p.seat; return Math.hypot(p.s - s, j - (c ? clamp(j, Math.min(c.j, c.j - c.way * .55), Math.max(c.j, c.j - c.way * .55)) : p.j)); }, near9 = (q, s, j) => Math.hypot(q[0] - s, q[1] - j);
  // 站得下嗎：跟現在在那裡的、正要走過去的、已經訂位的人都隔開 gap 公尺
  // 樓梯、電梯旁邊只夠一個人過的地方，兩頭一公尺內不站人，不然整條被堵住
  let maw9 = null; const maw = (s, j) => {
    if (!maw9) { maw9 = new Set; for (let x = .25 - grid.reach; x < grid.reach; x += .25) for (let y = .125; y < grid.nj * .25; y += .25) if (grid.free(x, y) && thin(x, y)) for (let a = -4; a <= 4; a++) for (let b = -2; b <= 2; b++) maw9.add(Math.round(x * 4 + a) * 1e3 + Math.floor(y * 4) + b); }
    return maw9.has(Math.round(s * 4) * 1e3 + Math.floor(j * 4));
  };
  const spotFree = (s, j, gap = .74, self = null, lv = 0) => (lv || !blocks(s, j) && !maw(s, j)) && !booked.some(q => near9(q, s, j) < gap) && !list.some(p => p !== self && (p.lv || 0) === lv && (!p.inside && apart(p, s, j) < gap || p.goal && near9(p.goal, s, j) < gap || p.place && !p.called && !p.leaving && near9(p.place, s, j) < gap)) && ((me.lv || 0) !== lv || Math.hypot(me.s - s, me.j - j) > 1.3);
  // 手扶梯口跟車門正前方要留給人走，不站在那裡等
  // 上下共用的樓梯：兩個方向各靠右邊走，不走同一條線
  const RIGHT = end.side, keep9 = (link, up) => { const K = link.keep9 ||= {}; if (K[up]) return K[up]; K[up] = [0, 0]; if (link.has(true) && link.has(false)) { const a = link.path(true), b = link.path(false), p = up ? a : b, l = near9(p[0], ...p.at(-1)) || 1, x = (p.at(-1)[0] - p[0][0]) / l, y = (p.at(-1)[1] - p[0][1]) / l; if (a[0].walk && Math.abs((a[0][0] - b.at(-1)[0]) * y - (a[0][1] - b.at(-1)[1]) * x) < .3) K[up] = [-y * RIGHT * .38, x * RIGHT * .38]; } return K[up]; };
  const shift9 = (q, o) => Object.assign([q[0] + o[0], q[1] + o[1]], { y: q.y, walk: q.walk }), foot9 = (link, up) => shift9(up ? link.foot(true) : link.head(false), keep9(link, up)), land9 = (link, up) => shift9(up ? link.head(true) : link.foot(false), keep9(link, up)), path9 = (link, up) => link.path(up).map(q => shift9(q, keep9(link, up)));
  // line 是在那裡排隊等著踏上去的人；從梯上下來的那一頭沒有隊伍，只是要保持淨空
  const mouths = !hall ? [] : (N9 ? hall.edges.map(k => [k, k.lo, k.hi]) : [...Array(top9)].flatMap((_, i) => at9(i + 1).links.map(k => [k, i, i + 1]))).filter(([k]) => !k.door).flatMap(([link, lo, hi]) => [true, false].filter(u => link.has(u)).flatMap(u => [{ lv: u ? lo : hi, q: foot9(link, u), link, rising: u, line: [] }, { lv: u ? hi : lo, q: land9(link, u) }]));
  const landing = (s, j, lv = 0, r = 1.6) => mouths.some(m => m.lv === lv && near9(m.q, s, j) < r), doorway = (s, j) => landing(s, j) || metro && rows().some(w => edge(s, w, j) < 2.7 && trains.gates(w).some(d => Math.abs(d - s) < .6));

  // ── 一個人 ──
  let busy = false;
  async function build(id, wear, size) { return K.make(id, size ?? (id[0] === 'k' ? rnd(.94, 1.04) : rnd(.97, 1.03)), wear ?? outfit(id)); }
  function add(P, s, j, rot = 0) {
    const p = { P, s, j, y: 0, rot, v: 0, fade: 0, want: 1, brisk: rnd(.86, 1.12), look: 0, lookT: 0, seed: Math.random() * 99, n: list.length, wind: 0, vs: 0, vj: 0, veer: 0, aim: 0, ease: 1 };
    p.walk = pick(P.sex === 'f' ? ['walk_neutral_01', 'walk_neutral_02'] : ['walk_neutral_01', 'walk_neutral_01', 'walk_neutral_02']);
    const c = K.clips.get(P.sex + '_' + p.walk); p.natural = c.stride * (P.look.leg / c.leg) * P.size / c.dur;
    P.fade9(0); if (!P.clip) P.play('idle_neutral_01', { at: -1 }); root.add(P.mesh); list.push(p); return p;
  }
  function remove(p) { const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); if (p.fone) p.fone.removeFromParent(); p.P.cat?.dispose(); p.P.dispose(); if (p.seat) p.seat.by = null; if (p.mate) p.mate.mate = null; }
  const play = (p, name, o) => { if (p.P.name !== name || o?.at != null) p.P.play(name, o); p.fone && (p.fone.want = name === 'cell_phone_textmessage' ? 1 : 0); };

  // 走著的人碰到別人就貼著邊滑過去，不從身上穿過去；已經疊到的慢慢挪開
  function part(p, s, j, most) {
    if (p.onStair || p.ghost > 0) return [s, j];
    for (const o of [...list, me]) {
      if (o === p || o.inside || o.ride || o.onStair || (o.lv || 0) !== (p.lv || 0) || o === me && (me.aboard || me.ride || me.path?.at(-1)?.board) || o.want === 0 && o.fade < .3) continue;
      const c = o.seat ? o.seat.j - o.seat.way * .42 : o.j; let a = s - o.s, b = j - c, r = Math.hypot(a, b); const R = o.seat ? .4 : p.boarding || o.boarding ? .44 : .54; if (r >= R) continue;
      if (r < .02) { a = Math.sin(p.seed); b = Math.cos(p.seed); r = 1; } const k = Math.min(R - r, most) / r; s += a * k; j += b * k;
    } return [s, j];
  }

  // ── 自己走路時不從別人身上穿過去 ──
  // 前面有人就先往空的那一邊偏，貼近了沿著身邊滑開；站著擋路的人會自己走開。steer 關掉就只滑開（用按鍵走的時候）
  const own9 = { turn: 0, stall: 0, through: 0 }, feet = p => p.seat ? p.seat.j - p.seat.way * .42 : p.j;
  const nearMe = () => list.filter(p => !p.inside && !p.ride && !p.onStair && p.want && p.fade > .3 && (p.lv || 0) === (me.lv || 0) && Math.abs(p.s - me.s) < 5);
  const taken = (q, gap = .5) => nearMe().find(p => !p.moving && Math.hypot(p.s - q[0], feet(p) - q[1]) < gap);
  function pass(ds, dj, step, dt, left = 9, steer = true, raw = false) { // raw：踏上手扶梯前的那幾步，兩旁是扶手，不看地圖
    const near = nearMe(), { free } = G(me), o9 = own9, look = Math.min(.9 + step / Math.max(dt, .001) * .6, left + .3); let want = 0;
    if (steer && near.length) { let low = 1e9; for (const t of [0, .28, -.28, .56, -.56, .9, -.9, 1.25, -1.25]) {
      const c = Math.cos(t), e = Math.sin(t), x = ds * c - dj * e, y = ds * e + dj * c; let cost = Math.abs(t) * .5 + Math.abs(t - o9.turn) * .25;
      for (const p of near) { const a = p.s - me.s, b = feet(p) - me.j, f = a * x + b * y, off = Math.abs(a * y - b * x); if (f > -.05 && f < look && off < .62) cost += (1 - off / .62) * (1.6 - f / look) * 3; }
      for (const k of [.35, .7, 1.05]) if (k < left && !free(me.s + x * k, me.j + y * k)) { cost += (1.4 - k) * 3; break; } if (cost < low) { low = cost; want = t; } } }
    o9.turn += (want - o9.turn) * (1 - Math.exp(-dt / .1)); o9.through -= dt; const c = Math.cos(o9.turn), e = Math.sin(o9.turn); let s = me.s + (ds * c - dj * e) * step, j = me.j + (ds * e + dj * c) * step;
    if (o9.through <= 0) for (const p of near) { let a = s - p.s, b = j - feet(p), r = Math.hypot(a, b); const R = p.seat ? .42 : .5; if (r >= R) continue; if (r < .02) { a = -dj; b = ds; r = 1; } const k = Math.min(R - r, step + dt * .8) / r; s += a * k; j += b * k; }
    if (!raw && !free(s, j)) { if (!free(me.s, me.j)) { s = me.s + ds * step; j = me.j + dj * step; } else if (free(s, me.j)) j = me.j; else if (free(me.s, j)) s = me.s; else { s = me.s; j = me.j; } }
    o9.stall = (s - me.s) * ds + (j - me.j) * dj < step * .25 ? o9.stall + dt : Math.max(0, o9.stall - dt * 2);
    if (o9.stall > .3) for (const p of near) if (Math.hypot(p.s - me.s, p.j - me.j) < 1.1) budge(p, ds, dj, me);
    if (o9.stall > (me.path?.at(-1)?.board ? .35 : 2.2)) { o9.stall = 0; o9.through = .9; } // 真的四面都是人才擠過去；要上車時不在門口乾等
    return [s, j];
  }
  // 要去的地方站著別人：改到旁邊最近的空位
  function aside(q) {
    if (!taken(q)) return q; const { free } = G(me), a0 = Math.atan2(me.j - q[1], me.s - q[0]);
    for (let r = .55; r < 2.4; r += .3) for (let i = 0; i < 12; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .52, p = [q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r]; if (free(...p) && !taken(p, .58)) return p; } return q;
  }

  // ── 窄道 ──
  // 柱子、長椅旁邊只夠一個人走的地方。不站在那裡等車（plug）；有人正從對面走過來，就在外面等他出來再進去（yield9）
  const strip = (s, j) => { let a = 0, b = 0; while (a < .7 && grid.free(s, j - a - .1)) a += .1; while (b < .7 && grid.free(s, j + b + .1)) b += .1; return [a, b]; };
  const knees = grid.list.map(c => [c.s, c.j - c.way * .62]); // 長椅前面坐的人放腳的地方，也不站在那裡
  const plug = (s, j) => knees.some(q => near9(q, s, j) < .5) || Math.max(...strip(s, j)) < .55, thin = (s, j) => { const [a, b] = strip(s, j); return a + b < .55; };
  // 每扇車門左右各排一列，中間空出來給下車的人；前面的人走了就往前補。隊伍後面留一公尺多的走道，走道被柱子、樓梯擠窄的地方排得短
  const bit = (a, b) => { const x = Math.sin(a * 12.9 + b * 78.2) * 43758.5; return (x - Math.floor(x) - .5) * .16; }, slot9 = (way, d, lane, row) => [d + lane * (.8 + row * .06) + bit(d + lane, row + way), edge(d, way, .94 + row * .68 + bit(row + lane * 3, d))], same9 = (a, b) => a && a.way === b.way && a.d === b.d && a.lane === b.lane && a.row === b.row;
  const room9 = (s, way) => { const w = grid.width(s); let d = .95; while (d < w && grid.free(s, edge(s, way, d))) d += .1; return d; }; // 從月台邊往裡走，幾公尺碰到東西
  const deep = new Map(), rows9 = (way, d) => { const k = way + ':' + d; if (!deep.has(k)) { const w = grid.width(d), most = Math.min(rows().length > 1 ? w / 2 + .2 : w, room9(d, way), room9(d - .9, way), room9(d + .9, way)) - 1.25; deep.set(k, most < .6 ? 0 : clamp(Math.floor((most - .92) / .68) + 1, 1, 4)); } return deep.get(k); };
  const taken9 = (q, self) => booked.some(b => same9(b.slot, q)) || list.some(p => p !== self && same9(p.slot, q));
  function tail9(way, d, lane, self = null) { for (let row = 0; row < rows9(way, d); row++) { const q = { way, d, lane, row }; if (taken9(q, self)) continue; const at = slot9(way, d, lane, row); return grid.free(...at) && !landing(...at) && spotFree(...at, .5, self) ? q : null; } return null; }
  // 靠著柱子、牆站的地方：背後半公尺內有東西，前面是空的，不在走道口、閘門口、手扶梯口、椅子前面
  const nook9 = new Map(); function nooks(lv = 0) {
    if (nook9.has(lv)) return nook9.get(lv); const g = lv ? N9 ? N9[lv].grid : at9(lv).grid : grid, H = lv ? at9(lv) : null, out = [], lo = g.lo ?? 0, two = rows().length > 1; nook9.set(lv, out);
    for (let s = 1 - g.reach; s < g.reach - 1; s += .5) for (let j = lo + .125; j < lo + g.nj * .25; j += .25) { if (!g.free(s, j)) continue;
      if (!lv && (edge(s, 1, j) < 2 || two && edge(s, -1, j) < 2)) continue; if (landing(s, j, lv, 2.4) || H?.ways?.some(w => near9([w.g, w.j], s, j) < 3.2) || !lv && knees.some(q => near9(q, s, j) < 1)) continue;
      const l = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([a, b]) => !g.free(s - a * .3, j - b * .3) && [.4, .8, 1.2, 1.7].every(r => g.free(s + a * r, j + b * r))); if (l.length === 1) out.push([s, j, ...l[0]]); }
    return out;
  }
  // 從這裡走過去會不會經過窄道。只是想換個地方站的人不去擠，留給上下車的人走
  function squeeze(p, s, j) { let at = [p.s, p.j], was = thin(...at); for (const q of route(at, [s, j]) || []) { const n = Math.ceil(near9(at, ...q) / .5); for (let k = 1; k <= n; k++) { const now = thin(at[0] + (q[0] - at[0]) * k / n, at[1] + (q[1] - at[1]) * k / n); if (now && !was) return true; was = now; } at = q; } return false; }
  function yield9(p, path) { // 前面 1.3 公尺內有窄道嗎：沒有人從對面來就先占下來
    let at = [p.s, p.j], k = 0, first = null, last = null, c = null;
    walk: for (const q of path) { const d = near9(at, ...q); for (; k <= d; k += .25) { const s = at[0] + (q[0] - at[0]) * k / (d || 1), j = at[1] + (q[1] - at[1]) * k / (d || 1), run = near9([p.s, p.j], s, j); if (grid.free(s, j) && thin(s, j)) { first ??= s; last = s; c = j; } else if (first != null || run > 1.3) break walk; if (run > 16) break walk; } k -= d; at = q; }
    if (first == null) { p.lane = null; return false; } const way = Math.sign(last - first || path[0][0] - p.s), a = Math.min(first, last) - .3, b = Math.max(first, last) + .3, hit = l => l && l.way !== way && l.a < b && l.b > a && Math.abs(l.j - c) < .8;
    if (!(p.s > a && p.s < b && thin(p.s, p.j))) { let wait = false; for (const o of [...list, me]) if (o !== p && !o.inside && !o.aboard && !o.ride && !o.seat && !o.lv) { const idle = !o.moving && o.s > a && o.s < b && Math.abs(o.j - c) < .5; if (idle) budge(o, way, 0, p); wait ||= idle || hit(o.lane); } if (wait) { p.lane = null; return true; } }
    p.lane = { a, b, way, j: c }; return false;
  }

  // ── 走路：往前看三秒，提早偏一點點讓開 ──
  // 每個方向、每種快慢都照大家現在的走法往前推，挑離原來的路最近、又不會碰到人的那一個。兩個人都在走就各讓一半，迎面靠右；實在過不去才放慢
  const FAN = [0, .17, -.17, .36, -.36, .6, -.6, .9, -.9, 1.25, -1.25], PACE = [1, .7, .4, .1];
  function scout(p, ds, dj, top, left) {
    const { free } = G(p), near = []; for (const o of [...list, me]) {
      if (o === p || o === p.mate || o.inside || o.ride || o.onStair || (o.lv || 0) !== (p.lv || 0) || o.want === 0 || o === me && (me.aboard || me.path?.at(-1)?.board)) continue; const x = o.s - p.s, y = feet(o) - p.j; if (x * x + y * y > 25) continue;
      const own = o === me, on = own ? Math.hypot(me9.vs, me9.vj) > .3 : o.moving && !o.held; near.push({ x, y, vs: on ? own ? me9.vs : o.vs : 0, vj: on ? own ? me9.vj : o.vj : 0, R: own ? .85 : o.seat ? .46 : .58, half: on && !own && !o.boarding });
    }
    let low = 1e9, t9 = 0, k9 = 1; for (const t of FAN) {
      const c = Math.cos(t), e = Math.sin(t), x = ds * c - dj * e, y = ds * e + dj * c; let base = Math.abs(t) * .5 + Math.abs(t - p.veer) * .3 + (t * RIGHT < 0 ? .08 : 0); for (const r of [.3, .6, .95, 1.35]) if (r < left + .1 && !free(p.s + x * r, p.j + y * r)) { base += (1.7 - r) * 2.4; break; }
      for (const k of PACE) {
        let cost = base + (1 - k) * 1.1, worst = 0; if (cost >= low) continue; const vs = x * top * k, vj = y * top * k, far = left / (top * k) + .3;
        for (const o of near) {
          const us = o.half ? 2 * vs - p.vs - o.vs : vs - o.vs, uj = o.half ? 2 * vj - p.vj - o.vj : vj - o.vj, m = o.x * us + o.y * uj; if (m <= 0) continue; const vv = us * us + uj * uj, c = o.x * o.x + o.y * o.y - o.R * o.R, D = m * m - vv * c;
          if (c <= 0) worst = Math.max(worst, 9); else if (D > 0) { const w = (m - Math.sqrt(D)) / vv; if (w < 3.4 && w < far) worst = Math.max(worst, 3.4 * (1 / (w + .35) - .267)); }
          else { const w = m / vv; if (w < 2.4 && w < far) { const q = Math.hypot(o.x - us * w, o.y - uj * w) - o.R; if (q < .25) worst = Math.max(worst, .35 * (1 - q / .25)); } }
        } cost += worst; if (cost < low) { low = cost; t9 = t; k9 = k; }
      }
    } p.aim = t9; p.ease = k9;
  }
  // 找路時把站著的人腳下當成走不過去，整條路都被人擋死才照空月台的路走
  function around(p, a, b) {
    const g = G(p), { ns, nj, reach } = g, lo = g.lo || 0, held = new Uint8Array(ns * nj); let n = 0;
    for (const o of [...list, me]) {
      if (o === p || o === p.mate || o.inside || o.ride || o.onStair || (o.lv || 0) !== (p.lv || 0) || o.want === 0 || o === me && (me.aboard || me.ride || me.path) || o !== me && o.moving && !o.held) continue;
      const s = o.s, j = feet(o); if (near9(a, s, j) < .6 || near9(b, s, j) < .5) continue; n++;
      for (let x = Math.max(0, Math.floor((s - .46 + reach) / .25)); x <= Math.min(ns - 1, Math.floor((s + .46 + reach) / .25)); x++) for (let y = Math.max(0, Math.floor((j - .46 - lo) / .25)); y <= Math.min(nj - 1, Math.floor((j + .46 - lo) / .25)); y++) if (Math.hypot((x + .5) * .25 - reach - s, (y + .5) * .25 + lo - j) < .46) held[x * nj + y] = 1;
    }
    if (!n) return null; const free = (s, j) => { if (!g.free(s, j)) return false; const x = Math.floor((s + reach) / .25), y = Math.floor((j - lo) / .25); return !(x >= 0 && y >= 0 && x < ns && y < nj && held[x * nj + y]); }, G9 = Object.create(g, { free: { value: free } });
    const l = route(a, b, G9); return l && Object.assign([...l], { G: G9 });
  }
  const apart9 = (p, dt) => { const q = part(p, p.s, p.j, dt * .5); if ((q[0] !== p.s || q[1] !== p.j) && G(p).free(...q)) [p.s, p.j] = q; };
  // 站著擋到路的人往旁邊讓一步；旁邊也站不下才走去別的地方
  function budge(o, ds, dj, by) {
    if (o === me || !o.place || o.seat || o.moving || o.called || o.stroll || o.step9 || (o.lv || 0) || o.P?.guest) return; const side = Math.sign((o.s - by.s) * -dj + (o.j - by.j) * ds) || 1;
    for (const r of [.5, .75]) for (const k of [side, -side]) { const q = [o.s - dj * k * r, o.j + ds * k * r]; if (grid.free(...q) && clear([o.s, o.j], q, grid) && !doorway(...q) && spotFree(...q, .56, o)) { o.step9 = q; return; } } o.stroll = true;
  }
  function* go(p, path, { raw = false, pace = 1, until = null, exact = false } = {}) {
    let stuck = 0, shoved = 0, peek = 0, eye = 0, held9 = 0; const target = path[path.length - 1]; p.goal = target; path = Object.assign([...path], { G: path.G }); p.veer = p.aim = 0; p.ease = 1;
    if (p.P.name !== p.walk) play(p, p.walk, { fade: .35, at: rnd(0, 1) }); p.moving = true;
    while (path.length) {
      const dt = yield; if (until?.()) break;
      let q = path[0], ds = q[0] - p.s, dj = q[1] - p.j, d = Math.hypot(ds, dj), left = d; for (let i = 1; i < path.length; i++) left += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      if (path.length > 1 && (d < .08 || d < .35 && (raw || clear([p.s, p.j], path[1], path.G || G(p))))) { path.shift(); continue; } // 轉彎點要到下一段走得通才提早轉，不然會頂在柱子旁邊
      if (path.length === 1 && d < (raw ? .06 : .12)) break;
      if (!raw && path.length > 1 && d < 2.2 && Math.abs(p.veer) > .2 && clear([p.s, p.j], path[1], path.G || G(p))) { path.shift(); continue; } // 讓人而偏過去了：直接接下一段，不折回轉彎點
      if (!raw && !p.lv && !p.boarding && (peek -= dt) < 0) { peek = .15;
        if (yield9(p, path)) { play(p, 'idle_neutral_01', { at: -1, fade: .3 }); p.v = p.moved = 0; let t = 0; p.held = true; while (t < .3) { const d9 = yield; t += d9; p.moved = 0; apart9(p, d9); } p.held = false; if ((held9 += t) > 9 || until?.()) break; peek = 0; continue; }
        if (p.P.name !== p.walk) play(p, p.walk, { fade: .3 }); }
      ds /= d; dj /= d; const free9 = p.natural * p.brisk * pace * Math.min(1, .35 + left * .9);
      if (raw || p.boarding) { p.aim = 0; p.ease = 1; } else if ((eye -= dt) < 0) { eye = .1; scout(p, ds, dj, Math.max(.3, p.natural * p.brisk * pace), path.length > 1 ? Math.max(d, 1.6) : d); }
      p.veer += (p.aim - p.veer) * (1 - Math.exp(-dt / .22)); const c9 = Math.cos(p.veer), e9 = Math.sin(p.veer), ms = ds * c9 - dj * e9, mj = ds * e9 + dj * c9, top = free9 * p.ease; p.v += clamp(top - p.v, -dt * 2.4, dt * 1.7);
      const want = angle(p.s, ms, mj), turn = wrap(want - p.rot); p.rot += clamp(turn, -dt * 3.6, dt * 3.6); const step = Math.min(d, p.v * dt * clamp(1.25 - Math.abs(turn) * .55, .15, 1)), s9 = p.s, j9 = p.j, { free } = G(p); let [s, j] = part(p, p.s + ms * step, p.j + mj * step, dt * .9);
      if (!raw && !free(s, j)) { const q = part(p, p.s + ds * step, p.j + dj * step, dt * .9); if (free(...q)) [s, j] = q; } // 為了讓人偏過去卻頂到牆：照原來的路走
      if (raw || free(s, j)) { if (Math.hypot(s - p.s, j - p.j) >= step * .3) stuck = 0; p.s = s; p.j = j; } else if (free(s, p.j)) { p.s = s; stuck += dt * .5; } else if (free(p.s, j)) { p.j = j; stuck += dt * .5; } else { if (!free(p.s, p.j)) { p.s += ds * step; p.j += dj * step; } stuck += dt; }
      if (p.ease < .3) stuck += dt * 1.1; p.moved = Math.min(step, Math.hypot(p.s - s9, p.j - j9)); const held = p.moved < step * .3; if (held && !raw) stuck += dt; p.ghost = Math.max(0, (p.ghost || 0) - dt);
      if (path.length === 1 && d < .7 && Math.hypot(p.s - s9 - ms * step, p.j - j9 - mj * step) > step * .2) { if ((shoved += dt) > .6) { if (!exact && !p.boarding) break; shoved = 0; p.ghost = .8; } } // 目的地旁邊擠著別人：差不多到了就停，不繞著打轉
      p.jam = held && raw ? (p.jam || 0) + dt : 0; if (p.jam > (p.rush?.closing ? 1 : 3.5)) { p.jam = 0; p.ghost = .8; } // 進出車門時真的互相卡住、或門要關了才擠過去
      if (stuck > .5 && !raw) for (const o of list) if (near9([o.s, o.j], p.s, p.j) < 1 && (o.s - p.s) * ds + (o.j - p.j) * dj > 0) budge(o, ds, dj, p); // 站著擋路的人讓一步
      if (stuck > 1.2 && !raw) { stuck = 0; const at = [p.s, p.j], r = around(p, at, target) || route(at, target, G(p)); if (r && (p.again = (p.again || 0) + 1) < 4) path = Object.assign([...r], { G: r.G }); else break; }
    }
    p.again = 0; p.goal = p.lane = null; p.moving = false; p.v = 0;
  }
  // 從等車的人背後走，不沿著月台邊從他們前面擠過去
  function behind(p, s, j) {
    const from = [p.s, p.j], to = [s, j], dir = Math.sign(s - p.s), far = Math.abs(s - p.s); if (p.lv || far < 12) { const r = around(p, from, to); if (r) return r; if (p.lv || far < 5) return route(from, to, G(p)); }
    const lane = ([a, b], d) => { const w = grid.width(a), side = b < w / 2 || rows().length < 2 ? 1 : -1, L = Math.min(room9(a + d, side), rows().length > 1 ? w / 2 : w - .5) - .62 - p.seed % 1 * .25, j = edge(a + d, side, L) + RIGHT * dir * .22, q = [a + d, j]; return edge(a, side, b) < L - .4 && grid.free(...q) ? q : null; };
    const l = [from, lane(from, dir * 1.5), lane(to, -dir * 1.7), to].filter(Boolean), out = []; for (let i = 1; i < l.length; i++) { const r = route(l[i - 1], l[i], grid); if (!r) return route(from, to, grid); out.push(...r); } return out;
  }
  // 離這一點最近、站得下的地方。剛下手扶梯的人腳邊可能還是梯子的範圍，先走到空地再找路
  function open8(g, s, j) { if (g.free(s, j)) return [s, j]; for (let r = .25; r < 2.6; r += .25) { let best = null, low = 9; for (let a = 0; a < 16; a++) { const q = [s + r * Math.cos(a * .3927), j + r * Math.sin(a * .3927)]; if (!g.free(...q)) continue; const n = [0, 1, 2, 3].reduce((n, k) => n + !g.free(q[0] + [.3, -.3, 0, 0][k], q[1] + [0, 0, .3, -.3][k]), 0); if (n < low) { low = n; best = q; } } if (best) return best; } return null; }
  function* clear8(p) { if (!G(p).free(p.s, p.j)) { const q = open8(G(p), p.s, p.j); if (q) yield* go(p, [q], { raw: true }); } }
  function* travel(p, s, j, o) { if (p.entered) yield* clear8(p); while (busy) yield; busy = true; const path = behind(p, s, j); p.entered = true; if (!path) return; const m = mouths.find(m => m.line && m.lv === (p.lv || 0) && near9(m.q, s, j) < .01); if (m) return yield* queue(p, path, m, o); yield* go(p, path, o); }
  // 等手扶梯：後到的排在後面，前一個人踏上去才往前補
  function* queue(p, path, m, o) {
    const l = m.line, { free } = G(p), tail = () => near9(m.q, p.s, p.j) < .74 * l.filter(q => list.includes(q)).length + .5; yield* go(p, path, { ...o, until: () => l.length && tail() });
    if (near9(m.q, p.s, p.j) > .74 * l.length + (l.length ? 3 : 1.6)) return; const { link, rising } = m, a = m.a || path9(link, rising)[0], gap9 = near9(m.q, ...a) || 1, back = [(m.q[0] - a[0]) / gap9, (m.q[1] - a[1]) / gap9]; let sec = 0; l.push(p);
    for (;;) {
      for (let i = l.length; i--;) if (!list.includes(l[i])) l.splice(i, 1); const n = l.indexOf(p), at = [m.q[0] + back[0] * .74 * n, m.q[1] + back[1] * .74 * n];
      if (!n && near9(at, p.s, p.j) < .35 && (m.clear ? m.clear() : !list.some(q => q !== p && q.ride === link && q.rising === rising && Math.hypot(q.s - a[0], q.j - a[1]) < .8)) || sec > 25) break;
      if (near9(at, p.s, p.j) > .3 && free(...at)) { const t = clock9; yield* go(p, [at], { pace: .85, until: () => l.indexOf(p) !== n && l.indexOf(p) >= 0 }); sec += clock9 - t; }
      if (p.P.name === p.walk) play(p, p.mood === 'phone' ? 'cell_phone_textmessage' : 'idle_neutral_01', { at: -1, fade: .35 }); sec += yield;
    } l.splice(l.indexOf(p), 1);
  }
  // 同一道樓梯、手扶梯上，同方向的前一個人隔多遠。快慢不同的人才不會從前面的人身上穿過去；自己也照這個跟
  const ahead = (q, way) => { let m = 9; for (let i = 0; i <= list.length; i++) { const o = list[i] || me, f = o.flow; if (o === q || !f || f.s * way.s + f.j * way.j < .7) continue; const x = o.s - q.s, y = o.j - q.j; if (Math.abs(x * way.j - y * way.s) > .42 || Math.abs((o.y || 0) - (q.y || 0)) > 1.3) continue; const a = x * way.s + y * way.j; if (a < m && (a > 0 || a === 0 && o === me)) m = a; } return m; };
  // 手扶梯：站著不動，前一個人走遠一點才踏上去；沒有手扶梯的方向走樓梯
  function* lift(p, link, rising) {
    const path = path9(link, rising), a = path[0], b = path.at(-1), run = near9(a, ...b) || 1, way = { s: (b[0] - a[0]) / run, j: (b[1] - a[1]) / run }; p.y = floor(p);
    const fresh9 = !p.entered, lane = link.on9 ||= {}; while (clock9 < (lane[rising] ?? 0) + (a.walk ? .95 : 1.3) || me.flow && Math.abs(me.j - a[1]) < .42 && Math.hypot(me.s - a[0], me.j - a[1]) < .7 || list.some(o => o !== p && o.ride === link && o.rising === rising && Math.hypot(o.s - a[0], o.j - a[1]) < .75)) { if (fresh9) p.want = 0; if (p.P.name !== 'idle_neutral_01') play(p, 'idle_neutral_01', { at: -1, fade: .3 }); yield; } lane[rising] = clock9; if (fresh9) p.want = 1; // 剛要出現的人輪到了才現身，不跟前一個疊在一起
    if (hall.below || hall.lid) p.P.mesh.traverse(o => { o.renderOrder = -3; }); // 在樓梯口底下的人要跟著站廳先畫
    p.ride = link; p.rising = rising; p.flow = way; p.boarding = true; const walk = !!a.walk; if (!walk) play(p, p.mood === 'phone' ? 'cell_phone_textmessage' : 'idle_neutral_01', { at: -1, fade: .4 });
    for (const q of path) for (;;) { const dt = yield, ds = q[0] - p.s, dj = q[1] - p.j, d = Math.hypot(ds, dj), step = Math.min(walk ? p.natural * .7 : hall.pace, Math.max(0, (ahead(p, way) - .55) * 4)) * dt; if (d <= step) { p.s = q[0]; p.j = q[1]; p.y = q.y; break; } p.s += ds / d * step; p.j += dj / d * step; p.y += (q.y - p.y) * step / d; if (walk) p.moved = step; const w = wrap(angle(p.s, ds / d, dj / d) - p.rot); p.rot += clamp(w, -dt * 3, dt * 3); }
    p.ride = null; p.boarding = false; p.entered = true; p.lv = N9 ? rising ? link.hi : link.lo : (p.lv || 0) + (rising ? 1 : -1); p.y = floor(p); if (!p.lv) p.P.mesh.traverse(o => { o.renderOrder = 0; });
    const out = land9(link, rising); yield* go(p, [out], { raw: true, until: () => near9(out, p.s, p.j) < .55 }); p.flow = null; // 先離開手扶梯口再找路
  }
  // 每一層走得到的範圍：編號相同才互相走得到（閘門內外、被牆隔開的都不同號）
  const zones = new Map(); function zone(lv, [s, j]) {
    if (lv < 0) return 1; let Z = zones.get(lv); if (!Z) { const g = G({ lv }), { ns, nj, reach, free } = g, lo = g.lo || 0, id = new Uint16Array(ns * nj); let n = 0; for (let k = 0; k < id.length; k++) { const ok = k => !id[k] && free((Math.floor(k / nj) + .5) * .25 - reach, lo + (k % nj + .5) * .25); if (!ok(k)) continue; id[k] = ++n; const q = [k]; for (const c of q) { const y = c % nj; for (const e of [c + nj, c - nj, y < nj - 1 ? c + 1 : -1, y ? c - 1 : -1]) if (e >= 0 && e < id.length && ok(e)) { id[e] = n; q.push(e); } } } zones.set(lv, Z = { id, ns, nj, reach, lo }); }
    for (const r of [0, .25, .5, .8]) for (let a = 0; a < (r ? 8 : 1); a++) { const x = Math.floor((s + r * Math.cos(a * .7854) + Z.reach) / .25), y = Math.floor((j + r * Math.sin(a * .7854) - Z.lo) / .25), n = x >= 0 && x < Z.ns && y >= 0 && y < Z.nj ? Z.id[x * Z.nj + y] : 0; if (n) return n; } return 0;
  }
  // 往大廳（out）或往月台走的梯：link 哪一座、up 往上還是往下、foot 從哪裡踏上去、land 到哪裡、next 到哪一層。大廳在月台下面的站，出站是往下走
  const leg9 = (link, up, lv, next) => ({ link, up, lv, next, foot: foot9(link, up), land: land9(link, up) });
  const legs = (out, s, lv, at) => { const far = n => hall.hops(n, out ? top9 : 0); return (!hall ? [] : N9 ? hall.edges.flatMap(k => [true, false].filter(u => k.has(u) && (u ? k.lo : k.hi) === lv && far(u ? k.hi : k.lo) < far(lv)).map(u => leg9(k, u, lv, u ? k.hi : k.lo))) : lifts9(out, s, lv).map(k => leg9(k, out, lv, lv + (out ? 1 : -1)))).filter(l => zone(lv, l.foot) === zone(lv, at)).sort((a, b) => Math.abs(a.foot[0] - s) - Math.abs(b.foot[0] - s)); };
  const onward = l => l.next === top9 ? !at9(top9).ways.length || at9(top9).ways.some(w => w.out && zone(top9, thru(w, -1.5)) === zone(top9, l.land)) : legs(true, l.land[0], l.next, l.land).length > 0; // 下了這座梯還走得出去
  const arrive = to => { const l = !hall ? [] : N9 ? hall.edges.flatMap(k => [true, false].filter(u => k.has(u) && !(u ? k.hi : k.lo) && hall.hops(u ? k.lo : k.hi, top9) < hall.hops(0, top9)).map(u => leg9(k, u, u ? k.lo : k.hi, 0))) : lifts9(false, to.s, 1).map(k => leg9(k, false, 1, 0)); return l.filter(l => zone(0, l.land) === zone(0, [to.s, to.j])).sort((a, b) => Math.abs(a.land[0] - to.s) - Math.abs(b.land[0] - to.s)); };
  const lifts9 = (rising, s, lv = rising ? 0 : 1) => hall && lv + rising <= top9 ? at9(lv + rising).links.filter(k => !k.two && k.has(rising)).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s)) : [];
  const thru = (w, a, b = 0) => w.thru ? w.thru(a, b) : w.v ? [w.g + b, w.j + w.d * a] : [w.g + w.d * a, w.j + b]; // 閘門通道前後 a 公尺
  const wayOut = (out, s, hid = false, j = null, at = null) => { // 挑近的、沒什麼人在等的那一道
    const H = at9(top9), all = H.ways.filter(w => w.out === out && (!at || zone(top9, thru(w, -1.5)) === zone(top9, at))); if (hid) { const l = all.filter(w => !shown(...thru(w, 3.2), top9)); if (l.length) return mix(l).sort((a, b) => list.filter(p => p.pass9 === a).length - list.filter(p => p.pass9 === b).length)[0]; }
    const cost = w => (j == null ? Math.abs(w.g - s) : near9([w.g, w.j], s, j)) + list.filter(p => p.pass9 === w).length * 1.8; return mix(all).map(w => [cost(w), w]).sort((a, b) => a[0] - b[0])[0]?.[1];
  };
  function* swipe(p, w, hide = false) { // 一道閘門一條隊伍：前一個人走過去了，下一個才往前
    const k = w.out ? -1.5 : 1.7, m = w.mouth9 ||= { q: thru(w, k), a: thru(w, 0), line: [], clear: () => clock9 >= (w.free9 || 0) }; p.pass9 = w; if (hide) { p.want = 0; while (list.some(o => o !== p && o.want && o.lv === p.lv && near9([o.s, o.j], p.s, p.j) < .8)) yield; p.want = 1; }
    let ok = false; for (let n = 0; n < 5 && !ok; n++) { yield* clear8(p); const r = route([p.s, p.j], m.q, G(p)); if (r) yield* queue(p, r, m, { pace: 1.05 }); if (!(ok = near9(m.q, p.s, p.j) < 1)) { if (p.P.name === p.walk) play(p, 'idle_neutral_01', { at: -1, fade: .3 }); yield* rest(p, rnd(.3, 1)); } }
    if (ok) { while (clock9 < (w.free9 || 0)) yield; w.free9 = clock9 + rnd(1.15, 1.5); } p.pass9 = null; return ok;
  }
  // 天橋樓梯：一個跟一個走，隔一點距離
  function* climb(p, goingUp) {
    const at = goingUp ? up.base[0] : up.top[0]; if (!goingUp) p.want = 0;
    while (list.some(o => o !== p && o.onStair && Math.abs(o.s - at) < 1.2)) { if (p.P.name !== 'idle_neutral_01') play(p, 'idle_neutral_01', { at: -1, fade: .3 }); yield; }
    p.climb = p.onStair = p.boarding = true; p.want = 1; const x = up.foot[1] + (goingUp ? -.22 : .22) + rnd(-.03, .03); // 上下樓各靠一邊
    yield* go(p, goingUp ? [[up.base[0], x], [up.top[0], x]] : [[up.base[0], x], [up.foot[0], x]], { raw: true, pace: .66 }); p.onStair = false; if (!goingUp) { p.climb = p.boarding = false; p.y = 0; }
  }
  // 等的時候面向哪裡：排隊的面向車，靠著柱子的背對柱子
  const facing = p => p.back ? angle(p.s, p.back[0] + rnd(-.3, .3) * p.back[1], p.back[1] + rnd(-.3, .3) * p.back[0]) : angle(p.s, rnd(-.3, .3), -p.way);
  function settle9(p, to) { p.place = [to.s, to.j]; p.slot = to.slot || null; p.back = to.back || null; if (to.seat) p.wish = to.seat; } // 換了位子，原來的就讓出來
  // 往前補一格、往旁邊讓一步
  function* hop(p) { const q = p.step9; p.step9 = null; p.place = [...q]; yield* rest(p, rnd(.1, .7), () => p.called); if (p.called) return; if (clear([p.s, p.j], q, grid)) yield* go(p, [q], { pace: .72, until: () => p.called }); else yield* travel(p, ...q, { pace: .8, until: () => p.called }); if (!p.called) yield* face(p, facing(p), true); }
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
    seat.by = p; const w = seat.way, [lift, fore] = perch(p, seat), back = .455 * p.P.size * (p.P.look.leg / .82) + fore;
    yield* go(p, [...(seat.front != null ? [[seat.s, seat.front]] : []), [seat.s, seat.j - w * back]], { raw: true, pace: .8, exact: true }); // 先走到椅子正前方再退進去，不從隔壁坐著的人腳上跨過去
    yield* face(p, angle(p.s, 0, -w)); p.s = seat.s; p.j = seat.j - w * back; p.rot = angle(p.s, 0, -w);
    p.P.play('sit_down_chair_01', { loop: false, fade: .3, rate: 1.25 }); while (!p.P.over) { yield; const k = clamp(p.P.t / p.P.clip.dur); p.y = .03 * k; p.P.drop = lift * k; } settle(p, seat);
  }
  function settle(p, seat) { const w = seat.way, r = p.P.clip && p.P.name === 'sit_down_chair_01' ? p.P.root[2] : 0; const [lift, fore] = perch(p, seat); p.s = seat.s; p.j = seat.j - w * fore; p.rot = angle(p.s, 0, -w); p.y = floor(p) + .03; p.P.drop = lift; p.P.play('sit_chair_idle_neutral_01', { at: -1, fade: r ? .5 : 0 }); if (r) p.P.rebase(0, -r); p.seat = seat; seat.by = p; }
  function* rise(p) { const seat = p.seat, lift = p.P.drop; p.P.play('sit_stand_up_chair_01', { loop: false, fade: .4, rate: 1.3 }); while (!p.P.over) { yield; const k = 1 - clamp(p.P.t / p.P.clip.dur); p.y = .03 * k; p.P.drop = lift * k; } p.P.drop = 0; const r = p.P.root[2]; p.y = 0; nudge(p, Math.sin(p.rot) * r * p.P.size, Math.cos(p.rot) * r * p.P.size); p.P.play('idle_neutral_01', { at: -1, fade: .35 }); p.P.rebase(0, -r); p.seat = null; seat.by = null; if (seat.front != null) yield* go(p, [[p.s, seat.front]], { raw: true, pace: .8 }); } // 先往前走出椅子，不踩過隔壁坐著的人的腳

  const open9seat = p => (!p.wish.by || p.wish.by === p) && p.wish !== me.seat && p.wish !== me.goal; // 那張椅子還空著嗎

  // ── 等車 ──
  function* linger(p) {
    if (p.seat) { if (p.mood === 'phone' || Math.random() < .5) p.P.play(Math.random() < .3 ? 'sit_chair_idle_look_around' : 'sit_chair_idle_neutral_01', { at: -1, fade: .8 }); yield* rest(p, rnd(9, 20), () => p.called || p.stroll); return; }
    if (p.mate && !p.mate.moving && !p.moving && Math.hypot(p.mate.s - p.s, p.mate.j - p.j) < 1.3) {
      yield* face(p, toward(p, p.mate.s, p.mate.j) + rnd(-.15, .15), true); const mine = Math.floor((p.seed + clock9) / 6.5) % 2 === (p.lead ? 0 : 1);
      p.P.play(mine ? pick(['gestic_talk_neutral_01', 'gestic_talk_relaxed_01']) : pick(['gestic_listen_neutral_01', 'gestic_listen_relaxed_01']), { at: -1, fade: .7 }); yield* rest(p, rnd(5, 8), () => p.called || p.step9); return;
    }
    if (p.P.guest) { yield* rest(p, rnd(12, 30)); return; }
    const c = p.mood === 'phone' && Math.random() < .85 ? 'cell_phone_textmessage' : p.mood === 'music' && Math.random() < .7 ? 'headphones_idle' : pick(['idle_neutral_01', 'idle_neutral_02', 'idle_waiting_01', 'idle_look_around_01', 'idle_look_around_02', 'idle_shake_leg_01', p.P.sex === 'f' ? 'idle_neutral_02' : 'idle_neutral_04']);
    play(p, c, { at: -1, fade: .8 }); yield* rest(p, c === 'cell_phone_textmessage' ? rnd(18, 45) : rnd(8, 18), () => p.called || p.stroll || p.step9);
  }
  // 等車時換個地方：去別的車門、找位子坐、沿著月台走走
  function* stroll(p) {
    const join = p.join; p.join = false; let to = null; for (let k = 0; k < 3 && !to; k++) { to = place(p.way, p, join); if (to && squeeze(p, to.s, to.j)) to = null; } if (to) {
      settle9(p, to); if (p.seat) yield* rise(p); yield* travel(p, to.s, to.j, { pace: join ? 1 : rnd(.84, .98), until: () => p.called });
      const full9 = p.wish && !open9seat(p); if (p.wish && !p.called && !full9 && near9(p.place, p.s, p.j) < .8) yield* sit(p, p.wish); else if (!p.called) yield* face(p, facing(p)); p.wish = null; if (!p.called && (full9 || near9(p.place, p.s, p.j) > 1.2)) { yield* rest(p, rnd(.3, .9)); return; } // 位子被坐走了，或半路被擋住：再找別的地方
    } p.since = clock9; p.stroll = false;
  }
  function* passenger(p, seeded) {
    if (!seeded) {
      const [s, j] = p.place; yield* travel(p, s, j); if (p.wish) { if (open9seat(p) && near9(p.place, p.s, p.j) < .8) yield* sit(p, p.wish); else p.stroll = true; p.wish = null; } else { yield* face(p, facing(p)); if (near9(p.place, p.s, p.j) > 1.2) p.stroll = true; }
    } else if (p.wish) { settle(p, p.wish); p.wish = null; }
    for (;;) {
      p.since ??= clock9 - rnd(0, 8); while (!p.called) yield* p.step9 && !p.seat ? hop(p) : p.stroll ? stroll(p) : linger(p);
      if (p.seat) { yield* rest(p, rnd(0, 1.5)); yield* rise(p); }
      const on = yield* board(p, p.called); if (on) return; p.called = p.line9 = p.berth = null; p.place = [p.s, p.j]; p.slot = p.back = null; p.stroll = metro; p.since = clock9; yield* face(p, angle(p.s, rnd(-.3, .3), -p.way));
    }
  }
  // 門開了：每扇門照站的先後排上車的順序。已經在隊伍裡的站在原地等，坐著的、靠柱子的接在隊伍後面
  function enlist(tr, l) {
    const rank = l.map(p => { const own = p.slot && tr.doors.find(d => Math.abs(d.s - p.slot.d) < .3); return { p, own, key: own ? p.slot.row * .7 + near9(p.place, p.s, p.j) : 20 + Math.min(...tr.doors.map(d => Math.abs(d.s - p.s))) }; }).sort((a, b) => a.key - b.key);
    for (const { p, own } of rank) { const d = own || tr.doors.slice().sort((a, b) => Math.abs(a.s - p.s) + a.line * 1.3 - Math.abs(b.s - p.s) - b.line * 1.3)[0]; if (!d) continue; const n = d.lanes ||= { 1: 0, '-1': 0 }, lane = own ? p.slot.lane : n[1] === n[-1] ? Math.sign(p.s - d.s) || 1 : n[1] < n[-1] ? 1 : -1; p.berth = { d, turn: d.line++, lane, k: n[lane]++, stay: own && !p.moving && near9(p.place, p.s, p.j) < .5 }; }
  }
  function* board(p, tr) {
    const w = tr.side; if (!p.berth) enlist(tr, [p]); if (!p.berth) return false; const { d, turn, lane, k } = p.berth; p.slot = p.step9 = p.back = null; p.stroll = false;
    const at = metro ? .92 : .7, spots = []; for (let x = 0; x < 6; x++) for (let y = 0; y <= Math.max(1, k); y++) { const s = d.s + lane * (.78 + y * .06 + x * .66), j = edge(s, w, at + y * .68); if (grid.free(s, j) && !list.some(o => o !== p && !o.inside && (o.goal && near9(o.goal, s, j) < .6 || o.line9 && near9(o.line9, s, j) < .6))) spots.push([Math.abs(y - k) * .4 + x + y * .1 + (plug(s, j) ? 1.2 : 0), s, j]); }
    const [, s, j] = p.berth.stay ? [0, p.s, p.j] : spots.sort((a, b) => a[0] - b[0])[0] || [0, d.s + lane * .78, edge(d.s, w, at + .15)]; p.line9 = [s, j];
    for (let n = 0; n < 4 && near9(p.line9, p.s, p.j) > .6 && !tr.shut; n++) { if (n) yield* rest(p, rnd(.2, .7)); yield* travel(p, s, j, { pace: 1.12, until: () => tr.shut }); }
    yield* face(p, toward(p, d.s, edge(d.s, w, -.6)), true); play(p, 'idle_waiting_01', { at: -1 });
    while (d.out > 0 || d.next < turn) { if (tr.closing || tr.shut) { d.next = Math.max(d.next, turn + 1); return false; } if (d.next < turn && (d.idle = (d.idle || 0) + (yield)) > 4) { d.next++; d.idle = 0; } else yield; }
    if (tr.closing || tr.shut) { d.next = Math.max(d.next, turn + 1); return false; }
    p.boarding = true; p.rush = tr; p.line9 = null; const x = lane * rnd(.12, .3), n = d.in = (d.in ?? -1) + 1, side = n % 2 ? 1 : -1, deep = (n >> 1) % 6; yield* go(p, [[d.s + x, edge(d.s, w, .15)]], { raw: true }); d.next = Math.max(d.next, turn + 1); d.idle = 0;
    // 先上車的往裡面走，後面的人才不用從他身上穿過去
    yield* go(p, [[d.s + x, edge(d.s, w, -.95)], [d.s + side * (1.6 - (deep >> 1) * .55), edge(d.s, w, deep % 2 ? -1.4 : -1.95)]], { raw: true }); p.inside = tr; yield* face(p, angle(p.s, rnd(-1, 1), w), true); while (!tr.shut) yield; p.want = 0; p.fade = 0; p.gone = true; return true;
  }
  function* alight(p, tr, d, k) {
    p.boarding = true; p.rush = tr; while (tr.last < .5) { if (tr.shut) { p.gone = true; return; } yield; } yield* rest(p, .1 + k * rnd(.75, 1)); const w = tr.side, x = rnd(-.28, .28), out = [d.s + x, edge(d.s, w, metro ? .95 : .75)];
    while (!tr.closing && list.some(o => o !== p && (o.outing === d || !o.inside && !o.ride && !o.lv && near9(out, o.s, o.j) < .46))) yield; p.outing = d; // 前一位還沒走出去，或門口站著人，等他走開
    if (tr.closing) { d.out--; while (!tr.shut) yield; p.gone = true; return; }
    yield* go(p, [[d.s + x, edge(d.s, w, -.5)]], { raw: true }); p.inside = null; yield* go(p, [out], { raw: true }); p.boarding = false; p.outing = null; d.out--; if (metro) { const via = [d.s + x * .6, edge(d.s, w, Math.min(.92 + ((d.lanes ? Math.max(d.lanes[1], d.lanes[-1]) : 0) - 1) * .68 + .75, room9(d.s, w) - .5))]; if (edge(d.s, w, via[1]) > 1.2 && clear([p.s, p.j], via, grid)) yield* go(p, [via], { until: () => Math.abs(p.j - via[1]) < .3 }); } yield* leave(p);
  }
  // 從你坐的那節車廂走出來的乘客：車廂那邊畫到門口，這裡接著走
  function take({ P, fone }, s, j, rot) {
    const w = rows().sort((a, b) => Math.abs(edge(s, a, 0) - j) - Math.abs(edge(s, b, 0) - j))[0] || 1, p = add(P, s, j, rot); p.fade = 1; P.fade9(1); p.way = w; p.mood = 'idle'; p.fone = fone; fone.visible = false; fone.want = fone.k = 0;
    if (P.clip?.stride && P.name !== p.walk) { const c = P.clip; p.walk = P.name; p.natural = c.stride * (P.look.leg / c.leg) * P.size / c.dur; } p.v = p.natural * p.brisk;
    p.act = (function* () { p.boarding = true; yield* go(p, [[s, edge(s, w, metro ? .95 : .75)]], { raw: true }); p.boarding = false; yield* leave(p); })();
  }
  // 一定要走到的地方：半路被擠住就等一下再走
  function* reach9(p, s, j, near = 1.5, o = { pace: 1.05 }) {
    for (let n = 0; n < 6; n++) { yield* travel(p, s, j, o); if (near9([s, j], p.s, p.j) < near) return true; if (p.P.name === p.walk) play(p, 'idle_neutral_01', { at: -1, fade: .3 }); yield* rest(p, !p.lv && doorway(p.s, p.j) ? rnd(.1, .4) : rnd(.4, 1.8)); } return false;
  }
  // 走到這裡就離開了。還在別人眼前就先站著，等沒人看才消失；一直有人看著就不走了，改等下一班車
  const shown = (s, j, lv = 0) => lv === (me.lv || 0) && seen(s, j, lv) && Math.hypot(s - me.s, j - me.j) < 34;
  function* vanish(p, most = 40) {
    let t = 0; const at = () => shown(p.s, p.j, p.lv || 0);
    if (at()) { play(p, p.mood === 'phone' ? 'cell_phone_textmessage' : 'idle_waiting_01', { at: -1, fade: .4 }); const wait = p.lv ? most : rnd(6, 14); while (t < wait && at()) t += yield; }
    while (!p.lv && at()) { const way = p.way, to = place(way) || place(-way); if (!to) yield* rest(p, 3); if (to) { p.leaving = false; p.d = null; settle9(p, to); return yield* passenger(p, false); } }
    p.want = 0; while (p.fade > 0) yield; p.gone = true;
  }
  // 閘門外：走到最近的出口，邊走出去邊淡出。沒有出口資料的站，就往外走遠一點
  const far9 = () => me.lv || me.ride, door9 = o => [o.at[0] - o.u[0] * .7, o.at[1] - o.u[1] * .7];
  const beyond = (lv, at, come9 = false) => !N9 ? [] : hall.edges.flatMap(k => [true, false].filter(u => k.has(u) && (u !== come9 ? k.lo : k.hi) === lv && hall.hops(u !== come9 ? k.hi : k.lo, 0) > hall.hops(lv, 0)).map(u => leg9(k, u, u ? k.lo : k.hi, u ? k.hi : k.lo))).filter(l => zone(lv, come9 ? l.land : l.foot) === zone(lv, at));
  const outs9 = (lv, at) => (at9(lv)?.outs || []).filter(o => zone(lv, door9(o)) === zone(lv, at));
  function* outside(p, w) {
    for (let n = 0; n < 3 && far9() && !outs9(p.lv, [p.s, p.j]).length; n++) { const at = [p.s, p.j], k = beyond(p.lv, at).sort((a, b) => near9(a.foot, ...at) - near9(b.foot, ...at))[0]; if (!k || !(yield* reach9(p, ...k.foot))) break; yield* lift(p, k.link, k.up); }
    const g = G(p), at = [p.s, p.j], l = outs9(p.lv, at).map(o => [near9(o.at, ...at) + rnd(0, 12), o]).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (l && (yield* reach9(p, ...door9(l), 1.2))) { p.want = 0; yield* go(p, [[p.s + l.u[0] * 2.2, p.j + l.u[1] * 2.2]], { raw: true }); while (p.fade > 0) yield; p.gone = true; return; }
    if (!l && p.lv > 0) { let best = null, low = 1e9; for (let k = 0; k < 400; k++) { const q = [rnd(1 - g.reach, g.reach - 1), (g.lo || 0) + rnd(.5, g.nj * .25 - .5)], d = near9(q, ...at); if (d < 8 || d > 60 || !g.free(...q) || zone(p.lv, q) !== zone(p.lv, at)) continue; const c = shown(...q, p.lv) ? 200 - d : d; if (c < low) { low = c; best = q; } } if (best) yield* reach9(p, ...best, 2); } // 沒有出口資料的站：走到看不見的地方
    yield* vanish(p, 10);
  }
  function* leave(p) {
    p.leaving = true; const all = legs(true, p.s, 0, [p.s, p.j]), good = all.filter(onward), [l1, l2] = good.length ? good : all, far = () => me.lv || me.ride;
    if (l1) { // 搭手扶梯離開月台；看得到站廳的時候一路走出閘門
      const l = l2 && Math.random() < .2 ? l2 : l1; if (Math.random() < .35) p.mood = 'phone';
      if (yield* reach9(p, ...l.foot)) {
        yield* lift(p, l.link, l.up); while (p.lv !== top9 && far()) { const L = legs(true, p.s, p.lv, [p.s, p.j]), k = L.find(onward) || L[0]; if (!k || !(yield* reach9(p, ...k.foot))) break; yield* lift(p, k.link, k.up); }
        const w = far() && p.lv === top9 && (p.pass9 = wayOut(true, p.s, false, p.j, [p.s, p.j])), got = w && (yield* swipe(p, w)); if (got) { yield* go(p, [thru(w, -1.2), thru(w, 2.2, rnd(-.15, .15))], { raw: true }); return yield* outside(p, w); }
      } return yield* vanish(p);
    }
    const near = gates.slice().sort((a, b) => shown(...a) - shown(...b) || Math.abs(a[0] - p.s) - Math.abs(b[0] - p.s)); if (!near.length) return yield* vanish(p); const g = near[Math.random() < .7 || shown(...near.at(-1)) ? 0 : near.length - 1]; if (Math.random() < .35) p.mood = 'phone';
    yield* reach9(p, g[0], clamp(g[1] + rnd(-.8, .8), grid.rim(g[0]) + .1, grid.width(g[0]) - grid.rim(g[0]) - .1)); if (up && Math.hypot(p.s - up.foot[0], p.j - up.foot[1]) < 1.6) { yield* climb(p, true); p.want = 0; while (p.fade > 0) yield; p.gone = true; return; } yield* vanish(p);
  }
  // 站廳裡等人的：站一會兒，走去別處再站
  const corner = (p, lv, most = 1e9) => mix(nooks(lv)).slice(0, 80).find(q => near9(q, p.s, p.j) < most && near9(q, p.s, p.j) > 3 && spotFree(q[0], q[1], 1.1, p, lv));
  function* loiter(p) {
    for (;;) { yield* rest(p, rnd(25, 70)); const q = corner(p, p.lv, 16); if (!q || zone(p.lv, q) !== zone(p.lv, [p.s, p.j])) continue; yield* travel(p, q[0], q[1], { pace: .9 }); if (near9(q, p.s, p.j) < 1) yield* face(p, angle(p.s, q[2] + rnd(-.3, .3) * q[3], q[3] + rnd(-.3, .3) * q[2])); play(p, pick(['cell_phone_textmessage', 'cell_phone_textmessage', 'idle_waiting_01', 'idle_look_around_01']), { at: -1, fade: .6 }); }
  }
  // 彩蛋人物：不上車，偶爾換個地方站
  function* resident(p) { for (;;) { yield* linger(p); if (Math.random() < .45) for (let k = 0; k < 12; k++) { const s = clamp(p.home + rnd(-9, 9), -grid.reach + 2, grid.reach - 2), j = rnd(.9, grid.width(s) - .9); if (!grid.free(s, j) || plug(s, j) || !spotFree(s, j, 1.4, p)) continue; yield* travel(p, s, j, { pace: .72 }); p.way = Math.random() < .5 ? 1 : -1; yield* face(p, angle(p.s, rnd(-.6, .6), -p.way)); play(p, 'idle_neutral_01', { at: -1 }); break; } } }

  // ── 站在哪裡等 ──
  // 離樓梯、手扶梯近的車門排得長，月台兩頭的短。人越多越往遠處散開（load9），大站尖峰才不會全擠在樓梯口、中間空著
  let load9 = 0, primed = false; // primed：知道下一班幾點以後，已經照那個時刻把人站好過一次。場景常比班次早好，不然車快來了月台還是空的
  const lift9 = mouths.filter(m => !m.lv && !m.line).map(m => m.q[0]), busy8 = d => lift9.length ? Math.min(2.4, Math.max(0, Math.min(...lift9.map(s => Math.abs(s - d))) - 5) * .13) * (1 - .75 * load9) : 0;
  function place(way, mover = null, join = false) { // mover：已經在月台上、要換地方的人；join：車快來了，去排隊
    const doors = metro ? trains.gates(way) : null, far = s => mover && !join && (Math.abs(s - mover.s) < 4 || Math.abs(s - mover.s) > 26 && Math.abs(mover.s - me.s) < 40); // 還在遠遠的入口那頭的人，多遠都走過來
    if (!join && Math.random() < (mover ? mover.seat ? 0 : .25 : metro ? .22 : .5)) { const l = mix(grid.list.filter(c => !c.by && c !== me.seat && c !== me.goal && Math.abs(c.s - me.s) + Math.abs(c.j - me.j) > .9 && !far(c.s) && !list.some(p => p.wish === c) && Math.abs(c.s - me.s) < (metro ? 48 : 30))); if (l.length) { const c = l.find(c => c.way === way) || l[0]; return { s: c.s, j: c.front, seat: c }; } }
    if (!join && Math.random() < (metro ? .2 : .45)) { const q = mix(nooks()).slice(0, 60).find(q => Math.abs(q[0] - me.s) < (metro ? 42 : 26) && !far(q[0]) && !doorway(q[0], q[1]) && !plug(q[0], q[1]) && spotFree(q[0], q[1], 1, mover)); if (q) return { s: q[0], j: q[1], back: [q[2], q[3]] }; }
    if (doors?.length) { // 挑人少、離自己近的那一排，從最前面的空位站起
      let low = 1e9, best = null; const near = doors.filter(d => Math.abs(d - me.s) < 42 && Math.abs(d) < grid.reach - 1); for (const d of near.length ? near : doors) if (!far(d)) for (const lane of [-1, 1]) { const q = tail9(way, d, lane, mover); if (!q) continue; const c = q.row * .6 + rnd(0, 1.8) + busy8(d) + (mover ? Math.abs(d - mover.s) * (join ? .3 : .05) : 0); if (c < low) { low = c; best = q; } }
      if (best) { const [s, j] = slot9(way, best.d, best.lane, best.row); return { s, j, slot: best }; } return null;
    }
    for (let k = 0; k < 60; k++) { // 不知道車門會停在哪裡的月台：沿著月台邊散開，後面留給人走
      const s = clamp(me.s + rnd(-24, 24), 2 - grid.reach, grid.reach - 2), j = edge(s, way, rnd(.85, Math.max(1, Math.min(2.1, grid.width(s) * .45))));
      if (grid.free(s, j) && !far(s) && !doorway(s, j) && (k > 45 || !plug(s, j)) && spotFree(s, j, k > 30 ? .8 : 1.1, mover)) return { s, j };
    } return null;
  }
  const from = to => { const [l1, l2] = arrive(to), leg = l2 && Math.random() < .25 ? l2 : l1; if (leg) { // 有樓梯、手扶梯的月台，人都從那裡來
      const w = me.lv === top9 && wayOut(false, leg.foot[0], true, null, leg.lv === top9 ? leg.foot : null); if (!w) return Object.assign([...leg.foot], { leg }); const at = thru(w, 3.2); if (!shown(...at, top9)) return Object.assign(at, { leg, way: w });
      const o = mix(at9(top9).outs || []).filter(o => zone(top9, door9(o)) === zone(top9, at)).sort((a, b) => shown(...a.at, top9) - shown(...b.at, top9))[0]; const via = !o && pick(beyond(top9, at, true)); return via ? Object.assign([...via.foot], { leg, way: w, via }) : Object.assign(o ? door9(o) : at, { leg, way: w, door: o }); } // 閘門就在眼前：從出口那邊走過來
    if (up && Math.random() < .55) return [up.top[0], up.foot[1]]; const l = mix(gates).sort((a, b) => Math.abs(a[0] - to.s) - Math.abs(b[0] - to.s)); // 遠的人從看不到的地方進來，不用等一分鐘
    for (let k = 0; k < 14; k++) { const s = to.s + pick([-1, 1]) * rnd(9, 22), j = rnd(.6, grid.width(clamp(s, -grid.reach, grid.reach)) - .6); if (Math.abs(s) < grid.reach - 1 && grid.free(s, j) && !seen(s, j) && Math.hypot(s - me.s, j - me.j) > 6) return [s, j]; } const g = l.filter(q => !shown(...q) && !(clock9 - q.used < 2.5) && !list.some(o => !o.lv && near9(q, o.s, o.j) < .8)); if (!g.length) return null; const q = pick(g.slice(0, 2)); q.used = clock9; return q; }; // 同一個入口一次進來一個； // 哪裡都看得到的時候先不來

  // 優先挑月台上最少的那幾位，同一個人才不會並排出現
  const used = new Map(); let calls = 0;
  function fresh() { const n = id => list.reduce((k, p) => k + (p.P.look.id === id ? 1 : 0), 0) * 100 + 30 / (1 + calls - (used.get(id) ?? -99)); const id = mix(cast).sort((a, b) => n(a) - n(b))[0]; used.set(id, ++calls); return id; }

  // 一打開就有人正走在路上：從進月台的地方走到他要站的位置，挑中間一點開始
  function midway(to) {
    const [leg] = arrive(to), a = leg ? leg.land : pick(gates), path = a && grid.free(...a) && route(a, [to.s, to.j], grid); if (!path) return null;
    let all = 0, q = a; for (const p of path) { all += near9(q, ...p); q = p; } if (all < 6) return null; let left = all * rnd(.1, .7); q = a;
    for (const p of path) { const d = near9(q, ...p); if (d >= left) { const s = q[0] + (p[0] - q[0]) * left / d, j = q[1] + (p[1] - q[1]) * left / d; return grid.free(s, j) && spotFree(s, j, .9) && Math.hypot(s - me.s, j - me.j) > 2 ? Object.assign([s, j], { rot: angle(s, (p[0] - q[0]) / d, (p[1] - q[1]) / d) }) : null; } left -= d; q = p; } return null;
  }

  let making = 0, round = 0;
  async function come(way, seeded) {
    const to = place(way), at0 = to && !seeded && from(to); if (!to || !seeded && !at0 || list.length + making >= CAP) return; making++; const now = round, hold = [to.s, to.j]; let walking = null; if (to.seat) to.seat.by ??= { hold: 1 }; hold.slot = to.slot; booked.push(hold);
    try {
      const P = await build(fresh()); if (now !== round) { P.dispose(); if (to.seat) to.seat.by = null; return; } if (seeded && Math.random() < .34) { walking = midway(to); if (walking) seeded = false; } const at = walking || (seeded ? (to.seat ? [to.seat.s, to.seat.front] : [to.s, to.j]) : at0);
      const p = add(P, at[0], at[1], angle(at[0], seeded ? rnd(-.35, .35) : 0, -way)); p.way = way; settle9(p, to); p.mood = pick(['phone', 'phone', 'phone', 'idle', 'idle', 'idle', 'music']); if (to.seat) to.seat.by = null; if (seeded && to.back) p.rot = facing(p);
      p.fone = props.phone(); p.fone.visible = false; p.fone.want = p.fone.k = 0; P.mesh.add(p.fone); p.act = passenger(p, seeded); if (walking) { p.rot = walking.rot; p.v = p.natural * p.brisk; } if (open9() && (seeded || walking)) p.fade = 1; if (up && at[0] === up.top[0]) { const act = p.act; p.climb = true; p.rot = angle(p.s, -1, 0); p.act = (function* () { yield* climb(p, false); yield* act; })(); }
      if (at.leg) { const act = p.act, w = at.way, l = at.leg, q = w ? at.via ? path9(at.via.link, at.via.up) : at.door ? [[0, 0], at.door.u.map(x => -x)] : [thru(w, 1), thru(w, 0)] : path9(l.link, l.up); p.lv = at.via ? at.via.lv : w ? top9 : l.lv; p.y = floor(p); p.rot = toward9(p, q[0], q[1]); p.act = (function* () {
        if (w) { if (at.via) yield* lift(p, at.via.link, at.via.up); if (!(yield* swipe(p, w, !at.door && !at.via))) return yield* vanish(p); yield* go(p, [thru(w, -1.6)], { raw: true }); while (p.lv) { const k = legs(false, p.s, p.lv, [p.s, p.j])[0]; if (!k || !(yield* reach9(p, ...k.foot))) return yield* vanish(p); yield* lift(p, k.link, k.up); } }
        else yield* lift(p, l.link, l.up); yield* act; })(); }
      // 有時候是兩個人一起來，站著聊天
      if (!to.seat && !at.leg && Math.random() < .3 && list.length + making < CAP) for (const k of to.slot ? [to.slot.lane] : [-1, 1]) { const s = to.s + k * .78, j = to.j + rnd(-.12, .12); if (walking || !grid.free(s, j) || doorway(s, j) || plug(s, j) || !spotFree(s, j, .62)) continue; const Q = await build(fresh()); if (now !== round || p.gone) { Q.dispose(); break; } const q = add(Q, ...(seeded ? [s, j] : [[.74, 0], [-.74, 0], [0, .74], [0, -.74]].map(([a, b]) => [at[0] + a, at[1] + b]).find(q => grid.free(...q)) || at), p.rot); q.way = way; q.place = [s, j]; q.mood = 'idle'; q.mate = p; p.mate = q; p.lead = true; q.seed = p.seed; q.act = passenger(q, seeded); if (open9() && seeded) q.fade = 1; break; }
    } catch (e) { console.warn('[月台] 人物', e); } finally { making--; booked.splice(booked.indexOf(hold), 1); }
  }
  async function off(tr, d, n) { for (let k = 0; k < n; k++) { if (list.length + making >= CAP) return; d.out++; making++; const now = round; try { const P = await build(fresh()); if (now !== round || tr.closing) { P.dispose(); d.out--; continue; } const p = add(P, d.s + (k % 2 ? -1 : 1) * rnd(.08, .28), edge(d.s, tr.side, -1.3 - k * .58), angle(d.s, 0, tr.side)); p.fade = 1; p.inside = tr; p.way = tr.side; p.mood = 'idle'; p.act = alight(p, tr, d, k); p.d = d; } catch (e) { d.out--; } finally { making--; } } }

  // ── 列車到站 ──
  // 哪一側的車：貼著本線、貼著月台另一側，或是停在別座月台（不關這座月台的事）
  const sideAt = lat => (lat == null ? 0 : Math.abs(lat) < 1 ? 1 : Math.abs(lat * end.side - 2 * end.d - grid.width(0)) < 1.3 ? -1 : 0), sideOf = t => sideAt(t.lat);
  const rows = () => metro && sideAt(trains.latOf?.({ own: false })) !== -1 ? [1] : [1, -1]; // 側式月台只有一側靠車
  function doorsAt(t) {
    if (metro) return trains.gates(sideOf(t)).filter(s => Math.abs(s) < grid.reach - .3);
    const all = (trains.doorsAt?.(t.key) || []).filter(s => Math.abs(s) < grid.reach - .3 && (!up || s < up.foot[0] - .3)), far = sideOf(t) < 0, fit = all.filter(s => [1, 1.5, 2.1].some(d => grid.free(s, far ? grid.width(s) - d : d))); // 列車比月台長的站，頭尾幾扇門開在月台外面
    return fit.length ? fit : all;
  }
  let clock9 = 0, was = null, quiet = 0, tick = 0, purge = 0;
  function reset() { round++; for (const p of [...list]) if (!p.P.guest && !p.stay) remove(p); for (const s of grid.list) s.by = null; tracks.clear(); }
  function fill(next, clock, seeded) {
    const ours = next.filter(n => n.stop && !n.ends && (metro || trains.latOf?.(n) !== null));
    if (seeded && next.length) primed = true;
    const sides = rows(); load9 = clamp(full * busy9(clock) / 40, 0, 1);
    for (const way of sides) {
      const n = ours.find(n => (metro ? n.own : Math.abs(trains.latOf?.(n) ?? (n.own ? 0 : 9)) < 1) === (way > 0) && n.dep - clock > 8), wait = n ? n.arr - clock : 1e9, H = metro ? 330 : 1500; soon.set(way, wait);
      const want = Math.round(full / (sides.length > 1 ? 2 : 1.4) * busy9(clock) * clamp(1.12 - wait / H, metro ? .25 : .3, 1)), have = list.filter(p => p.way === way && !p.leaving && !p.inside && !p.P.guest && !p.called).length;
      if (seeded) { for (let i = have; i < want; i++) come(way, true); } else if (have + making < want && Math.random() < .5) come(way, false);
    }
  }
  // 隨時有幾個人在走動。車快到的那一側不走，讓大家排好
  let roam = 2; const soon = new Map();
  // 走不到自己的位子：試兩次還是被擋著，就地站著等；站在走道口的才去別的地方
  function stay9(p) {
    if ((p.miss9 = (p.miss9 || 0) + 1) < 3) return false; p.miss9 = 0; p.slot = p.back = null;
    if (doorway(p.s, p.j) || !spotFree(p.s, p.j, .46, p)) p.stroll = true; else p.place = [p.s, p.j]; return true;
  }
  function amble(dt) {
    if ((roam -= dt) > 0) return; roam = rnd(.35, .8);
    const here = list.filter(p => p.place && !p.lv && !p.leaving && !p.called && !p.inside && !p.ride && Math.abs(p.s - me.s) < 42), still = here.filter(p => !p.moving && !p.stroll && !p.step9 && !p.P.guest);
    for (const p of still) { const q = p.slot; if (p.seat || p.mate?.moving) continue; // 前面空了往前補；沒站到自己位子的挪過去
      if (!q) { if (near9(p.place, p.s, p.j) > .4 && !(clock9 < p.fix9)) { p.fix9 = clock9 + 5; if (stay9(p)) return; if (spotFree(...p.place, .5, p) && !doorway(...p.place)) p.step9 = p.place; else if (doorway(p.s, p.j)) p.stroll = true; else continue; return; } continue; }
      if (q.row && !taken9({ ...q, row: q.row - 1 }, p)) { const at = slot9(q.way, q.d, q.lane, q.row - 1); if (spotFree(...at, .45, p)) { p.slot = { ...q, row: q.row - 1 }; p.step9 = at; return; } }
      const at = slot9(q.way, q.d, q.lane, q.row); if (near9(at, p.s, p.j) > .4 && spotFree(...at, .45, p) && !(clock9 < p.fix9)) { p.fix9 = clock9 + 6; if (!stay9(p)) p.step9 = at; return; } }
    for (const p of still) if (!p.seat && !p.mate && (still.some(o => o !== p && apart(o, p.s, p.j) < (o.seat ? .3 : .46)) || maw(p.s, p.j) && !(clock9 < p.fix8))) { p.fix8 = clock9 + 8; p.stroll = true; return; } // 站得太擠的先挪開
    if (metro) { const l = still.filter(p => !p.slot && !p.mate && (soon.get(p.way) ?? 1e9) < 26 && soon.get(p.way) > 5); if (l.length && Math.random() < .6) { const p = pick(l); p.join = p.stroll = true; return; } } // 車快來了：坐著的、靠柱子的起來去排隊
    if (here.length - still.length >= clamp(Math.round(here.length * (metro ? .14 : .28)), 1, lite ? metro ? 2 : 4 : metro ? 6 : 11) || metro && list.filter(p => p.d || p.leaving && !p.lv && !p.ride).length > 3) return; // 一車人正在下車、往外走的時候，等車的人不去湊熱鬧
    const l = still.filter(p => !p.mate && p.since < clock9 - (metro ? 12 : 7) && (soon.get(p.way) ?? 1e9) > (metro ? 40 : 22) && !(p.slot && taken9({ ...p.slot, row: p.slot.row + 1 }, p))), some = l.filter(p => !p.seat && seen(p.s, p.j)), p = pick(some.length ? some : l); if (p && (!p.seat || Math.random() < .3)) p.stroll = true;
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

  const me9 = { s: me.s, j: me.j, vs: 0, vj: 0 }; // 自己實際走多快
  const self = await createSelf({ T, K, root, world, angle, perch, me, facing: () => { const y = (me.yaw + me.turn) * Math.PI / 180; return angle(me.s, Math.sin(y) * end.side, -Math.cos(y)); } });

  // ── 每格 ──
  function frame(dt, clock, rate, next) {
    clock9 += dt; tick++; busy = false; const cam = camera(); view.setFromProjectionMatrix(proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    if ((purge -= dt) < 0) { purge = 1.2; hide(); } if (isle?.parent !== scene) isle = scene.children.find(o => /^島式月台/.test(o.name)); if (isle) for (const o of isle.children) if (OLD.test(o.name) && o.layers.mask) o.layers.disableAll(); // 舊的示意乘客一長出來就收掉
    // 時間快轉時先讓人淡出，停下來再重新排
    const jump = was != null && Math.abs(clock - was - dt * Math.max(0, rate)) > 8; was = clock; if (rate > 4 || jump) { quiet = .25; for (const p of list) if (!p.P.guest && !p.stay) p.want = 0; }
    if (quiet > 0) { quiet -= dt; if (quiet <= 0) { reset(); fill(next, clock, true); } }
    else if (!primed && next.length || tick % 20 === 0) fill(next, clock, !primed && !!next.length);
    if (quiet <= 0 && rate <= 4) amble(dt); let gust = 0; const passing = [];
    for (const t of trains.list) {
      const at = me.s < t.a ? t.a : me.s > t.b ? t.b : me.s, d = Math.abs(at - me.s); passing.push(t); if (t.v > 3 && d < 25) gust = Math.max(gust, t.v / 25);
      let tr = tracks.get(t.key); if (!tr) tracks.set(t.key, tr = { key: t.key, side: sideOf(t), last: 0 });
      if (t.halt != null && !tr.doors && quiet <= 0 && sideOf(t)) { // 停在對面月台的車不關這座月台的事。要下車的人趁門還關著先在車裡站好，開門後才不會憑空冒出來
        const at = doorsAt(t); if (at.length || t.open > .3) { tr.side = sideOf(t); tr.doors = at.map(s => ({ s, line: 0, next: 0, out: 0 })); const near = tr.doors.slice().sort((a, b) => Math.abs(a.s - me.s) - Math.abs(b.s - me.s)), young = t.halt < 1.5 && t.open < .05;
        if (young) { near.length = Math.min(near.length, metro ? (lite ? 4 : 10) : 6); const out = near.map(() => 0); for (let k = Math.round(full * out9(clock) * rnd(.24, .4)); k > 0 && near.length; k--) { const i = Math.floor(Math.random() * near.length); if (out[i] < 4) out[i]++; } near.forEach((d, i) => { if (out[i]) off(tr, d, out[i]); }); } }
      }
      if (tr.doors && !tr.rung && t.open > .3) { tr.rung = true;
        for (const p of list) if (p.act && p.way === tr.side && !p.leaving && !p.inside && !p.P.guest) p.called = tr; enlist(tr, list.filter(p => p.called === tr && !p.berth));
      }
      if (tr.doors) { if (t.open < tr.last - 1e-4 && t.open < .97) tr.closing = true; if (t.open <= .02 && tr.closing) tr.shut = true; } tr.last = t.open;
    }
    for (const [k, tr] of tracks) if (!trains.list.some(t => t.key === k)) { tr.shut = tr.closing = true; tracks.delete(k); }
    const eye = cam.position, k9 = 1 - Math.exp(-dt / .12); let n = 0; if (dt > 0) { const a = (me.s - me9.s) / dt, b = (me.j - me9.j) / dt, on = Math.hypot(a, b) < 6; me9.vs += ((on ? a : 0) - me9.vs) * k9; me9.vj += ((on ? b : 0) - me9.vj) * k9; me9.s = me.s; me9.j = me.j; } const door = (me.aboard || me.path?.at(-1)?.board) && me.door;
    for (const p of [...list]) {
      p.moved = 0; const s0 = p.s, j0 = p.j; p.act?.next(dt); if (p.gone) { remove(p); continue; }
      if (!p.moving && !p.seat && !p.inside && !p.ride && !p.onStair && !p.boarding && !p.mate && list.some(o => o !== p && !o.inside && !o.ride && !o.onStair && (o.lv || 0) === (p.lv || 0) && o.want && Math.abs(o.s - p.s) < .4 && apart(o, p.s, p.j) < (o.seat ? .3 : .4))) apart9(p, dt); // 站著卻跟別人疊到：慢慢分開
      if (dt > 0) { p.vs += ((p.s - s0) / dt - p.vs) * k9; p.vj += ((p.j - j0) / dt - p.vj) * k9; }
      if (door && (p.inside || p.boarding)) { const a = p.s - door.s, b = (p.j - door.j) * door.out; if (Math.abs(a) < .7 && b > -1.4 && b < 1.6 && Math.abs(me.j - door.j) < 5) p.s += (a < 0 ? -1 : 1) * clamp((b > -.75 && b < .3 ? .36 : .7) - Math.abs(a), -dt * 1.4, dt * 1.4); } // 你要從這扇門上車，門口的人往兩邊讓；正穿過門框的人留在門框裡，不推進車身
      else if (door && !me.aboard && !p.inside && !p.seat && !p.ride && !p.lv) { // 你和車門之間的人也讓到旁邊，不迎面撞上來
        const x = door.s - me.s, y = door.j - me.j, l = Math.hypot(x, y); if (l < 4 && l > .05) { const a = p.s - me.s, b = p.j - me.j, f = (a * x + b * y) / l, o = (b * x - a * y) / l; if (f > -.3 && f < l && Math.abs(o) < .75) { const k = Math.min(.75 - Math.abs(o), dt * 1.6) * (o < 0 ? -1 : 1), s = p.s - y / l * k, j = p.j + x / l * k; if (G(p).free(s, j)) { p.s = s; p.j = j; } } } }
      const P = p.P; p.fade = clamp(p.fade + Math.sign(p.want - p.fade) * dt / .5); if (p.climb) p.y = up.rise(p.s); put(p, p.y, v); P.mesh.position.copy(v); P.mesh.rotation.y = p.rot; const far = v.distanceTo(eye); sphere.set(v, 2); const show = (view.intersectsSphere(sphere) || far < 3) && !(me.out > .3 && Math.hypot(v.x - eye.x, v.z - eye.z) < .85) && !(door && Math.hypot(v.x - eye.x, v.z - eye.z) < .42); // 鏡頭退到別人身上，或上車時擠到眼前，那個人先不畫
      // 車進站或有人靠近時轉頭看
      let gaze = 0; if (!p.moving && !p.P.arms && !p.lv && !p.ride) { let best = null; for (const t of passing) { if (t.v < 1.5 && t.open < .02 || t.v < .3) continue; const s = clamp(p.s, t.a, t.b), d = Math.abs(s - p.s); if (d < 90 && (!best || d < best[0])) best = [d, t.way > 0 ? t.b : t.a, t]; }
        if (best && (p.mood !== 'phone' || Math.sin(p.seed * 7) > .2)) { const [, s, t] = best, a = wrap(angle(p.s, clamp((s - p.s) / 14, -1, 1) * .95, sideOf(t) > 0 ? -.5 : .5) - p.rot); if (Math.abs(a) < 1.9) gaze = clamp(a, -1.15, 1.15); }
        else if (!best && !p.mate && p.mood !== 'phone') { const m = Math.hypot(me.s - p.s, me.j - p.j); if (m < 2.6 && Math.sin(clock9 * .5 + p.seed) > .75) { const a = wrap(toward(p, me.s, me.j) - p.rot); if (Math.abs(a) < 1.4) gaze = clamp(a, -1, 1); } } }
      if (!P.arms) P.gaze += (gaze - P.gaze) * (1 - Math.exp(-dt * 3.2));
      P.step(dt, p.moved); P.extra?.(dt, p.moved, gust); if (P.cat && passing.length) { const t = passing.find(t => t.v > 2 && Math.abs(clamp(p.s, t.a, t.b) - p.s) < 60); P.cat.eye = t ? .7 * Math.sin(clock9 * .6) : null; }
      const skip = far > 45 ? 4 : far > 22 ? 2 : 1; if (show && ((tick + p.n) % skip === 0 || !p.posed)) { const tap = p.posed && !P.extra && p.fone?.k > .02; if (tap) { const B = P.look.bind; p.both = Math.sin(p.seed * 13) > 0; Object.assign(P, texting(P, P.on(4, [0, B[33], B[34]]), { low: -.03 + .035 * Math.sin(p.seed * 29), k: Math.min(1, p.fone.k * 1.05), both: p.both })); } P.pose(); if (tap) P.arms = P.grab = null; p.posed = true; }
      P.detail(far); P.mesh.visible = show; if (p.fade !== p.shown) { P.fade9(p.fade); p.shown = p.fade; }
      if (p.fone) { p.fone.k += ((p.fone.want && P.fade >= 1 ? 1 : 0) - p.fone.k) * Math.min(1, dt * 8); p.fone.visible = p.fone.k > .5 && far < 30; if (p.fone.visible) props.hold(P, p.fone, p.both); }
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
  if (guest) { const P = await props.guest(guest.kind, K, C); let at = null; for (let k = 0; k < 200 && !at; k++) { const s = guest.s + rnd(-3, 3), j = guest.j != null ? guest.j + rnd(-.5, .5) : rnd(.9, grid.width(s) - .9); if (grid.free(s, j) && (k > 150 || !plug(s, j))) at = [s, j]; } at ||= gates[0]; const p = add(P, at[0], at[1], angle(at[0], .2, -(guest.way || 1))); p.home = guest.s; p.way = guest.way || 1; p.mood = 'idle'; p.act = resident(p); }
  // 站廳裡坐著、站著等人的幾位，一直都在
  const idle9 = Math.round((lite ? 2 : 6) * clamp(flow ? flow.at(flow.now) * 1.2 : .5, .17, 1));
  if (hall) for (const [k, seat] of [...mix(at9(top9).grid.list).slice(0, idle9).map(c => [1, c]), ...Array(idle9).fill([0])]) {
    let s, j, corner9 = null; const P = await build(fresh()); if (seat) { s = seat.s; j = seat.j; } else { const g = pick(at9(top9).view), q = mix(nooks(top9)).filter(q => !list.some(p => p.lv && near9(q, p.s, p.j) < 1.5)).sort((a, b) => Math.max(8, near9(a, g.s, g.j)) - Math.max(8, near9(b, g.s, g.j)))[0]; if (!q) continue; [s, j] = q; corner9 = q; }
    const p = add(P, s, j, corner9 ? angle(s, corner9[2], corner9[3]) : rnd(-3, 3)); p.lv = top9; p.y = floor(p); p.stay = true; p.mood = seat ? 'idle' : 'phone'; p.fone = props.phone(); p.fone.visible = false; p.fone.want = p.fone.k = 0; P.mesh.add(p.fone); p.way = 0;
    if (seat) settle(p, seat); else play(p, pick(['cell_phone_textmessage', 'cell_phone_textmessage', 'idle_waiting_01']), { at: -1 }); p.act = p.seat ? (function* () { for (;;) yield* linger(p); })() : loiter(p);
  }
  hide();
  return { frame, list, cats, root, reset, take, self: self.own, get size() { return list.length; }, get settled() { return !making; }, pass, taken, aside, ahead, fillNow(next, clock) { fill(next, clock, true); } };
}
