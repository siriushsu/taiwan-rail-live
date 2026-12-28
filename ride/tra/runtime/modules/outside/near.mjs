// 旁邊的車、對向來車、停在站裡的車、開進月台的車：用本車外觀的同一份車身（cars.mjs、forms/）。
// make 的用法跟 fleet/c137/train136.mjs 的一樣，多了 look（專車用哪一款車身）。沒有新車身的，或載入失敗，交還給原本那一份。
// 車身的節距跟原本的編成表差幾十公分，拿到車以後要叫一次 size，把呼叫端的車長與方向換成這一份的。
import * as T from '../../three.js';
import { make as plainMake } from '../../fleet/c137/train136.mjs';
import { cars136, resolve } from '../../fleet/c137/sizes.mjs';
import { seedOf } from '../../../../runtime/modules/salon/coach.mjs';
import { CARS, shapeOf } from './cars.mjs';
import { reskin } from './skin.mjs';
import * as plain from './skin-all.mjs';
import { trucksOf, smooth } from './own-all.mjs';
import { boxOf, createCrowd } from './cabin-all.mjs';
import { loadForm, tintOf } from './form-data.mjs';
import { createForm } from './form.mjs';

const KEY = { e1000: 'pp-e1000', chu: 'e200-chukuang', thsr700t: 'thsr-700t', br: 'bt370', yellow: 'y100', airport: 'tymc-commuter', express: 'tymc-express', krtc: 'krtc-siemens', caf: 'klrt-urbos3', citadis: 'klrt-citadis', danhai: 'danhai-lrt', ankeng: 'ankeng-lrt', tmrt: 'tmrt-green', dl: 'alishan-dl' };
const LINE = { 'ntalrt-K': 'ankeng', 'sanying-LB': 'sanying' }, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), gears = new Map();
const kitOf = (spec, count) => { const line = spec.line || globalThis.meet90?.G?.group, id = spec.look || resolve(spec.model, line, count) || (spec.model === 'metro' ? LINE[String(line).replace(/-[ab]$/, '')] : spec.model), key = KEY[id] || id; return Object.hasOwn(CARS, key) ? { key, kit: CARS[key] } : null; };
// 遠處的轉向架：四片輪子、兩根側梁、四個軸箱，輪子不轉。細的那份一座五千多個三角形，隔兩股道以後看不出差別
function plainTruck(g, axle) {
  const P = [], N = [], C = [], box = new T.Box3().setFromBufferAttribute(g.body.attributes.position), rim = new T.Box3().setFromBufferAttribute(g.set.attributes.position), X = Math.max(rim.max.x + .1, box.max.x - .16), v = new T.Vector3(), c = new T.Color();
  const put = (q, m, hex) => { const n = q.toNonIndexed(), a = n.attributes; c.set(hex); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).transformDirection(m); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); } q.dispose(); n.dispose(); };
  for (const s of [1, -1]) {
    put(new T.BoxGeometry(.18, g.R * .5, axle + .7), new T.Matrix4().makeTranslation(s * X, g.R * 1.7, 0), '#3d4144');
    for (const f of g.wheels || [1, -1]) { put(new T.CylinderGeometry(g.R, g.R, .13, 14).rotateZ(Math.PI / 2), new T.Matrix4().makeTranslation(s * (rim.max.x - .07), g.R, f * axle / 2), '#45403b'); put(new T.BoxGeometry(.24, .32, .36), new T.Matrix4().makeTranslation(s * X, g.R, f * axle / 2), '#22272b'); }
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return o;
}
/** 只要每節的尺寸與門窗位置，還沒要畫：月台要先知道車門在哪裡 */
export async function partsOf(spec) {
  const { kit } = kitOf(spec, spec.count) || {}; if (!kit) return null; const data = kit.form ? await loadForm(kit.form) : null, tint = data ? tintOf(data, kit.tint) : kit.tint;
  return cars136(resolve(kit.model, spec.line, spec.count), spec.count, !!spec.reverse).map(p => Object.assign(p, typeof tint === 'function' ? tint(p) : tint));
}

export async function make(spec) {
  const count = spec.cars?.length ?? spec.count, { key, kit } = kitOf(spec, count) || {}; if (!kit) return null;
  const low = (spec.quality ?? new URLSearchParams(location.search).get('quality')) === 'low', touch = matchMedia('(pointer: coarse)').matches, to = String(spec.destination ?? '').trim();
  const data = kit.form ? await loadForm(kit.form) : null, train = plainMake({ model: kit.model, count, destination: to, trainNo: spec.trainNo, quality: low ? 'low' : 'high', line: spec.line, reverse: spec.reverse, bare: true, form: !!data, tint: data ? tintOf(data, kit.tint) : kit.tint }); if (!train) return null;
  const { parts, cars, meta } = train, box = new T.Group(); for (const c of cars) box.add(c.object); train.update({}); // 先掛上車身，才拿得到材質
  const lod = box.children.find(o => o.isLOD), body = lod.children[0], atlas = { light: body.material.uniforms.atlas.value }, shapes = parts.map(p => shapeOf(p, atlas)), more = plain.extras(T, shapes, { ...kit, rows: kit.seat === 'recline', box: boxOf(key, shapes, kit) });
  const U = reskin(T, body.material, { ...plain, swaps: kit.look?.(plain.swaps) || plain.swaps, uniforms: more }); if (low) U.fine90.value = 0; if (!data) smooth(parts, body);
  let at = 0; const mids = parts.map(p => { const m = at + p.lengthM / 2; at += p.lengthM; return m; }), crowd = low ? null : createCrowd(T, key, kit, shapes, mids, seedOf(spec.trainNo || key)); if (crowd) { U.seats90.value = crowd.table; U.bays90.value = crowd.bays; more.cols90.value.set(crowd.cols); more.ncol90.value = crowd.cols.length; }

  // 日光在場景開始畫的時候才定案，跟場景同一組日光、天光與霧
  let hemi = null, sun = null, seen = null; const before = body.onBeforeRender, tint = (u, c, k) => u.value.set(c.r * k, c.g * k, c.b * k);
  body.onBeforeRender = (r, scene, cam) => {
    if (seen !== scene) { seen = scene; hemi = scene.children.find(o => o.isHemisphereLight); sun = scene.children.find(o => o.isDirectionalLight); }
    if (hemi) { tint(U.hemiSky90, hemi.color, hemi.intensity); tint(U.hemiLand90, hemi.groundColor, hemi.intensity); }
    if (sun) { tint(U.sunCol90, sun.color, sun.intensity); U.sunDir90.value.subVectors(sun.position, sun.target.position).normalize(); }
    if (scene.fog) { tint(U.haze90, scene.fog.color, 1); U.mist90.value = scene.fog.density ?? 0; }
    before(r, scene, cam);
  };
  const form = data && createForm(T, { data, parts, uniforms: body.material.uniforms, body, low, lite: touch, to, run: { train: spec.trainNo }, near: true }); if (form) { lod.add(form.root); body.material.visible = false; form.berth({ mids, s0: 1e6, w: 1, lit: 0, cave: 0, length: 0 }); }

  // 轉向架：同一款車共用一份形狀，車廂擺在哪就跟到哪，輪子照走了多遠轉
  const name = key + count; if (!gears.has(name)) { const G = trucksOf(T, parts, true); for (const { units } of G.cars) for (const { set, axle } of units) set.plain ||= plainTruck(set, axle); gears.set(name, G); } const { sets, cars: under } = gears.get(name);
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .35 }), shade = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 q;void main(){gl_FragColor=vec4(0.,0.,0.,.75*(1.-smoothstep(.34,1.,abs(q.x)))*(1.-smoothstep(.97,1.,abs(q.y))));}' });
  const inst = (g, m, k) => { const o = new T.InstancedMesh(g, m, Math.max(1, k)); o.frustumCulled = false; o.count = 0; o.visible = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); lod.add(o); return o; };
  const wheels = new Map(sets.map(g => { const per = g.wheels || [1, -1]; return [g, { per, trucks: inst(g.body, metal, g.n), wheels: inst(g.set, metal, g.n * per.length), plain: inst(g.plain, metal, g.n), turn: 0 }]; })), flat = new T.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2); const dark = inst(flat, shade, count); dark.renderOrder = 2;
  const m = new T.Matrix4(), m2 = new T.Matrix4(), m3 = new T.Matrix4(), size = new T.Vector3(), was = new T.Vector3(), pos = new T.Vector3(), axis = new T.Vector3(), eye = new T.Vector3(), ball = new T.Sphere(), view = new T.Frustum();

  // 每一格、輪到這台車要畫的時候：看得到的才擺，近的幾節用細的模型（手機只有真的站在旁邊才用）
  const FINE = touch ? 9 : 45, WHEEL = touch ? 24 : 70, select = lod.update; let drawn = null;
  lod.update = cam => {
    select(cam); eye.setFromMatrixPosition(cam.matrixWorld); view.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, m2.copy(cam.matrixWorld).invert()));
    const far = i => Math.max(0, pos.setFromMatrixPosition(cars[i].object.matrix).distanceTo(eye) - parts[i].lengthM / 2), show = meta.visible.filter(i => { ball.center.setFromMatrixPosition(cars[i].object.matrix); ball.radius = parts[i].lengthM / 2 + 2; return view.intersectsSphere(ball); });
    form?.select(meta.near.filter(i => far(i) < FINE), show, []);
    const first = show[0] ?? meta.visible[0]; if (first != null) { const o = cars[first].object.matrix; pos.setFromMatrixPosition(o); if (drawn === first) { const d = pos.distanceTo(was); if (d < 40) { const step = pos.clone().sub(was).dot(axis.setFromMatrixColumn(o, 2)) * (parts[first].flip ? -1 : 1); for (const [g, w] of wheels) w.turn = (w.turn + step / g.R) % (Math.PI * 2); } } drawn = first; was.copy(pos); }
    for (const w of wheels.values()) w.trucks.count = w.wheels.count = w.plain.count = 0; dark.count = 0;
    for (const i of show) {
      const o = cars[i].object.matrix, k = parts[i].flip ? -1 : 1, d = far(i); if (d > 260) continue;
      dark.setMatrixAt(dark.count++, m.copy(o).multiply(m2.makeTranslation(0, -.13, 0)).scale(size.set(parts[i].width * 1.75, 1, parts[i].lengthM)));
      for (const { set, at, axle } of under[i].units) { const w = wheels.get(set); for (const { z } of at) { m.copy(o).multiply(m2.makeTranslation(0, 0, z)); if (d > WHEEL) { w.plain.setMatrixAt(w.plain.count++, m); continue; } w.trucks.setMatrixAt(w.trucks.count++, m); for (const f of w.per) w.wheels.setMatrixAt(w.wheels.count++, m2.copy(m).multiply(m3.makeRotationX(w.turn * k).setPosition(0, set.R, f * axle / 2))); } }
    }
    for (const w of wheels.values()) for (const o of [w.trucks, w.wheels, w.plain]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } dark.visible = dark.count > 0; dark.instanceMatrix.needsUpdate = true;
  };

  let clock = 0, last = 0, gone = false;
  return { ...train, lod, form, lit: 0,
    /** 呼叫端照編成表排的車長與前後方向，換成這一份車身的 */
    size(model, list) { parts.forEach((p, i) => Object.assign(list[i], { lengthM: p.lengthM, bodyLengthM: p.bodyLengthM, flip: p.flip })); model.lengthM = at; },
    // halt 是前後兩個月台的起迄里程；車廂的 userData.rail 是 [里程, 車廂前方是不是里程增加的方向]，月台的燈照得到哪幾節靠它
    update(st = {}) {
      train.update({ ...st, rain: 0, shade: 1 }); const w = body.material.uniforms.weather.value, dusk = globalThis.RideEnv?.state?.on && !globalThis.RideEnv.state.manual ? clamp((globalThis.RideEnv.look.N - .2) / .4) : w.x, rain = globalThis.RideEnv?.look?.rain ?? st.rain ?? 0, now = performance.now() / 1e3, dt = Math.min(.1, now - last); last = now;
      this.lit = Math.max(dusk, w.z); clock = (clock + dt) % 600; U.clock90.value = clock; U.rain90.value = clamp(rain * 1.4) * (1 - w.z); U.wet90.value += (clamp(rain * 2.2) * (1 - w.z) - U.wet90.value) * (1 - Math.exp(-dt / 1.2)); metal.roughness = .62 - .34 * U.wet90.value;
      if (form) { const F = form.uniforms; F.lamp9.value.set(1, 1, this.lit, w.z); if (st.halt) F.halt9.value.set(...st.halt); for (const [i, c] of cars.entries()) { const r = c.object.userData.rail; if (r) F.berth9.value[i].set(r[0], r[1], 1); } }
    },
    dispose() { if (gone) return; gone = true; train.dispose(); form?.dispose(); crowd?.table.dispose(); more.holes90.value.dispose(); for (const w of wheels.values()) { w.trucks.dispose(); w.wheels.dispose(); w.plain.dispose(); } dark.dispose(); flat.dispose(); metal.dispose(); shade.dispose(); } };
}
