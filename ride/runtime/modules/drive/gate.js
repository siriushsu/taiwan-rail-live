// 檢查點的門：立在前方軌道上，車子從中間穿過去。外殼每格給 DriveScene.gate({dist, text})，沒有就給 null。
//   dist   離車頭幾公尺
//   text   橫梁牌子上的字；換了字就是下一道門
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  const HALF = 1.95, TOP = 4.5, POST = .16, SIGN = [3.2, .82];   // 半寬、橫梁高、柱子粗、牌子寬高，公尺。要塞得進捷運隧道
  const FAR = 700, PAST = 14;          // 幾公尺內才畫；車頭過去幾公尺才收，鏡頭在車頭後面
  const GONE = 400;                    // 機車在後面推的路段鏡頭朝後：門過去了才看得到，留到這麼遠才收
  const JUMP = 60;                     // 差這麼多才算換了地方
  const NAVY = '#12305c', LIGHT = '#ffd23f';
  const HIDDEN = /^(salon|left|right|outside)$/;
  let T = null, loading = null, door = null, want = null, held = null;

  function build() {
    const flat = {fog:false, toneMapped:false}, bar = new T.MeshBasicMaterial({...flat, color:LIGHT}), group = new T.Group();
    const canvas = document.createElement('canvas'), map = new T.CanvasTexture(canvas);
    canvas.width = 1024; canvas.height = 262;
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const board = new T.MeshBasicMaterial({...flat, map}), veil = new T.MeshBasicMaterial({...flat, color:LIGHT, transparent:true, opacity:.13, depthWrite:false, side:T.DoubleSide, forceSinglePass:true});
    const box = (wide, tall, x, y) => { const m = new T.Mesh(new T.BoxGeometry(wide, tall, POST), bar); m.position.set(x, y, 0); group.add(m); };
    for (const side of [-1, 1]) box(POST, TOP, side*HALF, TOP/2);
    box(HALF*2 + POST, POST, 0, TOP);
    const plate = new T.Mesh(new T.PlaneGeometry(...SIGN), board), film = new T.Mesh(new T.PlaneGeometry(HALF*2, TOP), veil);
    plate.position.set(0, TOP - SIGN[1]/2 - POST/2, POST/2 + .02);
    film.position.set(0, TOP/2, 0);
    group.add(plate, film);
    for (const m of [bar, board, veil]) m.userData.persist = true;   // 地景換段時不要連它一起收掉
    group.name = '檢查點';
    group.traverse(o => { o.frustumCulled = false; });
    door = {group, canvas, map, text:null};
  }
  function write(text) {
    const {canvas, map} = door, g = canvas.getContext('2d'), {width:W, height:H} = canvas;
    g.fillStyle = NAVY; g.fillRect(0, 0, W, H);
    g.lineWidth = 14; g.strokeStyle = '#fff'; g.strokeRect(14, 14, W - 28, H - 28);
    const font = px => { g.font = `900 ${px}px "PingFang TC","Hiragino Sans","Apple SD Gothic Neo","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif`; };
    font(150);
    font(Math.min(150, 150*(W - 110)/g.measureText(text).width));
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(text, W/2, H/2 + 6);
    map.needsUpdate = true;
    door.text = text;
  }

  function draw(scene, state) {
    const {trip} = w.core90, back = trip.reverse23, {s} = state;
    // 立好就不動。穿過去之後先留著，等鏡頭也過去、或倒推時看不清楚了，才換下一道；換站間里程與原點都不同，重新立
    if (held && (held.trip !== trip || s - held.at > (back ? GONE : PAST))) held = null;
    if (want?.trip === trip) {
      const at = s + want.dist;            // 不管鏡頭朝哪邊，車子都往里程增加的方向走
      // 遊戲先換到下一段、車窗頁還沒換過去時，那道門不在這一段裡，先不立
      if (at < trip.length && (!held || Math.abs(held.at - at) > JUMP && (held.text === want.text || held.at - s > JUMP))) held = {trip, at, text:want.text};
    }
    const near = held && held.at - s < FAR && !HIDDEN.test(w.views19?.choice ?? '') && !w.RideOutside?.on;
    if (near && !door) build();
    if (!door) return;
    const {group} = door;
    group.visible = !!near;
    if (!near) return;
    if (group.parent !== scene) scene.add(group);
    if (door.text !== held.text) write(held.text);
    if (w.ready90?.(group) === false) group.visible = false;   // 先編好再立起來，車子才不會頓一下
    const {x, y, z} = trip.at(held.at), b = trip.at(held.at + (back ? -2 : 2));
    group.position.set(x, y, z);
    group.rotation.y = Math.atan2(x - b.x, z - b.z);   // 牌子朝著看得到它的鏡頭：平常是開過來的車，倒推是開過去的車
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    if (T) { try { draw(lamp.parent, state); } catch (e) { console.warn('[檢查點]', e); T = null; } }
    return light.apply(this, arguments);
  };
  api.gate = now => {
    want = now && {...now, trip:w.core90?.trip};
    if (now && !loading) loading = import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(e => console.warn('[檢查點]', e));
  };
})();
