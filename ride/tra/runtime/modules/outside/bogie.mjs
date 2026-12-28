// 近看用的轉向架：輪緣、踏面、軸箱、螺旋彈簧、空氣彈簧、牽引拉桿與避震器。輪對另成一份，會跟著車速轉。
const TAU = Math.PI * 2;
export function bogieParts(T, { wheel, axle, rail }, low) {
  const N = low ? 20 : 40, r = wheel / 2, half = rail / 2 + .037, DUST = new T.Color('#43372d'); let seed = 7; // 煞車粉與塵土，每個零件沾的多寡不同
  const bag = () => ({ p: [], n: [], c: [] }), v = new T.Vector3();
  function put(b, g, m, color) {
    const s = g.index ? g.toNonIndexed() : g, P = s.attributes.position, Q = s.attributes.normal, nm = new T.Matrix3().getNormalMatrix(m), c = new T.Color(color).lerp(DUST, .34 + .24 * (seed = seed * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z); const k = Math.abs(v.x) < half - .12 ? .55 : 1; // 兩輪之間照不太到光
      v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); b.c.push(c.r * k, c.g * k, c.b * k);
    }
    g.dispose(); if (s !== g) s.dispose();
  }
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
  const box = (b, x, y, z, w, h, l, c, rx = 0) => put(b, new T.BoxGeometry(w, h, l), at(x, y, z, rx), c);
  const tube = (b, x, y, z, R, len, c, k = N, dir = 'x', R2 = R) => put(b, new T.CylinderGeometry(R, R2, len, k), at(x, y, z, 0, 0, dir === 'x' ? Math.PI / 2 : 0), c);
  // 兩點之間的桿件
  function bar(b, a, z, R, c, k = 8) {
    const A = new T.Vector3(...a), B = new T.Vector3(...z), d = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
    put(b, new T.CylinderGeometry(R, R, d.length(), k), new T.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)), c);
  }
  const steel = '#8d9396', bright = '#c9cfd1', frame = '#4b5156', dark = '#22272b', rust = '#5b4a3e', rubber = '#15181a';
  // 輪對：原點在車軸中心
  const set = bag();
  tube(set, 0, 0, 0, .085, half * 2 + .1, rust, 14);
  for (const s of [-1, 1]) {
    const pts = [[.09, -.075], [.13, -.06], [r - .1, -.03], [r - .055, -.066], [r + .028, -.066], [r + .03, -.052], [r + .004, -.034], [r, -.02], [r - .004, .064], [r - .055, .066], [r - .075, .03], [.15, .012], [.11, .06], [.09, .06]];
    const g = new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), N); // 繞 Y 旋轉，內側（輪緣）在 -y
    const m = at(s * half, 0, 0, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2), b0 = set.c.length;
    put(set, g, m, '#565b5e');
    // 踏面與輪緣磨得發亮，輪圈側面沾塵、輻板是鏽棕色；輻板上一道淺色記號，轉動才看得出來
    for (let i = b0 / 3; i < set.p.length / 3; i++) {
      const y = set.p[i * 3 + 1], z = set.p[i * 3 + 2], R = Math.hypot(y, z), side = (set.p[i * 3] - s * half) * s > .05, c = new T.Color(R > r - .012 ? side ? '#6d675f' : bright : R > r - .09 ? '#4f4a45' : '#40352c');
      set.c.splice(i * 3, 3, c.r, c.g, c.b);
    }
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .3; box(set, s * (half + .022), Math.sin(a) * r * .56, Math.cos(a) * r * .56, .012, .05, .05, k ? '#3a312a' : '#b5aea2', -a); }
    tube(set, s * (half - .16), 0, 0, .3, .05, steel, N);          // 煞車圓盤
  }
  // 轉向架本體：原點在轉向架中心的軌面
  const body = bag(), X = half + .235;
  for (const s of [-1, 1]) {
    // 側梁：兩端高、中間低
    box(body, s * X, .66, 0, .2, .2, 1.12, frame);
    for (const q of [-1, 1]) {
      const z = q * axle / 2;
      box(body, s * X, .745, q * .78, .2, .19, .56, frame, q * .36); box(body, s * X, .84, q * 1.17, .2, .15, .52, frame);
      box(body, s * X, r + .02, z, .25, .3, .34, dark);              // 軸箱
      tube(body, s * (X + .145), r, z, .125, .07, steel, 20); tube(body, s * (X + .185), r, z, .085, .03, bright, 20);
      if (!low) for (let k = 0; k < 6; k++) { const a = k * TAU / 6; tube(body, s * (X + .19), r + Math.sin(a) * .1, z + Math.cos(a) * .1, .012, .03, bright, 6); }
      // 軸箱彈簧
      for (const e of [-1, 1]) {
        const zz = z + e * .235;
        if (low) tube(body, s * X, .66, zz, .07, .24, rust, 8, 'y');
        else {
          const curve = new T.Curve(); curve.getPoint = (t, o = new T.Vector3()) => o.set(Math.cos(t * TAU * 5) * .066, t * .24, Math.sin(t * TAU * 5) * .066);
          put(body, new T.TubeGeometry(curve, 60, .0125, 5), at(s * X, .545, zz), '#8a3b2c');
        }
        tube(body, s * X, .53, zz, .09, .025, dark, 14, 'y');
      }
      bar(body, [s * (X + .03), r - .02, z - q * .17], [s * (X + .03), .6, q * .42], .035, frame); // 軸箱拉桿
      bar(body, [s * (X + .15), r + .1, z], [s * (X + .15), .93, z - q * .03], .032, dark); bar(body, [s * (X + .15), r + .2, z], [s * (X + .15), .82, z - q * .02], .042, steel); // 垂直避震器
      box(body, s * (half + .02), .2, q * (axle / 2 + .54), .07, .3, .03, frame); // 排障
    }
    // 空氣彈簧與橫梁
    tube(body, s * (X - .02), .845, 0, .27, .15, rubber, 24, 'y'); tube(body, s * (X - .02), .93, 0, .3, .03, frame, 24, 'y'); tube(body, s * (X - .02), .775, 0, .22, .03, frame, 24, 'y');
    bar(body, [s * (X + .19), .66, -.95], [s * (X + .19), .77, .72], .036, dark); bar(body, [s * (X + .19), .69, -.35], [s * (X + .19), .77, .72], .05, steel); // 抗蛇行避震器
    box(body, s * (X + .13), .58, 0, .06, .2, .3, frame);
    // 撒砂管與輪緣旁的管線
    bar(body, [s * (half + .13), .74, 1.52], [s * (half + .02), .12, 1.6], .017, dark, 6); bar(body, [s * (X + .11), .8, -1.3], [s * (X + .11), .8, 1.3], .016, dark, 6);
  }
  for (const z of [-.24, .24]) box(body, 0, .6, z, X * 2, .22, .2, frame);
  for (const q of [-1, 1]) { tube(body, q * .16, .5, q * .55, .23, .62, dark, 18); box(body, 0, .66, q * .62, 1.0, .1, .26, dark); } // 牽引馬達
  const done = b => { const g = new T.BufferGeometry(); for (const [k, a] of [['position', b.p], ['normal', b.n], ['color', b.c]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); g.computeBoundingSphere(); return g; };
  return { body: done(body), set: done(set), radius: r };
}
