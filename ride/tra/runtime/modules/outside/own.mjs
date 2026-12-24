// 本車的外觀：整列車照軌道擺好，每格跟著車頭位置走；近看的轉向架、影子與雨水也在這裡。
import { make } from '../../fleet/c137/train136.mjs';
import { reskin, glazing, roundNose } from './skin.mjs';
import { createCabin } from './cabin.mjs';
import { seedOf } from '../../../../runtime/modules/salon/coach.mjs';
import { layout } from '../../fleet/c137/sizes.mjs';
import { bogieParts } from './bogie.mjs';
import { createSpray } from './spray.mjs';
import * as plain from './skin-all.mjs';
import { shapeOf } from './cars.mjs';
import { trucksOf, lampsOf, smooth, noseOf } from './own-all.mjs';
import { createCabin as createRoom, boxOf } from './cabin-all.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// kit 是 cars.mjs 裡這款車的資料；新自強沒有 kit，車身質感與車廂各自另做
export async function createOwn({ T, model, run, low, touch, kit = null }) {
  const spec = { model: kit?.model || model, count: kit?.n || 12, destination: run.to.replace(/^臺/, '台'), trainNo: run.train, quality: low ? 'low' : 'high', line: 'tra', bare: true, tint: kit?.tint };
  const train = make(spec), parts = train.parts, root = new T.Group(), n12 = parts.length; root.name = '本車外觀';
  for (const c of train.cars) { c.object.matrixAutoUpdate = false; root.add(c.object); }
  let at = 0; const mids = parts.map(p => { const m = at + p.lengthM / 2; at += p.lengthM; return m; });
  train.update({}); // 先掛上車身，才拿得到材質
  const lod = root.children.find(o => o.isLOD), body = lod.children[0], atlas = { light: body.material.uniforms.atlas.value }, shapes = kit && parts.map(p => shapeOf(p, atlas)), more = kit && plain.extras(T, shapes, { ...kit, rows: kit.seat === 'recline', box: boxOf(model, shapes) });
  const U = reskin(T, body.material, kit && { ...plain, uniforms: more }); if (low) U.fine90.value = 0; if (kit) smooth(parts, body); else roundNose(parts, body);
  // 日光在場景開始畫的時候才定案，提早讀會讀到別的值，整片車身就一格亮一格暗
  const before = body.onBeforeRender; body.onBeforeRender = (r, scene, cam) => { light(scene); before(r, scene, cam); };

  // 車廂裡面與乘客：省電畫質不載，沿用畫在玻璃上的簡化版
  const cabin = low ? null : kit ? await createRoom({ T, key: model, kit, shapes, mids, uniforms: body.material.uniforms, holes: more.holes90.value, seed: seedOf(run.train), lite: touch, front: i => noseOf(parts, body, atlas, i) }) : await createCabin({ T, parts, layout, uniforms: body.material.uniforms, seed: seedOf(run.train), lite: touch }), glass = cabin && glazing(T, body);
  if (cabin) { root.add(glass.mesh); U.seats90.value = cabin.table; U.bays90.value = cabin.bays; if (kit) { more.cols90.value.set(cabin.cols); more.ncol90.value = cabin.cols.length; } else for (const [i, l] of cabin.plans.entries()) U.doors90.value[i].set(l.doors[0], l.doors[1]); }

  // 轉向架與輪對
  const gear = kit ? trucksOf(T, parts, low || touch) : (() => { const g = bogieParts(T, parts[0], low || touch), h = parts[0].truck / 2; g.R = g.radius; g.n = n12 * 2; return { sets: [g], cars: parts.map((_, i) => ({ set: g, at: [{ z: h, k: i * 2 }, { z: -h, k: i * 2 + 1 }], axle: parts[0].axle, chord: h })) }; })();
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .35 });
  const inst = (g, m, k) => { const o = new T.InstancedMesh(g, m, k); o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); root.add(o); return o; };
  for (const g of gear.sets) { g.trucks = inst(g.body, metal, Math.max(1, g.n)); g.per = g.wheels || [1, -1]; g.wheels = inst(g.set, metal, Math.max(1, g.n * g.per.length)); g.trucks.name = '轉向架'; g.wheels.name = '輪對'; g.trucks.receiveShadow = g.wheels.receiveShadow = true; }
  // 影子：場景的陽光影子用簡化的車廂投；車底另外壓一層暗
  const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), hull = new T.BoxGeometry(1, 1, 1);
  const cast = inst(hull, ghost, n12); cast.castShadow = true; cast.name = '車廂影子'; cast.renderOrder = -4;
  const dark = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { k: { value: .8 } },
    vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float k;varying vec2 q;void main(){float a=(1.-smoothstep(.34,1.,abs(q.x)))*(1.-smoothstep(.97,1.,abs(q.y)));gl_FragColor=vec4(.02,.022,.026,a*k);}' });
  const flat = new T.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const under = inst(flat, dark, n12); under.name = '車底暗部'; under.renderOrder = 2;

  // 夜裡車窗的光灑在兩側道床上；車頭燈、車尾燈的光暈
  const pool = new T.PlaneGeometry(1, 1); pool.rotateX(-Math.PI / 2);
  const spill = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { k: { value: 0 }, w: { value: 1.35 }, a: { value: 5.417 }, b: { value: 0 }, l: { value: 20 }, pane: { value: Array.from({ length: 16 }, () => new T.Vector3(0, -9, 0)) } },
    vertexShader: 'uniform float l;varying vec2 q;void main(){vec4 p=instanceMatrix*vec4(position,1.);q=vec2(position.x*9.6,position.z*l);gl_Position=projectionMatrix*viewMatrix*modelMatrix*p;}',
    fragmentShader: 'uniform float k,w,a,b,l;uniform vec3 pane[16];varying vec2 q;void main(){float x=abs(q.x);if(x<w)discard;float far=x-w,g=.5+.5*cos((q.y-b)*a),rim=.35;g=mix(smoothstep(.25,.8,g),.55,min(1.,far/2.4));if(a==0.){g=0.;rim=1.3;float s=.16+far*.3;for(int i=0;i<16;i++)g=max(g,pane[i].z*(1.-smoothstep(-s,s,abs(q.y-pane[i].x)-pane[i].y)));}float e=g*(1.-smoothstep(l*.5-2.8,l*.5-1.4,abs(q.y)))*exp(-far*.75)*(1.-smoothstep(2.4,3.45,far))*smoothstep(0.,rim,far);gl_FragColor=vec4(vec3(1.,.93,.82)*e*k,1.);}' });
  if (kit) { const t = spill.uniforms, s = shapes.find(s => s.glass.length && !s.empty), g = s.glass; t.w.value = s.skin - .05; t.l.value = s.p.lengthM; t.a.value = kit.seat === 'recline' && g.length > 1 ? Math.PI * 2 * (g.length - 1) / (g.at(-1).z - g[0].z) : 0; t.b.value = g[0].z;
    // 通勤車的窗戶與車門間隔不一，照各自的位置投下來（z、半寬、亮度）
    [...g.map(p => [p.z, p.w / 2 - .06, .8]), ...s.tall.map(p => [p.z, p.w / 2 - .06, .8]), ...s.doors.map(z => [z, s.dw / 2 - .2, .55])].slice(0, 16).forEach((p, i) => t.pane.value[i].set(...p)); }
  const floor9 = inst(pool, spill, n12); floor9.name = '窗光'; floor9.renderOrder = 3;
  // 光暈直接算成像素，不經過 canvas：Safari 讀 canvas 會加防追蹤的雜訊，淡的地方會變成一顆顆彩點
  const H = 128, dots = new Uint8Array(H * H * 4).fill(255); for (let i = 0; i < H * H; i++) { const u = (i % H + .5) / H * 2 - 1, v = ((i / H | 0) + .5) / H * 2 - 1, r = Math.min(1, u * u + v * v); dots[i * 4 + 3] = 255 * Math.min(1, .75 * Math.exp(-r * 95) + .4 * Math.exp(-r * 11) * (1 - r) ** 2); }
  const halos = new T.DataTexture(dots, H, H); halos.magFilter = halos.minFilter = T.LinearFilter; halos.needsUpdate = true; const white = new T.SpriteMaterial({ map: halos, color: '#fff3d8', blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), red = white.clone(); red.color.set('#ff2a18');
  const lamps = (kit ? lampsOf(T, parts, body, n12 - 1).map(l => [l.i, [l.at.toArray()]]) : [0, n12 - 1].map(i => [i, [[.92, 1.99, 9.95], [-.92, 1.99, 9.95], [.7, 1.89, 10.28], [-.7, 1.89, 10.28]]])).flatMap(([i, list]) => list.map(([x, y, z]) => { const o = new T.Sprite(i ? red : white); o.userData = { i, at: new T.Vector3(x, y, z) }; o.renderOrder = 4; root.add(o); return o; }));

  const spray = createSpray(T, { mids, parts, low, touch, ...kit && { half: parts[0].width / 2, axles: gear.cars.flatMap((g, i) => g.at.flatMap(({ z }) => [1, -1].map(e => mids[i] - (parts[i].flip ? -z : z) - e * g.axle / 2))) } }); root.add(spray.mesh);

  const up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), m = new T.Matrix4(), m2 = new T.Matrix4(), sc = new T.Vector3();
  let clock = 0, halo9 = .3, was = null; const col = new T.Color();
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
      const s = s0 - w * mids[i], p = parts[i], tr = gear.cars[i], ax = tr.axle / 2, low9 = kit ? Math.min(.55, p.floor || .55) : .55;
      basis(n, s, w, tr.chord, c.object.matrix);
      const e = c.object.matrix.elements;
      m.copy(c.object.matrix).multiply(m2.makeTranslation(0, (p.roof + low9) / 2, 0)).scale(sc.set(p.width - .1, p.roof - low9, p.bodyLengthM)); cast.setMatrixAt(i, m);
      m.copy(c.object.matrix).multiply(m2.makeTranslation(0, -.13, 0)).scale(sc.set(p.width * 1.75, 1, p.lengthM)); under.setMatrixAt(i, m);
      m.copy(c.object.matrix).multiply(m2.makeTranslation(0, -.16, 0)).scale(sc.set(9.6, shapes?.[i].empty ? 0 : 1, shapes?.[i].empty ? 0 : kit ? p.lengthM : 20)); floor9.setMatrixAt(i, m);
      if (p.flip) { e[0] *= -1; e[1] *= -1; e[2] *= -1; e[8] *= -1; e[9] *= -1; e[10] *= -1; }
      c.object.matrixWorldNeedsUpdate = true; c.object.visible = true;
      for (const { z: q, k } of tr.at) {
        const mid = s + w * (kit && p.flip ? -q : q); basis(n, mid, w, ax, m); tr.set.trucks.setMatrixAt(k, m);
        for (const [g, f] of tr.set.per.entries()) tr.set.wheels.setMatrixAt(k * tr.set.per.length + g, m2.copy(m).multiply(new T.Matrix4().makeRotationX(tr.set.spin || 0).setPosition(0, tr.set.R, f * ax)));
      }
    }
    for (const o of [...gear.sets.flatMap(g => [g.trucks, g.wheels]), cast, under, floor9]) o.instanceMatrix.needsUpdate = true;
    weather(st, dt);
    train.update({ night: st.night, rain: 0, tunnel: st.cover47 < 1 ? 1 - st.cover47 : 0, shade: 1 });
    const dim = Math.max(st.night || 0, st.cover47 < 1 ? 1 - st.cover47 : 0), glow = Math.max(dim, U.wet90.value * .2);
    spill.uniforms.k.value = low ? 0 : .13 * dim * dim; floor9.visible = dim > .02; white.opacity = .12 + .8 * glow; red.opacity = .2 + .6 * glow;
    halo9 = .3 + .9 * glow;
    root.updateMatrixWorld(true);
  }
  // 跟場景同一組日光、天光與霧
  let hemi = null, sun = null, seen = null;
  function light(scene) {
    if (seen !== scene) { seen = scene; hemi = scene.children.find(o => o.isHemisphereLight); sun = scene.children.find(o => o.isDirectionalLight); }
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
  function draw(cam, n, st, dt, along) {
    lod.update(cam);
    // 光暈往鏡頭挪一點才不會切進車頭，從側後方看就收掉
    for (const o of lamps) { const M = train.cars[o.userData.i].object.matrix; o.position.copy(o.userData.at).applyMatrix4(M); x.subVectors(cam.position, o.position); const far = x.length(); x.divideScalar(far); y.setFromMatrixColumn(M, 2); const k = clamp((x.dot(y) + .1) / .6); o.position.addScaledVector(x, Math.min(.5, far * .1)); o.scale.setScalar(Math.max(.001, k * halo9 * (o.userData.i ? .7 : 1))); }
    if (cabin) { const live = cabin.frame(root, train.meta.near, train.cars.map(c => c.object)); U.open90.value.fill(0); for (const i of live) U.open90.value[i] = 1; glass.mesh.visible = live.length > 0; }
    spray.frame(n, st, along, U, dt);
  }
  // 夜間模組的車頭燈平常跟著鏡頭走，人在車外時要從真正的車頭往前照
  const beam = { p: [0, 0, 0], d: [0, 0, 1] };
  function lamp() { const e = train.cars[0].object.matrix.elements, z = parts[0].bodyLengthM / 2, h = kit && lamps[0] ? lamps[0].userData.at.y : 1.9; for (let k = 0; k < 3; k++) { beam.p[k] = e[12 + k] + e[4 + k] * h + e[8 + k] * z; beam.d[k] = e[8 + k] - e[4 + k] * .05; } return beam; }
  // 拉近時看哪裡：第一節有客室的車廂
  const i0 = kit ? shapes.findIndex(s => !s.empty) : 0, close = kit && { along: mids[i0] + (i0 ? 0 : 1), h: shapes[i0].cy - .27 };
  return { key: model, close, train, root, place, draw, cabin, lamp, uniforms: U, parts, mids, floor: () => -1e9, leave() { root.removeFromParent(); was = null; },
    dispose() { root.removeFromParent(); train.dispose(); spray.dispose(); cabin?.dispose(); glass?.dispose(); for (const g of [...gear.sets.flatMap(g => [g.body, g.set]), hull, flat, pool]) g.dispose(); more?.holes90.value.dispose(); for (const q of [metal, ghost, dark, spill, white, red, halos]) q.dispose(); } };
}
