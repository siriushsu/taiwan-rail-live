// 近景：鏡頭靠近軌道時才出現的地面、道床與軌道細節。遠看（鏡頭離目標 260 公尺以上）一律維持原樣。
// 草地紋理和列車視角同一套算法，全部在瀏覽器裡算出來，不下載圖檔。
import * as T from './engine/vendor/three.module.js';
import { toTM2 } from './engine/proj/tm2.mjs';
import { sprays, treeShape } from './tree-canopy.mjs';

const FAR = 260, FULL = 110;
const uNear = { value: 0 }, uMid = { value: 0 };   // 近看（軌道旁）與中距離（鏡頭離地面約三公里內）各自的程度，遠看都是 0
const uAt = { value: new T.Vector3() };          // 立體軌道的範圍：中心 x、z 與半徑
const flat = (r, g, b, a) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
const uMeadow = { value: flat(124, 122, 112, 255) }, uStone = { value: flat(128, 128, 128, 150) };
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const random = seed => () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
const hash = (a, b, c = 0) => { let v = Math.imul(a | 0, 1597334677) ^ Math.imul(b | 0, 3812015801) ^ Math.imul(c | 0, 2246822519); v = Math.imul(v ^ v >>> 16, 2146121005); v = Math.imul(v ^ v >>> 15, 2221713035); return ((v ^ v >>> 16) >>> 0) / 4294967296; };

function texture(data, n) {
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true;
  return t;
}
// 草：R＝大塊冷暖、G＝細碎明暗、B＝草葉
function meadow() {
  const n = 256, size = n * n, rnd = random(619), out = new Uint8Array(size * 4), a = new Float32Array(size), b = new Float32Array(size), c = new Float32Array(size);
  for (let s = 4; s <= 256; s *= 2) {
    const m = s - 1, g = Float32Array.from({ length: s * s }, () => rnd() - .5), ka = Math.pow(4 / s, .43), kb = Math.pow(s / 256, .28);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let u = x * s / n, v = y * s / n; const i = u | 0, j = v | 0, i1 = i + 1 & m, j1 = j + 1 & m;
      u -= i; v -= j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const q = (g[i + s * j] * (1 - u) + g[i1 + s * j] * u) * (1 - v) + (g[i + s * j1] * (1 - u) + g[i1 + s * j1] * u) * v;
      a[y * n + x] += q * ka; b[y * n + x] += q * kb;
    }
  }
  for (let k = 0; k < 11700; k++) {
    const x = rnd() * n, y = rnd() * n, lum = rnd() - .64;
    for (let f = 0; f < 5; f++) {
      const px = x + rnd() * 6, py = y + rnd() * 5, dx = rnd() * .82 + lum - .37, dy = rnd() * .72 + .5, v = (rnd() - .4) * .63, len = 1 + rnd() * 5;
      for (let g = 0; g < len; g++) { const o = (px + dx * g & 255) + ((py - dy * g & 255) << 8); c[o] = c[o] * .24 + v + .14 * g / len; }
    }
  }
  const byte = v => Math.max(0, Math.min(255, v));
  for (let i = 0; i < size; i++) { out[4 * i] = byte(129 + 130 * a[i]); out[4 * i + 1] = byte(121 + 116 * b[i]); out[4 * i + 2] = byte(111 + 38 * b[i] + 177 * c[i] + 30 * (rnd() - .5)); out[4 * i + 3] = 255; }
  return texture(out, n);
}
// 道碴：一格一顆碎石。RG＝石面傾斜、B＝每顆的深淺、A＝高低
function stones() {
  const n = 256, cells = 32, size = n / cells, out = new Uint8Array(n * n * 4), P = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) P.push([hash(i, j, 1), hash(i, j, 2), hash(i, j, 3) * 2 - 1, hash(i, j, 4) * 2 - 1, hash(i, j, 5)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + .5) / size, v = (y + .5) / size, i = u | 0, j = v | 0; let d1 = 9, d2 = 9, hit = null, hx = 0, hy = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const q = P[(i + di + cells) % cells + cells * ((j + dj + cells) % cells)], ex = i + di + q[0] - u, ey = j + dj + q[1] - v, d = ex * ex + ey * ey;
      if (d < d1) { d2 = d1; d1 = d; hit = q; hx = ex; hy = ey; } else if (d < d2) d2 = d;
    }
    const edge = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) * 2.4), o = 4 * (y * n + x), round = 1 - edge;
    out[o] = 128 + 127 * Math.max(-1, Math.min(1, hit[2] * .55 - hx * round * 1.5)); out[o + 1] = 128 + 127 * Math.max(-1, Math.min(1, hit[3] * .55 - hy * round * 1.5));
    out[o + 2] = 40 + 190 * hit[4]; out[o + 3] = 255 * Math.pow(edge, .6);
  }
  return texture(out, n);
}
const TURF = `
vec3 turf(vec2 q, float y, out float warm) {
  vec3 field = texture2D(tMeadow, q * .0053).rgb; vec2 jitter = (field.rg - .48) * .5, p = q + y * vec2(.29, -.22);
  vec3 tufts = texture2D(tMeadow, mat2(.025, .014, -.014, .025) * p + jitter * .142).rgb;
  vec3 speckle = texture2D(tMeadow, p * .087 + tufts.rr * .043).rgb, blades = texture2D(tMeadow, mat2(.19, -.16, .16, .19) * p).rgb;
  warm = smoothstep(.26, .67, (.45 * field.r + .24 * tufts.r + .31 * tufts.g) * .69 + speckle.r * .31);
  float grain = .48 * (tufts.g - .48) + .52 * (speckle.g - .48) + .76 * (blades.b - .48);
  return mix(vec3(.55, .65, .56), vec3(1.39, 1.17, .78), warm) * clamp(.98 + grain + .31 * (speckle.b - .5) + .49 * (field.g - .47), .36, 1.85);
}`;

export function nearGround(sh) {
  Object.assign(sh.uniforms, { uNear, uMid, tMeadow: uMeadow });
  const farm = sh.fragmentShader.includes('fW = 0.') ? 'clamp(fW, 0., 1.)' : '0.';
  const wood = sh.fragmentShader.includes('landFo = 0.') ? 'max(landFo * landW, forest)' : 'forest';
  sh.fragmentShader = `uniform float uNear, uMid; uniform sampler2D tMeadow;${TURF}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  // 衛星影像把山的背光面拍得很黑、田和林拍得很翠；拉近時還要再受一次光，兩者疊起來就是黑坡和螢光綠。
  // 中距離以內把最暗的地方墊起來，綠色收一點彩度並往黃靠；遠景照舊
  if (uMid > .001 && wat < .99) {
    vec3 cm = diffuseColor.rgb; float lm = max(dot(cm, vec3(.2126, .7152, .0722)), .002), gm = smoothstep(.12, .7, (cm.g - max(cm.r, cm.b)) / lm);
    vec3 lift = mix(cm, vec3(lm) * vec3(1.02, 1., .90), smoothstep(-.05, .35, (cm.b - max(cm.r, cm.g)) / lm)) * clamp(sqrt(.062 / lm), 1., 2.4);
    lift = mix(lift, mix(vec3(lm * lift.g / max(cm.g, .001)), lift, .66) * vec3(1.20, 1.05, .80), gm);
    diffuseColor.rgb = mix(cm, lift, uMid * (1. - wat));
  }
  if (uNear > .001 && uSize < 2000.) {
    float nk = uNear * (1. - smoothstep(150., 420., dist)) * (1. - clamp(max(wat, pond), 0., 1.));
    if (nk > .002) {
      vec3 c0 = diffuseColor.rgb; float l0 = max(dot(c0, vec3(.2126, .7152, .0722)), .003), warm;
      vec3 hue = c0 / l0, t = turf(vec2(vW.x, vW.z), vW.y, warm);
      float hard = clamp(foot * 1.5, 0., 1.), field = ${farm};
      float grass = smoothstep(.12, .55, hue.g - min(hue.r, hue.b)) * smoothstep(-.10, .10, hue.g - hue.r) * (1. - hard);
      // 草地：色相往鮮綠帶黃靠，亮度補到日照下的草；保留原來每塊地的深淺差
      vec3 lawn = mix(hue, vec3(.93, 1.10, .40), .66) * mix(l0 * 1.6, .150 + .45 * l0, .85) * t;
      // 樹林底下：不是草坪，是落葉和低矮的地被，暗一點、偏褐
      float litter = smoothstep(.38, .62, .6 * texture2D(tMeadow, vW.xz * .021).r + .4 * texture2D(tMeadow, vW.xz * .083 + .3).g);
      lawn = mix(lawn, mix(vec3(.060, .082, .030), vec3(.098, .080, .050), litter) * mix(vec3(1.), t, .85) * (.8 + 2.2 * l0), .86 * clamp(${wood}, 0., 1.));
      // 田：保留每塊田自己的顏色，補亮並加上作物的細碎明暗
      vec3 crop = mix(hue, hue * vec3(1.02, 1.04, .82), .7) * (.045 + 1.28 * l0) * mix(vec3(1.), t, .62);
      // 土石與鋪面：只補亮和顆粒
      vec3 soil = hue * (.030 + 1.22 * l0) * mix(vec3(1.), vec3(dot(t, vec3(.34))), .42 * (1. - .6 * hard));
      vec3 c = mix(mix(soil, lawn, grass), crop, field * (1. - hard));
      diffuseColor.rgb = mix(c0, c, nk * (1. - smoothstep(.02, .24, hue.b - hue.r)));   // 水田積水的藍面照舊
    }
  }`);
}

export function nearRail(sh) {
  Object.assign(sh.uniforms, { uNear, uNearAt: uAt, tStone: uStone });
  const span = 'uNear * (1. - smoothstep(uNearAt.z - 14., uNearAt.z - 2., distance(NP.xz, uNearAt.xy)))';
  sh.vertexShader = 'uniform float uNear; uniform vec3 uNearAt; varying float vNearK;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec3 NP = (modelMatrix * vec4(position, 1.)).xyz; float ty = mod(vRailTy, 8.); vNearK = ${span};
    // 有碴與整體道床：頂面往下讓出立體枕木和承軌台；板式與膠輪不動；植草軌道抬到軌頂下兩公分
    transformed.y += vNearK * (ty > 4.5 ? .15 : abs(aRail.x) < 1.75 && ty < 1.5 ? -.085 : 0.); }`).replace('uTrackTy > .5 &&', 'max(uTrackTy, uNear) > .5 &&');
  let f = sh.fragmentShader;
  const take = (a, b) => { if (!f.includes(a)) throw Error('近景（軌道）對不上：' + a.slice(0, 50)); f = f.replace(a, b); };
  take('float tieHalf = uHalfGauge + .47,', `vec3 nStone = vec3(0.);
  if (uNear > .001) {
    vec4 s1 = texture2D(tStone, vRail / 1.9), s2 = texture2D(tStone, vRail.yx / 5.3 + .37);
    float vis = uNear * (1. - smoothstep(.03, .30, px));
    vec3 rock = mix(vec3(.155, .138, .115), vec3(.315, .285, .24), s1.b) * mix(.42, 1.04, s1.a) * (.82 + .36 * s2.b);
    rock = mix(rock, rock * vec3(1.06, .86, .68), .55 * (1. - smoothstep(.0, .55, rd)));
    bal = mix(bal, mix(bal * vec3(.70, .655, .58), rock, vis), uNear);
    nStone = vec3(s1.r - .5, 0., s1.g - .5) * .95 * vis;
  }
  float tieHalf = uHalfGauge + .47,`);
  take('float rRough = mix(.95, .32, steel)', `
  // 立體鋼軌和枕木的範圍裡，路面上不再畫一份；枕木邊留一圈接地的暗影
  if (vNearK > .001) {
    float skirt = (1. - smoothstep(.11, .24, tv)) * inTie;
    rc = mix(rc, bal * (1. - .5 * skirt), vNearK); if (mod(vRailTy, 8.) < 1.5 || mod(vRailTy, 8.) > 2.5) steel *= 1. - vNearK;
  }
  float rRough = mix(.95, .32, steel)`);
  // 捷運、高鐵、文湖線、植草輕軌：靠近時換成各自的道床（著色器裡本來就有，原本只在搭乘時開）
  take('if (uTrackTy > .5 && vRailTy > .5) {', `float tyK = max(uTrackTy, uNear); if (tyK > .001 && vRailTy > .5) {
    vec3 rcA = rc; float rrA = rRough, rmA = rMetal;`);
  take('if (tyX > .5 && keep < .5) discard;', 'if (tyX > .5 && keep < .5 && tyK > .5) discard;');
  take('if (ty < 1.5) {', `if (ty > 4.5) {   // 植草軌道：兩根鋼軌各夾在一條混凝土裡，中間和兩側是草
      float warm; vec3 t = turf(vRail, 0., warm);
      c = mix(vec3(.098, .138, .044) * t, vec3(.30, .29, .265) * nz, rBnd(au, hg - .10, hg + .10, max(px, .02)));
    } else if (ty < 1.5) {`);
  take('rMetal = max(steel, gm) * .85;', 'rMetal = max(steel, gm) * .85;\n    rc = mix(rcA, rc, tyK); rRough = mix(rrA, rRough, tyK); rMetal = mix(rmA, rMetal, tyK); if (ty < 4.5) nStone *= 1. - tyK;');
  if (!f.includes('#include <normal_fragment_maps>')) throw Error('近景（軌道法線）對不上');
  f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (uNear > .001) { vec3 up = mat3(viewMatrix) * vec3(0., 1., 0.); normal = normalize(mix(normal, up, uNear) + mat3(viewMatrix) * nStone * (1. - steel)); }');
  Object.assign(sh.uniforms, { tMeadow: uMeadow });
  sh.fragmentShader = 'uniform float uNear; uniform sampler2D tStone, tMeadow; varying float vNearK;' + TURF + '\n' + f;
}

// 斷面沿長度拉成一段：[x, y] 依序一圈，色依面給
function tieShape() {
  const pos = [], col = [], idx = [];
  const box = (x0, x1, y0, y1, z0, z1, top, side, inset = 0) => {
    const o = (a, b, c, d, n) => { const k = pos.length / 3; for (const v of [a, b, c, d]) { pos.push(...v); col.push(...n); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y0, z1], d = [x0, y0, z1], A = [x0 + inset, y1, z0 + inset], B = [x1 - inset, y1, z0 + inset], C = [x1 - inset, y1, z1 - inset], D = [x0 + inset, y1, z1 - inset];
    o(A, D, C, B, top); o(a, A, B, b, side); o(c, C, D, d, side); o(b, B, C, c, side); o(d, D, A, a, side);
  };
  const con = [.40, .38, .34], dark = [.27, .25, .22];
  box(-1.0, -.24, -.14, 0, -.135, .135, con, dark, .022); box(.24, 1.0, -.14, 0, -.135, .135, con, dark, .022); box(-.26, .26, -.14, -.028, -.115, .115, con, dark, .016);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function clipShape() {
  const g = new T.BoxGeometry(.11, .05, .13); g.translate(0, .02, 0); return g;
}
function tuftTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d'), rnd = random(4211);
  for (let i = 0; i < 4; i++) {
    c.save(); c.beginPath(); c.rect(i * 128 + 2, 2, 124, 126); c.clip();
    for (let k = 0; k < 74; k++) {
      const x = i * 128 + 64 + (rnd() - .5) * (i === 3 ? 100 : 74), h = (.36 + .62 * rnd()) * (i === 1 ? 118 : i === 3 ? 62 : 96) * (1.12 - Math.abs(x - i * 128 - 64) / 90), lean = (rnd() - .5) * h * (i === 2 ? 1.1 : .66), w = 2.2 + rnd() * 2.6, lum = 34 + rnd() * 30 + k * .12;
      const g = c.createLinearGradient(0, 128, 0, 128 - h); g.addColorStop(0, `hsl(82 34% ${lum * .42}%)`); g.addColorStop(1, `hsl(${66 + rnd() * 22} 42% ${lum}%)`); c.fillStyle = g;
      c.beginPath(); c.moveTo(x - w, 128); c.quadraticCurveTo(x + lean * .35 - w * .6, 128 - h * .66, x + lean, 128 - h); c.quadraticCurveTo(x + lean * .35 + w * .6, 128 - h * .6, x + w, 128); c.fill();
    }
    c.restore();
  }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function tuftShape() {
  const g = new T.BufferGeometry(), p = [], u = [], n = [], idx = [];
  for (const a of [0, 1.3, 2.5, 3.9, 5.1]) {
    const k = p.length / 3, c = Math.cos(a), q = Math.sin(a), w = .42, lean = .16 + .34 * ((a * 7.3) % 1), y = 1 - lean * .5;
    p.push(c * .05 + q * w, 0, q * .05 - c * w, c * .05 - q * w, 0, q * .05 + c * w, c * lean - q * w, y, q * lean + c * w, c * lean + q * w, y, q * lean - c * w); u.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let i = 0; i < 4; i++) n.push(c * .25, 1, q * .25); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(idx); return g;
}

const SIDE = [2.5, 3.3, 4.6, 6.6, 9.5];        // 軌道旁的草帶：離中心幾公尺
const HEAD = [[-.0325, 0, 1], [.0325, 0, 1], [.036, -.035, .5], [.012, -.05, 0], [.012, -.12, 0], [.07, -.145, 0], [.07, -.16, 0]];

// 車底的影子：太陽投下來的一塊，加上車身貼近地面的暗處
const SHADE = 24, ACROSS = [-1, -.5, 0, .5, 1];
function createTrainShade(uniforms) {
  const g = new T.BufferGeometry(), n = SHADE * ACROSS.length * 2, idx = [];
  for (const [name, w] of [['position', 3], ['aCar', 2], ['aBox', 4]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(n * w), w).setUsage(T.DynamicDrawUsage));
  for (let c = 0; c < SHADE; c++) for (let i = 0; i < ACROSS.length - 1; i++) { const a = c * ACROSS.length * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, uniforms: { ...uniforms, uDay: { value: 1 } },
    vertexShader: `attribute vec2 aCar; attribute vec4 aBox; varying vec2 vCar; varying vec4 vBox; void main() { vCar = aCar; vBox = aBox; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uNear, uDay; varying vec2 vCar; varying vec4 vBox;
void main() {
  // 車身的底面沿影子方向掃過去，這一點被蓋到的那一段有多長；越往車頂，車頭的斜面縮得越多
  vec2 h = vBox.xy, o = vBox.zw, taper = vec2(min(2.9, h.x * .29), .16); float lo = 0., hi = 1.;
  for (int i = 0; i < 2; i++) for (int e = -1; e < 2; e += 2) {
    float sg = float(e), c = i == 0 ? taper.x - sg * o.x : taper.y - sg * o.y, d = i == 0 ? h.x - sg * vCar.x : h.y - sg * vCar.y;
    if (abs(c) < .02) c = .02;
    if (c > 0.) hi = min(hi, d / c); else lo = max(lo, d / c);
  }
  float over = hi - lo, direct = smoothstep(0., .34, over * length(o));
  vec2 d = max(abs(vCar) - h + .25, 0.); float under = 1. - smoothstep(0., .95, length(d));
  gl_FragColor = vec4(.012, .014, .020, uNear * max(direct * .70 * uDay, under * mix(.42, .66, uDay)));
}` }));
  m.frustumCulled = false; m.renderOrder = 3; m.name = 'land-near-train-shade'; return m;
}

export function createNear(api, { coarse = false, poses, onChange } = {}) {
  const { scene, renderer } = api, RANGE = coarse ? 75 : 130, R2 = RANGE * RANGE, group = new T.Group(), roads = new Map(), stat = { ms: 0, builds: 0, ties: 0, tufts: 0 };
  group.name = 'land-near'; group.visible = false; scene.add(group);
  const steel = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .35, envMapIntensity: .4, side: T.DoubleSide });
  const tieMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0 });
  const clipMat = new T.MeshStandardMaterial({ color: 0x3a2f28, roughness: .8, metalness: .2 });
  const MAX = coarse ? 1100 : 2600, GRASS = coarse ? 2400 : 9000;
  const ties = new T.InstancedMesh(tieShape(), tieMat, MAX), clips = new T.InstancedMesh(clipShape(), clipMat, MAX * 4);
  const tuftMat = new T.MeshStandardMaterial({ alphaTest: .42, side: T.DoubleSide, roughness: 1, metalness: 0 });
  tuftMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = tuftMat.time;
    sh.vertexShader = 'attribute float aLook; uniform float uTime;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2((uv.x * .97 + .015 + floor(aLook)) * .25, uv.y);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec4 at = instanceMatrix[3]; transformed.xz += position.y * .10 * vec2(sin(uTime * 1.7 + at.x * .7 + at.z * .4), cos(uTime * 1.3 + at.x * .3)); }');
    // 草葉正反面都用朝上的法線，亮度才會跟腳下的草地一致
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };
  tuftMat.time = { value: 0 };
  const BUSH = coarse ? 60 : 220, bushMat = new T.MeshStandardMaterial({ alphaTest: .45, side: T.DoubleSide, vertexColors: true, roughness: 1, metalness: 0 });
  bushMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
  let bushes = null;
  const tufts = new T.InstancedMesh(tuftShape(), tuftMat, GRASS), look = new T.InstancedBufferAttribute(new Float32Array(GRASS), 1); tufts.geometry.setAttribute('aLook', look);
  for (const m of [ties, tufts]) { m.setColorAt(0, new T.Color(1, 1, 1)); m.count = 0; } clips.count = 0;
  const verge = new T.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -5 });
  verge.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tMeadow: uMeadow, tStone: uStone, uNear });
    sh.vertexShader = 'attribute vec2 aSide; varying vec2 vSide; varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSide = aSide; vAt = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = `uniform float uNear; uniform sampler2D tMeadow, tStone; varying vec2 vSide; varying vec3 vAt;${TURF}\n` + sh.fragmentShader.replace('#include <color_fragment>', `
      float warm; vec3 t = turf(vAt.xz, vAt.y, warm); vec4 st = texture2D(tStone, vSide / 2.3);
      float wob = texture2D(tMeadow, vSide.yx * .031).r - .5, u = vSide.x + wob * 2.4;
      vec3 lawn = vec3(.150, .178, .062) * t, grit = mix(vec3(.15, .132, .105), vec3(.29, .26, .215), st.b) * mix(.5, 1., st.a);
      float mid = smoothstep(.2, .8, vColor.g), dirt = max(mid, 1. - smoothstep(2.7, 3.9, u + (t.g - 1.) * .5));
      diffuseColor.rgb = mix(lawn, grit, dirt);
      diffuseColor.a = uNear * max(mid, 1. - smoothstep(5.2, 9.2, u + (t.g - 1.) * 1.6)) * smoothstep(0., 1., vColor.r);`);
  };
  let sun = null, sky = null, rails = null, beds = null, strips = null, anchor = [0, 0], built = null, k = 0, mid = 0, ready = false, count = 0, level = 1, reach = RANGE, job = null;
  ties.frustumCulled = clips.frustumCulled = tufts.frustumCulled = false; ties.receiveShadow = clips.receiveShadow = tufts.receiveShadow = true;
  const shade = createTrainShade({ uNear }), sunAt = new T.Vector3(), sunTo = new T.Vector3(); group.add(shade);
  function trainShade() {
    sun ||= scene.children.find(o => o.isDirectionalLight);
    const list = poses?.() || [], P = shade.geometry.attributes, y = sun ? sunAt.copy(sun.position).sub(sunTo.copy(sun.target.position)).normalize().y : 1; let c = 0;
    shade.material.uniforms.uDay.value = Math.min(1, (sun?.intensity || 0) / 2.5) * ramp(.03, .16, y);
    const k = 3.0 / Math.max(.32, y), sx = -sunAt.x * k, sn = sunAt.z * k;      // 影子往東、往北各移多少（車頂比地面高 3 公尺出頭）
    for (const t of list) for (const car of t.cars || []) {
      if (c >= SHADE || car.underground || !(t.displayScale < 1.5)) continue;
      const [E, N] = toTM2(car.coordinate[0], car.coordinate[1]), x = E - anchor[0], n = N - anchor[1]; if (x * x + n * n > R2) continue;
      const hl = (car.lengthM || 20) / 2, hw = (t.widthM || 2.84) / 2, ux = Math.cos(car.angle), un = Math.sin(car.angle), ol = sx * ux + sn * un, ow = -sx * un + sn * ux;
      const top = car.height + .02, wl = hl + Math.abs(ol) + 1, wide = hw + Math.abs(ow) + 1;
      ACROSS.forEach((f, i) => { for (let e = 0; e < 2; e++) {
        const l = (e ? 1 : -1) * wl, w = f * wide, q = (c * ACROSS.length + i) * 2 + e, px = x + ux * l - un * w, pn = n + un * l + ux * w;
        const g = Math.abs(w) > 2.1 ? api.groundAt(anchor[0] + px, anchor[1] + pn) : NaN, h = Number.isFinite(g) && g > top - 4 ? Math.min(top - .1, g + .12) : top - .1;
        P.position.setXYZ(q, px, h, -pn); P.aCar.setXY(q, l, w); P.aBox.setXYZW(q, hl, hw, ol, ow);
      } });
      c++;
    }
    shade.visible = c > 0; shade.geometry.setDrawRange(0, c * (ACROSS.length - 1) * 6); for (const a of Object.values(P)) a.needsUpdate = true; stat.cars = c;
  }
  group.add(ties, clips, tufts);
  const M = new T.Matrix4(), B = { ties: new Float32Array(MAX * 16), tieC: new Float32Array(MAX * 3), clips: new Float32Array(MAX * 64), tufts: new Float32Array(GRASS * 16), tuftC: new Float32Array(GRASS * 3), look: new Float32Array(GRASS), bushes: new Float32Array(BUSH * 16), bushC: new Float32Array(BUSH * 3) };

  // 路面上不長草：道路中心線照寬度掃成 4 公尺格
  function roadGrid(t) {
    let r = roads.get(t.id); if (r) return r;
    r = { cells: null }; roads.set(t.id, r);
    fetch(api.tileUrl(t.id) + 'roads.json').then(x => x.ok ? x.json() : null).then(j => {
      const s = new Set();
      for (const q of j?.roads || []) { if (!q.pts) continue; const half = (q.w || 6) / 2 + 1; for (let i = 1; i < q.pts.length; i++) { const [ax, ay] = q.pts[i - 1], [bx, by] = q.pts[i], L = Math.hypot(bx - ax, by - ay), m = Math.max(1, Math.ceil(L / 1.5)); for (let a = 0; a <= m; a++) { const x = ax + (bx - ax) * a / m, y = ay + (by - ay) * a / m; for (let v = -half; v <= half; v += 1.5) for (let w = -half; w <= half; w += 1.5) if (v * v + w * w <= half * half) s.add((Math.floor((x + v) / 1.5) + 60) * 2048 + Math.floor((y + w) / 1.5) + 60); } } }
      r.cells = s; built = null; onChange?.();
    }).catch(() => { r.cells = new Set(); });
    return r;
  }
  // 圖磚遮罩：R＝建物腳印、G＝池塘、B＝海與河。水裡和房子裡不長草
  const masks = new WeakMap();
  function maskOf(t) {
    const x = t.textures?.[1], im = x?.image; if (!im?.width) return null;
    let m = masks.get(x); if (m) return m;
    if (im.data) m = { d: im.data, w: im.width, h: im.height, c: im.data.length / im.width / im.height, up: false };
    else { const cv = new OffscreenCanvas(im.width, im.height), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); m = { d: g.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height, c: 4, up: true }; }
    masks.set(x, m); return m;
  }
  const wet = (t, x, y) => {
    const m = maskOf(t); if (!m) return false;
    const i = Math.max(0, Math.min(m.w - 1, x / api.TILE_M * m.w | 0)), v = Math.max(0, Math.min(m.h - 1, y / api.TILE_M * m.h | 0)), o = ((m.up ? m.h - 1 - v : v) * m.w + i) * m.c;
    return m.d[o] > 110 || m.c > 1 && m.d[o + 1] > 60 || m.c > 2 && m.d[o + 2] > 124;
  };
  const onRoad = (t, x, y) => wet(t, x, y) || roadAt(t, x, y);
  const roadAt = (t, x, y) => { const c = t && roads.get(t.id)?.cells; return !c || c.has((Math.floor(x / 1.5) + 60) * 2048 + Math.floor(y / 1.5) + 60); };

  // 斷面沿股道拉成一條：off＝離中心多遠，prof＝[x, y, 色, 法線 x, 法線 y] 依序一圈
  const RAIL = HEAD.concat(HEAD.slice().reverse().map(([x, y, t]) => [-x, y, t])).map(([x, y, top]) => { const nx = top === 1 ? 0 : Math.sign(x), ny = top === 1 ? 1 : .35, l = Math.hypot(nx, ny); return [x, y, top === 1 ? [.52, .505, .48] : top === .5 ? [.30, .24, .19] : [.17, .105, .068], nx / l, ny / l]; });
  const RUST = RAIL.map(q => [q[0], q[1], q[1] === 0 ? [.27, .20, .15] : q[2], q[3], q[4]]);
  const slab = (w, y0, y1, top, side) => [[-w, y0, side, -1, .1], [-w, y1, side, -1, .1], [-w, y1, top, 0, 1], [w, y1, top, 0, 1], [w, y1, side, 1, .1], [w, y0, side, 1, .1]];
  const PLINTH = slab(.22, -.30, -.162, [.40, .365, .325], [.30, .27, .24]), PAD = slab(.28, -.20, 0, [.50, .485, .455], [.34, .33, .31]), PADS = slab(.28, -.20, 0, [.42, .43, .435], [.30, .30, .30]), GUIDE = slab(.055, .02, .24, [.33, .33, .34], [.24, .24, .25]);
  function sweep(out, pts, off, prof, r2) {
    const n = prof.length; let prev = -1;
    for (const q of pts) {
      if (q[0] * q[0] + q[1] * q[1] > r2) { prev = -1; continue; }
      const k0 = out.p.length / 3;
      for (const [x, y, c, nx, ny] of prof) { const u = off + x; out.p.push(q[0] + q[5] * u, q[2] + y, -(q[1] - q[4] * u)); out.n.push(q[5] * nx, ny, q[4] * nx); out.c.push(c[0], c[1], c[2]); }
      if (prev >= 0) for (let h = 0; h < n; h++) { const a = prev + h, b = prev + (h + 1) % n, c = k0 + h, d = k0 + (h + 1) % n; out.i.push(a, c, b, b, c, d); }
      prev = k0;
    }
  }
  const bin = () => ({ p: [], n: [], c: [], i: [] });

  // 一次重排分好幾格做：每格最多用 SLICE 毫秒，全部算好才一起換上，跟車時不會每 26 公尺頓一下
  const SLICE = coarse ? 3 : 5;
  let until = 0;
  function* build(e, n) {
    const t0 = performance.now(), size = api.TILE_M; let worst = 0, mark = t0;
    const due = () => performance.now() > until, pause = () => { worst = Math.max(worst, performance.now() - mark); }, back = () => { mark = performance.now(); };
    let nt = 0, nc = 0, ng = 0, nb = 0; const iron = bin(), stone = bin(), sp = [], sc = [], ss = [], si = [];
    const GN = Math.round(GRASS * level), BN = Math.round(BUSH * level);
    const near = [...api.tiles.values()].filter(t => t.tw2Tracks && e > t.e0 - RANGE && e < t.e0 + size + RANGE && n > t.n0 - RANGE && n < t.n0 + size + RANGE);
    for (const t of near) roadGrid(t);
    let line = [];
    for (const t of near) for (const tr of t.tw2Tracks) {
      if (tr.kind === 2 || tr.p.length < 8) continue;
      const p = tr.p, m = p.length / 4, pts = []; let near2 = 1e9;
      for (let i = 0; i < m; i++) { const a = i ? i - 1 : i, b = i < m - 1 ? i + 1 : i; let dx = p[b * 4] - p[a * 4], dy = p[b * 4 + 1] - p[a * 4 + 1]; const l = Math.hypot(dx, dy) || 1, x = t.e0 + p[i * 4] - e, y = t.n0 + p[i * 4 + 1] - n; near2 = Math.min(near2, x * x + y * y); pts.push([x, y, p[i * 4 + 2], p[i * 4 + 3], dx / l, dy / l]); }
      if (near2 > (RANGE + 60) ** 2) continue;
      const L = { t, tr, pts, half: tr.gauge / 2000, look: tr.look || 0, yard: tr.service === 'yard', near2 };
      L.seg = pts.slice(1).map((q, i) => [pts[i][0], pts[i][1], q[0], q[1]]).filter(q => Math.min(q[0] * q[0] + q[1] * q[1], q[2] * q[2] + q[3] * q[3]) < (RANGE + 40) ** 2);
      if (L.seg.length) line.push(L);
    }
    line.sort((a, b) => a.near2 - b.near2);
    if (!level) line = [];   // 最低一級：只留地面與軌道的著色
    // 機廠和大站股道多：枕木數量固定，超過就縮小立體軌道的範圍，範圍外照舊用路面上畫的
    let R = level ? RANGE : 0;
    for (; R > 40; R *= .85) { let len = 0; for (const L of line) if (L.look !== 2 && L.look !== 4 && L.look !== 5) for (const q of L.seg) if (Math.min(q[0] * q[0] + q[1] * q[1], q[2] * q[2] + q[3] * q[3]) < R * R) len += Math.hypot(q[2] - q[0], q[3] - q[1]); if (len / .6 < MAX * level) break; }
    const r2 = (R + 12) ** 2, R3 = R * R;
    // 每條股道經過的格子（4 公尺一格），找「旁邊有沒有別條股道」時只看附近
    const cells = new Map(), key = (x, y) => (Math.floor(x / 8) + 64) * 256 + Math.floor(y / 8) + 64;
    line.forEach((L, li) => { for (const q of L.seg) { const l = Math.hypot(q[2] - q[0], q[3] - q[1]), m = Math.max(1, Math.ceil(l / 3)); let last = -1; for (let a = 0; a <= m; a++) { const x = q[0] + (q[2] - q[0]) * a / m, y = q[1] + (q[3] - q[1]) * a / m; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const k = key(x + u * 5, y + v * 5); if (k === last) continue; last = k; let c = cells.get(k); if (!c) cells.set(k, c = []); if (c.at(-1)?.[1] !== q) c.push([li, q]); } } } });
    const clear = (x, y, self, r) => {
      const c = cells.get(key(x, y)); if (!c) return true;
      for (const [li, [ax, ay, bx, by]] of c) if (line[li] !== self) {
        const vx = bx - ax, vy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1))), dx = ax + vx * k - x, dy = ay + vy * k - y;
        if (dx * dx + dy * dy < r * r) return false;
      }
      return true;
    };
    for (const L of line) {
      const { pts, half, tr, t, look: kind } = L, s0 = Math.floor(pts[0][3] / 600) * 600, tyre = kind === 2 || kind === 4;
      if (tyre) for (const sg of [-1, 1]) { sweep(stone, pts, sg * half, kind === 4 ? PADS : PAD, r2); sweep(iron, pts, sg * 1.45, GUIDE, r2); }
      else for (const sg of [-1, 1]) { sweep(iron, pts, sg * (half + .0325), L.yard ? RUST : RAIL, r2); if (kind === 1) sweep(stone, pts, sg * half, PLINTH, r2); }
      // 植草軌道穿過馬路：那一段鋪平，不長草（鋼軌留在路面上）
      if (kind === 5) for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(l / 1.5); if (Math.min(a[0] * a[0] + a[1] * a[1], b[0] * b[0] + b[1] * b[1]) > r2) continue;
        for (let j = 0; j < m; j++) {
          const f = (j + .5) / m, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; if (!roads.get(t.id)?.cells || !roadAt(t, e + x - t.e0, n + y - t.n0)) continue;
          const k0 = stone.p.length / 3;
          for (const g of [j / m, (j + 1) / m]) for (const u of [-1.8, 1.8]) { const px = a[0] + (b[0] - a[0]) * g, py = a[1] + (b[1] - a[1]) * g; stone.p.push(px + b[5] * u, a[2] + (b[2] - a[2]) * g - .012, -(py - b[4] * u)); stone.n.push(0, 1, 0); stone.c.push(.155, .155, .16); }
          stone.i.push(k0, k0 + 1, k0 + 2, k0 + 1, k0 + 3, k0 + 2);
        }
      }
      if (due()) { pause(); yield; back(); }
      const step = kind === 3 ? .65 : .6, wide = (half + .47) / 1.0035;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], ds = b[3] - a[3]; if (!ds) continue;
        if (Math.min(a[0] * a[0] + a[1] * a[1], b[0] * b[0] + b[1] * b[1]) > (RANGE + 40) ** 2) continue;
        if (due()) { pause(); yield; back(); }
        const lo = Math.min(a[3], b[3]), hi = Math.max(a[3], b[3]);
        // 枕木與扣件：跟路面上原本畫的那排同一個相位
        if (!tyre && kind !== 5) for (let q = Math.ceil((lo - s0 - step / 2) / step); ; q++) {
          const s = s0 + step * (q + .5); if (s >= hi) break; if (nt >= MAX) break;
          const f = (s - a[3]) / ds, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; if (x * x + y * y > R3) continue;
          let dx = a[4] + (b[4] - a[4]) * f, dy = a[5] + (b[5] - a[5]) * f; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
          const z = a[2] + (b[2] - a[2]) * f - .162;
          // 橫向＝(dy,-dx)、沿線＝(dx,dy)；場景座標 x＝東、y＝高、z＝−北
          M.set(dy, 0, -dx, x, 0, 1, 0, z, dx, 0, dy, -y, 0, 0, 0, 1);
          if (kind === 0) { M.elements[0] *= wide; M.elements[2] *= wide; M.toArray(B.ties, nt * 16); M.elements[0] = dy; M.elements[2] = dx; const v = .82 + .34 * hash(q, i, 7); B.tieC[nt * 3] = v; B.tieC[nt * 3 + 1] = v * .985; B.tieC[nt++ * 3 + 2] = v * .96; }
          if (nc < MAX * 4 - 4 && (!coarse || x * x + y * y < 1600)) for (const u of [-half - .125, -half + .06, half - .06, half + .125]) { M.elements[12] = x + dy * u; M.elements[14] = -y + dx * u; M.toArray(B.clips, nc++ * 16); }
        }
        if (tr.kind !== 0 || kind === 5) continue;
        // 路肩草帶與草叢
        const steps = Math.max(1, Math.ceil(Math.abs(ds) / 5));
        for (const sg of [-1, 1]) {
          let prev = -1;
          for (let j = 0; j <= steps; j++) {
            const f = j / steps, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, ux = b[5] * f + a[5] * (1 - f), uy = -(b[4] * f + a[4] * (1 - f)), s = a[3] + ds * f, k0 = sp.length / 3, fade = 1 - ramp(RANGE - 34, RANGE, Math.hypot(x, y));
            for (const u of SIDE) { const px = x + ux * u * sg, py = y + uy * u * sg, g = api.groundAt(e + px, n + py), road = onRoad(t, e + px - t.e0, n + py - t.n0) ? 0 : 1, mid = clear(px, py, L, 3.9) ? 0 : 1, y0 = (Number.isFinite(g) ? g : a[2] - .7) + .03; sp.push(px, mid ? Math.max(y0, a[2] + (b[2] - a[2]) * f - .56) : y0, -py); sc.push(fade * road, mid, 0); ss.push(u, s); }
            if (prev >= 0) for (let h = 0; h < SIDE.length - 1; h++) si.push(prev + h, prev + h + 1, k0 + h, k0 + h, prev + h + 1, k0 + h + 1);
            prev = k0;
          }
          for (let j = 0; j < Math.abs(ds) / 7 && nb < BN; j++) {
            const id = Math.round(a[3] * 8), f = hash(id, j, 211 + sg), u = 5.4 + 5.5 * hash(id, j, 223 + sg), x = a[0] + (b[0] - a[0]) * f + b[5] * u * sg, y = a[1] + (b[1] - a[1]) * f - b[4] * u * sg;
            // 灌木成群：一段有、一段沒有
            if (hash(Math.floor((a[3] + ds * f) / 26), sg, 239) < .56 || x * x + y * y > R2 * .8) continue;
            if (onRoad(t, e + x - t.e0, n + y - t.n0) || !clear(x, y, L, 5)) continue;
            const g = api.groundAt(e + x, n + y); if (!(g > a[2] - 3.2 && g < a[2] + 3)) continue;
            const w = .62 + .75 * hash(id, j, 241), h = w * (.62 + .3 * hash(id, j, 251)), an = 6.283 * hash(id, j, 257), c = Math.cos(an) * w, sn = Math.sin(an) * w, v = .8 + .5 * hash(id, j, 263);
            M.set(c, 0, sn, x, 0, h, 0, g - .42 * h, -sn, 0, c, -y, 0, 0, 0, 1).toArray(B.bushes, nb * 16); B.bushC[nb * 3] = .105 * v; B.bushC[nb * 3 + 1] = .175 * v; B.bushC[nb++ * 3 + 2] = .040 * v;
          }
          const count = Math.abs(ds) * (coarse ? 3 : 10) * level;
          for (let j = 0; j < count && ng < GN; j++) {
            if (!(j & 31) && due()) { pause(); yield; back(); }
            const id = Math.round(a[3] * 8), f = hash(id, j, 11 + sg), r = hash(id, j, 23 + sg), u = 3.15 + 6.2 * r * r + 1.2 * hash(id, j, 37), x = a[0] + (b[0] - a[0]) * f + b[5] * u * sg, y = a[1] + (b[1] - a[1]) * f - b[4] * u * sg, d2 = x * x + y * y; if (d2 > R2 * .72) continue;
            if (onRoad(t, e + x - t.e0, n + y - t.n0) || !clear(x, y, L, 2.9)) continue;
            const g = api.groundAt(e + x, n + y); if (!(g > a[2] - 3.2 && g < a[2] + 3)) continue;
            const big = hash(id, j, 51), w = (.34 + .46 * big * big) * (1 - .8 * ramp(R2 * .4, R2 * .72, d2)), h = w * (.5 + .55 * hash(id, j, 61)), an = 6.283 * hash(id, j, 71), c = Math.cos(an) * w, sn = Math.sin(an) * w;
            M.set(c, 0, sn, x, 0, h, 0, g - .03, -sn, 0, c, -y, 0, 0, 0, 1).toArray(B.tufts, ng * 16);
            const dry = hash(id, j, 81), v = .50 + .32 * hash(id, j, 91); B.tuftC[ng * 3] = v * (.95 + .50 * dry); B.tuftC[ng * 3 + 1] = v * (1.0 + .08 * dry); B.tuftC[ng * 3 + 2] = v * (.74 - .1 * dry); B.look[ng++] = Math.floor(hash(id, j, 101) * 4);
          }
        }
      }
    }
    if (due()) { pause(); yield; back(); }
    // 全部算好，一次換上
    anchor = [e, n]; reach = R;
    for (const [mesh, c, m, tint] of [[ties, nt, B.ties, B.tieC], [clips, nc, B.clips], [tufts, ng, B.tufts, B.tuftC], [bushes, nb, B.bushes, B.bushC]]) {
      mesh.count = c; mesh.visible = c > 0; if (!c) continue;
      const put = (at, from, w) => { at.array.set(from.subarray(0, c * w)); at.clearUpdateRanges(); at.addUpdateRange(0, c * w); at.needsUpdate = true; };
      put(mesh.instanceMatrix, m, 16); if (tint) put(mesh.instanceColor, tint, 3); if (mesh === tufts) put(look, B.look, 1);
    }
    const swap = (old, mat, set) => { if (old) { group.remove(old); old.geometry.dispose(); } const g = new T.BufferGeometry(); for (const [name, arr, w] of set.a) g.setAttribute(name, new T.Float32BufferAttribute(arr, w)); g.setIndex(set.i); if (set.n) g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.visible = set.i.length > 0; group.add(m); return m; };
    const mesh = (old, mat, o) => swap(old, mat, { a: [['position', o.p, 3], ['normal', o.n, 3], ['color', o.c, 3]], i: o.i });
    rails = mesh(rails, steel, iron); beds = mesh(beds, tieMat, stone);
    strips = swap(strips, verge, { a: [['position', sp, 3], ['color', sc, 3], ['aSide', ss, 2]], i: si, n: true }); strips.renderOrder = 1;
    pause(); stat.ms = +(performance.now() - t0).toFixed(1); stat.worst = +worst.toFixed(1); stat.builds++; stat.lines = line.length; stat.reach = Math.round(R); stat.ties = nt; stat.clips = nc; stat.tufts = ng; stat.bushes = nb;
  }

  return {
    stat, get k() { return k; },
    update(e, n, dist) {
      mid = 1 - ramp(900, 3600, dist); k = 1 - ramp(FULL, FAR, dist); uNear.value = k; uMid.value = mid; globalThis.railIslandNear = k; group.visible = k > .02;
      if (k <= 0) return;
      if (!ready) { ready = true; uMeadow.value = meadow(); uStone.value = stones(); tuftMat.map = tuftTexture(); tuftMat.needsUpdate = true;
        const leaf = sprays(); leaf.anisotropy = 4; bushMat.map = leaf; bushes = new T.InstancedMesh(treeShape(2, 1), bushMat, BUSH); bushes.setColorAt(0, new T.Color(1, 1, 1)); bushes.count = 0; bushes.frustumCulled = false; bushes.receiveShadow = true; group.add(bushes); }
      if (!group.visible) return;
      let c = 0; for (const t of api.tiles.values()) if (t.tw2Tracks && t.h) c++;
      if (!built || c !== count || Math.hypot(e - built[0], n - built[1]) > (coarse ? 24 : 26)) { count = c; built = [e, n]; job = build(e, n); }
      if (job) { until = performance.now() + SLICE; if (job.next().done) job = null; onChange?.(); }
      group.position.set(anchor[0] - api.origin.e, 0, -(anchor[1] - api.origin.n));
      uAt.value.set(group.position.x, group.position.z, stat.builds ? reach : 0); tuftMat.time.value = performance.now() / 1000;
      trainShade();
    },
    // 靠近時整張畫面稍微提亮、暗部補天光；只包住這一格，畫完就還原
    draw(fn) {
      if (k <= 0 && mid <= 0) return fn();
      sun ||= scene.children.find(o => o.isDirectionalLight); sky ||= scene.children.find(o => o.isHemisphereLight);
      // 中、近距離背光的山坡和影子補天光；晨昏太陽貼著地平線時再多補一點。遠景（鏡頭離地面 3.6 公里以上）不動
      const day = Math.min(1, (sun?.intensity || 0) / 3), low = sun?.userData.twilight || 0, x = renderer.toneMappingExposure, h = sky?.intensity;
      renderer.toneMappingExposure = x * (1 + (.16 * k + .05 * mid) * day + .22 * mid * low); if (sky) sky.intensity = h * (1 + (1.3 * k + 2.2 * mid) * day) + .42 * mid * low;
      try { return fn(); } finally { renderer.toneMappingExposure = x; if (sky) sky.intensity = h; }
    },
    refresh() { built = null; },
    // 裝置吃緊時減量：草、灌木與立體軌道的範圍一起縮
    setLevel(v) { if (v === level) return; level = v; built = null; },
  };
}
