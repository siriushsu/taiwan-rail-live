;
(() => {
  if (new URLSearchParams(location.search).get("plat91") === "0") return;
  const D = window.plat91data;
  if (!D) throw Error("plat91：plat91-data.js 未載入");
  window.plat91 = {
    version: "A17-1217",
    data: D,
    // 台鐵站模投影（Ul）一筆 [站碼, 側, …, 站點前方長 A, 站點後方長 u]：有接回值回傳改過的副本，沒有回 null
    tra: (id, k, s) => {
      const o = D.tra?.[id]?.[k];
      if (!o || !Array.isArray(s)) return null;
      const t = s.slice();
      t[4] = o[0];
      t[5] = o[1];
      return t;
    },
    // 高鐵月台半長（以站點為中心對稱）；0＝不改
    half: (id, k) => +D.hsr?.[id]?.[k] || 0,
    // 捷運站模月台長；0＝不改
    len: (id, k) => +D.metro?.[id]?.[k] || 0
  };
})();
