// 大樓用途與外觀提示：把 OpenStreetMap 上標了用途（辦公、旅館、百貨）或顏色的高樓，加上車站周邊照照片核對過的幾十棟，
// 整理成 landscape-web/engine/shared/tw-tower-hints.mjs。地景地圖載入圖磚時照位置對回建物（落在輪廓裡就算）。
// 用法：node scripts/build_tower_hints.mjs <osm.json> [<osm.json>…]   檔案是 Overpass 的 elements 陣列（要有 center 與 tags）
import fs from 'node:fs'
import { toTM2 } from '../landscape-web/engine/proj/tm2.mjs'
import { STATION_TOWERS } from './tower-hints-stations.mjs'

const files = process.argv.slice(2)
if (!files.length) { console.error('要給 OSM 檔'); process.exit(2) }
const NAMED = { gray: '#9a9a96', grey: '#9a9a96', white: '#dcdad4', black: '#3c3c3c', brown: '#8a6a55', beige: '#d3c7ad', red: '#a8574a', blue: '#5d7fa0', green: '#6d8a78', yellow: '#cdb679', pink: '#cfaea4', silver: '#b4b8ba', tan: '#bfa988', maroon: '#7a4a44', orange: '#b9774f' }
const hexOf = v => { const s = String(v || '').trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(s) ? s : /^#[0-9a-f]{3}$/.test(s) ? '#' + [...s.slice(1)].map(c => c + c).join('') : NAMED[s] || null }
// 標籤上的顏色多半是隨手填的鮮豔色，往建材的灰米色靠一半；藍綠再壓到玻璃與鋁板會有的程度，紅磚色留多一點
const calm = h => {
  const c = [1, 3, 5].map((i, k) => parseInt(h.slice(i, i + 2), 16) * .5 + [181, 174, 163][k] * .5)
  const hi = Math.max(...c), lo = Math.min(...c), cap = c[0] === hi ? 76 : 44, m = (hi + lo) / 2, f = Math.min(1, cap / (hi - lo || 1))
  return '#' + c.map(v => Math.round(m + (v - m) * f).toString(16).padStart(2, '0')).join('')
}
const levels = t => parseFloat(t['building:levels']) || (parseFloat(t.height || t['building:height']) || 0) / 3.4
const use = t => {
  const b = t.building
  if (b === 'department_store' || b === 'mall' || b === 'retail' || /^(mall|department_store|supermarket)$/.test(t.shop || '')) return 11
  if (b === 'hotel' || t.tourism === 'hotel') return -2
  if (b === 'office' || b === 'commercial' || t.office) return -1
  return 0
}
const seen = new Set(), out = {}, count = { 用途: 0, 顏色: 0, 照片: 0 }
const put = (lat, lon, row) => {
  const q = toTM2(lon, lat), X = q[0] ?? q.x, Y = q[1] ?? q.y, i = Math.floor(X / 1280), j = Math.floor(Y / 1280)
  ;(out[`E${i}_N${j}`] ??= []).push([Math.round(X - i * 1280), Math.round(Y - j * 1280), ...row])
}
const station = new Map(STATION_TOWERS.map(s => [s.id, s]))
for (const f of files) for (const e of JSON.parse(fs.readFileSync(f, 'utf8'))) {
  const c = e.center || e, t = e.tags || {}, key = e.type + e.id
  if (seen.has(key) || c.lat == null) continue
  seen.add(key)
  const s = station.get(e.id)
  if (s) { put(s.at?.[1] ?? c.lat, s.at?.[0] ?? c.lon, [s.st, s.wall || 0, s.crown ?? 0, ...(s.round ? [s.round] : [])]); count.照片++; station.delete(e.id); continue }
  if (levels(t) < 6) continue
  const u = use(t), h = hexOf(t['building:colour'] || t['building:color'])
  if (!u && !h) continue
  // 高樓標成藍綠色，指的是玻璃，不是整面漆成那樣
  const k = h && calm(h), glass = k && u !== 11 && levels(t) >= 9 && Math.max(parseInt(k.slice(3, 5), 16), parseInt(k.slice(5, 7), 16)) - parseInt(k.slice(1, 3), 16) > 16
  put(c.lat, c.lon, k ? [glass ? 6 : u, k] : [u]); count[u ? '用途' : '顏色']++
}
for (const l of Object.values(out)) l.sort((a, b) => a[0] - b[0] || a[1] - b[1])
const keys = Object.keys(out).sort()
fs.writeFileSync(new URL('../landscape-web/engine/shared/tw-tower-hints.mjs', import.meta.url),
  `// scripts/build_tower_hints.mjs 產生，不要手改。每格圖磚：[x, y, 款式或用途（-1 辦公、-2 旅館、0 只有顏色）, 牆色, 屋頂, 圓塔半徑]。資料 © OpenStreetMap 貢獻者\nexport const TOWER_HINTS = {\n${keys.map(k => `  ${k}: ${JSON.stringify(out[k])}`).join(',\n')}\n};\n`)
console.log(count, '圖磚', keys.length, '沒對到的車站大樓', [...station.values()].map(s => s.name).join('、') || '無')
