import { profiles } from "./profiles.js";
export function alignment(id, head) {
  const p = profiles[id.replace(/-[ab]$/, "")];
  if (!p) return null;
  head ??= p.length / 2;
  const cabin = p.centers.reduce((a, b) => Math.abs(32 + b.s - p.interior) < Math.abs(32 + a.s - p.interior) ? b : a);
  return {
    head,
    length: p.length,
    gap: p.gap,
    offset: p.interior - cabin.s,
    doorCenters: p.centers.flatMap((c) => c.doors.map((x) => head + x)).sort((a, b) => a - b)
  };
}
export const atStop = (st, s, head) => Math.abs(st.s - s - head) < 0.02;
export const perCar = (id) => profiles[id.replace(/-[ab]$/, "")]?.centers?.[0]?.doors?.length ?? null;
