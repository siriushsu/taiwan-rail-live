import * as T from "../../three.js";
import { cars136, resolve, dimensions } from "./sizes.mjs";
import { paint } from "./paint.mjs";
import { build136 } from "./parts.mjs";
import { shellMaterial } from "./material.mjs";
import { wash136 } from "./wash.mjs";
export { dimensions };
// 車身由 Blender 模型另外畫的時候，這裡只負責姿態與遠近排序，不產幾何也不畫貼圖
function hollow(parts) {
  const geo = new T.BufferGeometry();
  for (const [k, n] of [["position", 3], ["normal", 3], ["color136", 3], ["uv", 2], ["tag136", 4]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(3 * n), n));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(3), 1));
  return { geo, rows: parts.flatMap(() => [[], []]) };
}
const dot = () => {
  const t = new T.DataTexture(new Uint8Array([128, 255]), 1, 1, T.RGFormat);
  t.needsUpdate = true;
  return t;
};
const blank = () => ({ light: dot(), chroma: dot() });
export function make(spec) {
  const line = spec.line || globalThis.meet90?.G?.group || new URLSearchParams(location.search).get("line");
  const count = spec.cars?.length ?? spec.count;
  const id = resolve(spec.model, line, count);
  if (!id || !Number.isInteger(count) || count < 1 || count > 16) return null;
  const low = (spec.quality ?? new URLSearchParams(location.search).get("quality")) === "low";
  const destination = String(spec.destination ?? "").trim(), parts = cars136(id, count, !!spec.reverse);
  for (const [i, part] of parts.entries()) {
    const p = spec.cars?.[i];
    if (p?.lengthM && p.lengthM !== part.lengthM) {
      if (!Number.isFinite(p.lengthM) || p.lengthM < 2 || !part.ext && Math.abs(p.lengthM - part.lengthM) > 1.61) return null;
      part.bodyLengthM += p.lengthM - part.lengthM;
      part.lengthM = p.lengthM;
    }
    part.flip = p?.flip ?? part.flip;
    if (part.ext) {
      part.number = "";
      part.cabEnd = part.cab ? part.last && !part.flip ? -1 : 1 : 0;
    }
    if (spec.tint) Object.assign(part, typeof spec.tint === "function" ? spec.tint(part) : spec.tint);
    part.bare = !!spec.bare; // 轉向架由呼叫端自己畫
    if (spec.carNumbers) part.number = spec.carNumbers[i] || "";
  }
  const { geo, rows } = spec.form ? hollow(parts) : build136(parts, low);
  const pose = Array.from({ length: 16 }, () => new T.Matrix4());
  const meta = { model: id, representative: !!parts[0].ext && spec.model === "metro", trainNo: spec.trainNo, destination, count, low, draws: 0, tris: 0, near: [], visible: [] };
  const atlas = spec.form ? blank() : paint(parts, destination, low), material = shellMaterial(parts[0], atlas, pose);
  const mesh = new T.Mesh(geo, material), lod = new T.LOD(), wall = wash136(low);
  const eyeMatrix = new T.Matrix4(), viewPose = material.uniforms.viewPose137.value;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    eyeMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    for (const i of meta.visible) viewPose[i].multiplyMatrices(eyeMatrix, pose[i]);
    material.uniformsNeedUpdate = true;
  };
  mesh.frustumCulled = false;
  mesh.name = parts[0].title + " 車身";
  lod.add(mesh, wall.patch);
  lod.name = "train136";
  lod.userData.train136 = meta;
  const cars = parts.map((p) => {
    const object = new T.Group();
    object.name = p.title + " " + (p.i + 1);
    object.matrixAutoUpdate = false;
    return { object };
  });
  const tmp = new T.Vector3(), cam = new T.Vector3(), dist = Array(count).fill(Infinity), indices = Array.from({ length: count }, (_, i) => i);
  let key = "", dead = false;
  function select(camera) {
    const live = indices.filter((i) => cars[i].object.visible);
    for (const i of live) {
      const o = cars[i].object;
      dist[i] = tmp.setFromMatrixPosition(o.matrix).distanceToSquared(camera);
    }
    live.sort((a, b) => dist[a] - dist[b]);
    const near = live.slice(0, 3), next = live.map((i) => i + (near.includes(i) ? 20 : 0)).sort((a, b) => a - b).join(",");
    const fade = material.uniforms.fade136.value, limit = live.length > 3 ? Math.sqrt(dist[live[3]]) : Infinity;
    for (const i of near) fade[i] = T.MathUtils.smoothstep(limit - Math.sqrt(dist[i]), 0, 7);
    mesh.visible = !!live.length;
    if (key !== next) {
      let offset = 0;
      for (const i of indices) if (cars[i].object.visible) {
        for (const j of near.includes(i) ? [i * 2, i * 2 + 1] : [i * 2]) {
          geo.index.array.set(rows[j], offset);
          offset += rows[j].length;
        }
      }
      geo.index.needsUpdate = true;
      geo.setDrawRange(0, offset);
      key = next;
    }
    meta.near = near;
    meta.visible = live;
    return near;
  }
  lod.update = (camera) => {
    let scene = lod;
    while (scene.parent) scene = scene.parent;
    const near = select(cam.setFromMatrixPosition(camera.matrixWorld));
    wall.update(scene, cam, near.map((i) => cars[i].object), material.uniforms.weather.value.z);
    meta.wall = wall.patch.visible ? wall.patch.geometry.drawRange.count / 3 : 0;
    meta.tris = (mesh.visible ? geo.drawRange.count / 3 : 0) + meta.wall;
    meta.draws = +mesh.visible + (meta.wall > 0 ? 1 : 0);
  };
  function update({ night = 0, rain = 0, tunnel = 0, shade = 1 } = {}) {
    if (dead) return;
    const parent = cars[0].object.parent;
    if (parent && lod.parent !== parent) parent.add(lod);
    for (let i = 0; i < count; i++) pose[i].copy(cars[i].object.matrix);
    const cover = globalThis.ride?.trip?.light47;
    if (Number.isFinite(cover)) {
      tunnel = T.MathUtils.clamp(cover, 0, 1);
      shade = 1 - 0.62 * tunnel;
    }
    meta.tunnel = tunnel;
    meta.shade = shade;
    material.uniforms.weather.value.set(+night, +rain, +tunnel, +shade);
  }
  function dispose() {
    if (dead) return;
    dead = true;
    lod.removeFromParent();
    for (const v of cars) v.object.removeFromParent();
    geo.dispose();
    material.dispose();
    wall.dispose();
  }
  return { cars, parts, update, dispose, meta };
}
export function install() {
  if (new URLSearchParams(location.search).get("train136") === "1") globalThis.train136 = { make, dimensions };
}
