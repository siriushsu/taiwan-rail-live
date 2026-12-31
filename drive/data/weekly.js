// 本週挑戰的題庫。遊戲與伺服器讀同一份。
// kind 比什麼：gap 每站煞車差幾秒、stop 停得多準、time 到站多準時、fast 多快開完、water 端著一杯水多快開完、far 開多遠、pass 讓過幾班。free 是自由模式的情境。
// via 中途停哪幾站，沒寫就是每站都停（自強號這類車照它平常的停法）。vmax 這款車最高時速、n 停幾站、sec 表定幾秒、m 全長幾公尺，都從線路資料算出來（scripts/verify_drive_rank.mjs 會對）。每題都試開過：scripts/check_drive_trips.mjs --weekly。
const CLEAR = [0, 0, 0], CLOUDY = [1, 0, 0], RAIN = [1, 0.6, 0], FOG = [0.7, 0, 0.9], H = 3600;
const FAR = { kind: 'far', free: 'spark', dir: 'mrt-G-a', from: [0, '新店'], to: [18, '松山'], car: 'c371', vmax: 80, at: 10 * H, sky: CLEAR, n: 18, sec: 2015, m: 18745 };
const PASS = { kind: 'pass', free: 'chase', dir: 'tra-yilan-a', from: [0, '蘇澳'], to: [26, '八堵'], car: 'emu500', vmax: 110, at: 10 * H, sky: CLEAR, n: 26, sec: 6010, m: 93494 };
/** 第一週只有一題，輕鬆難度 */
export const FIRST = { kind: 'gap', dir: 'tra-yilan-b', from: [11, '大里'], to: [13, '龜山'], car: 'emu500', vmax: 110, at: 8 * H, sky: CLEAR, goals: [{ k: 'stop', m: 2 }, { k: 'noEmergency' }], n: 2, sec: 500, m: 9289 };
/** 之後一週三題，照順序輪。同一週三題比的東西不一樣 */
export default [
  [
    { kind: 'stop', dir: 'mrt-R-a', from: [24, '關渡'], to: [27, '淡水'], car: 'c371', vmax: 80, at: 17.2 * H, sky: CLEAR, n: 3, sec: 480, m: 6144 },
    { kind: 'fast', dir: 'tra-yilan-b', from: [19, '宜蘭'], to: [22, '羅東'], via: [], car: 'emu3000', vmax: 130, at: 8 * H, sky: CLEAR, n: 1, sec: 335, m: 8870 },
    FAR,
  ],
  [
    { kind: 'time', dir: 'tra-yilan-b', from: [15, '頭城'], to: [19, '宜蘭'], via: ['礁溪'], car: 'dr3100', vmax: 110, at: 16.5 * H, sky: CLEAR, n: 2, sec: 805, m: 14640 },
    { kind: 'water', dir: 'krtc-KR-b', from: [10, '左營'], to: [13, '凹子底'], car: 'kaohsiung', vmax: 80, at: 10 * H, sky: CLEAR, n: 3, sec: 355, m: 3807 },
    PASS,
  ],
  [
    { kind: 'stop', dir: 'tra-pingxi-a', from: [2, '十分'], to: [5, '平溪'], car: 'dr1000', vmax: 110, at: 10 * H, sky: RAIN, n: 3, sec: 720, m: 4730 },
    { kind: 'fast', dir: 'mrt-BR-a', from: [12, '松山機場'], to: [15, '西湖'], car: 'val256', vmax: 70, at: 18 * H, sky: CLEAR, n: 3, sec: 455, m: 5175 },
    { kind: 'time', dir: 'tra-taitung-a', from: [5, '關山'], to: [7, '池上'], via: [], car: 'temu2000', vmax: 130, at: 9 * H, sky: CLEAR, n: 1, sec: 445, m: 12044 },
  ],
  [
    { kind: 'water', dir: 'afr-main-1-a', from: [9, '奮起湖'], to: [10, '多林'], car: 'dl39', vmax: 35, at: 10 * H, sky: [0.5, 0, 0], n: 1, sec: 905, m: 5248 },
    { kind: 'stop', dir: 'ntdlrt-VB-a', from: [6, '淡水行政中心'], to: [11, '淡水漁人碼頭'], car: 'danhai', vmax: 70, at: 17 * H, sky: CLEAR, n: 5, sec: 525, m: 3709 },
    { kind: 'fast', dir: 'tymc-A-a', from: [8, '林口站'], to: [12, '機場第二航廈站'], car: 'airportlocal', vmax: 100, at: 6.5 * H, sky: FOG, n: 4, sec: 845, m: 14461 },
  ],
  [
    { kind: 'time', dir: 'tmrt-TG-a', from: [12, '豐樂公園'], to: [15, '九德'], car: 'taichung', vmax: 75, at: 12 * H, sky: CLOUDY, n: 3, sec: 340, m: 3208 },
    { kind: 'water', dir: 'tra-jiji-a', from: [2, '濁水'], to: [4, '集集'], car: 'dr1000', vmax: 110, at: 15 * H, sky: CLEAR, n: 2, sec: 775, m: 9187 },
    { kind: 'stop', dir: 'thsr-main-a', from: [5, '苗栗'], to: [7, '彰化'], car: '700t', vmax: 300, at: 17.3 * H, sky: CLEAR, n: 2, sec: 1675, m: 89016 },
  ],
];
