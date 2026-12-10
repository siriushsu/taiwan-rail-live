-- 路線章（2026-12-08）：ride_log 每一趟多存這一趟判定 ok 的線（逗號分隔的線 id，例如 '宜蘭線,PINGXI'）。
-- chips-me 照規則檔 chips.stamps.lines 換算成路線章（scripts/bounty_chips_core.mjs 的 lineStampsOfRide）；契約 docs/bounty/contract-v3.md 9.2 節。
--   ''  ＝還沒記（這一欄加上去之前判的趟）：等 scripts/ride_lines_backfill.sql 從 bounty_samples 補。
--   '-' ＝回補時查不到任何 ok 的線（樣本已刪等）：不再重查，不蓋路線章。
-- 寫的時機：判定（bountyLogRide）跟同一趟的 ride_log 列一起寫；同一班車後半段隔天才判（補差額）時，線變多就換成新的那一份。
--
-- 🔴 先套 schema、再部署用到它的 Worker。忘了套的症狀：判定寫搭乘紀錄那一句失敗（只記 log，點數照入，那幾晚的趟次沒有章，要事後回補）、
--    chips-me 讀 lines 那一句失敗 → 錢包 503。ship-web 的正式庫 schema 守門人（scripts/verify_remote_schema.mjs）會擋下沒套就出貨。
-- 只有這一句 ALTER，自成一檔（SQLite 沒有 ADD COLUMN IF NOT EXISTS，重套會報 duplicate column，那就是已經套過）。正式庫用 --command 送。
ALTER TABLE ride_log ADD COLUMN lines TEXT NOT NULL DEFAULT '';
