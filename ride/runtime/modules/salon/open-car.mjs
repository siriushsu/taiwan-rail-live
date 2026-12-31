// 糖鐵觀光客車的車內：四面敞開，沒有玻璃。車身跟車外是同一個模型（outside/shed-sugar.mjs），
// 坐在第二節的最後一排，往前看得到前一節客車與機車，過彎時各自轉向。
// 座標：地板 y=0，z 往車頭是負的；d 沿行車方向，d=-z。
import { sugars, openCar, OPEN, solid } from '../../../tra/runtime/modules/outside/shed-sugar.mjs';
import { smalls } from '../../../tra/runtime/modules/outside/shed-small.mjs';
import { seedOf, blind } from './coach.mjs';
export { seedOf, blind };
export const key = 'open';
export const CARS = { tscopen: { name: '觀光客車' } };
const LOCOS = { ...sugars, tsc346: smalls.tsc346 };
// 借用的車包眼睛站在走道上，這裡要坐著看：車身往前後挪到最後一排對準眼睛，地板墊高
export const EYE = { x: .224, z: 2.88, d: -2.576 }, LIFT = .22;
const ROW = OPEN.bench[0] + .03, HALF = openCar.lengthM / 2, DECK = OPEN.floor + .015;
const AT = { x: EYE.x, y: LIFT - DECK, z: EYE.z + ROW };

// 給乘客模組的座位表。cam139 是鏡頭，前方 2.8 公尺不坐人；這裡四面都看得出去，往後放，只空兩排。中間的位子也空著，才看得到機車。
// 只有兩站，坐下就坐到終點（rise 大於 0 的座位不參加中途上下車）
export function table(id) {
  const seats = openCar.sit.filter(([x]) => x).map(([x, z], i) => ({ i, x, d: z + .02, f: x < 0 ? -1 : 1, yaw: Math.PI, bench: false, id: id + '-' + (i + 1), h: OPEN.seat + LIFT, rise: LIFT }));
  return { id, kind: 'forest', cap: 9, W: 1.02, H: 1.62, d0: -2.5, end: 2.5, doors: [2.01], gap: .78, doorH: 1.4, seatY: OPEN.seat, depth: .4, partition: -9, aisle: 0, origin: { x: 0, d: -(EYE.d - EYE.z + AT.z) }, cam139: { x: 0, d: ROW - 1.45 }, seats, holds: [], stands: [], leaves: [], decks: [-1, 1].map(f => ({ f, d: 0, width: 1.02, length: 5 })) };
}

// 接在內裝材質的編號後面：25 上漆的木條、26 上漆的鐵件、27 順著車長的木地板（勝利號）
export const CLOTH = `
  if(t6==25.){
   float a6=length(fwidth(flat6)),g6=noise6(vec2(P6.x*5.,(P6.y+P6.z)*120.))*.6+noise6(vec2(P6.x*17.+3.,(P6.y+P6.z)*310.))*.4;
   outgoingLight=base6*mix(.84+.30*g6,1.,clamp(a6*55.,0.,1.));
  }else if(t6==27.){
   float a6=length(fwidth(P6.xz)),g6=noise6(vec2(P6.x*95.,P6.z*2.6))*.6+noise6(vec2(P6.x*260.,P6.z*7.))*.4;
   outgoingLight=base6*mix(.74+.46*g6,1.,clamp(a6*40.,0.,1.));
  }else if(t6==26.){
   float f6=pow(1.-clamp(-dot(d6,n6),0.,1.),4.);outgoingLight=base6*(.97+.05*noise6(flat6*vec2(9.,11.)))+vec3(.12,.14,.16)*f6;
  }
  // 燈在車頂`;

/** 底子的門、椅子、燈、假人都收掉。玻璃縮成一點，左右窗的視角才不會找到它們 */
export function clear({ b, room, group, main, undo }) {
  room.floor = LIFT; for (const h of [...b.runs.keys()]) b.hide(b.pick(h));
  for (const g of group.parent.children) for (const o of g.children) {
    if (!o.isMesh || o === main || /旅客135$|^人物/.test(o.name)) continue;
    o.visible = false; undo.push(() => { o.visible = true; });
    if (o.material.uniforms?.room135) { const A = o.geometry.attributes.position, old = A.array.slice(); A.array.fill(0); A.needsUpdate = true; undo.push(() => { A.array.set(old); A.needsUpdate = true; }); }
  }
}
// 模型的 z 往車頭是正的，車內往車尾是正的：轉半圈（x 也反過來），才不會變成鏡像
export const stamp = (k, S, z, AT) => { const o = k.p.length / 3, TYPE = [26, 25, 26, 24, 27]; for (let i = 0; i < S.kind.length; i++) { const e = .42 + .58 * S.shade[i], w = S.kind[i] < 0 ? 0 : TYPE[S.kind[i]]; k.col.setRGB(S.col[i * 3] * e, S.col[i * 3 + 1] * e, S.col[i * 3 + 2] * e); k.put(AT.x - S.p[i * 3], AT.y + S.p[i * 3 + 1], z - S.p[i * 3 + 2], -S.n[i * 3], S.n[i * 3 + 1], -S.n[i * 3 + 2], w * 4 + .5, .5); } for (const i of S.faces) k.i.push(o + i); };
// 面的朝向照法線翻正
export const trim = k => { const { p, n, i: I } = k; for (let t = 0; t < I.length; t += 3) { const [a, c, d] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(j => p[c + j] - p[a + j]), v = [0, 1, 2].map(j => p[d + j] - p[a + j]); if ((u[1] * v[2] - u[2] * v[1]) * n[a] + (u[2] * v[0] - u[0] * v[2]) * n[a + 1] + (u[0] * v[1] - u[1] * v[0]) * n[a + 2] < 0) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; } return k; };
/** 左右窗的視角從玻璃量窗的位置：在窗洞放看不見的框，[x, z 起, z 迄, 下緣, 上緣] */
export function frames({ T, group, main, undo }, list) {
  const frame = new T.BufferGeometry(), P = list.flatMap(([x, a, c, lo, hi]) => [[a, lo], [c, lo], [c, hi], [a, lo], [c, hi], [a, hi]].flatMap(([z, y]) => [x, y, z]));
  frame.setAttribute('position', new T.Float32BufferAttribute(P, 3)); const box = new T.Mesh(frame, new T.ShaderMaterial({ uniforms: { room135: { value: 0 } } })); box.name = '窗框'; box.visible = false; box.position.copy(main.position); group.add(box); undo.push(() => { box.removeFromParent(); frame.dispose(); box.material.dispose(); });
}

export function build({ T, b, k, room, group, main, tier, undo }) {
  const low = tier === 'light', cache = new Map(), body = p => cache.get(p) || (cache.set(p, solid(T, p, low)), cache.get(p));
  clear({ b, room, group, main, undo });
  stamp(k, body(openCar), AT.z, AT); trim(k);
  const post = OPEN.posts; frames({ T, group, main, undo }, [-1, 1].flatMap(f => post.slice(1).map((p, i) => [AT.x + f * OPEN.wide, AT.z - p, AT.z - post[i], AT.y + 1.54, AT.y + OPEN.eave])));
  // 前面那一節客車與機車。cut 是自己這節的前緣，front 是模型的後緣；每節照自己那段軌道轉（ride-in6.js 的 sway）
  const ahead = (material, people) => {
    const cars = [], loco = (LOCOS[window.trip23?.stock?.body] || LOCOS.tschitachi)({ i: 0 }), front = AT.z + HALF, own = k.mesh(material).geometry, g = trim((q => (stamp(q, body(loco), front - loco.lengthM / 2, AT), q))(new k.constructor())).mesh(material).geometry, inv = main.matrixWorld.clone().invert(), flip = new T.Matrix4().makeTranslation(2 * AT.x, 0, 0).multiply(new T.Matrix4().makeScale(-1, 1, 1));
    for (const geo of low ? [g] : [own, g]) { const c = new T.Group(), m = new T.Mesh(geo, material); c.name = '前面的車廂'; c.matrixAutoUpdate = m.matrixAutoUpdate = false; c.add(m); group.add(c); cars.push(c); undo.push(() => { c.removeFromParent(); geo.dispose(); }); }
    // 前一節的人：同一群人左右對調
    const folk = low ? [] : people.map(o => { const m = new T.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.matrix.copy(flip).multiply(inv).multiply(o.matrixWorld); m.frustumCulled = false; cars[0].add(m); return m; });
    return { s: NaN, cut: AT.z - HALF, front, pitch: openCar.lengthM, cars, people: folk };
  };
  return { kind: 'open', ahead };
}
