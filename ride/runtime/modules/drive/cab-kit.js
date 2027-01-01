// 駕駛室套件：把規格物件組成駕駛室，換掉車包原本的那一個，每格照 snap 更新。
//   DriveCab.add({id: 規格物件 | '別的 id'})  登記駕駛室，cabs/*.js 用
//   DriveCab.use(id | null)                  換駕駛室，回 Promise<換成了沒有>；null＝車包原本的
//   DriveCab.set(snap)                       每格餵資料
//   DriveCab.list()                          已登記的 id，回 Promise
//   DriveCab.make(id)                        只做出來、不裝上車窗頁，預覽與檢查用
(() => {
  'use strict';
  const {Maker, C, outline, refine, fill, shape, vert, quad, mix, clamp} = window.DriveCabParts;
  const FILES = window.DriveCabFiles || ['base', 'emu-classic', 'emu-modern', 'railcar', 'diesel-loco', 'electric-loco', 'steam', 'sugar', 'metro', 'driverless', 'lrt'];   // 後面的蓋過前面的。DriveCabFiles：搭車頁只要其中一兩份
  const RAD = Math.PI/180;
  const smooth = (x, a, b) => { x = clamp((x - a)/(b - a)); return x*x*(3 - 2*x); };
  // 設計頁只拿駕駛室來看：給自己那一份 three，現成車款的駕駛室不載，把手也不接
  let T = window.DriveCabSolo;
  const solo = !!T, three = solo ? null : import(new URL('three.js', document.baseURI).href).then(m => T = m);
  const specs = {};
  const here = document.currentScript.src;
  const load = name => new Promise(done => {
    const tag = document.createElement('script');
    tag.src = new URL(`cabs/${name}.js`, here).href;
    tag.async = false;
    tag.onload = tag.onerror = done;
    document.head.append(tag);
  });
  const files = solo ? null : Promise.all(FILES.map(load));

  // ── 牆面 ──
  // edge 是逆時針外框、holes 是開口輪廓，at(u, v) 給出位置。法線朝 u×v，flip 反過來。
  // rim：開口的框 {w 寬, h 凸出, d 往車外的深度, color}
  // name：登記成可以掛東西的面，掛的時候 at 就是 [u, v]
  const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], unit = a => { const l = Math.hypot(...a); return a.map(x => x/l); };
  function sheet(b, {edge, holes = [], at, flip, color, gloss = .06, step = .2, rim, name}) {
    const s = shape(), sign = flip ? -1 : 1, E = .004;
    const within = ([x, y]) => edge.reduce((odd, [a, c], j) => { const [d, e] = edge.at(j - 1); return (c > y) !== (e > y) && x < (d - a)*(y - c)/(e - c) + a ? !odd : odd; }, false);
    const out = holes.flat().find(p => !within(p));
    if (out) throw Error(`${name} 牆的開窗在 [${out[0].toFixed(2)}, ${out[1].toFixed(2)}] 超出牆面：側牆高到 h − corner，前緣跟著前牆往後斜`);
    const basis = (u, v) => {
      const p = at(u, v), U = at(u + E, v).map((x, j) => (x - p[j])/E), V = at(u, v + E).map((x, j) => (x - p[j])/E);
      return {p, U, V, n:unit(cross(U, V)).map(x => x*sign)};
    };
    if (name) b.faces[name] = (u, v) => {
      const {p, V, n} = basis(u, v), X = unit(cross(V, n));
      return new T.Matrix4().makeBasis(...[X, cross(n, X), n].map(e => new T.Vector3(...e))).setPosition(...p);
    };
    const uv = [], put = (u, v) => { const {p, n} = basis(u, v); uv.push([u, v]); return vert(s, ...p, ...n); };
    const cuts = holes.map(h => [...h].reverse());
    for (const [u, v] of [...edge, ...cuts.flat()]) put(u, v);
    s.i = fill(T, edge, cuts);
    if (flip) for (let j = 0; j < s.i.length; j += 3) [s.i[j], s.i[j + 1]] = [s.i[j + 1], s.i[j]];
    refine(s, step, (a, c) => put((uv[a][0] + uv[c][0])/2, (uv[a][1] + uv[c][1])/2));
    const I = new T.Matrix4();
    b.put(s, I, color, {gloss});
    if (!rim) return;
    const {w, h = .01, d = .03} = rim, prof = [[-.004, -d], [-.004, h*.5], [.002, h], [w - .004, h], [w, h*.4], [w, -.002]];
    for (const hole of holes) {
      const f = shape(), ring = hole.map(([u, v, nu, nv]) => {
        const {p, U, V, n} = basis(u, v), out = U.map((x, j) => x*nu + V[j]*nv);
        return prof.slice(1).map((q, j) => {
          const [x, y] = prof[j], l = Math.hypot(q[0] - x, q[1] - y), a = -(q[1] - y)/l, c = (q[0] - x)/l;
          return [[x, y], q].map(([e, k]) => vert(f, ...p.map((g, i) => g + out[i]*e + n[i]*k), ...p.map((_, i) => out[i]*a + n[i]*c)));
        });
      });
      ring.forEach((r, j) => r.forEach(([a, c], k) => {
        const [e, g] = ring[(j + 1)%ring.length][k];
        flip ? quad(f, a, e, g, c) : quad(f, a, c, g, e);
      }));
      b.put(f, I, rim.color, {gloss:rim.gloss ?? .2});
    }
  }

  // ── 車室：前牆（傾角、弧度、開窗）、兩側、車頂、地板、後牆 ──
  // 中間有貫通門的車只有左半間，shell.right 是右邊隔牆的位置。
  // 牆也能掛東西：front 用 [左右, 高]，left、right 用 [離前牆, 高]，ceil 用 [左右, 離前牆]。
  // 開窗寫 [左, 右, 下, 上, 圓角] 或 {pts:[[x, y], …], r}；側窗的左右是離前牆的距離
  const window2 = o => Array.isArray(o) ? {pts:[[o[0], o[2]], [o[1], o[2]], [o[1], o[3]], [o[0], o[3]]], r:o[4] ?? .05} : o;
  function room(b, {eye, shell, front, side = {}, colors}) {
    const {w, h, depth, waist = 1, lean = 0, corner = .25, right = 9} = shell, {sill, tilt = 0, bow = 0} = front;
    const half = y => w/2 - Math.max(0, y - waist)*Math.tan(lean*RAD);
    const wall = (x, y) => Math.max(0, y - sill)*Math.tan(tilt*RAD) + bow*(2*x/w)**2;
    const top = half(h - corner) - corner, n = corner > .4 ? 8 : 4, arc = Array.from({length:n + 1}, (_, j) => [top + corner*Math.cos(j*Math.PI/2/n), h - corner + corner*Math.sin(j*Math.PI/2/n)]);
    const rim = {w:.03, h:.012, d:.035, color:colors.frame ?? C.rubber};
    const cut = list => (list || []).map(window2), lines = list => list.map(({pts, r}) => outline(pts, r));
    // 車頂剖面由右到左；半室從隔牆切起
    const over = [...arc, ...arc.map(([x, y]) => [-x, y]).reverse()], first = over.findIndex(([x]) => x < right);
    if (first > 0) { const [a, c] = [over[first - 1], over[first]]; over.splice(0, first, [right, mix(a[1], c[1], (a[0] - right)/(a[0] - c[0]))]); }
    const east = y => Math.min(half(y), right);
    // 前牆、側牆、後牆在同樣的高度轉折，側牆與車頂再往前多伸 lap，接縫才不漏光
    const lap = .006, knees = [...new Set([sill, waist])].sort((p, q) => p - q), profile = [[-half(0), 0], [east(0), 0], ...knees.map(y => [east(y), y]), ...over, ...knees.map(y => [-half(y), y]).reverse()];
    Object.assign(b, {half, east, wall});

    const f = cut(front.panes), t = tilt*RAD;
    const face = {color:colors.front ?? colors.wall, rim:{...rim, ...front.rim}}, holes = lines(f), split = tilt > 0 && holes.flat().every(([, y]) => y > sill);
    // 窗台以下是直的，以上往後傾：分兩片，轉折才俐落
    if (split) sheet(b, {...face, edge:profile.filter(([, y]) => y <= sill), at:(x, y) => [x, y, wall(x, 0)], step:.3});
    sheet(b, {...face, name:'front', edge:split ? profile.filter(([, y]) => y >= sill) : profile, holes, at:(x, y) => [x, y, wall(x, y)]});
    // 雨的模組只認平的、離眼睛 0.9 公尺以外的玻璃。從眼睛把窗框投影到這樣的平面上，看起來才對齊。
    // 平面故意斜千分之一：完全正對時，法線的計算誤差有正有負，同一片會被它分成兩半。
    const up = Math.tan(t) + .001, ahead = eye[2] - up*(eye[1] - sill), reach = (x, y) => eye[2] - wall(x, y), spread = (x, y) => 1 + up*(y - eye[1])/reach(x, y);
    const gap = Math.max(.012, ...f.flatMap(({pts}) => pts.map(([x, y]) => .92*spread(x, y) - ahead)));
    const flat = ([x, y, r]) => {
      const k = (ahead + gap)/reach(x, y)/spread(x, y);
      return [eye[0] + (x - eye[0])*k, eye[1] + (y - eye[1])*k, r];
    };
    for (const {pts, r} of f) b.panes.push({pts:pts.map(flat), r, at:(x, y) => [x, y, (y - sill)*up - gap + x*.001], up:[0, -Math.sin(t), Math.cos(t)]});

    for (const [k, key, name] of [[-1, 'L', 'left'], [1, 'R', 'right']]) {
      const own = Array.isArray(side.panes) ? side : side[key] || {}, g = cut(own.panes), x = k < 0 ? y => -half(y) : east, eave = k < 0 ? h - corner : over[0][1];
      const lip = [0, ...knees, eave].map(y => [wall(x(y), y) - lap, y]).reverse();
      sheet(b, {name, edge:[...lip, ...[0, ...knees, eave].map(y => [depth, y])], holes:lines(g), at:(z, y) => [x(y), y, z], flip:k < 0, color:colors.side ?? colors.wall, rim:{...rim, ...own.rim}});
      if (!own.open) for (const o of g) b.panes.push({...o, at:(z, y) => [x(y) + k*.012, y, z], up:[-k, 0, 0]});
    }

    // 車頂沿剖面往後掃
    const line = over.flatMap((p, j) => { const q = over[j + 1], n = q ? Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])/.22) : 1; return Array.from({length:n}, (_, k) => q ? [mix(p[0], q[0], k/n), mix(p[1], q[1], k/n)] : p); });
    const go = line.slice(1).map((q, j) => unit([q[0] - line[j][0], q[1] - line[j][1]])), rows = Math.ceil(depth/.22), roof = shape();
    const spots = line.map(([x, y], j) => {
      const [p, q] = [go[j - 1] ?? go[j], go[j] ?? go[j - 1]], n = unit([-p[1] - q[1], p[0] + q[0]]);
      return Array.from({length:rows + 1}, (_, k) => vert(roof, x, y, mix(wall(x, y) - lap, depth, k/rows), ...n, 0));
    });
    for (let j = 1; j < line.length; j++) for (let k = 0; k < rows; k++) quad(roof, spots[j - 1][k], spots[j - 1][k + 1], spots[j][k + 1], spots[j][k]);
    b.put(roof, new T.Matrix4(), colors.ceil ?? colors.wall, {gloss:.06});
    b.faces.ceil = (x, z) => new T.Matrix4().makeRotationX(Math.PI/2).setPosition(x, h, z);
    sheet(b, {edge:[[-half(0), 0], [east(0), 0], [east(0), depth], [-half(0), depth]], at:(x, z) => [x, 0, z], flip:true, color:colors.floor ?? C.coal, step:.3});
    sheet(b, {name:'rear', edge:profile, at:(x, y) => [x, y, depth], flip:true, color:colors.rear ?? colors.wall, step:.4});
  }

  // ── 駕駛台：側面輪廓沿平面折線掃過去，轉角斜接 ──
  // 掛東西的面：lip 前緣、top 台面、panel 儀表板、shelf 窗下；兩翼加 L、R（topL、panelR …）
  // 高度與前後沒寫就照眼睛擺：台面低 .46、前緣在前方 .44，遮光緣剛好壓在軌道下緣
  function desk(b, o, spec) {
    const [ex, ey, ez] = spec.eye;
    const {x = ex, z = ez - .44, w = 1.1, y = ey - .46, lip = .05, top:[deep, rise = 0] = [.22, 3], panel:[tall, tilt] = [.22, 70], brow:[over, thick] = [.05, .028], wings = {}, bend = 0, gloss = .14} = o;
    const c = {desk:C.dark, panel:C.coal, brow:C.rubber, kick:C.coal, ...spec.colors}, u = rise*RAD, t = tilt*RAD, r = Math.min(.014, lip/2);
    const A = [r + deep*Math.cos(u), y + deep*Math.sin(u)], B = [A[0] + tall*Math.cos(t), A[1] + tall*Math.sin(t)], n = [-Math.sin(t), Math.cos(t)];
    const hood = over ? [-90, -45, 0, 45, 90].map(a => [B[0] + n[0]*over - thick/2*Math.cos(a*RAD), B[1] + n[1]*over + thick/2*(1 + Math.sin(a*RAD)), c.brow]) : [];
    const back = z + .02, crest = over ? B[1] + n[1]*over + thick : B[1];
    // [離前緣多遠, 高, 這一段的顏色, 面的名字]
    const prof = [[.3, 0], [.3, y - .24, c.kick], [.03, y - lip - .03, c.kick], [0, y - lip, c.desk], [0, y - r, c.desk, 'lip'], [r*.3, y - r*.3, c.desk], [r, y, c.desk],
      [...A, c.desk, 'top'], [...B, c.panel, 'panel'], ...hood, [Math.max(back, B[0] + .03), Math.min(crest + .004, spec.front.sill - .015), c.shelf ?? c.brow, 'shelf']];

    // 平面折線：左翼尾、左轉角、右轉角、右翼尾
    const path = [[x - w/2, z], [x + w/2, z]], kinds = [''], turnTo = (sign, wing, key) => {
      if (!wing) return;
      const [deg, len] = wing, steps = bend ? Math.max(1, Math.round(deg/12)) : 1;
      for (let j = 0; j < steps; j++) {
        const a = deg*(j + 1)/steps*RAD, l = j === steps - 1 ? len : bend*deg*RAD/steps, [px, pz] = sign > 0 ? path.at(-1) : path[0], q = [px + sign*l*Math.cos(a), pz + l*Math.sin(a)];
        sign > 0 ? (path.push(q), kinds.push(j === steps - 1 ? key : null)) : (path.unshift(q), kinds.unshift(j === steps - 1 ? key : null));
      }
    };
    turnTo(-1, wings.L, 'L'); turnTo(1, wings.R, 'R');
    const dirs = path.slice(1).map((q, j) => { const dx = q[0] - path[j][0], dz = q[1] - path[j][1], l = Math.hypot(dx, dz); return [dx/l, dz/l]; });
    const miter = path.map((_, j) => {
      const a = dirs[j - 1] ?? dirs[j], e = dirs[j] ?? dirs[j - 1], k = 1 + a[0]*e[0] + a[1]*e[1];
      return [(a[1] + e[1])/k, -(a[0] + e[0])/k];
    });
    const raw = (j, [d, h]) => [path[j][0] + miter[j][0]*d, h, path[j][1] + miter[j][1]*d];
    const fit = ([X, Y, Z]) => { const q = clamp(X, .004 - b.half(Y), b.east(Y) - .004); return [q, Y, Math.max(Z, b.wall(q, Y) + .004)]; };
    // 每一段的法線 [往前, 往上, 長度]，轉角小於 50 度就照長度加權接順
    const bare = prof.slice(1).map((q, k) => { const f = q[0] - prof[k][0], g = q[1] - prof[k][1], l = Math.hypot(f, g) || 1; return [-g/l, f/l, l]; });
    const soft = (k, e) => { const a = bare[k], o = bare[k + e], v = o && a[0]*o[0] + a[1]*o[1] > .64 ? [a[0]*a[2] + o[0]*o[2], a[1]*a[2] + o[1]*o[2]] : a, l = Math.hypot(v[0], v[1]); return [v[0]/l, v[1]/l]; };

    prof.slice(1).forEach((q, k) => {
      const p = prof[k], s = shape(), [,, color, name] = q;
      dirs.forEach(([dx, dz], j) => {
        const corner = [raw(j, p), raw(j + 1, p), raw(j + 1, q), raw(j, q)], U = [dx, 0, dz];
        const run = [dz*(q[0] - p[0]), q[1] - p[1], -dx*(q[0] - p[0])], l = Math.hypot(...run) || 1, V = run.map(e => e/l), N = cross(U, V);
        if (name && kinds[j] != null) b.faces[name + kinds[j]] = new T.Matrix4().makeBasis(...[U, V, N].map(e => new T.Vector3(...e))).setPosition(...[0, 1, 2].map(e => corner.reduce((a, g) => a + g[e], 0)/4));
        const nu = Math.ceil(Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1])/.13), nv = Math.ceil(l/.13), row = [];
        const [f, h] = [soft(k, -1), soft(k, 1)];
        for (let g = 0; g <= nv; g++) for (let e = 0; e <= nu; e++) {
          const at = [0, 1, 2].map(i => mix(mix(corner[0][i], corner[1][i], e/nu), mix(corner[3][i], corner[2][i], e/nu), g/nv)), o = g === 0 ? f : g === nv ? h : bare[k];
          row.push(vert(s, ...fit(at), dz*o[0], o[1], -dx*o[0]));
        }
        for (let g = 0; g < nv; g++) for (let e = 0; e < nu; e++) { const i = g*(nu + 1) + e; quad(s, row[i], row[i + 1], row[i + nu + 2], row[i + nu + 1]); }
      });
      b.put(s, new T.Matrix4(), color, {gloss:color === c.brow ? .1 : gloss});
    });
    // 兩端封起來
    const cap = [...prof, [prof.at(-1)[0], 0]].reverse();
    for (const [j, sign] of [[0, -1], [path.length - 1, 1]]) {
      const s = shape(), d = dirs[j ? j - 1 : 0];
      for (const q of cap) vert(s, ...fit(raw(j, q)), sign*d[0], 0, sign*d[1]);
      const tri = fill(T, cap);
      for (let i = 0; i < tri.length; i += 3) s.i.push(tri[i], ...sign > 0 ? [tri[i + 1], tri[i + 2]] : [tri[i + 2], tri[i + 1]]);
      b.put(s, new T.Matrix4(), c.desk, {gloss});
    }
  }

  // ── 規格 → 駕駛室 ──
  const LISTS = {blocks:'block', plates:'plate', pipes:'pipe', rails:'rail', rounds:'round', seats:'seat', phones:'phone', prints:'print', labels:'label',
    screws:'screws', gauges:'gauge', screens:'screen', lamps:'lamp', keys:'key', levers:'lever'};
  const find = id => { let spec = specs[id]; while (typeof spec === 'string') spec = specs[spec]; return spec; };
  // 自製列車的 id 是 own: 加上設計內容，規格由 cabs/own.js 當場組出來，用到才載入
  let homemade;
  const own = async id => { await (homemade ??= load('own')); return window.DriveCab.own(JSON.parse(id.slice(4))); };
  async function make(id) {
    await Promise.all([three, files]);
    const spec = id.startsWith('own:') ? await own(id) : find(id);
    if (!spec) return null;
    const b = new Maker(T, {vmax:spec.vmax, tint:spec.tint});
    Object.assign(b, {id, spec});
    room(b, spec);
    if (spec.desk) desk(b, spec.desk, spec);
    for (const [list, part] of Object.entries(LISTS)) for (const o of spec[list] || []) b[part](o);
    spec.build?.(b, spec);
    return b.finish();
  }

  // ── snap：缺的欄位補成停著、沒有動作 ──
  const REST = {t:0, v:0, a:0, s:0, m:0, toStop:0, late:0, amps:0, doors:'closed', leg:{}, limit:{now:999, next:null}, safety:{lamps:{}},
    input:{power:0, brake:0, emergency:false, reverser:1, holdKmh:null, independent:0}, notch:{power:0, brake:0, label:''},
    forces:{traction:0, electric:0}, pressure:{main:850, pipe:500, cylinder:0}};
  let fed = null;
  function tidy(s) {
    const o = {...REST, ...s};
    for (const k of ['leg', 'limit', 'safety', 'input', 'notch', 'forces', 'pressure']) o[k] = {...REST[k], ...s[k]};
    return o;
  }

  // 亮度跟車包原本的駕駛室同一組公式，進出隧道與天色才接得起來。
  // buried：0 露天、1 隧道裡，中間值是進出洞口的漸變。
  // 回傳 {hemi, sun, soft} 三盞燈的設定，和給零件的 {room, panel, lamp}
  function daylight({s = 1e3, night = 0, twilight = 0, rain = 0}, length = 1e6, buried = 0) {
    const roof = Math.max(1 - smooth(s, 10, 52), smooth(s, length - 85, length - 21));
    const L = (1 - .79*night - .39*twilight - .43*rain)*(.115*buried + (1 - .54*roof)*(1 - buried)), dark = 1 - smooth(L, .16, .62);
    return {
      hemi:[night ? 0x91aac2 : 0xf3f6ff, .73 + .97*L, 0xbdb3a2], sun:[twilight ? 0xffbf8c : 0xffebca, .178 + 1.47*L, [-2, 3, -1]], soft:[night ? 0x88a5b9 : 0xf9f7ef, .46 + .81*L, [1.7, 2, 3]],
      room:clamp(.06 + L), panel:.55*dark, lamp:.5*dark,
    };
  }
  function shine(scene, light) {
    const [sun, soft] = scene.children.filter(o => o.isDirectionalLight), hemi = scene.children.find(o => o.isHemisphereLight);
    for (const [o, [color, intensity, more]] of [[hemi, light.hemi], [sun, light.sun], [soft, light.soft]]) if (o) {
      o.color.setHex(color); o.intensity = intensity;
      o.isHemisphereLight ? o.groundColor.setHex(more) : o.position.set(...more);
    }
  }
  // 把駕駛室放進車內場景。場景原點是眼睛的高度，height 是它離軌面幾公尺。
  function seat(cab, scene, height) {
    const {eye, floor, lamp} = cab.spec, at = [0, floor - height, -eye[2]], glow = lamp || [eye[0], eye[1] + .1, eye[2] - .42];
    cab.group.position.set(...at);
    cab.uniforms.uLamp.value.set(...glow.map((x, j) => x + at[j]));
    if (cab.group.parent !== scene) scene.add(cab.group);
  }
  const blend = (a, b, k) => a.map((v, j) => v + (b[j] - v)*k);
  // 眼睛在場景裡的位置、俯角與視角
  function gaze(cab, camera, height, {yaw = 0, pitch = 0} = {}) {
    const {eye, floor, look:{turn = 0} = {}} = cab.spec, {dip, half} = frame(cab, camera.aspect);
    camera.position.set(eye[0], floor - height + eye[1], 0);
    camera.rotation.set(pitch - dip, yaw - turn*RAD, 0, 'YXZ');
    camera.fov = half*2/RAD;
    camera.updateProjectionMatrix();
  }
  // 兩頭都能抓的把手，靠近司機的那一頭
  const near = (cab, g) => { const far = ([p]) => Math.hypot(...p.map((v, j) => v - cab.spec.eye[j])); return g.ends.reduce((a, l) => far(l) < far(a) ? l : a); };
  // 一支把手從頭拉到尾，握把會到的地方。拉到緊急只算握把中間
  const SPAN = {master:[1, 0, -1, -1.2], brake:[0, .5, 1, 1.2], reverser:[-1, 0, 1], cutoff:[-.75, 0, .75]};
  function places(cab, g) {
    const ends = g.grip === 'wheel' ? g.ends : [near(cab, g)];
    return (SPAN[g.bind] ?? [0, .5, 1]).flatMap(v => (Math.abs(v) > 1 ? ends.map(([a, b]) => blend(a, b, .5)) : ends.flat()).map(p => cab.swing(g.part, p, g.angle(v))));
  }
  // 預設視線的俯角與半視角。主要的出力與煞車把手要看得到：畫面太矮看不到的，低頭一點、也看寬一點。
  // 直拿的手機拉近一點、整個往上移：上面是名牌與速度，下面三成是踏板，車窗要大、又要落在中間
  function frame(cab, aspect) {
    const {eye, look:{down = 8, turn = 0, wide = .92, tall = 1.03} = {}} = cab.spec, seen = cab.frames ??= {};
    if (seen[aspect]) return seen[aspect];
    const [c, s] = [Math.cos(turn*RAD), Math.sin(turn*RAD)], upright = Math.min(1, Math.max(0, (.8 - aspect)/.3)),
      now = {dip:(down + 4.5*upright)*RAD, half:Math.atan(Math.min(tall - .22*upright, wide/aspect))};
    const spots = cab.grips.filter(g => /^(master|power|speedset|brake)$/.test(g.bind)).flatMap(g => places(cab, g).map(p => { const [x, y, z] = p.map((v, j) => v - eye[j]); return [y, x*s - z*c, g.r]; }));
    const under = ([y, z, r]) => r - y*Math.cos(now.dip) - z*Math.sin(now.dip) > .985*Math.tan(now.half)*(z*Math.cos(now.dip) - y*Math.sin(now.dip));
    for (let j = 0; j < 60 && spots.some(under); j++) { now.dip += .65*RAD/4; now.half += .35*RAD/4; }
    return seen[aspect] = now;
  }

  // ── 接上車窗頁 ──
  // 每段站間都有新的場景。駕駛室只做一次，畫到哪個場景就掛過去；場景只用弱參考記。
  const rides = new WeakMap(), stock = new WeakMap();
  let now = null, turn = 0, stamp = 0, on = false;

  // 車包原本的駕駛室：群組留著（別的模組用順序認），裡面的東西先拆下來，雨才會認到新的玻璃。
  function strip(scene) {
    const group = scene.children.find(o => o.isGroup);
    if (!group?.children.length || stock.has(scene)) return;
    stock.set(scene, [...group.children]);
    group.traverse(o => { for (const x of [o.geometry, ...[o.material].flat()]) if (x) scene.userData.gone90?.add(x); });
    group.clear();
  }
  function restore(scene) {
    const kids = stock.get(scene);
    if (!kids) return;
    scene.children.find(o => o.isGroup).add(...kids);
    stock.delete(scene);
  }

  // 雨刷照駕駛室規格的 wiper 選，借用車窗模組裡同名的那一組
  const worn = new WeakSet();
  function wear(scene) {
    const glass = window.RideGlass;
    if (!glass || worn.has(scene)) return;
    worn.add(scene);
    glass.meet(scene);
    const own = Object.getOwnPropertyDescriptor(scene, 'onBeforeRender'), run = scene.onBeforeRender;
    const mine = function(...args) {
      const state = window.ride?.state, kept = state?.fleet39;
      if (!now || !state || now.group.parent !== scene) return run.apply(this, args);
      state.fleet39 = {...kept, id:now.spec.wiper || 'cab:' + now.id};
      try { return run.apply(this, args); } finally { state.fleet39 = kept; }
    };
    if (own?.get) Object.defineProperty(scene, 'onBeforeRender', {configurable:true, get:() => mine, set:own.set}); else scene.onBeforeRender = mine;
  }
  // 玻璃換了一片：讓車窗模組先畫一個空場景，它就會放掉舊的，下一格重新認窗
  function rewet() {
    const hook = window.mm2gl?.cab, glass = window.RideGlass;
    if (!hook || !glass) return;
    const blank = new T.Scene(), scene = hook.sc;
    glass.meet(blank);
    hook.sc = blank;
    try { blank.onBeforeRender(hook.r, blank, hook.cam); } finally { hook.sc = scene; }
  }

  // ── 車身晃動 ──
  // 走得越快搖得越明顯，過道岔彈一下，加減速時前後傾、停住那一刻往回彈。系統設定減少動態效果就不晃。
  // 每格都要用，先記下來：直接讀 matches 會逼瀏覽器當場重算整頁樣式
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), calm = {matches:reduced.matches};
  reduced.addEventListener?.('change', () => { calm.matches = reduced.matches; });
  const body = {t:0, at:0, clock:0, nod:0, nodV:0, tilt:0, tiltV:0};
  let rough = 1;   // 晃多大。給 DriveMotion 的可以是一組 {amp, …}
  const wave = (hz, shift) => Math.sin(body.clock*hz*2*Math.PI + shift);
  function sway() {
    const time = performance.now(), {v = 0, a = 0, t = 0} = fed ?? {}, dt = t === body.t ? 0 : Math.min(.05, (time - body.at)/1000);   // 暫停時停在原處
    body.at = time; body.t = t;
    if (window.DriveMotion) return window.DriveMotion.step(tidy(fed ?? {}), dt, rough, calm.matches);
    body.clock += dt;
    body.nodV += ((.008*a - body.nod)*48 - 3.9*body.nodV)*dt; body.nod += body.nodV*dt;
    body.tiltV += (-body.tilt*67 - 3*body.tiltV)*dt; body.tilt += body.tiltV*dt;
    const pace = calm.matches ? 0 : (rough.amp ?? rough)*Math.min(1, Math.abs(v)/32)*(.75 + .25*wave(.07, 0)), k = calm.matches ? 0 : 1;
    return {roll:pace*(.0021*wave(.83, 0) + .0012*wave(1.37, 1)) + k*body.tilt, yaw:pace*.0011*wave(.61, 2), pitch:k*body.nod,
      x:pace*.006*wave(.83, .6) + k*body.tilt*.8, y:pace*(.003*wave(1.9, 0) + .002*wave(2.7, 2)), z:k*body.nod*1.2};
  }
  function bump(strength) { if (window.DriveMotion) window.DriveMotion.bump(strength); else body.tiltV += (body.tiltV > 0 ? -1 : 1)*.05*(rough.amp ?? rough)*Math.min(1, Math.abs(fed?.v ?? 0)/14); }

  // ── 伸手：抓把手、按鈕 ──
  // 點選只看零件登記的清單，投影到畫面上量距離。指到才攔下事件，沒指到的照樣讓車窗頁轉頭；抓著的那根手指，到放開為止都不往下傳。
  // 段位、連鎖和聲音在外殼的 DriveCab.hand，這裡只把手指走的路換成段位。
  const hands = new Map();   // 指標 → 抓著的把手或鈕
  let view = null, hover = null, holding = null, spent = false, roll = {};
  const hand = () => window.DriveCab.hand, snap = () => tidy(fed ?? {}), canvas = () => document.getElementById('world'), box = () => canvas().getBoundingClientRect();
  const nearest = (stops, value) => stops.reduce((a, s, j) => Math.abs(s.value - value) < Math.abs(stops[a].value - value) ? j : a, 0);

  // 駕駛室座標 → [畫面 x, y, 離眼睛幾公尺]。zoom：1 公尺遠的 1 公尺有幾像素
  function lens({cab, eye, height}, {left = 0, top = 0, width, height:tall}) {
    const {floor, eye:[,, back]} = cab.spec;
    eye.updateMatrixWorld();
    const e = new T.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).multiply(new T.Matrix4().makeTranslation(0, floor - height, -back)).elements;
    return Object.assign(([x, y, z]) => {
      const w = e[3]*x + e[7]*y + e[11]*z + e[15];
      return [left + width*(1 + (e[0]*x + e[4]*y + e[8]*z + e[12])/w)/2, top + tall*(1 - (e[1]*x + e[5]*y + e[9]*z + e[13])/w)/2, w];
    }, {zoom:eye.projectionMatrix.elements[5]*tall/2});
  }

  // 刻度字印在鼓面上的，轉到背面就看不到
  const away = (cab, p, up) => { const see = cab.spec.eye.map((v, j) => v - p[j]); return !!up && see.reduce((sum, v, j) => sum + v*up[j], 0) < .2*Math.hypot(...see); };
  // 指標底下的把手 {g, point}、刻度字 {g, value} 或鈕 {b}。離表面最近的先，一樣近就選前面的；被台面擋住的不算
  function pick(x, y, touch) {
    const {cab} = view, at = lens(view, box()), found = [];
    const add = (p, size, reach, hit, less = 0) => {
      const [u, v, depth] = at(p), d = Math.hypot(x - u, y - v), r = size*at.zoom/depth;
      if (d < Math.max(r + 4, reach)) found.push({...hit, cab, p, depth, d, far:Math.max(0, d - r) + less});
    };
    for (const g of cab.grips) if (!g.held) {
      const deg = cab.moves[g.part].now, middle = blend(...g.ends[0], .5);
      for (const line of g.stem ? [...g.ends, g.stem] : g.ends) {
        const [i, j] = line.map(p => cab.swing(g.part, p, deg)), p = at(i), q = at(j), dx = q[0] - p[0], dy = q[1] - p[1];
        const k = clamp(((x - p[0])*dx + (y - p[1])*dy)/(dx*dx + dy*dy || 1)), stem = line === g.stem;
        add(blend(i, j, k), stem ? g.r/2 : g.r, touch ? 22 : 12, {g, point:stem ? middle : blend(...line, k)});
      }
      for (const [value, p, up] of g.spots) if (Math.abs(value) <= 1 && !away(cab, p, up)) add(p, touch ? 0 : .006, touch ? 15 : 9, {g, value, point:middle}, touch ? 5 : 1);
    }
    for (const b of cab.buttons) add(b.at, b.r, touch ? 18 : 8, {b});
    const hit = found.sort((a, b) => a.far - b.far || (a.g && a.g === b.g ? a.d - b.d : a.depth - b.depth)).find(o => !cab.hidden(cab.spec.eye, o.p));
    return hit?.b && !hit.b.bind ? null : hit;
  }

  // 抓住的那一點在畫面上走的路。path：[x, y, 累計幾像素]，平轉的照圓弧，前後扳的幾乎是直線。marks：每一段停在哪裡，太擠的撐開。
  // 手輪會轉不只一圈，不走路線，直接算手指繞著軸心轉了幾度
  function track(h, x, y) {
    const {g, stops, point, cab, touch} = h, sides = box(), at = lens(view, sides), degs = stops.map(s => g.angle(s.value)), last = stops.length - 1, path = [], run = [0];
    const spot = deg => at(cab.swing(g.part, point, deg));
    h.degs = degs;
    if (g.grip === 'wheel') {
      Object.assign(h, {hub:at(cab.moves[g.part].hub), way:Math.sign(degs[last] - degs[0]), sum:0, marks:degs.map(d => Math.abs(d - degs[0])), gain:[1, 1]});
      h.from = gone(h, x, y);
      return;
    }
    if (g.kind === 'tilt') {
      const [px, py] = spot(degs[0]), [qx, qy] = spot(degs[last]), long = Math.hypot(qx - px, qy - py), way = long > 12 ? [(qx - px)/long, (qy - py)/long] : [0, Math.sign(degs[last] - degs[0])];
      path.push([px, py, 0], [px + way[0], py + way[1], 1]);
      degs.forEach((deg, j) => { const [u, v] = spot(deg); run[j] = (u - px)*way[0] + (v - py)*way[1]; });
    } else {
      path.push([...spot(degs[0]).slice(0, 2), 0]);
      for (let j = 1; j <= last; j++) {
        const n = Math.ceil(Math.abs(degs[j] - degs[j - 1])/4);
        for (let k = 1; k <= n; k++) { const [u, v] = spot(degs[j - 1] + (degs[j] - degs[j - 1])*k/n), [a, b, d] = path.at(-1), step = Math.hypot(u - a, v - b); if (step > .1) path.push([u, v, d + step]); }
        run[j] = path.at(-1)[2];
      }
    }
    const gap = Math.min(touch ? 15 : 12, (touch ? 180 : 150)/last), marks = [0];
    for (let j = 1; j <= last; j++) marks[j] = marks[j - 1] + Math.max(gap, run[j] - run[j - 1]);
    Object.assign(h, {path, marks, leg:Math.max(0, path.findIndex(p => p[2] >= run[h.i]) - 1)});
    h.from = gone(h, x, y);
    // 往那一邊會先碰到畫面邊緣，就讓那一邊走得快一點，才拉得到底
    const where = a => { let k = path.findIndex(p => p[2] > a) - 1; if (k < 0) k = a > 0 ? path.length - 2 : 0; return blend(path[k], path[k + 1], (a - path[k][2])/(path[k + 1][2] - path[k][2])); }, [u, v] = where(h.from);
    const rim = touch ? 14 : 5;
    h.gain = [-1, 1].map(way => {
      const need = way > 0 ? marks[last] - marks[h.i] : marks[h.i];
      for (let d = 0; d < need + 6; d += 6) {
        const [a, b] = where(h.from + way*d), X = x + a - u, Y = y + b - v;
        if (X < sides.left + rim || X > sides.right - rim || Y < sides.top + rim || Y > sides.bottom - rim) return Math.min(6, need/Math.max(6, d - 6));
      }
      return 1;
    });
  }
  // 指標在路上的哪裡：從上次那一節往兩邊找最近的，兩端沿切線延伸
  function gone(h, x, y) {
    if (h.hub) {
      const a = Math.atan2(h.hub[1] - y, x - h.hub[0])/RAD, step = h.last == null ? 0 : (a - h.last + 540)%360 - 180;
      h.last = a;
      return h.sum += step*h.way;
    }
    const {path} = h, end = path.length - 2, near = k => {
      const [p, q] = [path[k], path[k + 1]], [dx, dy, d] = q.map((v, j) => v - p[j]), t = Math.max(k ? 0 : -Infinity, Math.min(k < end ? 1 : Infinity, ((x - p[0])*dx + (y - p[1])*dy)/(d*d)));
      return {k, a:p[2] + t*d, off:Math.hypot(x - p[0] - t*dx, y - p[1] - t*dy)};
    };
    let best = near(h.leg);
    for (const way of [1, -1]) for (let k = h.leg + way; k >= 0 && k <= end; k += way) { const n = near(k); if (n.off >= best.off) break; best = n; }
    h.leg = best.k;
    return best.a;
  }

  // 拉過六成才跳進下一段，緊急要拉到八成五。把手停在段位上，往手指那邊偏一點；手輪直接跟著手轉
  function drag(h, x, y) {
    const {g, stops, marks, degs} = h, far = gone(h, x, y) - h.from, u = marks[h.home] + far*h.gain[+(far > 0)];
    const past = (j, k) => k in stops && (u - marks[j])/(marks[k] - marks[j]) > (stops[k].tone === 'eb' ? .85 : .6);
    let j = h.i;
    while (past(j, j + 1)) j++;
    while (past(j, j - 1)) j--;
    if (j !== h.want) { h.want = j; if (j !== h.i) h.i = nearest(stops, hand().pull(g.bind, stops[j].value) ?? stops[j].value); }
    const k = Math.max(0, marks.findLastIndex((m, j) => m <= u && j < stops.length - 1)), at = degs[k] + (degs[k + 1] - degs[k])*clamp((u - marks[k])/(marks[k + 1] - marks[k])), rest = degs[h.i];
    const room = .4*Math.abs((degs[h.i + Math.sign(u - marks[h.i])] ?? rest) - rest);
    h.cab.moves[g.part].force = g.grip === 'wheel' ? at : rest + Math.max(-room, Math.min(room, .35*(at - rest)));
  }

  function take(h, x, y) {
    h.i = h.home = h.want = nearest(h.stops, h.cab.value(h.g.bind, snap()));
    track(h, x, y);
    h.g.held = h.cab.moves[h.g.part].hot = true;
    holding = h.g.bind;
    hand().take(holding);
  }
  function press(h, down) {
    const {b, cab} = h, s = snap();
    b.down = down;
    if (b.turn) cab.moves[b.part].force = down ? b.turn(s) : undefined;
    if (down) h.sent = !b.want || (b.want === 'open') === (s.doors === 'closed');   // 開門、關門分兩顆的，門已經是那樣就只是按下去
    if (h.sent) hand()?.press(b.bind, down, b.want);
  }
  function release(h, tap) {
    if (h.over) return;
    h.over = true;
    if (h.b) return press(h, false);
    const {bind, part} = h.g;
    if (h.degs) { h.g.held = h.cab.moves[part].hot = false; h.cab.moves[part].force = undefined; hand()?.drop(bind); }
    else if (tap) { hand().take(bind); hand().pull(bind, h.value); hand().drop(bind); }
    holding = [...hands.values()].findLast(o => o.degs && !o.over)?.g.bind ?? null;
  }
  function letGo() { for (const h of hands.values()) release(h); }
  /** 除了 keep 這幾根，其他手指其實都離開了 */
  function lift(keep) { for (const [id, h] of hands) if (h.touch && !keep.has(id)) { release(h); hands.delete(id); } }

  // 手移到上面：亮起來、換游標
  function glow(hit) {
    const lit = ({cab, g, b}) => b && !b.part ? b : cab.moves[(b ?? g).part], el = canvas();
    if (hover) lit(hover).hot = false;
    hover = hit;
    if (hit) lit(hit).hot = true;
    if (el) el.style.cursor = !view ? '' : !hit ? 'default' : hit.g && hit.value == null ? 'grab' : 'pointer';
  }
  // 事件底下抓得到什麼。這種車沒有的把手，段位是 null，當成沒指到
  function reach(e) {
    if (!view || !hand() || e.target?.id !== 'world' || window.core90?.playing === false) return null;
    const hit = pick(e.clientX, e.clientY, e.pointerType && e.pointerType !== 'mouse'), stops = hit?.g && hand().stops(hit.g.bind);
    return hit?.g ? stops?.length > 1 ? {...hit, stops:[...stops].sort((a, b) => a.value - b.value)} : null : hit ?? null;
  }
  const still = e => { e.stopImmediatePropagation(); e.preventDefault(); };
  const ears = {
    pointerdown(e) {
      spent = false;
      const hit = e.button ? null : reach(e), touch = e.pointerType !== 'mouse';
      if (!hit) { if (view && e.target?.id === 'world') e.target.style.cursor = ''; return; }
      still(e);
      const h = {...hit, touch, x:e.clientX, y:e.clientY};
      hands.set(e.pointerId, h);
      if (!touch) glow(hit);
      if (h.b) press(h, true); else if (h.value == null) { take(h, h.x, h.y); e.target.style.cursor = 'grabbing'; }
      try { e.target.setPointerCapture(e.pointerId); } catch { /* 手指已經離開 */ }
    },
    pointermove(e) {
      const h = hands.get(e.pointerId);
      if (!h) {
        if (e.pointerType !== 'mouse' || e.buttons) return;
        const hit = reach(e);
        if (hit?.g !== hover?.g || hit?.b !== hover?.b || hit?.value !== hover?.value || !hit) glow(hit);
        return;
      }
      e.stopImmediatePropagation();
      if (h.over || h.b) return;
      if (!h.degs && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 6) take(h, h.x, h.y);   // 從刻度字拖出去，就當成抓著握把
      if (h.degs) drag(h, e.clientX, e.clientY);
    },
    pointerup:e => done(e, true), pointercancel:e => done(e), lostpointercapture:e => done(e),
    click(e) { if (spent) still(e); spent = false; },
    // 停在把手上滾一下動一段，往下滾就是往畫面下方拉。緊急要用拉的
    wheel(e) {
      const hit = hands.size ? null : reach(e), now = e.timeStamp;
      if (!hit?.g) return;
      still(e);
      if (roll.g !== hit.g || now - roll.at > 400) roll = {g:hit.g, sum:0, step:-1e3};
      roll.at = now; roll.sum += e.deltaY*(e.deltaMode ? 20 : 1);
      if (Math.abs(roll.sum) < 60 || now - roll.step < 90) return;
      const {g, stops, cab} = hit, at = lens(view, box()), j = nearest(stops, cab.value(g.bind, snap())), ends = [stops[j - 1] ?? stops[j], stops[j + 1] ?? stops[j]].map(s => at(cab.swing(g.part, hit.point, g.angle(s.value))));
      const dx = ends[1][0] - ends[0][0], dy = ends[1][1] - ends[0][1], way = Math.sign(roll.sum)*(Math.sign(Math.abs(dy) > .3*Math.abs(dx) ? dy : dx) || 1);
      roll.sum = 0; roll.step = now;
      const next = k => stops[j + k*way] && stops[j + k*way].tone !== 'eb';
      if (!next(1)) return;
      hand().take(g.bind);
      for (let k = 1; next(k) && k < 4 && nearest(stops, hand().pull(g.bind, stops[j + k*way].value)) === j; k++);   // 空檔黏得緊的，多拉幾段才離得開
      hand().drop(g.bind);
    },
  };
  function done(e, tap) {
    const h = hands.get(e.pointerId);
    if (!h) return;
    e.stopImmediatePropagation();
    if (tap) spent = true;
    release(h, tap);
    if (!h.touch) glow(reach(e));
    // 放開之後還有一個失去指標的事件要攔
    if (e.type === 'lostpointercapture') hands.delete(e.pointerId); else setTimeout(() => { if (hands.get(e.pointerId) === h) hands.delete(e.pointerId); });
  }
  if (!solo) for (const [type, fn] of Object.entries(ears)) addEventListener(type, e => { try { fn(e); } catch (err) { console.error('[drive-cab]', err); hands.delete(e.pointerId); } }, {capture:true, passive:false});
  addEventListener('pointerout', e => { if (hover && !e.relatedTarget && !hands.size) glow(null); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

  // 平轉的把手在沒有作用時指著哪裡：0 朝司機（裝在牆上的是朝下），正往右
  function bearing(cab, g) {
    const {hub, axis} = cab.moves[g.part], right = unit([1, 0, 0].map((v, j) => v - axis[0]*axis[j])), down = cross(right, axis), arm = cab.swing(g.part, near(cab, g)[1], g.angle(0)).map((v, j) => v - hub[j]);
    const along = a => a.reduce((sum, v, j) => sum + v*arm[j], 0);
    return Math.atan2(along(right), along(down))/RAD;
  }
  // 給外殼畫螢幕上的把手。seen：預設視線裡，握把從頭到尾都看得到。手輪轉不只一圈，不給角度
  function inventory(cab = now, width = innerWidth, height = innerHeight) {
    if (!cab) return [];
    const eye = new T.PerspectiveCamera(50, width/height, .01, 9);
    gaze(cab, eye, 0);
    const at = lens({cab, eye, height:0}, {width, height}), clear = (g, p) => { const [x, y, depth] = at(p), r = g.r*at.zoom/depth; return x > r && x < width - r && y > r && y < height - r && !cab.hidden(cab.spec.eye, p); };
    const degs = (g, list, way) => g.grip === 'wheel' ? null : g.kind === 'tilt' ? list : list.map((_, j) => Math.round(bearing(cab, g) + g.angle([0, 1, 1.2][j]*way) - g.angle(0)));
    return cab.grips.filter((g, j, all) => all.findIndex(o => o.bind === g.bind) === j).map(g => ({
      bind:g.bind, type:g.type, kind:g.kind, grip:g.grip, color:'#' + g.color.toString(16).padStart(6, '0'), marks:g.marks, deg:degs(g, g.deg, 1), brake:degs(g, g.brake, -1),
      side:g.ends[0][0][0] < cab.spec.eye[0] ? 'L' : 'R', seen:places(cab, g).every(p => clear(g, p)),
    }));
  }

  // 現在這個視線裡看得到的錶、燈、鈕、螢幕與把手：[{kind, bind, text, x, y, r}]，位置是這一頁的像素
  function parts() {
    if (!view) return [];
    const {cab} = view, sides = box(), at = lens(view, sides);
    const put = (p, r, o) => {
      const [x, y, far] = at(p), size = r*at.zoom/far;
      return far > 0 && x > sides.left + size && x < sides.right - size && y > sides.top + size && y < sides.bottom - size && !cab.hidden(cab.spec.eye, p) ? [{...o, x, y, r:size}] : [];
    };
    return [...cab.grips.flatMap(g => put(cab.swing(g.part, blend(...g.ends[0], .5), cab.moves[g.part].now), g.r, {kind:'grip', bind:g.bind, text:''})), ...cab.names.flatMap(({at:p, r, ...o}) => put(p, r, o))];
  }

  // 進出隧道的漸變：跟窗外用同一個遮蔽值，高鐵過洞口太快時最快也要 0.8 秒。跳站、換車就直接到位
  let depth = null, deepAt = 0;
  function sink(trip, s, dt) {
    const to = trip.light47 ?? +!!trip.underground, step = depth === null || Math.abs(s - deepAt) > 40 ? 1 : dt/.8;
    deepAt = s;
    return depth = Math.min((depth ?? to) + step, Math.max((depth ?? to) - step, to));
  }
  const riding = state => !!now && state.view === 'pano' && !state.rear90;
  function draw(scene, trip, state) {
    const mine = riding(state);
    if (!mine) {
      now?.group.removeFromParent();
      if (!now || state.rear90) restore(scene);
    } else { strip(scene); wear(scene); }
    if (mine !== on) { on = mine; rewet(); }
    if (hands.size && (!mine || window.core90?.playing === false)) letGo();
    if (!mine) { depth = null; if (view) { view = null; glow(null); } return; }
    const time = performance.now(), dt = Math.min(.1, (time - stamp)/1000), light = daylight(state, trip.length, sink(trip, state.s, dt));
    stamp = time;
    seat(now, scene, trip.style?.eye ?? 2.59);
    shine(scene, light);
    if (window.RideGlass) window.RideGlass.wiper = [0, .35, 1][fed?.wiper];   // 雨刷照玩家的檔位；沒給就照雨量
    now.tick(fed ? tidy(fed) : tidy({v:state.v/3.6, t:state.t, doors:state.door > .01 ? 'open' : 'closed', toStop:trip.length - state.s, leg:{to:trip.b?.name}}), dt, light);
  }
  function aim(world, state) {
    const ride = rides.get(world);
    if (!ride || !riding(state)) return;
    const {eye, trip} = ride, was = eye.position.clone();
    world.quaternion.multiply(eye.quaternion.clone().invert());
    eye.aspect = state.aspect;
    gaze(now, eye, trip.style?.eye ?? 2.59, state);
    const go = sway();
    eye.position.z += go.z;
    was.subVectors(eye.position, was);
    world.rotateY(go.yaw); world.rotateX(go.pitch); world.rotateZ(go.roll);
    world.translateX(was.x + go.x); world.translateY(was.y + go.y); world.translateZ(was.z);
    world.quaternion.multiply(eye.quaternion);
    world.fov = eye.fov; world.updateProjectionMatrix();
    view = {cab:now, eye, height:trip.style?.eye ?? 2.59};
  }
  // 自己出錯就換回車包原本的，不要拖垮整頁
  const guard = fn => (...args) => { try { return fn(...args); } catch (e) { console.error('[drive-cab]', e); now?.dispose(); now = null; } };
  const safeDraw = guard(draw), safeAim = guard(aim);

  const cast = window.RailCrowd135, tail = window.tail90;
  if (cast && tail) {
    // 靠窗模組包過一層，其他方法都在原型上，所以用繼承、不用展開
    window.RailCrowd135 = Object.create(cast, {install:{enumerable:true, configurable:true, writable:true, value(three, trip, outside, inside, world, eye, ...rest) {
      letGo();
      const frame = cast.install(three, trip, outside, inside, world, eye, ...rest);
      rides.set(world, {eye, trip});
      if (now) strip(inside);
      return state => { frame?.(state); safeDraw(inside, trip, state); };   // 車包在畫之前最後呼叫這裡
    }}});
    const {light, cab} = tail;
    tail.light = function(lamp, world, tangent, exposure, state) { safeAim(world, state); return light.apply(this, arguments); };
    tail.cab = function(state) { return riding(state) ? {...cab.call(this, state), view:'drive'} : cab.call(this, state); };   // 原本的駕駛室這格不用算
  }

  /** rough：這種車晃得多厲害，1 是一般電聯車 */
  async function use(id, ride = 1) {
    rough = ride;
    const mine = ++turn, next = id == null ? null : await make(id).catch(e => console.error('[drive-cab]', id, e));
    if (mine !== turn) { next?.dispose(); return false; }
    if (id != null && !next) console.warn('[drive-cab] 沒有這個駕駛室，用車包原本的：' + id);
    letGo();
    view = hover = null;
    now?.dispose();
    now = next;
    on = null;           // 下一格當成剛換上，玻璃重新認
    return !!next;
  }

  window.DriveCab = {
    add(list) { Object.assign(specs, list); },
    use, make, daylight, shine, seat, gaze, tidy, bump, lift, hands:inventory, parts,
    set(snap) { fed = snap; },
    reach(cab, eye, height) { view = {cab, eye, height}; },   // 預覽頁自己畫駕駛室時，告訴這裡是哪一間、哪一台相機
    async list() { await files; return Object.keys(specs); },
    get now() { return now; },
    get fed() { return fed; },
    get holding() { return holding; },
  };
})();
