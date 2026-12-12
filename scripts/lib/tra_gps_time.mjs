// 台鐵站間時間候選。只用截止日前的錄程擬合，避免混入要預測的實際到站時刻。
export function predictGpsRun(samples, scheduledSec, indices, median) {
  const cap = Math.min(30, scheduledSec * .15);
  const delta = median(samples.map(r => r.T - r.schedT));
  const seconds = scheduledSec + Math.max(-cap, Math.min(cap, delta));
  const weights = samples.map(r => .01 + Math.exp(-.5 * (Math.log(seconds / r.T) / .06) ** 2));
  const total = weights.reduce((s, w) => s + w, 0);
  const fractions = indices.map(i => {
    const center = median(samples.map(r => r.f[i]));
    return center + samples.reduce((s, r, j) =>
      s + weights[j] * Math.max(-.08, Math.min(.08, r.f[i] - center)), 0) / total;
  });
  return { seconds, fractions };
}

// 用同一批沒有官方通過點的測試段，逐步更換行駛時間及折點。已知離站，不是整趟即時回測。
export function compareGpsTime({ groups, kept, tests, ctx, grid, knots, indices, median, pct, toPermil, medCurve }) {
  const results = [];
  for (const r of tests) {
    if (r.hasPass || !kept[r.key]) continue;
    const { perf: p, runs } = groups.get(r.key);
    const base = medCurve(runs);
    const { seconds, fractions } = predictGpsRun(runs, r.schedT, indices, median);
    function errors(T, f) {
      const fm = f && toPermil(f);
      const prof = (fm && ctx.buildObsProfile(r.Ls / 1000, T, knots.map((k, i) =>
        ({ t: k / 1000 * T, d: fm[i] / 1000 * r.Ls })), p.v))
        || (p.bStop && ctx.buildProfile(r.Ls / 1000, T, p.a, p.bStop, p.v, p.coast))
        || ctx.buildProfile(r.Ls / 1000, T, p.a, p.b, p.v, p.coast);
      return grid.map((k, i) => {
        const t = k / 1000 * r.T;
        const at = t >= T ? 1 : prof ? ctx.profTimeToProg(prof, t) : t / T;
        return Math.abs(at * r.Ls - r.f[i] * r.L - r.offA);
      });
    }
    results.push({ sign: r.sgn, physics: errors(r.schedT, null), original: errors(r.schedT, base),
      time: errors(seconds, base), weighted: errors(seconds, fractions),
      before: Math.abs(r.T - r.schedT), after: Math.abs(r.T - seconds) });
  }
  const round = x => Math.round(x * 10) / 10;
  function summarize(data) {
    if (!data.length) return { segments: 0 };
    const row = { segments: data.length, timeErrorSeconds: ['before', 'after'].map(k => round(median(data.map(r => r[k])))) };
    for (const m of ['physics', 'original', 'time', 'weighted']) {
      const v = data.flatMap(r => r[m]);
      row[m] = { p50: round(median(v)), p90: round(pct(v, .9)), over1kmPct: round(100 * v.filter(x => x > 1000).length / v.length) };
    }
    return row;
  }
  return { all: summarize(results), increasing: summarize(results.filter(r => r.sign > 0)),
    decreasing: summarize(results.filter(r => r.sign < 0)) };
}
