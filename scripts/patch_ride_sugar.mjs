// 列車視角的場景包認得糖鐵：路線代號 tsc- 走林鐵那一套（762 公釐軌距、窄軌道床、平面車站），車站、車廂各自有表。
// 場景包是打包產物，沒有原始碼可重建，直接改沼平線、祝山線那一包（糖鐵共用）。
// 用法：node scripts/patch_ride_sugar.mjs [--write]   不加 --write 只檢查：還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，先跑 scripts/ride-sugar/install.mjs，再跑本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

// 站序跟 catalog.js 相同。side：從哪一側上下車，順著行進方向右 1、左 -1。h：腳踩的地方比軌面高多少；d：那塊地的邊到軌道中心；w：寬，1.5 以下不排候車的人
// 車站長什麼樣子寫在 ride/all/runtime/modules/stations/sugar.js
const XIHU = { name:'溪湖', code:'XH1', en:'Xihu', h:-.03, d:1.18, w:4.2, layout:'side' }, CAOPU = { name:'草埔', code:'XH2', en:'Caopu', h:-.3, d:1.18, w:1.5, layout:'side', back:20, front:20 };
export const STATIONS = {
  'tsc-xihu-a': [{ ...XIHU, side:1, back:40, front:34 }, { ...CAOPU, side:1 }],
  'tsc-xihu-b': [{ ...CAOPU, side:-1 }, { ...XIHU, side:-1, back:34, front:40 }],
};
// 沿線的地景格（1280 公尺見方，編號同地圖），離軌道 1.1 公里內的都要列；車包只載名單上的
export const TILES = 'E152_N2068 E152_N2069 E152_N2070 E153_N2067 E153_N2068 E153_N2069 E153_N2070 E153_N2071 E154_N2068 E154_N2069 E154_N2070 E154_N2071 E155_N2069 E155_N2070'.split(' ');
// 近景的街景格（352 公尺見方）：田區、巷道、路邊的樹與人車
export const PLOTS = 'd-299_-352 d-299_-353 d-299_-354 d-300_-352 d-300_-353 d-300_-354 d-300_-355 d-301_-353 d-301_-354 d-301_-355 d-301_-356 d-301_-357 d-302_-354 d-302_-355 d-302_-356 d-302_-357'.split(' ');
// 沿線建物用途檔的大小（位元組），跟 scripts/ride-sugar/fronts.mjs 印出來的要一樣
export const FRONTS = { E153_N2068:176, E153_N2069:668, E153_N2070:820, E154_N2069:373, E154_N2070:838 };
export const UNITS = { 'tsc-xihu':'alishan-dl' };

const list = o => JSON.stringify(o).slice(1, -1);
function once(src, what, find, to) {
  const n = src.split(find).length-1;
  if (n !== 1) throw Error(`${what}找到 ${n} 處，應該是 1 處`);
  return src.replace(find, () => to);
}
export function fix(src) {
  if (src.includes('/*tsc*/')) return src;
  src = once(src, '路線型別', 'e.startsWith("afr-")?"forest":"tra"', '/*tsc*//^(afr|tsc)-/.test(e)?"forest":"tra"');
  src = once(src, '型別名稱', 'forest:"\\u6797\\u9435"}[', 'forest:e.startsWith("tsc-")?"\\u7CD6\\u9435":"\\u6797\\u9435"}[');
  src = once(src, '代表車種', '"afr-main-1":"alishan-dl",', `"afr-main-1":"alishan-dl",${list(UNITS)},`);
  src = once(src, '車站表', '"afr-zhaoping-a":[{name:', `${list(STATIONS)},"afr-zhaoping-a":[{name:`);
  src = once(src, '地景格名單', '=["E235_N2166","E235_N2167",', `=[${list(TILES)},"E235_N2166","E235_N2167",`);
  src = once(src, '立柱離軌道多遠', 'l.id.startsWith("afr-")?1.54:2.28', '/^(afr|tsc)-/.test(l.id)?1.54:2.28');
  src = once(src, '街景格', '{"tra-west-north-a/0":["d', `{${list({ 'tsc-xihu-a/0':PLOTS, 'tsc-xihu-b/0':PLOTS })},"tra-west-north-a/0":["d`);
  src = once(src, '建物用途', '={E253_N2172:1919,', `={${list(FRONTS)},E253_N2172:1919,`);
  src = once(src, '蓋車站', 'if(x)w=(function({trip:C,put:Q,', 'if(t.id.startsWith("tsc-"))window.sugarStation({put:L,solid:P,light:T,sheet:oA,lit:m=>new w2({map:m}),flat:m=>new V2({map:m}),trip:t,end:e,spec:d,near:[u[_-1]?.name,u[_+1]?.name],info:D});else if(x)w=(function({trip:C,put:Q,');
  src = once(src, '客室鏡頭離車頭多遠', '&&/^afr-(zhushan|zhaoping)-/.test(n.id))?29:32)', '&&/^afr-(zhushan|zhaoping)-/.test(n.id))?29:n.id.startsWith("tsc-")?16:32)');
  src = once(src, '英文站名', '\\u6CBC\\u5E73:"Zhaoping"}};', '\\u6CBC\\u5E73:"Zhaoping"},tsc:{\\u6EAA\\u6E56:"Xihu",\\u8349\\u57D4:"Caopu"}};');
  src = once(src, '駕駛室說明', 'n.startsWith("afr-")?"\\u6A5F', '/^(afr|tsc)-/.test(n)?"\\u6A5F');
  return src;
}
export const patch = (root, write) => repack(root, [['ride/all/packs', /^afr-zhaoping-/]], fix, write);
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || args.length && !write) { console.error('用法：node scripts/patch_ride_sugar.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exitCode = 1;
}
