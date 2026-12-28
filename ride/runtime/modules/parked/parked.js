// 停在側線上的車：機車、柴聯車、電聯車與貨車。擺在哪裡看 sites.js（scripts/build_ride_parked.mjs 產生）。
// 車身跟行駛中的列車同一份（outside/forms）、同一套車殼材質（skin.mjs）；沒有現成車身的與貨車是同一個資料夾的 .bin。
// 車輪一定落在場景裡真的有畫的股道上；那一段沒有畫股道，車就不出現。
;(() => {
  'use strict';
  const base = document.currentScript.src, { sites: SITES = [], pool: POOL = [], forms: FORMS = {} } = globalThis.rideParked || {};
  const coarse = matchMedia('(pointer:coarse)').matches, MOST = coarse ? 7 : 16, SIDE = coarse ? 45 : 80, OFF = 2;
  const FINE = coarse ? 0 : 42, MID = coarse ? 32 : 75;   // 幾公尺內用細的車身、有零件的轉向架
  const BOARD = [10, 10, 208, 84].map(v => v / 1024), FLANK = [242, 10, 210, 84].map(v => v / 1024); // 號碼在貼圖上的位置：左、上、寬、高
  // 每一款：平常有多舊（0 到 1）、流下來的灰（顏色與濃度）、隨機的號碼從幾號到幾號
  const LOOK = { e200: { old: .24 }, e1000: { old: .2 }, e500: { old: .05 }, r200: { old: .06, no: ['R', 201, 234] }, r180: { old: .26, no: ['R', 181, 190] }, r150: { old: .28, no: ['R', 151, 175] }, r100: { old: .28, no: ['R', 101, 139] }, r20: { old: .32, no: ['R', 21, 72] }, dhl100: { old: .3 }, dr1000: { old: .16 }, dr3100: { old: .14 }, emu400: { old: .4 }, emu500: { old: .14 }, emu800: { old: .1 }, emu900: { old: .05 },
    ch35: { old: .42, dust: [.36, .355, .33, .6], no: ['P35CH', 2501, 2560], ink: '#2b2a28' }, bh35: { old: .3, dust: [.23, .225, .205, .42], no: ['P35BH', 1001, 1060] }, c35: { old: .26, no: ['35C', 23001, 23060] }, f35: { old: .42, no: ['35F', 20001, 20180], flat: true }, ck3: { old: .26, no: ['3CK', 1501, 1600] } };
  const S = { on: true, scenes: 0, placed: [], missed: [], errors: [], tris: 0 };
  let T = null, skin = null, bogie = null, form = null, group = null, live = null;

  // ── 模型：每款一份細的、一份簡的 ──
  const packs = new Map(), cars = c => { const [name, no] = c.split('#'); return { id: name.replace(/[*<]/g, ''), old: name.includes('*'), back: name.includes('<'), no }; };
  function pack(id) { if (!packs.has(id)) packs.set(id, (FORMS[id] ? body(id) : read(id)).catch(e => { packs.delete(id); throw e; })); return packs.get(id); }
  function shell(P, N, C, F, L, uv) {
    const g = new T.BufferGeometry(), set = (k, a, n, u) => g.setAttribute(k, new T.BufferAttribute(a, n, u)); set('spot', P, 4); g.setAttribute('position', g.attributes.spot); set('face', N, 4, true); set('tint', C, 4, true); if (uv) set('uv28', uv, 2, true);
    g.setIndex(new T.BufferAttribute(F, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 2, 0), L / 2 + 2.4); return g;
  }
  async function body(id) {
    form ||= await import(new URL('../../../tra/runtime/modules/outside/form-data.mjs', base)); const [file, kind] = FORMS[id], data = await form.loadForm(file), k = data.kinds[kind], roof = 4.06 / data.step;
    const make = ({ P, N, C, F }) => { P = P.slice(); for (let i = 1; i < P.length; i += 4) if (P[i] > roof) P[i] = roof + (P[i] - roof) * .2; return shell(P, N, C, P.length < 262144 ? Uint16Array.from(F) : F, k.L * 2); }, far = make(k.lods.at(-1)); // 停著的車集電弓是降下來的：高出車頂的往下壓平
    return { id, L: k.L * 2, width: k.width, roof: Math.min(4.06, k.prof.at(-1)[0]), gear: k.gear, trucks: k.gear.z, glass: [k.cy, k.ch / 2], shells: [FINE ? make(k.lods[0]) : far, far] };
  }
  async function read(id) {
    const res = await fetch(new URL(id + '.bin', base)); if (!res.ok) throw Error(id + ' ' + res.status);
    let buf = await res.arrayBuffer(); const m = new Uint8Array(buf, 0, 2); // 有些伺服器會先幫忙解開
    if (m[0] === 31 && m[1] === 139) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), cut = (i, A) => new A(buf, 4 + n + h.parts[i][0], h.parts[i][1] / A.BYTES_PER_ELEMENT);
    const [P, N, C, uv, F] = [cut(0, Int16Array), cut(1, Int8Array), cut(2, Uint8Array), cut(3, Uint16Array), cut(4, h.wide ? Uint32Array : Uint16Array)], far = shell(P, N, C, F.subarray(0, h.base), h.L, uv); let map = null;
    if (h.map) { map = new T.Texture(await createImageBitmap(new Blob([cut(5, Uint8Array)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); map.flipY = false; map.anisotropy = 8; map.needsUpdate = true; }
    return { id, L: h.L, width: h.width, roof: Math.min(4.06, h.height), gear: h.gear, trucks: h.gear?.z || h.trucks, glass: h.glass || [2.4, .4], map, shells: [FINE ? shell(P, N, C, F, h.L, uv) : far, far] };
  }
  // 轉向架連輪對併成一塊。0 是有零件的，1 是簡化的，2 是遠看的幾個方塊
  function truck({ R, axle, rail, three }, level) {
    const k = R / .42, long = three ? 1.42 : 1, at = three ? [1, 0, -1] : [1, -1], bag = { p: [], n: [], c: [] }, put = (g, m, color) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); bag.p.push(...g.attributes.position.array); bag.n.push(...g.attributes.normal.array); if (color) for (let i = 0; i < g.attributes.position.count; i++) bag.c.push(...color); else bag.c.push(...g.attributes.color.array); }, M = () => new T.Matrix4();
    if (level < 2) { const g = bogie.bogieParts(T, { wheel: .84, axle: axle / k / long, rail: rail / k }, level > 0); put(g.body, M().makeScale(k, k, k * long)); for (const a of at) put(g.set.clone(), M().makeScale(k, k, k).setPosition(0, R, a * axle / 2)); }
    else { const dark = [.028, .025, .022], box = (x, y, z, w, h, d) => put(new T.BoxGeometry(w, h, d), M().makeTranslation(x, y, z), dark); for (const s of [1, -1]) { box(s * (rail / 2 + .27), R + .24, 0, .18, .3, axle + .9); for (const a of at) { box(s * (rail / 2 + .29), R, a * axle / 2, .2, .3, .3); put(new T.CylinderGeometry(R, R, .11, 10), M().makeRotationZ(Math.PI / 2).setPosition(s * rail / 2, R, a * axle / 2), [.07, .06, .052]); } } box(0, R + .16, 0, rail + .5, .3, .6); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(bag.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(bag.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(bag.c, 3)); return g;
  }

  // ── 材質 ──
  const tex = c => { const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t; }, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  // 機車的號碼：貼圖上原本的換成 no。上半是號碼燈箱，下半是車側
  function plate(k, no) {
    const [c, g] = canvas(256, 192), q = k.map.image; g.drawImage(q, ...BOARD.map(v => v * q.width), 0, 0, 256, 96); g.drawImage(q, ...FLANK.map(v => v * q.width), 0, 96, 256, 96);
    g.fillStyle = '#0b0e10'; g.fillRect(14, 12, 228, 72); const [r, v, b] = g.getImageData(8, 104, 1, 1).data; g.fillStyle = `rgb(${r},${v},${b})`; g.fillRect(4, 100, 248, 88);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4f4ee'; g.font = '700 64px Helvetica,Arial,sans-serif'; g.fillText(no, 128, 50, 216); g.fillStyle = '#f3f0e6'; g.font = '600 62px Helvetica,Arial,sans-serif'; g.fillText(no, 128, 146, 236); return tex(c);
  }
  // 貨車的代號與號碼：噴漆的字
  function stencil(kind, no, { ink = '#d9d8d0', flat }) {
    const [c, g] = canvas(256, flat ? 64 : 128); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${flat ? 40 : 44}px Helvetica,Arial,sans-serif`; if (flat) g.fillText(kind + ' ' + no, 128, 33, 236); else { g.fillText(kind, 128, 34, 200); g.font = '700 62px Helvetica,Arial,sans-serif'; g.fillText(no, 128, 92, 220); } return tex(c);
  }
  function paint(L, k, no) { // 同一款同一號共用；沒有貼圖的全部共用一份
    const look = LOOK[k.id] || {}, key = k.map ? k.id + (no || '') : look.no ? k.id + no : ''; if (L.mats.has(key)) return L.mats.get(key);
    const map = k.map || look.no && stencil(look.no[0], no, look), sign = k.map && no && plate(k, no), m = new T.ShaderMaterial({ vertexShader: skin.vertexShader, fragmentShader: skin.fragmentShader, side: T.DoubleSide, defines: { ...map && { MAP29: 1 }, ...sign && { SIGN29: 1 }, ...coarse && { SPARE9: 1 }, TREE9: coarse ? '.85' : 'mix(.55+.6*n90(g*.9),.85,k)' },
      uniforms: { ...L.U, self29: { value: null }, dust29: { value: null }, ...map && { map29: { value: map } }, ...sign && { sign29: { value: sign }, board29: { value: [BOARD, FLANK].map(v => new T.Vector4(...v)) } } } });
    m.addEventListener('dispose', () => { if (map !== k.map) map?.dispose(); sign?.dispose?.(); }); L.mats.set(key, m); return m;
  }
  const uniforms = () => { const v3 = () => ({ value: new T.Vector3() }), n = v => ({ value: v }); return { sunDir90: { value: new T.Vector3(0, 1, 0) }, sunCol90: v3(), hemiSky90: v3(), hemiLand90: v3(), haze90: v3(), mist90: n(0), wet90: n(0), rain90: n(0), clock90: n(0), run90: n(0), step29: n(.0005), weather: { value: new T.Vector4(0, 0, 0, 1) } }; };
  // 跟場景同一組日光、天光、霧與雨
  function light(L, scene) {
    const { U } = L, hemi = L.hemi ||= scene.children.find(o => o.isHemisphereLight), sun = L.sun ||= scene.children.find(o => o.isDirectionalLight), put = (u, c, k) => u.value.set(c.r * k, c.g * k, c.b * k), look = window.RideEnv?.look, clamp = v => Math.min(1, Math.max(0, v || 0));
    if (hemi) { put(U.hemiSky90, hemi.color, hemi.intensity); put(U.hemiLand90, hemi.groundColor, hemi.intensity); } if (sun) { put(U.sunCol90, sun.color, sun.intensity); U.sunDir90.value.subVectors(sun.position, sun.target.position).normalize(); } if (scene.fog) { put(U.haze90, scene.fog.color, 1); U.mist90.value = scene.fog.density || 0; }
    U.rain90.value = clamp(look?.rain * 1.4); U.wet90.value = clamp(look?.rain * 2.2); U.weather.value.z = clamp(((look?.N ?? 0) - .2) / .4); U.clock90.value = performance.now() / 1000 % 600; L.metal.roughness = .66 - .34 * U.wet90.value;
  }

  // ── 位置 ──
  const roll = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
  const day = () => new Date(Date.now() + 288e5).toISOString().slice(0, 10); // 隨機擺的車每天換一批
  function rails(trip, s) { // 這個里程上每股鋼軌：場景座標與高度
    const c = trip.style.crossSection(s), out = [], add = (x, z, y) => out.push({ x, y, z });
    for (const n of trip.style.neighbors(s, c) || []) if (n.type.gauge === 1067 || n.type.gauge == null) add(n.x, n.z, n.y);
    for (const n of trip.yardRails1221?.(s, c) || []) add(c.x + n.delta * c.cs, c.z - n.delta * c.sn, c.y + (n.rise || 0));
    return out;
  }
  function finder(trip) { // 世界座標 → 本線里程
    const o = trip.position(0), n = Math.ceil((trip.length + 700) / 20), P = Array.from({ length: n + 1 }, (_, i) => { const s = -350 + (trip.length + 700) * i / n, p = trip.position(s); return p && [s, p[0], p[1]]; }).filter(Boolean);
    const near = ([e, u]) => { let b = null, d = Infinity; for (const p of P) { const q = Math.hypot(p[1] - e, p[2] - u); if (q < d) { d = q; b = p; } } return b && { s: b[0], d }; };
    return { near, at(q) {
      let { s, d } = near(q); for (let h = 8; h > .2; h /= 2) for (const t of [s - h, s + h]) { const p = trip.position(t), v = p ? Math.hypot(p[0] - q[0], p[1] - q[1]) : Infinity; if (v < d) { d = v; s = t; } }
      if (d < 3.4) return null; const x = q[0] - o[0], z = o[1] - q[1]; let b = null, w = OFF; for (const r of rails(trip, s)) { const v = Math.hypot(r.x - x, r.z - z); if (v < w) { w = v; b = r; } } return b;
    } };
  }
  // 沿折線走 t 公尺的那一點
  function along(line, t) { for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], l = Math.hypot(c - a, d - b); if (t <= l || i === line.length - 1) return [a + (c - a) * t / l, b + (d - b) * t / l]; t -= l; } }
  const long = line => line.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);

  // 一處要停哪些車：查得到的照寫好的，其餘每天從名單裡抽一組，也可能是空的；同一站的不同股道不抽一樣的。貨列的 fill 那一節重複到股道停滿
  const draws = new Map(), town = q => q.id.replace(/\d+$/, '');
  function draw(q) {
    const key = q.id + day(); if (draws.has(key)) return draws.get(key); const r = roll(key), had = SITES.slice(0, SITES.indexOf(q)).filter(o => !o.cars && town(o) === town(q)).map(draw); let p = null; r();
    if (r() >= (q.idle ?? .22)) { const fit = POOL.filter(p => p.need <= q.long && (!p.wire || q.wire) && !had.some(h => h && (h === p || p.fill && h.fill?.[0] === p.fill[0]))), odds = p => p.odds * (p.fill ? q.freight ?? 1 : 1); let v = r() * fit.reduce((a, p) => a + odds(p), 0); p = fit.find(p => (v -= odds(p)) <= 0) || fit.at(-1) || null; }
    draws.set(key, p); return p;
  }
  function cast(q) {
    if (q.cars) return q.cars; const p = draw(q); if (!p) return []; if (!p.fill) return p.cars;
    const n = Math.min(p.most, Math.floor((q.long - p.need) / p.each) + p.fill.length); return p.cars.flatMap(c => c === '+' ? Array.from({ length: n }, (_, i) => p.fill[i % p.fill.length]) : c);
  }

  async function mount(scene, trip, alive) {
    drop(); if (!SITES.length) return; const f = finder(trip), list = [];
    for (const q of SITES) { const m = along(q.line, long(q.line) / 2), n = f.near(m); if (n && n.d < SIDE + 60 && n.s > -340 && n.s < trip.length + 340) list.push({ q, d: n.d, end: +(n.s > trip.length / 2) }); }
    if (!list.length) return;
    await new Promise(r => setTimeout(r, 1800)); if (!alive()) return; // 先讓近處的場景載完
    T ||= await import(new URL('three.js', document.baseURI)); skin ||= await import(new URL('skin.mjs', base)); bogie ||= await import(new URL('../../../tra/runtime/modules/outside/bogie.mjs', base)); if (!alive()) return;
    const box = group = new T.Group(), L = live = { U: uniforms(), mats: new Map(), metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: .66, metalness: .3 }), cars: [], gears: new Map(), box, eye: null }; box.name = 'parked'; let count = 0; const used = [0, 0];   // 起站與終站兩頭不會同時看到，各算各的上限
    fill: for (const { q, end } of list.sort((a, b) => !a.q.cars - !b.q.cars || a.d - b.d)) {
      let t = q.from || 0; const r = roll(q.id + day() + '號'); r();
      const all = cast(q), row = []; for (const c of all) {
        const { id, back } = cars(c), k = await pack(id); if (!alive() || group !== box) return;
        const link = k.gear ? .55 : .48, mid = t + k.L / 2 + link, [za, zb] = [Math.max(...k.trucks), Math.min(...k.trucks)], turn = back ? -1 : 1; t += k.L + link * 2; if (t > q.long + .2) break; // 貨車的車鉤要接在一起
        const a = f.at(along(q.line, mid + za * turn)), b = f.at(along(q.line, mid + zb * turn)), gap = a && b ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : 0;
        if (Math.abs(gap - (za - zb)) > .6) S.missed.push([q.id, id, +gap.toFixed(1)]); else row.push({ c, k, a, b, za, zb });
      }
      if (/^(emu|dr3100)/.test(all[0]) && (row.length < all.length || used[end] + all.length > MOST)) continue; // 固定編組整組放得下才出現，不留半截
      for (const { c, k, a, b, za, zb } of row) {
        if (used[end] >= MOST) continue fill; const { id, old, no } = cars(c);
        const look = LOOK[id.split('-')[0]] || {}, name = no || look.no && (k.map ? look.no[0] : '') + (look.no[1] + Math.floor(r() * (look.no[2] - look.no[1] + 1))), mesh = new T.Mesh(k.shells[1], paint(L, k, name)), w = -zb / (za - zb), dir = new T.Vector3(a.x - b.x, a.y - b.y, a.z - b.z).normalize(), right = new T.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);
        mesh.matrix.makeBasis(right, up, dir).setPosition(b.x + (a.x - b.x) * w, b.y + (a.y - b.y) * w, b.z + (a.z - b.z) * w); mesh.matrixAutoUpdate = false; used[end]++; mesh.name = '停放 ' + id;
        const self = new T.Vector4(old ? 1 : (look.old || .12) * (.75 + .5 * r()), ++count, k.glass[0], k.glass[1]), dust = new T.Vector4(...look.dust || [0, 0, 0, 0]), u = mesh.material.uniforms;
        mesh.onBeforeRender = () => { u.self29.value = self; u.dust29.value = dust; mesh.material.uniformsNeedUpdate = true; }; u.self29.value ||= self; u.dust29.value ||= dust;
        box.add(mesh); L.cars.push({ mesh, k, at: new T.Vector3().setFromMatrixPosition(mesh.matrix), rust: self.x, level: -1 }); S.placed.push([q.id, c, +mesh.matrix.elements[12].toFixed(1), +mesh.matrix.elements[13].toFixed(2), +mesh.matrix.elements[14].toFixed(1)]); if (S.placed.length > 60) S.placed.shift();
        await new Promise(requestAnimationFrame); if (!alive() || group !== box) return; // 一格做一輛，不卡住畫面
      }
    }
    if (!count) return; ground(L); light(L, scene); if (window.ready90) await ready90.wait(box, { scene }); if (alive() && group === box) scene.add(box);
  }
  // 影子用簡化的車廂投，車底另外壓一層暗
  function ground(L) {
    const n = L.cars.length, m = new T.Matrix4(), s = new T.Vector3(), inst = (g, a) => { const o = new T.InstancedMesh(g, a, n); o.frustumCulled = false; L.box.add(o); return o; };
    const cast = inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), flat = new T.PlaneGeometry(1, 1); cast.castShadow = !coarse; cast.renderOrder = -4; cast.onBeforeRender = (r, scene, cam) => { L.eye = cam; light(L, scene); }; flat.rotateX(-Math.PI / 2);
    const under = inst(flat, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;void main(){float a=(1.-smoothstep(.34,1.,abs(q.x)))*(1.-smoothstep(.95,1.,abs(q.y)));gl_FragColor=vec4(0.,0.,0.,a*.78);}' })); under.renderOrder = 2;
    for (const [i, { mesh, k }] of L.cars.entries()) { cast.setMatrixAt(i, m.copy(mesh.matrix).multiply(new T.Matrix4().makeTranslation(0, (k.roof + .7) / 2, 0)).scale(s.set(k.width - .1, k.roof - .7, k.L))); under.setMatrixAt(i, m.copy(mesh.matrix).multiply(new T.Matrix4().makeTranslation(0, -.13, 0)).scale(s.set(k.width * 1.7, 1, k.L))); }
    for (const c of L.cars) if (c.k.gear) { const g = c.k.gear, key = [g.R, g.axle, g.rail, !!g.three].join(); c.gear = L.gears.get(key) || L.gears.set(key, [0, 1, 2].map(v => { if (!FINE && !v) return null; const o = inst(truck(g, v), L.metal); o.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(n * 32), 16); o.receiveShadow = !coarse; o.name = '停放車轉向架'; o.setColorAt(0, new T.Color(1, 1, 1)); o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 6), 3); return o; })).get(key); }
    level(L, null);
  }
  // 近的用細的車身與轉向架，遠的用簡的
  function level(L, eye) {
    let change = false; for (const c of L.cars) { const d = eye ? Math.max(0, c.at.distanceTo(eye) - c.k.L / 2) : 0, v = d < FINE - (c.level === 0 ? 0 : 4) ? 0 : d < MID ? 1 : 2; if (v !== c.level) { c.level = v; change = true; } } if (!change) return;
    const m = new T.Matrix4(), hue = new T.Color(); S.tris = 0; for (const set of L.gears.values()) for (const o of set) if (o) o.count = 0;
    for (const c of L.cars) { c.mesh.geometry = c.k.shells[c.level ? 1 : 0]; S.tris += c.mesh.geometry.index.count / 3; const o = c.gear?.[!FINE && !c.level ? 1 : c.level]; if (o) for (const z of c.k.gear.z) { hue.setRGB(1 + .1 * c.rust, 1 - .22 * c.rust, 1 - .5 * c.rust); o.setMatrixAt(o.count, m.copy(c.mesh.matrix).multiply(new T.Matrix4().makeTranslation(0, 0, z))); o.setColorAt(o.count++, hue); S.tris += o.geometry.attributes.position.count / 3; } }
    for (const set of L.gears.values()) for (const o of set) if (o) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }
  }
  function drop() {
    const L = live; group?.removeFromParent(); group = live = null; if (!L) return; for (const m of L.mats.values()) m.dispose(); L.metal.dispose(); L.box.traverse(o => { if (o.isInstancedMesh) { o.geometry.dispose(); if (o.material !== L.metal) o.material.dispose(); o.dispose(); } });
  }

  let last = null, tick = 0;
  function watch() {
    requestAnimationFrame(watch); const c = window.core90, scene = window.lean90?.scene; if (live?.eye && ++tick % 6 === 0) level(live, live.eye.position);
    if (!S.on || !scene || scene === last || !c?.trip?.position || c.changing) return; last = scene; S.scenes++;
    mount(scene, c.trip, () => S.on && window.lean90.scene === scene).catch(e => { S.errors.push(String(e?.message || e)); console.warn('[停放車]', e); });
  }
  watch(); window.RideParked = { state: S, get group() { return group; } };
})();
