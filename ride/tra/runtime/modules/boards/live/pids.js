import { groupOf, choose, metroPlan, direction } from "../../train-displays/clock.js";
const ONLY = { "mrt-R_XBT R22A": -1, "mrt-G_XBT G03": 1, "tra-liujia 1194": -1 };
import { fixtures, backs133, posters133, prepare133, budget133 } from "./fixtures.js";
import { size } from "../../train-displays/paint.js";
const resources = /* @__PURE__ */ new Map();
let previous;
async function load(file) {
  if (!resources.has(file)) resources.set(file, fetch(new URL(file, new URL("../../train-displays/", import.meta.url))).then((r) => {
    if (!r.ok) throw Error(file + " " + r.status);
    return r.json();
  }));
  return resources.get(file);
}
const LANDMARK133 = /* @__PURE__ */ new Set(["駁二大義", "美術館", "愛河之心", "科工館"]);
function klrt133(lines, trip, own, config, plan) {
  if (config.kind !== "klrt") return plan;
  const line = lines.find((l) => l.g === groupOf(trip)), dir = direction(trip) * (own ? 1 : -1);
  if (!line?.loop) return plan;
  const count = line.stops.length;
  return (st) => {
    const frame = plan(st), at = line.stops.findIndex((s) => s.code === frame.code);
    for (const row of frame.rows) {
      if (at < 0 || !row.dest) continue;
      const after = [];
      for (let k = 1; k <= count && after.at(-1) !== row.dest; k++) after.push(line.stops[(at + dir * k + 2 * count) % count].name);
      if (after.at(-1) === row.dest) row.route133 = { dir, via: [.../* @__PURE__ */ new Set([after[0], after.find((n) => LANDMARK133.has(n)) || row.dest])] };
    }
    return frame;
  };
}
export async function mount(scene, trip, plan) {
  const q = new URLSearchParams(location.search);
  if (q.get("pids133") !== "1") return;
  const list = await load("devices.json"), g = groupOf(trip), route = list[g];
  if (!route || g.startsWith("afr-")) return;
  const screens = [], period = q.get("period");
  const active = [trip.a, trip.b].map((stop) => route[stop.code] || route[stop.name]);
  const rail = /^(tra-|thsr-)/.test(g);
  let frame, terminal133 = () => void 0;
  if (rail) {
    const railModule = await import("../../train-displays/rail.js");
    frame = await railModule.railPlan(trip, period, plan, load);
  } else {
    const file = g.startsWith("mrt-O_") ? "mrt-O_XINZHUANG" : g.startsWith("ntdlrt-") ? "ntdlrt-V" : g;
    const lines = await load("schedules/" + file + ".json");
    terminal133 = (code) => {
      const L = lines.find((l) => l.g === g);
      if (!L || L.loop) return;
      const k = L.stops.findIndex((s) => s.code === code);
      return k === 0 ? 1 : k === L.stops.length - 1 ? -1 : void 0;
    };
    const clock = previous = choose(lines, trip, period, void 0, previous);
    frame = (arrive, own, config) => klrt133(lines, trip, own, config, metroPlan(lines, trip, clock, arrive, own, config, plan));
  }
  if (!active.some((config) => size(config?.kind))) return;
  const pre133 = active.map((config, index) => size(config?.kind) ? prepare133(trip, trip.style[index ? "to" : "from"], config.kind) : null);
  const scale133 = budget133(trip, pre133, q.get("tex133") === "0");
  trip.tex133 = { scale: scale133, natural: pre133.map((p) => p?.bytes || 0) };
  for (const [index, config] of active.entries()) {
    // 側線把月台擠得太窄、放不下看板的車站就不放
    if (!size(config?.kind) || !pre133[index].cases.length) continue;
    const data = trip.style[index ? "to" : "from"];
    const only = ONLY[g + " " + (index ? trip.b : trip.a).code] ?? terminal133((index ? trip.b : trip.a).code), own = only ? direction(trip) === only : config.kind !== "xbt" || trip.id.endsWith("-a");
    const board = fixtures(scene, trip, data, config.kind, [frame(!!index, own, config), frame(!!index, only ? own : false, config)], { cases: pre133[index].cases, scale: scale133[index] });
    board.index = index;
    screens.push(board);
  }
  const proof = q.get("proof133") === "1";
  if (proof) trip.proof133 = { screens, scene };
  (trip.stops25 ??= []).push((st, cam) => {
    if (!trip.back133 || trip.back133 === 1 && st.t >= trip.duration - 30) trip.back133 = (trip.back133 || 0) + 1, trip.backs133 = (trip.backs133 || 0) + backs133(scene), trip.posters133 = (trip.posters133 || 0) + posters133(scene);
    for (const b of screens) b.update(st);
    if (proof) trip.proof133.camera = cam;
  });
}
