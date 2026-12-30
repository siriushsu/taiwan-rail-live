;
(() => {
  if (new URLSearchParams(location.search).get("st2") === "0" || window.stop90) return;
  const D0 = window.stops90data, q = new URLSearchParams(location.search);
  if (!D0) throw Error("stop90：停點表 stops90-data.js 未載入");
  const data = () => window.stops91data || D0;
  const off = (id, k) => {
    const d = data()[id];
    const v = d?.off?.[k];
    return Number.isFinite(v) ? v : 0;
  };
  // 只換本車的停點。at() 仍是該站固定月台門及對向列車的基準。
  const line = q.get("line"), list = q.get("guestStops")?.split(",").map(Number);
  const guest = q.has("drive") && /^(?:mrt-Y|sanying-LB)-[ab]$/.test(line)
    && list?.length === data()[line]?.off?.length && list?.every(x => x >= 0 && x <= 75);
  const head = (id, k) => guest && id === line ? list[k] ?? off(id,k) : off(id,k);
  window.stop90 = {
    guest,
    head,
    version: "A17-1217",
    get data() {
      return data();
    },
    // 第 i 段（第 i 站→第 i+1 站）：出發停點 a、到站停點 b（相對各自站點）
    leg: (id, i) => ({ a: head(id, i), b: head(id, i + 1) }),
    // 第 k 站的車頭停點位移；abs：該方向里程（站點里程＋位移）
    at: off,
    abs: (id, k) => {
      const L = window.catalog?.find((x) => x.id === id);
      return L ? L.stations[k].s + off(id, k) : null;
    },
    // 示意月台要補到的總長（0＝不補）；實際資料的月台一律 0
    ext: (id, k) => {
      const v = data()[id]?.ext?.[k];
      return Number.isFinite(v) ? v : 0;
    },
    // 停點表用的列車長（與 tail90.js 車型表同源）
    len: (id) => data()[id]?.len ?? null,
    // 其他長度的列車（meet90 的對向車、同向車）用同一套規則算車頭停點：月台夠長→前端往內 m；只多一點→置中；比車短→對齊前端
    stopFor: (id, k, len) => {
      const d = data()[id], p = d?.pf?.[k];
      if (!p || !(len > 0)) return off(id, k);
      const m = d.m ?? 0, P = p[0] + p[1];
      return P >= len + 2 * m ? p[1] - m : P >= len ? p[1] - (P - len) / 2 : p[1];
    },
    // 第 k 站月台範圍 [後端, 前端]（相對站點，沿行車方向；已含示意補長）
    platform: (id, k) => {
      const p = data()[id]?.pf?.[k];
      return p ? [-p[0], p[1]] : null;
    },
    // 站名 → 該方向站序（臺／台視為同字）；找不到回 -1
    index: (id, name) => {
      const L = window.catalog?.find((x) => x.id === id), n = (s) => String(s).replace(/臺/g, "台");
      return L ? L.stations.findIndex((x) => n(x.name) === n(name)) : -1;
    }
  };
})();
