export const types = {
  emu800: { title: "EMU800", n: 8, width: 2.89, car: [21.6, 20.3], shell: [21.25, 19.6], top: [3.7, 3.65], truck: 14.3, axle: 2.3, rail: 1.067, wheel: 0.86, base: 1.184, doors: 1.2, nose: 0.86, skin: "#c1c9ca" },
  emu3000: { title: "EMU3000", n: 12, width: 2.91, car: [21.35, 20.3], shell: [20.9, 19.6], top: [3.75, 3.49], truck: 14.4, axle: 2.2, rail: 1.067, wheel: 0.86, base: 1.15, doors: 0.9, nose: 2.65, skin: "#f0efe9" },
  dr1000: { title: "DR1000", n: 3, width: 2.69, car: [19.774, 19.774], shell: [19.1, 19.1], top: [3.46, 3.46], truck: 13.8, axle: 2.4, rail: 1.067, wheel: 0.86, base: 1.13, doors: 0.9, nose: 0.135, skin: "#bec3c4" },
  c381: { title: "C381", n: 6, width: 3.18, car: [23.71, 23.5], shell: [23.22, 22.98], top: [3.585, 3.585], truck: 16.5, axle: 2.3, rail: 1.435, wheel: 0.85, base: 1.15, doors: 1.5, nose: 0.61, skin: "#c3cacc" }
};
import { select137, carList, stock137 } from "./fleet.mjs";
export function resolve(id, line, count) {
  const next = select137(id, line, count);
  if (next) return next;
  if (id === "metro") return /^mrt-R(?:-[ab])?$/.test(line) && count === 6 ? "c381" : null;
  return Object.hasOwn(types, id) ? id : null;
}
export function cars136(model, count = types[model]?.n ?? stock137[model]?.n, rev = false) {
  if (stock137[model]) return carList(model, count, rev);
  const t = types[model], m = model === "c381", d = model === "dr1000", x = model === "emu3000";
  return Array.from({ length: count }, (_, i) => {
    const edge = i === 0 || i === count - 1, k = edge ? 0 : 1;
    const cab = edge || d, flip = i === count - 1 && i > 0;
    const pantograph = model === "emu800" ? i === 2 ? -1 : i === count - 3 ? 1 : 0 : x ? [2, 6].includes(i) ? -1 : i === 9 ? 1 : 0 : 0;
    const style = m ? "metro" : x ? "ivory" : d ? "diesel" : "smile";
    return {
      ...t,
      id: model,
      m,
      d,
      x,
      i,
      edge,
      cab,
      flip,
      count,
      style,
      pantograph,
      lengthM: t.car[k],
      bodyLengthM: t.shell[k],
      roof: t.top[k],
      nose: cab ? t.nose : 0,
      number: m ? ["1515", "2515", "3515", "3516", "2516", "1516"][i] || "" : d ? i > 4 ? "" : "45DR" + [1024, 1015, 1032, 1035, 1020][i] : x ? ["ED3161", "EM3161", "EP3161", "EM3162", "ET3161", "EM3163", "EP3162", "EM3164", "EM3165", "EP3163", "EM3166", "ED3162"][i] : ["45ED801", "50EMA801", "50EP801", "50EMB801", "50EMB802", "50EP802", "50EMA802", "45ED802"][i] || ""
    };
  });
}
export function dimensions(original, line) {
  const id = resolve(original.id, line, original.parts.length);
  if (!id) return original;
  const cs = cars136(id, original.parts.length);
  if (stock137[id]) return { ...original, widthM: Math.max(...cs.map((c) => c.width)), lengthM: cs.reduce((a, b) => a + b.lengthM, 0), parts: original.parts.map((p, i) => ({ ...p, lengthM: cs[i].lengthM, bodyLengthM: cs[i].bodyLengthM })) };
  return {
    ...original,
    widthM: cs[0].width,
    lengthM: cs.reduce((a, b) => a + b.lengthM, 0),
    parts: original.parts.map((p, i) => ({ ...p, lengthM: cs[i].lengthM, bodyLengthM: cs[i].bodyLengthM }))
  };
}
export function layout(c) {
  const { m, x, d, cab, i } = c, doors = [], panes = [];
  const windows = (n, l, r, gap = 0.115, role = "seat") => {
    for (let k = 0; k < n; k++) panes.push({ z: l + (r - l) * (k + 0.5) / n, w: (r - l) / n - gap, role });
  };
  if (d) {
    doors.push(-6.56, 6.56);
    windows(3, -5.82, -0.37, 0.15);
    windows(3, 0.37, 5.82, 0.15);
    for (const p of [-1, 1]) panes.push({ z: 8.28 * p, w: 1.43, role: "cab" });
  } else if (m) {
    const a = cab ? -0.57 : 0;
    doors.push(...[-8.16, -2.72, 2.72, 8.16].map((z) => z + a));
    for (let k = 1; k < 4; k++) windows(2, doors[k - 1] + 1.02, doors[k] - 0.97, 0.12);
    windows(1, -11.14, doors[0] - 1.02);
    if (cab) panes.push({ z: 9.97, w: 1.5, role: "cab" });
    else windows(1, doors[3] + 1.02, 11.14);
  } else if (x) {
    const n = cab || i === 5 ? 10 : i === 2 || i === 6 ? 11 : 13;
    doors.push(-8.57, cab ? 5.41 : 8.57);
    const a = cab ? -7.44 : i === 2 || i === 6 ? -5.9 : -7.54;
    windows(n, a, cab ? 4.72 : 7.54, 0.21);
    if (cab) panes.push({ z: 6.99, w: 1.46, role: "cab" });
  } else {
    doors.push(-6.85, cab ? -0.64 : 0, cab ? 5.54 : 6.85);
    windows(1, -9.42, -7.7, 0.14);
    for (let k = 0; k < 2; k++) windows(2, doors[k] + 0.93, doors[k + 1] - 0.93, 0.17);
    if (cab) panes.push({ z: 8.82, w: 1.29, role: "cab" });
    else windows(1, 7.7, 9.42, 0.14);
  }
  return { doors, panes };
}
