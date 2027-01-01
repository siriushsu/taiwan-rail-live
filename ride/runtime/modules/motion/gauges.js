// 駕駛室的儀表和螢幕是畫在 2D 畫布上再當貼圖用。車包每次更新都整張重畫、整張傳給顯示卡，
// 剩餘公尺數每跳一公尺就做一次。手機上這件事比外面整片風景的繪製指令還貴，調低畫質也省不掉。
// 這裡接手更新頻繁的畫布：先記下這次的繪圖指令，跟上次比，只重畫、只上傳真的變了的那一塊，畫出來的內容一樣。
// 能比對的前提是每一塊都先鋪不透明的底。沒有鋪底、超出底色範圍、或用到這裡不認得的功能時，照原本的方式畫。
const DRAW = CanvasRenderingContext2D.prototype;
const STATE = { fillStyle: "#000000", strokeStyle: "#000000", lineWidth: 1, lineCap: "butt", lineJoin: "miter", miterLimit: 10, font: "10px sans-serif", textAlign: "start", textBaseline: "alphabetic", globalAlpha: 1, globalCompositeOperation: "source-over", shadowColor: "rgba(0, 0, 0, 0)", shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0 };
const KEYS = Object.keys(STATE);
const PATH = /* @__PURE__ */ new Set(["moveTo", "lineTo", "closePath", "arc", "ellipse", "rect", "roundRect", "quadraticCurveTo", "bezierCurveTo"]);
const boards = /* @__PURE__ */ new WeakMap();
const stats = { boards: 0, updates: 0, skipped: 0, parts: 0, pixels: 0, whole: 0, released: [] };
let watched = [], room = null, wait = 0;

class Gradient {
  constructor(kind, args) {
    this.kind = kind;
    this.args = args;
    this.stops = [];
    this.key = kind + args.join();
  }
  addColorStop(at, color) {
    this.stops.push([at, color]);
    this.key += "|" + at + color;
    this.real = null;
  }
  on(ctx) {
    if (!this.real) {
      this.real = DRAW[this.kind].apply(ctx, this.args);
      for (const [at, color] of this.stops) this.real.addColorStop(at, color);
    }
    return this.real;
  }
}
const same = (a, b) => a === b || a instanceof Gradient && b instanceof Gradient && a.key === b.key;
const list = (a, b) => {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};
const clear = (c) => c === "transparent" || c === "rgba(0, 0, 0, 0)";
const solid = (c) => typeof c === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);
const holds = (a, b) => b[0] >= a[0] - 1e-3 && b[1] >= a[1] - 1e-3 && b[2] <= a[2] + 1e-3 && b[3] <= a[3] + 1e-3;
const meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const join = (a, b) => a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b.slice();
const put = (ctx, m) => ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);

// sRGB 貼圖直接收 2D 畫布時，手機會先把畫布讀回記憶體再傳，一張看板要十幾毫秒。
// 改成先傳到一般格式的暫存貼圖，再由顯示卡轉進去，內容逐位元相同。
const COPY = [`#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`, `#version 300 es
precision highp float;
uniform highp sampler2D from;
uniform ivec2 shift;
out vec4 color;
void main() {
  vec4 c = texelFetch(from, ivec2(gl_FragCoord.xy) + shift, 0);
  color = vec4(mix(pow((c.rgb + 0.055) / 1.055, vec3(2.4)), c.rgb / 12.92, lessThanEqual(c.rgb, vec3(0.04045))), c.a);
}`];
const CAPS = ["BLEND", "DEPTH_TEST", "CULL_FACE", "SCISSOR_TEST", "STENCIL_TEST"];
const relays = /* @__PURE__ */ new WeakMap();
// 第一次叫的時候先讓著色器在背景編譯，真的要用時才不必停下來等。
function relay(renderer, w, h) {
  const gl = renderer.getContext();
  let r = relays.get(gl);
  if (!r) {
    relays.set(gl, r = { w: 0, h: 0, program: gl.createProgram(), frame: gl.createFramebuffer() });
    COPY.forEach((code, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(r.program, shader);
    });
    gl.linkProgram(r.program);
    gl.canvas.addEventListener?.("webglcontextrestored", () => relays.delete(gl), { once: true });
  }
  if (r.w < w || r.h < h) {
    if (r.tex) gl.deleteTexture(r.tex);
    r.w = Math.max(r.w, w);
    r.h = Math.max(r.h, h);
    renderer.state.bindTexture(gl.TEXTURE_2D, r.tex = gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, r.w, r.h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }
  return r;
}
// 這裡問的三個綁定瀏覽器自己記得，不必等顯示卡；其他狀態（例如顏色遮罩）用問的會停好幾毫秒。
// 把暫存貼圖上的幾個方塊轉進目的貼圖，再把動過的狀態放回去。方塊是 [左, 下, 寬, 高, 暫存貼圖上的位移 x, y]。
function pour(renderer, r, to, boxes) {
  const gl = renderer.getContext(), on = CAPS.filter((k) => gl.isEnabled(gl[k]));
  const frame = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), program = gl.getParameter(gl.CURRENT_PROGRAM), array = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.frame);
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
  r.fine ??= gl.getProgramParameter(r.program, gl.LINK_STATUS) && gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  if (r.fine) {
    for (const k of on) gl.disable(gl[k]);
    renderer.state.buffers.color.setMask(true);
    renderer.state.useProgram(r.program);
    gl.bindVertexArray(null);
    r.shift ??= gl.getUniformLocation(r.program, "shift");
    for (const [x, y, w, h, dx = 0, dy = 0] of boxes) {
      gl.uniform2i(r.shift, dx, dy);
      gl.viewport(x, y, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    renderer.getCurrentViewport({ copy: (v) => gl.viewport(v.x, v.y, v.z, v.w) });
    gl.bindVertexArray(array);
    // 站間換景時 Three.js 可能已釋放上一個著色程式。解除綁定後 WebKit 會
    // 立即銷毀它，不能再綁回去。兩次切換都透過同一個渲染狀態以免快取錯位。
    // 還在不在查 Three.js 的清單：gl.isProgram 要停下來等顯示卡回答。
    renderer.state.useProgram(renderer.info.programs?.some((p) => p.program === program) ? program : null);
    for (const k of on) gl.enable(gl[k]);
  }
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame);
  return r.fine;
}
// 把畫布上的幾個方塊傳進已經在顯示卡上的貼圖。
const bits = /* @__PURE__ */ new WeakMap();
function send(renderer, tex, canvas, parts) {
  const gl = renderer.getContext(), { state } = renderer, to = renderer.properties.get(tex).__webglTexture;
  const { width: W, height: H } = canvas;
  state.activeTexture(gl.TEXTURE0);
  const r = tex.colorSpace === "srgb" ? relay(renderer, W, H) : null;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, tex.flipY);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const put = (part, on) => {
    const [x, y, x2, y2] = part, w = x2 - x, h = y2 - y, v = tex.flipY ? H - y2 : y;
    let from = canvas;
    if (w !== W || h !== H) {
      let b = bits.get(canvas);
      if (!b) bits.set(canvas, b = document.createElement("canvas").getContext("2d"));
      from = b.canvas;
      if (from.width !== w || from.height !== h) {
        from.width = w;
        from.height = h;
      }
      b.globalCompositeOperation = "copy";
      b.drawImage(canvas, x, y, w, h, 0, 0, w, h);
    }
    state.bindTexture(gl.TEXTURE_2D, on);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, v, gl.RGBA, gl.UNSIGNED_BYTE, from);
    return [x, v, w, h];
  };
  // 透明底的字緣換算會差一階，那種照原本的方式傳。
  const opaque = r && r.fine !== false ? parts.filter((x) => !x.clear) : [];
  if (opaque.length && !pour(renderer, r, to, opaque.map((x) => put(x, r.tex)))) opaque.length = 0;
  for (const x of parts) if (!opaque.includes(x)) put(x, to);
  for (const [x, y, x2, y2] of parts) {
    stats.parts++;
    stats.pixels += (x2 - x) * (y2 - y);
  }
  state.bindTexture(gl.TEXTURE_2D, to);
  if (tex.generateMipmaps) gl.generateMipmap(gl.TEXTURE_2D);
  state.unbindTexture();
}
// 給月台看板用（內容不透明）。strip＝另外一張小畫布，由上往下依序放著各個方塊的內容；沒給就從 canvas 取。
// 顯示卡上已經有上一版才行；回傳 false＝沒有傳，請照原本的方式整張傳。
function patch(renderer, tex, canvas, parts, strip) {
  const p = renderer?.properties.get(tex);
  if (!p?.__webglTexture || p.__version !== tex.version || tex.premultiplyAlpha) return false;
  if (!strip) return send(renderer, tex, canvas, parts), true;
  if (tex.colorSpace !== "srgb" || !tex.flipY) return false;
  const gl = renderer.getContext(), { state } = renderer;
  state.activeTexture(gl.TEXTURE0);
  const r = relay(renderer, strip.width, strip.height);
  if (r.fine === false) return false;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  state.bindTexture(gl.TEXTURE_2D, r.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, strip);
  let top = strip.height;
  const done = pour(renderer, r, p.__webglTexture, parts.map(([x, y, x2, y2]) => {
    const v = canvas.height - y2;
    top -= y2 - y;
    return [x, v, x2 - x, y2 - y, -x, top - v];
  }));
  if (done) {
    state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
    if (tex.generateMipmaps) gl.generateMipmap(gl.TEXTURE_2D);
  }
  state.unbindTexture();
  return done;
}

class Board {
  constructor(tex) {
    const face = this.face = tex.image.getContext("2d");
    this.tex = tex;
    this.canvas = tex.image;
    this.w = this.canvas.width;
    this.h = this.canvas.height;
    const t = DRAW.getTransform.call(face);
    this.m = [t.a, t.b, t.c, t.d, t.e, t.f];
    this.s = Object.fromEntries(KEYS.map((k) => [k, face[k]]));
    this.stack = [];
    this.path = [];
    this.ops = [];
    this.areas = [];
    this.loose = 0;
    // 原本的畫布只拿來收指令，內容畫在同樣大小的另一張。
    this.copy = document.createElement("canvas");
    this.copy.width = this.w;
    this.copy.height = this.h;
    this.real = this.copy.getContext("2d");
    this.real.drawImage(this.canvas, 0, 0);
    tex.image = this.copy;
    this.widths = /* @__PURE__ */ new Map();
    this.take();
  }
  take() {
    const { face } = this, own = (k, d) => Object.defineProperty(face, k, { configurable: true, ...d });
    for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(DRAW))) {
      if (k === "canvas" || k === "constructor") continue;
      if (d.set) {
        if (k in STATE) own(k, { get: () => this.s[k], set: (v) => {
          if (this.s[k] === v) return;
          if (this.held) this.s = { ...this.s };
          this.held = false;
          this.s[k] = v;
        } });
        else own(k, { get: () => this.real[k], set: (v) => {
          this.release(k);
          face[k] = v;
        } });
      } else if (typeof d.value === "function") {
        const f = PATH.has(k) ? (...a) => this.add(k, a) : this[k] ? (...a) => this[k](...a) : (...a) => {
          this.release(k);
          return face[k](...a);
        };
        own(k, { value: f });
      }
    }
  }
  save() {
    this.stack.push([this.s, this.m]);
    this.held = true;
  }
  restore() {
    if (this.stack.length) [this.s, this.m] = this.stack.pop();
    this.held = true;
  }
  setTransform(a, b, c, d, e, f) {
    this.m = typeof a === "object" ? [a.a, a.b, a.c, a.d, a.e, a.f] : a === void 0 ? [1, 0, 0, 1, 0, 0] : [a, b, c, d, e, f];
  }
  resetTransform() {
    this.m = [1, 0, 0, 1, 0, 0];
  }
  transform(a, b, c, d, e, f) {
    const m = this.m;
    this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]];
  }
  translate(x, y) {
    this.transform(1, 0, 0, 1, x, y);
  }
  scale(x, y) {
    this.transform(x, 0, 0, y, 0, 0);
  }
  rotate(r) {
    const c = Math.cos(r), s = Math.sin(r);
    this.transform(c, s, -s, c, 0, 0);
  }
  createLinearGradient(...a) {
    return new Gradient("createLinearGradient", a);
  }
  createRadialGradient(...a) {
    return new Gradient("createRadialGradient", a);
  }
  measureText(t) {
    this.real.font = this.s.font;
    return this.real.measureText(t);
  }
  beginPath() {
    this.path = [];
  }
  add(k, a) {
    if (this.path.used) this.path = this.path.slice();
    this.path.push(k, a.length, ...a.map((x) => typeof x === "object" ? JSON.stringify(x) : x), ...this.m);
  }
  fillRect(...a) {
    this.op("fillRect", a);
  }
  strokeRect(...a) {
    this.op("strokeRect", a);
  }
  clearRect(...a) {
    this.op("clearRect", a);
  }
  fillText(...a) {
    this.op("fillText", [String(a[0]), ...a.slice(1)]);
  }
  strokeText(...a) {
    this.op("strokeText", [String(a[0]), ...a.slice(1)]);
  }
  fill(...a) {
    if (a.some((x) => typeof x === "object")) return this.release("fill"), this.face.fill(...a);
    this.path.used = true;
    this.op("fill", a, this.path);
  }
  stroke(...a) {
    if (a.length) return this.release("stroke"), this.face.stroke(...a);
    this.path.used = true;
    this.op("stroke", a, this.path);
  }
  op(k, a, path) {
    if (!this.ops.length) queueMicrotask(() => this.flush());
    this.ops.push({ k, a, path, m: this.m, s: this.s, box: null });
    this.held = true;
  }
  // 這個指令最多會碰到哪些像素。算不出來就當作整張。
  bounds(o) {
    if (o.box) return o.box;
    const { k, a, m, s } = o, b = [1e9, 1e9, -1e9, -1e9], hit = (x, y, r = 0, q = m) => {
      const u = q[0] * x + q[2] * y + q[4], v = q[1] * x + q[3] * y + q[5];
      if (r) r *= Math.max(Math.hypot(q[0], q[1]), Math.hypot(q[2], q[3]));
      b[0] = Math.min(b[0], u - r);
      b[1] = Math.min(b[1], v - r);
      b[2] = Math.max(b[2], u + r);
      b[3] = Math.max(b[3], v + r);
    }, rect = (x, y, w, h, q) => {
      hit(x, y, 0, q);
      hit(x + w, y, 0, q);
      hit(x, y + h, 0, q);
      hit(x + w, y + h, 0, q);
    };
    let wide = 0;
    if (k.endsWith("Rect")) rect(a[0], a[1], a[2], a[3], m);
    else if (k.endsWith("Text")) {
      const key = s.font + s.textAlign + s.textBaseline + a[0];
      let t = this.widths.get(key);
      if (!t) {
        const { real } = this;
        real.font = s.font;
        real.textAlign = s.textAlign;
        real.textBaseline = s.textBaseline;
        const q = real.measureText(a[0]);
        t = [q.actualBoundingBoxLeft, q.actualBoundingBoxAscent, q.actualBoundingBoxRight, q.actualBoundingBoxDescent];
        if (this.widths.size > 400) this.widths.clear();
        this.widths.set(key, t);
      }
      rect(a[1] - t[0] - 1, a[2] - t[1] - 1, t[0] + t[2] + 2, t[1] + t[3] + 2, m);
    } else for (let i = 0, p = o.path; i < p.length; ) {
      const c = p[i], n = p[i + 1], v = p.slice(i + 2, i + 2 + n), q = p.slice(i + 2 + n, i + 8 + n);
      i += 8 + n;
      if (c === "arc") hit(v[0], v[1], v[2], q);
      else if (c === "ellipse") hit(v[0], v[1], Math.max(v[2], v[3]), q);
      else if (c === "rect" || c === "roundRect") rect(v[0], v[1], v[2], v[3], q);
      else for (let j = 0; j + 1 < n; j += 2) hit(v[j], v[j + 1], 0, q);
      if (c === "lineTo" || c.endsWith("ect")) wide = 1;
    }
    if (b[2] < b[0]) return o.box = [0, 0, 0, 0];
    if (k.startsWith("stroke")) {
      const r = s.lineWidth / 2 * Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])) * (wide && s.lineJoin === "miter" ? s.miterLimit : 1.5);
      b[0] -= r;
      b[1] -= r;
      b[2] += r;
      b[3] += r;
    }
    if (!clear(s.shadowColor) && (s.shadowBlur || s.shadowOffsetX || s.shadowOffsetY)) {
      const r = 2 * s.shadowBlur;
      b[0] += Math.min(0, s.shadowOffsetX - r);
      b[1] += Math.min(0, s.shadowOffsetY - r);
      b[2] += Math.max(0, s.shadowOffsetX + r);
      b[3] += Math.max(0, s.shadowOffsetY + r);
    }
    // 畫到畫布外面的看不到，不算。
    return o.box = [Math.min(this.w, Math.max(0, b[0])), Math.min(this.h, Math.max(0, b[1])), Math.min(this.w, Math.max(0, b[2])), Math.min(this.h, Math.max(0, b[3]))];
  }
  equal(a, b) {
    if (a.k !== b.k || !list(a.a, b.a) || !list(a.m, b.m) || !list(a.path, b.path)) return false;
    if (a.s !== b.s) for (const k of KEYS) if (!same(a.s[k], b.s[k])) return false;
    return true;
  }
  draw(o) {
    const { real, last } = this;
    if (o.path) {
      real.beginPath();
      for (let i = 0, p = o.path; i < p.length; ) {
        const n = p[i + 1];
        put(real, p.slice(i + 2 + n, i + 8 + n));
        real[p[i]](...p.slice(i + 2, i + 2 + n).map((x) => typeof x === "string" ? JSON.parse(x) : x));
        i += 8 + n;
      }
    }
    put(real, o.m);
    for (const k of KEYS) {
      const v = o.s[k];
      if (!same(last[k], v)) real[k] = v instanceof Gradient ? v.on(real) : v;
      last[k] = v;
    }
    real[o.k](...o.a);
  }
  // 把指令分到各自的底色範圍。只要有一個指令不屬於任何範圍就回傳 null。
  sort(ops) {
    const areas = [];
    for (const o of ops) {
      const b = this.bounds(o), { m, s } = o;
      if ((o.k === "clearRect" || o.k === "fillRect" && solid(s.fillStyle) && s.globalAlpha === 1 && s.globalCompositeOperation === "source-over" && clear(s.shadowColor)) && !m[1] && !m[2]) {
        const r = b.map(Math.round), full = b.every((x, i) => Math.abs(x - r[i]) < 1e-3);
        if (full && !areas.some((x) => holds(x.r, r) && !holds(r, x.r))) {
          for (let i = areas.length; i--; ) if (holds(r, areas[i].r)) areas.splice(i, 1);
          else if (meets(r, areas[i].r)) return null;
          areas.push({ r, ops: [o] });
          continue;
        }
      }
      const at = areas.find((x) => holds(x.r, b));
      if (!at || s.globalCompositeOperation !== "source-over") return null;
      at.ops.push(o);
    }
    return areas;
  }
  // 照這次的指令更新內容，回傳有變的範圍；null＝整張都要當成有變。
  flush() {
    const { ops, real } = this;
    if (!ops.length) return [];
    this.ops = [];
    stats.updates++;
    const areas = this.sort(ops);
    if (!areas) {
      this.areas = [];
      this.owe();
      stats.whole++;
      real.save();
      this.last = {};
      for (const o of ops) this.draw(o);
      real.restore();
      if (++this.loose >= 6) this.release("沒有鋪底");
      return null;
    }
    this.loose = 0;
    const parts = [];
    for (const x of areas) {
      const was = this.areas.find((y) => list(y.r, x.r));
      this.areas = this.areas.filter((y) => !meets(y.r, x.r));
      this.areas.push(x);
      let box = null;
      if (!was || was.ops.length !== x.ops.length) box = x.r;
      else for (let i = 0; i < x.ops.length; i++) {
        if (this.equal(x.ops[i], was.ops[i])) x.ops[i] = was.ops[i];
        else box = join(join(box, this.bounds(x.ops[i])), this.bounds(was.ops[i]));
      }
      if (!box) continue;
      box = [Math.max(x.r[0], 0, Math.floor(box[0]) - 1), Math.max(x.r[1], 0, Math.floor(box[1]) - 1), Math.min(x.r[2], this.w, Math.ceil(box[2]) + 1), Math.min(x.r[3], this.h, Math.ceil(box[3]) + 1)];
      if (box[2] <= box[0] || box[3] <= box[1]) continue;
      box.clear = x.ops[0].k === "clearRect";
      real.save();
      real.setTransform(1, 0, 0, 1, 0, 0);
      real.beginPath();
      real.rect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      real.clip();
      this.last = {};
      for (const o of x.ops) if (meets(this.bounds(o), box)) this.draw(o);
      real.restore();
      parts.push(box);
    }
    if (!parts.length) stats.skipped++;
    if (parts.length) this.owe();
    return parts;
  }
  // 內容改了但還沒傳：記下顯示卡現在是第幾版，等它換過版本（整張重傳過）才能再只傳一部分。
  owe() {
    this.behind = this.store?.get(this.tex).__version;
  }
  // 只把變了的方塊傳上去。貼圖還沒傳過，或中間漏了一次，就留給原本的路整張傳。
  sync(renderer) {
    const { tex } = this;
    if (!this.ops.length) return;
    const p = (this.store = renderer.properties).get(tex), { behind } = this;
    const parts = this.flush();
    if (!parts || this.gone || !p.__webglTexture || p.__version === behind || p.__version !== tex.version - 1 || tex.premultiplyAlpha) return;
    this.behind = behind;
    tex.version = p.__version;
    if (!parts.length) return;
    send(renderer, tex, this.copy, parts);
  }
  // 交還：把目前內容、狀態與還沒畫的指令放回原本的畫布，之後照舊。
  release(why) {
    if (this.gone) return;
    this.gone = true;
    stats.released.push(this.w + "x" + this.h + " " + why);
    const { face, real } = this;
    this.last = {};
    for (const o of this.ops) this.draw(o);
    this.ops = [];
    for (const k of Object.getOwnPropertyNames(face)) if (k in DRAW) delete face[k];
    face.save();
    face.setTransform(1, 0, 0, 1, 0, 0);
    face.globalAlpha = 1;
    face.globalCompositeOperation = "copy";
    face.shadowColor = "transparent";
    face.drawImage(this.copy, 0, 0);
    face.restore();
    const set = ([s, m]) => {
      put(face, m);
      for (const k of KEYS) face[k] = s[k] instanceof Gradient ? s[k].on(real) : s[k];
    };
    for (const x of this.stack) {
      set(x);
      face.save();
    }
    if (this.path.length) {
      face.beginPath();
      for (let i = 0, p = this.path; i < p.length; ) {
        const n = p[i + 1];
        put(face, p.slice(i + 2 + n, i + 8 + n));
        face[p[i]](...p.slice(i + 2, i + 2 + n).map((x) => typeof x === "string" ? JSON.parse(x) : x));
        i += 8 + n;
      }
    }
    set([this.s, this.m]);
    this.tex.image = this.canvas;
    this.tex.needsUpdate = true;
    boards.set(this.tex, null);
  }
}

// 每次開始畫之前呼叫。main 以外、直接畫到螢幕的場景就是車內。車內的螢幕有些晚一點才裝上，隔一陣子再找一次。
export function gauges(renderer, scene, main) {
  if (scene !== main && scene.children.length > 2 && !renderer.getRenderTarget() && (scene !== room || !wait--)) {
    const old = new Map(watched.map((x) => [x.tex, x])), found = /* @__PURE__ */ new Set();
    scene.traverse((o) => {
      if (o.material) for (const m of [o.material].flat()) for (const t of [m.map, m.emissiveMap, m.alphaMap]) if (t?.isTexture && t.image instanceof HTMLCanvasElement) found.add(t);
    });
    watched = [...found].map((tex) => old.get(tex) || { tex, was: tex.version, n: 0 });
    room = scene;
    wait = 20;
  }
  for (const x of watched) {
    const { tex } = x, b = boards.get(tex);
    if (b) b.sync(renderer);
    // 載入時畫一兩次的看板不必接手，行駛中一直更新的才要。
    else if (b === void 0 && tex.version !== x.was) {
      x.was = tex.version;
      if (++x.n >= 3) {
        boards.set(tex, new Board(tex));
        relay(renderer, 1, 1);
        stats.boards++;
      }
    }
    whole(renderer, x);
  }
}
// 還是得整張傳的（剛裝上、交還的），也走暫存貼圖那條路，不必把畫布讀回記憶體。
function whole(renderer, x) {
  const { tex } = x, { image } = tex, p = renderer.properties.get(tex), size = image.width + "x" + image.height;
  if (p.__webglTexture && p.__version !== tex.version && x.size === size && tex.colorSpace === "srgb" && !tex.premultiplyAlpha) {
    send(renderer, tex, image, [[0, 0, image.width, image.height]]);
    x.was = tex.version = p.__version;
    const b = boards.get(tex);
    if (b) b.behind = void 0;
  }
  x.size = size;
}
globalThis.gauges90 = { stats, boards, patch, get watched() {
  return watched;
} };
document.fonts?.addEventListener?.("loadingdone", () => {
  for (const { tex } of watched) {
    const b = boards.get(tex);
    if (b) b.areas = [], b.widths.clear();
  }
});
