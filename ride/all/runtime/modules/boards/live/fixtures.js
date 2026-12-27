import * as T from "../../../three.js";
import { layout } from "./layout.js";
import { paint, size, screenKey } from "./paint.js";
const box = new T.BoxGeometry();
const FACE = { "tra-shell": ["tra-window", "#e5e3d8"], "tra-bai": ["tra-window", "#e5e3d8"], "xbt-shell": ["xbt", "#11141a"], "xia-shell": ["xia+xbt", "#11141a"], klrt: ["klrt", "#11141a"], br: ["tmrt", "#11141a"] };
const mins = (v) => Number.isFinite(v?.seconds) && v.seconds >= 60 ? Math.floor(v.seconds / 60) : 0;
const faceKey = (kind, row) => {
  const look = FACE[kind]?.[0], rows = row.rows || [];
  if (!look) return screenKey(kind, row);
  if (look === "klrt") return JSON.stringify(rows.slice(0, 2).map((v) => [v.dest, mins(v)]));
  if (look === "xbt" || look === "xia+xbt") return JSON.stringify([row.clock, rows[0]?.dest, mins(rows[0])]);
  return screenKey(look, row);
};
const point = new T.Vector3();
function batch(face = false) {
  const p = [], extra = [], index = [];
  function quad(a, b, c, d, uv) {
    const i = p.length / 3;
    p.push(...a, ...b, ...c, ...d);
    extra.push(...uv);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function part(mat, colour) {
    const c = new T.Color(colour), k = p.length / 3;
    const position = box.attributes.position;
    for (let j = 0; j < position.count; j++) {
      point.fromBufferAttribute(position, j).applyMatrix4(mat);
      p.push(point.x, point.y, point.z);
      const v = [0.82, 1, 1.11, 0.59, 0.93, 0.91][j >> 2];
      extra.push(v * c.r, v * c.g, v * c.b);
    }
    for (const i of box.index.array) index.push(k + i);
  }
  function toMesh(mat) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute(face ? "uv" : "color", new T.Float32BufferAttribute(extra, face ? 2 : 3));
    geo.setIndex(index);
    const mesh = new T.Mesh(geo, mat);
    mesh.name = face ? "pids133-screen" : "pids133-body";
    return mesh;
  }
  return { quad, part, toMesh };
}
export function fixtures(scene, trip, data, kind, plan, opt = {}) {
  const [W, H] = size(kind), cases = opt.cases || layout(trip, data, kind, W / H);
  if (!cases.length) throw Error("找不到可用看板位置 " + trip.id + " " + data.s);
  const count = cases.some((c) => c.heads.length > 1) ? 2 : 1;
  const canvas = document.createElement("canvas"), temp = document.createElement("canvas"), temp2 = FACE[kind] ? document.createElement("canvas") : null;
  const pad = 24, step = H + 2 * pad, CW = W + 2 * pad, CH = step * count;
  const k133 = Math.min(1, opt.scale || 1);
  canvas.width = Math.max(1, Math.floor(CW * k133));
  canvas.height = Math.max(1, Math.floor(CH * k133));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(canvas.width / CW, 0, 0, canvas.height / CH, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#11141a";
  ctx.fillRect(0, 0, CW, CH);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  const origin = trip.at(data.s);
  const group = new T.Group();
  group.name = "pids133";
  group.position.copy(origin);
  scene.add(group);
  const face = batch(true), body = batch(), f = data.side;
  const silver = ["o", "daan", "br", "tmrt", "circular", "krtc-r", "krtc-o", "sanying", "danhai", "ankeng", "klrt"].includes(kind);
  const trim = silver ? 9082525 : 2698548;
  for (const c of cases) {
    let block = function(x, y2, z, w2, h2, l, col) {
      body.part(matrix.clone().multiply(new T.Matrix4().makeScale(w2, h2, l).setPosition(x, y2, z)), col);
    };
    const { w, h, y, s, H: roof } = c, p = trip.at(s), a = trip.angle(s);
    const matrix = new T.Matrix4().makeRotationY(a).setPosition(p.x - origin.x, p.y - origin.y + data.h, p.z - origin.z);
    const pointAt = (x, y2, z) => new T.Vector3(x, y2, z).applyMatrix4(matrix).toArray();
    for (const { x, other } of c.heads) {
      const cx = f * x, top = y + h * 0.5 + 0.05;
      for (const j of [-1, 1]) {
        block(cx + j * (w / 2 + 0.032), y, 0, 0.064, h + 0.102, 0.162, trim);
        block(cx, y + j * (h / 2 + 0.026), 0, w, 0.052, 0.162, trim);
        block(cx, y + j * (h / 2 + 7e-3), 0, w, 0.014, 0.168, 1185308);
        block(cx, y + h / 2 + 0.041, j * 0.082, w, 9e-3, 4e-3, silver ? 12568779 : 4540752);
        const x0 = cx - j * w / 2, x1 = cx + j * w / 2, z = j * 0.085;
        const s0 = pad / CW, s1 = 1 - s0, v1 = 1 - (Number(other) * step + pad) / CH, v0 = v1 - H / CH;
        face.quad(pointAt(x0, y - h / 2, z), pointAt(x1, y - h / 2, z), pointAt(x1, y + h / 2, z), pointAt(x0, y + h / 2, z), [s0, v0, s1, v0, s1, v1, s0, v1]);
      }
      if (c.supports) {
        const post = cx + (other ? -f : f) * (w / 2 + 0.19);
        block(post, (top + 0.19) / 2, 0, 0.116, top + 0.19, 0.116, 7371904);
        block(post, 0.1, 0, 0.18, 0.2, 0.19, 4738902);
        block((cx + post) / 2, top + 0.088, 0, Math.abs(cx - post) + 0.14, 0.116, 0.105, 9213595);
        block(cx, top + 0.035, 0, 0.18, 0.07, 0.105, 5133661);
      } else {
        const single = kind === "tymetro";
        if (kind === "br") block(cx, top + 0.237, 0, w + 0.18, 0.093, 0.153, 14738399);
        for (const j of single ? [0] : [-1, 1]) {
          const width = Math.min(Math.max(data.w, 2.45), 15.8), col = data.d + Math.min(width - 0.43, Math.max(1.43, width * 0.48));
          const anchors = c.family === "hsr" ? [data.d + 0.8, data.d + c.span - 0.6] : c.family === "tra" ? [data.d + 0.51] : data.spec ? [data.d + 0.658, col + 0.51] : [data.d + 0.45, data.d + Math.min(6.7, Math.max(2.6, data.w)) - 0.42];
          const gap = single ? 0.221 : c.family === "hsr" ? 0.27 : 0.176;
          const choices = single ? [0, 0.06, -0.06, 0.12, -0.12, 0.18, -0.18] : [0.317, 0.29, 0.26, 0.235, 0.2, 0.17, 0.35, 0.375, 0.393, 0.14, 0.115, 0.088, 0.06];
          const off = choices.find((r) => anchors.every((anchor) => Math.abs(anchor - (cx + (j || 1) * w * r) * f) > gap)) ?? choices[0];
          const dx = cx + (j || 1) * w * off;
          const far = data.d + width, opposite = Math.max(2.3, Math.min(5.6, (data.spec?.roof?.halfWidth || 6) - width * 0.22));
          const run = (far + opposite) / 2, centre = (far - opposite) / 2;
          const ceiling = c.family ? roof - (c.sloped ? Math.tan(0.075) * (dx * f - data.d - c.span / 2) : 0) : roof + (data.spec && trip.kind(data.s) !== 2 ? 0.124 * (run - Math.abs(dx * f - centre)) : 0);
          const hang = ceiling - top;
          const rod = single ? 0.162 : ["o", "daan"].includes(kind) ? 0.064 : 0.042;
          block(dx, top + hang / 2, 0, rod, hang, 0.063, 8686994);
          block(dx, top + 0.037, 0, rod + 0.072, 0.074, 0.105, 4476246);
          block(dx, ceiling - 0.061, 0, rod + 0.14, 0.12, 0.176, 6319220);
        }
      }
    }
  }
  const screen = face.toMesh(new T.MeshBasicMaterial({ map: texture, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1.3, polygonOffsetUnits: -12 }));
  if (kind === "tymetro") screen.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
   #include <map_fragment>
   float span = max(fwidth(vMapUv.x), 0.000001);
   float inset = ${(pad / CW).toFixed(9)};
   float edge = (min(vMapUv.x,1.0-vMapUv.x)-inset)/span;
   diffuseColor.rgb=mix(vec3(.006),diffuseColor.rgb,smoothstep(0.0,1.4,edge));
  `);
  };
  group.add(body.toMesh(new T.MeshBasicMaterial({ vertexColors: true })), screen);
  const keys = [], frames = [];
  let paints = 0, updates = 0, shown133 = false, released133 = 0;
  function drawFace(i, row) {
    const look = FACE[kind], x = pad, y = i * step + pad;
    if (!look) {
      paint(temp, kind, row);
      if (canvas.width !== CW || canvas.height !== CH) {
        // 畫布縮小過，看板的邊會落在像素中間。先墊一層往外取整的，邊緣才不會透出底色。
        const sx = canvas.width / CW, sy = canvas.height / CH, x0 = Math.floor(x * sx), y0 = Math.floor(y * sy);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(temp, x0, y0, Math.ceil((x + W) * sx) - x0, Math.ceil((y + H) * sy) - y0);
        ctx.restore();
      }
      ctx.drawImage(temp, x, y);
      return;
    }
    const [id, bg] = look, flag = { ...row, minutes133: true, face133: true };
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, W, H);
    if (id === "xia+xbt") {
      paint(temp, "xia", row);
      ctx.drawImage(temp, x, y, W, H);
      paint(temp2, "xbt", { ...flag, clock: "" });
      const sy = 170, sh = temp2.height - sy, k2 = 0.72;
      ctx.drawImage(temp2, 0, sy, temp2.width, sh, x, y + (H - sh * k2) / 2, temp2.width * k2, sh * k2);
      return;
    }
    paint(temp, id, flag);
    const k = Math.min(W / temp.width, H / temp.height), dw = temp.width * k, dh = temp.height * k;
    ctx.drawImage(temp, x + (W - dw) / 2, y + (H - dh) / 2, dw, dh);
  }
  // 跑馬燈每秒移三十幾次。只有它在動的時候，只把那一條畫在小畫布上傳過去，大畫布等下次整塊重畫時再補。
  // 回傳 false＝不能只傳一條。
  const bands = [], still = [], behind = [];
  let strip = null;
  function slide(rows) {
    const sx = canvas.width / CW, sy = canvas.height / CH, one = sx === 1 && sy === 1, parts = [];
    if (Math.min(sx, sy) < 0.5) return false;
    const near = ([a, b, c, d], m) => [Math.max(0, Math.floor(a) - m), Math.max(0, Math.floor(b) - m), Math.min(W, Math.ceil(c) + m), Math.min(H, Math.ceil(d) + m)];
    let w = 0, h = 0;
    for (const i of rows) {
      const b = near(bands[i], 4), y = i * step + pad, box = [Math.floor((pad + b[0]) * sx), Math.floor((y + b[1]) * sy), Math.ceil((pad + b[2]) * sx), Math.ceil((y + b[3]) * sy)];
      parts.push(box);
      w = Math.max(w, box[2] - box[0]);
      h += box[3] - box[1];
    }
    strip ??= document.createElement("canvas").getContext("2d");
    if (strip.canvas.width !== w || strip.canvas.height !== h) {
      strip.canvas.width = w;
      strip.canvas.height = h;
      strip.imageSmoothingEnabled = true;
      strip.imageSmoothingQuality = "high";
    }
    let top = 0;
    rows.forEach((i, n) => {
      const [x0, y0, x1, y1] = parts[n], y = i * step + pad;
      if (one) paint(strip.canvas, kind, frames[i], [x0 - pad, y0 - y, x1 - pad, y1 - y], [0, top]);
      else {
        paint(temp, kind, frames[i], near(bands[i], 16));
        strip.save();
        strip.beginPath();
        strip.rect(0, top, x1 - x0, y1 - y0);
        strip.clip();
        strip.setTransform(sx, 0, 0, sy, -x0, top - y0);
        strip.drawImage(temp, pad, y);
        strip.restore();
      }
      top += y1 - y0;
    });
    return !!globalThis.gauges90?.patch(globalThis.lean90?.renderer, texture, canvas, parts, strip.canvas);
  }
  // 上一格沒有任何一遍畫到這座看板（在車後面、在鏡頭外），就先不重畫；真的又要畫它時，當場補成最新的。
  let seen = true, late = null;
  screen.onBeforeRender = () => {
    seen = true;
    if (!late) return;
    const st = late;
    late = null;
    refresh(st, true);
  };
  function update(st) {
    group.visible = Math.abs(st.s - data.s) < data.cap + (trip.style.low ? 130 : 210);
    if (!group.visible) {
      if (shown133) {
        texture.dispose();
        shown133 = false;
        keys.length = still.length = 0;
        released133++;
      }
      return;
    }
    shown133 = true;
    if (!seen && paints) {
      late = st;
      return;
    }
    seen = false;
    late = null;
    refresh(st, false);
  }
  function refresh(st, whole) {
    const moved = [];
    let dirty = false;
    for (let i = 0; i < count; i++) {
      const row = frames[i] = plan[i](st), key = faceKey(kind, row);
      if (i in keys && keys[i] === key) continue;
      keys[i] = key;
      paints++;
      const rest = !FACE[kind] && Number.isFinite(row.shift) ? faceKey(kind, { ...row, shift: 0 }) : null;
      if (rest !== null && still[i] === rest && bands[i]) moved.push(i);
      else dirty = true;
      still[i] = rest;
      behind[i] = true;
    }
    if (!dirty && (!moved.length || !whole && slide(moved))) return;
    for (let i = 0; i < count; i++) {
      if (!behind[i]) continue;
      drawFace(i, frames[i]);
      bands[i] = frames[i].band;
      behind[i] = false;
    }
    if (whole || !globalThis.gauges90?.patch(globalThis.lean90?.renderer, texture, canvas, [[0, 0, canvas.width, canvas.height]])) {
      texture.needsUpdate = true;
      updates++;
    }
  }
  return {
    cases,
    kind,
    group,
    frames,
    canvas,
    screen,
    update,
    get paints() {
      return paints;
    },
    get updates() {
      return updates;
    },
    tex133: { scale: k133, width: canvas.width, height: canvas.height, bytes: canvas.width * canvas.height * 16 / 3, natural: CW * CH * 16 / 3 },
    get released133() {
      return released133;
    }
  };
}
export function backs133(scene) {
  const found = [];
  scene.traverse((o) => {
    if (o.userData.back133 || o.geometry?.type !== "PlaneGeometry" || !o.material?.map) return;
    const depth = o.isInstancedMesh ? o.name === "platform" ? 0.19 : o.name === "rail-names" ? 0.138 : 0 : o.name === "platform" && o.geometry.parameters.width === 3.75 && o.geometry.parameters.height === 0.7 ? 0.1235 : 0;
    if (depth) found.push([o, depth]);
  });
  let added = 0;
  const m = new T.Matrix4(), flip = new T.Matrix4().makeRotationY(Math.PI), n = new T.Vector3();
  for (const [o, depth] of found) {
    o.userData.back133 = true;
    if (o.isInstancedMesh) {
      const copy = new T.InstancedMesh(o.geometry, o.material, o.count);
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        n.set(0, 0, 1).transformDirection(m);
        m.multiply(flip);
        m.elements[12] -= n.x * depth;
        m.elements[13] -= n.y * depth;
        m.elements[14] -= n.z * depth;
        copy.setMatrixAt(i, m);
      }
      if (o.instanceColor) copy.instanceColor = o.instanceColor.clone();
      copy.name = o.name + "-back133";
      copy.userData.back133 = true;
      copy.receiveShadow = o.receiveShadow;
      copy.position.copy(o.position);
      copy.quaternion.copy(o.quaternion);
      copy.scale.copy(o.scale);
      o.parent.add(copy);
      added += o.count;
    } else {
      const copy = o.clone();
      copy.userData = { back133: true };
      copy.name = o.name + "-back133";
      n.set(0, 0, 1).applyQuaternion(o.quaternion);
      copy.rotateY(Math.PI);
      copy.position.addScaledVector(n, -depth);
      o.parent.add(copy);
      added++;
    }
  }
  return added;
}
const BACK133 = new T.Color("#26323c"), FRAME133 = new T.Color("#c3c8c7");
export function posters133(scene) {
  const c = new T.Color(), m = new T.Matrix4(), v = new T.Vector3();
  let n = 0;
  scene.traverse((o) => {
    if (!o.isInstancedMesh || o.name !== "platform" || !o.instanceColor) return;
    let hit = false;
    for (let i = 0; i < o.count; i++) {
      o.getColorAt(i, c);
      if (Math.abs(c.r - BACK133.r) + Math.abs(c.g - BACK133.g) + Math.abs(c.b - BACK133.b) > 2e-3) continue;
      o.getMatrixAt(i, m);
      const thin = Math.min(...[0, 1, 2].map((k) => v.setFromMatrixColumn(m, k).length()));
      if (Math.abs(thin - 0.113) > 3e-3) continue;
      o.setColorAt(i, FRAME133);
      n++;
      hit = true;
    }
    if (hit) o.instanceColor.needsUpdate = true;
  });
  return n;
}
export const BUDGET133 = 7.5 * 1048576;
export function prepare133(trip, data, kind) {
  const [W, H] = size(kind), cases = layout(trip, data, kind, W / H), count = cases.some((c) => c.heads.length > 1) ? 2 : 1;
  return { cases, count, bytes: (W + 48) * (H + 48) * count * 16 / 3 };
}
export function budget133(trip, pre, full = false) {
  const from = trip.style.from, to = trip.style.to, R = trip.style.low ? 130 : 210;
  const both = !!(pre[0] && pre[1]) && !(Math.abs(to.s - from.s) >= from.cap + to.cap + 2 * R);
  const total = pre.reduce((n, p) => n + (p?.bytes || 0), 0);
  return pre.map((p) => !p || full ? 1 : Math.min(1, Math.sqrt(BUDGET133 / (both ? total : p.bytes))));
}
