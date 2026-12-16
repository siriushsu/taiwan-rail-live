-- 乘客回報誤點車位置（2026-12-10）：懸賞錄程的即時點、「正在看」的匿名計數、提醒的次數。
-- 介面草案：native 主樹 build/乘客回報誤點車位置_1210/介面草案.md（端點 GET /api/tra-crowd、POST /api/crowd-event）。
--
-- tra_crowd_live：每「營運日×車次×乘客」一列，只留最新一點。/api/bounty-submit 收件成功後順手寫（錄程表照舊、給點流程不動）：
--   只收台鐵、營運日是台北今天或昨天（跨午夜的車）、這一批最後一個精度 ≤ 50 m 的點離現在 ≤ 3 分鐘。
--   rider：SHA-256(actor|trip_date) 的前 16 個十六進位字——不存 actor 本身，表裡沒有帳號或裝置 id；刪帳號不必另外刪這張表。
--   d：沿線里程（公尺，跟錄程樣本的 d 同一套）；t：這一點的定位時刻（epoch 秒，樣本的 t 是營運日零點起算的秒，寫入時換算）。
--   pd／pt：上一點（同一條線才留），/api/tra-crowd 拿來檢查「一直往前走、速度合理」。
--   still_at：從這個時刻起點一直在 50 m 內沒動（停站、或下車忘了停錄）。first_at：這位乘客這一趟第一個即時點。
--   bad：這位乘客這一趟不給地圖用的原因（early 比表定早／mismatch 跟官方誤點差太多／late 斷線時晚超過 60 分／alighted 下車忘了停錄），
--        之後有行車速度的新點又對得上才清掉；只影響地圖，不影響點數。
--   每天清一次：營運日早於今天的列在台北 04 點後由每分鐘 cron 刪掉（tra_crowd_watch 同）。
--
-- tra_crowd_watch：「正在看這班車」的匿名計數。只記有乘客回報中的車；每個用戶端每 60 秒最多帶一次 watch（用戶端節流），
--   伺服器只按「營運日×車次×epoch 分鐘」累加，不存 IP、不存裝置 id。cnt＝這一分鐘收到幾次 watch，firsts＝其中幾次是那個用戶端今天第一次看這班車。
--   Worker 先在記憶體累加、約 30 秒才寫一次，所以 D1 寫入量跟人數無關、只跟 isolate 數與有回報的車數有關。
--
-- crowd_event_daily：提醒的次數（跳出來、按下開始、資訊卡被按），只按「台北日×kind×src×sys」累加，kind／src／sys 都是白名單。
--
-- 🔴 先套 schema、再部署用到它的 Worker。沒套時：bounty-submit 照常收件（即時表寫入失敗只記 log）、/api/tra-crowd 回 503、
--    /api/crowd-event 回 503，其他功能不受影響。只有 CREATE … IF NOT EXISTS，重跑無害。之後要加欄就開新檔。
CREATE TABLE IF NOT EXISTS tra_crowd_live (
  trip_date TEXT    NOT NULL,
  train_no  TEXT    NOT NULL,
  rider     TEXT    NOT NULL,
  ln        TEXT    NOT NULL,
  d         REAL    NOT NULL,
  t         INTEGER NOT NULL,
  v         REAL,
  acc       INTEGER,
  pd        REAL,
  pt        INTEGER,
  still_at  INTEGER NOT NULL,
  first_at  INTEGER NOT NULL,
  bad       TEXT,
  bad_at    INTEGER,
  PRIMARY KEY (trip_date, train_no, rider)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_crowd_live_t ON tra_crowd_live (t);

CREATE TABLE IF NOT EXISTS tra_crowd_watch (
  trip_date TEXT    NOT NULL,
  train_no  TEXT    NOT NULL,
  minute    INTEGER NOT NULL,
  cnt       INTEGER NOT NULL DEFAULT 0,
  firsts    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (trip_date, train_no, minute)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS crowd_event_daily (
  day  TEXT    NOT NULL,
  kind TEXT    NOT NULL,
  src  TEXT    NOT NULL,
  sys  TEXT    NOT NULL,
  n    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, src, sys)
) WITHOUT ROWID;
