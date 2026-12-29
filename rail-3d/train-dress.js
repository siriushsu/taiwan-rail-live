// 把 train-body.js 算出來的車體做成 three 的網格：材質、塗裝、車窗、車廂裡的燈，還有車身的名字跟頭牌。
// 車庫（rail-3d/vendor）跟車窗頁（ride/tra/runtime）各有一份 three，不能混用，所以 three 由呼叫的人傳進來：const { buildTrain } = tailor(T, finish)。
// finish(材質, 名字)：車庫用 garage-finish.js 的 finishMaterial，漆面、不鏽鋼、車頂的質感才跟現成車款一樣。
import { GLSL, inkFor, writeName } from './livery-paint.js';
import { buildCar } from './train-body.js';
import { lineup, trueLong } from './train-spec.js';

const { PI } = Math;
// ── 材質：名字照車庫的命名規則，finishMaterial 才認得出是漆面、車頂還是底盤 ──
export const LOOK = { frame: ['#172329', .2, .5, 0], glass: ['#183544', .1, .1, 1], metal: ['#97A7AC', .7, .3, 0], chassis: ['#34424A', .2, .6, 0], rubber: ['#20272A', 0, .8, 0], lamp: ['#FFF2C9', 0, .2, .3], taillamp: ['#B03733', 0, .3, .3], dcream: ['#E9DEBE', 0, .5, .2], dwarn: ['#ECC147', .05, .45, .2], dgrille: ['#59656A', .3, .5, 0], led: ['#F2B441', .05, .3, .2], dgear: ['#8E9698', .3, .5, 0], pane: ['#22333A', 0, .05, 0], room: ['#FFFFFF', 0, .8, 0], cseat: ['#35618E', 0, .9, 0], clight: ['#FFF6DF', 0, .5, 0], cscreen: ['#8FC7BE', 0, .4, 0] };
export const AREA = { dbody: 'body', droof: 'roof', dface: 'face', dband: 'band', dskirt: 'skirt', ddoor: 'door', cseat: 'seat' };

export function tailor(T, finish = m => m) {
  function assetOf(kit, materials) {
    const g = new T.BufferGeometry(), p = [], n = [], ix = [], list = [], tint = kit.bags.has('room'), c = []; for (const [name, b] of kit.bags) { if (tint) for (let i = 0; i < b.p.length; i++) c.push(b.c ? b.c[i] : 1); const base = p.length / 3, start = ix.length; for (const v of b.p) p.push(v); for (const v of b.n) n.push(v); for (const v of b.i) ix.push(v + base); g.addGroup(start, b.i.length, list.length); list.push(materials(name)); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); if (tint) g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeBoundingBox(); g.computeBoundingSphere(); return { geometry: g, materials: list, triangles: ix.length / 3 };
  }
  // 車窗玻璃透明、室內自己有一點亮（車頂擋住陽光，全靠燈）
  const inside = (m, glow) => { m.onBeforeCompile = s => { s.uniforms.roomGlow = glow; s.fragmentShader = 'uniform float roomGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*roomGlow;'); }; m.customProgramCacheKey = () => 'room'; m.clearcoat = 0; };
  // 不鏽鋼的髮絲紋只照高度走：車頭那一面也是水平的紋路
  const level = m => { const before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = function (s, r) { before.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('(steelAt.z+steelAt.y)', 'steelAt.z'); }; m.customProgramCacheKey = () => key + '|level'; };
  const ROOM = {
    pane: m => Object.assign(m, { transparent: true, opacity: .22, depthWrite: false, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.5 }),
    room: (m, glow) => { m.vertexColors = true; inside(m, glow); }, cseat: inside,
    clight: m => { m.emissive.set('#FFF0CF'); m.emissiveIntensity = .66; }, cscreen: m => { m.emissive.set('#7FC4B8'); m.emissiveIntensity = .5; },
  };
  function materialsFor(d) {
    const made = new Map(), live = [], glow = { value: .16 };
    return {
      of(box, nose) {
        return name => {
          const key = AREA[name] === 'body' || AREA[name] === 'band' ? [name, box.half, box.lo, box.hi, nose].join() : name; if (made.has(key)) return made.get(key);
          const area = AREA[name], steel = (area === 'body' || area === 'door') && d.skin !== 'paint', [hex, metalness, rough, coat] = area && area !== 'seat' ? [d.paint[area] === 'body' ? d.paint.body : d.paint[area] || '#999999', steel ? .5 : .06, steel ? .3 : .32, steel ? .15 : .3] : LOOK[name], m = new T.MeshPhysicalMaterial({ name, color: hex, metalness, roughness: rough, clearcoat: coat, side: T.DoubleSide });
          if (ROOM[name]) { ROOM[name](m, glow); made.set(key, m); live.push({ m, area, u: null }); return m; }
          finish(m, steel ? 'dstain' : area === 'roof' || area === 'skirt' ? 'droof' : name); if (steel) level(m);
          if (name === 'lamp') { m.emissive.set('#FFF2C9'); m.emissiveIntensity = .55; } if (name === 'led') { m.emissive.set('#F2A02C'); m.emissiveIntensity = .9; }
          let u = null; if (area === 'body') u = coat3(m, box, nose);
          made.set(key, m); live.push({ m, area, u }); return m;
        };
      },
      /** 只換顏色與圖案，不重做車體 */
      wear(x) { for (const { m, area, u } of live) { if (!area) continue; m.color.set(x.paint[area] === 'body' ? x.paint.body : x.paint[area] || LOOK[m.name]?.[0] || '#999999'); if (u) { u.livMode.value = x.pattern; u.livB.value.set(x.paint.second); u.livLine.value = x.paint.line ? 1 : 0; if (x.paint.line) u.livC.value.set(x.paint.line); } } },
      /** 車廂裡的燈：白天 .16，晚上開燈約 .9 */
      light(k) { glow.value = k; for (const m of made.values()) if (m.name === 'clight') m.emissiveIntensity = .5 + k; },
      dispose() { for (const m of made.values()) m.dispose(); },
    };
  }
  function coat3(m, box, nose) {
    const u = { livB: { value: new T.Color() }, livC: { value: new T.Color() }, livMode: { value: 0 }, livLine: { value: 0 }, livNose: { value: +nose }, livBox: { value: new T.Vector3(box.half, box.lo, box.hi) } }, before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (s, r) { before?.call(this, s, r); Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 livAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlivAt=position;'); s.fragmentShader = GLSL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(livMode>.5)diffuseColor.rgb=livCoat(diffuseColor.rgb);'); };
    m.customProgramCacheKey = () => key + '|livery'; return u;
  }
  /** 車身兩側的名字與車號，貼在 train-body.js 算好的平的那一塊（sign） */
  function lettering(body, { sign, box }) {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 128;
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const ink = new T.MeshStandardMaterial({ map, transparent: true, roughness: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), plate = new T.PlaneGeometry(sign.wide, sign.wide / 5), both = [];
    for (const s of [1, -1]) { const m = new T.Mesh(plate, ink); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(-s, 0, 0), new T.Vector3(0, 0, 1), new T.Vector3(0, s, 0))); m.position.set(sign.x, s * sign.y, sign.z); m.renderOrder = 2; m.visible = false; body.add(m); both.push(m); }
    let written = '';
    return {
      /** x：{ paint, pattern, name, no, bare } */
      write(x) { const text = x.bare ? '' : x.name || '', no = x.bare ? '' : x.no || '', look = inkFor(x, 'own', box, sign.x, sign.z, sign.wide), key = [text, no, look.ink, look.rim].join('|'); for (const m of both) m.visible = !!(text || no); if (key !== written) { written = key; writeName(canvas, text, no, look); map.needsUpdate = true; } },
      dispose() { map.dispose(); ink.dispose(); plate.dispose(); },
    };
  }
  /** 掛在車頭的圓牌。at 是 train-body.js 算好的位置：t 是順著車鼻往上仰幾度 */
  function badge(body, at) {
    const face = new T.MeshStandardMaterial({ color: '#fff', roughness: .62, emissive: '#fff', emissiveIntensity: 0 }), brass = new T.MeshStandardMaterial({ color: '#b8923e', roughness: .4, metalness: .7 }), round = new T.CircleGeometry(at.r, 40), edge = new T.CylinderGeometry(at.r + .035, at.r + .035, .09, 40);
    const group = new T.Group(), disc = new T.Mesh(round, face), rim = new T.Mesh(edge, brass); rim.rotation.x = PI / 2; disc.position.z = .05; group.add(rim, disc); group.visible = false; body.add(group);
    group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-Math.sin(at.t), 0, Math.cos(at.t)), new T.Vector3(Math.cos(at.t), 0, Math.sin(at.t)))); group.position.set(at.x + .02, 0, at.z);
    let map = null, now = null;
    return {
      /** image：畫好牌面的 canvas；key 一樣就不重貼。沒有就拿下來 */
      show(image, key) { group.visible = !!image; if (!image || key === now) return; now = key; map?.dispose(); map = new T.CanvasTexture(image); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; face.map = face.emissiveMap = map; face.needsUpdate = true; },
      light(k) { face.emissiveIntensity = k; },
      dispose() { map?.dispose(); face.dispose(); brass.dispose(); round.dispose(); edge.dispose(); },
    };
  }
  /** 整列：頭車、每一節中間車、掉頭的尾車。most 是只做前幾節。回傳場景群組，車身中心在原點，車頭朝 +X。real 是照真實長度，不是 Q 版的短車身；bogie、folk 是 false 就不做轉向架、不放人偶 */
  function buildTrain(d, { lod = 0, real = false, gap = .34, most = 99, bogie = true, folk = true } = {}) {
    const root = new T.Group(), mats = materialsFor(d), stock = new Map(), list = lineup(d).slice(0, most);
    const car = q => { const key = [q.role, q.type, q.panto].join(); if (!stock.has(key)) { const b = buildCar({ ...d, type: q.type || null, panto: q.panto }, q.role, { lod, long: real ? trueLong(d, q.role) : 1, bogie, folk }); stock.set(key, { ...b, ...assetOf(b.kit, mats.of(b.box, q.role === 'head')) }); } return stock.get(key); };
    const items = list.map(q => ({ ...q, c: car(q) })), total = items.reduce((s, i) => s + i.c.L, 0) + gap * (items.length - 1); let x = total / 2, triangles = 0;
    for (const it of items) { const m = it.mesh = new T.Mesh(it.c.geometry, it.c.materials); m.position.x = it.x = x - it.c.L / 2; if (it.turn) m.rotation.z = PI; m.castShadow = m.receiveShadow = true; root.add(m); x -= it.c.L + gap; triangles += it.c.triangles; }
    mats.wear(d); return { root, items, total, triangles, wear: mats.wear, light: mats.light, dispose() { mats.dispose(); for (const o of stock.values()) o.geometry.dispose(); } };
  }
  return { assetOf, materialsFor, buildTrain, lettering, badge };
}
