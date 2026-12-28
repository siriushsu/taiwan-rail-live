// 自己設計車體的自製列車（機務段的設計頁）：車體由 rail-3d/train-body.js 當場長出來，照真實長度，窗戶看得到車廂裡面。
// 介面跟 own.mjs 的 createOwn 一樣，給 outside.js 與月台鏡頭用。車體座標是 X 車頭、Y 左、Z 上。
import { tailor } from '../../../../../rail-3d/train-dress.js';
import { unpack, realSize } from '../../../../../rail-3d/train-spec.js';
import { createSpray } from './spray.mjs';
import { createGlow } from './glow.mjs';

const GAP = .34, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// 反射：場景沒有環境貼圖，照天光與地面的顏色算一份，斜著看的地方比較亮
const SHINE = { pane: [.9, .06], glass: [.8, .06], dbody: [.34, .05], ddoor: [.34, .05], dface: [.4, .05], droof: [.1, .03], metal: [.3, .2] }, STEEL = [.62, .3];
// 夜裡與地下：月台的燈照在車側，算法跟 form.mjs 一樣。way9 是行進方向與里程，halt9 是兩個月台的起迄里程，lamp9 是月台在哪一側、多暗
const LIT = /^(d|frame|metal|chassis|rubber)/;
function dress(m, [edge, flat], wet, halt) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey(), k = { value: new Float32Array([edge, flat]) };
  m.onBeforeCompile = function (s, r) {
    before.call(this, s, r); s.uniforms.shine9 = k; Object.assign(s.uniforms, { wet9: wet }, halt);
    s.fragmentShader = 'uniform float shine9[2],wet9;uniform vec4 way9,halt9,lamp9;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `${LIT.test(m.name) ? NIGHT : ''}
#if NUM_HEMI_LIGHTS > 0
 {vec3 v=normalize(vViewPosition),q=reflect(-v,normal);float up=dot(q,hemisphereLights[0].direction),f=pow(1.-clamp(abs(dot(v,normal)),0.,1.),4.);
 vec3 sky=mix(hemisphereLights[0].groundColor*.55,hemisphereLights[0].skyColor,smoothstep(-.12,.22,up))*.32;float a=clamp(shine9[1]*(1.+wet9)+shine9[0]*f,0.,1.);
 outgoingLight=mix(outgoingLight,sky,a);
 #ifdef USE_PANE9
 diffuseColor.a=clamp(diffuseColor.a+a*.75,0.,1.);
 #endif
 }
#endif
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key + '|dress' + LIT.test(m.name); if (m.name === 'pane') m.defines = { ...m.defines, USE_PANE9: 1 };
}
const NIGHT = `
#if NUM_HEMI_LIGHTS > 0
 if(lamp9.z>.01){
  mat3 turn9=transpose(mat3(viewMatrix));vec3 at9=cameraPosition-turn9*vViewPosition,n9=turn9*normal,left9=normalize(vec3(way9.z,0.,-way9.x)),warm=vec3(1.,.95,.87);float s9=dot(at9.xz,way9.xz)+way9.w;
  vec2 e9=smoothstep(-8.,5.,vec2(min(s9-halt9.x,halt9.y-s9),min(s9-halt9.z,halt9.w-s9)));float stop=max(e9.x,e9.y),side9=e9.x>e9.y?lamp9.x:lamp9.y;
  vec3 sky9=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,n9.y*.5+.5)*.318;float sum=dot(sky9,vec3(.3,.5,.2)),room=lamp9.z*(1.-smoothstep(.06,.42,sum));
  outgoingLight=mix(outgoingLight,diffuseColor.rgb*sum,.6*lamp9.z)+diffuseColor.rgb*warm*room*(.016+stop*(.05+.34*max(0.,dot(n9,left9)*side9*.8+n9.y*.25+.08)*(.93+.16*cos(s9*.698))));
 }
#endif`;
export async function createOwnBody({ T, model, design, low, touch }) {
  const d = unpack(design), hsr = d.rail === 'hsr', wide = realSize(d).width, k = wide / 2.84, { buildTrain, lettering, badge } = tailor(T), root = new T.Group(); root.name = '本車外觀';
  // 近的有內裝，遠的不開洞；省電畫質只用遠的那一份
  const far = buildTrain(d, { real: true, lod: 1 }), near = low ? null : buildTrain(d, { real: true }), wet = { value: 0 }, halt = { way9: { value: new T.Vector4(0, 0, 1, 0) }, halt9: { value: new T.Vector4() }, lamp9: { value: new T.Vector4(1, 1, 0, 0) } }, trains = [far, near].filter(Boolean);
  const cars = [], parts = [], mids = []; let at = 0;
  for (const [i, it] of far.items.entries()) {
    const car = new T.Group(), L = it.c.L * k, lod = [far, near].map(t => { const m = t?.items[i].mesh; if (!m) return null; m.castShadow = m.receiveShadow = false; m.position.set(0, 0, -m.geometry.boundingBox.min.z); m.rotation.set(0, 0, 0); car.add(m); return m; });
    car.matrixAutoUpdate = false; root.add(car); cars.push({ object: car, lod });
    parts.push({ i, lengthM: L + GAP, bodyLengthM: L, width: wide, roof: it.c.H * k, floor: .55, flip: !!it.turn, truck: L * .62, axle: hsr ? 2.5 : 2.1 }); mids.push(at + (L + GAP) / 2); at += L + GAP;
  }
  const seen = new Set();
  for (const t of trains) for (const it of t.items) for (const m of it.c.materials) {
    if (seen.has(m)) continue; seen.add(m);
    // 沒有環境貼圖時金屬會變黑，改由上面的反射給光澤
    const steel = d.skin !== 'paint' && /^(dbody|ddoor)$/.test(m.name); m.clearcoat = 0; m.metalness = Math.min(m.metalness, .08); m.roughness = Math.max(m.roughness, .42);
    dress(m, steel ? STEEL : SHINE[m.name] || [0, 0], wet, halt);
  }
  const body = cars[0].lod[1] || cars[0].lod[0], head = (near || far).items[0].c, sign = lettering(body, head), mark = badge(body, head.mark);
  sign.write({ ...design, paint: d.paint });
  if (design.mark) try { await import('../../../../../my-train-marks.js'); mark.show(globalThis.MyTrainMarks.canvas(design.mark, 256, design.badge || ''), design.mark); } catch (e) { console.warn('[車外] 頭牌', e); }

  // 影子：場景的陽光影子用簡化的車廂投；車底另外壓一層暗
  const inst = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); root.add(o); return o; };
  const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), hull = new T.BoxGeometry(1, 1, 1), cast = inst(hull, ghost, parts.length); cast.castShadow = true; cast.name = '車廂影子'; cast.renderOrder = -4;
  const dark = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { k: { value: .8 } },
    vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float k;varying vec2 q;void main(){float a=(1.-smoothstep(.34,1.,abs(q.x)))*(1.-smoothstep(.97,1.,abs(q.y)));gl_FragColor=vec4(0.,0.,0.,a*k);}' });
  const flat = new T.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2); const under = inst(flat, dark, parts.length); under.name = '車底暗部';
  // 窗光照在月台與地上
  const shapes = near && near.items.map(it => ({ m: 1, glass: it.c.holes.filter(h => h[0] > 0 && h[2] - h[1] < 8).map(h => ({ z: (h[1] + h[2]) / 2 * k, w: (h[2] - h[1]) * k })), tall: [], doors: [], dw: .8 }));
  const glow9 = shapes && createGlow(T, { parts, mids, shapes, half: wide / 2 - .05, height: 2.3 * k }); under.visible = !glow9; under.renderOrder = 2;

  // 車燈的光暈：頭燈在第一節車頭，尾燈在最後一節的後面
  const H = 64, dots = new Uint8Array(H * H * 4).fill(255); for (let i = 0; i < H * H; i++) { const u = (i % H + .5) / H * 2 - 1, v = ((i / H | 0) + .5) / H * 2 - 1, r = Math.min(1, u * u + v * v); dots[i * 4 + 3] = 255 * Math.min(1, .75 * Math.exp(-r * 95) + .4 * Math.exp(-r * 11) * (1 - r) ** 2); }
  const halo = new T.DataTexture(dots, H, H); halo.magFilter = halo.minFilter = T.LinearFilter; halo.needsUpdate = true;
  const white = new T.SpriteMaterial({ map: halo, color: '#fff3d8', blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), red = white.clone(); red.color.set('#ff2a18');
  const lampsOn = (i, name, end) => {                    // 找車體上那種燈的材質，左右各取一個中心
    const m = cars[i].lod[0], g = m.geometry, P = g.attributes.position, out = []; g.computeBoundingBox();
    for (const part of g.groups) if (m.material[part.materialIndex].name === name) for (const s of [1, -1]) {
      let n = 0; const c = new T.Vector3(-1e9 * end, 0, 0), sum = new T.Vector3(); for (let j = part.start; j < part.start + part.count; j++) { const v = g.index.getX(j), x = P.getX(v), y = P.getY(v), z = P.getZ(v); if (y * s < .1 || x * end < 0 || z > 2.6 && out.length) continue; sum.add(c.set(x, y, z)); n++; }
      if (n) out.push(sum.divideScalar(n));
    }
    return out;
  };
  const last = parts.length - 1, lamps = [[0, 'lamp', 1, white], [last, 'taillamp', parts[last].flip ? 1 : -1, red]].flatMap(([i, n, e, m]) => lampsOn(i, n, e).map(p => { const o = new T.Sprite(m); o.renderOrder = 4; o.userData = { i, end: e, at: p.add(new T.Vector3(e * .06, 0, -cars[i].lod[0].geometry.boundingBox.min.z)) }; root.add(o); return o; }));

  const spray = createSpray(T, { mids, parts, low, touch, half: wide / 2 }); root.add(spray.mesh);
  const U = Object.fromEntries('hemiSky90 hemiLand90 sunCol90 sunDir90 haze90'.split(' ').map(n => [n, { value: new T.Vector3() }]).concat('mist90 clock90 run90 rain90 wet90'.split(' ').map(n => [n, { value: 0 }])));

  const up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), m = new T.Matrix4(), m2 = new T.Matrix4(), sc = new T.Vector3(), tall = parts[0].roof;
  let clock = 0, halo9 = .3, hemi = null, sun = null, lit9 = -1, near9 = 0; const all = parts.reduce((s, p) => s + p.lengthM, 0);
  function place(scene, n, st, dt) {
    if (root.parent !== scene) { scene.add(root); hemi = scene.children.find(o => o.isHemisphereLight); sun = scene.children.find(o => o.isDirectionalLight); }
    const w = n.reverse23 ? -1 : 1;
    for (const [i, { object }] of cars.entries()) {
      const s = st.s - w * mids[i], p = parts[i], h = p.truck / 2, f = n.at(s + w * h), r = n.at(s - w * h);
      a.set(f.x, f.y, f.z); b.set(r.x, r.y, r.z); z.subVectors(a, b).normalize(); x.crossVectors(up, z).normalize(); y.crossVectors(z, x); m.makeBasis(x, y, z).setPosition(a.add(b).multiplyScalar(.5));
      cast.setMatrixAt(i, m2.makeTranslation(0, (p.roof + .55) / 2, 0).premultiply(m).scale(sc.set(p.width - .12, p.roof - .6, p.bodyLengthM)));
      under.setMatrixAt(i, m2.makeTranslation(0, -.13, 0).premultiply(m).scale(sc.set(p.width * 1.75, 1, p.lengthM)));
      // 車體的三個軸換到軌道上：車頭朝前、左、上；掉頭的尾車前後左右都反過來
      const e = m.elements, q = p.flip ? -k : k, M = object.matrix.elements; for (let j = 0; j < 3; j++) { M[j] = e[8 + j] * q; M[4 + j] = e[j] * q; M[8 + j] = e[4 + j] * k; M[12 + j] = e[12 + j]; }
      object.matrixWorldNeedsUpdate = true;
    }
    cast.instanceMatrix.needsUpdate = under.instanceMatrix.needsUpdate = true;
    const rain = window.RideEnv?.look?.rain ?? st.rain, cave = clamp(st.cover47 || 0), env = window.RideEnv, dusk = env?.state?.on && !env.state.manual ? clamp((env.look.N - .2) / .4) : st.night || 0, lit = Math.max(dusk, cave), glow = Math.max(st.night || 0, cave, U.wet90.value * .2);
    clock = (clock + dt) % 600; U.clock90.value = clock; U.run90.value = st.v / 3.6; U.rain90.value = clamp(rain * 1.4); U.wet90.value += (clamp(rain * 2.2) - U.wet90.value) * (1 - Math.exp(-dt / 1.2)); wet.value = U.wet90.value;
    const v = (u, c, q) => u.value.set(c.r * q, c.g * q, c.b * q); if (hemi) { v(U.hemiSky90, hemi.color, hemi.intensity); v(U.hemiLand90, hemi.groundColor, hemi.intensity); } if (sun) { v(U.sunCol90, sun.color, sun.intensity); U.sunDir90.value.subVectors(sun.position, sun.target.position).normalize(); } if (scene.fog) { v(U.haze90, scene.fog.color, 1); U.mist90.value = scene.fog.density; }
    if (Math.abs(lit - lit9) > .01) { lit9 = lit; for (const t of trains) t.light(.12 + .78 * lit); mark.light(.45 * lit); for (const q of seen) if (q.name === 'glass' && !near) q.emissive.set('#ffe2ae').multiplyScalar(.45 * lit); }
    // 沿行進方向量里程：拿離鏡頭最近的那一節當原點，彎道上差不了幾公尺
    const M = cars[near9].object.matrix.elements, q9 = parts[near9].flip ? -1 / k : 1 / k, s0 = st.s, fx = M[0] * q9, fy = M[1] * q9, fz = M[2] * q9; halt.way9.value.set(fx, fy, fz, s0 - w * mids[near9] - (M[12] * fx + M[14] * fz)); if (w < 0) halt.way9.value.set(-fx, -fy, -fz, s0 - w * mids[near9] + (M[12] * fx + M[14] * fz));
    const gate = st.gate, half = j => (gate?.[j]?.length || all + 14) / 2, side = j => -(gate?.[j]?.side || -1) * w; halt.halt9.value.set(-half(0), half(0), n.length - half(1), n.length + half(1)); halt.lamp9.value.set(side(0), side(1), lit, cave);
    glow9?.place(scene, n, s0, w, lit > .02 ? 2.8 * lit * lit : 0, dark.uniforms.k.value);
    white.opacity = .12 + .8 * glow; red.opacity = .2 + .6 * glow; halo9 = .3 + .9 * glow; dark.uniforms.k.value = .82 - .25 * (st.night || 0);
    root.updateMatrixWorld(true);
  }
  const FINE = touch ? 30 : 64;
  function draw(cam, n, st, dt, along) {
    for (const [i, { object, lod: [plain, fine] }] of cars.entries()) if (fine) { const close = a.setFromMatrixPosition(object.matrix).distanceTo(cam.position) < FINE + parts[i].lengthM / 2; fine.visible = close; plain.visible = !close; }
    let best = 1e9; for (const [i, { object }] of cars.entries()) { const d9 = a.setFromMatrixPosition(object.matrix).distanceToSquared(cam.position); if (d9 < best) { best = d9; near9 = i; } }
    for (const o of lamps) { const { i, at, end } = o.userData, M = cars[i].object.matrix; o.position.copy(at).applyMatrix4(M); x.subVectors(cam.position, o.position); const d9 = x.length(); x.divideScalar(d9); y.setFromMatrixColumn(M, 0).normalize().multiplyScalar(end); const q = clamp((x.dot(y) + .1) / .6); o.position.addScaledVector(x, Math.min(.5, d9 * .1)); o.scale.setScalar(Math.max(.001, q * halo9 * (i ? .7 : 1))); }
    spray.frame(n, st, along, U, dt);
  }
  const beam = { p: [0, 0, 0], d: [0, 0, 1] }, high = lamps[0]?.userData.at.z ?? 1.9;
  function lamp() { const e = cars[0].object.matrix.elements, L = parts[0].bodyLengthM / 2 / k; for (let j = 0; j < 3; j++) { beam.p[j] = e[12 + j] + e[8 + j] * high + e[j] * L; beam.d[j] = (e[j] - e[8 + j] * .05) / k; } return beam; }
  const room = d.kind === 'loco' && parts[1] ? 1 : 0;    // 拉近時看哪裡：第一節有客室的車廂
  return { key: model, close: { along: mids[room], h: (d.deck === 2 ? 2.9 : 2.3) * k }, root, place, draw, lamp, uniforms: U, parts, mids, train: { cars }, floor: () => -1e9, leave() { root.removeFromParent(); glow9?.leave(); },
    dispose() { root.removeFromParent(); for (const t of trains) t.dispose(); sign.dispose(); mark.dispose(); spray.dispose(); glow9?.dispose(); for (const q of [ghost, hull, dark, flat, white, red, halo]) q.dispose(); } };
}
