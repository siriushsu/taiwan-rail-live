#!/usr/bin/env node
// 設計規範檢查（DESIGN_BRIEF.md 第 1、5 節）：左側色條、表情符號、拿文字符號當圖示、停用色、毛玻璃。
// 合法例外記在 ALLOW：檔案 → 規則 → [最多幾處, 理由]。多出來就紅；少了只提醒把數字調低。
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = /^verify_[^/]*\.mjs$|^worker\.js$|^(scripts|app|docs|prototypes|vendor|node_modules|i18n|tests?|functions|tools|landscape|native|store)\/|\/vendor\/|\.min\.(js|css)$|^design-mock\.html$|^rail-bed-preview\.html$|^proto_[^/]+$/;
const RULES = {
  左側色條: /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[3-9]|[1-9]\d)(?:\.\d+)?px(?![^;}]*transparent)|inset\s+(?:[3-9]|[1-9]\d)(?:\.\d+)?px\s+0(?:px)?\s+0/g,
  表情符號: /[\u{1F000}-\u{1FAFF}\u2705\u274C\u2728\u2B50\u2764\u26A1\u23F0\u231A]/gu,
  符號當圖示: /[\u26A0\u2715\u2716\u2713\u2714\u2605\u2606\u25CF\u25CB\u21BB\u23F8\u23F5\u23ED\u266A\u266B\u2630\u25D0\u25CE\u26F6\u25B7\u2302\u21BA\u2699\u23EE]/g,
  停用色: /#(?:0b1826|195e54|b2fce5|c9301f|f0b92f|ffd23f|ffc233|7fa6e0|141d31|34c759|ff9500|ff3b30|c8721a)\b/gi,
  毛玻璃: /(?<!-webkit-)backdrop-filter\s*:\s*(?!none)/g,
};
const ALLOW = {
  'index.html': {
    表情符號: [23, '成就徽章與車廂標記：RailEmoji 單色字形，畫面上不是彩色 emoji'],
    符號當圖示: [13, '地圖畫布上最愛站名前的 ★，和說明文字裡代表站名的 ○○'],
    毛玻璃: [8, '地圖上的面板原有的 3px 模糊與捲動標題列 6px，維持不動'],
  },
  'night-theme.css': { 毛玻璃: [3, '主站暗色面板，已定稿'] },
  'assets/rail-ui.css': { 左側色條: [1, '站名牌的箭頭三角形'] },
  'my-train-depot.css': { 左側色條: [1, '箭頭三角形'] },
  'teach/teach.css': { 停用色: [2, '日夜滑桿的天色漸層'] },
  'drive/ui/hud.css': { 停用色: [3, '號誌燈的黃燈'] },
  'drive/ui/stopcue.css': { 左側色條: [1, '停車指示的車頭三角形'] },
  'ride/labels.js': { 符號當圖示: [2, '比對舊字串用，不顯示'] },
  'ride/runtime/modules/drive/cabs/diesel-loco.js': { 符號當圖示: [1, '駕駛台螢幕上的實物按鍵'] },
  'ride/runtime/modules/drive/cabs/emu-modern.js': { 停用色: [1, '駕駛台上的紅色七段數字'] },
  'ride/runtime/modules/drive/cue.js': { 停用色: [2, '畫在 3D 軌道上的指示'] },
  'ride/runtime/modules/drive/gate.js': { 停用色: [1, '畫在 3D 軌道上的指示'] },
  'ride/runtime/modules/drive/mirror.js': { 停用色: [1, '3D 後照鏡的紅色標示'] },
  'ride/runtime/modules/drive/stopmark.js': { 停用色: [1, '3D 停車標'] },
  'ride/tra/runtime/book/tra-taitung-a.js': { 符號當圖示: [2, '沿線故事的文字'] },
  'ride/tra/runtime/book/tra-taitung-b.js': { 符號當圖示: [2, '沿線故事的文字'] },
};
for (const d of ['ride/runtime', 'ride/tra/runtime', 'ride/all/runtime']) {
  ALLOW[`${d}/modules/screens/mm/mm22-ui.js`] = { 左側色條: [1, '箭頭三角形'], 停用色: [3, '車廂裡那塊螢幕的夜間色，跟窗外天色走'] };
  ALLOW[`${d}/modules/doors/bl/sp1door-line8-pids.js`] = { 符號當圖示: [1, '車門上方顯示器的點陣字庫'] };
}
for (const d of ['ride/tra/runtime', 'ride/all/runtime']) ALLOW[`${d}/trip/c15m-display.mjs`] = { 左側色條: [1, '箭頭三角形'], 停用色: [3, '車廂裡那塊螢幕的夜間色'] };
// 拿掉註解與更新紀錄（紀錄是當時的文字，不回頭改）；行數保留，報錯才指得到位置。
const blank = m => m.replace(/[^\n]/g, ' ');
function visible(f, s) {
  if (f === 'index.html') { const a = s.indexOf('class="foot-more"'), b = s.indexOf('</details>', a); if (a > 0 && b > a) s = s.slice(0, a) + blank(s.slice(a, b)) + s.slice(b); }
  s = s.replace(/<!--[\s\S]*?-->/g, blank).replace(/\/\*[\s\S]*?\*\//g, blank);
  return f.endsWith('.css') ? s : s.replace(/(^|[\s;{},()])\/\/(?!#).*$/gm, (m, a) => a + blank(m.slice(a.length)));
}
const files = execFileSync('git', ['-C', ROOT, 'ls-files', '-z', '*.css', '*.html', '*.js', '*.mjs'], { maxBuffer: 1 << 28 }).toString().split('\0').filter(f => f && !SKIP.test(f) && fs.existsSync(path.join(ROOT, f)));
let bad = 0, scanned = 0; const seen = new Set();
for (const f of files) {
  const s = visible(f, fs.readFileSync(path.join(ROOT, f), 'utf8')); scanned++;
  for (const [rule, re] of Object.entries(RULES)) {
    const at = [...s.matchAll(re)]; const [max, why] = ALLOW[f]?.[rule] || [0, ''];
    if (max) seen.add(f + rule);
    if (at.length > max) {
      bad++; console.log(`✗ ${rule}　${f}　${at.length} 處${max ? `（只准 ${max}：${why}）` : ''}`);
      for (const m of at.slice(0, 6)) { const n = s.slice(0, m.index).split('\n').length; console.log(`    ${f}:${n}  ${s.split('\n')[n - 1].trim().slice(0, 110)}`); }
    } else if (max && at.length < max) console.log(`・${f} 的「${rule}」剩 ${at.length} 處，ALLOW 可以從 ${max} 調低`);
  }
}
for (const [f, r] of Object.entries(ALLOW)) for (const k of Object.keys(r)) if (!seen.has(f + k)) console.log(`・ALLOW 裡的 ${f} 找不到檔案，可以刪掉`);
if (scanned < 100) { console.log(`✗ 只掃到 ${scanned} 個檔，範圍不對`); process.exit(1); }
console.log(bad ? `設計規範檢查：${bad} 項不合，改法見 DESIGN_BRIEF.md` : `設計規範檢查通過：掃了 ${scanned} 個檔`);
process.exit(bad ? 1 : 0);
