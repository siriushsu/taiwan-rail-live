// 停站指示這一格要說什麼：離停車點多遠、照這樣煞會停在哪、該多煞還是放鬆、停住之後差多少。
// 該做什麼都照指示牌（steps.js、prompt.js）與「會停在哪」（trip.js 的 landing）同一份判斷，這裡只挑要講的那一件，兩邊才不會說得不一樣。
const NEAR = 150;                                          // 離停車點幾公尺以內一定出來
const SOON = 8, NOW = 2;                                   // 真把手：該煞車前幾秒開始倒數、幾秒內就叫他煞，跟 prompt.js 同一套
const CLOSE = 50;                                          // 最後幾公尺放大
const STILL = 0.1, ROLL = 0.3;                             // 往回溜每秒幾公尺以上要叫他煞住，跟指示牌一樣
const CREEP = 1.5;                                        // 每秒幾公尺以下是慢慢靠過去，倒數會跳來跳去，不報
const STAY = 0.6;                                          // 該做什麼至少留幾秒，跟指示牌一樣
const MOVING = /^(good|off|run)$/;
const HANDS = { press: 'harder', ease: 'lighter', later: 'stay' };   // 真把手的說法

export const SHUT = /^(?:第[一二]分道|枋野)$/;               // 林鐵的分道和南迴線枋野只有運轉停車，不開門

export function createStopping({ assist, tolerance }) {
  const real = assist === 'real', pedals = assist === 'easy' || assist === 'own';
  let index = -1, on = false, called = false, shown = null, since = 0;

  // 該煞車的倒數，還沒輪到停這一站就是 null
  function countdown({ step, safety, input, hint, landing, v, coached }) {
    if (pedals) return !/^(ready|brake)$/.test(step?.id) ? null : Math.max(0, landing != null ? -landing / v : safety.park?.brakeIn ?? 0);
    if (real && !coached || input.brake > 0 || input.emergency || safety.targetKind !== 'stop' || hint?.to === 0) return null;
    return safety.brakeIn;
  }
  // 照現在這樣煞會停在哪：正的是過頭
  function landed({ landing, land, step }) {
    const near = Math.abs(landing) <= tolerance, word = land ?? (near ? 'good' : landing > 0 ? 'press' : /press|again|almost|passed/.test(step?.id) ? 'later' : 'ease');
    return pedals ? (/^(again|ease|helped)$/.test(step?.id) ? step.id : word === 'ease' ? 'later' : word) : HANDS[word] ?? word;
  }

  /**
   * 沒有要說的回傳 null。state 是卡片的樣子：run、wait、now、good、off（會停偏）、past、parked、near（停偏一點還開得了門）、short、over。
   * word：該做什麼；landing：會停偏幾公尺，還不知道是 null；first：剛好輪到開始煞車的那一格
   */
  function judge(snap) {
    tolerance = snap.tolerance ?? tolerance;
    const { phase, toStop, v, reach = tolerance, input, safety, red, backing, creeping } = snap, { stops, turn, reverse } = snap.leg, off = Math.abs(toStop);
    if (snap.leg.index !== index) { index = snap.leg.index; on = called = false; }
    if (!stops || !/^(running|stopped)$/.test(phase)) return null;
    if (snap.free && !input.park && !input.braked && safety.helper !== 'stop' && Math.abs(v) > STILL) return null;   // 雪橇：沒拉韁繩就是不停
    // 號誌或前車擋在停車點前面，先講那一個
    if (red && red.dist < toStop - reach && toStop > 0) return null;
    const back = !backing && v < 0 && toStop > 0, held = pedals || phase === 'stopped' || input.brake > 0;   // back：上坡沒煞住，往回溜
    const still = Math.abs(v) < STILL || back && v > -ROLL, fits = (m) => (turn ? toStop : off) <= m, wait = countdown(snap), landing = typeof snap.landing === 'number' && (turn || toStop > -tolerance) ? snap.landing : null;   // 車頭越過停車點、還在範圍裡慢慢停的那一兩秒也照樣說
    const base = { dist: toStop, behind: !!reverse !== toStop < 0, close: off <= CLOSE, hit: fits(tolerance), landing: null, word: null, wait: null, first: false };
    // 停住了
    if (still && (phase === 'stopped' || on) && toStop < NEAR) {
      const side = toStop > 0 ? 'short' : 'over';
      if (fits(tolerance) || turn && fits(reach) && held) return { ...base, state: 'parked', word: turn ? 'turn' : 'parked' };   // 分道差一點也直接換向
      return { ...base, state: fits(reach) && !turn && held ? 'near' : side, word: side };
    }
    if (back) return { ...base, state: 'past', word: 'roll' };
    if (backing || v < -STILL) return { ...base, state: 'over', word: 'back' };
    if (creeping) return { ...base, state: 'short', word: 'creep' };
    on ||= toStop < NEAR || wait !== null && wait < SOON || landing !== null || !!(input.park || input.braked);
    // 實車：提示開著只報還有幾公尺，煞多少自己抓。關掉就自己看停車標；往背後開看不到，留距離給他，跟車長用無線電報的一樣
    if (!on || real && !snap.coached && !(reverse && toStop > 0)) return null;
    if (toStop < -tolerance && !turn) return { ...base, state: 'past', word: 'past' };
    if (real) return { ...base, state: 'run' };
    if (landing !== null && snap.step?.id !== 'ready') {
      const soft = snap.hint?.word === 'soft', word = soft ? 'lighter' : landed(snap);   // 停得進去、只是快停住了要鬆一點：還是綠的
      return { ...base, landing, word, state: soft && Math.abs(landing) <= tolerance || /^(good|fine)$/.test(word) ? 'good' : /^(later|stay)$/.test(word) ? 'run' : 'off' };   // 黃的只給現在就要動手的
    }
    if (!held && fits(tolerance) && v < 1) return { ...base, state: 'now', word: 'now' };   // 慢慢靠到範圍裡了
    if (wait !== null && wait < (pedals ? Infinity : v > CREEP ? SOON : NOW)) {
      if (pedals ? snap.step.id === 'brake' : wait < NOW) {
        const first = !called && v > 2;                    // 快停住才放開煞車的那一下不算
        called = true;
        return { ...base, landing, state: 'now', word: 'now', first };
      }
      return { ...base, landing, state: 'wait', word: 'wait', wait: Math.ceil(wait) };
    }
    // 輕鬆：按過煞車，車子會自己停好
    if (assist === 'easy') return { ...base, state: 'run', word: input.park ? 'keep' : input.braked ? 'coming' : safety.helper === 'stop' ? 'helped' : null };
    return { ...base, state: 'run', word: null };
  }
  // 按一下放一下的時候，不要跟著每一下閃。輪到煞車、停住了、過頭了不等
  return (snap) => {
    const now = judge(snap);
    since += (snap.dt || 0) / Math.max(1, snap.scale || 1);
    if (now && !now.word && shown?.word === 'now' && since < STAY) return { ...now, state: 'now', word: 'now' };   // 剛煞下去，會停在哪還沒算出來
    const steady = snap.land != null && shown?.landing != null;   // 會停在哪的說法 trip.js 已經留過了，再留就跟指示牌對不上
    if (now && shown?.word && !steady && now.word !== shown.word && since < STAY && !/^(ease|again)$/.test(snap.step?.id) && MOVING.test(now.state) && MOVING.test(shown.state)) return { ...now, word: shown.word, state: shown.state, landing: now.landing ?? shown.landing };
    if (now?.word !== shown?.word) since = 0;
    return shown = now;
  };
}
