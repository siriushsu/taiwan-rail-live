// 與 patch_ride_beds、patch_ride_third_rail 相同，對車窗的已封裝程式重放變更。
// 渡線使用原有每 2 m 的軌頂、扣件、道床和隧道繪製器，兩種模式和遠近分塊共用。
// node scripts/patch_ride_crossovers.mjs --write   不加參數檢查，沒有補過則非零退出。
import { repack } from './patch_ride_third_rail.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const I = '[A-Za-z_$][\\w$]*';
// 隧道變寬後，連續的護欄跟著襯牆，原本獨立立柱、支架、燈箱卻還在正線旁。
// 沿用同一個左右偏移，避免它們立在斜軌上。連續護欄已由 span 移動，勿移兩次。
function wallProps(src) {
  if (src.includes('/*boreProps*/')) return src;
  const re = /\(\{a(?::(\w+))?,props:\w+,lamp:\w+,angle:\w+,s:\w+,r:(\w+),j:(\w+),wall:\w+,bar:\w+,low:\w+\}\)\{let (\w+=)/g;
  const hits = [...src.matchAll(re)];
  if (hits.length !== 1) throw Error('隧道壁掛件找到 ' + hits.length + ' 處');
  const [head, p = 'a', r, side, decl] = hits[0], start = hits[0].index + head.length;
  const box = src.indexOf(p + '.s%16===0&&', start), end = src.indexOf('}', box);
  const tail = src.slice(box, end);
  if (!src.startsWith(r + '-' + side + '*.235', start) || box < start || end - start > 800 ||
      tail.split(',' + r + '-').length !== 4) throw Error('隧道支架與燈箱格式改變');
  const shift = '/*boreProps*/__wall30=(' + r + '+(' + p + '.bore30?.[' + side + '<0?"lo":"hi"]??0))';
  return src.slice(0, start - decl.length) + shift + ',' + decl + '__wall30' + src.slice(start + r.length, box)
    + tail.replaceAll(',' + r + '-', ',__wall30-') + src.slice(end);
}

export function crossings(src) {
  // 環狀線原來在景安出站就上下分層，到了中和端剪式渡線兩股已差 7.7 m。
  // 讓整座渡線同高，過兩端岔尖才在中和站前爬升、轉為上下疊。
  if (src.includes('function stackedY(')) {
    src = src.replace('(s-4800)/620', '(s-5526)/420').replace('(s-5460)/355', '(s-5544)/320');
    if (!src.includes('(s-5526)/420') || !src.includes('(s-5544)/320')) throw Error('環狀線立體交會區段有變更');
  }
  if (src.includes('/*crossovers*/')) return wallProps(src);
  const trip = src.match(/globalThis\.b90\?\.secs\?\.\(\w+,\w+,([\w$]+)\)/)?.[1];
  if (!trip) throw Error('車包沒有站間切片');
  const one = (re, build, what) => {
    const matches = [...src.matchAll(re)].filter(m => m.index > src.indexOf("globalThis.b90?.secs?."));
    if (matches.length !== 1) throw Error(what + ' 找到 ' + matches.length + ' 處');
    const m = matches[0];
    src = src.slice(0, m.index) + build(...m) + src.slice(m.index + m[0].length);
  };
  // 只改畫軌道時使用的斷面，本車位置、鄰車選線和站台判讀各有自己的取樣。
  one(new RegExp('(' + I + ')\\.push\\(' + I + '\\)\\}(/\\*bed7\\*/)', 'g'),
      (hit, sections, anchor) => hit.replace(anchor, '/*crossovers*/globalThis.RideCrossovers?.draw(' + trip + ',' + sections + ');' + anchor), '軌頂斷面');
  // 只有同一條已配對的線才能越過裁切門檻，維持原來的長跳和異層檢查。
  one(new RegExp('Math.abs\\((' + I + ')\\.delta\\)<1\\.45\\|\\|Math.abs\\((' + I + ')\\.delta\\)<1\\.45','g'),
      (m, a, b) => '!(' + a + '.link30&&' + b + '.path===' + a + '.path)&&(' + m + ')', '岔尖');
  one(new RegExp('\\((' + I + ')===2\\|\\|(' + I + ')\\.type.kind===2\\)&&\\(!','g'),
      (m, kind, p) => '!' + p + '.link30&&' + m, '同層鄰軌');
  // 洞內的渡線區，兩面襯牆跟著共同斷面的外緣。各包的斷面名稱不同。
  one(new RegExp('(=\\{lo:0,hi:0,shift:0,extra:0\\},' + I + '=)([^,]*?\\((' + I + ')\\.s\\):' + I + ')(,' + I + '=)([^,]*?\\((' + I + ')\\.s\\):' + I + ')(?=,)','g'),
      (m, begin, first, a, sep, last, b) => begin + a + '.bore30||(' + first + ')' + sep + b + '.bore30||(' + last + ')', '隧道');
  return wallProps(src);
}

export const patch = (root, write) => repack(root, [
  ['ride/packs', /^mrt-/], ['ride/all/packs', /^(tmrt|tymc|krtc|ntdlrt|ntalrt|sanying)-/],
], crossings, write);
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes('--write');
  const {changed, total} = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(write ? '已修改' : '未套用', changed, '共', total, '包');
  if (!write && changed) process.exitCode = 1;
}
