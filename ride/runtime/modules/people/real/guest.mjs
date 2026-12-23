// 特別人物與道具：抱貓的女士、滑手機的披風俠、一般人手上的手機。
import { BENTO } from './moods.mjs';
import { STICK, THICK, held } from './chopsticks.mjs';
export function createProps(T) {
  const box = new T.BoxGeometry(.074, .152, .0085), shell = new T.MeshLambertMaterial({ color: '#17191c' }); let glow;
  const paper = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; };
  // 手機畫面：一長串訊息，往上捲
  function screen() {
    if (glow) return glow; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const t = paper(128, 512, (g, w, h) => { g.fillStyle = '#eef1f3'; g.fillRect(0, 0, w, h); for (let y = 8; y < h - 30;) { const me = rnd() < .5, n = 34 + rnd() * 56, k = 12 + Math.floor(rnd() * 3) * 9; g.fillStyle = me ? '#8fd694' : '#ffffff'; g.beginPath(); g.roundRect(me ? w - n - 7 : 20, y, n, k, 6); g.fill(); if (!me) { g.fillStyle = '#b9c2c9'; g.beginPath(); g.arc(11, y + 6, 5.5, 0, 7); g.fill(); } g.fillStyle = me ? '#4d8f53' : '#9aa3aa'; for (let l = 5; l < k - 2; l += 9) g.fillRect((me ? w - n - 7 : 20) + 6, y + l, n - 12 - rnd() * 14, 3); y += k + 8; } }); t.wrapT = T.RepeatWrapping; return glow = t;
  }
  function phone(lively) {
    const g = new T.Group(), map = lively ? screen().clone() : screen(); g.add(new T.Mesh(box, shell)); map.repeat.set(1, .5); const face = new T.Mesh(new T.PlaneGeometry(.068, .142), new T.MeshBasicMaterial({ map, color: '#d5d9dc' })); face.position.z = .0046; g.add(face); g.name = '手機'; g.map = map; return g;
  }
  // 便當照 moods.mjs 給的位置，筷子跟著右手走。手擺好之後才呼叫 put
  let meal; const mesh9 = parts => { const p = [], n = [], c = [], ix = [], g = new T.BufferGeometry(); for (const [x, y, z, w, h, d, hex] of parts) { const b = new T.BoxGeometry(w, h, d).translate(x, y, z), v = p.length / 3, col = new T.Color(hex); p.push(...b.attributes.position.array); n.push(...b.attributes.normal.array); for (let i = 0; i < 24; i++) c.push(col.r, col.g, col.b); ix.push(...[...b.index.array].map(i => i + v)); b.dispose(); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; };
  function bento() {
    meal ||= { box: mesh9(BENTO), stick: mesh9([[0, 0, -STICK / 2, THICK, THICK, STICK, '#c9a56b']]), mat: new T.MeshLambertMaterial({ vertexColors: true }) };
    const g = new T.Group(), a = new T.Mesh(meal.box, meal.mat), b = [0, 1].map(() => new T.Mesh(meal.stick, meal.mat)); g.add(a, ...b); g.name = '便當'; g.put = (o, P) => { a.position.fromArray(o.box); held(P.grip, P.palm).forEach(([at, q], i) => { b[i].position.fromArray(at); b[i].quaternion.fromArray(q); }); }; return g;
  }
  // 手機貼在右手掌上，跟著手走
  const q = new T.Quaternion(), v = new T.Vector3(), tilt = new T.Quaternion();
  const hold = (p, g, off = [.085, .025, .016], spin = [0, 0, 0]) => { q.fromArray(p.palm, 7); v.set(...off).applyQuaternion(q); g.position.fromArray(p.palm, 11).add(v); g.quaternion.copy(q).multiply(tilt.setFromEuler(new T.Euler(...spin))); };

  // 披風：上緣掛在兩邊肩膀，往下垂到小腿，隨風與走動擺
  class Cape {
    constructor(color, lining) {
      const nx = this.nx = 14, ny = this.ny = 14, geo = this.geo = new T.BufferGeometry(), ix = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array((nx + 1) * (ny + 1) * 3), 3).setUsage(T.DynamicDrawUsage)); geo.setIndex(ix); this.mesh = new T.Group(); this.mesh.name = '披風'; for (const [c, s] of [[color, T.FrontSide], [lining, T.BackSide]]) { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c, side: s })); m.frustumCulled = false; this.mesh.add(m); } this.t = 0; this.gust = 0;
    }
    step(p, dt, moved, wind = 0) {
      this.t += dt; const speed = dt ? moved / dt : 0; this.gust += (Math.min(1.4, speed * .55 + wind) - this.gust) * Math.min(1, dt * 2.5); const a = this.geo.attributes.position, { nx, ny, t, gust } = this, L = p.on(8, this.pinL || (this.pinL = pin(p, 8))), R = p.on(12, this.pinR || (this.pinR = pin(p, 12))), long = L[1] * .8;
      for (let j = 0; j <= ny; j++) { const v = j / ny, fall = long * v; for (let i = 0; i <= nx; i++) { const u = i / nx, c = u * 2 - 1, wide = 1 + v * .55, x = (L[0] + (R[0] - L[0]) * u), mx = (L[0] + R[0]) / 2, neck = (1 - c * c), y = L[1] + (R[1] - L[1]) * u + neck * .035 * (1 - v) - fall * (1 - gust * .1 * v), fold = (Math.sin(u * 19 + Math.sin(t * .9 + v * 2) * .5) * .03 + Math.sin(u * 33 + 1.3) * .01) * Math.pow(v, .7), blow = Math.sin(t * (2.2 + gust * 3) - v * 4 + u * 2.2) * (.012 + gust * .06) * v; a.setXYZ(j * (nx + 1) + i, mx + (x - mx) * wide, Math.max(.05, y), (L[2] + (R[2] - L[2]) * u) - .055 - neck * .075 - Math.sqrt(v) * .05 - v * v * gust * .42 + fold + blow); } }
      a.needsUpdate = true; this.geo.computeVertexNormals();
    }
  }
  const pin = (p, b) => { const B = p.look.bind; return [B[b * 7 + 4] * .82, B[b * 7 + 5] + .062, B[b * 7 + 6] - .01]; };
  const sign = () => paper(128, 128, (g, w) => { g.fillStyle = '#f2c230'; g.beginPath(); g.ellipse(w / 2, w / 2, 60, 44, 0, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#1d2230'; g.beginPath(); g.ellipse(w / 2, w / 2, 53, 37, 0, 0, 7); g.stroke(); g.fillStyle = '#1d2230'; g.font = '900 50px "Noto Sans TC","PingFang TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('巴', w / 2, w / 2 + 3); });

  const GUESTS = {
    // 抱著灰虎斑貓的短髮女士，一手托著、一手慢慢摸
    lady: { body: 'w1', size: 1, wear: { top: '#efeae0', glasses: '#2a2422' }, clip: 'idle_neutral_01' },
    // 披風、眼罩、白襯衫，眼睛離不開手機
    hero: { body: 'h4', size: 1, wear: { hero: '#1d2230' }, clip: 'idle_neutral_02' },
  };
  async function guest(kind, people, cats) {
    const g = GUESTS[kind], p = await people.make(g.body, g.size, kind === 'hero' ? { ...g.wear, sign: sign() } : g.wear); p.guest = kind; p.play(g.clip, { at: -1 }); let t = Math.random() * 20;
    if (kind === 'lady') {
      const cat = cats.make('held', 'grey', 1); cat.mesh.removeFromParent(); p.mesh.add(cat.mesh); p.cat = cat;
      p.extra = (dt, moved) => { t += dt; const c = p.on(4, [0, p.look.bind[4 * 7 + 5], p.look.bind[4 * 7 + 6]]), z = c[2] + .2, y = c[1] - .1, pet = Math.sin(t * 1.5), rest = Math.max(0, Math.sin(t * .31)); cat.mesh.position.set(c[0] + .02, y, z); cat.mesh.rotation.set(-.12, 1.18, 0); cat.step(dt, 0, cat.eye ?? null);
        p.arms = [{ side: 'l', at: [c[0] + .1, y - .1, z + .03], elbow: [.8, -1, -.35], point: [-1, .06, .12], palm: [0, 1, -.1] }, { side: 'r', at: [c[0] - .15 + pet * .035 * rest, y + .09 + .012 * Math.cos(t * 1.5), z - .035], elbow: [-1, -.6, -.2], point: [1, -.25, .25], palm: [.1, -1, .1] }]; p.nod = .16 + .12 * Math.sin(t * .23); };
    } else {
      const f = phone(true), cape = new Cape('#2b4788', '#9c2a38'); p.mesh.add(f, cape.mesh); p.cape = cape; let roll = 0, tap = 0, mode = 0, left = 1;
      p.extra = (dt, moved, wind) => { t += dt; left -= dt; if (left < 0) { mode = mode ? 0 : 1; left = mode ? 1.6 + Math.random() * 2.6 : 1 + Math.random() * 1.8; } tap += dt * (mode ? 9.5 : 3.4); const c = p.on(4, [0, p.look.bind[4 * 7 + 5], p.look.bind[4 * 7 + 6]]), X = c[0] - .03, Y = c[1] - .045, Z = c[2] + .3; // mode 1 打字、0 往上滑
        const jab = mode ? Math.max(0, Math.sin(tap)) : 0, hop = mode ? Math.sin(Math.floor(tap / 6.283) * 2.4) : 0, swipe = mode ? 0 : (tap / 6.283) % 1, drag = swipe < .45 ? swipe / .45 : 1 - (swipe - .45) / .55; if (!mode && swipe < .45) roll += dt * .5; f.map.offset.y = -roll % 1;
        f.position.set(X, Y + .02, Z); f.rotation.set(-.95, 0, 0);
        p.arms = [{ side: 'r', at: [X - .055, Y - .075, Z - .035], elbow: [-.75, -1, -.1], point: [.35, .62, .66], palm: [.35, .62, -.6] }, { side: 'l', at: [X + .075 + hop * .012, Y + .012 + (mode ? 0 : -.03 + drag * .05), Z - .075 + (mode ? 0 : drag * .045) - jab * .001], elbow: [.8, -1, -.1], point: [-.62, .1 - jab * .22, .8], palm: [-.35, -.9, -.25] }]; p.nod = .42 + .03 * Math.sin(t * 2.1); p.gaze = 0; cape.step(p, dt, moved, wind); };
    }
    return p;
  }
  return { phone, bento, hold, guest };
}
