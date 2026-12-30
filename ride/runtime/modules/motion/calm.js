// 在地圖上跟車時，背後先備好的車窗還沒有人看，卻跟地圖擠同一條執行緒：一口氣蓋完、畫完，地圖就停半秒。
// 這時（外框還是 inert）改成切小塊，一格做一點；按下列車視角以後、露面以前（外框的 rush）不等螢幕，接著一直做完。
// 場景包由 scripts/patch_ride_calm.mjs 接到這裡；沒載入就照原本的做。
import { linked } from "./linked.js";
const SLICE = 20, BURST = 96, box = window.frameElement, next = window.requestAnimationFrame;
const solid = (o) => (o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.geometry && o.material;
const { port1, port2 } = new MessageChannel(), queue = [];
let paving = null, passes = null, since = 0;
port1.onmessage = () => queue.shift()();
// 空跑一次畫面時代替 renderer.render：夜景、陽光、車燈與遠山都掛在場景的 onBeforeRender 上，照 three 的順序叫一遍
function dry(renderer, scene, camera) {
  if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
  if (!camera.parent && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
  if (scene.isScene) scene.onBeforeRender(renderer, scene, camera, renderer.getRenderTarget());
  passes.push([scene, camera, renderer.getRenderTarget(), scene.overrideMaterial]);
}
// 整張畫面的後製（光暈、接縫陰影、雨）與代用材質那幾支：空跑時經過哪些畫面，就照那些畫面編
function* films({ renderer, scene, inside }, passes) {
  const seen = new Set();
  for (const [stage, camera, target, stand] of passes) {
    if (!stand && (stage === scene || stage === inside)) continue;
    const list = [];
    stage.traverse((o) => solid(o) && !o.lean90 && list.push(o));
    for (const o of list) {
      if (stand) {
        const kind = [stand.uuid, !!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, !!o.geometry.morphAttributes.position].join();
        if (seen.has(kind)) continue;
        seen.add(kind);
      }
      const x = stand ? Object.create(o, { material: { value: stand }, children: { value: [] }, visible: { value: true } }) : o;
      const had = new Set(renderer.info.programs), was = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      try {
        renderer.compile(x, camera, stage);
      } finally {
        renderer.setRenderTarget(was);
      }
      for (const p of renderer.info.programs.filter((p) => !had.has(p))) {
        yield* linked(renderer, p, true);
        p.getUniforms();
        p.getAttributes();
        yield;
      }
    }
  }
}
globalThis.calm90 = {
  dry: null,
  pace: 0, // 人走進車廂、下一站間還在備的時候，每格最多做幾毫秒（見 seat/seat.js）
  get on() { return !!box?.inert && !box.waited; },
  // 場景包蓋沿線時，每做一小段就來這裡讓一下。沒人看的時候每格最多做 SLICE 毫秒；趕工時連著做滿 BURST 毫秒才讓。
  // 趕工時訊息跟下一格畫面都排，誰先到就誰叫：只用 setTimeout 每次至少空等 4 毫秒，只用訊息會一直輪不到，因為地圖每格都要畫
  turn() {
    const share = box?.rush ? BURST : calm90.on ? SLICE : calm90.pace;
    if (share && performance.now() - since < share) return true;
    return new Promise((done) => {
      const go = () => {
        if (!done) return;
        since = performance.now();
        done();
        done = null;
      };
      if (box?.rush) {
        queue.push(go);
        port2.postMessage(0);
      }
      next.call(window, go);
    });
  },
  // 第一次畫以前，先把著色器一支一支編好、貼圖一張一張送好。按下去就不等了，剩下的照原本的在畫的時候補
  async draw(view, load) {
    if (!this.on) return;
    try {
      const { upload } = await load();
      // 燈光、霧與玻璃的設定不同就是另一支著色器，所以先空跑一次畫面，讓主程式都設好
      passes = [];
      this.dry = dry;
      try {
        view.draw();
      } finally {
        this.dry = null;
      }
      const work = (function* () {
        yield* upload(view);
        yield* films(view, passes);
      })();
      for (let r; this.on && !r?.done; ) {
        await new Promise((done) => next.call(window, done));
        const end = performance.now() + SLICE;
        do r = work.next();
        while (!r.done && r.value !== "wait" && performance.now() < end);
      }
    } catch (e) {
      console.warn("[分段備車]", e);
    }
    passes = null;
  }
};
// 眼前這一塊沿線地景正在蓋就有值，蓋好、擺上去以後是 null
Object.defineProperty(globalThis, "pave90", { configurable: true, get: () => paving, set(p) {
  paving = p;
  const clear = () => setTimeout(() => { if (paving === p) paving = null; });
  p.then(clear, clear);
} });
