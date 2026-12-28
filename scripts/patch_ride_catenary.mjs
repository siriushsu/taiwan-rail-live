// 電車線交給 ride/runtime/modules/wayside/wayside.js 畫：場景包裡畫架線的函式多一個入口，先問那支模組，模組不在或出錯就照包裡原本的簡化桿。
// 場景包是打包產物，沒有原始碼可重建，直接改 ride/all/packs（高鐵、輕軌）與 ride/tra/packs。
// 用法：node scripts/patch_ride_catenary.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {repack} from './patch_ride_third_rail.mjs';

const I = '[A-Za-z_$][\\w$]*', one = (src, re, what) => { const hit = [...src.matchAll(re)]; if (hit.length !== 1) throw Error(`${what}找到 ${hit.length} 處，應該是 1 處`); return hit[0]; };
export const fix = src => marks(wires(src));
// 沿線標誌：不管有沒有電車線都要問一次（平溪、內灣、集集沒有電車線，高雄輕軌在站內充電）
function marks(src) {
  if (src.includes('wire1228?.signs')) return src;
  const [all, power, name, args] = one(src, new RegExp(`\\((${I})==="wire"\\|\\|\\1==="charge"\\)&&(${I})\\((\\{trip1228:[^}]*\\})\\)`, 'g'), '畫沿線標誌的地方');
  return src.replace(all, () => `globalThis.wire1228?.signs(${args});${all}`);
}
function wires(src) {
  if (src.includes('wire1228?.draw')) return src;
  const call = one(src, new RegExp(`==="wire"\\|\\|${I}==="charge"\\)&&(${I})\\(\\{pair:`, 'g'), '呼叫架線的地方'), name = call[1].replace(/\$/g, '\\$');
  const head = one(src, new RegExp(`function ${name}\\((\\{pair:${I},[^}]*\\})\\)\\{`, 'g'), '架線的函式');
  // 這一段行程：畫沿線的主函式第二個參數
  const trip = [...src.slice(0, call.index).matchAll(new RegExp(`function ${I}\\(${I},(${I}),${I}\\)\\{globalThis\\.b90\\?\\.begin\\?\\.\\(${I},\\1\\);`, 'g'))].at(-1)?.[1]; if (!trip) throw Error('找不到這一段行程的變數');
  // 三維元件的建構式，從包裡建條帶與貼圖的地方取
  const [, geometry, attribute] = one(src, new RegExp(`return null;let ${I}=new (${I});${I}\\.setAttribute\\("position",new (${I})\\(${I},3\\)\\),${I}\\.setAttribute\\("uv",new \\2\\(${I},2\\)\\),${I}\\.setAttribute\\("color"`, 'g'), '建條帶的地方');
  const mesh = one(src, new RegExp(`${I}\\.computeVertexNormals\\(\\);let (${I})=new (${I})\\(${I},${I}\\);return \\1\\.receiveShadow=!0,\\1\\.castShadow=${I},${I}\\.add\\(\\1\\),\\1\\}`, 'g'), '建網格的地方')[2];
  const textures = new Set([...src.matchAll(new RegExp(`let (${I})=new (${I})\\(${I}\\);return \\1\\.colorSpace=${I},\\1\\.anisotropy=8,\\1\\.wrapS=`, 'g'))].map(m => m[2])), [texture] = textures; if (textures.size !== 1) throw Error(`建貼圖的元件找到 ${textures.size} 種，應該是 1 種`);
  const out = src.slice(0, call.index) + call[0].replace('{pair:', `{trip1228:${trip},kit1228:[${geometry},${attribute},${mesh},${texture}],pair:`) + src.slice(call.index + call[0].length);
  return out.replace(head[0], () => `function ${call[1]}(o1228){if(o1228.power==="wire"&&globalThis.wire1228?.draw(o1228))return;let${head[1]}=o1228;`);
}
export const patch = (root, write) => repack(root, [['ride/all/packs', /^(thsr|ntdlrt|ntalrt|krtc-C-)/], ['ride/tra/packs', /^tra/]], fix, write);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write'; if (args.length > 1 || args.length && !write) { console.error('用法：node scripts/patch_ride_catenary.mjs [--write]'); process.exit(2); }
  const {changed, total} = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write); console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`); if (!write && changed) process.exitCode = 1;
}
