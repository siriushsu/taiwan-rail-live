// 產生 data/station_counties.json：每一站在哪個縣市（簡訊報警要傳給所在縣市的警察局）。來源是 TDX 車站基本資料的 LocationCity，台鐵與林鐵沒有這個欄位，用車站地址。
// 用法：node scripts/fetch_station_counties.mjs <放 TDX_CLIENT_ID、TDX_CLIENT_SECRET 的 .env 路徑>。有新車站才要重跑。
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(readFileSync(process.argv[2], 'utf8').split('\n').map(l => l.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/)).filter(Boolean).map(m => [m[1], m[2]]));
const API = 'https://tdx.transportdata.tw/api/basic/';
// sys 是 incident_places.json 的系統代號；新北捷運的環狀線、輕軌、三鶯線在 TDX 是不同的業者
const FROM = [['tra', 'v3/Rail/TRA/Station'], ['thsr', 'v2/Rail/THSR/Station'], ['afr', 'v3/Rail/AFR/Station'], ['trtc', 'v2/Rail/Metro/Station/TRTC'], ['ntmetro', 'v2/Rail/Metro/Station/NTMC'],
  ['ntmetro', 'v2/Rail/Metro/Station/NTDLRT'], ['ntmetro', 'v2/Rail/Metro/Station/NTALRT'], ['tymc', 'v2/Rail/Metro/Station/TYMC'], ['tmrt', 'v2/Rail/Metro/Station/TMRT'], ['krtc', 'v2/Rail/Metro/Station/KRTC'], ['klrt', 'v2/Rail/Metro/Station/KLRT']];
const auth = await (await fetch('https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.TDX_CLIENT_ID, client_secret: env.TDX_CLIENT_SECRET }) })).json();
const out = {};
for (const [sys, url] of FROM) {
  const r = await fetch(`${API}${url}?$format=JSON`, { headers: { authorization: 'Bearer ' + auth.access_token } });
  if (!r.ok) { console.log(url, r.status); continue; }
  const j = await r.json(), list = Array.isArray(j) ? j : j.Stations || [];
  let n = 0;
  for (const s of list) {
    const city = s.LocationCity || (/^\d*\s*([^\d\s]{2}[縣市])/.exec(s.StationAddress || '') || [])[1];
    if (city) { (out[sys] ||= {})[s.StationName.Zh_tw.replaceAll('台', '臺')] = city.replace('台', '臺'); n++; }
    else console.log('  沒有縣市', s.StationName.Zh_tw, s.StationAddress);
  }
  console.log(url, list.length, '站，有縣市', n);
  await new Promise(r => setTimeout(r, 300));
}
writeFileSync(path.join(ROOT, 'data/station_counties.json'), JSON.stringify(out) + '\n');
