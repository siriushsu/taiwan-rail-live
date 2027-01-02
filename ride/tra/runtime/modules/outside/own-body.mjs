// 自己設計車體的自製列車（機務段的設計頁）：車體由 rail-3d/train-body.js 當場長出來，照真實長度，窗戶看得到車廂裡面。
// 介面跟 own.mjs 的 createOwn 一樣，給 outside.js 與月台鏡頭用。車體座標是 X 車頭、Y 左、Z 上。
import { tailor } from '../../../../../rail-3d/train-dress.js';
import { unpack, realSize } from '../../../../../rail-3d/train-spec.js';
import { GLSL } from '../../../../../rail-3d/livery-paint.js';
import { createSpray } from './spray.mjs';
import { createGlow } from './glow.mjs';
import { bogieParts } from './bogie.mjs';
import { createFolks } from './folks.mjs';
import { RIDER, LIGHT, rng } from './cabin.mjs';
import { moodAt } from '../../../../runtime/modules/people/real/moods.mjs';

const GAP = .34, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// 反射：場景沒有環境貼圖，照天光與地面的顏色算一份，斜著看的地方比較亮
const SHINE = { pane: [.9, .06], glass: [.8, .06], dbody: [.34, .05], ddoor: [.34, .05], dface: [.4, .05], droof: [.1, .03], metal: [.3, .2] }, STEEL = [.62, .3];
// 夜裡與地下：月台的燈照在車側，算法跟 form.mjs 一樣。way9 是行進方向與里程，halt9 是兩個月台的起迄里程，lamp9 是月台在哪一側、多暗
function dress(m, [edge, flat], wet, halt) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey(), k = { value: new Float32Array([edge, flat]) }, own = m.name === 'skin';
  m.onBeforeCompile = function (s, r) {
    before.call(this, s, r); if (!own) s.uniforms.shine9 = k; Object.assign(s.uniforms, { wet9: wet }, halt);
    s.fragmentShader = (own ? '' : 'uniform float shine9[2];') + 'uniform float wet9;uniform vec4 way9,halt9,lamp9;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `${own ? 'vec2 shine9=look9.w>.4&&look9.w<.9?vec2(0.):look9.xy;' + NIGHT.replace('lamp9.z>.01', 'lamp9.z>.01&&look9.w<.4') : ''}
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
  m.customProgramCacheKey = () => key + '|dress'; if (m.name === 'pane') m.defines = { ...m.defines, USE_PANE9: 1 };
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
// 玻璃以外的零件併成一份材質，一節車才不用畫十幾次。顏色、反射與粗糙度寫進頂點 look：
// 外面是 [斜看的反射, 正看的反射, 粗糙度]，車裡與會發光的是 [自己發多少光, 跟著車內燈亮多少, 粗糙度]；第四格分種類：0 零件、.25 有塗裝圖案的車身、.5 車裡、.75 駕駛室、1 遠看的窗
const ROOM = { room: [0, 1, .8], cseat: [0, 1, .9], clight: [.5, 1, .5], cscreen: [.5, 0, .4], led: [.9, 0, .4], lamp: [.55, 0, .42] };
function merge(T, mesh, make, steel, cab) {
  const g = mesh.geometry, pos = g.attributes.position, ix = g.index.array, was = g.attributes.color, n = pos.count, col = new Uint16Array(n * 3), look = new Uint8Array(n * 4), lots = new Map(), names = mesh.material.map(m => m.name), body = mesh.material[names.indexOf('dbody')], skin = make(body), pane = mesh.material[names.indexOf('pane')];
  for (const { start, count, materialIndex } of g.groups) {
    const m = mesh.material[materialIndex], to = m === pane ? pane : skin; (lots.get(to) || lots.set(to, []).get(to)).push([start, start + count]); if (m === pane) continue;
    const inner = ROOM[m.name], [a, b] = inner || (steel && /^(dbody|ddoor)$/.test(m.name) ? STEEL : SHINE[m.name] || [0, 0]), kind = inner ? .5 : m === body ? .25 : m.name === 'glass' ? 1 : 0, q = [a, b, inner ? inner[2] : m.roughness, kind].map(v => v * 255), c = m.color.toArray(), tint = m.name === 'room';
    for (let i = start; i < start + count; i++) { const v = ix[i]; look.set(q, v * 4); if (tint && pos.getX(v) > cab) look[v * 4 + 3] = 191; for (let j = 0; j < 3; j++) col[v * 3 + j] = 65535 * Math.min(1, c[j] * (tint ? was.getComponent(v, j) : 1)); }
  }
  const out = new T.BufferGeometry(), index = new ix.constructor(ix.length); let at = 0; for (const [i, l] of [...lots.values()].entries()) { const from = at; for (const [a, b] of l) { index.set(ix.subarray(a, b), at); at += b - a; } out.addGroup(from, at - from, i); }
  out.setAttribute('position', pos); out.setAttribute('normal', g.attributes.normal); out.setAttribute('color', new T.BufferAttribute(col, 3, true)); out.setAttribute('look', new T.BufferAttribute(look, 4, true)); out.setIndex(new T.BufferAttribute(index, 1)); out.boundingBox = g.boundingBox; out.boundingSphere = g.boundingSphere;
  return { geometry: out, material: [...lots.keys()], skin };
}
// body 是 train-dress.js 做的車身材質，塗裝圖案的設定從那裡接過來。glow 是車裡的燈，lit 是遠看時整片窗的燈光
function skinOf(T, body, glow, lit) {
  const m = new T.MeshStandardMaterial({ name: 'skin', vertexColors: true, metalness: .06, roughness: 1, side: T.DoubleSide }), own = { uniforms: {}, vertexShader: '', fragmentShader: '' }; body?.onBeforeCompile(own); own.uniforms.livMode ||= { value: 0 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, own.uniforms, { glow9: glow, lit9: lit }); s.vertexShader = 'attribute vec4 look;varying vec4 look9;varying vec3 livAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlook9=look;livAt=position;');
    s.fragmentShader = 'uniform float glow9,lit9;varying vec4 look9;\n' + GLSL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(livMode>.5&&abs(look9.w-.25)<.1)diffuseColor.rgb=livCoat(diffuseColor.rgb);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=look9.z;')
      .replace('#include <emissivemap_fragment>', `float up9=0.;
#if NUM_HEMI_LIGHTS > 0
up9=dot(normal,hemisphereLights[0].direction);
#endif
if(look9.w>.9)totalEmissiveRadiance+=vec3(1.,.76,.42)*lit9;else if(look9.w>.4)totalEmissiveRadiance+=diffuseColor.rgb*(look9.x+look9.y*(look9.w>.6?min(glow9,.16):glow9)*(.86+.22*up9));`);
  };
  m.customProgramCacheKey = () => 'own skin'; return m;
}

// 乘客與司機：跟真實車款同一套人。座位是車體座標（X 車頭、Y 左、Z 上），人的座標是 X 左、Y 上、Z 車頭
const swap = (s, list) => { for (const [a, b] of list) { if (!s.includes(a)) throw Error('乘客材質對不上：' + a.slice(0, 40)); s = s.replace(a, () => b); } return s; };
const AIR = LIGHT.replace('uniform vec4 weather,bay90;', 'uniform vec4 weather,box9,win9;')
  .replace(/float t=\(\(sun9\.x[\s\S]*?\n\}/, `float t=((sun9.x>0.?box9.z:-box9.z)-p.x)/sun9.x;if(t<0.)return 0.;float y=p.y+sun9.y*t;vec2 e=1.-smoothstep(.0,.06,abs(vec2(y)-win9.xz)-win9.yw);return max(e.x,e.y)*mix(.8,.4,min(1.,t/2.6));
}`).replace('smoothstep(1.2,2.05,p.y)', 'smoothstep(box9.x+.05,box9.x+.9,p.y)').replace('d=1.4-s*p.x', 'd=max(0.,box9.z-s*p.x)');
if (AIR.includes('bay90')) throw Error('乘客光照對不上');
const FOLK = { v: swap(RIDER.v, [['projectionMatrix*viewMatrix*w4', 'projectionMatrix*(modelViewMatrix*vec4(p,1.))']]), f: swap(RIDER.f, [[LIGHT, AIR], ['step(5.97,at9.z)*cab90', 'step(box9.w,at9.z)']]) };
async function createCrowd({ T, items, parts, k, U, seed, lite }) {
  const folks = await createFolks(T, lite), rnd = rng(seed), sec = () => window.trip23?.feed?.at?.() ?? window.RideEnv?.state?.offset ?? 36000, FAR = lite ? 9 : 22, rooms = new Map(); let look = 0, second = false, last = -1;
  const plans = items.map((it, i) => {
    const { seats, holes } = it.c, crew = i === 0 && seats.find(s => s.crew), glass = holes.filter(h => h[0] > 0 && h[2] - h[1] < 8).map(h => [h[3] * k, h[4] * k]).sort((a, b) => a[0] - b[0]), cut = glass.findIndex((h, j) => j && h[0] - glass[j - 1][0] > .8), wide = parts[i].width / 2 - .12;
    const band = l => l.length ? [(Math.min(...l.map(h => h[0])) + Math.max(...l.map(h => h[1]))) / 2, (Math.max(...l.map(h => h[1])) - Math.min(...l.map(h => h[0]))) / 2] : [-9, .01], rows = cut > 0 ? [glass.slice(0, cut), glass.slice(cut)] : [glass, []], floor = Math.min(...seats.map(s => s.z)) * k - .45;
    const list = seats.filter(s => s.taken && !s.crew).slice(0, 63).map(s => {
      let cast; do cast = Math.floor(rnd() * 20); while (cast === last || (cast === 6 || cast === 7) && rnd() < .6); last = cast; const who = Math.floor(rnd() * 4294967296), y = s.y * k, C = Math.cos(s.yaw);
      return { cast, look: who, wear: folks.wearOf(cast, who), side: wide - Math.abs(y) < .55 && Math.abs(C) > .5 ? Math.sign(y) * Math.sign(C) : 0, yaw: s.yaw, turn: (who % 97 / 97 - .5) * .1, x: y, y: s.z * k - .45, z: s.x * k, f: 1, seat: .45 };
    });
    if (crew) { // 手放在把手上，搆不到就停在手臂伸直的地方
      const hands = crew.hold && [1, -1].map((e, j) => { const [t, u, h] = crew.hold[j], o = [e * .19, 1, .04], v = [u - o[0], h + .45 - o[1], t - o[2]], q = Math.min(1, .5 / Math.hypot(...v)); return o.map((c, n) => c + v[n] * q); });
      list.push({ cast: 4, look: 37, wear: { top: '#34425f', bottom: '#23262c' }, kind: 'plain', crew: true, driver: !!hands, hands, side: 0, yaw: 0, turn: 0, x: crew.y * k, y: crew.z * k - .45, z: crew.x * k, f: 1, seat: .45 });
    }
    return { list, half: parts[i].bodyLengthM / 2, box: new T.Vector4(floor, parts[i].roof - .2, wide, crew ? crew.x * k - .7 : 99), win: new T.Vector4(...band(rows[0]), ...band(rows[1])) };
  });
  const shared = {}; for (const n of ['sunDir90', 'sunCol90', 'hemiSky90', 'hemiLand90', 'haze90', 'mist90', 'rain90', 'clock90', 'weather']) shared[n] = U[n];
  const v = new T.Vector3(), away = (i, m, eye) => { v.copy(eye).sub(v.clone().setFromMatrixPosition(m)); const e = m.elements, along = Math.abs(v.x * e[0] + v.y * e[1] + v.z * e[2]) / k; return Math.hypot(Math.sqrt(Math.max(0, v.lengthSq() - along * along)), Math.max(0, along - plans[i].half)); };
  let manned = true;
  function room(i) {
    const L = plans[i], g = new T.Group(); let b = null, was = '', job = null; g.name = `乘客 ${i + 1}`; g.matrixAutoUpdate = false; rooms.set(i, g);
    const drop = () => { if (!b) return; b.removeFromParent(); b.geometry.dispose(); b.material.dispose(); b.data.dispose(); b = null; };
    g.check = () => { const list = L.list.filter(w => manned || !w.crew).map(w => ({ kind: moodAt(w.look, sec(), 'end'), ...w })), id = list.map(w => w.kind).join(); if (id !== was) { was = id; job = folks.job(list); } };
    g.step = ms => { const w = job?.step(ms); if (!w) return; job = null; drop(); b = new T.Mesh(w.g, new T.ShaderMaterial({ vertexShader: FOLK.v, fragmentShader: FOLK.f, side: T.DoubleSide, uniforms: { ...shared, box9: { value: L.box }, win9: { value: L.win }, who9: { value: w.data }, cloth9: { value: folks.map } } })); b.data = w.data; b.frustumCulled = false; b.matrixAutoUpdate = false; g.add(b); g.detail = w.detail; g.ready = true; };
    g.busy = () => !!job; g.free = () => { g.removeFromParent(); drop(); }; g.check(); return g;
  }
  return { plans, rooms,
    /** near：畫得到車裡的那幾節。只有最近的兩三節有人，手機上明顯較遠的第二節不放 */
    frame(root, near, objects, eye) {
      const far = new Map(near.filter(i => plans[i].list.length).map(i => [i, away(i, objects[i].matrixWorld, eye)])), want = [...far.keys()].sort((a, b) => far.get(a) - far.get(b)).slice(0, lite ? 2 : 3), now = performance.now();
      if (lite && want.length === 2) { second = far.get(want[1]) < Math.max(13, far.get(want[0]) + 8) + (second ? 2 : 0); if (!second) want.pop(); }
      for (const i of want) if (!rooms.has(i)) { room(i); break; }
      if (now - look > 2000) { look = now; for (const i of want) rooms.get(i)?.check(); }
      want.map(i => rooms.get(i)).find(g => g?.busy())?.step(lite ? 5 : 6);
      for (const [i, g] of rooms) {
        const on = want.includes(i) && g.ready && (g.sent ||= globalThis.ready90?.(g) !== false);
        if (on) { if (g.parent !== root) root.add(g); const e = objects[i].matrix.elements, m = g.matrix.elements; for (let j = 0; j < 3; j++) { m[j] = e[4 + j] / k; m[4 + j] = e[8 + j] / k; m[8 + j] = e[j] / k; m[12 + j] = e[12 + j]; } g.matrixWorldNeedsUpdate = true; g.updateMatrixWorld(true); g.detail(g.rough = far.get(i) > (g.rough ? FAR - 1 : FAR)); }
        g.visible = on; if (!want.includes(i) && rooms.size > 5) { g.free(); rooms.delete(i); }
      }
    },
    driving(on) { manned = on; for (const g of rooms.values()) g.check(); },
    dispose() { for (const g of rooms.values()) g.free(); rooms.clear(); folks.dispose(); } };
}

export async function createOwnBody({ T, model, design, low, touch }) {
  const d = unpack(design), hsr = d.rail === 'hsr', wide = realSize(d).width, k = wide / 2.84, { buildTrain, lettering, badge } = tailor(T), root = new T.Group(); root.name = '本車外觀';
  // 近的有內裝，遠的不開洞；省電畫質只用遠的那一份
  const bare = { real: true, bogie: false, folk: false }, far = buildTrain(d, { ...bare, lod: 1 }), near = low ? null : buildTrain(d, bare), wet = { value: 0 }, halt = { way9: { value: new T.Vector4(0, 0, 1, 0) }, halt9: { value: new T.Vector4() }, lamp9: { value: new T.Vector4(1, 1, 0, 0) } }, trains = [far, near].filter(Boolean);
  const cars = [], parts = [], mids = []; let at = 0;
  for (const [i, it] of far.items.entries()) {
    const car = new T.Group(), L = it.c.L * k, lod = [far, near].map(t => { const m = t?.items[i].mesh; if (!m) return null; m.castShadow = m.receiveShadow = false; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); car.add(m); return m; });
    car.matrixAutoUpdate = false; root.add(car); cars.push({ object: car, lod });
    parts.push({ i, lengthM: L + GAP, bodyLengthM: L, width: wide, roof: it.c.H * k, floor: .55, flip: !!it.turn, truck: L * .62, axle: hsr ? 2.5 : 2.1 }); mids.push(at + (L + GAP) / 2); at += L + GAP;
  }
  const seen = new Set();
  for (const t of trains) for (const it of t.items) for (const m of it.c.materials) {
    if (seen.has(m)) continue; seen.add(m);
    // 沒有環境貼圖時金屬會變黑，改由上面的反射給光澤
    m.clearcoat = 0; m.metalness = Math.min(m.metalness, .08); m.roughness = Math.max(m.roughness, .42);
    if (m.name === 'pane') dress(m, SHINE.pane, wet, halt);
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
  const last = parts.length - 1, lamps = [[0, 'lamp', 1, white], [last, 'taillamp', parts[last].flip ? 1 : -1, red]].flatMap(([i, n, e, m]) => lampsOn(i, n, e).map(p => { const o = new T.Sprite(m); o.renderOrder = 4; o.userData = { i, end: e, at: p.add(new T.Vector3(e * .06, 0, 0)) }; root.add(o); return o; }));

  // 併材質：同一型的車共用一份幾何
  const warm = { value: .16 }, pane = { value: 0 }, merged = new Map(), make = q => { const m = skinOf(T, q, warm, pane); dress(m, [0, 0], wet, halt); return m; };
  for (const [i, { lod }] of cars.entries()) for (const [j, m] of lod.entries()) if (m) { const g = m.geometry, crew = j && near.items[i].c.seats.find(s => s.crew); if (!merged.has(g)) merged.set(g, merge(T, m, make, d.skin !== 'paint', crew ? crew.x - .75 : 99)); m.geometry = merged.get(g).geometry; m.material = merged.get(g).material; }

  // 轉向架與輪對：跟真實車款同一份，一種尺寸只畫一次；輪子照走過的距離轉
  const sets = new Map(), gear = far.items.map(({ c }, i) => c.bogies.map(({ x: at, r, axles }) => {
    const n = axles.length, R = r * k, axle = (axles[n - 1] - axles[0]) * k, key = [R, axle, n].map(v => v.toFixed(3)).join(); let s = sets.get(key);
    if (!s) { const q = R / .42, long = n > 2 ? 1.42 : 1, g = bogieParts(T, { wheel: .84, axle: axle / q / long, rail: (hsr ? 1.435 : 1.067) / q }, low || touch); g.body.applyMatrix4(new T.Matrix4().makeScale(q, q, q * long)); g.set.applyMatrix4(new T.Matrix4().makeScale(q, q, q)); sets.set(key, s = { ...g, R, axle, n: 0, per: n > 2 ? [1, 0, -1] : [1, -1], spin: 0 }); }
    return { set: s, at: (parts[i].flip ? -at : at) * k, id: s.n++ };
  }));
  const iron = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .35 });
  for (const s of sets.values()) { s.trucks = inst(s.body, iron, s.n); s.wheels = inst(s.set, iron, s.n * s.per.length); s.trucks.name = '轉向架'; s.wheels.name = '輪對'; s.trucks.receiveShadow = s.wheels.receiveShadow = true; s.spots = new Float32Array(s.n * 16); s.turns = new Float32Array(s.n * s.per.length * 16); }

  const spray = createSpray(T, { mids, parts, low, touch, half: wide / 2, axles: gear.flatMap((l, i) => l.flatMap(({ set, at }) => set.per.map(e => mids[i] - at - e * set.axle / 2))) }); root.add(spray.mesh);
  const U = Object.assign(Object.fromEntries('hemiSky90 hemiLand90 sunCol90 sunDir90 haze90'.split(' ').map(n => [n, { value: new T.Vector3() }]).concat('mist90 clock90 run90 rain90 wet90'.split(' ').map(n => [n, { value: 0 }]))), { weather: { value: new T.Vector4(0, 0, 0, 1) } });
  // 乘客載不到就空車跑，不要連車子都沒有
  const crowd = near && await createCrowd({ T, items: near.items, parts, k, U, seed: [...String(design.no || design.name || model)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7), lite: touch }).catch(e => { console.warn('[車外] 乘客', e); return null; });

  const up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), m = new T.Matrix4(), m2 = new T.Matrix4(), m3 = new T.Matrix4(), sc = new T.Vector3(), view = new T.Frustum(), ball = new T.Sphere();
  let clock = 0, halo9 = .3, hemi = null, sun = null, lit9 = -1, near9 = 0, was = null; const all = parts.reduce((s, p) => s + p.lengthM, 0);
  // 軌道上一點的座標框：y 朝上、z 朝行進方向，half 是前後兩個支點離中心多遠
  function basis(n, s, w, half, out) { const f = n.at(s + w * half), r = n.at(s - w * half); a.set(f.x, f.y, f.z); b.set(r.x, r.y, r.z); z.subVectors(a, b).normalize(); x.crossVectors(up, z).normalize(); y.crossVectors(z, x); return out.makeBasis(x, y, z).setPosition(a.add(b).multiplyScalar(.5)); }
  function place(scene, n, st, dt) {
    if (root.parent !== scene) { scene.add(root); hemi = scene.children.find(o => o.isHemisphereLight); sun = scene.children.find(o => o.isDirectionalLight); }
    const w = n.reverse23 ? -1 : 1; if (was != null && Math.abs(st.s - was) < 60) for (const s of sets.values()) s.spin += (st.s - was) * w / s.R; was = st.s;
    for (const [i, { object }] of cars.entries()) {
      const s = st.s - w * mids[i], p = parts[i]; basis(n, s, w, p.truck / 2, m);
      cast.setMatrixAt(i, m2.makeTranslation(0, (p.roof + .55) / 2, 0).premultiply(m).scale(sc.set(p.width - .12, p.roof - .6, p.bodyLengthM)));
      under.setMatrixAt(i, m2.makeTranslation(0, -.13, 0).premultiply(m).scale(sc.set(p.width * 1.75, 1, p.lengthM)));
      // 車體的三個軸換到軌道上：車頭朝前、左、上；掉頭的尾車前後左右都反過來
      const e = m.elements, q = p.flip ? -k : k, M = object.matrix.elements; for (let j = 0; j < 3; j++) { M[j] = e[8 + j] * q; M[4 + j] = e[j] * q; M[8 + j] = e[4 + j] * k; M[12 + j] = e[12 + j]; }
      object.matrixWorldNeedsUpdate = true;
      for (const { set, at, id } of gear[i]) { basis(n, s + w * at, w, set.axle / 2, m).toArray(set.spots, id * 16); for (const [j, f] of set.per.entries()) m2.copy(m).multiply(m3.makeRotationX(set.spin).setPosition(0, set.R, f * set.axle / 2)).toArray(set.turns, (id * set.per.length + j) * 16); }
    }
    cast.instanceMatrix.needsUpdate = under.instanceMatrix.needsUpdate = true;
    const rain = window.RideEnv?.look?.rain ?? st.rain, cave = clamp(st.cover47 || 0), env = window.RideEnv, dusk = env?.state?.on && !env.state.manual ? clamp((env.look.N - .2) / .4) : st.night || 0, lit = Math.max(dusk, cave), glow = Math.max(st.night || 0, cave, U.wet90.value * .2);
    clock = (clock + dt) % 600; U.clock90.value = clock; U.run90.value = st.v / 3.6; U.rain90.value = clamp(rain * 1.4); U.wet90.value += (clamp(rain * 2.2) - U.wet90.value) * (1 - Math.exp(-dt / 1.2)); wet.value = U.wet90.value; U.weather.value.set(st.night || 0, 0, cave, 1); iron.roughness = .62 - .34 * wet.value;
    const v = (u, c, q) => u.value.set(c.r * q, c.g * q, c.b * q); if (hemi) { v(U.hemiSky90, hemi.color, hemi.intensity); v(U.hemiLand90, hemi.groundColor, hemi.intensity); } if (sun) { v(U.sunCol90, sun.color, sun.intensity); U.sunDir90.value.subVectors(sun.position, sun.target.position).normalize(); } if (scene.fog) { v(U.haze90, scene.fog.color, 1); U.mist90.value = scene.fog.density; }
    if (Math.abs(lit - lit9) > .01) { lit9 = lit; warm.value = .12 + .56 * lit; pane.value = .45 * lit; mark.light(.45 * lit); }
    // 沿行進方向量里程：拿離鏡頭最近的那一節當原點，彎道上差不了幾公尺
    const M = cars[near9].object.matrix.elements, q9 = parts[near9].flip ? -1 / k : 1 / k, s0 = st.s, fx = M[0] * q9, fy = M[1] * q9, fz = M[2] * q9; halt.way9.value.set(fx, fy, fz, s0 - w * mids[near9] - (M[12] * fx + M[14] * fz)); if (w < 0) halt.way9.value.set(-fx, -fy, -fz, s0 - w * mids[near9] + (M[12] * fx + M[14] * fz));
    const gate = st.gate, half = j => (gate?.[j]?.length || all + 14) / 2, side = j => -(gate?.[j]?.side || -1) * w; halt.halt9.value.set(-half(0), half(0), n.length - half(1), n.length + half(1)); halt.lamp9.value.set(side(0), side(1), lit, cave);
    glow9?.place(scene, n, s0, w, lit > .02 ? 2.8 * lit * lit : 0, dark.uniforms.k.value);
    white.opacity = [0, .12 + .8 * glow, .4 + .6 * glow][window.DriveScene?.beam ?? 1]; red.opacity = .2 + .6 * glow; halo9 = .3 + .9 * glow; dark.uniforms.k.value = .82 - .25 * (st.night || 0);
    root.updateMatrixWorld(true);
  }
  const FINE = touch ? 30 : 64;
  function draw(cam, n, st, dt, along) {
    cam.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, m2.copy(cam.matrixWorld).invert())); for (const s of sets.values()) s.trucks.count = s.wheels.count = 0;
    for (const [i, { object }] of cars.entries()) { ball.center.setFromMatrixPosition(object.matrix); ball.radius = parts[i].lengthM / 2 + 3; if (view.intersectsSphere(ball)) for (const { set: s, id } of gear[i]) { const q = s.per.length; s.trucks.instanceMatrix.array.set(s.spots.subarray(id * 16, id * 16 + 16), s.trucks.count++ * 16); s.wheels.instanceMatrix.array.set(s.turns.subarray(id * q * 16, (id + 1) * q * 16), s.wheels.count * 16); s.wheels.count += q; } }
    for (const s of sets.values()) for (const o of [s.trucks, s.wheels]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
    for (const [i, { object, lod: [plain, fine] }] of cars.entries()) if (fine) { const close = a.setFromMatrixPosition(object.matrix).distanceTo(cam.position) < FINE + parts[i].lengthM / 2; fine.visible = close; plain.visible = !close; }
    let best = 1e9; for (const [i, { object }] of cars.entries()) { const d9 = a.setFromMatrixPosition(object.matrix).distanceToSquared(cam.position); if (d9 < best) { best = d9; near9 = i; } }
    crowd?.frame(root, [...cars.keys()].filter(i => cars[i].lod[1]?.visible), cars.map(c => c.object), cam.position);
    for (const o of lamps) { const { i, at, end } = o.userData, M = cars[i].object.matrix; o.position.copy(at).applyMatrix4(M); x.subVectors(cam.position, o.position); const d9 = x.length(); x.divideScalar(d9); y.setFromMatrixColumn(M, 0).normalize().multiplyScalar(end); const q = clamp((x.dot(y) + .1) / .6); o.position.addScaledVector(x, Math.min(.5, d9 * .1)); o.scale.setScalar(Math.max(.001, q * halo9 * (i ? .7 : window.DriveScene?.beam > 1 ? 1.6 : 1))); }
    spray.frame(n, st, along, U, dt);
  }
  const beam = { p: [0, 0, 0], d: [0, 0, 1] }, high = lamps[0]?.userData.at.z ?? 1.9;
  function lamp() { const e = cars[0].object.matrix.elements, L = parts[0].bodyLengthM / 2 / k; for (let j = 0; j < 3; j++) { beam.p[j] = e[12 + j] + e[8 + j] * high + e[j] * L; beam.d[j] = (e[j] - e[8 + j] * .05) / k; } return beam; }
  const room = d.kind === 'loco' && parts[1] ? 1 : 0;    // 拉近時看哪裡：第一節有客室的車廂
  return { key: model, close: { along: mids[room], h: (d.deck === 2 ? 2.9 : 2.3) * k }, root, place, draw, lamp, driving: crowd?.driving, uniforms: U, parts, mids, train: { cars }, floor: () => -1e9, leave() { root.removeFromParent(); glow9?.leave(); was = null; },
    dispose() { root.removeFromParent(); crowd?.dispose(); for (const t of trains) t.dispose(); for (const { geometry, skin } of merged.values()) { geometry.dispose(); skin.dispose(); } for (const s of sets.values()) { s.body.dispose(); s.set.dispose(); } sign.dispose(); mark.dispose(); spray.dispose(); glow9?.dispose(); for (const q of [iron, ghost, hull, dark, flat, white, red, halo]) q.dispose(); } };
}
