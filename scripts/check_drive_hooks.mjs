// 開列車（ride/runtime/modules/drive/）靠車包與共用模組裡的這些接點。車包重新產生、共用模組更新之後跑一次。
// 用法：node scripts/check_drive_hooks.mjs   全部都在就離開碼 0，缺一個就 1。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const RIDE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../ride');
const read = file => fs.readFileSync(path.join(RIDE, file), 'utf8');
const missing = [], kinds = {};

const EVERY = {
  '場景建好時交出行程 b90.begin(場景, 行程)': /b90\?\.begin\?\.\([\w$]+,[\w$]+\)/,
  '停站幾秒 window.dw90 由車包指定': /window\.dw90=/,
  '到站後等 dw90() 才換段': />=[\w$.]+\+window\.dw90\(\)/,
  '備好的下一段 window.N90': /window\.N90\??\.ready/,
  '播放狀態 window.core90': /window\.core90=\{/,
  'core90.t': /get t\(\)\{return/,
  'core90.trip': /get trip\(\)\{return/,
  'core90.leg': /get leg\(\)\{return/,
  'core90.changing': /get changing\(\)\{return/,
  'core90.play()': /play\([\w$]+\)\{/,
  '頭燈 tail90.light': /tail90\.light\([^)]*\)\|\|\(/,
  '會車 tail90.meet': /tail90\.meet\(/,
  '駕駛室 tail90.cab': /tail90\.cab\(/,
  '月台人群 crowd$135': /crowd\$135\?\.\(/,
  '網址寫 voice50=0 就不報站': /voice:[\w$]+\.get\("voice50"\)!=="0"/,
};
const KIND = {
  自走:{
    '時間往前時先問一次 dw90()': /Math\.min\([\w$.]+\+window\.dw90\(\),/,
    'core90.sync21()': /sync21\([\w$]+\)\{/,
    '車款登記表（drive.js 載入時換一格）': /\{c381:"mrt-R",[^}]*"?c371"?:"mrt-R_XBT"[^}]*\}/,
  },
  trip23:{
    'trip23.advance()': /window\.trip23\.advance\(/,
    'trip23.commit()': /window\.trip23\.commit\(/,
    'trip23.canSwap()': /window\.trip23\.canSwap\(\)/,
    '照 trip23.group 挑車款': /=window\.trip23\.group/,
  },
};
for (const dir of ['packs', 'all/packs', 'tra/packs']) for (const name of fs.readdirSync(path.join(RIDE, dir))) {
  if (!name.endsWith('.js')) continue;
  const text = read(`${dir}/${name}`), kind = /trip23\.advance\(/.test(text) ? 'trip23' : '自走';
  kinds[kind] = (kinds[kind] || 0) + 1;
  for (const [what, hook] of Object.entries({...EVERY, ...KIND[kind]})) if (!hook.test(text)) missing.push(`${dir}/${name.slice(0, 16)}  ${what}`);
}

// 共用模組：drive.js 用到的入口。
const SHARED = [
  ['all/runtime/trip/c15m-ride.mjs', ['advance', 'commit', 'canSwap', 'group', 'ready']],
  ['tra/runtime/trip/c15m-ride.mjs', ['advance', 'commit', 'canSwap', 'group', 'ready']],
  ['runtime/modules/screens/mm/views22.js', ['select', 'choice']],
  ...['', 'all/', 'tra/'].map(tree => [tree + 'runtime/modules/sky/ride-tw1-tw29.js', ['RideEnv', 'jump', 'snap']]),
];
for (const [file, names] of SHARED) {
  const text = read(file);
  for (const name of names) if (!new RegExp(`\\b${name}\\b`).test(text)) missing.push(`${file}  ${name}`);
}

// 軌道旁的山坡（全島）與林鐵沿線的地面都照某一版圖磚算的。圖磚換版沒有重算，對不上的那幾塊會悄悄維持壓平的樣子，跟隔壁接不起來就破洞。
const tiles = read('all/assets.js').match(/roads-\w+/)?.[0];
for (const [name, file, tool] of [['軌道旁的山坡', 'runtime/modules/ground/slopes.js', 'build_ride_slopes'], ['林鐵沿線的地面', 'all/runtime/modules/ground/hill-data.js', 'build_ride_hills']]) {
  const made = read(file).match(/roads-\w+/)?.[0];
  if (!tiles || tiles !== made) missing.push(`${name}是照 ${made} 算的，現在的圖磚是 ${tiles}：重跑 scripts/${tool}.mjs（先 slopes 再 hills）`);
}

// 水邊的路換過之後，同一塊後面的列號會往後移。林鐵那份用列號點名要拿掉的短橋，兩邊都改同一塊就會拿錯路。
const gone = Object.keys(JSON.parse(read('all/runtime/modules/ground/hill-data.js').match(/window\.hillGone = (\{.*?\});/)[1])), wet = new Set();
for (let n = 120; n < 137; n++) for (const [id, plan] of Object.entries(JSON.parse(read(`runtime/modules/rivers/river93/${n}.json`)).路 ?? {})) if (plan[1].length) wet.add(id);
if (!wet.size) missing.push('水邊的路沒有修正資料：重跑 scripts/ride-roads/wet.mjs --write');
for (const id of gone) if (wet.has(id)) missing.push(`${id}  水邊的路與林鐵的短橋都改了這一塊，列號會對不上`);

// 小河只畫在細地面圖上，種樹時要另外照 shore/ 避開。少一檔不會報錯，只是那 20 公里的樹又站回水裡。
for (let n = 120; n < 137; n++) {
  const file = `runtime/modules/rivers/shore/${n}.json`, tiles = fs.existsSync(path.join(RIDE, file)) ? Object.entries(JSON.parse(read(file))) : [];
  if (!tiles.length || tiles.some(([id, runs]) => +id.split('_N')[1] >> 4 !== n || runs.reduce((a, b) => a + b, 0) > 640 * 640)) missing.push(`${file}  沒有或不對：重跑 scripts/build_ride_shores.mjs`);
}

// 下一段少抓到一個檔案時，要丟掉那一份、隔一會再備；停住或留著它，車會永遠不動（真的斷線一次的實測見 12/28）。
for (const tree of ['all/', 'tra/']) if (!/if\(seekTo\)\{stats\.error=[\s\S]{0,400}?again=performance\.now\(\)[\s\S]{0,120}?await discard\(P\)/.test(read(tree + 'runtime/trip/c15m-ride.mjs'))) missing.push(`${tree}runtime/trip/c15m-ride.mjs  下一段沒備好時沒有重備`);
for (const tree of ['', 'all/', 'tra/']) if (!/again = performance\.now\(\)[^\n]*\n[^\n]*!window\.N90\.ready\) window\.N90 = null/.test(read(tree + 'runtime/modules/journey/line90.js'))) missing.push(`${tree}runtime/modules/journey/line90.js  下一段沒備好時沒有重備`);

// 啟動程式：沒帶 drive 就不載。帶了要在行程開始準備之後（外殼收到 ridedrive 才給得了行程）、車包之前。
const ORDER = [/trip\.install\(/, /if \(q\.has\('drive'\)\) (?:\{\s*)?await script\('[^']*modules\/drive\/drive\.js'\)/, /await boarding;/, /await \(window\.RideDrive\?\.pack \?\? script\)\('\.\.\/packs\/'/];
for (const file of ['view.js', 'all/view.js', 'tra/view.js']) {
  const text = read(file), at = (file === 'view.js' ? [ORDER[1], ORDER[3]] : ORDER).map(r => text.search(r));
  // at：從半路接手。其餘兩支本來就收 at，或由行程給起點。guestStops：借別條線的車來開，停車點與開哪幾扇門由遊戲給，只有捷運用得到
  if (!text.includes(`...(input.has('drive') ? ['drive',${file === 'tra/view.js' ? '' : file === 'all/view.js' ? "'a9Through','guestStops'," : "'guestStops',"}'unit'${file === 'view.js' ? ",'at'" : file === 'all/view.js' ? ",'forestHead'" : ''}] : [])`)) missing.push(`${file}  網址白名單沒有 drive`);
  if (at.some((x, i) => x < 0 || x < at[i - 1])) missing.push(`${file}  drive.js 沒載，或順序不對`);
}

// 報站由遊戲自己播（drive/audio/announce.js），車包的要關掉，不然兩邊一起講。關掉之後不出聲、鈴照響由 verify_ride_departure_voice.mjs 看
if (!read('runtime/modules/drive/drive.js').includes("query.set('voice50', '0')")) missing.push('drive.js  沒有關掉車包的報站');

console.log(`車包 ${Object.values(kinds).reduce((a, b) => a + b, 0)} 個（${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join('、')}），缺 ${missing.length} 個接點`);
for (const line of missing) console.log('  缺', line);
process.exit(missing.length ? 1 : 0);
