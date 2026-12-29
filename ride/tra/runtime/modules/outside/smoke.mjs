// 蒸汽機車煙囪冒的煙。一團一團吐出來以後留在原地慢慢散開，車子往前開，煙就拖在後面。
// 汽門開得大又黑又濃、跟著排氣的拍子一口一口吐；滑行時淡淡的；停著只有一縷往上飄。隧道裡貼著洞頂散開。
import { steams } from './shed-steam.mjs';
import { smalls } from './shed-small.mjs';
const { PI, sin, cos, min, max, abs, hypot, random } = Math, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const LIFE = 6.5, MOST = 144, RATE = 28;                  // 一團煙幾秒散完、同時最多幾團、每秒最多吐幾團
const WIND = [cos(2.1) * .7, sin(2.1) * .7];              // 平常的微風（公尺／秒）
const SMALL = { tengyun: .72, tsc346: .72, shay31: .85 }, BEATS = { shay31: 7 }; // 小車的煙小一點；Shay 用齒輪傳動，每公尺排氣拍數多
const locos = { ...steams, ...smalls };
export const isSteam = id => Object.hasOwn(locos, id);

// 四種煙團烤成一張圖：紅綠是表面朝哪邊、藍是細碎的濃淡、透明度是厚度。直接算像素，不經過 canvas（Safari 讀 canvas 會加雜訊）
function bake(T) {
  const N = 128, px = new Uint8Array(N * N * 16).fill(0); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const G = 32, grid = Float32Array.from({ length: G * G }, rnd), cell = (x, y) => grid[(y & G - 1) * G + (x & G - 1)];
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(cell(i, j), cell(i + 1, j), a), mix(cell(i, j + 1), cell(i + 1, j + 1), a), b); };
  const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1 + 5, y * 2.1) * .27 + noise(x * 4.3, y * 4.3 + 9) * .15 + noise(x * 8.7, y * 8.7) * .08;
  const curl = (x, y) => { let v = 0, a = .55; for (let k = 0; k < 4; k++) { v += a * (1 - abs(noise(x, y) * 2 - 1)); x = x * 2.05 + 3; y = y * 2.05 + 7; a *= .5; } return v; }; // 花椰菜那種一球一球翻上來的邊
  for (let t = 0; t < 4; t++) {
    const lumps = [[0, 0, .42, 1], ...Array.from({ length: 9 }, () => { const a = rnd() * TAU, d = .2 + .3 * rnd(); return [cos(a) * d, sin(a) * d, .2 + .14 * rnd(), .5 + .4 * rnd()]; })], H = new Float32Array(N * N), D = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const x = (i % N + .5) / N * 2 - 1, y = ((i / N | 0) + .5) / N * 2 - 1, wx = x + (fbm(x * 2.2 + t * 7, y * 2.2) - .5) * .5, wy = y + (fbm(x * 2.2, y * 2.2 + t * 7 + 4) - .5) * .5;
      let h = 0; for (const [a, b, r, k] of lumps) h += k * Math.exp(-((wx - a) ** 2 + (wy - b) ** 2) / (r * r)); h = 1 - Math.exp(-h * 1.1);
      const c = curl(wx * 1.9 + t * 5, wy * 1.9 + t * 3); D[i] = max(0, h * (.35 + .95 * c) - .16) * (1 - smooth(hypot(x, y), .62, .97)); H[i] = h * (.55 + .6 * c);
    }
    for (let i = 0; i < N * N; i++) {
      const X = i % N, Y = i / N | 0, at = (a, b) => H[clamp(Y + b, 0, N - 1) * N + clamp(X + a, 0, N - 1)], dx = (at(3, 0) - at(-3, 0)) * N / 12, dy = (at(0, 3) - at(0, -3)) * N / 12, l = hypot(dx, dy, 2.2), o = ((t >> 1) * N + Y) * N * 8 + ((t & 1) * N + X) * 4;
      px[o] = 127.5 - 127 * dx / l; px[o + 1] = 127.5 - 127 * dy / l; px[o + 2] = 255 * clamp(fbm(X / N * 5 + t * 9, Y / N * 5 + t * 5) * 1.5 - .25); px[o + 3] = 255 * clamp(D[i] * 1.45);
    }
  }
  const map = new T.DataTexture(px, N * 2, N * 2); map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true; return map;
}

// id 是車款代號；low：省電畫質，煙團少一半
export function createSmoke(T, { id, low = false }) {
  const loco = locos[id]({ i: 0 }), [cx, cy, cz, cr] = loco.chimney, scale = SMALL[id] || 1, beats = BEATS[id] || 4 / TAU / loco.gear.R, few = low ? .5 : 1;
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const put = (name, n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MOST * n), n); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; }, spot = put('spot', 4), look = put('look', 4);
  const V3 = () => ({ value: new T.Vector3() }), u = { map: { value: bake(T) }, sky: V3(), land: V3(), sun: V3(), ray: V3(), haze: V3(), mist: { value: 0 } };
  const mat = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `
attribute vec4 spot,look;varying vec2 q,tile,spin;varying vec3 tone;varying float far;
void main(){
 q=position.xy;float a=look.x*6.2832;spin=vec2(cos(a),sin(a));tone=look.yzw;float k=floor(fract(look.x*7.13)*4.);tile=vec2(mod(k,2.),floor(k*.5));
 vec4 e=viewMatrix*vec4(spot.xyz,1.);far=-e.z;e.xy+=q*spot.w;gl_Position=projectionMatrix*e;
}`, fragmentShader: `
uniform sampler2D map;uniform vec3 sky,land,sun,ray,haze;uniform float mist;
varying vec2 q,tile,spin;varying vec3 tone;varying float far; // tone：多濃、散到哪裡了、多白
void main(){
 vec2 p=vec2(q.x*spin.x+q.y*spin.y,q.y*spin.x-q.x*spin.y);if(max(abs(p.x),abs(p.y))>.98)discard;
 vec4 s=texture2D(map,(tile+p*.5+.5)*.5);
 float gone=tone.y*.5,a=smoothstep(gone,gone+.62,s.a*(.7+.6*s.b))*tone.x*smoothstep(.7,3.2,far);if(a<.004)discard;
 vec2 n=(s.rg*2.-1.)*(1.-tone.y*.55);n=vec2(n.x*spin.x-n.y*spin.y,n.x*spin.y+n.y*spin.x);
 vec3 N=normalize(vec3(n*.8+q*.22,.75)),L=normalize((viewMatrix*vec4(ray,0.)).xyz),up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
 float day=clamp(dot(N,L)*.62+.38,0.,1.),rim=pow(clamp(-L.z,0.,1.),3.)*(1.-s.a)*.5; // 逆光時邊緣透亮
 vec3 c=tone.z*.3183*(mix(land,sky,dot(N,up)*.5+.5)+sun*(day+rim));
 float f=1.-exp(-mist*mist*far*far);
 gl_FragColor=vec4(mix(c,haze,f),a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  mat.userData.persist = true; // 換段回收舊場景時跳過
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 19; mesh.name = '本車外觀的煙'; mesh.matrixAutoUpdate = false;
  // 日光在場景開始畫的時候才定案
  mesh.onBeforeRender = (r, scene) => {
    const hemi = scene.children.find(o => o.isHemisphereLight), day = scene.children.find(o => o.isDirectionalLight), v = (to, c, k) => to.value.set(c.r * k, c.g * k, c.b * k);
    if (hemi) { v(u.sky, hemi.color, hemi.intensity); v(u.land, hemi.groundColor, hemi.intensity); } if (day) { v(u.sun, day.color, day.intensity); u.ray.value.subVectors(day.position, day.target.position).normalize(); }
    if (scene.fog) { v(u.haze, scene.fog.color, 1); u.mist.value = scene.fog.density || 0; }
  };

  const puffs = []; let was = null, clock = 0, due = 0, turn = 0, beat = 0, pull = 0, speed = 0;
  // 煙囪口這一刻在哪裡、車頭朝哪邊。cab 是駕駛室窗外畫的那一根 [往右, 離軌面, 眼睛往前]，沒有就用真正的位置
  function mouth(n, s, cab) {
    const w = n.reverse23 ? -1 : 1, d = cab ? -cab[2] : loco.lengthM / 2 - cz, a = n.at(s - w * d), b = n.at(s - w * (d - 1.5)), c = n.at(s - w * (d + 1.5)), l = hypot(b.x - c.x, b.z - c.z) || 1, fx = (b.x - c.x) / l, fz = (b.z - c.z) / l, side = cab ? cab[0] : -cx;
    return { x: a.x - fz * side, y: a.y + (cab ? cab[1] : cy), z: a.z + fx * side, fx, fz, lid: n.kind?.(s - w * d) === 2 ? a.y + cy + .5 : 1e9 };
  }
  // work：出多少力，0～1。k：這一格裡的第幾分之幾吐的，煙才不會跟著畫面的格子一叢一叢
  function puff(m, k, v, work, chuff) {
    if (puffs.length >= MOST) puffs.shift();
    const hard = work * chuff, from = was?.m || m, tight = m.lid < 1e8, brief = ++turn % 2; // 每兩團有一團很快就散，只把煙囪口附近補密
    puffs.push({ x: mix(from.x, m.x, k), y: mix(from.y, m.y, k), z: mix(from.z, m.z, k), lid: m.lid,
      vx: m.fx * v * .5 + (random() - .5) * .5, vz: m.fz * v * .5 + (random() - .5) * .5, vy: (1.3 + 4.4 * hard + .06 * v) * (.85 + .3 * random()), rise: .55 + .5 * random(),
      r: cr * scale * (1 + .5 * hard), grow: (.62 + .55 * hard) * scale * (.8 + .4 * random()) * (tight ? .55 : 1), age: 0, life: LIFE * (brief ? .3 : .65 + .35 * random()) * (.65 + .35 * max(hard, min(1, v / 14))),
      a: (.26 + .56 * hard) * (tight ? .55 : 1), tone: mix(.8, .05 + .16 * random(), (work * (.65 + .35 * chuff)) ** .7), turn: random() });
  }
  function step(m, dt, v, work) {
    for (let i = puffs.length; i--;) {
      const p = puffs[i], slow = 1 - Math.exp(-dt / .55); p.age += dt; if (p.age >= p.life) { puffs.splice(i, 1); continue; }
      p.vx += (WIND[0] * (1 + .5 * sin(clock * .31)) - p.vx) * slow; p.vz += (WIND[1] * (1 + .5 * cos(clock * .23)) - p.vz) * slow; p.vy += (p.rise - p.vy) * slow;
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (p.y > p.lid) { p.y = p.lid; p.vy = 0; }
    }
    clock += dt; beat += v * beats * dt;
    // 慢的時候聽得出一拍一拍，煙也一口一口；快了就連成一條
    const merged = smooth(v * beats, 3, 9), chuff = mix(.45 + .55 * max(0, sin(beat * TAU)) ** 2, 1, max(merged, 1 - smooth(v, .1, .6)));
    due += dt * few * min(RATE, 4 + 12 * work * smooth(v, 0, .5) + 1.5 * v); const n = Math.floor(due); due -= n;
    for (let i = 0; i < n; i++) puff(m, (i + 1) / n, v, work, chuff);
  }
  // 出多少力：開列車看汽室壓力與截止率，其他視角照車子有沒有在加速估
  function effort(fed, v, dt) {
    if (fed?.steam) return clamp(fed.steam.chest * (.45 + .9 * Math.abs(fed.input?.cutoff ?? .5)) * 1.15);
    const a = dt > 0 ? (v - speed) / dt : 0; speed = v; pull += (a - pull) * (1 - Math.exp(-dt / .8));
    return v < .3 && pull < .05 ? 0 : clamp((pull + .012 + .0035 * v) / .28);
  }

  // 每格一次。st 是列車在哪、多快；real：真實時間過了幾秒，暫停是 0
  function frame(scene, n, st, cam, real, { cab = null, fed = null } = {}) {
    const m = mouth(n, st.s, cab), v = Math.abs(st.v || 0) / 3.6, far = was ? hypot(m.x - was.m.x, m.z - was.m.z) : 0, key = cab ? cab.join() : '';
    // 時間有加速時煙也跟著快：用走了多遠除以車速算過了幾秒
    let dt = was && was.scene === scene && was.key === key && v > 1.5 ? min(.5, far / v) : real;
    const work = effort(fed, v, dt);
    if (was && (was.scene !== scene || was.key !== key)) { // 換了一段場景，或鏡頭從駕駛室換到車外：整串煙照煙囪的位置搬過去
      const { m: o } = was; for (const p of puffs) { const x = p.x - o.x, z = p.z - o.z, a = x * o.fx + z * o.fz, b = -x * o.fz + z * o.fx; p.x = m.x + a * m.fx - b * m.fz; p.z = m.z + a * m.fz + b * m.fx; p.y += m.y - o.y; if (p.lid < 1e8) p.lid += m.y - o.y; const vx = p.vx, vz = p.vz, c = vx * o.fx + vz * o.fz, d = -vx * o.fz + vz * o.fx; p.vx = c * m.fx - d * m.fz; p.vz = c * m.fz + d * m.fx; }
      was = null;
    } else if (!was || far > max(6, v * 1.2)) { // 剛上車或跳到別的地方：先把前面幾秒的煙補出來
      puffs.length = 0; was = null; const w = n.reverse23 ? -1 : 1, q = .1; for (let t = LIFE; t > q; t -= q) { const o = mouth(n, st.s - w * v * t, cab); step(o, q, v, work); was = { m: o }; } dt = 0;
    }
    if (dt > 0) step(m, dt, v, work); was = { m, scene, key };
    if (mesh.parent !== scene) scene.add(mesh);
    // 遠的先畫，近的疊上去
    const e = cam.matrixWorld.elements, deep = p => (p.x - e[12]) * e[8] + (p.y - e[13]) * e[9] + (p.z - e[14]) * e[10], list = puffs.map(p => [deep(p), p]).sort((a, b) => a[0] - b[0]);
    for (const [i, [, p]] of list.entries()) { const k = p.age / p.life; spot.setXYZW(i, p.x, p.y, p.z, p.r + p.grow * p.age ** .72); look.setXYZW(i, p.turn, p.a * smooth(p.age, 0, .05) * (1 - k * k * .75), k, p.tone + (.7 - p.tone) * k * .5); }
    g.instanceCount = list.length; mesh.visible = list.length > 0; spot.needsUpdate = look.needsUpdate = true;
  }
  return { id, mesh, frame, puffs, dispose() { mesh.removeFromParent(); g.dispose(); u.map.value.dispose(); mat.dispose(); } };
}
