// 開列車放在軌島 App 裡：假的 App 收發訊息，跑真的 core/app.js、account.js、progress.js、audio/music.js。
// 用法：node scripts/check_drive_app.mjs   有一項不對離開碼就是 1。
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const errors = [], must = (ok, text) => { if (!ok) errors.push(text); };
const memory = (seed = {}) => { const box = new Map(Object.entries(seed)); return { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) }; };
const pause = (ms = 5) => new Promise((done) => setTimeout(done, ms));
const stop = (from, to, more) => ({ dirId: 'tra-pingxi-a', from, to, stops: true, complete: true, error: 0.1, late: 0, length: 1000, total: 85, points: 85, grade: 'jia', scores: {}, deductions: [], ...more });
const run = (m, ...stops) => [{ stops, distance: m, assist: 'easy', failed: false, total: 80, grade: 'yi', points: 80, gap: null, greet: { list: [], trains: [] } }, { vehicleId: 'dr1000', dirId: 'tra-pingxi-a' }];

// 帳號裡的那一份。App 寫之前會比對讀到的版本
const cloud = { doc: null, writes: 0, between: null, deny: false };
const said = [];
function app(message) {
  said.push(message);
  if (message.type !== 'cloud') return;
  setTimeout(() => {
    const answer = (x) => globalThis.RailDrive('reply', { call: message.call, ...x });
    if (cloud.deny) return answer({ error: 'denied' });
    if (message.op === 'get') { const seen = cloud.doc; answer({ items: seen?.items ?? null, revision: seen?.revision ?? null }); cloud.between?.(); return; }
    if ((cloud.doc?.revision ?? null) !== message.base) return answer({ stale: true, items: cloud.doc.items, revision: cloud.doc.revision });
    cloud.doc = { items: message.items, revision: message.revision }; cloud.writes++;
    answer({});
  });
}
globalThis.window = globalThis.self = globalThis.top = globalThis;
globalThis.location = { search: '?app=1&home=map&lang=en', hostname: 'railisland.tw' };
globalThis.document = { documentElement: { lang: 'en' }, addEventListener() {}, querySelectorAll: () => [] };
globalThis.addEventListener = () => {};
console.warn = () => {};
globalThis.Audio = class { addEventListener() {} };
globalThis.webkit = { messageHandlers: { railRide: { postMessage: app } } };
globalThis.RAIL_DRIVE = { account: { uid: 'a', pass: true }, music: { playing: true, title: 'Song' }, safe: [1, 2, 3, 4], progress: null };
let edges = null;
globalThis.edges = (px) => { edges = px; };
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(fileURLToPath(String(url)), 'utf8')) });

const box = memory();
Object.defineProperty(globalThis, 'localStorage', { value: box, configurable: true, writable: true });
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const { createProgress, KEY } = await load('core/progress.js');
{ const other = memory(), p = createProgress({ storage: other }); p.record(...run(500, stop('十分', '望古'))); globalThis.RAIL_DRIVE.progress = other.getItem(KEY); }   // 網頁的儲存空間被清掉，App 還留著一份
const bridge = await load('core/app.js'), { account, start, keep } = await load('core/account.js'), { status } = await load('core/unlock.js'), music = await load('audio/music.js'), { t } = await load('i18n/index.js');

must(said[0]?.type === 'loaded' && said[0].page === 'drive', '沒有先說程式跑起來了');
must(String(edges) === '1,2,3,4', '留白沒有交給外框');
const progress = createProgress({ storage: bridge.storage(KEY) });
must(progress.totals().runs === 1, 'App 留的那份紀錄沒有接回來');

start(progress);
await pause(30);
must(account.pass === true && account.user?.uid === 'a' && account.kept && !account.stuck, '通行證與帳號沒有照 App 說的');
must(status(progress).open('ct273') === true, '有通行證沒有全開');
must(cloud.doc?.items.length > 0 && cloud.writes === 1, '紀錄沒有存進帳號');

progress.record(...run(1000, stop('望古', '嶺腳')));
must(said.some((m) => m.type === 'keep' && JSON.parse(m.value).runs === 2), '開完沒有多放一份在 App');
// 讀完到寫入之間，別台先存了一份
let theirs = null;
cloud.between = () => {
  cloud.between = null;
  const p = createProgress({ storage: memory() });
  p.record(...run(700, stop('嶺腳', '平溪')));
  const all = p.link('a', cloud.doc.items);
  cloud.doc = { items: all.items, revision: 7 }; theirs = all;
};
await keep();
must(theirs && progress.totals().runs === 3 && cloud.doc.revision !== 7, `兩台同時存沒有加起來：${progress.totals().runs}`);
const writes = cloud.writes;
await keep();
must(cloud.writes === writes, '沒有新東西也寫了一次');
cloud.deny = true; progress.record(...run(100, stop('平溪', '菁桐'))); await keep();
must(account.stuck === true, '存不進去沒有說');
cloud.deny = false; await keep();
must(!account.stuck && cloud.doc && account.kept, '後來存進去了沒有改口');

globalThis.RailDrive('account', { uid: null, pass: true });
must(account.pass && !account.user && keep() === null, '沒登入的通行證：車要全開、紀錄留在這支手機');
globalThis.RailDrive('account', { uid: null, pass: false });
must(!account.pass && status(progress).open('ct273') !== true, '通行證沒了，車沒有收回');
// 車庫也是 App 自己的：開頁時給已入庫的車，沒有通行證也開得了；舊版 App 沒給就照舊
const before = status(progress).owned;
bridge.boot.garage = ['ct273', 'c321'];   // c321 開列車沒有
must(status(progress).open('ct273') === true && status(progress).open('emu3000') !== true && status(progress).owned === before + 1, 'App 車庫已入庫的車開不了，或多開了別的車');
delete bridge.boot.garage;
must(status(progress).open('ct273') !== true, '舊版 App 沒給車庫清單，卻多開了車');

// 音樂只轉達
must(music.now().on && music.now().name === 'Song', '曲名沒有照 App 的');
said.length = 0;
music.toggle(); music.next(); music.duck(400); music.duck(400); music.mute(true); music.mute(true); music.mute(false);
must(said.map((m) => m.op + (m.on ?? '')).join() === 'toggle,next,duck,mutetrue,mutefalse', `音樂轉達不對：${said.map((m) => m.op + (m.on ?? ''))}`);
must(music.now().vol === undefined, '舊版 App 沒給音量，卻以為調得動');
globalThis.RailDrive('music', { playing: true, title: 'Song', vol: 0.5 });
must(music.now().vol === 0.5, '音樂音量沒有照 App 的');
said.length = 0; music.volume(0.8);
globalThis.RailDrive('music', { playing: true, title: 'Next', vol: 0.6 });   // 還在拉滑桿時，App 回了稍早的位置
must(said.length === 1 && said[0].op === 'volume' && said[0].value === 0.8 && music.now().vol === 0.8 && music.now().name === 'Next' && !box.getItem('trainmap-music'), `調音量沒有交給 App：${JSON.stringify(said)} ${music.now().vol}`);
globalThis.RailDrive('music', { playing: false, title: '' });
must(!music.now().on, '音樂停了沒有跟著改');
// 開聖誕老人的雪橇：聖誕歌由網頁自己放，App 的音樂先停，下車接回去
box.setItem('drive.carols', '0');   // 這裡沒有真的播放器，先當作他關掉了聖誕歌
globalThis.RailDrive('music', { playing: true, title: 'Song' });
said.length = 0;
music.carols(true); music.carols(true);
must(said.map((m) => m.op).join() === 'toggle' && music.now().carols && !music.now().on, `上雪橇時 App 的音樂沒有停：${said.map((m) => m.op)}`);
globalThis.RailDrive('music', { playing: false, title: '' });
music.carols(false);
must(said.map((m) => m.op).join() === 'toggle,toggle' && !music.now().carols, `下雪橇時 App 的音樂沒有接回來：${said.map((m) => m.op)}`);
said.length = 0;
music.carols(true); music.carols(false);
must(!said.length, '本來就沒放音樂，下雪橇卻放了起來');

// 返回鍵：最後打開的先收，都沒有就離開
said.length = 0;
let log = '';
const a = bridge.onBack(() => { log += 'a'; }), b = bridge.onBack(() => { log += 'b'; b(); });
globalThis.RailDrive('back'); globalThis.RailDrive('back'); a(); globalThis.RailDrive('back');
must(log === 'ba' && said.length === 1 && said[0].type === 'back', `返回鍵順序不對：${log}`);
must(t('main.back') === 'Back to map' && t('menu.home') === 'Back to map', '離開那顆鈕沒有照從哪裡進來寫');
// 機務段是 App 自己的：開頁時給的每一張票，選單都要列得出來；舊版 App 沒給就沒有這一組
const { ownTrains } = await load('core/depot.js'), mine = { v: 1, id: 'my:aaaaaaaa', name: '綠葉號', modelId: 'emu3000', design: null, mark: 'maiden', badge: '首航' };
must((await ownTrains()).length === 0, '舊版 App 沒給自製列車，選單卻列了');
bridge.boot.trains = [mine, { ...mine, id: 'my:bbbbbbbb', modelId: 'zz999' }];
must(JSON.stringify((await ownTrains()).map((v) => [v.id, v.name[0], v.mine])) === JSON.stringify([[mine.id, mine.name, mine]]), 'App 給的自製列車沒有照樣列出來');

globalThis.RailDrive('late', 5);
let late = 0; bridge.hear('late', (v) => { late = v; });
must(late === 5, '模組載好之前說的漏掉了');

// 領點數要的登入憑證：答得出來就用，慢一點也等；答不出來、斷網是一時領不到；完全不回答的舊版 App（開頁時沒給 photo）才請人更新
const { token } = await load('core/account.js'), later = globalThis.setTimeout, line = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
globalThis.setTimeout = (f, ms, ...rest) => later(f, ms >= 1000 ? ms / 400 : ms, ...rest);
for (const [what, answer, onLine, want, photo, wait] of [['App 有給', { token: 'abc' }, true, 'abc'], ['App 說拿不到', { error: 'account' }, true, 'net'], ['舊版 App 不回答', null, true, 'app'], ['斷網又不回答', null, false, 'net'],
  ['新版 App 過 12 秒才給', { token: 'abc' }, true, 'abc', true, 12000], ['新版 App 一直沒回答', null, true, 'net', true]]) {
  Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true });
  said.length = 0; bridge.boot.photo = photo;
  const asked = token().catch((e) => (e.message === 'app' ? 'app' : 'net'));
  if (answer) { const say = () => globalThis.RailDrive('reply', { call: said.at(-1).call, ...answer }); if (wait) setTimeout(say, wait); else say(); }
  const got = await asked;
  must(said[0]?.type === 'token' && got === want, `${what}：應該是 ${want}，變成 ${got}`);
}
globalThis.setTimeout = later; if (line) Object.defineProperty(globalThis, 'navigator', line);

console.log(errors.length ? errors.map((x) => `✗ ${x}`).join('\n') : '開列車放在 App 裡的檢查通過：留白、紀錄備份、通行證、存進帳號、同時存、音樂、返回鍵、領點數的憑證都對');
process.exit(errors.length ? 1 : 0);
