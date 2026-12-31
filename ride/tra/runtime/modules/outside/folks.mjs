// 車窗裡的乘客：跟車內同一組人物（people/real），照心情擺好姿勢後併成一節車廂一份幾何，畫一次就好。
// 擺好之後不再動骨頭；頭的轉動、打瞌睡的晃動、夾菜到嘴邊由頂點程式帶。
import { act, bite, draw, habit, BENTO } from '../../../../runtime/modules/people/real/moods.mjs';
import { STICK, THICK, held } from '../../../../runtime/modules/people/real/chopsticks.mjs';
import { texting, grasp, phoneAt, PHONE } from '../../../../runtime/modules/people/real/hands.mjs';
import { load, wearOf } from '../../../../runtime/modules/people/real/riders.mjs';
const HEAD = [5, 6], REACH = 1; // bite 屬性的範圍（公尺）
const srgb = c => { const h = parseInt((c || '#8b9099').slice(1), 16); return [h >> 16, h >> 8 & 255, h & 255]; };
export const COLS = 5, ROWS = 4;

// 月台上同時有好幾班車、又一班接一班來：擺姿勢用的資料與那張合併的貼圖整頁共用一份，最後一班收掉才放
let shared = null, users = 0;
export async function createFolks(T, lite) {
  const mine = shared ||= build(T, lite); users++; let done = false;
  const drop = async () => { if (done) return; done = true; if (--users || shared !== mine) return; shared = null; (await mine).dispose(); };
  try { return { ...await mine, dispose: drop }; } catch (e) { if (shared === mine) shared = null; users--; throw e; }
}
async function build(T, lite) {
  const { K, looks } = await load(T, lite); // 近的用第二級；最粗的一級低頭時臉會碎，只給遠的車廂用
  const models = looks.map(l => { // 這一級距離用到的頂點，依部位分開：身體、口罩、眼鏡（後背包坐著不畫）
    const A = l.lod[1].attributes, kit = A.kit, slot = new Map(), sort = ix => { const parts = [[], [], []]; for (let i = 0; i < ix.length; i += 3) { const k = kit.getX(ix[i]); if (k > 2) continue; for (let j = 0; j < 3; j++) { let v = slot.get(ix[i + j]); if (v == null) slot.set(ix[i + j], v = slot.size); parts[k].push(v); } } return parts; };
    const rough = sort(l.lod[2].index.array), parts = sort(l.lod[1].index.array), n = slot.size, m = { n, parts, rough, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Uint16Array(n * 2), kit: new Uint8Array(n), si: new Uint8Array(n * 4), sw: new Float32Array(n * 4), head: new Uint8Array(n), eye: new Uint8Array(n * 2) };
    for (const [s, v] of slot) {
      for (let c = 0; c < 3; c++) { m.pos[v * 3 + c] = A.position.array[s * 3 + c]; m.nor[v * 3 + c] = A.normal.data.array[s * 4 + c] / 127; } m.uv.set(A.uv.array.subarray(s * 2, s * 2 + 2), v * 2); m.kit[v] = kit.getX(s);
      let h = 0; for (let c = 0; c < 4; c++) { const b = A.skinIndex.array[s * 4 + c], w = A.skinWeight.array[s * 4 + c] / 255; m.si[v * 4 + c] = b; m.sw[v * 4 + c] = w; if (HEAD.includes(b)) h += b === 5 ? w * .4 : w; } m.head[v] = Math.min(255, h * 255);
      // 離眼睛中心多遠（以半個眼距為單位，±4），閉眼時用。頭後面的點推到範圍外
      const E = l.eye, x = m.pos[v * 3] / E[0], y = m.pos[v * 3 + 2] > E[2] - .012 ? (m.pos[v * 3 + 1] - E[1]) / E[0] : 4; m.eye[v * 2] = 128 + 31 * Math.max(-4, Math.min(4, x)); m.eye[v * 2 + 1] = 128 + 31 * Math.max(-4, Math.min(4, y));
    }
    return m;
  });
  const persons = [], person = c => persons[c] ||= K.person(looks[c], 1, {});

  // 20 張貼圖縮到同一張上，整節車廂才能一次畫完
  const cell = lite ? 256 : 512, atlas = new T.WebGLRenderTarget(cell * COLS, Math.round(cell * 1.164) * ROWS, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, colorSpace: T.SRGBColorSpace, anisotropy: lite ? 1 : 4 });
  {
    const scene = new T.Scene(), cam = new T.OrthographicCamera(0, COLS, ROWS, 0, 1, 3), quad = new T.PlaneGeometry(1, 1), r = window.lean90.renderer, was = [r.getRenderTarget(), r.autoClear]; cam.position.z = 2;
    for (const [i, l] of looks.entries()) { const m = new T.Mesh(quad, new T.ShaderMaterial({ uniforms: { map: { value: l.map } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;varying vec2 q;void main(){gl_FragColor=texture2D(map,q);}', blending: T.NoBlending, depthTest: false, depthWrite: false })); m.position.set(i % COLS + .5, Math.floor(i / COLS) + .5, 0); scene.add(m); }
    r.setRenderTarget(atlas); r.autoClear = true; r.render(scene, cam); r.setRenderTarget(was[0]); r.autoClear = was[1];
    // 先從 Three.js 和 WebGL 解綁臨時程式，儀表更新時才不會還原到已釋放的貼圖程式。
    r.state.useProgram(null);
    quad.dispose(); for (const m of scene.children) m.material.dispose();
  }

  // 一個人擺好姿勢：回傳身體的蒙皮矩陣、手機或便當的位置
  function sit(w, k) {
    person(w.cast).tuck = w.stand || w.driver ? null : w.tuck;
    if (w.stand) { // 站著：手抓吊環的就抓，其他人看手機
      const P = person(w.cast), l = P.look, t = draw(w.look, 12) * 40, clip = w.grip ? 'idle_neutral_01' : 'cell_phone_textmessage'; P.clip = null; P.play(clip, { at: t % 3 }); P.fade = 1; P.drop = 0; P.pin = P.feet = P.arms = P.grab = P.torso = null; P.nod = P.gaze = P.roll = 0; P.pose();
      if (w.grip) { const g = grasp(P, w.grip, 1, true); P.arms = [g.arm]; P.grab = [g.grab]; P.pose(); return { P }; }
      const both = habit(w.look) === 'phone2', b = l.bind; Object.assign(P, texting(P, P.on(4, [0, b[33], b[34]]), { low: -.03, both })); P.pose(); return { P, phone: true, both };
    }
    const P = person(w.cast), l = P.look, clip = 'sit_chair_idle_neutral_01', c = K.clips.get(P.sex + '_' + clip), t = draw(w.look, 12) * 40; P.clip = null; P.play(clip, { at: draw(w.look, 13) * 12 }); P.fade = 1; P.drop = w.seat + .1 - K.hip(l, c, 0); P.pin = [0, l.id[0] === 'k' ? .02 : -.06, 1]; P.feet = null; P.arms = P.grab = P.torso = null; P.nod = P.gaze = P.roll = 0; P.pose();
    const out = { P }; if (w.driver) { P.nod = .1; P.arms = [{ side: 'l', at: w.hands[0], elbow: [.8, -1, -.2] }, { side: 'r', at: w.hands[1], elbow: [-.8, -1, -.2] }]; }
    else if (w.kind.startsWith('phone')) { P.nod = .4; P.pose(); const b = l.bind; out.both = w.kind === 'phone2'; Object.assign(P, texting(P, P.on(4, [0, b[33], b[34]]), { low: -.01, both: out.both })); out.phone = true; }
    else if (w.kind === 'sleep' || w.kind === 'eat') { let e = act(P, w.kind, w.look, t, w.side, k); P.nod = e.nod; P.roll = e.roll; P.torso = e.torso; if (e.arms) { P.pose(); e = act(P, w.kind, w.look, t, w.side, k); P.arms = e.arms; P.grab = [{ side: 'r', k: 1, sticks: true }]; out.dish = e; } }
    P.pose(); if (out.dish) out.sticks = held(P.grip, P.palm); return out;
  }
  const at = new Float32Array(3); // 蒙皮：四根骨頭加權
  function skin(m, M, src, v, move, out) { let x = 0, y = 0, z = 0; const a = src[v * 3], b = src[v * 3 + 1], c = src[v * 3 + 2]; for (let j = 0; j < 4; j++) { const w = m.sw[v * 4 + j]; if (!w) continue; const o = m.si[v * 4 + j] * 16; x += w * (M[o] * a + M[o + 4] * b + M[o + 8] * c + M[o + 12] * move); y += w * (M[o + 1] * a + M[o + 5] * b + M[o + 9] * c + M[o + 13] * move); z += w * (M[o + 2] * a + M[o + 6] * b + M[o + 10] * c + M[o + 14] * move); } out[0] = x; out[1] = y; out[2] = z; return out; }

  // 人自己座標系裡的方塊：[中心, 寬高深, 顏色, 種類]。frame 是 [原點, 旋轉四元數]
  const CORNERS = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, 1], [-1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, -1, 0]]];
  const spin = ([x, y, z, w], [a, b, c]) => { const p = 2 * (y * c - z * b), q = 2 * (z * a - x * c), r = 2 * (x * b - y * a); return [a + w * p + y * r - z * q, b + w * q + z * p - x * r, c + w * r + x * q - y * p]; };

  // 把一節車廂的人做成一份幾何。每次 step 做到時間用完為止，做完才回傳
  function job(list) {
    // 每人一列、每列四個 RGBA。高鐵一節車可超過 64 人，空車也要有合法的貼圖高度。
    const rows = Math.max(1, list.length), Aux = rows > 256 ? Uint16Array : Uint8Array;
    const chunks = [], who = new Float32Array(4 * rows * 4); let i = 0;
    const facing = w => (w.yaw ?? (w.f > 0 ? 0 : Math.PI)) + (w.turn || 0), beside = w => { // 左右有沒有人坐，有的話那一側的手肘收進來
      const a = facing(w), t = [0, 0]; for (const o of list) { if (o === w || o.stand || Math.cos(facing(o) - a) < .8) continue; const x = o.x - w.x, z = o.z - w.z, X = x * Math.cos(a) - z * Math.sin(a), Z = x * Math.sin(a) + z * Math.cos(a); if (Math.abs(Z) < .3 && Math.abs(X) < .62) t[+(X < 0)] = 1; } return t[0] || t[1] ? t : null;
    };
    function one(w, k) {
      w.tuck = beside(w);
      const m = models[w.cast], l = looks[w.cast], yaw = (w.yaw ?? (w.f > 0 ? 0 : Math.PI)) + w.turn, C = Math.cos(yaw), S = Math.sin(yaw), { glasses, top, bottom } = w.wear, mask = w.kind === 'eat' ? null : w.wear.mask, A = sit(w, 0), M = A.P.rig.boneMatrices, boxes = [];
      if (A.phone) { const f = phoneAt(A.P, A.both); boxes.push([[0, 0, 0, ...PHONE], '#1b1c1f', 5, f, f], [[0, 0, .0052, .066, .14, .0006], '#1b1c1f', 6, f, f]); }
      const neck = A.P.on(5, [l.bind[39], l.bind[40], l.bind[41]]);
      const worn = p => [p[0], mask ? p[1] : [], glasses ? p[2] : []].flat(), body = worn(m.parts), rough = worn(m.rough), tri = body.length; let other = null;
      const n = m.n, P1 = new Float32Array(n * 3), N1 = new Float32Array(n * 3); for (let v = 0; v < n; v++) { P1.set(skin(m, M, m.pos, v, 1, at), v * 3); N1.set(skin(m, M, m.nor, v, 0, at), v * 3); }
      if (A.dish) { const a = A.dish, b = sit(w, 1), P2 = other = new Float32Array(n * 3); for (let v = 0; v < n; v++) { skin(m, b.P.rig.boneMatrices, m.pos, v, 1, at); for (let c = 0; c < 3; c++) P2[v * 3 + c] = at[c] - P1[v * 3 + c]; }
        const id = [0, 0, 0, 1]; for (const [x, y, z, X, Y, Z, hex] of BENTO) boxes.push([[x, y, z, X, Y, Z], hex, 7, [a.box, id], [b.dish.box, id]]); for (const i of [0, 1]) boxes.push([[0, 0, -STICK / 2, THICK, THICK, STICK], '#c9a56b', 7, A.sticks[i], b.sticks[i]]); }
      const nv = n + boxes.length * 24, o = { p: new Float32Array(nv * 3), n: new Int8Array(nv * 4), uv: new Uint16Array(nv * 2), top: new Uint8Array(nv * 4), low: new Uint8Array(nv * 4), aux: new Aux(nv * 4), bite: new Int16Array(nv * 4), ix: new Uint32Array(tri + boxes.length * 36), rough: null, nv }; let e = tri;
      const put = (v, p, q, d) => { o.p[v * 3] = w.x + p[0] * C + p[2] * S; o.p[v * 3 + 1] = w.y + p[1]; o.p[v * 3 + 2] = w.z + p[2] * C - p[0] * S; const s = 126 / (Math.hypot(...q) || 1); o.n[v * 4] = (q[0] * C + q[2] * S) * s; o.n[v * 4 + 1] = q[1] * s; o.n[v * 4 + 2] = (q[2] * C - q[0] * S) * s; if (d) { const r = 32767 / REACH; o.bite[v * 4] = (d[0] * C + d[2] * S) * r; o.bite[v * 4 + 1] = d[1] * r; o.bite[v * 4 + 2] = (d[2] * C - d[0] * S) * r; } };
      const cT = [...srgb(top), top ? 255 : 0], cB = [...srgb(bottom), bottom ? 255 : 0], cM = [...srgb(mask), 0], cG = [...srgb(glasses), 0], sub = (a, v) => a.subarray(v * 3, v * 3 + 3);
      for (let v = 0; v < n; v++) { put(v, sub(P1, v), sub(N1, v), other && sub(other, v)); const g = m.kit[v]; o.n[v * 4 + 3] = g; o.uv.set(m.uv.subarray(v * 2, v * 2 + 2), v * 2); o.top.set(g === 1 ? cM : g === 2 ? cG : cT, v * 4); o.low.set(cB, v * 4); o.aux[v * 4] = m.head[v]; o.aux[v * 4 + 1] = k; o.aux[v * 4 + 2] = m.eye[v * 2]; o.aux[v * 4 + 3] = m.eye[v * 2 + 1]; }
      o.ix.set(body); let v = n; for (const [[x, y, z, X, Y, Z], hex, kit, f, g] of boxes) { const c = [...srgb(hex), 0], place = (b, q) => { const r = spin(b[1], q); return [b[0][0] + r[0], b[0][1] + r[1], b[0][2] + r[2]]; };
        for (const [d, a, b] of CORNERS) { const v0 = v, d9 = spin(f[1], d); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 1, 2].map(i => [x, y, z][i] + (d[i] + a[i] * s + b[i] * t) * [X, Y, Z][i] / 2), p0 = place(f, q), p1 = f === g ? null : place(g, q); put(v, p0, d9, p1 && p1.map((c, i) => c - p0[i])); o.n[v * 4 + 3] = kit; o.uv[v * 2] = q[0] > x ? 65535 : 0; o.uv[v * 2 + 1] = q[1] > y ? 65535 : 0; o.top.set(c, v * 4); o.aux[v * 4 + 1] = k; o.aux[v * 4 + 2] = o.aux[v * 4 + 3] = 255; v++; } o.ix.set([v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3], e); e += 6; } }
      o.rough = [...rough, ...o.ix.subarray(tri)]; chunks.push(o); const seed = draw(w.look, 11), still = w.kind === 'sleep' || w.kind === 'eat';
      who.set([w.x + neck[0] * C + neck[2] * S, w.y + neck[1], w.z + neck[2] * C - neck[0] * S, yaw, w.kind === 'window' ? w.side * (.55 + seed * .4) : w.kind === 'plain' ? (seed - .5) * .9 : still ? 0 : w.side * .15, +(w.kind === 'window'), seed, +(w.kind === 'sleep'), l.mean[0], l.mean[1], w.cast, +(w.kind === 'eat'), l.cheek[0], l.cheek[1], +(w.kind === 'sleep'), 0], k * 16);
    }
    return { step(ms) {
      const t0 = performance.now(); while (i < list.length) { one(list[i], i); i++; if (performance.now() - t0 > ms) return null; }
      const nv = chunks.reduce((a, c) => a + c.nv, 0), near = chunks.reduce((a, c) => a + c.ix.length, 0), far = chunks.reduce((a, c) => a + c.rough.length, 0), g = new T.BufferGeometry(), all = (key, Type, s) => { const a = new Type(nv * s); let v = 0; for (const c of chunks) { a.set(c[key], v * s); v += c.nv; } return a; };
      const add = (name, key, Type, s, norm) => g.setAttribute(name, new T.BufferAttribute(all(key, Type, s), s, norm)); add('position', 'p', Float32Array, 3); add('uv', 'uv', Uint16Array, 2, true); add('top', 'top', Uint8Array, 4); add('bottom', 'low', Uint8Array, 4); add('aux', 'aux', Aux, 4); add('bite', 'bite', Int16Array, 4, true);
      const pair = new T.InterleavedBuffer(all('n', Int8Array, 4), 4); g.setAttribute('normal', new T.InterleavedBufferAttribute(pair, 3, 0, true)); g.setAttribute('kit', new T.InterleavedBufferAttribute(pair, 1, 3, false));
      const ix = new (nv < 65536 ? Uint16Array : Uint32Array)(near + far); let e = 0; for (const k of ['ix', 'rough']) { let v = 0; for (const c of chunks) { for (let j = 0; j < c[k].length; j++) ix[e + j] = c[k][j] + v; e += c[k].length; v += c.nv; } } g.setIndex(new T.BufferAttribute(ix, 1)); chunks.length = 0;
      const data = new T.DataTexture(who, 4, rows, T.RGBAFormat, T.FloatType); data.needsUpdate = true; const detail = rough => rough ? g.setDrawRange(near, far) : g.setDrawRange(0, near); detail(false); return { g, data, detail, n: list.length };
    } };
  }
  return { job, map: atlas.texture, wearOf, dispose() { for (const p of persons) p?.dispose(); atlas.dispose(); } };
}
