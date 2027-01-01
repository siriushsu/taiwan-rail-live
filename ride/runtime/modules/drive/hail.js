// 對向開過來的列車：是哪一班、離幾公尺、從這裡看不看得到；車頭燈亮著，打過招呼後閃兩下回應。
// 外殼每格讀 DriveScene.facing，由近到遠：[{id, sys, car, gap, side, far, seen}]。
//   id    班表上的車次；捷運與輕軌是內部編號，不能拿來稱呼
//   gap   車頭離本車車頭幾公尺，錯開之後是負的
//   seen  這一刻畫面上真的看得到它的車頭，山、房子、駕駛室擋住都算看不到
// DriveScene.flash(id) 讓那一班閃燈。
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  const SMALL = 3.2;                   // 車頭在畫面上不到幾點高就當作還看不到；直拿手機大約是 400 公尺，那時頭燈已經很清楚
  const HAZE = .35;                    // 霧裡只剩這麼多光也當作看不到
  const TALL = 3.4, WIDE = 2, HIGH = 2.6;   // 車頭多高、拿來試有沒有被擋住的那一片多寬多高，公尺
  const HALF = 10;                     // 只有一節時，當它的一半是這麼長，公尺
  const BLINK = [0, .22, .4, .75];     // 閃兩下：亮、暗、亮、暗，秒
  const LAMP = {side:.75, up:-.2, size:.7, least:6, flash:20};   // 頭燈離中線多遠、比車頭那一點高多少、光暈多大（公尺）；再遠也至少這麼多點，閃的時候更大
  const MOST = 2, FRONT = 2.5;         // 車窗頁一次最多畫兩班；板子與頭燈放在車頭前幾公尺，才不會被自己的車身擋住

  let T = null, loading = null, list = [], glow = null;
  const cards = [], trains = new WeakMap(), lit = new Map();
  const nose = {}, step = {};

  // 車頭那一點：第一節車的位置往前半節；沒有車模的那種車直接用它的頭燈
  function front(group, out) {
    const [car, next] = group.children;
    if (car?.matrixAutoUpdate === false) {
      if (!car.visible) return null;
      const e = car.matrix.elements, n = next?.matrixAutoUpdate === false && next.visible ? next.matrix.elements : null;
      const d = n ? Math.min(15, Math.hypot(e[12] - n[12], e[14] - n[14])/2) : HALF;   // 前兩節的中心隔多遠，一半就是半節車長
      return out.set(e[12] + e[8]*d, e[13] + 1.6, e[14] + e[10]*d);
    }
    const lamps = group.children.find(o => o.isPoints);
    if (!lamps?.visible) return null;
    const p = lamps.geometry.attributes.position;
    return out.set((p.getX(0) + p.getX(1))/2, p.getY(0) + .4, (p.getZ(0) + p.getZ(1))/2);
  }

  // 那一點在本車路線上的里程：從猜的地方沿路線走到最近的一點
  function along(trip, p, s) {
    for (let i = 0; i < 6; i++) {
      const a = trip.at(s);
      Object.assign(nose, {x:a.x, z:a.z});
      const b = trip.at(s + 2);
      step.x = b.x - nose.x; step.z = b.z - nose.z;
      const l = Math.hypot(step.x, step.z) || 1, d = ((p.x - nose.x)*step.x + (p.z - nose.z)*step.z)/l;
      s += Math.max(-150, Math.min(150, d));
      if (Math.abs(d) < .3) break;
    }
    return s;
  }

  // 每班一片看不見的板子放在車頭前面，問顯示卡有沒有任何一點沒被擋住；答案晚一兩格回來。Safari 不放板子，改看深度圖（motion/sight.js）
  function card() {
    const material = new T.MeshBasicMaterial({colorWrite:false, depthWrite:false, transparent:true, side:T.DoubleSide, fog:false});
    const mesh = new T.Mesh(new T.PlaneGeometry(WIDE, HIGH), material), me = {mesh, id:null, eye:null, query:null, wait:false, run:0, seen:false};
    me.tell = yes => {
      me.wait = false; me.idle = 0;
      me.run = yes ? Math.max(1, me.run + 1) : Math.min(-1, me.run - 1);
      if (me.run >= 3) me.seen = true;
      if (me.run <= -6) me.seen = false;
    };
    Object.assign(mesh, {name:'對向車看不看得到', renderOrder:900});
    material.userData.persist = true;
    let open = false;
    mesh.onBeforeRender = (r, scene, camera) => {
      const gl = r.getContext();
      if (camera !== me.eye || me.wait) return;
      me.query ??= gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, me.query);
      open = true;
    };
    mesh.onAfterRender = r => {
      if (!open) return;
      const gl = r.getContext();
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      open = false; me.wait = true; me.gl = gl;
    };
    return me;
  }
  function answer(me) {
    me.idle = (me.idle ?? 0) + 1;      // 不在畫面裡就不會畫，也就沒有新的答案
    if (me.wait && me.gl.getQueryParameter(me.query, me.gl.QUERY_RESULT_AVAILABLE)) me.tell(!!me.gl.getQueryParameter(me.query, me.gl.QUERY_RESULT));
    if (me.idle > 8) { me.seen = false; me.run = 0; }
  }

  // 畫布多高。每格去問會逼瀏覽器當場重算樣式與版面，改成有變才更新
  let sized = null, height = 0;
  function tall() {
    const el = document.getElementById('world');
    if (el && el !== sized) {
      sized = el; height = el.clientHeight;
      new ResizeObserver(() => { height = el.clientHeight; }).observe(el);
    }
    return height;
  }

  function look(scene, camera, state) {
    const {trip} = w.core90, here = api.beside, sight = w.sight90?.on && w.sight90;
    list = [];
    if (sight) sight.cards = [];
    for (const c of cards) c.mesh.visible = false;
    if (glow) glow.visible = false;
    if (!here || here.root.parent !== scene || trip.reverse23) return;
    const {G, dir} = here;
    for (const group of here.root.children) {
      if (!group.visible) continue;
      if (!trains.has(group)) trains.set(group, G.trains.find(t => 'A9 ' + t.n === group.name) ?? null);
      const t = trains.get(group);
      if (!t || t.dir === dir) continue;
      const p = front(group, new T.Vector3());
      if (!p) continue;
      const old = group.userData.hail, s = along(trip, p, old ?? state.s + camera.position.distanceTo(p));
      group.userData.hail = s;
      const a = trip.at(s), to = {x:a.x, z:a.z}, b = trip.at(s + 2), l = Math.hypot(b.x - to.x, b.z - to.z) || 1;
      list.push({id:t.n, sys:G.sys, car:t.k, gap:s - state.s, side:G.sys === 'metro' ? 'left' : 'right', far:4, seen:false, at:p, across:{x:-(b.z - to.z)/l, z:(b.x - to.x)/l}});
    }
    list.sort((a, b) => (a.gap < 0) - (b.gap < 0) || a.gap - b.gap);
    const high = tall() || innerHeight, scale = camera.projectionMatrix.elements[5]*high/2;
    shine(scene, camera, scale);
    for (const x of list.slice(0, MOST)) {
      if (x.gap < 0) continue;
      const me = cards.find(c => c.id === x.id) ?? cards.find(c => !list.some(o => o.id === c.id)) ?? cards[cards.push(card()) - 1];
      if (me.id !== x.id) Object.assign(me, {id:x.id, seen:false, run:0, idle:0});
      const {mesh} = me, away = camera.position.distanceTo(x.at), haze = scene.fog?.isFogExp2 ? Math.exp(-((scene.fog.density*away)**2)) : 1;
      if (sight) sight.cards.push({at:mesh.position, wide:WIDE, high:HIGH, tell:me.tell});
      else {
        if (mesh.parent !== scene) scene.add(mesh);
        me.eye = camera;
        mesh.visible = w.ready90?.(mesh) !== false;
      }
      mesh.position.copy(x.at).lerp(camera.position, Math.min(.5, FRONT/away));
      mesh.quaternion.copy(camera.quaternion);
      answer(me);
      Object.assign(x, {px:TALL*scale/away, haze});
      x.seen = me.seen && x.px >= SMALL && haze >= HAZE;
    }
  }

  // 頭燈：遠遠開過來先看到兩點光，跟真的一樣；閃燈就是暗一下、亮很多，兩次
  function build() {
    const g = new T.BufferGeometry(), at = new T.BufferAttribute(new Float32Array(MOST*6), 3), power = new T.BufferAttribute(new Float32Array(MOST*2), 1);
    for (const a of [at, power]) a.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', at); g.setAttribute('power', power);
    const material = new T.ShaderMaterial({transparent:true, depthWrite:false, blending:T.AdditiveBlending, uniforms:{scale:{value:1}, dpr:{value:1}},
      vertexShader:`attribute float power; uniform float scale, dpr; varying float vPower;
void main() {
  vPower = power;
  vec4 p = modelViewMatrix*vec4(position, 1.);
  gl_Position = projectionMatrix*p;
  gl_PointSize = dpr*mix(max(${LAMP.least.toFixed(1)}, ${LAMP.size.toFixed(1)}*scale/-p.z), max(${LAMP.flash.toFixed(1)}, ${(3*LAMP.size).toFixed(1)}*scale/-p.z), step(1.5, power));
}`,
      fragmentShader:`varying float vPower;
void main() {
  float r = length(gl_PointCoord - .5)*2., k = max(0., 1. - r);
  gl_FragColor = vec4(vec3(1., .96, .84)*min(1., vPower)*(1. - smoothstep(.2, .45, r) + .8*k*k), 1.);
  #include <colorspace_fragment>
}`});
    material.userData.persist = true;
    glow = new T.Points(g, material);
    Object.assign(glow, {name:'對向車頭燈', frustumCulled:false, renderOrder:901, onBeforeRender(r) { material.uniforms.dpr.value = r.getPixelRatio(); }});
  }
  function shine(scene, camera, scale) {
    for (const id of lit.keys()) if (performance.now() - lit.get(id) > BLINK[3]*1000) lit.delete(id);
    const on = list.filter(x => x.gap > 0).slice(0, MOST);
    if (!on.length) return;
    if (!glow) build();
    if (glow.parent !== scene) scene.add(glow);
    const {position:at, power} = glow.geometry.attributes;
    for (const [n, {id, at:p, across}] of on.entries()) {
      const sec = (performance.now() - (lit.get(id) ?? -1e9))/1000, bright = sec > BLINK[3] ? 1 : sec < BLINK[1] || sec > BLINK[2] ? 2 : 0, close = FRONT/camera.position.distanceTo(p);
      for (const [k, side] of [-LAMP.side, LAMP.side].entries()) {
        const x = p.x + across.x*side, y = p.y + LAMP.up, z = p.z + across.z*side, c = camera.position;
        at.setXYZ(n*2 + k, x + (c.x - x)*close, y + (c.y - y)*close, z + (c.z - z)*close);
        power.setX(n*2 + k, bright);
      }
    }
    at.needsUpdate = power.needsUpdate = true;
    glow.geometry.setDrawRange(0, on.length*2);
    glow.material.uniforms.scale.value = scale;
    glow.visible = w.ready90?.(glow) !== false;
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    if (T) { try { look(lamp.parent, camera, state); } catch (e) { console.warn('[對向列車]', e); T = null; list = []; } }
    return light.apply(this, arguments);
  };
  api.flash = id => { lit.set(id, performance.now()); };
  Object.defineProperty(api, 'facing', {get() {
    loading ??= import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(e => console.warn('[對向列車]', e));
    return list;
  }});
})();
