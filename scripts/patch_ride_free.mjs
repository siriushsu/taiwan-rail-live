// 列車視角蓋地面、橋梁、房子用的建構器，交出網格之後把手上的原始陣列放掉，直接改 ride/ 底下的場景包（場景包是打包產物，沒有原始碼可重建）。
// 建構器會被場景裡的函式一路拿著，原本每一塊地都多留一份沒有人再讀的座標，手機記憶體不夠時整頁會一頓一頓。畫面不變。
// 用法：node scripts/patch_ride_free.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patch } from './patch_ride_street.mjs';

const I = '[A-Za-z_$][\\w$]*';
const KIT = new RegExp(`(class\\{constructor\\(\\)\\{this\\.p=\\[\\],this\\.c=\\[\\],this\\.i=\\[\\],this\\.uv=\\[\\]\\}(?:(?!class\\{).)*?\\badd\\((${I}),${I},${I}=""\\)\\{if\\(!this\\.i\\.length\\)return;(?:(?!class\\{).)*?,(${I})\\.receiveShadow=!0,\\2\\.add\\(\\3\\))\\}\\}`, 'g');
// 圓山大飯店也是同一種情形：材質的函式一路拿著建模型用的四串數字
const HOTEL = new RegExp(`(let (${I})=\\[\\],(${I})=\\[\\],(${I})=\\[\\],(${I})=\\[\\],${I}=new Map,[^\\n]*?\\.setIndex\\(\\5\\))(;let ${I}=new ${I}\\(\\{vertexColors:!0,side:${I},toneMapped:!1\\}\\);${I}\\.onBeforeCompile=${I}=>\\{${I}\\.uniforms\\.dusk=)`);
export function fix(src) {
  const want = src.split('{constructor(){this.p=[],this.c=[],this.i=[],this.uv=[]}').length - 1;
  let n = 0;
  const out = src.replace(KIT, (_, body) => (n++, `${body},this.p=[],this.c=[],this.i=[],this.uv=[],this.yards=null}}`));
  const done = src.split('this.uv=[],this.yards=null}}').length - 1;
  if (!want || n + done !== want) throw Error(`建構器 ${want} 個，改到 ${n + done} 個，應該相同`);
  if (!src.includes('attribute vec3 nightTint; uniform float dusk;') || /=null;let [^;]*toneMapped:!1\}\);[^;]{0,60}\.uniforms\.dusk=/.test(out)) return out;
  if (!HOTEL.test(out)) throw Error('圓山大飯店對不上');
  return out.replace(HOTEL, (_, body, a, b, c, d, rest) => `${body},${a}=${b}=${c}=${d}=null${rest}`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_free.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write, fix);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exit(1);
}
