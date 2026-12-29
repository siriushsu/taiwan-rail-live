// 設計頁的駕駛室：開列車用的那一間直接搬來看，儀表跟把手照一小段示範行駛在動。跟列車共用一張畫布，點到「駕駛室」那一頁才載入。
// 長什麼樣在 ride/runtime/modules/drive/cabs/own.js，有哪些可以挑在 rail-3d/train-spec.js 的 CAB。
import * as T from './rail-3d/vendor/three.module.js';

const { min, max, abs, sin, cos, PI } = Math, clamp = (v, a, b) => min(b, max(a, v)), RAD = PI / 180, H = 2.59;   // H：眼睛離軌面，車外的地面照這個高度
let kit = null;
/** 載入駕駛室套件。DriveCabSolo：只拿來看，不載現成車款的駕駛室，也不接把手 */
const load = () => kit ??= (async () => {
  window.DriveCabSolo = T;
  for (const f of ['cab-parts.js', 'cab-kit.js']) await new Promise((done, fail) => {
    const tag = document.createElement('script'); tag.src = new URL(`./ride/runtime/modules/drive/${f}`, import.meta.url).href; tag.onload = done; tag.onerror = () => { tag.remove(); fail(Error('載不到 ' + f)); }; document.head.append(tag);
  });
  return window.DriveCab;
})().catch(e => { kit = null; throw e; });

// ── 車外：一段直的電化路線，一直往後退 ──
function outside() {
  const world = new T.Scene(), flow = new T.Group(), SPAN = 90, mats = {}, mat = (name, day, night, more = {}) => (mats[name] = { m: new T.MeshBasicMaterial({ color: day, ...more }), day, night }).m;
  const box = (g, m, w, h, d, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const many = (geo, m, list) => { const o = new T.InstancedMesh(geo, m, list.length), t = new T.Matrix4(), q = new T.Quaternion(); list.forEach(([x, y, z, k = 1, j = k], i) => o.setMatrixAt(i, t.compose(new T.Vector3(x, y, z), q, new T.Vector3(k, j, k)))); o.frustumCulled = false; flow.add(o); return o; };
  const land = mat('land', '#7C9A63', '#1A231E'), steel = mat('steel', '#8D969C', '#3A4147'), tie = mat('tie', '#77716A', '#2B2A28', { transparent: true });
  box(world, land, 1400, .1, 1800, 0, -.75, -800); box(world, mat('bed', '#8F8980', '#2C2B2A'), 5, .5, 1800, 0, -.4, -800); for (const x of [-.53, .53]) box(world, mat('rail' + x, '#C4C0B8', '#62666A'), .07, .17, 1800, x, -.08, -800);
  box(world, mat('wire', '#4A4F53', '#22272B'), .03, .03, 1500, 0, 5.1, -750);
  many(new T.BoxGeometry(2.2, .12, .24), tie, Array.from({ length: 240 }, (_, i) => [0, -.15, 8 - i * .75])); const bars = Array.from({ length: 18 }, (_, i) => -25 - i * 45); many(new T.BoxGeometry(.25, 7, .25), steel, bars.map(z => [-2.9, 3.2, z])); many(new T.BoxGeometry(3.2, .1, .1), steel, bars.map(z => [-1.4, 5.8, z]));
  const rnd = i => { const v = sin(i * 127.1) * 43758.5; return v - Math.floor(v); }, wood = Array.from({ length: 26 }, (_, i) => [(rnd(i) > .5 ? 1 : -1) * (12 + rnd(i + 50) * 60), rnd(i + 90) * SPAN, 1.1 + rnd(i + 7) * 1.5]), rows = [0, 1, 2, 3, 4, 5, 6].flatMap(k => wood.map(([x, z, s]) => [x, 0, 10 - z - k * SPAN, s]));
  many(new T.IcosahedronGeometry(1.5, 1), mat('leaf', '#5D8050', '#141C18'), rows.map(([x, , z, s]) => [x, s * 1.9, z, s])); many(new T.CylinderGeometry(.16, .22, 1.6, 6), mat('trunk', '#6B5644', '#16130F'), rows.map(([x, , z, s]) => [x, s * .4 - .3, z, s]));
  // 遠山
  const hill = (color, dark, z, h, seed) => { const s = new T.Shape(); s.moveTo(-900, -20); for (let x = -900; x <= 900; x += 20) s.lineTo(x, h * (.5 + .3 * sin(x * .008 + seed) + .2 * sin(x * .021 + seed * 3))); s.lineTo(900, -20); const o = new T.Mesh(new T.ShapeGeometry(s), mat('hill' + z, color, dark, { fog: false })); o.position.set(0, -1, z); world.add(o); }; hill('#A9BFC4', '#141C26', -900, 74, 1); hill('#8FAA9A', '#121A20', -760, 40, 4);
  world.add(flow); world.fog = new T.Fog('#C3DAE6', 90, 800); world.background = new T.Color();
  let dark = null;
  return { world, step(s, v, night) {
    flow.position.z = s % 45; tie.opacity = clamp(1.15 - v / 12, .3, 1); if (night === dark) return; dark = night; for (const { m, day, night: n } of Object.values(mats)) m.color.set(night ? n : day); world.background.set(night ? '#101827' : '#A9CDE6'); world.fog.color.set(night ? '#101827' : '#C3DAE6');
  }, dispose() { world.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } };
}

// ── 示範行駛：出站加速、巡航、煞停、開門，一趟 46 秒 ──
function drill(t, { vmax, notches: { power: P, brake: B }, control }) {
  const top = vmax * .72, u = t % 46, up = u < 16, cruise = u >= 16 && u < 24, down = u >= 24 && u < 40, v = up ? top * (1 - (1 - u / 16) ** 1.6) : cruise ? top : down ? top * ((40 - u) / 16) ** .9 : 0;
  const p = up ? (u < 13 ? 1 : .6) : cruise ? (control === 'speedset' ? .4 : .2) : 0, b = down ? (u < 37 ? .57 : .3) : u >= 40 ? .3 : 0, n = Math.round(p * P), m = Math.round(b * B);
  return { t, v: v / 3.6, a: up ? .6 : down ? -.7 : 0, toStop: max(0, (40 - u) * v * .16), late: 8, doors: u > 41 && u < 45 ? 'open' : 'closed', leg: { to: '臺北' }, input: { power: p, brake: b, emergency: false, reverser: 1, holdKmh: control === 'speedset' && !down && u < 40 ? Math.round(top / 5) * 5 : null, independent: 0 },
    notch: { power: n, brake: m, label: m ? 'B' + m : n ? 'P' + n : 'N' }, pressure: { main: 842, pipe: 500 - 160 * b, cylinder: 380 * b }, amps: p * 300 - b * 220 * (v > 5), forces: { traction: p * 90, electric: b * 60 }, limit: { now: Math.round(vmax * .85 / 5) * 5, next: { kmh: 60, dist: 640 } }, safety: { allowKmh: Math.round(vmax * .85 / 5) * 5, targetKmh: 60, targetDist: 640, lamps: {} }, signal: { aspect: down ? 'yellow' : 'green', kmh: 60, dist: 640 } };
}

/** 一間擺好燈光的駕駛室：裡外兩個場景、兩台相機 */
function set(kit, cab, land) {
  const inside = new T.Scene(), hemi = new T.HemisphereLight(), sun = new T.DirectionalLight(), soft = new T.DirectionalLight(), eye = new T.PerspectiveCamera(60, 1.5, .018, 100), far = new T.PerspectiveCamera(60, 1.5, .1, 2000); inside.add(hemi, sun, soft); kit.seat(cab, inside, H);
  return { cab, eye, far, draw(r, night, look, snap, dt, s) {
    const light = kit.daylight({ s: 1e3, night: +night, twilight: 0, rain: 0 }, 1e4, 0); kit.shine(inside, light); if (night) { hemi.intensity *= .38; sun.intensity *= .25; soft.intensity *= .3; }
    cab.tick(kit.tidy(snap), dt, light); land.step(s, snap.v, night); look(eye); far.position.set(eye.position.x, H + eye.position.y, eye.position.z); far.quaternion.copy(eye.quaternion); far.fov = eye.fov; far.aspect = eye.aspect; far.updateProjectionMatrix();
    const tone = r.toneMapping, shadow = r.shadowMap.enabled; r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = false; r.autoClear = false; r.clear(); r.render(land.world, far); r.clearDepth(); r.render(inside, eye); r.autoClear = true; r.toneMapping = tone; r.shadowMap.enabled = shadow;
  } };
}

/** 設計頁用的駕駛室。main、tiny：大畫面跟小圖的繪圖器 */
export async function createCabin(main, tiny) {
  const kit = await load(), land = outside(), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let now = null, id = '', asked = 0, t = 11, s = 0, last = 0;
  const want = { yaw: 0, pitch: 0, zoom: 1, whole: false, night: false }, ease = { yaw: 0, pitch: 0, zoom: 1 };
  const driver = (cab, eye, v) => { kit.gaze(cab, eye, H, { yaw: v.yaw, pitch: v.pitch }); eye.fov = clamp(eye.fov * v.zoom, 12, 96); eye.updateProjectionMatrix(); };
  /** 從後面看整間：繞著台子前面那一點轉 */
  const room = (cab, eye, v) => { const g = cab.group.position, [x, , z] = cab.spec.eye, a = .27 + v.yaw, e = clamp(.36 + v.pitch, .05, 1.2), r = 3 * v.zoom, px = g.x + x * .55, py = g.y + .95, pz = g.z + .25; eye.position.set(clamp(px + sin(a) * cos(e) * r, g.x - 1.2, g.x + 1.2), py + sin(e) * r * .9, pz + cos(a) * cos(e) * r); eye.lookAt(px, py, pz); eye.fov = eye.aspect < 1.25 ? 66 : 54; eye.updateProjectionMatrix(); };
  const spec = i => JSON.parse(i.slice(4)), open = i => i.replace(/}$/, ',"open":true}');
  return {
    view: want,
    /** 換成這一間。同一間不重做 */
    async show(next) {
      const key = want.whole ? open(next) : next; if (key === id) return false; const mine = ++asked, cab = await kit.make(key); if (mine !== asked) { cab.dispose(); return false; }
      now?.cab.dispose(); now = set(kit, cab, land); now.run = spec(key); now.whole = want.whole; id = key; for (let i = 0; i < 60; i++) cab.tick(kit.tidy(drill(t, now.run)), .05, kit.daylight({}, 1e4)); return true;
    },
    /** 畫一格。w、h 是露出來的那一塊，W、H 是整張畫布。回傳還要不要接著動 */
    draw(w, h, W = w, H = h) {
      if (!now) return false; const time = performance.now(), dt = clamp((time - last) / 1000, 0, .1); last = time; if (!still) t += dt; const k = 1 - .002 ** dt; for (const n of ['yaw', 'pitch', 'zoom']) ease[n] += (want[n] - ease[n]) * k;
      const snap = drill(t, now.run); if (!still) s += snap.v * dt; now.eye.aspect = w / h; for (const c of [now.eye, now.far]) c.setViewOffset(w, h, 0, 0, W, H); now.draw(main, want.night, eye => (now.whole ? room : driver)(now.cab, eye, ease), snap, dt, s); return true;
    },
    /** 轉頭、拉近。整間的時候是繞著台子轉 */
    turn(dx, dy) { const w = want.whole; want.yaw = clamp(want.yaw + dx * (w ? -.006 : .0045) * (w ? 1 : want.zoom), ...(w ? [-1.1, .7] : [-1.3, 1.3])); want.pitch = clamp(want.pitch + dy * (w ? .005 : .0045 * want.zoom), ...(w ? [-.35, .75] : [-.75, .55])); },
    zoom(k) { want.zoom = clamp(want.zoom * k, want.whole ? .55 : .35, want.whole ? 1.35 : 1.25); },
    /** 換視角：坐著看、看整間 */
    from(whole) { if (want.whole === whole) return; const to = { yaw: 0, pitch: 0, zoom: 1 }; Object.assign(want, to, { whole }); Object.assign(ease, to); },
    reset() { Object.assign(want, { yaw: 0, pitch: 0, zoom: 1 }); },
    /** 小圖 */
    async shot(i, to, whole) {
      const cab = await kit.make(whole ? open(i) : i), one = set(kit, cab, land), W = 264, HT = 176, run = spec(i), snap = drill(11, run); for (let k = 0; k < 40; k++) cab.tick(kit.tidy(snap), .06, kit.daylight({}, 1e4)); tiny.setSize(W, HT, false); one.eye.aspect = W / HT;
      one.draw(tiny, false, eye => (whole ? room : driver)(cab, eye, { yaw: 0, pitch: whole ? 0 : -.1, zoom: whole ? .94 : 1.08 }), snap, .02, 0); to.width = tiny.domElement.width; to.height = tiny.domElement.height; to.getContext('2d').drawImage(tiny.domElement, 0, 0); cab.dispose();
    },
    get ready() { return !!now; }, get id() { return id; },
    dispose() { asked++; now?.cab.dispose(); now = null; land.dispose(); },
  };
}
