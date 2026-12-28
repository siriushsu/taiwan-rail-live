// 列車視角的大樓跟地景地圖用同一套款式：把 landscape-web/engine/shared/tw-towers.mjs 打包成列車視角能直接載入的一般腳本。
// 改了款式、用途提示或立面算式就要重跑：node scripts/build_ride_towers.mjs（加 --check 只比對、不寫檔）
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const root = new URL('..', import.meta.url), out = new URL('ride/runtime/modules/houses/towers.js', root)
const r = await build({
  stdin: { contents: 'export { TOWER_GLSL, towerSpec, towerMass, towerBays, towerRelief, towerAds, frontAds, crownOf, tileOrigin } from "./landscape-web/engine/shared/tw-towers.mjs"', resolveDir: fileURLToPath(root), loader: 'js' },
  bundle: true, format: 'iife', globalName: 'rideTowers', minify: true, charset: 'utf8', target: 'es2020', write: false, treeShaking: true, legalComments: 'none'
})
const text = '// scripts/build_ride_towers.mjs 產生，不要手改。資料 © OpenStreetMap 貢獻者\n' + r.outputFiles[0].text
if (process.argv.includes('--check')) {
  if (fs.readFileSync(out, 'utf8') !== text) { console.error('列車視角的大樓款式沒跟上，重跑 node scripts/build_ride_towers.mjs'); process.exit(1) }
  console.log('列車視角的大樓款式跟地圖一致')
} else { fs.writeFileSync(out, text); console.log('寫好', text.length, '字') }
