# D1 schema

正式庫＝Cloudflare D1 `railisland-delay-history`，Worker 綁定名 `DELAY_DB`（`wrangler.jsonc`）。

| 檔 | 地位 | 說明 |
|---|---|---|
| `0001_existing_reconstructed.sql` | ⚠️ **重建，未核對** | 既有三張表，從 `worker.js` 的查詢反推。只保證「夠測試用」，不保證等於正式庫。 |
| `0002_bounty.sql` | ✅ **權威** | 懸賞四張表。正式庫的這四張表就是用它建的。 |
| `0003_live_activity.sql` | ✅ **權威** | 跟車即時動態（Live Activity）的推播交班表 `la_bindings`。**2026-08-08 已套到正式庫**（同日直查確認表已存在、且有實際交班列）。 |
| `0004_la_fail_streak.sql` | ✅ **權威** | 只給「已經套過舊版 0003」的環境補 `fail_streak` 欄位。**全新的庫套 0003 就夠，不要跑這支。** |
| `0005_la_last_obs_idx.sql` | ✅ **權威** | 只給「已經套過舊版 0003」的環境補 `last_obs_idx` 欄位。**全新的庫套 0003 就夠，不要跑這支。** |
| `0006_la_last_notice.sql` | ✅ **權威** | 只給「已經套過舊版 0003」的環境補 `last_notice` 欄位。**全新的庫套 0003 就夠，不要跑這支。** |
| `0007_la_last_stopping.sql` | ✅ **權威** | 補 `last_stopping` 欄位（停靠中）。**所有環境都要跑**——0003 上線後「就地補進建表腳本」的例外已失效，新環境＝`0003` + `0007`。 |
| `0008_la_apns_env.sql` | ✅ **權威** | 補 `apns_env` 欄位（記住這顆 token 打得通的 APNs 環境）。**所有環境都要跑**，新環境＝`0003` + `0007` + `0008`。 |
| `0009_metro_wait.sql` | ✅ **權威** | 捷運等車卡的推播交班表 `metro_wait_bindings`（**與跟車的 `la_bindings` 是兩張獨立的表**，那張的 `train_no`／`stops`／`sta_map` 都是 NOT NULL 且綁單一車次，等車卡沒有車次可填）。**所有環境都要跑，與 0003 系列彼此無關**。 |
| `0010_tra_wait.sql` | ✅ **權威** | 台鐵等站卡的推播交班表 `tra_wait_bindings`（**與 `metro_wait_bindings` 也是兩張獨立的表**：那張每分鐘要重新挑「這一站的下一班是誰」，這張追的是**一班指定的車**、表訂時刻在開卡當下就固定）。**所有環境都要跑，與 0003／0009 彼此無關**。 |
| `0011_journey_share.sql` | ✅ **權威** | 短效整段旅程分享 `journey_shares`。只保存最新狀態與（使用者另行同意時）最新一筆手機座標，不保存位置歷史；公開讀取 id 與編輯憑證分離，最長 12 小時失效。**所有環境都要跑。** |
| `0012_la_journey_handoff.sql` | ✅ **權威** | 跟車即時動態的跨車轉乘計畫。替既有 `la_bindings` 增加 `journey_state`，讓同一張鎖屏卡可在轉乘站由來源列車交棒給已選班次。**所有環境都要跑。** 🔴 正式庫漏套到 **2026-09-24 00:17** 才補。 |
| `0013_tra_wait_prev_dep.sql` | ✅ **權威** | 台鐵等站卡的進站軌道版面：替 `tra_wait_bindings` 補 `prev_dep_sec`（上一個停靠站的表定發車時刻），伺服器據此在「上一站→本站」那段每分鐘推一發讓卡片上的車往前挪。**所有環境都要跑，新環境＝`0010` + `0013`。** |
| `0014_bounty_v2.sql` | ✅ **權威** | 路段懸賞 v2：每段去重人數（新表 `bounty_seg_contrib`、`bounty_board.distinct_ok_users`）、籌碼帳本 `chip_ledger`、車庫解鎖 `garage_unlocks`、雲端搭乘 `cloud_rides`，以及 `bounty_samples.client`（上傳來源）。**所有環境都要跑，新環境＝`0002` + `0014` + `0015` + `0016` + `0017`。** 🔴 先套 schema、再出會用到它的 Worker。Worker 回滾到這一版之前的副作用（刪帳號不清新表、合併不搬新表）見該檔檔頭。 |
| `0014_trackside.sql` | 權威 | 軌道邊卡片的 `trackside_bindings`；清單只保存車次、系統、時刻與隔日標記，時間欄位一律毫秒。獨立於既有卡片表，部署新版 Worker 前先套用。 |
| `0015_bounty_retired.sql` | ✅ **權威** | 路段懸賞：替 `bounty_board` 補 `retired`（最新一份單位清單已經沒有這個單位＝退場；每日估值 cron 寫，看板、認領、入帳價、重算都只看 `retired=0`）。只有這一句 `ALTER`，刻意不接在 0014 檔尾（見 0014 檔頭）。**所有環境都要跑，新環境＝`0002` + `0014` + `0015` + `0016` + `0017`。** 🔴 先套 schema、再出會用到它的 Worker。 |
| `0015_rail_ai_status.sql` | 權威 | AI 營運整理（`/api/rail-status`、`rail-status.html`）的五張 `rail_ai_*` 表：偵測狀態、變化事件、官方原文存證、每一版整理、手動鎖定。跟人工彙整完全分開。**部署新版 Worker 前先套用**；沒套時 cron 的整理任務自己吞錯，`/api/rail-status` 回 503，其他功能不受影響。 |
| `0016_bounty_kept_range.sql` | ✅ **權威** | 路段懸賞：替 `bounty_samples` 補 `kept_d0`／`kept_d1`（判定當下防偽閘收下點的最小與最大里程，籌碼的移動距離由此算，同一份資料不論分幾次上傳結果相同）。只有這兩句 `ALTER`，自成一檔（0014、0015 已套進正式庫）。**所有環境都要跑，新環境＝`0002` + `0014` + `0015` + `0016` + `0017`。** 🔴 先套 schema、再出會用到它的 Worker；正式庫套用順序 0014 → 0015 → 0016。 |
| `0017_bounty_points.sql` | ✅ **權威** | 路段懸賞 v3（籌碼改點數）：替 `chip_ledger`、`garage_unlocks` 補 `unit`（這一列的數字是 v2 籌碼 `chip` 還是 v3 點數 `point`，預設 `chip`）。換算不在這支做，由 v3 的 Worker 在每個人讀錢包或兌換時補一筆換算列（見檔頭）。只有兩句 `ALTER`，自成一檔。**所有環境都要跑，新環境＝`0002` + `0014` + `0015` + `0016` + `0017`。** 🔴 先套 schema、再出 v3 的 Worker。**2026-10-27 已套到正式庫**（兩句 `ALTER` 用 `--command` 逐句送）。 |
| `0016_rail_push.sql` | 權威 | AI 營運整理的推播（`scripts/rail_push.mjs`）：`rail_push_devices`（App 的 APNs token、關掉的系統、開著卡片的系統、管理者／測試機旗標）、`rail_push_requests`（每則草稿、核可與送出進度、AI 檢查結論）、`rail_push_recipients`（一般等級推給了誰）。**部署新版 Worker 前先套用**；沒套時 `/api/push/register` 回 503，cron 的推播任務自己吞錯，其他功能不受影響。 |
| `0018_weather_frames.sql` | 權威 | 跟車即時天氣 P0（`scripts/weather_frames.mjs`、`/api/weather`）：`weather_frames` 一個雷達時刻一列，body 是 gzip 的本島雷達格點＋綜觀測站＋雨量站，保留 90 天。**部署新版 Worker 前先套用**；沒套時天氣 cron 自己吞錯、`/api/weather` 回 503，其他功能不受影響。 |
| `0019_bounty_kept_time.sql` | ✅ **權威** | 路段懸賞：替 `bounty_samples` 補 `kept_t0`／`kept_t1`（判定當下這一列所屬那一段防偽閘收下點的最早與最晚時刻，跟 `kept_d0`／`kept_d1` 同一句寫）。遲傳合併判時前次段照時間接段要用收下點的時刻，舊列沒有才退回原始 payload 的時刻（見檔頭）。只有兩句 `ALTER`，自成一檔。**所有環境都要跑。** 🔴 先套 schema、再部署用到它的 Worker。 |
| `0020_bounty_usable.sql` | ✅ **權威** | 路段懸賞：替 `bounty_samples` 補 `usable`（1 跟車次對得上／0 對不上／NULL 比不了或還沒標）與 `usable_at`（標的時刻）。跟點數分開，判定 cron 跑完之後由 `bountyUsableCron` 只替 ok 的台鐵列寫（見檔頭）。只有兩句 `ALTER`，自成一檔。**所有環境都要跑。** 🔴 先套 schema、再部署用到它的 Worker。 |
| `0021_garage_items.sql` | ✅ **權威** | 車庫兌換車款：新表 `garage_items`（每人每款一列，主鍵 `(actor, item)`），`POST /api/garage-collect` 寫、`chips-me` 的 `items` 讀、合併搬與退款、刪帳號一起刪。跟場景的 `garage_unlocks` 分開（那張表的列數是場景的「第幾座」）。只有 `CREATE … IF NOT EXISTS`，重跑無害。**所有環境都要跑。** 🔴 先套 schema、再部署用到它的 Worker：沒套時刪帳號對所有人 502、錢包 503（見檔頭）。 |
| `0022_delay_climate.sql` | 權威 | 誤點趨勢地圖（`/api/delay-climate`）：`tra_delay_climate` 一天一列，`segs` 是台鐵每段「班次、增量總和」的 JSON。每日誤點 cron 順便寫，2026-11-02 以前由 `scripts/delay_climate_backfill.mjs` 回補。**部署新版 Worker 前先套用**；沒套時 cron 那一步自己吞錯（誤點統計照常）、`/api/delay-climate` 回 503，其他功能不受影響。正式庫 2026-11-03 已套用、回補 2025-01-21～2026-11-02 共 650 天。 |
| `0023_delay_replay.sql` | 權威 | 誤點一日重播（`/api/delay-replay`）：`tra_delay_replay` 一天一列，`gz` 是當天列車影格與重點 JSON 的 gzip。每日誤點 cron 順便寫、缺日自己補，2026-11-02 以前由 `scripts/delay_replay_backfill.mjs` 回補（走 D1 REST 帶參數，一列太大不能用 `d1 execute --file`）。 |
| `0025_trip_ask.sql` | 權威 | AI 一句話排行程（`scripts/trip_ask.mjs`、`/api/trip-ask*`）：`trip_ai_trial`（舊的終身試用次數；11-21 第 2 版起不再讀，表留著、刪帳號照刪）、`trip_ai_usage`（每人或每台裝置每天次數與花費；不登入 5、登入 10、通行證 30）、`trip_ai_budget`（每月花費，到 US$250 暫停；`anon:YYYY-MM` 那列是不登入的花費，到一半只停不登入的）、`trip_ai_asks`（使用者打的話與解析結果，只留 7 天）。帳號只存 uid 的 SHA-256、裝置只存裝置 ID 的 SHA-256。第 2 版沒有新表或新欄位。**部署新版 Worker 前先套用**；沒套時三支端點回 503，刪帳號照常（表不存在當作沒有資料）。 |
| `0026_la_trip_conn.sql` | ✅ **權威** | 跟這趟（行程 P3）：`la_bindings` 加 `last_conn` 欄（上一發推出去的接續判斷，NULL＝沒有接續），進「沒變就不推」判定。加欄位對舊 Worker 無害，但新 Worker 一定要在它套上之後才出。 |
| `0027_ride_log.sql` | ✅ **權威** | 搭乘集章：新表 `ride_log`（判定合格的每一趟一列，主鍵 `(actor, trip_date, train_no, sys)`，存判定當下查到的班表車種名），判定 cron 寫、`chips-me` 的 `stamps` 讀、合併搬、刪帳號一起刪。只有 `CREATE … IF NOT EXISTS`，重跑無害。**所有環境都要跑。** 🔴 先套 schema、再部署用到它的 Worker：沒套時刪帳號對所有人 502、錢包 503（見檔頭）。 |
| `0028_station_events_last.sql` | ✅ **權威** | 台鐵逐站觀測 `tra_station_events` 補 `delay_last`／`obs_last`（同一個鍵最後一次看到的誤點與觀測時刻）。原本同鍵只留首見的 `delay` 和只升不降的 `delay_max`，誤點後來變小或變大都留不住，當天算的準點率跟隔天彙整的 `tra_delay_daily` 對不上（見檔頭）。舊列兩欄是 NULL，讀的人用 `COALESCE`。只有兩句 `ALTER`。**所有環境都要跑。** 🔴 先套 schema、再部署用到它的 Worker：沒套時逐站歷程整批寫不進去（錯誤被吞掉）。正式庫用 `--command` 逐句送。**2026-12-01 01:08 已套到正式庫**（兩句逐句送，`pragma_table_info` 確認 9 欄、`verify_remote_schema.mjs` 通過）；Worker 還沒出。 |
| `0031_tra_crowd.sql` | ✅ **權威** | 乘客回報誤點車位置（`/api/tra-crowd`、`/api/crowd-event`）：`tra_crowd_live`（每「營運日×車次×乘客」只留最新一點，乘客只存 actor＋日期的 SHA-256 前 16 字，回應不帶）、`tra_crowd_watch`（每分鐘每班車有幾個人在看）、`crowd_event_daily`（回報提示的日計數，不記身分）。三張都是隔天由每分鐘 cron 在台北 04 點後清掉。只有 `CREATE … IF NOT EXISTS`，重跑無害。**部署新版 Worker 前先套用**；沒套時 `/api/tra-crowd` 回 503、`/api/crowd-event` 回 503，`/api/bounty-submit` 照常收件（即時表寫入失敗只印錯，不影響錄程與判定）。 |
| `0032_ride_log_late.sql` | ✅ **權威** | 誤點救援章（乘客回報第 4 包，契約第 10 節）：`ride_log` 加 `late`（判定時這一趟是誤點車就記看到的官方誤點最大值，分；不是 0）。判定 cron 寫、`chips-me` 的 `stamps` 讀（`chips.stamps.late`）、`bounty-me` 的 `lateBonus` 讀。只有一句 `ALTER`。**所有環境都要跑。** 🔴 先套 schema、再部署用到它的 Worker：沒套時判定寫搭乘紀錄那一句失敗（只印錯，點數與加成照入、那幾晚沒有章）、錢包 503。正式庫用 `--command` 送那一句 `ALTER`。 |
| `0033_bounty_kept_late_m.sql` | 權威 | 在 `bounty_samples` 記錄每段符合誤點條件的實際移動距離（公尺），供隔天補傳合併時重算。 |
| `0034_bounty_kept_late_min.sql` | 權威 | 在同一張表保留該段移動時的最高誤點分鐘。部署前依序確認兩欄，缺哪一欄才套對應的檔案。兩欄齊備才啟用，舊列保留 NULL。 |
| `0035_bounty_notify.sql` | 權威 | 錄程判定通知獨立訂閱與當日發送去重。`bounty_samples` 補判定時間索引供分批查詢，不需改動原有判定資料。部署前先套完整檔案。 |
| `0036_incident_reports.sql` | 權威 | 旅客事故回報：事件、各帳號的回覆、帳號信用、推播工作四張表，另在 `rail_push_devices` 加 `lines`（App 正在看的路線，舊版 App 是 NULL）。整檔只能套一次（有 ALTER）；先套正式庫再出 Worker。 |
| `0037_drive_rank.sql` | 已停用 | 開列車今日任務排名的第一版，開關沒有打開過。`0038` 取代它，程式不再讀寫這張表。檔案留著：`verify_remote_schema.mjs` 會拿每一支比對正式庫。 |
| `0038_drive_board.sql` | 權威 | 開列車的兩個排行榜（`scripts/drive_rank.mjs`、`/api/drive-rank`）：一張 `drive_board`，每個榜（今日任務一天一個、本週挑戰一週一個）每個隨機字串一列，存代號與最好的成績。每日榜 8 天後、每週榜 5 週後由每日 cron 刪。重跑無害。來源網路只存加了密鑰的雜湊。沒套時 API 一律當成關著（`{ on:false }`）、cron 照過；套好才能把 `wrangler.jsonc` 的 `DRIVE_RANK` 打開。 |
| `0039_drive_keep.sql` | 權威 | 開列車本週挑戰前十名先登入：哪一筆成績屬於哪個帳號，一張 `drive_keep`。跟著 `drive_board` 一起清，刪帳號時照 `uid` 刪（`bountyPurgeUid`）。重跑無害。🔴 先套正式庫再出 Worker：沒套的話刪帳號那一批會整批失敗。 |

0014–0016 各有兩支同號的檔（路段懸賞 v2 與軌道邊卡片／AI 營運整理在兩條分支上同時開號）。兩組碰的表互不重疊，
這裡沒有 migration 追蹤表，套用一律照檔名逐支執行，所以同號不影響套用；路段懸賞那幾支彼此要照 0014 → 0015 → 0016 → 0017 的順序（0017 只有一個號）。

## 套用到正式庫

```bash
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0002_bounty.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0003_live_activity.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0009_metro_wait.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0010_tra_wait.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0011_journey_share.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0012_la_journey_handoff.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0013_tra_wait_prev_dep.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0014_bounty_v2.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0014_trackside.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0015_bounty_retired.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0015_rail_ai_status.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0016_bounty_kept_range.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0016_rail_push.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0017_bounty_points.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0019_bounty_kept_time.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0020_bounty_usable.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0021_garage_items.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0022_delay_climate.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0023_delay_replay.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0026_la_trip_conn.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0027_ride_log.sql
arch -arm64 node ./node_modules/wrangler/bin/wrangler.js d1 execute DELAY_DB --remote --file=schema/0031_tra_crowd.sql
```

（`npx wrangler` 在這台機器是壞的，一律用上面的完整寫法。）

0001–0003 全部 `IF NOT EXISTS`，重跑無害。**這一步屬於上線批次，不在實作計畫的任何 task 裡。**

🔴 **0003 忘了套的症狀**：`/api/la/bind` 回 503 `bind_failed`（客戶端靜默忽略），
且 cron 每分鐘噴一則 `[cron la-push] 失敗: ... no such table: la_bindings`。
整個跟車即時動態功能完全不動，而前端看起來一切正常。

🔴 **0009 忘了套的症狀**：`/api/metro-wait/bind` 回 503 `bind_failed`（前端 `metroWaitBind()`
靜默忽略，卡片照開），且 cron 每分鐘噴一則 `[cron metro-wait] 失敗: ... no such table:
metro_wait_bindings`。**症狀在使用者端幾乎看不出來**——等車卡本來就能離線活著，只是動態島
永遠停在「進站」、追蹤時間到了也不會自動收卡，跟沒接推播長得一模一樣。
（`verify_metro_wait_push.mjs` 的 `G1(schema gate)` 會先擋下來：表不在就直接 abort，
欄位集合對不上就 FAIL，不會讓整批斷言在缺表的庫上假綠。）

🔴 **0010 忘了套的症狀**：與 0009 完全同形——`/api/tra-wait/bind` 回 503 `bind_failed`
（前端靜默忽略、卡片照開），cron 每分鐘噴一則 `[cron tw-push] 失敗: ... no such table:
tra_wait_bindings`。**使用者端一樣看不出來**：等站卡開卡時就把表訂時刻與當下誤點寫進卡片，
沒有推播只是「誤點分鐘從此不再更新、到站也不自動收卡」。
（`verify_tra_wait_push.mjs` 的 schema gate 同樣會先擋下來。）

🔴 **0012 忘了套的症狀**：`/api/la/bind` 的 INSERT 欄位清單**一律**帶 `journey_state`（不只寫入轉乘計畫時）⇒
**每一發綁定**都 `no such column` ⇒ 503 `bind_failed`，App 靜默忽略。本機卡片仍然會出現，所以「卡片看起來有開」，
但伺服器推播一發都不會來。**這就是正式庫實際發生過的事**：v0904d（09-04）上線到 09-24 00:17 補套之前，
iPhone 跟車卡的伺服器推播全停，期間 `la_bindings` 一直是 0 列。

🔴 **0013 忘了套的症狀**：`/api/tra-wait/bind` 的 INSERT 找不到 `prev_dep_sec` ⇒ 一律 503
`bind_failed`（前端靜默忽略、卡片照開），從此**連誤點更新都沒有**——比 0010 忘了套更隱蔽，
因為舊版 Worker 在同一個庫上是好的。**先套 0013 再部署新 Worker**；0013 是 `ALTER TABLE`，
重跑會報 `duplicate column name`（無害，代表已經套過）。

🔴 **0014 忘了套的症狀**（一次壞一整片，不是只有新功能）：
`/api/account-delete` 對**所有人**回 502（`bountyPurgeUid` 在同一個 batch 刪那四張新表，缺一張整批失敗，App 審查要求能刪帳號）；
`/api/bounty-board` **整個**回 503（SELECT 讀 `distinct_ok_users`，回應是 `public, s-maxage=60`、全站的看板都空掉）；
`/api/bounty-submit` 一律 503 `submit_failed`（INSERT 找不到 `bounty_samples.client`），`chips-me`／`garage-redeem`／`cloud-ride`／`bounty-merge` 一律 503；
每日估值 cron 丟錯（上架新單位讀 `bounty_seg_contrib`），判定 cron 寫貢獻與帳本那幾句也丟錯。
**先套 0014 再部署新 Worker**（ship-web 2.4 的正式庫 schema 守門人會擋下漏套）。0014 檔尾有兩句 `ALTER TABLE`，
重跑時第一句 `ALTER` 會報 `duplicate column name`（代表已經套過；`CREATE` 都排在 `ALTER` 之前）。
若正式庫在 `idx_seg_contrib_actor`／`idx_seg_contrib_first` 加進 0014 **之前**就套過它，另外單獨補這兩句（可重複執行；
重套整支 0014 要靠檔尾的 `ALTER` 報錯才停，前面的 `CREATE INDEX` 會不會跟著回滾沒有驗過，不要拿重套代替）：
`CREATE INDEX IF NOT EXISTS idx_seg_contrib_actor ON bounty_seg_contrib (actor);`
`CREATE INDEX IF NOT EXISTS idx_seg_contrib_first ON bounty_seg_contrib (seg_key, first_ok_at, actor);`
正式庫 schema 守門人（`scripts/verify_remote_schema.mjs`）缺哪一個索引就印哪一句的補法；主鍵／UNIQUE 的自動索引
（`sqlite_autoindex_<表>_<n>`）沒有 `CREATE INDEX` 可補，缺了要重建整張表，先停手。

🔴 **0015 忘了套的症狀**：與 0014 缺 `distinct_ok_users` 同形——`/api/bounty-board` **整個**回 503（SELECT 讀 `retired`，全站的看板都空掉）、
`/api/bounty-claim` 一律 503 `claim_failed`、每日估值 cron 讀板的第一句就丟錯（整支中止）、判定 cron 查板價那一句丟錯。
**先套 0015 再部署新 Worker**；0015 只有一句 `ALTER TABLE`，重跑會報 `duplicate column name`（無害，代表已經套過）。
已經套過 0014 的庫**不要拿重套 0014 代替**：0014 會在它自己的第一句 `ALTER` 就中斷，走不到任何接在後面的東西。

🔴 **0016 忘了套的症狀**：判定 cron 每一班車讀前次線組那一句、超量車標 suspect 那一句、標記已判定那一句都讀寫 `kept_d0`／`kept_d1`，缺欄整句失敗——
都排在點數、趟數、籌碼入帳之前，所以那班車什麼都不寫、樣本留在 pending、記一次出錯，補套之後下一發 cron 重判（不會永久漏發），
但套之前整支判定 cron 判不出任何一班車（路段懸賞的點數與籌碼全停）。
**先套 0016 再部署新 Worker**（ship-web 2.4 的正式庫 schema 守門人缺這兩欄會擋、印出套 0016）；0016 只有兩句 `ALTER TABLE`，重跑會報 `duplicate column name`（無害）。
套用順序：0014 → 0015 → 0016 → 0017。

🔴 **0017 忘了套的症狀**：v3 Worker 寫帳本、寫解鎖、讀錢包的每一句都提到 `unit`，缺欄整句失敗——`chips-me`、`garage-redeem`、`cloud-ride` 一律 503，`bounty-merge` 搬帳本那個 batch 也失敗；判定 cron 的錄程入帳那一句丟錯（排在標記已判定之前，樣本留在 pending、記一次出錯，補套之後下一發重判，不會永久漏發）。
**先套 0017 再部署 v3 的 Worker**；只有兩句 `ALTER TABLE`，重跑會報 `duplicate column name`（無害）。v2 的 Worker 在套過 0017 的庫上照常運作（它不寫 `unit`，預設值就是 `chip`）。

🔴 **0019 忘了套的症狀**：判定 cron 讀前次線組那一句與標記已判定那一句都讀寫 `kept_t0`／`kept_t1`，缺欄整句失敗——跟 0016 一樣整支判定 cron 判不出任何一班車（樣本留在 pending，補套之後下一發重判，不會永久漏發）。
**先套 0019 再部署新 Worker**（ship-web 2.4 的正式庫 schema 守門人缺欄會擋）；重跑會報 `duplicate column name`（無害）。

🔴 **0020 忘了套的症狀**：只有「資料可用」標記停擺——`bountyUsableCron` 挑班車那一句缺欄失敗、cron 印 `[cron bounty 可用] 失敗`，判定、點數、帳本都不受影響。
**先套 0020 再部署新 Worker**（ship-web 2.4 的正式庫 schema 守門人缺欄會擋）；重跑會報 `duplicate column name`（無害）。

🔴 **只有「已經用舊版 0003 建過表」的環境才要再依序套 0004／0005／0006**（本機 `.wrangler`、
開發庫）。`CREATE TABLE IF NOT EXISTS` 不會替既有的表補欄位，少了 `fail_streak` 會讓 cron
每分鐘噴 `no such column: fail_streak`。

🔴 **0005／0006 忘了套的症狀**：兩者都會在推播成功後那發 `UPDATE … SET last_obs_idx=?,
last_notice=?` 拋 `no such column`，落進 per-row 的 try/catch ⇒ cron **每分鐘每列噴一則**
`[cron la-push] 單列處理失敗`，且 `last_idx` 永遠不更新 ⇒ 同一張卡每分鐘重推一次。
噴得很大聲，但要知道去哪裡看。
（`verify_la_push_loop.mjs` 開頭的 `SCHEMA` 閘門會先擋下來：欄位缺一條就直接 FAIL，
不會讓整批斷言在缺欄位的庫上假綠。）

## 核對 0001 與正式庫

```bash
npx wrangler d1 execute DELAY_DB --remote --command "SELECT sql FROM sqlite_master WHERE type='table'"
```

核對過就把 `0001_existing_reconstructed.sql` 改名成 `0001_existing.sql` 並刪掉檔頭警告。

## 改結構的規矩

**不要再用 `wrangler d1 execute --command` 手打 DDL。** 既有三張表就是那樣建的，
結果是沒人知道正式庫的結構怎麼來、也無法在別的環境重建。新增或修改一律：
新開一個 `000N_描述.sql` → 本機 `node scripts/verify_bounty_schema.mjs` 綠 → 才套到正式庫。
**出貨鏈會擋漏套**：`ship_web.mjs` 第 2.4 步跑 `node scripts/verify_remote_schema.mjs`，唯讀查正式庫的建表語句，
這裡每支 `000N_*.sql` 的表與每一欄都要在；缺了就列出要補套哪一支並停下（這一步只讀；補套正式庫須先確認再手動執行）。
所以新 migration 的順序是：套正式庫 → 才出會用到它的 Worker（加欄位對舊程式碼無害）。

🔴 **曾有一個例外，2026-08-08 起已失效**：建表腳本還沒套到正式庫時，新欄位要就地補進那支
建表腳本，同時另開一支 `ALTER TABLE` 補丁給已經套過舊版的開發庫（`0004`／`0005`／`0006`
就是這個模式）。**`0003` 已於 2026-08-08 套上正式庫，該例外當場失效**——`0007` 起一律只能
新開檔案，不得再回頭改 `0003`。代價是新環境要依序跑 `0003` → `0007` → `0008`，這一點寫在上表。
