// 高鐵當日加開補班：TDX 逐日時刻表不一定收當天才公告的加開，這裡讀高鐵官網公告補進當天班表。
// 時刻一律照公告字面；公告每站只有一個時刻，到站與離站同值。任何一項認不得就整班不補。
// 取消、停駛公告不處理。TDX 已有同車次時以 TDX 為準。

export const THSR_NEWS_URL = 'https://www.thsrc.com.tw/JSON/LatestNews.json';
export const THSR_EXTRA_NOTE = '；當日加開班次依台灣高鐵官網公告時刻';
const NEWS_TIMEOUT_MS = 15000;
const LINE = ['南港', '台北', '板橋', '桃園', '新竹', '苗栗', '台中', '彰化', '雲林', '嘉義', '台南', '左營'];
const BLANK = new Set(['', '-', '–', '—', '─', '－']);
const WEEKDAY = '日一二三四五六';

export async function fetchThsrNews(env) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NEWS_TIMEOUT_MS);
  try {
    const r = await fetch((env && env.THSR_NEWS_URL_OVERRIDE) || THSR_NEWS_URL, {
      headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; railisland.tw)' },
      redirect: 'manual', signal: controller.signal,
    });
    if (!r.ok) throw new Error('thsr news ' + r.status);
    const list = await r.json();
    if (!Array.isArray(list)) throw new Error('thsr news not an array');
    return list;
  } finally {
    clearTimeout(timer);
  }
}

const cellText = html => html.replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—')
  .replace(/\s+/g, ' ').trim();

// 公告內文的標籤寫成 {{--td …--}}（列表 JSON）或一般 <td …>（公告頁），兩種都吃。
// 回傳每張表的列陣列（rowspan 已展開）；有 colspan 的表整張丟掉。
function tablesOf(content) {
  const html = String(content || '')
    .replace(/\{\{--(\/?[a-zA-Z][\s\S]*?)--\}\}/g, '<$1>')
    .replace(/<!--[\s\S]*?-->/g, '');
  const out = [];
  for (const tb of html.match(/<table\b[\s\S]*?<\/table>/gi) || []) {
    if (/\bcolspan\s*=\s*["']?\s*(?!1\b)\d/i.test(tb)) continue;
    const rows = [], span = [];   // span[欄] = { text, left }
    for (const [, tr] of tb.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...tr.matchAll(/<t[hd]\b([^>]*)>([\s\S]*?)<\/t[hd]>/gi)];
      const row = [];
      let used = 0;
      for (let col = 0; used < cells.length || (span[col] && span[col].left > 0); col++) {
        if (span[col] && span[col].left > 0) { row.push(span[col]); span[col] = { ...span[col], left: span[col].left - 1 }; continue; }
        const [, attrs, inner] = cells[used++];
        // 劃掉的字（停開的常見標法）照樣帶著記號往下傳，整班不補。
        const cell = { text: cellText(inner), struck: /<(del|s|strike)\b|line-through/i.test(attrs + inner) };
        const n = Number((attrs.match(/\browspan\s*=\s*["']?(\d+)/i) || [])[1] || 1);
        if (n > 1) span[col] = { ...cell, left: n - 1 };
        row.push(cell);
      }
      rows.push(row);
    }
    out.push(rows);
  }
  return out;
}

function headerShape(cells, stationMap) {
  const names = cells.map(c => c.text.replace(/\s/g, ''));
  const off = names[0] === '方向' ? 1 : 0;
  if (names[off] !== '日期' || names[off + 1] !== '車次') return null;
  const stations = names.slice(off + 2);
  if (stations.length < 2 || !stations.every(n => LINE.includes(n) && stationMap.has(n))) return null;
  const idx = stations.map(n => LINE.indexOf(n));
  const up = idx[1] > idx[0];
  if (!idx.every((v, i) => i === 0 || (up ? v > idx[i - 1] : v < idx[i - 1]))) return null;
  return { dateCol: off, noCol: off + 1, firstStation: off + 2, stations, width: names.length };
}

function isToday(text, todayIso) {
  const m = text.match(/^(\d{1,2})\/(\d{1,2})\s*(?:[(（]\s*([日一二三四五六])\s*[)）])?$/);
  if (!m) return false;
  if (Number(m[1]) !== Number(todayIso.slice(5, 7)) || Number(m[2]) !== Number(todayIso.slice(8, 10))) return false;
  return !m[3] || m[3] === WEEKDAY[new Date(todayIso + 'T00:00:00Z').getUTCDay()];
}

function stopsOf(row, shape, stationMap) {
  const stops = [];
  let prev = -1;
  for (let i = 0; i < shape.stations.length; i++) {
    const text = row[shape.firstStation + i].text;
    if (BLANK.has(text)) continue;
    const m = text.match(/^([01]?\d|2[0-3])[:：]([0-5]\d)$/);
    if (!m) return { error: 'bad_time:' + text };
    let sec = Number(m[1]) * 3600 + Number(m[2]) * 60;
    // 跨午夜只認「前一站在 22 時後、這一站在 3 時前」，其他倒退一律當錯。
    if (prev >= 0 && sec <= prev % 86400 && prev % 86400 >= 22 * 3600 && sec < 3 * 3600) sec += 86400;
    else if (prev >= 86400) sec += 86400;
    if (sec <= prev) return { error: 'time_not_increasing' };
    prev = sec;
    const name = shape.stations[i], at = stationMap.get(name);
    stops.push({ name, lat: at.lat, lon: at.lon, order: stops.length + 1, arrSec: sec, depSec: sec, stop: true });
  }
  return stops.length < 2 ? { error: 'too_few_stops' } : { stops };
}

// 列表 JSON → { news: { 公告ID: [班次] }, warnings }。只收「今…加開」公告裡日期是 todayIso 的列。
export function thsrParseExtras(list, todayIso, stationMap, color) {
  const news = {}, warnings = [];
  for (const n of Array.isArray(list) ? list : []) {
    const title = String((n && n.Title) || '').trim();
    if (!n || n.Lang !== 'TW' || !/^今.*加開/.test(title) || /取消|停駛|暫停/.test(title)) continue;
    // 「今…」公告在當天上線；公告裡的日期沒有年份，靠這一條擋掉舊公告。
    if (String(n.OnlineTime).slice(0, 10) !== todayIso) continue;
    const trains = [];
    let known = 0;
    for (const rows of tablesOf(n.NewsContent)) {
      const shape = rows.length && headerShape(rows[0], stationMap);
      if (!shape) continue;
      known++;
      for (const row of rows.slice(1)) {
        if (row.length !== shape.width) { warnings.push(`${n.NewsID} 欄數不符`); continue; }
        const no = row[shape.noCol].text;
        if (!isToday(row[shape.dateCol].text, todayIso)) { warnings.push(`${n.NewsID} ${no} 日期不是今天:${row[shape.dateCol].text}`); continue; }
        if (!/^\d{4}$/.test(no)) { warnings.push(`${n.NewsID} 車次格式不對:${no}`); continue; }
        if (row.some(c => c.struck)) { warnings.push(`${n.NewsID} ${no} 有劃掉的字`); continue; }
        const r = stopsOf(row, shape, stationMap);
        if (r.error) { warnings.push(`${n.NewsID} ${no} ${r.error}`); continue; }
        trains.push({ train: no, typeName: '高鐵', carName: '高鐵', color, stops: r.stops });
      }
    }
    if (!known) warnings.push(`${n.NewsID} 認不得時刻表:${title}`);
    if (trains.length) news[n.NewsID] = trains;
  }
  return { news, warnings };
}

// 把 extra[日鍵].news 併進 days[日鍵]。extra[日鍵].added 記住上一次併進去的車次，
// 重併時先拿掉（公告改時刻會跟著改）；那天剛從 TDX 重抓的話，呼叫端要先刪掉 added。
export function thsrMergeExtras(days, extra) {
  for (const [key, e] of Object.entries(extra || {})) {
    const doc = days && days[key];
    if (!doc || !Array.isArray(doc.trains)) continue;
    const mine = new Set(e.added || []);
    const base = doc.trains.filter(t => !mine.has(t.train));
    const have = new Set(base.map(t => Number(t.train)));
    const byNo = new Map();
    for (const t of Object.values(e.news || {}).flat()) {
      const json = JSON.stringify(t), old = byNo.get(t.train);
      byNo.set(t.train, old === undefined || old === json ? json : null);   // 兩則公告講不一樣就都不採
    }
    const add = [...byNo].filter(([no, json]) => json && !have.has(Number(no))).map(([, json]) => JSON.parse(json));
    e.added = add.map(t => t.train);
    const notes = String(doc.source_notes || '').replace(THSR_EXTRA_NOTE, '');
    days[key] = { ...doc, source_notes: notes + (add.length ? THSR_EXTRA_NOTE : ''), trains: [...base, ...add] };
  }
}
