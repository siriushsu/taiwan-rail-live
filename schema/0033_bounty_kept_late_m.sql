-- 隨 kept_d0、kept_d1 保存本段在官方誤點達標期間實際前進的公尺數，供遲傳補判。
-- 0 表示量過且沒有誤點里程。舊列或無讀數保留 NULL，無須回填。與 0034 兩欄都在才讀寫。
ALTER TABLE bounty_samples ADD COLUMN kept_late_m REAL;
