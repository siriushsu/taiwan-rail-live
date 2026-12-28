// 聖誕燈光列車（虛構塗裝）：新自強的車身，窗下一條紅底彩繪，車頂兩側掛四路跑馬燈。
// 亮法跟車庫那輛同一套公式（rail-3d/garage-festoon.js），兩邊同一秒亮同一顆。
import { profile } from '../../fleet/c137/parts.mjs';
import { layout } from '../../fleet/c137/sizes.mjs';
import { festoonLevels } from '../../../../../rail-3d/garage-festoon.js';
const sides = [-1, 1], COLORS = ['#ff3a2c', '#ffb526', '#2be05a', '#4a90ff'], STEP = .84, LOW = 1.16, HIGH = 1.62, GOLD = '#f2c14e', RED = '#bd1f2c', SNOW = '#f6f1e6';
const wide = P => y => { for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, x] = P[i - 1], [b, u] = P[i]; return x + (u - x) * Math.max(0, (y - a) / (b - a)); } return 0; };

// 紅底、上下兩條金線，星星與雪花輪流，一格 2.4 公尺
function painted(T) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 196; const g = c.getContext('2d'); g.fillStyle = RED; g.fillRect(0, 0, 1024, 196); g.fillStyle = GOLD; g.fillRect(0, 12, 1024, 7); g.fillRect(0, 177, 1024, 7);
  const star = (x, y, r) => { g.fillStyle = GOLD; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; g[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); g.fill(); };
  const flake = (x, y, r) => { g.strokeStyle = SNOW; g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const [d, l] of [[.5, .3], [.78, .2]]) for (const s of sides) { g.moveTo(0, -r * d); g.lineTo(s * r * l, -r * (d + l * .7)); } g.stroke(); g.restore(); } };
  flake(150, 98, 52); star(406, 98, 40); flake(662, 98, 40); star(918, 98, 50); for (const x of [278, 534, 790]) { g.fillStyle = SNOW; g.beginPath(); g.arc(x, 98, 8, 0, 7); g.fill(); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.wrapS = T.RepeatWrapping; return map;
}

// cars 是每一節的容器，parts 是規格。回傳的 frame 每格呼叫一次：秒數、天色多暗（0～1）
export function createTrim(T, cars, parts, low) {
  const map = painted(T), paint = new T.MeshStandardMaterial({ map, roughness: .42, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), wire = new T.MeshStandardMaterial({ color: '#1f5a31', roughness: .7 });
  const level = { value: [1, 1, 1, 1] }, bulb = new T.MeshBasicMaterial({ fog: true }), ball = new T.SphereGeometry(.062, low ? 6 : 10, low ? 4 : 7); ball.scale(1, 1.25, 1);
  bulb.onBeforeCompile = s => { s.uniforms.level = level; s.vertexShader = 'attribute float lane;varying float way;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nway=lane;'); s.fragmentShader = 'uniform float level[4];varying float way;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nint w=int(way+.5);float k=w==0?level[0]:w==1?level[1]:w==2?level[2]:level[3];diffuseColor.rgb*=.16+k;'); };
  const made = [map, paint, wire, bulb, ball], still = matchMedia('(prefers-reduced-motion: reduce)').matches, m = new T.Matrix4(), color = new T.Color(); let nth = 0;
  for (const [i, p] of parts.entries()) {
    const X = wide(p.outline || profile(p)), L = p.bodyLengthM / 2, end = L - (p.cab ? p.nose + .15 : .12), doors = p.form?.doors || layout(p).doors, half = (p.form?.dw || p.doors) / 2 + .1, gaps = doors.map(z => [z - half, z + half]).sort((a, b) => a[0] - b[0]), runs = []; let from = -L + .1;
    for (const [a, b] of [...gaps, [end, end]]) { if (a - from > .5) runs.push([from, a]); from = b; }
    // 彩繪貼在鋼板外面，避開車門
    const P = [], N = [], U = [], I = [], cuts = [LOW, (LOW + HIGH) / 2, HIGH];
    for (const s of sides) for (const [a, b] of runs) for (let j = 1; j < cuts.length; j++) { const at = P.length / 3; for (const [y, z] of [[cuts[j - 1], a], [cuts[j - 1], b], [cuts[j], b], [cuts[j], a]]) { P.push(s * (X(y) + .009), y, z); N.push(s, 0, 0); U.push(-s * z / 2.4, (y - LOW) / (HIGH - LOW)); } I.push(...(s > 0 ? [at, at + 2, at + 1, at, at + 3, at + 2] : [at, at + 1, at + 2, at, at + 2, at + 3])); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); made.push(g);
    const skin = new T.Mesh(g, paint); skin.name = '聖誕彩繪'; skin.receiveShadow = true; cars[i].object.add(skin);
    // 燈串：車頂兩側，燈泡從電線往外垂
    const y = p.roof - .2, x = X(y) + .035, n = Math.floor((end + L - .3) / STEP), geo = ball.clone(), lane = new Float32Array(n * 2), dots = new T.InstancedMesh(geo, bulb, n * 2); let k = 0;
    for (const s of sides) for (let j = 0; j < n; j++) { const c = (nth + (p.flip ? n - 1 - j : j)) % 4; dots.setMatrixAt(k, m.makeTranslation(s * (x + .045), y - .05, end - .15 - (j + .5) * STEP)); dots.setColorAt(k, color.set(COLORS[c])); lane[k++] = c; }
    nth += n; geo.setAttribute('lane', new T.InstancedBufferAttribute(lane, 1)); dots.name = '燈串'; dots.frustumCulled = false; cars[i].object.add(dots); made.push(geo, dots);
    const cord = new T.BoxGeometry(.022, .022, end + L - .3); made.push(cord); for (const s of sides) { const q = new T.Mesh(cord, wire); q.position.set(s * (x + .02), y + .015, (end - L) / 2); cars[i].object.add(q); }
  }
  return { frame(seconds, dark) { const a = festoonLevels(seconds, 'day', still), b = festoonLevels(seconds, 'night', still); for (let c = 0; c < 4; c++) level.value[c] = a[c] + (b[c] - a[c]) * dark; }, dispose() { for (const q of made) q.dispose(); } };
}
