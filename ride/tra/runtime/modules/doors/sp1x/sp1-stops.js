;
(() => {
  const q = new URLSearchParams(location.search), onM = q.get("sp1") !== "0", onX = q.get("sp1x") !== "0";
  if (!onM && !onX) return;
  const D = window.stops91data;
  if (!D) return;
  const M = 3, out = {}, log = {};
  for (const id of Object.keys(D)) {
    const d = D[id];
    const m = /^mrt-/.test(id), x = /^(?:krtc|tymc|tmrt)-/.test(id);
    if (!(m && onM || x && onX) || !d?.pf || !(d.len > 0)) continue;
    const off = d.off.map((v, k) => {
      const p = d.pf[k];
      if (!p) return v;
      const P = p[0] + p[1];
      return P >= d.len + M ? p[1] - M : P >= d.len ? p[1] - (P - d.len) / 2 : p[1];
    });
    out[id] = { ...d, m: M, off };
    log[id] = d.off;
  }
  window.sp1stops = { m: M, from: log, x: onX };
  window.stops91data = Object.assign({}, D, out);
})();
