// 今日任務全站排名：跟 /api/drive-rank 說話、本機記住的東西。伺服器的規則與回應在 scripts/drive_rank.mjs。
// 本機一份 { preview 看得到還沒公開的, alone 只自己看, days: { 日期: { id 當天的隨機代號, rank, of, best, nth 第幾個開完（0 是不知道）, last 上一趟差幾秒, fixed 不會再變 } } }
const KEY = 'railisland.drive.rank', API = '/api/drive-rank', DAY = 864e5, KEEP = 7;
export const CREW = 20;                                    // 不到幾人開過就不說第幾名，跟伺服器一樣
const AGAIN = 30e3;                                        // 出發連不上，隔多久再送一次

let memo = { days: {} }, stuck = false, on = false, asked = null, begun = null;
const ears = new Set(), agreed = new Map();                 // agreed：日期 → 這一頁畫面上選的是不是「只自己看」

function read() {
  if (!stuck) try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.days && typeof x.days === 'object') memo = x; } catch { /* 讀不到或壞了就重新記 */ }
  return memo;
}
function write(change) {
  const x = read(), old = new Date(Date.now() - KEEP * DAY).toISOString().slice(0, 10);
  change(x);
  for (const date of Object.keys(x.days)) if (date < old) delete x.days[date];
  try { localStorage.setItem(KEY, JSON.stringify(x)); stuck = false; } catch { stuck = true; }   // 存不了就只記在這一頁
}
if (new URLSearchParams(globalThis.location?.search).get('rank') === 'preview') write((x) => { x.preview = true; });

async function call(query, ms, body) {
  try {
    const r = await fetch(API + query, { signal: AbortSignal.timeout(ms), ...(body && { method: 'POST', body: JSON.stringify(body) }) }), x = await r.json();
    return r.ok ? x : { error: x.error ?? 'net' };
  } catch { return { error: 'net' }; }
}
const code = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
/** 這一天的名次不會再變了：隔天凌晨 2 點之後 */
export const settled = (date) => Date.now() >= Date.parse(`${date}T02:00:00+08:00`) + DAY;
const keep = (date, { rank, of, best }) => Number.isInteger(rank) && write((x) => { Object.assign(x.days[date] ??= {}, { rank, of, best, ...(settled(date) && { fixed: true }) }); });

const tell = () => { for (const f of ears) f(); };

// 問開放了沒，順便更新今天和前幾天還會變的名次；只自己看就只問開放了沒，不帶代號。again：剛才問過是開著的，這次問不到不算關掉
async function query(today, again) {
  const { days, preview, alone } = read(), dates = [today, ...Object.keys(days).filter((d) => !alone && d < today && days[d].rank && !days[d].fixed)];
  const [now, ...past] = await Promise.all(dates.map((d) => call(`?date=${d}${!alone && days[d]?.id ? `&id=${days[d].id}` : ''}`, 4000)));
  on = now.on === true || now.preview === true && !!preview || again && on && !!now.error;
  if (on) [now, ...past].forEach((r, i) => keep(dates[i], r));
  tell();
}
/** 在背景問一次。最多等 4 秒，問不到就當沒開放 */
export const look = (today) => { asked = query(today); };
/** 上面那一次問完了沒 */
export const looked = () => asked;
export const onLook = (f) => ears.add(f);

export const visible = (task) => on && !!task?.ranked;
/** 某一天的名次；還沒開放、那天沒有名次、只自己看都回 null */
export const placeOn = (date) => { const d = on && !alone() && read().days[date]; return d?.rank ? d : null; };
export const alone = () => !!read().alone;
/** 畫面上說過會送出什麼、給過選擇的日子才算數。only：那時選著「只自己看」 */
export const agree = (date, only) => agreed.set(date, only);
/** 按了其中一格。改回算名次就再問一次，把名次補回來 */
export function choose(date, only) {
  agree(date, only);
  write((x) => { x.alone = only; });
  tell();
  if (!only) query(date, true);
}
/** 按了「出發」：以這一頁畫面上選的為準，別的分頁可能改過 */
export const commit = (date) => { if (on && agreed.has(date)) write((x) => { x.alone = agreed.get(date); }); };
export const joins = (date) => on && agreed.get(date) === false && !alone();

const missed = ({ error }) => error === 'net' || error === 'busy';
/** 真的開始走：伺服器記下出發時間。連不上就隔一會兒再送，直到收到或 stop() */
export function start(date) {
  write((x) => { (x.days[date] ??= {}).id ??= code(); });
  const { id } = read().days[date], trip = begun = {};
  trip.send = (ms) => trip.got = alone() ? Promise.resolve({ error: 'alone' }) : call('', ms, { act: 'start', date, id });
  const next = async () => { if (missed(await trip.send(20000)) && !trip.over) trip.timer = setTimeout(next, AGAIN); };
  next();
}
export function stop() {
  if (!begun) return;
  begun.over = true;
  clearTimeout(begun.timer);
}

/** 開完送出每一站差幾秒（0.01 秒的整數）；只自己看就不送，回 null。答案是伺服器算好的名次，多 nth 第幾個開完、better 比上一趟準多少；不行就是 { error: 'late' 截止了 | 'alone' 剛改成只自己看 | 'net' 其他 } */
export const finish = (date, gaps) => alone() ? null : send(date, gaps);
async function send(date, gaps) {
  const { id, last, nth } = read().days[date], mine = gaps.reduce((a, b) => a + b, 0), trip = begun;
  const count = (n) => nth === undefined && write((x) => { x.days[date].nth = n; });
  write((x) => { x.days[date].last = mine; });
  stop();
  let first = await trip.got;
  if (missed(first)) first = await trip.send(10000);       // 最後再試一次；這趟來不及，再開一次就算得到
  if (first.error || alone()) return { error: alone() ? 'alone' : first.error === 'late' ? 'late' : 'net' };
  count(0);                                                // 回應要是沒回來，就不知道是第幾個
  const r = await call('', 10000, { act: 'done', date, id, gaps });
  if (r.error !== 'net') count(r.error ? undefined : r.of);
  if (r.error) return { error: r.error === 'late' ? 'late' : 'net' };
  keep(date, r);
  tell();
  return { ...r, nth: read().days[date].nth, better: mine === r.best && last > mine ? last - mine : 0 };
}

/** 朋友連結帶的日期與秒數；亂填的回 null */
export function rival(q, today) {
  const date = q.get('daily'), gap = q.get('gap');
  return /^\d{4}-\d\d-\d\d$/.test(date) && date <= today && /^\d{1,4}$/.test(gap) && +gap <= 1200 ? { date, gap: +gap, old: date < today } : null;
}
