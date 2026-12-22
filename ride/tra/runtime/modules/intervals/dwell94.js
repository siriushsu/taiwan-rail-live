;
(() => {
  if (new URLSearchParams(location.search).get("dwell94") !== "1") return;
  const legs = { "tymc-A-a": [{ "run": 300, "dwell": 60 }, { "run": 180, "dwell": 60 }, { "run": 82, "dwell": 38 }, { "run": 63, "dwell": 57 }, { "run": 138, "dwell": 42 }, { "run": 300, "dwell": 20 }, { "run": 240, "dwell": 232 }, { "run": 180, "dwell": 20 }, { "run": 540, "dwell": 20 }, { "run": 120, "dwell": 44 }, { "run": 180, "dwell": 60 }, { "run": 120, "dwell": 60 }, { "run": 180, "dwell": 20 }, { "run": 180, "dwell": 20 }, { "run": 180, "dwell": 20 }, { "run": 180, "dwell": 20 }, { "run": 240, "dwell": 28 }, { "run": 120, "dwell": 60 }, { "run": 240, "dwell": 60 }, { "run": 240, "dwell": 20 }, { "run": 120, "dwell": 8 }], "tymc-A-b": [{ "run": 120, "dwell": 20 }, { "run": 180, "dwell": 52 }, { "run": 240, "dwell": 60 }, { "run": 120, "dwell": 60 }, { "run": 240, "dwell": 20 }, { "run": 180, "dwell": 20 }, { "run": 180, "dwell": 20 }, { "run": 180, "dwell": 20 }, { "run": 180, "dwell": 28 }, { "run": 120, "dwell": 60 }, { "run": 180, "dwell": 60 }, { "run": 120, "dwell": 20 }, { "run": 480, "dwell": 20 }, { "run": 180, "dwell": 224 }, { "run": 240, "dwell": 20 }, { "run": 360, "dwell": 52 }, { "run": 180, "dwell": 20 }, { "run": 120, "dwell": 20 }, { "run": 120, "dwell": 44 }, { "run": 180, "dwell": 60 }, { "run": 300, "dwell": 8 }] };
  const dwell = { "ntdlrt-V-a": [35, 35, 35, 35, 35, 35, 35, 35, 35, 8], "ntdlrt-V-b": [25, 25, 25, 25, 25, 25, 25, 25, 25, 8], "ntdlrt-VB-a": [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 8], "ntdlrt-VB-b": [50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 8], "ntalrt-K-a": [20, 20, 20, 20, 20, 20, 20, 8], "ntalrt-K-b": [25, 25, 25, 25, 25, 25, 25, 8], "afr-main-3-a": [369, 8], "afr-main-1-b": [20, 20, 60, 621, 60, 60, 60, 60, 60, 20, 60, 20, 8] };
  const run = { "krtc-KR-a": [116, 139, 96, 96, 103, 83, 103, 69, 81, 85, 85, 86, 100, 123, 128, 73, 105, 88, 91, 129, 89, 79, 175, 108], "krtc-KR-b": [108, 174, 79, 90, 129, 90, 87, 105, 73, 129, 122, 102, 86, 85, 85, 81, 69, 103, 83, 103, 96, 96, 139, 116], "krtc-KO-a": [108, 111, 83, 78, 66, 92, 74, 70, 72, 71, 81, 82, 177], "krtc-KO-b": [168, 78, 77, 67, 69, 66, 70, 87, 63, 74, 79, 105, 102] };
  for (const r2 of window.catalog || []) {
    if (!run[r2.id]) continue;
    const id = r2.id, put = (st) => st.map((a, i) => i < run[id].length ? { ...a, duration: run[id][i] } : a);
    let cur = put(r2.stations);
    Object.defineProperty(r2, "stations", { configurable: true, enumerable: true, get() {
      return cur;
    }, set(v) {
      cur = put(v);
    } });
  }
  const r = (line, i) => {
    const a = line.stations[i], b = line.stations[i + 1], L0 = b.s - a.s, k0 = line.id.startsWith("thsr-") ? 0.61 : line.system.includes("捷運") ? 1 : 0.73;
    return Math.ceil(Math.max(a.duration || L0 / 13, 2 * Math.sqrt(L0 / k0) + 2));
  };
  const own = (line) => {
    const id = line?.id;
    if (legs[id] && legs[id].length === line.stations.length - 1) return { train: null, legs: legs[id].map((x) => ({ ...x })) };
    if (dwell[id] && dwell[id].length === line.stations.length - 1) return { train: null, legs: dwell[id].map((v, i) => ({ run: r(line, i), dwell: v })) };
    return null;
  };
  if (window.run92) {
    const o = window.run92;
    window.run92 = Object.freeze({ ...o, source: (line) => legs[line?.id] && own(line) || o.source(line) });
  }
  const o93 = window.dwell93;
  window.dwell93 = Object.freeze({ ...o93 || {}, source: (line) => own(line) || o93?.source(line) || null });
  window.dwell94 = Object.freeze({ legs, dwell, run });
})();
