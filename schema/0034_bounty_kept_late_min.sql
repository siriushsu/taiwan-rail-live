-- 與 0033 配對。只計有前進的誤點區間，記下最高的官方誤點分鐘數，未達標為 0。
ALTER TABLE bounty_samples ADD COLUMN kept_late_min INTEGER;
