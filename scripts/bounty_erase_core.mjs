// 刪掉一個人的指定錄程：哪些列、照什麼順序。App 的「搭乘紀錄」（worker.js 的 /api/bounty-erase）跟
// 收到來信時用的工具（scripts/erase_rides.mjs）共用這一份，兩邊刪的範圍才會一樣。只組 SQL，不連任何資料庫。
//
// 刪掉的：逐秒軌跡與判定（bounty_samples）、搭乘章（ride_log）、判定出錯記錄、當天的即時位置，以及只有這幾趟走過的路段貢獻。
// 點數帳本不刪列（刪了點數會少）：把車次與入帳時間拿掉，改成不記名的調整列，餘額不變。
// 還收得到上傳的日期（最近 7 天）另外兩件事，過了就由 sweepSteps 清掉：
//   · 留一個記號（kv_blobs，鍵是雜湊，看不出是誰、哪一班），手機裡還沒傳完的那幾批才不會把刪掉的趟又傳回來，也不能刪了重傳、再領一次點數；
//   · 不記名的點數列先留著日期，當天的點數上限才算得對。
// 用上了才刪：還沒判定、或還沒跟時刻表對過的趟先不刪（waitingOf，每天凌晨處理，通常隔天早上就能刪）；
// 刪之前先留下校正站間曲線用得到的部分（KEEP）：台鐵、判定合格、對得上時刻表的趟，只留車次、里程、速度與「從第一點起算」的秒數，
// 沒有身分、日期與時刻，鍵是亂數，之後認不出是誰的，也就沒辦法再個別刪除。其他趟不留。
export const ERASED_PREFIX = 'bounty_erased|';

const KEPT = 'bounty_kept|';
const A = 'actor IN (SELECT value FROM json_each(?1))';
const inTrips = p => `${p}trip_date || '|' || ${p}train_no || '|' || ${p}sys IN (SELECT value FROM json_each(?2))`, IN = inTrips('');
const SAMPLES = 'bounty_samples INDEXED BY idx_samples_trip', RIDES = 'ride_log INDEXED BY sqlite_autoindex_ride_log_1';
const CHIPS = 'chip_ledger INDEXED BY idx_chip_ledger_actor_day', CONTRIB = 'bounty_seg_contrib INDEXED BY idx_seg_contrib_actor';
// 帳本裡跟「某一趟」有關的列：錄程與補差額（trip）、人工重判、誤點加成、通行證加成。鍵裡是「|乘車日|車次」，後面可能還有東西。
const LEDGER = `${A} AND (kind='trip' OR (kind='adjust' AND (substr(ref,1,8)='rejudge|' OR substr(ref,1,5) IN ('late|','plus|'))))`;
const LEDGER_IN = `${LEDGER} AND EXISTS (SELECT 1 FROM json_each(?2) t WHERE instr(ref || '|', '|' || t.value || '|') > 0)`;
const SEGS = where => `SELECT json_extract(j.value,'$.key') FROM bounty_samples s INDEXED BY idx_samples_trip, json_each(s.segs) j WHERE ${where} AND json_extract(j.value,'$.key') IS NOT NULL`;
const HERE = SEGS(`${A} AND ${IN}`), REST = SEGS(`${A} AND NOT (${IN}) AND verdict='ok'`);
const CROWD = "(trip_date, train_no, rider) IN (SELECT json_extract(value,'$[0]'), json_extract(value,'$[1]'), json_extract(value,'$[2]') FROM json_each(?1))";
const STRIKE = 'k IN (SELECT value FROM json_each(?1))', RND = 'lower(hex(randomblob(12)))';

const KEEP = `INSERT INTO kv_blobs (k, v, updated) WITH p AS (SELECT s.actor AS a, s.trip_date AS dt, s.train_no AS tr, s.ln_id AS ln,` +
  ` json_extract(j.value,'$.t') AS t, json_extract(j.value,'$.d') AS d, json_extract(j.value,'$.v') AS v` +
  ` FROM bounty_samples s INDEXED BY idx_samples_trip, json_each(CASE WHEN json_valid(s.payload) THEN s.payload ELSE '[]' END) j` +
  ` WHERE s.${A} AND ${inTrips('s.')} AND s.sys='tra_sched' AND s.verdict='ok' AND s.usable=1 AND j.type='object'),` +
  ` z AS (SELECT *, MIN(t) OVER (PARTITION BY a, dt, tr) AS t0 FROM p),` +
  ` l AS (SELECT a, dt, tr, ln, json_group_array(json_array(round(t - t0, 2), d, v)) AS pts FROM z GROUP BY 1,2,3,4)` +
  ` SELECT '${KEPT}' || ${RND}, json_object('train', tr, 'lines', json_group_object(ln, json(pts))), NULL FROM l GROUP BY a, dt, tr HAVING SUM(length(pts)) < 1900000`;   // 一列上限 2 MB（D1），超過就不留，不能害人刪不掉
export const KEPT_SQL = `SELECT k, v FROM kv_blobs WHERE k > ?1 AND k < '${KEPT.replace('|', '}')}' ORDER BY k LIMIT 100`;   // 第一頁的 ?1 給 KEPT_FROM，之後給上一頁最後的 k
export const KEPT_FROM = KEPT;
// 留下的那幾列 → build_gps_runs.mjs 的列。不知道是誰，乘客數合計只算一位。
export const keptRows = blobs => blobs.flatMap(b => { const o = JSON.parse(b.v); return Object.entries(o.lines).map(([ln, pts]) =>
  ({ rider: '不記名', day: '', trip: b.k.slice(KEPT.length), train: String(o.train), ln, payload: JSON.stringify(pts.map(([t, d, v]) => ({ t, d, v }))) })); });

const sha = async (s, n) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, n);
export const crowdRider = (actor, day) => sha(`${actor}|${day}`, 16);      // 同 worker.js 的 crowdRider
export const erasedKey = async (actor, date, train, sys) => `${ERASED_PREFIX}${date}|${await sha(`erased|${actor}|${date}|${train}|${sys}`, 32)}`;

// 判定 cron 正在跑（每天兩次、各幾分鐘；鑰匙與形狀見 worker.js 的 BOUNTY_VERIFY_LEASE_KEY）就先不刪：它先登記走過的路段、下一步才把路段寫回軌跡，
// 剛好夾在中間刪的話，照軌跡反查不到那幾段，會留下來。
export const isJudging = async (query, now) => (await query("SELECT 1 AS x FROM kv_blobs WHERE k='bounty_verify_lease' AND COALESCE(json_extract(v,'$.until'),0) > ?1", [now])).length > 0;

// 還沒用上的趟（鍵同 ridesOf 的 `date|train|sys`）：有一批還沒判定，或台鐵判定合格但還沒標「資料可用」。
// 只看乘車日在 since 之後的：判定一直出錯的趟不會永遠刪不掉。
export const waitingOf = async (query, people, since) => new Set((await query(
  `SELECT DISTINCT trip_date || '|' || train_no || '|' || sys AS k FROM ${SAMPLES} WHERE ${A} AND trip_date >= ?2` +
  " AND (verdict='pending' OR (verdict='ok' AND sys='tra_sched' AND usable_at IS NULL))", [JSON.stringify(people), since])).map(r => r.k));

// 這些身分（帳號＋併進來的裝置）錄過的每一趟。query(sql, params) 回列的陣列。
export async function ridesOf(query, people) {
  const P = [JSON.stringify(people)], out = new Map();
  const put = (date, train, sys, more) => { const k = `${date}|${train}|${sys}`; out.set(k, { date, train, sys, lines: '', batches: 0, ...out.get(k), ...more }); };
  for (const r of await query(`SELECT trip_date, train_no, sys, COUNT(*) AS n, group_concat(DISTINCT ln_id) AS l FROM ${SAMPLES} WHERE ${A} GROUP BY 1,2,3`, P)) put(r.trip_date, r.train_no, r.sys, { batches: r.n, lines: r.l });
  for (const r of await query(`SELECT trip_date, train_no, sys FROM ${RIDES} WHERE ${A}`, P)) put(r.trip_date, r.train_no, r.sys);
  // 只剩帳本列的趟（樣本已經不在）也要列得出來；帳本沒有系統，記成 ''
  const seen = new Set([...out.values()].map(r => `${r.date}|${r.train}`));
  for (const r of await query(`SELECT ref FROM ${CHIPS} WHERE ${LEDGER}`, P)) {
    const m = /\|(\d{4}-\d\d-\d\d)\|([^|]+)(?:\||$)/.exec(r.ref);
    if (m && !seen.has(`${m[1]}|${m[2]}`)) put(m[1], m[2], '');
  }
  return [...out.values()].sort((a, b) => (a.date + a.train < b.date + b.train ? -1 : 1));
}

// steps：照順序做的寫入 [{ name, sql, params }]；counts：同一批東西現在各有幾列（做完應該全部是 0）。
// since＝還收得到上傳的最早乘車日。軌跡最後刪：前面用它反查路段，中斷了也能原樣重跑。
export async function erasePlan({ people, rides, all = false, now, since }) {
  const P = JSON.stringify(people), K = [P, JSON.stringify(rides.map(r => `${r.date}|${r.train}|${r.sys}`))], T = [P, JSON.stringify(rides.map(r => `${r.date}|${r.train}`))];
  const strikes = [JSON.stringify(people.flatMap(a => rides.map(r => `bounty_verify_strike|${a}|${r.date}|${r.train}`)))];
  const crowd = [], marks = [];
  for (const a of people) for (const r of rides) {
    crowd.push([r.date, r.train, await crowdRider(a, r.date)]);
    if (r.date >= since && r.sys) marks.push(await erasedKey(a, r.date, r.train, r.sys));
  }
  const live = [JSON.stringify(crowd)];
  const only = `${A} AND seg_key IN (${HERE}) AND seg_key NOT IN (${REST})`;
  const steps = [
    { name: '路段貢獻', sql: `DELETE FROM ${CONTRIB} WHERE ${only}`, params: K },
    // 別趟也走過的路段：貢獻留著，但第一次的時間若來自要刪的趟，改成剩下那幾趟裡最早的
    { name: '貢獻時間', sql: `UPDATE ${CONTRIB} SET first_ok_at=x.at FROM (SELECT json_extract(j.value,'$.key') AS k, MIN(s.verdict_at) AS at FROM bounty_samples s INDEXED BY idx_samples_trip, json_each(s.segs) j` +
      ` WHERE s.${A} AND NOT (${inTrips('s.')}) AND s.verdict='ok' GROUP BY 1) x WHERE bounty_seg_contrib.${A} AND seg_key=x.k AND seg_key IN (${HERE}) AND first_ok_at < x.at`, params: K },
    { name: '出錯記錄', sql: `DELETE FROM kv_blobs WHERE ${STRIKE}`, params: strikes },
    { name: '即時位置', sql: `DELETE FROM tra_crowd_live WHERE ${CROWD}`, params: live },
    { name: '帳本', sql: `UPDATE ${CHIPS} SET id='adjust|erased|' || ${RND}, ref='erased|' || ${RND}, kind='adjust', created_at=?3,` +
      ` day=CASE WHEN day >= ?4 AND substr(ref,1,5) <> 'plus|' THEN day END WHERE ${LEDGER_IN}`, params: [...T, now, since] },
    { name: '搭乘章', sql: `DELETE FROM ${RIDES} WHERE ${A} AND ${IN}`, params: K },
    ...(all ? [{ name: '認領', sql: `DELETE FROM bounty_claims INDEXED BY idx_claims_actor WHERE ${A}`, params: [P] }] : []),
    ...(marks.length ? [{ name: '記號', sql: "INSERT OR REPLACE INTO kv_blobs (k, v, updated) SELECT value, '1', NULL FROM json_each(?1)", params: [JSON.stringify(marks)] }] : []),
    { name: '留校正用', sql: KEEP, params: K },
    { name: '軌跡', sql: `DELETE FROM ${SAMPLES} WHERE ${A} AND ${IN}`, params: K },
  ];
  const counts = { 軌跡: [`${SAMPLES} WHERE ${A} AND ${IN}`, K], 搭乘章: [`${RIDES} WHERE ${A} AND ${IN}`, K], 帳本: [`${CHIPS} WHERE ${LEDGER_IN}`, T],
    出錯記錄: [`kv_blobs WHERE ${STRIKE}`, strikes], 即時位置: [`tra_crowd_live WHERE ${CROWD}`, live], 路段貢獻: [`${CONTRIB} WHERE ${only}`, K],
    ...(all && { 認領: [`bounty_claims INDEXED BY idx_claims_actor WHERE ${A}`, [P]] }) };
  return { steps, counts };
}

// 乘車日早於 since 的已經收不到上傳：記號刪掉，不記名點數列的日期也拿掉。
export const sweepSteps = since => [
  { name: '記號', sql: 'DELETE FROM kv_blobs WHERE k >= ?1 AND k < ?2', params: [ERASED_PREFIX, ERASED_PREFIX + since] },
  { name: '帳本', sql: "UPDATE chip_ledger INDEXED BY sqlite_autoindex_chip_ledger_2 SET day=NULL WHERE kind='adjust' AND ref >= 'erased|' AND ref < 'erased}' AND day < ?1", params: [since] },
];
