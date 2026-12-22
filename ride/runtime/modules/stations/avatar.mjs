const { PI, abs, min, max, sin, cos, sqrt, hypot } = Math, TAU = PI * 2, both = [-1, 1];
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => max(0, min(1, x));
const ease = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const bell = (x, u, k) => Math.exp(-(((x - u) / k) ** 2));
const plus = (a, b, t = 1) => [a[0] + t * b[0], a[1] + t * b[1], a[2] + t * b[2]];
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => {
  const h = hypot(...v) || 1;
  return [v[0] / h, v[1] / h, v[2] / h];
};
const axes = (a, b) => {
  const up = norm(plus(b, a, -1)), front = norm(cross(abs(up[0]) < 0.975 ? [1, 0, 0] : [0, 0, 1], up));
  return [cross(up, front), up, front];
};
function rotated(yaw = 0, pitch = 0) {
  const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch);
  return [[a, 0, -b], [b * d, c, a * d], [b * c, -d, a * c]];
}
const project = (o, [r, u, f], x, y, z) => [o[0] + r[0] * x + u[0] * y + f[0] * z, o[1] + r[1] * x + u[1] * y + f[1] * z, o[2] + r[2] * x + u[2] * y + f[2] * z];
function bend(a, b, len1, len2, hint) {
  const d = plus(b, a, -1), m = max(1e-6, hypot(...d)), u = norm(d);
  const v = norm(plus(hint, u, -dot(hint, u)));
  const q = min(len1 + len2, m), along = (q * q + len1 * len1 - len2 * len2) / (2 * q);
  return plus(lerp(a, b, clamp(along / q)), v, sqrt(max(0, len1 * len1 - along * along)));
}
function rand(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const looks = [
  ["cardigan", "lob", 0.9, 0.97, 11560281, 3228511, 16115924, "stud"],
  ["polo", "side", 1.06, 1.02, 2320232, 12297602, 15590350, "watch"],
  ["hood", "tail", 0.93, 0.93, 15325372, 4347248, 11912643, "stud"],
  ["blazer", "silver", 1.08, 1.04, 4410979, 3356996, 15789024, "spec"],
  ["tee", "cap", 0.95, 0.99, 12238274, 3425363, 3753563, "watch"],
  ["knit", "long", 0.87, 0.96, 5734556, 3552061, 14865596, "spec"],
  ["shirt", "part", 1.01, 0.99, 14805999, 3687766, 3624296, "tie"],
  ["jacket", "bun", 0.96, 0.98, 10913358, 4799813, 15328478, "stud"],
  ["stripe", "bob", 0.96, 1.01, 3099496, 13151373, 15788254, "watch"],
  ["hood", "crop", 1.11, 1.03, 4677724, 3421243, 12172212, "spec"],
  ["polo", "grey", 1.04, 1.05, 7754337, 6907481, 14470596, "watch"],
  ["coat", "wave", 0.92, 0.98, 6584169, 5455430, 15783613, "stud"]
];
function palette(T, look, rng, id) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const [, hair, , , shirt, pants, trim] = look;
  const skin = pick([14921098, 15382933, 14393984, 15844258, 14987153, 13538933]);
  const grey = hair === "silver" || hair === "grey";
  const colors = [
    skin,
    grey ? hair === "grey" ? 7762281 : 10065555 : pick([3680297, 4337965, 2368298, 3352104, 4994604]),
    shirt,
    pants,
    pick([5260613, 15656921, 3225152, 8409921]),
    pick([10046780, 8410173, 3032141, 4868188, 11897430, 4221051]),
    trim,
    15459803,
    2302248,
    10266023,
    id % 2 ? 10313044 : 11624026,
    4469817,
    9948634,
    7686209,
    5200488,
    14596231
  ];
  return colors.map((hex, i) => {
    const c = new T.Color(hex);
    if (i === 2 || i === 3 || i === 5) c.offsetHSL((rng() - 0.5) * 0.079, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.11);
    return c.toArray();
  });
}
function sculpt(T, palette2, fine, rng) {
  const points = [], colors = [], index = [], groups = {};
  const vertex = (q, k, value = 1) => {
    const c = palette2[k], v = value * (fine ? 0.97 + 0.06 * rng() : 1);
    colors.push(min(1, c[0] * v), min(1, c[1] * v), min(1, c[2] * v));
    points.push(...q);
    return points.length / 3 - 1;
  };
  function part(name, draw) {
    const start = points.length;
    draw();
    groups[name] = [start, points.length];
  }
  function loft(key, rows, n, warp) {
    let before;
    for (let j = 0; j < rows.length; j++) {
      const [y, w, d, value = 1, z = 0, x = 0, col = key] = rows[j], ring = [];
      const pole = w === 0 && d === 0;
      for (let i = 0; i < (pole ? 1 : n); i++) {
        const a = TAU * i / n, u = sin(a), v = cos(a), q = [x + u * w, y, z + v * d];
        const light = warp?.(q, j, u, v, a) ?? 1;
        ring.push(vertex(q, col, value * light));
      }
      if (before) {
        for (let i = 0; i < n; i++) {
          const l = before[i] ?? before[0], r = before[(i + 1) % n] ?? before[0], p = ring[i] ?? ring[0], t = ring[(i + 1) % n] ?? ring[0];
          if (l !== r) index.push(l, r, p);
          if (p !== t) index.push(r, t, p);
        }
      }
      before = ring;
    }
  }
  function bead(k, x, y, z, rx, ry, rz, n = 6, v = 1, r = 3) {
    const spans = [];
    for (let i = 0; i <= r; i++) {
      const t = PI * i / r, f = i === r ? 0 : sin(t);
      spans.push([y - ry * cos(t), rx * f, rz * f, v * (0.94 - 0.11 * cos(t)), z, x]);
    }
    loft(k, spans, n);
  }
  function cord(k, a, b, r, s = r, n = 4, v = 1) {
    const [X, , Z] = axes(a, b), base = points.length / 3;
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) {
      const angle = TAU * i / n, R = j ? s : r;
      vertex(plus(plus(j ? b : a, X, R * sin(angle)), Z, R * cos(angle)), k, v);
      if (j) {
        const l = base + i, h = base + (i + 1) % n;
        index.push(l, h, l + n, h, h + n, l + n);
      }
    }
  }
  function quad(k, a, b, c, d, v = 1, flip = false) {
    const i = vertex(a, k, v);
    vertex(b, k, v);
    vertex(c, k, v);
    vertex(d, k, v);
    if (flip) index.push(i, i + 2, i + 1, i, i + 3, i + 2);
    else index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function box(k, x, y, z, w, h, d, v = 1) {
    const a = x - w / 2, b = x + w / 2, r = y - h / 2, s = y + h / 2, u = z - d / 2, t = z + d / 2;
    quad(k, [a, r, t], [b, r, t], [b, s, t], [a, s, t], v);
    quad(k, [b, r, u], [a, r, u], [a, s, u], [b, s, u], v);
    quad(k, [a, r, u], [a, r, t], [a, s, t], [a, s, u], v * 0.93);
    quad(k, [b, r, t], [b, r, u], [b, s, u], [b, s, t], v * 0.98);
    quad(k, [a, s, t], [b, s, t], [b, s, u], [a, s, u], v * 1.12);
    quad(k, [a, r, u], [b, r, u], [b, r, t], [a, r, t], v * 0.7);
  }
  function tape(k, path, v = 1) {
    for (let i = 1; i < path.length; i++) {
      const [x, y, z, a] = path[i - 1], [X, Y, Z, b] = path[i];
      const L = [x - a, y, z], R = [x + a, y, z], l = [X - b, Y, Z], r = [X + b, Y, Z];
      quad(k, L, R, r, l, v);
      quad(k, L, l, r, R, v);
    }
  }
  function finish() {
    const g = new T.BufferGeometry();
    const buffer = (name, array, usage) => {
      const a = new T.BufferAttribute(new Float32Array(array), 3);
      if (usage) a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
    };
    buffer("position", points, true);
    buffer("color", colors, false);
    g.setIndex(index);
    g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    const src = p.slice(), nor = n.slice();
    for (let i = 0; i < nor.length; i += 3) if (hypot(nor[i], nor[i + 1], nor[i + 2]) < 0.01) nor[i + 1] = 1;
    function place(name, o, [r, u, f], sx = 1, sy = 1, sz = sx) {
      const range = groups[name];
      if (!range) return;
      const a = r[0] * sx, b = r[1] * sx, c = r[2] * sx, d = u[0] * sy, e = u[1] * sy, h = u[2] * sy, l = f[0] * sz, m = f[1] * sz, k = f[2] * sz;
      const ix = 1 / sx, iy = 1 / sy, iz = 1 / sz;
      for (let i = range[0]; i < range[1]; i += 3) {
        const x = src[i], y = src[i + 1], z = src[i + 2];
        p[i] = o[0] + a * x + d * y + l * z;
        p[i + 1] = o[1] + b * x + e * y + m * z;
        p[i + 2] = o[2] + c * x + h * y + k * z;
        const X = nor[i] * ix, Y = nor[i + 1] * iy, Z = nor[i + 2] * iz, W = 1 / sqrt(X * X + Y * Y + Z * Z);
        n[i] = (r[0] * X + u[0] * Y + f[0] * Z) * W;
        n[i + 1] = (r[1] * X + u[1] * Y + f[1] * Z) * W;
        n[i + 2] = (r[2] * X + u[2] * Y + f[2] * Z) * W;
      }
    }
    return { geometry: g, place, groups };
  }
  return { part, loft, bead, cord, quad, box, tape, finish };
}
function portrait(g, look, tier, id) {
  const { loft, bead, cord, quad } = g, [, cut, , , , , , extra] = look;
  const near = tier === 0, far = tier === 2, spec = extra === "spec";
  const mature = cut === "grey" || cut === "silver";
  const long = cut === "long" || cut === "wave" || cut === "lob" || cut === "bob";
  const tucked = cut === "bun" || cut === "tail", short = cut === "crop" || cut === "cap" || mature;
  const n = [20, 12, 7][tier], brow = [1e-3, 2e-3, 0, -2e-3][id % 4];
  const rows = near ? [
    [-0.113, 0, 0, 0.67, 0.063],
    [-0.107, 0.033, 0.039, 0.88, 0.057],
    [-0.089, mature ? 0.064 : 0.056, 0.062, 0.93, 0.037],
    [-0.064, 0.073, 0.08, 0.98, 0.023],
    [-0.046, 0.081, 0.09, 0.97, 0.016],
    [-0.023, 0.088, 0.098, 1, 8e-3],
    [-6e-3, 0.088, 0.097, 0.96, 7e-3],
    [9e-3, 0.087, 0.097, 1, 7e-3],
    [0.023, 0.09, 0.1, 1.02, 5e-3],
    [0.052, 0.09, 0.106, 1, 0],
    [0.081, 0.086, 0.101, 0.93, -3e-3],
    [0.106, 0.07, 0.075, 0.8, -5e-3],
    [0.123, 0, 0, 0.7]
  ] : far ? [
    [-0.11, 0, 0, 0.69, 0.051],
    [-0.071, 0.073, 0.081, 0.95, 0.025],
    [-0.01, 0.092, 0.101, 1, 9e-3],
    [0.073, 0.09, 0.102],
    [0.122, 0, 0]
  ] : [
    [-0.112, 0, 0, 0.68, 0.064],
    [-0.09, 0.052, 0.064, 0.8, 0.034],
    [-0.053, 0.08, 0.089, 1, 0.015],
    [-0.022, 0.089, 0.098, 1.01, 8e-3],
    [8e-3, 0.088, 0.098, 1, 7e-3],
    [0.04, 0.09, 0.105, 0.98, 1e-3],
    [0.083, 0.085, 0.102, 0.92],
    [0.122, 0, 0, 0.67]
  ];
  loft(0, rows, n, (q, j, u, v) => {
    if (v < 0) return 0.89;
    const [x, y] = q, eye = bell(abs(x), 0.034, 0.018) * bell(y, -4e-3, 0.015);
    if (!far) q[2] += 2e-3 * bell(x, 0, 0.018) - 28e-4 * eye + 2e-3 * bell(abs(x), 0.05, 0.02) * bell(y, -0.024, 0.025);
    return 1 - 0.23 * eye - 0.17 * bell(y, 0.06 - u * 0.015, 0.022) - 0.13 * bell(x, -0.017, 0.011) * bell(y, -0.029, 0.025);
  });
  if (!far) {
    loft(0, near ? [
      [-0.046, 0, 0, 0.57, 0.109],
      [-0.041, 0.013, 0.012, 0.76, 0.112],
      [-0.035, 0.014, 0.015, 1.04, 0.114],
      [-0.027, 9e-3, 0.013, 1.06, 0.112],
      [-9e-3, 8e-3, 9e-3, 0.99, 0.106],
      [0.016, 7e-3, 7e-3, 0.95, 0.101]
    ] : [
      [-0.042, 0, 0, 0.58, 0.112],
      [-0.035, 0.013, 0.013, 1, 0.114],
      [0.012, 7e-3, 6e-3, 0.96, 0.102]
    ], near ? 8 : 5);
  }
  for (const f of both) {
    const x = f * (id % 4 === 3 ? 0.033 : 0.034);
    const pt = (u, y, z = 0) => [x + f * u, y, 0.1005 + z - 0.41 * u - u * u * 6.5];
    const small = id === 3 || id === 9 || id === 6;
    const top = 35e-4 + brow * 0.15, low = small ? -36e-4 : -48e-4;
    if (near) {
      bead(0, f * 0.086, -0.012, -1e-3, 0.015, 0.031, 0.017, 7, 0.86);
      bead(13, f * 0.094, -0.013, 6e-3, 7e-3, 0.017, 0.01, 5, 0.9);
      if (extra === "stud") bead(9, f * 0.095, -0.043, 6e-3, 4e-3, 7e-3, 4e-3, 5, 1.38);
      const pa = pt(-0.014, -2e-3), pb = pt(-3e-3, low, 5e-4), pc = pt(0.014, brow - 15e-4), pd = pt(2e-3, top, 6e-4);
      quad(7, pa, pb, pc, pd, 0.78, f < 0);
      bead(11, x, 1e-4, 0.1014, 49e-4, 47e-4, 22e-4, 7, 0.65);
      bead(8, x, -1e-4, 0.1032, 31e-4, 37e-4, 12e-4, 6, 0.62);
      bead(7, x + 15e-4, 16e-4, 0.1043, 11e-4, 11e-4, 6e-4, 4, 1.25);
      cord(1, pa, pd, 9e-4, 16e-4, 4, 0.75);
      cord(1, pd, pc, 16e-4, 1e-3, 4, 0.71);
      cord(13, pb, pc, 7e-4, 5e-4, 3, 0.91);
      cord(11, pt(-0.017, 0.015, 1e-3), pt(3e-3, 0.019 + brow, 2e-3), 19e-4, 32e-4, 4, 0.75);
      cord(11, pt(3e-3, 0.019 + brow, 2e-3), pt(0.026, 0.014 + brow, 2e-3), 32e-4, 9e-4, 4, 0.84);
      bead(13, 8e-3 * f, -0.041, 0.122, 35e-4, 15e-4, 2e-3, 4, 0.7);
      if (mature) {
        cord(0, pt(0.015, -5e-3), pt(0.022, -7e-3), 1e-3, 7e-4, 3, 0.67);
        cord(0, [0.019 * f, -0.041, 0.105], [0.027 * f, -0.06, 0.099], 13e-4, 6e-4, 3, 0.72);
      }
    } else if (!far) {
      bead(0, f * 0.087, -0.015, 0, 0.013, 0.027, 0.014, 5, 0.87);
      cord(11, pt(-0.014, -1e-3, 15e-4), pt(0.014, brow - 1e-3, 15e-4), 2e-3, 27e-4, 4);
      bead(8, x, 0, 0.103, 5e-3, 4e-3, 3e-3, 5, 0.7);
      cord(11, pt(-0.014, 0.016, 3e-3), pt(0.02, 0.017 + brow, 3e-3), 28e-4, 18e-4, 4, 0.9);
    } else {
      const q = pt(0, 0, 2e-3);
      quad(11, [x - 0.012, 0, q[2] + f * 5e-3], [x + 0.012, 0, q[2] - f * 5e-3], [x + 9e-3, 5e-3, q[2] - f * 4e-3], [x - 9e-3, 4e-3, q[2] + f * 4e-3]);
    }
    if (spec && !far) {
      const ring = (t) => [x + 0.027 * cos(t), -4e-3 + 0.018 * sin(t), 0.122 - 6e-3 * f * cos(t)];
      const m = near ? 10 : 6;
      for (let j = 0; j < m; j++) cord(8, ring(j * TAU / m), ring((j + 1) * TAU / m), 19e-4, 19e-4, 3);
      cord(8, [f * 0.061, 0, 0.116], [f * 0.095, 1e-3, 6e-3], 2e-3, 2e-3, 3);
    }
    if (!far) {
      const y = -0.063 + 2e-3 * (id % 3 - 1);
      cord(10, [0, y, 0.1066], [0.019 * f, y + 15e-4, 0.101], 26e-4, 8e-4, 4, 0.73);
      if (near) {
        cord(10, [0, y - 4e-3, 0.107], [0.017 * f, y, 0.102], 26e-4, 1e-3, 4, 1.12);
        cord(13, [0, y - 12e-4, 0.109], [0.019 * f, y + 1e-3, 0.102], 9e-4, 7e-4, 3, 0.68);
      }
    }
  }
  if (spec && !far) cord(8, [-7e-3, 2e-3, 0.122], [7e-3, 2e-3, 0.122], 2e-3, 25e-4, 4);
  const hairRows = far ? [[-0.07, 0.094, 0.112, 0.84, -9e-3], [0.054, 0.11, 0.123, 1, -9e-3], [0.112, 0.087, 0.094, 1.2, -5e-3], [0.14, 0, 0, 1.15]] : [
    [-0.07, 0.092, 0.108, 0.79, -9e-3],
    [-5e-3, 0.102, 0.119, 0.92, -0.01],
    [0.042, 0.105, 0.121, 1.04, -8e-3],
    [0.087, 0.1, 0.114, 1.16, -6e-3],
    [0.115, 0.079, 0.09, 1.14, -5e-3],
    [0.136, 0.036, 0.047, 1.04],
    [0.14, 0, 0]
  ];
  const hem = cut === "bob" ? -0.125 : cut === "lob" ? -0.205 : long ? -0.195 : short ? -0.056 : -0.076;
  const split = cut === "part" || cut === "side" ? 1 : -1;
  loft(1, hairRows, [24, 14, 8][tier], (q, j, u, v, a) => {
    const fringe = ease((v - 0.055) / 0.67), rear = max(0, -v), slope = split * (short ? 5e-3 : 0.015) * u;
    if (!j) {
      const low = long ? hem + 0.029 * rear + 0.012 * sin(13 * u) : hem + 0.028 * (1 - rear) + 7e-3 * sin(7 * u) + 3e-3 * cos(17 * u);
      q[1] = mix(low, 0.061 + slope + (mature ? 0.013 : 0), fringe);
      q[0] += (long ? 9e-3 : -0.014) * u * (1 - fringe);
      q[2] += 9e-3 * v + rear * (long ? 0.012 : 0.041);
    } else if (j === 1) {
      q[1] += (far ? 0.026 : 0.073) * fringe + (long && !far ? -0.076 * (1 - fringe) : 0) + slope * fringe;
      q[0] += (long ? 0.01 : 0) * u;
    } else if (j === 2 && !far) q[1] += 0.034 * fringe + 0.5 * slope;
    else if (j > 2) q[0] += 9e-3 * split;
    return 0.91 + 0.12 * sin(9 * a + q[1] * 9) + 0.08 * cos(16 * a - q[1] * 11) + 0.29 * bell(q[1], 0.062 + u * 0.017, 0.034);
  });
  if (!far && cut !== "cap") {
    const count = near ? 5 : 2;
    for (let i = -count; i <= count; i++) {
      const u = i / count, x = 0.078 * u, z = 0.11 - 0.053 * u * u - 7e-3 * u ** 4;
      const h = (short ? 0.061 : 0.039) + 0.012 * sin(1.6 * u + id * 0.9) + 0.012 * split * u + (mature ? 0.014 : 0);
      const curve = (short ? 9e-3 : 0.029) * split * (1 - 0.68 * u * u);
      loft(1, [
        [h, 0, 0, 0.82, z, x - 3e-3],
        [h + 0.012, 0.011, 9e-3, 0.98, z - 3e-3, x],
        [0.089 + 7e-3 * u, 0.017, 0.013, 1.24 + 0.19 * cos(1.4 * i), z - 0.011, x * 0.96 + curve * 0.45],
        [0.12, 0, 0, 1, z - 0.05, x * 0.68 + curve]
      ], near ? 5 : 3);
    }
    for (const f of both) {
      cord(1, [f * 0.078, 0.06, 0.052], [f * 0.09, long ? -0.068 : -0.018, 0.032], 0.019, 5e-3, near ? 6 : 4);
      if (long) for (let i = 0; i < (near ? 3 : 1); i++) {
        const x = (0.088 + i * 5e-3) * f, z = 0.048 - 0.015 * i;
        loft(1, [
          [hem - 0.01 * i, 0, 0, 0.79, z - 0.039, x * 0.95],
          [hem * 0.74, 0.012, 0.017, 0.86, z - 0.011, x * 1.08],
          [-0.018, 0.012, 0.014, 1.23, z, x * 1.09],
          [0.036, 0.013, 0.018, 1.07, z + 5e-3, x],
          [0.07, 0, 0, 0.88, z + 6e-3, x * 0.92]
        ], near ? 5 : 3);
      }
    }
  }
  if (tucked) {
    bead(1, 0, 0.062, -0.11, 0.057, 0.066, 0.057, near ? 10 : 6, 0.98, near ? 5 : 3);
    if (cut === "tail") {
      loft(1, [[-0.23, 0, 0, 0.66, -0.136, 0.029], [-0.18, 0.046, 0.035, 0.98, -0.159, 0.018], [-0.07, 0.042, 0.043, 1.06, -0.166], [0.042, 0.031, 0.03, 0.83, -0.143]], near ? 9 : 5);
      if (!far) bead(6, 0, 0.027, -0.145, 0.034, 0.014, 0.034, 6);
    } else if (!far) cord(6, [-0.042, 0.034, -0.14], [0.042, 0.034, -0.139], 4e-3);
  }
  if (cut === "cap") {
    loft(6, [[0.051, 0.113, 0.129, 0.66], [0.071, 0.113, 0.13, 0.93], [0.115, 0.098, 0.117, 1.05], [0.144, 0.057, 0.067, 1.07], [0.156, 0, 0]], near ? 13 : 7);
    bead(6, 0, 0.064, 0.125, 0.102, 9e-3, 0.075, near ? 10 : 5, 0.78);
    if (!far) quad(7, [-0.02, 0.087, 0.128], [0.02, 0.087, 0.128], [0.018, 0.106, 0.121], [-0.018, 0.106, 0.121]);
  }
}
function wardrobe(g, look, tier, bag, id) {
  const { loft, bead, cord, part, quad, box, tape } = g;
  const [kind, cut, , , , , , extra] = look;
  const near = tier === 0, far = tier === 2, coat = ["coat", "jacket", "cardigan", "blazer"].includes(kind);
  const hood = kind === "hood", formal = kind === "shirt" || kind === "polo" || kind === "blazer";
  const long = cut === "long" || cut === "wave";
  const waist = coat || hood ? 0.173 : extra === "stud" ? 0.149 : 0.164, n = [18, 11, 7][tier];
  part("seat", () => {
    loft(3, [[-0.105, 0, 0, 0.66, -0.015], [-0.091, 0.126, 0.103, 0.72, -0.018], [-0.048, 0.172, 0.133, 0.91, -9e-3], [0.027, 0.176, 0.134, 0.92], [0.075, 0.143, 0.111, 0.67]], n);
  });
  part("chest", () => {
    const hem = coat ? -0.061 : kind === "shirt" ? 0.019 : -0.01;
    const rows = near ? [
      [hem, 0.181, 0.146, 0.65],
      [hem + 0.011, 0.19, 0.151, 0.99],
      [hem + 0.022, 0.188, 0.149, 1.08],
      [hem + 0.032, 0.181, 0.144, 0.81],
      [0.071, 0.181, 0.14, 0.94],
      [0.092, 0.174, 0.133, 0.82],
      [0.104, 0.177, 0.142, 1.08],
      [0.122, 0.17, 0.137, 0.88],
      [0.174, waist, 0.13, 1],
      [0.235, waist + 2e-3, 0.134, 1.01],
      [0.316, 0.183, 0.145, 0.98],
      [0.376, 0.192, 0.15, 1.04],
      [0.435, 0.196, 0.138, 1.04],
      [0.486, 0.197, 0.112, 0.98],
      [0.515, 0.173, 0.101, 1.11],
      [0.541, 0.109, 0.083, 0.87],
      [0.55, 0.051, 0.062, 0.57]
    ] : far ? [[hem, 0.192, 0.155, 0.74], [0.179, waist, 0.134], [0.408, 0.202, 0.154], [0.501, 0.181, 0.119], [0.55, 0.065, 0.07, 0.72]] : [
      [hem, 0.192, 0.151, 0.78],
      [hem + 0.021, 0.189, 0.151, 1.03],
      [0.096, 0.179, 0.142, 0.86],
      [0.176, waist, 0.128],
      [0.312, 0.185, 0.148],
      [0.392, 0.193, 0.146, 1.05],
      [0.49, 0.198, 0.119, 0.97],
      [0.532, 0.145, 0.093, 1.08],
      [0.551, 0.057, 0.064, 0.7]
    ];
    if (kind === "stripe" && !far) for (let j = 3; j < rows.length - 1; j += 2) rows[j][6] = 6;
    loft(2, rows, n, (q, j, u, v, a) => {
      const neck = bell(q[1], 0.55, 0.08) * bell(q[0], 0, 0.098);
      const arms = bell(abs(q[0]), 0.18, 0.038) * bell(q[1], 0.334, 0.238);
      const strap = bag === "pack" ? bell(abs(q[0]), 0.12, 0.029) * ease((q[1] - 0.22) * 6) : 0;
      if (near) {
        const creases = 38e-4 * sin(8 * a + q[1] * 7) + 32e-4 * cos(11 * a - q[1] * 3);
        q[1] += 9e-3 * sin(3 * u + j * 0.43) * v;
        q[0] += creases * u;
        q[2] += (creases + 3e-3 * sin(j * 3 + 4 * u)) * v;
      }
      return 1 - 0.27 * neck - 0.25 * arms - 0.34 * strap;
    });
    loft(0, [[0.525, 0.071, 0.072, 0.53], [0.587, 0.056, 0.058, 0.81, 9e-3], [0.69, 0.053, 0.057, 0.57, 0.017]], far ? 5 : 9);
    if (!far) {
      loft(hood || kind === "polo" ? 2 : 6, [[0.531, 0.098, 0.091, 0.73], [0.553, 0.093, 0.085, 1.13], [0.559, 0.058, 0.065, 0.68]], n);
      if (coat) {
        const a = kind === "cardigan" ? 0.058 : 0.076;
        tape(6, [[0, 0.547, 0.092, a], [0, 0.482, 0.122, 0.061], [0, 0.403, 0.157, 0.043], [0, 0.32, 0.152, 0.027], [0, 0.258, 0.144, 4e-3]]);
        for (const f of both) tape(2, [
          [f * 0.071, 0.537, 0.068, 0.023],
          [f * 0.073, 0.49, 0.119, 0.028],
          [f * 0.056, 0.421, 0.153, 0.024],
          [f * 0.028, 0.336, 0.157, 0.021],
          [0, 0.249, 0.144, 7e-3]
        ], 1.22);
        if (near) {
          tape(2, [[0, 0.276, 0.144, 8e-3], [0, 0.185, 0.138, 8e-3], [0, 0.119, 0.144, 8e-3], [0, 0.058, 0.151, 8e-3], [0, hem + 9e-3, 0.158, 8e-3]], 0.71);
          for (let j = 0; j < 3; j++) bead(11, 0.012, 0.229 - 0.069 * j, 0.15, 7e-3, 7e-3, 4e-3, 5);
          for (const f of both) cord(2, [f * 0.14, 0.164, 0.079], [f * 0.088, 0.095, 0.127], 6e-3, 6e-3, 4, 0.55);
        }
      }
      if (formal) for (const f of both) {
        const cloth = kind === "polo" ? 2 : 6;
        tape(cloth, [[f * 0.061, 0.548, 0.071, 0.018], [f * 0.064, 0.557, 0.07, 0.019], [f * 0.059, 0.527, 0.106, 0.026], [f * 0.046, 0.481, 0.129, 3e-3]], cloth === 2 ? 1.35 : 0.92);
        if (near) cord(cloth, [f * 0.033, 0.527, 0.105], [f * 0.044, 0.482, 0.13], 2e-3, 2e-3, 4, 0.68);
      }
      if (extra === "tie") {
        tape(6, [
          [0, 0.523, 0.115, 0.019],
          [0, 0.494, 0.137, 0.013],
          [0, 0.427, 0.15, 0.017],
          [0, 0.354, 0.16, 0.021],
          [0, 0.212, 0.144, 0.03],
          [0, 0.139, 0.144, 0.033],
          [0, 0.11, 0.151, 1e-3]
        ], 0.92);
        if (near) for (let j = 0; j < 3; j++) cord(7, [-0.024, 0.224 + j * 0.043, 0.154], [0.021, 0.244 + j * 0.043, 0.154], 2e-3);
      }
      if (hood) {
        bead(2, 0, 0.498, -0.087, 0.148, 0.087, 0.103, near ? 10 : 6, 0.86);
        if (near) for (const s of both) {
          cord(7, [s * 0.051, 0.537, 0.083], [s * 0.056, 0.43, 0.153], 35e-4);
          cord(7, [s * 0.056, 0.43, 0.153], [s * 0.045, 0.298 + 0.026 * s, 0.161], 3e-3);
        }
      }
      if (kind === "polo") for (let j = 0; j < 3; j++) bead(7, 0, 0.459 - 0.033 * j, 0.14 + 6e-3 * j, 5e-3, 5e-3, 3e-3, 4, 0.94);
      if (kind === "tee") box(6, 0.072, 0.369, 0.141, 0.067, 0.038, 6e-3, 0.87);
    }
    if (long) {
      const wave = cut === "wave";
      const r = far ? [[0.215, 0.119, 0.021, 0.77, -0.137], [0.436, 0.133, 0.043, 0.94, -0.12], [0.706, 0.081, 0.067, 1, -0.049]] : [
        [0.176, 0.092, 0.018, 0.8, -0.146],
        [0.238, 0.125, 0.038, 0.94, -0.152],
        [0.365, 0.144, 0.044, 1, -0.151],
        [0.475, 0.129, 0.046, 0.94, -0.121],
        [0.546, 0.113, 0.053, 1.1, -0.085],
        [0.68, 0.09, 0.053, 0.8, -0.063],
        [0.722, 0.052, 0.04, 0.73, -0.05]
      ];
      loft(1, r, [16, 9, 5][tier], (q, j, u, v, a) => {
        q[0] += (wave ? 0.016 : 4e-3) * sin(j * 2.35 + u);
        q[2] += 0.041 * u * u + 8e-3 * cos(u * 14 + j * 0.63);
        q[1] += 0.014 * sin(u * 13 + j * 0.41);
        return 0.98 + 0.15 * sin(a * 9 + q[1] * 11) + 0.16 * bell(q[1], 0.43, 0.034);
      });
      if (!far) for (const s of both) tape(1, [
        [s * 0.082, 0.67, 0.041, 0.013],
        [s * 0.107, 0.554, 0.078, 0.02],
        [s * 0.111, 0.478, 0.128, 0.021],
        [s * 0.106, 0.365, 0.15, 0.019],
        [s * 0.09, 0.29, 0.151, 1e-3]
      ], 0.91);
    }
    if (bag === "pack") {
      loft(5, [
        [0.057, 0, 0, 0.62, -0.175],
        [0.087, 0.123, 0.078, 0.82, -0.171],
        [0.203, 0.148, 0.094, 1, -0.167],
        [0.397, 0.132, 0.093, 1, -0.145],
        [0.461, 0.093, 0.061, 1.14, -0.124],
        [0.48, 0, 0, 0.93, -0.125]
      ], far ? 5 : 10);
      if (!far) {
        box(5, 0, 0.207, -0.251, 0.215, 0.15, 0.06, 0.89);
        box(8, 0, 0.263, -0.283, 0.194, 0.01, 4e-3);
        if (near) {
          box(9, 0.076, 0.249, -0.287, 0.01, 0.027, 4e-3);
          box(6, 0, 0.367, -0.245, 0.046, 0.024, 6e-3);
        }
      }
      for (const f of both) {
        const path = [
          [f * 0.109, 0.383, -0.17, 0.029],
          [f * 0.122, 0.523, -0.073, 0.026],
          [f * 0.115, 0.546, 0.025, 0.024],
          [f * 0.113, 0.51, 0.101, 0.025],
          [f * 0.111, 0.443, 0.134, 0.022],
          [f * 0.117, 0.361, 0.14, 0.023],
          [f * 0.129, 0.289, 0.124, 0.022],
          [f * 0.18, 0.147, 0.011, 0.015],
          [f * 0.132, 0.14, -0.16, 0.015]
        ];
        tape(5, far ? [path[0], path[2], path[4], path[6], path[8]] : path);
        if (near) {
          box(8, 0.116 * f, 0.36, 0.148, 0.044, 0.029, 0.012);
          box(9, 0.116 * f, 0.364, 0.155, 0.029, 0.01, 5e-3);
          cord(5, [0.124 * f, 0.177, -0.218], [0.124 * f, 0.374, -0.197], 6e-3, 5e-3, 4, 1.46);
        }
      }
    }
    if (bag === "bag") {
      const path = [
        [0.103, 0.437, -0.119, 0.021],
        [0.104, 0.523, -0.074, 0.021],
        [0.112, 0.548, 0.026, 0.019],
        [0.103, 0.496, 0.113, 0.019],
        [0.058, 0.418, 0.157, 0.019],
        [6e-3, 0.341, 0.164, 0.019],
        [-0.071, 0.218, 0.144, 0.02],
        [-0.141, 0.124, 0.11, 0.021],
        [-0.183, 0.06, 0.096, 0.02]
      ];
      tape(5, far ? [path[0], path[2], path[4], path[6], path[8]] : path, 0.9);
      loft(5, [[-0.106, 0, 0, 0.72, 0.045, -0.19], [-0.087, 0.056, 0.124, 0.88, 0.048, -0.187], [0.052, 0.053, 0.134, 0.98, 0.049, -0.177], [0.097, 0.042, 0.107, 1.13, 0.043, -0.164], [0.099, 0, 0, 0.8, 0.04, -0.155]], far ? 5 : 9);
      if (!far) {
        box(5, -0.226, 0.021, 0.048, 0.025, 0.103, 0.202, 1.11);
        box(9, -0.241, -0.018, 0.061, 0.01, 0.03, 0.039);
        cord(8, [-0.202, 0.075, -0.044], [-0.203, 0.074, 0.144], 4e-3);
      }
    }
  });
}
function limbs(g, look, tier, s, phone, umbrella) {
  const { part, loft, bead, cord, box, quad } = g;
  const [kind, , , , , , , extra] = look, short = ["polo", "tee", "stripe"].includes(kind);
  const near = tier === 0, far = tier === 2, n = [11, 8, 5][tier];
  const crease = (q, j, u, v, a) => {
    if (!near) return 1;
    q[1] += 75e-4 * sin(a * 2 + j * 0.41);
    const wave = 24e-4 * sin(a * 5 + j);
    q[0] += wave * u;
    q[2] += wave * v;
    return 0.98 + 0.08 * cos(a * 3 + j * 0.4);
  };
  part("thigh" + s, () => {
    const rows = far ? [[-0.042, 0.04, 0.04, 0.8], [0, 0.069, 0.077], [0.35, 0.094, 0.102], [0.437, 0.075, 0.091, 0.76]] : [
      [-0.049, 0, 0, 0.75],
      [-0.029, 0.057, 0.059, 0.78],
      [5e-3, 0.071, 0.074, 1.04],
      [0.05, 0.073, 0.076, 0.91],
      [0.195, 0.084, 0.089],
      [0.319, 0.094, 0.101],
      [0.401, 0.091, 0.099, 0.83],
      [0.437, 0.072, 0.079, 0.69]
    ];
    if (near) rows.splice(3, 0, [0.028, 0.079, 0.08, 1.04], [0.037, 0.07, 0.075, 0.79]);
    loft(3, rows, n, crease);
    if (near) cord(3, [s * 0.074, 0.062, 6e-3], [s * 0.094, 0.341, 0.012], 32e-4, 34e-4, 4, 0.68);
  });
  part("shin" + s, () => {
    const rows = far ? [[0, 0.06, 0.063, 0.73], [0.27, 0.067, 0.072], [0.405, 0.07, 0.074, 0.96], [0.455, 0, 0, 0.74]] : [
      [-8e-3, 0.052, 0.063, 0.65],
      [0.018, 0.061, 0.069, 0.96],
      [0.052, 0.057, 0.064, 0.92],
      [0.15, 0.056, 0.062, 1, -0.012],
      [0.268, 0.068, 0.078, 1.04, -0.015],
      [0.357, 0.064, 0.065, 0.91],
      [0.405, 0.069, 0.07, 1.02],
      [0.457, 0, 0, 0.82]
    ];
    if (near) {
      rows.splice(2, 0, [0.027, 0.064, 0.07, 1.08], [0.039, 0.057, 0.064, 0.78]);
      rows.splice(8, 0, [0.319, 0.065, 0.067, 0.86, -5e-3], [0.34, 0.07, 0.073, 1.07]);
    }
    loft(3, rows, n, crease);
    if (near) cord(3, [s * 0.061, 0.044, 2e-3], [s * 0.068, 0.31, 3e-3], 27e-4, 31e-4, 4, 0.68);
  });
  part("shoe" + s, () => {
    const rows = far ? [[0, 0, 0, 0.65, 0.049], [0, 0.061, 0.132, 0.88, 0.052, 0, 7], [0.028, 0.064, 0.136, 0.92, 0.054, 0, 7], [0.071, 0.057, 0.121, 1, 0.04], [0.109, 0.047, 0.058, 0.82]] : [
      [0, 0, 0, 0.65, 0.049, 0, 8],
      [0, 0.061, 0.131, 0.72, 0.05, 0, 8],
      [8e-3, 0.064, 0.138, 0.92, 0.054, 0, 7],
      [0.025, 0.064, 0.14, 1.06, 0.054, 0, 7],
      [0.028, 0.063, 0.138, 0.84, 0.054],
      [0.052, 0.061, 0.136, 1, 0.055],
      [0.072, 0.056, 0.119, 1.03, 0.041],
      [0.097, 0.05, 0.078, 0.88, 0.011],
      [0.112, 0.047, 0.057, 0.91, 0],
      [0.114, 0, 0, 0.57]
    ];
    if (!near && !far) rows.splice(2, 1);
    loft(4, rows, [12, 8, 6][tier], (q, j, u, v) => {
      q[0] *= 1 + 0.09 * v + 0.18 * (1 - abs(u));
      q[2] += 0.019 * v * (1 - abs(v));
      return 1;
    });
    if (!far) {
      for (let j = 0; j < (near ? 4 : 2); j++) {
        const z = 0.061 + 0.015 * j, y = 0.101 - 61e-4 * j;
        cord(7, [-0.03, y - 4e-3, z], [0.028, y - 3e-3, z + 6e-3], 25e-4, 22e-4, 3, 0.94);
      }
      if (near) quad(6, [-0.022, 0.052, -0.079], [0.022, 0.052, -0.079], [0.022, 0.078, -0.072], [-0.022, 0.078, -0.072], 0.86, true);
    }
  });
  part("bicep" + s, () => {
    const rows = far ? [
      [-0.04, 0.025, 0.027, 0.72, 0, 0, short ? 0 : 2],
      [0, 0.052, 0.055, 0.96, 0, 0, short ? 0 : 2],
      [0.198, 0.069, 0.071],
      [0.302, 0.069, 0.071],
      [0.357, 0, 0]
    ] : [
      [-0.045, 0, 0, 0.73],
      [-0.023, 0.043, 0.052, 0.82],
      [0.031, 0.05, 0.053, 0.94],
      [0.085, 0.055, 0.057, 1],
      [0.099, 0.061, 0.064, 0.88],
      [0.162, 0.064, 0.068, 0.98],
      [0.251, 0.069, 0.074, 1.06],
      [0.304, 0.069, 0.071],
      [0.342, 0.049, 0.056, 1.07],
      [0.363, 0, 0, 0.97]
    ];
    if (short && !far) {
      for (let i = 0; i < 4; i++) rows[i][6] = 0;
      rows.splice(4, 0, [0.094, 0.056, 0.057, 0.76, 0, 0, 0], [0.094, 0.064, 0.066, 0.81], [0.113, 0.063, 0.067, 1.08]);
    } else if (near && !short) rows.splice(3, 0, [0.047, 0.059, 0.06, 1.05], [0.059, 0.057, 0.055, 0.85]);
    if (!near && !far) rows.splice(-4, 1);
    loft(2, rows, [10, 6, 5][tier], crease);
  });
  part("forearm" + s, () => {
    const k = short ? 0 : 2;
    const rows = far ? [[0, 0.035, 0.032, 0.97], [0.172, 0.05, 0.052], [0.279, 0.048, 0.054], [0.315, 0, 0, 0.76]] : [
      [-0.011, 0.027, 0.028, 0.84, 0, 0, 0],
      [0.022, 0.033, 0.031, 1, 0, 0, 0],
      [0.044, 0.035, 0.036, 0.84],
      [0.084, 0.039, 0.04, 0.97],
      [0.177, 0.047, 0.048, 1],
      [0.239, 0.05, 0.053, 0.98],
      [0.275, 0.046, 0.053, 1],
      [0.32, 0, 0, 0.76]
    ];
    if (!short && !far) rows.splice(2, 0, [0.022, 0.042, 0.042, 0.72], [0.035, 0.042, 0.041, 1.08]);
    if (near && !short) rows.splice(7, 0, [0.192, 0.055, 0.053, 1.09], [0.204, 0.05, 0.05, 0.74]);
    loft(k, rows, [9, 6, 5][tier], short ? null : crease);
    if (extra === "watch" && s < 0 && !far) {
      loft(8, [[0.017, 0.039, 0.039], [0.038, 0.039, 0.039]], 7);
      box(9, -0.036, 0.028, 1e-3, 0.011, 0.042, 0.034);
      box(8, -0.044, 0.029, 1e-3, 7e-3, 0.033, 0.026);
    }
  });
  part("hand" + s, () => {
    if (far) {
      bead(0, 0, -9e-3, 2e-3, 0.031, 0.083, 0.044, 5);
      return;
    }
    loft(0, [[-0.056, 0, 0, 0.82], [-0.034, 0.024, 0.038, 0.96], [-6e-3, 0.026, 0.042, 1.02], [0.046, 0.024, 0.033, 0.97], [0.079, 0.026, 0.028, 0.83]], near ? 8 : 6);
    if (near) {
      for (let j = 0; j < 4; j++) {
        const z = (j - 1.5) * 0.018, l = [0.079, 0.09, 0.096, 0.087][j];
        loft(0, [
          [-l - 6e-3, 0, 0, 0.85, z, -0.018 * s],
          [-l, 8e-3, 8e-3, 0.98, z, -0.017 * s],
          [-0.056, 0.01, 9e-3, 0.99, z, -2e-3 * s],
          [-0.032, 0.01, 0.01, 0.96, z, 8e-3 * s]
        ], 5);
      }
    } else bead(0, -7e-3 * s, -0.054, 1e-3, 0.02, 0.036, 0.034, 5, 0.94);
    cord(0, [-0.011 * s, 0.024, 0.026], [-0.026 * s, -0.024, 0.036], 0.014, 0.011, 5);
    bead(0, -0.026 * s, -0.021, 0.036, 0.012, 0.019, 0.012, 5, 0.94);
  });
  if (phone) part("phone", () => {
    box(8, 0, 0, 0, 0.075, 0.151, 0.013);
    if (far) return;
    box(12, 0, 0, -7e-3, 0.069, 0.137, 2e-3);
    box(11, -0.018, 0.049, 8e-3, 0.031, 0.038, 4e-3);
    if (near) {
      box(8, 0, 0.063, -8e-3, 0.024, 5e-3, 2e-3);
      for (let i = 0; i < 3; i++) box(i === 1 ? 7 : 6, i === 1 ? 7e-3 : -6e-3, 0.03 - i * 0.028, -88e-4, 0.045, 0.014, 1e-3, 0.92);
      for (const f of both) bead(8, -0.018, 0.049 + 9e-3 * f, 0.011, 7e-3, 7e-3, 2e-3, 6);
    }
  });
  if (umbrella) part("umbrella", () => {
    const slices = near ? 10 : far ? 4 : 7;
    loft(
      5,
      [[-0.678, 0, 0, 0.56], [-0.646, 0.014, 0.014, 0.76], [-0.298, 0.034, 0.034, 0.97], [-0.169, 0.041, 0.042, 0.93], [-0.129, 0.05, 0.05, 1.07], [-0.117, 0, 0, 0.67]],
      slices,
      (q, j, u, v, a) => {
        q[1] += j === 4 ? 0.016 * cos(5 * a) : 0;
        return 0.91 + 0.26 * cos(5 * a);
      }
    );
    cord(9, [0, -0.701, 0], [0, 0.021, 0], 4e-3, 5e-3, far ? 4 : 6);
    cord(11, [0, -0.061, 0], [0, 0.04, 0], 0.014, 0.015, far ? 4 : 6);
    if (!far) {
      loft(8, [[-0.25, 0.04, 0.04, 0.81], [-0.233, 0.04, 0.04, 1]], slices);
      let start = [0, 0.04, 0];
      for (let j = 1; j <= 5; j++) {
        const p = [0, 0.038 + 0.039 * sin(j * PI / 5), 0.036 * (1 - cos(j * PI / 5))];
        cord(11, start, p, 0.012, 0.012, near ? 6 : 4);
        start = p;
      }
      cord(11, start, [0, 6e-3, 0.072], 0.012, 0.01);
    }
  });
}
export function avatar135(T, person = {}, tier = 0) {
  const id = (person.id ?? 0) % looks.length, look = looks[id];
  const h = person.height ?? 1.69, seed = person.seed ?? 92871 + 24 * id, random = rand(seed);
  const sy = h / 1.7, sx = look[2] * (0.54 + 0.46 * sy) * (0.968 + 0.064 * random()), head = 0.76 + 0.24 * sy;
  const phase = random() * TAU;
  const phone = person.action === "phone", bag = person.bag, umbrella = bag === "umbrella";
  const g = sculpt(T, palette(T, look, random, id), tier === 0, rand(seed + 17));
  g.part("face", () => portrait(g, look, tier, id));
  wardrobe(g, look, tier, bag, id);
  for (const s of both) limbs(g, look, tier, s, phone && s < 0, umbrella && s === (phone ? 1 : -1));
  const { geometry, place, groups } = g.finish();
  const { position, normal } = geometry.attributes;
  geometry.userData.soles = both.map((s) => {
    const [a, b] = groups["shoe" + s], indices = [];
    for (let j = a / 3; j < b / 3; j++) if (position.getY(j) === 0) indices.push(j);
    return indices;
  });
  geometry.userData.parts = Object.fromEntries(Object.entries(groups).map(([k, [a, b]]) => [k, [a / 3, b / 3]]));
  function press(name, plane) {
    const [a, b] = groups[name], p = position.array, n = normal.array;
    for (let i = a; i < b; i += 3) {
      const d = p[i + 1] - plane;
      if (d >= 0.018) continue;
      const r = max(0, (d + 0.018) / 0.036);
      p[i + 1] = plane + 0.018 * r * r;
      const x = n[i] * r, y = n[i + 1], z = n[i + 2] * r;
      const inv = 1 / (sqrt(x * x + y * y + z * z) || 1);
      n[i] = x * inv;
      n[i + 1] = y * inv;
      n[i + 2] = z * inv;
    }
  }
  const crown = look[1] === "cap" ? 0.156 : 0.14, hipUp = 0.516 * h, ankle = 0.078 * sy;
  const leg = hipUp - ankle + 6e-3, legA = leg * 0.501, legB = leg - legA;
  const shoulder = 0.459, shoulderX = 0.173;
  const home = rotated();
  function link(name, a, b, rest, thickness = sx) {
    const len = max(2e-3, hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    place(name, a, axes(a, b), thickness, len / rest, thickness);
  }
  function pose(state = {}) {
    const { feet, footYaw, grip, seatHeight = 0.44, time = 0, shift = 0, turn = 0 } = state, sit = clamp(state.sit || 0);
    const swing = (state.swing || 0) * (1 - sit), grab = clamp(state.hold || 0), reading = phone ? clamp(state.phone || 0) : 0;
    const ankles = [], soles = [];
    let target = hipUp;
    for (let i = 0; i < 2; i++) {
      const s = both[i], foot = feet?.[i] ?? [s * 0.098 * sx, 0, 0.38 * sit];
      soles.push(foot);
      const a = [foot[0], foot[1] + ankle, foot[2]];
      ankles.push(a);
      const side = a[0] - shift - s * 0.085 * sx;
      target = min(target, a[1] + sqrt(max(1e-3, leg * leg - side * side - a[2] * a[2])) - 2e-3);
    }
    const hip = [shift, mix(max(hipUp - 0.092, target), seatHeight + 0.105 * sy, sit), 0];
    const leaning = 0.047 * reading + 0.047 * sit + 0.17 * 4 * sit * (1 - sit) + 0.02 * abs(swing);
    const trunk = rotated(0.067 * swing, leaning);
    const headAt = project(hip, trunk, 0, h - hipUp - crown * head, 0.022 + 0.036 * reading);
    const nod = 0.011 * (sin(time * 1.43 + phase) - sin(phase)) + 0.37 * reading - 0.045 * grab;
    place("face", headAt, rotated(turn + 0.041 * swing, leaning + nod), head * look[3], head, head);
    place("seat", hip, home, sx, sy, sx);
    place("chest", hip, trunk, sx, sy, sx);
    if (sit > 0) {
      const [a, b] = groups.chest;
      for (let k = a; k < b; k += 3) {
        const y = position.array[k + 1] - hip[1], x = position.array[k] - shift, z = position.array[k + 2];
        if (y >= 0.19 || z <= 0.015) continue;
        const front = ease((z - 0.015) / 0.083), bend2 = ease((0.19 - y) / 0.185);
        const u = ease(sit * 1.6) * front * bend2;
        position.array[k + 1] += u * (0.079 + 0.014 * bell(abs(x), 0.092, 0.044));
        position.array[k + 2] += u * 0.011;
      }
    }
    for (let i = 0; i < 2; i++) {
      const s = both[i], a = ankles[i], seat = plus(hip, [s * 0.085 * sx, 0, 0]);
      const knee = bend(seat, a, legA, legB, [s * 0.076, 0, 1]);
      knee[1] = mix(knee[1], seatHeight + 0.076 * sy, sit * sit);
      knee[2] = mix(knee[2], 0.398 * sy, sit * sit);
      link("thigh" + s, knee, seat, 0.401);
      if (sit > 0.46) press("thigh" + s, seatHeight);
      link("shin" + s, a, knee, 0.405);
      place("shoe" + s, soles[i], footYaw?.[i] ? rotated(footYaw[i]) : home, 0.57 + 0.43 * sy, sy, 0.57 + 0.43 * sy);
      const shoulderAt = project(hip, trunk, s * shoulderX * sx, shoulder * sy, 0);
      const carry = umbrella && s === (phone ? 1 : -1), lookAt = s < 0 ? reading : 0, hold = s > 0 ? grab : 0;
      const stride = (-s * swing * (carry ? 0.086 : 0.2) + 0.011 * sin(time * 1.58 + phase + s * 0.72)) * sy;
      const away = s < 0 && bag === "bag" ? 0.044 : 0;
      const relaxed = [shift + s * ((0.227 + away) * sx + 4e-3 * abs(swing)), hip[1] - 0.135 * sy + 0.29 * abs(stride), 0.043 + stride];
      const lap = [shift + s * 0.113 * sx, hip[1] + 0.132 * sy, 0.222 * sy];
      let palm = lerp(relaxed, lap, sit);
      if (carry) palm = lerp(palm, [shift + s * 0.216 * sx, hip[1] + 0.179 * sy, 0.177 * sy], sit);
      if (lookAt) palm = lerp(palm, [shift - 0.078 * sx, hip[1] + 0.303 * sy, 0.322 * sy], lookAt);
      if (hold) palm = lerp(palm, grip ?? [0.211 * sx, h + 0.063, 0.156], hold);
      const pitch = mix(mix(-0.12 - sit * 1.53, -2.23, lookAt), -2.81, hold);
      const hand = rotated(-s * (sit * 0.42 + lookAt * 0.43), pitch);
      const wrist = project(palm, hand, 0, 0.067 * sy, 0);
      const elbow = bend(shoulderAt, wrist, 0.304 * sy, 0.27 * sy, [s * (0.27 + 0.46 * hold), -0.53 - 0.37 * lookAt, -1]);
      link("bicep" + s, elbow, shoulderAt, 0.304, sx * 0.945);
      link("forearm" + s, wrist, elbow, 0.275);
      place("hand" + s, palm, hand, sy, sy, sy);
      if (s < 0 && phone) {
        const block = plus(palm, [0.038 * lookAt, 0.03 * lookAt, 0.017 + 0.012 * lookAt]);
        place("phone", block, rotated(mix(-1.47, -0.093, lookAt), mix(-0.08, 0.54, lookAt)));
      }
      if (carry) {
        const origin = plus(palm, [s * 0.014, 0, 0]);
        place("umbrella", origin, rotated(0, -0.17 - 0.33 * sit), 1, min(1, (origin[1] - 0.018) / 0.701), 1);
      }
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, h * 0.5, 0), h * 0.63 + 0.13);
  pose();
  return { geometry, pose };
}
