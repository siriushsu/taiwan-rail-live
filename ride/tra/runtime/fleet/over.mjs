// 聖誕老人雪橇遇到同一股的車，從上方飛過去。純函式，車窗與離線驗收共用。
// 高度只看這一刻離車身多遠、兩車接近得多快，不記前一刻的狀態，所以暫停、跳站、倍速都算得出同一個高度。
// 飛多高、離車身多近要飛滿，與地圖（rail-3d/integration/map3d.js 的 SLEIGH_*）相同；坡長地圖至少 40 公尺，
// 坐在雪橇上會覺得突然，所以這裡接近得越快就越早起飛。
import {SKY} from './lanes.mjs';
export const HEIGHT = 9;
const FULL = 10, RAMP = 40, LONG = 200, SECONDS = 3, FRONT = 8, REAR = 9, TOUCH = 3.1, CLEAR = 3.7;
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// 頭上有沒有空間：隧道裡為 0，出洞 SKY 公尺後為 1
function sky(s, tunnel) {
  let f = 1; for (let d = -SKY; d <= SKY; d += 10) if (tunnel(s + d)) f = Math.min(f, Math.abs(d) / SKY);
  return f;
}
// bodies 為 convoy.step 回傳的車身，s 為雪橇的里程，speed 為雪橇的時速（公尺／秒），tunnel(r) 問那裡是不是隧道
export function lift(bodies, s, speed, tunnel) {
  let top = 0;
  for (const c of bodies || []) {
    const ramp = Math.max(RAMP, Math.min(LONG, SECONDS * (c.way > 0 ? Math.abs(speed - c.v) : speed + c.v))), reach = FULL + ramp;
    const a = Math.max(c.a, s - REAR - reach), b = Math.min(c.b, s + FRONT + reach);
    const at = r => {
      const lat = c.inside(r) ? c.lat(r) : null; if (lat == null || c.rock(r) || Math.abs(c.dy(r)) > 3) return;
      const near = 1 - ease((Math.abs(lat) - TOUCH) / (CLEAR - TOUCH)), gap = Math.max(0, r - s - FRONT, s - REAR - r);
      top = Math.max(top, near * ease(1 - (gap - FULL) / ramp));
    };
    if (a > b) continue;
    at(a); at(b); for (let r = Math.ceil(a / 5) * 5; r < b; r += 5) at(r);
  }
  return top && HEIGHT * top * sky(s, tunnel);
}
