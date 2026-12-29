// 駕駛室的零件庫。cab-kit.js 把規格物件轉成這裡的呼叫，規格的 build(b) 用的也是同一組方法。
// 單位公尺、角度用度。駕駛室座標：x 右（車中心為 0）、y 離地板高、z 離前牆（朝司機為正）。
// 零件掛在「面」上時用面的座標：u 右、v 上（台面上是往前）、朝外為正。印刷與螢幕的畫布單位是毫米。
(() => {
  'use strict';
  const RAD = Math.PI/180, TAU = Math.PI*2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, k) => a + (b - a)*k;
  const lite = window.rideQuality?.loaded === 'light';   // 省電畫質：邊數與貼圖減半
  const FONT = '"PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';

  const C = {
    black:0x1b1d1f, rubber:0x101112, coal:0x2a2d30, dark:0x3d4246, grey:0x6f767a, light:0xb2b6b4, cream:0xd3cab4, white:0xe4e4de,
    steel:0x8f9699, chrome:0x7f868a, brass:0x94702f, copper:0x83492c, iron:0x24262a,
    red:0xa8231f, green:0x2b7a4b, blue:0x2559a6, amber:0xd98a14, yellow:0xd4aa1c,
  };
  const linear = new Map();
  function rgb(hex) {
    if (!linear.has(hex)) linear.set(hex, [16, 8, 0].map(k => {
      const c = (hex >> k & 255)/255;
      return c <= .04045 ? c/12.92 : ((c + .055)/1.055)**2.4;
    }));
    return linear.get(hex);
  }

  // 燈罩的顏色要比漆色鮮；沒亮時減半，亮的時候在著色裡放大
  const LENS = {[C.green]:0x34f08a, [C.amber]:0xffae2b, [C.red]:0xff3a2e, [C.blue]:0x4a9bff, [C.white]:0xfff3d6, [C.yellow]:0xffd83a};
  const dim = hex => (LENS[hex] ?? hex) >> 1 & 0x7f7f7f;

  // ── 形狀：{p 位置, n 法線, i 三角形} ──
  const shape = () => ({p:[], n:[], i:[]});
  const vert = (s, x, y, z, a, b, c) => { s.n.push(a, b, c); return s.p.push(x, y, z)/3 - 1; };
  const quad = (s, a, b, c, d) => s.i.push(a, b, c, a, c, d);
  const rect = (w, h, x = 0, y = 0) => [[x - w/2, y - h/2], [x + w/2, y - h/2], [x + w/2, y + h/2], [x - w/2, y + h/2]];

  // 逆時針多邊形 → 倒過圓角的輪廓 [x, y, 法線x, 法線y, 尖角]。r 是半徑，也可以寫在角的第三個數。
  // k 是一個圓角分幾段，沒給就照半徑。
  function outline(pts, r = 0, k) {
    const out = [];
    pts.forEach((b, j) => {
      const a = pts.at(j - 1), c = pts[(j + 1)%pts.length];
      const ax = b[0] - a[0], ay = b[1] - a[1], cx = c[0] - b[0], cy = c[1] - b[1], la = Math.hypot(ax, ay), lc = Math.hypot(cx, cy);
      const from = Math.atan2(-ax, ay), turn = Math.atan2(ax*cy - ay*cx, ax*cx + ay*cy), t = Math.tan(Math.abs(turn)/2);
      const R = Math.min(b[2] ?? r, t ? .5*Math.min(la, lc)/t : 1e9), side = Math.sign(turn) || 1;
      if (Math.abs(turn) < .01) out.push([b[0], b[1], Math.cos(from), Math.sin(from), 0]);
      else if (R < 1e-4) for (const g of [0, 1]) out.push([b[0], b[1], Math.cos(from + g*turn), Math.sin(from + g*turn), 1 - g]);
      else {
        const ox = b[0] - ax/la*R*t - side*R*Math.cos(from), oy = b[1] - ay/la*R*t - side*R*Math.sin(from), n = k ?? Math.ceil((R > .12 ? 9 : R > .04 ? 5 : R > .012 ? 3 : 2)/(lite ? 2 : 1));
        for (let g = 0; g <= n; g++) {
          const w = from + turn*g/n;
          out.push([ox + side*R*Math.cos(w), oy + side*R*Math.sin(w), Math.cos(w), Math.sin(w), 0]);
        }
      }
    });
    return out;
  }
  function fill(T, line, holes = []) {
    const flat = l => l.map(([x, y]) => new T.Vector2(x, y));
    return T.ShapeUtils.triangulateShape(flat(line), holes.map(flat)).flat();
  }
  // 太長的邊對半切，頂點上的陰影才細。相鄰兩片切在同一點，不會裂開。mid(a, c) 回傳中點的頂點編號。
  function refine(s, step, mid = (a, c) => vert(s, ...[0, 1, 2].map(q => (s.p[a*3 + q] + s.p[c*3 + q])/2), ...s.n.slice(a*3, a*3 + 3))) {
    const far = (a, c) => Math.hypot(s.p[a*3] - s.p[c*3], s.p[a*3 + 1] - s.p[c*3 + 1], s.p[a*3 + 2] - s.p[c*3 + 2]);
    const cut = new Map(), todo = s.i, done = s.i = [];
    while (todo.length) {
      const [x, y, z] = todo.splice(-3), long = Math.max(far(x, y), far(y, z), far(z, x));
      if (long <= step) { done.push(x, y, z); continue; }
      const [p, q, r] = far(x, y) === long ? [x, y, z] : far(y, z) === long ? [y, z, x] : [z, x, y], key = p < q ? p + '_' + q : q + '_' + p;
      if (!cut.has(key)) cut.set(key, mid(p, q));
      const m = cut.get(key);
      todo.push(p, m, r, m, q, r);
    }
    return s;
  }
  // 有厚度的板：底不做，正面在 z=d，邊緣倒角
  function slab(T, line, d, bevel = .002) {
    const s = shape(), e = Math.min(bevel, d), top = line.map(([x, y, a, b]) => [x - a*e, y - b*e]);
    const at = line.map(([x, y, a, b], j) => [vert(s, x, y, 0, a, b, 0), vert(s, x, y, d - e, a, b, 0), vert(s, ...top[j], d, 0, 0, 1)]);
    line.forEach((v, j) => {
      const p = at[j], q = at[(j + 1)%at.length];
      if (v[4]) s.i.push(p[1], q[2], p[2]);
      else { quad(s, p[0], q[0], q[1], p[1]); quad(s, p[1], q[1], q[2], p[2]); }
    });
    for (const j of fill(T, top)) s.i.push(at[j][2]);
    return s;
  }
  // 車床件：輪廓 [[半徑, 高], …] 由下往上、由外往內；轉角超過 50 度就留稜線
  function turned(prof, seg = 16) {
    const s = shape(), nor = [];
    if (lite) seg = Math.max(8, seg >> 1);
    for (let j = 1; j < prof.length; j++) {
      const r = prof[j][0] - prof[j - 1][0], z = prof[j][1] - prof[j - 1][1], l = Math.hypot(r, z) || 1;
      nor.push([z/l, -r/l, l]);
    }
    nor.forEach((m, j) => {
      const ring = [j - 1, j + 1].map((o, e) => {
        const q = nor[o], v = q && q[0]*m[0] + q[1]*m[1] > .64 ? [m[0]*m[2] + q[0]*q[2], m[1]*m[2] + q[1]*q[2]] : m, l = Math.hypot(v[0], v[1]), [r, z] = prof[j + e];
        return Array.from({length:seg}, (_, g) => {
          const w = g/seg*TAU, x = Math.cos(w), y = Math.sin(w);
          return vert(s, r*x, r*y, z, v[0]/l*x, v[0]/l*y, v[1]/l);
        });
      });
      for (let g = 0; g < seg; g++) {
        const [a, b, c, d] = [ring[0][g], ring[0][(g + 1)%seg], ring[1][(g + 1)%seg], ring[1][g]];
        if (prof[j][0]) s.i.push(a, b, c);
        if (prof[j + 1][0]) s.i.push(a, c, d);
      }
    });
    return s;
  }
  const dome = (r, h, k = 3, z = 0) => Array.from({length:k + 1}, (_, j) => [r*Math.cos(j/k*Math.PI/2)*(j < k), z + h*Math.sin(j/k*Math.PI/2)]);
  const ball = (r, k = 6) => Array.from({length:k + 1}, (_, j) => [j%k ? r*Math.sin(j/k*Math.PI) : 0, r - r*Math.cos(j/k*Math.PI)]);
  const pill = (r, l) => [[0, 0], [r*.72, r*.24], [r, r*.8], [r, l - r*.8], [r*.72, l - r*.24], [0, l]];

  // 沿折線的管子。bend 是轉彎半徑。
  function pipe(pts, r, seg = 8, bend = 0) {
    const s = shape(), path = [], sub = (a, b) => a.map((x, j) => x - b[j]), unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x/l); };
    pts.forEach((p, j) => {
      const a = pts[j - 1], c = pts[j + 1];
      if (!bend || !a || !c) return path.push(p);
      const u = sub(a, p), v = sub(c, p), lu = Math.hypot(...u), lv = Math.hypot(...v), t = Math.min(bend, lu*.49, lv*.49);
      for (let g = 0; g <= 4; g++) {
        const k = g/4;
        path.push(p.map((x, q) => x + u[q]/lu*t*(1 - k)**2 + v[q]/lv*t*k*k));
      }
    });
    let n;
    path.forEach((p, j) => {
      const a = path[j - 1] || p, c = path[j + 1] || p, d = unit(sub(c, a));
      n ??= Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      const k = n[0]*d[0] + n[1]*d[1] + n[2]*d[2];
      n = unit(n.map((x, q) => x - d[q]*k));
      const b = [d[1]*n[2] - d[2]*n[1], d[2]*n[0] - d[0]*n[2], d[0]*n[1] - d[1]*n[0]];
      for (let g = 0; g < seg; g++) {
        const w = g/seg*TAU, e = n.map((x, q) => x*Math.cos(w) + b[q]*Math.sin(w));
        vert(s, ...p.map((x, q) => x + e[q]*r), ...e);
      }
      if (j) for (let g = 0; g < seg; g++) quad(s, (j - 1)*seg + g, (j - 1)*seg + (g + 1)%seg, j*seg + (g + 1)%seg, j*seg + g);
    });
    return s;
  }

  // 同一種材質的件併成一塊，會動的件與燈也在裡面，用編號認。顏色第四個數是光澤，glow 是夜間透光。
  class Batch {
    constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; }
    add(s, m, color, {gloss = .12, glow = 0, part = 0, lit = 0} = {}) {
      const e = m.elements, base = this.p.length/3, col = rgb(color);
      for (let j = 0; j < s.p.length; j += 3) {
        const [x, y, z] = [s.p[j], s.p[j + 1], s.p[j + 2]], [a, b, c] = [s.n[j], s.n[j + 1], s.n[j + 2]];
        this.p.push(e[0]*x + e[4]*y + e[8]*z + e[12], e[1]*x + e[5]*y + e[9]*z + e[13], e[2]*x + e[6]*y + e[10]*z + e[14]);
        this.n.push(e[0]*a + e[4]*b + e[8]*c, e[1]*a + e[5]*b + e[9]*c, e[2]*a + e[6]*b + e[10]*c);
        this.c.push(...col, gloss);
        this.k.push(glow, part, lit);
      }
      for (const j of s.i) this.i.push(base + j);
    }
    geometry(T, uv) {
      const g = new T.BufferGeometry(), set = (name, data, n) => g.setAttribute(name, new T.Float32BufferAttribute(data, n));
      set('position', this.p, 3); set('normal', this.n, 3); set('color', this.c, 4); set('kit', this.k, 3);
      if (uv) set('uv', uv, 2);
      g.setIndex(this.i);
      return g;
    }
  }

  // 轉角的陰影：靜態件塗進 5 公分的格子，每個頂點往外探 32 個方向，被擋得越近越暗。
  // 管子這種細件比格子小，不算。印刷件一張只取平均，字盤上才不會有斜的影子。
  function shade(solid, batches) {
    const S = .05, P = solid.p, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let j = 0; j < P.length; j++) { lo[j%3] = Math.min(lo[j%3], P[j]); hi[j%3] = Math.max(hi[j%3], P[j]); }
    const [nx, ny, nz] = lo.map((a, q) => Math.ceil((hi[q] - a)/S) + 1), grid = new Uint8Array(nx*ny*nz);
    const cell = (x, y, z) => {
      const i = (x - lo[0])/S | 0, j = (y - lo[1])/S | 0, k = (z - lo[2])/S | 0;
      return x < lo[0] || y < lo[1] || z < lo[2] || i >= nx || j >= ny || k >= nz ? -1 : (k*ny + j)*nx + i;
    };
    const fixed = (k, j) => (!k[j + 1] || k[j + 1] > PARTS) && !k[j + 2];
    for (let j = 0; j < solid.i.length; j += 3) {
      if (!fixed(solid.k, solid.i[j]*3)) continue;
      const [a, b, c] = [0, 1, 2].map(q => solid.i[j + q]*3), e = [], f = [];
      for (let q = 0; q < 3; q++) { e[q] = P[b + q] - P[a + q]; f[q] = P[c + q] - P[a + q]; }
      if (Math.min(Math.hypot(...e), Math.hypot(...f), Math.hypot(...e.map((x, q) => x - f[q]))) < .014) continue;
      const u = Math.ceil(Math.hypot(...e)/S*1.5) || 1, v = Math.ceil(Math.hypot(...f)/S*1.5) || 1;
      for (let g = 0; g <= u; g++) for (let h = 0; h <= v*(1 - g/u); h++) {
        const at = cell(P[a] + e[0]*g/u + f[0]*h/v, P[a + 1] + e[1]*g/u + f[1]*h/v, P[a + 2] + e[2]*g/u + f[2]*h/v);
        if (at >= 0) grid[at] = 1;
      }
    }
    const rays = Array.from({length:32}, (_, j) => {
      const y = 1 - (j + .5)/16, r = Math.sqrt(1 - y*y), w = j*2.39996;
      return [r*Math.cos(w), y, r*Math.sin(w)];
    });
    for (const {p, n, c, i, k:kit, runs} of batches) {
      const open = new Float32Array(p.length/3).fill(1);
      for (let j = 0; j < p.length; j += 3) {
        if (!fixed(kit, j)) continue;
        let sum = 0, hit = 0;
        for (const [x, y, z] of rays) {
          const w = x*n[j] + y*n[j + 1] + z*n[j + 2];
          if (w < .2) continue;
          sum += w;
          for (let t = .03; t < .6; t = t*1.35 + .02) {
            const at = cell(p[j] + n[j]*.065 + x*t, p[j + 1] + n[j + 1]*.065 + y*t, p[j + 2] + n[j + 2]*.065 + z*t);
            if (at >= 0 && grid[at]) { hit += w*(1 - t/.6); break; }
          }
        }
        open[j/3] = 1 - .74*hit/(sum || 1);
      }
      // 跟相鄰的頂點取平均，牆上才不會一塊一塊的
      for (let pass = 0; pass < 2; pass++) {
        const sum = new Float32Array(open.length), count = new Uint16Array(open.length);
        for (let j = 0; j < i.length; j += 3) for (let q = 0; q < 3; q++) { sum[i[j + q]] += open[i[j]] + open[i[j + 1]] + open[i[j + 2]]; count[i[j + q]] += 3; }
        count.forEach((n, j) => { if (n) open[j] = sum[j]/n; });
      }
      for (const [a, b] of runs || []) open.fill(open.subarray(a, b).reduce((x, y) => x + y, 0)/(b - a), a, b);
      open.forEach((k, j) => {
        for (let g = 0; g < 3; g++) c[j*4 + g] *= k;
        c[j*4 + 3] *= .4 + .6*k;
      });
    }
  }

  // 靜態件、把手、燈與印刷件共用的著色：三盞場景燈，加上車內反光、夜間透光，和一盞照著台面的小燈。
  // 把手和指針在頂點程式裡繞自己的軸轉，整個駕駛室才能一次畫完。編號比 PARTS 大的是鈕，按下時整顆沉下去；
  // 手碰到的把手與鈕邊緣會亮（uAxis 與 uPush 的第四個數）。
  const PARTS = 24, LAMPS = 48;
  function material(T, uniforms, map) {
    const m = new T.MeshPhongMaterial({vertexColors:true, shininess:42, specular:0x2c2c2c, map:map || null,
      ...map && {transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-4}});
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 kit; varying vec3 vGlow, vLamp, vGrain;
          uniform vec3 uLamp; uniform vec4 uHub[${PARTS}], uAxis[${PARTS}], uPush[2]; uniform float uLit[${LAMPS}];
          vec3 spin(vec3 p, vec3 k, float a) { return p*cos(a) + cross(k, p)*sin(a) + k*dot(k, p)*(1. - cos(a)); }`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          int part = int(kit.y + .5); bool turns = part > 0 && part < ${PARTS}; float warm = turns ? uAxis[part].w : 0.;
          if (turns) objectNormal = spin(objectNormal, uAxis[part].xyz, uHub[part].w);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          if (turns) transformed = uHub[part].xyz + spin(transformed - uHub[part].xyz, uAxis[part].xyz, uHub[part].w);
          else if (part > 0) for (int j = 0; j < 2; j++) if (part == int(uPush[j].w)) { transformed += uPush[j].xyz; warm = 1.; }`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          vGlow = vec3(kit.x, uLit[int(kit.z + .5)], warm); vLamp = (viewMatrix*vec4(uLamp, 1.)).xyz - mvPosition.xyz; vGrain = position;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vGlow, vLamp, vGrain; uniform vec3 uLampColor, uTint; uniform float uPanel, uRoom;
          vec3 room(vec3 r) {
            float front = smoothstep(.1, .5, -r.z)*smoothstep(-.1, .06, r.y)*smoothstep(.8, .5, r.y);
            float side = smoothstep(.6, .8, abs(r.x))*smoothstep(-.05, .1, r.y)*smoothstep(.7, .5, r.y);
            return mix(vec3(.05), vec3(.3, .3, .29), smoothstep(-.4, .6, r.y)) + vec3(.8, .88, .95)*max(front, .6*side);
          }`)
        .replace('#include <color_fragment>', map ? 'diffuseColor.rgb *= vColor.rgb;' : `
          vec3 cell = floor(vGrain*620.);
          diffuseColor.rgb *= vColor.rgb*(1. + (fract(sin(dot(cell, vec3(12.99, 78.23, 37.72)))*43758.55) - .5)*.11*(1. - min(vColor.a*2., 1.)));`)
        .replace('#include <specularmap_fragment>', 'float specularStrength = vColor.a;')
        .replace('#include <emissivemap_fragment>', `
          float lampK = max(dot(normal, normalize(vLamp)), 0.)/(1. + 9.*dot(vLamp, vLamp));
          totalEmissiveRadiance = diffuseColor.rgb*(vGlow.x*uPanel*uTint + vGlow.y*4.2 + lampK*uLampColor);`)
        .replace('#include <envmap_fragment>', `
          vec3 toEye = normalize(vViewPosition);
          float rim = .35 + .65*pow(1. - saturate(dot(normal, toEye)), 3.);
          outgoingLight += room(inverseTransformDirection(reflect(-toEye, normal), viewMatrix))*uRoom*vColor.a*rim;
          outgoingLight += vec3(1., .84, .55)*vGlow.z*(.022 + .42*pow(1. - saturate(dot(normal, toEye)), 3.));`);
    };
    return m;
  }

  // ── snap → 數值。把手的值：0 不作用、1 最大、煞車 1.2 是緊急；單把手的煞車是負的 ──
  const LEVER = {
    master:i => i.emergency ? -1.2 : i.brake > 0 ? -i.brake : i.power,
    power:i => i.power,
    brake:i => i.emergency ? 1.2 : i.brake,
    speedset:(i, s, vmax) => i.holdKmh != null ? i.holdKmh/vmax : i.power,
    independent:i => i.independent,
    reverser:i => i.reverser,
    cutoff:(i, s) => (i.cutoff ?? s.notch.power/6)*(i.reverser || 1),
    gear:(i, s) => (s.engine?.gear ?? 0)/2,
    horn:i => +!!i.horn,
    sand:i => +!!i.sand,
  };
  const VALUE = {
    speed:s => Math.abs(s.v)*3.6, limit:s => s.safety.allowKmh ?? s.limit.now,
    main:s => s.pressure.main, pipe:s => s.pressure.pipe, cylinder:s => s.pressure.cylinder,
    amps:s => Math.abs(s.amps),
    boiler:s => s.steam?.boiler ?? .92, chest:s => s.steam?.chest ?? .6*s.input.power, water:s => s.steam?.water ?? .66,
    rpm:s => s.engine?.rpm ?? s.input.power,
  };
  const LAMP = {
    on:() => 1,
    closed:s => s.doors === 'closed', open:s => s.doors !== 'closed',
    power:s => Math.abs(s.forces.traction) > 5, brake:s => s.input.brake > 0 || s.pressure.cylinder > 20,
    electric:s => s.forces.electric > 1, emergency:s => s.input.emergency || s.safety.lamps.emergency,
    air:s => s.pressure.main < 700, hold:s => s.input.holdKmh != null, neutral:s => s.safety.lamps.neutral, cut:s => s.safety.lamps.cut,
    warn:s => !!s.safety.warn, service:s => s.safety.lamps.service, overspeed:s => s.safety.lamps.overspeed, vigilance:s => s.safety.lamps.vigilance, ack:s => s.safety.lamps.ack || s.safety.lamps.vigilance, release:s => s.safety.lamps.release,
    forward:s => s.input.reverser > 0, reverse:s => s.input.reverser < 0, late:s => s.late > 60, sand:s => s.input.sand,
    clear:s => /green|proceed/.test(s.signal?.aspect), caution:s => /yellow|double/.test(s.signal?.aspect), stop:s => /red|stop/.test(s.signal?.aspect),
  };
  const KEY = {lights:s => s.lights ?? 1, high:s => s.lights > 1, wiper:s => s.wiper, sand:s => s.input.sand, hold:s => s.input.holdKmh != null, cabin:s => s.night > .5,
    horn:s => s.input.horn, bell:s => s.input.bell, door:s => s.doors !== 'closed'};
  // 沒寫綁定的鈕照上面的字認。開門、關門分兩顆的，第二個字是它只管哪一邊
  const SAYS = {汽笛:['horn'], 鳴笛:['horn'], 喇叭:['horn'], 電鈴:['bell'], 撒砂:['sand'], 定速:['hold'], 確認:['ack'], 警醒:['ack'], 通話:['call'], 對講:['call'], 緊急停車:['eb'],
    開門:['door', 'open'], 關門:['door', 'close'], 左門:['door'], 右門:['door'], 前燈:['lights'], 頭燈:['lights'], 車燈:['lights'], 遠光:['high'], 雨刷:['wiper'], 室燈:['cabin']};
  const PRESSURE = {'kPa':1, 'kg/cm²':1/98.07, 'bar':.01, 'MPa':.001};
  const pick = (table, key) => {
    if (typeof key === 'function') return key;
    if (!table[key]) throw Error('沒有這個綁定：' + key);
    return table[key];
  };

  // ── 印刷 ──
  const mark = (c, s, x, y, h, {color = '#e8e8e2', align = 'center', weight = 600, max} = {}) => {
    c.font = `${weight} ${h}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y, max);
  };
  function line(c, x0, y0, x1, y1, w, color) {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w; c.strokeStyle = color; c.stroke();
  }
  // 圓形儀表的表面，原點在圓心
  function face(c, R, {min = 0, max, major, minor = 5, from = 225, to = -45, dark, paper, zones = [], unit = '', name = '', digits, every = 1}) {
    const ink = dark ? '#eef0ea' : '#16181a', at = v => -mix(from, to, (v - min)/(max - min))*RAD;
    c.fillStyle = paper ?? (dark ? '#121416' : '#ece6d3'); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    for (const [a, b, color] of zones) { c.beginPath(); c.arc(0, 0, R*.9, at(a), at(b)); c.lineWidth = R*.07; c.strokeStyle = color; c.stroke(); }
    const n = Math.round((max - min)/major*minor);
    for (let j = 0; j <= n; j++) {
      const w = at(min + j*major/minor), big = j%minor === 0, r = R*(big ? .8 : .87);
      line(c, r*Math.cos(w), r*Math.sin(w), R*.94*Math.cos(w), R*.94*Math.sin(w), R*(big ? .024 : .011), ink);
      const v = min + j*major/minor;
      if (big && (j/minor)%every === 0) mark(c, digits ? v.toFixed(digits) : Math.round(v), R*.64*Math.cos(w), R*.64*Math.sin(w), R*.165, {color:ink});
    }
    mark(c, unit, 0, R*.44, R*.14, {color:ink}); mark(c, name, 0, -R*.3, R*.115, {color:ink, max:R*.9});
  }

  // ── 螢幕內容。c 的單位是毫米，寬 w 高 h ──
  const clock = s => { const t = Math.max(0, s)%86400; return [t/3600, t/60%60, t%60].map(x => String(x | 0).padStart(2, '0')).join(':'); };
  const SIGNAL = {red:'#ff4b3e', stop:'#ff4b3e', yellow:'#ffcf3a', double:'#ffcf3a', green:'#4fe08a', proceed:'#4fe08a'};
  const GUARD = {atc:'ATC 監督中', code:'ATC 監督中', cbtc:'CBTC 監督中', sight:'目視運轉', none:'目視運轉'};
  function box(c, x, y, w, h, color, r = 1.5) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = color; c.fill(); }
  const SCREEN = {
    // 弧形速度與限速
    speed(c, s, w, h, {max = 120, major = 20}) {
      const R = Math.min(w*.46, h*.56), kmh = Math.abs(s.v)*3.6, at = v => (150 + 240*clamp(v/max))*RAD, allow = s.safety.allowKmh ?? s.limit.now;
      c.translate(w/2, h*.56);
      c.lineWidth = R*.13; c.strokeStyle = '#26313a'; c.beginPath(); c.arc(0, 0, R*.86, at(0), at(max)); c.stroke();
      c.strokeStyle = kmh > allow + 1 ? '#ff5a45' : '#f3c64a'; c.beginPath(); c.arc(0, 0, R*.86, at(0), at(kmh)); c.stroke();
      for (let v = 0; v <= max; v += major) {
        const a = at(v), x = Math.cos(a), y = Math.sin(a);
        line(c, x*R*.7, y*R*.7, x*R*.76, y*R*.76, R*.016, '#cfd8dc'); mark(c, v, x*R*.57, y*R*.57, R*.105, {color:'#b9c4c9'});
      }
      if (allow < max) { const a = at(allow), x = Math.cos(a), y = Math.sin(a); line(c, x*R*.77, y*R*.77, x*R, y*R, R*.05, '#ff5a45'); }
      mark(c, Math.round(kmh), 0, 0, R*.46, {color:'#fff', weight:700}); mark(c, 'km/h', 0, R*.3, R*.1, {color:'#9fb0b8'});
      mark(c, s.notch.label || '', 0, R*.68, R*.15, {color:'#8fd6ff'});
    },
    // 下一站、到開時刻與距離
    stops(c, s, w, h) {
      const u = h/12, gap = s.late || 0;
      box(c, 0, 0, w, u*1.7, '#17324a', 0); mark(c, '行車資訊', u*.7, u*.88, u*.95, {align:'left', color:'#bfe0f5'}); mark(c, clock(s.t), w - u*.7, u*.88, u*.95, {align:'right'});
      mark(c, '下一站', u*.7, u*3, u*.9, {align:'left', color:'#8fa6b3'}); mark(c, s.leg.to || '—', u*.7, u*5, u*2.2, {align:'left', color:'#ffd86b', max:w - u*1.4});
      const rows = [['距離', s.toStop > 1000 ? (s.toStop/1000).toFixed(1) + ' km' : Math.max(0, Math.round(s.toStop)) + ' m'], ['到站', s.due?.arr != null ? clock(s.due.arr) : '—'], ['準點', gap > 15 ? `晚 ${Math.round(gap)} 秒` : gap < -15 ? `早 ${Math.round(-gap)} 秒` : '準點']];
      rows.forEach(([a, b], j) => { mark(c, a, u*.7, u*(7.4 + j*1.6), u*.95, {align:'left', color:'#8fa6b3'}); mark(c, b, u*3.3, u*(7.4 + j*1.6), u*1.1, {align:'left', color:j === 2 && gap > 15 ? '#ff9d6b' : '#eef3f5'}); });
    },
    // 車輛狀態：車門、出力、氣壓
    train(c, s, w, h, {cars = 4}) {
      const u = h/12, n = Math.min(cars, 12), d = (w - u*1.4)/n, shut = LAMP.closed(s);
      box(c, 0, 0, w, u*1.7, '#17324a', 0); mark(c, '車輛狀態', u*.7, u*.88, u*.95, {align:'left', color:'#bfe0f5'}); mark(c, shut ? '車門關妥' : '車門開啟', w - u*.7, u*.88, u*.95, {align:'right', color:shut ? '#62e39a' : '#ffb547'});
      for (let j = 0; j < n; j++) { box(c, u*.7 + j*d + .4, u*2.5, d - .8, u*2.1, '#2b4757'); mark(c, j + 1, u*.7 + (j + .5)*d, u*3.2, u*.85); box(c, u*.7 + j*d + d*.25, u*4, d*.5, u*.35, shut ? '#62e39a' : '#ffb547', .3); }
      const rows = [['段位', s.notch.label || '—', s.input.power > 0 ? s.input.power : s.input.brake, s.input.power > 0 ? '#5fb6ff' : '#ffb547'], ['軔缸', Math.round(s.pressure.cylinder) + ' kPa', s.pressure.cylinder/500, '#ffb547'], ['總風', Math.round(s.pressure.main) + ' kPa', s.pressure.main/1000, '#62e39a']];
      rows.forEach(([a, b, k, color], j) => {
        const y = u*(6 + j*2);
        mark(c, a, u*.7, y, u*.95, {align:'left', color:'#8fa6b3'}); box(c, u*3.6, y - u*.5, w - u*9.4, u, '#1c2a33', .6); box(c, u*3.6, y - u*.5, (w - u*9.4)*clamp(k), u, color, .6); mark(c, b, w - u*.7, y, u, {align:'right'});
      });
    },
    // 保安裝置：允許速度、目標速度與距離、號誌
    atp(c, s, w, h, {max = 130}) {
      const u = h/12, kmh = Math.abs(s.v)*3.6, allow = s.safety.allowKmh ?? s.limit.now, goal = s.safety.targetKmh ?? s.limit.next?.kmh, dist = s.safety.targetDist ?? s.limit.next?.dist;
      const x = w*.6, y = h*.5, R = Math.min(h*.42, w*.34), at = v => (140 + 260*clamp(v/max))*RAD;
      c.lineWidth = R*.09; c.strokeStyle = '#46525a'; c.beginPath(); c.arc(x, y, R, at(0), at(max)); c.stroke();
      c.strokeStyle = kmh > allow ? '#ff4b3e' : '#d6dee2'; c.beginPath(); c.arc(x, y, R, at(0), at(allow)); c.stroke();
      for (let v = 0; v <= max; v += 10) { const a = at(v), big = v%20 === 0, r = R*(big ? .82 : .88); line(c, x + r*Math.cos(a), y + r*Math.sin(a), x + R*.94*Math.cos(a), y + R*.94*Math.sin(a), R*.02, '#cfd8dc'); if (big) mark(c, v, x + R*.68*Math.cos(a), y + R*.68*Math.sin(a), R*.13, {color:'#cfd8dc'}); }
      const a = at(kmh); line(c, x, y, x + R*.8*Math.cos(a), y + R*.8*Math.sin(a), R*.045, '#fff'); c.beginPath(); c.arc(x, y, R*.27, 0, TAU); c.fillStyle = '#e9eef0'; c.fill(); mark(c, Math.round(kmh), x, y, R*.27, {color:'#111', weight:700});
      if (dist != null) { const k = clamp(Math.log10(1 + dist/50)/1.62); box(c, u*1.1, u*1.6, u*1.1, h - u*4.6, '#20292f', .4); box(c, u*1.1, u*1.6 + (h - u*4.6)*(1 - k), u*1.1, (h - u*4.6)*k, '#6fc3ff', .4); mark(c, Math.round(dist), u*1.7, u*.8, u, {color:'#cfe9ff'}); mark(c, goal ?? '', u*1.7, h - u*2.2, u*1.1, {color:'#ffd86b'}); }
      c.beginPath(); c.arc(w - u*1.3, u*1.4, u*.75, 0, TAU); c.fillStyle = SIGNAL[s.signal?.aspect] || '#2b353b'; c.fill();
      mark(c, s.safety.penalty ? (s.safety.penalty === 'emergency' ? '緊急煞車' : '常用煞車') : s.safety.warn ? '注意速度' : s.safety.mode === 'restricted' ? '限速運轉' : s.safety.mode === 'isolated' ? '保安隔離' : GUARD[s.safety.system] || 'ATP 監督中', u*.8, h - u*.8, u, {align:'left', color:s.safety.penalty ? '#ff6a5a' : s.safety.warn ? '#ffcf3a' : '#8fd6a8'});
    },
    // 數字速度（段式或小液晶）
    digits(c, s, w, h, {color = '#ff5a3c'}) { mark(c, Math.round(Math.abs(s.v)*3.6), w - h*.2, h*.54, h*.82, {align:'right', color, weight:700}); },
  };

  // 把手的現成型。kind：tilt 前後扳（正＝往司機）、turn 平轉（正＝往右）。deg：[不作用, 最大, 緊急]。
  const LEVERS = {
    master:{bind:'master', grip:'bar', deg:[6, -14], brake:[6, 30, 42], len:.13, wide:.15, marks:[[1, '牽引'], [0, 'OFF'], [-1, '煞車'], [-1.2, '緊急']]},
    power:{bind:'power', grip:'bar', deg:[-32, 10], len:.13, marks:[[1, '牽引'], [0, 'OFF']]},
    speedset:{bind:'speedset', grip:'bar', deg:[-24, 12], len:.13, marks:[[1, '高速'], [.5, '定速'], [0, 'OFF']]},
    brake:{bind:'brake', grip:'bar', color:C.red, deg:[10, -28, -42], len:.13, marks:[[0, '緩解'], [1, '常用'], [1.2, '緊急']]},
    throttle:{bind:'power', kind:'turn', grip:'ball', deg:[-52, 48], len:.17, marks:[[0, 'OFF'], [.25, '2'], [.5, '4'], [.75, '6'], [1, '8']]},
    auto:{bind:'brake', kind:'turn', grip:'arm', color:C.red, deg:[-42, 40, 66], len:.16, marks:[[0, '運轉'], [1, '全制動'], [1.2, '非常']]},
    independent:{bind:'independent', kind:'turn', grip:'arm', deg:[-36, 44], len:.12, marks:[[0, '緩解'], [1, '制動']]},
    reverser:{bind:'reverser', kind:'turn', grip:'arm', deg:[0, 38], len:.085, marks:[[1, '前'], [0, '中'], [-1, '後']]},
    tram:{bind:'master', grip:'pistol', deg:[0, -24], brake:[0, 22, 32], len:.09, plate:[.11, .15]},
  };

  class Maker {
    constructor(T, {vmax = 120, tint = [1, 1, 1]} = {}) {
      Object.assign(this, {T, C, vmax, tint, faces:{}, body:new Batch(), prints:[], moves:[null], lamps:[null], screens:[], panes:[], grips:[], buttons:[], names:[], solids:[], group:new T.Group()});
    }

    // ── 位置與最基本的件 ──
    // {on, at:[u, v]} 掛在面上；{at:[x, y, z], face:[左右轉, 上仰]} 直接擺，face 省略＝朝司機、[0, 90]＝朝上
    place({on, at = [0, 0], face = [0, 0], turn = 0, lift = 0}) {
      const {T} = this, m = on ? this.spot(on, at) : new T.Matrix4().makeRotationFromEuler(new T.Euler(-face[1]*RAD, face[0]*RAD, 0, 'YXZ')).setPosition(at[0], at[1], at[2]);
      m.multiply(new T.Matrix4().makeTranslation(0, 0, lift));
      return turn ? m.multiply(new T.Matrix4().makeRotationZ(turn*RAD)) : m;
    }
    // 面上一點的方位。牆面有弧度，所以是函式；其他的面是平的，記成矩陣。
    spot(on, [u, v]) {
      const f = this.faces[on];
      if (!f) throw Error('沒有這個面：' + on);
      return typeof f === 'function' ? f(u, v) : f.clone().multiply(new this.T.Matrix4().makeTranslation(u, v, 0));
    }
    // 面上的折線 [[u, v, 離面多遠], …] → 駕駛室座標
    trace(on, pts) { return on ? pts.map(([u, v, w = 0]) => new this.T.Vector3(0, 0, w).applyMatrix4(this.spot(on, [u, v])).toArray()) : pts; }
    put(s, m, color, o) { this.body.add(s, m, color, o); }
    // 方塊或圓角板。給 name 就把正面登記成可以掛東西的面。大片的會切細讓陰影均勻，看不清楚的件給 step:9 省三角形。
    block({size:[w, h, d], r = .006, bevel = .003, step = Math.min(w, h) > .3 ? .24 : 9, color = C.dark, name, ...o}) {
      const m = this.place(o);
      this.put(refine(slab(this.T, outline(rect(w, h), r), d, bevel), step), m, color, o);
      this.solid(m, [-w/2, -h/2, 0], [w/2, h/2, d], o);
      if (name) this.faces[name] = m.clone().multiply(new this.T.Matrix4().makeTranslation(0, 0, d));
      return m;
    }
    // 任意外形的板，points 逆時針
    plate({points, r = .004, d = .01, bevel = .002, step = .24, color = C.dark, name, ...o}) {
      const m = this.place(o);
      this.put(refine(slab(this.T, outline(points, r), d, bevel), step), m, color, o);
      const [xs, ys] = [0, 1].map(q => points.map(p => p[q]));
      this.solid(m, [Math.min(...xs), Math.min(...ys), 0], [Math.max(...xs), Math.max(...ys), d], o);
      if (name) this.faces[name] = m.clone().multiply(new this.T.Matrix4().makeTranslation(0, 0, d));
      return m;
    }
    // 圓形件，prof 是 [[半徑, 高], …]
    round({prof, seg = 16, color = C.steel, ...o}) { const m = this.place(o); this.put(turned(prof, seg), m, color, o); return m; }
    // 管子，pts 是駕駛室座標；給 on 就是 [u, v, 離面多遠]
    pipe({pts, r = .012, bend = .03, seg = 8, color = C.steel, gloss = .8, on, ...o}) {
      this.put(pipe(this.trace(on, pts), r, lite ? 5 : seg, bend), new this.T.Matrix4(), color, {gloss, ...o});
    }
    // 扶手：兩端有座的不銹鋼管
    rail({on, r = .013, color = C.steel, foot = r*2, ...o}) {
      const pts = this.trace(on, o.pts);
      this.pipe({...o, pts, r, color});
      for (const [a, b] of [[pts[0], pts[1]], [pts.at(-1), pts.at(-2)]]) this.put(turned([[foot, 0], [foot, .008], [r, .02], [0, .02]], 12), this.along(a, b), C.coal, {gloss:.3});
    }
    // 原點在 a、z 朝 b
    along(a, b) {
      const {T} = this, z = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
      return new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), z)).setPosition(...a);
    }

    // ── 印刷：draw(c, 寬, 高)，單位毫米，原點左上 ──
    print({size:[w, h], r = 0, draw, glow = 0, gloss = .06, lift = .0008, px = 2000, part, ...o}) {
      this.prints.push({w, h, r, draw, glow, gloss, px, part, m:this.place({...o, lift})});
    }
    // 面板角落的十字螺絲，at 是一串位置
    screws({at, r = .0042, ...o}) {
      for (const p of at) this.print({...o, at:p, size:[2*r, 2*r], r, gloss:.5, draw(c, w) {
        const q = w/2;
        c.fillStyle = '#6d7478'; c.fillRect(0, 0, w, w); c.beginPath(); c.arc(q*.86, q*.82, q*.72, 0, TAU); c.fillStyle = '#b4babc'; c.fill();
        line(c, q*.5, q, q*1.5, q, q*.3, '#33383b'); line(c, q, q*.5, q, q*1.5, q*.3, '#33383b');
      }});
    }
    label({text, h = .01, color = '#e8e8e2', back, pad = .35, glow = .7, ...o}) {
      const size = o.size || [h*(.2 + [...String(text)].reduce((n, x) => n + (x > '\u2e80' ? 1.05 : .62), 0)) + 2*pad*h, h*1.5];
      this.print({glow, r:back ? h*.2 : 0, ...o, size, draw(c, w, H) {
        if (back) { c.fillStyle = back; c.fillRect(0, 0, w, H); }
        mark(c, text, w/2, H*.53, h*1000, {color, max:w*.96});
      }});
    }

    // ── 會動的件 ──
    // 繞 m 的原點、m 的 x 或 z 軸轉，角度每格由 to(snap) 給。回傳編號，put 時帶 {part:編號}。
    part(m, axis, to, rate = 9) {
      const e = m.elements, q = axis === 'x' ? 0 : 8;
      this.moves.push({hub:[e[12], e[13], e[14]], axis:[e[q], e[q + 1], e[q + 2]], to, rate});
      if (this.moves.length > PARTS) throw Error(`會動的件最多 ${PARTS - 1} 個`);
      return this.moves.length - 1;
    }

    // ── 抓得到的把手、按得到的鈕 ──
    // 幾何併成一片，點選只看這幾份清單。位置記成駕駛室座標，是會動的件在 0 度時的樣子。
    // 把手：m 轉軸的方位、part 會動的件、angle(值) 角度、ends 握把的線段 [[起, 迄], …]、r 握把粗細、stem 桿子的線段、spots 刻度字 [[值, 位置], …]，位置都是 m 的座標；
    // 其餘的 type kind grip color marks deg brake 原樣交給外殼畫螢幕上的把手
    grab(part, m, {ends, stem, spots = [], r = .018, ...o}) {
      const at = p => new this.T.Vector3(...p).applyMatrix4(m).toArray();
      this.grips.push({...o, part, r, ends:ends.map(l => l.map(at)), stem:stem && stem.map(at), spots:spots.map(([v, p]) => [v, at(p)])});
    }
    // 剛登記的那支把手多一個刻度字，o 同 place()
    notch(value, o) { const e = this.place(o).elements; this.grips.at(-1).spots.push([value, e.slice(12, 15), e.slice(8, 11)]); }
    // 鈕：m 是座的方位。沒寫綁定就照字認，都沒有也登記，才不會按到隔壁那顆。回傳編號，put 時帶 {part:編號} 的件按下會沉 deep。
    // 本來就會動的給 part；要用手扳過去的（扳鈕）再給 turn(snap)＝扳過去的角度
    button(m, {bind, text, r = .01, high = .008, deep = .004, part, turn}) {
      const e = m.elements, [say, want] = SAYS[text] ?? [], n = [e[8], e[9], e[10]], id = PARTS + 1 + this.buttons.length;
      this.buttons.push({id, bind:bind ?? say, want, r, deep, part, turn, n, at:[e[12], e[13], e[14]].map((x, j) => x + n[j]*high), k:0});
      return id;
    }
    // 記下錶、燈、鈕、螢幕在哪、綁什麼、刻什麼字，給「這是什麼」指
    name(kind, m, bind, text, r) { this.names.push({kind, bind:typeof bind === 'string' ? bind : '', text:typeof text === 'string' ? text : '', r, at:m.elements.slice(12, 15)}); }
    // 會擋到手的方塊；太小的不算，會動的也不算
    solid(m, lo, hi, {part}) { if (!part && hi[0] - lo[0] > .04 && hi[1] - lo[1] > .04) this.solids.push({m, lo, hi}); }
    // 從 eye 看過去，p 前面有沒有方塊擋著。最後 3 公分不算，把手自己的座才不會擋到自己
    hidden(eye, p) {
      const far = 1 - .03/Math.hypot(...p.map((x, j) => x - eye[j]));
      return this.solids.some(o => {
        const e = (o.inv ??= o.m.clone().invert()).elements, local = ([x, y, z]) => [0, 1, 2].map(j => e[j]*x + e[j + 4]*y + e[j + 8]*z + e[j + 12]), a = local(eye), b = local(p);
        let near = 0, end = far;
        for (let j = 0; j < 3; j++) {
          const d = b[j] - a[j], [q, w] = [(o.lo[j] - a[j])/d, (o.hi[j] - a[j])/d];
          near = Math.max(near, Math.min(q, w)); end = Math.min(end, Math.max(q, w));
        }
        return near < end;
      });
    }
    // 會動的件轉到 deg 度時，件上的一點 p 在哪裡；跟著色裡的 spin 同一條
    swing(part, p, deg) {
      const {hub, axis:[i, j, k]} = this.moves[part], [x, y, z] = p.map((v, q) => v - hub[q]), c = Math.cos(deg*RAD), s = Math.sin(deg*RAD), d = (x*i + y*j + z*k)*(1 - c);
      return [hub[0] + x*c + (j*z - k*y)*s + i*d, hub[1] + y*c + (k*x - i*z)*s + j*d, hub[2] + z*c + (i*y - j*x)*s + k*d];
    }
    value(bind, s) { return pick(LEVER, bind)(s.input, s, this.vmax); }

    lever({type, on, at, face, turn, lift = 0, ...o}) {
      const {kind = 'tilt', bind = 'power', grip = 'bar', deg, brake = deg.map(x => -x), len = .15, wide = .105, color = C.black, stem = C.steel, plate = kind === 'tilt' ? [.075, .19] : null, marks = [], low = .05} = {...LEVERS[type], ...o};
      const {T} = this, base = this.place({on, at, face, turn, lift}), read = pick(LEVER, bind), vmax = this.vmax, tilt = kind === 'tilt';
      const angle = p => { const [a, b, e = mix(a, b, 1.2)] = p < 0 ? brake : deg, k = Math.abs(p); return k > 1 ? e : mix(a, b, k); };
      const I = new T.Matrix4(), hub = base.clone().multiply(I.clone().makeTranslation(0, 0, tilt ? -low : .046)), side = I.clone().makeRotationY(Math.PI/2);
      const part = this.part(hub, tilt ? 'x' : 'z', s => angle(read(s.input, s, vmax)));
      const arm = {add:(s, m, color, gloss) => this.put(s, hub.clone().multiply(m), color, {gloss, part})};
      const lie = (x, y, z) => side.clone().setPosition(x, y, z);
      if (tilt) {
        const [w, h] = plate;
        this.put(slab(T, outline(rect(w, h), .012, 3), .006, .002), base, C.coal, {gloss:.2});
        const v = p => -Math.tan(angle(p)*RAD)*(low + .006), all = [0, 1, ...(bind === 'master' ? [-1, -1.2] : bind === 'brake' ? [1.2] : [])].map(v), a = Math.min(...all), b = Math.max(...all);
        this.print({on, at, face, turn, lift:lift + .0068, size:[w, h], draw(c, W, H) {
          const y = q => H/2 - q*1000;
          c.beginPath(); c.roundRect(W/2 - 7, y(b) - 8, 14, y(a) - y(b) + 16, 7); c.fillStyle = '#060707'; c.fill();
          for (const [p, s] of marks) { line(c, W/2 + 9, y(v(p)), W/2 + 13, y(v(p)), .8, '#e8e8e2'); mark(c, s, W/2 + 14, y(v(p)), s.length > 2 ? 5 : 7, {align:'left', color:p < -1 || p > 1 ? '#ff6a5a' : '#e8e8e2', max:W/2 - 15}); }
        }});
        arm.add(turned([[.009, low*.4], [.009, low + len - .01], [0, low + len - .01]], 10), I, stem, .85);
      } else {
        this.put(turned([[.05, 0], [.046, .012], [.036, .03], [.034, .046], [0, .046]], 20), base, C.coal, {gloss:.25});
        if (marks.length) this.print({on, at, face, turn, lift:lift + .0008, size:[.17, .17], r:.085, draw(c, W) {
          c.translate(W/2, W/2);
          for (const [p, s] of marks) { const w = (90 - angle(p))*RAD, x = Math.cos(w), y = Math.sin(w); line(c, x*52, y*52, x*58, y*58, 1, '#e8e8e2'); mark(c, s, x*70, y*70, s.length > 2 ? 7 : 9, {color:p > 1 ? '#ff6a5a' : '#e8e8e2', max:28}); }
        }});
        arm.add(turned([[.024, 0], [.024, .016], [.018, .022], [0, .022]], 14), I, C.dark, .5);
      }
      const top = low + len;
      if (tilt && grip === 'bar') {
        arm.add(turned(pill(.0175, wide), 12), lie(-wide/2, 0, top), color, .32);
        arm.add(turned([[.02, 0], [.02, .012], [0, .012]], 12), I.clone().makeTranslation(0, 0, top - .026), C.steel, .8);
      } else if (tilt && grip === 'block') {
        arm.add(slab(T, outline(rect(.04, wide), .008, 2), .046, .008), I.clone().makeRotationZ(Math.PI/2).setPosition(0, 0, top - .012), color, .28);
        for (const k of [-1, 1]) arm.add(slab(T, outline(rect(.052, .05), .008, 2), .006, .001), I.clone().makeRotationY(k*Math.PI/2).setPosition(k*(wide/2 - .003), 0, top + .011), C.steel, .7);
      } else if (tilt && o.cone) {   // 上寬下窄的平頂圓頭
        arm.add(turned([[.011, low], [.016, low + .02], [.021, low + len*.45], [.031, low + len*.6], [.034, low + len], [.03, low + len + .008], [0, low + len + .01]], 20), I, color, .35);
      } else if (tilt && grip === 'pistol') {
        arm.add(turned([[.012, low], [.026, low + .012], [.021, low + .035], [.024, low + len*.7], [.029, low + len], [.022, low + len + .014], [0, low + len + .018]], 16), I, color, .28);
        arm.add(turned([[.009, 0], [.009, .006], [0, .008]], 12), I.clone().makeTranslation(0, 0, low + len + .016), C.red, .4);
      } else if (tilt) arm.add(turned(ball(.022), 14), I.clone().makeTranslation(0, 0, top - .02), color, .45);
      else {
        // 平轉的臂從軸心往司機方向伸
        const bar = slab(T, outline([[-.012, .012], [-.008, -len], [.008, -len], [.012, .012]], .006, 2), .011, .003);
        arm.add(bar, I.clone().makeTranslation(0, 0, .008), grip === 'arm' ? color : stem, grip === 'arm' ? .35 : .8);
        if (grip === 'ball') arm.add(turned([[.007, 0], [.008, .016], ...ball(.02).slice(1).map(([r, z]) => [r, z + .016])], 14), I.clone().makeTranslation(0, -len + .008, .016), color, .5);
        else arm.add(turned([[.012, 0], [.013, .012], [0, .016]], 12), I.clone().makeTranslation(0, -len + .006, .012), color, .4);
      }
      if (KEY[bind]) this.button(hub.clone().multiply(I.clone().makeTranslation(0, 0, top)), {bind, r:.024, high:0, part, turn:() => angle(1)});
      else this.grab(part, hub, {type, bind, kind, grip, color, marks, deg, brake, angle, r:tilt ? .02 : .016, stem:tilt && [[0, 0, low + .035], [0, 0, top]],
        ends:[!tilt ? [[0, -len*.4, .014], [0, -len, .018]] : grip === 'pistol' ? [[0, 0, low + .02], [0, 0, top + .01]] : grip === 'ball' ? [[0, 0, top], [0, 0, top]] : [[-wide/2, 0, top], [wide/2, 0, top]]],
        spots:marks.map(([p, text]) => { const w = (90 - angle(p))*RAD; return [p, tilt ? [plate[0]/2 + .003*[...text].length, -Math.tan(angle(p)*RAD)*(low + .006), low + .007] : [.07*Math.cos(w), .07*Math.sin(w), -.045]]; })});
    }

    // 圓形儀表。hands：[[讀哪個值, 顏色], …]；unit 寫 kPa、kg/cm²、bar、MPa 時氣壓會自動換算
    gauge({r = .06, hands, bind = 'speed', rim = C.chrome, dark = false, unit = 'km/h', min = 0, max = this.vmax, major = 20, from = 225, to = -45, glow = .85, ...o}) {
      const {T} = this, m = this.place(o), scale = PRESSURE[unit] || 1, up = z => m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, z));
      this.put(turned([[r + .011, 0], [r + .011, .007], [r + .007, .012], [r + .001, .012], [r, .002]], 36), m, rim, {gloss:rim === C.chrome || rim === C.brass ? 1 : .3});
      this.print({...o, size:[2*r, 2*r], r, lift:(o.lift || 0) + .002, glow, gloss:.16, px:r > .045 ? 2600 : 3200, draw(c, w) { c.translate(w/2, w/2); face(c, w/2, {min, max, major, from, to, dark, unit, ...o}); }});
      this.name('gauge', m, (hands ?? [[bind]]).map(([k]) => (typeof k === 'string' ? k : '')).join('/'), o.name, r);
      (hands || [[bind, dark ? '#f4f4ee' : '#15181a']]).forEach(([key, color], j) => {
        const read = pick(VALUE, key), at = up(.008 + .002*j), L = r*(.82 - .1*j);
        const part = this.part(at, 'z', s => mix(from, to, clamp((read(s)*scale - min)/(max - min), -.03, 1.03)), 7);
        this.put(slab(T, outline([[-r*.24, -r*.03], [L*.7, -r*.028], [L, -r*.006], [L, r*.006], [L*.7, r*.028], [-r*.24, r*.03]], 0), .001, 0), at, parseInt(color.slice(1), 16), {glow:.8, part});
        this.put(turned([[r*.09, 0], [r*.09, .002], [r*.05, .0035], [0, .0035]], 12), at, j ? C.steel : C.black, {gloss:.4, part});
      });
    }

    // 液晶螢幕。draw 是 'speed'、'stops'、'train'、'atp'、'digits' 或自己的 (c, snap, 寬, 高)
    screen({size:[w, h], draw = 'train', hz = 6, edge = .012, back = '#070b0e', frame = C.black, d = .014, ...o}) {
      const paint = typeof draw === 'function' ? draw : pick(SCREEN, draw), px = (lite ? 1100 : 2000)*Math.min(1, .28/w);
      this.name('screen', this.place(o), draw, '', Math.min(w, h)/2);
      if (edge) this.block({...o, size:[w + 2*edge, h + 2*edge, d], r:.008, color:frame, gloss:.35});
      this.screens.push({w, h, px, hz, m:this.place({...o, lift:(o.lift || 0) + (edge ? d : 0) + .0009}), draw(c, s) {
        c.fillStyle = back; c.fillRect(0, 0, w*1000, h*1000); paint(c, s, w*1000, h*1000, s.cars && o.cars ? {...o, cars:s.cars} : o);   // 自己設計的車照它的節數
      }});
    }

    // 指示燈。items:[[文字, 顏色, 綁定], …] 會照 step 排成一列。press：照光按鈕，給綁定或 true（照字認）；「確認」一定是
    lamp({items, step = [.034, 0], at = [0, 0], text, color = C.green, bind = 'on', r = .0085, square, h = .0095, below = r + h*1.2, press = text === '確認', ...o}) {
      if (items) return items.forEach(([text, color, bind], j) => this.lamp({at:[at[0] + step[0]*j, at[1] + step[1]*j, ...at.slice(2)], text, color, bind, r, square, h, below, ...o}));
      const m = this.place({...o, at}), {T} = this, lit = this.lamps.push(pick(LAMP, bind)) - 1, part = press ? this.button(m, {bind:press === true ? undefined : press, text, r:square ? (square[0] + square[1])/4 : r, deep:.003}) : 0;
      this.name('lamp', m, bind, text, square ? Math.max(...square)/2 : r);
      if (lit >= LAMPS) throw Error(`燈最多 ${LAMPS - 1} 盞`);
      if (square) {
        const [w, H] = square;
        this.put(slab(T, outline(rect(w + .005, H + .005), .003, 1), .004, .0015), m, C.black, {gloss:.3});
        this.put(slab(T, outline(rect(w, H), .002, 1), .006, .001), m, dim(color), {gloss:.3, lit, part});
        if (text) this.label({...o, at, text, h:Math.min(H*.62, w/(.7 + [...text].length)), color:'#0c0d0e', lift:(o.lift || 0) + .0066, size:square, glow:0, part});
      } else {
        this.put(turned([[r + .004, 0], [r + .003, .004], [r, .003]], 12), m, C.steel, {gloss:.8});
        this.put(turned([[r, .003], ...dome(r, r*.55, 2, .003).slice(1)], 12), m, dim(color), {gloss:.5, lit, part});
        if (text) this.label({...o, at:[at[0], at[1] - below, ...at.slice(2)], text, h});
      }
    }

    // 按鈕、旋鈕、鑰匙。kind：push、square、toggle、rotary、mushroom、key。items:[[文字, 顏色, 綁定], …]，綁定沒寫就照字認；有綁定的扳鈕與燈、雨刷旋鈕跟著資料動
    key({items, step = [.036, 0], at = [0, 0], kind = 'push', text, color = C.coal, bind, r = .01, h = .0095, below = r + h*1.3, ...o}) {
      if (items) return items.forEach(([text, color, bind], j) => this.key({at:[at[0] + step[0]*j, at[1] + step[1]*j, ...at.slice(2)], text, color, bind, kind, r, h, below, ...o}));
      const m = this.place({...o, at}), {T} = this, ring = p => this.put(turned(p, 16), m, C.steel, {gloss:.7});
      const push = (deep, high, size = r) => this.button(m, {bind:bind ?? (kind === 'mushroom' ? 'eb' : undefined), text, r:size, high, deep});
      bind ??= SAYS[text]?.[0];
      this.name('key', m, bind ?? (kind === 'mushroom' ? 'eb' : ''), text, r);
      if (kind === 'square') {
        this.put(slab(T, outline(rect(r*2.4, r*2.4), .003, 1), .005, .001), m, C.black, {gloss:.3});
        this.put(slab(T, outline(rect(r*2, r*2), .003, 2), .01, .002), m, color, {gloss:.25, glow:.25, part:push(.004, .01)});
      } else if (kind === 'toggle') {
        ring([[r*.7, 0], [r*.7, .004], [r*.4, .006], [0, .006]]);
        const read = bind && pick(KEY, bind), part = bind ? this.part(m, 'x', s => read(s) ? -23 : 23, 14) : 0;
        this.button(m, {bind, r:.012, high:.018, part, turn:s => read(s) ? 23 : -23});
        this.put(turned([[.0028, 0], [.0042, .02], [.003, .024], [0, .024]], 8), part ? m : m.clone().multiply(new T.Matrix4().makeRotationX(.4)), C.steel, {gloss:.9, part});
      } else if (kind === 'rotary' || kind === 'key') {
        ring([[r*1.3, 0], [r*1.3, .003], [r, .005], [0, .005]]);
        const level = kind === 'rotary' && {lights:s => s.lights ?? 1, wiper:s => s.wiper ?? 0}[bind], part = level ? this.part(m, 'z', s => 35 - 35*level(s), 12) : push(.002, .015, r*1.2);
        if (level) this.button(m, {bind, r:r*1.2, high:.015, part});
        this.put(slab(T, outline(rect(r*.55, r*2), .002, 2), kind === 'key' ? .022 : .015, .002), level ? m : m.clone().multiply(new T.Matrix4().makeRotationZ(-.6)), kind === 'key' ? C.steel : color, {gloss:.4, part});
      } else if (kind === 'mushroom') {
        this.put(turned([[r*1.9, 0], [r*1.9, .003], [0, .003]], 20), m, C.yellow);
        this.put(turned([[r*.9, 0], [r*.9, .014], [r*1.5, .018], ...dome(r*1.5, r*.6, 3, .02).slice(1)], 20), m, C.red, {gloss:.35, part:push(.007, .02, r*1.5)});
      } else {
        ring([[r + .003, 0], [r + .003, .003], [r + .001, .005], [r, .004]]);
        this.put(turned([[r, 0], [r, .008], [r*.8, .0095], [0, .0095]], 16), m, color, {gloss:.3, glow:.15, part:push(.004, .0095)});
      }
      if (text) this.label({...o, at:[at[0], at[1] - below, ...at.slice(2)], text, h});
    }

    // 掛在牆上的話筒，線往下垂
    phone({color = C.black, cord = .34, ...o}) {
      const m = this.place(o), {T} = this, at = (x, y, z) => m.clone().multiply(new T.Matrix4().makeTranslation(x, y, z));
      this.put(slab(T, outline(rect(.075, .2), .012, 3), .03, .006), m, C.dark, {gloss:.25});
      this.put(slab(T, outline(rect(.042, .2), .02, 4), .022, .008), at(0, 0, .05), color, {gloss:.35});
      for (const y of [-.078, .078]) this.put(turned([[.027, 0], [.031, .012], [.026, .034], [0, .036]], 16), at(0, y, .036), color, {gloss:.35});
      const n = lite ? 8 : 14, pts = Array.from({length:n*6 + 1}, (_, j) => { const w = j/6*TAU, k = j/(n*6); return [.009*Math.cos(w), -.1 - cord*k, .05 + .02*Math.sin(k*Math.PI) + .009*Math.sin(w)]; });
      this.put(pipe(pts, .0032, 4), m, color, {gloss:.3});
    }

    seat({at:[x, z], y = .46, color = C.coal, yaw = 0}) {
      const {T} = this, m = new T.Matrix4().makeRotationY(yaw*RAD).setPosition(x, 0, z), up = (X, Y, Z, tip = 0) => m.clone().multiply(new T.Matrix4().makeRotationX(tip*RAD - Math.PI/2).setPosition(X, Y, Z));
      this.put(turned([[.2, 0], [.18, .03], [.045, .05], [.04, y - .06], [0, y - .06]], 16), up(0, 0, 0), C.dark, {gloss:.3});
      this.put(slab(T, outline(rect(.48, .46), .07, 4), .09, .03), up(0, y - .06, 0), color);
      this.put(slab(T, outline(rect(.46, .62), .08, 4), .09, .03), up(0, y + .3, .29, 98).multiply(new T.Matrix4().makeRotationY(Math.PI)), color);
    }

    // ── 蒸汽：焰門、水位計、閥、手輪 ──
    fire(o) {
      const {T} = this, m = this.place(o), at = (x, y, z) => m.clone().multiply(new T.Matrix4().makeTranslation(x, y, z));
      const lit = this.lamps.push(s => (.35 + .5*(s.steam?.fire ?? .4))*(.86 + .14*Math.sin(s.t*7.3)*Math.sin(s.t*3.1))) - 1;
      this.put(turned([[.22, 0], [.22, .02], [.19, .035], [.165, .035], [.16, .01]], 24), m, C.iron, {gloss:.35});
      this.put(slab(T, outline(rect(.3, .3), .15, 7), .012, 0), m, dim(0xff7a22), {lit});
      for (const k of [-1, 1]) {
        this.put(slab(T, outline([[k*.012, k*-.15], [k*.1, k*-.12], [k*.155, 0], [k*.1, k*.12], [k*.012, k*.15]], .02, 2), .016, .004), at(0, 0, .024), C.iron, {gloss:.4});
        this.put(slab(T, outline(rect(.016, .09), .006, 2), .03, .004), at(k*.05, 0, .04), C.steel, {gloss:.8});
      }
    }
    water({h = .17, ...o}) {
      const {T} = this, m = this.place(o), at = (x, y, z) => m.clone().multiply(new T.Matrix4().makeTranslation(x, y, z));
      for (const k of [-1, 1]) {
        this.put(slab(T, outline(rect(.045, .034), .008, 2), .06, .006), at(0, k*(h/2 + .015), 0), C.brass, {gloss:.9});
        this.put(turned([[.008, 0], [.008, .03], [.013, .034], [.013, .042], [0, .044]], 10), at(k*.02, k*(h/2 + .015), .03).multiply(new T.Matrix4().makeRotationY(k*Math.PI/2)), C.brass, {gloss:.9});
      }
      this.put(slab(T, outline(rect(.036, h), .006, 2), .03, .003), at(0, 0, .012), C.iron, {gloss:.3});
      this.screen({...o, lift:(o.lift || 0) + .043, size:[.018, h - .01], edge:0, hz:5, draw(c, s, w, H) {
        const y = H*(1 - clamp(VALUE.water(s) + .008*Math.sin(s.t*2.3)));
        c.fillStyle = '#dfe6e2'; c.fillRect(0, 0, w, H); c.fillStyle = '#2f5f73'; c.fillRect(0, y, w, H - y);
        for (let j = 0; j < 4; j++) line(c, w*.2 + j*w*.2, 0, w*.2 + j*w*.2, H, .7, 'rgba(180,40,30,.55)');
        line(c, 0, H*.72, w, H*.72, 1.6, '#c0301f');
      }});
    }
    valve({r = .032, color = C.red, ...o}) {
      const {T} = this, m = this.place(o), out = z => m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, z));
      this.put(turned([[.017, 0], [.02, .012], [.02, .03], [.008, .038], [.007, .06], [0, .062]], 10), m, C.brass, {gloss:.9});
      this.put(turned([[r - .006, .003], [r, 0], [r + .005, .003], [r, .008], [r - .006, .003]], 12), out(.052), color, {gloss:.4});
      for (const k of [0, 60, 120]) this.put(slab(T, outline(rect(.006, 2*r), .002, 1), .005, .001), out(.052).multiply(new T.Matrix4().makeRotationZ(k*RAD)), color, {gloss:.4});
    }
    // 從車頂垂下來的拉繩，木握把往下拉。at 是握把中間
    cord({bind = 'horn', long = .7, ...o}) {
      const {T} = this, m = this.place({face:[0, 90], ...o}), part = this.button(m, {bind, r:.026, high:0, deep:.04});
      this.put(turned([[.0032, .03], [.0032, long]], 6), m, 0xb39a6e, {gloss:.1, part});
      this.put(turned([[0, -.046], [.011, -.041], [.014, -.012], [.0115, .024], [.006, .036], [0, .038]], 12), m, 0x7a5230, {gloss:.4, part});
    }
    // 會轉的手輪（逆轉機、手軔機）。deg 是 0 與 1 的角度，可以超過一圈
    wheel({r = .14, bind = 'cutoff', deg = [0, 720], color = C.iron, foot = .1, ...o}) {
      const {T} = this, m = this.place(o), read = pick(LEVER, bind), part = this.part(m, 'z', s => mix(...deg, read(s.input, s, this.vmax)), 4), up = z => m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, z));
      if (foot) this.put(turned([[.05, 0], [.045, foot], [.02, foot + .01], [0, foot + .01]], 14), up(-foot), C.iron, {gloss:.3});
      this.put(turned([[r - .014, .02], [r - .006, .009], [r + .006, .009], [r + .012, .02], [r + .004, .031], [r - .008, .031], [r - .014, .02]], 28), m, C.steel, {gloss:.9, part});
      for (const k of [0, 120, 240]) this.put(slab(T, outline([[-.012, 0], [.012, 0], [.008, r], [-.008, r]], .003, 1), .012, .003), up(.013).multiply(new T.Matrix4().makeRotationZ(k*RAD)), color, {gloss:.4, part});
      this.put(turned([[.03, 0], [.03, .03], [.02, .04], [0, .04]], 14), m, color, {gloss:.4, part});
      this.put(turned([[.007, 0], [.012, .02], [.013, .07], [.008, .085], [0, .087]], 10), up(.026).multiply(new T.Matrix4().makeTranslation(0, r, 0)), color, {gloss:.5, part});
      const rim = Array.from({length:17}, (_, j) => [r*Math.sin(j*TAU/16), r*Math.cos(j*TAU/16), .02]);
      this.grab(part, m, {type:'wheel', bind, kind:'turn', grip:'wheel', color, deg, brake:deg, marks:[], angle:p => mix(...deg, p), ends:[[[0, r, .03], [0, r, .11]], ...rim.slice(1).map((p, j) => [rim[j], p])]});
    }

    // ── 收合與每格更新 ──
    finish() {
      const {T} = this;
      const u = this.uniforms = {uLamp:{value:new T.Vector3()}, uLampColor:{value:new T.Color(0)}, uPanel:{value:0}, uTint:{value:new T.Vector3(...this.tint)}, uRoom:{value:1},
        uHub:{value:new Float32Array(4*PARTS)}, uAxis:{value:new Float32Array(4*PARTS)}, uPush:{value:new Float32Array(8)}, uLit:{value:new Float32Array(LAMPS)}};
      this.moves.forEach((o, j) => { if (o) { u.uHub.value.set(o.hub, j*4); u.uAxis.value.set(o.axis, j*4); } });
      const ink = Object.assign(new Batch(), {runs:[]}), uv = this.atlas(ink);
      shade(this.body, [this.body, ink]);
      const add = (geometry, material, name, order = 0) => {
        const mesh = new T.Mesh(geometry, material);
        Object.assign(mesh, {name, frustumCulled:false, renderOrder:order});
        mesh.userData.mm2 = 1;               // 掛地圖螢幕的模組不要拿它當螢幕
        material.userData.persist = true;    // 換段回收舊場景時跳過
        this.group.add(mesh);
        return mesh;
      };
      add(this.body.geometry(T), material(T, u), 'solid');
      if (uv.length) add(ink.geometry(T, uv), material(T, u, this.sheet), 'print', 1);
      for (const o of this.screens) {
        o.canvas = document.createElement('canvas');
        o.canvas.width = Math.round(o.w*o.px); o.canvas.height = Math.round(o.h*o.px);
        o.map = new T.CanvasTexture(o.canvas);
        Object.assign(o.map, {colorSpace:T.SRGBColorSpace, generateMipmaps:false, minFilter:T.LinearFilter});
        o.mesh = add(new T.PlaneGeometry(o.w, o.h), new T.MeshBasicMaterial({map:o.map}), 'screen');
        o.m.decompose(o.mesh.position, o.mesh.quaternion, o.mesh.scale);
      }
      if (this.panes.length) this.glaze(add);
      this.tris = this.group.children.reduce((n, m) => n + m.geometry.index.count/3, 0);
      return this;
    }
    // 玻璃合成一片。雨和雨刷的模組靠「半透明、有貼圖、64 個頂點以內」認窗，uniforms.room135 是它認得的記號。
    glaze(add) {
      const {T} = this, s = shape(), uv = [], k = Math.max(0, Math.floor(64/this.panes.length/4) - 1);
      for (const {pts, r, at, up} of this.panes) {
        const l = outline(k ? pts : pts.map(([x, y]) => [x, y]), k && r, Math.min(k, 3)), base = s.p.length/3, ys = pts.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
        for (const [x, y] of l) { vert(s, ...at(x, y), ...up); uv.push(.5, (y - y0)/(y1 - y0)); }
        for (const j of fill(T, l)) s.i.push(base + j);
      }
      const c = Object.assign(document.createElement('canvas'), {width:4, height:64}).getContext('2d'), g = c.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, 'rgba(210,228,236,.13)'); g.addColorStop(.35, 'rgba(210,228,236,.02)'); g.addColorStop(1, 'rgba(210,228,236,.05)');
      c.fillStyle = g; c.fillRect(0, 0, 4, 64);
      const b = new Batch(), map = new T.CanvasTexture(c.canvas), glass = new T.MeshBasicMaterial({map, transparent:true, depthWrite:false, side:T.DoubleSide});
      map.colorSpace = T.SRGBColorSpace; glass.uniforms = {room135:{value:0}};
      b.add(s, new T.Matrix4(), 0xffffff);
      this.glass = add(b.geometry(T, uv), glass, 'glass', -40);
    }
    // 印刷件排進一張圖；排不下就整張縮小重排
    atlas(ink) {
      const W = lite ? 1024 : 2048, gap = 4, list = [...this.prints].sort((a, b) => b.h*b.px - a.h*a.px), uv = [];
      let k = lite ? .5 : 1, height;
      for (;; k *= .9) {
        let x = gap, y = gap, row = 0;
        for (const o of list) {
          o.cw = Math.ceil(o.w*o.px*k); o.ch = Math.ceil(o.h*o.px*k);
          if (x + o.cw + gap > W) { x = gap; y += row + gap; row = 0; }
          Object.assign(o, {x, y}); x += o.cw + gap; row = Math.max(row, o.ch);
        }
        height = y + row + gap;
        if (height <= W && list.every(o => o.cw + 2*gap <= W)) break;
      }
      if (!list.length) return uv;
      const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
      canvas.width = W; canvas.height = height;
      for (const o of list) {
        c.save(); c.translate(o.x, o.y); c.beginPath(); c.rect(0, 0, o.cw, o.ch); c.clip(); c.scale(o.cw/(o.w*1000), o.ch/(o.h*1000)); o.draw(c, o.w*1000, o.h*1000); c.restore();
        const s = shape(), l = outline(rect(o.w, o.h), o.r, o.r > .02 ? 9 : 2);
        for (const [x, y] of l) { vert(s, x, y, 0, 0, 0, 1); uv.push((o.x + (x/o.w + .5)*o.cw)/W, 1 - (o.y + (.5 - y/o.h)*o.ch)/height); }
        for (let j = 2; j < l.length; j++) s.i.push(0, j - 1, j);
        const from = ink.p.length/3;
        ink.add(s, o.m, 0xffffff, o); ink.runs.push([from, from + l.length]);
      }
      const map = this.sheet = new this.T.CanvasTexture(canvas);
      map.colorSpace = this.T.SRGBColorSpace; map.anisotropy = 8;
      return uv;
    }

    // light：{room 車內亮度 0–1, panel 儀表透光 0–1, lamp 台燈亮度}
    tick(s, dt, light) {
      const u = this.uniforms;
      u.uPanel.value = light.panel; u.uRoom.value = light.room; u.uLampColor.value.setRGB(1, .82, .56).multiplyScalar(light.lamp);
      // force：手扳著的角度，跟得緊一點；hot：手在上面
      this.moves.forEach((o, j) => {
        if (!o) return;
        const goal = o.force ?? o.to(s);
        o.now = o.now == null ? goal : goal + (o.now - goal)*Math.exp(-dt*(o.force == null ? o.rate : 32));
        o.warm = mix(o.warm || 0, +!!o.hot, Math.min(1, dt*14));
        u.uHub.value[j*4 + 3] = o.now*RAD; u.uAxis.value[j*4 + 3] = o.warm;
      });
      const busy = this.buttons.filter(o => { o.k = mix(o.k, +!!o.down, Math.min(1, dt*40)); return o.hot || o.down || o.k > .02; });
      for (let j = 0; j < 2; j++) { const o = busy[j]; u.uPush.value.set(o ? [...o.n.map(x => -x*o.deep*o.k), o.id] : [0, 0, 0, 0], j*4); }
      this.lamps.forEach((read, j) => {
        if (read) u.uLit.value[j] += (clamp(+read(s) || 0) - u.uLit.value[j])*(dt ? Math.min(1, dt*18) : 1);
      });
      // 螢幕一格最多重畫一片
      this.time = (this.time || 0) + dt;
      const due = this.screens.filter(o => !(this.time < o.next)).sort((a, b) => (a.next || 0) - (b.next || 0))[0];
      if (due) this.paint(due, s);
      for (const o of this.screens) o.mesh.material.color.setScalar(.62 + .38*light.room);
    }
    paint(o, s) {
      const c = o.canvas.getContext('2d');
      o.next = (this.time || 0) + 1/o.hz;
      c.setTransform(o.canvas.width/(o.w*1000), 0, 0, o.canvas.height/(o.h*1000), 0, 0);
      o.draw(c, s);
      o.map.needsUpdate = true;
    }

    dispose() {
      this.group.removeFromParent();
      for (const {geometry, material} of [...this.group.children]) { geometry.dispose(); material.map?.dispose(); material.dispose(); }
      this.group.clear();
    }
  }

  window.DriveCabParts = {Maker, C, LEVERS, SCREEN, VALUE, LAMP, SAYS, outline, rect, refine, turned, slab, pipe, dome, ball, pill, fill, shape, vert, quad, mark, line, box, Batch, mix, clamp};
})();
