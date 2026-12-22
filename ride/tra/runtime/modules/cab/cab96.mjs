export const FORM_URL = "../../fleet/models/formations.js";
export async function cab96after() {
  const m = await import(new URL(FORM_URL, import.meta.url).href);
  globalThis.cab96Cars = (id) => {
    const mm = /^(mrt|trtc)-(.+)-[ab]$/.exec(id || "");
    if (!mm) return null;
    const sp = m.formationFor({ systemId: "mrt", routeId: mm[2] }, "actual");
    return sp && sp.lengths ? sp.lengths.length : null;
  };
}
