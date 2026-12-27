// 聖誕老人視角的前景：兩頭麋鹿、雪橇前緣、握韁繩的手與雪。局部前方為 -Z，單位公尺，原點在軌面。
// 腿每格依步態重算，蹄踩在地面上，身體跟著起伏。光線取場景當下的天光與日光，夜裡由提燈照亮。
const TAU = Math.PI * 2, LEAD = 5.95, SIDE = .57, PIVOT = 1.28;
const FUR = 0x9c6135, BACK = 0x6f4124, PALE = 0xe9d6b4, SHANK = 0x5d3822, HOOF = 0x2c211c, NOSE = 0x3a2620, ANTLER = 0xd9c094;
const RED = 0xc8322c, WINE = 0x8e2420, GOLD = 0xdca945, BRASS = 0xb98232, IVORY = 0xf6efe0, PINE = 0x2f6b45, PINE_DARK = 0x1f4b32, LEATHER = 0x7c2a22, GLOW = 0xffc36b;
// 材質四個數：光澤、金屬、毛皮、自發光
const FURRY = [.1, 0, 1, 0], CLOTH = [.18, 0, .35, 0], LACQUER = [.72, 0, 0, 0], METAL = [.8, 1, 0, 0], HORN = [.4, 0, 0, 0], LIT = [0, 0, 0, 1];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lin = hex => [16, 8, 0].map(s => { const x = (hex >> s & 255) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; });
const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], clamp(t)));
const C = Object.fromEntries(Object.entries({FUR, BACK, PALE, SHANK, HOOF, NOSE, ANTLER, RED}).map(([k, v]) => [k, lin(v)]));

const VERTEX = `
attribute vec3 tint; attribute vec4 finish;
varying vec3 vN, vP, vL, vTint; varying vec4 vF;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.);
  vN = mat3(modelMatrix) * normal; vP = p.xyz; vL = position; vTint = tint; vF = finish;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FRAGMENT = `
uniform vec3 sky, ground, sun, sunDir, lamp, lampA, lampB;
varying vec3 vN, vP, vL, vTint; varying vec4 vF;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 lit(vec3 at, vec3 n, float soft) {
  vec3 d = at - vP; float r = dot(d, d);
  return lamp * max((dot(n, d) / sqrt(r) + soft) / (1. + soft), 0.) / (.5 + .3 * r);
}
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  if (dot(n, v) < 0. && !gl_FrontFacing) n = -n;
  float gloss = vF.x, metal = vF.y, fur = vF.z, soft = .3 * fur;
  vec3 tint = vTint;
  if (fur > 0.) tint *= 1. + fur * (.34 * noise(vL * vec3(46., 30., 11.)) + .12 * noise(vL * vec3(9., 7., 5.)) - .23);
  vec3 fill = mix(ground, sky, n.y * .5 + .5);
  vec3 light = fill + sun * max((dot(n, sunDir) + soft) / (1. + soft), 0.) + lit(lampA, n, soft) + lit(lampB, n, soft);
  vec3 r = reflect(-v, n), h = normalize(v + sunDir);
  vec3 mirror = mix(ground * .35, sky * 1.35, smoothstep(-.2, .55, r.y)) + lamp * .1;
  float edge = pow(1. - max(dot(n, v), 0.), 4.);
  vec3 color = mix(tint * light, tint * (mirror + light * .3), metal);
  color += mirror * (1. - metal) * gloss * (.05 + .5 * edge);
  color += sun * pow(max(dot(n, h), 0.), mix(12., 90., gloss)) * gloss * gloss * mix(vec3(.55), tint * 2., metal);
  color += fur * edge * fill * .35;
  color = mix(color, vTint * 1.5, vF.w);
  gl_FragColor = vec4(color, 1.);
  #include <colorspace_fragment>
}`;

export function buildSleigh(T, {flakes = 1800} = {}) {
  const V = (...p) => new T.Vector3(...p), group = new T.Group(), uniforms = {};
  for (const k of ['sky', 'ground', 'sun', 'sunDir', 'lamp', 'lampA', 'lampB']) uniforms[k] = {value: V(1, 1, 1)};
  const paint = new T.ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: T.DoubleSide, toneMapped: false, fog: false});
  group.name = 'sleigh';

  // ── 零件：都併進同一個網格 ──
  function shape() {
    const pos = [], nor = [], tint = [], fin = [], idx = [];
    const kit = {
      add(g, color, finish) {
        const base = pos.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal'), c = typeof color === 'number' ? lin(color) : color;
        for (let i = 0; i < p.count; i++) {
          const a = [p.getX(i), p.getY(i), p.getZ(i)], b = [n.getX(i), n.getY(i), n.getZ(i)];
          pos.push(...a); nor.push(...b); tint.push(...(typeof c === 'function' ? c(a, b) : c)); fin.push(...finish);
        }
        if (g.index) for (const i of g.index.array) idx.push(base + i); else for (let i = 0; i < p.count; i++) idx.push(base + i);
        g.dispose(); return kit;
      },
      // 一圈一圈串成的管：rings 每項 [x, y, z, 左右半徑, 上半徑, 下半徑, 前傾角]
      loft(rings, color, finish, n = 18) {
        const p = [], id = [];
        rings.forEach(([x, y, z, rx, up, down = up, tilt = 0], i) => {
          for (let k = 0; k < n; k++) { const a = k / n * TAU, s = Math.sin(a), h = s * (s > 0 ? up : down); p.push(x + Math.cos(a) * rx, y + h * Math.cos(tilt), z + h * Math.sin(tilt)); }
          if (i) for (let k = 0; k < n; k++) { const a = (i - 1) * n + k, b = (i - 1) * n + (k + 1) % n; id.push(a, b, a + n, b, b + n, a + n); }
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals();
        // 圈的排列方向不一定，法線一律朝外
        const N = g.getAttribute('normal'), m = (rings.length >> 1) * n, [cx, cy, cz] = rings[rings.length >> 1];
        if ((p[m * 3] - cx) * N.getX(m) + (p[m * 3 + 1] - cy) * N.getY(m) + (p[m * 3 + 2] - cz) * N.getZ(m) < 0) for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
        return kit.add(g, color, finish);
      },
      tube(path, r, color, finish, {n = 16, seg = 7, taper = null} = {}) {
        const curve = new T.CatmullRomCurve3(path.map(p => V(...p))), g = new T.TubeGeometry(curve, n, 1, seg, false), p = g.getAttribute('position'), at = V();
        for (let i = 0; i < p.count; i++) { const u = Math.floor(i / (seg + 1)) / n, k = taper ? mix(r, taper, u) : r; curve.getPointAt(u, at); p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k); }
        return kit.add(g, color, finish);
      },
      ball(at, r, color, finish, turn = [0, 0, 0], seg = [12, 8]) {
        const s = Array.isArray(r) ? r : [r, r, r];
        return kit.add(new T.SphereGeometry(1, ...seg).applyMatrix4(new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), V(...s))), color, finish);
      },
      bell(at, r) { kit.ball(at, r, GOLD, METAL, [0, 0, 0], [10, 7]); return kit.ball([at[0], at[1] - r * .75, at[2]], [r * .55, r * .18, r * .55], BRASS, METAL, [0, 0, 0], [8, 5]); },
      mesh(name, parent) {
        const g = new T.BufferGeometry();
        for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['tint', tint, 3], ['finish', fin, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
        g.setIndex(idx); const m = new T.Mesh(g, paint); m.name = name; m.frustumCulled = false; parent?.add(m); return m;
      }
    };
    return kit;
  }
  // 每格重算的管子：set(i, 中心, 前後方向, 左右半徑, 前後半徑)
  function flexible(tubes, n) {
    const total = tubes.reduce((a, t) => a + t.rings, 0) * n, pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), tint = [], fin = [], idx = [];
    let start = 0;
    const list = tubes.map(({rings, color, finish}) => {
      const from = start; start += rings * n;
      for (let i = 0; i < rings; i++) for (let k = 0; k < n; k++) {
        tint.push(...color(i, k / n * TAU)); fin.push(...finish(i));
        if (i) { const a = from + (i - 1) * n + k, b = from + (i - 1) * n + (k + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
      }
      return (i, x, y, z, ux, uy, uz, wx, wy, wz, ru, rw) => {
        for (let k = 0, j = (from + i * n) * 3; k < n; k++, j += 3) {
          const c = COS[n][k], s = SIN[n][k];
          pos[j] = x + ux * c * ru + wx * s * rw; pos[j + 1] = y + uy * c * ru + wy * s * rw; pos[j + 2] = z + uz * c * ru + wz * s * rw;
          const a = c / ru, b = s / rw, q = 1 / Math.hypot(a, b); nor[j] = (ux * a + wx * b) * q; nor[j + 1] = (uy * a + wy * b) * q; nor[j + 2] = (uz * a + wz * b) * q;
        }
      };
    });
    const g = new T.BufferGeometry(), P = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage), N = new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('tint', new T.Float32BufferAttribute(tint, 3)); g.setAttribute('finish', new T.Float32BufferAttribute(fin, 4)); g.setIndex(idx);
    const mesh = new T.Mesh(g, paint); mesh.frustumCulled = false; group.add(mesh);
    return {list, mesh, done() { P.needsUpdate = N.needsUpdate = true; }};
  }
  const COS = {}, SIN = {}; for (const n of [5, 12]) { COS[n] = Array.from({length: n}, (_, k) => Math.cos(k / n * TAU)); SIN[n] = Array.from({length: n}, (_, k) => Math.sin(k / n * TAU)); }

  // ── 麋鹿的身體。座標以站立時四蹄中間的地面為原點 ──
  const TRUNK = [[.99, 1.36, .002, .002, .002], [.985, 1.36, .045, .06, .05], [.955, 1.36, .1, .135, .12], [.86, 1.35, .17, .22, .2], [.7, 1.32, .23, .275, .27], [.48, 1.29, .28, .29, .33], [.2, 1.26, .315, .295, .39], [-.1, 1.26, .325, .3, .42], [-.38, 1.27, .315, .335, .43],
    [-.6, 1.29, .285, .36, .42], [-.78, 1.32, .225, .33, .37], [-.92, 1.35, .14, .22, .25], [-.98, 1.36, .05, .08, .08], [-.99, 1.36, .002, .002, .002]];
  const at = (x, y, z) => [x, y - PIVOT, z];
  const coat = ([, , z], [nx, ny, nz]) => {
    let c = blend(C.FUR, C.BACK, smooth(.35, 1, ny) * .85); c = blend(c, C.PALE, smooth(.25, .8, -ny));
    return blend(c, C.PALE, smooth(.76, .94, z) * smooth(.25, .7, nz) * smooth(.7, .3, Math.abs(nx)));
  };
  function trunk() {
    const k = shape(), ring = (z, grow) => { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] > z) i++; const a = TRUNK[i - 1], b = TRUNK[i], u = clamp((a[0] - z) / (a[0] - b[0])), v = a.map((x, j) => mix(x, b[j], u)); return [0, v[1] - PIVOT, z, v[2] + grow, v[3] + grow, v[4] + grow]; };
    k.loft(TRUNK.map(([z, y, rx, up, down]) => [0, y - PIVOT, z, rx, up, down]), coat, FURRY, 22);
    // 背上的紅鞍墊滾金邊，後面一條肚帶
    const pad = (from, to, a0, grow, color, finish) => { const p = [], id = [], m = 12, r = 6; for (let i = 0; i <= r; i++) { const [, y, z, rx, up] = ring(mix(from, to, i / r), grow); for (let j = 0; j <= m; j++) { const a = Math.PI / 2 + mix(-a0, a0, j / m); p.push(Math.cos(a) * rx, y + Math.sin(a) * up, z); if (i && j) { const q = (i - 1) * (m + 1) + j; id.push(q - 1, q, q + m, q, q + m + 1, q + m); } } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); const n = g.getAttribute('normal'); if (n.getY(m >> 1) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); k.add(g, color, finish); };
    pad(.33, -.33, 1.22, .016, GOLD, CLOTH); pad(.295, -.295, 1.17, .024, RED, CLOTH);
    k.loft([.035, .03, -.03, -.035].map((z, i) => ring(z, i % 3 ? .034 : .02)), WINE, CLOTH, 22);
    for (let i = -3; i <= 3; i++) { const [, y, z, rx, up] = ring(0, .06), a = Math.PI / 2 + i * .3; k.bell([Math.cos(a) * rx, y + Math.sin(a) * up, z], .03); }
    // 胸前的挽帶與扣環
    for (const s of [-1, 1]) {
      k.tube([at(0, 1.13, -.985), at(s * .17, 1.17, -.9), at(s * .3, 1.24, -.66), at(s * .345, 1.27, -.3), at(s * .355, 1.27, 0)], .026, WINE, CLOTH, {n: 18, seg: 6});
      k.add(new T.TorusGeometry(.045, .012, 6, 16).rotateY(Math.PI / 2).translate(...at(s * .37, 1.27, 0)), GOLD, METAL);
      k.add(new T.TorusGeometry(.034, .009, 6, 14).translate(...at(s * .13, 1.605, -.02)), GOLD, METAL);
    }
    return k;
  }
  // 脖子與頭，原點在脖子根部。鹿角往外、往上再往前彎
  const NECK = [0, 1.42, -.68];
  function head() {
    const k = shape(), p = (x, y, z) => [x, y - NECK[1], z - NECK[2]];
    const ring = (y, z, rx, up, down, tilt) => [...p(0, y, z), rx, up, down, tilt];
    const pelt = (_, [nx, ny, nz]) => blend(blend(C.PALE, C.FUR, .3), C.FUR, smooth(-.1, .75, ny * .7 + nz * .7));
    k.loft([ring(1.36, -.56, .2, .24, .28, 1.0), ring(1.48, -.74, .185, .21, .27, .95), ring(1.62, -.9, .15, .17, .23, .9), ring(1.77, -1.04, .128, .15, .19, .85), ring(1.9, -1.15, .118, .14, .16, .8), ring(1.98, -1.22, .1, .12, .12, .7)], pelt, FURRY, 16);
    k.loft([ring(2.02, -1.09, .04, .04, .04, .2), ring(2.02, -1.12, .1, .1, .1, .2), ring(2.01, -1.2, .128, .125, .13, .2), ring(1.98, -1.33, .124, .115, .13, .25), ring(1.94, -1.47, .096, .085, .105, .28), ring(1.9, -1.6, .076, .066, .08, .3), ring(1.87, -1.7, .072, .062, .07, .3), ring(1.855, -1.76, .05, .045, .05, .3), ring(1.85, -1.78, .01, .01, .01, .3)],
      ([, , z], [, ny]) => blend(blend(C.BACK, C.FUR, .5 - ny * .4), C.PALE, smooth(-.86, -1.0, z) * .75), FURRY, 14);
    k.ball(p(0, 1.875, -1.765), [.05, .036, .03], NOSE, HORN);
    for (const s of [-1, 1]) {
      k.ball(p(s * .115, 2.02, -1.33), [.018, .024, .026], NOSE, LACQUER);
      k.ball(p(s * .21, 2.05, -1.14), [.115, .05, .026], ([, , z]) => z < -.47 ? C.PALE : C.BACK, FURRY, [0, s * -.35, s * .32]);
      const beam = [[.055, 2.1, -1.16], [.12, 2.24, -1.07], [.24, 2.4, -.99], [.35, 2.6, -.97], [.385, 2.8, -1.04], [.33, 2.98, -1.18], [.25, 3.07, -1.3]].map(([x, y, z]) => p(x * s, y, z));
      const horn = (path, r, end) => k.tube(path, r, ([, y]) => blend(C.ANTLER, C.SHANK, .55 - y * .8), HORN, {n: path.length > 4 ? 22 : 8, seg: 7, taper: end});
      horn(beam, .031, .012);
      horn([[.07, 2.13, -1.17], [.09, 2.2, -1.3], [.07, 2.3, -1.42]].map(([x, y, z]) => p(x * s, y, z)), .02, .008);
      horn([[.31, 2.52, -.975], [.41, 2.6, -.9], [.44, 2.71, -.86]].map(([x, y, z]) => p(x * s, y, z)), .02, .008);
      horn([[.375, 2.7, -.99], [.46, 2.83, -.97], [.47, 2.95, -1.0]].map(([x, y, z]) => p(x * s, y, z)), .02, .008);
      horn([[.375, 2.87, -1.09], [.42, 3.0, -1.12], [.4, 3.12, -1.18]].map(([x, y, z]) => p(x * s, y, z)), .018, .007);
      // 籠頭與銜環
      k.tube([p(s * .118, 2.09, -1.17), p(s * .126, 1.98, -1.32), p(s * .085, 1.89, -1.58)], .01, LEATHER, CLOTH, {n: 6, seg: 5});
      k.add(new T.TorusGeometry(.026, .007, 5, 12).rotateY(Math.PI / 2).translate(...p(s * .092, 1.88, -1.58)), GOLD, METAL);
    }
    k.loft([ring(1.905, -1.575, .083, .074, .088, .3), ring(1.9, -1.6, .081, .071, .086, .3)], LEATHER, CLOTH, 14);
    // 項圈與一排金鈴
    k.loft([[1.5, -.755, 0], [1.507, -.768, .022], [1.53, -.8, .022], [1.537, -.812, 0]].map(([y, z, g]) => ring(y, z, .178 + g, .2 + g, .262 + g, .94)), RED, CLOTH, 18);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + Math.PI / 2, s = Math.sin(a), h = s * (s > 0 ? .235 : .3); k.bell(p(Math.cos(a) * .215, 1.518 + h * Math.cos(.94), -.784 + h * Math.sin(.94)), .034); }
    return k;
  }
  const k = shape();
  k.ball([0, .055, .03], [.04, .095, .038], (_, [, , nz]) => nz > -.2 ? C.PALE : C.BACK, FURRY, [.35, 0, 0], [12, 9]);
  const parts = [trunk().mesh('body'), head().mesh('head'), k.mesh('tail')];
  const deer = [-1, 1].map((s, i) => {
    const [body, front, tail] = parts.map(m => m.clone()); group.add(body); body.add(front, tail); tail.position.set(...at(0, 1.45, .93)); front.position.set(...at(...NECK));
    return {x: s * SIDE, s, body, front, tail, lag: i * .16, sway: i * 2.1};
  });

  // ── 腿 ──
  const HIND = {hip: [1.24, .56], rest: .72, femur: .4, tibia: .55, shank: .41, foot: .115, hx: .165}, FORE = {hip: [1.02, -.55], rest: -.6, femur: .45, tibia: .42, foot: .115, hx: .155};
  // 每圈：在哪一節、那一節的幾成、左右半徑、前後半徑、離蹄多近（決定顏色）
  const HIND_RINGS = [[0, -.42, .1, .16], [0, -.1, .15, .235], [0, .3, .148, .235], [0, .7, .118, .19], [1, .05, .092, .142], [1, .35, .067, .1], [1, .7, .046, .066], [2, 0, .042, .06], [2, .3, .031, .037], [2, .7, .029, .034], [3, 0, .036, .042], [3, .5, .031, .036], [3, .72, .041, .05], [3, 1.2, .05, .066], [3, 1.21, .002, .002]];
  const FORE_RINGS = [[0, -.62, .07, .12], [0, -.3, .115, .165], [0, .05, .105, .14], [0, .45, .068, .088], [0, .85, .048, .056], [1, 0, .046, .054], [1, .3, .031, .036], [1, .7, .028, .032], [2, 0, .034, .04], [2, .5, .03, .035], [2, .72, .039, .048], [2, 1.2, .048, .062], [2, 1.21, .002, .002]];
  const legColor = rings => (i, a) => { const n = rings.length; return i >= n - 3 ? C.HOOF : i >= n - 5 ? blend(C.PALE, C.SHANK, .35) : blend(C.FUR, C.SHANK, smooth(n * .3, n * .55, i) + .12 * Math.cos(a)); };
  const kinds = [[HIND, HIND_RINGS, -1], [HIND, HIND_RINGS, 1], [FORE, FORE_RINGS, -1], [FORE, FORE_RINGS, 1]];
  const legs = flexible(deer.flatMap(() => kinds.map(([, rings]) => ({rings: rings.length, color: legColor(rings), finish: i => i >= rings.length - 3 ? HORN : FURRY}))), 12);
  legs.mesh.name = 'legs';
  // 一圈之內的關鍵格，頭尾相接。u 0–1
  const cycle = keys => u => { const n = keys.length; let i = 0; while (i < n - 1 && keys[i + 1][0] <= u) i++; const a = keys[i], b = keys[(i + 1) % n], w = (u - a[0]) / ((b[0] + (i === n - 1 ? 1 : 0)) - a[0]), t = w * w * (3 - 2 * w); return mix(a[1], b[1], t); };
  // 0–.5 蹄著地、.5–1 騰空。角度從正下方算起，向前為正
  const cannon = cycle([[0, .42], [.25, .1], [.5, -.62], [.62, -1.3], [.78, -.75], [.92, .45]]), hindPastern = cycle([[0, .55], [.25, .8], [.48, .2], [.62, -1.5], [.8, -.7], [.94, .6]]), forePastern = cycle([[0, .5], [.25, .85], [.48, .1], [.62, -1.5], [.82, -1.1], [.95, .5]]);
  const joints = Array.from({length: 5}, () => [0, 0]);
  function twoBone(a, c, l1, l2, bend, out) {   // 兩節骨頭，bend 1＝關節朝前
    const dy = c[0] - a[0], dz = c[1] - a[1], d = Math.max(.001, Math.hypot(dy, dz)), e = Math.min(d, l1 + l2 - .004), q = clamp((l1 * l1 - l2 * l2 + e * e) / (2 * e), -l1, l1), h = bend * Math.sqrt(Math.max(0, l1 * l1 - q * q));
    out[0] = a[0] + (dy * q - dz * h) / d; out[1] = a[1] + (dz * q + dy * h) / d;
  }
  const gait = {phase: 0, run: 0, gallop: 0};
  function leg(set, kind, rings, side, d, pose, p) {
    const {run, gallop} = gait, hind = kind === HIND, duty = mix(.52, hind ? .32 : .3, gallop), c = ((p % 1) + 1) % 1, u = c < duty ? c / duty * .5 : .5 + (c - duty) / (1 - duty) * .5;
    const reach = mix(.3, hind ? .56 : .6, gallop), back = mix(.3, hind ? .5 : .42, gallop), lift = mix(.2, hind ? .34 : .46, gallop);
    let z, y = 0; if (u < .5) z = mix(-reach, back, u * 2); else { const w = u * 2 - 1, e = w * w * (3 - 2 * w); z = mix(back, -reach, e); y = lift * Math.sin(Math.PI * w ** .8); }
    z = kind.rest + z * run; y *= run;
    const pastern = mix(.55, (hind ? hindPastern : forePastern)(u), run), J = joints;
    // 髖與肩跟著身體轉，前腿的肩胛再往前後擺一點
    const hy = kind.hip[0] - PIVOT, hz = kind.hip[1] + (hind ? .05 : .16) * clamp((z - kind.rest) / .5, -1, 1) * run;
    J[0][0] = PIVOT + pose.y + hy * pose.cos - hz * pose.sin + (hind ? 0 : y * .16); J[0][1] = hy * pose.sin + hz * pose.cos;
    const n = hind ? 4 : 3, F = J[n], K = J[n - 1]; F[0] = y + .035; F[1] = z; K[0] = F[0] + kind.foot * Math.cos(pastern); K[1] = F[1] + kind.foot * Math.sin(pastern);
    if (hind) { const a = mix(.22, cannon(u), run), H = J[2]; H[0] = K[0] + kind.shank * Math.cos(a); H[1] = K[1] + kind.shank * Math.sin(a); twoBone(J[0], H, kind.femur, kind.tibia, 1, J[1]); } else twoBone(J[0], K, kind.femur, kind.tibia, 1, J[1]);
    rings.forEach(([b, f, rx, rz], i) => {
      const A = J[b], B = J[b + 1]; let ty = B[0] - A[0], tz = B[1] - A[1], l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l;
      const y0 = A[0] + (B[0] - A[0]) * f, z0 = A[1] + (B[1] - A[1]) * f, near = f < .16 && b ? b - 1 : f > .84 && b < n - 1 ? b + 1 : -1;
      if (near >= 0) { const P = J[near], Q = J[near + 1], m = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1; ty += (Q[0] - P[0]) / m; tz += (Q[1] - P[1]) / m; l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l; }
      const inward = smooth(0, rings.length * .6, i) * .035;
      set(i, d.x + side * (kind.hx - inward), y0, z0 - LEAD, 1, 0, 0, 0, tz, -ty, rx, rz);
    });
  }

  // ── 雪橇前緣、手套、提燈 ──
  const sled = shape(), rim = Array.from({length: 33}, (_, i) => { const x = i / 16 - 1, b = Math.abs(x); return [x * 1.12, 1.545 + .3 * b ** 2.2 + .018 * Math.cos(x * TAU), -2.28 + .36 * b * b]; });
  const edge = (dy, dz = 0) => rim.map(([x, y, z]) => [x, y + dy, z + dz]);
  function sheet(a, b, color, finish) { const p = [], id = []; a.forEach((q, i) => { p.push(...q, ...b[i]); if (i) { const j = i * 2; id.push(j - 2, j - 1, j, j - 1, j + 1, j); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); sled.add(g, color, finish); }
  sheet(edge(0), edge(-.3, .05), RED, LACQUER); sheet(edge(-.3, .05), edge(-1.05, .3), WINE, LACQUER); sheet(edge(0, -.05), edge(-1.05, .02), RED, LACQUER);
  sled.tube(rim, .027, GOLD, METAL, {n: 48, seg: 8}); sled.tube(edge(-.3, .058), .014, GOLD, METAL, {n: 32, seg: 6});
  // 冬青花圈沿著前緣垂掛，間隔幾顆小燈
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 118; i++) {
    const u = (i + rnd()) / 118, x = (u * 2 - 1) * 1.02, b = Math.abs(x), y = 1.48 + .3 * (b / 1.12) ** 2.2 - .05 * Math.abs(Math.sin(u * Math.PI * 4)), z = -2.24 + .33 * (b / 1.12) ** 2, a = rnd() * TAU, r = .045;
    sled.ball([x + Math.cos(a) * r * .6, y + Math.sin(a) * r, z + .025 + rnd() * .03], [.05, .013, .02], i % 3 ? PINE : PINE_DARK, CLOTH, [rnd() * 2, rnd() * 3, a + rnd()], [6, 4]);
    if (i % 9 === 4) sled.ball([x, y - .01, z + .07], .019, RED, LACQUER, [0, 0, 0], [8, 6]);
    if (i % 13 === 7) sled.ball([x, y + .015, z + .075], .013, GLOW, LIT, [0, 0, 0], [8, 6]);
  }
  for (const s of [-1, 1]) {
    // 側板順著上緣往後降，前角收成金色捲花
    const side = Array.from({length: 21}, (_, i) => { const u = i / 20; return [s * (1.12 + .06 * Math.sin(Math.PI * u)), 1.865 - .3 * u + .12 * Math.sin(Math.PI * 1.5 * u), -1.92 + 2.3 * u]; });
    sheet(side, side.map(([x, , z]) => [x, .6, z]), RED, LACQUER); sled.tube(side, .027, GOLD, METAL, {n: 28, seg: 8}); sled.tube(side.map(([x, y, z]) => [x - s * .02, y - .14, z]), .012, GOLD, METAL, {n: 24, seg: 5});
    sled.tube(Array.from({length: 30}, (_, i) => { const u = i / 29, a = u * TAU * 1.15 - .5, r = .155 * (1 - .82 * u); return [s * (1.02 + r * Math.cos(a)), 1.95 + r * Math.sin(a), -1.95 - .01 * u]; }), .024, GOLD, METAL, {n: 44, seg: 7, taper: .013});
    // 提燈
    const x = s * .82, z = -2.1, y = 1.8, turned = (profile, color, finish) => sled.add(new T.LatheGeometry(profile.map(q => new T.Vector2(...q)), 18).translate(x, y, z), color, finish);
    turned([[.012, -.08], [.02, 0], [.062, .015], [.066, .04], [.05, .05]], BRASS, METAL); turned([[.046, .05], [.056, .12], [.044, .2]], GLOW, LIT); turned([[.05, .2], [.074, .205], [.066, .225], [.03, .262], [.014, .272], [.016, .29], [0, .294]], BRASS, METAL);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, c = Math.cos(a), q = Math.sin(a); sled.tube([[x + .05 * c, y + .048, z + .05 * q], [x + .061 * c, y + .12, z + .061 * q], [x + .049 * c, y + .203, z + .049 * q]], .005, BRASS, METAL, {n: 4, seg: 5}); }
    sled.add(new T.TorusGeometry(.03, .006, 6, 16).translate(x, y + .318, z), GOLD, METAL);
    uniforms[s < 0 ? 'lampA' : 'lampB'].at = V(x, y + .13, z - .12);
  }
  sheet(rim.map(([x]) => [x, .78, .4]), rim.map(([x, , z]) => [x, .78, z + .04]), 0x5a1d1a, CLOTH);
  const bow = sled.mesh('bow', group);
  // 紅袖子、白毛邊、綠手套
  const HAND = [.105, 2.1, -1.4], arms = [-1, 1].map(s => {
    const k = shape();
    k.loft([[s * .34, -.62, 1.15, .12], [s * .22, -.34, .6, .098], [s * .115, -.17, .3, .082], [s * .05, -.09, .15, .068]].map(r => [...r, r[3], r[3], -.45]), RED, CLOTH, 14);
    k.loft([[.056, -.1, .175, .05], [.054, -.096, .165, .078], [.042, -.074, .125, .086], [.03, -.052, .085, .078], [.026, -.046, .072, .05]].map(([x, y, z, r]) => [s * x, y, z, r, r, r, -.45]), IVORY, FURRY, 16);
    k.ball([s * .004, .006, -.002], [.07, .058, .088], PINE, CLOTH, [.35, 0, 0], [16, 12]); k.ball([-s * .016, .024, -.08], [.062, .05, .046], PINE, CLOTH, [.5, 0, 0], [14, 10]);
    k.ball([-s * .064, .05, -.022], [.025, .028, .056], PINE, CLOTH, [.35, s * .5, 0], [10, 8]);
    const m = k.mesh('arm', group); m.position.set(s * HAND[0], HAND[1], HAND[2]); return m;
  });

  // ── 車外看得到的部分：雪橇後半、滑板、聖誕老人、禮物。坐在雪橇上時不畫 ──
  const OUT = [.25, 1.98, -.74]; let outer = null;   // 車外時手握韁繩的位置
  function exterior() {
    const g = new T.Group(), hull = shape(), who = shape(), SKIN = lin(0xe9b28f), ROSY = lin(0xd9826c), WOOL = lin(0xf4eee2), BLACK = 0x201b1a;
    const strip = (a, b, color, finish, kit = hull) => { const p = [], id = []; a.forEach((q, i) => { p.push(...q, ...b[i]); if (i) { const j = i * 2; id.push(j - 2, j - 1, j, j - 1, j + 1, j); } }); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(id); q.computeVertexNormals(); kit.add(q, color, finish); };
    const line = (n, f) => Array.from({length: n}, (_, i) => f(i / (n - 1)));
    const box = (at, size, color, finish, turn = [0, 0, 0]) => hull.add(new T.BoxGeometry(...size).applyMatrix4(new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), V(1, 1, 1))), color, finish);
    // 冬青花圈：沿著一條線垂掛，face＝朝外的方向（x, z）
    const holly = (n, at, [fx, fz]) => { for (let i = 0; i < n; i++) {
      const [x, y, z] = at((i + rnd()) / n), a = rnd() * TAU, r = .04, o = .02 + rnd() * .03;
      hull.ball([x + fx * o + Math.abs(fz) * Math.cos(a) * r * .6, y + Math.sin(a) * r, z + fz * o + Math.abs(fx) * Math.cos(a) * r * .6], fx ? [.018, .014, .05] : [.05, .014, .018], i % 3 ? PINE : PINE_DARK, CLOTH, fx ? [a + rnd(), rnd() * 2, rnd()] : [rnd() * 2, rnd(), a + rnd()], [6, 4]);
      if (i % 8 === 4) hull.ball([x + fx * .055, y - .01, z + fz * .055], .019, RED, LACQUER, [0, 0, 0], [8, 6]);
      if (i % 11 === 7) hull.ball([x + fx * .06, y + .012, z + fz * .06], .014, GLOW, LIT, [0, 0, 0], [8, 6]);
    } };
    holly(130, u => { const x = (u * 2 - 1) * 1.06, b = Math.abs(x / 1.12); return [x, 1.45 + .3 * b ** 2.2 - .09 * Math.abs(Math.sin(u * Math.PI * 4)), -2.285 + .36 * b * b]; }, [0, -1]);
    // 前擋板下緣接到船底，正中一顆金鈴
    strip(edge(-1.05, .02), rim.map(([x]) => [x * .66, .4, -1.88]), WINE, CLOTH);
    hull.tube(edge(-1.05, .02), .02, GOLD, METAL, {n: 30, seg: 6});
    hull.bell([0, 1.2, -2.34], .085); hull.tube([[-.1, 1.36, -2.31], [-.05, 1.3, -2.345], [0, 1.34, -2.35], [.05, 1.3, -2.345], [.1, 1.36, -2.31]], .018, RED, CLOTH, {n: 12, seg: 6});
    // 側板接著前半往後揚起，尾端收成捲花；底下往內收成船底
    for (const s of [-1, 1]) {
      const top = line(22, u => [s * (1.12 + .02 * Math.sin(Math.PI * u)), 1.445 - .05 * Math.sin(Math.PI * Math.min(1, u * 2)) + .72 * smooth(.25, 1, u), .38 + 1.62 * u]), low = top.map(([x, , z], i) => [x, .6 + .16 * smooth(.6, 1, i / 21), z]);
      strip(top, low, RED, LACQUER); hull.tube(top, .027, GOLD, METAL, {n: 30, seg: 8}); hull.tube(top.map(([x, y, z]) => [x + s * .012, y - .14, z]), .012, GOLD, METAL, {n: 24, seg: 5});
      hull.tube(line(30, u => { const a = u * TAU * 1.2 + Math.PI, r = .17 * (1 - .82 * u); return [s * 1.12, 2.1 + r * Math.cos(a) + .13, 2.03 - r * Math.sin(a)]; }), .026, GOLD, METAL, {n: 44, seg: 7, taper: .013});
      const keel = line(30, u => { const z = mix(-1.88, 2, u), k = smooth(.93, 1, u); return [s * mix(1.12, 1.1, k), .6 + .16 * k * 1.0, z]; });
      strip(keel, keel.map(([, y, z]) => [s * .74, y - .2, z]), WINE, CLOTH); strip(keel.map(([, y, z]) => [s * .74, y - .2, z]), keel.map(([, y, z]) => [0, y - .22, z]), WINE, CLOTH);
      hull.tube(keel, .02, GOLD, METAL, {n: 30, seg: 6});
      // 側面一圈浮雕似的金色卷草
      for (const [z, y, r, d] of [[-1.35, 1.2, .2, 1], [-.75, 1.12, .24, -1], [-.1, 1.08, .24, 1], [.55, 1.06, .22, -1], [1.15, 1.16, .2, 1]]) hull.tube(line(26, u => { const a = u * TAU * 1.05 + (d > 0 ? .4 : 3.5), q = r * (1 - .78 * u); return [s * 1.178, y + q * Math.sin(a) * d, z + q * Math.cos(a)]; }), .013, GOLD, METAL, {n: 34, seg: 5, taper: .007});
        // 前角立柱
      hull.tube([[s * 1.125, 1.86, -1.925], [s * 1.13, 1.4, -1.9], [s * 1.12, .98, -1.85], [s * 1.12, .6, -1.92]], .024, GOLD, METAL, {n: 14, seg: 8});
      holly(150, u => { const v = u * 1.0, i = v * 20, z = -1.88 + 3.82 * v, y = z < .38 ? 1.865 - .3 * ((z + 1.92) / 2.3) + .12 * Math.sin(Math.PI * 1.5 * (z + 1.92) / 2.3) : 1.445 - .05 * Math.sin(Math.PI * Math.min(1, (z - .38) / .81)) + .72 * smooth(.25, 1, (z - .38) / 1.62); return [s * 1.185, y - .075 - .075 * Math.abs(Math.sin(v * Math.PI * 5)), z]; }, [s, 0]);
      hull.tube(line(28, u => { const a = u * TAU * 1.1 + .5, r = .2 * (1 - .8 * u); return [s * (.42 + r * Math.cos(a)), .98 + r * Math.sin(a), -2.31 + .13 * (.42 + r * Math.cos(a)) ** 2]; }), .013, GOLD, METAL, {n: 36, seg: 5, taper: .007});
      // 滑板貼著鐵軌，前端往上捲，三對彎腳撐著車身
      hull.tube([[.57, .3, 2.12], [.57, .07, 1.9], [.57, .035, 1.2], [.57, .035, -1.9], [.57, .1, -2.4], [.57, .36, -2.78], [.57, .72, -2.82], [.57, .92, -2.62], [.57, .84, -2.42], [.57, .7, -2.5]].map(([x, y, z]) => [s * x, y, z]), .042, GOLD, METAL, {n: 70, seg: 9, taper: .026});
      for (const z of [-1.45, 0, 1.4]) { hull.tube([[s * .57, .05, z - .16], [s * .6, .22, z - .06], [s * .78, .42, z]], .026, BRASS, METAL, {n: 8, seg: 7}); hull.tube([[s * .57, .05, z + .16], [s * .6, .22, z + .06], [s * .78, .42, z]], .026, BRASS, METAL, {n: 8, seg: 7}); }
    }
    for (const z of [-1.45, 0, 1.4]) hull.tube([[-.6, .24, z], [0, .3, z], [.6, .24, z]], .02, BRASS, METAL, {n: 8, seg: 6});
    strip(line(9, u => [mix(-1.12, 1.12, u), 2.165 + .06 * Math.sin(Math.PI * u), 2]), line(9, u => [mix(-1.12, 1.12, u), .76, 2]), RED, LACQUER);
    hull.tube(line(13, u => [mix(-1.12, 1.12, u), 2.165 + .06 * Math.sin(Math.PI * u), 2]), .027, GOLD, METAL, {n: 26, seg: 8});
    holly(120, u => { const a = u * TAU; return [.3 * Math.cos(a), 1.56 + .3 * Math.sin(a), 2.01]; }, [0, 1]);
    for (const s of [-1, 1]) { hull.tube([[0, 1.29, 2.05], [s * .1, 1.37, 2.07], [s * .15, 1.28, 2.06], [0, 1.28, 2.06]], .022, RED, CLOTH, {n: 14, seg: 6}); hull.tube([[0, 1.28, 2.06], [s * .05, 1.17, 2.06], [s * .1, 1.06, 2.05]], .02, RED, CLOTH, {n: 8, seg: 6, taper: .011}); }
    strip([[-1.1, .84, .38], [1.1, .84, .38]], [[-1.1, .84, 1.98], [1.1, .84, 1.98]], 0x5a1d1a, CLOTH);
    // 綠絨座椅，靠背滾金邊
    box([0, 1.17, .27], [2.18, .66, .84], WINE, LACQUER);
    for (const x of [-.72, 0, .72]) hull.ball([x, 1.5, .24], [.385, .115, .43], PINE, CLOTH, [0, 0, 0], [18, 10]);
    const back = line(21, u => { const x = u * 2 - 1; return [x * 1.08, 2.04 + .2 * Math.cos(x * Math.PI / 2) ** 2, .74 + .05 * (1 - x * x)]; });
    strip(back, back.map(([x, , z]) => [x, 1.4, z - .1]), PINE, CLOTH); strip(back.map(([x, y, z]) => [x, y, z + .09]), back.map(([x, , z]) => [x, .84, z + .02]), WINE, LACQUER);
    hull.tube(back.map(([x, y, z]) => [x, y, z + .045]), .05, GOLD, METAL, {n: 36, seg: 8});
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6 - r; i++) hull.ball([(i - (5 - r) / 2) * .34, 1.96 - r * .22, .71 - r * .035], .02, GOLD, METAL, [0, 0, 0], [8, 6]);
    // 車斗：布袋與禮物
    const SACK = 0x8d5f34, fold = (x, y, z) => { const a = Math.atan2(x, z - 1.4); return blend(lin(SACK), lin(0x5e3c20), .28 + .34 * Math.sin(a * 9 + y * 3)); };
    hull.loft([[.86, .3], [.92, .5], [1.15, .64], [1.45, .68], [1.75, .62], [2.02, .48], [2.24, .3], [2.36, .17], [2.4, .15], [2.48, .2], [2.6, .3], [2.63, .29], [2.58, .12]].map(([y, r], i) => [-.12 + .05 * i / 12, y, 1.38 + .1 * i / 12, r * 1.12, r * .82, r * .82, Math.PI / 2]), ([x, y, z]) => fold(x, y, z), [.12, 0, .3, 0], 28);
    hull.add(new T.TorusGeometry(.165, .034, 8, 22).rotateX(Math.PI / 2).translate(-.08, 2.39, 1.47), RED, CLOTH);
    for (const s of [-1, 1]) { hull.tube([[-.08, 2.39, 1.29], [-.08 + s * .15, 2.46, 1.22], [-.08 + s * .2, 2.36, 1.21], [-.08, 2.38, 1.28]], .022, RED, CLOTH, {n: 14, seg: 6}); hull.tube([[-.08, 2.38, 1.28], [-.08 + s * .06, 2.24, 1.2], [-.08 + s * .11, 2.1, 1.16]], .02, RED, CLOTH, {n: 8, seg: 6, taper: .012}); }
    const gift = (at, [w, h, d], color, ribbon, turn) => { const M = new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), V(1, 1, 1)), put = (g, c, f) => hull.add(g.applyMatrix4(M), c, f); put(new T.BoxGeometry(w, h, d), color, [.45, 0, 0, 0]); put(new T.BoxGeometry(w * .16, h + .012, d + .012), ribbon, [.6, 0, 0, 0]); put(new T.BoxGeometry(w + .012, h + .012, d * .16), ribbon, [.6, 0, 0, 0]); for (const s of [-1, 1]) put(new T.TorusGeometry(.055, .016, 6, 14).scale(1, .7, 1).rotateZ(s * .5).translate(s * .055, h / 2 + .045, 0), ribbon, [.6, 0, 0, 0]); };
    gift([.74, 1.62, 1.12], [.42, .36, .4], PINE, GOLD, [.05, .35, -.08]); gift([.78, 1.36, 1.62], [.44, .5, .42], 0x27506f, IVORY, [0, -.2, 0]); gift([.72, 1.86, 1.62], [.34, .3, .34], RED, GOLD, [.1, .6, .06]);
    gift([-.84, 1.52, 1.7], [.36, .6, .36], IVORY, RED, [0, .25, .05]); gift([-.88, 1.5, 1.1], [.32, .42, .34], 0x27506f, GOLD, [.05, -.3, .1]);
    g.add(hull.mesh('stern'));

    // 聖誕老人：坐著、面朝前（-Z），眼睛的高度跟坐在雪橇上看出去的一樣
    const coat2 = lin(RED), dye = ([x, y, z]) => blend(coat2, lin(0x8f1f1b), .2 + .22 * Math.sin(y * 13 + Math.abs(x) * 6) * smooth(2.1, 1.6, y));
    who.loft([[1.42, .3, .4, .3, .34], [1.52, .28, .52, .36, .52], [1.7, .26, .55, .37, .58], [1.88, .25, .53, .36, .54], [2.06, .24, .49, .33, .44], [2.22, .22, .43, .28, .33], [2.33, .2, .32, .22, .24], [2.41, .18, .2, .17, .18], [2.46, .17, .14, .14, .14]].map(([y, z, rx, b, f]) => [0, y, z, rx, b, f, Math.PI / 2]), dye, CLOTH, 26);
    who.loft([[1.555, .0], [1.565, .025], [1.65, .03], [1.66, 0]].map(([y, r]) => [0, y, .27, .542 + r, .367 + r, .552 + r, Math.PI / 2]), BLACK, [.55, 0, 0, 0], 26);
    who.add(new T.TorusGeometry(.085, .02, 6, 4).rotateZ(Math.PI / 4).scale(1.1, .85, 1).translate(0, 1.61, -.325), GOLD, METAL);
    who.tube([[0, 2.38, -.0], [0, 2.22, -.125], [0, 2.06, -.215], [0, 1.88, -.305], [0, 1.72, -.335]], .062, IVORY, FURRY, {n: 14, seg: 9});
    who.loft([[2.33, .28, .22], [2.37, .33, .26], [2.44, .31, .24], [2.48, .23, .19]].map(([y, rx, r]) => [0, y, .17, rx, r, r, Math.PI / 2]), IVORY, FURRY, 20);
    who.loft([[1.4, .0], [1.41, .05], [1.49, .055], [1.51, .01]].map(([y, r]) => [0, y, .28, .5 + r, .35 + r, .48 + r, Math.PI / 2]), IVORY, FURRY, 24);
    for (const s of [-1, 1]) {
      who.tube([[s * .24, 1.56, .1], [s * .27, 1.58, -.28], [s * .28, 1.52, -.56], [s * .28, 1.3, -.64], [s * .28, 1.1, -.62]], .19, RED, CLOTH, {n: 18, seg: 12, taper: .15});
      who.ball([s * .28, 1.12, -.62], [.175, .06, .175], IVORY, FURRY); who.tube([[s * .28, 1.1, -.62], [s * .28, .94, -.62]], .14, BLACK, [.6, 0, 0, 0], {n: 4, seg: 12}); who.ball([s * .28, .9, -.72], [.13, .09, .23], BLACK, [.6, 0, 0, 0]);
    }
    // 臉
    who.ball([0, 2.69, .12], [.185, .215, .195], ([, , z], [nx, ny, nz]) => blend(SKIN, ROSY, .75 * smooth(.62, .92, -nz * .8 + Math.abs(nx) * .72) * smooth(.35, -.1, ny) * smooth(-.6, -.2, ny)), [.22, 0, .08, 0], [0, 0, 0], [26, 20]);
    who.ball([0, 2.67, .2], [.2, .18, .16], WOOL, FURRY, [0, 0, 0], [20, 14]);
    who.ball([0, 2.675, -.095], [.034, .032, .036], blend(SKIN, ROSY, .6), [.3, 0, 0, 0], [0, 0, 0], [12, 9]);
    for (const s of [-1, 1]) {
      who.ball([s * .068, 2.725, -.053], [.017, .021, .012], 0x2a1d17, [.95, 0, 0, 0], [0, s * -.3, 0], [12, 9]);
      who.tube([[s * .03, 2.762, -.078], [s * .072, 2.779, -.07], [s * .12, 2.757, -.037]], .019, WOOL, FURRY, {n: 8, seg: 7, taper: .009});
      who.tube([[s * .006, 2.632, -.105], [s * .07, 2.618, -.108], [s * .135, 2.6, -.07], [s * .172, 2.635, -.03]], .04, WOOL, FURRY, {n: 14, seg: 9, taper: .01});
      who.ball([s * .186, 2.66, .11], [.03, .05, .04], SKIN, [.2, 0, 0, 0], [0, 0, 0], [10, 8]);
      who.ball([s * .165, 2.66, .2], [.06, .13, .1], WOOL, FURRY, [0, 0, 0], [12, 9]);
    }
    who.ball([0, 2.605, -.082], [.034, .012, .016], 0x8d3b34, [.3, 0, 0, 0], [0, 0, 0], [10, 6]);
    // 鬍子：底一層圓胖的，外面再一綹一綹往下收
    who.loft([[2.63, .03, .15, .1, .12], [2.56, .015, .185, .11, .165], [2.47, .0, .2, .11, .18], [2.36, -.02, .19, .1, .18], [2.25, -.05, .15, .08, .15], [2.15, -.09, .09, .05, .095], [2.09, -.11, .02, .02, .02]].map(([y, z, rx, b, f]) => [0, y, z, rx, b, f, Math.PI / 2]), lin(0xddd4c3), FURRY, 22);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 11 - r; i++) {
      // 從鬢角到下巴一圈，根部埋在臉頰裡
      const u = i / (10 - r) * 2 - 1, a = u * 1.42, lift = .13 * Math.abs(u) ** 2.4, len = (.5 - r * .095) * (1 - .5 * u * u), sx = Math.sin(a), sz = Math.cos(a), y0 = 2.585 + lift - r * .012, w = .012 * Math.sin(i * 2.3 + r * 1.7), R = .19 + r * .008;
      who.tube([[sx * .13, y0 + .015, .1 - sz * .14], [sx * R, y0 - .03, .06 - sz * R], [sx * (R + .008) + w, y0 - len * .42, .02 - sz * (R + .012)], [sx * R * .74 - w, y0 - len * .76, -.01 - sz * R * .95], [sx * R * .4 + w * 1.6, y0 - len, -.05 - sz * R * .72]], .034, blend(WOOL, lin(0xdcd2bf), (i + r) % 3 * .45), FURRY, {n: 14, seg: 7, taper: .005});
    }
    // 紅帽子往後倒，帽尖一顆白毛球
    who.tube([[0, 2.85, .122], [0, 2.95, .132], [.006, 3.04, .17], [.015, 3.11, .26], [.025, 3.1, .37], [.035, 3.02, .47], [.04, 2.92, .53]], .2, dye, CLOTH, {n: 26, seg: 20, taper: .035});
    who.add(new T.TorusGeometry(.193, .052, 12, 30).rotateX(Math.PI / 2 - .06).translate(0, 2.85, .125), IVORY, FURRY); who.ball([.043, 2.87, .55], .08, IVORY, FURRY, [0, 0, 0], [14, 10]);
    const santa = who.mesh('santa'); g.add(santa);
    // 手臂：手跟著韁繩動，袖子另一頭留在肩膀裡
    const hands = [-1, 1].map(s => {
      const k = shape(), at = (x, y, z) => [s * (x - OUT[0]), y - OUT[1], z - OUT[2]];
      k.tube([at(.3, 2.2, .26), at(.44, 2.14, .2), at(.58, 1.99, .04), at(.62, 1.86, -.18), at(.52, 1.86, -.4), at(.36, 1.94, -.58)], .185, ([x, y, z]) => dye([x + s * OUT[0], y + OUT[1], z]), CLOTH, {n: 26, seg: 14, taper: .1});
      k.ball(at(.335, 1.95, -.6), [.13, .125, .085], IVORY, FURRY, [.15, s * .62, 0], [16, 12]);
      k.ball([s * .012, 0, .02], [.085, .075, .1], PINE, CLOTH, [.2, s * .4, 0], [14, 10]); k.ball([-s * .02, .012, -.05], [.07, .06, .05], PINE, CLOTH, [.3, 0, 0], [12, 9]); k.ball([-s * .06, .055, .0], [.028, .03, .055], PINE, CLOTH, [.35, s * .5, 0], [10, 8]);
      const m = k.mesh('hand'); g.add(m); return m;
    });
    // 腳下的影子：兩頭鹿各一塊、雪橇一塊，飛起來時留在軌道上並變淡
    const dim = new T.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: {k: {value: .5}}, vertexShader: 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k; varying vec2 q; void main() { float r = length(q); if (r > 1.) discard; gl_FragColor = vec4(0., 0., 0., k * (1. - smoothstep(.25, 1., r))); }'});
    const shades = [[-SIDE, -LEAD - .15, .55, 1.5], [SIDE, -LEAD - .15, .55, 1.5], [0, -.1, 1.5, 2.7]].map(([x, z, w, l]) => { const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).scale(w, 1, l), dim); m.position.set(x, -.1, z); m.frustumCulled = false; m.renderOrder = 2; g.add(m); return m; });
    group.add(g);
    return {group: g, santa, hands, shade(fly) { dim.uniforms.k.value = .62 / (1 + fly * .9); for (const m of shades) m.position.y = -.1 - fly; }};
  }
  // 坐在雪橇上／在車外看：換一雙手，車外才畫聖誕老人與雪橇後半
  let out = false;
  function seen(on) {
    out = on; if (on) outer ??= exterior(); if (outer) outer.group.visible = on;
    for (const m of arms) m.visible = !on; snow.aim(null);
  }

  // ── 韁繩與挽繩：兩端跟著手、鹿動 ──
  const KNOTS = 16, ropes = deer.flatMap(d => [-1, 1].flatMap(q => [{d, q, rein: true}, {d, q}])), lines = flexible(ropes.map(r => ({rings: KNOTS + 1, color: () => r.rein ? lin(LEATHER) : lin(WINE), finish: () => CLOTH})), 5);
  lines.mesh.name = 'reins';
  const pt = Array.from({length: 4}, () => V()), a = V(), b = V();
  function rope(set, r, n, slack, wave) {   // 前段有垂度，後段貼著鹿身
    const cut = pt[2].x === Infinity ? 1 : .68;
    const where = (u, out) => { if (u <= cut) { const w = u / cut; out.lerpVectors(pt[0], pt[1], w); out.y -= slack * 4 * w * (1 - w) + wave * Math.sin(w * Math.PI * 2); } else out.lerpVectors(pt[1], pt[2], (u - cut) / (1 - cut)); return out; };
    for (let i = 0; i <= n; i++) {
      where(i / n, a); where(Math.min(1, (i + .5) / n), b); if (i === n) { b.copy(a); where((i - .5) / n, a); b.sub(a); where(1, a); } else b.sub(a);
      b.normalize(); const h = Math.hypot(b.x, b.z) || 1, ux = -b.z / h, uz = b.x / h; set(i, a.x, a.y, a.z, ux, 0, uz, b.y * uz, b.z * ux - b.x * uz, -b.y * ux, r, r);
    }
  }

  // ── 雪 ──
  const snow = snowfall(T, uniforms, flakes); group.add(snow.points);

  // 場景的天光、日光在繪製當下才是這一刻的值
  const sources = new WeakMap(), white = new T.Color();
  legs.mesh.onBeforeRender = (_, scene) => {
    let s = sources.get(scene); if (!s?.hemi) { s = {}; scene.traverse(o => { if (o.isHemisphereLight) s.hemi ??= o; else if (o.isDirectionalLight) s.sun ??= o; }); sources.set(scene, s); }
    const U = uniforms, set = (u, c, k) => u.value.set(c.r * k, c.g * k, c.b * k);
    if (s.hemi) { set(U.sky, s.hemi.color, s.hemi.intensity * .92); set(U.ground, s.hemi.groundColor, s.hemi.intensity * .62); }
    if (s.sun) { set(U.sun, s.sun.color, s.sun.intensity * .5); U.sunDir.value.copy(s.sun.position).sub(s.sun.target.position).normalize(); }
    // 白天提燈幾乎看不出來，天光越弱越亮
    const day = U.sky.value.x * .3 + U.sky.value.y * .6 + U.sky.value.z * .1, dark = 1 - smooth(.06, .5, day);
    U.sky.value.addScalar(.012); U.ground.value.addScalar(.008); white.set(GLOW); set(U.lamp, white, .12 + 1.05 * dark);
    for (const k of ['lampA', 'lampB']) U[k].value.copy(U[k].at).applyMatrix4(group.matrixWorld);
  };

  let last = null;
  // open：頭上有沒有天空（0 在隧道裡）；heavy：雪多大，1 為平常
  function update(seconds, speedMS, {open = 1, heavy = 1, fly = 0} = {}) {
    const v = Math.abs(speedMS) || 0, dt = last === null ? 0 : clamp(seconds - last, 0, .1); last = seconds;
    // 起步先小跑，快了換成奔馳；一秒約一步半到兩步
    const run = smooth(.05, 2.4, v), gallop = smooth(4, 11, v), rate = mix(1.25, 2.0, smooth(3, 24, v));
    gait.run = run; gait.gallop = gallop; gait.phase += dt * rate; const t = gait.phase * TAU, idle = 1 - run;
    deer.forEach((d, i) => {
      const lag = d.lag + .035 * Math.sin(seconds * .37 + d.sway), p = gait.phase + lag, w = p * TAU;
      const pitch = run * (gallop * .085 * Math.sin(w - .5) + .008), y = run * (gallop * .05 * Math.cos(w - 5.3) + (1 - gallop) * .02 * Math.cos(2 * w)) + idle * .004 * Math.sin(seconds * 1.7 + d.sway);
      const pose = {y, sin: Math.sin(pitch), cos: Math.cos(pitch)}, look = idle * .28 * Math.sin(seconds * .31 + d.sway) * smooth(.1, .8, Math.sin(seconds * .23 + d.sway * 2));
      d.body.position.set(d.x, PIVOT + y, -LEAD); d.body.rotation.set(pitch, 0, run * gallop * .012 * Math.sin(w));
      // 頭跟身體反著點，看起來才穩
      d.front.rotation.set(-.12 * run - pitch * .75 + run * (gallop * .07 * Math.sin(w - 1.9) + .02 * Math.sin(2 * w)) + idle * .03 * Math.sin(seconds * .8 + d.sway), look + .02 * Math.sin(seconds * .9 + d.sway), 0);
      d.tail.rotation.set(-.5 * run * gallop + run * .16 * Math.sin(w + 1), (idle * smooth(.75, 1, Math.sin(seconds * .9 + d.sway)) + run * .25) * .45 * Math.sin(seconds * 13), 0);
      // 小跑是對角同步，奔馳是後腳一前一後、前腳再一前一後
      const off = [0, mix(.5, .1, gallop), mix(.5, .52, gallop), mix(1, .64, gallop)];
      kinds.forEach(([kind, rings, side], j) => leg(legs.list[i * 4 + j], kind, rings, side * (i ? 1 : -1), d, pose, p - off[j]));
      d.body.updateMatrix(); d.front.updateMatrix();
    });
    legs.done();
    const bounce = run * .5; bow.position.y = bounce * .012 * Math.sin(t * 2 - .47); bow.rotation.z = bounce * .004 * Math.sin(t);
    const hold = out ? OUT : HAND;
    arms.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(s * hold[0], hold[1] + run * .012 * Math.sin(t - .8 + i * .5) + idle * .003 * Math.sin(seconds * 1.3), hold[2] + run * .022 * Math.sin(t + i * .5)); if (out) outer.hands[i].position.copy(m.position); });
    if (out) { outer.shade(fly); outer.santa.position.y = bow.position.y; outer.santa.rotation.x = run * .008 * Math.sin(t * 2 - .9) + idle * .006 * Math.sin(seconds * 1.3); }
    ropes.forEach((r, i) => {
      const {d, q} = r;
      if (r.rein) { const arm = arms[d.s > 0 ? 1 : 0].position; pt[0].set(arm.x + q * .02, arm.y - .005, arm.z - .07); pt[1].set(q * .13, 1.605 + .03 - PIVOT, -.02).applyMatrix4(d.body.matrix); pt[2].set(q * .092, 1.88 - NECK[1], -1.58 - NECK[2]).applyMatrix4(d.front.matrix).applyMatrix4(d.body.matrix); }
      else { pt[0].set(d.x + q * .3, 1.02, -2.2); pt[1].set(q * .37, 1.27 - PIVOT, .03).applyMatrix4(d.body.matrix); pt[2].x = Infinity; }
      rope(lines.list[i], r.rein ? .0095 : .017, KNOTS, r.rein ? .1 : .035, run * (r.rein ? .022 : .008) * Math.sin(t * 2 + i));
    });
    lines.done(); snow.update(seconds, dt, v, open, heavy);
  }
  update(0, 0); return {group, update, seen, aim: snow.aim};
}

// 雪花在鏡頭前後一個方盒裡循環。迎面速度取車速的三成多，看得出在飛、又還認得出是雪
export function snowfall(T, light, count) {
  const size = 128, canvas = document.createElement('canvas'); canvas.width = size * 4; canvas.height = size; const c = canvas.getContext('2d');
  for (let k = 0; k < 4; k++) {
    c.save(); c.translate(size * (k + .5), size / 2); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = 'round';
    if (!k) { const g = c.createRadialGradient(0, 0, 0, 0, 0, size * .46); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-size / 2, -size / 2, size, size); }
    else for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3); c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -52);
      for (const [r, l] of [[[20, 13], [36, 11]], [[26, 18]], [[16, 9], [29, 14], [42, 8]]][k - 1]) { c.moveTo(-l * .87, -r - l * .5); c.lineTo(0, -r); c.lineTo(l * .87, -r - l * .5); }
      c.stroke(); if (k === 2) { c.beginPath(); c.arc(0, -10, 5, 0, TAU); c.fill(); }
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas); map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter;
  const seed = new Float32Array(count * 3), kind = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { for (let j = 0; j < 3; j++) seed[i * 3 + j] = Math.random(); kind.set([Math.random(), Math.random(), Math.random(), i / count], i * 4); }
  const SEAT = new T.Vector3(0, 6, -15.5);   // 坐在雪橇上：前方 32.5 公尺到身後 1.5 公尺
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(seed, 3)); g.setAttribute('kind', new T.BufferAttribute(kind, 4));
  const uniforms = {map: {value: map}, drift: {value: new T.Vector3()}, mid: {value: SEAT.clone()}, height: {value: 800}, show: {value: 1}, amount: {value: 1}, time: {value: 0}, blur: {value: 0}, sky: light.sky, ground: light.ground, sun: light.sun, lamp: light.lamp, lampA: light.lampA, lampB: light.lampB};
  const material = new T.ShaderMaterial({uniforms, transparent: true, depthWrite: false, toneMapped: false, fog: false,
    vertexShader: `
uniform vec3 drift, mid, lamp, lampA, lampB, sky, ground, sun; uniform float height, show, amount, time, blur;
attribute vec4 kind; varying float vA, vCell, vTurn; varying vec3 vC, vLine;
const vec3 BOX = vec3(26., 15., 34.);
void main() {
  vec3 p = position * BOX + drift * vec3(1., floor(30. + 20. * kind.x) / 40., 1.);
  p.x += .35 * sin(time * (.7 + kind.y) + kind.z * 6.28); p.z += .2 * cos(time * (.9 + kind.x) + kind.y * 6.28);
  p = mod(p - mid + BOX * .5, BOX) + mid - BOX * .5;
  vec4 w = modelMatrix * vec4(p, 1.), e = viewMatrix * w; float d = -e.z, wide = mix(.024, .085, kind.x * kind.x * kind.x);
  gl_Position = projectionMatrix * e;
  float px = wide * projectionMatrix[1][1] * height / max(d, .1);
  gl_PointSize = clamp(px, 1.6, height * .05); vLine = vec3(1., 0., 1.);
  if (blur > 0. && d > .55) {   // 跑得快，一片雪拉成一條線：頭在這裡，尾在 blur 公尺前
    vec4 t = projectionMatrix * (viewMatrix * (modelMatrix * vec4(p - vec3(0., 0., blur), 1.))); vec2 half_ = .5 * height * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.);
    vec2 way = (gl_Position.xy / gl_Position.w - t.xy / t.w) * half_; float far = length(way), wide_ = clamp(px * .6, 1.6, height * .0055), size = min(far + wide_, height * .11);
    if (far > wide_ * .6) { way /= far; gl_Position.xy -= way * (size - wide_) * .5 / half_ * gl_Position.w; gl_PointSize = size; vLine = vec3(way.x, -way.y, wide_ / size); }
  }
  vA = show * smoothstep(.55, 1.5, d) * smoothstep(34., 20., d) * min(1., px / 1.6) * step(kind.w, amount);
  vCell = px > 9. ? 1. + floor(kind.y * 2.99) : 0.; vTurn = kind.z * 6.28 + time * (kind.y - .5) * 2.4;
  vec3 a = lampA - w.xyz, b = lampB - w.xyz;
  vC = (sky + ground) * .62 + sun * .45 + lamp * (1. / (.6 + .5 * dot(a, a)) + 1. / (.6 + .5 * dot(b, b))) + vec3(.17, .18, .2);
}`,
    fragmentShader: `
uniform sampler2D map; varying float vA, vCell, vTurn; varying vec3 vC, vLine;
void main() {
  vec2 q = gl_PointCoord - .5;
  if (vLine.z < 1.) {
    float r = .5 * vLine.z, u = dot(q, vLine.xy), e = length(vec2(max(abs(u) - .5 + r, 0.), dot(q, vec2(-vLine.y, vLine.x)))) / (r * mix(.45, 1., u + .5)); if (e > 1.) discard;   // 頭粗尾細，尾巴淡掉
    gl_FragColor = vec4(min(vC, vec3(1.05)), (1. - e * e) * vA * smoothstep(-.55, .3, u) * .9);
    #include <colorspace_fragment>
    return;
  }
  float s = sin(vTurn), c = cos(vTurn); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * 1.02;
  if (max(abs(q.x), abs(q.y)) > .5) discard;
  float a = texture2D(map, vec2((q.x + .5 + vCell) / 4., q.y + .5)).a * vA; if (a < .01) discard;
  gl_FragColor = vec4(min(vC, vec3(1.05)), a);
  #include <colorspace_fragment>
}`});
  const points = new T.Points(g, material); points.name = 'snow'; points.frustumCulled = false; points.renderOrder = 20;
  points.onBeforeRender = r => { const target = r.getRenderTarget(); uniforms.height.value = target ? target.height : r.domElement.height; };
  return {points, aim(at) { uniforms.mid.value.copy(at || SEAT); }, update(seconds, dt, v, open, heavy, blur = 0) {
    const d = uniforms.drift.value; d.x += dt * (.35 + .25 * Math.sin(seconds * .13)); d.y -= dt * 1.15; d.z += dt * (v * .36 + .25);
    d.x %= 26 * 40; d.y %= 15 * 40; d.z %= 34 * 40; uniforms.time.value = seconds % 3600; uniforms.show.value = open; uniforms.amount.value = heavy; uniforms.blur.value = blur; points.visible = open > .01;
  }};
}
