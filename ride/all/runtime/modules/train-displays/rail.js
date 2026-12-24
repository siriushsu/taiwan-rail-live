import { direction, groupOf, local, hm, seat8, seatNow } from "./clock.js";
export function serviceDate(dates, epoch) {
  const stamp = new Date(epoch * 864e5), ymd = stamp.toISOString().slice(0, 10);
  const sample = Object.keys(dates);
  return dates[ymd] ? ymd : sample.find((d) => (/* @__PURE__ */ new Date(d + "T00:00:00Z")).getUTCDay() === stamp.getUTCDay()) || sample[0];
}
function runs(data, group, epoch, k, offset) {
  const date = serviceDate(data.dates, epoch + offset), order = data.orders[group], here = order.indexOf(k);
  const out = [];
  if (here < 0) return out;
  for (const idx of data.dates[date]) {
    const [no, type, p] = data.trains[idx];
    for (let j = 0; j < p.length - 3; j += 3) {
      if (p[j] !== k) continue;
      const next = order.indexOf(data.via?.[idx]?.[j] ?? p[j + 3]);
      let dir = next >= 0 ? Math.sign(next - here) : 0;
      if (next < 0 && j >= 3 && (here === 0 || here === order.length - 1)) {
        const prev = data.inbound?.[idx]?.[j] ?? p[j - 3];
        if (prev === order[here === 0 ? 1 : here - 1]) dir = here === 0 ? -1 : 1;
      }
      if (!dir) continue;
      const day = 86400 * offset;
      out.push({
        no,
        type,
        p,
        j,
        date,
        idx,
        dir,
        offset,
        key: date + "/" + offset + "/" + idx,
        arrival: p[j + 1] + day,
        departure: p[j + 2] + day
      });
    }
  }
  return out.sort((a, b) => a.departure - b.departure);
}
export function railClock(data, trip, period, date, prev) {
  const wall = local(period, date), group = groupOf(trip);
  const from = data.names.indexOf(trip.a.name), to = data.names.indexOf(trip.b.name);
  const chained = prev?.id === trip.id && prev.i + 1 === trip.i && prev.period === period && prev.to === from;
  const epoch = chained ? prev.epoch : wall.epoch, cutoff = chained ? prev.end + 8 : wall.at;
  const day = Math.floor(cutoff / 86400);
  const candidates = [];
  for (const offset of [day - 1, day, day + 1]) {
    for (const r of runs(data, group, epoch, from, offset)) {
      if (r.dir !== direction(trip) || r.p[r.j + 3] !== to) continue;
      if (r.departure >= cutoff || chained && prev.run?.key === r.key) candidates.push(r);
    }
  }
  const run = (chained ? candidates.find((r) => r.key === prev.run?.key) : null) || candidates[0];
  const base = run?.departure ?? cutoff, end = run ? run.p[run.j + 4] + 86400 * run.offset : base + trip.duration;
  return { id: trip.id, i: trip.i, period, from, to, epoch, group, run, base, end };
}
export function railRows(data, trip, timing, arrive, own, config) {
  const { group, from, to, epoch, base, end, run } = timing;
  const dir = direction(trip) * (own ? 1 : -1), k = arrive ? to : from;
  const platform = config.platforms?.[dir === 1 ? 0 : 1] || "";
  const side = group === "thsr-main" || group.startsWith("tra-west") || ["tra-mountain", "tra-pingtung", "tra-coast"].includes(group) ? dir === 1 ? "南下" : "北上" : "";
  const day = Math.floor(base / 86400);
  const list = [day - 1, day, day + 1].flatMap((off) => runs(data, group, epoch, k, off)).filter((v) => v.dir === dir && v.departure > base - 4 && v.departure < end + (seat8 ? 43200 : 10800) && v.key !== run?.key).sort((a, b) => a.departure - b.departure);
  function row(v, j, now) {
    const { p, offset, idx } = v, dep = offset * 86400 + p[j + 2], arr = offset * 86400 + p[j + 1];
    const remaining = [];
    for (let i = j + 3; i < p.length; i += 3) remaining.push(data.names[p[i]]);
    const dest = data.names[p.at(-3)];
    return {
      no: v.no,
      type: v.type,
      dest,
      en: data.en?.[dest],
      time: hm(dep),
      depart: dep,
      remaining,
      seconds: Math.max(0, Math.ceil(arr - now)),
      state: "",
      platform,
      dir: side,
      date: v.date,
      idx
    };
  }
  return (st) => {
    const seat = seatNow(base), now = seat !== null ? seat : st.t <= 0 ? base + st.t : st.t >= trip.duration ? end + st.t - trip.duration : base + (end - base) * st.t / trip.duration;
    const rows = [];
    const j = run ? run.j + (arrive ? 3 : 0) : 0;
    if (own && run && j < run.p.length - 3 && (seat !== null || arrive || st.t < 2)) {
      const r = row(run, j, now);
      if (seat === null) r.seconds = arrive ? Math.max(0, Math.ceil(trip.duration - st.t)) : 0;
      if (r.depart >= now - 2) rows.push(r);
    }
    for (const v of list) {
      if (v.departure <= now || rows.length && v.departure < rows.at(-1).depart) continue;
      rows.push(row(v, v.j, now));
      if (rows.length >= 3) break;
    }
    return {
      clock: hm(now),
      station: data.names[k],
      code: (arrive ? trip.b : trip.a).code,
      platform,
      dir: side,
      rows,
      english: (now % 16 + 16) % 16 >= 9,
      otherRows: [],
      otherPlatform: ""
    };
  };
}
let previous;
export async function railPlan(trip, period, plan, load) {
  const data = await load("schedules/" + trip.id.split("-")[0] + ".json");
  const timing = previous = railClock(data, trip, period, void 0, previous);
  return (arrive, own, config) => railRows(data, trip, timing, arrive, own, config);
}
