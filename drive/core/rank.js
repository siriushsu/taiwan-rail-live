// 兩個排行榜（今日任務、本週挑戰）：跟 /api/drive-rank 說話、本機記住的東西。伺服器的規則與回應在 scripts/drive_rank.mjs，榜的名字與成績換算在 weekly.js。
// 本機一份 { preview 看得到還沒公開的, alone 只自己看, tag 榜上的代號, days: { 榜: { id 這個榜的隨機字串, rank, of, best, nth 第幾個開完（0 是不知道）, last 上一趟的成績, own 這台裝置最好的一次, fixed 不會再變, paid 領過幾點 } } }
import CREWS from '../data/crews.js';
import { account, listen, token } from './account.js';
import { boardsOf, endOf, isWeek, later, monday, payday, prize } from './weekly.js';

const KEY = 'railisland.drive.rank', API = '/api/drive-rank', DAY = 864e5, KEEP = 7, KEEP_WEEK = 34;
const AGAIN = 30e3;                                        // 出發連不上，隔多久再送一次
const TICK = 5;                                            // 行車記錄：遊戲裡每幾秒記一次離起點多遠

let memo = { days: {} }, stuck = false, on = false, asked = null, begun = null, day = null;
const ears = new Set(), agreed = new Map();                 // agreed：榜 → 這一頁畫面上選的是不是「只自己看」

function read() {
  if (!stuck) try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.days && typeof x.days === 'object') memo = x; } catch { /* 讀不到或壞了就重新記 */ }
  return memo;
}
function write(change) {
  const x = read(), old = (days) => new Date(Date.now() - days * DAY).toISOString().slice(0, 10);
  change(x);
  for (const board of Object.keys(x.days)) if (isWeek(board) ? board.slice(1) < old(KEEP_WEEK) : board < old(KEEP)) delete x.days[board];
  try { localStorage.setItem(KEY, JSON.stringify(x)); stuck = false; } catch { stuck = true; }   // 存不了就只記在這一頁
}
if (new URLSearchParams(globalThis.location?.search).get('rank') === 'preview') write((x) => { x.preview = true; });

async function call(query, ms, body, token) {
  try {
    const r = await fetch(API + query, { signal: AbortSignal.timeout(ms), ...(body && { method: 'POST', body: JSON.stringify(body) }), ...(token && { headers: { Authorization: `Bearer ${token}` } }) }), x = await r.json();
    return r.ok ? x : { error: x.error ?? 'net' };
  } catch { return { error: 'net' }; }
}
const code = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
/** 這個榜的名次不會再變了：換題後的凌晨 2 點 */
export const settled = (board) => Date.now() >= Date.parse(`${endOf(board)}T02:00:00+08:00`);
const keep = (board, { rank, of, best }) => Number.isInteger(rank) && write((x) => { Object.assign(x.days[board] ??= {}, { rank, of, best, ...(settled(board) && { fixed: true }) }); });

const tell = () => { for (const f of ears) f(); };

// ── 代號 ──
const dice = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
/** 隨機抽一個，還沒記下來 */
export const draw = () => dice(CREWS.length) * 1000 + 1 + dice(999);
/** 我在榜上的代號；第一次問的時候抽一個 */
export function tag() { if (!Number.isInteger(read().tag)) write((x) => { x.tag = draw(); }); return read().tag; }
/** 換成 now；還沒截止的榜上也跟著換 */
export function rename(now) {
  write((x) => { x.tag = now; });
  for (const [board, d] of Object.entries(read().days)) if (d.rank && !d.fixed) call('', 10000, { act: 'name', board, id: d.id, tag: now });
  tell();
}

// 問開放了沒，順便更新今天、這週和之前還會變的名次；只自己看就只問開放了沒，不帶代號。again：剛才問過是開著的，這次問不到不算關掉
async function query(today, again) {
  const { days, preview, alone } = read(), current = [today, ...boardsOf(monday(today))], boards = [...current, ...Object.keys(days).filter((d) => !alone && !current.includes(d) && days[d].rank && !days[d].fixed)];
  const all = await Promise.all(boards.map((d) => call(`?board=${d}${!alone && days[d]?.id ? `&id=${days[d].id}` : ''}`, 4000))), [now] = all;
  on = now.on === true || now.preview === true && !!preview || again && on && !!now.error;
  if (on) all.forEach((r, i) => keep(boards[i], r));
  tell();
  hold();
}
/** 在背景問一次。最多等 4 秒，問不到就當沒開放 */
export const look = (today) => { asked = query(day = today); };
/** 上面那一次問完了沒 */
export const looked = () => asked;
export const onLook = (f) => ears.add(f);
export const open = () => on;
/** 榜單 { rows, of, rank }；連不上回 { error } */
export async function table(board) {
  const { days } = read(), r = await call(`?board=${board}&rows=1${!alone() && days[board]?.id ? `&id=${days[board].id}` : ''}`, 8000);
  if (!r.error) { keep(board, r); tell(); }
  return r;
}

export const visible = (task) => on && !!task?.ranked;
/** 某個榜的名次；還沒開放、那一期沒有名次、只自己看都回 null */
export const placeOn = (board) => { const d = on && !alone() && read().days[board]; return d?.rank ? d : null; };
/** 這台裝置在這個榜的題目上最好的一次，只自己看也記；沒開過是 null */
export const ownOn = (board) => read().days[board]?.own ?? null;
export const alone = () => !!read().alone;
/** 畫面上說過會送出什麼、給過選擇的才算數。only：那時選著「只自己看」 */
export const agree = (board, only) => agreed.set(board, only);
/** 按了其中一格。改回算名次就再問一次，把名次補回來 */
export function choose(board, only) {
  agree(board, only);
  write((x) => { x.alone = only; });
  tell();
  if (!only) query(day, true);
}
/** 按了「出發」：以這一頁畫面上選的為準，別的分頁可能改過 */
export const commit = (board) => { if (on && agreed.has(board)) write((x) => { x.alone = agreed.get(board); }); };
export const joins = (board) => on && agreed.get(board) === false && !alone();

const missed = ({ error }) => error === 'net' || error === 'busy';
/** 真的開始走：伺服器記下出發時間。連不上就隔一會兒再送，直到收到或 stop()。from：中斷後接著開，log() 存下來的行車記錄；伺服器認得這一趟，不會重記出發時間 */
export function start(board, from) {
  write((x) => { (x.days[board] ??= {}).id ??= code(); });
  const { id } = read().days[board], trip = begun = { log: [], m: 0, ...from };
  trip.send = (ms) => trip.got = alone() ? Promise.resolve({ error: 'alone' }) : call('', ms, { act: 'start', board, id, tag: tag() });
  const next = async () => { if (missed(await trip.send(20000)) && !trip.over) trip.timer = setTimeout(next, AGAIN); };
  next();
}
export function stop() {
  if (!begun) return;
  begun.over = true;
  clearTimeout(begun.timer);
}
/** 到目前為止的行車記錄 */
export const log = () => { const { log, m, m0, due } = begun; return { log, m, m0, due }; };
/** 每格一次：記下行車記錄 */
export function trace({ t, m }) {
  const trip = begun;
  if (!trip || trip.over) return;
  trip.m0 ??= m;
  trip.due ??= t;
  trip.m = Math.round(m - trip.m0);
  while (t >= trip.due) { trip.log.push(trip.m); trip.due += TICK; }
}

/** 這一趟的成績記在這台裝置上，不管算不算名次 */
export const note = (board, score) => write((x) => { const d = x.days[board] ??= {}; d.own = Math.min(d.own ?? score, score); });
/** 開完送出成績：run 是 { gaps 每一站差幾秒（0.01 秒的整數）} 或 { far, pass }，mine 是換算過的分數。只自己看就不送，回 null。答案是伺服器算好的名次，多 nth 第幾個開完、better 比上一趟進步多少；不行就是 { error: 'late' 截止了 | 'alone' 剛改成只自己看 | 'odd' 行車記錄對不上 | 'net' 其他 } */
export const finish = (board, run, mine) => alone() ? null : send(board, run, mine);
async function send(board, run, mine) {
  const { id, last, nth } = read().days[board], trip = begun;
  const count = (n) => nth === undefined && write((x) => { x.days[board].nth = n; });
  write((x) => { x.days[board].last = mine; });
  stop();
  let first = await trip.got;
  if (missed(first)) first = await trip.send(10000);       // 最後再試一次；這趟來不及，再開一次就算得到
  if (first.error || alone()) return { error: alone() ? 'alone' : first.error === 'late' ? 'late' : 'net' };
  count(0);                                                // 回應要是沒回來，就不知道是第幾個
  const r = await call('', 10000, { act: 'done', board, id, tag: tag(), ...run, log: [...trip.log, trip.m] });
  if (r.error !== 'net') count(r.error ? undefined : r.of);
  if (r.error) return { error: /^(late|odd)$/.test(r.error) ? r.error : 'net' };
  keep(board, r);
  tell();
  if (prize(board, r.rank)) hold();
  return { ...r, nth: read().days[board].nth, better: mine === r.best && last > mine ? last - mine : 0 };
}

// ── 前十名先登入：成績記在帳號底下，換手機、清掉瀏覽器資料也領得到 ──
let who = null, line = Promise.resolve();
const state = new Map();                                    // 這個帳號問到的：榜 → 'yes' 記住了 | 'other' 記在別的帳號 | 'fail' 沒記成
/** 這個榜的名次現在有沒有點數、還沒到領的時候：{ rank } 或 null */
export const winning = (board) => { const d = placeOn(board); return d?.id && d.best > 0 && !('paid' in d) && prize(board, d.rank) && Date.now() < payday(board) ? d : null; };
/** 沒有登入是 null，還沒問到是 'busy' */
export const held = (board) => (account.user ? state.get(board) ?? 'busy' : null);
const hold = () => line = line.then(async () => {
  const uid = account.user?.uid, list = alone() ? [] : Object.entries(read().days).filter(([board, d]) => d.id && d.best > 0 && !('paid' in d) && prize(board, d.rank)).map(([board, d]) => [board, d.id]);
  if (!on || !uid || !list.length && !prize(boardsOf(later(monday(day), -1))[0] ?? '', 1)) return;   // 上週還沒有送點數，別台裝置也不會有得領
  const r = await token().then((pass) => call('', 15000, { act: 'keep', held: list }, pass), () => ({ error: 'net' }));
  if (account.user?.uid !== uid) return;
  for (const [board] of list) if (!r.error || state.get(board) !== 'yes') state.set(board, r.error ? 'fail' : r.kept.includes(board) ? 'yes' : 'other');
  if (!r.error) write(({ days }) => {
    for (const board of r.paid) if (days[board] && !('paid' in days[board])) days[board].paid = 0;
    for (const { board, id, rank, of, best } of r.due) if (!('paid' in (days[board] ??= {}))) Object.assign(days[board], { id, rank, of, best, fixed: true });
  });
  tell();
}).catch((e) => console.warn('rank', e));
listen(() => {
  const uid = account.user?.uid ?? null;
  if (uid === who) return;
  who = uid;
  state.clear();
  tell();
  hold();
});
/** 從別的 App 的瀏覽器帶成績出來：網址上 keep= 的內容 */
export const parcel = (board) => `${board}.${read().days[board].id}`;
/** 接住帶過來的成績，這裡原本的比較好就不換。回傳是哪個榜，看不懂就 null */
export async function adopt(text) {
  const [, board, id] = /^(w\d{4}-\d\d-\d\d)\.([\w-]{20,24})$/.exec(text) ?? [];
  if (!board) return null;
  const r = await call(`?board=${board}&id=${id}`, 8000), old = read().days[board];
  if (old?.id !== id && !(old?.best > 0 && old.best <= (r.best || Infinity))) {   // best 是 0：出發過，還沒開完
    write((x) => { const d = x.days[board] = { ...old, id }; delete d.paid; if (r.best) d.own = Math.min(d.own ?? r.best, r.best); });
    if (!r.error) keep(board, r);
  }
  tell();
  hold();
  return board;
}

/** 有點數還沒領的榜：[{ board, rank, points }] */
export const owed = () => (on ? Object.entries(read().days) : []).filter(([board, d]) => d.fixed && d.best > 0 && !('paid' in d) && prize(board, d.rank) && Date.now() >= payday(board)).map(([board, { rank }]) => ({ board, rank, points: prize(board, rank) }));
/** 領那個榜的點數，token 是登入的憑證；got 在畫面重畫之前先收到領了幾點。回 { ok, points, rank } 或 { error } */
export async function claim(board, token, got) {
  const r = await call('', 15000, { act: 'claim', board, id: read().days[board].id }, token);
  if (r.ok) got(r.points);
  if (r.ok || /^(taken|none)$/.test(r.error)) { write((x) => { x.days[board].paid = r.points ?? 0; }); tell(); }
  return r;
}

/** 朋友連結帶的日期與秒數；亂填的回 null */
export function rival(q, today) {
  const date = q.get('daily'), gap = q.get('gap');
  return /^\d{4}-\d\d-\d\d$/.test(date) && date <= today && /^\d{1,4}$/.test(gap) && +gap <= 1200 ? { date, gap: +gap, old: date < today } : null;
}
