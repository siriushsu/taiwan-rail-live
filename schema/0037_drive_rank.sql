-- 開列車今日任務的全站排名（scripts/drive_rank.mjs、/api/drive-rank）。start_ms 為 epoch 毫秒。
-- 一列＝某一天的一個代號。id 是瀏覽器每天換的隨機字串，不是帳號。
-- net、wide：來源網路加當天日期，用伺服器的密鑰算出的雜湊，只用來擋灌票。IPv6 的 net 是 /64、wide 是 /48；IPv4 兩欄相同。
-- best：各站煞車早晚的合計，單位 0.01 秒，只留當天最好的；NULL＝出發了還沒開完；0＝每一站都剛好，先不算進別人的名次。
-- 8 天後由每日 cron 刪除。
CREATE TABLE IF NOT EXISTS drive_rank (
  day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  id TEXT NOT NULL CHECK (length(id) BETWEEN 20 AND 24),
  net TEXT NOT NULL CHECK (length(net) = 16),
  wide TEXT NOT NULL CHECK (length(wide) = 16),
  start_ms INTEGER NOT NULL,
  best INTEGER CHECK (best >= 0),
  runs INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS drive_rank_best ON drive_rank (day, best);
CREATE INDEX IF NOT EXISTS drive_rank_net ON drive_rank (day, wide, net);
