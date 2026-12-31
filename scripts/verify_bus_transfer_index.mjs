#!/usr/bin/env node

import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { activeRailStations, stableRailId } from './build_bus_transfer_index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(path.join(ROOT, 'data', 'bus_transfer_stations.json'), 'utf8'));
const schedule = JSON.parse(readFileSync(path.join(ROOT, 'data', 'tra_schedule.json'), 'utf8'));
const stationInfo = JSON.parse(readFileSync(path.join(ROOT, 'data', 'tra_station_info.json'), 'utf8'));
let failures = 0;
const check = (name, fn) => {
  try { fn(); console.log(`PASS ${name}`); }
  catch (error) { failures += 1; console.error(`FAIL ${name} — ${error.message}`); }
};
const stnKey = name => String(name).replace(/臺/g, '台').replace(/\s*\([^)]*\)\s*$/, '').trim();
const infoByName = new Map(Object.entries(stationInfo).flatMap(([key, value]) => [[stnKey(key), value], [stnKey(value.name), value]]));
const scheduleNames = [...new Set(schedule.trains.flatMap(train => train.stops.map(stop => stop.name)))];
const scheduleKeys = new Set(scheduleNames.map(stnKey));
const nearbyAliasBase = name => {
  const key = stnKey(name);
  const dash = key.indexOf('-');
  if (dash <= 0 || !scheduleKeys.has(key.slice(0, dash))) return name;
  const alias = infoByName.get(key);
  const base = infoByName.get(key.slice(0, dash));
  if (!alias || !base) return name;
  const avgLatRad = ((Number(alias.lat) + Number(base.lat)) / 2) * Math.PI / 180;
  const dy = (Number(alias.lat) - Number(base.lat)) * 111_320;
  const dx = (Number(alias.lon) - Number(base.lon)) * 111_320 * Math.cos(avgLatRad);
  return Math.hypot(dx, dy) <= 200 ? base.name : name;
};
const physicalNames = [...new Set(scheduleNames.map(nearbyAliasBase))];
const expectedRailStations = activeRailStations();
const stationProducts = Object.fromEntries(Object.entries(manifest.stations).map(([id, meta]) => {
  const assetPath = path.join(ROOT, meta.asset);
  assert(existsSync(assetPath), `${id} 缺 ${meta.asset}`);
  return [id, { meta, assetPath, data: JSON.parse(readFileSync(assetPath, 'utf8')) }];
}));

check('資料契約明示軌島全部客運鐵路站、使用者點開觸發、沒有 polling', () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.coverage, 'all_active_rail_stations');
  assert.equal(manifest.trigger, 'user_open_only');
  assert.equal(manifest.polling, false);
  assert.equal(manifest.stationCount, Object.keys(manifest.stations).length);
});

// 2026-10-02 平鎮臨時站（10/3 啟用）進班表與索引：240→241、239→240、541→542。
check('目前班表的 240 座實體台鐵客運站全部有唯一索引，別名站、維修基地與已停靠站不混入', () => {
  assert.equal(scheduleNames.length, 241);
  assert.equal(physicalNames.length, 240);
  const expectedIds = physicalNames.map(name => {
    const info = infoByName.get(stnKey(name));
    assert(info, `班表站 ${name} 缺 tra_station_info`);
    return `TRA:${info.id}`;
  }).sort();
  assert.deepEqual(Object.keys(manifest.stations).filter(id => id.startsWith('TRA:')).sort(), expectedIds);
  for (const forbidden of ['TRA:1001', 'TRA:1998', 'TRA:5170', 'TRA:5998', 'TRA:5999', 'TRA:7140']) {
    assert(!manifest.stations[forbidden], `非目前客運停靠站 ${forbidden} 混入`);
  }
});

check('高鐵、林鐵、糖鐵與七組捷運輕軌的 314 座地圖實體站全進索引，合計 554 站', () => {
  assert.equal(expectedRailStations.length, 554);
  assert.equal(manifest.stationCount, expectedRailStations.length);
  assert.deepEqual(Object.keys(manifest.stations).sort(), expectedRailStations.map(station => station.id).sort());
  assert.deepEqual(manifest.systemCounts, {
    afr_sched: 21, krtc: 75, mrt: 119, ntalrt: 9, ntdlrt: 14,
    sanying: 12, thsr_sched: 12, tmrt: 18, tra_sched: 240, tsc_sched: 12, tymc: 22,
  });
  for (const id of ['THSR:0990', 'TRTC:BL01', 'TYMC:A1', 'TMRT:G0', 'KRTC:R3', 'KLRT:C1',
    'NTALRT:K01', 'NTDLRT:V01', 'SANYING:LB01', 'AFR:360', 'TSC:QIAOTOU2']) assert(manifest.stations[id], `缺少 ${id}`);
  // 官方共站表尚未收錄／座標差距超過嚴格閘門的站，也必須有穩定 fallback，不得整站消失。
  // 判準綁「這一站有沒有進索引」，不綁「它走的是哪一條路」：2026-09-12 廣慈/奉天宮就是這樣紅過
  // 一次——TDX 09-10 上架 TRTC:R01 之後它改走官方 id，站好端端在索引裡，判準卻因為找不到
  // fallback id 而紅。那是判準過期，不是產品回歸。
  const fallbackControls = [];
  for (const [system, name] of [['mrt', '廣慈/奉天宮'], ['ntalrt', '台北小城'], ['krtc', '灣仔內(大順鼎山)']]) {
    const station = expectedRailStations.find(item => item.appSystem === system && item.name === name);
    assert(station, `${system} ${name} 整站從索引消失`);
    assert(manifest.stations[station.id], `${system} ${name} 不在 manifest（id=${station.id}）`);
    if (!station.id.startsWith('RI:')) continue;
    assert.equal(station.id, stableRailId(system, name), `${system} ${name} 的 fallback id 不穩定`);
    fallbackControls.push(`${system}/${name}`);
  }
  // 正向對照：fallback 這條路要真的還有站在走，否則上面那圈只是在驗官方 id，
  // fallback 壞掉時會靜靜地全綠。全部都升上官方 id 的那天要換一站當控制，不是刪掉這條。
  assert(fallbackControls.length > 0,
    'fallback 路徑已經沒有任何站在走，這組控制失去意義：請改挑一個目前沒有官方共站記錄的站');
});

check('每站獨立檔案且不超過 128 KiB，全臺索引總量不超過 12 MiB', () => {
  let total = 0;
  const systemDates = {};
  for (const [id, product] of Object.entries(stationProducts)) {
    const bytes = statSync(product.assetPath).size;
    total += bytes;
    assert(bytes <= 128 * 1024, `${id} 單站索引 ${bytes} bytes 過大`);
    assert.equal(product.data.station.id, id);
    // 單補一個系統（--only）時那幾站比總表新；同一系統一定是同一次產生
    assert(product.data.generatedAt >= manifest.generatedAt, `${id} 比總表舊`);
    const system = product.data.station.appSystem;
    assert.equal(product.data.generatedAt, systemDates[system] ||= product.data.generatedAt, `${system} 各站不是同一次產生`);
    assert.equal(product.data.coverage, manifest.coverage);
  }
  assert(total <= 12 * 1024 * 1024, `全臺分站索引 ${total} bytes 過大`);
});

check('每個 scope 最多 24 個 StopUID，所有站牌都在 600 公尺內且 routeStops 可解析', () => {
  let indexed = 0;
  let withoutStops = 0;
  for (const { data } of Object.values(stationProducts)) {
    const station = data.station;
    assert.equal(station.radiusM, 600);
    assert.equal(station.nearbyStopCount, station.scopes.reduce((sum, scope) => sum + scope.stops.length, 0));
    if (station.coverageState === 'no_nearby_stops') {
      withoutStops += 1;
      assert.equal(station.nearbyStopCount, 0);
      assert.deepEqual(station.scopes, []);
      continue;
    }
    indexed += 1;
    assert.equal(station.coverageState, 'indexed');
    assert(station.nearbyStopCount > 0);
    for (const scope of station.scopes) {
      assert(scope.scope === 'InterCity' || scope.scope.startsWith('City/'), `${station.name} scope 非法`);
      assert(scope.stops.length > 0, `${station.name}/${scope.scope} 空 scope 未濾除`);
      assert(scope.stops.length <= 24, `${station.name}/${scope.scope} 超過 24 個 StopUID`);
      const refs = new Set(scope.routeRefs.map(ref => ref.key));
      assert.equal(refs.size, scope.routeRefs.length, `${station.name}/${scope.scope} route ref 重複`);
      for (const stop of scope.stops) {
        assert(stop.access.straightLineM <= 600, `${station.name}/${stop.stopUid} 距離 ${stop.access.straightLineM}m`);
        assert.equal(stop.access.includesIndoor, false);
        assert(stop.routeStops.length > 0, `${station.name}/${stop.stopUid} 沒有路線`);
        for (const routeStop of stop.routeStops) {
          assert(refs.has(routeStop.routeKey), `${station.name}/${stop.stopUid} 指向不存在的 ${routeStop.routeKey}`);
          assert(routeStop.stopSequence == null || Number.isFinite(routeStop.stopSequence), `${station.name}/${stop.stopUid} 站序不是數字`);
        }
      }
    }
  }
  assert(indexed >= 500, `只有 ${indexed} 個營運站有附近公車索引`);
  assert(indexed + withoutStops === manifest.stationCount);
});

check('臺南現行靜態資料有 102、沒有退役 2；臺北的 2 路不被跨城市誤殺', () => {
  const routeNames = stationId => stationProducts[stationId].data.station.scopes.flatMap(scope => scope.routeRefs.map(ref => `${scope.scope}|${ref.routeName}`));
  const tainan = routeNames('TRA:4220');
  assert(tainan.includes('City/Tainan|102'), '臺南車站附近索引缺現行 102');
  assert(!tainan.includes('City/Tainan|2'), '臺南車站附近索引混入退役 2');
  assert(routeNames('TRA:1000').includes('City/Taipei|2'), '臺北仍在營運的 2 路被路線名稱誤殺');
});

check('所有路線／站牌必要識別欄位完整', () => {
  assert(Number.isFinite(Date.parse(manifest.generatedAt)));
  for (const { data } of Object.values(stationProducts)) for (const scope of data.station.scopes) {
    for (const stop of scope.stops) assert(stop.stopUid && stop.stopName && Number.isFinite(stop.position.lat) && Number.isFinite(stop.position.lon));
    for (const ref of scope.routeRefs) assert(ref.key && ref.scope === scope.scope && ref.routeUid && ref.routeName);
  }
});

console.log(`RESULT failures=${failures} status=${failures ? 'RED' : 'GREEN'}`);
process.exit(failures ? 1 : 0);
