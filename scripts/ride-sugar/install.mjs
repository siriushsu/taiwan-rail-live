// 把糖鐵的路線資料放進列車視角。用法：node scripts/ride-sugar/install.mjs <工作夾>（line.mjs 與曲線程式產出的那個）
// 改五個共用檔（routes.js、catalog.js、assets.js、曲線與房屋的索引），其餘每條路線自己一份。可以重複跑；合併時共用檔取對方的，再跑一次。
import fs from 'node:fs';
import path from 'node:path';
import { LINES } from './line.mjs';
import { FRONTS, SHARED_FRONTS, NEAR_FRONTS } from '../patch_ride_sugar.mjs';
const from = process.argv[2], all = path.join(import.meta.dirname, '../../ride/all'), run = path.join(all, 'runtime');
const ids = Object.keys(LINES).flatMap(id => [id+'-a', id+'-b']);
const read = f => fs.readFileSync(f, 'utf8');
// 「變數=資料;」格式的檔案：只換資料，前後照舊
function edit(file, change) {
  const text = read(file), at = text.search(/=\s*[[{]/)+1, end = text.trimEnd().replace(/;$/, '').length;
  const data = JSON.parse(text.slice(at, end)), next = change(data) ?? data;
  fs.writeFileSync(file, text.slice(0, at)+(text[at] === ' ' ? ' ' : '')+JSON.stringify(next)+text.slice(end));
}
edit(path.join(all, 'routes.js'), d => {
  for (const id of ids) {
    const base = 'afr-zhaoping-a';
    d.routes[id] = { ...d.routes[base], preload:[...d.routes[base].preload.map(f => f.replace(base, id)), 'modules/stations/sugar.js'] };
    d.settings[id] = { ...d.settings[base], date90:'2027-01-02' };
  }
});
const rows = JSON.parse(read(path.join(from, 'catalog.js')).replace(/^window\.catalog=/, '').replace(/;\s*$/, ''));
edit(path.join(run, 'catalog.js'), d => [...d.filter(r => !ids.includes(r.id)), ...rows]);
const index = JSON.parse(read(path.join(from, 'curve/data/js/index.js')).replace(/^window\.curve90Index=/, '').replace(/;\s*$/, ''));
edit(path.join(run, 'modules/curves/data/js/index.js'), d => { Object.assign(d, index); });
for (const id of ids) {
  for (const [a, b] of [['lines', 'lines'], ['physical', 'physical'], ['curve/data/js', 'modules/curves/data/js'], ['houses', 'modules/houses/data/r'], ['book', 'book']]) {
    const f = path.join(from, a, id+'.js');
    if (fs.existsSync(f)) fs.copyFileSync(f, path.join(run, b, id+'.js')); else console.warn('還沒有', a+'/'+id+'.js');
  }
}
// 沿線建物用途檔的下載位置
const assets = path.join(all, 'assets.js'), set = (name, change) => (text) => text.replace(new RegExp(`(const ${name} = )(\\{.*\\})(;)`), (_, a, b, c) => { const d = JSON.parse(b); change(d); return a+JSON.stringify(d)+c; });
fs.writeFileSync(assets, [
  set('families', d => { for (const id of Object.keys(LINES)) d[id] = 'sugar'; }),
  set('facades', d => { const at = f => `street/1/all-d93a15f49d5c922c/front/${f}.bin`; d.sugar = Object.fromEntries([...Object.keys(FRONTS).map(id => [id, at(id)]), ...Object.keys(SHARED_FRONTS).map(id => [id, at(id+'-tsc')]),
  ...NEAR_FRONTS.map(id => [id, `street/1/tra-e3326c8534094550/front/${id}.bin`])]); }),
].reduce((text, f) => f(text), read(assets)));
console.log('放進', ids.join('、'));
