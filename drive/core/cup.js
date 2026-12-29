// 放在駕駛台上的一杯水。一直忽加忽減，水越晃越大就潑出來；彎道太快也會。全部是遊戲設定。
const G = 9.81;
const SOFT = 0.6;                  // 加速度先平滑幾秒，車鉤那種細碎的抖不算
const CALM = 5;                    // 晃動幾秒會自己慢下來
const ROOM = 1.2;                  // 晃動累積（加速度變化量 m/s²）超過多少就潑
const RATE = 0.06;                 // 每超過 1，每秒灑掉幾成
const RIM = 0.09, CANT = 0.3;      // 彎道：離心力沒被超高抵掉的那幾成，超過幾 G 就潑
const SWING = 5, DAMP = 0.2;       // 水面畫面用的晃動角頻率與阻尼比
const HELD = 3;                    // 車子介入後幾秒內的變化不算
const STEP = 0.05;

/** from：中斷前 save() 存下來的 */
export function createCup(from) {
  let { level = 1, soft = 0, stir = 0, x = 0, vx = 0, held = 0 } = from ?? {};
  return {
    save: () => ({ level, soft, stir, x, vx, held }),
    /** 回傳 { level 剩幾成 0 到 1, tilt 水面前後傾斜，往後為正 } */
    update(snap, dt = snap.dt ?? 0) {
      const v = Math.abs(snap.v || 0), a = snap.a || 0, across = Math.abs(CANT * v * v * (snap.bend || 0) / G);
      // 超速時車子自己收放動力與煞車，不算在玩家頭上
      held = snap.safety?.cut || snap.safety?.helper === 'overspeed' ? HELD : Math.max(0, held - dt);
      // 快轉時 dt 很大，切小步算
      for (let left = Math.min(dt, 1); left > 1e-6; left -= STEP) {
        const h = Math.min(STEP, left), turn = (a - soft) * Math.min(1, h / SOFT);
        soft += turn;
        stir = stir * Math.exp(-h / CALM) + (v > 1 && !held ? Math.abs(turn) : 0);   // 快停住那一下也不算
        level = Math.max(0, level - (Math.max(0, stir - ROOM) * RATE + Math.max(0, across - RIM)) * h);
        vx += (SWING * SWING * (a / G - x) - 2 * DAMP * SWING * vx) * h;
        x += vx * h;
      }
      return { level, tilt: x };
    },
  };
}
