// node scripts/check_drive_next_signal.mjs
// 開列車左上那塊「前方號誌」：距離只能一路變小，變大的那一刻一定是車頭剛通過一架，而且畫面當下要說是下一架。
// 台鐵全部線路、號誌機立的位置隨起點不同的 25 種都跑一遍，再看儀表的字。
import fs from 'node:fs';
import {createTrack} from '../drive/core/track.js';
import {createBlocks, passedSignal} from '../drive/core/signals.js';
const DIR = new URL('../drive/data/track/', import.meta.url), bad = [], ids = fs.readdirSync(DIR).map(f => f.replace('.json', '')).filter(id => /^tra-/.test(id)), HOP = 4;
let passes = 0, short = Infinity;
for (const id of ids) {
  const data = JSON.parse(fs.readFileSync(new URL(`${id}.json`, DIR))), track = createTrack(data), last = data.legs.length - 1;
  for (let k = 0; k < 25; k += id === 'tra-yilan-b' || id === 'tra-yilan-a' ? 1 : 8) {
    const legs = data.legs.map((l, i) => ({dirId: id, legIndex: i, dep: 36000 + i * 300, arr: 36000 + i * 300 + 240, stops: true}));
    const blocks = createBlocks({...track, signals: track.signalsFrom(2 * k)}, [], {run: {legs}});
    let was = null, t = 36000;
    for (let m = track.at(0, 0); m < track.at(last, data.legs[last].length); m += HOP) {
      blocks.update(t += .25, m); const now = blocks.next(m);
      if (was && now && now.m !== was.m) {
        passes++; short = Math.min(short, now.m - was.m);
        if (was.m > m || was.m <= m - HOP) bad.push(`${id} 起點 ${2 * k}：還沒通過 ${was.m.toFixed(0)} 就改報 ${now.m.toFixed(0)}（車頭 ${m.toFixed(0)}）`);
      } else if (was && !now && was.m > m) bad.push(`${id}：${was.m.toFixed(0)} 那一架還沒到就不見了`);
      was = now;
    }
  }
}
console.log(`台鐵 ${ids.length} 個方向，通過 ${passes} 架次，兩架最近 ${short.toFixed(0)} 公尺`);
// 儀表：剛通過的時候要寫出來
if (!/passed\(snap\)/.test(fs.readFileSync(new URL('../drive/ui/hud.js', import.meta.url), 'utf8'))) bad.push('儀表沒有交代剛通過一架號誌，距離直接跳成下一架的');
{
  const say = passedSignal(); const at = (sec, m, sig) => say({t: sec, m, signal: {m: sig, dist: sig - m}});
  const seen = [at(0, 900, 1000), at(1, 990, 1000), at(2, 1008, 1480), at(3.5, 1035, 1480), at(9, 1130, 1480)];
  if (seen.join() !== 'false,false,true,true,false') bad.push(`通過前後的交代不對：${seen}`);
  const jump = passedSignal(); jump({t: 0, m: 900, signal: {m: 1000, dist: 100}});
  if (jump({t: 1, m: 910, signal: {m: 5200, dist: 4290}})) bad.push('沒有通過也說通過了');
}
if (bad.length) { for (const x of bad.slice(0, 20)) console.error('✗', x); process.exit(1); }
console.log('✓ 號誌距離只在通過時換下一架，畫面會說');
