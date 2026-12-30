// 捷運、輕軌、高鐵每次離站就在備下一站的場景，這裡把會讓畫面停住的三件事改掉，直接改 ride/ 底下的場景包（場景包是打包產物，沒有原始碼可重建）。
//   一、道床、隧道壁、道碴、路面與橋柱的貼圖每站都一樣：第一次畫好留著，之後各站拿同一張的複本，不重畫也不重傳。
//   二、備下一站時，每做一小段就問 pace90 要歇多久（ride/runtime/modules/motion/pace.js）；不是開車途中自動備的，照原本的讓法。
//   三、下一站前後的軌道先一節一節鋪好，換場景那一格不必再鋪。高鐵與中和新蘆線本來就會先鋪，照原本的。
// 台鐵與林鐵的包本來就有自己的做法（tileBank），不改。
// 用法：node scripts/patch_ride_depart.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，先跑 patch_ride_calm，再跑本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patch } from './patch_ride_street.mjs';

const I = '[A-Za-z_$][\\w$]*';
const WALL = new RegExp(`function (${I})\\((${I})\\)\\{return ${I}\\(1536,1536,\\(`, 'g');
const STONE = new RegExp(`function (${I})\\((${I})((?:,${I}){5})\\)\\{let ${I}=\\2==="forest"\\|\\|\\2==="tra"`, 'g');
const ROAD = new RegExp(`function (${I})\\(\\)\\{return ${I}\\(512,\\(${I},${I}\\)=>\\{let ${I}=(?:807|413),`, 'g');
const PIER = new RegExp(`function (${I})\\(\\)\\{let (${I})=document\\.createElement\\("canvas"\\);\\2\\.width=256,\\2\\.height=512;let ${I}=\\2\\.getContext\\("2d"\\),${I}=5716`, 'g');
const TUBE = new RegExp(`(${I})(\\(768,512,)(\\((?:${I},){2}${I}\\)=>\\{let ${I}=(${I})==="shield")`, 'g');
const SPEC = new RegExp(`&&(${I})\\.from\\.spec&&${I}\\((?:${I},){2}${I}\\)\\}\\)`, 'g');
const TURN = /await\(globalThis\.calm90\?\.turn\(\)\?\?/g;
const STEP = /(P\$90&&\(P\$90\.k\?\?=\[\]\)\.push\(Math\.round\(performance\.now\(\)-[A-Za-z_$][\w$]*\)\);await\()(globalThis\.calm90\?\.turn\(\)\?\?)/g;
const LAND = new RegExp(`(async function \\$?${I}\\((?:${I},){4}${I}=\\{value:0\\},${I}=!1,(${I})=\\{\\}\\)\\{(?:if\\([^;]*\\)return ${I}\\([^)]*\\);)?let ${I}=performance\\.now\\(\\);async function ${I}\\(\\)\\{await\\()(globalThis\\.calm90\\?\\.turn\\(\\)\\?\\?)`, 'g');
const NAME = new RegExp(`let (${I})=${I}\\(${I},window\\.railPhysical\\);`, 'g');
const LAY = new RegExp(`for\\(let (${I})=(${I})-\\(([\\w$.]+)\\?(\\d+):(\\d+)\\);\\1<=\\2\\+\\(\\3\\?(\\d+):(\\d+)\\)&&\\1\\*(${I})<(${I})\\.trackEnd;\\1\\+\\+\\)(${I})\\.has\\(\\1\\)\\|\\|\\10\\.set\\(\\1,(${I})\\(\\1\\*\\8\\)\\)`, 'g');
const BEGIN = new RegExp(`function (${I})\\(${I}(?:,${I})+\\)\\{globalThis\\.b90\\?\\.begin\\?\\.\\(${I},(${I})\\)`, 'g');
const READY = 'if(P$90.dead){P$90.retire();return P$90}P$90.go=';
const HELP = 'const kept$90=new Map;function same$90(k,f,...a){if(!kept$90.has(k))kept$90.set(k,f(...a));const t=kept$90.get(k);if(!t)return t;const v=t.source.version,c=t.clone();c.source.version=v;return c}';

const all = (src, re, to, what, ...want) => {
  const n = [...src.matchAll(re)].length;
  if (!want.includes(n)) throw Error(`${what}找到 ${n} 處，應該是 ${want.join(' 或 ')} 處`);
  return src.replace(re, to);
};
export function fix(src) {
  if (src.includes('tileBank') || src.includes('same$90')) return src;
  const fast = src.includes('prepareRail90'); // 高鐵：軌道先鋪、道床貼圖共用都已經有了，路面也沒有這幾張
  // 一、貼圖
  if (!fast) {
    const keep = (name, args, key) => `function ${name}(${args}){return same$90(${key},${name}$90${args && ',' + args})}function ${name}$90`;
    src = all(src, WALL, (m, f, n) => HELP + keep(f, n, `"wall/"+${n}`) + m.slice(m.indexOf('(')), '道床貼圖', 1);
    src = all(src, STONE, (m, f, n, rest) => keep(f, n + rest, `"stone/"+${n}`) + m.slice(m.indexOf('(')), '道碴貼圖', 1);
    src = all(src, ROAD, (m, f) => keep(f, '', `"${f}"`) + m.slice(m.indexOf('(')), '路面貼圖', 2, 4);
    src = all(src, PIER, (m, f) => keep(f, '', `"${f}"`) + m.slice(m.indexOf('(')), '橋柱貼圖', 1, 2);
  } else src = all(src, WALL, m => HELP + m, '道床貼圖', 1);
  const spec = [...src.matchAll(SPEC)].map(m => m[1]);
  if (spec.length > 1) throw Error(`隧道壁的站名牌找到 ${spec.length} 處，應該最多 1 處`);
  src = all(src, TUBE, (_, f, size, draw, kind) => `same$90("tube/"+${kind}${spec[0] ? `+!!${spec[0]}.from.spec` : ''},${f},${size.slice(1)}${draw}`, '隧道壁貼圖', 1);
  // 二、讓格
  src = all(src, STEP, '$1globalThis.pace90?.(P$90)??$2', '備一段的讓格', 1);
  src = all(src, LAND, '$1globalThis.pace90?.($2.next90)??$3', '蓋沿線的讓格', 1, 2);
  if (TURN.test(src)) throw Error('還有讓格的地方沒接到');
  src = all(src, NAME, '$&$1.next90=P$90;', '沿線設定', 1);
  if (fast) return src;
  // 三、軌道
  const loops = [...src.matchAll(LAY)];
  if (loops.length !== 1) throw Error(`鋪軌道找到 ${loops.length} 處，應該是 1 處`);
  const [[text, i, at, , , , , , size, , map, make]] = loops, where = loops[0].index;
  const head = src.lastIndexOf(`{let ${at}=Math.floor(`, where), first = src.slice(head + 1).match(new RegExp(`^let ${I.replaceAll('$', '\\$&')}=Math\\.floor\\((${I})/${size.replaceAll('$', '\\$&')}\\)`));
  const build = [...src.matchAll(BEGIN)];
  if (head < 0 || where - head > 400 || !first || build.length !== 1) throw Error('鋪軌道的函式對不上');
  const [, name, trip] = build[0], own = src.slice(head, where).includes('staged90') ? 'if(staged90){' + trip + '.lay90=!1;return}' : '';
  const range = text.slice(0, text.indexOf(`${map}.has(`));
  src = src.slice(0, head + 1) + `if(${trip}.lay90){${own}${first[0]};${range}if(!${map}.has(${i})){${map}.set(${i},${make}(${i}*${size}));return}${trip}.lay90=!1;return}` + src.slice(head + 1);
  const esc = name.replaceAll('$', '\\$&');
  const calls = [...src.matchAll(new RegExp(`(?:let |,)(${I})=(?:${I}\\?await ${esc}\\(${I},(${I}),${I}\\):)?${esc}\\(${I},(${I})\\)`, 'g'))];
  if (calls.length !== 1 || src.split(READY).length !== 2) throw Error('備好下一段的地方對不上');
  const [, lay, , ride] = calls[0], wait = src.match(/P\$90\?await ([\w$]+)\(\):/)[1];
  return src.replace(READY, () => `for(${ride}.lay90=!0;${ride}.lay90&&!P$90.dead;await ${wait}())${lay}(${ride}.clock(-4).s-(window.tail90?.rear?window.tail90.len:0));${ride}.lay90=!1;${READY}`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_depart.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write, fix);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exit(1);
}
