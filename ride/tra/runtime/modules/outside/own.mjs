// 本車的外觀：整列車照軌道擺好，每格跟著車頭位置走；近看的轉向架、影子與雨水也在這裡。
import { make } from '../../fleet/c137/train136.mjs';
import { reskin, glazing, roundNose } from './skin.mjs';
import { createCabin } from './cabin.mjs';
import { seedOf } from '../../../../runtime/modules/salon/coach.mjs';
import { layout } from '../../fleet/c137/sizes.mjs';
import { bogieParts } from './bogie.mjs';
import { createSpray } from './spray.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export async function createOwn({ T, model, run, low, touch }) {
  const spec = { model, count: 12, destination: run.to.replace(/^臺/, '台'), trainNo: run.train, quality: low ? 'low' : 'high', line: 'tra', bare: true };
  const train = make(spec), parts = train.parts, root = new T.Group(), n12 = parts.length; root.name = '本車外觀';
  for (const c of train.cars) { c.object.matrixAutoUpdate = false; root.add(c.object); }
  let at = 0; const mids = parts.map(p => { const m = at + p.lengthM / 2; at += p.lengthM; return m; });
  train.update({}); // 先掛上車身，才拿得到材質
  const lod = root.children.find(o => o.isLOD), body = lod.children[0], U = reskin(T, body.material); if (low) U.fine90.value = 0; roundNose(parts, body);
  // 日光在場景開始畫的時候才定案，提早讀會讀到別的值，整片車身就一格亮一格暗
  const before = body.onBeforeRender; body.onBeforeRender = (r, scene, cam) => { light(scene); before(r, scene, cam); };

  // 車廂裡面與乘客：省電畫質不載，沿用畫在玻璃上的簡化版
  const cabin = low ? null : await createCabin({ T, parts, layout, uniforms: body.material.uniforms, seed: seedOf(run.train), lite: touch }), glass = cabin && glazing(T, body);
  if (cabin) { root.add(glass.mesh); U.seats90.value = cabin.table; U.bays90.value = cabin.bays; for (const [i, l] of cabin.plans.entries()) U.doors90.value[i].set(l.doors[0], l.doors[1]); }

  // 轉向架與輪對
  const shape = bogieParts(T, parts[0], low || touch), metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .35 });
  const inst = (g, m, k) => { const o = new T.InstancedMesh(g, m, k); o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); root.add(o); return o; };
  const trucks = inst(shape.body, metal, n12 * 2), wheels = inst(shape.set, metal, n12 * 4); trucks.name = '轉向架'; wheels.name = '輪對'; trucks.receiveShadow = wheels.receiveShadow = true;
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
  const spill = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 q;void main(){vec4 p=instanceMatrix*vec4(position,1.);q=vec2(position.x*9.6,position.z*20.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*p;}',
    fragmentShader: 'uniform float k;varying vec2 q;void main(){float x=abs(q.x);if(x<1.35)discard;float far=x-1.35,w=.5+.5*cos(q.y*5.417);w=mix(smoothstep(.25,.8,w),.55,min(1.,far/2.4));float a=w*(1.-smoothstep(7.2,8.6,abs(q.y)))*exp(-far*.75)*(1.-smoothstep(2.4,3.45,far))*smoothstep(0.,.35,far);gl_FragColor=vec4(vec3(1.,.93,.82)*a*k,1.);}' });
  const floor9 = inst(pool, spill, n12); floor9.name = '窗光'; floor9.renderOrder = 3;
  // 光暈直接算成像素，不經過 canvas：Safari 讀 canvas 會加防追蹤的雜訊，淡的地方會變成一顆顆彩點
  const H = 128, dots = new Uint8Array(H * H * 4).fill(255); for (let i = 0; i < H * H; i++) { const u = (i % H + .5) / H * 2 - 1, v = ((i / H | 0) + .5) / H * 2 - 1, r = Math.min(1, u * u + v * v); dots[i * 4 + 3] = 255 * Math.min(1, .75 * Math.exp(-r * 95) + .4 * Math.exp(-r * 11) * (1 - r) ** 2); }
  const halos = new T.DataTexture(dots, H, H); halos.magFilter = halos.minFilter = T.LinearFilter; halos.needsUpdate = true; const white = new T.SpriteMaterial({ map: halos, color: '#fff3d8', blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), red = white.clone(); red.color.set('#ff2a18');
  const lamps = [0, n12 - 1].flatMap(i => [[.92, 1.99, 9.95], [-.92, 1.99, 9.95], [.7, 1.89, 10.28], [-.7, 1.89, 10.28]].map(([x, y, z]) => { const o = new T.Sprite(i ? red : white); o.userData = { i, at: new T.Vector3(x, y, z) }; o.renderOrder = 4; root.add(o); return o; }));

  const spray = createSpray(T, { mids, parts, low, touch }); root.add(spray.mesh);

  const up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), m = new T.Matrix4(), m2 = new T.Matrix4(), sc = new T.Vector3();
  let spin = 0, clock = 0, halo9 = .3, was = null; const col = new T.Color();
  // 軌道上一點的座標框：y 朝上、z 朝里程行進方向
  function basis(n, s, w, half, out) {
    const p = n.at(s + w * half), q = n.at(s - w * half); a.set(p.x, p.y, p.z); b.set(q.x, q.y, q.z);
    z.subVectors(a, b).normalize(); x.crossVectors(up, z).normalize(); y.crossVectors(z, x);
    return out.makeBasis(x, y, z).setPosition(a.add(b).multiplyScalar(.5));
  }
  function place(scene, n, st, dt) {
    if (root.parent !== scene) scene.add(root);
    const w = n.reverse23 ? -1 : 1, s0 = st.s, half = parts[0].truck / 2, ax = parts[0].axle / 2;
    if (was != null && Math.abs(s0 - was) < 60) spin += (s0 - was) * w / shape.radius; was = s0;
    for (const [i, c] of train.cars.entries()) {
      const s = s0 - w * mids[i], p = parts[i];
      basis(n, s, w, half, c.object.matrix);
      const e = c.object.matrix.elements;
      m.copy(c.object.matrix).multiply(m2.makeTranslation(0, (p.roof + .55) / 2, 0)).scale(sc.set(p.width - .1, p.roof - .55, p.bodyLengthM)); cast.setMatrixAt(i, m);
      m.copy(c.object.matrix).multiply(m2.makeTranslation(0, -.13, 0)).scale(sc.set(p.width * 1.75, 1, p.lengthM)); under.setMatrixAt(i, m);
      m.copy(c.object.matrix).multiply(m2.makeTranslation(0, -.16, 0)).scale(sc.set(9.6, 1, 20)); floor9.setMatrixAt(i, m);
      if (p.flip) { e[0] *= -1; e[1] *= -1; e[2] *= -1; e[8] *= -1; e[9] *= -1; e[10] *= -1; }
      c.object.matrixWorldNeedsUpdate = true; c.object.visible = true;
      for (const [j, q] of [1, -1].entries()) {
        const k = i * 2 + j, mid = s + w * q * half; basis(n, mid, w, ax, m); trucks.setMatrixAt(k, m);
        for (const [g, f] of [1, -1].entries()) wheels.setMatrixAt(k * 2 + g, m2.copy(m).multiply(new T.Matrix4().makeRotationX(spin).setPosition(0, shape.radius, f * ax)));
      }
    }
    for (const o of [trucks, wheels, cast, under, floor9]) o.instanceMatrix.needsUpdate = true;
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
  function lamp() { const e = train.cars[0].object.matrix.elements, z = parts[0].bodyLengthM / 2; for (let k = 0; k < 3; k++) { beam.p[k] = e[12 + k] + e[4 + k] * 1.9 + e[8 + k] * z; beam.d[k] = e[8 + k] - e[4 + k] * .05; } return beam; }
  return { train, root, place, draw, cabin, lamp, uniforms: U, parts, mids, floor: () => -1e9, leave() { root.removeFromParent(); was = null; },
    dispose() { root.removeFromParent(); train.dispose(); spray.dispose(); cabin?.dispose(); glass?.dispose(); for (const g of [shape.body, shape.set, hull, flat, pool]) g.dispose(); for (const q of [metal, ghost, dark, spill, white, red, halos]) q.dispose(); } };
}
