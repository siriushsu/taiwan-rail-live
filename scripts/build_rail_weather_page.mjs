// 與 API 使用同一份核對快照，產生可分享、無須 JavaScript 即可閱讀的公告頁。
import { readFile, writeFile } from 'node:fs/promises';
import { railWeatherNotice } from './rail_weather_bulletin.mjs';
const data = JSON.parse(await readFile(new URL('../data/rail_weather_bulletin.json', import.meta.url), 'utf8'));
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const checked = data.checkedAt.replace('T', ' ').slice(0, 16);
const serviceDate = data.serviceDate.slice(5).replace('-', '/').replace(/^0/, '');
const OUT = '<svg class="ru-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>';
const links = s => [{ sourceUrl: s.sourceUrl, sourceLabel: s.sourceLabel }, ...(s.additionalSources || [])]
  .map(source => `<a href="${esc(source.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(source.sourceLabel)}${OUT}</a>`).join(' ');
const rows = data.systems.map(s => `<section class="ru-panel" aria-labelledby="${esc(s.id)}"><div class="row-head hd"><h2 id="${esc(s.id)}">${esc(s.label)}</h2><span class="ru-chip status">${esc(s.status)}</span></div><div class="bd"><p>${esc(s.detail)}</p>${s.sourceCheckedAt ? `<p class="ru-meta">原文最近成功核對：<time datetime="${esc(s.sourceCheckedAt)}">${esc(s.sourceCheckedAt.replace('T', ' ').slice(0, 16))} UTC+8</time></p>` : ''}${links(s)}</div></section>`).join('\n');
await writeFile(new URL('../weather-status.html', import.meta.url), `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#EFE6D2">
<script>(function(){try{var a=localStorage.getItem('trainmap-appearance')||localStorage.getItem('trainmap-theme')||'auto';if(a!=='light'&&a!=='dark')a='auto';var d=a==='auto'?matchMedia('(prefers-color-scheme: dark)').matches:a==='dark';document.documentElement.setAttribute('data-theme',d?'dark':'light');var m=document.querySelector('meta[name=theme-color]');if(m)m.content=d?'#080E19':'#EFE6D2';}catch(e){}})();</script>
<title>${esc(serviceDate)} 薔琵颱風・全台鐵道營運公告｜軌島</title>
<meta name="description" content="${esc(serviceDate)} 薔琵颱風鐵道營運公告彙整：台鐵、阿里山林鐵、高鐵及各捷運輕軌。附核對時間與官方原文，出發前請再次確認。">
<script>if(Date.now()>=Date.parse(${JSON.stringify(data.expiresAt)}))location.replace('./rail-status.html')</script>
<link rel="stylesheet" href="assets/rail-ui.css">
<style>
.ru-wrap{width:min(960px,calc(100% - 32px))}a{overflow-wrap:anywhere}section a{display:inline-flex;align-items:center;min-height:44px;margin-right:12px}a .ru-ic{margin-left:4px}
.ru-panel h2{margin:0;font-size:18px;line-height:1.6}.ru-panel>.hd .ru-chip{white-space:normal;border-color:transparent}.ru-panel .bd p{margin:0 0 8px}
#ageNote{color:var(--red-text);font-weight:800}
</style></head><body class="ru"><main class="ru-wrap">
<header class="ru-plate"><h1 class="long">${esc(serviceDate)} 薔琵颱風<br>全台鐵道營運資訊</h1><p class="ru-plate-sub">RAIL ISLAND · 營運公告彙整</p>
<nav class="ru-plate-foot" aria-label="網站導覽"><a href="./"><i class="ru-tri l"></i>軌島即時地圖</a><svg class="ru-arrow" viewBox="0 0 108 14" aria-hidden="true"><path d="M12 7H96" stroke="currentColor" stroke-width="2.6"/><path d="M1 7 14 1.6V12.4zM107 7 94 1.6V12.4z" fill="currentColor"/><path d="M54 2.2V11.8" stroke="currentColor" stroke-width="2.6"/></svg><a href="${esc(data.weatherUrl)}" target="_blank" rel="noopener noreferrer">氣象署颱風警報<i class="ru-tri r"></i></a></nav></header>
<div class="ru-notice warn" role="note"><p class="hd"><svg class="ru-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 22 20.5H2z"/><path d="M12 10v5M12 17.8v.1"/></svg><span>地圖有列車，不代表實際開行</span></p><div class="bd"><p>${esc(data.warning)}</p></div></div>
<p class="ru-meta">適用日期：${esc(data.serviceDate)}（台灣時間）<br>人工核對時間：<time datetime="${esc(data.checkedAt)}">${esc(checked)} UTC+8</time><br>本頁為公告快照，後續異動請點各系統官方來源確認。</p>
<p class="ru-remark" id="ageNote">尚待確認的系統不代表正常營運；未列出的班次也不能推定開行。</p>
${rows}
<footer class="ru-remark">營運資訊由各單位公告人工彙整；本站動畫的停駛、臨時班距與復駛顯示可能與現場不同。請以營運單位最新公告及車站指示為準。</footer>
</main><script>
(() => { const expires = ${JSON.stringify(data.expiresAt)}, checked = ${JSON.stringify(data.checkedAt)};
function updateAge() { const now = Date.now(); const el = document.getElementById('ageNote');
if (now >= Date.parse(expires)) el.textContent = '這份快照已過適用日期，僅供歷史查閱。請直接查看各系統官方最新公告，不能據此判斷現在是否開行。';
else if (now - Date.parse(checked) >= 4 * 3600000) el.textContent = '距離人工核對已超過 4 小時，營運方案可能已有異動。請直接查看下方官方最新公告；尚待確認不代表正常營運。'; }
updateAge(); setInterval(updateAge, 60000); })();
</script></body></html>\n`);
console.log(`weather-status.html：${data.systems.length} 個系統／群組，核對時間 ${checked}`);

// 靜態備援站沒有 Worker，同一份公告另產可直接讀取的 JSON。
await writeFile(new URL('../data/rail_weather_notice.json', import.meta.url), JSON.stringify(railWeatherNotice(Date.parse(data.checkedAt)), null, 2) + '\n');
