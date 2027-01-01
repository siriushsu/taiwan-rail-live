// 車窗與駕駛共用校正。投影僅表示存在一股鄰近的道岔，還要看本車是否通過該岔尖。
// crossovers.js 使用行車方向的絕對里程，兩方向第一站的里程不一定是 0。
import fs from 'node:fs';
import vm from 'node:vm';
const window = {};
vm.runInNewContext(fs.readFileSync(new URL('../../ride/runtime/modules/signals/crossovers.js', import.meta.url), 'utf8'), {window});
const {lines, R22} = window.RideCrossovers;
export {lines};

// 北投南下。131588139 全程不轉線，經過 131588125、131588128、318835845 接點。
// 區間班走第 3 面 265150566，幾何沿用原車包，起站前的資料保留供車尾視角使用。
const beitou = [[R22['7B'][1],1,-1,0],[R22['5B'][1],-1,-1,0],[10321.2,-1,-1,0]];
// 開到北投為止的區間車：從 131588134 往右分出，再經 131588126 併入第 3 股。停車以後的道岔不經過。
const arrive = [[19076.2,1,-1,1],[19433,1,1,1],[19493.9,-1,-1,1]];
const short = [[9818.7,1,1,1],[9916.9,-1,-1,1],[9971.4,-1,-1,1],[10181.8,1,-1,0],[10321.2,-1,1,1]];

// 對照營運配線與實拍後更正原始投影的岔尖。只更正本股的端點，
// 岡山高醫南下 1158.3、1247.1 m 的北機廠分岔仍須保留。
// 圖徵、照片及兩向實測見 docs/rail-follow-1230.md。
const unconnected = {
  // 環狀線大坪林原估算的遠端，--refresh 不得沿用重定位前的過岔事件。
  'mrt-Y-a': [878.9], 'mrt-Y-b': [14298.4],
  // 竹圍站外 194618362，及北投 11A / 11B 校正前的圖徵投影。
  'mrt-R-a': [26285.1, 19948.6], 'mrt-R-b': [3284.0, 9681.7],
  'krtc-KR-a': [28618.7], 'krtc-KR-b': [1213.4],   // 499841386，延伸後配線
  // 新北投支線回程改停第 4 月台後，原第 3 股上的兩處岔尖不在本股。
  'mrt-R_XBT-b': [815.2, 896.4],
  'krtc-C-a': [3266.0], 'krtc-C-b': [18718.8],     // 1221783410，經貿園區南邊的鋪面交界
};

export function switches(id, old, variant = false) {
  if (!lines[id]) return old;
  const rows = [], ranges = (unconnected[id] ?? []).map(s => [s - 2.6, s + 2.6]);
  for (const [way, lo, hi, a, b, delta] of lines[id]) {
    // 開車資料原本在 5 m 間隔的取樣點投影，涵蓋端點兩側的半格。
    ranges.push([lo - 2.6, hi + 2.6]);
    // 安康往十四張的 3 面在外股。兩條渡線連接中股和對向，車輪都不經過。
    if (id === 'ntalrt-K-a' && (way === 1137756553 || way === 1137756554)) continue;
    // 往 3 月台的進路在 7B 已分出，後方 2 月台的 9B 不在它的本股上。
    if (id === 'mrt-R-b' && variant && way === 'R22-9') continue;
    if (id === 'mrt-R-a' && variant && (way === 'R22-9' || way === 131588136)) continue;
    if (a === 2) {
      // 本車走剪式的一臂，兩端各一次，交叉點沒有可動岔尖。
      rows.push([lo,1,Math.sign(delta),1],[hi,-1,Math.sign(b),1]);
    } else {
      // 0.5 為袋形軌，1 為對向。只取與本線 (0) 相接的端點。
      if (a === 0) rows.push([lo,1,Math.sign(delta),0]);
      if (b === 0) rows.push([hi,-1,Math.sign(delta),0]);
    }
  }
  if (id === 'mrt-R-b') {
    ranges.push([9765,10324]);
    rows.push(...(variant ? short : beitou));
  }
  if (id === 'mrt-R-a' && variant) {
    ranges.push([19070,20000]);
    rows.push(...arrive);
  }
  // 台北車站：普通去程、直達回程走外股。另兩種走直股，仍經過
  // 剪式渡線兩端，唯獨外股上的支線岔尖（6334729655、6334729663）不經過。
  if (id === 'tymc-A-a') {
    ranges.push([138,217]);
    if (variant) rows.push([208.2,-1,1,0]);
    else rows.push([143.9,-1,-1,0],[210.4,-1,1,0]);
  }
  if (id === 'tymc-A-b') {
    ranges.push([51568,51670]);
    if (variant) rows.push([51576.8,1,1,0],[51662.9,1,-1,0]);
    else rows.push([51575.2,1,1,0]);
  }
  const rest = old.filter(([s]) => !ranges.some(([lo,hi]) => s >= lo && s <= hi));
  for (const [s,dir,side,reverse] of rows) {
    // 圖徵投影與既有道岔節點只有分米捨入差時，保留原有節點里程。
    const node = old.find(([m,w]) => Math.abs(m - s) < .15 && w === dir);
    rest.push([node?.[0] ?? s,dir,side,reverse]);
  }
  return rest.sort((a,b) => a[0]-b[0]);
}
