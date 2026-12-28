// 塗裝穿到車庫的車模上：每一區換色、車身疊圖案，車身兩側貼名字與車號。部位與公式在 livery-paint.js。
import * as T from './vendor/three.module.js';
import {AREAS,GLSL,partsOf,colorAt,inkFor} from './livery-paint.js';

function patterned(m, box, nose) {
  const u = { livB: { value: new T.Color() }, livC: { value: new T.Color() }, livMode: { value: 0 }, livLine: { value: 0 }, livNose: { value: +nose }, livBox: { value: new T.Vector3(box.half, box.lo, box.hi) } }, before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = function (s, r) {
    before.call(this, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 livAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlivAt=position;');
    s.fragmentShader = GLSL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(livMode>.5)diffuseColor.rgb=livCoat(diffuseColor.rgb);');
  };
  m.customProgramCacheKey = () => key + '|livery'; m.needsUpdate = true;
  return u;
}
/** 車身那幾個部位的上下緣與半車長 */
function bodyBox(asset, names) {
  const g = asset.geometry, p = g.getAttribute('position'), index = g.index; let lo = 9, hi = 0;
  for (const s of g.groups) if (names.includes(asset.materials[s.materialIndex]?.name)) for (let k = s.start; k < s.start + s.count; k += 5) { const z = p.getZ(index ? index.getX(k) : k); if (z < lo) lo = z; if (z > hi) hi = z; }
  return { half: asset.size.x / 2, lo, hi };
}
/** 車身側面哪一塊最平：把兩側的外緣量成一張深度圖，挑起伏最小、沒有壓到腰帶、離想要的位置最近的一塊 */
const STEP = .07;
function flatSpot({ geometry, materials }, body, box, want) {
  const p = geometry.getAttribute('position'), index = geometry.index, n = index ? index.count : p.count, X0 = -box.half, nx = Math.ceil(box.half * 2 / STEP), Z0 = box.lo + .06, nz = Math.ceil((box.hi - box.lo) * .5 / STEP), deep = { 1: new Float32Array(nx * nz), '-1': new Float32Array(nx * nz) }, other = { 1: new Uint8Array(nx * nz), '-1': new Uint8Array(nx * nz) };
  for (const run of geometry.groups) for (let t = run.start, mine = body.includes(materials[run.materialIndex]?.name); t < Math.min(n, run.start + run.count); t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => index ? index.getX(t + k) : t + k), ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), cx = p.getX(c), cz = p.getZ(c), area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-7) continue;
    const ay = p.getY(a), by = p.getY(b), cy = p.getY(c), i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - X0) / STEP)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - X0) / STEP)), k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - Z0) / STEP)), k1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - Z0) / STEP));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const x = X0 + i * STEP, z = Z0 + k * STEP, u = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / area, v = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / area, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      const y = u * ay + v * by + w * cy; for (const s of [1, -1]) if (s * y > deep[s][k * nx + i]) { deep[s][k * nx + i] = s * y; other[s][k * nx + i] = mine ? 0 : 1; }
    }
  }
  let best = null; const low = box.lo + (box.hi - box.lo) * .23;
  for (const wide of [2.3, 1.7]) {
    const w = Math.round(wide / STEP), h = Math.round(wide / 5 / STEP);
    for (let k = 0; k + h < nz; k++) for (let i = 0; i + w < nx; i++) {
      const out = {}; let rough = 0, over = 0;
      for (const s of [1, -1]) { let lo = 9, hi = 0; for (let b = k; b <= k + h; b++) for (let a = i; a <= i + w; a++) { const y = deep[s][b * nx + a]; over += other[s][b * nx + a]; if (y < lo) lo = y; if (y > hi) hi = y; } out[s] = hi; rough = Math.max(rough, hi - lo); }
      const x = X0 + (i + w / 2) * STEP, z = Z0 + (k + h / 2) * STEP, cost = Math.max(0, rough - .012) * 12 + over / (w * h) * .8 + Math.abs(x - want) * .035 + Math.abs(z - low) * .35 + (wide < 2 ? .12 : 0);
      if (!best || cost < best.cost) best = { x, z, wide, out, cost, rough };
    }
  }
  return best;
}
const STEAM = new Set(['ck124', 'ct273', 'dt668']);   // 沒有平的車身可以寫字
/** 給一列編組換裝。wear(design) 可以一直叫，只改顏色與貼字，不重新載入 */
export function dress(consist) {
  const coats = [];
  for (const [asset, id] of new Map(consist.cars.map(c => [c.asset, c.id]))) {
    if (!partsOf(id, 'body').length) continue;
    const box = bodyBox(asset, partsOf(id, 'body')), list = [], nose = id === consist.cars[0].id;   // 中間車是 -mid，客車是別款
    for (const [area] of AREAS) for (const m of asset.materials) if (partsOf(id, area).includes(m.name)) {
      list.push({ area, m, stock: { color: m.color.clone(), metalness: m.metalness, roughness: m.roughness }, pattern: area === 'body' || area === 'band' ? patterned(m, box, nose) : null });
    }
    coats.push({ id, box, list });
  }
  // 車身名字：第一節車的兩側，貼在窗下、避開車門和扶手；蒸汽機車沒有平的車身，改貼第一節客車。
  const steam = STEAM.has(consist.cars[0].id), head = consist.cars[+steam], box = coats.find(c => c.id === head.id)?.box ?? { half: 4, lo: .8, hi: 3.4 };
  const loco = !steam && consist.cars[1].asset !== head.asset && !consist.cars[1].id.startsWith(head.id), at = flatSpot(head.asset, partsOf(head.id, 'body'), box, loco ? 0 : box.half * .3);
  const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 128;
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 8;
  const ink = new T.MeshStandardMaterial({ map: texture, transparent: true, roughness: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), plate = new T.PlaneGeometry(at.wide, at.wide / 5), signs = [];
  for (const s of [1, -1]) {
    const m = new T.Mesh(plate, ink); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(-s, 0, 0), new T.Vector3(0, 0, 1), new T.Vector3(0, s, 0)));
    m.position.set(at.x, s * (at.out[s] + .012), at.z); m.renderOrder = 2; m.visible = false; head.body.add(m); signs.push(m);
  }
  let written = '';
  function letter(d) {
    const { ink: color, rim } = inkFor(d, head.id, box, at.x, at.z, at.wide, !steam), text = d.bare ? '' : d.name || '', no = d.bare ? '' : d.no || '', key = [text, no, color, rim].join('|');
    for (const m of signs) m.visible = !!(text || no);
    if (key === written) return; written = key;
    const g = canvas.getContext('2d'), FONT = '-apple-system,"PingFang TC","Noto Sans TC",sans-serif'; g.clearRect(0, 0, 640, 128); g.fillStyle = color; g.strokeStyle = rim || color; g.lineWidth = 12; g.lineJoin = 'round'; g.textBaseline = 'middle'; const put = (t, x, y) => { if (rim) g.strokeText(t, x, y); g.fillText(t, x, y); };
    g.font = `900 78px ${FONT}`; const a = g.measureText(text).width; g.font = `700 50px ${FONT}`; const b = no ? g.measureText(no).width : 0, gap = text && no ? 26 : 0, k = Math.min(1, 620 / (a + b + gap)), x = (640 - (a + b + gap) * k) / 2;
    g.save(); g.translate(x, 64); g.scale(k, k); g.font = `900 78px ${FONT}`; put(text, 0, 2); g.font = `700 50px ${FONT}`; if (no) put(no, a + gap, 12); g.restore();
    texture.needsUpdate = true;
  }
  return {
    wear(d) {
      for (const { id, list } of coats) for (const { area, m, stock, pattern } of list) {
        const own = d.paint?.[area], hex = own ? colorAt(d, id, area) : null;
        // 上了漆就不再是裸露的不鏽鋼
        if (hex) { m.color.set(hex); m.metalness = Math.min(stock.metalness, .14); m.roughness = Math.max(.4, Math.min(stock.roughness, .5)); } else { m.color.copy(stock.color); m.metalness = stock.metalness; m.roughness = stock.roughness; }
        if (pattern) { pattern.livMode.value = area === 'body' || own === 'body' ? d.pattern || 0 : 0; pattern.livB.value.set(colorAt(d, id, 'second')); const line = colorAt(d, id, 'line'); pattern.livLine.value = line ? 1 : 0; if (line) pattern.livC.value.set(line); }
      }
      letter(d);
    },
    dispose() { texture.dispose(); ink.dispose(); plate.dispose(); },
  };
}
