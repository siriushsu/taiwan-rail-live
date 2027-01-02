// 本車的外觀：整列車照軌道擺好，每格跟著車頭位置走；近看的轉向架、影子與雨水也在這裡。
import { make } from '../../fleet/c137/train136.mjs';
import { reskin, glazing, roundNose } from './skin.mjs';
import { createCabin } from './cabin.mjs';
import { seedOf } from '../../../../runtime/modules/salon/coach.mjs';
import { layout } from '../../fleet/c137/sizes.mjs';
import { bogieParts } from './bogie.mjs';
import { createSpray } from './spray.mjs';
import { createGlow } from './glow.mjs';
import * as plain from './skin-all.mjs';
import { shapeOf } from './cars.mjs';
import { trucksOf, lampsOf, smooth, noseOf } from './own-all.mjs';
import { createCabin as createRoom, boxOf } from './cabin-all.mjs';
import { loadForm, tintOf, frontOf } from './form-data.mjs';
import { createForm } from './form.mjs';
import { createTrim } from './shed-xmas.mjs';
import { createFreight } from './freight.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// kit 是 cars.mjs 裡這款車的資料，wear 是自製列車的塗裝與編組，dress 是聖誕燈光列車
// freight：{ coach, count } 拉貨車。機車照原樣蓋一輛（有煤水車的兩節），後面的貨車另外畫（freight.mjs）
export async function createOwn({ T, model, run, low, touch, kit = null, wear = null, dress = null, freight = null }) {
  if (wear && kit) kit = wear.kit;
  if (freight && kit) kit = { ...kit, n: kit.tender ? 2 : 1 };
  const stock = kit?.form ? await loadForm(kit.form) : null, data = stock && wear ? await wear.form(stock) : stock, to = run.to.replace(/^臺/, '台'); // Blender 做的車身
  const tint = wear?.tint || kit?.tint, spec = { model: kit?.model || model, count: kit?.n || 12, destination: to, trainNo: run.train, quality: low ? 'low' : 'high', line: 'tra', bare: true, form: !!data, tint: data ? tintOf(data, tint) : tint };
  const train = make(spec), parts = train.parts, root = new T.Group(), n12 = parts.length; root.name = '本車外觀';
  for (const c of train.cars) { c.object.matrixAutoUpdate = false; root.add(c.object); }
  let at = 0; const mids = parts.map(p => { const m = at + p.lengthM / 2; at += p.lengthM; return m; });
  train.update({}); // 先掛上車身，才拿得到材質
  const lod = root.children.find(o => o.isLOD), body = lod.children[0], atlas = { light: body.material.uniforms.atlas.value }, shapes = kit && parts.map(p => shapeOf(p, atlas)), more = kit && plain.extras(T, shapes, { ...kit, rows: kit.seat === 'recline', box: shapes.some(s => !s.empty) ? boxOf(model, shapes, kit) : [1.9, 2.5, 1.2] });
  const U = reskin(T, body.material, kit && { ...plain, swaps: kit.look?.(plain.swaps) || plain.swaps, uniforms: more }); if (low) U.fine90.value = 0; if (!data) kit ? smooth(parts, body) : roundNose(parts, body); if (!data) wear?.paint(T, parts, body);
  // 日光在場景開始畫的時候才定案，提早讀會讀到別的值，整片車身就一格亮一格暗
  const before = body.onBeforeRender; body.onBeforeRender = (r, scene, cam) => { light(scene); before(r, scene, cam); };

  const form = data && createForm(T, { data, parts, uniforms: body.material.uniforms, body, low, lite: touch, to, run, coat: wear?.coat(T, parts) }); if (form) { root.add(form.root); body.material.visible = false; }

  // 車廂裡面與乘客：省電畫質不載，沿用畫在玻璃上的簡化版
  const front = i => form ? frontOf(parts[i]) : noseOf(parts, body, atlas, i), cabin = low || freight ? null : kit ? await createRoom({ T, key: model, kit, shapes, mids, uniforms: body.material.uniforms, holes: more.holes90.value, seed: seedOf(run.train), lite: touch, front }) : await createCabin({ T, parts, layout, front, uniforms: body.material.uniforms, seed: seedOf(run.train), lite: touch }), glass = cabin && !form ? glazing(T, body) : null;
  if (cabin) { if (glass) root.add(glass.mesh); U.seats90.value = cabin.table; U.bays90.value = cabin.bays; if (kit) { more.cols90.value.set(cabin.cols); more.ncol90.value = cabin.cols.length; } else for (const [i, l] of cabin.plans.entries()) U.doors90.value[i].set(l.doors[0], l.doors[1]); }

  const own1 = parts[1]?.tender ? 1 : 0, sign = wear?.letter(T, train.cars[own1].object, parts[own1], shapes?.[own1]); // 有煤水車的寫在煤水車上

  const trim = dress ? createTrim(T, train.cars, parts, low) : null; // 聖誕燈光列車的彩繪與燈串

  // 貨車：接在機車（與煤水車）後面
  const goods = freight ? createFreight(T, freight) : null, head9 = at; if (goods?.root) root.add(goods.root); else if (goods) for (const w of goods.wagons) root.add(w.object);

  // 轉向架與輪對
  const gear = kit ? trucksOf(T, parts, low || touch) : (() => { const g = bogieParts(T, parts[0], low || touch), h = parts[0].truck / 2; g.R = g.radius; g.n = n12 * 2; g.rods = []; return { sets: [g], cars: parts.map((_, i) => ({ units: [{ set: g, at: [{ z: h, k: i * 2 }, { z: -h, k: i * 2 + 1 }], axle: parts[0].axle }], chord: h })) }; })();
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .35 });
  const inst = (g, m, k) => { const o = new T.InstancedMesh(g, m, k); o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); root.add(o); return o; };
  for (const g of gear.sets) { g.trucks = inst(g.body, metal, Math.max(1, g.n)); g.per = g.wheels || [1, -1]; g.wheels = inst(g.set, metal, Math.max(1, g.n * g.per.length)); g.trucks.name = '轉向架'; g.wheels.name = '輪對'; g.trucks.receiveShadow = g.wheels.receiveShadow = true; g.spots = new Float32Array(g.trucks.instanceMatrix.array.length); g.turns = new Float32Array(g.wheels.instanceMatrix.array.length); for (const r of g.rods) { r.mesh = inst(r.geo, metal, g.n * 2); r.mesh.name = '連桿'; } }
  // 影子：場景的陽光影子用簡化的車廂投；車底另外壓一層暗
  const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), hull = new T.BoxGeometry(1, 1, 1);
  const blocks = parts.flatMap((p, i) => (p.cast || [null]).map(b => [i, b])), cast = inst(hull, ghost, blocks.length); cast.castShadow = true; cast.name = '車廂影子'; cast.renderOrder = -4;
  const dark = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { k: { value: .8 } },
    vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float k;varying vec2 q;void main(){float a=(1.-smoothstep(.34,1.,abs(q.x)))*(1.-smoothstep(.97,1.,abs(q.y)));gl_FragColor=vec4(0.,0.,0.,a*k);}' });
  const flat = new T.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const under = inst(flat, dark, n12); under.name = '車底暗部'; under.renderOrder = 2;

  // 車窗的光與車底的暗：由窗外的材質照真正的表面算，省電畫質只留車底那一層薄薄的暗
  const coach = shapes?.find(s => s.glass.length && !s.empty), glow9 = low || freight ? null : createGlow(T, { parts, mids, shapes, layout, half: coach ? coach.skin - .05 : 1.35, height: coach ? coach.cy : 2.35 }); under.visible = !glow9;
  // 光暈直接算成像素，不經過 canvas：Safari 讀 canvas 會加防追蹤的雜訊，淡的地方會變成一顆顆彩點
  const H = 128, dots = new Uint8Array(H * H * 4).fill(255); for (let i = 0; i < H * H; i++) { const u = (i % H + .5) / H * 2 - 1, v = ((i / H | 0) + .5) / H * 2 - 1, r = Math.min(1, u * u + v * v); dots[i * 4 + 3] = 255 * Math.min(1, .75 * Math.exp(-r * 95) + .4 * Math.exp(-r * 11) * (1 - r) ** 2); }
  const halos = new T.DataTexture(dots, H, H); halos.magFilter = halos.minFilter = T.LinearFilter; halos.needsUpdate = true; const white = new T.SpriteMaterial({ map: halos, color: '#fff3d8', blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), red = white.clone(); red.color.set('#ff2a18');
  const lamps = (kit ? (form ? form.lamps() : lampsOf(T, parts, body, n12 - 1)).map(l => [l.i, [l.at.toArray()]]) : [0, n12 - 1].map(i => [i, [[.92, 1.99, 9.95], [-.92, 1.99, 9.95], [.7, 1.89, 10.28], [-.7, 1.89, 10.28]]])).flatMap(([i, list]) => list.map(([x, y, z]) => { const o = new T.Sprite(i ? red : white); o.userData = { i, at: new T.Vector3(x, y, z) }; o.renderOrder = 4; root.add(o); return o; }));

  const spray = createSpray(T, { mids, parts, low, touch, ...kit && { half: parts[0].width / 2, lid: parts[0].splash?.(mids[0], parts[0].lengthM), axles: gear.cars.flatMap((g, i) => g.units.flatMap(u => u.at.flatMap(({ z }) => (u.set.per.length > 1 ? [1, -1] : [0]).map(e => mids[i] - (parts[i].flip ? -z : z) - e * u.axle / 2)))) } }); root.add(spray.mesh);

  const up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), m = new T.Matrix4(), m2 = new T.Matrix4(), m3 = new T.Matrix4(), sc = new T.Vector3(), view = new T.Frustum(), ball = new T.Sphere();
  let clock = 0, halo9 = .3, far9 = 1, was = null; const col = new T.Color();
  // 軌道上一點的座標框：y 朝上、z 朝里程行進方向
  function basis(n, s, w, half, out) {
    const p = n.at(s + w * half), q = n.at(s - w * half); a.set(p.x, p.y, p.z); b.set(q.x, q.y, q.z);
    z.subVectors(a, b).normalize(); x.crossVectors(up, z).normalize(); y.crossVectors(z, x);
    return out.makeBasis(x, y, z).setPosition(a.add(b).multiplyScalar(.5));
  }
  function place(scene, n, st, dt) {
    if (root.parent !== scene) scene.add(root);
    const w = n.reverse23 ? -1 : 1, s0 = st.s;
    if (was != null && Math.abs(s0 - was) < 60) for (const g of gear.sets) g.spin = (g.spin || 0) + (s0 - was) * w / g.R; was = s0;
    for (const [i, c] of train.cars.entries()) {
      const s = s0 - w * mids[i], p = parts[i], tr = gear.cars[i], low9 = kit ? Math.min(.55, p.floor || .55) : .55;
      basis(n, s, w, tr.chord, c.object.matrix);
      const e = c.object.matrix.elements;
      for (const [k, [j, b]] of blocks.entries()) if (j === i) { const [z, l, w, lo, hi] = b || [0, p.bodyLengthM, p.width - .1, low9, p.roof]; m.copy(c.object.matrix).multiply(m2.makeTranslation(0, (hi + lo) / 2, z)).scale(sc.set(w, hi - lo, l)); cast.setMatrixAt(k, m); }
      m.copy(c.object.matrix).multiply(m2.makeTranslation(0, -.13, 0)).scale(sc.set(p.width * 1.75, 1, p.lengthM)); under.setMatrixAt(i, m);
      if (p.flip) { e[0] *= -1; e[1] *= -1; e[2] *= -1; e[8] *= -1; e[9] *= -1; e[10] *= -1; }
      c.object.matrixWorldNeedsUpdate = true; c.object.visible = true;
      for (const { set, at, axle } of tr.units) for (const { z: q, k } of at) {
        const mid = s + w * (kit && p.flip ? -q : q), ax = axle / 2; basis(n, mid, w, ax, m); m.toArray(set.spots, k * 16);
        for (const [g, f] of set.per.entries()) m2.copy(m).multiply(m3.makeRotationX(set.spin || 0).setPosition(0, set.R, f * ax)).toArray(set.turns, (k * set.per.length + g) * 16);
        for (const r of set.rods) for (const [g, e] of [1, -1].entries()) r.mesh.setMatrixAt(k * 2 + g, m2.copy(m).multiply(r.pose(m3, e, set.spin || 0)));
      }
    }
    for (const o of [...gear.sets.flatMap(g => g.rods.map(r => r.mesh)), cast, under]) o.instanceMatrix.needsUpdate = true;
    for (const g of goods?.wagons || []) { basis(n, s0 - w * (head9 + g.mid), w, g.half, g.object.matrix); g.object.matrixWorldNeedsUpdate = true; } goods?.sync?.();
    weather(st, dt);
    const cave = clamp(st.cover47 || 0); // 地下是 1、露天是 0
    train.update({ night: st.night, rain: 0, tunnel: cave, shade: 1 });
    const dim = Math.max(st.night || 0, cave), glow = Math.max(dim, U.wet90.value * .2);
    const env = window.RideEnv, dusk = env?.state?.on && !env.state.manual ? clamp((env.look.N - .2) / .4) : st.night || 0, lit = Math.max(dusk, cave); // 窗光：天黑慢慢亮、天亮慢慢收，白天在露天不照
    form?.berth({ mids, s0, w, lit, cave, gate: st.gate, length: n.length });
    glow9?.place(scene, n, s0, w, lit > .02 ? 2.8 * lit * lit : 0, dark.uniforms.k.value); red.opacity = .2 + .6 * glow;
    const level = window.DriveScene?.beam ?? 1; white.opacity = [0, .12 + .8 * glow, .4 + .6 * glow][level]; far9 = level > 1 ? 1.6 : 1; if (more) more.beam9.value = [0, 1, 1.5][level]; // 開列車的車燈：關、近光、遠光
    halo9 = .3 + .9 * glow; trim?.frame(performance.now() / 1000, lit);
    root.updateMatrixWorld(true);
  }
  // 跟場景同一組日光、天光與霧
  function light(scene) {
    const hemi = scene.children.find(o => o.isHemisphereLight), sun = scene.children.find(o => o.isDirectionalLight); // 不記著：換站之後舊的場景才放得掉
    const v = (u, c, k) => u.value.set(c.r * k, c.g * k, c.b * k);
    if (hemi) { v(U.hemiSky90, hemi.color, hemi.intensity); v(U.hemiLand90, hemi.groundColor, hemi.intensity); }
    if (sun) { v(U.sunCol90, sun.color, sun.intensity); U.sunDir90.value.subVectors(sun.position, sun.target.position).normalize(); }
    if (scene.fog) { v(U.haze90, scene.fog.color, 1); U.mist90.value = scene.fog.density; }
  }
  function weather(st, dt) {
    const rain = window.RideEnv?.look?.rain ?? st.rain;
    clock = (clock + dt) % 600; U.clock90.value = clock; U.run90.value = st.v / 3.6;
    U.rain90.value = clamp(rain * 1.4); U.wet90.value += (clamp(rain * 2.2) - U.wet90.value) * (1 - Math.exp(-dt / 1.2));
    metal.roughness = .62 - .34 * U.wet90.value; dark.uniforms.k.value = .82 - .25 * (st.night || 0);
  }
  // 只畫鏡頭看得到的車廂與轉向架；細的模型只給夠近的
  const FINE = touch ? 26 : 60;
  function inView(cam) {
    cam.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, m2.copy(cam.matrixWorld).invert()));
    const seen = train.meta.visible.filter(i => { ball.center.setFromMatrixPosition(train.cars[i].object.matrix); ball.radius = parts[i].lengthM / 2 + 3; return view.intersectsSphere(ball); });
    for (const g of gear.sets) g.trucks.count = g.wheels.count = 0;
    for (const i of seen) for (const { set: g, at } of gear.cars[i].units) { const w = g.per.length; for (const { k } of at) { g.trucks.instanceMatrix.array.set(g.spots.subarray(k * 16, k * 16 + 16), g.trucks.count++ * 16); g.wheels.instanceMatrix.array.set(g.turns.subarray(k * w * 16, (k + 1) * w * 16), g.wheels.count * 16); g.wheels.count += w; } }
    for (const g of gear.sets) for (const o of [g.trucks, g.wheels]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
    return seen;
  }
  function draw(cam, n, st, dt, along) {
    lod.update(cam); const seen = inView(cam), fine = train.meta.near.filter(i => a.setFromMatrixPosition(train.cars[i].object.matrix).distanceTo(cam.position) < FINE + parts[i].lengthM / 2);
    // 光暈往鏡頭挪一點才不會切進車頭，從側後方看就收掉
    for (const o of lamps) { const M = train.cars[o.userData.i].object.matrix; o.position.copy(o.userData.at).applyMatrix4(M); x.subVectors(cam.position, o.position); const far = x.length(); x.divideScalar(far); y.setFromMatrixColumn(M, 2); const k = clamp((x.dot(y) + .1) / .6); o.position.addScaledVector(x, Math.min(.5, far * .1)); o.scale.setScalar(Math.max(.001, k * halo9 * (o.userData.i ? .7 : far9))); }
    if (cabin) { const live = cabin.frame(root, train.meta.near, train.cars.map(c => c.object), cam.position); U.open90.value.fill(0); for (const i of live) U.open90.value[i] = 1; if (glass) glass.mesh.visible = live.length > 0; form?.select([...new Set([...fine, ...live])], seen, live); } else form?.select(fine, seen, []);
    spray.frame(n, st, along, U, dt);
  }
  // 夜間模組的車頭燈平常跟著鏡頭走，人在車外時要從真正的車頭往前照
  const beam = { p: [0, 0, 0], d: [0, 0, 1] };
  function lamp() { const e = train.cars[0].object.matrix.elements, z = parts[0].bodyLengthM / 2, h = kit && lamps[0] ? lamps[0].userData.at.y : 1.9; for (let k = 0; k < 3; k++) { beam.p[k] = e[12 + k] + e[4 + k] * h + e[8 + k] * z; beam.d[k] = e[8 + k] - e[4 + k] * .05; } return beam; }
  // 拉近時看哪裡：第一節有客室的車廂
  const i0 = kit ? shapes.findIndex(s => !s.empty || s.open) : 0, close = kit && (i0 < 0 ? { along: head9 + 7, h: 2.2 } : { along: mids[i0] + (i0 ? 0 : 1), h: shapes[i0].cy - .27 });
  return { key: dress || model, close, train, form, root, place, draw, cabin, lamp, uniforms: U, parts, mids, floor: () => -1e9, leave() { root.removeFromParent(); glow9?.leave(); was = null; },
    dispose() { root.removeFromParent(); goods?.dispose(); train.dispose(); trim?.dispose(); sign?.dispose(); spray.dispose(); cabin?.dispose(); glass?.dispose(); form?.dispose(); glow9?.dispose(); for (const g of [...gear.sets.flatMap(g => [g.body, g.set, ...g.rods.map(r => r.geo)]), hull, flat]) g.dispose(); more?.holes90.value.dispose(); for (const q of [metal, ghost, dark, white, red, halos]) q.dispose(); } };
}
