export const OSM = "OpenStreetMap", ZENODO = "doi:10.5281/zenodo.8174931";
export function readsEst(b) {
  if (b.pub || b.cls || b.type === "temple") return true;
  const r = b.rings?.[0];
  if (!r || r.length < 10) return false;
  let a = 0, p = 0;
  for (let i = 0; i < r.length; i++) {
    const u = r[i], v = r[(i + 1) % r.length];
    a += u[0] * v[1] - v[0] * u[1];
    p += Math.hypot(v[0] - u[0], v[1] - u[1]);
  }
  a = Math.abs(a) / 2;
  return p > 0 && 4 * Math.PI * a / (p * p) >= 0.88 && Math.sqrt(a / Math.PI) >= 3;
}
const sameSrc = (v, s) => Array.isArray(v) && v.length === 1 && v[0] === s;
export function slimBuilding(b) {
  const o = {}, keepEst = readsEst(b);
  for (const k of Object.keys(b)) {
    const v = b[k];
    if (k === "src") {
      if (sameSrc(v, OSM)) continue;
      if (sameSrc(v, ZENODO)) {
        o.z = 1;
        continue;
      }
    } else if (k === "color") continue;
    else if ((k === "finish" || k === "mark") && v === null) continue;
    else if (k === "markName" && v === "") continue;
    else if (k === "floorsFrom" && v === "estimate" && !keepEst) continue;
    o[k] = v;
  }
  return o;
}
export const slimBuildings = (list) => list.map(slimBuilding);
export function normalizeBuilding(b) {
  if (b.finish === void 0) b.finish = null;
  if (b.mark === void 0) b.mark = null;
  if (b.markName === void 0) b.markName = "";
  if (b.floorsFrom === void 0) b.floorsFrom = "estimate";
  return b;
}
export function normalizeBuildings(list) {
  for (let i = 0; i < list.length; i++) normalizeBuilding(list[i]);
  return list;
}
export const srcOf = (b) => b.src !== void 0 ? b.src : b.z ? [ZENODO] : [OSM];
export const isOsm = (b) => (srcOf(b) || []).some((x) => /OpenStreetMap/.test(x));
