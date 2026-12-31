import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUPLICATE_ROUTE_SOURCES } from './build_station_transfers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const out = { generated: new Date().toISOString().slice(0, 10), systems: {}, routes: {}, trainTypes: {} };

const sources = {
  tra_sched: null,
  thsr_sched: 'THSR',
  afr_sched: 'AFR',
  mrt: ['TRTC', 'NTMC'],
  tymc: 'TYMC',
  ntdlrt: 'NTDLRT',
  ntalrt: 'NTALRT',
  sanying: 'SANYING',
  krtc: ['KRTC', 'KLRT'],
  tmrt: 'TMRT',
};

function addStation(sys, zh, en, ja) {
  if (!zh) return;
  const bucket = out.systems[sys] || (out.systems[sys] = {});
  bucket[zh] = { en: en || zh, ja: ja || zh };
}
function rows(rel, key) {
  const raw = read(rel);
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw[key])) return raw[key];
  return [];
}

// 同一條實體線在兩個 TDX 營運商各有一份時（2026-09-12 起 TDX 把三鶯線同時掛在 NTMC 底下），
// i18n 必須跟 build_station_transfers.mjs 擇同一邊，共用那張具名表。不擇邊的後果不是重複而已：
// 被排除的那份會把站名灌進**另一個系統**的字典（NTMC ⇒ mrt 台北捷運），而且日文退回中文
// ——12 站有 6 站的正確日文只存在於 docs/i18n/ja_station_names.json 的 SANYING 那一份
// （長寿山／横渓／鶯歌駅／国華／鶯桃福徳）。
const excludedLineIds = op => new Set(Object.keys(DUPLICATE_ROUTE_SOURCES)
  .filter(key => key.startsWith(`${op}:`)).map(key => key.slice(op.length + 1)));

function excludedStationIds(op) {
  const lines = excludedLineIds(op);
  if (!lines.size) return new Set();
  const kept = new Set(), dropped = new Set();
  for (const line of rows(`data/tdx/${op}_StationOfLine.json`, 'StationOfLines')) {
    const target = lines.has(String(line.LineID)) ? dropped : kept;
    for (const member of line.Stations || []) target.add(String(member.StationID));
  }
  // 同時也屬於保留路線的站要留著（共站不是重複）
  for (const id of kept) dropped.delete(id);
  return dropped;
}

function stationRows(op) {
  const drop = excludedStationIds(op);
  return rows(`data/tdx/${op}_Station.json`, 'Stations')
    .filter(station => !drop.has(String(station.StationID)));
}

for (const [sys, rawOps] of Object.entries(sources)) {
  for (const op of rawOps == null ? [] : (Array.isArray(rawOps) ? rawOps : [rawOps])) {
    for (const st of stationRows(op)) {
      const n = st.StationName || {};
      addStation(sys, n.Zh_tw, n.En, n.Ja);
    }
  }
}

// 台鐵官方官網補 TDX 沒有的日文；高捷、林鐵、三鶯補官方／已決定的 fallback。
const tra = read('docs/i18n/tra_station_names.json').stations;
for (const n of Object.values(tra)) addStation('tra_sched', n.zh, n.en, n.ja);
const supplements = read('docs/i18n/ja_station_names.json').operators;
const supplementalSystems = { TRA: 'tra_sched', KRTC: 'krtc', KLRT: 'krtc', AFR: 'afr_sched', SANYING: 'sanying' };
for (const [op, sys] of Object.entries(supplementalSystems)) {
  for (const n of Object.values(supplements[op].stations)) addStation(sys, n.zh, n.en, n.ja);
}
// 1001「臺北-環島」的官方日文「台北サラウンドアイランド」是機翻（tra_station_names.json _caveats），
// 字數偏長 → 日文改為簡短好懂的「台北（台湾一周）」；英文照官方。
const traLoopTerminus = out.systems.tra_sched?.['臺北-環島'];
if (!traLoopTerminus) throw new Error('台鐵站名表找不到「臺北-環島」，日文覆寫沒有套上');
traLoopTerminus.ja = '台北（台湾一周）';

function lineRows(op) {
  const drop = excludedLineIds(op);
  return rows(`data/tdx/${op}_Line.json`, 'Lines').filter(line => !drop.has(String(line.LineID)));
}
function addRoute(sys, zh, en, ja) {
  if (!zh) return;
  const bucket = out.routes[sys] || (out.routes[sys] = {});
  bucket[zh] = { en: en || zh, ja: ja || zh };
}
const lineSources = { thsr_sched: [], afr_sched: ['AFR'], mrt: ['TRTC', 'NTMC'], tymc: ['TYMC'], ntdlrt: ['NTDLRT'], ntalrt: ['NTALRT'], krtc: ['KRTC', 'KLRT'], tmrt: ['TMRT'] };
for (const [sys, ops] of Object.entries(lineSources)) {
  for (const op of ops) for (const line of lineRows(op)) {
    const n = line.LineName || {};
    addRoute(sys, n.Zh_tw, n.En, n.Ja);
  }
}

// 台糖五分車不在 TDX：站名、線名在這裡維護（橋頭是車牌上的線名，不是車站）。
for (const [zh, [en, ja]] of Object.entries({ '溪湖': ["Xihu", "渓湖"], '草埔': ["Caopu", "草埔"], '蒜頭': ["Suantou", "蒜頭"], '故宮南院': ["Palace Museum Southern Branch", "故宮南院"], '五分車高鐵站': ["Sugar Railway HSR Stop", "五分車高鉄駅"], '烏樹林': ["Wushulin", "烏樹林"], '新頂埤': ["Xindingpi", "新頂埤"], '新營': ["Xinying", "新営"], '中興': ["Zhongxing", "中興"], '火燒店': ["Huoshaodian", "火焼店"], '花卉中心': ["Flower Center", "花卉センター"], '捷運橋頭糖廠': ["MRT Ciaotou Sugar Refinery", "MRT橋頭製糖工場"], '橋頭': ["Ciaotou", "橋頭"] })) addStation('tsc_sched', zh, en, ja);
for (const [zh, [en, ja]] of Object.entries({ '溪湖線': ["Xihu Line", "渓湖線"], '蒜頭－故宮南院': ["Suantou–Palace Museum Southern Branch", "蒜頭－故宮南院"], '蒜頭高鐵線（暫停行駛）': ["Suantou–HSR Line (suspended)", "蒜頭高鉄線（運休中）"], '烏樹林線': ["Wushulin Line", "烏樹林線"], '新營線': ["Xinying Line", "新営線"], '橋頭線': ["Ciaotou Line", "橋頭線"] })) addRoute('tsc_sched', zh, en, ja);

// TDX 目前缺這些公開線名的 En／Ja；採營運者既有對外名稱，未有官方日文者退回中文。
Object.assign(out.routes.krtc ||= {}, {
  '紅線': { en: 'Red Line', ja: '赤線' },
  '橘線': { en: 'Orange Line', ja: 'オレンジ線' },
  '環狀輕軌': { en: 'Circular Light Rail', ja: 'ライトレール環状線' },
});
addRoute('sanying', '三鶯線', 'Sanying Line', '三鶯線');
addRoute('thsr_sched', '高鐵', 'Taiwan High Speed Rail', '台湾高速鉄道');

Object.assign(out.trainTypes, {
  '其他': { en: 'Other', ja: 'その他' },
  '區間快': { en: 'Fast Local', ja: '区間快速' },
  '區間車': { en: 'Local Train', ja: '区間車' },
  '自強': { en: 'Tze-Chiang Limited Express', ja: '自強号' },
  '莒光/復興': { en: 'Chu-Kuang / Fu-Hsing', ja: '莒光号／復興号' },
  '高鐵': { en: 'High Speed Rail', ja: '高速鉄道' },
  '阿里山號': { en: 'Alishan Express', ja: '阿里山号' },
  '森里號': { en: 'Evi Train', ja: '森里号' },
  '神木線': { en: 'Shenmu Line', ja: '神木線' },
  '沼平線': { en: 'Zhaoping Line', ja: '沼平線' },
  '祝山線': { en: 'Zhushan Line', ja: '祝山線' },
  '五分車': { en: 'Sugar Train', ja: '五分車' },
  '勝利號': { en: 'Victory Railcar', ja: '勝利号' },
});

for (const key of ['systems', 'routes']) {
  for (const value of Object.values(out[key])) {
    const sorted = Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b, 'zh-Hant')));
    for (const k of Object.keys(value)) delete value[k];
    Object.assign(value, sorted);
  }
}

const targetDir = path.join(root, 'i18n');
fs.mkdirSync(targetDir, { recursive: true });
fs.writeFileSync(path.join(targetDir, 'stations.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`i18n/stations.json：${Object.values(out.systems).reduce((n, x) => n + Object.keys(x).length, 0)} 筆系統站名`);
