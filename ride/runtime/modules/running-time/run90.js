;
(() => {
  if (new URLSearchParams(location.search).get("run90") !== "1") return;
  const seconds = {
    "krtc-C-a": [131, 111, 90, 119, 117, 99, 116, 95, 114, 116, 107, 86, 111, 95, 72, 125, 122, 96, 86, 77, 87, 86, 75, 129, 92, 108, 66, 129, 132, 129, 117, 107, 95, 87, 93, 92, 87, 84],
    "krtc-C-b": [92, 90, 113, 104, 98, 105, 96, 92, 138, 126, 125, 80, 128, 126, 135, 89, 75, 86, 66, 117, 95, 113, 128, 69, 102, 104, 80, 110, 111, 105, 90, 131, 113, 105, 107, 81, 95, 120],
    "ntdlrt-V-a": [92, 101, 105, 81, 69, 114, 102, 84, 138, 134],
    "ntdlrt-VB-a": [92, 101, 105, 81, 69, 114, 102, 84, 123, 117, 122],
    "ntdlrt-V-b": [126, 146, 90, 104, 116, 60, 63, 93, 92, 75],
    "ntdlrt-VB-b": [152, 146, 114, 90, 104, 116, 60, 63, 93, 92, 75],
    "ntalrt-K-a": [87, 107, 78, 105, 195, 116, 180, 152],
    "ntalrt-K-b": [152, 171, 98, 177, 110, 104, 119, 89]
  };
  window.catalog = window.catalog.map((line) => {
    const run = seconds[line.id];
    return run ? { ...line, stations: line.stations.map((stop, i) => i < run.length ? { ...stop, duration: run[i] } : stop) } : line;
  });
  window.run90 = Object.freeze(seconds);
})();
