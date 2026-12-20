-- 乘客主動訂閱的錄程結果。與營運通知使用不同的訂閱表。所有 *_ms 為 epoch 毫秒。
-- revision 在重新綁定時更換，避免舊發送工作改到另一個帳號的新訂閱。
CREATE TABLE IF NOT EXISTS bounty_notify_devices (
  token TEXT PRIMARY KEY NOT NULL,
  actor TEXT NOT NULL,
  account INTEGER NOT NULL CHECK (account IN (0,1)),
  platform TEXT NOT NULL CHECK (platform IN ('ios','android')),
  topic TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('zh','en','ja','ko')),
  apns_env TEXT,
  revision TEXT NOT NULL,
  since_ms INTEGER NOT NULL,
  due_ms INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_bounty_notify_due ON bounty_notify_devices (due_ms, token);
CREATE INDEX IF NOT EXISTS idx_bounty_notify_actor ON bounty_notify_devices (actor);
-- 判定完才進索引。每天只查上次檢查以後的新判定，遲傳亦依判定時間找，不用掃裝置的全部錄程。
CREATE INDEX IF NOT EXISTS idx_bounty_notify_results ON bounty_samples (actor, verdict_at) WHERE verdict_at IS NOT NULL;

-- 發送前先佔位，當天關閉重開或換帳號仍去重。短期只留 token 摘要與日期，無原 token 或身分。
CREATE TABLE IF NOT EXISTS bounty_notify_days (
  device_hash TEXT PRIMARY KEY NOT NULL,
  day TEXT NOT NULL,
  claim TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bounty_notify_day ON bounty_notify_days (day);
