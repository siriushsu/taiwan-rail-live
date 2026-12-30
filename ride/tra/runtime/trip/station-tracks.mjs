// 同向停靠車在不同月台面。依該站表定到、開秒數選股，改點後不沿用舊號的調度。
// 固定側別由 joint.mjs 與遊戲軌道表供應，只回傳這班車不同的側別。
// 基隆 2026 年 12 月看板。保留四股端點，不把某個起站的股道套到其他班次。
const keelung = {
  117:  [567, -1, 525611061, 12.9], // 第二月台 B 側
  1157: [577,  1, 525611070, 4.65], // 第二月台 A 側
  1163: [598,  1, 533464243, -8.6], // 第一月台 A 側
};
export function terminalTrack(id, i, no, dep) {
  if (id === 'tra-west-north-a' && !i && keelung[no]?.[0] * 60 === dep) return keelung[no];
}
export function assignedSide(id, k, no, arr, dep, ground = false) {
  if (!no) return;
  const matches = (train, a, b) => String(no) === String(train) && (a == null || arr === a * 60) && dep === b * 60;
  switch (id + '/' + k) {
    case 'tra-west-north-a/0': return terminalTrack(id, k, no, dep)?.[1];
    // 臺南地下站（2026-10-17 看板）。3158 待避 116 走第二月台外側 2B。
    case 'tra-west-south-b/15': if (!ground && matches(3158, 591, 599)) return 1; break;
    case 'tra-west-south-a/30': if (!ground && arr == null && matches(3717, null, 567)) return 1; break;
    // 豐原 2244 待避 142；岡山 3137 待避 101。兩站都是 2B 在外、2A 在內。
    case 'tra-mountain-b/13': if (matches(2244, 1138, 1147)) return 1; break;
    case 'tra-west-south-a/36': if (matches(3137, 480, 488)) return 1; break;
    // 四腳亭往八堵常用 1B。長停待避仍用第二月台內側。
    case 'tra-yilan-a/24': if (arr != null && dep - arr >= 240) return -1; break;
    // 三義南下，原有第二月台外側供待避。
    case 'tra-mountain-a/6': if (arr != null && dep - arr >= 240) return 1; break;
  }
}

// 每個控制點是沿行進方向的公尺數、相對原本路徑往右的股距。站內以站點為零，
// 站間以起站為零。由地圖派車線、車窗 yards-map 與同斷面兩股的距離取樣後
// 保留平順的控制點。股道資料 © OpenStreetMap contributors（ODbL）。
// 同一座島式月台兩邊停靠時，從車內看，開門側相反。
const stations = {
  // 四腳亭 194098376，第二月台待避股 806156104。
  'tra-yilan-a/24': [1, 194098376, [[-320,0],[-270,3.15],[-202,5.4],[-135,5.21],[-75,3.84],[0,3.56],[140,3.24],[247,3.57],[320,0]]],
  // 三義 2A。第二月台外側 522890640 留給待避。
  'tra-mountain-a/6': [-1, 618741851, [[-250,0],[-172,5.1],[-104,7.85],[0,8.14],[107,7.8],[170,4.1],[236,0]]],
  // 北新竹縱貫線用第一月台。內灣、六家線經換線接點進第二月台。
  'tra-west-north-a/31': [1, 368596572, [[-286,0],[-224,4.7],[-162,10.16],[-112,15.27],[-86,17.23],[-60,16.56],[-24,14.45],[0,13.34],[28,13.02],[185,13.27],[330,13.08],[434,14.19],[502,12.82],[598,10.16],[660,9.18],[850,7.87],[920,8.17],[1054,11.9],[1200,14.24],[1262,14.74],[1377,14.34],[1480,14.82],[1528,13.39],[1598,5.5],[1650,0]]],
  // 臺南地下站外側停靠線。北上 2B、南下 1A。
  'tra-west-south-b/15': [1, 1102288953, [[-250,0],[-180,-4.7],[-94,-11.4],[0,-11.68],[225,-11.3],[295,-8.8],[389,0]]],
  'tra-west-south-a/30': [1, 1102288952, [[-390,0],[-294,-8.25],[-230,-10.78],[0,-11.1],[92,-10.39],[212,0]]],
  'tra-mountain-b/13': [1, 442202092, [[-361,0],[-277,-5.68],[-198,-9.73],[-105,-9.84],[0,-9.28],[100,-8.34],[216,0]]],
  'tra-west-south-a/36': [1, 517641987, [[-494,0],[-355,-6.2],[-246,-10.84],[0,-10.77],[95,-9.85],[180,-4.7],[248,0]]],
};

// 車窗的兩個方向原來共用同一股。以鄰股中心線的間距走第二股，兩端仍接原站場。
// 南迴只動古莊至中央號誌，追分彰化只從匯入西幹後的渡線轉入；單線不改。
const sections = {
  'tra-coast-b/8': [[608,0],[684,-3.65],[1010,-4.42],[1480,-4.8],[2020,-4.13],[3200,-5.08],[3800,-4.74],[4440,-4.47],[5110,-4.68],[5480,-7.15],[5740,-12.15],[6140,-10.97],[6590,-10],[6950,-8.14],[7230,-5.94],[7360,-3.8],[7500,0]],
  'tra-chengzhui-a/0': [[170,0],[263,-4.85],[364,-5.05],[496,-4.41],[698,-4.01],[875,-3.86],[1100,-4.15],[1330,-4.22],[1680,-4.12],[1910,-4.18],[2014,0]],
  'tra-taitung-a/0': [[499,0],[581,-4.22],[1010,-5.17],[1530,-5.66],[1776,-5.84],[2312,-4.68],[3090,-4.11],[6810,-4.11],[7060,-6.12],[7510,-5.56],[7695,-4.16],[7790,0]],
  'tra-taitung-b/13': [[165,0],[266,-4.31],[630,-4.51],[1610,-4.44],[2410,-4.55],[3020,-4.22],[3390,-3.68],[4100,-3.75],[4420,-4.08],[4870,-4.5],[7200,-4.44],[7440,-5.83],[8130,-5.96],[8570,-4.42],[8780,-5.88],[8870,-5.83],[8950,0]],
  'tra-south-link-b/6': [[3058,0],[3202,-12.93],[3318,-13.02],[3495,-6.72],[3760,-6.18],[4425,-5.66],[5310,-7.03],[7400,-6.73],[9440,-6.4],[10465,-4.78],[11320,-4.94],[11920,-4.65],[12340,-3.48],[13230,-3.35],[14510,-3.74],[16120,-4.04],[17700,-3.8],[19950,-3.74],[20094,-4.1],[20168,0]],
  'tra-coast-a/16': [[3929,0],[4012,-4.34],[4580,-4.6],[5150,-5.44],[5580,-4.44],[6180,-4.26],[6630,-4.33],[6768,-5.12],[6842,0]],
};

// 各段用保形三次插值，避免岔尖、軌距極值處過衝，接回原軌時斜率為零。
function profile(p, origin) {
  const slope = p.map(([x, y], i) => {
    if (!i || i === p.length - 1) return 0;
    const [l, a] = p[i - 1], [r, b] = p[i + 1], u = (y - a) / (x - l), v = (b - y) / (r - x);
    return u * v > 0 ? 2 * u * v / (u + v) : 0;
  });
  const at = s => {
    const x = s - origin;
    if (x <= p[0][0] || x >= p.at(-1)[0]) return 0;
    let i = 0;
    while (p[i + 1][0] < x) i++;
    const [a, y] = p[i], [b, z] = p[i + 1], h = b - a, u = (x - a) / h, v = 1 - u;
    return y + (z - y) * u * u * (1 + 2 * v) + h * u * v * (v * slope[i] - u * slope[i + 1]);
  };
  return {at, start: origin + p[0][0], end: origin + p.at(-1)[0]};
}

export function selectTracks(n, {head, tail, sides, terminal}) {
  const part = sections[n.id + '/' + n.i], plans = [];
  if (terminal) {
    const [, , way, d] = terminal;
    // 2A 的出發端原已收在鄰軌，站房端至岔尖的彎度也要對齊。
    const end = way === 525611070 ? [[0, d], [42, 5.9], [78, 6.55], [158, 5.15]] : [[70, d], [150, d*.66]];
    plans.push({...profile([[-550, 0], [-320, d], [-90, d], ...end, [300, 0]], 0), way});
  }
  if (part) plans.push({...profile(part, 0), double: true});
  for (const k of [0, 1]) {
    const key = n.id + '/' + (n.i + k), v = stations[key];
    if (!v || (k ? tail : head)) continue;
    const [side, way, path] = v;
    const ordinary = key === 'tra-yilan-a/24' || key === 'tra-mountain-a/6' || key === 'tra-west-north-a/31';
    if ((sides?.[k] ?? (ordinary ? side : 0)) === side) plans.push({...profile(path, k ? n.length : 0), way});
  }
  // 兩站間只有 1376.91 m，幹線 1B 整股接新竹 2A，再過新竹南端的岔尖才併回。
  if (n.id === 'tra-west-north-a' && n.i === 32 && !head) {
    plans.push({...profile(stations['tra-west-north-a/31'][2], -1376.91), way: 368596572});
  }
  if (!plans.length) return;
  const base = n.position, points = n.points, offset = s => plans.find(p => s > p.start && s < p.end)?.at(s) ?? 0;
  n.stationOffset = offset;
  const shift = p => {
    const s = p[3], d = offset(s);
    if (!d) return p;
    const a = base(s - 1), b = base(s + 1), x = b[0] - a[0], y = b[1] - a[1], r = Math.hypot(x, y) || 1;
    return [p[0] + d * y / r, p[1] - d * x / r, ...p.slice(2)];
  };
  n.position = s => shift(base(s));
  n.points = (a, b) => points(a, b).map(shift);
  // 原來本車走的線變成實體鄰軌。隧道與高架亦交由原車包處理，不另畫一條浮軌。
  const old = Object.getOwnPropertyDescriptor(n, 'physical');
  let physical;
  Object.defineProperty(n, 'physical', {configurable: true, enumerable: true, get: () => physical, set(t) {
    old?.set?.(t);
    const origin = n.a.s, runs = t.runs, parallel = t.parallel.slice(), types = t.types.slice();
    for (const p of plans) {
      const path = [];
      let i = Math.max(0, runs.findLastIndex(r => r[0] <= origin + p.start));
      for (let s = p.start; s <= p.end; s = Math.min(p.end, s + 4)) {
        while (i + 1 < runs.length && runs[i + 1][0] <= origin + s) i++;
        path.push([...base(s).slice(0, 3), origin + s, runs[i][2]]);
        if (s === p.end) break;
      }
      parallel.push(path);
    }
    // 重新標出分股範圍，避免鄰車把修好的雙線仍當成兩向共用的單線。
    const fresh = [];
    for (const r of runs) {
      const cuts = [r[0], ...plans.flatMap(p => [p.start + origin, p.end + origin]).filter(x => x > r[0] && x < r[1]).sort((a,b) => a-b), r[1]];
      for (let i = 1; i < cuts.length; i++) {
        const a = cuts[i - 1], b = cuts[i], p = plans.find(q => a >= q.start + origin && b <= q.end + origin);
        const type = p?.way ? types.push({...t.types[r[2]], way: String(p.way), service: p.at((a + b) / 2 - origin) < 0 ? 'siding' : null}) - 1 : r[2];
        fresh.push([a, b, type, p?.double ? 0 : r[3], ...r.slice(4)]);
      }
    }
    physical = Object.assign(t, {parallel, types, runs: fresh});
  }});
}
