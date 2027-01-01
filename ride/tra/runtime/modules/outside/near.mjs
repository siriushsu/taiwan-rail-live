// 旁邊的車、對向來車、停在站裡的車、開進月台的車：用本車外觀的同一份車身（cars.mjs、forms/）。
// make 的用法跟 fleet/c137/train136.mjs 的一樣，多了 look（專車用哪一款車身）、rooms（月台上看的車：近的幾節車窗裡是真的客室與旅客）。沒有新車身的，或載入失敗，交還給原本那一份。
// 車身的節距跟原本的編成表差幾十公分，拿到車以後要叫一次 size，把呼叫端的車長與方向換成這一份的。
import * as T from '../../three.js';
import { make as plainMake } from '../../fleet/c137/train136.mjs';
import { cars136, resolve } from '../../fleet/c137/sizes.mjs';
import { seedOf } from '../../../../runtime/modules/salon/coach.mjs';
import { doorsOf, planDoors, table } from '../../../../runtime/modules/drive/own-doors.js';
import { CARS, shapeOf } from './cars.mjs';
import { reskin, glazing } from './skin.mjs';
import * as plain from './skin-all.mjs';
import { trucksOf, smooth, noseOf } from './own-all.mjs';
import { boxOf, createCabin, createCrowd, fits } from './cabin-all.mjs';
import { loadForm, tintOf, frontOf } from './form-data.mjs';
import { createForm } from './form.mjs';
import { hangDoors } from './form-doors.mjs';
import { createFolks } from './folks.mjs';

const KEY = { e1000: 'pp-e1000', chu: 'e200-chukuang', thsr700t: 'thsr-700t', br: 'bt370', yellow: 'y100', airport: 'tymc-commuter', express: 'tymc-express', krtc: 'krtc-siemens', caf: 'klrt-urbos3', citadis: 'klrt-citadis', danhai: 'danhai-lrt', ankeng: 'ankeng-lrt', tmrt: 'tmrt-green', dl: 'alishan-dl' };
const LINE = { 'ntalrt-K': 'ankeng', 'sanying-LB': 'sanying' }, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), gears = new Map();
let folks = null; // 月台上一班車開走、下一班才來：人物資料留著，不必每班重做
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
  let at = 0; const mids = parts.map(p => { const m = at + p.lengthM / 2; at += p.lengthM; return m; }), seed = seedOf(spec.trainNo || key), seats = c => { U.seats90.value = c.table; U.bays90.value = c.bays; more.cols90.value.set(c.cols); more.ncol90.value = c.cols.length; }; let crowd = low ? null : createCrowd(T, key, kit, shapes, mids, seed); if (crowd) seats(crowd);

  // 日光在場景開始畫的時候才定案，跟場景同一組日光、天光與霧
  let hemi = null, sun = null, seen = null; const before = body.onBeforeRender, tint = (u, c, k) => u.value.set(c.r * k, c.g * k, c.b * k);
  body.onBeforeRender = (r, scene, cam) => {
    if (seen !== scene) { seen = scene; hemi = scene.children.find(o => o.isHemisphereLight); sun = scene.children.find(o => o.isDirectionalLight); }
    if (hemi) { tint(U.hemiSky90, hemi.color, hemi.intensity); tint(U.hemiLand90, hemi.groundColor, hemi.intensity); }
    if (sun) { tint(U.sunCol90, sun.color, sun.intensity); U.sunDir90.value.subVectors(sun.position, sun.target.position).normalize(); }
    if (scene.fog) { tint(U.haze90, scene.fog.color, 1); U.mist90.value = scene.fog.density ?? 0; }
    before(r, scene, cam);
  };
  const form = data && createForm(T, { data, parts, uniforms: body.material.uniforms, body, low, lite: touch, to, run: { train: spec.trainNo }, near: true, rooms: !!spec.rooms }); if (form) { lod.add(form.root); body.material.visible = false; form.berth({ mids, s0: 1e6, w: 1, lit: 0, cave: 0, length: 0 }); }

  // 開列車：停在月台的會開門。出車時就換上會開門的材質，到站那一刻畫面才不會頓一下
  const gate = form && spec.doors ? hangDoors(T, form, parts, planDoors(parts, parts.map(() => 0), null), { real: true }) : null; gate?.wear();

  // 月台上看的車：先用畫在玻璃上的人影出車，客室在背後備好再換上去。座位表、旅客跟人影是同一批
  let cabin = null, live = [], crew = null, turned = null, gone = false; const doors = { slide137: { value: null }, move137: { value: 0 }, side137: { value: new Float32Array(16) }, half137: { value: 1.3 }, door9: { value: Array.from({ length: 16 }, () => new T.Vector4(0, 9, 9, 0)) }, real137: { value: new Float32Array(16) }, eye137: { value: Array.from({ length: 16 }, () => new T.Vector3()) }, span137: { value: Array.from({ length: 16 }, () => new T.Vector2()) } };
  // 沒有立體車身的車款，車窗的玻璃要另外畫一片；車門掛上以後（seat/trains.mjs）車身的畫法換過，玻璃跟著重做，客室也照門的位置挪
  let glass = null, slide = null; const pane = () => {
    const u = body.material.uniforms, hung = !!u.hole137; if (glass?.hung === hung) return; glass?.dispose(); glass = glazing(T, body); glass.hung = hung; lod.add(glass.mesh); if (!hung) return;
    const to = out.slots, q = u.hole137.value; slide?.dispose(); slide = doors.slide137.value = new T.DataTexture(table(parts, to ? parts.map((p, i) => doorsOf(p).map((own, n) => ({ own, z: to[i][n], open: true }))) : planDoors(parts, parts.map(() => 0), null)), 1024, 16, T.RGBAFormat, T.FloatType);
    slide.needsUpdate = true; doors.move137.value = to ? 1 : 0; for (const d of doors.door9.value) d.set(q.z, q.x, q.y, q.x);
  };
  if (spec.rooms && !low) (async () => {
    folks ||= createFolks(T, touch); await folks;
    const c = await createCabin({ T, key, kit, shapes, mids, uniforms: body.material.uniforms, holes: more.holes90.value, seed, lite: touch, front: i => form ? frontOf(parts[i]) : noseOf(parts, body, atlas, i), stage: { uniforms: doors, crew: i => crew?.on.has(i) ? crew : null, ...touch ? { reach: 13, most: 2, keep: 2 } : { reach: 36, most: 4, keep: 5 } } });
    if (gone) return c.dispose(); crowd.table.dispose(); crowd = null; seats(cabin = c); if (turned) c.rest(turned);
  })().catch(e => { folks = null; console.warn('[鄰車] 客室做不出來，照舊用畫的', e); });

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
    if (cabin) {
      if (!form) pane(); const u = form ? form.uniforms : body.material.uniforms; for (const k in doors) if (u[k]) doors[k].value = u[k].value; // 門是車停下來才掛上的
      live = cabin.frame(lod, meta.visible, cars.map(c => c.object), eye); U.open90.value.fill(0); for (const i of live) U.open90.value[i] = 1; for (const [i, r] of cabin.rooms) r.visible &&= show.includes(i); if (glass) glass.mesh.visible = live.length > 0;
    }
    form?.select([...new Set([...meta.near.filter(i => far(i) < FINE), ...live])], show, live);
    const first = show[0] ?? meta.visible[0]; if (first != null) { const o = cars[first].object.matrix; pos.setFromMatrixPosition(o); if (drawn === first) { const d = pos.distanceTo(was); if (d < 40) { const step = pos.clone().sub(was).dot(axis.setFromMatrixColumn(o, 2)) * (parts[first].flip ? -1 : 1); for (const [g, w] of wheels) w.turn = (w.turn + step / g.R) % (Math.PI * 2); } } drawn = first; was.copy(pos); }
    for (const w of wheels.values()) w.trucks.count = w.wheels.count = w.plain.count = 0; dark.count = 0;
    for (const i of show) {
      const o = cars[i].object.matrix, k = parts[i].flip ? -1 : 1, d = far(i); if (d > 260) continue;
      dark.setMatrixAt(dark.count++, m.copy(o).multiply(m2.makeTranslation(0, -.13, 0)).scale(size.set(parts[i].width * 1.75, 1, parts[i].lengthM)));
      for (const { set, at, axle } of under[i].units) { const w = wheels.get(set); for (const { z } of at) { m.copy(o).multiply(m2.makeTranslation(0, 0, z)); if (d > WHEEL) { w.plain.setMatrixAt(w.plain.count++, m); continue; } w.trucks.setMatrixAt(w.trucks.count++, m); for (const f of w.per) w.wheels.setMatrixAt(w.wheels.count++, m2.copy(m).multiply(m3.makeRotationX(w.turn * k).setPosition(0, set.R, f * axle / 2))); } }
    }
    for (const w of wheels.values()) for (const o of [w.trucks, w.wheels, w.plain]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } dark.visible = dark.count > 0; dark.instanceMatrix.needsUpdate = true;
  };

  let clock = 0, last = 0;
  const out = { ...train, lod, form, lit: 0, key, fits: id => fits(key, id),
    get cabin() { return cabin; }, get live() { return live; },
    // 走進去會看到的那一批人坐在第 car 節：{ car, list, people, cabin, by }（見 seat/cabin.mjs）
    get crew() { return crew; }, set crew(c) { crew = c; cabin?.recheck(); },
    // 車開走、先收起來；no 是下一次開出來的車次
    rest(no) { crew = null; live = []; turned = no == null ? null : seedOf(no); cabin?.rest(turned); },
    /** 呼叫端照編成表排的車長與前後方向，換成這一份車身的 */
    size(model, list) { parts.forEach((p, i) => Object.assign(list[i], { lengthM: p.lengthM, bodyLengthM: p.bodyLengthM, flip: p.flip })); model.lengthM = at; },
    // halt 是前後兩個月台的起迄里程；車廂的 userData.rail 是 [里程, 車廂前方是不是里程增加的方向]，月台的燈照得到哪幾節靠它
    // gate（只有 spec.doors 的車）：門開多少、月台在哪個方向，見 runtime/modules/passing/doors.mjs
    update(st = {}) {
      if (gate && st.gate) { const { open, way } = st.gate; gate.u.open137.value = open; if (way) cars.forEach((c, i) => { const e = c.object.matrix.elements; gate.u.side137.value[i] = Math.sign(e[0] * way[0] + e[2] * way[1]) || 1; }); }
      train.update({ ...st, rain: 0, shade: 1 }); const w = body.material.uniforms.weather.value, dusk = globalThis.RideEnv?.state?.on && !globalThis.RideEnv.state.manual ? clamp((globalThis.RideEnv.look.N - .2) / .4) : w.x, rain = globalThis.RideEnv?.look?.rain ?? st.rain ?? 0, now = performance.now() / 1e3, dt = Math.min(.1, now - last); last = now;
      this.lit = Math.max(dusk, w.z); clock = (clock + dt) % 600; U.clock90.value = clock; U.rain90.value = clamp(rain * 1.4) * (1 - w.z); U.wet90.value += (clamp(rain * 2.2) * (1 - w.z) - U.wet90.value) * (1 - Math.exp(-dt / 1.2)); metal.roughness = .62 - .34 * U.wet90.value;
      if (form) { const F = form.uniforms; F.lamp9.value.set(1, 1, this.lit, w.z); if (st.halt) F.halt9.value.set(...st.halt); for (const [i, c] of cars.entries()) { const r = c.object.userData.rail; if (r) F.berth9.value[i].set(r[0], r[1], 1); } }
    },
    dispose() { if (gone) return; gone = true; train.dispose(); gate?.dispose(); form?.dispose(); crowd?.table.dispose(); cabin?.dispose(); more.holes90.value.dispose(); for (const w of wheels.values()) { w.trucks.dispose(); w.wheels.dispose(); w.plain.dispose(); } dark.dispose(); flat.dispose(); metal.dispose(); shade.dispose(); glass?.dispose(); slide?.dispose(); } };
  return out;
}
