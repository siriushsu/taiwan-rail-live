function planes(camera, obj, margin) {
  const m = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).multiply(obj.matrixWorld).elements;
  const q = new Float64Array(24);
  for (let i = 0; i < 6; i++) {
    const j = i >> 1, s = i % 2 ? 1 : -1, k = 4 * i;
    for (let a = 0; a < 4; a++) q[k + a] = m[4 * a + 3] + s * m[4 * a + j];
    q[k + 3] += margin * Math.hypot(q[k], q[k + 1], q[k + 2]);
  }
  return q;
}
function partition(g) {
  const p = g.attributes.position.array, ix = g.index.array;
  const blocks = new Float64Array(Math.ceil(ix.length / 192) * 6);
  for (let i = 0, b = 0; i < ix.length; i += 192, b += 6) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    const end = Math.min(ix.length, i + 192);
    for (let j = i; j < end; j++) {
      const a = 3 * ix[j], x = p[a], y = p[a + 1], z = p[a + 2];
      x0 = Math.min(x, x0);
      x1 = Math.max(x, x1);
      y0 = Math.min(y, y0);
      y1 = Math.max(y, y1);
      z0 = Math.min(z, z0);
      z1 = Math.max(z, z1);
    }
    blocks.set([x0, y0, z0, x1, y1, z1], b);
  }
  return { p, ix, blocks, pos: g.attributes.position.version, index: g.index.version, bits: new Uint8Array(p.length / 3) };
}
function mask(p, i, q, bits) {
  let code = bits[i];
  if (code) return code - 1;
  const j = i * 3, x = p[j], y = p[j + 1], z = p[j + 2];
  for (let k = 0; k < 24; k += 4) if (x * q[k] + y * q[k + 1] + z * q[k + 2] + q[k + 3] < 0) code |= 1 << (k >> 2);
  bits[i] = code + 1;
  return code;
}
function clip(src, g, q, out, at, offset, eye) {
  const { p, ix, blocks: b, bits } = src;
  bits.fill(0);
  const start = g.drawRange.start, end = Math.min(ix.length, start + g.drawRange.count);
  loop: for (let i = start - start % 192; i < end; i += 192) {
    const a = i / 32;
    let inside = true;
    for (let k = 0; k < 24; k += 4) {
      const x = q[k], y = q[k + 1], z = q[k + 2], w = q[k + 3];
      if (x * b[x < 0 ? a : a + 3] + y * b[y < 0 ? a + 1 : a + 4] + z * b[z < 0 ? a + 2 : a + 5] + w < 0) continue loop;
      if (x * b[x < 0 ? a + 3 : a] + y * b[y < 0 ? a + 4 : a + 1] + z * b[z < 0 ? a + 5 : a + 2] + w < 0) inside = false;
    }
    const lo = Math.max(start, i), hi = Math.min(end, i + 192);
    if (inside && !eye) {
      for (let j = lo; j < hi; j++) out[at++] = ix[j] + offset;
    } else for (let j = lo; j < hi; j += 3) {
      const x = ix[j], y = ix[j + 1], z = ix[j + 2];
      if (eye) {
        const f = src.faces, k = j / 3 * 4;
        if (f[k] * eye[12] + f[k + 1] * eye[13] + f[k + 2] * eye[14] + f[k + 3] < 0) continue;
      }
      if (!inside && mask(p, x, q, bits) & mask(p, y, q, bits) & mask(p, z, q, bits)) continue;
      out[at++] = x + offset;
      out[at++] = y + offset;
      out[at++] = z + offset;
    }
  }
  return at;
}
function batch(T, list) {
  const many = list.length > 1, first = list[0].o, g = new T.BufferGeometry();
  const attrs = Object.keys(first.geometry.attributes);
  let size = 0, n = 0;
  const slots = list.map(({ o }) => {
    const geo = o.geometry, off = n;
    n += geo.attributes.position.count;
    size += geo.index.count;
    return { geo, off };
  });
  for (const k of attrs) {
    const a = first.geometry.attributes[k];
    g.setAttribute(k, many ? new T.Float32BufferAttribute(new Float32Array(n * a.itemSize), a.itemSize) : a);
  }
  const tmp = new T.BufferGeometry().setIndex([65536]).index;
  g.setIndex(new tmp.constructor(new Uint32Array(size), 1));
  return { g, slots, many, attrs, dispose() {
    if (!many) for (const k of attrs) g.deleteAttribute(k);
    g.dispose();
  } };
}
function bake(b, u, o, inv) {
  const rel = inv.clone().multiply(o.matrixWorld), m = rel.elements, a = o.geometry.attributes;
  const light = /^S1[78] (lamp|signal)$/.test(o.name) && o.material.isMeshBasicMaterial;
  const color = o.material.color;
  const versions = b.attrs.map((k) => a[k].version).join("/") + (light ? [color.r, color.g, color.b].join(",") : "");
  if (u.matrix?.equals(rel) && u.versions === versions) return;
  u.matrix = rel;
  u.versions = versions;
  for (const k of b.attrs) {
    const t = b.g.attributes[k], f = a[k], n = f.itemSize, p = f.array, q = t.array;
    let j = u.off * n;
    if (k === "position" || k === "normal") {
      const pos = k === "position", dx = pos ? m[12] : 0, dy = pos ? m[13] : 0, dz = pos ? m[14] : 0;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2];
        q[j++] = m[0] * x + m[4] * y + m[8] * z + dx;
        q[j++] = m[1] * x + m[5] * y + m[9] * z + dy;
        q[j++] = m[2] * x + m[6] * y + m[10] * z + dz;
      }
    } else if (light && k === "color") {
      for (let i = 0; i < p.length; i += 3) {
        q[j++] = p[i] * color.r;
        q[j++] = p[i + 1] * color.g;
        q[j++] = p[i + 2] * color.b;
      }
    } else q.set(p, j);
    t.needsUpdate = true;
  }
}
function rigid(o) {
  const m = o.matrixWorld.elements;
  for (const i of [0, 4, 8]) for (let j = i; j <= 8; j += 4)
    if (Math.abs(m[i] * m[j] + m[i + 1] * m[j + 1] + m[i + 2] * m[j + 2] - (i === j ? 1 : 0)) > 1e-5) return false;
  return o.matrixWorld.determinant() > 0;
}
function pass(T, world) {
  const batches = /* @__PURE__ */ new Map(), boxes = /* @__PURE__ */ new Map(), sources = /* @__PURE__ */ new WeakMap();
  let elapsed = 0, frames = 0;
  function prepare(scene, camera, undo) {
    const start = performance.now(), groups = /* @__PURE__ */ new Map(), instances = /* @__PURE__ */ new Map();
    const lamps = /* @__PURE__ */ new Map();
    scene.traverseVisible((o) => {
      if (world && o.isInstancedMesh && /^(equipment|viaduct)$/.test(o.name) && o.count && o.layers.test(camera.layers) && !o.children.length && !o.castShadow && !o.material.transparent && !Object.hasOwn(o, "onBeforeRender")) {
        const key2 = [o.geometry.uuid, o.material.uuid, o.renderOrder, o.layers.mask, o.receiveShadow, !!o.instanceColor, ...o.matrixWorld.elements].join("/");
        if (!instances.has(key2)) instances.set(key2, []);
        instances.get(key2).push({ o, q: planes(camera, o, 0.02) });
      }
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || !o.layers.test(camera.layers) || o.castShadow) return;
      const g = o.geometry, m = o.material, p = g.attributes.position;
      if (!g.index || g.groups.length || !p || p.itemSize !== 3 || p.isInterleavedBuffer || p.normalized || o.morphTargetInfluences || Array.isArray(m) || !m.visible || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial)) return;
      const tile = world && /^E-?\d+_N-?\d+$/.test(o.parent.name), own = world && /^S1[578] /.test(o.name);
      const streets = tile && (!o.name || o.name === "street");
      const track = world && /^(viaduct|slab|deck90)$/.test(o.name);
      if (world && !own && !streets && !track && !(tile && o.name === "ground") && !/^(equipment|rail)$/.test(o.name)) return;
      if (!own && (Object.hasOwn(o, "onBeforeRender") || Object.hasOwn(o, "onAfterRender"))) return;
      const q = planes(camera, o, world ? o.name === "ground" ? 2 : 0.12 : 5e-3);
      if (o.frustumCulled) {
        if (!g.boundingSphere) g.computeBoundingSphere();
        const { center: c, radius: r } = g.boundingSphere;
        for (let k = 0; k < 24; k += 4) if (c.x * q[k] + c.y * q[k + 1] + c.z * q[k + 2] + q[k + 3] < -r * Math.hypot(q[k], q[k + 1], q[k + 2])) return;
      }
      const lamp = own && /^S1[78] (lamp|signal)$/.test(o.name) && m.isMeshBasicMaterial && !m.map && g.attributes.color?.itemSize === 3;
      if (lamp && o.name.endsWith(" lamp") && m.color.r === 1 && m.color.g === 1 && m.color.b === 1) lamps.set(o.parent, m.uuid);
      const merge = (!world || streets || track || lamp || own && /^S1[78] (leaf-)?body$/.test(o.name)) && !m.transparent && rigid(o) && Object.entries(g.attributes).every(([k, a]) => /^(position|normal|color|uv)$/.test(k) && !a.isInterleavedBuffer && !a.normalized);
      const key = merge ? [lamp && lamps.get(o.parent) || m.uuid, o.renderOrder, o.receiveShadow, o.layers.mask, Object.entries(g.attributes).map(([k, a]) => k + a.itemSize).sort().join("/")].join(":") : o.uuid;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ o, q });
    });
    if (world) filterBoxes(T, instances, scene, boxes, undo);
    for (const [key, b] of batches) if (!groups.has(key)) {
      b.dispose();
      batches.delete(key);
    }
    for (const [key, list] of groups) {
      let b = batches.get(key);
      if (!b || list.length !== b.slots.length || list.some(({ o }, i) => o.geometry !== b.slots[i].geo)) {
        b?.dispose();
        b = batch(T, list);
        batches.set(key, b);
      }
      const first = list[0].o, inv = b.many && first.matrixWorld.clone().invert();
      let at = 0;
      for (let i = 0; i < list.length; i++) {
        const { o, q } = list[i], g = o.geometry, u = b.slots[i];
        let src = sources.get(g);
        if (!src || src.pos !== g.attributes.position.version || src.index !== g.index.version || src.ix !== g.index.array || src.p !== g.attributes.position.array) {
          src = partition(g);
          sources.set(g, src);
        }
        if (b.many) bake(b, u, o, inv);
        let eye;
        if (world && /^S1[78] (body|leaf-body|lamp|signal)$/.test(o.name)) {
          src.faces ??= shells(src.p, src.ix);
          eye = o.matrixWorld.clone().invert().multiply(camera.matrixWorld).elements;
        }
        at = clip(src, g, q, b.g.index.array, at, u.off, eye);
        undo.push([o, g, o.frustumCulled]);
        if (i) o.visible = false;
      }
      if (!at) {
        first.visible = false;
        continue;
      }
      b.g.setDrawRange(0, at);
      b.g.index.needsUpdate = true;
      first.geometry = b.g;
      first.frustumCulled = false;
    }
    elapsed += performance.now() - start;
    frames++;
  }
  return { prepare, stats() {
    return [frames, elapsed, batches.size];
  }, dispose() {
    for (const b of batches.values()) b.dispose();
    batches.clear();
    for (const p of boxes.values()) p.dispose();
    boxes.clear();
  } };
}
const live = /* @__PURE__ */ new WeakMap();
function attach(T, r) {
  const original = r.render, active = /* @__PURE__ */ new Map();
  function render(scene, camera) {
    const lean = globalThis.lean90;
    if (!scene?.isScene || !camera?.isPerspectiveCamera || lean?.renderer !== r || scene !== lean.scene && r.getRenderTarget() || scene === lean.scene && camera !== lean.camera) return original.apply(this, arguments);
    let run;
    for (const [root, pair] of active) if (root.visible && root.parent === lean.scene) {
      run = scene === lean.scene ? pair.world : pair.cabin;
      break;
    }
    if (!run) return original.apply(this, arguments);
    const undo = [], before = scene.onBeforeRender, has = Object.hasOwn(scene, "onBeforeRender");
    scene.onBeforeRender = function(...args) {
      before.apply(this, args);
      if (args[2] === camera) run.prepare(scene, camera, undo);
    };
    try {
      return original.apply(this, arguments);
    } finally {
      if (has) scene.onBeforeRender = before;
      else delete scene.onBeforeRender;
      for (const [o, g, f] of undo) {
        if (!g) {
          o.removeFromParent();
          continue;
        }
        o.visible = true;
        o.geometry = g;
        o.frustumCulled = f;
      }
    }
  }
  r.render = render;
  const session = { add(root) {
    const pair = { world: pass(T, true), cabin: pass(T, false) };
    active.set(root, pair);
    return { stats: () => [pair.world.stats(), pair.cabin.stats()], release() {
      active.delete(root);
      pair.world.dispose();
      pair.cabin.dispose();
      if (!active.size && r.render === render) {
        r.render = original;
        live.delete(r);
      }
    } };
  } };
  live.set(r, session);
  return session;
}
export function stationBudget(T, trip, model) {
  if (!trip.style.low || model.budgetStats) return model;
  const { update, dispose } = model;
  let binding;
  model.update = function(...args) {
    const r = globalThis.lean90?.renderer;
    if (!binding && r) binding = (live.get(r) || attach(T, r)).add(model.root);
    return update.apply(this, args);
  };
  model.budgetStats = () => binding?.stats();
  model.dispose = function(...args) {
    binding?.release();
    binding = null;
    return dispose.apply(this, args);
  };
  return model;
}
function shells(p, ix) {
  const faces = new Float64Array(4 * ix.length / 3);
  const seq = [0, 1, 2, 3, 4, 5, 6, 7, 0, 3, 5, 4, 1, 7, 6, 2, 3, 2, 6, 5, 0, 4, 7, 1];
  outer: for (let a = 0; a + 24 <= p.length / 3; a += 4) {
    for (let k = 0; k < 24; k++) {
      const j = (a + k) * 3, r = (a + seq[k]) * 3;
      if (p[j] !== p[r] || p[j + 1] !== p[r + 1] || p[j + 2] !== p[r + 2]) continue outer;
    }
    let x = 0, y = 0, z = 0;
    for (let i = a * 3; i < (a + 8) * 3; i += 3) {
      x += p[i] / 8;
      y += p[i + 1] / 8;
      z += p[i + 2] / 8;
    }
    for (let j = a * 1.5; j < a * 1.5 + 36; j += 3) {
      const i = ix[j] * 3, b = ix[j + 1] * 3, c = ix[j + 2] * 3;
      const X = p[b] - p[i], Y = p[b + 1] - p[i + 1], Z = p[b + 2] - p[i + 2], u = p[c] - p[i], v = p[c + 1] - p[i + 1], w = p[c + 2] - p[i + 2];
      const l = Y * w - Z * v, m = Z * u - X * w, n = X * v - Y * u, d = -(l * p[i] + m * p[i + 1] + n * p[i + 2]);
      const center = l * x + m * y + n * z + d;
      if (Math.abs(center) < 1e-11) continue;
      const sign = center > 0 ? -1 : 1, k = j / 3 * 4;
      faces[k] = sign * l;
      faces[k + 1] = sign * m;
      faces[k + 2] = sign * n;
      faces[k + 3] = sign * d + 1e-4 * Math.hypot(l, m, n);
    }
    a += 20;
  }
  return faces;
}
function filterBoxes(T, list, scene, cache, undo) {
  const used = /* @__PURE__ */ new Set();
  for (const [key, items] of list) {
    const o = items[0].o, g = o.geometry, cap = items.reduce((n, a) => n + a.o.count, 0);
    let proxy = cache.get(key);
    if (!proxy || proxy.instanceMatrix.count < cap) {
      proxy?.dispose();
      const len = Math.max(512, 2 ** Math.ceil(Math.log2(cap)));
      proxy = new o.constructor(g, o.material, len);
      if (o.instanceColor) proxy.instanceColor = new o.instanceColor.constructor(new Float32Array(len * 3), 3);
      proxy.receiveShadow = o.receiveShadow;
      proxy.layers.mask = o.layers.mask;
      proxy.renderOrder = o.renderOrder;
      proxy.name = "stationBudget " + o.name;
      proxy.matrixAutoUpdate = false;
      proxy.frustumCulled = false;
      cache.set(key, proxy);
    }
    used.add(key);
    if (!g.boundingBox) g.computeBoundingBox();
    const { min, max } = g.boundingBox, x = (min.x + max.x) / 2, y = (min.y + max.y) / 2, z = (min.z + max.z) / 2;
    const dx = (max.x - min.x) / 2, dy = (max.y - min.y) / 2, dz = (max.z - min.z) / 2;
    let dst = 0;
    const out = proxy.instanceMatrix.array, rgb = proxy.instanceColor?.array;
    for (const { o: o2, q } of items) {
      const t = o2.instanceMatrix.array, col = o2.instanceColor?.array;
      loop: for (let i = 0; i < o2.count; i++) {
        const j = i * 16;
        for (let k = 0; k < 24; k += 4) {
          const a = q[k], b = q[k + 1], c = q[k + 2];
          const X = a * t[j] + b * t[j + 1] + c * t[j + 2], Y = a * t[j + 4] + b * t[j + 5] + c * t[j + 6], Z = a * t[j + 8] + b * t[j + 9] + c * t[j + 10];
          if (a * t[j + 12] + b * t[j + 13] + c * t[j + 14] + q[k + 3] + x * X + y * Y + z * Z + dx * Math.abs(X) + dy * Math.abs(Y) + dz * Math.abs(Z) < 0) continue loop;
        }
        for (let h = 0; h < 16; h++) out[dst * 16 + h] = t[j + h];
        if (rgb) for (let h = 0; h < 3; h++) rgb[dst * 3 + h] = col[i * 3 + h];
        dst++;
      }
      undo.push([o2, o2.geometry, o2.frustumCulled]);
      o2.visible = false;
    }
    if (dst) {
      proxy.count = dst;
      proxy.instanceMatrix.needsUpdate = true;
      if (rgb) proxy.instanceColor.needsUpdate = true;
      proxy.matrixWorld.copy(o.matrixWorld);
      scene.add(proxy);
      undo.push([proxy]);
    }
  }
  for (const [k, p] of cache) if (!used.has(k)) {
    p.dispose();
    cache.delete(k);
  }
}
