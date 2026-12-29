// issue #151：收藏一座車站，只有那個系統的站名有 ★，同名的別家車站沒有。
// 用法：node scripts/verify_fav_station_star.mjs（自己起靜態伺服器；INDEX=檔案路徑 可換成別版 index.html 對照）
// 判準是 tryLabel 這一幀真的畫了的站名（labelBoxes），每筆「沒有星」都要求那塊站名有畫出來。
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = process.env.INDEX || path.join(ROOT, 'index.html');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.geojson': 'application/geo+json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) { res.statusCode = 503; res.setHeader('content-type', 'application/json'); return res.end('{}'); }
  const fp = /^\/(index\.html)?$/.test(url.pathname) ? INDEX : path.join(ROOT, decodeURIComponent(url.pathname));
  if ((fp !== INDEX && !fp.startsWith(ROOT)) || !existsSync(fp) || statSync(fp).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
  res.end(readFileSync(fp));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

let fails = 0, total = 0;
const check = (name, pass, detail) => { total++; if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail))); };
const rail = (sys, name) => ({ sys, name }), metro = (metroSysId, name) => ({ sys: 'metro', name, metroSysId });
const TRA = 'tra_sched', HSR = 'thsr_sched';

const setFavs = (p, favs) => p.evaluate(favs => { userDataSaveCollection('stations', favs.map(f => ({ lat: 25, lon: 121.5, label: '', group: 'all', ...f }))); renderFavStationMarkers(); }, favs);
// 把鏡頭移到那一站，回傳畫面上的站名（wide：改看兩座同名站都在內的範圍）
async function labels(p, sys, name, zoom, other) {
  await p.evaluate(([sys, name, zoom, other]) => {
    const find = (sys, name) => sys.endsWith('_sched') ? state.schedStations.find(s => s.sys === sys && s.name === name)
      : state.decoLines.filter(l => l._sys === sys).flatMap(l => l.stations).find(s => s.name === name);
    const a = find(sys, name), b = other ? find(...other) : a;
    M.raw.jumpTo({ center: [(a.lon + b.lon) / 2, (a.lat + b.lat) / 2], zoom, pitch: 0, bearing: 0 });
  }, [sys, name, zoom, other]);
  await p.waitForTimeout(700);
  return p.evaluate(() => labelBoxes.filter(b => b.st).map(b => ({ sys: b.st.metroSysId || b.st.sys, name: b.st.name, fav: !!b.isFav, pair: !!b.pair })));
}
const at = (list, sys, name) => list.filter(b => b.sys === sys && b.name === name);

async function star(p, tag, favs, sys, name, want, zoom = 13) {
  await setFavs(p, favs);
  const list = await labels(p, sys, name, zoom), hit = at(list, sys, name);
  check(`${tag}：${sys}|${name} ${want ? '有星' : '沒有星'}`, hit.length > 0 && hit.every(b => b.fav === want), { hit, list });
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const [w, touch] of [[375, true], [1280, false]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, isMobile: touch, hasTouch: touch, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
    await ctx.addInitScript(() => localStorage.setItem('trainmap-howto-seen', '1')); // 第一次開站的說明會吃掉第一下點擊
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    const boot = async lang => {
      await p.goto(base + '?map=light&lang=' + lang);
      await p.waitForFunction(() => typeof state !== 'undefined' && state.ready && state.schedStations?.length && state.decoLines?.length && M.isStyleReady(), null, { timeout: 90000 });
      await p.evaluate(() => { setPlaying(false); setSimSec(3 * 3600); }); // 凌晨沒有車牌擋站名
    };
    await boot('zh-TW');
    const T = `${w}px`;
    await star(p, T + ' 收藏台鐵新莊', [rail(TRA, '新莊')], TRA, '新莊', true);
    await star(p, T + ' 收藏台鐵新莊', [rail(TRA, '新莊')], 'mrt', '新莊', false);
    await star(p, T + ' 收藏北捷新莊', [metro('mrt', '新莊')], 'mrt', '新莊', true);
    await star(p, T + ' 收藏北捷新莊', [metro('mrt', '新莊')], TRA, '新莊', false);
    await star(p, T + ' 收藏高鐵桃園', [rail(HSR, '桃園')], HSR, '桃園', true);
    await star(p, T + ' 收藏高鐵桃園', [rail(HSR, '桃園')], TRA, '桃園', false);
    await star(p, T + ' 收藏台鐵桃園', [rail(TRA, '桃園')], TRA, '桃園', true);
    await star(p, T + ' 收藏台鐵桃園', [rail(TRA, '桃園')], HSR, '桃園', false);
    await star(p, T + ' 收藏北捷市政府', [metro('mrt', '市政府')], 'mrt', '市政府', true);
    await star(p, T + ' 收藏北捷市政府', [metro('mrt', '市政府')], 'tmrt', '市政府', false);
    await star(p, T + ' 舊收藏沒有 metroSysId', [rail('metro', '市政府')], 'mrt', '市政府', true);
    await star(p, T + ' 舊收藏沒有 metroSysId', [rail('metro', '市政府')], 'tmrt', '市政府', true);
    await star(p, T + ' 舊收藏沒有 metroSysId', [rail('metro', '新莊')], TRA, '新莊', false);
    await star(p, T + ' App 同步來的林鐵存成 metro', [rail('metro', '奮起湖')], 'afr_sched', '奮起湖', true);
    await star(p, T + ' 臺／台寫法不同', [rail(TRA, '台東')], TRA, '臺東', true);
    // 頂埔的板南線與三鶯線共用一塊站名：收藏哪一邊都要有星
    for (const sys of ['mrt', 'sanying']) {
      await setFavs(p, [metro(sys, '頂埔')]);
      const list = await labels(p, 'mrt', '頂埔', 13), hit = list.filter(b => b.name === '頂埔' && b.sys !== TRA);
      check(`${T} 頂埔收藏 ${sys} 一定看得到星`, hit.some(b => b.fav && b.sys === sys), hit);
    }
    // 台高共用一塊標題：任一家有收藏就有星，都沒收藏就沒有
    for (const [n, favs, want] of [['台鐵', [rail(TRA, '板橋')], true], ['高鐵', [rail(HSR, '板橋')], true], ['北捷', [metro('mrt', '板橋')], false]]) {
      await setFavs(p, favs);
      const hit = (await labels(p, TRA, '板橋', 13)).filter(b => b.pair);
      check(`${T} 板橋共用標題，收藏${n}→${want ? '有星' : '沒有星'}`, hit.length === 1 && hit[0].fav === want, hit);
    }
    // 新左營三家同欄，各列各自判斷
    for (const [n, favs, want] of [['台鐵新左營', [rail(TRA, '新左營')], TRA], ['高鐵左營', [rail(HSR, '左營')], HSR], ['高捷左營', [metro('krtc', '左營')], 'krtc']]) {
      await setFavs(p, favs);
      const list = await labels(p, TRA, '新左營', 13);
      const rows = [at(list, TRA, '新左營'), at(list, HSR, '左營'), at(list, 'krtc', '左營')].flat();
      check(`${T} 左營站牌收藏${n}，只有那一列有星`, rows.length === 3 && rows.every(b => b.fav === (b.sys === want)), rows);
    }
    // 兩座桃園同框：高鐵那座有星，台鐵那座的站名不能因此消失
    await setFavs(p, [rail(HSR, '桃園')]);
    const both = await labels(p, HSR, '桃園', w < 700 ? 10.6 : 11.5, [TRA, '桃園']);
    check(`${T} 兩座桃園同框`, at(both, HSR, '桃園')[0]?.fav === true && at(both, TRA, '桃園')[0]?.fav === false, both.filter(b => b.name === '桃園'));
    await setFavs(p, [rail(HSR, '桃園'), rail(TRA, '桃園')]);
    const two = await labels(p, HSR, '桃園', w < 700 ? 10.6 : 11.5, [TRA, '桃園']);
    check(`${T} 兩座桃園都收藏，兩座都有星`, at(two, HSR, '桃園')[0]?.fav === true && at(two, TRA, '桃園')[0]?.fav === true, two.filter(b => b.name === '桃園'));
    // 真的操作一次：點站名開看板、按收藏鈕，再看地圖
    await setFavs(p, []);
    await labels(p, TRA, '新莊', 14);
    const box = await p.evaluate(() => { const b = labelBoxes.find(b => b.st?.sys === 'tra_sched' && b.name === '新莊'), r = document.getElementById('overlay').getBoundingClientRect(); return b && { x: r.x + (b.l + b.r) / 2, y: r.y + (b.t + b.b) / 2 }; });
    await (touch ? p.touchscreen.tap(box.x, box.y) : p.mouse.click(box.x, box.y));
    await p.waitForSelector('#boardStar', { state: 'visible', timeout: 10000 });
    await p[touch ? 'tap' : 'click']('#boardStar');
    const saved = await p.evaluate(() => { const v = loadFavStations().map(f => f.sys + '|' + f.name); closeBoard?.(); return v; });
    check(`${T} 按收藏鈕存到台鐵新莊`, saved.join() === 'tra_sched|新莊', saved);
    const mine = at(await labels(p, TRA, '新莊', 13), TRA, '新莊'), theirs = at(await labels(p, 'mrt', '新莊', 13), 'mrt', '新莊');
    check(`${T} 按完收藏鈕：台鐵新莊有星、北捷新莊沒有`, mine[0]?.fav === true && theirs[0]?.fav === false, { mine, theirs });
    if (process.env.SHOTS) for (const [sys, name] of [[TRA, '新莊'], ['mrt', '新莊']]) { await labels(p, sys, name, 13); await p.waitForTimeout(1500); await p.screenshot({ path: `${process.env.SHOTS}/${w}-${sys}.png` }); }
    // 英文介面走另一條畫法：十四張在環狀線與安坑線各有一站，星號不能被沒收藏的那站擋掉
    await boot('en');
    for (const sys of ['mrt', 'ntalrt']) {
      await setFavs(p, [metro(sys, '十四張')]);
      const hit = (await labels(p, sys, '十四張', 13)).filter(b => b.name.length && b.fav);
      check(`${T} 英文介面收藏 ${sys} 十四張，星在那一站`, hit.length === 1 && hit[0].sys === sys, hit);
    }
    check(`${T} 沒有頁面錯誤`, errors.length === 0, errors);
    await ctx.close();
  }
} finally { await browser.close(); server.close(); }
console.log(`${total - fails}/${total} 通過`);
process.exit(fails ? 1 : 0);
