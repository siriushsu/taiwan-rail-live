// 列車視角的遠山格（5120 m 見方、每 80 m 一點、半公尺為單位，gzip(Int16Array(65*65))，南往北排）。
// 車窗頁少一格就換不到下一段，車會永遠停在站外。素材庫沒收的格子由這裡補，放在 ride/ridge/，三份 assets.js 都到這裡拿。
// 沿著每一條線量「任何一段會用到的外框」，向素材庫問有沒有；沒有的用網站的地形快照算出來。改了軌道座標要重跑。
//   node scripts/build_ride_ridges.mjs           補齊並改寫三份 assets.js 裡的清單
//   node scripts/build_ride_ridges.mjs --check   只檢查，有缺就紅
import fs from 'node:fs';
import net from 'node:net';
import { gunzipSync, gzipSync } from 'node:zlib';
import { openRailDem } from './lib/local_rail_dem.mjs';

net.setDefaultAutoSelectFamilyAttemptTimeout(3000);   // 預設 250 毫秒，網路稍慢就連不上
const root = new URL('../', import.meta.url), CDN = 'https://tiles.railisland.tw/street/1/', CELL = 5120, REACH = 4760;   // 車包看 4560 公尺，多留 200
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8'), check = process.argv.includes('--check');
const SYSTEMS = [['ride/assets.js', 'ride/runtime/lines/'], ['ride/tra/assets.js', 'ride/tra/runtime/lines/'], ['ride/all/assets.js', 'ride/all/runtime/lines/']];
const LIST = /(const spare = new Set\(')([^']*)('\.split\(' '\)\))/;

function needed(dir) {
  const ids = new Set(), at = (v) => Math.floor(v / CELL);
  for (const file of fs.readdirSync(new URL(dir, root))) {
    const path = JSON.parse(/railPath ?= ?(\[\[.*?\]\])/.exec(read(dir + file))[1]);
    for (let s = -200; s <= path.at(-1)[3]; s += 200) {   // 一次載入往後 1640、往前 3200 公尺；從哪裡開始都算
      const part = path.filter((p) => p[3] >= s - 1700 && p[3] <= s + 3500);
      if (!part.length) continue;
      const E = part.map((p) => p[0]), N = part.map((p) => p[1]);
      for (let x = at(Math.min(...E) - REACH); x <= at(Math.max(...E) + REACH); x++)
        for (let y = at(Math.min(...N) - REACH); y <= at(Math.max(...N) + REACH); y++) ids.add(`F${x}_${y}`);
    }
  }
  return [...ids].sort();
}

// TWD97 二度分帶 → 經緯度
function lonLat(E, N) {
  const a = 6378137, f = 1 / 298.257222101, e = 2 * f - f * f, k = 0.9999, r = (1 - Math.sqrt(1 - e)) / (1 + Math.sqrt(1 - e));
  const mu = N / k / (a * (1 - e / 4 - 3 * e ** 2 / 64 - 5 * e ** 3 / 256));
  const p = mu + (3 * r / 2 - 27 * r ** 3 / 32) * Math.sin(2 * mu) + (21 * r ** 2 / 16 - 55 * r ** 4 / 32) * Math.sin(4 * mu) + 151 * r ** 3 / 96 * Math.sin(6 * mu) + 1097 * r ** 4 / 512 * Math.sin(8 * mu);
  const q = e / (1 - e), C = q * Math.cos(p) ** 2, T = Math.tan(p) ** 2, n = a / Math.sqrt(1 - e * Math.sin(p) ** 2), R = a * (1 - e) / (1 - e * Math.sin(p) ** 2) ** 1.5, D = (E - 250000) / k / n;
  const lat = p - n * Math.tan(p) / R * (D ** 2 / 2 - (5 + 3 * T + 10 * C - 4 * C ** 2 - 9 * q) * D ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T ** 2 - 252 * q - 3 * C ** 2) * D ** 6 / 720);
  const lon = (D - (1 + 2 * T + C) * D ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C ** 2 + 8 * q + 24 * T ** 2) * D ** 5 / 120) / Math.cos(p);
  return [121 + lon * 180 / Math.PI, lat * 180 / Math.PI];
}

const dem = openRailDem(root);
async function heights(id) {
  const [x, y] = id.slice(1).split('_').map(Number), out = new Int16Array(65 * 65);
  for (let j = 0; j < 65; j++) for (let i = 0; i < 65; i++) out[j * 65 + i] = Math.round(2 * await dem.ground(lonLat(x * CELL + i * 80, y * CELL + j * 80)));
  return out;
}

async function there(url) {
  for (let n = 0; ; n++) {
    const r = await fetch(url, { method: 'HEAD' }).catch((e) => { if (n > 4) throw e; });
    if (r?.ok || r?.status === 404) return r.ok;
    if (n > 4) throw Error(`${url} ${r?.status}`);
    await new Promise((ok) => setTimeout(ok, 1000));
  }
}

let bad = 0;
const all = new Set();
for (const [assets, lines] of SYSTEMS) {
  const code = read(assets), ids = needed(lines), folders = [...new Set(code.match(/street\/1\/[\w-]+(?=\/)/g))].map((d) => d.slice(9)).filter((d) => !d.startsWith('roads-'));
  const has = async (id) => { for (const d of folders) if (await there(`${CDN}${d}/ridge/${id}.bin`)) return true; return false; };
  const gaps = [];
  for (let i = 0; i < ids.length; i += 24) (await Promise.all(ids.slice(i, i + 24).map(has))).forEach((ok, k) => { if (!ok && ids[i + k] !== 'F45_536') gaps.push(ids[i + k]); });   // F45_536 寫在 ride/tra/assets.js 裡
  gaps.forEach((id) => all.add(id));
  const listed = LIST.exec(code)[2];
  console.log(`${assets}：會用到 ${ids.length} 格，素材庫沒有 ${gaps.length} 格`);
  if (listed === gaps.join(' ')) continue;
  if (check) { bad++; console.log('  清單不符，少', gaps.filter((id) => !listed.split(' ').includes(id)).join(' ') || '無', '多', listed.split(' ').filter((id) => id && !gaps.includes(id)).join(' ') || '無'); }
  else fs.writeFileSync(new URL(assets, root), code.replace(LIST, (_, a, b, c) => a + gaps.join(' ') + c));
}
for (const id of all) {
  const file = new URL(`ride/ridge/${id}.bin`, root), want = await heights(id);
  if (fs.existsSync(file)) { const b = gunzipSync(fs.readFileSync(file)); if (Buffer.compare(b, Buffer.from(want.buffer)) === 0) continue; }
  if (check) { bad++; console.log('  沒有或內容不對', id); continue; }
  fs.mkdirSync(new URL('ride/ridge/', root), { recursive: true });
  fs.writeFileSync(file, gzipSync(Buffer.from(want.buffer), { level: 9 }));
}
dem.close();
console.log(bad ? `✗ ${bad} 處要補，跑 node scripts/build_ride_ridges.mjs` : `✓ ${all.size} 格都在`);
process.exit(bad ? 1 : 0);
