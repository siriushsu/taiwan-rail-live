// 車廂裡的乘客：開太快、過彎太猛的時候，畫一張車廂的小畫面給外殼，看得到乘客被甩、站不穩、跌坐在地上。
// 外殼每格給 DriveScene.cabin({canvas, level, kind, lean, v, rows, cloth, dark})，不要了給 null；canvas 給 null 是先備好、先不畫。
//   level  0 沒事、1 晃得厲害、2 站不穩、3 有人摔倒；kind 是 'curve' 或 'fast'（算法在 drive/core/comfort.js）
//   lean   往哪邊甩、多大力（公尺每秒平方），正的往左；v 車速（公尺每秒）
//   rows   座位朝前的車（對號車、高鐵）；false 是長條椅的通勤車
//   cloth  椅布的顏色（自製列車），像 '3d5f8f'；沒給就用原本的
//   dark   在隧道裡
// 鏡頭朝車頭看，畫面的左邊就是車子的左邊，跟駕駛看到的彎同一個方向。
// 座標：x 右、y 上、z 往車尾，單位公尺，地板是 0。人物是列車視角那 20 位（people/real），動作是這裡算的。
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90, here = document.currentScript.src;
  if (!api || !tail) return;
  const FAST = 50, SLOW = 160;                        // 幾毫秒畫一張，太吃力就慢下來
  const FULL = 2;                                     // 側向力到多少算甩到底
  const DOWN = .85, UP = 2.4, STAY = 2.6;             // 跌坐下去、站起來各幾秒；坐在地上至少幾秒
  const FEW = {fine:0, standard:0, smooth:3}[w.rideQuality?.loaded] ?? 4;   // 畫質低的少畫幾個人
  const HIGH = 2.24, WIDE = 1.4, BACK = 3.6, END = -7.6;                     // 車頂、半寬、鏡頭後面、前端
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a)*k, ease = k => { k = clamp(k); return k*k*(3 - 2*k); }, wrap = a => ((a + Math.PI)%(Math.PI*2) + Math.PI*2)%(Math.PI*2) - Math.PI;

  let T = null, crew = null, loading = null, want = null, kit = null, count = 0, last = 0, stamp = 0, every = FAST, gap = 0, drew = false, calm = 0, hot = 0;
  let clock = 0, push = 0, jerk = 0, strength = 0;    // 現在往右推多少（1 是甩到底）；晃動多大，慢慢跟上 level
  api.jolt = 0;                                       // 客室視角裡真的乘客也照這個傾（people/real/riders.mjs）

  // ── 車廂：牆、窗、椅子、扶手全併成一塊
  function room(rows) {
    const p = [], n = [], c = [], ix = [], color = new T.Color(), group = new T.Group();
    const box = (hex, x, y, z, a, b, d) => {
      const g = new T.BoxGeometry(a, b, d), s = p.length/3;
      color.set(hex);
      for (let i = 0; i < g.attributes.position.count; i++) { p.push(g.attributes.position.getX(i) + x, g.attributes.position.getY(i) + y, g.attributes.position.getZ(i) + z); n.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); c.push(color.r, color.g, color.b); }
      for (const i of g.index.array) ix.push(i + s);
      g.dispose();
    };
    const long = BACK - END, mid = (BACK + END)/2, WALL = '#e4e6e6', STEEL = '#b4babd', SEAT = want?.cloth ? `#${want.cloth}` : rows ? '#3d5f8f' : '#4f7fae', DARK = '#2c4668';
    box('#7d8186', 0, -.03, mid, 2*WIDE, .06, long);
    box('#eceded', 0, HIGH + .03, mid, 2*WIDE, .06, long);
    const pitch = rows ? 1 : 1.62, panes = [];
    for (const s of [-1, 1]) {
      box(WALL, s*(WIDE + .03), .42, mid, .06, .84, long);
      box(WALL, s*(WIDE + .03), 2.0, mid, .06, .5, long);
      for (let z = BACK - .4; z > END; z -= pitch) { box(WALL, s*(WIDE + .03), 1.3, z, .06, .94, rows ? .24 : .3); panes.push([s, z - pitch/2, pitch - (rows ? .24 : .3)]); }
      box(STEEL, s*1.37, .06, mid, .05, .12, long);
    }
    box(WALL, 0, HIGH/2, END, 2*WIDE, HIGH, .06);                       // 前端：門與門上的窗
    box('#c9cdcf', 0, 1, END + .05, .8, 2, .04);
    box('#3a444d', 0, 1.42, END + .08, .46, .74, .02);
    const rings = [], poles = [];
    if (rows) for (let z = -.3; z > END + .6; z -= 1) for (const s of [-1, 1]) {
      for (const x of [.63, 1.1]) { box(SEAT, s*x, .4, z, .43, .11, .46); box(SEAT, s*x, .77, z + .25, .43, .66, .09); box('#dfe2e4', s*x, 1.02, z + .2, .3, .2, .02); }
      box('#8d9499', s*.86, .19, z, .8, .3, .07); box(DARK, s*.395, .6, z + .02, .05, .05, .42); box(STEEL, s*.45, 1.115, z + .25, .1, .03, .05);
    } else {
      for (const s of [-1, 1]) {
        for (const [a, b] of [[2.7, -.9], [-2.5, -5.4]]) { box(SEAT, s*1.17, .41, (a + b)/2, .43, .07, a - b); box('#8d9499', s*1.25, .19, (a + b)/2, .24, .36, a - b); box(SEAT, s*1.36, .68, (a + b)/2, .06, .46, a - b); box('#d5dadd', s*1.16, .72, b, .46, .72, .03); }
        box('#c3c8cb', s*(WIDE - .01), 1, -1.7, .04, 1.98, 1.3); box('#33414d', s*(WIDE - .035), 1.38, -1.7, .02, .8, .9);     // 車門
        box(STEEL, s*.62, 1.9, mid, .034, .034, long);                                                                          // 吊環的橫桿
        for (const z of [-.95, -2.45]) poles.push([s*.93, z]);
        for (const z of [1.5, 1.1, .7, .3, -.1, -.5, -2.9, -3.3, -3.7, -4.1]) rings.push([s*.62, z]);
      }
      poles.push([0, -1.7]);
      for (const [x, z] of poles) box('#cfd4d6', x, HIGH/2, z, .036, HIGH, .036);
    }
    const geometry = new T.BufferGeometry();
    for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) geometry.setAttribute(k, new T.Float32BufferAttribute(a, 3));
    geometry.setIndex(ix);
    group.add(new T.Mesh(geometry, new T.MeshLambertMaterial({vertexColors:true})));
    const lamp = new T.MeshBasicMaterial({color:'#fffdf6'});
    for (const s of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(.16, long).rotateX(Math.PI/2), lamp); m.position.set(s*.42, HIGH - .004, mid); group.add(m); }
    // 窗外：白天一片亮、隧道裡一盞一盞的燈往後跑
    const view = new T.ShaderMaterial({uniforms:{run:{value:0}, light:{value:1}, dark:{value:0}}, vertexShader:'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader:`varying vec3 at; uniform float run, light, dark;
float h(float x) { return fract(sin(x*12.9898)*43758.5453); }
float n(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f*f*(3. - 2.*f)); }
void main() {
  float s = at.z - run, hill = 1.16 + .3*n(s*.17) + .12*n(s*.61);
  vec3 out9 = mix(mix(vec3(.13, .19, .12), vec3(.24, .29, .2), n(s*1.7)), vec3(.62, .74, .86), smoothstep(hill - .05, hill + .05, at.y))*mix(.05, 1., light);
  vec3 in9 = vec3(.018, .021, .026) + vec3(1., .86, .6)*smoothstep(.6, 0., abs(fract(s/9.) - .5)*9.)*smoothstep(.1, .02, abs(at.y - 1.56));
  gl_FragColor = vec4(mix(out9, in9, dark), 1.);
}`}), glass = [], q = [];
    for (const [s, z, a] of panes) { const i = glass.length/3, x = s*(WIDE + .02); glass.push(x, .84, z - a/2, x, .84, z + a/2, x, 1.77, z + a/2, x, 1.77, z - a/2); q.push(i, i + 1, i + 2, i, i + 2, i + 3); }
    view.side = T.DoubleSide;
    const windows = new T.BufferGeometry();
    windows.setAttribute('position', new T.Float32BufferAttribute(glass, 3)); windows.setIndex(q);
    group.add(new T.Mesh(windows, view));
    // 吊環：掛在橫桿上，跟著晃
    const band = new T.BoxGeometry(.026, .17, .008).translate(0, -.085, 0), ring = new T.TorusGeometry(.052, .011, 6, 14).rotateY(Math.PI/2).translate(0, -.225, 0), white = new T.MeshLambertMaterial({color:'#f2f0e8'}), grey = new T.MeshLambertMaterial({color:'#8b9196'});
    const straps = rings.map(([x, z], i) => { const g = new T.Group(); g.add(new T.Mesh(band, grey), new T.Mesh(ring, white)); g.position.set(x, 1.89, z); g.a = g.w = 0; g.soft = .8 + (i*37%10)/20; group.add(g); return g; });
    return {group, straps, view};
  }

  // ── 站在哪裡、坐在哪裡。hold：手抓的地方（strap 是第幾個吊環、pole 是扶手桿或椅背的 x、z、高）；falls：站不住會跌坐，late 是晚幾秒
  const COMMUTER = [
    {x:.02, z:.12, yaw:.15, falls:true, cast:3}, {x:.36, z:-1.52, yaw:-1.2, pole:[0, -1.7, 1.22], cast:0}, {x:-.5, z:-.72, yaw:-1.5, strap:5, cast:10}, {x:.5, z:-.3, yaw:1.6, strap:15, cast:8},
    {x:-1.13, z:.95, yaw:Math.PI/2, sit:true, cast:9}, {x:1.13, z:.32, yaw:-Math.PI/2, sit:true, cast:5}, {x:-.12, z:-2.75, yaw:.4, falls:true, late:.5, cast:12},
    {x:-1.13, z:-.5, yaw:Math.PI/2, sit:true, cast:1}, {x:1.13, z:-.42, yaw:-Math.PI/2, sit:true, cast:14}, {x:1.13, z:1.2, yaw:-Math.PI/2, sit:true, cast:16}];
  const COACH = [
    {x:.02, z:.5, yaw:.1, falls:true, cast:3}, {x:-.04, z:-1.1, yaw:-.2, pole:[.45, -1.05, 1.12], cast:0}, {x:.63, z:-.3, yaw:Math.PI, sit:true, cast:9}, {x:-.63, z:-.3, yaw:Math.PI, sit:true, cast:10},
    {x:-1.1, z:-1.3, yaw:Math.PI, sit:true, cast:5}, {x:1.1, z:-.3, yaw:Math.PI, sit:true, cast:8}, {x:.03, z:-2.6, yaw:.3, falls:true, late:.5, cast:12},
    {x:.63, z:-2.3, yaw:Math.PI, sit:true, cast:14}, {x:1.1, z:-1.3, yaw:Math.PI, sit:true, cast:1}, {x:-.63, z:-2.3, yaw:Math.PI, sit:true, cast:16}];
  const SEAT = .45, FLOOR = .17;                      // 椅面多高；跌坐在地上時臀部多高

  class Rider {
    constructor(spec, i, rows) {
      const {K, looks, wearOf} = crew, look = looks[spec.cast], P = this.P = K.person(look, 1, {...wearOf(spec.cast, 977*(i + 3)), ...(spec.sit && {bag:null})});
      Object.assign(this, {spec, i, rows, a:0, w:0, f:0, down:0, wait:0, grip:0, look:0, tip:0, soft:.8 + (i*7%5)*.1, turn:0, feet:[], hip:0});
      P.mesh.material.userData.persist = true;
      P.mesh.material.wear.lamp9 = {value:.12};
      P.play(spec.sit ? 'sit_chair_idle_neutral_01' : i%2 ? 'idle_neutral_02' : 'idle_neutral_01', {at:-1});
      P.detail(12);
      const shade = new T.Mesh(kit.spot, kit.dark);
      this.shade = shade; shade.visible = !spec.sit;
      kit.scene.add(P.mesh, shade);
    }
    // 現在這段動作的臀部多高；換動作到一半照比例算
    hips() {
      const {P} = this, h = crew.K.hip(P.look, P.clip, P.t);
      return P.fade < 1 ? mix(P.r0[1], h, ease(P.fade)) : h;
    }
    step(dt, level, eyes) {
      const {P, spec, i} = this, {mesh} = P;
      for (let left = dt; left > 1e-4; left -= .03) { const h = Math.min(.03, left); this.w += ((push*this.soft - this.a)*40 - this.w*(spec.sit ? 9 : 5))*h; this.a += this.w*h; }   // 追著推力晃，會晃過頭
      const tense = this.grip += (clamp(level - 1, 0, 1) - this.grip)*(1 - Math.exp(-dt*5));                            // 站不穩的時候抓得更緊、張開手
      P.arms = P.grab = P.pin = P.feet = null; P.drop = 0;
      if (spec.sit) this.sit(dt, tense); else this.stand(dt, level, tense);
      // 東張西望；有人摔倒就都看過去
      const p = mesh.position, seen = eyes && eyes !== this && Math.hypot(eyes.x - p.x, eyes.z - p.z) > .3 ? clamp(wrap(Math.atan2(eyes.x - p.x, eyes.z - p.z) - this.yaw), -1.15, 1.15) : .5*Math.sin(clock*(.5 + strength*.5) + i*2.1)*(.4 + strength*.6);
      this.look += (seen - this.look)*(1 - Math.exp(-dt*4));
      P.gaze = this.look; P.nod = (eyes && eyes !== this ? .22 : 0) - .05*strength; P.roll = -.35*P.torso[1];
      P.step(dt); P.pose();
    }
    // 推力換成這個人自己的方向：[往前, 往左肩]
    own(g) { return [Math.sin(this.yaw)*g, Math.cos(this.yaw)*g]; }
    sit(dt, tense) {
      const {P, spec, a} = this, {mesh} = P, [f, l] = this.own(a);
      this.yaw = spec.yaw;
      mesh.position.set(spec.x + a*.03, 0, spec.z); mesh.rotation.y = spec.yaw;
      P.drop = SEAT + .1 - this.hips(); P.pin = [0, -.06, 1];
      P.torso = [clamp(f*.34, -.12, .5) + tense*.05, l*.3];
      if (tense > .02) { P.arms = ['l', 'r'].map((side, k) => { const e = k ? -1 : 1; return {side, at:[e*.27, SEAT + .1, .14], elbow:[e*.8, .2, -.7], point:[e*.1, -.75, .6], palm:[-e, 0, 0], k:tense}; }); P.grab = P.arms.map(({side, k}) => ({side, k})); }   // 抓住椅面前緣
    }
    stand(dt, level, tense) {
      const {P, spec} = this, {mesh} = P, holds = spec.strap !== undefined || spec.pole;
      // 跌坐：level 3 過一下就倒，坐在地上等車子穩了才慢慢站起來
      if (spec.falls && level > 2) { this.wait += dt; if (!this.down && this.wait > (spec.late ?? .15)) { this.down = clock; this.way = [Math.sign(push || 1)*(this.rows ? .25 : .82), this.rows ? -.97 : -.57]; } } else this.wait = 0;
      const falling = this.down && (level > 1 || clock - this.down < STAY);
      this.f = clamp(this.f + (falling ? dt/DOWN : -dt/UP));
      if (!falling && !this.f) this.down = 0;
      const {f} = this, [wx, wz] = this.way ?? [0, 0], low = ease((f - .3)/.6), a = this.a*(1 - low), tip = this.tip += ((falling ? Math.sin(Math.PI*clamp(f/.75))*.5 : 0) - this.tip)*(1 - Math.exp(-dt*14));
      const sitting = P.name.startsWith('sit');
      if (falling && f > .3 && !sitting) P.play('sit_chair_idle_neutral_01', {at:2, fade:DOWN*.5}); else if (!falling && f < .55 && sitting) P.play('idle_neutral_01', {at:1, fade:UP*.4});
      this.yaw = spec.yaw + wrap(Math.atan2(-wx, -wz) - spec.yaw)*ease(f/.45);
      // 站不穩就往被甩的那邊踏一步；抓著東西的只是歪過去
      const lx = a*(holds ? .16 : .2) + wx*tip, lz = wz*tip, tilt = Math.hypot(lx, lz), slip = a*(holds ? .06 : .05 + .2*tense);
      mesh.position.set(clamp(spec.x + slip + wx*.42*low, -.72, .72), 0, spec.z + wz*.42*low);
      mesh.quaternion.setFromAxisAngle(kit.v.set(0, 1, 0), this.yaw);
      if (tilt > 1e-4) mesh.quaternion.premultiply(kit.q.setFromAxisAngle(kit.v.set(lz/tilt, 0, -lx/tilt), tilt));
      mesh.updateMatrixWorld();
      this.shade.position.set(mesh.position.x, .012, mesh.position.z); this.shade.scale.setScalar(1 + low*.5);
      const [ahead, left] = this.own(a), hip = this.hips();
      P.torso = [ahead*.16 + tense*.12*(1 - low) + (falling ? Math.sin(Math.PI*clamp(f/.5))*.3 : Math.sin(Math.PI*f)*.45) - low*.32, left*.2];
      P.drop = mix(-.05*tense, FLOOR - hip, low);
      this.walk(dt, low);
      const arms = [], local = (x, y, z) => mesh.worldToLocal(kit.v.set(x, y, z)).toArray();
      if (spec.strap !== undefined) {
        const s = kit.room.straps[spec.strap], [x, y, z] = local(s.position.x + Math.sin(s.a)*.225, s.position.y - Math.cos(s.a)*.225, s.position.z), e = x > 0 ? 1 : -1, point = [e*.1, .97, .2], palm = [-e*.55, -.05, .83];
        arms.push({side:e > 0 ? 'l' : 'r', at:[x - point[0]*.085 - palm[0]*.03, y - point[1]*.085, z - point[2]*.085 - palm[2]*.03], elbow:[e*.9, -.8, -.1], point, palm, k:1, grab:true});
      } else if (spec.pole) for (const [k, dy] of [[1, 0], [tense, -.26]]) {
        const [px, pz, h] = spec.pole, [x, y, z] = local(px, h + (this.rows ? 0 : dy), pz + (this.rows ? dy*.5 : 0)), e = (dy ? -1 : 1)*(x > 0 ? 1 : -1), point = [-e*.5, .45, .75], palm = [-e*.85, 0, -.5];
        if (k > .02) arms.push({side:e > 0 ? 'l' : 'r', at:[x - point[0]*.085 - palm[0]*.03, y - point[1]*.085, z - point[2]*.085 - palm[2]*.03], elbow:[e*.9, -.8, -.1], point, palm, k, grab:true});
      }
      const used = arms.map(o => o.side), high = 1.32*P.look.tall/1.7;
      for (const [side, e] of [['l', 1], ['r', -1]]) if (!used.includes(side)) {
        const wave = Math.sin(clock*7 + e + this.i)*.1, k = Math.max(tense*.9, falling ? clamp(f*4) : 0)*(1 - low);
        if (k > .02) arms.push({side, at:[e*(.4 - e*left*.08), high - .2 + wave + e*left*.32, .27], elbow:[e*.8, -.9, -.4], point:[e*.55, .3, .6], palm:[e*.25, -.95, .2], k});   // 張開手平衡：被甩的那一邊低、另一邊高
        else if (low > .02 && e === (this.i%2 ? 1 : -1)) arms.push({side, at:[e*.33, .1, -.3], elbow:[e*.7, .3, -.7], point:[e*.45, -.35, -.8], palm:[0, -.9, -.3], k:ease((low - .3)/.6)});   // 一隻手撐在地上
      }
      if (arms.length) { P.arms = arms; P.grab = arms.filter(o => o.grab).map(({side, k}) => ({side, k})); }
    }
    // 腳踩在地板上，身體離得太遠才踏一步；跌坐時兩腳伸到前面
    walk(dt, low) {
      const {P, feet} = this, {mesh} = P, B = P.look.bind, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      P.feet = [15, 19].map((u, j) => {
        const e = B[(u + 2)*7 + 4] > 0 ? 1 : -1, high = B[(u + 2)*7 + 5], ox = e*(.1 + .07*this.grip), oz = e*.05*this.grip, x = mesh.position.x + ox*c + oz*s, z = mesh.position.z - ox*s + oz*c, o = feet[j] ??= {x, z, k:1};
        if (o.k >= 1 && !(feet[1 - j]?.k < 1) && Math.hypot(x - o.x, z - o.z) > .09) Object.assign(o, {k:0, fx:o.x, fz:o.z});
        if (o.k < 1) { o.k = Math.min(1, o.k + dt/.2); const k = ease(o.k); o.x = mix(o.fx, x, k); o.z = mix(o.fz, z, k); }
        const p = mesh.worldToLocal(kit.v.set(o.x, high + .07*Math.sin(Math.PI*o.k), o.z));
        return [mix(p.x, e*.15, low), mix(p.y, .09, low), mix(p.z, .47, low), 1];
      });
    }
    get x() { return this.P.mesh.position.x; }
    get z() { return this.P.mesh.position.z; }
  }

  // ── 備好：先編譯、把貼圖送上顯示卡，跳出來的那一格才不會頓
  function build(rows) {
    const {HalfFloatType, WebGLRenderTarget, PerspectiveCamera, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial} = T;
    const scene = new T.Scene(), sun = new T.DirectionalLight('#fff4e2', 1), target = new WebGLRenderTarget(16, 16, {type:HalfFloatType, samples:matchMedia('(pointer:fine)').matches ? 4 : 0}), eye = new PerspectiveCamera(46, 16/9, .1, 30);
    const paint = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({uniforms:{picture:{value:target.texture}}, depthTest:false, depthWrite:false,
      vertexShader:'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader:`varying vec2 at; uniform sampler2D picture;
void main() {
  vec3 c = texture2D(picture, at).rgb;
  gl_FragColor = vec4(c*(1. + c*.12)/(.86 + c*.3), 1.);
  #include <colorspace_fragment>
}`}));
    paint.frustumCulled = false;
    scene.background = new T.Color('#0f141b');
    sun.position.set(1.2, 5, 3);
    scene.add(new T.HemisphereLight('#f7f9ff', '#bdbab3', 2), sun);
    const dark = new ShaderMaterial({transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4, vertexShader:'varying vec2 q; void main() { q = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader:'varying vec2 q; void main() { gl_FragColor = vec4(0., 0., 0., .42*smoothstep(1., .1, length(q))); }'});
    kit = {rows, scene, target, eye, paint, dark, spot:new PlaneGeometry(.75, .75).rotateX(-Math.PI/2), flat:new OrthographicCamera(-1, 1, 1, -1, 0, 1), view:new T.Vector4(), v:new T.Vector3(), q:new T.Quaternion(), riders:[], room:null, ready:false};
    kit.room = room(rows);
    scene.add(kit.room.group);
    const list = rows ? COACH : COMMUTER;
    kit.riders = list.slice(0, list.length - FEW).map((spec, i) => new Rider(spec, i, rows));
    move(0, 0);
    aim();
    const {renderer} = w.lean90, mine = kit, was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    const done = renderer.compileAsync(scene, eye).catch(() => {});
    renderer.setRenderTarget(was);
    done.then(() => { mine.ready = true; });
  }
  function drop() {
    if (!kit) return;
    for (const {P} of kit.riders) P.dispose();
    kit.room.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    for (const o of [kit.target, kit.paint.geometry, kit.paint.material, kit.dark, kit.spot]) o.dispose();
    kit = null; count = 0;
  }

  // ── 一張
  function aim() {
    const {eye} = kit, shake = still.matches ? 0 : strength*.012;
    eye.position.set(.1 + shake*Math.sin(clock*17), (kit.rows ? 1.98 : 1.72) + shake*Math.sin(clock*23), 3.05);
    eye.up.set(-(still.matches ? 0 : push*.05), 1, 0);
    eye.lookAt(0, kit.rows ? .72 : .82, -1.2);
    eye.updateMatrixWorld();
  }
  function move(dt, level) {
    const {riders, room:{straps, view}} = kit, down = riders.find(r => r.f > .35);
    for (const s of straps) { for (let left = dt; left > 1e-4; left -= .03) { const h = Math.min(.03, left); s.w += ((push*.5*s.soft - s.a)*42 - s.w*2.2)*h; s.a += s.w*h; } s.rotation.z = s.a; }
    for (const r of riders) r.step(dt, level, down);
    view.uniforms.run.value = (view.uniforms.run.value + (want?.v ?? 0)*dt)%9000;
    view.uniforms.dark.value += ((want?.dark ? 1 : 0) - view.uniforms.dark.value)*(1 - Math.exp(-dt*4));
  }
  function shoot(state) {
    const {renderer} = w.lean90, {scene, target, eye, paint, flat, view, room} = kit, {canvas} = want, {width:W, height:H} = canvas, dom = renderer.domElement;
    if (dom.height < H || dom.width < W) return;
    if (target.width !== W || target.height !== H) { target.setSize(W, H); eye.aspect = W/H; eye.updateProjectionMatrix(); }
    room.view.uniforms.light.value = 1 - .95*(state.night || 0) - .45*(state.twilight || 0);
    const old = renderer.getRenderTarget(), {autoClear} = renderer, shadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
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
    } finally { renderer.setRenderTarget(old); renderer.autoClear = autoClear; renderer.shadowMap.autoUpdate = shadow; }
  }

  function frame(state) {
    const now = performance.now(), past = now - stamp, dt = w.core90.playing ? Math.min(.2, past/1000) : 0;
    stamp = now;
    if (past < 200) { if (drew) hot += (past - hot)*.15; else calm += (past - calm)*.08; }      // 畫這張的那一格明顯拖慢，就少畫幾張
    if (drew && calm && hot) every = Math.min(SLOW, Math.max(FAST, every*(hot - calm > 7 ? 1.06 : hot - calm < 3 ? .97 : 1)));
    drew = false;
    if (!want) { push = strength = api.jolt = 0; drop(); return; }
    // 彎道是往一邊甩；直線開太快是左右一直晃。level 越高晃得越兇
    const {level, kind, lean, rows} = want;
    clock += dt;
    strength += (level/3 - strength)*(1 - Math.exp(-dt*3));
    jerk = strength*(.34*Math.sin(clock*4.3) + .2*Math.sin(clock*7.9 + 1) + .12*Math.sin(clock*13.1 + 2))*(kind === 'fast' ? 1.5 : .55);
    push = clamp(-lean/FULL, -1.15, 1.15)*Math.min(1, level) + jerk;
    api.jolt = push;
    if (!T || !crew || !w.lean90) return;
    if (kit && kit.rows !== rows) drop();
    if (!kit) build(rows);
    gap += dt;
    if (!kit.ready || !want.canvas || now - last < every - 4) return;
    last = now;
    drew = true;
    move(Math.min(gap, .2), level);
    gap = 0;
    aim();
    shoot(state);
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    const out = light.apply(this, arguments);
    if (want || kit) try { frame(state); } catch (e) { console.warn('[車廂]', e); want = null; api.jolt = 0; api.cabin = () => 0; }
    return out;
  };
  // 回傳畫好幾張了，外殼等第一張好了才亮出來
  api.cabin = now => {
    want = now;
    if (now && !loading) loading = Promise.all([import(new URL('three.js', document.baseURI).href), import(new URL('../people/real/riders.mjs', here).href)]).then(async ([three, {load, wearOf}]) => { crew = {...await load(three, !!w.core90.trip.style.low), wearOf}; T = three; }).catch(e => console.warn('[車廂]', e));
    return now?.canvas ? count : 0;
  };
})();
