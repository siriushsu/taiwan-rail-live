// 列車視角兩股軌道靠得近時，兩塊道床板（或兩片橋面）會疊在同一個高度，畫面上一塊一塊地閃。
// 改成先畫的那一股照舊，後畫的只畫沒被蓋到的部分；沒有疊到的地方跟原本一模一樣。隧道地面離道床板只有 1 公分、也會搶，往下放 4 公分。
// 另一件：隧道裡對向軌離本線太遠就整股不畫，但牆要再過幾公尺才收回來，看得到鋼軌從地面憑空開始。改成牆還為它開著（前後 8 公尺內）就繼續畫，軌頭藏到牆後面。
// 場景包是打包產物，沒有原始碼可重建，直接改 ride/packs、ride/tra/packs、ride/all/packs。
// 用法：node scripts/patch_ride_beds.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {repack} from './patch_ride_third_rail.mjs';

const I = '[A-Za-z_$][\\w$]*';
// 放進場景包的函式。drawn＝這一格已經畫好的股道；layers＝這一股的 [半寬, 高度（跟軌面比）]：0 道床面、1 橋面、2 高鐵軌下那條白色基座，沒有就給半寬 0。
// 回傳的 bed7(筆, 起, 迄, 高, 顏色, 貼圖起, 貼圖迄, 第幾層) 只畫沒被蓋到的部分；bed7.cut(哪一側, 第幾層)＝那一側有沒有被裁。
function beds7(drawn, pair, layers) {
  const lims = layers.map(([half, y], n) => pair.map((p, k) => {
    let lo = -half, hi = half;
    for (const o of drawn) {
      const q = o.pair[k], [w, h] = o.layers[n], r = (q.x - p.x) * p.cs - (q.z - p.z) * p.sn;
      if (!w || Math.abs(r) >= half + w || Math.abs(q.y + h - p.y - y) > .04) continue;
      if (r < 0) lo = Math.max(lo, r + w); else hi = Math.min(hi, r - w);
    }
    return lo < hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2];
  }));
  const bed7 = (pen, a, b, y, color, u, v, n = 0) => {
    const x = lims[n].map(([lo, hi]) => [a, b].map(e => Math.min(hi, Math.max(lo, e)))), t = e => u + (v - u) * (e - a) / (b - a);
    if (x.every(([c, d]) => Math.abs(d - c) < .02)) return;
    pen.span(pair, [x[0][0], y, t(x[0][0])], [x[0][1], y, t(x[0][1])], color, [...x[1], ...x[1].map(t)]);
  };
  bed7.cut = (side, n = 0) => lims[n].some(([lo, hi]) => side < 0 ? lo > .01 - layers[n][0] : hi < layers[n][0] - .01);
  drawn.push({pair, layers});
  return bed7;
}

// 隧道裡這一股該不該多畫：wide(里程)＝牆往兩側開到第幾公尺。隔壁股照常畫的時候不用；只算這一側最近的那一股；離本線 4.8 公尺以內的在牆收回來之後還露在外面，也不多畫。
const more7 = (wide, p, v) => v.type.kind === 2 && Math.abs(v.delta) > 4.8 && Math.abs(v.delta) < 9.5 && Math.abs(v.y - p.y) < .8 && !p.next.some(o => o.delta * v.delta > 0 && Math.abs(o.delta) > 1.45 && Math.abs(o.delta) < Math.abs(v.delta) - .3) && [-8, -4, 0, 4, 8].some(d => { const w = wide(p.s + d); return Math.abs((v.delta < 0 ? w.lo : w.hi) - v.delta) < 1.5; });

function edit(src, what, re, to, times = 1) {
  const n = [...src.matchAll(new RegExp(re, 'g'))].length;
  if (times ? n !== times : !n) throw Error(`${what}找到 ${n} 處，應該是 ${times || '至少 1'} 處`);
  return src.replace(new RegExp(re, 'g'), to);
}
export function fix(src) {
  if (src.includes('/*bed7*/')) return src;
  const head = src.match(new RegExp(`function (${I})\\((${I}),(${I}),${I},${I},(${I}),${I},${I}=0,${I}=0\\)\\{let\\[`));
  if (!head) throw Error('畫股道的函式找不到，先看過再改');
  const [, fn, pair, kind, far] = head;
  // 道床半寬與橋面半寬那一行：half＝半寬、forest＝林鐵、hsr＝高鐵；gravel＝碎石道床、street＝路面軌道
  const size = src.match(new RegExp(`,(${I})=(${I})\\?1\\.86:(${I})\\?1\\.31:(${I})\\?1\\.66:(${I})\\?2\\.35:2\\.05,.{0,160}?,(${I})=\\4&&\\w+===0\\|\\|${I},.{0,30}?,(${I})=\\1\\+\\(\\5\\?\\.53:\\4\\?\\.55:\\.23\\);if\\((${I})\\)\\{`));
  if (!size) throw Error('道床寬度那一行找不到，先看過再改');
  const [line, half, , forest, , hsr, street, deck, gravel] = size, cut = line.lastIndexOf('if(');
  src = src.replace(line, () => `${line.slice(0, cut)}const bed7=beds7(${far}&&${fn}.bed7||(${fn}.bed7=[]),${pair},[[${gravel}?${forest}?1.18:1.65:${street}?${half}+.18:${half},${gravel}?-.266:${street}?-.044:${hsr}?-.37:-.25],[${kind}===1?${deck}:0,-.38],[${hsr}&&!${gravel}&&!${street}?1.31:0,-.183]]);${line.slice(cut)}`);
  src = src.replace(head[0], () => `/*bed7*/${beds7.toString().replace(/\n\s*/g, '')}const more7=${more7};${head[0]}`);
  const flat = (what, y, tail) => { src = edit(src, what, `${I}\\(((?:${I}\\?${I}:)?${I}),-(${I}),${y},\\2,${y},${tail}\\)`, (m, pen, w, ...r) => `bed7(${pen},-${w},${w},${m.slice(m.indexOf(',-' + w + ',') + w.length + 3).replace(`,${w},`, ',').replace(/^([^,]+),\1,/, '$1,')}`); };
  flat('碎石道床', '-\\.266', '"#e5e2da",0,870');
  flat('路面軌道', '-\\.044', `${I}\\?"#f4fff1":"#eee8e2",0,869`);
  flat('高鐵道床板', '-\\.37', '"#adaeac",0,869');
  flat('道床板', '-\\.25', `${I}===2\\?"#aaaeb1":"#c3c2c0",0,869`);
  src = edit(src, '高鐵軌下基座', `${I}\\((${I}),-1\\.31,-\\.183,1\\.31,-\\.183,"#efede7",0,869\\)`, 'bed7($1,-1.31,1.31,-.183,"#efede7",0,869,2)');
  src = edit(src, '高鐵軌下基座側面', `${I}\\(${I},(${I})\\*1\\.31,-\\.183,\\1\\*1\\.31,-\\.39,`, (m, side) => `bed7.cut(${side},2)||${m}`);
  src = edit(src, '橋面', `${I}\\((${I}),-(${I}),-\\.38,\\2,-\\.38,"#a7a69e",1163,910\\)`, 'bed7($1,-$2,$2,-.38,"#a7a69e",1163,910,1)');
  src = edit(src, '路面軌道的收邊', `${I}\\((${I}),(${I})\\*(${I}),-\\.012,\\2\\*\\(\\3\\+\\.18\\),-\\.012,"#d0d1ce",911,1013\\)`, 'bed7($1,$2*$3,$2*($3+.18),-.012,"#d0d1ce",911,1013)');
  // 被裁掉的那一側不用再畫側面，不然矮矮一道立在隔壁的道床上
  for (const [what, call] of [
    ['碎石肩', `${I}\\(${I},(${I})\\*${I},-\\.266,\\1\\*\\(${I}\\+\\.59\\),-\\.67,`],
    ['收邊內側', `${I}\\(${I},(${I})\\*${I},-\\.012,\\1\\*${I},-\\.054,`],
    ['收邊外側', `${I}\\(${I},(${I})\\*\\(${I}\\+\\.18\\),-\\.012,\\1\\*\\(${I}\\+\\.18\\),-\\.105,`],
    ['橋上道床板側面', `${I}\\(${I},(${I})\\*${I},${I}\\?-\\.37:-\\.25,\\1\\*${I},-\\.395,`],
    ['隧道道床板側面', `${I}\\(${I},(${I})\\*${I},${I}\\?-\\.67:${I}\\?-\\.105:${I}\\?-\\.37:-\\.25,\\1\\*${I},-\\.74,`],
    ['道床板斜坡', `${I}\\(${I},(${I})\\*${I},${I}\\?-\\.37:-\\.25,\\1\\*${I},${I},"#928c83",`],
  ]) src = edit(src, what, call, (m, side) => `bed7.cut(${side})||${m}`);
  // 隧道地面（高鐵、林鐵的地面本來就比道床高，不動）
  const low = `(${hsr}||${forest}?-.26:-.3)`;
  src = edit(src, '隧道地面', `(${I}\\(${I},${I}\\*${I}),-\\.26,(${I}),-\\.26,"#545655"\\)`, `$1,${low},$2,${low},"#545655")`);
  src = edit(src, '隧道地面側面', `(${I}\\(${I},${I}\\*${I}),-\\.26,(${I}\\*${I}),-\\.74,"#494c4b"\\)`, `$1,${low},$2,-.74,"#494c4b")`);
  // 地面放低後露出來的道床板側面，顏色跟地面一樣，不然遠看是一條淺黃細線
  src = edit(src, '隧道道床板側面的顏色', '-\\.74,"#66655e"', '-.74,"#494c4b"');
  src = edit(src, '隧道走道側面', `(${I}\\(${I},${I}-\\.56\\*${I}),-\\.26,(${I}-\\.56\\*${I},\\.29,"#575960"\\))`, `$1,${low},$2`);
  const wide = src.match(new RegExp(`,(${I})=(${I}|\\(${I}\\|\\|${I}\\.style\\.shared138\\))\\?(${I})\\((${I})\\.s\\):(${I}),(${I})=\\2\\?\\3\\((${I})\\.s\\):\\5,`));
  if (!wide) throw Error('隧道牆往兩側開多寬的那一行找不到，先看過再改');
  // 同一條軌換資料編號的地方認不出是同一條，會空一格：隧道裡位置接得上就當同一條
  src = edit(src, '隧道裡的鄰股', `(let (${I})=(?:(?!;).)*?(${I})\\.next\\.find\\((?:(?!;).)*?;if\\()!\\2(\\|\\|(?:(?!continue;).)*?\\((${I})===2\\|\\|(${I})\\.type\\.kind===2\\)&&\\(!(${I})\\|\\|\\6!==${I}\\)&&)(!\\(\\5===2&&${I}\\(\\6,(${I}),(${I})\\.y\\)\\)\\))continue;`,
    (m, a, next, q, b, k, v, drawn, c, at, p) => `${a}!(${next}??=${k}===2?${q}.next.find(o=>Math.abs(o.delta-${v}.delta)<.3):void 0)${b}!(!${drawn}&&${k}===2&&!${at}&&${wide[2]}&&more7(${wide[3]},${p},${v}))&&${c}continue;`);
  // 畫面的筆：第二刀的橫距可以跟第一刀不同（原本就有），貼圖位置也要能跟著不同
  const span = `(span\\((${I}),${I},${I},${I}="#ffffff",(${I})\\)\\{.{0,260}?for\\(let (${I})=0;.{0,200}?\\.push\\((${I})/7\\.68,1-\\()(${I})(\\|\\|0\\)/1536,\\5/7\\.68,1-\\()(${I})(\\|\\|0\\)/1536\\))`;
  return edit(src, '畫面的筆', span, (m, a, list, c, i, s, u, b, v, z) => `${a}(${i}?${c}?.[2]:void 0)??(${u}||0)${b.slice(3)}(${i}?${c}?.[3]:void 0)??(${v}||0)${z.slice(3)}`, 0);
}

export const patch = (root, write) => repack(root, [['ride/packs', /./], ['ride/tra/packs', /./], ['ride/all/packs', /./]], fix, write);
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write'; if (args.length > 1 || args.length && !write) { console.error('用法：node scripts/patch_ride_beds.mjs [--write]'); process.exit(2); }
  const {changed, total} = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write); console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`); if (!write && changed) process.exitCode = 1;
}
