#!/usr/bin/env node
// 高鐵雙孔洞口中間那根分隔柱，原本用洞外的材質，夜裡全黑；從駕駛座看過去，對向軌像插進一面暗牆。改貼洞身內襯，明暗跟洞裡一致。
// 場景包是打包產物，沒有原始碼可重建，直接改 ride/all/packs。洞口形狀與位置不變。
// 用法：node scripts/patch_ride_hsr_pier.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

// 內襯貼圖的座標沿用車包畫洞身的那一套：直牆 25～375，拱圈由右到左 1152～384。柱底往上收，貼圖照斜面的實際長寬鋪
const EDITS = [
  ['face134(q134,c134){const base134=n.length/3;i.set(c134);for(const v134 of q134){', 'face134(q134,c134,u134){const base134=n.length/3;i.set(c134);for(const v134 of q134){'],
  ['t.push(v134[3]/7.68,-134);', 't.push(v134[3]/7.68,u134?1-u134[q134.indexOf(v134)]/1536:-134);'],
  ['function pier134(batch,pair,left,right){', 'function pier134(batch,pair,left,right,lining){'],
  ["   quad(ab,x,bb,y,j===0?'#55544f':j%2?'#54524d':'#53524f')\n", "   const u=k=>side>0?1152-768*k/18:384+768*k/18,[u0,u1]=j?[u(j-1),u(j)]:[25,375]\n   lining.face134([ab,x,bb,y],j?'#e2e3e5':'#c3c1bf',[u0,u1,u0,u1])\n"],
  ["quad(point(a,...foot(left,1)),point(a,...foot(left,-1)),point(b,...foot(right,1)),point(b,...foot(right,-1)),'#42403d')", `{const turn=Math.sign(right.pier-left.pier),half=37.5*(foot(left,-1)[0]-foot(left,1)[0]),low=(p,o,side)=>{const q=point(p,...foot(o,side));q[3]-=turn*foot(o,side)[1];return q}
  lining.face134([low(a,left,1),low(a,left,-1),low(b,right,1),low(b,right,-1)],'#c3c1bf',[768+half,768-half,768+half,768-half])}`],
  ['pier134(J,f1,E1,Q1)}', 'pier134(J,f1,E1,Q1,K)}'],
];
export const fix = src => {
  for (const [from, to] of EDITS) {
    if (src.includes(to)) continue;
    if (src.split(from).length !== 2) throw Error(`不是剛好一處，先看過再改：${from.slice(0, 50)}`);
    src = src.replace(from, () => to);
  }
  return src;
};

const args = process.argv.slice(2), write = args[0] === '--write';
if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_hsr_pier.mjs [--write]'); process.exit(2); }
const { changed, total } = repack(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [['ride/all/packs', /^thsr-/]], fix, write);
console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
if (!write && changed) process.exitCode = 1;
