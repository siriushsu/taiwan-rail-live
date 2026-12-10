-- 路線章回補（2026-12-08，契約 9.2／9.7）：ride_log.lines（schema/0029）上線之前的舊趟次，照樣本補「這一趟判定 ok、收下了里程的線」。
-- 一趟的線＝同一班車（乘車日、車次、系統）、ok 的樣本列、kept_d1 > kept_d0（防偽閘收下的點有里程）的 ln_id，去重、逗號接起來。
-- 判定那一端（bountyCreditTripChips 的 okLines）看的是「各線收下的里程 > 0」，這裡用同一組列寫下的收下範圍近似，只會一樣或少給。
-- 樣本的 actor：ride_log 的 actor 本人，加上併進這個帳號的裝置（帳號合併時 ride_log 改名到帳號、樣本留在裝置名下）。
-- 找不到任何一條線寫 '-'（不再重補；'-' 不會命中任何路線章）。只動 lines 是空字串的列，重跑無害。
-- 🔴 只在本機 D1 驗過（scripts/verify_bounty_routes.mjs 的 B 組）。對正式庫執行要使用者說 go，先跑這句唯讀的數一數：
--   SELECT COUNT(*) AS rows, COUNT(DISTINCT actor) AS people FROM ride_log WHERE lines='';
UPDATE ride_log SET lines = COALESCE((
  SELECT group_concat(DISTINCT s.ln_id) FROM bounty_samples s INDEXED BY idx_samples_trip
  WHERE s.actor IN (SELECT ride_log.actor UNION ALL SELECT p.actor FROM bounty_points p WHERE p.merged_into = ride_log.actor AND p.uid IS NULL)
    AND s.trip_date = ride_log.trip_date AND s.train_no = ride_log.train_no AND s.sys = ride_log.sys
    AND s.verdict = 'ok' AND s.kept_d1 > s.kept_d0
), '-')
WHERE lines = '';
