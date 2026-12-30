// 官方營運公告：跟地圖上方的橫幅同一個來源，照原文講給玩家聽。只有開的是「現在」這班車才看，開別的日期時刻、任務、教學都不看。
// 官方寫了哪兩站之間單線雙向行車，就照單線排號誌；寫了哪兩站之間限速幾公里，才改速限。沒寫的不猜。
import { today } from './services.js';
import { lay } from './incidents.js';

const ROOT = new URL('../../', import.meta.url);
const WAIT = 2500;                                         // 等幾毫秒：公告抓不到不擋開車
const AROUND = 900;                                        // 現在的時刻在這班車的前後幾秒內，才算正在跑
const ROSTER = 100;                                        // 今日車次名冊少於幾班當檔案有問題，跟地圖同一個數字
const LONG = 110;                                          // 原文太長，最多放幾個字
const FEEDS = [[/^tra-/, 'tra-alert'], [/^thsr-/, 'thsr-alert'], [/^(mrt|krtc|tymc|tmrt)-/, 'metro-alert']];   // 林鐵、新北的線沒有官方公告的資料

const plain = (s) => String(s ?? '').replace(/台/g, '臺').replace(/[（(].*?[）)]/g, '').replace(/\s|站$/g, '');
// 公告點名的是哪條線。同一個系統點名了別條，就跟這班車無關
const NAMES = [
  [/^tra-yilan/, /宜蘭線|東部幹線/], [/^tra-north-link/, /北迴線|東部幹線/], [/^tra-taitung/, /臺東線|東部幹線/], [/^tra-south-link/, /南迴線/], [/^tra-pingtung/, /屏東線|西部幹線/],
  [/^tra-west/, /縱貫線|西部幹線/], [/^tra-mountain/, /臺中線|山線|西部幹線/], [/^tra-coast/, /海岸線|海線|西部幹線/], [/^tra-chengzhui/, /成追線/], [/^tra-pingxi/, /平溪線/], [/^tra-shenao/, /深澳線/],
  [/^tra-neiwan/, /內灣線/], [/^tra-liujia/, /六家線/], [/^tra-jiji/, /集集線/], [/^tra-shalun/, /沙崙線/],
  [/^mrt-R/, /淡水信義|紅線/], [/^mrt-BL/, /板南|藍線/], [/^mrt-G/, /松山新店|綠線/], [/^mrt-O/, /中和新蘆|橘線/], [/^mrt-BR/, /文湖|棕線/], [/^mrt-Y/, /環狀線|黃線/],
  [/^krtc-KR/, /紅線/], [/^krtc-KO/, /橘線/],
];
const systemOf = (dirId) => dirId.slice(0, dirId.indexOf('-'));
const ALL = /全線|各線/;
// 竹南、彰化之間有山線跟海線：只寫頭尾兩站的，要寫明是哪一條才算
const TWIN = /^tra-(mountain|coast)/;

/** 一則官方公告 → 寫明的每個區間各一件；沒寫區間的只有原文。恢復正常的、測試演練的、軌島自己彙整的（bulletin）不要 */
export function read({ title = '', status, desc = '', lines = [], sys = null, sysLabel = '', bulletin = false }) {
  if (status === 1 || bulletin || /測試|演練/.test(title + desc)) return [];
  const told = { sys, sysLabel, lines: plain(lines.join('、')), title: title.trim() };
  const parts = [...desc.matchAll(/^(?:\[\d+\]\s*)?(\S+)\s*<-->\s*(\S+)\s*[:：]\s*(.*)$/gm)].map(([, a, b, text]) => ({ ...told, a: plain(a), b: plain(b), text: text.trim() || told.title }));
  return (parts.length ? parts : [{ ...told, a: null, b: null, text: desc.trim() || told.title }]).map((x) => {
    const limit = /(?:限速|慢行|減速|時速)[^\d。；]{0,8}?(\d{2,3})\s*(?:公里|km)/i.exec(x.text), over = /已恢復|恢復雙線|雙線正常/.test(x.text.replace(/預[計估定][^，,。；;]*/g, ''));   // 「預計幾點恢復」是還沒恢復
    // 寫了里程的慢行只在那一小段，這裡對不到里程，不能整個站間都降
    const kind = !x.a || over ? 'other' : limit && !/K\s*\+?\s*\d/i.test(x.text) ? 'slow' : /單線/.test(x.text) ? 'single' : 'other';
    return { ...x, kind, ...(kind === 'slow' && { kmh: Number(limit[1]) }) };
  });
}

/** 這條線的第幾段到第幾段 [a, b)；公告的兩站不都在這條線上回 null */
export function span(n, dirId, names) {
  const [i, j] = [n.a, n.b].map((x) => names.findIndex((s) => plain(s) === x));
  if (n.a === null || i < 0 || j < 0 || i === j) return null;
  if (TWIN.test(dirId) && [n.a, n.b].every((x) => /^(竹南|彰化)$/.test(x)) && !NAMES.find(([re]) => re.test(dirId))[1].test(`${n.lines}${n.title}${n.text}`.replace(/西部幹線/g, ''))) return null;
  return [Math.min(i, j), Math.max(i, j)];
}

/** 沒寫區間的公告：點名了這條線，或沒點名任何一條 */
function about(n, dirId) {
  const text = plain(`${n.lines}${n.title}${n.text}`), mine = NAMES.find(([re]) => re.test(dirId))?.[1];
  if (n.sys && (n.sys !== systemOf(dirId) || n.sys === 'krtc' && /輕軌/.test(n.sysLabel) !== /^krtc-C/.test(dirId))) return false;
  return !mine || mine.test(text) || ALL.test(text) || !NAMES.some(([re, name]) => systemOf(re.source.slice(1)) === systemOf(dirId) && name.test(text));
}

/** 台灣現在是當天第幾秒 */
export const clock = () => { const [h, m, s] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number); return h * 3600 + m * 60 + s; };
/** 開的是不是「現在」這班車 */
export const current = ({ config, run }) => !config.daily && !config.missionId && !config.lessonId && !config.trial && run.date === today() && [0, 86400].some((d) => clock() + d > run.dep - AROUND && clock() + d < run.arr + AROUND);
async function get(name) {
  const res = await fetch(new URL(`api/${name}`, ROOT), { signal: AbortSignal.timeout(WAIT) });
  if (!res.ok) throw new Error(`${name} ${res.status}`);
  return res.json();
}

/** 開車前讀一次。回傳 { list: 公告, off: 今天的車次名冊沒有這班車 }；不是現在的車、抓不到，都當沒有公告 */
export async function readNotices({ config, run }) {
  if (!current({ config, run })) return { list: [], off: false };
  const feeds = new Set(run.legs.map((l) => FEEDS.find(([re]) => re.test(l.dirId))?.[1]).filter(Boolean)), no = run.legs[0].dirId.startsWith('tra-') && config.service?.no;
  const [alerts, roster] = await Promise.all([
    Promise.all([...feeds].map((f) => get(f).then((x) => x.alerts ?? []).catch(() => []))),
    no ? get('tra-daily-trains').catch(() => null) : null,
  ]);
  const off = !!roster?.trains && roster.date === run.date && roster.trains.length >= ROSTER && !roster.trains.map(String).includes(String(no));
  return { list: alerts.flat().flatMap(read), off };
}

/** 公告落在這一趟的哪裡：[{ ...公告, leg 從第幾段開始, line, from, to 那條線上的里程 }]。同一則只留一次 */
export function locate(list, { run, lines }) {
  const found = [], seen = new Set();
  for (const n of list) for (const line of lines) {
    const names = line.track.stations.map((s) => s.name), range = n.a ? span(n, line.dirId, names) : about(n, line.dirId) && [0, names.length - 1];
    if (!range) continue;
    const k = run.legs.findIndex((l, i) => i >= line.first && i <= line.last && l.legIndex >= range[0] && l.legIndex < range[1]), key = [n.a, n.b, n.text, line.first].join('|');
    if (k < 0 || seen.has(key) || !n.a && found.some((x) => x.text === n.text)) continue;
    seen.add(key);
    const last = run.legs.findLastIndex((l, i) => i >= line.first && i <= line.last && l.legIndex >= range[0] && l.legIndex < range[1]), end = (i, side) => { const { legIndex } = run.legs[i], leg = line.track.legs[legIndex]; return line.track.at(legIndex, leg[side]); };
    found.push({ ...n, a: n.a && names.find((s) => plain(s) === n.a), b: n.b && names.find((s) => plain(s) === n.b), id: `notice${found.length}`, leg: k, last, line, from: end(k, 'stopA'), to: end(last, 'stopB'), text: n.text.length > LONG ? `${n.text.slice(0, LONG)}…` : n.text });
  }
  return found.sort((x, y) => x.leg - y.leg);
}

/** 官方寫了限速幾公里的，疊到速限上；慢掉的時間不算玩家的。沒有就回 undefined。施工慢行（works.js）自己帶著每一段 */
export function enforce(found, { run, lines, vehicle }) {
  const slow = found.filter((n) => n.kind === 'slow').flatMap((n) => {
    if (n.slow) return n.slow;
    const out = [];
    for (let k = n.leg; k <= n.last; k++) {
      const { legIndex } = run.legs[k], leg = n.line.track.legs[legIndex], [a, b] = [leg.stopA, leg.stopB].map((s) => n.line.track.at(legIndex, s)), usual = Math.min(n.line.track.limit((a + b) / 2), vehicle.vmaxKmh);
      out.push({ leg: k, a, b, kmh: n.kmh, why: 'official', cost: usual > n.kmh ? 10 + 3.6 * (b - a) * (1 / n.kmh - 1 / usual) : 0 });
    }
    return out;
  });
  lay(slow, lines);
  return slow.length ? { slow, jam: new Set() } : undefined;
}
