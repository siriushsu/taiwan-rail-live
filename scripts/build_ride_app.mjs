// App 車窗頁（ride/app/）沒有主頁程式，站間行駛曲線等純計算從 index.html 原樣抽出，兩邊才不會各寫一份。
// node scripts/build_ride_app.mjs          重產 ride/app/map-math.js
// node scripts/build_ride_app.mjs --check  只比對，不同就非零退出
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
if (args.some(a => a !== '--check')) { console.error('不認得的參數：' + args.join(' ')); process.exit(2); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'ride/app/map-math.js');
const FUNCTIONS = ['haversineKm', 'freqTrainTime', 'runBetween', 'buildProfile', 'metroProfileFor', 'profTimeToProg',
  'klrtBoardRoute', 'klrtTripDirection', 'nextStopInfo'];
const CONSTANTS = ['TRTC_BOARD_PERF'];

const lines = fs.readFileSync(path.join(root, 'index.html'), 'utf8').split('\n');
function only(test, name) {
  const hits = lines.flatMap((l, i) => test(l) ? [i] : []);
  if (hits.length !== 1) throw Error(`index.html 裡「${name}」應該剛好一個，找到 ${hits.length} 個`);
  return hits[0];
}
function take(name) {
  const a = only(l => l.startsWith(`function ${name}(`), name);
  let b = a;
  while (!/^\}/.test(lines[b]) && !(b === a && /\}\s*(\/\/.*)?$/.test(lines[b]) && lines[b].split('{').length === lines[b].split('}').length)) b++;
  return lines.slice(a, b + 1).join('\n');
}
const text = ['// 由 scripts/build_ride_app.mjs 從 index.html 抽出，不要手改。',
  ...CONSTANTS.map(n => lines[only(l => l.startsWith(`const ${n} = `), n)]), ...FUNCTIONS.map(take)].join('\n') + '\n';
if (args.length) {
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== text) {
    console.error('ride/app/map-math.js 跟 index.html 不同，請跑 node scripts/build_ride_app.mjs'); process.exit(1);
  }
  console.log(`ride/app/map-math.js 與 index.html 相同（${FUNCTIONS.length} 支函式）`);
} else { fs.writeFileSync(out, text); console.log(`寫入 ride/app/map-math.js（${FUNCTIONS.length} 支函式，${text.length} 字元）`); }
