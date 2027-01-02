import {passing} from './passing-tracks.mjs';
// 開列車：同方向的車在一站超過另一班，本車這一站走哪一股。track 是 wait（進側線等）或 main（從正線過），stops 是停不停靠。
// 回傳 passing-tracks.mjs 的那一股；接不進去、或要停靠卻沒有月台的，回 undefined，照平常走。
export function passingTrack(spot, track, stops) {
  const v = passing[spot]?.[track];
  return v && !v.open && (v.side || !v.path || !stops) ? v : undefined;
}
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
// 汐止往北平常停 2A，這幾班在站上讓後車追過，停 2B。車次：開車時刻（分）。跟地圖派車表一致，check_ride_main_tracks.mjs 會比。
export const xizhiYields = {142: 1295, 1110: 408, 1120: 440, 1122: 456, 1132: 504, 1134: 542, 1138: 586, 1142: 601, 1148: 617, 1152: 648, 1192: 882, 1194: 870, 1208: 961, 1228: 1076, 1232: 1127, 1248: 1222, 1274: 1339, 2008: 568, 2134: 681, 2194: 1043, 4046: 1161, 4152: 493, 4172: 671, 4182: 776, 4232: 1098, 6616: 1183};
// 松山往北平常停 2A，停著讓後車先過的停 2B；5120、5376 是跟前後班同時停站的加開車。同樣由 check_ride_main_tracks.mjs 比對。
export const songshanYields = {128: 1121, 4162: 572, 5120: 1156, 5376: 1205};
// 瑞芳往八堵平常停 2A，這幾班停 1B：在站上讓後車先過，以及平溪線直通八堵的 47 字頭；4209 在地圖上停第一月台外側那股，車窗也留在 1B 這邊，427 才從 2A 過得去。
export const ruifangYields = {4023: 762, 4027: 1060, 4135: 620, 4151: 731, 4177: 881, 4197: 1085, 4225: 1268, 4703: 368, 4705: 413, 4707: 505, 4715: 665, 4733: 1073.5, 4741: 1284, 6615: 1041}, ruifangLong = {4209: 1163};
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
    case 'tra-west-north-b/30': if (xizhiYields[no] * 60 === dep) return 1; break;
    case 'tra-west-north-b/27': if (songshanYields[no] * 60 === dep) return 1; break;
    // 瑞芳始發、終到的也停 1B
    case 'tra-yilan-a/23': if (arr == null || !(dep > arr) || (ruifangYields[no] ?? ruifangLong[no]) * 60 === dep) return -1; break;
    // 三義南下，原有第二月台外側供待避。
    case 'tra-mountain-a/6': if (arr != null && dep - arr >= 240) return 1; break;
  }
}

// 每個控制點是沿行進方向的公尺數、相對原本路徑往右的股距。站內以站點為零，
// 站間以起站為零。由地圖派車線、車窗 yards-map 與同斷面兩股的距離取樣後
// 保留平順的控制點。股道資料 © OpenStreetMap contributors（ODbL）。
// 同一座島式月台兩邊停靠時，從車內看，開門側相反。
// 臺南 4220。東到西為 1A、1B、2A、2B。模型的站心為停車參考點，非月台幾何中心。
// 依 1102288952/3 兩端接點、第一階段營運月台長度與既有南端渡線淨空平順取樣。
// 同一條曲線同時供本車選股和站場使用，避免待避時本車移走、舊股卻跟著消失。
const east = [[-390,0],[-294,-8.25],[-230,-10.78],[0,-11.1],[92,-10.39],[177,-9.8],[238,0]];
const west = [[-239,0],[-178,-10.6],[-94,-11.4],[0,-11.68],[225,-11.3],[295,-8.8],[389,0]];
function tainan(n) {
  if (!/^tra-west-south-[ab]$/.test(n.id) || n.a.code !== '4220' && n.b.code !== '4220') return;
  const home = n.a.code === '4220' ? 0 : n.length, south = n.id.endsWith('-a');
  const surface = !!globalThis.tainanGround;
  const outside = profile(south ? east : west, home), across = profile(south ? west : east, -home);
  n.tainan = {home, surface, south, outside: outside.at, across: s => -across.at(-s)};
}

// 成功 3350。兩座島式月台，由西往東是 1A（往彰化）、1B（往臺中）、2A（待避）、2B（成追線雙向共用）。
// 線路檔往臺中和成追線都畫在 2A 或 1B，照各股道的實際接點換過去：1B 是 103544834，2B 是 103544880。
// 往追分由 841983989 接回左線。從追分過來一路走右線（870476156、773909571、103544880），不必過渡線就進 2B。
const chenggong1B = [[-310,0],[-260,1.3],[-240,2.29],[-220,3.35],[-200,3.93],[-160,4.29],[-100,3.96],[0,4.24],[100,3.76],[160,3.5],[200,4.16],[240,5.48],[280,5.98],[320,6.36],[340,5.43],[380,3.14],[420,1.33],[470,0]];
const toZhuifen = [[0,12.84],[80,12.43],[120,11.25],[160,9.35],[200,9.15],[225,9.2],[285,4.6],[300,4.08],[320,3.1],[340,1.91],[360,.95],[395,0]];
const fromZhuifen = [[-2099,0],[-2006,-4.85],[-1905,-5.05],[-1773,-4.41],[-1571,-4.01],[-1394,-3.86],[-1169,-4.15],[-939,-4.22],[-589,-4.12],[-359,-4.18],[-320,-4.8],[-280,-5.1],[-240,-5],[-200,-4.6],[-160,-5],[-120,-7.1],[-80,-8.4],[0,-8.6]];

const stations = {
  'tra-mountain-b/1': [1, 103544834, chenggong1B],
  'tra-chengzhui-b/0': [-1, 103544880, [[-392,0],[-360,3.69],[-320,9.08],[-300,11.38],[-260,12.66],[-240,13.3],[-160,13.7],...toZhuifen]],
  'tra-chengzhui-a/1': [1, null, [...fromZhuifen,[131,-8.9],[191,-8.4],[251,-7.8],[311,-5],[350,0]]],
  // 白沙屯常態北上從 2A 旁的第 4 股改經 1B 第 3 股。原第 4 股留作待避。
  // 南側單線分出，北側直至場線合流。里程是對車包平滑線的投影。
  'tra-coast-b/12': [1, 747411530, [
    [-276,0],[-260,1.12],[-240,2.68],[-220,3.54],[-200,4.03],[-180,4.33],[-150,4.46],
    [-100,4.53],[-60,4.58],[0,4.656],[60,5.07],[100,5.33],[145,5.46],[190,5.47],
    [225,5.18],[255,4.58],[280,3.91],[310,3.32],[340,3.08],[375,3.01],[404,2.98],
    [440,2.88],[452,2.7],[464,2.1],[480,.91],[494,0]
  ]],
  // 龜山，取自車包中已繪的 2A。兩端都到接回北上線的岔點為止。
  'tra-yilan-a/13': [-1, 'nlsc-1024-guishan-mid', [
    [-302,0],[-260,2.3],[-232,3.97],[-188,6.87],[-162,7.39],[-144,7.54],[-96,7.43],[-64,6.96],
    [-38,7.94],[-20,8.35],[0,8.4],[34,7.82],[46,7.68],[68,8.04],[92,7.29],[134,5.55],[146,5.55],
    [164,4.21],[190,3.06],[232,.78],[250,0]
  ]],
  // 四腳亭 194098376，第二月台待避股 806156104。
  // 汐止往北平常停西正線 2A，線路檔走的是待避用的 2B。岔尖到岔尖照 2A 的實際位置。
  'tra-west-north-b/30': [-1, 194089096, [[-350,0],[-340,.07],[-320,.72],[-300,1.56],[-280,2.53],[-260,3.37],[-240,3.86],[-220,4.43],[-200,5.01],[-180,5.16],[-160,5.47],[-140,6.19],[-120,7.27],[-100,7.98],[-80,8.3],[-60,8.95],[-40,9.82],[-20,10.69],[0,11.34],[20,11.63],[40,11.78],[60,11.94],[80,11.98],[100,11.59],[120,10.98],[140,10.38],[160,9.73],[180,8.89],[200,7.71],[220,6.15],[240,4.32],[260,2.5],[280,1.02],[300,.05],[315,0]]],
  // 松山往北平常停西正線 2A，線路檔走的是待避用的 2B。岔尖到岔尖照 2A 的實際位置。
  'tra-west-north-b/27': [-1, 23403470, [[-393,0],[-352,.64],[-341,1.01],[-312,2.59],[-217,10.22],[-195,11.18],[-100,12.1],[-5,12.5],[25,12.3],[70,11.75],[115,10.6],[148,8.77],[185,6.8],[218,5.1],[335,.78],[395,0]]],
  // 瑞芳往八堵平常停正線 2A，線路檔走的是 1B。
  'tra-yilan-a/23': [1, 975957768, [[-330,0],[-320,.05],[-310,.31],[-300,.89],[-280,2.49],[-270,3.17],[-260,3.65],[-250,3.97],[-230,4.21],[-170,4.01],[20,4.15],[80,3.91],[100,3.61],[110,3.25],[120,2.72],[150,.41],[160,.07],[170,0]]],
  'tra-yilan-a/24': [1, 194098376, [[-320,0],[-270,3.15],[-202,5.4],[-135,5.21],[-75,3.84],[0,3.56],[140,3.24],[247,3.57],[320,0]]],
  // 三義 2A。第二月台外側 522890640 留給待避。
  'tra-mountain-a/6': [-1, 618741851, [[-250,0],[-172,5.1],[-104,7.85],[0,8.14],[107,7.8],[170,4.1],[236,0]]],
  // 北新竹縱貫線用第一月台。內灣、六家線經換線接點進第二月台。
  'tra-west-north-a/31': [1, 368596572, [[-286,0],[-224,4.7],[-162,10.16],[-112,15.27],[-86,17.23],[-60,16.56],[-24,14.45],[0,13.34],[28,13.02],[185,13.27],[330,13.08],[434,14.19],[502,12.82],[598,10.16],[660,9.18],[850,7.87],[920,8.17],[1054,11.9],[1200,14.24],[1262,14.74],[1377,14.34],[1480,14.82],[1528,13.39],[1598,5.5],[1650,0]]],
  // 臺南地下站外側停靠線。北上 2B、南下 1A。
  'tra-west-south-b/15': [1, 1102288953, west],
  'tra-west-south-a/30': [1, 1102288952, east],
  'tra-mountain-b/13': [1, 442202092, [[-361,0],[-277,-5.68],[-198,-9.73],[-105,-9.84],[0,-9.28],[100,-8.34],[216,0]]],
  'tra-west-south-a/36': [1, 517641987, [[-494,0],[-355,-6.2],[-246,-10.84],[0,-10.77],[95,-9.85],[180,-4.7],[248,0]]],
};

// 車窗的兩個方向原來共用同一股。以鄰股中心線的間距走第二股，兩端仍接原站場。
// 南迴只動古莊至中央號誌，追分彰化只從匯入西幹後的渡線轉入；單線不改。追分往成功接著進 2B，寫在 stations。
const sections = {
  'tra-coast-b/8': [[608,0],[684,-3.65],[1010,-4.42],[1480,-4.8],[2020,-4.13],[3200,-5.08],[3800,-4.74],[4440,-4.47],[5110,-4.68],[5480,-7.15],[5740,-12.15],[6140,-10.97],[6590,-10],[6950,-8.14],[7230,-5.94],[7360,-3.8],[7500,0]],
  'tra-taitung-a/0': [[499,0],[581,-4.22],[1010,-5.17],[1530,-5.66],[1776,-5.84],[2312,-4.68],[3090,-4.11],[6810,-4.11],[7060,-6.12],[7510,-5.56],[7695,-4.16],[7790,0]],
  'tra-taitung-b/13': [[165,0],[266,-4.31],[630,-4.51],[1610,-4.44],[2410,-4.55],[3020,-4.22],[3390,-3.68],[4100,-3.75],[4420,-4.08],[4870,-4.5],[7200,-4.44],[7440,-5.83],[8130,-5.96],[8570,-4.42],[8780,-5.88],[8870,-5.83],[8950,0]],
  'tra-south-link-b/6': [[3058,0],[3202,-12.93],[3318,-13.02],[3495,-6.72],[3760,-6.18],[4425,-5.66],[5310,-7.03],[7400,-6.73],[9440,-6.4],[10465,-4.78],[11320,-4.94],[11920,-4.65],[12340,-3.48],[13230,-3.35],[14510,-3.74],[16120,-4.04],[17700,-3.8],[19950,-3.74],[20094,-4.1],[20168,0]],
  'tra-coast-a/16': [[3929,0],[4012,-4.34],[4580,-4.6],[5150,-5.44],[5580,-4.44],[6180,-4.26],[6630,-4.33],[6768,-5.12],[6842,0]],
};

// 換線的班次在接續那一站停的股。鍵同 joints.js，橫距相對共用路徑：[側別, 圖徵, 控制點, 月台往後與往前的長度]。
// 臺中與追分之間的直通車在成功也停 2B。往追分的停點沿用 1A，南端比實際多畫 21 公尺，最長的推拉式才整列停得進去。
export const joined = {
  'tra-mountain-a/20>tra-chengzhui-b/0': [-1, 103544880, [[-450,0],[-400,2.03],[-360,6.82],[-320,12.07],[-280,13.64],[-240,14.08],[-200,12.45],[-160,12.18],[-80,12.46],...toZhuifen], [147,144]],
  'tra-chengzhui-a/0>tra-mountain-b/1': [1, null, [...fromZhuifen,[160,-8.6],[200,-8.3],[240,-8.6],[280,-7.65],[320,-5.9],[360,-2.6],[395,0]], [123,147]],
};
// 每班都停在這一側，不看班次
export const always = {'tra-west-north-b/27': -1, 'tra-west-north-b/30': -1, 'tra-yilan-a/23': 1, 'tra-yilan-a/24': 1, 'tra-mountain-a/6': -1, 'tra-west-north-a/31': 1, 'tra-mountain-b/1': 1, 'tra-chengzhui-b/0': -1, 'tra-chengzhui-a/1': 1,'tra-coast-b/12':1};

// 各段用保形三次插值，避免岔尖、軌距極值處過衝，接回原軌時斜率為零。
function profile(p, origin) {
  const slope = p.map(([x, y], i) => {
    if (!i || i === p.length - 1) return 0;
    const [l, a] = p[i - 1], [r, b] = p[i + 1], u = (y - a) / (x - l), v = (b - y) / (r - x);
    return u * v > 0 ? 2 * u * v / (u + v) : 0;
  });
  const at = s => {
    const x = s - origin;
    if (x < p[0][0] || x > p.at(-1)[0]) return 0;
    let i = 0;
    while (p[i + 1][0] < x) i++;
    const [a, y] = p[i], [b, z] = p[i + 1], h = b - a, u = (x - a) / h, v = 1 - u;
    return y + (z - y) * u * u * (1 + 2 * v) + h * u * v * (v * slope[i] - u * slope[i + 1]);
  };
  return {at, start: origin + p[0][0], end: origin + p.at(-1)[0]};
}

export function selectTracks(n, {head, tail, sides, terminal, tracks}) {
  tainan(n);
  const part = sections[n.id + '/' + n.i]; let plans = [];
  if (terminal) {
    const [, , way, d] = terminal;
    // 2A 的出發端原已收在鄰軌，站房端至岔尖的彎度也要對齊。
    const end = way === 525611070 ? [[0, d], [42, 5.9], [78, 6.55], [158, 5.15]] : [[70, d], [150, d*.66]];
    plans.push({...profile([[-550, 0], [-320, d], [-90, d], ...end, [300, 0]], 0), way});
  }
  if (part) plans.push({...profile(part, 0), double: true});
  for (const k of [0, 1]) {
    const key = n.id + '/' + (n.i + k), J = k ? tail : head, v = J ? joined[J.key] : stations[key];
    if (!v) continue;
    const [side, way, path] = v;
    // 沒寫圖徵的整段走雙線的另一股
    if (J || (tracks?.[k]?.own ? always[key] : sides?.[k] ?? always[key]) === side) plans.push({...profile(path, k ? n.length : 0), way, double: !way, spot: k});
  }
  // 兩站間只有 1376.91 m，幹線 1B 整股接新竹 2A，再過新竹南端的岔尖才併回。
  if (n.id === 'tra-west-north-a' && n.i === 32 && !head) {
    plans.push({...profile(stations['tra-west-north-a/31'][2], -1376.91), way: 368596572});
  }
  // 超車：本車照 tracks[k].own 進側線或走正線，n.passing(s, waits) 是別班車該走的那一股離本車多遠（waits[k]：它在那一站等本車過）
  const usual = plans, on = (list, s) => list.find(p => s > p.start && s < p.end)?.at(s) ?? 0;
  const choose = picks => [
    ...picks.flatMap((v, k) => { if (!v?.path) return []; const p = profile(v.path, k ? n.length : 0); return [{...p, at: s => on(usual, s) + p.at(s), way: v.way}]; }),
    ...usual.filter(p => !picks[p.spot]?.base)];
  if (tracks?.some(Boolean)) {
    plans = choose(tracks.map(t => t?.own));
    const lines = {}, line = waits => lines[waits] ??= choose(tracks.map((t, k) => t?.[waits[k] ? 'wait' : 'main']));
    n.passing = (s, waits) => on(line(waits), s) - on(plans, s);
    // 同方向專用的股，對向車不走
    n.ours = s => { const near = tracks[s > n.length / 2 ? 1 : 0]; return near ? [n.passing(s, [false, false]), ...(near.shared ? [] : [n.passing(s, [true, true])])] : []; };
  }
  if (!plans.length) return;
  const base = n.position, points = n.points, moved = n.stationOffset, offset = s => on(plans, s);
  n.stationOffset = moved ? s => moved(s) + offset(s) : offset;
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
