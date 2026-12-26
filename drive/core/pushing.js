// 車子往看不到的那一頭開的時候，車長在最前面用無線電報的話：這一段怎麼開、離停車還有多遠、前面有平交道、紅燈或別的車。
// 只報路況，要按什麼還是指示牌說。
const FAR = [300, 200, 100, 50];                          // 離停車幾公尺時報
const HERE = 1.5;                                         // 剩這麼多就報到了
const ROAD = 250;                                         // 平交道在幾公尺前報

/** length：車頭到列車最前面幾公尺。回傳每格呼叫的函式：這一刻要報的 { key, n }，沒有是 null */
export function createPushing(length) {
  let leg = -1, told = false, done = false, left = null, road = false, block = '';
  return (snap) => {
    const { index, reverse, stops } = snap.leg, { toStop, v, red } = snap;
    if (index !== leg) { leg = index; told = done = road = false; block = ''; left = null; }
    if (!reverse || snap.backing || snap.phase !== 'running') return null;
    left ??= FAR.filter((d) => d < toStop - 20);           // 起步就比這近的不報
    if (!told) { if (v < 0.4) return null; told = true; return { key: 'push.start' }; }

    const stuck = red ? (red.why === 'train' ? 'train' : 'red') : '';
    if (stuck !== block) { block = stuck; if (stuck) return { key: `push.${stuck}` }; }
    const gate = snap.crossing === null ? null : snap.crossing - length, near = gate > 0 && gate < ROAD;
    if (near !== road) { road = near; if (near) return { key: 'push.crossing' }; }

    if (!stops) return null;
    if (toStop <= HERE) { if (done || v < 0.1) return null; done = true; return { key: 'push.stop', stop: true }; }
    let n = 0;
    while (left.length && toStop <= left[0]) n = left.shift();
    return n && !block ? { key: 'push.near', n } : null;    // 紅燈前就不報下一站的距離，免得以為可以一路開過去
  };
}
