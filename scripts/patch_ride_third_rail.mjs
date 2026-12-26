// 列車視角的第三軌在岔道處要斷開：原本每一條軌的第三軌都一路畫到底，兩條軌靠攏時，第三軌的護蓋會橫過另一條軌的鋼軌，看起來像兩道牆交叉擋在路上。
// 改成第三軌那一側 CLEAR 公尺內有別條軌就不畫（正常雙軌中心距 4 公尺以上，不受影響）。
// 場景包是打包產物，沒有原始碼可重建，直接改 ride/packs 與 ride/all/packs 裡有第三軌的線。
// 用法：node scripts/patch_ride_third_rail.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const CLEAR = 2.9, I = '[A-Za-z_$][\\w$]*';
const RAIL = new RegExp(`if\\((${I})==="third"&&!(${I})\\)\\{let (${I})=(${I}),(${I})=1\\.325\\*\\3[;,]`, 'g');
export function fix(src) {
  if (src.includes('/*gap3*/')) return src;
  const hit = [...src.matchAll(RAIL)]; if (hit.length !== 1) throw Error(`第三軌找到 ${hit.length} 處，應該是 1 處`);
  const at = hit[0].index, [, power, rubber, , side] = hit[0], before = src.slice(Math.max(0, at - 12000), at);
  // 這一格的斷面清單（每 2 公尺一刀，各刀的 next 是旁邊所有的軌）
  const secs = [...before.matchAll(new RegExp(`(${I})=\\[\\];for\\(let (${I})=${I};\\2<=${I};\\2\\+=2\\)`, 'g'))].at(-1)?.[1];
  // 畫一段軌的函式：第一個參數是這條軌前後兩刀
  const pair = [...before.matchAll(new RegExp(`function ${I}\\((${I}),[^)]*\\)\\{\\s*let ?\\[(${I}),(${I})\\]=\\1[,;]`, 'g'))].at(-1)?.[2];
  if (!secs || !pair) throw Error('斷面或軌道的變數找不到，先看過再改');
  const near = `!/*gap3*/((s,d)=>[{delta:0},...(s?.next||[])].some(o=>(o.delta-d)*${side}>.12&&(o.delta-d)*${side}<${CLEAR}&&Math.abs((o.y??s.y)-${pair}.y)<1))(${secs}.find(v=>v.s===${pair}.s),${pair}.delta||0)`;
  return src.slice(0, at) + hit[0][0].replace(`!${rubber})`, `!${rubber}&&${near})`) + src.slice(at + hit[0][0].length);
}

const sha = s => createHash('sha256').update(s).digest('hex');
// 逐包改內容；ride/all 的檔名是內容的雜湊，改了要換檔名，routes.js 跟著換。groups＝[資料夾, 線路]
export function repack(root, groups, fix, write) {
  let changed = 0, total = 0;
  for (const [dir, want] of groups) {
    const base = path.join(root, dir), renamed = [], routes = path.join(base, '../routes.js'); let text = fs.readFileSync(routes, 'utf8');
    const used = f => [...text.matchAll(new RegExp(f.slice(0, -3), 'g'))].map(m => text.slice(Math.max(0, m.index - 160), m.index).match(/[a-z]+-[A-Za-z0-9_-]+/g)?.at(-1) || '');
    for (const f of fs.readdirSync(base).filter(f => f.endsWith('.js')).sort()) {
      const hashed = /^[0-9a-f]{64}\.js$/.test(f); if (!(hashed ? used(f).some(id => want.test(id)) : want.test(f.slice(0, -3)))) continue;
      total++; const file = path.join(base, f), src = fs.readFileSync(file, 'utf8'); let out; try { out = fix(src); } catch (e) { throw Error(`${dir}/${f}：${e.message}`); }
      if (hashed && sha(src) + '.js' !== f) throw Error(`${dir}/${f} 檔名跟內容對不上，先不要改`);
      if (out === src) continue; changed++; const g = hashed ? sha(out) + '.js' : f; if (hashed) renamed.push([f.slice(0, -3), g.slice(0, -3)]);
      if (write) { fs.writeFileSync(path.join(base, g), out); if (g !== f) fs.unlinkSync(file); }
    }
    for (const [a, b] of renamed) { if (!text.includes(a)) throw Error(`${dir} 的 routes.js 找不到 ${a}`); text = text.replaceAll(a, b); }
    if (write && renamed.length) fs.writeFileSync(routes, text);
  }
  return {changed, total};
}
export const patch = (root, write) => repack(root, [['ride/packs', /^mrt-(?!BR\b)/], ['ride/all/packs', /^(tmrt|tymc|krtc-K|sanying)/]], fix, write);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write'; if (args.length > 1 || args.length && !write) { console.error('用法：node scripts/patch_ride_third_rail.mjs [--write]'); process.exit(2); }
  const {changed, total} = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write); console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`); if (!write && changed) process.exitCode = 1;
}
