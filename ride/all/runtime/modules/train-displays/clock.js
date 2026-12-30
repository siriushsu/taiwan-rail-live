export const hm = (s) => [Math.floor(s / 3600), Math.floor(s / 60)].map((x, i) => String((x % (i ? 60 : 24) + (i ? 60 : 24)) % (i ? 60 : 24)).padStart(2, "0")).join(":");
export const groupOf = (trip) => trip.id.slice(0, -2);
export const direction = (trip) => trip.id.endsWith("-a") ? 1 : -1;
// 月台視角：看板跟著畫面的時刻，不看裝置的時鐘。上車開走以後（ride9 事件，見 seat/seat.js）照列車視角原本的
const query = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
export let seat8 = query.has("seat") ? Date.parse(query.get("tw1at") + "Z") || 0 : 0;
globalThis.addEventListener?.("ride9", (e) => { seat8 = e.detail || 0; }); // 從列車視角下車（seat/seat.js）也走這裡，detail 是那時的時刻
export const seatNow = (near) => {
  if (!seat8) return null;
  const s = window.RideSeat?.now?.() || 0;
  return s > 1 ? s - 86400 * Math.round((s - near) / 86400) : near;
};
export function local(period, date = new Date(seat8 || Date.now() + 288e5)) {
  const t = { morning: 8, day: 13, evening: 18, night: 23 }[period] * 3600;
  return { day: date.getUTCDay(), epoch: Math.floor(date.getTime() / 864e5), at: t || date.getUTCHours() * 3600 + date.getUTCMinutes() * 60 + date.getUTCSeconds() };
}
const stamp = (day, off) => ((day + off) % 7 + 7) % 7;
const typeName = ["", "普通車", "直達車"];
function timetable(line, day, off, epoch) {
  const date = Number.isInteger(epoch) ? new Date((epoch + off) * 864e5).toISOString().slice(0, 10) : "";
  const key = line.dates?.[date] || line.days[stamp(day, off)];
  return line.runs[key].map(([start, index, dir, type, mask = 0], n) => ({
    line,
    dir,
    type: typeName[type] || "",
    key: line.g + "/" + off + "/" + key + "/" + n,
    start: start + 86400 * off,
    p: line.patterns[index],
    mask
  }));
}
function find(p, k, start = 0) {
  for (let j = start; j < p.length; j += 2) if (p[j] === k) return j;
  return -1;
}
function select(line, day, off, trip, epoch) {
  const a = line.stops.findIndex((s) => s.code === trip.a.code), b = line.stops.findIndex((s) => s.code === trip.b.code);
  return timetable(line, day, off, epoch).filter((r) => r.dir === direction(trip)).flatMap((run) => {
    const { p } = run, j = find(p, a);
    if (j < 0 || p[j + 2] !== b) return [];
    const full = p.length >= line.stops.length * 2 && (!line.loop || p.at(-2) === p[0]);
    return [{ run, full, base: run.start + p[j + 1], day, off, epoch }];
  }).sort((a2, b2) => a2.base - b2.base);
}
export function choose(lines, trip, period, date, previous) {
  const g = groupOf(trip), line = lines.find((l) => l.g === g);
  const wall = local(period, date);
  const consecutive = previous && previous.period === period && previous.id === trip.id && previous.to === trip.a.code && previous.i + 1 === trip.i;
  const { day, epoch } = consecutive ? previous : wall;
  const at = consecutive ? previous.stop + 8 : wall.at;
  const a = line.stops.findIndex((s) => s.code === trip.a.code), b = line.stops.findIndex((s) => s.code === trip.b.code);
  const prior = consecutive && previous.run?.line.g === g ? previous.run : null;
  const pos = prior ? find(prior.p, a) : -1;
  const continuation = pos >= 0 && prior.p[pos + 2] === b && prior.start + prior.p[pos + 1] === previous.next;
  let value;
  if (continuation) value = { ...previous, base: previous.next };
  else {
    const off = Math.floor(at / 86400);
    const pending = at - off * 86400 < 5 * 3600 ? select(line, day, off - 1, trip, epoch).filter((x) => x.base >= at) : [];
    const list = select(line, day, off, trip, epoch);
    const options = pending.length ? pending : list.filter((x) => x.base >= at);
    const candidates = options.length ? options : select(line, day, off + 1, trip, epoch);
    value = candidates.find((x) => x.full) || candidates[0] || { day, epoch, off, base: at, run: null };
  }
  const selected = value.run;
  const j = selected ? find(selected.p, a) : -1;
  const next = j >= 0 ? selected.start + selected.p[j + 3] : value.base + trip.duration + 8;
  const stop = next - (j >= 0 && j + 2 === selected.p.length - 2 ? 0 : 8);
  return { ...value, next, stop, id: trip.id, i: trip.i, duration: trip.duration, to: trip.b.code, period };
}
function record(run, j, now) {
  const { line, p, start, key, type } = run;
  const dest = line.stops[p.at(-2)], depart = start + p[j + 1];
  let track = 0;
  for (let i = j - 2; i >= 0; i -= 2) if (now >= start + p[i + 1]) {
    track = (j - i) / 2;
    break;
  }
  const seconds = Math.max(0, Math.ceil(depart - now - (j ? 8 : 0)));
  const stations = [];
  for (let i = Math.max(0, j - 8); i <= j; i += 2) stations.push(line.stops[p[i]]);
  const estimated = !!line.estimated || !!(run.mask & 1 << p[j]);
  return {
    dest: dest.name,
    en: dest.en,
    type,
    seconds,
    time: hm(depart),
    depart,
    key,
    stations,
    track,
    estimated,
    state: seconds ? seconds <= 15 && j ? "將進" : "行駛" : depart - now <= 2 ? "將離" : "停靠"
  };
}
export function waiting(lines, clock, code, dir) {
  const out = [];
  for (const line of lines) {
    const i = line.stops.findIndex((s) => s.code === code);
    if (i < 0) continue;
    for (const off of [clock.off - 1, clock.off, clock.off + 1]) {
      if (off > clock.off && clock.base < 86400 * off - 7200) continue;
      for (const run of timetable(line, clock.day, off, clock.epoch)) {
        if (run.dir !== dir || run.key === clock.run?.key) continue;
        const j = find(run.p, i);
        if (j < 0 || j === run.p.length - 2) continue;
        const depart = run.start + run.p[j + 1];
        if (depart >= clock.base - 8 && depart <= clock.base + clock.duration + (seat8 ? 43200 : 7200)) out.push({ run, j, depart });
      }
    }
  }
  return out.sort((x, y) => x.depart - y.depart);
}
export function metroPlan(lines, trip, clock, arrive, own, config, plan) {
  const code = (arrive ? trip.b : trip.a).code, dir = direction(trip) * (own ? 1 : -1);
  const g = groupOf(trip), line = lines.find((l) => l.g === g), i = line.stops.findIndex((s) => s.code === code);
  const platform = config.platforms?.[dir > 0 ? 0 : 1] || "";
  const { run, base } = clock, here = run ? find(run.p, i, arrive && line.loop ? 2 : 0) : -1;
  const terminal = own && !!run && here === run.p.length - 2 || !line.loop && (dir > 0 ? i === line.stops.length - 1 : i === 0);
  const candidates = waiting(lines, clock, code, dir);
  const branch = g.startsWith("mrt-O_") && i < 12 && dir > 0;
  // 月台視角的班次照地圖上的車，終點與沿途站名查班表
  const live = (now) => {
    const R = window.RideSeat, off = R.now() - now, all = own && run && here >= 0 ? [...candidates, { run, j: here, depart: run.start + run.p[here + 1] }] : candidates;
    return (R.next || []).filter((n) => n.own === own && n.stop && !n.ends && n.dep - off > now).slice(0, 3).flatMap((n) => {
      const dep = n.dep - off, wait = Math.max(0, Math.ceil(n.arr - off - now)), ends = (c) => c.run.line.stops[c.run.p.at(-2)].name;
      const same = all.filter((c) => ends(c) === n.to), c = (same.length ? same : all).reduce((a, b) => !a || Math.abs(b.depart - dep) < Math.abs(a.depart - dep) ? b : a, null);
      if (!c) return [];
      return [{ ...record(c.run, c.j, now), ...same.length ? {} : { dest: n.to, en: "" }, seconds: wait, time: hm(dep), depart: dep, state: wait ? wait <= 15 ? "將進" : "行駛" : dep - now <= 2 ? "將離" : "停靠" }];
    });
  };
  return (st) => {
    const seat = seatNow(clock.base), now = seat !== null ? seat : st.t <= 0 ? base + st.t : st.t >= trip.duration ? clock.stop + (st.t - trip.duration) : base + (clock.stop - base) * st.t / trip.duration;
    const delta = arrive ? trip.duration - st.t : -st.t;
    const rows = seat !== null ? live(now) : [];
    const approaching = !own && !arrive && !terminal && Number.isFinite(st.meet) && st.meet >= 0 && st.meet < trip.length && trip.visit25;
    const approach = approaching && Number.isFinite(plan?.speed) && plan.speed > 0 ? Math.ceil(st.meet / plan.speed) : null;
    if (seat === null && own && run && here >= 0 && (arrive || st.t < 5)) {
      const row = record(run, here, now);
      row.seconds = arrive ? Math.max(0, Math.ceil(delta)) : 0;
      row.track = arrive && delta > 0 ? 1 : 0;
      if (config.kind === "r" && arrive && Number.isFinite(st.s) && trip.length > 0) row.location = Math.round(Math.min(1, Math.max(0, 1 - st.s / trip.length)) * 96) / 96;
      row.state = arrive ? delta > 0 ? delta <= 15 ? "將進" : "行駛" : "停靠" : st.t >= 0 ? "離站" : st.t >= -2 ? "將離" : "停靠";
      if (!terminal) rows.push(row);
      else if (delta > 0) rows.push({ ...row, dest: "", en: "", type: "", time: "", seconds: null });
    }
    for (const { run: r, j, depart } of seat === null ? candidates : []) {
      if (depart <= now || rows.length && depart <= (arrive ? clock.next : base)) continue;
      const next = record(r, j, now);
      if (approach !== null && (trip.visit25 === line.stops[i].name || trip.visit25 === next.dest) && !rows.length && next.stations.at(-2)?.code === trip.b.code && next.seconds > 0 && Math.abs(next.seconds - approach) <= r.p[j + 1] - r.p[j - 1]) {
        next.track = 1;
        next.state = st.meet < 140 ? "將進" : "行駛";
        next.seconds = approach;
      }
      rows.push(next);
      if (rows.length >= 3) break;
    }
    const phase = (now % 16 + 16) % 16, english = phase >= 9;
    return {
      code,
      station: line.stops[i].name,
      clock: hm(now),
      platform,
      rows,
      english,
      branches: branch ? lines.map((l) => l.stops.at(-1).name) : [],
      line: g.split("-")[1],
      shift: Math.floor(Math.max(0, phase - (english ? 9 : 0) - 0.65) * 38)
    };
  };
}
