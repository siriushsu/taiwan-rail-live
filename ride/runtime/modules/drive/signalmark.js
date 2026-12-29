// 前方號誌的放大燈牌：真的號誌機照實景的大小，手機上遠遠只剩一個點，所以在它正上方立一塊看得清楚的。
// 燈的排法跟那一架一樣：進站、出發四燈，閉塞三燈，輕軌路口兩格：橫槓（停）和直槓（行）。
// 外殼每格給 DriveScene.signalmark({dist, aspect, kind, real, top})，不要了給 null。
//   dist   車頭離號誌幾公尺
//   aspect green yellow double red，輕軌 proceed stop
//   kind   home start block junction
//   real   實車：小一點
//   top    畫面最上面幾像素被卡片蓋住，牌子不要伸進去
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  const FAR = 900, NEAR = 35, GONE = 14;                   // 幾公尺內才畫；開到多近開始淡掉、多近收起來：這時真的燈已經夠大
  const BEYOND = 230;                                      // 線形最多畫到站中心再過去幾公尺，跟 stopmark.js 同一個數
  const HIDDEN = /^(salon|left|right|outside)$/;
  const LIT = {red:'#ff3b2f', yellow:'#ffb81f', green:'#1fe08a', stop:'#ff3b2f', proceed:'#1fe08a'};
  const LAYOUT = {home:['red', 'yellow', 'green', 'yellow'], start:['red', 'yellow', 'green', 'yellow'], block:['green', 'yellow', 'red'], junction:['stop', 'proceed']};
  let T = null, loading = null, kit = null, want = null, high = 0;
  addEventListener('resize', () => { high = 0; });

  const texture = (wide, tall, draw) => {
    const c = document.createElement('canvas');
    c.width = wide; c.height = tall;
    draw(c.getContext('2d'));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    return map;
  };
  // 一塊燈牌：深色燈箱、白框，下面一個尖角指著真的號誌機。at 是亮著的那顆離牌底幾成高，光暈要對準它
  function face(kind, aspect) {
    const lamps = LAYOUT[kind] ?? LAYOUT.block, W = 176, step = 126, box = lamps.length*step + 34, H = box + 60, on = [];
    const map = texture(W, H, g => {
      g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#fff'; g.fillStyle = '#12161b';
      g.beginPath(); g.roundRect(9, 9, W - 18, box, 78); g.moveTo(W/2 - 24, box + 6); g.lineTo(W/2, H - 9); g.lineTo(W/2 + 24, box + 6);
      g.stroke(); g.fill();
      g.fillRect(W/2 - 20, box - 4, 40, 16);
      lamps.forEach((c, i) => {
        const y = 26 + step*(i + .5), lit = c === aspect || aspect === 'double' && c === 'yellow', bar = kind === 'junction', wide = c === 'stop' ? 46 : 15, color = LIT[c];
        if (lit) on.push(y);
        g.shadowBlur = 0; g.fillStyle = '#2c333b';
        g.beginPath(); g.arc(W/2, y, 50, 0, 7); g.fill();
        if (!lit && !bar) return;
        const shine = g.createRadialGradient(W/2, y, 6, W/2, y, 58);
        shine.addColorStop(0, '#fff'); shine.addColorStop(.38, color); shine.addColorStop(1, color);
        if (lit) { g.shadowColor = color; g.shadowBlur = 26; }
        g.fillStyle = !lit ? '#4a525c' : bar ? '#fff' : shine;
        g.beginPath(); bar ? g.roundRect(W/2 - wide, y - 61 + wide, wide*2, 122 - wide*2, 12) : g.arc(W/2, y, 56, 0, 7); g.fill();
      });
    });
    return {map, ratio:W/H, at:1 - on[0]/H};
  }

  function build() {
    const clear = {fog:false, toneMapped:false, transparent:true, depthWrite:false, depthTest:false};
    const plane = new T.PlaneGeometry(1, 1).translate(0, .5, 0), board = new T.Mesh(plane, new T.MeshBasicMaterial(clear));
    const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({...clear, blending:T.AdditiveBlending, map:texture(128, 128, g => {
      const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.35, 'rgba(255,255,255,.32)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    })}));
    board.name = '號誌燈牌'; halo.name = '號誌燈牌的光';
    halo.renderOrder = 7; board.renderOrder = 8;
    for (const m of [board, halo]) { m.frustumCulled = false; m.material.userData.persist = true; }   // 地景換段時不要連它一起收掉
    kit = {board, halo, low:want.top ?? 0, faces:{}, spot:new T.Vector3(), top:new T.Vector3(), up:new T.Vector3(), side:new T.Vector3()};
  }

  // 立在哪：台鐵找那一架真的號誌機，輕軌找路口那支；沿線沒畫出來的（隧道裡）立在左邊
  function place(trip, at) {
    const mast = w.RideSignals?.state?.job?.plan.list.find(x => x.way > 0 && x.kind !== 'go' && x.q && Math.abs(x.s - at) < 60);
    if (mast) return kit.spot.set(...mast.q(0, mast.J, mast.tall ? 5.3 : 1.8));
    const tram = (w.RideWayside?.state.trams ?? []).find(x => x.trip === trip && Math.abs(x.s - at) < 60);
    if (tram) {
      const g = tram.go.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      g.boundingBox.getCenter(kit.spot);
      tram.go.localToWorld(kit.spot).y += .3;
      return kit.spot;
    }
    const {x, y, z} = trip.at(at), q = trip.at(at + 1), l = Math.hypot(q.x - x, q.z - z) || 1;
    return kit.spot.set(x + (q.z - z)/l*2.2, y + 3.6, z - (q.x - x)/l*2.2);
  }

  function draw(scene, camera, state) {
    const {trip} = w.core90, at = want?.trip === trip ? state.s + want.dist : NaN;
    const on = want?.dist > GONE && want.dist < FAR && at < trip.length + BEYOND && !HIDDEN.test(w.views19?.choice ?? '') && !w.RideOutside?.on;
    if (on && !kit) build();
    if (!kit) return;
    const {board, halo, faces, top, up, side} = kit;
    board.visible = halo.visible = !!on;
    if (!on) return;
    for (const m of [board, halo]) if (m.parent !== scene) scene.add(m);
    const {dist, aspect, kind, real} = want, look = faces[kind + aspect] ??= face(kind, aspect), spot = place(trip, at);
    if (board.material.map !== look.map) { board.material.map = look.map; board.material.needsUpdate = true; }
    high ||= innerHeight;
    // 畫面上多高（像素）：照短邊算，直拿、橫拿才一樣大。遠的小一點，越近越大
    const far = spot.distanceTo(camera.position), full = Math.min(112, Math.max(64, Math.min(innerWidth, high)*.15))*(real ? .7 : 1), px = full*(1 - .35*Math.min(1, far/FAR*1.4));
    const tall = px*far/(camera.projectionMatrix.elements[5]*high/2), show = Math.min(1, (dist - GONE)/(NEAR - GONE), (FAR - dist)/80);
    // 上面擺不下（橫拿時天空只有一小條）就往下放，同時讓到左邊，不壓在軌道上
    up.setFromMatrixColumn(camera.matrixWorld, 1); side.setFromMatrixColumn(camera.matrixWorld, 0);
    kit.low += ((want.top ?? 0) - kit.low)*.12;            // 卡片冒出來的時候慢慢讓開，不要跳一下
    const over = Math.max(0, px + kit.low + 8 - (1 - top.copy(spot).project(camera).y)/2*high), dot = tall/px;
    spot.addScaledVector(up, -over*dot).addScaledVector(side, -Math.min(over, px*look.ratio*.5 + 12)*dot);
    board.position.copy(spot); board.quaternion.copy(camera.quaternion); board.scale.set(tall*look.ratio, tall, 1);
    halo.position.copy(spot).addScaledVector(up, tall*look.at);
    halo.quaternion.copy(camera.quaternion); halo.scale.setScalar(tall*1.15);
    halo.material.color.set(LIT[aspect === 'double' ? 'yellow' : aspect]);
    board.material.opacity = show; halo.material.opacity = show*(real ? .4 : .75);
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    if (T) { try { draw(lamp.parent, camera, state); } catch (e) { console.warn('[號誌燈牌]', e); T = null; } }
    return light.apply(this, arguments);
  };
  api.signalmark = now => {
    want = now && {...now, trip:w.core90?.trip};
    if (now && !loading) loading = import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(e => console.warn('[號誌燈牌]', e));
  };
})();
