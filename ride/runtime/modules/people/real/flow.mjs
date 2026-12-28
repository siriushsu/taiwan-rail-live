// 月台上有多少人：看現在幾點、平日還是假日、哪一站。
// size 是最多人的那個鐘頭、車快進站時整座月台大約幾個人（電腦上；手機由 crowd.mjs 減少）；at(秒)、out(秒) 是這個時刻等車、下車的人佔最多時的幾成。
// 北捷用官方每站每小時的進出站人次（trtc-flow.json，見 scripts/build_trtc_flow.py）。那份不含站內轉乘的人，轉乘站另外用全網的作息補，是推估。
// 其他捷運沒有找到分時資料，借北捷各站的中位數；臺鐵、高鐵、林鐵的比例照通勤與假日出遊的作息推估，不是官方統計。
// 每一列 24 個數字，第 7 個是 7:30 前後，中間用直線接。
const CURVES = {
  tra: {
    work: [.05, 0, 0, 0, .04, .22, .68, 1, .84, .5, .42, .42, .48, .46, .46, .54, .72, 1, .96, .7, .54, .48, .36, .16],
    rest: [.05, 0, 0, 0, .03, .14, .32, .5, .66, .78, .82, .8, .78, .8, .84, .9, .96, .94, .84, .7, .58, .46, .32, .14],
  },
  thsr: {
    work: [0, 0, 0, 0, 0, .1, .62, .9, .88, .74, .62, .6, .6, .62, .64, .72, .84, 1, 1, .88, .7, .5, .3, .06],
    rest: [0, 0, 0, 0, 0, .08, .4, .64, .8, .88, .84, .78, .76, .8, .86, .94, 1, 1, .96, .86, .72, .54, .3, .06],
  },
};
// 臺鐵照車站等級
const RANK = [[/^特/, 46], [/^一/, 38], [/^二/, 26], [/^三/, 14], [/簡/, 8], [/^招/, 4]];
const sizeOf = (id, rank) => /^tra/.test(id) ? (RANK.find(([r]) => r.test(rank || '')) || [0, 8])[1] : /^thsr/.test(id) ? 40 : /^afr/.test(id) ? 7 : /^(ntdlrt|ntalrt|krtc-C|klrt)/.test(id) ? 14 : 44;

// 等一班車的人數＝每小時進站人次 × 班距。班距是大約值（分）：清晨、深夜久，尖峰短
const HEADWAY = [12, 12, 12, 12, 12, 8, 6, 4, 4, 5, 6, 6, 6, 6, 6, 6, 5, 4, 4, 5, 6, 6, 7, 10], MOST = 64;
const wait = row => row.map((n, h) => n * HEADWAY[h] / 60), share = (row, top) => row.map(n => Math.min(1.3, (n / top) ** .75)); // 開次方：離峰的人才不會少到看不見
function station([wi, wo, ri, ro]) {
  const rows = [wi, wo.some(Boolean) ? wo : wi, ri, ro.some(Boolean) ? ro : ri].map(wait), top = Math.max(...rows[0], ...rows[2]); if (!top) return null;
  const [a, b, c, d] = rows.map(r => share(r, top)), size = MOST * (1 - Math.exp(-top / 45)); // 大站實際上有幾百人，畫不下，越多人壓得越多
  return { size: wo.some(Boolean) ? size : Math.max(size, 30), work: a, workOut: b, rest: c, restOut: d }; // 環狀線的站只有轉進北捷的進站數，人數會偏低，至少給 30
}
const middle = l => l.sort((a, b) => a - b)[l.length >> 1];
function typical(all) { const l = Object.values(all).map(station).filter(Boolean); return Object.fromEntries(['work', 'workOut', 'rest', 'restOut'].map(k => [k, HEADWAY.map((_, h) => middle(l.map(q => q[k][h])))])); }

// 在站內換車的站：早上刷卡進站的少，月台上多半是換車的人，所以每個鐘頭至少跟全網的作息一樣
const HUB = new Set('台北車站 西門 中正紀念堂 中山 古亭 東門 忠孝新生 忠孝復興 大安 南京復興 松江南京 民權西路 南港展覽館 大坪林 景安 頭前庄'.split(' '));
function busier(own, all) { const t = typical(all); for (const k in t) own[k] = own[k].map((v, h) => Math.max(v, t[k][h])); return own; }

// id 是路線代號、name 是站名、ranks 是 data/tra_station_class.json、when 是 YYYY-MM-DDThh:mm:ss、days 是 data/tw_daytype.json（列出來的都放假）、trtc 是 trtc-flow.json
export function createFlow({ id = '', name = '', when = '', ranks, days, trtc } = {}) {
  const n = name.replace(/台/g, '臺'), rank = ranks?.[n] || ranks?.[Object.keys(ranks).find(k => k.startsWith(n + ' '))], [date, time = ''] = when.split('T'), [a = 18, b = 0] = time.split(':').map(Number);
  const day = new Date(date + 'T00:00:00Z').getUTCDay(), off = !!days?.[date] || day === 0 || day === 6, rail = /^tra|^afr/.test(id) ? 'tra' : /^thsr/.test(id) ? 'thsr' : null;
  // 只有北捷與環狀線用站名查；臺中捷運也有市政府站，不能查到臺北的
  const all = trtc?.stations, mine = !rail && all && /^mrt-(BL|BR|G|O|R|Y)/.test(id) && (/^mrt-Y/.test(id) && all['Y' + name] || all[name]), own = mine && (HUB.has(name) ? busier(station(mine), all) : station(mine)), c = own || (rail || !all ? CURVES[rail || 'tra'] : typical(all));
  const read = r => sec => { const h = ((sec / 3600 - .5) % 24 + 24) % 24, i = Math.floor(h); return r[i] + (r[(i + 1) % 24] - r[i]) * (h - i); }, come = off ? c.rest : c.work;
  return { off, now: (time ? a : 18) * 3600 + b * 60, size: own?.size || sizeOf(id, rank), at: read(come), out: read((off ? c.restOut : c.workOut) || come) };
}
