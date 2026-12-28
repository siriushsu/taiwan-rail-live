// 站房的玻璃帷幕：站房模型是給車窗外看的，整面玻璃只有一個顏色，站在月台上貼近看就像一塊板子。
// 把站房的直立玻璃面拆出來，換成有窗框的小貼圖，晚上透出站內的燈光。模型的形狀不動。
import { picture } from './dress.mjs';
const N = 8, W = 1.5, H = 1.2; // 一張圖 8×8 格，一格寬 1.5 公尺、高 1.2 公尺
const glassy = (r, g, b) => { const hi = Math.max(g, b), k = r / (hi || 1); return hi < .6 && k > .1 && k < .61; }; // 玻璃、天窗偏藍綠；屋頂、牆、鐵件的紅綠藍差不多
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const hex = c => `rgb(${c.map(v => Math.round(255 * Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))).join()})`;

// 一格一格畫：frame 是窗框的顏色，cell 給每一格的顏色
const grid = (T, frame, cell) => picture(T, 512, 512, (x, w) => { const d = w / N; x.fillStyle = hex(frame); x.fillRect(0, 0, w, w); for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { x.fillStyle = hex(cell(a, b)); x.fillRect(a * d + 1.5, b * d + 1.8, d - 3, d - 3.6); } }, true);

export function panes({ T, scene }) {
  const list = [], looks = new Map(); let lamp, was = 0;
  scene.traverse(o => { if (o.isMesh && o.name === 'stationHall' && !o.userData.panes9 && o.geometry?.index && o.geometry.attributes.color) list.push(o); });
  for (const o of list) {
    // 站房模型的招牌底、窗台常跟牆貼在同一個平面，會閃：深色的固定在前
    for (const m of [].concat(o.material)) { const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = function (e, r) { was?.call(m, e, r); e.vertexShader = e.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_COLOR\ngl_Position.z-=projectionMatrix[3][2]*6e-4*dot(color.rgb,vec3(.3,.5,.2));\n#endif'); }; m.customProgramCacheKey = () => key + 'panes'; m.needsUpdate = true; }
    o.userData.panes9 = true; const p = o.geometry.attributes.position, c = o.geometry.attributes.color, ix = o.geometry.index, keep = [], sets = new Map(); let low = Infinity;
    const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], at = (i, q) => { q[0] = p.getX(i); q[1] = p.getY(i); q[2] = p.getZ(i); };
    for (let i = 0; i < ix.count; i += 3) {
      const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!t.every(v => glassy(c.getX(v), c.getY(v), c.getZ(v)))) { keep.push(...t); continue; }
      at(t[0], A); at(t[1], B); at(t[2], C); const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, flat = Math.hypot(nx, nz), l = Math.hypot(flat, ny); if (!l || flat / l < .6) { keep.push(...t); continue; } // 平放的天窗照舊
      const key = [c.getX(t[0]), c.getY(t[0]), c.getZ(t[0])].map(v => v.toFixed(3)).join(); if (!sets.has(key)) sets.set(key, { rgb: key.split(',').map(Number), P: [], Nn: [], F: [] }); const S = sets.get(key);
      for (const q of [A, B, C]) { S.P.push(...q); low = Math.min(low, q[1]); } const way = (Math.abs(nz) > Math.abs(nx) ? -nz : nx) < 0 ? -1 : 1; S.F.push([-nz / flat * way, nx / flat * way]); for (let k = 0; k < 3; k++) S.Nn.push(nx / l, ny / l, nz / l);
    }
    if (!sets.size) continue;
    const x0 = p.getX(0), z0 = p.getZ(0);
    for (const [key, S] of sets) {
      if (!looks.has(key)) {
        lamp ||= grid(T, [0, 0, 0], (a, b) => { const w = a >> 1, k = (hash(w, b) < .42 ? .12 + .1 * hash(b, w) : .4 + .45 * hash(b + 9, w)) * (.88 + .12 * hash(a, b + 4)); return [k, k * .82, k * .55]; }); // 兩格一間，有的亮有的暗
        const m = new T.MeshLambertMaterial({ map: grid(T, [.36, .39, .41], (a, b) => { const k = .82 + .5 * hash(a + 3, b + 5); return S.rgb.map(v => v * k); }), emissive: 0xffffff, emissiveMap: lamp, emissiveIntensity: 0, vertexColors: true, side: T.DoubleSide }); m.name = '站房玻璃'; looks.set(key, m);
      }
      const n = S.P.length / 3, uv = new Float32Array(n * 2), tone = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const [tx, tz] = S.F[i / 3 | 0], h = S.P[i * 3 + 1] - low; uv[i * 2] = ((S.P[i * 3] - x0) * tx + (S.P[i * 3 + 2] - z0) * tz) / (W * N); uv[i * 2 + 1] = h / (H * N); tone.fill(1 + .45 * Math.min(1, h / 14), i * 3, i * 3 + 3); } // 越高映到越多天空
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(S.P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(S.Nn, 3)); G.setAttribute('uv', new T.BufferAttribute(uv, 2)); G.setAttribute('color', new T.BufferAttribute(tone, 3)); G.computeBoundingSphere();
      const g = new T.Mesh(G, looks.get(key)); g.name = 'stationHall glass'; g.receiveShadow = true; o.add(g); g.updateMatrixWorld(true);
    }
    o.geometry.setIndex(keep);
  }
  return { count: list.length, panes: looks.size, frame(night) { if (was === night) return; was = night; for (const m of looks.values()) m.emissiveIntensity = night * .26; } };
}
