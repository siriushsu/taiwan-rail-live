import { warm, upload } from "./hitch.js";
import { lean, ahead } from "./lean.js";
import { same } from "../../../../runtime/modules/motion/same.js";
import { soon, alsoSoon } from "../../../../runtime/modules/motion/soon.js";
import { watch, spread } from "../../../../runtime/modules/motion/draws.js";
const on = (k) => new URLSearchParams(location.search).get(k) === "1";
let live = null;
export function mount(v) {
  live = v;
  window.smooth90 ??= { mount, adopt, ahead: prepare, block };
  same(v.renderer);
  if (v.scene.userData.early90) return;
  if (on("hitch90")) {
    watch(v.renderer);
    warm(v);
  }
  if (on("lean90")) lean(v);
  if (on("hitch90")) soon(v);
}
function adopt(v) {
  live = v;
  if (v.scene.userData.early90 && on("lean90")) lean(v);
  if (on("hitch90")) soon(v);
}
function pose(next) {
  const r = window.ride, live2 = globalThis.lean90?.camera;
  if (!r?.state || !live2) return null;
  // 反射預熱對準高鐵實際車頭停點。沒有前段投影時保留原來的準備方式。
  const from = /^thsr-main-[ab]$/.test(next.trip.id) && globalThis.lean90?.hsrMirror &&
    Number.isFinite(next.trip.s90a) ? next.trip.s90a : 0;
  const c = live2.clone(), s = r.state.s, a = r.trip.at(s), b = next.trip.at(from), turn = next.trip.angle(from) - r.trip.angle(s);
  const x = c.position.x - a.x, z = c.position.z - a.z, C = Math.cos(turn), S = Math.sin(turn);
  c.position.set(b.x + C * x + S * z, b.y + c.position.y - a.y, b.z - S * x + C * z);
  c.quaternion.premultiply(c.quaternion.clone().set(0, Math.sin(turn / 2), 0, Math.cos(turn / 2)));
  c.updateMatrixWorld();
  return c;
}
function prepare(P, v) {
  const { scene } = v;
  scene.userData.early90 = true;
  const work = (function* () {
    if (on("step90")) yield* scene.userData.fill90?.(0) || [];
    if (on("lean90")) yield* ahead(v, () => pose(v));
    if (on("hitch90")) {
      window.RideLockLamp?.early(scene, v.trip);
      yield* upload(v);
      yield* spread(v, () => window.N90 === P ? window.core90.trip.duration - window.core90.t : -1);
      if (!P.dead) alsoSoon(scene);
    }
  })(), log = P.early = { frames: 0, ms: 0, worst: 0 };
  const tick = () => {
    if (P.dead) return;
    const c = window.core90, left = window.N90 === P ? c.trip.duration - c.t : 0, begin = performance.now(), end = begin + (left > 25 ? 1 : left > 10 ? 2 : 4);
    let r;
    do
      r = work.next();
    while (!r.done && r.value !== "wait" && performance.now() < end);
    const ms = performance.now() - begin;
    log.frames++;
    log.ms += ms;
    log.worst = Math.max(log.worst, ms);
    if (r.done) log.left = left;
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function block(x) {
  const v = live, s = on("lean90") && globalThis.lean90, until = performance.now() + 2500;
  const work = (function* () {
    if (s) while (s.block(x)) yield "wait";
    if (on("hitch90")) {
      yield* upload(v, x);
      yield* spread(v, () => 0, x);
    }
  })();
  return new Promise((done) => {
    const tick = () => {
      const begin = performance.now();
      let r;
      do
        r = work.next();
      while (!r.done && r.value !== "wait" && performance.now() < begin + 1);
      if (r.done || begin > until) done();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
