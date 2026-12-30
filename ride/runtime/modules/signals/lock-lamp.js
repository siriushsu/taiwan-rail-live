// 捷運道岔旁的燈。平常行車看車上的速限，軌道旁只有道岔才有燈，所以站間與進站前都不設號誌機。
// 高運量是「鎖定燈」：上面黃燈亮＝轉轍器已鎖定、可安全通過，下面綠色 N＝道岔在正位（臺北市捷運工程局《捷運號誌系統實務》4.1.3）。
// 本線走側線的道岔不在正位，官方圖上沒有這時的字樣，改用只有黃燈的舊式外形。僅在影像能確認牌號處加上編號。
// 文湖線是四燈號誌機：直行箭頭、右轉箭頭、綠、紅，照中山國中到松山機場之間的現場照片。環狀線沒有查到實物，不畫。
// 高捷紅線與中捷綠線是兩燈號誌機，立在有道岔的車站月台端與道岔之前。高捷照世運站：兩股中間、下燈綠、白牌、桿中段一只灰箱，只畫高架段（地下段與橘線沒有照片）。
// 中捷照市政府站：外側欄杆邊、上綠下紅、大遮沿；北屯總站的道岔旁另有橘紅點陣 N 的轉轍指示器。牌上的號碼只查到個別幾座，不寫。
// 列車接近時正線路徑會自動開通，乘客看到的一定是要通過的那一刻，所以燈固定亮著。道岔位置在 switches.js。
(() => {
  "use strict";
  const S = { v: 1, on: true, error: null, job: null, next: null };
  let T = null, kit = null;
  const known = new WeakSet();

  // ───────────────────────── 擺在哪裡 ─────────────────────────
  // 分岔在前方的，燈在尖軌旁；從後方併進來的，燈在兩股靠近之前
  const HOME = [[/^krtc-KR-/, "kr"], [/^tmrt-TG-/, "tg"]];
  // 北投北端的 9A、11A 相隔約 8 m，兩向前窗都能看到兩座燈。
  // 7B、5B 在南下外側，其餘四座在兩股之間。鄰股有燈，但車輪不觸發鄰股聲響。
  function beitouLights(t, list, motors) {
    const north = t.id === 'mrt-R-a' && t.style.from?.spec?.code === 'R22';
    if (!north && !(t.id === 'mrt-R-b' && t.style.to?.spec?.code === 'R22' && t.style.to.side < 0)) return;
    const points = window.RideCrossovers?.R22;
    if (!points) return;
    const own = new Set();
    for (const [number, pair] of Object.entries(points)) {
      const at = pair[north ? 0 : 1], s = at - t.a.s;
      const other = t.style.neighbors(s, t.style.crossSection(s))
        .find(q => q.type.way === (north ? '131588139' : '33072375'));
      const gap = other.delta, outer = number === '7B' || number === '5B';
      const J = outer ? (north ? gap + 2.3 : -2.3) : gap / 2;
      list.push({ s, J, number, kind:'two', wall:false });
      if (number.endsWith(north ? 'A' : 'B')) { own.add(at); motors.push([s, Math.sign(J)]); }
    }
    return own;
  }
  function layout(t) {
    const home = HOME.find(([id]) => id.test(t.id)); if (home) return homes(t, home[1]);
    const rubber = t.style.family === "rubber", list = [], motors = [];
    const measured = beitouLights(t, list, motors);
    for (const [at, way, , aside] of window.rideSwitches?.[t.id] || []) {
      if (measured?.has(at)) continue;
      let s = at - t.a.s; if (s < -90 || s > t.style.trackEnd - 60) continue;
      motors.push([s]); if (way < 0) s -= 32;
      for (const e of [t.style.from, t.style.to]) if (Math.abs(s - e.s) < e.cap + 6) s = e.s + (s < e.s ? -1 : 1) * (e.cap + 6);
      const under = t.kind(s) === 2, box = under && !!globalThis.TN1?.box(t, s);
      if (box) s = Math.floor(s / 6) * 6 + 3;   // 明挖段每 6 公尺一根壁柱，燈在兩根中間
      if (list.some(x => Math.abs(x.s - s) < 12)) continue;
      // 高運量在左側，隧道裡掛牆上；文湖線在右側護欄邊。離任何一股不到 1.75 公尺會碰到車身，就換另一側，都不行就不放
      const near = [0, ...t.style.neighbors(s, t.style.crossSection(s)).filter(n => Math.abs(n.y - t.at(s).y) < 1.5).map(n => n.delta)], out = box ? 2.72 : under ? 2.42 : 2.3, mid = Math.max(...near.filter(d => d < 0)) / 2;
      const J = (rubber ? [out, -out] : [-out, ...(under || mid < -out ? [] : [mid]), out]).find(v => near.every(d => Math.abs(d - v) >= 1.75)); if (J === undefined) continue;
      list.push({ s, J, kind: rubber ? "four" : aside ? "one" : "two", wall: under });
    }
    return { list, motors: rubber ? [] : motors };
  }

  // 號誌機：車站前後 400 公尺內有道岔，出站的立在月台端、進站的立在第一組道岔之前。站間只有道岔之前那一支
  function homes(t, kind) {
    const list = [], row = (window.rideSwitches?.[t.id] || []).map(([at, way]) => ({ at, s: at - t.a.s, way })).filter(x => x.s > -90 && x.s < t.style.trackEnd - 30), ends = [t.style.from, t.style.to];
    const put = s => {
      if (s < -80 || s > t.style.trackEnd - 40 || t.kind(s) === 2 || list.some(x => Math.abs(x.s - s) < 60)) return;
      const near = [0, ...t.style.neighbors(s, t.style.crossSection(s)).filter(n => Math.abs(n.y - t.at(s).y) < 1.5).map(n => n.delta)], left = near.filter(d => d < -3.4), mid = left.length ? Math.max(...left) / 2 : -9, out = 2.35;
      const J = (kind === "kr" ? [...(mid > -3.2 ? [mid] : []), -out, out] : [out, -out]).find(v => near.every(d => Math.abs(d - v) >= 1.75)); if (J !== undefined) list.push({ s, J, kind });
    };
    for (const [i, x] of row.entries()) {
      const e = ends.find(e => x.s > e.s + e.cap && x.s < e.s + 400); if (e) { put(e.s + e.cap + 5); continue; }
      if (i && row[i - 1].s > x.s - 150 && !ends.some(e => row[i - 1].s < e.s && x.s > e.s)) continue;
      let s = x.s - (x.way < 0 ? 40 : 14); for (const e of ends) if (Math.abs(s - e.s) < e.cap + 5) s = e.s - e.cap - 5; put(s);
    }
    // 北屯總站的道岔：指示器立在尖軌外側
    if (kind === "tg") for (const x of row) if (x.at < 150 && t.id.endsWith("a") || x.at > t.a.s + t.style.to.s - 150 && t.b.name === "北屯總站") { const s = x.s - x.way * 2; if (!list.some(v => v.kind === "dots" && Math.abs(v.s - s) < 6)) list.push({ s, J: 2.2, kind: "dots" }); }
    return { list, motors: [] };
  }

  // ───────────────────────── 外觀 ─────────────────────────
  function paint(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"));
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const m = new T.MeshBasicMaterial({ map, toneMapped: false }); m.userData.persist = true; return m;
  }
  // LED 燈面：底色一圈，亮點排成格子
  function leds(x, cx, cy, r, back, color, step, inside) {
    x.fillStyle = "#2b2623"; x.beginPath(); x.arc(cx, cy, r * 1.2, 0, 7); x.fill(); x.fillStyle = back; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = color;
    for (let v = -r; v <= r; v += step) for (let u = -r; u <= r; u += step) if (inside(u / r, v / r)) { x.beginPath(); x.arc(cx + u, cy + v, step * .47, 0, 7); x.fill(); }
  }
  const disc = (u, v) => u * u + v * v < .94;
  const letterN = (u, v) => Math.abs(v) < .62 && (Math.abs(Math.abs(u) - .42) < .13 || Math.abs(u - v * .68) < .15);
  function make() {
    const lambert = color => { const m = new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: .16 }); m.userData.persist = true; return m; };
    const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 * Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 31.5) ** 2.4; d[i + 3] = 255; }
    const map = new T.DataTexture(d, n, n); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true;
    const halo = color => { const m = new T.MeshBasicMaterial({ map, color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }); m.userData.persist = true; return m; };
    const dark = (x, w, h) => { x.fillStyle = "#0c0d0e"; x.fillRect(0, 0, w, h); };
    kit = {
      black: lambert("#16181a"), grey: lambert("#7f8486"), stone: lambert("#8f8c85"), amber: halo("#ff9a1f"), green: halo("#19ff72"), box: new T.BoxGeometry(1, 1, 1), plane: new T.PlaneGeometry(1, 1), hood: new T.CylinderGeometry(1, 1, 1, 14, 1, true, Math.PI * .45, Math.PI * 1.1).rotateX(Math.PI / 2),
      two: paint(144, 264, x => { dark(x, 144, 264); leds(x, 72, 74, 46, "#a8540a", "#ffd27a", 8, disc); leds(x, 72, 190, 46, "#06381c", "#7dffb0", 7, letterN); }),
      one: paint(144, 144, x => { dark(x, 144, 144); leds(x, 72, 72, 46, "#a8540a", "#ffd27a", 8, disc); }),
      four: paint(128, 512, x => {
        dark(x, 128, 512); const lens = (y, c) => { x.fillStyle = c; x.beginPath(); x.arc(64, y, 45, 0, 7); x.fill(); };
        const arrow = (y, turn, c) => { lens(y, "#17140f"); x.save(); x.translate(64, y); x.rotate(turn); x.strokeStyle = c; x.lineWidth = 11; x.beginPath(); x.moveTo(0, 32); x.lineTo(0, -28); x.moveTo(-27, 2); x.lineTo(0, -28); x.lineTo(27, 2); x.stroke(); x.restore(); };
        arrow(64, 0, "#ffb327"); arrow(192, Math.PI / 2, "#3b2c14"); lens(320, "#1fe6a0"); lens(448, "#3a1512");
      }),
      // 高捷：上燈沒亮，下燈綠
      kr: paint(144, 288, x => { dark(x, 144, 288); for (const [y, c] of [[80, "#1c1716"], [208, "#46f5c4"]]) { x.fillStyle = "#1d2022"; x.beginPath(); x.arc(72, y, 54, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(72, y, 45, 0, 7); x.fill(); } }),
      // 中捷：上燈綠色 LED，下燈紅色鏡片沒亮
      tg: paint(144, 288, x => { dark(x, 144, 288); leds(x, 72, 78, 46, "#06331a", "#52ff8e", 9, disc); x.fillStyle = "#1d2022"; x.beginPath(); x.arc(72, 210, 54, 0, 7); x.fill(); x.fillStyle = "#4a0f12"; x.beginPath(); x.arc(72, 210, 45, 0, 7); x.fill(); }),
      dots: paint(144, 144, x => { dark(x, 144, 144); leds(x, 72, 72, 58, "#0c0d0e", "#ff5a26", 11, letterN); }),
      letter: paint(96, 144, x => { x.fillStyle = "#e4e6e2"; x.fillRect(0, 0, 96, 144); x.fillStyle = "#17181a"; x.font = "700 78px Helvetica, Arial, sans-serif"; x.textAlign = "center"; x.fillText("S", 48, 100); }),
      arrow: paint(136, 80, x => { x.fillStyle = "#e4e6e2"; x.fillRect(0, 0, 136, 80); x.strokeStyle = x.fillStyle = "#17181a"; x.lineWidth = 7; x.beginPath(); x.moveTo(112, 40); x.lineTo(40, 40); x.stroke(); x.beginPath(); x.moveTo(22, 40); x.lineTo(48, 26); x.lineTo(48, 54); x.fill(); }),
      white: lambert("#e4e6e2"), steel: lambert("#a3a9ab"),
    };
  }
  const SIZE = { two: [.36, .66], one: [.36, .36], four: [.32, 1.28], kr: [.32, .64], tg: [.36, .72], dots: [.4, .4] };
  // 燈在燈面上的高度（以燈面中心為準）與顏色
  const LIGHT = { two: [[.145, "amber"], [-.145, "green"]], one: [[0, "amber"]], four: [[.48, "amber"], [-.16, "green"]], kr: [[-.142, "green"]], tg: [[.165, "green"]], dots: [] };
  const LENS = { two: [.145, -.145], one: [0], four: [.48, .16, -.16, -.48], kr: [.142, -.142], tg: [.165, -.165], dots: [] };

  function part(g, geo, mat, x, y, z, a, b, c) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(a, b, c); g.add(m); return m; }
  // 局部座標：x 向右、y 向上、z 朝來車
  function place(root, t, s, J) { const c = t.style.crossSection(s), g = new T.Group(); g.position.set(c.x + c.cs * J, c.y, c.z - c.sn * J); g.rotation.y = Math.atan2(c.sn, c.cs); root.add(g); return g; }
  // 高捷、中捷：燈箱、遮沿、白牌、立桿與底座
  function mast(root, t, x) {
    const g = x.g = place(root, t, x.s, x.J), k = x.kind, [w, h] = SIZE[k], y = k === "dots" ? 1.25 : 2.55, foot = -.35, low = y - h / 2, post = kit.steel;
    part(g, kit.box, kit.black, 0, y, -.114, w, h, .22); part(g, kit.plane, kit[k], 0, y, 0, w, h, 1);
    for (const v of LENS[k]) part(g, kit.hood, kit.black, 0, y + v, k === "tg" ? .11 : .07, w * .46, w * .46, k === "tg" ? .22 : .14);
    part(g, kit.box, post, 0, (low + foot) / 2, -.13, .09, low - foot, .09);
    if (k === "kr") {
      part(g, kit.box, kit.white, 0, low - .27, -.05, .3, .44, .02); const q = part(g, kit.plane, kit.letter, 0, low - .27, -.036, .26, .4, 1); q.renderOrder = 1;
      part(g, kit.box, kit.grey, 0, .98, -.04, .42, .72, .2); part(g, kit.box, post, 0, foot + .06, -.13, .8, .1, .34); part(g, kit.box, post, 0, foot + .2, -.13, .2, .2, .2); part(g, kit.box, kit.stone, 0, foot - .3, -.13, 1.3, .6, 2.4);
    } else {
      part(g, kit.box, kit.white, 0, low - .16, -.06, k === "tg" ? .34 : .36, k === "tg" ? .13 : .22, .02); if (k === "dots") { const q = part(g, kit.plane, kit.arrow, 0, low - .16, -.046, .34, .2, 1); q.renderOrder = 1; }
      part(g, kit.box, kit.stone, 0, foot - .02, -.13, .42, k === "dots" ? .5 : .36, .42);
    }
    x.glow = LIGHT[k].map(([v, c]) => { const m = part(g, kit.plane, kit[c], 0, y + v, .16, 1, 1, 1); m.renderOrder = 6; return m; });
  }
  function lamp(root, t, x) {
    if (x.kind === "kr" || x.kind === "tg" || x.kind === "dots") return mast(root, t, x);
    const g = x.g = place(root, t, x.s, x.J), [w, h] = SIZE[x.kind], four = x.kind === "four", y = four ? 2.5 : x.wall ? 1.72 : .55 + h / 2, deep = four ? .16 : .24;
    part(g, kit.box, kit.black, 0, y, -deep / 2 - .004, w, h, deep); part(g, kit.plane, kit[x.kind], 0, y, 0, w, h, 1);
    if (x.number) {
      const plate = kit[x.number] ??= paint(144, 64, c => {
        c.fillStyle = '#18191b'; c.fillRect(0, 0, 144, 64);
        c.fillStyle = '#efd795'; c.textAlign = 'center'; c.font = 'bold 52px Arial';
        c.fillText(x.number, 72, 51);
      });
      part(g, kit.plane, plate, 0, y - h / 2 - .096, .002, .36, .16, 1).name = x.number;
    }
    for (const v of LENS[x.kind]) part(g, kit.hood, kit.black, 0, y + v, .06, w * .4, w * .4, .12);
    if (x.wall) { part(g, kit.box, kit.black, 0, y - h / 2 - .05, -.12, w * .8, .1, .2); part(g, kit.box, kit.black, -.06, y - h / 2 - .45, -.14, .07, .8, .07); part(g, kit.box, kit.black, -.3, y, -.14, .5, .06, .06); }
    else { const foot = four ? -.35 : -.3, top = y - h / 2; part(g, kit.box, kit.grey, 0, (top + foot) / 2, -.12, .1, top - foot, .1); part(g, kit.box, kit.stone, 0, foot - .1, -.12, .42, .5, .42); }
    x.glow = LIGHT[x.kind].map(([v, c]) => { const m = part(g, kit.plane, kit[c], 0, y + v, .14, 1, 1, 1); m.renderOrder = 6; return m; });
  }
  // 轉轍器與燈同側，未能辨認實景的地方取沒有第三軌的一側。
  function motor(root, t, s, side) {
    const u = side ?? -t.style.thirdSide(s), g = place(root, t, s, 0), under = t.kind(s) === 2, y = under ? -.12 : -.1;
    part(g, kit.box, kit.grey, u * 1.5, y, 0, .42, .2, .84); part(g, kit.box, kit.black, u * 1.5, y + .11, 0, .34, .03, .7); for (const z of [-.16, .16]) part(g, kit.box, kit.black, u * 1, y - .03, z, .66, .035, .05); part(g, kit.box, kit.stone, u * 1.62, y + .02, 1, .3, .24, .3);
  }

  function build(sc, t) {
    if (!kit) make(); const root = new T.Group(), plan = layout(t); root.name = "道岔燈";
    for (const x of plan.list) lamp(root, t, x); for (const [s, side] of plan.motors) motor(root, t, s, side);
    sc.add(root); root.updateMatrixWorld(true); return { t, root, list: plan.list };
  }
  // 遠處的光暈至少留幾個像素，看得出顏色。過了車頭還要留著，車尾視角看得到燈箱背面
  function shine(job, eye) { for (const x of job.list) { const far = x.s - eye; x.g.visible = far < 900; for (const m of x.glow) m.scale.setScalar(Math.min(1.5, Math.max(.5, far * .006))); } }

  // ───────────────────────── 掛上與拆下 ─────────────────────────
  function leave() { S.job?.root.removeFromParent(); S.job = null; }
  function drop() { S.next?.root.removeFromParent(); S.next = null; }
  // 下一段還在預備時就先蓋好，跟著那一段一起編譯。等換過去才蓋，第一次遇到道岔的那一格會停住
  function early(sc, t) { if (!S.on || S.error || !T || !t?.style) return; drop(); try { S.next = build(sc, t); } catch (e) { S.error = String(e?.stack || e); console.error("[道岔燈] 停用：" + S.error); } }
  function frame(sc) {
    // 換場景的第一格，ride 還是上一段的，要看 core90 的
    const t = window.core90?.trip || window.ride?.trip; if (!t?.style || window.lean90?.scene !== sc) return;
    if (S.job?.t !== t) { leave(); if (S.next?.t !== t) drop(); S.job = S.next || build(sc, t); S.next = null; }
    shine(S.job, (window.ride?.trip === t ? window.ride.state?.s : null) ?? t.clock(window.core90.t).s);
  }
  function hook(sc) {
    known.add(sc); const run = () => { if (S.on && !S.error) try { frame(sc); } catch (e) { S.error = String(e?.stack || e); console.error("[道岔燈] 停用：" + S.error); leave(); } }, prev = sc.onBeforeRender, ds = Object.getOwnPropertyDescriptor(sc, "onBeforeRender");
    if (ds?.get) Object.defineProperty(sc, "onBeforeRender", { configurable: true, get: () => function (...a) { run(); return ds.get.call(sc)?.apply(this, a); }, set: ds.set });
    else sc.onBeforeRender = function (...a) { run(); return prev?.apply(this, a); };
  }
  (function find() { if (!S.on) return; requestAnimationFrame(find); if (T) for (const sc of window.RideEnv2?.scenes || []) if (sc.fog && !known.has(sc)) hook(sc); })();
  const ready = import(new URL("three.js", document.baseURI).href).then(m => { T = m; }).catch(e => { S.on = false; S.error = String(e); });
  window.RideLockLamp = { v: 1, state: S, ready, early, stop() { S.on = false; leave(); drop(); } };
})();
