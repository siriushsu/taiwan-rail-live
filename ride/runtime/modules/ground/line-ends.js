// 路線頭尾外面的軌道。車包原本把最後一段直直畫一公里、高度不變，在山上會變成高牆或深溝。
// 這裡改成順著山坡彎的一小段，長度容得下停在站外的車身，盡頭放止衝擋。
(() => {
  if (window.lineEnds || new URLSearchParams(location.search).get('ends') === '0') return;
  // [長度 m, 往外走每公尺左轉多少（1/半徑）, 坡度]。依原始高程挑軌面最貼地的一組。
  const END = {
    第一分道: [96, -1/300, .055], 第二分道: [96, 1/64, .055], 神木: [96, 1/64, .06],
    阿里山: [96, -1/300, -.025], 沼平: [96, -1/200, .015], 祝山: [96, 1/225, -.06],
    菁桐: [152, 1/300, -.025], 內灣: [226, -1/400, -.02], 車埕: [152, 0, 0], 八斗子: [152, -1/900, -.025],
    雙城: [80, -1/150, .03],
    // 平溪線的車往猴硐開，接著宜蘭線的實際股道走
    三貂嶺: [1200, [[332963.3,2773360.9,115.1],[332952.4,2773400.7,115],[332929.1,2773481.1,112.9],[332916.4,2773548.9,111.4],[332915.5,2773592.7,110.3],[332921.8,2773648.4,108.9],[332941.8,2773699,109.3],[332961.1,2773737.9,110.3],[333015.3,2773812.9,112.7],[333036.4,2773846.4,112.7],[333063.8,2773909.5,111.2],[333075.1,2773978.2,109.5],[333080.5,2774025.9,108.3],[333085.9,2774073.6,107.1],[333092.9,2774142,105.4],[333091.1,2774182,104.4],[333089.3,2774222,103.3],[333082.4,2774287.2,101.7],[333080,2774329.3,101.8],[333077.6,2774371.4,101.9],[333083.9,2774432.1,101],[333097.8,2774494.7,100.9],[333117.7,2774552.3,99.6]]]
  };
  // 每條線 [起點外, 終點外]
  const LINE = {
    'afr-main-1': [, '第一分道'], 'afr-main-2': ['第一分道', '第二分道'], 'afr-main-3': ['第二分道', '神木'],
    'afr-shenmu': ['神木', '阿里山'], 'afr-zhaoping': ['阿里山', '沼平'], 'afr-zhushan': ['阿里山', '祝山'],
    'tra-pingxi': ['三貂嶺', '菁桐'], 'tra-neiwan': [, '內灣'], 'tra-jiji': [, '車埕'], 'tra-shenao': [, '八斗子'],
    'ntalrt-K': ['雙城']
  };
  const both = id => {
    const e = LINE[id.slice(0, -2)];
    return e && (id.endsWith('-b') ? [e[1], e[0]] : [e[0], e[1]]).map(k => END[k]);
  };
  const spans = new Map(), info = window.lineEnds = { version: 1, spans, chunks: 0, trimmed: 0 };

  function arc(at, s, way, [len, turn, grade]) {
    const p = at(s), q = at(s - way * 4), a = Math.atan2(p[1] - q[1], p[0] - q[0]), b = a + turn * len;
    const x = u => turn ? (Math.sin(a + turn * u) - Math.sin(a)) / turn : Math.cos(a) * u;
    const y = u => turn ? (Math.cos(a) - Math.cos(a + turn * u)) / turn : Math.sin(a) * u;
    return u => {
      const v = Math.min(u, len), w = u - v;
      return [p[0] + x(v) + Math.cos(b) * w, p[1] + y(v) + Math.sin(b) * w, p[2] + grade * (v < 20 ? v * v / 40 : v - 10), s + way * u, p[4]];
    };
  }
  // 接到別條線的股道：平滑通過各點，開頭的高低差在 120 公尺內接完
  function along(at, s, way, [, list]) {
    const p = at(s), q = at(s - way * 38), P = [q, p, ...list], S = [0];
    for (let i = 2; i < P.length; i++) S.push(S.at(-1) + Math.hypot(P[i][0] - P[i-1][0], P[i][1] - P[i-1][1]));
    return u => {
      let i = 0;
      while (i < S.length - 3 && S[i+1] <= u) i++;
      const t = (u - S[i]) / (S[i+1] - S[i]), [a, b, c, d] = [P[i], P[i+1], P[i+2], P[i+3]];
      const f = k => t > 1 ? c[k] + (c[k] - b[k]) * (t - 1) : ((2*b[k]) + (c[k]-a[k])*t + (2*a[k]-5*b[k]+4*c[k]-d[k])*t*t + (3*b[k]-a[k]-3*c[k]+d[k])*t*t*t) / 2;
      const h = b[2] + Math.min(1, t) * (c[2] - b[2]), m = Math.min(1, u / 120), near = p[2];
      return [f(0), f(1), near + (h - near) * m * m * (3 - 2 * m), s + way * u, p[4]];
    };
  }

  const C = window.curve90, B = window.b90;
  if (!C?.position || !B?.begin) return;
  const position = C.position, begin = B.begin, secs = B.secs;
  C.position = (path, route, from, flat) => {
    const at = position(path, route, from, flat), e = both(route.id);
    if (!e) return at;
    const s0 = path[0][3] - from.s, s1 = path.at(-1)[3] - from.s, make = (s, way, v) => v && (Array.isArray(v[1]) ? along : arc)(at, s, way, v);
    const head = make(s0, -1, e[0]), foot = make(s1, 1, e[1]);
    spans.set(route.id + '/' + from.s, { s0, s1, lo: head ? s0 - e[0][0] : -Infinity, hi: foot ? s1 + e[1][0] : Infinity, headEnd: e[0], footEnd: e[1] });
    return s => head && s < s0 ? head(s0 - s) : foot && s > s1 ? foot(s - s1) : at(s);
  };

  // 地形、路堤、種樹都吃 points；股道、號誌吃 trackEnd。兩邊都只到盡頭為止。
  function limit(trip) {
    const e = spans.get(trip.id + '/' + trip.a.s);
    if (!e || trip.lineEnd) return e;
    trip.lineEnd = e;
    const points = trip.points;
    trip.points = (a, b) => {
      a = Math.max(a, e.lo); b = Math.min(b, e.hi);
      const x = e.lo > -1e9 ? Math.max(a, e.s0) : a, y = e.hi < 1e9 ? Math.min(b, e.s1) : b;
      if (x >= y) return points(a, b);
      const out = points(x, y);
      for (let s = x - 8, end = false; a < x && !end; s -= 8) { end = s <= a; out.unshift(trip.position(end ? a : s)); }
      for (let s = y + 8, end = false; b > y && !end; s += 8) { end = s >= b; out.push(trip.position(end ? b : s)); }
      return out;
    };
    trip.style.trackEnd = Math.min(trip.style.trackEnd, 2 * Math.floor(e.hi / 2));
    return e;
  }
  B.begin = (scene, trip) => { limit(trip); return begin(scene, trip); };

  const LONG = 128;
  B.secs = (map, scene, trip) => {
    const back = secs?.(map, scene, trip), e = trip.lineEnd;
    if (!e) return back;
    const has = map.has, set = map.set;
    map.has = k => (k + 1) * LONG <= e.lo || k * LONG >= e.hi || has.call(map, k);
    map.set = (k, group) => {
      info.chunks++;
      if (k * LONG < e.lo + 2 && (k + 1) * LONG > e.lo) finish(group, trip, e.lo, -1, e.headEnd);
      if (k * LONG < e.hi && (k + 1) * LONG > e.hi - 2) finish(group, trip, e.hi, 1, e.footEnd);
      return set.call(map, k, group);
    };
    return back;
  };

  // 盡頭所在的那一段：切掉外側，放止衝擋
  function finish(group, trip, s, way, end) {
    const p = trip.at(s), q = trip.at(s - way * 4), m = Math.hypot(p.x - q.x, p.z - q.z) || 1, dx = (p.x - q.x) / m, dz = (p.z - q.z) / m;
    const out = (x, z) => (x - p.x) * dx + (z - p.z) * dz > .05;
    for (const o of group.children) {
      if (o.isInstancedMesh) {
        const a = o.instanceMatrix.array;
        for (let i = 0; i < a.length; i += 16) if (out(a[i+12], a[i+14])) { a.fill(0, i, i + 12); info.trimmed++; }
        o.instanceMatrix.needsUpdate = true;
        continue;
      }
      const v = o.geometry?.attributes.position?.array, ix = o.geometry?.index?.array;
      if (!v || !ix) continue;
      const keep = [];
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i] * 3, ix[i+1] * 3, ix[i+2] * 3];
        if (out((v[a] + v[b] + v[c]) / 3, (v[a+2] + v[b+2] + v[c+2]) / 3)) info.trimmed++;
        else keep.push(ix[i], ix[i+1], ix[i+2]);
      }
      if (keep.length < ix.length) o.geometry.setIndex(keep);
    }
    if (!Array.isArray(end[1])) stop(group, q, dx, dz, trip.style);
  }

  // 止衝擋：兩根立柱、一根橫木、兩根斜撐。林鐵用木頭，其他用漆紅白的鋼料。
  function stop(group, p, dx, dz, style) {
    const like = group.children.find(o => !o.isInstancedMesh && o.isMesh && o.material?.vertexColors && !o.material.map);
    if (!like) return;
    const forest = style.family === 'forest', half = forest ? .42 : .56, wide = forest ? .95 : 1.2;
    const wood = [.13, .075, .04], steel = [.09, .1, .11], red = [.5, .03, .025], pale = [.72, .7, .64], pos = [], col = [];
    // a 沿軌往外、c 橫向
    const at = ([c, y, a]) => [p.x + dx * a - dz * c, p.y + y, p.z + dz * a + dx * c];
    function bar(A, Z, w, h, color) {
      const d = Z.map((v, i) => v - A[i]), up = Math.abs(d[1]) > Math.abs(d[0]) ? [0, 0, 1] : [0, 1, 0], side = Math.abs(d[0]) > .1 ? [0, 0, 1] : [1, 0, 0];
      const K = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i, j]) => [0, 1, 2].map(k => side[k] * i * w / 2 + up[k] * j * h / 2));
      const c = [A, Z].map(e => K.map(k => at(e.map((v, i) => v + k[i]))));
      const quad = (a, b, d2, e, l) => { for (const v of [a, b, d2, a, d2, e]) { pos.push(...v); col.push(...color.map(x => x * l)); } };
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(c[0][i], c[0][j], c[1][j], c[1][i], [.7, 1, 1.15, .85][i]); }
      quad(...c[0], .9); quad(...c[1], .9);
    }
    for (const x of [-half, half]) {
      bar([x, -.3, 0], [x, .92, 0], .17, .17, forest ? wood : steel);
      bar([x, -.2, 1.15], [x, .74, .1], .14, .14, forest ? wood : steel);
    }
    if (forest) bar([-wide, .72, -.13], [wide, .72, -.13], .2, .3, wood);
    else for (let i = 0; i < 6; i++) bar([-wide + i * wide / 3, .72, -.13], [-wide + (i + 1) * wide / 3, .72, -.13], .16, .3, i % 2 ? pale : red);
    const g = new like.geometry.constructor(), Attr = like.geometry.attributes.position.constructor;
    g.setAttribute('position', new Attr(new Float32Array(pos), 3));
    g.setAttribute('color', new Attr(new Float32Array(col), 3));
    g.computeVertexNormals();
    const mesh = new like.constructor(g, like.material);
    mesh.name = 'line-end'; mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
})();
