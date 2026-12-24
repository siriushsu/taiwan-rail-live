import { models } from "./catalog.mjs";
export const stock137 = models;
const aliases = { "700t": "thsr700t", e200: "chu", dl25: "dl", kaohsiung: "krtc", wenhu: "br", y100: "yellow", airportlocal: "airport", airportexpress: "express", taichung: "tmrt", taroko: "temu1000", puyuma: "temu2000", pp: "e1000", chukuang: "chu", forest: "dl" };
export function select137(id, line, count) {
  let key = aliases[id] || id;
  if (id === "metro") {
    const group = String(line || "").replace(/-[ab]$/, "");
    if (group === "mrt-R") return null;
    key = { "mrt-Y": "yellow", "mrt-G": "c371", "mrt-BL": "c321", "mrt-BR": "br", "mrt-O_XINZHUANG": "c371", "mrt-O_LUZHOU": "c371", "krtc-KR": "krtc", "krtc-KO": "krtc", "tmrt-TG": "tmrt", "tymc-A": count === 5 ? "express" : "airport", "ntdlrt-V": "danhai", "ntdlrt-VB": "danhai", "krtc-C": "caf", "ntalrt-K": "ankeng", "sanying-LB": "sanying" }[group];
    if (models[key]?.n !== count) return null;
  }
  return Object.hasOwn(models, key) ? key : null;
}
const steel = "#bfc7ca", ivory = "#f3f3ed", navy = "#164f96", blue = "#2081bb", pine = "#088661", black = "#162535", red = "#c83139", orange = "#ed7026";
const looks = {
  krtc: [0.68, steel, "#089b78", "#8dcc45", "siemens", "小港", 1.5],
  br: [0.48, ivory, "#2268ac", "#56af8c", "bubble", "動物園", 2.1],
  yellow: [1.21, ivory, "#ffcd21", "#f6af15", "hitachi", "新北產業園區", 1.6],
  danhai: [1.39, "#58c4ca", "#107876", "#c7f4e2", "wave", "崁頂", 1.32],
  ankeng: [1.39, "#d9ba69", "#b49443", "#f6ecd0", "wave", "十四張", 1.32],
  sanying: [1.21, ivory, "#419bd3", "#2f7fb8", "hitachi", "鶯桃福德", 1.6],
  caf: [1.24, ivory, "#8dca38", "#139354", "urbos", "順行", 1.3],
  citadis: [1.52, ivory, "#8ecf47", "#159868", "citadis", "逆行", 1.36],
  airport: [1.32, steel, "#147ab8", "#8260a4", "airport", "環北", 1.4],
  express: [1.32, steel, "#7e4799", "#c59cc2", "airport", "台北車站", 1.1],
  tmrt: [1.11, "#e6eae8", "#70b92f", "#2c8c50", "bud", "北屯總站", 1.5],
  c371: [0.38, steel, navy, "#1979b1", "c371", "南勢角", 1.5],
  c321: [0.28, steel, navy, "#1769a8", "c321", "頂埔", 1.5],
  c341: [0.28, steel, navy, "#1769a8", "c341", "南港展覽館", 1.5],
  c301: [0.53, steel, navy, "#509bc2", "c301", "淡水", 1.5],
  emu900: [1.41, steel, "#8fc63d", "#33833c", "smile", "區間車", 1.2],
  emu700: [0.85, steel, "#1c5592", "#f88224", "beak", "區間車", 1.2],
  emu500: [0.21, steel, "#1a5eac", "#c7d6e4", "gang", "區間車", 1.2],
  thsr700t: [8.03, ivory, "#f17320", "#704738", "bullet", "左營", 0.91],
  e1000: [2.17, "#fff4d7", orange, "#b73726", "pp", "自強號", 0.9],
  temu2000: [3.68, ivory, "#d02233", "#b40d28", "puyuma", "自強號", 0.9],
  temu1000: [3.54, ivory, "#ed7823", "#545d64", "taroko", "自強號", 0.9],
  dr3100: [0.36, steel, "#ef7729", "#f9ba42", "diesel", "自強號", 0.88],
  chu: [0.3, "#fcebd0", "#ed7125", "#f6cf56", "electric", "莒光號", 0.81],
  dl: [0.39, "#bd3026", "#f3e2c4", "#fdbd3c", "forest", "阿里山", 0.78]
};
export const exemplar = (id) => looks[id][5];
const each = (v, k) => Array.isArray(v) ? v[k] : v;
export function carList(id, count, rev = false) {
  const row = models[id], [nose, skin, band, accent, style, example, door] = looks[id];
  const tram = ["danhai", "ankeng", "caf", "citadis"].includes(id), rubber = id === "br", forest = id === "dl", hsr = id === "thsr700t";
  const subway = id.startsWith("c3"), metro = ["krtc", "br", "yellow", "sanying", "airport", "express", "tmrt"].includes(id) || subway || tram;
  const local = id.startsWith("emu"), diesel = id === "dr3100", drawn = forest || id === "chu";
  return Array.from({ length: count }, (_, i) => {
    const last = i === count - 1, edge = i === 0 || last;
    const k = count === row.n ? rev ? count - 1 - i : i : diesel ? i % 3 : !i ? 0 : last ? row.n - 1 : 1 + (i - 1) % Math.max(1, row.n - 2);
    const power = drawn ? i === 0 : id === "e1000" && edge;
    const cab = drawn ? power : diesel ? i % 3 !== 1 : id === "emu500" ? [0, 3].includes(i % 4) : edge;
    const width = each(row.widths || row.width, k), height = each(row.heights || row.height, k), lengthM = row.lengths[k];
    const base = tram ? 0.355 : rubber ? 0.87 : forest ? 0.84 : metro ? 1.145 : hsr ? 1.3 : 1.15;
    const roof = Math.min(height, subway ? 3.58 : rubber ? 3.04 : tram ? 3.13 : forest ? power ? 3.1 : 3.02 : hsr ? 3.57 : power ? 3.78 : metro ? 3.57 : 3.69);
    const floor = tram ? 0.245 : rubber ? 0.48 : forest ? 0.66 : subway ? 0.812 : hsr ? 0.46 : power ? 0.77 : metro ? 0.73 : 0.91;
    const gap = tram ? 0.36 : hsr ? 0.51 : forest ? 0.43 : metro ? 0.42 : 0.56;
    const bodyLengthM = lengthM - gap;
    const pantograph = tram ? i === 2 : id === "chu" ? power : id === "e1000" ? power : hsr ? [3, 8].includes(i) : id === "emu500" ? i % 4 === 1 : id === "emu900" ? [2, 5, 7].includes(i) : id === "emu700" ? [1, 6].includes(i) : id.startsWith("temu") ? [2, 5].includes(i) : false;
    return {
      ext: true,
      id,
      title: row.title,
      style,
      n: row.n,
      count,
      i,
      k,
      edge,
      last,
      cab,
      cabEnd: cab ? 1 : 0,
      flip: last,
      tram,
      rubber,
      forest,
      metro,
      hsr,
      subway,
      diesel,
      local,
      power,
      drawn,
      lengthM,
      bodyLengthM,
      width,
      height,
      base,
      roof,
      floor,
      nose: cab ? nose : 0,
      band,
      skin,
      accent,
      example,
      door,
      nd: each(row.doors, k),
      nw: each(row.windows, k),
      paneY: tram ? 1.57 : rubber ? 1.99 : forest ? 1.94 : hsr ? 2.21 : 2.33,
      windowH: tram ? 1.32 : rubber ? 1.07 : forest ? 0.87 : hsr ? 0.76 : metro ? 1.025 : local ? 1.01 : 0.91,
      pantograph,
      rail: rubber ? 1.88 : forest ? 0.762 : metro || hsr ? 1.435 : 1.067,
      number: ""
    };
  });
}
export function openings(c) {
  const { nd, nw } = c, L = c.bodyLengthM / 2, doors = [], glass = [];
  const r = L - c.nose, a = -L + 0.29, b = r - 0.22 - (c.cab ? c.hsr ? 0 : c.tram ? 0.92 : c.rubber ? 0.78 : c.forest ? 0.6 : 1.48 : 0);
  const span = b - a;
  const dw = Math.min(c.door, (span - 0.22 * Math.max(1, nd)) / Math.max(1, nd) * 0.81);
  let groups = new Array(nd + 1).fill(0);
  if (c.id === "tmrt") groups = [1, 1, 1, 1, 1, 1];
  else if (!nd) groups[0] = nw;
  else if (nd === 1) {
    groups = c.tram ? [Math.floor(nw / 2), Math.ceil(nw / 2)] : c.cab ? [0, nw] : [nw, 0];
  } else if (nd === 2 && !(c.metro || c.local)) {
    groups[1] = nw;
  } else {
    let n = nw;
    for (const idx of [...Array(nd - 1)].map((_, i) => i + 1)) {
      if (n >= 2) {
        groups[idx] = 2;
        n -= 2;
      }
    }
    for (let i = 0; i < n; i++) groups[[0, nd, ...Array.from({ length: nd - 1 }, (_, j) => j + 1)][i % (nd + 1)]]++;
  }
  const gap = nd ? Math.min(0.25, 0.065 * span / nd) : 0.05;
  const unit = (span - nd * (dw + gap * 2)) / Math.max(nw, 1);
  let z = a;
  for (const [k, num] of groups.entries()) {
    for (let i = 0; i < num; i++) {
      glass.push({ z: z + unit * 0.5, w: Math.max(0.09, unit - 0.13) });
      z += unit;
    }
    if (k < nd) {
      doors.push(z + dw / 2 + gap);
      z += dw + gap * 2;
    }
  }
  if (!nw && nd) for (let i = 0; i < nd; i++) doors[i] = a + span * (i + 0.5) / nd;
  if (c.diesel && glass.length >= 3) {
    const a2 = glass.at(-1), b2 = glass.at(-2), shrink = a2.w * 0.48;
    a2.w -= shrink;
    a2.z += shrink / 2;
    b2.w += shrink;
    b2.z += shrink / 2;
  }
  return { glass, doors, dw, r };
}
