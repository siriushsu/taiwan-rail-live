// 停妥之後示意乘客上下車：鏡頭前的兩三扇門，下車的先出來，站在門邊的再走進去。
// 位置一律用 [b, q]：b 離停車點往後幾公尺、q 離軌道中心往月台側幾公尺。走之前先把柱子、月台門、椅子、站著的人量成一張平面圖，路線避開它們，也避開彼此。
import { load, wearOf } from '../people/real/riders.mjs';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), CELL = .1, ROOM = .25, APART = .5;
const dice = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 4294967296;

// 沿線與場景座標互換
function frameOf(trip, end) {
  const way = trip.reverse23 ? -1 : 1, stop = trip.clock ? trip.clock(trip.duration).s : end.s;
  const pos = (b, q, y) => { const s = stop - way * b, p = trip.at(s), a = trip.angle(s), x = q * end.side; return [p.x + x * Math.cos(a), p.y + y, p.z - x * Math.sin(a)]; };
  // 場景座標換回來：先用附近的直線估，再修一次
  const back = (x, y, z, near) => { let b = near; for (let k = 0; k < 2; k++) { const o = pos(b, 0, 0), t = pos(b + 1, 0, 0), u = t[0] - o[0], w = t[2] - o[2]; b += ((x - o[0]) * u + (z - o[2]) * w) / (u * u + w * w); } const o = pos(b, 0, 0), r = pos(b, 1, 0); return [b, (x - o[0]) * (r[0] - o[0]) + (z - o[2]) * (r[2] - o[2]), y - o[1]]; };
  return { way, stop, pos, back };
}

// 月台平面圖：膝蓋到頭頂之間有東西的格子都算擋住。一格畫面只做幾毫秒，不讓開車卡一下
async function survey(T, scene, F, end, from, to, floor) {
  const wide = Math.min(6, (end.w || 4) + .4), W = Math.ceil((to - from) / CELL), H = Math.ceil(wide / CELL), hit = new Uint8Array(W * H), q0 = end.d, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), M = new T.Matrix4(), ball = new T.Sphere(), list = [];
  const mid = (from + to) / 2, centre = new T.Vector3(...F.pos(mid, q0 + wide / 2, floor + 1)), reach = Math.hypot(to - from, wide) / 2 + 1, skip = o => /人物|旅客|乘客|本車/.test(o.name) || o.material?.blending === T.AdditiveBlending;
  const visit = o => { if (!o.visible || skip(o)) return; if (o.isMesh && o.geometry?.attributes.position) list.push(o); for (const k of o.children) visit(k); }; visit(scene);
  const O = F.pos(mid, 0, 0), t = F.pos(mid + 1, 0, 0), r = F.pos(mid, 1, 0), flat = v => { const x = v.x - O[0], z = v.z - O[2]; return [mid + x * (t[0] - O[0]) + z * (t[2] - O[2]), x * (r[0] - O[0]) + z * (r[2] - O[2]), v.y - O[1] - floor]; };
  const mark = (x, y, z) => { const p = F.back(x, y, z, mid), i = Math.floor((p[0] - from) / CELL), j = Math.floor((p[1] - q0) / CELL); if (i >= 0 && i < W && j >= 0 && j < H) hit[j * W + i] = 1; };
  const cut = (p, q, s, n) => { const A = flat(p), B = flat(q), C = flat(s), lo = k => Math.min(A[k], B[k], C[k]), hi = k => Math.max(A[k], B[k], C[k]); if (hi(0) < from - .5 || lo(0) > to + .5 || hi(1) < q0 - .5 || lo(1) > q0 + wide + .5 || hi(2) < .3 || lo(2) > 1.7) return;
    const d = [p.distanceTo(q), q.distanceTo(s), s.distanceTo(p)], m = Math.max(...d); if (m < CELL * 1.5 || n > 22) { const y = (A[2] + B[2] + C[2]) / 3; if (y > .3 && y < 1.7) mark((p.x + q.x + s.x) / 3, (p.y + q.y + s.y) / 3, (p.z + q.z + s.z) / 3); return; }
    const [u, v, w] = m === d[0] ? [p, q, s] : m === d[1] ? [q, s, p] : [s, p, q], h = u.clone().add(v).multiplyScalar(.5); cut(u, h, w, n + 1); cut(h, v, w, n + 1); };
  let clock = performance.now(); const rest = async () => { if (performance.now() - clock < 4) return; await new Promise(f => setTimeout(f, 12)); clock = performance.now(); };
  for (const o of list) { const g = o.geometry, P = g.attributes.position, ix = g.index, n = ix ? ix.count : P.count; if (!g.boundingSphere) g.computeBoundingSphere(); await rest();
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { M.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, M); M.premultiply(o.matrixWorld); } ball.copy(g.boundingSphere).applyMatrix4(M); if (!(ball.center.distanceTo(centre) < ball.radius + reach)) continue;
      const at = Math.max(0, g.drawRange.start), till = Math.min(n, at + g.drawRange.count); for (let i = at; i + 2 < till; i += 3) { if (i % 900 === 0) await rest(); a.fromBufferAttribute(P, ix ? ix.getX(i) : i).applyMatrix4(M); b.fromBufferAttribute(P, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(M); c.fromBufferAttribute(P, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(M); cut(a, b, c, 0); } } }
  const at = (b, q) => { const i = Math.floor((b - from) / CELL), j = Math.floor((q - q0) / CELL); return i < 0 || i >= W || j >= H ? 1 : j < 0 ? 0 : hit[j * W + i]; };
  const free = (b, q, r = ROOM) => { for (let x = -r; x <= r + 1e-6; x += CELL) for (let y = -r; y <= r + 1e-6; y += CELL) if (x * x + y * y <= r * r + .001 && at(b + x, q + y)) return false; return true; };
  return { free, clear: (A, B, r = 0) => { const n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / CELL); for (let i = 0; i <= n; i++) if (!free(A[0] + (B[0] - A[0]) * i / n, A[1] + (B[1] - A[1]) * i / n, r)) return false; return true; }, hit, W, H, from };
}

// 折線修圓，再依走了幾公尺查位置
export function path(points) {
  let p = points; for (let k = 0; k < 2; k++) p = [p[0], ...p.slice(1).flatMap((b, i) => { const a = p[i]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; }), p.at(-1)];
  const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { length: L.at(-1), at(d) { const x = clamp(d, 0, L.at(-1)); let i = 1; while (i < L.length - 1 && L[i] < x) i++; const k = (x - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k, p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]]; } };
}
const EASE = .35; // 起步到走穩幾秒
const gone = (m, t) => { const x = t - m.from; return x <= 0 ? 0 : m.v * (x < EASE ? x * x / 2 / EASE : x - EASE / 2); };

export async function createAct({ T, scene, trip, end, doors, lite = false, back = 4.6, cam: view }) {
  const F = frameOf(trip, end), floor = end.h, edge = end.d, plat = trip.crowd135?.plat?.[1], halt = window.stop90, ahead = (halt?.head?.(trip.id, trip.i + 1) ?? halt?.at?.(trip.id, trip.i + 1) ?? 0) + (trip.long ?? 0), table = halt?.platform?.(trip.id, trip.i + 1), long = plat && plat.hi - plat.lo;
  // 月台頭尾離停妥的車頭幾公尺。有停點表就照表，沒有的以站點為中心；都查不到就當作跟車一樣長
  const ends = table ? [ahead - table[1], ahead - table[0]] : plat ? [ahead - long / 2, ahead + long / 2] : [-6, doors.list.at(-1).at + 4], width = Math.min(plat?.w ?? 9, end.w || 9);
  const guestLead = halt?.guest ? Math.max(0, ends[0]) : 0;
  const on = doors.list.filter(d => d.at > ends[0] + 1.2 && d.at < ends[1] - 1.2), near = [20, 23].map(top => on.filter(d => d.at > 2.5 && d.at < top + guestLead)).find(l => l.length); if (!near) return null; // 車門鏡位只到二十公尺；客車一節一扇門的，倒推時第一扇在月台外，要再過去一點
  const from = Math.max(ends[0], near[0].at - back - 1), to = Math.min(ends[1], near.at(-1).at + 13), [{ K, looks }, plan] = await Promise.all([load(T, lite), survey(T, scene, F, { d: edge, w: width }, from, to, floor)]);
  // 主要那扇門：鏡頭擺得下、看過去沒有柱子擋著的第一扇
  const sight = d => { const eye = [d.at - back, edge + 2.2]; return (eye[0] < ends[0] + .4 ? 4 : 0) + (plan.free(...eye, .5) ? 0 : 3) + [[0, .3], [.8, .5], [2.5, .6], [-1, .6]].reduce((n, [x, y]) => n + !plan.clear(eye, [d.at + x, edge + y]), 0); };
  const main = near.reduce((a, d) => sight(d) < sight(a) ? d : a, near[0]), use = on.filter(d => d.at >= main.at && d.at < main.at + 11).slice(0, lite ? 2 : 3); if (use.length < 2) { const d = on.find(d => d.at > main.at && d.at < main.at + 13); if (d) use.push(d); }

  const men = [], rnd = dice(Math.round(F.stop * 7) + 11 | 0), flat = new T.PlaneGeometry(.7, .7).rotateX(-Math.PI / 2), shade = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;void main(){gl_FragColor=vec4(0.,0.,0.,.42*smoothstep(1.,.15,length(q)));}' });
  // 附近已經站著的人不要再出現一次；小孩不自己搭車
  const others = () => [...window.riders9?.all.values() || []].filter(r => r.P.mesh.visible && r.P.mesh.parent === scene).map(r => ({ r, at: F.back(...r.P.mesh.position.toArray(), main.at) })), seen = new Set(others().map(o => o.r.P.look.id));
  const cast = [...looks.keys()].filter(i => looks[i].id[0] !== 'k').map(i => [seen.has(looks[i].id) + rnd(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const half = use.length > 1 ? use.length * 2 : 3; for (let k = 0; k < half * 2; k++) { const n = cast[k % cast.length], P = K.person(looks[n], .97 + rnd() * .06, wearOf(n, Math.floor(rnd() * 1e9))), s = new T.Mesh(flat, shade); s.position.y = .015; P.mesh.add(s); P.mesh.visible = false; P.mesh.traverse(o => o.layers.set(27)); scene.add(P.mesh); const walk = rnd() < .5 ? 'walk_neutral_01' : 'walk_neutral_02', c = K.clips.get(P.sex + '_' + walk) || K.clips.get('m_' + walk); P.play(['idle_neutral_01', 'idle_waiting_01', 'idle_neutral_02'][k % 3], { at: rnd() * 3 }); men.push({ P, walk, v: c.stride * (P.look.leg / c.leg) * P.size / c.dur * (1.02 + rnd() * .1), off: k < half, door: use[k % half % use.length], turn: Math.floor(k % half / use.length), k: 0, d: 0, yaw: null, late: rnd() }); }

  let state = 'idle', t = 0, rate = 1, slip = 0, shift = 0, far = false, done = null, away = 0, cam = null, waiting = [], block = new Set(); const zone = [use[0].at - 3, use.at(-1).at + 9];
  const spot = m => m.path && (m.off || state !== 'wait') ? m.path.at(m.d) : m.stand;
  // slip：車門離原本的位置幾公尺（停短是正的）。沒有月台門的站，月台上的人跟著車門站；有月台門的站人對著月台門，兩邊差太多就不演，才不會穿過門扇
  const measure = () => { slip = window.ride?.state ? (F.stop - (trip.long ?? 0) - window.ride.state.s) * F.way : 0; shift = doors.aligned ? 0 : slip; far = !!doors.aligned && Math.abs(slip) > 1.2; };
  // 上車的人站的地方：門的兩邊，離門口一步，不擋下車的路。靠鏡頭那一邊的站開一點，才不會擋住門口
  const lead = Math.sign(view ? F.back(...view.position.toArray(), main.at)[0] - main.at : -1);
  // 站上那批不會動的候車旅客是整批併成一塊的：站在門前、或擋在鏡頭到門口之間的，演的時候把他們的三角形壓扁，收場再還原。他們有時比車站晚到，演之前再找一次
  let posts = []; const folk = [], hush = [], find = name => { const l = []; scene.traverse(o => { if (o.name === name) l.push(o); }); return l; };
  const inway = (b, q) => { const x = (b - main.at - shift) * lead; return q < edge + 2.6 && use.some(d => Math.abs(b - d.at - shift) < d.wide / 2 + 1.6) || x > 0 && x < back + 1.2 + Math.abs(shift) && q < edge + 3.4; };
  function gather() {   // posts：沒收起來的人站在哪，走路要繞開
    posts = [];
    const feet = find('platform-st6-feet'), v = new T.Vector3();
    find('platform-st6-people').forEach((o, n) => { if (!feet[n]) return; const A = feet[n].geometry.attributes.position, B = o.geometry.attributes.position, I = o.geometry.index, who = [];   // 腳下的影子一人十一個頂點，第一個在正中間
      for (let k = 0; k < A.count; k += 11) { const [b, q] = F.back(...v.fromBufferAttribute(A, k).applyMatrix4(feet[n].matrixWorld), main.at); const off = inway(b, q); who.push([A.getX(k), A.getZ(k), off]); if (!off) posts.push([b, q]); } if (!who.some(p => p[2])) return;
      const was = I.array.slice(), now = was.slice(); for (let i = 0; i < now.length; i += 3) { const x = B.getX(now[i]), z = B.getZ(now[i]); let near = who[0], least = 1 / 0; for (const p of who) { const l = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (l < least) { least = l; near = p; } } if (near[2]) now[i + 1] = now[i + 2] = now[i]; }
      const J = feet[n].geometry.index, old = J.array.slice(), next = old.slice(); who.forEach((p, k) => { if (p[2]) next.fill(k * 11, k * 30, k * 30 + 30); }); folk.push([I, was, now], [J, old, next]); });
  }
  // 地下站另外有一批：每格重算、有人站著有人走動，標成 out 就不畫
  function quiet() {
    const v = new T.Vector3();
    for (const o of find('BL12 月台旅客')) for (const H of o.userData.actors ?? []) {
      const n = Math.ceil((H.travel || 0) * 2), at = (x, z) => F.back(...o.localToWorld(v.set(x, 0, z)).toArray(), main.at), way = Array.from({ length: n + 1 }, (_, i) => at(H.cx, H.cz + (n ? H.travel * i / n : 0))); if (H.flow) way.push(at(8.5, H.cz));
      if (way.some(p => inway(p[0], p[1]))) hush.push([H, H.out]); else if (!n && !H.flow) posts.push(way[0].slice(0, 2));
    }
  }
  gather(); const thin = k => { for (const [I, ...l] of folk) { I.array.set(l[k]); I.needsUpdate = true; } for (const [H, was] of hush) H.out = !!k || was; };
  function stand() {
    const idle = others().filter(o => !o.r.O); block = new Set(idle.filter(o => use.some(d => Math.abs(o.at[0] - d.at - shift) < d.wide / 2 + 1.4) && o.at[1] < edge + 2.2).map(o => o.r)); waiting = idle.filter(o => !block.has(o.r)).map(o => o.at).concat(posts);
    const taken = []; for (const m of men) { if (far) { m.out = true; continue; } if (m.off) { m.stand = [m.door.at + slip, edge - .55, 0, 1]; continue; } const D = m.door.at + shift, gap = m.door.wide / 2, spots = []; for (let j = 0; j < 3; j++) for (const s of (m.turn + j) % 2 ? [-1, 1] : [1, -1]) for (const x of [.42, .7, 1]) spots.push(s === lead ? [D + s * (gap + x), edge + 1.3 + j * .5] : [D + s * (gap + x + j * .5), edge + .72 + j * .34 + (x - .42) * .3]);
      const ok = spots.find(p => p[0] > ends[0] + .5 && p[0] < ends[1] - .5 && plan.free(...p) && ![...taken, ...waiting].some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < APART + .08)); if (!ok) { m.out = true; continue; } taken.push(ok); m.stand = [...ok, D - ok[0], -.9]; }
  }
  // 排路線：一個一個排，跟月台上的東西、站著的人、前面排好的人都保持距離；繞不過去就換條路，再不行晚一點走，還是不行的就不出現
  function route() {
    const set = [], still = men.filter(m => !m.off && !m.out), here = (m, x) => m.from > x ? m.off ? null : m.stand : m.path.at(gone(m, x));
    const fits = m => { const N = m.from + m.path.length / m.v + .4; for (let x = 0; x < N; x += .12) { const p = here(m, x); if (!p) continue; const inside = p[1] < edge + .1; if (p[1] > edge + .55 && !plan.free(p[0], p[1])) return false; if (!inside && waiting.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < APART)) return false; for (const o of set) { const q = here(o, x); if (q && !(inside && q[1] < edge - .7) && Math.hypot(q[0] - p[0], q[1] - p[1]) < APART) return false; } for (const o of still) if (o !== m && !set.includes(o) && Math.hypot(o.stand[0] - p[0], o.stand[1] - p[1]) < APART) return false; } return true; };
    const order = [...men.filter(m => m.off), ...still].filter(m => !m.out), free = new Map(use.map(d => [d, [0, 0]]));   // 每扇門下一個人最早什麼時候動身：[下車的, 上車的]
    for (const m of order) { const D = m.door.at + shift, C = m.door.at + slip, lanes = []; let ok = false;
      if (m.off) for (const x of [-.18, .18, 0]) for (const y of [2, 2.5, 1.7, 3, 3.6, 1.4]) if (y < width - .45) for (const len of [9, 6, 4]) for (const lean of [.6, 1.4]) lanes.push([[C + x * .4, edge - 1.25], [C + x * .5, edge - .5], [D + x, edge + .45], [D + x + lean * .4, edge + 1.05], [D + x + lean + .8, edge + y], [Math.min(D + len + m.turn, ends[1] - .8), edge + y + (m.late - .5) * .5]]);
      if (m.off) for (const y of [2.8, 2.2, 1.7]) if (y < width - .4) for (const x of [1.6, .6, -.5]) lanes.push([[C + .1, edge - 1.25], [C + .1, edge - .5], [D + .1, edge + .45], [D + x * .4, edge + 1.05], [D + x, edge + y]]); // 旁邊走不通的窄月台，就往裡面走幾步
      if (!m.off) for (const x of [.16, .3, 0]) for (const e of [1, -1]) { const s = Math.sign(m.stand[0] - D) || 1; lanes.push([m.stand.slice(0, 2), [D + s * (x + .12), edge + .5], [C + s * x * .5, edge - .25], [C + s * x * .3, edge - .95], [C + s * e * .55, edge - 1.32], [C + s * e * 1.25, edge - 1.38]]); }
      const next = free.get(m.door), first = m.off ? next[0] + .1 + m.late * .2 : next[1] + m.late * .15; for (let wait = 0; wait < 4 && !ok; wait += .3) for (const l of lanes) { m.path = path(l); m.from = first + wait; if (fits(m)) { ok = true; break; } }
      if (!ok) { m.out = true; m.path = null; continue; } set.push(m); m.end = m.from + m.path.length / m.v + EASE / 2; next[+!m.off] = m.from + .8; if (m.off) { let x = m.from; while (m.path.at(gone(m, x))[1] < edge + .8) x += .05; next[1] = Math.max(next[1], x - .9); }
    }
    const last = Math.max(...set.filter(m => !m.off).map(m => m.end), 0); return { on: set.filter(m => !m.off).length, off: set.filter(m => m.off).length, last };
  }

  function put(m, dt) {
    const { P } = m, p = spot(m), walking = m.moved > 0, want = Math.atan2(...(() => { const a = F.pos(p[0], p[1], 0), h = Math.hypot(p[2], p[3]) || 1, b = F.pos(p[0] + p[2] / h * .2, p[1] + p[3] / h * .2, 0); return [b[0] - a[0], b[2] - a[2]]; })()), low = doors.floor ?? floor, y = floor + (low - floor) * clamp((edge + .12 - p[1]) / .3);
    m.yaw = m.yaw == null ? want : m.yaw + wrap(want - m.yaw) * (1 - Math.exp(-dt * (walking ? 9 : 3)));
    P.mesh.position.set(...F.pos(p[0], p[1], y)); P.mesh.rotation.y = m.yaw;
    if (walking && P.name !== m.walk) P.play(m.walk, { fade: .22, at: m.late }); else if (!walking && P.clip.stride) P.play('idle_neutral_01', { fade: .3 });
    P.step(P.clip.stride ? 0 : dt, m.moved); if (P.clip.stride && P.fade < 1) P.fade = Math.min(1, P.fade + dt / P.span);
    P.fade9(m.k); P.mesh.visible = m.k > .01; if (!P.mesh.visible) return; P.detail(cam ? cam.position.distanceTo(P.mesh.position) : 5); P.pose();
  }
  // 原本就在這幾扇門上下車的人先收起來，遠一點的照走。站在門口又不上車的也收起來，不然會擋住路跟鏡頭
  function hide(k) { for (const { r, at } of others()) if (r.O || block.has(r)) { const a = block.has(r) ? 0 : Math.max(clamp((zone[0] - at[0]) / 1.5), clamp((at[0] - zone[1]) / 1.5)); r.P.fade9(1 - (1 - a) * k); if (a * k + 1 - k < .01) r.P.mesh.visible = false; } }

  const act = { men, plan, F, focus: main.at, use: use.map(d => d.at), ends, get state() { return state; }, get t() { return t; },
    show() { if (state !== 'idle') return; measure(); if (!folk.length || Math.abs(shift) > .3) { folk.length = 0; gather(); } quiet(); thin(1); stand(); act.info = route(); state = 'wait'; for (const m of men) if (!m.out && (!m.off || !m.turn)) m.k = 1; },
    // 開門到關門之間不到四秒，走得完就用原本的倍率，走不完再快一點。最後一秒是進了車廂以後的事，不算
    go(r = 2) { if (state === 'idle') act.show(); if (state !== 'wait') return Promise.resolve(); rate = clamp((act.info.last - 1) / 3.7, r, r * 1.3); state = 'open'; t = 0; return new Promise(f => { done = f; }); },
    frame(dt, eye) {
      if (eye) cam = eye; if (state === 'idle' || state === 'gone') return; if (state === 'open' && (doors.now ?? 1) > .55) state = 'run'; const x = Math.min(.1, dt) * (state === 'run' ? rate : 1);
      if (state === 'run') t += x; if (away) { away += dt; if (away > 1) { act.dispose(); return; } }
      for (const m of men) { if (m.out) { m.k = 0; m.P.mesh.visible = false; continue; } m.moved = 0;
        if (m.path && state !== 'wait') { const d = Math.min(m.path.length, gone(m, t)); m.moved = d - m.d; m.d = d; if (m.off) m.k = Math.min(1, m.k + (t > m.from - .25 ? x / .25 : 0)); else if (m.path.length - d < .5) m.k = Math.max(0, m.k - x / .3); }
        const k = away ? clamp((.45 + m.late * .5 - away) / .3) : 1, was = m.k; m.k = Math.min(m.k, k); put(m, x); if (!away) m.k = was; }
      hide(away ? clamp(1 - away / .6) : 1); if (done && state === 'run' && t >= act.info.last) { done(); done = null; }
    },
    close() { if (!away) away = 1e-3; done?.(); done = null; },
    dispose() { if (state === 'gone') return; if (state !== 'idle') thin(0); state = 'gone'; done?.(); done = null; for (const r of window.riders9?.all.values() || []) if (r.O || block.has(r)) r.P.fade9(r.alpha ?? 1); for (const m of men) m.P.dispose(); flat.dispose(); shade.dispose(); } };
  return act;
}
