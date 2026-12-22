(() => {
  const q = new URLSearchParams(location.search);
  if (q.get("curve90") === "0") return;
  const here = document.currentScript?.src || new URL("modules/curves/curve90.js", document.baseURI).href;
  const dir = new URL("data/js/", here).href;
  const index = window.curve90Index || {};
  const data = window.curve90Data || (window.curve90Data = {});
  const sum = (p) => {
    let t = 0;
    for (const v of p) t += v[0] + v[1] + (v[2] || 0) + v[3];
    return t;
  };
  const checked = /* @__PURE__ */ new WeakMap(), copies = /* @__PURE__ */ new WeakMap(), warned = /* @__PURE__ */ new Set();
  function warn(id, why) {
    if (warned.has(id + why)) return;
    warned.add(id + why);
    console.warn("curve90：" + id + " " + why + "，保留原線");
  }
  function path(p, route) {
    const d = data[route.id];
    if (!d) return p;
    let ok = checked.get(p);
    if (ok === void 0) {
      ok = d.source.n === p.length && Math.abs(sum(p) - d.source.sum) < 0.05;
      checked.set(p, ok);
    }
    if (!ok) {
      warn(route.id, "路徑來源與資料檔不同");
      return p;
    }
    return d.c || d.p;
  }
  function physical(t, trip) {
    const d = data[t.id];
    if (!d || !d.parallel || !t.parallel) return t;
    if (copies.has(t)) return copies.get(t);
    if (d.parallelSource.length !== t.parallel.length || d.parallelSource.some((n, k) => n !== t.parallel[k].length)) {
      warn(t.id, "鄰軌來源與資料檔不同");
      copies.set(t, t);
      return t;
    }
    const o = { ...t, parallel: d.parallel };
    copies.set(t, o);
    return o;
  }
  function second(S, V, d0, d1) {
    const n = S.length, cp = new Float64Array(n), dp = new Float64Array(n), M = new Float64Array(n);
    let h = S[1] - S[0];
    cp[0] = 0.5;
    dp[0] = 3 * ((V[1] - V[0]) / h - d0) / h;
    for (let i = 1; i < n; i++) {
      const h0 = S[i] - S[i - 1], last = i === n - 1, h1 = last ? 0 : S[i + 1] - S[i];
      const b = last ? 2 * h0 : 2 * (h0 + h1), r = last ? 6 * (d1 - (V[i] - V[i - 1]) / h0) : 6 * ((V[i + 1] - V[i]) / h1 - (V[i] - V[i - 1]) / h0);
      const m = b - h0 * cp[i - 1];
      cp[i] = h1 / m;
      dp[i] = (r - h0 * dp[i - 1]) / m;
    }
    M[n - 1] = dp[n - 1];
    for (let i = n - 2; i >= 0; i--) M[i] = dp[i] - cp[i] * M[i + 1];
    return M;
  }
  const curves = /* @__PURE__ */ new WeakMap();
  function curve(d) {
    if (curves.has(d)) return curves.get(d);
    const p = d.p, n = p.length, ox = p[0][0], oy = p[0][1];
    const S = new Float64Array(n), X = new Float64Array(n), Y = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      S[i] = p[i][3];
      X[i] = p[i][0] - ox;
      Y[i] = p[i][1] - oy;
    }
    const [[ax, ay], [bx, by]] = d.ends, MX = second(S, X, ax, bx), MY = second(S, Y, ay, by);
    const at = (s, rel) => {
      let lo = 0, hi = n - 1;
      while (lo + 1 < hi) {
        const k2 = lo + hi >> 1;
        if (S[k2] <= s) lo = k2;
        else hi = k2;
      }
      const q2 = p[lo], w = p[lo + 1], z = q2[2] + Math.max(0, Math.min(1, (s - S[lo]) / (S[lo + 1] - S[lo] || 1))) * (w[2] - q2[2]);
      if (s < S[0]) return [p[0][0] + ax * (s - S[0]), p[0][1] + ay * (s - S[0]), z, rel, q2[4]];
      if (s > S[n - 1]) return [p[n - 1][0] + bx * (s - S[n - 1]), p[n - 1][1] + by * (s - S[n - 1]), z, rel, q2[4]];
      const h = S[lo + 1] - S[lo], b = (s - S[lo]) / h, a = 1 - b, k = h * h / 6;
      return [
        ox + a * X[lo] + b * X[lo + 1] + ((a * a * a - a) * MX[lo] + (b * b * b - b) * MX[lo + 1]) * k,
        oy + a * Y[lo] + b * Y[lo + 1] + ((a * a * a - a) * MY[lo] + (b * b * b - b) * MY[lo + 1]) * k,
        z,
        rel,
        q2[4]
      ];
    };
    curves.set(d, at);
    return at;
  }
  function position(p, route, a, f) {
    const d = data[route.id];
    if (!d || p !== (d.c || d.p) || !d.ends) return f;
    const at = curve(d), base = a.s;
    return (s) => at(s + base, s);
  }
  globalThis.curve90 = { version: "a5", dir, dirsFor: (id) => index[id] ? [dir] : [], path, physical, position, curve };
})();
