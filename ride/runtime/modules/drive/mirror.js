// 後照鏡：車子往鏡頭背後開的時候（機車在後面推、停過頭倒回去），從列車的另一端往前看，再畫一張小的給外殼。
// 外殼每格給 DriveScene.mirror({canvas, length, way, stop, text})，不要了給 null。
//   canvas  外殼的 2D 畫布，它多大就畫多大
//   length  車頭到列車另一端幾公尺
//   way     往里程增加的方向走是 1，倒回去是 -1
//   stop    再走幾公尺停車，沒有就不立停車牌；text 牌子上的字
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  const EYE = 2.35, FOV = 36, PAST = .6;        // 眼睛離軌面幾公尺、上下看幾度、比車端再往外幾公尺
  const FAST = 80, SLOW = 260;                  // 幾毫秒畫一張，太吃力就慢下來
  const MOVE = 18, TURN = .16, SLACK = 24;      // 走了幾公尺、轉了多少才重挑樹；挑的時候往外多留幾公尺
  const MOST = 90000, FEW = 1200, BUDGET = 1.6; // 一塊地的樹最多幾個頂點、實例先留幾個、每格最多花幾毫秒挑
  const RED = '#c9301f';
  let T = null, loading = null, want = null, home = null, kit = null, twins = new Map(), sign = null;
  let last = 0, every = FAST, prev = 0, drew = false, calm = 0, hot = 0, count = 0, ready = false;

  // ── 畫布：場景先畫進小的，再照主畫面的色調印到主畫布的左下角，讓外殼抄走。主畫面接著整張重畫，蓋掉它
  function build() {
    const {HalfFloatType, WebGLRenderTarget, PerspectiveCamera, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial} = T;
    const target = new WebGLRenderTarget(16, 16, {type:HalfFloatType, samples:matchMedia('(pointer:fine)').matches ? 4 : 0});
    const eye = new PerspectiveCamera(FOV, 16/9, .3, 4700);
    eye.isPerspectiveCamera = false;            // lean.js 只跟著透視鏡頭重挑樹；它挑的是主畫面要用的，不能被這邊帶走
    const paint = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({uniforms:{picture:{value:target.texture}, late:{value:0}}, depthTest:false, depthWrite:false,
      vertexShader:'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader:`varying vec2 at; uniform sampler2D picture; uniform float late;
void main() {
  vec3 c = max(mat3(1.04, -.012, -.017, -.02, 1.03, -.03, -.02, -.012, 1.04)*texture2D(picture, at).rgb, 0.);
  c *= .91 + .091*late;
  c = c*(1.65*c + .18)/(c*(1.6*c + .68) + .158) + vec3(.006, .009, .013);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`}));
    paint.frustumCulled = false;
    kit = {target, eye, paint, flat:new OrthographicCamera(-1, 1, 1, -1, 0, 1), view:new T.Vector4(), pv:new T.Matrix4(), frustum:new T.Frustum(), group:null};
  }

  // ── 樹與電桿：主畫面只留它自己看得到的那些，這裡共用同一份頂點、另外挑一份
  class Twin {
    constructor(r) {
      const o = r.o ?? r.sample, from = o.geometry;
      this.r = r;
      this.one = o;
      if (r.o) {
        const geometry = this.geometry = new from.constructor();
        for (const k in from.attributes) geometry.setAttribute(k, from.attributes[k]);
        geometry.setIndex(new T.BufferAttribute(new Uint32Array(Math.min(r.src.length, MOST)), 1));
        geometry.index.setUsage(T.DynamicDrawUsage);
        const {dispose} = geometry;             // 頂點是借來的，收的時候只收自己的索引
        geometry.dispose = () => { for (const k in geometry.attributes) geometry.deleteAttribute(k); dispose.call(geometry); };
        this.mesh = new o.constructor(geometry, o.material);
      } else this.hold(FEW);
      this.dress();
    }
    hold(room) {
      const {one} = this;
      this.mesh?.removeFromParent();
      this.mesh?.dispose();
      this.mesh = new one.constructor(one.geometry, one.material, this.room = room);
      if (one.instanceColor) this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(room*3), 3);
      this.mesh.count = 0;
      this.dress();
    }
    dress() {
      const {mesh, one} = this;
      mesh.renderOrder = one.renderOrder;
      mesh.receiveShadow = one.receiveShadow;
      mesh.layers.mask = one.layers.mask;
      mesh.frustumCulled = mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(this.r.o ? one.matrixWorld : one.parent?.matrixWorld ?? mesh.matrix);
      mesh.matrixWorld.copy(mesh.matrix);
      kit.group.add(mesh);
    }
    stale(q) {
      const a = this.at, {r} = this;
      return !a || r.parts && this.parts !== r.parts.length + '' + r.parts.at(-1)?.o.id || Math.hypot(q.x - a.x, q.z - a.z) > MOVE || Math.abs(Math.sin((q.yaw - a.yaw)/2)) > TURN/2;
    }
    fill(q) {
      const {r, mesh} = this;
      this.at = q;
      if (r.o) {
        const ix = this.geometry.index, room = ix.array.length;
        let k = 0;
        for (const [a, b] of choose(r.runs, q, r.leaf ? 1.2 : 0, room)) { ix.array.set(r.src.subarray(a, b), k); k += b - a; }
        this.geometry.setDrawRange(0, k);
        ix.clearUpdateRanges();
        if (k) { ix.addUpdateRange(0, k); ix.needsUpdate = true; }
        mesh.visible = k > 0;
        return;
      }
      this.parts = r.parts.length + '' + r.parts.at(-1)?.o.id;
      const picked = r.parts.filter(p => !p.wait).map(p => [p, choose(p.runs, q, .6, Infinity)]);
      const total = picked.reduce((n, [, list]) => n + list.reduce((m, [a, b]) => m + b - a, 0), 0);
      if (total > this.room) this.hold(Math.ceil(total*1.5));
      const M = this.mesh.instanceMatrix, C = this.mesh.instanceColor;
      let k = 0;
      for (const [p, list] of picked) for (const [a, b] of list) {
        M.array.set(p.m.subarray(a*16, b*16), k*16);
        C?.array.set(p.col.subarray(a*3, b*3), k*3);
        k += b - a;
      }
      this.mesh.count = k;
      this.mesh.visible = k > 0;
      for (const a of [M, C]) if (a && k) { a.clearUpdateRanges(); a.addUpdateRange(0, k*a.itemSize); a.needsUpdate = true; }
    }
    drop() {
      this.mesh.removeFromParent();
      if (this.geometry) this.geometry.dispose(); else this.mesh.dispose();
    }
  }
  // 看得到的那幾段；小到不滿一點的略過，放不下就先留近的
  function choose(runs, q, limit, room) {
    const out = [];
    let total = 0;
    for (const {from, cut, ball} of runs) {
      const d = Math.max(0, Math.hypot(ball[0] - q.x, ball[1] - q.y, ball[2] - q.z) - ball[3]);
      if (!q.sees(ball, SLACK + .2*d, true)) continue;
      let to = from;
      for (const [size, end] of cut) {
        if (size*q.focal < limit*Math.max(.1, d - SLACK)) break;
        to = end;
      }
      if (to > from) { out.push([from, to, d]); total += to - from; }
    }
    if (total > room) {
      out.sort((a, b) => a[2] - b[2]);
      let k = 0;
      return out.filter(([a, b]) => (k + b - a <= room) && (k += b - a));
    }
    return out;
  }

  // ── 停車牌：越遠放得越大，小畫面裡才看得到
  function board() {
    const canvas = document.createElement('canvas'), map = new T.CanvasTexture(canvas), flat = {fog:false, toneMapped:false}, group = new T.Group();
    canvas.width = 256; canvas.height = 128;
    map.colorSpace = T.SRGBColorSpace;
    const face = new T.MeshBasicMaterial({...flat, map}), red = new T.MeshBasicMaterial({...flat, color:RED}), white = new T.MeshBasicMaterial({...flat, color:'#fff'});
    const box = (mat, x, y, z, a, b, c) => { const m = new T.Mesh(new T.BoxGeometry(a, b, c), mat); m.position.set(x, y, z); group.add(m); };
    for (const side of [-1, 1]) box(red, side*1.85, 2, 0, .16, 4, .16);
    box(white, 0, .06, 0, 3.6, .05, .9); box(red, 0, .08, 0, 3.6, .05, .5);
    const plate = new T.Mesh(new T.PlaneGeometry(2.8, 1.4), face);
    plate.position.set(0, 3.5, .1);
    group.add(plate);
    group.traverse(o => { o.frustumCulled = false; if (o.material) o.material.userData.persist = true; });
    sign = {group, canvas, map, text:null, at:null};
  }
  function letter(text) {
    const {canvas, map} = sign, g = canvas.getContext('2d');
    g.fillStyle = RED; g.fillRect(0, 0, 256, 128);
    g.lineWidth = 10; g.strokeStyle = g.fillStyle = '#fff'; g.strokeRect(8, 8, 240, 112);
    const font = px => { g.font = `900 ${px}px "PingFang TC","Hiragino Sans","Apple SD Gothic Neo","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif`; };
    font(92);
    font(Math.min(92, 92*212/g.measureText(text).width));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 68);
    map.needsUpdate = true;
    sign.text = text;
  }
  function mark(trip, at, q) {
    if (want.stop === null || want.stop === undefined) { if (sign) { sign.group.visible = false; sign.at = null; } return; }
    if (!sign) board();
    if (sign.text !== want.text) letter(want.text);
    const spot = at + want.way*want.stop, {group} = sign;
    if (sign.at === null || Math.abs(sign.at - spot) > 3) sign.at = spot;      // 立好就不跟著每格的誤差抖
    const p = trip.at(sign.at), b = trip.at(sign.at - want.way*2), d = Math.hypot(p.x - q.x, p.z - q.z);
    group.visible = (sign.at - at)*want.way > -.5 && d < 420;
    group.position.copy(p);
    group.rotation.y = Math.atan2(b.x - p.x, b.z - p.z);
    group.scale.setScalar(Math.min(3, Math.max(1, d/28)));
    kit.group.add(group);
    group.updateMatrixWorld(true);
  }

  // ── 一張
  function sight(trip, state) {
    const {eye, pv, frustum} = kit, {canvas, way, length} = want, at = state.s + way*(length + PAST);
    const p = trip.at(at), a = trip.at(at - way*5), b = trip.at(at + way*10);
    eye.aspect = canvas.width/canvas.height;
    eye.updateProjectionMatrix();
    eye.position.set(p.x, p.y + EYE, p.z);
    eye.lookAt(p.x + b.x - a.x, p.y + EYE + b.y - a.y - 1.1, p.z + b.z - a.z);
    eye.updateMatrixWorld(true);
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    const planes = frustum.planes.map(({normal:n, constant:c}) => [n.x, n.y, n.z, c]), wide = [planes[0], planes[1], planes[5]];
    return {at, x:p.x, y:p.y + EYE, z:p.z, yaw:Math.atan2(b.x - a.x, b.z - a.z), focal:eye.projectionMatrix.elements[5]*canvas.height/2,
      sees:(s, extra = 0, loose) => (loose ? wide : planes).every(n => n[0]*s[0] + n[1]*s[1] + n[2]*s[2] + n[3] > -s[3] - extra)};
  }
  function tend(lean, q) {
    const live = new Set([...lean.cuts.filter(r => r.src), ...[...lean.boxes.values()].filter(r => r.sample)]), end = performance.now() + BUDGET;
    for (const [r, x] of twins) if (!live.has(r) || x.one !== (r.o ?? x.one)) { x.drop(); twins.delete(r); }
    ready = true;
    for (const r of live) {
      let x = twins.get(r);
      if (x && !x.stale(q)) continue;
      if (performance.now() > end) { if (!x) ready = false; continue; }
      if (!x) twins.set(r, x = new Twin(r));
      x.fill(q);
    }
  }
  function shoot(lean, scene, main, lamp, q, state) {
    const {renderer} = lean, {target, eye, paint, flat, view, group} = kit, {canvas} = want, {width:W, height:H} = canvas, dom = renderer.domElement;
    if (dom.height < H || dom.width < W) return;
    if (target.width !== W || target.height !== H) target.setSize(W, H);
    const back = [], hide = (o, on = false) => { if (o && o.visible !== on) { back.push([o, o.visible]); o.visible = on; } };
    for (const r of lean.cuts) hide(r.o);
    for (const r of lean.boxes.values()) hide(r.mesh);
    const near = strips => { for (const r of strips.values()) if (r.mesh) { back.push([r.mesh, r.mesh.visible]); r.show(q); } };
    const open = w.core90.trip.kind(q.at) !== 2;           // 這一端在隧道裡，地面會切進洞裡，收起來
    for (const [x, strips] of lean.blocks) if (x.parent === scene) { hide(x, open); near(strips); }
    near(lean.strips);
    hide(group, true);
    const door = scene.children.find(o => o.name === '檢查點' && o.visible), turned = door && Math.cos(door.rotation.y - q.yaw) > 0;
    const flip = () => { if (turned) { door.rotation.y += Math.PI; door.updateMatrixWorld(true); } };
    flip();                                                // 門的牌子朝著機車，從這邊看要轉過來
    for (const o of scene.children) if (o.name === '停車位置') hide(o);   // 那是車頭停的地方，跟這一端差一整列車；這邊自己有牌子
    const {x, y, z} = lamp.position, {intensity} = lamp, old = renderer.getRenderTarget(), {autoClear} = renderer, shade = renderer.shadowMap.autoUpdate;
    lamp.position.set(q.x + Math.sin(q.yaw)*6, q.y, q.z + Math.cos(q.yaw)*6);
    lamp.updateMatrixWorld();
    eye.layers.mask = main.layers.mask;
    paint.material.uniforms.late.value = state.night || 0;
    renderer.shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = false;
    try {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      renderer.getViewport(view);
      renderer.setViewport(0, 0, W, H);
      renderer.autoClear = false;
      renderer.render(paint, flat);
      renderer.setViewport(view);
      canvas.getContext('2d', {alpha:false}).drawImage(dom, 0, dom.height - H, W, H, 0, 0, W, H);
      count++;
    } finally {
      renderer.setRenderTarget(old);
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = shade;
      scene.matrixWorldAutoUpdate = true;
      lamp.position.set(x, y, z);
      lamp.intensity = intensity;
      lamp.updateMatrixWorld();
      flip();
      for (const [o, on] of back.reverse()) o.visible = on;
    }
  }

  // 畫小畫面的那一格如果明顯拖慢，就少畫幾張
  function pace(now) {
    const gap = now - prev;
    prev = now;
    if (gap < 200) { if (drew) hot += (gap - hot)*.15; else calm += (gap - calm)*.08; }
    if (drew && calm && hot) every = Math.min(SLOW, Math.max(FAST, every*(hot - calm > 7 ? 1.06 : hot - calm < 3 ? .97 : 1)));
    drew = false;
  }
  function clear() {
    for (const x of twins.values()) x.drop();
    twins.clear();
    kit?.group?.removeFromParent();
    if (sign) sign.at = null;
    home = null; ready = false; count = 0;
  }
  function end() {                                         // 不用了：小畫布的記憶體也還回去
    clear();
    if (sign) { sign.map.dispose(); sign.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); sign = null; }
    if (kit) { kit.target.dispose(); kit.paint.geometry.dispose(); kit.paint.material.dispose(); kit = null; }
  }

  function frame(lamp, main, state) {
    const scene = lamp.parent, lean = w.lean90, {trip} = w.core90, now = performance.now();
    pace(now);
    if (!want) { if (kit) end(); return; }
    if (scene !== home) { if (home) clear(); home = scene; }
    if (!T || !lean || lean.scene !== scene || !!trip.reverse23 !== (want.way > 0)) return;
    if (!kit) build();
    if (!kit.group || kit.group.parent !== scene) {
      (kit.group = new T.Group()).name = '後照鏡';
      kit.group.matrixAutoUpdate = false;
      kit.group.visible = false;
      scene.add(kit.group);
    }
    const q = sight(trip, state);
    tend(lean, q);
    if (!ready || now - last < every - 4) return;
    last = now;
    drew = true;
    mark(trip, q.at, q);
    shoot(lean, scene, main, lamp, q, state);
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    const out = light.apply(this, arguments);
    if (want || kit) try { frame(lamp, camera, state); } catch (e) { console.warn('[後照鏡]', e); want = null; api.mirror = () => 0; }
    return out;
  };
  // 回傳畫好幾張了，外殼等第一張好了才亮出來
  api.mirror = now => {
    want = now;
    if (now && !loading) loading = import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(e => console.warn('[後照鏡]', e));
    return count;
  };
})();
