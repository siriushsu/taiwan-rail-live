;
(() => {
  const enabled = new URLSearchParams(location.search).get("speed59") !== "0";
  const seconds = Object.freeze({ "mrt-R_XBT-b/0": 158, "mrt-BR-a/10": 68, "mrt-BR-b/12": 68, "tymc-A-a/2": 82, "tymc-A-a/4": 138, "tymc-A-b/16": 138, "tymc-A-b/18": 82, "ntalrt-K-a/0": 66, "krtc-C-b/24": 64, "tra-mountain-a/7": 124, "tra-mountain-b/14": 124, "tra-pingtung-a/9": 117, "tra-pingtung-b/10": 117, "tra-yilan-a/15": 127, "tra-yilan-b/10": 127, "tra-yilan-b/13": 154, "tra-north-link-a/1": 230, "tra-north-link-a/2": 198, "tra-north-link-a/6": 167, "tra-north-link-a/7": 413, "tra-north-link-a/8": 153, "tra-north-link-a/10": 217, "tra-north-link-b/2": 268, "tra-north-link-b/3": 153, "tra-north-link-b/5": 167, "tra-north-link-b/10": 230, "tra-taitung-a/3": 125, "tra-taitung-a/14": 135, "tra-taitung-b/11": 135, "tra-taitung-b/16": 215, "tra-taitung-b/22": 125, "tra-south-link-a/1": 152, "tra-south-link-b/8": 203, "tra-south-link-b/9": 152 });
  if (enabled) {
    window.catalog = window.catalog.map((line) => {
      const stations = line.stations.map((stop, i) => {
        const t = seconds[line.id + "/" + i];
        return t == null ? stop : { ...stop, duration: t };
      });
      return { ...line, stations };
    });
  }
  window.speed59 = Object.freeze({ enabled, seconds });
})();
