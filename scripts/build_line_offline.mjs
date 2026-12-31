// 「下載整條線」的檔案清單。
//   node scripts/build_line_offline.mjs                     每條線的清單照現在的檔重算雜湊與大小。改了網站的檔、出貨前要跑
//   node scripts/build_line_offline.mjs <線> <車> <錄到的網址.json…>   先從實際開過的紀錄重做那條線的清單。紀錄是 [[網址, 類型], …]，
//       沿線的圖有兩種大小，錄到一種就把另一種也收進來
//   node scripts/build_line_offline.mjs --add <路徑…>       check_drive_offline.mjs 說漏了哪些，就補哪些
//   node scripts/build_line_offline.mjs --check             只比對，跟現在的檔對不上就失敗（出貨會跑）
// 產出 drive/data/offline/<線>.json { v, cars, files: [[代號, 雜湊, 傳輸位元組, 只給哪邊]] } 與 index.json。代號：圖磚是 T 加路徑，本站的檔就是路徑。
// 只給哪邊：沿線的圖 p 手機和平板、d 電腦，其他檔都要，不寫。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'drive/data/offline'), TILES = 'https://tiles.railisland.tw';
const hash = body => createHash('sha256').update(body).digest('hex').slice(0, 16), SKIP = /^\/(api|__|drive\/data\/offline)/;
const known = new Map();                                   // 圖磚的網址帶版本，同一個網址內容不變，算過就沿用
function keyOf(url) {
  const u = new URL(url), own = /^\/__landscape_tiles(\/.*)/.exec(u.pathname)?.[1];
  if (own || u.origin === TILES || /^\/(street\/1|rail-follow)\//.test(u.pathname)) return `T${own ?? u.pathname}${u.search}`;
  if (!/^(127\.0\.0\.1|localhost|railisland\.tw)$/.test(u.hostname)) return null;
  const at = decodeURIComponent(u.pathname).replace(/\/index\.html$/, '/');
  return SKIP.test(at) ? null : at;
}
async function weigh(key) {
  if (known.has(key)) return known.get(key);
  let body;
  if (key[0] === 'T') {
    const res = await fetch(TILES + key.slice(1), {signal:AbortSignal.timeout(60000)});
    if (!res.ok) throw new Error(`${key} ${res.status}`);
    body = Buffer.from(await res.arrayBuffer());
  } else body = fs.readFileSync(path.join(ROOT, key.endsWith('/') ? key + 'index.html' : key));
  const text = /\.(m?js|json|css|html|svg)(\?|$)|\/$/.test(key), row = [hash(body), text ? zlib.gzipSync(body, {level:6}).length : body.length];
  known.set(key, row);
  return row;
}
// 程式一開頭就引用的檔一定要跟著，少一個整頁都開不起來。用到才載的不在這裡，靠 check_drive_offline.mjs 抓
function follow(wanted) {
  const queue = [...wanted.keys()];
  for (const key of queue) {
    if (!/^\/.*\.m?js$/.test(key) || key.includes('/packs/')) continue;
    for (const [, name] of fs.readFileSync(path.join(ROOT, key), 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s+)['"](\.[^'"?]+)['"]/g)) {
      const to = path.posix.join(path.posix.dirname(key), name);
      if (!wanted.has(to) && fs.existsSync(path.join(ROOT, to))) { wanted.set(to, ''); queue.push(to); }
    }
  }
}
async function build(id, cars, wanted) {
  // 照著開一趟錄不到的：只有軌島 App 裡才會讀的字、到站後按「下車」的交班
  for (const key of ['/drive/i18n/app.js', '/ride/runtime/modules/drive/relief.js']) wanted.set(key, '');
  for (const key of wanted.keys()) if (key[0] !== 'T' && !fs.existsSync(path.join(ROOT, key))) wanted.delete(key);   // 改版後拿掉的檔
  follow(wanted);
  const keys = [...wanted.keys()].sort(), files = new Array(keys.length);
  let next = 0;
  await Promise.all(Array.from({length:16}, async () => { for (let i; (i = next++) < keys.length;) { const only = wanted.get(keys[i]); files[i] = [keys[i], ...await weigh(keys[i]), ...(only ? [only] : [])]; } }));
  const v = hash(JSON.stringify([cars, files])).slice(0, 10), sum = skip => files.reduce((n, f) => n + (f[3] === skip ? 0 : f[2]), 0);
  save(`${id}.json`, JSON.stringify({v, cars, files}).replaceAll('],[', '],\n['));
  console.log(`${id}  ${files.length} 檔  手機 ${(sum('d') / 1e6).toFixed(1)} MB、電腦 ${(sum('p') / 1e6).toFixed(1)} MB  版本 ${v}`);
  return {v, cars, small:sum('d'), full:sum('p')};
}

fs.mkdirSync(OUT, {recursive:true});
const args = process.argv.slice(2), check = args[0] === '--check', more = args[0] === '--add' ? args.slice(1) : [], index = {};
const [id, car, ...records] = args[0]?.startsWith('--') ? [] : args;
let stale = false;
function save(name, text) {
  const file = path.join(OUT, name);
  if (check) stale ||= !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text; else fs.writeFileSync(file, text);
}
for (const name of fs.readdirSync(OUT).filter(n => n.endsWith('.json') && n !== 'index.json')) {
  const old = JSON.parse(fs.readFileSync(path.join(OUT, name), 'utf8')), line = name.slice(0, -5);
  for (const [key, sha, bytes] of old.files) if (key[0] === 'T') known.set(key, [sha, bytes]);
  if (line !== id) index[line] = await build(line, old.cars, new Map([...old.files.map(f => [f[0], f[3] ?? '']), ...more.map(key => [key, ''])]));
}
if (id) {
  if (!records.length) throw new Error('要給車款和錄到的網址檔');
  const wanted = new Map();
  for (const file of records) for (const [url] of JSON.parse(fs.readFileSync(file, 'utf8'))) {
    const key = keyOf(url), [, big, lite] = /^(T.*\/img\/.*?)(-L)?\.webp$/.exec(key) ?? [];
    if (big) { wanted.set(`${big}.webp`, 'd'); wanted.set(`${big}-L.webp`, 'p'); } else if (key) wanted.set(key, '');
  }
  index[id] = await build(id, [car], wanted);
}
save('index.json', JSON.stringify(index));
if (stale) { console.error('下載清單跟現在的檔對不上，玩家會下載失敗。重算：node scripts/build_line_offline.mjs'); process.exit(1); }
