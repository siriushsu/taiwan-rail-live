// 捷運地下段的洞壁改由 ride/runtime/modules/tunnel/metro.js 畫：兩端箱涵、端牆、圓洞、雙圓洞和渡線的大箱涵。
// 車包排好 128 m 的斷面後把畫筆交過去，接手的線就略過車包原本的襯砌、立柱、燈箱與路線色帶。
// 要排在 patch_ride_crossovers.mjs 之後，靠它留下的記號找位置。
// node scripts/patch_ride_bore.mjs --write   不加參數檢查，沒有補過則非零退出。
import { repack } from './patch_ride_third_rail.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const I = '[A-Za-z_$][\\w$]*';
// 遠處洞底那塊深色的面，車包只留 64 個三角形的位置，不夠就丟錯誤，整趟停在原地。新的洞壁在出地面的洞口會超過，改成不夠就換大一點的
const FULL = new RegExp(`if\\((${I})\\.length>(${I})\\.array\\.length\\)throw Error\\("(?:Y47 )?\\\\u672B\\\\u7AEF\\\\u8F2A\\\\u5ED3\\\\u8D85\\\\u51FA\\\\u5BB9\\\\u91CF"\\);`, 'g');
export function bore(src) {
  const hits = [...src.matchAll(FULL)];
  if (hits.length > 1) throw Error(`洞底 找到 ${hits.length} 處`);
  for (const [whole, got, old] of hits) {
    const [made, more] = src.matchAll(new RegExp(`(${I})\\.geometry\\.setAttribute\\("position",new (${I})\\.BufferAttribute\\(new Float32Array\\(576\\),3\\)\\)`, 'g'));
    if (!made || more) throw Error('洞底的格式改變');
    src = src.replace(whole, () => `if(${got}.length>${old}.array.length)${made[1]}.geometry.setAttribute("position",${old}=new ${made[2]}.BufferAttribute(new Float32Array(${got}.length),3));`);
  }
  if (src.includes('/*bore*/')) return src;
  const one = (re, what, from = 0) => {
    const hits = [...src.matchAll(re)].filter((m) => m.index >= from);
    if (hits.length !== 1) throw Error(`${what} 找到 ${hits.length} 處`);
    return hits[0];
  };
  const id = `(${I})`, pens = (names) => names.map((n) => `\\[${id},${id},"${n}"\\]`).join(',');
  const three = one(new RegExp(`=${I}\\(${id},${I},${I},${I},${I}\\)[,;][^;]{0,12}globalThis\\.b90\\?\\.secs`, 'g'), '三維程式庫')[1];
  const group = one(new RegExp(`${id}\\.name="section"`, 'g'), '分塊')[1];
  const flat = one(new RegExp(`\\[${pens(['slab', 'wire', 'slab', 'viaduct', 'equipment', 'rail', 'tunnel'])}\\]`, 'g'), '平面畫筆');
  const boxes = one(new RegExp(`\\[${pens(['mast', 'equipment', 'portal', 'viaduct', 'light'])}\\]`, 'g'), '方塊畫筆');
  const [side, tube, skin, box, lamp] = [flat[9], flat[13], flat[14], boxes[3], boxes[9]];
  const draw = one(new RegExp(`/\\*crossovers\\*/globalThis\\.RideCrossovers\\?\\.draw\\(${id},${id}\\);`, 'g'), '渡線記號');
  const [, trip, rows] = draw;
  let at = draw.index + draw[0].length;
  src = src.slice(0, at) + `/*bore*/globalThis.RideBore?.build(${three},${trip},${rows},${group},{tube:${tube},side:${side},box:${box},lamp:${lamp},skin:${skin}});` + src.slice(at);
  // 洞門畫完、還沒開始鋪襯砌的地方
  const arch = one(new RegExp(`if\\(!${id}\\)for\\(let (${I})=0;\\2<18;\\2\\+\\+\\)`, 'g'), '拱頂', at), gear = src.lastIndexOf('TN1.on(' + trip + ')&&TN1.hook(', arch.index);
  at = gear > 0 && arch.index - gear < 260 ? gear : arch.index;
  if (src[at - 1] !== '}') throw Error('洞門結尾的格式改變');
  src = src.slice(0, at) + `if(${rows}.bored)continue;` + src.slice(at);
  // 站外的深色襯板原本墊在圓洞後面，寬箱涵會跟它相交
  return src.replace(/function lining\(\{p,q,l,W,G\}\)\{\s*if\(/, (m) => m + 'p.bored||');
}

export const patch = (root, write) => repack(root, [['ride/packs', /^mrt-/], ['ride/all/packs', /^(krtc-K|tymc)/]], bore, write);
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_bore.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(write ? '已修改' : '未套用', changed, '共', total, '包');
  if (!write && changed) process.exitCode = 1;
}
