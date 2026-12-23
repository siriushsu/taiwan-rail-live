// 地景圖磚的鐵軌（rails.json）是用較早的路網烘的，之後補畫、改線的股道由 rail-patch.json 換上，列車才會開在鐵軌上。
// 產生：scripts/build_landscape_rail_patch.mjs；檢查：scripts/verify_landscape_rail_patch.mjs。
let patch;
export async function patchRails(id, loading) {
  patch ??= fetch(new URL('./rail-patch.json', import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null);
  const [all, rails] = await Promise.all([patch, loading]);
  return applyRailPatch(all?.tiles[id], rails);
}

// 這一格台鐵股道的平面位置。修正檔是跟這一份比出來的；圖磚換過線形就對不上，改用圖磚自己的。
export function railsKey(rails) {
  let sum = 0;
  for (const t of rails.tracks) if (t.system === 'tra_sched') for (let i = 0; i < t.p.length; i += 4) sum += t.p[i] + t.p[i + 1];
  return +sum.toFixed(1);
}

export function applyRailPatch(p, rails) {
  if (!p || p.key !== railsKey(rails)) return rails;
  const drop = new Set(p.drop), moved = new Set((p.piers || []).map(q => String(q.way)));
  rails.tracks = rails.tracks.filter(t => t.system !== 'tra_sched' || !drop.has(String(t.way))).concat(p.add.map(({ s, p: at, ...t }) => {
    const full = []; // [x, y, 軌頂, 里程]
    for (let i = 0; i < at.length; i += 3) {
      if (i) s += Math.hypot(at[i] - at[i - 3], at[i + 1] - at[i - 2]);
      full.push(at[i], at[i + 1], at[i + 2], s);
    }
    return { system: 'tra_sched', gauge: 1067, elevated: false, ...t, p: full };
  }));
  if (moved.size) rails.piers = rails.piers.filter(q => !moved.has(String(q.way))).concat(p.piers);
  for (const [x, y, row] of p.lx || []) {
    const i = rails.levelCrossings.findIndex(c => Math.abs(c[0] - x) < .1 && Math.abs(c[1] - y) < .1);
    if (i >= 0) rails.levelCrossings[i] = row;
  }
  return rails;
}
