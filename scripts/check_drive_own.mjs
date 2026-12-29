// 開列車選單的自製列車：從機務段存檔讀出來的對不對。不開瀏覽器，用假的存檔跑真的 core/depot.js。
// 用法：node scripts/check_drive_own.mjs   有一項不對離開碼就是 1。
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { vehicleOf } from '../drive/core/consist.js';
import { byId } from '../drive/data/vehicles.js';

const ROOT = new URL('../', import.meta.url), errors = [], must = (ok, text) => { if (!ok) errors.push(text); };
const box = new Map(), put = (k, v) => box.set(k, JSON.stringify(v));
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
globalThis.location = new URL('https://railisland.tw/drive/?lang=zh-TW');
const real = globalThis.fetch;
globalThis.fetch = async (url) => (String(url).startsWith('file:') ? { ok: true, json: async () => JSON.parse(fs.readFileSync(fileURLToPath(url), 'utf8')) } : real(url));
const load = (f) => import(pathToFileURL(fileURLToPath(new URL(f, ROOT))).href);
const { ownTrains } = await load('drive/core/depot.js'), { lineStatus } = await load('drive/data/vehicles.js'), { pack, tidy, modelFor } = await load('rail-3d/train-spec.js'), { STARTS } = await load('my-train-designer.js');

// 沒有存檔的人：不載那兩支程式
must((await ownTrains()).length === 0 && !globalThis.MyTrainYard, '沒有自製列車的人也載了機務段的程式');

const look = { mark: null, plate: null }, park = (name, modelId, more) => ({ name, modelId, firstDay: null, hand: {}, earned: {}, look, ...more }), of = (n) => tidy(structuredClone(STARTS[n].d));
const item = (id, slot, design, p) => ({ id, u: 1, slot, design, park: p }), body = (n) => ({ ...pack(of(n)), no: 'E1021' });
const items = [
  item('my:aaaaaaaa', 3, body(1), park('海岸線號', modelFor(of(1)))),
  item('my:bbbbbbbb', 0, null, park('', 'dl39')),
  item('my:cccccccc', 1, { paint: { body: '#1F6F5C' }, pattern: 2, coach: null, count: null, no: '', bare: false }, null),    // 排了班的，名字與車款在車隊那邊
  item('my:dddddddd', 2, null, park('還不認得的', 'zz999')),
];
const trains = [{ id: 'my:cccccccc', name: '綠葉號', modelId: 'emu3000', look: { mark: 'maiden' } }, { id: 'my:eeeeeeee', name: '舊名單', modelId: 'zz999', look }];
put('trainmap-my-yard-v1:uid:me', { v: 1, items, gone: [] }); put('trainmap-my-fleet-v1:uid:me', { v: 1, trains });
put('trainmap-my-yard-v1:uid:other', { v: 1, items: [item('my:ffffffff', 0, null, park('別人的', 'emu500'))], gone: [] });

must((await ownTrains()).length === 0, '沒登入的人讀到了帳號裡的車');
box.set('trainmap-account-uid', 'me');
const before = JSON.stringify([...box]), list = await ownTrains(), [plain, painted, own] = list;
must(JSON.stringify([...box]) === before, '只是列出來，卻改到了存檔');
must(list.map((v) => v.id).join() === 'my:bbbbbbbb,my:cccccccc,my:aaaaaaaa', `應該照股道排、不認得的車款不列：${list.map((v) => v.id)}`);
must(plain?.mine.modelId === 'dl39' && plain.name[0].length > 0 && lineStatus(plain, 'afr-main-1-a') && !lineStatus(plain, 'tra-yilan-a'), '沒取名字的車要寫車款的名字，能開的路線照底款');
must(painted?.name[0] === '綠葉號' && painted.mine.design.pattern === 2 && painted.mine.mark === 'maiden' && painted.mine.badge === '首航', '排了班的車：名字、塗裝、頭牌要一起帶');
must(vehicleOf(painted.mine).name[0] === '綠葉號' && vehicleOf(plain.mine).name[1] === byId('dl39').name[1], '開起來的行車卡片與分享圖要寫取的名字，沒取的留車款的四語名字');
must(own?.own && own.mine.design.body?.nose && own.name[0] === '海岸線號' && own.cars > 0 && lineStatus(own, 'tra-yilan-a'), '自己設計的車體沒有帶到');
must(list.every((v) => v.consist === null), '自製列車有自己的編組，出發頁不該再列原廠編組');

// 只有共用那份、沒登入
box.clear(); put('trainmap-my-yard-v1', { v: 1, items: [items[0]], gone: [] });
must((await ownTrains()).map((v) => v.name[0]).join() === '海岸線號', '沒登入時讀共用那份');

console.log(errors.length ? errors.map((x) => `✗ ${x}`).join('\n') : '選單的自製列車檢查通過：帳號分區、股道順序、名字、塗裝、頭牌、能開的路線都對，不改存檔');
process.exit(errors.length ? 1 : 0);
