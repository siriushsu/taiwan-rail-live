// 對向車一班接一班。通過站的時刻是推估的，照著擺，前後兩班會開在同一個地方，像黏在一起的兩列車。
// 後面那班晚一點來：還沒進到眼前的直接往後排，要排太久的（前面那班停著等它超車、兩班停在同一站）這一段就不畫；
// 已經看得到的慢慢減速，停在前車後面等。晚了多少跟著車次走，換到下一段不歸零。
const APART = 90;             // 排在前車後面幾秒。官方時刻本來就隔得開的不動
const MOST = 240;             // 最多往後排幾秒
const STILL = 150;            // 前車停著時，最近停到車尾後面幾公尺
const EASY = 1.6;             // 跟在後面減速用的減速度，公尺每秒平方
const SEEN = 950, FAR = 2500; // 車頭前後幾公尺內看得到；離這麼遠的先不管，之前晚的也不算
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const late = new Map();
let last = NaN;

/**
 * 每格一次。trains：這一段的對向車；now：時刻（秒）；eye：本車車頭；at(tr, t)：那班車在 t 的 {lo 車頭, hi 車尾, v 每秒幾公尺, lone 在單線上, aside 停在別股}，不在線上回 null。
 * 對向車往里程小的那頭開。回傳 tr → 晚幾秒，Infinity 是不畫。單線的班次要跟號誌的會車順序對得上，不動；停在別股的不擋後面的車。
 */
export function queue(trains, now, eye, at) {
  const dt = now - last, still = !(dt >= 0 && dt < 10), out = new Map(), rows = [], away = (p) => !p || p.lo > eye + FAR || p.hi < eye - FAR;
  if (still) late.clear();
  last = now;
  for (const tr of trains) {
    const no = tr.t.n, by = late.get(no) ?? 0, due = at(tr, now), p = by && by < Infinity ? at(tr, now - by) : due;
    if (away(due) && (by === Infinity || away(p))) { late.delete(no); continue; }   // 還遠，或已經走遠、收班
    if (by === Infinity) out.set(tr, by); else if (p) rows.push({ tr, no, by, ...p });
  }
  rows.sort((a, b) => a.lo - b.lo);
  let front = null;
  for (const r of rows) {
    // 這一站才開出來的車，起站那裡已經有別班：這一班不畫
    if (!still && !late.has(r.no) && r.v < 1 && rows.some((q) => q !== r && late.has(q.no) && q.by < Infinity && !q.lone && !q.aside && !r.lone && q.lo < r.hi + STILL && q.hi > r.lo)) r.by = Infinity;
    else if (front && !r.lone && !front.lone && r.hi > eye - SEEN) {
      if (!still && late.has(r.no) && r.lo < eye + SEEN) {
        const room = clamp(r.v * r.v / EASY, 200, 900);   // 離前車還有這麼遠就開始慢下來
        r.by += dt * (1 - clamp((r.lo - front.hi - STILL) / room, 0, 1));
      } else while (r.lo - front.hi < Math.max(STILL + 200, APART * Math.max(r.v, 12))) {
        const q = r.by < MOST && at(r.tr, now - r.by - 10);
        if (!q) { r.by = Infinity; break; }               // 排太久，或還沒從起站開出來
        r.by += 10; Object.assign(r, q);
      }
    }
    late.set(r.no, r.by);
    out.set(r.tr, r.by);
    if (r.by < Infinity && !r.aside) front = front && front.hi > r.hi ? front : r;
  }
  return out;
}
