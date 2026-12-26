// 車身晃動：每格照里程、車速與加減速，算出司機的眼睛該移多少、轉多少。
//   DriveMotion.step(snap, dt, ride, calm) → { roll, yaw, pitch, x, y, z }
//       弧度與公尺。roll 往左倒、yaw 往左、pitch 抬頭為正；x 往右、y 往上、z 往後為正
//   DriveMotion.bump(strength = 1)   車頭碰到道岔時叫一次，後面每個轉向架什麼時候晃自己排
// 用到 snap 的 m v a bend limit.now，有 cant（超高，弧度）就用，沒有就照速限估。
// ride 是車種資料的 ride：{ track 哪種軌道, amp 倍數, tilt 車身傾斜幾度, rods 動輪周長 }；給數字就當台鐵乘上這個倍數。
// 軌道的起伏拿里程當種子，同一個地方每次經過都一樣，畫面更新快慢也不影響。calm 只留很小的前後傾。
(() => {
  'use strict';
  const G = 9.81, TAU = 2*Math.PI, RAD = Math.PI/180, HEAD = 1.9;   // HEAD：眼睛比側滾中心高幾公尺

  // 全部是遊戲設定，換算成加速度後對過公開的乘坐舒適度分級。
  // x、y 左右與上下（公厘），roll、pitch、yaw（度）：車速 at（公尺每秒）時的有效值　long 起伏長度的倍數　buzz 跑快時的細顫 [起伏幾公尺, 度]
  // cant 超高最多幾弧度、lack 照速限跑還差多少　bogie 轉向架中心距　base 軸距　joint 軌縫 [間隔公尺, 敲多重]　points 道岔晃多重
  const TRACK = {
    hsr: {at:80, x:2, y:1.5, roll:.035, pitch:.02, yaw:.015, long:2.2, buzz:[10, .035], cant:.125, lack:.035, bogie:17.5, base:2.5, joint:[35, .05], points:.25},
    metro: {at:19, x:3, y:2, roll:.08, pitch:.045, yaw:.045, long:1, buzz:[3, .015], cant:.105, lack:.017, bogie:14, base:2.1, joint:[75, .5], points:.8},
    agt: {at:15, x:3, y:3, roll:.1, pitch:.09, yaw:.06, long:.8, buzz:[2.5, .025], cant:.1, lack:.05, bogie:8, base:0, joint:[30, .5], points:.6},
    tram: {at:13, x:3.5, y:2.2, roll:.12, pitch:.06, yaw:.08, long:.8, buzz:[2.2, .015], cant:.02, lack:.06, bogie:10, base:1.8, joint:[18, .45], points:1},
    tra: {at:28, x:5, y:3.5, roll:.16, pitch:.075, yaw:.07, long:1, buzz:[4.5, .015], cant:.098, lack:.052, bogie:14, base:2.1, joint:[25, 1], points:1},
    narrow: {at:6.5, x:8, y:5, roll:.42, pitch:.17, yaw:.17, long:.75, buzz:[1.2, .02], cant:.05, lack:.015, bogie:7, base:1.6, joint:[10, 1.3], points:1.8},
  };
  const POINTS = [[0, 1, .5], [17, -1, 1]];   // 尖軌把車身帶過去、岔心帶回來：[車頭走過幾公尺, 往旁邊帶, 往下敲]
  const WAVES = [3.2, 4.8, 7.2, 10.8, 16.2, 24.3, 36.5];
  const BODY = {x:[.9, 71], y:[1.15, 111], roll:[.75, 11], pitch:[1.2, 51], yaw:[1, 31]};   // 自然頻率 Hz、亂數種子

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const rand = (n, seed) => {
    let h = Math.imul(n ^ Math.imul(seed, 0x9e3779b1), 0x85ebca6b);
    h = Math.imul(h ^ h >>> 13, 0xc2b2ae35);
    return ((h ^ h >>> 16) >>> 0)/2147483648 - 1;
  };
  // 整數點上是亂數，中間用三次曲線接起來
  function noise(x, seed) {
    const i = Math.floor(x), t = x - i, a = rand(i - 1, seed), b = rand(i, seed), c = rand(i + 1, seed), d = rand(i + 2, seed);
    return b + .5*t*(c - a + t*(2*a - 5*b + 4*c - d + t*(3*(b - c) + d - a)));
  }
  // 懸吊：慢的起伏照跟，接近自然頻率 f0 放大，再快就濾掉。車越快，越長的起伏落在 f0 附近，所以晃得又大又快
  function follow(f, f0) {
    const r = f/f0, q = (.55*r)**2;
    return Math.sqrt((1 + q)/((1 - r*r)**2 + q))/(1 + (f/7)**4);
  }
  // 越長的起伏越大；size 把合起來的有效值對到表上的數字（亂數曲線本身的有效值約 0.52）
  const share = (v, f0, wave) => wave**1.2*follow(v/wave, f0);
  for (const way of Object.values(TRACK)) way.size = Object.fromEntries(Object.entries(BODY).map(([k, [f0]]) => [k, way[k]/.52/Math.hypot(...WAVES.map(w => share(way.at, f0, w*way.long)))]));
  const uneven = (k, m, v) => WAVES.reduce((sum, w, i) => sum + share(v, BODY[k][0], w*way.long)*noise(m/(.4*w*way.long), BODY[k][1] + i), 0)*way.size[k];

  // 阻尼彈簧：照公式從這一格直接算到下一格，格子切多細都一樣
  function spring(hz, damp) {
    const w = TAU*hz, k = damp*w, d = Math.sqrt(w*w - k*k);
    return {
      x:0, v:0,
      go(to, dt) {
        const e = Math.exp(-k*dt), c = Math.cos(d*dt), s = Math.sin(d*dt), x = this.x - to, {v} = this;
        this.x = to + e*(x*c + (v + k*x)/d*s);
        this.v = e*(v*c - (k*v + w*w*x)/d*s);
      },
      // ago 秒前被敲了一下
      hit(push, ago) {
        const e = push*Math.exp(-k*ago), s = Math.sin(d*ago)/d;
        this.x += e*s; this.v += e*(Math.cos(d*ago) - k*s);
      },
      // ago 秒前，要去的地方挪了 by
      shift(by, ago) {
        const e = by*Math.exp(-k*ago), s = Math.sin(d*ago)/d;
        this.x += by - e*(Math.cos(d*ago) + k*s); this.v += e*w*w*s;
      },
    };
  }
  const nod = spring(1.1, .28), lean = spring(.75, .4), swing = spring(.6, .7), kick = spring(1.4, .2), knock = spring(5.5, .25);
  const last = {roll:0, yaw:0, pitch:0, x:0, y:0, z:0}, seam = {...last};
  let way = TRACK.tra, at = null, odo = 0, speed = 0, was = 0, cant = 0, shove = 0, hits = [];

  function step(snap, dt, ride = 1, calm = false) {
    const back = snap.leg?.reverse ? -1 : 1, {m = 0, v = 0, limit} = snap, a = (snap.a ?? 0)*back, bend = (snap.bend ?? 0)*back,   // 倒退開的路段駕駛室朝後，前後左右都反過來
      {track = 'tra', amp = 1, tilt = 0, rods = 0} = typeof ride === 'number' ? {amp:ride} : ride;
    const from = at ?? m, jump = Math.abs(m - from) > 40;
    way = TRACK[track]; speed = Math.abs(v); at = m;
    dt = Math.min(dt, .1);

    // 加減速：往後仰、往前傾，停住那一刻彈回來。車鉤拉緊、頂上的那一下已經在 a 裡
    nod.go((calm ? .3 : 1)*(a + was)/2, dt); was = a;
    const out = {roll:0, yaw:0, pitch:.0075*nod.x, x:0, y:0, z:.011*nod.x};
    if (calm) { hits = []; shove = 0; return out; }

    // 彎道：超高抵不掉的離心力把車身推向外側，走太慢就倒向內側。傾斜式列車自己往內倒。
    // 照速限跑，差的不會超過 lack；算出來更多就是線形資料的雜訊，彎度照比例縮
    const side = Math.sign(bend), need = ((limit?.now ?? 0)/3.6)**2*Math.abs(bend)/G, fit = Math.min(1, (way.cant + way.lack)/need);
    const rail = snap.cant ?? clamp(need*fit - way.lack, 0, way.cant);
    if (!jump) cant += (rail*side - cant)*(1 - Math.exp(-Math.abs(m - from)/25));
    const push = v*v*bend*fit/G - cant, inward = side*clamp(push*side, 0, tilt*RAD);
    lean.go(.25*(push - inward), dt); swing.go(inward, dt);

    // 道岔與軌縫：每個轉向架帶一下，每根軸敲一下
    kick.go(shove, dt); knock.go(0, dt);
    odo += speed*dt;
    hits = hits.filter(h => {
      if (h.at > odo) return true;
      const ago = Math.min(dt, (odo - h.at)/Math.max(speed, .1));
      shove += h.side; kick.shift(h.side, ago); knock.hit(h.down, ago);
    });
    const [gap, hard] = way.joint;
    if (!jump && speed > .3) for (const [off, weight] of [[2, 1], [2 + way.base, .85], [2 + way.bogie, .35], [2 + way.bogie + way.base, .3]]) {
      const k = Math.floor((m - off)/gap), over = v > 0 ? m - off - k*gap : (k + 1)*gap - m + off;
      if (k !== Math.floor((from - off)/gap)) knock.hit(-.035*hard*amp*weight*Math.min(1.4, speed/14), Math.min(dt, over/speed));
    }

    const live = amp*Math.min(1.25, (speed/way.at)**.7), rough = k => live*uneven(k, m, speed);
    const [fine, tip] = way.buzz, shiver = amp*Math.min(1.5, speed/8.3/fine)**2*tip*noise(m/(.4*fine), 91), turn = rods && TAU*m/rods, rock = rods && Math.min(1, speed/8);
    out.roll = RAD*rough('roll') + lean.x + .05*kick.x;
    out.x = rough('x')/1000 - .04*kick.x - HEAD*out.roll;
    out.roll -= swing.x;   // 傾斜的轉動中心跟眼睛差不多高，頭不會跟著移
    out.yaw = RAD*rough('yaw') + .035*kick.x + .0011*rock*Math.sin(turn);
    out.pitch += RAD*(rough('pitch') + shiver) + .9*knock.x;   // 敲的那一下畫面上看得到的是點頭
    out.y = rough('y')/1000 + .4*knock.x;
    out.z += .002*rock*Math.cos(turn);

    // 換到另一條線時里程會跳，差的那一截慢慢退掉
    for (const k in out) {
      if (jump) seam[k] = last[k] - out[k];
      out[k] += seam[k] *= Math.exp(-2*dt);
      last[k] = out[k];
    }
    return out;
  }

  function bump(strength = 1) {
    const size = strength*way.points*Math.min(1.3, speed/14), n = rand(Math.round((at ?? 0)/40), 7), side = size*Math.sign(n)*Math.sqrt(Math.abs(n));   // 往哪邊帶也看里程
    for (const [spot, swing, down] of POINTS) for (const [off, weight] of [[2, 1], [2 + way.bogie, .45]]) {
      hits.push({at:odo + spot + off, side:.1*side*swing*weight, down:-.11*size*down*weight});
      if (way.base) hits.push({at:odo + spot + off + way.base, side:0, down:-.09*size*down*weight});
    }
  }

  window.DriveMotion = {step, bump};
})();
