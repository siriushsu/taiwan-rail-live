-- 旅客事故回報（scripts/incident_report.mjs）。所有 *_ms 為 epoch 毫秒。
-- 不存回報者的座標、文字或照片；actor 是帳號代號的 SHA-256，不對外回傳。
-- incident_events：一件事一列。state：open 進行中／ended 現場說已結束／expired 太久沒有新回報／removed 被回「沒看到」或管理者撤下。
-- train_no：在台鐵、高鐵、林鐵的哪一次車上。toward：捷運沒有對外的車次，記是往哪一站的車。都沒有就是在車站。
-- over＝1 是回報時就說「剛結束」（只上地圖，不通知）。notified：0 還沒通知／1 送過靜音／2 送過有聲。
-- official、news 是查證結果（JSON：{url,title,source,at}）；check_due_ms 是下一次查證時間，NULL＝不再查。
-- admin_due＝1 代表有新情況要送到管理者手機。
CREATE TABLE IF NOT EXISTS incident_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sys TEXT NOT NULL,
  line TEXT NOT NULL,
  station TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  kind TEXT NOT NULL,
  train_no TEXT,
  toward TEXT,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','ended','expired','removed')),
  over INTEGER NOT NULL DEFAULT 0,
  created_ms INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL,
  closed_ms INTEGER,
  reports INTEGER NOT NULL DEFAULT 0,
  notified INTEGER NOT NULL DEFAULT 0,
  admin_due INTEGER NOT NULL DEFAULT 1,
  official TEXT,
  news TEXT,
  checks INTEGER NOT NULL DEFAULT 0,
  check_due_ms INTEGER,
  checked_ms INTEGER
);
-- 同一站、同一種事同時只會有一件進行中：兩個人同時送出也只會開出一件，後到的併進去。
CREATE UNIQUE INDEX IF NOT EXISTS incident_events_open ON incident_events (sys, station, kind) WHERE state = 'open';
CREATE INDEX IF NOT EXISTS incident_events_state ON incident_events (state, updated_ms);

-- 每個帳號對一件事最新的說法。reporter＝1 是從回報表單來的（含第二位以後的回報者）；first＝1 是最先回報的那位。
-- fresh＝1 是送出時帳號建立不到一天。flag＝檢舉。
CREATE TABLE IF NOT EXISTS incident_votes (
  event_id INTEGER NOT NULL,
  actor TEXT NOT NULL,
  vote TEXT CHECK (vote IN ('yes','done','no')),
  reporter INTEGER NOT NULL DEFAULT 0,
  first INTEGER NOT NULL DEFAULT 0,
  fresh INTEGER NOT NULL DEFAULT 0,
  flag INTEGER NOT NULL DEFAULT 0,
  at_ms INTEGER NOT NULL,
  PRIMARY KEY (event_id, actor)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS incident_votes_actor ON incident_votes (actor, at_ms);

-- 帳號信用：misses＝回報被判定沒有這回事的次數（90 天沒再犯就歸零）。admin 只用 SQL 手動設定。
CREATE TABLE IF NOT EXISTS incident_actors (
  actor TEXT PRIMARY KEY NOT NULL,
  misses INTEGER NOT NULL DEFAULT 0,
  miss_ms INTEGER NOT NULL DEFAULT 0,
  last_report_ms INTEGER NOT NULL DEFAULT 0,
  admin INTEGER NOT NULL DEFAULT 0
);

-- 推播工作：每分鐘送一批。stage：quiet 靜音／loud 有聲／ended 給收過的人。title、body 是 {zh,en,ja}。
CREATE TABLE IF NOT EXISTS incident_push (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('quiet','loud','ended')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  cursor TEXT NOT NULL DEFAULT '',
  sent INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  done_ms INTEGER
);
CREATE INDEX IF NOT EXISTS incident_push_todo ON incident_push (id) WHERE done_ms IS NULL;

-- App 正在看的路線（JSON 陣列，元素是「系統|路線代號」，代號同 data/incident_places.json）。舊版 App 不送，留 NULL。
ALTER TABLE rail_push_devices ADD COLUMN lines TEXT;
