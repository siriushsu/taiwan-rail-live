// scripts/bounty_chips_core.mjs —— 點數規則的純函式（懸賞 v3：沿線 1 公里 1 點）。客端顯示與伺服器入帳共用這一份。
// 規則的數字全部讀 data/bounty_rules.json 的 chips 區塊（區塊名與鍵名沿用 v2，讓舊客端讀得下去；數字都是點數）。

export function taipeiDay(epochMs) {
  const d = new Date(epochMs + 8 * 3600e3);
  return d.toISOString().slice(0, 10);
}

// 一條線收下的里程（公尺）→ 整數公寸。里程是判定收下的點的沿線里程相減（伺服器存到 0.1 m），
// 兩個浮點相減會差一個尾數（12345.6 − 2345.6 ＝ 9999.999…），直接除 1000 再捨去會少一點；先換成整數公寸再算。
function lineDm(m) {
  const v = Math.round(Number(m) * 10);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

// 一趟合格錄程值幾點（還沒套每日上限）。
// trip: { verdict, durationSec, day: 'YYYY-MM-DD', lines: [{ key: 'tra_sched|南迴線', m: 98400 }, ...] }
//   lines：每條 ok 線收下的沿線里程（公尺），一條線一筆（同一條線前後各發的範圍由呼叫端先取聯集）。
// 點數＝Σ 各線公里數 × perKm × 偏遠倍率（那條線在 remoteLines）× 期間活動倍率（活動沒指定線、或指定了這條線），加總後捨去成整數。
// 合格門檻：verdict ok、durationSec ≥ minTripSec、各線里程加總 ≥ minTripMoveM（整趟停在一站不算）。
export function tripPoints(trip, chips) {
  if (!trip || trip.verdict !== 'ok') return 0;
  if (!(trip.durationSec >= chips.minTripSec)) return 0;
  let moveDm = 0, scaled = 0;
  for (const l of Array.isArray(trip.lines) ? trip.lines : []) {
    const dm = lineDm(l && l.m);
    if (!dm) continue;
    moveDm += dm;
    let mult = chips.remoteLines.includes(l.key) ? chips.remoteMultiplier : 1;
    for (const ev of chips.events || []) {
      if (trip.day < ev.from || trip.day > ev.to) continue;
      if (ev.lines && !ev.lines.includes(l.key)) continue;
      mult *= ev.multiplier;
    }
    scaled += dm * mult;
  }
  if (!(moveDm >= chips.minTripMoveM * 10)) return 0;
  // 公寸換公里是 ÷10000。倍率都是整數時全程整數運算；小數倍率的活動（例如 1.5）乘出來可能差一個尾數，加 1e-9 再捨去。
  return Math.floor(scaled * chips.perKm / 10000 + 1e-9);
}

// 每日上限：數的是加倍之後的點數，超過的部分不給。
export function applyDailyChipCap(pointsForTrip, pointsAlreadyToday, chips) {
  return Math.max(0, Math.min(pointsForTrip, chips.dailyChipCap - pointsAlreadyToday));
}

// 雲端搭乘：今天這次算不算。paidDays 是這個 actor 已入帳的雲端搭乘日期（YYYY-MM-DD）。算的話入帳 chips.cloud.points 點。
export function cloudRideCounts(ride, paidDays, chips) {
  if (!ride || !(ride.sec >= chips.cloud.minSec)) return false;
  const todayCount = paidDays.filter(d => d === ride.day).length;
  return todayCount < chips.cloud.dailyMax;
}

// 第 N 座（1 起算）要花多少點。超過價目表就沿用最後一格（價目表：第 1 座 200、之後每座 300）。
export function priceOfNth(n, chips) {
  const p = chips.prices;
  return p[Math.min(n, p.length) - 1];
}

// 能不能兌換某一座。unlocked 是已解鎖場景 id 陣列，balance 是目前點數。
export function canRedeem(sceneId, unlocked, balance, chips) {
  if (!chips.scenes.includes(sceneId)) return { ok: false, why: 'unknown_scene' };
  if (unlocked.includes(sceneId)) return { ok: false, why: 'already' };
  const cost = priceOfNth(unlocked.length + 1, chips);
  if (balance < cost) return { ok: false, why: 'not_enough', cost };
  return { ok: true, cost };
}

// 兌換車款的價目表是 chips.items（{兌換品 id: 點數}）：每款固定價，不看兌換順序，跟場景的價目表分開算。
// 沒有 items＝還沒開放任何車款（上線開關就是規則檔）。id 不合格式、價格不是正整數的那一款當成沒列，回 null。
// id 不含 '|'：帳本列的 id＝item|<兌換品>|<ref>，前後綴要切得出來。
// 前綴：train:<車款>（車款）、outfit:<換裝>（2026-12-09 起：聖誕換裝，某系統全部列車或全部車站，一樣永久、一樣寫進 garage_items）。
export const GARAGE_ITEM_ID_RE = /^(train|outfit):[a-z0-9_-]{1,40}$/;
// 集章的獎勵（pick 自選、give 送）只能是車款：換裝不送也不給挑（點數照價買）；錢包回應裡換裝也不在 items（見 worker.js walletItemsView）。
export const TRAIN_ITEM_ID_RE = /^train:[a-z0-9_-]{1,40}$/;
export function itemPrice(itemId, chips) {
  const items = chips && chips.items;
  if (typeof itemId !== 'string' || !GARAGE_ITEM_ID_RE.test(itemId) || !items || typeof items !== 'object' || !Object.hasOwn(items, itemId)) return null;
  const p = items[itemId];
  return Number.isInteger(p) && p > 0 ? p : null;
}

// 能不能兌換某一款。owned 是已換到的兌換品 id 陣列，balance 是目前點數。
export function canCollect(itemId, owned, balance, chips) {
  const cost = itemPrice(itemId, chips);
  if (cost == null) return { ok: false, why: 'unknown_item' };
  if (owned.includes(itemId)) return { ok: false, why: 'already' };
  if (balance < cost) return { ok: false, why: 'not_enough', cost };
  return { ok: true, cost };
}

// ── 搭乘集章（2026-11-19 定案，規格 native 主樹 build/ride-stamps-1119/搭乘集章-提案.html）──────────────
// 規則在 chips.stamps：{ cars: [{ id, sys, match? }], sets: [{ id, cars: [章 id…], reward?: 'pick' }], names: {…} }。
//   ・cars 依序比對，第一個命中的就是這一趟的章：sys 要相同；有 match 的再拿班表的車種名（台鐵 carName，例如「自強(3000障)」）
//     當正規式比對，沒有 match＝這個系統每一班都算（高鐵全是 700T）。都沒命中＝這一趟不蓋章（專車、觀光列車）。
//   ・章對照放在讀的那一端（伺服器只存每一趟的系統、車次、車種名）：規則檔改了對照，舊趟次照新對照重算。
// 沒有 chips.stamps＝功能關著（上線開關就是規則檔，同 chips.items）。
export const STAMP_ID_RE = /^[a-z0-9_-]{1,40}$/;
const stampReMem = new Map();
function stampRe(src) {
  if (!stampReMem.has(src)) {
    let re = null;
    try { re = new RegExp(src); } catch (e) { re = null; }
    stampReMem.set(src, re);
  }
  return stampReMem.get(src);
}
export function stampsOn(chips) {
  const s = chips && chips.stamps;
  return !!s && Array.isArray(s.cars) && Array.isArray(s.sets);
}
// 一趟（sys、班表車種名）蓋哪個章；不蓋回 null。match 寫壞（不是合法正規式）的那一條當成沒列。
export function stampOfRide(sys, car, chips) {
  if (!stampsOn(chips)) return null;
  for (const c of chips.stamps.cars) {
    if (!c || !STAMP_ID_RE.test(String(c.id)) || c.sys !== sys) continue;
    if (c.match == null) return c.id;
    const re = stampRe(String(c.match));
    if (re && re.test(String(car == null ? '' : car))) return c.id;
  }
  return null;
}
// 路線章（2026-12-08）：chips.stamps.lines＝[{ id, sys, line }]。這一趟判定 ok 的每一條線（ride_log.lines，逗號分隔的線 id）
// 對到哪幾個就蓋哪幾個，跟車種章並存（車種章一趟只蓋第一個命中的，路線章可以一趟蓋好幾個：直通車跨兩條支線兩個都算）。
// lines 可以是逗號字串或陣列；'-'（回補時查不到）與空字串都是沒有線。id 不合格式、sys 不同、line 不是字串的那一條當成沒列。
export function lineStampsOfRide(sys, lines, chips) {
  if (!stampsOn(chips) || !Array.isArray(chips.stamps.lines)) return [];
  const have = new Set((Array.isArray(lines) ? lines : String(lines == null ? '' : lines).split(',')).map(x => String(x).trim()).filter(x => x && x !== '-'));
  if (!have.size) return [];
  const out = [];
  for (const l of chips.stamps.lines) {
    if (!l || !STAMP_ID_RE.test(String(l.id)) || l.sys !== sys || typeof l.line !== 'string') continue;
    if (have.has(l.line) && !out.includes(l.id)) out.push(l.id);
  }
  return out;
}
// 錢包裡的章：rides 是這個人的搭乘紀錄 [{ trip_date, train_no, sys, car, lines? }]（伺服器依乘車日、車次排好）。
// 回 [{ id, n, first: { day, train } }]，照規則檔 cars 的順序、再接 lines 的順序，只列蓋到的；first 是最早的那一趟。
export function stampsView(rides, chips) {
  if (!stampsOn(chips)) return [];
  const got = new Map();
  const add = (id, r) => {
    const s = got.get(id);
    if (s) s.n += 1;
    else got.set(id, { id, n: 1, first: { day: String(r.trip_date), train: String(r.train_no) } });
  };
  for (const r of rides || []) {
    const id = stampOfRide(r.sys, r.car, chips);
    if (id) add(id, r);
    for (const lid of lineStampsOfRide(r.sys, r.lines, chips)) add(lid, r);
  }
  const order = [...new Set([...chips.stamps.cars, ...(Array.isArray(chips.stamps.lines) ? chips.stamps.lines : [])].map(c => c && c.id))];
  return order.filter(id => got.has(id)).map(id => got.get(id));
}
// 能不能領一組的獎勵車。view 是 stampsView 的結果，claimed 是已領過的組 id，owned 是已有的兌換品 id。
// 兩種獎勵：
//   ・reward 'pick'：從 chips.items 現在有列價格的車款裡挑（itemPrice 不是 null）、還沒有；有給 today 時還要在開賣期間內（saleCheck）。
//   ・reward 'give'（2026-12-08）：蓋滿送 set.item 那一款，不能換別款、不必在價目表（限定車點數買不到）。itemId 空字串＝用 set.item。
// 回 { ok:true }，或 { ok:false, why, … }（give 的組實際給哪一款，呼叫端自己讀 set.item）。
export function canClaimSet(setId, itemId, view, claimed, owned, chips, today) {
  const set = stampsOn(chips) ? chips.stamps.sets.find(s => s && s.id === setId && STAMP_ID_RE.test(String(s.id))) : null;
  if (!set) return { ok: false, why: 'unknown_set' };
  if (set.reward !== 'pick' && set.reward !== 'give') return { ok: false, why: 'no_reward' };
  const have = new Set((view || []).map(s => s.id));
  if (!(Array.isArray(set.cars) && set.cars.length && set.cars.every(id => have.has(id)))) return { ok: false, why: 'incomplete' };
  if ((claimed || []).includes(setId)) return { ok: false, why: 'claimed' };
  if (set.reward === 'give') {
    const give = typeof set.item === 'string' && TRAIN_ITEM_ID_RE.test(set.item) ? set.item : null;
    if (!give || (itemId && itemId !== give)) return { ok: false, why: 'unknown_item' };
    if ((owned || []).includes(give)) return { ok: false, why: 'already' };
    return { ok: true };
  }
  if (!TRAIN_ITEM_ID_RE.test(String(itemId)) || itemPrice(itemId, chips) == null) return { ok: false, why: 'unknown_item' };
  if ((owned || []).includes(itemId)) return { ok: false, why: 'already' };
  if (today) {
    const block = saleCheck(itemId, chips, today, [...have]);
    if (block) return { ok: false, ...block };
  }
  return { ok: true };
}

// ── 兌換品開賣期間（2026-12-08）──────────────────────────────────────────────
// 規則在 chips.sale：{ <兌換品 id>: { from?: 'YYYY-MM-DD', to?: 'YYYY-MM-DD', needStamps?: [章 id…] } }，鍵是場景 id、train:<id> 或 outfit:<id>。
// 沒列在 sale 的兌換品不受限。from／to 是台北日期、含頭含尾，可以只寫一邊。needStamps：要先蓋到這些章（每個至少一次）。
// 寫壞的那一項（不是物件、日期不是 YYYY-MM-DD、needStamps 不是章 id 陣列）一律當成「不開賣」：寧可擋，也不放出沒設好的限定品。
// 已經換到的不在這裡判（呼叫端先判 already）：期間外已換到的永遠保留。
const SALE_DAY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export function saleRule(id, chips) {
  const all = chips && chips.sale;
  if (!all || typeof all !== 'object' || Array.isArray(all) || !Object.hasOwn(all, id)) return null;
  const r = all[id];
  const bad = { from: null, to: null, needStamps: [], broken: true };
  if (!r || typeof r !== 'object' || Array.isArray(r)) return bad;
  for (const k of ['from', 'to']) if (r[k] != null && !(typeof r[k] === 'string' && SALE_DAY_RE.test(r[k]))) return bad;
  if (r.needStamps != null && !(Array.isArray(r.needStamps) && r.needStamps.every(x => typeof x === 'string' && STAMP_ID_RE.test(x)))) return bad;
  return { from: r.from || null, to: r.to || null, needStamps: r.needStamps ? [...r.needStamps] : [], broken: false };
}
// 能不能在 today（台北 YYYY-MM-DD）換 id：回 null＝可以；不行回 { why:'not_on_sale', from, to } 或 { why:'stamp_required', stamps:[還缺的章] }。
// haveStamps：這個人蓋到的章 id（stampsView 的 id）。
export function saleCheck(id, chips, today, haveStamps) {
  const r = saleRule(id, chips);
  if (!r) return null;
  if (r.broken || (r.from && today < r.from) || (r.to && today > r.to)) return { why: 'not_on_sale', from: r.from, to: r.to };
  const have = new Set(haveStamps || []);
  const miss = r.needStamps.filter(s => !have.has(s));
  return miss.length ? { why: 'stamp_required', stamps: miss } : null;
}
// 錢包的 sale 欄：{ <id>: { from, to, needStamps, open, stampsOk } }。open＝today 在期間內（寫壞的一律 false）。
export function saleView(chips, today, haveStamps) {
  const all = chips && chips.sale;
  if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
  const have = new Set(haveStamps || []), out = {};
  for (const id of Object.keys(all)) {
    const r = saleRule(id, chips);
    out[id] = { from: r.from, to: r.to, needStamps: r.needStamps,
      open: !r.broken && !(r.from && today < r.from) && !(r.to && today > r.to), stampsOk: r.needStamps.every(s => have.has(s)) };
  }
  return out;
}

// ── 用點數換的島民證（2026-12-08，pass:7d）───────────────────────────────────
// 規則在 chips.passItems：{ 'pass:7d': { points, days, perMonth } }，三個都要是正整數，否則那一項當成沒列（回 null）。
export const PASS_ITEM_ID_RE = /^pass:[a-z0-9_-]{1,40}$/;
export function passItemRule(id, chips) {
  const all = chips && chips.passItems;
  if (typeof id !== 'string' || !PASS_ITEM_ID_RE.test(id) || !all || typeof all !== 'object' || Array.isArray(all) || !Object.hasOwn(all, id)) return null;
  const r = all[id];
  if (!r || ![r.points, r.days, r.perMonth].every(n => Number.isInteger(n) && n > 0)) return null;
  return { points: r.points, days: r.days, perMonth: r.perMonth };
}

// ── 島民許願（2026-12-08）──────────────────────────────────────────────────
// 規則在 chips.wish：{ votePoints, maxVotes, rounds: [{ id, from, to?, cands: [候選 id…], winner?, launch? }], names }。
// 候選 id：scene:<id> 或 train:<id>。整份不合格（數字不是正整數、沒有期、期的欄位寫壞）就回 null＝功能關著。
// 期與期的格式（主線伺服器複審 C，2026-12-08 晚）：to 不早於 from；有 winner 就一定要有 to（開票＝截止）；
//   不是最後一期就一定要有 to，而且下一期的 from 要在它的 to 之後（不然下一期永遠開不了、或兩期同時開著）。
//   正式規則檔過不了這裡，verify_bounty_redeem2.mjs B7a 就紅（出貨前擋下）。
export const WISH_ROUND_ID_RE = /^[a-z0-9_-]{1,40}$/;
export const WISH_CAND_ID_RE = /^(scene|train):[a-z0-9_-]{1,40}$/;
export function wishRule(chips) {
  const w = chips && chips.wish;
  if (!w || typeof w !== 'object' || !Number.isInteger(w.votePoints) || w.votePoints <= 0 || !Number.isInteger(w.maxVotes) || w.maxVotes <= 0) return null;
  if (!Array.isArray(w.rounds) || !w.rounds.length) return null;
  const rounds = [];
  for (const r of w.rounds) {
    if (!r || !WISH_ROUND_ID_RE.test(String(r.id)) || !(typeof r.from === 'string' && SALE_DAY_RE.test(r.from))) return null;
    if (r.to != null && !(typeof r.to === 'string' && SALE_DAY_RE.test(r.to))) return null;
    if (!Array.isArray(r.cands) || !r.cands.length || !r.cands.every(c => typeof c === 'string' && WISH_CAND_ID_RE.test(c))) return null;
    if (r.winner != null && !r.cands.includes(r.winner)) return null;
    if (r.to != null && r.to < r.from) return null;
    if (r.winner != null && r.to == null) return null;
    const prev = rounds[rounds.length - 1];
    if (prev && (!prev.to || prev.to >= r.from)) return null;
    if (r.launch != null && !(typeof r.launch === 'string' && SALE_DAY_RE.test(r.launch))) return null;
    if (rounds.some(x => x.id === r.id)) return null;
    rounds.push({ id: r.id, from: r.from, to: r.to || null, cands: [...r.cands], winner: r.winner || null, launch: r.launch || null });
  }
  return { votePoints: w.votePoints, maxVotes: w.maxVotes, rounds };
}
// 目前那一期（today 台北 YYYY-MM-DD）：today 在期間內的那一期；都不在就取 from ≤ today 的最後一期（看結果）；再沒有就取最早一期（還沒開跑）。
// 回 { idx, round, open }。open：在期間內、而且還沒開票（有 winner 的那一期一律截止，to 還沒到也一樣，主線伺服器複審 C）。
export function wishRoundAt(rule, today) {
  if (!rule) return null;
  const inWin = r => today >= r.from && (!r.to || today <= r.to);
  let idx = rule.rounds.findIndex(inWin);
  if (idx < 0) {
    for (let i = 0; i < rule.rounds.length; i++) if (rule.rounds[i].from <= today) idx = i;
  }
  if (idx < 0) idx = 0;
  return { idx, round: rule.rounds[idx], open: inWin(rule.rounds[idx]) && !rule.rounds[idx].winner };
}
// 某一期每個候選的票數。rows：[{ round, cand, n }]（同一期同一候選可以多列，例如逐人或逐筆）。
// 沒選上的票留到下一期：候選 c 在第 idx 期的票數＝round 落在「c 上一次被選上的那一期之後」到第 idx 期（含）的所有票；規則檔沒有的期不算。
export function wishTally(rule, idx, rows) {
  const at = new Map(rule.rounds.map((r, i) => [r.id, i]));
  const out = new Map(rule.rounds[idx].cands.map(c => [c, 0]));
  for (const c of out.keys()) {
    let lastWin = -1;
    for (let j = 0; j < idx; j++) if (rule.rounds[j].winner === c) lastWin = j;
    let n = 0;
    for (const r of rows || []) {
      const i = at.get(String(r.round));
      if (r.cand === c && i != null && i > lastWin && i <= idx) n += Number(r.n) || 0;
    }
    out.set(c, n);
  }
  return out;
}
