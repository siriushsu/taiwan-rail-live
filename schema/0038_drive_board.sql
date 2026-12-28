-- 開列車的兩個排行榜（scripts/drive_rank.mjs、/api/drive-rank）：今日任務一天一個、本週挑戰一週一個。取代 0037 的 drive_rank，那張表不再讀寫。
-- board：每日榜是日期 2026-12-28，每週榜是 w 加星期一的日期 w2026-12-28。
-- 一列＝某個榜的一個人。id 是瀏覽器每個榜各換一次的隨機字串，不是帳號；tag 是榜上顯示的代號（第幾個詞 × 1000 ＋ 號碼）。
-- net、wide：來源網路加榜的名字，用伺服器的密鑰算出的雜湊，只用來擋灌票。IPv6 的 net 是 /64、wide 是 /48；IPv4 兩欄相同。
-- score：越小越前面，只留最好的（換算在 drive/core/weekly.js）；NULL＝出發了還沒開完；0＝每一站都剛好，先不算進別人的名次。
-- 每日榜 8 天後、每週榜 5 週後由每日 cron 刪除。
CREATE TABLE IF NOT EXISTS drive_board (
  board TEXT NOT NULL CHECK (board GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' OR board GLOB 'w[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  id TEXT NOT NULL CHECK (length(id) BETWEEN 20 AND 24),
  tag INTEGER NOT NULL,
  net TEXT NOT NULL CHECK (length(net) = 16),
  wide TEXT NOT NULL CHECK (length(wide) = 16),
  start_ms INTEGER NOT NULL,
  score INTEGER CHECK (score >= 0),
  runs INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (board, id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS drive_board_score ON drive_board (board, score, id);
CREATE INDEX IF NOT EXISTS drive_board_net ON drive_board (board, wide, net);
