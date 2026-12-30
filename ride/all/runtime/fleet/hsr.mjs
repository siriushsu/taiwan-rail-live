// 高鐵的鄰車：當天的完整班表，以及每班車在中間站走哪一股。
// 停的車靠月台，走外側；不停的走中間。車窗的本線一路跟著月台那一股，中間那股在站前岔出去、站後接回來。
import * as S from './service.mjs';

const ROOT = new URL('../../../../', import.meta.url);
const read = async path => {
  const r = await fetch(new URL(path, ROOT));
  if (!r.ok) throw Error(path + ' ' + r.status);
  return r.json();
};
const plain = n => String(n).replace(/^0+(?=\d)/, '');   // 0809 與 809 是同一班

/** 換成當天的班表。讀不到就留著車包素材附的那一份 */
export async function today(G, date = S.taipeiNow().date) {
  try {
    const data = await read('api/thsr-schedule?date=' + date).catch(() => read('data/thsr_schedule_dense.json'));
    let list = data.trains;
    if (data.dates) {
      const days = Object.keys(data.dates).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(date)) - Math.abs(Date.parse(b) - Date.parse(date)));
      list = data.dates[days[0]].map(k => data.trains[k]);
    }
    const at = new Map(G.stations.map((s, j) => [s.name, j]));
    const trains = list.map(t => {
      const calls = t.stops.filter(s => s.stop !== false), st = calls.map(s => [at.get(s.name), s.arrSec, s.depSec, 1, null]);
      return {n:String(t.train), ty:'高鐵', k:'高鐵', o:calls[0].name, d:calls.at(-1).name, dir:Math.sign(st.at(-1)[0] - st[0][0]), m:-1, st};
    }).filter(t => t.dir && t.st.every(([j]) => j !== undefined));
    if (trains.length) Object.assign(G, {trains, dates:[date]});
  } catch (e) { console.warn('高鐵當天班表沒讀到，用素材附的', e); }
  return clocks(G);
}

// 地圖畫高鐵的行車曲線（index.html 的 PERF_HSR）：先用緩的加減速，排太緊才換硬的。通過各站的時刻要跟地圖一樣。
const PACE = [[1.1, .7], [1.1, 1.5], [1.1, 2.7], [2, 2.7]];
export function curve(L, D) {
  for (const [p, q] of PACE) {
    const a = p / 3.6, b = q / 3.6, m = 1 / a + 1 / b, disc = D * D - 2 * m * L; if (disc < 0) continue;
    const v = (D - Math.sqrt(disc)) / m; if (v > 300 / 3.6 || v * m > D) continue;
    return u => u <= 0 ? 0 : u >= D ? L : u < v / a ? a * u * u / 2 : u > D - v / b ? L - b * (D - u) ** 2 / 2 : v * (u - v / a / 2);
  }
  return u => L * Math.min(1, Math.max(0, u / D));
}

/** 每一段掛上行車曲線。直達車超過慢車一定在慢車停著的時候；算出來差幾十秒的，把通過那站的時刻挪進去 */
function clocks(G) {
  const at = j => G.stations[j].s, legs = t => t.st.slice(1).map((q, k) => [t.st[k], q]);
  for (const t of G.trains) for (const [p, q] of legs(t)) q[5] = curve(Math.abs(at(q[0]) - at(p[0])), q[1] - p[2]);
  for (const t of G.trains) for (const [p, q] of legs(t)) {
    const inside = j => (j - p[0]) * (j - q[0]) < 0, pins = new Map();
    for (const o of G.trains) {
      if (o.dir !== t.dir || o.st[0][1] > q[1] || o.st.at(-1)[2] < p[2]) continue;
      const halts = o.st.filter(x => inside(x[0])); if (!halts.length) continue;
      const from = times(G, o, p[0]), to = times(G, o, q[0]); if (!from || !to || from[1] >= p[2] || to[0] <= q[1]) continue;
      const near = halts.map(([j, a, d]) => { const T = times(G, t, j)[0], to = Math.min(d - 5, Math.max(a + 5, T)); return {j, to, off:Math.abs(to - T)}; }).sort((x, y) => x.off - y.off)[0];
      if (near.off) pins.set(near.j, near.to);
    }
    if (!pins.size) continue;
    const base = q[5], D = q[1] - p[2], knots = [[0, 0], ...[...pins].map(([j, T]) => [T - p[2], times(G, t, j)[0] - p[2]]).sort((x, y) => x[0] - y[0]), [D, D]];
    q[5] = u => { const k = Math.max(1, knots.findIndex(x => x[0] >= u)), [a, x] = knots[k - 1], [b, y] = knots[k]; return base(x + (y - x) * Math.min(1, Math.max(0, (u - a) / (b - a)))); };
  }
  // 起站、迄站的車在月台上停一陣子（最多十分鐘，同方向前後一班要用月台就讓開），不在開車那一秒才出現、到站那一秒就消失
  const calls = G.trains.flatMap(t => t.st.map(([j, a, d]) => ({t, j, a, d})));
  for (const t of G.trains) {
    const [j, , d] = t.st[0], [k, a] = t.st.at(-1), rest = (j, ok) => calls.filter(c => c.t !== t && c.t.dir === t.dir && c.j === j && ok(c));
    t.st[0][1] = Math.min(d, Math.max(d - 600, ...rest(j, c => c.a < d).map(c => c.d + 90)));
    t.st.at(-1)[2] = Math.max(a, Math.min(a + 600, ...rest(k, c => c.a > a).map(c => c.a - 90)));
  }
  return G;
}

/** 這班車幾點到、幾點離開第 j 站；不停的站兩個都是通過的時刻，沒有開到就是 null */
export function times(G, t, j) {
  const stop = t.st.find(x => x[0] === j);
  if (stop) return [stop[1], stop[2]];
  const k = t.st.findIndex((x, n) => n && (x[0] - j) * (t.st[n - 1][0] - j) < 0);
  if (k < 0) return null;
  let a = t.st[k - 1][2], b = t.st[k][1];
  while (b - a > .05) {
    const m = (a + b) / 2;
    if ((S.position(G, t, m).s - G.stations[j].s) * t.dir < 0) a = m; else b = m;
  }
  return [b, b];
}

/** 指定的那班車在這個站間的時刻。兩頭不停也算 */
export function pick(G, routeId, i, train, date) {
  const seg = S.segment(G, routeId, i), t = G.trains.find(x => x.dir === seg.dir && plain(x.n) === plain(train));
  const from = t && times(G, t, seg.from), to = t && times(G, t, seg.to);
  if (!from || !to) return null;
  return {t, seg, date, dep:from[1], arr:to[0], run:to[0] - from[1], stopB:t.st.some(x => x[0] === seg.to), times:[[seg.from, ...from], [seg.to, ...to]], picked:'指定'};
}

/** 這個站間會遇到的車。在前後兩站等別班先過、或開過停著的車，都算進來 */
export function encounters(G, now) {
  const [, [, , leave]] = now.times, R = now.t, list = S.encounters(G, {...now, arr:leave}, {pad:25}).filter(e => !e.same);
  for (const t of G.trains) {
    if (t === R || t.dir !== R.dir || t.st[0][1] > leave || t.st.at(-1)[2] < now.dep) continue;
    let was = 0;
    for (let T = now.dep - 60; T <= leave + 25; T++) {
      const p = S.position(G, t, T), r = S.position(G, R, T), rel = p && r ? Math.sign(Math.round((p.s - r.s) * R.dir)) : 0;
      if (rel && was && rel !== was) {
        const j = p.at ?? r.at;
        list.push({ref:t, train:t.n, same:true, kind:r.dwell ? '待避' : '超越', T, station:j, where:j == null ? '' : G.stations[j].name + '站', est:false, vRel:Math.abs(p.v - r.v) * 3.6});
        break;
      }
      if (rel) was = rel;
    }
  }
  return list.sort((a, b) => a.T - b.T);
}

/**
 * 每班車走哪一股：side 0 跟本車同方向（以車窗的本線為準），1 對向；via 是不停的站要走的中間股。
 * 中間站在本線右邊依序是同向中間、對向中間、對向月台。臺北、板橋與兩頭的終點站每班都停，不必分。
 */
export function tracks(trip, seg) {
  const ends = [[0, seg.from], [trip.length, seg.to]].map(([s, j]) => {
    const right = trip.style.neighbors(s, trip.style.crossSection(s)).filter(n => n.delta > 2.6 && n.delta < 28);
    return {j, mid:right.length > 2 ? right.slice(0, 2).map(n => n.path) : null};
  }), known = new Map();
  const lane = (side, pass) => {
    const key = [side, ...pass].join();
    if (!known.has(key)) known.set(key, {side, via:ends.filter((e, k) => e.mid && pass[k]).map(e => e.mid[side])});
    return known.get(key);
  };
  // 只沿有中間通過線的站向前追。trackEnd 是車包最後一段實際鋪設的鋼軌，
  // 再以路線原始股道資料的終點為界。車廂中心到車端最長約 14 m，留出整個車端。
  const railEnd = ends[1].mid && Math.min(trip.style.trackEnd, trip.physical.runs.at(-1)[1] - trip.a.s);
  return {
    railEnd,
    of:(t, same) => lane(same ? 0 : 1, ends.map(e => !t.st.some(x => x[0] === e.j))),
    own:lane(0, [!!trip.s21?.passed, !!trip.s21?.skip]),   // 本車哪幾站不停，照車窗這一趟的停站
  };
}
