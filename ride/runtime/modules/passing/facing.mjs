// 對向車走哪一股：在畫出來的股道裡找一條前後接得起來的走法，找不到的地方回 null（不畫，不平移出一條假股道）。
// cells[k] 是第 k 格（每 2 m）對向那一側的股道 [{path, lat, dy}]，path 相同就是同一條折線。
// 島式月台把兩股隔開時，對向那一股離本車十幾公尺，仍然跟著同一條折線或首尾相接的下一條走。
// dark(k)：隧道裡，沒畫也看不出來。pin：[第幾格, 橫距]，上一個場景在這一站走的那一股，換場景時停著的對向車才不會換位置。
// 純函式，車窗與離線檢查共用。
const SEAM = 15, FAR = .02, OPEN = [200, 3], DARK = [20, 1];   // 開始不畫、每多一格不畫
// 道岔剛分開時兩條折線差這麼多；超過就不是接續
export const REACH = 2.4;
// 換到另一條折線，橫向差 d 公尺：首尾相接的差不到半公尺，道岔剛分開的兩公尺多，再多就是硬跳
const hop = (p, q) => { const d = Math.hypot(p.lat - q.lat, p.dy - q.dy); return d <= .5 ? .3 + d : d <= REACH ? 4 * d * d : 60 + 30 * d; };

export function facing(cells, { dark = () => false, pin = null } = {}) {
  let lost = null, last = [], ends = [];            // 現在不畫；上一格的股道；剛斷掉、30 公尺內還接得上的折線
  for (let k = 0; k < cells.length; k++) {
    const [enter, stay] = dark(k) ? DARK : OPEN;
    const now = cells[k].map((q) => {
      let cost = k ? Infinity : 0, from = null;
      const take = (p, c) => { if (p.cost + c < cost) { cost = p.cost + c; from = p; } };
      if (lost) take(lost, 0);
      for (const p of last) take(p, p.path === q.path ? 0 : hop(p, q));
      for (const p of ends) take(p, (k - p.k) * OPEN[1] + hop(p, q));
      if (pin?.[0] === k) cost += 40 * Math.abs(q.lat - pin[1]);
      return { ...q, k, from, cost: cost + FAR * Math.abs(q.lat) };
    });
    const near = last.reduce((a, b) => (!a || b.cost < a.cost ? b : a), null);
    const gone = { k, gap: true, cost: (k ? Infinity : 0), from: null };
    if (near) { gone.cost = near.cost + enter; gone.from = near; }
    if (lost && lost.cost < gone.cost) { gone.cost = lost.cost; gone.from = lost; }
    gone.cost += stay;
    ends = [...ends.filter((p) => k + 1 - p.k <= SEAM), ...last.filter((p) => !now.some((q) => q.path === p.path))];
    lost = gone; last = now;
  }
  const way = Array(cells.length).fill(null);
  for (let at = [...last, lost].reduce((a, b) => (b.cost < a.cost ? b : a)); at; at = at.from) if (!at.gap) way[at.k] = at;
  return way;
}
