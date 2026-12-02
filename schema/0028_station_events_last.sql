-- 台鐵逐站觀測 tra_station_events 補「最後一次看到的誤點」（2026-12-01）。
--
-- 為什麼：同一個鍵 (service_date, train_no, sta, status) 原本只留第一次看到的 delay 與最大的 delay_max。
-- 車離站之後、到下一站之前，TDX 還會一直改誤點（例如 0 → 7、6 → 5），後來的值沒有地方放。
-- 隔天 09:15 彙整的 tra_delay_daily 取的是最後一筆，所以用這張表當天算的準點率，跟它在 5 分上下的車會判得不一樣：
-- 2026-11-17～11-29 共 155 班判定不同，其中 149 班是這個原因。補上最後值之後，凌晨就算得出跟網站一致的準點率。
--
-- delay_last：這個鍵最後一次寫入的誤點（分）；obs_last：那一次的觀測時刻（TDX UpdateTime，格式跟 obs_at 一樣）。
-- 寫的人是 worker.js 的 STATION_EVENT_UPSERT：新列兩欄等於 delay／obs_at；同一個鍵再寫時，
-- 只在新的觀測時刻不比舊的早才蓋（不同 isolate 的寫入可能晚到）。delay、delay_max、obs_at 的意思不變，既有讀的人不用改。
-- 這兩欄加上之前就寫好的列是 NULL：讀的人用 COALESCE(delay_last, delay)、COALESCE(obs_last, obs_at)。
--
-- 🔴 先套 schema、再部署用到它的 Worker：沒套時新的 upsert 整批失敗（寫入在背景、錯誤被吞掉），逐站歷程從那一刻起完全不寫。
--    ship-web 的正式庫 schema 守門人（scripts/verify_remote_schema.mjs）會擋下沒套就出貨。
-- 加欄位對舊 Worker 無害：舊的 INSERT 列出欄名，新欄給 NULL。
-- SQLite 沒有 ADD COLUMN IF NOT EXISTS：正式庫用 --command 逐句送；重送報 duplicate column 就是已經套過。
ALTER TABLE tra_station_events ADD COLUMN delay_last INTEGER;
ALTER TABLE tra_station_events ADD COLUMN obs_last TEXT;
