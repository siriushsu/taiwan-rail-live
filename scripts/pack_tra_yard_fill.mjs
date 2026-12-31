#!/usr/bin/env node
// 把 build_tra_yard_fill.mjs 的逐方向結果合成一個模組。
//   node scripts/pack_tra_yard_fill.mjs <輸出資料夾>
import fs from 'node:fs';
const dir = process.argv[2], all = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) Object.assign(all, JSON.parse(fs.readFileSync(dir + '/' + f)));
fs.writeFileSync('ride/tra/runtime/trip/yard-fill-data.mjs', `// 由 scripts/build_tra_yard_fill.mjs 產生，請勿手改。鍵＝線路/站間，值＝[圖資編號, 車擋（1 起端、2 迄端）, [[里程, 橫距, 與本線的高度差（沒寫＝同高）],…]]。
// © OpenStreetMap contributors（ODbL）
export const fill = {\n${Object.entries(all).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n};\n`);
const v = Object.values(all).flat(); console.log(Object.keys(all).length, '站間', v.length, '股', Math.round(v.reduce((n, l) => n + l[2].at(-1)[0] - l[2][0][0], 0)), 'm', fs.statSync('ride/tra/runtime/trip/yard-fill-data.mjs').size, 'B');
