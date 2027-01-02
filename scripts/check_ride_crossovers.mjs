// node scripts/check_ride_crossovers.mjs [方向前綴] [--part 1/6] [--out 資料夾]
// 實建車窗路段，從 Three.js 的 rail 頂點核對兩條鋼軌。包含岔尖、剪式另一臂、袋形軌中段；橘線另查大橋頭外的 Y 形岔。
import fs from 'node:fs';
import path from 'node:path';
import { open, journey, trio, data, dirIds, vehiclesForLine, value, put } from './check_drive_platforms.mjs';
import { vertices } from './lib/ride_rail_vertices.mjs';

const out = value('--out');
if (out) fs.mkdirSync(out, { recursive: true });

// 本輪複查後的模型股道編號快照，按 a 向列起點、終點，b 向反讀。
// 0 為中央股接點，由下方共點檢查處理。不可僅憑旁邊有一股就判定接對。
const checkedWays = {
  'BL02-X1': [198281410, 198199185], 'BL02-X2': [198199185, 198281410],
  'G06-X1': [197826382, 197826380], 'G06-X2': [197826380, 197826382],
  502829429: [195696242, 0], 1063814138: [0, 113715493],
  1145023982: [647135863, 0], 1145023983: [0, 647135864],
  1145023984: [647135864, 0], 1145023985: [0, 647135863],
  1156270815: [1481295027, 0], '1156270815/end': [0, 1481295027],
  1156270816: [0, 509970130], 1156270817: [509970130, 0],
  1156270821: [358741942, 0], '1156270821/end': [0, 358741942],
  1156270822: [509970130, 0], 1156270823: [0, 509970130],
  1226066660: [194618361, 0], 1226066661: [0, 194618361],
  1226066662: [0, 194618365], 1226066663: [194618365, 0],
  1486056442: [453081584, 453081585], 1486056443: [453081585, 453081584],
  194618306: [265151055, 50893525], 194618309: [50893525, 265151055],
  197881280: [0, 197881284], 197881282: [197881287, 0],
  197881294: [0, 197881287], 256631613: [0, 265151055],
  256631614: [0, 50893525], 256631700: [265151055, 0],
  256631701: [50893525, 0], 500592965: [23875226, 0],
  500592966: [461992861, 0], 500592967: [0, 461992861],
  500592968: [0, 23875226], 619265947: [0, 197826373],
  619265948: [0, 197826369], 619265950: [197826369, 0],
  619265951: [197826373, 0], 685934618: [197881275, 0],
  685934619: [197881274, 0], 685934620: [0, 197881275],
  685934621: [0, 197881274], 738529435: [1204469364, 0],
  738529436: [1204469363, 0], 738529437: [0, 1016225560],
  738529438: [0, 1016225558], 818790284: [197881284, 0],
  818792052: [198281410, 0], 818792053: [198199185, 0],
  818792054: [0, 198281410], 818792055: [0, 198199185],
  838474604: [0, 462701171], 838474605: [462002035, 0],
  838474606: [462701171, 0], 838474610: [0, 462002035],
  871168316: [196868581, 0], 871168317: [196868580, 0],
  871168319: [0, 196868581], 871168320: [0, 196868580],
  873076881: [605463616, 605463618], 873076882: [605463618, 605463616],
  877532230: [198199195, 198199181], 877532231: [198199181, 198199195],
  877532234: [198199190, 198199171], 877532235: [198199171, 198199190],
  877532243: [0, 198199177], 877532285: [0, 198199178],
  877532287: [198199178, 0], 877532288: [198199177, 0],
  'BL09-X1': [198199191, 198199189], 'BL09-X2': [198199189, 198199191],
  'O01-X1': [24836707, 197881974], 'O01-X2': [197881974, 24836707],
  'O18-X1': [25724497, 663436520], 'O18-X2': [663436520, 25724497],
  'O21-X1': [759554229, 759554228], 'O21-X2': [759554228, 759554229],
  'Y07-X1': [574859965, 198159380], 'Y07-X2': [198159380, 574859965],
};

// 鋼軌有畫出仍可能懸空。岔尖要回到指定的本股、對股，袋形股分段則要共點。
function connection(t, q, r, end, bad) {
  const n = r.next.find(a => a.path === q), k = q[end ? 4 : 3];
  const same = a => Math.hypot(n.delta - (a.delta ?? 0), n.y - a.y) < .005;
  const other = r.next.filter(a => a.path !== q && same(a));
  const main = other.filter(a => !a.crossing30);
  const way = q[0], reason = (text) => bad.push([r.s, text]);
  const pair = checkedWays[way];
  if (pair) {
    const target = pair[Number(t.id.endsWith('-b') !== end)];
    if (target) {
      const linked = k === 0 ? t.style.at(r.s).way === String(target)
        : k === 1 && main.some(a => a.type.way === String(target));
      if (!linked) reason('岔尖應接 ' + target);
    } else if (k === 0 || k === 1) reason('中間股誤接正線');
  }
  if (k === -1) {
    const forward = t.id.endsWith('-a');
    const offset = way === 502829429 ? (forward ? 7.36 : -12.04) : (forward ? 9.3 : -18.7);
    if (same(r) || other.length || Math.abs(n.delta - offset) > .8) reason('側線末端錯接');
  } else if (way === 131588126) {
    // 北投南端只接 3 股與 4 股。正線在同一斷面也必須繼續存在。
    const target = k === 3 ? '318835845' : '131588134';
    if (!main.some(a => a.type.way === target)) reason('支線接錯股');
  } else if (k === 0 || k === 1) {
    const center = t.id === 'ntalrt-K-a' && (way === 1137756553 || way === 1137756554);
    if (k === 0 && !center ? !same(r) : !main.length) reason('正線端點未接回');
  } else if (way === 1226066664 && end === t.id.endsWith('-b')) {
    // 臺北車站側短尾軌在圖徵 1226066664 的自由端止，不能誤接任一正線。
    if (same(r) || other.length) reason('短尾軌誤接');
  } else if (!other.some(a => a.crossing30)) reason('中間股斷開');
}

function measure(t, q, rows, list, draw) {
  const L = Math.round((q[1] - t.a.s) / 2) * 2, H = Math.round((q[2] - t.a.s) / 2) * 2;
  draw((L + H) / 2);
  const distance = vertices(list), missing = [], bad = [], rubber = t.id.startsWith('mrt-BR');
  let peak = 0;
  for (let s = L; s <= H; s += 2) {
    const r = rows.find(r => r.s === s && r.next.some(n => n.path === q));
    if (!r) { missing.push(s); continue; }
    const links = r.next.filter(n => n.path === q || n.path === q[0] + '/a' || n.path === q[0] + '/b');
    if (links.length !== (q[3] === 2 ? 3 : 1)) bad.push([s, '股數']);
    if (q[3] !== 2 && (s === L || s === H)) connection(t, q, r, s === H, bad);
    if (q[0] === 502829429) {
      const side = Math.sign(q[5]);
      const neighbor = t.id.endsWith('-a') ? r : r.next.find(a => /^(195696242|195696215)$/.test(a.type.way));
      if (links[0]?.spurOuter30 !== side || neighbor?.spurSide30 !== side) bad.push([s, '護牆未沿外側']);
    }
    if (t.id === 'mrt-BL-a' && q[1] >= 5478 && q[1] < 5851 && t.style.at(s).way !== '198281410') {
      bad.push([s,'海山往亞東醫院通過車誤走袋狀軌']);
    }
    // 單端側線有時接在對向那股。該股在資料中存在，也必須在畫面上全程連續。
    if (q[0] === 1063814138 || q[0] === 502829429) {
      const main = t.id.endsWith('-a') ? r : r.next.find(n => q[0] === 1063814138
        ? n.type.way === '113715493' : /^(195696242|195696215)$/.test(n.type.way));
      if (main) links.push(main);
      else bad.push([s, '側線缺相接正線']);
    }
    for (const n of links) for (const sign of [-1, 1]) {
      const d = sign * (rubber ? 1.4 : ((n === r ? t.style.at(s) : n.type).gauge || 1435) / 2000);
      const err = distance(n.x + d * n.cs, n.y + (rubber ? .2 : .002), n.z - d * n.sn);
      if (!(err < .012)) bad.push([s, sign, err]);
      peak = Math.max(peak, err);
    }
  }
  return { way: q[0], L, H, n: 1 + (H - L) / 2, missing, bad, peak };
}

for (const id of dirIds.filter(id => /^(mrt|krtc|ntalrt|ntdlrt|tymc|tmrt|sanying)-/.test(id))) {
  const last = data(id).legs.length - 1, stats = [];
  const cars = id.startsWith('tymc-') ? vehiclesForLine(id).filter(x => /^airport(local|express)$/.test(x.id)) : [trio(id)[0].v];
  for (const v of cars) for (const mode of ['drive', 'ride']) {
    const p = mode === 'ride' ? open('?line=' + id + '&stop=0&unit=' + v.rideUnit, null)
      : (await journey([{ dirId: id, first: 0, last }], v)).page;
    const api = p.w.RideCrossovers, expected = api.lines[id] ?? [], covered = new Set();
    if (!expected.length) continue;
    const st = p.w.catalog.find(q => q.id === id).stations;
    for (let i = 0; i <= last; i++) {
      const here = q => q[1] < st[i + 1].s && q[2] > st[i].s;
      if (!expected.some(here)) continue;
      const t = p.trip(i), rows = [], original = api.draw;
      api.draw = (trip, section) => { original(trip, section); rows.push(...section); };
      const { list, draw } = await p.build(t, { rails: true });
      for (const q of api.paths(t).filter(here)) {
        covered.add(q[0]);
        stats.push({ id, i, name: t.a.name, mode, car: v.id, ...measure(t, q, rows, list, draw) });
      }
      api.draw = original;
    }
    for (const [way] of expected) if (!covered.has(way)) throw Error(id + ' 未經過 ' + way);
  }
  if (!stats.length) continue;
  if (out) fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(stats));
  const faults = stats.filter(r => r.missing.length || r.bad.length);
  console.log(id, stats.length, '個方向及車種案例', faults.length ? faults.map(r => [r.way, r.missing.length, r.bad.length]) : '通過');
  if (faults.length) process.exitCode = 1;
}

// Y 形岔（大橋頭外往蘆洲、往迴龍）：另一支的兩條鋼軌從岔尖一路畫到洞裡，越離越遠；兩支的列車都不撞到牆、柱、端牆，兩側的洞壁貼著各自那一支。
const ENVELOPE = [-1.5, 0, 1.5].flatMap(x => [.9, 2, 3.5].map(y => [x, y]));
function solids(list, rows) {
  const cells = new Map(), box = [Math.min(...rows.map(r => r.x)) - 45, Math.max(...rows.map(r => r.x)) + 45, Math.min(...rows.map(r => r.z)) - 45, Math.max(...rows.map(r => r.z)) + 45];
  for (const sec of list.filter(o => o.name === 'section' && o.visible)) {
    sec.updateMatrixWorld(true);
    sec.traverseVisible(o => {
      if (!o.isMesh || o.name === 'rail' || o.name === 'slab') return;
      const V = o.geometry.attributes.position, I = o.geometry.index, count = I?.count ?? V.count;
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        const own = o.isInstancedMesh ? [...Array(V.count).keys()].map(i => put(o.instanceMatrix.array.subarray(k * 16, k * 16 + 16), V.getX(i), V.getY(i), V.getZ(i))) : null;
        const at = i => own ? put(o.matrixWorld.elements, ...own[i]) : put(o.matrixWorld.elements, V.getX(i), V.getY(i), V.getZ(i));
        if (own && (own[0][0] < box[0] || own[0][0] > box[1] || own[0][2] < box[2] || own[0][2] > box[3])) continue;
        for (let i = 0; i + 2 < count; i += 3) {
          const T = [0, 1, 2].map(j => at(I ? I.getX(i + j) : i + j)), x = T.map(v => v[0]), z = T.map(v => v[2]);
          if (Math.max(...x) < box[0] || Math.min(...x) > box[1] || Math.max(...z) < box[2] || Math.min(...z) > box[3]) continue;
          for (let a = Math.floor(Math.min(...x) / 4); a <= Math.floor(Math.max(...x) / 4); a++) for (let b = Math.floor(Math.min(...z) / 4); b <= Math.floor(Math.max(...z) / 4); b++) {
            const key = a + ',' + b; (cells.get(key) || cells.set(key, []).get(key)).push(T);
          }
        }
      }
    });
  }
  // 從 a 到 b 第一個碰到的面離 a 多遠；沒碰到是無限遠
  return (a, b) => {
    const D = b.map((v, i) => v - a[i]), L = Math.hypot(...D), seen = new Set(); let best = Infinity;
    for (let n = 0, m = Math.ceil(L); n <= m; n++) seen.add(Math.floor((a[0] + D[0] * n / m) / 4) + ',' + Math.floor((a[2] + D[2] * n / m) / 4));
    for (const key of seen) for (const [A, B, C] of cells.get(key) || []) {
      const e = B.map((v, i) => v - A[i]), f = C.map((v, i) => v - A[i]), h = [D[1] * f[2] - D[2] * f[1], D[2] * f[0] - D[0] * f[2], D[0] * f[1] - D[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
      if (Math.abs(det) < 1e-9) continue;
      const s = a.map((v, i) => v - A[i]), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (u < 0 || u > 1) continue;
      const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (D[0] * q[0] + D[1] * q[1] + D[2] * q[2]) / det; if (v < 0 || u + v > 1) continue;
      const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det; if (t > 1e-6 && t <= 1) best = Math.min(best, t * L);
    }
    return best;
  };
}
for (const id of dirIds.filter(id => /^mrt-O_/.test(id))) for (const mode of ['drive', 'ride']) {
  const v = trio(id)[0].v, last = data(id).legs.length - 1;
  const p = mode === 'ride' ? open('?line=' + id + '&stop=0&unit=' + v.rideUnit, null) : (await journey([{ dirId: id, first: 0, last }], v)).page;
  const api = p.w.RideCrossovers, f = api.forks[id], st = p.w.catalog.find(q => q.id === id).stations, i = f ? st.findIndex((q, k) => q.s < f.at && st[k + 1]?.s > f.at) : -1;
  if (i < 0) throw Error(id + ' 沒有大橋頭外的岔');
  const t = p.trip(i), rows = [], original = api.draw, bad = [], far = f.at + f.step * (f.off.length - 1);
  api.draw = (trip, section) => { original(trip, section); if (trip === t) rows.push(...section); };
  const { list, draw } = await p.build(t, { rails: true });
  draw(Math.round(f.at + far) / 2 - t.a.s); api.draw = original;
  const out = Math.sign(f.step), own = new Map(rows.map(r => [r.s, r])), path = [...own.values()].filter(r => (t.a.s + r.s - f.at) * out >= -12 && (far - t.a.s - r.s) * out >= 0).sort((a, b) => (a.s - b.s) * out);
  const hall = p.w.RideBore.plan(t).list.find(z => z.type === 'hall' && z.a < path[20].s && z.b > path[20].s), rail = vertices(list), hit = solids(list, path);
  const inBox = s => hall && s >= hall.a && s <= hall.b, end = out > 0 ? hall?.b : hall?.a, seen = s => (end + out * 22 - s) * out >= 0;
  const fork = path.map(r => ({ r, n: r.next.find(n => n.path === 'fork') })).filter(x => x.n && seen(x.r.s)), pose = (q, x, y) => [q.x + x * q.cs, q.y + y, q.z - x * q.sn];
  if (!hall || Math.abs(hall.b - hall.a - 125) > 4) bad.push('箱涵長度不對');
  if (!(Math.abs(fork[0]?.n.delta) < .15) || !(Math.abs(fork.at(-1)?.n.delta) > 12)) bad.push('沒有從本股分到另一個洞');
  fork.forEach(({ n, r }, k) => {
    if (k && Math.abs(r.s - fork[k - 1].r.s) !== 2) bad.push(r.s + ' 另一支中斷');
    if (k && !(Math.abs(n.delta) > Math.abs(fork[k - 1].n.delta))) bad.push(r.s + ' 沒有越離越遠');
    for (const g of [-.7175, .7175]) if (!(rail(...pose(n, g, .002)) < .012)) bad.push(r.s + ' 另一支缺鋼軌');
  });
  for (const [name, line] of [['本股', path.filter(r => seen(r.s))], ['另一支', fork.map(x => x.n)]]) line.forEach((q, k) => {
    const next = line[k + 1];
    for (const [x, y] of next ? ENVELOPE : []) if (hit(pose(q, x, y), pose(next, x, y)) < Infinity) bad.push(`${q.s} ${name}被牆擋住`);
    // 洞壁要在列車外面、而且就在旁邊；箱涵裡只有外側是牆。兩格之間量，避開網格的接縫
    for (const side of next ? [-1, 1] : []) {
      const at = x => { const a = pose(q, x, 2), b = pose(next, x, 2); return a.map((v, i) => v + .37 * (b[i] - v)); }, d = hit(at(0), at(side * 6)), outer = inBox(q.s) ? Math.sign(name === '本股' ? -f.off.at(-1) : f.off.at(-1)) === side : true;
      if (d < 1.9 || (outer && d > 3.3 && Math.abs(q.s - end) > 2)) bad.push(`${q.s} ${name}${side > 0 ? '右' : '左'}牆 ${d.toFixed(2)} m`);
    }
  });
  console.log(id, mode, t.a.name + '－' + t.b.name, `岔 ${fork.length * 2 - 2} m、橫距 ${fork[0]?.n.delta.toFixed(2)}→${fork.at(-1)?.n.delta.toFixed(2)} m`, bad.length ? [bad.length, ...new Set(bad)].slice(0, 12) : '通過');
  if (bad.length) process.exitCode = 1;
}
