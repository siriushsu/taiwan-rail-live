// 開列車的本機試玩站。用法：node scripts/drive_preview.mjs [埠]，預設 9870；HOST=<區網位址> 讓手機連進來。
// 手機在外面時，前面接一個加密的代理，再用 SITE=<https 網址> 告訴它對外的網址，圖磚就走同一個網址。
// 圖磚倉只准正式網域讀，所以由下一個埠轉手，程式與安全標頭裡的網域一起換掉。/api/ 只轉 GET。
// 今日任務的排名（/api/drive-rank）在本機算，存在記憶體，關掉就沒了。RANK_SEED=<人數> 先放一批假成績，好看畫面；
// DRIVE_RANK=on|preview|off 看三種開關，沒設就是 on。
// AHEAD=<天數>：頁面與伺服器都當成幾天之後，先看下週的題目、上週的點數。
// OWN_TILES=<資料夾>：裡面有的素材先用本機的，路徑跟圖磚倉相同，新素材上傳前用。
// ACCOUNT=1：登入換成假的，用 Google 進去的有通行證、用 Apple 進去的沒有，紀錄存在這支程式的記憶體（scripts/drive_fake_account.js）。
import {createServer} from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {openTestDb} from './d1_local.mjs';
import {driveRank} from './drive_rank.mjs';
import {HARD, cost, later, monday, seeded as dice, weeklies, topic} from '../drive/core/weekly.js';
import CREWS from '../drive/data/crews.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = process.env.HOST || '127.0.0.1', PORT = Number(process.argv[2] || 9870);
const TILES = 'https://tiles.railisland.tw', local = process.env.SITE ? process.env.SITE + '/__landscape_tiles' : `http://${HOST}:${PORT + 1}`;
const CLOSED = new Set(['app', 'docs', 'node_modules', 'schema', 'scripts']);
const TYPE = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.bin':'application/octet-stream','.geojson':'application/geo+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.mp3':'audio/mpeg','.m4a':'audio/mp4','.webmanifest':'application/manifest+json','.bin':'application/octet-stream','.pbf':'application/octet-stream','.gz':'application/octet-stream','.mp4':'video/mp4','.txt':'text/plain; charset=utf-8','.xml':'application/xml'};

// _headers：每一條規則套在符合的網址上，「! 名稱」是拿掉前面設過的。
const rules = [];
for (const line of fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n')) {
  if (line.startsWith('/')) rules.push([line.trim(), []]);
  else if (line.startsWith('  ')) rules.at(-1)?.[1].push(line.trim());
}
function headers(res, pathname) {
  for (const [at, list] of rules) {
    if (at.endsWith('*') ? !pathname.startsWith(at.slice(0, -1)) : at !== pathname) continue;
    for (const rule of list) {
      if (rule.startsWith('! ')) { res.removeHeader(rule.slice(2)); continue; }
      const cut = rule.indexOf(':');
      res.setHeader(rule.slice(0, cut), rule.slice(cut + 1).trim().replaceAll(TILES, `${TILES} ${local}`));
    }
  }
  res.setHeader('cache-control', 'no-store');
}

function send(req, res, body) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  res.setHeader('accept-ranges', 'bytes');
  if (range) {
    const from = Number(range[1]), to = Math.min(Number(range[2] || body.length - 1), body.length - 1);
    if (from > to) { res.writeHead(416).end(); return; }
    res.statusCode = 206;
    res.setHeader('content-range', `bytes ${from}-${to}/${body.length}`);
    body = body.subarray(from, to + 1);
  } else if (/gzip/.test(req.headers['accept-encoding']) && /text|json|svg/.test(res.getHeader('content-type'))) {
    res.setHeader('content-encoding', 'gzip');
    body = zlib.gzipSync(body, {level:4});
  }
  res.setHeader('content-length', body.length);
  res.end(req.method === 'HEAD' ? undefined : body);
}

// 這些檔送出時圖磚倉的網域換成本機的，「下載整條線」清單裡的雜湊也要跟著換，不然下載時會對不上
const SWAPPED = /^\/(index\.html)?$|^\/ride\/(tra\/|all\/)?(assets|explore|station-halls)\.js$|^\/drive\/audio\/announce\.js$|^\/drive-offline-sw\.js$|^\/drive\/core\/offline\.js$/;
function relist(body) {
  const list = JSON.parse(body);
  for (const f of list.files) if (SWAPPED.test(f[0])) f[1] = createHash('sha256').update(fs.readFileSync(path.join(ROOT, f[0])).toString().replaceAll(TILES, local)).digest('hex').slice(0, 16);
  return Buffer.from(JSON.stringify(list));
}

const now = () => Date.now() + (Number(process.env.AHEAD) || 0) * 86400e3, points = new Map();   // points：誰領過哪幾筆
const {db, DELAY_DB} = openTestDb(), daily = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'drive/data/daily.json'), 'utf8'));
async function rank(req, res) {
  const chunks = []; for await (const chunk of req) chunks.push(chunk);
  if (process.env.RANK_SEED) seed(Number(process.env.RANK_SEED));
  const request = new Request('http://local' + req.url, {method:req.method, body:chunks.length ? Buffer.concat(chunks) : undefined});
  const answer = await driveRank(request, {mode:process.env.DRIVE_RANK || 'on', db:DELAY_DB, book:daily, net:req.socket.remoteAddress, secret:'preview', now:now(),
    account:async () => req.headers.authorization?.match(/^Bearer fake-(.+)$/)?.[1] ?? null,
    pay:async (uid, n, board, id) => { const once = `${board}|`, ref = once + id; if (!points.has(ref) && ![...points].some(([r, u]) => u === uid && r.startsWith(once))) { points.set(ref, uid); console.log(`${uid} 領 ${n} 點`); } return points.get(ref) === uid; }});
  res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
}
// 假成績：每個人有自己的手感（每站平均差 0.1～0.6 秒），偶爾有一站漏按算 3 秒。今天、昨天、本週、上週各放一批，換題了會再放。
const seeded = new Set();
function seed(people) {
  const put = db.prepare("INSERT INTO drive_board (board, id, tag, net, wide, start_ms, score, runs) VALUES (?, ?, ?, '0000000000000000', '0000000000000000', 0, ?, 1)"), {days} = daily();
  const today = new Date(now() + 8 * 3600e3).toISOString().slice(0, 10), before = new Date(Date.parse(today) - 86400e3).toISOString().slice(0, 10), week = monday(today);
  for (const [board, task] of [[today, days[today]], [before, days[before]], ...[...weeklies(week), ...weeklies(later(week, -1))].map(({board}) => [board, topic(board)])]) {
    if (!task || seeded.has(board)) continue;
    seeded.add(board);
    const roll = dice(board);
    for (let i = 0; i < people; i++) {
      const hand = 10 + 50 * roll() ** 1.5, {kind = 'gap'} = task, far = Math.round(task.m * Math.min(1, 0.12 + 0.5 * roll()));
      let gap = 0;
      for (let k = 0; k < task.n; k++) gap += roll() < 0.03 ? 300 : Math.min(300, Math.round(hand * (0.4 + 1.2 * roll())));
      put.run(board, `seed${i}`.padEnd(22, '-'), Math.floor(roll() * CREWS.length) * 1000 + 1 + Math.floor(roll() * 999), cost(kind, {gap, marks:HARD.test(kind) ? Array.from({length:task.n}, () => [Math.round(4 + hand * 2 * roll()), kind === 'stop' ? 0 : kind === 'time' ? Math.round(150 * roll() ** 2) : Math.round(task.sec / task.n * 10 * (0.8 + 0.25 * roll()))]) : [], faults:roll() < 0.1 ? 1 : 0, spill:Math.round(120 * roll() ** 3), far, pass: kind === 'pass' ? Math.floor(far / task.m * 14) : 0}));
    }
  }
}
// 假帳號的雲端：一個人一份，帶著上次看到的版本來寫，中間有人寫過就回 409 請他重來
const cloud = new Map(), FAKE = '/__fake/account.js';
async function fake(req, res, pathname) {
  const reply = (status, body) => { res.writeHead(status, {'content-type':'application/json', 'cache-control':'no-store'}).end(JSON.stringify(body)); };
  if (pathname === FAKE) { res.setHeader('content-type', TYPE['.js']); res.setHeader('cache-control', 'no-store'); return send(req, res, fs.readFileSync(path.join(ROOT, 'scripts/drive_fake_account.js'))); }
  if (pathname === '/api/plus-status') return reply(200, {active:req.headers.authorization === 'Bearer fake-pass', environment:'production'});
  const key = pathname.slice(14), old = cloud.get(key) || {v:0, data:null};
  if (req.method === 'GET') return reply(200, old);
  const chunks = []; for await (const chunk of req) chunks.push(chunk);
  const {v, data} = JSON.parse(Buffer.concat(chunks));
  if (v !== old.v) return reply(409, {});
  cloud.set(key, {v:v + 1, data}); reply(200, {});
}
function site(req, res) {
  const url = new URL(req.url, 'http://local'), pathname = decodeURIComponent(url.pathname);
  if (pathname === '/api/drive-rank') return rank(req, res);
  if (process.env.ACCOUNT && (pathname === '/api/plus-status' || pathname.startsWith('/__fake/'))) return fake(req, res, pathname);
  if (pathname.startsWith('/api/')) return relay(req, res, 'https://railisland.tw' + url.pathname + url.search);
  // 站房模型在本機網址下改要這個路徑
  if (pathname.startsWith('/__landscape_tiles/')) return tile(req, res, url.pathname.slice(18) + url.search);
  const parts = pathname.split('/').filter(Boolean);
  let file = path.join(ROOT, pathname);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!pathname.endsWith('/')) { res.writeHead(307, {location:url.pathname + '/' + url.search}).end(); return; }
    file = path.join(file, 'index.html');
  }
  const type = TYPE[path.extname(file)];
  if (!type || CLOSED.has(parts[0]) || parts.some(p => p.startsWith('.')) || !fs.existsSync(file)) { res.writeHead(404).end('404'); return; }
  headers(res, pathname);
  res.setHeader('content-type', type);
  let body = fs.readFileSync(file);
  if (process.env.AHEAD && /^\/drive\/(index\.html)?$/.test(pathname)) body = Buffer.from(body.toString().replace('<head>', `<head><script>{const D=Date,a=${Number(process.env.AHEAD)}*864e5;Date=class extends D{constructor(...x){x.length?super(...x):super(D.now()+a)}static now(){return D.now()+a}}}</script>`));
  if (process.env.ACCOUNT && /^\/drive\/(index\.html)?$/.test(pathname)) body = Buffer.from(body.toString().replace('<head>', `<head><script src="${FAKE}"></script>`));
  send(req, res, SWAPPED.test(pathname) ? Buffer.from(body.toString().replaceAll(TILES, local)) : /^\/drive\/data\/offline\/(?!index)/.test(pathname) ? relist(body) : body);
}

// 圖磚的網址帶版本，讀過就留在記憶體，重開頁面不必再抓。
const kept = new Map(), LIMIT = 400e6;
let size = 0;
// 一次要幾十個檔時，偶爾會有連線被切斷，重抓就好。
async function pull(url, left = 3) {
  try {
    const up = await fetch(url, {signal:AbortSignal.timeout(30000)});
    return {status:up.status, type:up.headers.get('content-type') || 'application/octet-stream', body:Buffer.from(await up.arrayBuffer())};
  } catch (e) {
    if (!left) throw e;
    return pull(url, left - 1);
  }
}
async function relay(req, res, url, keep = false) {
  let hit = kept.get(url);
  if (!hit) {
    hit = await pull(url);
    if (keep && hit.status === 200 && !kept.has(url)) { // 同一個檔同時抓兩次時只算一次大小，不然久了會以為滿了、什麼都不留
      kept.set(url, hit); size += hit.body.length;
      for (const [key, old] of kept) { if (size < LIMIT) break; kept.delete(key); size -= old.body.length; }
    }
  }
  res.statusCode = hit.status;
  res.setHeader('content-type', hit.type);
  if (hit.status === 200) send(req, res, hit.body); else res.end(hit.body);
}
function tile(req, res, at = req.url) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('cache-control', 'public, max-age=31536000, immutable');
  // 還沒上傳的素材先從本機資料夾讀，沒有才去圖磚倉
  const own = process.env.OWN_TILES && path.join(process.env.OWN_TILES, path.normalize('/' + decodeURIComponent(at.split('?')[0])));
  if (own && fs.existsSync(own) && fs.statSync(own).isFile()) {
    res.setHeader('content-type', TYPE[path.extname(own)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-store');
    return send(req, res, fs.readFileSync(own));
  }
  return relay(req, res, TILES + at, true);
}

function open(port, answer) {
  createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && !(req.method === 'POST' && (req.url === '/api/drive-rank' || process.env.ACCOUNT && req.url.startsWith('/__fake/cloud/')))) { res.writeHead(405).end(); return; }
    try { await answer(req, res); }
    catch (e) { console.error(req.url, e.message); if (!res.headersSent) res.writeHead(502); res.end(); }
  }).listen(port, HOST, () => port === PORT && console.log(`試玩站 http://${HOST}:${PORT}/drive/`));
}
open(PORT, site);
open(PORT + 1, tile);
