// 虎尾線的甘蔗車：兩軸開頂鐵籠車，下半截黃黑相間的鐵板、上半截鐵絲網，兩端是鏽橘色鐵板。空車看得到底板，重車堆著切段的甘蔗。
// 樣式照照片；台糖沒有公布尺寸，車長照正射影像上的間距推，寬與高為推估。一列車共用三份幾何，一節一個實例。
// 座標跟車身一樣：原點在車身中央的軌面，x 左右、y 向上、z 往車頭。單位公尺。
const L = 3.8, W = .96, LOW = .4, MID = 1.16, TOP = 2.14;
export const CANE = new Set(['cane', 'caneful']), PITCH = 4.4;
const NAVY = '#3c4654', YELLOW = '#dcab25', STEEL = '#4a3d36', RUST = '#b9693a', RUST2 = '#96552f', DARK = '#2a2624', IRON = '#4b4a48';
const seed = (s = 5) => () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;

function texture(T, size, paint) {
  const px = new Uint8Array(size * size * 4), r = seed(9);
  paint((x, y, [a, b, c, d = 255]) => { const i = ((y % size + size) % size * size + (x % size + size) % size) * 4; px.set([a, b, c, d], i); }, r, size);
  const t = new T.DataTexture(px, size, size); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// 鐵絲網：一張 0.32 公尺見方、八格
const wires = T => texture(T, 64, (dot, r, n) => {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const on = x % 8 < 1 || y % 8 < 1, near = x % 8 < 2 || y % 8 < 2, k = 78 + r() * 26; dot(x, y, on ? [k + 14, k - 4, k - 18, 255] : near ? [k, k - 10, k - 22, 190] : [70, 62, 54, 0]); }
});
// 切成一截一截的甘蔗：黃綠、褐、灰紫的短桿橫七豎八疊著，底色是縫裡的暗影。一張約 1.1 公尺見方
const billets = T => texture(T, 256, (dot, r, n) => {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dot(x, y, [44, 38, 26]);
  const tone = [[168, 160, 104], [142, 148, 86], [186, 172, 122], [122, 104, 78], [150, 122, 96], [110, 122, 66], [198, 188, 144]];
  for (let i = 0; i < 520; i++) {
    const c = tone[r() * 7 | 0], a = (r() - .5) * 1.5 + (r() < .12 ? 1.4 : 0), len = 26 + r() * 40, w = 2.2 + r() * 1.8, x0 = r() * n, y0 = r() * n, u = Math.cos(a), v = Math.sin(a), k = .62 + i / 520 * .42;
    for (let s = 0; s < len; s += .7) for (let q = -w; q <= w; q += .7) { const e = 1 - .45 * (q / w) ** 2 - (q > w * .5 ? .16 : 0), cut = s < 2.5 ? 1.18 : 1; dot(Math.round(x0 + u * s - v * q), Math.round(y0 + v * s + u * q), c.map(p => Math.min(255, p * k * e * cut) | 0)); }
  }
});
// 鐵板上的舊漆：直的鏽水痕與掉漆的斑點。一張 1.6 公尺見方
const wear = T => texture(T, 128, (dot, r, n) => {
  const streak = Array.from({ length: n }, () => .8 + r() * .2);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = 255 * Math.min(1, (streak[x] + streak[(x + 1) % n]) / 2 * (.93 + r() * .1)); dot(x, y, [k, k * .985, k * .96]); }
  for (let i = 0; i < 60; i++) { const x0 = r() * n, y0 = r() * n, a = .5 + r() * 1.8, tall = 1 + r() * 4, k = .56 + r() * .34; for (let y = -a * tall; y <= a * tall; y++) for (let x = -a; x <= a; x++) if ((x / a) ** 2 + (y / a / tall) ** 2 < .7 + r() * .5) dot(x0 + x | 0, y0 + y | 0, [235 * k, 200 * k, 175 * k]); }
});

// 帶頂點色與貼圖座標的幾何；貼圖座標照實際尺寸鋪，一張 tile 公尺
function pen(T, tile = 1) {
  const P = [], N = [], C = [], U = [], color = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), at = new T.Vector3();
  const add = (g, x, y, z, hex, rx, ry, rz) => {
    const f = g.toNonIndexed(); f.applyMatrix4(m.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one)); color.set(hex);
    const p = f.attributes.position, n = f.attributes.normal;
    for (let i = 0; i < p.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(color.r, color.g, color.b); U.push((nx > .6 ? p.getZ(i) : p.getX(i)) / tile, (ny > .6 ? p.getZ(i) : p.getY(i)) / tile); }
    f.dispose(); g.dispose();
  };
  return {
    box: (x, y, z, w, h, d, hex, rx = 0, ry = 0, rz = 0) => add(new T.BoxGeometry(w, h, d), x, y, z, hex, rx, ry, rz),
    wheel: (x, y, z, r, w, hex) => add(new T.CylinderGeometry(r, r, w, 14), x, y, z, hex, 0, 0, Math.PI / 2),
    panel: (x, y, z, h, d, hex) => add(new T.PlaneGeometry(d, h), x, y, z, hex, 0, Math.PI / 2, 0),
    geometry: () => { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.computeBoundingSphere(); return g; },
  };
}
const sides = [1, -1];

function frame(T) {
  const k = pen(T, 1.6);
  // 底架、兩軸與中央的連結器
  k.box(0, .4, 0, .62, .13, L - .1, DARK); k.box(0, .47, 0, 2 * W - .06, .05, L - .06, RUST2);
  for (const z of [.72, -.72]) { k.box(0, .25, z, .9, .07, .07, IRON); for (const s of sides) { k.wheel(s * .42, .25, z, .25, .08, IRON); k.box(s * .56, .28, z, .1, .2, .3, DARK); } }
  for (const e of sides) k.box(0, .38, e * (L / 2 + .15), .12, .12, .36, IRON);
  for (const s of sides) {
    // 下半截：黃、黑、黑、黃四塊鐵板
    for (const [i, z] of [-1.4, -.47, .47, 1.4].entries()) k.box(s * W, (LOW + MID) / 2, z, .035, MID - LOW, .93, i % 3 ? NAVY : YELLOW);
    for (const y of [LOW + .02, MID, TOP]) k.box(s * (W + .012), y, 0, .08, y === TOP ? .1 : .06, L, STEEL);
    for (const z of [-1.87, -.935, 0, .935, 1.87]) k.box(s * (W + .025), (LOW + TOP) / 2, z, .07, TOP - LOW, .07, STEEL);
    // 四角往上伸的斜撐與吊鉤
    for (const e of sides) { k.box(s * (W + .02), 1.98, e * 1.66, .05, .86, .06, RUST2, e * .5); k.box(s * (W + .02), TOP + .16, e * 1.85, .06, .3, .07, RUST2); k.box(s * (W + .05), TOP + .3, e * 1.74, .05, .05, .34, STEEL); }
  }
  // 兩端：鏽橘色鐵板、一橫兩直的補強
  for (const e of sides) {
    k.box(0, (LOW + TOP) / 2, e * (L / 2 - .03), 2 * W, TOP - LOW, .04, RUST);
    for (const y of [LOW + .03, (LOW + TOP) / 2, TOP]) k.box(0, y, e * (L / 2), 2 * W + .06, .07, .07, y === TOP ? STEEL : RUST2);
    for (const x of [-.34, .34]) k.box(x, (LOW + TOP) / 2, e * (L / 2), .06, TOP - LOW, .05, RUST2);
  }
  return k.geometry();
}
function mesh(T) { const k = pen(T, .32); for (const s of sides) k.panel(s * W, (MID + TOP) / 2, 0, TOP - MID, L - .1, '#ffffff'); return k.geometry(); }
function load(T) {
  const k = pen(T, 1.1), r = seed(21), pile = z => .2 * (1 - (z / 1.9) ** 4);
  k.box(0, (MID + TOP) / 2 - .2, 0, 2 * W - .07, TOP - MID + .3, L - .12, '#e6e0d0');
  // 頂上：中間高、往四邊落
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const z = (i - 3) * .52, x = (j - 1.5) * .46, h = pile(z) * (1 - (x / 1.1) ** 2) + r() * .08; k.box(x, TOP - .1 + h / 2, z, .52, .2 + h, .58, '#f0ead6', (r() - .5) * .3, r() * .5, (r() - .5) * .3 - x * .25); }
  const tone = ['#b9b27a', '#98a05a', '#cbbf8d', '#8d7a5a', '#a98a6c', '#7d8a48'];
  for (let i = 0; i < 84; i++) { const x = (r() - .5) * 1.86, z = (r() - .5) * 3.6, y = TOP + pile(z) * (1 - (x / 1.1) ** 2) + r() * .09; k.box(x, y, z, .034, .034, .2 + r() * .16, tone[r() * 6 | 0], (r() - .5) * 1.1, r() * 6.3, 0); }
  return k.geometry();
}

/** count 節甘蔗車。wagons 的 object.matrix 由 own.mjs 擺好之後，sync 一次抄進實例。回傳的形狀同 freight.mjs 的 createFreight */
export function createCane(T, { coach, count }) {
  const n = Math.max(1, Math.min(60, count | 0)), full = coach === 'caneful', root = new T.Group(), r = seed(37), color = new T.Color(), junk = [];
  root.name = '甘蔗車';
  const layer = (geometry, material, shadow) => {
    const o = new T.InstancedMesh(geometry, material, n); o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.castShadow = shadow; o.receiveShadow = true; root.add(o); junk.push(geometry, material, ...material.map ? [material.map] : []); return o;
  };
  const body = layer(frame(T), new T.MeshStandardMaterial({ map: wear(T), vertexColors: true, roughness: .88, metalness: .06, side: T.DoubleSide }), true), layers = [body];
  layers.push(layer(mesh(T), new T.MeshStandardMaterial({ map: wires(T), transparent: true, depthWrite: false, roughness: .9, side: T.DoubleSide }), false));
  if (full) layers.push(layer(load(T), new T.MeshStandardMaterial({ map: billets(T), vertexColors: true, roughness: .95 }), true));
  // 每節新舊不一：有的褪色、有的蒙一層鏽
  for (let i = 0; i < n; i++) { const k = .74 + r() * .34, w = r() * .1; body.setColorAt(i, color.setRGB(k + w, k, k - w)); layers[2]?.setColorAt(i, color.setRGB(k + .1, k + .08 + r() * .06, k)); }
  const wagons = Array.from({ length: n }, (_, i) => ({ object: { matrix: new T.Matrix4() }, mid: PITCH * (i + .5) + .1, half: .72 }));
  return {
    wagons, root, length: PITCH * n,
    sync() { for (const o of layers) { wagons.forEach((w, i) => o.setMatrixAt(i, w.object.matrix)); o.instanceMatrix.needsUpdate = true; } },
    dispose() { for (const o of layers) o.dispose(); for (const q of junk) q.dispose(); },
  };
}
