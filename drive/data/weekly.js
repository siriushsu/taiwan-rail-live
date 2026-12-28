// 本週挑戰的題庫：一週一題，照這裡的順序輪。遊戲與伺服器讀同一份。
// kind 比什麼：gap 每站煞車差幾秒、far 開多遠、pass 讓過幾班。free 是自由模式的情境。
// vmax 這款車最高時速、n 停幾站、sec 表定幾秒、m 全長幾公尺，都從線路資料算出來（scripts/verify_drive_rank.mjs 會對）。
const CLEAR = [0, 0, 0], STOPS = [{ k: 'stop', m: 1 }, { k: 'noEmergency' }];
export default [
  { id: 'guishan', kind: 'gap', dir: 'tra-yilan-b', from: [11, '大里'], to: [13, '龜山'], car: 'emu500', vmax: 110, at: 8 * 3600, sky: CLEAR, goals: [{ k: 'stop', m: 2 }, { k: 'noEmergency' }], n: 2, sec: 500, m: 9289 },
  { id: 'onebar', kind: 'far', free: 'spark', dir: 'mrt-G-a', from: [0, '新店'], to: [18, '松山'], car: 'c371', vmax: 80, at: 10 * 3600, sky: CLEAR, n: 18, sec: 2015, m: 18745 },
  { id: 'fenqihu', kind: 'gap', dir: 'afr-main-1-a', from: [9, '奮起湖'], to: [11, '十字路'], car: 'dl39', vmax: 35, at: 10 * 3600, sky: [0.5, 0, 0], goals: [{ k: 'stop', m: 3 }, { k: 'noEmergency' }], n: 2, sec: 1705, m: 9581 },
  { id: 'express', kind: 'pass', free: 'chase', dir: 'tra-yilan-a', from: [0, '蘇澳'], to: [26, '八堵'], car: 'emu500', vmax: 110, at: 10 * 3600, sky: CLEAR, n: 26, sec: 6010, m: 93494 },
  { id: 'tamsui', kind: 'gap', dir: 'mrt-R-a', from: [24, '關渡'], to: [27, '淡水'], car: 'c371', vmax: 80, at: 17.2 * 3600, sky: CLEAR, goals: STOPS, n: 3, sec: 480, m: 6144 },
  { id: 'kaohsiung', kind: 'gap', dir: 'krtc-KR-b', from: [10, '左營'], to: [15, '高雄車站'], car: 'kaohsiung', vmax: 80, at: 10 * 3600, sky: CLEAR, goals: STOPS, n: 5, sec: 565, m: 5759 },
];
