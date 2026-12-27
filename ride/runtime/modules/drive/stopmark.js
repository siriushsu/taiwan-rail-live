// 停車的地方：軌道上一塊綠格子，中間白線是車頭要對到的位置；格子後面立一道紅白門框，裡面掛「停車」牌，停進格子裡整組變綠。
// 外殼每格給 DriveScene.stopmark({dist, tol, hit, text, real, side})，不要了給 null。
//   dist   車頭離停車點幾公尺，過頭是負的
//   tol    差幾公尺以內算停準
//   hit    現在就在格子裡
//   edge   畫面上面多高（像素）被卡片蓋住，牌子要掛低一點才看得到
//   real   實車：只在軌道旁立一支停車標；side 是車門那一側（left、right），標立在另一側
// 門框立在格子再過去一點：停準的時候格子已經在車頭底下，看得到的是這道門框。車子不會穿過它，開走之前就收掉。
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  const BEYOND = 230;                                      // 停車點最多在站中心再過去幾公尺，跟 drive.js 同一個數
  const FAR = 700, HALF = 1.6, TOP = 3.1, POST = .15;      // 幾公尺內才畫；門框半寬、高、柱子粗，公尺。要塞得進月台門與隧道壁中間
  const PLATE = [2.7, 1.5], SMALL = 60;                     // 牌子寬高（公尺）；再遠在畫面上也至少這麼寬（像素）
  const SILL = 3.9;                                        // 眼睛高度的幾倍以外才看得到軌道，跟軌道提示（cue.js）同一個數
  const RED = '#c9301f', GREEN = '#1b8448', LIFT = .1;
  const CLOSE = 6;                                         // 過頭的時候門框離眼睛不到幾公尺就收掉，免得糊在臉上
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
    const g = new T.BufferGeometry(), rows = 12, index = [];
    for (let i = 0; i < rows - 1; i++) index.push(i*2, i*2 + 1, i*2 + 3, i*2, i*2 + 3, i*2 + 2);
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(rows*6), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(rows*4), 2));
    g.setIndex(index);
    const zone = new T.ShaderMaterial({...clear, side:T.DoubleSide, polygonOffset:true, polygonOffsetFactor:-5, polygonOffsetUnits:-10,
      uniforms:{tol:{value:1}, hit:{value:0}, dim:{value:1}, tint:{value:new T.Color(GREEN)}},
      vertexShader:'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader:`varying vec2 vAt; uniform float tol, hit, dim; uniform vec3 tint;
void main() {
  float e = fwidth(vAt.y) + 1e-4, side = abs(vAt.x), y = abs(vAt.y);
  float line = 1. - smoothstep(.16, .16 + e, y), rim = max(smoothstep(tol - .22 - e, tol - .22, y), smoothstep(.93, .95, side));
  float bars = step(.5, fract((vAt.y + vAt.x*.8)*1.1)), white = max(line, rim);
  gl_FragColor = vec4(mix(tint*(1. + .35*hit), vec3(1.), white)*dim, max(white*.95, mix(.62 + .2*bars, .92, hit)));
  #include <colorspace_fragment>
}`});
    const mat = new T.Mesh(g, zone);
    mat.renderOrder = 6;
    // 實車的停車標：白底黑字，立在軌道旁
    const pole = new T.Group(), white = new T.MeshBasicMaterial({map:paint(256, 256, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.lineWidth = 18; c.strokeStyle = c.fillStyle = '#15181c'; c.strokeRect(17, 17, 222, 222); write(c, '停', 128, 130, 170, 168); })});
    const stick = new T.Mesh(new T.CylinderGeometry(.04, .04, 1, 8), new T.MeshLambertMaterial({color:'#8b9097'})), card = new T.Mesh(new T.PlaneGeometry(.62, .62), white);
    stick.position.y = .5; card.position.set(0, 1.28, .05);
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
    if (held && (!want || held.trip !== trip)) held = null;
    if (want?.trip === trip) {
      const at = s + want.dist;            // 車子都往里程增加的方向走
      if (at < trip.length + BEYOND) {
        // 立好就不跟著每格的誤差抖，差一點點慢慢收
        if (!held || Math.abs(held.at - at) > 6) held = {trip, at};
        else held.at += (at - held.at)*.06;
      }
    }
    const ahead = held && held.at - s, on = held && ahead < FAR && ahead > -40 && !HIDDEN.test(w.views19?.choice ?? '') && !w.RideOutside?.on;
    if (on && !kit) build();
    if (!kit) return;
    const {group, board, frame, face, post, mat, pole, white, stick, card} = kit, real = !!want?.real;
    group.visible = mat.visible = !!on && !real; pole.visible = !!on && real;
    if (!on) return;
    for (const o of [group, mat, pole]) if (o.parent !== scene) scene.add(o);
    const back = trip.reverse23 ? -1 : 1, here = trip.at(s), eye = camera.position, h = Math.min(4, Math.max(1.6, eye.y - here.y)), night = w.RideEnv?.look?.N || 0;
    // 停準時要離眼睛多遠，整支才在畫面裡：看得到軌道的地方以外，左右也裝得下
    const wide = Math.tan(camera.fov*Math.PI/360)*camera.aspect, behind = Math.hypot(eye.x - here.x, eye.z - here.z), room = Math.min(17, Math.max(SILL*h, (HALF + .5)/wide)) - behind;
    const spot = held.at + back*room, p = trip.at(spot), {x, y, z} = p, q = trip.at(spot + back*2), qx = q.x - x, qz = q.z - z, turn = Math.atan2(-qx, -qz), far = Math.hypot(x - eye.x, z - eye.z);
    const high = tall0 ||= innerHeight, px = camera.projectionMatrix.elements[5]*high/2;                                   // 一公尺在一公尺外是幾個像素
    if (!real && trip.reverse23 && !want.hit && ahead > 0) { group.visible = mat.visible = false; return; }   // 往背後開：停車點還在背後，等車子進了範圍才出現
    if (real) {
      const l = Math.hypot(qx, qz) || 1, right = (want.side === 'left' ? 1 : -1)*1.75, k = Math.min(4, Math.max(1, far*22/px/.62));   // 只加大到看得清楚
      pole.position.set(x - qz/l*right, y, z + qx/l*right);
      pole.rotation.y = turn;
      stick.scale.y = 1.9; stick.position.y = .95;
      card.scale.setScalar(k); card.position.y = 1.9 + .31*k;
      white.color.setScalar(1 - .35*night);
      return;
    }
    const shade = 1 - .16*night;
    dress(!!want.hit);
    group.position.set(x, y, z);
    group.rotation.y = turn;
    frame.visible = far < 160;
    group.visible &&= far > CLOSE;
    const size = Math.max(1, far*SMALL/px/PLATE[0]), tall = PLATE[1]*size, hang = TOP - PLATE[1], seen = (1 - kit.top.set(x, y + hang + tall, z).project(camera).y)*high/2;
    kit.drop += (Math.min(hang + tall, Math.max(0, ((want.edge || 0) + 8 - seen)*far/px)) - kit.drop)*.2;   // 平常掛在門框裡，被卡片蓋到才往下
    board.position.y = hang - kit.drop;
    board.scale.setScalar(size);
    face.opacity = far > 400 ? .8 : 1;
    face.color.setScalar(shade); post.color.setScalar(shade);
    const u = mat.material.uniforms;
    mat.visible = ahead < 260;
    u.tol.value = want.tol; u.hit.value = want.hit ? 1 : 0; u.dim.value = shade;
    if (mat.visible && !(Math.abs(kit.laid - held.at) < .02)) lay(trip, held.at, want.tol);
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
