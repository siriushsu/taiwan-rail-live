// 平交道與景點的人，鳴笛後會揮手。沿線街景已經畫好平交道的地方只加人；沒畫的自己搭遮斷機、警報燈、路面與等著的車，每一處平交道都看得出來。
// 外殼每格給 DriveScene.friends(list)，接近了才分格搭起來，過了就拆；state 是 none 的那一處沒有人，只有平交道。cheer(id) 讓那一處的人一起揮手。
// 警報機照《道路交通標誌標線號誌設置規則》第 72、199、202、220、233 條：柱子橙黑橫紋每條 40 公分，燈箱離地 2.4 公尺以上，
// 兩盞紅燈並列、每分鐘交替 40 到 50 次，叉形標白底紅邊。輕軌路口改立聲光號誌，照第 194、199、200、220 條。
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90, here = document.currentScript.src;
  if (!api || !tail) return;
  const FAR = 900, NEAR = 420;         // 幾公尺內開始搭、幾公尺內有人
  const MOST = 3;                      // 同時最多幾處
  const CLEAR = 4.6;                   // 人至少離鋼軌幾公尺
  const STEP = .45;                    // 路邊的人站的地方跟路面最多差幾公尺，免得站到墊高的路底下
  const BAR = 3.2;                     // 遮斷機離鋪面邊緣幾公尺
  const NEXT = BAR + CLEAR + 2.7;      // 兩股之間至少這麼寬，中間才放得下遮斷機跟等的人
  const FLASH = 60/45;                 // 紅燈交替一輪幾秒
  const WIDE = 6;                      // 路寬
  const TAU = Math.PI*2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a)*k;
  const ease = k => k*k*(3 - 2*k), smooth = (a, b, x) => ease(clamp((x - a)/(b - a)));
  const lerp = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const wrap = a => ((a + Math.PI)%TAU + TAU)%TAU - Math.PI;
  const dice = seed => () => ((seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) >>> 0)/4294967296;
  const full = (w.rideQuality?.loaded ?? 'fine') === 'fine' && !matchMedia('(pointer: coarse)').matches;

  let T = null, kit = null, crew = null, scooter = null, loading = null;
  let list = [], stamp = 0, clock = 0, turn = 0;
  const sites = new Map();

  // ── 形狀 ────────────────────────────────────────────
  // how：[反光, 夜裡自己亮多少]
  const MATTE = [0, 0], PAINT = [.7, 0], SATIN = [.25, 0], GLASS = [1, 0], BEAM = [.3, 1], BLANK = [.97, .97];
  const COAT = '#ff00ff';              // 這個顏色的面換成那輛車的烤漆
  const inks = new Map(), ink = hex => { let c = inks.get(hex); if (!c) inks.set(hex, c = new T.Color(hex).toArray()); return c; };
  const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  const less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v/l); };
  class Shape {
    constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.u = []; }
    put(p, n, c, k = MATTE, u = BLANK) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.k.push(k[0], k[1]); this.u.push(u[0], u[1]); }
    // 凸多邊形，從外面看是逆時針
    face(list, hex, how, uv) {
      const n = unit(cross(less(list[1], list[0]), less(list.at(-1), list[0]))), c = ink(hex);
      for (let i = 1; i < list.length - 1; i++) for (const j of [0, i, i + 1]) this.put(list[j], n, c, how, uv?.[j]);
    }
    // 中心、三邊長；turn 繞 y 軸
    box([x, y, z], [a, b, c], hex, how, turn = 0) {
      const C = Math.cos(turn), S = Math.sin(turn), at = ([i, j, k]) => { const u = i*a/2, v = k*c/2; return [x + u*C + v*S, y + j*b/2, z + v*C - u*S]; };
      for (const f of [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
        [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]) this.face(f.map(at), hex, how);
    }
    // 圓柱，兩頭可以不同粗
    tube(a, b, r0, r1, hex, how, sides = 10) {
      const y = unit(less(b, a)), x = unit(cross(Math.abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0], y)), z = cross(x, y), c = ink(hex);
      const out = i => { const t = i/sides*TAU; return x.map((v, k) => v*Math.sin(t) + z[k]*Math.cos(t)); }, rim = (o, r, i) => { const n = out(i); return o.map((v, k) => v + n[k]*r); };
      for (let i = 0; i < sides; i++) for (const [o, r, k] of [[a, r0, i], [a, r0, i + 1], [b, r1, i + 1], [a, r0, i], [b, r1, i + 1], [b, r1, i]]) this.put(rim(o, r, k), out(k), c, how);
      this.face(Array.from({length:sides}, (_, i) => rim(b, r1, i)), hex, how);
      this.face(Array.from({length:sides}, (_, i) => rim(a, r0, sides - i)), hex, how);
    }
    // 相鄰的面夾角小就磨圓
    round(crease) {
      const {p, n} = this, at = new Map(), was = n.slice(), key = i => `${Math.round(p[i]*500)},${Math.round(p[i + 1]*500)},${Math.round(p[i + 2]*500)}`;
      for (let i = 0; i < p.length; i += 3) { const k = key(i); if (!at.has(k)) at.set(k, []); at.get(k).push(was.slice(i, i + 3)); }
      for (let i = 0; i < p.length; i += 3) { const own = was.slice(i, i + 3), v = unit(at.get(key(i)).filter(o => dot(o, own) > crease).reduce((a, o) => a.map((x, k) => x + o[k]), [0, 0, 0])); n[i] = v[0]; n[i + 1] = v[1]; n[i + 2] = v[2]; }
    }
    geometry() {
      const g = new T.BufferGeometry();
      for (const [name, of, size] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['how9', this.k, 2], ['uv', this.u, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(of, size));
      return g;
    }
  }
  // 車、遮斷機、路燈只做一份；換烤漆時只換顏色那一欄
  const made = {}, coated = {};
  function* part(name, paint) {
    if (!made[name]) {
      const s = SHAPES[name]();
      yield;
      made[name] = s.geometry();
      yield;
    }
    const g = made[name], key = name + paint;
    if (!paint) return g;
    if (coated[key]) return coated[key];
    const o = coated[key] = new T.BufferGeometry(), c = g.attributes.color.array.slice(), to = ink(paint);
    for (let i = 0; i < c.length; i += 3) if (c[i] === 1 && c[i + 1] === 0 && c[i + 2] === 1) c.set(to, i);
    for (const k in g.attributes) o.setAttribute(k, k === 'color' ? new T.BufferAttribute(c, 3) : g.attributes[k]);
    return o;
  }

  // 車頭朝 +x、輪底在 0。一節一節的剖面：[x, 底, 腰線, 頂, 半寬, 腰線半寬, 頂半寬, 這節到下一節的窗]
  const CARS = {
    sedan:{wheel:[1.34, -1.33, .325], rows:[[2.3, .34, .56, .6, .64, .6, .54], [2.2, .24, .65, .69, .8, .76, .66], [1.9, .2, .73, .78, .885, .84, .74], [1.2, .2, .83, .9, .9, .86, .76, 'front'], [.42, .2, .9, 1.36, .9, .87, .6, 'side'],
      [.05, .2, .91, 1.44, .9, .87, .6, 'side'], [-.28, .2, .92, 1.46, .9, .87, .6, 'post'], [-.38, .2, .92, 1.46, .9, .87, .6, 'side'], [-1.05, .2, .94, 1.4, .9, .87, .6, 'front'], [-1.68, .2, .96, 1.03, .89, .85, .72], [-2.12, .22, .93, .97, .86, .82, .74], [-2.3, .36, .78, .82, .74, .72, .64]]},
    wagon:{wheel:[1.3, -1.32, .345], rows:[[2.12, .4, .68, .74, .68, .64, .56], [2.02, .28, .79, .85, .83, .79, .7], [1.72, .24, .87, .94, .905, .87, .76], [1.12, .24, .96, 1.04, .915, .88, .77, 'front'], [.5, .24, 1.01, 1.51, .915, .88, .64, 'side'],
      [.15, .24, 1.02, 1.6, .915, .88, .63, 'side'], [-.2, .24, 1.03, 1.63, .915, .88, .63, 'post'], [-.3, .24, 1.03, 1.63, .915, .88, .63, 'side'], [-1.02, .24, 1.04, 1.62, .915, .88, .62, 'post'], [-1.12, .24, 1.04, 1.61, .915, .88, .62, 'side'], [-1.72, .24, 1.05, 1.53, .905, .87, .6, 'front'], [-2.02, .28, 1.03, 1.08, .88, .84, .74], [-2.14, .4, .8, .85, .8, .77, .7]]},
    truck:{wheel:[1.36, -1.2, .28], rows:[[2, .34, .9, .96, .66, .64, .56], [1.92, .28, .99, 1.05, .75, .73, .64, 'front'], [1.44, .26, 1.03, 1.77, .77, .75, .6, 'side'], [1.2, .26, 1.03, 1.84, .77, .75, .6, 'side'], [.78, .26, 1.03, 1.85, .77, .75, .6, 'post'], [.62, .26, 1.03, 1.83, .77, .75, .6]]},
  };
  const COATS = ['#e9e8e3', '#b9bdc0', '#6d7276', '#23262a', '#2f4462', '#7d3a34', '#eceded'], BIKES = ['#d9d7d0', '#a8322b', '#39566f', '#24272b', '#c9b48a', '#6e8f86'], HATS = ['#e8e6df', '#23262a', '#9d2b28', '#3a5a7a', '#d8c08c'];
  const DARK = '#191b1d', STEEL = '#8c9092', STONE = '#a5a198', GREY = '#9da2a4';
  function car(name) {
    const s = new Shape(), {rows, wheel:[front, back, r]} = CARS[name], wide = Math.max(...rows.map(q => q[4])), bed = name === 'truck';
    const ring = ([x, low, belt, top, a, b, c]) => { const h = Math.min(.07, (top - belt)*.5); return [[x, low, a*.92], [x, low + .15, a], [x, belt - .1, a], [x, belt, b], [x, top - h, c + .05], [x, top, c - .08], [x, top + .012, 0]]; };
    const flip = q => q.map(([x, y, z]) => [x, y, -z]).reverse();
    for (let i = 0; i < rows.length - 1; i++) {
      const A = ring(rows[i]), B = ring(rows[i + 1]), kind = rows[i][7];
      for (let j = 0; j < 6; j++) {
        const pane = kind === 'front' ? j > 2 : kind === 'side' && j === 3, black = !j || kind === 'post' && j === 3, q = [A[j], A[j + 1], B[j + 1], B[j]];
        for (const f of [q, flip(q)]) s.face(f, pane ? '#10161b' : black ? DARK : COAT, pane ? GLASS : black ? MATTE : PAINT);
      }
    }
    for (const [row, nose] of [[rows[0], true], [rows.at(-1), false]]) { const R = ring(row), hull = [...R, ...flip(R)]; s.face(nose ? hull.reverse() : hull, COAT, PAINT); }
    s.round(.8);
    for (const x of [front, back]) for (const side of [-1, 1]) {
      const at = (t, d, off) => [x + Math.cos(t*side)*d, r + Math.sin(t)*d*side*side, side*(wide + off)], disc = (n, d, off, from = 0, to = TAU) => Array.from({length:n}, (_, i) => at(mix(from, to, i/n)*side, d, off));
      s.face(disc(14, r + .06, .003, -.2, Math.PI + .5), DARK);
      s.tube([x, r, side*(wide - .19)], [x, r, side*(wide + .008)], r, r, '#141517', MATTE, 18);
      s.face(disc(18, r*.68, .012), '#a4a8ab', SATIN);
      for (let i = 0; i < 5; i++) s.face([[-.32, .6], [-.2, .24], [.2, .24], [.32, .6]].map(([a, d]) => at((i/5*TAU + a)*side, r*d, .016)), DARK);
    }
    // 車燈嵌在車身轉角
    const corner = ([x0, , y0, , z0], [x1, , y1, , z1], hex) => { for (const side of [-1, 1]) { const a = Math.sign(x0), l = Math.hypot(x0 - x1, z1 - z0), nx = a*(z1 - z0)/l, nz = a*(x0 - x1)/l; s.box([(x0 + x1)/2 - nx*.09, (y0 + y1)/2 - .06, side*((z0 + z1)/2 - nz*.09)], [.2, .12, l + .03], hex, BEAM, -Math.atan2(side*nz, nx)); } };
    corner(rows[0], rows[1], '#dfe3e4');
    if (!bed) corner(rows.at(-1), rows.at(-2), '#a3150f');
    const end = rows.at(-2)[0], stern = bed ? -2.08 : end, sill = rows.find(q => q[7] === 'front');
    for (const side of [-1, 1]) {
      if (bed) s.box([stern - .02, .62, side*(wide - .19)], [.06, .12, .24], '#a3150f', BEAM);
      if (!bed) for (const x of [.62, -.33, -1.08]) s.box([x, .56, side*(wide + .001)], [.012, .42, .006], DARK);
      s.box([sill[0] - .42, sill[2] + .1, side*(wide + .09)], [.1, .13, .2], COAT, PAINT);
    }
    s.box([rows[0][0] + .005, .47, 0], [.03, .15, .86], DARK);
    for (const [x, y] of [[rows[0][0] + .03, .4], [stern - (bed ? .04 : .2), .55]]) s.box([x, y, 0], [.02, .15, .33], '#f2f2ee');
    if (bed) {
      s.box([-.7, .5, 0], [2.7, .16, .8], DARK);
      s.box([-.75, .74, 0], [2.66, .08, 1.54], '#7f858a');
      for (const side of [-1, 1]) s.box([-.75, .95, side*.765], [2.66, .36, .035], COAT, PAINT);
      s.box([-2.07, .95, 0], [.035, .36, 1.54], COAT, PAINT);
      s.box([.56, 1.2, 0], [.05, .86, 1.5], COAT, PAINT);
      for (const [x, z, a, h, hex] of [[.05, -.35, .7, .5, '#a9835a'], [.1, .4, .6, .34, '#b8936a'], [-.75, .1, .8, .42, '#4c6f8a']]) s.box([x, .78 + h/2, z], [a, h, .6], hex);
    }
    return s;
  }
  // 站在路口往軌道看，機器在右手邊。這裡 +x 背向軌道，橫桿往 +z 伸
  const POST = [.9, -.15], FACE = .35, lens = {gate:[], signal:[]}, at = (u, v, d) => [POST[0] - Math.sin(FACE)*u + Math.cos(FACE)*d, v, POST[1] + Math.cos(FACE)*u + Math.sin(FACE)*d];
  function gate() {
    const s = new Shape();
    // 牌子鎖在柱子前面，背面是 back
    const plate = (v, a, b, tilt, off, hex, back, uv) => { for (const f of [1, -1]) s.face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = i*a/2, q = j*b/2; return at(-f*(p*Math.cos(tilt) - q*Math.sin(tilt)), v + p*Math.sin(tilt)*f + q*Math.cos(tilt), off + f*.006); }), f > 0 ? hex : back, MATTE, f > 0 ? uv : undefined); };
    s.box([0, .02, 0], [.62, .3, .62], STONE);
    s.box([0, .66, 0], [.4, 1, .46], '#d8d8d2', SATIN);
    s.box([0, 1.18, 0], [.44, .05, .5], STEEL);
    for (let i = 0, n = 16, r = k => mix(.05, .03, k/n), z = k => k/n*(WIDE + 1.1); i < n; i++) s.tube([-.26, 1, z(i)], [-.26, 1, z(i + 1)], r(i), r(i + 1), i%2 ? '#f1c21b' : DARK, SATIN, 8);
    s.tube([-.26, 1, 0], [-.26, 1, -.62], .045, .045, STEEL, MATTE, 8);
    s.box([-.26, .98, -.72], [.14, .34, .3], '#4c5052');
    s.tube([-.3, 1, 0], [0, 1, 0], .09, .09, '#6f7476');
    s.box([POST[0], .03, POST[1]], [.55, .3, .55], STONE);
    for (let i = 0; i < 9; i++) s.tube([POST[0], i*.4, POST[1]], [POST[0], (i + 1)*.4, POST[1]], .057, .057, i%2 ? DARK : '#ea7a1e', SATIN);
    s.box(at(0, 2.72, 0), [.09, .4, .98], '#141516', MATTE, -FACE);
    for (const [i, u] of [-.29, .29].entries()) for (const f of [1, -1]) {
      s.tube(at(u, 2.72, f*.04), at(u, 2.72, f*.21), .165, .165, '#17181a', MATTE, 14);
      s.tube(at(u, 2.72, f*.2), at(u, 2.72, f*.214), .135, .135, '#7c100b', SATIN, 14);
      lens.gate.push([...at(u, 2.72, f*.24), i]);
    }
    for (const [i, tilt] of [.66, -.66].entries()) for (const f of [1, -1]) { plate(3.4, 1.3, .2, tilt, f*(.066 + i*.016), '#c3191f', '#c3191f'); plate(3.4, 1.23, .13, tilt, f*(.068 + i*.016), '#f6f5f0', '#f6f5f0'); }
    plate(1.86, .46, .95, 0, .07, '#ffffff', GREY, [[.51, .01], [.745, .01], [.745, .49], [.51, .49]]);
    s.box(at(0, 1.05, 0), [.24, .3, .2], '#f1c21b', MATTE, -FACE);
    s.tube(at(0, 3.6, 0), at(0, 3.78, 0), .11, .06, STEEL);
    return s;
  }
  function signal() {
    const s = new Shape();
    s.box([POST[0], .03, POST[1]], [.5, .3, .5], STONE);
    for (let i = 0; i < 8; i++) s.tube([POST[0], i*.4, POST[1]], [POST[0], (i + 1)*.4, POST[1]], .057, .057, i%2 ? DARK : '#f0efea', SATIN);
    s.box(at(0, 2.75, 0), [.16, .72, .72], '#1d3b2c', MATTE, -FACE);
    for (const f of [1, -1]) {
      s.box(at(0, 2.75, f*.085), [.012, .6, .6], '#7c100b', SATIN, -FACE);
      for (const [u, v, a, b] of [[0, 3.12, .03, .78], [-.375, 2.8, .66, .03], [.375, 2.8, .66, .03]]) s.box(at(u, v, f*.17), [.2, a, b], '#1d3b2c', MATTE, -FACE);
      lens.signal.push([...at(0, 2.75, f*.12), 0]);
    }
    return s;
  }
  // 路燈，燈臂往 +z 伸
  const LAMP = [0, 5.7, 1.5];
  function lamppost() {
    const s = new Shape();
    s.box([0, .02, 0], [.4, .3, .4], STONE);
    s.tube([0, 0, 0], [0, 5.6, 0], .075, .05, GREY);
    s.tube([0, 5.55, 0], [0, 5.8, 1.5], .035, .03, GREY);
    s.box([0, 5.79, 1.5], [.24, .1, .62], '#c9cccd', BEAM);
    return s;
  }
  // 機車是現成的模型：x 往前、y 往左、z 往上，輪子只有一顆
  function bike() {
    const s = new Shape(), {parts, v, wheels:{rear, front, rearRadius:R, frontRadius:r}} = scooter;
    for (const {name, start, count, tint, color} of parts) {
      if (name === 'helmet') continue;
      const c = tint === 'fixed' ? color : ink(COAT), how = /lamp/.test(name) ? BEAM : /body|fender|mirror/.test(name) ? PAINT : MATTE;
      for (const [x, y, k] of name.startsWith('wheel') ? [[rear[0], R, 1], [front[0], r, r/R]] : [[0, 0, 1]])
        for (let i = start*6; i < (start + count)*6; i += 6) s.put([x + v[i]*k, y + v[i + 2]*k, -v[i + 1]*k], [v[i + 3], v[i + 5], -v[i + 4]], c, how);
    }
    return s;
  }
  function phone() {
    const s = new Shape();
    s.box([0, 0, 0], [.152, .074, .009], DARK, SATIN);
    s.box([.05, .012, .005], [.026, .036, .004], '#2b2f33', GLASS);
    s.face([[.07, -.032, -.005], [-.07, -.032, -.005], [-.07, .032, -.005], [.07, .032, -.005]], '#b9c9d3', BEAM);
    return s;
  }
  // 安全帽照這個人的頭圍（頭髮算在內），臉的地方開口
  function helmet({lod, eye:[, eye], tall}, hex) {
    const s = new Shape(), {position:p, skinIndex:bone, skinWeight:pull, kit} = lod[0].attributes, head = [], cols = 20, rows = 7;
    for (let i = 0; i < p.count; i++) if (bone.getX(i) === 6 && pull.getX(i) > .5 && !kit.getX(i) && p.getY(i) > eye) head.push([p.getX(i), p.getY(i), p.getZ(i)]);
    const span = k => { const l = head.map(v => v[k]); return [Math.min(...l), Math.max(...l)]; }, [x0, x1] = span(0), [z0, z1] = span(2), mid = [(x0 + x1)/2, eye + .01, (z0 + z1)/2 - .004], R = [(x1 - x0)/2 + .02, tall - eye + .008, (z1 - z0)/2 + .018];
    const out = Math.max(1, ...head.map(v => Math.hypot(...v.map((x, k) => (x - mid[k])/R[k])) + .03));   // 瀏海比橢圓突出就整頂放大
    R.forEach((r, k) => { R[k] = r*Math.min(out, 1.16); });
    const at = (i, j) => { const a = i/cols*TAU, b = j/rows*1.98; return [mid[0] + Math.sin(a)*Math.sin(b)*R[0], mid[1] + Math.cos(b)*R[1], mid[2] + Math.cos(a)*Math.sin(b)*R[2]]; };
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (j < 4 || Math.min(i, cols - 1 - i) > 3) s.face(j ? [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)] : [at(0, 0), at(i, 1), at(i + 1, 1)], hex, PAINT);
    s.round(.7);
    s.box([mid[0], mid[1] + R[1]*.4, mid[2] + R[2]*.86 + .025], [.16, .014, R[2]*.28 + .05], '#1d2023');
    return s.geometry();
  }
  const SHAPES = {sedan:() => car('sedan'), wagon:() => car('wagon'), truck:() => car('truck'), gate, signal, lamppost, bike, phone};

  // ── 材質 ────────────────────────────────────────────
  function materials() {
    const board = document.createElement('canvas'), g = board.getContext('2d'), rnd = dice(41);
    board.width = board.height = 256;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) { const v = 206 + rnd()*49; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd()*126, 128 + rnd()*126, 1 + rnd()*2, 1 + rnd()*2); } // 左下是路面的顆粒
    g.fillStyle = '#16181a';
    g.fillRect(130, 130, 60, 124);
    g.fillStyle = '#fbfaf6';
    g.fillRect(133, 133, 54, 118);
    g.fillStyle = '#c3191f';
    g.font = '900 36px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [...'停看聽'].forEach((x, i) => g.fillText(x, 160, 154 + i*38));
    const map = new T.CanvasTexture(board);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const all = {night9:{value:0}, sky9:{value:new T.Color()}, blink9:{value:new T.Vector4()}, mist9:{value:0}};
    // 一處一份，燈的位置不同。lamps9 前兩盞是路燈，後兩盞是警報燈
    const slots = Array.from({length:MOST}, () => {
      const lamps = Array.from({length:4}, () => new T.Vector4()), solid = new T.MeshLambertMaterial({map, vertexColors:true, side:T.DoubleSide});
      solid.onBeforeCompile = s => {
        Object.assign(s.uniforms, all, {lamps9:{value:lamps}});
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 how9; varying vec2 vHow9; varying vec3 vLamp9; uniform vec4 lamps9[4], blink9;').replace('#include <begin_vertex>', `#include <begin_vertex>
vHow9 = how9; vLamp9 = vec3(0.);
{ vec3 at9 = (modelMatrix * vec4(position, 1.)).xyz, up9 = normalize(mat3(modelMatrix) * normal);
  for (int i = 0; i < 4; i++) {
    vec3 to9 = lamps9[i].xyz - at9; float far9 = length(to9), k9 = lamps9[i].w * (.2 + .8 * max(0., dot(to9, up9) / far9));
    vLamp9 += i < 2 ? vec3(1.05, .74, .44) * k9 * 36. / (far9 * far9 + 10.) : vec3(1., .07, .03) * k9 * (i < 3 ? blink9.x + blink9.z : blink9.y + blink9.w) * 5. / (far9 * far9 + 3.);
  } }`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHow9; varying vec3 vLamp9; uniform float night9; uniform vec3 sky9;').replace('#include <opaque_fragment>', `{
  vec3 eye9 = normalize(vViewPosition), ray9 = reflect(-eye9, normal);
  float up9 = dot(ray9, (viewMatrix * vec4(0., 1., 0., 0.)).xyz), edge9 = pow(1. - clamp(dot(eye9, normal), 0., 1.), 4.);
  outgoingLight = mix(outgoingLight, sky9 * mix(.22, 1.05, smoothstep(-.12, .3, up9)), vHow9.x * mix(.09, .75, edge9));
  outgoingLight += diffuseColor.rgb * night9 * (vLamp9 + vHow9.y * 1.6);
}
#include <opaque_fragment>`);
      };
      solid.customProgramCacheKey = () => '平交道9';
      solid.userData.persist = true;   // 地景換段時不要連它一起收掉
      return {solid, lamps, busy:false};
    });
    // 燈的光暈和人車底下的影子畫在同一片：光用加的，影子用蓋的。form：[0 閃的光暈、1 夜裡的光暈、2 圓影、3 方影, 第幾盞]
    const glow = new T.ShaderMaterial({uniforms:all, transparent:true, depthWrite:false, blending:T.CustomBlending, blendSrc:T.OneFactor, blendDst:T.OneMinusSrcAlphaFactor, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4, fog:false, toneMapped:false,
      vertexShader:`attribute vec2 corner; attribute vec4 span, hue; attribute vec2 form; uniform float night9, mist9; uniform vec4 blink9; varying vec2 vQ; varying vec4 vC; varying float vF;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.); float far = -at.z, haze = exp(-far * far * mist9 * mist9);
  vQ = corner; vF = form.x;
  if (form.x < 1.5) {
    float on = form.x > .5 ? night9 : (form.y < .5 ? blink9.x : form.y < 1.5 ? blink9.y : form.y < 2.5 ? blink9.z : blink9.w) * mix(.6, 1., night9);
    at.xy += corner * max(span.x, far * span.y); at.xyz *= 1. - .15 / max(far, 1.); vC = vec4(hue.rgb * on * mix(.5, 1., haze), 0.);
  } else {
    vec2 g = corner * span.xy; at = modelViewMatrix * vec4(position + vec3(g.x * span.z + g.y * span.w, 0., g.y * span.z - g.x * span.w), 1.); vC = vec4(0., 0., 0., hue.a * haze * mix(1., .55, night9));
  }
  gl_Position = projectionMatrix * at;
}`,
      fragmentShader:`varying vec2 vQ; varying vec4 vC; varying float vF;
void main() {
  float r = length(vQ); vec2 e = smoothstep(vec2(1.), vec2(.62), abs(vQ));
  gl_FragColor = vF < 1.5 ? vec4(vC.rgb * pow(max(0., 1. - r), 2.6), 0.) : vec4(0., 0., 0., vC.a * (vF < 2.5 ? smoothstep(1., .15, r) : e.x * e.y));
}`});
    glow.userData.persist = true;
    // 走動的人腳下的影子，跟著人走
    const dark = new T.ShaderMaterial({transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4, vertexShader:'varying vec2 vQ; void main() { vQ = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader:'varying vec2 vQ; void main() { gl_FragColor = vec4(0., 0., 0., .5*smoothstep(1., .15, length(vQ))); }'});
    dark.userData.persist = true;
    const under = () => { const m = new T.Mesh(under.shape ??= new T.PlaneGeometry(.7, .7).rotateX(-Math.PI/2), dark); m.position.y = .02; return m; };
    return {all, slots, glow, under, small:new T.WebGLRenderTarget(1, 1)};
  }
  const RED = [1.7, .1, .05, 0], WARM = [1.2, .82, .46, 0], WHITE = [.9, .86, .74, 0];
  const halo = (at, size, least, hue, lamp) => ({at, span:[size, least, 0, 0], hue, form:lamp === undefined ? [1, 0] : [0, lamp]});
  const shade = (at, a, b, dark, turn = 0, square = false) => ({at, span:[a, b, Math.cos(turn), Math.sin(turn)], hue:[0, 0, 0, dark], form:[square ? 3 : 2, 0]});
  function glows(list) {
    const g = new T.BufferGeometry(), fill = (name, size, f) => g.setAttribute(name, new T.Float32BufferAttribute(list.flatMap(q => [0, 1, 2, 3].flatMap(i => f(q, i))), size));
    fill('position', 3, q => q.at);
    fill('corner', 2, (q, i) => [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]);
    fill('span', 4, q => q.span);
    fill('hue', 4, q => q.hue);
    fill('form', 2, q => q.form);
    g.setIndex(list.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map(k => i*4 + k)));
    return g;
  }

  async function load() {
    const at = new URL('../../../../rail-3d/assets/garage-scooter-v1/scooter.json', here);
    const [three, {gunzipSync}, {parts, mesh, rig:{wheels}}] = await Promise.all([import(new URL('three.js', document.baseURI).href), import(new URL('../../../../rail-3d/vendor/fflate-gunzip.js', here).href), fetch(at).then(r => r.json())]);
    const raw = new Uint8Array(await (await fetch(new URL(mesh.file, at))).arrayBuffer());
    scooter = {parts, wheels, v:new Float32Array((raw[0] === 31 ? gunzipSync(raw).slice() : raw).buffer)};
    T = three;
    kit = materials();
  }
  // 人物跟月台上的旅客共用一份
  async function invite(lite) {
    const {load, wearOf} = await import(new URL('../people/real/riders.mjs', here).href);
    crew = {...await load(T, lite), wearOf};
    for (const {map} of crew.looks) map.dispose = () => {};   // 人物貼圖全車共用一份，上傳後原圖就放掉了；換站間時舊場景會連它一起收，再用就整個人變黑，所以不給收
  }

  // ── 人 ──────────────────────────────────────────────
  // 抬手：手肘先往外帶起來，前臂再跟上。u 是抬了幾成，tall 是舉多高，sway 是左右擺，lag 是慢半拍的手掌，aim 是手朝哪邊揮
  function raise(side, S, long, u, tall, sway, lag, base, aim) {
    const x = side === 'l' ? 1 : -1, k = ease(u), A = (1 - k)*(1 - k), B = 2*k*(1 - k), C = k*k, cos = Math.cos(aim), sin = Math.sin(aim);
    const face = ([a, b, c]) => [a*cos + c*sin, b, c*cos - a*sin], on = v => face(v).map((d, i) => S[i] + d*long), path = (p, q, r) => p.map((v, i) => v*A + q[i]*B + r[i]*C);
    const out = [x, .35, .15], top = lerp([x*(.44 + .24*sway), .42, .25], [x*(.38 + .26*sway), .8, .1], tall), bow = lerp([x*.9, -1, -.1], [x, -.1, .12], tall), from = base?.elbow ?? [x*.3, -.3, -1];
    return {
      side, k:base ? 1 : smooth(0, .3, u), twist:.45,
      at:path(base?.at ?? [S[0] + x*long*.12, S[1] - long*.96, S[2] + long*.06], on([x*.6, -.2, .42]), on(top)),
      elbow:k < .45 ? lerp(from, face(out), k/.45) : lerp(face(out), face(bow), (k - .45)/.55),
      point:path(base?.point ?? [0, -1, .15], face([x*.25, -.3, .9]), face([x*(.1 + .5*lag), 1, .06])),
      palm:path(base?.palm ?? [-x, 0, .1], face([0, -.8, -.5]), face([0, 0, 1])),
    };
  }
  // 揮手時手掌攤開：右手十五節手指在骨架原本姿勢裡的角度
  const palms = new Map();
  function flat({bind}) {
    if (palms.has(bind)) return palms.get(bind);
    const out = new Float32Array(60), at = b => bind.subarray(b*7, b*7 + 4);
    for (let i = 0; i < 15; i++) {
      const [a, b, c, d] = at(i%3 ? 37 + i : 14), [x, y, z, u] = at(38 + i);
      out.set([d*x - a*u - b*z + c*y, d*y - b*u - c*x + a*z, d*z - c*u - a*y + b*x, d*u + a*x + b*y + c*z], i*4);
    }
    palms.set(bind, out);
    return out;
  }
  const IDLE = {f:['idle_neutral_01', 'idle_neutral_02', 'idle_look_around_01'], m:['idle_neutral_01', 'idle_neutral_02', 'idle_waiting_01', 'idle_neutral_04']};
  class Friend {
    // role：stand 站著、ride 騎車、film 拿手機拍、hand 大人小孩牽手。eager 是第一個揮手的
    constructor(site, {cast, at, yaw, role = 'stand', eager = false, arm, bag, from}, rnd) {
      const look = crew.looks[cast], wear = crew.wearOf(cast, Math.floor(rnd()*1e9)), P = this.P = crew.K.person(look, 1, role === 'ride' ? {...wear, bag:null} : wear), l = look.rest;
      Object.assign(this, {role, eager, yaw, at, look, rnd, back:site.trip.reverse23, kid:look.id[0] === 'k', arm:arm ?? (rnd() < .5 ? 'l' : 'r'), t:rnd()*40, up:[0, 0], tall:0, joy:0, hop:0, near:0, debt:0, lit:0, mood:'ahead', act:'ahead', wait:0, seed:rnd()*TAU, phase:rnd()*TAU});
      this.lag = eager ? .1 + rnd()*.2 : .25 + rnd()*.7;
      this.pace = (this.kid ? 2.2 : 1.5) + rnd()*.5;             // 一秒擺幾下
      this.reach = .8 + rnd()*.35;
      this.mirror = rnd() < .6 ? 0 : Math.PI;                    // 兩隻手一起往外，還是一起往同一邊
      this.long = Math.hypot(l[39], l[40], l[41]) + Math.hypot(l[42], l[43], l[44]);
      this.lamp = P.mesh.material.wear.lamp9 = {value:0};
      this.grip = [0, 0];
      P.fist = (side, k) => Object.getPrototypeOf(P).fist.call(P, side, Math.abs(k), k < 0 && flat(look)); // k 是負的就攤開
      P.mesh.material.userData.persist = true;
      P.mesh.position.fromArray(at);
      P.mesh.rotation.y = yaw;
      P.mesh.visible = false;
      this.gear = [];
      if (role === 'ride') this.saddle(site);
      if (role === 'film') this.film(site);
      this.rest();
      if (from) {
        const c = crew.K.clips.get(P.sex + '_walk_neutral_01'), [x, y, z] = [0, 1, 2].map(i => at[i] - from[i]), long = Math.hypot(x, z);
        this.way = {from, long, gone:0, speed:c.stride*(look.leg/c.leg)/c.dur, yaw:Math.atan2(x, z)};
        P.mesh.position.fromArray(from);
        P.mesh.rotation.y = this.way.yaw;
        const dark = kit.under();
        P.mesh.add(dark);
        this.gear.push(dark);
      }
      P.pose();
      site.root.add(P.mesh);
    }
    // 從遠一點的路邊走到站的地方，車快到了才出發，走到了轉身面向軌道
    stroll(dt, near) {
      const {P, way, at} = this;
      if (!near && !way.gone) return;
      const step = Math.min(way.long - way.gone, way.speed*dt), k = (way.gone += step)/way.long;
      if (k < 1) { if (P.name !== 'walk_neutral_01') P.play('walk_neutral_01', {fade:.3}); }
      else if (P.clip.stride) this.rest();
      P.step(P.clip.stride ? 0 : dt, step);
      if (P.clip.stride && P.fade < 1) P.fade = Math.min(1, P.fade + dt/P.span);
      P.mesh.position.set(mix(way.from[0], at[0], k), mix(way.from[1], at[1], k), mix(way.from[2], at[2], k));
      way.turn = k < 1 ? 0 : Math.min(1, (way.turn ?? 0) + dt/.9);
      P.mesh.rotation.y = way.yaw + wrap(this.yaw - way.yaw)*ease(way.turn);
      if (way.turn === 1) this.way = null;
    }
    rest() {
      const {P, role, rnd} = this, names = role === 'ride' ? ['sit_chair_idle_neutral_01'] : role === 'stand' ? IDLE[P.sex] : ['idle_neutral_01'];
      P.play(names[Math.floor(rnd()*names.length)], {at:rnd()*3, fade:.9});
      this.next = this.t + 9 + rnd()*12;
    }
    // 坐在機車上，一腳踩地，兩手握把
    saddle(site) {
      const {P, look, arm, rnd} = this, {K} = crew;
      P.drop = .88 - K.hip(look, K.clips.get(P.sex + '_sit_chair_idle_neutral_01'), 0);
      P.pin = [0, 0, 1];
      P.torso = [.1, 0];
      P.feet = arm === 'l' ? [[.36, .085, .14, 1], [-.11, .42, .36, 1]] : [[.11, .42, .36, 1], [-.36, .085, .14, 1]];
      this.grip = [1, 1];
      this.base = [1, -1].map(x => ({at:[x*.27, 1.07, .43], elbow:[x, -.7, -.5], point:[-x*.25, -.25, 1], palm:[0, -1, -.25]}));
      const hat = this.hat = new T.Mesh(site.keep(helmet(look, HATS[Math.floor(rnd()*HATS.length)])), site.slot.solid);
      hat.matrixAutoUpdate = false;
      this.gear.push(hat);
      P.mesh.add(hat);
    }
    // 兩手橫拿手機在臉前面拍
    film(site) {
      const {P, look:{eye:[, y, z]}} = this, phone = new T.Mesh(made.phone ??= SHAPES.phone().geometry(), site.slot.solid);
      phone.position.set(0, y - .015, z + .3);
      this.base = [1, -1].map(x => ({at:[x*.115, y - .13, z + .235], elbow:[x*.8, -1, -.1], point:[-x*.12, .85, .5], palm:[-x*.75, -.1, .65]}));
      this.grip = [.55, .55];
      this.gear.push(phone);
      P.mesh.add(phone);
    }
    // front：車頭在這一處座標的哪裡
    step(dt, mood, front, night) {
      const {P, look, up, role} = this, B = look.bind, soft = k => 1 - Math.exp(-dt*k);
      this.t += dt;
      if (mood !== this.mood) { this.mood = mood; this.wait = mood === 'ahead' ? .2 + this.lag : mood === 'done' ? this.lag*.5 : this.lag; }
      if ((this.wait -= dt) <= 0) this.act = mood;
      const cheer = this.act === 'done', hello = this.act === 'now' && this.eager;
      // 眼睛跟著車頭；車還遠就東看西看，過去以後再轉回來
      const dx = front[0] - this.at[0], dz = front[2] - this.at[2], far = Math.hypot(dx, dz), see = smooth(480, 330, far)*(this.back ? 1 : smooth(-46, -26, dz));
      const to = clamp(wrap(Math.atan2(dx, dz) - P.mesh.rotation.y), -1.25, 1.25), idle = .35*Math.sin(this.t*.31 + this.seed)*Math.sin(this.t*.13);
      P.gaze = this.near += (mix(idle, to, see) - this.near)*soft(6);
      P.nod = (role === 'film' ? .05 : 0) - Math.atan2(front[1] - look.eye[1], Math.max(6, far))*see*.8;
      // 每個人快慢不同，揮一陣子會自己慢下來再加快
      this.phase += dt*this.pace*(1 + .14*Math.sin(this.t*.9 + this.seed))*TAU;
      this.tall += ((cheer ? 1 : .55) - this.tall)*soft(cheer || hello ? 5 : 1);
      this.joy += (+cheer - this.joy)*soft(4);
      const arms = [], grab = [];
      for (const [i, side] of ['l', 'r'].entries()) {
        const want = !(role === 'film' && i) && (cheer || hello && side === this.arm), base = this.base?.[i];
        up[i] = clamp(up[i] + (want ? dt/(this.kid ? .45 : .6) : -dt/.75));
        if (!up[i] && !base) continue;
        if (this.grip[i]) grab.push({side, k:this.grip[i]*(1 - smooth(.1, .4, up[i]))});
        if (up[i]) grab.push({side, k:-smooth(.15, .6, up[i])});
        const b = i ? 12 : 8, S = P.on(b, [B[b*7 + 4], B[b*7 + 5], B[b*7 + 6]]), amp = smooth(.6, 1, up[i])*this.reach, a = this.phase + i*this.mirror;
        arms.push(raise(side, S, this.long, up[i], this.tall, amp*Math.sin(a), amp*Math.sin(a - .8), base, this.near*.75));
      }
      P.arms = arms.length ? arms : null;
      P.grab = grab.length ? grab : null;
      const joy = this.joy > .01 ? this.joy : 0, lean = .045*Math.sin(this.phase*.5)*joy;
      let lift = 0;
      if (role === 'ride') P.torso = [.1 - .06*joy, lean*.6];
      else {
        P.torso = joy ? [-.03*joy, lean] : null;
        P.drop = joy ? -.014*joy*(1 + Math.sin(this.phase)) : 0;
        // 小孩舉起手就一直跳：蹲一下、離地、落地再蹲
        const down = .24, air = .32, jump = this.kid && cheer && Math.min(...up) > .45;
        if (jump || this.hop) {
          this.hop += dt;
          if (this.hop > down + air) this.hop = jump ? this.hop - down - air : 0;
          if (this.hop > down) { const c = this.hop - down; P.drop = 0; lift = 4.9*c*(air - c); } else if (this.hop) P.drop = -.075*Math.sin(this.hop/down*Math.PI);
        }
      }
      if (this.way) this.stroll(dt, front[2] < 260);
      else {
        P.mesh.position.y = this.at[1] + lift;
        if (role === 'stand' && this.t > this.next && !up[0] && !up[1]) this.rest();
        P.step(dt);
      }
      P.pose();
      this.hat?.matrix.fromArray(P.rig.boneMatrices, 96);
      this.lamp.value = this.lit*night;
    }
  }

  // ── 擺在哪裡 ────────────────────────────────────────
  // 每一處自己的座標：x 往右、y 往上（軌面是 0）、z 朝來車
  // 路要從電桿與號誌機旁邊過，電桿每 50 公尺一根
  function settle(trip, s, tilt) {
    const phase = trip.phase23 || 0, busy = [Math.round((s + phase)/50)*50 - phase, ...(w.RideSignals?.state?.job?.plan.list ?? []).map(x => x.s)];
    const room = (WIDE/2 + 1.6 + 2.8*Math.abs(Math.sin(tilt)))/Math.cos(tilt);
    for (const x of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) if (busy.every(p => Math.abs(p - s - x) > room)) return s + x;
    return s;
  }
  // 這裡有哪些股道 [橫距, 半個軌距]，由左到右；stop 是路往兩邊最遠能到哪裡
  function tracks(trip, s) {
    const c = trip.style.crossSection(s), own = {forest:.762, tra:1.067}[trip.style.family] ?? 1.435, lines = [[0, own/2]], stop = {'-1':99, 1:99}, last = {'-1':0, 1:0};
    for (const n of [...trip.style.neighbors(s, c) ?? [], ...trip.yardRails1221?.(s, c) ?? []].sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))) {
      const side = Math.sign(n.delta) || 1, far = Math.abs(n.delta), high = Math.abs((n.y ?? c.y) - c.y);
      // 再過去那一股離前一股不夠遠，遮斷機跟等的人會落在它上面，一起算進平交道裡
      if (far < 16 && high < .4 || far - last[side] < NEXT && high < .5) { lines.push([n.delta, (n.type?.gauge ?? own*1000)/2000]); last[side] = far; } else stop[side] = Math.min(stop[side], far - 3);
    }
    return {lines:lines.sort((a, b) => a[0] - b[0]), stop};
  }
  // 最外側那一股到鋪面邊緣。站場岔開的股道在遮斷機前後會往外偏，遮斷機佔到的那一段每 2 公尺看一次
  function brink(trip, s, lines, tilt) {
    const c = trip.style.crossSection(s), edge = {'-1':-lines[0][0] + lines[0][1] + .5, 1:lines.at(-1)[0] + lines.at(-1)[1] + .5};
    for (const side of [-1, 1]) {
      const mid = s + Math.tan(tilt)*side*(edge[side] + BAR);
      for (let d = -8; d <= 8; d += 2) {
        const o = trip.style.crossSection(mid + d), [x, half] = tracks(trip, mid + d).lines.at(side > 0 ? -1 : 0), X = o.x + x*o.cs - c.x, Z = o.z - x*o.sn - c.z;
        edge[side] = Math.max(edge[side], side*(X*c.cs - Z*c.sn) + half + .5);
      }
    }
    return edge;
  }
  // 軌道上是齊軌面的鋪面，兩邊平一段，再順著坡接到地面，過了 short 公尺就接上原本的路。這裡先當成垂直過軌道，做完再整片斜過去
  const STEPS = [0, 1.6, 3.4, 5.4, 7.2, 9, 11.5, 14.5, 18, 22, 27];
  function* road(s, {lines, stop}, edge, ground, rnd, short) {
    const half = WIDE/2, grit = () => { const [a, b] = rnd() < .5 ? [.01, .48] : [.48, .01], [c, d] = rnd() < .5 ? [.01, .48] : [.48, .01]; return [[a, c], [b, c], [b, d], [a, d]]; }, one = l => l[Math.floor(rnd()*l.length)];
    const slab = (x0, x1, z0, z1, y0, y1, hex) => s.face([[x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0]], hex, MATTE, grit());
    let from = -edge[-1];
    for (const [x, g] of [...lines, [edge[1], 0]]) for (const [i, to] of (g ? [x - g, x - g + .07, x + g - .07, x + g] : [x]).entries()) {
      const groove = i%2 === 1, y = groove ? -.05 : -.012;
      if (to - from > .01) for (let k = 0; k < 4; k++) slab(from, to, mix(-half - .5, half + .5, k/4) + .008, mix(-half - .5, half + .5, (k + 1)/4) - .008, y, y, groove ? '#1b1c1d' : one(['#7c7c77', '#787873', '#80807b']));
      from = to;
    }
    slab(-edge[-1], edge[1], -half - .5, half + .5, -.055, -.055, '#2a2b2b');
    for (const f of [1, -1]) s.face([[-edge[-1]*f, -.4, f*(half + .5)], [edge[1]*f, -.4, f*(half + .5)], [edge[1]*f, -.012, f*(half + .5)], [-edge[-1]*f, -.012, f*(half + .5)]].map(([x, y, z]) => [f > 0 ? x : x > 0 ? edge[1]*(x/edge[-1]) : x, y, z]), '#77766f');
    const profile = {};
    for (const side of [-1, 1]) {
      yield;
      const steps = STEPS.filter(d => edge[side] + d < stop[side]), ys = [-.012], at = d => side*(edge[side] + d);
      for (let i = 1; i < steps.length; i++) {
        const d = steps[i], run = d - steps[i - 1], was = ys[i - 1], to = (ground(at(d), 0) ?? was - .3) + .05;
        ys.push(d < 5 ? -.02 : clamp(to, was - run*.1, was + run*.12));
        if (d > short && ys[i] === to) steps.length = i + 1;
      }
      const high = profile[side] = d => { const i = Math.max(1, steps.findIndex(v => v >= d)); return mix(ys[i - 1], ys[i], (Math.min(d, steps.at(-1)) - steps[i - 1])/(steps[i] - steps[i - 1])); };
      const strip = (z0, z1, d0, d1, hex, up = 0) => side > 0 ? slab(at(d0), at(d1), z0, z1, high(d0) + up, high(d1) + up, hex) : slab(at(d1), at(d0), z0, z1, high(d1) + up, high(d0) + up, hex);
      const zs = [-half - .5, -half, -half/3, half/3, half, half + .5];
      for (let i = 1; i < steps.length; i++) {
        const [a, b] = [steps[i - 1], steps[i]];
        if (i%4 === 0) yield;
        for (let k = 0; k < 5; k++) strip(zs[k], zs[k + 1], a, b, k%4 ? one(['#5f6161', '#5c5e5e', '#616363']) : '#77736a');
        for (const z of [-half - .5, half + .5]) { const low = Math.min(ground(at(a), z) ?? ys[i - 1] - 1, ground(at(b), z) ?? ys[i] - 1, ys[i - 1], ys[i]) - .4, q = [[at(a), low, z*1.12], [at(b), low, z*1.12], [at(b), ys[i], z], [at(a), ys[i - 1], z]]; s.face(z*side > 0 ? q : q.reverse(), '#64614f'); }
        if (a < 3) continue;
        for (const z of [-half + .16, half - .28]) strip(z, z + .12, a, b, '#cfcfc8', .006);
        strip(-.05, .05, a, a + (b - a)*.6, '#d9a92b', .006);
      }
      strip(...side > 0 ? [-half + .3, -.12] : [.12, half - .3], BAR + 1, BAR + 1.34, '#dedfda', .008); // 停止線
    }
    return profile;
  }

  // ── 沿線街景 ────────────────────────────────────────
  // 這一站間的街道（modules/street）：還沒好回 undefined，關掉或出錯回 null
  function town(trip) {
    const {state, now:L} = w.street90 ?? {}, [E, N] = trip.position(0);
    if (!state?.on || state.error || w.rideStreet?.on === false) return null;
    return L?.ready && Math.abs(L.E - E) + Math.abs(L.N - N) < 1 ? L : undefined;
  }
  // 三十公尺內的街景平交道，近的先；路分成兩條各走一邊的，兩條都要。drawn 是有畫鋪面的，一塊街道只畫前十六處，其餘的只有車流停等
  function gatesAt(L, {x, z}) {
    const all = [];
    for (const r of L?.roads ?? []) for (const g of r.gates ?? []) { const d = Math.hypot(g.x - x, g.z - z); if (d < 30) all.push({r, s0:g.s0, s1:g.s1, drawn:L.crossings?.includes(g), d}); }
    return all.sort((a, b) => a.d - b.d).filter(g => g.d < all[0].d + 8).slice(0, 2);
  }
  // 沿一條路量 s 公尺：位置與走向
  function along({x, y, z, arc, n}, s) {
    let i = 1;
    while (i < n - 1 && arc[i] < s) i++;
    const l = arc[i] - arc[i - 1] || 1, k = (s - arc[i - 1])/l;
    return {x:mix(x[i - 1], x[i], k), y:mix(y[i - 1], y[i], k), z:mix(z[i - 1], z[i], k), hx:(x[i] - x[i - 1])/l, hz:(z[i] - z[i - 1])/l};
  }

  // 站在 side 那一側的人朝哪邊：臉朝來車，往軌道側過去 turn。機車在後面推的路段，司機要等車過去才看得到人，改朝開過去的那一頭
  const face = (trip, side, turn) => trip.reverse23 ? Math.PI + side*turn : -side*turn;

  class Site {
    constructor(p) {
      Object.assign(this, {p, rnd:dice(p.seed), root:new T.Group(), slot:kit.slots.find(x => !x.busy), friends:[], made:[], own:[], lamps:[], trip:null, cheered:false, joined:false, tilt:0, slant:new T.Matrix4()});
      this.root.name = p.kind === 'view' ? '景點' : '平交道';
      this.slot.busy = true;
      this.job = this.build();
    }
    keep(geometry) { this.own.push(geometry); return geometry; }
    add(geometry, at = [0, 0, 0], turn = 0, pitch = 0) {
      const m = new T.Mesh(geometry, this.slot.solid);
      m.position.set(...at);
      m.rotation.set(0, turn, pitch, 'YXZ');
      m.castShadow = full;
      m.receiveShadow = true;
      m.visible = false;
      this.root.add(m);
      return m;
    }
    // 照地面貼圖上那條路擺：在哪裡過軌道、斜幾度
    aim(trip) {
      const way = ways.get(this.p.id);
      let s = this.p.m - trip.a.s;
      if (way) {
        const [E, N] = trip.position(0), c = trip.style.crossSection(s), dx = way.E - E - c.x, dz = N - way.N - c.z, k = Math.tan(way.tilt), off = dx*c.sn + dz*c.cs + k*(dx*c.cs - dz*c.sn);
        if (Math.abs(off) < 20) {
          s -= off;
          this.tilt = way.tilt;
          this.joined = true;
          this.slant.set(1, 0, 0, 0, 0, 1, 0, 0, -k, 0, 1/Math.cos(way.tilt), 0, 0, 0, 0, 1);
        }
      }
      return settle(trip, s, this.tilt) + trip.a.s;
    }
    // 表裡沒有的，照街景畫的路：找它在哪裡過軌道、斜幾度
    join(L) {
      const {root, trip} = this, v = new T.Vector3(), {x, z} = root.position, local = (r, i) => root.worldToLocal(v.set(r.x[i], root.position.y, r.z[i])).toArray();
      let best = null;
      for (const r of L.roads) if (!r.b) for (let i = 1; i < r.n; i++) {
        if (Math.hypot(r.x[i] - x, r.z[i] - z) > 30) continue;
        const [ax, , az] = local(r, i - 1), [bx, , bz] = local(r, i), k = (az - bz)/(bx - ax), at = az + k*ax;
        if (ax*bx <= 0 && Math.abs(k) < 1.5 && Math.abs(at) < Math.abs(best?.at ?? 18)) best = {k, at};
      }
      if (best) this.lean(Math.atan(best.k), settle(trip, this.s - best.at, Math.atan(best.k)));
    }
    lean(tilt, s) {
      this.tilt = tilt;
      this.joined = true;
      this.slant.set(1, 0, 0, 0, 0, 1, 0, 0, -Math.tan(tilt), 0, 1/Math.cos(tilt), 0, 0, 0, 0, 1);
      this.m = s + this.trip.a.s;
      this.place(this.root.parent, this.trip);
    }
    // 換到下一個站間時場景整個換掉，原點也不同，重擺一次就好
    place(scene, trip) {
      const {root, slot, lamps} = this;
      this.m ??= this.aim(trip);
      this.s = this.m - trip.a.s;
      this.trip = trip;
      const c = trip.style.crossSection(this.s), v = new T.Vector3();
      root.position.set(c.x, c.y, c.z);
      root.rotation.y = Math.atan2(c.sn, c.cs);
      scene.add(root);
      root.updateMatrixWorld(true);
      slot.lamps.forEach((to, i) => { const [x, y, z, k] = lamps[i] ?? [0, 0, 0, 0]; to.set(...root.localToWorld(v.set(x, y, z)).toArray(), k); });
    }
    // 抄一份附近的地面，之後量高度只看這幾片
    * survey() {
      const {root, slant} = this, mid = new T.Vector3(), to = new T.Matrix4(), v = new T.Vector3(), near = [];
      for (let tries = 0; !near.length && tries < 40; tries++) {
        for (let i = 0; i < 20; i++) yield 'wait';
        if (!root.parent) continue;
        const tiles = [];
        root.parent.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.name === 'ground' && o.visible) tiles.push(o); });
        for (const o of tiles) {
          const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix ?? p).count;
          o.worldToLocal(mid.setFromMatrixPosition(root.matrixWorld));
          to.multiplyMatrices(root.matrixWorld, slant).invert().multiply(o.matrixWorld);
          for (let i = 0; i < n; i += 3) {
            if (i%12000 === 0) yield;
            const a = ix ? ix.getX(i) : i, dx = p.getX(a) - mid.x, dz = p.getZ(a) - mid.z;
            if (dx*dx + dz*dz > 3600) continue;
            const three = [a, ix ? ix.getX(i + 1) : i + 1, ix ? ix.getX(i + 2) : i + 2].flatMap(j => v.fromBufferAttribute(p, j).applyMatrix4(to).toArray());
            if (Math.min(three[2], three[5], three[8]) < 8 && Math.max(three[2], three[5], three[8]) > -8) near.push(...three);
          }
        }
      }
      return (x, z) => {
        let top = null;
        for (let i = 0; i < near.length; i += 9) {
          const ax = near[i], az = near[i + 2], bx = near[i + 3], bz = near[i + 5], cx = near[i + 6], cz = near[i + 8], d = (bz - cz)*(ax - cx) + (cx - bx)*(az - cz);
          const a = ((bz - cz)*(x - cx) + (cx - bx)*(z - cz))/d, b = ((cz - az)*(x - cx) + (ax - cx)*(z - cz))/d, y = a*near[i + 1] + b*near[i + 4] + (1 - a - b)*near[i + 7];
          if (a > -1e-6 && b > -1e-6 && a + b < 1.000001 && y < 6 && (top === null || y > top)) top = y;
        }
        return top;
      };
    }
    // 抄一份附近畫出來的面，之後問它：free 這裡空不空，空的回腳底的高度；slope 腳邊高低差多少；seen 從駕駛室看不看得到；rail 軌道在這裡往左右彎了多少
    * scan(L) {
      const {root, trip} = this, cells = new Map(), key = (x, z) => Math.floor(x/2)*99 + Math.floor(z/2), v = new T.Vector3(), out = new T.Vector3(), ray = new T.Ray(), ball = new T.Sphere(), {x:X, z:Z} = root.position;
      let count = 0, back = null;
      const copy = function* ({attributes:{position:p}, index, drawRange}, world, land, all) { // all 是完整的索引
        const to = new T.Matrix4().multiplyMatrices(back, world), ix = all ?? index?.array, start = all ? 0 : drawRange.start, n = all ? all.length : Math.min((index ?? p).count, start + drawRange.count), raw = n > 9000 && !p.isInterleavedBufferAttribute && !p.normalized && p.array, reach = 150/to.getMaxScaleOnAxis(), {x:a, y:b, z:c} = v.set(0, 0, 0).applyMatrix4(new T.Matrix4().copy(to).invert()), at = (i, v) => v.fromBufferAttribute(p, ix ? ix[i] : i).applyMatrix4(to);
        for (let i = start; i + 2 < n; i += 3) {
          if (count++ > 6000) { count = 0; yield; }
          if (raw) { const j = (ix ? ix[i] : i)*3; if (Math.abs(raw[j] - a) + Math.abs(raw[j + 1] - b) + Math.abs(raw[j + 2] - c) > reach) continue; } // 面多的網格每一片都小，頭一個點遠就是遠
          count += 60;
          const t = [0, 1, 2].map(k => at(i + k, new T.Vector3()));
          t.push(new T.Box3().setFromPoints(t), land);
          const {min, max} = t[3];
          if (max.x < -24 || min.x > 24 || max.z < -24 || min.z > 38 || min.y > 5 || max.y < -9) continue;
          for (let x = Math.max(-26, Math.floor(min.x/2 - .2)*2); x <= Math.min(24, max.x + .4); x += 2) for (let z = Math.max(-26, Math.floor(min.z/2 - .2)*2); z <= Math.min(38, max.z + .4); z += 2) { const k = key(x, z); if (cells.has(k)) cells.get(k).push(t); else cells.set(k, [t]); }
        }
      };
      for (let tries = 0; !cells.size && tries < 40; tries++) {
        for (let i = 0; i < 20; i++) yield 'wait';                // 剛換場景，等它畫過、地面也進來
        if (!root.parent) continue;
        // 遠景整理（modules/motion/lean）把網格併起來、遠的只留看得到的面。原本那些只是關掉，資料還在：照原本的抄，才不會漏掉現在還沒畫出來的樹叢與細桿子
        const {strips, boxes, blocks, cuts} = root.parent.userData.lean90 ?? {}, sets = strips ? [strips, boxes, ...blocks.values()].flatMap(m => [...m.values()]) : [], joined = new Set(sets.map(r => r.mesh)), balls = new Map(sets.flatMap(r => r.parts).map(q => [q.o, q.ball])), full = new Map(cuts?.map(r => [r.o, r.src]));
        const list = [], close = o => { const b = o.geometry.boundingSphere, q = balls.get(o); return q ? Math.hypot(q[0] - X, q[2] - Z) < q[3] + 45 : !b || (ball.copy(b).applyMatrix4(o.matrixWorld), ball.center.distanceTo(root.position) < ball.radius + 45); };
        const walk = o => {
          if (joined.has(o) || !o.visible && !o.lean90 && !full.has(o) || o.name === 'farRidges') return; // 遠山只是背景，近處高過地面也看不到，人不能站上去
          if (o.isMesh && !o.isSkinnedMesh && !o.geometry.isInstancedBufferGeometry && o.geometry.attributes.position?.count && [o.material].flat()[0].depthWrite && (o.isInstancedMesh || close(o))) list.push(o); // 半透明的貼片不算
          o.children.forEach(walk);
        };
        back = new T.Matrix4().copy(root.matrixWorld).invert();
        walk(root.parent);
        yield;
        for (const o of list) {
          if (!o.isInstancedMesh) { yield* copy(o.geometry, o.matrixWorld, o.name === 'ground', full.get(o)); continue; }
          for (let i = 0; i < o.count; i++) {
            const m = new T.Matrix4();
            if ((count += 10) > 6000) { count = 0; yield; }
            o.getMatrixAt(i, m);
            v.setFromMatrixPosition(m.premultiply(o.matrixWorld)).applyMatrix4(back);
            if (Math.abs(v.x) < 40 && Math.abs(v.z) < 50) yield* copy(o.geometry, m);
          }
        }
      }
      yield;
      // 從 o 往 d 看，far 公尺內最近的東西有多遠
      const cut = (list, o, d, far) => {
        const [x, y, z] = ['x', 'y', 'z'].map(k => [Math.min(o[k], o[k] + d[k]*far), Math.max(o[k], o[k] + d[k]*far)]);
        ray.set(o, d);
        for (const [a, b, c, {min, max}] of list) if (min.x < x[1] && max.x > x[0] && min.z < z[1] && max.z > z[0] && min.y < y[1] && max.y > y[0] && ray.intersectTriangle(a, b, c, false, out)) far = Math.min(far, out.distanceTo(o));
        return far;
      };
      const from = new T.Vector3(), way = new T.Vector3(), face = new T.Triangle();
      const at = (x, z) => cells.get(key(x, z)) ?? [], drop = (list, x, z, top, far) => { const d = cut(list, from.set(x, top, z), way.set(1e-5, -1, 1e-5), far); return d < far ? top - d : null; };
      const floor = (x, z, top) => drop(at(x, z), x, z, top, 9) ?? drop(at(x, z).filter(t => t[4]), x, z, top + 2, 2); // 旁邊的地比路高的，往上再找兩公尺
      const near = (x, z, far) => Math.hypot(x - X, z - Z) < far, lanes = [];
      for (const r of L?.roads ?? []) if (!r.b) for (let i = 1; i < r.n; i++) if (near(r.x[i], r.z[i], 60)) lanes.push([r.x[i - 1], r.z[i - 1], r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1], r.w]);
      let parked = null;
      const track = (z, y = 0) => { const c = trip.style.crossSection(this.s - z); return new T.Vector3(c.x, c.y + y, c.z).applyMatrix4(back); }, bend = Array.from({length:14}, (_, i) => track(i*5 - 25).x);
      yield;
      return {
        free(x, z, top, pad = 0) {
          const y = floor(x, z, top), list = at(x, z);
          if (y === null) return null;
          v.set(x, y, z).applyMatrix4(root.matrixWorld);
          if (L?.built?.(v.x, v.z) || lanes.some(([a, b, dx, dz, w]) => { const k = clamp(((v.x - a)*dx + (v.z - b)*dz)/(dx*dx + dz*dz || 1)); return Math.hypot(v.x - a - dx*k, v.z - b - dz*k) < w + pad; })) return null;
          parked ??= [...L?.plots?.flatMap(g => g.items ?? []) ?? [], ...L?.pieces?.flatMap(p => p.rows ?? []) ?? []].filter(i => !i.hide && near(i.x, i.z, 50));
          if (parked.some(i => { const a = v.x - i.x, b = v.z - i.z; return Math.abs(a*i.cs + b*i.sn) < i.long/2 + .35 && Math.abs(b*i.cs - a*i.sn) < i.wide/2 + .35; })) return null;
          const hit = ([a, b, c, {min, max}]) => max.y > y + .3 && min.y < y + 1.75 && min.x < x + .38 && max.x > x - .38 && min.z < z + .38 && max.z > z - .38 && [.5, 1, 1.6].some(h => { face.set(a, b, c).closestPointToPoint(from.set(x, y + h, z), out); return out.y > y + .3 && Math.hypot(out.x - x, out.z - z) < .38; });
          return list.some(hit) ? null : y;                      // 膝蓋以上、三十八公分內有東西
        },
        slope: (x, z, y, top) => Math.max(...[[.16, 0], [-.16, 0], [0, .16], [0, -.16]].map(([a, b]) => Math.abs((floor(x + a, z + b, top) ?? 99) - y))),
        seen: (x, y, z) => [22, 50].every(d => {
          const eye = track(z + (trip.reverse23 ? -d : d), 2.5), far = way.set(x, y, z).sub(eye).length(), to = way.divideScalar(far).clone(), done = new Set();
          for (let a = 0; a < far; a++) { const k = key(eye.x + to.x*a, eye.z + to.z*a); if (!done.has(k) && done.add(k) && cut(cells.get(k) ?? [], eye, to, far) < far - .3) return false; }
          return true;
        }),
        rail: z => { const i = clamp((z + 25)/5, 0, 12.99), k = Math.floor(i); return mix(bend[k], bend[k + 1], i - k); },
      };
    }
    // 先編譯好、把貼圖送上顯示卡，再一件一件露面，列車才不會頓一下
    * show(list) {
      const seen = new Set();
      for (let i = 0; i < 50 && list.some(o => o.material.isMeshLambertMaterial && !o.material.customProgramCacheKey().includes('tw3')); i++) yield 'wait'; // 夜景每幾十格巡一次場景，等它補好再編譯
      for (const o of list) {
        const {renderer, camera, scene} = w.lean90, {material} = o;
        if (!seen.has(material)) {
          seen.add(material);
          const was = renderer.getRenderTarget();
          renderer.setRenderTarget(kit.small);
          renderer.compile(o, camera, scene);
          renderer.setRenderTarget(was);
          yield 'wait';
          const {currentProgram} = renderer.properties.get(material);
          while (!currentProgram.isReady()) yield 'wait';
          currentProgram.getUniforms();
          currentProgram.getAttributes();
          yield 'wait';
          if (material.map) renderer.initTexture(material.map);
        }
        o.visible = true;
        yield 'wait';
      }
    }
    * build() {
      const {p, root, lamps} = this, light = [], start = performance.now(), view = p.kind === 'view', none = p.state === 'none';
      while (!root.parent) yield 'wait';
      while ((this.town = town(this.trip)) === undefined && performance.now() - start < 12000) yield 'wait'; // 街道比場景晚好，慢的手機要好幾秒
      const roads = view ? [] : gatesAt(this.town, root.position);
      this.gates = roads.filter(g => g.drawn);
      this.flow = roads.length > 0;                             // 街景自己有車在走，不再擺等著的車
      if (!this.gates.length && this.trip.kind(this.s) !== 0 || none && this.gates.length) return; // 隧道與橋上不擺
      let ground = null;
      if (!view && !this.gates.length) {
        if (!this.joined && this.town) this.join(this.town);
        ground = yield* this.survey();
      }
      const own = ground?.(0, 0) > -2.6;                         // 軌道比路高很多的，不憑空墊一條路上來
      if (none && !own) return;
      const folk = yield* view ? this.view(light) : own ? this.crossing(ground, light) : this.crowd(light);
      this.sense = null;
      const fx = new T.Mesh(this.keep(glows(light)), kit.glow);
      fx.frustumCulled = false;
      fx.renderOrder = 6;
      fx.visible = false;
      root.add(fx);
      this.place(root.parent, this.trip);
      yield* this.show([...root.children]);
      if (!folk.length) return;
      while (Math.abs(this.gap) > NEAR || !crew) yield 'wait';
      const {rnd, made:all} = this;
      for (const who of folk) {
        const f = new Friend(this, who, rnd);
        for (const [x, y, z, k] of this.near ?? lamps.slice(0, 2).filter(Boolean)) f.lit += k*.85*36/((x - f.at[0])**2 + (y - 1.3)**2 + (z - f.at[2])**2 + 10);
        f.lit = clamp(f.lit, this.near ? .34 : .12, .8);
        if (who.hold !== undefined) this.clasp(all[who.hold], f);
        all.push(f);
        yield 'wait';
      }
      this.friends = all;
      yield* this.show(all.flatMap(f => [f.P.mesh, ...f.gear]));
    }
    // 牽著手：兩隻手碰在兩人中間
    clasp(big, kid) {
      const own = (f, p) => { const x = p[0] - f.at[0], z = p[2] - f.at[2], C = Math.cos(f.yaw), S = Math.sin(f.yaw); return [x*C - z*S, p[1] - f.at[1], x*S + z*C]; }, mid = [0, 1, 2].map(i => mix(big.at[i], kid.at[i], .56));
      for (const [f, high, point] of [[big, .85, [0, -1, .12]], [kid, .73, [0, .8, .3]]]) {
        const at = own(f, [mid[0], f.at[1] + high, mid[2]]), x = Math.sign(at[0]) || 1;
        at[2] += .07;
        f.arm = x > 0 ? 'r' : 'l';
        f.base = x > 0 ? [{at, elbow:[x*.5, -.4, -1], point:[x*point[0], point[1], point[2]], palm:[-x, 0, 0]}] : [undefined, {at, elbow:[x*.5, -.4, -1], point, palm:[-x, 0, 0]}];
        if (f === kid) f.base.find(Boolean).palm = [x, 0, 0];
      }
    }
    // 不重複的人選。騎車的要戴安全帽，不挑頭髮蓬或本來就戴帽子的
    cast(kind) {
      const pool = {kid:[6, 7], ride:[0, 1, 4, 10, 12, 13, 14, 18]}[kind] ?? [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19], free = pool.filter(i => !(this.used ??= new Set()).has(i)), one = free[Math.floor(this.rnd()*free.length)];
      this.used.add(one);
      return one;
    }
    * crossing(ground, light) {
      const {trip, rnd, lamps, tilt, slant} = this, {lines, stop} = tracks(trip, this.s), main = this.p.side || 1, warn = trip.style.family === 'tram' ? 'signal' : 'gate', s = new Shape(), folk = [], self = this, C = Math.cos(tilt), S = Math.sin(tilt), v = new T.Vector3();
      const edge = brink(trip, this.s, lines, tilt), one = l => l[Math.floor(rnd()*l.length)];
      if (this.town && !this.joined) for (const side of [-1, 1]) for (let d = 1.5; d < 27; d += 1.5) if ([-1, 0, 1].some(k => { this.root.localToWorld(v.set(side*(edge[side] + d), 0, k*WIDE/2)); return this.town.built(v.x, v.z); })) { stop[side] = Math.min(stop[side], edge[side] + Math.max(BAR + 2, d - 1.5)); break; }
      const room = {'-1':stop[-1] - edge[-1], 1:stop[1] - edge[1]}, posts = (this.town?.plan.plots ?? []).flatMap(q => (q.markers129 ?? []).filter(m => m[0] === 1).map(m => { this.root.worldToLocal(v.set(q.X - this.town.E + m[1], this.root.position.y, this.town.N - q.Y + m[2])); return [v.x, v.z]; })).filter(([x, z]) => Math.hypot(x, z) < 25);
      yield;
      const high = yield* road(s, {lines, stop}, edge, ground, rnd, this.joined ? BAR + 1 + 8.5*C : 99), at = (side, d, z, y = high[side](d)) => v.set(side*(edge[side] + d), y, z).applyMatrix4(slant).toArray();
      yield;
      this.add(this.keep(s.geometry().applyMatrix4(slant)));
      yield;
      for (const side of [-1, 1]) {
        let base;
        for (const out of [.75, 1.6, 2.4, 0]) if (base = at(side, BAR, -side*(WIDE/2 + out)), !posts.some(([x, z]) => Math.hypot(x - base[0], z - base[2]) < .8)) break; // 場景已經立了交叉板的，讓開它
        const pole = at(side, 7.4, WIDE/2 + 1.3, Math.min(high[side](7.4), ground(side*(edge[side] + 7.4), WIDE/2 + 1.3) ?? 9));
        this.add(yield* part(warn), base, side > 0 ? 0 : Math.PI);
        yield;
        for (const [x, y, z, i] of lens[warn]) light.push(halo([base[0] + side*x, base[1] + y, base[2] + side*z], .5, .0046, RED, (side > 0 ? 0 : 1) + i*2));
        if (room[side] > 8) {
          this.add(yield* part('lamppost'), pole, Math.PI);
          lamps[side > 0 ? 0 : 1] = [pole[0], pole[1] + LAMP[1], pole[2] - LAMP[2], 1];
          light.push(halo([pole[0], pole[1] + LAMP[1], pole[2] - LAMP[2]], .8, .006, WARM));
        }
        lamps[side > 0 ? 2 : 3] = [base[0] + side*POST[0], base[1] + 2.72, base[2] + side*POST[1], 1];
        yield;
      }
      // 靠右等：右側的車在離來車遠的那一線，左側的在近的那一線。from 是離車子中心多遠：往路外、高、橫
      const wait = function* (side, d, name, paint, off = 0) {
        if (self.flow || d + 2.4 > room[side]) return null;
        d = BAR + 1 + (d - BAR - 1)*C;
        const p = at(side, d, -side*(WIDE/4 + off)), long = name === 'bike' ? .9 : 2.2, wide = name === 'bike' ? .3 : .86, pitch = Math.atan((high[side](d - 1.3) - high[side](d + 1.3))/2.6*C);
        const from = (a, y, b = 0) => [p[0] + side*a*C + b*S, p[1] + y, p[2] - side*a*S + b*C];
        self.add(yield* part(name, paint), p, (side > 0 ? Math.PI : 0) + tilt, pitch);
        light.push(shade(from(0, .02), long + .18, wide + .22, .62, tilt, true));
        if (name === 'bike') light.push(halo(from(-.5, 1), .5, .004, WHITE));
        else for (const i of [-1, 1]) light.push(halo(from(-CARS[name].rows[0][0] - .05, CARS[name].rows[1][2] - .07, i*.62), .55, .004, WHITE), halo(from(CARS[name].wheel[1] < -1.25 ? 2.3 : 2.2, .75, i*.66), .3, .003, RED));
        return from;
      };
      const rider = function* (side, d, off) { const from = yield* wait(side, d, 'bike', one(BIKES), off); if (from) folk.push({cast:self.cast('ride'), at:from(.26, 0), yaw:-side*Math.PI/2 + tilt, role:'ride', arm:side > 0 ? 'l' : 'r'}); yield; };
      const stand = (p, yaw, who) => { light.push(shade([p[0], p[1] + .02, p[2]], .3, .3, .6)); folk.push({at:p, yaw, ...who}); };
      const post = side => at(side, ...side > 0 ? [BAR + 1.3, 2.3 + rnd()*.4] : [BAR + 1.7, WIDE/2 + .15]); // 左側的警報機在近的這邊，人站到它後面一點
      if (this.p.state === 'none') {
        for (const side of [main, -main]) if (rnd() < .7) yield* rnd() < .3 ? wait(side, BAR + 2.6, 'bike', one(BIKES)) : wait(side, BAR + 3.8, one(['sedan', 'wagon', 'truck']), one(COATS));
        return folk;
      }
      const big = post(main), yaw = -main*(.4 + rnd()*.2);
      stand(big, yaw, {cast:this.cast(), role:'hand'});
      stand([big[0] + main*.46*Math.cos(yaw), big[1], big[2] + .46*Math.sin(Math.abs(yaw))], yaw, {cast:this.cast('kid'), role:'hand', eager:true, hold:0});
      yield* rider(main, BAR + 2.4, full ? -.45 : 0);
      if (full) {
        yield* rider(main, BAR + 3, .55);
        yield* wait(main, BAR + 7.1, one(['sedan', 'wagon', 'truck']), one(COATS));
        const to = post(-main);
        folk.push({at:to, from:at(-main, BAR + 8, to[2] > 0 ? WIDE/2 + .15 : -WIDE/2 - .15), yaw:main*(.35 + rnd()*.35), cast:this.cast()});
      }
      yield* wait(-main, BAR + 3.8, one(['sedan', 'wagon']), one(COATS));
      return folk;
    }
    // 走近了才抄附近的面；街景要更近才擺停放的車（畫質越低越晚），等它擺好再找地方
    * look(L) {
      const {x, z} = this.root.position;
      while (Math.abs(this.gap) > NEAR) yield 'wait';
      const sense = yield* this.scan(L);
      while (Math.abs(this.gap) > 110 && L?.pieces.some(q => !q.lane && Math.hypot(q.mx - x, q.mz - z) < 60)) yield 'wait';
      return sense;
    }
    // 只放人：街景畫好的平交道，站在停止線到遮斷機之間的路邊或外側的路肩；附近根本沒有路的，站在軌道旁
    * crowd(light) {
      const {p, trip, root, rnd, town:L, gates} = this, main = p.side || 1, {lines, stop} = tracks(trip, this.s), folk = [], spots = [], v = new T.Vector3(), local = (x, y, z) => root.worldToLocal(v.set(x, y, z)).toArray();
      const {free, slope, seen, rail} = this.sense ??= yield* this.look(L), spot = (x, z, top, cost, pad = 0, way) => { const off = x - rail(z); if (lines.every(([d, g]) => Math.abs(off - d) > g + CLEAR)) spots.push({x, z, top, pad, way, side:Math.sign(off), cost:cost + rnd()*.4}); };
      for (const {r, s0, s1} of gates) for (const [s, to] of [[s0 + .4, 1], [s1 - .4, -1]]) for (let b = .6; b < 14; b += b < 6 ? .4 : .8) {
        const o = along(r, s - to*b), [, y, mid] = local(o.x, o.y, o.z);
        for (const edge of [-1, 1]) for (const out of [.05, .4, .8, 1.25, 1.7, 2.2]) {
          const q = edge*(r.w + out), [x, , z] = local(o.x - o.hz*q, o.y, o.z + o.hx*q);
          const back = d => { const e = s - to*(b + d); if (e < 1 || e > r.len - 1) return null; const u = along(r, e), g = edge*(r.w + out); return local(u.x - u.hz*g, u.y, u.z + u.hx*g); };
          spot(x, z, y + .5, (z < mid ? 2.5 : 0) + Math.abs(b - 1.2)*.5 + out*.3, 0, back); // 來車那一側的路邊看得最清楚
        }
        yield;
      }
      for (const side of [-1, 1]) { const [x, g] = side > 0 ? lines.at(-1) : lines[0]; for (let d = side*x + g + CLEAR + .1; d < Math.min(15, stop[side]); d += .6) { for (let z = -14; z < 20; z += 1.1) spot(side*d + rail(z), z, 1.3, (gates.length && 12) + (d - side*x)*.3 + Math.abs(z)*.12, gates.length ? 3 : .4); yield; } }
      spots.sort((a, b) => a.cost - b.cost);
      yield;
      const look = q => { if (q.y === undefined) { q.y = free(q.x, q.z, q.top, q.pad); q.tilt = q.y === null ? 9 : slope(q.x, q.z, q.y, q.top); } return q; }, clear = ({x, z}) => folk.every(f => Math.hypot(f.at[0] - x, f.at[2] - z) > .8);
      const find = function* (duo, loose, ...sides) {             // 挑平的、從駕駛室看得清楚的，沒有才放寬
        for (const [flat, plain, low] of loose ? [[.1, true, -6], [.05, false, -2.4], [.1, false, -6]] : [[.05, true, -2.4], [.1, true, -2.4]]) for (const side of sides) for (const q of spots) {
          if (q.side !== side || !clear(q)) continue;
          if (q.y === undefined) { look(q); yield; }
          if (q.tilt > flat || q.y < low || q.way && Math.abs(q.y - q.top + .5) > STEP) continue; // 路邊的人要跟路面一樣高
          if (plain && q.seen === undefined) { q.seen = seen(q.x, q.y + 1.3, q.z); yield; }
          if (plain && !q.seen) continue;
          if (!duo) return [[q.x, q.y, q.z], q.way];
          for (const turn of [.6, .8, 1, .45, 1.2, .3, .15]) for (const hand of [side, -side]) {
            const yaw = face(trip, side, turn), kid = look({...q, y:undefined, x:q.x + hand*.46*Math.cos(yaw), z:q.z - hand*.46*Math.sin(yaw)});
            yield;
            if (clear(kid) && kid.tilt <= flat && !(q.way && Math.abs(kid.y - kid.top + .5) > STEP) && Math.abs(kid.y - q.y) < flat*1.6 && (!plain || seen(kid.x, kid.y + .9, kid.z))) return [[q.x, q.y, q.z], [kid.x, kid.y, kid.z], yaw];
          }
        }
        return [];
      };
      const put = (at, yaw, who) => { light.push(shade([at[0], at[1] + .02, at[2]], .3, .3, .6)); folk.push({at, yaw, ...who}); };
      let big, kid, yaw;
      for (const loose of [false, true]) if (!big) [big, kid, yaw] = yield* find(true, loose, main, -main);
      if (big) {
        put(big, yaw, {cast:this.cast(), role:'hand'});
        put(kid, yaw, {cast:this.cast('kid'), role:'hand', eager:true, hold:0});
      }
      for (const side of full ? [main, -main, main] : [main]) { const [at, way] = yield* find(false, !folk.length, side); if (!at) continue;
        const who = {cast:this.cast(), eager:!folk.length}, yaw = face(trip, side, .45 + rnd()*.6), path = way && [1.5, 3, 4.5, 6, 7.5].map(d => { const q = way(d), y = q && free(q[0], q[2], q[1] + .5); return y == null || Math.abs(y - q[1]) > STEP ? null : [q[0], y, q[2]]; });
        yield;
        if (path?.every(Boolean)) folk.push({at, yaw, from:path.at(-1), ...who}); else put(at, yaw, who);
      }
      this.near = (L?.lights ?? []).filter(([x, , z]) => Math.hypot(x - root.position.x, z - root.position.z) < 45).map(([x, y, z, h]) => [...local(x, y + h, z), 1]);
      return folk;
    }
    // 軌道旁一塊平的地方，前面有欄杆
    * view(light) {
      const {trip, rnd, lamps} = this, {lines} = tracks(trip, this.s), side = this.p.side || 1, s = new Shape(), folk = [], last = side > 0 ? lines.at(-1) : lines[0], edge = side*last[0] + last[1] + CLEAR - 1.2, {free, rail} = this.sense = yield* this.look(this.town);
      let best = null;
      for (const mid of [0, 5, -5, 10, -10, 15]) for (let d = .6; d < 8; d += .6) { // 往外找地勢平、不佔到路也沒有東西擋著的；沒有就沿軌道挪
        const ys = [], x = a => rail(mid) + side*(edge + d + a);
        for (let z = -3; z < 3.1 && !ys.includes(null); z += .75) { for (const a of [0, .75, 1.5, 2.2]) ys.push(free(x(a), mid + z, 2, .3)); yield; }
        const top = Math.max(...ys), low = Math.min(...ys), rough = top - low + d*.06 + Math.abs(mid)*.04;
        if (!ys.includes(null) && top > -2.4 && rough < (best?.rough ?? 1.8)) best = {rough, x, mid, y:top + .06, deep:Math.max(.78, top - low + .2)}; // 太低的會被路基擋住，看不到人
      }
      if (!best) return yield* this.crowd(light);
      const {x, mid, y, deep} = best, half = 3.2;
      const deck = (a, b, z0, z1, hex) => { const [l, r] = side > 0 ? [x(a), x(b)] : [x(b), x(a)]; s.face([[l, y, z1], [r, y, z1], [r, y, z0], [l, y, z0]], hex, MATTE, [[.01, .01], [.3, .01], [.3, .48], [.01, .48]]); };
      for (let i = 0; i < 8; i++) for (const a of [0, 1.1]) deck(a + .01, a + 1.09, -half + i*.8 + .01, -half + i*.8 + .79, ['#8d8b83', '#87857d', '#929087'][Math.floor(rnd()*3)]);
      s.box([x(1.1), y - .01 - deep/2, 0], [2.24, deep, half*2 + .04], '#7b7970');
      for (let i = 0; i < 5; i++) s.tube([x(.08), y, -half + .08 + i*(half*2 - .16)/4], [x(.08), y + 1.05, -half + .08 + i*(half*2 - .16)/4], .035, .035, '#6d5a44', MATTE, 8);
      for (const h of [.55, 1.02]) s.box([x(.08), y + h, 0], [.05, .09, half*2 - .06], '#7c6850');
      this.add(this.keep(s.geometry()), [0, 0, mid]);
      yield;
      const end = [half, -half].find(z => free(x(2.5), mid + z, 2, .3) !== null);
      if (end) {
        const pole = [x(2.5), Math.min(y, free(x(2.5), mid + end, 2)), mid + end], to = Math.sign(end);
        this.add(yield* part('lamppost'), pole, to > 0 ? Math.PI : 0);
        lamps[0] = [pole[0], pole[1] + LAMP[1], pole[2] - to*LAMP[2], 1];
        light.push(halo(lamps[0].slice(0, 3), .8, .006, WARM));
      }
      const n = full ? 3 + Math.floor(rnd()*2) : 2, spots = [-1.9, -.5, .75, 2.1].slice(0, n), filmer = Math.floor(rnd()*n);
      spots.forEach((z, i) => {
        const at = [x(.62 + rnd()*.35), y, mid + (n < 3 ? z + 1 : z) + rnd()*.25], film = i === filmer;
        light.push(shade([at[0], y + .02, at[2]], .3, .3, .6));
        folk.push({cast:this.cast(!film && i === (filmer + 1)%n && rnd() < .7 && 'kid'), at, yaw:face(trip, side, .35 + rnd()*.3), role:film ? 'film' : 'stand', eager:i === (filmer + 1)%n});
      });
      yield;
      return folk;
    }
    drop() {
      this.slot.busy = false;
      for (const f of this.made) f.P.dispose();
      for (const g of this.own) g.dispose();
      this.root.removeFromParent();
    }
  }

  // 平交道真正的路，由車窗頁的道路圖磚算出來：編號 東 北 斜角。東、北是離編號那個百公尺格點幾個半公尺，斜角是離軌道的垂線幾度。沒列到的當成垂直
  const ways = new Map('1937-25980 -66 84 -3,1945-25985 90 17 -3,1952-25986 -57 45 15,1959-25989 -4 -41 4,1969-25995 -2 -75 18,1973-25993 -75 31 -45,1983-25990 69 -96 -21,1989-25991 -34 -90 24,1993-25988 20 -35 11,1999-25986 -92 2 44,2005-25987 -45 66 -3,2009-25988 -24 18 -33,2013-25993 55 26 17,2018-25999 1 39 -6,2023-26003 49 91 -31,2039-26019 -34 -60 -40,2041-26023 -8 92 2,2045-26028 81 -4 -17,2046-26033 -14 14 28,2051-26038 36 65 -22,2058-26040 -42 -22 26,2076-26036 -51 0 41,2080-26034 96 -61 45,2083-26036 38 -54 5,2094-26032 -18 -92 -45,2101-26048 95 53 45,2121-26037 -42 -66 -5,2136-26034 -22 -81 45,2160-26000 -59 32 45,2187-26001 -57 -6 40,2030-26009 41 44 44,2011-25989 -57 -8 -8,1984-25990 41 9 -27,1961-25990 7 49 -33,1955-25987 -69 -99 -7,1948-25986 83 49 -3,1939-25982 59 19 -8,1936-25980 -40 9 -6,2306-26011 92 64 -33,2311-26014 -74 3 -45,2315-26014 28 -77 -2,1788-24994 69 -90 5,1780-25010 80 26 0,1772-25017 -30 -19 24,1763-25038 -69 -67 3,1770-25062 72 70 -5,1778-25062 -89 34 -14,1782-25063 -61 44 5,1786-25064 -13 59 -13,1792-25064 -59 -30 1,1802-25059 -19 62 -4,1807-25053 -63 50 -45,1808-25047 92 84 -29,1808-25042 61 34 9,1806-25036 -55 87 23,1804-25033 -78 -96 -1,1805-25036 55 -36 12,1808-25040 -68 38 1,1809-25045 58 -51 1,1804-25058 -90 21 1,1794-25064 -53 -89 -22,1787-25065 81 -74 -4,1781-25063 -82 0 -8,1774-25062 -96 31 2,1780-25012 -57 -21 -34,1786-24994 43 4 45,3001-27606 -47 -14 4,2944-27868 13 46 0,2938-27869 -4 15 1,2935-27873 54 43 0,2937-27878 -38 28 3,2925-27871 99 -7 33,2921-27864 -1 26 26,2923-27862 -83 -11 -4,2926-27871 -89 -16 45,2306-27275 75 -28 -33,2296-27256 -12 96 -2,2259-27228 -12 -72 23,2212-27201 -27 -101 -16,2208-27186 -21 11 0,2207-27182 68 -92 -21,2199-27167 -27 4 0,2194-27159 45 -11 9,2191-27145 -84 12 -6,2185-27115 90 -11 4,2183-27109 48 -72 -2,2172-27093 44 21 12,2157-27062 -101 -81 -16,2148-27045 -76 -51 11,2145-27038 -85 -36 31,2149-27014 65 1 16,2152-26973 31 -49 6,2130-26944 -8 -40 16,2109-26918 -99 -22 -7,2066-26851 -82 5 -5,2057-26829 -49 27 -13,2048-26808 19 -92 45,2046-26801 -78 67 5,2041-26788 -26 -31 1,2037-26775 65 -36 2,2031-26747 -87 -44 -17,2036-26718 -88 -82 0,2037-26711 -46 36 -6,2049-26692 -50 -4 1,2052-26688 63 -18 -6,2056-26655 -96 105 2,2042-26650 -62 12 -19,2037-26648 -17 30 2,2036-26716 -25 -64 -6,2065-26849 -13 110 23,2300-27263 -81 16 0,2116-26340 77 35 -26,2132-26329 73 -94 -37,2142-26328 99 30 -5,2149-26329 -79 69 -21,2172-26348 54 -35 5,2179-26354 15 28 1,2197-26367 8 -39 13,2214-26368 43 -55 -45,2218-26369 95 45 17,2226-26370 -91 78 29,2235-26368 59 7 -5,2239-26369 72 -73 29,2250-26366 99 -12 -1,2256-26362 -67 87 -17,2264-26357 -99 -62 25,2268-26360 72 -69 15,2289-26358 -74 63 -8,2295-26359 -65 -83 17,2345-26349 32 -45 22,2352-26351 45 -52 -36,2272-26359 25 -88 -29,2229-26370 -5 -94 35,2363-27258 98 34 -23,2319-27203 -39 73 -45,2283-27082 -90 -90 5,2101-26673 -41 37 5,2094-26674 -18 5 -1,2087-26676 -13 38 -1,2597-27367 75 -99 -14,2601-27361 68 -81 -1,2624-27347 -39 60 -39,2646-27344 -42 -30 0,3116-26554 33 66 -9,3111-26593 64 101 15,3113-26604 -94 62 26,3113-26610 71 -78 -20,3115-26623 76 -86 -13,3118-26637 -69 89 -14,3118-26643 99 -49 -9,3127-26668 -104 -65 45,3131-26674 -19 -29 -1,3139-26680 -9 72 21,3308-27066 84 15 -45,1888-25047 73 22 6,1998-24900 102 97 0,1998-24888 13 50 34,1998-24884 2 10 1,1997-24864 91 87 2,2029-24797 74 56 -30,2036-24793 -34 97 -17,2041-24790 62 60 -5,2053-24783 -9 82 25,2062-24774 44 41 -6,2070-24763 46 -72 -25,2075-24756 -21 -13 -32,2081-24747 -60 90 32,3288-27711 -38 -12 -45,3310-27782 7 -27 -3,3305-27791 -28 -93 27,3305-27793 -21 -33 -32,2088-24740 -22 19 -26,2098-24733 -46 -21 -35,2120-24693 49 -15 -10,2507-25024 -18 -68 -6,2547-25092 -73 38 2,2551-25098 -61 0 -45,2560-25115 -87 95 18,2565-25126 -11 17 -43,2567-25130 19 57 -38,2575-25148 36 69 -28,2582-25166 54 -16 23,2585-25171 -58 100 8,2644-25326 -21 32 0,2663-25391 -20 -11 8,2664-25400 -24 12 6,2664-25404 -34 99 -9,2661-25416 83 65 10,2658-25424 76 96 0,2657-25428 -52 46 -41,2656-25442 -94 -64 -7,2670-25497 -42 82 1,2673-25507 -53 70 4,2677-25520 -52 30 -1,2679-25526 -52 -39 8,2681-25534 -22 62 33,2718-25578 -50 46 11,2722-25581 18 -20 3,2758-25648 41 -100 -45,2771-25658 -70 88 -31,2782-25682 5 -71 -15,2818-25807 32 55 -9,2820-25818 -34 14 -5,2822-25823 7 93 3,2831-25845 -67 86 -19,2834-25862 -91 58 -8,2849-25903 -63 -67 -1,2885-25991 -22 -56 -9,2889-26091 7 -86 32,2894-26101 99 -50 19,2897-26112 54 -99 -16,2926-26168 19 70 -8,2950-26259 69 -33 7,2952-26263 15 -59 24,2969-26323 -37 -98 -45,2993-26365 70 41 -12,3042-26460 -37 -49 -4,3070-26498 -68 60 19,3074-26501 -85 45 33,3080-26506 -11 -3 -45,3086-26511 42 -54 45,3107-26535 79 -82 12,2953-26266 94 -59 28,2925-26164 17 100 -2,2890-26094 101 -13 -42,2820-25819 25 -36 -25,3246-27800 -39 6 6,2934-27659 -79 74 -36,2906-27632 -94 -91 10,2862-27610 52 42 -33,2845-27601 -6 -21 -1,2834-27634 26 -44 -4,2827-27644 -6 -63 -16,2803-27643 84 -6 -31,2793-27640 -102 34 -5,2784-27639 -69 -29 -13,2778-27637 89 -45 17,2773-27632 -58 70 -25,2765-27629 9 0 -9,2757-27626 -16 -47 17,2753-27623 59 -5 -2,2748-27618 -9 44 -31,2742-27614 29 -91 -21,2722-27602 -74 -74 -45,2706-27584 78 7 -2,2672-27562 82 -31 43,2629-27570 55 8 -5,2605-27578 92 -54 -21,2546-27554 29 -65 -12,2536-27541 -94 -31 5,2494-27511 -40 -97 7,2466-27434 49 65 -4,2455-27432 -83 49 -34,2448-27431 26 -90 -12,2438-27426 80 64 -22,2418-27412 7 37 0,2415-27400 36 24 -6,2407-27381 3 97 -4,2404-27375 -30 87 -7,2398-27371 47 -68 5,2023-26618 68 -84 39,2028-26581 35 85 -23,2031-26573 79 -10 5,2035-26567 41 -52 26,2048-26549 77 39 -15,2055-26535 -42 -81 -13,2062-26482 -18 -19 -12,2065-26469 -59 24 -41,2069-26453 -1 54 -18,2075-26425 69 -78 23,2076-26420 92 -81 4,2080-26405 -25 -25 45,2083-26398 -77 -56 0,2092-26372 56 -20 -45,2095-26364 54 -11 -1,2105-26349 -89 93 45,2109-26346 -73 -22 -14,2128-26328 35 59 -13,2131-26325 -9 -3 -25,2114-26290 -18 29 -9,2056-26238 53 -84 -11,2051-26235 -45 23 16,2042-26235 78 -73 -2,2034-26233 43 46 -26,2023-26225 -39 -59 12,2016-26218 47 81 24,2010-26215 -28 72 0,1999-26210 -73 8 -7,1993-26208 67 -93 -12,1985-26203 -81 82 -1,1967-26183 -72 86 34,1964-26175 -22 53 -36,1962-26161 -58 86 -1,1961-26156 -32 -18 14,1959-26146 63 41 22,1956-26131 39 18 13,1952-26122 -31 -51 8,1949-26115 -74 -42 3,1935-26099 26 -82 6,1931-26094 -75 -78 20,1924-26074 -71 -46 -4,1920-26061 94 80 -13,1925-26023 87 -43 7,1934-26008 -72 54 17,1935-26004 43 31 -13,1935-25982 51 -10 -34,1912-25954 -48 38 -2,1907-25949 49 9 25,1901-25941 -70 40 16,1891-25930 59 19 4,1883-25920 40 91 5,1874-25904 64 104 26,1864-25877 -36 29 7,1859-25869 -98 75 12,1848-25853 -24 -39 -14,1844-25847 62 -66 1,1839-25838 63 18 3,1832-25825 -44 16 17,1823-25811 80 -77 15,1818-25802 81 0 22,1810-25787 -87 -47 17,1806-25779 -86 37 9,1807-25767 62 -5 -5,1807-25746 9 -88 -3,1804-25703 105 -14 -8,1803-25690 99 -46 -26,1802-25672 51 49 3,1804-25650 9 -20 -2,1792-25604 103 -99 3,1789-25584 -78 1 -6,1788-25579 -59 -37 -20,1783-25554 75 -11 6,1780-25533 -45 37 35,1779-25528 -19 36 -45,1775-25522 -18 82 -27,1744-25495 -74 32 -16,1732-25485 96 94 -22,1709-25377 -43 86 -16,1732-25343 31 -16 -6,1736-25305 76 -9 -18,1742-25292 -53 -35 21,1745-25287 -45 15 -23,1751-25275 66 19 -36,1760-25259 -42 63 38,1771-25240 7 31 42,1783-25202 96 98 -21,1788-25188 41 -7 -21,1794-25176 -92 41 14,1797-25168 83 76 0,1799-25165 66 -96 -32,1801-25161 18 -6 -36,1805-25128 -41 -27 -1,1795-25173 9 17 -3,1862-25874 -6 85 16,1955-26128 -96 -85 -3,2065-26467 47 47 -45,3291-27277 57 -75 -2,3284-27300 -44 14 14,3284-27320 72 -43 3,3265-27383 82 34 1,3322-27491 -25 -12 7,3328-27497 51 98 9,3330-27501 -30 53 -16,3402-27595 -20 56 5,3326-27780 52 -91 0,3317-27780 67 26 5,3284-27332 -25 76 -43'.split(',').map(x => { const [id, e, n, deg] = x.split(' '), [E, N] = id.split('-'); return ['x' + id, {E:E*100 + e/2, N:N*100 + n/2, tilt:deg*Math.PI/180}]; }));

  // ── 每一格 ──────────────────────────────────────────
  const eye = {}, blink = (p, k) => { const x = ((p - k/4)%1 + 1)%1; return smooth(0, .07, x)*smooth(.46, .38, x); };
  function run(scene, camera, head, dt) {
    const {trip} = w.core90, {all} = kit, night = clamp(w.RideEnv2?.look?.F?.N ?? 0), rank = p => p.dist < -30 ? FAR - p.dist : Math.abs(p.dist), want = list.filter(p => p.dist < FAR).sort((a, b) => rank(a) - rank(b)).slice(0, MOST);
    for (const [id, site] of sites) if (!want.some(p => p.id === id)) { site.drop(); sites.delete(id); }
    for (const p of want) if (sites.has(p.id)) sites.get(p.id).p = p; else if (kit.slots.some(x => !x.busy)) sites.set(p.id, new Site(p));
    if (!sites.size) return;
    clock += dt/FLASH;
    turn++;
    all.night9.value = night;
    all.mist9.value = scene.fog?.density ?? 0;
    if (scene.fog) all.sky9.value.copy(scene.fog.color);
    all.blink9.value.set(...[0, 1, 2, 3].map(k => blink(clock, k)));
    camera.getWorldPosition(eye.at ??= new T.Vector3());
    camera.getWorldDirection(eye.to ??= new T.Vector3());
    const start = performance.now(), last = trip.style.trackEnd ?? trip.length + 230, L = town(trip);
    for (const [id, site] of sites) {                            // 搭到一半就換站間，或是街道晚到、換了一塊以後這裡變成有（沒有）平交道：重搭
      const {p, root, job, gates} = site, here = site.trip === trip, fresh = here && !job && L && L !== site.town;
      if (job && site.trip && !here || fresh && (site.town === undefined || p.kind !== 'view' && !gates?.length !== !gatesAt(L, root.position).some(g => g.drawn))) { site.drop(); sites.set(id, new Site(p)); } else if (fresh) site.town = L;
    }
    for (const site of sites.values()) {
      const {p, root} = site, s = (site.m ?? p.m) - trip.a.s;
      if (s < -140 || s > last - 12) { root.removeFromParent(); site.trip = null; continue; } // 這一段的地景沒畫到那裡
      if (site.trip !== trip || root.parent !== scene) site.place(scene, trip);
      site.gap = site.s - head;
      // 每格只搭一小段
      try { while (site.job && performance.now() - start < 1) { const {done, value} = site.job.next(); if (done) site.job = null; if (value === 'wait') break; } } catch (e) { site.job = null; console.warn('[平交道]', e); } // 這一處搭不起來就算了，車窗照常
      const mood = site.gap < (trip.reverse23 ? -200 : -25) ? 'ahead' : site.cheered || p.state === 'done' ? 'done' : p.state === 'now' ? 'now' : 'ahead', at = root.worldToLocal((eye.own ??= new T.Vector3()).copy(eye.at)), to = (eye.way ??= new T.Vector3()).copy(eye.to).transformDirection((eye.back ??= new T.Matrix4()).copy(root.matrixWorld).invert());
      site.friends.forEach((f, i) => {
        const dx = f.at[0] - at.x, dy = f.at[1] + 1 - at.y, dz = f.at[2] - at.z, far = Math.hypot(dx, dy, dz);
        f.debt += dt;
        if (dx*to.x + dy*to.y + dz*to.z < -2 || (turn + i)%(far > 220 ? 4 : far > 90 ? 2 : 1)) return; // 背後的不算，遠的隔幾格算一次
        f.P.detail(far);
        f.step(Math.min(f.debt, .25), mood, [0, 2, site.gap], night);
        f.debt = 0;
      });
    }
  }
  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    const now = performance.now(), dt = w.core90.playing ? Math.min(.25, (now - stamp)/1000) : 0;
    stamp = now;
    if (kit && (list.length || sites.size)) run(lamp.parent, camera, state.s, dt);
    return light.apply(this, arguments);
  };
  Object.assign(api, {
    /** 每格一次：前方與剛通過的平交道與景點 [{id, kind, name, m, side, seed, dist, state}]。bare：沒有人等著的平交道 */
    friends(now, bare) {
      list = [...now ?? [], ...bare ?? []];
      if (!list.length) return;
      loading ??= load().then(() => invite(!!w.core90.trip.style.low)).catch(e => console.warn('[平交道]', e));
    },
    /** 這一處的人一起揮手 */
    cheer(id) { const site = sites.get(id); if (site) site.cheered = true; },
    /** 這一處站在最前面的人在場景裡的位置；還沒搭好是 null */
    folkAt(id) { const site = sites.get(id), f = site?.friends[0]; return f ? site.root.localToWorld(site.root.position.clone().set(...f.at)) : null; },
  });
})();
