// 自己。第一人稱坐著時，低頭看得到自己的腿和手；第三人稱時看得到整個人，跟著走路、坐下、起身。
// 位置與坐下的時機由 ../../seat/seat.js 的 me 決定，這裡只負責身體。由 crowd.mjs 建立。
const SIT = 'sit_chair_idle_neutral_01', DOWN = 'sit_down_chair_01', UP = 'sit_stand_up_chair_01', IDLE = 'idle_neutral_01', HAIR = 'idle_touch_hair_01';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export async function createSelf({ T, K, root, world, angle, facing, perch, me }) {
  const own = { P: null, id: '', s: me.s, j: me.j, y: 0, base: me.y || 0, rot: 0, k: 0, v: 0, mode: 'stand', seat: null, arm: 0, t: 0, pack: 1 }, v = new T.Vector3();
  const still = () => own.mode === 'sit' ? SIT : me.pose === 'hair' ? HAIR : IDLE;
  async function wear(id) {
    own.id = id; const P = await K.make(id, 1); if (own.id !== id) { P.dispose(); return; }
    const old = own.P; P.suit(own.wear = me.wear); P.fade9(own.k); P.detail(0); P.play(still(), { at: 0 }); own.P = P; root.add(P.mesh); old?.dispose();
    if (own.mode === 'sit') settle(own.seat); else if (own.mode !== 'stand') own.mode = 'stand';
  }
  function settle(seat) {
    const { P } = own, [lift, fore] = perch(own, seat), r = P.name === DOWN ? P.root[2] : 0;
    own.mode = 'sit'; own.seat = seat; own.s = seat.s; own.j = seat.j - seat.way * fore; own.y = .03; own.rot = angle(own.s, 0, -seat.way); own.v = 0;
    P.drop = lift; P.play(SIT, { at: 0, fade: r ? .5 : 0 }); if (r) P.rebase(0, -r);
  }
  // 站在椅子前面多遠，坐下去臀部剛好落在椅面上
  const front = seat => .455 * own.P.look.leg / .82 + perch(own, seat)[1];
  function body(dt) {
    const { P } = own, a = me.act, to = a?.seat;
    if (me.seat && own.mode !== 'sit' && own.mode !== 'down') return settle(me.seat), 0;
    if (own.mode === 'stand' && to) { own.mode = 'turn'; own.seat = to; own.from = [own.s, own.j, own.rot]; P.play('walk_slow_01', { fade: .25 }); }
    if (own.mode === 'turn') {
      if (!to) own.mode = 'stand';
      else {
        const k = ease(clamp(a.t / me.turned)), [s, j, r] = own.from, r0 = own.rot, s1 = to.s, j1 = to.j - to.way * front(to), s0 = own.s, j0 = own.j;
        own.s = s + (s1 - s) * k; own.j = j + (j1 - j) * k; own.rot = r + wrap(angle(s1, 0, -to.way) - r) * k;
        if (a.t >= me.turned) { own.mode = 'down'; P.play(DOWN, { loop: false, fade: .3 }); P.rate = P.clip.dur / ((1 - me.turned) * a.span); }
        return Math.hypot(own.s - s0, own.j - j0) + Math.abs(own.rot - r0) * .25; // 原地轉身也踏步
      }
    }
    if (own.mode === 'down') {
      const k = clamp(P.t / P.clip.dur), lift = perch(own, own.seat)[0]; own.y = .03 * k; P.drop = lift * k;
      if (P.over) settle(own.seat); else if (!to && !me.seat) { own.mode = 'up'; P.play(UP, { loop: false, fade: .3 }); P.t = P.clip.dur * (1 - k); P.rate = P.clip.dur / 1.15; } // 坐到一半改變主意
      return 0;
    }
    if (own.mode === 'sit' && !me.seat) { own.mode = 'up'; P.play(UP, { loop: false, fade: .3 }); P.rate = P.clip.dur / 1.15; }
    if (own.mode === 'up') {
      const k = 1 - clamp(P.t / P.clip.dur); own.y = .03 * k; P.drop = perch(own, own.seat)[0] * k; if (!P.over) return 0;
      const r = P.root[2]; own.j -= own.seat.way * r; own.y = P.drop = 0; own.mode = 'stand'; P.play(IDLE, { at: 0, fade: .35 }); P.rebase(0, -r); return 0; // 這一格先接好，下一格才開始走
    }
    if (own.mode === 'sit') return 0;
    // 站著：跟在 me 後面一點點，起步與停步才不會硬切
    const ds = me.s - own.s, dj = me.j - own.j, d = Math.hypot(ds, dj);
    if (d > 1.6 || own.k <= 0 && !me.near) { own.s = me.s; own.j = me.j; own.base = me.y || 0; own.v = 0; own.rot = facing(); if (P.name !== still()) P.play(still(), { at: 0, fade: .3 }); return 0; }
    const f = 1 - Math.exp(-dt / .13), moved = d * f; own.s += ds * f; own.j += dj * f; own.base += ((me.y || 0) - own.base) * f; own.v += (moved / Math.max(dt, .001) - own.v) * (1 - Math.exp(-dt / .1));
    if (me.ride && (me.pace || 0) < .3) { if (P.name !== still()) P.play(still(), { at: 0, fade: .35 }); own.rot += wrap(angle(own.s, Math.sign(ds) || 1, 0) - own.rot) * (1 - Math.exp(-dt / .2)); return 0; } // 手扶梯上站著
    if (own.v > .16 && d > .012) { const n = own.v > 1.75 ? 'walk_fast_01' : 'walk_neutral_01'; if (P.name !== n) P.play(n, { fade: .3 }); { const a = wrap(angle(own.s, ds / d, dj / d) - own.rot); own.rot += clamp(a * (1 - Math.exp(-dt / .14)), -7 * dt, 7 * dt); } }
    else {
      if (P.name !== still()) P.play(still(), { at: 0, fade: .35 });
      if (me.face) { const a = wrap(facing() + Math.PI - own.rot); if (Math.abs(a) > .5) own.rot += a * (1 - Math.exp(-dt / .3)); } // 看鏡頭時身體也轉過來
    }
    return own.v > 2.4 ? moved * 2.4 / own.v : moved; // 快走時腳步不跟著加密
  }
  // 揮手、歡呼：手的位置照這個人的手臂長度算
  function gesture(dt) {
    const { P } = own, l = P.look, on = (me.pose === 'wave' || me.pose === 'cheer') && (own.mode === 'sit' || own.mode === 'stand' && own.v < .16), both = own.pose === 'cheer';
    if (on) { if (own.arm <= 0 || own.pose === me.pose) own.pose = me.pose; } own.arm = clamp(own.arm + (on && own.pose === me.pose ? dt : -dt) / .4); own.t += dt; if (own.arm <= 0) { P.arms = null; return; }
    const long = Math.hypot(l.rest[39], l.rest[40], l.rest[41]) + Math.hypot(l.rest[42], l.rest[43], l.rest[44]), k = ease(own.arm), w = Math.sin(own.t * 7.2), arms = [];
    for (const side of both ? ['l', 'r'] : ['r']) {
      const b = side === 'l' ? 8 : 12, x = side === 'l' ? 1 : -1, S = P.on(b, [l.bind[b * 7 + 4], l.bind[b * 7 + 5], l.bind[b * 7 + 6]]);
      arms.push(both ? { side, k, at: [S[0] + x * long * (.3 + .02 * w), S[1] + long * .86, S[2] + long * .08], elbow: [x, -.1, .1], point: [x * .22, 1, 0], palm: [0, 0, 1] }
        : { side, k, at: [S[0] + x * long * (.42 + .1 * w), S[1] + long * .4, S[2] + long * .24], elbow: [x * .9, -1, -.1], point: [x * (.12 + .42 * w), 1, .06], palm: [0, 0, 1] });
    }
    P.arms = arms;
  }
  function frame(dt, eye) {
    if (me.who !== own.id) wear(me.who); const { P } = own; if (!P) return false;
    if (me.wear !== own.wear) P.suit(own.wear = me.wear);
    const moved = body(dt), out = me.out > .12;
    if (me.wear?.bag) { own.pack = clamp(own.pack + (own.mode === 'stand' || own.mode === 'turn' || me.fitting ? dt : -dt) / .4); P.mesh.material.wear.bag9.value.w = own.pack; } // 坐下時收起背包，才不會穿過椅背；挑造型時照樣看得到
    own.k = clamp(own.k + (!me.near && (out || own.mode === 'sit' && me.seat) ? dt : -dt) / .3); P.mesh.visible = own.k > 0; if (own.k !== own.shown) P.fade9(own.shown = own.k);
    if (!P.mesh.visible) { P.step(dt, moved); return false; }
    const sunk = own.base < -.05 || me.lid && own.base > .5; if (sunk !== P.sunk) { P.sunk = sunk; P.mesh.traverse(o => { o.renderOrder = sunk ? -3 : 0; }); } // 在高架站樓梯口底下，要跟著站廳先畫
    (me.world || world)(own.s, own.j, own.y + (own.base || 0), v); P.mesh.position.copy(v); P.mesh.rotation.y = own.rot;
    // 臉朝你看的方向；拍照選了看鏡頭，就看鏡頭。動作裡頭本來就會轉，所以拿上一格臉的方向來補差多少
    const l = P.look.bind, to = [P.on(6, [l[46], l[47], l[48]]), P.on(6, [l[46], l[47], l[48] + 1])], f = to[1].map((x, i) => x - to[0][i]); let a, up, see = out;
    if (me.face) { const x = eye.x - v.x, z = eye.z - v.z; a = wrap(Math.atan2(x, z) - own.rot); up = Math.atan2(eye.y - v.y - to[0][1] - .08, Math.hypot(x, z)); }
    else { a = wrap(facing() - own.rot); up = clamp(me.pitch / 57.3 * .5 + .1, -.35, .25); }
    if (Math.abs(a) > 2.1) see = false; const ek = 1 - Math.exp(-dt * 4);
    P.gaze = clamp(P.gaze + (see ? wrap(clamp(a, -1.25, 1.25) - Math.atan2(f[0], f[2])) : -P.gaze) * ek, -1.3, 1.3); P.nod = clamp(P.nod + (see ? Math.atan2(f[1], Math.hypot(f[0], f[2])) - clamp(up, -.5, .5) : -P.nod) * ek, -.5, .6);
    gesture(dt); P.step(dt, moved); P.pose();
    if (me.out < .25) { const M = P.rig.boneMatrices; M.fill(0, 96, 108); M.set(P.on(5, [l[46], l[47], l[48]]), 108); } // 第一人稱：頭縮到脖子裡，鏡頭才不會在頭裡面
    return true;
  }
  await wear(me.who);
  return { own, frame };
}
