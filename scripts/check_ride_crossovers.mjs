// node scripts/check_ride_crossovers.mjs [方向前綴] [--part 1/6] [--out 資料夾]
// 實建車窗路段，從 Three.js 的 rail 頂點核對兩條鋼軌。包含岔尖、剪式另一臂與袋形軌中段。
import fs from 'node:fs';
import path from 'node:path';
import { open, journey, trio, data, dirIds, vehiclesForLine, value } from './check_drive_platforms.mjs';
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
