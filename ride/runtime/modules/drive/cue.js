// 畫在前方軌道上的提示：一塊字牌鋪在軌道上，後面接一排記號；該煞車的那一段軌道塗紅，塗到停車點為止。
// 外殼每格給 DriveScene.cue({id, text, urge, zone})，id 是 go、coast、slow、horn，沒有要說的給 null。
//   text   字牌上的字；null 是不擺字牌，只畫要煞車的那一段
//   urge   還沒照做，字牌閃爍；照做了就變淡
//   zone   [從車頭前幾公尺開始煞, 到幾公尺]，沒有就 null
// 鍋爐或長車頭擋住前方的駕駛室，字牌自己挪到看得到的那一邊。
// 機車在後面推的路段鏡頭朝後，字牌鋪在剛走過的軌道上：箭頭朝自己這邊跑，才是車子走的方向；要煞車的那一段在背後，不塗。
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  // 距離都用「眼睛離軌面幾公尺」的倍數，坐得高低不同，字牌在畫面上的位置才一樣
  const NEAR = 3.9, FAR = 9.5;         // 字牌的下緣與上緣
  const FIRST = 10, LAST = 210;        // 記號從哪裡（倍數）鋪到幾公尺外
  const WIDE = 2.2, ASIDE = 1.7, MARKS = 1.2, LIFT = .09;   // 字牌半寬、挪到旁邊時的半寬、記號半寬、離軌面的高度，公尺
  const shift = (way, d) => way && way*Math.max(0, 3 - .04*d);   // 挪到旁邊時離軌道中心多遠，越遠越靠回軌道
  const BLINK = 1.5;                   // 一秒閃幾下，三下以上會讓人不舒服
  const TINT = {go:'#1b8448', coast:'#1f62ad', slow:'#c9301f', horn:'#f0b92f'};
  const MARK = {go:0, coast:1, slow:2, horn:1};
  const HIDDEN = /^(salon|left|right|outside)$/;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), calm = {matches:reduced.matches};   // 每格直接讀 matches 會逼瀏覽器重算樣式
  reduced.addEventListener?.('change', () => { calm.matches = reduced.matches; });
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  let T = null, kit = null, want = null, shown = null, stamp = 0, age = 0, flow = 0;
  const signs = new Map();

  // 字牌：車站牌的樣子，圓角色塊、白框、粗字
  function sign(id, text) {
    const key = id + text;
    if (signs.has(key)) return signs.get(key);
    const c = document.createElement('canvas'), g = c.getContext('2d'), W = c.width = 512, H = c.height = 280, dark = id === 'horn';
    g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 40); g.fillStyle = TINT[id]; g.fill();
    g.lineWidth = 12; g.strokeStyle = dark ? '#2a1f00' : '#fff'; g.stroke();
    const font = px => { g.font = `900 ${px}px "PingFang TC","Hiragino Sans","Apple SD Gothic Neo","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif`; };
    font(200);
    font(Math.min(200, 200*(W - 76)/g.measureText(text).width));
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = dark ? '#2a1f00' : '#fff';
    const {actualBoundingBoxAscent:up, actualBoundingBoxDescent:down} = g.measureText(text);
    g.fillText(text, W/2, H/2 + (up - down)/2);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    signs.set(key, map);
    return map;
  }

  // rows 列、每列左右兩點的長條，每格把點搬到軌道上
  function strip(rows, material) {
    const g = new T.BufferGeometry(), at = new T.BufferAttribute(new Float32Array(rows*6), 3), uv = new T.BufferAttribute(new Float32Array(rows*4), 2), index = [];
    for (const a of [at, uv]) a.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < rows - 1; i++) index.push(i*2, i*2 + 1, i*2 + 3, i*2, i*2 + 3, i*2 + 2);
    g.setAttribute('position', at); g.setAttribute('uv', uv); g.setIndex(index);
    const mesh = new T.Mesh(g, material);
    Object.assign(mesh, {name:'軌道提示', frustumCulled:false, renderOrder:5});
    material.userData.persist = true;  // 地景換段時不要連它一起收掉
    return mesh;
  }
  function build() {
    const how = {transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8, fog:false, toneMapped:false};
    const board = new T.MeshBasicMaterial({...how, depthTest:false});   // 比軌道寬，不關掉會被月台切掉兩邊
    // uv.x 左右 -1 到 1、uv.y 離車頭幾公尺
    const marks = new T.ShaderMaterial({...how, uniforms:{tint:{value:new T.Color()}, red:{value:new T.Color(TINT.slow)}, form:{value:0}, alpha:{value:0}, flow:{value:0}, way:{value:1}, zone:{value:new T.Vector2(1e6, 1e6)}, reach:{value:new T.Vector2(30, 75)}},
      vertexShader:'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader:`varying vec2 vAt; uniform vec3 tint, red; uniform float form, alpha, flow, way; uniform vec2 zone, reach;
float band(float x, float a, float b) { float e = fwidth(x) + 1e-4; return smoothstep(a - e, a + e, x) - smoothstep(b - e, b + e, x); }
void main() {
  float side = abs(vAt.x), edge = 1. - smoothstep(.9, 1., side), y = vAt.y;
  float soft = clamp(1.4 - fwidth(y)/5., 0., 1.);                        // 遠處的記號擠在一起就糊成一片，不閃
  float k = form < .5 ? band(fract((way*y + side*2.6 - flow)/5.), .0, .46) : form < 1.5 ? band(fract(y/5.), .3, .62)*(1. - smoothstep(.2, .24, side)) : 0.;
  vec4 c = vec4(tint, mix(.4, k, soft)*edge*alpha*(1. - smoothstep(reach.x, reach.y, y)));
  float within = step(zone.x, y)*step(y, zone.y);
  if (within > 0.) {
    float bars = mix(.55, band(fract(y/4.), .0, .6), soft), ends = max(1. - smoothstep(1.2, 1.5, y - zone.x), 1. - smoothstep(1., 1.3, zone.y - y));
    c = vec4(mix(red, vec3(1.), ends), max(bars*.72, ends*.95)*edge);
  }
  if (c.a < .004) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`});
    kit = {board:strip(14, board), marks:strip(34, marks)};
  }

  // 把長條的每一列放到軌道上。far 第幾列離車頭幾公尺，v 是貼圖的縱向座標
  const p = {x:0, y:0, z:0}, q = {x:0, y:0, z:0};
  function lay(mesh, trip, s, way, far, v, off, half, wide) {
    trip = trip.through1227 ?? trip;   // 高鐵通過不停的站，走的是中間那股
    const {position:at, uv} = mesh.geometry.attributes, rows = at.count/2;
    for (let i = 0; i < rows; i++) {
      const d = far(i/(rows - 1)), a = trip.at(s + way*d);
      Object.assign(p, {x:a.x, y:a.y, z:a.z});
      const b = trip.at(s + way*(d + 2));
      Object.assign(q, {x:b.x - p.x, z:b.z - p.z});
      const l = Math.hypot(q.x, q.z) || 1, rx = -q.z/l, rz = q.x/l, o = off(d);
      for (const k of [0, 1]) {
        const x = o + (k ? half : -half);
        at.setXYZ(i*2 + k, p.x + rx*x, p.y + LIFT, p.z + rz*x);
        uv.setXY(i*2 + k, wide ? k*2 - 1 : k, v(d));
      }
    }
    at.needsUpdate = uv.needsUpdate = true;
  }

  // 從這間駕駛室看出去，字牌放中間、左邊還是右邊看得最清楚：對字牌上九個點拉直線，看有沒有被駕駛室或車頭擋住、有沒有在畫面外
  const places = new WeakMap();
  function side(camera, h) {
    const kit = w.DriveCab, cab = kit?.now;
    if (!cab || w.views19?.choice !== 'pano') return 0;
    const seen = places.get(cab) ?? places.set(cab, {}).get(cab), key = camera.aspect.toFixed(1);
    if (key in seen) return seen[key];
    const eye = new T.PerspectiveCamera(50, camera.aspect, .01, 100), {parent} = cab.group, ray = new T.Raycaster();
    if (!parent) return 0;
    kit.gaze(cab, eye, w.core90.trip.style?.eye ?? 2.59);
    eye.updateMatrixWorld();
    parent.updateMatrixWorld(true);
    const solid = [];
    cab.group.traverse(o => { if (o.isMesh && !o.material.transparent) solid.push(o); });
    const clear = way => [NEAR*1.15, NEAR*1.45, FAR*.9].flatMap(k => [-.8, 0, .8].map(x => {
      const p = new T.Vector3(shift(way, k*h) + x*(way ? ASIDE : WIDE), eye.position.y - h + LIFT, eye.position.z - k*h), q = p.clone().project(eye);
      if (Math.abs(q.x) > .97 || Math.abs(q.y) > .97) return 0;
      ray.set(eye.position, p.sub(eye.position).normalize());
      return ray.intersectObjects(solid, false).length ? 0 : 1;
    })).reduce((a, b) => a + b);
    const mid = clear(0), left = clear(-1), right = clear(1);
    return seen[key] = mid + 2 >= Math.max(left, right) ? 0 : left >= right ? -1 : 1;
  }

  function draw(scene, camera, state) {
    const now = performance.now(), dt = Math.min(.1, (now - stamp)/1000), {trip, playing} = w.core90, back = trip.reverse23;
    stamp = now;
    const on = want && !(back && !want.text) && !HIDDEN.test(w.views19?.choice ?? '') && !w.RideOutside?.on;
    if (on && !kit) build();
    if (!kit) return;
    const {board, marks} = kit;
    for (const m of [board, marks]) { m.visible = !!on; if (on && m.parent !== scene) scene.add(m); }
    if (!on) { shown = null; return; }
    const {text, urge} = want, zone = back ? null : want.zone, u = marks.material.uniforms;
    if (want.id + text !== shown) {
      shown = want.id + text; age = 0;
      if (text) { board.material.map = sign(want.id, text); board.material.needsUpdate = true; }
      u.tint.value.set(TINT[want.id]);
      u.form.value = text ? MARK[want.id] : 2;
    }
    if (playing) { age += dt; flow += dt*9; }
    const {s} = state, way = back ? -1 : 1, here = (trip.through1227 ?? trip).at(s), eye = camera.position, h = clamp(eye.y - here.y, 1.6, 4);
    // 閃爍：還沒照做就一直閃；照做了變淡，外殼幾秒後收掉
    const beat = calm.matches ? 1 : .62 + .38*Math.cos(age*BLINK*Math.PI*2), rest = age < 1.5 ? .85 : .5, place = side(camera, h);
    // 剛做好的先編好再露面，車子才不會頓一下
    marks.visible = w.ready90?.(marks) !== false;
    board.visible = !!text && w.ready90?.(board) !== false && !(zone && zone[1] < FAR*h + 5);   // 快到停車點了，留給停車線
    board.material.opacity = urge ? beat : rest;
    u.alpha.value = urge ? .5 + .4*beat : rest;
    u.flow.value = calm.matches ? 0 : flow%5;
    u.way.value = way;
    u.reach.value.set(FIRST*h, 27*h);
    u.zone.value.set(...(zone ?? [1e6, 1e6]));
    const [a, b] = [1/NEAR, 1/FAR], from = zone && !text ? NEAR : board.visible ? FIRST : NEAR;
    // 每一列在畫面上等高：離得越遠，一列蓋住的軌道越長
    if (board.visible) lay(board, trip, s, way, k => h/(a + (b - a)*k), d => (a - h/d)/(a - b), d => shift(place, d), place ? ASIDE : WIDE, false);
    lay(marks, trip, s, way, k => from*h*(LAST/from/h)**k, d => d, () => 0, MARKS, true);
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    if (T) { try { draw(lamp.parent, camera, state); } catch (e) { console.warn('[軌道提示]', e); T = null; } }
    return light.apply(this, arguments);
  };
  api.cue = now => {
    want = now;
    if (now && !kit) loading ??= import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(e => console.warn('[軌道提示]', e));
  };
  let loading = null;
})();
