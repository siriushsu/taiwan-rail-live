import { withRailWeatherNotice } from './scripts/rail_weather_bulletin.mjs';
import { railAiScheduled, railAiStatus } from './scripts/rail_ai_status.mjs';
import { railPushScheduled, railPushRegister, railPushUnregister, railPushDecide } from './scripts/rail_push.mjs';
import { incidentList, incidentPost, incidentPurge, incidentScheduled } from './scripts/incident_report.mjs';
import { driveRank, driveRankPurge } from './scripts/drive_rank.mjs';
import { notifySchema, validNotifyDevice, setNotify, notifyScheduled } from './scripts/bounty_notify.mjs';
import { erasePlan, erasedKey, isJudging, ridesOf, sweepSteps, waitingOf } from './scripts/bounty_erase_core.mjs';
import { tripAsk, tripExplain, tripAskStatus, tripAskScheduled, tripAskPurge, normDevice } from './scripts/trip_ask.mjs';
import { WEATHER_CRON, weatherScheduled, weatherApi } from './scripts/weather_frames.mjs';
import { fetchThsrNews, thsrParseExtras, thsrMergeExtras } from './scripts/thsr_extra.mjs';
import { TRA_CANCEL_MAX, fetchTrcPage, fetchTrcTrain, trcParseList, trcParseDetail, trcParseNotice, trcParseTrain, traCancelClaims, traCancelKey, traCancelMatch, traCancelDecide, traStops, traStillRuns, traExtraTrains } from './scripts/tra_cancel.mjs';
import traScheduleSupplements from './scripts/tra_schedule_supplements.json' with { type: 'json' };
import { schedulePeriodOn } from './scripts/lib/schedule_period.mjs';
import { danhaiCompat } from './scripts/ntm_cars_compat.mjs';
import {createPlatformProxy} from './scripts/tra_platform_proxy.mjs';
import {
  TRTC_LEDGER_SCHEMA, buildTrtcModel, buildLedgerFromRaw,
  trtcOperatingState, trtcServiceDay, resolveBoardRows, claimBoardRows, collapseClaims,
  attachOfficialTimelines, segmentVehiclesFromCountdowns, alignSegmentsToVehicles,
  deriveSecondArrivals, applyNext2ToBoard,
  bindTracksToTrips, buildTripSetsByLineDir, joinBoardRowsToTrips, planTrtcTripBindingPersistence,
} from './scripts/trtc_board_ledger.mjs';
import { reduceOfficialRosterSelfHealing } from './scripts/trtc_official_roster.mjs';
import { laNextIdx, laObsIdx, laSchedIdx, laSchedStopping, laArrivalEpoch, laStaleDate, laJwt, laJwtReset, laTripVerdict, laTripPick } from './scripts/la_push_core.mjs';
import { tripImpact, parseIsoSec } from './scripts/trip_impact.mjs';
import {
  mwTrtcRows, mwLiveRows, mwMinutesAtFetch, mwCrowdByNo, mwContentState, mwStaleDate, mwShouldPush, mwApproachTickDue, mwTrtcDataAt,
  MW_LIVE_MAX_AGE_SEC,
} from './scripts/metro_wait_core.mjs';
import {
  twDelayFor, twEtaSec, twContentState, twShouldPush, twShouldEnd, twNextEndAt,
  twRunWindow, twRunTickDue, TW_MAX_TRACK_SEC,
} from './scripts/tra_wait_core.mjs';
import {
  TS_TOKEN_RE, TS_END_SLACK_MS, tsValidateBind,
  tsDelays, tsUpcoming, tsContentState, tsEndState, tsShouldPush, tsShouldEnd, tsStaleDateSec,
} from './scripts/trackside_core.mjs';
import { BUS_TRANSFER_SCHEMA, resolveBusLegVehicles, resolveBusRouteStops, resolveSpotRides, resolveStationN1, SPOT_REACH_M } from './scripts/bus_transfer_core.mjs';
import {
  BUS_STOP_INDEX_SCHEMA, busSearchMatch, nextTwoByRoute, parseBusStopIndexLine,
  parseDirectBulkUpdateTime, parseProviderConfig, providerForCity, resolveDirectBulkStop, resolveTdxStop,
} from './scripts/bus_live_core.mjs';
import { twDayStr, nextHolidaySpan, weekendBody } from './scripts/weekend_core.mjs';
import { replayBuildNet, replayDay } from './scripts/delay_replay.mjs';
import { tripPoints, priceOfNth, canRedeem, taipeiDay, cloudRideCounts, itemPrice, canCollect, stampsOn, stampsView, canClaimSet, STAMP_ID_RE,
  TRAIN_ITEM_ID_RE, saleRule, saleCheck, saleView, passItemRule, PASS_ITEM_ID_RE, wishRule, wishRoundAt, wishTally, WISH_ROUND_ID_RE, WISH_CAND_ID_RE,
  crowdBoostRule, lateShare, lateBonusPoints, lateStampRule } from './scripts/bounty_chips_core.mjs';

// Cloudflare Worker 入口:靜態資產(assets binding)+ /api/tra-live 台鐵即時動態代理
// + /api/tra-alert 台鐵營運通阻公告 + /api/thsr-alert 高鐵營運狀態公告(颱風停駛等)
// + /api/metro-alert 捷運營運狀態公告(五家聚合)
// + /api/hazard-alert NCDR 生效中災害示警(只當營運檢查觸發器,不參與列車名冊/位置)
// + /api/delay-stats 台鐵準點率統計(唯讀查 D1 預先算好的 blob,原樣回傳,不解析)
// + /api/bounty-erase 本人刪掉自己選的錄程(App 護照的「搭乘紀錄」)
// 金鑰只存在 Worker 環境變數(dashboard Variables and Secrets),前端不直連 TDX。
// 雙層快取護住 TDX 用量:PoP 邊緣快取 55 秒(workers.dev 網域上 Cache API 無效,
// 屆時靠 isolate 記憶體快取,約每 isolate 每分鐘 1 次)——用量恆定,不隨訪客數增加。
// ⚠️ 「不隨訪客數增加」只在「單一 colo」內成立:caches.default 與 isolate 記憶體都是
// 每個資料中心各一份,活躍 colo 每多一個,下面整組輪詢就再跑一份 ⇒ TDX 點數隨
// 「使用者地理分佈的廣度」線性上升,而不是隨「使用者人數」上升。2026-08-21 實測 /api/tra-live:
// 用戶全在台灣,卻分佈在 SJC 24,568／SIN 16,839／TPE 15,056／HKG 14,976／KHH 1,064 五個 colo。
// 2026-08-16:TDX 銅級 400 點在月中就燒到 80%(105% 即當月斷線),故對兩支流量大戶加 $select。
// $select 實測(2026-08-22 17:16 金鑰實打複驗):TrainLiveBoard 省 54.5%、Metro/LiveBoard 省
// 33.0~38.7%,筆數不變、巢狀 StationName.Zh_tw 等子欄位完整保留、外層 UpdateTime 照給。
// 公告類三支「不」加 $select——實測省 0~18%(公告本體才 0.2~0.4KB,流量不是它的成本;
// 它的成本在次數),加了只是徒增漏欄位風險。
// 🔴 這段止血原本是 a59cb81(2026-08-16 02:51 上線),4 小時 37 分後就被一次整包替換式部署
// 靜默退掉(那顆從未併進 main),之後約 90 次部署都沒有它 ⇒ 改動這幾行前先確認你的 base
// 有沒有落後 origin/main(git log HEAD..origin/main),它被退過一次。
const AUTH_URL = 'https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token';
// $select 欄位必須與下方 traLive() 取用的欄位一致:TrainNo/DelayTime/StationID/TrainStationStatus。
// 改這行前先確認消費端沒有新增欄位,否則會靜默拿到 undefined。外層 UpdateTime 不受 $select 影響
// (實測照給),mem.at 與前端的新鮮度診斷仍讀得到上游時戳。
const API_URL = 'https://tdx.transportdata.tw/api/basic/v3/Rail/TRA/TrainLiveBoard?%24select=TrainNo%2CDelayTime%2CStationID%2CTrainStationStatus&%24format=JSON';
const ALERT_URL = 'https://tdx.transportdata.tw/api/basic/v3/Rail/TRA/Alert?%24format=JSON';
// 高鐵營運狀態:TDX 僅 v2 有 Rail/THSR/AlertInfo(v3 為 404),回頂層陣列,正常時單筆「全線營運正常(Normal)」
const THSR_ALERT_URL = 'https://tdx.transportdata.tw/api/basic/v2/Rail/THSR/AlertInfo?%24format=JSON';

// ══ 憑證 subrequest 的 redirect 政策(2026-08-04 敵意稽核 C-1)═══════════════════════════
//
// 🔴 2026-08-04 23:36 事故:這條政策原本寫 `redirect: 'error'`,上線後正式站所有打 TDX 的端點
// 全部 502(tra-live／metro-live／三個 alert),十六分鐘後回滾。**Cloudflare Workers 的 fetch()
// 根本不接受 'error'**,runtime 在呼叫當下就丟:
//   Invalid redirect value, must be one of "follow" or "manual"
//   ("error" won't be implemented since it does not make sense at the edge;
//    use "manual" and check the response status code)
// ——與上游回不回 30x 完全無關,每一發都炸。當時的判準 verify_plus_redirect_policy.mjs 全綠,
// 因為它跑在本機 Node(Node 的 fetch **支援** 'error')且自己 mock 了「遇到 30x 才 reject」的
// Workers 語意——判準的行為模型與實作出自同一個誤解,結構上測不出來。
//
// 現行政策:一律 `redirect: 'manual'`,**呼叫端負責把非 2xx 擋掉**(本檔 20 處全部有 `!x.ok`
// 之類的全稱檢查;只認 `status === 401` 這種單點檢查是不夠的,擋不掉 302)。
// 安全目標不變:manual 不跟隨 ⇒ Authorization 不會被送到 redirect 目的地。
//
// 凡是帶著 secret／ID token／JWT assertion／OAuth bearer 出門的 subrequest,一律明確寫
// `redirect: 'manual'`。Cloudflare Workers 的 Request 文件逐字寫著:
//   "If the response is a redirect and the redirect mode is set to `follow` (see below), then all
//    headers will be forwarded to the redirect destination, even if the destination is a different
//    hostname or domain. This includes sensitive headers like `Cookie`, `Authorization`, or any
//    application-specific headers."
//   "The default for a new `Request` object is `follow`."
//   —— https://developers.cloudflare.com/workers/runtime-apis/request/
// 也就是說:上游只要回一個跨網域 30x,我們的 Authorization 就會原封不動送到那個網域,而且這件事
// 發生在**單一次 fetch() 內部**——resolveRcNextPage() 那種對 response body 做的白名單完全攔不到。
//
// 嚴重度的誠實定位:機制已由官方文件證實,但觸發要件是「上游(RevenueCat／Google／TDX)自己回一個
// 跨網域 30x」,不是攻擊者當下可控的。這些端點都是 JSON API、正常從不 redirect,所以改成 'manual'
// 幾乎零行為風險,而萬一真的發生就是 secret 全失守——代價極低、後果極大的縱深防禦。
//
// 不需要自己實作跳轉政策(逐跳解析、白名單比對 scheme/origin/path):沒有任何一支上游需要我們
// 跟隨 redirect,所以 manual ＋「非 2xx 一律當失敗」就夠了,30x 直接走既有的錯誤路徑。
// 不設的情形是**完全不帶憑證**的公開端點(本檔目前兩處:新北捷官網那支 ntmetroLive、NCDR 災害
// 示警那支),那裡 redirect 不會外洩任何東西,而對方是別人的網站、日後改用 30x 導向新路徑是完全
// 合理的事——不跟隨反而會在對方轉址那天讓那條資料源整個停擺。
// 判準:scripts/verify_plus_redirect_policy.mjs(行為模擬 30x ＋ 原始碼掃描所有 fetch 呼叫點)
// ＋ scripts/verify_worker_runtime_smoke.mjs(**在真 workerd 裡跑**——上面那個事故就是本機 Node
// 與 workerd 行為不同造成的,只有真 runtime 答得出來)。

// AUTH_URL 只在本機 --test-scheduled 驗證高鐵班表 cron 時經 env.TDX_AUTH_URL_OVERRIDE 覆寫,
// 好讓整條 ingest 路徑(含拿 token)在本機也能指向 fixture server、零真上游;正式環境永遠不會
// 設定這個變數(不在 wrangler.jsonc vars 裡),行為與改動前完全相同。
function authUrl(env) { return (env && env.TDX_AUTH_URL_OVERRIDE) || AUTH_URL; }

// ── TDX 權杖：跨 isolate 共用、同時只打一發、失敗後退避（2026-11-17）────────────────
// 取權杖的端點按來源 IP 限流（每分鐘 20 次，而 Cloudflare 的出口 IP 是跟別人共用的）。權杖原本只存在單一 isolate
// 的記憶體：每個冷的 isolate 都要自己打一次，排程一發裡約 8 個工作拿不到就各打各的。2026-11-16 11:00 起遠端機房
// 幾乎每一發都被回 429，排程側一天多拿不到權杖。現在：
//   ① 權杖連同到期時刻存一份在 D1（kv_blobs 的 TDX_TOKEN_KEY）。冷的 isolate 先讀它，夠新就直接用，不打 TDX。
//   ② 快到期（過了 tokRenewAt）誰先用到誰去換新並寫回 D1；換不到就繼續用手上還沒到期的那把。
//   ③ 同一個 isolate 同時只跑一發（tokInflight）。搭的可能是別的 request 發起的 I/O，發起者被取消時那一發永遠不會
//      結束，所以等待有上限、超齡放掉（理由同 traLiveInflight）。手上那把還能用時，只有發起換新的那個 request 等，
//      搭便車的直接拿手上那把走。
//   ④ 取不到之後 TDX_TOKEN_BACKOFF_MS 內不再打 TDX；手上沒有能用的權杖時每次仍重讀 D1（別的 isolate 可能換到了）。
//   ⑤ 呼叫端收到 401 只會把 tok 設成 null。tokLast 記著這個 isolate 採用的是哪一把，下一次進來就知道被拒的是它
//      （tokBad）：D1 裡還是同一把就不採用，重新去取並覆寫。前一把剛被拒（TDX_TOKEN_LATE_401_MS 內）tok 又被清掉，
//      多半是還帶著前一把的 request 的 401 慢到：不把現在這把也當成被拒，重讀 D1 把它接回來。
// 沒有 DELAY_DB、D1 出錯、卡住不回（tokD1）或那一列不是權杖時，D1 那一步當作沒有，照舊直接向 TDX 取。
// 守門人：scripts/verify_tdx_token_share.mjs。
const TDX_TOKEN_KEY = 'tdx_token';
const TDX_TOKEN_MIN_LEFT_MS = 60e3;         // 剩不到這麼久的權杖不再交出去
const TDX_TOKEN_RENEW_LEFT_MS = 30 * 60e3;  // 剩不到這麼久就先去換新（效期很短的權杖改成剩一半時）
const TDX_TOKEN_BACKOFF_MS = 30e3;          // 取不到之後，這麼久之內不再打 TDX
const TDX_TOKEN_WAIT_MAX_MS = 10e3;         // 一發最多等這麼久
const TDX_TOKEN_RECLAIM_MS = 12e3;          // 一發超過這麼久還沒結束就放掉重來（只比等待上限多一點：發起者被取消後不要讓大家多等）
const TDX_TOKEN_D1_WAIT_MS = 3e3;           // D1 那一步（讀、寫各一次）最多等這麼久；等不到就當作沒有 D1
const TDX_TOKEN_LATE_401_MS = 15e3;         // 前一把被拒之後這麼久之內 tok 又被清掉：當成前一把的 401 慢到
let tok = null, tokExp = 0;
let tokRenewAt = 0;     // 過了這個時刻就該換新
let tokLast = null;     // 這個 isolate 目前採用的那一把
let tokBad = null;      // 被 TDX 拒收的那一把
let tokBadAt = 0;       // 它是什麼時候被認定拒收的
let tokRetryAt = 0;     // 這個時刻之前不再打 TDX
let tokErr = null;      // 最近一次取不到的錯誤（退避期間丟同一個）
let tokInflight = null; // { p: 進行中的那一發, at: 起跑時刻 ms }
const tokUsable = () => !!tok && Date.now() < tokExp - TDX_TOKEN_MIN_LEFT_MS;
function tokAdopt(s) { tok = s.t; tokExp = s.exp; tokRenewAt = s.renew; tokLast = s.t; }
// D1 卡住不回時不可以拖住取權杖（D1 出問題不該連帶讓 TDX 也用不了）：超過上限當作讀到 null／沒寫成。
function tokD1(p) {
  let timer;
  return Promise.race([p, new Promise(resolve => { timer = setTimeout(() => resolve(null), TDX_TOKEN_D1_WAIT_MS); })])
    .finally(() => clearTimeout(timer));
}

async function getToken(env) {
  const now = Date.now();
  if (!tok && tokLast) {   // 呼叫端收到 401 把 tok 清掉了（見上方 ⑤）
    if (now - tokBadAt >= TDX_TOKEN_LATE_401_MS) { tokBad = tokLast; tokBadAt = now; }
    tokLast = null;
  }
  if (tokUsable() && (now < tokRenewAt || now < tokRetryAt)) return tok;
  if (tokInflight && now - tokInflight.at >= TDX_TOKEN_RECLAIM_MS) tokInflight = null;
  let mine = null;
  if (!tokInflight) {
    mine = { at: now, p: null };
    mine.p = tokRefresh(env).finally(() => { if (tokInflight === mine) tokInflight = null; }); // 被放掉的舊那發晚到，不可清掉接手的新那發
    tokInflight = mine;
  }
  const run = tokInflight;
  if (run !== mine && tokUsable()) return tok;   // 別的 request 已經在換新、手上這把還能用：不等它
  const left = run.at + TDX_TOKEN_WAIT_MAX_MS - now;
  let err = new Error('tdx auth timeout');
  if (left > 0) {
    let timer;
    err = await Promise.race([
      run.p.then(() => null, e => e),
      new Promise(resolve => { timer = setTimeout(() => resolve(err), left); }),
    ]);
    clearTimeout(timer);
  }
  if (tok && (!err || tokUsable())) return tok;   // 這一發成功，或沒成功但手上那把還沒到期
  throw err || new Error('tdx auth failed');
}

async function tokRefresh(env) {
  const db = env && env.DELAY_DB;
  if (db) {
    try {
      const row = await tokD1(db.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(TDX_TOKEN_KEY).first());
      const s = row && JSON.parse(row.v);
      if (s && typeof s.t === 'string' && s.t && s.t !== tokBad && Number.isFinite(s.exp) && Number.isFinite(s.renew)
        && s.exp > (tokUsable() ? tokExp : Date.now() + TDX_TOKEN_MIN_LEFT_MS)) tokAdopt(s);
    } catch (e) {}
  }
  const now = Date.now();
  if (tokUsable() && now < tokRenewAt) return;
  if (now < tokRetryAt) throw tokErr;
  try {
    const r = await fetch(authUrl(env), {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: env.TDX_CLIENT_ID,
        client_secret: env.TDX_CLIENT_SECRET,
      }),
      redirect: 'manual',
    });
    if (!r.ok) throw new Error('tdx auth ' + r.status);
    const d = await r.json();
    if (typeof d.access_token !== 'string' || !d.access_token) throw new Error('tdx auth 沒有 access_token');
    const at = Date.now(), life = (d.expires_in || 86400) * 1000;
    const s = { t: d.access_token, exp: at + life, renew: at + life - Math.min(TDX_TOKEN_RENEW_LEFT_MS, life / 2) };
    tokAdopt(s);
    tokRetryAt = 0;
    if (db) {
      try {
        await tokD1(db.prepare("INSERT OR REPLACE INTO kv_blobs(k,v,updated) VALUES(?,?,datetime('now'))").bind(TDX_TOKEN_KEY, JSON.stringify(s)).run());
      } catch (e) {
        console.warn('[tdx token] 寫不進 D1（這個 isolate 照用，別的 isolate 要自己取）:', (e && e.message) || String(e));
      }
    }
  } catch (e) {
    tokErr = e;
    tokRetryAt = Date.now() + TDX_TOKEN_BACKOFF_MS;
    throw e;
  }
}

const traPlatforms = createPlatformProxy({getToken,invalidateToken:()=>{tok=null;tokExp=0;}});

let mem = null, memAt = 0;
// 🔴 上游刷新的 in-flight 去重。加這一條的直接原因是 cron:laPushAll(跟車卡)與
//    traWaitPushAll(等站卡)是【並行】起跑的,兩邊都要 /api/tra-live。cron 每分鐘一發、
//    邊緣快取 s-maxage=55、mem 也是 55 秒 ⇒ 兩邊在同一瞬間都會是「剛好過期」,於是
//    【同一分鐘打兩次 TDX】。TDX 是點數制而且 105% 是硬斷線不是超額計費
//    (memory: tdx-points-quota),把同一份資料買兩次是純粹的浪費。
//    這一條同時也保護前景路徑(邊緣快取失效那一瞬間湧入的多個訪客本來也是各打各的)。
//    存 promise 而不是加鎖:Workers 是單執行緒事件迴圈,同步區段內指派＋讀取即是原子的。
// 🔴 2026-09-23 補:搭便車等的是【別的 request 發起的 I/O】。發起者被取消(訪客斷線、前端逾時 abort)時,
//    它的 fetch 跟著被取消、這個 promise 永遠不 settle、finally 永遠不跑 ⇒ 這個 isolate 之後每一次刷新
//    (含 cron 的跟車卡 laPushAll 與等站卡 traWaitPushAll)都會陪它卡到 15 分鐘被砍——同一晚北捷的
//    trtcLedgerModel 就是這樣把 cron 卡死的。所以分兩道上限:
//    · TRA_LIVE_WAIT_MAX_MS:任何人(含發起者自己)最多等到那一發起跑滿這麼久,等不到就走 catch 的舊值退路。
//      上限要留給 cron 處理列的時間:等站卡整輪預算 TW_TICK_BUDGET_MS 只有 30 秒。
//    · TRA_LIVE_RECLAIM_MS:那一發起跑滿這麼久還沒結束,才當發起者已死、放掉重刷。刻意 ≥ mem 的 55 秒:
//      上游卡住時每個 isolate 仍最多一個 mem 週期打一次 TDX,跟正常節奏一樣,不會因為重刷而多打
//      (兩道上限若相同,上游卡住時會變成每 20 秒重打一次——09-24 複審指出)。
//    活著的刷新一次 TDX 往返遠短於這兩個上限,正常情況仍是一次刷新只打一次 TDX。
//    守門人:scripts/verify_tra_live_inflight.mjs。
let traLiveInflight = null; // { p: 刷新的 promise, at: 起跑時刻 ms }
const TRA_LIVE_MEM_TTL_MS = 55e3;
const TRA_LIVE_WAIT_MAX_MS = 20e3;
const TRA_LIVE_RECLAIM_MS = 60e3;
const jsonRes = (obj, status, cc) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cc },
});

// 🔴 交給邊緣快取那一份,與回給使用者那一份,必須是【兩個各自獨立】的 Response——絕不可以
// `await edge.put(k, res.clone()); return res;`:clone 是把同一條 body 串流【分流】給兩個讀者,
// 快取那一份還沒寫完時,緊接著進來的請求 edge.match 就會讀走**半寫入的空 body**
// (2026-08-20 升正式站當下實測:冷啟填完快取後 151ms 的下一發回空字串,前端 JSON.parse 直接失敗)。
// 先把 body 定成一個不可變字串,再各自造一個 Response,就完全沒有分流。
// 🔴 呼叫端一律用 `return await ...` 而不是 `return ...`:這些呼叫幾乎都在 try 裡,少了 await,
// edge.put 丟出來的例外不會被同一層的 catch 接住,「上游掛掉退回舊值」那條退路就此失效。
const bodyResCached = async (edge, cacheKey, body, status, cc) => {
  const mk = () => new Response(body, {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cc },
  });
  await edge.put(cacheKey, mk());
  return mk();
};
// jsonRes 的「同時寫進邊緣快取」版本;參數順序刻意與 jsonRes 對齊,只在前面多了 edge 與 cacheKey。
const jsonResCached = (edge, cacheKey, obj, status, cc) => bodyResCached(edge, cacheKey, JSON.stringify(obj), status, cc);

// 只有真的收到 TDX 整輪看板才留存，不能以逐站變更紀錄、補上的本機時刻或錯誤退路回推。
// 同站點保留本輪及前 60 輪。每次真的刷新只存一包，所有開頁請求共用，不足五輪不回推。
const TRA_RECENT_MIN = 5, TRA_RECENT_ROUNDS = 60, TRA_RECENT_FRESH_MS = 150e3;
// 普通輪詢或 cron 可能先寫完當下快取。同 isolate 的首開讀者可共用尚未完成的
// 歷史寫入，但發起者取消時工作不一定會結束，過了讀取預算就不再沿用。
const TRA_RECENT_WAIT_MS = 180;
let traRecentPending = null;
const traRecentKey = request => new Request(new URL('/api/tra-live__recent_v2', request.url));
// 快取省去每一列重複的欄位名。缺欄的少數列保留物件，以免 JSON 把 undefined 轉成 null。
function packTraRecentRow(t) {
  const no = t.TrainNo, delay = t.DelayTime ?? null, sta = t.StationID, status = t.TrainStationStatus;
  return no === undefined || sta === undefined || status === undefined ?
    { no, delay, sta, status } : [no, delay, sta, status];
}
function unpackTraRecentRow(t) {
  if (!Array.isArray(t)) return t;
  const [no, delay, sta, status] = t;
  return { no, delay, sta, status };
}
function traSourceTime(at) {
  return typeof at === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(at) ? Date.parse(at) : NaN;
}
async function readTraRecent(edge, key) {
  const res = await edge.match(key);
  if (!res) return [];
  const frames = await res.json();
  return Array.isArray(frames) ? frames.slice(-1 - TRA_RECENT_ROUNDS) : [];
}
function validTraFrame(frame, day) {
  const src = traSourceTime(frame?.at), received = frame?.receivedMs;
  return Number.isFinite(src) && Number.isSafeInteger(received) && received >= src &&
    received - src <= TRA_RECENT_FRESH_MS && twDayFromMemAt(frame.at) === day &&
    twDayFromMemAt(new Date(received).toISOString()) === day &&
    Array.isArray(frame.trains) && frame.trains.length > 0;
}
// 以最新輪首見時間往前數，不因命中 55 秒快取而少掉最早一輪。
// 來源與收到時間都應為約一分鐘一輪，容許半分鐘抖動，缺輪不補。
function traRecentTail(frames, current) {
  const result = [], day = twDayFromMemAt(current.at);
  const continuous = ms => ms >= 30e3 && ms <= 90e3;
  let after = current;
  for (let i = frames.length - 1; i >= 0 && result.length < TRA_RECENT_ROUNDS; i--) {
    const f = frames[i];
    if (!validTraFrame(f, day)) break;
    const delta = traSourceTime(after.at) - traSourceTime(f.at);
    const received = after.receivedMs - f.receivedMs;
    if (!continuous(delta) || !continuous(received)) break;
    result.push(f);
    after = f;
  }
  return result.reverse();
}
async function rememberTraRecent(edge, key, d, receivedMs) {
  if (!Array.isArray(d.TrainLiveBoards) || !d.TrainLiveBoards.length) return [];
  const current = { at: d.UpdateTime, receivedMs, trains: d.TrainLiveBoards.map(packTraRecentRow) };
  if (!validTraFrame(current, twToday())) return [];
  const frames = await readTraRecent(edge, key);
  // 重送不能把首見時間洗成現在，晚到的舊請求也不能接到較新的歷史後方。
  if (traSourceTime(frames.at(-1)?.at) >= traSourceTime(current.at)) return frames;
  const next = [...traRecentTail(frames, current), current];
  await edge.put(key, jsonRes(next, 200, 'public, s-maxage=360'));
  return next;
}
async function cacheTraCurrent(edge, cacheKey, live) {
  return await jsonResCached(edge, cacheKey, { ...live, srv: Date.now() }, 200, 'public, s-maxage=55, stale-while-revalidate=300');
}
// 首開以原請求加 recent=1。歷史快取獨立於當下值，必須核對兩者的最新輪完全相符。
// 舊客戶端、每分鐘輪詢與推播照用原本的 55 秒快取，錯誤退路也不攜帶歷史。
async function withTraRecent(response, edge, key, job, brief) {
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); }
  catch { return new Response(text, { status: response.status, headers: response.headers }); }
  let receivedMs, recent = [], timer;
  try {
    const age = Date.now() - traSourceTime(body.at);
    if (age >= 0 && age <= TRA_RECENT_FRESH_MS) {
      const pending = traRecentPending;
      if (!job && pending?.key === key.url && pending.at === body.at && Date.now() < pending.until)
        job = pending.job;
      // 共用工作和直接讀取二選一。逾時或內容不符不再重試。
      const frames = await Promise.race([job || readTraRecent(edge, key),
        new Promise(resolve => { timer = setTimeout(() => resolve([]), TRA_RECENT_WAIT_MS); })]);
      const head = frames.at(-1);
      if (validTraFrame(head, twToday()) && head.at === body.at && head.receivedMs <= body.srv &&
          head.trains.length === body.trains.length && head.trains.every((row, i) => {
            const t = unpackTraRecentRow(row), b = body.trains[i];
            return t.no === b.no && t.sta === b.sta && t.status === b.status && (t.delay ?? 0) === b.delay;
          })) {
        receivedMs = head.receivedMs;
        const tail = traRecentTail(frames.slice(0, -1), head);
        // 短歷史也只接受連續且經過同一組快取核對的實報。舊版仍須滿五輪。
        if (tail.length >= TRA_RECENT_MIN || brief && tail.length) {
          recent = tail.map(f => ({ at: f.at, receivedMs: f.receivedMs, trains: f.trains.map(unpackTraRecentRow) }));
        }
      }
    }
  } catch { /* 冷啟、同站點快取不一致或讀取失敗，只使用當下值。 */ }
  finally { if (timer) clearTimeout(timer); }
  const short = recent.length > 0 && recent.length < TRA_RECENT_MIN;
  return jsonRes({ ...body, receivedMs, recent, ...(short ? {brief:true} : {}) }, response.status, 'private, no-store');
}

async function traLive(request, env, ctx) {
  // 用量埋點:前景分鐘計數器(cam/z 由前端輪詢帶,cache 命中與否都要記到)。觀測絕不可影響服務,例外整段吞掉。
  // 🔴 修復輪次1(Important 6):cron(laPushAll)內部呼叫帶 _src=cron,不是真人前景使用,
  // 不計入用量分析——否則每分鐘一筆合成的 cam='na' 假資料污染 railisland_usage(該 dataset
  // 正是用來算前景分鐘與成本的)。
  const reqUrl = new URL(request.url);
  if (env.USAGE && reqUrl.searchParams.get('_src') !== 'cron') {
    try {
      const camRaw = reqUrl.searchParams.get('cam');
      const cam = ['follow', 'amb', 'idle', 'theater'].includes(camRaw) ? camRaw : 'na';
      const z = parseInt(reqUrl.searchParams.get('z'), 10);
      const dev = /Mobile/.test(request.headers.get('user-agent') || '') ? 'm' : 'd';
      env.USAGE.writeDataPoint({ blobs: [cam, dev], doubles: [isNaN(z) ? 0 : z], indexes: [cam] });
    } catch (e) {}
  }
  const cacheKey = new Request(new URL('/api/tra-live', request.url), { method: 'GET' });
  // 🔴 「最後成功值」的 colo 級備份。mem/memAt 是模組層變數＝per-isolate,所以下面 catch 的
  // 「上游掛掉退回舊值」實際上取決於這一發剛好打到哪個 isolate:熱的回舊資料 200、冷的回硬 502。
  // 2026-08-25 TDX 對 Cloudflare 全網斷線兩小時,同一分鐘不同使用者拿到的東西完全不同,而
  // 「回 502」是其中最糟的一種——前端連「資料停在幾點」都無從顯示。這顆備份讓退路以 colo 為單位
  // 一致存在;資料齡照舊由 at 誠實帶出,可不可用交給前端 liveDataAgeMs() 判(它已有 30 分門檻)。
  const lastKey = new Request(new URL('/api/tra-live__lastgood', request.url), { method: 'GET' });
  const edge = caches.default;
  const brief = reqUrl.searchParams.get('brief') === '1';
  const wantRecent = reqUrl.searchParams.get('recent') === '1' && reqUrl.searchParams.get('_src') !== 'cron';
  let recentJob;
  const hit = await edge.match(cacheKey);
  if (hit) return wantRecent ? withTraRecent(hit, edge, traRecentKey(request), null, brief) : hit;
  try {
    if (!mem || Date.now() - memAt > TRA_LIVE_MEM_TTL_MS) {
      // 已經有人在刷了就搭他的便車(見 traLiveInflight 的註解)。失敗會照樣傳播給每一個
      // 等待者 ⇒ 下面 catch 的「回舊 mem」退路對搭便車的人一樣有效。
      // 超過 TRA_LIVE_RECLAIM_MS 還沒結束的那一發,發起者已死(I/O 被取消、永遠不會 settle):放掉重刷。
      if (traLiveInflight && Date.now() - traLiveInflight.at >= TRA_LIVE_RECLAIM_MS) traLiveInflight = null;
      if (!traLiveInflight) {
        const mine = { at: Date.now(), p: null };
        mine.p = (async () => {
          const r = await fetch(API_URL, { headers: { authorization: 'Bearer ' + await getToken(env) }, redirect: 'manual' });
          if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
          if (!r.ok) throw new Error('tdx api ' + r.status);
          const d = await r.json();
          const list = Array.isArray(d) ? d : d.TrainLiveBoards || [];
          mem = {
            at: d.UpdateTime || new Date().toISOString(),
            trains: list.map(t => ({ no: t.TrainNo, delay: t.DelayTime || 0, sta: t.StationID, status: t.TrainStationStatus })),
          };
          memAt = Date.now();
          // 逐站觀測事件擷取:只搭「真的刷新上游」這班順風車(cache 命中/mem 未過期都到不了這裡),零新增 TDX 呼叫
          recordStationEvents(mem, env, ctx);
          try {
            const key = traRecentKey(request);
            recentJob = rememberTraRecent(edge, key, d, memAt).catch(() => []);
            const pending = { key: key.url, at: d.UpdateTime, until: memAt + TRA_RECENT_WAIT_MS, job: recentJob };
            traRecentPending = pending;
            recentJob.then(() => { if (traRecentPending === pending) traRecentPending = null; });
            ctx?.waitUntil?.(recentJob);
          } catch { /* 歷史快取不影響即時看板。 */ }
          // 同一班順風車:更新 colo 級「最後成功值」。刻意【不】存 srv——srv 是時鐘偏差量測用的
          // 「回應產生當下的伺服器時鐘」,存進快取幾小時後再吐出來會讓前端誤判裝置時鐘偏差幾小時,
          // 所以取用時才現場補。丟背景不擋回應,失敗吞掉(這只是退路的退路)。
          const lastBody = JSON.stringify(mem);
          const putLast = edge.put(lastKey, new Response(lastBody, {
            status: 200,
            headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, s-maxage=21600' },
          })).catch(() => {});
          if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(putLast);
        })().finally(() => { if (traLiveInflight === mine) traLiveInflight = null; }); // 已被放掉的舊的那發晚到,不可清掉接手的新那發
        traLiveInflight = mine;
      }
      // 自己發起的或搭便車的,都最多等到那一發起跑滿 TRA_LIVE_WAIT_MAX_MS;等不到就丟例外走 catch 的舊值退路,
      // 絕不陪一個永遠不回來的 promise 卡到 15 分鐘。計時器用這個 request 自己的(發起者的已經跟它一起死了)。
      // 已超過等待上限、還沒到放掉門檻的那段時間裡進來的人,剩餘等待為 0 ⇒ 立刻回舊值,不重打 TDX。
      const ride = traLiveInflight;
      let timer;
      try {
        await Promise.race([ride.p, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('tdx live 刷新逾時')),
            Math.max(0, TRA_LIVE_WAIT_MAX_MS - (Date.now() - ride.at)));
        })]);
      } finally { clearTimeout(timer); }
    }
    // srv=本次回應產生當下的伺服器時鐘(epoch ms)。前端拿它跟 Date.now() 相減、取多次取樣的最小值,
    // 就量得出「裝置時鐘偏差」——裝置時鐘錯 N 分鐘會讓全部台鐵/高鐵位置與倒數整體偏 N 分鐘,
    // 而在此之前沒有任何訊號會告訴我們(nowSecOfDay 完全信任裝置時鐘)。
    // 🔴 刻意放在回應層而不是 mem 裡:上游掛掉時走下面的 catch 分支回舊 mem,那時 at 是舊的、
    // srv 仍是現在 ⇒ 前端才分得出「資料舊」與「時鐘錯」是兩件不同的事。
    // 邊緣快取重播只會讓 srv 落後(偏差被高估),不會領先 ⇒ 前端取最小值即可濾掉。
    const fresh = await cacheTraCurrent(edge, cacheKey, mem);
    return wantRecent ? withTraRecent(fresh, edge, traRecentKey(request), recentJob, brief) : fresh;
  } catch (e) {
    if (mem) return jsonRes({ ...mem, srv: Date.now() }, 200, 'public, s-maxage=15');
    // 本 isolate 從沒成功過(冷啟/重生),退到同 colo 的最後成功快照——這正是上游長時間斷線時
    // 最常見的情形,原本一律回 502 等於「斷線越久,拿不到任何資料的人越多」。
    try {
      const last = await edge.match(lastKey);
      if (last) {
        const d0 = await last.json();
        if (d0 && Array.isArray(d0.trains)) return jsonRes({ ...d0, srv: Date.now() }, 200, 'public, s-maxage=15');
      }
    } catch (e2) { /* 備份也讀不到就照舊回 502 */ }
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// ── 台鐵逐站觀測事件擷取:piggyback /api/tra-live 上游刷新,零新增 TDX 呼叫、零新增 cron ──
// 為「今日逐站歷程」「今日準點/誤點榜」累積資料。鐵則:記錄絕不可影響 tra-live 服務本身——
// diff 是純函式微秒級同步做完,只有 D1 寫入丟 ctx.waitUntil 背景跑,失敗整段吞掉(比照上方 USAGE 埋點精神)。
// POP 之間、isolate 重生造成的重複觀測,靠下面 upsert 的 PK(service_date,train_no,sta,status)天然去重。
// 同鍵再寫:delay、obs_at 不動(首見值);delay_max 只升不降;delay_last／obs_last(schema/0028)蓋成這次的值,
// 但觀測時刻比已存的早就不蓋(不同 isolate 的寫入可能晚到;時刻比不出來時照蓋)。
const STATION_EVENT_NEWER = 'IFNULL(julianday(excluded.obs_last) >= julianday(tra_station_events.obs_last), 1)';
const STATION_EVENT_UPSERT = 'INSERT INTO tra_station_events (service_date,train_no,sta,status,delay,delay_max,obs_at,delay_last,obs_last) VALUES (?,?,?,?,?,?,?,?,?)' +
  ' ON CONFLICT(service_date,train_no,sta,status) DO UPDATE SET' +
  ' delay_max = CASE WHEN excluded.delay_max > tra_station_events.delay_max THEN excluded.delay_max ELSE tra_station_events.delay_max END,' +
  ` delay_last = CASE WHEN ${STATION_EVENT_NEWER} THEN excluded.delay_last ELSE tra_station_events.delay_last END,` +
  ` obs_last = CASE WHEN ${STATION_EVENT_NEWER} THEN excluded.obs_last ELSE tra_station_events.obs_last END`;
let stEventsPrev = null; // train_no → {sta,status,delay};null=本 isolate 尚未播種(第一次刷新只播種、不寫事件)

// 台北今日 YYYY-MM-DD(台北無日光節約,固定 +8;沿用 isoFromDate 讀 UTC 欄位即得台北日)。
function twToday() { return isoFromDate(new Date(Date.now() + 8 * 3600 * 1000)); }
// mem.at(TDX UpdateTime)→台北服務日。帶 +08:00 的已是台北牆鐘,直接 slice 日期(不可再 +8);
// fallback 是 new Date().toISOString() 的 UTC ISO(以 Z / +00:00 結尾)→ +8 小時再取日期。
function twDayFromMemAt(at) {
  const s = String(at == null ? '' : at);
  if (s.includes('+08:00')) return s.slice(0, 10);
  const ms = Date.parse(s);
  return isoFromDate(new Date((Number.isNaN(ms) ? Date.now() : ms) + 8 * 3600 * 1000));
}

// 逐車 diff → 回傳「有變化、要寫的」車列 [{no,sta,status,delay}]。純函式:不碰 D1、不碰時間,供離線測試。
// prevMap=null 代表本 isolate 尚未播種 → 一律回 [](首輪只播種,避免 isolate 重生把整批當新事件)。
// 有變才發:prev 沒這車 / 換站 / 換狀態 / 誤點變動;no 或 sta 缺一律跳過(sta 空的觀測無意義)。
function diffTrains(prevMap, trains) {
  if (!(prevMap instanceof Map) || !Array.isArray(trains)) return [];
  const out = [];
  for (const t of trains) {
    const no = t && t.no != null ? String(t.no) : '';
    const sta = t && t.sta != null ? String(t.sta) : '';
    if (!no || !sta) continue;
    const p = prevMap.get(no);
    if (!p || p.sta !== sta || p.status !== t.status || p.delay !== t.delay) out.push({ no, sta, status: t.status, delay: t.delay });
  }
  return out;
}

// 當前 trains → 下輪 diff 的 prev 快照;與 diffTrains 用同一套 no/sta 有效性規則,避免兩邊漂移。
function snapshotTrains(trains) {
  const m = new Map();
  if (!Array.isArray(trains)) return m;
  for (const t of trains) {
    const no = t && t.no != null ? String(t.no) : '';
    const sta = t && t.sta != null ? String(t.sta) : '';
    if (!no || !sta) continue;
    m.set(no, { sta, status: t.status, delay: t.delay });
  }
  return m;
}

// 把本次刷新的變動寫進 D1。delay、delay_max、delay_last 都填當下誤點:新事件是首見值;同 PK 已存在時 upsert 只在
// 「當下誤點更大」才升 delay_max,delay_last 每次都換成最新的(見 STATION_EVENT_UPSERT)。整段 try/catch 吞掉。
function recordStationEvents(mem, env, ctx) {
  try {
    if (!env || !env.DELAY_DB || !mem || !Array.isArray(mem.trains)) return;
    const changed = diffTrains(stEventsPrev, mem.trains); // 首輪 prev=null → [](只播種)
    stEventsPrev = snapshotTrains(mem.trains);            // 即使本輪零事件也要更新快照當下輪基準
    if (!changed.length) return;
    const serviceDate = twDayFromMemAt(mem.at), obsAt = String(mem.at);
    const stmt = env.DELAY_DB.prepare(STATION_EVENT_UPSERT);
    const write = env.DELAY_DB.batch(changed.map(c => stmt.bind(serviceDate, c.no, c.sta, c.status, c.delay, c.delay, obsAt, c.delay, obsAt)));
    // D1 寫入丟背景不擋 tra-live 回應;ctx 可能為 undefined(防),rejection 一律吞掉不冒泡
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(write.catch(() => {}));
    else if (write && typeof write.catch === 'function') write.catch(() => {});
  } catch (e) {}
}

// 營運通阻公告:來源每 120 秒更新,快取 110 秒。正常時 TDX 回單筆 Status:1「全線營運正常」,
// 異常條目原樣帶出 Title/Description/Scope 等欄位,前端只轉述官方公告、不自行推定停駛班次
let alertMem = null, alertMemAt = 0;
async function traAlert(request, env) {
  const cacheKey = new Request(new URL('/api/tra-alert', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    // TTL 300s(2026-08-16 自 110s 上調,TDX 點數止血):公告變化以分鐘計,且本端點成本在
    // 「次數」不在流量(實測公告本體僅 0.2KB)。110→300s 省 63% 呼叫次數。
    if (!alertMem || Date.now() - alertMemAt > 300e3) {
      const r = await fetch(ALERT_URL, { headers: { authorization: 'Bearer ' + await getToken(env) }, redirect: 'manual' });
      if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
      if (!r.ok) throw new Error('tdx api ' + r.status);
      const d = await r.json();
      alertMem = {
        at: d.UpdateTime || new Date().toISOString(),
        alerts: (d.Alerts || []).map(a => ({
          title: a.Title, status: a.Status, desc: a.Description,
          level: a.Level, effect: a.Effect, reason: a.Reason,
          start: a.StartTime, end: a.EndTime,
          lines: ((a.Scope && a.Scope.Lines) || []).map(l => (l.LineName && (l.LineName.Zh_tw || l.LineName)) || l.LineID).filter(Boolean),
          stations: ((a.Scope && a.Scope.Stations) || []).map(s => (s.StationName && (s.StationName.Zh_tw || s.StationName)) || s.StationID).filter(Boolean),
        })),
      };
      alertMemAt = Date.now();
    }
    return await jsonResCached(edge, cacheKey, alertMem, 200, 'public, s-maxage=300, stale-while-revalidate=600');
  } catch (e) {
    if (alertMem) return jsonRes(alertMem, 200, 'public, s-maxage=30');
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// 高鐵營運狀態公告:正常時 TDX 回單筆「全線營運正常(Normal)」(AlertID 全零),標為 status:1 供前端濾除;
// 異常條目(颱風停駛等)標 status:0 帶出。輸出結構同 /api/tra-alert,前端 pollAlert 可共用。
let thsrAlertMem = null, thsrAlertMemAt = 0;
async function thsrAlert(request, env) {
  const cacheKey = new Request(new URL('/api/thsr-alert', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    if (!thsrAlertMem || Date.now() - thsrAlertMemAt > 300e3) {   // 2026-08-16 自 110s 上調(同 tra-alert)
      const r = await fetch(THSR_ALERT_URL, { headers: { authorization: 'Bearer ' + await getToken(env) }, redirect: 'manual' });
      if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
      if (!r.ok) throw new Error('tdx api ' + r.status);
      const d = await r.json();
      const list = Array.isArray(d) ? d : (d.AlertInfos || []);
      thsrAlertMem = {
        at: new Date().toISOString(),
        alerts: list.map(a => {
          const normal = /正常|Normal/.test(a.Title || '') || /^0*$/.test((a.AlertID || '').replace(/-/g, ''));
          return {
            title: a.Title, status: normal ? 1 : 0, desc: a.Description || '',
            start: (a.StartTime && !String(a.StartTime).startsWith('0001')) ? a.StartTime : '',
            end: a.EndTime || '', lines: ['高鐵'],
          };
        }),
      };
      thsrAlertMemAt = Date.now();
    }
    return await jsonResCached(edge, cacheKey, thsrAlertMem, 200, 'public, s-maxage=300, stale-while-revalidate=600');
  } catch (e) {
    if (thsrAlertMem) return jsonRes(thsrAlertMem, 200, 'public, s-maxage=30');
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// 台鐵營運通阻公告歷史（schema/0024 tra_alert_log）：給誤點原因分析用。TDX 只給「現在」的公告，沒存到就補不回來。
// 由 WEATHER_CRON 那一發每 5 分鐘呼叫（一個月約 8,600 次、約 6 點）。只比 Alerts 陣列（頂層 UpdateTime 每次都變）：
// 內容沒變、距上次看到又不到 ALERT_LOG_GAP_MS，就只延長 last_ms；否則新增一列，漏抓的時段不會被當成「一直是這份公告」。
// 「全線營運正常」那筆也照存，才分得出公告什麼時候解除。body 存 TDX 原文。
const ALERT_LOG_GAP_MS = 15 * 60e3;
async function archiveTraAlert(env, now = Date.now()) {
  const db = env.DELAY_DB;
  const r = await fetch(ALERT_URL, { headers: { authorization: 'Bearer ' + await getToken(env) }, redirect: 'manual' });
  if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
  if (!r.ok) throw new Error('tdx api ' + r.status);
  const text = await r.text();
  const alerts = JSON.parse(text).Alerts;
  if (!Array.isArray(alerts)) throw new Error('tdx alert 沒有 Alerts 陣列');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(alerts)));
  const hash = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  const last = await db.prepare('SELECT first_ms, last_ms, hash FROM tra_alert_log ORDER BY first_ms DESC LIMIT 1').first();
  if (last && last.hash === hash && now - last.last_ms <= ALERT_LOG_GAP_MS) {
    await db.prepare('UPDATE tra_alert_log SET last_ms = ? WHERE first_ms = ?').bind(now, last.first_ms).run();
    return { alerts: alerts.length, extended: last.first_ms };
  }
  await db.prepare('INSERT INTO tra_alert_log (first_ms, last_ms, hash, body) VALUES (?, ?, ?, ?)').bind(now, now, hash, text).run();
  return { alerts: alerts.length, inserted: now };
}

// 災害示警觸發器:NCDR 官方「生效中的示警」總 JSON,免 key、每分鐘更新。
// 這層只回答「現在有沒有值得加強監看的外部事件」；不把災害推定成鐵路異常，更不會改列車名冊或位置。
// 用總 feed 一次抓回再篩選，避免颱風/地震/降雨/雷雨四支各打一次而放大 NCDR 流量。
const NCDR_ACTIVE_HAZARD_URL = 'https://alerts.ncdr.nat.gov.tw/JSONAtomFeeds.ashx';
const HAZARD_TYPES = [
  '土石流及大規模崩塌', '颱風', '地震', '雷雨', '降雨', '強風', '海嘯', '淹水', '火山',
];
const HAZARD_MEM_TTL_MS = 60e3;
const HAZARD_FAIL_TTL_MS = 30e3;
const HAZARD_FETCH_TIMEOUT_MS = 8e3;
const HAZARD_REFRESH_RECLAIM_MS = HAZARD_MEM_TTL_MS;
const HAZARD_MONITOR_TIMEOUT_MS = 12e3;
let hazardMem = null, hazardMemAt = 0, hazardRefresh = null, hazardFailAt = 0;

function ncdrText(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (Array.isArray(value)) return value.map(ncdrText).find(Boolean) || '';
  if (typeof value === 'object') return ncdrText(value['#text'] ?? value._ ?? value['@term'] ?? value.term ?? value.name ?? value.title);
  return '';
}

// NCDR JSON feed 的 effective/expires 實測會是「2026/7/23 下午 11:30:00」；Date.parse 在不同
// runtime 對中文上午/下午不一致，所以明確換成 UTC epoch。ISO 8601 則先交給 Date.parse。
function ncdrTimeMs(value) {
  const text = ncdrText(value);
  if (!text) return null;
  const direct = Date.parse(text);
  if (Number.isFinite(direct)) return direct;
  const m = text.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s*(上午|下午)\s*(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  let hour = Number(m[5]) % 12;
  if (m[4] === '下午') hour += 12;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hour, Number(m[6]), Number(m[7] || 0)) - 8 * 3600e3;
}

function ncdrHazardType(entry) {
  const categories = Array.isArray(entry && entry.category) ? entry.category : [entry && entry.category];
  const text = categories.map(ncdrText).filter(Boolean).concat(ncdrText(entry && entry.title)).join(' ');
  return HAZARD_TYPES.find(type => text.includes(type)) || null;
}

// 官方 Atom extension 在 XML/部分 JSON 轉換器會保留 cap: 前綴；舊版總 JSON 則可能攤平成無前綴鍵。
// 兩種都讀，但缺欄位不猜：狀態或有效期無法確認的 entry 不得觸發正式監看。
function ncdrField(entry, name) {
  return entry && (entry[`cap:${name}`] ?? entry[name]);
}

function normalizeNcdrHazards(feed, nowMs = Date.now()) {
  const root = feed && feed.feed && typeof feed.feed === 'object' ? feed.feed : feed;
  const entries = Array.isArray(root && root.entry) ? root.entry : (root && root.entry ? [root.entry] : []);
  const hazards = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const status = ncdrText(ncdrField(entry, 'status'));
    const msgType = ncdrText(ncdrField(entry, 'msgType'));
    if (status !== 'Actual') continue; // 缺 status 也 fail-closed；Test/Exercise/Draft 不可喚醒正式監看
    if (!/^(Alert|Update)$/i.test(msgType)) continue; // Cancel/Error/Ack 與缺值都不可沿用成有效示警
    const type = ncdrHazardType(entry);
    if (!type) continue;
    const effective = ncdrText(ncdrField(entry, 'effective'));
    const expires = ncdrText(ncdrField(entry, 'expires'));
    const effectiveMs = ncdrTimeMs(effective), expiresMs = ncdrTimeMs(expires);
    if (!Number.isFinite(effectiveMs) || !Number.isFinite(expiresMs)) continue;
    if (effectiveMs > nowMs || expiresMs <= nowMs) continue;
    const id = ncdrText(entry.id);
    if (!id) continue; // 沒穩定 id 無法在前端去重，fail-closed 不觸發
    hazards.push({
      id, type, title: ncdrText(entry.title) || type,
      updated: ncdrText(entry.updated), effective, expires,
      effectiveAt: new Date(effectiveMs).toISOString(), expiresAt: new Date(expiresMs).toISOString(),
    });
  }
  return hazards.sort((a, b) => a.id.localeCompare(b.id));
}

function resetHazardMem() {
  if (hazardRefresh && hazardRefresh.controller) hazardRefresh.controller.abort();
  hazardMem = null; hazardMemAt = 0; hazardRefresh = null; hazardFailAt = 0;
}

function refreshHazardMem(env, {
  waitMaxMs = HAZARD_FETCH_TIMEOUT_MS,
  reclaimMs = HAZARD_REFRESH_RECLAIM_MS,
  now = Date.now,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
} = {}) {
  // 跟台鐵即時刷新相同，inflight 同時記 owner 與起跑時間：發起 request 被取消時，底層 I/O 及它的
  // timer 都可能永遠不 settle。每位搭車者只等這一輪剩餘的 waitMaxMs；滿一個正常刷新週期後才放掉，
  // 避免來源卡住時反而比正常節拍更密集重打。identity guard 則防舊輪晚到清掉或覆寫接手的新輪。
  let ride = hazardRefresh;
  if (ride && now() - ride.at >= reclaimMs) {
    if (hazardRefresh === ride) {
      ride.controller.abort();
      hazardRefresh = null;
    }
    ride = null;
  }
  if (!ride) {
    const controller = new AbortController();
    const mine = { at: now(), controller, p: null };
    hazardRefresh = mine;
    let deadlineTimer;
    const work = Promise.resolve().then(async () => {
      const sourceUrl = (env && env.NCDR_ALERT_URL) || NCDR_ACTIVE_HAZARD_URL; // 測試可注入本機 fixture；正式環境不設即鎖官方源
      const r = await fetch(sourceUrl, { headers: { accept: 'application/json' }, signal: controller.signal });
      if (!r.ok) throw new Error('ncdr api ' + r.status);
      const d = await r.json();
      const root = d && d.feed && typeof d.feed === 'object' ? d.feed : d;
      return {
        at: ncdrText(root && root.updated) || new Date().toISOString(), observedAt: new Date().toISOString(),
        source: 'NCDR', stale: false, hazards: normalizeNcdrHazards(d, Date.now()),
      };
    });
    const deadline = new Promise((_, reject) => {
      deadlineTimer = setTimer(() => {
        controller.abort();
        reject(new Error('ncdr timeout'));
      }, waitMaxMs);
    });
    mine.p = Promise.race([work, deadline])
      .then(next => {
        if (hazardRefresh === mine) {
          hazardMem = next; hazardMemAt = Date.now(); hazardFailAt = 0;
        }
      })
      .catch(e => {
        if (hazardRefresh === mine) hazardFailAt = Date.now();
        throw e;
      })
      .finally(() => {
        clearTimer(deadlineTimer);
        if (hazardRefresh === mine) hazardRefresh = null;
      });
    ride = mine;
  }
  let waiterTimer;
  return Promise.race([
    ride.p,
    new Promise((_, reject) => {
      waiterTimer = setTimer(() => reject(new Error('ncdr refresh wait timeout')),
        Math.max(0, waitMaxMs - (now() - ride.at)));
    }),
  ]).finally(() => clearTimer(waiterTimer));
}

async function hazardAlert(request, env) {
  const cacheKey = new Request(new URL('/api/hazard-alert', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    if (!hazardMem || Date.now() - hazardMemAt > HAZARD_MEM_TTL_MS) {
      if (!hazardMem && hazardFailAt && Date.now() - hazardFailAt < HAZARD_FAIL_TTL_MS) throw new Error('ncdr cooldown');
      await refreshHazardMem(env);
    }
    return await jsonResCached(edge, cacheKey, hazardMem, 200, 'public, s-maxage=60, stale-while-revalidate=60');
  } catch (e) {
    // NCDR 短暫失敗時沿用 isolate 內最後成功狀態並明標 stale；不要因一輪 429 就把仍生效的監看關掉。
    if (hazardMem) {
      const now = Date.now();
      const hazards = hazardMem.hazards.filter(h => {
        const expires = ncdrTimeMs(h.expiresAt || h.expires);
        return Number.isFinite(expires) && expires > now;
      });
      return await jsonResCached(edge, cacheKey, { ...hazardMem, stale: true, hazards }, 200, 'public, s-maxage=30');
    }
    // 冷啟動失敗也短暫負向快取；仍回 502，前端會保留舊狀態，不把「來源掛掉」解讀成「災害解除」。
    return await jsonResCached(edge, cacheKey, { error: 'hazard_not_ready' }, 502, 'public, s-maxage=30');
  }
}

// 每分鐘 cron 先看災害；有生效事件才喚醒三個既有官方營運公告端點。端點自己的 110 秒雙層快取
// 仍是上游節流閘，所以 cron 每分鐘執行不等於每分鐘重打 TDX。北捷列車資料則沿用同一分鐘本來就會跑的
// trtcLedgerScheduled，不因災害多打一份上游，也不把災害訊號混進列車存在性。
async function hazardMonitorScheduled(event, env) {
  const base = 'https://railisland.tw';
  const r = await hazardAlert(new Request(base + '/api/hazard-alert'), env);
  if (!r.ok) throw new Error('hazard api ' + r.status);
  const d = await r.json();
  const hazards = Array.isArray(d && d.hazards) ? d.hazards : [];
  if (!hazards.length) return { active: 0, announcements: false };
  const settled = await Promise.allSettled([
    traAlert(new Request(base + '/api/tra-alert'), env),
    thsrAlert(new Request(base + '/api/thsr-alert'), env),
    metroAlert(new Request(base + '/api/metro-alert'), env),
  ]);
  return { active: hazards.length, announcements: true,
    failed: settled.filter(x => x.status === 'rejected' || !(x.value && x.value.ok)).length };
}

function hazardMonitorWithTimeout(event, env, timeoutMs = HAZARD_MONITOR_TIMEOUT_MS) {
  let timer;
  return Promise.race([
    hazardMonitorScheduled(event, env),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('hazard timeout')), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
}

// 捷運營運狀態公告:TDX v2 Rail/Metro/Alert/{op},僅五家有端點(新北捷運/淡海/安坑輕軌無此 API)。
// 正常條目(如中捷例行「正常營運」)標 status:1 供前端濾除;颱風調整班距/異常等帶出。
// 每筆附 sys(前端系統 id)供捷運分頁按勾選中的系統過濾。輸出結構同 /api/tra-alert。
const METRO_ALERT_OPS = [
  { op: 'TRTC', sys: 'mrt', label: '台北捷運' },
  { op: 'KRTC', sys: 'krtc', label: '高雄捷運' },
  { op: 'KLRT', sys: 'krtc', label: '高雄輕軌' },
  { op: 'TYMC', sys: 'tymc', label: '桃園機捷' },
  { op: 'TMRT', sys: 'tmrt', label: '台中捷運' },
];

// 單一營運者「上次成功結果」留存(2026-07-17 修法:上游一次抖動失敗會讓 metroAlertMem 整批
// 快取 alerts:[],連帶把還活著的事故公告吃掉數分鐘,被高雄輕軌一次實際事故撞到)。某營運者
// 本輪 fetch 失敗時,若留存 ≤30 分鐘內就沿用,超過才回空——這層記的是「每個營運者各自」
// 最後一次成功的結果,與整體 metroAlertMem 的 110s 快取是不同層,互不影響。
const metroAlertOpMem = new Map(); // op → { list, at }
const METRO_ALERT_STALE_MS = 30 * 60e3;
function metroAlertOpFallback(prev, nowMs) {
  if (prev && nowMs - prev.at <= METRO_ALERT_STALE_MS) return prev.list;
  return [];
}

// 桃園機捷新聞稿(TDX v2 Rail/Metro/News/TYMC):Alert 端點對「設備異常」等事後才澄清的事故
// 常常全程回「正常營運」,News 事後新聞稿是唯一機器可讀痕跡(2026-07-17 A6 站設備異常案實測:
// Alert 全程正常,News 延遲約 2 小時補發新聞稿)。只接 TYMC,其他家 News 全是行銷內容不接。
// 獨立 10 分鐘快取(News 更新慢,不跟著 Alert 的 110s 打);失敗沿用舊值,無舊值就略過,
// 不影響 Alert 聚合。
const TYMC_NEWS_URL = 'https://tdx.transportdata.tw/api/basic/v2/Rail/Metro/News/TYMC?%24top=30&%24format=JSON';
const METRO_NEWS_TTL_MS = 10 * 60e3;
const METRO_NEWS_RECENT_MS = 24 * 3600e3;
const METRO_NEWS_DESC_MAX = 300;
const METRO_NEWS_INCIDENT_RE = /異常|延誤|誤點|事故|暫停|中斷|停駛|疏運|故障/;

// UpdateTime(不用 PublishTime——實測 PublishTime 只給日期 00:00:00,不可信)是否在 24 小時內。
function isRecentNews(updateTimeIso, nowMs) {
  const ms = Date.parse(updateTimeIso);
  if (!Number.isFinite(ms)) return false;
  return Math.abs(nowMs - ms) <= METRO_NEWS_RECENT_MS;
}
// 標題是否為事故類新聞稿(排除行銷/活動類)。
function isIncidentNewsTitle(title) {
  return typeof title === 'string' && METRO_NEWS_INCIDENT_RE.test(title);
}
// 去 HTML 標籤、把換行(\r\n)與連續空白壓成單一空白,超長截斷加刪節號。
function stripHtmlAndTruncate(html, maxLen) {
  if (typeof html !== 'string') return '';
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > maxLen ? text.slice(0, maxLen) + '…' : text;
}
// 標題不含「新聞稿」字樣就前綴【官方新聞稿】,讓前端能區分事後公告與即時通阻;含了就不重複加。
function formatNewsTitle(title) {
  const t = String(title || '');
  return t.includes('新聞稿') ? t : '【官方新聞稿】' + t;
}
// 單筆 TDX News 項目 → 與現有 alert 條目相容的結構。
function mapNewsToAlert(item) {
  return {
    title: formatNewsTitle(item.Title),
    status: 0,
    desc: stripHtmlAndTruncate(item.Description, METRO_NEWS_DESC_MAX),
    start: item.UpdateTime, end: '', lines: [],
    sys: 'tymc', sysLabel: '桃園機捷', news: true,
  };
}
// 篩選(UpdateTime 24 小時內 + 標題含事故關鍵字,全部成立才帶出)+ 轉換。
function filterAndMapNews(items, nowMs) {
  if (!Array.isArray(items)) return [];
  return items
    .filter(it => it && isRecentNews(it.UpdateTime, nowMs) && isIncidentNewsTitle(it.Title))
    .map(mapNewsToAlert);
}

let tymcNewsMem = null, tymcNewsMemAt = 0;
async function fetchTymcNewsAlerts(token) {
  if (tymcNewsMem && Date.now() - tymcNewsMemAt <= METRO_NEWS_TTL_MS) return tymcNewsMem;
  try {
    const r = await fetch(TYMC_NEWS_URL, { headers: { authorization: 'Bearer ' + token }, redirect: 'manual' });
    if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
    if (!r.ok) throw new Error('tdx api ' + r.status);
    const d = await r.json();
    const list = Array.isArray(d) ? d : (d.Newses || d.News || d.NewsList || []);
    tymcNewsMem = filterAndMapNews(list, Date.now());
    tymcNewsMemAt = Date.now();
    return tymcNewsMem;
  } catch (e) {
    return tymcNewsMem || []; // 失敗沿用舊值;無舊值就略過,不影響 Alert 聚合
  }
}

// 自訂公告管道（前端 renderAlertDetail 認 self / sig；sig 固定 ⇒ 按掉不會重彈）。
// 2026-08-17 的「班表推估」公告已於 2026-08-22 撤除（正式站早已恢復官方即時名冊，公告與現況矛盾）。
const TRTC_SCHEDULE_MODE_NOTICE = [];
let metroAlertMem = null, metroAlertMemAt = 0;
async function metroAlert(request, env) {
  const cacheKey = new Request(new URL('/api/metro-alert', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    // TTL 300s(2026-08-16 自 110s 上調):本端點是次數最大單項——每輪對 5 個營運者各發一次,
    // 110s 時 3,925 次/日(佔我方 TDX 呼叫 29%),300s 後降到 1,440 次/日。
    if (!metroAlertMem || Date.now() - metroAlertMemAt > 300e3) {
      const token = await getToken(env);
      const [parts, newsAlerts] = await Promise.all([
        Promise.all(METRO_ALERT_OPS.map(async ({ op, sys, label }) => {
          try {
            const r = await fetch(`https://tdx.transportdata.tw/api/basic/v2/Rail/Metro/Alert/${op}?%24format=JSON`,
              { headers: { authorization: 'Bearer ' + token }, redirect: 'manual' });
            if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
            if (!r.ok) throw new Error('tdx api ' + r.status);
            const d = await r.json();
            const list = (d.Alerts || []).map(a => {
              const normal = /正常營運|營運正常|正常行駛/.test(a.Title || '');
              return {
                title: a.Title, status: normal ? 1 : 0, desc: a.Description || '',
                reason: a.Reason, effect: a.Effect,
                start: (a.StartTime && !String(a.StartTime).startsWith('0001')) ? a.StartTime : '',
                end: (a.EndTime && !String(a.EndTime).startsWith('0001')) ? a.EndTime : '',
                lines: ((a.Scope && a.Scope.Lines) || []).map(l => (l.LineName && (l.LineName.Zh_tw || l.LineName)) || l.LineID).filter(Boolean),
                sys, sysLabel: label,
              };
            });
            metroAlertOpMem.set(op, { list, at: Date.now() });
            return list;
          } catch (e) {
            // 單一營運者失敗不再靜默回空:沿用該營運者 ≤30 分鐘內的上次成功結果(見上方 metroAlertOpFallback)
            return metroAlertOpFallback(metroAlertOpMem.get(op), Date.now());
          }
        })),
        fetchTymcNewsAlerts(token),
      ]);
      metroAlertMem = { at: new Date().toISOString(),
        alerts: TRTC_SCHEDULE_MODE_NOTICE.concat(parts.flat(), newsAlerts) };
      metroAlertMemAt = Date.now();
    }
    return await jsonResCached(edge, cacheKey, metroAlertMem, 200, 'public, s-maxage=300, stale-while-revalidate=600');
  } catch (e) {
    if (metroAlertMem) return jsonRes(metroAlertMem, 200, 'public, s-maxage=30');
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// 捷運到站看板(TDX Metro LiveBoard,上游 30-60 秒更新):前端把動畫錨定到官方看板倒數用。
// op 依前端系統 id 聚合:mrt=TRTC、krtc=KRTC+KLRT、tymc=TYMC(新北捷/中捷無此 API)。
// 北捷特性:只在列車即將進站時發佈(EstimateTime 幾乎全 0),桃捷/高捷/輕軌為全站倒數。
// 雙層快取比照 tra-live:有人看才打上游,用量恆定不隨訪客數增加。$top 必帶(TDX 預設截斷 30 筆)。
const METRO_LIVE_OPS = { mrt: ['TRTC'], krtc: ['KRTC', 'KLRT'], tymc: ['TYMC'] };
const metroLiveMem = new Map(); // sys → { data, at }
async function metroLive(request, env, sys) {
  const cacheKey = new Request(new URL('/api/metro-live?sys=' + sys, request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  const stale = metroLiveMem.get(sys);
  try {
    // TTL 115s(v0716c 自 55s 上調):全台同框(預設視圖+24/7 直播分頁)也套校正後,55s 會讓上游翻倍貼爆 TDX 銅級點數;
    // shift 是逐線中位數、變化以分鐘計,前端 60s 輪詢下實際約每 2 分鐘拿到新值,無感差異
    if (!stale || Date.now() - stale.at > 115e3) {
      const token = await getToken(env);
      const parts = await Promise.all(METRO_LIVE_OPS[sys].map(async op => {
        // $select 欄位須與下方 map() 取用的一致(LineID/StationName/DestinationStationName/
        // EstimateTime/ServiceStatus，以及 KLRT 的 TripHeadSign/SrcUpdateTime、TYMC 的 SrcUpdateTime);
        // 巢狀的 .Zh_tw 子欄位選父層即可,實測完整保留。
        // ⚠️ TDX 對本端點的 EstimateTime 直接無視 $select(列不列都照回)⇒ 針對它做的突變測試
        // 不會變紅,那不代表判準沒牙,是上游根本不理你。
        const select = 'LineID,StationName,DestinationStationName,EstimateTime,ServiceStatus' +
          (op === 'KLRT' ? ',TripHeadSign,SrcUpdateTime' : op === 'TYMC' ? ',SrcUpdateTime' : '');
        const r = await fetch(`https://tdx.transportdata.tw/api/basic/v2/Rail/Metro/LiveBoard/${op}?%24top=5000&%24select=${encodeURIComponent(select)}&%24format=JSON`,
          { headers: { authorization: 'Bearer ' + token }, redirect: 'manual' });
        if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
        if (!r.ok) throw new Error('tdx api ' + r.status);
        const d = await r.json();
        return (Array.isArray(d) ? d : []).map(x => ({
          l: x.LineID,
          s: (x.StationName && x.StationName.Zh_tw) || '',
          d: (x.DestinationStationName && x.DestinationStationName.Zh_tw) || '',
          e: x.EstimateTime,   // 到站倒數(整數分鐘,可 null)
          st: x.ServiceStatus, // 0=正常 1=未發車 2=交管不停 3=末班已過 4=未營運
          ...(op === 'KLRT' ? {
            dir: x.TripHeadSign && typeof x.TripHeadSign === 'object'
              ? (x.TripHeadSign.Zh_tw || '') : (x.TripHeadSign || ''),
            su: x.SrcUpdateTime,
          } : {}),
          ...(op === 'TYMC' ? { su: x.SrcUpdateTime } : {}), // 前端照它起算倒數(見 index.html 的 tymcSourceEpoch)
          op,
        }));
      }));
      metroLiveMem.set(sys, { data: { at: new Date().toISOString(), rows: parts.flat() }, at: Date.now() });
    }
    return await jsonResCached(edge, cacheKey, metroLiveMem.get(sys).data, 200, 'public, s-maxage=110, stale-while-revalidate=240');
  } catch (e) {
    if (stale) return jsonRes(stale.data, 200, 'public, s-maxage=15');
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// ── 新北捷官網列車動態代理(trainstatus.ntmetro.com.tw,免金鑰) ──
// 環狀線=逐車軌道區間佔用、淡海/安坑=逐站到站倒數。查詢頻率的上限是全站合計淡海、安坑約每 55 秒一次、
// 環狀線約每 60 秒一次。NTM_LIVE_MIN_GAP_MS 就是這個下限,不准為了倒數更即時而調短
// (9/30 曾改成 18 秒,10/5 調回;scripts/verify_ntm_worker.mjs 會擋)。
// 全站只由一個出口查詢(2026-10-05):正常情況下官網只收得到 NtmPoller 那顆 Durable Object 發出的查詢,
// 各 colo 只向它要最近那一份(見下方 ntmPollerLive／NtmPoller)。下面這套 per-colo 把關降為退路:
// DO 沒綁定或落點在禁區時直接用;一時拿不到(重置、暫時性錯誤、逾時)先回上一份撐一個間隔,同一個 isolate
// 連續兩個間隔都拿不到才用——退路一樣有間隔,不會變成無節流直打。每次真的打官網都記一筆(NTM_UPSTREAM)。
// 退路的把關:間隔從「上次開始打上游」起算,成功、失敗、上游回空、逾時都算一次。打上游之前先佔位:同一個 isolate 裡
// 之後進來的請求看到記憶體的佔位,同一個 colo 的其他 isolate 看到邊緣那份佔位,都回上一份資料、不再打。
// 所以上游慢、掛住、或發起的訪客中途斷線,都不會讓後面的請求各打一次。
// 退路的限制:(1) 佔位寫進邊緣之前那幾毫秒內,別的 isolate 仍可能各打一次(DO 一直拿不到、又剛好重置時,
// 同一個 colo 的 isolate 會同時收到錯誤,較容易撞上);(2) 每個 colo 各一份邊緣快取,活躍的 colo 多時,
// 上游收到的總次數是倍數——這就是改成集中出口的理由。
// 失敗時前端自動退回時刻表推演,零損害。不用 stale-while-revalidate 延長舊倒數;上游失敗仍回原 at,前端自行判定過期。
// Map/Set 而非物件字面量:物件的 in/[] 查表吃原型鏈(sys='constructor'/'__proto__'/'toString' 會誤判 truthy),
// Set.has() 只認自身成員,擋掉用原型成員名繞過白名單、把本 proxy 打成對新北捷官網的未快取放大代理。
// tymc(2026-11-13):桃園機捷官網的列車動態也走這同一套把關與集中出口,做法見下方 tymcLiveSrc。
// 30 秒＝桃捷官網那一頁自己的更新間隔,全站合計不比一個開著那一頁的訪客多。
const NTM_LIVE_MIN_GAP_MS = new Map([['danhai', 55e3], ['ankeng', 55e3], ['circular', 60e3], ['tymc', 30e3]]);
const NTM_LIVE_SYS = new Set(NTM_LIVE_MIN_GAP_MS.keys());
// 上游逾時:要短於前端 pollNtmLive 的 12 秒 abort,發起的訪客才拿得到結果;計時一路蓋到讀完 body。
const NTM_LIVE_FETCH_TIMEOUT_MS = 8e3;
const ntmLiveMem = new Map(); // sys → { data: { at, src }, tried }:tried=最後一次開始打上游的時間,成敗都算
// a 的資料比 b 新:比 at(向官網取回那一批的時刻,前端也照它判斷新舊);src 是 null 的(還沒有資料)一律最舊。
// 撐一輪與直打佔位的 tried 是那次嘗試的時間,資料卻可能是上一份,新舊要比資料、不能比 tried。
const ntmNewer = (a, b) => !!(a && a.src != null) && (!b || b.src == null || Date.parse(a.at) > Date.parse(b.at));
// ── 桃園機捷官網列車動態(www.tymetro.com.tw「列車動態資訊」頁自用的資料,免金鑰,未文件化) ──
// 目前只用來顯示車廂擁擠度。官方每列車給四節車廂的等級(1 舒適～5 擁擠,官網把 4、5 畫成同一個紅色)。
// 我們的機捷班次是時刻表推演的,沒有官方車號,所以這裡替每列車附一個「指紋」fp=[站序, 官方表定發車秒],
// 前端拿它找出同方向、同車種、在那一站時刻相符的那一班(逐班對;對不到就留白,不借別班的值)。
// 看板上的官方到站倒數列(TDX,整分、沒有車號)不經過時刻表:另外附 calls(這列車接下來各站的官方預估到站秒),
// 前端拿倒數列的站、方向、終點與到站時間直接對到列車。
// 兩份上游:
//   getimmediatestatus_cache.php  每列車一筆:車組號 train_no、運行號 train_seq、位置、方向(S=往老街溪／N=往台北)、四節擁擠度。
//   PIDS_cache.php                每個月台接下來的班次:運行號 SetNum、趟次 SetTripNum、起訖站、車種、該站表定發車時間。
// 運行號把兩份接起來。月台資料只列「還沒到的站」,所以:
//   ・同一個運行號常同時列著好幾趟(現在這趟、折返後那趟、再下一趟),現在這趟是趟次編號最小、方向與列車相同的那一趟;
//   ・停在起點等發車時,編號最小的就是即將要跑的那一趟(方向欄可能還是剛跑完那一趟的);
//   ・快到終點、或月台資料沒有的區段(A21 往南的月台、A22),沿用上一輪對到的那一趟(上一輪要夠新,見 tymcOfficialSrc)。
// 站序與 data/tymc.json 的 stations 同序(22 站;官方的 A14 是還沒啟用的站,不在內,A14a 才是機場旅館站)。
const TYMC_LIVE_BASE = 'https://www.tymetro.com.tw/tymetro-new/tw/_pages/travel-guide/';
// 整理出來的結果整份存進 Durable Object(單值有大小上限):實際約 20 列車、每趟最多 22 站,上游回離譜的大小時截掉。
const TYMC_MAX_TRAINS = 64, TYMC_MAX_CALLS = 24;
const TYMC_CODES = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A10', 'A11', 'A12', 'A13', 'A14A',
  'A15', 'A16', 'A17', 'A18', 'A19', 'A20', 'A21', 'A22'];
// 列車清單的終點寫成 A1／A13／A22(沒有補零),月台資料寫成 A01;機場旅館站有 A14a、A14A 兩種寫法:都收。
const tymcIdx = c => TYMC_CODES.indexOf(String(c == null ? '' : c).trim().toUpperCase().replace(/^A(\d)$/, 'A0$1'));
const tymcSec = s => {
  const m = /^(\d\d):(\d\d):(\d\d)$/.exec(String(s == null ? '' : s));
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
};
// 純函式(scripts/verify_tymc_live.mjs 直接測):imm／pids 是上游兩份 JSON,prevSrc 是上一輪的結果(可為 null)。
// 列車清單不成形就回 null(呼叫端當成本輪沒資料);月台資料缺了只是少指紋,擁擠度本身照給。
function tymcLiveSrc(imm, pids, prevSrc) {
  const list = imm && Array.isArray(imm.Payload) ? imm.Payload : null;
  if (!list) return null;
  // 運行號 → 趟次 → { trip, d, k, end, fp, near, calls }。fp 取該趟次「最近的下一個停靠站」:往老街溪取站序最小的,往台北取最大的。
  // calls＝這一趟接下來各停靠站的官方預估到站秒 [站序, 秒];已經停在月台上的那一站多帶一個 1(官方此時的預估到站時間是過去的事)。
  const bySeq = new Map();
  if (pids && typeof pids === 'object') {
    for (const key of Object.keys(pids)) {
      const rows = pids[key];
      if (!Array.isArray(rows)) continue;
      for (const r of rows) {
        if (!r || !r.SetNum || !r.SetTripNum || !r.StartStation || !r.EndStation) continue;
        const si = tymcIdx(r.Station), sec = tymcSec(r.ScheduleTime);
        const d = r.Direction === 1 ? 1 : r.Direction === 0 ? -1 : 0;
        if (si < 0 || sec == null || !d) continue;
        // 通過不停的站,我們的班次沒有這一站。機場旅館站自己的月台給的停靠站清單是空的,空清單不當成「不停」。
        if (Array.isArray(r.StopStation) && r.StopStation.length && !r.StopStation.some(c => tymcIdx(c) === si)) continue;
        const seq = String(r.SetNum), trip = String(r.SetTripNum);
        const trips = bySeq.get(seq) || bySeq.set(seq, new Map()).get(seq);
        const cur = trips.get(trip) || trips.set(trip, { trip, d, near: Infinity, fp: null, start: tymcIdx(r.StartStation), end: tymcIdx(r.EndStation), calls: [],
          k: r.TrainType === 'Express' ? 'exp' : r.TrainType === 'Commuter' ? 'com' : null }).get(trip);
        const near = d * si;
        if (near < cur.near) { cur.near = near; cur.fp = [si, sec]; }
        const arr = tymcSec(r.EstArrivalTime);
        if (arr != null && cur.calls.length < TYMC_MAX_CALLS) cur.calls.push(Number(r.EstArrivalCountdown) === 0 && r.ActArrivalTime ? [si, arr, 1] : [si, arr]);
      }
    }
    for (const trips of bySeq.values()) for (const x of trips.values()) x.calls.sort((p, q) => x.d * (p[0] - q[0]));
  }
  const prevByKey = new Map();
  for (const p of (prevSrc && Array.isArray(prevSrc.trains) ? prevSrc.trains : [])) prevByKey.set(p.no + '|' + p.seq, p);
  const trains = [];
  for (const t of list) {
    if (!t) continue;
    if (trains.length >= TYMC_MAX_TRAINS) break;
    const no = String(t.train_no == null ? '' : t.train_no).trim(), seq = String(t.train_seq == null ? '' : t.train_seq).trim();
    const at = String(t.location == null ? '' : t.location).split('-');
    const a = tymcIdx(at[0]), b = tymcIdx(at[1]);
    const d = t.direction === 'S' ? 1 : t.direction === 'N' ? -1 : 0;
    if (!no || !seq || a < 0 || b < 0 || !d) continue;
    const out = { no, seq, loc: [a, b], d, k: t.CAR_TYPE === 'EXP' ? 'exp' : t.CAR_TYPE === 'COM' ? 'com' : null };
    const to = tymcIdx(t.DESTINATION);
    if (to >= 0) out.to = to;
    // 任何一節出界就整份不帶(同北捷 carsOf 的理由:少一格會整條左移,指到錯的車廂)。
    const cars = [t.car01_level, t.car02_level, t.car03_level, t.car04_level].map(Number);
    if (cars.every(v => Number.isInteger(v) && v >= 1 && v <= 5)) out.cars = cars;
    // 現在這一趟＝這個運行號還列在月台資料上、趟次編號最小的那一趟(跑完的趟次不會再列),而且方向要跟列車相同。
    // 方向不同＝現在這一趟已經沒有站可列(快到終點),那一趟是折返後的:只有列車已經停在它的起點站等發車時才算它。
    // 起點看趟次自己的 StartStation,不看指紋那一站——A22 沒有月台資料,折返趟的指紋落在隔壁的 A21,而停在 A21 往老街溪的列車
    // 車上還是要到 A22 下車的乘客。同一個運行號常連下下趟都列出來,不能只看方向相同。
    const trips = bySeq.get(seq);
    let cur = null;
    if (trips) {
      let first = null;
      for (const x of trips.values()) if (!first || x.trip < first.trip) first = x;
      if (first && (first.d === d || (a === b && first.start === a))) cur = first;
    }
    if (!cur) {
      const p = prevByKey.get(no + '|' + seq);
      if (p && p.d === d && p.trip && Array.isArray(p.fp)) cur = { trip: p.trip, d: p.d, k: p.k, fp: p.fp };
    }
    if (cur) {
      // 終點以趟次自己的為準;等折返時列車清單上的終點還是剛跑完那一趟的,趟次沒給就不帶。
      if (cur.end >= 0) out.to = cur.end;
      else if (cur.d !== d) delete out.to;
      out.trip = cur.trip; out.fp = cur.fp; out.d = cur.d;
      if (cur.k) out.k = cur.k;
      if (cur.calls && cur.calls.length) out.calls = cur.calls;
    }
    trains.push(out);
  }
  return { trains };
}
// 上一輪的結果只在十分鐘內才拿來沿用:隔太久(收班到隔天首班)同一組車號對到的是昨天那一趟。
const TYMC_CARRY_MAX_MS = 10 * 60e3;
// 官網那份自己停住時照樣回 200:列車清單的 CreateTime(台北時間,平常落後不到半分鐘)落後超過三分鐘就當成這一輪失敗,
// 呼叫端沿用上一份(at 不變),前端照自己的新鮮度留白。讀不出時間不擋(欄位改名時功能照舊,只是少這道防護)。
const TYMC_STALE_MS = 180e3;
function tymcStale(imm, now) {
  const made = Date.parse(String((imm && imm.CreateTime) || '').replace(' ', 'T') + '+08:00');
  return Number.isFinite(made) && now - made > TYMC_STALE_MS;
}
async function tymcOfficialSrc(prev, signal) {
  const get = async name => {
    const r = await fetch(TYMC_LIVE_BASE + name, {
      headers: { 'user-agent': 'railisland.tw metro animation (+https://railisland.tw)' }, signal });
    if (!r.ok) throw new Error('tymetro ' + r.status);
    return r.json();
  };
  // 列車清單是主體,抓不到整輪算失敗(呼叫端沿用上一份);月台資料抓不到只是這一輪少了指紋。
  // 兩發都結束才往下走:列車清單先失敗就丟出去的話,呼叫端會把逾時計時器清掉,月台資料那一發就沒人中止了。
  const [immR, pidsR] = await Promise.allSettled([get('getimmediatestatus_cache.php'), get('PIDS_cache.php')]);
  if (immR.status !== 'fulfilled') throw immR.reason;
  const imm = immR.value, pids = pidsR.status === 'fulfilled' ? pidsR.value : null;
  if (tymcStale(imm, Date.now())) throw new Error('tymetro stale');
  const fresh = prev && prev.src && Date.now() - Date.parse(prev.at) < TYMC_CARRY_MAX_MS;
  return tymcLiveSrc(imm, pids, fresh ? prev.src : null);
}
// 打官網的唯一發射點:集中出口(NtmPoller)與 per-colo 退路都只從這裡打。via=誰打的(do:<colo>／direct:<退路原因>)。
async function ntmLiveFetch(sys, prev, env, via) {
  const started = Date.now();
  let outcome = 'fail';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NTM_LIVE_FETCH_TIMEOUT_MS);
  try {
    let src;
    if (sys === 'tymc') src = await tymcOfficialSrc(prev, controller.signal);
    else {
      const r = await fetch(`https://trainstatus.ntmetro.com.tw/roadmap/${sys}_data.php`, {
        headers: { 'user-agent': 'railisland.tw metro animation (+https://railisland.tw)' }, signal: controller.signal });
      if (!r.ok) throw new Error('ntmetro ' + r.status);
      const d = await r.json();
      src = d && d.data != null ? d.data : null;
      if (sys === 'danhai') src = danhaiCompat(src, Date.now() / 1000);
    }
    outcome = src == null ? 'empty' : 'ok';
    return { at: new Date().toISOString(), src };
  } catch (_) {
    if (controller.signal.aborted) outcome = 'timeout';
    // 軟失敗:有舊資料回舊資料(at 不變);沒有就回 200+src:null(前端 applyNtmLive 對 null 直接 no-op,
    // 退回時刻表推演)。不回 5xx 免得訪客 console 留紅字;不帶 error 字串進 body,免洩內部訊息。
    return prev;
  } finally {
    clearTimeout(timer);
    // 每打一次官網記一筆,成敗都記。double1=開始查詢的毫秒時間,量間隔用(scripts/ntm_upstream_report.mjs)。
    // 這份帳是下限:DO 在查詢途中被重置時,那一發可能來不及記;對照方式見 scripts/ntm_upstream_report.mjs 檔頭。
    if (env && env.NTM_UPSTREAM) {
      try {
        env.NTM_UPSTREAM.writeDataPoint({ indexes: [sys], blobs: [sys, via || '?', outcome], doubles: [started, Date.now() - started] });
      } catch (_) { /* 記帳失敗不影響回覆 */ }
    }
  }
}
async function ntmetroLive(request, env, sys, ctx) {
  const gap = NTM_LIVE_MIN_GAP_MS.get(sys);
  // 邊緣那份與回應用同一個算式:向上取整,邊緣那份才不會比間隔下限早過期(早過期＝同 colo 別的 isolate 提早再打)。
  const ccLeft = tried => 'public, s-maxage=' + Math.max(1, Math.ceil((gap - (Date.now() - tried)) / 1000));
  // key 固定主機名:railisland.tw 與 www 同一個 zone,共用同一份邊緣快取(用 request.url 時兩個網域各打各的)。
  const cacheKey = new Request('https://railisland.tw/api/ntmetro-live?sys=' + sys, { method: 'GET' });
  const edge = caches.default;
  // 邊緣那份還在壽命內就直接回它,否則回 null。
  const fromEdge = async () => {
    const hit = await edge.match(cacheKey);
    if (!hit) return null;
    // 邊緣那份的壽命從 x-ntm-tried 起算;沒有這個標頭的(舊部署留下的)直接略過。
    const tried = Number(hit.headers.get('x-ntm-tried'));
    const age = Date.now() - tried;
    if (!(Number.isFinite(age) && age >= 0 && age < gap)) return null;
    // Cache API 命中也不能把原始完整 TTL 再交給外層快取,只交剩下的壽命;內部標頭不外露。
    const headers = new Headers(hit.headers);
    headers.delete('x-ntm-tried');
    headers.delete('x-ntm-src');
    headers.set('cache-control', 'public, s-maxage=' + Math.floor((gap - age) / 1000));
    // 這份是 DO 替同 colo 別的 isolate 拿到的,這個 isolate 卻在撐一輪或直打佔位(down):DO 是通的,down 要清掉——不然這個
    // isolate 一直由邊緣供應,之後只要再錯一次就會被當成「連續拿不到」而直打。資料比記憶體那份新就整份寫回記憶體(壽命照那份
    // 自己的 tried),否則只清 down(DO 在查詢途中重置時,新實例回的是查詢前那一份,資料跟撐的那份一樣)。比資料不比 tried:
    // 那份可能在 down 之前就開始查、之後才寫進邊緣。退路直打的那份(x-ntm-src: direct)不算 DO 通了。
    const cur = ntmLiveMem.get(sys);
    if (hit.headers.get('x-ntm-src') !== 'do' || !cur || !cur.down) return new Response(hit.body, { status: hit.status, headers });
    const text = await hit.text();
    try {
      const data = JSON.parse(text);
      const latest = ntmLiveMem.get(sys); // 讀 body 的那段,記憶體可能已被別的請求換掉
      if (latest && latest.down) {
        if (ntmNewer(data, latest.data)) ntmLiveMem.set(sys, { data, tried });
        else latest.down = false;
      }
    } catch (_) { /* 解析不了就不寫回,照樣回這份 */ }
    return new Response(text, { status: hit.status, headers });
  };
  const hit = await fromEdge();
  if (hit) return hit;
  // 邊緣那份:壽命從 tried 起算、向上取整,不會比下限早過期(超齡的由上面的 age 檢查擋掉)。src＝do／direct,給上面判斷
  // DO 通了沒。已超齡的不寫:寫進去也只會被當成過期,反而把同 colo 剛寫進去的新那份換掉(別的 isolate 慢回的舊回覆)。
  // 每次都從字串現造一個 Response,不跟回覆共用 body(理由見 bodyResCached)。
  const putEdge = async (data, tried, src) => {
    if (Date.now() - tried >= gap) return;
    try {
      await edge.put(cacheKey, new Response(JSON.stringify(data), { status: 200, headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': ccLeft(tried),
        'x-ntm-tried': String(tried), 'x-ntm-src': src } }));
    } catch (_) { /* 邊緣寫不進去不影響回覆,間隔仍由記憶體把關 */ }
  };
  // 向 DO 要、拿不到時撐一輪或走退路直打。回 Response(重看邊緣時同 colo 別人已佔位)或要回覆的那份記憶體。
  const refresh = async () => {
    let mem;
    const via = await ntmPollerLive(env, sys, gap);
    if (via.data) {
      // 集中出口那份也記進記憶體與邊緣,壽命一樣從 DO 開始查詢的 tried 起算。比記憶體裡那份晚開始(慢回的舊回覆)就不蓋,
      // 也不寫邊緣(同 colo 別人可能已寫進較新的那份)。例外是記憶體那份是拿不到 DO 時撐的或直打的佔位(down):DO 既然
      // 通了,down 要清掉——不清的話,之後只要再錯一次就會被當成「連續拿不到」而直打。佔位的 tried 較晚,資料卻不一定
      // 較新(撐的是上一份、直打可能失敗或還沒回):這份資料較新就整份換成它(down 跟著消失),否則只清 down。
      mem = { data: via.data, tried: via.tried };
      const cur = ntmLiveMem.get(sys);
      if (!cur || cur.tried <= mem.tried) {
        ntmLiveMem.set(sys, mem);
        await putEdge(mem.data, mem.tried, 'do');
      } else if (cur.down) {
        if (ntmNewer(mem.data, cur.data)) ntmLiveMem.set(sys, mem);
        else cur.down = false;
      }
    } else {
      // 退路。沒綁定是設定問題,只記在 NTM_UPSTREAM 的帳上,不洗 log。
      if (via.off !== 'unbound') console.warn('ntmetro-live: 集中出口不可用', sys, via.off, via.err || '');
      // 等 DO 回覆的那段,同 colo 別的 isolate 可能已經佔位(邊緣)、同一個 isolate 也可能已有別的請求佔位
      // (記憶體):兩處都重看一次,佔位了就不再打。之後到佔位之間沒有 await。
      const again = await fromEdge();
      if (again) return again;
      mem = ntmLiveMem.get(sys);
      if (!mem || Date.now() - mem.tried >= gap) { // 重看之後仍過期
        const tried = Date.now();
        const prev = mem ? mem.data : { at: new Date(tried).toISOString(), src: null };
        // DO 剛拿不到(部署或執行環境更新造成的重置、一次暫時性錯誤、逾時):它可能才替別的 colo 打過,
        // 這個間隔先回上一份、不打;這個 isolate 連續兩個間隔都拿不到才直打。沒綁定、落點在禁區
        // 不是暫時狀況,直接走退路。down 記在記憶體:直打之後也帶著,DO 一直拿不到就每個間隔照常直打。
        // 「連續」要看時間:上一次拿不到(撐的那份或直打的佔位)在兩個間隔以內才算;之後閒置或一直由邊緣供應、
        // 隔得更久才又拿不到,算第一次,照樣先撐一輪。
        // 這份只記在這個 isolate、不寫邊緣(沒有上一份時它是空的,不能蓋掉同 colo 別人的資料)。
        const downBefore = mem && mem.down && tried - mem.tried < 2 * gap;
        if (via.off !== 'unbound' && !via.off.startsWith('denied:') && !downBefore) {
          mem = { data: prev, tried, down: true };
          ntmLiveMem.set(sys, mem);
        } else {
          // 退路的佔位。先同步佔位再 await:Workers 是單執行緒,檢查與佔位之間沒有別的請求插得進來。
          const claim = { data: prev, tried, down: true };
          ntmLiveMem.set(sys, claim);
          // 只有發起的這一發寫邊緣,而且先寫佔位、再寫結果;其他請求一律不寫,免得舊資料蓋掉剛寫進去的新資料。
          await putEdge(prev, tried, 'direct');
          claim.data = await ntmLiveFetch(sys, prev, env, 'direct:' + via.off);
          // 查詢失敗時拿回的就是 prev,佔位那份已經是結果,不再寫第二次。
          if (claim.data !== prev) await putEdge(claim.data, tried, 'direct');
          mem = claim;
        }
      }
    }
    return mem;
  };
  let mem = ntmLiveMem.get(sys);
  if (!mem || Date.now() - mem.tried >= gap) {
    // 發起的訪客斷線、或前端放棄等待(12 秒,比等 DO 的 15 秒短)時 handler 會被取消:整段交給 waitUntil,
    // 等 DO、撐一輪、退路直打與記帳照樣做完,結果寫回記憶體與邊緣,下一個請求才用得到(同 traLiveInflight 的 09-23 事故)。
    const work = refresh();
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(work);
    const got = await work;
    if (got instanceof Response) return got;
    mem = got;
  }
  // 回覆只交這次查詢真正剩下的壽命(與邊緣那份同一個算式、向上取整),不把完整 TTL 再交給外層;x-ntm-tried 只寫進邊緣那份。
  const cc = ccLeft(mem.tried);
  return new Response(JSON.stringify(mem.data), { status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cc } });
}

// ── 集中出口:全站唯一向新北捷官網查詢的 Durable Object(2026-10-05) ──
// 為什麼:caches.default 與 isolate 記憶體都是每個資料中心各一份,上面那套把關只管得到單一 colo;
// 各 colo 改向這顆 DO 要最近那一份,官網收到的總次數才會是全站每 55／60 秒最多一次。
// 間隔從這顆 DO「開始查詢」起算,成功、失敗、逾時、回空都算一次(與退路同一套語意);查詢進行中進來的
// 請求等同一發的結果,不另打。開始查詢前先把時間寫進 storage:DO 重啟(部署、執行環境更新)後讀回來,
// 間隔照樣成立。at 仍是向官網取回那一批的時刻,之後各 colo 重送同一份不改 at。
// 類別放在 railisland-trtc-poller 那顆 Worker(wrangler.poller.jsonc;主站不能帶 DO migration,理由見
// trtc_poller_worker.mjs 檔頭),主站以 script_name 綁過去。落點規則與北捷那顆共用 TRTC_POLLER_HINT／
// TRTC_POLLER_DENY_COLO:提示 apac-ne;落在禁區就一發不打,讓各 colo 走退路(量變回 per-colo,但不違反區域規則)。
// 名字＝落點(建立當下決定、之後不搬):換名字之前先用 poller Worker 的 /ntm-status?name= 量。
// ntm-poller-v1:2026-10-05 部署 poller 後用 /ntm-status 實測落在 NRT(東京)。
const NTM_POLLER_NAME = 'ntm-poller-v1';
// 等 DO 回覆的上限:要長於 DO 那邊最壞的情況(量落點 3 秒＋打官網 8 秒＋寫 storage),逾時當成一次拿不到
// (先撐一輪、連續兩個間隔才走退路)。DO 掛住時各 colo 的請求才不會一直等下去;DO 那邊照自己的間隔把關,
// 主站放棄等待不會讓官網多被打一次。
const NTM_POLLER_TIMEOUT_MS = 15e3;
// 向集中出口要最近那一份。拿不到(沒綁定、DO 打不通、逾時、落點在禁區)回 { off: 原因 },由呼叫端走退路;不丟例外。
// gap 是主站這一版的間隔:DO 取它與自己那一版較長的一個(見 NtmPoller.fetch)。
async function ntmPollerLive(env, sys, gap) {
  if (!env || !env.NTM_POLLER) return { off: 'unbound' };
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve({ off: 'timeout' }), NTM_POLLER_TIMEOUT_MS); });
  try {
    return await Promise.race([ntmPollerFrame(env, sys, gap), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
async function ntmPollerFrame(env, sys, gap) {
  try {
    const stub = env.NTM_POLLER.get(env.NTM_POLLER.idFromName(NTM_POLLER_NAME), { locationHint: TRTC_POLLER_HINT });
    const r = await stub.fetch('https://ntm-poller/live?sys=' + sys + '&gap=' + gap);
    if (!r.ok) return { off: 'http-' + r.status };
    const f = await r.json();
    if (f && f.denied) return { off: 'denied:' + f.denied };
    // 第二道(同 trtcPollerFrame):萬一 DO 那道被改壞,邊緣仍然不吃禁區來的資料。
    if (f && f.colo && TRTC_POLLER_DENY_COLO.has(f.colo)) return { off: 'denied:' + f.colo };
    if (!f || !f.data || !Number.isFinite(f.tried)) return { off: 'bad-frame' };
    return f;
  } catch (e) {
    return { off: 'error', err: String((e && e.message) || e) };
  }
}
export class NtmPoller {
  constructor(state, env) {
    this.env = env;
    this.storage = state.storage;
    this.sys = new Map(); // sys → { data: { at, src }, tried, inflight }
    this.colo = null;
    // 先讀回上次開始查詢的時間與那份資料,讀完才接請求(fetch 一開頭等它)。
    this.ready = state.blockConcurrencyWhile(async () => {
      const saved = await this.storage.get([...NTM_LIVE_SYS].map(s => 'ntm:' + s));
      for (const [k, v] of saved) if (v) this.sys.set(k.slice(4), { data: v.data, tried: v.tried, inflight: null });
    });
  }
  async detectColo() {
    // 同 TrtcPoller.detectColo:DO 建立後不會搬,量到一次就夠;量不到不擋資料,下一輪再量。
    if (this.colo) return this.colo;
    try {
      // 3 秒逾時:每個請求都先等它,卡住會拖住全部請求(北捷那顆是背景輪詢,沒有這個問題)。
      const t = await fetch('https://cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(3e3) }).then(r => r.text());
      this.colo = (t.match(/^colo=(.+)$/m) || [])[1] || null;
    } catch { /* 下一輪再試 */ }
    return this.colo;
  }
  async live(sys, gap) {
    let s = this.sys.get(sys);
    // 查詢進行中:等同一發的結果。過了間隔還沒結束的那發不再等(逾時 8 秒早該結束了,多半是卡住)。
    if (s && s.inflight && Date.now() - s.tried < gap) await s.inflight;
    else if (!s || Date.now() - s.tried >= gap) {
      const tried = Date.now();
      const prev = s ? s.data : { at: new Date(tried).toISOString(), src: null };
      const claim = s = { data: prev, tried, inflight: null };
      this.sys.set(sys, claim); // 先同步佔位再 await,同一顆 DO 裡後面進來的請求看得到
      claim.inflight = (async () => {
        await this.storage.put('ntm:' + sys, { tried, data: prev }); // 先記下開始查詢的時間,再打
        claim.data = await ntmLiveFetch(sys, prev, this.env, 'do:' + (this.colo || '?'));
        // 結果寫進 storage 失敗時,Cloudflare 會重置這顆 DO,在等的請求收到錯誤(各 colo 先撐一輪);
        // 新實例讀回的是查詢前存的那筆,間隔照樣以那個 tried 為準,只是資料停在上一份。
        if (claim.data !== prev) await this.storage.put('ntm:' + sys, { tried, data: claim.data }).catch(() => {});
      })();
      const settle = () => { claim.inflight = null; };
      claim.inflight.then(settle, settle);
      await claim.inflight;
    }
    return s;
  }
  async fetch(request) {
    await this.ready;
    const url = new URL(request.url);
    if (url.pathname === '/status') {
      // 只回落點與新鮮度,不觸發查詢:poller Worker 的 /ntm-status 是公開網址,不能變成外人驅動查詢的把手。
      const now = Date.now(), sys = {};
      for (const [k, s] of this.sys) sys[k] = { tried: s.tried, at: s.data && s.data.at, ageMs: now - s.tried, inflight: !!s.inflight };
      return Response.json({ colo: await this.detectColo(), gaps: Object.fromEntries(NTM_LIVE_MIN_GAP_MS), sys });
    }
    const sys = url.searchParams.get('sys');
    if (!NTM_LIVE_SYS.has(sys)) return Response.json({ error: 'bad sys' }, { status: 400 });
    // 落點檢查在查詢之前(同 TrtcPoller.refresh 的理由):在禁區就一發不打。
    const colo = await this.detectColo();
    if (colo && TRTC_POLLER_DENY_COLO.has(colo)) return Response.json({ denied: colo });
    // 間隔取主站帶來的與這一版自己的較長那個:這顆 DO 只在 poller Worker 部署時才換程式碼,
    // 主站先出了較長的間隔、poller 還沒重新部署時,較嚴的那個照樣生效。上限一小時,擋掉帶錯的值。
    const asked = Number(url.searchParams.get('gap'));
    const gap = Math.max(NTM_LIVE_MIN_GAP_MS.get(sys), Number.isFinite(asked) ? Math.min(asked, 3600e3) : 0);
    const s = await this.live(sys, gap);
    return Response.json({ tried: s.tried, colo, data: s.data });
  }
}

// ── 高雄輕軌真 GPS(TDX LivePosition) ──
// 全台捷運只有 KLRT 這一家給逐車經緯度(TRTC/KRTC/TYMC 一律 HTTP 400,訊息逐字
// `RailSystem: 'XXX' is not accepted but KLRT`)。前端把它投影到線形、換算成到站剩餘秒,
// 精度遠勝 LiveBoard 的整數分鐘倒數。TTL 25s/20s:上游 UpdateInterval 30 秒、GPS 時戳落後
// 26–45 秒,價值就在新鮮度,不能沿用 metro-live 那個 115s。
// 回傳形狀與 LiveBoard 不同:是物件 { LivePositions:[...] } 不是裸陣列。
let klrtPosMem = null; // { data, at }
async function klrtPosition(request, env) {
  const cacheKey = new Request(new URL('/api/klrt-position', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  const stale = klrtPosMem;
  try {
    // TTL 35s(2026-08-16 自 25s 上調):上游 KLRT GPS 本來就約 30 秒才更新一次(資料齡實測
    // 17–45 秒),25s 去拉比上游產出還勤 ⇒ 有一部分呼叫必然拿到同一份資料。35s 省 29% 次數,
    // 且仍短於「資料齡上界」,逐班校正的新鮮度不變。
    if (!stale || Date.now() - stale.at > 35e3) {
      const token = await getToken(env);
      const r = await fetch('https://tdx.transportdata.tw/api/basic/v2/Rail/Metro/LivePosition/KLRT?%24format=JSON',
        { headers: { authorization: 'Bearer ' + token }, redirect: 'manual' }); // 🔴 絕不可用 'error'(見檔頭 08-04 事故)
      if (r.status === 401) { tok = null; throw new Error('tdx 401'); }
      if (!r.ok) throw new Error('tdx api ' + r.status);
      const d = await r.json();
      const rows = (d && Array.isArray(d.LivePositions) ? d.LivePositions : []).map(x => ({
        t: String(x.TripID),                 // 逐車追蹤用;非時刻表班次
        dir: x.Direction,                    // 0=沿線里程遞增 / 1=遞減(前端已對投影實測)
        lat: x.TrainPosition && x.TrainPosition.PositionLat,
        lon: x.TrainPosition && x.TrainPosition.PositionLon,
        sp: x.Speed, az: x.Azimuth, st: x.TrainStatus,
        gt: x.GPSTime,                       // 判資料齡用
      })).filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon));
      klrtPosMem = { data: { at: new Date().toISOString(), src: 'tdx', up: d && d.UpdateTime, rows }, at: Date.now() };
    }
    return await jsonResCached(edge, cacheKey, klrtPosMem.data, 200, 'public, s-maxage=30, stale-while-revalidate=60');
  } catch (e) {
    // 🔴 舊資料只在「還算新」的期間頂替,不可無限期回舊的:前端看到 src 有值就會採用,
    //    上游長時間掛掉會讓 C 線一直用陳舊 GPS,而 LiveBoard 被 klrtGpsLive 擋著永遠接不了手。
    //    超過 3 分鐘就讓它走下面的軟失敗(src:null),前端才會放行 LiveBoard。
    if (stale && Date.now() - stale.at < 180e3) return jsonRes(stale.data, 200, 'public, s-maxage=15');
    // 軟失敗:200+src:null(前端 no-op、退回時刻表推演),並負向快取 15s 免得上游越掛我們打越兇
    return await jsonResCached(edge, cacheKey, { at: new Date().toISOString(), src: null, rows: [] }, 200, 'public, s-maxage=15');
  }
}

// ── 北捷官方會員 API 代理(逐車位置) ──
// 帳密只在 Worker:這套認證把帳密明文放 request body,前端直連＝公開帳密(repo 是 PUBLIC)。
// 三支並行:TrackInfo 是官方列車名冊本體；CarWeight(高運量) / CarWeightBR(文湖線)
// 只提供 legacy 逐車與擁擠度裝飾。TTL 15s 配合上游更新頻率
// (實測 NowDateTime 每 15 秒換值;現制 /api/metro-live 的 115s 對逐車太久,車 2 分鐘就過一站)。
const TRTC_SOAP = (inner) =>
  `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${inner}</soap:Body></soap:Envelope>`;
// .asmx 直接 Response.Write 一段 JSON、其後才接空 SOAP envelope ⇒ 抓開頭 JSON;
// 例外:CarWeightBR 包在 <...Result> 內。兩種都試。實測(2026-08-01)兩條路徑皆有命中,維持原樣。
function trtcParse(txt) {
  let m = txt.match(/^\s*(\[[\s\S]*?\])\s*(?=<\?xml|<soap)/);
  if (m) { try { return JSON.parse(m[1]); } catch (e) { /* fall through */ } }
  m = txt.match(/<\w*Result>([\s\S]*?)<\/\w*Result>/);
  if (m) { try { return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); } catch (e) { /* fall through */ } }
  return null;
}
async function trtcCall(url, method, env) {
  const cred = `<userName>${env.TRTC_API_USER}</userName><passWord>${env.TRTC_API_PASS}</passWord>`;
  // redirect:'manual' —— 帳密就寫在 body 裡,而 Workers 的 fetch 預設 follow 會把 body 原樣
  // 帶去跨網域的 30x 目的地。上游今天不回 30x(這條路徑已在正式站運作),所以這個值只在
  // 「上游被劫持或設定跑掉」時才改變行為:30x 會落到下面那行 `!r.ok` 而 throw,
  // 帳密不會被送出去。(不用 'error':Workers 的 fetch 不接受這個值,見檔頭事故紀錄。)
  const r = await fetch(url, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    body: TRTC_SOAP(`<${method} xmlns="http://tempuri.org/">${cred}</${method}>`) });
  if (!r.ok) throw new Error(method + ' ' + r.status);
  const d = trtcParse(await r.text());
  // 上游故障會回 HTML 錯誤頁但 HTTP 仍 200(規格書「列車位置」端點即如此,本設計不用它)⇒ 解不出 JSON 視同失敗
  if (!Array.isArray(d)) throw new Error(method + ' 非陣列回應');
  return d;
}
function trtcApiUrl(env, endpoint) {
  const base = String((env && env.TRTC_API_BASE) || 'https://api.metro.taipei').replace(/\/$/, '');
  return `${base}/metroapi/${endpoint}.asmx`;
}
// 官方時刻字串 "2026-07-31 22:12:27"(台北時間,無時區標示)→ epoch 秒
function trtcEpoch(s) {
  const m = String(s).match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000) - 8 * 3600;
}
// 上游偶爾對同一車次回多筆「抵站歷史」而非現況:文湖線 CarWeightBR 實測(2026-08-01 07:40)
// 31 筆/17 唯一車次,13 筆是舊站舊時刻的重複列(同車次兩筆站碼與 UpdateTime 一起往回走,
// 例:BR04@07:34:22 → BR03@07:36:31)。高運量 CarWeight 同時段 69/69 零重複,但同供應商
// 同形狀的資料,防禦性地兩支都套用去重,不留「只驗過其中一支」的假設。
// 依 TrainNumber 分組只留 timeField 最新(epoch 最大)的一筆。
function dedupeLatest(rows, timeField) {
  const latest = new Map(); // TrainNumber → { row, t }
  for (const r of rows) {
    const t = trtcEpoch(r[timeField]);
    if (t == null) continue;
    const prev = latest.get(r.TrainNumber);
    if (!prev || t > prev.t) latest.set(r.TrainNumber, { row: r, t });
  }
  return [...latest.values()].map(v => v.row);
}
// 每節車廂擁擠度(task-12,TDX 沒有的官方獨家資料,免費):高運量 6 節、文湖線 4 節,節數不同
// 但值域是同一套 4 級(見官方新聞稿,2022-06-22)。worker 這層只搬運不解讀:不做等級對映、
// 不依 sys 分岔語意——標籤與顏色統一在前端一處決定。缺值就整個不帶欄位(回傳 null),
// 不要塞 0/null 進陣列——下游要能用「有沒有這個欄位」判斷可用性,混進假值會讓 UI 畫出
// 不存在的空車廂。
// 複審 Important 2(task-12):值域必須收在官方 1–4 級的整數,不能只擋「非正數」——
// 上游若曾送出 9/5/2.5 這類值域外的髒值,前端逐格對照表(TRTC_CROWD[v])查無對應項會
// 整格跳過不畫,導致「少畫一格、整條左移」(fail-shifted,指到錯的節次),比整條不顯示更糟
// (寧可不講,也不能講錯方向)。任何一格出界,整讀視同缺值,整個 cars 欄位不帶。
const carsOf = (r, keys) => {
  const v = keys.map(k => Number(r[k]));
  return v.every(x => Number.isInteger(x) && x >= 1 && x <= 4) ? v : null;
};
let trtcMem = null; // { data, at }
// 記憶體層門檻抽成獨立可測函式(task-11):驗收腳本要直接量這個條件式的邊界(14999/15001ms),
// 不透過真的等待 15 秒,也不靠讀常數字面值反推——見 verify_trtc_freshness.mjs。
function trtcMemoStale(stale, now) { return !stale || now - stale.at > 15e3; }
// CarWeight(高運量逐車)獨立節流(2026-09-02,北捷來函要求降低呼叫頻率)。
// 它只供擁擠度與車號標籤,不決定名冊也不畫位置(位置一律從官方每站倒數反推),
// 而它的 utime 是「該車最後一次抵站」的事件時刻、實測中位落後 76–96 秒 ⇒ 15 秒取樣本來就是過取樣。
// 節流到 60 秒不會讓任何一台車的 at 變老(at 取自上游事件時刻,不是我們的抓取時刻),
// 只是最多晚 60 秒才看到新的抵站事件——小於上游自己的發佈延遲。
// 🔴 CarWeightBR 刻意【不】節流:它的 TrainNumber 要與倒數切段的車逐台【順序配對】(:983),
// 用舊列會把車號標到別台車上,那是「標錯」不是「留白」,違反寧可留白也不標錯的原則。
let trtcHwMem = null; // { rows, at } —— 只快取 CarWeight,與 trtcMem 分開
const TRTC_HW_THROTTLE_MS = 60e3;
// 門檻同樣抽成可測函式(比照 trtcMemoStale 的 task-11 理由):驗收要量 59999/60001ms 的邊界,
// 不靠讀常數字面值反推,也不真的等 60 秒。
function trtcHwStale(mem, now) { return !mem || now - mem.at > TRTC_HW_THROTTLE_MS; }
// 這一輪真的打了 CarWeight 卻失敗時,可不可以拿記憶體那份頂上?
// 🔴 為什麼要有這條(2026-09-03):節流命中時本來就會送出最多 60 秒舊的那份,所以「舊 60 秒」
// 是這支資料【已經被接受】的新鮮度;但失敗那一輪舊碼直接落到 [],於是整批高運量擁擠度
// 一起消失一輪——上游抖一下的代價從「晚 60 秒看到新的抵站事件」變成「畫面上每一台車都
// 沒有擁擠度」,而手上明明有一份合格的資料沒用。這個症狀確實出現過:某一輪全線車輛的
// 擁擠度同時空白。
// 上限取節流窗的兩倍:再撐不到就寧可留白,不拿真的過期的擁擠度騙人。
// 寫成從 TRTC_HW_THROTTLE_MS 推導,不手打第二個常數(judgment 第七節第 3 條)。
function trtcHwFallbackUsable(mem, now) {
  return !!mem && Array.isArray(mem.rows) && now - mem.at <= TRTC_HW_THROTTLE_MS * 2;
}


// ─── 集中輪詢（2026-09-02，北捷來函後的第四項）────────────────────────────────
// 為什麼要有這個：Cloudflare 的 `caches.default` 與 isolate 記憶體都是【每個資料中心各一份】，
// 所以上游呼叫量正比於「有幾個 colo 在服務我們」，與使用者人數無關。實測 24 小時內 41 個 colo
// 服務過 /api/trtc-live，等效約 3.4 個全天候輪詢者；CarWeight 的 60 秒節流也因為 trtcHwMem
// 是 per-isolate 而只省下一半（實測比值 0.50，理論值 0.25）。把三支上游收斂到單一 Durable Object
// 之後，全球只剩一份計時器，量才會真的掉一個量級。
//
// 🔴 落點必須避開中國與香港（長期規則）。實測（2026-09-02，各 8 顆新 DO）：
//    apac-ne → NRT×4 / KIX×3 / ICN×1，香港 0；apac-se → 香港 7/8；apac → 香港 3/8；
//    無提示 → 香港 4/8。⇒ 只能用 apac-ne，另外三種都不合格。
// 官方文件兩句（原文）：「Hints are a best effort and not a guarantee」、
// 「Durable Objects do not currently change locations after they are created」。
// ⇒ 提示不是保證，所以不能設完就算：每一輪都把 DO 自報的 colo 帶回來，落在禁區就【不用】這顆
//    DO、退回各 colo 直打。量會回到原點，但不會違反落點限制——這是刻意的取捨方向。
// 🔴 名字不是隨便取的:DO 的落點在【建立當下】決定、之後不會搬,所以「哪個名字」等於
//    「落在哪個城市」。2026-09-02 以 apac-ne 實測 8 個名字:NRT×4／ICN×2／KIX×2、香港 0;
//    v2 落在 NRT(東京),亞洲區本來就優先選東京,故釘死它。
//    要換名字＝換一顆新 DO＝重新抽落點,換之前先用 /status?name= 量到東京再換。
const TRTC_POLLER_NAME = 'trtc-poller-v2';
const TRTC_POLLER_HINT = 'apac-ne';
// 只列香港：Cloudflare 的 Durable Objects 不佈署在中國大陸（中國網段是合作夥伴的獨立基礎設施），
// 所以現實風險只有 HKG。不臆測性地窮舉大陸 colo 代碼——改用「每一輪都把實際 colo 放進回傳」
// （trtcLive 的 cd.poller）讓任何意外落點【看得見】，而不是靠一份我猜出來的清單擋。
const TRTC_POLLER_DENY_COLO = new Set(['HKG']);

// 三支上游的唯一發射點。營運窗閘門與 CarWeight 60 秒節流都住在這裡，集中輪詢（DO）
// 與退路（各 colo 直打）共用同一份 —— 兩條路各寫一套遲早會漂成兩種行為
// （judgment 第九節第 10 條：跨處必須一致的東西只留一份）。
// hwMem 由呼叫端持有並傳入／收回，函式本身不碰全域，才驗得動。
async function trtcFetchUpstream(env, now, hwMem) {
  const inService = trtcOperatingState(trtcLedgerNowEpoch(null, env)).open;
  // 窗外（01:20–05:40）三支一律不打。回「成功的空列」而不是 outage：官方窗外本來就整批
  // 回「營運時間已過」而被 fail-closed 丟掉，輸出等價，差別只有少了三發請求。
  if (!inService) return { tk: { ok: true, rows: [] }, hw: [], hwThisRound: [], br: [], hwMem, inService: false };
  const hwFresh = !trtcHwStale(hwMem, now);
  const [hwFetched, brRaw, tkResult] = await Promise.all([
    // 失敗回 null（不是 []）才分得開「這輪沒打」「打了但失敗」「打了是空的」——
    // 失敗不得寫進 hwMem，否則一次抖動會把擁擠度靜音整整 60 秒而不是下一輪就補回來。
    hwFresh ? Promise.resolve(null)
      : trtcCall(trtcApiUrl(env, 'CarWeight'), 'getCarWeightByInfoEx', env).catch(() => null),
    // 🔴 CarWeightBR 刻意不節流：它的 TrainNumber 要與倒數切出來的區段【逐台順序配對】，
    //    用舊列會把車號標到別台車上＝「標錯」而非「留白」，違反寧可留白也不標錯的原則。
    trtcCall(trtcApiUrl(env, 'CarWeightBR'), 'getCarWeightBRInfo', env).catch(() => []),
    trtcCall(trtcApiUrl(env, 'TrackInfo'), 'getTrackInfo', env)
      .then(rows => ({ ok: true, rows: Array.isArray(rows) ? rows : [] }))
      .catch(error => ({ ok: false, rows: [], error: (error && error.message) || String(error) })),
  ]);
  const nextHwMem = hwFetched ? { rows: hwFetched, at: now } : hwMem;
  // 本輪 CarWeight 到底拿到什麼（節流命中 → 記憶體那份；真的打了 → 新的；打了但失敗 → 空）。
  // 🔴 這個值是「三支全滅」判斷的輸入，不可以被下面的 fallback 灌成非空——否則 TrackInfo
  //    掛掉時會被一份舊的 CarWeight 偽裝成「還有官方存在性資料」（09-03 5b4dd812 的重點）。
  const hwThisRound = hwFresh && nextHwMem ? nextHwMem.rows : (hwFetched || []);
  return {
    tk: tkResult,
    // 供擁擠度／車號裝飾用的那一份：本輪打了但失敗就退回記憶體那份（上限兩倍節流窗，
    // 見 trtcHwFallbackUsable）。這是唯一與 hwThisRound 不同的地方。
    hw: hwThisRound.length || !trtcHwFallbackUsable(nextHwMem, now) ? hwThisRound : nextHwMem.rows,
    hwThisRound,
    br: brRaw,
    hwMem: nextHwMem,
    inService: true,
  };
}

// 全球唯一的北捷輪詢者。所有 colo 的 /api/trtc-live 與帳本 cron 都向它要同一份 raw frame；
// 它自己每 15 秒才向北捷取一次，並用 inflight 把同時湧入的請求收斂成一發（沒有這道
// single-flight，41 個 colo 同時過期會變成 41 發上游請求＝比不集中還糟）。
export class TrtcPoller {
  constructor(state, env) {
    this.env = env;
    this.frame = null;    // { at, body } —— body 是【已序列化】的字串，避免每個請求重跑一次 JSON.stringify
    this.hwMem = null;
    this.inflight = null;
    this.colo = null;
    this.denied = null;   // 落點違反區域限制時記在這裡,之後一律不再碰上游
    this.noCreds = false; // 這顆 Worker 沒設 TRTC secret(與 denied 不同:每輪重驗,不 latch)
  }
  async detectColo() {
    // DO 的位置建立後就不會變，所以量一次就夠；失敗下一輪再試（不擋資料）。
    if (this.colo) return this.colo;
    try {
      const t = await fetch('https://cloudflare.com/cdn-cgi/trace').then(r => r.text());
      this.colo = (t.match(/^colo=(.+)$/m) || [])[1] || null;
    } catch { /* 下一輪再試 */ }
    return this.colo;
  }
  refresh(now) {
    if (this.inflight) return this.inflight;
    const run = (async () => {
      // 🔴 落點檢查必須在【發射之前】。反過來寫(先打完上游、讓邊緣事後判定)會是最糟的組合：
      //    既真的從禁區打了上游，邊緣又因為判定違規而退回直打再打一輪 ⇒ 又違規又加倍。
      const colo = await this.detectColo();
      if (colo && TRTC_POLLER_DENY_COLO.has(colo)) { this.denied = colo; return; }
      // 🔴 沒有帳密就一發都不打。這顆 Worker 的 secret 與主站【各存一份】,漏設時 trtcCall 會把
      //    字面上的 "undefined" 當帳密送去北捷——在對方正因呼叫量來函的時候送一串認證失敗,
      //    是最不該發生的事。回報 no-credentials 讓邊緣退回直打(主站自己有帳密),站台照常。
      //    刻意【不】latch(與 denied 不同):設好 secret 之後下一輪自己就恢復,不必人工介入。
      this.noCreds = !(this.env && this.env.TRTC_API_USER && this.env.TRTC_API_PASS);
      if (this.noCreds) return;
      const r = await trtcFetchUpstream(this.env, now, this.hwMem);
      this.hwMem = r.hwMem;
      this.frame = { at: now, body: JSON.stringify({ tk: r.tk, hw: r.hw, hwThisRound: r.hwThisRound, br: r.br, inService: r.inService }) };
    })();
    // 🔴 不可寫成 `this.inflight = run.finally(...)`：finally 回傳的是【另一顆】promise，
    //    於是回呼裡的 `this.inflight === run` 永遠不成立、inflight 永遠不清空 ⇒ 這顆 DO
    //    只會輪詢一次，之後永遠回同一幀舊資料（正式站表現＝整個看板凍結，而且回應仍是 200
    //    格式正確）。守門人第 6/7/10 節就是為了抓這種「看起來完全正常」的凍結。
    const clear = () => { if (this.inflight === run) this.inflight = null; };
    run.then(clear, clear);           // 兩個 handler 都給，才不會留下未處理的 rejection
    this.inflight = run;
    return run;
  }
  async fetch(request) {
    // /status：只回落點與新鮮度，【不】觸發輪詢。輪詢者 Worker 有公開網址，若這條會觸發，
    // 那個網址就變成外人驅動我們去打北捷的把手——正好與這一整批的目的相反。
    if (request && new URL(request.url).pathname === '/status') {
      return Response.json({ colo: await this.detectColo(), denied: this.denied,
        hasFrame: !!this.frame, ageMs: this.frame ? Date.now() - this.frame.at : null });
    }
    const now = Date.now();
    // 門檻與邊緣的 trtcMemoStale 同為 15 秒：邊緣過期時向這裡要，這裡也剛好該換一輪。
    if (!this.denied && (this.noCreds || trtcMemoStale(this.frame, now))) {
      try { await this.refresh(now); }
      catch (e) { if (!this.frame) throw e; /* 有舊 frame 就先給舊的，別讓全站空手 */ }
    }
    // 落點在禁區、或這顆 Worker 沒設帳密：一列資料都不給、也【沒有】打過上游，
    // 讓邊緣自己退回直打（主站有自己的帳密，站台不會因此空手）。
    if (this.denied) return Response.json({ denied: this.denied, colo: this.denied });
    if (this.noCreds || !this.frame) return Response.json({ denied: 'no-credentials', colo: this.colo });
    return new Response(
      `{"at":${this.frame.at},"ageMs":${Date.now() - this.frame.at},"colo":${JSON.stringify(this.colo)},` +
      this.frame.body.slice(1),
      { headers: { 'content-type': 'application/json; charset=utf-8' } });
  }
}

// 邊緣側取 raw frame：先問集中輪詢者，不可用或落點在禁區就退回本 colo 直打。
// fail-open 是刻意的：寧可多打幾發上游，也不要因為 DO 掛掉就整站沒有即時資料。
async function trtcPollerFrame(env) {
  if (!env || !env.TRTC_POLLER) return null;
  const stub = env.TRTC_POLLER.get(env.TRTC_POLLER.idFromName(TRTC_POLLER_NAME), { locationHint: TRTC_POLLER_HINT });
  const r = await stub.fetch('https://trtc-poller/raw');
  if (!r.ok) return null;
  const f = await r.json();
  // DO 自己在發射前就擋下來了(見 TrtcPoller.refresh)，這裡只是把原因帶回去讓它看得見。
  if (f && f.denied) return { denied: f.denied };
  if (!f || !f.tk) return null;
  // 第二道:萬一哪天 DO 那道被改壞,邊緣仍然不吃禁區來的資料。
  if (f.colo && TRTC_POLLER_DENY_COLO.has(f.colo)) return { denied: f.colo };
  return { tk: f.tk, hw: f.hw || [], hwThisRound: f.hwThisRound || [], br: f.br || [], poller: f.colo || '?', ageMs: f.ageMs || 0 };
}
async function trtcRawFrame(env, now) {
  let denied = null;
  try {
    const viaPoller = await trtcPollerFrame(env);
    if (viaPoller && !viaPoller.denied) return viaPoller;
    if (viaPoller && viaPoller.denied) denied = viaPoller.denied;
  } catch { /* 落到直打 */ }
  const direct = await trtcFetchUpstream(env, now, trtcHwMem);
  trtcHwMem = direct.hwMem;
  // poller 欄位讓「這一輪是誰打的上游」在回傳裡看得見：'NRT' 等於集中輪詢生效中，
  // 'direct' 等於退路（量會回到 41 個 colo 各打），'denied:HKG' 等於落點違規被擋下。
  return { tk: direct.tk, hw: direct.hw, hwThisRound: direct.hwThisRound, br: direct.br, poller: denied ? 'denied:' + denied : 'direct', ageMs: 0 };
}
async function trtcLive(request, env) {
  const cacheKey = new Request(new URL('/api/trtc-live', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  const stale = trtcMem;
  try {
    if (trtcMemoStale(stale, Date.now())) {
      // 在發出三支上游 request 前取 acquisition order；慢回的舊 request 不得因完成較晚
      // 反過來覆蓋較晚開始、已成功寫入的 fresh official frame。
      const officialRequestStartedAt = Date.now();
      // 三支上游改由【集中輪詢】取得(2026-09-02 第四項)：全球單一 Durable Object 每 15 秒
      // 打一次，各 colo 只向它要同一份 raw frame。營運窗閘門與 CarWeight 60 秒節流都搬進
      // trtcFetchUpstream，集中路徑與直打退路共用同一份規則。
      // 🔴 節流的價值就在這裡才兌現：trtcHwMem 是 per-isolate，同一個 colo 有幾個 isolate
      //    就有幾個 60 秒計時器（實測省幅只有理論值的一半，比值 0.50 而非 0.25）；
      //    收斂成一顆 DO 之後全球只剩一份計時器。
      // frame 可能已經有最多 15 秒的年紀，加上邊緣自己的 15 秒 ⇒ 最壞 30 秒。這在既有容忍度
      //    之內：這條回應本來就帶 stale-while-revalidate=120，冷門 colo 早就在供更舊的資料。
      const frame = await trtcRawFrame(env, officialRequestStartedAt);
      const hwRaw = frame.hw;              // 裝飾用（本輪失敗可退回記憶體那份）
      const hwThisRound = frame.hwThisRound; // 「三支全滅」判斷的輸入，不吃 fallback
      const brRaw = frame.br;
      const tkResult = frame.tk;
      const tk = tkResult.rows;
      // official-first：TrackInfo 成功（包含合法空列）就是可發布的權威名冊；CarWeight
      // 只供 legacy trains／擁擠度裝飾，兩支同時空也不可把官方名冊拖成 outage。
      if (!tkResult.ok && hwThisRound.length === 0 && brRaw.length === 0) {
        throw new Error('trtc TrackInfo/hw/br 全部失敗');
      }
      const hw = dedupeLatest(hwRaw, 'utime');
      const br = dedupeLatest(brRaw, 'UpdateTime');
      // 車次 → { dest, path[] }。TrackInfo 一台車在前方數站各一筆。
      // CountDown 的值域**不是**只有 MM:SS 與「列車進站」——實測至少還有「營運時間已過」「資料擷取中」
      // 「月台暫停服務」,而且是一個晚上陸續冒出來的,不可當成窮舉。解不出秒數一律丟列(fail-closed),
      // 未知的第 N 種值也一樣被丟掉;丟掉幾列由下面的 cd:{rows,dropped} 回報給驗收腳本。
      const meta = new Map();
      // 🔴 觀測性(複審第二輪 Important 4):解不出時刻一律 fail-closed 跳過是對的行為,但跟 board
      // 一樣不可以「靜默」丟——上游哪天在部分列停送 NowDateTime,path 會靜默縮水,症狀是地圖與卡片
      // 退回表定班次,看起來像「沒有官方資料」而不是「我們把資料丟了」,兩者要能從回傳分得開。
      // pathNoTrainNo(task-12 補記):board 迴圈(下面)不濾 TrainNumber,path 迴圈這裡濾,
      // 兩邊各自對 tk.length 的差額若沒有計數器會對不上帳——上游若哪天對更多列停送
      // TrainNumber,path 會靜默縮水成「看起來只是資料變少」而非「我們把它丟了」,和
      // pathCdDropped/pathDateDropped 同一組觀測性缺口,只補計數不改行為。
      let pathCdDropped = 0, pathDateDropped = 0, pathNoTrainNo = 0, carsRejected = 0;
      for (const r of tk) {
        if (!r.TrainNumber) { pathNoTrainNo++; continue; }
        let e = meta.get(r.TrainNumber);
        if (!e) meta.set(r.TrainNumber, e = { dest: r.DestinationName || null, path: [] });
        const cd = String(r.CountDown);
        const mm = cd.match(/^(\d+):(\d+)$/);
        const sec = mm ? (+mm[1] * 60 + +mm[2]) : (cd === '列車進站' ? 0 : null);
        if (sec == null) { pathCdDropped++; continue; }
        // 基準比照下面 board 的做法(:539-541)用上游自己的 NowDateTime,不用我們的 fetch 時刻。
        // 這裡原本是迴圈外算一次的 Date.now(),與 board 各自的 per-row NowDateTime 基準不一致
        // ——複審實測兩者對同一批 tk 列算出的 eta 差 6~10 秒(=Date.now()−NowDateTime 這個固定量,
        // 不是雜訊),導致卡片(讀這裡的 path）／地圖 trtcPos(也讀 path)比看板／上游實際時刻系統性偏晚。
        // 解不出上游時刻就跳過這筆,不用我們的時刻頂替(比照 board 的 :541)。
        const base = trtcEpoch(r.NowDateTime);
        if (base == null) { pathDateDropped++; continue; }
        e.path.push({ name: String(r.StationName || '').replace(/站$/, ''), eta: base + sec });
      }
      for (const e of meta.values()) e.path.sort((a, b) => a.eta - b.eta);
      // 看板列:TrackInfo 原始列就是月台告示牌的內容(319 筆涵蓋 118 站=北捷全部車站)。
      // ⚠️ 2026-08-03:上面這句是**未經驗證的斷言**——沒有人拿實體月台顯示器跟畫面同框比對過。
      // 已驗證的只到「我方看板列 == 獨立打上游 getTrackInfo 逐列相等」(verify_trtc_board.mjs:89)。
      // 對外文案不得據此宣稱「和站內顯示器一致」(2026-08-03 已把更新紀錄兩條改掉)。
      // 基準時刻用上游自己的 NowDateTime,不用我們的 fetch 時刻——實測上游資料可落後約 15 秒,
      // 用 fetch 時刻會讓倒數系統性樂觀。不從 trains 反推:join 不到車次的車(文湖線尤其)
      // 會整批消失,看板會缺列,故直接對 tk 原始列各自取值。
      // 🔴 觀測性(複審 Minor):解不出秒數就丟列是正確且 fail-closed 的行為(未知的第四種值也一樣
      // 被丟掉),但「靜默丟掉」會讓「上游把常態值換成新寫法」偽裝成「現在是深夜、上游本來就沒列」
      // ——涵蓋判準只會走「跳過B:上游 feed 沒有這一站的列」。這裡只加計數不改行為,讓兩者分得開。
      // 實測第三種非時間值:「營運時間已過」(末班後整批出現),brief 第 24 行寫「唯一非時間值是
      // 列車進站」是錯的。
      const board = [];
      let cdDropped = 0, boardDateDropped = 0;
      for (const r of tk) {
        const cd = String(r.CountDown);
        const mm = cd.match(/^(\d+):(\d+)$/);
        const sec = mm ? (+mm[1] * 60 + +mm[2]) : (cd === '列車進站' ? 0 : null);
        if (sec == null) { cdDropped++; continue; }
        const base = trtcEpoch(r.NowDateTime);
        // 複審第二輪 Important 4:這裡原本沒計數,和上面 board 的 cdDropped 不對稱——補上,
        // 讓「NowDateTime 這個上游欄位開始壞掉」不會偽裝成「這班車本來就不在 board 上」。
        if (base == null) { boardDateDropped++; continue; }
        board.push({ name: String(r.StationName || ''), dest: String(r.DestinationName || ''),
                     eta: base + sec, at: base, no: String(r.TrainNumber || '') });
      }
      const trains = [];
      for (const r of hw) {
        const m = meta.get(r.TrainNumber);
        const cars = carsOf(r, ['Cart1L', 'Cart2L', 'Cart3L', 'Cart4L', 'Cart5L', 'Cart6L']);
        if (!cars) carsRejected++; // 複審第二輪 Important 4:整讀拒收(缺值或值域外)也要計數,理由同 :551-553
        trains.push({ no: String(r.TrainNumber), sys: 'hw', dir: +r.CID, stn: r.StationID,
          at: trtcEpoch(r.utime), dest: m ? m.dest : null, path: m ? m.path : [], ...(cars ? { cars } : {}) });
      }
      // ── BR 位置改由官方每站倒數決定 ────────────────────
      // CarWeight 的時間戳太舊，拿來定位等於顯示過期位置。TrackInfo 的 NowDateTime 落後約
      // 15 秒，CarWeightBR 的 UpdateTime 落後 96–265 秒，而前端在有 path 時就用 path 的
      // 下一站定位（index.html 的 `to = nextIdx; from = to - step`），沒 path 才吃 stn。
      // ⇒ 把切段還原出來的 path 填進去，位置就自動換成新鮮來源，前端零改動。
      // 配對用「順序」不用距離：同向不能超車 ⇒ 兩份清單沿行進方向的排列必然一致，
      // 這比拿落後兩到四分鐘的站碼去比距離穩得多。
      // 車數不一致時不硬配也不刪車，只記進 cd.brSeg 供每小時巡檢與晨間觀察比對。
      let brSegStat = { derived: 0, matched: 0, cwRows: br.length, groups: 0, originRows: 0, unaligned: 0 };
      const brPathByNo = new Map();
      try {
        const model = await trtcBoardModel(env);
        const seg = segmentVehiclesFromCountdowns(model,
          resolveBoardRows(model, tk, trtcEpoch, new Map()).rows, { lines: ['BR'] });
        brSegStat.derived = seg.vehicles.length;
        brSegStat.groups = seg.diagnostics.groups;
        brSegStat.originRows = seg.diagnostics.originRows;
        const line = model.lines.get('BR');
        // BRxx → 站序。用官方站碼表反查，不要憑 `BR` + 序號的規律硬拼（實測目前恰好吻合，
        // 但那是巧合不是契約，站碼表才是唯一來源）。
        const idxOfCode = new Map();
        for (const [code, rec] of model.codeMap) {
          const on = (rec.on || []).find(x => x.line === 'BR');
          if (on) idxOfCode.set(code, on.i);
        }
        // 一台車跨越一個區間要多久（中位數）。用來把「站碼落後幾秒」換算成「落後幾個區間」，
        // 不寫死魔術數字（judgment 心得 35：門檻要從當下量到的東西推導）。
        const runs = [...(line.runs || new Map()).values()].filter(v => v > 0).sort((a, b) => a - b);
        const medianRun = runs.length ? runs[Math.floor(runs.length / 2)] : 78;
        for (const dir of [1, 2]) {
          const step = dir === 2 ? 1 : -1;
          const derived = seg.vehicles.filter(v => v.dir === dir)
            .sort((a, b) => (a.to - b.to) * step);
          const cw = br.filter(r => Number(r.CID) === dir && idxOfCode.has(String(r.StationID)))
            .sort((a, b) => (idxOfCode.get(String(a.StationID)) - idxOfCode.get(String(b.StationID))) * step);
          // 🔴 舊寫法要求兩邊台數全等才配對，否則整個方向零配對、全部退回落後 96–265 秒的站碼
          // ——那正是必須避免的事。實測 08-15 語料 80 個方向：段數−車數 只有 0(38%)／−1(49%)／
          // −2(14%)，**一次都沒有多出來**。少的那 1–2 台是端點附近觀測不到的（跑最後一段沒有
          // 前方站可報、剛要發車的起點列被丟），必定落在頭或尾 ⇒ 正確的對應只可能是 cw 裡的一段
          // **連續視窗**，候選僅 N−M+1 個（實測 ≤3）。逐一評分取最佳，比全等閘門多救回 62% 的方向。
          const fit = alignSegmentsToVehicles(derived,
            cw.map(r => ({ idx: idxOfCode.get(String(r.StationID)), at: trtcEpoch(r.UpdateTime) })),
            step, medianRun);
          if (!fit) { brSegStat.unaligned += derived.length; continue; }
          for (let i = 0; i < fit.n; i++) {
            brPathByNo.set(String(cw[fit.vOff + i].TrainNumber), derived[fit.dOff + i]);
            brSegStat.matched++;
          }
          brSegStat.unaligned += derived.length - fit.n; // 多出來、沒配上的段（診斷用）
        }
      } catch (e) {
        console.warn('[trtc br-seg] 倒數切段失敗(退回原路徑):', (e && e.message) || String(e));
      }
      for (const r of br) {
        const no = String(r.TrainNumber);
        const segHit = brPathByNo.get(no);
        // meta 的鍵全部來自 TrackInfo 的 TrainNumber;TrackInfo 對文湖線只給站名/倒數,
        // 該線各列 TrainNumber 恆為空字串(上面建 meta 時已被 `if (!r.TrainNumber) continue`
        // 濾掉),⇒ meta 裡不可能存在任何合法的文湖線鍵。舊寫法多一層
        // `meta.get(no.split(',')[0])`,把 "137,200" 降級比對成 "137" 去撞高運量的車次鍵,
        // 是穩定的假匹配(實測 2026-08-01,4 個車次 34 筆全部撞錯),不是偶發噪音。
        // 這裡只做 exact match——對現有上游形狀恆為 undefined,不做任何降級比對。
        const m = meta.get(no);
        const cars = carsOf(r, ['Car1', 'Car2', 'Car3', 'Car4']);
        if (!cars) carsRejected++; // 同上,hw/br 合計一個計數器即可(不分系統),只加計數不改行為
        // dest/path 優先取倒數切段（新鮮）；沒配到才退回 meta（BR 恆為 undefined ⇒ 空）。
        // `at` 一併換成 TrackInfo 的基準時刻：它是這條 path 的時間基準，留著 CarWeightBR 的
        // UpdateTime 會讓前端的 stale-at 閘門拿兩個不同來源的時鐘互比。
        // 🔴 BR 一律不送 cars(2026-08-18)。看板與桌面小工具的擁擠度 join 都是
        // 「同終點、有 cars 的第一台」(index.html applyTrtcOfficialBoard / MetroBoardModel.crowdFor),
        // 鍵只有終點。本批之前 BR 的 dest 恆為 null ⇒ 那條 join 對 BR 結構上不可能命中;
        // 現在補了 dest,若再送 cars,「往動物園」的每一列都會被貼上同一台 BR 車的擁擠度——
        // 那是拿官方值去講一件官方沒說的事(哪一站的下一班是哪台車),違反「不畫假資料、不猜」。
        // dest 不能不送:trtcCensusVehicles 要求它是合法站序整數,null 會讓整包 payload 判 malformed。
        // 正解是把 join 改成逐車(看板 no ↔ trains[].stn 前綴),那是另一批;在那之前維持原狀。
        // ⚠️ 小工具吃同一份 payload 且 1.4.6(63) 已送審改不動 ⇒ 這道閘門只能放在伺服器端。
        trains.push({ no, sys: 'br', dir: segHit ? segHit.dir : +r.CID, stn: r.StationID,
          at: segHit && Number.isFinite(segHit.baseEpoch) ? segHit.baseEpoch : trtcEpoch(r.UpdateTime),
          dest: segHit ? segHit.destName : (m ? m.dest : null),
          path: segHit ? segHit.path : (m ? m.path : []) });
      }
      const legacy = { at: new Date().toISOString(), src: 'trtc',
        trains: trains.filter(t => t.at != null && /^[A-Z]+\d+$/.test(t.stn) && (t.dir === 1 || t.dir === 2)),
        board, cd: { rows: tk.length, dropped: cdDropped, dateDropped: boardDateDropped,
          pathDropped: pathCdDropped, pathDateDropped, pathNoTrainNo, carsRejected,
          // 倒數切段的觀測性：derived＝從倒數還原出幾台、cwRows＝CarWeightBR 去重後幾列、
          // matched＝實際配上的台數。derived 與 cwRows 是**兩個獨立來源**的車數，
          // 差很多就是有一邊在騙人（晨間觀察與每小時巡檢都讀這三個數）。
          brSeg: brSegStat,
          // 這一輪的上游是誰打的：colo 代碼(如 'NRT')＝集中輪詢生效中；'direct'＝退回各 colo
          // 直打(DO 掛了或沒綁定，量會回到 41 個 colo 各打)；'denied:HKG'＝落點違反區域限制被擋。
          // 🔴 這是「集中輪詢有沒有在跑」的唯一外部證據——回應長得對不代表省到了呼叫。
          poller: frame.poller, pollerAgeMs: frame.ageMs } };
      // TrackInfo collapsed rows 同時是位置錨點與唯一官方名冊；站名正規化、支線／終點消歧、
      // 身分延續皆在 Worker 完成。trip join 只附標籤，不決定任何車的存在。
      let boardPos = { at: null, feedMode: tkResult.ok ? 'official' : 'outage', rows: [], extensions: [],
        vehicles: [], dropped: {}, dayType: null, trips: [] };
      try { boardPos = await trtcBoardPositionAnchors(env, tk, tkResult.ok ? 'official' : 'outage',
        officialRequestStartedAt); }
      catch (e) {
        console.error('[trtc board-pos] 錨點組裝失敗:', (e && e.stack) || String(e));
        // 我方組裝錯誤也不是刪掉上一份官方車的證據；保留 D1 已知名冊續推。
        boardPos = await trtcOfficialHeldPayload(env, 'assembly-error');
      }
      // 「再下一班」裝飾進看板列：eta2 只增欄不動 board 既有欄位與列數，
      // 消費端（小工具/等車卡）沒解這個欄位就完全無感。join 鍵含 no+eta 判別欄與毒化
      // 邏輯（忠孝復興 BL/BR 撞名對），細節在 applyNext2ToBoard。held/outage 模式沒有
      // next2 ⇒ 整段自然跳過。
      applyNext2ToBoard(board, boardPos && boardPos.next2);
      // legacy 的 at/src/trains/board/cd 產生路徑與欄位順序不動；帳本預覽失敗一律
      // 回空陣列，不能拖垮原本逐車 API。
      let ledger = [];
      try { ledger = await trtcLedgerPreview(env, hwRaw, brRaw, tk); }
      catch (e) { console.error('[trtc ledger] API 組裝失敗:', (e && e.stack) || String(e)); }
      trtcMem = { data: { ...legacy, boardPos, ledger }, raw: { hw: hwRaw, br: brRaw, tk }, at: Date.now() };
    }
    return await jsonResCached(edge, cacheKey, trtcMem.data, 200, 'public, s-maxage=15, stale-while-revalidate=120');
  } catch (e) {
    // 上游失敗只能讓 legacy 資訊降級，不能把已經從官方站牌建立的車全數清掉。
    // 持久名冊沒有缺訊時限；位置由各車 timeline 續推並在已知終點退場。
    const heldBoardPos = await trtcOfficialHeldPayload(env, 'upstream-error');
    if (stale && Date.now() - stale.at < 5 * 60e3) {
      return jsonRes({ ...stale.data, boardPos: heldBoardPos }, 200, 'public, s-maxage=15');
    }
    // 軟失敗:回 200+src:null，只讓 legacy trains／看板校正 no-op；boardPos 仍帶持久官方名冊。
    // 負向結果也快取 15s,免得上游持續掛時每個請求 1:1 重打上游。不帶 error 字串進 body。
    // board 不帶(降級時看板前端直接退回 _tt 路徑,不需要空陣列以外的形狀)。
    // cd 一併帶上(值為 0/0):少了它,驗收腳本的觀測性斷言會紅在「worker 沒回 cd 欄位」,
    // 把「上游掛掉」這個環境問題指成程式缺陷(Re-review-2 P-5)。
    let ledger = [];
    try { ledger = await trtcLedgerMaterialized(env, Math.floor(Date.now() / 1000)); } catch (e) {}
    return await jsonResCached(edge, cacheKey, { at: new Date().toISOString(), src: null, trains: [], board: [],
      boardPos: heldBoardPos,
      cd: { rows: 0, dropped: 0, dateDropped: 0, pathDropped: 0, pathDateDropped: 0, pathNoTrainNo: 0 }, ledger }, 200, 'public, s-maxage=15');
  }
}

// ── 北捷看板事件帳本(B1):D1 編排層 ──
// 事件推導與身分指派全在 scripts/trtc_board_ledger.mjs 的純函式；這裡只負責資產、上游、D1。
// 🔴 模組層只快取【已經載好】的 model,不快取進行中的 promise(2026-09-23 事故):
//    進行中的 promise 背後的 env.ASSETS.fetch 屬於發起它的那個 request;那個 request 被取消時 I/O 跟著
//    被取消、promise 永遠不 resolve,之後同一個 isolate 裡每個 await 它的人——cron 帳本、綁定器、等車卡、
//    訪客的 trtcLive——全部一起卡死(正式站實況:cron 每發跑滿 15 分鐘被 exceededWallTime 砍掉,
//    帳本斷層 5–27 分鐘反覆出現)。改成各自載入、載好才寫回:冷啟動那一刻可能多載一兩份,
//    換來一個 request 被取消不會拖死整個 isolate。守門人:scripts/verify_trtc_model_memo.mjs。
let trtcLedgerModelCache = null;
let trtcBoardModelCache = null;
let trtcLedgerSchemaReady = false;

async function trtcLedgerAssetJson(env, path) {
  const r = await env.ASSETS.fetch(new Request(`https://assets.local/${path}`));
  if (!r.ok) throw new Error(`ledger asset ${path} ${r.status}`);
  return r.json();
}

function trtcModelSources(env) {
  return Promise.all([
    trtcLedgerAssetJson(env, 'data/trtc.json'),
    trtcLedgerAssetJson(env, 'data/trtc_times.json'),
    trtcLedgerAssetJson(env, 'data/trtc_codes.json'),
  ]);
}

async function trtcLedgerModel(env) { // 帳本用:含 Y(記憶體裡照算,寫 D1 時排除,見 TRTC_LEDGER_UNSTORED_LINES)
  if (trtcLedgerModelCache) return trtcLedgerModelCache;
  const [trtc, times, codes] = await trtcModelSources(env);
  const model = buildTrtcModel(trtc, times, codes, { includeY: true });
  if (!trtcLedgerModelCache) trtcLedgerModelCache = model;
  return trtcLedgerModelCache;
}

async function trtcBoardModel(env) { // 前端位置錨點用:含 Y(同一份 TrackInfo 已夾帶,不多打上游也不多寫帳本)
  if (trtcBoardModelCache) return trtcBoardModelCache;
  const [trtc, times, codes] = await trtcModelSources(env);
  const model = buildTrtcModel(trtc, times, codes, { includeY: true });
  if (!trtcBoardModelCache) trtcBoardModelCache = model;
  return trtcBoardModelCache;
}

// ── 逐班綁定器(工項2-3):資產、D1 讀寫全在這裡,身分/shift 判斷全在 trtc_board_ledger.mjs ──
// 與上面兩個 model 同一條規矩:只快取載好的表,不快取進行中的 promise。
let trtcDayTypeTableCache = null;
async function trtcDayTypeTable(env) { // data/tw_daytype.json:TW_DAYTYPE 的後端副本(前端本單不改)
  if (trtcDayTypeTableCache) return trtcDayTypeTableCache;
  const table = await trtcLedgerAssetJson(env, 'data/tw_daytype.json');
  if (!trtcDayTypeTableCache) trtcDayTypeTableCache = table;
  return trtcDayTypeTableCache;
}

let trtcTripSetsCache = null; // { day, tripSets, dayKeys } —— 一天只需重建一次,不隨每輪 cron 重算
let trtcTripBindingReconciledDay = null; // 舊版 zombie 低頻表對帳：每營運日只全表掃一次
// 沿用本檔其他 D1 大批寫入的 80 句保守上限；大型移轉分批，marker 只在最後一批寫入。
const TRTC_TRIP_BINDING_BATCH_SIZE = 80;
async function trtcTripSetsForDay(env, day) {
  if (trtcTripSetsCache && trtcTripSetsCache.day === day) return trtcTripSetsCache;
  const [[, times], dayTypeTable] = await Promise.all([trtcModelSources(env), trtcDayTypeTable(env)]);
  trtcTripSetsCache = { day, ...buildTripSetsByLineDir(times, dayTypeTable, day) };
  return trtcTripSetsCache;
}

// 冷啟動載回:優先讀 trtc_state['trip_dyn'](day 相符即整包還原,含 lastShift/badStreak 等動態延續
// 狀態,round-trip 完全等價——見 R4);trip_dyn 缺或跨日才退化用 trtc_trip_bindings 重建身分
// (動態欄位只能歸零,一輪內會自然回溫,不影響正確性只影響安全閥計數短暫重算)。
async function loadTrtcTripBindingState(env, day) {
  if (!await ensureTrtcLedger(env)) return { bindings: [], source: 'unavailable' };
  const db = env.TRTC_LEDGER;
  const stateRow = await db.prepare(`SELECT v FROM trtc_state WHERE k='trip_dyn'`).first();
  if (stateRow && stateRow.v) {
    try {
      const parsed = JSON.parse(stateRow.v);
      if (parsed && parsed.day === day && Array.isArray(parsed.bindings)) {
        return { bindings: parsed.bindings, source: 'trip_dyn' };
      }
    } catch (e) {
      console.warn('[trtc-binder] trip_dyn 解析失敗,改走冷啟動重建:', (e && e.message) || String(e));
    }
  }
  // 第一次修復前的關係表可能含有舊版驅逐時沒刪掉的 zombie。若當下連
  // trip_dyn 也遺失，兩者無法從關係表自身分辨；在本版對帳 marker 建立前必須
  // fail closed，不把舊 active row 當權威。當輪將由新鮮 claims 重建，persist 再全量種回
  // 乾淨關係表與 marker。之後 trip_dyn 再遺失才會走下方可信 fallback。
  const marker = await db.prepare(`SELECT v FROM trtc_state WHERE k='trip_binding_reconcile_v1'`).first();
  if (!marker || marker.v !== day) return { bindings: [], source: 'legacy-untrusted' };
  trtcTripBindingReconciledDay = day;
  const rows = await db.prepare(`SELECT line,dir,trip_key,track_id,bound_epoch,birth,done,rebinds
      FROM trtc_trip_bindings WHERE day=?`).bind(day).all();
  return { source: 'relation', bindings: (rows.results || []).map(r => ({
    line: r.line, dir: Number(r.dir), tripKey: r.trip_key, trackId: r.track_id,
    boundEpoch: Number(r.bound_epoch), birth: r.birth, done: !!r.done, rebinds: Number(r.rebinds) || 0,
    lastShift: 0, lastTo: null, lastArrEpoch: null, lastSeenEpoch: null, reachedEndEpoch: null, badStreak: 0,
  })) };
}

// 寫入紀律(設計書 §6):events 觸及的關係列依本輪最終狀態處理——final binding 存在
// 就 upsert；目的地改變／安全閥驅逐後 final binding 不存在就 physical delete，避免冷啟動
// fallback 復活舊列。reattach/done 仍走原 upsert 路徑；同輪先 evict 後重生同 key 則 final wins。
// trtc_state['trip_dyn'] 每輪整包覆寫 1 次(綁定器跨輪接續與訪客 join 都讀它)。
async function persistTrtcTripBindingRound(env, day, nowEpoch, dayType, round1, round2) {
  if (!await ensureTrtcLedger(env)) return { bindingRows: 0, bindingDeletes: 0, reconciledRows: 0 };
  const db = env.TRTC_LEDGER;
  // 關係表不收 Y(見 TRTC_LEDGER_UNSTORED_LINES);trip_dyn 只收最近 30 分鐘內看見的 Y(見 TRTC_TRIP_DYN_UNSTORED_TTL_SEC)。
  // 部署前已寫進關係表的 Y 列不會再被更新,由 pruneTrtcLedger 依保留期刪除。
  const finalBindings = (round2 && round2.bindings) || [];
  const bindings = finalBindings.filter(trtcLedgerStorable);
  const dynBindings = finalBindings.filter(b => trtcLedgerStorable(b) ||
    nowEpoch - Number(b.lastSeenEpoch) <= TRTC_TRIP_DYN_UNSTORED_TTL_SEC);
  // round1 驅逐後，round2 可能已沒有這個 key；合併兩 pass 事件是 persistence 函式自身
  // 的契約，不讓呼叫端漏傳 round1 就靜默復發 zombie。
  const events = [...((round1 && round1.events) || []), ...((round2 && round2.events) || [])]
    .filter(trtcLedgerStorable);
  // 連同當日低頻關係表對帳，一併清掉部署前舊版已留下、但新版不會再發
  // evict event 的 zombie。用 trtc_state marker 保證每營運日只全表掃一次；新 isolate 會從
  // D1 marker 恢復，不會因記憶體 cache 失效重複掃數百列。後續新驅逐仍靠 event 當輪刪除。
  let relationalBindings = null, reconciliation = false;
  if (trtcTripBindingReconciledDay !== day) {
    const marker = await db.prepare(`SELECT v FROM trtc_state WHERE k='trip_binding_reconcile_v1'`).first();
    if (marker && marker.v === day) {
      trtcTripBindingReconciledDay = day;
    } else {
      const relational = await db.prepare(`SELECT line,dir,trip_key,track_id,bound_epoch,birth,done,rebinds
          FROM trtc_trip_bindings WHERE day=?`)
        .bind(day).all();
      relationalBindings = relational.results || [];
      reconciliation = true;
    }
  }
  const plan = planTrtcTripBindingPersistence(bindings, events, relationalBindings, reconciliation);
  const statements = [];
  for (const rec of plan.upserts) {
    statements.push(db.prepare(`INSERT INTO trtc_trip_bindings
        (day,line,dir,trip_key,track_id,bound_epoch,birth,done,rebinds) VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(day,line,dir,trip_key) DO UPDATE SET
          track_id=excluded.track_id, bound_epoch=excluded.bound_epoch, birth=excluded.birth,
          done=excluded.done, rebinds=excluded.rebinds`)
      .bind(day, rec.line, rec.dir, rec.tripKey, rec.trackId, rec.boundEpoch, rec.birth, rec.done ? 1 : 0, rec.rebinds));
  }
  for (const rec of plan.deletes) {
    statements.push(db.prepare(`DELETE FROM trtc_trip_bindings
        WHERE day=? AND line=? AND dir=? AND trip_key=?`)
      .bind(day, rec.line, rec.dir, rec.tripKey));
  }
  const stateStatements = [db.prepare(`INSERT INTO trtc_state (k,v) VALUES ('trip_dyn',?)
      ON CONFLICT(k) DO UPDATE SET v=excluded.v`)
    .bind(JSON.stringify({ at: nowEpoch, day, dayType, bindings: dynBindings }))];
  if (reconciliation) stateStatements.push(db.prepare(`INSERT INTO trtc_state (k,v)
      VALUES ('trip_binding_reconcile_v1',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).bind(day));
  let batches = 0;
  if (statements.length + stateStatements.length <= TRTC_TRIP_BINDING_BATCH_SIZE) {
    await db.batch([...statements, ...stateStatements]); batches++;
  } else {
    // 任何大型分批寫（不只首次 migration）都先讓 fallback marker 失效。否則日內 marker 已存在時
    // 第二批失敗，半套 relation 仍會被當成可信。最後再把 trip_dyn+marker 同批恢復。
    await db.batch([db.prepare(`DELETE FROM trtc_state WHERE k='trip_binding_reconcile_v1'`)]); batches++;
    trtcTripBindingReconciledDay = null;
    for (let i = 0; i < statements.length; i += TRTC_TRIP_BINDING_BATCH_SIZE) {
      await db.batch(statements.slice(i, i + TRTC_TRIP_BINDING_BATCH_SIZE)); batches++;
    }
    if (!reconciliation) stateStatements.push(db.prepare(`INSERT INTO trtc_state (k,v)
      VALUES ('trip_binding_reconcile_v1',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).bind(day));
    await db.batch(stateStatements); batches++;
    trtcTripBindingReconciledDay = day;
  }
  if (reconciliation) trtcTripBindingReconciledDay = day;
  return { bindingRows: plan.upserts.length, bindingDeletes: plan.deletes.length,
    reconciledRows: relationalBindings ? relationalBindings.length : 0, batches };
}

// 訪客 join 用(工項5):只讀 trtc_state['trip_dyn'],day 不符或缺列就回 null——不做
// loadTrtcTripBindingState 那種退化重建(那是給 cron 冷啟動用的健壯性;訪客路徑掉一輪只是這輪
// 沒有 trips[],不值得多打一次 trtc_trip_bindings 全表查詢)。
async function loadTrtcTripDynSnapshot(env, day) {
  if (!await ensureTrtcLedger(env)) return null;
  const db = env.TRTC_LEDGER;
  const stateRow = await db.prepare(`SELECT v FROM trtc_state WHERE k='trip_dyn'`).first();
  if (!stateRow || !stateRow.v) return null;
  try {
    const parsed = JSON.parse(stateRow.v);
    if (parsed && parsed.day === day && Array.isArray(parsed.bindings)) {
      return { dayType: parsed.dayType || null, bindings: parsed.bindings };
    }
  } catch (e) {
    console.warn('[trtc board-pos] trip_dyn 解析失敗(訪客 join 這輪略過):', (e && e.message) || String(e));
  }
  return null;
}

// 訪客 join 用(工項5):hw_no 別名表,day 全表一次讀(低頻寫,見設計書§6 寫入量估計)。
async function loadTrtcHwNoAliases(env, day) {
  if (!await ensureTrtcLedger(env)) return new Map();
  const db = env.TRTC_LEDGER;
  const result = await db.prepare(`SELECT alias,track_id FROM trtc_track_aliases WHERE day=? AND alias_type='hw_no'`)
    .bind(day).all();
  return new Map((result.results || []).map(x => [String(x.alias), String(x.track_id)]));
}

async function ensureTrtcLedger(env) {
  if (!env || !env.TRTC_LEDGER) return false;
  if (!trtcLedgerSchemaReady) {
    await env.TRTC_LEDGER.batch(TRTC_LEDGER_SCHEMA.map(sql => env.TRTC_LEDGER.prepare(sql)));
    trtcLedgerSchemaReady = true;
  }
  return true;
}

async function trtcLedgerContext(env, day, nowEpoch) {
  if (!await ensureTrtcLedger(env)) return { priorTracks: [], aliases: [], historicalEvents: [] };
  const db = env.TRTC_LEDGER;
  const [tracks, aliases, events] = await Promise.all([
    db.prepare(`SELECT day,track_id,line,dir,station_idx,progress,official_no,crowd,evidence,
        evidence_epoch,last_seen_epoch,payload FROM trtc_tracks
        WHERE day=? AND last_seen_epoch>=?`).bind(day, nowEpoch - 30 * 60).all(),
    db.prepare(`SELECT day,alias_type,alias,track_id,first_seen_epoch,last_seen_epoch
        FROM trtc_track_aliases WHERE day=?`).bind(day).all(),
    // 同一分鐘重跑必須用同一組基線：本分鐘才寫的事件不可立刻回頭改變本分鐘的 run。
    db.prepare(`SELECT day,line,dir,train_key,station_idx,kind,epoch,src,state
        FROM trtc_events WHERE day=? AND kind='arr' AND state<>'forecast' AND updated_epoch<?
        ORDER BY epoch DESC LIMIT 4000`).bind(day, nowEpoch).all(),
  ]);
  return {
    priorTracks: tracks.results || [], aliases: aliases.results || [], historicalEvents: events.results || [],
  };
}

function trtcBoardEpoch(rows, fallbackEpoch) {
  let newest = null;
  for (const row of rows || []) {
    const t = trtcEpoch(row && row.NowDateTime);
    if (Number.isFinite(t) && (newest == null || t > newest)) newest = t;
  }
  return newest == null ? fallbackEpoch : newest;
}

let trtcBoardBranchHintDay = null;
let trtcBoardBranchHints = new Map();
let trtcBoardBranchHintsLoaded = false;

async function loadTrtcBoardBranchHints(env, day) {
  if (!await ensureTrtcLedger(env)) return new Map();
  const result = await env.TRTC_LEDGER.prepare(`SELECT a.alias,t.line
      FROM trtc_track_aliases a JOIN trtc_tracks t ON t.day=a.day AND t.track_id=a.track_id
      WHERE a.day=? AND a.alias_type='hw_no' AND t.line IN ('O_LUZHOU','O_XINZHUANG')`)
    .bind(day).all();
  return new Map((result.results || []).map(x => [String(x.alias), String(x.line)]));
}

// v4 刻意換 key：v3 的 BR 無號跨輪配對曾產生 3～20 秒一站的假 history。
// 新規則必須從當下官方時間線乾淨建冊，不能讓錯誤的 ID／續推週期繼續流入畫面。
const TRTC_OFFICIAL_ROSTER_KEY = 'official_roster_v4';
const TRTC_OFFICIAL_CAS_RETRIES = 4;
// 斷訊起點記錄。持久名冊本身就是「斷訊當下的車輛名單快照」（靜默期間沒有任何一輪會覆蓋它），
// 這一把只補它答不出來的那件事：這段空白到底是「官方真的斷了」還是「只是沒人來查」。
// 前者才能對使用者說中斷，後者只能說重新校正。
const TRTC_OFFICIAL_OUTAGE_KEY = 'official_outage_v1';
// 官方正常 15～60 秒一輪；3 分鐘沒動就是真的斷了——與前端 TRTC_FEED_STALE_SEC 同一個推導，
// 刻意共用同一個數字，不另外發明門檻。落差小於它的空白屬正常跳拍，照舊 carry。
const TRTC_OFFICIAL_REALIGN_SEC = 180;
// 🔴 起點剛發車的首段,下一站會並列兩筆倒數,雙車同段是合法狀態
// ——同一段軌道上有幾台車，官方的倒數自己會說；用「幾台算太多」去猜只會誤殺合法的兩台。
// 規則收斂成一條：一個倒數就是一台車（TRTC_OFFICIAL_ONLY）。故段擠自癒設 0 停用，
// 機制與驗收保留，日後若真需要「結果荒謬就重排」的後備再開。
const TRTC_OFFICIAL_CROWD_LIMIT = 0;
// 有倒數才畫：2026-08-17 一度啟用,但已編號的車一律當作還在線上,不該從畫面消失。
// 改由「失去倒數的車繼續沿線往前跑、到終點收車」解決疊車,故關閉。機制與驗收保留。
const TRTC_OFFICIAL_ONLY = false;
// 恢復通知在名冊裡帶多久。夠久讓斷訊後才開頁面的人也看得到跳動的原因，又不會久到變成常駐雜訊。
const TRTC_OFFICIAL_RECOVERY_NOTICE_SEC = 600;

// TrackInfo 正常列以官方 NowDateTime 當 revision；合法空列沒有可用的官方時刻，才採
// 本輪 acquisition 秒。revision 只負責拒絕較舊 frame；同 revision 仍須再比 sourceFrameKey，因為合法
// 空列或上游同秒修訂都可能與上一份內容不同，不能只靠秒數把 fresh rows 誤當成重播。
function trtcOfficialSourceRevision(rows, nowEpoch = Math.floor(Date.now() / 1000)) {
  const epoch = trtcBoardEpoch(rows, null);
  return epoch == null ? Math.floor(Number(nowEpoch)) : epoch;
}

function trtcOfficialFrameKey(rows) {
  const canonical = (rows || []).map(row => JSON.stringify([
    String(row && row.line || ''), Number(row && row.dir), Number(row && row.from), Number(row && row.to),
    Number(row && (row.dest ?? row.destIdx)), Number(row && row.run), Number(row && row.arrEpoch),
    String(row && row.no || ''), row && row.terminal ? 1 : 0,
    (Array.isArray(row && row.timeline) ? row.timeline : []).map(item => [Number(item.from), Number(item.to),
      Number(item.depEpoch), Number(item.arrEpoch), item.terminal ? 1 : 0]),
  ])).sort();
  // 保留完整 canonical frame 而非短雜湊，讓相等判斷沒有碰撞造成漏車的可能。
  return JSON.stringify(canonical);
}

function trtcOfficialFrameOrder(rows, frameKey = trtcOfficialFrameKey(rows)) {
  const count = Array.isArray(rows) ? rows.length : 0;
  // 只用在 acquisition timestamp 完全相同的極端 tie：合法 empty 優先清 ghost；
  // 非空 frame 先取列較完整者，再以 canonical bytes 決勝，確保所有 PoP 同一答案。
  return `${count === 0 ? '2' : '1'}:${String(count).padStart(8, '0')}:${frameKey}`;
}

function trtcOfficialOutagePayload() {
  return { at: null, feedMode: 'outage', rosterStateSource: 'outage', degraded: true,
    rows: [], extensions: [], vehicles: [], dropped: {}, dayType: null, trips: [] };
}

// TrackInfo 當輪讀取失敗不是「車不存在」的證據。新開頁面沒有前端上一幀可 hold，若這裡仍回
// outage，就會把 D1 裡已經從官方站牌建立、且仍在跑的整份名冊丟掉，畫面退回班表且所有官方
// 車次同時消失。持久名冊就是跨 request／跨 isolate 的最後成功官方狀態；讀取失敗時只讀不寫，
// 讓每台車依自己的 timeline 繼續到終點。沒有任意資料齡 timeout，終點退場仍由同一條時間軸決定。
async function trtcOfficialHeldPayload(env, reason = 'feed-outage') {
  try {
    const db = env && env.TRTC_LEDGER;
    if (!db) return trtcOfficialOutagePayload();
    const held = await trtcReadOfficialRoster(db);
    const roster = held && held.state;
    if (!roster || !Array.isArray(roster.vehicles) || !Number.isFinite(Number(roster.sourceRevision)) ||
        !Number.isFinite(Number(roster.nowEpoch))) return trtcOfficialOutagePayload();
    // 這一輪確實是「官方沒給可用資料」，不是「沒人來查」——把起點記下來，恢復時才說得出
    // 是中斷造成的跳動。名冊本身就是斷訊當下的車輛名單快照，靜默期間沒有任何一輪會覆蓋它。
    await trtcNoteOfficialOutage(db, roster, reason);
    const vehicles = roster.vehicles.map(vehicle => ({ ...vehicle }));
    const rows = Array.isArray(roster.rows)
      ? roster.rows.map(row => ({ ...row })) : trtcOfficialRowsFromRoster(roster);
    return {
      at: Number(roster.nowEpoch), feedMode: 'official', sourceRevision: Number(roster.sourceRevision),
      rosterStateSource: 'd1-held-after-outage', degraded: true, held: true, holdReason: String(reason),
      ...(roster.recovery ? { recovery: roster.recovery } : {}),
      rows, extensions: vehicles.filter(vehicle => vehicle && vehicle.extension), vehicles,
      identityAudit: roster.diagnostics || {}, dropped: {}, dayType: null, trips: [],
    };
  } catch (error) {
    console.warn('[trtc official roster] 讀取持久名冊失敗，才退回班表:',
      (error && error.message) || String(error));
    return trtcOfficialOutagePayload();
  }
}

// 斷訊起點只記一次：靜默期間每個 request 都會走到 held 路徑，覆蓋就會讓「斷了多久」被一路
// 刷新成 0，永遠等不到恢復判定。INSERT ... DO NOTHING 讓第一輪定案，清除點在恢復輪寫入成功之後。
// 內容全部由名冊自身導出（不用 Date.now()），各 PoP 併發寫出的位元組才會一致。
async function trtcNoteOfficialOutage(db, roster, reason) {
  try {
    await db.prepare('INSERT INTO trtc_state (k,v) VALUES (?,?) ON CONFLICT(k) DO NOTHING')
      .bind(TRTC_OFFICIAL_OUTAGE_KEY, JSON.stringify({
        reason: String(reason), lastGoodRevision: Number(roster.sourceRevision),
        lastGoodEpoch: Number(roster.nowEpoch),
        vehicleCount: Array.isArray(roster.vehicles) ? roster.vehicles.length : 0,
      })).run();
  } catch (error) {
    console.warn('[trtc official roster] 記錄斷訊起點失敗（不影響出車）:',
      (error && error.message) || String(error));
  }
}

async function trtcReadOfficialOutage(db) {
  try {
    const row = await db.prepare('SELECT v FROM trtc_state WHERE k=?')
      .bind(TRTC_OFFICIAL_OUTAGE_KEY).first();
    if (!row || !row.v) return null;
    const parsed = JSON.parse(String(row.v));
    return parsed && Number.isFinite(Number(parsed.lastGoodRevision)) ? parsed : null;
  } catch (error) { return null; }
}

async function trtcClearOfficialOutage(db) {
  try { await db.prepare('DELETE FROM trtc_state WHERE k=?').bind(TRTC_OFFICIAL_OUTAGE_KEY).run(); }
  catch (error) {
    console.warn('[trtc official roster] 清除斷訊記錄失敗:', (error && error.message) || String(error));
  }
}

function trtcOfficialRevision(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : -Infinity;
}

function trtcOfficialStateFromText(text) {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && parsed.schema === 4 && Array.isArray(parsed.vehicles) ? parsed : null;
  } catch (e) { return null; }
}

function trtcOfficialRowsFromRoster(roster) {
  return (roster && Array.isArray(roster.vehicles) ? roster.vehicles : [])
    .filter(vehicle => vehicle && !vehicle.extension)
    .map(vehicle => ({
      vehicleId: String(vehicle.vehicleId), line: vehicle.line, dir: Number(vehicle.dir),
      from: Number(vehicle.from), to: Number(vehicle.to), dest: Number(vehicle.dest),
      run: Number(vehicle.run), arrEpoch: Number(vehicle.arrEpoch), no: vehicle.officialNo || '',
      terminal: !!vehicle.terminal,
      timeline: Array.isArray(vehicle.timeline) ? vehicle.timeline.map(item => ({ ...item })) : [],
    }));
}

function trtcOfficialRowsForJoin(rosterRows) {
  return (rosterRows || []).map(row => ({ ...row, destIdx: Number(row.dest) }));
}

function trtcOfficialRosterSnapshot(model, rows, prior, day, nowEpoch, sourceRevision,
  sourceFrameKey = trtcOfficialFrameKey(rows), realignSec = TRTC_OFFICIAL_REALIGN_SEC) {
  // 自我察覺重置：這一輪若畫出「同一段軌道 ≥3 台車」
  // 這種物理上不可能的畫面，就對那幾條線用同一輪的官方資料重跑一次、依當下官方名單重建。
  const roster = reduceOfficialRosterSelfHealing({ model, rows, prior, day, nowEpoch, sourceRevision,
    realignSec, crowdLimit: TRTC_OFFICIAL_CROWD_LIMIT, officialOnly: TRTC_OFFICIAL_ONLY });
  // rows 也進同一 CAS blob：若較舊 PoP 輸給較新的 D1 revision，回應必須採較新 snapshot
  // 自己的 row↔vehicleId 對應，不能把舊 request rows 與新 roster 混成不存在的組合。
  return { ...roster, sourceFrameKey, sourceFrameOrder: trtcOfficialFrameOrder(rows, sourceFrameKey),
    rows: trtcOfficialRowsFromRoster(roster) };
}

// 同一 frame 不重跑 reducer：相同證據只能建立一次身分（2026-08-15 幽靈車根因之一——
// 同 frame 較晚 observation 落到 snapshot 重放，每次重放都有再出生的機會）。
// 較晚 observation 仍要寫進 freshness barrier 擋住其後夾入的遲到異 frame，
// 但 vehicles/rows/nextSequence/diagnostics 一律原封不動，只更新 observation metadata。
function trtcOfficialNextState(model, rows, priorState, day, nowEpoch, sourceRevision, sourceFrameKey,
  sourceObservedEpoch) {
  if (priorState && trtcOfficialRevision(priorState.sourceRevision) === trtcOfficialRevision(sourceRevision) &&
      String(priorState.sourceFrameKey || '') === sourceFrameKey) {
    return { ...priorState, sourceObservedEpoch };
  }
  const next = trtcOfficialRosterSnapshot(model, rows, priorState, day, nowEpoch, sourceRevision, sourceFrameKey);
  next.sourceObservedEpoch = sourceObservedEpoch;
  const crowdHealed = (next.diagnostics && next.diagnostics.crowdHealedLines) || [];
  // 🔴 前端把 recovery.lines 說成「即時訊號已恢復」。走重排路徑的原因有三種，只有一種是斷訊：
  //   斷訊恢復（gapRealignedLines）＝這條線真的消失過一段時間 ⇒ 該通知
  //   自我察覺重置／有倒數才畫    ＝上游一直在報,是我們自己的畫法在收斂 ⇒ 通知就是謊話
  // 「有倒數才畫」每輪都會重排每一條有官方列的線,若不分開,恢復橫幅會永遠掛著。
  const realignedLines = (next.diagnostics && next.diagnostics.gapRealignedLines) || [];
  if (crowdHealed.length > 0) {
    console.warn(`[trtc official roster] 自我察覺重置：${crowdHealed.join('、')}`
      + `（重排前最擠一段 ${next.diagnostics.crowdWorstBefore} 台、重排後 ${next.diagnostics.crowdWorst} 台、`
      + `清掉 ${next.diagnostics.realigned || 0} 台、補回 ${next.diagnostics.recoveryBirths || 0} 台）`);
  }
  if (realignedLines.length > 0) {
    // 訊號回來的那一輪：把「為什麼畫面會跳」記在名冊裡帶給前端。
    // partial＝同一輪還有別條線一直正常在報 ⇒ 一定是上游那幾條線斷了，不可能是「沒人來查」。
    const priorSeen = priorState && priorState.feedSeen && typeof priorState.feedSeen === 'object'
      ? priorState.feedSeen : {};
    const lastSeen = realignedLines.map(line => Number(priorSeen[line]))
      .filter(value => Number.isFinite(value));
    next.recovery = {
      atEpoch: Number(nowEpoch), lines: realignedLines.slice(),
      outageSec: lastSeen.length ? Math.max(0, Number(nowEpoch) - Math.max(...lastSeen)) : null,
      partial: realignedLines.length < (Number(next.diagnostics.linesWithRows) || realignedLines.length),
      // 只算斷訊那幾條線清掉／補回的車：同一輪若還有別條線被自我察覺重置，
      // 那些車與「訊號恢復」無關，算進來會讓使用者看到的數字對不上畫面。
      removed: realignedLines.reduce((sum, line) =>
        sum + (Number((next.diagnostics.realignedByLine || {})[line]) || 0), 0),
      after: next.vehicles.length,
      // 恢復輪同時會做兩件方向相反的事：清掉配不到的推估車、以及把官方此刻報的站間列補成車。
      // 只回報前者會讓「車數怎麼變的」對不起來（實測 −9／+11）。
      restored: realignedLines.reduce((sum, line) =>
        sum + (Number((next.diagnostics.recoveryBirthsByLine || {})[line]) || 0), 0),
      before: Array.isArray(priorState && priorState.vehicles) ? priorState.vehicles.length : null,
    };
  } else if (priorState && priorState.recovery &&
      Number(nowEpoch) - Number(priorState.recovery.atEpoch) <= TRTC_OFFICIAL_RECOVERY_NOTICE_SEC) {
    // 通知要活過恢復後的那幾分鐘，否則只有「恰好在那一秒開著頁面的人」看得到跳動的解釋。
    next.recovery = priorState.recovery;
  }
  // 復原檢查哨兵：同一份出生證據對應多個活著的 ID＝幽靈車正在形成。只告警不改行為。
  const dupSignatures = next.diagnostics && Number(next.diagnostics.duplicateBirthSignatures) || 0;
  if (dupSignatures > 0) {
    console.warn(`[trtc official roster] 幽靈車哨兵：${dupSignatures} 組出生證據對應多個 vehicleId` +
      `（replayBirthsBlocked=${next.diagnostics && next.diagnostics.replayBirthsBlocked || 0}、` +
      `duplicateRowsObserved=${next.diagnostics && next.diagnostics.duplicateRowsObserved || 0}）`);
  }
  return next;
}

function trtcD1Changes(result) {
  return Number(result && result.meta && result.meta.changes) || Number(result && result.changes) || 0;
}

async function trtcReadOfficialRoster(db) {
  const row = await db.prepare('SELECT v FROM trtc_state WHERE k=?').bind(TRTC_OFFICIAL_ROSTER_KEY).first();
  return { text: row && row.v ? String(row.v) : null, state: trtcOfficialStateFromText(row && row.v) };
}

// 單列 optimistic CAS：較新的 revision／acquisition order 直接讀回；同 frame 的較晚
// observation 仍更新 freshness barrier，避免其後夾入遲到的異 frame。
// UPDATE 把讀到的舊 v 放進 WHERE；INSERT 用 DO NOTHING，兩種 race 都有限重試。
async function trtcPersistOfficialRoster({ env, model, rows, day, nowEpoch, sourceRevision,
  sourceObservedEpoch = nowEpoch,
  retries = TRTC_OFFICIAL_CAS_RETRIES }) {
  const sourceFrameKey = trtcOfficialFrameKey(rows);
  const sourceFrameOrder = trtcOfficialFrameOrder(rows, sourceFrameKey);
  const observedRevision = trtcOfficialRevision(sourceObservedEpoch);
  let db;
  try {
    if (!await ensureTrtcLedger(env)) {
      return { roster: trtcOfficialRosterSnapshot(model, rows, null, day, nowEpoch, sourceRevision, sourceFrameKey),
        rosterStateSource: 'deterministic-read-only', degraded: true, writes: 0 };
    }
    db = env.TRTC_LEDGER;
    for (let attempt = 0; attempt < retries; attempt++) {
      const current = await trtcReadOfficialRoster(db);
      const currentRevision = current.state && trtcOfficialRevision(current.state.sourceRevision);
      if (current.state && currentRevision > trtcOfficialRevision(sourceRevision)) {
        return { roster: current.state, rosterStateSource: 'd1-current', degraded: false, writes: 0 };
      }
      if (current.state && currentRevision === trtcOfficialRevision(sourceRevision) &&
          trtcOfficialRevision(current.state.sourceObservedEpoch) > observedRevision) {
        return { roster: current.state, rosterStateSource: 'd1-current', degraded: false, writes: 0 };
      }
      if (current.state && currentRevision === trtcOfficialRevision(sourceRevision) &&
          trtcOfficialRevision(current.state.sourceObservedEpoch) === observedRevision &&
          String(current.state.sourceFrameOrder || '') >= sourceFrameOrder) {
        return { roster: current.state, rosterStateSource: 'd1-current', degraded: false, writes: 0 };
      }
      const next = trtcOfficialNextState(model, rows, current.state, day, nowEpoch, sourceRevision,
        sourceFrameKey, sourceObservedEpoch);
      // 有線剛從長時間消失中回來才去讀斷訊記錄（罕見路徑），正常輪完全不碰它。
      const realigned = !!(next.recovery && next.recovery.atEpoch === Number(nowEpoch) &&
        Array.isArray(next.recovery.lines) && next.recovery.lines.length > 0);
      if (realigned) {
        const outageNote = await trtcReadOfficialOutage(db);
        next.recovery.confirmed = !!outageNote || !!next.recovery.partial;
        next.recovery.reason = outageNote && outageNote.reason ? String(outageNote.reason) : null;
      }
      const text = JSON.stringify(next);
      let result;
      if (current.text == null) {
        result = await db.prepare('INSERT INTO trtc_state (k,v) VALUES (?,?) ON CONFLICT(k) DO NOTHING')
          .bind(TRTC_OFFICIAL_ROSTER_KEY, text).run();
      } else {
        result = await db.prepare('UPDATE trtc_state SET v=? WHERE k=? AND v=?')
          .bind(text, TRTC_OFFICIAL_ROSTER_KEY, current.text).run();
      }
      if (trtcD1Changes(result) > 0) {
        // 對齊完成才清斷訊記錄：清早了而 CAS 又輸掉，下一個 PoP 就會把同一場斷訊當成新的一場。
        if (realigned) await trtcClearOfficialOutage(db);
        return { roster: next, rosterStateSource: 'd1-cas-write', degraded: false, writes: 1 };
      }
    }
    // 最後一次競爭若已被同 revision／更新 revision 寫入，照樣採權威 D1；否則保留 rows，
    // 但明確標成 read-only degraded，不因 CAS 熱點讓官方列整批消失。
    const latest = await trtcReadOfficialRoster(db);
    const latestRevision = latest.state && trtcOfficialRevision(latest.state.sourceRevision);
    if (latest.state && (latestRevision > trtcOfficialRevision(sourceRevision) ||
        (latestRevision === trtcOfficialRevision(sourceRevision) &&
          trtcOfficialRevision(latest.state.sourceObservedEpoch) > observedRevision) ||
        (latestRevision === trtcOfficialRevision(sourceRevision) &&
          trtcOfficialRevision(latest.state.sourceObservedEpoch) === observedRevision &&
          String(latest.state.sourceFrameOrder || '') >= sourceFrameOrder))) {
      return { roster: latest.state, rosterStateSource: 'd1-current-after-conflict', degraded: false, writes: 0 };
    }
    return { roster: trtcOfficialNextState(model, rows, latest.state, day, nowEpoch, sourceRevision,
      sourceFrameKey, sourceObservedEpoch),
      rosterStateSource: 'cas-conflict-read-only', degraded: true, writes: 0 };
  } catch (error) {
    console.warn('[trtc official roster] D1 不可用，改走 deterministic read-only:',
      (error && error.message) || String(error));
    return { roster: trtcOfficialRosterSnapshot(model, rows, null, day, nowEpoch, sourceRevision, sourceFrameKey),
      rosterStateSource: 'd1-error-read-only', degraded: true, writes: 0 };
  }
}

function trtcOfficialTripDecorations({ tripSets, rosterRows, bindings, aliasByHwNo }) {
  const candidates = [];
  for (const row of rosterRows || []) {
    // 每筆 official row 單獨 join，vehicleId 由同一筆 row 直接帶入；不靠兩個不同陣列的順序。
    const matches = joinBoardRowsToTrips({ tripSets, rows: [{ ...row, destIdx: row.dest }],
      bindings, aliasByHwNo });
    if (matches.length === 1) candidates.push({ vehicleId: String(row.vehicleId), tripKey: String(matches[0].key) });
  }
  const vehicleCounts = new Map(), tripCounts = new Map();
  for (const candidate of candidates) {
    vehicleCounts.set(candidate.vehicleId, (vehicleCounts.get(candidate.vehicleId) || 0) + 1);
    tripCounts.set(candidate.tripKey, (tripCounts.get(candidate.tripKey) || 0) + 1);
  }
  // 同一 trip 若撞到 duplicate occurrence／多列，全部 fail closed；tripKey 永遠只作裝飾。
  return new Map(candidates.filter(candidate => vehicleCounts.get(candidate.vehicleId) === 1 &&
    tripCounts.get(candidate.tripKey) === 1).map(candidate => [candidate.vehicleId, candidate.tripKey]));
}

async function trtcBoardPositionAnchors(env, rows, feedMode = 'official',
  sourceObservedEpoch = Date.now()) {
  if (feedMode !== 'official') return trtcOfficialHeldPayload(env, 'trackinfo-outage');
  const nowEpoch = trtcBoardEpoch(rows, Math.floor(Date.now() / 1000));
  const day = trtcServiceDay(nowEpoch);
  if (trtcBoardBranchHintDay !== day) {
    trtcBoardBranchHintDay = day;
    trtcBoardBranchHints = new Map();
    trtcBoardBranchHintsLoaded = false;
  }
  if (!trtcBoardBranchHintsLoaded) {
    try {
      for (const [no, line] of await loadTrtcBoardBranchHints(env, day)) trtcBoardBranchHints.set(no, line);
      trtcBoardBranchHintsLoaded = true;
    } catch (e) {
      console.warn('[trtc board-pos] 橘線分支提示讀取失敗:', (e && e.message) || String(e));
    }
  }
  const model = await trtcBoardModel(env);
  const resolved = resolveBoardRows(model, rows, trtcEpoch, trtcBoardBranchHints);
  trtcBoardBranchHints = resolved.lineHints;
  const claimed = claimBoardRows(model, resolved.rows, nowEpoch, new Map());
  const collapsed = attachOfficialTimelines(model, collapseClaims(claimed.claims), resolved.rows, new Map());
  const sourceRevision = trtcOfficialSourceRevision(rows, nowEpoch);
  const official = await trtcPersistOfficialRoster({ env, model, rows: collapsed, day, nowEpoch, sourceRevision,
    sourceObservedEpoch });
  const officialRows = official.roster.rows || trtcOfficialRowsFromRoster(official.roster);
  // 訪客唯讀 join(工項5,設計書§7):trip_dyn(≤60秒舊 cron 綁定)× 這一輪新鮮 collapsed 列,worker
  // 內完成,絕不寫 D1(單寫者=cron,無 isolate race)。任一讀取失敗或 trip_dyn 缺列一律降級成空
  // trips[]/dayType:null,不拖垮既有 9 欄位 rows 輸出(rows 欄位原樣,見下方,過渡期雙軌)。
  let trips = [], dayType = null, tripSets = null, dyn = null, aliasByHwNo = new Map();
  try {
    [dyn, aliasByHwNo] = await Promise.all([loadTrtcTripDynSnapshot(env, day), loadTrtcHwNoAliases(env, day)]);
    if (dyn) {
      dayType = dyn.dayType;
      ({ tripSets } = await trtcTripSetsForDay(env, day));
      // CAS 可能回傳另一個 PoP 已寫入的較新 official snapshot；相容 trips[] 與新 vehicle
      // 裝飾都必須以同一份 officialRows join，不能混用本 request 的較舊 collapsed。
      trips = joinBoardRowsToTrips({ tripSets, rows: trtcOfficialRowsForJoin(officialRows),
        bindings: dyn.bindings, aliasByHwNo });
    }
  } catch (e) {
    console.error('[trtc board-pos] 訪客 join 失敗(降級成空 trips[]):', (e && e.stack) || String(e));
  }
  const tripByVehicleId = tripSets && dyn ? trtcOfficialTripDecorations({ tripSets, rosterRows: officialRows,
    bindings: dyn.bindings, aliasByHwNo }) : new Map();
  const vehicles = official.roster.vehicles.map(vehicle => {
    const tripKey = tripByVehicleId.get(String(vehicle.vehicleId));
    return tripKey == null ? vehicle : { ...vehicle, tripKey };
  });
  const identityAudit = official.roster.diagnostics || {};
  if (Number(identityAudit.rejectedNumberJumps) > 0 || Number(identityAudit.numberConflicts) > 0) {
    console.warn('[trtc official roster] 車號身分矛盾已安全退牌:', JSON.stringify({
      sourceRevision, rejectedNumberJumps: Number(identityAudit.rejectedNumberJumps) || 0,
      numberConflicts: Number(identityAudit.numberConflicts) || 0,
      details: identityAudit.rejectedNumberJumpDetails || [],
    }));
  }
  // 小工具「再下一班」：只從在途官方名冊推導，推不出留白。
  // 失敗只影響 next2 自己（回空陣列），絕不拖垮名冊與看板本體。
  let next2 = [];
  try { next2 = deriveSecondArrivals(model, resolved.rows, vehicles); }
  catch (e) { console.error('[trtc next2] 第二班推導失敗(留白):', (e && e.stack) || String(e)); }
  return {
    at: official.roster.nowEpoch,
    feedMode,
    sourceRevision: official.roster.sourceRevision,
    rosterStateSource: official.rosterStateSource,
    degraded: official.degraded,
    // 官方訊號回來後畫面會跳一次（推估中的車被官方名單取代）。帶著它讓前端說得出原因，
    // 而不是讓使用者看到列車無故消失。恢復後仍會多帶幾分鐘，晚點開頁面的人也看得到。
    ...(official.roster.recovery ? { recovery: official.roster.recovery } : {}),
    rows: officialRows,
    extensions: vehicles.filter(vehicle => vehicle.extension),
    vehicles, identityAudit, next2,
    dropped: { ...resolved.dropped, unclaimed: claimed.unclaimed.length,
      collapsed: claimed.claims.length - collapsed.length,
      branchHinted: resolved.branch.hinted, branchFallback: resolved.branch.fallback,
      branchConflicts: resolved.branch.conflicts },
    dayType, trips,
  };
}

function ledgerTrackRows(updates) {
  return (updates || []).map(x => ({
    day: x.day, track_id: x.trackId, line: x.line, dir: x.dir, station_idx: x.stationIdx,
    progress: x.progress, official_no: x.officialNo, crowd: x.crowd == null ? null : JSON.stringify(x.crowd),
    evidence: x.evidence, evidence_epoch: x.evidenceEpoch, last_seen_epoch: x.lastSeenEpoch,
    payload: JSON.stringify(x.payload),
  }));
}

function ledgerEventRows(events) {
  return (events || []).map(x => ({
    day: x.day, line: x.line, dir: x.dir, train_key: x.trackId, station_idx: x.stationIdx,
    kind: x.kind, epoch: x.epoch, src: x.src,
    crowd: x.crowd == null ? null : JSON.stringify(x.crowd), state: x.state,
    observed_epoch: x.observedEpoch, updated_epoch: x.updatedEpoch,
  }));
}

function dedupeRows(rows, keyOf) {
  const out = new Map();
  for (const row of rows) out.set(keyOf(row), row);
  return [...out.values()];
}

function multiInsertStatements(db, table, columns, rows, chunkSize, suffix) {
  const statements = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    const part = rows.slice(i, i + chunkSize);
    const values = part.map(() => `(${columns.map(() => '?').join(',')})`).join(',');
    const sql = `INSERT INTO ${table} (${columns.join(',')}) VALUES ${values} ${suffix}`;
    statements.push(db.prepare(sql).bind(...part.flatMap(row => columns.map(c => row[c]))));
  }
  return statements;
}

// 環狀線(Y)的即時資料只能即用即丟、不留歷史:帳本裡逐日累積的表(events、tracks、車號別名、
// trip bindings 關係表)一律不收 Y。cron 記憶體裡照算;Y 的 track 不落 D1,換站後的新 track 靠綁定器的認回接上同一班。
// 例外是兩列每輪覆寫的工作狀態,每晚 03:30 整列刪除:官方名冊(理由見 pruneTrtcLedger)與
// trip_dyn(理由見 TRTC_TRIP_DYN_UNSTORED_TTL_SEC)。
// 守門人:scripts/verify_trtc_ledger_no_y.mjs(含逐道突變)。
const TRTC_LEDGER_UNSTORED_LINES = new Set(['Y']);
const trtcLedgerStorable = x => !TRTC_LEDGER_UNSTORED_LINES.has(x && x.line);
// trip_dyn 收 Y:綁定器跨輪接續(Y 的 track 不落 D1,換站後要靠 lastShift 認回)與訪客 join(車上的
// tripKey、看板 trips[],站牌「跟隨往 X 的班次」要用)都讀它。只留最近 30 分鐘內還被看板看見的
// Y 綁定,收班或斷訊超過這段時間的就丟。
const TRTC_TRIP_DYN_UNSTORED_TTL_SEC = 30 * 60;

async function persistTrtcLedger(env, parts, nowEpoch) {
  if (!await ensureTrtcLedger(env)) return { events: 0, tracks: 0, aliases: 0 };
  const db = env.TRTC_LEDGER;
  const eventRows = dedupeRows(parts.flatMap(x => ledgerEventRows(x.events.filter(trtcLedgerStorable))),
    x => `${x.day}|${x.line}|${x.dir}|${x.train_key}|${x.station_idx}|${x.kind}|${x.src}`);
  const trackRows = dedupeRows(parts.flatMap(x => ledgerTrackRows(x.trackUpdates.filter(trtcLedgerStorable))),
    x => `${x.day}|${x.track_id}`);
  // 別名列沒有線別欄,用同一輪 track 的線別判斷(Y 目前沒有官方車號,這道是防上游日後補上車號)。
  const unstoredTracks = new Set(parts.flatMap(x => x.trackUpdates).filter(x => !trtcLedgerStorable(x))
    .map(x => `${x.day}|${x.trackId}`));
  const aliasRows = dedupeRows(parts.flatMap(x => x.aliasUpdates || [])
    .filter(x => !unstoredTracks.has(`${x.day}|${x.trackId}`)).map(x => ({
    day: x.day, alias_type: x.aliasType, alias: x.alias, track_id: x.trackId,
    first_seen_epoch: x.epoch, last_seen_epoch: x.epoch,
  })), x => `${x.day}|${x.alias_type}|${x.alias}`);

  const statements = [];
  statements.push(...multiInsertStatements(db, 'trtc_events',
    ['day','line','dir','train_key','station_idx','kind','epoch','src','crowd','state','observed_epoch','updated_epoch'],
    eventRows, 5,
    `ON CONFLICT(day,line,dir,train_key,station_idx,kind,src) DO UPDATE SET
       epoch=excluded.epoch, crowd=COALESCE(excluded.crowd,trtc_events.crowd),
       state=excluded.state, observed_epoch=excluded.observed_epoch, updated_epoch=excluded.updated_epoch
     WHERE trtc_events.state='forecast' AND
       (excluded.state='observed' OR trtc_events.epoch>excluded.observed_epoch)`));
  statements.push(...multiInsertStatements(db, 'trtc_tracks',
    ['day','track_id','line','dir','station_idx','progress','official_no','crowd','evidence','evidence_epoch','last_seen_epoch','payload'],
    trackRows, 5,
    `ON CONFLICT(day,track_id) DO UPDATE SET
       line=excluded.line,dir=excluded.dir,station_idx=excluded.station_idx,progress=excluded.progress,
       official_no=COALESCE(excluded.official_no,trtc_tracks.official_no),crowd=COALESCE(excluded.crowd,trtc_tracks.crowd),
       evidence=excluded.evidence,evidence_epoch=excluded.evidence_epoch,last_seen_epoch=excluded.last_seen_epoch,
       payload=excluded.payload`));
  statements.push(...multiInsertStatements(db, 'trtc_track_aliases',
    ['day','alias_type','alias','track_id','first_seen_epoch','last_seen_epoch'], aliasRows, 10,
    `ON CONFLICT(day,alias_type,alias) DO UPDATE SET
       last_seen_epoch=excluded.last_seen_epoch`));
  // 預測過時後凍結；只轉 state，不再改 epoch。真正「觀測到進站」的列在上面先升成 observed。
  statements.push(db.prepare(`UPDATE trtc_events SET state='elapsed',updated_epoch=?
    WHERE state='forecast' AND epoch<=?`).bind(nowEpoch, nowEpoch));
  await db.batch(statements);
  return { events: eventRows.length, tracks: trackRows.length, aliases: aliasRows.length };
}

function trackUpdateAsPrior(x) {
  return { day: x.day, track_id: x.trackId, line: x.line, dir: x.dir, station_idx: x.stationIdx,
    progress: x.progress, official_no: x.officialNo, crowd: x.crowd == null ? null : JSON.stringify(x.crowd),
    evidence: x.evidence, evidence_epoch: x.evidenceEpoch, last_seen_epoch: x.lastSeenEpoch,
    payload: JSON.stringify(x.payload) };
}
function aliasUpdateAsPrior(x) {
  return { day: x.day, alias_type: x.aliasType, alias: x.alias, track_id: x.trackId,
    first_seen_epoch: x.epoch, last_seen_epoch: x.epoch };
}
function eventAsHistory(x) {
  return { day: x.day, line: x.line, dir: x.dir, train_key: x.trackId, station_idx: x.stationIdx,
    kind: x.kind, epoch: x.epoch, src: x.src, state: x.state };
}

async function trtcLedgerPreview(env, hw, br, boardRows) {
  if (!env || !env.TRTC_LEDGER) return [];
  const fallback = Math.floor(Date.now() / 1000);
  const nowEpoch = trtcBoardEpoch(boardRows, fallback);
  const day = trtcServiceDay(nowEpoch);
  const [model, context] = await Promise.all([trtcLedgerModel(env), trtcLedgerContext(env, day, nowEpoch)]);
  const built = buildLedgerFromRaw({ model, boardRows, hwRows: hw, brRows: br, epochOf: trtcEpoch,
    ...context, nowEpoch, day });
  return built.frame;
}

async function trtcLedgerMaterialized(env, nowEpoch) {
  if (!await ensureTrtcLedger(env)) return [];
  const day = trtcServiceDay(nowEpoch);
  const r = await env.TRTC_LEDGER.prepare(`SELECT payload,evidence_epoch FROM trtc_tracks
    WHERE day=? AND last_seen_epoch>=? ORDER BY line,dir,progress`).bind(day, nowEpoch - 15 * 60).all();
  const out = [];
  for (const row of r.results || []) {
    try { const p = JSON.parse(row.payload); p.ageSec = Math.max(0, nowEpoch - Number(row.evidence_epoch)); out.push(p); } catch (e) {}
  }
  return out;
}

function trtcLedgerNowEpoch(event, env) {
  const forced = Number(env && env.TRTC_NOW_EPOCH);
  if (Number.isFinite(forced) && forced > 0) return Math.floor(forced);
  const scheduled = Number(event && event.scheduledTime);
  return Number.isFinite(scheduled) && scheduled > 0 ? Math.floor(scheduled / 1000) : Math.floor(Date.now() / 1000);
}

async function pruneTrtcLedger(env, nowEpoch) {
  if (!await ensureTrtcLedger(env)) return 0;
  // 保留「當日 + 往前 7 個服務日」共 8 天；delete < today-7。
  const cutoff = addDays(trtcServiceDay(nowEpoch), -7);
  const db = env.TRTC_LEDGER;
  const results = await db.batch([
    db.prepare('DELETE FROM trtc_events WHERE day<?').bind(cutoff),
    db.prepare('DELETE FROM trtc_tracks WHERE day<?').bind(cutoff),
    db.prepare('DELETE FROM trtc_track_aliases WHERE day<?').bind(cutoff),
    db.prepare('DELETE FROM trtc_trip_bindings WHERE day<?').bind(cutoff),
    // 兩列每輪覆寫的工作狀態都含 Y(見 TRTC_LEDGER_UNSTORED_LINES),收班後整列刪掉,不跨營運日保存。
    // 官方名冊收 Y,是因為它是畫車的跨 isolate／跨機房身分來源,少了 Y 環狀線每一輪都會換一批新
    // vehicleId;名冊裡只有還在跑(或暫時沒報到)的車與它們這一趟的資料,到終點就移出。
    // 刪掉不改變任何車的身分:03:30–04:00 在營運窗外,worker 不打上游、直接回空列,這段時間重建的名冊是空的;04:00 換營運日後
    // 第一輪本來就是冷啟動(reduceOfficialRoster 對不同 day 的 prior 一律不接,trip_dyn 也只認同一天)。
    db.prepare('DELETE FROM trtc_state WHERE k=?').bind(TRTC_OFFICIAL_ROSTER_KEY),
    db.prepare("DELETE FROM trtc_state WHERE k='trip_dyn'"),
  ]);
  const changes = results.reduce((n, r) => n + Number(r.meta && r.meta.changes || 0), 0);
  console.log(`[cron trtc-ledger] 清理 < ${cutoff}: ${changes} 列`);
  return changes;
}

async function trtcLedgerScheduled(event, env) {
  const gateNow = trtcLedgerNowEpoch(event, env);
  const gate = trtcOperatingState(gateNow);
  if (gate.prune) await pruneTrtcLedger(env, gateNow);
  if (!gate.open) {
    console.log(`[cron trtc-ledger] 窗外 ${gate.minute}min，不呼叫上游`);
    return { skipped: true, pruned: gate.prune };
  }
  const delayRaw = env && env.TRTC_BOARD_SAMPLE_DELAY_MS;
  const delayMs = delayRaw == null ? 30000 : Math.max(0, Math.min(60000, Number(delayRaw) || 0));
  // 帳本改走與 /api/trtc-live 同一個集中輪詢者(2026-09-02)：這班 cron 原本每分鐘【另外】直打
  // 上游 4 發(TrackInfo ×2＋CW＋BR)，與使用者路徑完全分開，一支就約 7.3 萬次/月。改讀同一份
  // frame 之後這 4 發併進那 15 秒一輪裡，帳本拿到的也就是使用者當下看到的同一份資料。
  // 兩次取樣仍然隔 delayMs(預設 30 秒)：frame 每 15 秒換一輪，所以 board1/board2 仍是兩幀不同的
  // 資料；實際間隔不等於 delayMs 也無妨——下面的 now1/now2 都取上游自己的 NowDateTime(trtcBoardEpoch)，
  // 不靠我們這邊的時鐘推算。
  const [model, first] = await Promise.all([
    trtcLedgerModel(env),
    trtcRawFrame(env, Date.now()).catch(e => {
      console.warn('[cron trtc-ledger] 第一次取樣失敗:', (e && e.message) || String(e));
      return { tk: { ok: false, rows: [] }, hw: [], hwThisRound: [], br: [], poller: 'error' };
    }),
  ]);
  const board1 = first.tk.rows, hwRaw = first.hw, brRaw = first.br;
  if (!first.tk.ok) console.warn('[cron trtc-ledger] TrackInfo 第一次取樣失敗:', first.tk.error || '(無訊息)');
  if (delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
  const second = await trtcRawFrame(env, Date.now()).catch(e => {
    console.warn('[cron trtc-ledger] 第二次取樣失敗:', (e && e.message) || String(e));
    return { tk: { ok: false, rows: [] }, hw: [], hwThisRound: [], br: [], poller: 'error' };
  });
  if (!second.tk.ok) console.warn('[cron trtc-ledger] TrackInfo 第二次取樣失敗:', second.tk.error || '(無訊息)');
  const board2 = second.tk.rows;
  const now1 = trtcBoardEpoch(board1, gateNow), day = trtcServiceDay(now1);
  const context = await trtcLedgerContext(env, day, now1);
  const part1 = buildLedgerFromRaw({ model, boardRows: board1, hwRows: hwRaw, brRows: brRaw,
    epochOf: trtcEpoch, ...context, nowEpoch: now1, day });
  const now2 = trtcBoardEpoch(board2, now1 + Math.round(delayMs / 1000));
  const part2 = buildLedgerFromRaw({ model, boardRows: board2, hwRows: hwRaw, brRows: brRaw, epochOf: trtcEpoch,
    priorTracks: part1.trackUpdates.map(trackUpdateAsPrior),
    aliases: context.aliases.concat(part1.aliasUpdates.map(aliasUpdateAsPrior)),
    historicalEvents: context.historicalEvents.concat(part1.events.map(eventAsHistory)), nowEpoch: now2, day });
  const stats = await persistTrtcLedger(env, [part1, part2], now2);
  console.log(`[cron trtc-ledger] ${day}: poller ${first.poller}/${second.poller}, ` +
    `board ${board1.length}+${board2.length}, hwRaw ${hwRaw.length}, brRaw ${brRaw.length}, ` +
    `events ${stats.events}, tracks ${stats.tracks}, aliases ${stats.aliases}`);
  // 逐班綁定器(工項3):獨立 try/catch,不得拖垮上面已經成功寫入的帳本主流程(比照 hazardTask
  // 隔離寫法,worker.js scheduled() 內 hazardMonitorWithTimeout 的 catch)。用 includeY:true 的
  // model(既有 trtcBoardModel)——工項4起 trtcLedgerModel 也已 includeY:true,故 part1/part2.claims
  // 會帶著 Y 的 claims 進來,同一次 cron 內與其他八線同一條路徑綁定;哪些 D1 表不收 Y 見 TRTC_LEDGER_UNSTORED_LINES。
  let bindResult = null;
  try {
    const [bindModel, { tripSets, dayKeys }, dayTypeTable, priorState] = await Promise.all([
      trtcBoardModel(env), trtcTripSetsForDay(env, day), trtcDayTypeTable(env), loadTrtcTripBindingState(env, day),
    ]);
    const dayType = dayKeys.get('BL') || null;
    const round1 = bindTracksToTrips({ model: bindModel, tripSets, dayType, tracks: part1.claims,
      priorBindings: priorState.bindings, nowEpoch: now1, day });
    const round2 = bindTracksToTrips({ model: bindModel, tripSets, dayType, tracks: part2.claims,
      priorBindings: round1.bindings, nowEpoch: now2, day });
    const persisted = await persistTrtcTripBindingRound(env, day, now2, dayType, round1, round2);
    bindResult = { audit: round2.audit, bindingRows: persisted.bindingRows,
      bindingDeletes: persisted.bindingDeletes, reconciledRows: persisted.reconciledRows,
      stateSource: priorState.source,
      bound: round2.bindings.length };
    console.log(`[cron trtc-binder] ${day}: bound ${round2.audit.bound}, unbound ${round2.audit.unbound}, ` +
      `rebinds ${round2.audit.rebinds}, done ${round2.audit.done}, capped ${round2.audit.capped}, ` +
      `legMiss ${round2.audit.legMiss}, active ${round2.bindings.length}, upserts ${persisted.bindingRows}, ` +
      `deletes ${persisted.bindingDeletes}, reconciled ${persisted.reconciledRows}`);
  } catch (e) {
    console.error('[cron trtc-binder] 失敗:', (e && e.stack) || String(e));
  }
  return { skipped: false, day, stats, bind: bindResult, diagnostics: [part1.diagnostics, part2.diagnostics] };
}

// 台鐵準點率統計(D1 唯讀查詢):資料由外部批次工作預先算好寫入 kv_blobs,Worker 只做單列查詢+
// 原樣回傳字串,不 JSON.parse 再 stringify、不跑 cron/scheduled handler——免費方案 10ms CPU 預算裡最省的做法。
async function delayStats(request, env) {
  const cacheKey = new Request(new URL('/api/delay-stats', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const row = await env.DELAY_DB.prepare("SELECT v FROM kv_blobs WHERE k='tra_delay_stats_30d'").first();
    if (!row) return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=60');
    // row.v 本來就是 D1 存的 JSON 字串,原樣送出不再 parse/stringify(免費方案 10ms CPU 預算)。
    return await bodyResCached(edge, cacheKey, row.v, 200, 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=60');
  }
}

// 逐車次「近 90 天」誤點履歷(唯讀查 D1 tra_delay_daily 逐日原始列):供未來誤點履歷圖表 UI(Plus
// 頭牌功能)用。跟 /api/delay-stats 的差異:delay-stats 吐每車 30 天聚合值(a/p/d/m),這裡吐逐日
// 序列(d=service_date、fd=final_delay、md=max_delay)。train 白名單同 stationEvents(台鐵車次
// 1~6 碼英數),一律 bind、禁止字串拼 SQL。
const DELAY_HISTORY_WINDOW_DAYS = 90;

// 視窗基準:「表內最大 service_date」(dbMaxDate,呼叫端先查 MAX(service_date) 拿到)回推
// windowDays-1 天——語意同 buildBlob 的 30 天窗(見下方 BLOB_WINDOW_DAYS),不是這班車自己的
// 最大日期,避免某車次近日剛好沒發車就被誤判成整段空窗。dbMaxDate 為 null(表空)回傳 null。
function delayHistoryWindow(dbMaxDate, windowDays) {
  if (!dbMaxDate) return null;
  const maxDate = String(dbMaxDate);
  return { startDate: addDays(maxDate, -(windowDays - 1)), maxDate };
}

// 台鐵車次格式白名單(同 stationEvents 的驗證慣例:1~6 碼英數,擋任意字串打 D1)。
// 抽成獨立純函式只是為了讓這條驗證規則可離線單元測試,邏輯與既有 stationEvents 內的行內版本一致。
function isValidTrainNo(train) { return /^[0-9A-Za-z]{1,6}$/.test(train); }

// 把單一車次的 D1 列組成 /api/delay-history 回應 body(純函式,供離線測試,不碰網路/D1)。
// rows 不假設已排序或已按窗過濾——本函式自己再篩再排一次,對齊 buildBlob「呼叫端篩過我還是
// 自己再篩一次」的防禦風格。fd/md 用 toInt 轉整數,轉不出來的列(髒資料)整列丟棄,不讓 null
// 混進圖表資料。win 為 null(表空)直接回空陣列、date_range 為 null。
function buildDelayHistoryBody(train, rows, windowDays, win, generatedIso) {
  let days = [];
  if (win) {
    days = (rows || [])
      .map(r => ({ d: String(r.service_date), fd: toInt(r.final_delay), md: toInt(r.max_delay) }))
      .filter(r => r.d >= win.startDate && r.d <= win.maxDate && r.fd !== null && r.md !== null)
      .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }
  return {
    train,
    days,
    _meta: {
      window_days: windowDays,
      date_range: win ? [win.startDate, win.maxDate] : null,
      n: days.length,
      generated: generatedIso,
    },
  };
}

// 按來源 IP 節流。回 true 代表「這一發要擋掉」。
// 刻意 fail-open:binding 不存在(舊版本、本機 dev)或限流服務自己出錯時放行——
// 限流是防濫用不是防功能,寧可漏擋也不要讓付費使用者整批 429。
// failClosed 只給「會寫進 D1」的端點用（2026-07-29 稽核：limiter 是 fail-open 的）。
// 唯讀端點維持放行——限流器掛掉時誤擋真人的代價，大於多打幾次上游的代價；寫入端點反過來，
// 放行等於整條寫入路徑在限流器故障期間完全沒有上限。
// 只有「limit() 真的拋例外」才 fail closed；binding 沒設定（本機、測試）仍然放行——那是設定
// 狀態不是故障，一律 503 會讓沒綁 binding 的環境整批寫不進去。
async function rateLimited(limiter, request, failClosed) {
  if (!limiter || typeof limiter.limit !== 'function') return false;
  const ip = rateLimitKey(request.headers.get('cf-connecting-ip'));
  try { const { success } = await limiter.limit({ key: ip }); return !success; }
  catch (e) { return !!failClosed; }
}
// 節流的鍵（2026-12-08）。IPv4 原樣；IPv6 只取前 64 位元：一條 IPv6 線路通常整段 /64 都配給同一個用戶端，
// 逐位址算等於每個位址各有一份額度。這樣一段 /64 跟「一個 IPv4 後面的一戶」同一把尺。
// 節流 binding 的鍵是原樣比對的字串，不會自己歸併（Cloudflare 文件 Workers › Rate Limiting，2026-12-08 查）。
// IPv4 對映位址（::ffff:a.b.c.d）當 IPv4；看不懂的字串原樣當鍵（跟改之前一樣，不會因為解析失敗就放行或誤擋）。
// 全站每日總量:節流是每個來源各算各的,來源一多就沒有上界。不必登入就能打、而且每一發都會
// 留下資料或花掉上游額度的端點,另外用這一個計數把「全站一天最多這麼多」釘成一個數字。
// 計數放 kv_blobs(k = 'day_budget|<名稱>|<台北日>',v = 當日累計),一天一列,不必加表。
// 回 true＝還在額度內(而且已經記上這一筆);回 false＝今天的額度用完了,這一筆沒記。
// 🔴 D1 讀寫失敗、沒有 DELAY_DB 一律放行:這是保險絲不是功能,資料庫一時不通不該把正常使用者擋在外面。
async function dayBudgetTake(env, name, amount, cap, nowMs) {
  if (!env.DELAY_DB) return true;
  const day = new Date((nowMs || Date.now()) + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const n = Math.max(0, Math.round(amount));
  if (n > cap) return false;   // 下面那句只在「已經有當天的列」時才比上限,當天第一筆要在這裡擋
  try {
    const r = await env.DELAY_DB.prepare(
      "INSERT INTO kv_blobs (k, v, updated) VALUES (?1, ?2, datetime('now'))" +
      " ON CONFLICT(k) DO UPDATE SET v = CAST(kv_blobs.v AS INTEGER) + ?2, updated = datetime('now')" +
      ' WHERE CAST(kv_blobs.v AS INTEGER) + ?2 <= ?3 RETURNING v'
    ).bind(`day_budget|${name}|${day}`, n, cap).first();
    return !!r;
  } catch (e) {
    console.error(`[day-budget ${name}] 計數讀寫失敗,這一筆放行:`, (e && e.message) || String(e));
    return true;
  }
}
function rateLimitKey(ip) {
  const s = String(ip || '').trim().toLowerCase();
  if (!s) return '0.0.0.0';
  if (!s.includes(':')) return s;
  let t = s;
  const v4 = t.match(/^(.*:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);   // 尾端內嵌 IPv4 的寫法
  if (v4) {
    const o = v4.slice(2).map(Number);
    if (o.some(x => x > 255)) return s;
    t = v4[1] + ((o[0] << 8) | o[1]).toString(16) + ':' + ((o[2] << 8) | o[3]).toString(16);
  }
  const halves = t.split('::');
  if (halves.length > 2) return s;
  const left = halves[0] ? halves[0].split(':') : [], right = halves[1] ? halves[1].split(':') : [];
  const fill = 8 - left.length - right.length;
  if (halves.length === 1 ? fill !== 0 : fill < 1) return s;
  const groups = [...left, ...Array(fill).fill('0'), ...right];
  if (!groups.every(g => /^[0-9a-f]{1,4}$/.test(g))) return s;
  const n = groups.map(g => parseInt(g, 16));
  if (n.slice(0, 5).every(x => x === 0) && n[5] === 0xffff) return `${n[6] >> 8}.${n[6] & 255}.${n[7] >> 8}.${n[7] & 255}`;
  return n.slice(0, 4).map(x => x.toString(16)).join(':') + '::/64';
}

// 原生 App 帳號同步冷卻（2026-10-31）：native 1.7.5 以前，Android 每次同步寫回本機都會再排下一次同步
// （native m9/sync-loop-1031），App 開著約 1.2 秒打一次 plus-status＋整套 Firestore 交易，10-22 起每天上萬次。
// 原生同步只在 cloudSyncReady === true 時才做交易，所以同一個 uid 10 秒內第三發只回答資格、不寫資格文件、
// cloudSyncReady 回 false：那一輪同步不做、循環就斷，資料留在本機等下一次。放兩發是因為 iOS 同一版寫回後
// 固定會多同步一次（不循環），兩發都放才不會讓 iOS 帳號頁每次都顯示同步未完成。只認原生 App 的 User-Agent，
// 網頁與舊 Capacitor 殼（WebView UA，握手沒確認會整個 session 退回舊清單）不受影響。
// 計數放 D1（DELAY_DB 的 plus_sync_gate，執行期建表，同 pass_codes）：一條 upsert … RETURNING，單寫入者、
// 全球一致。不用 ratelimit 綁定：它是各 colo 各自的近似計數，10-31 上線實測同一台 Android 每 3 秒一發、
// 中途換 colo，第三發照樣放行。只存 uid 的 SHA-256。D1 出錯就放行（fail-open）。
const NATIVE_APP_USER_AGENTS = new Set(['RailIsland-iOS Mobile', 'RailIsland-Android Mobile']);
const PLUS_SYNC_WINDOW_MS = 10_000;
const PLUS_SYNC_PER_WINDOW = 2;
const PLUS_SYNC_SCHEMA = `CREATE TABLE IF NOT EXISTS plus_sync_gate (
  uid_hash TEXT PRIMARY KEY,
  window_ms INTEGER NOT NULL,
  n INTEGER NOT NULL
)`;
let plusSyncSchemaReady = false;
async function plusSyncCooling(request, env, uid, nowMs) {
  const db = env.DELAY_DB;
  if (!uid || !db || !NATIVE_APP_USER_AGENTS.has(request.headers.get('User-Agent') || '')) return false;
  try {
    if (!plusSyncSchemaReady) { await db.prepare(PLUS_SYNC_SCHEMA).run(); plusSyncSchemaReady = true; }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid));
    const uidHash = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
    // SET 右邊讀的都是更新前的值：還在同一個窗就 n+1，否則從這一發重開一個窗。
    const row = await db.prepare(`INSERT INTO plus_sync_gate (uid_hash, window_ms, n) VALUES (?1, ?2, 1)
      ON CONFLICT(uid_hash) DO UPDATE SET
        n = CASE WHEN ?2 - window_ms < ?3 THEN n + 1 ELSE 1 END,
        window_ms = CASE WHEN ?2 - window_ms < ?3 THEN window_ms ELSE ?2 END
      RETURNING n`).bind(uidHash, nowMs, PLUS_SYNC_WINDOW_MS).first();
    return Number(row && row.n) > PLUS_SYNC_PER_WINDOW;
  } catch (e) { plusSyncSchemaReady = false; return false; }
}

// 舊版原生 App 停止帳號同步（2026-11-05）：1.8.0 以前的 App 上傳漏掉「我上車了」寫的路段，寫回又先清空再匯入，
// 通行證有效的帳號每同步一次就清一次（native claude/pass-sync-segments-1105）。修好的版本帶 X-Rail-Sync-Version，
// 沒帶或比這個數字舊的原生 App 走冷卻同一條路：回 cloudSyncReady:false、不寫資格文件，那一輪同步不做，資料留在本機。
// 之後同步再出問題：新版把標頭加一、這裡跟著加一，不用等審查就能先停掉舊版。Sandbox 不擋：裡面只有測試帳號，
// 送審中的舊包買完還要同步得動。網頁與舊 Capacitor 殼沒有原生 UA，不受影響。
const NATIVE_SYNC_MIN_VERSION = 2;
function nativeSyncOutdated(request, entitlementEnvironment) {
  if (!NATIVE_APP_USER_AGENTS.has(request.headers.get('User-Agent') || '')) return false;
  if (plusEnvironment(entitlementEnvironment) === RC_ENV_SANDBOX) return false;
  return !(Number(request.headers.get('X-Rail-Sync-Version')) >= NATIVE_SYNC_MIN_VERSION);
}

// RevenueCat 的環境值。⚠️ REST API(v1/v2)的 query 參數與 schema enum 是**小寫**
// production/sandbox;**webhook** payload 是**大寫** PRODUCTION/SANDBOX。兩套慣例不同世代,
// 絕不可拿同一個常數去比對兩邊——之後接 webhook 時要另外定義自己的大寫常數。
const RC_ENV_PRODUCTION = 'production';
const RC_ENV_SANDBOX = 'sandbox';
// RevenueCat webhook 的環境值是大寫；REST 的 RC_ENV_PRODUCTION 是小寫。兩者不得共用，
// 否則 sandbox 事件可能被誤認成正式環境，或正式 REST 訂閱全部被誤擋。
const RC_WEBHOOK_ENV_PRODUCTION = 'PRODUCTION';
const RC_WEBHOOK_ENV_SANDBOX = 'SANDBOX';
// TRANSFER 是唯一「主體不是單一 app_user_id」的事件型別，見 webhookTargetUids() 的說明。
const RC_WEBHOOK_TYPE_TRANSFER = 'TRANSFER';
// build 21、22 是既有 TestFlight Sandbox 驗收版；Android versionCode 16 則是第一顆準備用
// 「同一顆封測／正式 AAB」驗收 Google Play Billing 的版本。Android 16 除了 build header，
// 還必須命中 Worker 的 Firebase UID allowlist，避免可偽造的 build 字串自己變成授權邊界。
// header 本身不是授權憑證——呼叫者仍須先通過 Firebase ID token，接著由 RevenueCat
// Developer API 證明同一個 uid 真的有 gives_access 的 sandbox subscription。把 build 號釘死
// 是縮小測試通道的操作範圍，不把可偽造的客端字串誤當成安全邊界。
const PLUS_SANDBOX_TEST_HEADER = 'x-rail-plus-sandbox-build';
const PLUS_SANDBOX_LEGACY_BUILDS = new Set(['21', '22']);
const PLUS_SANDBOX_UID_ALLOWLIST_BUILDS = new Set(['16']);
// 原生 iOS 送審 build：App Review 用 sandbox 購買（含終身），審查員的 Firebase UID 事先無從得知，
// 所以訂閱與終身都不查 UID allowlist。上架後同一顆 build 照舊先查正式環境，正式沒資格才回退 sandbox。
const PLUS_SANDBOX_REVIEW_BUILDS = new Set(['224', '225', '226', '227', '228', '229', '230', '231']);
const PLUS_ENTITLEMENT_COLLECTION = Object.freeze({
  [RC_ENV_PRODUCTION]: 'entitlements',
  [RC_ENV_SANDBOX]: 'sandboxEntitlements',
});

function plusEnvironment(value) {
  return value === RC_ENV_SANDBOX ? RC_ENV_SANDBOX : RC_ENV_PRODUCTION;
}

function plusSandboxAllowedUids(env) {
  return new Set(String(env.REVENUECAT_SANDBOX_ALLOWED_UIDS || '')
    .split(/[\s,]+/).map(value => value.trim()).filter(Boolean));
}

function sandboxPlusRequested(request, uid, env) {
  const build = request.headers.get(PLUS_SANDBOX_TEST_HEADER) || '';
  if (PLUS_SANDBOX_LEGACY_BUILDS.has(build) || PLUS_SANDBOX_REVIEW_BUILDS.has(build)) return true;
  if (!PLUS_SANDBOX_UID_ALLOWLIST_BUILDS.has(build)) return false;
  return plusSandboxAllowedUids(env).has(uid);
}

function sandboxReviewBuild(request) {
  return PLUS_SANDBOX_REVIEW_BUILDS.has(request.headers.get(PLUS_SANDBOX_TEST_HEADER) || '');
}

const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_DATASTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';
const GOOGLE_JWT_LIFETIME_SECONDS = 3600;
const FIRESTORE_TOKEN_REFRESH_SKEW_MS = 60e3;
// 資格文件的寬限取 24 小時：足以吸收 webhook 短暫漏送與兩端時鐘偏移，又不會在訂閱
// 真正到期後留下長期權限。退款／撤銷事件正常送達時仍會立即寫 active:false，不等寬限。
const PLUS_ENTITLEMENT_GRACE_MS = 24 * 60 * 60 * 1000;
// 終身（一次性購買）資格文件的滾動窗。一次性購買沒有到期日，也不會像訂閱那樣每期送 RENEWAL
// webhook 來延長文件，所以每次 /api/plus-status 或 webhook 重查到「仍持有」時，都改寫成「從這次
// 重查起 7 天」。文件因此永遠有界，firestore.rules 不必為終身開 activeUntilMs==0 的例外。
// 退款不靠這個窗收回：重查看到 refunded 就立即寫 inactive。窗只限制「退款通知沒送達、之後也沒人
// 重查」時，舊文件最多再被信任多久。7 天與「沒有新依據的資格文件不該活過一週」的既有上限一致；
// 正常使用時，網站回前景、App 被 rules 擋下後的握手、任何一則 webhook 都會重查並延長。
const PLUS_LIFETIME_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
// /purchases 裡一次性購買的狀態值。只有 owned 算持有；退款後同一筆仍留在列表裡，狀態改成
// refunded、entitlements 清空（fixtures/revenuecat-lifetime-20261001/ 的 sandbox 實測）。
const RC_PURCHASE_STATUS_OWNED = 'owned';

let firestoreAccessToken = null;
let firestoreAccessTokenExpiresAtMs = 0;
let firestoreAccessTokenIssuer = '';

function base64UrlBytes(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlText(text) {
  return base64UrlBytes(new TextEncoder().encode(text));
}

function serviceAccountPrivateKeyBytes(pem) {
  if (typeof pem !== 'string') throw new Error('firestore private key missing');
  // wrangler secret 可貼真正換行，也可能由密碼管理器帶成字面上的 \\n；兩種都接受。
  const normalized = pem.replace(/\\n/g, '\n').trim();
  const match = normalized.match(/^-----BEGIN PRIVATE KEY-----\s+([A-Za-z0-9+/=\s]+)\s+-----END PRIVATE KEY-----$/);
  if (!match) throw new Error('firestore private key must be PKCS8');
  const binary = atob(match[1].replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function createGoogleServiceAccountJwt(env, nowMs = Date.now()) {
  const issuer = env.FIRESTORE_SERVICE_ACCOUNT_EMAIL;
  if (!issuer || !env.FIRESTORE_SERVICE_ACCOUNT_PRIVATE_KEY) throw new Error('firestore credentials missing');
  const issuedAt = Math.floor(nowMs / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: issuer,
    scope: GOOGLE_DATASTORE_SCOPE,
    aud: GOOGLE_OAUTH_TOKEN_URL,
    iat: issuedAt,
    exp: issuedAt + GOOGLE_JWT_LIFETIME_SECONDS,
  };
  const signingInput = `${base64UrlText(JSON.stringify(header))}.${base64UrlText(JSON.stringify(claims))}`;
  const key = await crypto.subtle.importKey(
    'pkcs8', serviceAccountPrivateKeyBytes(env.FIRESTORE_SERVICE_ACCOUNT_PRIVATE_KEY),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlBytes(new Uint8Array(signature))}`;
}

function firestoreConfigured(env) {
  return !!(env.FIRESTORE_PROJECT_ID && env.FIRESTORE_SERVICE_ACCOUNT_EMAIL && env.FIRESTORE_SERVICE_ACCOUNT_PRIVATE_KEY);
}

function resetFirestoreAccessTokenCache() {
  firestoreAccessToken = null;
  firestoreAccessTokenExpiresAtMs = 0;
  firestoreAccessTokenIssuer = '';
}

async function getFirestoreAccessToken(env, nowMs = Date.now()) {
  if (!firestoreConfigured(env)) throw new Error('firestore configuration missing');
  const issuer = env.FIRESTORE_SERVICE_ACCOUNT_EMAIL;
  if (firestoreAccessToken && firestoreAccessTokenIssuer === issuer
      && nowMs < firestoreAccessTokenExpiresAtMs - FIRESTORE_TOKEN_REFRESH_SKEW_MS) {
    return firestoreAccessToken;
  }
  const assertion = await createGoogleServiceAccountJwt(env, nowMs);
  const response = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    redirect: 'manual',                                        // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
  });
  if (!response.ok) throw new Error(`google oauth ${response.status}`);
  const body = await response.json();
  if (!body || typeof body.access_token !== 'string' || !body.access_token) throw new Error('google oauth malformed response');
  const expiresIn = Number(body.expires_in);
  const lifetimeMs = Number.isFinite(expiresIn) && expiresIn > 0
    ? expiresIn * 1000 : GOOGLE_JWT_LIFETIME_SECONDS * 1000;
  firestoreAccessToken = body.access_token;
  firestoreAccessTokenExpiresAtMs = nowMs + lifetimeMs;
  firestoreAccessTokenIssuer = issuer;
  return firestoreAccessToken;
}

// /subscriptions 分頁參數。🔴 2026-08-03 複審 I-1(b)修正:官方規格 limit 預設只有 20(低於 1 或
// 高於 100 會被 clamp,不是拒絕),且這支端點的 parameters 裡沒有 sort、規格也沒有任何「較新
// 排前面」的排序保證——不能假設第一頁就包含使用者現在生效的那筆訂閱。一個訂閱紀錄超過一頁
// 的老客戶,若現行有效的那筆剛好不在第一頁,原本「只讀第一頁」的寫法會把他判定為無資格。
// RC_SUBS_LIMIT 直接拿規格允許的上限(一次拿最多,減少來回次數)。RC_SUBS_MAX_PAGES 是防禦性
// 上限,不是預期會被真實客戶觸發的門檻——軌島 Plus 是單一 entitlement、單一產品的訂閱制,
// 真實客戶的訂閱紀錄數(含歷年取消/續訂/換方案)落在個位數到十位數,5 頁 × 100 筆=最多掃
// 500 筆,是任何真實使用者的數十倍安全餘裕;存在的目的純粹是避免上游一旦回傳異常的分頁鏈
// (例如 next_page 一直不是 null)時陷入無界迴圈,不是為了服務會員到這個量級的客戶。
const RC_SUBS_LIMIT = 100;
const RC_SUBS_MAX_PAGES = 5;

// RevenueCat API 的固定 origin。/subscriptions 的 next_page 一律要重新套用這個 origin,
// 不可信任上游回傳值裡帶的 origin——理由見下面 resolveRcNextPage() 的完整說明。
const RC_ORIGIN = 'https://api.revenuecat.com';

// 把 /subscriptions 回應裡的 next_page 解析成絕對 URL;若解析後的 origin 不是 RC_ORIGIN,
// 回傳 null(呼叫端必須拒絕跟隨,見 checkPlusEntitlement 的處理)。
// 🔴 2026-08-03 複審修復輪 2 G-1+G-2 修正(上一輪 F-1 分頁修復本身有兩個洞):
//  · G-1(Critical):上一輪的註解宣稱「next_page 本身就是完整 URL(規格原文)」——這句話不成立。
//    官方 OpenAPI v2 的 ListSubscriptions.next_page,description 散文寫「URL」,但 example 逐字是
//    `/v2/projects/proj1ab2c3d4/customers/.../subscriptions?starting_after=sub1a2b3c4d`,是相對
//    路徑;整份規格裡 next_page 的 example 沒有一個是絕對 URL(散文是詮釋,example 才是規格
//    真正錨定的東西)。舊寫法 `rcUrl = subs.next_page` 直接把相對路徑字串送進 fetch(),在正式
//    環境 fetch 沒有隱含 base、會同步拋 TypeError——有效訂閱剛好落在第 2 頁的客戶,翻頁時就會
//    被外層 catch 接住變 503(方向安全,但分頁修復對它自己要解決的情境完全沒生效)。
//  · G-2(Important,安全):修 G-1 時**不能**天真寫成 `new URL(nextPage, RC_ORIGIN)`——若
//    nextPage 剛好是絕對 URL(不論規格是否保證,上游一旦改變行為或這段回應被竄改),
//    `new URL(絕對URL, base)` 會完全無視 base、直接採用該絕對 URL 自己的 origin,我們會把帶著
//    Authorization: Bearer <secret key> 的請求送去上游回應裡任意指定的網址(等同資訊外洩的
//    open redirect)。
//  🔴 2026-08-03 複審修復輪 3 H-1 修正(G-2 當時選的修法本身還有一個洞):
//  · H-1(Critical,安全):G-2 的寫法是「取解析後的 pathname+search,再用 new URL(那段字串,
//    RC_ORIGIN) 重新套用 origin」——這是兩段式的字串手術,第二段解析有 protocol-relative
//    繞法:若第一段解析出的 pathname 剛好以 `//` 開頭(例如 nextPage 寫成
//    `RC_ORIGIN + '//evil.example.com/steal'`,這個字串本身的 origin 完全合法、看起來毫無
//    可疑),第二段 `new URL('//host/path', base)` 會把開頭的 `//` 當成 network-path
//    reference(protocol-relative URL)解析,host 就跟著換成 `//` 後面那段,secret key
//    又送去 evil.example.com 了。教訓:**不要做字串拼接手術,只解析一次、直接比對 origin**——
//    不相符就整個拒絕(不去嘗試「修正」外部 origin),這樣不論用什麼手法讓 next_page 的最終
//    origin 不是 RC_ORIGIN,一律被擋下,不會有第二次字串解析的機會被鑽漏洞。
//  🔴 2026-08-04 敵意稽核 I-5 修正(origin 白名單不等於資源連續性):
//    只釘 origin 擋得住「換一台主機」,擋不住「同一台主機、換一個客戶」——
//    `/v2/projects/<proj>/customers/<別人的 uid>/subscriptions` 的 origin 完全合法,跟過去
//    拿回來的訂閱會被算成目前這個 uid 的資格(等於把別人的付款嫁接到這個 Firebase 帳號)。
//    所以第二個參數 expectedPathname 是「這次查詢自己的 canonical endpoint」,必須逐字相等:
//    分頁的定義就是「同一個資源的下一頁」,換了資源就不是分頁。查詢字串(starting_after 等)
//    刻意不限制——那是上游的游標格式,不該由我們猜。
//    維持單次解析、不做兩段式字串重解析(H-1 的教訓照舊)。
function resolveRcNextPage(nextPage, expectedPathname) {
  const parsed = new URL(nextPage, RC_ORIGIN);
  if (parsed.origin !== RC_ORIGIN) return null;
  if (parsed.pathname !== expectedPathname) return null;
  return parsed.href;
}

// 只回型別名稱、不回值:這個字串會進 console.error,不可以夾帶 uid 或訂閱內容。
function rcTypeName(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

// 🔴 2026-08-04 敵意稽核 I-3／I-4／I-5:把「這個 200 到底符不符合官方 schema」獨立成一道閘,
// 擺在任何業務判定之前。回 null＝形狀合規;回字串＝違反規格的具體原因,呼叫端一律升成可重試的
// 503 且不寫資格文件——**絕不可折疊成「這個人確定沒有訂閱」或「已經翻到底了」**。
// 依據(RevenueCat Developer API v2,ListSubscriptions／Subscription 欄位表):
//   · `items  required  Array of objects`
//   · `next_page  required  string or null`
//   · Subscription 的 `customer_id  required`,而這支端點本身是 customer-scoped 的
//   · Subscription 的 `entitlements` 為必填,其本身 required:[items, next_page, object, url]
// 三個舊洞各自對應下面一段:
//  · I-4:`items` 非陣列時舊版直接當成空陣列 ⇒ 髒 200 被靜默讀成「確定沒訂閱」,付費者被關掉
//        還會被覆寫 inactive 文件;`next_page` 是 object／數字時舊版當成自然結尾 ⇒ 用不完整的
//        頁集去算 activeUntilMs。
//  · I-3:`entitlements` 存在但型別錯(items 是字串／null,或 entitlements 本身是 null／{})時,
//        舊版把它與「欄位缺席」折疊成同一個 null,再被 `if (!ents) return true` 放行 ⇒ **多給資格**。
//        「缺席才 fallback」是原本註解自己宣稱的契約,程式行為超出了那個範圍——本閘把三態分開:
//        缺席→留給 subscriptionMatchesPlus 的既有 fallback;存在但形狀錯→malformed 503;
//        存在且合規→照常比對 lookup_key。
//  · I-5:customer-scoped 端點回了別人的 customer_id,是嚴重異常,直接 malformed 503,
//        不是靜靜濾掉——濾掉會讓「上游回了不該回的東西」變成一次成功的空集合寫 inactive。
// `entitlements` **真正缺席**刻意不算違規:那是既有的、寫在下面 subscriptionMatchesPlus 註解裡的
// 防禦性決策(寧可放行也不要因為上游一次違規回應把所有付費者一次擋光),本輪不改變它。
// `next_page` 缺席同樣視同 null:那是「已經到最後一頁」的自然表達,把它升成 503 會讓上游少帶一個
// 終端欄位就變成全體付費者的服務中斷,而稽核要抓的是「present but wrong type」那一類。
function rcSubscriptionsPageError(body, expectCustomerId) {
  if (rcTypeName(body) !== 'object') return `list 回應不是 JSON 物件(${rcTypeName(body)})`;
  if (!Array.isArray(body.items)) return `items 不是陣列(${rcTypeName(body.items)})`;
  const nextPage = body.next_page;
  if (nextPage !== null && nextPage !== undefined && (typeof nextPage !== 'string' || !nextPage))
    return `next_page 既不是 null 也不是合法非空字串(${rcTypeName(nextPage)})`;
  for (const sub of body.items) {
    if (rcTypeName(sub) !== 'object') return `items 內含非物件成員(${rcTypeName(sub)})`;
    if (sub.customer_id !== expectCustomerId)
      return 'customer_id 與這次查詢的 customer 不一致(customer-scoped 端點不該回別人的訂閱)';
    if (!Object.prototype.hasOwnProperty.call(sub, 'entitlements')) continue;   // 缺席 ⇒ 既有 fallback
    const ents = sub.entitlements;
    if (rcTypeName(ents) !== 'object') return `entitlements 存在但不是物件(${rcTypeName(ents)})`;
    if (!Array.isArray(ents.items)) return `entitlements.items 存在但不是陣列(${rcTypeName(ents.items)})`;
    for (const item of ents.items) {
      if (rcTypeName(item) !== 'object') return `entitlements.items 內含非物件成員(${rcTypeName(item)})`;
    }
  }
  return null;
}

// 從 GET /v2/.../customers/{id}/subscriptions 的回應判「這個客戶在指定環境有沒有 Plus 存取權」。
// 三道條件全部要成立才算數:
//  (1) gives_access === true——RevenueCat 官方規格明文:「To determine whether or not a subscription
//      currently provides access to any associated entitlements, use the _gives_access_ field」,
//      刻意不看 status(它的 enum 還會再長,而且 trialing/in_grace_period 這類要不要給存取權
//      不該由我們重新推導一次)。
//  (2) environment === 指定環境——Subscription 的 environment 是 top-level 必填欄位。
//      **欄位不存在/不是指定環境一律不算**:不准「拿不到環境資訊就當成 production/sandbox」。
//      我們同時在 query string 帶 ?environment=... 讓上游先濾一次,這裡是第二道——
//      上游若哪天忽略了那個參數(改版、打錯字),本地這道仍然擋得住。
//  (3) entitlements 裡有我們要的 lookup_key。Subscription 的巢狀 Entitlement 物件有 lookup_key
//      (人類可讀的 'plus'),不是 active_entitlements 那個不透明的 entitlement_id,所以這裡終於
//      比對得到具體 entitlement。
//      🔴 2026-08-03 複審 I-2 修正:官方規格裡 entitlements 是 Subscription 的**必填**欄位
//      (Subscription.required 含 entitlements;entitlements 本身 required:[items, next_page,
//      object, url]),這支端點也沒有 expand 參數——「上游哪天改成要 expand 才展開巢狀物件」
//      這個顧慮在現行規格下不成立。真正要分辨的是「缺席」與「明確回空陣列」兩件不同的事:
//        · 缺席(ents 為 null,即上游違反自己規格沒帶這個必填欄位)⇒ 保留防禦性 fallback,
//          視同「只看 gives_access」——這是規格外的異常情形,寧可放行也不要因為上游一個
//          違規回應就把所有付費者一次擋光。
//        · 明確回空陣列(entitlements.items 為 [])⇒ 語意就是「這筆訂閱不掛任何 entitlement」,
//          正確答案是 false,不能跟缺席混為一談——混談等於多給資格,是複審抓到的唯一一處
//          程式行為超出自己註解宣稱範圍的地方。
//      🔴 2026-08-04 敵意稽核 I-3 修正:三態必須分開,不能壓成一個 null。
//        · 缺席(連 property 都沒有)⇒ 上面那段既有的防禦性 fallback,視同只看 gives_access。
//        · 存在且是規格形狀({items: [...]})⇒ 照常比對 lookup_key(空陣列 ⇒ false)。
//        · 存在但不是規格形狀(items 是字串／null,或 entitlements 本身是 null／{})⇒ **false**。
//          正常管線走不到這一支:rcSubscriptionsPageError() 已在上游把整次 200 判成 malformed
//          回 503。這裡回 false 是第二道防線,語意是「型別混淆絕不可以擴大 fallback 的範圍」
//          ——舊版把它折疊成 null 再 `if (!ents) return true`,那正是多給資格的那一行。
function subscriptionMatchesPlus(sub, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION) {
  if (!sub || typeof sub !== 'object' || sub.gives_access !== true) return false;
  if (sub.environment !== plusEnvironment(entitlementEnvironment)) return false;
  return plusEntitlementsInclude(sub, wantEntitlement);
}

// 條件 (3) 的三態判斷，訂閱與一次性購買共用（purchase 的 entitlements 與 subscription 同形狀）。
function plusEntitlementsInclude(record, wantEntitlement) {
  if (!Object.prototype.hasOwnProperty.call(record, 'entitlements')) return true;   // 唯一的 fallback:真正缺席
  const ents = record.entitlements;
  if (!ents || typeof ents !== 'object' || Array.isArray(ents) || !Array.isArray(ents.items)) return false;
  return ents.items.some(e => e && e.lookup_key === wantEntitlement);
}

// 終身商品的 allowlist：RevenueCat 內部商品 ID（prod…），由 Worker secret
// REVENUECAT_LIFETIME_PRODUCT_IDS 提供（逗號或空白分隔）。用 prod… 而不是商店商品 ID，是因為
// /purchases 的 product_id 只給 prod…，而且 expand 只接受 items.redemption，帶 items.product 會回 400
// （fixtures/revenuecat-lifetime-20261001/rest/expand-probe/）。
// 沒設定時回空集合：不認任何終身、也不打 /purchases，行為與只有訂閱時相同。
// 名單填錯（商店 ID、帶引號、JSON 陣列）時比對不到任何購買，終身買家會全部被判無資格而且沒有錯誤；
// 所以不像 prod… 的值要留紀錄。只記錄、不改判定：這裡猜錯格式的代價只是一行多餘的 log。
const RC_PRODUCT_ID_PATTERN = /^prod[0-9A-Za-z_]+$/;
function plusLifetimeProductIds(env) {
  const ids = String(env.REVENUECAT_LIFETIME_PRODUCT_IDS || '')
    .split(/[\s,]+/).map(value => value.trim()).filter(Boolean);
  const malformed = ids.filter(id => !RC_PRODUCT_ID_PATTERN.test(id));
  if (malformed.length) {
    console.error(`[plus] REVENUECAT_LIFETIME_PRODUCT_IDS 有 ${malformed.length} 個值不是 RevenueCat 商品 ID（prod…），比對不到任何終身購買`);
  }
  return new Set(ids);
}

// 一筆 /purchases 的 purchase 算不算「持有終身 Plus」。四個條件全部要成立：
//  (1) product_id 在 allowlist——不從「沒有到期日」反推終身（見 plusEntitlementDocument 上方 I-6）；
//  (2) status === owned——退款後那一筆仍在列表裡，只是改成 refunded；
//  (3) environment === 指定環境——與訂閱一樣是 query 參數＋逐筆欄位兩道；
//  (4) entitlements 掛著要找的 lookup_key——三態規則同訂閱；退款後 RevenueCat 會清空它。
// 買兩筆、退一筆時資格仍在，所以呼叫端看的是「還有沒有任何一筆」符合，不是最新那一筆。
function purchaseMatchesPlusLifetime(purchase, wantEntitlement, lifetimeProductIds, entitlementEnvironment = RC_ENV_PRODUCTION) {
  if (!purchase || typeof purchase !== 'object') return false;
  if (!lifetimeProductIds.has(purchase.product_id)) return false;
  if (purchase.status !== RC_PURCHASE_STATUS_OWNED) return false;
  if (purchase.environment !== plusEnvironment(entitlementEnvironment)) return false;
  return plusEntitlementsInclude(purchase, wantEntitlement);
}

// 🔴 2026-08-04 敵意稽核 I-4:這支是**純篩選**,前提是 body 已經通過 rcSubscriptionsPageError()。
// 舊版在這裡對非陣列 items 靜默退回 [],等於把「上游回了不符規格的髒 200」與「這個人確定沒有
// 訂閱」合併成同一個答案(而後者會被寫成 active:false 的資格文件)。現在不合規的 body 直接拋錯,
// 由呼叫端的 try 轉成可重試的 503——純篩選 helper 不准替 malformed 決定業務答案。
function plusAccessSubscriptions(body, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION) {
  if (!body || typeof body !== 'object' || !Array.isArray(body.items))
    throw new TypeError('revenuecat list malformed: items 不是陣列');
  return body.items.filter(sub => subscriptionMatchesPlus(sub, wantEntitlement, entitlementEnvironment));
}

function plusEntitledFromSubscriptions(body, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION) {
  return plusAccessSubscriptions(body, wantEntitlement, entitlementEnvironment).length > 0;
}

// lifetimePurchases 是 fetchRevenueCatLifetimePurchases() 已篩過的集合（{ items: [...] }）；
// null／缺席＝沒有終身。形狀不對直接拋錯，理由同 plusAccessSubscriptions（I-4）：純 helper
// 不准把 malformed 折疊成「確定沒有」。
function plusLifetimeOwned(lifetimePurchases) {
  if (lifetimePurchases === null || lifetimePurchases === undefined) return false;
  if (typeof lifetimePurchases !== 'object' || !Array.isArray(lifetimePurchases.items))
    throw new TypeError('revenuecat lifetime purchases malformed: items 不是陣列');
  return lifetimePurchases.items.length > 0;
}

// 訂閱或終身任一成立就有資格。truth 是 fetchRevenueCatPlusTruth() 的成功結果。
function plusEntitledFromTruth(truth, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION) {
  return plusEntitledFromSubscriptions(truth.subscriptions, wantEntitlement, entitlementEnvironment)
    || plusLifetimeOwned(truth.lifetimePurchases);
}

// entitlements/{uid} 與 sandboxEntitlements/{uid} 共用固定契約：active(boolean)、activeUntilMs(number)、
// updatedAtMs(number)、source(string)。activeUntilMs 是訂閱到期毫秒加上寬限。
// inactive 文件寫 0，但 rules 會先要求 active===true，所以那個 0 不代表任何存取權。
//
// 🔴 2026-08-04 敵意稽核 I-6 修正：**active 文件不得再寫 activeUntilMs=0**。
// 舊版只要任何一筆命中的訂閱解析不出到期時間（ends_at 與 current_period_ends_at 都是 null／
// 缺欄位／型別錯），整份 active 文件就寫 0＝不設限，而測試把這個狀態命名成「終身型」。
// 那個命名是從實作回推的假設，不是規格：RevenueCat Developer API v2 的 Subscription schema
// 對 ends_at 的說明逐字是 "Can be null if the subscription is paused until an indefinite date."
// ——null 的意思是「被無限期暫停」，**不是 lifetime marker**。於是一次上游異常就把「24 小時
// 寬限」升級成永不失效的資格：退款／轉移／到期 webhook 只要漏送一次，沒有下一次
// /api/plus-status 自癒就不會自然失效。
//
// 選的修法是「寫一個明確有界的短期狀態」，不是「回 503 不覆寫既有文件」。理由：
//  · gives_access===true 是 RevenueCat 官方明文用來判「現在有沒有存取權」的欄位，這筆訂閱
//    **現在確實給存取權**是已知事實；未知的只有「到什麼時候」。把已知事實丟掉回 503，會讓一個
//    真的有付錢的人整支 Plus 不能用（而且 /api/plus-status 每次都 503，不會自癒）。
//  · activeUntilMs 的角色是「這份快取文件可以被信任到什麼時候」，不是訂閱本身的到期日。
//    到期日未知時，正確答案就是把快取窗縮到最短的既有安全窗＝一次寬限（24 小時），
//    到期後任何一次前端查詢都會重新問 RevenueCat。損害因此有界，且沒有可用性代價。
//  · 若日後真的推出 lifetime 產品，必須用明確的產品／entitlement allowlist 來辨識，
//    絕不可以從「到期欄位是 null」反推——那正是這條稽核發現的錯誤推論本身。
//    終身產品照這條做：只認 /purchases 裡 product_id 在 allowlist、仍為 owned 的那幾筆
//    （purchaseMatchesPlusLifetime），由 lifetimePurchases 參數帶進來；它的 activeUntilMs 是
//    「從這次重查起 PLUS_LIFETIME_WINDOW_MS」的有界滾動窗，不是 0。
function plusEntitlementDocument(body, wantEntitlement, source, nowMs = Date.now(), entitlementEnvironment = RC_ENV_PRODUCTION, lifetimePurchases = null) {
  const access = plusAccessSubscriptions(body, wantEntitlement, entitlementEnvironment);
  const lifetimeOwned = plusLifetimeOwned(lifetimePurchases);
  let activeUntilMs = 0;
  if (access.length) {
    const expirations = access.map(sub => {
      // ends_at 是 RevenueCat 定義的最新一期預期結束；舊回應若沒有它，退回本期結束。
      const end = Number.isFinite(sub.ends_at) ? sub.ends_at : sub.current_period_ends_at;
      return Number.isFinite(end) && end > 0 ? end : 0;
    });
    const known = expirations.filter(ms => ms > 0);
    activeUntilMs = known.length === expirations.length
      ? Math.max(...known) + PLUS_ENTITLEMENT_GRACE_MS                 // 全部可解析：正常路徑
      // 有解析不出來的到期時間：取「已知到期日」與「現在」的較晚者再加寬限。known 可能是空的，
      // Math.max(nowMs) 就是 nowMs ⇒ 最短情形是「從現在起一次寬限」，永遠是有界的正數。
      : Math.max(nowMs, ...known) + PLUS_ENTITLEMENT_GRACE_MS;
  }
  // 終身：每次重查都從現在起算一個窗；同時有訂閱時取兩者較晚的那個。
  if (lifetimeOwned) activeUntilMs = Math.max(activeUntilMs, nowMs + PLUS_LIFETIME_WINDOW_MS);
  return { active: access.length > 0 || lifetimeOwned, activeUntilMs, updatedAtMs: nowMs, source };
}

function firestoreEntitlementPayload(doc) {
  return {
    fields: {
      active: { booleanValue: doc.active },
      activeUntilMs: { integerValue: String(doc.activeUntilMs) },
      updatedAtMs: { integerValue: String(doc.updatedAtMs) },
      source: { stringValue: doc.source },
    },
  };
}

function validFirestoreDocumentId(value) {
  if (typeof value !== 'string' || !value || value === '.' || value === '..' || value.includes('/')) return false;
  const bytes = new TextEncoder().encode(value).length;
  return bytes <= 1500 && !/^__.*__$/.test(value);
}

// 讀回來的資格文件裡的 updatedAtMs。Firestore REST 把 int64 包成**字串**（integerValue），
// 所以一定要自己轉數字。回 null 的語意是「這份文件排不出先後」（欄位缺席、型別不是我方寫的
// integerValue、或轉不出有限數），呼叫端據此決定怎麼辦——不可以拿 0 代替 null，那會讓
// 「讀不出時間戳」與「時間戳真的是 0」變成同一件事。
function storedEntitlementUpdatedAtMs(document) {
  const field = document && document.fields && document.fields.updatedAtMs;
  if (!field || typeof field !== 'object' || typeof field.integerValue !== 'string') return null;
  const value = Number(field.integerValue);
  return Number.isFinite(value) ? value : null;
}

// 一次 CAS 最多試幾輪。**有上限**這件事本身就是「不可能活鎖」的證明（見下方邊界決定）。
// 3 輪的依據：資格文件的 writer 只有兩個入口（/api/plus-status 與 /api/revenuecat-webhook），
// Firestore 規則對正式／Sandbox 兩種資格文件都是 `allow write: if false`，沒有第三方 writer。
const FIRESTORE_CAS_MAX_ATTEMPTS = 3;
// 「文件在我讀完之後被別人動過」的所有表達方式。409／412 一望即知；Google API 也會用
// 400（FAILED_PRECONDITION）／404（NOT_FOUND，文件在讀與寫之間被刪掉）表達同一件事，
// 所以再看一次回應的 error.status，才不會把「衝突」誤判成不可重試的硬失敗。
const FIRESTORE_CONFLICT_HTTP = new Set([409, 412]);
const FIRESTORE_CONFLICT_REASONS = new Set(['ABORTED', 'ALREADY_EXISTS', 'FAILED_PRECONDITION', 'NOT_FOUND']);

// ── 資格文件寫入：compare-and-set，舊真相不得覆蓋新真相 ──────────────────────────────
// 🔴 2026-08-04 整合稽核 Important 1：/api/plus-status 與 RevenueCat webhook 各自獨立查真相，
// 再對同一份資格文件做**無條件** PATCH。文件雖然帶著 updatedAtMs，寫入時卻沒有
// compare-and-set／transaction／precondition，也沒有每 uid 的序列化，於是真正生效的是
// 「最後抵達 Firestore 的請求」，不是「最新取得的 RevenueCat 真相」：
//   1. 較早的 plus-status 查到有效訂閱（updatedAtMs 較小），它那發 Firestore 請求延遲；
//   2. 退款 webhook 稍後重查到無資格，先寫入 active:false（updatedAtMs 較大）；
//   3. 第 1 步那筆舊 PATCH 最後抵達，把文件反向覆寫回 active:true。
// firestore.rules 只看 active 與 activeUntilMs，不看 updatedAtMs ⇒ 已退款的人可以繼續寫雲端
// 資料，直到舊訂閱原到期日再加寬限（年訂剛開始就退款的話，殘留可接近一年）。反向排序同樣會
// 出事：舊的 inactive 蓋掉新的「重新訂閱」⇒ 付費者被誤判成沒訂閱。兩個方向是同一個缺陷的兩面。
//
// 修法＝**讀 → 比 updatedAtMs → 帶 precondition 寫 → 衝突就重讀重判**。
// Firestore REST v1 discovery document 對 Precondition 的逐字說明
// （https://firestore.googleapis.com/$discovery/rest?version=v1，schemas.Precondition）：
//   updateTime — "When set, the target document must exist and have been last updated at that
//                 time. Timestamp must be microsecond aligned."
//   exists     — "When set to `true`, the target document must exist. When set to `false`,
//                 the target document must not exist."
// documents.patch 把這兩個收成 query 參數 currentDocument.updateTime／currentDocument.exists。
// 於是「我讀到的那一版就是我要覆寫的那一版」由 Firestore 自己保證（讀與寫之間有人插隊就 412／
// 409），我方只需要負責「比我新的不要覆寫」。updateTime 一律**原樣回送**，不重新格式化——
// 規格要求微秒對齊，自己解析再組回去只會製造對不上的機會。
//
// 為什麼不用 read-write transaction（beginTransaction → get → commit）：單一文件的 CAS 用
// precondition 只要兩發請求，transaction 要三發，保證強度一樣（都是「讀到的版本沒被動過才寫」）。
// 為什麼 precondition 一定要配「重讀再判斷」：只把 PATCH 加上重試等於沒修——重試送的還是那筆
// 舊真相，它遲早會在某個沒有衝突的時刻寫成功，缺陷原封不動。衝突的語意是「文件已經變了」，
// 唯一正確的反應是重讀、重新比 updatedAtMs，再決定要不要寫。
//
// 邊界決定：
//  · 兩筆 updatedAtMs **相同**（同一毫秒）⇒ 寫（條件是 stored <= incoming）。同一毫秒的兩筆是
//    一樣新的真相，誰贏都對；而且同一筆 webhook 事件被重送時仍寫得進去，不會卡住自癒。用 `<`
//    的話，文件一旦被設成同一毫秒就永遠寫不進去。`<=` 唯一的風險是搭配**無限**重試時可能活鎖，
//    而這裡的重試次數是常數上限，所以活鎖在結構上不可能發生。
//  · 上限用完仍衝突 ⇒ **保留現況**、不強寫，並拋錯。此時文件是別人剛寫進去的、至少跟我一樣新，
//    留著它比覆寫它安全（fail-closed 會把付費者關掉，是對付費者最傷的方向）。拋錯讓 webhook
//    回 503 由 RevenueCat 重試（重試會重查當下真相），plus-status 則沿用既有的「寫入失敗不影響
//    唯讀答案」隔離。
//  · 現存文件讀不出合法 updatedAtMs（舊格式／被外力改壞）⇒ 視同排不出先後＝可以覆寫：我方這筆
//    是剛查到的真相，一份無法排序的文件沒有「比較新」的立場。
//  · 讀到 200 卻沒有 updateTime ⇒ 拋錯不寫。沒有 updateTime 就做不出 CAS，這時候硬寫等於把
//    CAS 靜默降級回舊的無條件覆寫，正是這條稽核要修的東西。
//  · 判定為「舊的，跳過」是**成功**不是失敗：正常回傳 { written:false, outcome:'skipped-older' }，
//    webhook 因此回 200（不燒掉 RevenueCat 有限的重試次數），並留下一行明說「刻意跳過」的 log。
async function writePlusEntitlement(uid, doc, env, nowMs = Date.now(), entitlementEnvironment = RC_ENV_PRODUCTION) {
  if (!validFirestoreDocumentId(uid)) throw new Error('invalid entitlement uid');
  const token = await getFirestoreAccessToken(env, nowMs);
  const project = encodeURIComponent(env.FIRESTORE_PROJECT_ID);
  const documentId = encodeURIComponent(uid);
  const selectedEnvironment = plusEnvironment(entitlementEnvironment);
  const collection = PLUS_ENTITLEMENT_COLLECTION[selectedEnvironment];
  const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}/${documentId}`;
  for (let attempt = 1; attempt <= FIRESTORE_CAS_MAX_ATTEMPTS; attempt += 1) {
    // ── 讀：拿現存文件的 updateTime（precondition 用）與 updatedAtMs（新舊比較用）──
    const current = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'manual',                                      // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    });
    let precondition;
    if (current.status === 404) {
      precondition = 'currentDocument.exists=false';          // 文件不存在 ⇒ 只有「還是不存在」才准建立
    } else if (current.ok) {
      const existing = await current.json();
      const updateTime = existing && existing.updateTime;
      if (typeof updateTime !== 'string' || !updateTime) throw new Error('firestore read missing updateTime');
      const storedUpdatedAtMs = storedEntitlementUpdatedAtMs(existing);
      if (storedUpdatedAtMs !== null && storedUpdatedAtMs > doc.updatedAtMs) {
        // 刻意跳過，不是失敗：現存文件比這筆真相新。log 不含 uid／憑證（同 plus-status 的慣例）。
        console.log(`[plus-entitlement] CAS 刻意跳過寫入：現存文件較新（stored=${storedUpdatedAtMs} incoming=${doc.updatedAtMs} source=${doc.source}）`);
        return { written: false, outcome: 'skipped-older' };
      }
      precondition = `currentDocument.updateTime=${encodeURIComponent(updateTime)}`;
    } else {
      throw new Error(`firestore read ${current.status}`);
    }
    // ── 寫：precondition 保證覆寫的就是剛剛讀到的那一版 ──
    const response = await fetch(`${url}?${precondition}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(firestoreEntitlementPayload(doc)),
      redirect: 'manual',                                      // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    });
    if (response.ok) return { written: true, outcome: precondition.startsWith('currentDocument.exists') ? 'created' : 'updated' };
    let reason = '';
    try {
      const failure = await response.json();
      reason = (failure && failure.error && failure.error.status) || '';
    } catch (e) {}
    const conflict = FIRESTORE_CONFLICT_HTTP.has(response.status)
      || ((response.status === 400 || response.status === 404) && FIRESTORE_CONFLICT_REASONS.has(reason));
    if (!conflict) throw new Error(`firestore write ${response.status}`);
    console.log(`[plus-entitlement] CAS 衝突，重讀後重新判斷（attempt=${attempt} status=${response.status} reason=${reason || '未提供'} source=${doc.source}）`);
  }
  throw new Error('firestore write conflict unresolved');
}

// /api/plus-status 與 webhook 共用唯一一條 RevenueCat 讀取路徑：limit=100、逐頁累積所有
// 符合資格的項目，且每一個 next_page 都由 resolveRcNextPage() 釘死 origin ＋ canonical
// pathname（I-5）。為了讓 activeUntilMs 能取到所有頁的最晚到期日，命中後不提早回傳，會翻到自然
// 結尾。每一頁在做任何業務判定之前都先過 rcSubscriptionsPageError()（I-3／I-4／I-5）：
// 不符官方 schema 的 200 一律升成可重試的 503，絕不折疊成「確定沒訂閱」或「已翻到底」。
// /subscriptions 與 /purchases（終身）共用這一份：兩者的 list 外殼（items、next_page）、逐筆
// customer_id 與巢狀 entitlements 形狀相同（/purchases 的實際回應見
// fixtures/revenuecat-lifetime-20261001/rest/），所以分頁、跟頁、schema 守門、404 分流只寫一份，
// 不讓兩份加固過的邏輯各自漂移。resource 只會是程式內的字面值，不吃外部輸入。
// signal（選填）：島民證兌換帶逾時（PASS_RC_STEP_MS），其餘呼叫端不帶、行為不變。
async function fetchRevenueCatCustomerList(uid, env, resource, itemMatches, entitlementEnvironment = RC_ENV_PRODUCTION, signal = undefined) {
  const matches = [];
  const selectedEnvironment = plusEnvironment(entitlementEnvironment);
  // canonical endpoint：既是第一發請求的路徑，也是 I-5 用來認「下一頁還是不是同一個資源」的錨。
  const canonicalPath = `/v2/projects/${encodeURIComponent(env.REVENUECAT_PROJECT_ID)}/customers/${encodeURIComponent(uid)}/${resource}`;
  let rcUrl = `${RC_ORIGIN}${canonicalPath}?environment=${selectedEnvironment}&limit=${RC_SUBS_LIMIT}`;
  for (let page = 0; page < RC_SUBS_MAX_PAGES; page++) {
    const rc = await fetch(rcUrl, {
      headers: { Authorization: `Bearer ${env.REVENUECAT_V2_SECRET_KEY}`, Accept: 'application/json' },
      redirect: 'manual',                                      // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
      signal,
    });
    if (rc.status === 404) {
      // 🔴 2026-08-04 敵意稽核 I-1 修正:404 只有在**第一頁**才可能是「這個 customer 不存在」。
      // 舊版不分頁次一律回空集合,於是「第 1 頁證明了有效訂閱、第 2 頁 404」會把已累積的命中
      // 整個清掉,付費者被判無資格,plus-status 還會覆寫 active:false 的資格文件——而這正好違反
      // 這支函式其他分支已經遵守的原則:已有命中但集合不完整 ⇒ 503,不拿不完整集合寫文件。
      // 後續頁的 404 語意是「分頁游標失效／上游狀態改變」＝這次查詢失敗,不是「沒買過」。
      if (page > 0 || matches.length) {
        console.error(`[plus] ${resource} 第 ${page + 1} 頁回 404(分頁失敗,不是 customer 不存在),已累積命中 ${matches.length} 筆,回 503 不清空`);
        return { ok: false, status: 503, error: 'entitlement_unavailable' };
      }
      let param = null;
      try { const body404 = await rc.json(); param = body404 && body404.param; } catch (e) {}
      if (param === 'project_id') {
        console.error('[plus] 上游 404 指出 project_id 有問題(REVENUECAT_PROJECT_ID 疑似設定錯誤),回 503 而非誤判為未訂閱');
        return { ok: false, status: 503, error: 'entitlement_unavailable' };
      }
      return { ok: true, items: [] };
    }
    if (!rc.ok) {
      console.error(`[plus] ${resource} 第 ${page + 1} 頁回 ${rc.status}`);
      return { ok: false, status: 503, error: 'entitlement_unavailable' };
    }
    const list = await rc.json();
    // 🔴 I-3／I-4／I-5:業務判定之前先驗 schema。不合規＝可重試的 503,不得寫任何資格文件。
    const shapeError = rcSubscriptionsPageError(list, uid);
    if (shapeError) {
      console.error(`[plus] ${resource} 第 ${page + 1} 頁不符官方 schema,判為 malformed 回 503(不寫資格文件):${shapeError}`);
      return { ok: false, status: 503, error: 'entitlement_unavailable' };
    }
    matches.push(...list.items.filter(itemMatches));

    // 走到這裡 next_page 只可能是 null／缺席（＝翻到底）或合法非空字串（＝還有下一頁）。
    if (list.next_page === null || list.next_page === undefined) {
      return { ok: true, items: matches };
    }
    const resolvedNextPage = resolveRcNextPage(list.next_page, canonicalPath);
    if (!resolvedNextPage) {
      console.error(`[plus] next_page 解析後不是「同一個 customer 的 ${resource} 端點」(origin 或 pathname 不符),拒絕跟隨、停止翻頁:${list.next_page}`);
      // 沒有命中時維持既有的 403 安全方向；若已有命中，activeUntilMs 可能還有後頁資料，
      // 改回可診斷、可重試的 503，不能拿不完整集合寫出看似成功的資格文件。
      return matches.length
        ? { ok: false, status: 503, error: 'entitlement_unavailable' }
        : { ok: true, items: [] };
    }
    rcUrl = resolvedNextPage;
  }
  // 翻頁上限用完仍有 next_page。無命中維持現行安全方向；已有命中則不能用不完整集合計算
  // activeUntilMs，回 503 讓 observability 與客戶端都看得出「查不完整」，不靜默寫錯文件。
  if (matches.length) {
    console.error(`[plus] ${resource} 翻頁達安全上限且已有資格命中,activeUntilMs 無法完整計算,回 503`);
    return { ok: false, status: 503, error: 'entitlement_unavailable' };
  }
  return { ok: true, items: [] };
}

async function fetchRevenueCatSubscriptions(uid, env, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION, signal = undefined) {
  const selectedEnvironment = plusEnvironment(entitlementEnvironment);
  const list = await fetchRevenueCatCustomerList(uid, env, 'subscriptions',
    sub => subscriptionMatchesPlus(sub, wantEntitlement, selectedEnvironment), selectedEnvironment, signal);
  return list.ok ? { ok: true, subscriptions: { items: list.items } } : list;
}

// 終身只出現在 /purchases，/subscriptions 一筆都沒有（兩個環境都實測過，見
// fixtures/revenuecat-lifetime-20261001/README.md）。不用 /active_entitlements：它沒有環境欄位，
// sandbox 購買也會出現在那裡，正式環境不能拿它判資格（同 checkPlusEntitlement 上方的 C-3）。
// allowlist 沒設定時連請求都不發，直接回空集合。
async function fetchRevenueCatLifetimePurchases(uid, env, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION, sandboxAnyUid = false, signal = undefined) {
  const lifetimeProductIds = plusLifetimeProductIds(env);
  if (!lifetimeProductIds.size) return { ok: true, purchases: { items: [] } };
  const selectedEnvironment = plusEnvironment(entitlementEnvironment);
  // sandbox 的終身方案只對 UID allowlist 內的帳號生效。舊 TestFlight build 的 header 可偽造、也不查 UID，
  // 而 sandbox 購買不收錢；訂閱在 sandbox 會自行停止續訂，終身不會，不限縮就等於永久免費。
  // 放在這裡而不是 sandboxPlusRequested()，plus-status 與 webhook 兩條路才會同一套規則。
  // 例外只有送審 build（sandboxAnyUid，只由 checkPlusEntitlement 帶）：webhook 沒有 build header，照舊限縮；
  // 原生每次同步前都先打 plus-status，sandbox 文件會被重寫回來。
  if (selectedEnvironment === RC_ENV_SANDBOX && !sandboxAnyUid && !plusSandboxAllowedUids(env).has(uid)) {
    return { ok: true, purchases: { items: [] } };
  }
  const list = await fetchRevenueCatCustomerList(uid, env, 'purchases',
    purchase => purchaseMatchesPlusLifetime(purchase, wantEntitlement, lifetimeProductIds, selectedEnvironment),
    selectedEnvironment, signal);
  return list.ok ? { ok: true, purchases: { items: list.items } } : list;
}

// 一個環境的完整 Plus 真相：訂閱與終身兩支一起查。訂閱查不完整就整個回失敗（呼叫端轉 503、
// 不寫文件）；終身查不完整時，只有訂閱已經足以判定有資格才照訂閱判定，其餘一樣回失敗——
// 「查不到」不能當成「沒有」。兩支互不依賴，所以並行送出，不多等一趟來回。
async function fetchRevenueCatPlusTruth(uid, env, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION, sandboxAnyUid = false, signal = undefined) {
  const [subscriptions, lifetime] = await Promise.all([
    fetchRevenueCatSubscriptions(uid, env, wantEntitlement, entitlementEnvironment, signal),
    // 網路例外或回應不是 JSON 也算「查不完整」，走下面同一條判斷；不讓它直接 reject 整個 Promise.all，
    // 否則訂閱者會因為 /purchases 的例外跟著 503。
    fetchRevenueCatLifetimePurchases(uid, env, wantEntitlement, entitlementEnvironment, sandboxAnyUid, signal).catch(error => {
      console.error(`[plus] purchases 查詢例外：${error && error.message}`);
      return { ok: false, status: 503, error: 'entitlement_unavailable' };
    }),
  ]);
  if (!subscriptions.ok) return subscriptions;
  if (!lifetime.ok) {
    // 例：/purchases 權限不足或暫時 5xx 時，訂閱者照常可用；到期時間取訂閱那一份，只會少給、不會多給。
    if (!plusEntitledFromSubscriptions(subscriptions.subscriptions, wantEntitlement, entitlementEnvironment)) return lifetime;
    console.error('[plus] purchases 查詢失敗，但訂閱已足以判定有資格，本次只依訂閱判定');
    return { ok: true, subscriptions: subscriptions.subscriptions, lifetimePurchases: null };
  }
  return { ok: true, subscriptions: subscriptions.subscriptions, lifetimePurchases: lifetime.purchases };
}

// 驗證 Firebase ID token → RevenueCat 訂閱存取權,供任何 Plus 付費牆端點共用。
// 原本抽自 delayHistory 的既有驗證邏輯(2026-08-02 抽 helper);2026-08-03 收斂環境:
// 舊版打 /active_entitlements 並用 items.length>0 判定,**那支端點在協定層面就分辨不出環境**——
// 官方 OpenAPI v2 的 CustomerEntitlement 只有 object/entitlement_id/expires_at 三個欄位而且標了
// additionalProperties:false(規格明文禁止出現其他欄位),所以 sandbox 購買會被當成正式 Plus。
// 改打 /subscriptions:它有 environment query 參數,回應的 Subscription 也有 top-level 必填的
// environment 與 gives_access 兩個欄位(判定細節見 plusEntitledFromSubscriptions)。
// secret 未設定→fail-closed 503(不放行任何人)。驗證範式抄自 deleteAccountData(同一組 env secret)。
// 正常請求只查 production。只有既有 TestFlight build，或命中 UID allowlist 的 Android build 16
// 明確帶測試 header 時，才會在 production 沒資格後回退查 sandbox；兩邊仍各由 environment query
// 與逐筆 environment 欄位雙重收斂。
// 成功與明確無資格都會附上 uid、選中的環境與跨頁累積的命中 subscriptions，供資格文件使用；
// 呼叫端自行決定 403(not_entitled)要不要原樣回傳，或(如 /api/plus-status)改寫成 200 {active:false}。
// 終身（一次性購買）與訂閱同等：每個環境的真相由 fetchRevenueCatPlusTruth() 一次取訂閱＋終身，
// 兩者任一成立就有資格；命中的終身購買以 lifetimePurchases／productionLifetimePurchases 附上。
async function checkPlusEntitlement(request, env) {
  if (!env.FIREBASE_WEB_API_KEY || !env.REVENUECAT_PROJECT_ID || !env.REVENUECAT_V2_SECRET_KEY)
    return { ok: false, status: 503, error: 'entitlement_unavailable' };
  const authHeader = request.headers.get('Authorization') || '';
  const authMatch = authHeader.match(/^Bearer\s+(.+)$/i), idToken = authMatch && authMatch[1];
  if (!idToken || idToken.length > 4096) return { ok: false, status: 401, error: 'unauthorized' };
  try {
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }),
      redirect: 'manual',                                      // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    });
    if (!lookup.ok) return { ok: false, status: 401, error: 'unauthorized' };
    const identity = await lookup.json(), uid = identity && identity.users && identity.users[0] && identity.users[0].localId;
    if (!uid || typeof uid !== 'string') return { ok: false, status: 401, error: 'unauthorized' };
    // entitlement 的 lookup_key 與前端 revenuecat-config.js 的 entitlement 同一個值('plus');
    // 不是 secret,給 env 覆寫只是為了不把它寫死在兩個地方。
    const wantEntitlement = env.REVENUECAT_ENTITLEMENT || 'plus';
    const productionTruth = await fetchRevenueCatPlusTruth(uid, env, wantEntitlement, RC_ENV_PRODUCTION);
    if (!productionTruth.ok) return productionTruth;
    let entitlementEnvironment = RC_ENV_PRODUCTION;
    let truth = productionTruth;
    if (!plusEntitledFromTruth(productionTruth, wantEntitlement, RC_ENV_PRODUCTION)
        && sandboxPlusRequested(request, uid, env)) {
      const sandboxTruth = await fetchRevenueCatPlusTruth(uid, env, wantEntitlement, RC_ENV_SANDBOX, sandboxReviewBuild(request));
      if (!sandboxTruth.ok) return sandboxTruth;
      entitlementEnvironment = RC_ENV_SANDBOX;
      truth = sandboxTruth;
    }
    // subscriptions 是跨頁累積後「所有符合資格的命中集合」，不是任一頁的原始 body；
    // plus-status 與 webhook 都用這份集合計算 activeUntilMs，避免有效訂閱在後頁時寫錯。
    const subscriptions = truth.subscriptions;
    const common = {
      uid, subscriptions, lifetimePurchases: truth.lifetimePurchases, entitlementEnvironment,
      productionSubscriptions: productionTruth.subscriptions,
      productionLifetimePurchases: productionTruth.lifetimePurchases,
    };
    if (!plusEntitledFromTruth(truth, wantEntitlement, entitlementEnvironment))
      return { ok: false, status: 403, error: 'not_entitled', ...common };
    return { ok: true, ...common };
  } catch (e) {
    return { ok: false, status: 503, error: 'entitlement_unavailable' };                         // 網路/解析暫時性錯誤:可重試
  }
}

async function delayHistory(request, env) {
  const train = new URL(request.url).searchParams.get('train') || '';
  if (!isValidTrainNo(train)) return jsonRes({ error: 'bad train' }, 400, 'no-store');
  // 節流要在下面的 Firebase／RevenueCat 呼叫之前:那兩發 fetch 在「token 有沒有效」判斷出來
  // 之前就送出去了,擋在後面等於沒擋。20 次/分鐘對真人查誤點履歷綽綽有餘。
  if (await rateLimited(env.AUTH_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  // ── Plus 付費牆:誤點履歷是 Plus 頭牌功能,先驗 Firebase ID token + RevenueCat entitlement ──
  // 此閘一定要在下方 edge.match 之前:授權後的 200 資料會寫進 train-keyed 共享邊緣快取;閘若放在
  // match 之後,無 token 的人也能從共享快取讀到,付費牆漏底。401/403/503 一律 no-store,不入共享快取。
  const check = await checkPlusEntitlement(request, env);
  if (!check.ok) return jsonRes({ error: check.error }, check.status, 'no-store');
  // 快取鍵手動把 train 併進 URL 字串(同 stationEvents 慣例)——caches.default 精確比對傳入的
  // Request URL,鍵若只用不帶 query 的路徑,不同車次會互相污染快取。train 已白名單化,免 encode。
  const cacheKey = new Request(new URL('/api/delay-history?train=' + train, request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const dbMaxRow = await env.DELAY_DB.prepare('SELECT MAX(service_date) AS m FROM tra_delay_daily').first();
    const win = delayHistoryWindow(dbMaxRow && dbMaxRow.m ? String(dbMaxRow.m) : null, DELAY_HISTORY_WINDOW_DAYS);
    let rows = [];
    if (win) {
      const rs = await env.DELAY_DB.prepare(
        'SELECT service_date, final_delay, max_delay FROM tra_delay_daily WHERE train_no=? AND service_date>=? AND service_date<=? ORDER BY service_date ASC'
      ).bind(train, win.startDate, win.maxDate).all();
      rows = rs.results || [];
    }
    const body = buildDelayHistoryBody(train, rows, DELAY_HISTORY_WINDOW_DAYS, win, utcStamp());
    return await jsonResCached(edge, cacheKey, body, 200, 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=60');
  }
}

// GET /api/plus-status  Authorization: Bearer <Firebase ID token>
// → 200 {active:boolean, cloudSyncReady:boolean}｜401 無 token｜503 上游或 RevenueCat secret 未設(fail-closed)
// 回應仍是 RevenueCat 真相的唯讀答案；查到真相後另外自癒寫入 Firestore。寫入失敗只記錄診斷，
// 不得把已查到的答案改成 503。no-store,不進共享 edge 快取(每個 uid 的答案不同)。無 web billing key 的
// 平台(RAIL_REVENUECAT_CONFIG 只設 iosApiKey)plusConfigured() 恆 false、不初始化 billing SDK,
// 這支端點就是那些平台查詢既有資格的唯一管道:純查詢,不發起購買、不改變資格。
//
// 🔴 2026-08-04 批二-B(整合稽核 Important 2／3):回應的兩個欄位是**兩個獨立的真相**，不可混用。
//   · active         ＝ RevenueCat 說這個人有沒有有效訂閱。決定純客端功能(Takeout 匯入／行程分享／
//                      衛星 Retina／Live Activity)。買完當下就知道。
//   · cloudSyncReady ＝ 所選環境的資格文件**在這次請求中確認落地了**。production 讀
//                      /entitlements/{uid}，Sandbox 讀 /sandboxEntitlements/{uid}；只有它為真，
//                      對應 users／sandboxUsers 的雲端同步才寫得進去。
// 兩者會分家的真實情境正是這條稽核要修的東西:剛買完的人 active 已經是 true(客戶端立刻認為自己
// 是 Plus 而開始同步)，資格文件卻還沒寫好 ⇒ rules 一律擋 ⇒ 同步收到 permission-denied。這支端點
// 本身就是資格文件的 writer，所以「呼叫它」＝「主動讓文件落地」，回應等於一次握手的結果。
// cloudSyncReady 的判定刻意嚴格，只有兩個條件同時成立才回 true:
//   (a) 這次 CAS 真的寫進去了(outcome 'created'／'updated'，written===true)；
//   (b) 寫進去的那份文件本身是 active(active:false 的文件照樣被 rules 擋，宣稱 ready 等於說謊)。
// 'skipped-older'(現存文件比這筆真相新)刻意算 **false**:我方沒有寫、也沒有讀回它的內容，
// 無從斷言它是 active——回 false 讓客戶端下一次握手重試(下一次的 updatedAtMs 更大，必然寫得進去)，
// 這個方向的錯只會多一次往返，反方向的錯(謊稱 ready)會讓客戶端拿註定被擋的交易去撞牆。
// 寫入拋錯(Firestore 故障／service account 未設定)也是 false，同一個理由。
async function plusStatus(request, env) {
  // 與 delayHistory 共用同一組上游(Firebase+RevenueCat)、同一顆限流器:節流要在呼叫之前,理由同 delayHistory。
  if (await rateLimited(env.AUTH_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const check = await checkPlusEntitlement(request, env);
  // not_entitled(403)在這支端點不是錯誤,是正常答案的一種:「查得到、資格是 false」要跟「查不到」
  // (503)分開,否則 RevenueCat 短暫故障會被前端誤讀成「沒訂閱」而把付費者的功能整批關掉。
  if (!check.ok && check.status !== 403) return jsonRes({ error: check.error }, check.status, 'no-store');
  let cloudSyncReady = false;
  if (check.uid && check.subscriptions && check.productionSubscriptions
    && !nativeSyncOutdated(request, check.entitlementEnvironment)
    && !(await plusSyncCooling(request, env, check.uid, Date.now()))) {
    const wantEntitlement = env.REVENUECAT_ENTITLEMENT || 'plus';
    // nowMs 明確傳進去,好讓下面的 cloudSyncReady 跟這份文件用同一個時鐘判斷到期(不要各自 Date.now())。
    const nowMs = Date.now();
    const selectedEnvironment = plusEnvironment(check.entitlementEnvironment);
    // 正式文件永遠由正式真相自癒；TestFlight 回退到 sandbox 時再另外寫 sandboxEntitlements。
    // 兩份文件分開，sandbox webhook／到期不可能覆蓋正式購買資格。
    const productionDoc = plusEntitlementDocument(
      check.productionSubscriptions, wantEntitlement, 'plus-status', nowMs, RC_ENV_PRODUCTION,
      check.productionLifetimePurchases
    );
    try {
      const productionWrite = await writePlusEntitlement(check.uid, productionDoc, env, nowMs, RC_ENV_PRODUCTION);
      let selectedDoc = productionDoc, selectedWrite = productionWrite;
      if (selectedEnvironment === RC_ENV_SANDBOX) {
        selectedDoc = plusEntitlementDocument(
          check.subscriptions, wantEntitlement, 'plus-status', nowMs, RC_ENV_SANDBOX, check.lifetimePurchases
        );
        selectedWrite = await writePlusEntitlement(check.uid, selectedDoc, env, nowMs, RC_ENV_SANDBOX);
      }
      // 🔴 2026-08-04 最終複審 I-1:這個條件必須與 firestore.rules 的 hasActiveEntitlement() **逐項對齊**
      // ——規則是 `active == true && activeUntilMs > 現在`,少一項就是對一份規則保證會拒絕的文件宣稱 ready。
      // 漏掉到期那半會怎麼出事:RevenueCat 在帳單重試／寬限期仍可能回 gives_access:true 而 ends_at 已經
      // 過去(plusAccessSubscriptions 只看 gives_access／environment／lookup_key,不看到期),此時
      // plusEntitlementDocument 產出的正是「active:true 但 activeUntilMs 已過去」。實測探針:
      // ends_at 為四天前 ⇒ doc.activeUntilMs 距現在 -72 小時,rules 拒絕、舊條件卻回 ready:true。
      // 代價不是多一次往返:前端的 plusMarkCloudSyncReady() 是**單向閂**(只有 accountForgetIdentity
      // 會歸零),誤設之後就不再握手,legacyKinds 也永遠收不回來 ⇒ 等寬限期過去、資格恢復正常之後,
      // 那個 session 每次同步仍靜默少傳 stations,直到重新整理。那正是批二-B 宣稱已經切掉的尾巴。
      cloudSyncReady = selectedDoc.active === true && selectedDoc.activeUntilMs > nowMs
        && !!(selectedWrite && selectedWrite.written);
    } catch (e) {
      // 不含 uid／憑證，只留下路徑與錯誤類型，讓 Worker observability 能診斷設定或上游故障。
      console.error('[plus-entitlement] plus-status Firestore write failed:', String(e && e.message || e));
    }
  }
  return jsonRes({
    active: check.ok,
    cloudSyncReady,
    environment: check.ok ? plusEnvironment(check.entitlementEnvironment) : null,
  }, 200, 'no-store');
}

async function constantTimeHeaderEqual(actual, expected) {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(actual)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const aa = new Uint8Array(a), bb = new Uint8Array(b);
  let different = 0;
  for (let i = 0; i < aa.length; i += 1) different |= aa[i] ^ bb[i];
  return different === 0;
}

// 一個 webhook 事件到底要為「哪些 uid」重查真相並寫資格文件。
//
// 🔴 2026-08-04 敵意稽核 I-2 修正：舊版無條件把 event.app_user_id 當唯一主體，缺席即 400，
// 於是**每一筆 TRANSFER 事件都必定 400**——TRANSFER 不是 subscriber-identity 形狀的事件，
// 它用 transferred_from[]／transferred_to[] 表示轉出與轉入雙方。RevenueCat 官方
// Event Types and Fields 把 TRANSFER 的 Applicable fields 列為「Common fields · Transfer」，
// 欄位表把 transferred_from、transferred_to 都標成 Always，而 app_user_id 不在其中：
// https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields#transfer
// 後果是轉入者拿不到 active:true（要等自己呼叫 /api/plus-status 才自癒）、轉出者的舊資格文件
// 也不會即時改成 inactive；而且非 200 會被重試，官方只重試有限次數（up to 5 times）就放棄，
// 等於把重試額度燒在一個永遠不會成功的形狀上。
//
// 這裡只做最小正確處理：把「事件主體是誰」抽成一個函式，TRANSFER 取兩個陣列的聯集並去重。
// 寫入時仍然一律用 fetchRevenueCatPlusTruth() 重查**正式環境**真相，不從事件內容推演資格——
// 所以雙方各自寫到的都是當下的真相，順序與重複送達都不影響結果（冪等）。
function webhookTargetUids(event) {
  if (!event || typeof event !== 'object') return [];
  if (event.type === RC_WEBHOOK_TYPE_TRANSFER) {
    const uids = [];
    for (const list of [event.transferred_from, event.transferred_to]) {
      if (!Array.isArray(list)) continue;
      for (const uid of list) {
        if (validFirestoreDocumentId(uid) && !uids.includes(uid)) uids.push(uid);
      }
    }
    return uids;
  }
  return validFirestoreDocumentId(event.app_user_id) ? [event.app_user_id] : [];
}

// POST /api/revenuecat-webhook
// RevenueCat dashboard 設定的 Authorization 完整值必須與 REVENUECAT_WEBHOOK_AUTH secret 完全相同。
// webhook 本身只當喚醒訊號：事件一律用 fetchRevenueCatPlusTruth() 重查完整分頁真相（訂閱＋終身）
// 再寫，退款、撤銷、到期不靠本地事件型別表推演。production 與 sandbox 寫入不同 collection，
// 所以測試交易可以完整驗收續訂／到期，又不會蓋掉正式資格。
// 終身的購買與退款也走這條：購買是 NON_RENEWING_PURCHASE，退款是 CANCELLATION（兩平台的實測
// payload 在 fixtures/revenuecat-lifetime-20261001/webhook/），兩者的 entitlement_ids 都是 ["plus"]，
// 只看事件分不出買或退；重查 /purchases 看到 owned／refunded 才是答案，退款因此當下就寫 inactive。
// iOS 退款可能要等買家打開 App、RevenueCat 向 Apple 重查才知道，不能假設會即時送達；送達前
// 文件最多再撐 PLUS_LIFETIME_WINDOW_MS（從最後一次重查起算）。
async function revenueCatWebhook(request, env) {
  if (request.method !== 'POST') {
    const response = jsonRes({ error: 'method not allowed' }, 405, 'no-store');
    response.headers.set('Allow', 'POST, OPTIONS');
    return response;
  }
  if (!env.REVENUECAT_WEBHOOK_AUTH) return jsonRes({ error: 'webhook_unavailable' }, 503, 'no-store');
  const authorized = await constantTimeHeaderEqual(
    request.headers.get('Authorization') || '', env.REVENUECAT_WEBHOOK_AUTH
  );
  if (!authorized) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
  // 這是會寫 Firestore 的端點，限流器服務拋例外時 fail closed；binding 未設定的離線測試仍放行。
  if (await rateLimited(env.AUTH_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');

  let payload;
  try { payload = await request.json(); }
  catch (e) { return jsonRes({ error: 'bad_request' }, 400, 'no-store'); }
  const event = payload && payload.event;
  const uids = webhookTargetUids(event);
  if (!event || !uids.length) return jsonRes({ error: 'bad_request' }, 400, 'no-store');
  // 🔴 I-2：environment 對 TRANSFER 只是「Sometimes」欄位，拿它當硬閘等於把每一筆不帶
  // environment 的轉移都擋成 400（並燒掉有限的重試次數）。TRANSFER 缺席時放行是安全的——
  // environment 缺席時無法知道是哪一邊的轉移，所以兩邊都各自重查並寫進隔離 collection；
  // 每一支查詢仍同時靠 environment query 與逐筆 environment 比對收斂，不會互相混入。
  // 其他事件型別維持原本的嚴格閘：它們的 environment 是必填，缺席就是不該接受的形狀。
  if (event.environment !== RC_WEBHOOK_ENV_PRODUCTION && event.environment !== RC_WEBHOOK_ENV_SANDBOX
      && !(event.type === RC_WEBHOOK_TYPE_TRANSFER && event.environment === undefined))
    return jsonRes({ error: 'bad_request' }, 400, 'no-store');
  if (!env.REVENUECAT_PROJECT_ID || !env.REVENUECAT_V2_SECRET_KEY || !firestoreConfigured(env))
    return jsonRes({ error: 'entitlement_unavailable' }, 503, 'no-store');

  try {
    const wantEntitlement = env.REVENUECAT_ENTITLEMENT || 'plus';
    const entitlementEnvironments = event.environment === RC_WEBHOOK_ENV_SANDBOX
      ? [RC_ENV_SANDBOX]
      : event.environment === RC_WEBHOOK_ENV_PRODUCTION
        ? [RC_ENV_PRODUCTION]
        : [RC_ENV_PRODUCTION, RC_ENV_SANDBOX];
    // 逐一處理（TRANSFER 會有兩個 uid）。任何一個失敗就整支回 503 讓 RevenueCat 重試；
    // 重試安全，因為每次都是重查當下真相再覆寫，不是套用事件內容。
    for (const targetUid of uids) {
      for (const entitlementEnvironment of entitlementEnvironments) {
        const truth = await fetchRevenueCatPlusTruth(targetUid, env, wantEntitlement, entitlementEnvironment);
        if (!truth.ok) throw new Error(`revenuecat truth ${truth.status}`);
        const nowMs = Date.now();
        const doc = plusEntitlementDocument(
          truth.subscriptions, wantEntitlement, 'revenuecat-webhook', nowMs, entitlementEnvironment,
          truth.lifetimePurchases
        );
        await writePlusEntitlement(targetUid, doc, env, nowMs, entitlementEnvironment);
      }
    }
    return jsonRes({ ok: true }, 200, 'no-store');
  } catch (e) {
    console.error('[plus-entitlement] revenuecat-webhook sync failed:', String(e && e.message || e));
    return jsonRes({ error: 'entitlement_write_failed' }, 503, 'no-store');
  }
}

// 今日逐站歷程(唯讀查 D1 tra_station_events):給前端「這班車今天到過哪些站、各站誤點/最大誤點」。
// train 白名單化(台鐵車次 1~6 碼英數),擋任意字串打 D1;只查台北今日、按觀測時間升冪。空/無列自然回空陣列。
async function stationEvents(request, env) {
  const train = new URL(request.url).searchParams.get('train') || '';
  if (!/^[0-9A-Za-z]{1,6}$/.test(train)) return jsonRes({ error: 'bad train' }, 400, 'no-store');
  const cacheKey = new Request(new URL('/api/station-events?train=' + train, request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const date = twToday();
    const rs = await env.DELAY_DB.prepare(
      'SELECT sta, status, delay, delay_max, obs_at FROM tra_station_events WHERE service_date=? AND train_no=? ORDER BY obs_at ASC'
    ).bind(date, train).all();
    const events = (rs.results || []).map(r => ({ sta: r.sta, status: r.status, delay: r.delay, delayMax: r.delay_max, at: r.obs_at }));
    return await jsonResCached(edge, cacheKey, { date, train, events }, 200, 'public, s-maxage=30, stale-while-revalidate=120');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=30');
  }
}

// ── 跟車即時動態:交班與註銷 ──
// 🔴 最終複審 A-I5:同一個 uid 最多留幾列(見 laBind 尾端的修剪語句)。
const LA_MAX_ROWS_PER_UID = 3;
// 🔴 ActivityKit 的 push token【不是】32 bytes 的 APNs device token。實機(iPhone 17 Pro／
// iOS 26)量到 80 bytes＝160 個 hex 字元。舊版寫死 /^[0-9a-f]{64}$/ ⇒ 正式環境每一發交班
// 都回 bad_token、D1 永遠是空表、cron 每分鐘掃 0 列,整條後端交班對任何人都 100% 不生效。
// 兩套驗收都照不到:後端測試唯一會跑到本函式的那格自己造了 'bdbd'+'0'.repeat(60) 的 64 碼
// 假 token,前端替身又複製了同一條規則——判準與實作同源,一起錯。
// Apple 未保證長度,故不改寫成另一個魔術數字,只鎖「偶數個小寫 hex、32–128 bytes」這個有界
// 區間:下界保留原本的 32 bytes(舊 token 仍可用),上界 128 bytes 是 D1 單列的保護。
const LA_TOKEN_RE = /^(?:[0-9a-f]{2}){32,128}$/;
function laValidSchedule(stops, staMap, stopCodes, nowSec) {
  if (!Array.isArray(stops) || !stops.length || stops.length > 200) return false;
  if (JSON.stringify(stops).length > 12000) return false;
  if (!stops.every((s, i) => s && typeof s.name === 'string' && s.name.length <= 40
      && Number.isFinite(Number(s.at)) && Math.abs(Number(s.at) - nowSec) < 86400
      && (i === 0 || Number(s.at) > Number(stops[i - 1].at))
      // 跟車卡進站軌道契約(2026-09-23):dep(表定發車)、pl/pr(站牌左右鄰站)皆選填——
      // 舊前端不送這些,省略時整條照舊語意驗證(不影響既有呼叫端)。
      && (s.dep == null || (Number.isFinite(Number(s.dep)) && Math.abs(Number(s.dep) - nowSec) < 86400))
      && (s.pl == null || (typeof s.pl === 'string' && s.pl.length <= 40))
      && (s.pr == null || (typeof s.pr === 'string' && s.pr.length <= 40)))) return false;
  if (!Array.isArray(stopCodes) || stopCodes.length !== stops.length
      || JSON.stringify(stopCodes).length > 4000) return false;
  if (!staMap || typeof staMap !== 'object' || Array.isArray(staMap)
      || Object.keys(staMap).length > 400 || JSON.stringify(staMap).length > 8000) return false;
  return true;
}
function laJourneyFromBind(raw, nowSec, sourceStopCount) {
  if (raw == null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const sys = String(raw.sys || ''), trainNo = String(raw.trainNo || '');
  const sourceIndex = Number(raw.sourceIndex), sourceAt = Number(raw.sourceAt);
  const waitUntil = Number(raw.waitUntil), sourceCode = raw.sourceCode == null ? null : String(raw.sourceCode);
  if ((sys !== 'tra_sched' && sys !== 'thsr_sched') || !/^[0-9A-Za-z]{1,8}$/.test(trainNo)
      || !Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= sourceStopCount
      || !Number.isFinite(sourceAt) || Math.abs(sourceAt - nowSec) >= 86400
      || !Number.isFinite(waitUntil) || Math.abs(waitUntil - nowSec) >= 86400
      || (sourceCode != null && sourceCode.length > 16)
      || !laValidSchedule(raw.stops, raw.staMap, raw.stopCodes, nowSec)) return undefined;
  const kind = String(raw.kind || ''), color = String(raw.color || ''), terminus = String(raw.terminus || '');
  const transferStop = String(raw.transferStop || '');
  if (kind.length > 40 || terminus.length > 40 || transferStop.length > 40
      || (color && !/^#[0-9a-fA-F]{6}$/.test(color))) return undefined;
  // 接續車的車型(跟車卡進站軌道契約):選填,交棒後 content-state.carModelOverride 靠它換車。
  // 拿不到／格式不對就當沒有(null)——不因為這一顆欄位讓整個交棒被拒。
  const carModel = raw.carModel == null ? null
    : (typeof raw.carModel === 'string' && raw.carModel.length <= 40 ? raw.carModel : null);
  const out = {
    phase: 'planned', sourceIndex, sourceAt, sourceCode,
    target: { sys, trainNo, kind, color, terminus, transferStop, waitUntil, carModel,
      stops: raw.stops, staMap: raw.staMap, stopCodes: raw.stopCodes },
  };
  return JSON.stringify(out).length <= 26000 ? out : undefined;
}
function laJourneyRead(raw) {
  if (!raw) return null;
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    // 🔴 跟車卡進站軌道契約訂正(2026-09-23):journey_state 現在也用來裝【沒有交棒】的
    // 一般 binding 自己的 carModel(見 laBind)——那種列沒有 phase/target,只有 { carModel }。
    // 有 phase 才驗它必須是合法的交棒狀態(原本的把關不放寬),沒有 phase 就直接放行,
    // 讓呼叫端讀得到 carModel(journey.phase/.target 屆時自然是 undefined,handoff 相關判斷
    // 全部维持原樣不成立)。
    if (value.phase != null && !((value.phase === 'planned' || value.phase === 'active') && value.target)) return null;
    return value;
  } catch (e) { return null; }
}
// ── 跟這趟(AI 串聯行程 P3):bind 的 journey＝時刻頁選定方案的各段,一段一段交棒、在轉乘點判斷接不接得上。
// 契約本尊在原生 railcore follow/FollowTripJson.kt 檔頭(App 組、這裡驗):
//   {legIndex, legCount, endIndex, endAt, endCode, legs:[LEG…], missed?}
//   LEG = {trainNo, sys, kind, color, terminus, transferStop, waitUntil, carModel, stops, staMap, stopCodes,
//          endIndex, endAt, endCode, conn:{sys,no,kind,dep,walkSec,latest}, rebook:[{latest, arrive, legs:[LEG]}]}
// 與單次交棒(handoff／phase)是兩套:journey_state 以 mode:'trip' 區分,laJourneyRead 不會把它當成交棒狀態。
// 任何一格不合 ⇒ undefined ⇒ 整個 bind 回 400(同 handoff:App 端先自驗,不合就不送 journey)。
// 例外:remindLead(行程導航第二棒 B 節,整段提醒「下車前 N 分」,通行證)只收整數 1／3／5／10,
//   沒帶或不合＝null＝不推這種提醒,不擋整個 bind(舊版 App 不帶)。有值才存進 journey_state,換段時跟著帶。
const LA_TRIP_MAX_JSON = 120000;
const LA_TRIP_REMIND_LEADS = new Set([1, 3, 5, 10]);
const LA_TRIP_MAX_LEGS = 6;
function laTripConnOk(c, nowSec) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const dep = Number(c.dep), latest = Number(c.latest), walkSec = Number(c.walkSec);
  const sys = String(c.sys || ''), no = String(c.no == null ? '' : c.no);
  if (!sys || sys.length > 16 || !/^[0-9A-Za-z]{0,8}$/.test(no)
      || !Number.isFinite(dep) || Math.abs(dep - nowSec) >= 86400
      || !Number.isFinite(latest) || latest > dep || dep - latest > 7200
      || !Number.isInteger(walkSec) || walkSec < 0 || walkSec > 7200
      || (c.kind != null && (typeof c.kind !== 'string' || c.kind.length > 40))) return null;
  return { sys, no, kind: c.kind == null ? null : c.kind, dep, latest, walkSec };
}
function laTripEndOk(o, stopCount, nowSec) {
  const endIndex = Number(o.endIndex), endAt = Number(o.endAt);
  const endCode = o.endCode == null ? null : String(o.endCode);
  if (!Number.isInteger(endIndex) || endIndex < 0 || endIndex >= stopCount
      || !Number.isFinite(endAt) || Math.abs(endAt - nowSec) >= 86400
      || (endCode != null && endCode.length > 16)) return null;
  return { endIndex, endAt, endCode };
}
function laTripLegOk(raw, nowSec, withRebook) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const sys = String(raw.sys || ''), trainNo = String(raw.trainNo || '');
  if ((sys !== 'tra_sched' && sys !== 'thsr_sched') || !/^[0-9A-Za-z]{1,8}$/.test(trainNo)
      || !laValidSchedule(raw.stops, raw.staMap, raw.stopCodes, nowSec)) return null;
  const kind = String(raw.kind || ''), color = String(raw.color || ''), terminus = String(raw.terminus || '');
  const transferStop = String(raw.transferStop || ''), waitUntil = Number(raw.waitUntil);
  if (kind.length > 40 || terminus.length > 40 || transferStop.length > 40
      || (color && !/^#[0-9a-fA-F]{6}$/.test(color))
      || !Number.isFinite(waitUntil) || Math.abs(waitUntil - nowSec) >= 86400) return null;
  const end = laTripEndOk(raw, raw.stops.length, nowSec);
  if (!end || end.endIndex !== raw.stops.length - 1) return null;
  const conn = laTripConnOk(raw.conn, nowSec);
  if (!conn) return null;
  const carModel = typeof raw.carModel === 'string' && raw.carModel.length <= 40 ? raw.carModel : null;
  const leg = { sys, trainNo, kind, color, terminus, transferStop, waitUntil, carModel,
    stops: raw.stops, staMap: raw.staMap, stopCodes: raw.stopCodes, ...end, conn };
  if (withRebook && raw.rebook != null) {
    if (!Array.isArray(raw.rebook) || raw.rebook.length > 3) return null;
    const rebook = [];
    for (const r of raw.rebook) {
      const latest = Number(r && r.latest), arrive = Number(r && r.arrive);
      if (!Number.isFinite(latest) || Math.abs(latest - nowSec) >= 86400
          || !Number.isFinite(arrive) || Math.abs(arrive - nowSec) >= 86400
          || !Array.isArray(r.legs) || !r.legs.length || r.legs.length > LA_TRIP_MAX_LEGS) return null;
      const legs = r.legs.map(x => laTripLegOk(x, nowSec, false));
      if (legs.some(x => !x)) return null;
      rebook.push({ latest, arrive, legs });
    }
    // 依 latest 由早到晚(laTripPick 取第一個趕得上的,順序錯了會挑到比較晚的那班)。
    rebook.sort((x, y) => x.latest - y.latest);
    if (rebook.length) leg.rebook = rebook;
  }
  return leg;
}
function laTripFromBind(raw, nowSec, sourceStopCount) {
  if (raw == null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const legIndex = Number(raw.legIndex), legCount = Number(raw.legCount);
  if (!Array.isArray(raw.legs) || raw.legs.length > LA_TRIP_MAX_LEGS
      || !Number.isInteger(legIndex) || legIndex < 0 || legCount !== legIndex + 1 + raw.legs.length) return undefined;
  const end = laTripEndOk(raw, sourceStopCount, nowSec);
  if (!end) return undefined;
  const legs = raw.legs.map(x => laTripLegOk(x, nowSec, true));
  if (legs.some(x => !x)) return undefined;
  const missed = raw.missed == null ? null : laTripConnOk({ ...raw.missed, dep: nowSec, latest: nowSec }, nowSec);
  const remindLead = Number.isInteger(raw.remindLead) && LA_TRIP_REMIND_LEADS.has(raw.remindLead) ? raw.remindLead : null;
  const out = { mode: 'trip', legIndex, legCount, ...end, legs, missed: missed ? { sys: missed.sys, no: missed.no, kind: missed.kind } : null,
    ...(remindLead ? { remindLead } : {}) };
  return JSON.stringify(out).length <= LA_TRIP_MAX_JSON ? out : undefined;
}
// 交棒(或自動改搭)之後的下一個狀態:cur＝現在跟的這一段(覆寫 attributes 用),下車資訊換成它的,legs 往前推一格。
function laTripAdvance(state, chosen, missed) {
  const cur = chosen[0];
  const { rebook, ...curNoRebook } = cur;
  return { mode: 'trip', legIndex: Number(state.legIndex) + 1, legCount: Number(state.legIndex) + 1 + chosen.length,
    endIndex: cur.endIndex, endAt: cur.endAt, endCode: cur.endCode, cur: curNoRebook,
    legs: chosen.slice(1), missed: missed || null, carModel: state.carModel == null ? null : state.carModel,
    ...(state.remindLead ? { remindLead: state.remindLead } : {}) };
}
// ── 跟這趟 P4:這趟受不受營運公告影響(scripts/trip_impact.mjs 的 tripImpact;契約 native build/pp3/p4-phase2.md「鎖屏」節)。
// content-state 尾端五欄,只有 tripImpact 的 show 為 true 才送非 null;一般跟車、收卡那發、沒有要顯示時全 null(key 不省略)。
const LA_IMPACT_NULL = Object.freeze({ impact: null, impactSys: null, impactState: null, impactUntil: null, impactLeg: null });
const LA_IMPACT_SYSTEM = { tra_sched: 'TRA', thsr_sched: 'THSR' };
function laTripImpactLeg(sys, trainNo, kind, stops, b, a) {
  return {
    system: LA_IMPACT_SYSTEM[sys] || '', train: String(trainNo || ''), kind: kind == null ? '' : String(kind),
    board: String(stops[b].name), alight: String(stops[a].name),
    boardAt: Number(stops[b].dep != null ? stops[b].dep : stops[b].at), alightAt: Number(stops[a].at),
    route: stops.slice(b).map(s => String(s.name)),
  };
}
// tripImpact 要的各段:現在這段＋後面各段(已經過去的段不在 state 裡)。現在這段從車目前的上一站算到下車站:
// 第一段的站表是整台車(起站～終點),從站表第一站算會把已經開過、之後才停駛的區間也算成受影響。
// route＝站表從上車那站起的站名(台鐵分得出山線、海線;第一段含下車站之後,同原生「這班車會經過」)。
// 第一段的車種來自 bind 的 kind(舊 App 不帶＝''):限定對號／非對號的公告對它最多判成可能受影響。
function laTripImpactLegs(state, sys, trainNo, kind, stops, idx) {
  const a = Math.min(Number(state.endIndex), stops.length - 1);
  const b = Math.max(0, Math.min(idx - 1, a - 1));
  return [laTripImpactLeg(sys, trainNo, kind, stops, b, a),
    ...(state.legs || []).map(l => laTripImpactLeg(l.sys, l.trainNo, l.kind, l.stops, 0, Number(l.endIndex)))];
}
// impactLeg＝整趟從 0 起算(state.legIndex＝現在這段)。沒有依據(全部不受影響、也沒有任何一筆適用)時 sys／state／leg 是 null。
function laTripImpactFields(r, legBase) {
  if (!r || !r.show) return LA_IMPACT_NULL;
  return {
    impact: r.verdict,
    impactSys: r.system == null ? null : String(r.system),
    impactState: r.state == null ? null : String(r.state),
    impactUntil: parseIsoSec(r.untilAt),
    impactLeg: r.legIndex >= 0 ? legBase + r.legIndex : null,
  };
}
// 比對拋例外(整理的內容長得不對)只讓這一列的公告欄位送 null,不讓整張卡這一分鐘停更。
function laTripImpactNow(state, sys, trainNo, kind, stops, idx, systems, nowSec) {
  try {
    return laTripImpactFields(tripImpact(laTripImpactLegs(state, sys, trainNo, kind, stops, idx), systems, nowSec), Number(state.legIndex));
  } catch (e) {
    console.error('[cron la-push] 公告比對拋出例外(這一列公告欄位送 null,卡片照推):', String((e && e.message) || e));
    return LA_IMPACT_NULL;
  }
}
// 與 /api/rail-status 同一份內容(railAiStatus 本體:最新一版、鎖定的系統改人工、24 小時前已恢復正常的系統不列)。
// 讀不到＝null ⇒ 這一輪跟這趟的公告欄位全 null,卡片其他內容照推。
async function laRailSystems(env, baseUrl, nowMs) {
  try {
    const res = await railAiStatus(new Request(baseUrl + '/api/rail-status'), env, nowMs);
    const j = await res.json();
    if (res.ok && j && Array.isArray(j.systems)) return j.systems;
    console.error(`[cron la-push] 讀不到 AI 營運整理(status=${res.status}),本輪跟這趟的公告欄位全 null`);
  } catch (e) {
    console.error('[cron la-push] 讀 AI 營運整理拋出例外,本輪跟這趟的公告欄位全 null:', String((e && e.message) || e));
  }
  return null;
}
// 一發 content-state 的「跟這趟」欄位(全部 Optional;一般跟車一律送 null,欄位集合是跨行程契約)。
function laTripFields(state, verdict, impact = LA_IMPACT_NULL) {
  const v = verdict, c = v ? v.conn : null, rb = v && v.rebook ? v.rebook : null;
  const rc = rb && rb.legs && rb.legs[0] ? rb.legs[0].conn : null;
  const m = state && state.missed;
  return {
    legIndex: state ? Number(state.legIndex) : null,
    legCount: state ? Number(state.legCount) : null,
    conn: v ? v.tone : null,
    connSlack: v ? v.slack : null,
    nextSys: c ? c.sys : null, nextNo: c ? c.no : null, nextKind: c ? c.kind : null, nextDep: c ? c.dep : null,
    rebookSys: rc ? rc.sys : null, rebookNo: rc ? rc.no : null, rebookKind: rc ? rc.kind : null,
    rebookDep: rc ? rc.dep : null, rebookArr: rb ? rb.arrive : null,
    missedSys: m ? m.sys : null, missedNo: m ? m.no : null, missedKind: m ? m.kind : null,
    // P4 公告五欄(laTripImpactFields)。
    impact: impact.impact, impactSys: impact.impactSys, impactState: impact.impactState,
    impactUntil: impact.impactUntil, impactLeg: impact.impactLeg,
  };
}
// last_conn 的值。'#' 前＝接續:判斷、挑到第幾個改搭、有沒有自動改搭過(沒有接續＝'-')。
// '#' 後＝公告(P4):H＝這次綁定已經為「受影響」亮過螢幕(或那一發讓給了「可能接不上」),之後不再亮;再接這一發的五個公告欄位。
// 公告那半沒有東西時沿用 P3 的格式(只有接續,或 null):一般跟車與沒有公告的跟這趟,值與改版前逐字相同。
// 'H' 之後可再接 R<段>~(第二棒 B 節):整趟第幾段(從 0 起算)的「下車前 N 分」提醒已經響過;只留現在這一段的,換段就掉。
function laTripConnKey(state, verdict, impact = LA_IMPACT_NULL, rung = false, remindLeg = null) {
  const conn = verdict || (state && state.missed)
    ? `${verdict ? verdict.tone : '-'}|${verdict ? verdict.pick : -1}|${state && state.missed ? 1 : 0}` : null;
  const imp = impact.impact
    ? [impact.impact, impact.impactSys, impact.impactState, impact.impactUntil, impact.impactLeg].join('|') : '';
  const rem = remindLeg == null ? '' : `R${remindLeg}~`;
  if (!rung && !imp && !rem) return conn;
  return `${conn == null ? '-' : conn}#${rung ? 'H' : ''}${rem}${imp}`;
}
// 上一發的 last_conn 記著「已經為受影響亮過」沒有。
function laTripImpactRung(lastConn) {
  const i = lastConn == null ? -1 : lastConn.indexOf('#');
  return i >= 0 && lastConn[i + 1] === 'H';
}
// 上一發的 last_conn 記著哪一段的提醒響過(沒有＝null)。
function laTripRemindRungLeg(lastConn) {
  const m = lastConn == null ? null : /#H?R(\d+)~/.exec(lastConn);
  return m ? Number(m[1]) : null;
}
// ── 整段提醒(行程導航第二棒 B 節,通行證):「下車前 N 分」那一則有聲音的提醒由這裡在預估到站前 N 分推,才會跟著即時誤點延後。
// 預估到站＝這一段下車站表定(endAt)＋這一發的誤點(同 laTripVerdict 的 ready)。
// 該響＝bind 帶了 remindLead、這一段還沒響過、預估到站 − N 分 ≤ 現在 < 預估到站(過了到站就不補,例如 App 晚綁)。
// loc-key 三個與 App 的字串檔逐字相同(App 端照鍵翻譯);loc-args 是原樣插入、不翻譯,站名與車名用鎖屏 content-state 同一套(中文)。
// 最後一段＝arrive,其他段＝transfer;transfer 的下一班＝到站時這條迴圈會交棒的那班(晚過界線又有趕得上的改搭＝改搭第一段,同換段那一段的判斷)。
function laTripHHmm(sec) {
  return new Date((Number(sec) + 8 * 3600) * 1000).toISOString().slice(11, 16);
}
// 車名同 iOS 鎖屏 RailFollowActivity.trainName 的完整寫法:高鐵＝「高鐵 車次」、台鐵＝「車種(沒有就台鐵) 車次」。
function laTripTrainName(c) {
  const no = c && c.no ? String(c.no) : '';
  const kind = c && c.kind ? String(c.kind) : '';
  const head = c && c.sys === 'thsr_sched' ? '高鐵' : c && c.sys === 'tra_sched' ? (kind || '台鐵') : (kind || '');
  return [head, no].filter(Boolean).join(' ');
}
function laTripRemindAlert(state, verdict, stops, delaySec, nowSec, rungLeg) {
  const lead = Number(state && state.remindLead);
  if (!LA_TRIP_REMIND_LEADS.has(lead) || rungLeg === Number(state.legIndex)) return null;
  const eta = Number(state.endAt) + Number(delaySec || 0);
  if (!Number.isFinite(eta) || nowSec >= eta || eta - lead * 60 > nowSec) return null;
  const end = stops[Math.min(Number(state.endIndex), stops.length - 1)];
  const title = { 'loc-key': '快到%@了', 'loc-args': [String(end ? end.name : '')] };
  const next = state.legs && state.legs[0];
  if (!next) return { title, body: { 'loc-key': '約 %@ 到，終點', 'loc-args': [laTripHHmm(eta)] }, sound: 'default' };
  const c = verdict && verdict.ready > Number(verdict.conn.latest) && verdict.pick >= 0 && verdict.rebook.legs[0].conn
    ? verdict.rebook.legs[0].conn : next.conn;
  return {
    title,
    body: { 'loc-key': '約 %@ 到。下車後搭 %@ %@', 'loc-args': [laTripHHmm(eta), laTripHHmm(c.dep), laTripTrainName(c)] },
    sound: 'default',
  };
}

// 端點外部可打,限流擋在任何 D1 寫入之前(照本檔慣例,寫入型一律 failClosed=true)。
async function laBind(request, env) {
  // 端點只收 POST(同 deleteAccountData 慣例)——API_POST_ALLOWED 只擋「非 GET/HEAD 且不在名單內」,
  // 不會讓 GET 打這張名單內的端點回 405,故仍要自己擋。
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b) return jsonRes({ error: 'bad_json' }, 400, 'no-store');
  if (!LA_TOKEN_RE.test(String(b.token || ''))) return jsonRes({ error: 'bad_token' }, 400, 'no-store');
  if (b.sys !== 'tra_sched' && b.sys !== 'thsr_sched') return jsonRes({ error: 'bad_sys' }, 400, 'no-store');
  if (!/^[0-9A-Za-z]{1,8}$/.test(String(b.trainNo || ''))) return jsonRes({ error: 'bad_train' }, 400, 'no-store');
  if (!Array.isArray(b.stops) || !b.stops.length || b.stops.length > 200) return jsonRes({ error: 'bad_stops' }, 400, 'no-store');
  // 筆數上限(200)只界定陣列長度,單一欄位仍可能被塞超大字串撐爆 D1 一列——
  // 台鐵全線約 241 站,單一車次停靠站最多約 60,12000 bytes 留了數倍餘裕。
  if (JSON.stringify(b.stops).length > 12000) return jsonRes({ error: 'bad_stops' }, 400, 'no-store');
  // at 是絕對 epoch 秒,且必須落在現在前後一天內——擋掉「服務日算錯整整差一天」那類壞資料,
  // 否則後端會安靜地推出一張倒數 23 小時的卡。
  const nowSec = Math.floor(Date.now() / 1000);
  if (!b.stops.every(s => s && typeof s.name === 'string' && Number.isFinite(Number(s.at))
      && Math.abs(Number(s.at) - nowSec) < 86400
      // 跟車卡進站軌道契約：dep／pl／pr 選填，但給了就要合法，同 laValidSchedule（交棒那份）。
      // 缺這道：dep 不是數字會在推播迴圈變成 NaN，表定推進直接跳過那一站。
      && (s.dep == null || (Number.isFinite(Number(s.dep)) && Math.abs(Number(s.dep) - nowSec) < 86400))
      && (s.pl == null || (typeof s.pl === 'string' && s.pl.length <= 40))
      && (s.pr == null || (typeof s.pr === 'string' && s.pr.length <= 40))))
    return jsonRes({ error: 'bad_stops' }, 400, 'no-store');
  if (!Array.isArray(b.stopCodes) || b.stopCodes.length !== b.stops.length) return jsonRes({ error: 'bad_codes' }, 400, 'no-store');
  // stopCodes 筆數已經被上面「與 stops.length 相等」間接鎖在 200 以內,這裡只補序列化大小上限。
  if (JSON.stringify(b.stopCodes).length > 4000) return jsonRes({ error: 'bad_codes' }, 400, 'no-store');
  if (!b.staMap || typeof b.staMap !== 'object' || Array.isArray(b.staMap)) return jsonRes({ error: 'bad_map' }, 400, 'no-store');
  // 含通過站的 staMap 約 100–150 筆,400 筆／8000 bytes 都留了 2–3 倍餘裕。
  if (Object.keys(b.staMap).length > 400 || JSON.stringify(b.staMap).length > 8000) return jsonRes({ error: 'bad_map' }, 400, 'no-store');
  // 跟這趟(P3):有 journey 就一段一段交棒(laPushAll 的 mode:'trip' 分支),不收單次交棒 handoff——
  // 兩套同時存在時「到轉乘站該換成誰」會有兩個答案。journey 不合 ⇒ 400(App 端先自驗,不合就不送)。
  const trip = laTripFromBind(b.journey, nowSec, b.stops.length);
  if (trip === undefined) return jsonRes({ error: 'bad_journey' }, 400, 'no-store');
  const journey = trip ? null : laJourneyFromBind(b.handoff, nowSec, b.stops.length);
  if (journey === undefined) return jsonRes({ error: 'bad_handoff' }, 400, 'no-store');
  // 🔴 跟車卡進站軌道契約訂正(2026-09-23):iOS 的 Attributes.carModel 只在開卡當下寫入、
  // 之後不能改,背景推播必須每一發都送【目前這台車】的車型,不能只在交棒時送——沒有交棒時
  // 送的就是這個 binding 自己的 carModel。選填,格式不對/沒給就是 null,不擋整個 bind。
  const bindCarModel = b.carModel == null ? null
    : (typeof b.carModel === 'string' && b.carModel.length <= 40 ? b.carModel : null);
  // 不准改 D1 schema——沒有專屬欄位,借用既有的 journey_state JSON 欄位放這個 binding 自己的
  // carModel。有交棒計畫時兩者並存(頂層 carModel＝現在這台車,journey.target.carModel＝
  // 交棒之後接續車的車型,語意不同、缺一不可);沒有交棒且沒有 carModel 時維持原樣送 null。
  // 第一段(沒有 cur)的車種:bind 帶 kind(字串且 ≤40)才收,給 laTripImpactNow 判「對號列車某區間停駛」;換段後用 cur.kind。
  const bindKind = typeof b.kind === 'string' && b.kind.length <= 40 ? b.kind : null;
  const journeyState = trip ? { ...trip, carModel: bindCarModel, kind: bindKind }
    : journey ? { ...journey, carModel: bindCarModel }
    : (bindCarModel != null ? { carModel: bindCarModel } : null);

  // 具名的本機測試閘門:設了才開,且只認那個確切的值。正式環境不設這顆 secret ⇒ 這條路徑不存在。
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  let uid;
  if (env.LA_TEST_BEARER && auth && auth[1] === env.LA_TEST_BEARER) uid = 'local-test';
  else {
    const check = await checkPlusEntitlement(request, env);
    if (!check.ok) return jsonRes({ error: check.error }, check.status, 'no-store');
    uid = check.uid;
  }
  try {
    const now = Math.floor(Date.now() / 1000);
    await env.DELAY_DB.prepare(
      'INSERT INTO la_bindings (token,uid,sys,train_no,stops,sta_map,stop_codes,journey_state,last_idx,last_delay,last_conn,bound_at,expire_at)' +
      ' VALUES (?,?,?,?,?,?,?,?,-1,0,NULL,?,?) ON CONFLICT(token) DO UPDATE SET' +
      ' uid=excluded.uid, sys=excluded.sys, train_no=excluded.train_no, stops=excluded.stops,' +
      // 🔴 last_obs_idx 必須與 last_idx 一起歸零:同一顆 device token 換綁另一台車時,
      // 沒歸零的話單調閘門的地板還停在【上一台車】的索引 ⇒ 新車的第一發觀測會被
      // Math.max 直接抬到那個索引 ⇒ 卡片一開就跳到中途某一站。
      // 規矩:凡是重設 last_idx 的地方,都要一併重設 last_obs_idx【與 last_notice】(釘死者 PBIND)。
      // last_notice 沒歸零的影響比另兩欄輕(下一輪必推、順手寫回 0 ⇒ 會自愈),但這一列的
      // 「重設點要重設全部狀態欄位」是規矩本身,留一個例外就是留給下一個新欄位的坑。
      // 🔴 last_stopping 也在這裡歸零:同一顆 token 換綁另一台車時,舊車的「停靠中」若黏著,
      // 新車第一輪若剛好也不在站上(stoppingFlag=0)⇒ 判定式那一項就【不】相等 ⇒ 反而會多推
      // 一發(無害);真正的坑是反過來——新車一開卡就繼承舊車的停靠中標籤。規矩本身比個案重要
      // (釘死者 PBIND):重設點要重設全部狀態欄位,留一個例外就是留給下一個新欄位的坑。
      ' sta_map=excluded.sta_map, stop_codes=excluded.stop_codes, journey_state=excluded.journey_state,' +
      // last_conn(跟這趟上一發的接續判斷)同一條規矩:不歸零的話,換綁後第一次「可能接不上」會被當成沒變而不亮螢幕。
      ' last_idx=-1, last_obs_idx=-1, last_delay=0, last_notice=0, last_stopping=0, last_conn=NULL,' +
      ' bound_at=excluded.bound_at, expire_at=excluded.expire_at'
    ).bind(String(b.token), uid, String(b.sys), String(b.trainNo),
      JSON.stringify(b.stops), JSON.stringify(b.staMap), JSON.stringify(b.stopCodes), journeyState ? JSON.stringify(journeyState) : null,
      now, now + 8 * 3600).run();
    // 🔴 最終複審 A-I5:token 只驗格式(64 碼 hex)不驗真偽,且原本沒有 per-uid 上限——
    // 一個有 Plus 資格的帳號用隨機 hex 反覆打這支端點就能灌滿 500 列的服務窗(限流是
    // 20/分鐘/IP ⇒ 單 IP 每天 28,800 列),而且掃描是 ORDER BY expire_at ASC(等價 bound_at
    // 升冪)⇒ 灌進去的舊列一律排在真人前面。二階效應更糟:那些假 token 全回 BadDeviceToken
    // ⇒ 每 tick 全敗 ⇒ 熔斷觸發 ⇒ 一列都刪不掉(A-I1 的另一半),灌進去的列活滿 8 小時。
    // 同一條上限也順手解掉「換車/強制關 App 造成的孤兒列」——比前端那條 laUnbind() 補償可靠。
    // 留 3 列而不是 1 列:同一個帳號可能有 iPhone＋iPad 同時各開一張卡,砍到只剩一張會誤殺。
    await env.DELAY_DB.prepare(
      'DELETE FROM la_bindings WHERE uid=? AND token NOT IN' +
      ' (SELECT token FROM la_bindings WHERE uid=? ORDER BY bound_at DESC, token DESC LIMIT ?)'
    ).bind(uid, uid, LA_MAX_ROWS_PER_UID).run();
    return jsonRes({ ok: true }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'bind_failed' }, 503, 'no-store');
  }
}

async function laUnbind(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ ok: true }, 200, 'no-store'); }
  // 冪等:不存在也回 200。註銷不另驗身分——APNs token 本身就是難以猜中的憑證,
  // 而誤刪的成本只是一張卡停止自動換站(退化成 LA-0 的前景行為),不是資料損失。
  if (b && LA_TOKEN_RE.test(String(b.token || ''))) {
    try { await env.DELAY_DB.prepare('DELETE FROM la_bindings WHERE token=?').bind(String(b.token)).run(); }
    catch (e) { /* 表還沒建或 D1 暫時不可用:回 200,前端沒有可做的補救 */ }
  }
  return jsonRes({ ok: true }, 200, 'no-store');
}

// AI 營運整理推播的三個端點（scripts/rail_push.mjs）：只收 POST，限流沿用跟車卡那顆。
async function railPushRoute(handler, request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  return handler(request, env);
}

// 旅客事故回報（scripts/incident_report.mjs）。GET＝進行中的回報，邊緣快取 15 秒；POST＝回報、回覆現況、檢舉、撤下，都要登入。
// 節流 INCIDENT_LIMITER 用 failClosed：這是寫入端點，而且會觸發推播。
async function incidentRoute(request, env, ctx) {
  if (request.method === 'GET') {
    const key = new Request(new URL('/api/incident', request.url), { method: 'GET' }), headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, s-maxage=15' };
    try { const hit = await caches.default.match(key); if (hit) return hit; } catch (e) {}
    try {
      const body = JSON.stringify(await incidentList(env));
      try { ctx.waitUntil(caches.default.put(key, new Response(body, { headers }))); } catch (e) {}
      return new Response(body, { headers });
    } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
  }
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.INCIDENT_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { b = null; }
  if (!b || typeof b !== 'object') return jsonRes({ error: 'bad_json' }, 400, 'no-store');
  const m = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i), account = m && await firebaseAccount(env, m[1]);
  if (!account) return jsonRes({ error: 'login_required' }, 401, 'no-store');
  try { return await incidentPost(b, env, account, (name, cap) => dayBudgetTake(env, name, 1, cap)); }
  catch (e) { console.error('[incident] 失敗:', (e && e.message) || String(e)); return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
}

// 開列車的兩個排行榜（scripts/drive_rank.mjs）。今日任務的題目檔跟遊戲讀的是同一份；節流用自己的 DRIVE_LIMITER，failClosed：這是寫入端點。
// 來源網路的雜湊借 TDX_CLIENT_SECRET 當密鑰，換了金鑰只是當天的來源重新數。沒有它，排名就當成關著。
let driveBookMem = null;
async function driveBook(env) {
  if (driveBookMem) return driveBookMem;
  const r = await env.ASSETS.fetch(new Request('https://railisland.tw/drive/data/daily.json'));
  if (!r.ok) throw new Error('drive daily.json unavailable: ' + r.status);
  return driveBookMem = await r.json();
}
const driveRankRoute = (request, env) => driveRank(request, {
  mode: env.DRIVE_RANK, db: env.DELAY_DB, book: () => driveBook(env),
  net: rateLimitKey(request.headers.get('cf-connecting-ip')), secret: env.TDX_CLIENT_SECRET, limited: () => rateLimited(env.DRIVE_LIMITER, request, true),
  account: async () => { const m = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i); return m && await firebaseUid(env, m[1]); },
  pay: (uid, points, board, id) => drivePay(env, uid, points, board, id),
});
// 本週挑戰前十名的點數。同一筆成績、同一個帳號在同一個榜都只入一次；重送、連按照樣回成功。
// 領過就把榜上那一列的 start_ms 設成 -1（截止後這一欄沒有別的用途）。只看帳本不夠：刪帳號會把帳本清掉，成績還在榜上，會變成可以再領。
// 三句同一個交易：帳號列、帳本、記號，中間插不進刪帳號。
async function drivePay(env, uid, points, board, id) {
  if (bountyWritesOff(env)) throw new Error('bounty_paused');
  const db = env.DELAY_DB, now = Date.now(), once = `drive|${board}|`, ref = once + id;
  await db.batch([
    bountyAccountStatement(env, uid),
    db.prepare(
      "INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) SELECT 'adjust|' || ?1, ?2, 'adjust', ?3, ?1, ?4, ?5, 'point'" +
      ' WHERE EXISTS (SELECT 1 FROM drive_board WHERE board=?7 AND id=?8 AND start_ms>=0)' +
      " AND NOT EXISTS (SELECT 1 FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=?2 AND kind='adjust' AND substr(ref,1,length(?6))=?6)"
    ).bind(ref, uid, points, taipeiDay(now), now, once, board, id),
    db.prepare("UPDATE drive_board SET start_ms=-1 WHERE board=?1 AND id=?2 AND EXISTS (SELECT 1 FROM chip_ledger WHERE kind='adjust' AND ref=?3)").bind(board, id, ref),
  ]);
  return !!await db.prepare("SELECT 1 AS yes FROM chip_ledger WHERE kind='adjust' AND ref=? AND actor=?").bind(ref, uid).first();
}

// AI 一句話排行程（scripts/trip_ask.mjs）。身分：有通行證＝plus；登入但沒有通行證＝free（checkPlusEntitlement 的 403 也帶 uid）；
// 沒帶 token 但帶了 X-RI-Device（第 2 版 App 產生的 UUID）＝不登入；兩個都沒有 401 login_required；Firebase／RevenueCat 查不到 503。
// 帶了 token 就照 token 驗，驗不過是 401，不退回不登入（免得登入的人默默掉成每天 5 次）。
// 本機測試身分：只有 .dev.vars 設 TRIP_ASK_DEV_AUTH=1、而且請求打的是 localhost 才收「Bearer dev:<名字>:<plus|free>」。
// 正式站的網址不會是 localhost，所以就算環境變數設錯也用不到。
async function tripAskIdentity(request, env) {
  const host = new URL(request.url).hostname;
  if (env.TRIP_ASK_DEV_AUTH === '1' && (host === 'localhost' || host === '127.0.0.1')) {
    const m = (request.headers.get('Authorization') || '').match(/^Bearer dev:([A-Za-z0-9_-]{1,40}):(plus|free)$/);
    if (m) return { ok: true, uid: 'dev-' + m[1], plus: m[2] === 'plus' };
  }
  if (!request.headers.get('Authorization')) {
    const device = normDevice(request.headers.get('X-RI-Device'));
    return device ? { ok: true, anon: true, device, plus: false } : { ok: false, status: 401 };
  }
  const check = await checkPlusEntitlement(request, env);
  if (check.ok) return { ok: true, uid: check.uid, plus: true };
  if (check.status === 403 && check.uid) return { ok: true, uid: check.uid, plus: false };
  return check;
}
// 節流在 Firebase／RevenueCat 呼叫之前（理由同 delayHistory）；會寫 D1 ⇒ failClosed（同 railPushRoute）。
async function tripAskRoute(handler, method, request, env) {
  if (request.method !== method) return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.TRIP_AI_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const who = await tripAskIdentity(request, env);
  if (!who.ok) return jsonRes({ error: who.status === 401 ? 'login_required' : 'unavailable' }, who.status === 401 ? 401 : 503, 'no-store');
  return handler(request, env, who);
}

// /api/rail-status：只有最新一版（不帶 rev、list）走邊緣快取 30 秒，App 從推播點進整理頁時不會一人打一次 D1。
// 失敗（503）不快取。本體先定成字串再各自造 Response（理由見 bodyResCached）。
async function railStatusCached(request, env) {
  const url = new URL(request.url);
  if (url.searchParams.has('rev') || url.searchParams.has('list')) return railAiStatus(request, env);
  const edge = caches.default;
  const cacheKey = new Request(new URL('/api/rail-status', request.url), { method: 'GET' });
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  const res = await railAiStatus(request, env);
  if (res.status !== 200) return res;
  return await bodyResCached(edge, cacheKey, await res.text(), 200, 'public, s-maxage=30');
}

// /api/weather：最新一筆走邊緣快取 60 秒（App 跟車時每 10 分鐘拿一次，同一個邊緣節點的人共用）；?at、?list 直查 D1。
async function weatherCached(request, env) {
  const url = new URL(request.url);
  if (url.searchParams.has('at') || url.searchParams.has('list')) return weatherApi(request, env);
  const edge = caches.default;
  const cacheKey = new Request(new URL('/api/weather', request.url), { method: 'GET' });
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  const res = await weatherApi(request, env);
  if (res.status !== 200) return res;
  return await bodyResCached(edge, cacheKey, await res.text(), 200, 'public, max-age=60, s-maxage=60');
}

// 軌道邊卡片：只保存通過清單，付費身分與限流沿用跟車卡。
const TS_MAX_ROWS_PER_UID = 3;
async function tracksideBind(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let body;
  try { body = await request.json(); }
  catch { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  const nowMs = Date.now();
  const validated = tsValidateBind(body, nowMs);
  if (!validated.ok) return jsonRes({ error: validated.error }, 400, 'no-store');
  const { token, passes, endMs, tickMode } = validated.value;
  let uid;
  if (env.LA_TEST_BEARER && request.headers.get('Authorization') === `Bearer ${env.LA_TEST_BEARER}`) {
    uid = 'local-test';
  } else {
    const check = await checkPlusEntitlement(request, env);
    if (!check.ok) return jsonRes({ error: check.error }, check.status, 'no-store');
    uid = check.uid;
  }
  try {
    await env.DELAY_DB.prepare(
      'INSERT INTO trackside_bindings (token,uid,passes,tick_mode,end_ms,expire_ms,bound_ms)' +
      ' VALUES (?,?,?,?,?,?,?) ON CONFLICT(token) DO UPDATE SET' +
      ' uid=excluded.uid, passes=excluded.passes, tick_mode=excluded.tick_mode,' +
      ' end_ms=excluded.end_ms, expire_ms=excluded.expire_ms, bound_ms=excluded.bound_ms,' +
      ' last_state=NULL, fail_streak=0'
    ).bind(token, uid, JSON.stringify(passes), tickMode, endMs, endMs + TS_END_SLACK_MS, nowMs).run();
    // token 只驗格式，限制每個帳號列數以避免大量無效 token 佔滿推播預算。
    // 重綁保留 apns_env：環境屬於 token，與清單無關。
    await env.DELAY_DB.prepare(
      'DELETE FROM trackside_bindings WHERE uid=? AND token NOT IN' +
      ' (SELECT token FROM trackside_bindings WHERE uid=? ORDER BY bound_ms DESC, token DESC LIMIT ?)'
    ).bind(uid, uid, TS_MAX_ROWS_PER_UID).run();
    return jsonRes({ ok: true }, 200, 'no-store');
  } catch {
    return jsonRes({ error: 'bind_failed' }, 503, 'no-store');
  }
}

async function tracksideUnbind(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let body;
  try { body = await request.json(); }
  catch { return jsonRes({ ok: true }, 200, 'no-store'); }
  // 冪等解除綁定；token 本身為不可猜中的解除憑證。
  if (body && TS_TOKEN_RE.test(String(body.token))) {
    try { await env.DELAY_DB.prepare('DELETE FROM trackside_bindings WHERE token=?').bind(String(body.token)).run(); }
    catch { /* D1 暫時不可用時，仍由到期清理兜底。 */ }
  }
  return jsonRes({ ok: true }, 200, 'no-store');
}

// ── 捷運等車卡:交班與註銷 ────────────────────────────────────────────
// 🔴 與 /api/la/bind 的三個刻意差異:
//   (1) 不驗通行證。等車卡是免費功能(看板那顆「追蹤這站」對所有人都長出來),在這裡加一道
//       身分閘門等於憑空做出一個尚未定案的定價決定,而且會變成「不給用也不說」的靜默 gate。
//   (2) 沒有 uid ⇒ 沒有 per-uid 列數上限可修剪。防濫用靠限流(20/分鐘/IP)＋token 格式＋
//       end_at 上限(灌進來的列最多活 3 小時就被 cron 的 DELETE 收掉)。
//   (3) 交的是「哪一站、哪個方向、追到幾點」這三個純量,不是一整份表定資料——因為班次本身
//       每分鐘都要重新向官方要,不能像跟車卡那樣一次交完。
const MW_SYS = new Set(['trtc', 'krtc', 'tymc']);
// 追蹤時段上限。選單只給 30/60/90 分,這裡放到 3 小時是給深連結與日後改選單留餘裕,
// 同時把「灌假 token 的列能活多久」鎖死在一個有界的值。
const MW_MAX_DURATION_SEC = 3 * 3600;
// 站名/終點站名的長度上限。全台最長的捷運站名(南港展覽館、高雄國際機場)不到 10 個字,
// 24 留了兩倍餘裕,同時擋掉「用超長字串撐爆 D1 單列」。
const MW_NAME_MAX = 24;
const mwCleanName = v => String(v == null ? '' : v).trim();
async function metroWaitBind(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b) return jsonRes({ error: 'bad_json' }, 400, 'no-store');
  // token 規則與跟車卡共用同一條(同樣是 ActivityKit push token,不是 32 bytes 的 device token)
  if (!LA_TOKEN_RE.test(String(b.token || ''))) return jsonRes({ error: 'bad_token' }, 400, 'no-store');
  if (!MW_SYS.has(String(b.sys || ''))) return jsonRes({ error: 'bad_sys' }, 400, 'no-store');
  const station = mwCleanName(b.station);
  if (!station || station.length > MW_NAME_MAX) return jsonRes({ error: 'bad_station' }, 400, 'no-store');
  // dest 省略/null/空字串都代表「全部方向」——三種寫法都要收,前端那三條路徑(方向選單的
  // 「最快一班」、單方向站、小工具深連結)送出來的形狀不完全一樣。
  const dest = b.dest == null ? null : mwCleanName(b.dest);
  if (dest != null && dest.length > MW_NAME_MAX) return jsonRes({ error: 'bad_dest' }, 400, 'no-store');
  const now = Math.floor(Date.now() / 1000);
  const endAt = Math.round(Number(b.endAt));
  // 🔴 endAt 必須是【原生端算出來、卡片上真的印著的那個值】,不是伺服器自己重算。
  //    兩邊各算會讓卡片印的「追蹤至 HH:mm」與伺服器收卡的時刻對不上,而使用者只看得到前者。
  //    這裡只驗它落在合理區間(過去的、或超過上限的一律拒收)。
  if (!Number.isFinite(endAt) || endAt <= now || endAt > now + MW_MAX_DURATION_SEC + 60) {
    return jsonRes({ error: 'bad_end' }, 400, 'no-store');
  }
  try {
    await env.DELAY_DB.prepare(
      'INSERT INTO metro_wait_bindings (token,sys,station,dest,end_at,last_state,fail_streak,bound_at,expire_at)' +
      ' VALUES (?,?,?,?,?,NULL,0,?,?) ON CONFLICT(token) DO UPDATE SET' +
      // 🔴 last_state 與 fail_streak 一起歸零:同一顆 token 換綁另一站/另一個方向時,舊站的
      //    「上次送出去的內容」若黏著,新站的第一輪只要碰巧與舊站的內容相同(兩站都是「往淡水
      //    3 分鐘」並非罕見)就【不會推】,卡片會停在舊站的班次直到內容自己變。
      //    規矩比個案重要(同 la_bindings 的釘死者 PBIND):重設點要重設全部狀態欄位。
      // 🔴 apns_env 刻意【不】重設:環境是「這個 App 安裝」的屬性,不是這張卡的,重設只會讓
      //    每次換站都白付一次雙環境退路的請求(見 schema/0008 的同一條註解)。
      ' sys=excluded.sys, station=excluded.station, dest=excluded.dest, end_at=excluded.end_at,' +
      ' last_state=NULL, fail_streak=0, bound_at=excluded.bound_at, expire_at=excluded.expire_at'
    ).bind(String(b.token), String(b.sys), station, dest, endAt, now,
      // 寬限 5 分鐘:收卡推播(end)萬一整發失敗,這一列仍會被 cron 的 DELETE 清掉,
      // 不會變成每分鐘打一次 APNs 的孤兒。
      endAt + 300).run();
    return jsonRes({ ok: true }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'bind_failed' }, 503, 'no-store');
  }
}

async function metroWaitUnbind(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ ok: true }, 200, 'no-store'); }
  // 冪等,且不驗身分:理由同 laUnbind——token 本身就是難以猜中的憑證,而誤刪的成本只是
  // 一張卡退回零推播行為(倒數照樣自走),不是資料損失。
  if (b && LA_TOKEN_RE.test(String(b.token || ''))) {
    try { await env.DELAY_DB.prepare('DELETE FROM metro_wait_bindings WHERE token=?').bind(String(b.token)).run(); }
    catch (e) { /* 表還沒建或 D1 暫時不可用:回 200,前端沒有可做的補救 */ }
  }
  return jsonRes({ ok: true }, 200, 'no-store');
}

// ── 台鐵等站卡:交班與註銷 ────────────────────────────────────────────
// 與捷運等車卡(上面)的唯一結構差異:交的是【一班指定的車】,不是「哪一站的下一班」。
// 表訂到站時刻在開卡當下就固定了 ⇒ 伺服器不必每分鐘重新挑班次,只要把官方誤點 join 回來。
// 其餘規矩全部沿用:不驗通行證(免費功能)、沒有 uid、防濫用靠限流＋token 格式＋end_at 上限。
// 車次號:台鐵是純數字(1–4 碼),留到 8 碼英數是給日後加班車/特殊車次的餘裕,同時擋掉
// 「用超長字串撐爆 D1 單列」。刻意不收其他字元——這一欄是 join 鍵,寬鬆只會讓對不上的東西
// 靜靜地永遠對不上。
const TW_TRAIN_NO_RE = /^[0-9A-Za-z]{1,8}$/;
// 表訂時刻可以落在過去多久之內。看板點得到的班次都是未來的,但「使用者盯著一班已誤點
// 20 分鐘、表訂時刻已經過去的車」正是本功能最典型的情境 ⇒ 往過去開 1 小時。
const TW_SCHED_PAST_SEC = 3600;
// 上一站表定發車最早可以比本站到站早多久。不綁 3.5 小時的追蹤上限:時刻表裡真的有站間跑
// 將近六小時的班次(2026-09-20 的 6022 次臺南→南港),擋掉它等於整張卡失去推播。
// 這一欄放寬不會放大濫用:每分鐘推播的總量仍被這一列的壽命(end_at ≤ bound_at + 3.5h)鎖死。
const TW_PREV_DEP_MAX_GAP_SEC = 86400;
async function traWaitBind(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b) return jsonRes({ error: 'bad_json' }, 400, 'no-store');
  if (!LA_TOKEN_RE.test(String(b.token || ''))) return jsonRes({ error: 'bad_token' }, 400, 'no-store');
  const station = mwCleanName(b.station);
  if (!station || station.length > MW_NAME_MAX) return jsonRes({ error: 'bad_station' }, 400, 'no-store');
  const trainNo = mwCleanName(b.trainNo);
  if (!TW_TRAIN_NO_RE.test(trainNo)) return jsonRes({ error: 'bad_train' }, 400, 'no-store');
  const now = Math.floor(Date.now() / 1000);
  const schedSec = Math.round(Number(b.schedSec));
  if (!Number.isFinite(schedSec) || schedSec < now - TW_SCHED_PAST_SEC || schedSec > now + TW_MAX_TRACK_SEC) {
    return jsonRes({ error: 'bad_sched' }, 400, 'no-store');
  }
  const endAt = Math.round(Number(b.endAt));
  // endAt 由原生端算完送上來(同 metro-wait),這裡只驗它落在合理區間。
  // 🔴 與捷運卡不同的是:這個值【之後會被伺服器往後延】(誤點把實際到站推遠時)。
  //    之所以不違反那條「兩邊必須是同一個數」的鐵則,是因為這張卡不印「追蹤至 HH:mm」——
  //    沒有對使用者承諾這個數,伺服器就可以自己延。見 schema/0010 的同一條註解。
  if (!Number.isFinite(endAt) || endAt <= now || endAt > now + TW_MAX_TRACK_SEC + 60) {
    return jsonRes({ error: 'bad_end' }, 400, 'no-store');
  }
  // prevDepSec:這班車在【上一個停靠站】的表定發車時刻(epoch 秒),開卡當下由 App 從時刻表查好。
  // 伺服器拿它判斷「車是不是正在上一站→本站之間」,只有那一段每 30 秒推一發(見 twRunWindow)。
  // 選填:舊版 App 不送、起點站開卡也沒有上一站 ⇒ NULL,這一列照舊只在誤點變了才推。
  // 有送就必須在本站到站之前一天以內——壞值整包拒收(不默默當成沒送:卡片會以為接上了
  // 行駛中推播而畫出一台車,車卻只在誤點變了才動;拒收則 pushed 永遠不會是 true,視圖不畫車)。
  let prevDepSec = null;
  if (b.prevDepSec != null) {
    const p = Math.round(Number(b.prevDepSec));
    if (!Number.isFinite(p) || p >= schedSec || p < schedSec - TW_PREV_DEP_MAX_GAP_SEC) {
      return jsonRes({ error: 'bad_prev' }, 400, 'no-store');
    }
    prevDepSec = p;
  }
  try {
    await env.DELAY_DB.prepare(
      'INSERT INTO tra_wait_bindings (token,station,train_no,sched_sec,prev_dep_sec,end_at,last_state,fail_streak,bound_at,expire_at)' +
      ' VALUES (?,?,?,?,?,?,NULL,0,?,?) ON CONFLICT(token) DO UPDATE SET' +
      // last_state 與 fail_streak 一起歸零(同 0009 的理由):同一顆 token 換綁另一班車時,
      // 舊車的「上次送出去的內容」若黏著,新車第一輪只要碰巧同樣是「誤點 3 分」就不會推,
      // 卡片會停在舊車的資訊直到內容自己變。
      // bound_at 一起重設:3.5 小時的追蹤硬上限是「這張卡」的,不是「這顆 token」的。
      // apns_env 刻意不重設(環境是這個 App 安裝的屬性,見 schema/0008)。
      ' station=excluded.station, train_no=excluded.train_no, sched_sec=excluded.sched_sec,' +
      ' prev_dep_sec=excluded.prev_dep_sec,' +
      ' end_at=excluded.end_at, last_state=NULL, fail_streak=0,' +
      ' bound_at=excluded.bound_at, expire_at=excluded.expire_at'
    ).bind(String(b.token), station, trainNo, schedSec, prevDepSec, endAt, now, endAt + 300).run();
    return jsonRes({ ok: true }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'bind_failed' }, 503, 'no-store');
  }
}

async function traWaitUnbind(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ ok: true }, 200, 'no-store'); }
  if (b && LA_TOKEN_RE.test(String(b.token || ''))) {
    try { await env.DELAY_DB.prepare('DELETE FROM tra_wait_bindings WHERE token=?').bind(String(b.token)).run(); }
    catch (e) { /* 表還沒建或 D1 暫時不可用:回 200,前端沒有可做的補救 */ }
  }
  return jsonRes({ ok: true }, 200, 'no-store');
}

// 每分鐘掃一次所有未過期的交班,算出「現在該顯示哪一站」,變了才推。
// 讀 traLive 走既有雙層快取(與訪客共用)⇒ 零新增 TDX 呼叫。
// 🔴 修復輪次1(Critical 1):APNs 400 的 reason 有很多種,只有下面這三種代表「這個 token
// 沒救了」才可以刪列。BadTopic/PayloadEmpty/BadMessageId 之類的 400 是我方設定或 payload
// 出錯——那種錯誤對批次裡每一列都會發生,若照舊邏輯「410 或 400 就刪」,一個 tick 內就會把
// 整張 la_bindings 清空且零 log(cron 仍顯示成功)。見設計書 §4.3、§6。
const LA_PERM_FAIL_REASONS = new Set(['Unregistered', 'BadDeviceToken', 'DeviceTokenNotForTopic']);
// 🔴 修復輪次2(批次熔斷):BadDeviceToken 與 DeviceTokenNotForTopic 都可能是「單一設定錯誤」
// 讓整批同時觸發——host 打錯 ⇒ 全部 BadDeviceToken,apns-topic 打錯 bundle id ⇒ 全部
// DeviceTokenNotForTopic。即使 Critical1 的 reason 篩選是對的,一次系統性設錯仍會讓整批
// 「合法地」符合 LA_PERM_FAIL_REASONS 而被逐列刪除,結果和舊 bug 一樣是一個 tick 清空整表,
// 只是誘因從四種 reason 縮成兩種。production/sandbox 兩種 APNs 環境的 token 本來就會並存
// 同一張表(App Store 版與 Xcode 直裝版同時在用),大量 BadDeviceToken 不是假想情境。
// 熔斷救不回「這一分鐘沒推播」(host/topic 真的打錯就是全滅),只保住「綁定本身還在」——
// 設定修好後卡片自己接上,不必要求每個使用者重開 App 重新跟車。
//
// 🔴 修復輪次4(門檻重新校準):輪次3 把比例分母從 rows.length 換成 attempted 是對的,但舊
// 門檻(候選數 >= 2 且比例 >= 50%)是針對舊分母寫的——它的理由「除非表本身就很小」在新分母
// 下整個垮掉:高鐵那種「delaySec 恆等於 last_delay ⇒ 絕大多數列走跳過路徑」的 tick,
// attempted 可能只有 3~5,於是【任何 2 個自然汰換的死 token 就是 40%~67%】⇒ 每分鐘誤觸發
// 一次熔斷:正常回收被封死(那些 token 永遠不會成功,卻永遠刪不掉),還每分鐘噴一則假的
// 「懷疑是設定錯誤」告警,把真告警淹掉。
// 改法:比例在極小分母上沒有資訊量 ⇒ attempted < LA_BREAKER_MIN_ATTEMPTED 一律不做「比例」
// 判定(照常刪)。門檻取 10 是統計的:以個別 token 約 7% 的自然失效率,「10 次嘗試裡至少
// 5 次失敗」約 3×10⁻⁴;而系統性設錯(APNS_HOST/apns-topic 打錯)會讓每一列都失敗、比例趨近
// 100%,兩者在 n>=10 就分得開了。原本的 LA_BREAKER_MIN_FAILS 被這條吸收(attempted>=10 且
// 比例>=50% ⇒ 候選數必 >=5),留著會是一條永遠為真的死條件,故移除而不是並存。
//
// 🔴 修復輪次5(訂正輪次4 的過度收緊):上面那道 attempted>=10 是【平坦】的,它把
// 「比例 >= 0.5」與「比例 == 1.0」當成同一件事一起關掉——於是 attempted 落在 3~9 且【全敗】
// 時熔斷不觸發,整張小表當場被刪光,而那正是熔斷被創造出來要擋的場景(相對輪次3 是回歸)。
// 時機也最不利:本功能還沒上線,初期綁定數必然遠低於每 tick 10 次嘗試 ⇒ 熔斷在它最可能派
// 上用場的那幾週等於停用。
// 「小樣本兩種原因無法區分」這個理由對 ratio==1.0 並不成立,而且與上面自己採用的統計標準
// 自相矛盾:同樣以 7% 自然失效率,「4 次嘗試全敗」約 2.4×10⁻⁵,比被接受為門檻的 n=10 那個
// 3×10⁻⁴ 更決定性。故補一條【正交】的 OR 條件:全敗(候選數 == attempted)且 attempted 至少
// LA_BREAKER_ALL_FAIL_MIN 就觸發,與比例門檻各管各的。
// 3 的取法:2 次全敗約 0.07²≈0.5%/tick(每天 1440 個 tick ⇒ 太常見),3 次全敗約 3.4×10⁻⁴,
// 已與比例門檻同一個量級。attempted<=2 仍照常刪(P21c/P5/P6 那種單列汰換)。
// 殘留代價:attempted<=2 時真的踩到設定錯誤,那一兩列會被刪掉。這一格保留原判——樣本只有
// 一兩列時「這個 token 真的沒救」才是壓倒性常見的解釋,而且損失最多兩列。
const LA_BREAKER_MIN_ATTEMPTED = 10;
const LA_BREAKER_RATIO = 0.5;
const LA_BREAKER_ALL_FAIL_MIN = 3;
// 🔴 修復輪次4(取代輪次3 的「連續永久失敗數」早退):單 tick 的成本上界改用【牆鐘預算】。
// 輪次3 用 consecutiveFails>=10 就 break 當停手訊號,等於要同一個計數器同時承擔兩個互斥
// 職責——「像不像系統性設定錯誤」(需要語意訊號)與「封住單 tick 的成本」(需要與失敗樣態
// 無關的預算)。兩邊都不成立,而且第一個還比它要解決的問題更嚴重:
//  (a) 早退把 attempted 截在很小的值 ⇒ 比例被推到接近 1.0 ⇒ 熔斷幾乎必然觸發 ⇒ 一列都不刪。
//      那些列的 last_idx 永不更新,而掃描是 ORDER BY expire_at ASC(確定性排序),下一個 tick
//      同一批又排最前、又早退、又熔斷 —— 自我複製的餓死迴圈,且三個放大機制讓它比直覺容易:
//      成功的列當場更新 last_idx ⇒ 下一輪走跳過路徑不進 attempted,失敗的列永不更新 ⇒ 每輪
//      必進,分母逐輪縮小、往觸發方向收斂;三個 continue 都不碰計數器 ⇒「連續」是對 attempted
//      子序列而非表中相鄰列,中間夾著的健康列只要這分鐘沒換站就打不斷失敗串;而 production/
//      sandbox token 並存(App Store 版與 Xcode 直裝版同時在用)那批 last_idx 恆為 -1、
//      idx>=0 恆不等於 -1 ⇒ 每個 tick 必然重入、必然再失敗,湊滿 10 個不是機率問題。
//      後果:死 token 清不掉,而且【排在它們後面的所有列每個 tick 都拿不到推播】——
//      卡片在鎖屏上靜止不動,正是本功能要解決的問題本身。
//  (b)「連續」會被成功打斷,而 sandbox/production 並存正是常態 ⇒「N 敗接 1 成功」的樣態下
//      連續計數永遠到不了門檻,宣稱的上界(10)根本不成立,最壞退回接近 limit(500)。
// 牆鐘預算一次解掉兩個:它與失敗樣態完全無關(上界成立),而且【不再因為失敗而提早中止】
// ⇒ attempted 保持有代表性 ⇒ 熔斷比例回到真實水準,(a) 的觸發鏈從根斷掉。
// 另一層保險:熔斷觸發現在只擋「刪列」,不再連坐「推播」——健康列在同一個 tick 照樣收到推播。
// 45 秒的取法:cron 週期 60 秒,留 15 秒餘裕給收尾的 D1 寫入與 tick 之間不重疊。
// 🔴 修復輪次5(把假設關掉):這個預算成立的前提是「Workers 的 Date.now() 會在 await fetch()
// 之後往前走」(runtime 為了緩解計時側通道,無 I/O 期間會凍住時鐘)。已在【真 workerd】實測:
// `node scripts/probe_workerd_clock.mjs` ⇒ 20 次 fetch 的 Date.now()-t0 嚴格遞增、每步約等於
// stub 的實際延遲。不是靠文件推斷——verify_la_push_loop.mjs 走 getPlatformProxy(在 Node 裡跑),
// Node 的時鐘本來就一直在走,這個假設在那支腳本裡結構性測不出來(比照 workerd 不收
// redirect:'error' 那次的教訓)。改動本預算機制前請重跑那支探針。
const LA_TICK_BUDGET_MS = 45000;
// 🔴 最終複審 A-I2:上面那個牆鐘預算只在【迴圈頂端】檢查,所以它不是上界——第 N 列在
// t=44.9s 通過檢查後進入 await fetch(),之後就再也不檢查了。Cloudflare 官方文件明寫
// 「There is no set time limit on individual subrequests」,APNs 那端一旦 stall(連線黑洞、
// 對端不回 FIN),這個 await 可以吊到 cron 的 15 分鐘牆鐘上限 ⇒ (a) 本 tick 其餘列全部不推;
// (b) 與下一分鐘的 tick 重疊,兩邊讀到同一個 last_idx ⇒ 重複推播(正是 LIMIT 想防的事情
// 從另一個門進來);(c) 摘要 log 在迴圈之後,外部完全看不出異常。
// 加上這個逾時之後,單 tick 的上界才真的是 45s + 一次 LA_APNS_TIMEOUT_MS。
const LA_APNS_TIMEOUT_MS = 5000;
// 寫法照同檔既有的 hazardMonitorWithTimeout(worker.js 前段),不自創:Promise.race + finally
// 清 timer。注意它【不會】中止底下那發 fetch(Workers 沒有便宜的取消語意),它保證的是
// 「laPushAll 這條迴圈不會被單一列吊住」——逾時的請求本身仍可能在背景完成,那沒有副作用
// (成功與否都只影響 D1 寫入,而我們已經放棄這一列,下一分鐘自然重試)。
function laFetchWithTimeout(url, init, timeoutMs = LA_APNS_TIMEOUT_MS) {
  let timer;
  return Promise.race([
    fetch(url, init),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('apns timeout')), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
}
// 🔴 最終複審 A-I1(熔斷器的第 4 個洞):死 token 的列【每個 tick 都會進 attempted】
// (推播失敗 ⇒ last_idx 不更新 ⇒ 下一 tick idx !== last_idx 恆成立 ⇒ 必然重入),而健康的列
// 只在「換站或誤點值變了」才進 attempted。於是「本輪嘗試的全都是死 token」這種 tick 是常態
// (表裡只有幾個 sandbox/已結束的 token、或凌晨只剩零星卡片)⇒ permFailCandidates.length
// === attempted 恆成立 ⇒ 全敗分支恆觸發 ⇒ 【該被清掉的死 token 永遠清不掉】,而且每分鐘噴
// 一則「懷疑是設定錯誤」的假告警,把真告警淹掉(告警不能只有一種形狀)。
// 修法:區分「設定錯誤」與「token 自然死亡」的正確訊號不是單 tick 的比例,是【同一個 token
// 連續失敗幾輪】——設定錯誤會在幾分鐘內被人修掉,死 token 不會自己活過來。熔斷仍然擋住
// 「這一輪才第一次失敗」的列(保護真的設定錯誤),但連續失敗 >= LA_FAIL_STREAK_MAX 輪的列
// 照刪。5 的取法:cron 每分鐘一次 ⇒ 5 分鐘;設定錯誤的修復窗口遠長於此的話,被刪掉的那些列
// 本來也已經沒有卡片可推了(APNs 對它們連續五分鐘回 Unregistered/BadDeviceToken)。
const LA_FAIL_STREAK_MAX = 5;
// 🔴 最終複審 A-I3(屬於政策取捨的旋鈕,刻意獨立成一顆具名常數以便一行改掉)
// 情境:traLive【整批】失效(TDX 掛掉/回 502)——不是「這台車沒有觀測資料」,是整輪台鐵列
// 都拿不到觀測。兩個選項在這個情境下直接衝突:
//   true (現況)＝退表定推算:卡片繼續前進,但站名從「觀測」偷偷變成「推算」,
//        正面違反硬性約束:站名只能取自觀測,不可由推算得出。
//        最壞可見後果:實際誤點 30 分的車,卡片照表定往前跳 ⇒「還沒到宜蘭卻顯示羅東」。
//   false      ＝凍住不動:站名停在最後一次觀測到的那一站,直到上游恢復。
//        代價是卡片在上游故障期間看起來「壞掉了」(但它顯示的是最後一個【真的觀測到】的事實),
//        且完全沒有「慢一兩分鐘」以外的錯誤資訊。
// 這一顆維持 true(＝不改變現行行為),但無論如何都已補上 (a) 整批失效的偵測與 (b) 一則
// 可診斷的 ERROR log ＋ 摘要 log 的 sentSched 計數,讓「這一分鐘的站名是猜的」變成可觀測量。
// 要改政策只需把這顆改成 false;消費點只有一處(下面 idx 的三元式)。
const LA_SCHED_FALLBACK_ON_UPSTREAM_DOWN = true;
// 🔴 最終複審 A-I3:tra-live 的觀測時刻距今超過這麼久,就當成「本輪沒有當下的觀測」。
// TDX 的 TrainLiveBoard 正常每 1–2 分鐘更新一次,300 秒(5 分鐘)是明顯異常而非抖動。
const LA_LIVE_STALE_SEC = 300;
// 🔴 上游整批失效時掛在卡片上的告知(文案已定稿,不要改寫)。做成【後端送字串】而不是
// 布林旗標,是為了日後改文案不必重出 App。ContentState 那一欄是 Optional:正常時送 null。
// 動態島展開區的短標寫死在 Widget 裡(空間太小塞不下這一句),兩邊刻意不共用同一份字串。
const LA_NOTICE_UPSTREAM_DOWN = '即時資料中斷，位置為預估。實際動態請查台鐵官網';
// 🔴 最終複審 B-I3:走完全程的收卡推播。內容用終點站那一格,event:'end' ＋ dismissal-date=now
// 讓 ActivityKit 立刻把鎖屏卡片收走(不送就會留到 8 小時 staleDate)。
// 任何失敗都只 log 不拋——呼叫端無論如何都要刪列,不可以因為推播失敗就把列留著永遠重試。
// ══════════ APNs 雙環境（sandbox / production）══════════
// 🔴 APNs 的兩個環境是【互相隔離】的:開發簽章的 build 拿到的是 sandbox token,
//    TestFlight／App Store 拿到的是 production token,拿錯環境去打一律 400 BadDeviceToken。
//    而同一張 la_bindings 會【同時】住著兩種來源的 token（我自己的實機直裝包 vs 商店版）,
//    所以「用一個環境變數切」在上架之後必然錯一邊——這正是 2026-08-08 卡住的地方:
//    APNS_HOST 指著 sandbox 讓實機測試活著,審查員與 TestFlight 測試者就一發都收不到。
//    做法:每個 token 記住它打得通的環境,未知就先打預設、被 BadDeviceToken 退回來再試另一邊,
//    成功就把答案寫進 la_bindings.apns_env ⇒ 每個 token 一生最多只多付一次請求。
const LA_APNS_PROD = 'api.push.apple.com';
const LA_APNS_SANDBOX = 'api.sandbox.push.apple.com';
// 環境未知時先打哪一邊。APNS_HOST 刻意保留成「預設先試」而不是「寫死只打這個」——
// 設著它也不會關掉退路,所以上架前【不必】為了正式環境去刪這顆 secret（刪了就回到
// production 優先,對商店版少付一次請求;不刪也只是每個新 token 多一次而已）。
function laApnsDefaultHost(env) {
  const h = String((env && env.APNS_HOST) || '').trim();
  return h || LA_APNS_PROD;
}
const laApnsOther = host => (host === LA_APNS_SANDBOX ? LA_APNS_PROD : LA_APNS_SANDBOX);
const laApnsEnvName = host => (host === LA_APNS_SANDBOX ? 'sandbox' : 'prod');
function laApnsHostOf(envName, env) {
  if (envName === 'sandbox') return LA_APNS_SANDBOX;
  if (envName === 'prod') return LA_APNS_PROD;
  return laApnsDefaultHost(env);          // null／未知／髒值都走預設,不要在這裡猜
}
// 送一發。回傳 { ok, status, reason, host, envName }——reason 已經在這裡解析完,
// 🔴 呼叫端【不可以】再對同一個 Response 呼叫 .json()（body 只能讀一次）。
async function laApnsOnce(env, jwt, token, body, host) {
  const res = await laFetchWithTimeout(`https://${host}/3/device/${token}`, {
    method: 'POST',
    headers: {
      authorization: 'bearer ' + jwt,
      'apns-topic': 'tw.railisland.app.push-type.liveactivity',
      'apns-push-type': 'liveactivity',
      // 5 不計入更新預算;不指定會是 10 且計入。唯一例外是帶 alert 的那一發(跟這趟第一次「可能接不上」,
      // 一次轉乘最多一發):要馬上亮螢幕,5 是「系統方便時才送」,會晚到失去提醒的意義。
      'apns-priority': body && body.aps && body.aps.alert ? '10' : '5',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  let reason = '';
  if (!res.ok) { try { reason = String((await res.json()).reason || ''); } catch (e) { /* body 非 JSON:reason 留空 */ } }
  return { ok: !!res.ok, status: res.status, reason, host, envName: laApnsEnvName(host) };
}
const LA_APNS_ENV_KNOWN = new Set(['prod', 'sandbox']);
async function laApnsSend(env, jwt, token, body, knownEnvName) {
  const first = laApnsHostOf(knownEnvName, env);
  const r1 = await laApnsOnce(env, jwt, token, body, first);
  // 🔴 只有 BadDeviceToken 值得換環境重試——那正是「這顆 token 是另一個環境發的」的訊號。
  //    其他 400（BadTopic…）、403（JWT 壞）、429、5xx 換個 host 也不會變好,重試只是把
  //    請求量翻倍,而且會讓熔斷的分母失真。
  if (!(r1.status === 400 && r1.reason === 'BadDeviceToken')) return { ...r1, retried: false };
  // 🔴 環境【已知】就不換邊:一顆 token 的環境由建置它的那顆 build 的 entitlement 決定,
  //    一輩子不會變,而這一欄只在推播【成功】之後才寫 ⇒ 寫進去的值是對的。所以已知環境還
  //    回 BadDeviceToken＝這顆 token 真的死了（App 移除、Activity 已結束），照既有的
  //    permFail 流程清掉才對。換邊重試只會:(a) 把每一列死 token 的成本永久翻倍——而死 token
  //    正是失敗集合裡的多數;(b) 讓牆鐘預算能服務的列數在失敗多的 tick 直接砍半,healthy 的
  //    列跟著被餓到。退路的成本因此被鎖死在「每顆 token 一生最多一次」。
  if (LA_APNS_ENV_KNOWN.has(knownEnvName)) return { ...r1, retried: false };
  const r2 = await laApnsOnce(env, jwt, token, body, laApnsOther(first));
  // 🔴 第二發只有【成功】才採信。兩邊都打不通時回報第一發的結果:否則「這顆 token 真的死了」
  //    會被記成第二個環境的錯,permFail 與熔斷的歸因整個偏掉（而且下一輪先試的環境會亂跳）。
  return r2.ok ? { ...r2, retried: true } : { ...r1, retried: true };
}

async function laPushEnd(env, jwt, row, stops, delaySec, now) {
  try {
    const last = stops[stops.length - 1], prev = stops.length > 1 ? stops[stops.length - 2] : null;
    const r = await laApnsSend(env, jwt, row.token, {
      aps: {
        timestamp: now, event: 'end', 'dismissal-date': now,
        'content-state': {
          nextStop: last.name,
          arrivalDate: laArrivalEpoch(last.at, delaySec, now),
          departedDate: prev ? (prev.dep != null ? prev.dep : prev.at) + delaySec : null,
          delaySec, terminus: last.name,
          // 收卡當下卡片馬上被系統收走,沒有告知的餘地;但欄位集合必須與 update 那發一致
          // (跨行程契約以「key 集合」為單位驗,見 verify_la_push_loop.mjs 的 CONTRACT_KEYS)。
          notice: null,
          // 同上:收卡沒有「停靠中」可言,但 key 必須在。
          stopping: false,
          prevStop: prev ? prev.name : null,
          trainNoOverride: null,
          kindOverride: null,
          sysOverride: null,
          colorOverride: null,
          transferWaiting: false,
          // 同上:收卡沒有車可畫、沒有下一段可言,但 key 集合仍須與 update 那發一致。
          tick: now,
          carModelOverride: null,
          plateLeft: null,
          plateRight: null,
          // 跟這趟的欄位:收卡沒有下一段可言,全 null,但 key 集合與 update 那發一致。
          ...laTripFields(null, null),
        },
      },
    }, row.apns_env);
    if (!r.ok) console.error(`[cron la-push] 收卡 end 推播非 2xx(仍照常刪列): status=${r.status} reason=${r.reason || '(無)'} env=${r.envName} token=${String(row.token).slice(0, 8)}…`);
    return r.ok;
  } catch (e) {
    console.error(`[cron la-push] 收卡 end 推播失敗(仍照常刪列)token=${String(row.token).slice(0, 8)}… :`, String((e && e.message) || e));
    return false;
  }
}
// half(選填):waitCardHalfMinute 的第二輪(同一次 cron 執行內 +30 秒),只挪動【行駛中】的車。
// 比照 metroWaitPushAll/traWaitPushAll 的 half 參數——同一支函式重跑一次,不是另開一條迴圈。
async function laPushAll(env, ctx, baseUrl, half = null) {
  const tag = half ? 'la-push 半分鐘' : 'la-push';
  if (!env.APNS_KEY_P8 || !env.DELAY_DB) {
    // 🔴 修復輪次2(無聲失敗 a):未設定就整支不動,舊版零 log——tick 摘要 log 在這條
    // early return 之後,cron 照樣顯示成功,金鑰忘記設定或設錯 binding 名稱時完全看不出來。
    console.error(`[cron ${tag}] APNS_KEY_P8 或 DELAY_DB 未設定,cron 本輪整支跳過`);
    return { sent: 0, dropped: 0, heldBack: 0, handoff: null };   // 🔴 修復輪次3(nit):補 heldBack,回傳形狀與主路徑一致
  }
  const tickStartMs = Date.now();   // 🔴 修復輪次4:牆鐘預算的起點,含 D1 與 traLive 的時間
  const now = Math.floor(tickStartMs / 1000);
  const deadlineMs = half ? half.deadlineMs : tickStartMs + LA_TICK_BUDGET_MS;
  // 半分鐘那一輪不清過期列:每分鐘一次就夠,比照 metroWaitPushAll。
  if (!half) await env.DELAY_DB.prepare('DELETE FROM la_bindings WHERE expire_at < ?').bind(now).run();
  // 🔴 修復輪次1(Important 5):LIMIT 防 tick 重疊——每列至少 2 個 subrequest、序列往返
  // APNs 每發約 100ms,約 600 列就會超過 cron 的 60 秒週期,tick 重疊會讓兩個 tick 讀到同一個
  // last_idx 而重複推播。多要 1 筆用來判斷是否被截斷,截斷必須 log(本專案鐵則:沒有無聲的上限)。
  // 🔴 修復輪次2(無聲失敗 b):LA_ROW_LIMIT 設了但解不出合法正數時,舊版 Number('abc')||500
  // 靜默退回 500,設錯值零訊號。只在「有設但解不出來」時才 log——沒設本來就該用預設值,
  // 那不是錯誤。
  const limitRaw = env.LA_ROW_LIMIT;
  const limitParsed = Number(limitRaw);
  let limit = 500;
  if (limitRaw !== undefined) {
    if (Number.isFinite(limitParsed) && limitParsed > 0) limit = limitParsed;
    else console.error(`[cron la-push] LA_ROW_LIMIT="${limitRaw}" 不是合法正數,退回預設值 500`);
  }
  // 🔴 修復輪次2(無聲失敗 c):原本 SELECT 無 ORDER BY,每個 tick 被截掉的都是同一批尾端列,
  // 那些卡片會凍到自己 expire_at 到期才被上面那行 DELETE 收掉——log 卻寫「留到下一分鐘」,
  // 名實不符。改成 ORDER BY expire_at ASC:最快到期的列永遠排最前面、永遠不會被【LIMIT】
  // 截掉;犧牲的是最新綁定的列(expire_at 最晚,排最後)——它們最多是「這一輪還沒拿到第一次
  // 推播」,佇列位置只會隨其他列到期/收卡而往前進,不會像舊版那樣被同一批永遠卡在尾端。
  // 🔴 修復輪次5(限定範圍):上一句的「永遠不會被截斷」只管【LIMIT 截斷這一層】。輪次4 之後
  // 還有第二層截斷——牆鐘預算(見下方 rotate 與 LA_TICK_BUDGET_MS),而旋轉偏移會讓 index 0
  // 在預算被吃滿時連續數十個 tick 排在服務窗外。實務上要約 450 個 attempted 才會踩到,
  // 但這句話本身不再對「會不會被服務到」成立,只對「會不會進候選集合」成立。
  const rs = await env.DELAY_DB.prepare('SELECT * FROM la_bindings ORDER BY expire_at ASC LIMIT ?').bind(limit + 1).all();
  let rows = rs.results || [];
  if (rows.length > limit) {
    console.error(`[cron la-push] 列數觸頂:本輪 ${rows.length}>${limit},已依到期時間排序只處理最快到期的前 ${limit} 列,較新的 ${rows.length - limit} 列本輪未推播(持續觸頂會延後,不保證下一輪一定處理到)`);
    rows = rows.slice(0, limit);
  }
  if (!rows.length) return { sent: 0, dropped: 0, heldBack: 0, handoff: null };   // 🔴 修復輪次3(nit):同上
  // 🔴 修復輪次4:牆鐘預算若被吃滿,被截掉的仍會是固定的那批尾端列(rows 已依 expire_at
  // 確定性排序)。用時鐘導出的偏移旋轉【已取回的陣列】,讓每個 tick 從不同位置開始服務。
  // 刻意不動 SQL:ORDER BY expire_at ASC LIMIT 決定「哪些列是候選」的保證(輪次2)必須原封
  // 不動,旋轉只決定「這一 tick 先服務候選中的哪幾個」。cron 每分鐘一次 ⇒ 偏移每輪 +1,
  // 把「尾端結構性永遠拿不到服務」換成「最多等 rows.length 輪」。預算沒被吃滿時每列都會
  // 處理到,順序不影響任何結果。
  const rotate = rows.length > 1 ? Math.floor(now / 60) % rows.length : 0;
  if (rotate) rows = rows.slice(rotate).concat(rows.slice(0, rotate));

  // 台鐵即時:整批共用一次。_src=cron 讓 traLive 知道這不是真人前景使用,不計入用量分析
  // (修復輪次1 Important 6——定義處在 traLive 本體,見該函式開頭註解)。
  // 🔴 最終複審 A-I3:traLive 故障時【不會拋例外】——它自己 catch 之後回 jsonRes({error}, 502),
  // 所以下面那個 catch 根本不會執行,j.trains 是 undefined、live 停在 {},一則 log 都沒有,
  // 而所有台鐵列靜默改走表定推算。要先把「上游整批失效」與「這台車沒有觀測資料」分開,
  // 才有辦法談政策(見 LA_SCHED_FALLBACK_ON_UPSTREAM_DOWN)。
  let live = {}, liveDown = false, liveAgeSec = null;
  // 半分鐘那一輪:零額外上游呼叫,原樣吃第一輪交下來的 live/liveDown——不拿新的 now 重判
  // 新鮮度(跟車卡進站軌道契約點 2:用新 now 重判會把「30 秒後看起來更舊」誤判成剛斷線)。
  if (half) {
    live = half.live; liveDown = half.liveDown; liveAgeSec = half.liveAgeSec;
  } else if (rows.some(r => {
    const j = laJourneyRead(r.journey_state);
    // 跟這趟:下一段是台鐵時也要拿,換段那一分鐘才有接續車的觀測(同單次交棒的 target)。
    return r.sys === 'tra_sched' || j?.target?.sys === 'tra_sched' || (j?.mode === 'trip' && j.legs?.[0]?.sys === 'tra_sched');
  })) {
    try {
      const r = await traLive(new Request(baseUrl + '/api/tra-live?_src=cron'), env, ctx);
      const j = await r.json();
      if (!r.ok || !Array.isArray(j && j.trains)) {
        liveDown = true;
        console.error(`[cron la-push] tra-live 不可用(status=${r.status}),本輪台鐵列拿不到任何觀測資料,站名將退回表定推算`);
      } else {
        for (const t of j.trains) live[String(t.no)] = t;
        // 🔴 最終複審 A-I3(第二層,查證後才發現的):traLive 上游失敗時【不會】回 502——它有
        // 「上游失敗但沿用舊快取」的退路,回的是 200 ＋一份【舊的】TrainLiveBoards(worker.js
        // 的 catch 分支:`if (mem) return jsonRes(mem, 200, …)`)。所以只看 status 抓不到整批
        // 失效,唯一分得出來的訊號是資料本身的觀測時刻(mem.at ＝ TDX 的 UpdateTime)。
        // 超過門檻就當成「本輪沒有當下的觀測」——站名會從觀測靜默變成推算,那正是要偵測的事。
        const obsMs = j.at ? Date.parse(j.at) : NaN;
        liveAgeSec = Number.isFinite(obsMs) ? Math.round(now - obsMs / 1000) : null;
        if (liveAgeSec === null || liveAgeSec > LA_LIVE_STALE_SEC) {
          liveDown = true;
          console.error(`[cron la-push] tra-live 資料過舊(觀測時刻距今 ${liveAgeSec === null ? '(無法解析)' : liveAgeSec + ' 秒'},門檻 ${LA_LIVE_STALE_SEC} 秒)——上游很可能整批失效而由舊快取頂著,本輪台鐵列的站名不是當下的觀測`);
        }
      }
    } catch (e) {
      liveDown = true;
      console.error('[cron la-push] tra-live 呼叫拋出例外,本輪台鐵列拿不到任何觀測資料:', (e && e.stack) || String(e));
    }
  }
  // 跟這趟 P4:這一輪有跟這趟的列才讀一次最新的 AI 營運整理(整輪共用,不每列打 D1);半分鐘那一輪吃第一輪交下來的。
  let railSystems = null;
  if (half) railSystems = half.railSystems || null;
  else if (rows.some(r => laJourneyRead(r.journey_state)?.mode === 'trip')) railSystems = await laRailSystems(env, baseUrl, tickStartMs);

  const jwt = await laJwt(env);
  let sent = 0, dropped = 0;
  // 🔴 最終複審 A-I3(第 2 件事):觀測驅動與表定驅動的推播在舊 log 上一字不差,營運端拿不到
  // 「這一分鐘有幾張卡的站名是猜的」這個訊號。拆成兩個計數進摘要 log,讓表定推算佔比可觀測。
  let sentObs = 0, sentSched = 0;
  // 走了 APNs 雙環境退路的列數。穩定狀態下應該趨近 0（每顆 token 只在第一次付一次）——
  // 持續居高不下＝有列的 apns_env 一直寫不回去（例如那一發成功後 UPDATE 失敗），值得查。
  let apnsRetried = 0;
  // 🔴 修復輪次2(批次熔斷):不在迴圈內立刻刪列,先收集候選 token,等整批掃完才決定要不要
  // 真的刪——熔斷需要看過「這個 tick 到底有多少列同時觸發永久失敗」才能判斷,迴圈跑到一半
  // 沒有這個全局資訊。
  const permFailCandidates = [];
  // 🔴 修復輪次3(C-1,獨立 re-review 輪次2 之後的新問題):熔斷比例的分母不能是 rows.length
  // (本輪從 D1 掃到的列數)——「idx 與 delaySec 都沒變就不推」是主要路徑,真正打 APNs 的
  // 只是少數(視車種可能只有一成到兩成五)。分母用 rows.length 會讓熔斷在它唯一要防的情境
  // (host/topic 打錯,真的打了的列全部失敗)算出遠低於真實比例的數字而不觸發——例如 500 列
  // 裡只有 20 列真的推,20 列全部失敗,rows.length 分母只算出 4%,永遠到不了 50% 門檻,
  // 熔斷形同虛設。attempted 只算「真的送出過 APNs 請求」的列數,才是正確的分母。
  let attempted = 0;
  // 半分鐘那一輪只值得為【至少有一列行駛中】的 tick 開——沒有車在跑,第二輪整個不跑
  // (交給呼叫端的 waitCardHalfMinute:handoff=null ⇒ 不睡那 30 秒、不查第二次)。
  let anyRunning = false;
  // 🔴 修復輪次4(取代輪次3 的 consecutiveFails):見函式開頭 LA_TICK_BUDGET_MS 註解。
  let budgetExhausted = false, notReached = 0;
  for (let ri = 0; ri < rows.length; ri++) {
    // 🔴 修復輪次4:唯一的 break。放在迴圈頂端(不是失敗分支裡)是這個修法的重點——
    // 中止的條件只跟時間有關,與這一輪失敗了幾列、怎麼分布完全無關。半分鐘那一輪用
    // half.deadlineMs(絕對時刻,對齊 waitCardHalfMinute),第一輪用自己的牆鐘預算。
    if (Date.now() > deadlineMs) { budgetExhausted = true; notReached = rows.length - ri; break; }
    const row = rows[ri];
    // 🔴 修復輪次1(Important 2):單列例外不得拖垮整批。fetch() 對 APNs 網路層 reject、
    // 壞掉的 row.stops 都可能在這裡拋出——沒有這層防護,第 N 列一炸,N+1..最後全部本分鐘
    // 不更新。這一列沒算 sent 也沒算 dropped,下一分鐘自然重試。
    try {
      // 🔴 修復輪次1(Important 1):at 可能因為舊資料或字串型 bind payload 而是字串——
      // "1800000000" + 數字會做字串串接(結果變成天文數字的年份),且 laSchedIdx 內部
      // stops[i].at+delaySec>nowSec 的比較恆真 ⇒ idx 卡死不動。在唯一的讀取點轉型一次,
      // 下游(laSchedIdx、內容組裝)全部拿到乾淨數字,不必逐處補 Number()。
      // dep(表定發車,跟車卡進站軌道契約)同一發轉型;舊 binding 沒有這欄就維持 undefined,
      // laSchedIdx/laSchedStopping 內部退回 at,語意與改版前逐字相同。
      let stops = JSON.parse(row.stops).map(s => ({ ...s, at: Number(s.at), dep: s.dep != null ? Number(s.dep) : undefined }));
      let staMap = JSON.parse(row.sta_map), stopCodes = JSON.parse(row.stop_codes);
      let activeSys = row.sys, activeTrainNo = row.train_no;
      let t = activeSys === 'tra_sched' ? live[String(activeTrainNo)] : null;
      // 誤點:拿得到就用,拿不到沿用最後已知值(不歸零——歸零會讓卡片跳)
      // 🔴 最終複審 B-Minor:Math.round 不可省。delaySec 是 ContentState 裡【唯一的非 Optional
      // 數值欄】,Swift 的 Int 解不了小數 ⇒ 餵一個小數進去會讓【整包 content-state 解碼失敗】
      // (實測:`Number 180.5 is not representable in Swift`),不是那一欄變 nil,是整張卡不更新。
      // TDX 的 DelayTime 目前是整數分,但這條契約不該靠上游的型別自律。
      let delaySec = t ? Math.round((Number(t.delay) || 0) * 60) : row.last_delay;
      // 有觀測就用觀測(承重牆 1);沒有(支線 92 站缺口、高鐵)就走表定退路,卡片【仍然前進】。
      // 🔴 最終複審 A-I3:唯一的例外是「上游【整批】失效」——那不是「這台車沒有觀測資料」,
      // 政策旋鈕見 LA_SCHED_FALLBACK_ON_UPSTREAM_DOWN(這是它唯一的消費點)。
      // 🔴 工項 A(2026-08-08)實作時查出的漏洞:liveDown 為真【不代表 t 是 undefined】。
      // traLive 上游掛掉時走「沿用舊快取」退路回 200 ＋ 一份【舊的】看板,那份看板裡照樣有
      // 這台車 ⇒ t 是 truthy ⇒ 舊碼走 laNextIdx、拿【舊觀測】算出與 last_idx 相同的索引
      // ⇒「沒變就不推」⇒ 卡片整段斷線期間【凍住】,正面違反斷線期間卡片仍須前進的規則,
      // 而且 LA_SCHED_FALLBACK_ON_UPSTREAM_DOWN=true 這顆旋鈕在真實斷線形態下根本沒被走到。
      // (既有的 P34 照不到,是因為它的舊快取裡剛好沒有那台車 ⇒ t 為 undefined。)
      // useObs 就是「這一列這一輪到底能不能用觀測」的唯一判準,索引與 obs/sched 計數共用它。
      let schedFallbackBlocked = liveDown && activeSys === 'tra_sched' && !LA_SCHED_FALLBACK_ON_UPSTREAM_DOWN;
      let useObs = !!t && !liveDown;
      let idx = useObs ? laNextIdx(String(t.sta), Number(t.status), staMap, stopCodes, row.last_idx, row.last_obs_idx)
                    : schedFallbackBlocked ? row.last_idx      // 凍住:與 last_idx 相同 ⇒ 走下面的「沒變就不推」
                    : laSchedIdx(stops, delaySec, now, row.last_idx);
      // 🔴 複審 I-1:「這一輪有新鮮的看板」(useObs)不等於「這一發真的解出索引」。
      // 站碼不在 staMap／stopCodes 裡時(通過站漏編、支線觀測缺口、終點之後)laNextIdx 回的是
      // last_idx——那可能是斷線期間【表定推過頭】的值。只看 useObs 就把它寫進 last_obs_idx,
      // 地板被毒化 ⇒ 之後真觀測再也拉不回來 ⇒ 工項 B 對這一趟永久失效。
      // 地板只准由「真的解出來的觀測」推進;寫回的仍是 idx(＝max(觀測, 舊地板)),不是原始觀測值
      // ——地板本身必須單調不減,否則就等於把閘門拆了。
      let obsResolved = useObs && laObsIdx(String(t.sta), Number(t.status), staMap, stopCodes) != null;
      // 這一輪的站名是不是【推算】出來的?只有「上游整批失效而政策要求繼續前進」才算——
      // 支線缺觀測、高鐵無即時資料同樣走表定,但那不是「即時資料中斷」,掛這句話是說謊。
      // 與 schedFallbackBlocked 綁在同一組運算式,政策旋鈕改成 false(凍住)時這句話會自動消失。
      let notice = (liveDown && activeSys === 'tra_sched' && !schedFallbackBlocked) ? LA_NOTICE_UPSTREAM_DOWN : null;
      // 🔴 停靠中:TDX 說車【在站上】(status 1),而且那一站就是卡片現在顯示的這一站。
      // 只認 1 不認 0:0 是「進站中」,車還在動,月台顯示器那時也還沒翻成停靠。
      // 必須比對 own === idx 而不是只看 status——單調閘門可能把 idx 抬到觀測站之後
      // (表定推過頭的回收窗),那時車雖然在某站上,卻不是卡片正在顯示的那一站,
      // 標成停靠中就是「顯示一件沒發生在這張卡上的事」。
      // 高鐵／支線 useObs 恆假 ⇒ 恆 false ⇒ 下面判定式那一項恆等,不會讓它們每分鐘重推。
      // 沒有觀測時(高鐵一律、台鐵支線缺口):跟車卡進站軌道契約的 Y 語意——用同一組
      // dep/at 判「已到、未開」,與 laSchedIdx 判「過了沒」是同一個約定(見該函式註解)。
      // schedFallbackBlocked(上游整批失效且政策要求凍住)時 idx 沒有真的在推進,不算停靠中。
      let stopping = useObs
        ? !!(Number(t.status) === 1 && stopCodes.indexOf(String(t.sta)) === idx)
        : (!schedFallbackBlocked && laSchedStopping(stops, delaySec, now, idx));
      const journey = laJourneyRead(row.journey_state);
      let identity = journey && journey.phase === 'active' ? journey.target : null;
      let handoffTransition = false;
      // 跟這趟(P3):journey_state 是 mode:'trip' 的多段行程。cur＝已經交棒過去的這一段(第一段沒有 cur,
      // 用這一列自己的身分)。tripState＝這一發之後要寫回的狀態(換段時是 laTripAdvance 的結果);
      // tripVerdict＝這一段接下一段的判斷(laTripVerdict;沒有下一段＝null)。一般跟車兩者都是 null。
      const trip = journey && journey.mode === 'trip' ? journey : null;
      let tripState = trip, tripVerdict = null;
      if (trip) identity = trip.cur || null;
      if (journey && journey.phase === 'planned') {
        const rawObs = useObs ? laObsIdx(String(t.sta), Number(t.status), staMap, stopCodes) : null;
        const sourceCode = String(journey.sourceCode || '');
        const atTransfer = useObs && sourceCode && String(t.sta) === sourceCode
          && (Number(t.status) === 1 || Number(t.status) === 2);
        const passedTransfer = useObs && rawObs != null && rawObs > Number(journey.sourceIndex);
        // 台鐵優先等真實到站；即使這一輪剛好沒有該車觀測，也保留三分鐘讓下一輪追上。
        // 高鐵沒有逐車觀測，才在表定＋目前誤點時刻直接接手。寬限過後仍切換，避免永久卡住。
        const dueByClock = now >= Number(journey.sourceAt) + delaySec + (activeSys === 'tra_sched' ? 180 : 0);
        if (atTransfer || passedTransfer || dueByClock) {
          identity = journey.target;
          handoffTransition = true;
        }
      } else if (trip) {
        // 到下車站的判斷照單次交棒(上面那段),比的是這一段的 endCode／endIndex／endAt。
        // idx 跑出站表也算到了:中間各段的站表到下車站為止,不能讓下面「走完全程」把整趟收掉。
        const endIndex = Number(trip.endIndex), endCode = String(trip.endCode || '');
        const rawObs = useObs ? laObsIdx(String(t.sta), Number(t.status), staMap, stopCodes) : null;
        const atEnd = useObs && endCode && String(t.sta) === endCode
          && (Number(t.status) === 1 || Number(t.status) === 2);
        const passedEnd = useObs && rawObs != null && rawObs > endIndex;
        const dueByClock = now >= Number(trip.endAt) + delaySec + (activeSys === 'tra_sched' ? 180 : 0);
        if (atEnd || passedEnd || dueByClock || idx >= stops.length) {
          if (!trip.legs.length) {                          // 最後一段到了下車站 → 收卡
            if (half) continue;                             // 半分鐘那一輪不收卡(同下面「走完全程」)
            // 第一段的站表可能比下車站長(整台車的停靠站):收卡那發的 nextStop／terminus 用下車站。
            await laPushEnd(env, jwt, row, stops.slice(0, endIndex + 1), delaySec, now);
            await env.DELAY_DB.prepare('DELETE FROM la_bindings WHERE token=?').bind(row.token).run();
            continue;
          }
          // 預估到站已晚過接續的界線(規劃器從轉乘站重查也排不上)而且有趕得上的改搭 ⇒ 換成改搭,
          // missed 記被換掉的那班;否則照原本的下一段交棒(偏緊或裕度剛好負一點只提醒,跑一下可能還趕得上)。
          const v = laTripVerdict(trip, delaySec);
          tripState = v && v.ready > Number(v.conn.latest) && v.pick >= 0
            ? laTripAdvance(trip, v.rebook.legs, { sys: v.conn.sys, no: v.conn.no, kind: v.conn.kind })
            : laTripAdvance(trip, trip.legs, null);
          identity = tripState.cur;
          handoffTransition = true;
        }
      }
      // 換車(單次交棒或跟這趟換段):站表、觀測、誤點、站序都換成接續那班自己的,站序地板從 -1 重來。
      if (handoffTransition) {
        activeSys = String(identity.sys || ''); activeTrainNo = String(identity.trainNo || '');
        stops = (identity.stops || []).map(s => ({ ...s, at: Number(s.at), dep: s.dep != null ? Number(s.dep) : undefined }));
        staMap = identity.staMap || {}; stopCodes = identity.stopCodes || [];
        t = activeSys === 'tra_sched' ? live[activeTrainNo] : null;
        delaySec = t ? Math.round((Number(t.delay) || 0) * 60) : 0;
        schedFallbackBlocked = liveDown && activeSys === 'tra_sched' && !LA_SCHED_FALLBACK_ON_UPSTREAM_DOWN;
        useObs = !!t && !liveDown;
        idx = useObs ? laNextIdx(String(t.sta), Number(t.status), staMap, stopCodes, -1, -1)
          : schedFallbackBlocked ? -1 : laSchedIdx(stops, delaySec, now, -1);
        obsResolved = useObs && laObsIdx(String(t.sta), Number(t.status), staMap, stopCodes) != null;
        notice = (liveDown && activeSys === 'tra_sched' && !schedFallbackBlocked) ? LA_NOTICE_UPSTREAM_DOWN : null;
        stopping = useObs
          ? !!(Number(t.status) === 1 && stopCodes.indexOf(String(t.sta)) === idx)
          : (!schedFallbackBlocked && laSchedStopping(stops, delaySec, now, idx));
      }
      // 跟這趟:現在這一段(換段後就是新的那一段)接下一段的判斷,用這一發的誤點。
      if (trip) tripVerdict = laTripVerdict(tripState, delaySec);
      const transferWaiting = !!(identity && idx === 0 && now < Number(identity.waitUntil));
      if (transferWaiting) stopping = false;
      if (idx >= stops.length) {                            // 走完全程 → 收卡
        // 半分鐘那一輪不收卡(留給每分鐘那一輪,最多晚 30 秒,比照 metroWaitPushAll)。
        if (half) continue;
        // 🔴 最終複審 B-I3:舊碼只 DELETE 不送 end ⇒ 鎖屏卡片會留到 RailLiveActivityPlugin
        // 設的 8 小時 staleDate,使用者得自己滑掉。「背景跑到終點」是主線情境不是邊角:
        // App 不在前景時,前端那條「laPayload 回 null ⇒ laStop 收卡」根本沒機會執行。
        // 送 end + dismissal-date 讓系統立刻收走。失敗也照樣刪列(冪等)——不可以因為推播
        // 失敗就把列留著永遠重試,那會變成另一個每分鐘重推的來源。
        await laPushEnd(env, jwt, row, stops, delaySec, now);
        await env.DELAY_DB.prepare('DELETE FROM la_bindings WHERE token=?').bind(row.token).run();
        continue;
      }
      // 🔴 idx < 0 是「剛 bind、TDX 還沒回報過這台車」,不是走完了。
      //    把它併進上面那條會讓新卡在第一分鐘就被刪掉——不推也不收卡,下一分鐘再說。
      if (idx < 0) continue;
      // 跟這趟 P4:現在這段(換段後就是新的那一段)＋後面各段對這一輪的 AI 營運整理(railSystems,整輪共用)。
      const impactFields = trip && railSystems
        ? laTripImpactNow(tripState, activeSys, activeTrainNo, identity ? identity.kind : (trip ? trip.kind : null), stops, idx, railSystems, now)
        : LA_IMPACT_NULL;
      // st/prev/arrivalDate 提前算(半分鐘那一輪的「running」判準要用到,兩輪共用同一份)。
      const st = stops[idx];
      const prev = idx > 0 ? stops[idx - 1] : null;
      const arrivalDate = laArrivalEpoch(st.at, delaySec, now);
      // 🔴 跟車卡進站軌道契約點 3:「行駛中」的定義——停靠中為假、有上一站可畫進度條左端、
      // 到站時刻還沒過去(不然沒有可插補的區間)、不在轉乘等候窗。這批列每分鐘都推,
      // 半分鐘那一輪只服務它們(只挪車,不管內容變了沒)。
      const running = !stopping && !!prev && arrivalDate != null && !transferWaiting;
      if (running) anyRunning = true;
      // 🔴 跟車卡進站軌道契約訂正(2026-09-23):carModelOverride 永遠送【目前這台車】的車型,
      // 不是只有交棒才送——iOS 的 Attributes.carModel 只在開卡當下寫入、之後不能改,背景推播
      // 若送 null 會把 App 前景已經畫好的車圖蓋掉(推播一到版面就跳回舊的)。交棒生效(identity
      // 非空)用接續車 identity.carModel;沒有交棒就是這個 binding 自己的 journey.carModel
      // (laBind 存進 journey_state 的那顆);兩者都沒有(舊 binding／還沒解出車型)才是 null。
      // 跟這趟換過段(identity＝cur)就只看這一段自己的 carModel:頂層那顆是第一段的車,
      // 沿用會把第一班的車畫在第二段上(改搭的各段 carModel 是 null,退回沒有車型的畫法)。
      const carModelOverride = identity && identity.carModel != null ? String(identity.carModel)
        : (journey && journey.carModel != null && !(trip && identity) ? String(journey.carModel) : null);
      const body = {
        aps: {
          timestamp: now, event: 'update',
          // 🔴 這一份內容的保鮮期(＝到站再過 150 秒)。沒有它的話,零推播的那一段
          //    鎖屏卡會停在「0 秒／行駛中」——視圖端的過期判斷要【重繪】才會被算到一次,
          //    而零推播正好就是不會重繪;staleDate 到期是那時唯一還會發生的重繪。
          //    每一發都要帶:content 是整包取代,少送一次就把保鮮期清掉了(同 metroWaitPushAll)。
          'stale-date': Math.round(laStaleDate(arrivalDate, now)),
          'content-state': {
            nextStop: st.name,
            // st.at 已是絕對 epoch(前端換算好),後端零時區運算。
            // 🔴 修復輪次1(資料契約變更):送 epoch 秒數字,不送 ISO 字串——Swift 端
            // JSONDecoder 預設 dateDecodingStrategy 是 .deferredToDate,委派給 Date 自己的
            // Decodable,解的是 timeIntervalSinceReferenceDate(2001 起算),不是 ISO 8601。
            // 送字串會在裝置端解碼失敗(NSCocoaErrorDomain 4864)且伺服器端完全看不到。
            // 到站時刻已過 ⇒ laArrivalEpoch 回 null,卡片只剩站名不畫假倒數。
            arrivalDate,
            // 🔴 跟車卡進站軌道契約點 2:上一站的【發車】不是抵達——前景 laPayload 已經是這樣算,
            // 這裡改成同一個約定(dep ?? at),兩邊才不會在同一段行駛期間畫出不同的進度。
            departedDate: prev ? (prev.dep != null ? prev.dep : prev.at) + delaySec : null,
            delaySec, terminus: stops[stops.length - 1].name,
            // 🔴 工項 A:上游整批失效時老實說「這個位置是推估的」。Swift 端是 Optional String,
            // 正常時送 null(不是省略這個 key——欄位集合是跨行程契約的一部分)。
            notice,
            // 停靠中,以及進度條左端的上一站。兩者在 Swift 端都是 Optional,
            // 但一律送(含 null)——欄位集合是跨行程契約的一部分,不可省略 key。
            stopping,
            prevStop: prev ? prev.name : null,
            // ActivityAttributes 建立後不可變；跨車交棒後以 Optional ContentState 覆寫車次身分。
            // 一般單段跟車一律送 null，新舊 App 都會自然沿用原 attributes。
            trainNoOverride: identity ? String(identity.trainNo || '') : null,
            kindOverride: identity ? String(identity.kind || '') : null,
            sysOverride: identity ? String(identity.sys || '') : null,
            colorOverride: identity ? String(identity.color || '') : null,
            transferWaiting,
            // 🔴 跟車卡進站軌道契約點 4:iOS 用這一發送出的 epoch 秒(不是 Date())在
            // departedDate/arrivalDate 之間插補車的位置,鎖屏卡片的圖才會持續在兩站之間移動,
            // 不必等每一發推播才挪一格。
            tick: now,
            carModelOverride,
            // 目前這一站站牌的左右鄰站(來自 bind 時算好、跟著 stops[] 存的 pl/pr);沒有就 null。
            plateLeft: st.pl != null ? String(st.pl) : null,
            plateRight: st.pr != null ? String(st.pr) : null,
            // 跟這趟:第 n／N 段、下一個接續接不接得上、改搭、被換掉的那班、受不受公告影響(laTripFields)。
            // 一般跟車一律送 null(不省略 key——欄位集合是跨行程契約,App 端是 Optional)。
            ...laTripFields(tripState, tripVerdict, impactFields),
          },
        },
      };
      // 跟這趟:接續判斷(含挑到第幾個改搭、有沒有自動改搭過)與公告五欄跟上一發不同就要推;一般跟車恆為 null ⇒ 這一項恆等。
      const lastConn = row.last_conn == null ? null : String(row.last_conn);
      const impactRung = laTripImpactRung(lastConn);
      let connKey = trip ? laTripConnKey(tripState, tripVerdict, impactFields, impactRung || impactFields.impact === 'hit') : null;
      // 第一次翻成「可能接不上」的那一發亮一次螢幕,之後同樣是 miss 只更新卡片(last_conn 記著上一發)。
      // 半分鐘那一輪不帶:那一輪不寫 last_conn,帶了會讓同一次判斷響兩次。
      if (!half && connKey && connKey.startsWith('miss') && !(lastConn && lastConn.startsWith('miss'))) {
        body.aps.alert = {
          title: { 'loc-key': '這趟可能接不上' },
          body: { 'loc-key': tripVerdict && tripVerdict.rebook ? '鎖屏卡上有改搭建議' : '請留意轉乘時間' },
          sound: 'default',
        };
      } else if (!half && impactFields.impact === 'hit' && !impactRung) {
        // P4:這次綁定第一次判成受影響亮一次(可能受影響不亮)。跟「可能接不上」同一發時讓給它,
        // 但 connKey 照樣記 H ⇒ 下一發也不補響。
        body.aps.alert = {
          title: { 'loc-key': '這趟受營運公告影響' },
          body: { 'loc-key': '鎖屏卡上有公告重點' },
          sound: 'default',
        };
      }
      // 整段提醒(第二棒 B 節):排在接不上、受影響之後——同一發只帶一個 alert,被擠掉的這一發不記 R,下一輪還沒到站就補送。
      // 半分鐘那一輪不帶(不寫 last_conn,同上)。記 R 才會讓 connKey 跟上一發不同 ⇒ 下面「沒變就不推」不會把它吃掉。
      if (trip) {
        const rungLeg = laTripRemindRungLeg(lastConn);
        const remind = !half && !body.aps.alert ? laTripRemindAlert(tripState, tripVerdict, stops, delaySec, now, rungLeg) : null;
        if (remind) body.aps.alert = remind;
        const remindLeg = remind || rungLeg === Number(tripState.legIndex) ? Number(tripState.legIndex) : null;
        if (remindLeg != null) connKey = laTripConnKey(tripState, tripVerdict, impactFields, impactRung || impactFields.impact === 'hit', remindLeg);
      }
      // 半分鐘那一輪(waitCardHalfMinute 的第二輪):只服務【行駛中】的列,單純把車往前挪一格
      // (tick 换成這一輪的 now,其餘內容維持與第一輪同一次判定的結果)——不收卡、不記
      // fail_streak、不處理交棒的 D1 寫入(那件事留給下一次第一輪,避免半套交棒狀態)。
      if (half) {
        if (!running || handoffTransition) continue;
        attempted++;
        const r = await laApnsSend(env, jwt, row.token, body, row.apns_env);
        if (r.retried) apnsRetried++;
        if (r.ok) { sent++; continue; }
        console.error(`[cron ${tag}] APNs 非 2xx(不記失敗次數,留給每分鐘那一輪): status=${r.status} reason=${r.reason || '(無法解析)'} env=${r.envName} token=${String(row.token).slice(0, 8)}…`);
        continue;
      }
      // 🔴 複審 C-1:告知的【出現與消失】本身就是卡片內容的變化,必須進這條判定式,而且要有
      // 一個欄位記住「上一次送出去的那張卡有沒有掛告知」。缺了它:上游恢復的那一輪,若真觀測
      // 恰好等於表定猜的那一站、誤點又沒變(準點車全程 delay=0 ⇒ 常態),就零推播,卡片會
      // 繼續宣稱「即時資料中斷…請查台鐵官網」直到列車真的換站(自強號跨站可達 20–40 分)。
      // 同一條也修好對稱的另一半:斷線【開始】時告知不會遲到一個站間才出現。
      // 🔴 為什麼不會讓高鐵／支線每分鐘重推:noticeFlag 對它們恆為 0,而 last_notice 的預設也是
      // 0 ⇒ 這一項恆等、判定式退化成原本的兩項。刻意【不】用 last_obs_idx !== last_idx 之類的
      // 代理旗標——那對高鐵／支線恆真(它們的 last_obs_idx 永遠停在 -1),會變成每分鐘重推。
      // 🔴 存布林不存字串:目前只有一句告知,布林能忠實表達狀態。日後若出現第二句文案,
      // 這一欄必須改存字串或雜湊,否則「換一句話」不會觸發推播。
      const noticeFlag = notice ? 1 : 0;
      // 🔴 停靠中的【亮起與熄滅】同樣是卡片內容的變化,必須進判定式(與 last_notice 同一種錯:
      // 車停進站、開走時 idx 完全沒動,準點車 delay 又恆 0 ⇒ 缺了這一項,三項全等 ⇒ 零推播
      // ⇒ 標籤永遠不會亮、亮了也永遠不會滅)。
      const stoppingFlag = stopping ? 1 : 0;
      // 🔴 跟車卡進站軌道契約點 3:行駛中的列不再吃「沒變就不推」——圖不會自己動,只在收到
      // 推播時往前挪一格,所以每分鐘都要推恰好一發,哪怕站序/誤點/告知/停靠中都沒變。
      if (!running && !handoffTransition && idx === row.last_idx && delaySec === row.last_delay
          && noticeFlag === (Number(row.last_notice) || 0)
          && stoppingFlag === (Number(row.last_stopping) || 0)
          && connKey === lastConn) {
        // 🔴 複審 N-2:「卡片內容沒變」不等於「地板沒學到東西」。這一輪如果真的解出了觀測、
        // 而且它比 last_obs_idx 更前面,地板就必須吸收它——否則下一發抖動觀測會拿一個過時的
        // 低地板把卡片往回拉好幾站(實測:last_idx=5／last_obs_idx=1 時觀測解出 5 ⇒ 三項全等
        // ⇒ 走這條 continue ⇒ 地板仍是 1 ⇒ 下一發抖動報第 2 站,max(2,1)=2,卡片 S5→S2)。
        // 工項 B 講死的界線是「最低只回到【上一次真的觀測到】的那一站」,而上一次真的觀測到
        // 的是第 5 站,不是第 1 站。穩態下 last_obs_idx === idx ⇒ 條件不成立 ⇒ 零額外寫入,
        // 只有地板真的落後時才寫一次(而且不碰 last_idx／last_delay,不會攪動推播判定)。
        if (obsResolved && idx > Number(row.last_obs_idx)) {
          await env.DELAY_DB.prepare('UPDATE la_bindings SET last_obs_idx=? WHERE token=?').bind(idx, row.token).run();
        }
        continue;   // 沒變就不推
      }

      attempted++;   // 🔴 修復輪次3(C-1):這一列真的要送 APNs 了(還沒送出,但已經決定要送)——
                      // 熔斷分母只算這裡遞增過的列,不算上面兩個 continue 跳過的。
      // 🔴 開發 build(entitlements aps-environment=development)拿到的是 sandbox token,
      //    打 production host 一律回 400 BadDeviceToken——兩種 token 會同時住在這張表裡,
      //    所以走 laApnsSend 的雙環境退路(見它上面那段註解),不是用一個 env 變數切。
      // 🔴 最終複審 A-I2:逾時包在 laApnsOnce 裡,逾時的 rejection 會落到本列的 try/catch
      // (＝暫時性失敗:不刪列、不進 permFailCandidates、下一分鐘自然重試),與網路層 reject 同路。
      const r = await laApnsSend(env, jwt, row.token, body, row.apns_env);
      if (r.retried) apnsRetried++;
      if (r.ok) {
        // 🔴 最終複審 A-I1:成功順手把 fail_streak 歸零(同一發 UPDATE,零額外成本)。
        // 🔴 工項 B:last_obs_idx 只在【這一輪真的用了觀測】時才推進——表定推算不得寫它,
        // 否則單調閘門的地板會被推算值抬上去,觀測就再也修不回來(等同沒改)。
        // 與 last_idx 同一發 UPDATE ⇒ 兩者永遠描述同一次決策,不會分岔。
        // 🔴 apns_env 一併寫回(同一發 UPDATE,零額外成本):這一發【真的打通了】,所以它就是
        // 這顆 token 的環境答案。下一輪起直接先打對的那邊,不必再付退路那一次請求。
        // 值一律以「這次成功的環境」為準而不是「原本記的」——同一顆 token 的環境雖然不會變,
        // 但寫死成「只在 null 時才寫」會讓修錯的值永遠黏著,沒有自癒路徑。
        if (handoffTransition) {
          // 跟這趟換段:寫 laTripAdvance 的結果(cur＝新的這一段、legs 往前推一格),不是單次交棒的 active。
          const activeJourney = JSON.stringify(trip ? tripState : { phase: 'active', target: identity });
          await env.DELAY_DB.prepare(
            'UPDATE la_bindings SET sys=?, train_no=?, stops=?, sta_map=?, stop_codes=?, journey_state=?,' +
            ' last_idx=?, last_delay=?, last_obs_idx=?, last_notice=?, last_stopping=?, last_conn=?, apns_env=?, fail_streak=0 WHERE token=?'
          ).bind(activeSys, activeTrainNo, JSON.stringify(stops), JSON.stringify(staMap), JSON.stringify(stopCodes), activeJourney,
            idx, delaySec, obsResolved ? idx : -1, noticeFlag, stoppingFlag, connKey, r.envName, row.token).run();
        } else {
          await env.DELAY_DB.prepare('UPDATE la_bindings SET last_idx=?, last_delay=?, last_obs_idx=?, last_notice=?, last_stopping=?, last_conn=?, apns_env=?, fail_streak=0 WHERE token=?')
            .bind(idx, delaySec, obsResolved ? idx : row.last_obs_idx, noticeFlag, stoppingFlag, connKey, r.envName, row.token).run();
        }
        sent++;
        if (useObs) sentObs++; else sentSched++;
        continue;
      }
      // 🔴 最終複審 A-I1:任何非 2xx 都讓這一列的連續失敗數 +1(成功會歸零)。
      // 這是熔斷唯一能區分「設定錯誤(所有列都是第 1 次失敗)」與「死 token(同一列連續失敗
      // 很多輪)」的訊號——單 tick 的比例做不到,見 LA_FAIL_STREAK_MAX 註解。
      const failStreak = (Number(row.fail_streak) || 0) + 1;
      await env.DELAY_DB.prepare('UPDATE la_bindings SET fail_streak=? WHERE token=?').bind(failStreak, row.token).run();
      // 🔴 修復輪次1(Important 3):non-2xx 一律 log status+reason——舊版零 log,
      // cron 仍顯示成功、營運端拿不到任何訊號(例如金鑰輪替後每分鐘全數失敗也看不出來)。
      // 🔴 reason 由 laApnsSend 解析過（Response body 只能讀一次,不可以在這裡再 .json()）。
      //    r 是「決定性的那一發」:退路成功時是第二發,兩邊都失敗時是第一發（見 laApnsSend）。
      const reason = r.reason;
      console.error(`[cron la-push] APNs 非 2xx: status=${r.status} reason=${reason || '(無法解析)'} env=${r.envName}${r.retried ? '(已試過另一個環境)' : ''} token=${String(row.token).slice(0, 8)}…`);
      // 🔴 修復輪次1(Important 4):403 InvalidProviderToken 代表這把 JWT 本身壞了
      // (金鑰輪替/時鐘偏移),不是這個 token 的問題——不刪列,但要讓下一次 laJwt() 強制重簽,
      // 否則會卡滿 50 分鐘的快取期限持續全軍覆沒。
      // 🔴 最終複審 A-I4:laJwtReset() 現在帶 20 分鐘冷卻(Apple 對 provider token 更新頻率的
      // 硬限制),回 false 代表這一輪沿用快取——把它印出來,否則持續 403 時看不出「我方已經
      // 停止重簽、正在等冷卻」與「重簽了但還是 403」的差別。
      if (r.status === 403 && !laJwtReset()) console.error('[cron la-push] 403 但 provider token 仍在 20 分鐘冷卻期內,本輪沿用快取的 JWT(Apple 對更新頻率有硬限制)');
      if (r.status === 429 && reason === 'TooManyProviderTokenUpdates') console.error('[cron la-push] Apple 回報 provider token 更新過快(TooManyProviderTokenUpdates)——重簽頻率必須低於每 20 分鐘一次');
      // 🔴 修復輪次2:先收集,不立刻刪——見迴圈外的批次熔斷判斷。
      // 🔴 修復輪次4:這裡【不再】有任何 break——失敗不得中止迴圈,否則 attempted 會被
      // 失敗樣態自己截斷、比例失真(見函式開頭 LA_TICK_BUDGET_MS 註解的 (a))。
      if (LA_PERM_FAIL_REASONS.has(reason)) permFailCandidates.push({ token: row.token, streak: failStreak });
      // 其餘(429/5xx/403/reason 不在上面名單的 400):不更新 last_idx,下一分鐘自然重試
    } catch (e) {
      console.error(`[cron la-push] 單列處理失敗(不影響其他列)token=${String(row.token).slice(0, 8)}… :`, (e && e.stack) || String(e));
    }
  }
  if (budgetExhausted) {
    console.error(`[cron ${tag}] 本輪預算用盡:已用 ${Math.round((Date.now() - tickStartMs) / 1000)} 秒(上限 ${half ? Math.round((deadlineMs - tickStartMs) / 1000) : LA_TICK_BUDGET_MS / 1000} 秒),rows=${rows.length} 中還有 ${notReached} 列本輪未處理${half ? '' : ',下一輪起始偏移會往前推 1(不會固定餓死同一批)'}`);
  }
  // 半分鐘那一輪(waitCardHalfMinute 的第二輪):只挪車,不收卡、不記 fail_streak、不熔斷、
  // 不刪列——比照 metroWaitPushAll/traWaitPushAll 的 half 早退,直接跳過下面整段收尾。
  if (half) {
    console.log(`[cron ${tag}] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
    return { sent, dropped: 0, heldBack: 0, handoff: null };
  }
  // 🔴 修復輪次2(批次熔斷):見函式開頭常數註解的門檻設計。
  // 🔴 修復輪次3(C-1):分母改用 attempted(真的打了 APNs 的列數),不是 rows.length
  // (本輪從 D1 掃到的列數)——理由見上面 attempted 宣告處的註解。
  // 🔴 修復輪次4:小樣本安全閥從「候選數 >= 2」換成「attempted >= LA_BREAKER_MIN_ATTEMPTED」
  // ——比例在極小分母上沒有資訊量,理由見函式開頭常數註解。
  // 🔴 修復輪次5:第二條是【正交】的全敗判定——ratio==1.0 不需要大樣本就已經決定性,
  // 平坦的 attempted>=10 會把 3~9 列的小表在設定錯誤時整張刪光。理由見函式開頭常數註解。
  const breakerRatio = attempted ? permFailCandidates.length / attempted : 0;
  const breakerTripped = (attempted >= LA_BREAKER_MIN_ATTEMPTED && breakerRatio >= LA_BREAKER_RATIO)
                      || (attempted >= LA_BREAKER_ALL_FAIL_MIN && permFailCandidates.length === attempted);
  // 🔴 最終複審 A-I1:熔斷觸發時【不再】無條件保住全部候選——連續失敗 >= LA_FAIL_STREAK_MAX
  // 輪的列照刪。理由:「本輪嘗試的全都是死 token」是常態 tick(死 token 每輪必進 attempted、
  // 健康列只在換站時才進)⇒ 舊碼的全敗分支在那種 tick 恆成立 ⇒ 死 token 永遠清不掉。
  // 連續失敗輪數是唯一能區分「設定錯誤」與「token 自然死亡」的訊號。
  const toDelete = breakerTripped ? permFailCandidates.filter(c => c.streak >= LA_FAIL_STREAK_MAX) : permFailCandidates;
  const heldBack = permFailCandidates.length - toDelete.length;
  if (breakerTripped) {
    // 🔴 最終複審 A-I1:告警文字從【斷言】(「懷疑是設定錯誤」)改成【事實】——舊文字在
    // 「只剩幾個死 token 在嘗試」的常態 tick 每分鐘噴一次,與真的設定錯誤一字不差,
    // 真出事時被淹掉(告警不能只有一種形狀)。要判斷是不是設定錯誤,看的是 heldBack 裡
    // 「第一次失敗」的列多不多、以及它會不會持續好幾分鐘,那些數字現在都印出來了。
    const streaks = permFailCandidates.map(c => c.streak);
    console.error(`[cron la-push] 熔斷觸發:本輪 ${permFailCandidates.length}/${attempted} 列(實際送出 APNs 請求的列數,${Math.round(breakerRatio * 100)}%)回報永久失敗 reason,暫緩刪除其中 ${heldBack} 列(連續失敗輪數 ${JSON.stringify(streaks)},上限 ${LA_FAIL_STREAK_MAX});若這是設定錯誤(APNS_HOST/apns-topic),連續數輪後仍會逐列刪除,請盡快檢查設定(熔斷只擋刪列,健康的列本輪照樣收到推播)`);
  }
  for (const c of toDelete) {
    await env.DELAY_DB.prepare('DELETE FROM la_bindings WHERE token=?').bind(c.token).run();
    dropped++;
  }
  // 🔴 最終複審 A-I3:sentObs/sentSched 讓「表定推算佔比」變成可觀測量;B-I4:把 APNs host
  // 印出來,正式版拿到 sandbox token(或反過來)造成的全滅才分得出是環境錯配還是後端壞了。
  console.log(`[cron la-push] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent}(obs=${sentObs} sched=${sentSched}) dropped=${dropped} apnsDefault=${laApnsDefaultHost(env)}(環境未知時先試) apnsRetry=${apnsRetried}${liveDown ? ` traLiveDown(觀測資料距今 ${liveAgeSec === null ? '不明' : liveAgeSec + ' 秒'})` : ''}${heldBack ? ` heldBack=${heldBack}(熔斷)` : ''}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
  // 交給半分鐘那一輪的東西:這一輪已經判定好的 live/liveDown/liveAgeSec、這一輪的 now
  // (比照 metroWaitPushAll 的 pickNow)與 AI 營運整理(railSystems)——第二輪原樣吃這份,零額外上游呼叫與 D1 讀取、也不用新的
  // 時鐘重判上游過不過期(見上面 half 分支讀 live 的註解)。沒有任何一列行駛中 ⇒ 不必為它
  // 再跑一次迴圈,handoff=null 讓 waitCardHalfMinute 略過這次的第二輪。
  return { sent, dropped, heldBack, handoff: anyRunning ? { live, liveDown, liveAgeSec, pickNow: now, railSystems } : null };
}

// ══════════ 捷運等車卡:每分鐘推播迴圈 ══════════
// 補的是零推播卡的兩個缺口:(a) 首班到站之後卡片永遠停在「進站」(staleDate 只有一次)
// (b) 追蹤時段到期只能靠 App 剛好活著才收得掉。
// 🔴 與 laPushAll 共用的東西:APNs 送信(laApnsSend,含雙環境退路)、JWT(laJwt)、永久失敗
//    的 reason 名單與熔斷門檻。刻意不共用的是【迴圈本體】——兩者的判定邏輯完全不同
//    (那邊問「走到第幾站」,這邊問「下一班是誰」),硬合併只會讓兩個功能互相絆倒。
const MW_ROW_LIMIT = 300;
// 等車卡、等站卡每一輪挑列的順序。這兩種卡不必登入就能開,所以一輪處理得完的列數(*_ROW_LIMIT)
// 與牆鐘預算要先留給推得出去的卡:
//   0 曾經成功推過(last_state 有值)——正在用的卡,更新與收卡都不能被擠掉
//   1 還沒推過、也還沒失敗過——剛開的卡,等它的第一發
//   2 從沒成功過、而且已經失敗過——token 多半送不出去,排最後
// last_state 只在 APNs 回 2xx 之後才寫,重綁會把它清掉(回到第 1 層)。同一層內照舊最快到期的先。
const WAIT_ROW_ORDER = '(CASE WHEN last_state IS NOT NULL THEN 0 WHEN fail_streak = 0 THEN 1 ELSE 2 END) ASC, end_at ASC';
// 牆鐘預算比 laPushAll 的 45 秒短:兩條迴圈在同一分鐘的 cron 裡【並行】跑,各自的上界是
// max 不是和,但 D1 與上游是共用的,留 20 秒餘裕給收尾與下一個 tick 不重疊。
const MW_TICK_BUDGET_MS = 40000;

// 這一輪要用到的官方看板。只在「真的有這個系統的卡」時才去拿 ⇒ 沒人開卡就零上游成本。
// 兩支來源函式都有自己的雙層快取(邊緣＋isolate 記憶體),與訪客共用 ⇒ 常態下這裡是快取命中。
async function metroWaitSources(env, baseUrl, systems, now) {
  const out = {};
  if (systems.has('trtc')) {
    try {
      const r = await trtcLive(new Request(baseUrl + '/api/trtc-live'), env);
      const j = await r.json();
      // trtcLive 上游失敗時回的是 200＋board:[](軟失敗),不是 5xx ⇒ 只看 status 分不出來。
      // 這裡不另外判「整批失效」:board 空 ⇒ 每一列都挑不到班次 ⇒ 走 hold(不推也不收卡),
      // 那正是缺訊時該有的行為(缺訊只 hold)。
      out.trtc = { ok: !!(j && Array.isArray(j.board)), board: (j && j.board) || [],
        crowdByNo: mwCrowdByNo(j && j.trains) };
    } catch (e) {
      out.trtc = { ok: false, board: [], crowdByNo: {} };
      console.error('[cron mw-push] trtc-live 取得失敗,本輪北捷列全部 hold:', String((e && e.message) || e));
    }
  }
  for (const sys of ['krtc', 'tymc']) {
    if (!systems.has(sys)) continue;
    try {
      const r = await metroLive(new Request(`${baseUrl}/api/metro-live?sys=${sys}`), env, sys);
      const j = await r.json();
      const parsed = j && j.at ? Date.parse(j.at) : NaN;
      const dataAt = Number.isFinite(parsed) ? Math.round(parsed / 1000) : null;
      // 資料齡門檻與前端逐字相同(index.html:18791):過舊視同沒有官方資訊 ⇒ hold。
      const fresh = dataAt != null && now - dataAt <= MW_LIVE_MAX_AGE_SEC;
      if (!fresh) {
        console.error(`[cron mw-push] ${sys} LiveBoard 資料過舊(${dataAt == null ? '無法解析時刻' : now - dataAt + ' 秒'},門檻 ${MW_LIVE_MAX_AGE_SEC} 秒),本輪該系統列全部 hold`);
      }
      const rows = (j && j.rows) || [];
      out[sys] = { ok: !!(fresh && j && Array.isArray(j.rows)), rows: sys === 'tymc' ? mwMinutesAtFetch(rows, j.at) : rows, dataAt };
    } catch (e) {
      out[sys] = { ok: false, rows: [], dataAt: null };
      console.error(`[cron mw-push] ${sys} LiveBoard 取得失敗,本輪該系統列全部 hold:`, String((e && e.message) || e));
    }
  }
  return out;
}

// 收卡推播。與 laPushEnd 同一條規矩:任何失敗都只 log 不拋,呼叫端無論如何都要刪列——
// 不可以因為推播失敗就把列留著永遠重試。
// tag 只影響 log 前綴(等站卡共用這支,見 traWaitPushAll)——診斷時分得出是哪一條迴圈在收卡。
async function metroWaitPushEnd(env, jwt, row, state, now, why, tag = 'mw-push') {
  try {
    const r = await laApnsSend(env, jwt, row.token, {
      aps: { timestamp: now, event: 'end', 'dismissal-date': now, 'content-state': state },
    }, row.apns_env);
    if (!r.ok) console.error(`[cron ${tag}] 收卡 end 推播非 2xx(仍照常刪列): why=${why} status=${r.status} reason=${r.reason || '(無)'} env=${r.envName} token=${String(row.token).slice(0, 8)}…`);
    return r.ok;
  } catch (e) {
    console.error(`[cron ${tag}] 收卡 end 推播失敗(仍照常刪列) why=${why} token=${String(row.token).slice(0, 8)}… :`, String((e && e.message) || e));
    return false;
  }
}

// half:null＝每分鐘那一輪(行為與加入半分鐘那一輪之前逐字相同);非 null＝半分鐘那一輪
// (見 waitCardHalfMinute),內容是第一輪交下來的 { sources, pickNow, deadlineMs }:
//   · sources/pickNow:沿用第一輪那一份看板與第一輪的「現在」挑班次 ⇒ 挑出來的班次與第一輪逐字相同,
//     而且【一發上游都不打】(北捷曾來函管呼叫量,memory trtc-api-call-budget)。
//     🔴 pickNow 不可以換成這一輪的 now:北捷看板列的資料齡上限只有 45 秒(MW_TRTC_MAX_AGE_SEC),
//        同一份看板晚 30 秒再挑,多數列會因為「太舊」被濾掉 ⇒ 卡片在第二輪少掉一班、甚至整張 hold。
//   · 第二輪【只挪車】:只推進站窗內、間隔已到的列(mwApproachTickDue),內容＝第一輪那一份＋新的 tick。
//     不收卡、不因內容變化推播、不記失敗次數——那些照舊每分鐘一次(失敗次數若半分鐘也記一次,
//     熔斷的「連續失敗輪數」就會以兩倍速到頂)。從沒推過的列(prev=null)也不碰:那是第一輪的事。
async function metroWaitPushAll(env, ctx, baseUrl, half = null) {
  const tag = half ? 'mw-push 半分鐘' : 'mw-push';
  if (!env.APNS_KEY_P8 || !env.DELAY_DB) {
    console.error(`[cron ${tag}] APNS_KEY_P8 或 DELAY_DB 未設定,cron 本輪整支跳過`);
    return { sent: 0, ended: 0, dropped: 0, handoff: null };
  }
  const tickStartMs = Date.now();
  const now = Math.floor(tickStartMs / 1000);
  const pickNow = half ? half.pickNow : now;
  const deadlineMs = half ? half.deadlineMs : tickStartMs + MW_TICK_BUDGET_MS;
  // 過期列的兜底清理(end 推播整發失敗時的唯一出路)。半分鐘那一輪不做:每分鐘一次就夠。
  if (!half) await env.DELAY_DB.prepare('DELETE FROM metro_wait_bindings WHERE expire_at < ?').bind(now).run();
  // 排序見 WAIT_ROW_ORDER:推得出去的卡先處理;同一層內最快到期的排最前面——它們是最接近
  // 「該收卡」的列,被 LIMIT 或牆鐘預算截掉的代價最高(收卡遲到使用者看得見,一般更新遲到一分鐘看不見)。
  const rs = await env.DELAY_DB.prepare(`SELECT * FROM metro_wait_bindings ORDER BY ${WAIT_ROW_ORDER} LIMIT ?`).bind(MW_ROW_LIMIT + 1).all();
  let rows = rs.results || [];
  if (rows.length > MW_ROW_LIMIT) {
    console.error(`[cron ${tag}] 列數觸頂:本輪 ${rows.length}>${MW_ROW_LIMIT},只處理排在最前面的 ${MW_ROW_LIMIT} 列`);
    rows = rows.slice(0, MW_ROW_LIMIT);
  }
  if (!rows.length) return { sent: 0, ended: 0, dropped: 0, handoff: null };
  const sources = half ? half.sources : await metroWaitSources(env, baseUrl, new Set(rows.map(r => String(r.sys))), now);
  const jwt = await laJwt(env);
  let sent = 0, ended = 0, dropped = 0, unchanged = 0, held = 0, attempted = 0, apnsRetried = 0;
  let budgetExhausted = false, notReached = 0;
  const permFailCandidates = [];
  for (let ri = 0; ri < rows.length; ri++) {
    if (Date.now() > deadlineMs) { budgetExhausted = true; notReached = rows.length - ri; break; }
    const row = rows[ri];
    try {
      const src = sources[String(row.sys)];
      let prev = null;
      try { prev = row.last_state ? JSON.parse(row.last_state) : null; }
      catch (e) { prev = null; }   // 壞掉的舊內容只代表「這一輪必推一發」,不該讓整列停擺
      if (half && !prev) { unchanged++; continue; }
      let picked = [], serviceOver = false, dataAt = null;
      if (src && src.ok) {
        if (row.sys === 'trtc') {
          picked = mwTrtcRows(src.board, row.station, row.dest, pickNow);
          dataAt = mwTrtcDataAt(picked);
        } else {
          const got = mwLiveRows(src.rows, row.station, row.dest);
          picked = got.rows; serviceOver = got.serviceOver; dataAt = src.dataAt;
        }
      }
      // ── 收卡的兩個條件 ──
      // (1) 追蹤時段到期:使用者自己選的 30/60/90 分,到點準時收。
      // (2) 官方明說末班已過(只有 krtc/tymc 有這個欄位)。北捷沒有對應訊號——TrackInfo 的
      //     CountDown 在收班後會變成「營運時間已過」,但那個值在 worker.js 的 board 組裝階段
      //     就已經被 fail-closed 丟掉(解不出秒數的列一律不進 board),到不了這裡。北捷卡片
      //     因此只靠 (1) 收,末班後到時段結束前會停在最後一班的「進站」——那是誠實的畫面
      //     (官方最後告訴我們的就是這班車進站),不是 bug。
      if (now >= Number(row.end_at) || serviceOver) {
        if (half) { unchanged++; continue; }   // 收卡留給每分鐘那一輪(最多晚 30 秒,與改版前相同)
        // 🔴 收卡那一發的 content-state:【形狀】一律以現算的為準,【值】才沿用上一次送出去的。
        //    順序不可以顛倒——直接送 prev 會讓「舊版 worker 存下來的 last_state」決定欄位集合,
        //    而欄位集合是跨行程契約:新增一欄之後,所有還活著的卡收到的 end 都會少那一欄。
        //    (突變測試 M6 就是從這裡穿過去的:把一個 key 從 mwContentState 拿掉,更新那發紅了、
        //    收卡那發卻因為走 prev 而全綠。)值沿用 prev 是刻意的:卡片在被系統收走前的最後一瞬
        //    顯示的仍是使用者上次看到的那一班,不是一排空白。
        const endState = { ...mwContentState(row.sys, picked, src && src.crowdByNo, dataAt), ...(prev || {}), pushed: true };
        await metroWaitPushEnd(env, jwt, row, endState, now, serviceOver ? 'lastTrain' : 'endAt');
        await env.DELAY_DB.prepare('DELETE FROM metro_wait_bindings WHERE token=?').bind(row.token).run();
        ended++;
        continue;
      }
      // 🔴 挑不到班次一律 hold(不推、也不收卡)。上游抖動、資料過舊、深夜空窗三者在這裡
      //    長得一模一樣,而把其中任何一種當成「該收卡」都會讓卡片在使用者還要等車的時候
      //    憑空消失。規則:缺訊只 hold。
      if (!picked.length) { held++; continue; }
      const state = mwContentState(row.sys, picked, src.crowdByNo, dataAt, now);
      if (half ? !mwApproachTickDue(prev, state, now) : !mwShouldPush(prev, state, now)) { unchanged++; continue; }
      attempted++;
      const staleDate = mwStaleDate(row.sys, picked, now);
      const body = { aps: { timestamp: now, event: 'update', 'content-state': state } };
      // 🔴 stale-date 每一發都要帶:推播的 content 會【整包取代】舊 content,少送這一項就等於
      //    把卡片的「進站」語意拿掉(視圖靠 isStale 翻綠字),倒數歸零後會停在 0:00。
      if (staleDate != null) body.aps['stale-date'] = Math.round(staleDate);
      const r = await laApnsSend(env, jwt, row.token, body, row.apns_env);
      if (r.retried) apnsRetried++;
      if (r.ok) {
        // last_state 存的是「真的送出去的那一包」——遲滯比較的基準必須是它,不是這一輪算出來的
        // (見 mwShouldPush 的註解:跟上一輪比,eta 每輪漂 3 秒就永遠推不出去)。
        await env.DELAY_DB.prepare('UPDATE metro_wait_bindings SET last_state=?, apns_env=?, fail_streak=0 WHERE token=?')
          .bind(JSON.stringify(state), r.envName, row.token).run();
        sent++;
        continue;
      }
      if (half) {
        console.error(`[cron ${tag}] APNs 非 2xx(不記失敗次數,留給每分鐘那一輪): status=${r.status} reason=${r.reason || '(無法解析)'} env=${r.envName} token=${String(row.token).slice(0, 8)}…`);
        continue;
      }
      const failStreak = (Number(row.fail_streak) || 0) + 1;
      await env.DELAY_DB.prepare('UPDATE metro_wait_bindings SET fail_streak=? WHERE token=?').bind(failStreak, row.token).run();
      console.error(`[cron mw-push] APNs 非 2xx: status=${r.status} reason=${r.reason || '(無法解析)'} env=${r.envName}${r.retried ? '(已試過另一個環境)' : ''} token=${String(row.token).slice(0, 8)}…`);
      if (r.status === 403 && !laJwtReset()) console.error('[cron mw-push] 403 但 provider token 仍在 20 分鐘冷卻期內,本輪沿用快取的 JWT');
      if (LA_PERM_FAIL_REASONS.has(r.reason)) permFailCandidates.push({ token: row.token, streak: failStreak });
    } catch (e) {
      console.error(`[cron ${tag}] 單列處理失敗(不影響其他列)token=${String(row.token).slice(0, 8)}… :`, (e && e.stack) || String(e));
    }
  }
  if (budgetExhausted) {
    console.error(`[cron ${tag}] 本輪預算用盡:已用 ${Math.round((Date.now() - tickStartMs) / 1000)} 秒(截止 ${Math.round((deadlineMs - tickStartMs) / 1000)} 秒),rows=${rows.length} 中還有 ${notReached} 列本輪未處理`);
  }
  if (half) {
    console.log(`[cron ${tag}] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent} unchanged=${unchanged} held=${held} apnsRetry=${apnsRetried}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
    return { sent, ended: 0, dropped: 0, handoff: null };
  }
  // 熔斷:門檻與理由完全沿用 laPushAll(見那邊 LA_BREAKER_* 的長註解)。這裡同樣會發生
  // 「host/topic 一設錯就整批 BadDeviceToken」——那不是每顆 token 都死了,不可以整表刪光。
  const breakerRatio = attempted ? permFailCandidates.length / attempted : 0;
  const breakerTripped = (attempted >= LA_BREAKER_MIN_ATTEMPTED && breakerRatio >= LA_BREAKER_RATIO)
                      || (attempted >= LA_BREAKER_ALL_FAIL_MIN && permFailCandidates.length === attempted);
  const toDelete = breakerTripped ? permFailCandidates.filter(c => c.streak >= LA_FAIL_STREAK_MAX) : permFailCandidates;
  const heldBack = permFailCandidates.length - toDelete.length;
  if (breakerTripped) {
    console.error(`[cron mw-push] 熔斷觸發:本輪 ${permFailCandidates.length}/${attempted} 列回報永久失敗 reason,暫緩刪除其中 ${heldBack} 列(連續失敗輪數 ${JSON.stringify(permFailCandidates.map(c => c.streak))},上限 ${LA_FAIL_STREAK_MAX})`);
  }
  for (const c of toDelete) {
    await env.DELAY_DB.prepare('DELETE FROM metro_wait_bindings WHERE token=?').bind(c.token).run();
    dropped++;
  }
  console.log(`[cron mw-push] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent} ended=${ended} unchanged=${unchanged} held=${held} dropped=${dropped} apnsRetry=${apnsRetried}${heldBack ? ` heldBack=${heldBack}(熔斷)` : ''}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
  // 交給半分鐘那一輪的東西:這一輪的看板與「現在」。沒有任何一個系統拿到可用看板 ⇒ 第二輪每一列都會
  // hold,不必為它再讀一次 D1。
  const anyOk = Object.values(sources).some(x => x && x.ok);
  return { sent, ended, dropped, handoff: anyOk ? { sources, pickNow: now } : null };
}

// ══════════ 台鐵等站卡:每分鐘推播迴圈 ══════════
// 與 metroWaitPushAll 的分工同理:共用 APNs 送信(laApnsSend,含雙環境退路)、JWT、
// 永久失敗 reason 名單與熔斷門檻;不共用迴圈本體,因為判定完全不同——
// 那邊問「這一站的下一班是誰」,這邊問「我盯的那一班現在誤點幾分」。
const TW_ROW_LIMIT = 300;
// 牆鐘預算:三條迴圈在同一分鐘的 cron 裡【並行】跑(上界是 max 不是和)。這一條的
// 上游成本最低(只一發 tra-live,且與 laPushAll 共用同一份快取與 in-flight 去重),
// 每列的工作也最少(一次 join 而已),30 秒綽綽有餘。
const TW_TICK_BUDGET_MS = 30000;

// 這一輪要用的官方即時動態。走 traLive 的雙層快取(邊緣＋isolate 記憶體)＋ in-flight 去重
// ⇒ 與 laPushAll 在同一 tick 各要一次也只會打上游一次(見 traLiveInflight)。
// _src=cron:不計入用量分析(同 laPushAll,否則每分鐘一筆合成的假前景資料)。
async function traWaitLive(env, ctx, baseUrl, tag = 'tw-push') {
  try {
    const r = await traLive(new Request(baseUrl + '/api/tra-live?_src=cron'), env, ctx);
    const j = await r.json();
    if (!r.ok || !Array.isArray(j && j.trains)) {
      console.error(`[cron ${tag}] tra-live 不可用(status=${r.status}),本輪全部列拿不到官方誤點`);
      return null;
    }
    return j;
  } catch (e) {
    console.error(`[cron ${tag}] tra-live 取得失敗,本輪全部列拿不到官方誤點:`, String((e && e.message) || e));
    return null;
  }
}

// half:null＝每分鐘那一輪(行為與加入半分鐘那一輪之前逐字相同);非 null＝半分鐘那一輪
// (見 waitCardHalfMinute),內容是第一輪交下來的 { live, deadlineMs }:
//   · live:沿用第一輪那一份官方即時動態 ⇒ 誤點與資料時刻與第一輪相同,【一點 TDX 點數都不多花】。
//     (誤點資料齡門檻是 30 分鐘,晚 30 秒再用同一份不會改變它新不新鮮的判定——邊界上那一刻除外,
//     而那一刻判成過舊也是事實。)
//   · 第二輪【只挪車】:只推行駛段內、間隔已到的列(twRunTickDue),內容＝同一份資料算出來的＋新的 tick。
//     不收卡、不延 end_at、不因內容變化推播、不記失敗次數——那些照舊每分鐘一次
//     (理由同 metroWaitPushAll 的 half)。從沒推過的列(prev=null)也不碰。
async function traWaitPushAll(env, ctx, baseUrl, half = null) {
  const tag = half ? 'tw-push 半分鐘' : 'tw-push';
  if (!env.APNS_KEY_P8 || !env.DELAY_DB) {
    console.error(`[cron ${tag}] APNS_KEY_P8 或 DELAY_DB 未設定,cron 本輪整支跳過`);
    return { sent: 0, ended: 0, dropped: 0, handoff: null };
  }
  const tickStartMs = Date.now();
  const now = Math.floor(tickStartMs / 1000);
  const deadlineMs = half ? half.deadlineMs : tickStartMs + TW_TICK_BUDGET_MS;
  // 過期列的兜底清理(end 推播整發失敗時的唯一出路)。半分鐘那一輪不做:每分鐘一次就夠。
  if (!half) await env.DELAY_DB.prepare('DELETE FROM tra_wait_bindings WHERE expire_at < ?').bind(now).run();
  // 排序同 metroWaitPushAll(WAIT_ROW_ORDER):推得出去的卡先處理,同一層內最快到期的排最前面。
  const rs = await env.DELAY_DB.prepare(`SELECT * FROM tra_wait_bindings ORDER BY ${WAIT_ROW_ORDER} LIMIT ?`).bind(TW_ROW_LIMIT + 1).all();
  let rows = rs.results || [];
  if (rows.length > TW_ROW_LIMIT) {
    console.error(`[cron ${tag}] 列數觸頂:本輪 ${rows.length}>${TW_ROW_LIMIT},只處理排在最前面的 ${TW_ROW_LIMIT} 列`);
    rows = rows.slice(0, TW_ROW_LIMIT);
  }
  if (!rows.length) return { sent: 0, ended: 0, dropped: 0, handoff: null };
  const live = half ? half.live : await traWaitLive(env, ctx, baseUrl);
  const jwt = await laJwt(env);
  let sent = 0, ended = 0, dropped = 0, unchanged = 0, held = 0, extended = 0, attempted = 0, apnsRetried = 0, running = 0;
  let budgetExhausted = false, notReached = 0;
  const permFailCandidates = [];
  for (let ri = 0; ri < rows.length; ri++) {
    if (Date.now() > deadlineMs) { budgetExhausted = true; notReached = rows.length - ri; break; }
    const row = rows[ri];
    try {
      let prev = null;
      try { prev = row.last_state ? JSON.parse(row.last_state) : null; }
      catch (e) { prev = null; }   // 壞掉的舊內容只代表「這一輪必推一發」,不該讓整列停擺
      if (half && !prev) { unchanged++; continue; }
      const delay = twDelayFor(live, row.train_no, now);
      // ── hold 的判定要先算,因為底下每一件事都取決於「卡片這一刻顯示的是什麼」 ──
      // 🔴 這一條【不是】「缺訊只 hold」那條(那條講的是不收卡)。這裡講的是不改內容:
      //    TDX 的動態窗只有前後 30 分鐘,站間跑很久的區段(南迴)會讓一班在途的車整段掉出窗外。
      //    翻成「目前無即時誤點資訊」會讓主角時刻在 18:35↔18:32 之間來回跳,而我們其實
      //    上一分鐘才剛從官方拿到 3 分。真正該翻成無資訊的是 fresh=false(整份資料過舊)。
      const holding = !delay.known && delay.fresh && !!prev && prev.delayMin != null;
      // 卡片這一刻【顯示中】的誤點分鐘。null = 卡片上寫著「目前無即時誤點資訊」。
      const shownDelay = delay.known ? delay.delayMin : (holding ? prev.delayMin : null);
      // 實際約到站 = 表訂 + 顯示中的誤點。誤點未知時退回表訂本人(唯一有的官方值)。
      const eta = twEtaSec(row.sched_sec, shownDelay);

      // ── 收卡 ──
      // 🔴 「已到站」這個條件只在【我們真的告訴過使用者一個到站時刻】時才成立。誤點未知時
      //    eta 退回表訂,拿它收卡等於宣稱「表訂 + 3 分車就到了」——那正是官方沒給、我們也
      //    不准造的精度。這種列改由 end_at 收(bind 當下就有界,不會變成殭屍卡)。
      const why = twShouldEnd(now, shownDelay == null ? null : eta, row.end_at);
      if (why) {
        if (half) { unchanged++; continue; }   // 收卡留給每分鐘那一輪(最多晚 30 秒,與改版前相同)
        // 形狀以現算的為準、值沿用上一次送出去的(理由同 metroWaitPushAll 的同一行:
        // 欄位集合是跨行程契約,直接送 prev 會讓舊版存下來的 last_state 決定欄位集合)。
        const endState = { ...twContentState(delay, delay.dataAt), ...(prev || {}), pushed: true };
        await metroWaitPushEnd(env, jwt, row, endState, now, why, 'tw-push');
        await env.DELAY_DB.prepare('DELETE FROM tra_wait_bindings WHERE token=?').bind(row.token).run();
        ended++;
        continue;
      }

      // ── 誤點延長追蹤窗 ──
      // 🔴 放在收卡判定【之後】、推播判定【之前】:誤點把實際到站推遠時,end_at 必須先跟著延,
      //    否則下一輪就會用一個過期的 end_at 把還沒到的車收掉。而且它與「內容有沒有變」無關——
      //    誤點從 40 分變 41 分會推播,從 40 分變 40 分不推播,但兩種情況 end_at 都可能要延。
      const nextEnd = half ? null : twNextEndAt(eta, row.end_at, row.bound_at);
      if (nextEnd != null) {
        await env.DELAY_DB.prepare('UPDATE tra_wait_bindings SET end_at=?, expire_at=? WHERE token=?')
          .bind(nextEnd, nextEnd + 300, row.token).run();
        extended++;
      }

      // 行駛中(上一站→本站)這一輪該不該為了挪車推一發。窗口用【顯示中】的誤點算——
      // 與卡片主角、stale-date、收卡用的是同一個 eta,車頭才會剛好在「實際約」那一刻碰到本站。
      const runDue = twRunTickDue(prev, now, twRunWindow(row.prev_dep_sec, row.sched_sec, shownDelay));
      if (half && !runDue) { unchanged++; continue; }

      // hold ⇒ 內容不改,卡片繼續顯示上一次送出去的內容(含它那個較舊的「HH:mm 更新」,
      // 那正是誠實的新鮮度指示)。判定理由見上面 holding。
      // 🔴 hold 期間若車在行駛段,仍要推:南迴那種站間跑三十分鐘的區段正是會整段掉出動態窗
      //    的地方,也正是車最需要往前走的地方。這一發的值全部沿用上一次送出去的(誤點、
      //    資料時刻一個字都不改),只換 tick——車照「上次那個官方誤點」往前挪,不造任何新值。
      if (holding && !runDue) { held++; continue; }
      const state = holding
        ? { ...twContentState(delay, delay.dataAt, now), ...prev, pushed: true, tick: now }
        : twContentState(delay, delay.dataAt, now);
      if (!runDue && !twShouldPush(prev, state)) { unchanged++; continue; }
      if (runDue) running++;
      attempted++;
      const body = { aps: { timestamp: now, event: 'update', 'content-state': state } };
      // 🔴 stale-date 每一發都要帶:推播的 content 會【整包取代】舊 content,少送就等於把
      //    卡片的「已進站」語意拿掉(視圖靠 isStale 翻色)。這張卡的 stale-date ＝實際到站
      //    時刻本人——不是倒數歸零,是「車該到了」。
      if (eta != null) body.aps['stale-date'] = Math.round(eta);
      const r = await laApnsSend(env, jwt, row.token, body, row.apns_env);
      if (r.retried) apnsRetried++;
      if (r.ok) {
        await env.DELAY_DB.prepare('UPDATE tra_wait_bindings SET last_state=?, apns_env=?, fail_streak=0 WHERE token=?')
          .bind(JSON.stringify(state), r.envName, row.token).run();
        sent++;
        continue;
      }
      if (half) {
        console.error(`[cron ${tag}] APNs 非 2xx(不記失敗次數,留給每分鐘那一輪): status=${r.status} reason=${r.reason || '(無法解析)'} env=${r.envName} token=${String(row.token).slice(0, 8)}…`);
        continue;
      }
      const failStreak = (Number(row.fail_streak) || 0) + 1;
      await env.DELAY_DB.prepare('UPDATE tra_wait_bindings SET fail_streak=? WHERE token=?').bind(failStreak, row.token).run();
      console.error(`[cron tw-push] APNs 非 2xx: status=${r.status} reason=${r.reason || '(無法解析)'} env=${r.envName}${r.retried ? '(已試過另一個環境)' : ''} token=${String(row.token).slice(0, 8)}…`);
      if (r.status === 403 && !laJwtReset()) console.error('[cron tw-push] 403 但 provider token 仍在 20 分鐘冷卻期內,本輪沿用快取的 JWT');
      if (LA_PERM_FAIL_REASONS.has(r.reason)) permFailCandidates.push({ token: row.token, streak: failStreak });
    } catch (e) {
      console.error(`[cron ${tag}] 單列處理失敗(不影響其他列)token=${String(row.token).slice(0, 8)}… :`, (e && e.stack) || String(e));
    }
  }
  if (budgetExhausted) {
    console.error(`[cron ${tag}] 本輪預算用盡:已用 ${Math.round((Date.now() - tickStartMs) / 1000)} 秒(截止 ${Math.round((deadlineMs - tickStartMs) / 1000)} 秒),rows=${rows.length} 中還有 ${notReached} 列本輪未處理`);
  }
  if (half) {
    console.log(`[cron ${tag}] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent} running=${running} unchanged=${unchanged} held=${held} apnsRetry=${apnsRetried}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
    return { sent, ended: 0, dropped: 0, handoff: null };
  }
  // 熔斷:門檻與理由完全沿用 laPushAll(見那邊 LA_BREAKER_* 的長註解)。
  const breakerRatio = attempted ? permFailCandidates.length / attempted : 0;
  const breakerTripped = (attempted >= LA_BREAKER_MIN_ATTEMPTED && breakerRatio >= LA_BREAKER_RATIO)
                      || (attempted >= LA_BREAKER_ALL_FAIL_MIN && permFailCandidates.length === attempted);
  const toDelete = breakerTripped ? permFailCandidates.filter(c => c.streak >= LA_FAIL_STREAK_MAX) : permFailCandidates;
  const heldBack = permFailCandidates.length - toDelete.length;
  if (breakerTripped) {
    console.error(`[cron tw-push] 熔斷觸發:本輪 ${permFailCandidates.length}/${attempted} 列回報永久失敗 reason,暫緩刪除其中 ${heldBack} 列(連續失敗輪數 ${JSON.stringify(permFailCandidates.map(c => c.streak))},上限 ${LA_FAIL_STREAK_MAX})`);
  }
  for (const c of toDelete) {
    await env.DELAY_DB.prepare('DELETE FROM tra_wait_bindings WHERE token=?').bind(c.token).run();
    dropped++;
  }
  console.log(`[cron tw-push] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent} running=${running} ended=${ended} unchanged=${unchanged} held=${held} extended=${extended} dropped=${dropped} apnsRetry=${apnsRetried}${live ? '' : ' traLiveDown'}${heldBack ? ` heldBack=${heldBack}(熔斷)` : ''}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
  // 交給半分鐘那一輪的只有這一份即時動態。拿不到(tra-live 掛了)⇒ 每一列都沒有官方誤點、
  // 也就沒有行駛段可言,第二輪一發都不會推,不必為它再讀一次 D1。
  return { sent, ended, dropped, handoff: live ? { live } : null };
}

// ══════════ 等車卡:半分鐘那一輪 ══════════
// 2026-09-23 起:等車卡進站軌道上的車(即時動態的圖不會自己走,只在收到推播時
// 往前挪一格)從每分鐘挪一格改成每 30 秒挪一格。cron 的最小粒度是 1 分鐘(wrangler.jsonc 的
// "* * * * *"),所以在【同一次執行內】等到第一輪起跑 +30 秒,再跑一輪只挪車的。
// 🔴 成本邊界(每一條都有測試守著):
//    · cron 次數不變:還是每分鐘一次,只是這一次多活 30 秒;
//    · 上游呼叫零增加:第二輪吃第一輪交下來的那一份資料(handoff),不再呼叫 trtcLive／traLive;
//    · 第二輪只推行駛段／進站窗內的車,優先度維持 5(laApnsSend),不動 Apple 的推播預算。
// 第一輪沒有卡、或沒有任何可沿用的資料(handoff=null)⇒ 第二輪整個不跑(沒人開卡就零成本)。
const WAIT_HALF_TICK_MS = 30000;
// 第一輪跑超過這個時刻(相對第一輪起跑)就本分鐘不跑第二輪:再晚跑,第二輪就會跟下一分鐘的
// cron 擠在一起,而且兩發的間隔會小於 TW_RUN_PUSH_GAP_SEC/MW_APPROACH_PUSH_GAP_SEC,本來就推不出去。
const WAIT_HALF_TICK_LATEST_MS = 40000;
// 第二輪逐列處理的截止時刻(相對第一輪起跑)。下一分鐘的 cron 約在 60 秒後起跑,留 5 秒不重疊。
const WAIT_HALF_TICK_DEADLINE_MS = 55000;
const waitHalfSleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// sleep 可注入只為了測試(假時鐘);正式環境一律用 setTimeout。scheduled handler 內睡 30 秒在本專案
// 已是驗證過的手法(trtcLedgerScheduled 的兩次取樣就是這樣隔開的)。
async function waitCardHalfMinute(tag, first, second, sleep = waitHalfSleep) {
  const startMs = Date.now();
  const r1 = await first();
  if (!r1 || !r1.handoff) return r1;
  const used = Date.now() - startMs;
  if (used > WAIT_HALF_TICK_LATEST_MS) {
    console.error(`[cron ${tag}] 第一輪跑了 ${Math.round(used / 1000)} 秒(上限 ${WAIT_HALF_TICK_LATEST_MS / 1000} 秒),本分鐘不跑半分鐘那一輪`);
    return r1;
  }
  if (used < WAIT_HALF_TICK_MS) await sleep(WAIT_HALF_TICK_MS - used);
  const r2 = await second({ ...r1.handoff, deadlineMs: startMs + WAIT_HALF_TICK_DEADLINE_MS });
  return { ...r1, half: r2 };
}
function metroWaitPushWithHalf(env, ctx, baseUrl, sleep) {
  return waitCardHalfMinute('mw-push', () => metroWaitPushAll(env, ctx, baseUrl),
    half => metroWaitPushAll(env, ctx, baseUrl, half), sleep);
}
function traWaitPushWithHalf(env, ctx, baseUrl, sleep) {
  return waitCardHalfMinute('tw-push', () => traWaitPushAll(env, ctx, baseUrl),
    half => traWaitPushAll(env, ctx, baseUrl, half), sleep);
}

// 軌道邊卡片獨立重算清單，共用 APNs、JWT、熔斷與半分鐘排程。
const TS_ROW_LIMIT = 300;
// 與其他推播並行；保留半分鐘輪與收尾的牆鐘預算。
const TS_TICK_BUDGET_MS = 30000;
async function tracksidePushAll(env, ctx, baseUrl, half = null) {
  const tag = half ? 'ts-push 半分鐘' : 'ts-push';
  if (!env.APNS_KEY_P8 || !env.DELAY_DB) {
    console.error(`[cron ${tag}] APNS_KEY_P8 或 DELAY_DB 未設定,cron 本輪整支跳過`);
    return { sent: 0, ended: 0, dropped: 0, handoff: null };
  }
  const nowMs = Date.now();
  const deadlineMs = half ? half.deadlineMs : nowMs + TS_TICK_BUDGET_MS;
  if (!half) await env.DELAY_DB.prepare('DELETE FROM trackside_bindings WHERE expire_ms < ?').bind(nowMs).run();
  const rs = await env.DELAY_DB.prepare('SELECT * FROM trackside_bindings ORDER BY end_ms ASC LIMIT ?')
    .bind(TS_ROW_LIMIT + 1).all();
  let rows = rs.results || [];
  if (rows.length > TS_ROW_LIMIT) {
    console.error(`[cron ${tag}] 列數觸頂:本輪 ${rows.length}>${TS_ROW_LIMIT},只處理最快到期的前 ${TS_ROW_LIMIT} 列`);
    rows = rows.slice(0, TS_ROW_LIMIT);
  }
  if (!rows.length) return { sent: 0, ended: 0, dropped: 0, handoff: null };
  const live = half ? half.live : await traWaitLive(env, ctx, baseUrl, 'ts-push');
  const { delays, delayAtMs } = tsDelays(live, nowMs);
  const jwt = await laJwt(env);
  let sent = 0, ended = 0, dropped = 0, unchanged = 0, attempted = 0, apnsRetried = 0, processed = 0;
  let budgetExhausted = false, notReached = 0;
  const permFailCandidates = [];
  for (let ri = 0; ri < rows.length; ri++) {
    if (Date.now() > deadlineMs) { budgetExhausted = true; notReached = rows.length - ri; break; }
    const row = rows[ri];
    processed++;
    try {
      let prev = null;
      try {
        prev = row.last_state ? JSON.parse(row.last_state) : null;
        if (typeof prev !== 'object' || Array.isArray(prev)) prev = null;
      } catch { prev = null; }
      if (half && !prev) { unchanged++; continue; }
      let passes;
      try {
        passes = JSON.parse(row.passes);
        if (!Array.isArray(passes)) throw new Error('bad_passes');
      } catch {
        // 不記 JSON 解析錯誤內容，以免把清單帶進 log。
        console.error(`[cron ${tag}] 清單無法解析 token=${String(row.token).slice(0, 8)}…`);
        if (!half) await env.DELAY_DB.prepare('DELETE FROM trackside_bindings WHERE token=?').bind(row.token).run();
        continue;
      }
      const ups = tsUpcoming(passes, delays, delayAtMs, nowMs);
      const why = tsShouldEnd(nowMs, row.end_ms, ups);
      if (why) {
        if (half) { unchanged++; continue; }
        await metroWaitPushEnd(env, jwt, row, tsEndState(prev, nowMs), Math.floor(nowMs / 1000), why, 'ts-push');
        await env.DELAY_DB.prepare('DELETE FROM trackside_bindings WHERE token=?').bind(row.token).run();
        ended++;
        continue;
      }
      const state = tsContentState(ups, delayAtMs, nowMs);
      if (!tsShouldPush(prev, state, row.tick_mode)) { unchanged++; continue; }
      attempted++;
      const body = { aps: { timestamp: Math.floor(nowMs / 1000), event: 'update', 'content-state': state } };
      const staleDate = tsStaleDateSec(state);
      if (staleDate != null) body.aps['stale-date'] = staleDate;
      const r = await laApnsSend(env, jwt, row.token, body, row.apns_env);
      if (r.retried) apnsRetried++;
      if (r.ok) {
        await env.DELAY_DB.prepare('UPDATE trackside_bindings SET last_state=?, apns_env=?, fail_streak=0 WHERE token=?')
          .bind(JSON.stringify(state), r.envName, row.token).run();
        sent++;
        continue;
      }
      if (half) {
        console.error(`[cron ${tag}] APNs 非 2xx(不記失敗次數,留給每分鐘那一輪): status=${r.status} reason=${r.reason || '(無法解析)'} env=${r.envName} token=${String(row.token).slice(0, 8)}…`);
        continue;
      }
      const failStreak = (Number(row.fail_streak) || 0) + 1;
      await env.DELAY_DB.prepare('UPDATE trackside_bindings SET fail_streak=? WHERE token=?').bind(failStreak, row.token).run();
      console.error(`[cron ts-push] APNs 非 2xx: status=${r.status} reason=${r.reason || '(無法解析)'} env=${r.envName}${r.retried ? '(已試過另一個環境)' : ''} token=${String(row.token).slice(0, 8)}…`);
      if (r.status === 403 && !laJwtReset()) console.error('[cron ts-push] 403 但 provider token 仍在 20 分鐘冷卻期內,本輪沿用快取的 JWT');
      if (LA_PERM_FAIL_REASONS.has(r.reason)) permFailCandidates.push({ token: row.token, streak: failStreak });
    } catch (e) {
      console.error(`[cron ${tag}] 單列處理失敗(不影響其他列)token=${String(row.token).slice(0, 8)}… :`, e?.name || 'Error');
    }
  }
  if (budgetExhausted) {
    console.error(`[cron ${tag}] 本輪預算用盡:已用 ${Date.now() - nowMs} 毫秒(截止 ${deadlineMs - nowMs} 毫秒),rows=${rows.length} 中還有 ${notReached} 列本輪未處理`);
  }
  if (half) {
    console.log(`[cron ${tag}] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent} ended=0 unchanged=${unchanged} dropped=0 apnsRetry=${apnsRetried}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
    return { sent, ended: 0, dropped: 0, handoff: null };
  }
  // 與既有推播共用永久失敗熔斷門檻，避免設定錯誤時整批刪卡。
  const breakerRatio = attempted ? permFailCandidates.length / attempted : 0;
  const breakerTripped = (attempted >= LA_BREAKER_MIN_ATTEMPTED && breakerRatio >= LA_BREAKER_RATIO)
                      || (attempted >= LA_BREAKER_ALL_FAIL_MIN && permFailCandidates.length === attempted);
  const toDelete = breakerTripped ? permFailCandidates.filter(c => c.streak >= LA_FAIL_STREAK_MAX) : permFailCandidates;
  const heldBack = permFailCandidates.length - toDelete.length;
  if (breakerTripped) {
    console.error(`[cron ts-push] 熔斷觸發:本輪 ${permFailCandidates.length}/${attempted} 列回報永久失敗 reason,暫緩刪除其中 ${heldBack} 列(連續失敗輪數 ${JSON.stringify(permFailCandidates.map(c => c.streak))},上限 ${LA_FAIL_STREAK_MAX})`);
  }
  for (const c of toDelete) {
    await env.DELAY_DB.prepare('DELETE FROM trackside_bindings WHERE token=?').bind(c.token).run();
    dropped++;
  }
  console.log(`[cron ts-push] tick 完成: rows=${rows.length} attempted=${attempted} sent=${sent} ended=${ended} unchanged=${unchanged} dropped=${dropped} apnsRetry=${apnsRetried}${heldBack ? ` heldBack=${heldBack}(熔斷)` : ''}${budgetExhausted ? ` budgetExhausted(未處理 ${notReached} 列)` : ''}`);
  // 換班依時間推進，即時資料為 null 仍需把工作交給半分鐘輪。
  return { sent, ended, dropped, handoff: processed ? { live } : null };
}

function tracksidePushWithHalf(env, ctx, baseUrl, sleep) {
  return waitCardHalfMinute('ts-push', () => tracksidePushAll(env, ctx, baseUrl),
    half => tracksidePushAll(env, ctx, baseUrl, half), sleep);
}
// 跟車卡進站軌道契約:行駛中的列每分鐘推一發還不夠(圖不會自己動),比照等車卡加半分鐘那一輪
// ——第一輪把 live/liveDown/liveAgeSec 與 now 交下去(見 laPushAll 的 handoff),第二輪零上游
// 呼叫、只挪行駛中的車一格。共用同一組 30/40/55 秒常數,理由見 waitCardHalfMinute 上面的長註解。
function laPushWithHalf(env, ctx, baseUrl, sleep) {
  return waitCardHalfMinute('la-push', () => laPushAll(env, ctx, baseUrl),
    half => laPushAll(env, ctx, baseUrl, half), sleep);
}

// 今日準點/誤點榜(唯讀查 D1):每班車一列=今天最新一筆事件(obs_at 最大)+今天整體 max(delay_max)。
// 用視窗函式在 SQL 端聚合(絕不把全日事件撈回 JS 再算);空表優雅回空陣列。
async function todayBoard(request, env) {
  const cacheKey = new Request(new URL('/api/today-board', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const date = twToday();
    const rs = await env.DELAY_DB.prepare(
      'SELECT train_no, sta, status, delay, obs_at, dmax FROM (' +
      ' SELECT train_no, sta, status, delay, obs_at,' +
      ' ROW_NUMBER() OVER (PARTITION BY train_no ORDER BY obs_at DESC) AS rn,' +
      ' MAX(delay_max) OVER (PARTITION BY train_no) AS dmax' +
      ' FROM tra_station_events WHERE service_date=?' +
      ') WHERE rn=1 ORDER BY train_no'
    ).bind(date).all();
    const trains = (rs.results || []).map(r => ({ no: r.train_no, sta: r.sta, status: r.status, delay: r.delay, delayMax: r.dmax, at: r.obs_at }));
    return await jsonResCached(edge, cacheKey, { date, trains }, 200, 'public, s-maxage=120, stale-while-revalidate=300');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=30');
  }
}

// 週末／連假活動(唯讀,只讀靜態資產,不碰 D1 也不打上游)。
// 這一支是【唯一】一份假期與活動的判斷:weekend.html、index.html 的入口列與(批次 3 的)
// 推播文案都吃它,不各自重算——兩份實作會慢慢長歪,而「兩邊一致」拿自己驗自己是零資訊。
// 快取 30 分鐘:活動資料一天最多被策展改幾次,而連假當天的頁面不需要更即時。
async function weekendBoard(request, env) {
  // 🔴 快取金鑰必須帶台北營運日:回應的內容【整個都是「今天」的函數】(span 是從今天往後找的
  // 第一段假期,活動也是照那個區間篩的)。金鑰只有路徑時,跨日之後邊緣仍可能送出昨天算的區間
  // ——週日 23:50 存進去的 body 說 span 是 09/05–09/06,週一 00:10 還在送同一份。
  // 核心層特地把「今天」錨定在台北時間就是為了避開這件事,金鑰不帶日期等於把它繞掉。
  // 帶了日期之後,跨日的第一發必然 miss、重算,而同一天內仍然共用同一份(s-maxage 照舊)。
  const today = twDayStr(Date.now());
  const cacheKey = new Request(new URL('/api/weekend?d=' + today, request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const [dayTypes, eventsDoc, names] = await Promise.all([
      trtcLedgerAssetJson(env, 'data/tw_daytype.json'),
      trtcLedgerAssetJson(env, 'data/events.json'),
      trtcLedgerAssetJson(env, 'data/holiday_names.json').catch(() => ({})),
    ]);
    const span = nextHolidaySpan(today, dayTypes);
    if (!span) return jsonRes({ error: 'no_span' }, 503, 'public, s-maxage=300');
    const body = weekendBody(today, span, eventsDoc, names);
    return await jsonResCached(edge, cacheKey, body, 200,
      'public, s-maxage=1800, stale-while-revalidate=3600');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=30');
  }
}

// ── 網站衛星底圖的 Esri token 下發 ────────────────────────────────────────────
// 為什麼要有這條：token 一定得送到瀏覽器才用得了，所以這裡**不是在保密**。它解決的是另外兩件事：
//   (1) 不寫進 index.html——這個 repo 是公開的，寫死等於連同 git 歷史一起推上 GitHub 給爬蟲撿
//       （2026-07-25 commit 5aab5c4 就是這樣外流了一把，32 小時後才發現）；
//   (2) 換 key 只要 `wrangler secret put ESRI_WEB_TOKEN`，不必重新部署整站。
// 真正的濫用防線是 Esri 後台的 referrer 白名單（瀏覽器抓圖磚會帶 Referer，擋得住盜用；
// 原生 App 不送 Referer，所以 App 那把是另一把 key、另外管控）。
// 未設 secret → 404，前端據此把「衛星」鈕整顆藏掉，不讓使用者點到一片白圖。
async function basemapToken(request, env) {
  if (!env.ESRI_WEB_TOKEN) return jsonRes({ error: 'not_configured' }, 404, 'no-store');
  // 這條無從要求憑證（token 本來就得送到瀏覽器才用得了），所以只剩按來源 IP 節流可做：擋掉
  // 「拿它當公用 token 水龍頭迴圈抽取」——抽走的每一把都會去打我們計費的 Esri 額度。
  // 60 次/分鐘對真人綽綽有餘：前端整個 session 只取一次，取不到才重試。
  // 注意這是縱深防禦不是閘門：一個人只要成功拿到一次就夠了，真正的濫用防線仍是 Esri 後台的
  // referrer 白名單（原生 App 不送 Referer，故 App 另用一把 key）。
  if (await rateLimited(env.BASEMAP_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  // 全站同一個值，放邊緣快取省 Worker 呼叫；max-age 壓在 5 分鐘讓輪替後很快生效。
  return jsonRes({ esri: env.ESRI_WEB_TOKEN }, 200, 'public, max-age=300, s-maxage=300');
}

// ── 街道底圖來源開關(L1 遠端退路)────────────────────────────────────────────
// 為什麼要有這條:App 的底圖來源若寫死在 bundle 裡,OpenFreeMap 一旦停擺/變慢/改條款,
// 使用者手上就是一片空白地圖,而修法要出版本＋等審查(以天計)。這條讓來源變成「開機問一句」,
// 改一個環境變數就能把所有已裝機的 App 換回 Stadia raster,不必出版本。
//
// 刻意做成極小回應並放邊緣快取:它每次開機都會被呼叫,但同一個 colo 5 分鐘只回源一次。
// max-age 取 300 而不是更長——這條的存在意義就是「出事時快速反應」,快取越長反應越慢,
// 而回應只有幾十 bytes,短快取的成本可以忽略(同 basemap-token 的取捨)。
//
// 🔴 前端契約:這條**永遠不可以擋住地圖**。App 端一律先用本地快取(或 bundle 內建預設)把地圖畫出來,
// 這個請求只在背景更新快取、下次開機才生效——否則我們自己就變成新的單點故障,
// 那比 OpenFreeMap 掛掉還糟(至少 OFM 掛掉只影響底圖,這條掛掉會影響開機)。
async function basemapSrc(request, env) {
  // 只認得這兩個值,其餘(含未設定、拼錯、被改成奇怪的字)一律回 'ofm'。
  // 預設必須是「不計費的那個」:環境變數手滑不該把所有裝置靜默切到計量底圖上,
  // 那種錯誤沒有任何畫面訊號,只會在一個月後變成帳單。
  const street = env.BASEMAP_STREET_SRC === 'stadia' ? 'stadia' : 'ofm';
  // 強制更新閘門的遠端值(2026-08-22,App 1.4.9 起會讀):低於這個版號的 App 開機被
  // 全螢幕擋下要求更新。啟用場景=換底圖供應商/廢舊端點後,把還在燒已淘汰資源的長尾
  // 版本擋下來(Stadia 一課:≤1.4.7 構不到,只能等自然更新——這欄就是下次的構得到)。
  // 沒設定=null=不擋;格式驗過才下發,手滑塞怪值寧可當沒設(App 端 fail-open 再擋一層)。
  const minAppVersion = typeof env.MIN_APP_VERSION === 'string' && /^\d+(\.\d+)*$/.test(env.MIN_APP_VERSION.trim())
    ? env.MIN_APP_VERSION.trim() : null;
  return jsonRes({ street, minAppVersion }, 200, 'public, max-age=300, s-maxage=300');
}

// ── 街道底圖退場埋點(L2 的觀測半邊,2026-09-03)────────────────────────────────
// 為什麼要有這條:L2(index.html 的 ofmWatch)判定 OpenFreeMap 載不出來時,App 會當場退回
// Stadia raster、整個 session 都留在計費底圖上;網站則跳「街道底圖載入異常」提示。在此之前
// 這件事只在使用者的 console 留一行 warn——全體使用者裡有多少人正在燒 Stadia,一個數字都沒有
// (實機在 WiFi 上就中過一次,重開才回到 OFM)。前端在 fail 那一刻
// 打一發到這裡(index.html 的 ofmFailBeacon),這裡只做一件事:寫一筆 Analytics Engine 資料點。
//
// 寫進 USAGE(railisland_usage)而不是 TRAFFIC:TRAFFIC 本來就會按端點記到 basemap-fallback 的
// 請求數(免費的分子),但「為什麼退」(逾時或錯誤)、退場當下的 zoom 只有這條知道。
// 欄位形狀刻意與 tra-live 那筆對齊:blob1 是列的種類('ofmfail',與 cam 的四個值互斥,算前景分鐘
// 的查詢用 blob1 排除即可)、blob2 仍是裝置(m|d)、blob3 來源(app|web,依 Origin 判,與 TRAFFIC
// 同一把尺)、blob4 原因(slow|error|na)、double1 zoom。
// 分母:App 每次開機都打一次 /api/basemap-src(L1),兩者相除就是「每次開機的退場率」
// ——查法:node scripts/usage_ofm_fallback.mjs。
//
// 🔴 觀測絕不可影響服務:寫入失敗整段吞掉,回應永遠是同一個 200;前端那半也是 fire-and-forget。
// 限流借 BASEMAP_LIMITER(60/分鐘/IP,fail-open):真人一個 session 最多一兩發,這道只是別讓人拿它灌假資料。
async function basemapFallback(request, env) {
  if (await rateLimited(env.BASEMAP_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (env.USAGE) {
    try {
      const u = new URL(request.url);
      const whyRaw = u.searchParams.get('why');
      const why = whyRaw === 'slow' || whyRaw === 'error' ? whyRaw : 'na';
      const z = parseInt(u.searchParams.get('z'), 10);
      const dev = /Mobile/.test(request.headers.get('user-agent') || '') ? 'm' : 'd';
      const plat = APP_ORIGINS.has(request.headers.get('Origin') || '') ? 'app' : 'web';
      env.USAGE.writeDataPoint({ blobs: ['ofmfail', dev, plat, why], doubles: [isNaN(z) ? 0 : z], indexes: ['ofmfail'] });
    } catch (e) {}
  }
  return jsonRes({ ok: true }, 200, 'no-store');
}

// ── 衛星底圖的第二種計費方式：basemap session ────────────────────────────────
// Esri 兩種計價擇一：按張數，或按 session（一顆管 12 小時、期間圖磚無限）。
// 兩者有個損益兩平點：一顆 session 要涵蓋夠多張圖磚才划算——所以前端刻意
// 不是一開站就換，而是等這個客戶端在衛星上真的載超過 SAT_SESSION_AT 張才來要，
// 讓「瞄一眼就走」的人留在按張數那邊（見 index.html 的 satTileLoaded）。
//
// 為什麼由 Worker 代開而不是前端自己打 Esri：網站那把金鑰有 referrer 白名單，而
// sessions/start 這個端點是真的會驗 referer 的（實測不帶或帶錯都回 401/498），Worker 端沒有
// 瀏覽器 Referer，得自己補上。順帶好處是 API 金鑰不必為了這條再往外送一次。
// 一天最多開幾顆：比 2026-12-08 量到的尖峰日留了餘裕（根據在 docs/bounty/lanes/sec-mid-1208-handoff.md）。
const BASEMAP_SESSION_DAILY = 1500;
async function basemapSession(request, env) {
  if (!env.ESRI_WEB_TOKEN) return jsonRes({ error: 'not_configured' }, 404, 'no-store');
  // 每顆 session 都要錢，所以這條比 basemap-token 更該節流（那條抽再多次也只是同一個值）。
  // 🔴 2026-08-04 稽核後收緊：改用專屬的 BASEMAP_SESSION_LIMITER（5/分鐘，見 wrangler.jsonc 註解）。
  // 合法客戶端每 12 小時才要一顆，共用 60/分鐘那條等於對「每次呼叫都計費」的端點開了 86,400/日的門。
  // 兩層保險：
  //  · `|| env.BASEMAP_LIMITER` —— 新 binding 萬一沒部署成功，退回舊的 60/分鐘，**絕不會變成無限制**
  //    （rateLimited() 對缺席的 limiter 是回 false 放行的，所以這個 fallback 不是裝飾）。
  //  · failClosed=true —— limiter 自己拋錯時視同已達上限。方向是刻意的：擋下來只是退回按張數計價
  //    （前端 .catch 會安靜留在原本的計價，衛星照常顯示），放行則是無上限地開計費 session。
  if (await rateLimited(env.BASEMAP_SESSION_LIMITER || env.BASEMAP_LIMITER, request, true))
    return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  // 全站每日總量：上面的節流是每個來源各算各的，這個數字才是「一天最多替人開幾顆」的上界。
  // 到了照樣回 429——前端安靜留在按張數計價，衛星照常顯示，隔天（台北日）重開。
  if (!(await dayBudgetTake(env, 'basemap_session', 1, BASEMAP_SESSION_DAILY)))
    return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  try {
    const r = await fetch(
      'https://basemapstyles-api.arcgis.com/arcgis/rest/services/styles/v2/sessions/start'
      + '?styleFamily=arcgis&token=' + encodeURIComponent(env.ESRI_WEB_TOKEN),
      { headers: { referer: 'https://railisland.tw/' }, redirect: 'manual' });   // C-1:見檔頭 redirect 政策
    const d = await r.json();
    // 失敗一律回 502 不回顯上游 body——那裡面可能帶著我們送出去的 token 片段。
    if (!r.ok || !d || !d.sessionToken) return jsonRes({ error: 'upstream' }, 502, 'no-store');
    // 每個客戶端要自己的一顆（官方定義是「單一使用者的單一應用程式」），所以絕不可快取。
    return jsonRes({ sessionToken: d.sessionToken, endTime: d.endTime }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'upstream' }, 502, 'no-store');
  }
}

// 刪帳號時一併刪除這個 uid 的正式與 Sandbox 資格文件——2026-08-04 整合稽核 Important 4：
// 舊版 /api/account-delete 只刪 RevenueCat customer 與 D1 校正資料，entitlements/{uid} 留著不動。
// 兩個問題：(1) 揭露不實——條款／隱私政策承諾刪除帳號會清掉軌島保存的資料，這份文件卻繼續存在；
// (2) 資格殘留——文件本身就是雲端同步的付費牆憑據（firestore.rules 的 hasActiveEntitlement()
// 直接讀它），帳號已經不存在，不該再留一份「這個 uid 有權寫雲端資料」的文件。
//
// 用單純 DELETE、不做 CAS：writePlusEntitlement() 的 compare-and-set 解的是「兩個 writer 各自在
// 不同時間點查到不同真相，互相覆蓋」；這裡只有一個動作（刪除），沒有「舊真相」可比，硬套 CAS
// 只是白多一次 GET。200（真的刪到）與 404（本來就不存在）都是「現在沒有這份文件」這個目標狀態，
// 兩者都算成功——冪等是這支函式存在的理由。故意不去查證 Firestore 對「刪除不存在的文件」實際會
// 回 200 還是 404：兩種都接受，不必依賴對第三方行為的假設。
//
// 這裡不呼叫、也不修改 writePlusEntitlement／checkPlusEntitlement／plusStatus／
// revenueCatWebhook——那一帶是另一個並行批次的地界，此函式只透過 getFirestoreAccessToken／
// firestoreConfigured／validFirestoreDocumentId 這幾支底層工具函式，不動它們的邏輯。
async function deletePlusEntitlement(uid, env, nowMs = Date.now(), entitlementEnvironment = RC_ENV_PRODUCTION) {
  if (!validFirestoreDocumentId(uid)) throw new Error('invalid entitlement uid');
  const token = await getFirestoreAccessToken(env, nowMs);
  const project = encodeURIComponent(env.FIRESTORE_PROJECT_ID);
  const documentId = encodeURIComponent(uid);
  const collection = PLUS_ENTITLEMENT_COLLECTION[plusEnvironment(entitlementEnvironment)];
  const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}/${documentId}`;
  const response = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'manual',                                        // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
  });
  if (response.ok || response.status === 404) return { deleted: true };
  throw new Error(`firestore entitlement delete ${response.status}`);
}

// 自製列車、開列車紀錄與機務段的雲端文件（users/{uid}/data/mytrains、drive、depot）。其他 kind 由客戶端逐一刪，舊版 App 不認得這三個 kind，
// 用舊版刪帳號時文件會留下來，所以在這裡用伺服器權限刪。正式與 Sandbox 兩邊都刪；200 與 404 都算成功，理由同上。
async function deleteCloudDocs(uid, env, nowMs = Date.now()) {
  if (!validFirestoreDocumentId(uid)) throw new Error('invalid cloud data uid');
  const token = await getFirestoreAccessToken(env, nowMs);
  const project = encodeURIComponent(env.FIRESTORE_PROJECT_ID);
  const documentId = encodeURIComponent(uid);
  for (const collection of ['users', 'sandboxUsers']) for (const kind of ['mytrains', 'drive', 'depot']) {
    const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}/${documentId}/data/${kind}`;
    const response = await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'manual',                                      // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    });
    if (!(response.ok || response.status === 404)) throw new Error(`firestore ${kind} delete ${response.status}`);
  }
}

// 刪除帳號時清除「我們這邊」的伺服器資料：RevenueCat customer ＋ D1 的懸賞校正旅程資料
// ＋資格文件（見上方 deletePlusEntitlement）。
// Secret API key 只能存在 Worker runtime；先以 Firebase Auth REST lookup 驗證呼叫者的 ID token，
// 再只刪除該 token 自己的 uid，不接受前端傳 customer id／actor，避免知道別人 uid 就能刪除對方資料。
//
// 🔴 2026-07-29 稽核抓到的洞：舊版只刪 RevenueCat，D1 的 bounty_samples／bounty_claims／
// bounty_points 完全沒碰——那裡面是路線、乘車日期、車次與沿線時間／速度，而且匿名 actor 在登入時
// 會被 bountyMerge 改名成 Firebase uid，所以刪帳號之後那些列還原封不動掛在同一個 uid 底下。
// 「刪除帳號會刪掉什麼」是寫在隱私政策與 App 送審說明裡的承諾，實際行為對不上就是三者不一致。
//
// 🔴 順序與閘門也一起改了：舊版在 RevenueCat 未設定時直接 503，於是「沒設 RevenueCat 的環境」
// 連帶把校正資料也刪不掉。現在必要條件只有 FIREBASE_WEB_API_KEY（沒有它就無法確認你是誰，
// 不可能安全地刪任何東西）；RevenueCat 未設定＝沒有購買資料可刪，不是錯誤。
async function deleteAccountData(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  // 同 delayHistory:擋在 Firebase／RevenueCat 呼叫前面。刪帳號是一次性動作,5 次/分鐘已經很寬。
  if (await rateLimited(env.DELETE_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (!env.FIREBASE_WEB_API_KEY)
    return jsonRes({ error: 'account deletion service is not configured' }, 503, 'no-store');
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i), idToken = match && match[1];
  if (!idToken || idToken.length > 4096) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
  // body 是選配的：舊版前端不送 body，解析失敗就當沒帶（見 bountyPurgeUid 對 deviceActor 的說明）。
  let deviceActor = null;
  try { const j = await request.json(); if (j && isActorId(j.actor)) deviceActor = String(j.actor); } catch (e) {}
  try {
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }),
      redirect: 'manual',                                      // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    });
    if (!lookup.ok) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
    const identity = await lookup.json(), uid = identity && identity.users && identity.users[0] && identity.users[0].localId;
    if (!uid || typeof uid !== 'string') return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
    // 校正資料先刪：它是這支端點唯一「就在我們自己資料庫裡」的個資，不該被第三方服務有沒有設定
    // 綁架。失敗就整支回錯，讓前端保留帳號不刪——寧可使用者再按一次，也不要回報「已刪除」
    // 卻留著資料（那正是這次稽核抓到的那種不一致）。
    let purged;
    try { purged = await bountyPurgeUid(env, uid, deviceActor); }
    catch (e) { return jsonRes({ error: 'calibration data deletion failed' }, 502, 'no-store'); }
    // AI 一句話排行程：問過的話、試用次數、用量（表還沒建當作沒有資料）。
    try { await tripAskPurge(env, uid); }
    catch (e) { return jsonRes({ error: 'trip ai data deletion failed' }, 502, 'no-store'); }
    // 事故回報：回覆過的現況與信用紀錄（事件本身不含身分，留著）。
    try { await incidentPurge(env, uid); }
    catch (e) { return jsonRes({ error: 'incident data deletion failed' }, 502, 'no-store'); }
    if (env.REVENUECAT_PROJECT_ID && env.REVENUECAT_V2_SECRET_KEY) {
      const rc = await fetch(`https://api.revenuecat.com/v2/projects/${encodeURIComponent(env.REVENUECAT_PROJECT_ID)}/customers/${encodeURIComponent(uid)}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${env.REVENUECAT_V2_SECRET_KEY}`, Accept: 'application/json' },
        redirect: 'manual',                                    // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
      });
      // 從未開過購買頁的帳號可能沒有 RevenueCat customer；404 代表已達成「沒有資料可刪」。
      if (!(rc.ok || rc.status === 404)) return jsonRes({ error: 'purchase profile deletion failed' }, 502, 'no-store');
    }
    // 🔴 2026-08-04 整合稽核 Important 4（批二-C）：刪除資格文件，見上方 deletePlusEntitlement()
    // 完整說明。刻意排在 RevenueCat customer 刪除之後、回應之前——這裡要交代的是刪除之後的競態：
    // 一則在途的 RevenueCat webhook，或使用者裝置上還沒死透的 /api/plus-status 呼叫（Firebase
    // Auth 帳號要等到這支端點回應後、前端才會呼叫 deleteUser()，見 index.html accountDelete()
    // 的呼叫順序；已核發的 ID token 在那之後通常還會再活約一小時），都可能在我們刪掉這份文件之後
    // 重新查一次 RevenueCat 並把文件寫回去（那兩條路徑不屬於這個批次的地界，不能改）。這個競態
    // 結構上無法完全關閉：關閉需要 plus-status／webhook 知道「這個 uid 剛被刪過帳號」，但它們的
    // 契約就是「重查即時真相」，加一個那樣的旁路等於改了不該碰的邏輯。
    // 兩種先後順序裡選「先刪 RevenueCat customer、後刪資格文件」：此時若真的撞上競態重新查
    // RevenueCat，查到的會是「這個 customer 已經不存在」——fetchRevenueCatSubscriptions() 對第 1
    // 頁 404 的既有處理是視同無訂閱——最壞只會重新寫出一份 active:false 的文件（揭露上不乾淨，
    // 但不是可以拿來當付費憑據的文件）；顛倒過來的話，競態抓到的會是真的還在生效的訂閱，可能
    // 重新寫出 active:true，那份文件從此不會再被這支端點碰第二次。
    // 未設定 Firestore 時跳過、不當錯誤：沒有 service account 就不可能有任何 writer 寫出過資格
    // 文件，道理與上面「未設定 RevenueCat＝沒有購買資料可刪」相同。真的失敗（非 404）則整支回錯
    // 並記 log——刪除失敗不能被靜默吞掉，寧可讓使用者以為要重按一次，也不要回報「已刪除」卻留著
    // 一份還能通過 firestore.rules 資格檢查的文件。
    if (firestoreConfigured(env)) {
      try {
        await deletePlusEntitlement(uid, env, Date.now(), RC_ENV_PRODUCTION);
        await deletePlusEntitlement(uid, env, Date.now(), RC_ENV_SANDBOX);
      } catch (e) {
        console.error('[plus-entitlement] account-delete entitlement deletion failed:', String(e && e.message || e));
        return jsonRes({ error: 'entitlement deletion failed' }, 502, 'no-store');
      }
      try { await deleteCloudDocs(uid, env, Date.now()); }
      catch (e) {
        console.error('[account-delete] cloud data deletion failed:', String(e && e.message || e));
        return jsonRes({ error: 'cloud data deletion failed' }, 502, 'no-store');
      }
    }
    return jsonRes({ ok: true, deleted: purged }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'account deletion service unavailable' }, 502, 'no-store');
  }
}

// ══ 公車轉乘：軌島全部客運鐵路／捷運／輕軌車站 ═══════════════════════════
//
// 施工邊界（2026-09-03）：
// - 支援地圖上 541 座客運台鐵／高鐵／林鐵／捷運／輕軌站；manifest 與各站索引由 scripts/build_bus_transfer_index.mjs 產生。
// - 每站獨立資產：Worker 只載使用者正在看的那站，不在冷啟時吞入整包全臺站牌資料。
// - 只有使用者主動打開車站公車資訊時，這支 GET 才查 N1；scheduled()、cron、timer 一律不接。
// - 這支只回答「哪班快到」；A1/A2 車輛位置、車牌與臺北乘載度要等使用者再點一路公車才另行載入。
// - 600m 內無靜態站牌的站照實回 no_nearby_stops，不打空的 TDX query，也不把它偽裝成來源故障。
const BUS_TRANSFER_MANIFEST_PATH = '/data/bus_transfer_stations.json';
const BUS_TRANSFER_COVERAGE = 'all_active_rail_stations';
const BUS_N1_BASE = 'https://tdx.transportdata.tw/api/basic/v2/Bus/EstimatedTimeOfArrival';
const BUS_API_BASE = 'https://tdx.transportdata.tw/api/basic/v2/Bus';
const BUS_SEAT_URL = 'https://tcgbusfs.blob.core.windows.net/blobbus/BusSeatEvent.gz';
const BUS_N1_SELECT = 'RouteUID,RouteID,RouteName,SubRouteUID,SubRouteID,SubRouteName,Direction,StopUID,StopID,EstimateTime,NextBusTime,StopStatus,SrcUpdateTime,UpdateTime';
const BUS_A1_SELECT = 'PlateNumb,RouteUID,RouteID,SubRouteUID,SubRouteID,SubRouteName,Direction,BusPosition,DutyStatus,BusStatus,GPSTime,SrcUpdateTime,UpdateTime';
const BUS_A2_SELECT = 'PlateNumb,RouteUID,RouteID,SubRouteUID,SubRouteID,SubRouteName,Direction,StopUID,StopID,StopName,StopSequence,DutyStatus,BusStatus,A2EventType,GPSTime,TripStartTime,TripStartTimeType,SrcUpdateTime,UpdateTime';
const BUS_S2_SELECT = 'RouteUID,RouteID,SubRouteUID,SubRouteID,Direction,Stops';
const BUS_TRANSFER_RAW_TTL_SEC = 20;
const BUS_TRANSFER_LAST_GOOD_SEC = 3600;
const BUS_ROUTE_STOPS_TTL_SEC = 21600;
// 動態公車上游仍要 single-flight（否則同一站湧入會重複花 TDX 點數／重解大 blob），但不能無限期
// 搭別的 request 留下的 I/O。等待上限保住本次請求；放掉門檻 ≥ 最慢的 60 秒正常節拍，來源卡住時
// 不會比正常情況更密集重打。所有 Map 都存 owner identity，舊輪晚到不得刪掉接手的新輪。
const BUS_INFLIGHT_WAIT_MAX_MS = 12e3;
const BUS_INFLIGHT_RECLAIM_MS = 60e3;
let busTransferManifestMem = null;
const busTransferStationMem = new Map();
const busTransferInflight = new Map();
const busLegInflight = new Map();
const busRouteStopsInflight = new Map();
const busSpotInflight = new Map();

function sharedBusInflight(map, key, start, {
  waitMaxMs = BUS_INFLIGHT_WAIT_MAX_MS,
  reclaimMs = BUS_INFLIGHT_RECLAIM_MS,
  now = Date.now,
} = {}) {
  let ride = map.get(key);
  if (ride && now() - ride.at >= reclaimMs) {
    if (map.get(key) === ride) {
      ride.controller.abort();
      map.delete(key);
    }
    ride = null;
  }
  if (!ride) {
    const controller = new AbortController();
    const mine = { at: now(), controller, p: null };
    map.set(key, mine);
    mine.p = Promise.resolve()
      .then(() => start({ signal: controller.signal, isCurrent: () => map.get(key) === mine }))
      .finally(() => { if (map.get(key) === mine) map.delete(key); });
    ride = mine;
  }
  let timer;
  return Promise.race([
    ride.p,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('bus inflight timeout')),
        Math.max(0, waitMaxMs - (now() - ride.at)));
    }),
  ]).finally(() => clearTimeout(timer));
}

// Cache API 沒有 compare-and-swap：舊 owner 若已進入 edge.put 才被 reclaim，單做 identity check
// 仍有「新 B 先寫完、舊 A 後寫完」而倒退成 A 的 TOCTOU。每個 cache group 將並行寫入編號；
// 舊寫入結束後若看見更新代，就再補寫目前最新 payload，直到自己追上。若舊 I/O 永遠不結束，
// 它也永遠不會覆蓋任何東西；最新一輪不必等它，照常完成。
const busCacheWriteStates = new Map();
let busCacheMutationEpoch = 0;
async function matchBusCache(edge, cacheKey, retry = true) {
  const groupKey = cacheKey.url;
  const epoch = busCacheMutationEpoch;
  const before = busCacheWriteStates.get(groupKey);
  const beforeLatest = before && before.latest;
  // 清除也失敗代表 edge 內容已知不可信；下一輪成功寫入前一律繞過。
  if (before && before.quarantined) return undefined;
  const expected = beforeLatest && beforeLatest.entries.find(entry => entry.key.url === cacheKey.url);
  const hit = await edge.match(cacheKey);
  if (!before) {
    // ABA：match 抓到舊 body 後 pending 的短窗裡，B 可能完整 start→put→state 回收；前後都看不到
    // state。miss 也必須走這條（B 可能剛把 miss 補成 hit）。用全域單調 epoch 看見整段生命週期，
    // 重讀一次；忙碌時最多重試一輪，之後保守 miss。
    if (epoch !== busCacheMutationEpoch) return retry ? matchBusCache(edge, cacheKey, false) : undefined;
    return hit;
  }
  const changed = () => {
    const after = busCacheWriteStates.get(groupKey);
    return after !== before || after.quarantined || after.latest !== beforeLatest;
  };
  if (!hit) return changed() ? (retry ? matchBusCache(edge, cacheKey, false) : undefined) : hit;
  // 最早的 A.put 可能永遠不 settle；B 已成功後 state.pending 仍不會歸零。此時不能永久 bypass
  // B 的有效 cache（會讓每一位訪客都重打 TDX），但也不能接受 A 日後倒灌的舊 body。
  if (!expected) return undefined;
  let body;
  try { body = await hit.clone().text(); } catch (e) { return undefined; }
  if (changed()) return retry ? matchBusCache(edge, cacheKey, false) : undefined;
  return body === expected.body ? hit : undefined;
}
async function orderedBusCachePut(edge, groupKey, entries) {
  busCacheMutationEpoch++;
  let state = busCacheWriteStates.get(groupKey);
  if (!state) {
    state = { generation: 0, pending: 0, latest: null, quarantined: false };
    busCacheWriteStates.set(groupKey, state);
  }
  const mine = { generation: ++state.generation, entries };
  state.latest = mine; state.pending++;
  const write = async payload => {
    for (const entry of payload.entries) {
      await edge.put(entry.key, new Response(entry.body, { headers: entry.headers }));
    }
  };
  const discard = async payload => {
    if (typeof edge.delete !== 'function') return false;
    let ok = true;
    for (const entry of payload.entries) {
      try { await edge.delete(entry.key); } catch (e) { ok = false; }
    }
    return ok;
  };
  let seen = mine;
  try {
    while (true) {
      try {
        await write(seen);
      } catch (error) {
        // 這次 put 可能已先寫進一部分，尤其可能是舊 owner 把 A 蓋回去後，補寫 B 才失敗。
        // Cache API 沒有 rollback；至少清掉整組，讓下次 miss 重抓，絕不把已知倒退值留到長 TTL。
        const discarded = await discard(seen);
        state.quarantined = !discarded;
        // delete 自己也可能卡住；期間若已有更新一代，清除完成後必須再補那一代，不能把它刪掉就走。
        if (state.latest !== seen) { seen = state.latest; continue; }
        throw error;
      }
      if (state.latest === seen) {
        state.quarantined = false;
        break;
      }
      seen = state.latest;
    }
  } finally {
    state.pending--;
    if (!state.pending && !state.quarantined && state.latest === seen && busCacheWriteStates.get(groupKey) === state) {
      busCacheWriteStates.delete(groupKey);
    }
  }
}

// 只記「真的打到 TDX 一次」：20 秒快取命中不會進這裡，所以能直接換算點數。
// doubles = [calls, wire/content-length bytes, decoded JSON bytes]；失敗回應也記一次，
// 因為平臺是否將它納入計次以 TDX 會員中心實際扣點為最終比對。
function recordBusTdxUsage(env, kind, scope, status, bytes = 0, decodedBytes = 0) {
  if (!env.BUS_USAGE) return;
  try {
    env.BUS_USAGE.writeDataPoint({
      blobs: [kind, scope, String(status)],
      doubles: [1, Number(bytes) || 0, Number(decodedBytes) || 0],
      indexes: [kind],
    });
  } catch (e) { /* 觀測絕不得影響使用者查詢 */ }
}

function resetBusTransferCaches() {
  busTransferManifestMem = null;
  busTransferStationMem.clear();
  busTransferInflight.clear();
  busLegInflight.clear();
  busRouteStopsInflight.clear();
  busSpotInflight.clear();
}

async function busTransferManifestData(request, env) {
  if (busTransferManifestMem) return busTransferManifestMem;
  const assetUrl = new URL(BUS_TRANSFER_MANIFEST_PATH, request.url);
  const response = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
  if (!response.ok) throw new Error(`bus transfer manifest asset ${response.status}`);
  const data = await response.json();
  if (!data || data.schemaVersion !== BUS_TRANSFER_SCHEMA || data.coverage !== BUS_TRANSFER_COVERAGE ||
      data.trigger !== 'user_open_only' || data.polling !== false || !data.stations ||
      data.stationCount !== Object.keys(data.stations).length) {
    throw new Error('bus transfer manifest schema mismatch');
  }
  busTransferManifestMem = data;
  return data;
}

async function busTransferStationData(request, env, stationId) {
  const manifest = await busTransferManifestData(request, env);
  const meta = manifest.stations[stationId];
  if (!meta) return { manifest, station: null };
  if (busTransferStationMem.has(stationId)) return { manifest, station: busTransferStationMem.get(stationId) };
  if (!/^[A-Z]+:[A-Za-z0-9_]+$/.test(stationId) ||
      !/^\/data\/bus-transfer\/[A-Za-z][A-Za-z0-9_-]*\.json$/.test(String(meta.asset || ''))) {
    throw new Error('bus transfer station asset path mismatch');
  }
  const assetUrl = new URL(meta.asset, request.url);
  const response = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
  if (!response.ok) throw new Error(`bus transfer station asset ${response.status}`);
  const product = await response.json();
  const station = product && product.station;
  if (!product || product.schemaVersion !== BUS_TRANSFER_SCHEMA || product.coverage !== manifest.coverage ||
      product.trigger !== 'user_open_only' || product.polling !== false || !station || station.id !== stationId ||
      !Array.isArray(station.scopes) || !['indexed', 'no_nearby_stops'].includes(station.coverageState)) {
    throw new Error('bus transfer station schema mismatch');
  }
  busTransferStationMem.set(stationId, station);
  return { manifest, station };
}

function busN1Url(env, scope, stopUids) {
  const base = String(env.BUS_N1_BASE_URL_OVERRIDE || BUS_N1_BASE).replace(/\/$/, '');
  const url = new URL(`${base}/${scope}`);
  const safeUids = [...new Set(stopUids.map(uid => String(uid)).filter(uid => /^[A-Za-z0-9_-]{1,64}$/.test(uid)))];
  if (!safeUids.length || safeUids.length !== stopUids.length) throw new Error('bus transfer invalid StopUID');
  url.searchParams.set('$filter', safeUids.map(uid => `StopUID eq '${uid}'`).join(' or '));
  url.searchParams.set('$select', BUS_N1_SELECT);
  url.searchParams.set('$top', '10000');
  url.searchParams.set('$format', 'JSON');
  return url;
}

function busN1Rows(body) {
  if (Array.isArray(body)) return body;
  return body && Array.isArray(body.EstimatedTimeOfArrivals) ? body.EstimatedTimeOfArrivals : [];
}

// 🔴 TDX 金鑰每秒 10 次（銀級，全站共用一把）。App 的行程規劃一次查詢會在同一秒內對幾個車站各打 N1、
// 再對每條候選路線打 StopOfRoute（一次十幾發）。2026-11-18 18:09:12／18:11:20 實測（BUS_USAGE）：
// 同一秒 S2 回 429 共 10 發、N1 回 2 發，/api/bus-route-stops 因此回 502，公車方案缺一塊。
// 每秒上限是按秒重算的，晚一兩秒重打就會過：只對 429 重試，間隔帶亂數把同一波打散到後面幾秒。
// 有 Retry-After 就照它（上限 BUS_TDX_429_MAX_WAIT_MS）。總等待約 4 秒內，留在 BUS_INFLIGHT_WAIT_MAX_MS 之內。
// 每一發 429 照樣記進 BUS_USAGE。守門人：scripts/verify_bus_tdx_429_retry.mjs。
const BUS_TDX_429_RETRIES = 2;
const BUS_TDX_429_MAX_WAIT_MS = 3000;
function busTdx429Delay(response, attempt) {
  const after = Number(response.headers.get('retry-after'));
  if (Number.isFinite(after) && after > 0) return Math.min(after * 1000, BUS_TDX_429_MAX_WAIT_MS);
  return 1000 * attempt + Math.floor(Math.random() * 1000);
}
function busTdxSleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('aborted'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('aborted')); }, { once: true });
  });
}
// 公車這一族端點（站牌到站、轉乘、路線站序、車輛位置）合起來一天最多對 TDX 發這麼多次請求，429 之後的重打也算。
// 每個站牌、每條路線各有自己的快取，快取鍵的數量就是全台站牌數；節流又是每個來源各算各的，所以另外釘一個全站總量。
// TDX 的額度是全站共用的，公車這邊用量失控會拖累列車動態。
// 數字的根據：比 2026-12-08 量到的尖峰日留了餘裕（根據在 docs/bounty/lanes/sec-mid-1208-handoff.md）。
// 用完之後當天不再打 TDX：還在快取裡的照回，其餘照「上游拿不到」的既有路徑回應；隔天（台北日）重開。
const BUS_TDX_DAILY_CALLS = 6000;
let busTdxBudgetLoggedDay = '';
async function busTdxBudget(env) {
  if (await dayBudgetTake(env, 'bus_tdx', 1, BUS_TDX_DAILY_CALLS)) return;
  const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  if (busTdxBudgetLoggedDay !== day) {
    busTdxBudgetLoggedDay = day;
    console.error(`[bus tdx] 今天公車對 TDX 的請求數到達上限 ${BUS_TDX_DAILY_CALLS},當天不再打 TDX(只回快取)`);
  }
  throw new Error('tdx bus daily budget used up');
}
async function busTdxFetch(env, url, token, signal, kind, scope) {
  for (let attempt = 1; ; attempt++) {
    await busTdxBudget(env);
    const response = await fetch(url, {
      headers: { authorization: 'Bearer ' + token, accept: 'application/json' },
      redirect: 'manual',
      signal,
    });
    if (response.status !== 429 || attempt > BUS_TDX_429_RETRIES) return response;
    recordBusTdxUsage(env, kind, scope, 429, 0, 0);
    try { await response.body?.cancel(); } catch (e) {}
    await busTdxSleep(busTdx429Delay(response, attempt), signal);
  }
}

async function fetchBusN1(env, scopeData, token, signal) {
  const stopUids = (scopeData.stops || []).map(stop => stop.stopUid);
  const response = await busTdxFetch(env, busN1Url(env, scopeData.scope, stopUids), token, signal, 'N1', scopeData.scope);
  if (!response.ok) {
    const contentLength = Number(response.headers.get('content-length'));
    recordBusTdxUsage(env, 'N1', scopeData.scope, response.status, Number.isFinite(contentLength) ? contentLength : 0, 0);
    if (response.status === 401 && !signal?.aborted) tok = null;
    throw new Error(`tdx bus n1 ${response.status} ${scopeData.scope}`);
  }
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); }
  catch (e) { throw new Error(`tdx bus n1 invalid json ${scopeData.scope}`); }
  const decodedBytes = new TextEncoder().encode(text).byteLength;
  const contentLength = Number(response.headers.get('content-length'));
  const bytes = Number.isFinite(contentLength) && contentLength >= 0 ? contentLength : decodedBytes;
  recordBusTdxUsage(env, 'N1', scopeData.scope, response.status, bytes, decodedBytes);
  return { rows: busN1Rows(body), bytes, decodedBytes };
}

function busTransferCacheKey(request, stationId, suffix) {
  const url = new URL(`/api/bus-transfer__${suffix}`, request.url);
  url.searchParams.set('station', stationId);
  return new Request(url.toString(), { method: 'GET' });
}

async function cachedBusTransferRaw(request, env, station) {
  // 偏遠站目前靜態索引沒有 600m 內站牌：這是可回答的資料狀態，不是 API 故障。
  // 不建立空 StopUID filter、不取 OAuth token，也不寫 edge cache。
  if (!station.scopes.length) {
    return { fetchedAt: new Date().toISOString(), rowsByScope: {}, scopeStatus: [], cacheState: 'not_applicable' };
  }
  const edge = caches.default;
  const cacheKey = busTransferCacheKey(request, station.id, 'raw');
  const lastKey = busTransferCacheKey(request, station.id, 'lastgood');
  try {
    const hit = await matchBusCache(edge, cacheKey);
    if (hit) return { ...(await hit.json()), cacheState: 'hit' };
  } catch (e) { /* workers.dev／測試環境 cache 不可用時，仍可直查 */ }

  return await sharedBusInflight(busTransferInflight, station.id, async ({ signal, isCurrent }) => {
    let settled;
    try {
      const token = await getToken(env); // 兩個 scope 共用同一把 token，避免冷啟並行重複打 OAuth。
      settled = await Promise.allSettled(station.scopes.map(scopeData => fetchBusN1(env, scopeData, token, signal)));
    } catch (error) {
      settled = station.scopes.map(() => ({ status: 'rejected', reason: error }));
    }
    const rowsByScope = {};
    const scopeStatus = [];
    let successfulScopes = 0;
    for (let i = 0; i < station.scopes.length; i++) {
      const scope = station.scopes[i].scope;
      const result = settled[i];
      if (result.status === 'fulfilled') {
        successfulScopes += 1;
        rowsByScope[scope] = result.value.rows;
        scopeStatus.push({ scope, state: 'live', rows: result.value.rows.length, bytes: result.value.bytes, decodedBytes: result.value.decodedBytes });
      } else {
        rowsByScope[scope] = [];
        scopeStatus.push({ scope, state: 'unavailable', rows: 0, bytes: 0, decodedBytes: 0 });
      }
    }
    if (!successfulScopes) {
      try {
        const last = await edge.match(lastKey);
        if (last) return { ...(await last.json()), cacheState: 'last_good' };
      } catch (e) { /* 沒有最後成功值就照下方丟錯 */ }
      throw new Error('tdx bus n1 all scopes unavailable');
    }
    const raw = { fetchedAt: new Date().toISOString(), rowsByScope, scopeStatus };
    const body = JSON.stringify(raw);
    if (isCurrent()) {
      try {
        await orderedBusCachePut(edge, cacheKey.url, [
          { key: cacheKey, body, headers: { 'content-type': 'application/json', 'cache-control': `public, s-maxage=${BUS_TRANSFER_RAW_TTL_SEC}` } },
          { key: lastKey, body, headers: { 'content-type': 'application/json', 'cache-control': `public, s-maxage=${BUS_TRANSFER_LAST_GOOD_SEC}` } },
        ]);
      } catch (e) { /* 快取失敗不可讓使用者的主動查詢一起失敗 */ }
    }
    return { ...raw, cacheState: 'miss' };
  });
}

async function busTransfer(request, env) {
  // 🔴 2026-09-11 補掛：這支與 /api/bus-leg-live 自上線起一個 limiter 都沒有，而它們的 TDX 成本
  // 隨【請求參數】線性上升（不同站牌＝不同快取鍵＝各打一次 N1），與 tra-live／metro-live 那種
  // 「成本 = TTL × colo 數、與請求數無關」的固定成本輪詢性質完全不同。實測無節流時一支腳本
  // 每 20 秒掃 239 站 ＝ 926 點/天、瞬間 15.9 次/秒超過金鑰每秒上限 ⇒ 共用金鑰被 429，
  // 台鐵與捷運即時會一起掛。fail-open（不帶 failClosed）：唯讀查詢，limiter 自己壞掉不該關掉功能。
  if (await rateLimited(env.BUS_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const url = new URL(request.url);
  const stationId = url.searchParams.get('station') || '';
  let product;
  try { product = await busTransferStationData(request, env, stationId); }
  catch (e) { return jsonRes({ error: 'bus transfer index unavailable' }, 503, 'no-store'); }
  const { manifest, station } = product;
  if (!station) return jsonRes({ error: 'unsupported station', coverage: manifest.coverage, stationCount: manifest.stationCount }, 400, 'no-store');
  try {
    const raw = await cachedBusTransferRaw(request, env, station);
    const result = resolveStationN1({ pilotStation: station, rowsByScope: raw.rowsByScope, nowMs: Date.now() });
    const noNearbyStops = station.coverageState === 'no_nearby_stops';
    return jsonRes({
      ...result,
      pilotOnly: false,
      coverage: manifest.coverage,
      staticGeneratedAt: manifest.generatedAt,
      nearbyStopCount: station.nearbyStopCount,
      live: {
        state: noNearbyStops ? 'no_nearby_stops' : (raw.scopeStatus.every(scope => scope.state === 'live') ? 'live' : 'partial'),
        fetchedAt: raw.fetchedAt,
        cache: raw.cacheState,
        scopes: raw.scopeStatus,
        scheduleFallback: 'not_implemented',
      },
    }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'bus transfer live unavailable', pilotOnly: false, coverage: manifest.coverage, ...(env.BUS_TRANSFER_DEBUG ? { detail: String(e && e.message || e) } : {}) }, 502, 'no-store');
  }
}

function busDynamicUrl(env, kind, arrival) {
  const base = String(env.BUS_API_BASE_URL_OVERRIDE || BUS_API_BASE).replace(/\/$/, '');
  const url = new URL(`${base}/${kind}/${arrival.scope}`);
  const safe = value => String(value || '').replace(/'/g, "''");
  const filters = [`RouteUID eq '${safe(arrival.routeUid)}'`];
  if (arrival.subRouteUid) filters.push(`SubRouteUID eq '${safe(arrival.subRouteUid)}'`);
  if (arrival.direction === 0 || arrival.direction === 1) filters.push(`Direction eq ${arrival.direction}`);
  url.searchParams.set('$filter', filters.join(' and '));
  url.searchParams.set('$select', kind === 'RealTimeByFrequency' ? BUS_A1_SELECT : BUS_A2_SELECT);
  url.searchParams.set('$top', '1000');
  url.searchParams.set('$format', 'JSON');
  return url;
}

async function fetchBusDynamic(env, kind, arrival, token, signal) {
  await busTdxBudget(env);
  const response = await fetch(busDynamicUrl(env, kind, arrival), {
    headers: { authorization: 'Bearer ' + token, accept: 'application/json' },
    redirect: 'manual',
    signal,
  });
  if (!response.ok) {
    const contentLength = Number(response.headers.get('content-length'));
    recordBusTdxUsage(env, kind === 'RealTimeByFrequency' ? 'A1' : 'A2', arrival.scope, response.status, Number.isFinite(contentLength) ? contentLength : 0, 0);
    if (response.status === 401 && !signal?.aborted) tok = null;
    throw new Error(`tdx bus ${kind} ${response.status} ${arrival.scope}`);
  }
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); }
  catch (e) { throw new Error(`tdx bus ${kind} invalid json ${arrival.scope}`); }
  const rows = Array.isArray(body) ? body : (kind === 'RealTimeByFrequency' ? body.BusA1Data : body.BusA2Data) || [];
  const decodedBytes = new TextEncoder().encode(text).byteLength;
  const contentLength = Number(response.headers.get('content-length'));
  const bytes = Number.isFinite(contentLength) && contentLength >= 0 ? contentLength : decodedBytes;
  recordBusTdxUsage(env, kind === 'RealTimeByFrequency' ? 'A1' : 'A2', arrival.scope, response.status, bytes, decodedBytes);
  return { rows: Array.isArray(rows) ? rows : [], bytes, decodedBytes };
}

function busRouteStopsUrl(env, arrival) {
  const base = String(env.BUS_STOP_ROUTE_BASE_URL_OVERRIDE || env.BUS_API_BASE_URL_OVERRIDE || BUS_API_BASE).replace(/\/$/, '');
  if (!/^(?:InterCity|City\/[A-Za-z]+)$/.test(String(arrival.scope || ''))) throw new Error('bus route stops invalid scope');
  const routeUid = String(arrival.routeUid || '');
  const subRouteUid = String(arrival.subRouteUid || '');
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(routeUid) || (subRouteUid && !/^[A-Za-z0-9_-]{1,64}$/.test(subRouteUid))) {
    throw new Error('bus route stops invalid route uid');
  }
  const url = new URL(`${base}/StopOfRoute/${arrival.scope}`);
  const filters = [`RouteUID eq '${routeUid}'`];
  if (subRouteUid) filters.push(`SubRouteUID eq '${subRouteUid}'`);
  if (arrival.direction === 0 || arrival.direction === 1) filters.push(`Direction eq ${arrival.direction}`);
  url.searchParams.set('$filter', filters.join(' and '));
  url.searchParams.set('$select', BUS_S2_SELECT);
  url.searchParams.set('$top', '100');
  url.searchParams.set('$format', 'JSON');
  return url;
}

async function fetchBusRouteStops(env, arrival, token, signal) {
  const response = await busTdxFetch(env, busRouteStopsUrl(env, arrival), token, signal, 'S2', arrival.scope);
  if (!response.ok) {
    const contentLength = Number(response.headers.get('content-length'));
    recordBusTdxUsage(env, 'S2', arrival.scope, response.status, Number.isFinite(contentLength) ? contentLength : 0, 0);
    if (response.status === 401 && !signal?.aborted) tok = null;
    throw new Error(`tdx bus StopOfRoute ${response.status} ${arrival.scope}`);
  }
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); }
  catch (e) { throw new Error(`tdx bus StopOfRoute invalid json ${arrival.scope}`); }
  const rows = Array.isArray(body) ? body : (body && Array.isArray(body.StopOfRoutes) ? body.StopOfRoutes : []);
  const decodedBytes = new TextEncoder().encode(text).byteLength;
  const contentLength = Number(response.headers.get('content-length'));
  const bytes = Number.isFinite(contentLength) && contentLength >= 0 ? contentLength : decodedBytes;
  recordBusTdxUsage(env, 'S2', arrival.scope, response.status, bytes, decodedBytes);
  return { rows, bytes, decodedBytes };
}

async function cachedBusRouteStopsRaw(request, env, arrival) {
  const edge = caches.default;
  const cacheKey = busTransferCacheKey(request, arrival.key, 'route-stops');
  try {
    const hit = await matchBusCache(edge, cacheKey);
    if (hit) return { ...(await hit.json()), cacheState: 'hit' };
  } catch (e) {}
  return await sharedBusInflight(busRouteStopsInflight, arrival.key, async ({ signal, isCurrent }) => {
    const token = await getToken(env);
    const fetched = await fetchBusRouteStops(env, arrival, token, signal);
    const raw = { fetchedAt: new Date().toISOString(), rows: fetched.rows };
    if (isCurrent()) {
      try {
        await orderedBusCachePut(edge, cacheKey.url, [{
          key: cacheKey,
          body: JSON.stringify(raw),
          headers: { 'content-type': 'application/json', 'cache-control': `public, s-maxage=${BUS_ROUTE_STOPS_TTL_SEC}` },
        }]);
      } catch (e) {}
    }
    return { ...raw, cacheState: 'miss' };
  });
}

async function ungzipJsonResponse(response) {
  const compressed = new Uint8Array(await response.arrayBuffer());
  let text;
  if (compressed[0] === 0x1f && compressed[1] === 0x8b) {
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    text = await new Response(stream).text();
  } else text = new TextDecoder().decode(compressed);
  return { body: JSON.parse(text), bytes: compressed.byteLength, decodedBytes: new TextEncoder().encode(text).byteLength };
}

async function fetchTaipeiBusSeat(env, signal) {
  const url = env.BUS_SEAT_URL_OVERRIDE || BUS_SEAT_URL;
  // 🔴 cache:'no-store' 與 directBulkSnapshot 同理：同一台市府 blob、同樣是 .gz 又沒有 Cache-Control，
  //    不帶就會被 Cloudflare 快取 120 分鐘，擁擠度一過 180 秒就全被判成 stale。
  const response = await fetch(url, { headers: { accept: 'application/gzip,application/json' }, cache: 'no-store', signal });
  if (!response.ok) throw new Error(`taipei bus seat ${response.status}`);
  const parsed = await ungzipJsonResponse(response);
  return {
    rows: Array.isArray(parsed.body && parsed.body.BusInfo) ? parsed.body.BusInfo : [],
    updatedAt: parsed.body && parsed.body.EssentialInfo && parsed.body.EssentialInfo.UpdateTime || null,
    bytes: parsed.bytes,
    decodedBytes: parsed.decodedBytes,
  };
}

async function cachedBusLegRaw(request, env, arrival) {
  const edge = caches.default;
  const keyId = arrival.key;
  const cacheKey = busTransferCacheKey(request, keyId, 'leg-raw');
  const lastKey = busTransferCacheKey(request, keyId, 'leg-lastgood');
  try {
    const hit = await matchBusCache(edge, cacheKey);
    if (hit) return { ...(await hit.json()), cacheState: 'hit' };
  } catch (e) {}
  return await sharedBusInflight(busLegInflight, keyId, async ({ signal, isCurrent }) => {
    try {
      const token = await getToken(env);
      const tasks = [
        fetchBusDynamic(env, 'RealTimeByFrequency', arrival, token, signal),
        fetchBusDynamic(env, 'RealTimeNearStop', arrival, token, signal),
      ];
      if (arrival.scope === 'City/Taipei') tasks.push(fetchTaipeiBusSeat(env, signal));
      const settled = await Promise.allSettled(tasks);
      if (settled[0].status !== 'fulfilled') throw settled[0].reason;
      const a1 = settled[0].value;
      const a2 = settled[1].status === 'fulfilled' ? settled[1].value : { rows: [], bytes: 0, decodedBytes: 0 };
      const occupancy = settled[2] && settled[2].status === 'fulfilled' ? settled[2].value : null;
      const raw = {
        fetchedAt: new Date().toISOString(),
        a1Rows: a1.rows,
        a2Rows: a2.rows,
        occupancyRows: occupancy ? occupancy.rows : [],
        occupancyUpdatedAt: occupancy ? occupancy.updatedAt : null,
        sources: [
          { kind: 'A1', state: 'live', rows: a1.rows.length, bytes: a1.bytes, decodedBytes: a1.decodedBytes },
          { kind: 'A2', state: settled[1].status === 'fulfilled' ? 'live' : 'unavailable', rows: a2.rows.length, bytes: a2.bytes, decodedBytes: a2.decodedBytes },
          ...(arrival.scope === 'City/Taipei' ? [{
            kind: 'occupancy',
            state: occupancy ? 'live' : 'unavailable',
            rows: occupancy ? occupancy.rows.length : 0,
            bytes: occupancy ? occupancy.bytes : 0,
            decodedBytes: occupancy ? occupancy.decodedBytes : 0,
            tdx: false,
          }] : []),
        ],
      };
      const body = JSON.stringify(raw);
      if (isCurrent()) {
        try {
          await orderedBusCachePut(edge, cacheKey.url, [
            { key: cacheKey, body, headers: { 'content-type': 'application/json', 'cache-control': `public, s-maxage=${BUS_TRANSFER_RAW_TTL_SEC}` } },
            { key: lastKey, body, headers: { 'content-type': 'application/json', 'cache-control': `public, s-maxage=${BUS_TRANSFER_LAST_GOOD_SEC}` } },
          ]);
        } catch (e) {}
      }
      return { ...raw, cacheState: 'miss' };
    } catch (error) {
      try {
        const last = await edge.match(lastKey);
        if (last) return { ...(await last.json()), cacheState: 'last_good' };
      } catch (e) {}
      throw error;
    }
  });
}

async function busLegLive(request, env) {
  // 🔴 2026-09-11 補掛，理由同 busTransfer：這支每展開一路公車就打 A1＋A2 兩發 TDX。
  if (await rateLimited(env.BUS_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const url = new URL(request.url);
  const stationId = url.searchParams.get('station') || '';
  const arrivalKey = url.searchParams.get('arrival') || '';
  if (!arrivalKey || arrivalKey.length > 240) return jsonRes({ error: 'bad arrival key' }, 400, 'no-store');
  let product;
  try { product = await busTransferStationData(request, env, stationId); }
  catch (e) { return jsonRes({ error: 'bus transfer index unavailable' }, 503, 'no-store'); }
  const { manifest, station } = product;
  if (!station) return jsonRes({ error: 'unsupported station', coverage: manifest.coverage, stationCount: manifest.stationCount }, 400, 'no-store');
  try {
    // 通常命中使用者剛開車站卡留下的 20 秒 raw cache；若直打 URL，才補做一次 N1 查詢。
    const stationRaw = await cachedBusTransferRaw(request, env, station);
    const stationLive = resolveStationN1({ pilotStation: station, rowsByScope: stationRaw.rowsByScope, nowMs: Date.now() });
    const arrival = stationLive.arrivals.find(row => row.key === arrivalKey);
    if (!arrival) return jsonRes({ error: 'arrival not in current station result' }, 404, 'no-store');
    const raw = await cachedBusLegRaw(request, env, arrival);
    const result = resolveBusLegVehicles({
      arrival,
      a1Rows: raw.a1Rows,
      a2Rows: raw.a2Rows,
      occupancyRows: raw.occupancyRows,
      occupancyUpdatedAt: raw.occupancyUpdatedAt,
      nowMs: Date.now(),
    });
    const partial = raw.sources.some(source => source.state === 'unavailable');
    return jsonRes({ ...result, pilotOnly: false, coverage: manifest.coverage, live: { state: raw.cacheState === 'last_good' ? 'stale' : (partial ? 'partial' : 'live'), fetchedAt: raw.fetchedAt, cache: raw.cacheState, sources: raw.sources } }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'bus leg live unavailable', pilotOnly: false, coverage: manifest.coverage, ...(env.BUS_TRANSFER_DEBUG ? { detail: String(e && e.message || e) } : {}) }, 502, 'no-store');
  }
}

// ── 公車站牌搜尋與到站（單元 C 第一批）────────────────────────────────────
// 兩支端點：/api/bus-stop-search（搜尋）與 /api/bus-stop-live（那一站的下一班）。
//
// 🔴 provider 選擇與端點網址一律取自 data/bus_providers.json，程式碼裡沒有任何縣市的網址；
//    新增縣市＝改設定檔，不改本檔（設計書單元 C）。
const BUS_STOP_PROVIDERS_PATH = '/data/bus_providers.json';
const BUS_STOP_INDEX_MANIFEST_PATH = '/data/bus_stops_index.json';

// 靜態索引與設定檔只在改版重新部署時才變 ⇒ isolate 記憶體放 6 小時，邊緣 1 小時。
const BUS_STOP_STATIC_MEM_TTL_MS = 6 * 3600e3;

// direct-bulk 雙層 TTL。實測（2026-09-11 10:55–10:56，每 10 秒 HEAD 一發連八發）臺北市快照的
// Last-Modified 穩定每 10 秒前進一次。
//   🔴 同一件事更早用「每 20 秒探一次」量出來是「20–21 秒一次」——那是取樣間隔造成的疊頻假象，
//      不是來源的節拍。量週期的取樣間隔必須小於週期本身，否則量到的是自己的取樣間隔。
//   edge s-maxage = 10 秒（PoP 多久回來問 Worker 一次）
//   mem  TTL      = 15 秒（Worker 多久重抓上游一次）
//   實際上游間隔 = 最小的、大於 mem 的 edge 倍數 = 10 × 2 = 20 秒
//   🔴 這個算式的前提是子請求不經 Cloudflare 快取——見 directBulkSnapshot 的 cache:'no-store'
//      （2026-09-24 之前沒有它，實際間隔是 Cloudflare 對 .gz 的預設 120 分鐘）。
// 20 秒＝來源節拍的兩倍：每兩代取一代。手上的快照因此最舊 20 秒，但 etaSec 會扣掉快照年齡
// （見 normalizeDirectBulkRow 的 ageSec），所以畫面上的倒數仍然以「此刻」為準，不會慢一拍。
// 要追到每 10 秒就得把 mem 壓到 10 秒以下，代價是每 10 秒重解一次 1.88 MB 的 gzip——
// 對「最多新 10 秒、而倒數本來就已校正」的收益不成比例。
// direct-bulk 不計 TDX 配額，這個頻率的成本與使用者人數完全脫鉤（整份快照全體共用）。
const BUS_DIRECT_EDGE_TTL_SEC = 10;
const BUS_DIRECT_MEM_TTL_MS = 15e3;

// tdx-per-stop 雙層 TTL。這條路的成本隨【不同站牌數】線性上升，所以節拍刻意比 direct-bulk 慢一倍：
//   edge s-maxage = 30 秒 / mem TTL = 40 秒
//   實際上游間隔 = 最小的、大於 40 的 30 倍數 = 30 × 2 = 60 秒
// 快取鍵是 StopUID 叢集（station 的 providerStopIds），不是座標——以座標為鍵會讓用量隨人數上升。
const BUS_TDX_EDGE_TTL_SEC = 30;
const BUS_TDX_MEM_TTL_MS = 40e3;

const BUS_STOP_N1_SELECT = 'RouteUID,RouteID,RouteName,SubRouteUID,SubRouteID,SubRouteName,Direction,StopUID,StopID,EstimateTime,NextBusTime,StopStatus,PlateNumb,SrcUpdateTime,UpdateTime';

let busProviderMem = null, busProviderMemAt = 0;
let busStopIndexMem = null, busStopIndexMemAt = 0;
const busDirectMem = new Map();     // city → { rows, routeNames, snapshotMs, at }
const busStopInflight = new Map();

function resetBusStopCaches() {
  busProviderMem = null; busProviderMemAt = 0;
  busStopIndexMem = null; busStopIndexMemAt = 0;
  busDirectMem.clear(); busStopInflight.clear();
}

async function busProviderConfig(request, env) {
  if (busProviderMem && Date.now() - busProviderMemAt < BUS_STOP_STATIC_MEM_TTL_MS) return busProviderMem;
  const r = await env.ASSETS.fetch(new Request(new URL(BUS_STOP_PROVIDERS_PATH, request.url).toString(), { method: 'GET' }));
  if (!r.ok) throw new Error(`bus providers asset ${r.status}`);
  busProviderMem = parseProviderConfig(await r.json());
  busProviderMemAt = Date.now();
  return busProviderMem;
}

// 索引以 TSV 存放並以「整段字串」留在 isolate 裡：4.7 MB 的 43,363 行，用 split('\n') 的字串陣列
// 掃描比 JSON.parse 出 43,363 個物件便宜一個量級，而冷啟成本正是被 parse 吃掉的。
async function busStopIndex(request, env) {
  if (busStopIndexMem && Date.now() - busStopIndexMemAt < BUS_STOP_STATIC_MEM_TTL_MS) return busStopIndexMem;
  const manifestRes = await env.ASSETS.fetch(new Request(new URL(BUS_STOP_INDEX_MANIFEST_PATH, request.url).toString(), { method: 'GET' }));
  if (!manifestRes.ok) throw new Error(`bus stop manifest asset ${manifestRes.status}`);
  const manifest = await manifestRes.json();
  if (!manifest || manifest.schemaVersion !== BUS_STOP_INDEX_SCHEMA || !/^\/data\/[A-Za-z0-9_.-]+\.tsv$/.test(String(manifest.asset || ''))) {
    throw new Error('bus stop manifest schema mismatch');
  }
  const tsvRes = await env.ASSETS.fetch(new Request(new URL(manifest.asset, request.url).toString(), { method: 'GET' }));
  if (!tsvRes.ok) throw new Error(`bus stop index asset ${tsvRes.status}`);
  const lines = (await tsvRes.text()).split('\n').filter(Boolean);
  if (lines.length !== manifest.stationCount) throw new Error(`bus stop index 行數 ${lines.length} 與 manifest ${manifest.stationCount} 不符`);
  const byUid = new Map();
  for (const line of lines) { const i = line.indexOf('\t'); if (i > 0) byUid.set(line.slice(0, i), line); }
  busStopIndexMem = { manifest, lines, byUid };
  busStopIndexMemAt = Date.now();
  return busStopIndexMem;
}

// direct-bulk：抓整份快照（到站 + 路線名），全縣市所有使用者共用同一份。
async function directBulkSnapshot(env, city, entry) {
  const cached = busDirectMem.get(city);
  if (cached && Date.now() - cached.at < BUS_DIRECT_MEM_TTL_MS) return cached;
  const key = `direct:${city}`;
  return await sharedBusInflight(busStopInflight, key, async ({ signal, isCurrent }) => {
    // 🔴 端點取自設定檔，不是常數；BUS_DIRECT_BASE_OVERRIDE 只在本機驗收時指向 fixture server。
    const override = env.BUS_DIRECT_BASE_OVERRIDE;
    const urlOf = kind => (override ? `${String(override).replace(/\/$/, '')}/${kind}` : entry.directBulk.endpoints[kind]);
    const [estimateRes, routeRes] = await Promise.all([
      // 🔴 cache:'no-store' 不可拿掉：Worker 的 fetch() 會經過 railisland.tw 這個 zone 的 Cloudflare 快取，
      //    .gz 在預設快取副檔名表裡、市府 blob 又不送 Cache-Control ⇒ 預設快取 120 分鐘。
      //    2026-09-24 正式站實測：每個節點各卡一份兩小時前的快照（KHH 18:54:55、HKG 18:20:55），
      //    上面 15 秒的記憶體 TTL 每次重抓都拿到同一份。本機驗收（Node 替身 fetch）與 workers.dev 都照不到這一層，
      //    守門人：scripts/verify_bus_stop_worker.mjs「Cloudflare 子請求快取」。
      fetch(urlOf('estimate'), { headers: { accept: 'application/gzip,application/json' }, cache: 'no-store', signal }),
      // 路線名一天變不到一次，但沒有獨立的取得節拍就得為它多做一層快取；跟著到站一起抓最簡單，
      // 而且它免費、77 KB，成本可以忽略。它刻意不帶 no-store：被 Cloudflare 快取兩小時對路線名無妨。
      fetch(urlOf('route'), { headers: { accept: 'application/gzip,application/json' }, signal }),
    ]);
    if (!estimateRes.ok) throw new Error(`direct-bulk ${city} estimate ${estimateRes.status}`);
    const estimate = await ungzipJsonResponse(estimateRes);
    const rows = Array.isArray(estimate.body && estimate.body.BusInfo) ? estimate.body.BusInfo : [];
    const updateTime = estimate.body && estimate.body.EssentialInfo && estimate.body.EssentialInfo.UpdateTime || null;
    const routeNames = new Map();
    if (routeRes.ok) {
      try {
        const route = await ungzipJsonResponse(routeRes);
        for (const r of (route.body && route.body.BusInfo) || []) if (r && r.Id != null) routeNames.set(String(r.Id), String(r.nameZh || r.nameEn || r.Id));
      } catch (e) { /* 路線名拿不到只讓列上顯示 id，不該讓整站的到站一起失敗 */ }
    }
    const snapshot = { rows, routeNames, snapshotMs: parseDirectBulkUpdateTime(updateTime), updateTime, at: Date.now(), bytes: estimate.bytes, decodedBytes: estimate.decodedBytes };
    if (isCurrent()) busDirectMem.set(city, snapshot);
    return snapshot;
  });
}

function busStopTdxUrl(env, scope, stopUids) {
  const base = String(env.BUS_N1_BASE_URL_OVERRIDE || BUS_N1_BASE).replace(/\/$/, '');
  const safe = [...new Set(stopUids.map(String))].filter(uid => /^[A-Za-z0-9_-]{1,64}$/.test(uid));
  if (!safe.length || safe.length !== stopUids.length) throw new Error('bus stop invalid StopUID');
  const url = new URL(`${base}/${scope}`);
  url.searchParams.set('$filter', safe.map(uid => `StopUID eq '${uid}'`).join(' or '));
  url.searchParams.set('$select', BUS_STOP_N1_SELECT);
  url.searchParams.set('$top', '200');
  url.searchParams.set('$format', 'JSON');
  return url;
}

// tdx-per-stop：以 StopUID 叢集為快取鍵（不是座標）。
async function tdxStopSnapshot(request, env, entry, stopUids) {
  const clusterKey = [...stopUids].sort().join(',');
  const edge = caches.default;
  const cacheKey = new Request(new URL(`/api/bus-stop-live__raw?scope=${encodeURIComponent(entry.tdxScope)}&stops=${encodeURIComponent(clusterKey)}`, request.url).toString(), { method: 'GET' });
  try { const hit = await matchBusCache(edge, cacheKey); if (hit) return { ...(await hit.json()), cacheState: 'hit' }; } catch (e) {}
  const inflightKey = `tdx:${entry.tdxScope}:${clusterKey}`;
  return await sharedBusInflight(busStopInflight, inflightKey, async ({ signal, isCurrent }) => {
    await busTdxBudget(env);
    const r = await fetch(busStopTdxUrl(env, entry.tdxScope, stopUids), {
      headers: { authorization: 'Bearer ' + await getToken(env), accept: 'application/json' },
      redirect: 'manual',
      signal,
    });
    if (r.status === 401) { if (!signal.aborted) tok = null; throw new Error('tdx 401 bus-stop-live'); }
    if (!r.ok) throw new Error(`tdx bus-stop-live ${r.status}`);
    const body = await r.json();
    const rows = Array.isArray(body) ? body : (body && Array.isArray(body.EstimatedTimeOfArrivals) ? body.EstimatedTimeOfArrivals : []);
    const raw = { fetchedAt: new Date().toISOString(), rows };
    if (isCurrent()) {
      try {
        await orderedBusCachePut(edge, cacheKey.url, [{
          key: cacheKey,
          body: JSON.stringify(raw),
          headers: { 'content-type': 'application/json', 'cache-control': `public, s-maxage=${Math.round(BUS_TDX_MEM_TTL_MS / 1000)}` },
        }]);
      } catch (e) {}
    }
    return { ...raw, cacheState: 'miss' };
  });
}

async function busStopSearch(request, env) {
  // 🔴 限流：本支與 bus-stop-live／bus-transfer／bus-leg-live 共用 BUS_LIMITER。
  // fail-open（不帶 failClosed）——這是唯讀查詢，limiter 自己壞掉時不該把搜尋整個關掉。
  if (await rateLimited(env.BUS_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').slice(0, 40);
  if (!q.trim()) return jsonRes({ query: '', total: 0, rows: [] }, 200, 'no-store');
  let index;
  try { index = await busStopIndex(request, env); }
  catch (e) { return jsonRes({ error: 'bus stop index unavailable' }, 503, 'no-store'); }
  const config = await busProviderConfig(request, env).catch(() => null);
  const result = busSearchMatch(index.lines, q, { limit: 12 });
  const rows = result.rows.map(stop => ({
    stationUid: stop.stationUid,
    name: stop.name,
    city: stop.city,
    cityLabel: (config && config.cities[stop.city] && config.cities[stop.city].label) || stop.city,
    provider: (config && config.cities[stop.city] && config.cities[stop.city].provider) || null,
    position: stop.lat == null || stop.lon == null ? null : { lat: stop.lat, lon: stop.lon },
    routes: stop.routes,
  }));
  // 索引只在改版時變 ⇒ 同一個查詢字串在邊緣放一小時，熱門站名幾乎不會回到 Worker。
  const edge = caches.default;
  const cacheKey = new Request(new URL(`/api/bus-stop-search?q=${encodeURIComponent(q)}`, request.url).toString(), { method: 'GET' });
  return await jsonResCached(edge, cacheKey, { query: q, total: result.total, rows, generatedAt: index.manifest.generatedAt }, 200, 'public, s-maxage=3600, stale-while-revalidate=86400');
}

async function busStopLive(request, env) {
  if (await rateLimited(env.BUS_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const url = new URL(request.url);
  const stationUid = (url.searchParams.get('stop') || '').slice(0, 64);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(stationUid)) return jsonRes({ error: 'bad stop' }, 400, 'no-store');
  let index, config;
  try { index = await busStopIndex(request, env); config = await busProviderConfig(request, env); }
  catch (e) { return jsonRes({ error: 'bus stop index unavailable' }, 503, 'no-store'); }
  const line = index.byUid.get(stationUid);
  if (!line) return jsonRes({ error: 'unknown stop', stationCount: index.manifest.stationCount }, 404, 'no-store');
  const stop = parseBusStopIndexLine(line);
  const entry = providerForCity(config, stop.city);
  if (!entry) return jsonRes({ error: 'city not configured', city: stop.city }, 503, 'no-store');

  const head = {
    stop: { stationUid: stop.stationUid, name: stop.name, city: stop.city, cityLabel: entry.label, position: stop.lat == null ? null : { lat: stop.lat, lon: stop.lon }, routes: stop.routes },
    provider: entry.provider,
  };
  const edge = caches.default;
  try {
    if (entry.provider === 'direct-bulk') {
      const snapshot = await directBulkSnapshot(env, stop.city, entry);
      const format = config.directBulkFormats[entry.directBulk.format] || {};
      const arrivals = resolveDirectBulkStop({
        stopIds: stop.providerStopIds,
        rows: snapshot.rows,
        routeNames: snapshot.routeNames,
        nowMs: Date.now(),
        snapshotMs: snapshot.snapshotMs,
        negativeCodes: format.negativeEstimateCodes || undefined,
        goBackTable: format.goBackCodes ? Object.fromEntries(Object.entries(format.goBackCodes).map(([k, v]) => [Number(k), v])) : undefined,
      });
      const cacheKey = new Request(new URL(`/api/bus-stop-live?stop=${encodeURIComponent(stationUid)}`, request.url).toString(), { method: 'GET' });
      return await jsonResCached(edge, cacheKey, {
        ...head,
        source: { kind: 'direct-bulk', attribution: entry.directBulk.attribution, license: entry.directBulk.license, updateTime: snapshot.updateTime, snapshotAt: snapshot.snapshotMs == null ? null : new Date(snapshot.snapshotMs).toISOString() },
        routes: nextTwoByRoute(arrivals),
        arrivals,
        totals: { arrivals: arrivals.length, providerStopIds: stop.providerStopIds.length },
      }, 200, `public, s-maxage=${BUS_DIRECT_EDGE_TTL_SEC}, stale-while-revalidate=60`);
    }
    const snapshot = await tdxStopSnapshot(request, env, entry, stop.providerStopIds);
    const arrivals = resolveTdxStop({ stopUids: stop.providerStopIds, rows: snapshot.rows, nowMs: Date.now() });
    const cacheKey = new Request(new URL(`/api/bus-stop-live?stop=${encodeURIComponent(stationUid)}`, request.url).toString(), { method: 'GET' });
    return await jsonResCached(edge, cacheKey, {
      ...head,
      source: { kind: 'tdx-per-stop', attribution: '交通部運輸資料流通服務平臺（TDX）', license: 'TDX《資料授權利用條款》', fetchedAt: snapshot.fetchedAt, cache: snapshot.cacheState },
      routes: nextTwoByRoute(arrivals),
      arrivals,
      totals: { arrivals: arrivals.length, providerStopIds: stop.providerStopIds.length },
    }, 200, `public, s-maxage=${BUS_TDX_EDGE_TTL_SEC}, stale-while-revalidate=120`);
  } catch (e) {
    return jsonRes({ ...head, error: 'bus stop live unavailable', ...(env.BUS_TRANSFER_DEBUG ? { detail: String(e && e.message || e) } : {}) }, 502, 'no-store');
  }
}

async function busRouteStops(request, env) {
  // 🔴 限流要擋在最前面：下面的 cachedBusTransferRaw 在快取未命中時會打 N1，
  // 與 /api/bus-transfer 是同一條成本路徑——這支不掛，bus-transfer 那把限流就能從這裡繞過去。
  if (await rateLimited(env.BUS_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const url = new URL(request.url);
  const stationId = url.searchParams.get('station') || '';
  const arrivalKey = url.searchParams.get('arrival') || '';
  if (!arrivalKey || arrivalKey.length > 240) return jsonRes({ error: 'bad arrival key' }, 400, 'no-store');
  let product;
  try { product = await busTransferStationData(request, env, stationId); }
  catch (e) { return jsonRes({ error: 'bus transfer index unavailable' }, 503, 'no-store'); }
  const { manifest, station } = product;
  if (!station) return jsonRes({ error: 'unsupported station', coverage: manifest.coverage, stationCount: manifest.stationCount }, 400, 'no-store');
  try {
    // route-stops 只能接在一筆真的出現在本站 N1 結果裡的 arrival 後面；不接受客端自填 RouteUID。
    // 通常命中前一步查附近公車留下的 20 秒 cache，因此不會額外打 N1。
    const stationRaw = await cachedBusTransferRaw(request, env, station);
    const stationLive = resolveStationN1({ pilotStation: station, rowsByScope: stationRaw.rowsByScope, nowMs: Date.now() });
    const arrival = stationLive.arrivals.find(row => row.key === arrivalKey);
    if (!arrival) return jsonRes({ error: 'arrival not in current station result' }, 404, 'no-store');
    const raw = await cachedBusRouteStopsRaw(request, env, arrival);
    const result = resolveBusRouteStops({ arrival, stopOfRouteRows: raw.rows });
    return jsonRes({
      ...result,
      generatedAt: new Date().toISOString(),
      trigger: 'user_route_select_only',
      polling: false,
      arrivalKey: arrival.key,
      routeName: arrival.routeName,
      headsign: arrival.headsign,
      source: { kind: 'S2', fetchedAt: raw.fetchedAt, cache: raw.cacheState },
    }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'bus route stops unavailable', coverage: manifest.coverage,
      ...(env.BUS_TRANSFER_DEBUG ? { detail: String(e && e.message || e) } : {}) }, 502, 'no-store');
  }
}

// ── 景點最後一段：哪個車站有公車／客運到得了景點附近（native AI 排行程，2026-11-23）────────────
// App 排「明天到日月潭」這種終點離車站很遠的行程時，帶景點座標與幾個候選車站來問：
// 每站附近（靜態索引 600m 內）的站牌有哪些路線，往下開會不會靠近景點（SPOT_REACH_M 內）。
// 只打 StopOfRoute（S2，路線停哪些站），不打即時到站；結果是路線＋上下車站牌＋沿站牌距離，時刻由 App 推估（畫面寫「約」）。
// 每站每個 scope 的路線一次用 OR 查（每包 BUS_SPOT_ROUTE_CHUNK 條），列裁成只剩站牌位置後快取 6 小時：
// 同一站對不同景點共用同一份，路線站序幾乎不變。站一次最多 BUS_SPOT_MAX_STATIONS 個（附近沒有站牌的站不打 TDX）、三個一組依序查，避開 TDX 每秒 10 次。
const BUS_SPOT_MAX_STATIONS = 10;
const BUS_SPOT_ROUTE_CHUNK = 30;
const BUS_SPOT_RIDES_PER_STATION = 4;

function busSpotRoutesUrl(env, scope, routeUids) {
  const base = String(env.BUS_STOP_ROUTE_BASE_URL_OVERRIDE || env.BUS_API_BASE_URL_OVERRIDE || BUS_API_BASE).replace(/\/$/, '');
  if (!/^(?:InterCity|City\/[A-Za-z]+)$/.test(String(scope || ''))) throw new Error('bus spot invalid scope');
  const uids = [...new Set(routeUids.map(String))];
  if (!uids.length || uids.some(uid => !/^[A-Za-z0-9_-]{1,64}$/.test(uid))) throw new Error('bus spot invalid route uid');
  const url = new URL(`${base}/StopOfRoute/${scope}`);
  url.searchParams.set('$filter', uids.map(uid => `RouteUID eq '${uid}'`).join(' or '));
  url.searchParams.set('$select', BUS_S2_SELECT);
  url.searchParams.set('$top', '2000');
  url.searchParams.set('$format', 'JSON');
  return url;
}

// 快取只留比對要用的欄位：一條客運動輒上百站，整列存會讓 6 小時快取大好幾倍。
function busSpotTrimRow(row) {
  return {
    RouteUID: row.RouteUID, SubRouteUID: row.SubRouteUID, Direction: row.Direction,
    ...(row.RouteName ? { RouteName: { Zh_tw: row.RouteName.Zh_tw } } : {}),
    Stops: (Array.isArray(row.Stops) ? row.Stops : []).map(stop => ({
      StopUID: stop.StopUID,
      StopName: { Zh_tw: stop.StopName && stop.StopName.Zh_tw },
      StopPosition: stop.StopPosition ? { PositionLat: stop.StopPosition.PositionLat, PositionLon: stop.StopPosition.PositionLon } : null,
    })),
  };
}

async function cachedBusSpotRoutes(request, env, stationId, scope, routeUids, part) {
  const edge = caches.default;
  const cacheKey = busTransferCacheKey(request, `${stationId}|${scope}|${part}`, 'spot-routes');
  try {
    const hit = await matchBusCache(edge, cacheKey);
    if (hit) return { ...(await hit.json()), cacheState: 'hit' };
  } catch (e) {}
  return await sharedBusInflight(busSpotInflight, cacheKey.url, async ({ signal, isCurrent }) => {
    const token = await getToken(env);
    const response = await busTdxFetch(env, busSpotRoutesUrl(env, scope, routeUids), token, signal, 'S2', scope);
    if (!response.ok) {
      const contentLength = Number(response.headers.get('content-length'));
      recordBusTdxUsage(env, 'S2', scope, response.status, Number.isFinite(contentLength) ? contentLength : 0, 0);
      if (response.status === 401 && !signal?.aborted) tok = null;
      throw new Error(`tdx bus spot StopOfRoute ${response.status} ${scope}`);
    }
    const text = await response.text();
    let body;
    try { body = JSON.parse(text); }
    catch (e) { throw new Error(`tdx bus spot StopOfRoute invalid json ${scope}`); }
    const rows = Array.isArray(body) ? body : (body && Array.isArray(body.StopOfRoutes) ? body.StopOfRoutes : []);
    const decodedBytes = new TextEncoder().encode(text).byteLength;
    const contentLength = Number(response.headers.get('content-length'));
    recordBusTdxUsage(env, 'S2', scope, response.status, Number.isFinite(contentLength) && contentLength >= 0 ? contentLength : decodedBytes, decodedBytes);
    const raw = { fetchedAt: new Date().toISOString(), rows: rows.map(busSpotTrimRow) };
    if (isCurrent()) {
      try {
        await orderedBusCachePut(edge, cacheKey.url, [{
          key: cacheKey,
          body: JSON.stringify(raw),
          headers: { 'content-type': 'application/json', 'cache-control': `public, s-maxage=${BUS_ROUTE_STOPS_TTL_SEC}` },
        }]);
      } catch (e) {}
    }
    return { ...raw, cacheState: 'miss' };
  });
}

async function busSpotStation(request, env, stationId, spot) {
  let product;
  try { product = await busTransferStationData(request, env, stationId); }
  catch (e) { return { id: stationId, state: 'error', rides: [] }; }
  const { station } = product;
  if (!station) return { id: stationId, state: 'unsupported', rides: [] };
  if (!station.scopes.length) return { id: stationId, state: 'no_nearby_stops', rides: [] };
  const rowsByScope = {};
  let failed = 0, fetchedAt = null, cache = 'hit';
  await Promise.all(station.scopes.map(async scopeData => {
    const uids = [...new Set((scopeData.routeRefs || []).map(ref => String(ref.routeUid || '')).filter(Boolean))].sort();
    const parts = [];
    for (let i = 0; i < uids.length; i += BUS_SPOT_ROUTE_CHUNK) parts.push(uids.slice(i, i + BUS_SPOT_ROUTE_CHUNK));
    rowsByScope[scopeData.scope] = [];
    for (let p = 0; p < parts.length; p++) {
      try {
        const raw = await cachedBusSpotRoutes(request, env, station.id, scopeData.scope, parts[p], p);
        rowsByScope[scopeData.scope].push(...raw.rows);
        if (!fetchedAt || raw.fetchedAt < fetchedAt) fetchedAt = raw.fetchedAt;
        if (raw.cacheState !== 'hit') cache = 'miss';
      } catch (e) { failed++; }
    }
  }));
  const rides = resolveSpotRides({ station, rowsByScope, spot, limit: BUS_SPOT_RIDES_PER_STATION });
  return { id: station.id, state: failed ? (rides.length ? 'partial' : 'error') : 'ok', rides, fetchedAt, cache };
}

async function busSpot(request, env) {
  // 🔴 限流要擋在最前面：快取未命中時每站會打 StopOfRoute，與其他公車端點共用 BUS_LIMITER。
  if (await rateLimited(env.BUS_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 21.8 || lat > 25.4 || lon < 119.3 || lon > 122.1) {
    return jsonRes({ error: 'bad spot' }, 400, 'no-store');
  }
  const ids = [...new Set(String(url.searchParams.get('stations') || '').split(',').map(id => id.trim()).filter(Boolean))];
  if (!ids.length || ids.length > BUS_SPOT_MAX_STATIONS || ids.some(id => !/^[A-Z]+:[A-Za-z0-9_]+$/.test(id))) {
    return jsonRes({ error: 'bad stations', max: BUS_SPOT_MAX_STATIONS }, 400, 'no-store');
  }
  try { await busTransferManifestData(request, env); }
  catch (e) { return jsonRes({ error: 'bus transfer index unavailable' }, 503, 'no-store'); }
  const spot = { lat, lon };
  const stations = [];
  for (let i = 0; i < ids.length; i += 3) {
    stations.push(...await Promise.all(ids.slice(i, i + 3).map(id => busSpotStation(request, env, id, spot))));
  }
  const looked = stations.filter(s => s.state !== 'unsupported' && s.state !== 'no_nearby_stops');
  if (looked.length && looked.every(s => s.state === 'error')) {
    return jsonRes({ error: 'bus spot unavailable', stations: stations.map(s => ({ id: s.id, state: s.state })) }, 502, 'no-store');
  }
  return jsonRes({
    state: stations.some(s => s.state === 'partial' || s.state === 'error') ? 'partial' : 'ok',
    generatedAt: new Date().toISOString(),
    trigger: 'user_trip_plan_only',
    polling: false,
    spot,
    reachM: SPOT_REACH_M,
    stations,
  }, 200, 'no-store');
}

// ── 短效整段旅程分享 ────────────────────────────────────────────────
// 公開 id 與編輯 token 是兩把獨立的隨機值：收件人連結只含 public id，不能據此更新、續期或刪除。
// D1 只留 edit token 的 SHA-256；分享手機位置時也只覆寫「最新一筆」，沒有任何歷史表。
const JOURNEY_SHARE_ID_RE = /^[A-Za-z0-9_-]{22}$/;
const JOURNEY_SHARE_EDIT_RE = /^[A-Za-z0-9_-]{43}$/;
const JOURNEY_SHARE_MIN_SEC = 15 * 60;
const JOURNEY_SHARE_MAX_SEC = 12 * 3600;
const JOURNEY_SHARE_POSITION_MAX_AGE_SEC = 180;
const JOURNEY_SHARE_STATES = new Set(['rail', 'walking', 'waiting', 'aboard', 'complete']);

function journeyShareText(value, max) {
  if (value == null) return null;
  const text = String(value).trim();
  return text && text.length <= max ? text : null;
}

function journeyShareStop(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const name = journeyShareText(value.name, 48);
  if (!name) return null;
  return { name };
}

function sanitizeJourneySharePayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !JOURNEY_SHARE_STATES.has(value.state)) return null;
  const payload = { state: value.state };
  const updatedAt = Math.round(Number(value.updatedAt));
  payload.updatedAt = Number.isFinite(updatedAt) ? updatedAt : Date.now();
  if (value.rail != null) {
    if (!value.rail || typeof value.rail !== 'object' || Array.isArray(value.rail)) return null;
    const sys = String(value.rail.sys || '');
    const trainNo = journeyShareText(value.rail.trainNo, 12);
    if (!['tra', 'thsr', 'afr', 'tsc'].includes(sys) || !trainNo || !/^[0-9A-Za-z-]+$/.test(trainNo)) return null;
    const rail = { sys, trainNo };
    for (const [key, max] of [['kind', 32], ['from', 48], ['destination', 48], ['transferStation', 48]]) {
      const text = journeyShareText(value.rail[key], max); if (text) rail[key] = text;
    }
    if (value.rail.date != null) {
      const date = String(value.rail.date); if (!/^\d{8}$/.test(date)) return null; rail.date = date;
    }
    if (value.rail.color != null) {
      const color = String(value.rail.color); if (!/^#[0-9A-Fa-f]{6}$/.test(color)) return null; rail.color = color;
    }
    payload.rail = rail;
  }
  if (value.bus != null) {
    if (!value.bus || typeof value.bus !== 'object' || Array.isArray(value.bus)) return null;
    const bus = {};
    for (const [key, max] of [['routeName', 32], ['headsign', 48], ['plate', 24], ['stationName', 48]]) {
      const text = journeyShareText(value.bus[key], max); if (text) bus[key] = text;
    }
    const board = journeyShareStop(value.bus.boardStop), alight = journeyShareStop(value.bus.alightStop);
    if (board) bus.boardStop = board;
    if (alight) bus.alightStop = alight;
    if (!bus.routeName && !bus.boardStop && !bus.alightStop) return null;
    payload.bus = bus;
  }
  if (!payload.rail && !payload.bus) return null;
  if (value.vehicle != null) {
    const vehicle = value.vehicle;
    const lat = Number(vehicle && vehicle.lat), lon = Number(vehicle && vehicle.lon), at = Math.round(Number(vehicle && vehicle.at));
    if (!vehicle || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(at) || Math.abs(at - Date.now()) > 86400e3 ||
        lat < 20 || lat > 27 || lon < 118 || lon > 123) return null;
    payload.vehicle = { lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)), at };
    const label = journeyShareText(vehicle.label, 48); if (label) payload.vehicle.label = label;
  }
  // 硬上限避免靠大量合法短欄位以外的新 key 撐大單列；sanitize 後也不保留未知欄位。
  return JSON.stringify(payload).length <= 1800 ? payload : null;
}

function journeyShareRandom(bytes) {
  const data = new Uint8Array(bytes); crypto.getRandomValues(data); return base64UrlBytes(data);
}
async function journeyShareHash(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return base64UrlBytes(new Uint8Array(digest));
}
async function journeyShareCanEdit(row, token) {
  if (!row || !JOURNEY_SHARE_EDIT_RE.test(String(token || ''))) return false;
  return constantTimeHeaderEqual(await journeyShareHash(String(token)), String(row.edit_hash || ''));
}

function journeySharePublic(row, nowSec) {
  let payload;
  try { payload = JSON.parse(row.payload); } catch (e) { return null; }
  const body = {
    id: row.public_id,
    payload,
    updatedAt: Number(row.updated_at) * 1000,
    expiresAt: Number(row.expires_at) * 1000,
    locationEnabled: Number(row.location_enabled) === 1,
  };
  if (body.locationEnabled && Number.isFinite(Number(row.position_lat)) && Number.isFinite(Number(row.position_lon)) && Number.isFinite(Number(row.position_at))) {
    const ageSec = Math.max(0, nowSec - Number(row.position_at));
    body.devicePosition = {
      lat: Number(row.position_lat), lon: Number(row.position_lon), accuracy: Number(row.position_accuracy) || null,
      at: Number(row.position_at) * 1000, ageSec, stale: ageSec > JOURNEY_SHARE_POSITION_MAX_AGE_SEC,
    };
  }
  return body;
}

async function journeyShare(request, env) {
  if (!env || !env.DELAY_DB) return jsonRes({ error: 'not_configured' }, 503, 'no-store');
  const nowSec = Math.floor(Date.now() / 1000);
  if (request.method === 'GET' || request.method === 'HEAD') {
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!JOURNEY_SHARE_ID_RE.test(id)) return jsonRes({ error: 'bad_id' }, 400, 'no-store');
    try {
      const row = await env.DELAY_DB.prepare('SELECT * FROM journey_shares WHERE public_id=? AND expires_at>?').bind(id, nowSec).first();
      if (!row) return jsonRes({ error: 'not_found' }, 404, 'no-store');
      const body = journeySharePublic(row, nowSec);
      return body ? jsonRes(body, 200, 'no-store') : jsonRes({ error: 'unavailable' }, 503, 'no-store');
    } catch (e) { return jsonRes({ error: 'unavailable' }, 503, 'no-store'); }
  }
  if (request.method !== 'POST') return jsonRes({ error: 'method_not_allowed' }, 405, 'no-store');
  if (await rateLimited(env.JOURNEY_SHARE_LIMITER || env.LA_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let body;
  try { body = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  const action = String(body && body.action || '');
  if (action === 'create') {
    const payload = sanitizeJourneySharePayload(body.payload);
    const durationSec = Math.round(Number(body.durationSec));
    if (!payload) return jsonRes({ error: 'bad_payload' }, 400, 'no-store');
    if (!Number.isFinite(durationSec) || durationSec < JOURNEY_SHARE_MIN_SEC || durationSec > JOURNEY_SHARE_MAX_SEC) return jsonRes({ error: 'bad_duration' }, 400, 'no-store');
    payload.updatedAt = nowSec * 1000;
    const id = journeyShareRandom(16), editToken = journeyShareRandom(32), editHash = await journeyShareHash(editToken);
    const expiresAt = nowSec + durationSec;
    try {
      await env.DELAY_DB.prepare(
        'INSERT INTO journey_shares (public_id,edit_hash,payload,location_enabled,created_at,updated_at,expires_at) VALUES (?,?,?,?,?,?,?)'
      ).bind(id, editHash, JSON.stringify(payload), body.locationEnabled === true ? 1 : 0, nowSec, nowSec, expiresAt).run();
      return jsonRes({ id, editToken, expiresAt: expiresAt * 1000, url: `https://railisland.tw/journey/${id}` }, 201, 'no-store');
    } catch (e) { return jsonRes({ error: 'create_failed' }, 503, 'no-store'); }
  }
  const id = String(body && body.id || ''), editToken = String(body && body.editToken || '');
  if (!JOURNEY_SHARE_ID_RE.test(id) || !JOURNEY_SHARE_EDIT_RE.test(editToken)) return jsonRes({ error: 'bad_credentials' }, 400, 'no-store');
  let row;
  try { row = await env.DELAY_DB.prepare('SELECT edit_hash,location_enabled,expires_at,created_at FROM journey_shares WHERE public_id=?').bind(id).first(); }
  catch (e) { return jsonRes({ error: 'unavailable' }, 503, 'no-store'); }
  if (!row || Number(row.expires_at) <= nowSec) return jsonRes({ error: 'not_found' }, 404, 'no-store');
  if (!await journeyShareCanEdit(row, editToken)) return jsonRes({ error: 'forbidden' }, 403, 'no-store');
  try {
    if (action === 'end') {
      // 立即刪除整列：停止分享後，位置與旅程內容都不能再由舊連結讀到。
      await env.DELAY_DB.prepare('DELETE FROM journey_shares WHERE public_id=? AND edit_hash=?').bind(id, row.edit_hash).run();
      return jsonRes({ ok: true }, 200, 'no-store');
    }
    if (action === 'update') {
      const payload = sanitizeJourneySharePayload(body.payload);
      if (!payload) return jsonRes({ error: 'bad_payload' }, 400, 'no-store');
      payload.updatedAt = nowSec * 1000;
      const enabled = body.locationEnabled === true ? 1 : 0;
      await env.DELAY_DB.prepare(
        'UPDATE journey_shares SET payload=?,location_enabled=?,position_lat=CASE WHEN ?=1 THEN position_lat ELSE NULL END,position_lon=CASE WHEN ?=1 THEN position_lon ELSE NULL END,position_accuracy=CASE WHEN ?=1 THEN position_accuracy ELSE NULL END,position_at=CASE WHEN ?=1 THEN position_at ELSE NULL END,updated_at=? WHERE public_id=? AND edit_hash=?'
      ).bind(JSON.stringify(payload), enabled, enabled, enabled, enabled, enabled, nowSec, id, row.edit_hash).run();
      return jsonRes({ ok: true, expiresAt: Number(row.expires_at) * 1000 }, 200, 'no-store');
    }
    if (action === 'position') {
      if (Number(row.location_enabled) !== 1) return jsonRes({ error: 'location_disabled' }, 409, 'no-store');
      const lat = Number(body.lat), lon = Number(body.lon), accuracy = Number(body.accuracy);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 20 || lat > 27 || lon < 118 || lon > 123 ||
          !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 5000) return jsonRes({ error: 'bad_position' }, 400, 'no-store');
      await env.DELAY_DB.prepare(
        'UPDATE journey_shares SET position_lat=?,position_lon=?,position_accuracy=?,position_at=?,updated_at=? WHERE public_id=? AND edit_hash=? AND location_enabled=1'
      ).bind(Number(lat.toFixed(5)), Number(lon.toFixed(5)), Number(accuracy.toFixed(1)), nowSec, nowSec, id, row.edit_hash).run();
      return jsonRes({ ok: true, at: nowSec * 1000 }, 200, 'no-store');
    }
  } catch (e) { return jsonRes({ error: 'write_failed' }, 503, 'no-store'); }
  return jsonRes({ error: 'bad_action' }, 400, 'no-store');
}

async function pruneJourneyShares(event, env) {
  if (!env || !env.DELAY_DB) return { skipped: 'not_configured' };
  const at = new Date((event && event.scheduledTime) || Date.now());
  if (at.getUTCMinutes() % 15 !== 0) return { skipped: 'cadence' };
  const nowSec = Math.floor(at.getTime() / 1000);
  await env.DELAY_DB.prepare('DELETE FROM journey_shares WHERE expires_at<=?').bind(nowSec).run();
  return { ok: true };
}

// 安全標頭在 Worker 出口補（只涵蓋 /api/* 與非資產路徑;靜態資產直出不經 Worker,標頭見根目錄 _headers）
const SEC_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};
const APP_ORIGINS = new Set(['capacitor://localhost', 'https://localhost']);
// 非 GET 的白名單。🔴 這道門是刻意關死的:預設所有 /api/* 只收 GET/HEAD,要開洞就逐條加進來,
// 不可以改成「全部放行」——擋掉的是「隨手對唯讀端點打 POST」這類探測,而那正是最便宜的防線。
// ⚠️ 這道門的粒度是「路徑」不是「方法」：列進來等於該路徑的所有非 GET 方法都到得了處理函式。
// /api/pass-admin 正是需要這樣（POST 匯入、DELETE 清批），它自己在函式內分派方法、未知的回 405。
const API_POST_ALLOWED = new Set(['/api/account-delete', '/api/bounty-claim', '/api/bounty-submit', '/api/bounty-notify', '/api/bounty-erase', '/api/incident', '/api/bounty-merge', '/api/garage-redeem', '/api/garage-collect', '/api/stamp-claim', '/api/cloud-ride', '/api/revenuecat-webhook', '/api/la/bind', '/api/la/unbind', '/api/metro-wait/bind', '/api/metro-wait/unbind', '/api/tra-wait/bind', '/api/tra-wait/unbind', '/api/trackside/bind', '/api/trackside/unbind', '/api/pass-claim', '/api/pass-admin', '/api/journey-share', '/api/push/register', '/api/push/unregister', '/api/rail-push/decide', '/api/pass-monthly', '/api/pass-redeem', '/api/wish-vote', '/api/trip-ask', '/api/trip-ask/explain', '/api/crowd-event', '/api/drive-rank']);
// /api 端點白名單——只給流量埋點的 blob 用(不是路由閘門,路由在 fetch 裡)。不在名單內一律記成
// 'other',否則隨便打 /api/<亂數> 就能把 blob 基數炸開。新增端點時要一起加進來。
const API_ENDPOINTS = new Set([
  'tra-platforms', 'tra-live', 'tra-alert', 'thsr-alert', 'metro-alert', 'hazard-alert', 'rail-status', 'metro-live', 'ntmetro-live', 'trtc-live',
  'klrt-position', 'bus-transfer', 'bus-leg-live', 'bus-route-stops', 'bus-spot', 'bus-stop-search', 'bus-stop-live', 'journey-share',
  'delay-stats', 'delay-climate', 'delay-replay', 'delay-history', 'thsr-schedule', 'thsr-freeseat', 'thsr-seat', 'station-events', 'today-board', 'basemap-token', 'basemap-session', 'basemap-src', 'basemap-fallback', 'account-delete',
  'bounty-board', 'bounty-claim', 'bounty-submit', 'bounty-me', 'bounty-merge', 'chips-me', 'garage-redeem', 'garage-collect', 'stamp-claim', 'cloud-ride', 'plus-status', 'revenuecat-webhook',
  'la/bind', 'la/unbind', 'metro-wait/bind', 'metro-wait/unbind', 'tra-wait/bind', 'tra-wait/unbind', 'pass-claim', 'pass-admin',
  'trackside/bind', 'trackside/unbind', 'push/register', 'push/unregister', 'rail-push/decide', 'weather',
  'pass-monthly', 'points-summary', 'pass-redeem', 'wish-vote',
  'trip-ask', 'trip-ask/explain', 'trip-ask/status',
  'tra-crowd', 'crowd-event', 'bounty-notify', 'bounty-erase', 'incident', 'drive-rank',
]);

function addAppCors(headers, origin) {
  if (!APP_ORIGINS.has(origin)) return;
  headers.set('Access-Control-Allow-Origin', origin);
  const vary = (headers.get('Vary') || '').split(',').map(v => v.trim()).filter(Boolean);
  if (!vary.some(v => v.toLowerCase() === 'origin')) vary.push('Origin');
  headers.set('Vary', vary.join(', '));
}

// ══ 通行證兌換碼自助領取 ═══════════════════════════════════════════════════
// 一批兌換碼（App Store 優惠碼 CSV 的「代碼,兌換URL」，或任何一行一組的字串）放進 D1，
// 一群人各自到 /pass.html 領走一組，不重複、不必一個一個私訊發。
//
// 🔴 碼只存在 D1，絕不進版控——這個 repo 是 public。匯入走 /api/pass-admin（帶
//    PASS_ADMIN_KEY），由瀏覽器直接寫進 D1，不落任何檔案。
//
// 「不重複」的保證放在資料庫層，不是應用邏輯——應用邏輯擋不住兩個分頁同時按：
//   ・配發是單一 UPDATE ... WHERE code=(SELECT … LIMIT 1) RETURNING。D1 是單寫入者，
//     「挑一組未領的」與「把它標成已領」之間沒有別人插得進來的縫。
//   ・(batch, claim_person) 上有 partial unique index。同一個人再來（換裝置、清快取、
//     忘了存）只會拿回同一組；兩個分頁同時按時慢的那發撞唯一索引 ⇒ 整個 UPDATE rollback
//     ⇒ 那組碼留在架上沒被吃掉，catch 再把他既有的那組讀回來給他。
const PASS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS pass_codes (
     code TEXT PRIMARY KEY,
     batch TEXT NOT NULL,
     link TEXT,
     added_at INTEGER NOT NULL,
     claimed_at INTEGER,
     claim_person TEXT,
     claim_label TEXT
   )`,
  `CREATE INDEX IF NOT EXISTS pass_codes_open ON pass_codes (batch, claimed_at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS pass_codes_person ON pass_codes (batch, claim_person)
     WHERE claim_person IS NOT NULL`,
];
let passSchemaReady = false;
async function ensurePassSchema(env) {
  if (!env || !env.DELAY_DB) return false;
  if (!passSchemaReady) {
    await env.DELAY_DB.batch(PASS_SCHEMA.map(sql => env.DELAY_DB.prepare(sql)));
    passSchemaReady = true;
  }
  return true;
}

// 領取人識別：同一個人怎麼打都要收斂成同一個鍵，否則「王小明」與「王 小明」會各拿一組。
// 對帳看的是 claim_label（原字串），claim_person 只負責「同一個人只算一次」。
function passPersonKey(s) {
  return String(s || '').toLowerCase().replace(/[\s.,_\-·・]/g, '').slice(0, 40);
}
function passBatchKey(s) { return String(s || '').trim().slice(0, 32) || 'default'; }

async function passFindMine(db, batch, person) {
  const r = await db.prepare('SELECT code, link, claimed_at FROM pass_codes WHERE batch=? AND claim_person=?')
    .bind(batch, person).first();
  return r ? { code: r.code, link: r.link || null, claimedAt: Number(r.claimed_at) || null } : null;
}

// POST /api/pass-claim：領一組。body { gate, who, batch? }
// gate 是同仁那道通關密語（PASS_GATE secret）。它擋的是「網址被轉出去給不相干的人」，
// 不是嚴格的身分驗證——真正的界線是總量有限（發完為止）加上事後對帳看得到誰領了什麼。
async function passClaim(request, env) {
  // API_POST_ALLOWED 的粒度是路徑，PUT/PATCH 一樣進得來——在這裡收斂成只收 POST，
  // 免得非預期的方法帶著空 body 一路走到業務邏輯才以 bad_json 收場
  if (request.method !== 'POST') return jsonRes({ error: 'method' }, 405, 'no-store');
  // 節流擋在任何 D1 寫入之前（比照 bountyClaim：擋在後面等於沒擋）
  if (await rateLimited(env.PASS_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const gate = String(env.PASS_GATE || '');
  if (!gate) return jsonRes({ error: 'not_configured' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!await constantTimeHeaderEqual(String((b && b.gate) || ''), gate))
    return jsonRes({ error: 'bad_gate' }, 403, 'no-store');
  const label = String((b && b.who) || '').trim().slice(0, 40);
  const person = passPersonKey(label);
  if (person.length < 2) return jsonRes({ error: 'bad_who' }, 400, 'no-store');
  const batch = passBatchKey(b && b.batch);
  try {
    await ensurePassSchema(env);
    const db = env.DELAY_DB;
    const mine = await passFindMine(db, batch, person);
    if (mine) return jsonRes({ ok: true, again: true, ...mine }, 200, 'no-store');
    const now = Date.now();
    const got = await db.prepare(
      `UPDATE pass_codes SET claimed_at=?, claim_person=?, claim_label=?
         WHERE code = (SELECT code FROM pass_codes WHERE batch=? AND claimed_at IS NULL ORDER BY rowid LIMIT 1)
       RETURNING code, link`
    ).bind(now, person, label, batch).first();
    if (got) return jsonRes({ ok: true, again: false, code: got.code, link: got.link || null, claimedAt: now }, 200, 'no-store');
    // 沒配到。「這批發完了」與「這批根本沒放碼」要對使用者講不同的話，所以分開回報。
    const total = await db.prepare('SELECT COUNT(*) AS n FROM pass_codes WHERE batch=?').bind(batch).first();
    return jsonRes({ error: Number(total && total.n) > 0 ? 'sold_out' : 'empty_batch' }, 409, 'no-store');
  } catch (e) {
    // 唯一索引擋下的並發：他其實已經有一組了，讀回來就好（那組碼沒被浪費，UPDATE 整個回退）
    try {
      const mine = await passFindMine(env.DELAY_DB, batch, person);
      if (mine) return jsonRes({ ok: true, again: true, ...mine }, 200, 'no-store');
    } catch (e2) { /* 讀不到就走下面的通用失敗 */ }
    return jsonRes({ error: 'claim_failed' }, 503, 'no-store');
  }
}

// /api/pass-admin：匯入與對帳。憑證是 PASS_ADMIN_KEY（Cloudflare secret）。
//   GET    ?batch=…        → 該批統計＋已領清單（誰、何時、拿到哪一組）；不帶 batch 回各批總覽
//   POST   { codes, batch }→ 匯入。每行可以是「代碼」「兌換URL」或「代碼,兌換URL」，重覆自動略過
//   DELETE ?batch=…        → 只刪這批還沒領走的；加 &all=1 才連已領的一起刪
// GET 刻意不回未領的碼：管理者匯入時本來就有全份 CSV，把未領碼再吐一次只是多開一個外洩面。
async function passAdmin(request, env) {
  const key = String(env.PASS_ADMIN_KEY || '');
  if (!key) return jsonRes({ error: 'not_configured' }, 503, 'no-store');
  const url = new URL(request.url);
  // 🔴 密鑰只收 header,不接受 ?key=——query string 會進 Cloudflare 存取日誌與瀏覽器歷史,
  //    頁面再連出去時還會跟著 Referer 走。curl 改帶 -H 'x-pass-admin: …' 即可,沒有少任何便利。
  const given = request.headers.get('x-pass-admin') || '';
  if (!await constantTimeHeaderEqual(given, key)) return jsonRes({ error: 'forbidden' }, 403, 'no-store');
  try {
    await ensurePassSchema(env);
    const db = env.DELAY_DB;
    if (request.method === 'GET') {
      const asked = url.searchParams.get('batch');
      if (!asked) {
        const rs = await db.prepare(
          `SELECT batch, COUNT(*) AS total, SUM(CASE WHEN claimed_at IS NULL THEN 0 ELSE 1 END) AS taken
             FROM pass_codes GROUP BY batch ORDER BY batch`).all();
        return jsonRes({ ok: true, batches: (rs.results || []).map(r => ({
          batch: r.batch, total: Number(r.total) || 0, taken: Number(r.taken) || 0,
          left: (Number(r.total) || 0) - (Number(r.taken) || 0),
        })) }, 200, 'no-store');
      }
      const batch = passBatchKey(asked);
      const sum = await db.prepare(
        `SELECT COUNT(*) AS total, SUM(CASE WHEN claimed_at IS NULL THEN 0 ELSE 1 END) AS taken
           FROM pass_codes WHERE batch=?`).bind(batch).first();
      const rs = await db.prepare(
        `SELECT code, link, claim_label, claimed_at FROM pass_codes
           WHERE batch=? AND claimed_at IS NOT NULL ORDER BY claimed_at DESC`).bind(batch).all();
      const total = Number(sum && sum.total) || 0, taken = Number(sum && sum.taken) || 0;
      return jsonRes({
        ok: true, batch, total, taken, left: total - taken,
        claims: (rs.results || []).map(r => ({
          who: r.claim_label || '', code: r.code, link: r.link || null, at: Number(r.claimed_at) || null,
        })),
      }, 200, 'no-store');
    }
    if (request.method === 'POST') {
      let b;
      try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
      const batch = passBatchKey(b && b.batch);
      const rows = passParseCodes(b && b.codes);
      if (!rows.length) return jsonRes({ error: 'no_codes' }, 400, 'no-store');
      if (rows.length > PASS_MAX_IMPORT) return jsonRes({ error: 'too_many', max: PASS_MAX_IMPORT }, 400, 'no-store');
      const now = Date.now();
      // INSERT OR IGNORE：重貼同一份 CSV 不會多出重覆的碼，也不會把已領的那些重置
      const stmt = db.prepare('INSERT OR IGNORE INTO pass_codes (code,batch,link,added_at) VALUES (?,?,?,?)');
      await db.batch(rows.map(r => stmt.bind(r.code, batch, r.link, now)));
      const sum = await db.prepare(
        `SELECT COUNT(*) AS total, SUM(CASE WHEN claimed_at IS NULL THEN 0 ELSE 1 END) AS taken
           FROM pass_codes WHERE batch=?`).bind(batch).first();
      const total = Number(sum && sum.total) || 0, taken = Number(sum && sum.taken) || 0;
      return jsonRes({ ok: true, batch, submitted: rows.length, total, taken, left: total - taken }, 200, 'no-store');
    }
    if (request.method === 'DELETE') {
      const batch = passBatchKey(url.searchParams.get('batch'));
      const all = url.searchParams.get('all') === '1';
      const r = await db.prepare(
        all ? 'DELETE FROM pass_codes WHERE batch=?'
            : 'DELETE FROM pass_codes WHERE batch=? AND claimed_at IS NULL').bind(batch).run();
      return jsonRes({ ok: true, batch, removed: (r.meta && r.meta.changes) || 0, keptClaimed: !all }, 200, 'no-store');
    }
    return jsonRes({ error: 'method' }, 405, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'admin_failed' }, 503, 'no-store');
  }
}

const PASS_MAX_IMPORT = 3000;   // Apple 的 offer code 一批最多 25000，但一次貼 3000 行已遠超實際用量
// 一行一組。吃三種形狀：純代碼、純兌換 URL、以及 Apple CSV 的「代碼,兌換URL」。
// 代碼是配發與去重的鍵，link 只是方便領到的人直接點。純 URL 那種就拿 URL 自己當鍵。
function passParseCodes(raw) {
  const out = [], seen = new Set();
  for (const line of String(raw || '').split(/[\r\n]+/)) {
    const t = line.trim();
    if (!t) continue;
    const parts = t.split(',').map(s => s.trim()).filter(Boolean);
    const link = parts.find(p => /^https?:\/\//i.test(p)) || null;
    const code = parts.find(p => !/^https?:\/\//i.test(p)) || link;
    if (!code || code.length > 200) continue;
    if (seen.has(code)) continue;
    seen.add(code);
    out.push({ code, link });
  }
  return out;
}

// ══ GPS 路段收集懸賞 ═══════════════════════════════════════════════════════
// 規格：打卡收集系統設計_GPS懸賞_2026-07-27.html。D1 四張表在 schema/0002_bounty.sql。
// 分層刻意做得很硬：估值與判定全是純函式（下面的 _bounty 導出），端點與 cron 只做 IO 與組裝。
// 理由是這兩組邏輯的正確性只能靠離線測試證明——它們依賴「時間流過」與「有人真的去搭車」，
// 線上根本沒辦法造測試情境。

// 計價單位的對外身分：sys|lnId|dir|trainKind|kind|slot（六段，末段可空）。
// 刻意與 seg_key（四段 sys|lnId|A|B）不同長度，混用時一眼看得出來。
function bountyCardId(r) {
  const p = String(r.seg_key).split('|');
  return `${p[0]}|${p[1]}|${r.dir}|${r.train_kind}|${r.kind}|${r.slot || ''}`;
}
// dwell 列的 seg_key 是 sys|lnId|站名|站名（A==B）。真實軌道區間的兩端必為相異站，
// 所以 A==B 唯一代表「這是一座站」，不必另發明標記字元。
// sys 桶對照：coverN 的鍵是「系統家族」，seg_key 的 sys 是 SYS_DEFS 的 id，兩者不同層次。
// 實測 lineNetwork() 的 sys 全集＝tra_sched／thsr_sched／afr_sched，沒有 metro，
// 所以懸賞 v1 不出 metro 卡（出了前端也畫不出來——沒有 metro 幾何）。
const BOUNTY_SYS_BUCKET = { tra_sched: 'TRA', thsr_sched: 'THSR', afr_sched: 'TRA' };

function bountySegLine(segKey) {
  const p = String(segKey).split('|');
  return { sys: p[0], lnId: p[1], a: p[2], b: p[3], isDwell: p[2] === p[3] };
}
// 門檻與文案讀 data/bounty_rules.json（ASSETS 綁定，與前端讀的是同一份檔）。
// 🔴 規格 §5：即時提示與事後判定刻意同源——即時提示的意義就是「預告事後會怎麼判」，
// 兩邊用不同門檻才是 bug（使用者一路看到綠燈、隔天卻收到不合格）。所以門檻只能有一份定義。
// 刻意不寫任何 fallback 常數：有 fallback 就有分歧的可能，而分歧正是這裡唯一要防的東西。
// 讀不到就讓呼叫端失敗（board 回 503、cron 直接中止讓樣本留在 pending，隔天再判）。
let bountyRulesMem = null;
async function bountyRules(env) {
  if (bountyRulesMem) return bountyRulesMem;
  const r = await env.ASSETS.fetch(new Request('https://railisland.tw/data/bounty_rules.json'));
  if (!r.ok) throw new Error('bounty_rules unavailable: ' + r.status);
  bountyRulesMem = await r.json();
  return bountyRulesMem;
}

// actor 白名單:crypto.randomUUID() 的形狀，或 Firebase uid（英數 28 碼上下）。
// 不白名單化就等於讓任意字串進 D1 的主鍵欄位——那是 delayHistory 對車次號做過的同一件事。
// 🔴 字面 'ephemeral' 一律不收：網頁在 localStorage 存不下 id 時，userDataDeviceId()（index.html）回的就是這個值，
// 也就是「所有存不下 id 的裝置」共用同一個 actor。收下它，這些人的點數、籌碼、解鎖就全混在同一個身分底下，
// 誰都讀得到、花得掉別人的。所有懸賞端點與刪帳號的 deviceActor 都過這個函式，擋在這裡就全擋。
function isActorId(s) { return typeof s === 'string' && s !== 'ephemeral' && /^[A-Za-z0-9_-]{8,64}$/.test(s); }

// Firebase ID token → uid。管線與 delayHistory（付費牆）／deleteAccountData（刪帳號）完全相同，
// 抽成函式只是為了不再抄第三遍。驗不過一律回 null，呼叫端自己決定要回 401 還是降級。
async function firebaseUid(env, idToken) { const a = await firebaseAccount(env, idToken); return a && a.uid; }
// 同一次查詢順便回帳號建立時間（毫秒，查不到是 0）；事故回報用它分辨剛開的帳號。
async function firebaseAccount(env, idToken) {
  if (!env.FIREBASE_WEB_API_KEY) return null;
  if (!idToken || idToken.length > 4096) return null;
  try {
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }),
      redirect: 'manual',                                      // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    });
    if (!lookup.ok) return null;
    const identity = await lookup.json();
    const user = identity && identity.users && identity.users[0], uid = user && user.localId;
    return (uid && typeof uid === 'string') ? { uid, createdMs: Number(user.createdAt) || 0 } : null;
  } catch (e) { return null; }
}

// 合併過的 device token，後續寫入一律轉向 uid（規格 §6「身分與合併」）。
// 只跟一跳:合併端點保證 merged_into 一定指向一個沒有 merged_into 的列(uid 列)，
// 跟多跳等於默許鏈狀合併，而那會在合併失敗重試時繞成環。
// 🔴 這個函式只回答「這個 token 的東西記在誰名下」，不回答「這個請求有沒有資格用那個帳號」：
// 現在只剩驗證 cron 與 /api/bounty-me 的 ?actor= 讀取還走它；錢包端點（garage-redeem、garage-collect、cloud-ride、chips-me）與
// 賺的端點（bounty-submit、bounty-claim）一律走下面的 bountyIdentity——merged_into 是任何人拿著 uid 都能替別人掛上的標記，
// 只靠它轉向就等於「知道 token 就能花掉帳號的錢」。
// 🔴 帳號列（uid 欄非 NULL）一律回自己，不跟 merged_into：v2 之後沒有路徑會讓帳號列掛上 merged_into，
// 但舊版 bountyMerge 的合併劫持可能在正式庫留下「帳號列＋merged_into＝攻擊者」的髒列；跟著它走，判定 cron 就會把
// 受害者的籌碼、點數、去重貢獻全記給攻擊者。與 bountyIdentity「有 uid 就是帳號」同一個判準。
async function resolveActor(env, actor) {
  const row = await env.DELAY_DB.prepare('SELECT uid, merged_into FROM bounty_points WHERE actor=?').bind(actor).first();
  return (row && !row.uid && row.merged_into) ? String(row.merged_into) : actor;
}
// 同一條規則的 SQL 版（兩個 ? 都綁同一個 actor）：放進「寫入的那一句」裡當場解析。先在 JS 解析、再把結果綁進寫入的話，
// 合併若剛好落在兩者之間，寫進去的就是已併掉的裝置（判定 cron 的點數、認領、籌碼、去重登記都走這一條）。
const BOUNTY_WHO_SQL = 'COALESCE((SELECT merged_into FROM bounty_points WHERE actor=? AND uid IS NULL), ?)';
// ── 查詢計畫釘死（INDEXED BY）────────────────────────────────
// 會隨使用者一直長大的七張表（bounty_samples、bounty_claims、chip_ledger、garage_unlocks、garage_items、cloud_rides、bounty_seg_contrib），
// 逐人、逐班、逐組讀寫的每一句都寫 INDEXED BY，指名那一句該走的索引。不寫的話計畫由 sqlite_stat1 決定，而 D1 文件要使用者
// 「建索引之後、每次改 schema 之後跑 PRAGMA optimize」：表只有幾列時跑過一次（上線前自己測、或之後任何一次改 schema），統計就說
// 「整張表幾列」，規劃器改走全表掃描；表長大之後統計不會自己更新（optimize 要列數差十倍、而且要有人再跑一次）。
// 實測（node 3.51.2 與 workerd 的 D1 一致）：樣本表一列時跑過 PRAGMA optimize，判定 cron 讀一班、前次列、標記、「真的標到」、
// 清掃出錯記錄那幾句全部掃全表，每一發上千班、每班各掃一次；一位測試者 48 列時，班車清單改走 idx_samples_trip 的跳躍掃描
// （讀遍所有歷史樣本）。其他五張表的逐人查詢（餘額、解鎖、雲端搭乘、合併、刪帳號）同樣會改走全表掃描。
// INDEXED BY 不看統計；索引被刪、改名或正式庫沒套時那一句直接報錯（no such index），不會默默退回掃描——出貨鏈的
// verify_remote_schema.mjs 逐一比對正式庫有沒有這些索引（主鍵的自動索引 sqlite_autoindex_<表>_<n> 也算）。
// 不寫的只有「主鍵／UNIQUE 的每一欄都是等號」的點查（計畫固定是一列，統計改不動它），例如 WHERE id=?、cloud_rides 的 (actor, day)。
// 守門人：verify_bounty_hardening.mjs 的 PL（攔下各端點實際送出的每一句，幾種統計形狀下的計畫都必須與沒有統計時相同）。

// ── 懸賞身分：誰能用哪個 actor 做事────────────────────────────────
// 三條原則，這一區與 bountyMerge／chipsMe／bountyMe 共用：
//   a. uid 不是祕密、永遠不是憑證：以某個 uid 的身分做事，一律要帶「那個 uid 的」Firebase Bearer。
//   b. 匿名裝置的 installId 自己就是憑證；一旦併進帳號，帳號的錢包（兌換、雲端搭乘、讀籌碼）只認帳號的 Bearer。
//   c. 趟次上傳（bounty-submit）與認領（bounty-claim）是「賺」不是「花」：併過的裝置不帶 Bearer 照樣記進帳號；
//      只有 actor 自己就是帳號（uid）時才要 Bearer，否則任何人拿著別人的 uid 就能替他認領、灌樣本。
// 「這個 actor 是帳號」＝bounty_points 有它的列、而且 uid 欄非 NULL（bountyMerge ① 與下面的 S0 建的 (uid, uid, 0, NULL)）；
// 帳號身分只增不減：沒有任何路徑會把 uid 欄改回 NULL。「這個 actor 是併進別人的裝置」＝merged_into 非 NULL。

// S0：確保 uid 的帳號列存在，且不掛著任何 merged_into。每個「帶著有效 Bearer 的寫入」在做任何身分判斷之前都先跑它。
// 為什麼必須：後面所有規則都靠「bounty_points 有這個 actor 的列、uid 非 NULL」認出帳號。少了這一步，
// 同一個瀏覽器換帳號登入（bountyMerge 回 409、帳號列沒被建出來）之後，用 Bearer 領到的籌碼會落在一個「不是帳號」的 key 底下，
// 任何人不帶 token 只要知道那個 uid 就花得掉。順便把別人先前用 bountyMerge 掛在這個 uid 列上的 merged_into 清掉
// （合併劫持：攻擊者拿還沒出現過的 uid 當來源合併，等於預先佔位；本人第一次帶 Bearer 出現時在這裡收回）。
// ON CONFLICT 帶 WHERE：列已經是「uid 對、沒有 merged_into」的常態就整句空操作，不為每個請求多寫一列 D1。
// 冪等；updated_at 沒有任何讀者，所以只在真的改了列時才動它。
const bountyEnsureAccount = (env, uid) => bountyAccountStatement(env, uid).run();
function bountyAccountStatement(env, uid) {
  return env.DELAY_DB.prepare(
    'INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES (?,?,0,NULL,?)' +
    ' ON CONFLICT(actor) DO UPDATE SET uid = excluded.uid, merged_into = NULL, updated_at = excluded.updated_at' +
    ' WHERE bounty_points.uid IS NOT excluded.uid OR bounty_points.merged_into IS NOT NULL'
  ).bind(uid, uid, Number(env.BOUNTY_NOW) || Date.now());
}

// 解析這一次請求「以誰的身分」寫入。回 { who }（用這個 key 讀寫）或 { res }（直接把這個錯誤回應丟給客戶端）。
//   Authorization: Bearer 有帶 → 用 firebaseUid 驗；驗不過一律 401 unauthorized（不降級成匿名：帶了壞 token 多半是過期，
//   悄悄當匿名處理會把使用者的兌換記到錯的 key 上）。驗過的 uid 先過 S0。
//   mode 'wallet'（花／查餘額：garage-redeem、garage-collect、cloud-ride、chips-me ?actor=）：
//     這個 actor 不是帳號、也沒併進任何人 → 它就是匿名裝置，who＝actor，不需要 token；
//     是帳號、或併進了某個帳號 → 必須帶那個帳號的 Bearer：沒帶 401 auth_required、是別人的 403 wrong_account，通過則 who＝帳號。
//   mode 'earn'（賺：bounty-submit、bounty-claim）：
//     actor 自己就是帳號（uid）→ 必須帶自己的 Bearer（同上兩種錯誤），who＝actor；
//     否則沿用 resolveActor 的行為（併過的裝置記進帳號，不需要 token；沒併過的記在自己名下）。
//     🔴 但有帶 Bearer、而那台裝置已經併進「別的」帳號 → 403 wrong_account：同一個瀏覽器換人登入，
//     裝置還歸前一個帳號，後一位賺的會悄悄記到前一位名下；客戶端帶了自己的 Bearer 卻拿到 200，就無從察覺。
//     （契約叫客戶端別帶 Bearer；帶了就得對得上，對不上就明說。）
// 🔴 呼叫端必須在「所有便宜的請求形狀檢查之後、第一次讀寫 D1 之前」呼叫（檢查早於任何寫入，但形狀錯的請求不必為它付 D1 讀取）。
async function bountyIdentity(request, env, actor, mode) {
  const m = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  let uid = null;
  if (m) {
    uid = await firebaseUid(env, m[1]);
    if (!uid) return { res: jsonRes({ error: 'unauthorized' }, 401, 'no-store') };
    await bountyEnsureAccount(env, uid);
  }
  const row = await env.DELAY_DB.prepare('SELECT uid, merged_into, points FROM bounty_points WHERE actor=?').bind(actor).first();
  const isAccount = !!(row && row.uid);
  // 這個 actor 背後的帳號：自己就是帳號＝它的 uid；併進別人的裝置＝merged_into；都不是＝null（匿名裝置）
  const acct = isAccount ? String(row.uid) : (row && row.merged_into ? String(row.merged_into) : null);
  if (mode === 'earn') {
    if (!isAccount) {
      if (uid && acct && uid !== acct) return { res: jsonRes({ error: 'wrong_account' }, 403, 'no-store') };
      // known:併進帳號的裝置,或自己賺到過點數的匿名裝置(點數是判定過的趟才給的)。其餘都算新身分。
      // 帶著登入但裝置沒併進帳號的不算:樣本記在那台裝置名下,而裝置編號是客戶端自己產生的。
      return { who: acct || actor, known: !!acct || (Number(row && row.points) || 0) > 0 };
    }
    if (!uid) return { res: jsonRes({ error: 'auth_required' }, 401, 'no-store') };
    if (uid !== actor) return { res: jsonRes({ error: 'wrong_account' }, 403, 'no-store') };
    return { who: actor, known: true };
  }
  if (acct === null) return { who: actor };
  if (!uid) return { res: jsonRes({ error: 'auth_required' }, 401, 'no-store') };
  if (uid !== acct) return { res: jsonRes({ error: 'wrong_account' }, 403, 'no-store') };
  return { who: acct };
}

// 🔴 正向掃描整包 payload 有沒有任何經緯度欄位（規格 §11：正向掃 key，不是抽查特定欄位）。
// 為什麼伺服器端也要擋:「上傳的是沿線里程不是座標」這句話會寫進隱私政策與 App 送審說明。
// 只靠客戶端不送的話，那句話就是一個沒有強制力的承諾——客戶端改版／debug 旗標任何一個手滑
// 都能讓座標流進 D1，而且不會有任何測試失敗。這裡直接 400，那句話才是真的。
const GEO_KEY_RE = /^(lat|lon|lng|latitude|longitude|coords?|position|geo)$/i;
function hasGeoKeys(v, depth) {
  if (v == null || typeof v !== 'object') return false;
  if ((depth || 0) > 8) return true;                 // 深到這種程度的結構本來就不該出現，保守判有
  if (Array.isArray(v)) return v.some(x => hasGeoKeys(x, (depth || 0) + 1));
  for (const k of Object.keys(v)) {
    if (GEO_KEY_RE.test(k)) return true;
    if (hasGeoKeys(v[k], (depth || 0) + 1)) return true;
  }
  return false;
}
// 只留 d(公尺) t(台北當日秒) v(m/s) acc(公尺) 四個數值欄位。多的欄位直接丟不報錯:
// 前端日後多帶一個 debug 欄位不該讓整趟上傳失敗，但那個欄位也絕不該進 D1。
// (夾帶座標是另一回事——那個要 400，見 hasGeoKeys。)
// 🔴 沒有速度、沒有精度（null）存成 null，不是 0：Number(null) 是 0，舊版把「沒有都卜勒速度」存成「速度 0」，
// 停靠判定就把高速通過的每一站都當成停過，寫進人數與下架之後收不回。
function sanitizeSamples(arr, max) {
  const out = []; let dropped = 0;
  for (const s of arr) {
    const d = Number(s && s.d), t = Number(s && s.t);
    const v = s && s.v != null ? Number(s.v) : NaN, acc = s && s.acc != null ? Number(s.acc) : NaN;
    if (!Number.isFinite(d) || !Number.isFinite(t)) { dropped++; continue; }
    out.push({ d: Math.round(d * 10) / 10, t: Math.round(t), v: Number.isFinite(v) ? Math.round(v * 100) / 100 : null,
      acc: Number.isFinite(acc) ? Math.round(acc) : null });
    if (out.length >= max) break;
  }
  return { samples: out, dropped };
}
// 上傳端的來源資訊 {platform, app, simulator}（路段懸賞 v2）。回 null＝不合格，呼叫端回 400 app_only。
// GPS 錄程只收 iOS／Android 的 App；網頁與其他來源一律不收（這一關是產品政策、管的是來源，
// 不是防偽；防偽靠判定端的各重檢查）。
// 只留這三個欄位，其他鍵丟掉；app 截到 32 字、simulator 只有嚴格的 true 才算（"true" 字串不算）。
function sanitizeClient(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  if (c.platform !== 'ios' && c.platform !== 'android') return null;
  return { platform: c.platform, app: typeof c.app === 'string' ? c.app.slice(0, 32) : '', simulator: c.simulator === true };
}
// 樣本列上存的 client JSON → 物件。舊列與直接寫入的測試列是 NULL，一律視為「不是模擬器」。
function bountyClientOf(row) {
  try { const c = JSON.parse((row && row.client) || 'null'); return (c && typeof c === 'object') ? c : {}; }
  catch (e) { return {}; }
}

// 把內部的計價單位聚合成對外的旅程卡。使用者看到的是「枋寮→台東 南迴線 39 點」，
// 不是六千筆 (段,車種,方向) 的內部帳。
// 端點名（枋寮／台東）刻意不在這裡算——排出一條路需要里程順序，那住在前端的 lineNetwork()。
// 把線網拓樸複製進 worker 等於製造第二個真相源，改點時兩邊會不同步。
// claimCounts 由呼叫端查好傳進來（純函式不碰 DB，才測得動）。
// v2 每張卡多三個欄位（舊欄位 samples／coverN 原樣保留給舊客端，它們數的是「趟」）：
//   need        這一段要幾位「不同的人」才收滿（coverDistinct 過桶取；設定檔缺該家族的鍵就退回 coverN）
//   distinctOk  這張卡各單位 distinct_ok_users 的最小值——最缺人的那一段決定這張卡還差多少
//   covered     這張 track 卡的所有單位都已收滿（covered_at 有值）＝這張卡已經接不了了（bountyClaim 只接沒收滿的單位）。
//               一般線的 track 收滿就下架、進不到這裡；只有常青線（chips.evergreen）收滿後還留在板上，所以 covered:true
//               實際上只會是常青線的 track 卡。dwell 卡恆為 false：停站點收滿仍在架上、仍可接（獎勵衰減不歸零），行為不變。
//               卡上還有沒收滿的單位時，已收滿的單位不算進這張卡（units／points／unitKeys／samples 只描述
//               還接得了的那些，與 bountyClaim 實際會鎖的單位一致，也與一般線「收滿的單位不見了」相同）；
//               整張卡都收滿了才把全部單位放回來給客端顯示。
//               排序：未收滿的在前，收滿的排最後。
function groupBoardRows(rows, claimCounts, coverN, coverDistinct) {
  const m = new Map();
  const add = (c, r) => {
    c.unitKeys.push(r.seg_key);
    c.units += 1;
    c.points += Number(r.points) || 0;
    c.samples += Number(r.sample_count) || 0;
    c.distinctOk = Math.min(c.distinctOk, Number(r.distinct_ok_users) || 0);
    const k = `${r.seg_key}|${r.train_kind}|${r.dir}|${r.kind}|${r.slot || ''}`;
    c.claimers = Math.max(c.claimers, (claimCounts && claimCounts.get(k)) || 0);
  };
  const done = new Map();          // cardId → 已收滿的 track 列，先放旁邊，等看完整張卡再決定要不要放回來
  for (const r of rows) {
    const id = bountyCardId(r), ln = bountySegLine(r.seg_key);
    let c = m.get(id);
    if (!c) {
      const bucket = BOUNTY_SYS_BUCKET[ln.sys];
      const cn = (coverN && coverN[bucket]) || 1;
      const dn = Number(coverDistinct && coverDistinct[bucket]);
      c = { id, sys: ln.sys, lnId: ln.lnId, dir: Number(r.dir), trainKind: r.train_kind,
        kind: r.kind, slot: r.slot || '', unitKeys: [], units: 0, points: 0, samples: 0,
        claimers: 0, coverN: cn, need: dn > 0 ? dn : cn, distinctOk: Infinity, covered: false };
      m.set(id, c);
    }
    if (r.kind === 'track' && Number(r.covered_at) > 0) {
      if (!done.has(id)) done.set(id, []);
      done.get(id).push(r);
    } else add(c, r);
  }
  for (const [id, list] of done) {
    const c = m.get(id);
    if (c.units > 0) continue;     // 還有沒收滿的單位：收滿的那幾個不顯示，卡片照常開放
    c.covered = true;
    for (const r of list) add(c, r);
  }
  // 未收滿的排前面；同一組裡點數高的排前面：那正是「還沒人跑、值得跑」的訊號，不必另外做推薦
  return [...m.values()].sort((a, b) => (a.covered - b.covered) || b.points - a.points || a.id.localeCompare(b.id));
}

// GET /api/bounty-board：公開、免驗證。網頁也讀得到（規格 §9：看得到、接不了）。
async function bountyBoard(request, env) {
  const cacheKey = new Request(new URL('/api/bounty-board', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const rules = await bountyRules(env);
    const now = Date.now();
    // track 收滿就下架；dwell 收滿仍留在架上（規格 §4：停站點獎勵衰減但不歸零，
    // 因為任何軌跡經過車站都自帶樣本，邊際成本近零）。
    // v2 例外：chips.evergreen 裡的線（南迴線、臺東線；鍵是 sys|lnId）收滿後照出——那兩條線的錄程籌碼有偏遠加成，
    // 收滿了也仍是值得去跑的線，下架等於把使用者最該去的地方藏起來。比對用 substr 不用 LIKE：
    // 'tra_sched' 裡的底線在 LIKE 是萬用字元。
    // 退場的列（換班表之後清單已經沒有的單位，見 bountyValuationCron）一律不出，常青線也一樣。
    const ever = (rules.chips && Array.isArray(rules.chips.evergreen) ? rules.chips.evergreen : [])
      .filter(k => typeof k === 'string' && k);
    const rs = await env.DELAY_DB.prepare(
      "SELECT seg_key, sys, train_kind, dir, kind, slot, points, sample_count, distinct_ok_users, covered_at FROM bounty_board" +
      " WHERE retired=0 AND (kind='dwell' OR covered_at IS NULL" + ever.map(() => ' OR substr(seg_key, 1, length(?)) = ?').join('') + ')'
    ).bind(...ever.flatMap(k => [k + '|', k + '|'])).all();
    const cs = await env.DELAY_DB.prepare(
      "SELECT seg_key, train_kind, dir, kind, slot, COUNT(DISTINCT actor) AS n FROM bounty_claims INDEXED BY idx_claims_expiry" +
      " WHERE status='open' AND expires_at > ? GROUP BY seg_key, train_kind, dir, kind, slot"
    ).bind(now).all();
    const counts = new Map((cs.results || []).map(r =>
      [`${r.seg_key}|${r.train_kind}|${r.dir}|${r.kind}|${r.slot || ''}`, Number(r.n) || 0]));
    const cards = groupBoardRows(rs.results || [], counts, rules.coverN, rules.coverDistinct);
    const body = { at: now, coverN: rules.coverN, cards };
    // 估值的兩個狀態（一句查詢讀兩列，見 BOUNTY_RETIRE_BLOCK_KEY、BOUNTY_VALUATION_OK_KEY）：
    // retireBlock：沒擋＝null，擋下中＝{at, generatedAt, msg}；valuationOk：從沒成功過＝null，否則是最後一次成功估值的 {at, generatedAt}。
    // 「沒擋下」不等於「估值正常」，要看估值有沒有在跑得看 valuationOk 有多新。
    // 讀不到（D1 錯誤、值壞掉）就把兩個欄位一起省略，讀的人才分得出「沒有」與「不知道」；這一句失敗不影響看板本身。
    const state = await bountyReadValuationState(env);
    if (state !== undefined) { body.retireBlock = state.retireBlock; body.valuationOk = state.valuationOk; }
    // 板一天只重算一次，但 claimers 會隨時變——5 分鐘是「認領人數夠新」與「別把 D1 打爆」的折衷（retireBlock、valuationOk 跟著同一份快取）
    return await jsonResCached(edge, cacheKey, body, 200, 'public, s-maxage=300, stale-while-revalidate=900');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=60');
  }
}

// POST /api/bounty-claim：接下一張旅程卡。
// 🔴 鎖的是價格，不是獨佔權（規格 §3）。第二個人照樣接得到、照樣計點——捷運段的採用門檻本來
// 就需要多趟一致（N≥3），做成獨佔會直接擋掉自己需要的樣本。使用者只看到「已有 N 人接了這段」。
// 身分：認領是「賺」不是「花」（bountyIdentity 'earn'）。併過的裝置不帶 Bearer 照樣記進帳號；actor 自己就是 uid 時
// 必須帶那個 uid 的 Bearer——沒帶 401 auth_required、帶了別人的 403 wrong_account、Bearer 驗不過 401 unauthorized。
async function bountyClaim(request, env) {
  // 節流擋在任何 D1 寫入之前（比照 delayHistory:被擋掉的請求若已經花掉錢，擋在後面等於沒擋）
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || !isActorId(b.actor)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  const parts = String(b.cardId || '').split('|');
  if (parts.length !== 6 || !parts[0] || !parts[1] || !parts[3] || (parts[4] !== 'track' && parts[4] !== 'dwell'))
    return jsonRes({ error: 'bad_card' }, 400, 'no-store');
  const [sys, lnId, dirStr, trainKind, kind, slot] = parts;
  const dir = Number(dirStr);
  if (!(dir === 0 || dir === 1)) return jsonRes({ error: 'bad_card' }, 400, 'no-store');
  // 線名跟上傳用同一條規則（長度上限、不含控制字元）；它底下會拿去當 seg_key 的開頭比對。
  if (!BOUNTY_LINE_ID_RE.test(lnId)) return jsonRes({ error: 'bad_card' }, 400, 'no-store');
  try {
    // 身分（見 bountyIdentity 'earn'）：認領是「賺」不是「花」——併過的裝置不帶 Bearer 照樣記進帳號（網頁的認領只送 actor＋cardId，
    // 永遠不帶 Bearer）；只有 actor 自己就是 uid 時才必須帶那個 uid 的 Bearer。擋在第一次讀寫 D1 之前。
    const idn = await bountyIdentity(request, env, b.actor, 'earn');
    if (idn.res) return idn.res;
    const actor = idn.who;
    const now = Date.now(), expires = now + 86400000;
    // 只認領還開著的單位。track 收滿就下架；dwell 收滿仍可接（獎勵衰減但不歸零）；退場的列（見 bountyValuationCron）不能接
    // 🔴 「這條線的單位」＝seg_key 以「sys|線名|」開頭，用範圍比對（「}」是「|」的下一個字元），不用 LIKE：
    // LIKE 會把線名裡的 % 與 _ 當萬用字元，一張卡就不只對到一條線。一張卡展開的列數上界＝那條線的單位數。
    const rs = await env.DELAY_DB.prepare(
      "SELECT seg_key, points FROM bounty_board WHERE sys=? AND train_kind=? AND dir=? AND kind=? AND slot=?" +
      " AND seg_key >= ? AND seg_key < ? AND retired=0 AND (kind='dwell' OR covered_at IS NULL)"
    ).bind(sys, trainKind, dir, kind, slot, sys + '|' + lnId + '|', sys + '|' + lnId + '}').all();
    const units = rs.results || [];
    if (!units.length) return jsonRes({ error: 'no_open_units' }, 404, 'no-store');
    const claimId = 'cl-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    const stmt = env.DELAY_DB.prepare(
      'INSERT INTO bounty_claims (id,actor,seg_key,train_kind,dir,kind,slot,points_locked,claimed_at,expires_at,status)' +
      " VALUES (?,?,?,?,?,?,?,?,?,?,'open')");
    // 🔴 同一張卡再接一次＝取代這個人在這些單位上還開著的舊認領：舊版每接一次就多一組列、不去重，
    // 一個匿名身分接一千次同一張卡，判定時那一句要讀回幾萬列（不算讀取量、子請求也擋不住）。
    // 判定本來就只用「最近的那一筆」（claimed_at 最晚＝expires_at 也最晚，見 bountyVerifyTrain 的認領那一句），刪掉較舊的不改變任何判定結果；
    // 每人每個單位最多留一筆開著的，一個人的認領列數上界就是題庫的單位數。同一個 batch＝同一筆交易，先刪再插。
    // 「INDEXED BY idx_claims_actor」是刻意的：這一句只能走 idx_claims_actor（這個人自己的，有上界），不能走 idx_claims_unit
    // （那個單位上所有人的 open 認領、含早就過期的——匿名身分免費，人數沒有上界），也不能全表掃描。
    // 不用一元加號（+seg_key）去勸規劃器：統計若是在「表被單一身分占滿」時算的（上線初期只有自己在測、有人跑了 PRAGMA optimize），
    // 規劃器認定 actor 毫無選擇性，加號擋掉 idx_claims_unit 之後它改走全表掃描；INDEXED BY 不看統計。
    // 索引被刪或改名時這一句會直接報錯，不會默默退回掃描。守門人：verify_bounty_hardening.mjs 的 CL2c、CL4a（兩種統計形狀）。
    await env.DELAY_DB.batch([
      env.DELAY_DB.prepare(
        "DELETE FROM bounty_claims INDEXED BY idx_claims_actor WHERE actor=? AND status='open' AND train_kind=? AND dir=? AND kind=? AND slot=?" +
        ' AND seg_key IN (SELECT value FROM json_each(?))'
      ).bind(actor, trainKind, dir, kind, slot, JSON.stringify(units.map(u => u.seg_key))),
      ...units.map((u, i) =>
        stmt.bind(`${claimId}|${i}`, actor, u.seg_key, trainKind, dir, kind, slot, Number(u.points) || 0, now, expires))]);
    const cnt = await env.DELAY_DB.prepare(
      "SELECT COUNT(DISTINCT actor) AS n FROM bounty_claims INDEXED BY idx_claims_unit WHERE seg_key=? AND train_kind=? AND dir=? AND kind=? AND slot=?" +
      " AND status='open' AND expires_at > ?"
    ).bind(units[0].seg_key, trainKind, dir, kind, slot, now).first();
    return jsonRes({
      ok: true, claimId, units: units.length,
      pointsLocked: units.reduce((a, u) => a + (Number(u.points) || 0), 0),
      expiresAt: expires, claimers: Number(cnt && cnt.n) || 1,
    }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'claim_failed' }, 503, 'no-store');
  }
}

// 伺服器端寫入總閘（2026-07-29 稽核：「沒有伺服器功能總閘」）。出事時把 BOUNTY_WRITES 設成
// 'off' 就能立刻停掉所有懸賞寫入，不必改前端、不必等 App 送審——前端把批次留在上傳佇列，
// 恢復後照樣傳得上來。預設開著：沒設這個變數的環境行為完全不變。
// 刻意不擋 /api/bounty-merge：它要帶有效的 Firebase token、還受 AUTH_LIMITER 限流，而且不「賺」任何新東西——
// 點數與籌碼是把既有的列改名到帳號底下（總量守恆；雙胞胎解鎖的退款只是把重複那座已花的價格還回去）。
// 它每次呼叫會新增的只有 bounty_points 的兩列（帳號列、來源的墓碑列），是有界的。關掉它的代價則是真的：
// 停機期間登入的人合併不了、看不到自己登入前的貢獻，而且帳號列建不出來，後面的錢包規則（bountyIdentity）就認不得他。
// （舊版寫「只搬既有的列、不長資料」——①b 加了墓碑列、S0 加了帳號列之後那句話已經不成立，理由改寫成上面這樣。）
function bountyWritesOff(env) { return String(env.BOUNTY_WRITES || '').toLowerCase() === 'off'; }

const BOUNTY_MAX_SAMPLES_PER_BATCH = 600;   // 60 秒批次 @1Hz ＝ 60 筆；600 給重試合併留十倍餘裕
// 每人每日批次上限（2026-07-29 稽核：「沒有每 actor／每日總量」）。一批＝60 秒錄製，
// 720 批＝12 小時，比任何一天真實的乘車紀錄都寬，但把「單一 actor 無限灌」壓成一個有界的數字。
// 🔴 誠實揭露這道防線的極限：actor 是客戶端產生的，換一個 actor 就換到一份新額度。它擋得住的是
// 失控重試與單機灌資料；有決心的分散式灌注要靠另外三件事合起來擋——BOUNTY_LIMITER（每 IP 每分鐘）、
// 下面的路線白名單（unknown_line：形狀對但不存在的線一律不收），以及 BOUNTY_WRITES=off 總閘。
const BOUNTY_MAX_BATCHES_PER_DAY = 720;
// 新身分(沒併進帳號、也還沒有任何一趟拿到點數的匿名裝置)合起來一天最多收這麼多樣本位元組。
// 上面那道每人每日上限是「每個身分各一份」,身分是客戶端自己產生的,所以它對新身分沒有總量上界;這一個數字才是。
// 有帳號的、賺到過點數的不算在內——他們各自有每人每日上限,而且這裡滿了也不會擋到他們。
// 數字的根據:App 每 60 秒送一批、兩筆樣本至少隔 0.9 秒,一批最多約 67 筆、約 3 KB;乘上 2026-12-08 量到的
// 全站尖峰日批數之後還留了餘裕,而且是把全站都當成新身分來算(根據在 docs/bounty/lanes/sec-mid-1208-handoff.md)。
// 滿了回 429 daily_quota:App 把它當成「晚點再送」,批次留在手機裡,隔天(台北日)額度重開就送得進來。
const BOUNTY_NEW_ACTOR_DAILY_BYTES = 64 * 1024 * 1024;
// 乘車日只收「最近 7 天到明天」。往前：更舊的批次補傳沒有意義（驗證 cron 隔日就跑完了）；
// 往後：未來日期是純粹的偽造訊號。順帶讓上面的每日額度真的有界——不然換一個假日期就換到新額度。
const BOUNTY_TRIP_DATE_BACK_DAYS = 7;
// 🔴 lnId 不可以用 ASCII 白名單擋（2026-07-29 修）：台鐵 16 條線的 id 本身就是中文
// （data/tra.json 的 lines[].id ＝「南迴線」「山線」「海線」…），舊的
// /^[A-Za-z0-9_-]{1,32}$/ 會讓每一批台鐵上傳吃 400 bad_line ——而懸賞刻意只收台鐵、
// 高鐵、林鐵（捷運不進懸賞），所以那等於整條上傳路徑是死的。
// 後端 394 項驗收之所以全綠：submit 的 fixture 寫 lnId:'NH'，那是早就作廢的鍵空間，
// 剛好是 ASCII —— fixture 缺了「能讓它變紅的那一筆」。
// 仍然必須擋 '|'：seg_key（sys|lnId|A|B）與卡片 id（sys|lnId|dir|…）都用它分段，
// 放進來就能偽造段鍵。控制字元一併擋掉。
const BOUNTY_LINE_ID_RE = /^[^|\u0000-\u001f\u007f]{1,32}$/u;
// requestId：客戶端每批固定一個（重送同一批時不變），用來去重。字元集與 isActorId 相同，
// 而且刻意不含 '.'——樣本 id 用 '.' 把 actor 與 requestId 接起來（見 bountySubmit），
// 兩邊都不可能含 '.'，接出來的 id 才是一對一（不會有 (a-b, c) 與 (a, b-c) 撞成同一個 id）。
const BOUNTY_REQUEST_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
// POST /api/bounty-submit：沿途每 60 秒一批。一批一列、不在寫入時合併——
// 每批獨立可驗，斷線／沒電時已經傳出去的不會丟，這是「部分覆蓋也計點」的前提（規格 §5）。
// 身分：上傳是「賺」不是「花」（bountyIdentity 'earn'）。併過的裝置不帶 Bearer 照樣記進帳號；actor 自己就是 uid 時
// 必須帶那個 uid 的 Bearer——沒帶 401 auth_required、帶了別人的 403 wrong_account、Bearer 驗不過 401 unauthorized。
async function bountySubmit(request, env, ctx) {
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || !isActorId(b.actor)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  // 🔴 GPS 錄程限 App：沒帶 client、或 platform 不是 ios／android 一律 400 app_only。
  // 擋在所有形狀檢查之前——這是「誰能上傳」的問題，不是「這批資料長怎樣」的問題。
  const client = sanitizeClient(b.client);
  if (!client) return jsonRes({ error: 'app_only' }, 400, 'no-store');
  // requestId 有帶就必須格式正確：帶了卻被悄悄忽略，客戶端以為有去重、實際每次重送都多一列，
  // 而且沒有任何錯誤訊息——寧可 400 讓客戶端立刻發現。沒帶（undefined／null）維持舊行為（隨機 id）。
  let requestId = null;
  if (b.requestId !== undefined && b.requestId !== null) {
    if (typeof b.requestId !== 'string' || !BOUNTY_REQUEST_ID_RE.test(b.requestId))
      return jsonRes({ error: 'bad_request_id' }, 400, 'no-store');
    requestId = b.requestId;
  }
  if (!/^[A-Za-z0-9_-]{1,16}$/.test(String(b.sys || '')) || !BOUNTY_LINE_ID_RE.test(String(b.lnId || '')))
    return jsonRes({ error: 'bad_line' }, 400, 'no-store');
  if (!/^[0-9A-Za-z]{1,8}$/.test(String(b.trainNo || ''))) return jsonRes({ error: 'bad_train' }, 400, 'no-store');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.tripDate || ''))) return jsonRes({ error: 'bad_date' }, 400, 'no-store');
  // BOUNTY_NOW 是既有的測試鉤（驗證 cron 也用同一個）：日期窗若綁死真實時鐘，測試會在今天全綠、
  // 下週自己變紅，那種紅燈最難辨認。台北無日光節約，固定 +8 讀 UTC 欄位即得台北日。
  const twToday = isoFromDate(new Date((Number(env.BOUNTY_NOW) || Date.now()) + 8 * 3600 * 1000));
  if (String(b.tripDate) < addDays(twToday, -BOUNTY_TRIP_DATE_BACK_DAYS) || String(b.tripDate) > addDays(twToday, 1))
    return jsonRes({ error: 'bad_date' }, 400, 'no-store');
  const dir = Number(b.dir);
  if (!(dir === 0 || dir === 1)) return jsonRes({ error: 'bad_dir' }, 400, 'no-store');
  if (!Array.isArray(b.samples) || !b.samples.length || b.samples.length > BOUNTY_MAX_SAMPLES_PER_BATCH)
    return jsonRes({ error: 'bad_samples' }, 400, 'no-store');
  if (hasGeoKeys(b)) return jsonRes({ error: 'coordinates_not_accepted' }, 400, 'no-store');
  const { samples, dropped } = sanitizeSamples(b.samples, BOUNTY_MAX_SAMPLES_PER_BATCH);
  if (!samples.length) return jsonRes({ error: 'bad_samples' }, 400, 'no-store');
  try {
    // 路線白名單（2026-07-29 稽核：「sys／lnId 只驗字串形狀，不驗是否為真實路線」）。
    // 判準用 data/bounty_units.json——就是驗證 cron 自己用的那一份，所以「過得了這關」等於
    // 「這批資料日後判得出結果」。形狀對但不存在的線（亂打、舊鍵空間、捷運）以前照收，
    // 只會在 D1 裡變成永遠 pending 的垃圾列，每天被 cron 重讀一次。
    // fail-closed：資產讀不到就 503，讓客戶端把批次留在上傳佇列重試，不要收無法驗證的資料。
    let units;
    try { units = await bountyUnits(env); }
    catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
    if (!units || !units.lines || !units.lines[`${b.sys}|${b.lnId}`])
      return jsonRes({ error: 'unknown_line' }, 400, 'no-store');
    // 身分（見 bountyIdentity 'earn'）：上傳是「賺」不是「花」——併過的裝置不帶 Bearer 照樣記進帳號（App 的錄程上傳不帶 Bearer）；
    // 只有 actor 自己就是 uid 時才必須帶那個 uid 的 Bearer，不然任何人拿著別人的 uid 就能往他名下灌樣本。擋在第一次讀寫 D1 之前。
    const idn = await bountyIdentity(request, env, b.actor, 'earn');
    if (idn.res) return idn.res;
    const actor = idn.who;
    // 有 requestId 時樣本 id 是確定值：同一批重送（回應掉了、使用者連點）撞到同一個 id，DB 只會有一列。
    // 🔴 用「解析前」的 b.actor 而不是 resolveActor 之後的 actor：裝置 token 在兩次重送之間被併進 uid 時，
    // 解析後的 actor 會變，id 跟著變，去重就對不上；b.actor 是客戶端自己送的，兩次重送一定相同。
    // 前綴 'rq.' 與隨機 id 的 'bs-' 是兩個命名空間，互相撞不到。
    const fixedId = requestId ? `rq.${b.actor}.${requestId}` : null;
    const okBody = (id) => ({ ok: true, id, verdict: 'pending', accepted: samples.length, dropped });
    if (fixedId) {
      // 已經收過：直接回與第一次相同形狀的成功回應。放在每日額度檢查之前——額度剛好滿的那一刻重送
      // 一批「已經收下」的資料，不該被 429 擋掉（那會讓客戶端以為這批沒上傳成功而永遠重試）。
      const dup = await env.DELAY_DB.prepare('SELECT 1 AS x FROM bounty_samples WHERE id=?').bind(fixedId).first();
      if (dup) return jsonRes(okBody(fixedId), 200, 'no-store');
    }
    // 每人每日批次上限。idx_samples_trip (actor, trip_date, train_no) 正好服務這個 COUNT，
    // 而且擋在 INSERT 之前——擋在後面等於已經寫進去了才說不行。
    // gone：本人已經刪掉這一趟（/api/bounty-erase）。手機裡還沒傳完的批次照樣回成功讓它清掉，但不入庫。
    const marks = await Promise.all([b.actor, actor].map(a => erasedKey(a, String(b.tripDate), String(b.trainNo), String(b.sys))));
    const used = await env.DELAY_DB.prepare(
      'SELECT COUNT(*) AS n, EXISTS (SELECT 1 FROM kv_blobs WHERE k IN (?,?)) AS gone FROM bounty_samples INDEXED BY idx_samples_trip WHERE actor=? AND trip_date=?'
    ).bind(...marks, actor, String(b.tripDate)).first();
    if (used && used.gone) return jsonRes(okBody(fixedId || 'erased'), 200, 'no-store');
    if ((Number(used && used.n) || 0) >= BOUNTY_MAX_BATCHES_PER_DAY)
      return jsonRes({ error: 'daily_quota' }, 429, 'no-store');
    // submitted_at 與上面的乘車日窗用同一個時鐘（BOUNTY_NOW 是測試鉤，正式環境沒設＝真時鐘，行為不變）：
    // 驗證 cron 的防偽閘以這個時間當日期窗的基準（integrityGate 的 uploadedAt），釘死時鐘的測試若只釘窗、不釘這個，
    // 走完整條上傳路徑的趟會拿「真實現在」去比釘死的乘車日，被判成日期不合。
    const now = Number(env.BOUNTY_NOW) || Date.now();
    const payload = JSON.stringify(samples);
    // 新身分的全站每日總量（BOUNTY_NEW_ACTOR_DAILY_BYTES）。擋在 INSERT 之前、已收過的重送與每人上限之後。
    if (!idn.known && !(await dayBudgetTake(env, 'bounty_new', payload.length, BOUNTY_NEW_ACTOR_DAILY_BYTES, now))) {
      console.error('[bounty-submit] 新身分的全站每日總量用完,今天不再收新身分的樣本');
      return jsonRes({ error: 'daily_quota' }, 429, 'no-store');
    }
    const id = fixedId || ('bs-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 10));
    // OR IGNORE：兩個相同 requestId 的請求同時抵達時，上面的 SELECT 兩邊都看不到對方，最後由主鍵擋下第二筆。
    await env.DELAY_DB.prepare(
      'INSERT OR IGNORE INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,client)' +
      " VALUES (?,?,?,?,?,?,?,?,NULL,?,'pending',?)"
    ).bind(id, actor, String(b.sys), String(b.lnId), String(b.trainNo), dir, String(b.tripDate),
      payload, now, JSON.stringify(client)).run();
    // 乘客回報誤點車位置：收件成功後順手把最後一個好點寫進即時表（crowdNoteSubmit）。丟背景、例外只記 log，
    // 不影響這一批的回應，也不碰上面的錄程列與判定給點。
    const crowdTask = crowdNoteSubmit(env, actor, b, samples, now, units).catch(e => console.error('[tra-crowd] 即時表寫入失敗:', (e && e.message) || String(e)));
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(crowdTask);
    // 立刻回，前端當下蓋灰章（規格 §3：當下先蓋灰章，事後再驗證）
    return jsonRes(okBody(id), 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'submit_failed' }, 503, 'no-store');
  }
}

// ── 乘客回報誤點車位置（2026-12-10）──────────────────────────────────────────────
// 車上正在錄程的乘客，App 每 60 秒把一批沿線里程送進 /api/bounty-submit。收件成功後順手把「這一批最後一個好點」寫進即時表
// tra_crowd_live（schema/0031），GET /api/tra-crowd 把最近 5 分鐘有點、通過合理性檢查的車給地圖，地圖改用乘客位置畫誤點車。
// 介面（欄位、換算、用戶端怎麼用）：native 主樹 build/乘客回報誤點車位置_1210/介面草案.md；這一區是那份的伺服器實作。
// 🔴 錄程入庫與 03:30 判定給點完全不動：即時表只在 INSERT 成功之後、丟 waitUntil 背景寫，失敗只記 log；合理性檢查只決定地圖用不用，不影響點數。
// 🔴 回應不帶任何乘客 id：表裡的 rider 是 SHA-256(actor|營運日) 的前 16 字，只在伺服器內部用來分「同一位乘客」。
const CROWD = {
  ACC_MAX: 50,            // 精度 > 50 m 的點不用（隧道、地下段 GPS 凍住時 acc 常 ≥100）
  ACC_MOVING: 200,        // 整批都 > 50 m：有行車速度的點放寬到這麼多（12-26 重播 100–200 m 的點誤差中位 25 m；凍住的點沒有速度，照舊不用）
  FRESH_SEC: 180,         // 收件時最後一點離現在 ≤ 3 分才寫即時表
  FUTURE_SEC: 60,         // 比現在晚超過 1 分的點（手機時鐘錯）不收
  MAX_AGE: 300,           // /api/tra-crowd 只列最新一點 ≤ 300 秒的車
  STILL_M: 50,            // 50 m 內算沒動
  STILL_SEC: 120,         // 沒動超過 2 分、官方已報到後面的站 → 下車忘了停錄
  STOP_V: 0.6,            // m/s；停站判定與 bench/crowd.mjs 同值
  STATION_M: 400,         // 離本班停靠站 400 m 內算在站上
  RIDE_V: 5,              // m/s；走路到不了，這麼快就是在車上
  RIDE_M: 300,            // 沒有速度時：一批（約 60 秒）裡走了這麼遠也算在車上
  EARLY_SEC: 120,         // 比表定早 2 分以上 → 多半選錯車次
  MISMATCH_MIN: 300,      // 跟官方差超過 max(5 分, 官方的一半) → 多半選錯車次
  LATE_MAX: 3600,         // TDX 斷線時：晚超過 60 分 → 不收
  BACK_M: 200,            // 比上一點倒退超過 200 m → 那一點丟掉
  VMAX: 45,               // m/s（162 km/h）；台鐵最快 150 km/h，兩點相隔 ≥ 20 秒才比
  AHEAD_M: 1000,          // 這一點比官方新、官方卻已報到前方這麼遠以外的站 → 人不在車上（12-26 重播 159 個比官方新的點，官方最多在前方 120 m）
  ROUTE_M: 500,           // 點在這班車沿線站的里程範圍外超過 500 m → 那一點丟掉
  MERGE_SEC: 90,          // 同一班多位乘客：90 秒內的點用 v×Δt 推到最新那一點的時刻取中位數
  OFFICIAL_FRESH_MS: 600e3, // 官方資料（TrainLiveBoard UpdateTime）10 分內才算「TDX 沒斷」
  PAST_M: 15000,          // 人比官方還沒報到的下一站再過去這麼多 → 搭的是前面另一班（官方晚兩三分鐘才報通過，快車一站接一站，門檻太小會誤擋）
  PAST_LAG: 180,          // 上一條只在這一點不比官方資料新超過 3 分時比
  OFFICIAL_OLD_SEC: 7200, // 斷線時還拿斷線前最後一份來比站序與誤點上限的期限
  CACHE_SEC: 15,          // 邊緣快取
  WATCH_FLUSH_MS: 30e3,   // 「正在看」計數在 isolate 記憶體累加，最快 30 秒寫一次 D1
  WATCH_MINUTES: 3,       // watch＝最近 3 個整分鐘桶裡最大的一桶
};
const crowdNorm = s => String(s == null ? '' : s).replace(/台/g, '臺').replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim();
const crowdNowMs = env => Number(env && env.BOUNTY_NOW) || Date.now();   // BOUNTY_NOW 是既有的測試鉤（正式環境沒設）
// 營運日台北 00:00 的 epoch 秒
const crowdDayBase = day => Date.parse(day + 'T00:00:00Z') / 1000 - 8 * 3600;

async function crowdRider(actor, day) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(actor) + '|' + day)));
  let s = '';
  for (let i = 0; i < 8; i++) s += h[i].toString(16).padStart(2, '0');
  return s;
}

// 寫即時表：每「營運日×車次×乘客」只留最新一點（WHERE excluded.t > 舊 t：晚到的舊批次不蓋新點）。
// pd/pt＝上一點，只在同一條線時留（換線時里程不能比）。still_at：這一批從某一點起一直在 50 m 內，整批都沒動（?11=1）而且跟舊點也在 50 m 內時沿用舊的起點。
// 🔴 UPDATE 的 SET 右邊讀的都是「改之前」的舊值（SQLite 語意），所以 pd = tra_crowd_live.d 拿到的是上一點不是這一點。
// bad、first_at 不動：判過選錯車次、下車忘了停錄的人，要有行車速度的新點又對得上才恢復（crowdBuild）。
const CROWD_UPSERT =
  'INSERT INTO tra_crowd_live (trip_date,train_no,rider,ln,d,t,v,acc,pd,pt,still_at,first_at,bad,bad_at)' +
  ' VALUES (?1,?2,?3,?4,?5,?6,?7,?8,NULL,NULL,?9,?10,?12,?13)' +
  ' ON CONFLICT(trip_date,train_no,rider) DO UPDATE SET' +
  ' pd = CASE WHEN tra_crowd_live.ln = excluded.ln THEN tra_crowd_live.d END,' +
  ' pt = CASE WHEN tra_crowd_live.ln = excluded.ln THEN tra_crowd_live.t END,' +
  ' still_at = CASE WHEN ?11 = 1 AND tra_crowd_live.ln = excluded.ln AND abs(excluded.d - tra_crowd_live.d) <= ' + CROWD.STILL_M +
  ' THEN tra_crowd_live.still_at ELSE excluded.still_at END,' +
  " bad_at = CASE WHEN ?14 = 1 AND tra_crowd_live.bad = 'wait' THEN NULL ELSE tra_crowd_live.bad_at END," +
  " bad = CASE WHEN ?14 = 1 AND tra_crowd_live.bad = 'wait' THEN NULL ELSE tra_crowd_live.bad END," +
  ' ln = excluded.ln, d = excluded.d, t = excluded.t, v = excluded.v, acc = excluded.acc' +
  ' WHERE excluded.t > tra_crowd_live.t';

// bountySubmit 收件成功後呼叫。回傳沒寫的原因（測試用），寫了回 'ok'。只收台鐵：高鐵、林鐵不在這個功能裡。
// bad 的值除了 schema/0031 列的，還有 wait（可能在月台等車）與 ahead（搭的是前面另一班）。
// 可能還在月台等車的人先記成 wait、不給地圖：車還沒來時，那一點會把車提早畫到月台。
// 判法＝這個人這班車還沒有列，而這一批沒有行車速度、人又在車站旁；車卡在站間時才開錄的照用（那時官方沒有新讀數，乘客位置最有用）。
// 之後有行車速度就取消；官方報這班車正在那一站時也能用（crowdBuild）——車被扣在站上才開錄的人，12-26 有 67 趟 715 分鐘因為整段不寫而沒用到。
// 營運日收「台北今天」與「昨天」：跨午夜的車過了 00:00 營運日還是昨天；昨天的點能過 3 分鐘新鮮度，就一定是還在跑的跨午夜車。
async function crowdNoteSubmit(env, actor, b, samples, nowMs, units) {
  // 模擬器的錄程仍供測試判定，但不能改變乘客看到的即時車位。
  if (b.client?.simulator === true) return 'simulator';
  if (String(b.sys) !== 'tra_sched') return 'sys';
  const today = isoFromDate(new Date(nowMs + 8 * 3600e3)), day = String(b.tripDate);
  if (day !== today && day !== addDays(today, -1)) return 'date';
  let good = samples.filter(s => s.acc != null && s.acc <= CROWD.ACC_MAX);
  if (!good.length) good = samples.filter(s => s.acc != null && s.acc <= CROWD.ACC_MOVING && s.v != null && s.v >= CROWD.RIDE_V);
  good.sort((x, y) => x.t - y.t);
  if (!good.length) return 'acc';
  const base = crowdDayBase(day), last = good[good.length - 1], t = base + last.t, nowSec = Math.floor(nowMs / 1000);
  if (nowSec - t > CROWD.FRESH_SEC || t - nowSec > CROWD.FUTURE_SEC) return 'stale';
  let i = good.length - 1;
  while (i > 0 && Math.abs(good[i - 1].d - last.d) <= CROWD.STILL_M) i--;
  const rider = await crowdRider(actor, day);
  const riding = good.some(s => s.v != null && s.v >= CROWD.RIDE_V) || Math.abs(last.d - good[0].d) >= CROWD.RIDE_M;
  const line = crowdLineOf(units, String(b.lnId));
  const wait = !riding && !!line && line.list.some(s => Math.abs(s[1] - last.d) <= CROWD.STATION_M);   // 只在第一筆（INSERT）時算數
  await env.DELAY_DB.prepare(CROWD_UPSERT).bind(day, String(b.trainNo), rider, String(b.lnId), last.d, t,
    last.v == null ? null : last.v, last.acc, base + good[i].t, t, i === 0 ? 1 : 0, wait ? 'wait' : null, wait ? t : null, riding ? 1 : 0).run();
  return 'ok';
}

// 班表：data/tra_widget_schedule.json（雲端搭乘已經在讀、cloudRideAsset 快取整份）。trains[i]＝[車次, 車種, [[站索引, 到站秒, 停站秒, 停靠旗標],…]]，
// dates[日期]＝當天開行的 trains 索引；同車次不同日可能是不同版本，所以先照營運日找，檔內沒有那一天才退回同車次任一天。
let crowdSchedIdx = null;
function crowdTrainOf(S, day, no) {
  if (!crowdSchedIdx || crowdSchedIdx.S !== S) {
    const byDay = new Map(), byNo = new Map(), trains = (S && S.trains) || [];
    for (const [d, idxs] of Object.entries((S && S.dates) || {})) for (const i of Array.isArray(idxs) ? idxs : []) if (trains[i]) byDay.set(d + '|' + trains[i][0], trains[i]);
    for (const tr of trains) if (tr && !byNo.has(String(tr[0]))) byNo.set(String(tr[0]), tr);
    crowdSchedIdx = { S, byDay, byNo, stops: new Map() };
  }
  const raw = crowdSchedIdx.byDay.get(day + '|' + no) || crowdSchedIdx.byNo.get(String(no));
  if (!raw || !Array.isArray(raw[2])) return null;
  let stops = crowdSchedIdx.stops.get(raw);
  if (!stops) {
    stops = raw[2].map(x => ({ name: crowdNorm(((S.stations || [])[x[0]] || [])[0]), arr: Number(x[1]), dep: Number(x[1]) + Number(x[2] || 0), stop: x[3] !== 0 }));
    crowdSchedIdx.stops.set(raw, stops);
  }
  return { no: String(raw[0]), stops };
}
// 錄程線的站里程（公尺）：bounty_units.json 的 lines['tra_sched|<ln>'].stations，站名正規化（台→臺、去括號）。
let crowdLineMem = null;
function crowdLineOf(units, ln) {
  if (!crowdLineMem || crowdLineMem.units !== units) crowdLineMem = { units, m: new Map() };
  if (crowdLineMem.m.has(ln)) return crowdLineMem.m.get(ln);
  const L = units && units.lines && units.lines['tra_sched|' + ln];
  const list = L && Array.isArray(L.stations) ? L.stations.map(s => [crowdNorm(s.name), Math.round(Number(s.d) * 1000 * 10) / 10]).filter(x => x[0] && Number.isFinite(x[1])) : null;
  const v = list && list.length ? { list, map: new Map(list) } : null;
  crowdLineMem.m.set(ln, v);
  return v;
}
// TDX StationID → 正規化站名
let crowdStnMem = null;
function crowdStnNameOf(info, id) {
  if (!crowdStnMem || crowdStnMem.info !== info) {
    const m = new Map();
    for (const v of Object.values(info || {})) if (v && v.id != null) m.set(String(v.id), crowdNorm(v.name));
    crowdStnMem = { info, m };
  }
  return crowdStnMem.m.get(String(id)) || null;
}

// 官方從來不報的站（與 index.html 的 TRA_NO_REPORT 同一份）：比「還沒報到的下一站」時跳過，不然車過了這種站會被當成對不上。
const CROWD_NO_REPORT = new Set(('三坑 三塊厝 三姓橋 上員 中里 九讚頭 五堵 五權 仁德 內惟 內灣 內獅 八堵 八斗子 六塊厝 六家 十分 千甲 ' +
  '南勢 南樹林 南科 合興 嘉北 基隆 外澳 大富 大慶 大村 大橋 大溪 大華 富貴 崁頂 崎頂 嶺腳 左營 平和 ' +
  '平溪 平鎮 後庄 拔林 新富 新莊 新馬 暖暖 望古 東海 松竹 林榮新光 柳營 栗林 榮華 橫山 正義 歸來 民族 ' +
  '水上 水里 永靖 汐科 沙崙 泰安 浮洲 海科館 源泉 濁水 烏日 牡丹 瑞和 百福 石城 石榴 石龜 科工館 竹中 ' +
  '竹東 竹田 精武 菁桐 蘇澳 豐富 豐田 車埕 造橋 鎮安 長榮大學 集集 頂埔 頭家厝 鳳鳴 麟洛 鼓山 龍泉 龍港').split(' '));
const crowdNextReport = (st, K, oi) => K.find(k => k.i > oi && !CROWD_NO_REPORT.has(st[k.i].name));
// 人是不是在「官方報到的站」與「還沒報到的下一站」之間（前後各留一點：官方晚一兩分鐘才報）。官方那一站不在這條錄程線上就當作不知道。
function crowdBetween(st, K, d, sgn, sta) {
  const oi = sta ? st.findIndex(s => s.name === sta) : -1, a = K.find(k => k.i === oi);
  if (!a) return false;
  const b = crowdNextReport(st, K, oi);
  return (d - a.m) * sgn >= -CROWD.STATION_M && (!b || (d - b.m) * sgn <= CROWD.AHEAD_M);
}

// 一位乘客的最新一點過合理性檢查（純函式，測試直接餵）。
// row：即時表一列；train：crowdTrainOf 的結果；line：crowdLineOf 的結果；off：官方這班車 {delay 秒, sta 站名, status, atSec} 或 null（TDX 斷線、或官方名單沒有這班）；
// old：TDX 斷線時，斷線前最後一份的同一種資料（太舊就 null）。
// 回 { ok:true, stopped, sta, sgn } ｜ { drop:原因 }（只丟這一點）｜ { bad:原因 }（這位乘客先不用，寫回表；恢復的條件在 crowdBuild）。
function crowdJudge(row, train, line, off, old) {
  if (!train || !line) return { drop: 'route' };
  const st = train.stops, K = [];
  for (let i = 0; i < st.length; i++) { const m = line.map.get(st[i].name); if (m != null) K.push({ i, m }); }
  if (K.length < 2) return { drop: 'route' };
  // t 是 epoch 秒（跟 still_at、pt、官方 atSec 比）；班表的到離站是「營運日台北 00:00 起算的秒」，跟班表比要用 ts。
  const d = Number(row.d), t = Number(row.t), ts = t - crowdDayBase(String(row.trip_date)), sgn = Math.sign(K[K.length - 1].m - K[0].m);
  let lo = Infinity, hi = -Infinity;
  for (const k of K) { if (k.m < lo) lo = k.m; if (k.m > hi) hi = k.m; }
  if (!sgn || d < lo - CROWD.ROUTE_M || d > hi + CROWD.ROUTE_M) return { drop: 'route' };
  if (row.pd != null && row.pt != null && t > Number(row.pt)) {
    const dd = (d - Number(row.pd)) * sgn, dt = t - Number(row.pt);
    if (dd < -CROWD.BACK_M) return { drop: 'back' };
    if (dt >= 20 && Math.abs(d - Number(row.pd)) / dt > CROWD.VMAX) return { drop: 'fast' };
  }
  // 停在本班停靠站附近？（v 有值而且 < 0.6；跟 bench/crowd.mjs 的 stationAt 同一條規則）
  const near = () => {
    let best = null;
    for (const k of K) { const s = st[k.i]; if (!s.stop) continue; const off2 = Math.abs(k.m - d); if (off2 <= CROWD.STATION_M && (!best || off2 < best.off)) best = { i: k.i, off: off2 }; }
    return best;
  };
  const S = row.v != null && Number(row.v) < CROWD.STOP_V ? near() : null;
  let est = null, hiEst = null, loEst = null;
  if (S) { loEst = ts - st[S.i].dep; hiEst = ts - st[S.i].arr; }
  else {
    for (let k = 0; k + 1 < K.length && est == null; k++) {
      const a = K[k], b = K[k + 1], l = Math.min(a.m, b.m), h = Math.max(a.m, b.m);
      if (d < l - 30 || d > h + 30 || a.m === b.m) continue;
      const f = Math.min(1, Math.max(0, (d - a.m) / (b.m - a.m)));
      est = ts - (st[a.i].dep + f * (st[b.i].arr - st[a.i].dep));
    }
    if (est == null) return { drop: 'route' };
  }
  // 終點站停住 2 分以上：車已經到了，不需要乘客位置（不然忘了停錄的人會讓車一直留在終點）。只丟這一點。
  if (S && S.i === st.length - 1 && t - Number(row.still_at) >= CROWD.STILL_SEC) return { drop: 'arrived' };
  // 比表定早：起站不算（車常提早十幾分鐘停在月台，乘客上車就開始錄）。通過時刻是估的，車真的會早 3–7 分過站（12-25 有 7 趟因此整趟沒用），
  // 所以位置跟官方報的站對得上就不算：停著要官方正好報在這一站，在走要在官方那一站與下一站之間。
  if (!(S && S.i === 0) && (S ? hiEst : est) < -CROWD.EARLY_SEC &&
      !(off && (S ? off.sta === st[S.i].name : crowdBetween(st, K, d, sgn, off.sta)))) return { bad: 'early' };
  if (off) {
    const tol = Math.max(CROWD.MISMATCH_MIN, off.delay / 2);
    // 停在站上時只看「官方比這一站允許的還晚」：官方在站上多半每分鐘加，但也有整段不動的，那時乘客的偏移會一直長，那不是選錯車。
    // 分鐘數對不上時再看位置：車停在兩站之間時官方誤點不會加，要到下一站才補（12-26 的 154 次隆田—林鳳營停 14 分）。
    // 人在「官方報到的站」與「還沒報到的下一站」之間，就跟官方說的一致，照用。
    if ((S ? off.delay - hiEst > tol : Math.abs(est - off.delay) > tol) && !crowdBetween(st, K, d, sgn, off.sta)) return { bad: 'mismatch' };
  }
  // TDX 斷線時用斷線前最後一份：車只會更往前，站序照樣比得出來。
  const ref = off || old;
  if (ref) {
    // 人不在車上（下車忘了停錄、改搭別的）：這一點比官方資料新，官方卻已經報到前方 AHEAD_M 以外的站。停著、在走都算，不必在車站旁。
    // 誤點大時上面的 tol 跟著放寬到幾十分鐘，擋不掉：12-26 晚 101 分的 653 次，回報的人在汐科—南港之間 27 分鐘沒動，車早過了松山，地圖一直停在那裡。
    // 用站序比，官方那一站不在這條錄程線上也比得出來。
    if (ref.sta && ref.atSec != null && t >= ref.atSec) {
      const nx = K.find(k => (k.m - d) * sgn > CROWD.AHEAD_M);
      if (nx && st.findIndex(s => s.name === ref.sta) >= nx.i) return { bad: 'alighted' };
    }
    // 反過來，人在官方還沒報到的下一站再過去 PAST_M：搭的是前面另一班。誤點 127 分時容許差到 63 分，分鐘數擋不掉
    // （12-26 的 167 次，回報的人搭的是前面的車，地圖把這班車畫到前面 16 分鐘）。
    if (off && off.sta && off.atSec != null && t <= off.atSec + CROWD.PAST_LAG) {
      const oi = st.findIndex(s => s.name === off.sta), nx = oi >= 0 ? crowdNextReport(st, K, oi) : null;
      if (nx && (d - nx.m) * sgn > CROWD.PAST_M) return { bad: 'ahead' };
    }
    // 下車忘了停錄：點沒動超過 2 分、這一點比官方資料新，而官方說這班車已經在後面的站。
    // 官方還報同一站就當車真的停著：status 實際上恆為 2（12-26 查 14570 筆），不能當成「已離開」。
    // 12-26 的 150 次在善化停了 39 分，舊條件把車上的人判成下車，36 分鐘沒用乘客位置。
    if (ref.sta && ref.atSec != null && t >= ref.atSec && t - Number(row.still_at) >= CROWD.STILL_SEC) {
      const here = near();
      if (here) {
        let oi = -1;
        for (let i = 0; i < st.length; i++) if (st[i].name === ref.sta) { oi = i; break; }
        if (oi > here.i) return { bad: 'alighted' };
      }
    }
  }
  // TDX 斷線：晚超過 60 分不收；斷線前就已經晚很多的車，上限放寬成「當時的誤點＋之後經過的時間＋5 分」（全程卡住也不會超過）。
  if (!off && (S ? loEst : est) > (old ? Math.max(CROWD.LATE_MAX, old.delay + Math.max(0, t - old.atSec) + CROWD.MISMATCH_MIN) : CROWD.LATE_MAX)) return { bad: 'late' };
  return { ok: true, stopped: !!S, sta: S ? st[S.i].name : null, sgn };
}

// 同一班多位乘客合成一點（純函式）：取最新的一點；另一位的點在 90 秒內就用 v×Δt（沿這班車的行進方向）推到同一時刻後取中位數。
// 沒有速度的點只在 10 秒內照原位用。換線中的點（ln 跟最新那一點不同）不合。
function crowdMerge(pts, fallbackSign) {
  // 跨線時新舊兩線里程方向可能相反，方向與站表都取最新有效點判定時用的那條線。
  const last = pts.reduce((a, b) => b.t > a.t ? b : a);
  const sgn = last.sgn ?? fallbackSign;
  const ds = [];
  for (const p of pts) {
    if (p.ln !== last.ln) continue;
    const dt = last.t - p.t;
    if (dt > CROWD.MERGE_SEC) continue;
    if (p === last || dt === 0) ds.push(p.d);
    else if (p.v != null) ds.push(p.d + sgn * Number(p.v) * dt);
    else if (dt <= 10) ds.push(p.d);
  }
  ds.sort((a, b) => a - b);
  const n = ds.length, med = n % 2 ? ds[n >> 1] : (ds[n / 2 - 1] + ds[n / 2]) / 2;
  return { last, n, d: Math.round(med * 10) / 10 };
}

// 組出 /api/tra-crowd 的內容。official：{ fresh, atSec, byNo: Map(車次→{delay 秒, sta 站名, status}) }。
// 不寫 INDEXED BY：這張表一天只有幾百到幾千列、隔天清掉，不在 verify_bounty_hardening.mjs 管的七張大表裡；
// 計畫由 verify_bounty_crowd.mjs 的 B0 看（沒有統計、ANALYZE 實算兩種下都走 idx_crowd_live_t）。
const CROWD_LIST_SQL = 'SELECT trip_date, train_no, rider, ln, d, t, v, pd, pt, still_at, bad, bad_at FROM tra_crowd_live WHERE t >= ? AND t <= ?';
async function crowdBuild(env, nowMs, official) {
  const nowSec = Math.floor(nowMs / 1000);
  const rs = await env.DELAY_DB.prepare(CROWD_LIST_SQL).bind(nowSec - CROWD.MAX_AGE, nowSec + CROWD.FUTURE_SEC).all();
  // 判過 bad 的列：判定之後有行車速度的新點才再看一次（下面又對得上就恢復）。停著的點不算：選錯車次的人停站時看不出來，下車忘了停錄的人一直停著。
  const moved = r => Number(r.t) > Number(r.bad_at) && r.v != null && Number(r.v) >= CROWD.RIDE_V;
  const all = rs.results || [];
  const out = { v: 1, at: nowSec, trains: [], lines: {} };
  if (!all.length) return out;
  const [S, units, info] = await Promise.all([cloudRideAsset(env, 'tra_widget_schedule.json'), bountyUnits(env), cloudRideAsset(env, 'tra_station_info.json')]);
  const groups = new Map(), marks = [];
  for (const r of all) {
    const train = crowdTrainOf(S, r.trip_date, r.train_no), line = crowdLineOf(units, r.ln);
    const o = official && official.byNo.get(String(r.train_no));
    const o1 = o ? { delay: o.delay, sta: crowdStnNameOf(info, o.sta), status: o.status, atSec: official.atSec } : null;
    const off = o1 && official.fresh ? o1 : null, old = o1 && !official.fresh && nowSec - official.atSec <= CROWD.OFFICIAL_OLD_SEC ? o1 : null;
    if (r.bad && !moved(r)) {
      // 停著也能恢復的只有一種：官方報這班車就在他停的這一站。車在站上，人在月台或車上，位置都對。
      const m = off && line ? line.map.get(off.sta) : null;
      if (m == null || Math.abs(m - Number(r.d)) > CROWD.STATION_M) continue;
    }
    const j = crowdJudge(r, train, line, off, old);
    if (j.bad) { if (!r.bad) marks.push([j.bad, nowSec, r.trip_date, r.train_no, r.rider]); continue; }
    if (!j.ok) continue;
    if (r.bad) marks.push([null, null, r.trip_date, r.train_no, r.rider]);
    const k = r.trip_date + '|' + r.train_no;
    const g = groups.get(k) || { date: r.trip_date, no: String(r.train_no), pts: [] };
    g.pts.push({ ln: r.ln, line, sgn: j.sgn, d: Number(r.d), t: Number(r.t), v: r.v == null ? null : Number(r.v), still: Number(r.t) - Number(r.still_at), stopped: j.stopped, sta: j.sta });
    groups.set(k, g);
  }
  if (marks.length) {
    // 判定寫回表（判 bad 只寫一次、恢復時清掉）。失敗只記 log：下一發會再判一次。
    try {
      const stmt = env.DELAY_DB.prepare('UPDATE tra_crowd_live SET bad = ?, bad_at = ? WHERE trip_date = ? AND train_no = ? AND rider = ?');
      await env.DELAY_DB.batch(marks.map(m => stmt.bind(...m)));
    } catch (e) { console.error('[tra-crowd] 判定寫回失敗:', (e && e.message) || String(e)); }
  }
  if (!groups.size) return out;
  const nos = [...new Set([...groups.values()].map(g => g.no))], days = [...new Set([...groups.values()].map(g => g.date))];
  const [wait, watch] = await Promise.all([
    env.DELAY_DB.prepare("SELECT train_no, COUNT(DISTINCT NULLIF(REPLACE(TRIM(station), '台', '臺'), '')) AS n FROM tra_wait_bindings WHERE end_at >= ? AND train_no IN (SELECT value FROM json_each(?)) GROUP BY train_no")
      .bind(nowSec, JSON.stringify(nos)).all().catch(() => ({ results: [] })),
    env.DELAY_DB.prepare('SELECT trip_date, train_no, MAX(CASE WHEN minute >= ? THEN cnt ELSE 0 END) AS w, SUM(firsts) AS s FROM tra_crowd_watch' +
      ' WHERE trip_date IN (SELECT value FROM json_each(?)) GROUP BY trip_date, train_no')
      .bind(Math.floor(nowSec / 60) - (CROWD.WATCH_MINUTES - 1), JSON.stringify(days)).all().catch(() => ({ results: [] })),
  ]);
  const waitBy = new Map((wait.results || []).map(r => [String(r.train_no), Number(r.n) || 0]));
  const watchBy = new Map((watch.results || []).map(r => [r.trip_date + '|' + r.train_no, r]));
  for (const g of [...groups.values()].sort((a, b) => (a.no < b.no ? -1 : a.no > b.no ? 1 : 0))) {
    // 同一班有人已經跟車往前（行車速度、超出車站範圍）→ 還停在站上的那位是下車的人，不拿來取中位數。
    const gone = p => p.stopped && p.still >= CROWD.STILL_SEC && g.pts.some(o => o.ln === p.ln && o.v >= CROWD.RIDE_V && Math.abs(o.t - p.t) <= CROWD.MERGE_SEC && (o.d - p.d) * p.sgn > CROWD.STATION_M);
    const { last, n, d } = crowdMerge(g.pts.filter(p => !gone(p)));
    const w = watchBy.get(g.date + '|' + g.no);
    out.trains.push({
      sys: 'tra', no: g.no, date: g.date, ln: last.ln, d, t: last.t, v: last.v,
      stopped: last.stopped, sta: last.sta, n,
      watch: w ? Number(w.w) || 0 : 0, watchSum: w ? Number(w.s) || 0 : 0, waiting: waitBy.get(g.no) || 0,
    });
    if (!out.lines[last.ln]) out.lines[last.ln] = last.line.list;
  }
  return out;
}

// 官方誤點（同 /api/tra-live：走它自己的邊緣快取與記憶體，不多打 TDX）。_src=cron 讓這一發不記進前景用量。拿不到＝TDX 斷線。
async function crowdOfficial(request, env, ctx, nowMs) {
  const none = { fresh: false, atSec: null, byNo: new Map() };
  try {
    const r = await traLive(new Request(new URL('/api/tra-live?_src=cron', request.url)), env, ctx);
    if (!r || !r.ok) return none;
    const d = await r.json();
    const atMs = Date.parse(d && d.at);
    if (!Array.isArray(d && d.trains) || !Number.isFinite(atMs)) return none;
    const byNo = new Map();
    for (const x of d.trains) {
      const no = String(x && x.no != null ? x.no : '').trim();
      if (!no) continue;
      const delay = (Number(x.delay) || 0) * 60, prev = byNo.get(no);
      if (!prev || delay > prev.delay) byNo.set(no, { delay, sta: x.sta == null ? null : String(x.sta), status: Number(x.status) });   // 同號重複列取誤點大的（同前端 preferTraLiveRow）
    }
    return { fresh: nowMs - atMs <= CROWD.OFFICIAL_FRESH_MS, atSec: Math.floor(atMs / 1000), byNo };
  } catch (e) { return none; }
}

// 「正在看」：只記有乘客回報中的車（回應裡有的車）。isolate 記憶體按「營運日|車次|分鐘」累加，最快 30 秒寫一次 D1（累加 upsert，多個 isolate 各寫各的、加起來就對）。
// isolate 被回收時還沒寫的那幾十秒會丟，計數本來就是近似。
const crowdWatchBuf = new Map();
let crowdWatchFlushAt = 0;
function crowdWatchNote(env, ctx, trains, no, first, nowMs) {
  const tr = (trains || []).find(x => x && x.no === no);
  if (!tr || crowdWatchBuf.size > 2000) return;
  const k = tr.date + '|' + tr.no + '|' + Math.floor(nowMs / 60000);
  const e = crowdWatchBuf.get(k) || { cnt: 0, firsts: 0 };
  e.cnt++; if (first) e.firsts++;
  crowdWatchBuf.set(k, e);
  if (nowMs - crowdWatchFlushAt < CROWD.WATCH_FLUSH_MS) return;
  crowdWatchFlushAt = nowMs;
  const p = crowdWatchFlush(env);
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
  return p;
}
async function crowdWatchFlush(env) {
  if (!crowdWatchBuf.size) return;
  const items = [...crowdWatchBuf];
  crowdWatchBuf.clear();
  try {
    const stmt = env.DELAY_DB.prepare('INSERT INTO tra_crowd_watch (trip_date,train_no,minute,cnt,firsts) VALUES (?,?,?,?,?)' +
      ' ON CONFLICT(trip_date,train_no,minute) DO UPDATE SET cnt = cnt + excluded.cnt, firsts = firsts + excluded.firsts');
    await env.DELAY_DB.batch(items.map(([k, e]) => { const [day, no, min] = k.split('|'); return stmt.bind(day, no, Number(min), e.cnt, e.firsts); }));
  } catch (e) { console.error('[tra-crowd] 正在看計數寫入失敗:', (e && e.message) || String(e)); }
}

// GET /api/tra-crowd[?watch=<車次>[&wf=1]]：邊緣快取 15 秒（鍵不帶查詢參數）；watch 在快取命中時照樣記（先解析快取那份，只記裡面有的車）。
// wf=1：這個用戶端今天第一次帶這班車（watchSum 只數這種，所以是「不重複人數」的近似、不是人分鐘）。
const CROWD_TRAIN_RE = /^[0-9A-Za-z]{1,8}$/;
async function traCrowd(request, env, ctx) {
  const url = new URL(request.url), nowMs = crowdNowMs(env);
  const w = url.searchParams.get('watch');
  const watchNo = w && CROWD_TRAIN_RE.test(w) ? w : null;
  const cacheKey = new Request(new URL('/api/tra-crowd', request.url), { method: 'GET' });
  const edge = caches.default;
  let body = null;
  try { const hit = await edge.match(cacheKey); if (hit) body = await hit.text(); } catch (e) { body = null; }
  if (body == null) {
    try { body = JSON.stringify(await crowdBuild(env, nowMs, await crowdOfficial(request, env, ctx, nowMs))); }
    catch (e) {
      console.error('[tra-crowd] 失敗:', (e && e.message) || String(e));
      return jsonRes({ error: 'not_ready' }, 503, 'no-store');
    }
    try { await edge.put(cacheKey, new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, s-maxage=${CROWD.CACHE_SEC}` } })); } catch (e) {}
  }
  if (watchNo) {
    try { crowdWatchNote(env, ctx, JSON.parse(body).trains, watchNo, url.searchParams.get('wf') === '1', nowMs); } catch (e) {}
  }
  return new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, s-maxage=${CROWD.CACHE_SEC}` } });
}

// POST /api/crowd-event {kind, src, sys}：只按「台北日×kind×src×sys」計數，不記是誰。三個欄位都是白名單（D1 列數有上限：一天最多 3×4×1 列）。
// 節流：CROWD_LIMITER（每 IP 每分鐘 20 次，failClosed：這是寫入端點）。
const CROWD_EVENT_KINDS = new Set(['prompt_shown', 'prompt_accept', 'card_tap']);
const CROWD_EVENT_SRCS = new Set(['auto', 'la', 'wait', 'card']);
const CROWD_EVENT_SYS = new Set(['tra']);
async function crowdEvent(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405, 'no-store');
  if (await rateLimited(env.CROWD_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  const kind = b && b.kind, src = b && b.src, sys = b && b.sys != null ? b.sys : 'tra';
  if (!CROWD_EVENT_KINDS.has(kind)) return jsonRes({ error: 'bad_kind' }, 400, 'no-store');
  if (!CROWD_EVENT_SRCS.has(src)) return jsonRes({ error: 'bad_src' }, 400, 'no-store');
  if (!CROWD_EVENT_SYS.has(sys)) return jsonRes({ error: 'bad_sys' }, 400, 'no-store');
  const day = isoFromDate(new Date(crowdNowMs(env) + 8 * 3600e3));
  try {
    await env.DELAY_DB.prepare('INSERT INTO crowd_event_daily (day,kind,src,sys,n) VALUES (?,?,?,?,1) ON CONFLICT(day,kind,src,sys) DO UPDATE SET n = n + 1')
      .bind(day, kind, src, sys).run();
    return jsonRes({ ok: true }, 200, 'no-store');
  } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
}

// 每天清一次（每分鐘 cron 在每小時第 23 分、台北 04 點以後才動）：營運日早於台北今天的即時點與正在看計數。04 點前不清，跨午夜的車還在用昨天的營運日。
async function crowdPrune(env, nowMs) {
  const tw = new Date(nowMs + 8 * 3600e3);
  if (tw.getUTCMinutes() !== 23 || tw.getUTCHours() < 4) return null;
  const today = isoFromDate(tw);
  const r = await env.DELAY_DB.batch([
    env.DELAY_DB.prepare('DELETE FROM tra_crowd_live WHERE trip_date < ?').bind(today),
    env.DELAY_DB.prepare('DELETE FROM tra_crowd_watch WHERE trip_date < ?').bind(today),
    ...sweepSteps(addDays(today, -BOUNTY_TRIP_DATE_BACK_DAYS)).map(s => env.DELAY_DB.prepare(s.sql).bind(...s.params)),   // 刪過的錄程留下的短期記號
  ]);
  return { live: r[0].meta.changes, watch: r[1].meta.changes };
}

// 搭乘紀錄（App 護照，2.1.7 起）：GET /api/bounty-me?rides=1 多回 rides＝這個人錄過的每一趟（新到舊）。
// 一趟＝同一個乘車日、同一班車的所有批次合起來：{ id, tripDate, trainNo, sys, kind, from, to, km, at }，at＝第一點的 epoch 毫秒。
// 還沒判定（pending）與資料不能用（unusable）的照列——人確實在車上，只是錄到的資料沒收；suspect 與認不出是哪班車的不列。
const BOUNTY_RIDES = {
  MIN_M: 1000,      // 整趟至少移動這麼遠才算搭過（只在月台錄停站的不算）
  PART_M: 100,      // 一條線上移動不到這麼遠：看不出方向，不拿來認上下車站
  NEAR_M: 500,      // 起點在停靠站前面一點、終點過站一點，都算那一站
  MAX_GROUPS: 600,  // 最近幾組（一趟跨幾條線就是幾組）
};
// 每組（乘車日＋車次＋線）最早與最晚的一點。值寫成「六位秒數|里程」，字串的 MIN／MAX 就是照時間比、里程跟著那一點走。
// 跨午夜：t 是台北當日秒，隔天凌晨會變小；另外算一份「清晨四點以前加一天」的，兩端差超過半天就用那一份。
const BOUNTY_RIDES_SQL = (() => {
  const at = (i, wrap) => {
    const t = `json_extract(payload, '$[${i}].t')`;
    return `printf('%06d|%.1f', ${wrap ? `CASE WHEN ${t} < 14400 THEN ${t} + 86400 ELSE ${t} END` : t}, json_extract(payload, '$[${i}].d'))`;
  };
  return 'SELECT trip_date, train_no, sys, ln_id,' +
    ` MIN(${at('0')}) AS a, MAX(${at('#-1')}) AS z, MIN(${at('0', true)}) AS aw, MAX(${at('#-1', true)}) AS zw` +
    ' FROM bounty_samples INDEXED BY idx_samples_trip' +
    " WHERE actor=? AND verdict != 'suspect' AND COALESCE(quality_code, '') != 'unknown_train' AND json_array_length(payload) > 0" +
    ` GROUP BY trip_date, train_no, sys, ln_id ORDER BY trip_date DESC, train_no LIMIT ${BOUNTY_RIDES.MAX_GROUPS}`;
})();
// 那一班車的停靠站（照行車順序）與車種；班表檔沒有那一天就用同車次任一天的，都沒有回 null。
const BOUNTY_RIDES_SCHED = { tra_sched: 'tra_widget_schedule.json', thsr_sched: 'thsr_schedule_dense.json', afr_sched: 'afr_schedule_dense.json' };
const bountyRidesMem = new Map();
async function bountyRideTrain(env, sys, day, no) {
  if (!BOUNTY_RIDES_SCHED[sys]) return null;
  const S = await cloudRideAsset(env, BOUNTY_RIDES_SCHED[sys]);
  let m = bountyRidesMem.get(sys);
  if (!m || m.S !== S) {
    m = { S, byDay: new Map(), byNo: new Map() };
    const trains = (S && S.trains) || [], noOf = tr => String(Array.isArray(tr) ? tr[0] : tr.train);
    for (const tr of trains) if (tr && !m.byNo.has(noOf(tr))) m.byNo.set(noOf(tr), tr);
    for (const [d, idxs] of Object.entries((S && S.dates) || {})) for (const i of Array.isArray(idxs) ? idxs : []) if (trains[i]) m.byDay.set(d + '|' + noOf(trains[i]), trains[i]);
    bountyRidesMem.set(sys, m);
  }
  // 林鐵換表後同一個車次起訖會不同（2027-01-01 起），照乘車那天的表；那天的表沒有這個車次才用現行表的
  const dated = sys === 'afr_sched' && schedulePeriodOn(S, day).trains.find(t => String(t.train) === String(no));
  const tr = dated || m.byDay.get(day + '|' + no) || m.byNo.get(String(no));
  if (!tr) return null;
  return Array.isArray(tr)
    ? { kind: String(tr[1] || ''), stops: (tr[2] || []).filter(x => x[3] !== 0).map(x => String(((S.stations || [])[x[0]] || [])[0] || '')) }
    : { kind: String(tr.typeName || ''), stops: (tr.stops || []).filter(x => x.stop !== false).map(x => String(x.name)) };
}
// 純函式：parts＝這一趟在各線上的 { ln, t0, d0, t1, d1 }（公尺、秒），train＝bountyRideTrain 的結果。認不出上下車站、或移動不夠遠回 null。
// 上車站＝第一點所在或剛過的停靠站，下車站＝最後一點所在或前面的下一個停靠站（車在兩站中間時人下不了車）。
function bountyRideOf(parts, train, units, sys) {
  const P = parts.filter(p => Math.abs(p.d1 - p.d0) >= BOUNTY_RIDES.PART_M).sort((x, y) => x.t0 - y.t0);
  if (!P.length || P.reduce((n, p) => n + Math.abs(p.d1 - p.d0), 0) < BOUNTY_RIDES.MIN_M) return null;
  const end = (p, first) => {
    const L = units && units.lines && units.lines[sys + '|' + p.ln];
    const sgn = Math.sign(p.d1 - p.d0), st = ((L && L.stations) || []).map(s => ({ name: String(s.name), m: Number(s.d) * 1000 }));
    const order = new Map(((train && train.stops) || []).map((n, i) => [crowdNorm(n), i]));
    const stops = st.filter(s => order.has(crowdNorm(s.name))).map(s => ({ ...s, i: order.get(crowdNorm(s.name)) }));
    const list = stops.length ? stops : st.map(s => ({ ...s, i: null }));
    if (!list.length) return null;
    const ahead = s => (s.m - (first ? p.d0 : p.d1)) * sgn;      // 這一站在那一點前方多遠（公尺，負的是已經過了）
    const hit = first
      ? list.filter(s => ahead(s) <= BOUNTY_RIDES.NEAR_M).sort((x, y) => ahead(y) - ahead(x))[0]
      : list.filter(s => ahead(s) >= -BOUNTY_RIDES.NEAR_M).sort((x, y) => ahead(x) - ahead(y))[0];
    if (hit) return hit;
    // 這條線上沒有：車是從別條線開過來（或開往別條線），用行車順序上的前一個（下一個）停靠站。
    const edge = list.sort((x, y) => ahead(x) - ahead(y))[first ? 0 : list.length - 1];
    const i = edge.i == null ? -1 : edge.i + (first ? -1 : 1);
    return train && train.stops[i] ? { name: train.stops[i], m: null, i } : edge;
  };
  const z = P.length - 1, from = end(P[0], true), to = end(P[z], false);
  if (!from || !to || crowdNorm(from.name) === crowdNorm(to.name) || (from.i != null && to.i != null && from.i >= to.i)) return null;
  const m = P.reduce((n, p, k) => n + Math.abs((k === z && to.m != null ? to.m : p.d1) - (k === 0 && from.m != null ? from.m : p.d0)), 0);
  return { from: from.name, to: to.name, km: Math.round(m / 100) / 10, t: P[0].t0 };
}
async function bountyRides(env, actor) {
  const rs = await env.DELAY_DB.prepare(BOUNTY_RIDES_SQL).bind(actor).all();
  const units = await bountyUnits(env), trips = new Map();
  const point = s => { const [t, d] = String(s).split('|').map(Number); return { t, d }; };
  for (const r of rs.results || []) {
    let a = point(r.a), z = point(r.z);
    if (z.t - a.t > BOUNTY_HALF_DAY_SEC) { a = point(r.aw); z = point(r.zw); }
    const k = `${r.sys}|${r.train_no}|${r.trip_date}`;
    if (!trips.has(k)) trips.set(k, { r, parts: [] });
    trips.get(k).parts.push({ ln: String(r.ln_id), t0: a.t, d0: a.d, t1: z.t, d1: z.d });
  }
  if ((rs.results || []).length === BOUNTY_RIDES.MAX_GROUPS) trips.delete([...trips.keys()].pop());   // 截在最舊那一趟中間時它不完整，不列
  const out = [];
  for (const [id, { r, parts }] of trips) {
    const day = String(r.trip_date), no = String(r.train_no), sys = String(r.sys);
    const train = await bountyRideTrain(env, sys, day, no), ride = bountyRideOf(parts, train, units, sys);
    if (ride) out.push({ id, tripDate: day, trainNo: no, sys, kind: (train && train.kind) || '', from: ride.from, to: ride.to, km: ride.km,
      at: (crowdDayBase(day) + ride.t) * 1000 });
  }
  return out.sort((x, y) => y.at - x.at);
}

// 僅檢查有採用卻沒入帳的少數趟。時長必須看整趟原始樣本，光看收下點會少掉每段最前兩點。
// 在 D1 內按線取範圍，不送出原始點。只在上界仍不足時才解釋，斷訊扣秒、接段不明等情況留空。
async function bountyZeroReasons(db, actor, chips, candidates) {
  if (!candidates.length) return;
  const keys = candidates.map(t => [t.tripDate, t.trainNo, t.sys]);
  const rs = await db.prepare(
    "WITH pts AS (SELECT s.id, s.trip_date, s.train_no, s.sys, s.ln_id, s.verdict, s.kept_d0, s.kept_d1," +
    " json_extract(p.value,'$.t') AS t, json_extract(p.value,'$.d') AS d" +
    ' FROM json_each(?) q CROSS JOIN bounty_samples s INDEXED BY idx_samples_trip' +
    " CROSS JOIN json_each(CASE WHEN json_valid(s.payload) THEN s.payload ELSE '[]' END) p" +
    " WHERE s.actor=? AND s.trip_date=json_extract(q.value,'$[0]') AND s.train_no=json_extract(q.value,'$[1]')" +
    " AND s.sys=json_extract(q.value,'$[2]') AND s.verdict IN ('ok','unusable') AND p.type='object')" +
    ' SELECT trip_date, train_no, sys, ln_id, verdict, COUNT(DISTINCT id) AS n, MIN(t) AS t0, MAX(t) AS t1,' +
    ' MIN(CASE WHEN t < 43200 THEN t+86400 ELSE t END) AS u0, MAX(CASE WHEN t < 43200 THEN t+86400 ELSE t END) AS u1,' +
    " MIN(typeof(t) IN ('integer','real') AND typeof(d) IN ('integer','real')) AS valid," +
    ' MIN(kept_d0 IS NOT NULL AND kept_d1 IS NOT NULL) AS kept, MAX(kept_d1)-MIN(kept_d0) AS accepted,' +
    ' MAX(d)-MIN(d) AS span FROM pts GROUP BY trip_date, train_no, sys, ln_id, verdict'
  ).bind(JSON.stringify(keys), actor).all();
  for (const t of candidates) {
    const parts = rs.results.filter(r => r.sys === t.sys && r.train_no === t.trainNo && r.trip_date === t.tripDate);
    if (parts.reduce((n, r) => n + r.n, 0) !== t.batches || parts.some(r => !r.valid)) continue;
    const adopted = parts.filter(r => r.verdict === 'ok');
    if (!adopted.length || adopted.some(r => !r.kept || !(r.accepted >= 0))) continue;
    const span = (a, b) => Math.max(...parts.map(r => r[b])) - Math.min(...parts.map(r => r[a]));
    const raw = span('t0', 't1'), duration = raw > BOUNTY_HALF_DAY_SEC ? span('u0', 'u1') : raw;
    if (duration < chips.minTripSec) { t.pointReason = 'too_short'; continue; }
    // 短趟不會切出長斷訊段。長趟可能有一批跨兩段，保守地把未收下的點也納入里程上界。
    const dm = adopted.reduce((n, r) => n + Math.round((duration <= BOUNTY_BRIDGE_MAX_SEC ? r.accepted : r.span) * 10), 0);
    if (dm < chips.minTripMoveM * 10) t.pointReason = 'too_little_movement';
  }
}

// 同一趟車可能跨線、分批補傳，也可能先後得到不同判定。保留每種判定與可公開的改善建議。
async function bountyTripSummaries(db, actor, rules, rows) {
  const trips = new Map(), facts = new Map(), priority = ['pending', 'ok', 'unusable', 'suspect'];
  for (const r of rows) {
    const id = `${r.sys}|${r.trip_date}|${r.train_no}`;
    const t = trips.get(id) || {
      id, tripDate: r.trip_date, trainNo: r.train_no, sys: r.sys, lnId: r.ln_id, verdict: r.verdict,
      quality: null, batches: 0, pendingBatches: 0, mixed: false, details: [],
      basePoints: r.systems === 1 ? 0 : null, pointReason: null, rescue: false,
    };
    const f = facts.get(id) || { rideAt: r.ride_at, bytes: 0, sim: false };
    f.bytes += r.bytes;
    if (r.sim) f.sim = true;
    facts.set(id, f);
    const text = r.quality_code && rules.qualityText?.[r.quality_code];
    const quality = text ? { code: r.quality_code, ...text } : null;
    if (r.verdict !== t.verdict) t.mixed = true;
    if (priority.indexOf(r.verdict) < priority.indexOf(t.verdict)) { t.verdict = r.verdict; t.lnId = r.ln_id; }
    if (!t.quality && quality) t.quality = quality;
    t.batches += r.n;
    if (r.verdict === 'pending') { t.pendingBatches += r.n; t.basePoints = null; t.rescue = null; }
    const detail = t.details.find(d => d.lnId === r.ln_id && d.verdict === r.verdict && d.quality?.code === quality?.code);
    if (detail) detail.batches += r.n;
    else t.details.push({ lnId: r.ln_id, verdict: r.verdict, quality, batches: r.n });
    trips.set(id, t);
  }
  // 帳本的鍵沒有系統，同日同號跨系統無法分攤時保留未知。合併帳號不改 ref，從尾端辨認車次。
  const credit = new Map();
  for (const t of trips.values()) if (t.basePoints !== null) credit.set(`${t.tripDate}|${t.trainNo}`, t);
  if (credit.size) {
    const days = [...new Set([...credit.values()].map(t => t.tripDate))];
    const rs = await db.prepare(
      'SELECT ref, day, created_at, kind, ' + BOUNTY_POINTS_OF_ROW + ' AS points FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day' +
      " WHERE actor=? AND day IN (SELECT value FROM json_each(?)) AND " + BOUNTY_TRIP_DAY_ROWS
    ).bind(rules.chips.chipToPoints, actor, JSON.stringify(days)).all();
    for (const r of rs.results || []) {
      if (r.kind === 'adjust' && String(r.ref).startsWith('late|')) continue;
      const parts = String(r.ref).split('|');
      if (parts.at(-2) === 'topup') parts.splice(-2);
      const t = credit.get(parts.slice(-2).join('|'));
      if (t) t.basePoints += Number(r.points) || 0;
    }
    const check = [];
    let budget = BOUNTY_VERIFY_MAX_TRAIN_BYTES;
    for (const t of credit.values()) {
      const f = facts.get(t.id);
      if (t.basePoints !== 0 || f.sim) continue;
      if (!t.details.some(d => d.verdict === 'ok')) { t.pointReason = 'no_adopted'; continue; }
      if (t.details.some(d => d.verdict === 'suspect')) continue;
      if (f.rideAt != null) {
        // 合格才有搭乘紀錄。之後才入帳的點數不能拿來說明這一趟當時已額滿。
        const used = rs.results.reduce((n, r) => n + (r.day === t.tripDate && r.created_at <= f.rideAt ? Number(r.points) : 0), 0);
        if (used >= rules.chips.dailyChipCap) t.pointReason = 'daily_cap';
      } else if (f.bytes > 0 && f.bytes <= budget) {
        check.push(t);
        budget -= f.bytes;
      }
    }
    await bountyZeroReasons(db, actor, rules.chips, check).catch(e => console.error('[bounty-me] 零點原因查詢失敗', e.message));
  }
  return trips;
}

// 只綁明確開啟的裝置。開啟沿用 bounty-me 身分規則，關閉可在登出後憑 token 單獨完成。
async function bountyNotify(request, env) {
  const reply = (code, error) => jsonRes(error ? { error } : { ok: true }, code, 'no-store');
  if (request.method !== 'POST') return reply(405, 'method not allowed');
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return reply(429, 'rate_limited');
  let b;
  try { b = await request.json(); } catch { return reply(400, 'bad_json'); }
  if (!validNotifyDevice(b)) return reply(400, 'bad_device');
  const now = Number(env.BOUNTY_NOW) || Date.now();
  try {
    let actor = null, account = false;
    if (b.enabled) {
      if (bountyWritesOff(env)) return reply(503, 'bounty_paused');
      const header = request.headers.get('Authorization');
      if (header != null) {
        if (await rateLimited(env.AUTH_LIMITER, request, true)) return reply(429, 'rate_limited');
        const auth = header.match(/^Bearer\s+(.+)$/i);
        actor = auth && await firebaseUid(env, auth[1]);
        if (!actor || !isActorId(actor)) return reply(401, 'unauthorized');
        await bountyEnsureAccount(env, actor);
        account = true;
      } else {
        if (!isActorId(b.actor)) return reply(400, 'bad_actor');
        const idn = await bountyIdentity(request, env, b.actor, 'wallet');
        if (idn.res) return idn.res;
        actor = idn.who;
      }
    }
    return await setNotify(env.DELAY_DB, b, actor, account, now) ? reply(200) : reply(401, 'auth_required');
  } catch { return reply(503, 'not_ready'); }
}

// 「巡軌島民」稱號（護照最上方、創始島民下面那一列）：判定合格的錄程滿 PATROL_TRIPS 趟，或在誤點車上錄到滿 PATROL_LATE_TRIPS 趟。
// 每次讀的時候現算：樣本與搭乘紀錄只有刪帳號才會清，達標之後不會掉，也跟通行證無關。
// 回報問題的人沒有錄程可以算，手動在帳本加一列（kind 'adjust'、delta 0、ref 'title|patrol|<uid>'、day NULL），不影響點數。
// 回 'rides'（錄程達標）｜'report'（手動給的）｜null。兩個子查詢數到門檻就停，常錄的人不會每次讀完全部樣本。
const PATROL_TRIPS = 5, PATROL_LATE_TRIPS = 2;
async function patrolTitle(db, actor) {
  const r = await db.prepare(
    "SELECT (SELECT COUNT(*) FROM (SELECT 1 FROM bounty_samples INDEXED BY idx_samples_trip WHERE actor=? AND verdict='ok'" +
    " AND COALESCE(client,'') NOT LIKE '%\"simulator\":true%' GROUP BY trip_date, train_no LIMIT ?)) AS trips," +
    ' (SELECT COUNT(*) FROM (SELECT 1 FROM ride_log INDEXED BY sqlite_autoindex_ride_log_1 WHERE actor=? AND late > 0 LIMIT ?)) AS late,' +
    " EXISTS (SELECT 1 FROM chip_ledger WHERE kind='adjust' AND ref=? AND actor=?) AS given"
  ).bind(actor, PATROL_TRIPS, actor, PATROL_LATE_TRIPS, 'title|patrol|' + actor, actor).first();
  return r.trips >= PATROL_TRIPS || r.late >= PATROL_LATE_TRIPS ? 'rides' : r.given ? 'report' : null;
}

// GET /api/bounty-me：護照「校正貢獻」那一節的資料來源。
// 🔴 護照顯示兩個數字不是一個（規格 §8）：「校正 12 段（其中 9 段已採用）」。
// 只顯示前者會讓使用者不知道自己的資料其實常常不能用、失去改善機會；只顯示後者則是把 unusable 的
// 付出當成沒發生。兩個並列時，差距本身就是一個不帶懲罰的改善提示。
// 🔴 這個端點永遠不回 reject_code。整包回應裡連那個字都不該出現——不是靠「記得別選它」，
// 是靠下面的 SELECT 只列白名單欄位。
async function bountyMe(request, env) {
  const url = new URL(request.url);
  let who = url.searchParams.get('actor') || '';
  let verified = false;        // Bearer 驗過的 uid 就是最終身分：不再過 resolveActor（見下）
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (auth) {
    if (await rateLimited(env.AUTH_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
    const uid = await firebaseUid(env, auth[1]);
    if (!uid) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
    who = uid; verified = true;
  } else if (await rateLimited(env.BOUNTY_LIMITER, request)) {
    // ?actor= 路徑（不驗身分、免費）與 chips-me 同一道限流：舊版沒有，一個匿名 actor 連打這支就能大量燒 D1 讀取
    return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  }
  if (!isActorId(who)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  try {
    const rules = await bountyRules(env);
    // 🔴 Bearer 路徑不跟 merged_into：驗過的 uid 讀的就是它自己的帳。若還跟，別人只要把這個 uid 當「來源」併走
    // （舊版 bountyMerge 不擋，列上就會被掛一個 merged_into），本人帶著自己的 Bearer 讀到的就是攻擊者的帳。
    // Bearer 路徑也跑 S0：本人第一次帶 Bearer 出現就把帳號列建好、清掉別人預先掛上的 merged_into，
    // 不必等到第一次錢包寫入。
    // 🔴 ?actor= 路徑只讓匿名裝置讀自己的帳（與錢包讀取 chips-me 同一套 bountyIdentity 'wallet'）：
    // actor 是帳號、或是併進帳號的裝置 → 401 auth_required，要改帶那個帳號的 Bearer。舊版跟著 merged_into 讀帳號的帳，
    // 共用瀏覽器上前一位登出之後，任何人打開頁面就讀得到他的 uid 與最近 60 筆行程（乘車日、車次、線別）。
    let actor = who;
    if (verified) await bountyEnsureAccount(env, who);
    else {
      const idn = await bountyIdentity(request, env, who, 'wallet');
      if (idn.res) return idn.res;
      actor = idn.who;
    }
    const p = await env.DELAY_DB.prepare('SELECT points FROM bounty_points WHERE actor=?').bind(actor).first();
    // 白名單欄位：reject_code 連 SELECT 都不選進來，才不會有人日後手滑把整列丟出去
    // 先取 60 趟、再讀這些趟的批次。同一次判定的每批都存著整條線的覆蓋段，相同內容只傳回一次。
    const rs = await env.DELAY_DB.prepare(
      'WITH recent AS (SELECT trip_date, train_no, sys, MAX(submitted_at) AS last_at,' +
      ' COUNT(*) OVER (PARTITION BY trip_date, train_no) AS systems FROM bounty_samples INDEXED BY idx_samples_trip' +
      ' WHERE actor=? GROUP BY trip_date, train_no, sys ORDER BY trip_date DESC, last_at DESC, train_no, sys LIMIT 60)' +
      ' SELECT r.systems, s.sys, s.trip_date, s.train_no, s.ln_id, s.verdict, s.quality_code, s.segs, COUNT(*) AS n,' +
      ' SUM(length(CAST(s.payload AS BLOB))) AS bytes, MAX(CASE WHEN json_valid(s.client) THEN json_type(s.client, \'$.simulator\')=\'true\' END) AS sim,' +
      ' (SELECT l.created_at FROM ride_log l INDEXED BY sqlite_autoindex_ride_log_1' +
      ' WHERE l.actor=s.actor AND l.trip_date=s.trip_date AND l.train_no=s.train_no AND l.sys=s.sys) AS ride_at' +
      ' FROM recent r CROSS JOIN bounty_samples s INDEXED BY idx_samples_trip' +
      ' WHERE s.actor=? AND s.trip_date=r.trip_date AND s.train_no=r.train_no AND s.sys=r.sys' +
      ' GROUP BY s.trip_date, s.train_no, s.sys, s.ln_id, s.verdict, s.quality_code, s.segs' +
      ' ORDER BY r.trip_date DESC, r.last_at DESC, r.train_no, r.sys, MIN(s.submitted_at), s.ln_id, s.verdict, s.quality_code'
    ).bind(actor, actor).all();
    const rows = rs.results || [];
    const segSeen = new Set(), segOk = new Set(), dwellSeen = new Set(), byLine = new Map(), firsts = [];
    for (const r of rows) {
      let cov = [];
      try { cov = JSON.parse(r.segs || '[]'); } catch (e) {}
      if (r.verdict === 'suspect') continue;               // 沒排除作弊的那筆，章本來就沒給
      const lk = `${r.sys}|${r.ln_id}`;
      const L = byLine.get(lk) || { sys: r.sys, lnId: r.ln_id, segs: 0, adopted: 0 };
      for (const c of cov) {
        // 規格 §8 的護照數字與收集地圖明定是「校正 N 段」；dwell 沒有可畫的路段，不能把一站
        // 混進 segs 後在前端叫成「一段」。dwell 的榮譽仍進總點數，這裡只守住路段統計的語意。
        // 停站另外記在 dwellStops：只錄停站卡的人 segs 是 0，護照要靠它才知道他有記錄可以顯示。
        // 同一站（鍵 sys|線|站|站）只算一次、不分時段；suspect 那筆在上面就整筆跳過，ok 與 unusable 都算。
        if (c && c.kind === 'dwell') { dwellSeen.add(c.key); continue; }
        if (!segSeen.has(c.key)) { segSeen.add(c.key); L.segs++; }
        if (r.verdict === 'ok' && !segOk.has(c.key)) { segOk.add(c.key); L.adopted++; }
      }
      byLine.set(lk, L);
    }
    // 首位校正者：只給 ok（規格 §8 的例外——那是對資料署名，不是對付出表揚）。
    // 只顯示給自己，不顯示別人的暱稱：顯示他人自填暱稱＝UGC，會觸發 Apple Guideline 1.2。
    // 「第一位」＝這一段的去重貢獻（bounty_seg_contrib，判定 ok 時寫、合併時跟著改名、刪帳號時刪）裡 first_ok_at 最早的人；同時刻的每一位都算（並列）。
    // 🔴 同時刻不取 actor 字序：first_ok_at 是那一發判定的 now（bountyVerifyCron 一發共用一個），同一發判過的人時間都一樣；
    // 取字序最前等於看 token 長相決定誰是第一位，裝置併進帳號（uid 與裝置 token 的字序不同）時首位還會換人。
    // 舊版每一段各跑一句 segs LIKE '%段鍵%' … ORDER BY verdict_at：idx_samples_pending 只篩得出 verdict='ok'，之後逐列比 LIKE 再排序，
    // 等於每段掃一次全站的 ok 列；段數多的人一次呼叫要上千句。現在一句、每段讀兩列：自己那一列走主鍵，最早的一列走 idx_seg_contrib_first。
    // 語意差別：模擬器的趟不寫貢獻，所以不再算首位（舊版會）；v1 時代的 ok 樣本不在這張表——v1 只能靠隱藏網址旗標打開，
    // 正式站從沒對一般使用者開過。
    if (segOk.size) {
      const fs = await env.DELAY_DB.prepare(
        'SELECT j.value AS k FROM json_each(?) j WHERE' +
        ' (SELECT c.first_ok_at FROM bounty_seg_contrib c INDEXED BY sqlite_autoindex_bounty_seg_contrib_1 WHERE c.seg_key = j.value AND c.actor = ?) =' +
        ' (SELECT c.first_ok_at FROM bounty_seg_contrib c INDEXED BY idx_seg_contrib_first WHERE c.seg_key = j.value ORDER BY c.first_ok_at LIMIT 1)'
      ).bind(JSON.stringify([...segOk]), actor).all();
      for (const f of fs.results || []) firsts.push(f.k);
    }
    const byTrip = await bountyTripSummaries(env.DELAY_DB, actor, rules, rows);
    const trips = [...byTrip.values()];
    // 誤點車加成紀錄（契約第 10 節）：最近有加成的班車 [{ tripDate, trainNo, points, late }]，新的在前、最多 60 班。
    // points＝這班車所有誤點加成列加總（後半段隔天才判會再補一列）；late＝回報時看到的官方誤點最大值（分鐘，ride_log.late，查不到是 0）。
    // 帳本 ref 是 'late|<身分>|<乘車日>|<車次>|<加成數>'，從尾巴拆（合併之後列換了主人、ref 不動，身分那一段不一定是 actor）。
    const lateBonus = [];
    const lr = await env.DELAY_DB.prepare(
      "SELECT ref, delta FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=? AND kind='adjust' AND substr(ref,1,5)='late|' ORDER BY day DESC LIMIT 240"
    ).bind(actor).all();
    const byTrain = new Map();
    for (const r of lr.results || []) {
      const parts = String(r.ref).split('|');
      if (parts.length < 5) continue;
      const k = `${parts[parts.length - 3]}|${parts[parts.length - 2]}`;
      const b = byTrain.get(k) || { tripDate: parts[parts.length - 3], trainNo: parts[parts.length - 2], points: 0, late: 0 };
      b.points += Number(r.delta) || 0;
      byTrain.set(k, b);
    }
    if (byTrain.size || trips.length) {
      const stamp = lateStampRule(rules.chips);
      const rl = await env.DELAY_DB.prepare(
        'SELECT trip_date, train_no, sys, late FROM ride_log INDEXED BY sqlite_autoindex_ride_log_1 WHERE actor=? AND late > 0'
      ).bind(actor).all();
      for (const r of rl.results || []) {
        // 每日點數已滿仍會蓋章，不能用有沒有加成列代替救援判定。
        const t = byTrip.get(`${r.sys}|${r.trip_date}|${r.train_no}`);
        if (t && !t.pendingBatches && stamp && stamp.sys === r.sys && Number(r.late) >= stamp.minLate) t.rescue = true;
        if (r.sys !== 'tra_sched') continue;
        const b = byTrain.get(`${r.trip_date}|${r.train_no}`);
        if (b && Number(r.late) > b.late) b.late = Number(r.late);
      }
      lateBonus.push(...[...byTrain.values()].sort((a, b) => (a.tripDate < b.tripDate ? 1 : a.tripDate > b.tripDate ? -1 : 0)).slice(0, 60));
    }
    // 搭乘紀錄（要了才算）：讀不到班表或里程表就不帶這一欄，App 沿用上一份，不擋其他欄位。
    let rides;
    if (url.searchParams.get('rides') === '1') rides = await bountyRides(env, actor).catch(e => { console.error('[bounty-me] 搭乘紀錄失敗:', (e && e.message) || String(e)); });
    return jsonRes({
      actor, points: Number(p && p.points) || 0,
      corrected: { segs: segSeen.size, adopted: segOk.size },
      dwellStops: dwellSeen.size,
      lines: [...byLine.values()].sort((a, b) => b.segs - a.segs),
      firsts, trips, lateBonus, rides, patrol: await patrolTitle(env.DELAY_DB, actor),
    }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'no-store');
  }
}

// POST /api/bounty-merge：登入時把匿名 device token 的點數併進 Firebase uid（規格 §6）。
// 🔴 必須冪等：網路重試、使用者連點兩下、多裝置同時登入都會重複呼叫。做法是「只有 merged_into
// 還是 NULL 的來源列才搬」，搬完立刻標記並歸零——所以第二次呼叫看到的是一個已標記的列，直接跳過。
// 🔴 但「冪等」不等於「併發安全」（2026-07-29 稽核抓到）：舊版是三個獨立的 D1 round-trip
// ——先讀來源點數、再標記來源、最後把讀到的值加進 uid。兩個同時抵達的請求會雙雙讀到「尚未合併」，
// 標記只有一個會成功（WHERE merged_into IS NULL 擋住另一個），但兩個都會拿著同一份 carry 去加
// ——重複計點，而那是憑空生出點數。連續呼叫兩次的測試照不到這件事，因為它們之間沒有交錯。
// 現在整段搬移改成一次 db.batch()：D1 的 batch 是單一交易，所以 (a) 加點的來源值是在交易內
// 用子查詢當場讀的，不是上一個 round-trip 的舊值；(b)「merged_into IS NULL」的守衛與加點落在
// 同一個寫鎖內，第二個併發請求進來時看到的必然是已標記的列，子查詢回 NULL → 加 0。
// 順帶解掉稽核的第二半：樣本與認領改名以前在交易外，中途失敗會留下「點數搬走了、樣本還掛在
// 舊 actor」的半套狀態；現在同批同交易，要嘛全成、要嘛全退。
//
// 路段懸賞 v2：同一個 batch 再多搬四張表——籌碼帳本、車庫解鎖、雲端搭乘、去重貢獻。
// 兩邊撞到同一個主鍵時的併法（全部在同一個交易裡）：
//   · 車庫解鎖：同一座兩邊都解過 → 留 created_at 較早的一份，較晚那份的價格用一筆 kind='merge'、
//     ref='merge|<token>|<場景>' 的正數入帳退回；其餘改名，再依 created_at 重排 nth（cost 保留）。
//   · 雲端搭乘：同一天兩邊都有 → 留一筆（算次數的勝過模擬器的、再比 created_at 較早），其餘改名。
//   · 去重貢獻：同一段兩邊都貢獻過 → 刪 token 那列，該段所有看板列的 distinct_ok_users 減 1（下限 0，covered_at 不動）。
//   · 籌碼帳本：整批改名，ref 不動。
// 每日上限（trip 籌碼、雲端搭乘每日 1 次）不回溯、不追討：兩邊各自領到的就是各自領到的。
// 沒有 bounty_points 列的 token（只有籌碼／雲端搭乘）也要留下「併進誰」的標記，否則合併後它再寫的東西掉回 token 名下。
//
// 🔴 誰可以當「來源」（合併劫持）：uid 不是祕密，所以來源只能是「匿名裝置」，絕不能是別人的帳號：
//   · 來源列是帳號（uid 欄非 NULL）→ 400 not_a_device，什麼都不搬。舊版連別人的 uid 都肯當來源：
//     把受害者的點數、籌碼、解鎖整包搬進攻擊者的帳，再把受害者的列標成「併進攻擊者」，之後受害者的 Bearer 讀取也被導向攻擊者的帳。
//   · 來源已經併進「別的」uid（merged_into 非 NULL 且不等於這位呼叫者）→ 409 merged_elsewhere，什麼都不搬。
//     （同一個瀏覽器換帳號登入：裝置早就併進前一個帳號了，後一個帳號不能把它拉走。）
//   · 來源是還沒出現過的 uid：查不到任何東西可搬，只會被標成墓碑；本人第一次帶 Bearer 出現時，
//     ①（本函式）或 S0（bountyEnsureAccount，其他寫入端點）把那列的 merged_into 清掉、恢復成帳號列。
// 這些判斷不是「先讀一次再決定」（那是有 TOCTOU 的），而是寫在 batch 每一句的守衛裡（②③ 押「merged_into IS NULL AND uid IS NULL」，
// ④⑤ 與 v2 四張表的每一句押 G），與 ③ 同一個交易；batch 之後再讀兩列，只用來決定回 400／409／200。
// 所以 400／409 的請求除了 ①（S0：帳號列）與 ①b（來源的空列）之外一列都沒動。
//
// 🔴 帶得進帳號的裝置數有上限（BOUNTY_MERGE_CARRY_MAX）：installId 是客戶端自己產生的，每日上限又是每個身分各算各的、
// 合併不追討——帶進來的裝置數不設限的話，每日上限就不是上限。一個帳號最多從這麼多台匿名裝置把「可以花的東西」
// （點數帳本、車庫解鎖、換到的車款）帶進來；超過的裝置照樣連到帳號（③ 照標，之後這台賺的、花的都算帳號的），
// 只是它匿名時期的這三張表留在裝置名下不搬（刪帳號時一起刪，見 bountyPurgeUid）。樣本、認領、雲端搭乘次數、搭乘紀錄、去重貢獻照搬。
// 沒有東西可帶的裝置不占名額（登出再登入換的新 installId、剛裝好就登入的都是這種）。
// 名額記在 kv_blobs，鍵＝BOUNTY_MERGE_CARRY_PREFIX＋uid|裝置；占名額（③b）與每一句搬移的守衛都在同一個 batch 裡，
// 理由同上面「不是先讀一次再決定」：好幾台同時合併時，先讀再決定的寫法每一台都會讀到「還有名額」。
const BOUNTY_MERGE_CARRY_MAX = 5;
// 鍵範圍的寫法同 BOUNTY_VERIFY_STRIKE_HI：uid 與裝置 id 都不含「|」，[前綴＋uid＋'|', 前綴＋uid＋'}') 恰好是這個帳號的全部名額。
const BOUNTY_MERGE_CARRY_PREFIX = 'bounty_merge_carry|';
async function bountyMerge(request, env) {
  if (await rateLimited(env.AUTH_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || !isActorId(b.actor)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  const uid = auth ? await firebaseUid(env, auth[1]) : null;
  if (!uid) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
  try {
    if (b.actor === uid) {
      // 自己併自己：沒有東西可搬。但它仍是「帶著有效 Bearer 的寫入」，S0 照做（帳號列必須存在）。
      await bountyEnsureAccount(env, uid);
      return jsonRes({ ok: true, uid, points: 0, merged: false }, 200, 'no-store');
    }
    const now = Date.now(), db = env.DELAY_DB, dev = b.actor;
    // 語句順序有意義：② 必須排在 ③ 之前，否則來源已經被 ③ 歸零，② 讀到的永遠是 0；
    // v2 的四張表（籌碼帳本、車庫解鎖、雲端搭乘、去重貢獻）必須排在 ③ 之後——它們的守衛讀的是 ③ 標記的結果。
    // 結果陣列用名字找位置（at[name]），不寫死索引：中間加一句就不會讓後面的讀取靜默錯位。
    const stmts = [], at = {};
    const add = (name, st) => { at[name] = stmts.length; stmts.push(st); };
    // 「這個 token 現在歸這個 uid」：③ 標記之後 merged_into 等於 uid ⇔ 這次（或先前同一個 uid 的呼叫）消化了它。
    // 已經併進「別的 uid」的 token 一列都不搬（那是別人帳號底下的資料，同 bountyPurgeUid 的 notElsewhere 守衛）；
    // 帳號列（uid 非 NULL）也不搬——正常情況帳號列不會有 merged_into，但舊版的合併劫持會留下「帳號列＋merged_into」的髒列，
    // 沒有 uid IS NULL 的話，同一個攻擊者對那種列重跑一次，④⑤與 v2 四張表照樣搬得動。
    // 守衛寫在每一句寫入裡、與 ③ 同一個交易，不是事前讀一次再判斷（同一種併發窗，見上面「冪等不等於併發安全」那段）。
    const G = ' AND EXISTS (SELECT 1 FROM bounty_points WHERE actor=? AND merged_into=? AND uid IS NULL)';
    // ① 目的列（＝S0）先確保存在（第一次登入時還沒有），並且清掉別人預先掛在它身上的 merged_into：
    // 攻擊者拿「還沒出現過的 uid」當來源合併會把那列標成墓碑，本人第一次帶 Bearer 合併時要在這裡收回帳號身分。
    add('uidRow', db.prepare(
      'INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES (?,?,0,NULL,?)' +
      ' ON CONFLICT(actor) DO UPDATE SET uid = excluded.uid, merged_into = NULL, updated_at = excluded.updated_at'
    ).bind(uid, uid, now));
    // ①b 來源列也先確保存在：只有籌碼／雲端搭乘、沒錄過程的裝置在 bounty_points 沒有列，③ 就沒有東西可標記，
    // 合併之後 resolveActor 認不出它併進了誰，它再寫的東西會掉回這個 token 名下而不是 uid。點數 0；merged_into 留給 ③ 標。
    add('devRow', db.prepare(
      'INSERT OR IGNORE INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES (?,NULL,0,NULL,?)'
    ).bind(dev, now));
    // ② 加點：來源值在交易內當場讀，且同押 merged_into IS NULL AND uid IS NULL——
    // 已被別人合併過的來源、或來源根本是個帳號，都加 0
    add('carry', db.prepare(
      'UPDATE bounty_points SET points = points + COALESCE(' +
      '(SELECT points FROM bounty_points WHERE actor=? AND merged_into IS NULL AND uid IS NULL), 0),' +
      ' updated_at=? WHERE actor=?'
    ).bind(dev, now, uid));
    // ③ 標記來源並歸零。changes=0 ⇔ ② 也必然加了 0（同一個守衛、同一筆交易），兩者不可能不一致
    add('mark', db.prepare(
      'UPDATE bounty_points SET points=0, merged_into=?, updated_at=? WHERE actor=? AND merged_into IS NULL AND uid IS NULL'
    ).bind(uid, now, dev));
    // ③b 占名額（見函式開頭「帶得進帳號的裝置數有上限」）：這台有東西可帶、而且這個帳號的名額還沒滿，才寫一列。
    // 排在 ③ 之後（守衛 G 讀 ③ 標記的結果）、所有搬移之前（搬完裝置名下就沒有列，「有東西可帶」會變成假）。
    // 重跑：帶過的那台名額還在、裝置名下已經沒有列，下面每一句照舊是空操作；沒帶到的那台名額仍然是滿的，照樣不搬。
    const carryKey = BOUNTY_MERGE_CARRY_PREFIX + uid + '|' + dev;
    add('carrySlot', db.prepare(
      "INSERT OR IGNORE INTO kv_blobs (k, v, updated) SELECT ?, '1', datetime('now')" +
      ' WHERE (SELECT COUNT(*) FROM kv_blobs WHERE k >= ? AND k < ?) < ?' +
      ' AND (EXISTS (SELECT 1 FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=?)' +
      ' OR EXISTS (SELECT 1 FROM garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 WHERE actor=?)' +
      ' OR EXISTS (SELECT 1 FROM garage_items INDEXED BY sqlite_autoindex_garage_items_1 WHERE actor=?))' + G
    ).bind(carryKey, BOUNTY_MERGE_CARRY_PREFIX + uid + '|', BOUNTY_MERGE_CARRY_PREFIX + uid + '}', BOUNTY_MERGE_CARRY_MAX, dev, dev, dev, dev, uid));
    // 帳本、車庫解鎖、車款那幾句的守衛：G 再加「這台占到了名額」。綁定比 G 多一個 carryKey，接在 G 的 (dev, uid) 後面。
    const GC = G + ' AND EXISTS (SELECT 1 FROM kv_blobs WHERE k=?)';
    // ④⑤ 樣本與認領也一起改名，否則 /api/bounty-me 查 uid 會看不到登入前的貢獻。
    // 這一段每一句的 INDEXED BY 見 BOUNTY_WHO_SQL 下面「查詢計畫釘死」的說明（統計在表很小時算的會讓以 actor 找列的句子掃全表）。
    // 🔴 與 v2 四張表同一個守衛 G：舊版這兩句沒有守衛，來源併進別人（或根本是別人的帳號）時，樣本與認領照樣被搬走。
    add('samples', db.prepare('UPDATE bounty_samples INDEXED BY idx_samples_trip SET actor=? WHERE actor=?' + G).bind(uid, dev, dev, uid));
    // 認領的改名與下面的去重都寫 INDEXED BY idx_claims_actor：理由同認領端點（bountyClaim）那一句，統計偏斜時不能改走全表掃描。
    add('claims', db.prepare('UPDATE bounty_claims INDEXED BY idx_claims_actor SET actor=? WHERE actor=?' + G).bind(uid, dev, dev, uid));
    // ⑤a 認領改名之後，uid 名下同一個單位可能有兩筆以上開著的（裝置與帳號各接過同一張卡、或好幾個裝置併進同一個帳號）：只留最近的一筆，
    // 與認領端點的去重同一條（見 bountyClaim）。不留的話，「很多個裝置各自接滿、再一個一個併進同一個帳號」就繞過端點的上界，
    // 判定那一句在 D1 端要掃的列數又變成外部放大得了的量。判定只用最近的那一筆，刪掉較舊的不改變判定結果。
    // 分組比判定那一句多一個 train_kind（端點是按車種去重的）：每一組最近的那筆一定也是判定那一句的第一筆。同一個守衛 G。
    add('claimsDedupe', db.prepare(
      "DELETE FROM bounty_claims INDEXED BY idx_claims_actor WHERE actor=? AND status='open' AND id IN (SELECT id FROM (SELECT id, ROW_NUMBER() OVER" +
      ' (PARTITION BY seg_key,train_kind,dir,kind,slot ORDER BY claimed_at DESC,id DESC) AS rn' +
      " FROM bounty_claims INDEXED BY idx_claims_actor WHERE actor=? AND status='open') WHERE rn>1)" + G
    ).bind(uid, uid, dev, uid));
    // ⑤b 判定的出錯記錄（kv_blobs，鍵＝前綴＋actor|乘車日|車次）跟著樣本改名到 uid：
    // 不搬的話，裝置那一把在下一發開頭被清掃（那班車的樣本已經掛在 uid 名下），出錯次數等於歸零，壞車多拿一輪正常的優先權。
    // 鍵範圍 [前綴＋dev＋'|', 前綴＋dev＋'}') 恰好是這個裝置的全部記錄（BOUNTY_VERIFY_STRIKE_HI 的說明）。uid 已有同一班的記錄就留次數大的那份
    // （舊格式、壞掉的值算 1 次，與累加那一句同一條；json_valid 擋在 json_extract 前面，壞值不會讓整個合併丟錯）。同一個守衛 G。
    {
      const lo = BOUNTY_VERIFY_STRIKE_PREFIX + dev + '|', hi = BOUNTY_VERIFY_STRIKE_PREFIX + dev + '}';
      const nOf = v => `(CASE WHEN json_valid(${v}) THEN COALESCE(json_extract(${v}, '$.n'), 1) ELSE 1 END)`;
      add('strikes', db.prepare(
        'INSERT INTO kv_blobs (k, v, updated) SELECT ? || substr(k, ?), v, updated FROM kv_blobs WHERE k >= ? AND k < ?' + G +
        ` ON CONFLICT(k) DO UPDATE SET v = CASE WHEN ${nOf('excluded.v')} > ${nOf('kv_blobs.v')} THEN excluded.v ELSE kv_blobs.v END`
      ).bind(BOUNTY_VERIFY_STRIKE_PREFIX + uid + '|', lo.length + 1, lo, hi, dev, uid));
      add('strikesDrop', db.prepare('DELETE FROM kv_blobs WHERE k >= ? AND k < ?' + G).bind(lo, hi, dev, uid));
    }

    // ── 路段懸賞 v2 的四張表：全部同一個交易，搬到 uid 名下；撞主鍵的兩邊併成一份 ──
    // 🔴 每日上限（trip 點數每人每日 dailyChipCap 點、雲端搭乘每人每日 1 次）不回溯、不追討：
    // 兩個裝置同一天各自領滿的，併進來就是各自領到的那些；之後的入帳才照併後的合計去限。
    // ⑥ 籌碼帳本：整批改名，ref 不動（UNIQUE(kind, ref) 照舊保證同一個來源只入帳一次）。
    add('ledger', db.prepare('UPDATE chip_ledger INDEXED BY idx_chip_ledger_actor_day SET actor=? WHERE actor=?' + GC).bind(uid, dev, dev, uid, carryKey));
    // ⑦ 車庫解鎖：兩邊解過同一座＝只留 created_at 較早的一份（平手留 uid 那份），較晚那份花掉的籌碼以一筆
    // kind='merge' 的正數入帳退回。順序有意義：先寫退款（要讀較晚那列的 cost）→ 刪 uid 較晚的 → 刪 dev 剩下的孿生
    // → 其餘改名 → 依 created_at 重排 nth。cost 保留：那是當時實際付的價，重排只動「第幾座」。
    // 退款列的 unit 照那一座付款時的 unit（schema/0017）：v2 用籌碼付的退回籌碼，之後照樣換算成點數（BOUNTY_POINTS_BALANCE_SQL）。
    add('refund', db.prepare(
      'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
      " SELECT 'merge|merge|' || d.actor || '|' || d.scene, ?, 'merge'," +
      ' CASE WHEN u.created_at > d.created_at THEN u.cost ELSE d.cost END,' +
      " 'merge|' || d.actor || '|' || d.scene, NULL, ?," +
      ' CASE WHEN u.created_at > d.created_at THEN u.unit ELSE d.unit END' +
      // 兩邊都指名主鍵：只指名 d 時，表很小時算的統計會讓規劃器把 u 排成外層、整張表掃過（verify_bounty_hardening.mjs 的 PL 判準抓到）；兩邊都指名之後
      // 不論哪一邊在外層，都是「某個人的解鎖」逐列＋另一邊全鍵點查。
      ' FROM garage_unlocks d INDEXED BY sqlite_autoindex_garage_unlocks_1' +
      ' JOIN garage_unlocks u INDEXED BY sqlite_autoindex_garage_unlocks_1 ON u.actor=? AND u.scene=d.scene' +
      ' WHERE d.actor=?' + GC
    ).bind(uid, now, uid, dev, dev, uid, carryKey));
    add('unlockDropLater', db.prepare(
      'DELETE FROM garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 WHERE actor=?' + GC +
      ' AND EXISTS (SELECT 1 FROM garage_unlocks d WHERE d.actor=? AND d.scene=garage_unlocks.scene' +
      ' AND d.created_at < garage_unlocks.created_at)'
    ).bind(uid, dev, uid, carryKey, dev));
    add('unlockDropTwin', db.prepare(
      'DELETE FROM garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 WHERE actor=?' + GC +
      ' AND EXISTS (SELECT 1 FROM garage_unlocks u WHERE u.actor=? AND u.scene=garage_unlocks.scene)'
    ).bind(dev, dev, uid, carryKey, uid));
    add('unlockMove', db.prepare('UPDATE garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 SET actor=? WHERE actor=?' + GC).bind(uid, dev, dev, uid, carryKey));
    // nth＝同一個人裡「created_at 不晚於我」的列數（平手用 rowid 定序）。子查詢只讀 created_at／rowid／actor，
    // 這句 UPDATE 不改它們，所以逐列改寫時彼此不會互相影響。
    add('unlockRenumber', db.prepare(
      'UPDATE garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 SET nth = (SELECT COUNT(*) FROM garage_unlocks g INDEXED BY sqlite_autoindex_garage_unlocks_1' +
      ' WHERE g.actor = garage_unlocks.actor' +
      ' AND (g.created_at < garage_unlocks.created_at OR (g.created_at = garage_unlocks.created_at AND g.rowid <= garage_unlocks.rowid)))' +
      ' WHERE actor=?' + G
    ).bind(uid, dev, uid));
    // ⑦b 換到的車款（garage_items，schema/0021）：兩邊換過同一款＝只留 created_at 較早的一份（平手留 uid 那份），
    // 較晚那份花掉的點數以一筆 kind='merge' 的正數入帳退回。順序同 ⑦（先退款、刪 uid 較晚的、刪 dev 剩下的孿生、其餘改名）；
    // 車款沒有「第幾款」，不重排。退款列的 ref＝'item|<dev>|<兌換品>'、id＝'merge|'＋ref，跟場景的退款（ref 'merge|<dev>|<場景>'）分開。
    add('itemRefund', db.prepare(
      'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
      " SELECT 'merge|item|' || d.actor || '|' || d.item, ?, 'merge'," +
      ' CASE WHEN u.created_at > d.created_at THEN u.cost ELSE d.cost END,' +
      " 'item|' || d.actor || '|' || d.item, NULL, ?," +
      ' CASE WHEN u.created_at > d.created_at THEN u.unit ELSE d.unit END' +
      // 兩邊都指名主鍵，理由同 ⑦ 的退款
      ' FROM garage_items d INDEXED BY sqlite_autoindex_garage_items_1' +
      ' JOIN garage_items u INDEXED BY sqlite_autoindex_garage_items_1 ON u.actor=? AND u.item=d.item' +
      ' WHERE d.actor=?' + GC
    ).bind(uid, now, uid, dev, dev, uid, carryKey));
    add('itemDropLater', db.prepare(
      'DELETE FROM garage_items INDEXED BY sqlite_autoindex_garage_items_1 WHERE actor=?' + GC +
      ' AND EXISTS (SELECT 1 FROM garage_items d WHERE d.actor=? AND d.item=garage_items.item' +
      ' AND d.created_at < garage_items.created_at)'
    ).bind(uid, dev, uid, carryKey, dev));
    add('itemDropTwin', db.prepare(
      'DELETE FROM garage_items INDEXED BY sqlite_autoindex_garage_items_1 WHERE actor=?' + GC +
      ' AND EXISTS (SELECT 1 FROM garage_items u WHERE u.actor=? AND u.item=garage_items.item)'
    ).bind(dev, dev, uid, carryKey, uid));
    add('itemMove', db.prepare('UPDATE garage_items INDEXED BY sqlite_autoindex_garage_items_1 SET actor=? WHERE actor=?' + GC).bind(uid, dev, dev, uid, carryKey));
    // ⑦c 搭乘紀錄（ride_log，schema/0027，集章用）：兩邊有同一趟＝留帳號那一列（同一個人搭同一班車只算一次），其餘改名。
    // 領過的組記在帳本（kind 'redeem'、id 'stampset|…'），帳本那一句已經整批改名，這裡不用另外搬。
    add('logDropTwin', db.prepare(
      'DELETE FROM ride_log INDEXED BY sqlite_autoindex_ride_log_1 WHERE actor=?' + G +
      ' AND EXISTS (SELECT 1 FROM ride_log u WHERE u.actor=? AND u.trip_date=ride_log.trip_date AND u.train_no=ride_log.train_no AND u.sys=ride_log.sys)'
    ).bind(dev, dev, uid, uid));
    add('logMove', db.prepare('UPDATE ride_log INDEXED BY sqlite_autoindex_ride_log_1 SET actor=? WHERE actor=?' + G).bind(uid, dev, dev, uid));
    // ⑧ 雲端搭乘：同一天兩邊都有＝留一筆。「算次數」的那筆（simulator=0）勝過模擬器的；同類則 created_at 較早的勝，
    // 平手留 uid 的。（(simulator, created_at) 是列值比較，小的勝。）其餘改名。
    add('rideDropLater', db.prepare(
      'DELETE FROM cloud_rides INDEXED BY sqlite_autoindex_cloud_rides_1 WHERE actor=?' + G +
      ' AND EXISTS (SELECT 1 FROM cloud_rides d WHERE d.actor=? AND d.day=cloud_rides.day' +
      ' AND (d.simulator, d.created_at) < (cloud_rides.simulator, cloud_rides.created_at))'
    ).bind(uid, dev, uid, dev));
    add('rideDropTwin', db.prepare(
      'DELETE FROM cloud_rides INDEXED BY sqlite_autoindex_cloud_rides_1 WHERE actor=?' + G +
      ' AND EXISTS (SELECT 1 FROM cloud_rides u WHERE u.actor=? AND u.day=cloud_rides.day)'
    ).bind(dev, dev, uid, uid));
    add('rideMove', db.prepare('UPDATE cloud_rides INDEXED BY sqlite_autoindex_cloud_rides_1 SET actor=? WHERE actor=?' + G).bind(uid, dev, dev, uid));
    // ⑨ 去重貢獻：兩邊都貢獻過同一段＝合併後是同一個人，那一段的去重人數要少 1（所有同 seg_key 的看板列，下限 0；
    // covered_at 不動——「曾經收滿」是歷史事實，不因為併人而收回）。先減再刪（減的時候要靠 dev 那列找出撞段）。
    // 撞段寫成 EXISTS（全鍵點查），不寫成自連接：自連接時表很小時算的統計會讓規劃器把帳號那一邊排成外層、整個主鍵索引掃過
    // （帳號那一邊只有 actor 可用，主鍵是 (seg_key, actor)；verify_bounty_hardening.mjs 的 PL 判準抓到）。
    add('contribDec', db.prepare(
      'UPDATE bounty_board SET distinct_ok_users = MAX(0, distinct_ok_users - 1)' +
      ' WHERE seg_key IN (SELECT d.seg_key FROM bounty_seg_contrib d INDEXED BY idx_seg_contrib_actor WHERE d.actor=?' +
      ' AND EXISTS (SELECT 1 FROM bounty_seg_contrib u WHERE u.seg_key=d.seg_key AND u.actor=?))' + G
    ).bind(dev, uid, dev, uid));
    // 撞段時留帳號那一列，但「第一次交出 ok 的時間」取兩邊較早的：bounty-me 的首位校正者看這一欄（排在刪裝置那列之前，刪了就讀不到）。
    add('contribFirst', db.prepare(
      'UPDATE bounty_seg_contrib INDEXED BY idx_seg_contrib_actor SET first_ok_at =' +
      ' (SELECT d.first_ok_at FROM bounty_seg_contrib d WHERE d.seg_key=bounty_seg_contrib.seg_key AND d.actor=?)' +
      ' WHERE actor=? AND first_ok_at > (SELECT d.first_ok_at FROM bounty_seg_contrib d WHERE d.seg_key=bounty_seg_contrib.seg_key AND d.actor=?)' + G
    ).bind(dev, uid, dev, dev, uid));
    add('contribDropTwin', db.prepare(
      'DELETE FROM bounty_seg_contrib INDEXED BY idx_seg_contrib_actor WHERE actor=?' + G +
      ' AND EXISTS (SELECT 1 FROM bounty_seg_contrib u WHERE u.actor=? AND u.seg_key=bounty_seg_contrib.seg_key)'
    ).bind(dev, dev, uid, uid));
    add('contribMove', db.prepare('UPDATE bounty_seg_contrib INDEXED BY idx_seg_contrib_actor SET actor=? WHERE actor=?' + G).bind(uid, dev, dev, uid));
    // 冪等：每一句都以 actor=dev 為來源，搬完 dev 名下就沒有列，重跑時全部是 0 列的空操作；退款另有 UNIQUE(kind, ref)＋OR IGNORE。
    // 匿名訂閱不隨資料升級成帳號訂閱，登入後要由 App 帶 Bearer 重新綁定。與合併同一筆交易。
    if (await notifySchema(db)) add('unnotify', db.prepare(
      'DELETE FROM bounty_notify_devices WHERE actor=? AND account=0' + G).bind(dev, dev, uid));
    const res = await db.batch(stmts);
    // batch 之後讀兩列，決定回 400／409／200。寫入的守衛都已經在 batch 裡（見函式開頭的說明），這裡只是「說結果」：
    // 來源是帳號或併進別人時，上面每一句寫入都是 0 列的空操作（① 除外）。
    const rows = await db.prepare('SELECT actor, uid, points, merged_into FROM bounty_points WHERE actor IN (?,?)').bind(uid, dev).all();
    const row = a => (rows.results || []).find(r => String(r.actor) === a) || {};
    const src = row(dev), me = row(uid);
    if (src.uid) return jsonRes({ error: 'not_a_device' }, 400, 'no-store');
    if (src.merged_into && String(src.merged_into) !== uid) return jsonRes({ error: 'merged_elsewhere' }, 409, 'no-store');
    // merged ＝「這一次呼叫真的消化掉了來源列」，直接讀 ③ 改了幾列，不再靠事前讀到的 carry 推論；重跑的那次 ③ 是 0 列，所以是 false。
    const merged = Number(res[at.mark] && res[at.mark].meta && res[at.mark].meta.changes) > 0;
    return jsonRes({ ok: true, uid, points: Number(me.points) || 0, merged }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'merge_failed' }, 503, 'no-store');
  }
}

// 刪除某個 Firebase uid 在懸賞後端的全部個人資料——bountyMerge 的反向動作，由 /api/account-delete
// 呼叫（2026-07-29 稽核：刪帳號沒有刪 D1 的校正旅程資料）。
// 🔴 範圍必須含「曾經併進這個 uid 的匿名 device token」：合併時樣本與認領已改名成 uid，但 token
// 自己那一列還留在 bounty_points（merged_into=uid）當作防重複合併的墓碑；只刪 actor=uid 會把
// 那些墓碑連同它們可能殘留的樣本一起留下。
// 🔴 順序固定：兩張明細表都要用 bounty_points 的 merged_into 反查 token，所以 bounty_points 最後刪。
// 一次 batch＝單一交易，不會出現「點數刪了、樣本還在」的半套狀態。
// 路段懸賞 v2 的四張表（籌碼帳本、車庫解鎖、雲端搭乘、去重貢獻）在同一批一起刪，回傳的計數多了 chips／unlocks／cloudRides／contrib 四欄。
//
// 🔴 deviceActor 這個參數不是可有可無的（否則這支函式今天一列都刪不到）：前端的 bountyActor()
// 目前送的是匿名裝置 UUID，/api/bounty-merge 還沒接進登入流程，所以 D1 裡現存的每一列 actor
// 都是裝置 token、沒有一列等於 Firebase uid。只刪 uid＝形式上有刪、實際上零效果。
// 安全性：呼叫端要帶通過驗證的 Firebase ID token、限流 5 次/分鐘，而 device actor 是裝置上
// crypto.randomUUID() 產生、從不對外顯示的值。要濫用得先知道別人的 device id，而且能做的只有
// 「刪掉對方的校正紀錄」（讀不到任何東西）——與「真正的擁有者刪不掉自己的資料」相比，這個取捨划算。
// 守衛：已經併進「別的 uid」的 token 不刪，那是別人帳號底下的資料（deviceActor 是帳號的情形見下面另一條）。
// 🔴 v2 四張表（籌碼帳本、車庫解鎖、雲端搭乘、去重貢獻）是錢包與購買紀錄，不吃 body 傳來的 deviceActor：
// 那個值是呼叫端自己填的，拿別人還沒併進任何帳號的裝置 UUID 填進去，就能把對方買到的場景與籌碼一起刪掉。
// 所以 v2 只刪「這個 uid 自己」與「merged_into 就是這個 uid 的裝置」；沒併進來的 deviceActor 名下的 v2 資料原封不動。
// v1 兩張明細表（樣本、認領）與 bounty_points 維持舊行為：沒併進任何帳號的 deviceActor，名下的樣本——包括還沒判定的趟——
// 與認領一起刪，那些趟之後不會再判、不會入帳（籌碼是判定時才發，所以刪掉的不只是校正紀錄，也是還沒發的籌碼）。
// 這是刻意保留的取捨：deviceActor 本身就是憑證，知道它的人本來就能呼叫 bounty-merge 把那台裝置
// 併進自己的帳號、整包帶走，刪掉並沒有比那更多的權限；而從沒合併過的舊使用者，只能靠這個欄位刪掉自己的錄程紀錄。
// 🔴 但 deviceActor 必須真的是「裝置」：它若是別人的帳號（bounty_points 的 uid 欄非 NULL），一列都不刪。
// 不擋的話，body 填受害者的 uid 就能刪掉他的點數列——那一列就是「這是帳號」的標記，標記一沒，之後不帶 token 的 actor＝他的
// 錢包請求就被當成匿名裝置放行（繞過 bountyIdentity）。同理「merged_into 指向我」只算裝置（uid 欄 NULL）：
// 舊版合併劫持留下的髒列（帳號列卻掛著 merged_into＝攻擊者）不是攻擊者的裝置，攻擊者刪自己的帳號時不能連它一起帶走。
async function bountyPurgeUid(env, uid, deviceActor) {
  const db = env.DELAY_DB;
  if (!db) return { samples: 0, claims: 0, points: 0, chips: 0, unlocks: 0, items: 0, cloudRides: 0, contrib: 0 };
  const dev = (deviceActor && deviceActor !== uid) ? String(deviceActor) : null;
  const sub = 'SELECT actor FROM bounty_points WHERE merged_into=? AND uid IS NULL';
  // 「這個 token 是裝置、而且沒有被併進別的 uid」。注意它讀的是 bounty_points，所以刪 bounty_points 的那句
  // 必須排在最後——提前刪掉就等於把自己的守衛拆了。
  const notElsewhere = ' AND NOT EXISTS (SELECT 1 FROM bounty_points' +
    ' WHERE actor=? AND (uid IS NOT NULL OR (merged_into IS NOT NULL AND merged_into<>?)))';
  // 有 actor 欄的七張明細表（前兩張是 v1，後五張是路段懸賞 v2 起的錢包：籌碼帳本、車庫解鎖、換到的車款、雲端搭乘、每段去重貢獻）。
  // 🔴 bounty_board 的 distinct_ok_users／收滿狀態刻意不回扣：那是「每一段」的匿名彙總、沒有任何欄位指向人，
  // 回扣會讓別人看到的路段進度因為某個人刪帳號而倒退；被刪掉的只有「誰貢獻了」那一半（bounty_seg_contrib）。
  // 第二欄是 FROM 後面整段（表名＋INDEXED BY，理由見 BOUNTY_WHO_SQL 下面「查詢計畫釘死」）；「uid 自己或併進 uid 的裝置」寫成一個 IN，
  // 不寫成 actor=? OR actor IN (…)——OR 的兩邊要各自走索引再合併，INDEXED BY 之下統計一偏就改成整個索引從頭掃到尾（實測）。
  const TABLES_V1 = [['samples', 'bounty_samples INDEXED BY idx_samples_trip'], ['claims', 'bounty_claims INDEXED BY idx_claims_actor']];
  // 換到的車款（garage_items，schema/0021）是錢包的一部分，規則同這四張（items）。
  const TABLES_V2 = [['chips', 'chip_ledger INDEXED BY idx_chip_ledger_actor_day'], ['unlocks', 'garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1'],
    ['items', 'garage_items INDEXED BY sqlite_autoindex_garage_items_1'], ['rides', 'ride_log INDEXED BY sqlite_autoindex_ride_log_1'],
    ['cloudRides', 'cloud_rides INDEXED BY sqlite_autoindex_cloud_rides_1'], ['contrib', 'bounty_seg_contrib INDEXED BY idx_seg_contrib_actor']];
  const stmts = [], at = {};                       // at[名稱] ＝ 這個名稱的語句在 batch 裡的位置們（結果加總時用名字取，不寫死索引）
  const add = (name, st) => { (at[name] = at[name] || []).push(stmts.length); stmts.push(st); };
  for (const [name, table] of [...TABLES_V1, ...TABLES_V2]) add(name, db.prepare(`DELETE FROM ${table} WHERE actor IN (SELECT ? UNION ALL ${sub})`).bind(uid, uid));
  // 只有 v1 兩張表吃 body 的 deviceActor（見函式開頭：v2 是錢包，不信任呼叫端自己填的裝置 id）
  if (dev) for (const [name, table] of TABLES_V1) add(name, db.prepare(`DELETE FROM ${table} WHERE actor=?${notElsewhere}`).bind(dev, dev, uid));
  // 判定的出錯記錄（kv_blobs，鍵＝前綴＋actor|乘車日|車次）：鍵本身就是「這個身分在這天搭了這班車」，刪帳號要一起刪。
  // 範圍同 v1 兩張表：uid 自己、併進這個 uid 的裝置；body 的 deviceActor 走同一個 notElsewhere 守衛。只刪、不回報（回傳的欄位不變）。
  // 走 kv_blobs 主鍵的範圍掃描（BOUNTY_VERIFY_STRIKE_HI 的說明），不碰 kv_blobs 裡別的快取。
  const sa = bountyStrikeParts('k').actor, SR = 'DELETE FROM kv_blobs WHERE k >= ? AND k < ? AND ';
  add('strikes', db.prepare(SR + sa + ` IN (SELECT ? UNION ALL ${sub})`).bind(BOUNTY_VERIFY_STRIKE_PREFIX, BOUNTY_VERIFY_STRIKE_HI, uid, uid));
  if (dev) add('strikes', db.prepare(SR + sa + '=?' + notElsewhere).bind(BOUNTY_VERIFY_STRIKE_PREFIX, BOUNTY_VERIFY_STRIKE_HI, dev, dev, uid));
  // 合併的名額（kv_blobs，鍵＝前綴＋uid|裝置，見 bountyMerge 的 ③b）：鍵裡有 uid 與裝置 id，刪帳號要一起刪。只刪、不回報。
  // 島民證兌換紀錄與許願票（schema/0030）：只有帳號（Bearer）才寫得進去，照 uid 刪。只刪、不回報（回傳的欄位不變）；票數跟著少（契約 9.4）。
  add('passRedeems', db.prepare('DELETE FROM pass_redeems INDEXED BY idx_pass_redeems_actor WHERE actor=?').bind(uid));
  add('wishVotes', db.prepare('DELETE FROM wish_votes INDEXED BY idx_wish_votes_actor WHERE actor=?').bind(uid));
  // 開列車本週挑戰先登入保留的成績（schema/0039）：只刪「這筆是誰的」，榜上那一列照舊匿名留著。只刪、不回報。
  add('driveKeep', db.prepare('DELETE FROM drive_keep WHERE uid=?').bind(uid));
  if (await notifySchema(db)) {
    add('notify', db.prepare(`DELETE FROM bounty_notify_devices WHERE actor IN (SELECT ? UNION ALL ${sub})`).bind(uid, uid));
    if (dev) add('notify', db.prepare('DELETE FROM bounty_notify_devices WHERE actor=? AND account=0' + notElsewhere).bind(dev, dev, uid));
  }
  add('carrySlots', db.prepare('DELETE FROM kv_blobs WHERE k >= ? AND k < ?').bind(BOUNTY_MERGE_CARRY_PREFIX + uid + '|', BOUNTY_MERGE_CARRY_PREFIX + uid + '}'));
  add('points', dev
    ? db.prepare('DELETE FROM bounty_points WHERE actor=? OR (merged_into=? AND uid IS NULL)' +
        ' OR (actor=? AND uid IS NULL AND (merged_into IS NULL OR merged_into=?))').bind(uid, uid, dev, uid)
    : db.prepare('DELETE FROM bounty_points WHERE actor=? OR (merged_into=? AND uid IS NULL)').bind(uid, uid));
  const res = await db.batch(stmts);
  const sum = name => at[name].reduce((a, i) => a + (Number(res[i] && res[i].meta && res[i].meta.changes) || 0), 0);
  return {
    samples: sum('samples'), claims: sum('claims'), points: sum('points'),
    chips: sum('chips'), unlocks: sum('unlocks'), items: sum('items'), cloudRides: sum('cloudRides'), contrib: sum('contrib'),
  };
}

// POST /api/bounty-erase：本人刪掉自己選的錄程（App 護照的「搭乘紀錄」）。body：{ actor?, trips: 'all' ｜ [[乘車日, 車次, 系統], …] }。
// 身分規則同 bounty-me：帶 Bearer 就是那個帳號（含併進來的裝置）；沒帶的只有還沒併進帳號的匿名裝置能刪自己的。
// 刪哪些、點數怎麼留都在 scripts/bounty_erase_core.mjs。一次 batch＝單一交易，不會刪一半。
// 判定 cron 正在跑的那幾分鐘回 409 judging，請人等一下再刪（理由見 isJudging）。
// 還沒判定完的趟不刪，算在 waiting（每天凌晨判定；理由見 waitingOf）。
// 沒有這一趟（重按、別台已經刪了）一樣回 ok，erased 是這次真的刪到的趟數。寫入總閘（bountyWritesOff）關著也照刪：刪自己的資料不該被維護擋住。
const BOUNTY_ERASE_MAX = 100;
async function bountyErase(request, env) {
  const reply = (code, body) => jsonRes(body, code, 'no-store');
  if (request.method !== 'POST') return reply(405, { error: 'method not allowed' });
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return reply(429, { error: 'rate_limited' });
  let b;
  try { b = await request.json(); } catch (e) { return reply(400, { error: 'bad_json' }); }
  const all = !!b && b.trips === 'all';
  if (!all && !(b && Array.isArray(b.trips) && b.trips.length && b.trips.length <= BOUNTY_ERASE_MAX && b.trips.every(t => Array.isArray(t) && t.length === 3 &&
    /^\d{4}-\d{2}-\d{2}$/.test(t[0]) && /^[0-9A-Za-z]{1,8}$/.test(t[1]) && /^[A-Za-z0-9_-]{1,16}$/.test(t[2])))) return reply(400, { error: 'bad_trips' });
  try {
    let who;
    const header = request.headers.get('Authorization');
    if (header != null) {
      if (await rateLimited(env.AUTH_LIMITER, request, true)) return reply(429, { error: 'rate_limited' });
      const m = header.match(/^Bearer\s+(.+)$/i);
      who = m && await firebaseUid(env, m[1]);
      if (!who || !isActorId(who)) return reply(401, { error: 'unauthorized' });
      await bountyEnsureAccount(env, who);
    } else {
      if (!isActorId(b.actor)) return reply(400, { error: 'bad_actor' });
      const idn = await bountyIdentity(request, env, b.actor, 'wallet');
      if (idn.res) return idn.res;
      who = idn.who;
    }
    const db = env.DELAY_DB, query = async (sql, params) => (await db.prepare(sql).bind(...params).all()).results || [];
    if (await isJudging(query, Date.now())) return reply(409, { error: 'judging' });
    const people = [who, ...(await query('SELECT actor FROM bounty_points WHERE merged_into=? AND uid IS NULL', [who])).map(r => String(r.actor))];
    const want = all ? null : new Set(b.trips.map(t => t.join('|')));
    const now = Number(env.BOUNTY_NOW) || Date.now(), since = addDays(isoFromDate(new Date(now + 8 * 3600e3)), -BOUNTY_TRIP_DATE_BACK_DAYS);
    const key = r => `${r.date}|${r.train}|${r.sys}`, hold = await waitingOf(query, people, since);
    const picked = (await ridesOf(query, people)).filter(r => all || want.has(key(r))), rides = picked.filter(r => !hold.has(key(r)));
    if (rides.length || all) {
      // 還有沒判定完的趟：開著的認領先留著（判定要查接單時鎖定的點數），判完再按一次全部清除才刪
      const { steps } = await erasePlan({ people, rides, all: all && !hold.size, now, since });
      await db.batch(steps.map(s => db.prepare(s.sql).bind(...s.params)));
    }
    return reply(200, { ok: true, erased: rides.length, waiting: picked.length - rides.length });
  } catch (e) {
    console.error('[bounty-erase] 失敗:', (e && e.message) || String(e));
    return reply(503, { error: 'not_ready' });
  }
}

// ── 路段懸賞：點數餘額與車庫兌換端點（v3：點數；v2 留下的籌碼列照 chips.chipToPoints 換算）──────────────
// 🔴 這一區（chipsMe、garageRedeem 與它們的輔助函式）完全不讀任何通行證欄位、不查通行證資格、回應裡也不帶：
// 點數、價格、解鎖與通行證無關。請求裡就算帶了 plus 之類的欄位也只是被無視。
// 點數規則讀 data/bounty_rules.json 的 chips 區塊（bountyRules，ASSETS 綁定，與客端讀的是同一份檔），不設 fallback：
// 設定缺漏就 throw，由呼叫端回 503 not_ready——寧可讓客戶端等一下，也不拿猜的價格去扣人家的點數。
// v3 的欄位缺一個、或 unit 不是 'point'（規則檔被換回 v2）都算缺漏：v2 的價格是籌碼（4／8），拿來扣點數等於白送。
// 判定 cron 入帳前用同一個檢查（bountyVerifyCron）。
function bountyPointsRulesOk(c) {
  return !!c && c.unit === 'point' && c.perKm > 0 && c.minTripSec > 0 && Number.isFinite(c.minTripMoveM) &&
    c.dailyChipCap > 0 && c.remoteMultiplier > 0 && Array.isArray(c.remoteLines) &&
    Array.isArray(c.prices) && c.prices.length > 0 && Array.isArray(c.scenes) &&
    !!c.cloud && c.cloud.points > 0 && Number.isInteger(c.chipToPoints) && c.chipToPoints >= 1;
}
async function bountyChipsRules(env) {
  const c = (await bountyRules(env)).chips;
  if (!bountyPointsRulesOk(c)) throw new Error('invalid bounty rule: chips');
  return c;
}
// 帳本一列值幾點（schema/0017 的 unit）：v2 的籌碼列（unit='chip'）1 顆值 chipToPoints 點，其餘本來就是點。綁定：chipToPoints。
const BOUNTY_POINTS_OF_ROW = "(CASE WHEN unit='chip' THEN delta * CAST(? AS INTEGER) ELSE delta END)";
// 'erased|'：本人刪掉的趟留下的不記名點數列（scripts/bounty_erase_core.mjs），照樣佔當天的上限；不佔的話，刪一趟就能多領一次。
const BOUNTY_TRIP_DAY_ROWS = "(kind='trip' OR (kind='adjust' AND (substr(ref, 1, 8) = 'rejudge|' OR substr(ref, 1, 5) = 'late|' OR substr(ref, 1, 7) = 'erased|')))";
// 點數餘額（一個子查詢，綁定：chipToPoints、actor）。v2 的籌碼換算有「還沒補換算列」「已補」兩種狀態，兩種都要算對：
//   餘額＝Σ delta ＋ max(0, (chipToPoints − 1) × Σ籌碼列 − Σ換算列)
// 換算列（kind='adjust'、ref 'v3points|…'，bountyPointsConvert）只是記錄：補進去之前，第二項就是它的數額；補進去之後第二項是 0。
// 所以餘額與兌換的守衛都不靠換算列寫進去了沒，寫入總閘關著、或換算那一句失敗，餘額照樣是對的。
const BOUNTY_POINTS_BALANCE_SQL =
  '(SELECT COALESCE(SUM(delta),0) + MAX(0, (CAST(? AS INTEGER) - 1) * COALESCE(SUM(CASE WHEN unit=\'chip\' THEN delta END),0)' +
  " - COALESCE(SUM(CASE WHEN kind='adjust' AND substr(ref,1,9)='v3points|' THEN delta END),0))" +
  ' FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=?)';
// 補換算列（冪等）：數額＝(chipToPoints − 1) × Σ籌碼列 − Σ已補的換算列，> 0 才寫，所以重跑算出 0 就不寫。
// ref＝'v3points|<actor>|<這個人目前的籌碼列數>'：同一個狀態併發算兩次會寫出同一個 ref，UNIQUE(kind, ref) 擋掉第二筆；
// 帳號合併搬進別人的籌碼列（列數變了）就再補一筆差額——對方補過的換算列跟著搬進來，差額只剩還沒換過的那些。
// 🔴 v3 上線後才可以有換算列：v2 的 Worker 把 Σ delta 當籌碼餘額，看到換算列會以為每個人多了 49 倍的籌碼（schema/0017 檔頭）。
function bountyPointsConvert(db, actor, rate, now) {
  return db.prepare(
    'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
    " SELECT 'adjust|' || r, ?, 'adjust', d, r, NULL, ?, 'point' FROM (" +
    "SELECT 'v3points|' || ? || '|' || COALESCE(SUM(CASE WHEN unit='chip' THEN 1 END),0) AS r," +
    " (CAST(? AS INTEGER) - 1) * COALESCE(SUM(CASE WHEN unit='chip' THEN delta END),0)" +
    " - COALESCE(SUM(CASE WHEN kind='adjust' AND substr(ref,1,9)='v3points|' THEN delta END),0) AS d" +
    ' FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=?) WHERE d > 0'
  ).bind(actor, now, actor, rate, actor);
}
// 點數餘額：由帳本現算，不另存一份（避免兩份真相，見 0014）。
async function pointsBalanceOf(db, actor, chips) {
  const b = await db.prepare('SELECT ' + BOUNTY_POINTS_BALANCE_SQL + ' AS n').bind(chips.chipToPoints, actor).first();
  return Number(b && b.n) || 0;
}
// 餘額（點數）與解鎖清單。解鎖清單依 nth 排序。
async function chipStateOf(db, actor, chips) {
  const u = await db.prepare('SELECT scene, nth, cost, created_at FROM garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 WHERE actor=? ORDER BY nth').bind(actor).all();
  return {
    balance: await pointsBalanceOf(db, actor, chips),
    unlocked: (u.results || []).map(r => ({ scene: String(r.scene), nth: Number(r.nth), cost: Number(r.cost), at: Number(r.created_at) })),
  };
}
// 對外只給 {scene, nth, at}；cost 是兌換當下的價格，只放在兌換成功的那一層。
const chipUnlockedView = list => list.map(({ scene, nth, at }) => ({ scene, nth, at }));
// 換到的車款（garage_items，schema/0021），依兌換時間排。對外只給 {item, at}，價格同樣只放在兌換成功的那一層。
async function garageItemsOf(db, actor) {
  const r = await db.prepare('SELECT item, created_at FROM garage_items INDEXED BY sqlite_autoindex_garage_items_1 WHERE actor=? ORDER BY created_at, item').bind(actor).all();
  return (r.results || []).map(x => ({ item: String(x.item), at: Number(x.created_at) }));
}
// 錢包回應裡的兌換品分兩欄（2026-12-09）：items 不放換裝（outfit:），換裝放 outfits，形狀同 items（[{item, at}]）。
// 已上架的 App 對 items 每一筆都檢查格式（只收 train:），多一筆不認得的就整份判壞、換車那條路還會丟例外。
const isOutfitItem = id => id.startsWith('outfit:');
const walletItemsView = list => ({ items: list.filter(x => !isOutfitItem(x.item)), outfits: list.filter(x => isOutfitItem(x.item)) });
// 兌換品的開賣期間（chips.sale，契約 9.3）：回 null＝可以換；不行回 409 的本文 { error:'not_on_sale', from, to } 或 { error:'stamp_required', stamps }。
// 這一項有 needStamps 才讀搭乘紀錄（印章），沒有就只比日期，不多一次 D1 讀取。
async function saleBlockOf(env, actor, chips, id, now) {
  const r = saleRule(id, chips);
  if (!r) return null;
  const have = r.needStamps.length && !r.broken ? (await stampsOf(env, actor, chips)).cars.map(x => x.id) : [];
  const block = saleCheck(id, chips, taipeiDay(now), have);
  if (!block) return null;
  const { why, ...extra } = block;
  return { error: why, ...extra };
}
// 錢包的 passItems 欄（契約 9.5）：用點數換的 7 天島民證這個月換了幾次、最近一次的狀態。只讀 pass_redeems（schema/0030），不查任何外部服務。
// used：台北這個月 state 不是 failed 的列數（失敗退點的不算）；last：最近一次 { at, until, state }。
async function passItemsView(db, actor, chips, day) {
  const month = day.slice(0, 7), out = {};
  const r = await db.prepare('SELECT item, month, state, expires_at, created_at FROM pass_redeems INDEXED BY idx_pass_redeems_actor WHERE actor=? ORDER BY created_at DESC')
    .bind(actor).all();
  const rows = r.results || [];
  for (const id of Object.keys(chips.passItems)) {
    const rule = passItemRule(id, chips);
    if (!rule) continue;
    const mine = rows.filter(x => x.item === id);
    const last = mine[0];
    out[id] = { points: rule.points, days: rule.days, perMonth: rule.perMonth, month,
      used: mine.filter(x => x.month === month && x.state !== 'failed').length,
      // granting（有人拿著租約正在送）對外照契約 9.5 一律寫 pending：客戶端只認 granted／pending／failed。
      last: last ? { at: Number(last.created_at), until: Number(last.expires_at), state: last.state === 'granting' ? 'pending' : String(last.state) } : null };
  }
  return out;
}
// 島民許願（契約 9.4）。票是投給候選：某一期的票數照 wishTally 算（沒選上的留到下一期）。
// 全站票數照候選彙總（idx_wish_votes_cand），自己的照帳號（idx_wish_votes_actor）；都只讀這一期的候選。
async function wishView(db, actor, wr, day) {
  const rt = wishRoundAt(wr, day), cands = rt.round.cands, at = JSON.stringify(cands);
  const all = await db.prepare('SELECT round, cand, SUM(n) AS n FROM wish_votes INDEXED BY idx_wish_votes_cand WHERE cand IN (SELECT value FROM json_each(?)) GROUP BY cand, round').bind(at).all();
  const mine = await db.prepare('SELECT round, cand, SUM(n) AS n FROM wish_votes INDEXED BY idx_wish_votes_actor WHERE actor=? AND cand IN (SELECT value FROM json_each(?)) GROUP BY cand, round').bind(actor, at).all();
  const tAll = wishTally(wr, rt.idx, all.results || []), tMine = wishTally(wr, rt.idx, mine.results || []);
  const list = cands.map(id => ({ id, votes: tAll.get(id) || 0, mine: tMine.get(id) || 0 }));
  return { round: rt.round.id, from: rt.round.from, to: rt.round.to, open: rt.open, votePoints: wr.votePoints, maxVotes: wr.maxVotes,
    cands: list, mine: list.reduce((a, x) => a + x.mine, 0), winner: rt.round.winner, launch: rt.round.launch };
}
// 已上架的 winner（那一期有 winner、台北今天 ≥ launch）：這個人投給它的票（那一期以前、上一次被選上之後）在，就把它寫進 garage_items（cost 0，永久）。
// INSERT OR IGNORE：已經有了（之前送過、或自己換過）就不動。
async function wishLaunchGrant(db, actor, wr, day, now) {
  for (let i = 0; i < wr.rounds.length; i++) {
    const r = wr.rounds[i];
    if (!r.winner || !r.launch || r.launch > day) continue;
    let lastWin = -1;
    for (let j = 0; j < i; j++) if (wr.rounds[j].winner === r.winner) lastWin = j;
    const rounds = wr.rounds.slice(lastWin + 1, i + 1).map(x => x.id);
    await db.prepare(
      "INSERT OR IGNORE INTO garage_items (actor,item,cost,created_at,unit) SELECT ?, ?, 0, ?, 'point'" +
      ' WHERE EXISTS (SELECT 1 FROM wish_votes INDEXED BY idx_wish_votes_actor WHERE actor=? AND cand=? AND round IN (SELECT value FROM json_each(?)))'
    ).bind(actor, r.winner, now, actor, r.winner, JSON.stringify(rounds)).run();
  }
}

// GET /api/chips-me：點數餘額、已解鎖場景、換到的車款、下一座的價格、雲端搭乘次數、今天已得的錄程點數（形狀見 docs/bounty/contract-v3.md）。
// items 是 11-03 加的欄（車款兌換）：舊客端遇到不認得的欄位直接略過。
// 頂層 unit:'point' 是 v3 的記號（新客端據此判斷數字是點數）；其餘欄位名沿用 v2，App 1.7.3 照樣解析得了。
// 身分：Bearer Firebase idToken（走 AUTH_LIMITER），或 actor 查詢參數（走 BOUNTY_LIMITER，這條路徑以前完全不限流）。
// 🔴 兩個都帶時 Bearer 贏、?actor= 被無視（不是「兩個都要對得上」）：驗過的 uid 就是最終身分，不再跟 merged_into——
// 若還跟，別人把這個 uid 當來源合併走之後，本人帶自己的 Bearer 讀到的就是攻擊者的帳。
// 🔴 ?actor= 路徑是錢包讀取，規則同 garage-redeem／cloud-ride（bountyIdentity 'wallet'）：匿名裝置憑 id 讀自己的帳；
// actor 是帳號（uid）、或是併進帳號的裝置，就必須改帶那個帳號的 Bearer——不帶 401 auth_required。
// （bounty-me 的 ?actor= 讀取現在也走同一條：行程史同樣不該讓拿著裝置 id 的任何人讀。）
// 寫入總閘 BOUNTY_WRITES=off 不擋這支（停機期間使用者仍看得到自己的餘額）。總閘開著時順便補 v2 籌碼的換算列
// （bountyPointsConvert，只是記錄、不改餘額）；關著時這支完全唯讀。
async function chipsMe(request, env) {
  const url = new URL(request.url);
  let who = url.searchParams.get('actor') || '';
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (auth) {
    if (await rateLimited(env.AUTH_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
    const uid = await firebaseUid(env, auth[1]);
    if (!uid) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
    who = uid;
  } else if (await rateLimited(env.BOUNTY_LIMITER, request)) {
    return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  }
  if (!isActorId(who)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  try {
    const chips = await bountyChipsRules(env);
    let actor = who;                                     // Bearer 路徑：驗過的 uid 就是最終身分（不 resolveActor）
    if (auth) await bountyEnsureAccount(env, who);       // Bearer 路徑也跑 S0（理由見 bountyMe）
    if (!auth) {                                         // ?actor= 路徑：沒帶 Bearer，所以只有「匿名裝置」讀得到
      const idn = await bountyIdentity(request, env, who, 'wallet');
      if (idn.res) return idn.res;
      actor = idn.who;
    }
    const now = Number(env.BOUNTY_NOW) || Date.now();
    if (!bountyWritesOff(env)) await bountyPointsConvert(env.DELAY_DB, actor, chips.chipToPoints, now).run();
    const st = await chipStateOf(env.DELAY_DB, actor, chips);
    // 雲端搭乘次數只數非模擬器的列（模擬器的搭乘照寫進表、但不算次數、不入帳，見 cloudRide）
    const nRides = await cloudRideCount(env.DELAY_DB, actor);
    // 今天＝台北今天；帳本 trip 列的 day 是「乘車日」（不是判定日），所以這裡數的是乘車日為今天的錄程點數
    // （上線當天 v2 寫的籌碼列照換算計入，與入帳時的每日上限同一個算法，見 bountyCreditTripChips）。
    // 誤點車加成列（ref 'late|…'，契約第 10 節）也吃每日上限，所以也數進來：不數的話畫面上還差幾點、實際上已經領滿。
    const day = taipeiDay(now);
    const got = await env.DELAY_DB.prepare(
      "SELECT COALESCE(SUM(" + BOUNTY_POINTS_OF_ROW + "),0) AS n FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=? AND (kind='trip' OR (kind='adjust' AND substr(ref,1,5)='late|')) AND day=?")
      .bind(chips.chipToPoints, actor, day).first();
    // 島民許願上架（契約 9.4）：投給已上架 winner 的人，讀錢包時把 winner 寫進 items（cost 0）。寫入總閘關著就不送（下次讀再送）。
    const wr = wishRule(chips);
    if (wr && !bountyWritesOff(env)) await wishLaunchGrant(env.DELAY_DB, actor, wr, day, now);
    const { items, outfits } = walletItemsView(await garageItemsOf(env.DELAY_DB, actor));
    // 集章（chips.stamps 沒列＝功能關著，整個欄位不給；舊客端遇到不認得的欄位直接略過）
    const stamps = stampsOn(chips) ? await stampsOf(env, actor, chips) : undefined;
    // 2026-12-08 的三個新欄（契約 9.5）：規則檔沒有那個鍵就不給。
    const sale = chips.sale ? saleView(chips, day, stamps ? stamps.cars.map(x => x.id) : []) : undefined;
    const passItems = chips.passItems ? await passItemsView(env.DELAY_DB, actor, chips, day) : undefined;
    const wish = wr ? await wishView(env.DELAY_DB, actor, wr, day) : undefined;
    return jsonRes({
      unit: 'point',
      balance: st.balance,
      unlocked: chipUnlockedView(st.unlocked),
      items,
      outfits,
      nextCost: priceOfNth(st.unlocked.length + 1, chips),
      // toNextChip 固定 1：v3 每一次雲端搭乘都入帳 cloud.points 點。這個欄位只留給 App 1.7.3（它要求 ≥ 1 的整數，
      // 小於 1 會一直退避重查），新客端讀 points。
      cloud: { rides: nRides, toNextChip: 1, points: chips.cloud.points },
      today: { chips: Number(got && got.n) || 0, cap: chips.dailyChipCap },
      ...(stamps ? { stamps } : {}),
      ...(sale ? { sale } : {}),
      ...(passItems ? { passItems } : {}),
      ...(wish ? { wish } : {}),
    }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'no-store');
  }
}

// POST /api/garage-redeem {actor, scene, requestId}：用點數解鎖一座車庫場景（永久，不綁通行證）。
// 🔴 「扣點數」與「寫解鎖」不能在 JS 端先讀、判斷、再寫：兩個同時抵達的兌換（同一場景，或不同場景）會各自讀到
// 「還沒解鎖、餘額夠」，結果超扣，或兩個場景都拿到「第一座」的價格（第一座 200、之後每座 300，少收一筆 300−200）。
// 所以判斷要在資料庫裡跟寫入同一筆交易做完：
//   ① 一個 D1 batch（單一交易）兩句條件式寫入——
//      (1) 帳本寫一筆負數的 redeem，條件：這座還沒解鎖 AND 目前解鎖數＝nth−1 AND 目前餘額≥價格；
//      (2) 解鎖表寫這一座，條件：剛才那筆 redeem 在 AND 目前解鎖數＝nth−1
//          （(2) 也押解鎖數：同一個 requestId 併發重送時，第二個 batch 不會憑第一個的帳本列再多發一座）。
//   ② batch 之後查帳本 ref 在不在來判斷成敗（不靠 meta.changes）；守衛沒過（被並發請求搶先）就重讀現況再試一次，
//      仍失敗回 409 conflict，由客戶端重讀 chips-me 後讓使用者再按一次。
// 冪等：帳本 ref＝`<解析前的 b.actor>.<requestId>`（理由同 bountySubmit 的 fixedId：解析後的 actor 會因合併而變，
// b.actor 是客戶端自己送的、重送一定相同；'.' 不在兩邊的字元集內，接出來的 ref 才是一對一，別人的 requestId 蓋不掉你的）。
// UNIQUE(kind, ref) 保證同一個 requestId 只扣一次；重送（回應掉了、使用者連點）回與第一次同形狀的成功結果。
// 重送的驗證：帳本列的 id＝`redeem|<場景>|<ref>`，所以重送時能知道「這個 requestId 當初兌換的是哪一座」——
// 場景不同 → 409 conflict（不管另一座是不是剛好已經解鎖）；相同 → 200，cost 是當初扣的價（帳本 delta 的相反數），
// nth／balance／unlocked 讀現況（合併重排過 nth 會變）。
// 身分：兌換是「花」，走 bountyIdentity 'wallet'——匿名裝置憑 installId；帳號、或併進帳號的裝置必須帶該帳號的 Bearer
// （沒帶 401 auth_required、是別人的 403 wrong_account）。
async function garageRedeem(request, env) {
  // API_POST_ALLOWED 的粒度是路徑，其他方法也進得來——收斂成只收 POST（比照 passClaim）
  if (request.method !== 'POST') return jsonRes({ error: 'method' }, 405, 'no-store');
  // 節流與寫入總閘擋在任何 D1 存取之前（比照 bountyClaim）
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || !isActorId(b.actor)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  if (hasGeoKeys(b)) return jsonRes({ error: 'coordinates_not_accepted' }, 400, 'no-store');
  // requestId 必填（不像 bountySubmit 可以省略）：兌換是扣錢的動作，沒有去重鍵，重送一次就多扣一次。
  if (typeof b.requestId !== 'string' || !BOUNTY_REQUEST_ID_RE.test(b.requestId))
    return jsonRes({ error: 'bad_request_id' }, 400, 'no-store');
  let chips;
  try { chips = await bountyChipsRules(env); } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
  const scene = typeof b.scene === 'string' ? b.scene : '';
  if (!chips.scenes.includes(scene)) return jsonRes({ error: 'unknown_scene' }, 400, 'no-store');
  try {
    const db = env.DELAY_DB;
    // 身分（見 bountyIdentity 'wallet'）：兌換是「花」。匿名裝置憑自己的 installId；actor 是帳號、或已經併進帳號，
    // 就必須帶那個帳號的 Bearer——不然任何人只要知道（不是祕密的）uid，或拿到（已併走的）舊裝置 id，就能花別人的籌碼。
    // 擋在第一次讀寫 D1 之前；有帶 Bearer 時先跑 S0。
    const idn = await bountyIdentity(request, env, b.actor, 'wallet');
    if (idn.res) return idn.res;
    const actor = idn.who;
    // 🔴 ref 用「解析前」的 b.actor（理由見函式開頭的冪等說明），不是身分解析後的 actor
    const ref = `${b.actor}.${b.requestId}`;
    const now = Number(env.BOUNTY_NOW) || Date.now();
    // 帳本列的 id＝`redeem|<場景>|<ref>`：把「這個 requestId 當初兌換的是哪一座」記在帳本上（chip_ledger 沒有場景欄）。
    // 重送時據此驗場景——舊版只看「這個 ref 有沒有扣過款」，同一個 requestId 拿去兌換另一座「剛好已經解鎖過」的場景，
    // 會被當成成功回。場景 id 不含 '|'（bounty_rules.json 的 chips.scenes），所以前後綴切得出來。
    const ledgerId = `redeem|${scene}|${ref}`;
    const priorRedeem = async () => db.prepare("SELECT id, delta, unit FROM chip_ledger WHERE kind='redeem' AND ref=?").bind(ref).first();
    // 成功的回應（第一次成功與重送共用同一個出口）：cost 是「當初扣的」（帳本 delta 的相反數；v2 用籌碼扣的換算成點數），
    // nth 讀解鎖表現況（合併重排過的話會與第一次不同），餘額與清單也是現況。
    const done = async (led) => {
      const pre = 'redeem|', suf = '|' + ref, id = String(led.id);
      const firstScene = (id.startsWith(pre) && id.endsWith(suf) && id.length >= pre.length + suf.length)
        ? id.slice(pre.length, id.length - suf.length) : null;
      // 場景對不上（同一個 requestId 被拿去兌換別的場景，或舊格式的帳本列讀不出場景）：不當成功回。
      if (firstScene !== scene) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      const st = await chipStateOf(db, actor, chips);
      const u = st.unlocked.find(x => x.scene === scene);
      // 這個 ref 已經扣過款，但這一座不在解鎖清單（例如帳本列在、解鎖列沒寫進去）：也不當成功回。
      if (!u) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      const cost = -Number(led.delta) * (led.unit === 'chip' ? chips.chipToPoints : 1);
      return jsonRes({ ok: true, scene, nth: u.nth, cost, balance: st.balance, unlocked: chipUnlockedView(st.unlocked) }, 200, 'no-store');
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      let led = await priorRedeem();
      if (led) return await done(led);
      const st = await chipStateOf(db, actor, chips);
      const can = canRedeem(scene, st.unlocked.map(u => u.scene), st.balance, chips);
      if (!can.ok && can.why === 'already') return jsonRes({ error: 'already' }, 409, 'no-store');
      // 開賣期間與要先蓋到的章（chips.sale，契約 9.3）：已經有的優先回 already（期間外換到的永遠保留），再來才是期間、章、點數。
      const block = await saleBlockOf(env, actor, chips, scene, now);
      if (block) return jsonRes(block, 409, 'no-store');
      if (!can.ok) {
        if (can.why === 'not_enough') return jsonRes({ error: 'not_enough', cost: can.cost, balance: st.balance }, 409, 'no-store');
        return jsonRes({ error: 'unknown_scene' }, 400, 'no-store');
      }
      const nth = st.unlocked.length + 1, cost = can.cost;
      // 同一筆交易先補 v2 籌碼的換算列（第一次花點數時一定留下換算記錄；餘額守衛本身不靠它，見 BOUNTY_POINTS_BALANCE_SQL）。
      await db.batch([
        bountyPointsConvert(db, actor, chips.chipToPoints, now),
        db.prepare(
          'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
          " SELECT ?,?,'redeem',?,?,NULL,?,'point'" +
          ' WHERE NOT EXISTS (SELECT 1 FROM garage_unlocks WHERE actor=? AND scene=?)' +
          ' AND (SELECT COUNT(*) FROM garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 WHERE actor=?) = ?' +
          ' AND ' + BOUNTY_POINTS_BALANCE_SQL + ' >= ?'
        ).bind(ledgerId, actor, -cost, ref, now, actor, scene, actor, nth - 1, chips.chipToPoints, actor, cost),
        db.prepare(
          'INSERT OR IGNORE INTO garage_unlocks (actor,scene,nth,cost,created_at,unit)' +
          " SELECT ?,?,?,?,?,'point'" +
          " WHERE EXISTS (SELECT 1 FROM chip_ledger WHERE kind='redeem' AND ref=? AND actor=? AND delta=?)" +
          ' AND (SELECT COUNT(*) FROM garage_unlocks INDEXED BY sqlite_autoindex_garage_unlocks_1 WHERE actor=?) = ?'
        ).bind(actor, scene, nth, cost, now, ref, actor, -cost, actor, nth - 1),
      ]);
      led = await priorRedeem();
      if (led) return await done(led);
      // 守衛沒過：這一輪讀到的現況在寫入前被別的兌換改掉了。下一輪重讀，可能變成 already／not_enough，也可能這次過。
    }
    return jsonRes({ error: 'conflict' }, 409, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'redeem_failed' }, 503, 'no-store');
  }
}

// POST /api/garage-collect {actor, item, requestId}：用點數兌換一款車庫車款（永久，不綁通行證）。
// 跟場景兌換（garageRedeem）同一套做法，差在三處：
//   ・價格是規則檔 chips.items 那一款的固定價（itemPrice），不看第幾款，也不吃場景的「第幾座」。
//   ・換到的車款寫進 garage_items（schema/0021），不寫進 garage_unlocks：那張表的列數就是場景的「第幾座」。
//   ・chips.items 沒列價格的兌換品回 400 unknown_item：上線開關就是規則檔，沒開放的車款伺服器不收。
// 判斷與寫入同一筆交易（理由同 garageRedeem）：一個 D1 batch 兩句條件式寫入——
//   (1) 帳本寫一筆負數的 redeem，條件：這款還沒換過 AND 目前餘額≥價格；
//   (2) garage_items 寫這一款，條件：(1) 那一列在（用帳本 id 指名，id 裡有兌換品）。
//   🔴 (2) 要用 id 指名，不能只比 ref 與金額：同一個 requestId 併發拿去換「同價的另一款」時，第二個 batch 的 (1) 被
//   UNIQUE(kind, ref) 擋掉，只比 ref 與金額的話 (2) 會憑第一款的帳本列白送第二款。場景那支靠「解鎖數＝nth−1」擋這一種，車款沒有數量可押。
// batch 之後查帳本 ref 在不在來判斷成敗；守衛沒過就重讀現況再試一次，仍失敗回 409 conflict。
// 冪等：帳本 ref＝`<解析前的 b.actor>.<requestId>`、id＝`item|<兌換品>|<ref>`（理由同 garageRedeem）。重送：兌換品相同回 200，
// cost 是當初扣的（帳本 delta 的相反數）；不同回 409 conflict。requestId 跟場景兌換共用同一個 (kind='redeem', ref)：
// 拿兌換場景用過的 requestId 來換車（或反過來），讀到的帳本 id 對不上，一樣回 409 conflict。
// 身分：bountyIdentity 'wallet'（同 garageRedeem）。
async function garageCollect(request, env) {
  // API_POST_ALLOWED 的粒度是路徑，其他方法也進得來——收斂成只收 POST（比照 garageRedeem）
  if (request.method !== 'POST') return jsonRes({ error: 'method' }, 405, 'no-store');
  // 節流與寫入總閘擋在任何 D1 存取之前（比照 garageRedeem）
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || !isActorId(b.actor)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  if (hasGeoKeys(b)) return jsonRes({ error: 'coordinates_not_accepted' }, 400, 'no-store');
  // requestId 必填：兌換是扣錢的動作（理由同 garageRedeem）
  if (typeof b.requestId !== 'string' || !BOUNTY_REQUEST_ID_RE.test(b.requestId))
    return jsonRes({ error: 'bad_request_id' }, 400, 'no-store');
  let chips;
  try { chips = await bountyChipsRules(env); } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
  const item = typeof b.item === 'string' ? b.item : '';
  if (itemPrice(item, chips) == null) return jsonRes({ error: 'unknown_item' }, 400, 'no-store');
  try {
    const db = env.DELAY_DB;
    // 身分：兌換是「花」（理由見 garageRedeem），擋在第一次讀寫 D1 之前；有帶 Bearer 時先跑 S0。
    const idn = await bountyIdentity(request, env, b.actor, 'wallet');
    if (idn.res) return idn.res;
    const actor = idn.who;
    // 🔴 ref 用「解析前」的 b.actor（理由見 garageRedeem 的冪等說明）
    const ref = `${b.actor}.${b.requestId}`;
    const now = Number(env.BOUNTY_NOW) || Date.now();
    const ledgerId = `item|${item}|${ref}`;
    const priorRedeem = async () => db.prepare("SELECT id, delta, unit FROM chip_ledger WHERE kind='redeem' AND ref=?").bind(ref).first();
    // 成功的回應（第一次成功與重送共用）：cost 是當初扣的，餘額與清單是現況。
    const done = async (led) => {
      // 帳本 id 對不上：這個 requestId 換的是別款、或是拿去換了場景。不當成功回。
      if (String(led.id) !== ledgerId) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      const all = await garageItemsOf(db, actor);
      // 扣過款、這款卻不在清單（帳本列在、車款列沒寫進去）：也不當成功回。
      if (!all.some(x => x.item === item)) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      const balance = await pointsBalanceOf(db, actor, chips);
      return jsonRes({ ok: true, item, cost: -Number(led.delta), balance, ...walletItemsView(all) }, 200, 'no-store');
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      let led = await priorRedeem();
      if (led) return await done(led);
      const owned = (await garageItemsOf(db, actor)).map(x => x.item);
      const balance = await pointsBalanceOf(db, actor, chips);
      const can = canCollect(item, owned, balance, chips);
      if (!can.ok && can.why === 'already') return jsonRes({ error: 'already' }, 409, 'no-store');
      // 開賣期間與要先蓋到的章（同 garageRedeem）
      const block = await saleBlockOf(env, actor, chips, item, now);
      if (block) return jsonRes(block, 409, 'no-store');
      if (!can.ok) {
        if (can.why === 'not_enough') return jsonRes({ error: 'not_enough', cost: can.cost, balance }, 409, 'no-store');
        return jsonRes({ error: 'unknown_item' }, 400, 'no-store');
      }
      const cost = can.cost;
      // 同一筆交易先補 v2 籌碼的換算列（同 garageRedeem）。
      await db.batch([
        bountyPointsConvert(db, actor, chips.chipToPoints, now),
        db.prepare(
          'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
          " SELECT ?,?,'redeem',?,?,NULL,?,'point'" +
          ' WHERE NOT EXISTS (SELECT 1 FROM garage_items WHERE actor=? AND item=?)' +
          ' AND ' + BOUNTY_POINTS_BALANCE_SQL + ' >= ?'
        ).bind(ledgerId, actor, -cost, ref, now, actor, item, chips.chipToPoints, actor, cost),
        db.prepare(
          'INSERT OR IGNORE INTO garage_items (actor,item,cost,created_at,unit)' +
          " SELECT ?,?,?,?,'point'" +
          " WHERE EXISTS (SELECT 1 FROM chip_ledger WHERE id=? AND kind='redeem' AND ref=? AND actor=? AND delta=?)"
        ).bind(actor, item, cost, now, ledgerId, ref, actor, -cost),
      ]);
      led = await priorRedeem();
      if (led) return await done(led);
      // 守衛沒過：這一輪讀到的現況在寫入前被別的兌換改掉了。下一輪重讀，可能變成 already／not_enough，也可能這次過。
    }
    return jsonRes({ error: 'conflict' }, 409, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'collect_failed' }, 503, 'no-store');
  }
}

// ── 搭乘集章（2026-11-19 定案）──────────────────────────────────────────────
// 判定合格的每一趟記一列 ride_log（schema/0027）；chips-me 照規則檔 chips.stamps 換算成章（scripts/bounty_chips_core.mjs 的 stampsView），
// 一組蓋滿而且那組有獎勵（reward 'pick'）的，POST /api/stamp-claim 從 chips.items 現在開賣的車款自選一款，不扣點數。
// 規格：native 主樹 build/ride-stamps-1119/搭乘集章-提案.html；契約：docs/bounty/contract-v3.md 3.0.1 節。
// 🔴 這一區同樣不讀任何通行證欄位：章與獎勵車全員一樣。

// 台鐵車種名（data/tra_schedule.json 的 carName）：先看那一天那一班，那一天不在檔內（檔一次 14 天、隨版部署）就退回同車次任一天的。
// 4 MB 的檔只在第一次用到時讀，整理成兩張對照表後丟掉原檔（不放進 cloudRideAssetMem：那裡留的是整份 JSON）。讀不到就丟例外，由呼叫端決定。
let traCarMem = null;
async function traCarOf(env, day, no) {
  if (!traCarMem) {
    const r = await env.ASSETS.fetch(new Request('https://railisland.tw/data/tra_schedule.json'));
    if (!r.ok) throw new Error('tra_schedule unavailable: ' + r.status);
    const S = await r.json();
    const trains = (S && S.trains) || [];
    const byDay = new Map(), byNo = new Map();
    for (const [d, idxs] of Object.entries((S && S.dates) || {})) {
      for (const i of Array.isArray(idxs) ? idxs : []) {
        const t = trains[i];
        if (t && t.train != null && t.carName) byDay.set(d + '|' + t.train, String(t.carName));
      }
    }
    for (const t of trains) if (t && t.train != null && t.carName) byNo.set(String(t.train), String(t.carName));
    traCarMem = { byDay, byNo };
  }
  return traCarMem.byDay.get(day + '|' + no) || traCarMem.byNo.get(no) || '';
}

// 記一趟（bountyCreditTripChips 算出這趟有點數之後呼叫）。身分、租約、樣本還在，跟錄程入帳那一句同一套守衛、在同一句裡當場看。
// 每班車多一個子請求（verify_bounty_cron2.mjs 的 K4／M1 手算）；不在判定這一端讀班表：4 MB 的班表檔一發讀一次會讓第一班車比其他班貴，
// 子請求份額（verify_bounty_hardening.mjs 的 N1g）就不再是「每班一樣貴」。台鐵的車種名由讀錢包的那一端補（stampsOf，car 是空字串的列）。
// 🔴 寫入失敗（表沒套）只記 log、不往外丟：點數入帳不能因為集章出錯而卡住。
// lines：這一趟 ok 的線（逗號分隔，schema/0029，路線章用）。同一班車後半段隔天才判（補差額那一發）時線可能變多：
// 已有這一列就在線變多（字串變長）時換成新的一份——兩發算的都是「這一發＋前次」合起來的 ok 線，後一發只會是前一發的超集合。
// 🔴 upsert 的 SELECT 要有 WHERE（SQLite 對 INSERT … SELECT … ON CONFLICT 的語法限制），所以留著 WHERE 1=1。
// late（2026-12-10，schema/0032）：這一趟是誤點車時，回報時看到的官方誤點最大值（分鐘），不是誤點車是 0（見 bountyLateOf）。誤點救援章讀它。
// 已有這一列時取大的：後半段隔天才判那一發可能才看到誤點（線變多與誤點變大各自換，互不影響）。
async function bountyLogRide(env, trip, who, now, fence, lines = '', late = 0) {
  try {
    const sys = String((trip && trip.sys) || ''), no = String((trip && trip.trainNo) || ''), day = String((trip && trip.tripDate) || '');
    if (!sys || !no || !day) return;
    const lateMin = Number.isInteger(late) && late > 0 ? late : 0;
    await env.DELAY_DB.prepare(
      'INSERT INTO ride_log (actor,trip_date,train_no,sys,car,created_at,lines,late)' +
      ' SELECT w, ?, ?, ?, ?, ?, ?, ? FROM (SELECT ' + BOUNTY_WHO_SQL + ' AS w) WHERE 1=1' + BOUNTY_VERIFY_HELD + BOUNTY_VERIFY_PENDING +
      ' ON CONFLICT(actor,trip_date,train_no,sys) DO UPDATE SET' +
      ' lines=CASE WHEN length(excluded.lines) > length(ride_log.lines) THEN excluded.lines ELSE ride_log.lines END,' +
      ' late=MAX(ride_log.late, excluded.late)' +
      ' WHERE length(excluded.lines) > length(ride_log.lines) OR excluded.late > ride_log.late'
    ).bind(day, no, sys, '', now, String(lines || ''), lateMin, who, who, BOUNTY_VERIFY_LEASE_KEY, fence.lease, fence.ids, fence.n).run();
  } catch (e) {
    console.error(`[cron bounty 驗證] 搭乘紀錄寫入失敗：${e && e.message}`);
  }
}

// 領過獎勵的組：帳本 kind 'redeem'、id 'stampset|<組>|<兌換品>|<ref>'（delta 0）。合併帳號時帳本整批改名，所以跟著帳號走。
const STAMP_SET_PREFIX = 'stampset|';
async function stampClaimedOf(db, actor) {
  const r = await db.prepare(
    "SELECT id FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=? AND kind='redeem' AND substr(id, 1, ?) = ?"
  ).bind(actor, STAMP_SET_PREFIX.length, STAMP_SET_PREFIX).all();
  return [...new Set((r.results || []).map(x => String(x.id).split('|')[1]).filter(Boolean))].sort();
}
// 錢包的 stamps 欄：{ cars: [{ id, n, first: { day, train } }], claimed: [組 id] }。
// 台鐵的列 car 還是空字串（判定那一端不讀班表，見 bountyLogRide）就在這裡查班表補上：寫入總閘開著才寫回（之後不用再查），
// 關著只在這一次回應裡用。查不到這個車次寫 '-'（不再每次重查；'-' 不會命中任何章）。班表讀不到就照空字串算（這一次蓋不到台鐵的章），不擋錢包。
const RIDE_CAR_UNKNOWN = '-';
async function stampsOf(env, actor, chips) {
  const db = env.DELAY_DB;
  const r = await db.prepare(
    'SELECT trip_date, train_no, sys, car, lines, late FROM ride_log INDEXED BY sqlite_autoindex_ride_log_1 WHERE actor=? ORDER BY trip_date, train_no'
  ).bind(actor).all();
  const rows = r.results || [];
  const todo = rows.filter(x => x.sys === 'tra_sched' && !x.car);
  if (todo.length) {
    try {
      for (const x of todo) x.car = (await traCarOf(env, String(x.trip_date), String(x.train_no))) || RIDE_CAR_UNKNOWN;
      if (!bountyWritesOff(env)) {
        await db.prepare(
          "UPDATE ride_log INDEXED BY sqlite_autoindex_ride_log_1 SET car = json_extract(j.value, '$[3]')" +
          " FROM json_each(?) j WHERE ride_log.actor=? AND ride_log.trip_date=json_extract(j.value, '$[0]')" +
          " AND ride_log.train_no=json_extract(j.value, '$[1]') AND ride_log.sys=json_extract(j.value, '$[2]') AND ride_log.car=''"
        ).bind(JSON.stringify(todo.map(x => [x.trip_date, x.train_no, x.sys, x.car])), actor).run();
      }
    } catch (e) {
      console.error(`[chips-me] 集章補車種名失敗：${e && e.message}`);
    }
  }
  return { cars: stampsView(rows, chips), claimed: await stampClaimedOf(db, actor) };
}

// POST /api/stamp-claim {actor, set, item, requestId}：一組章蓋滿，從 chips.items 開賣中的車款自選一款（不扣點數，永久）。
// 跟 garageCollect 同一套做法（判斷與寫入同一筆交易、ref 冪等、身分 'wallet'），差在：
//   ・不看餘額，看「這組蓋滿了沒、領過沒」（canClaimSet）。蓋滿在 JS 端先判：章只會變多（刪帳號、合併以外），先判再寫沒有窗口可鑽。
//   ・帳本列 delta 0、id 'stampset|<組>|<兌換品>|<ref>'：「這組領過沒」在寫入那一句裡當場看（同一個身分有任何一列這個前綴＝領過），
//     兩個同時抵達的請求（同一組、不同車）只有一個寫得進去。
//   ・garage_items 那一列 cost 0：合併帳號時兩邊都有同一款，退的是 0 點。
// 錯誤碼：unknown_set（沒有這組）／no_reward（這組只蓋章）／incomplete（還沒蓋滿）／claimed（領過了）／unknown_item（不是開賣中的車款）／already（已經有這款）。
async function stampClaim(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method' }, 405, 'no-store');
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || !isActorId(b.actor)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  if (hasGeoKeys(b)) return jsonRes({ error: 'coordinates_not_accepted' }, 400, 'no-store');
  if (typeof b.requestId !== 'string' || !BOUNTY_REQUEST_ID_RE.test(b.requestId))
    return jsonRes({ error: 'bad_request_id' }, 400, 'no-store');
  let chips;
  try { chips = await bountyChipsRules(env); } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
  const set = typeof b.set === 'string' ? b.set : '';
  let item = typeof b.item === 'string' ? b.item : '';
  const setRule = STAMP_ID_RE.test(set) && stampsOn(chips) ? chips.stamps.sets.find(s => s && s.id === set) : null;
  if (!setRule) return jsonRes({ error: 'unknown_set' }, 400, 'no-store');
  // reward 'give'（2026-12-08，路線章 branch5 送 CK101）：送的是組裡寫死的那一款，不必在 chips.items（點數買不到）；沒帶 item 就用它，帶了別款 400。
  if (setRule.reward === 'give') {
    const give = typeof setRule.item === 'string' && TRAIN_ITEM_ID_RE.test(setRule.item) ? setRule.item : '';
    if (!give || (item && item !== give)) return jsonRes({ error: 'unknown_item' }, 400, 'no-store');
    item = give;
    // pick：只能挑車款（train:）；換裝（outfit:）有列價格也不給挑
  } else if (!TRAIN_ITEM_ID_RE.test(item) || itemPrice(item, chips) == null) return jsonRes({ error: 'unknown_item' }, 400, 'no-store');
  try {
    const db = env.DELAY_DB;
    const idn = await bountyIdentity(request, env, b.actor, 'wallet');
    if (idn.res) return idn.res;
    const actor = idn.who;
    const ref = `${b.actor}.${b.requestId}`;          // 解析前的 b.actor（理由見 garageRedeem 的冪等說明）
    const now = Number(env.BOUNTY_NOW) || Date.now();
    const ledgerId = `${STAMP_SET_PREFIX}${set}|${item}|${ref}`;
    const setPrefix = `${STAMP_SET_PREFIX}${set}|`;
    const priorRedeem = async () => db.prepare("SELECT id FROM chip_ledger WHERE kind='redeem' AND ref=?").bind(ref).first();
    const done = async (led) => {
      if (String(led.id) !== ledgerId) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      const all = await garageItemsOf(db, actor);
      if (!all.some(x => x.item === item)) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      return jsonRes({ ok: true, set, item, ...walletItemsView(all), stamps: await stampsOf(env, actor, chips) }, 200, 'no-store');
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      let led = await priorRedeem();
      if (led) return await done(led);
      const view = await stampsOf(env, actor, chips);
      const owned = (await garageItemsOf(db, actor)).map(x => x.item);
      // today：pick 的組只能挑開賣期間內、章也夠的車（chips.sale，9.3）；give 的組不看開賣期間（送的是限定款）。
      const can = canClaimSet(set, item, view.cars, view.claimed, owned, chips, taipeiDay(now));
      if (!can.ok) {
        const st = can.why === 'unknown_set' || can.why === 'no_reward' || can.why === 'unknown_item' ? 400 : 409;
        const { ok: _ok, why, ...extra } = can;
        return jsonRes({ error: why, ...extra }, st, 'no-store');
      }
      await db.batch([
        db.prepare(
          'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
          " SELECT ?,?,'redeem',0,?,NULL,?,'point'" +
          ' WHERE NOT EXISTS (SELECT 1 FROM garage_items WHERE actor=? AND item=?)' +
          " AND NOT EXISTS (SELECT 1 FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=? AND kind='redeem' AND substr(id, 1, ?) = ?)"
        ).bind(ledgerId, actor, ref, now, actor, item, actor, setPrefix.length, setPrefix),
        db.prepare(
          'INSERT OR IGNORE INTO garage_items (actor,item,cost,created_at,unit)' +
          " SELECT ?,?,0,?,'point'" +
          " WHERE EXISTS (SELECT 1 FROM chip_ledger WHERE id=? AND kind='redeem' AND ref=? AND actor=?)"
        ).bind(actor, item, now, ledgerId, ref, actor),
      ]);
      led = await priorRedeem();
      if (led) return await done(led);
    }
    return jsonRes({ error: 'conflict' }, 409, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'claim_failed' }, 503, 'no-store');
  }
}

// ── 島民許願 POST /api/wish-vote（2026-12-08，契約 9.4）────────────────────────
// {round, cand, votes, requestId}，一定要帶 Bearer（投票的是帳號，body 不收 actor）。扣 votes × votePoints 點、記一列 wish_votes（schema/0030）。
// 跟 garageCollect 同一套做法：判斷與寫入同一筆交易（一個 D1 batch 兩句條件式寫入——帳本那句押餘額、記票那句押帳本那一列在），
// 冪等鍵 ref＝'<uid>.<requestId>'（跟兌換共用 (kind='redeem', ref)），帳本 id＝'wish|<期>|<候選>|<ref>'。
// 重送：同一期同一候選同一票數回 200（不重扣）；用過的 requestId 拿去投別的、或兌換用過的 → 409 conflict。重送先於期間檢查：截止後重送照樣回 200。
// 投票期間只看規則檔那一期的 from／to（台北日期含頭含尾），而且只收「目前那一期」（wishRoundAt）；那一期補了 winner 就一律截止（wishRoundAt 的 open）。
async function wishVote(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method' }, 405, 'no-store');
  if (await rateLimited(env.AUTH_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!auth) return jsonRes({ error: 'auth_required' }, 401, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || typeof b !== 'object') return jsonRes({ error: 'bad_json' }, 400, 'no-store');
  if (hasGeoKeys(b)) return jsonRes({ error: 'coordinates_not_accepted' }, 400, 'no-store');
  if (typeof b.requestId !== 'string' || !BOUNTY_REQUEST_ID_RE.test(b.requestId)) return jsonRes({ error: 'bad_request_id' }, 400, 'no-store');
  let chips;
  try { chips = await bountyChipsRules(env); } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
  const wr = wishRule(chips);
  if (!wr) return jsonRes({ error: 'wish_closed', from: null, to: null }, 409, 'no-store');
  const round = typeof b.round === 'string' && WISH_ROUND_ID_RE.test(b.round) ? wr.rounds.find(r => r.id === b.round) : null;
  const cand = typeof b.cand === 'string' && WISH_CAND_ID_RE.test(b.cand) ? b.cand : '';
  if (!round || !round.cands.includes(cand)) return jsonRes({ error: 'unknown_cand' }, 400, 'no-store');
  const votes = b.votes;
  if (!Number.isInteger(votes) || votes < 1 || votes > wr.maxVotes) return jsonRes({ error: 'bad_votes' }, 400, 'no-store');
  // 驗 Bearer 放在形狀檢查之後：形狀不對的請求不必打 Firebase。
  const uid = await firebaseUid(env, auth[1]);
  if (!uid) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
  try {
    const db = env.DELAY_DB;
    await bountyEnsureAccount(env, uid);
    const now = Number(env.BOUNTY_NOW) || Date.now(), day = taipeiDay(now);
    const ref = `${uid}.${b.requestId}`, ledgerId = `wish|${round.id}|${cand}|${ref}`, cost = votes * wr.votePoints;
    const priorRedeem = async () => db.prepare("SELECT id, delta FROM chip_ledger WHERE kind='redeem' AND ref=?").bind(ref).first();
    const done = async (led) => {
      if (String(led.id) !== ledgerId) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      const v = await db.prepare('SELECT n FROM wish_votes WHERE ref=? AND actor=?').bind(ref, uid).first();
      if (!v || Number(v.n) !== votes) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      await wishLaunchGrant(db, uid, wr, day, now);
      return jsonRes({ ok: true, round: round.id, cand, votes, cost: -Number(led.delta), balance: await pointsBalanceOf(db, uid, chips),
        wish: await wishView(db, uid, wr, day) }, 200, 'no-store');
    };
    let led = await priorRedeem();
    if (led) return await done(led);
    const rt = wishRoundAt(wr, day);
    if (!rt.open || rt.round.id !== round.id) return jsonRes({ error: 'wish_closed', from: round.from, to: round.to }, 409, 'no-store');
    for (let attempt = 0; attempt < 2; attempt++) {
      const balance = await pointsBalanceOf(db, uid, chips);
      if (balance < cost) return jsonRes({ error: 'not_enough', cost, balance }, 409, 'no-store');
      await db.batch([
        bountyPointsConvert(db, uid, chips.chipToPoints, now),
        db.prepare(
          'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
          " SELECT ?,?,'redeem',?,?,?,?,'point' WHERE " + BOUNTY_POINTS_BALANCE_SQL + ' >= ?'
        ).bind(ledgerId, uid, -cost, ref, day, now, chips.chipToPoints, uid, cost),
        db.prepare(
          'INSERT OR IGNORE INTO wish_votes (ref,actor,round,cand,n,created_at)' +
          " SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM chip_ledger WHERE id=? AND kind='redeem' AND ref=? AND actor=? AND delta=?)"
        ).bind(ref, uid, round.id, cand, votes, now, ledgerId, ref, uid, -cost),
      ]);
      led = await priorRedeem();
      if (led) return await done(led);
      // 守衛沒過：餘額在讀與寫之間被別的兌換花掉。下一輪重讀，可能變成 not_enough，也可能這次過。
    }
    return jsonRes({ error: 'conflict' }, 409, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'vote_failed' }, 503, 'no-store');
  }
}

// ── 路段懸賞 v2：雲端搭乘 POST /api/cloud-ride─────────────────────────────────────
// 給海外或不能搭車的人的慢路：App 在前景跟同一班真實列車連續 chips.cloud.minSec 秒算 1 次、每個營運日最多 1 次、
// 每次入帳 chips.cloud.points 點（v3；v2 是 3 次換 1 個籌碼）。不需要定位權限，伺服器驗的是「這班車那天有沒有開、那個時間點它有沒有可能在跑」；
// sec 由客戶端回報，控管靠的是價值上限（每天最多 1 次、一次 20 點，不到錄程一天上限的二十分之一）
// 加上限流與寫入總閘。
// 🔴 這一區同樣不讀任何通行證欄位：請求裡帶了也只是被無視。
//
// trainKey 格式（客戶端與伺服器共讀這一個定義）：
//   台鐵／高鐵／林鐵  `<sysId>|<車次>`            tra_sched|123、thsr_sched|0108（高鐵 4 碼補零，原樣比對）、afr_sched|1
//   捷運／輕軌        `<sysId>|<線 id>|<車輛識別>`  沒有逐車次班表可驗，車輛識別只是不透明字串（1–64 字，不含 | 與控制字元）
// 捷運的 sysId 全集是 index.html SYS_DEFS 裡 mode:'freq' 的系統（高雄輕軌併在 krtc 底下）；新增捷運系統時這裡要一起加，
// scripts/verify_bounty_cloud.mjs 有一條會拿 SYS_DEFS 對這份名單，漂移會紅。
const CLOUD_RIDE_METRO_SYS = new Set(['mrt', 'tymc', 'ntdlrt', 'ntalrt', 'sanying', 'krtc', 'tmrt']);
const CLOUD_RIDE_SCHED_SYS = new Set(['tra_sched', 'thsr_sched', 'afr_sched']);
const CLOUD_RIDE_WINDOW_SLACK_SEC = 30 * 60;      // 首站發車前、末站到站後各寬限 30 分鐘（誤點、班表與實際的落差）
const CLOUD_RIDE_FUTURE_SLACK_MS = 60 * 1000;     // 搭乘結束時間最多比伺服器時鐘晚 60 秒（手機時鐘誤差）
const CLOUD_RIDE_MAX_SEC = 86400;                 // 單次前景連續時間的上限：超過一整天的必然是壞資料
const CLOUD_RIDE_NO_RE = /^[0-9A-Za-z]{1,8}$/;    // 車次字元集同 bountySubmit 的 trainNo
const CLOUD_RIDE_VEHICLE_RE = /^[^|\u0000-\u001f\u007f]{1,64}$/u;
const CLOUD_RIDE_KEY_MAX = 96;

// 班表資產（ASSETS 綁定，模組層級快取）。讀不到就丟例外，由呼叫端回 503 not_ready——fail-closed，
// 與 bountySubmit 的題庫同一個慣例：寧可讓客戶端留在佇列重試，也不收無法驗證的搭乘。
const cloudRideAssetMem = {};
async function cloudRideAsset(env, file) {
  if (cloudRideAssetMem[file]) return cloudRideAssetMem[file];
  const r = await env.ASSETS.fetch(new Request('https://railisland.tw/data/' + file));
  if (!r.ok) throw new Error('cloud ride asset unavailable: ' + file + ' ' + r.status);
  return (cloudRideAssetMem[file] = await r.json());
}

// startedAt（epoch 毫秒）落在營運日 day 的「台北 00:00＋首站秒−寬限」到「＋末站秒＋寬限」之間。
// 班表秒數是距營運日台北 00:00 的秒，跨午夜的班次會超過 86400，所以窗是從營運日起算、不是從 startedAt 那天起算。
function cloudRideInWindow(day, startedAt, firstSec, lastSec) {
  if (firstSec == null || lastSec == null) return false;          // Number(null)＝0 會讓窗變成半夜 23:30 起，必須先擋
  const a = Number(firstSec), z = Number(lastSec);
  if (!Number.isFinite(a) || !Number.isFinite(z)) return false;
  const t0 = Date.parse(day + 'T00:00:00Z') - 8 * 3600e3;
  return startedAt >= t0 + (a - CLOUD_RIDE_WINDOW_SLACK_SEC) * 1000 && startedAt <= t0 + (z + CLOUD_RIDE_WINDOW_SLACK_SEC) * 1000;
}

// 高鐵：逐日班表在 D1（kv_blobs 的 thsr_sched，見 ingestThsrSchedule）。該日在 blob 裡＝嚴格驗（車次在那天開行＋時間窗）；
// 該日不在（cron 停更、blob 缺、讀取失敗）＝降級成 data/thsr_schedule_dense.json（單日快照）「只驗車次存在」，
// 與前端 /api/thsr-schedule 失敗時退回靜態檔是同一個退路。降級時週末加開車會被誤擋（快照那天沒有它）——這是刻意接受的代價。
async function cloudRideThsrOk(env, no, day, startedAt) {
  const dayKey = day.replace(/-/g, '');
  let rs = null;
  try {
    const has = await env.DELAY_DB.prepare("SELECT json_type(v, '$.days.' || ?) AS t FROM kv_blobs WHERE k = ?")
      .bind(dayKey, THSR_SCHED_BLOB_KEY).first();
    if (has && has.t === 'object') {
      rs = await env.DELAY_DB.prepare(
        "SELECT json_extract(t.value, '$.stops[0].arrSec') AS a, json_extract(t.value, '$.stops[#-1].depSec') AS z" +
        " FROM kv_blobs, json_each(kv_blobs.v, '$.days.' || ? || '.trains') AS t" +
        " WHERE kv_blobs.k = ? AND json_extract(t.value, '$.train') = ?"
      ).bind(dayKey, THSR_SCHED_BLOB_KEY, no).all();
    }
  } catch (e) { rs = null; }
  if (rs) return (rs.results || []).some(r => cloudRideInWindow(day, startedAt, r.a, r.z));
  const S = await cloudRideAsset(env, 'thsr_schedule_dense.json');
  return ((S && S.trains) || []).some(t => t && String(t.train) === no);
}

// trainKey 過不過（格式＋這班車那天開行＋時間點合理）。丟例外＝班表資產讀不到。
async function cloudRideTrainOk(env, trainKey, day, startedAt) {
  const key = String(trainKey);
  if (key.length > CLOUD_RIDE_KEY_MAX) return false;
  const p = key.split('|');
  const sys = p[0];
  if (CLOUD_RIDE_METRO_SYS.has(sys)) {
    // 捷運／輕軌沒有逐車次班表（班距制），驗不了「這班車」，只驗格式與時間點落在營運時段（05:00–次日 01:30）。
    if (p.length !== 3 || !BOUNTY_LINE_ID_RE.test(p[1]) || !CLOUD_RIDE_VEHICLE_RE.test(p[2])) return false;
    const off = startedAt - (Date.parse(day + 'T00:00:00Z') - 8 * 3600e3);
    return off >= 5 * 3600e3 && off <= 25.5 * 3600e3;
  }
  if (!CLOUD_RIDE_SCHED_SYS.has(sys) || p.length !== 2 || !CLOUD_RIDE_NO_RE.test(p[1])) return false;
  const no = p[1];
  if (sys === 'thsr_sched') return cloudRideThsrOk(env, no, day, startedAt);
  if (sys === 'tra_sched') {
    // data/tra_widget_schedule.json：dates[日期]＝該日開行的 trains 索引；trains[i]＝[車次, 車種, [[站索引, 秒, 停站秒, 旗標],…]]。
    // 車次在 trains 裡會重複（不同日的版本），所以一定要走 dates[day] 的索引，不能直接在 trains 找車次。
    const S = await cloudRideAsset(env, 'tra_widget_schedule.json');
    const trains = (S && S.trains) || [];
    const idxs = S && S.dates && S.dates[day];
    if (Array.isArray(idxs)) {
      return idxs.some(i => {
        const t = trains[i];
        const st = t && t[2];
        return !!t && String(t[0]) === no && Array.isArray(st) && st.length >= 2 &&
          cloudRideInWindow(day, startedAt, st[0][1], st[st.length - 1][1]);
      });
    }
    // 降級：班表檔過期（那一天不在檔內）——只驗這個車次在檔內任一天存在。過期是常態會發生的事（檔一次 14 天、隨版部署），
    // 不降級的話，檔一過期整條雲端搭乘就對台鐵全部 400。
    return trains.some(t => t && String(t[0]) === no);
  }
  // afr_sched：定期班表，同一份表內每天相同，所以只看車次與時間窗；換表的日子由 schedulePeriodOn 挑那一天的表。
  const S = schedulePeriodOn(await cloudRideAsset(env, 'afr_schedule_dense.json'), day);
  return ((S && S.trains) || []).some(t => t && String(t.train) === no && Array.isArray(t.stops) && t.stops.length >= 2 &&
    cloudRideInWindow(day, startedAt, t.stops[0].arrSec, t.stops[t.stops.length - 1].depSec));
}

// 這個 actor 算次數的雲端搭乘（模擬器不算）。chipsMe 與 cloudRide 共用這一句，兩邊才會永遠同一個數字。
async function cloudRideCount(db, actor) {
  const r = await db.prepare('SELECT COUNT(*) AS n FROM cloud_rides INDEXED BY sqlite_autoindex_cloud_rides_1 WHERE actor=? AND simulator=0').bind(actor).first();
  return Number(r && r.n) || 0;
}

// POST /api/cloud-ride {actor, day, trainKey, startedAt, sec, requestId, client}
// day 是「台北今天」或「台北昨天」（營運日）；startedAt 是前景連續跟車開始的 epoch 毫秒；sec 是連續秒數。
// 200 {ok:true, day, rides, toNextChip, chipAwarded, points}：rides＝這個人算次數的總次數（不含模擬器）、
// points＝這一次搭乘入帳幾點（模擬器 0）、chipAwarded＝points > 0、toNextChip 固定 1（只留給 App 1.7.3，見 chipsMe）。
// v3 入帳：一次 chips.cloud.points 點。搭乘列與入帳列在同一個 batch（同一筆交易）寫，入帳那一句的條件是
// 「(actor, day) 那一格是這個 requestId、而且不是模擬器」：兩個同時抵達的不同請求只有搶到那一格的那個入帳；
// 入帳列的 ref＝`<解析前的 b.actor>.<requestId>`（理由同 garageRedeem），同一個 requestId 併發重送只入一次。
// 🔴 v2 的「3 次換 1 顆」不延續：上線前已經搭了、還沒湊滿 3 次的零頭不補發（至多 2 次，見 docs/bounty/contract-v3.md）；
// v2 搭乘寫進去、補籌碼之前失敗的那幾筆，重送也不再補（v3 搭乘與入帳同一筆交易，不會有這種半套的狀態）。
// 錯誤碼：400 bad_json／bad_actor／coordinates_not_accepted／app_only／bad_request_id／bad_day／bad_time／bad_sec／too_short／unknown_train；
// 401 unauthorized（Bearer 驗不過）／auth_required（這個 actor 是帳號或併進了帳號，卻沒帶 Bearer）；403 wrong_account（帶的是別人的 Bearer）；
// 405 method；409 already_today（這個營運日已經有一筆）、conflict（同一個 requestId 拿去送了別的營運日）；
// 429 rate_limited；503 bounty_paused／not_ready／cloud_ride_failed。
// 身分：雲端搭乘會發點數（可以花），走 bountyIdentity 'wallet'，規則同 garage-redeem。
// 冪等：requestId 存在 cloud_rides.request_id，同一個 actor 同一個 requestId 重送回與第一次相同的成功回應（什麼都不再寫）：
// points 由入帳列的 ref 找回。v2 的搭乘沒有這種入帳列（v2 湊滿 3 次另寫一列籌碼，不綁 requestId），重送回 points 0。
// 🔴 重送的判斷排在「營運日必須是台北今天或昨天」之前：兩天後才到的重送（第一次的回應掉了）也要回 200；
// 那個窗口只用來擋「新的」搭乘。
// simulator:true 的搭乘照寫進 cloud_rides（測試流程要能跑完、也占掉當天那一格）但 simulator=1，不算進次數、不入帳。
async function cloudRide(request, env) {
  // API_POST_ALLOWED 的粒度是路徑，其他方法也進得來——收斂成只收 POST（比照 garageRedeem）
  if (request.method !== 'POST') return jsonRes({ error: 'method' }, 405, 'no-store');
  // 節流與寫入總閘擋在任何 D1 存取之前（比照 garageRedeem）
  if (await rateLimited(env.BOUNTY_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || !isActorId(b.actor)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  if (hasGeoKeys(b)) return jsonRes({ error: 'coordinates_not_accepted' }, 400, 'no-store');
  // 雲端搭乘是 App 的功能（網頁沒有「前景連續跟車」的計時）：沒帶 client 或 platform 不是 ios／android 一律 400 app_only
  const client = sanitizeClient(b.client);
  if (!client) return jsonRes({ error: 'app_only' }, 400, 'no-store');
  // requestId 必填：沒有去重鍵，重送一次就多算一次
  if (typeof b.requestId !== 'string' || !BOUNTY_REQUEST_ID_RE.test(b.requestId))
    return jsonRes({ error: 'bad_request_id' }, 400, 'no-store');
  let chips;
  try { chips = await bountyChipsRules(env); } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
  if (!(chips.cloud.minSec > 0)) return jsonRes({ error: 'not_ready' }, 503, 'no-store');
  const now = Number(env.BOUNTY_NOW) || Date.now();
  const day = typeof b.day === 'string' ? b.day : '';
  // 這裡只擋「日期長得不對」。營運日是不是「台北今天或昨天」的窗口檢查移到下面、重送判斷之後：
  // 同一個 requestId 的重送（第一次的回應掉了）可能在兩天之後才到，那時原本那一天早就出窗了，
  // 若窗口檢查排在前面，重送永遠 400 bad_day，客戶端就一直以為那一次沒送到。
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return jsonRes({ error: 'bad_day' }, 400, 'no-store');
  if (!Number.isSafeInteger(b.startedAt)) return jsonRes({ error: 'bad_time' }, 400, 'no-store');
  if (!Number.isSafeInteger(b.sec) || b.sec < 0 || b.sec > CLOUD_RIDE_MAX_SEC) return jsonRes({ error: 'bad_sec' }, 400, 'no-store');
  if (b.sec < chips.cloud.minSec) return jsonRes({ error: 'too_short' }, 400, 'no-store');
  // 結束時間不可晚於「現在＋60 秒」：搭乘不能發生在未來
  if (b.startedAt + b.sec * 1000 > now + CLOUD_RIDE_FUTURE_SLACK_MS) return jsonRes({ error: 'bad_time' }, 400, 'no-store');
  const trainKey = typeof b.trainKey === 'string' ? b.trainKey : '';
  try {
    const db = env.DELAY_DB;
    // 身分（見 bountyIdentity 'wallet'）：雲端搭乘會發點數，而點數是可以花的——所以與兌換同一套規則：
    // 匿名裝置憑 installId；帳號、或併進帳號的裝置必須帶該帳號的 Bearer（沒帶 401 auth_required、是別人的 403 wrong_account）。
    // 擋在第一次讀寫 D1 之前；有帶 Bearer 時先跑 S0。
    const idn = await bountyIdentity(request, env, b.actor, 'wallet');
    if (idn.res) return idn.res;
    const actor = idn.who;
    // 入帳列的 ref：用「解析前」的 b.actor（理由見 garageRedeem 的冪等說明）。重送靠它找回這一次入帳幾點；
    // 帳號合併只改帳本列的 actor、ref 不動，所以用解析後的 actor 也找得到。
    const ref = `${b.actor}.${b.requestId}`;
    const respond = async (simulator) => {
      const rides = await cloudRideCount(db, actor);
      let points = 0;
      if (Number(simulator) !== 1) {
        const p = await db.prepare("SELECT delta FROM chip_ledger WHERE kind='cloud' AND ref=? AND actor=?").bind(ref, actor).first();
        points = Number(p && p.delta) || 0;
      }
      return jsonRes({ ok: true, day, rides, toNextChip: 1, chipAwarded: points > 0, points }, 200, 'no-store');
    };
    // 重送：同一個 actor（解析後——合併帳號之後列跟著改名成 uid，解析後才對得上）同一個 requestId 已經寫過
    const prior = await db.prepare('SELECT day, simulator FROM cloud_rides INDEXED BY sqlite_autoindex_cloud_rides_1 WHERE actor=? AND request_id=?')
      .bind(actor, b.requestId).first();
    if (prior) {
      if (prior.day !== day) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      return await respond(prior.simulator);
    }
    // 營運日窗口：只擋「新的」搭乘（重送已經在上面處理完）。合併把那筆搭乘丟掉的情況（兩邊同一天各有一筆，留了另一筆）
    // 也走到這裡：prior 找不到，照新搭乘的規則往下走——同一天已有一筆就 409 already_today。
    if (day !== taipeiDay(now) && day !== taipeiDay(now - 86400e3)) return jsonRes({ error: 'bad_day' }, 400, 'no-store');
    let known;
    try { known = await cloudRideTrainOk(env, trainKey, day, b.startedAt); }
    catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
    if (!known) return jsonRes({ error: 'unknown_train' }, 400, 'no-store');
    // 同一個營運日已經有一筆（模擬器的也算，PK (actor, day) 一天只有一格）
    const mine = await db.prepare('SELECT day FROM cloud_rides WHERE actor=? AND day=?').bind(actor, day).all();
    if (!cloudRideCounts({ sec: b.sec, day }, (mine.results || []).map(r => r.day), chips))
      return jsonRes({ error: 'already_today' }, 409, 'no-store');
    const sim = client.simulator ? 1 : 0;
    await db.batch([
      db.prepare(
        'INSERT OR IGNORE INTO cloud_rides (actor,day,train_key,sec,request_id,created_at,simulator) VALUES (?,?,?,?,?,?,?)'
      ).bind(actor, day, trainKey, b.sec, b.requestId, now, sim),
      db.prepare(
        'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
        " SELECT 'cloud|' || ?, ?, 'cloud', ?, ?, ?, ?, 'point'" +
        ' WHERE EXISTS (SELECT 1 FROM cloud_rides INDEXED BY sqlite_autoindex_cloud_rides_1 WHERE actor=? AND day=? AND request_id=? AND simulator=0)'
      ).bind(ref, actor, chips.cloud.points, ref, day, now, actor, day, b.requestId),
    ]);
    // 讀回：兩個同時抵達的請求都看不到對方時，由主鍵擋下第二筆；輸的那個在這裡發現那一格不是自己的。
    // 同一個 requestId 併發的兩個都是「自己的」，回應照 ref 找同一列入帳列，兩個回的一樣。
    const row = await db.prepare('SELECT request_id FROM cloud_rides WHERE actor=? AND day=?').bind(actor, day).first();
    if (!row || row.request_id !== b.requestId) return jsonRes({ error: 'already_today' }, 409, 'no-store');
    return await respond(sim);
  } catch (e) {
    return jsonRes({ error: 'cloud_ride_failed' }, 503, 'no-store');
  }
}

// ── 估值:兩層乘數,兩層都從既有資料自動算,沒有任何一段的價格是人設的(規格 §4)──────────
// 核心主張:不要手調每一段的價格。猜不對就會一直錯,而且錯了沒有回饋機制。
function bountyMedian(nums) {
  const a = nums.filter(n => Number.isFinite(n)).sort((x, y) => x - y);
  if (!a.length) return 0;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
// L1 班次密度＝我們「推測」的招募難度。冷啟動時 L2 全是 1×,沒有 L1 的話南迴要等好幾週才漲得動。
// 分母粒度必須等於計價單位(含車種),否則普快車會被自強平均掉。
function bountyL1(perDay, medianPerDay) {
  const n = Number(perDay);
  if (!(n > 0)) return 3;                      // 沒有班次資料的單位視同最難招募,不是視同最容易
  return Math.min(3, Math.max(1, Number(medianPerDay) / n));
}
// L2 時間乘數＝「真實」的招募難度。市場自己發現——沒人跑就一直漲,跟我們想不想得到無關。
// 🔴 起算點是 first_claimable_at(真的有人「能」去跑的那一刻),不是上架時間。NULL＝還沒有人能接 → 恆 1。
// 規格 §4 鐵則:只要有任何期間板上得去但接得了的人是零,L2 照漲就會把整張板系統性高估,
// 而 ×5 的上限會讓它自己觸發自動開關＝用一個假訊號打開真金流。
function bountyL2(nowMs, firstClaimableAt) {
  const from = Number(firstClaimableAt);
  if (!from) return 1;
  const days = Math.floor((Number(nowMs) - from) / 86400000);
  if (!(days > 0)) return 1;
  return Math.min(5, Math.pow(1.2, Math.floor(days / 7)));
}
function bountyPointsOf(l1, l2) { return Math.max(1, Math.round(1 * Number(l1) * Number(l2))); }
// 自動開關(規格 §1 第 1 項、§8):三個條件同時成立才置 1。讓「沒人領」自己說話,
// 不用主觀決定哪一段該給錢。
function bountyUnlocked(row, nowMs) {
  const capped = Number(row.l2_capped_at);
  return (Number(row.l2) >= 5 && Number(row.sample_count) === 0 && capped > 0 &&
    (Number(nowMs) - capped) >= 30 * 86400000) ? 1 : 0;
}
// 計價單位清單(建置期產生,見 scripts/build_bounty_units.mjs)。與 bountyRules 同樣不設 fallback:
// 讀不到就讓 cron 中止,而不是拿一份猜的清單去改寫整張懸賞板。
let bountyUnitsMem = null;
async function bountyUnits(env) {
  if (bountyUnitsMem) return bountyUnitsMem;
  const r = await env.ASSETS.fetch(new Request('https://railisland.tw/data/bounty_units.json'));
  if (!r.ok) throw new Error('bounty_units unavailable: ' + r.status);
  bountyUnitsMem = await r.json();
  return bountyUnitsMem;
}

// 估值的退場守門（見 bountyValuationCron）：某個系統這一發要退場的列至少 minCount 列、而且超過它現役列的 sysRatio，
// 或某條線至少 minCount 列、而且超過那條線現役列的 lineRatio，就中止。
const BOUNTY_RETIRE_GUARD = { minCount: 10, sysRatio: 0.1, lineRatio: 0.5 };

// 估值被清單的守門擋下時留的狀態：kv_blobs 一列（鍵 BOUNTY_RETIRE_BLOCK_KEY），值＝{at, generatedAt, msg}——
// at＝這一次擋下的毫秒時間戳，generatedAt＝擋下的那份清單的 generatedAt（清單沒有就 null），msg＝丟出的錯誤訊息，同一句。
// 為什麼要留：擋下只會丟一個錯、cron 印一行 log，沒有人會主動去翻；擋下期間新單位不上架、沒接懸賞的錄程在缺卡的段拿 0 點，
// 當天或隔天就要有人處理。巡檢只打公開 API、不查 D1，所以這一列經 /api/bounty-board 的 retireBlock 欄位帶出去（見 bountyBoard）；
// 巡檢那一端的判定已經寫好（scripts/lib/bounty_retire_verdict.mjs），但還沒接上巡檢：目前沒有程式定時在讀這個欄位。
// 涵蓋的是「清單有問題、整張板不動、要人處理」的守門（清單是空的、退場守門）。別的丟錯路不寫這一列：D1 錯誤、規則檔讀不到或內容無效、
// 清單檔讀不到或不是 JSON、清單是 null——這些改由下面 BOUNTY_VALUATION_OK_KEY 那一列的新鮮度抓。
// 連續幾天都被擋，每次覆寫成最新一發；估值正常跑完才清掉（bountyValuationCron 的最後一步）。守門以外的丟錯路都不動它；
// 守門那兩處（清單是空的、退場守門）會把它覆寫成這一發。
const BOUNTY_RETIRE_BLOCK_KEY = 'bounty_retire_block';
// 最後一次成功的估值：kv_blobs 一列（鍵 BOUNTY_VALUATION_OK_KEY），值＝{at, generatedAt}——at＝估值整張跑完的毫秒時間戳，
// generatedAt＝那一發用的清單的 generatedAt（清單沒有就 null）。只有正常跑完才寫，任何丟錯的路都不寫；經 /api/bounty-board 的 valuationOk 欄位帶出去。
// 為什麼要有它：「沒被擋下」不等於「估值有在跑」。規則檔或清單檔壞掉、D1 出錯、估值根本沒有觸發器、跑到一半被平台中止，retireBlock 不會因此出現
// （可能是 null，也可能停在上一次擋下）；只有「最近一次成功是什麼時候」看得出估值停了。估值一天一次，判定端拿它跟現在比新鮮度（門檻在 scripts/lib/bounty_retire_verdict.mjs）。
// 刻意不在 scheduled() 兩支估值 cron 的 catch 裡另外記失敗：新鮮度抓得到所有超過門檻（26 小時）沒有成功的情況（含沒有觸發器、被平台中止，那兩種 catch 根本接不到）；
// 在 catch 裡另記只會更早看到，不會多抓到，卻要動兩支 cron 分支，多一份要跟著維護。
const BOUNTY_VALUATION_OK_KEY = 'bounty_valuation_ok';
// 寫、清、讀都走傳進來的 env：寫與清在 cron 裡（估值與判定共用的子請求計數器要數到）；讀在看板的請求路徑上，沒有這個計數器。
// 寫入失敗只印 error、不往外丟：呼叫端接著要丟的是擋下的原因，寫入的錯不能蓋掉它。
async function bountyRecordRetireBlock(env, generatedAt, msg) {
  try {
    await env.DELAY_DB.prepare(
      "INSERT INTO kv_blobs (k, v, updated) VALUES (?, ?, datetime('now'))" +
      ' ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated = excluded.updated'
    ).bind(BOUNTY_RETIRE_BLOCK_KEY, JSON.stringify({ at: Date.now(), generatedAt, msg })).run();
  } catch (e) {
    console.error('[cron bounty 估值] 擋下的狀態寫不進 kv_blobs（照樣丟出擋下的原因）:', (e && e.stack) || String(e));
  }
}
// 估值已經整張跑完：同一次 batch 清掉擋下的狀態、記下這一次成功（兩句一起成功或一起失敗，不會留下只做了一半的狀態）。
// 已經整張跑完，這一步失敗不該讓這一發變成「失敗」：印 error，兩列都維持原樣，留到下一次正常跑完再更新。
async function bountyRecordValuationOk(env, generatedAt) {
  try {
    await env.DELAY_DB.batch([
      env.DELAY_DB.prepare('DELETE FROM kv_blobs WHERE k=?').bind(BOUNTY_RETIRE_BLOCK_KEY),
      env.DELAY_DB.prepare(
        "INSERT INTO kv_blobs (k, v, updated) VALUES (?, ?, datetime('now'))" +
        ' ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated = excluded.updated'
      ).bind(BOUNTY_VALUATION_OK_KEY, JSON.stringify({ at: Date.now(), generatedAt })),
    ]);
  } catch (e) {
    console.error('[cron bounty 估值] 估值已跑完，但記不下這一次成功、也清不掉擋下的狀態:', (e && e.stack) || String(e));
  }
}
// 一句查詢（主鍵查詢）讀兩列，回 { retireBlock, valuationOk }：各自是 null＝沒有這一列、物件＝有；
// 整個回 undefined＝讀不到（D1 錯誤、任何一列的值不是 JSON 物件），看板據此把兩個欄位一起省略，讓讀的人分得出「沒有」與「不知道」。
// 只取該有的欄位（retireBlock 三個、valuationOk 兩個），值裡多出來的東西不外露。
async function bountyReadValuationState(env) {
  try {
    const rs = await env.DELAY_DB.prepare('SELECT k, v FROM kv_blobs WHERE k IN (?, ?)')
      .bind(BOUNTY_RETIRE_BLOCK_KEY, BOUNTY_VALUATION_OK_KEY).all();
    const raw = new Map((rs.results || []).map(r => [r.k, r.v]));
    const parse = key => {
      if (!raw.has(key)) return null;
      const v = JSON.parse(raw.get(key));
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object');
      return v;
    };
    const block = parse(BOUNTY_RETIRE_BLOCK_KEY), ok = parse(BOUNTY_VALUATION_OK_KEY);
    return {
      retireBlock: block && { at: block.at ?? null, generatedAt: block.generatedAt ?? null, msg: block.msg ?? null },
      valuationOk: ok && { at: ok.at ?? null, generatedAt: ok.generatedAt ?? null },
    };
  } catch (e) { return undefined; }
}

// 每日估值:把清單裡的新單位補上架、清單已經沒有的單位退場,並重算所有還開著的單位的 l1／l2／points。
// 冪等:重跑只會得到同一個結果(上架是 upsert、per_day 照清單覆寫;退場只做記號;update 全欄位重算),cron 補跑無害。
async function bountyValuationCron(env) {
  const M = await bountyUnits(env);
  // 這份清單的 generatedAt（沒有或空白就是 ''）：BOUNTY_RETIRE_ACK 的比對用 gen；擋下的狀態帶清單原本的值，沒有就 null。
  const gen = M.generatedAt == null ? '' : String(M.generatedAt).trim();
  const generatedAt = gen === '' ? null : M.generatedAt;
  // 🔴 清單是空的就中止,不當成「今天沒有任何單位」:下面「清單沒有的單位一律退場」遇到空清單,會把整張板收掉。
  // 擋下之前先留狀態（BOUNTY_RETIRE_BLOCK_KEY）：板上一列都不動，但要讓人看得到這一發被擋了。
  if (!Array.isArray(M.units) || !M.units.length) {
    const msg = 'bounty_units empty';
    await bountyRecordRetireBlock(env, generatedAt, msg);
    throw new Error(msg);
  }
  const rules = await bountyRules(env);
  const dwellCoveredMultiplier = Number(rules.dwellReward && rules.dwellReward.coveredMultiplier);
  if (!(dwellCoveredMultiplier > 0 && dwellCoveredMultiplier <= 1)) {
    throw new Error('invalid bounty rule: dwellReward.coveredMultiplier');
  }
  const now = Date.now();
  // 起算點是一個要有人明確按下去的動作(Worker secret),不是一個會自己發生的副作用。
  // 未設定 → first_claimable_at 留 NULL → L2 恆 1。見 bountyL2 的註解。
  const claimableFrom = Number(env.BOUNTY_CLAIMABLE_FROM) || 0;
  const med = bountyMedian(M.units.map(u => Number(u.perDay)));
  // 板上現有的列（含已退場的）。上架數與退場都拿這一份跟清單比。
  const unitKey = (segKey, trainKind, dir, kind, slot) => `${segKey}|${trainKind}|${Number(dir)}|${kind}|${slot || ''}`;
  const onBoard = (await env.DELAY_DB.prepare('SELECT seg_key,sys,train_kind,dir,kind,slot,retired FROM bounty_board').all()).results || [];
  const had = new Set(onBoard.map(r => unitKey(r.seg_key, r.train_kind, r.dir, r.kind, r.slot)));
  const want = new Set(M.units.map(u => unitKey(u.segKey, u.trainKind, u.dir, u.kind, u.slot)));
  // 要退場的列：板上還沒退場、這一份清單已經沒有的單位（換班表之後不再有的車種、時段、停站）。在任何寫入之前算好，下面的守門要看它。
  const gone = onBoard.filter(r => !Number(r.retired) && !want.has(unitKey(r.seg_key, r.train_kind, r.dir, r.kind, r.slot)));
  // 🔴 清單只少了一部分也中止：某個系統這一發要退場的列至少 10 列、而且超過它現役列的一成，
  // 或某條線（seg_key 的前兩段「系統|線」）至少 10 列、而且超過那條線現役列的一半，就在動 bounty_board 之前丟錯，整張板不動，等人看過。
  // 上面的空清單擋得住「整份沒了」，擋不住「輸入檔都在、內容殘缺」（上游回了殘缺的班表或軌道，建置照樣成功）：
  // 這一發會把少掉的那一片全部退場，看板缺卡，沒接懸賞的錄程在那些段拿 0 點。
  // 比例逐系統算：高鐵、林鐵的列數只有台鐵的零頭，整個系統消失，合起來算也到不了一成。
  // 逐線另外算：台鐵一條線整條消失，多半也到不了台鐵的一成（屏東線 313 列只佔 9%）。
  // 門檻的依據（都是台鐵；高鐵、林鐵都是 0）：
  // - main 上 18 期班表兩兩比（07-24～09-27，同一支建置腳本），系統最多退 0.5%，單一條線最多 2.5%。
  // - 出過貨的清單之間（建置腳本也改過鍵、時段、車種），系統最多 3.8%，單一條線最多 12%。
  // 至少 10 列：小系統、小支線換班表退掉幾格是正常的，不值得擋。
  // 擋下時整個估值停擺（新單位不上架，per_day、L1／L2 不重算）：同一發的判定照跑，用上一次估值留下的板價。
  // 要盡快處理：擋下期間新單位不上架，沒接懸賞的錄程在缺卡的段拿 0 點。擋下的當下除了 log 一行 error，還會在 kv_blobs 留一列狀態
  // （BOUNTY_RETIRE_BLOCK_KEY），由 /api/bounty-board 的 retireBlock 欄位帶出去（預備給巡檢讀，巡檢還沒接上）；
  // 估值正常跑完才清掉，連續被擋就覆寫成最新一發。
  // 真的是大改點（停駛、改點）時，確認清單沒問題，就把 Worker 的 BOUNTY_RETIRE_ACK 設成這份清單的 generatedAt（錯誤訊息裡有；前後的空白不算），
  // 下一發照常退場。只對這一份清單有效，出了新清單就自動失效。
  const shrinkOf = (groupOf, ratio) => {
    const active = new Map(), goneN = new Map();
    for (const r of onBoard) if (!Number(r.retired)) active.set(groupOf(r), (active.get(groupOf(r)) || 0) + 1);
    for (const r of gone) goneN.set(groupOf(r), (goneN.get(groupOf(r)) || 0) + 1);
    return [...goneN].filter(([g, n]) => n >= BOUNTY_RETIRE_GUARD.minCount && n > active.get(g) * ratio).map(([g, n]) => `${g} ${n}/${active.get(g)}`);
  };
  const shrink = [...shrinkOf(r => r.sys, BOUNTY_RETIRE_GUARD.sysRatio),
    ...shrinkOf(r => r.seg_key.split('|', 2).join('|'), BOUNTY_RETIRE_GUARD.lineRatio)];
  if (shrink.length && !(gen !== '' && String(env.BOUNTY_RETIRE_ACK ?? '').trim() === gen)) {
    const msg = 'bounty_units shrink: ' + shrink.join(', ') + (gen === ''
      ? '（清單沒有 generatedAt，沒辦法放行：重建 bounty_units.json 再出貨）'
      : `（確認是真的換班表，就把 BOUNTY_RETIRE_ACK 設成 ${gen}）`);
    await bountyRecordRetireBlock(env, generatedAt, msg);
    throw new Error(msg);
  }
  // distinct_ok_users 上架時就帶入該段「已經有幾個不同的人交過 ok」：人數是「段」的屬性（見 bountyRegisterContrib），
  // 同一段先上架的兄弟列已經是 N，晚上架的列（換班表新增的車種／時段）若從 0 起算，就會永遠少 N 位，而且沒有任何錯誤訊息。
  // 取「該段既有列的最大值」與「bounty_seg_contrib 的列數」的較大者，不只數貢獻列：刪帳號只刪貢獻列、不回扣板上人數
  // （bountyPurgeUid），只數貢獻列的話，刪帳號之後新上架的兄弟列會比舊列少那個人，同一段的列值就不一致。
  // 已經在板上的列（ON CONFLICT）：per_day 換成這一份清單的值、退場的列復出（retired 回 0），其餘欄位一律不動——
  // 人數、趟數、收滿、L2 的起算與到頂時間是這個單位的歷史，換班表不該把它歸零；l1／points 由下面的重算照新的 per_day 算。
  // 舊版是 INSERT OR IGNORE：per_day 停在第一次上架那天，換班表之後價格一直照舊班表算。
  const ins = env.DELAY_DB.prepare(
    'INSERT INTO bounty_board (seg_key,sys,train_kind,dir,kind,slot,l1,l2,points,per_day,first_listed_at,first_claimable_at,distinct_ok_users)' +
    ' VALUES (?,?,?,?,?,?,?,?,?,?,?,?,' +
    'MAX((SELECT COALESCE(MAX(distinct_ok_users), 0) FROM bounty_board WHERE seg_key=?),' +
    ' (SELECT COUNT(*) FROM bounty_seg_contrib INDEXED BY sqlite_autoindex_bounty_seg_contrib_1 WHERE seg_key=?)))' +
    ' ON CONFLICT(seg_key,train_kind,dir,kind,slot) DO UPDATE SET per_day=excluded.per_day, retired=0');
  const inserted = M.units.filter(u => !had.has(unitKey(u.segKey, u.trainKind, u.dir, u.kind, u.slot))).length;
  for (let i = 0; i < M.units.length; i += 80) {          // 比照既有 D1_BATCH_SIZE:一批 80 句
    const chunk = M.units.slice(i, i + 80);
    await env.DELAY_DB.batch(chunk.map(u => {
      const l1 = bountyL1(u.perDay, med), l2 = bountyL2(now, claimableFrom);
      return ins.bind(u.segKey, u.sys, u.trainKind, u.dir, u.kind, u.slot || '', l1, l2,
        bountyPointsOf(l1, l2), Number(u.perDay) || 0, now, claimableFrom || null, u.segKey, u.segKey);
    }));
  }
  // 退場（gone，上面算好的）：只做記號、不刪列。
  // 看板、認領、沒接懸賞時的入帳價、下面的重算都跳過退場的列（各處的 retired=0）；已經接下的認領照舊用鎖定的價兌現（入帳先看認領）。
  // 之後的清單又有它，就由上面的 ON CONFLICT 復出，歷史欄位原封不動。
  const retire = env.DELAY_DB.prepare('UPDATE bounty_board SET retired=1 WHERE seg_key=? AND train_kind=? AND dir=? AND kind=? AND slot=?');
  for (let i = 0; i < gone.length; i += 80) {
    await env.DELAY_DB.batch(gone.slice(i, i + 80).map(r => retire.bind(r.seg_key, r.train_kind, r.dir, r.kind, r.slot)));
  }
  // 剛上架、人數已經達門檻的列，補寫收滿（covered_at）。收滿只在 bountyRegisterContrib 的登記那一步寫，而且只寫「這一趟覆蓋到的段」——
  // 人數早已夠的段，換班表新增的兄弟列若不在這裡補，會被看板當成開放單位（covered_at 為空），要等下一趟 ok 經過那一段才收。
  // 「剛上架」＝first_listed_at 等於這一發的 now（只有上面的 INSERT 會寫這個值）。門檻查表要先過 BOUNTY_SYS_BUCKET
  // （coverDistinct 的鍵是系統家族，板上的 sys 是 SYS_DEFS 的 id，同 bountyDistinctNeed）；設定檔沒有該家族的鍵就不補。
  if (inserted > 0) {
    for (const [sys, bucket] of Object.entries(BOUNTY_SYS_BUCKET)) {
      const need = Number(rules.coverDistinct && rules.coverDistinct[bucket]);
      if (!(need > 0)) continue;
      await env.DELAY_DB.prepare(
        'UPDATE bounty_board SET covered_at = COALESCE(covered_at, ?) WHERE first_listed_at=? AND sys=? AND distinct_ok_users >= ?'
      ).bind(now, now, sys, need).run();
    }
  }
  // 重算:只動還開著的(track 未收滿、dwell 恆算)、而且沒退場的。已下架的段與退場的列留著歷史值,不必每天重寫。
  const rs = await env.DELAY_DB.prepare(
    "SELECT seg_key,train_kind,dir,kind,slot,per_day,l2_capped_at,sample_count,covered_at,first_claimable_at" +
    " FROM bounty_board WHERE retired=0 AND (kind='dwell' OR covered_at IS NULL)").all();
  const upd = env.DELAY_DB.prepare(
    'UPDATE bounty_board SET l1=?, l2=?, points=?, first_claimable_at=?, l2_capped_at=?, unlocked_offer=?' +
    ' WHERE seg_key=? AND train_kind=? AND dir=? AND kind=? AND slot=?');
  let updated = 0, capped = 0, unlocked = 0;
  const rows = rs.results || [];
  for (let i = 0; i < rows.length; i += 80) {
    await env.DELAY_DB.batch(rows.slice(i, i + 80).map(r => {
      const from = Number(r.first_claimable_at) || claimableFrom || 0;
      const l1 = bountyL1(r.per_day, med), l2 = bountyL2(now, from);
      const basePoints = bountyPointsOf(l1, l2);
      const points = r.kind === 'dwell' && Number(r.covered_at)
        ? Math.max(1, Math.round(basePoints * dwellCoveredMultiplier))
        : basePoints;
      // l2_capped_at 只記第一次到頂:自動開關的 30 天要從「到頂那一刻」起算,重寫等於永遠不會滿 30 天
      const cap = Number(r.l2_capped_at) || (l2 >= 5 ? now : 0);
      if (!Number(r.l2_capped_at) && cap) capped++;
      const un = bountyUnlocked({ l2, sample_count: r.sample_count, l2_capped_at: cap }, now);
      if (un) unlocked++;
      updated++;
      return upd.bind(l1, l2, points, from || null, cap || null, un,
        r.seg_key, r.train_kind, r.dir, r.kind, r.slot);
    }));
  }
  // 整張板都處理完了才清掉擋下的狀態、記下這一次成功：前面任何一處丟錯都到不了這裡，兩列都不動
  // （只有守門那兩處會先把擋下的狀態覆寫成那一發，其餘的丟錯路都原封不動）；設了 BOUNTY_RETIRE_ACK 放行的那一發也走到這裡。
  await bountyRecordValuationOk(env, generatedAt);
  return { inserted, retired: gone.length, updated, capped, unlocked };
}

// ── 判定：兩組閘門、三種結果（規格 §7）─────────────────────────────────────
// 一班車的時間跨度一定不到半天（秒）。拿來認「台北當日秒」跨過了午夜：App 的 t 是 nowSecOfDay()，00:00 從 86399 回到 0，
// 乘車日卻是開始錄的那一天（index.html 的 bountyOnFix 與 state.recording.tripDate），所以跨午夜的末班車，午夜之後的點 t 很小、乘車日照舊。
const BOUNTY_HALF_DAY_SEC = 43200;
// 最早與最晚的 t 差超過半天＝跨過午夜：小於半天的那些是隔天的，加 86400（就地改、回傳同一個陣列）。
// 🔴 舊版照 t 排序，午夜之後的點排到最前面，整趟看起來倒退二十幾小時——誠實的跨午夜末班車 100% 判 impossible_physics。
// 加一天之後的 t 會超過 86399；用到「幾點」的地方（覆蓋率的 dwell 時段）本來就取 % 86400。
function bountyUnwrapMidnight(pts) {
  const [lo, hi] = bountyMinMax(pts.map(p => Number(p.t)));
  if (hi - lo > BOUNTY_HALF_DAY_SEC) for (const p of pts) if (Number(p.t) < BOUNTY_HALF_DAY_SEC) p.t = Number(p.t) + 86400;
  return pts;
}
// 沿途每 60 秒一批、一批一列，判定時依 (actor, trip_date, train_no) 併回同一趟。
// rowOf：每個點來自哪一列（樣本 id）。判定端要把收下的點切成的段寫回各列（kept_d0／kept_d1，見 bountyVerifyTrain）。
function assembleTrip(rows) {
  const first = rows[0];
  const pts = [], rowOf = new Map();
  for (const r of rows) { try { const a = JSON.parse(r.payload); for (const p of a) rowOf.set(p, r.id); pts.push(...a); } catch (e) {} }
  bountyUnwrapMidnight(pts);
  pts.sort((a, b) => a.t - b.t);
  // 上傳的 dir 是錄製開始時的提示值；dwell 卡本身不分方向，使用者又不一定先跟隨一班車，
  // 所以不能拿它判真實軌跡是否「倒退」。完整趟已經組回來後，以首末里程判實際方向；
  // 只有資料短到無法判斷時才保留上傳值，交給品質閘判 too_short。
  const d0 = Number(pts[0] && pts[0].d), d1 = Number(pts[pts.length - 1] && pts[pts.length - 1].d);
  const dir = pts.length >= 2 && Number.isFinite(d0) && Number.isFinite(d1) && d0 !== d1
    ? (d1 < d0 ? 1 : 0) : Number(first.dir);
  return { actor: first.actor, tripDate: first.trip_date, trainNo: first.train_no, sys: first.sys,
    lnId: first.ln_id, dir, sampleIds: rows.map(r => r.id), pts, rowOf };
}
const median = a => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1;
  return !s.length ? 0 : (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2); };
// [最小, 最大]，與 [Math.min(...a), Math.max(...a)] 同值（空陣列 [Infinity, -Infinity]、有 NaN 就兩個都是 NaN），但不展開成引數。
// 🔴 判定路徑上對「整班車的點」一律用這個：引數個數有上限（V8 約十二萬多個就丟 RangeError），而一班車有幾點是上傳者決定的——
// 4 MB 的總長上限塞得下約十四萬點，剛好在引數上限之上；一班這種車就讓判定丟錯。
function bountyMinMax(a) {
  let lo = Infinity, hi = -Infinity;
  for (const x of a) {
    if (Number.isNaN(x)) return [NaN, NaN];
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
  return [lo, hi];
}
// 每個正規區間錄到多少:把樣本點的里程投在區間 [dA,dB] 上,看有多少「秒」落在裡面對應到的距離比例。
// 用距離比例不用點數比例:取樣稀疏的那一段不該因為點少就被判成沒錄到,錄到的距離才是真的。
//
// dwell 不是「有點靠近車站」就算：那會把不停靠的通過車也算進來。共同判準放在
// data/bounty_rules.json quality.dwell：站中心附近要有一段真的接近靜止的連續速度，
// 而且該站前後兩側都要有樣本。peak/off 的切法不在這裡猜，直接吃
// build_bounty_units.mjs 寫進同一份單位產物的 peakHoursBySys；門檻缺漏直接中止，不偷偷降級。
//
// 🔴 兩側樣本的例外（2026-07-29）：使用者自己上下車的那一站只會有單側樣本——在月台上開始錄，
// 站前那一側根本不存在；停穩後結束錄，站後那一側也不存在。但那一站的停靠與離站時刻同樣有意義，
// 不該收不到。所以「另一側」只在**這趟軌跡自己真的走到得了**的時候才要求：以整趟的里程範圍
// [tripLoM, tripHiM] 判斷，範圍沒跨過去就不能拿那一側當否決理由。
// 這一條同時涵蓋了線端站（軌跡不可能走出線外），所以不必再對 stations 的頭尾寫特例。
// 仍要求至少一側有樣本——只有一個落在站心的孤點不算到過那一站。
// 前端 bountyUpdateDwellProgress() 必須用同一組判斷（規格 §5：兩邊門檻不同才是 bug），
// 那邊的里程範圍取 r._dLo/_dHi（整趟），不是 _recent 的視窗。
function coverageOf(trip, line, rules, peakHoursBySys) {
  const sts = (line.stations || []).slice().sort((a, b) => a.d - b.d);
  const out = [];
  const ds = trip.pts.map(p => p.d / 1000);          // 上傳是公尺，站里程是公里
  if (!ds.length) return out;
  for (let i = 1; i < sts.length; i++) {
    const a = sts[i - 1], b = sts[i], lo = Math.min(a.d, b.d), hi = Math.max(a.d, b.d);
    if (a.name === b.name || hi - lo < 0.05) continue;
    let lo2 = Infinity, hi2 = -Infinity, n = 0;
    for (const d of ds) if (d >= lo && d <= hi) { lo2 = Math.min(lo2, d); hi2 = Math.max(hi2, d); n++; }
    if (n < 2) continue;
    out.push({ key: `${line.sys}|${line.lnId}|${a.name < b.name ? a.name + '|' + b.name : b.name + '|' + a.name}`,
      kind: 'track', slot: '', dir: Number(trip.dir), cov: Math.min(1, (hi2 - lo2) / (hi - lo)) });
  }

  const D = rules && rules.quality && rules.quality.dwell;
  // posSpeedVetoMps 一定要有：少了它下面的比較式恆為假（Android 送 0 又回到每站都算停靠），所以跟 quality.dwell 一樣直接中止。
  // posSpeedWindowSec 少了的話位置微分找不到基準點，同樣中止；要是數字（字串 "5" 不收），而且在 1–10 秒：
  // 窗比停靠還長時，沒有速度的裝置整段停靠都拿不到低速（60、1e9 都過得了舊的守門）。前端 bountyUpdateDwellProgress 同一條。
  if (!D || !(D.posSpeedVetoMps > D.stopSpeedMaxMps) || !(typeof D.posSpeedWindowSec === 'number' && D.posSpeedWindowSec >= 1 && D.posSpeedWindowSec <= 10)) throw new Error('invalid bounty rule: quality.dwell');
  const day = new Date(`${trip.tripDate}T00:00:00Z`).getUTCDay();
  const holiday = day === 0 || day === 6;
  const peakHours = peakHoursBySys && peakHoursBySys[line.sys];
  if (!holiday && !Array.isArray(peakHours)) return out;
  const seen = new Set();
  const [tripLoM, tripHiM] = bountyMinMax(trip.pts.map(p => Number(p.d)));   // 不用 Math.min(...)：見 bountyMinMax
  for (let i = 0; i < sts.length; i++) {
    const st = sts[i], key = `${line.sys}|${line.lnId}|${st.name}|${st.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const centerM = Number(st.d) * 1000;
    const local = trip.pts.filter(p => Math.abs(Number(p.d) - centerM) <= D.stationWindowM);
    if (!local.length) continue;
    const [localLoM, localHiM] = bountyMinMax(local.map(p => Number(p.d)));
    const hasBefore = localLoM <= centerM - D.sideMinM;
    const hasAfter = localHiM >= centerM + D.sideMinM;
    const needBefore = tripLoM <= centerM - D.sideMinM;   // 這趟有走到站前，就必須錄到站前
    const needAfter = tripHiM >= centerM + D.sideMinM;    // 這趟有走到站後，就必須錄到站後
    const spatialPass = (!needBefore || hasBefore) && (!needAfter || hasAfter) && (hasBefore || hasAfter);
    if (!spatialPass) continue;

    let runStart = null, prevT = null, stopAt = null, base = 0;
    for (let j = 0; j < local.length; j++) {
      // 沒有速度（null）不當成 0：Number(null) 是 0，會把高速通過的點當成停著（見 sanitizeSamples）。
      // 改用位置微分判低速：只看 v 的話，沒有速度的裝置連真的停靠都拿不到
      // （iOS 沒有有效速度時回報 −1，App 送 null）。速度欄本來就由客戶端自填，偽造者送 0 效果相同，這一條不增加能力。
      // 前一點沒有、或同一秒（Δt≤0）就不算低速。前端錄製當下的停靠進度（bountyUpdateDwellProgress）用同一條。
      // 🔴 回報的速度再低，位置微分超過 posSpeedVetoMps（10 m/s＝36 km/h）就不信它：Android 沒有速度時送的是 0.0
      // 不是 null（@capacitor/geolocation 2.2.0 的 ION 直接呼叫 getSpeed()、不查 hasSpeed()），沒有這一條時整趟送 0 的話通過的站幾乎全被記成停靠；
      // 偽造者整趟送 0 或任何小的數也一樣。否決門檻刻意比 stopSpeedMaxMps 高得多：真的停著時 GPS 會晃——
      // 模擬裡門檻用 1.5 的話，停著時回報剛好 0 的誠實裝置停靠召回掉到 21–45%。
      // 🔴 位置微分跟「至少 posSpeedWindowSec（5 秒）以前的那一點」比，窗內還沒有那麼早的點就跟窗內第一點比：
      // 舊版跟前一點比（1 秒），GPS 每一點獨立晃 10 m 時，停著的位置微分雜訊約 √2×10≈14 m/s、常超過 10，回報 0 的真停靠被否決掉，
      // 召回 99.3% → 71.6%（晃 6 m 時 95.6%）。跟 5 秒前比，雜訊除以 5。
      // 門檻附近有取整造成的誤差：App 記的 t 是整數秒（nowSecOfDay 取 floor），「5 秒前」實際是 4 到 6 秒，
      // 位置微分可能低估也可能高估約兩成。
      // 沒有速度的點同樣用這個位置微分判低速，比 1 秒的穩（沒速度的停靠召回隨雜訊掉到 17%）。
      // 取捨：否決門檻刻意取得比停靠時 GPS 的晃動高，以停靠召回為優先。跟 5 秒前比的代價是
      // 停下來的頭幾秒，5 秒前的點還在進站途中，沒有速度的點要等位置微分降到 1.5 以下才算低速。
      const p = local[j], t = Number(p.t);
      while (base + 1 < j && Number(local[base + 1].t) <= t - D.posSpeedWindowSec) base++;
      const q = j ? local[base] : null, dt = q ? t - Number(q.t) : 0;
      const dv = dt > 0 ? Math.abs(Number(p.d) - Number(q.d)) / dt : NaN;
      const v = p.v == null || dv > D.posSpeedVetoMps ? dv : Number(p.v);
      const low = Math.abs(Number(p.d) - centerM) <= D.stopRadiusM &&
        Number.isFinite(v) && v <= D.stopSpeedMaxMps;
      if (!low) { runStart = null; prevT = null; continue; }
      if (runStart == null || !(t > prevT) || t - prevT > D.maxLowSpeedGapSec) runStart = t;
      prevT = t;
      if (t - runStart >= D.stopMinSec) { stopAt = t; break; }
    }
    if (stopAt == null) continue;
    const hour = Math.floor((((stopAt % 86400) + 86400) % 86400) / 3600);
    const slot = holiday ? 'holiday' : peakHours.includes(hour) ? 'peak' : 'off';
    out.push({ key, kind: 'dwell', slot, dir: 0, cov: 1 });
  }
  return out;
}
// 防偽閘：第一、三、四重（第二重不做，見第四重之後的說明），全部不告知細節。
// ⚠️ 這一組只回答「這是不是偽造的」，不回答「資料能不能用」。判錯的代價是懲罰誠實的使用者，
// 所以每一重都刻意寫得保守：模稜兩可一律放行，交給品質閘去降級成 unusable。
function integrityGate(trip, ctx, rules) {
  const R = rules.integrity, now = Number(ctx.now) || Date.now();
  // 第一重：對得上表定。⚠️ 只有「日期在未來」或「日期超出上傳窗」才算防偽失敗——
  // 車次存在但軌跡對不上是「選錯車次」，那是自動修正的機會不是作弊（規格 §7）。
  // 🔴 日期窗的基準是「這一組樣本的上傳時間」（ctx.uploadedAt：該組 submitted_at 的最大值），不是判定當下的 now：
  // 這個窗本意就是「上傳窗」，上傳端點 bountySubmit 已經用上傳當下擋過一次（今天往前 7 天到明天）。
  // 用 cron 當下的時間比的話，積壓超過 7 天才輪到判的趟（cron 停擺、預算用盡一路延後）會被判 stale_date，
  // 把誠實的趟當成作弊。ctx 沒給上傳時間（直接呼叫這個函式的舊用法）就退回 now，行為不變。
  // 🔴 比的是「台北日」字串，與 bountySubmit 的上傳窗逐字同一條（乘車日 ≥ 上傳當天往前 tripDateMaxAgeDays 天、≤ 上傳當天的明天）。
  // 舊版拿「乘車日的 UTC 零點（＝台北 08:00）」加整數天去比毫秒：上傳端點收下的「第 7 天 08:00 之後」補傳，到了這裡被判 stale_date，
  // 誠實的趟變成可疑、整班車（直通車也一起）0 顆；未來那一端則反過來差 8 小時。兩道閘只要基準不同，兩道之間就會有一段誠實資料被判成作弊。
  const dateRef = Number(ctx.uploadedAt) || now;
  const td = String(trip.tripDate || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(td) || !Number.isFinite(Date.parse(td + 'T00:00:00Z'))) return { pass: false, code: 'future_date' };
  const upDay = taipeiDay(dateRef);
  if (td > addDays(upDay, 1)) return { pass: false, code: 'future_date' };
  if (td < addDays(upDay, -R.tripDateMaxAgeDays)) return { pass: false, code: 'stale_date' };
  const pts = trip.pts;
  if (pts.length < 2) return { pass: true, code: null, pts, dir: trip.dir };   // 太短交給品質閘判 too_short
  // 第三重：物理可能——往前不能快過速度上限、不能往後退、加速度上限；速度上限依系統。
  // 查表鍵是系統家族（TRA/THSR/metro），trip.sys 是 SYS_DEFS 的 id（tra_sched/…），要先過桶對照。
  // 直接拿 trip.sys 查會恆常 undefined 落到 default(36.2m/s=130km/h)，高鐵 300km/h 每趟都被判
  // impossible_physics；台鐵剛好卡在 130 邊界，GPS 抖動就誤判。
  const cap = R.speedCapMps[BOUNTY_SYS_BUCKET[trip.sys]] || R.speedCapMps.default;
  // 🔴 t 是取整到秒的時刻（App 取 floor、上傳端再四捨五入），兩點的真實間隔只知道落在 (Δt−1, Δt+1) 秒之內，
  // 所以往前的上界寫成「上限 ×（Δt＋1）」，不是「上限 × Δt」：App 以 900 ms 節流，漏掉一次定位回呼時
  // Δt＝1 的一對點真實間隔可達約 1.9 秒，舊版拿 Δt 當分母，時速 79 km/h 以上就必判 impossible_physics（台鐵自強、高鐵的主要速度帶）；
  // 1 Hz 在上限附近再加一點 GPS 雜訊也幾乎必紅。同一秒的點（Δt＝0）同一條：上限 × 1 秒。
  // 🔴 比的是「任兩點」，不只相鄰兩點：只比相鄰的話，一秒塞兩個點、每一對都貼著上限，就能超過上限前進；
  // 任兩點都比，長時間的平均速度就釘在上限以內。做法是 O(n)：令 g＝往前里程 − 上限×t，
  // 「每個較早的點 i 都滿足 往前(j) − 往前(i) ≤ 上限×(t_j − t_i + 1) ＋ 容差」等價於「g_j ≤ 較早各點 g 的最小值 ＋ 上限 ＋ 容差」，一路記最小值即可。
  // 容差：上限多 15%（投影誤差），另加 50 m（GPS 抖動；往後退的容差同一個 50 m，只比相鄰兩點）。
  // 🔴 加速度只在兩點都有都卜勒速度（v＞0）時才算：沒有速度的點上傳端存成 null（先前存成 0），Number(null) 是 0，一樣不比；
  // 舊版把 0 當缺值、換成兩點的位置微分——位置微分在取整到秒的 t 上雜訊極大，站停起步時 GPS 飄幾公尺就判 impossible_physics；一邊有一邊沒有同理。上界同樣用 Δt＋1。
  // 🔴 孤立的壞點丟掉、不判整班：GPS 沿線方向單點跳 100 m（台鐵）、出隧道的第一個定位還是進隧道前的舊位置
  // 或偏幾百公尺、冷啟動的頭幾個定位偏遠——舊版遇到一個就判 impossible_physics，整班可疑、不給點不發籌碼；照 App 的取樣方式模擬，
  // 這幾種誠實錄程的誤殺率 50–100%（南迴、北迴、臺東線隧道多，正是籌碼加倍的偏遠線）。現在逐點比「已收下的點」：
  //   ・違反往前（任兩點）、往後、加速度任一條，就不收這一點——收下的點都不動；全程丟掉（含下面回溯拿掉）的點
  //     超過 max(PHYS_DROP_MIN, PHYS_DROP_SHARE×考慮過的點數)，才判 impossible_physics。
  //     🔴 2026-10-30 起不再「連丟 PHYS_DROP_RUN＋1 點就判死」、比例從 1% 放到一半：正式庫 10-27～10-29 的 19 組可疑全是真的在搭車
  //     （都卜勒速度積分對得上里程跨距，長到 4 小時、345 km），一小段壞點就讓整趟作廢——App 的里程卡在形狀頂點再一口氣跳上來
  //     （宜蘭線 402 一秒跳 1,283 m）、進站 GPS 往後飄 60–280 m、沒速度的舊位置後追上、直通車沒換線時投影在舊線尾端倒退 41 分鐘（山線 141）。
  //     收下的點仍兩兩合規，丟點不會讓偽造者多拿里程（點數算收下點的跨距），比例門檻只擋「大半都對不上」的錄程。
  //   ・回溯一層：一點違反時，若它對「去掉最後一個收下點」的其餘收下點完全合規（往前比其餘任兩點、往後與加速度比倒數第二點），
  //     而且最後那個收下點是 PHYS_BACK_SEC 秒內收的，就改丟最後那一點、收下這一點（照樣算一次丟點，連丟歸零）。
  //     站停時 GPS 單點往前跳 55 m 到「上限×2＋50」（台鐵 133 m、高鐵 242 m）之間，這一點在往前的上界內、會被收下當基準，
  //     之後站著不動的好點全都比它退超過 50 m——舊版連丟 6 點判死，照 App 的取樣方式模擬誤殺近 100%（站停中 ±100 m 單點約一半、冷啟動收斂 5–8 點 12–21%）；
  //     回溯一層後站停跳點與 JS 卡頓 3–5 秒降到 0、冷啟動收斂慢降到 4–13%。
  //     收下的每一點在收下當下都對它之前所有收下點驗過，拿掉其中一點只會少一條限制、不會讓別的收下點變違規，
  //     所以回溯後收下的點仍是一組「原封不動交給不回溯的版本也會全收」的點：偽造者用回溯做得到的，本來就做得到；丟點的預算照算。
  //   ・回溯多層：連丟到第 PHYS_DROP_RUN＋1 點（之後每再連丟這麼多點再試一次）時，看最後這 PHYS_DROP_RUN＋1 個被丟的點，
  //     若往回 PHYS_LOOK_SEC 秒內有某個收下點 k，讓它們依序接在「收下點到 k 為止」後面全部合規，就拿掉 k 之後的收下點、改收這幾點
  //     （拿掉的點算進丟點，這幾點不算）。壞的是前面那一串（卡住的里程、往前飄的停站點）時，後面的好點才接得回來；
  //     收下的點同樣仍是一組不回溯的版本也會全收的點。
  //     🔴 往回找 k 的總次數有上限（PHYS_LOOK_PER_PT×點數，一個方向一份，用完就不再回溯、照舊丟點）：收下的點可以全擠在同一秒，
  //     每試一次就把 300 秒內的收下點全掃一遍——一班 3.7 MB、10 萬點的車要 8.4 秒 CPU（舊版 24 ms），幾班就讓整發判定超過平台的 CPU 上限被砍掉，
  //     後面的誠實班車都判不到（10-30 複審實測；BOUNTY_BYTES_BUDGET 靠的是「CPU 跟位元組成正比」）。正式庫真資料單次最多試 7,573 次，離上限很遠。
  //   ・開頭、以及每個 Δt≥PHYS_GAP_SEC 秒的斷點（隧道）之後的前 PHYS_GAP_SKIP 點直接不收、不算違反：那幾個定位最不可靠，
  //     被收下當基準的話，後面的好點會全被當成壞點（一個 +300 m 的出隧道點就讓之後十幾點都「往後退」）。
  //   ・🔴 2026-11-02 起，連丟的一串裡停著不動的點略過：跟這一串的「原地」（第一個被丟的點，離開原地 TOL 以上才換）相距不到 TOL、
  //     而且離到達原地已經 PHYS_STILL_SEC 秒以上的點（停著不動只算頭一分鐘）。行進中連丟的點每秒走 25 m 以上、兩秒內就離開原地，照舊每點都算：
  //     到站後忘了停錄、手機在家放一整晚，幾千個點在幾十公尺內晃、全部「往後退」，舊版把這一串都算進丟點，整組判可疑——
  //     正式庫高鐵 0152（10-30）到站後多錄 11 小時、6,452 點在 40 m 內，前面 160 km 的真錄程跟著作廢；同一晚判的話整班歸零。
  //     略過＝不算丟點、也不算考慮過的點數（不然幾千個略過的點會把「一半」的預算撐大，替別的壞點擋）；
  //     仍留在連丟的那一串裡，回溯照舊（「退了之後留在後面」靠回溯多層接回來，見上）。收下的點照舊兩兩合規，丟點預算只算其餘的點。
  //     回溯多層改收的那幾點，略過的補回考慮過的點數、計入的退回丟點（tailCounted）。
  // 收下的點彼此仍滿足同一組上界（任兩點往前、相鄰兩點往後與加速度），平均速度的上界不變：丟點等於「那幾點沒送」，偽造者不會因此多出能力——
  // 前提是被丟的點不能再拿去算任何東西。所以回傳收下的點（pts），判定端的品質閘、覆蓋率一律改用它（籌碼的整班長度照舊用原始的點，理由見 bountyVerifyTrain）；
  // 下面第四重的都卜勒也只看它（否則被丟的點仍能刷覆蓋、稀釋都卜勒的相關係數）。
  // 數字是模擬過的那一組（隧道出口、冷啟動、±100／±300 跳點的誤殺率都降到 0–1%）。
  // App 端還有一個伺服器修不動的：t 是送達時刻不是定位時刻（JS 卡頓更長時仍會誤殺，要在 App 端改）；t 在午夜歸零則已在 assembleTrip 補上。
  const sgn = Number(trip.dir) === 1 ? -1 : 1, lim = cap * 1.15, TOL = 50, aMax = R.maxAccelMps2 * 3;
  const PHYS_DROP_RUN = 5, PHYS_DROP_MIN = 5, PHYS_DROP_SHARE = 0.5, PHYS_GAP_SEC = 10, PHYS_GAP_SKIP = 2, PHYS_BACK_SEC = 10, PHYS_LOOK_SEC = 300, PHYS_LOOK_PER_PT = 20;
  const PHYS_STILL_SEC = 60;
  // 以 s 方向（+1＝里程遞增）判一次：回傳收下的點，判死回 null。
  const physics = s => {
    const kept = [], gMin = [];   // gMin[i]＝kept[0..i] 的 g 最小值——回溯要退回前一個最小值，所以記整串
    let prevT = null, skipLeft = PHYS_GAP_SKIP, run = 0, dropped = 0, seen = 0, lookLeft = PHYS_LOOK_PER_PT * pts.length;
    const tail = [];              // 這一串連丟的點（收下一點就清空）
    const tailCounted = [];       // 與 tail 對齊：這一點有沒有計入丟點（停著不動的略過）
    let still = null;             // 這一串的原地（收下一點就清空）
    // p 接在「前 n 個收下點」後面合不合規：往前比任兩點（g 的最小值），往後與加速度比第 n 個。
    // gm／last 給回溯多層用：從一個假想的收下點序列接著比（gm＝那串的 g 最小值，last＝那串最後一點）。
    const fitsAfter = (p, gm, last) => {
      if (!last) return true;
      const f = s * p.d, v0 = Number(last.v), v1 = Number(p.v);
      return f - lim * p.t <= gm + lim + TOL && f - s * last.d >= -TOL &&
        !(v0 > 0 && v1 > 0 && Math.abs(v1 - v0) > aMax * (p.t - last.t + 1));
    };
    const fits = (p, n) => fitsAfter(p, n ? gMin[n - 1] : Infinity, n ? kept[n - 1] : null);
    const keep = p => { const g = s * p.d - lim * p.t; gMin.push(kept.length ? Math.min(gMin[kept.length - 1], g) : g); kept.push(p); };
    // w 依序接在 kept[0..n-1] 後面全部合規？（不改 kept）
    const chainFits = (w, n) => {
      let gm = n ? gMin[n - 1] : Infinity, last = n ? kept[n - 1] : null;
      for (const p of w) {
        if (!fitsAfter(p, gm, last)) return false;
        gm = Math.min(gm, s * p.d - lim * p.t); last = p;
      }
      return true;
    };
    for (const p of pts) {
      if (prevT != null && p.t - prevT >= PHYS_GAP_SEC) skipLeft = PHYS_GAP_SKIP;
      prevT = p.t;
      if (skipLeft > 0) { skipLeft--; continue; }
      seen++;
      const n = kept.length;
      if (fits(p, n)) { run = 0; tail.length = 0; tailCounted.length = 0; still = null; keep(p); continue; }
      if (n && p.t - kept[n - 1].t <= PHYS_BACK_SEC && fits(p, n - 1)) {
        dropped++; kept.pop(); gMin.pop(); run = 0; tail.length = 0; tailCounted.length = 0; still = null; keep(p); continue;
      }
      // 停著不動：在原地 TOL 以內、到達原地 PHYS_STILL_SEC 秒以上 → 略過；里程不是有限數字的點一律計入、也當新的原地。
      const near = still && Math.abs(p.d - still.d) <= TOL;
      const counted = !(near && p.t - still.t >= PHYS_STILL_SEC);
      if (counted) dropped++; else seen--;
      if (!near) still = p;
      tail.push(p); tailCounted.push(counted);
      if (++run <= PHYS_DROP_RUN || run % (PHYS_DROP_RUN + 1)) continue;
      const w = tail.slice(-(PHYS_DROP_RUN + 1));
      for (let k = n - 1; k >= 0 && lookLeft-- > 0 && w[0].t - kept[k].t <= PHYS_LOOK_SEC; k--) {
        if (!chainFits(w, k + 1)) continue;
        const wCounted = tailCounted.slice(-w.length).filter(Boolean).length;
        dropped += n - 1 - k - wCounted;
        seen += w.length - wCounted;
        kept.length = gMin.length = k + 1;
        for (const x of w) keep(x);
        run = 0; tail.length = 0; tailCounted.length = 0; still = null;
        break;
      }
    }
    return dropped > Math.max(PHYS_DROP_MIN, PHYS_DROP_SHARE * seen) ? null : kept;
  };
  // 淨位移：收下的點首末要往 dir 的方向走，不能整體往後退超過 TOL。
  // dir 是 assembleTrip 拿原始的首末里程判的，而開頭兩點不收、壞點會丟，所以原始首末定出的方向不一定是收下的點真的走的方向。
  // 相鄰兩點之間的往後檢查有容差；收下的點每一步都在容差內、整體卻往後退時，覆蓋段會記在錯的方向，
  // 所以另外要求首末的淨位移不能往後超過 TOL。
  // 原始方向判死、或整體往後退時，換另一個方向重判一次，那個方向成立（沒判死、淨位移也不往後）就改用它，兩個方向都不成立才判 impossible_physics：
  // 原始首末定錯方向的誠實錄程——站停錄程開頭偏遠、之後 GPS 慢慢飄過 50 m（停靠卡整趟站著不動）、錄程最後一點是進隧道前的舊位置——
  // 不能因此判可疑；方向改由收下的點決定，偽造者本來就能用原始首末挑方向，換方向重判不給它多的能力，覆蓋段則從此一定記在軌跡真的走的方向。
  // 🔴「原始方向判死」也要換：行進中的錄程在反方向上每一步都是往後退，一步 Δt≥2 秒（台鐵 25 m/s 以上）或高鐵任何一步
  // 就退超過 50 m，原始方向先判死——舊版只在「沒判死、只是淨位移往後」時才換，最後一點是舊位置的行進錄程兩個方向都 100% 判可疑。
  const net = (k, s) => k.length < 2 ? 0 : s * (k[k.length - 1].d - k[0].d);
  let kept = physics(sgn), dir = trip.dir;
  if (!kept || net(kept, sgn) < -TOL) {
    const alt = physics(-sgn);
    kept = alt && net(alt, -sgn) >= -TOL ? alt : null;
    dir = sgn === 1 ? 1 : 0;
  }
  if (!kept) return { pass: false, code: 'impossible_physics' };
  // 第四重：都卜勒一致性。coords.speed 是都卜勒量測不是位置微分，真實資料兩者會有適度差異；
  // 兩者過度一致才可疑：相關係數高到接近 1、而且兩者逐點的差（中位數）小到只剩上傳端的取整誤差，才判。
  // 🔴 只看相關係數會誤殺高速錄程：相關係數由整趟速度的變異量支配，高鐵 0–83 m/s 的變異大到誠實 GPS 的位置微分雜訊
  // （每秒 1 m/s 上下）幾乎不影響它——照 App 形狀模擬，GPS 乾淨的高鐵誠實錄程相關係數中位數 0.9985–0.9987，三到七成被判可疑。
  // 上傳端的取整：d 到 0.1 m、v 到 0.01 m/s；兩者本來相同時，Δt＝1 秒的逐點差最多約 0.1 m/s（0.105）。
  // 所以再加一條逐點差的中位數 ≤ dopplerResidMaxMps（0.0625 m/s）：誠實錄程的位置微分雜訊遠大於它，只會比舊版少判、不會多判。
  // 🔴 門檻原本是 0.5，後來量到 GPS 平滑的誠實錄程（位置晃 ±0.3 m 以內）逐點差中位數只有 0.1–0.5，
  // 五到六成仍被判；改 0.0625（二進位下精確，判準的邊界才比得出「剛好」）後模擬誤殺約 0。
  // 門檻只用模擬校過；真的裝置有沒有「速度就是位置微分」的（例如沒有都卜勒時由定位差算速度），要用真錄程看。
  // 設定檔一定要有這個鍵：verify_bounty_rules 的 R9 釘住它，缺鍵時閘門先紅。
  // 🔴 位置一點沒動的點對不算，不管回報的速度是多少：車停著時定位常被凍住，
  // 速度報 0 或很小的數，這種點對的逐點差就是那個小數；停久一點就佔掉一半以上，中位數跟著掉到門檻以下——
  // 起點或月台上等 10–20 分鐘再開出的誠實錄程，大半被判可疑。位置沒動的點對不帶這一重要看的資訊；剩下的點對要 30 對以上才判。
  // 先前只排除「速度剛好 0」的，凍住時回報小數速度的裝置照樣被誤殺，所以改成只看位置。
  // 🔴 這一重目前只記錄、不判可疑：先收真機資料再決定門檻。條件成立時照常放行，回傳的 shadow 標記由 verdictOf 寫進 reject_code。
  let shadow = null;
  const a = [], b = [];
  for (let i = 1; i < kept.length; i++) {
    const dt = kept[i].t - kept[i - 1].t;
    if (dt <= 0 || !Number.isFinite(kept[i].v)) continue;
    if (kept[i].d === kept[i - 1].d) continue;
    a.push(kept[i].v); b.push(Math.abs(kept[i].d - kept[i - 1].d) / dt);
  }
  if (a.length >= 30) {
    const mA = a.reduce((s, x) => s + x, 0) / a.length, mB = b.reduce((s, x) => s + x, 0) / b.length;
    let sab = 0, sa = 0, sb = 0;
    for (let i = 0; i < a.length; i++) { const x = a[i] - mA, y = b[i] - mB; sab += x * y; sa += x * x; sb += y * y; }
    const corr = (sa > 0 && sb > 0) ? sab / Math.sqrt(sa * sb) : 0;
    if (corr > R.dopplerCorrMax && median(a.map((x, i) => Math.abs(x - b[i]))) <= R.dopplerResidMaxMps) shadow = 'doppler_too_clean';
  }
  // 第二重（對得上當時的誤點紀錄）不做：這一關需要「那一天那一班的表定時刻」，現在沒有可靠來源。
  // 改由每段的人數門檻與每日籌碼上限兜底。
  return { pass: true, code: null, pts: kept, dir, shadow };
}
// 品質閘：決定資料採不採用，不決定給不給章。每一項都有可以告知的原因與可以行動的建議
// （文案在 data/bounty_rules.json 的 qualityText，前端錄製當下用的是同一份）。
// 順序照規格 §7 那張表：先講使用者控制得了的（精確位置、遮蔽、取樣頻率），再講環境的。
// rawPts：防偽閘收下之前的原始點，只給斷訊檢查用（理由見下面那一行）；不給就跟 trip.pts 一樣。
// 斷訊兩邊的里程接起來算的上限：收下的點之間斷超過 20 分鐘、里程動了超過 200 m 就不接（見 bountyKeptSegments）。
const BOUNTY_BRIDGE_MAX_SEC = 1200, BOUNTY_BRIDGE_IDLE_M = 200;
// 收下的點在「斷超過 BOUNTY_BRIDGE_MAX_SEC、里程又動了超過 BOUNTY_BRIDGE_IDLE_M」的地方切段，回 [{ lo, hi, t0, t1 }]（段內里程最小／最大，公尺；段首、段尾時刻）。
// 點數的里程是各段範圍接起來之後的總長（bountyLineMeters），斷訊那一段的里程不給：速度上限只限「跑不跑得到」，不限人有沒有在這班車上——
// 錄兩段各 6 分鐘、中間關掉 3 小時、相隔 185 km 的話，只拿得到那兩段各自的里程（10-30 複審的情境）。
// 🔴 2026-11-02 起切段、不再整條判 underground：10-30 加這道上限時正式庫在移動中的斷訊最長 5.2 分鐘，之後出現 27–100 分鐘的真斷訊
// （南迴隧道群 27 分、海線手機 29 分沒回報、觀光列車停站），整條線一起作廢，前後錄得再好也 0 點。
// 月台上等車、里程沒動的長斷訊不切。點須依時間排序（防偽閘收下的點就是）。
function bountyKeptSegments(pts) {
  const segs = [];
  let cur = null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], d = Number(p.d);
    if (!cur || (p.t - pts[i - 1].t > BOUNTY_BRIDGE_MAX_SEC && Math.abs(d - Number(pts[i - 1].d)) > BOUNTY_BRIDGE_IDLE_M)) {
      cur = { lo: d, hi: d, t0: Number(p.t), t1: Number(p.t), pts: [] };
      segs.push(cur);
    } else { if (d < cur.lo) cur.lo = d; if (d > cur.hi) cur.hi = d; cur.t1 = Number(p.t); }
    cur.pts.push(p);
  }
  return segs;
}
// 一串 [a, b] 區間聯集的總長（重疊的只算一次；相隔不到 joinM 的兩段接起來、中間也算）；不是有限數字、或 b < a 的區間不算。
function bountyUnionLen(ivs, joinM = 0) {
  const s = ivs.filter(x => x && Number.isFinite(x[0]) && Number.isFinite(x[1]) && x[1] >= x[0]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let len = 0, lo = null, hi = null;
  for (const [a, b] of s) {
    if (hi === null || a > hi + joinM) { if (hi !== null) len += hi - lo; lo = a; hi = b; }
    else if (b > hi) hi = b;
  }
  return hi === null ? 0 : len + hi - lo;
}
// 一條線各段（{ lo, hi, t0, t1 }：里程範圍與時刻範圍，時刻已在同一個基準）的里程：依時刻排序，前後兩段接成一段的條件與切段同一條——
// 里程相隔不到 BOUNTY_BRIDGE_IDLE_M（沒動），或時間上斷不到 BOUNTY_BRIDGE_MAX_SEC、而且中間那段里程在速度上限內跑得到
// （cap：這條線的速度上限 m/s；上界同防偽閘的往前上界：上限×1.15×（Δt＋1）＋50 m）。接完再取聯集，重疊的只算一次。
// 組內的段本來就在「斷超過上限、又動了」的地方切開，所以接不回去；這條主要管前後兩發：分批上傳的接縫（每一發開頭兩點不收，高鐵一秒 80 m 以上，
// 接縫常超過 200 m）照接，相隔幾小時、或時間重疊卻相隔幾公里（兩台裝置併進同一個帳號）的不接——舊版取全部範圍的最小到最大，都會接起來。
// 時刻讀不出來的段只照里程接。
function bountyLineMeters(ivs, cap) {
  const T = x => Number.isFinite(x.t0) ? x.t0 : Number.MAX_VALUE;
  const s = ivs.filter(x => x && bountyDRange(x.lo, x.hi)).sort((a, b) => T(a) - T(b));
  const pieces = [];
  let cur = null;
  for (const x of s) {
    const lo = Number(x.lo), hi = Number(x.hi), dt = x.t0 - (cur ? cur.t1 : NaN), dd = cur ? Math.max(lo - cur.hi, cur.lo - hi) : NaN;
    if (cur && (dd <= BOUNTY_BRIDGE_IDLE_M || (dt <= BOUNTY_BRIDGE_MAX_SEC && dd <= cap * 1.15 * (Math.max(0, dt) + 1) + 50))) {
      cur.lo = Math.min(cur.lo, lo); cur.hi = Math.max(cur.hi, hi);
      if (Number.isFinite(x.t1) && !(x.t1 <= cur.t1)) cur.t1 = x.t1;
    } else { cur = { lo, hi, t1: Number.isFinite(x.t1) ? x.t1 : NaN }; pieces.push(cur); }
  }
  return bountyUnionLen(pieces.map(p => [p.lo, p.hi]), BOUNTY_BRIDGE_IDLE_M);
}
function qualityGate(trip, ctx, rules, rawPts = trip.pts) {
  const Q = rules.quality, pts = trip.pts;
  if (!trip.trainNo) return { pass: false, code: 'unknown_train' };
  if (pts.length < 10) return { pass: false, code: 'too_short' };
  const accs = pts.filter(p => p.acc != null).map(p => Number(p.acc)).filter(Number.isFinite);   // 沒有精度（null）不算：Number(null) 是 0（見 sanitizeSamples）
  const accMed = median(accs);
  // 精確位置被關：誤差不只大，而且「平坦」——真實的遮蔽會忽好忽壞，關掉精確位置是恆定的粗略值
  if (accMed > Q.accMedianPreciseOffM) {
    const [accLo, accHi] = bountyMinMax(accs);                 // 不用 Math.max(...accs)：見 bountyMinMax
    const spread = accs.length ? (accHi - accLo) : 0;
    if (spread < accMed * 0.25) return { pass: false, code: 'precise_off' };
    return { pass: false, code: 'acc_blocked' };
  }
  if (accMed > Q.accMedianBlockedM) return { pass: false, code: 'acc_blocked' };
  const gaps = [];
  for (let i = 1; i < pts.length; i++) gaps.push(pts[i].t - pts[i - 1].t);
  if (median(gaps) > Q.sampleGapMedianSec) return { pass: false, code: 'too_sparse' };
  // 斷訊（超過 noFixGapSec 沒有定位）：覆蓋率在斷訊處切段算（bountyCoverage），沒有任何一段夠覆蓋才判 underground。
  // 🔴 2026-10-30 起不再「任何一段斷訊就整趟 underground」：正式庫的斷訊落在萬華、浮洲、臺北、臺南的地下段與三義的隧道，
  // 穿過這些地方的西部幹線錄程（26–103 km）地面上錄得再好也整趟不採用。地下那一段照樣沒有覆蓋（斷訊兩邊的點不湊成同一段）。
  // 點數的里程是防偽閘收下的點切段後各段範圍的聯集（bountyKeptSegments）：跨過短斷訊的那一段受同一個速度上限約束（任兩點都比）；
  // 斷超過 BOUNTY_BRIDGE_MAX_SEC 又在移動的斷訊不接、那一段不給，但兩邊照算（2026-11-02 前這種斷訊整條判 underground）。
  // 切段看收下的點不看原始的點：中間塞幾個會被防偽閘丟掉的點，原始的點就沒有長斷訊。
  // 尖峰時段表跟判定端（bountyVerifyTrain）同一份：coverageOf 平日沒有這張表就不列停靠段，
  // 舊版這裡沒帶，平日只錄到停靠的錄程判 too_short、假日同一趟卻是 ok，判定端存的覆蓋段裡又明明有那個停靠段。
  const cov = ctx.line ? bountyCoverage(trip, rawPts, ctx.line, rules, ctx.peakHoursBySys) : [];
  if (!cov.some(c => c.cov >= Q.segCoverageMin)) {
    const gap = rawPts.some((p, i) => i && p.t - rawPts[i - 1].t > Q.noFixGapSec);
    return { pass: false, code: gap ? 'underground' : 'too_short' };
  }
  return { pass: true, code: null };
}
// 覆蓋率，在斷訊處切段算：原始的點（rawPts）相鄰兩點超過 noFixGapSec 的地方切開收下的點（trip.pts），
// 每一段各自跑 coverageOf，同一個鍵留覆蓋率最高的那一段。斷訊看原始的點、不看收下的點：防偽閘在每個 Δt≥10 秒的斷點之後
// 不收頭兩點，用收下的點會把剛好 noFixGapSec 的隧道多算 2 秒。
function bountyCoverage(trip, rawPts, line, rules, peakHoursBySys) {
  const cuts = [];
  for (let i = 1; i < rawPts.length; i++) if (rawPts[i].t - rawPts[i - 1].t > rules.quality.noFixGapSec) cuts.push(rawPts[i].t);
  const parts = [[]];
  let c = 0;
  for (const p of trip.pts) {
    while (c < cuts.length && p.t >= cuts[c]) { c++; parts.push([]); }
    parts[parts.length - 1].push(p);
  }
  const best = new Map();
  for (const pts of parts) {
    if (!pts.length) continue;
    for (const x of coverageOf({ ...trip, pts }, line, rules, peakHoursBySys)) {
      const k = `${x.kind}|${x.key}`, o = best.get(k);
      if (!o || x.cov > o.cov) best.set(k, x);
    }
  }
  return [...best.values()];
}
// 三態。🔴 順序固定：先防偽、後品質。防偽決定「給不給章」，品質決定「資料採不採用」。
// unusable 那一支的每一件事都要與 ok 相同，只有計不計入下架門檻不同——規格 §11 明說這是最容易寫錯的地方。
// 防偽閘只記錄、不判的那一重（ig.shadow）照樣寫進 rejectCode，verdict 不受影響：ok 與 unusable 的列也可能帶它。
function verdictOf(ig, qg) {
  if (!ig.pass) return { verdict: 'suspect', qualityCode: null, rejectCode: ig.code };
  const shadow = ig.shadow || null;
  if (!qg.pass) return { verdict: 'unusable', qualityCode: qg.code, rejectCode: shadow };
  return { verdict: 'ok', qualityCode: null, rejectCode: shadow };
}

// 測試專用重置:bountyRulesMem／bountyUnitsMem 是模組層級快取(各自宣告處已有註解),同一個
// process 內對同一份 env 內容只讀一次。正式環境每次 cron 呼叫都是全新 isolate,快取不會跨呼叫
// 殘留,沒有這個問題;但同一支測試檔案若想在不同情境間換 ASSETS 內容重跑 bountyVerifyCron,
// 第二個情境會讀到第一個情境快取住的舊值(Task 2 report 風險 #4、Task 5 report 風險 #1 都提過
// 這個設計)。供測試在切換情境前呼叫清空,不供正式流程使用,production 路徑不 import 這個函式。
function bountyResetMemCaches() {
  bountyRulesMem = null; bountyUnitsMem = null;
  for (const k of Object.keys(cloudRideAssetMem)) delete cloudRideAssetMem[k];      // 雲端搭乘的班表資產快取（見 cloudRideAsset）
  traCarMem = null;                                                                  // 集章的台鐵車種名對照（見 traCarOf）
}

// ── 路段懸賞 v2：每段去重人數 ＋ 籌碼入帳（都由 bountyVerifyCron 呼叫）──────────────────────
// 這一班車（ok 的線組）的每個覆蓋段登記一次「這個人交過 ok」，並讓該段的 distinct_ok_users 只在「第一次」+1。
// 整班車一個 batch（單一交易）：①「還沒登記過的段」+1、② 登記、③ 人數已達門檻的段寫 covered_at（門檻依系統家族，一個家族一句）。
// 🔴 語句順序有意義：先「沒登記過才 +1」、再登記。反過來寫的話，「沒登記過」永遠是 false，計數永遠不動。
// 同一筆交易，就不會出現「登記寫進去了、計數卻沒加」的半套狀態——那種狀態重跑補不回來：登記已經在了，
// 之後每次都是「登過了」，這一段的人數就永遠少一個。
// +1 落在該 seg_key 的「所有列」（不同車種／方向／時段各一列）：人數是「段」的屬性，不是單位的屬性。
// 收滿也是「段」的屬性：登記完的同一個 batch 裡，該 seg_key 底下 distinct_ok_users 已達門檻的每一列（不同車種、
// 另一個方向、不同時段）一起寫 covered_at。只動這一趟覆蓋到的 seg_key——別的段就算人數也剛好夠，這一趟沒經過就不動它。
// 🔴 不能只寫「被計功的那一列」：人數是按 seg_key 計的，收滿卻按列寫，會讓同一段的別種車種列永遠留在板上、
// 而該段的人數早就過了門檻，而且沒有任何錯誤訊息。
// 🔴 身分在每一句裡當場解析（BOUNTY_WHO_SQL，從 who 再解析一跳）：cron 讀樣本與這裡登記之間，這個 token 可能剛好被併進 uid（POST /api/bounty-merge）。
// 拿讀到的舊 token 直接登記，貢獻列會掛在已併掉的 token 名下——uid 自己若也交過同一段，人數就多算 1。
// 🔴 每一句都帶租約圍欄（BOUNTY_VERIFY_HELD）與「樣本還在」（BOUNTY_VERIFY_PENDING）：被下一發接手之後不再登記；
// 判定途中帳號被刪（樣本已刪）時，不替已刪的帳號登記貢獻。
// 段鍵以一個 JSON 陣列帶進去（json_each），不論幾段都是固定幾句（舊版一段三句、26 段一個 batch，一條長線要好幾個子請求）。
async function bountyRegisterContrib(env, rules, who, segKeys, now, fence) {
  const keys = [...new Set(segKeys)];
  if (!keys.length) return;
  const GUARD = BOUNTY_VERIFY_HELD + BOUNTY_VERIFY_PENDING;
  const g = [BOUNTY_VERIFY_LEASE_KEY, fence.lease, fence.ids, fence.n];
  const stmts = [
    env.DELAY_DB.prepare('UPDATE bounty_board SET distinct_ok_users = distinct_ok_users + 1 WHERE seg_key IN (SELECT value FROM json_each(?))' +
      ' AND NOT EXISTS (SELECT 1 FROM bounty_seg_contrib c WHERE c.seg_key = bounty_board.seg_key AND c.actor = ' + BOUNTY_WHO_SQL + ')' + GUARD
    ).bind(JSON.stringify(keys), who, who, ...g),
    env.DELAY_DB.prepare('INSERT OR IGNORE INTO bounty_seg_contrib (seg_key,actor,first_ok_at) SELECT value, ' + BOUNTY_WHO_SQL + ', ? FROM json_each(?) WHERE 1' + GUARD
    ).bind(who, who, now, JSON.stringify(keys), ...g),
  ];
  const byNeed = new Map();                                   // 設定檔沒有這個家族的 coverDistinct 鍵（need＝0）：不發，走逐列的舊路徑（見 bountyVerifyTrain）
  for (const k of keys) { const need = bountyDistinctNeed(rules, k); if (need > 0) (byNeed.get(need) || byNeed.set(need, []).get(need)).push(k); }
  for (const [need, ks] of byNeed) stmts.push(env.DELAY_DB.prepare(
    'UPDATE bounty_board SET covered_at = COALESCE(covered_at, ?) WHERE seg_key IN (SELECT value FROM json_each(?)) AND distinct_ok_users >= ?' + GUARD
  ).bind(now, JSON.stringify(ks), need, ...g));
  await env.DELAY_DB.batch(stmts);
}
// 這一段收滿要幾位不同的人。回 0＝設定檔沒有這個家族的 coverDistinct 鍵（設定檔還沒升到 v2）。
// 🔴 coverDistinct 的鍵是「系統家族」（TRA／THSR），seg_key 第一段是 SYS_DEFS 的 id（tra_sched…），
// 兩者不同層次，一定要先過 BOUNTY_SYS_BUCKET 才查得到（同 integrityGate 的 speedCapMps）。
// 直接拿 sys id 去查會恆常 undefined——這個專案在這個查表上已經踩過三次。
function bountyDistinctNeed(rules, segKey) {
  const n = Number(rules.coverDistinct && rules.coverDistinct[BOUNTY_SYS_BUCKET[bountySegLine(segKey).sys]]);
  return n > 0 ? n : 0;
}

// 「前次線組」（遲傳合併判）：這一班車先前已判定過（verdict 不是 pending）的樣本，SQL 已經依 sys|ln_id 彙總成一條線一列
// （見 bountyVerifyTrain 的前次查詢：worst、最早／最晚的樣本時間 t0／t1）。
// 只給 bountyCreditTripChips 做籌碼判斷用——不重新登記去重、不重新標記、不給點數（那些在它自己那一發都做過了）。
//   ・verdict：該組最壞的——有 suspect 就 suspect，否則有 ok 就 ok，否則 unusable（同一條線先後兩發判出不同結果時，寧可保守）。
//   ・trip.pts：只有最早與最晚兩個時間（籌碼只用得到整班長度）；那條線沒有讀得出時間的點就是空的。跨午夜的組用 u0／u1（見前次查詢）。
//   ・cov 一律空：籌碼判斷只拿覆蓋段來看「落在哪一條線」（偏遠 ×2），而覆蓋段一定落在那一組自己的線上
//     （coverageOf 的鍵是 line.sys|line.lnId 開頭，line 就是用這一組的 sys|ln_id 查的），ok 的組沒有覆蓋段時本來就退回自己的 sys|ln_id——
//     結果相同，所以不把 segs 讀回來（segs 每列都帶整組的覆蓋段、列數沒有上界，一個帳號併十台裝置就是 75 MB）。
//   ・dr：該組 ok 列在判定當下寫下的「防偽閘收下的點」各段沿線里程範圍（SQL 的 ivs＝ok 列依 kept_d0:kept_d1 分段，兩欄都是數字才算），
//     一段一個 { lo, hi, t0, t1 }（t0／t1 是那一段各列樣本的最早與最晚時刻；這條線跨午夜就用 u0／u1，與 trip.pts 同一個基準）；
//     籌碼照 bountyLineMeters 接段，不取最小與最大（2026-11-02 前取的是最小與最大，長斷訊兩邊、前後兩發中間沒錄到的里程都會被接起來）。
//     不讀原始 payload：防偽閘不收的點（開頭兩點、斷點後兩點、丟掉的孤立壞點）不能因為分在前一發判就被算進移動距離；
//     unusable／suspect 列不寫 kept_d0／kept_d1，也就不貢獻。缺值是 null，不會因此多發。
function bountyPriorGroups(rows) {
  return rows.map(r => {
    const wrap = r.t0 != null && Number(r.t1) - Number(r.t0) > BOUNTY_HALF_DAY_SEC;
    const tn = x => x === '' || x == null ? NaN : Number(x);
    const dr = String(r.ivs == null ? '' : r.ivs).split(',').map(x => {
      const [lo, hi, t0, t1, u0, u1, q0, q1, lm, lmMin] = x.split(':'), d = bountyDRange(lo, hi);
      // 有收下點的時刻（q）就用它：原始時刻含防偽閘丟掉的雜點，段尾一個雜點落在斷訊中間就會把段拉近下一段、接起長斷訊（0019 的說明）。
      // q 可能是加過一天的值，跟其他段一起在 bountyCreditTripChips 的 bountyUnwrapMidnight 再認一次午夜。
      const kept = Number.isFinite(tn(q0)) && Number.isFinite(tn(q1));
      const late = Number.isFinite(tn(lm)) && Number.isFinite(tn(lmMin)) ? { m: tn(lm), maxMin: tn(lmMin) } : undefined;
      return d && { lo: d[0], hi: d[1], t0: kept ? tn(q0) : tn(wrap ? u0 : t0), t1: kept ? tn(q1) : tn(wrap ? u1 : t1), late };
    }).filter(Boolean);
    return {
      dr: dr.length ? dr : null,
      trip: { sys: r.sys, lnId: r.ln_id, pts: r.t0 == null ? [] : wrap ? [{ t: r.u0 }, { t: r.u1 }] : [{ t: r.t0 }, { t: r.t1 }] },
      v: { verdict: Number(r.worst) === 2 ? 'suspect' : Number(r.worst) === 1 ? 'ok' : 'unusable' },
      cov: [],
    };
  });
}

// 沿線里程範圍 [lo, hi]：兩端都是有限數字而且 hi ≥ lo 才算，否則 null（不參與移動距離）。
function bountyDRange(lo, hi) {
  if (lo == null || hi == null) return null;
  const a = Number(lo), b = Number(hi);
  return Number.isFinite(a) && Number.isFinite(b) && b >= a ? [a, b] : null;
}

// 一班車（同一個 actor＋tripDate＋trainNo）＝一趟＝最多入帳一次錄程點數。回傳這一趟實際入帳的點數（0＝沒入帳）。
// 直通車會跨線（高雄→臺東＝屏東線＋南迴線）：判定、覆蓋段、去重登記都一條線一組（見 bountyVerifyCron），
// 點數則等整班車所有線組都判完，才在這裡整班算一次（v3：沿線 1 公里 1 點，見 scripts/bounty_chips_core.mjs 的 tripPoints）：
//   ・判定：任何一條線 ok，這班車就算 ok；🔴 但任何一條線 suspect（防偽閘不過）整班就是 0 點——
//     單獨一條線的趟被判 suspect 本來就是 0 點，整班車不能因為另一條線 ok 就照發（suspect 那段的時間也不該被算進長度）。
//   ・里程：每條 ok 線各自的收下範圍（見下面 span），各線套自己的偏遠倍率（remoteLines）與活動倍率，再加總。
//   ・長度：整班車所有批次（不分線）樣本 t（台北當日秒，跨午夜的加一天）的 max−min，扣掉這一發各組原始的點裡的斷訊——兩條線各自不到 minTripSec、合起來夠長也算。
// 🔴 遲傳：groups 是「這一發 cron 才讀到的（pending）線組」，prior 是「這一班車先前已判定過的線組」（前次線組，見 bountyPriorGroups）。
// 車上沒訊號、隔天早上才開 App 的話，一班車前半段已在前一發判完（當時不到 minTripSec → 0 顆），後半段這一發才到；
// 只看這一發的批次，整班車一點都拿不到。點數判斷（任一 ok、suspect 否決、各線里程、整班長度）一律把兩邊合起來看；
// 前次線組只參與這個判斷——不重新登記去重、不重新標記、不給 v1 的貢獻點數（那些在它自己那一發已經做過）。
// 🔴 前半段當時已入帳的話，這一發不再寫一列錄程（「這班車入過帳沒」照舊擋住），改寫一列補差額（見下面的 topTail）：
// 整班重算的點數減掉這班車已入帳的（錄程列＋之前的補差額），照樣吃每日上限。2026-11-02 前不補，後半段隔天才傳上來的就白錄了
// （正式庫 10-30 有 4 班：448 入帳 63、整班該 207；高鐵 0152 入帳 156、整班該 330 上下）。重算比較少就不寫，不追回。
// 🔴 與看板有沒有這一段無關：板上沒有任何單位、或那一段已收滿下架，合格趟照發（滿板仍發點數）。
// 🔴 錄程列本身不看通行證：通行證的錄程加成另寫一列（見 bountyCreditPlusBonus），錄程列的數額、每日上限都不變。
// 模擬器整班車不入帳的判斷在呼叫端（bountyVerifyCron，連去重登記與看板一併跳過），不在這裡。
// groups 是這一班車每一條線的 { trip, v, cov }：trip 是 assembleTrip 的結果、v 是這條線的判定、cov 是這條線 ok 的覆蓋段。
// who：這班車記在誰名下（bountyVerifyTrain 解析的，寫入那一句會再當場解析一跳）；fence：租約與「樣本還在」的綁定值（見 bountyVerifyTrain）。
// stat：這一發的統計（加成點數記在 stat.plus；也是 bountyPlusPct 每發一份快取的鍵）。
// 回這一趟入帳的錄程點數；回 null＝通行證資格查不完整、什麼都沒寫。
// obs：這班車的官方逐站誤點讀數 [{ t, delay }]（bountyVerifyTrain 跟前次線組同一個 batch 讀的，見 bountyLateObs）；誤點車加成與救援章用（契約第 10 節）。
async function bountyCreditTripChips(env, rules, groups, prior, now, who, fence, stat, obs = []) {
  const chips = rules.chips;
  const all = groups.concat(prior);
  if (all.some(g => g.v.verdict === 'suspect')) return 0;
  const oks = all.filter(g => g.v.verdict === 'ok');
  if (!oks.length) return 0;
  // 跨午夜：各組各自已經加過一天（assembleTrip／前次查詢的 u0、u1），但「前半段在午夜前判完、後半段午夜後才到」的兩組各自都沒跨，
  // 合起來才跨——所以合併之後再認一次（同一條 bountyUnwrapMidnight）；不然整班長度會是二十幾小時，不到 minTripSec 的短趟也發點數。
  const ts = bountyUnwrapMidnight(all.flatMap(g => g.trip.pts.map(p => ({ t: Number(p.t) }))));
  let lo = Infinity, hi = -Infinity;
  for (const { t } of ts) { if (t < lo) lo = t; if (t > hi) hi = t; }
  // 🔴 斷訊的時間不算：這一發每一組原始的點裡超過 noFixGapSec 的斷訊（g.gap）從整班長度扣掉。斷訊不再整趟判 underground（見 qualityGate），
  // 不扣的話，錄程前或後多送幾個很久以前／以後的點，不到 minTripSec 的短趟也能入帳。
  // 前次線組只有最早與最晚兩個時間、看不到裡面的斷訊，照舊整段算；同一段時間兩組都有斷訊（線來回切換）會多扣，只會少給。
  const durationSec = hi >= lo ? Math.max(0, hi - lo - groups.reduce((s, g) => s + (g.gap || 0), 0)) : 0;
  // 各線里程：同一條線（sys|ln_id）所有 ok 線組（這一發與前次）收下的點的各段里程範圍（g.dr，一段一個 [lo, hi]），取聯集之後的總長。
  //   ・只看 ok 的組、只看防偽閘收下的點：只看 ok 發次的收下點，同一條線各發的 ok 範圍合起來算（分幾次上傳本身不影響；單獨判成不採用的一發不計入）——前次組用判定當下寫下的
  //     kept_d0／kept_d1（見 bountyPriorGroups），與這一發的收下點同一個基準。
  //   ・同一條線前後兩發合起來看（前半 600 m、後半 600 m 合起來 1200 m），不是各組跨距取最大。
  //   ・🔴 照 bountyLineMeters 接段，不是全部範圍的最小到最大（2026-11-02 起）：長斷訊切開的兩段（bountyKeptSegments）、
  //     前後兩發之間斷太久或速度上跑不到的不接起來；分批上傳的接縫照接。各段的時刻先合起來再認一次午夜（同上面的整班長度）。
  //   ・不同線先各自算再相加：各線的里程基準不同，不能拿兩條線的里程相減。整趟停在一站不給（chips.minTripMoveM）看的也是加總。
  //   ・偏遠倍率看這條線自己的 sys|ln_id（與 remoteLines 同一種鍵；覆蓋段一定落在那一組自己的線上，見 bountyPriorGroups）。
  const ivs = new Map(), ends = [];
  for (const g of oks) {
    if (!g.dr) continue;
    const k = `${g.trip.sys}|${g.trip.lnId}`;
    for (const x of g.dr) {
      const iv = { lo: x.lo, hi: x.hi, a: { t: x.t0 }, b: { t: x.t1 }, segment: x };
      for (const e of [iv.a, iv.b]) if (Number.isFinite(e.t)) ends.push(e);
      (ivs.get(k) || ivs.set(k, { sys: g.trip.sys, list: [] }).get(k)).list.push(iv);
    }
  }
  bountyUnwrapMidnight(ends);
  // 這次錄到的部分即使尚未達到整趟長度門檻，也要保留實際移動的誤點里程供後續補傳合算。
  const boost = crowdBoostRule(chips);
  for (const { sys, list } of ivs.values()) {
    if (sys !== boost?.sys || !obs.length) continue;
    for (const { segment: s, a, b } of list) {
      if (!s.pts || s.hi <= s.lo) continue;
      const r = lateShare([{ ...s, t0: a.t, t1: b.t }], obs, boost.minLateMin);
      s.late = { m: r.lateM, maxMin: r.maxMin };
    }
  }
  const capOf = sys => rules.integrity.speedCapMps[BOUNTY_SYS_BUCKET[sys]] || rules.integrity.speedCapMps.default;
  const lines = [...ivs].map(([key, { sys, list }]) =>
    ({ key, m: bountyLineMeters(list.map(x => ({ lo: x.lo, hi: x.hi, t0: Number(x.a.t), t1: Number(x.b.t) })), capOf(sys)) }));
  const { tripDate, trainNo } = groups[0].trip;
  const raw = tripPoints({ verdict: 'ok', durationSec, day: tripDate, lines }, chips);
  if (!(raw > 0)) return 0;
  // 搭乘集章：這趟有點數（合格）就記一趟，不看當天是不是已經領滿上限（見 bountyLogRide）。寫在通行證資格之前：
  // 資格查不完整時整班留 pending、下一發重判，這一列由主鍵＋OR IGNORE 擋重複。
  // 路線章（2026-12-08）：這一趟判定 ok、而且收下了里程的每一條線（同系統的線 id，排序、逗號接起來，存進 ride_log.lines）。
  const sysPre = `${groups[0].trip.sys}|`;
  const okLines = [...new Set(lines.filter(l => l.m > 0 && l.key.startsWith(sysPre)).map(l => l.key.slice(sysPre.length)))].sort().join(',');
  // 誤點車（2026-12-10，契約第 10 節）：這一趟回報時那班車晚 ≥ minLateMin 分的那部分里程，算加成點數（下面另寫一列）、記進搭乘紀錄（誤點救援章）。
  const late = bountyLateOf(chips, groups[0].trip.sys, tripDate, ivs, lines, raw, obs);
  await bountyLogRide(env, groups[0].trip, who, now, fence, okLines, late.min);
  // 通行證錄程加成：這趟有點數才查資格（不合格的趟不打 RevenueCat），而且在寫帳本之前查——查不完整就回 null，
  // 呼叫端整班留 pending：錄程列一寫、這班標成已判定，就不會再判，少給的加成補不回來，所以不能當成沒有通行證照寫。
  const plusPct = await bountyPlusPct(env, rules, who, stat);
  if (plusPct === null) return null;
  // 入帳只有一句：身分、這班車入過帳沒、當日已領幾點、租約、樣本還在不在，全部在寫入的那一句裡當場看，查與寫之間沒有空隙。
  //   ・身分 w：從 who 再解析一跳（BOUNTY_WHO_SQL）。cron 讀完樣本之後、走到這裡之前，這個 token 可能剛好被併進 uid——
  //     帳本列、查重、每日上限一律用「此刻的」身分，不然點數會掛在已併掉的 token 名下（chips-me 看不到）。
  //     🔴 三件事要用同一個身分、在同一句裡看：舊版查重與日額綁 JS 先解析的舊值、寫入卻在 SQL 裡解析，合併落在兩者之間時，
  //     查重查的是裝置（它的帳本列剛被搬到帳號、查不到）、寫入的 ref 卻是帳號前綴，UNIQUE 擋不住 → 同一班車入帳兩次；
  //     同一個窗讓日額查到 0、當天多發一班。
  //   ・這班車入過帳沒：比對 ref 的尾巴（|乘車日|車次），不是完整 ref——併帳號時帳本列整批改名但 ref 不動，前半趟以舊 token 入的那一筆
  //     ref 前綴還是舊 token，後半趟（合併後上傳、存在 uid 名下）的完整 ref 對不上它，只看 UNIQUE(kind, ref) 會同一班車發兩次。
  //     比對結尾用 substr 不用 LIKE（LIKE 的 _ 與 % 是萬用字元、樣式還有長度上限）。
  //   ・每日上限：這個身分同一天（trip_date）已入帳的 trip 點數（含人工重判列）加總，不信客戶端；份量＝min(這一趟, 上限−已領)，不到 1 點就不寫
  //     （與 scripts/bounty_chips_core.mjs 的 applyDailyChipCap 同一條）。上線當天 v2 寫的籌碼列照換算計入（BOUNTY_POINTS_OF_ROW）。
  //   ・租約圍欄（BOUNTY_VERIFY_HELD）：這一發若已被下一發接手，一點都不寫——兩發各自讀到「今天還沒領」再各自寫，當天就超過上限。
  //   ・樣本還在（BOUNTY_VERIFY_PENDING）：判定途中帳號被刪（樣本已刪）就不寫，刪掉的帳號不會再長出一筆帳。
  // ref＝趟鍵（身分|乘車日|車次），UNIQUE(kind, ref) ＋ OR IGNORE 是最後一道：同一趟不會重複入帳。RETURNING 回實際寫進去的份量（判定那一行 log 用）。
  const tail = `|${tripDate}|${trainNo}`;
  // 人工重判補的那一列（kind 'adjust'、ref 'rejudge|身分|乘車日|車次'，10-30 起手動補點的格式）當成這班車的錄程點數：
  // 算進每日上限（DAY_ROWS），也算「這班車入過帳」（CREDITED，綁 2 個：tail、tail）——只有人工補點列、沒有錄程列的班，不會再整班發一次，改走補差額。
  // 誤點車加成列（kind 'adjust'、ref 'late|…'，2026-12-10）也算進每日上限：加成在 500 點以內，不另開額度（使用者 12-10 定）。
  const DAY_ROWS = BOUNTY_TRIP_DAY_ROWS;
  const CREDITED = "((kind='trip' OR (kind='adjust' AND substr(ref, 1, 8) = 'rejudge|')) AND substr(ref, -length(?)) = ?)";
  const got = await env.DELAY_DB.prepare(
    "INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)" +
    " SELECT 'trip|' || w || ?, w, 'trip', g, w || ?, ?, ?, 'point' FROM (" +
    "SELECT w, MIN(?, ? - (SELECT COALESCE(SUM(" + BOUNTY_POINTS_OF_ROW + "), 0) FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=w AND " + DAY_ROWS + " AND day=?)) AS g" +
    ' FROM (SELECT ' + BOUNTY_WHO_SQL + ' AS w))' +
    " WHERE g > 0 AND NOT EXISTS (SELECT 1 FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=w AND day=? AND " + CREDITED + ")" +
    BOUNTY_VERIFY_HELD + BOUNTY_VERIFY_PENDING + ' RETURNING delta'
  ).bind(tail, tail, tripDate, now, raw, chips.dailyChipCap, chips.chipToPoints, tripDate, who, who, tripDate, tail, tail,
    BOUNTY_VERIFY_LEASE_KEY, fence.lease, fence.ids, fence.n).first();
  // 補差額：這班車已經有錄程列或人工重判列（前一發入的帳、手動補的點）時才寫，數額＝整班重算的點數 raw 減掉這班車已入帳的（錄程列＋之前的補差額，v2 籌碼列照換算；
  // 另加人工重判補的那一列：kind 'adjust'、ref 'rejudge|身分|乘車日|車次'，10-30 起手動補點用這個格式），與當日上限剩下的取小，不到 1 點不寫。kind 照樣是 'trip'：每日上限、today.chips、「入帳過錄程」的可信身分都把它算進去。
  // ref＝趟鍵＋'|topup|'＋raw：同一個 raw 再算一次（重判、兩發交錯）由 UNIQUE(kind, ref) 擋；之後再補一段、raw 變大才會再寫一列。
  // 結尾不是「|乘車日|車次」，所以上面「這班車入過帳沒」只認錄程列與人工重判列；這班車的補差額用 instr 找「|乘車日|車次|topup|」（乘車日固定長度、前後都有 |，不會撞到別班）。
  // 同一句裡當場看身分、已入帳、日額、租約、樣本還在，理由同錄程那一句。
  const topTail = `${tail}|topup|${raw}`;
  const top = got ? null : await env.DELAY_DB.prepare(
    "INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)" +
    " SELECT 'trip|' || w || ?, w, 'trip', g, w || ?, ?, ?, 'point' FROM (" +
    "SELECT w, MIN(? - (SELECT COALESCE(SUM(" + BOUNTY_POINTS_OF_ROW + "), 0) FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day" +
    " WHERE actor=w AND day=? AND ((kind='trip' AND (substr(ref, -length(?)) = ? OR instr(ref, ?) > 0))" +
    " OR (kind='adjust' AND substr(ref, 1, 8) = 'rejudge|' AND substr(ref, -length(?)) = ?)))," +
    " ? - (SELECT COALESCE(SUM(" + BOUNTY_POINTS_OF_ROW + "), 0) FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=w AND " + DAY_ROWS + " AND day=?)) AS g" +
    ' FROM (SELECT ' + BOUNTY_WHO_SQL + ' AS w))' +
    " WHERE g > 0 AND EXISTS (SELECT 1 FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=w AND day=? AND " + CREDITED + ")" +
    BOUNTY_VERIFY_HELD + BOUNTY_VERIFY_PENDING + ' RETURNING delta'
  ).bind(topTail, topTail, tripDate, now, raw, chips.chipToPoints, tripDate, tail, tail, `${tail}|topup|`, tail, tail,
    chips.dailyChipCap, chips.chipToPoints, tripDate, who, who, tripDate, tail, tail,
    BOUNTY_VERIFY_LEASE_KEY, fence.lease, fence.ids, fence.n).first();
  // 誤點車加成那一列（契約第 10 節）：kind 'adjust'（帳本 kind 的 CHECK 只收五種，同通行證加成）、ref 'late|<身分>|<乘車日>|<車次>|<這次算的加成>'、
  // id 'adjust|'＋ref、day＝乘車日、unit 'point'。數額＝這次算的加成 − 這班車已入帳的誤點加成（同一班的 late 列，instr 找「|乘車日|車次|」），
  // 與當日上限剩下的取小（「已領」照 DAY_ROWS，含錄程列、人工重判列、誤點加成列），不到 1 點不寫。
  // 這班車要已經有錄程列或人工重判列（CREDITED）才寫：當天已領滿、錄程列沒寫進去的班，加成也沒有。寫在錄程列與補差額之後，所以加成只吃剩下的額度。
  // 同一個加成數再算一次（重判、兩發交錯）由 UNIQUE(kind, ref) 擋；後半段隔天才到、加成變大，才再寫一列補差額（ref 尾巴不同）。
  // 身分、租約、樣本還在都在這一句裡當場看，理由同錄程那一句。
  // 🔴 通行證錄程加成也乘這一列（下面的迴圈）：這一列先佔掉當天額度，同一天後面的班車錄程列就變少；只乘錄程列的話，
  //     通行證帳號長途日拿到的總點數會比沒有誤點加成時還少。
  const lateTail = `${tail}|${late.bonus}`;
  if (late.bonus > 0) {
    const lb = await env.DELAY_DB.prepare(
      "INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)" +
      " SELECT 'adjust|late|' || w || ?, w, 'adjust', g, 'late|' || w || ?, ?, ?, 'point' FROM (" +
      "SELECT w, MIN(? - (SELECT COALESCE(SUM(delta), 0) FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day" +
      " WHERE actor=w AND day=? AND kind='adjust' AND substr(ref, 1, 5) = 'late|' AND instr(ref, ?) > 0)," +
      " ? - (SELECT COALESCE(SUM(" + BOUNTY_POINTS_OF_ROW + "), 0) FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=w AND " + DAY_ROWS + " AND day=?)) AS g" +
      ' FROM (SELECT ' + BOUNTY_WHO_SQL + ' AS w))' +
      " WHERE g > 0 AND EXISTS (SELECT 1 FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=w AND day=? AND " + CREDITED + ")" +
      BOUNTY_VERIFY_HELD + BOUNTY_VERIFY_PENDING + ' RETURNING delta'
    ).bind(lateTail, lateTail, tripDate, now, late.bonus, tripDate, `${tail}|`, chips.dailyChipCap, chips.chipToPoints, tripDate, who, who, tripDate, tail, tail,
      BOUNTY_VERIFY_LEASE_KEY, fence.lease, fence.ids, fence.n).first();
    if (lb && Number(lb.delta) > 0) stat.late = (stat.late || 0) + Number(lb.delta);
  }
  if (plusPct > 0) {
    // 錄程列、這一次的補差額、誤點加成列各自一列加成（各自讀帳本上那一列的數額；前一發寫完、加成還沒寫就中斷的，這一發補得上）。
    for (const t of late.bonus > 0 ? [tail, topTail, lateTail] : [tail, topTail]) {
      const bonus = await bountyCreditPlusBonus(env, plusPct, who, tripDate, t, now, fence);
      if (bonus) stat.plus = (stat.plus || 0) + bonus;
    }
  }
  return Number(got && got.delta) || Number(top && top.delta) || 0;
}

// 誤點車（2026-12-10，契約第 10 節；規則 chips.crowdBoost，純函式在 scripts/bounty_chips_core.mjs）：這一趟是不是誤點車、加成幾點。
// 只看規則指定的系統（台鐵）。每條 ok 線收下的各段（ivs，時刻已認過午夜）在「當下官方誤點 ≥ minLateMin」的移動比例 × 那條線的里程＝晚的里程；
// 各線加總不到 minLateM（或規則關著、沒有官方讀數）就不算誤點車：{ min: 0, bonus: 0 }。
// min：晚的時間裡看到的官方誤點最大值（分鐘，寫進 ride_log.late）；bonus：(multiplier − 1) × 晚的那部分照同一套線倍率算的點數（還沒套每日上限）。
function bountyLateOf(chips, sys, day, ivs, lines, raw, obs) {
  const none = { min: 0, bonus: 0 };
  const rule = crowdBoostRule(chips);
  if (!rule || sys !== rule.sys || !(raw > 0) || !Array.isArray(obs)) return none;
  const per = [];
  let lateM = 0, maxMin = 0;
  for (const l of lines) {
    const iv = ivs.get(l.key);
    if (!iv || iv.sys !== rule.sys || !(l.m > 0)) continue;
    const r = lateShare(iv.list.map(x => ({ lo: x.lo, hi: x.hi, t0: x.a.t, t1: x.b.t, late: x.segment.late })), obs, rule.minLateMin);
    // 沒有重疊或接縫時直接取里程，避免先除後乘讓剛好達門檻的整數少一個尾數。
    const m = l.m === r.allM ? r.lateM : l.m * r.frac;
    if (m > 0) { per.push({ key: l.key, lateM: m }); lateM += m; if (r.maxMin > maxMin) maxMin = r.maxMin; }
  }
  if (!(lateM > 0) || lateM < rule.minLateM) return none;
  return { min: maxMin, bonus: lateBonusPoints(day, per, raw, chips, rule) };
}
// 官方逐站誤點讀數（tra_station_events 的列，乘車日與隔天）→ [{ t, delay }]：每列兩筆讀數（第一次在這一站看到的 obs_at／delay，
// 最後一次的 obs_last／delay_last），t 換成乘車日台北零點起算的秒（隔天的超過 86400，跟錄程樣本認過午夜之後同一個基準）。讀不出時刻或誤點的那一筆略過。
const BOUNTY_LATE_OBS_SQL = 'SELECT delay, obs_at, delay_last, obs_last FROM tra_station_events WHERE service_date IN (?, ?) AND train_no=?';
function bountyLateObs(rows, tripDate) {
  const base = Date.parse(`${tripDate}T00:00:00+08:00`) / 1000, out = [];
  for (const r of rows || []) {
    for (const [at, d] of [[r.obs_at, r.delay], [r.obs_last, r.delay_last]]) {
      const ms = Date.parse(String(at == null ? '' : at)), n = d == null ? NaN : Number(d);
      if (Number.isFinite(ms) && Number.isFinite(n)) out.push({ t: ms / 1000 - base, delay: n });
    }
  }
  return out;
}

// 通行證錄程加成那一列：kind 'adjust'（帳本 kind 的 CHECK 只收五種，加新的要重建整張正式表）、ref 'plus|'＋錄程列（或誤點加成列）的 ref，
// 數額＝那一列的 delta × pct ÷ 100 捨去（整數相除），不到 1 點不寫。餘額照常加總它；每日上限與 today.chips 不數 'plus|' 開頭的列，所以加成不吃上限。
// 數額讀帳本上這班車的錄程列，不讀這一發算的 raw：錄程列可能是前一發寫的（寫完錄程、加成還沒寫就中斷，這班車仍是 pending），
// 這一發重判時補得上；重複由 UNIQUE(kind, ref)＋OR IGNORE 擋。只找 actor＝uid 的錄程列：資格是對這個 uid 查的
// （合併剛好落在查資格之後、錄程列記到別的身分時，這一句找不到列，不給）。圍欄同錄程那一句。
async function bountyCreditPlusBonus(env, pct, uid, tripDate, tail, now, fence) {
  const got = await env.DELAY_DB.prepare(
    'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
    " SELECT 'adjust|plus|' || l.ref, l.actor, 'adjust', l.delta * CAST(? AS INTEGER) / 100, 'plus|' || l.ref, l.day, ?, 'point'" +
    ' FROM chip_ledger l INDEXED BY idx_chip_ledger_actor_day' +
    " WHERE l.actor=? AND (l.kind='trip' OR (l.kind='adjust' AND substr(l.ref, 1, 5) = 'late|')) AND l.day=? AND l.unit='point' AND substr(l.ref, -length(?)) = ?" +
    ' AND l.delta * CAST(? AS INTEGER) / 100 >= 1' +
    BOUNTY_VERIFY_HELD + BOUNTY_VERIFY_PENDING + ' RETURNING delta'
  ).bind(pct, now, uid, tripDate, tail, tail, pct,
    BOUNTY_VERIFY_LEASE_KEY, fence.lease, fence.ids, fence.n).first();
  return Number(got && got.delta) || 0;
}

// 通行證錄程加成（規格 native/build/bounty-v3/通行證錄程加成-規格.html，10-28 使用者定案）：回這班車的加成百分比。
// 0＝不加（規則檔 chips.plusBonusPct 沒開、身分不是帳號、或判定當下沒有通行證）；null＝資格查不完整，呼叫端整班留 pending。
// 只認帳號（bounty_points 有這列、uid 就是它自己）：通行證掛在 Firebase uid 上，匿名裝置對不到任何人的通行證。
// 同一發每個帳號只查一次（快取跟著這一發的 stat 走），查不完整也記住，不為同一個人重打。
const bountyPlusCache = new WeakMap();
async function bountyPlusPct(env, rules, who, stat) {
  const pct = Math.floor(Number(rules.chips.plusBonusPct));
  if (!(pct > 0)) return 0;
  let cache = bountyPlusCache.get(stat);
  if (!cache) bountyPlusCache.set(stat, cache = new Map());
  if (cache.has(who)) return cache.get(who);
  const acct = await env.DELAY_DB.prepare('SELECT 1 AS a FROM bounty_points WHERE actor=? AND uid=?').bind(who, who).first();
  let out = 0;
  if (acct) {
    const entitled = await bountyPlusEntitled(env, who);
    out = entitled === null ? null : entitled ? pct : 0;
  }
  cache.set(who, out);
  return out;
}

// 用點數換的 7 天島民證不算：島民證只開功能、不吃錄程加成（契約 9.1，plusPaidFromTruth：訂閱只認付費商店白名單 RC_PAID_STORES）。
// 判定當下這個 uid 有沒有通行證：與 /api/plus-status 同一條查詢（訂閱 gives_access，或終身仍 owned），正式環境沒有時，
// sandbox 只給允許清單裡的 uid。不讀 Firestore 的資格文件：終身那份是滾動 7 天的窗，很久沒開 App 的終身用戶會被當成沒有。
// 回 true／false；查不完整（上游錯誤、回應不合規格、secret 沒設）回 null——「查不到」不能當成「沒有」。
// 這些對外呼叫不經過 DELAY_DB／ASSETS，bountyCounted 數不到，在這裡自己記：每個環境最多兩支 × RC_SUBS_MAX_PAGES 頁，照上限記（寧可早停）。
async function bountyPlusEntitled(env, uid) {
  if (!env.REVENUECAT_PROJECT_ID || !env.REVENUECAT_V2_SECRET_KEY) return null;
  const want = env.REVENUECAT_ENTITLEMENT || 'plus';
  const ctr = env.__bountySubreq;
  const ask = async environment => {
    if (ctr) { ctr.n += 2 * RC_SUBS_MAX_PAGES; ctr.by.fetch += 2 * RC_SUBS_MAX_PAGES; }
    const truth = await fetchRevenueCatPlusTruth(uid, env, want, environment);
    return truth.ok ? plusPaidFromTruth(truth, want, environment) : null;
  };
  try {
    const production = await ask(RC_ENV_PRODUCTION);
    if (production !== false || !plusSandboxAllowedUids(env).has(uid)) return production;
    return await ask(RC_ENV_SANDBOX);
  } catch (e) {
    console.error(`[cron bounty 驗證] 通行證資格查詢例外：${e && e.message}`);
    return null;
  }
}

// ── 通行證每月點數（月報線，2026-11-17）────────────────────────────────
// 放在 bountyPlusEntitled 旁邊：點數區（chipsMe 那一區）不查通行證資格。
// 規則：data/bounty_rules.json 的 chips.passMonthly = { points, from }。points 不是正整數、或 from 不是 'YYYY-MM'＝整個功能關著。
// POST /api/pass-monthly（一定要帶 Firebase Bearer）：台北時間每個月 1 號起，有通行證的帳號來領當月那一份。
//   沒來領的月份不補：伺服器沒有「誰有通行證」的名單，只在帳號自己來領的當下向 RevenueCat 查。
// 帳本一列：kind 'adjust'（帳本 kind 的 CHECK 只收五種，加新的要重建整張正式表，同通行證錄程加成）、
//   ref 'passmonthly|<YYYY-MM>|<這張通行證的雜湊>'、id 'adjust|'＋ref、day＝領的那天（台北）、unit 'point'。
//   ・同一個帳號同一個月只入一次：寫入那一句帶 NOT EXISTS（這個帳號這個月已經有一列）。單一句、D1 單寫者，查與寫之間沒有空隙。
//   ・同一張通行證同一個月只入一次：ref 帶通行證的雜湊，UNIQUE(kind, ref)＋OR IGNORE 擋——同一張通行證輪流登入不同的軌島帳號
//     （RevenueCat 換帳號還原購買時會把訂閱移到新帳號），只有第一個帳號領得到。
//   ・退款、過期：領的當下照 /api/plus-status 同一條查（訂閱 gives_access、終身仍 owned），查不到就不給；查不完整回 503，不當成沒有。
// 餘額照常加總這一列；每日上限、今天已得、可信身分只數 trip（與人工重判列），不受影響。刪帳號照 actor 刪帳本，這一列一起刪。
const PASS_MONTHLY_PREFIX = 'passmonthly|';
function passMonthlyRule(chips) {
  const c = chips && chips.passMonthly;
  if (!c || !Number.isInteger(c.points) || c.points <= 0 || typeof c.from !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(c.from)) return null;
  return { points: c.points, from: c.from };
}
// 這個帳號領過的每月點數（新到舊，最多 24 個月）。
async function passMonthlyHistory(db, uid) {
  const r = await db.prepare("SELECT ref, delta, created_at FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=? AND kind='adjust' AND substr(ref,1,12)='passmonthly|' ORDER BY created_at DESC LIMIT 24")
    .bind(uid).all();
  return (r.results || []).map(x => ({ month: String(x.ref).slice(12, 19), points: Number(x.delta), at: Number(x.created_at) }));
}
// 這個 uid 現在持有的通行證，每張一把鍵（去重、排序）；沒有回 []，查不完整回 null（「查不到」不能當成「沒有」）。
// 鍵＝SHA-256(環境|種類|商店|商店的交易識別) 的前 24 個十六進位字。用商店的識別（App Store 原始交易、Google 的購買），
// 換帳號還原購買時不變；缺了才退回 RevenueCat 自己的 id，兩個都缺就綁 uid（只少擋跨帳號，不會誤擋別人）。帳本只存雜湊。
// sandbox 規則同錄程加成（bountyPlusEntitled）：正式環境沒有、而且 uid 在允許清單裡，才查 sandbox。
async function passMonthlyKeys(env, uid) {
  if (!env.REVENUECAT_PROJECT_ID || !env.REVENUECAT_V2_SECRET_KEY) return null;
  const want = env.REVENUECAT_ENTITLEMENT || 'plus';
  const ask = async environment => {
    const truth = await fetchRevenueCatPlusTruth(uid, env, want, environment);
    if (!truth.ok) return null;
    // 島民證（以及任何不在付費商店白名單的訂閱）不送每月點數（契約 9.1）。只剩這種、終身又查不完整時不能說「沒有」，回 null。
    const paid = plusPaidSubscriptions(truth, want, environment);
    if (!paid.length && truth.lifetimePurchases === null) return null;
    const subs = paid
      .map(s => `${environment}|sub|${s.store || ''}|${s.store_subscription_identifier || s.id || uid}`);
    const owned = (plusLifetimeOwned(truth.lifetimePurchases) ? truth.lifetimePurchases.items : [])
      .map(p => `${environment}|otp|${p.store || ''}|${p.store_purchase_identifier || p.id || uid}`);
    return [...subs, ...owned];
  };
  try {
    let raw = await ask(RC_ENV_PRODUCTION);
    if (raw && !raw.length && plusSandboxAllowedUids(env).has(uid)) raw = await ask(RC_ENV_SANDBOX);
    if (raw === null) return null;
    const keys = await Promise.all(raw.map(async m => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m)))]
      .map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24)));
    return [...new Set(keys)].sort();
  } catch (e) {
    console.error(`[pass-monthly] 通行證查詢例外：${e && e.message}`);
    return null;
  }
}

// POST /api/pass-monthly：領這個月的通行證點數。冪等：重送、兩支手機同時開，都只入一次。回應：
//   { unit:'point', month, points, from, state, grantedNow, balance, history:[{month, points, at}] }
//   state：'granted' 這個月已入帳（grantedNow＝這一次才寫進去）｜'no_pass' 現在沒有通行證｜'pass_used' 這張通行證這個月已在別的帳號領過｜
//          'not_started' 還沒到開始送的月份｜'off' 規則檔沒開。
// 錯誤：401 auth_required／unauthorized、429 rate_limited、503 bounty_paused（寫入總閘關著，而且這個月還沒領）、
//       503 entitlement_unavailable（RevenueCat 查不完整，稍後再來）、503 not_ready（規則檔或資料庫不可用）。
// 這個月還沒領才查 RevenueCat：領過之後每次開 App 都只讀帳本。
async function passMonthly(request, env) {
  if (request.method !== 'POST') return jsonRes({ error: 'method_not_allowed' }, 405, 'no-store');
  if (await rateLimited(env.AUTH_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!auth) return jsonRes({ error: 'auth_required' }, 401, 'no-store');
  const uid = await firebaseUid(env, auth[1]);
  if (!uid) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
  try {
    const chips = await bountyChipsRules(env);
    const db = env.DELAY_DB;
    await bountyEnsureAccount(env, uid);
    const now = Number(env.BOUNTY_NOW) || Date.now();
    const day = taipeiDay(now), month = day.slice(0, 7);
    const rule = passMonthlyRule(chips);
    const reply = async (state, grantedNow = false) => jsonRes({
      unit: 'point', month, points: rule ? rule.points : 0, from: rule ? rule.from : null, state, grantedNow,
      balance: await pointsBalanceOf(db, uid, chips), history: await passMonthlyHistory(db, uid),
    }, 200, 'no-store');
    if (!rule) return reply('off');
    if (month < rule.from) return reply('not_started');
    if ((await passMonthlyHistory(db, uid)).some(h => h.month === month)) return reply('granted');
    if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
    const keys = await passMonthlyKeys(env, uid);
    if (keys === null) return jsonRes({ error: 'entitlement_unavailable' }, 503, 'no-store');
    if (!keys.length) return reply('no_pass');
    const monthRef = `${PASS_MONTHLY_PREFIX}${month}|`;
    for (const key of keys) {
      const ref = monthRef + key;
      const got = await db.prepare(
        "INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) SELECT 'adjust|' || ?, ?, 'adjust', ?, ?, ?, ?, 'point'" +
        " WHERE NOT EXISTS (SELECT 1 FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=? AND day >= ? AND day <= ? AND kind='adjust' AND substr(ref,1,20)=?) RETURNING delta"
      ).bind(ref, uid, rule.points, ref, day, now, uid, `${month}-01`, `${month}-31`, monthRef).first();
      if (got) return reply('granted', true);
      // 沒寫進去：同一個帳號另一個請求剛好先寫了（照常回已入帳），或這張通行證這個月已被別的帳號領走（換下一張再試）。
      if ((await passMonthlyHistory(db, uid)).some(h => h.month === month)) return reply('granted');
    }
    return reply('pass_used');
  } catch (e) {
    console.error(`[pass-monthly] ${e && e.message}`);
    return jsonRes({ error: 'not_ready' }, 503, 'no-store');
  }
}

// ── 7 天島民證：用點數換的 RevenueCat promotional 資格（2026-12-08，契約 9.1）──────────────────
// 放在通行證區（不放點數區）：要查、要送 RevenueCat。島民證只開功能：
//   每月點數（passMonthlyKeys）與錄程加成（bountyPlusEntitled）只認付費的那幾筆——訂閱的 store 在付費商店白名單裡、或終身仍 owned。
//   其餘看通行證的地方（/api/plus-status、誤點履歷、webhook 寫的資格文件）照舊用 plusEntitledFromTruth，不看 store，島民證照開。
// ⚠️ RevenueCat 文件寫 grant_entitlement 會「產生一筆 promotional subscription」；實際在 /subscriptions 長什麼樣（store、environment、
//   gives_access、ends_at）上線前要用 scripts/rc_promo_live_probe.mjs 對正式專案實測一次（交主線清單）。
// 付費商店白名單（主線伺服器複審 B，2026-12-08 晚）：RevenueCat v2 Subscription.store 的列舉照
//   https://www.revenuecat.com/docs/api-v2/subscription.md（2026-12-08 讀）：amazon、app_store、mac_app_store、play_store、promotional、
//   stripe、rc_billing、external、roku、paddle、paypal、galaxy、test_store。
// 白名單＝真的有人付錢的商店。不在白名單的一律不算付費（不送每月點數、不給錄程加成，但照樣開功能）：promotional（島民證、後台手動送）、
//   test_store（RevenueCat 測試商店，不收錢）、external（外部匯入，本專案沒用）、沒帶 store、文件以後新增的值。
//   寧可漏給付費的人（他們會來問、補得回），不要讓只有島民證的人每月領點數或吃加成（黑名單的寫法遇到沒看過的值就會當成付費）。
const RC_PAID_STORES = new Set(['app_store', 'mac_app_store', 'play_store', 'amazon', 'stripe', 'rc_billing', 'roku', 'paddle', 'paypal', 'galaxy']);
const rcPaidStore = s => typeof s.store === 'string' && RC_PAID_STORES.has(s.store);
// 有資格的訂閱裡，付費的那幾筆（只認白名單商店）。
function plusPaidSubscriptions(truth, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION) {
  return plusAccessSubscriptions(truth.subscriptions, wantEntitlement, entitlementEnvironment).filter(rcPaidStore);
}
// 有沒有付費通行證：true／false；只剩島民證而終身那一支查不完整（fetchRevenueCatPlusTruth 回 lifetimePurchases:null）→ null。
function plusPaidFromTruth(truth, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION) {
  if (plusPaidSubscriptions(truth, wantEntitlement, entitlementEnvironment).length) return true;
  if (truth.lifetimePurchases === null) return null;
  return plusLifetimeOwned(truth.lifetimePurchases);
}
// 島民證最晚到哪（epoch 毫秒）；沒有回 0。「島民證」＝有資格、但 store 不在付費白名單的訂閱（同 plusPaidSubscriptions 的另一半）。
// 沒有到期日的（後台手動送的終身）當成永遠。
function plusPromoUntil(truth, wantEntitlement, entitlementEnvironment = RC_ENV_PRODUCTION) {
  let until = 0;
  for (const s of plusAccessSubscriptions(truth.subscriptions, wantEntitlement, entitlementEnvironment)) {
    if (rcPaidStore(s)) continue;
    const end = Number.isFinite(s.ends_at) ? s.ends_at : s.current_period_ends_at;
    until = Math.max(until, Number.isFinite(end) ? end : Number.MAX_SAFE_INTEGER);
  }
  return until;
}
// 兌換前後要看的 RevenueCat 狀態：{ paid, promoUntil }；查不完整（含逾時）回 null（「查不到」不能當成「沒有」）。sandbox 規則同 bountyPlusEntitled。
// 每一次呼叫整段（正式＋sandbox、每一頁）共用一個 PASS_RC_STEP_MS 的逾時。
async function passRedeemStatus(env, uid) {
  const want = env.REVENUECAT_ENTITLEMENT || 'plus', signal = AbortSignal.timeout(PASS_RC_STEP_MS);
  const look = async environment => {
    const truth = await fetchRevenueCatPlusTruth(uid, env, want, environment, false, signal);
    if (!truth.ok) return null;
    const paid = plusPaidFromTruth(truth, want, environment);
    return paid === null ? null : { paid, promoUntil: plusPromoUntil(truth, want, environment) };
  };
  try {
    const p = await look(RC_ENV_PRODUCTION);
    if (!p || p.paid || !plusSandboxAllowedUids(env).has(uid)) return p;
    const sb = await look(RC_ENV_SANDBOX);
    return sb && { paid: sb.paid, promoUntil: Math.max(p.promoUntil, sb.promoUntil) };
  } catch (e) {
    console.error(`[pass-redeem] 通行證查詢例外：${e && e.message}`);
    return null;
  }
}
// 送 RevenueCat promotional 資格（POST …/actions/grant_entitlement，expires_at 是 epoch 毫秒）。2xx 回 true，其餘 false。
// 404＝RevenueCat 還沒有這個 customer（從沒開過 App 的網站帳號）：先建（POST …/customers {id}，409＝已經有）再送一次。
// 例外照樣往外丟（含逾時：建客戶與送的兩三發共用一個 PASS_RC_STEP_MS）：呼叫端一律走「再讀一次確認」那條路。
async function rcGrantPromo(env, uid, expiresAt) {
  const base = `${RC_ORIGIN}/v2/projects/${encodeURIComponent(env.REVENUECAT_PROJECT_ID)}/customers`;
  const signal = AbortSignal.timeout(PASS_RC_STEP_MS);
  const post = (url, body) => fetch(url, {
    method: 'POST', redirect: 'manual',                       // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    headers: { Authorization: `Bearer ${env.REVENUECAT_V2_SECRET_KEY}`, Accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify(body), signal,
  });
  const grant = () => post(`${base}/${encodeURIComponent(uid)}/actions/grant_entitlement`,
    { entitlement_id: env.REVENUECAT_PLUS_ENTITLEMENT_ID, expires_at: expiresAt });
  let r = await grant();
  if (r.status === 404) {
    const c = await post(base, { id: uid });
    if (c.ok || c.status === 409) r = await grant();
  }
  if (!r.ok) console.error(`[pass-redeem] grant_entitlement 回 ${r.status}`);
  return r.ok;
}
// 送出去的那一筆認得出來：島民證到期跟紀錄的 expires_at 差兩小時內（假設 RevenueCat 會把到期時間取整，兩小時是寬限；待探針實測）。
const PASS_PROMO_MATCH_MS = 2 * 3600e3;
// 處理者租約（主線伺服器複審 A，2026-12-08 晚）：pending → granting 那一句條件式 UPDATE 只有一發會成功，拿到的才送 RevenueCat、才能定案。
//   updated_at 兼當租約記號：定案（granted／failed）或放掉（退回 pending）那一句都要對得上「state='granting' AND updated_at＝自己寫的值」。
//   處理者被砍（Worker 超時、換版）會留下 granting：PASS_LEASE_MS 之後別的請求（同一個 requestId 重送）可以接手。
// 租約記號是**拿租約當下**的時間（主線複審 N1，12-08 晚）：用請求開始的時間的話，拿租約前慢了多久，租約就短了多久，
//   別的重送會在這一發還在送的時候接手（兩發同時送、接手那發送失敗就退點＝白拿 7 天）。
// 拿著租約之後對 RevenueCat 最多兩段：送資格（rcGrantPromo）、送失敗再讀一次（passRedeemStatus），各有 PASS_RC_STEP_MS 逾時，
//   加起來（60 秒）＋D1 寫入要小於租約，這一發的寫入才一定在租約內做完；超過的那段被 abort，走「查不到→放掉租約→grant_pending」。
const PASS_RC_STEP_MS = 30e3;
const PASS_LEASE_MS = 120e3;

// POST /api/pass-redeem {item:'pass:7d', requestId}：一定要帶 Bearer。形狀、錯誤碼見契約 9.1。
// 紀錄表 pass_redeems（schema/0030）：ref＝'<uid>.<requestId>'（同帳本），state pending →（租約）granting → granted｜failed。
// 次序：本機能判的先判（已有紀錄、本月次數、上次的還沒到期、餘額）→ RevenueCat 狀態（付費通行證、島民證到期）→
//   一個 batch：帳本扣點（同一句押餘額與本月次數）＋紀錄 pending（押帳本那一列在）→ 拿租約 → 送資格 → 標 granted。
// 送失敗就再讀一次 RevenueCat：確認沒送到才退點（刪帳本那一列、紀錄標 failed）；讀不到就放掉租約、回 503 grant_pending，同一個 requestId 重送會接著做。
// 過了 expires_at 才來定案的（卡在 pending 很久）不送也不退點，直接標 granted：過期之後 RevenueCat 的清單把那一筆濾掉，確認不了「沒送到」。
// 拿租約之後到定案這一段交給 ctx.waitUntil：客戶端中途斷線，Worker 照樣做完（斷線後最多再給約 30 秒；被砍的話留下 granting，租約過了同一個 requestId 重送接手）。
async function passRedeem(request, env, ctx) {
  if (request.method !== 'POST') return jsonRes({ error: 'method' }, 405, 'no-store');
  if (await rateLimited(env.AUTH_LIMITER, request, true)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!auth) return jsonRes({ error: 'auth_required' }, 401, 'no-store');
  if (bountyWritesOff(env)) return jsonRes({ error: 'bounty_paused' }, 503, 'no-store');
  let b;
  try { b = await request.json(); } catch (e) { return jsonRes({ error: 'bad_json' }, 400, 'no-store'); }
  if (!b || typeof b !== 'object') return jsonRes({ error: 'bad_json' }, 400, 'no-store');
  if (hasGeoKeys(b)) return jsonRes({ error: 'coordinates_not_accepted' }, 400, 'no-store');
  if (typeof b.requestId !== 'string' || !BOUNTY_REQUEST_ID_RE.test(b.requestId)) return jsonRes({ error: 'bad_request_id' }, 400, 'no-store');
  let chips;
  try { chips = await bountyChipsRules(env); } catch (e) { return jsonRes({ error: 'not_ready' }, 503, 'no-store'); }
  const item = typeof b.item === 'string' && PASS_ITEM_ID_RE.test(b.item) ? b.item : '';
  const rule = item ? passItemRule(item, chips) : null;
  if (!rule) return jsonRes({ error: 'unknown_item' }, 400, 'no-store');
  const uid = await firebaseUid(env, auth[1]);
  if (!uid) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
  if (!env.REVENUECAT_PROJECT_ID || !env.REVENUECAT_V2_SECRET_KEY || !env.REVENUECAT_PLUS_ENTITLEMENT_ID)
    return jsonRes({ error: 'not_ready' }, 503, 'no-store');
  try {
    const db = env.DELAY_DB;
    await bountyEnsureAccount(env, uid);
    const now = Number(env.BOUNTY_NOW) || Date.now(), day = taipeiDay(now), month = day.slice(0, 7);
    // 現在幾點（租約記號、過期判斷用）：請求開始的 now 加上這一發已經跑了多久（BOUNTY_NOW 釘住的測試照樣會往前走）。
    const started = Date.now(), clock = () => now + (Date.now() - started);
    const ref = `${uid}.${b.requestId}`, ledgerId = `pass|${item}|${ref}`;
    const recOf = () => db.prepare('SELECT actor, item, month, cost, expires_at, state FROM pass_redeems WHERE ref=?').bind(ref).first();
    const ok = async (rec, grantedNow) => jsonRes({ ok: true, item, cost: Number(rec.cost), balance: await pointsBalanceOf(db, uid, chips),
      until: Number(rec.expires_at), month: String(rec.month), grantedNow }, 200, 'no-store');
    const failed = () => jsonRes({ error: 'grant_failed', refunded: true }, 409, 'no-store');
    // 照紀錄的現況回：granted → 200、failed → 409 grant_failed、其餘（pending、別人拿著租約的 granting）→ 503 grant_pending。
    const replyOf = (rec, grantedNow) => !rec ? jsonRes({ error: 'grant_pending' }, 503, 'no-store')
      : rec.state === 'granted' ? ok(rec, grantedNow) : rec.state === 'failed' ? failed() : jsonRes({ error: 'grant_pending' }, 503, 'no-store');
    // 拿著租約做的那一段：回 true＝這一次送到（或確認送到）了。每一句寫入都只動自己租約底下的那一列（MINE）。
    const MINE = "ref=? AND state='granting' AND updated_at=?";
    const settle = async (expiresAt, lease) => {
      const mark = async state => {
        const r = await db.prepare('UPDATE pass_redeems SET state=?, updated_at=? WHERE ' + MINE).bind(state, clock(), ref, lease).run();
        return Number(r && r.meta && r.meta.changes) > 0;
      };
      if (clock() >= expiresAt) { await mark('granted'); return false; }
      let sent = false;
      try { sent = await rcGrantPromo(env, uid, expiresAt); } catch (e) { console.error(`[pass-redeem] 送資格例外：${e && e.message}`); }
      if (!sent) {
        const st = await passRedeemStatus(env, uid);
        if (!st) { await mark('pending'); return false; }
        if (!(st.promoUntil && Math.abs(st.promoUntil - expiresAt) <= PASS_PROMO_MATCH_MS)) {
          await db.batch([
            db.prepare("DELETE FROM chip_ledger WHERE id=? AND actor=? AND kind='redeem' AND EXISTS (SELECT 1 FROM pass_redeems WHERE " + MINE + ')').bind(ledgerId, uid, ref, lease),
            db.prepare("UPDATE pass_redeems SET state='failed', updated_at=? WHERE " + MINE).bind(clock(), ref, lease),
          ]);
          return false;
        }
      }
      return await mark('granted');
    };
    // 帳本已扣、紀錄 pending（或租約過期的 granting）：拿租約再做；拿不到＝別人正在送，照紀錄現況回（通常是 grant_pending）。
    const finish = async rec => {
      const leaseAt = clock();
      const lease = await db.prepare("UPDATE pass_redeems SET state='granting', updated_at=? WHERE ref=? AND (state='pending' OR (state='granting' AND updated_at<=?))")
        .bind(leaseAt, ref, leaseAt - PASS_LEASE_MS).run();
      if (!(Number(lease && lease.meta && lease.meta.changes) > 0)) return replyOf(await recOf(), false);
      const work = settle(Number(rec.expires_at), leaseAt);
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(work.catch(e => console.error(`[pass-redeem] 定案例外：${e && e.message}`)));
      const grantedNow = await work;
      return replyOf(await recOf(), grantedNow);
    };
    let rec = await recOf();
    if (rec) {
      if (rec.actor !== uid || rec.item !== item) return jsonRes({ error: 'conflict' }, 409, 'no-store');
      if (rec.state === 'granted' || rec.state === 'failed') return replyOf(rec, false);
      return await finish(rec);
    }
    if (await db.prepare("SELECT 1 AS x FROM chip_ledger WHERE kind='redeem' AND ref=?").bind(ref).first())
      return jsonRes({ error: 'conflict' }, 409, 'no-store');
    const monthCount = async () => Number((await db.prepare(
      "SELECT COUNT(*) AS n FROM pass_redeems INDEXED BY idx_pass_redeems_actor WHERE actor=? AND item=? AND month=? AND state<>'failed'"
    ).bind(uid, item, month).first() || {}).n) || 0;
    const usedUp = () => jsonRes({ error: 'monthly_used', month, perMonth: rule.perMonth }, 409, 'no-store');
    if (await monthCount() >= rule.perMonth) return usedUp();
    const lastLocal = await db.prepare(
      "SELECT MAX(expires_at) AS u FROM pass_redeems INDEXED BY idx_pass_redeems_actor WHERE actor=? AND state='granted'"
    ).bind(uid).first();
    if (lastLocal && Number(lastLocal.u) > now) return jsonRes({ error: 'promo_active', until: Number(lastLocal.u) }, 409, 'no-store');
    const cost = rule.points, expiresAt = now + rule.days * 86400e3;
    // 餘額也先在本機判（主線伺服器複審 D）：點數不夠的帳號連按不會打 RevenueCat。寫入那一句照樣再押一次餘額。
    const bal0 = await pointsBalanceOf(db, uid, chips);
    if (bal0 < cost) return jsonRes({ error: 'not_enough', cost, balance: bal0 }, 409, 'no-store');
    const st = await passRedeemStatus(env, uid);
    if (!st) return jsonRes({ error: 'entitlement_unavailable' }, 503, 'no-store');
    if (st.paid) return jsonRes({ error: 'pass_active' }, 409, 'no-store');
    if (st.promoUntil > now) return jsonRes({ error: 'promo_active', until: st.promoUntil }, 409, 'no-store');
    for (let attempt = 0; attempt < 2; attempt++) {
      const balance = await pointsBalanceOf(db, uid, chips);
      if (balance < cost) return jsonRes({ error: 'not_enough', cost, balance }, 409, 'no-store');
      await db.batch([
        bountyPointsConvert(db, uid, chips.chipToPoints, now),
        db.prepare(
          'INSERT OR IGNORE INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit)' +
          " SELECT ?,?,'redeem',?,?,?,?,'point' WHERE " + BOUNTY_POINTS_BALANCE_SQL + ' >= ?' +
          " AND (SELECT COUNT(*) FROM pass_redeems INDEXED BY idx_pass_redeems_actor WHERE actor=? AND item=? AND month=? AND state<>'failed') < ?"
        ).bind(ledgerId, uid, -cost, ref, day, now, chips.chipToPoints, uid, cost, uid, item, month, rule.perMonth),
        db.prepare(
          "INSERT OR IGNORE INTO pass_redeems (ref,actor,item,month,cost,expires_at,state,created_at,updated_at) SELECT ?,?,?,?,?,?,'pending',?,?" +
          " WHERE EXISTS (SELECT 1 FROM chip_ledger WHERE id=? AND kind='redeem' AND ref=? AND actor=?)"
        ).bind(ref, uid, item, month, cost, expiresAt, now, now, ledgerId, ref, uid),
      ]);
      rec = await recOf();
      if (rec) return rec.actor === uid && rec.item === item ? await finish(rec) : jsonRes({ error: 'conflict' }, 409, 'no-store');
      if (await db.prepare("SELECT 1 AS x FROM chip_ledger WHERE kind='redeem' AND ref=?").bind(ref).first())
        return jsonRes({ error: 'conflict' }, 409, 'no-store');
      if (await monthCount() >= rule.perMonth) return usedUp();
      // 都不是：餘額在讀與寫之間被別的兌換花掉。下一輪重讀，可能變成 not_enough。
    }
    return jsonRes({ error: 'conflict' }, 409, 'no-store');
  } catch (e) {
    console.error(`[pass-redeem] ${e && e.message}`);
    return jsonRes({ error: 'not_ready' }, 503, 'no-store');
  }
}

// 點數彙總放在這裡、不放點數區：它會分出通行證錄程加成（plus|）與每月點數兩類，點數區（chipsMe 那一區）的守門不准出現通行證的字樣。
// GET /api/points-summary?period=YYYY-MM 或 YYYY：一段期間（台北日期）的島民點數賺與花，給月度、年度回顧用。只讀，寫入總閘關著照樣回。
// 身分同 chips-me：Bearer（帳號），或 ?actor=（匿名裝置；帳號與併進帳號的裝置要改帶 Bearer，規則同 bountyIdentity 'wallet'）。
// 每一列算在哪一天：有 day 的照 day（錄程＝乘車日、雲端搭乘＝那一天、每月點數＝領的那天），沒有 day 的（兌換、v2 換算、合併）照寫入時間的台北日期。
// 分類照 kind 與 ref 前綴（v2 的籌碼列照 chipToPoints 換算）：
//   trip＝錄程列（含補差額）＋人工重判列；trips＝有點數的班數（錄程列不含補差額、人工重判列，一班一列）；
//   cloud／clouds＝雲端搭乘點數與次數；plus＝通行證錄程加成；monthly＝通行證每月點數；
//   other＝其餘人工調整（不含 v2 籌碼換算列：那是舊籌碼換成點數，不是這段期間賺的）；spent＝兌換花掉的（正數）。合併列（搬移與退款）不算。
async function pointsSummary(request, env) {
  const url = new URL(request.url);
  const period = url.searchParams.get('period') || '';
  const pm = period.match(/^(20\d\d)(?:-(0[1-9]|1[0-2]))?$/);
  if (!pm) return jsonRes({ error: 'bad_period' }, 400, 'no-store');
  const from = pm[2] ? `${pm[1]}-${pm[2]}-01` : `${pm[1]}-01-01`, to = pm[2] ? `${pm[1]}-${pm[2]}-31` : `${pm[1]}-12-31`;
  let who = url.searchParams.get('actor') || '';
  const auth = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (auth) {
    if (await rateLimited(env.AUTH_LIMITER, request)) return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
    const uid = await firebaseUid(env, auth[1]);
    if (!uid) return jsonRes({ error: 'unauthorized' }, 401, 'no-store');
    who = uid;
  } else if (await rateLimited(env.BOUNTY_LIMITER, request)) {
    return jsonRes({ error: 'rate_limited' }, 429, 'no-store');
  }
  if (!isActorId(who)) return jsonRes({ error: 'bad_actor' }, 400, 'no-store');
  try {
    const chips = await bountyChipsRules(env);
    let actor = who;                                     // Bearer 路徑：驗過的 uid 就是最終身分（同 chipsMe）
    if (auth) await bountyEnsureAccount(env, who);
    else {
      const idn = await bountyIdentity(request, env, who, 'wallet');
      if (idn.res) return idn.res;
      actor = idn.who;
    }
    const s = await env.DELAY_DB.prepare(
      "SELECT COALESCE(SUM(CASE WHEN kind='trip' OR (kind='adjust' AND (substr(ref,1,8)='rejudge|' OR substr(ref,1,5)='late|')) THEN p END),0) AS trip," +
      " COALESCE(SUM(CASE WHEN kind='adjust' AND substr(ref,1,5)='late|' THEN p END),0) AS late," +
      " COALESCE(SUM(CASE WHEN (kind='trip' AND instr(ref,'|topup|')=0) OR (kind='adjust' AND substr(ref,1,8)='rejudge|') THEN 1 END),0) AS trips," +
      " COALESCE(SUM(CASE WHEN kind='cloud' THEN p END),0) AS cloud, COALESCE(SUM(CASE WHEN kind='cloud' THEN 1 END),0) AS clouds," +
      " COALESCE(SUM(CASE WHEN kind='adjust' AND substr(ref,1,5)='plus|' THEN p END),0) AS plus," +
      " COALESCE(SUM(CASE WHEN kind='adjust' AND substr(ref,1,12)='passmonthly|' THEN p END),0) AS monthly," +
      " COALESCE(SUM(CASE WHEN kind='adjust' AND substr(ref,1,8)<>'rejudge|' AND substr(ref,1,5)<>'plus|' AND substr(ref,1,5)<>'late|' AND substr(ref,1,12)<>'passmonthly|' AND substr(ref,1,9)<>'v3points|' THEN p END),0) AS other," +
      " COALESCE(SUM(CASE WHEN kind='redeem' THEN -p END),0) AS spent" +
      " FROM (SELECT kind, ref, " + BOUNTY_POINTS_OF_ROW + " AS p, COALESCE(day, date(created_at / 1000 + 28800, 'unixepoch')) AS d" +
      " FROM chip_ledger INDEXED BY idx_chip_ledger_actor_day WHERE actor=?) WHERE d >= ? AND d <= ?"
    ).bind(chips.chipToPoints, actor, from, to).first();
    const n = k => Number(s && s[k]) || 0;
    return jsonRes({
      unit: 'point', period, from, to,
      earned: { trip: n('trip'), cloud: n('cloud'), plus: n('plus'), monthly: n('monthly'), other: n('other') },
      // lateBonus：earned.trip 裡有多少是誤點車加成（契約第 10 節）。已經算在 trip 裡，不要再加一次；放在 earned 外面，舊客戶端加總 earned 不會重複。
      lateBonus: n('late'),
      spent: n('spent'), trips: n('trips'), clouds: n('clouds'),
    }, 200, 'no-store');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'no-store');
  }
}

// ── 判定 cron 一發處理哪些班車──────────────────────────────────────────
// 第一段只列「班車清單」（每班一列：actor、乘車日、車次、批數、記在誰名下），不讀 payload；第二段才一班一班讀那班車的批次。
// 舊版一句 SELECT * 最多 4,001 列連 payload 一起讀進記憶體（每批上限 600 點，最壞近 100 MB，Workers 一個 isolate 只有 128 MB），
// 而且照上傳者自己填的兩個欄位排，不需要憑證就能把自己的垃圾排到最前面，
// 預算就全花在垃圾上，誠實的趟天天輪不到。
// 單發最多列幾班進清單（一列約兩百位元組，四千班不到 1 MB）。實際判得了幾班由子請求／牆鐘／讀取量預算決定、通常遠少於此；
// 這個上限只防清單本身長到不合理，超過的留到下一發（它們還是 pending），stat.truncated 標出來。
// 🔴 截斷時可信名額（head）最多佔清單的 BOUNTY_VERIFY_TRUSTED_SHARE，其餘位置先給一般班車：舊版依「head 最先」排好才截，
// 可信身分夠多、各自灌滿名額時，新使用者連清單都進不去，判定迴圈裡的份額完全不起作用。一般班車不夠填的話 head 照樣補滿。
const BOUNTY_VERIFY_MAX_TRAINS = 4000;
// 一班車 payload 的總長上限（payload 是純 ASCII 的 JSON，length() 的字元數＝位元組數）。誠實的一班車：客戶端每 60 秒送一批
// 60 點（@1Hz，一點約 39 位元組），十二小時的車約 1.7 MB；4 MB 約 28 小時，任何真的班車都到不了。
// 超過的整班判可疑、payload 不讀（同批數超量，見 bountyVerifyTrain）——一發同時留在記憶體的 payload 因此最多是「一班車 4 MB 再加一批」，
// 不是外部可控的量（舊版一句讀 4,001 批、每批 600 點，實測近 100 MB，Workers 一個 isolate 只有 128 MB）。
// 清單之後才灌進來的批次也一樣：逐班讀取那一句在 SQL 裡累加長度、超過就截住。
const BOUNTY_VERIFY_MAX_TRAIN_BYTES = 4 * 1024 * 1024;
// 「可信身分」每一發排在最前面的班數。可信＝帳號、併進帳號的裝置，或這個身分以前真的入帳過錄程籌碼
// （前者要真的登入，後者要先有一趟錄程入帳過籌碼）。8 班比任何人一天真的搭的班次都多。
const BOUNTY_VERIFY_TRUSTED_TRAINS = 8;
// 可信名額最多先用掉這一發剩下預算（子請求、牆鐘、讀取量各算）的這個比例，清單截斷時最多佔清單的這個比例。可信資格不難取得
// （入帳過一次錄程籌碼就算）——不設上限的話，少數可信身分各灌滿名額的昂貴垃圾車，可信名額就吃掉整發預算，新使用者的第一趟每一發都判不到。
// 用到份額之後，其餘的可信名額改與一般班車按輪次交錯排（同一輪裡一般班車先；同一輪的一般班車判完、還有預算就接著判），見 bountyVerifyOrder。
const BOUNTY_VERIFY_TRUSTED_SHARE = 0.5;
// 判定的租約：同一時間只准一發在判（kv_blobs 一列，值是 {token, until}）。兩發重疊（平台重送、owner 手動觸發）時，
// 籌碼與去重本來就只會記一次，但 v1 的點數與 sample_count 會各加一次（實測 21→42）。
// 20 分鐘＞Cron 一發的牆鐘上限 15 分鐘：被平台中途砍掉、來不及釋放的租約，下一發一定已經過期、拿得到。
// 萬一真有一發跑超過 20 分鐘、租約被下一發接手，bountyVerifyTrain 第②③段每一句寫入的租約圍欄（BOUNTY_VERIFY_HELD）讓它之後的寫入不動任何列。
const BOUNTY_VERIFY_LEASE_KEY = 'bounty_verify_lease';
const BOUNTY_VERIFY_LEASE_MS = 20 * 60 * 1000;
// 判定寫入的兩道圍欄，接在每一句寫入的 WHERE 後面（兩者都是「整句不動任何列」，不丟錯）：
//   ・HELD：租約還是這一發的（綁 BOUNTY_VERIFY_LEASE_KEY、這一發的租約值）。這一發若跑超過租約、被下一發接手，之後的寫入全部落空，
//     留給接手的那一發做——點數、sample_count 不會加兩次，籌碼不會兩發各自讀到「今天還沒領」再各自寫。
//   ・PENDING：這一班車讀進來的樣本此刻「全部還在、而且都還沒判」（綁那些 id 的 JSON 陣列與筆數）。判定途中帳號被刪（樣本已刪），
//     或這些列已被別人判掉，籌碼與去重登記都不寫——刪掉的帳號不會再長出一筆帳。
//     INDEXED BY 主鍵的自動索引、「+verdict」的一元加號，理由同 bountyVerifyTrain ③ 的標記那句：只走主鍵點查，不去掃 idx_samples_pending、不掃全表。
const BOUNTY_VERIFY_HELD = ' AND EXISTS (SELECT 1 FROM kv_blobs WHERE k=? AND v=?)';
const BOUNTY_VERIFY_PENDING = " AND (SELECT COUNT(*) FROM bounty_samples INDEXED BY sqlite_autoindex_bounty_samples_1 WHERE id IN (SELECT value FROM json_each(?)) AND +verdict='pending') = ?";
// 判定時出過錯的班車（kv_blobs 一班一列，鍵＝這個前綴＋actor|乘車日|車次，值＝{at, error, n}，n＝出錯幾次）：
// 出錯 BOUNTY_VERIFY_STRIKES_TO_LAST 次起，之後每一發都排在清單最後。
// 一班車的資料若會讓判定丟錯（任何資料相依的程式缺陷），它每一發都會丟同一個錯；排在前面的話每一發都卡在它、後面的誠實班車永遠輪不到
// ——而且上傳者可以一次送很多班這種車。記下來、排到最後，它就只花得到「別人都判完之後剩下的預算」。
// 不自動判可疑：同一個錯也可能是暫時的 D1 錯誤或我們自己的程式缺陷（那時每一班都會出錯），判下去就是讓誠實的趟拿不到籌碼；
// 這些列只是排序往後，修好之後自然判得過。持續出錯的班車看 console.error 的那一行（含這個鍵）或直接查 kv_blobs 人工處理。
// 記錄的清掃：判得過就刪（同一發）；每一發開頭另掃一次「那班車已經沒有 pending 列」的記錄（見 bountyVerifyCron）；刪帳號一起刪（bountyPurgeUid）。
const BOUNTY_VERIFY_STRIKE_PREFIX = 'bounty_verify_strike|';
// 出錯幾次才排到最後：一次就排最後的話，被一次暫時錯誤（D1 連線中斷之類）記過的誠實班車，
// 在預算被塞滿的夜裡永遠輪不到——記錄沒有過期、只在判過之後才刪（實測 20/20 次在 10 發內一次都沒判到）。
// 兩次：真的會讓判定丟錯的班車每一發都丟同一個錯，第二發起就排最後，只多花一發它自己的量；同一班連兩次撞上暫時錯誤的機會小得多。
const BOUNTY_VERIFY_STRIKES_TO_LAST = 2;
// 一發最多印幾班的完整錯誤（console.error 帶 stack）；其餘只記在 kv_blobs 的出錯記錄、判定那一行寫總數
// （系統性出錯——schema 漂移、我們自己的缺陷——時每一班都丟錯，四千班一發約 5.5 MB 的 log，之後每一發再來一次）。
const BOUNTY_VERIFY_ERROR_LOGS = 5;
// 出錯記錄的鍵範圍：鍵＝前綴＋actor|乘車日|車次，actor 只有 [A-Za-z0-9_-]（isActorId）、乘車日是 YYYY-MM-DD、車次是 [0-9A-Za-z]，都不含「|」。
// 「}」是「|」的下一個字元，所以 [前綴, 前綴最後的「|」換成「}」) 恰好是所有出錯記錄——走 kv_blobs 主鍵的範圍掃描，不碰 kv_blobs 裡別的快取。
const BOUNTY_VERIFY_STRIKE_HI = BOUNTY_VERIFY_STRIKE_PREFIX.slice(0, -1) + '}';
// 從鍵拆回 actor／乘車日／車次的 SQL 片段（k＝鍵那一欄的寫法）。L＝actor 在鍵裡的起點（1 起算）；bar＝actor 後面那個「|」在前綴之後的位置。
function bountyStrikeParts(k) {
  const L = BOUNTY_VERIFY_STRIKE_PREFIX.length + 1, bar = `instr(substr(${k}, ${L}), '|')`;
  return { actor: `substr(${k}, ${L}, ${bar} - 1)`, day: `substr(${k}, ${L} + ${bar}, 10)`, train: `substr(${k}, ${L} + ${bar} + 11)` };
}
// 路段懸賞的判定時段：UTC 19:30 ＝ 台北 03:30（前一營運日的列車都已收班）。scheduled() 對這個字串只跑
// 估值＋驗證、不跑每日 ingest。正式環境的 trigger 由 owner 另外加（wrangler.jsonc 的 crons）——
// 程式不認得的 cron 字串一律掉進每日 ingest 分支，所以光加 trigger、不靠這個獨立分流，判定一樣不會跑。
const BOUNTY_CRON = '30 19 * * *';
// 凌晨補判：03:30 那一發受 D1 每發 1,000 次查詢所限（見 BOUNTY_SUBREQ_BUDGET），積壓多的晚上判不完，資料可用標記也輪不到。
// 不另加 trigger（ship-web 不會登記新 cron），借每 5 分鐘的天氣那一發（WEATHER_CRON）：台北 03:35～05:00 之間的每一發，
// 天氣做完再判一次、標一次（每一發各有自己的 1,000 次額度；不跑估值——估值一晚一次就夠）。沒有積壓時只多幾句查詢。
// 判定有租約（BOUNTY_VERIFY_LEASE_KEY），跟 03:30 那一發重疊也不會重判；資料可用標記本來就不圍租約（見 bountyUsableCron）。
const BOUNTY_CATCHUP_FROM_MIN = 3 * 60 + 35, BOUNTY_CATCHUP_TO_MIN = 5 * 60;   // 台北時間、一天的第幾分鐘，含頭不含尾
function bountyCatchUpDue(ms) {
  const d = new Date(Number(ms) + 8 * 3600e3), m = d.getUTCHours() * 60 + d.getUTCMinutes();
  return m >= BOUNTY_CATCHUP_FROM_MIN && m < BOUNTY_CATCHUP_TO_MIN;
}
// 判定＋資料可用標記（03:30 那一發在估值之後跑；凌晨補判只跑這一段）。cenv 是 bountyCounted 包過的 env，兩段共用同一個計數器。
async function bountyJudgeAndFlag(cenv) {
  let q = null;
  try {
    q = await bountyVerifyCron(cenv);
    // 判定途中有班車出錯（出錯的班車記下來、繼續下一班，D1 不能用才停手）：錯誤已在判定裡接住、不再往外丟，
    // 這一行改用 error 等級印——與以前「整發丟例外」時同一個等級，警示照樣看得到
    (q.stopBy === 'error' || q.errors ? console.error : console.log)(bountyVerifyLine(q));
  } catch (e) { console.error('[cron bounty 驗證] 失敗:', (e && e.stack) || String(e)); }
  // 「資料可用」標記排在判定之後、跟判定與點數分開（見 bountyUsableCron），用同一個計數器剩下的預算。
  // 判定因為 D1 不能用而停手（stopBy 'error'）時不跑：同一個 D1，再試只是多一串錯誤。子請求印整發累計（估值＋判定＋這一段）。
  if (!q || q.stopBy !== 'error') try {
    const u = await bountyUsableCron(cenv);
    console.log(`[cron bounty 可用] 班車 ${u.trains}、列 ${u.rows}（可用 ${u.usable}、對不上 ${u.mismatch}、比不了 ${u.unknown}）` +
      `${u.skipped ? `、太大略過 ${u.skipped} 班` : ''}` +
      `${u.budgetStop ? '、預算用完先停' : ''}${u.errors ? `、出錯 ${u.errors}` : ''}／整發子請求 ${u.subreq}`);
  } catch (e) { console.error('[cron bounty 可用] 失敗:', (e && e.stack) || String(e)); }
}

// ── 子請求預算────────────────────────────────────────────────
// Cloudflare Workers 付費方案每次執行（一發 cron／一個請求）預設最多 10,000 個子請求（wrangler.jsonc 的 limits.subrequests 可調高，
// 上限一千萬），而且 D1 的每一次呼叫（first／run／all／raw、每一次 batch、exec）、env.ASSETS.fetch、任何對外 fetch 全部一起算，
// 超過就在中途丟錯。判定 cron 每一班車要打十幾到幾十次 D1，積壓夠多時一發做不完——所以每一發自己數，用到預算就停在
// 「班車的邊界」，剩下的仍是 pending 留給下一發（籌碼入帳與去重登記都在標記已判定之前、冪等，所以只是延後，不會遺失、不會重複）。
// 🔴 先撞到的是 D1 自己的上限，不是上面那 10,000：D1 一次執行最多 1,000 次查詢（Workers Paid；一次 batch() 算一次），
// 超過之後每一句都被拒（Too many API requests by single Worker invocation）。以前預設 8000，積壓超過約一千次查詢的那一晚，
// 判定在中途撞上限、連出錯記錄都寫不進去（stopBy 'error'），排在後面的「資料可用」標記整段不跑——每晚如此，標記就一直停著。
// 預設 900＝1,000 扣掉最後一班的超出量（停手點在班車開始前，一班十幾次）與同一發裡沒數到的幾句（天氣那一發的補判見 BOUNTY_CATCHUP_*）。
// 一發做不完的，由凌晨的補判（bountyCatchUpDue）接著做。env.BOUNTY_SUBREQ_BUDGET 可覆寫（測試用）。
const BOUNTY_SUBREQ_BUDGET = 900;
// 牆鐘預算：Cron 一發的牆鐘上限是 15 分鐘，官方明文把等待 D1 回應的時間也算進去。子請求預算管的是「次數」，管不到
// 「D1 那天特別慢」——每次 100 ms 的話 8000 次就是 13 分鐘多，被平台從中間砍掉的那一班會停在半路（已標判定、點數沒寫完）。
// 所以同一個停手點（每班車開始前）也看從這一發開始到現在過了多久：預設 10 分鐘就停，留 5 分鐘給最後那一班與收尾。
// 計時起點是計數器建立的時候（scheduled() 包 env 那一刻，所以估值花的時間也算進去）。Workers 的 Date.now() 只在 I/O 之後前進，
// 每一班車都有 D1 I/O，所以這裡讀得到真的經過時間。env.BOUNTY_WALL_BUDGET_MS 可覆寫（測試用）。
const BOUNTY_WALL_BUDGET_MS = 10 * 60 * 1000;
// 讀取量預算：一發讀進 Worker 的 payload 總長（位元組）。判定的 CPU 幾乎全花在解析與比對讀進來的點上，
// 與讀進來的量成正比；子請求與牆鐘都量不到它（Workers 的 Date.now() 在純運算時不前進，CPU 上限到了是整發被平台砍掉，
// 不是停在班車邊界）。一班車的上限是 4 MB（BOUNTY_VERIFY_MAX_TRAIN_BYTES），可信名額若全是 4 MB 的垃圾車，
// 沒有這一項就會重演 verify_bounty_hardening.mjs 的 N1 那種失敗（同檔的 N1f 守的就是這一項）：預算（這裡是 CPU）在可信名額上用完、新使用者判不到。所以它和子請求、牆鐘一樣：同一個停手點（每班車開始前）看，
// 可信名額也只能先用掉剩下的一半。env.BOUNTY_BYTES_BUDGET 可覆寫（owner 調高 limits.cpu_ms 時一併調高）。
// 預設 128 MB 的根據（09-30 本機實測，node 同一顆 V8、連 node:sqlite 讀列的成本一起算＝保守上界）：縱貫線南段整條停站車
// （20,030 點、一班 1.3 MB）20 班，扣掉同樣 20 班短車的基準，每 MB 約 27–28 ms CPU——128 MB 約 3.6 秒。
// 對手刻意挑的點形狀更貴（假日、整班洗亂、acc 亂數、每列 128 點，每 MB 約 42 ms），用預設預算直接跑一發約 5.3 秒，
// 離 Workers 預設的 CPU 上限 30 秒約 5.7 倍的餘裕（平台機器較慢、同一發還有估值）。誠實的通勤一班約幾十 KB，這一項平常碰不到。
const BOUNTY_BYTES_BUDGET = 128 * 1024 * 1024;
// 讀取量的每列折算：CPU 不只跟 payload 的位元組成正比，也跟「列數」成正比——每一列都要從 D1 的結果變成一個物件、
// 各自 JSON.parse 一次、各自組樣本。一班 720 列、每列 1 點（上傳端點每人每乘車日 720 批的上限）的車，payload 只有約 27 KB，
// 只數位元組的話，這種車一發可以判到子請求預算用完（約 1,600 班、本機 6.6 秒 CPU），計入的讀取量卻只有預算的三成，讀取量預算形同沒有。
// 所以讀取量＝payload 位元組＋列數 × BOUNTY_BYTES_PER_ROW。384 的根據（09-30 本機實測，同一顆 V8、連 node:sqlite 讀列＝保守上界）：
// id／actor 拉到上傳端點允許的最長（132／64 字元），40 班 × 720 列對 40 班 × 1 列，每多一列 7.9–12.2 µs CPU；
// 同一個行程量的 payload 是每 MB 24–29 ms——一列折合 300–400 位元組，取 384。誠實的車每列是一批幾十到幾百個點（幾 KB），這一項約佔讀取量的一到兩成。
const BOUNTY_BYTES_PER_ROW = 384;
// 把 env 包一層：DELAY_DB 與 ASSETS 的每一次呼叫都會累加同一個計數器（env.__bountySubreq）。已經包過的 env 原樣回傳——
// scheduled() 先包一次再交給估值與判定兩支，兩支共用同一個計數器；直接呼叫 bountyVerifyCron（測試）時，它自己包一個。
// 為什麼不在每個呼叫點各自數：呼叫點散在十幾個函式裡（估值、判定、身分解析、籌碼、登記），漏數一處，預算就是假的。
// 只有 DELAY_DB 與 ASSETS 被數：這條 cron 路徑上沒有別的對外 fetch（firebaseUid 等只在請求處理路徑用），
// 而且不能去包全域 fetch——同一個 isolate 可能同時在服務別的請求，全域包裝會誤數也會干擾它們。日後在這條路徑加對外呼叫，要自己 tick。
// 用 Object.create(env) 而不是 { ...env }：不假設 env 的綁定是可列舉的自有屬性；讀 env 其他欄位（BOUNTY_NOW 等）走原型鏈。
function bountyCounted(env) {
  if (env && env.__bountySubreq) return env;
  const want = Math.floor(Number(env && env.BOUNTY_SUBREQ_BUDGET));
  const wantWall = Math.floor(Number(env && env.BOUNTY_WALL_BUDGET_MS));
  const wantBytes = Math.floor(Number(env && env.BOUNTY_BYTES_BUDGET));
  // 牆鐘預算的覆寫值不能長過「租約－5 分鐘」：租約過期就會被下一發接手，停手點要落在租約之內、
  // 留 5 分鐘給最後那一班（與預設 10 分鐘對 Cron 15 分鐘上限留的餘裕相同）。
  const ctr = { n: 0, budget: want > 0 ? want : BOUNTY_SUBREQ_BUDGET, by: { query: 0, batch: 0, exec: 0, fetch: 0 },
    t0: Date.now(), wallMs: Math.min(wantWall > 0 ? wantWall : BOUNTY_WALL_BUDGET_MS, BOUNTY_VERIFY_LEASE_MS - 5 * 60 * 1000),
    bytes: 0, rows: 0, bytesBudget: wantBytes > 0 ? wantBytes : BOUNTY_BYTES_BUDGET };   // bytes／rows 由 bountyVerifyTrain 讀完一班車時累加
  const tick = k => { ctr.n++; ctr.by[k]++; };
  const wrapStmt = st => new Proxy(st, { get(t, k) {
    if (k === '_inner') return t;                             // batch 要交還真正的 prepared statement（真 D1 不收替身）
    if (k === 'bind') return (...a) => wrapStmt(t.bind(...a));
    if (k === 'first' || k === 'run' || k === 'all' || k === 'raw') return (...a) => { tick('query'); return t[k](...a); };
    const v = t[k];
    return typeof v === 'function' ? v.bind(t) : v;
  } });
  const db = env.DELAY_DB, assets = env.ASSETS;
  const cdb = db && new Proxy(db, { get(t, k) {
    if (k === 'prepare') return sql => wrapStmt(t.prepare(sql));
    if (k === 'batch') return stmts => { tick('batch'); return t.batch(stmts.map(s => (s && s._inner) || s)); };   // 一次 batch＝一個子請求，不論幾句
    if (k === 'exec') return sql => { tick('exec'); return t.exec(sql); };
    const v = t[k];
    return typeof v === 'function' ? v.bind(t) : v;
  } });
  const cassets = assets && new Proxy(assets, { get(t, k) {
    if (k === 'fetch') return (...a) => { tick('fetch'); return t.fetch(...a); };
    const v = t[k];
    return typeof v === 'function' ? v.bind(t) : v;
  } });
  const cenv = Object.create(env);
  Object.defineProperties(cenv, {
    DELAY_DB: { value: cdb, enumerable: true, writable: true, configurable: true },
    ASSETS: { value: cassets, enumerable: true, writable: true, configurable: true },
    __bountySubreq: { value: ctr, enumerable: false, writable: false, configurable: true },
  });
  return cenv;
}
// 判定的實際次序：清單已經依 struck、head、rnd… 排好，這裡只把可信名額（head）切成兩段——
// room() 為真的時候照清單最先判；用到份額（room() 轉假）之後，其餘的 head 與一般班車按輪次（rnd，這個人的第幾班）交錯，
// 同一輪裡一般班車先，出錯 BOUNTY_VERIFY_STRIKES_TO_LAST 次以上（struck）的班車仍在最後。
// 為什麼交錯而不是整批排到一般班車之後：整批排後面的話，一個匿名身分灌 60 班，它的第 2…60 班
// 都排在誠實帳號被讓出的第 2 班前面——「一群分身＋一個灌水者」就把誠實帳號的當發判定量砍半。交錯之後灌水者一輪也只佔一格。
// 新使用者的第一班（rnd＝1）仍在任何讓出的名額之前（同一輪一般班車先），所以 verify_bounty_hardening.mjs 的 N1 守的保證不變：可信名額最多先用掉剩下預算的一半，新使用者的第一班判得到。
// 產生器是「要取下一班」那一刻才看 room()，看的是到目前為止真的花掉的預算。stat.headDeferred：被讓出的 head 班數。
// 排序是穩定的：同一輪裡各自保留清單原本的次序（一般班車的可信先、隨機；讓出的 head 依清單次序）。
function* bountyVerifyOrder(list, room, stat) {
  const head = [], rest = [], struck = [];
  for (const c of list) (Number(c.struck) ? struck : Number(c.head) ? head : rest).push(c);
  let i = 0;
  while (i < head.length && room()) yield head[i++];
  stat.headDeferred = head.length - i;
  yield* rest.concat(head.slice(i)).sort((a, b) => Number(a.rnd) - Number(b.rnd) || Number(a.head) - Number(b.head));
  yield* struck;
}
// 驗證那一行 log（BOUNTY_CRON 與舊的 15 4 分支共用）：營運上看這一行就知道這一發做了多少、有沒有被預算、錯誤或截斷擋下來。
const bountyVerifyLine = q => q.locked
  ? '[cron bounty 驗證] 跳過：另一發判定還在進行（租約未到期），這一發沒有動任何樣本'
  : `[cron bounty 驗證] ${q.trains} 班／${q.trips} 線組 → 採用 ${q.ok}／可惜 ${q.unusable}／可疑 ${q.suspect}／入帳點數 ${q.chips}` +
  (q.plus ? `／通行證加成 ${q.plus}` : '') +
  (q.plusDeferred ? `（⚠️ ${q.plusDeferred} 班查不到通行證資格：留 pending，下一發再判）` : '') +
  `／經過 ${Math.round((Number(q.elapsedMs) || 0) / 1000)} 秒／讀取 ${((Number(q.bytes) || 0) / 1048576).toFixed(1)} MB（${Number(q.rows) || 0} 列）／子請求 ${q.subreq}` +
  (q.budgetStop ? `（⚠️ ${{ wall: '牆鐘', bytes: '讀取量' }[q.stopBy] || '子請求'}預算用盡：剩下的班車留 pending，下一發接著判）` : '') +
  (q.errors ? `（⚠️ ${q.errors} 班判定出錯` + (q.stopBy === 'error'
    ? '，最後一次連記錄都寫不進 D1 而停手：剩下的班車留 pending，下一發接著判'
    : `：已記下（同一班第 ${BOUNTY_VERIFY_STRIKES_TO_LAST} 次出錯起排到最後）` + (q.errors > BOUNTY_VERIFY_ERROR_LOGS
      ? `，前 ${BOUNTY_VERIFY_ERROR_LOGS} 班的 console.error 有車次與 stack，其餘 ${q.errors - BOUNTY_VERIFY_ERROR_LOGS} 班只記在 kv_blobs 的出錯記錄`
      : '，前面的 console.error 有車次')) + `；最後一個錯誤：${q.error}）` : '') +
  (q.headDeferred ? `（可信身分的班車用到份額：其餘 ${q.headDeferred} 班改與其他人的班車按輪次交錯排）` : '') +
  (q.truncated ? '（⚠️ pending 班車數超過單發上限：截斷，剩下的下一發）' : '') +
  (q.oversize ? `（批數超過每日上限、整班判可疑 ${q.oversize} 班）` : '');

// 隔日判定。BOUNTY_NOW 只給測試用（cron 沒辦法等時間流過，而三態的判定與時間有關）。
// 只判「乘車日早於台北今天」的樣本：今天的趟可能還在車上、後半段還沒傳，現在判會把一趟切成兩半各自判
// （兩半各不到 minTripSec 就一顆籌碼都拿不到）；今天的列留 pending，明天連同後傳的批次一起判。
// 即使如此，仍可能有「前半段昨天判完、後半段（車上沒訊號、隔天才開 App）今天才到」的情形——那由每班車另查「先前已判定的列」
// 合併判斷籌碼（見 bountyCreditTripChips 的遲傳說明）。
async function bountyVerifyCron(env0) {
  // 子請求計數器：估值與判定同一發共用（scheduled() 先包好交進來）；直接呼叫這支（測試）時在這裡自己包一個。
  const env = bountyCounted(env0);
  const ctr = env.__bountySubreq;
  const rules = await bountyRules(env);
  const M = await bountyUnits(env);
  const now = Number(env.BOUNTY_NOW) || Date.now();
  // 點數設定缺漏（或規則檔被換回 v2）就整支中止（樣本留在 pending，明天再判）：與 coverageOf 的 quality.dwell、估值 cron 的
  // dwellReward 同一個慣例，不偷偷退回預設值——樣本一旦被標成「已判定」就補不回來，
  // 退回預設的代價是悄悄少發或多發點數，而且沒有任何錯誤訊息。檢查與錢包端點同一個（bountyPointsRulesOk）。
  if (!bountyPointsRulesOk(rules.chips)) throw new Error('invalid bounty rule: chips');
  const stat = { trips: 0, trains: 0, ok: 0, unusable: 0, suspect: 0, truncated: false, chips: 0, subreq: 0, bytes: 0, rows: 0,
    budgetStop: false, stopBy: null, elapsedMs: 0, oversize: 0, locked: false, error: null, errors: 0, headDeferred: 0 };
  // 租約（見 BOUNTY_VERIFY_LEASE_MS）：拿不到＝另一發還在判，這一發什麼都不動就回。用真時鐘（不是 BOUNTY_NOW）：租約管的是
  // 真實世界裡兩發有沒有重疊，與「判定當作今天是哪天」無關。值整串當鑰匙，釋放時只刪自己那一份。
  const lease = JSON.stringify({ token: crypto.randomUUID(), until: Date.now() + BOUNTY_VERIFY_LEASE_MS });
  const got = await env.DELAY_DB.prepare(
    "INSERT INTO kv_blobs (k, v, updated) VALUES (?, ?, datetime('now'))" +
    ' ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated = excluded.updated' +
    " WHERE COALESCE(json_extract(kv_blobs.v, '$.until'), 0) < ?"
  ).bind(BOUNTY_VERIFY_LEASE_KEY, lease, Date.now()).run();
  if (!(Number(got && got.meta && got.meta.changes) > 0)) {
    stat.locked = true;
  } else try {
    // ── 出錯記錄的清掃：那班車已經沒有任何 pending 列的記錄一律刪掉 ─────────────────
    // 判得過的當下就會刪（見下面的迴圈），但有兩條路會留下永遠刪不掉的記錄：刪那一句自己失敗（吞掉了），那班車之後不再進清單；
    // 記過之後裝置併進帳號（樣本改名到 uid），記錄的鍵還是裝置、清單裡再也沒有這個鍵。記錄只影響排序，留著不傷判定，
    // 但鍵本身就是「這個身分在這天搭了這班車」，不該無限期留著。一句、範圍掃描 kv_blobs 主鍵、每列一次 idx_samples_trip 點查；
    // 帶租約圍欄。失敗不要緊（下一發再掃），吞掉。
    try {
      const sp = bountyStrikeParts('kv_blobs.k');
      await env.DELAY_DB.prepare(
        'DELETE FROM kv_blobs WHERE k >= ? AND k < ? AND NOT EXISTS (SELECT 1 FROM bounty_samples s INDEXED BY idx_samples_trip WHERE s.actor = ' + sp.actor +
        ' AND s.trip_date = ' + sp.day + ' AND s.train_no = ' + sp.train + " AND +s.verdict = 'pending')" + BOUNTY_VERIFY_HELD
      ).bind(BOUNTY_VERIFY_STRIKE_PREFIX, BOUNTY_VERIFY_STRIKE_HI, BOUNTY_VERIFY_LEASE_KEY, lease).run();
    } catch (e) {}
    // ── 第一段：班車清單（一句，不讀 payload）─────────────────────────────────────────
    // 一列＝一班車（actor＋乘車日＋車次），附「記在誰名下」（who：與 resolveActor 同一條——帳號列回自己、併過的裝置回帳號）。
    // 排序：
    //   0. 以前判定時出過錯 BOUNTY_VERIFY_STRIKES_TO_LAST 次以上的班車（BOUNTY_VERIFY_STRIKE_PREFIX）一律排在最後，不論下面哪一條
    //      （只錯過一次的照常排）；
    //   1. 可信身分（trusted：帳號、併進帳號的裝置、或以前入帳過錄程籌碼）的前 BOUNTY_VERIFY_TRUSTED_TRAINS 班最先（head）——
    //      但最多先用掉剩下預算的 BOUNTY_VERIFY_TRUSTED_SHARE，其餘的 head 回到 2. 的輪次裡、同一輪排在一般班車之後（bountyVerifyOrder）；
    //   2. 其餘依「這個身分的第幾班」（rnd）輪流：每個人的第 1 班都排在任何人的第 2 班之前——一個身分灌再多班，一輪也只佔一格；
    //      同一輪裡可信的先；
    //   3. 同一格裡隨機（random()）。🔴 不可以用乘車日或 actor 當同輪的次序：兩者都是上傳者自己填的，舊版照這兩個欄位排，
    //      正是攻擊者拿來插隊的地方。
    // 清單超過 BOUNTY_VERIFY_MAX_TRAINS 班時，截斷不照上面的次序：head 依輪次排、只有前 MAX_TRAINS×SHARE 班保證進得了清單，
    // 超出的 head 排在一般班車之後才輪到（c 那一段的 hn）；截完再照上面的次序回傳。沒有截斷時回傳的次序與以前逐列相同。
    // rnd 的 PARTITION 用 who 不用 actor：一個帳號把一堆裝置併進來，或裝置併進帳號前後各傳一半，都還是同一個人、同一條隊伍。
    // 每班車的批數（n）與 payload 總長（bytes）只用來擋超量的車（見 bountyVerifyTrain）；payload 本身一律等第二段一班一班讀，
    // 記憶體只放一班的量。bytes 在 SQLite 裡算（要讀過 payload，但不送回 Worker）。
    // BOUNTY_VERIFY_ORDER='fixed' 只給測試用：把同一格的隨機換成（乘車日、actor、車次），讓驗收的結果可以寫死。
    const fixed = String(env.BOUNTY_VERIFY_ORDER || '') === 'fixed';
    const tie = fixed ? 'trip_date, actor, train_no' : 'random()';
    const cand = await env.DELAY_DB.prepare(
      'WITH t AS (' +
      ' SELECT s.actor AS actor, s.trip_date AS trip_date, s.train_no AS train_no, COUNT(*) AS n, SUM(length(s.payload)) AS bytes,' +
      ' CASE WHEN p.uid IS NOT NULL THEN s.actor ELSE COALESCE(p.merged_into, s.actor) END AS who,' +
      ' (p.uid IS NOT NULL OR p.merged_into IS NOT NULL) AS acct' +
      ' FROM bounty_samples s INDEXED BY idx_samples_pending LEFT JOIN bounty_points p ON p.actor = s.actor' +
      " WHERE s.verdict = 'pending' AND s.trip_date < ?" +
      ' GROUP BY s.actor, s.trip_date, s.train_no' +
      '), r AS (' +
      ' SELECT t.*, ROW_NUMBER() OVER (PARTITION BY who ORDER BY trip_date, actor, train_no) AS rnd,' +
      " (acct OR EXISTS (SELECT 1 FROM chip_ledger l INDEXED BY idx_chip_ledger_actor_day WHERE l.actor = t.who AND l.kind = 'trip')) AS trusted," +
      // 出錯次數：記錄的 n（舊格式沒有 n、或值不是 JSON，都算 1）；沒有記錄＝0。
      " COALESCE((SELECT CASE WHEN json_valid(x.v) THEN COALESCE(json_extract(x.v, '$.n'), 1) ELSE 1 END FROM kv_blobs x" +
      " WHERE x.k = '" + BOUNTY_VERIFY_STRIKE_PREFIX + "' || t.actor || '|' || t.trip_date || '|' || t.train_no), 0) AS strikes FROM t" +
      '), h AS (' +
      ' SELECT actor, trip_date, train_no, n, bytes, who, rnd, trusted, (trusted AND rnd <= ?) AS head, strikes, (strikes >= ?) AS struck,' +
      ' COUNT(*) OVER () AS total FROM r' +
      // hn：這一列在（同 struck 的）head 裡依輪次排第幾（非 head＝0）。截斷時 hn 超過 head 份額的排到一般班車之後。
      '), c AS (' +
      ' SELECT * FROM (SELECT *, CASE WHEN head THEN ROW_NUMBER() OVER (PARTITION BY struck, head ORDER BY rnd, ' + tie + ') ELSE 0 END AS hn FROM h)' +
      ' ORDER BY struck, hn > ?, head DESC, rnd, trusted DESC, ' + tie + ' LIMIT ?' +
      ')' +
      ' SELECT actor, trip_date, train_no, n, bytes, who, head, rnd, strikes, struck, total FROM c' +
      ' ORDER BY struck, head DESC, rnd, trusted DESC, ' + tie
    ).bind(taipeiDay(now), BOUNTY_VERIFY_TRUSTED_TRAINS, BOUNTY_VERIFY_STRIKES_TO_LAST,
      Math.floor(BOUNTY_VERIFY_MAX_TRAINS * BOUNTY_VERIFY_TRUSTED_SHARE), BOUNTY_VERIFY_MAX_TRAINS).all();
    const list = cand.results || [];
    if (list.length && Number(list[0].total) > list.length) stat.truncated = true;
    // 可信名額的份額從這裡起算：這一發剩下的子請求、牆鐘、讀取量預算，各 BOUNTY_VERIFY_TRUSTED_SHARE。
    // 讀取量＝payload 位元組＋列數 × BOUNTY_BYTES_PER_ROW（見該常數）。
    const readCost = () => ctr.bytes + ctr.rows * BOUNTY_BYTES_PER_ROW;
    const n0 = ctr.n, t0 = Date.now(), b0 = readCost();
    const headRoom = () => ctr.n - n0 < (ctr.budget - n0) * BOUNTY_VERIFY_TRUSTED_SHARE &&
      Date.now() - t0 < (ctr.wallMs - (t0 - ctr.t0)) * BOUNTY_VERIFY_TRUSTED_SHARE &&
      readCost() - b0 < (ctr.bytesBudget - b0) * BOUNTY_VERIFY_TRUSTED_SHARE;
    for (const c of bountyVerifyOrder(list, headRoom, stat)) {
      // 🔴 預算：在「開始處理下一班車之前」檢查，不在班車中間停——停在中間的話，籌碼與貢獻已經寫了、樣本卻還是 pending，
      // 下一發整班重跑（冪等、不會出錯，但白花一次）。停手時剩下的班車原封不動仍是 pending，下一發依上面的排序接著判。
      // 一班車自己的用量是有界的（幾十次），所以預算 8000 對官方上限 10,000 的餘裕足夠吸收「最後一班超出預算」。
      // 牆鐘也在同一個停手點看（見 BOUNTY_WALL_BUDGET_MS）：子請求還沒用完、但 D1 慢到時間快不夠，一樣停在班車邊界。
      if (ctr.n >= ctr.budget) { stat.budgetStop = true; stat.stopBy = 'subreq'; break; }
      if (Date.now() - ctr.t0 >= ctr.wallMs) { stat.budgetStop = true; stat.stopBy = 'wall'; break; }
      if (readCost() >= ctr.bytesBudget) { stat.budgetStop = true; stat.stopBy = 'bytes'; break; }
      // 一班車丟錯：每一條線的標記與寫入是同一筆交易（見 bountyVerifyTrain 的第③段），丟錯的那一組整組留 pending，
      // 下一發重判；籌碼與去重是冪等的，重判不會多發。接著分兩種情形：
      //   · 這班車自己的問題（它的資料讓判定丟錯）：記下來（BOUNTY_VERIFY_STRIKE_PREFIX，出錯次數 n＋1；第 BOUNTY_VERIFY_STRIKES_TO_LAST 次起
      //     每一發排到最後），繼續下一班——停手的話，這班車下一發還排在同一段、再讓判定停一次，一班壞車就能讓判定天天停擺。
      //   · D1 整個不能用（暫時錯誤、平台的查詢上限——D1 文件另寫著「每次呼叫 1,000 個查詢」）：連「記下來」那一句都寫不進去，
      //     後面每一班也會在第一句就失敗，停手。
      const strikeKey = BOUNTY_VERIFY_STRIKE_PREFIX + `${c.actor}|${c.trip_date}|${c.train_no}`;
      try {
        await bountyVerifyTrain(env, rules, M, now, c, stat, lease);
        // 以前出過錯、這次判得過：記錄刪掉（營運查這些列時，看到的只剩現在還判不過的班車）。刪不掉不要緊，它只影響排序、不影響判定，
        // 下一發開頭的清掃也會收掉。🔴 帶租約圍欄：被接手的這一發的寫入全部落空、這班車其實沒判到，
        // 不能把接手那一發剛為它寫的記錄刪掉。
        if (Number(c.strikes) > 0) {
          try { await env.DELAY_DB.prepare('DELETE FROM kv_blobs WHERE k=?' + BOUNTY_VERIFY_HELD).bind(strikeKey, BOUNTY_VERIFY_LEASE_KEY, lease).run(); }
          catch (e) {}
        }
      }
      catch (e) {
        stat.errors++;
        stat.error = String((e && e.message) || e).slice(0, 200);
        // 只印前 BOUNTY_VERIFY_ERROR_LOGS 班；其餘的鍵與錯誤都在 kv_blobs 的記錄裡，判定那一行寫總數。
        if (stat.errors <= BOUNTY_VERIFY_ERROR_LOGS) {
          console.error(`[cron bounty 驗證] 這班車判定出錯（${strikeKey}），記下來（同一班第 ${BOUNTY_VERIFY_STRIKES_TO_LAST} 次出錯起排到最後）：`, (e && e.stack) || String(e));
        }
        // 出錯次數累加（n）：新記錄 n＝1；已有記錄就在那一列的 n 上加 1（舊格式沒有 n、或值壞掉，都當 1）。帶租約圍欄。
        try {
          await env.DELAY_DB.prepare(
            "INSERT INTO kv_blobs (k, v, updated) SELECT ?, ?, datetime('now') WHERE 1" + BOUNTY_VERIFY_HELD +
            " ON CONFLICT(k) DO UPDATE SET v = json_set(excluded.v, '$.n'," +
            " (CASE WHEN json_valid(kv_blobs.v) THEN COALESCE(json_extract(kv_blobs.v, '$.n'), 1) ELSE 1 END) + 1), updated = excluded.updated"
          ).bind(strikeKey, JSON.stringify({ at: Date.now(), error: stat.error, n: 1 }), BOUNTY_VERIFY_LEASE_KEY, lease).run();
        } catch (e2) { stat.stopBy = 'error'; break; }
      }
    }
  } finally {
    try { await env.DELAY_DB.prepare('DELETE FROM kv_blobs WHERE k=? AND v=?').bind(BOUNTY_VERIFY_LEASE_KEY, lease).run(); }
    catch (e) {}                          // 釋放失敗：租約 20 分鐘後自己過期，下一發（隔天）照樣拿得到
  }
  stat.subreq = ctr.n;
  stat.bytes = ctr.bytes;
  stat.rows = ctr.rows;
  stat.elapsedMs = Date.now() - ctr.t0;
  return stat;
}

// 判定一班車（第二段）：c 是第一段清單的一列。只判 c 這個 actor 名下、這一刻仍是 pending 的批次。
async function bountyVerifyTrain(env, rules, M, now, c, stat, lease) {
  // 超量的車：批數超過每人每日上限（BOUNTY_MAX_BATCHES_PER_DAY）或 payload 總長超過 BOUNTY_VERIFY_MAX_TRAIN_BYTES。
  // 批數：上傳端點的額度檢查擋下之後還能多出來，只能是同時灌進來的請求鑽了「先數再寫」之間的空隙——誠實的客戶端一天錄不出這麼多批；
  // 總長：任何真的班車都到不了（見常數的說明）。整班一句標成 suspect（內部原因碼 oversize，不回給使用者），
  // payload 不讀：讀它正是這種車想做的事（一班車的量就是這一發記憶體的上限）。
  // 🔴 這一句也圍租約（BOUNTY_VERIFY_HELD）：被下一發接手之後、同一班又灌進超量批次時，舊的這一發不能把接手那一發
  // 正在判的列整班標成 oversize——那時接手那一發的標記改到 0 列，同一個 batch 的點數、認領、sample_count 卻照給（第③段另有 MARKED 擋這個形狀）。
  // 統計只算真的標到的。
  const oversize = async () => {
    const r = await env.DELAY_DB.prepare(
      "UPDATE bounty_samples INDEXED BY idx_samples_trip SET verdict='suspect', verdict_at=?, quality_code=NULL, reject_code='oversize', segs='[]', kept_d0=NULL, kept_d1=NULL" +
      " WHERE actor=? AND trip_date=? AND train_no=? AND verdict='pending'" + BOUNTY_VERIFY_HELD
    ).bind(now, c.actor, c.trip_date, c.train_no, BOUNTY_VERIFY_LEASE_KEY, lease).run();
    if (Number(r && r.meta && r.meta.changes) > 0) { stat.trains++; stat.oversize++; }
  };
  if (Number(c.n) > BOUNTY_MAX_BATCHES_PER_DAY || Number(c.bytes) > BOUNTY_VERIFY_MAX_TRAIN_BYTES) return oversize();
  // 讀取這一句本身也要有上界：第一段數完之後才灌進來的批次（同一個空隙）也不能讓它讀超過上限。批數靠 LIMIT；
  // 總長在 SQL 裡依讀取順序累加 payload 長度，只送回「加到前一列為止還沒超過上限」的列——送回來的最多是上限再加一批
  // （舊版這裡只有 LIMIT，清單當下不到 4 MB 的車，讀的時候可以已經長到 49 MB，全部送進這個 isolate）。
  // 最後一列的累加超過上限、或批數超過上限，就照上面判可疑、不拿去判。
  const rs = await env.DELAY_DB.prepare(
    'SELECT * FROM (SELECT *, SUM(length(payload)) OVER (ORDER BY submitted_at, id ROWS UNBOUNDED PRECEDING) AS cum_bytes' +
    " FROM bounty_samples INDEXED BY idx_samples_trip WHERE actor=? AND trip_date=? AND train_no=? AND verdict='pending')" +
    ' WHERE cum_bytes - length(payload) <= ? ORDER BY submitted_at, id LIMIT ?'
  ).bind(c.actor, c.trip_date, c.train_no, BOUNTY_VERIFY_MAX_TRAIN_BYTES, BOUNTY_MAX_BATCHES_PER_DAY + 1).all();
  const rows = rs.results || [];
  if (!rows.length) return;                // 第一段之後已被判掉（有租約，正常不會發生）
  // 讀取量預算（BOUNTY_BYTES_BUDGET）：讀進來就算，不論之後判不判得下去；位元組與列數都算（BOUNTY_BYTES_PER_ROW）。直接呼叫（沒包計數器）時不算。
  const ctr = env.__bountySubreq;
  if (ctr) { ctr.bytes += Number(rows[rows.length - 1].cum_bytes) || 0; ctr.rows += rows.length; }
  if (rows.length > BOUNTY_MAX_BATCHES_PER_DAY ||
    Number(rows[rows.length - 1].cum_bytes) > BOUNTY_VERIFY_MAX_TRAIN_BYTES) return oversize();
  // 依線分：一條線一組判定（直通車跨線的每一條線都算同一班，籌碼整班算一次）。
  // 線的鍵是 sys|ln_id（與 M.lines 同一個鍵空間）：ln_id 單獨在現有資料沒有撞名，但不該賴這個巧合。
  const lines = new Map();
  for (const r of rows) {
    const lk = `${r.sys}|${r.ln_id}`;
    (lines.get(lk) || lines.set(lk, []).get(lk)).push(r);
  }
  const { actor: readActor, trip_date: tripDate, train_no: trainNo } = rows[0];
  // ① 逐線判定（只讀不寫）：每一組用自己那條線的幾何算 verdict 與覆蓋段。
  const groups = [];
  for (const lineRows of lines.values()) {
    const trip = assembleTrip(lineRows);
    const line = M.lines[`${trip.sys}|${trip.lnId}`] || null;
    // uploadedAt：這一組批次裡最晚上傳的時間。防偽閘的日期窗以它為基準（見 integrityGate）。
    const uploadedAt = Math.max(0, ...lineRows.map(r => Number(r.submitted_at) || 0));
    const ctx = { line, now, uploadedAt, peakHoursBySys: M.peakHoursBySys };
    const ig = integrityGate(trip, ctx, rules);
    // 防偽閘第三重丟掉的孤立壞點不再參與任何計算（等於那幾點沒送，理由見 integrityGate）：品質閘、覆蓋率都用收下的點，
    // 只有品質閘的斷訊檢查吃原始的點（第四個參數，理由見 qualityGate）。方向也用防偽閘回的（收下的點整體往後退時會換方向，見 integrityGate 的淨位移）。
    // 籌碼的整班長度照舊用原始的點（assembleTrip 已認過午夜）：前次線組的長度是從存下的原始 payload 在 SQL 裡算的（下面 priorRs 的
    // t0／t1／u0／u1），兩邊要同一個基準。改用收下的點還會讓每趟少掉開頭不收的 2 點
    // （剛好 600 秒的趟變 598 秒、拿不到籌碼）。
    const kept = ig.pts ? { ...trip, pts: ig.pts, dir: ig.dir } : trip;
    const v = verdictOf(ig, qualityGate(kept, ctx, rules, trip.pts));
    const cov = (v.verdict === 'suspect' || !line) ? [] : bountyCoverage(kept, trip.pts, line, rules, M.peakHoursBySys)
      .filter(c => c.cov >= rules.quality.segCoverageMin);
    // dr：這一組收下的點切成的段（bountyKeptSegments，長的移動斷訊處切開）各段的里程與時刻範圍 { lo, hi, t0, t1 }。籌碼照 bountyLineMeters 接段算里程、
    // 判斷「整趟停在一站」（防偽閘不收的點不算，與覆蓋段同一個基準）。
    // rowRange：每一列寫進 kept_d0／kept_d1（範圍）與 kept_t0／kept_t1（那一段收下點的最早與最晚時刻）的段＝那一列最早一點的時刻正在錄的那一段（全部點都沒收下的列也照時刻歸段；沒有點的列歸第一段）。
    // 之後的發次讀前次組時取各列範圍的聯集（見 bountyPriorGroups），所以斷訊那一段之後也不會被接起來。只有一段時跟以前一樣：整組每一列都是收下點的最小與最大。
    // 不 ok 的組不參與籌碼，記 null（寫進庫也是 NULL）。
    let dr = null;
    const rowRange = new Map();
    if (v.verdict === 'ok') {
      const segs = bountyKeptSegments(kept.pts).map(s => ({ ...s, r: bountyDRange(s.lo, s.hi) })).filter(s => s.r);
      if (segs.length) {
        dr = segs; // rowRange 也指向同一段，誤點里程計完後隨判定一併保存。
        const t0Of = new Map();   // trip.pts 依時間排序：每一列第一次遇到的點就是它最早的點
        for (const p of trip.pts) { const id = trip.rowOf.get(p); if (id !== undefined && !t0Of.has(id)) t0Of.set(id, Number(p.t)); }
        for (const id of trip.sampleIds) {
          const t = t0Of.get(id);
          let k = 0;
          if (Number.isFinite(t)) while (k + 1 < segs.length && segs[k + 1].t0 <= t) k++;
          rowRange.set(id, segs[k]);
        }
      }
    }
    // gap：這一組原始的點裡超過 noFixGapSec 的斷訊加總（秒），籌碼的整班長度要扣掉（見 bountyCreditTripChips）。
    let gap = 0;
    for (let i = 1; i < trip.pts.length; i++) { const g = trip.pts[i].t - trip.pts[i - 1].t; if (g > rules.quality.noFixGapSec) gap += g; }
    groups.push({ trip, v, cov, dr, gap, rowRange });
  }
  // 身分：這班車記在誰名下——一班車解析一次，給前次線組的查詢用。
  // 讀樣本與寫入之間，這個裝置可能剛好被併進帳號（POST /api/bounty-merge：樣本與認領整批改名到 uid，原 token 那一列歸零只當墓碑）；
  // 第③段的讀寫因此不直接用這個 who，而是在每一句 SQL 裡當場再解析一跳（BOUNTY_WHO_SQL）；② 的籌碼與登記也在寫入的那一句裡解析。
  const who = await resolveActor(env, readActor);
  // 遲傳合併判：這班車先前已判定過的列（前一發 cron 判完的前半段）。actor 找「讀樣本時的 actor」與「此刻的身分」兩個：
  // 前半段是裝置 token 時期判的、中間登入合併過，樣本列已改名到 uid（或反過來），兩個都要找。走 idx_samples_trip。
  // 🔴 此刻的身分在這一句裡當場解析（BOUNTY_WHO_SQL，從上面的 who 再解析一跳）：合併若剛好落在上面的 resolveActor 與這一句之間，
  // 前半段已經改名到帳號，只綁 JS 解析出來的舊 token 就查不到——只拿後半段判，籌碼少發，而且後半段隨即標成已判定，之後再也補不回來。
  // 這些列只參與籌碼判斷（bountyPriorGroups 的說明）；同一班車前半段當時若已入帳，後半段改寫補差額（見 bountyCreditTripChips）。
  // 🔴 回傳的量有上界：payload 與 segs 都不送回 Worker，在 SQL 裡依線彙總成一條線一列——
  // 最壞的判定、所有列的最早與最晚樣本時間（只算數字型的 t；讀不出來的 payload 當空陣列，與 assembleTrip 吞掉壞 JSON 同一個結果）、
  // 有沒有任何一列自報模擬器。列數≤線數：上傳端點只收題庫裡有的線（bountySubmit 的白名單），不隨前次的列數或併進來的裝置數長大。
  // （舊版每一列都送回 segs——判定時寫下的整組覆蓋段，最長的線一列約 8 KB；列數是「這班車前次的批數」，一個帳號併 k 台都錄了同一班的裝置
  // 就是 k 倍，實測 k＝10 約 75 MB，而 Workers 一個 isolate 只有 128 MB。）
  // ivs：ok 列在判定當下寫下的收下點里程範圍（kept_d0／kept_d1，兩欄都是數字才算）。同一段的列寫的是同一個範圍，內層依範圍分組、
  // 一段一個「d0:d1:t0:t1:u0:u1:q0:q1」（t／u 是那一段各列原始樣本的最早與最晚時刻、跨午夜的另給 u；q 是判定當下寫下的收下點時刻），
  // 外層以逗號串起來；不讀 payload 的 d（見 bountyPriorGroups）。
  // 回傳的量是「段數」，不是列數。🔴 不再取全部列的最小與最大：那會把長斷訊兩邊、或前後兩發中間沒錄到的里程接起來（見 bountyLineMeters）。
  const KEPT_OK = "s.verdict = 'ok' AND typeof(s.kept_d0) IN ('integer', 'real') AND typeof(s.kept_d1) IN ('integer', 'real')";
  // 讀 pending 時已 SELECT *，用回來的欄位判斷遷移是否齊全。舊庫照舊讀寫八項，無須額外查表。
  const keepLate = Object.hasOwn(rows[0], 'kept_late_m') && Object.hasOwn(rows[0], 'kept_late_min');
  const priorRs = env.DELAY_DB.prepare(
    'SELECT sys, ln_id, MAX(worst) AS worst, MIN(t0) AS t0, MAX(t1) AS t1, MIN(u0) AS u0, MAX(u1) AS u1,' +
    " group_concat(CASE WHEN k0 IS NOT NULL THEN k0 || ':' || k1 || ':' || COALESCE(t0, '') || ':' || COALESCE(t1, '') || ':' || COALESCE(u0, '') || ':' || COALESCE(u1, '')" +
    " || ':' || COALESCE(q0, '') || ':' || COALESCE(q1, '')" +
    (keepLate ? " || CASE WHEN lm IS NOT NULL AND lmin IS NOT NULL THEN ':' || lm || ':' || lmin ELSE '' END" : '') +
    ' END) AS ivs,' +
    ' MAX(sim) AS sim FROM (' +
    'SELECT s.sys AS sys, s.ln_id AS ln_id,' +
    ` CASE WHEN ${KEPT_OK} THEN s.kept_d0 END AS k0, CASE WHEN ${KEPT_OK} THEN s.kept_d1 END AS k1,` +
    // q0／q1：那一段收下點的時刻（kept_t0／kept_t1，兩欄都是數字才算；0019 之前判的舊列是 NULL，退回 t0／t1 或 u0／u1）
    ` MIN(CASE WHEN ${KEPT_OK} AND typeof(s.kept_t0) IN ('integer', 'real') AND typeof(s.kept_t1) IN ('integer', 'real') THEN s.kept_t0 END) AS q0,` +
    ` MAX(CASE WHEN ${KEPT_OK} AND typeof(s.kept_t0) IN ('integer', 'real') AND typeof(s.kept_t1) IN ('integer', 'real') THEN s.kept_t1 END) AS q1,` +
    (keepLate ? ' MAX(s.kept_late_m) AS lm, MAX(s.kept_late_min) AS lmin,' : '') +
    " MAX(CASE s.verdict WHEN 'suspect' THEN 2 WHEN 'ok' THEN 1 ELSE 0 END) AS worst," +
    " MIN(json_extract(j.value, '$.t')) AS t0, MAX(json_extract(j.value, '$.t')) AS t1," +
    // u0／u1：同一組的 t 若跨過午夜（t1−t0 超過半天），改用「小於半天的加一天」之後的最早與最晚（與 assembleTrip 同一條，見 bountyUnwrapMidnight）
    ` MIN(CASE WHEN json_extract(j.value, '$.t') < ${BOUNTY_HALF_DAY_SEC} THEN json_extract(j.value, '$.t') + 86400 ELSE json_extract(j.value, '$.t') END) AS u0,` +
    ` MAX(CASE WHEN json_extract(j.value, '$.t') < ${BOUNTY_HALF_DAY_SEC} THEN json_extract(j.value, '$.t') + 86400 ELSE json_extract(j.value, '$.t') END) AS u1,` +
    " MAX(CASE WHEN json_valid(s.client) THEN json_type(s.client, '$.simulator') = 'true' END) AS sim" +
    " FROM bounty_samples s INDEXED BY idx_samples_trip LEFT JOIN json_each(CASE WHEN json_valid(s.payload) THEN s.payload ELSE '[]' END) j" +
    "  ON j.type = 'object' AND json_type(j.value, '$.t') IN ('integer', 'real')" +
    ' WHERE s.actor IN (?, ' + BOUNTY_WHO_SQL + ") AND s.trip_date=? AND s.train_no=? AND s.verdict <> 'pending'" +
    ' GROUP BY s.sys, s.ln_id, k0, k1)' +
    ' GROUP BY sys, ln_id'
  ).bind(readActor, who, who, tripDate, trainNo);
  // 誤點車加成（2026-12-10，契約第 10 節）：這班車乘車日與隔天（跨午夜的車；逐站事件的 service_date 是觀測的台北日）的官方逐站誤點，
  // 跟前次線組同一個 batch 讀：每班車的子請求數不變（verify_bounty_cron2.mjs 的 K4 手算）。不是台鐵的車讀到的列，bountyLateOf 不會用。
  const [priorRes, lateRes] = await env.DELAY_DB.batch([priorRs,
    env.DELAY_DB.prepare(BOUNTY_LATE_OBS_SQL).bind(tripDate, addDays(tripDate, 1), trainNo)]);
  const priorRows = (priorRes && priorRes.results) || [];
  const lateObs = bountyLateObs(lateRes && lateRes.results, tripDate);
  const prior = bountyPriorGroups(priorRows);
  // 模擬器（開發、審查、QA 用 GPX 重播）：這班車「本次或前次」任何一列自報模擬器，這班車只留判定結果（下面照寫 verdict 等欄），
  // 不發籌碼、不登記去重、不動看板（sample_count／covered_at／人數）、不給舊點數、不關認領——
  // 每個模擬器安裝都是新的 installId，算進去會把正式環境的收滿人數灌上去，而收滿會讓卡片下架。
  // 前次也要看：模擬器的前半段先判掉、後半段換一批「乾淨」的列才到，不能靠分兩發洗掉旗標。前次的旗標在 SQL 裡讀（sim 欄），
  // 判準與 bountyClientOf 相同：client 是 JSON 物件而且 simulator 嚴格等於 true（client 由 sanitizeClient 寫入，只可能是那三個鍵或 null）。
  const isSim = r => bountyClientOf(r).simulator === true;
  const sim = rows.some(isSim) || priorRows.some(r => Number(r.sim) === 1);
  // ② v2 的兩件事（籌碼入帳、每段去重登記）刻意排在「標記已判定」之前：兩者都是冪等的（帳本 UNIQUE＋同班車查詢、
  // 登記 NOT EXISTS），所以中途失敗時這一班車仍是 pending、下一發整班重跑一次，不會重複發、也不會漏發。
  // 反過來排（先標已判定、再寫）的話，中途失敗的那一班就永遠是「已判定、沒有籌碼」。
  // 而且必須等「所有線組都判完」才入帳、再逐線標記：籌碼要看整班車（任一線 ok、任一段落在偏遠線 ×2、整班車的長度），
  // 先標了其中一條線再失敗，重跑時那條線已不是 pending——這時前次線組（prior）就接手：重跑會把它讀成前次線組，籌碼判斷仍看得到它。
  // 籌碼對整班車呼叫一次（沒有任何 ok 線組就是 0 ＝不寫；任何一組 suspect 也是 0）；去重登記只有 ok 的線組才做（unusable／suspect 不算貢獻）。
  // 整段收滿（covered_at）也在這一步、跟登記同一個 batch 裡寫（見 bountyRegisterContrib）。
  // 所有 ok 線組的覆蓋段併成一次登記：段鍵以 sys|ln_id 開頭，不同線的段不會撞在一起，併起來與逐線各登一次的結果相同，子請求固定一個。
  // 🔴 兩件事都帶圍欄（fence）：租約還是這一發的、這一班讀進來的樣本全部還是 pending（BOUNTY_VERIFY_HELD／BOUNTY_VERIFY_PENDING）。
  // 被接手或樣本被刪（帳號刪除）時，兩件事都整句落空，這一班留給下一發（或隨帳號消失）。
  const fence = { lease, ids: JSON.stringify(rows.map(r => r.id)), n: rows.length };
  if (!sim) {
    // null＝通行證資格查不完整（見 bountyCreditTripChips）：這班車什麼都還沒寫，整班留 pending、下一發再判。
    const credited = await bountyCreditTripChips(env, rules, groups, prior, now, who, fence, stat, lateObs);
    if (credited === null) { stat.plusDeferred = (stat.plusDeferred || 0) + 1; return; }
    stat.chips += credited;
    const okKeys = groups.filter(g => g.v.verdict === 'ok').flatMap(g => g.cov.map(c => c.key));
    if (okKeys.length) await bountyRegisterContrib(env, rules, who, okKeys, now, fence);
  }
  // ③ 逐線：先讀這一組的認領與板價，再用「一個 batch」同時做完標記已判定、給點數、推進 sample_count、關認領。
  // 🔴 一個 batch＝一筆交易：舊版先標記、再另外寫點數與認領，中間任何一句失敗（D1 暫時錯誤、平台中止），這一組已經不是 pending、
  // 重跑不會再處理，它的點數、sample_count、認領就永久漏掉（逐一在 34 個呼叫點注入例外，9 處重現）。
  // 現在要嘛整組寫完、要嘛整組留 pending 等下一發。為了放得進一個 batch，所有「逐段一句」都改成「一組一句」：
  // 標記用 json_each 帶整組的樣本 id（舊版一批一句、每句重複綁整份覆蓋段 JSON，一班長車可達數百句、數 MB）；
  // sample_count 與關認領用 (seg_key, train_kind, dir, kind, slot) IN (json_each) 一句做完整組。
  // 🔴 身分在每一句裡當場解析（BOUNTY_WHO_SQL）：讀認領、寫點數、關認領都用「此刻的」帳號——合併若剛好落在這一班的判定途中
  // （樣本與認領已被改名到 uid），點數不會寫進已併掉的墓碑、認領也查得到關得掉。
  const WHO_SQL = BOUNTY_WHO_SQL;
  const IN_UNITS = "(seg_key, train_kind, dir, kind, slot) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]')," +
    " json_extract(value, '$[2]'), json_extract(value, '$[3]'), json_extract(value, '$[4]') FROM json_each(?))";
  // 🔴 租約圍欄：③ 的每一句都帶「租約還是這一發的」這個條件（綁 BOUNTY_VERIFY_LEASE_KEY 與這一發的租約值）。
  // 租約比平台給一發的牆鐘上限長，正常不會有兩發同時寫；萬一這一發跑超過租約、被下一發接手，它之後的 batch 整組不動任何列
  // （同一筆交易裡每一句看到同一個租約值），那一組留 pending 給接手的那一發——點數與 sample_count 不會加兩次，標記也不會搶先把列標走。
  // ② 的籌碼與登記也圍（同一道 BOUNTY_VERIFY_HELD，另加「樣本還在」）：冪等擋得住「同一班發兩次」，擋不住「兩發各自讀到今天還沒領、各自寫」。
  const HELD = BOUNTY_VERIFY_HELD;
  // 🔴 MARKED：點數、sample_count、關認領另帶「這一組的樣本此刻全部是這一句剛標上的判定」（verdict 與 verdict_at＝這一發的 now，
  // 筆數等於這一組的樣本數）。同一個 batch 的標記那句只標「還是 pending」的列；列若已被別人標走（交錯：舊的一發把整班標成 oversize）
  // 或已被刪掉（判定途中刪帳號），標記改到的少於這一組，後面三句就不動——不再「標記沒標到、點數照給」，也不替已刪的帳號長出點數列。
  // INDEXED BY 主鍵的自動索引、「+verdict」「+verdict_at」的一元加號，理由同標記那句：只走主鍵點查（id IN json_each），不去掃 idx_samples_pending、不掃全表。
  const MARKED = ' AND (SELECT COUNT(*) FROM bounty_samples INDEXED BY sqlite_autoindex_bounty_samples_1 WHERE id IN (SELECT value FROM json_each(?)) AND +verdict=? AND +verdict_at=?) = ?';
  // 統計只算「標記那句真的標到列」的線組與班車（舊版讀完列就先加，出錯或被接手的那一班也算進「判了幾班」）。
  // 標記可能是幾句（一段一句，見下面的 byRange）：前 k 句任一句標到列就算。
  const marked = (res, k) => Array.isArray(res) && res.slice(0, k).some(x => Number(x && x.meta && x.meta.changes) > 0);
  let judged = 0;
  for (const { trip, v, cov, rowRange } of groups) {
    // 只標「此刻仍是 pending」的列（有租約，正常一定全是）。
    // 🔴 INDEXED BY 主鍵的自動索引是刻意的：這一句只能走主鍵（id IN json_each：每個 id 一次點查）。沒有統計時，SQLite 會拿
    // verdict='pending' 去走 idx_samples_pending，把全站所有 pending 列掃一遍再用 id 過濾——每一組都掃一次，積壓越多越慢
    // （四千班積壓就是四千次全表級的掃描）；舊版用「+verdict」的一元加號擋這一條，但表很小時算的統計（見 BOUNTY_WHO_SQL 下面
    // 「查詢計畫釘死」）會讓規劃器改走全表掃描，加號擋不住（實測；同認領那幾句從加號改成 INDEXED BY 的理由）。
    // 加號留著無害。守門人：verify_bounty_cron2.mjs 的 K1f（沒有統計）、verify_bounty_hardening.mjs 的 PL（幾種統計形狀）。
    // kept_d0／kept_d1 依各列所在的段（rowRange）分組、一個範圍一句：只有一段（或不 ok、全是 null）就是一句，跟以前一樣。
    // 段數有上界：一段至少隔 BOUNTY_BRIDGE_MAX_SEC，一天的錄程切不出幾十段。
    const byRange = new Map();
    for (const id of trip.sampleIds) {
      const s = rowRange.get(id) || null, k = s ? `${s.r[0]}:${s.r[1]}:${s.t0}:${s.t1}` : '';
      (byRange.get(k) || byRange.set(k, { s, ids: [] }).get(k)).ids.push(id);
    }
    const tOf = x => Number.isFinite(x) ? x : null;
    const marks = [...byRange.values()].map(({ s, ids }) => env.DELAY_DB.prepare(
      'UPDATE bounty_samples INDEXED BY sqlite_autoindex_bounty_samples_1 SET verdict=?, verdict_at=?, quality_code=?, reject_code=?, segs=?, kept_d0=?, kept_d1=?, kept_t0=?, kept_t1=?' +
      (keepLate ? ', kept_late_m=?, kept_late_min=?' : '') +
      " WHERE +verdict='pending' AND id IN (SELECT value FROM json_each(?))" + HELD
    ).bind(v.verdict, now, v.qualityCode, v.rejectCode, JSON.stringify(cov), s ? s.r[0] : null, s ? s.r[1] : null, s ? tOf(s.t0) : null, s ? tOf(s.t1) : null,
      ...(keepLate ? [s?.late?.m ?? null, s?.late?.maxMin ?? null] : []),
      JSON.stringify(ids), BOUNTY_VERIFY_LEASE_KEY, lease));
    if (sim || v.verdict === 'suspect') {                       // 模擬器：只留判定；suspect：不給章、不計點、不計入門檻
      if (marked(await env.DELAY_DB.batch(marks), marks.length)) { stat.trips++; stat[v.verdict]++; judged++; }
      continue;
    }
    const M = [JSON.stringify(trip.sampleIds), v.verdict, now, trip.sampleIds.length];
    // 🔴 查詢量：這一組的認領與板價各一句查完（舊版逐段各打 2–4 句，一趟 30 段約 130 句，一發只處理得了約 75 趟）。
    // 綁定參數不用 IN (?,?,…) 動態展開（D1 每句最多 100 個綁定參數，覆蓋段可能超過）；段鍵包成一個 JSON 陣列、以 json_each 展開。
    // 「每個 (seg_key,dir,kind,slot) 取第一筆」：板價在 JS 做（第一筆＝SQL 排序後最前面那筆，與逐段 LIMIT 1 語意完全相同；
    // 列數≤這條線的單位數，不是外部放大得了的量）；認領在 SQL 裡先做（見下面那一句），JS 的 keepFirst 照跑、拿到的是同一筆。
    const credKey = c => `${c.key}|${c.dir}|${c.kind}|${c.slot}`;
    const keepFirst = (map, rows) => { for (const r of rows || []) { const k = `${r.seg_key}|${r.dir}|${r.kind}|${r.slot}`; if (!map.has(k)) map.set(k, r); } return map; };
    const claimAt = Date.parse(trip.tripDate + 'T00:00:00Z');
    const locks = new Map();
    if (cov.length) {
      // 🔴 「INDEXED BY idx_claims_actor」是刻意的：這一句只讀這個人自己的認領（actor, status），不看表的統計。三種統計狀態都有過實例：
      // 沒有統計時（D1 文件要使用者建索引後自己跑 PRAGMA optimize；沒跑就沒有統計），SQLite 會挑 idx_claims_expiry ＝ 掃全站所有還沒過期的 open 認領、
      // 再逐列比對 actor（9,000 列的實測比走 idx_claims_actor 慢約 15 倍，而且隨全站認領數線性長）；統計是「每個人的認領多、每個單位的認領少」時
      // （早期少數重度使用者），它改走 idx_claims_unit（seg_key…）＝讀這些段上「所有人」的認領；統計是在「表被單一身分占滿」時算的
      // （上線初期只有自己在測），它認定 actor 毫無選擇性、改走全表掃描。匿名身分免費、過期沒關的認領又從來不清，
      // 後兩種的量外部放大得了，統計也不會自己更新。舊版用一元加號（+expires_at、+seg_key）擋前兩種，擋不住第三種。
      // 🔴 每個單位只送回最近的一筆（ROW_NUMBER）：舊版整包送回再在 JS 取第一筆，而一個人有幾筆開著的認領是
      // 上傳者決定的（舊版同一張卡接一千次＝幾萬列）——讀進 Worker 卻不算讀取量、子請求也擋不住，unusable 的車又不關認領，每一班都再讀一次。
      // 現在送回的列數≤這一組覆蓋段的單位數；排序同舊版（claimed_at DESC, id DESC 的第一筆）。認領端點另外去重（bountyClaim）。關認領那一句同樣寫 INDEXED BY。
      // 守門人：verify_bounty_cron2.mjs 的 K1e（沒有統計）、verify_bounty_hardening.mjs 的 CL4（兩種偏斜的統計）。
      const cr = await env.DELAY_DB.prepare(
        'SELECT seg_key,dir,kind,slot,train_kind,points_locked FROM (SELECT seg_key,dir,kind,slot,train_kind,points_locked,' +
        ' ROW_NUMBER() OVER (PARTITION BY seg_key,dir,kind,slot ORDER BY claimed_at DESC,id DESC) AS rn' +
        ' FROM bounty_claims INDEXED BY idx_claims_actor WHERE actor=' + WHO_SQL +
        " AND status='open' AND expires_at>=? AND seg_key IN (SELECT value FROM json_each(?))) WHERE rn=1"
      ).bind(who, who, claimAt, JSON.stringify([...new Set(cov.map(c => c.key))])).all();
      keepFirst(locks, cr.results);
    }
    // 沒接懸賞就直接錄（跟車面板的第二個入口）：用當下的板價，不是 0。只查沒有認領的那些段。
    // 退場的列不算（retired=0）：同一段取各車種裡最高的價，而退場的列停在舊班表算的價，留著會把這一段的價墊高。
    const boards = new Map();
    const unclaimed = [...new Set(cov.filter(c => !locks.has(credKey(c))).map(c => c.key))];
    if (unclaimed.length) {
      const br = await env.DELAY_DB.prepare(
        'SELECT seg_key,kind,dir,slot,points,train_kind FROM bounty_board WHERE seg_key IN (SELECT value FROM json_each(?)) AND retired=0' +
        ' ORDER BY points DESC,train_kind'
      ).bind(JSON.stringify(unclaimed)).all();
      keepFirst(boards, br.results);
    }
    // 🔴 unusable 與 ok 在點數上完全一樣：排除作弊就照給（規格 §1 第 3 項、§8）
    let earned = 0;
    const creditedKinds = new Map();
    for (const c of cov) {
      const lock = locks.get(credKey(c));
      if (lock) {
        creditedKinds.set(credKey(c), String(lock.train_kind));
        earned += Number(lock.points_locked) || 0;
        continue;
      }
      const row = boards.get(credKey(c));
      if (row) creditedKinds.set(credKey(c), String(row.train_kind));
      earned += Number(row && row.points) || 0;
    }
    earned = Math.min(earned, rules.dailyPointsCap);          // 每人每日計點上限（規格 §7 其他防線）
    // 點數：即使這一組沒有任何覆蓋段（earned＝0）也照寫這一句——與舊版行為相同（會建出該 actor 的點數列）。
    // INSERT … SELECT 的 WHERE 1 不是贅字：upsert 接在 SELECT 後面時，SQLite 要求 SELECT 帶 WHERE 才分得清 ON CONFLICT 屬於誰。
    const writes = [...marks, env.DELAY_DB.prepare(
      'INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) SELECT ' + WHO_SQL + ', NULL, ?, NULL, ? WHERE 1' + HELD + MARKED +
      ' ON CONFLICT(actor) DO UPDATE SET points = points + excluded.points, updated_at = excluded.updated_at'
    ).bind(who, who, earned, now, BOUNTY_VERIFY_LEASE_KEY, lease, ...M)];
    if (v.verdict === 'ok') {                                 // ⬅ unusable 到此為止：不計入下架門檻
      // 只有 ok 才推進 sample_count（歷史樣本照舊累加：被計功的那一列 +1；每個單位 (段, 車種, 方向, 種類, 時段) 一組最多 +1）。
      // 收滿與否（路段懸賞 v2）看「去重人數」而且是整段一起收，已在上面的 bountyRegisterContrib 寫完，這裡不再碰 covered_at。
      // 唯一的例外是設定檔缺該家族的 coverDistinct 鍵（還沒升到 v2 的降級路徑，不是常態）：退回舊行為——
      // 門檻取 coverN、比的是 sample_count+1（趟數，不去重）、只寫被計功的那一列。門檻查表的桶對照見 bountyDistinctNeed。
      const units = new Map(), distinct = [], legacy = new Map();
      for (const c of cov) {
        const trainKind = creditedKinds.get(credKey(c));
        if (!trainKind || units.has(credKey(c))) continue;
        const u = [c.key, trainKind, c.dir, c.kind, c.slot];
        units.set(credKey(c), u);
        if (bountyDistinctNeed(rules, c.key) > 0) { distinct.push(u); continue; }
        const need = rules.coverN[BOUNTY_SYS_BUCKET[bountySegLine(c.key).sys]] || rules.coverN.metro;
        (legacy.get(need) || legacy.set(need, []).get(need)).push(u);
      }
      if (distinct.length) writes.push(env.DELAY_DB.prepare(
        'UPDATE bounty_board SET sample_count = sample_count + 1 WHERE ' + IN_UNITS + HELD + MARKED
      ).bind(JSON.stringify(distinct), BOUNTY_VERIFY_LEASE_KEY, lease, ...M));
      for (const [need, list] of legacy) writes.push(env.DELAY_DB.prepare(
        'UPDATE bounty_board SET sample_count = sample_count + 1,' +
        ' covered_at = CASE WHEN sample_count + 1 >= ? THEN COALESCE(covered_at, ?) ELSE covered_at END WHERE ' + IN_UNITS + HELD + MARKED
      ).bind(need, now, JSON.stringify(list), BOUNTY_VERIFY_LEASE_KEY, lease, ...M));
      if (units.size) writes.push(env.DELAY_DB.prepare(
        "UPDATE bounty_claims INDEXED BY idx_claims_actor SET status='fulfilled' WHERE actor=" + WHO_SQL + " AND status='open' AND " + IN_UNITS + HELD + MARKED
      ).bind(who, who, JSON.stringify([...units.values()]), BOUNTY_VERIFY_LEASE_KEY, lease, ...M));
    }
    if (marked(await env.DELAY_DB.batch(writes), marks.length)) { stat.trips++; stat[v.verdict]++; judged++; }
  }
  if (judged) stat.trains++;
}

// ── 路段懸賞：「資料可用」標記（11-02）──────────────────────────────────────────────
// 點數照判定給（bountyVerifyTrain）；這一段另外回答「這一列的點是不是真的是這個車次」：之後拿錄程修地圖、調班表，只讀 usable＝1 的列。
// 起因：11-02 對 186 組正式錄程逐站比對，約 15% 標錯車次（App 記的是開錄那刻地圖上跟的車：搭前一班、換車沒停錄都會掛錯）。
// 點數照給（信任接任務的人），但這些點不能當成那班車的軌跡用。判準與門檻來自那次驗證（native build/bounty-check-1102/懸賞資料可用性驗證.html）。
// 跟判定、點數完全分開：判定 cron 跑完才跑（scheduled() 的 BOUNTY_CRON 那一支）、自己 try/catch、預算用完就停，只寫 usable／usable_at 兩欄（schema 0020）。
// 台鐵比的是「表定＋官方逐站誤點（tra_station_events）」。高鐵沒有官方誤點，11-17 起只比表定（誤點一律當 0，判定函式不變）：
// 誤點超過 tolSec 的高鐵班會被標成 0（寧可少收）；班表讀 thsr_sched_hist（ingestThsrSchedule 每天另存的精簡版，見 thsrArchiveDays）。
const BOUNTY_USABLE = {
  nearKm: 0.4,       // 站里程 ±0.4 km 內的點才算在站上
  stopMps: 1.5,      // 局部速度（前後各 10 秒的位移）低於這個算停住
  stopMinSec: 15,    // 停住的點跨過 15 秒才算停車
  passGapSec: 60,    // 沒停的站內插通過時刻：前後兩點間隔超過 60 秒不內插（地下段沒有 GPS，內插出來不準）
  tolSec: 180,       // 實測與「表定＋誤點」差在 180 秒內算對上（台鐵誤點以整分鐘回報）
  days: 30,          // 只挑乘車日在 30 天內的列（班表檔一次只帶兩週，更舊的本來就比不了）
  trainsPerRun: 300, // 一發最多幾班車
};

// 一班車在一條線上的各列 → Map(樣本 id → 1／0／null)。
// sched：這班車這天的停靠站 [{ name, arr, dep }]（只有停的站、依時刻表順序，秒是距營運日 00:00）；events：tra_station_events 的列；nameOf：站碼 → 站名。
// 每個比得到的站：實測停車（到＝第一個停住的點、開＝最後一個）或通過時刻，對「表定＋該站官方誤點」（該站沒有就取時刻表順序上前面最近一站，
// 再沒有就後面最近一站）。停車取到、開兩者中差得少的那個（起站只比開）；通過取兩者較近的。
// 可用的時段＝對得上的站自己的時段，加上相鄰兩站都對得上時兩站之間，頭尾再往外接到人停住為止；對得上的停車只留表定到開前後 tolSec 內那段
// （開錄時還在月台等車、下車後原地還在錄，都不是這班車的軌跡）。
// 1＝這一列每一點都在可用的時段裡；0＝這條線比得到站，但這一列有點落在外面；null＝一站都比不到（沒有班表、沒有官方誤點、整段地下）。
// 站名去掉括號再比（11-17）：路線檔寫「新城 (太魯閣)」「左營(舊城)」，班表寫「新城」「左營」，原本這兩站從來比不到。
const bountyStaName = n => String(n || '').replace(/\s*[（(].*$/, '');
function bountyUsableFlags(rows, line, sched, events, nameOf) {
  const U = BOUNTY_USABLE;
  const flags = new Map(rows.map(r => [r.id, null]));
  const pts = [], rowOf = new Map();
  for (const r of rows) {
    let a = null;
    try { a = JSON.parse(r.payload); } catch (e) {}
    if (!Array.isArray(a)) continue;
    for (const p of a) {
      const q = { d: Number(p && p.d) / 1000, t: Number(p && p.t) };   // 上傳是公尺，站里程是公里
      if (Number.isFinite(q.d) && Number.isFinite(q.t)) { rowOf.set(q, r.id); pts.push(q); }
    }
  }
  if (pts.length < 2 || !sched.length) return flags;
  bountyUnwrapMidnight(pts);
  pts.sort((a, b) => a.t - b.t);
  for (let i = 0, a = 0, b = 0; i < pts.length; i++) {               // 局部速度：前後各 10 秒內頭尾兩點的位移
    while (pts[i].t - pts[a].t > 10) a++;
    if (b < i) b = i;
    while (b + 1 < pts.length && pts[b + 1].t - pts[i].t <= 10) b++;
    const dt = pts[b].t - pts[a].t;
    pts[i].v = dt > 0 ? Math.abs(pts[b].d - pts[a].d) * 1000 / dt : NaN;
  }
  const order = new Map(sched.map((s, k) => [bountyStaName(s.name), k]));
  const kmOf = new Map((line.stations || []).map(s => [bountyStaName(s.name), s.d]));
  const ev = [];
  for (const e of events || []) {
    const k = order.get(bountyStaName(nameOf(e.sta)));
    if (k !== undefined && e.delay != null && Number.isFinite(Number(e.delay))) ev.push({ k, st: Number(e.status) || 0, min: Number(e.delay) });
  }
  const delayAt = k => {     // 分數越小越優先：該站＜前面的站＜後面的站，再比站數差，同一站取狀態最後的（離站＞在站＞進站）
    let best = null, bs = Infinity;
    for (const e of ev) {
      const s = (e.k === k ? 0 : e.k < k ? 1 : 2) * 1e6 + Math.abs(e.k - k) * 10 + (9 - Math.min(9, Math.max(0, e.st)));
      if (s < bs) { bs = s; best = e; }
    }
    return best ? best.min : null;
  };
  const [dLo, dHi] = bountyMinMax(pts.map(p => p.d));
  const checks = [];
  for (const s of line.stations || []) {
    const k = order.get(bountyStaName(s.name));
    if (k === undefined || s.d < dLo - U.nearKm || s.d > dHi + U.nearKm) continue;
    const dl = delayAt(k);
    if (dl === null) continue;
    let arr = null, dep = null, n = 0, stop = false;
    for (const p of pts) if (Math.abs(p.d - s.d) <= U.nearKm && p.v < U.stopMps) { if (arr === null) arr = p.t; dep = p.t; n++; }
    if (n >= 2 && dep - arr >= U.stopMinSec) stop = true;
    else {
      arr = dep = null;
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1], q = pts[i];
        if ((p.d - s.d) * (q.d - s.d) <= 0 && p.d !== q.d && q.t - p.t <= U.passGapSec) { arr = dep = p.t + (s.d - p.d) / (q.d - p.d) * (q.t - p.t); break; }
      }
      if (arr === null) continue;                                      // 沒有可信的實測時刻：不比，前後對得上的站照樣接起來
    }
    const eA = sched[k].arr + dl * 60, eD = sched[k].dep + dl * 60;
    const rA = arr - eA, rD = dep - eD;
    const res = stop ? (k === 0 || Math.abs(rD) <= Math.abs(rA) ? rD : rA) : (Math.abs(rA) < Math.abs(rD) ? rA : rD);
    const ok = Math.abs(res) <= U.tolSec;
    checks.push(ok ? { ok, k, d: s.d, a: Math.max(arr, eA - U.tolSec), b: Math.min(dep, eD + U.tolSec) } : { ok, k, d: s.d, a: arr, b: dep });
  }
  if (!checks.length) return flags;
  checks.sort((x, y) => x.a - y.a);
  const spans = [];
  for (let i = 0; i < checks.length; i++) {
    const c = checks[i], nx = checks[i + 1];
    if (c.ok) spans.push([c.a, nx && nx.ok ? Math.max(c.b, nx.a) : c.b]);
  }
  // 頭尾往外接：第一個（最後一個）比得到的站對得上時，從那裡往前（往後）一路接到人停住 stopMinSec 以上、或斷訊超過 passGapSec 而且中間有停靠站為止。
  // 起站、終點常在地下段比不到（11-02 正式快照裡對得上的 134 組，6,910 列中有 1,303 列在第一站之前或最後一站之後、人還在車上動）；
  // 上下車、換車一定要在車站停住，所以在車站停住的那一段不接。
  const still = pts.map(() => false);
  for (let i = 0; i < pts.length;) {
    if (!(pts[i].v < U.stopMps)) { i++; continue; }
    let j = i;
    while (j + 1 < pts.length && pts[j + 1].v < U.stopMps && pts[j + 1].t - pts[j].t <= U.passGapSec) j++;
    // 停住的地方離每個車站都超過 nearKm 就不算（11-17）：上下車只會在車站；站間停住是號誌停車，或隧道裡 GPS 卡在同一個位置。
    const atStation = pts.slice(i, j + 1).some(p => (line.stations || []).some(s => Math.abs(s.d - p.d) <= U.nearKm));
    if (pts[j].t - pts[i].t >= U.stopMinSec && atStation) for (let k = i; k <= j; k++) still[k] = true;
    i = j + 1;
  }
  // 斷訊超過 passGapSec 也接過去的情形（11-17）：斷訊前後兩點之間（各放寬 nearKm）沒有這班車的停靠站。
  // 車不停就下不了車，斷訊再久也還在同一班車上；隧道多、自強號又不停的路段（北迴線只停花蓮）原本過第一個長隧道就整段接不上。
  // 斷訊蓋到停靠站就不接：那裡可能下車換車（地下站），交給那站之後對得上的站去接。
  const onLine = sched.map((s, k) => ({ k, d: kmOf.get(bountyStaName(s.name)) })).filter(x => x.d !== undefined);
  const stopKm = onLine.map(x => x.d);
  const sameTrain = (p, q) => {
    const lo = Math.min(p.d, q.d) - U.nearKm, hi = Math.max(p.d, q.d) + U.nearKm;
    return !stopKm.some(d => d >= lo && d <= hi);
  };
  // 也不能接到這班車已經不在的地方（11-17）：往後接時，表定（加誤點、加 tolSec）該到下一個停靠站了人還沒到，
  // 就是人已經下車（例如下車後走離車站、在站外等）；往前接時，這班車還沒離開前一個停靠站，人卻已經在那站之後，就是人還沒上這班車。
  // 另外，車不會中途倒退：往後接時人跑到那個對上的站的車行反方向 nearKm 以外（下車往回走），往前接時人在那站車行方向 nearKm 以外，都不接。
  const ends = onLine.length > 1 ? [onLine[0], onLine[onLine.length - 1]] : null;
  const lineDir = ends ? Math.sign(ends[1].d - ends[0].d) : 0;
  const offTrain = (p, step, c) => (lineDir !== 0 && (p.d - c.d) * lineDir * step < -U.nearKm) || onLine.some(({ k, d }) => {
    if (step > 0 ? k <= c.k : k >= c.k) return false;
    const dir = step > 0 ? Math.sign(d - c.d) : Math.sign(c.d - d), dl = delayAt(k) || 0;
    if (!dir) return false;
    return step > 0 ? p.t > sched[k].arr + dl * 60 + U.tolSec && (p.d - d) * dir < -U.nearKm
      : p.t < sched[k].dep + dl * 60 - U.tolSec && (p.d - d) * dir > U.nearKm;
  });
  const reach = (i, step, c) => {
    while (i + step >= 0 && i + step < pts.length && !still[i + step] && !offTrain(pts[i + step], step, c) &&
      (Math.abs(pts[i + step].t - pts[i].t) <= U.passGapSec || sameTrain(pts[i], pts[i + step]))) i += step;
    return pts[i].t;
  };
  if (spans.length && checks[0].ok) {
    const i = pts.findIndex(p => p.t >= spans[0][0]);
    if (i >= 0) spans[0][0] = Math.min(spans[0][0], reach(i, -1, checks[0]));
  }
  if (spans.length && checks[checks.length - 1].ok) {
    const s = spans[spans.length - 1];
    let i = pts.length - 1;
    while (i > 0 && pts[i].t > s[1]) i--;
    if (pts[i].t <= s[1]) s[1] = Math.max(s[1], reach(i, 1, checks[checks.length - 1]));
  }
  const bad = new Set();
  for (const p of pts) if (!spans.some(([a, b]) => p.t >= a && p.t <= b)) bad.add(rowOf.get(p));
  for (const id of new Set(rowOf.values())) flags.set(id, bad.has(id) ? 0 : 1);
  return flags;
}

// 判定 cron 跑完之後接著跑（同一個子請求計數器，見 scheduled() 的 BOUNTY_CRON）：挑乘車日在 BOUNTY_USABLE.days 天內、
// 有 ok 的台鐵或高鐵列還沒標過（usable_at IS NULL）的班車，整班重算、整班重寫——遲傳的批次判 ok 之後，同一班的舊列也跟著重算。
// 一班車：讀列 1＋讀誤點 1（同一天同一車次多人搭只讀一次）＋寫入 1 個 batch；班表與站碼兩個資產檔一個 isolate 各讀一次。
// 比不了的（那天不在班表檔、沒有官方誤點、整段地下）照樣寫 usable_at、usable 留 NULL，下一發不再挑它。
// 太大（ok 列的 payload 總長超過 BOUNTY_VERIFY_MAX_TRAIN_BYTES，可以跨好幾晚累積）與出錯的班車也一樣蓋掉：挑班車的順序是固定的，
// 不蓋的話同一批車每晚都排在最前面，連錯 3 次就停，後面的車永遠輪不到。出錯時連蓋都蓋不上（D1 壞了），下一發再試。
// 不圍租約：寫的值只由那班車的 payload、班表與官方誤點決定，兩發重疊時寫的是同一組值；WHERE 只碰 verdict='ok' 的列。
async function bountyUsableCron(env0) {
  const env = bountyCounted(env0);
  const ctr = env.__bountySubreq;
  const U = BOUNTY_USABLE;
  const now = Number(env.BOUNTY_NOW) || Date.now();
  const stat = { trains: 0, rows: 0, usable: 0, mismatch: 0, unknown: 0, skipped: 0, errors: 0, budgetStop: false, subreq: 0 };
  const room = () => ctr.n + 3 <= ctr.budget && Date.now() - ctr.t0 < ctr.wallMs && ctr.bytes + ctr.rows * BOUNTY_BYTES_PER_ROW < ctr.bytesBudget;
  if (!room()) { stat.budgetStop = true; stat.subreq = ctr.n; return stat; }
  const since = isoFromDate(new Date(now + 8 * 3600e3 - U.days * 86400e3));
  const list = (await env.DELAY_DB.prepare(
    "SELECT actor, trip_date, train_no, sys FROM bounty_samples INDEXED BY idx_samples_pending WHERE verdict='ok' AND trip_date >= ?" +
    " AND sys IN ('tra_sched','thsr_sched') AND usable_at IS NULL GROUP BY actor, trip_date, train_no, sys LIMIT ?"
  ).bind(since, U.trainsPerRun).all()).results || [];
  if (!list.length) { stat.subreq = ctr.n; return stat; }
  const M = await bountyUnits(env);
  // 台鐵的兩個資產檔只在這一發有台鐵班車時才讀（只有高鐵的夜晚省兩次子請求）
  const hasTra = list.some(c => c.sys === 'tra_sched');
  const S = hasTra ? await cloudRideAsset(env, 'tra_widget_schedule.json') : null;
  const info = hasTra ? await cloudRideAsset(env, 'tra_station_info.json') : null;
  const code = new Map(Object.values(info || {}).map(s => [String(s && s.id), s && s.name]));
  const nameOf = sta => code.get(String(sta));
  const evMem = new Map();
  const hsrMem = new Map();      // 高鐵：乘車日 → 那天的精簡班表（{ 車次: [[站名, 到, 開], …] }），同一天只讀一次
  const SET = 'UPDATE bounty_samples INDEXED BY sqlite_autoindex_bounty_samples_1 SET usable=?, usable_at=?' +
    " WHERE id IN (SELECT value FROM json_each(?)) AND +verdict='ok'";
  const skip = c => env.DELAY_DB.prepare(
    "UPDATE bounty_samples INDEXED BY idx_samples_trip SET usable=NULL, usable_at=? WHERE actor=? AND trip_date=? AND train_no=? AND verdict='ok' AND sys=?"
  ).bind(now, c.actor, c.trip_date, c.train_no, c.sys).run();
  for (const c of list) {
    if (!room()) { stat.budgetStop = true; break; }
    try {
      // 讀取上界照 bountyVerifyTrain：依讀取順序累加 payload 長度，只送回加到前一列還沒超過上限的列（最多上限再加一列）
      const rows = (await env.DELAY_DB.prepare(
        'SELECT id, ln_id, payload, cum_bytes FROM (SELECT id, ln_id, payload, submitted_at, SUM(length(payload)) OVER (ORDER BY submitted_at, id ROWS UNBOUNDED PRECEDING) AS cum_bytes' +
        " FROM bounty_samples INDEXED BY idx_samples_trip WHERE actor=? AND trip_date=? AND train_no=? AND verdict='ok' AND sys=?)" +
        ' WHERE cum_bytes - length(payload) <= ? ORDER BY submitted_at, id LIMIT ?'
      ).bind(c.actor, c.trip_date, c.train_no, c.sys, BOUNTY_VERIFY_MAX_TRAIN_BYTES, BOUNTY_MAX_BATCHES_PER_DAY + 1).all()).results || [];
      ctr.rows += rows.length;
      for (const r of rows) ctr.bytes += String(r.payload || '').length;
      if (!rows.length) continue;
      if (rows.length > BOUNTY_MAX_BATCHES_PER_DAY || Number(rows[rows.length - 1].cum_bytes) > BOUNTY_VERIFY_MAX_TRAIN_BYTES) {
        await skip(c);
        stat.skipped++;
        continue;
      }
      let sched = [], ev = [], nameFn = nameOf;
      if (c.sys === 'thsr_sched') {
        // 高鐵：那天的精簡班表（thsr_sched_hist）。車次照錄程原樣找，找不到再補零到 4 碼找一次（舊版 App 傳過「143」這種）。
        // 沒有官方誤點：給起站一筆 0 分，delayAt 對每一站都回 0＝只比表定。事件與班表都用站名，nameOf 原樣回傳。
        const dk = String(c.trip_date).replace(/-/g, '');
        let day = hsrMem.get(dk);
        if (day === undefined) {
          const r = await env.DELAY_DB.prepare("SELECT json_extract(v, '$.days.' || ?) AS d FROM kv_blobs WHERE k = ?").bind(dk, THSR_HIST_BLOB_KEY).first();
          try { day = r && r.d ? JSON.parse(r.d) : null; } catch (e) { day = null; }
          hsrMem.set(dk, day);
        }
        const no = String(c.train_no);
        const st = day && (day[no] || (/^\d{1,3}$/.test(no) ? day[no.padStart(4, '0')] : null));
        if (Array.isArray(st)) sched = st.map(([name, arr, dep]) => ({ name, arr: Number(arr), dep: Number(dep) }));
        if (sched.length) ev = [{ sta: sched[0].name, status: 2, delay: 0 }];
        nameFn = sta => sta;
      } else {
      // data/tra_widget_schedule.json：dates[日期]＝該日開行的 trains 索引；trains[i]＝[車次, 車種, [[站索引, 到站秒, 停站秒, 1 停／0 過],…]]（見 cloudRideTrainOk）
      const idxs = S && S.dates && S.dates[c.trip_date];
      const t = Array.isArray(idxs) ? idxs.map(i => S.trains[i]).find(x => x && String(x[0]) === String(c.train_no)) : null;
      sched = t && Array.isArray(t[2]) ? t[2].filter(s => s && s[3] === 1 && S.stations[s[0]])
        .map(s => ({ name: S.stations[s[0]][0], arr: Number(s[1]), dep: Number(s[1]) + (Number(s[2]) || 0) })) : [];
      if (sched.length) {
        const ek = c.trip_date + '|' + c.train_no;
        ev = evMem.get(ek);
        if (!ev) {
          ev = (await env.DELAY_DB.prepare('SELECT sta, status, delay FROM tra_station_events WHERE service_date=? AND train_no=?')
            .bind(c.trip_date, c.train_no).all()).results || [];
          evMem.set(ek, ev);
        }
      }
      }
      const byLine = new Map();
      for (const r of rows) (byLine.get(r.ln_id) || byLine.set(r.ln_id, []).get(r.ln_id)).push(r);
      const flags = new Map();
      for (const [ln, lr] of byLine) {
        const line = M.lines[c.sys + '|' + ln];
        for (const [id, v] of line ? bountyUsableFlags(lr, line, sched, ev, nameFn) : lr.map(r => [r.id, null])) flags.set(id, v);
      }
      const ids = v => JSON.stringify([...flags].filter(([, x]) => x === v).map(([id]) => id));
      await env.DELAY_DB.batch([1, 0, null].map(v => env.DELAY_DB.prepare(SET).bind(v, now, ids(v))));
      stat.trains++;
      stat.rows += flags.size;
      for (const v of flags.values()) stat[v === 1 ? 'usable' : v === 0 ? 'mismatch' : 'unknown']++;
    } catch (e) {
      stat.errors++;
      console.error('[cron bounty 可用] 班車出錯:', (e && e.stack) || String(e));
      try { await skip(c); } catch (e2) {}
      if (stat.errors >= 3) break;                                     // D1 不能用時別把剩下的預算耗在同一個錯誤上
    }
  }
  stat.subreq = ctr.n;                                                 // 整發累計（跟估值、判定共用的計數器）
  return stat;
}

// ── 台鐵準點統計「每日增量」cron(scheduled handler) ────────────────────────
// 把本機 python 腳本 scripts/ingest_tra_delay.py 的邏輯搬進 worker:每天自動抓 TDX
// 歷史 API 前一日資料 → 寫 D1 tra_delay_daily → 重建 kv_blobs 統計 blob(供 /api/
// delay-stats 唯讀吐回)。python 腳本留作手動備援,不動。解析/建列/聚合切成純函式並
// export const _ingest 供離線回歸測試;scheduled 只做 IO 編排。語意須與 python 版一致。
const HIST_DELAY_URL = 'https://tdx.transportdata.tw/api/historical/v2/Historical/Rail/TRA/LiveTrainDelay';
const DELAY_BLOB_KEY = 'tra_delay_stats_30d';
const DELAY_BLOB_NOTE = 'a=平均最終誤點(分,1位小數) p=準點率%(final_delay≤5,四捨五入整數) d=有紀錄天數 m=單日最大誤點(分)。最終誤點=最後回報站(終點前一站)離站時誤點';
const BLOB_WINDOW_DAYS = 30;   // 統計 blob 的日曆窗
const SCAN_WINDOW_DAYS = 35;   // 缺日偵測觀察窗
const MAX_DATES_PER_RUN = 3;   // 單次 cron 最多補幾天(避免單發吃太多 CPU/流量)
const D1_BATCH_SIZE = 80;      // 每個 batch() 最多幾句 prepared statement

const sleep = ms => new Promise(r => setTimeout(r, ms));

// 日期工具:全走 UTC 計算(台北無日光節約,固定 +8);ISO 皆 YYYY-MM-DD。
function pad2(n) { return String(n).padStart(2, '0'); }
function isoFromDate(d) { return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; }
function addDays(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoFromDate(new Date(Date.UTC(y, m - 1, d + delta)));
}
// SrcUpdateTime(UTC ISO,帶 +00:00 offset)→台北當地 { ms, date, hour }。
// P0 鐵則:SrcUpdateTime 是 UTC,跨日判斷務必先 +8 轉台北再看日期/時。
function twParts(srcIso) {
  const ms = Date.parse(srcIso);
  if (Number.isNaN(ms)) return null;
  const tw = new Date(ms + 8 * 3600 * 1000);
  return { ms, date: isoFromDate(tw), hour: tw.getUTCHours() };
}
// python datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ") 等價(去掉毫秒)
function utcStamp() { return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'); }

// python int():數字截尾、純整數字串可、其餘無效(回 null=跳過該筆)。
function toInt(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.trunc(v) : null;
  if (typeof v === 'string') { const s = v.trim(); return /^[+-]?\d+$/.test(s) ? parseInt(s, 10) : null; }
  return null;
}

// python round_half_up:對「數值的最短字串表示」做 ROUND_HALF_UP(逢五進位、遠離零),
// 回傳定小數位字串。刻意對字串(而非 double)取整——與 python Decimal(str(x)) 一致,避開
// JS Math.round(2.05*10)/10=2.0 而 python 得 2.1 的分歧(P0 明列的 .5 邊界地雷)。
function incDigits(s) {
  const a = s.split('');
  let i = a.length - 1;
  for (; i >= 0; i--) {
    if (a[i] === '9') a[i] = '0';
    else { a[i] = String.fromCharCode(a[i].charCodeAt(0) + 1); break; }
  }
  if (i < 0) a.unshift('1');
  return a.join('');
}
function roundHalfUpStr(value, ndigits) {
  let s = String(value);
  // 本資料域(分鐘級均值、0~100 百分率)不會出現指數表示;出現即屬非預期,直接擋下。
  if (s.indexOf('e') !== -1 || s.indexOf('E') !== -1) throw new Error('roundHalfUpStr exponent: ' + s);
  let neg = false;
  if (s[0] === '-') { neg = true; s = s.slice(1); }
  const dot = s.indexOf('.');
  const intPart = dot === -1 ? s : s.slice(0, dot);
  let frac = dot === -1 ? '' : s.slice(dot + 1);
  let roundUp = false;
  if (frac.length > ndigits) {
    roundUp = frac.charCodeAt(ndigits) - 48 >= 5;   // HALF_UP:首個捨去位 >=5 即進位
    frac = frac.slice(0, ndigits);
  } else {
    frac = frac.padEnd(ndigits, '0');
  }
  let digits = intPart + frac;
  if (roundUp) digits = incDigits(digits);
  let outInt, outFrac;
  if (ndigits === 0) { outInt = digits; outFrac = ''; }
  else {
    const cut = digits.length - ndigits;
    outInt = cut <= 0 ? '0' : digits.slice(0, cut);
    outFrac = cut <= 0 ? digits.padStart(ndigits, '0') : digits.slice(cut);
  }
  outInt = outInt.replace(/^0+(?=\d)/, '');
  let out = ndigits === 0 ? outInt : outInt + '.' + outFrac;
  // 本資料 DelayTime 恆 >=0 → 均值恆 >=0,不會生 -0.0;仍保守:結果為全零就去負號。
  if (neg && !/^0(\.0*)?$/.test(out)) out = '-' + out;
  return out;
}

// 解析 TDX JSONL 回應:剝 BOM、逐行 JSON.parse、只留四欄。解析失敗的行略過。
function parseDayEvents(text) {
  if (typeof text !== 'string') return [];
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);   // BOM 地雷
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    let r;
    try { r = JSON.parse(line); } catch { continue; }
    out.push({ TrainNo: r.TrainNo, StationID: r.StationID, DelayTime: r.DelayTime, SrcUpdateTime: r.SrcUpdateTime });
  }
  return out;
}

// 依 TrainNo 分組、SrcUpdateTime 轉台北時間後依時間排序。欄位缺漏/型別不對整筆跳過。
function groupAndSort(events) {
  const byTrain = new Map();
  for (const r of events) {
    if (r.SrcUpdateTime == null || r.TrainNo == null || r.StationID == null) continue;
    const tp = twParts(r.SrcUpdateTime);
    if (!tp) continue;
    const delay = toInt(r.DelayTime);
    if (delay == null) continue;
    const trainNo = String(r.TrainNo);
    let arr = byTrain.get(trainNo);
    if (!arr) { arr = []; byTrain.set(trainNo, arr); }
    arr.push({ ms: tp.ms, hour: tp.hour, delay, station: String(r.StationID), src: r.SrcUpdateTime });
  }
  for (const arr of byTrain.values()) arr.sort((a, b) => a.ms - b.ms);   // 穩定排序,同時間保留檔序
  return byTrain;
}

// 建 run + 跨日併回(語意逐字對齊 ingest_tra_delay.process_day)。
// serviceDate:當日 ISO;events:當日抓取原始事件;prevDayRows:前一日 D1 既有列
// (Map<train_no,{final_delay,max_delay,events,last_station,last_seen}>)。
// 回傳 { ownRows, mergedPrev }:ownRows=當日 INSERT OR REPLACE 列;mergedPrev=併回前一日 UPDATE。
function buildDayRows(serviceDate, events, prevDayRows) {
  const prevDate = addDays(serviceDate, -1);
  const byTrain = groupAndSort(events);
  const prev = prevDayRows instanceof Map ? prevDayRows : new Map(Object.entries(prevDayRows || {}));
  const ownRows = [];
  const mergedPrev = [];
  for (const [trainNo, evs] of byTrain) {
    const early = evs.filter(e => e.hour < 3);
    const rest = evs.filter(e => e.hour >= 3);
    const p = prev.get(trainNo);
    let mergeNow = false, alreadyAbsorbed = false;
    if (p != null && early.length) {
      const pl = twParts(String(p.last_seen));
      if (pl && pl.date === prevDate && pl.hour >= 22) mergeNow = true;             // 前一天跑到深夜 → 併回
      else if (pl && pl.date === serviceDate && pl.hour < 3) alreadyAbsorbed = true; // 上次已併過 → 冪等保護
    }
    if (mergeNow) {
      const last = early[early.length - 1];
      let em = early[0].delay;
      for (const e of early) if (e.delay > em) em = e.delay;
      mergedPrev.push({
        train_no: trainNo,
        final_delay: last.delay,
        max_delay: Math.max(toInt(p.max_delay), em),
        events: toInt(p.events) + early.length,
        last_station: last.station,
        last_seen: last.src,
      });
    }
    const own = (mergeNow || alreadyAbsorbed) ? rest : early.concat(rest);
    if (own.length) {
      const last = own[own.length - 1];
      let mx = own[0].delay;
      for (const e of own) if (e.delay > mx) mx = e.delay;
      ownRows.push({
        train_no: trainNo,
        final_delay: last.delay,
        max_delay: mx,
        events: own.length,
        last_station: last.station,
        last_seen: last.src,
      });
    }
  }
  return { ownRows, mergedPrev };
}

// 重建近 30 天(日曆窗:max(service_date) 往前 29 天)逐車次統計 blob。
// rows:{service_date,train_no,final_delay,max_delay}[];generatedIso:_meta.generated。
// 回傳 { _meta, trains, json }:trains={train_no:{a,p,d,m}}(數值,供測試);json 為緊湊字串
// (數字格式對齊 python json.dumps:a 帶小數點如 "5.0",p/d/m 為整數)。rows 空回 null。
function buildBlob(rows, generatedIso) {
  let maxDate = null;
  for (const r of rows) { const sd = String(r.service_date); if (maxDate === null || sd > maxDate) maxDate = sd; }
  if (maxDate === null) return null;
  const startDate = addDays(maxDate, -(BLOB_WINDOW_DAYS - 1));
  const byTrain = new Map();
  for (const r of rows) {
    const sd = String(r.service_date);
    if (sd < startDate || sd > maxDate) continue;
    const t = String(r.train_no);
    let g = byTrain.get(t);
    if (!g) { g = { finals: [], maxes: [] }; byTrain.set(t, g); }
    g.finals.push(toInt(r.final_delay));
    g.maxes.push(toInt(r.max_delay));
  }
  const trains = {};
  const parts = [];
  for (const [t, g] of byTrain) {
    const n = g.finals.length;
    let sum = 0, onTime = 0, m = g.maxes[0];
    for (const d of g.finals) { sum += d; if (d <= 5) onTime++; }
    for (const x of g.maxes) if (x > m) m = x;
    const aStr = roundHalfUpStr(sum / n, 1);
    const pStr = roundHalfUpStr(100 * onTime / n, 0);
    trains[t] = { a: Number(aStr), p: Number(pStr), d: n, m };
    parts.push(JSON.stringify(t) + ':{"a":' + aStr + ',"p":' + pStr + ',"d":' + n + ',"m":' + m + '}');
  }
  const nTrains = byTrain.size;
  const meta = { window_days: BLOB_WINDOW_DAYS, date_range: [startDate, maxDate], n_trains: nTrains, generated: generatedIso, note: DELAY_BLOB_NOTE };
  const json = '{"_meta":{"window_days":' + BLOB_WINDOW_DAYS
    + ',"date_range":[' + JSON.stringify(startDate) + ',' + JSON.stringify(maxDate) + ']'
    + ',"n_trains":' + nTrains
    + ',"generated":' + JSON.stringify(generatedIso)
    + ',"note":' + JSON.stringify(DELAY_BLOB_NOTE) + '}'
    + ',"trains":{' + parts.join(',') + '}}';
  return { _meta: meta, trains, json };
}

// TDX 黏住不回應時,不加逾時的話這個 await 可以吊到 cron 的 15 分鐘牆鐘上限——每分鐘 cron
// 一發最多抓 3 天、每天最多 1 次 429 重試,最壞 6 次請求全部逾時仍要留在牆鐘之內:
// 6×HIST_FETCH_TIMEOUT_MS(120 秒)+ 既有的 sleep 預算(日間隔 2 秒×2 + 429 重試 5 秒×3
// ＝19 秒)＝739 秒 ≈ 12.3 分鐘,小於 15 分鐘。寫法照同檔既有的 refreshHazardMem 慣例
// (AbortController+setTimeout,計時器一路蓋到 await r.text() 讀完 body 才在 finally 清掉,
// 不是只蓋到回應標頭回來為止——TDX 卡在下載到一半和完全不回應是同一種故障)。429 重試是
// 對同一個 URL 再打一次,兩次嘗試各自獨立的 controller/計時器,不共用同一顆 120 秒預算。
// 🔴 範圍:739 秒只涵蓋這裡的歷史 API 這一段。所有 D1 呼叫都沒有加逾時,卡住時一樣沒有
// 上限(getToken 自 2026-11-17 起最多等 TDX_TOKEN_WAIT_MAX_MS)——這不是這次加逾時造成的回歸,是既有模式(同檔 thsrSelfHeal
// 一樣沒管)。每日 cron 那一發(15 1 * * *)的 finally 段(pruneStationEvents、
// ingestThsrSchedule)與這裡的歷史段共用同一個 15 分鐘牆鐘:歷史段吃滿 739 秒時,留給
// finally 段(還要扣 token、D1 的耗時)大約只剩 2.7 分鐘。加這顆逾時之前,歷史段本身
// 完全沒有上限,所以這不是讓情況變糟,只是還沒把整發都封頂。
const HIST_FETCH_TIMEOUT_MS = 120000;
async function fetchHistDayWithTimeout(url, headers, dayIso) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HIST_FETCH_TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers, redirect: 'manual', signal: controller.signal });   // C-1:見檔頭「憑證 subrequest 的 redirect 政策」
    const text = await r.text();
    return { status: r.status, ok: r.ok, text };
  } catch (e) {
    if (controller.signal.aborted) throw new Error('tdx historical timeout for ' + dayIso);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
// 抓單日 TDX 歷史 LiveTrainDelay(JSONL,$top 必帶大值)。429 等 5 秒重試一次。
async function fetchDelayDay(token, dayIso) {
  const url = `${HIST_DELAY_URL}?Dates=${dayIso}&%24top=1000000&%24format=JSONL`;
  const headers = { authorization: 'Bearer ' + token, accept: 'application/json, text/plain, */*' };
  let r = await fetchHistDayWithTimeout(url, headers, dayIso);
  if (r.status === 429) { await sleep(5000); r = await fetchHistDayWithTimeout(url, headers, dayIso); }
  if (r.status === 401) { tok = null; throw new Error('tdx 401 historical'); }
  if (!r.ok) throw new Error('tdx historical ' + r.status + ' for ' + dayIso);
  return r.text;
}

// 把一日的 mergedPrev(UPDATE 前一日)+ ownRows(INSERT OR REPLACE 當日)分批寫入 D1。
async function writeDayRows(db, prevDate, dayIso, ownRows, mergedPrev) {
  const upd = db.prepare('UPDATE tra_delay_daily SET final_delay=?, max_delay=?, events=?, last_station=?, last_seen=? WHERE service_date=? AND train_no=?');
  const ins = db.prepare('INSERT OR REPLACE INTO tra_delay_daily (service_date, train_no, final_delay, max_delay, events, last_station, last_seen) VALUES (?,?,?,?,?,?,?)');
  const stmts = [];
  for (const r of mergedPrev) stmts.push(upd.bind(r.final_delay, r.max_delay, r.events, r.last_station, r.last_seen, prevDate, r.train_no));
  for (const r of ownRows) stmts.push(ins.bind(dayIso, r.train_no, r.final_delay, r.max_delay, r.events, r.last_station, r.last_seen));
  for (let i = 0; i < stmts.length; i += D1_BATCH_SIZE) await db.batch(stmts.slice(i, i + D1_BATCH_SIZE));
  return stmts.length;
}

// scheduled handler 的主流程(冪等:中途死掉下次 cron 自動從缺日續補)。
async function ingestDelayHistory(env) {
  const db = env.DELAY_DB;
  // 1. 缺日掃描:到「昨天」為止近 35 天(cron 跑台北 09:15/12:15,昨天必已發布)。
  const yesterday = isoFromDate(new Date(Date.now() + 8 * 3600 * 1000 - 24 * 3600 * 1000));
  const expected = [];
  for (let i = SCAN_WINDOW_DAYS - 1; i >= 0; i--) expected.push(addDays(yesterday, -i));   // 時間序,舊→新
  const since = expected[0];
  const existRes = await db.prepare('SELECT DISTINCT service_date FROM tra_delay_daily WHERE service_date >= ?').bind(since).all();
  const existing = new Set((existRes.results || []).map(r => String(r.service_date)));
  const missing = expected.filter(d => !existing.has(d));
  const todo = missing.slice(0, MAX_DATES_PER_RUN);
  console.log(`[cron delay] 窗 ${since}..${yesterday} 缺 ${missing.length} 天, 本次 ${JSON.stringify(todo)}`);

  const written = [];
  if (todo.length) {
    const token = await getToken(env);
    for (let i = 0; i < todo.length; i++) {
      const day = todo[i];
      if (i > 0) await sleep(2000);   // 兩日抓取間隔 2 秒(與即時代理共用金鑰 5 req/s 上限)
      const text = await fetchDelayDay(token, day);
      const events = parseDayEvents(text);
      if (events.length === 0) { console.log(`[cron delay] ${day} 空回應(尚未發布),跳過`); continue; }
      const prevDate = addDays(day, -1);
      const prevRes = await db.prepare('SELECT train_no, final_delay, max_delay, events, last_station, last_seen FROM tra_delay_daily WHERE service_date = ?').bind(prevDate).all();
      const prevRows = new Map((prevRes.results || []).map(r => [String(r.train_no), r]));
      const { ownRows, mergedPrev } = buildDayRows(day, events, prevRows);
      const nStmt = await writeDayRows(db, prevDate, day, ownRows, mergedPrev);
      // 誤點氣候圖搭這一發的資料順便算,不另打 TDX;算壞了只記 log,不能拖垮上面的誤點統計。
      try { await writeClimateDay(env, day, events); }
      catch (e) { console.warn(`[cron delay] ${day} 誤點氣候圖失敗: ${e && e.message}`); }
      try { await writeReplayDay(env, day, events); }
      catch (e) { console.warn(`[cron delay] ${day} 誤點重播失敗: ${e && e.message}`); }
      written.push(day);
      console.log(`[cron delay] ${day}: 事件 ${events.length}, 本日列 ${ownRows.length}, 併回前一日 ${mergedPrev.length}, 寫入 ${nStmt} 句`);
    }
  }

  // 4. blob 重建:任何一天有寫入就做;零寫入時若 blob 迄日 < D1 max(service_date) 也做(自癒)。
  const dbMaxRow = await db.prepare('SELECT MAX(service_date) AS m FROM tra_delay_daily').first();
  const dbMax = dbMaxRow && dbMaxRow.m ? String(dbMaxRow.m) : null;
  let doBlob = written.length > 0;
  if (!doBlob && dbMax) {
    const blobRow = await db.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(DELAY_BLOB_KEY).first();
    let blobMax = null;
    if (blobRow && blobRow.v) { try { blobMax = (JSON.parse(blobRow.v)._meta || {}).date_range[1] || null; } catch { blobMax = null; } }
    if (!blobMax || blobMax < dbMax) doBlob = true;
  }
  if (doBlob && dbMax) {
    const start = addDays(dbMax, -(BLOB_WINDOW_DAYS - 1));
    const rowsRes = await db.prepare('SELECT service_date, train_no, final_delay, max_delay FROM tra_delay_daily WHERE service_date >= ?').bind(start).all();
    const blob = buildBlob(rowsRes.results || [], utcStamp());
    if (blob) {
      await db.prepare("INSERT OR REPLACE INTO kv_blobs(k,v,updated) VALUES(?,?,datetime('now'))").bind(DELAY_BLOB_KEY, blob.json).run();
      console.log(`[cron delay] blob 重建: n_trains=${blob._meta.n_trains} range=${JSON.stringify(blob._meta.date_range)} bytes=${blob.json.length}`);
    }
  } else {
    console.log('[cron delay] blob 無需重建');
  }
  try { await healReplayDays(env, since); }
  catch (e) { console.warn(`[cron delay] 誤點重播補缺日失敗: ${e && e.message}`); }
  return { written, dbMax };
}

// ── 誤點氣候圖(/api/delay-climate):台鐵每一段每天「多出幾分鐘」─────────────────
// 一段的值＝列車開到下一站時的誤點 − 上一站的誤點,每班平均。畫誤點本身會讓下游整片紅(誤點會往後傳),
// 畫增量才看得出是哪一段在製造誤點;負值＝這段有寬裕、會追回來。
// 2025-01-21～2026-11-02 共 650 天的歷史檔驗過:相鄰 4 週窗相關 0.85、一年後同期 0.43,有演化可看。
// 一班車的紀錄依時間排,同站連續多筆只留最後一筆(最接近離站);相鄰紀錄隔 2 小時以上算下一趟。
// 每趟第一段不算:起站紀錄停在 0、開出才跳,會把起站晚開算進第一段(實測全台平均偏高 +0.21)。
// 中間沒紀錄的站(通過站常缺)走最短路徑,增量依里程分攤到每一段。
// 段鍵＝兩端站名排序後用 | 接(站名去括號、台→臺),跟前端 lineNetwork 的站名對得起來,不綁 tra.json 的站序。
const CLIMATE_GAP_MS = 2 * 3600 * 1000;
const CLIMATE_MAX_KM = 80;   // 跳站超過這個里程就不分攤(多半是資料斷掉,不是真的一路沒停)
const climateNorm = n => String(n).replace(/\s*\(.*\)$/, '').replace(/台/g, '臺');
const climateKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

// tra.json 的線(跳過 aux 輔助線)→ 相鄰站的圖;tra_station_info.json 給 TDX StationID → 站名。
function climateBuildNet(tra, stationInfo) {
  const idName = new Map(), graph = new Map(), edges = new Map();
  for (const s of Object.values(stationInfo || {})) if (s && s.id && s.name) idName.set(String(s.id), climateNorm(s.name));
  for (const line of (tra && tra.lines) || []) {
    if (line.aux) continue;
    const st = line.stations || [];
    for (let i = 0; i + 1 < st.length; i++) {
      const a = climateNorm(st[i].name), b = climateNorm(st[i + 1].name), key = climateKey(a, b);
      if (a === b || edges.has(key)) continue;   // 內灣線的新竹–北新竹跟縱貫線重疊:同一段只記一次
      const km = Math.abs(st[i + 1].d - st[i].d) || 0.5;
      edges.set(key, km);
      for (const [u, v] of [[a, b], [b, a]]) {
        if (!graph.has(u)) graph.set(u, []);
        graph.get(u).push([v, km]);
      }
    }
  }
  return { idName, graph, edges, paths: new Map() };
}

// a→b 的最短路徑(≤ CLIMATE_MAX_KM),回 [[段鍵, km], ...];找不到回 null。結果快取在 net 上。
function climatePath(net, a, b) {
  const ck = a + '>' + b;
  if (net.paths.has(ck)) return net.paths.get(ck);
  const dist = new Map([[a, 0]]), prev = new Map(), done = new Set();
  let res = null;
  for (;;) {
    let u = null, du = Infinity;
    for (const [n, d] of dist) if (!done.has(n) && d < du) { u = n; du = d; }
    if (u == null || du > CLIMATE_MAX_KM) break;
    if (u === b) {
      const nodes = [b];
      while (nodes[nodes.length - 1] !== a) nodes.push(prev.get(nodes[nodes.length - 1]));
      nodes.reverse();
      res = nodes.slice(1).map((v, i) => { const k = climateKey(nodes[i], v); return [k, net.edges.get(k)]; });
      break;
    }
    done.add(u);
    for (const [v, w] of net.graph.get(u) || []) if (du + w < (dist.get(v) ?? Infinity)) { dist.set(v, du + w); prev.set(v, u); }
  }
  net.paths.set(ck, res);
  return res;
}

// 一天的事件(parseDayEvents 的輸出)→ { 段鍵: [班次, 增量總和(分)] }。兩個方向合在一起;
// 分攤到的班次也按里程比例算,所以班次會有小數。
function climateDayAgg(events, net) {
  const acc = new Map();
  for (const arr of groupAndSort(events).values()) {
    const visits = [];
    for (const e of arr) {
      const last = visits[visits.length - 1];
      if (last && last.station === e.station && e.ms - last.ms < CLIMATE_GAP_MS) visits[visits.length - 1] = e;
      else visits.push(e);
    }
    for (let i = 1; i + 1 < visits.length; i++) {
      const v0 = visits[i], v1 = visits[i + 1];
      if (v1.ms - v0.ms >= CLIMATE_GAP_MS || v0.ms - visits[i - 1].ms >= CLIMATE_GAP_MS) continue;   // 跨趟,或這一趟的第一段
      const a = net.idName.get(v0.station), b = net.idName.get(v1.station);
      if (!a || !b || !net.graph.has(a) || !net.graph.has(b)) continue;
      const k = climateKey(a, b);
      const hops = net.edges.has(k) ? [[k, net.edges.get(k)]] : climatePath(net, a, b);
      if (!hops) continue;
      const inc = Math.max(-60, Math.min(120, v1.delay - v0.delay));
      const tot = hops.reduce((s, h) => s + h[1], 0);
      for (const [key, km] of hops) {
        const w = km / tot, cur = acc.get(key);
        if (cur) { cur[0] += w; cur[1] += inc * w; } else acc.set(key, [w, inc * w]);
      }
    }
  }
  const out = {};
  for (const [k, [n, s]] of acc) out[k] = [Math.round(n * 100) / 100, Math.round(s * 100) / 100];
  return out;
}

async function traNetFiles(env) {
  const get = async f => {
    const r = await env.ASSETS.fetch(new Request('https://railisland.tw/data/' + f));
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return r.json();
  };
  return Promise.all([get('tra.json'), get('tra_station_info.json')]);
}
let climateNetCache = null;
async function climateNetwork(env) {
  if (climateNetCache) return climateNetCache;
  const [tra, info] = await traNetFiles(env);
  return (climateNetCache = climateBuildNet(tra, info));
}

async function writeClimateDay(env, day, events) {
  const segs = climateDayAgg(events, await climateNetwork(env));
  await env.DELAY_DB.prepare('INSERT OR REPLACE INTO tra_delay_climate (service_date, segs) VALUES (?, ?)')
    .bind(day, JSON.stringify(segs)).run();
  return Object.keys(segs).length;
}

// D1 每天一列 → 前端要的形狀:{ d0, have:'0/1 字串', segs: { 段鍵: { N:[每天班次], S:[每天增量和] } } }。
// 日期從第一列連續排到最後一列,中間缺的天(TDX 回空)have 記 0、數值補 0。
function climateBody(rows) {
  const d0 = String(rows[0].service_date), dEnd = String(rows[rows.length - 1].service_date);
  const idx = new Map();
  for (let d = d0, i = 0; d <= dEnd; d = addDays(d, 1), i++) idx.set(d, i);
  const T = idx.size, have = new Array(T).fill(0), segs = {};
  for (const r of rows) {
    const i = idx.get(String(r.service_date));
    let m;
    try { m = JSON.parse(r.segs); } catch { continue; }
    have[i] = 1;
    for (const k in m) {
      const s = segs[k] || (segs[k] = { N: new Array(T).fill(0), S: new Array(T).fill(0) });
      s.N[i] = Math.round(m[k][0]);
      s.S[i] = Math.round(m[k][1] * 10) / 10;
    }
  }
  return JSON.stringify({ d0, have: have.join(''), segs });
}

async function delayClimate(request, env) {
  const cacheKey = new Request(new URL('/api/delay-climate', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const res = await env.DELAY_DB.prepare('SELECT service_date, segs FROM tra_delay_climate ORDER BY service_date').all();
    const rows = res.results || [];
    if (!rows.length) return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=60');
    // 每天 09:15 才多一天,快取一小時夠新;整包約 1.4 MB(壓縮後約 300 KB),每次都從 D1 重組划不來。
    return await bodyResCached(edge, cacheKey, climateBody(rows), 200, 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=60');
  }
}

// ── 誤點一日重播(/api/delay-replay):一天每班車的影格與當天重點,算法在 scripts/delay_replay.mjs ──
const REPLAY_FETCH_PER_RUN = 2;   // 一發最多為了補重播多抓幾天 TDX 歷史檔;平常只缺昨天,上面那圈已經寫了,不會多抓
let replayNetCache = null;
async function writeReplayDay(env, day, events) {
  if (!replayNetCache) replayNetCache = replayBuildNet(...await traNetFiles(env));
  const json = JSON.stringify(replayDay(day, events, replayNetCache));
  const gz = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  await env.DELAY_DB.prepare('INSERT OR REPLACE INTO tra_delay_replay (service_date, gz) VALUES (?, ?)').bind(day, gz).run();
}
// 誤點統計寫過、重播沒寫到的日子(算壞了、上線前的空窗)自己補。TDX 回空的日子統計也沒有,不會一直重抓。
async function healReplayDays(env, since) {
  const res = await env.DELAY_DB.prepare(`SELECT DISTINCT d.service_date AS day FROM tra_delay_daily d
    LEFT JOIN tra_delay_replay r ON r.service_date = d.service_date
    WHERE d.service_date >= ? AND r.service_date IS NULL ORDER BY d.service_date DESC LIMIT ?`).bind(since, REPLAY_FETCH_PER_RUN).all();
  const todo = (res.results || []).map(r => String(r.day));
  if (!todo.length) return;
  const token = await getToken(env);
  for (let i = 0; i < todo.length; i++) {
    if (i > 0) await sleep(2000);
    const events = parseDayEvents(await fetchDelayDay(token, todo[i]));
    if (events.length) await writeReplayDay(env, todo[i], events);
    console.log(`[cron delay] 補重播 ${todo[i]}: 事件 ${events.length}`);
  }
}
async function delayReplay(request, env) {
  const day = new URL(request.url).searchParams.get('date') || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return jsonRes({ error: 'bad_date' }, 400, 'public, s-maxage=3600');
  const cacheKey = new Request(new URL('/api/delay-replay?date=' + day, request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    const row = await env.DELAY_DB.prepare('SELECT gz FROM tra_delay_replay WHERE service_date = ?').bind(day).first();
    if (!row) return jsonRes({ error: 'no_data' }, 404, 'public, s-maxage=300');
    const body = await new Response(new Blob([new Uint8Array(row.gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    // 過去的日子不會再變
    return await bodyResCached(edge, cacheKey, body, 200, 'public, max-age=86400, s-maxage=604800');
  } catch (e) {
    return jsonRes({ error: 'not_ready' }, 503, 'public, s-maxage=60');
  }
}

// ── 台鐵誤點統計自我檢查(掛每分鐘 cron,形狀同下面的 thsrSelfHeal)─────────────────
// 為什麼要有這條:上面的每日誤點 ingest 一天只有一發(15 1 * * *＝台北 09:15);第二發
// (15 4 * * *)已停用(同 thsrSelfHeal 那條註解講的第二發高鐵 cron,不得以任何
// 形式加回 wrangler.jsonc)。2026-09-08~09-12 連五天,這一發在第一個 TDX 呼叫(取 token)就吃
// HTTP 429、整發拋例外——實測 TDX token 端點是 Kong 限流「每個來源 IP 每分鐘 20 次」(回應標頭
// x-ratelimit-limit-minute:20,換不同 client_id 計數照樣遞減),而 Cloudflare Workers 的出口
// IP 與其他客戶共用,那一分鐘的額度可能早被別人用光;getToken 本身沒有重試。缺日自癒
// (SCAN_WINDOW_DAYS=35、MAX_DATES_PER_RUN=3)只在下一次每日 cron 才會跑、一發只補「最舊」
// 3 天,積欠超過 3 天時單靠每日那一發永遠追不上——09-13 那發成功了,但缺日自癒只補完
// 09-06~09-08 就停,統計窗仍落後好幾天,且沒有任何東西會在當天把它補起來(這個現象本身已經有
// 巡檢在盯:scripts/lib/delay_window_verdict.mjs 問 /api/delay-stats 的迄日,generated 是新的
// 不代表窗有追上)。
// 為什麼是「一天固定 5 個時刻」:ingestDelayHistory 每發都只挑缺日裡「最舊的 3 天」補——
// TDX 對某天回空(0 筆事件)會 continue 跳過、那天永遠算缺,回非 2xx 則整發 throw。也就是說
// 只要 35 天窗內有 ≥3 天 TDX 持續回空或持續出錯,每一發都會重新去抓「同樣那 3 天」,永遠輪不到
// 昨天,blob 迄日就會一直落後——而落後就會再觸發一次補抓。若不是固定清單、而是每隔 N 分鐘就
// 檢查一次,這種持續失敗的情境下一天的補抓次數就沒有上限(檢查越勤,越常重打注定失敗的同 3
// 天)。改成 DELAY_HEAL_SLOTS 固定清單之後,不管持續失敗幾天,一天的自癒檢查固定就是 5 次,
// 結構上限封頂。
//
// 成本上限(結構保證,不是估計):一天最多 6 發會真的呼叫 ingestDelayHistory——這裡的 5 個
// 固定時刻 + 每日 cron 那 1 發(15 1 * * *,不受這個閘門控管,無條件執行)。每發最多補
// MAX_DATES_PER_RUN=3 天,每天遇 429 最多重試 1 次(fetchDelayDay)⇒ 每發最多 3×2=6 次
// 歷史 API 請求。合計最壞情形 6 發×6 次＝36 次歷史 API 請求/天(全部遇到 429 重試);不計
// 429 重試則是 6×3=18 次/天。補誤點重播的缺日(healReplayDays)每發再多 REPLAY_FETCH_PER_RUN=2 天,
// 最壞再加 6×2×2=24 次/天;平常不缺就是 0。TDX 公開規則是歷史服務 10 次呼叫＝1 點、用量到 105% 會硬斷線
// (斷線會讓所有即時資料一起停擺),所以不對 TDX 迴圈重打。
// 挑 :37 而不是整點/:15/:30/:45 是為了避開熱門 cron 分鐘——TDX token 端點按來源 IP 限流,
// Cloudflare Workers 的出口 IP 與其他客戶共用,常見的整點/:15/:30/:45 更可能撞到別的服務也在
// 打的那一分鐘;這一步是推測,沒有實測驗證過。09:37 是 09:15 那發每日 cron 之後的第一個時刻,
// 其餘 10:37/12:37/15:37/19:37 把檢查機會分散到白天到晚間,不必整天空等到隔天的每日 cron。
// 沒有落後時每個時刻只有一句 D1 唯讀查詢,零 TDX 呼叫。
const DELAY_HEAL_SLOTS = [9 * 60 + 37, 10 * 60 + 37, 12 * 60 + 37, 15 * 60 + 37, 19 * 60 + 37];
async function delaySelfHeal(event, env) {
  const tw = new Date(((event && event.scheduledTime) || Date.now()) + 8 * 3600 * 1000);
  const minuteOfDay = tw.getUTCHours() * 60 + tw.getUTCMinutes();
  if (!DELAY_HEAL_SLOTS.includes(minuteOfDay)) return { skipped: 'not-slot' };
  const db = env.DELAY_DB;
  const yesterday = addDays(twToday(), -1);
  // 問 blob(/api/delay-stats 原樣吐回的那份,使用者實際看到的東西)的迄日,不問
  // tra_delay_daily 的 MAX(service_date):後者只證明「D1 有資料」,證明不了「統計窗追上了」——
  // ingestDelayHistory 自己在 blobMax < dbMax 時會重建 blob,但這支自癒不能假設那條邏輯沒問題,
  // 這樣才會連「D1 有資料但 blob 沒重建」這種情形都照得到。
  const readEnd = async () => {
    const row = await db.prepare(
      "SELECT json_extract(v, '$._meta.date_range[1]') AS end FROM kv_blobs WHERE k = ?"
    ).bind(DELAY_BLOB_KEY).first();
    return row && typeof row.end === 'string' ? row.end : null;
  };
  const before = await readEnd();
  if (before !== null && before >= yesterday) return { ok: true, behind: false, end: before };
  console.warn(`[delay 自癒] blob 迄日=${before} 落後台北昨天(${yesterday})——每日 cron 應該是失敗了或還沒追上,現在補抓`);
  const r = await ingestDelayHistory(env);
  const after = await readEnd();
  console.log(`[delay 自癒] 補抓結束 written=${JSON.stringify(r.written)} 迄日 ${before} → ${after}`);
  return { ok: true, behind: true, before, after, written: r.written, healed: after >= yesterday };
}

// ── 高鐵未來班表 cron(scheduled handler)+ /api/thsr-schedule ──────────────────
// 現行 data/thsr_schedule_dense.json 是 2026-07-09 單日快照(commit 076b43c 之後從未更新),
// 前端過期偵測對它是 no-op(無 dates 欄位)。改為 cron 每日抓 TDX「今天＋明天」逐日時刻表
// (抓明天是為了補「00:00 到 cron 執行前」的空窗:昨天抓的『明天』就是今天)存入 D1 blob,
// /api/thsr-schedule 唯讀吐回今日文件;靜態檔降級為前端 fetch 失敗時的最後退路。
// 12 站座標表不重新投影幾何(那需要 THSR_Shape.json,cron 沒有那份輸入):直接借用現行
// data/thsr_schedule_dense.json 裡已經投影好的站名→座標(12 站固定不變,見 thsrBuildStationMap)。
const THSR_SCHED_BLOB_KEY = 'thsr_sched';
// 抓「今天起幾天」。原本是 2 天(今天＋明天),緩衝只有一天:2026-08-16 那發 cron 拋例外沒寫入,
// 8/16 靠 8/15 抓的『明天』撐過去、當天完全看不出異狀,到 8/17 就整份退回昨天的班表——
// 週日班表拿來畫週一,16 班平日車次(含車次 1504)整批消失、41 班週日車次變成幽靈車。
// 拉到 7 天後,連續一週抓不到才會見底。實測 TDX 這支端點未來四週都給得出資料(2026-08-17 驗)。
const THSR_SCHED_FETCH_DAYS = 7;
const THSR_SCHED_KEEP_DAYS = 8;   // days 物件最多保留幾個日鍵(依 YYYYMMDD 字串序留最新)
// 寫入 D1 前的自我設限,見 ingestThsrSchedule 末段。留 20% 給 D1 硬上限(2,000,000 bytes)。
const THSR_BLOB_MAX_BYTES = 1_600_000;
const THSR_COLOR = '#E85D0D';     // 高鐵企業橘,與 scripts/build_thsr_schedule.mjs 一致

// "HH:MM" 或 "HH:MM:SS" → 午夜起算秒(語意同 build_thsr_schedule.mjs 的 hmsToSec)
function thsrHmsToSec(t) {
  const p = String(t).split(':').map(Number);
  return p[0] * 3600 + p[1] * 60 + (p[2] || 0);
}

// 從現行(或任何同 schema 的)dense 文件抽出「站名→座標」映射(純函式)。
// 12 站固定不變,不需要重新對線投影;stationMap 值只留 {lat,lon},同名取第一次出現。
function thsrBuildStationMap(doc) {
  const map = new Map();
  for (const t of (doc && doc.trains) || []) {
    for (const s of (t && t.stops) || []) {
      if (s && s.name && !map.has(s.name)) map.set(s.name, { lat: s.lat, lon: s.lon });
    }
  }
  return map;
}

// TDX Rail/THSR/DailyTimetable/TrainDate/{date} 原始回應(daily,陣列) → dense 文件(純函式,
// 供離線測試,不碰網路/D1)。與現行 build_thsr_schedule.mjs 的差異:不做弧長投影/單調性檢查
// (那需要路線幾何,cron 沒有那份輸入),改以「站名是否都在 stationMap 內」把關——只要有一站
// 不在 12 站映射內,整班跳過(不逐站過濾,避免半殘路線),計數進回傳的 meta.skipped。
function thsrConvertDaily(daily, dateIso, stationMap) {
  const trains = [];
  const skipped = [];
  const list = Array.isArray(daily) ? daily : [];
  for (const rec of list) {
    const info = (rec && rec.DailyTrainInfo) || {};
    const trainNo = info.TrainNo;
    const seq = ((rec && rec.StopTimes) || []).slice().sort((a, b) => a.StopSequence - b.StopSequence);
    if (seq.length < 2) { skipped.push({ train: trainNo, reason: 'too_few_stops' }); continue; }
    const names = seq.map(s => s.StationName && s.StationName.Zh_tw);
    const unknown = [...new Set(names.filter(n => !n || !stationMap.has(n)))];
    if (unknown.length) { skipped.push({ train: trainNo, reason: 'unknown_station', stations: unknown }); continue; }
    const sched = [];
    let prev = -1;
    for (const s of seq) {
      const name = s.StationName.Zh_tw;
      const coord = stationMap.get(name);
      let arr = thsrHmsToSec(s.ArrivalTime || s.DepartureTime);
      let dep = thsrHmsToSec(s.DepartureTime || s.ArrivalTime);
      while (arr < prev) arr += 86400;   // 跨午夜遞增修正,語意同 build_thsr_schedule.mjs
      while (dep < arr) dep += 86400;
      sched.push({ name, lat: coord.lat, lon: coord.lon, arr, dep });
      prev = dep;
    }
    if (sched.length < 2) { skipped.push({ train: trainNo, reason: 'too_few_stops' }); continue; }
    trains.push({
      train: trainNo, typeName: '高鐵', carName: '高鐵', color: THSR_COLOR,
      stops: sched.map((x, i) => ({ name: x.name, lat: x.lat, lon: x.lon, order: i + 1, arrSec: x.arr, depSec: x.dep, stop: true })),
    });
  }
  const dateKey = String(dateIso).replace(/-/g, '');
  const doc = {
    system: '高鐵時刻表',
    date: dateKey,
    source_notes: `時刻表來源:交通部 TDX Rail/THSR/DailyTimetable/TrainDate(${dateKey} 當日逐車次,含加開/停駛);站點座標沿用既有路線幾何投影(data/thsr_schedule_dense.json)`,
    types: [{ key: '高鐵', color: THSR_COLOR }],
    trains,
  };
  return { doc, meta: { total: list.length, converted: trains.length, skipped } };
}

// 日鍵(YYYYMMDD)→ UTC 午夜 ms,供「找最接近今天的既有日鍵」算日曆距離(跨月/跨年也正確;
// 純數字相減在 20260131→20260201 這種邊界會算錯,不能用)。
function thsrKeyToMs(key) {
  const s = String(key);
  return Date.parse(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T00:00:00Z`);
}

// 依台北「今天」日鍵在 blob.days 裡選要吐回的文件(純函式,供離線測試,不碰網路/D1/快取)。
// 有今天就吐今天原樣(不加 served_date);沒有就取日曆距離最近的既有日鍵,文件補 served_date。
// days 為空回 null,呼叫端據此回 404。
function thsrSelectServedDay(days, todayKey) {
  const keys = Object.keys(days || {});
  if (!keys.length) return null;
  if (Object.prototype.hasOwnProperty.call(days, todayKey)) return { key: todayKey, doc: days[todayKey] };
  const todayMs = thsrKeyToMs(todayKey);
  keys.sort((a, b) => Math.abs(thsrKeyToMs(a) - todayMs) - Math.abs(thsrKeyToMs(b) - todayMs));
  const key = keys[0];
  return { key, doc: { ...days[key], served_date: key } };
}

// TDX 端點 URL。env.THSR_SCHEDULE_BASE_URL_OVERRIDE 只在本機 --test-scheduled 驗證時經
// wrangler --var 注入,指向本機 fixture server;正式環境永遠未設定,行為即硬編網址,零變化。
const THSR_SCHEDULE_URL_BASE = 'https://tdx.transportdata.tw/api/basic/v2/Rail/THSR/DailyTimetable/TrainDate';
function thsrScheduleUrl(env, dateIso) {
  const base = (env && env.THSR_SCHEDULE_BASE_URL_OVERRIDE) || THSR_SCHEDULE_URL_BASE;
  return `${base}/${dateIso}?%24format=JSON`;
}
// 單日請求的逾時:TDX 不回應或 body 停在半路時,沒有逾時的話這一發 cron 會吊到 15 分鐘牆鐘上限。
// 寫法同 fetchHistDayWithTimeout:計時器一路蓋到 r.json() 讀完 body,結束在 finally 清掉。
// 值的算法:每日 cron(15 1 * * *)那一發先跑 ingestDelayHistory、再跑這裡,共用同一個 15 分鐘(900 秒)
// 牆鐘。誤點段最壞 739 秒(見 HIST_FETCH_TIMEOUT_MS 上方);這裡最壞＝THSR_SCHED_FETCH_DAYS(7)天×15 秒
// + 逐日間隔 250ms×6 ＝106.5 秒。合計 845.5 秒 ≈ 14.1 分鐘,剩約 54 秒給沒有逾時的 token、D1(含前面的
// pruneStationEvents)與站點座標的 ASSETS 讀取。
// 自我檢查(thsrSelfHeal)走每分鐘 cron 那一發,不會和誤點歷史 ingest 同一發(固定時刻錯開),那邊這段最壞就是 106.5 秒。
const THSR_FETCH_TIMEOUT_MS = 15000;
async function fetchThsrDaily(env, token, dateIso) {
  const url = thsrScheduleUrl(env, dateIso);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), THSR_FETCH_TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' }, redirect: 'manual', signal: controller.signal });
    if (r.status === 401) { tok = null; throw new Error('tdx 401 thsr-schedule'); }
    if (!r.ok) throw new Error('tdx thsr-schedule ' + r.status + ' for ' + dateIso);
    return await r.json();
  } catch (e) {
    if (controller.signal.aborted) throw new Error('tdx thsr-schedule timeout for ' + dateIso);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

let thsrStationMapMem = null;
async function thsrStationMap(env) {
  if (thsrStationMapMem) return thsrStationMapMem;
  const r = await env.ASSETS.fetch(new Request('https://railisland.tw/data/thsr_schedule_dense.json'));
  if (!r.ok) throw new Error('thsr_schedule_dense unavailable: ' + r.status);
  thsrStationMapMem = thsrBuildStationMap(await r.json());
  return thsrStationMapMem;
}

// scheduled handler 的高鐵班表 ingest:抓「今天起 THSR_SCHED_FETCH_DAYS 天」,轉換失敗的那天
// 保留既有值(console.warn),全部失敗就整體不覆寫既有 blob(冪等,下次 cron 續補)。days 只留最新
// THSR_SCHED_KEEP_DAYS 個日鍵;skip 統計放進 blob 的 _meta(不進 denseDoc 本體,denseDoc 頂層鍵
// 與靜態檔一致,只差靜態檔是逐日聯集、多了 dates／dateRange)。
async function ingestThsrSchedule(env) {
  const db = env.DELAY_DB;
  const today = twToday();
  const wanted = [];
  for (let i = 0; i < THSR_SCHED_FETCH_DAYS; i++) wanted.push(addDays(today, i));
  const stationMap = await thsrStationMap(env);

  let days = {}, metas = {}, extra = {};
  try {
    const row = await db.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(THSR_SCHED_BLOB_KEY).first();
    if (row && row.v) {
      const parsed = JSON.parse(row.v);
      if (parsed && parsed.days && typeof parsed.days === 'object') days = { ...parsed.days };
      if (parsed && parsed._meta && typeof parsed._meta === 'object') metas = { ...parsed._meta };
      if (parsed && parsed._extra && typeof parsed._extra === 'object') extra = { ...parsed._extra };
    }
  } catch (e) { console.warn('[cron thsr-sched] 讀既有 blob 失敗,視為空:', (e && e.message) || String(e)); }

  const results = {};
  let token = null;
  for (let i = 0; i < wanted.length; i++) {
    const dateIso = wanted[i];
    if (!token) {
      // 取不到 token 就整窗停手:剩下幾天在同一秒重取,碰到的是同一個限流窗(2026-10-14~10-17 那發
      // 同一秒 8 個 429),只會多吃共用出口 IP 的額度。剩下的日子照樣記成失敗,results 每天都有一格。
      try { token = await getToken(env); }
      catch (e) {
        const error = String((e && e.message) || e);
        for (const d of wanted.slice(i)) results[d] = { ok: false, error };
        console.warn(`[cron thsr-sched] 取 token 失敗,${wanted.slice(i).join(',')} 都不抓了,保留既有值:`, error);
        break;
      }
    }
    try {
      // TDX 金鑰與即時代理共用,上限 5 req/s。逐日之間隔 250ms(同 ingestDelayHistory 的 sleep 慣例,
      // 只是這支端點輕得多所以不必到 2 秒);整窗 7 天約 1.5 秒,遠在 cron 預算內。
      if (i > 0) await sleep(250);
      const daily = await fetchThsrDaily(env, token, dateIso);
      const { doc, meta } = thsrConvertDaily(daily, dateIso, stationMap);
      // 回 200 卻一班都轉不出來(不是陣列、空陣列、或欄位/站名改了形狀),當那天失敗、保留既有值,同上游出錯。
      // 照樣寫進去是 0 班,一發就能把整個窗蓋掉,前端畫不出高鐵。空陣列也算失敗:TDX 高鐵 DailyTrainInfo 歷史封存
      // (2024-01 起)裡,官方公告取消原班表、改開特別班次的日子(2024-10-31、2026-07-11)封存的仍是同星期幾的
      // 一般班表;有封存的日子只有 2024-11-20 一天是 0 筆,看不出 0 筆代表停駛。
      if (meta.converted === 0) {
        const why = !Array.isArray(daily) ? `not an array: ${String(JSON.stringify(daily)).slice(0, 80)}`
          : meta.total === 0 ? 'empty array' : `0/${meta.total} converted: ${JSON.stringify(meta.skipped[0]).slice(0, 120)}`;
        throw new Error(`tdx thsr-schedule ${why} for ${dateIso}`);
      }
      const dayKey = dateIso.replace(/-/g, '');
      days[dayKey] = doc;
      if (extra[dayKey]) delete extra[dayKey].added;   // 剛從 TDX 重抓，裡面沒有我們補的車
      metas[dayKey] = { total: meta.total, converted: meta.converted, skipped: meta.skipped };
      results[dateIso] = { ok: true, total: meta.total, converted: meta.converted, skipped: meta.skipped.length };
    } catch (e) {
      results[dateIso] = { ok: false, error: String((e && e.message) || e) };
      console.warn(`[cron thsr-sched] ${dateIso} 抓取/轉換失敗,保留既有值:`, results[dateIso].error);
    }
  }

  if (!Object.values(results).some(r => r.ok)) {
    console.warn(`[cron thsr-sched] ${wanted.length} 天全部失敗,不覆寫既有 blob:`, JSON.stringify(results));
    return { results, written: false };
  }

  thsrMergeExtras(days, extra);   // 官網公告的當日加開併回重抓後的班表

  const keys = Object.keys(days).sort();   // YYYYMMDD 字串序=時間序,見 thsrKeyToMs 註解
  while (keys.length > THSR_SCHED_KEEP_DAYS) { const drop = keys.shift(); delete days[drop]; delete metas[drop]; }

  // D1 單列上限 2,000,000 bytes(官方 limits 表:「Maximum string, BLOB or table row size」)。
  // 一天的 dense 文件約 160KB,7 天約 1.1MB——還有餘裕,但班表會長(加開日更多車次),而超過上限
  // 的後果是 INSERT 整個失敗 ⇒ 那天起靜默停更,正是 2026-08-17 那次事故的形狀。寧可少留幾天:
  // 從最舊的日鍵開始丟到塞得下為止(最舊的＝過去的日子,對「今天要畫什麼車」毫無用處)。
  const todayDayKey = today.replace(/-/g, '');
  for (const k of Object.keys(extra)) if (!days[k] && k < todayDayKey) delete extra[k];
  let json = JSON.stringify({ fetchedAt: new Date().toISOString(), days, _meta: metas, _extra: extra });
  while (json.length > THSR_BLOB_MAX_BYTES && Object.keys(days).length > 1) {
    const drop = Object.keys(days).sort()[0];
    console.warn(`[cron thsr-sched] blob ${json.length} bytes 超過上限,丟棄最舊日鍵 ${drop}`);
    delete days[drop]; delete metas[drop];
    json = JSON.stringify({ fetchedAt: new Date().toISOString(), days, _meta: metas, _extra: extra });
  }
  await db.prepare("INSERT OR REPLACE INTO kv_blobs(k,v,updated) VALUES(?,?,datetime('now'))").bind(THSR_SCHED_BLOB_KEY, json).run();
  console.log(`[cron thsr-sched] 完成: ${JSON.stringify(results)}, 保留日鍵 ${JSON.stringify(Object.keys(days))}, bytes=${json.length}`);
  // 另存精簡版給懸賞「資料可用」標記用（見 thsrArchiveDays）。自己 try/catch：存不進去不影響上面的前端班表。
  let archived = null;
  try {
    const fresh = {};
    for (const [d, r] of Object.entries(results)) if (r.ok) { const k = d.replace(/-/g, ''); if (days[k]) fresh[k] = days[k]; }
    archived = await thsrArchiveDays(db, fresh);
  } catch (e) { console.warn('[cron thsr-sched] 精簡班表存檔失敗（前端班表已寫好，不受影響）:', (e && e.message) || String(e)); }
  return { results, written: true, dayKeys: Object.keys(days), archived };
}

// 高鐵逐日班表的精簡存檔（懸賞「資料可用」標記用，11-17）：thsr_sched 只留 8 個日鍵（今天起 7 天＋前一天），
// 乘車日兩天前的班表就沒了，補傳的錄程比不到。這裡把每天「最後抓到的那一版」只留車次與停靠站的到開秒
// （不留座標、顏色），滾動保留 THSR_HIST_KEEP_DAYS 個日鍵（一天約 30 KB）。前端不讀這份。
// 形狀：{ updatedAt, days: { YYYYMMDD: { 車次: [[站名, 到站秒, 開車秒], …只有停靠站] } } }
const THSR_HIST_BLOB_KEY = 'thsr_sched_hist';
const THSR_HIST_KEEP_DAYS = 40;   // 30 天的可用標記窗（BOUNTY_USABLE.days）＋今天起抓的 7 天＋餘裕
function thsrCompactDay(doc) {
  const out = {};
  for (const t of (doc && doc.trains) || []) {
    const st = ((t && t.stops) || []).filter(s => s && s.stop !== false && s.name && Number.isFinite(s.arrSec) && Number.isFinite(s.depSec));
    if (t && t.train && st.length >= 2) out[String(t.train)] = st.map(s => [s.name, s.arrSec, s.depSec]);
  }
  return out;
}
async function thsrArchiveDays(db, docs) {
  const keysIn = Object.keys(docs || {});
  if (!keysIn.length) return { written: false, days: 0 };
  let days = {};
  const row = await db.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(THSR_HIST_BLOB_KEY).first();
  if (row && row.v) { try { const p = JSON.parse(row.v); if (p && p.days && typeof p.days === 'object') days = { ...p.days }; } catch (e) {} }
  for (const k of keysIn) { const c = thsrCompactDay(docs[k]); if (Object.keys(c).length) days[k] = c; }
  const keys = Object.keys(days).sort();
  while (keys.length > THSR_HIST_KEEP_DAYS) delete days[keys.shift()];
  let json = JSON.stringify({ updatedAt: new Date().toISOString(), days });
  while (json.length > THSR_BLOB_MAX_BYTES && Object.keys(days).length > 1) {   // 同 thsr_sched：塞不下就從最舊的丟
    delete days[Object.keys(days).sort()[0]];
    json = JSON.stringify({ updatedAt: new Date().toISOString(), days });
  }
  await db.prepare("INSERT OR REPLACE INTO kv_blobs(k,v,updated) VALUES(?,?,datetime('now'))").bind(THSR_HIST_BLOB_KEY, json).run();
  return { written: true, days: Object.keys(days).length, bytes: json.length };
}

// ── 高鐵班表自我檢查(掛每分鐘 cron)────────────────────────────────────────────
// 每日 ingest 一天只有一發(15 1 * * *＝台北 09:15);第二發(12:15)已停用,
// 所以那一發若拋例外或上游不通,整天就沒有補救——站上靜默退回舊日鍵,把昨天的班表當今天畫。
// 這裡每 THSR_HEAL_EVERY_MIN 分鐘問一句「今天的日鍵在不在」,缺了就當場補抓(ingestThsrSchedule
// 冪等:抓得到才寫,全失敗連碰都不碰既有 blob)。沒缺的成本＝一次 json_type 查詢,不打 TDX、不寫 D1。
const THSR_HEAL_EVERY_MIN = 5;
const THSR_HEAL_FROM_HOUR = 5;   // 台北 05:00 起才檢查(高鐵首班約 06:00,更早沒有畫車需求)
// 「今天的日鍵在不在」照不到「今天還沒更新」:抓取窗有 7 天,每日那發失敗後,今天的日鍵還會在好幾天。
// 2026-10-14~10-17 那發連四天在取 token 就吃 429(同 delaySelfHeal 上方記的 09-08~09-12 那型),
// blob 停在 10-13 抓的那份,上面那條要等窗用完才會動,這段期間官方的加開、停駛、改點都進不來;
// 同幾天 09:37 那發台鐵誤點自癒每天都取得到 token。所以在固定時刻多問一句「blob 台北今天更新過沒」,
// 沒有就重抓整個窗。固定清單的理由同 DELAY_HEAL_SLOTS:上游持續失敗時,這條路一天最多重抓 5 發
// (每發最多 7 次 DailyTimetable;取 token 失敗就整窗停手,只花 1 次 token 請求)。這個上限只管
// 「今天的日鍵還在」的期間,窗用完之後是上面那條每 5 分鐘補抓。與 DELAY_HEAL_SLOTS 錯開 10 分鐘,
// 不讓兩邊在同一發 invocation 一起取 token、一起整包重建 blob。
// 每日那發成功的日子,每個時刻只是同一句查詢多讀一欄,零 TDX。
const THSR_REFRESH_SLOTS = [9 * 60 + 47, 10 * 60 + 47, 12 * 60 + 47, 15 * 60 + 47, 19 * 60 + 47];
async function thsrSelfHeal(event, env) {
  const tw = new Date(((event && event.scheduledTime) || Date.now()) + 8 * 3600 * 1000);
  const refreshSlot = THSR_REFRESH_SLOTS.includes(tw.getUTCHours() * 60 + tw.getUTCMinutes());
  if (!refreshSlot && tw.getUTCMinutes() % THSR_HEAL_EVERY_MIN !== 0) return { skipped: 'cadence' };
  if (tw.getUTCHours() < THSR_HEAL_FROM_HOUR) return { skipped: 'off-hours' };
  const todayIso = twToday();
  const todayKey = todayIso.replace(/-/g, '');
  // json_type 回 'object'＝那天在 blob 裡,回 NULL＝缺。用它而不是把 v 撈出來 parse:blob 是 MB 級,
  // 每 5 分鐘搬一次純屬浪費(讀的是同一列、rows_read 一樣是 1,但回傳量差三個數量級)。
  // updated 是寫入當下的 datetime('now')(UTC),加 8 小時取日期＝台北哪一天寫的。
  const row = await env.DELAY_DB.prepare(
    "SELECT json_type(v, '$.days.' || ?) AS t, date(updated, '+8 hours') AS d FROM kv_blobs WHERE k = ?"
  ).bind(todayKey, THSR_SCHED_BLOB_KEY).first();
  if (row && row.t === 'object') {
    if (!refreshSlot || row.d === todayIso) return { ok: true, present: true };
    console.warn(`[thsr 自癒] blob 最後在台北 ${row.d} 更新,今天(${todayIso})還沒更新——每日 cron 應該是失敗了,現在重抓`);
    const rt = await ingestThsrSchedule(env);
    console.log(`[thsr 自癒] 重抓結束 written=${rt && rt.written} dayKeys=${JSON.stringify((rt && rt.dayKeys) || [])}`);
    return { ok: true, present: true, stale: true, written: !!(rt && rt.written) };
  }
  console.warn(`[thsr 自癒] blob 裡沒有今天(${todayKey})的班表——每日 cron 應該是失敗了,現在補抓`);
  const rt = await ingestThsrSchedule(env);
  const healed = !!(rt && rt.written && (rt.dayKeys || []).includes(todayKey));
  console.log(`[thsr 自癒] 補抓結束 written=${rt && rt.written} 今天補上了=${healed} dayKeys=${JSON.stringify((rt && rt.dayKeys) || [])}`);
  return { ok: true, present: false, healed, written: !!(rt && rt.written) };
}

// ── 高鐵當日加開補班(掛 WEATHER_CRON 那一發,每 10 分鐘)────────────────────────
// 一次一個官網請求(公告列表 JSON,壓縮後約 70 KB),台北 05:07～23:57。抓不到或認不得就什麼都不寫。
// 只改今天那一天;UPDATE 不動 updated 欄,thsrSelfHeal 靠它判斷「TDX 今天更新過沒」。
async function thsrExtraCheck(event, env) {
  const tw = new Date(((event && event.scheduledTime) || Date.now()) + 8 * 3600 * 1000);
  if (tw.getUTCMinutes() % 10 !== 7) return { skipped: 'cadence' };
  if (tw.getUTCHours() < THSR_HEAL_FROM_HOUR) return { skipped: 'off-hours' };
  const todayIso = twToday();
  const todayKey = todayIso.replace(/-/g, '');
  const parsed = thsrParseExtras(await fetchThsrNews(env), todayIso, await thsrStationMap(env), THSR_COLOR);
  for (const w of parsed.warnings) console.warn('[thsr 加開] 不補:', w);
  if (!Object.keys(parsed.news).length) return { ok: true, found: 0 };
  const db = env.DELAY_DB;
  const row = await db.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(THSR_SCHED_BLOB_KEY).first();
  if (!row || !row.v) return { ok: false, reason: 'no_blob' };
  const blob = JSON.parse(row.v);
  const extra = blob._extra || {};
  const day = extra[todayKey] || {};
  extra[todayKey] = { ...day, news: { ...day.news, ...parsed.news } };
  blob._extra = extra;
  thsrMergeExtras(blob.days, { [todayKey]: extra[todayKey] });
  const json = JSON.stringify(blob);
  const added = extra[todayKey].added || [];
  if (json === row.v) return { ok: true, added, written: false };
  if (json.length > THSR_BLOB_MAX_BYTES) { console.warn(`[thsr 加開] blob ${json.length} bytes 超過上限,不寫`); return { ok: false, reason: 'too_big' }; }
  // fetchedAt 對不上＝讀寫之間每日 ingest 寫過新的一版,這次放掉,下一輪再併。
  await db.prepare("UPDATE kv_blobs SET v=? WHERE k=? AND json_extract(v, '$.fetchedAt')=?").bind(json, THSR_SCHED_BLOB_KEY, blob.fetchedAt).run();
  console.log(`[thsr 加開] ${todayIso} 併入 ${JSON.stringify(added)}`);
  if (blob.days[todayKey]) {
    try { await thsrArchiveDays(db, { [todayKey]: blob.days[todayKey] }); }
    catch (e) { console.warn('[thsr 加開] 精簡班表存檔失敗:', (e && e.message) || String(e)); }
  }
  return { ok: true, added, written: true };
}

// ══ 台鐵「今日官方車次名冊」(停駛偵測)══════════════════════════════════════════════
// 為什麼要這支:台鐵班表是 `npm run fetch-schedule` 預抓 14 天、打包成靜態檔隨版部署的**快照**。
// 官方之後改了(停駛/加開/改點),在下一次重跑重部署之前完全看不到——停駛的車會照表定跑完全程,
// 畫面上就是一台不存在的車。這不是假想:2026-08-20 拿 08-16 建的 bundle 對官方現在的 14 天檔
// 逐日逐站比對,08-29 那天官方多出 6006/6007 兩班(專列),我們的 bundle 沒有。
//
// 為什麼是隨需端點而不是 cron:本專案每日只有一發 cron(`15 1 * * *`),失敗無重試無告警
// (memory: daily-cron-single-run-silent-failure)。隨需＋邊緣快取結構性地沒有那個故障模式——
// 沒人看時不跑,有人看時拿到的一定是 30 分鐘內的。也不必新增 D1 資料表。
//
// 為什麼只回車次號:前端手上就有 bundle 的今日名冊,差集自己算得出來
// (bundle − 官方 ＝ 停駛,官方 − bundle ＝ 加開)。伺服器因此**不需要知道 client 帶的是哪一版
// bundle**,對 App 內較舊的打包班表也天然正確。回應約 5KB,而官方原始檔是 2MB。
//
// 上游:臺鐵 ODS 開放資料(免金鑰、不吃 TDX 點數,與 scripts/fetch_tra_schedule.py 同源)。
// 清單頁列今日起 60 天、每天一個 resourceId;實測逐日檔的 UpdateTime 整批同一個值(官方整批重刷)。
const TRA_ODS_LIST_URL = 'https://ods.trc.com.tw/tra-ods-web/ods/download/dataResource/railway_schedule/JSON/list';
const TRA_ODS_DAY_URL_BASE = 'https://ods.trc.com.tw/tra-ods-web/ods/download/dataResource/exceptionDataResource/';
const TRA_DAILY_TTL_MS = 30 * 60e3;
// *_OVERRIDE 只在本機驗收時經 .dev.vars/--var 注入指向 fixture server;正式環境永不設定 ⇒ 行為即硬編網址
// (沿用 thsrFreeSeatUrl 的覆寫慣例)。
function traOdsListUrl(env) { return (env && env.TRA_ODS_LIST_URL_OVERRIDE) || TRA_ODS_LIST_URL; }
function traOdsDayUrl(env, rid) { return ((env && env.TRA_ODS_DAY_URL_OVERRIDE) || TRA_ODS_DAY_URL_BASE) + rid; }
// TTL 也可覆寫,理由同上:設 0 就每次都重抓,驗收才有辦法在一支腳本內測到「上游掛掉退回舊名冊」
// 那條分支(否則要等 30 分鐘)。正式環境未設定 ⇒ 恆為 TRA_DAILY_TTL_MS。
function traDailyTtlMs(env) {
  const v = env && env.TRA_DAILY_TTL_MS_OVERRIDE;
  return v == null || v === '' ? TRA_DAILY_TTL_MS : Number(v);
}
let traDailyMem = null, traDailyMemAt = 0;

// 清單頁 HTML → {YYYYMMDD: resourceId}。抽成純函式讓驗收可以直接餵字串,不必起 server。
function traParseOdsList(html) {
  const out = {};
  const re = /exceptionDataResource\/([0-9a-f]+)">(\d{8})\.json<\/a>/g;
  let m;
  while ((m = re.exec(String(html == null ? '' : html)))) out[m[2]] = m[1];
  return out;
}

// 已發車、途中終止運轉的車。官方名冊是當日計畫,不會拿掉它;TDX 又照回誤點 0 分,地圖會一路畫到終點。
// 從名冊拿掉 ⇒ 前端走停駛那條路(不畫車、看板標「停駛」)。只認指定營運日,隔天自動失效。
const TRA_TERMINATED = [
  { date: '2026-12-26', no: '132' },   // 15:08 柳營站出軌,旅客改乘他車
  // 配合柳營站搶修,台鐵 12/26 22:50 公告隔天清晨停駛;同一則的 3118 只停前半段,在下面那份
  { date: '2026-12-27', no: '3117' },
  { date: '2026-12-27', no: '3122' },
];
// 前半段停駛、從 from 站起照常開的車。車次留在名冊,前端把 from 以前截掉(看板標「停駛」)。
// 這兩份是人工名單:一律生效、不看即時資料。官網有公告的由下面的 traCancelCheck 自動處理。
const TRA_LATE_START = [
  { date: '2026-12-27', no: '3118', from: '嘉義' },
];


// ── 自動停駛(掛 WEATHER_CRON 那一發)──
// 每 15 分鐘看一次臺鐵官網公告列表,新公告才抓內文;每 5 分鐘拿官方即時觀測重判一次。
// 結果存 kv_blobs 一列:notices＝昨天、今天公告取出來的停駛;checks＝今天各筆跟官方班表核對的結果;off／late＝現在生效的。
// 同一發還做兩件事,一樣存在那一列:官方逐站停駛標記(cut,見 traMarkCheck)、官方今日班表比站上多出來的車(extra)。
// 任何一步失敗都沿用上一份;台北日一換就重算。
const TRA_CANCEL_BLOB_KEY = 'tra_cancel_auto';
const TRA_CANCEL_STALE_MS = 30 * 60e3;   // 這麼久沒有重判過(排程停了)就不採用:沒有即時資料把關
async function traCancelCheck(event, env) {
  const now = (event && event.scheduledTime) || Date.now();
  const tw = new Date(now + 8 * 3600e3), date = isoFromDate(tw), yesterday = isoFromDate(new Date(now - 16 * 3600e3));
  const db = env.DELAY_DB;
  const row = await db.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(TRA_CANCEL_BLOB_KEY).first();
  const st = (row && row.v && JSON.parse(row.v)) || { notices: {} };
  if (tw.getUTCMinutes() % 15 === 2 && tw.getUTCHours() >= 4) {
    try {
      const rows = trcParseList(await fetchTrcPage(env, 'newsList'));
      if (!rows.length) throw new Error('列表認不得');
      // 第一頁常被置頂公告佔滿,沒置頂的新公告在第二頁
      try { rows.push(...trcParseList(await fetchTrcPage(env, 'newsList?page=1'))); }
      catch (e) { console.warn('[tra 停駛] 列表第二頁沒抓到:', (e && e.message) || String(e)); }
      for (const r of rows) {
        if (r.date < yesterday || (st.notices[r.id] && st.notices[r.id].title === r.title)) continue;
        const d = trcParseDetail(await fetchTrcPage(env, 'newsDtl?newsNo=' + r.id));
        if (!d) { console.warn('[tra 停駛] 內文認不得:', r.id, r.title); continue; }
        st.notices[r.id] = { title: r.title, ...trcParseNotice(d) };
      }
    } catch (e) { console.warn('[tra 停駛] 官網公告沒抓到,沿用上一份:', (e && e.message) || String(e)); }
    for (const [id, n] of Object.entries(st.notices)) if (isoFromDate(new Date(n.pub + 8 * 3600e3)) < yesterday) delete st.notices[id];
  }
  if (st.date !== date) Object.assign(st, { date, checks: {}, off: [], late: [], cut: [], marks: {}, flags: {}, since: {}, turns: {}, trips: {}, extra: [], extraAt: 0, feedAt: 0 });
  // 官方當日班表與站名,這一發要用到才抓、只抓一次
  let day = null;
  const odsDay = () => day ||= (async () => {
    const raw = await traOdsDay(env, date.replace(/-/g, ''));
    const infos = new Map(((raw && raw.TrainInfos) || []).map(t => [String(t.Train), t]));
    if (!infos.size) throw new Error('ods day 車次為空');
    return { infos, nameOf: new Map(Object.values(await cloudRideAsset(env, 'tra_station_info.json')).map(x => [String(x.id), x.name])) };
  })();
  const claims = traCancelClaims(Object.values(st.notices), date);
  const fresh = claims.filter(c => !st.checks[traCancelKey(c)]);
  if (fresh.length) {
    try {
      const { infos, nameOf } = await odsDay();
      for (const c of fresh) {
        const m = st.checks[traCancelKey(c)] = traCancelMatch(c, infos.get(c.no), nameOf);
        if (m.kind === 'no') console.warn(`[tra 停駛] 不套 ${c.no} 次(${c.from}→${c.to}):${m.why}`);
      }
    } catch (e) { console.warn('[tra 停駛] 官方班表沒抓到,下一輪再核對:', (e && e.message) || String(e)); }
  }
  const live = claims.map(c => ({ no: c.no, m: st.checks[traCancelKey(c)] })).filter(x => x.m && x.m.kind !== 'no');
  const before = JSON.stringify([st.off, st.late, st.cut, (st.extra || []).map(x => x.no)]);
  let off = [], late = [];
  if (live.length) {
    const ms = v => Date.parse(v) || 0;
    const ev = (await db.prepare('SELECT train_no, sta, obs_at, obs_last FROM tra_station_events WHERE service_date=? AND train_no IN (SELECT value FROM json_each(?))')
      .bind(date, JSON.stringify(live.map(x => x.no))).all()).results || [];
    // 全線最新一筆要掃一整天的觀測,只在有車等著它確認時才查
    const dayMin = tw.getUTCHours() * 60 + tw.getUTCMinutes(), day0 = Date.parse(date + 'T00:00:00+08:00');
    if (live.some(x => dayMin >= x.m.dep + 10 && st.feedAt < day0 + (x.m.dep + 10) * 60e3)) {
      const f = await db.prepare('SELECT MAX(IFNULL(obs_last, obs_at)) AS t FROM tra_station_events WHERE service_date=?').bind(date).first();
      st.feedAt = ms(f && f.t);
    }
    for (const { no, m } of live) {
      const seen = ev.filter(e => e.train_no === no).map(e => ({ sta: String(e.sta), t: ms(e.obs_last || e.obs_at) }));
      if (!traCancelDecide(m, seen, st.feedAt, date, now)) continue;
      if (m.kind === 'off') off.push(no); else late.push({ no, from: m.from });
    }
    if (off.length + late.length > TRA_CANCEL_MAX) {
      console.warn(`[tra 停駛] 自動停駛 ${off.length + late.length} 班超過上限 ${TRA_CANCEL_MAX},整批不套`);
      off = []; late = [];
    }
  }
  let cut = [];
  try { cut = await traMarkCheck(env, st, date, now, odsDay, off, late); }
  catch (e) { console.warn('[tra 停駛] 官方逐站標記沒處理完,沿用上一份:', (e && e.message) || String(e)); cut = st.cut || []; }
  // 官方今日班表比站上多出來(加開)或改了時刻的車:每 30 分鐘比一次
  if (tw.getUTCMinutes() % 30 === 12 || !st.extraAt) {
    try {
      const { infos, nameOf } = await odsDay();
      const extra = traExtraTrains(infos, await cloudRideAsset(env, 'tra_widget_schedule.json'), date, nameOf);
      if (extra.length > TRA_EXTRA_MAX) console.warn(`[tra 加開] 官方班表有 ${extra.length} 班跟站上不同,超過上限 ${TRA_EXTRA_MAX},不套`);
      st.extra = extra.length > TRA_EXTRA_MAX ? [] : extra;
      st.extraAt = now;
    } catch (e) { console.warn('[tra 加開] 官方班表沒比成,沿用上一份:', (e && e.message) || String(e)); }
  }
  Object.assign(st, { off, late, cut, at: now });
  const json = JSON.stringify(st);
  if (before !== JSON.stringify([off, late, cut, (st.extra || []).map(x => x.no)])) console.log(`[tra 停駛] ${date} 整班停 ${JSON.stringify(off)}、前半段停 ${JSON.stringify(late)}、部分站停 ${JSON.stringify(cut.map(c => c.no + ':' + c.off[0] + '～' + c.off.at(-1)))}、補班 ${JSON.stringify((st.extra || []).map(x => x.no))}`);
  // 今天沒有停駛、公告也沒變就不寫(at 只給有停駛的日子判斷新不新鮮)
  if (!live.length && !Object.keys(st.marks).length && !Object.keys(st.flags).length && !(st.extra || []).length && row && json.replace(/"at":\d+/, '') === row.v.replace(/"at":\d+/, '')) return { off, late, written: false };
  await db.prepare("INSERT OR REPLACE INTO kv_blobs(k,v,updated) VALUES(?,?,datetime('now'))").bind(TRA_CANCEL_BLOB_KEY, json).run();
  return { off, late, written: true };
}

// ── 官方逐站停駛標記 ──
// 台鐵多數臨時停駛不發公告,只標在車站看板(TDX RunningStatus=2)與逐日班表(SuspendedFlag,TDX 約 4 小時一版)。
// 看板只列還沒到表定時刻的站 ⇒ 每班記住標過的站;第一次看到或又多標了站,就去官網車次查詢頁拿整班的標記。
// off／late 是公告那條路的結果,就地併入:整班停的進 off,其餘回傳 [{ no, off:[停駛的站名] }]。
const TRA_MARK_URL = 'https://tdx.transportdata.tw/api/basic/v3/Rail/TRA/StationLiveBoard?%24filter=RunningStatus%20eq%202&%24select=StationID%2CTrainNo%2CScheduleDepartureTime&%24top=10000&%24format=JSON';
const traFlagUrl = date => `https://tdx.transportdata.tw/api/basic/v3/Rail/TRA/DailyTrainTimetable/TrainDate/${date}?%24filter=TrainInfo%2FSuspendedFlag%20ne%200&%24format=JSON`;
const TRA_MARK_STALE_MS = 10 * 60e3;    // 看板比這還舊就當作沒抓到
const TRA_MARK_PAGES = 12;              // 一發最多查幾頁官網車次查詢
const TRA_TURN_MIN = 60;                // 終點停駛的車,到站後這麼多分內從同一站開出的班次算它可能的折返車
const TRA_TURN_ASKS = 3;                // 折返車開車時刻過後,最多查幾發官網
const TRA_MARK_MISSES = 2;              // 還沒到時刻的停駛站連續幾發從看板消失,才當作恢復行駛
const TRA_EXTRA_MAX = 60;
async function traTdx(env, url) {
  const r = await fetch(url, { headers: { authorization: 'Bearer ' + await getToken(env) }, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  if (r.status === 401) tok = null;
  if (!r.ok) throw new Error('tdx ' + r.status);
  return r.json();
}
async function traMarkCheck(env, st, date, now, odsDay, off, late) {
  const day0 = Date.parse(date + 'T00:00:00+08:00'), nowMin = (now - day0) / 60e3;
  st.marks ||= {}; st.flags ||= {};
  if (new Date(now + 8 * 3600e3).getUTCMinutes() % 15 === 2) {
    try {
      const d = await traTdx(env, traFlagUrl(date));
      if (!Array.isArray(d.TrainTimetables) || d.TrainDate !== date) throw new Error('格式或日期不對');
      st.flags = Object.fromEntries(d.TrainTimetables.map(t => [String(t.TrainInfo.TrainNo), t.StopTimes.filter(s => s.SuspendedFlag).map(s => String(s.StationID))]));
    } catch (e) { console.warn('[tra 停駛] 班表停駛旗標沒抓到,沿用上一份:', (e && e.message) || String(e)); }
  }
  let board = null;
  try {
    const d = await traTdx(env, TRA_MARK_URL);
    if (!Array.isArray(d.StationLiveBoards) || !(Math.abs(now - Date.parse(d.UpdateTime)) < TRA_MARK_STALE_MS)) throw new Error('看板過舊或格式不對 ' + d.UpdateTime);
    board = new Map();
    for (const x of d.StationLiveBoards) {
      const no = String(x.TrainNo);
      if (!board.has(no)) board.set(no, new Set());
      board.get(no).add(String(x.StationID));
    }
  } catch (e) { console.warn('[tra 停駛] 車站看板沒抓到,沿用上一份:', (e && e.message) || String(e)); }
  // 這幾班的停靠站與表定開車分鐘,存起來免得每一發都重抓官方班表
  st.trips ||= {};
  const nameOf = new Map(Object.values(await cloudRideAsset(env, 'tra_station_info.json')).map(x => [String(x.id), x.name]));
  const stopsOf = async no => {
    if (!st.trips[no]) st.trips[no] = traStops((await odsDay()).infos.get(no), nameOf).map(s => [s.sta, s.dep]);
    return st.trips[no].map(([sta, dep]) => ({ sta, dep, name: nameOf.get(sta) || '' }));
  };
  let pages = 0;
  if (board) {
    let denied = false;
    for (const [no, seen] of board) {
      const m = st.marks[no];
      if (m && !m.ask && [...seen].every(s => m.off.includes(s))) continue;
      const stops = await stopsOf(no);
      // 清晨看到的、排在今天深夜跨午夜那一段的站,是昨晚那班的
      const mine = new Set(stops.filter(s => seen.has(s.sta) && !(nowMin < 240 && s.dep >= 1440)).map(s => s.sta));
      if (!mine.size) continue;
      let ask = m && [...mine].every(s => m.off.includes(s)) ? m.ask : 3;
      if (m) for (const s of m.off) mine.add(s);
      if (pages < TRA_MARK_PAGES) {
        pages++;
        try {
          const names = trcParseTrain(await fetchTrcTrain(no, date));
          if (!names) throw new Error('認不得');
          // 官網整班都沒有停駛站＝兩份官方資料互相矛盾,這班不藏
          if (!names.length) { denied = true; console.warn(`[tra 停駛] ${no} 次看板標停駛、官網車次頁沒有,不套`); delete st.marks[no]; continue; }
          for (const s of stops) if (names.includes(s.name.replace(/台/g, '臺'))) mine.add(s.sta);
          ask = 0;
        } catch (e) { ask--; console.warn(`[tra 停駛] 官網查 ${no} 次失敗,先用看板的站:`, (e && e.message) || String(e)); }
      } else if (denied) continue;   // 這一發的看板有對不上官網的車,沒查過的先不信
      st.marks[no] = { off: [...mine], ask, miss: 0 };
    }
    // 還沒到時刻的停駛站,看板不再標它 ⇒ 恢復行駛
    for (const [no, m] of Object.entries(st.marks)) {
      const lost = (await stopsOf(no)).filter(s => m.off.includes(s.sta) && s.dep > nowMin + 5 && !(board.has(no) && board.get(no).has(s.sta))).map(s => s.sta);
      if (!lost.length) m.miss = 0;
      else if (++m.miss >= TRA_MARK_MISSES) {
        console.log(`[tra 停駛] ${no} 次有 ${lost.length} 站看板不再標停駛,恢復`);
        if (board.has(no)) Object.assign(m, { off: m.off.filter(s => !lost.includes(s)), miss: 0 }); else delete st.marks[no];
      }
    }
  }
  // 終點停駛的車沒開到折返站,接著那班就從下一站才開。它只停起站,標記出來時起站常已過表定時刻,看板從頭到尾不會列它
  // (12/28 的 3052 停新左營,折返的 3051 也停新左營)⇒ 開車時刻一過就去官網查那幾班
  st.turns ||= {};
  try {
    const ends = [];
    for (const [no, m] of Object.entries(st.marks)) {
      const end = !m.turned && (await stopsOf(no)).at(-1);
      if (end && m.off.includes(end.sta)) ends.push([m, end]);
    }
    if (ends.length) {
      for (const [no, info] of (await odsDay()).infos) {
        const o = traStops(info, nameOf)[0];
        if (o && ends.some(([, end]) => o.sta === end.sta && o.dep >= end.dep && o.dep <= end.dep + TRA_TURN_MIN)) st.turns[no] ||= { dep: o.dep, ask: TRA_TURN_ASKS };
      }
      for (const [m] of ends) m.turned = 1;
    }
    for (const [no, t] of Object.entries(st.turns)) {
      if (!t.ask || t.dep > nowMin || st.marks[no] || pages >= TRA_MARK_PAGES) continue;
      pages++; t.ask--;
      const names = trcParseTrain(await fetchTrcTrain(no, date).catch(() => ''));
      if (!names) { console.warn(`[tra 停駛] 官網查折返車 ${no} 次失敗`); continue; }
      const gone = (await stopsOf(no)).filter(s => names.includes(s.name.replace(/台/g, '臺'))).map(s => s.sta);
      if (gone.length) st.marks[no] = { off: gone, ask: 0, miss: 0 };
    }
  } catch (e) { console.warn('[tra 停駛] 折返車沒查完,下一發再查:', (e && e.message) || String(e)); }
  const nos = [...new Set([...Object.keys(st.marks), ...Object.keys(st.flags)])];
  st.since = Object.fromEntries(nos.map(no => [no, (st.since || {})[no] || now]));   // 每班從什麼時候開始被標停駛
  if (!nos.length) return [];
  const ev = (await env.DELAY_DB.prepare('SELECT train_no, sta, obs_at, obs_last FROM tra_station_events WHERE service_date=? AND train_no IN (SELECT value FROM json_each(?))')
    .bind(date, JSON.stringify(nos)).all()).results || [];
  const cut = [];
  for (const no of nos) {
    if (off.includes(no)) continue;
    const stops = await stopsOf(no);
    const gone = new Set([...((st.marks[no] || {}).off || []), ...(st.flags[no] || [])]);
    if (stops.length < 2 || !stops.some(s => gone.has(s.sta))) continue;
    // 即時資料看到它到過停駛的站(起站不算,停駛的車會一直掛在那裡),分兩種:
    // 標停駛之前就到了 ⇒ 開到一半才停駛,官方連開過的站也一起標,開過的照畫、後面照停(看板有延遲,多開兩站內都算)；
    // 標停駛之後才到 ⇒ 其實有開,以即時為準,不藏
    let ran = 0, later = 0;
    for (const e of ev) {
      if (e.train_no !== no || !gone.has(String(e.sta)) || !(Date.parse(e.obs_last || e.obs_at) >= day0 + (stops[0].dep - 5) * 60e3)) continue;
      const i = stops.findIndex(s => s.sta === String(e.sta));
      if (Date.parse(e.obs_at) <= st.since[no]) ran = Math.max(ran, i); else later = Math.max(later, i);
    }
    if (later && !(ran && later <= ran + 2)) continue;
    if (ran) for (const s of stops.slice(0, Math.max(ran, later) + 1)) gone.delete(s.sta);
    if (!stops.some(s => gone.has(s.sta))) continue;
    const k = late.findIndex(t => t.no === no);
    if (k >= 0) {
      const { from } = late.splice(k, 1)[0];
      for (const s of stops.slice(0, stops.findIndex(s => s.name === from))) gone.add(s.sta);
    }
    if (traStillRuns(stops, gone)) cut.push({ no, off: stops.filter(s => gone.has(s.sta)).map(s => s.name) });
    else off.push(no);
  }
  return cut;
}

// 端點用:現在生效的自動停駛。每個 isolate 一分鐘讀一次 D1;讀不到就沿用上一份,再沒有就當作沒有。
const TRA_CANCEL_READ_MS = 60e3, TRA_CANCEL_READ_WAIT_MS = 3000;
let traCancelMem = null, traCancelMemAt = 0;
async function traCancelNow(env) {
  if (env && env.DELAY_DB && Math.abs(Date.now() - traCancelMemAt) >= TRA_CANCEL_READ_MS) {
    let timer;
    try {
      const row = await Promise.race([
        env.DELAY_DB.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(TRA_CANCEL_BLOB_KEY).first(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('逾時')), TRA_CANCEL_READ_WAIT_MS); }),
      ]);
      const { date, off, late, cut = [], extra = [], at } = JSON.parse((row && row.v) || '{}');
      traCancelMem = { date, off, late, cut, extra, at };
    } catch (e) { console.warn('[tra 停駛] 讀取失敗,沿用上一份:', (e && e.message) || String(e)); }
    finally { clearTimeout(timer); traCancelMemAt = Date.now(); }
  }
  const m = traCancelMem;
  return m && m.date === twToday() && Date.now() - m.at < TRA_CANCEL_STALE_MS && Array.isArray(m.off) && Array.isArray(m.late) ? m : { off: [], late: [], cut: [], extra: [] };
}

// ODS 某一天的逐日班表原檔。
async function traOdsDay(env, ymd) {
  const ua = { 'user-agent': 'railisland/1.0 (+https://railisland.tw)' };
  const lr = await fetch(traOdsListUrl(env), { headers: ua, redirect: 'manual' });
  if (!lr.ok) throw new Error('ods list ' + lr.status);
  const rid = traParseOdsList(await lr.text())[ymd];
  if (!rid) throw new Error('ods 清單頁沒有 ' + ymd);
  const dr = await fetch(traOdsDayUrl(env, rid), { headers: ua, redirect: 'manual' });
  if (!dr.ok) throw new Error('ods day ' + dr.status);
  return dr.json();
}

async function traDailyTrains(request, env) {
  const auto = await traCancelNow(env);
  const manualLate = TRA_LATE_START.filter(t => t.date === twToday()).map(({ no, from }) => ({ no, from }));
  const off = new Set(TRA_TERMINATED.filter(t => t.date === twToday()).map(t => t.no));
  // 同一班車人工名單有寫就照人工的
  for (const no of auto.off) if (!manualLate.some(t => t.no === no)) off.add(no);
  const late = [...manualLate, ...auto.late.filter(t => !off.has(t.no) && !manualLate.some(x => x.no === t.no))];
  // 部分站停駛:官方逐站標記比人工的「前半段」細,同一班以它為準
  const cut = auto.cut.filter(t => !off.has(t.no)), cutNo = new Set(cut.map(t => t.no));
  for (let i = late.length; i--;) if (cutNo.has(late[i].no)) late.splice(i, 1);
  const extra = auto.extra.filter(t => !off.has(t.no));
  // 名冊本身(traDailyMem)不含停駛,回應時才扣:停駛名單變了不必重抓名冊
  const answer = () => {
    const keep = list => list.filter(no => !off.has(no));
    const trains = keep(traDailyMem.trains), known = new Set(trains);
    for (const t of extra) if (!known.has(t.no)) trains.push(t.no);   // 這個機房的名冊可能比加開早抓
    return { ...traDailyMem, count: trains.length, trains, supplements: keep(traDailyMem.supplements), ...(late.length && { lateStart: late }), ...(cut.length && { cut }), ...(extra.length && { extra }) };
  };
  // 名單進快取鍵:名單一變立刻生效,不用等 30 分鐘的邊緣快取過期
  const cacheKey = new Request(new URL('/api/tra-daily-trains' + (off.size || late.length || cut.length || extra.length ? '?off=' + [...off, ...late.map(t => t.no + '-' + encodeURIComponent(t.from)),
    ...cut.map(t => t.no + '-' + encodeURIComponent(t.off[0]) + '-' + t.off.length), ...extra.map(t => t.no + '-x' + t.stops[0][3])].join(',') : ''), request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  const today = twToday();                                   // 台北營運日(時區錨定契約)
  const ymd = today.replace(/-/g, '');
  try {
    // `>=` 而不是 `>`:TTL=0 的語意是「不要記憶、每次都重抓」,用 `>` 的話同一毫秒內的第二次呼叫
    // (0 > 0 為假)會靜默走記憶體快取——驗收腳本正是靠 TTL=0 去測「上游掛掉退回舊名冊」那條分支,
    // 而本機 fixture 快到常常同毫秒 ⇒ 那條斷言五次裡有四次根本沒測到它以為在測的東西。
    if (!traDailyMem || traDailyMem.date !== today || Date.now() - traDailyMemAt >= traDailyTtlMs(env)) {
      const raw = await traOdsDay(env, ymd);
      const list = (raw && Array.isArray(raw.TrainInfos)) ? raw.TrainInfos : [];
      // 🔴 空名冊絕不可入快取:前端拿它算差集會把「整天所有車」判成停駛。前端另有守門,
      // 但壞資料本來就不該被寫進 30 分鐘的快取——寧可回舊值或 502 讓前端 fail-open。
      if (!list.length) throw new Error('ods day 車次為空');
      const trains = [];
      for (const t of list) {
        const no = t && t.Train != null ? String(t.Train) : '';
        if (no) trains.push(no);
      }
      // 官網已公告、逐站時刻已核對，但 ODS 還沒入庫的車不能被舊名冊誤判停駛。
      // 和 fetch_tra_schedule.py 共用同一份快照，只認指定營運日，ODS 已有時不重複。
      const known = new Set(trains);
      const supplements = [];
      for (const e of traScheduleSupplements.trains) {
        const no = String(e.trainInfo.Train);
        if (e.date !== today || known.has(no)) continue;
        trains.push(no); known.add(no); supplements.push(no);
      }
      traDailyMem = { date: today, updateTime: String((raw && raw.UpdateTime) || ''), count: trains.length, trains, supplements };
      traDailyMemAt = Date.now();
    }
    // 🔴 不可以用 `edge.put(cacheKey, res.clone())` 再 `return res`:clone 是把同一條 body
    // 串流【分流】給兩個讀者,快取那一份還沒寫完時,緊接著進來的請求 edge.match 就會拿到
    // **半寫入的空 body**(2026-08-20 升正式站當下實測到:冷啟填快取後 151ms 的下一發回空字串,
    // 前端 JSON.parse 失敗 ⇒ 整個停駛偵測那一輪靜默不生效)。
    // 正解:先把 body 定成一個不可變字串,再各自造兩個獨立 Response——完全沒有分流。
    const body = JSON.stringify(answer());
    const mk = () => new Response(body, { status: 200, headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, s-maxage=1800, stale-while-revalidate=21600' } });
    await edge.put(cacheKey, mk());
    return mk();
  } catch (e) {
    // 同一天稍早抓到的舊名冊仍然可用:官方一天最多改幾次,舊名冊頂多少掉「今天剛加開的那班」,
    // 不會把在跑的車誤判成停駛(誤判方向是安全的那一側)。跨日或從未抓到 → 502,前端 fail-open。
    if (traDailyMem && traDailyMem.date === today) return jsonRes(answer(), 200, 'public, s-maxage=300');
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// /api/thsr-schedule:唯讀吐回台北「今天」的高鐵班表(cron 寫好的 D1 blob)。無今天退最近日鍵
// (見 thsrSelectServedDay),blob 不存在或空一律 404 not_ready——前端 fetchJSON 對非 2xx 回 null,
// 會自動退到 SYS_DEFS.thsr_sched 的 fallbackUrl(打包靜態檔),不需要在這裡特別處理降級文案。
async function thsrSchedule(request, env) {
  const date = new URL(request.url).searchParams.get('date');
  if (date !== null) return thsrScheduleOnDay(request, env, date);
  const cacheKey = new Request(new URL('/api/thsr-schedule', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  let row;
  try { row = await env.DELAY_DB.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(THSR_SCHED_BLOB_KEY).first(); }
  catch (e) { return jsonRes({ error: 'not_ready' }, 404, 'public, s-maxage=60'); }
  if (!row || !row.v) return jsonRes({ error: 'not_ready' }, 404, 'public, s-maxage=60');
  let blob;
  try { blob = JSON.parse(row.v); } catch (e) { return jsonRes({ error: 'not_ready' }, 404, 'public, s-maxage=60'); }
  const picked = thsrSelectServedDay((blob && blob.days) || {}, twToday().replace(/-/g, ''));
  if (!picked) return jsonRes({ error: 'not_ready' }, 404, 'public, s-maxage=60');
  return await jsonResCached(edge, cacheKey, picked.doc, 200, 'public, s-maxage=300, stale-while-revalidate=3600');
}

// /api/thsr-schedule?date=YYYY-MM-DD:App 排「別天」的行程(AI 一句話說明天、週六)用。只給那一天:
// cron 存了今天起 THSR_SCHED_FETCH_DAYS 天,沒有那天就 404 no_day,不退最近日(拿週日的表排週一會排出不存在的車)。
// 日期限昨天到 THSR_SCHED_DAY_AHEAD 天後,快取鍵帶日期。昨天是給 App 凌晨冷開機借昨夜跨午夜的班(issue #127:
// 選前紅眼加開最晚 01:55 收班);blob 留 THSR_SCHED_KEEP_DAYS(8)個日鍵＝今天起 7 天＋昨天,本來就有那一份。
const THSR_SCHED_DAY_AHEAD = 14;
async function thsrScheduleOnDay(request, env, date) {
  const today = twToday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isoFromDate(new Date(date + 'T00:00:00Z')) !== date
      || date < addDays(today, -1) || date > addDays(today, THSR_SCHED_DAY_AHEAD)) {
    return jsonRes({ error: 'bad_date' }, 400, 'no-store');
  }
  const key = date.replace(/-/g, '');
  const cacheKey = new Request(new URL('/api/thsr-schedule?date=' + key, request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  let row;
  try { row = await env.DELAY_DB.prepare('SELECT v FROM kv_blobs WHERE k=?').bind(THSR_SCHED_BLOB_KEY).first(); }
  catch (e) { return jsonRes({ error: 'not_ready' }, 404, 'public, s-maxage=60'); }
  let days = null;
  try { days = row && row.v ? JSON.parse(row.v).days : null; } catch (e) { days = null; }
  if (!days || !Object.prototype.hasOwnProperty.call(days, key)) return jsonRes({ error: 'no_day' }, 404, 'public, s-maxage=60');
  return await jsonResCached(edge, cacheKey, days[key], 200, 'public, s-maxage=300, stale-while-revalidate=3600');
}

// ══ 高鐵自由座車廂(免費功能)═══════════════════════════════════════════════════════
// 資料源:TDX Rail/THSR/DailyFreeSeatingCar/TrainDate/{date}——逐車次「今天哪幾節自由座」的
// 官方公告,不是即時車廂擁擠度(我們沒有高鐵的擁擠度資料)。原本評估過要收進通行證(想像每天會變),
// 實測連續四天觀察同一批車次的 Cars 皆未變動,理由不成立,故是免費功能,零 D1、零 cron。
//
// TDX 端點 URL。env.THSR_FREESEAT_BASE_URL_OVERRIDE 只在本機驗證時經 wrangler --var/.dev.vars
// 注入,指向本機 fixture server;正式環境永遠未設定,行為即硬編網址,零變化(同 thsrScheduleUrl 的
// 覆寫慣例)。
const THSR_FREESEAT_URL_BASE = 'https://tdx.transportdata.tw/api/basic/v2/Rail/THSR/DailyFreeSeatingCar/TrainDate';
function thsrFreeSeatUrl(env, dateIso) {
  const base = (env && env.THSR_FREESEAT_BASE_URL_OVERRIDE) || THSR_FREESEAT_URL_BASE;
  return `${base}/${dateIso}?%24format=JSON`;
}

// TDX 原始回應(物件,{FreeSeatingCars:[{TrainNo,CarConfig,Cars}]}) → 精簡查詢表
// {trainNo: [車廂編號...]}(純函式)。
// 🔴 車次號格式:實測(2026-08-08)這支端點的 TrainNo 不補零(如 "108"),而 DailyTimetable
// (thsr-schedule 用的那支)回補零到 4 碼(如 "0108")——同一個 TDX 家族兩支端點格式不一致。
// 這裡原樣保留 TDX 給的字串(不補零、不剝零);前端拿 tr.train 查表前才剝前導零比對,別在這裡先
// 猜一種格式再被另一種打臉。
// 車廂數逐車次不同(實測 2~9 節),不假設固定筆數;Cars 非陣列或濾完是空陣列的車次整班跳過——
// 前端只認「有沒有這班車」,不必區分「沒有自由座」與「資料本身有問題」。
function thsrConvertFreeSeat(raw) {
  const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.FreeSeatingCars)) ? raw.FreeSeatingCars : [];
  const cars = {};
  for (const rec of list) {
    const no = rec && rec.TrainNo != null ? String(rec.TrainNo) : '';
    if (!no) continue;
    const arr = Array.isArray(rec.Cars) ? rec.Cars.filter(n => Number.isInteger(n) && n > 0) : [];
    if (!arr.length) continue;
    cars[no] = arr;
  }
  return cars;
}

// /api/thsr-freeseat:今日(台北)高鐵自由座車廂唯讀代理。資料一天最多變一次(見上,實測未變動過)
// ⇒ isolate 記憶體快取拉長到 6 小時,並以日期鍵把關(跨午夜換日視為過期,不必等 TTL 到期才換)。
// 上游掛了就回 502,或退回今天稍早抓到的舊值;前端對非 2xx 一律安靜不顯示,不需要在這裡編錯誤文案。
const THSR_FREESEAT_TTL_MS = 6 * 3600e3;
let thsrFreeSeatMem = null, thsrFreeSeatMemAt = 0, thsrFreeSeatMemDate = '';
async function thsrFreeSeat(request, env) {
  const cacheKey = new Request(new URL('/api/thsr-freeseat', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  const today = twToday();
  try {
    if (!thsrFreeSeatMem || thsrFreeSeatMemDate !== today || Date.now() - thsrFreeSeatMemAt > THSR_FREESEAT_TTL_MS) {
      const r = await fetch(thsrFreeSeatUrl(env, today), { headers: { authorization: 'Bearer ' + await getToken(env) }, redirect: 'manual' });
      if (r.status === 401) { tok = null; throw new Error('tdx 401 thsr-freeseat'); }
      if (!r.ok) throw new Error('tdx thsr-freeseat ' + r.status);
      const d = await r.json();
      thsrFreeSeatMem = { at: new Date().toISOString(), date: today, cars: thsrConvertFreeSeat(d) };
      thsrFreeSeatMemAt = Date.now();
      thsrFreeSeatMemDate = today;
    }
    return await jsonResCached(edge, cacheKey, thsrFreeSeatMem, 200, 'public, s-maxage=3600, stale-while-revalidate=21600');
  } catch (e) {
    if (thsrFreeSeatMem && thsrFreeSeatMemDate === today) return jsonRes(thsrFreeSeatMem, 200, 'public, s-maxage=60');
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// ══ 高鐵對號座餘位(單元 A,2026-09-11 設計)═══════════════════════════════════════════
// 資料源:TDX Rail/THSR/AvailableSeatStatusList(v2,無參數的「大量版」,不是 OD 版)。
// 這不是訂票資訊,是擁擠預告——軌島不賣票,但訂不到對號座的人會去坐自由座,某班對號座顯示
// 售完,等於預告那班自由座會擠。高鐵在 TDX 上沒有任何擁擠度/載客率資料(27 支端點清點過),
// 對號座三態(O 有位/L 剩不多/X 售完)是唯一買得到的間接訊號,見 docs/specs/
// 2026-09-11-bus-widget-shared-layers.md 單元 A。
//
// 🔴 陷阱記錄(不影響本端點,純供日後參考):OD 版端點 `AvailableSeatStatus/Train/OD/{起站}/to/
// {迄站}/TrainDate/{日期}` 用英文站名或不存在的站碼會回 HTTP 200 + 空陣列,不是 404;
// 分辨訊號是頂層 UpdateTime/SrcUpdateTime 欄位有沒有出現(壞輸入時沒有,合法輸入即使查無
// 資料仍然會有)——TDX 把「這次查詢有沒有被真正處理」編碼在這兩個欄位,不是編碼在 HTTP
// 狀態碼上。本端點改用 List 版,無使用者輸入、無站碼參數,不會撞到這個坑;但同一個教訓
// (「上游 200+空陣列不等於『真的沒有』」)仍然適用,套用方式見下面 thsrSeat() 的空表守門人。
const THSR_SEAT_URL_BASE = 'https://tdx.transportdata.tw/api/basic/v2/Rail/THSR/AvailableSeatStatusList?%24format=JSON';
function thsrSeatUrl(env) {
  return (env && env.THSR_SEAT_BASE_URL_OVERRIDE) || THSR_SEAT_URL_BASE;
}

// 官方三態字面,只認這三個值(照抄,不推算不合併)。
function isThsrSeatCode(v) { return v === 'O' || v === 'L' || v === 'X'; }

// TDX 原始回應({UpdateTime, AvailableSeats:[{TrainNo,StationID,StationName,DepartureTime,
// EndingStationID,StopStations:[{StationID,StationName,StandardSeatStatus,BusinessSeatStatus}],
// SrcUpdateTime}]}) → 精簡查詢表(純函式)。
// 🔴 同一 TrainNo 在頂層陣列裡會出現多筆:每筆的頂層 StationID/StationName 是「一個可能的上車站」,
// StopStations[] 是從那一站起算、往後每一停靠站各自的座位狀態——即 OD 矩陣攤平成「以每個可能
// 起站為準」的清單(2026-09-11 實測驗證:TrainNo 1202 出現 5 筆,對應 thsr_schedule_dense.json
// 裡 1202 扣掉終點站後的 5 個可上車站,逐一相符)。因此鍵要同時帶上起站與訖站,只用車次號會撞鍵
// (同一班車在不同站上車、往同一終點,座位狀態可能不同——沿途上下客的自然結果)。
// 鍵與值都原樣使用官方字面(StationName.Zh_tw 站名字串、O/L/X 三態字元),不重新命名、不推算、
// 不合併——不可由此推導自由座擁擠度(spec 明文禁止)。
function thsrConvertSeatList(raw) {
  const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.AvailableSeats)) ? raw.AvailableSeats : [];
  const table = {};
  for (const rec of list) {
    const trainNo = rec && rec.TrainNo != null ? String(rec.TrainNo) : '';
    const originName = rec && rec.StationName && rec.StationName.Zh_tw;
    if (!trainNo || !originName) continue;
    const stops = Array.isArray(rec.StopStations) ? rec.StopStations : [];
    for (const s of stops) {
      const destName = s && s.StationName && s.StationName.Zh_tw;
      if (!destName) continue;
      const std = isThsrSeatCode(s && s.StandardSeatStatus) ? s.StandardSeatStatus : null;
      const biz = isThsrSeatCode(s && s.BusinessSeatStatus) ? s.BusinessSeatStatus : null;
      if (!std && !biz) continue; // 兩態都拿不到就整筆跳過,不留空物件佔位
      table[`${trainNo}|${originName}|${destName}`] = { std, biz };
    }
  }
  return table;
}

// /api/thsr-seat:高鐵對號座餘位查詢表,無參數。
// 雙層 TTL 算式(依既有規則:管上游呼叫的是 mem 不是 s-maxage;實際重打上游的最小間隔
// 等於「大於 mem 的最小 edge 倍數」)——上游 UpdateInterval=600 秒(10 分鐘更新一次):
//   edge s-maxage=300、mem=310 秒。同一 isolate 內,mem 過期(>310s)一定發生在
//   第二個 edge 週期以後(300×2=600),所以實際重打上游的最小間隔是 600 秒,
//   剛好對齊上游自己的更新節奏,不多打也不會落後太多。改這兩個數字前重算這個算式,
//   否則後面的人會以為改 s-maxage 就能單獨調頻率(mem 才是真正管上游呼叫次數的那一層)。
const THSR_SEAT_EDGE_MAXAGE = 300;
const THSR_SEAT_MEM_TTL_MS = 310e3;
let thsrSeatMem = null, thsrSeatMemAt = 0;
async function thsrSeat(request, env) {
  const cacheKey = new Request(new URL('/api/thsr-seat', request.url), { method: 'GET' });
  const edge = caches.default;
  const hit = await edge.match(cacheKey);
  if (hit) return hit;
  try {
    if (!thsrSeatMem || Date.now() - thsrSeatMemAt > THSR_SEAT_MEM_TTL_MS) {
      const r = await fetch(thsrSeatUrl(env), { headers: { authorization: 'Bearer ' + await getToken(env) }, redirect: 'manual' });
      if (r.status === 401) { tok = null; throw new Error('tdx 401 thsr-seat'); }
      if (!r.ok) throw new Error('tdx thsr-seat ' + r.status);
      const d = await r.json();
      const table = thsrConvertSeatList(d);
      // 🔴 空表守門人:這支端點沒有使用者輸入/站碼參數,正常時段一律是幾百筆起跳(2026-09-11
      // 實測 298 筆原始記錄、展開逾千個起訖配對);高鐵天天營運到深夜,轉換後空表在目前已知的
      // 情境下沒有合法成因,幾乎必是我們這端出錯(URL 打錯/解析壞掉),對應 OD 版陷阱「200+空陣列
      // 不等於『真的沒有』」的同一教訓。故空表一律視為上游異常,丟出去讓下面的 catch 退回舊值,
      // 不快取這個可疑的空狀態(見 scripts/verify_thsr_seat.mjs 的正向對照與突變測試)。
      if (Object.keys(table).length === 0) throw new Error('thsr-seat 轉換後為空表(疑似上游或解析異常,非「今天真的沒有高鐵」)');
      thsrSeatMem = { at: (d && d.UpdateTime) || new Date().toISOString(), table };
      thsrSeatMemAt = Date.now();
    }
    return await jsonResCached(edge, cacheKey, thsrSeatMem, 200, `public, s-maxage=${THSR_SEAT_EDGE_MAXAGE}, stale-while-revalidate=1800`);
  } catch (e) {
    if (thsrSeatMem) return jsonRes(thsrSeatMem, 200, 'public, s-maxage=60');
    return jsonRes({ error: String(e.message || e) }, 502, 'no-store');
  }
}

// 逐站事件保留期:刪掉台北今日往前 STATION_EVENT_KEEP_DAYS 天以外的舊列(重用 addDays/twToday)。
// 獨立於 delay ingest——放進 scheduled 的 finally,ingest 成功或失敗(rethrow)都會執行;本函式失敗
// 只由呼叫端 console.error、不 rethrow,不動既有「ingest 失敗要 rethrow」的語意。
//
// 2026-07-25 由 30 天延長為 365 天:這批逐站觀測是「當日真實位置回放」唯一的資料來源,而過去的
// 觀測一旦刪掉就永遠補不回來(TDX 只給即時,沒有歷史位置)。負擔實測:寫入量不變(每天約 2 萬列,
// 搭 /api/tra-live 刷新的順風車,零新增 TDX 呼叫)、查詢速度不變(PK 以 service_date 起頭且
// WITHOUT ROWID=按日期叢集,查某一天是連續範圍掃描,與總天數無關)、儲存約 2MB/天 → 一年約
// 730MB(D1 單庫上限 10GB)。要收回來只改這個常數,下一次 cron 就會把超期的刪掉。
const STATION_EVENT_KEEP_DAYS = 365;
async function pruneStationEvents(env) {
  const cutoff = addDays(twToday(), -STATION_EVENT_KEEP_DAYS);
  const r = await env.DELAY_DB.prepare('DELETE FROM tra_station_events WHERE service_date < ?').bind(cutoff).run();
  console.log(`[cron station-events] 清理 < ${cutoff}: ${(r.meta && r.meta.changes) || 0} 列`);
}

// 地形分片照 Range 回（rail-3d/terrain-source.js 用 PMTiles 每次只讀幾百 KB）。
// 🔴 Workers 靜態資產不照 Range：2026-12-07 對正式站 curl -r 1000000-1300000 /rail-3d/terrain/05.bin
//    回 200＋整片 8,388,608 bytes、沒有 content-range（09-12 也量過一次）。慢速 4G 下每讀一張地形圖磚就得等
//    整片 8 MB（約 40 秒），手機飛到阿里山 100 秒細地形還沒到；照 Range 回的本機第 33 秒就到。
//    所以 wrangler.jsonc 的 run_worker_first 只把 /rail-3d/terrain/* 放進來：這裡向 ASSETS 拿整片、只回要的那段。
// 只處理單一範圍（bytes=a-b、a-、-n）；多段、格式不對、If-Range 對不上、資產沒回 200 或沒有長度，都照原樣回整片——
// RFC 9110 允許伺服器忽略 Range，terrain-source.js 收到整片會自己收進快取。資產若將來自己會回 206，也照原樣轉手。
// 總長從地形 manifest 查：經 ASSETS binding 拿到的資產回應沒有 Content-Length（12-07 wrangler dev 實測），
// 而 Content-Range 要寫總長、a-／-n 也要靠它算終點。每個 isolate 讀一次；只快取讀好的結果、不快取進行中的
// promise（理由同北捷帳本 trtcLedgerModelCache 上方的 2026-09-23 事故）。
let terrainSizes = null;
async function terrainSize(env, pathname) {
  try {
    if (!terrainSizes) {
      const r = await env.ASSETS.fetch(new Request('https://assets.local/rail-3d/terrain/manifest.json'));
      if (!r.ok) return undefined;
      terrainSizes = new Map((await r.json()).chunks.map(c => ['/rail-3d/terrain/' + c.file, c.bytes]));
    }
    return terrainSizes.get(pathname);
  } catch (e) { return undefined; }
}
async function terrainRange(request, env, ctx) {
  const asset = await env.ASSETS.fetch(request);
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  const total = m && asset.status === 200 ? Number(asset.headers.get('Content-Length')) || await terrainSize(env, new URL(request.url).pathname) : 0;
  const ifRange = request.headers.get('If-Range');
  if (request.method !== 'GET' || asset.status !== 200 || !asset.body || !m || (!m[1] && !m[2]) || !(total > 0)
    || (m[1] && m[2] && Number(m[2]) < Number(m[1])) || (ifRange && ifRange !== asset.headers.get('ETag'))) return asset;
  const start = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
  const h = new Headers(asset.headers);
  h.set('Accept-Ranges', 'bytes');
  h.delete('Content-Length');
  if (start > end) {
    await asset.body.cancel();
    h.set('Content-Range', `bytes */${total}`);
    return new Response(null, { status: 416, headers: h });
  }
  h.set('Content-Range', `bytes ${start}-${end}/${total}`);
  // 邊讀邊切：讀到 end 就停，不把整片 8 MB 讀完；FixedLengthStream 讓回應帶正確的 Content-Length。
  const { readable, writable } = new FixedLengthStream(end - start + 1);
  ctx.waitUntil((async () => {
    const reader = asset.body.getReader(), writer = writable.getWriter();
    try {
      for (let pos = 0; pos <= end;) {
        const { done, value } = await reader.read();
        if (done) break;
        const at = pos; pos += value.byteLength;
        if (pos > start) await writer.write(value.subarray(Math.max(0, start - at), Math.min(value.byteLength, end + 1 - at)));
      }
      await writer.close();
    } catch (e) { await writer.abort(e).catch(() => {}); }
    await reader.cancel().catch(() => {});
  })());
  return new Response(readable, { status: 206, headers: h });
}

export default {
  // 每天台北 09:15 / 12:15 觸發(wrangler.jsonc triggers.crons)。錯誤 console.error 後
  // rethrow,讓 Cloudflare 把該次 cron 標記為失敗(observability 可查)。
  async scheduled(event, env, ctx) {
    // 每分鐘的北捷帳本與每日台鐵誤點 cron 必須完全分流；不然會每分鐘重跑台鐵 ingest。
    if (event && event.cron === '* * * * *') {
      // 災害監看與北捷帳本平行跑：前者即使失敗只記錄，不得拖垮不可重現的帳本取樣；
      // 帳本若失敗仍照舊 rethrow，讓 Cloudflare 把 cron 標紅。
      const hazardTask = hazardMonitorWithTimeout(event, env).catch(e => {
        console.error('[cron hazard] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      // 災害來源/公告不能延遲或改變北捷帳本 cron 的成功/失敗契約；scheduled runtime 一定提供 waitUntil。
      // 本機直接呼叫 default.scheduled 若沒帶 ctx，catch 已吞住 rejection，帳本仍照原路徑完成。
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(hazardTask);
      // AI 營運整理（scripts/rail_ai_status.mjs）：每分鐘看台鐵官網路線運行狀態、每 3 分鐘掃其他官方公告，有營運相關變化才呼叫 Claude。
      // 等災害監看跑完才起跑：NCDR 有生效示警時三個通阻端點的記憶體快取剛被它叫醒，這時讀 TDX 公告不多打上游
      // （端點成本按次數計點）；什麼時候真的讀由 railAiScheduled 決定，只在每 3 分鐘那一輪。
      // 自帶 .catch ⇒ 不可能改變 scheduled 的成功/失敗契約(同 hazardTask)。
      const loadAlerts = async () => {
        const base = 'https://railisland.tw', alerts = {};
        for (const [k, fn] of [['tra', traAlert], ['thsr', thsrAlert], ['metro', metroAlert]]) {
          try { alerts[k] = ((await (await fn(new Request(base + '/api/' + k + '-alert'), env)).json()) || {}).alerts || null; }
          catch (e) { alerts[k] = null; }
        }
        return alerts;
      };
      const railAiTask = hazardTask.then(() => railAiScheduled(event, env, { loadAlerts })).catch(e => {
        console.error('[cron rail-ai] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(railAiTask);
      // 🔴 兩條推播迴圈並行,而 laJwt() 的快取是「解析完才寫回」⇒ 冷快取時兩邊會各簽一把
      // provider token(內容幾乎相同、只差簽章)。Apple 對 provider token 的更新頻率有硬限制
      // (429 TooManyProviderTokenUpdates),沒必要為此多產生一把。先暖一次,兩邊之後都是快取命中。
      // 失敗吞掉:金鑰壞掉時兩條迴圈各自會再拋一次並記錄,這裡不是報錯的地方。
      if (env.APNS_KEY_P8) { try { await laJwt(env); } catch (e) {} }
      // AI 營運整理的推播（scripts/rail_push.mjs）：核可過的推播一輪連續送很多批；整理出新的一版就寫草稿、跑 AI 檢查，通過的直接核可、其餘送核可請求。
      // 不等 railAiTask：整理一輪要幾分鐘，核可後的發送不能被它拖住（新的一版下一分鐘就會被看到）。
      // 放在 JWT 預熱之後（理由同上）。自帶 .catch ⇒ 不可能改變 scheduled 的成功/失敗契約。
      const railPushTask = railPushScheduled(event, env).catch(e => {
        console.error('[cron rail-push] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(railPushTask);
      // 旅客事故回報（scripts/incident_report.mjs）：過期、送通知、查官方公告與新聞。沒有回報時只有幾句查詢。自帶 .catch，理由同上。
      const incidentTask = incidentScheduled(event, env, { loadAlerts }).catch(e => {
        console.error('[cron incident] 失敗:', (e && e.message) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(incidentTask);
      // AI 一句話排行程：每小時一次刪掉 7 天前使用者打的那句話、35 天前的每日次數（scripts/trip_ask.mjs）。自帶 .catch，理由同上。
      if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() === 17) {
        const tripTask = tripAskScheduled(env).catch(e => {
          console.error('[cron trip-ask] 失敗:', (e && e.stack) || String(e));
          return { error: String((e && e.message) || e) };
        });
        if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(tripTask);
      }
      // 同一次執行內 +30 秒還有一輪只挪車的(跟車卡進站軌道契約,見 waitCardHalfMinute)。
      const laTask = laPushWithHalf(env, ctx, 'https://railisland.tw').catch(e => {
        console.error('[cron la-push] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(laTask);
      // 捷運等車卡:與跟車卡完全獨立的第二條推播迴圈(不同的表、不同的判定)。
      // 自帶 .catch ⇒ 不可能改變 scheduled 的成功/失敗契約(同 laTask)。
      // 同一次執行內 +30 秒還有一輪只挪車的(見 waitCardHalfMinute)。
      const mwTask = metroWaitPushWithHalf(env, ctx, 'https://railisland.tw').catch(e => {
        console.error('[cron mw-push] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(mwTask);
      // 台鐵等站卡:第三條推播迴圈。自帶 .catch ⇒ 不可能改變 scheduled 的成功/失敗契約
      // (同 laTask/mwTask)。三者【並行】起跑,牆鐘是 max 不是相加。同樣有 +30 秒那一輪。
      const twTask = traWaitPushWithHalf(env, ctx, 'https://railisland.tw').catch(e => {
        console.error('[cron tw-push] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(twTask);
      // 第四條推播迴圈，並行起跑。
      const tsTask = tracksidePushWithHalf(env, ctx, 'https://railisland.tw').catch(e => {
        console.error('[cron ts-push] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(tsTask);
      // 高鐵班表自我檢查:與帳本、推播都無關,自帶 .catch ⇒ 不可能改變 scheduled 的成功/失敗契約
      // (同 hazardTask/laTask)。絕大多數 tick 會在第一行就 return(不到檢查週期),不碰 D1。
      const thsrHealTask = thsrSelfHeal(event, env).catch(e => {
        console.error('[thsr 自癒] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(thsrHealTask);
      // 台鐵誤點統計自我檢查:與帳本、推播、高鐵自癒都無關。自帶 .catch 只保證 JS 例外不會
      // 改變 scheduled 的成功/失敗契約(同 thsrHealTask)——撞到 CPU、記憶體或牆鐘上限時,
      // 這發 invocation 仍會整個一起結束,.catch 接不住那種終止。實測:落後時一發(補 3 天)
      // 純 JS CPU 約 0.2-0.3 秒、記憶體峰值約 50-60 MB(原文含 CJK 雙位元組字串,只在落後的
      // 日子才會發生);不落後的日子只有一句 D1 讀取,零 TDX 呼叫。一天只有 DELAY_HEAL_SLOTS
      // 那 5 個固定時刻會真的檢查一次,其餘 tick 都在第一行就 return、不碰 D1(見 delaySelfHeal
      // 上方註解:固定時刻是為了讓「持續落後時的歷史 API 呼叫量」有上限)。每日誤點 ingest
      // 只有一發(15 1 * * *)、第二發(15 4 * * *)已停用,不得以任何形式加回
      // wrangler.jsonc——這支自癒是那一發失敗/積欠時當天唯一的補救(見 2026-09-08~09-12 的
      // TDX token 429 事故)。
      const delayHealTask = delaySelfHeal(event, env).catch(e => {
        console.error('[delay 自癒] 失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(delayHealTask);
      // 短效旅程分享每 15 分鐘清掉已到期列。GET 會先以 expires_at 擋住，因此清理失敗也不會
      // 讓過期連結重新可讀；這一段只負責把已不可見的座標從實體儲存中刪掉。
      const journeySharePruneTask = pruneJourneyShares(event, env).catch(e => {
        console.error('[cron journey-share] 清理失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(journeySharePruneTask);
      // 乘客回報誤點車位置：每天清一次昨天以前的即時點與正在看計數（crowdPrune 自己看時刻，其餘 tick 直接回、不碰 D1）。自帶 .catch，理由同上。
      const crowdPruneTask = crowdPrune(env, (event && event.scheduledTime) || Date.now()).catch(e => {
        console.error('[cron tra-crowd] 清理失敗:', (e && e.stack) || String(e));
        return { error: String((e && e.message) || e) };
      });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(crowdPruneTask);
      try {
        const ledger = await trtcLedgerScheduled(event, env);
        // 🔴 最終複審 A-I7:laPushAll 的存活時間本來只靠 ctx.waitUntil 撐著,而
        // trtcLedgerScheduled 在北捷營運窗外(約 01:00–06:00)會立刻早退 ⇒ handler 約 0.1 秒
        // 就 return。Cloudflare 文件對 cron 的 waitUntil 上限是矛盾的(scheduled handler 那頁
        // 說等到 promise resolve、最多 15 分鐘;context/#waituntil 的 30 秒上限明文只寫給
        // HTTP-triggered Workers)。若 30 秒也適用,45 秒的預算會在第 30 秒被靜默截斷,
        // 連摘要 log 都印不出來。await 一下等於把存活時間交給 handler 自己的 promise
        // (cron 牆鐘上限 15 分鐘,綽綽有餘),成本為零、不改回傳形狀。
        // laTask 自帶 .catch ⇒ 這個 await 不可能改變 scheduled 的成功/失敗契約。
        // mwTask 同理;兩者是【並行】起跑的,這裡依序 await 只是等它們各自跑完,
        // 牆鐘是 max 不是相加(mwTask/twTask 含半分鐘那一輪,最長到起跑 +55 秒)。
        await laTask;
        await mwTask;
        await twTask;
        await tsTask;
        await journeySharePruneTask;
        await crowdPruneTask;
        // 同理 await:整理要等模型回應(一個系統約一到三分鐘),不能交給 waitUntil 的存活時間截斷。
        await railAiTask;
        // 同理 await:北捷營運窗外(約 01:00–06:00)trtcLedgerScheduled 會立刻早退,handler 一 return
        // 就可能把 waitUntil 截斷——而 05:00–06:00 正是自癒該把今天班表準備好的時段。
        await thsrHealTask;
        // 同理 await:delayHealTask 自帶 .catch,這裡只是確保 handler return 前它已跑完,
        // 不被 waitUntil 的存活時間截斷(同 thsrHealTask 上面那段理由)。
        await delayHealTask;
        return ledger; // 維持原本 scheduled 回傳 shape，避免帳本驗收/觀測端因加觸發器而變契約
      }
      catch (e) {
        console.error('[cron trtc-ledger] 失敗:', (e && e.stack) || String(e));
        throw e;
      }
    }
    // 跟車即時天氣（WEATHER_CRON，每 5 分鐘）：獨立一發，不跟每分鐘那一發（北捷帳本）分 CPU；然後就 return，理由同下面 BOUNTY_CRON。
    if (event && event.cron === WEATHER_CRON) {
      try { console.log('[cron weather]', JSON.stringify(await weatherScheduled(event, env))); }
      catch (e) { console.error('[cron weather] 失敗:', (e && e.stack) || String(e)); }
      // 同一發順便存台鐵營運通阻公告歷史；不另開 cron（ship-web 不會登記新 cron，見 check_deploy_config）。
      try { console.log('[cron tra-alert-log]', JSON.stringify(await archiveTraAlert(env, (event && event.scheduledTime) || Date.now()))); }
      catch (e) { console.error('[cron tra-alert-log] 失敗:', (e && e.stack) || String(e)); }
      // 高鐵當日加開(自己看時刻,大多數 tick 直接回)。
      try { await thsrExtraCheck(event, env); }
      catch (e) { console.error('[thsr 加開] 失敗:', (e && e.message) || String(e)); }
      // 台鐵臨時停駛公告＋即時重判。
      try { await traCancelCheck(event, env); }
      catch (e) { console.error('[tra 停駛] 失敗:', (e && e.message) || String(e)); }
      // 凌晨補判（見 bountyCatchUpDue）：排在天氣之後，天氣那幾句不在計數器裡，BOUNTY_SUBREQ_BUDGET 已經替它們留了餘裕。
      if (bountyCatchUpDue((event && event.scheduledTime) || Date.now())) await bountyJudgeAndFlag(bountyCounted(env));
      try {
        const stats = await notifyScheduled(env, event.scheduledTime || Date.now(), bountyRules);
        if (stats) console.log('[cron bounty-notify]', JSON.stringify(stats));
      } catch { console.error('[cron bounty-notify] 判定結果通知處理失敗'); }
      return;
    }
    // 路段懸賞的判定時段（BOUNTY_CRON）：只跑估值與驗證，然後就 return——不可落進下面的每日 ingest。
    // 程式不認得的 cron 字串一律會掉進每日 ingest 分支（多花一輪 TDX 用量），所以「新時段只跑懸賞」要靠這一支獨立分流，
    // 光在 wrangler 加 trigger 不夠。兩支各自 try/catch＋log（比照下面 '15 4 * * *' 那一支）：估值失敗不該擋住驗證。
    if (event && event.cron === BOUNTY_CRON) {
      // 估值與判定是同一次執行、共用同一個子請求計數器與預算（見 bountyCounted）。
      const cenv = bountyCounted(env);
      try {
        const v = await bountyValuationCron(cenv);
        console.log(`[cron bounty 估值] 新上架 ${v.inserted}, 退場 ${v.retired}, 重算 ${v.updated}, 首次到頂 ${v.capped}, 自動開關 ${v.unlocked}`);
      } catch (e) { console.error('[cron bounty 估值] 失敗:', (e && e.stack) || String(e)); }
      // 順序仍是先估值後驗證（驗證要用當下的板價）。
      await bountyJudgeAndFlag(cenv);
      return;
    }
    try {
      const r = await ingestDelayHistory(env);
      console.log(`[cron delay] 完成: 寫入日 ${JSON.stringify(r.written)}, D1 迄日 ${r.dbMax}`);
    } catch (e) {
      console.error('[cron delay] 失敗:', (e && e.stack) || String(e));
      throw e;
    } finally {
      // 逐站事件保留期清理:獨立 try/catch,不影響上面 ingest 的成功/失敗(rethrow)語意;finally 確保 ingest 失敗也會跑
      try { await pruneStationEvents(env); }
      catch (e) { console.error('[cron station-events] 清理失敗:', (e && e.stack) || String(e)); }
      // 開列車排行刪過期的（scripts/drive_rank.mjs）：獨立 try/catch，理由同上。
      try { await driveRankPurge(env.DELAY_DB); }
      catch (e) { console.error('[cron drive-rank] 清理失敗:', (e && e.message) || String(e)); }
      // 高鐵未來班表 ingest:獨立 try/catch,不影響上面台鐵 ingest 的成功/失敗(rethrow)語意,
      // 也不被它拖垮(擺在 finally,ingestDelayHistory 失敗一樣會跑到這裡)。
      try {
        const rt = await ingestThsrSchedule(env);
        console.log(`[cron thsr-sched] scheduled 完成: written=${rt.written}`);
      } catch (e) {
        console.error('[cron thsr-sched] 失敗:', (e && e.stack) || String(e));
      }
      // 懸賞估值只掛第二班(台北 12:15)。掛兩班等於每天重算兩次估值,而 L2 是以「天」為單位的,
      // 多跑一次只是多花 D1 寫入。挑第二班是沿用原本的排程,讓每日 ingest 先跑完。
      // 獨立 try/catch,不影響上面 ingest 的 rethrow 語意。
      if (event && event.cron === '15 4 * * *') {
        // 估值與判定共用同一個子請求計數器（見 bountyCounted）。⚠️ 這一發同時還跑了上面的每日 ingest，它的子請求沒有被數進來，
        // 所以這個分支的預算對官方上限的餘裕比 BOUNTY_CRON 那一發小；判定的正路是獨立的 BOUNTY_CRON 時段。
        const cenv = bountyCounted(env);
        try {
          const v = await bountyValuationCron(cenv);
          console.log(`[cron bounty 估值] 新上架 ${v.inserted}, 退場 ${v.retired}, 重算 ${v.updated}, 首次到頂 ${v.capped}, 自動開關 ${v.unlocked}`);
        } catch (e) { console.error('[cron bounty 估值] 失敗:', (e && e.stack) || String(e)); }
        // 順序是先估值後驗證:驗證要用到板上的當下點數(沒接懸賞直接錄的那條路徑),先估值才是當天的價。
        // 獨立 try/catch,不影響上面估值的 catch 語意,也不影響上層 ingest 的 rethrow 語意。
        try {
          const q = await bountyVerifyCron(cenv);
          (q.stopBy === 'error' || q.errors ? console.error : console.log)(bountyVerifyLine(q));   // 等級的理由同 BOUNTY_CRON 那一支
        } catch (e) { console.error('[cron bounty 驗證] 失敗:', (e && e.stack) || String(e)); }
      }
    }
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.protocol === 'http:') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    // 資產裡只有這條路徑會進 Worker（wrangler.jsonc 的 run_worker_first），其餘資產照舊直出、不計 Worker 請求。
    if (url.pathname.startsWith('/rail-3d/terrain/')) return terrainRange(request, env, ctx);
    // 沒有 App 的訪客沿用首頁既有的旅程讀取流程。
    const journey = /^\/journey\/([A-Za-z0-9_-]{22})$/.exec(url.pathname);
    if (journey && !url.search && ['GET', 'HEAD'].includes(request.method)) {
      return Response.redirect(new URL('/?journey=' + journey[1], url.origin).href, 302);
    }
    const isApi = url.pathname.startsWith('/api/');
    const origin = request.headers.get('Origin') || '';
    // 流量來源埋點:App 殼與網頁打的是同一顆 Worker,CF 的請求計數把兩邊混成一個數字,這裡按 Origin 拆開。
    // App 殼是跨來源請求(capacitor://localhost),瀏覽器必帶 Origin;網頁同源 GET 不帶 Origin → 落 'web'。
    // 只記 /api/*:靜態資產直出不喚醒 Worker(見本檔頂註與 wrangler.jsonc 的 run_worker_first 鐵則),
    // 也就是說計費的 Worker 請求全在這裡,拆到這層就是完整的;資產請求則結構上 100% 來自網頁。
    // (例外:/rail-3d/terrain/* 為了照 Range 回而進 Worker,見 terrainRange;在上面就回了、不進這段埋點。)
    // blob1=來源(app|web) blob2=端點 blob3=裝置(m|d),index=來源。觀測絕不可影響服務,例外整段吞掉。
    if (isApi && env.TRAFFIC) {
      try {
        const seg = url.pathname.slice(5);
        const plat = APP_ORIGINS.has(origin) ? 'app' : 'web';
        const dev = /Mobile/.test(request.headers.get('user-agent') || '') ? 'm' : 'd';
        env.TRAFFIC.writeDataPoint({ blobs: [plat, API_ENDPOINTS.has(seg) ? seg : 'other', dev], indexes: [plat] });
      } catch (e) {}
    }
    if (isApi && request.method === 'OPTIONS') {
      const h = new Headers(SEC_HEADERS);
      if (APP_ORIGINS.has(origin)) {
        addAppCors(h, origin);
        h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        // TestFlight 的資格握手會帶 build allowlist header；漏掉它時瀏覽器只送 OPTIONS，
        // 真正的 /api/plus-status GET 會在 CORS 預檢階段被擋，Sandbox 資格文件永遠無法落地。
        h.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Rail-Plus-Sandbox-Build');
        h.set('Access-Control-Max-Age', '86400');
      }
      return new Response(null, { status: APP_ORIGINS.has(origin) ? 204 : 403, headers: h });
    }
    let res;
    if (isApi && !API_POST_ALLOWED.has(url.pathname) && request.method !== 'GET' && request.method !== 'HEAD') {
      res = jsonRes({ error: 'method not allowed' }, 405, 'no-store');
      res.headers.set('Allow', 'GET, HEAD, OPTIONS');
    }
    else if (url.pathname === '/api/tra-platforms') res = await traPlatforms(request, env, ctx);
    else if (url.pathname === '/api/tra-live') res = await traLive(request, env, ctx);
    else if (url.pathname === '/api/tra-alert') res = await withRailWeatherNotice(await traAlert(request, env), Date.now(), url.searchParams.get('weather') === 'full' || !APP_ORIGINS.has(origin) ? 'full' : 'tra-alert');
    else if (url.pathname === '/api/thsr-alert') res = await withRailWeatherNotice(await thsrAlert(request, env), Date.now(), url.searchParams.get('weather') === 'full' || !APP_ORIGINS.has(origin) ? 'full' : 'thsr-alert');
    else if (url.pathname === '/api/metro-alert') res = await withRailWeatherNotice(await metroAlert(request, env), Date.now(), url.searchParams.get('weather') === 'full' || !APP_ORIGINS.has(origin) ? 'full' : 'metro-alert');
    else if (url.pathname === '/api/hazard-alert') res = await hazardAlert(request, env);
    else if (url.pathname === '/api/rail-status') res = await railStatusCached(request, env);
    else if (url.pathname === '/api/weather') res = await weatherCached(request, env);
    else if (url.pathname === '/api/metro-live') {
      const sys = url.searchParams.get('sys');
      // hasOwnProperty.call 而非 METRO_LIVE_OPS[sys]:後者吃原型鏈,sys='constructor' 等會誤過閘門
      res = Object.prototype.hasOwnProperty.call(METRO_LIVE_OPS, sys) ? await metroLive(request, env, sys) : jsonRes({ error: 'bad sys' }, 400, 'no-store');
      // 兩平台的捷運小工具(也是等車卡開卡的來源)直接顯示整分鐘,機捷先扣掉資料在路上的時間。
      if (sys === 'tymc' && res.ok && /^RailIsland-(Android-)?Widget$/.test(request.headers.get('user-agent') || '')) {
        const d = await res.json();
        res = jsonRes({ ...d, rows: mwMinutesAtFetch(d.rows, d.at) }, 200, 'no-store');
      }
    }
    else if (url.pathname === '/api/ntmetro-live') {
      const sys = url.searchParams.get('sys');
      res = NTM_LIVE_SYS.has(sys) ? await ntmetroLive(request, env, sys, ctx) : jsonRes({ error: 'bad sys' }, 400, 'no-store');
    }
    else if (url.pathname === '/api/trtc-live') { res = await trtcLive(request, env); }
    else if (url.pathname === '/api/klrt-position') { res = await klrtPosition(request, env); }
    else if (url.pathname === '/api/bus-transfer') res = await busTransfer(request, env);
    else if (url.pathname === '/api/bus-leg-live') res = await busLegLive(request, env);
    else if (url.pathname === '/api/bus-route-stops') res = await busRouteStops(request, env);
    else if (url.pathname === '/api/bus-spot') res = await busSpot(request, env);
    else if (url.pathname === '/api/bus-stop-search') res = await busStopSearch(request, env);
    else if (url.pathname === '/api/bus-stop-live') res = await busStopLive(request, env);
    else if (url.pathname === '/api/journey-share') res = await journeyShare(request, env);
    else if (url.pathname === '/api/delay-stats') res = await delayStats(request, env);
    else if (url.pathname === '/api/delay-climate') res = await delayClimate(request, env);
    else if (url.pathname === '/api/delay-replay') res = await delayReplay(request, env);
    else if (url.pathname === '/api/thsr-schedule') res = await thsrSchedule(request, env);
    else if (url.pathname === '/api/tra-daily-trains') res = await traDailyTrains(request, env);
    else if (url.pathname === '/api/thsr-freeseat') res = await thsrFreeSeat(request, env);
    else if (url.pathname === '/api/thsr-seat') res = await thsrSeat(request, env);
    else if (url.pathname === '/api/delay-history') res = await delayHistory(request, env);
    else if (url.pathname === '/api/station-events') res = await stationEvents(request, env);
    else if (url.pathname === '/api/today-board') res = await todayBoard(request, env);
    else if (url.pathname === '/api/weekend') res = await weekendBoard(request, env);
    else if (url.pathname === '/api/basemap-token') res = await basemapToken(request, env);
    else if (url.pathname === '/api/basemap-src') res = await basemapSrc(request, env);
    else if (url.pathname === '/api/basemap-fallback') res = await basemapFallback(request, env);
    else if (url.pathname === '/api/basemap-session') res = await basemapSession(request, env);
    else if (url.pathname === '/api/account-delete') res = await deleteAccountData(request, env);
    else if (url.pathname === '/api/plus-status') res = await plusStatus(request, env);
    else if (url.pathname === '/api/revenuecat-webhook') res = await revenueCatWebhook(request, env);
    else if (url.pathname === '/api/bounty-board') res = await bountyBoard(request, env);
    else if (url.pathname === '/api/bounty-claim') res = await bountyClaim(request, env);
    else if (url.pathname === '/api/bounty-submit') res = await bountySubmit(request, env, ctx);
    else if (url.pathname === '/api/tra-crowd') res = await traCrowd(request, env, ctx);
    else if (url.pathname === '/api/crowd-event') res = await crowdEvent(request, env);
    else if (url.pathname === '/api/bounty-me') res = await bountyMe(request, env);
    else if (url.pathname === '/api/bounty-notify') res = await bountyNotify(request, env);
    else if (url.pathname === '/api/bounty-erase') res = await bountyErase(request, env);
    else if (url.pathname === '/api/incident') res = await incidentRoute(request, env, ctx);
    else if (url.pathname === '/api/drive-rank') res = await driveRankRoute(request, env);
    else if (url.pathname === '/api/bounty-merge') res = await bountyMerge(request, env);
    else if (url.pathname === '/api/chips-me') res = await chipsMe(request, env);
    else if (url.pathname === '/api/points-summary') res = await pointsSummary(request, env);
    else if (url.pathname === '/api/pass-monthly') res = await passMonthly(request, env);
    else if (url.pathname === '/api/garage-redeem') res = await garageRedeem(request, env);
    else if (url.pathname === '/api/garage-collect') res = await garageCollect(request, env);
    else if (url.pathname === '/api/stamp-claim') res = await stampClaim(request, env);
    else if (url.pathname === '/api/pass-redeem') res = await passRedeem(request, env, ctx);
    else if (url.pathname === '/api/wish-vote') res = await wishVote(request, env);
    else if (url.pathname === '/api/cloud-ride') res = await cloudRide(request, env);
    else if (url.pathname === '/api/pass-claim') res = await passClaim(request, env);
    else if (url.pathname === '/api/pass-admin') res = await passAdmin(request, env);
    else if (url.pathname === '/api/la/bind') res = await laBind(request, env);
    else if (url.pathname === '/api/la/unbind') res = await laUnbind(request, env);
    else if (url.pathname === '/api/metro-wait/bind') res = await metroWaitBind(request, env);
    else if (url.pathname === '/api/metro-wait/unbind') res = await metroWaitUnbind(request, env);
    else if (url.pathname === '/api/tra-wait/bind') res = await traWaitBind(request, env);
    else if (url.pathname === '/api/tra-wait/unbind') res = await traWaitUnbind(request, env);
    else if (url.pathname === '/api/trackside/bind') res = await tracksideBind(request, env);
    else if (url.pathname === '/api/trackside/unbind') res = await tracksideUnbind(request, env);
    else if (url.pathname === '/api/push/register') res = await railPushRoute(railPushRegister, request, env);
    else if (url.pathname === '/api/push/unregister') res = await railPushRoute(railPushUnregister, request, env);
    else if (url.pathname === '/api/rail-push/decide') res = await railPushRoute(railPushDecide, request, env);
    else if (url.pathname === '/api/trip-ask') res = await tripAskRoute(tripAsk, 'POST', request, env);
    else if (url.pathname === '/api/trip-ask/explain') res = await tripAskRoute(tripExplain, 'POST', request, env);
    else if (url.pathname === '/api/trip-ask/status') res = await tripAskRoute(tripAskStatus, 'GET', request, env);
    else {
      res = await env.ASSETS.fetch(request);
      // 找不到的網址：靜態層回的 404 沒有內文也沒有 Content-Type，加上全站 nosniff，iOS Safari 會問要不要「下載」。
      // 瀏覽器開頁面（Accept 含 text/html）時改回 404.html，狀態碼仍是 404；fetch、圖片、腳本的 404 照舊。
      // 不改用 wrangler 的 not_found_handling:"404-page"：瀏覽器直接開的 /journey/…、/api/… 會在靜態層就拿到 404 頁、
      // 進不了 Worker（2026-12-10 本機 wrangler 4.111 實測）。
      if (res.status === 404 && !isApi && ['GET', 'HEAD'].includes(request.method) && (request.headers.get('Accept') || '').includes('text/html')) {
        // html_handling 預設 auto-trailing-slash：/404.html 會先 307 到 /404。
        const page = await env.ASSETS.fetch(new Request(new URL('/404', url), { method: request.method }));
        if (page.ok) {
          const ph = new Headers(page.headers);
          ph.set('Content-Type', 'text/html; charset=utf-8');
          // 404 可被瀏覽器啟發式快取；這個網址之後可能上線，不讓舊的 404 留在快取裡。
          ph.set('Cache-Control', 'no-store');
          ph.delete('ETag');
          ph.delete('Last-Modified');
          res = new Response(page.body, { status: 404, headers: ph });
        }
      }
    }
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(SEC_HEADERS)) h.set(k, v);
    if (isApi) addAppCors(h, origin);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};

// 純函式導出,供離線回歸測試 import(不影響 fetch/scheduled 執行路徑)。
export const _ingest = {
  parseDayEvents, buildDayRows, buildBlob, roundHalfUpStr, addDays, twParts,
  // 自我檢查:測試要自備 env(DELAY_DB/TDX 覆寫)與 event.scheduledTime(時刻閘門看它,不看真時鐘)。
  delaySelfHeal, DELAY_HEAL_SLOTS, HIST_FETCH_TIMEOUT_MS,
};
// 純函式導出,供離線回歸測試 import:metroAlert 的 per-op last-known-good + News/TYMC 過濾轉換。
export const _metroAlert = {
  metroAlertOpFallback, isRecentNews, isIncidentNewsTitle,
  stripHtmlAndTruncate, formatNewsTitle, mapNewsToAlert, filterAndMapNews,
};
// NCDR 災害觸發器純解析 + 端點/cron 編排，供 fixture-only 離線回歸測試。
export const _hazard = {
  ncdrTimeMs, normalizeNcdrHazards, hazardAlert, hazardMonitorScheduled, hazardMonitorWithTimeout,
  refreshHazardMem, resetHazardMem,
  HAZARD_FETCH_TIMEOUT_MS, HAZARD_REFRESH_RECLAIM_MS, HAZARD_MONITOR_TIMEOUT_MS,
};
// 純函式導出,供離線回歸測試 import:逐站事件 diff 與 mem.at→台北日換算。
export const _crowd = { CROWD_NO_REPORT, CROWD_LIST_SQL, crowdNoteSubmit, crowdJudge, crowdMerge, crowdBuild, crowdPrune, crowdWatchFlush, crowdWatchBuf, crowdRider, CROWD };
export const _stationEvents = { diffTrains, twDayFromMemAt, STATION_EVENT_UPSERT, recordStationEvents };
export const _traCancel = { traCancelCheck, TRA_CANCEL_BLOB_KEY };
export const _traAlertLog = { archiveTraAlert, ALERT_LOG_GAP_MS };
export const _tdxToken = { getToken, TDX_TOKEN_KEY, TDX_TOKEN_BACKOFF_MS, TDX_TOKEN_WAIT_MAX_MS, TDX_TOKEN_RECLAIM_MS, TDX_TOKEN_RENEW_LEFT_MS, TDX_TOKEN_D1_WAIT_MS, TDX_TOKEN_LATE_401_MS };
// 公車轉乘全臺台鐵站：核心 resolver 在 scripts/bus_transfer_core.mjs，這裡導出 IO 編排供 fixture 測試。
// resetBusTransferCaches 只清本 isolate 記憶體；正式路由不會呼叫。
export const _busTransfer = {
  BUS_TDX_DAILY_CALLS, busTransfer, busLegLive, busRouteStops, busTransferManifestData, busTransferStationData, busN1Url, busN1Rows, fetchBusN1, cachedBusTransferRaw,
  busDynamicUrl, fetchBusDynamic, fetchBusRouteStops, busRouteStopsUrl, fetchTaipeiBusSeat, cachedBusLegRaw, cachedBusRouteStopsRaw,
  busSpot, busSpotRoutesUrl, cachedBusSpotRoutes, BUS_SPOT_MAX_STATIONS, BUS_SPOT_ROUTE_CHUNK,
  resetBusTransferCaches, sharedBusInflight, matchBusCache, orderedBusCachePut, BUS_INFLIGHT_WAIT_MAX_MS, BUS_INFLIGHT_RECLAIM_MS,
};
// 公車站牌搜尋與到站（單元 C 第一批）：純 resolver 在 scripts/bus_live_core.mjs，
// 這裡導出 IO 編排供 fixture 測試——要能數「打了幾發上游」「端點網址是不是從設定檔來的」。
export const _busStop = {
  busStopSearch, busStopLive, busStopIndex, busProviderConfig, directBulkSnapshot, tdxStopSnapshot, busStopTdxUrl,
  resetBusStopCaches, sharedBusInflight, matchBusCache, orderedBusCachePut, BUS_INFLIGHT_WAIT_MAX_MS, BUS_INFLIGHT_RECLAIM_MS,
  BUS_DIRECT_EDGE_TTL_SEC, BUS_DIRECT_MEM_TTL_MS, BUS_TDX_EDGE_TTL_SEC, BUS_TDX_MEM_TTL_MS,
};
// 短效旅程分享：導出驗證與端點編排，fixture 測試可證明憑證分離、只留最新位置與立即刪除。
export const _journeyShare = {
  sanitizeJourneySharePayload, journeySharePublic, journeyShareHash, journeyShareCanEdit, journeyShare,
  pruneJourneyShares, JOURNEY_SHARE_MIN_SEC, JOURNEY_SHARE_MAX_SEC,
};
// 純函式導出,供離線回歸測試 import:誤點履歷視窗計算、車次驗證與回應組裝。
export const _climate = { climateBuildNet, climateDayAgg, climateBody, climateKey, climateNorm };
export const _replay = { ingestDelayHistory, writeReplayDay, healReplayDays, delayReplay };
export const _delayHistory = { delayHistoryWindow, buildDelayHistoryBody, isValidTrainNo };
// 供離線回歸測試 import:Plus 資格的環境收斂(scripts/verify_plus_entitlement_env.mjs)。
// plusEntitledFromSubscriptions 是純函式;checkPlusEntitlement/plusStatus 不是,測試要自備
// env 替身與 fetch 替身——導出它們的目的正是要能數「打的是哪一支端點、帶了什麼 query」。
// 刻意不導出 RC_ENV_PRODUCTION:測試的正/反樣本一律用自己寫死的 'production'/'sandbox' 字面值,
// 與實作共用同一個常數的話,那個常數被改壞時兩邊會一起改壞而全綠(判準不得與實作同源)。
// resolveRcNextPage／rcSubscriptionsPageError／webhookTargetUids 是 2026-08-04 稽核修復新增的
// 三支純函式閘門（I-5／I-3+I-4+I-5／I-2）。導出的理由與上面同一條：這些是安全判定的核心，
// 判準要能對它們做「一族機械窮舉的對抗性輸入」，而不是只從端到端行為間接觀察。
export const _plus = {
  checkPlusEntitlement, plusEntitledFromSubscriptions, plusEntitlementDocument, firestoreEntitlementPayload,
  createGoogleServiceAccountJwt, getFirestoreAccessToken, resetFirestoreAccessTokenCache,
  writePlusEntitlement, plusStatus, revenueCatWebhook,
  resolveRcNextPage, rcSubscriptionsPageError, webhookTargetUids, subscriptionMatchesPlus,
  sandboxPlusRequested, fetchRevenueCatSubscriptions,
  plusLifetimeProductIds, purchaseMatchesPlusLifetime, fetchRevenueCatLifetimePurchases, fetchRevenueCatPlusTruth,
  plusEntitledFromTruth,
};
// 供離線回歸測試 import:驗「節流擋在 outbound fetch 之前」。這兩個不是純函式,測試得自備
// env 替身與 fetch 替身;導出的目的就是讓測試能數「被擋掉時到底有沒有打上游」。
export const _rateLimit = { rateLimited, rateLimitKey, dayBudgetTake, delayHistory, deleteAccountData, basemapSession, BASEMAP_SESSION_DAILY };
// 街道底圖來源開關(L1)與退場埋點(L2 的觀測半邊),供離線回歸測試 import(scripts/verify_ofm_fallback_beacon.mjs)。
export const _basemap = { basemapSrc, basemapFallback };
// 供離線回歸測試 import（scripts/verify_plus_firestore_gate.mjs 第 11 節、
// scripts/verify_plus_data_claims.mjs B7）：刪帳號一併刪除資格文件。與上面的 _rateLimit 分開
// 導出——那組服務的是「節流擋在 fetch 前」這個窄用途，這裡要驗的是刪除本身的語意（真的送出
// 刪除請求、404 冪等、失敗會讓整支回錯）。
export const _accountDelete = { deleteAccountData, deletePlusEntitlement };
// 純函式與端點處理器導出，供離線回歸測試 import（scripts/verify_bounty_*.mjs）。
// 端點也導出的理由同 _rateLimit：這些不是純函式，測試要自備 env 替身才驗得到「節流有沒有擋在
// D1 寫入之前」「回應裡有沒有夾帶 reject_code」這類只在編排層才成立的性質。
export const _bounty = { BOUNTY_NEW_ACTOR_DAILY_BYTES, bountyCardId, bountySegLine, groupBoardRows, bountyBoard, isActorId, resolveActor,
  bountyClaim, hasGeoKeys, sanitizeSamples, sanitizeClient, bountySubmit, firebaseUid, bountyMe, bountyErase, bountyMerge, bountyPurgeUid,
  chipsMe, garageRedeem, garageCollect, stampClaim, traCarOf, cloudRide, passMonthly, pointsSummary, passRedeem, wishVote, bountyLogRide, passRedeemStatus, rcGrantPromo, plusPaidFromTruth,
  bountyMedian, bountyL1, bountyL2, bountyPointsOf, bountyUnlocked, bountyValuationCron,
  assembleTrip, integrityGate, qualityGate, verdictOf, coverageOf, bountyCoverage, bountyKeptSegments, bountyUnionLen, bountyLineMeters, bountyPriorGroups, bountyVerifyCron, bountyResetMemCaches, bountyCounted, BOUNTY_BYTES_PER_ROW, bountyUsableFlags, bountyUsableCron, BOUNTY_USABLE };
// 純函式導出,供離線回歸測試 import:trtcParse 雙路徑解析(含上游故障回 HTML 錯誤頁、
// HTTP 仍 200 那個坑應回 null)、trtcEpoch 台北時間換算、dedupeLatest 同車次抵站歷史去重
// (文湖線 CarWeightBR 把歷史當現況回傳的真實坑,C1)。trtcCall 不是純函式(真的打上游),
// 導出目的是讓 Task 10 的看板驗收腳本能繞過我們自己 worker 的 15 秒快取,直接打
// getTrackInfo 拿當下最新的 CountDown/NowDateTime 做獨立比對(判準不可與 board[] 同源)——
// 呼叫端須自備 { TRTC_API_USER, TRTC_API_PASS } 的 env 物件,帳密從 .dev.vars/環境變數讀。
// trtcMemoStale 是記憶體層門檻的獨立可測版本(task-11),供 verify_trtc_freshness.mjs 量邊界。
// carsOf 是每節車廂擁擠度的缺值防護(task-12):導出讓驗收腳本直接測邊界(缺值/非數字/
// 非正數一律回 null),不必等真的上游漏欄位才驗到。
// trtcHwStale/trtcLive 是 2026-09-02「降低北捷 API 呼叫量」那批的守門人所需(北捷來函)：
// 光量純函式的邊界證明不了「節流真的擋在 outbound fetch 之前」，那正是這批唯一在乎的性質
// ——理由與上面 _rateLimit 的導出完全相同。trtcLive 不是純函式，測試要自備 env／caches／
// fetch 替身，導出的目的就是讓判準能【數上游被打了幾次】而不是只看回應長得對不對。
// 見 scripts/verify_trtc_call_budget.mjs。
// 測試接縫:把邊緣的 isolate 記憶體清成「剛開機的新 colo」。集中輪詢要驗的性質是
// 【多個 colo 在同一個 15 秒窗內各問一次,上游只被打一輪】,而 trtcMem 是模組層全域,
// 單一 Node 行程沒有別的辦法表現出「另一個 isolate」。門檻與 DO 的 frame 同為 15 秒,
// 所以不清記憶體就永遠量不到集中效果(清時鐘會連 DO 的 frame 一起弄髒)。
function trtcForgetMemoForTest() { trtcMem = null; trtcHwMem = null; }
export const _trtc = { trtcParse, trtcEpoch, dedupeLatest, trtcCall, trtcApiUrl, trtcMemoStale, carsOf,
  trtcFetchUpstream, trtcRawFrame, TrtcPoller, TRTC_POLLER_DENY_COLO, TRTC_POLLER_HINT, trtcForgetMemoForTest,
  trtcHwStale, trtcHwFallbackUsable, trtcLive };
// 新北捷集中出口的名字:poller Worker 的 /ntm-status 要用同一個(同名才是同一顆 DO),只留這一份。
export const _ntm = { NTM_POLLER_NAME };
export const _tymc = { tymcLiveSrc, tymcStale };
// B1 驗收用：導出編排層供本機 D1/fixture 測試，正式 router 不因此增加任何路徑。
export const _trtcLedger = {
  trtcBoardEpoch, trtcLedgerContext, persistTrtcLedger, trtcLedgerPreview,
  trtcLedgerMaterialized, trtcLedgerNowEpoch, pruneTrtcLedger, trtcLedgerScheduled,
  loadTrtcTripBindingState, persistTrtcTripBindingRound,
  trtcOfficialSourceRevision, trtcOfficialFrameKey, trtcOfficialFrameOrder,
  trtcOfficialStateFromText, trtcOfficialRowsFromRoster,
  trtcOfficialRowsForJoin,
  trtcOfficialRosterSnapshot, trtcReadOfficialRoster, trtcPersistOfficialRoster,
  trtcOfficialOutagePayload, trtcOfficialHeldPayload, trtcOfficialTripDecorations, trtcBoardPositionAnchors,
  // 模組層快取的三支載入器(見 scripts/verify_trtc_model_memo.mjs:一個 request 卡住不可拖住整個 isolate)
  trtcLedgerModel, trtcBoardModel, trtcDayTypeTable,
};
// laPushAll 導出(task-6)：這條迴圈是全功能唯一沒有純函式測試覆蓋的部分(呼叫 D1／APNs／
// traLive 三個 IO)。workerd 的 fetch 會拒絕自簽 HTTPS 憑證,沒辦法用假伺服器讓 wrangler dev
// 打;改用 getPlatformProxy 在 Node 端直接呼叫本函式,fetch 全域可監控/替換,繞過該限制,見
// scripts/verify_la_push_loop.mjs。正式 router 不因此增加任何路徑。
// traLive 一併導出(修復輪次1):驗 Important 6(cron 呼叫不可污染用量分析)需要一個「真人前景
// 呼叫」的正向對照——不然「cron 沒寫用量」這個斷言測不出「本來就寫不進去」的假綠。
export const _la = { laPushAll, laPushWithHalf, traLive, laBind, laTripFromBind,
  TRA_LIVE_MEM_TTL_MS, TRA_LIVE_WAIT_MAX_MS, TRA_LIVE_RECLAIM_MS, LA_TICK_BUDGET_MS };
// 捷運等車卡推播鏈(task-10)導出,理由與上面 _la 完全相同(D1／APNs／官方看板三個 IO,
// 走 getPlatformProxy 在 Node 端直接呼叫)。見 scripts/verify_metro_wait_push.mjs。
// bind/unbind 一併導出:兩支端點的驗證(欄位驗證、換站重設狀態欄)不必再起一個 HTTP 伺服器。
export const _mw = { metroWaitPushAll, metroWaitPushWithHalf, metroWaitBind, metroWaitUnbind };
// 台鐵等站卡推播鏈導出,理由與 _mw 完全相同(D1／APNs／tra-live 三個 IO)。
// 見 scripts/verify_tra_wait_push.mjs。
export const _tw = { traWaitPushAll, traWaitPushWithHalf, traWaitBind, traWaitUnbind, TW_TICK_BUDGET_MS };
// 本機 D1 與假 APNs 驗收入口。
export const _ts = { tracksideBind, tracksideUnbind, tracksidePushAll, tracksidePushWithHalf, TS_TICK_BUDGET_MS };
// 純函式與端點/cron 導出,供離線回歸測試 import(scripts/verify_thsr_schedule.mjs)。
// thsrConvertDaily/thsrBuildStationMap/thsrSelectServedDay/thsrKeyToMs 是純函式,可直接餵 fixture。
// fetchThsrDaily/thsrStationMap/ingestThsrSchedule/thsrSchedule 會碰 D1/ASSETS/網路,測試要自備
// env 替身(env.DELAY_DB、env.ASSETS、env.TDX_AUTH_URL_OVERRIDE、env.THSR_SCHEDULE_BASE_URL_OVERRIDE)。
// thsrConvertFreeSeat/thsrFreeSeatUrl 是純函式;thsrFreeSeat 端點會碰網路,測試自備
// env.TDX_AUTH_URL_OVERRIDE/env.THSR_FREESEAT_BASE_URL_OVERRIDE(scripts/verify_thsr_freeseat.mjs)。
// thsrConvertSeatList/isThsrSeatCode/thsrSeatUrl 是純函式;thsrSeat 端點會碰網路,測試自備
// env.TDX_AUTH_URL_OVERRIDE/env.THSR_SEAT_BASE_URL_OVERRIDE(scripts/verify_thsr_seat.mjs)。
export const _thsr = {
  thsrConvertDaily, thsrBuildStationMap, thsrSelectServedDay, thsrKeyToMs, thsrScheduleUrl,
  fetchThsrDaily, thsrStationMap, ingestThsrSchedule, thsrSchedule, authUrl, thsrCompactDay, thsrArchiveDays, THSR_HIST_BLOB_KEY, THSR_HIST_KEEP_DAYS,
  thsrConvertFreeSeat, thsrFreeSeatUrl, thsrFreeSeat,
  thsrConvertSeatList, isThsrSeatCode, thsrSeatUrl, thsrSeat,
  // 自我檢查:測試要自備 env(DELAY_DB/ASSETS/TDX 覆寫)與 event.scheduledTime(節奏閘門看它,不看真時鐘)。
  thsrSelfHeal, thsrExtraCheck, THSR_SCHED_FETCH_DAYS, THSR_SCHED_KEEP_DAYS, THSR_HEAL_EVERY_MIN, THSR_HEAL_FROM_HOUR,
  THSR_REFRESH_SLOTS, THSR_FETCH_TIMEOUT_MS,
};
