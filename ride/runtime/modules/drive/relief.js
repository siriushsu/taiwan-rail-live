// 開車的人要下車：接班駕駛在車頭旁的月台上等，敬禮、交接，走進駕駛室把車開走。
// 鏡頭就是玩家的眼睛，剛從駕駛室走到月台上。每一段什麼時候演由 drive/ui/relief.js 決定。
// 位置都是 berth.js 的 [a, q, y]：a 離車頭停點往車尾幾公尺、q 離軌道中心往月台側、y 離月台地面。
import { load } from '../people/real/riders.mjs';
import { path } from './act.js';

const WHO = 'h6', WEAR = { bottom: '#2a3246' };   // 淺藍襯衫、深藍長褲，另外戴帽子
const EYE = 1.6, HEAD = 6, WALK = 1.35, PULL = 1.1;   // PULL：開走的加速度（公尺每秒平方）
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// 司機帽：照這個人眼睛與頭頂的位置做，跟著頭骨走
export function cap(T, look) {
  const [, ey, ez] = look.eye, y = ey + .06, z = ez + .02, P = [], C = [], I = [], navy = new T.Color('#1f2a40'), black = new T.Color('#10131a'), gold = new T.Color('#d9b45a');
  const ring = (rx, rz, h, dz, c, n = 28) => { const at = P.length / 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P.push(Math.sin(a) * rx, y + h, z + dz + Math.cos(a) * rz); C.push(c.r, c.g, c.b); } return at; };
  const join = (a, b, n = 28) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(a + i, a + j, b + i, b + i, a + j, b + j); } };
  // 帽圍、往外張開的帽身、微微隆起的帽頂
  join(ring(.103, .116, 0, 0, black), ring(.104, .118, .03, 0, black)); join(ring(.104, .118, .03, 0, navy), ring(.13, .145, .07, .006, navy)); join(ring(.13, .145, .07, .006, navy), ring(.122, .137, .08, .004, navy)); join(ring(.122, .137, .08, .004, navy), ring(.004, .004, .088, 0, navy));
  // 帽簷：前面一片往下斜
  const n = 14, inner = P.length / 3; for (let k = 0; k < 2; k++) for (let i = 0; i <= n; i++) { const a = mix(-1.12, 1.12, i / n), out = k * (.052 * Math.cos(a * .9) + .006); P.push(Math.sin(a) * (.104 + out), y + .004 - k * .026 * Math.cos(a), z + Math.cos(a) * (.117 + out)); C.push(black.r, black.g, black.b); }
  for (let i = 0; i < n; i++) I.push(inner + i, inner + i + n + 1, inner + i + 1, inner + i + 1, inner + i + n + 1, inner + i + n + 2);
  // 帽徽
  const badge = P.length / 3; for (const [x, h] of [[0, .062], [.016, .047], [0, .032], [-.016, .047]]) { P.push(x, y + h, z + .121 + (h - .03) * .75); C.push(gold.r, gold.g, gold.b); } I.push(badge, badge + 3, badge + 1, badge + 1, badge + 3, badge + 2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.name = '人物'; m.matrixAutoUpdate = false; m.frustumCulled = false; return m;
}
// 舉手禮：右手指尖到帽簷，手肘往外
export const salute = (look, k) => { const [, ey, ez] = look.eye, tip = [-.1, ey + .082, ez + .095], f = [.5, .8, .33]; return { side: 'r', at: tip.map((c, i) => c - f[i] * .175), elbow: [-1, -.42, .3], point: f, palm: [.38, -.5, .78], twist: .5, k }; };

export async function createRelief({ T, scene, j, lite, fine, sees, lamp, roll, seat = () => {}, alone = false }) {
  // D：上車的門離車頭幾公尺，沒有開著的門就走駕駛室的門。人站在門旁邊，不擋上下車的旅客
  const open = !alone && j.entry != null, D = open ? j.entry : 1.9, d = j.d, aside = open ? 1 : -.25, back = open ? .9 : 0;
  // 站的地方：先試車頭前面一點往回看（看得到整張車頭），不行再站到門後面往前看
  const spots = []; for (const s of [-1, 1]) for (const far of [3.1, 2.7]) for (const q of [1.9, 1.5, 2.4]) for (const near of [1, .8]) spots.push({ me: [D + s * (far + back), d + q, EYE], he: [D + s * aside, d + near, 0], s });
  const shot = p => [p.me, [mix(p.he[0], D, .35), p.he[1] - .28, 1.32], 58, 44], place = spots.find(p => fine(shot(p)) && sees(shot(p), [[...p.he.slice(0, 2), 1.5], [...p.he.slice(0, 2), .5]])); if (!place) return null;
  const view = shot(place), first = view[1].slice(), ahead = follow(), a = new T.Vector3(), b = new T.Vector3(); let P = null, hat = null, blob = null;
  if (!alone) {
    const { K, looks } = await load(T, lite), look = looks.find(l => l.id === WHO);
    P = K.person(look, 1, WEAR); hat = cap(T, look); P.mesh.add(hat); P.mesh.material.wear.lamp9 = lamp;
    blob = new T.Mesh(new T.PlaneGeometry(.7, .7).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float k;void main(){gl_FragColor=vec4(0.,0.,0.,.42*k*smoothstep(1.,.1,length(q)));}' })); blob.position.y = .015; P.mesh.add(blob);
    P.mesh.traverse(o => o.layers.set(27)); P.play('idle_neutral_01'); P.mesh.visible = false; scene.add(P.mesh); seat(false);   // 玩家下車了，駕駛室先空著
  }
  // 車開走時眼睛跟到哪裡。月台底端有牆的站，轉到牆邊就停，不盯著牆看
  function follow() {
    const [m, n] = place.me, x = [13, 10, 8, 6, 4.5, 3, 2, 1].find(x => sees([place.me], [[-x, d - 1.5, 2.1]])) ?? 0; if (x === 13) return null;
    const edge = Math.atan2(d - 1.5 - n, -x - m), turn = edge + .55 * Math.sign(wrap(Math.atan2(first[1] - n, first[0] - m) - edge)); return [m + 6 * Math.cos(turn), n + 6 * Math.sin(turn), 1.4];
  }
  let state = 'wait', t = 0, hold = 0, up = 0, nod = 0, bow = 0, gone = 0, yaw = null, walk = null, went = 0, away = 0, done = null;
  const [ha, hq] = place.he, finish = () => { done?.(); done = null; };
  function frame(dt) {
    t += dt; const x = Math.min(.1, dt);
    if (state === 'leave') { // 車開走：車畫在離停車點多遠的地方，眼睛跟著車頭轉過去
      away = Math.min(room, away + x * Math.min(14, PULL * t)); roll(away, Math.min(14, PULL * t)); const k = ease(clamp(t / 3.4)), to = ahead ?? [Math.max(-13, D - away - 3), d - 1.5, 1.25];
      for (let i = 0; i < 3; i++) view[1][i] = mix(first[i], to[i], k); if (t > 6 || away >= room) finish();
    }
    if (!P) return;
    let p = [ha, hq], look = [place.me[0], place.me[1]], moved = 0;
    if (walk) { const was = went; went = Math.min(walk.length, went + x * WALK * clamp(t / .35)); moved = went - was; const [w, q, dw, dq] = walk.at(went); p = [w, q]; look = [w + dw, q + dq]; gone = clamp((d + .12 - q) / .5); if (went >= walk.length) { walk = null; P.mesh.visible = false; state = 'in'; seat(true); finish(); return; } }
    if (state === 'in' || state === 'leave') { P.mesh.visible = false; return; }
    j.at(p[0], p[1], 0, a); j.at(look[0], look[1], 0, b); const want = Math.atan2(b.x - a.x, b.z - a.z); yaw = yaw == null ? want : yaw + wrap(want - yaw) * (1 - Math.exp(-x * (walk ? 8 : 4)));
    P.mesh.position.copy(a); P.mesh.rotation.y = yaw; P.mesh.visible = gone < .98; P.fade9(1 - gone); hat.visible = gone < .6; blob.material.uniforms.k.value = 1 - gone;
    if (moved > 0 && P.name !== 'walk_neutral_01') P.play('walk_neutral_01', { fade: .25 });
    hold = Math.max(0, hold - x); up = clamp(up + (hold > 0 ? x : -x) / .42); bow = Math.max(0, bow - x); nod += ((bow > .35 ? .34 : 0) - nod) * Math.min(1, x * 7);
    P.arms = up > 0 ? [salute(P.look, ease(up))] : null; P.nod = nod; P.torso = nod > .01 ? [nod * .35, 0] : null;
    P.step(P.clip.stride ? 0 : x, moved); if (P.clip.stride && P.fade < 1) P.fade = Math.min(1, P.fade + x / P.span); P.detail(3); P.pose();
    hat.matrix.fromArray(P.rig.boneMatrices, HEAD * 16); hat.matrixWorldNeedsUpdate = true; hat.material.emissive.set('#8c99b8').multiplyScalar(.35 * lamp.value);
  }
  // 停車點前面還有多長的軌道可以開
  let room = 0; for (let e = 0; e < 70; e += 5) { j.at(-e, 0, 0, a); j.at(-e - 5, 0, 0, b); if (a.distanceTo(b) < 4) break; room = e + 5; }
  const act = (s, go) => new Promise(ok => { finish(); state = s; t = 0; done = ok; go?.(); });
  return {
    shot: view, room, alone: !P, frame,
    /** 點個頭打招呼 */
    greet() { bow = .9; },
    /** 敬禮幾秒 */
    salute(sec = 1.8) { hold = sec; },
    /** 走進駕駛室 */
    board: () => P ? act('board', () => { hold = 0; went = 0; walk = path([[ha, hq], [mix(ha, D, .7), hq - .1], [D, d + .35], [D, d - .75]]); }) : Promise.resolve(),
    /** 把車開走。前面沒有軌道可畫就停在原地 */
    leave: () => room > 9 ? act('leave') : Promise.resolve(),
    dispose() { finish(); if (P) { seat(true); hat.geometry.dispose(); hat.material.dispose(); blob.geometry.dispose(); blob.material.dispose(); P.dispose(); P = null; } }
  };
}
