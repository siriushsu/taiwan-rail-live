// 還沒露過面的東西先在背景編好著色器、送好貼圖、各試畫一次，再讓它出現。等到要畫的那一格才編，手機會整個停下來等。
// 一次只編一支，編好才換下一支（怎麼等見 linked.js）；沒有人排隊時，自己把場景裡還沒畫過的找出來編。
//   ready90(物件)                      好了沒。第一次問就排進去，回 false 的時候先別讓它露面
//   ready90.rush(毫秒)                 露面以前趕工，全部編完回 true
//   ready90.wait(物件, {scene, around}) 同一件事，等到好了才完成。around(做) 可以在編的那一刻把東西擺成要露面的樣子
import { linked } from "./linked.js";
import { spread } from "./draws.js";
const REST = 1500; // 隔多久再找一次還沒畫過的，毫秒
const drawn = (o) => (o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.geometry && o.material;
let gear = null, small = null, ahead = null, busy = false, next = 0, nap = 0;
const asked = new WeakMap(), queue = [], tried = new WeakMap();

function* textures(renderer, m) {
  const { properties } = renderer;
  for (const u of [...Object.values(properties.get(m).uniforms || {}).map((x) => x?.value), ...Object.values(m)].flat())
    if (u?.isTexture && !u.isRenderTargetTexture && u.image && u.version > 0 && properties.get(u).__version !== u.version) {
      renderer.initTexture(u);
      yield;
    }
}
function* make({ root, scene, around, alone }) {
  const { renderer, camera } = gear, list = [], { info } = renderer;
  // 從最裡面的開始，編到外層時裡面的都有了，一次才只會多一支
  if (alone) list.push(root);
  else root.traverse((o) => drawn(o) && list.unshift(o));
  for (const o of list) {
    if (gear.renderer !== renderer) return;
    const had = new Set(info.programs), was = renderer.getRenderTarget(), go = () => renderer.compile(o, camera, scene ?? gear.scene);
    renderer.setRenderTarget(small); // 窗外是先畫到一張圖上，直接畫到畫布的那種編了用不到
    try {
      around ? around(go) : go();
    } finally {
      renderer.setRenderTarget(was);
    }
    const fresh = info.programs.filter((p) => !had.has(p));
    for (const p of fresh) {
      if (!hurry) yield* linked(renderer, p, true);
      if (!p.program) continue; // 等的時候被收掉了
      p.getUniforms();
      p.getAttributes();
      yield "wait";
    }
    for (const m of [o.material].flat()) yield* textures(renderer, m);
    if (fresh.length) yield* spread({ ...gear, scene: scene ?? gear.scene }, () => 99, o);
  }
}
// 下一段已經蓋好、還沒換過去：之後才擺進去的也一起找
export const alsoSoon = (scene) => { ahead = scene; };
// 還沒編過，或編好之後又改了樣子（加了雪、遠山的樹）、還沒照新的畫過
const stale = (p, m) => !p.currentProgram || p.__version !== undefined && p.__version !== m.version;
// 場景裡還沒編過的：車站另一頭、還沒進畫面的地、關著的看板
function seek() {
  const { renderer } = gear;
  for (const scene of new Set([gear.scene, ahead])) scene?.traverse((o) => {
    if (!drawn(o) || o.lean90) return;
    for (const m of [o.material].flat()) if (tried.get(m) !== m.version && stale(renderer.properties.get(m), m)) {
      tried.set(m, m.version);
      queue.push({ root: o, scene, alone: true, idle: true });
      return;
    }
  });
}
let job = null, work = null, hurry = false;
// 做到 end 為止，全部做完回 true。平常一次只做一小步；hurry 時不等空檔，一直做下去
function step(end) {
  do {
    if (!job) {
      if (!queue.length && (hurry || performance.now() > next)) {
        next = performance.now() + REST;
        seek();
      }
      job = queue.splice(Math.max(0, queue.findIndex((x) => !x.idle)), 1)[0];
      if (!job) return true;
      work = make(job);
    }
    let r;
    try {
      do r = work.next();
      while (!r.done && (hurry || r.value !== "wait") && performance.now() < end);
    } catch (e) {
      console.warn("[先編好]", e);
      r = { done: true };
    }
    if (r.done) {
      job.ok = true;
      job.done?.();
      job = null;
    }
  } while (hurry && performance.now() < end);
  return false;
}
function start() {
  clearTimeout(nap);
  if (busy || !gear) return;
  busy = true;
  const tick = () => {
    if (!step(performance.now() + 1)) return void requestAnimationFrame(tick);
    busy = false;
    nap = setTimeout(start, REST);
  };
  requestAnimationFrame(tick);
}
function put(root, how = {}) {
  const job = { root, ...how };
  job.wait = new Promise((done) => job.done = done);
  queue.push(job);
  start();
  return job;
}
function ready(root) {
  let job = asked.get(root);
  if (!job) {
    let old = true;
    root.traverse((o) => { if (drawn(o)) for (const m of [o.material].flat()) old &&= !!gear.renderer.properties.get(m).currentProgram; });
    asked.set(root, job = old ? { ok: true } : put(root));
  }
  return !!job.ok;
}
ready.wait = (root, how) => put(root, how).wait;
// 載入畫面還蓋著的時候趕工：做 ms 毫秒，全部編完回 true。留到露面以後才編，剛上車那幾秒會一直停
ready.rush = (ms) => {
  hurry = true;
  try {
    return step(performance.now() + ms);
  } finally {
    hurry = false;
  }
};
export function soon({ renderer, scene, camera, Target, trip }) {
  small ??= new Target(1, 1);
  gear = { renderer, scene, camera, Target, trip };
  ahead = null;
  globalThis.ready90 = ready;
  start();
}
