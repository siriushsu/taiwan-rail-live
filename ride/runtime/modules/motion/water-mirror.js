// 水面的倒影要把整片風景上下顛倒再畫一遍。車包每隔零點幾秒畫一次、轉頭時每格都畫，不管畫面上有沒有水；
// 大半路段根本看不到水，這一遍等於白畫，而且剛好讓那一格來不及。
// 這裡每格請顯示卡回答「水面露出來了沒」。沒露出來、附近也沒有會映出倒影的水邊濕地，就先不畫；一露出來當格補畫。
// 沒畫的時候，貼圖和它對應的投影都留著上一次的，跟車包兩次重畫之間的樣子一樣。
// Safari 不能這樣問，改看深度圖，見 sight.js。
import { look, read, sight } from "./sight.js";
const RAISE = .5; // 問的時候把水面墊高幾公尺：真的水面露出來之前就會先知道
const EDGE = 190; // 濕地離眼睛多近才會映出倒影（著色器到 164 公尺為止）
const LEVEL = .3; // 倒影從這個高度往上畫，比水面（.36）低一點，岸邊才不會露縫
const LOW = 2;
const FRESH = 6; // 回答超過幾格就不算數
const SWAY = .05; // 轉頭差這麼多（弧度）就當格重畫
const tile = /^E-?\d+_N-?\d+$/;
const stats = { drawn: 0, skipped: 0, asked: 0, forced: 0 };
const box90 = globalThis.waterMirror90 = { off: false, stats };
const worlds = /* @__PURE__ */ new WeakMap(), edges = /* @__PURE__ */ new WeakMap(), idle = [];
let frame = 0, skip = false, owed = false, painted = false, target = null, forced = null, answer = { seen: true, at: -99 }, asked = [], last = null, main = null, start = null, turn = null, aimed = null;

const mirrored = (c) => c.isPerspectiveCamera && c.up.y === -1 && c.near === .21 && c.far === 4100;

// 水面，和墊在它上面、只拿來問的那一片。
function water(scene, camera, gl) {
  let w = worlds.get(scene);
  if (w?.plane.parent === scene) return w;
  const plane = scene.children.find((o) => o.isMesh && o.material.uniforms?.water47 && o.material.uniforms.reflection && o.material.uniforms.reproject);
  if (!plane) return null;
  if (sight.on) {
    worlds.set(scene, w = { plane });
    return w;
  }
  const scout = new plane.constructor(plane.geometry, new plane.material.constructor({
    vertexShader: "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "void main(){gl_FragColor=vec4(0.);}",
    colorWrite: false,
    depthWrite: false,
    transparent: true
  }));
  scout.name = "waterScout";
  scout.position.z = RAISE;
  scout.frustumCulled = false;
  scout.renderOrder = -1e9; // 不透明的都畫完、半透明的還沒開始
  let open = null;
  scout.onBeforeRender = (r, s, c) => {
    if (c !== main?.camera || !r.getRenderTarget() || asked.length > 3) return;
    open = idle.pop() ?? gl.createQuery();
    gl.beginQuery(gl.ANY_SAMPLES_PASSED, open);
  };
  scout.onAfterRender = () => {
    if (!open) return;
    gl.endQuery(gl.ANY_SAMPLES_PASSED);
    asked.push({ q: open, at: frame });
    open = null;
    stats.asked++;
  };
  plane.add(scout);
  // 先在背景編好再開始問；還沒問之前當作看得到水面
  if (globalThis.ready90) {
    scout.visible = false;
    ready90.wait(scout, { scene }).then(() => scout.visible = true);
  }
  worlds.set(scene, w = { plane, scout });
  return w;
}
function listen(gl) {
  if (sight.on) {
    answer = read(gl, frame) ?? answer;
    return;
  }
  while (asked.length && gl.getQueryParameter(asked[0].q, gl.QUERY_RESULT_AVAILABLE)) {
    const { q, at } = asked.shift();
    answer = { seen: !!gl.getQueryParameter(q, gl.QUERY_RESULT), at };
    idle.push(q);
  }
}
// 一格地面裡會映出倒影的濕地範圍。沒有就是 null。
function wet(o) {
  const { position: p, bank53: b, yard: y } = o.geometry.attributes, m = o.matrixWorld.elements;
  if (!b && !y) return null;
  let r = null;
  for (let i = 0; i < p.count; i++) if (b ? b.getX(i) > 0 : y.getX(i) >= 2) {
    const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), x = m[0] * X + m[4] * Y + m[8] * Z + m[12], z = m[2] * X + m[6] * Y + m[10] * Z + m[14];
    r ??= [x, x, z, z];
    r[0] = Math.min(r[0], x);
    r[1] = Math.max(r[1], x);
    r[2] = Math.min(r[2], z);
    r[3] = Math.max(r[3], z);
  }
  return r;
}
// 附近有沒有濕地。一格最多量一塊，還沒量完當作有。
function bank(eye) {
  let spare = 1;
  for (const x of main.blocks.keys()) for (const t of x.children) {
    const o = tile.test(t.name) && t.children.find((g) => g.name === "ground" && !g.isInstancedMesh);
    if (!o) continue;
    let r = edges.get(o.geometry);
    if (r === void 0) {
      if (!spare--) return true;
      edges.set(o.geometry, r = wet(o));
    }
    if (r && Math.hypot(Math.max(r[0] - eye.x, 0, eye.x - r[1]), Math.max(r[2] - eye.z, 0, eye.z - r[3])) < EDGE) return true;
  }
  return false;
}
function settle() {
  if (forced) forced.drag = false;
  forced = null;
}
// 每格開頭，車包決定要不要畫倒影之前。
function begin(st, camera) {
  frame++;
  settle();
  skip = false;
  start = camera.quaternion.clone();
  const gl = main?.renderer.getContext();
  if (sight.on && gl) listen(gl); // 對向列車也在等答案
  if (box90.off || !main || !painted || !(st?.water47 > 0) || st.dry53) return;
  if (!water(main.scene, camera, gl)) return;
  if (!sight.on) listen(gl);
  // 眼睛比墊高的那一片還低時，它遮不到水面，問了不準。
  if (answer.seen || frame - answer.at > FRESH || camera.position.y < LOW || bank(camera.position)) {
    // 省掉過，或者剛換了看的方向，貼圖是舊的：讓車包這一格就重畫。
    if ((owed || turn && turn.angleTo(aimed ?? still(turn)) > SWAY) && !st.drag) {
      st.drag = true;
      forced = st;
      stats.forced++;
    }
  } else skip = true;
}
// 倒影的鏡頭在水面下往上看，水底的地面會擋在前面，整條河變成一片暗色。
// 把投影的近平面換成水面，水面以下的東西就不會畫進來。車包每次重畫前都會重算投影，不用還原。
function above(c) {
  const p = c.projectionMatrix.elements, v = c.matrixWorldInverse.elements;
  const x = v[4], y = v[5], z = v[6], w = -(x * v[12] + y * v[13] + z * v[14]) - LEVEL;
  const k = 2 / (x * (Math.sign(x) + p[8]) / p[0] + y * (Math.sign(y) + p[9]) / p[5] - z + w * (1 + p[10]) / p[14]);
  p[2] = x * k;
  p[6] = y * k;
  p[10] = z * k + 1;
  p[14] = w * k;
}
const still = (q) => q.clone().identity();
// 台鐵與高鐵的側窗是車包排好倒影之後才轉過去的，倒影還朝著車頭。照上一格實際轉了多少，把倒影也轉過去。
function aim(c, at) {
  aimed = turn;
  if (!turn || !start || turn.angleTo(still(turn)) < .01) return;
  const d = c.position.clone().set(0, 0, -1).applyQuaternion(turn.clone().multiply(start));
  d.y *= -1;
  c.lookAt(d.add(c.position));
  c.updateMatrixWorld();
  at?.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
}
// 回傳 true＝這一遍不用畫。
export function mirror(s, c) {
  if (s !== main?.scene) return false;
  if (c === main.camera && start) turn = c.quaternion.clone().multiply(start.clone().invert());
  if (!mirrored(c)) return false;
  const at = worlds.get(s)?.plane.material.uniforms.reproject.value;
  target = main.renderer.getRenderTarget();
  settle();
  if (skip) {
    owed = true;
    stats.skipped++;
    if (at && last) at.copy(last);
    return true;
  }
  aim(c, at);
  owed = false;
  painted = true;
  stats.drawn++;
  above(c);
  if (at) last = at.clone();
  return false;
}
export function ripple(v) {
  main = v;
  const { renderer } = v, tail = window.tail90, light = tail?.light;
  if (light && !light.mirror90) {
    tail.light = function(lamp, camera, tangent, exposure, st) {
      begin(st, camera);
      return light.apply(this, arguments);
    };
    tail.light.mirror90 = true;
  }
  if (renderer.mirror90) return;
  renderer.mirror90 = true;
  if (sight.on) {
    const { render } = renderer;
    renderer.render = function(s, c) {
      render.call(this, s, c);
      if (s !== main.scene || c !== main.camera || !this.getRenderTarget()?.depthTexture) return;
      const plane = water(s, c)?.plane;
      if (plane) look(this, render, c, plane, plane.visible && !box90.off ? plane.matrixWorld.elements[13] + RAISE : null, frame, skip);
    };
  }
  const { clear } = renderer;
  renderer.clear = function() {
    if (skip && target && this.getRenderTarget() === target) return;
    return clear.apply(this, arguments);
  };
}
