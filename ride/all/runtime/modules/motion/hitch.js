import { linked } from "../../../../runtime/modules/motion/linked.js";
const skip = /* @__PURE__ */ new Set(["street48"]);
const tile = /^(E-?\d+_N-?\d+|ridges)$/;
export function warm({ renderer, scene, camera, draw, Target }) {
  const hidden = [], loose = [], street = [];
  scene.traverse((o) => {
    if (o.visible || skip.has(o.name) || o === scene) return;
    let mesh = false;
    o.traverse((c) => {
      if (c.isMesh || c.isSprite) {
        mesh = true;
        if (c.frustumCulled) loose.push(c);
      }
    });
    if (mesh) hidden.push(o);
  });
  const near = (o) => {
    if (tile.test(o.name)) return;
    if (skip.has(o.name)) return void o.traverse((c) => {
      if (c.isMesh) street.push(c);
    });
    if (!o.visible) return;
    if ((o.isMesh || o.isSprite) && o.frustumCulled) loose.push(o);
    o.children.forEach(near);
  };
  scene.children.forEach(near);
  if (!hidden.length && !loose.length) return 0;
  const want = /* @__PURE__ */ new Map();
  for (const o of hidden) {
    want.set(o, false);
    Object.defineProperty(o, "visible", { configurable: true, enumerable: true, get: () => true, set(v) {
      want.set(o, v);
    } });
  }
  for (const c of loose) c.frustumCulled = false;
  const before = renderer.info.programs.length;
  try {
    draw();
  } finally {
    for (const o of hidden) Object.defineProperty(o, "visible", { configurable: true, enumerable: true, writable: true, value: want.get(o) });
    for (const c of loose) c.frustumCulled = true;
  }
  if (street.length) {
    const small = new Target(1, 1), was = renderer.getRenderTarget();
    renderer.setRenderTarget(small);
    try {
      for (const o of street) renderer.compile(o, camera, scene);
    } finally {
      renderer.setRenderTarget(was);
      small.dispose();
    }
  }
  draw();
  globalThis.hitch90 = { objects: hidden.length, programs: renderer.info.programs.length - before };
  return hidden.length;
}
export function* upload({ renderer, scene, camera, inside, eye, Target, trip, uploadOwner90 }, part) {
  const spread = !part && (trip?.id === "thsr-main-a" || trip?.id === "thsr-main-b");
  if (spread && uploadOwner90 && !uploadOwner90.dead) globalThis.RideEnv3?.prepareSurface?.(scene);
  const small = new Target(1, 1), box = new scene.constructor(), cam = new camera.constructor(), seen = /* @__PURE__ */ new Set(), { properties } = renderer, noop = () => {
  };
  cam.layers.mask = -1;
  box.matrixWorldAutoUpdate = false;
  const sent = { programs: renderer.info.programs.length, meshes: 0, textures: 0 };
  globalThis.hitch90 = sent;
  // 取消高鐵已就緒的預備段時，產生器可能不再恢復。讓原段回收流程先歸還小畫布和替代材質。
  if (spread && uploadOwner90) uploadOwner90.releaseUpload90 = () => {
    delete uploadOwner90.releaseUpload90;
    small.dispose();
    box.overrideMaterial?.dispose();
  };
  const as = (target, f) => {
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try {
      return f();
    } finally {
      renderer.setRenderTarget(was);
    }
  };
  scene.traverse((o) => {
    if (o.material?.isMeshBasicMaterial) box.overrideMaterial ??= new o.material.constructor();
  });
  for (const [room, lens, target, light] of part ? [[part, camera, small, scene]] : [[scene, camera, small, scene], [inside, eye, null, inside]]) {
    const list = [];
    room.traverse((o) => {
      if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && !o.lean90 && o.geometry && o.material) list.push(o);
    });
    for (const o of list) {
      let x = o;
      while (x && !skip.has(x.name)) x = x.parent;
      if (o.lean90 || !o.geometry.attributes.position && !o.geometry.attributes.uv) continue;
      for (const m of [o.material].flat()) {
        const key = m.uuid + !!o.isInstancedMesh + !!o.instanceColor + o.receiveShadow;
        if (seen.has(key)) continue;
        seen.add(key);
        const count = renderer.info.programs.length;
        as(target, () => renderer.compile(o, lens, light));
        const fresh = renderer.info.programs.length > count;
        yield;
        const p = properties.get(m);
        if (p.currentProgram) yield* linked(renderer, p.currentProgram, fresh);
        p.currentProgram?.getUniforms();
        p.currentProgram?.getAttributes();
        yield;
        if (x) continue;
        for (const u of [...Object.values(p.uniforms || {}).map((u2) => u2?.value), ...Object.values(m)].flat()) if (u?.isTexture && !u.isRenderTargetTexture && u.image && u.version > 0 && properties.get(u).__version !== u.version) {
          renderer.initTexture(u);
          sent.textures++;
          yield;
        }
      }
      if (x || !box.overrideMaterial || o.isSprite) continue;
      // 代替用的材質遇到不同的畫法也是另外一支著色器，一樣先編好再畫
      const kind = "代" + !!o.isInstancedMesh + !!o.instanceColor + !!o.isSkinnedMesh + !!o.geometry.morphAttributes.position;
      if (!seen.has(kind)) {
        seen.add(kind);
        const count = renderer.info.programs.length, twin = Object.create(o, { material: { value: box.overrideMaterial }, children: { value: [] }, visible: { value: true } });
        as(small, () => renderer.compile(twin, cam, box));
        const p = properties.get(box.overrideMaterial).currentProgram;
        if (p) yield* linked(renderer, p, renderer.info.programs.length > count);
      }
      const g = o.geometry, r = { ...g.drawRange }, { visible, frustumCulled } = o, own = Object.hasOwn(o, "onBeforeRender") && o.onBeforeRender;
      g.setDrawRange(0, 0);
      o.visible = true;
      o.frustumCulled = false;
      if (own) o.onBeforeRender = noop;
      box.children = [o];
      try {
        as(small, () => renderer.render(box, cam));
      } finally {
        g.drawRange = r;
        o.visible = visible;
        o.frustumCulled = frustumCulled;
        if (own) o.onBeforeRender = own;
        box.children = [];
      }
      sent.meshes++;
      // 高鐵預備站間的大型合併模型各自交給下一個動畫回呼。這時已還原繪製範圍和物件狀態。
      if (spread && o.parent === scene && (g.attributes.position?.array.byteLength >= 200000 || o.count >= 1000)) yield "wait";
      else yield;
    }
  }
  if (spread && uploadOwner90) delete uploadOwner90.releaseUpload90;
  small.dispose();
  box.overrideMaterial?.dispose();
  sent.programs = renderer.info.programs.length - sent.programs;
  sent.done = true;
}
