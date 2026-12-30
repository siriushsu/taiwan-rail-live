// 坐在車裡時，窗外的景物先畫滿整張畫面，再由車廂蓋上去。直拿手機時有六成被車廂蓋住，等於白畫。
// 這裡先量出從座位往哪些方向看得到窗外，之後窗外就只畫看得到的那個方框，畫面上的結果一樣。
//
// 量法：把車廂裡固定不動又不透明的大塊（牆、台面、窗框）分別畫在黑底與白底上，兩張有差別的方向就是看得到窗外。
// 以座位為中心分六面量，轉頭時不必重量。量的時候畫在還沒開始畫的螢幕上，接著就被當格的畫面蓋掉。
// 有別的效果要讀整張窗外（雨天的玻璃與濕地面、精細畫質的泛光）、或車廂這一格不會畫時，照原本的方式畫滿。
const SIZE = 384, BLOCK = 6, N = SIZE / BLOCK, STEADY = 20, WORTH = .85, BIG = 1, SWAY = .03;
// 各面的朝向：前、後、右、左、上、下。每面記右、上、前三個方向。
const FACES = [
  [[1, 0, 0], [0, 1, 0], [0, 0, -1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[0, 0, 1], [0, 1, 0], [1, 0, 0]], [[0, 0, -1], [0, 1, 0], [-1, 0, 0]],
  [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]]
];
const maps = /* @__PURE__ */ new WeakMap();
const box90 = globalThis.cabinMask90 = { off: false, maps };
const stats = box90.stats = { frames: 0, masked: 0, redo: 0, miss: 0, faces: 0, fresh: 0 };
let frame = 0, state = null, plan = null, cabin = null, read = { world: -9, shade: -9 }, cool = 0, passes = [];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const faceOf = (d) => {
  const a = d.map(Math.abs), k = a[2] >= a[0] && a[2] >= a[1] ? d[2] < 0 ? 0 : 1 : a[0] >= a[1] ? d[0] > 0 ? 2 : 3 : d[1] > 0 ? 4 : 5, f = FACES[k], w = dot(d, f[2]);
  return [k, dot(d, f[0]) / w, dot(d, f[1]) / w];
};
const pose = (c) => [c.position.x, c.position.y, c.position.z, c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w, ...c.projectionMatrix.elements];
const equal = (a, b) => a.every((x, i) => x === b[i]);

// 會擋住視線的只算大塊、固定、不透明的模型。人、玻璃、雨刷、小零件都不算，寧可多畫一點窗外。
function blocker(o) {
  const m = o.material, g = o.geometry;
  if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !m || Array.isArray(m) || m.isShaderMaterial || m.transparent || m.opacity < 1 || m.alphaTest || m.alphaMap || m.alphaHash || !m.depthWrite || !m.depthTest || !m.colorWrite || m.wireframe || o.morphTargetInfluences?.length || Object.keys(g.attributes).some((k) => /skin|weight/i.test(k))) return false;
  g.boundingSphere || g.computeBoundingSphere();
  return g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() >= BIG;
}
const shown = (o) => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};
const look = (o) => ({ o, g: o.geometry, m: o.material, start: o.geometry.drawRange.start, count: o.geometry.drawRange.count, at: o.matrixWorld.elements.slice() });
const kept = (x, sc) => {
  const { o } = x, r = o.geometry.drawRange;
  if (o.geometry !== x.g || o.material !== x.m || r.start !== x.start || r.count !== x.count || x.m.transparent || !shown(o) || !equal(x.at, o.matrixWorld.elements)) return false;
  let top = o;
  while (top.parent) top = top.parent;
  return top === sc;
};

class Map6 {
  // sway：開列車時座位會隨加減速前後晃幾公分。晃動範圍的兩端與中間各量一次，任何一次看得到就算看得到。
  constructor(sc, cam, sway = false) {
    this.sc = sc;
    this.eye = cam.position.toArray();
    this.at = sway ? [-SWAY, 0, SWAY] : [0];
    this.turn = 0;
    this.sum = null;
    this.since = frame;
    this.faces = [];
    this.wait = null;
    this.list = null;
  }
  near(cam, by) {
    return cam.position.x === this.eye[0] && cam.position.y === this.eye[1] && Math.abs(cam.position.z - this.eye[2]) <= by;
  }
  holds(cam) {
    return this.near(cam, this.at[this.at.length - 1]) && !cam.parent && (!this.list || this.list.every((x) => kept(x, this.sc)));
  }
  // 量一面。兩種底色在同一格畫完，光線才會一樣。
  shoot(k, renderer, draw, cam) {
    const gl = renderer.getContext(), { sc } = this, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, size = Math.min(SIZE, Math.floor(Math.min(W, H) / BLOCK) * BLOCK);
    if (size < SIZE / 2) return;
    // 量到一半轉頭，換了一面就重新來。
    if (this.face !== k) {
      this.face = k;
      this.sum = null;
      this.turn = 0;
    }
    if (!this.list) {
      this.list = [];
      sc.traverse((o) => {
        if (shown(o) && blocker(o)) this.list.push(look(o));
      });
    }
    const eye = cam.clone(false), [x, y, z] = FACES[k], big = new Set(this.list.map((x2) => x2.o)), hid = [];
    // 換掉這個記號，其他模組才不會把它當成乘客的鏡頭。
    eye.isPerspectiveCamera = false;
    eye.position.fromArray(this.eye);
    eye.position.z += this.at[this.turn];
    eye.fov = 90;
    eye.aspect = 1;
    eye.zoom = 1;
    eye.clearViewOffset();
    eye.updateProjectionMatrix();
    eye.quaternion.setFromRotationMatrix(eye.matrix.set(x[0], y[0], -z[0], 0, x[1], y[1], -z[1], 0, x[2], y[2], -z[2], 0, 0, 0, 0, 1));
    eye.updateMatrixWorld(true);
    sc.traverse((o) => {
      if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && !big.has(o) && o.layers.mask) {
        hid.push([o, o.layers.mask]);
        o.layers.mask = 0;
      }
    });
    const hooks = ["onBeforeRender", "onAfterRender"].map((n) => [n, Object.getOwnPropertyDescriptor(sc, n)]);
    for (const [n] of hooks) Object.defineProperty(sc, n, { configurable: true, writable: true, value() {
    } });
    const old = renderer.getRenderTarget(), ratio = renderer.getPixelRatio(), color = renderer.getClearColor(sc.children.find((o) => o.isLight).color.clone()), alpha = renderer.getClearAlpha();
    const port = renderer.getViewport(new cabin.V4()), cut = renderer.getScissor(new cabin.V4()), test = renderer.getScissorTest(), auto = renderer.autoClear, shade = renderer.shadowMap.autoUpdate;
    const shots = [];
    try {
      renderer.shadowMap.autoUpdate = renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.setViewport(0, 0, size / ratio, size / ratio);
      renderer.setScissor(0, 0, size / ratio, size / ratio);
      renderer.setScissorTest(true);
      for (const v of [0, 16777215]) {
        renderer.setClearColor(v, 1);
        renderer.clear();
        draw.call(renderer, sc, eye);
        const b = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, size * size * 4, gl.STREAM_READ);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        shots.push(b);
      }
      this.wait = { k, size, shots, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), at: frame };
    } finally {
      renderer.setClearColor(color, alpha);
      renderer.setViewport(port);
      renderer.setScissor(cut);
      renderer.setScissorTest(test);
      renderer.autoClear = auto;
      renderer.shadowMap.autoUpdate = shade;
      renderer.setRenderTarget(old);
      for (const [n, d] of hooks) d ? Object.defineProperty(sc, n, d) : delete sc[n];
      for (const [o, m] of hid) o.layers.mask = m;
    }
    stats.faces++;
  }
  // 顯示卡畫完才讀，不停下來等。
  collect(gl) {
    const { k, size, shots, sync, at } = this.wait;
    if (frame - at < 2 || gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED) return;
    gl.deleteSync(sync);
    const [a, b] = shots.map((s) => {
      const d = new Uint32Array(size * size);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, s);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d);
      gl.deleteBuffer(s);
      return d;
    });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.wait = null;
    if (this.sum?.length !== size * size) {
      this.sum = new Uint8Array(size * size);
      this.turn = 0;
    }
    const { sum } = this;
    for (let i = 0; i < sum.length; i++) if (a[i] !== b[i]) sum[i] = 1;
    if (++this.turn < this.at.length) return;
    this.sum = null;
    this.turn = 0;
    const n = size / BLOCK, open = new Uint8Array((n + 2) * (n + 2)), box = new Float32Array(n * n * 4), edge = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let x0 = 9e9, x1 = -1, y0 = 9e9, y1 = -1;
      for (let v = y * BLOCK; v < y * BLOCK + BLOCK; v++) for (let u = x * BLOCK; u < x * BLOCK + BLOCK; u++) if (sum[v * size + u]) {
        if (u < x0) x0 = u;
        if (u > x1) x1 = u;
        if (v < y0) y0 = v;
        if (v > y1) y1 = v;
      }
      if (x1 < 0) continue;
      open[(y + 1) * (n + 2) + x + 1] = 1;
      // 往外多抓一個像素，取樣點之間的細縫也算進去。
      box.set([x0 - 1, y0 - 1, x1 + 2, y1 + 2].map((q) => q / size * 2 - 1), (y * n + x) * 4);
    }
    // 內部的格子不影響外框，只留邊緣的。
    const [r, t, f] = FACES[k];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y + 1) * (n + 2) + x + 1;
      if (!open[i] || open[i - 1] && open[i + 1] && open[i - n - 2] && open[i + n + 2] && open[i - n - 3] && open[i - n - 1] && open[i + n + 1] && open[i + n + 3]) continue;
      const q = (y * n + x) * 4;
      for (const [u, v] of [[box[q], box[q + 1]], [box[q + 2], box[q + 1]], [box[q], box[q + 3]], [box[q + 2], box[q + 3]]]) edge.push(r[0] * u + t[0] * v + f[0], r[1] * u + t[1] * v + f[1], r[2] * u + t[2] * v + f[2]);
    }
    this.faces[k] = { n, open, edge: new Float32Array(edge) };
  }
  // 這個鏡頭看得到窗外的外框，-1～1。還有哪一面沒量就回傳那一面的編號。
  view(cam) {
    const p = pose(cam).slice(3);
    if (this.seen && equal(p, this.seen.p)) return this.seen.box;
    const { x, y, z, w } = cam.quaternion, m = cam.projectionMatrix.elements;
    const R = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
    const ray = (u, v) => {
      const a = (u + m[8]) / m[0], b = (v + m[9]) / m[5];
      return [R[0] * a + R[3] * b - R[6], R[1] * a + R[4] * b - R[7], R[2] * a + R[5] * b - R[8]];
    };
    const need = /* @__PURE__ */ new Set();
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) need.add(faceOf(ray(i / 6 - 1, j / 6 - 1))[0]);
    for (const k of need) if (!this.faces[k]) return k;
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    const put = (a, b, c, d) => {
      if (a > 1 || b < -1 || c > 1 || d < -1) return;
      x0 = Math.min(x0, a);
      x1 = Math.max(x1, b);
      y0 = Math.min(y0, c);
      y1 = Math.max(y1, d);
    };
    // 整個角落都是窗外時，邊緣不在畫面上，另外看四個角。
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const [k, a, b] = faceOf(ray(u, v)), { n, open } = this.faces[k], q = (t) => Math.max(0, Math.min(n - 1, Math.floor((t + 1) / 2 * n)));
      if (open[(q(b) + 1) * (n + 2) + q(a) + 1]) put(u, u, v, v);
    }
    for (const k of need) {
      const e = this.faces[k].edge;
      for (let i = 0; i < e.length; i += 12) {
        let a = 9, b = -9, c = 9, d = -9;
        for (let j = i; j < i + 12; j += 3) {
          const X = R[0] * e[j] + R[1] * e[j + 1] + R[2] * e[j + 2], Y = R[3] * e[j] + R[4] * e[j + 1] + R[5] * e[j + 2], Z = -(R[6] * e[j] + R[7] * e[j + 1] + R[8] * e[j + 2]);
          // 接近側面的方向不在畫面上。
          if (Z < .02) {
            a = 9;
            break;
          }
          const u = m[0] * X / Z - m[8], v = m[5] * Y / Z - m[9];
          a = Math.min(a, u);
          b = Math.max(b, u);
          c = Math.min(c, v);
          d = Math.max(d, v);
        }
        put(a, b, c, d);
      }
    }
    const box = x1 < x0 ? [0, 0, 0, 0] : [x0, x1, y0, y1].map((q) => Math.max(-1, Math.min(1, q)));
    this.seen = { p, box };
    return box;
  }
}

const film = (s) => s.children.length <= 2 && [s, ...s.children].find((o) => o.material?.uniforms?.picture)?.material.uniforms;
const grow = ([x, y, w, h], by, W, H) => {
  const a = Math.max(0, x - by), b = Math.max(0, y - by);
  return [a, b, Math.min(W, x + w + by) - a, Math.min(H, y + h + by) - b];
};

// 這一格窗外要畫哪個範圍。回傳 null＝畫滿。
function prepare(renderer, draw, camera, target) {
  const cab = window.mm2gl?.cab, { u } = passes;
  if (box90.off || !cab || !cabin || cabin.at !== frame - 1 || cabin.sc !== cab.sc || cabin.cam !== cab.cam || !u || cool > frame) return null;
  if (!state || state.view === "front" || state.rear90 && window.tail90?.kind === "cab" || window.RideWindow?.state.seat) return null; // 靠窗、走動、上下車時眼睛不在平常的位置
  let map = maps.get(cab.sc);
  if (!map || !map.holds(cab.cam)) {
    map?.wait?.shots.forEach((b) => renderer.getContext().deleteBuffer(b));
    maps.set(cab.sc, map = new Map6(cab.sc, cab.cam, !!map && (map.at.length > 1 || map.near(cab.cam, SWAY))));
    stats.fresh++;
  }
  if (map.wait) map.collect(renderer.getContext());
  if (frame - map.since < STEADY) return null;
  const box = map.view(cab.cam);
  if (typeof box === "number") {
    if (!map.wait) map.shoot(box, renderer, draw, cab.cam);
    return null;
  }
  if ((box[1] - box[0]) * (box[3] - box[2]) / 4 > WORTH) return null;
  const W = target.width, H = target.height, x = Math.floor((box[0] + 1) / 2 * W), y = Math.floor((box[2] + 1) / 2 * H);
  const screen = grow([x, y, Math.max(1, Math.ceil((box[1] + 1) / 2 * W) - x), Math.max(1, Math.ceil((box[3] + 1) / 2 * H) - y)], 3, W, H);
  const wet = u.rain?.value > 0 || window.RideEnv?.look?.rain > 0, fine = window.parent?.RideQuality?.level?.() === "fine";
  // 接縫陰影會往旁邊看最多畫面高的 4.7%，再往外多抓一點。
  const shade = grow(screen, 3, W, H);
  let world = grow(shade, Math.ceil(.047 * H) + 2, W, H);
  // 太陽的光暈要看太陽那一點有多亮，那一點也要畫。
  if (u.sunUV && u.solar && !(u.deep47?.value >= 1 || u.night?.value >= 1)) {
    const s = u.sunUV.value.clone().copy(camera.position).addScaledVector(u.solar.value, 1e3).project(camera);
    if (s.z <= 1) {
      const [a, b] = [[s.x, W], [s.y, H]].map(([q, n]) => Math.floor(Math.max(0, Math.min(1, q * .5 + .5)) * n)), l = Math.min(world[0], Math.max(0, a - 2)), d = Math.min(world[1], Math.max(0, b - 2));
      world = [l, d, Math.max(world[0] + world[2], Math.min(W, a + 3)) - l, Math.max(world[1] + world[3], Math.min(H, b + 3)) - d];
    }
  }
  return { cam: cab.cam, sc: cab.sc, pose: pose(cab.cam), screen, shade: wet || frame - read.shade < 3 ? null : shade, world: wet || fine || frame - read.world < 3 ? null : world, W, H };
}
function within(renderer, box, run) {
  const t = renderer.getRenderTarget();
  if (!box) return run();
  if (t) {
    t.scissorTest = true;
    t.scissor.set(...box);
    renderer.setRenderTarget(t);
    try {
      return run();
    } finally {
      t.scissorTest = false;
      t.scissor.set(0, 0, t.width, t.height);
      renderer.setRenderTarget(t);
    }
  }
  const r = renderer.getPixelRatio(), was = renderer.getScissor(new cabin.V4()), on = renderer.getScissorTest();
  renderer.setScissor(...box.map((x) => x / r));
  renderer.setScissorTest(true);
  try {
    return run();
  } finally {
    renderer.setScissor(was);
    renderer.setScissorTest(on);
  }
}
export function mask(renderer, draw, s, c, main) {
  const target = renderer.getRenderTarget(), go = () => draw.call(renderer, s, c);
  if (s === main.scene) {
    if (c !== main.camera || !target) return go();
    // 上一格省略了窗外，車廂卻沒有畫：先停用一陣子。
    if (plan && cabin?.at !== frame) {
      stats.miss++;
      cool = frame + 120;
    }
    frame++;
    stats.frames++;
    plan = prepare(renderer, draw, c, target);
    passes = Object.assign([[target, s, c]], { u: passes.u });
    if (plan) stats.masked++;
    box90.plan = plan;
    return within(renderer, plan?.world, go);
  }
  const u = film(s);
  if (u) {
    if (u.ao90px && !u.sunUV) {
      passes.push([target, s, c]);
      return within(renderer, plan?.shade, go);
    }
    if (!target && u.sunUV) {
      passes.u = u;
      passes.push([target, s, c]);
      return within(renderer, plan?.screen, go);
    }
    // 別的效果拿整張窗外去用，下一格起畫滿。
    read.world = frame;
    if (u.ao90map) read.shade = frame;
    return go();
  }
  if (!target && c.isPerspectiveCamera && s.children.length > 2) {
    if (plan && (plan.sc !== s || plan.cam !== c || !equal(plan.pose, pose(c)) || !maps.get(s)?.holds(c))) {
      // 省略之後鏡頭或車廂又變了：這一格重畫一次完整的。
      stats.redo++;
      plan = null;
      for (const [t, s2, c2] of passes) {
        renderer.setRenderTarget(t);
        t && t !== passes[0][0] || renderer.clear();
        draw.call(renderer, s2, c2);
      }
      renderer.clearDepth();
    }
    cabin = { sc: s, cam: c, at: frame, V4: passes[0]?.[0].viewport.constructor };
  }
  return go();
}
// 車包每格都把這一格的視角交給車尾模組，從那裡知道車廂會不會畫。
export function watch() {
  const tail = window.tail90, was = tail?.cab;
  if (!was || was.mask90) return;
  tail.cab = function(st) {
    state = st;
    return was.apply(this, arguments);
  };
  tail.cab.mask90 = true;
}
