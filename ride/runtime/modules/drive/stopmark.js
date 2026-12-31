// 門框、停車標和白線在同一個里程。近到看不到軌道時，改看停站尺上的車頭與白線。
// 外殼每格給 DriveScene.stopmark({dist, tol, hit, text, real, side})，不要了給 null。
//   dist   車頭離停車點幾公尺，過頭是負的
//   tol    差幾公尺以內算停準
//   hit    現在就在格子裡
//   real   實車：只畫停止線與路旁的停車標；side 是車門那一側（left、right），標立在另一側
//   edge   畫面上方的卡片下緣（像素）
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  const BEYOND = 230;                                      // 停車點最多在站中心再過去幾公尺，跟 drive.js 同一個數
  const FAR = 700, HALF = 1.6, TOP = 3.1, POST = .15;      // 幾公尺內才畫；門框半寬、高、柱子粗，公尺。要塞得進月台門與隧道壁中間
  const PLATE = [2.7, 1.5], SMALL = 60;                     // 牌子寬高（公尺）；再遠在畫面上也至少這麼寬（像素）
  const RED = '#c9301f', GREEN = '#1b8448', LIFT = .1;
  const CLOSE = 6;                                         // 接近時先收門框，避免穿過或擋住視線
  const HIDDEN = /^(salon|left|right|outside)$/;
  let T = null, loading = null, kit = null, want = null, held = null;

  const paint = (wide, tall, draw) => {
    const c = document.createElement('canvas');
    c.width = wide; c.height = tall;
    draw(c.getContext('2d'));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return map;
  };
  const write = (g, text, x, y, room, size) => {
    const font = px => { g.font = `900 ${px}px "PingFang TC","Hiragino Sans","Apple SD Gothic Neo","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif`; };
    font(size);
    font(Math.min(size, size*room/g.measureText(text).width));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const {actualBoundingBoxAscent:up, actualBoundingBoxDescent:down} = g.measureText(text);
    g.fillText(text, x, y + (up - down)/2);
  };
  // 牌子：圓角色塊、白框，下面一個尖角指著軌道
  const plate = (text, color) => paint(540, 300, g => {
    g.fillStyle = color; g.strokeStyle = '#fff'; g.lineWidth = 16; g.lineJoin = 'round';
    g.beginPath(); g.roundRect(10, 10, 520, 218, 34); g.moveTo(218, 226); g.lineTo(270, 288); g.lineTo(322, 226);
    g.stroke(); g.fill();
    g.fillRect(222, 214, 96, 20);
    g.lineWidth = 5; g.beginPath(); g.roundRect(30, 30, 480, 178, 18); g.stroke();
    g.fillStyle = '#fff'; write(g, text, 270, 119, 430, 150);
  });
  const bands = color => paint(8, 128, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 128); g.fillStyle = color; for (const y of [0, 52, 104]) g.fillRect(0, y, 8, 26); });

  function build() {
    const flat = {fog:false, toneMapped:false}, clear = {...flat, transparent:true, depthWrite:false};
    const group = new T.Group(), board = new T.Group(), frame = new T.Group();
    group.name = '停車位置';
    const face = new T.MeshBasicMaterial({...clear, depthTest:false}), post = new T.MeshBasicMaterial(flat);
    for (const side of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(POST, TOP, POST), post); m.position.set(side*HALF, TOP/2, 0); frame.add(m); }
    const beam = new T.Mesh(new T.BoxGeometry(HALF*2 + POST, POST, POST), post);
    beam.position.set(0, TOP, 0);
    frame.add(beam);
    const sign = new T.Mesh(new T.PlaneGeometry(...PLATE), face);
    sign.position.set(0, PLATE[1]/2, 0);
    sign.renderOrder = 6;
    board.add(sign);
    group.add(frame, board);
    // 格子：uv.y 是離停車點幾公尺，往前是正的
    const g = new T.BufferGeometry(), rows = 13, index = [];
    for (let i = 0; i < rows - 1; i++) index.push(i*2, i*2 + 1, i*2 + 3, i*2, i*2 + 3, i*2 + 2);
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(rows*6), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(rows*4), 2));
    g.setIndex(index);
    const zone = new T.ShaderMaterial({...clear, side:T.DoubleSide, polygonOffset:true, polygonOffsetFactor:-5, polygonOffsetUnits:-10,
      uniforms:{tol:{value:1}, hit:{value:0}, real:{value:0}, dim:{value:1}, tint:{value:new T.Color(GREEN)}},
      vertexShader:'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader:`varying vec2 vAt; uniform float tol, hit, real, dim; uniform vec3 tint;
void main() {
  float e = fwidth(vAt.y) + 1e-4, side = abs(vAt.x), y = abs(vAt.y);
  float line = 1. - smoothstep(.18, .18 + e, y), border = 1. - smoothstep(.32 + e, .32 + 2.*e, y);
  float rim = max(smoothstep(tol - .22 - e, tol - .22, y), smoothstep(.93, .95, side));
  float bars = step(.5, fract((vAt.y + vAt.x*.8)*1.1));
  vec3 base = mix(tint*(1. + .35*hit), vec3(1.), rim)*dim;
  vec3 edge = mix(vec3(.015), tint, hit);
  gl_FragColor = vec4(mix(mix(base, edge, border), vec3(1.), line), max(border, (1. - real)*max(rim*.95, mix(.62 + .2*bars, .92, hit))));
  #include <colorspace_fragment>
}`});
    const mat = new T.Mesh(g, zone);
    mat.renderOrder = 6;
    // 實車的停車標：白底黑字，立在軌道旁
    const pole = new T.Group(), white = new T.MeshBasicMaterial({...clear, depthTest:false, map:paint(256, 256, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.lineWidth = 18; c.strokeStyle = c.fillStyle = '#15181c'; c.strokeRect(17, 17, 222, 222); write(c, '停', 128, 130, 170, 168); })});
    const stick = new T.Mesh(new T.CylinderGeometry(.04, .04, 1, 8), new T.MeshLambertMaterial({color:'#8b9097'})), card = new T.Mesh(new T.PlaneGeometry(.62, .62), white);
    stick.position.y = .5; card.position.set(0, 1.28, 0); card.renderOrder = 6;
    pole.add(stick, card);
    for (const o of [group, mat, pole]) o.traverse(m => { m.frustumCulled = false; if (m.material) m.material.userData.persist = true; });   // 地景換段時不要連它一起收掉
    kit = {drop:0, top:new T.Vector3(), group, board, frame, face, post, mat, pole, white, stick, card, looks:{red:null, green:bands(GREEN)}, words:null, hit:null};
    kit.looks.red = bands(RED);
  }
  function dress(hit) {
    const {text} = want;
    if (kit.words !== text) { for (const k of ['idle', 'done']) kit[k]?.dispose(); kit.idle = plate(text, RED); kit.done = plate(text, GREEN); kit.words = text; kit.hit = null; }
    if (kit.hit === hit) return;
    kit.hit = hit;
    kit.face.map = hit ? kit.done : kit.idle;
    kit.post.map = hit ? kit.looks.green : kit.looks.red;
    kit.face.needsUpdate = kit.post.needsUpdate = true;
  }

  function lay(trip, at, tol) {
    const {position, uv} = kit.mat.geometry.attributes, rows = position.count/2;
    for (let i = 0; i < rows; i++) {
      const d = (i/(rows - 1)*2 - 1)*tol, p = trip.at(at + d), {x, y, z} = p, q = trip.at(at + d + 1), l = Math.hypot(q.x - x, q.z - z) || 1, rx = -(q.z - z)/l, rz = (q.x - x)/l;
      for (const k of [0, 1]) { const o = (k*2 - 1)*1.4; position.setXYZ(i*2 + k, x + rx*o, y + LIFT, z + rz*o); uv.setXY(i*2 + k, k*2 - 1, d); }
    }
    position.needsUpdate = uv.needsUpdate = true;
    kit.laid = at;
  }

  // 每格直接問視窗多高，瀏覽器會先把外層整頁重新排版；大小有變再問。
  let tall0 = 0;
  addEventListener('resize', () => { tall0 = 0; });
  function draw(scene, camera, state) {
    const {trip} = w.core90, {s} = state;
    if (held && (!want || held.trip !== trip)) { held = null; if (kit) kit.track = null; }
    if (want?.trip === trip) {
      const at = s + want.dist;            // 車子都往里程增加的方向走
      if (at < trip.length + BEYOND) {
        held = {trip, at};
      }
    }
    const ahead = held && held.at - s, on = held && ahead < FAR && ahead > -40 && !HIDDEN.test(w.views19?.choice ?? '') && !w.RideOutside?.on;
    if (on && !kit) build();
    if (!kit) return;
    const {group, board, frame, face, post, mat, pole, white, stick, card} = kit, real = !!want?.real;
    group.visible = !!on && !real; mat.visible = !!on; pole.visible = !!on && real;
    if (!on) return;
    for (const o of [group, mat, pole]) if (o.parent !== scene) scene.add(o);
    const back = trip.reverse23 ? -1 : 1, eye = camera.position, night = w.RideEnv?.look?.N || 0;
    const spot = held.at, p = trip.at(spot), {x, y, z} = p, q = trip.at(spot + back*2), qx = q.x - x, qz = q.z - z, turn = Math.atan2(-qx, -qz), far = Math.hypot(x - eye.x, z - eye.z);
    const high = tall0 ||= innerHeight, px = camera.projectionMatrix.elements[5]*high/2;                                   // 一公尺在一公尺外是幾個像素
    const u = mat.material.uniforms;
    mat.visible = ahead < 260;
    u.tol.value = want.tol; u.hit.value = want.hit ? 1 : 0; u.dim.value = 1 - .16*night; u.real.value = +real;
    if (mat.visible && (kit.track !== trip || kit.tol !== want.tol || Math.abs(kit.laid - spot) > .001)) {
      lay(trip, spot, want.tol); kit.track = trip; kit.tol = want.tol;
    }
    if (real) {
      pole.visible = far > 2 && ahead*back >= 0;
      const l = Math.hypot(qx, qz) || 1, right = (want.side === 'left' ? 1 : -1)*1.75, k = Math.min(4, Math.max(1, far*22/px/.62));   // 只加大到看得清楚
      pole.position.set(x - qz/l*right, y, z + qx/l*right);
      pole.rotation.y = turn;
      // 月台門與上方卡片可能遮住牌面，沿柱子降下來，里程不動。
      const seen = (1 - kit.top.copy(pole.position).setY(y + 1.9 + .62*k).project(camera).y)*high/2;
      const height = Math.max(.2, 1.9 - Math.max(0, ((want.edge || 0) + 4 - seen)*far/px));
      stick.scale.y = height; stick.position.y = height/2;
      card.scale.setScalar(k); card.position.y = height + .31*k;
      white.color.setScalar(1 - .35*night);
      return;
    }
    const shade = 1 - .16*night;
    dress(!!want.hit);
    group.position.set(x, y, z);
    group.rotation.y = turn;
    frame.visible = far < 160;
    group.visible &&= far > CLOSE && ahead*back > 0 && !trip.reverse23;
    const size = Math.max(1, far*SMALL/px/PLATE[0]), tall = PLATE[1]*size, hang = TOP - PLATE[1], seen = (1 - kit.top.set(x, y + hang + tall, z).project(camera).y)*high/2;
    kit.drop += (Math.min(hang + tall, Math.max(0, ((want.edge || 0) + 8 - seen)*far/px)) - kit.drop)*.2;   // 平常掛在門框裡，被卡片蓋到才往下
    board.position.y = hang - kit.drop;
    board.scale.setScalar(size);
    face.opacity = far > 400 ? .8 : 1;
    face.color.setScalar(shade); post.color.setScalar(shade);
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    if (T) { try { draw(lamp.parent, camera, state); } catch (e) { console.warn('[停車位置]', e); T = null; } }
    return light.apply(this, arguments);
  };
  api.stopmark = now => {
    want = now && {...now, trip:w.core90?.trip};
    if (now && !loading) loading = import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(e => console.warn('[停車位置]', e));
  };
})();
