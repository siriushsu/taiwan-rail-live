// 列車視角沿線標誌的位置：官方里程（公里標、半公里標、百公尺標、電桿號牌）、速限標、平交道、隧道口。
// 里程取 data/tra_station_of_line.json 的各站累計里程，其餘取 drive/data/track（開列車的線路資料），所以路邊的速限標跟開列車的速限一致。
// 高鐵沒有這份累計里程：台中站的桿號是 165 公里，跟線路資料的站距相減得到同一個起點。
// 輕軌只用路口與速限。
// 用法：node scripts/build_ride_marks.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const DIR = 'drive/data/track', official = json('data/tra_station_of_line.json').lines, files = fs.readdirSync(path.join(ROOT, DIR));
const HSR0 = -3.247;

// 相鄰兩站都在同一條官方線上才有里程；一站可能有兩個里程（跨線），所以逐段記
function legs(stations) {
  return stations.slice(1).map((b, i) => {
    const a = stations[i]; let best = null;
    for (const l of official) {
      const x = l.stations.find(s => s.id === a.code), y = l.stations.find(s => s.id === b.code); if (!x || !y) continue;
      const off = Math.abs(Math.abs(y.cumKm - x.cumKm)*1000 - (b.m - a.m)); if (!best || off < best.off) best = {off, k: [x.cumKm, y.cumKm]};
    }
    return best && best.off < 1500 ? best.k : 0;
  });
}
function line(file) {
  const d = json(`${DIR}/${file}`), st = d.stations, hsr = d.id.startsWith('thsr');
  const pick = list => list?.length ? list.map(([m, v]) => [Math.round(m), v]).filter((x, i, a) => !i || a[i - 1][1] !== x[1]) : undefined;
  if (/^(ntdlrt|ntalrt|krtc-C)-/.test(d.id)) return {s: st.map(x => [x.code, Math.round(x.m)]), r: pick(d.limits.regular), x: d.crossings.map(c => Math.round(c.m))};
  const tilt = pick(d.limits.tilting), out = {
    s: st.map(x => [x.code, Math.round(x.m)]),
    k: hsr ? st.slice(1).map((b, i) => [st[i].m, b.m].map(m => +(m/1000 + HSR0).toFixed(2))) : legs(st),
  };
  if (!hsr) Object.assign(out, {r: pick(d.limits.regular), ...(tilt && JSON.stringify(tilt) !== JSON.stringify(pick(d.limits.regular)) && {t: tilt}), x: d.crossings.map(c => Math.round(c.m)), u: d.tunnels.map(t => Math.round(t[0])).filter(m => m > 0)});
  return out;
}
const wrap = (list, note) => `// ${note}\n// 由 scripts/build_ride_marks.mjs 產生，不要手改。s：站碼與全線里程；k：每段兩端的官方里程；r、t：速限（一般、傾斜式）；x：平交道；u：隧道口。\nwindow.rideMarks = {\n${list.map(f => `${JSON.stringify(f.slice(0, -5))}: ${JSON.stringify(line(f))}`).join(',\n')}\n};\n`;
const made = {
  'ride/tra/marks.js': wrap(files.filter(f => /^tra-.*-[ab]\.json$/.test(f)).sort(), '台鐵沿線標誌的位置'),
  'ride/all/marks.js': wrap(files.filter(f => /^(thsr|ntdlrt|ntalrt|krtc-C)-.*[ab]\.json$/.test(f)).sort(), '高鐵電桿號牌的里程、輕軌路口與速限牌的位置'),
};
const args = process.argv.slice(2); if (args.length > 1 || args[0] && args[0] !== '--check') { console.error('用法：node scripts/build_ride_marks.mjs [--check]'); process.exit(2); }
for (const [f, text] of Object.entries(made)) {
  const file = path.join(ROOT, f), same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
  if (!args.length) fs.writeFileSync(file, text); else if (!same) { console.error(`${f} 跟資料對不上，要重跑 node scripts/build_ride_marks.mjs`); process.exitCode = 1; }
  console.log(f, text.length, same ? '一樣' : args.length ? '不同' : '已寫');
}
