-- 開列車本週挑戰：前十名先登入，把成績記在帳號底下，換手機、瀏覽器清掉資料也領得到點數（scripts/drive_rank.mjs 的 act:'keep'）。
-- 另開一張表，排行榜 drive_board 裡照舊沒有帳號。board、id 就是那一列的主鍵；先記的算數，別的帳號蓋不掉。
-- 跟著 drive_board 一起清（每週榜 5 週後），刪帳號時照 uid 刪。
CREATE TABLE IF NOT EXISTS drive_keep (
  board TEXT NOT NULL,
  id TEXT NOT NULL,
  uid TEXT NOT NULL,
  PRIMARY KEY (board, id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS drive_keep_uid ON drive_keep (uid, board, id);
