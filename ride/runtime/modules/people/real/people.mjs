// 真人比例的人物與動作捕捉。月台視角與車窗視角共用。
// 人物是列車視角原本那 20 位（見 people/cast.js），換上 53 根骨頭；動作、骨架和手來自 Microsoft Rocketbox（MIT，見同資料夾 LICENSE.txt），動作重取樣後存成 clips.bin。
// 座標：人的原點在兩腳中間的地面上，面向 +Z，單位公尺。
const HERE = new URL('./', import.meta.url), KEEP = 53, HAND = 23;
// 手臂的扭轉分段：前臂與上臂各多幾根只管扭轉的骨頭，轉手掌時整段前臂慢慢轉過去，不會全擠在手腕
const BONES = KEEP + 10, FORE = { 9: [9, 53, 54, 55], 13: [13, 56, 57, 58] }, UPPER = { 8: [59, 60, 8], 12: [61, 62, 12] };
export const WOMEN = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9'], MEN = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9'], KIDS = ['k1', 'k2'];
// 每人幾種衣服顏色，null 是原來那套。同一個人重複出現也不會撞衫
const PANTS = [null, null, '#2c3038', '#33435f', '#6f6558'], CLOSET = { w1: [null, '#c98d86', '#7f97b8', '#e9e2d2'], w2: [null, '#4f7f7a', '#e6e1d6', '#d0a24c', '#5a6fa3'], w3: [null, '#4c6a63', '#8a6a4c', '#54607e'], w4: [null, '#5b6f8f', '#7c6a8a', '#5f7a5f'], w5: [null, '#7f8fa6', '#c79a94', '#6f7f68'], w6: [null, '#8ea3a8', '#5f6a7c', '#b57f72'], w7: [null, null], w8: [null, '#6f7a5a', '#8a5a4f'], w9: [null, null], h1: [null, '#4f6652', '#7a6248', '#8a3f38', '#5d6470'], h2: [null, '#7d8f6c', '#a8604f', '#e3ddcf', '#4d5a6e'], h3: [null, '#4a5a78', '#8a7350', '#4b4f57'], h4: [null, null], h5: [null, '#6b5a48', '#4d5c74'], h6: [null, '#f0eee9', '#e6cfd2', '#d7e2cf'], h7: [null, '#5a5f45', '#5b5e66'], h8: [null, '#48628a', '#5e6b52', '#6d6f76'], h9: [null, '#3f6b70', '#d8b25a', '#e8e4da'], k1: [null, '#5f9fc4', '#d97b5c', '#7fae78'], k2: [null, '#e8b8b0', '#e9d48a'] };
export function outfit(id, rnd = Math.random) {
  const pick = l => l[Math.floor(rnd() * l.length)], kid = id[0] === 'k', uniform = /^(w7|w9|h4)$/.test(id);
  return { top: pick(CLOSET[id]), bottom: kid || uniform ? null : pick(PANTS), mask: rnd() < .3 ? pick(['#a9cfe0', '#a9cfe0', '#f1f1ee', '#3a3c42', '#e3c6cc']) : null, glasses: !kid && rnd() < .2 ? pick(['#2a2522', '#4a3428', '#8d8f92']) : null, bag: rnd() < (kid || uniform ? .8 : /^(w[1346]|h[56])$/.test(id) ? .1 : .4) ? pick(kid ? ['#d8a531', '#c8604f', '#3f7fb0'] : uniform ? ['#2b3a55', '#2a2d34', '#4d5a3f'] : ['#2f343d', '#2b3a55', '#7a8b6f', '#6b5a48', '#b59a78']) : null };
}
import { grip } from './chopsticks.mjs';
import { lapHand } from './hands.mjs';
import { unpack } from './unpack.mjs';
const NECK = 5, HEAD = 6;
export const lamp = { value: 0 }; // 地下月台的燈光：場景的光照不到那裡，人自己補亮
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const rot = (q, v) => { const t = cross(q, v).map(c => c * 2), u = cross(q, t); return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]]; };
const arc = (a, b) => { const c = cross(a, b), w = 1 + dot(a, b); if (w < 1e-4) return [0, 1, 0, 0]; const l = Math.hypot(...c, w); return [c[0] / l, c[1] / l, c[2] / l, w / l]; };

// 閉上的眼睛：q 是離眼睛中心多遠（以半個眼距為單位）。眼皮由上往下蓋，下緣一道彎彎的睫毛
export const LID = `vec3 lid(vec3 c, vec3 skin, vec2 q, float k) {
  float r = length(q / vec2(.50, .56)), edge = -.12 + .34 * q.x * q.x + (1. - k) * .7, on = smoothstep(1., .86, r) * smoothstep(edge - .04, edge + .02, q.y), under = smoothstep(1., .86, r) * k;
  c = mix(c, skin * .97, max(on, under)); return mix(c, skin * .28, smoothstep(.075, .035, abs(q.y - edge)) * smoothstep(.46, .38, abs(q.x)) * k); }`;
// 手機螢幕小、記憶體少：貼圖用一半大小
const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 540;
export async function createPeople(T, { lite = false, from = HERE, priority = 'auto' } = {}) {
  const get = async p => { const r = await fetch(new URL(p, p === 'clips.bin' ? HERE : from), { priority }); if (!r.ok) throw Error(`${p} ${r.status}`); const b = await r.arrayBuffer(); return p.endsWith('.bin') ? unpack(b) : b; };
  const open = b => { const n = new DataView(b).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at: 4 + n, b }; };
  const pack = open(await get('clips.bin')), PARENT = pack.head.parent, clips = new Map();
  for (const c of pack.head.list) {
    c.B = new Int16Array(pack.b, pack.at + c.body, c.n * (3 + HAND * 4)); c.H = new Int16Array(pack.b, pack.at + c.hand, c.m * (KEEP - HAND) * 4);
    if (c.yaw != null) c.Y = new Int16Array(pack.b, pack.at + c.yaw, c.n); clips.set(c.id, c);
  }
  // 這幾個動作套到這批人身上，手會懸在腰旁邊、壓在臉上或一直張著，都換成平常站著的樣子
  for (const s of 'fm') for (const [bad, use] of [['idle_waiting_01', 'idle_neutral_02'], ['headphones_idle', 'idle_neutral_01'], ['gestic_listen_relaxed_01', 'gestic_listen_neutral_01']]) if (clips.has(s + '_' + use)) clips.set(s + '_' + bad, clips.get(s + '_' + use));
  const looks = new Map(), bone = new T.Bone(), same = new T.Matrix4();
  // 骨架矩陣自己算，不建 53 個場景物件
  class Rig extends T.Skeleton { constructor() { super(Array(BONES).fill(bone), Array(BONES).fill(same)); } update() { if (this.boneTexture) this.boneTexture.needsUpdate = true; } }

  function look(id) { let p = looks.get(id); if (!p) looks.set(id, p = build(id)); return p; }
  async function build(id) {
    const [raw, blob] = await Promise.all([get(id + '.bin'), get(id + '.webp').then(b => new Blob([b], { type: 'image/webp' }))]), { head, at, b } = open(raw), n = head.n;
    const bind = new Float32Array(b, at, KEEP * 7), V = new DataView(b, at + KEEP * 28, n * 24), U = new Uint8Array(b, at + KEEP * 28, n * 24), ix = new Uint16Array(b.slice(at + KEEP * 28 + n * 24));
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const o = i * 24; for (let c = 0; c < 3; c++) { pos[i * 3 + c] = head.lo[c] + V.getUint16(o + c * 2, true) / 65535 * (head.hi[c] - head.lo[c]); nor[i * 4 + c] = V.getInt8(o + 8 + c); } nor[i * 4 + 3] = U[o + 11]; uv[i * 2] = V.getUint16(o + 12, true); uv[i * 2 + 1] = V.getUint16(o + 14, true); si.set(U.subarray(o + 16, o + 20), i * 4); sw.set(U.subarray(o + 20, o + 24), i * 4); }
    tidy(id, pos, nor, si, n, head.eye); const wide = girth(pos, nor, si, sw, n), belly = paunch(pos, nor, si, sw, n) - bind[4 * 7 + 6]; split(bind, pos, si, sw, n);
    const pair = new T.InterleavedBuffer(nor, 4), all = { position: new T.BufferAttribute(pos, 3), normal: new T.InterleavedBufferAttribute(pair, 3, 0, true), kit: new T.InterleavedBufferAttribute(pair, 1, 3, false), uv: new T.BufferAttribute(uv, 2, true), skinIndex: new T.BufferAttribute(si, 4), skinWeight: new T.BufferAttribute(sw, 4, true) };
    let from = 0; const lod = head.lod.map(c => { const g = new T.BufferGeometry(); for (const k in all) g.setAttribute(k, all[k]); g.setIndex(new T.BufferAttribute(ix.subarray(from, from + c), 1)); from += c; g.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 1.5); return g; });
    const size = lite || PHONE ? 512 : 1024, img = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: Math.round(size * (head.high || 1)), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const map = new T.Texture(img); map.flipY = false; map.colorSpace = T.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.anisotropy = lite ? 1 : 4; map.needsUpdate = true;
    map.onUpdate = () => { map.onUpdate = null; img.close(); }; // 傳上顯示卡就放掉暫存；斷線會整頁重載，不會再用到
    map.dispose = () => {}; // 每段場景都用這一張；換場景清舊場景時不能放掉，原圖已經關了，再傳上去會全黑
    // 骨頭在自己上層骨頭座標裡的位置，以及綁定姿勢的反轉
    const rest = new Float32Array(KEEP * 3), un = new Float32Array(KEEP * 4), q = i => bind.subarray(i * 7, i * 7 + 4), p = i => bind.subarray(i * 7 + 4, i * 7 + 7);
    for (let i = 0; i < KEEP; i++) { un.set([-q(i)[0], -q(i)[1], -q(i)[2], q(i)[3]], i * 4); const u = PARENT[i]; if (u < 0) continue; const d = [p(i)[0] - p(u)[0], p(i)[1] - p(u)[1], p(i)[2] - p(u)[2]]; turn(-q(u)[0], -q(u)[1], -q(u)[2], q(u)[3], d[0], d[1], d[2], rest, i * 3); }
    // 臉頰上一點的貼圖座標：閉眼時眼皮用這裡的膚色
    const E = head.eye || [.05, 1.5, 0]; let cheek = [0, 0], best = 9; for (let i = 0; i < n; i++) { if (nor[i * 4 + 3] || pos[i * 3 + 2] < E[2] - .02) continue; const d = Math.hypot(pos[i * 3] - E[0] * 1.05, pos[i * 3 + 1] - E[1] + .034); if (d < best) { best = d; cheek = [uv[i * 2] / 65535, uv[i * 2 + 1] / 65535]; } }
    const len = i => Math.hypot(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]);
    return { id, lod, map, cheek, eye: head.eye || [.05, 1.5, 0], mean: head.mean || [.2, .2], bind, rest, un, leg: len(16) + len(17), wide, belly, lap: head.lap, tall: head.tall || head.hi[1] };
  }
  // 手臂上的點依位置分給扭轉骨頭：前臂越靠手腕跟手掌轉越多，上臂越靠肩膀轉越少
  function split(bind, pos, si, sw, n) {
    const p = b => [bind[b * 7 + 4], bind[b * 7 + 5], bind[b * 7 + 6]], arm = [9, 13, 8, 12].map(b => { const A = p(b), d = sub(p(b + 1), A), l = dot(d, d); return [b, A, d.map(c => c / l), FORE[b] || UPPER[b]]; });
    for (let i = 0; i < n; i++) for (const [b, A, d, to] of arm) for (let j = 0; j < 4; j++) {
      const o = i * 4 + j, w = sw[o]; if (si[o] !== b || !w) continue; const t = (pos[i * 3] - A[0]) * d[0] + (pos[i * 3 + 1] - A[1]) * d[1] + (pos[i * 3 + 2] - A[2]) * d[2], x = Math.min(1, Math.max(0, (t - .08) / .84)) * (to.length - 1), k = Math.min(to.length - 2, Math.floor(x)), u = Math.round(w * (x - k)); let free = -1; for (let e = 0; e < 4; e++) if (!sw[i * 4 + e]) free = i * 4 + e;
      if (free < 0 || !u || u === w) si[o] = to[k + +(u * 2 >= w)]; else { si[o] = to[k]; sw[o] = w - u; si[free] = to[k + 1]; sw[free] = u; } break;
    }
  }
  // 配件貼齊身體：背包肩帶陷進衣服的推到布的外面，長髮蓋住耳朵的人口罩繩收進頭髮裡
  function tidy(id, pos, nor, si, n, eye) {
    if (/^w[168]$/.test(id)) { const loop = []; for (let i = 0; i < n; i++) if (nor[i * 4 + 3] === 1) loop.push(i); const front = Math.max(...loop.map(i => pos[i * 3 + 2])); for (const i of loop) pos[i * 3] -= Math.sign(pos[i * 3]) * .018 * Math.min(1, Math.max(0, (front - .045 - pos[i * 3 + 2]) / .03)); }
    // 一條肩帶是一串連在一起的點：從背後繞過肩膀到胸前
    const bag = [], body = []; for (let i = 0; i < n; i++) if (nor[i * 4 + 3] === 3) bag.push(i); else if (!nor[i * 4 + 3] && (si[i * 4] >= 1 && si[i * 4] <= 5 || [7, 8, 11, 12].includes(si[i * 4])) && pos[i * 3 + 1] > eye[1] * .55) body.push(i);
    let hi = -9; for (const i of body) if (si[i * 4] === 7 || si[i * 4] === 11) hi = Math.max(hi, pos[i * 3 + 1]); if (id === 'w6') hi += .03; const back = Math.min(...bag.map(i => pos[i * 3 + 2])), belt = bag.filter(i => pos[i * 3 + 2] > back + .11), push = belt.map(i => {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], o = unit([0, Math.max(0, y - hi + .10), z + .01]); let most = 0;
      for (const j of body) { const a = x - pos[j * 3], b = y - pos[j * 3 + 1], c = z - pos[j * 3 + 2]; if (a * a + b * b + c * c > .0036 || pos[j * 3 + 1] > hi + .012) continue; const N = unit([nor[j * 4], nor[j * 4 + 1], nor[j * 4 + 2]]); const along = dot(N, o); if (along < .5) continue; const s = a * N[0] + b * N[1] + c * N[2], side = a * a + b * b + c * c - s * s; if (side < (o[1] > .75 ? .0014 : .0006)) most = Math.max(most, Math.min(.035, (.004 - s) / along)); }
      return [0, o[1] * most, o[2] * most, most];
    }), at = belt.map(i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
    const near = (e, r) => at.map((p, f) => [Math.hypot(p[0] - at[e][0], p[1] - at[e][1], p[2] - at[e][2]), f]).filter(p => p[0] < r), ring = belt.map((_, e) => near(e, .04).reduce((m, [, f]) => push[f][3] > m[3] ? push[f] : m, push[e]));
    belt.forEach((i, e) => { let w = 0, s = [0, 0, 0]; for (const [d, f] of near(e, .11)) { const k = 1 - d / .11; w += k; s = s.map((v, c) => v + ring[f][c] * k); } s = s.map(v => v / w); const m = Math.hypot(...s), r = ring[e]; for (let c = 0; c < 3; c++) pos[i * 3 + c] += m > r[3] ? s[c] : (s[c] + r[c]) / 2 + r[c] * .25; });
  }
  // 肚子最前面到哪裡：拿手機的手要在它前面
  function paunch(pos, nor, si, sw, n) { let z = 0; for (let i = 0; i < n; i++) if (!nor[i * 4 + 3] && Math.abs(pos[i * 3]) < .16 && [1, 2, 3].includes(si[i * 4]) && sw[i * 4] > 128) z = Math.max(z, pos[i * 3 + 2]); return z; }
  // 身體側邊有多寬：每 4 公分高、每 5 公分前後一格，手垂著時照這個讓開
  function girth(pos, nor, si, sw, n) {
    const g = new Float32Array(30 * 9); for (let i = 0; i < n; i++) { if (nor[i * 4 + 3]) continue; let b = 0; for (let j = 1; j < 4; j++) if (sw[i * 4 + j] > sw[i * 4 + b]) b = j; b = si[i * 4 + b]; if (b >= 7 && b <= 14 || b >= HAND) continue; const x = Math.abs(pos[i * 3]), y = pos[i * 3 + 1] / .04, z = pos[i * 3 + 2] / .05 + 4; for (const r of [Math.floor(y), Math.ceil(y)]) for (const c of [Math.floor(z), Math.ceil(z)]) if (r >= 0 && r < 30 && c >= 0 && c < 9) g[r * 9 + c] = Math.max(g[r * 9 + c], x); } return g;
  }
  function turn(x, y, z, w, a, b, c, out, o) { const p = 2 * (y * c - z * b), q = 2 * (z * a - x * c), r = 2 * (x * b - y * a); out[o] = a + w * p + y * r - z * q; out[o + 1] = b + w * q + z * p - x * r; out[o + 2] = c + w * r + x * q - y * p; }

  // 穿著：貼圖透明度 1 是上身的布、.6 是下身的布，.8 是皮膚與鞋子不動，照原本的明暗換成指定顏色；kit 1 口罩、2 眼鏡、3 與 4 後背包
  const none = new T.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
  // 換下身顏色只染這個高度之間的布（公尺）：這幾位的鞋子、運動外套下擺在貼圖上跟褲子算同一塊
  const CUT = { w7: [.108, 9], h3: [.122, 9], h9: [.3, 9], k1: [.095, 9], w9: [-9, .87] }, color = c => { const v = new T.Color(c ?? '#fff'); return new T.Vector4(v.r, v.g, v.b, c ? 1 : 0); };
  // 這幾位領子最上面一截在貼圖上沒標成布，換色時會露出原來的顏色：領子高度以下、顏色跟原本衣服一樣的也一起換。前三個數是衣服原色占紅綠藍的比例
  const COLLAR = { h1: [.285, .285, .43, 1.511], h2: [.274, .31, .416, 1.451], h3: [.367, .389, .244, 1.522], h6: [.244, .302, .454, 1.507], h8: [.76, .205, .035, 1.462] };
  function dress(l, { top, bottom, mask, glasses, bag, hero, sign } = {}) {
    const u = { top9: { value: color(top) }, bottom9: { value: color(bottom) }, mean9: { value: new T.Vector2(...l.mean) }, cut9: { value: new T.Vector2(...(CUT[l.id] || [-9, 9])) }, collar9: { value: new T.Vector4(...(COLLAR[l.id] || [0, 0, 0, -9])) }, mask9: { value: color(mask) }, glass9: { value: color(glasses) }, bag9: { value: color(bag) }, hero9: { value: color(hero) }, sign9: { value: sign || none }, signAt9: { value: l.tall * .72 }, eye9: { value: new T.Vector3(...l.eye) }, fade9: { value: 1 }, lid9: { value: 0 }, cheek9: { value: new T.Vector2(...l.cheek) } };
    const m = new T.MeshLambertMaterial({ map: l.map, alphaTest: .42, side: T.DoubleSide }); m.name = '人物'; m.wear = u; u.lamp9 = lamp;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kit; varying float vKit; varying vec4 vRest; uniform vec4 mask9, glass9, bag9;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit = kit; vRest = vec4(position, normal.z); if ((kit > .5 && kit < 1.5 && mask9.a < .5) || (kit > 1.5 && kit < 2.5 && glass9.a < .5) || (kit > 2.5 && bag9.a < .02)) transformed = vec3(0.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LID + '\nvarying float vKit; varying vec4 vRest; uniform vec4 top9, bottom9, mask9, glass9, bag9, hero9; uniform vec2 mean9, cut9; uniform vec4 collar9; uniform sampler2D sign9; uniform vec3 eye9; uniform float signAt9, fade9, lid9; uniform vec2 cheek9; uniform float lamp9;\n// 布料換色的明暗：比平均亮的地方收斂，貼圖接縫旁的淺色才不會變成亮線\nfloat dye9(float k) { return k < 1. ? pow(max(k, .05), .8) : 1. + .3 * (1. - exp((1. - k) * 2.67)); }')
        .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * lamp9 * mix(.6, 1., dot(normalize(normal), (viewMatrix * vec4(0., 1., 0., 0.)).xyz) * .5 + .5);\n#include <opaque_fragment>')
        .replace('#include <map_fragment>', `if ((fade9 < .999 || vKit > 2.5 && bag9.a < .999) && fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) >= (vKit > 2.5 ? min(fade9, bag9.a) : fade9)) discard;
if (vKit > .5) {
  if (vKit < 1.5) { float f = 0.; for (int i = 0; i < 3; i++) { float d = vMapUv.y - .36 - float(i) * .16; f += smoothstep(.03, 0., abs(d)) * .16; } float e = smoothstep(.07, .03, min(vMapUv.y, 1. - vMapUv.y)); diffuseColor = vec4(mask9.rgb * (1. - f - e * .1), 1.); }
  else if (vKit < 2.5) diffuseColor = vec4(glass9.rgb, 1.);
  else { float z = smoothstep(.02, .008, abs(vMapUv.y - .13)); diffuseColor = vec4(bag9.rgb * (vKit > 3.5 ? .86 : 1.) * (1. - z * .5), 1.); }
} else {
  vec4 t9 = texture2D(map, vMapUv);
  float g9 = dot(t9.rgb, vec3(.3, .59, .11)), up9 = smoothstep(.87, .95, t9.a), lo9 = (1. - smoothstep(.65, .74, t9.a)) * step(cut9.x, vRest.y) * step(vRest.y, cut9.y); if (abs(vRest.y - collar9.w + .05) < .05) up9 = max(up9, smoothstep(.12, .09, distance(t9.rgb / max(dot(t9.rgb, vec3(1.)), .02), collar9.rgb)));
  t9.rgb = mix(t9.rgb, top9.rgb * dye9(g9 / mean9.x), up9 * top9.a); t9.rgb = mix(t9.rgb, bottom9.rgb * dye9(g9 / mean9.y), lo9 * bottom9.a); t9.a = 1.;
  { vec2 g = vec2(vRest.x, vRest.y - signAt9) / .17 + .5; if (vRest.w > .2 && g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) { vec4 e = texture2D(sign9, g); t9.rgb = mix(t9.rgb, e.rgb, e.a); } }
  if (hero9.a > .5 && vRest.z > eye9.z) { vec2 g = vec2(abs(vRest.x) / eye9.x, (vRest.y - eye9.y) / eye9.x); float w = .52 - .2 * smoothstep(.45, 0., g.x) - .16 * smoothstep(1.4, 2.1, g.x), hole = smoothstep(.4, .44, length((g - vec2(1., 0.)) * vec2(1.15, 1.))); g.y -= (g.x - 1.) * .12; t9.rgb = mix(t9.rgb, hero9.rgb, smoothstep(w + .04, w - .02, abs(g.y)) * hole); }
  if (lid9 > 0. && vRest.z > eye9.z - .012) t9.rgb = lid(t9.rgb, texture2D(map, cheek9).rgb, vec2(abs(vRest.x) - eye9.x, vRest.y - eye9.y) / eye9.x, lid9);
  diffuseColor *= t9;
}`);
    };
    m.customProgramCacheKey = () => '人物9'; return m;
  }

  const Q = new Float32Array(KEEP * 4), G = new Float32Array(KEEP * 4), P = new Float32Array(KEEP * 3), R = new Float32Array(3);
  function lerp(A, stride, from, count, f, out, o) { // 兩格之間補，並重新標準化
    const i = Math.floor(f), u = f - i, a = i * stride + from, b = a + stride;
    for (let k = 0; k < count; k++) { const s = a + k * 4, e = b + k * 4; let x = A[s], y = A[s + 1], z = A[s + 2], w = A[s + 3]; if (u > 0) { x += (A[e] - x) * u; y += (A[e + 1] - y) * u; z += (A[e + 2] - z) * u; w += (A[e + 3] - w) * u; } const l = 1 / Math.hypot(x, y, z, w); out[o + k * 4] = x * l; out[o + k * 4 + 1] = y * l; out[o + k * 4 + 2] = z * l; out[o + k * 4 + 3] = w * l; }
  }
  class Person {
    constructor(l, size = 1, wear) {
      this.look = l; this.size = size; this.sex = 'fw'.includes(l.id[0]) ? 'f' : 'm'; this.rig = new Rig();
      const m = this.mesh = new T.SkinnedMesh(l.lod[0], dress(l, wear)); m.name = '人物'; m.bindMode = T.DetachedBindMode; m.bind(this.rig, same); m.boundingSphere = l.lod[0].boundingSphere; m.scale.setScalar(size); m.castShadow = false; m.receiveShadow = true;
      this.q = new Float32Array(KEEP * 4); this.root = new Float32Array(3); this.q0 = new Float32Array(KEEP * 4); this.r0 = new Float32Array(3);
      this.clip = null; this.t = 0; this.fade = 1; this.span = .4; this.gaze = 0; this.nod = 0; this.roll = 0; this.torso = null; this.drop = 0; this.palm = new Float32Array(14);
    }
    // 換動作：從現在的姿勢接過去
    play(name, { fade = .45, at = 0, rate = 1, loop = true } = {}) {
      const c = clips.get(this.sex + '_' + name) || clips.get((this.sex === 'f' ? 'm' : 'f') + '_' + name); if (!c) throw Error('沒有動作 ' + name);
      if (this.clip && this.set) { this.q0.set(this.q); this.r0.set(this.root); this.fade = 0; this.span = fade; } else this.fade = 1; // 還沒擺過姿勢就沒有東西可以接，硬接會從地面底下升上來
      this.clip = c; this.name = name; this.t = at < 0 ? Math.random() * c.dur : at; this.rate = rate; this.loop = loop; this.over = false; return c;
    }
    // moved：這一格走了幾公尺。走路的腳步照距離推進，腳才不會滑
    step(dt, moved = 0) {
      const c = this.clip; if (!c) return;
      if (c.stride) this.t += moved / (c.stride * this.look.leg / c.leg * this.size) * c.dur; else this.t += dt * this.rate;
      if (this.t >= c.dur) { if (this.loop) { if (!c.stride) { this.play(this.name, { fade: .7, rate: this.rate }); return; } this.t %= c.dur; } else { this.t = c.dur; this.over = true; } }
      if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / this.span);
    }
    get turned() { const c = this.clip, f = this.t / c.dur * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)); return c.Y ? (c.Y[i] + (c.Y[i + 1] - c.Y[i]) * (f - i)) / 1e4 : 0; }
    pose() {
      this.set = true; const c = this.clip, l = this.look, q = this.q, row = 3 + HAND * 4, f = Math.min(c.n - 1.0001, this.t / c.dur * (c.n - 1)), i = Math.floor(f), u = f - i, k = l.leg / c.leg;
      lerp(c.B, row, 3, HAND, f, q, 0); lerp(c.H, (KEEP - HAND) * 4, 0, KEEP - HAND, Math.min(c.m - 1.0001, this.t / c.dur * (c.m - 1)), q, HAND * 4);
      for (let a = 0; a < 3; a++) this.root[a] = (c.B[i * row + a] + (c.B[(i + 1) * row + a] - c.B[i * row + a]) * u) / 1e4 * k;
      if (this.fade < 1) {
        const e = this.fade * this.fade * (3 - 2 * this.fade), o = this.q0;
        for (let b = 0; b < KEEP * 4; b += 4) { const s = o[b] * q[b] + o[b + 1] * q[b + 1] + o[b + 2] * q[b + 2] + o[b + 3] * q[b + 3] < 0 ? -1 : 1; let x = o[b] * s, y = o[b + 1] * s, z = o[b + 2] * s, w = o[b + 3] * s; x += (q[b] - x) * e; y += (q[b + 1] - y) * e; z += (q[b + 2] - z) * e; w += (q[b + 3] - w) * e; const n = 1 / Math.hypot(x, y, z, w); q[b] = x * n; q[b + 1] = y * n; q[b + 2] = z * n; q[b + 3] = w * n; }
        for (let a = 0; a < 3; a++) this.root[a] = this.r0[a] + (this.root[a] - this.r0[a]) * e;
      }
      // pin 是坐著時臀部的水平位置 [x, z, 程度]，drop 是把臀部調到椅面高度，feet 是兩隻腳踝要踩的位置 [x, y, z, 程度]，膝蓋跟著彎
      if (this.pin) { const [x, z, k] = this.pin; this.root[0] += (x - this.root[0]) * k; this.root[2] += (z - this.root[2]) * k; }
      if (this.grab) for (const g of this.grab) this.fist(g.side, g.k ?? 1, g.sticks ? grip(l, PARENT).q : g.own);
      this.root[1] += this.drop; for (let b = 0; b < KEEP; b++) this.one(b);
      if (this.drop || this.feet) { this.leg(15, this.feet?.[0]); this.leg(19, this.feet?.[1]); } this.root[1] -= this.drop;
      if (l.lap && /sit_chair|sit_down/.test(this.name)) this.rest(8, 15, 10), this.rest(12, 19, 14);
      else for (const u of [8, 12]) if (!this.arms?.some(a => (a.k ?? 1) >= 1 && a.side === (u === 8 ? 'l' : 'r'))) this.clear(u);
      if (this.arms) for (const a of this.arms) this.bend(a);
      this.wring(8, -1); this.wring(12, 1);
      // 兩隻手掌的位置與方向，拿手機、提包要用
      this.palm.set(G.subarray(40, 44), 0); this.palm.set(P.subarray(30, 33), 4); this.palm.set(G.subarray(56, 60), 7); this.palm.set(P.subarray(42, 45), 11);
    }
    // 算一根骨頭的方向、位置與蒙皮矩陣。force 有給就用指定的方向（世界座標，人自己的座標系）
    one(b, force) {
      const q = this.q, l = this.look, M = this.rig.boneMatrices, B = l.bind, r = l.rest, N = l.un, o = b * 4, p = PARENT[b]; let x = q[o], y = q[o + 1], z = q[o + 2], w = q[o + 3];
      if (p < 0) { P[0] = this.root[0]; P[1] = this.root[1]; P[2] = this.root[2]; }
      else {
        const a = p * 4, X = G[a], Y = G[a + 1], Z = G[a + 2], W = G[a + 3], s = b * 3; turn(X, Y, Z, W, r[s], r[s + 1], r[s + 2], P, s); P[s] += P[p * 3]; P[s + 1] += P[p * 3 + 1]; P[s + 2] += P[p * 3 + 2];
        const x1 = W * x + X * w + Y * z - Z * y, y1 = W * y - X * z + Y * w + Z * x, z1 = W * z + X * y - Y * x + Z * w, w1 = W * w - X * x - Y * y - Z * z; x = x1; y = y1; z = z1; w = w1;
      }
      // 上身前後彎與左右歪 [往前, 往左肩]，分給三節脊椎
      if (this.torso && b > 1 && b < 5) { const [f, r] = this.torso, i = Math.sin(f / 6), c = Math.cos(f / 6), x1 = c * x + i * w, y1 = c * y - i * z, z1 = c * z + i * y, w1 = c * w - i * x, s = Math.sin(r / 6), e = Math.cos(r / 6); x = e * x1 - s * y1; y = e * y1 + s * x1; z = e * z1 + s * w1; w = e * w1 - s * z1; }
      if ((b === NECK || b === HEAD) && (this.gaze || this.nod || this.roll)) {
        const h = this.gaze * (b === NECK ? .4 : .6) / 2, s = Math.sin(h), e = Math.cos(h), x1 = e * x + s * z, y1 = e * y + s * w, z1 = e * z - s * x, w1 = e * w - s * y; x = x1; y = y1; z = z1; w = w1;
        if (this.nod) { const n = this.nod * (b === NECK ? .4 : .6) / 2, t = this.gaze * (b === NECK ? .4 : 1), i = Math.sin(n) * Math.cos(t), k = -Math.sin(n) * Math.sin(t), c = Math.cos(n), x2 = c * x + i * w - k * y, y2 = c * y + k * x - i * z, z2 = c * z + i * y + k * w, w2 = c * w - i * x - k * z; x = x2; y = y2; z = z2; w = w2; }
        if (this.roll) { const r = this.roll * (b === NECK ? .4 : .6) / 2, s = Math.sin(r), c = Math.cos(r), x2 = c * x - s * y, y2 = c * y + s * x, z2 = c * z + s * w, w2 = c * w - s * z; x = x2; y = y2; z = z2; w = w2; }
      }
      if (force) { x = force[0]; y = force[1]; z = force[2]; w = force[3]; }
      G[o] = x; G[o + 1] = y; G[o + 2] = z; G[o + 3] = w;
      // 蒙皮矩陣＝現在姿勢 × 綁定姿勢的反轉
      const X = N[o], Y = N[o + 1], Z = N[o + 2], W = N[o + 3], a = w * X + x * W + y * Z - z * Y, d = w * Y - x * Z + y * W + z * X, e = w * Z + x * Y - y * X + z * W, h = w * W - x * X - y * Y - z * Z, m = b * 16, s = b * 3;
      M[m] = 1 - 2 * (d * d + e * e); M[m + 1] = 2 * (a * d + e * h); M[m + 2] = 2 * (a * e - d * h); M[m + 4] = 2 * (a * d - e * h); M[m + 5] = 1 - 2 * (a * a + e * e); M[m + 6] = 2 * (d * e + a * h); M[m + 8] = 2 * (a * e + d * h); M[m + 9] = 2 * (d * e - a * h); M[m + 10] = 1 - 2 * (a * a + d * d); M[m + 15] = 1;
      turn(a, d, e, h, B[b * 7 + 4], B[b * 7 + 5], B[b * 7 + 6], R, 0); M[m + 12] = P[s] - R[0]; M[m + 13] = P[s + 1] - R[1]; M[m + 14] = P[s + 2] - R[2];
    }
    // 臀部高低變了以後，把腳踝留在原來的高度（或指定的位置），重新算膝蓋。椅子太高、腳搆不到地的小孩，大腿平放、小腿懸空
    leg(u, to9) {
      const rest = this.look.rest, v = (a, i) => [a[i], a[i + 1], a[i + 2]], g = b => [G[b * 4], G[b * 4 + 1], G[b * 4 + 2], G[b * 4 + 3]], S = v(P, u * 3), K0 = v(P, u * 3 + 3), F = v(P, u * 3 + 6), foot = g(u + 2), at = [F[0], F[1] - Math.min(this.drop, .05, Math.max(0, .1 - this.drop)), F[2]]; if (to9) for (let i = 0; i < 3; i++) at[i] += (to9[i] - at[i]) * to9[3];
      const l1 = Math.hypot(...v(rest, u * 3 + 3)), l2 = Math.hypot(...v(rest, u * 3 + 6)), to = sub(at, S), D = Math.min(Math.hypot(...to), (l1 + l2) * .999), n = unit(to), a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), k = sub(K0, S), out = unit(sub(k, n.map(c => c * dot(k, n)))), K = S.map((c, i) => c + n[i] * a + out[i] * h), E = S.map((c, i) => c + n[i] * D);
      const r1 = arc(unit(k), unit(sub(K, S))), f = times(r1, g(u + 1)), r2 = arc(unit(rot(f, v(rest, u * 3 + 6))), unit(sub(E, K))); this.one(u, times(r1, g(u))); this.one(u + 1, times(r2, f)); this.one(u + 2, foot); this.one(u + 3);
    }
    // 坐著時手掌平放在自己那邊的大腿上：貼著腿面，手指順著前臂，手腕不往旁邊折。每個人手臂長短與腿的粗細不同，動作資料的高度只是大概
    rest(arm, leg9, hand) {
      const v = b => [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], add = (a, b, k) => a.map((c, i) => c + b[i] * k), W = v(hand), f = hand === 10 ? 29 : 44, M = v(f), long = Math.hypot(...sub(M, W)), palm = add(W, sub(M, W), .85), A = v(leg9), D = sub(v(leg9 + 1), A), d = unit(D), full = Math.hypot(...D);
      const t = Math.min(.72, Math.max(.3, dot(sub(palm, A), d) / full)), c = add(A, D, t), e = t * 5 - 1, i = Math.min(3, Math.max(0, Math.floor(e))), r = this.look.lap[i] + (this.look.lap[i + 1] - this.look.lap[i]) * (e - i), side = unit(cross([0, 1, 0], d)), up = cross(d, side), flat = Math.min(1, Math.hypot(d[0], d[2]) * 1.3), gap = palm[1] - c[1] - r, k = (1 - Math.min(1, Math.max(0, (gap - .09) / .1))) * flat; if (k <= 0) return;
      const s = Math.min(.42, Math.max(-.42, dot(sub(palm, c), side) / r)), n = unit(add(up.map(x => x * Math.sqrt(1 - s * s)), side, s)), E = v(arm + 1), S = v(arm), top = add(add(c, side, s * r), up, Math.sqrt(1 - s * s) * r), on = a => unit(sub(a, n.map(x => x * dot(a, n))));
      let F = on(sub(M, W)), at; for (let j = 0; j < 2; j++) { at = add(add(top, n, .027), F, -long * .85); const a = on(sub(at, E)), g = Math.atan2(dot(cross(a, F), n), dot(a, F)), h = Math.min(.3, Math.max(-.3, g)); F = unit(add(a.map(x => x * Math.cos(h)), cross(n, a), Math.sin(h))); }
      const mid = S.map((x, j) => (x + at[j]) / 2), len = b => Math.hypot(this.look.rest[b * 3], this.look.rest[b * 3 + 1], this.look.rest[b * 3 + 2]), most = (len(arm + 1) + len(arm + 2)) * .965; for (let j = 0; j < 6 && Math.hypot(...sub(at, S)) > most; j++) at = add(at, d, -.02); // 手臂快打直了就往大腿根部挪
      const w = arm === 8 ? 'l' : 'r'; this.fist(w, k * .8, lapHand(this.look, PARENT)); this.bend({ side: w, at, elbow: sub(E, mid).map(x => x * 4), point: add(F, n, -.10), palm: n.map(x => -x), k });
    }
    // 站著、走路時垂下來的手不插進衣服裡：照這個人身體在那個高度的寬度往外讓
    clear(u) {
      const f = u === 8 ? 29 : 44; let push = 0, away = null;
      for (const b of [u + 2, f, f + 1, f + 2]) { const [d, dir] = this.poke(P[b * 3], P[b * 3 + 1], P[b * 3 + 2], u); if (d > push) { push = d; away = dir; } }
      if (!away) return; push = Math.min(push, .14); const i = u * 3, at = [0, 1, 2].map(j => P[i + 6 + j] + away[j] * push), elbow = [0, 1, 2].map(j => (P[i + 3 + j] - (P[i + j] + P[i + 6 + j]) / 2) * 4 + away[j] * .15); this.bend({ side: u === 8 ? 'l' : 'r', at, elbow });
    }
    // 這一點陷進身體多深、該往哪邊讓。u 是哪隻手臂
    poke(px, py, pz, u, bases = u === 8 ? [PARENT[15], 15] : [PARENT[19], 19]) {
      const l = this.look, e = u === 8 ? 1 : -1; let push = 0, away = null;
      for (const base of bases) {
        const o = base * 4, m = base * 16, M = this.rig.boneMatrices, x = px - M[m + 12], y = py - M[m + 13], z = pz - M[m + 14], X = M[m] * x + M[m + 1] * y + M[m + 2] * z, Y = (M[m + 4] * x + M[m + 5] * y + M[m + 6] * z) / .04, Z = (M[m + 8] * x + M[m + 9] * y + M[m + 10] * z) / .05 + 4;
        if (Y < 0 || Y >= 29 || Z < 0 || Z >= 8) continue; const r = Math.floor(Y), c = Math.floor(Z), g = (i, j) => l.wide[i * 9 + j], v = Y - r, w = Z - c, need = (g(r, c) * (1 - w) + g(r, c + 1) * w) * (1 - v) + (g(r + 1, c) * (1 - w) + g(r + 1, c + 1) * w) * v; if (!need) continue;
        const d = need + .024 - X * e; if (d > push) { push = d; away = [M[m] * e, M[m + 1] * e, M[m + 2] * e]; }
      }
      return [push, away];
    }
    // 扭轉骨頭的矩陣：手掌相對前臂轉了幾度，沿著前臂分段轉過去；上臂相對肩膀的也一樣。s 是手心往上翻時的正負
    wring(u, s) {
      const l = this.look, N = l.un, M = this.rig.boneMatrices, K = b => times([G[b * 4], G[b * 4 + 1], G[b * 4 + 2], G[b * 4 + 3]], [N[b * 4], N[b * 4 + 1], N[b * 4 + 2], N[b * 4 + 3]]), v = b => [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], back = q => [-q[0], -q[1], -q[2], q[3]], up = K(u), fore = K(u + 1), S = v(u), E = v(u + 1), x = unit(sub(v(u + 2), E)), y = unit(sub(E, S));
      const angle = (a, b, n) => { const r = times(a, back(b)), t = 2 * Math.atan2(dot(r, n), r[3]); return t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t; };
      const put = (b, n, a, q, j) => { const [X, Y, Z, W] = times([n[0] * Math.sin(a / 2), n[1] * Math.sin(a / 2), n[2] * Math.sin(a / 2), Math.cos(a / 2)], q), m = b * 16, B = l.bind; M[m] = 1 - 2 * (Y * Y + Z * Z); M[m + 1] = 2 * (X * Y + Z * W); M[m + 2] = 2 * (X * Z - Y * W); M[m + 4] = 2 * (X * Y - Z * W); M[m + 5] = 1 - 2 * (X * X + Z * Z); M[m + 6] = 2 * (Y * Z + X * W); M[m + 8] = 2 * (X * Z + Y * W); M[m + 9] = 2 * (Y * Z - X * W); M[m + 10] = 1 - 2 * (X * X + Y * Y); M[m + 15] = 1; turn(X, Y, Z, W, B[j * 7 + 4], B[j * 7 + 5], B[j * 7 + 6], R, 0); for (let c = 0; c < 3; c++) M[m + 12 + c] = P[j * 3 + c] - R[c]; };
      let a = angle(K(u + 2), fore, x) * s; if (a < -1.75) a += 2 * Math.PI; a *= s; FORE[u + 1].forEach((b, i) => i && put(b, x, a * i / 3, fore, u + 1)); // 手心往上翻最多一百六十度，往下翻只有一點點
      const c = angle(up, K(u - 1), y); UPPER[u].forEach((b, i) => i < 2 && put(b, y, -c * (1 - i / 2), up, u));
    }
    // 筷子怎麼握在這個人的手上
    get parent() { return PARENT; }
    get grip() { return grip(this.look, PARENT); }
    // 手指握起來：借滑手機那段的右手，左手用鏡像。own 是右手自己的十五節手指
    fist(side, k = 1, own) {
      const c = clips.get(this.sex + '_cell_phone_textmessage'), n = (KEEP - HAND) * 4; if (!this.held) { this.held = new Float32Array(n); lerp(c.H, n, 0, KEEP - HAND, Math.floor(c.m * .4), this.held, 0); }
      const q = this.q, h = own || this.held, from = own ? 0 : 60, to = side === 'l' ? 0 : 60; for (let i = 0; i < 60; i += 4) { const m = side === 'l' ? -1 : 1, o = HAND * 4 + to + i; let x = h[from + i] * m, y = h[from + i + 1] * m, z = h[from + i + 2], w = h[from + i + 3]; if (x * q[o] + y * q[o + 1] + z * q[o + 2] + w * q[o + 3] < 0) { x = -x; y = -y; z = -z; w = -w; } x = q[o] + (x - q[o]) * k; y = q[o + 1] + (y - q[o + 1]) * k; z = q[o + 2] + (z - q[o + 2]) * k; w = q[o + 3] + (w - q[o + 3]) * k; const e = 1 / Math.hypot(x, y, z, w); q[o] = x * e; q[o + 1] = y * e; q[o + 2] = z * e; q[o + 3] = w * e; }
    }
    // 手肘往裡面收，碰到自己的身體就停
    snug(make, wide, tight, u) {
      if (!tight) return make(wide); const l = Math.hypot(...wide) || 1; let E; for (const k of [1, .8, .6, .4, .2, 0]) { E = make(tight.map((c, i) => c * k + wide[i] / l * (1 - k))); if (this.poke(...E, u, [2, 3])[0] < .004) break; } return E;
    }
    // 把手伸到指定位置：at 手腕位置、elbow 手肘往哪邊、point 手指方向、palm 掌心方向（都是人自己的座標系）
    bend({ side, at, elbow, point, palm, k = 1 }) { // k 是伸手的程度，0 是原本的動作
      const near = this.tuck?.[+(side !== 'l')] || 0; let tight = null; if (near) { const l = Math.hypot(...elbow) || 1; tight = [0, -1, -.3].map((c, i) => elbow[i] / l * (1 - near) + c * near); } // 旁邊有人坐：手肘收到身體前面，不往外撐
      const u = side === 'l' ? 8 : 12, rest = this.look.rest, v = (a, i) => [a[i], a[i + 1], a[i + 2]], g = b => [G[b * 4], G[b * 4 + 1], G[b * 4 + 2], G[b * 4 + 3]]; if (k < 1) { const e = v(P, u * 3 + 6), j = v(P, u * 3 + 3), mid = P.subarray(u * 3, u * 3 + 3); at = at.map((c, i) => e[i] + (c - e[i]) * k); elbow = elbow.map((c, i) => (j[i] - (mid[i] + e[i]) / 2) * 4 * (1 - k) + c * k); }
      const S = v(P, u * 3), l1 = Math.hypot(...v(rest, u * 3 + 3)), l2 = Math.hypot(...v(rest, u * 3 + 6)), to = sub(at, S), D = Math.min(Math.hypot(...to), (l1 + l2) * .995), n = unit(to), a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), elbowAt = to9 => { const o = unit(sub(to9, n.map(c => c * dot(to9, n)))); return S.map((c, i) => c + n[i] * a + o[i] * h); }, E = this.snug(elbowAt, elbow, tight, u), H = S.map((c, i) => c + n[i] * D);
      let r1 = arc(unit(rot(g(u), v(rest, u * 3 + 3))), unit(sub(E, S)));
      // 上臂順著手肘彎的方向轉，不然手肘會往側邊折、袖子擠出尖角
      { const x = unit(sub(E, S)), flat = a => sub(a, x.map(c => c * dot(a, x))), was = flat(rot(times(r1, g(u + 1)), v(rest, u * 3 + 6))), want = flat(sub(H, E)), a = Math.atan2(dot(cross(was, want), x), dot(was, want)) / 2 * Math.min(1, Math.hypot(...want) / .05); r1 = times([...x.map(c => c * Math.sin(a)), Math.cos(a)], r1); }
      const q1 = times(r1, g(u)), f = times(r1, g(u + 1)), r2 = arc(unit(rot(f, v(rest, u * 3 + 6))), unit(sub(H, E))), q3a = times(r2, times(r1, g(u + 2))); let q2 = times(r2, f), q3 = q3a;
      if (point) { const mid = (side === 'l' ? 29 : 44) * 3, th = (side === 'l' ? 23 : 38) * 3, fx = unit(v(rest, mid)), up0 = v(rest, th), k0 = unit(cross(fx, up0)).map(c => side === 'l' ? c : -c); const r3 = arc(unit(rot(q3, fx)), unit(point)), q4 = times(r3, q3), have = unit(rot(q4, k0)), p1 = unit(point), want = unit(sub(palm, p1.map(c => c * dot(palm, p1)))), ang = Math.atan2(dot(cross(have, want), p1), dot(have, want)); const q5 = times([...p1.map(c => c * Math.sin(ang / 2)), Math.cos(ang / 2)], q4), s = q5[0] * q3[0] + q5[1] * q3[1] + q5[2] * q3[2] + q5[3] * q3[3] < 0 ? -1 : 1, m = q3.map((c, i) => c + (q5[i] * s - c) * k), l = Math.hypot(...m); q3 = m.map(c => c / l); }
      this.one(u, q1); this.one(u + 1, q2); this.one(u + 2, q3); for (let b = side === 'l' ? 23 : 38, e = b + 15; b < e; b++) this.one(b);
    }
    // 換衣服顏色與配件，寫法跟 make 的 wear 一樣；沒寫的回到原樣
    suit(wear) { const { top, bottom, mask, glasses, bag } = wear || {}, u = this.mesh.material.wear; for (const [k, c] of Object.entries({ top9: top, bottom9: bottom, mask9: mask, glass9: glasses, bag9: bag })) u[k].value.copy(color(c)); }
    // 淡入淡出（網點），0 看不到
    fade9(k) { this.mesh.material.wear.fade9.value = k; }
    // 閉眼，1 完全閉上
    shut(k) { this.mesh.material.wear.lid9.value = k; }
    // 人的原點搬動後，過渡中的舊姿勢跟著補回來，畫面才不會跳
    rebase(x, z) { this.r0[0] += x; this.r0[2] += z; }
    // 某根骨頭上的點，換成人自己的座標
    on(b, p) { const M = this.rig.boneMatrices, m = b * 16; return [0, 1, 2].map(i => M[m + i] * p[0] + M[m + 4 + i] * p[1] + M[m + 8 + i] * p[2] + M[m + 12 + i]); }
    detail(d) { const k = lite ? .6 : 1, n = d < 9 * k ? 0 : d < 24 * k ? 1 : 2; if (n !== this.level) { this.level = n; this.mesh.geometry = this.look.lod[n]; } }
    dispose() { this.rig.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
  }
  // 某段動作裡臀部的高度（公尺，照這個人的腿長換算）
  const hip = (l, c, t) => { const row = 3 + HAND * 4, f = Math.min(c.n - 1.0001, t / c.dur * (c.n - 1)), i = Math.floor(f), a = c.B[i * row + 1]; return (a + (c.B[(i + 1) * row + 1] - a) * (f - i)) / 1e4 * l.leg / c.leg; };
  return { look, clips, hip, person: (l, size, wear) => new Person(l, size, wear), async make(id, size, wear) { return new Person(await look(id), size, wear); } };
}
