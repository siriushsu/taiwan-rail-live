// 台鐵臨時停駛：讀臺鐵官網公告，把「指名車次、日期、起站、開車時刻、停駛區間」都寫清楚的停駛取出來。
// 只認得下面這幾種寫法，其餘（預計、可能、部分列車、只講路段或時段）一律不採用。
// 取出來的每一筆還要跟官方當日班表逐項對上、而且即時資料沒有看到車離開起站，才會生效（見 worker.js 的 traCancelCheck）。
// 檔尾另有兩段：官方逐站停駛標記（多數臨時停駛只標在看板與車次查詢頁，不發公告）、官方當日班表比站上多出來的車。

export const TRC_NEWS_BASE = 'https://www.trc.com.tw/tra-tip-web/tip/tip009/tip911/';
export const TRA_CANCEL_MAX = 30;              // 自動停駛一天最多幾班；超過就整批不套，改由人看
const FETCH_TIMEOUT_MS = 15000;
const LIVE_GRACE_MIN = 10, LIVE_WAIT_MIN = 15; // 見 traCancelDecide
const DAY_MS = 86400e3, TW_MS = 8 * 3600e3;

export const fetchTrcPage = (env, page) => fetchText(((env && env.TRC_NEWS_BASE_OVERRIDE) || TRC_NEWS_BASE) + page);
async function fetchText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; railisland.tw)' }, redirect: 'manual', signal: controller.signal,
    });
    if (!r.ok) throw new Error('trc ' + r.status);
    return await r.text();
  } finally {
    clearTimeout(timer);
  }
}

const plain = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>|<\/(?:p|div|li|tr|h\d)>/gi, '\n').replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
// 全形數字與標點換半形、去空白；站名一律用「臺」（與班表同字）。
const norm = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/（/g, '(').replace(/）/g, ')').replace(/：/g, ':').replace(/＝/g, '=').replace(/／/g, '/').replace(/[^\S\n]+/g, '').replace(/台/g, '臺');

// 列表頁 → [{ id, date:'YYYY-MM-DD', title }]
export function trcParseList(html) {
  const out = [];
  for (const [, tr] of String(html || '').matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const a = tr.match(/newsNo=([0-9a-f]+)[^>]*>([\s\S]*?)<\/a>/), d = tr.match(/<td>\s*(\d{4})\/(\d\d)\/(\d\d)\s*<\/td>/);
    if (a && d) out.push({ id: a[1], date: `${d[1]}-${d[2]}-${d[3]}`, title: plain(a[2]).trim() });
  }
  return out;
}

// 內文頁 → { title, pub（epoch ms）, text }；版面對不上回 null。
export function trcParseDetail(html) {
  const s = String(html || ''), at = s.indexOf('class="title-liner');
  const end = s.indexOf('btn-gogroup', at);
  const page = at < 0 ? '' : s.slice(at, end < 0 ? undefined : end);
  const title = page.match(/<strong>([\s\S]*?)<\/strong>/);
  const pub = page.match(/發佈日期：\s*(\d{4})\/(\d{1,2})\/(\d{1,2})\s*(上午|下午)\s*(\d{1,2}):(\d{2})/);
  const body = page.match(/<div class="article">([\s\S]*)$/);
  if (!title || !pub || !body || end < 0) return null;
  const hour = Number(pub[5]) % 12 + (pub[4] === '下午' ? 12 : 0);
  return {
    title: plain(title[1]).trim(),
    pub: Date.UTC(Number(pub[1]), Number(pub[2]) - 1, Number(pub[3]), hour, Number(pub[6])) - TW_MS,
    text: plain(body[1]),
  };
}

const STA = '((?:(?!間)[\\u4e00-\\u9fff]){2,6})', TIME = '(\\d{1,2})[時:](\\d{2})分?', KIND = '(?:區間快?車|新?自強號?|莒光號?)?';
const DEP = `\\(${STA}${TIME}(?:開車?|發車)\\)`;
const ITEM = new RegExp(`^(?:${STA}=${STA}間?(\\d{1,4})次${KIND}${DEP}|(\\d{1,4})次${KIND}${STA}=${STA}間?${DEP})`);
const DATE = /^(?:([今明])(?:\((?:(\d{1,2})\/)?(\d{1,2})\))?日(?:\((?:(\d{1,2})\/)?(\d{1,2})\))?|(\d{1,2})月(\d{1,2})日)/;
const JOIN = /^(?:、|，)?(?:以及|及|與)?/;
const TAIL = /^(全區間|全程)?(?:均|皆)?停駛(?:，造成旅客不便.*)?$/;
// 句子裡有這些字就不當成定案的停駛。
const UNSURE = /預計|預估|預定|研議|擬|可能|評估|視|恐|是否|原訂|原定|原公告|若|除|其餘|部分|機動|恢復|復駛|照常|取消|更正|改|未|不停駛|免停駛/;
const RUNS = /恢復(?:正常)?(?:行駛|開行|營運)|復駛|照常|正常行駛|取消停駛|不停駛|改為行駛/;
const RUNS_ALL = /(?:全線|全部|各級|所有|停駛).{0,8}(?:恢復|照常|正常).{0,4}(?:行駛|開行|營運)|復駛/;
const FIX = /更正|勘誤|撤銷/;

const isoOf = ms => new Date(ms + TW_MS).toISOString().slice(0, 10);

// 「今／明」以發佈日為準；括號裡的日（月／日）要跟算出來的一致。只收發佈當天或隔天。
function dateOf(m, pub) {
  const today = isoOf(pub), next = isoOf(pub + DAY_MS);
  const hit = (iso, mon, day) => (!mon || Number(mon) === Number(iso.slice(5, 7))) && (!day || Number(day) === Number(iso.slice(8)));
  if (m[1]) {
    const iso = m[1] === '今' ? today : next;
    return hit(iso, m[2], m[3]) && hit(iso, m[4], m[5]) ? iso : null;
  }
  return [today, next].find(iso => hit(iso, m[6], m[7])) || null;
}

// 一句話 → { claims, date } 或 null。整句要從日期（或第一個車次）到「停駛」逐字都認得。
function parseSentence(s, pub, inherited) {
  if (!s.includes('停駛') || UNSURE.test(s)) return null;
  // 前面可以有一段原因（「配合事故搶修作業，」），裡面不能再提車次。
  const starts = [0];
  for (let i = s.indexOf('，'); i >= 0; i = s.indexOf('，', i + 1)) starts.push(i + 1);
  for (const at of starts) {
    if (/\d次|停駛/.test(s.slice(0, at))) break;
    let rest = s.slice(at), date = inherited;
    const d = rest.match(DATE);
    if (d) { date = dateOf(d, pub); rest = rest.slice(d[0].length).replace(/^，/, ''); }
    else if (at > 0) date = null;   // 日期寫在原因那一段或沒寫：不猜
    const claims = [];
    for (;;) {
      const join = claims.length ? rest.match(JOIN)[0] : '';
      const m = (join || !claims.length) && rest.slice(join.length).match(ITEM);
      if (!m) break;
      const g = m[3] ? [m[3], m[1], m[2], m[4], m[5], m[6]] : [m[7], m[8], m[9], m[10], m[11], m[12]];
      // 括號裡的開車站不是區間起點，就不知道停的是哪一段。
      if (g[3] !== g[1] || Number(g[4]) > 23 || Number(g[5]) > 59) return null;
      claims.push({ no: String(Number(g[0])), from: g[1], to: g[2], dep: Number(g[4]) * 60 + Number(g[5]) });
      rest = rest.slice(join.length + m[0].length);
    }
    const tail = claims.length && rest.match(TAIL);
    if (!tail) continue;
    return date ? { date, claims: claims.map(c => ({ ...c, date, full: !!tail[1] })) } : null;
  }
  return null;
}

// 一則公告 → { pub, claims, lifts:[車次], clear }。
// lifts：這則說它恢復行駛，或講到它停駛但寫法認不得，先前公告的停駛就不再採用。clear：先前公告全部不採用。
export function trcParseNotice({ title, pub, text }) {
  const claims = new Map(), bad = new Set(), vague = new Set();
  let clear = false, date = null;
  const lines = norm(title + '\n' + text).split(/[\n。；;]/)
    .map(s => s.replace(/^(?:\([一二三四五六七八九十]+\)|[一二三四五六七八九十]+[、.．]|\d{1,2}[、.．](?!\d))+/, '')).filter(Boolean);
  if (lines.some(s => FIX.test(s)) && lines.some(s => s.includes('停駛'))) return { pub, claims: [], lifts: [], clear: true };
  for (const s of lines) {
    const nos = [...s.matchAll(/(\d{1,4})\)?次/g)].map(m => String(Number(m[1])));
    const r = parseSentence(s, pub, date);
    date = r && r.date;               // 沒寫日期的句子只沿用緊接在前面那句停駛的日期
    if (r) {
      for (const c of r.claims) {
        const key = c.date + '|' + c.no, old = claims.get(key);
        if (old && (old.from !== c.from || old.to !== c.to || old.dep !== c.dep)) bad.add(c.no);
        claims.set(key, { ...c, full: c.full || !!(old && old.full) });
      }
    } else if (RUNS.test(s) && nos.length) nos.forEach(n => bad.add(n));
    else if (RUNS_ALL.test(s) && !/預計|預估|除|其餘|部分|視/.test(s)) clear = true;
    else if (s.includes('停駛')) nos.forEach(n => vague.add(n));
  }
  const kept = [...claims.values()].filter(c => !bad.has(c.no));
  const has = new Set(kept.map(c => c.no));
  return { pub, claims: kept, lifts: [...new Set([...bad, ...vague])].filter(n => !has.has(n)), clear };
}

// 各則公告照發佈先後疊起來 → date 那天有效的停駛。
export function traCancelClaims(notices, date) {
  const out = new Map();
  for (const n of [...notices].sort((a, b) => a.pub - b.pub)) {
    if (n.clear) out.clear();
    for (const no of n.lifts) out.delete(no);
    for (const c of n.claims) if (c.date === date) out.set(c.no, c);
  }
  return [...out.values()];
}

export const traCancelKey = c => [c.date, c.no, c.from, c.dep, c.to, c.full ? 1 : 0].join('|');

// 跟官方當日班表（ODS TrainInfos 的一班）逐項核對。
// → { kind:'off'|'late', from, dep, cut, stas } 或 { kind:'no', why }。cut＝照開那一段的首站在 stas 的位置，cutDep＝它的表定開車分鐘。
export function traCancelMatch(c, info, nameOf) {
  const no = why => ({ kind: 'no', why });
  if (!info) return no('官方當日班表沒有這班');
  const stops = [...(info.TimeInfos || [])].sort((a, b) => a.Order - b.Order);
  const names = stops.map(s => norm(nameOf.get(String(s.Station)) || ''));
  const min = s => { const m = String(s && s.DEPTime).match(/^(\d\d):(\d\d)/); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
  if (names.length < 2) return no('班表站數不足');
  if (names[0] !== c.from) return no(`停駛區間不是從起站 ${names[0]} 開始`);
  if (min(stops[0]) !== c.dep) return no(`起站開車時刻對不上（班表 ${stops[0].DEPTime}）`);
  const stas = stops.map(s => String(s.Station)), last = names.length - 1;
  if (names[last] === c.to) return { kind: 'off', dep: c.dep, stas };
  if (c.full) return no(`寫全區間，但終點是 ${names[last]}`);
  const cut = names.indexOf(c.to);
  if (cut < 1 || cut > last - 1) return no(`${c.to} 不在這班車的停靠站`);
  return { kind: 'late', from: c.to, dep: c.dep, cut, cutDep: min(stops[cut]), stas };
}

// 官方即時資料說它開了沒。events＝這班車今天的觀測 [{ sta, t（epoch ms）}]，feedAt＝全線最新一筆觀測的時刻。
// → true＝照停駛處理。
//  - 停在起站不算開：停駛的車也可能一直掛在起站，狀態甚至是「已離站」（12/27 的 3127）。
//  - 開到起站以外（只停前半段的車：開進停駛的那一段）就以即時為準，不再藏。
//  - 過了開車時刻 15 分鐘，即時資料卻還停在開車後 10 分鐘以前：無從確認它沒開，不藏。
//    把沒開的車畫出來只是維持原樣；把有開的車藏掉，使用者無從察覺。
export function traCancelDecide(m, events, feedAt, date, now) {
  const at = min => Date.parse(date + 'T00:00:00+08:00') + min * 60e3;
  const known = new Set(m.stas), closed = new Set(m.stas.slice(1, m.cut));
  const seen = events.filter(e => e.t >= at(m.dep - 5));   // 更早的是昨晚跨午夜的同號車
  const ran = m.kind === 'off'
    ? seen.some(e => e.sta !== m.stas[0])
    : seen.some(e => closed.has(e.sta) || (!known.has(e.sta) && e.t < at(m.cutDep)));
  if (ran) return false;
  return now < at(m.dep + LIVE_WAIT_MIN) || feedAt >= at(m.dep + LIVE_GRACE_MIN);
}

// ── 官方逐站停駛標記 ──
// 車站看板 RunningStatus=2 只列「還沒到表定時刻」的站；官網車次查詢頁列整班每一站，拿來補齊已經過了時刻的那幾站。
export const TRC_TRAIN_URL = 'https://www.trc.com.tw/tra-tip-web/tip/tip001/tip112/querybytrainno';
export const fetchTrcTrain = (no, date) => fetchText(`${TRC_TRAIN_URL}?rideDate=${date.replace(/-/g, '/')}&trainNo=${no}`);

// 車次查詢頁 → 標「停駛」的站名；一站都認不得回 null。
export function trcParseTrain(html) {
  const off = [];
  let rows = 0;
  for (const [, tr] of String(html || '').matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const td = [...tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(m => norm(plain(m[1])).trim());
    if (td.length < 4 || !/^\d\d:\d\d$/.test(td[1]) || !/^\d\d:\d\d$/.test(td[2])) continue;
    rows++;
    if (td[3] === '停駛') off.push(td[0]);
  }
  return rows > 1 ? off : null;
}

// ODS 的一班 → 依序的 [{ sta, name, arr, dep }]（分鐘；跨午夜遞增）。
export function traStops(info, nameOf) {
  let prev = -1;
  const min = v => { const m = String(v).match(/^(\d\d):(\d\d)(?::(\d\d))?/); let t = m ? Number(m[1]) * 60 + Number(m[2]) + Number(m[3] || 0) / 60 : NaN; if (t < prev) t += 1440; prev = t; return t; };
  return [...((info && info.TimeInfos) || [])].sort((a, b) => a.Order - b.Order)
    .map(s => ({ sta: String(s.Station), name: nameOf.get(String(s.Station)) || '', arr: min(s.ARRTime), dep: min(s.DEPTime) }));
}

// 去掉停駛站後還有沒有照開的區段（連續兩站以上）。
export const traStillRuns = (stops, off) => stops.some((s, i) => i > 0 && !off.has(s.sta) && !off.has(stops[i - 1].sta));

// ── 官方當日班表比站上多出來的車（加開、改點）──
// ODS 只有停靠站；中間通過站從站上班表找「同樣從 A 走到 B」的車抄，挑最短的一條，時刻照距離分。
const EXTRA_DIFF_SEC = 60;   // 差不到一分鐘不算改點（補充班表只到分，官方到半分）
export function traExtraTrains(infos, sched, date, nameOf) {
  const day = ((sched.dates && sched.dates[date]) || []).map(i => sched.trains[i]), have = new Map(day.map(t => [t[0], t[2]]));
  if (!day.length) return [];
  const at = new Map(sched.stations.map((s, i) => [s[0], i]));
  const km = (a, b) => { const p = sched.stations[a], q = sched.stations[b]; return Math.hypot((p[1] - q[1]) * 110.6, (p[2] - q[2]) * 101.3); };
  const via = (a, b) => {
    let best = null;
    for (const [, , ss] of day) {
      const i = ss.findIndex(s => s[0] === a), j = i < 0 ? -1 : ss.findIndex((s, k) => k > i && s[0] === b);
      if (j < 0) continue;
      let len = 0; const mid = [];
      for (let k = i + 1; k <= j; k++) { len += km(ss[k - 1][0], ss[k][0]); if (k < j) mid.push([ss[k][0], len]); }
      if (!best || len < best.len) best = { len, mid };
    }
    return best;
  };
  const out = [];
  for (const [no, info] of infos) {
    const stops = traStops(info, nameOf).map(s => ({ i: at.get(s.name), arr: Math.round(s.arr * 60), dep: Math.round(s.dep * 60) }));
    const old = have.get(no), kept = old && old.filter(s => s[3]);
    // 站上那份可能刻意截短末段（跨夜同號車），只比得到的站
    if (kept && kept.length <= stops.length && kept.every((s, k) => s[0] === stops[k].i && Math.abs(s[1] - stops[k].arr) < EXTRA_DIFF_SEC && (k === kept.length - 1 || Math.abs(s[1] + s[2] - stops[k].dep) < EXTRA_DIFF_SEC))) continue;
    const twin = [...infos].find(([n, t]) => n !== no && t.CarClass === info.CarClass && have.has(n));
    if (stops.length < 2 || !twin || stops.some(s => s.i === undefined || !(s.dep >= s.arr))) continue;
    const row = (i, arr, dep, stop) => [...sched.stations[i], arr, dep, stop];
    const full = [];
    for (let k = 0; k < stops.length; k++) {
      if (k) {
        const a = stops[k - 1], b = stops[k], v = via(a.i, b.i);
        if (v) for (const [i, d] of v.mid) { const t = Math.round(a.dep + (b.arr - a.dep) * d / v.len); full.push(row(i, t, t, 0)); }
      }
      full.push(row(stops[k].i, stops[k].arr, stops[k].dep, 1));
    }
    out.push({ no, like: twin[0], stops: full });
  }
  return out;
}
