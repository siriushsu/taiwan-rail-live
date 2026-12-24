// 沿線的老站房：換成 App「歷史車站」那批有材質的模型。檔案由 scripts/build_ride_heritage.mjs 產生。
// 只收列車會從旁邊經過、場景裡原本沒有的四座。合興不換：現場還有月台邊的紅瓦站房，場景裡畫的是那一棟。
// 模型是東、北、上座標（公尺），at 是原點的經緯度。
;(() => {
  'use strict';
  const SITES = [
    { id: 'shanjia-old', at: [121.3927955832114, 24.972590044833833] },
    { id: 'beimen-old', at: [120.45463, 23.4873] },
    { id: 'takao-old', at: [120.27556159946863, 22.621731544404497] },
    { id: 'guanshan-old', at: [121.16469550611846, 23.046678253009546] }
  ];
  const NEAR = 90, base = new URL('./models/', document.currentScript.src);
  const S = { on: true, scenes: 0, placed: [], errors: [] };
  let T = null, held = null; // held：現在場景裡的那一座

  // 經緯度轉 TM2（GRS80、中央經線 121 度），跟場景的座標同一套
  function tm2([lng, lat]) {
    const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), ep = e2 / (1 - e2), k = .9999, R = Math.PI / 180, p = lat * R, l = (lng - 121) * R;
    const s = Math.sin(p), c = Math.cos(p), t = (s / c) ** 2, n = a / Math.sqrt(1 - e2 * s * s), C = ep * c * c, A = l * c;
    const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p)
      + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
    return [250000 + k * n * (A + (1 - t + C) * A ** 3 / 6), k * (M + n * s / c * (A * A / 2 + (5 - t + 9 * C + 4 * C * C) * A ** 4 / 24))];
  }
  for (const q of SITES) q.xy = tm2(q.at);

  function nearest(trip) { // 兩端多看一點：站房常在月台外面，屬於前後兩段路
    let best = null;
    const n = Math.ceil(trip.length / 20);
    for (let i = 0; i <= n; i++) {
      const s = trip.length * i / n, p = trip.position(s), reach = i && i < n ? NEAR : 160;
      for (const q of SITES) { const d = Math.hypot(p[0] - q.xy[0], p[1] - q.xy[1]); if (d < reach && (!best || d < best.d)) best = { q, d, s }; }
    }
    return best;
  }

  const packs = new Map();
  function pack(id) {
    if (!packs.has(id)) packs.set(id, read(id).catch(e => { packs.delete(id); throw e; }));
    return packs.get(id);
  }
  async function read(id) {
    const res = await fetch(new URL(id + '.bin', base));
    if (!res.ok) throw Error(id + ' ' + res.status);
    const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    const cut = (i, A) => new A(buf, 4 + n + head.parts[i][0], head.parts[i][1] / A.BYTES_PER_ELEMENT);
    const { lo, hi, vertices } = head, q = cut(0, Uint16Array), m = cut(1, Int8Array), c = cut(3, Uint8Array);
    const lin = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
    const P = new Float32Array(vertices * 3), N = new Int8Array(vertices * 3), C = new Float32Array(vertices * 3), at = (i, a) => lo[a] + q[i * 4 + a] / 65535 * (hi[a] - lo[a]);
    for (let i = 0; i < vertices; i++) { // 東、北、上換成場景的 x、-z、y
      P[i * 3] = at(i, 0); P[i * 3 + 1] = at(i, 2); P[i * 3 + 2] = -at(i, 1);
      N[i * 3] = m[i * 4]; N[i * 3 + 1] = m[i * 4 + 2]; N[i * 3 + 2] = -m[i * 4 + 1];
      for (let a = 0; a < 3; a++) C[i * 3 + a] = lin[c[i * 4 + a]];
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 3, true));
    g.setAttribute('uv', new T.BufferAttribute(cut(2, Float32Array), 2));
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    g.setIndex(new T.BufferAttribute(cut(4, head.wide ? Uint32Array : Uint16Array), 1));
    head.groups.forEach((k, i) => g.addGroup(k.start, k.count, i));
    g.computeBoundingSphere();
    // 手機的貼圖減半，記憶體用量只剩四分之一
    const small = matchMedia('(pointer:coarse)').matches, color = new Set(head.groups.map(k => k.base));
    const maps = await Promise.all(head.parts.slice(5).map(async (_, i) => {
      const blob = new Blob([cut(i + 5, Uint8Array)], { type: 'image/webp' }), how = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
      let pic = await createImageBitmap(blob, how);
      if (small && pic.width > 256) { const w = pic.width >> 1, h = pic.height >> 1; pic.close(); pic = await createImageBitmap(blob, { ...how, resizeWidth: w, resizeHeight: h }); }
      const t = new T.Texture(pic);
      t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (color.has(i)) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
      return t;
    }));
    return { id, head, geometry: g, maps };
  }

  function drop() {
    if (!held) return;
    const h = held; held = null;
    h.mesh.removeFromParent(); for (const m of h.mesh.material) m.dispose();
  }
  function free(keep) { // 離開那一段就把模型還給系統
    for (const [id, p] of packs) if (id !== keep) { packs.delete(id); p.then(k => { k.geometry.dispose(); for (const t of k.maps) { t.dispose(); t.image.close?.(); } }, () => {}); }
  }

  const frame = () => new Promise(requestAnimationFrame), pause = ms => new Promise(r => setTimeout(r, ms));
  let warm = null; // 貼圖已經上傳、知道高度的那一座：換到下一段路時當格就能放回去
  async function mount(scene, trip, alive) {
    drop();
    const hit = nearest(trip); free(hit?.q.id);
    if (!hit) { warm = null; return; }
    if (warm?.pack.id === hit.q.id) return put(scene, trip, hit, warm);
    warm = null;
    await pause(2500); if (!alive()) return; // 先讓過場與近處的場景載完
    T ||= await import(new URL('three.js', document.baseURI));
    const k = await pack(hit.q.id); if (!alive()) return;
    for (const t of k.maps) { window.lean90.renderer.initTexture(t); await frame(); if (!alive()) return; } // 一格上傳一張，不卡住畫面
    // 高度看四角與中間的地面，地面還沒載入就等
    let floor = null;
    for (let i = 0; i < 40 && alive(); i++) {
      floor = ground(scene, seat(trip, hit), k.head.lo, k.head.hi); if (floor != null) break;
      await pause(500);
    }
    if (floor == null || !alive()) return;
    warm = { pack: k, floor }; put(scene, trip, hit, warm);
  }
  const seat = (trip, hit) => { const [east, north] = trip.position(0); return { x: hit.q.xy[0] - east, z: north - hit.q.xy[1] }; };
  function put(scene, trip, hit, { pack: k, floor }) {
    const glass = [], tex = i => i < 0 ? null : k.maps[i], at = seat(trip, hit);
    const mesh = new T.Mesh(k.geometry, k.head.groups.map(g => {
      const m = new T.MeshStandardMaterial({ map: tex(g.base), normalMap: tex(g.normal), roughnessMap: tex(g.rough), roughness: g.roughness, metalness: g.metal * .4, vertexColors: true });
      m.normalScale.setScalar(g.strength);
      if (g.surface === 'glass') { m.emissive.set(0xffb066); glass.push(m); }
      return m;
    }));
    mesh.name = 'heritageHall'; mesh.receiveShadow = true;
    mesh.position.set(at.x, floor, at.z); mesh.updateMatrixWorld(true); mesh.matrixAutoUpdate = false;
    held = { mesh, glass, id: k.id }; tend(); scene.add(mesh);
    S.placed.push({ id: k.id, s: hit.s, d: Math.round(hit.d), floor: +floor.toFixed(2) }); if (S.placed.length > 20) S.placed.shift();
  }
  function tend() { // 夜裡窗戶透出燈光
    if (held) for (const m of held.glass) m.emissiveIntensity = 1.1 * (window.RideEnv2?.look?.F?.N ?? 0);
  }
  function ground(scene, at, lo, hi) {
    const land = [], H = [], rc = new T.Raycaster(), v = new T.Vector3(), down = new T.Vector3(0, -1, 0);
    scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.name === 'ground' && o.visible) land.push(o); });
    if (!land.length) return null;
    for (const [a, b] of [[lo[0], lo[1]], [lo[0], hi[1]], [hi[0], lo[1]], [hi[0], hi[1]], [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]]) {
      rc.set(v.set(at.x + a, 9000, at.z - b), down); const h = rc.intersectObjects(land, false)[0]; if (h) H.push(h.point.y);
    }
    return H.length < 3 ? null : H.sort((a, b) => a - b)[H.length >> 1];
  }

  let last = null;
  function watch() {
    requestAnimationFrame(watch);
    const c = window.core90, scene = window.lean90?.scene;
    if (!S.on || !scene || scene === last || !c?.trip?.position || c.changing) return;
    last = scene; S.scenes++;
    mount(scene, c.trip, () => S.on && window.lean90.scene === scene).catch(e => { S.errors.push(String(e?.message || e)); console.warn('[老站房]', e); });
  }
  watch(); setInterval(tend, 500);
  window.RideHeritage = { state: S, get held() { return held; } };
})();
