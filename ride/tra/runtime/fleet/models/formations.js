const repeat = (n, x) => Array(n).fill(x);
const spec = (id, lengths, widthM, quality = "車型標準編組", extra = {}) => ({ id, lengths, widthM, quality, countBasis: "standard", lengthKnown: true, ...extra });
const approximate = { lengthKnown: false };
const estimated = (id, lengths, widthM, quality) => spec(id, lengths, widthM, quality, { countBasis: "estimated", lengthKnown: false });
export const FORMATIONS = {
  "700t": spec("700t", [27, ...repeat(10, 25), 27], 3.38),
  emu3000: spec("emu3000", [21.35, ...repeat(10, 20.3), 21.35], 2.91),
  taroko: spec("temu1000", repeat(8, 21), 2.9, "車型標準 8 節；長度暫用近似值", approximate),
  puyuma: spec("temu2000", [22.095, ...repeat(6, 20.7), 22.095], 2.9),
  // 前後各一部 E1000＋12 節客車。台鐵官方售票說明寫「PP推拉式自強號第12車親子車廂」，
  // 班表車種名也出現「自強(PP障12)」，兩邊都指向 12 節客車；長度仍是近似值。
  pp: spec("e1000", [17.4, ...repeat(12, 20), 17.4], 2.9, "車型標準編組：前後機車＋12 節客車；長度暫用近似值", approximate),
  dr1000: estimated("dr1000", repeat(3, 20), 2.8, "以有乘車紀錄的 3 輛編組作代表推估；可單輛或多輛聯結，班表未提供當班輛數"),
  // 3 輛一組；運用表列現行花蓮—樹林四班都是 3 組重聯 9 輛（出處見 FORMATIONS.md，2026-12-02）。
  dr3100: estimated("dr3100", repeat(9, 20), 2.9, "柴聯自強 3 輛一組；依網友整理的運用表，現行班次為 3 組重聯 9 輛；調度異動時可能不同"),
  // 無當班派車資料者以代表編組推估；來源與限制見 FORMATIONS.md（2026-09-14）。
  commuter: estimated("emu800", repeat(8, 20), 2.9, "以 EMU700／800 的 8 輛推估；當班可能使用 4／8／10 輛等其他編組"),
  chukuang: estimated("e200", [17, ...repeat(8, 20)], 2.9, "推估機車 1 輛＋客車 8 輛；當班掛車數未提供"),
  blue: estimated("blue", [17, ...repeat(4, 20)], 2.9, "推估機車 1 輛＋客車 4 輛；實際依當班調度"),
  haifeng: spec("haifeng", repeat(4, 20), 2.9, "官方 4 輛編組；單車長度暫用近似值", approximate),
  shanlan: spec("shanlan", repeat(4, 20), 2.9, "官方 4 輛編組；單車長度暫用近似值", approximate),
  mingri: estimated("mingri", [17, ...repeat(5, 20)], 2.9, "推估機車 1 輛＋客車 5 輛；鳴日廚房與包車可能採其他編組"),
  star: estimated("e500", [17, ...repeat(6, 20)], 2.9, "推估機車 1 輛＋客車 6 輛；當班掛車數未提供"),
  forest: estimated("dl25", [10, ...repeat(5, 12)], 2, "以林鐵包車資料推估機車 1 輛＋客車 5 輛；本線、園區支線與專列實際編組可能不同"),
  // ↑ 真車一律畫成 DL25(林鐵真車現有做法,見 baseFormation 的 afr_sched 分支)。自製列車選 dl38/dl39/dl45
  // 時各自換車模,不共用這個物件——見下面 ownForestFormation。
  wenhu: spec("wenhu", repeat(4, 13.78), 2.54, "路線標準編組"),
  c321: spec("c321", repeat(6, 23.5), 3.2, "路線標準編組"),
  c381: spec("c381", repeat(6, 23.5), 3.2, "路線標準編組"),
  "metro-short": spec("c381", repeat(3, 23.5), 3.2, "支線標準編組"),
  y100: spec("y100", repeat(4, 68.4 / 4), 2.65, "路線標準編組；單車均分示意"),
  sanying: spec("sanying", repeat(2, 17.5), 2.6, "路線標準編組；單車均分示意"),
  taichung: spec("taichung", repeat(2, 22.17), 2.98, "路線標準編組"),
  kaohsiung: spec("kaohsiung", repeat(3, 65.45 / 3), 3.15, "路線標準編組；單車均分示意"),
  airportlocal: spec("airportlocal", repeat(4, 82 / 4), 3.03, "普通車標準編組；總長約 82 m，單車均分"),
  airportexpress: spec("airportexpress", repeat(5, 102 / 5), 3.03, "直達車標準編組；總長約 102 m，單車均分"),
  airportunknown: estimated("airportlocal", repeat(4, 20.5), 3.03, "缺少官方車種時暫以普通車 4 輛推估；不代表已確認為普通車"),
  danhai: spec("danhai", repeat(5, 34.45 / 5), 2.65, "路線標準 5 分節；單節長度示意", { articulated: true }),
  ankeng: spec("ankeng", repeat(5, 34.45 / 5), 2.65, "路線標準 5 分節；單節長度示意", { articulated: true }),
  caf: spec("caf", repeat(5, 34 / 5), 2.65, "路線標準 5 分節；CAF 代表外觀、長度約值", { articulated: true })
};
const COMMUTER_4 = estimated("emu800", repeat(4, 20), 2.9, "依網友整理的運用規則：37、38 開頭（沙崙線）為 4 輛；代打或調度異動時可能不同");
const COMMUTER_10 = estimated("emu800", repeat(10, 20), 2.9, "依網友整理的運用規則：1006、3029、3005、3028 為 10 輛；代打或調度異動時可能不同");
const COMMUTER_10_NOS = ["1006", "3029", "3005", "3028"];
const OWN_FOREST_IDS = ["dl25", "dl38", "dl39", "dl45"];
const OWN_TRAIN_STANDARD = {
  dr1000: "dr1000",
  emu800: "commuter",
  haifeng: "haifeng",
  shanlan: "shanlan",
  e200: "chukuang",
  blue: "blue",
  temu1000: "taroko",
  temu2000: "puyuma",
  e1000: "pp",
  e500: "star",
  emu3000: "emu3000",
  dr3100: "dr3100",
  mingri: "mingri",
  "700t": "700t"
};
const OWN_LOCO_HAULED = ["ck124", "ct273", "dt668", "e300", "e400", "r200", "r150", "r180", "dhl100", "r100", "r20"];
const ownFormationCache = /* @__PURE__ */ new Map();
function ownFormation(id) {
  let f = ownFormationCache.get(id);
  if (!f) {
    if (OWN_FOREST_IDS.includes(id)) f = estimated(id, [10, ...repeat(5, 12)], 2, "以林鐵包車資料推估機車 1 輛＋客車 5 輛；本線、園區支線與專列實際編組可能不同");
    else {
      const std = OWN_TRAIN_STANDARD[id];
      if (std) f = FORMATIONS[std];
      else {
        const lengths = OWN_LOCO_HAULED.includes(id) ? [17, 20, 20] : repeat(3, 20);
        f = { id, lengths, widthM: 2.9, quality: "三節代表外觀；自製列車沒有官方編組資料", countBasis: "unknown", lengthKnown: false };
      }
    }
    ownFormationCache.set(id, f);
  }
  return f;
}
export const XMAS_SLEIGH = spec("xmas-sleigh", [5.0367, 8.0431, 4.496], 3.2, "聖誕老人雪橇", {
  sleigh: true,
  legFrames: 8,
  template: { id: "xmas-sleigh", parts: ["xmas-sleigh-team", "xmas-sleigh-sleigh", "xmas-sleigh-gift"].map((mesh) => ({ mesh, flip: false })) }
});
function baseFormation(v) {
  if (v.xmasSleigh) return XMAS_SLEIGH;
  if (v.modelId) return ownFormation(v.modelId);
  if (v.systemId === "thsr_sched") return FORMATIONS["700t"];
  if (v.systemId === "tra_sched") {
    const cn = v.carName || "", stock = v.stockId;
    const named = {
      "blue-train": "blue",
      haifeng: "haifeng",
      shanlan: "shanlan",
      mingri: "mingri",
      star: "star",
      shanhai: "mingri",
      pingyuan: "mingri"
    }[v.namedId];
    if (named) return FORMATIONS[named];
    if (stock === "emu3000" || /^自強\(3000|^110[KM]$/.test(cn)) return FORMATIONS.emu3000;
    if (stock === "taroko" || cn.includes("(太,")) return FORMATIONS.taroko;
    if (stock === "puyuma" || cn.includes("(普,")) return FORMATIONS.puyuma;
    if (stock === "pp" || cn.includes("(PP")) return FORMATIONS.pp;
    if (stock === "dr3100" || cn.includes("(D31")) return FORMATIONS.dr3100;
    if (stock === "chukuang" || /莒光|普通車/.test(cn)) return FORMATIONS.chukuang;
    if (/區間/.test(cn) && ["pingxi", "shenao", "jiji", "neiwan"].includes(v.branchId)) return FORMATIONS.dr1000;
    if (/區間/.test(cn) && /^3[78]\d\d$/.test(v.trainNo)) return COMMUTER_4;
    if (/區間/.test(cn) && COMMUTER_10_NOS.includes(v.trainNo)) return COMMUTER_10;
    return FORMATIONS.commuter;
  }
  if (v.systemId === "afr_sched") return FORMATIONS.forest;
  if (["mrt", "trtc"].includes(v.systemId)) {
    if (v.routeId === "BR") return FORMATIONS.wenhu;
    if (v.routeId === "Y") return FORMATIONS.y100;
    if (["R_XBT", "G_XBT"].includes(v.routeId)) return FORMATIONS["metro-short"];
    if (v.routeId === "BL") return FORMATIONS.c321;
    if (/^(R|G|O_XINZHUANG|O_LUZHOU)$/.test(v.routeId)) return FORMATIONS.c381;
  }
  if (v.systemId === "sanying") return FORMATIONS.sanying;
  if (v.systemId === "tmrt") return FORMATIONS.taichung;
  if (v.systemId === "tymc") return FORMATIONS["airport" + (v.airportService || "unknown")];
  if (v.systemId === "ntdlrt") return FORMATIONS.danhai;
  if (v.systemId === "ntalrt") return FORMATIONS.ankeng;
  if (v.systemId === "krtc") return v.routeId === "C" ? FORMATIONS.caf : ["R", "O", "KR", "KO"].includes(v.routeId) ? FORMATIONS.kaohsiung : null;
  return null;
}
const variants = /* @__PURE__ */ new WeakMap();
export function formationFor(v, mode = "actual") {
  const base = baseFormation(v);
  if (!base) return null;
  let pair = variants.get(base);
  if (!pair) {
    pair = {};
    variants.set(base, pair);
  }
  mode = mode === "three" ? "three" : "actual";
  if (pair[mode]) return pair[mode];
  const compact = (mode === "three" || base.countBasis === "unknown") && base.lengths.length > 3, lengths = compact ? [base.lengths[0], base.lengths[Math.floor(base.lengths.length / 2)], base.lengths.at(-1)] : base.lengths;
  const countBasis = base.countBasis, actualCarCount = countBasis === "unknown" ? null : base.lengths.length;
  return pair[mode] = {
    ...base,
    lengths,
    compact,
    mode,
    countBasis,
    actualCarCount,
    key: [base.id, base.lengths.length, mode, countBasis].join(":"),
    caption: mode === "three" ? "3 節示意" : countBasis === "unknown" ? "3 節示意 · 當班編組待確認" : `${base.lengths.length} ${base.articulated ? "分節" : "節"} · ${countBasis === "estimated" ? "推估編組" : "標準編組"}`
  };
}
export function stationDirection(a, b, count, loop = false) {
  let d = b - a;
  if (!Number.isFinite(d)) return null;
  if (loop && count > 1) {
    if (d > count / 2) d -= count;
    if (d < -count / 2) d += count;
  }
  return Math.sign(d) || null;
}
export function tripDirection(tr, count, loop = false) {
  if (!Array.isArray(tr)) return null;
  const signs = /* @__PURE__ */ new Set();
  for (let i = 2; i < tr.length; i += 2) {
    const d = stationDirection(tr[i - 2], tr[i], count, loop);
    if (d) signs.add(d);
  }
  return signs.size === 1 ? [...signs][0] : null;
}
export function assembleFormation(spec2, catalog) {
  const template = catalog.models[spec2.id] || spec2.template;
  if (!template) throw Error("缺少列車外觀 " + spec2.id);
  let lengths = spec2.lengths;
  const srcParts = template.parts.length === 1 ? [template.parts[0], { mesh: "bluecoach", flip: false }, { mesh: "bluecoach", flip: false }] : template.parts;
  const sources = spec2.articulated ? spec2.compact ? [srcParts[0], srcParts[2], srcParts[4]] : srcParts : lengths.map((_, i) => i === 0 ? srcParts[0] : i === lengths.length - 1 ? srcParts.at(-1) : srcParts[1]);
  if (spec2.articulated) {
    const full = template.parts.map((p) => {
      const m = catalog.meshes[p.mesh];
      return m.max[0] - m.min[0];
    }), scale = (spec2.compact ? FORMATIONS[spec2.id].lengths : spec2.lengths).reduce((a, b) => a + b, 0) / full.reduce((a, b) => a + b, 0);
    lengths = sources.map((p) => {
      const m = catalog.meshes[p.mesh];
      return (m.max[0] - m.min[0]) * scale;
    });
  }
  const sharedGroundZ = spec2.articulated ? Math.min(...sources.map((p) => catalog.meshes[p.mesh].min[2])) : null;
  const lengthM = lengths.reduce((a, b) => a + b, 0);
  let front = lengthM / 2;
  const parts = lengths.map((lengthM2, i) => {
    const first = i === 0, last = i === lengths.length - 1, source = sources[i], offsetM = front - lengthM2 / 2;
    front -= lengthM2;
    const gap = spec2.articulated ? 0.04 : 0.16, leftGap = last ? 0 : gap, rightGap = first ? 0 : gap, groundAnchorZ = sharedGroundZ ?? catalog.meshes[source.mesh].min[2];
    return { ...source, lengthM: lengthM2, bodyLengthM: lengthM2 - leftGap - rightGap, bodyShiftM: (leftGap - rightGap) / 2, offsetM, groundAnchorZ };
  });
  return { ...template, ...spec2, displayWidthM: spec2.widthM, lengthM, parts, illustrative: true, lengthScale: 1 };
}
