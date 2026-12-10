// 把 shot-station.mjs 拍的圖裁成同樣大小、排成對照表（每格底下標場景名）。
// 用法：node prototypes/xmas-outfit/sheet.mjs <輸出.png> <欄數> <圖1>=<說明1> …（圖用 tmp/xmas-outfit 底下的檔名）
import sharp from 'sharp';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),DIR = path.join(ROOT,'tmp/xmas-outfit');
const [out,colsArg,...items] = process.argv.slice(2),cols = +colsArg || 3,CW = +(process.env.CELL || 560),CH = CW,LAB = 34,PAD = 8;
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const cells = await Promise.all(items.map(async it => {const i = it.indexOf('='),f = i < 0 ? it : it.slice(0,i),cap = i < 0 ? f : it.slice(i + 1);
 const img = sharp(path.join(DIR,f)),m = await img.metadata(),top = Math.round(m.height * .14),h = Math.min(m.width,Math.round(m.height * .62));
 return {b:await img.extract({left:0,top,width:m.width,height:h}).resize({width:CW,height:CH,fit:'cover'}).png().toBuffer(),cap};}));
const rows = Math.ceil(cells.length / cols),W = PAD + cols * (CW + PAD),H = PAD + rows * (CH + LAB + PAD);
const comp = [];let svg = '';
cells.forEach((c,i) => {const x = PAD + (i % cols) * (CW + PAD),y = PAD + Math.floor(i / cols) * (CH + LAB + PAD);comp.push({input:c.b,left:x,top:y});svg += `<text x="${x + 6}" y="${y + CH + 24}" font-size="20" font-weight="600" font-family="PingFang TC, sans-serif" fill="#222">${esc(c.cap)}</text>`;});
await sharp({create:{width:W,height:H,channels:3,background:'#ffffff'}}).composite([...comp,{input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg}</svg>`),left:0,top:0}]).png().toFile(path.join(DIR,out));
console.log(path.join(DIR,out),W,H);
