// 路邊走路的人：跟列車視角的乘客是同一批人，沿著街景的路邊走，走到平交道前停下來等車過。
// 街景（modules/street）原本站著不動的簡化行人，在這裡接手之後就不畫了。人只在鏡頭前方一百多公尺內，過去了就換到前面再走。
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90, here = document.currentScript.src;
  if (!api || !tail) return;
  const MANY = {fine:10, standard:7, smooth:5}[w.rideQuality?.loaded] ?? 4;
  const FROM = 35, TO = 150, WIDE = 48;   // 前方幾公尺到幾公尺出現、離軌道多遠以內
  const LATE = -12, BEHIND = -90;         // 機車在後面推的路段鏡頭越退越遠：人改從鏡頭背後這一段出現，才不會憑空冒出來
  const CLEAR = 6.2;                      // 離軌道中心幾公尺以內不走
  const STAND = .3;                       // 幾成的人站著
  const KIDS = [6, 7], TAU = Math.PI*2;
  const mix = (a, b, k) => a + (b - a)*k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), wrap = a => ((a + Math.PI)%TAU + TAU)%TAU - Math.PI, pick = l => l[Math.floor(Math.random()*l.length)];

  let T = null, crew = null, loading = null, shade = null, at = null, layer = null, places = [], stamp = 0, next = 0, turn = 0, since = 0;
  const men = [];

  async function load() {
    const [three, {load, wearOf}] = await Promise.all([import(new URL('three.js', document.baseURI).href), import(new URL('../people/real/riders.mjs', here).href)]);
    crew = {...await load(three, !!w.core90.trip.style.low), wearOf};
    for (const {map} of crew.looks) map.dispose = () => {};   // 人物貼圖全車共用一份，上傳後原圖就放掉了；換站間時舊場景會連它一起收，再用就整個人變黑，所以不給收
    T = three;
    at = new T.Vector3();
    const dark = new T.ShaderMaterial({transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4, vertexShader:'varying vec2 vQ; void main() { vQ = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader:'varying vec2 vQ; void main() { gl_FragColor = vec4(0., 0., 0., .5*smoothstep(1., .15, length(vQ))); }'});
    dark.userData.persist = true;         // 地景換段時不要連它一起收掉
    const flat = new T.PlaneGeometry(.7, .7).rotateX(-Math.PI/2);
    shade = () => { const m = new T.Mesh(flat, dark); m.position.y = .02; return m; };
  }

  // 沿一條路量 s 公尺，往旁邊 off 公尺：位置與走向。轉角的走向用前後兩段折中，人才不會在路轉彎的地方跳過去
  function spot({x, y, z, arc, n}, s, off) {
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = a + b >> 1; if (arc[m] > s) b = m; else a = m; }
    const l = arc[b] - arc[a] || 1, k = clamp((s - arc[a])/l), head = i => { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), u = arc[i] - arc[p] || 1e9, v = arc[q] - arc[i] || 1e9, h = [(x[i] - x[p])/u + (x[q] - x[i])/v, (z[i] - z[p])/u + (z[q] - z[i])/v], r = Math.hypot(...h) || 1; return [h[0]/r, h[1]/r]; };
    const [ax, az] = head(a), [bx, bz] = head(b), r = Math.hypot(mix(ax, bx, k), mix(az, bz, k)) || 1, hx = mix(ax, bx, k)/r, hz = mix(az, bz, k)/r;
    return {x:mix(x[a], x[b], k) - hz*off, y:mix(y[a], y[b], k), z:mix(z[a], z[b], k) + hx*off, hx, hz};
  }
  // 腳下多高：平交道前墊高的路面照路面，其餘照地面。路邊落差太大站不住的回 null
  function floor(L, r, p, off) {
    const g = L.height(L.E + p.x, L.N - p.z), up = Math.abs(off) < r.w + .4 && p.y - L.height(L.E + p.x + p.hz*off, L.N - p.z + p.hx*off) > .15;
    return up ? p.y + .03 : Math.abs(g - p.y) > .8 ? null : g + .03;
  }
  // 能不能走：路的兩頭、軌道、房子、停著的車、陡坡都不行
  function free(L, r, s, off) {
    if (s < 1 || s > r.len - 1) return false;
    const p = spot(r, s, off);
    if (L.dist.pier(p.x, p.z, true) < CLEAR || L.built(p.x, p.z) || floor(L, r, p, off) === null) return false;
    return !L.plots.some(q => q.near && q.items?.some(i => i.kind !== 2 && !i.hide && (i.x - p.x)**2 + (i.z - p.z)**2 < (i.kind ? 1 : 4)));
  }
  // 這一塊街道裡，離軌道不遠的路上每十公尺一個點
  function survey(L) {
    layer = L; places = []; since = performance.now();
    for (const r of L.roads) if (!r.b && r.len > 14) for (let s = 6, i = 1; s < r.len - 6; s += 10) {
      while (i < r.n - 1 && r.arc[i] < s) i++;
      if (r.pier[i] > CLEAR && r.pier[i] < WIDE) places.push({r, s, x:r.x[i], z:r.z[i], d:r.pier[i]});
    }
  }

  function make(scene) {
    const used = new Set(men.map(m => m.cast)), cast = pick([...Array(20).keys()].filter(i => !KIDS.includes(i) && !used.has(i))), look = crew.looks[cast], {K} = crew, P = K.person(look, 1, crew.wearOf(cast, Math.floor(Math.random()*1e9)));
    const walk = pick(['walk_neutral_01', 'walk_neutral_02']), c = K.clips.get(P.sex + '_' + walk) ?? K.clips.get('m_' + walk);
    P.mesh.material.userData.persist = true;
    P.mesh.visible = false;
    P.mesh.add(shade());
    const lamp = P.mesh.material.wear.lamp9 = {value:0}, m = {P, cast, walk, lamp, natural:c.stride*(look.leg/c.leg)/c.dur, r:null, debt:0, alpha:0, ready:false};
    P.play('idle_neutral_01', {at:-1});
    P.pose();
    scene.add(P.mesh);
    men.push(m);
    return m;
  }
  // 先編譯好、把貼圖送上顯示卡再露面，列車才不會頓一下
  function prepare(m, scene) {
    const {renderer, camera} = w.lean90, {material} = m.P.mesh;
    if (w.ready90) { m.ready = w.ready90(m.P.mesh); return; }
    if (!m.sent) { m.sent = true; renderer.compile(m.P.mesh, camera, scene); return; }
    if (!renderer.properties.get(material).currentProgram?.isReady()) return;
    if (material.map) renderer.initTexture(material.map);
    m.ready = true;
  }

  // 放到前方的路邊
  function put(m, L, camera, scene) {
    const way = camera.getWorldDirection(new T.Vector3()), {x, z} = camera.getWorldPosition(at), l = Math.hypot(way.x, way.z) || 1;
    const [from, to] = w.core90.trip.reverse23 && performance.now() - since > 8000 ? [BEHIND, LATE] : [FROM, TO];   // 剛換到這一段的頭幾秒，前面也要有人
    const ahead = places.filter(q => { const f = ((q.x - x)*way.x + (q.z - z)*way.z)/l; return f > from && f < to && Math.abs((q.x - x)*way.z - (q.z - z)*way.x)/l < WIDE + Math.max(0, f)*.4; });
    for (let k = 0; k < 12 && ahead.length; k++) {
      const q = [pick(ahead), pick(ahead), pick(ahead)].sort((a, b) => a.d - b.d)[0], {r} = q, s = q.s + Math.random()*8 - 4;
      for (const edge of Math.random() < .5 ? [1, -1] : [-1, 1]) for (const out of [.9, 1.3, .5, -.35]) {
        const off = edge*(r.w + out), p = spot(r, s, off);
        if (!free(L, r, s, off) || men.some(o => o !== m && o.r && Math.hypot(o.x - p.x, o.z - p.z) < 2.5)) continue;
        const dir = Math.random() < .5 ? 1 : -1, still = Math.random() < STAND;
        Object.assign(m, {r, s, off, dir, still, x:p.x, z:p.z, y:floor(L, r, p, off), v:m.natural*(.88 + Math.random()*.24), wait:0, look:0, alpha:0, rest:4 + Math.random()*8, t:Math.random()*40, moved:0});
        m.yaw = still ? Math.atan2(edge*p.hz, -edge*p.hx) : Math.atan2(p.hx*dir, p.hz*dir);
        m.P.play(still ? pick(['idle_waiting_01', 'idle_look_around_01', 'idle_neutral_02']) : m.walk, {at:Math.random(), fade:.01});
        m.P.fade = 1;
        if (m.P.mesh.parent !== scene) scene.add(m.P.mesh);
        return;
      }
    }
  }

  function step(m, L, dt) {
    const {P, r} = m;
    let moved = 0;
    m.t += dt;
    if (!m.still && (m.wait -= dt) <= 0) {
      const to = m.s + m.dir*m.v*dt;
      if (free(L, r, m.s + m.dir*1.1, m.off)) { moved = m.v*dt; m.s = to; if (P.name !== m.walk) P.play(m.walk, {fade:.3}); }
      else {
        const p = spot(r, m.s + m.dir*1.1, m.off);
        if (P.clip.stride) P.play('idle_neutral_01', {at:Math.random()*3, fade:.35});
        if (L.dist.pier(p.x, p.z, true) < CLEAR + 1) m.wait = 6 + Math.random()*5;       // 前面是軌道：站著等
        else { m.dir *= -1; m.wait = .5; }                                              // 路到底了：往回走
      }
    }
    const p = spot(r, m.s, m.off), y = floor(L, r, p, m.off) ?? m.y;
    m.x = p.x; m.z = p.z; m.y += (y - m.y)*(1 - Math.exp(-dt*9));
    if (!m.still) m.yaw += wrap(Math.atan2(p.hx*m.dir, p.hz*m.dir) - m.yaw)*(1 - Math.exp(-dt*5));
    if (m.still && m.t > m.rest) { m.rest = m.t + 8 + Math.random()*10; P.play(pick(['idle_waiting_01', 'idle_look_around_01', 'idle_neutral_01', 'idle_neutral_02']), {fade:.8}); }
    P.gaze = .4*Math.sin(m.t*.37)*Math.sin(m.t*.17);
    P.step(P.clip.stride ? 0 : dt, moved);
    if (P.clip.stride && P.fade < 1) P.fade = Math.min(1, P.fade + dt/P.span);
    P.pose();
  }

  function run(scene, camera, dt) {
    const L = w.street90?.now, now = performance.now(), hide = !L?.ready || !w.street90.state.on || w.rideStreet?.on === false;
    w.street90 && (w.street90.state.folk = !hide);
    if (hide) { for (const m of men) { m.P.mesh.visible = false; m.r = null; } return; }
    if (L !== layer) { survey(L); for (const m of men) m.r = null; }                      // 換到下一個站間，原點不同，全部重擺
    if (men.length < MANY && now > next) { next = now + 400; make(scene); }
    const {x, z} = camera.getWorldPosition(at), way = camera.getWorldDirection(new T.Vector3()), night = clamp(w.RideEnv2?.look?.F?.N ?? 0), gone = w.core90.trip.reverse23 ? BEHIND - 20 : -8;
    let placed = false;
    turn++;
    men.forEach((m, i) => {
      const {P} = m, {mesh} = P;
      if (mesh.parent !== scene) { scene.add(mesh); m.r = null; }
      if (!m.ready) { prepare(m, scene); return; }
      const f = m.r && (m.x - x)*way.x + (m.z - z)*way.z, far = m.r && Math.hypot(m.x - x, m.z - z);
      if (!m.r || f < gone || far > 210) { m.r = null; mesh.visible = false; if (!placed) { placed = true; put(m, L, camera, scene); } return; }
      m.debt += dt;
      if (m.alpha < 1) P.fade9(m.alpha = Math.min(1, m.alpha + dt/.6));
      if (mesh.visible && (turn + i)%(far > 90 ? 3 : far > 45 ? 2 : 1)) return;             // 遠的隔幾格算一次
      P.detail(far);
      step(m, L, Math.min(m.debt, .2));
      m.debt = 0;
      mesh.position.set(m.x, m.y, m.z);
      mesh.rotation.y = m.yaw;
      mesh.visible = true;
      m.lamp.value = .3*night;
    });
  }

  const {light} = tail;
  tail.light = function(lamp, camera) {
    const now = performance.now(), dt = w.core90.playing ? Math.min(.2, (now - stamp)/1000) : 0;
    stamp = now;
    loading ??= load().catch(e => console.warn('[路人]', e));
    // 網路慢時人物會比 lean90 先載好，等它好了再放人
    if (crew && T && w.lean90) { try { run(lamp.parent, camera, dt); } catch (e) { console.warn('[路人]', e); T = null; if (w.street90) w.street90.state.folk = false; for (const m of men) m.P.mesh.visible = false; } }
    return light.apply(this, arguments);
  };
  api.folk = men;                         // 檢查用
})();
