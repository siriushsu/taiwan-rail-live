// 後面有自強號：開普通車，快車從後面追上來。趕到有待避線的站停好，讓它先過；過了又來一班，一班比一班近。
// 快車照固定的速度跑，只有兩個時候會等：本車正要進站、或已經停在待避線上而它快到了（起站的號誌轉紅，見 signals.js 的 guest）。
// 站外被它追到 CLOSE 以內，它就得停下來，這一趟結束。距離一律是公尺，時間是遊戲裡的秒。
const CLOSE = 500;                                         // 站外被追到多近就算擋到
const NEARING = 350;                                       // 離停車點多近算正在進站，快車會在站外等
const LOCK = 70, SURE = 1.08;                               // 快車離這一站剩幾秒，起站的號誌一定轉紅；還早，但照時刻表開 SURE 倍的時間也趕不到下一個能讓的站，也轉紅
const SPEED = [27, 31];                                    // 快車多快：這兩個數字之間，每一趟抽一次
const LONG = 240, CLEAR = 120;                             // 快車多長；車尾過了停車點多遠算過完
const SHORTEST = 80;                                       // 下一個能讓的站至少要開幾秒，太近就看再下一個
const FIRST = 1.16, STEP = 0.075, WORST = 0.8, WOBBLE = 0.07;   // 留給玩家的時間是照時刻表開的幾倍：第一班、每一班少多少、最少、上下抽多少
const DWELL = 24;                                          // 中途一站停多久
const STAND = 30;                                          // 離停車點多近算停在這一站

// 車窗外畫得出旁邊有車開過的站（scripts/check_drive_passing.mjs 逐站開過）
const YARDS = {
  'tra-yilan-a': '蘇澳新 冬山 羅東 宜蘭 礁溪 頭城 龜山 大里 石城 福隆 雙溪 三貂嶺 猴硐 瑞芳 四腳亭',
  'tra-yilan-b': '四腳亭 瑞芳 猴硐 雙溪 福隆 大里 龜山 外澳 頭城 礁溪 宜蘭 二結 羅東 冬山 蘇澳新',
  'tra-mountain-a': '豐富 苗栗 銅鑼 三義 后里 豐原 潭子 太原 臺中 新烏日 成功',
  'tra-mountain-b': '成功 新烏日 烏日 臺中 太原 松竹 潭子 豐原 后里 三義 銅鑼 苗栗 豐富',
  'tra-west-north-a': '八堵 七堵 百福 五堵 汐止 浮洲 樹林 山佳 鶯歌 桃園 內壢 中壢 埔心 楊梅 富岡 新富 北湖 湖口 新豐 竹北 北新竹 新竹 香山',
  'tra-west-north-b': '香山 新竹 北新竹 竹北 新豐 湖口 北湖 新富 富岡 楊梅 埔心 平鎮 中壢 內壢 桃園 鶯歌 山佳 樹林 浮洲 汐科 汐止 七堵 八堵',
};

/** guest：lines[0].guest，號誌照它的 head 與 lock 顯示。random：給檢查腳本固定亂數用 */
export function createChase({ vehicle, run, lines, emit = () => {}, random = Math.random }) {
  const [{ track, guest }] = lines, { legs } = run, last = track.legs.length, speed = SPEED[0] + (SPEED[1] - SPEED[0]) * random();
  const at = track.stations.map((s, k) => (k < last ? track.at(k, track.legs[k].stopA ?? 0) : track.at(k - 1, track.legs[k - 1].stopB ?? track.legs[k - 1].length)));
  const names = new Set((YARDS[run.legs[0].dirId] ?? '').split(' ')), end = legs.at(-1).legIndex + 1;
  const yards = track.stations.map(({ name }, k) => ({ k, name, m: at[k] })).filter(({ k, name }) => names.has(name) && k > legs[0].legIndex && k < end);

  let head = null, held = null, more = true, passed = 0, over = false, was = null, m = 0;
  let berth = null, tight = Infinity;                      // berth：現在停在哪個能讓的站；tight：最驚險的一次，停妥時快車還有多遠

  // 照時刻表從第 a 站開到第 b 站要多久，中途每站都停
  const need = (a, b) => legs.reduce((sum, l) => (l.legIndex < a || l.legIndex >= b ? sum : sum + l.arr - l.dep + (l.legIndex > a ? DWELL : 0)), 0);
  // 快車到第 k 站之前，來不來得及開到下一個能讓的站
  function late(y) {
    const next = yards.find((x) => x.k > y.k), left = (y.m - head) / speed;
    return left < LOCK || !!next && (next.m - CLOSE - head) / speed < DWELL + SURE * need(y.k, next.k);
  }

  /** 本車從第 k 站開出去：下一班從後面多遠的地方來 */
  function send(k, me) {
    const goal = yards.find((y) => y.k > k && need(k, y.k) >= SHORTEST), spare = goal && need(k, goal.k);
    if (!goal) { head = null; more = false; return; }      // 前面沒有能讓的站了：不再來車
    const share = Math.max(WORST, FIRST - STEP * passed) + WOBBLE * (2 * random() - 1);
    head = Math.min(me - vehicle.lengthM - 1200, goal.m - speed * spare * share);
  }

  return {
    yards, speed,
    /** 給車窗頁：快車經過每一站的秒數（之後整張一起往後挪），與畫得出它從旁邊過的站 */
    book: { times: Object.fromEntries(track.stations.map(({ name }, k) => [name, at[k] / speed])), yards: yards.map((y) => y.name) },
    /** 那張時刻現在要往後挪幾秒，車才會在它真的在的地方。不在線上是 null */
    lag: (sec) => (head === null ? null : sec - head / speed),
    get passed() { return passed; },
    get metres() { return m; },
    get tight() { return tight; },
    get head() { return head; },
    /** 每格一次。回傳 { gap 後面還有多遠（沒有車是 null）、yard 下一個能讓的站、dist 離它多遠、aside 已經停好在等它過、passing 正在旁邊過 } */
    update(snap) {
      const { m: me, v, dt } = snap, tail = me - vehicle.lengthM, stood = Math.abs(v) < 0.05 && yards.find((y) => Math.abs(me - y.m) < STAND) || null;
      if (was !== null && me > was && me - was < 100) m += me - was;
      was = me;
      // 第一班、還有讓過之後的下一班，都等本車開動才來
      if (!over && more && v > 0.5 && (head === null || head - LONG > me + 200)) send(at.findLastIndex((x) => x < me + 5), me);
      const yard = yards.find((y) => y.m > me - STAND) ?? null, behind = head !== null && head < me, entering = !!yard && !stood && yard.m - me < NEARING;
      if (behind && !over) {
        if (held === null && stood && late(stood)) held = stood.k;   // 停好了才轉紅：正在進站時忽然變紅，車子會自己緊急煞住
        head += entering ? Math.min(speed * dt, Math.max(0, tail - CLOSE - head)) : speed * dt;
        if (!stood && !entering && tail - head < CLOSE) { over = true; emit('caught'); }
        if (stood && berth !== stood.k) tight = Math.min(tight, tail - head);
      } else if (head !== null && !over) head += speed * dt;
      if (stood) berth = stood.k; else if (Math.abs(v) > 0.5) berth = null;
      if (held !== null && head - LONG > at[held] + CLEAR) { held = null; passed++; emit('passed', { n: passed }); }
      Object.assign(guest, { head, lock: held, left: held === null ? 0 : Math.max(3, (at[held] + LONG + CLEAR - head) / speed) });
      return {
        gap: behind || over && head !== null ? Math.max(0, tail - head) : null, yard, dist: yard ? Math.max(0, yard.m - me) : 0,
        aside: !!stood && held !== null, passing: !!stood && head !== null && head > me - 900 && head < me + LONG + 300,
      };
    },
  };
}
