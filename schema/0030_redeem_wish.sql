-- 懸賞兌換品加強（2026-12-08）：7 天島民證的兌換紀錄 pass_redeems、島民許願的票 wish_votes。契約 docs/bounty/contract-v3.md 9.1、9.4 節。
--
-- pass_redeems：一次兌換一列（POST /api/pass-redeem），主鍵 ref＝'<uid>.<requestId>'（跟帳本那一列的 ref 同一個值）。
--   state：'pending' 已扣點、還沒確定 RevenueCat 送到沒｜'granting' 有一發拿著租約正在送（updated_at＝租約記號，2 分鐘後別人可接手）｜
--          'granted' 送到了（或過了到期才定案、不退點）｜'failed' 確定沒送到，帳本那一列已刪（點數退回）。錢包對外把 granting 寫成 pending。
--   month：台北時間的月份 'YYYY-MM'，每月次數照它數（failed 不算）。expires_at：送給 RevenueCat 的到期（epoch 毫秒），重送沿用同一個值。
--   只有帳號（Firebase uid）會有列（這支端點只收 Bearer），合併帳號不搬；刪帳號一起刪（bountyPurgeUid）。
--
-- wish_votes：一次投票一列（POST /api/wish-vote），主鍵 ref＝'<uid>.<requestId>'（跟帳本那一列的 ref 同一個值）。
--   round：投的那一期；cand：候選 id（scene:<id>）；n：票數（扣的點＝n × 當時的 votePoints，記在帳本）。
--   票是投給候選：沒選上的票留到下一期（讀的那一端照規則檔算，見 bounty_chips_core.mjs 的 wishTally）。
--   只有帳號會有列；刪帳號一起刪（票數跟著少）。
--   idx_wish_votes_cand：全站票數（chips-me 的 wish.cands[].votes）照候選彙總；idx_wish_votes_actor：自己投了幾票、上架時查「有沒有投給它」。
--
-- 🔴 先套 schema、再部署用到它的 Worker。忘了套的症狀：/api/account-delete 對【所有人】回 502（bountyPurgeUid 在同一個 batch 刪這兩張表）、
--    chips-me 在規則檔有 passItems／wish 時 503、pass-redeem 與 wish-vote 503。ship-web 的正式庫 schema 守門人會擋下沒套就出貨。
-- 只有 CREATE，全部 IF NOT EXISTS，重跑無害。之後要加欄就開新檔。
CREATE TABLE IF NOT EXISTS pass_redeems (
  ref        TEXT    PRIMARY KEY NOT NULL,
  actor      TEXT    NOT NULL,
  item       TEXT    NOT NULL,
  month      TEXT    NOT NULL,
  cost       INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  state      TEXT    NOT NULL CHECK (state IN ('pending','granting','granted','failed')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pass_redeems_actor ON pass_redeems (actor, item, month);

CREATE TABLE IF NOT EXISTS wish_votes (
  ref        TEXT    PRIMARY KEY NOT NULL,
  actor      TEXT    NOT NULL,
  round      TEXT    NOT NULL,
  cand       TEXT    NOT NULL,
  n          INTEGER NOT NULL CHECK (n > 0),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wish_votes_cand ON wish_votes (cand, round);
CREATE INDEX IF NOT EXISTS idx_wish_votes_actor ON wish_votes (actor, cand);
