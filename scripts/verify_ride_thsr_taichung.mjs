// BASE=http://127.0.0.1:5179 node scripts/verify_ride_thsr_taichung.mjs
// ENGINE=webkit 換引擎。沿台中站遠側高架橋實際畫出的網格，每 2 m 檢查鋼軌及兩側護牆。
import assert from 'node:assert/strict';
import {chromium, webkit} from 'playwright';
const {BASE = 'http://127.0.0.1:5179', ENGINE = 'chromium'} = process.env;
const cases = [['thsr-main-a', 5, 61372], ['thsr-main-a', 6, 522], ['thsr-main-b', 4, 27694]];
const browser = await {chromium, webkit}[ENGINE].launch({headless:true, ...(ENGINE === 'chromium' ? {channel:'chromium'} : {})});

async function sample(s) {
  if (window.rideFailed) throw Error('車包載入失敗');
  core90.play(false);
  views19.select('front');
  const trip = ride.trip, run = line90.where().c.r;
  // 苗栗發車的場景會越過站心，在到站前就會繪出下一站間的接點。
  let lo = 0, hi = run;
  for (let i = 0; i < 28; i++) {
    const t = (lo + hi) / 2;
    if (trip.clock(t).s < Math.min(trip.length - 30, s - 50)) lo = t;
    else hi = t;
  }
  await ride.sample(lo / run, 'front');
  await new Promise(requestAnimationFrame);
  const {sc, cam} = mm2gl.world, p = cam.position.clone(), strips = [];
  const channel = v => ((v / 255 + .055) / 1.055) ** 2.4;
  const surfaces = [
    ['wall', [223,225,217].map(channel), .17],
    ['deck', [167,166,158].map(channel), 5.76],
    ['rail', [231,227,214].map(channel), .068],
  ];
  sc.traverseVisible(obj => {
    if (!obj.isMesh || obj.isInstancedMesh || !obj.geometry.index) return;
    const {position, uv, color} = obj.geometry.attributes;
    if (!uv || !color) return;
    const at = i => Math.round(uv.getX(i) * 7.68);
    function point(i) {
      p.fromBufferAttribute(position, i).applyMatrix4(obj.matrixWorld);
      const f = trip.style.crossSection(at(i));
      return {x:p.x, y:p.y, z:p.z, d:(p.x - f.x) * f.cs - (p.z - f.z) * f.sn};
    }
    const edge = i => [point(i), point(i + 1)].sort((a,b) => a.d - b.d);
    // 每個沿軌道延伸的四邊形有兩個三角形，UV 的第一軸記錄里程。
    const index = obj.geometry.index.array;
    for (let k = 0; k + 5 < index.length; k += 6) {
      if (Math.abs(at(index[k]) - s) > 44) continue;
      const vertices = new Set(index.subarray(k, k + 6)), i = Math.min(...vertices), m = at(i);
      if (m < s - 44 || m >= s + 44 || vertices.size !== 4 || Math.max(...vertices) !== i + 3 || at(i + 2) !== m + 2) continue;
      const surface = surfaces.find(([, rgb]) => rgb.every((v,j) => Math.abs(color.array[3*i+j] - v) < .001));
      if (!surface) continue;
      const [kind,, width] = surface, a = edge(i), b = edge(i + 2);
      const w = a[1].d - a[0].d;
      // 兩片橋面重疊的地方，後畫的那片只畫沒被蓋到的部分（patch_ride_beds.mjs），所以橋面可以比較窄。
      if ((a[0].d + a[1].d) / 2 < 26 || (kind === 'deck' ? w > width + .02 : Math.abs(w - width) > .02)) continue;
      strips.push({kind, m, a, b});
    }
  });
  return {id:trip.id, stop:trip.i, strips};
}

// 長站間的 Float32 座標有毫米級取整，外牆頂與橋面內緣的高差是 1.33 + 0.38 m。
const gap = (p, q, h = 0) => Math.hypot(p.x - q.x, p.y - q.y - h, p.z - q.z);
const angle = ({a,b}) => Math.atan2(b[0].z + b[1].z - a[0].z - a[1].z, b[0].x + b[1].x - a[0].x - a[1].x);
function check(id, stop, s, strips) {
  const arriving = id.endsWith('-a');
  let lastWalls, lastRails, worst = 0, maxGap = 0;
  for (let m = s - 44; m < s + 44; m += 2) {
    const part = type => strips.filter(v => v.m === m && v.kind === type);
    const sort = (x,y) => (x.a[0].d + x.b[0].d) - (y.a[0].d + y.b[0].d);
    const walls = part('wall').sort(sort), decks = part('deck').sort(sort), rails = part('rail');
    const label = id + '/' + stop + ' ' + m + ' m';
    assert.equal(walls.length, 2, label + ' 外牆不完整或有多餘內牆');
    assert.equal(decks.length, (m < s) === arriving ? 2 : 1, label + ' 橋面數');
    assert.equal(rails.length, decks.length * 2, label + ' 鋼軌數');
    for (const end of ['a', 'b'])
      assert(decks.at(-1)[end][0].d - decks[0][end][1].d < .02, label + ' 兩片橋面之間有縫');
    for (const k of [0, 1]) {
      const wall = walls[k], deck = decks[k ? decks.length - 1 : 0];
      for (const end of ['a', 'b'])
        assert(gap(wall[end][1-k], deck[end][k], 1.71) < .015, label + ' 護牆偏離橋緣');
      if (lastWalls) for (const j of [0, 1])
        assert(gap(wall.a[j], lastWalls[k].b[j]) < .015, label + ' 護牆接縫');
    }
    // 畫圖順序為側線左、右軌，再畫原有鄰股左、右軌。分合流處兩組都要接上單股。
    if (lastRails) for (let j = 0; j < Math.max(rails.length, lastRails.length); j++) {
      const prev = lastRails[j % lastRails.length], next = rails[j % rails.length];
      for (const k of [0, 1]) maxGap = Math.max(maxGap, gap(prev.b[k], next.a[k]));
      const d = angle(next) - angle(prev), turn = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI;
      assert(turn < (m === s ? 5 : 2), label + ' 鋼軌急折 ' + turn.toFixed(2) + '°');
      worst = Math.max(worst, turn);
    }
    assert(maxGap < .015, label + ' 鋼軌斷開');
    lastWalls = walls;
    lastRails = rails;
  }
  console.log(`${id}/${stop} ${s} m 前後各 44 m，護牆連續，鋼軌最大轉角 ${worst.toFixed(2)}°，最大接縫 ${(1000 * maxGap).toFixed(2)} mm`);
}

try {
  const context = await browser.newContext({locale:'zh-TW', timezoneId:'Asia/Taipei'});
  // 素材站只允許正式網域跨來源讀取。本機轉交列車交會資料及地景，正式站直接存取。
  if (['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) {
    await context.route(/__landscape_tiles\/|tiles\.railisland\.tw\//, async route => {
      const url = route.request().url().replace(BASE + '/__landscape_tiles/', 'https://tiles.railisland.tw/');
      let response;
      try {
        response = await route.fetch({url, timeout:20000});
        await route.fulfill({response, headers:{...response.headers(), 'access-control-allow-origin':'*'}});
      } catch (error) {
        // 切換場景時 WebKit 會先取消尚在下載的遠景。
        if (!/Route is already handled|Target page, context or browser has been closed/.test(error.message))
          await route.abort().catch(() => {});
      } finally {
        // 最後一張圖磚回來時，瀏覽器可能已隨驗收結束一併釋放回應。
        try { await response?.dispose(); }
        catch (error) {
          if (!/Target page, context or browser has been closed|Request context disposed/.test(error.message)) throw error;
        }
      }
    });
  }
  for (const [id, stop, s] of cases) {
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}/ride/all/view/?line=${id}&stop=${stop}&run=0&tw1at=2026-12-26T12:00:00`, {waitUntil:'domcontentloaded'});
      await page.waitForFunction(() => window.rideFailed || window.ride?.cam90 && window.core90?.trip && window.views19 &&
        !document.documentElement.classList.contains('s23loading'), null, {timeout:60000});
      const data = await page.evaluate(sample, s);
      assert.equal(data.id, id);
      assert.equal(data.stop, stop);
      check(id, stop, s, data.strips);
    } finally {
      await page.close();
    }
  }
} finally { await browser.close(); }
