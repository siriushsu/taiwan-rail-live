// 輕鬆與上手的兩顆踏板。前進：按住加速，放開就滑行。煞車：快到站時按住，車會照剛好停在停車點的力道煞；其他時候就是一般的煞車。
// 上手（snap.assist 是 own）：按住煞車一律是一般的煞車，放開就鬆，停在哪看玩家；力道由 safety.js 照車速與坡度算。
const RISE = 1.8, FALL = 0.35, SQUEEZE = 1.4;              // 出力加滿、放掉、煞車加到一般力道各幾秒
const STEAM = 0.7;                                         // 蒸汽機車踩到底只開七成：全開輪子一直空轉，上坡反而更慢
export const FIRM = 0.55;                                  // 不是停站時，按住煞車最多用幾成
export const HOLD_S = 0.6;                                 // 上手：煞車踩到底要幾秒
const WINDOW = 8;                                          // 離該按的時候還有幾秒以內，就當成要停這一站
const BRUSH = 0.5;                                         // 提早按、還沒到時候就放開：按不到幾秒的當作手滑
export const JUST = 0.8;                                   // 早晚幾秒以內算剛剛好：停車差在容許的四分之一以內，分數不扣
const SLIP = 0.3, EDGE = 0.8;                              // 早或晚一秒，停車差容許範圍的幾成；最多差幾成

export function createPedals({ kind } = {}) {
  const full = kind === 'steam' ? STEAM : 1;
  let power = 0, brake = 0, aim = null, first = null, since = 0;       // first：按下去那一刻早晚幾秒，還沒確定算不算數；since：按了幾秒
  return {
    /** held：{ go, brake }，有沒有按著。cue：停站的煞車按下去那一刻早（負）或晚（正）幾秒，確定算數的那一格才給；braked：這一站算過了 */
    step(dt, held, snap) {
      const near = snap?.safety?.park, own = snap?.assist === 'own';
      let cue = null;
      // 停好了，或又開快了，下一次按下去重新算早晚。剛停住、門還沒開之前不算：坡上會往後溜一點，手還按著
      if (near ? near.brakeIn > WINDOW : snap?.phase !== 'stopped') aim = first = null;
      else if (near && held.brake && aim === null) {
        first = -near.brakeIn; since = 0;
        aim = Math.max(-EDGE, Math.min(EDGE, first * SLIP)) * (snap.tolerance ?? 2);
      }
      if (first !== null) {
        // 最後 JUST 秒內點一下就放開也算，不然一直連點反而會準；更早放開的當作手滑
        if (held.brake ? since >= Math.min(BRUSH, -first) : first >= -JUST) { cue = first; first = null; }
        else if (!held.brake) aim = first = null;
        since += dt;
      }
      const stopping = held.brake && aim !== null && !own;
      power = held.go && !held.brake ? Math.min(full, power + dt / RISE) : Math.max(0, power - dt / FALL);
      brake = held.brake && !stopping ? Math.min(FIRM, brake + dt * FIRM / (own ? HOLD_S : SQUEEZE)) : Math.max(stopping ? 0.05 : 0, brake - dt * FIRM / FALL);
      return { power, brake, park: stopping, aim: aim ?? 0, braked: aim !== null && first === null && !own, cue };
    },
    reset() { power = brake = 0; aim = first = null; },
  };
}
