// 對向列車回的那一聲笛：從它那一側來，靠近變大聲，兩車錯開之後音調變低
import { Horn } from './horn.js'

const TAU = 2 * Math.PI, SOUND = 343, SEC = 0.65   // 音速；一聲多長，秒
const LEVEL = 0.85, HALF = 140                     // 就在旁邊時多大；離幾公尺剩一半

export class Reply {
  constructor(sr) { Object.assign(this, { sr, horn: null, left: 0, l: 0, r: 0, p: 0, q: 0, x: null, y: null }) }
  // gap：車頭離耳朵幾公尺，負的是過去了；v：兩車接近的速度；side：左 -1 右 1；far：兩條軌道隔幾公尺
  play({ horn, gap = 200, v = 30, side = 1, far = 4 }) {
    Object.assign(this, { horn: new Horn(this.sr, { horn }), left: SEC, tail: 0.6, gap, v, side, far, l: null })
    this.pitch = this.horn.notes.map(o => o.f)
  }
  add(L, R, n, out) {
    const { sr, horn } = this
    if (!horn) return
    const dt = n / sr, x = this.x ??= new Float32Array(n), y = this.y ??= new Float32Array(n)
    this.gap -= this.v * dt
    if ((this.left -= dt) < -this.tail) { this.horn = null; return }
    const away = Math.hypot(this.gap, this.far), half = this.v / 2 * this.gap / away, shift = (SOUND + half) / (SOUND - half)   // 兩邊都在動，各算一半
    horn.notes.forEach((o, i) => { o.f = this.pitch[i] * shift })
    x.fill(0); y.fill(0)
    horn.set(this.left > 0); horn.add(x, y, n)
    const loud = LEVEL * HALF / (HALF + away) * (1 + 0.6 * out), turn = this.side * (0.15 + 0.55 * Math.min(1, 6 * this.far / away))
    const l = loud * Math.sqrt(1 - turn), r = loud * Math.sqrt(1 + turn), from = this.l ?? l, fromR = this.l === null ? r : this.r, dl = (l - from) / n, dr = (r - fromR) / n
    const dull = 1 - Math.exp(-TAU * (1800 + 6000 * out) / sr)   // 隔著車窗，高音進不來
    let { p, q } = this, gl = from, gr = fromR
    for (let i = 0; i < n; i++) { p += dull * ((x[i] + y[i]) / 2 - p); q += dull * (p - q); gl += dl; gr += dr; L[i] += q * gl; R[i] += q * gr }
    Object.assign(this, { p, q, l, r })
  }
}
