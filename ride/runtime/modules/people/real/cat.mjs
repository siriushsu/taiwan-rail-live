// 貓：坐 sit、趴 loaf、睡 nap、走 walk、被抱 held 五種身形，花色在著色器裡畫。自製模型。
// 原點在身體下方的地面，面向 +Z，單位公尺。held 的原點在肚子中間。
const HERE = new URL('./', import.meta.url);
// 底色、條紋、白毛多寡（0–1）、眼睛、花樣（0 虎斑 1 單色 2 三花）
export const COATS = {
  grey: ['#a39b8c', '#3f3a35', .55, '#a9b04a', 0], orange: ['#dba066', '#a9602c', .6, '#c79a3a', 0], brown: ['#9a7f5f', '#3b2d22', .35, '#9aa543', 0],
  tuxedo: ['#24221f', '#1b1917', 1, '#b7a63c', 1], black: ['#25221f', '#1c1a18', 0, '#c9a03a', 1], calico: ['#efe9df', '#33291f', .8, '#a8a043', 2],
};
export async function createCats(T, { lite = false, priority = 'auto' } = {}) {
  const r = await fetch(new URL('cat.bin', HERE), { priority }); if (!r.ok) throw Error('cat.bin ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n, forms = new Map();
  for (const h of list) {
    const V = new DataView(b, at + h.v, h.n * 24), P = new Float32Array(h.n * 3), N = new Int8Array(h.n * 4), K = new Float32Array(h.n * 4), F = new Float32Array(h.n * 4);
    for (let i = 0; i < h.n; i++) { const o = i * 24; for (let c = 0; c < 3; c++) { P[i * 3 + c] = V.getInt16(o + c * 2, true) / 32767 * .5; N[i * 4 + c] = V.getInt8(o + 6 + c); F[i * 4 + c] = V.getInt16(o + 14 + c * 2, true) / 32767 * .1; } F[i * 4 + 3] = V.getUint8(o + 20); K[i * 4] = V.getUint8(o + 9); K[i * 4 + 1] = V.getUint8(o + 10) / 255; K[i * 4 + 2] = V.getUint8(o + 11) / 255; K[i * 4 + 3] = V.getInt16(o + 12, true) / 32767; }
    const all = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(N, 4, true), kit: new T.BufferAttribute(K, 4), face: new T.BufferAttribute(F, 4) }, ix = new Uint16Array(b.slice(at + h.i, at + h.i + h.lod.reduce((s, v) => s + v, 0) * 2)); let from = 0;
    h.geo = h.lod.map(c => { const g = new T.BufferGeometry(); for (const k in all) g.setAttribute(k, all[k]); g.setIndex(new T.BufferAttribute(ix.subarray(from, from + c), 1)); from += c; g.boundingSphere = new T.Sphere(new T.Vector3(0, .15, 0), .5); return g; }); forms.set(h.id, h);
  }
  class Cat {
    constructor(pose, coat = 'grey', size = 1) {
      const c = COATS[coat], u = this.u = { neck9: { value: new T.Vector3() }, root9: { value: new T.Vector3() }, head9: { value: new T.Vector2() }, tail9: { value: new T.Vector2() }, step9: { value: new T.Vector2() }, puff9: { value: 0 }, lid9: { value: 1 }, a9: { value: new T.Color(c[0]) }, b9: { value: new T.Color(c[1]) }, iris9: { value: new T.Color(c[3]) }, coat9: { value: new T.Vector2(c[2], c[4]) }, fade9: { value: 1 } };
      const m = new T.MeshLambertMaterial({ color: '#fff' }); m.name = '貓'; m.customProgramCacheKey = () => '貓9';
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 kit, face; varying vec4 vKit, vFace; varying vec3 vAt; uniform vec3 neck9, root9; uniform vec2 head9, tail9, step9; uniform float puff9;
vec3 spin9(vec3 p, float y, float x) { float c = cos(x), s = sin(x); p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); c = cos(y); s = sin(y); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
void move9(inout vec3 p, inout vec3 n) {
  float b = kit.x, w = kit.y;
  if (b < .5) { p.xy += n.xy * puff9; }
  else if (b < 1.5) { p = neck9 + spin9(p - neck9, head9.x * w, head9.y * w); n = spin9(n, head9.x * w, head9.y * w); }
  else if (b < 2.5) { float l = min(length(p - root9) * 5., 1.); p = root9 + spin9(p - root9, tail9.x * l, tail9.y * l); }
  else { float i = b - 3., f = mod(i, 2.), a = i > 1.5 ? 1. : 0., q = step9.x + 3.1416 * abs(f - a), k = sin(q) * .42 * step9.y * w, y0 = .155; float lift = max(0., cos(q)) * step9.y; vec3 o = vec3(0., y0, a > .5 ? -.108 : .09); vec3 e = p - o; p = o + spin9(e, 0., -k); p.y += lift * .022 * smoothstep(.12, .0, e.y + y0) * w; }
}`)
          .replace('#include <beginnormal_vertex>', 'vec3 at9 = position, objectNormal = vec3(normal); move9(at9, objectNormal);')
          .replace('#include <begin_vertex>', 'vec3 transformed = at9; vKit = kit; vFace = face; vAt = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vKit, vFace; varying vec3 vAt; uniform vec3 a9, b9, iris9; uniform vec2 coat9; uniform float lid9, fade9;
float hash9(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
float noise9(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash9(i), hash9(i + vec3(1, 0, 0)), f.x), mix(hash9(i + vec3(0, 1, 0)), hash9(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash9(i + vec3(0, 0, 1)), hash9(i + vec3(1, 0, 1)), f.x), mix(hash9(i + vec3(0, 1, 1)), hash9(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
          .replace('#include <color_fragment>', `if (fade9 < .999 && fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) >= fade9) discard;
float grain9 = noise9(vAt * vec3(420., 300., 300.)), big9 = noise9(vAt * 26.), isHead = step(.5, vFace.w) * step(vFace.w, 1.5); vec3 fur9 = a9; float bar9;
if (coat9.y < .5) {
  float fine9 = noise9(vAt * vec3(70., 46., 60.) + 9.); bar9 = smoothstep(.0, .75, sin(vKit.w * 190. + (big9 - .5) * 6.5 + abs(vAt.x) * 14.) + (fine9 - .5) * 1.3) * (.45 + .5 * fine9);
  if (isHead > .5) { float x = abs(vFace.x), top = smoothstep(.008, .022, vFace.y); bar9 = top * smoothstep(.15, .6, sin(x * 640. + 1.4)) * .85; bar9 = max(bar9, smoothstep(.0245, .031, x) * smoothstep(.2, .7, sin(vFace.y * 420. + x * 160.)) * .75 * (1. - top)); }
  fur9 = mix(a9, b9, bar9 * (.75 + .25 * grain9));
} else if (coat9.y > 1.5) { float p9 = noise9(vAt * 13. + 3.), q9 = noise9(vAt * 11. + 17.); fur9 = mix(a9, vec3(.72, .34, .1), smoothstep(.5, .54, p9)); fur9 = mix(fur9, b9, smoothstep(.56, .6, q9)); }
fur9 = mix(fur9, vec3(.86, .83, .77), clamp(vKit.z * 1.3 - .15 + (big9 - .5) * .4, 0., 1.) * coat9.x * step(coat9.y, 1.5));
fur9 *= .82 + .3 * grain9;
if (isHead > .5 && vFace.z > .012) {
  vec2 e = vec2(abs(vFace.x) - .0185, vFace.y - .0035); e.y += e.x * -.28; float open9 = max(lid9, .05), d9 = length(e / vec2(.0098, .0078 * open9)); float rim = length(e / vec2(.0118, .0098 * open9 + .0006));
  fur9 = mix(fur9, vec3(.03, .025, .02), smoothstep(1.12, .92, rim));
  if (lid9 > .2) { fur9 = mix(fur9, iris9 * (1.15 - .35 * d9), smoothstep(1., .86, d9)); fur9 = mix(fur9, vec3(.01), smoothstep(1., .7, length(e / vec2(.0034, .0066 * open9)))); fur9 = mix(fur9, vec3(1.), smoothstep(1., .5, length((vec2(vFace.x > 0. ? e.x : -e.x, e.y) - vec2(-.0028, .0028)) / .0016))); }
  vec2 n9 = vFace.xy - vec2(0., -.0095); float nose = max(abs(n9.x) / .0055 + max(0., -n9.y) * 170., abs(n9.y) / .0038); fur9 = mix(fur9, vec3(.55, .24, .2), smoothstep(1.15, .85, nose) * step(.035, vFace.z));
  float lip = min(abs(length(vec2(abs(vFace.x) - .0062, vFace.y + .0155)) - .0062) + step(-.0155, vFace.y), abs(vFace.x) + step(-.0125, vFace.y) + step(vFace.y, -.0165)); fur9 *= 1. - .6 * smoothstep(.0013, .0004, lip) * step(.03, vFace.z);
}
if (isHead > .5 && vFace.y > .036 && vFace.z > .0025) fur9 = mix(fur9, vec3(.62, .42, .37), smoothstep(.008, .003, abs(abs(vFace.x) - .032)) * smoothstep(.06, .05, vFace.y) * .8);
diffuseColor.rgb = fur9;`)
          .replace('#include <opaque_fragment>', 'outgoingLight *= 1. + .28 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5);\n#include <opaque_fragment>');
      };
      this.mesh = new T.Mesh(undefined, m); this.mesh.name = '貓'; this.mesh.scale.setScalar(size); this.mesh.receiveShadow = true; this.size = size; this.set(pose);
      this.t = Math.random() * 99; this.look = 0; this.turn = 0; this.tip = 0; this.want = [0, 0]; this.next = 0; this.blink = 2; this.gait = 0;
    }
    set(pose) { const h = this.form = forms.get(pose); this.pose = pose; this.mesh.geometry = h.geo[this.level || 0]; this.u.neck9.value.set(...h.neck); this.u.root9.value.set(...h.tail); }
    // 每一格更新：moved 是這一格走的距離；face 是要看的方向（相對身體，弧度），沒給就自己東張西望
    step(dt, moved = 0, face = null) {
      const u = this.u, t = this.t += dt, ease = 1 - Math.exp(-dt * 5);
      if (this.pose === 'nap') this.want = [Math.sin(t * .13) * .06, 0]; else if (face != null) this.want = [Math.max(-1.1, Math.min(1.1, face)), 0]; else if (t > this.next) { this.next = t + 1.5 + Math.random() * 5; this.want = Math.random() < .3 ? [0, .12] : [(Math.random() - .5) * 1.5, (Math.random() - .5) * .35]; }
      this.turn += (this.want[0] - this.turn) * ease; this.tip += (this.want[1] - this.tip) * ease; u.head9.value.set(this.turn, this.tip);
      this.blink -= dt; if (this.blink < -.16) this.blink = 1.5 + Math.random() * 5; u.lid9.value = this.pose === 'nap' ? 0 : this.blink < 0 ? .08 : this.pose === 'loaf' ? .62 : .95;
      const lazy = this.pose === 'walk' ? .22 : this.pose === 'nap' ? .05 : .13; u.tail9.value.set(Math.sin(t * 1.1) * lazy + Math.max(0, Math.sin(t * .37)) * Math.sin(t * 5) * lazy * .8, this.pose === 'walk' ? Math.sin(t * .9) * .08 : 0);
      u.puff9.value = Math.sin(t * (this.pose === 'nap' ? 1.7 : 2.6)) * .0014; this.gait += moved / (.2 * this.size) * Math.PI; const k = moved > 0 ? 1 : 0; u.step9.value.set(this.gait, u.step9.value.y + (k - u.step9.value.y) * Math.min(1, dt * 8));
    }
    fade9(k) { this.u.fade9.value = k; }
    detail(d) { const k = lite ? .6 : 1, n = d < 4 * k ? 0 : d < 11 * k ? 1 : 2; if (n !== this.level) { this.level = n; this.mesh.geometry = this.form.geo[n]; } }
    dispose() { this.mesh.material.dispose(); this.mesh.removeFromParent(); }
  }
  return { make: (pose, coat, size) => new Cat(pose, coat, size) };
}
