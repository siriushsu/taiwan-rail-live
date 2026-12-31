// 列車視角裡的乘客：位置、座位、腳步、扶哪個吊環都照 cast.js 的安排，這裡只負責用真人動作把人畫出來。
import { createPeople, outfit } from './people.mjs';
import { createProps } from './guest.mjs';
import { habit, moodAt, act } from './moods.mjs';
import { texting, grasp } from './hands.mjs';
const CAST = ['h1', 'w1', 'h2', 'w2', 'h3', 'w3', 'k1', 'k2', 'h4', 'w9', 'h5', 'w4', 'h6', 'w5', 'h7', 'w6', 'h8', 'w7', 'h9', 'w8'];
const TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k);
const dice = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 4294967296;
// 這個人是 20 位裡的哪一位、穿什麼。車外的乘客也用這一份
export { grasp };
export const wearOf = (cast, look) => { const id = CAST[cast % 20]; return { id, ...outfit(id, dice(look >>> 0 || 1)) }; };
// 現在幾點（當天的秒數）：車內頁跟著列車的時刻走
const daytime = () => window.trip23?.feed?.at?.() ?? window.RideEnv?.state?.offset ?? 36000;

// 人物只載一份，車內與車外共用
let loading = null;
export const load = (T, lite) => loading ||= createPeople(T, { lite }).then(async K => ({ K, looks: await Promise.all(CAST.map(K.look)) }));

export function createRiders() {
  let K = null, props = null, looks = null, o = null, dt = 0, last = 0, clock = 0, jump = false, tick = 0; const all = new Map();
  let views, at;
  function begin(now) {
    o = now; const { T } = o;
    if (!views) { views = [0, 1].map(() => ({ eye: new T.Vector3(), gaze: new T.Vector3() })); at = new T.Vector3(); props = createProps(T); load(T, o.low).then(r => { ({ K, looks } = r); }).catch(e => console.warn('[人物]', e)); }
    const t = performance.now(); dt = Math.min(.1, (t - last) / 1000); last = t; o.sec = daytime(); const d = o.clock - clock; clock = o.clock; jump = d < 0 || d > .7; tick++;
    [o.eye, o.camera].forEach((c, i) => { c.getWorldPosition(views[i].eye); c.getWorldDirection(views[i].gaze); }); // 車廂和車外是兩個場景、兩台鏡頭
  }
  function person(key, cast, look, wear) {
    let r = all.get(key); if (r) return r; const l = looks[cast % 20], rnd = dice(look >>> 0 || 1), w = outfit(l.id, rnd), P = K.person(l, 1, { ...w, ...wear });
    r = { P, key, rnd, kind: habit(look >>> 0), feetK: 0, sitting: K.hip(l, K.clips.get(P.sex + '_sit_chair_idle_neutral_01'), 0), standing: K.hip(l, K.clips.get(P.sex + '_idle_neutral_01'), 0), t: rnd() * 40, next: 4 + rnd() * 20, seen: 0, n: all.size, kid: l.id[0] === 'k', look9: look >>> 0, eat: 0 };
    r.fone = props.phone(); r.fone.visible = false; P.mesh.add(r.fone); r.geometry = { userData: {}, place9: (...a) => place(r, ...a) }; r.gear = { kind: r.kind, bag: w.bag ? 'pack' : 'none', mask: !!w.mask, action: 'idle' }; r.pose = p => { r.p = p; }; all.set(key, r); return r;
  }
  // 車上的人與上下車的人
  function actor(O, who) { if (!K) return null; const r = person('r' + O.pid + '/' + O.look, O.cast ?? O.pid, O.look, who.slot?.kind === 'seat' ? { bag: null } : null); r.O = O; return r; }
  // 月台上等車的人
  function waiting(key, A) { if (!K) return null; const r = person('w' + key, A.id, Math.imul(A.id + 1, 7919) + A.d * 1e3 | 0); r.O = null; return r; }

  const switchTo = (r, name, opt) => { if (r.P.name !== name) r.P.play(name, { ...opt, ...(jump || !r.posed) && { fade: .01 } }); };
  const table = new Map();
  // 坐下或起身時，照臀部高度找動作的時間點
  function seek(r, name, q) {
    const c = K.clips.get(r.P.sex + '_' + name), id = c.id; let h = table.get(id); if (!h) { h = Array.from({ length: 61 }, (_, i) => K.hip(r.P.look, c, i / 60 * c.dur)); const lo = Math.min(h[0], h[60]), hi = Math.max(h[0], h[60]); h = h.map(v => clamp((v - lo) / (hi - lo))); if (h[0] < h[60]) for (let i = 1; i < 61; i++) h[i] = Math.max(h[i], h[i - 1]); else for (let i = 59; i >= 0; i--) h[i] = Math.max(h[i], h[i + 1]); table.set(id, h); }
    const want = 1 - q, up = h[0] < h[60]; for (let i = 0; i < 60; i++) { const a = h[i], b = h[i + 1]; if (up ? b >= want && b > a : b <= want && b < a) return (i + clamp((want - a) / (b - a))) / 60 * c.dur; } return up ? c.dur : 0;
  }
  function place(r, d, x, y, along, turn, alpha, outside) {
    if (r.away) { r.seen = last; return; }
    const { P, O } = r, m = P.mesh, scene = outside ? o.out : o.car, a = turn + Math.atan2(d.s, d.c); if (m.parent !== scene) { scene.add(m); m.layers.set(outside ? 27 : 0); r.fone.traverse(c => c.layers.set(outside ? 27 : 0)); }
    m.position.set(d.x + x * d.c - along * d.s, d.y + y, d.z - x * d.s - along * d.c); m.rotation.y = a; m.visible = true; r.seen = last; if (O) r.kind = O.q > .999 ? moodAt(r.look9, o.sec, o.cabin?.kind) : habit(r.look9); if (r.alpha !== alpha) P.fade9(r.alpha = alpha); r.t += dt;
    const q = O?.q ?? 0, still = jump || !r.at, moved = still || !O ? 0 : Math.hypot(O.x - r.at[0], O.d - r.at[1]), hold = O?.grip ? O.hold || 0 : 0, phone = r.kind.startsWith('phone') && !O?.cargo && !(O?.school && r.kid); if (O) r.at = [O.x, O.d];
    const short = r.kid ? 0 : Math.max(0, .72 - P.look.leg); // 腿比較短的人坐前面一點、腳收近一點，小腿才不會被椅面切過
    let feet = 0, screen = 0, nod = 0, look = 0, roll = 0, bend = 0, tip = 0; P.arms = null; P.grab = null; P.pin = null; const arms = [];
    if (q > .001) { // 坐著，或正在坐下、起身
      const rising = r.q != null && q < r.q - 1e-6 ? true : r.q != null && q > r.q + 1e-6 ? false : r.rising ?? O.mc?.kind === 'rise'; r.rising = rising; feet = 1;
      if (q > .999) { if (!P.name?.startsWith('sit_chair')) { switchTo(r, 'sit_chair_idle_neutral_01', { at: r.rnd() * 12, fade: .6 }); r.next = r.t + 8 + r.rnd() * 25; } else if (r.t > r.next) { const around = P.name.endsWith('neutral_01') && !/sleep|eat/.test(r.kind) && !phone; P.play(around ? 'sit_chair_idle_look_around' : 'sit_chair_idle_neutral_01', { at: 0, fade: .8 }); r.next = r.t + (around ? 7 : 14 + r.rnd() * 30); } }
      else { const name = rising ? 'sit_stand_up_chair_01' : 'sit_down_chair_01'; switchTo(r, name, { rate: 0, loop: false, fade: .3 }); P.t = seek(r, name, q); }
      P.drop = ((O.seatH ?? .45) + .1 - r.sitting) * ease(q); P.pin = [0, (r.kid ? .02 : -.06 + short) * q, 1]; screen = phone && q > .999 ? 1 : 0; if (q > .999 && r.posed && (r.kind === 'sleep' || r.kind === 'eat')) { const w = O.windowSide ? wrap(O.windowSide * Math.PI / 2 - O.a) : 0, e = act(P, r.kind, r.look9, r.t, Math.abs(w) < 1.9 ? Math.sign(w) : 0); ({ nod, roll } = e); [bend, tip] = e.torso; if (e.arms) r.dish = e; }
      if (O.windowSide && q > .999) { const w = wrap(O.windowSide * Math.PI / 2 - O.a); if (Math.abs(w) < 1.9 && r.kind === 'window') look = clamp(w * .55, -.8, .8) * (.6 + .4 * Math.sin(r.t * .17)); }
    } else {
      P.drop = 0; const walking = O && !still && O.speed > .22 && O.gait > .3 || O && still && O.gait > .7;
      if (walking) switchTo(r, r.n % 2 ? 'walk_neutral_01' : 'walk_neutral_02', { at: r.rnd() * 1.1, fade: .3 });
      else if (P.clip?.stride || !P.name || P.name.startsWith('sit') || r.t > r.next) {
        const calm = O && (O.grip || hold), l = phone && !calm && P.sex === 'f' ? ['cell_phone_textmessage'] : phone ? ['idle_neutral_01', 'idle_neutral_02'] : calm ? ['idle_neutral_01', 'idle_neutral_02'] : O ? ['idle_neutral_01', 'idle_neutral_02', 'idle_waiting_01'] : ['idle_neutral_01', 'idle_neutral_02', 'idle_waiting_01', 'idle_look_around_01', P.sex === 'f' ? 'idle_look_around_02' : 'idle_neutral_04'], name = l[Math.floor(r.rnd() * l.length)];
        if (name !== P.name) switchTo(r, name, { at: r.rnd() * 4, fade: P.clip?.stride ? .35 : .8 }); r.next = r.t + 9 + r.rnd() * 14;
      }
      if (P.name === 'cell_phone_textmessage' || phone && !O?.grip && !hold) screen = 1;
    }
    r.q = q; if (P.clip.stride || q > .001 && q <= .999) { P.step(P.clip.stride ? 0 : dt, moved); if (P.clip.stride && P.fade < 1) P.fade = Math.min(1, P.fade + dt / P.span); } else P.step(dt);
    if (still && !r.posed) P.fade = 1;
    // 腳踩在安排好的位置，手抓住安排好的吊環
    const c = Math.cos(O?.a ?? 0), s = Math.sin(O?.a ?? 0), own = (X, D) => [(X - O.x) * c + (D - O.d) * s, (X - O.x) * s - (D - O.d) * c]; r.feetK = still ? feet : clamp(r.feetK + (feet ? dt : -dt) * 5);
    if (r.feetK > 0 && O?.shoes?.length > 1) { const B = P.look.bind; P.feet = [15, 19].map(u => { const left = B[(u + 2) * 7 + 4] > 0, S = O.shoes[left ? 1 : 0], [X, Z] = own(S.x, S.d); return [X, B[(u + 2) * 7 + 5] + (S.y || 0) + short * .5 * q, Z - short * 1.3 * q, r.feetK * (r.kid ? 1 - ease(q) : 1)]; }); } else P.feet = null;
    if (hold > .001) {
      const [X, Z] = own(O.grip.x, O.grip.d), g = grasp(P, [X, O.grip.h, Z], ease(hold), O.grip.h > 1.45), { side } = g.arm; arms.push(g.arm); P.grab = [g.grab];
      if (phone && side === 'l' && hold > .9 && !P.clip.stride) screen = 1;
    }
    // 旁邊有人坐，那一側的手肘就收進來
    if (q > .3 && O && o.list) { if (still || !r.near || (tick + r.n) % 10 === 0) { r.near = [0, 0]; for (const B of o.list) if (B !== O && B.q > .3) { const [X, Z] = own(B.x, B.d); if (Math.abs(Z) < .3 && Math.abs(X) < .62) r.near[+(X < 0)] = 1; } } } else r.near = null;
    P.tuck = r.near || r.tuck ? r.tuck = [0, 1].map(i => { const want = r.near?.[i] || 0, was = r.tuck?.[i] || 0; return still ? want : was + (want - was) * Math.min(1, dt * 3); }) : null;
    r.scr = still ? +(screen === 1) : clamp((r.scr || 0) + (screen === 1 ? dt : -dt) * 1.4); r.nod = still ? nod : (r.nod || 0) + (nod - (r.nod || 0)) * Math.min(1, dt * 2); r.look = still ? look : (r.look || 0) + (look - (r.look || 0)) * Math.min(1, dt * 1.6);
    for (const [k, v] of [['roll', roll], ['bend', bend], ['tip', tip]]) r[k] = still ? v : (r[k] || 0) + (v - (r[k] || 0)) * Math.min(1, dt * 2); P.roll = r.roll; const g = !outside && O && window.DriveScene?.jolt || 0; P.torso = r.bend || r.tip || g ? [r.bend + Math.sin(a) * g * .2, r.tip + Math.cos(a) * g * .18] : null; /* 自己開的車過彎太猛：人往外側歪 */ const meal = r.dish && r.kind === 'eat' && q > .999; r.eat = still ? +!!meal : clamp(r.eat + (meal ? dt : -dt) * 1.2);
    const glance = r.scr * (1 - ease(clamp(Math.sin(r.t * .23 + r.n) * 6 - 5))); P.nod = r.nod + (P.name === 'cell_phone_textmessage' ? 0 : .4) * glance; P.gaze = r.look;
    r.fone.visible = r.scr > .7;
    // 遠的人少算幾次；背後看不到的不算
    const { eye, gaze } = views[+outside]; m.updateMatrixWorld(); at.setFromMatrixPosition(m.matrixWorld).sub(eye); const far = at.length(), behind = at.dot(gaze) < -1.2; P.detail(far * 1.5); m.visible = !behind; const every = P.clip.stride ? far > 9 ? 2 : 1 : o.low ? far > 7 ? 4 : far > 3.5 ? 2 : 1 : far > 9 ? 3 : far > 5 && q > .999 ? 2 : 1; if (behind || r.posed && !still && (tick + r.n) % every) return;
    if (r.scr > 0) {
      const b = P.look.bind, C = r.posed ? P.on(4, [0, b[4 * 7 + 5], b[4 * 7 + 6]]) : [0, r.sitting + P.drop + .45, 0], both = r.kind === 'phone2' && !hold, e = texting(P, C, { low: (q > .5 ? -.01 : -.03) + .035 * Math.sin(r.n * 2.4), swipe: Math.max(0, Math.sin(r.t * 2.1)) ** 4, k: ease(r.scr), both }); r.both = both; arms.push(...e.arms); (P.grab ||= []).push(...e.grab);
    }
    r.lid = still ? +(roll !== 0) : clamp((r.lid || 0) + (roll ? dt : -dt) * 1.5); P.shut(ease(r.lid));
    if (r.eat > 0) { const k = ease(r.eat); for (const a of r.dish.arms) arms.push({ ...a, k }); (P.grab ||= []).push({ side: 'r', k, sticks: true }); if (!r.meal) m.add(r.meal = props.bento()); r.meal.traverse(c => c.layers.set(outside ? 27 : 0)); } if (r.meal) { r.meal.visible = r.eat > .7; P.mesh.material.wear.mask9.value.w = r.gear.mask && r.eat < .3 ? 1 : 0; } // 吃東西時口罩拿下來
    P.arms = arms.length ? arms : null; P.pose(); r.posed = true; if (r.fone.visible) props.hold(P, r.fone, r.both); if (r.meal?.visible) r.meal.put(r.dish, P);
  }
  function end() { for (const r of all.values()) if (r.seen !== last) { if (!r.away) { r.P.mesh.visible = false; r.at = null; } if (last - r.seen > 2500) { if (!r.away) r.P.dispose(); all.delete(r.key); } } }
  // 走出車門的人交出去，之後由月台的人潮接著走（見 ../../seat/cabin.mjs）
  function part(mesh) {
    for (const r of all.values()) if (r.P.mesh === mesh && !r.away) { const P = r.P; r.away = true; P.arms = P.grab = P.pin = P.feet = P.torso = null; P.drop = P.nod = P.roll = 0; for (const o of [mesh, r.fone]) o.traverse(c => c.layers.set(0)); return { P, fone: r.fone }; } return null;
  }
  // 現在在車上的人，車外要畫同一批
  const aboard = () => o?.list ? [...o.list].filter(O => Math.abs(O.x) < 1.5).map(O => ({ cast: (o.people[O.pid].cast ?? O.pid) % 20, look: O.look >>> 0, x: O.x, d: O.d, q: O.q })) : [];
  return { begin, actor, waiting, end, aboard, part, all, get ready() { return !!K; }, get now() { return o; } };
}
