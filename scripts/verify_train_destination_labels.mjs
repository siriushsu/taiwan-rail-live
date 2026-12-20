// node scripts/verify_train_destination_labels.mjs
// 固定在快照當下，不依賴現在是否為營運時間。兩種地圖都讀畫布實際文字，再驗點擊範圍。
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium, webkit } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const snapshot = JSON.parse(readFileSync(path.join(root, 'scripts/fixtures/metro_core_snapshot.json')));
const base = 'http://127.0.0.1:5179';

// Playwright 攔下所有請求，直接供應本機靜態檔與即時快照。
async function local(route) {
  const url = new URL(route.request().url());
  if (url.pathname.endsWith('/v1/metro/snapshot')) return route.fulfill({ json: snapshot });
  if (url.origin !== base) return route.abort();
  const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404 });
  return route.fulfill({ path: file });
}

function checkMap(live) {
  const ink = [];
  function frame(lat, lon, z = 12) {
    M.setView([lat, lon], z, { animate: false });
    reproject();
    ink.length = 0;
    const orig = ctx.fillText;
    ctx.fillText = function (text, x, y, ...args) {
      ink.push({ text, x, y, width: this.measureText(text).width });
      return orig.call(this, text, x, y, ...args);
    };
    try { draw(); } finally { ctx.fillText = orig; }
  }
  function check(h, label) {
    if (!h) throw Error('找不到車牌 ' + label);
    const printed = ink.find(p => p.text === label && p.x === h.x && Math.abs(p.y - h.y) < 1);
    if (!printed) throw Error('畫布未印出 ' + label + '，同位置有 ' +
      ink.filter(p => p.x === h.x && Math.abs(p.y - h.y) < 1).map(p => p.text));
    const kind = h.ln && tymcKindOf(h.ln, h.tr);
    const padding = kind ? TYMC_TAG_PAD + (kind === 'exp' ? TYMC_TAG_NOSE * 2 : 0) :
      !h.ln && isHSR(h.tr) ? HSR_TAG_PAD + HSR_NOSE * 2 : TAG_PAD;
    const w = h.ln ? 2 * h.halfW : h.w;
    if (!(Math.abs(w - printed.width - padding) < .1)) throw Error('命中框寬度不符 ' + label);
    const edge = { x: h.x + w / 2 - 1, y: h.y };
    const hits = h.ln ? freqTrainsAt(edge) : trainsAt(edge);
    if (!hits.some(k => k.tr === h.tr && k.ln === h.ln && k.k === h.k && k.vehicleId === h.vehicleId)) throw Error('點不到牌尾 ' + label);
  }
  if (live) {
    frame(25.05, 121.524, 13);
    // 中山站的兩班車在快照裡正好疊在一起，接下來實際點選其中一班。
    for (const [no, end] of [['438', '蘆洲'], ['411', '迴龍'], ['420', '南勢角'], ['239', '頂埔'], ['301', '新店'], ['330', '松山']]) {
      check(state._freqHits.find(h => h.core && h.tagLabel === no + ' 往' + end), no + ' ' + end[0]);
    }
    const hit = state._freqHits.find(h => h.tagLabel === '330 往松山');
    return { x: Math.round(hit.x), y: Math.round(hit.y) };
  }

  clearFreqFollow();
  state.clockAtNow = state.playing = false;
  state.simSec = 12 * 3600;
  frame(25.04, 121.51);
  for (const dest of ['蘆洲', '迴龍', '南勢角']) {
    check(state._freqHits.find(h => h.tr && h.tagLabel === 'O 往' + dest), 'O ' + dest[0]);
  }
  frame(24.15, 120.66);
  for (const dest of ['北屯總站', '高鐵臺中站']) {
    check(state._freqHits.find(h => h.ln.id === 'TG' && h.tagLabel === 'TG 往' + dest), 'TG ' + dest[0]);
  }
  frame(22.62, 120.30);
  for (const [step, label] of [[1, 'C 順'], [-1, 'C 逆']]) {
    check(state._freqHits.find(h => h.ln.id === 'C' && h.tr &&
      (h.tr[2] - h.tr[0] - step) % h.ln.stations.length === 0), label);
  }
  const line = (state.deco ? state.decoLines : state.lines).find(l => l.id === 'A');
  for (const [dest, label] of [['機場第一航廈站', '普 一航'], ['機場第二航廈站', '直 二航']]) {
    const tr = line._tt.find(t => line.stations[t.at(-2)].name === dest && tymcKindOf(line, t) === (label.startsWith('普') ? 'com' : 'exp'));
    state.simSec = (tr[1] + tr.at(-1)) / 2;
    const pos = freqTrainPosAt(line, tr, state.simSec);
    frame(pos.lat, pos.lon);
    check(state._freqHits.find(h => h.tr === tr), label);
  }
  if (!state.deco) return;

  // 不寫死每日車次，以實際開行的班次定位。新竹／新左營、台中／台北須保留全名。
  for (const [sys, dest, suffix] of [
    ['tra', '新竹', '新竹'], ['tra', '新左營', '新左營'], ['tra', '基隆', '基'],
    ['thsr', '台中', '台中'], ['thsr', '台北', '台北'], ['thsr', '左營', '左'], ['thsr', '南港', '南'],
    ['afr', '嘉義', '嘉'], ['afr', '十字路', '十'],
  ]) {
    const tr = state.trains.find(t => t.sys === sys + '_sched' && !t.loop && t.stops.at(-1).name === dest);
    if (!tr) throw Error('班表缺少往' + dest + '的樣本');
    state.simSec = (tr.stops[0].depSec + tr.stops.at(-1).arrSec) / 2;
    const pos = trainPos(tr, state.simSec);
    frame(pos.lat, pos.lon);
    check(state._trainHits.find(h => h.tr === tr), trainDisplayNo(tr) + ' ' + suffix);
  }
}

// 車牌的尾字蓋到站心時，即使點擊處離車心超過一般容錯半徑，也要能選擇列車。
function stationAtLabelEnd() {
  const station = state.schedStations.find(s => s.sys === 'tra_sched' && s.name === '松山');
  const train = state.trains.find(t => t.sys === 'tra_sched' && t.stops.at(-1).name === '新左營' &&
    t.stops.some(s => s.name === '松山'));
  const arrival = train.stops.find(s => s.name === station.name).arrSec;
  const p = mapDetailPoint([station.lat, station.lon]);
  const x = Math.round(p.x), y = Math.round(p.y);
  for (let sec = arrival - 90; sec < arrival; sec++) {
    state.simSec = sec;
    draw();
    const h = state._trainHits.find(h => h.tr === train);
    if (h && x - h.x > 18 && x - h.x < h.w / 2 - 1 && Math.abs(y - h.y) < 6 &&
        trainsAt({ x, y }).length === 1) return { x, y, no: train.train };
  }
  throw Error('未找到新左營終點車牌右端與松山站重疊的時刻');
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ headless: true, ...(engine === chromium ? { channel: 'chrome' } : {}) });
  try {
    for (const group of ['metro', 'all']) {
      const p = await browser.newPage({ viewport: { width: 414, height: 880 }, isMobile: true, hasTouch: true,
        locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      await p.route('**/*', local);
      await p.clock.setFixedTime(snapshot.generatedAt * 1000);
      await p.addInitScript(() => localStorage.setItem('trainmap-howto-seen', '1'));
      await p.goto(base + '/index.html?lang=zh-TW&scene=2d&metrocore=1&g=' + group, { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => typeof state !== 'undefined' && state.ready && metroCoreSnapshotLive());
      assert.equal(await p.evaluate(() => state.group), group);
      // 開機後手機地圖會再鋪滿視窗。等重繪、尺寸穩定再取點擊座標。
      await p.waitForFunction(() => state._drawCount >= 12 && M.getSize().x === innerWidth);
      const position = await p.evaluate(checkMap, true);
      await p.tap('#map', { position });
      const menu = p.locator('#tapPick .tp-row');
      await menu.filter({ hasText: '301 往新店' }).waitFor({ timeout: 8000 });
      await menu.filter({ hasText: '330 往松山' }).tap();
      await p.waitForFunction(() => state.freqFollow && document.querySelector('#fcDir').textContent.includes('松山'));
      assert.equal(await p.locator('#fcNo').textContent(), '330');
      await p.evaluate(checkMap, false);
      if (group === 'all') {
        // 跟車卡收合會重設地圖內距，等待鏡頭穩定，再對準車站取樣。
        await p.evaluate(() => {
          const st = state.schedStations.find(s => s.sys === 'tra_sched' && s.name === '松山');
          M.setView([st.lat, st.lon], 14, { animate: false });
        });
        await p.waitForFunction(() => !M.raw.isMoving() && M.getZoom() === 14);
        await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        const { x, y, no } = await p.evaluate(stationAtLabelEnd);
        await p.tap('#map', { position: { x, y } });
        await menu.filter({ hasText: '松山' }).waitFor({ timeout: 5000 });
        await menu.filter({ hasText: no + ' 次' }).tap({ timeout: 5000 });
        await p.waitForFunction(() => document.querySelector('#fpDest').textContent.includes('新左營'));
        assert.equal(await p.locator('#fpTrain').textContent(), String(no));
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), group, '車牌、命中範圍、疊車選單與跟車方向通過');
      await p.close();
    }
  } finally { await browser.close(); }
}
