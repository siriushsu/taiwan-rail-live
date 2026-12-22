// 台鐵不停靠站秒數校正。用網頁實作和真實班表，配固定的官方站號及誤點事件；不連線。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInContext } from 'node:vm';
import { makeSandbox } from './build_run_profiles.mjs';
import { extract, loadIndexSource } from './lib/extract_from_index.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = join(root, 'index.html');
const read = key => JSON.parse(readFileSync(join(root, 'data', key + '.json'), 'utf8'));
const ctx = makeSandbox(page);
ctx.IS_NATIVE_APP = false;
ctx.window = {};
const names = [
  'photoRide', 'BLOCK_SNAP_SEC', 'schedWrapT', '_clockSkewSamples', 'CLOCK_SKEW_WARN_MS', 'clockSkewMs', 'clockSkewBad', 'liveFresh', 'BLOCK_SYS', '_blockHold', 'blockKeyOf', 'blockHoldSec',
  'isPlayTrain', 'TRA_CAL_NONE', 'traCalOf', '_easedShift', '_traGateEp', 'TRA_MOTION_MIN_RATE',
  'TRA_MOTION_MAX_RATE', 'TRA_SNAP_RISE_SEC', 'TRA_MOTION_PROFILE', 'gateEpoch', 'bigRise', 'easedShift',
  '_traStrike', 'evalTraAnomaly', '_traPrime', 'traObservationNow', 'liveDataAgeMs', 'liveActive', '_traLiveStationObs', '_traLiveStationRevision',
  'traLiveTrain', 'traLiveSourceSec', 'traLiveStationEvent', 'traLiveRowRank', 'preferTraLiveRow', 'traOpeningService', 'traLateRun', 'traInferMode',
  'applyTraLivePayload', 'reportedPlatform', 'liveDelaySec', '_traCrowd', 'traStnKey', 'nowSecOfDay'
];
// 本檢查只驗通過時鐘與缺列沿用；站內待避推定另有重播量測，這裡關掉。
ctx.TRA_INFER = '';
runInContext(extract(loadIndexSource(page), names), ctx);
const stations = read('tra_station_info'), schedule = read('tra_schedule_dense');
const lines = Object.values(read('bounty_units').lines).filter(l => l.sys === 'tra_sched')
  .map(l => new Map(l.stations.map(x => [ctx.traStnKey(x.name), x.d])));
const station = s => stations[ctx.traStnKey(s.name)]?.id;
const examples = new Map();
for (const train of schedule.trains) {
  const tr = { ...train, sys: 'tra_sched', _rday: schedule.date };
  const calibrated = !!ctx.traCalOf(tr).under;
  for (let i = 1; i + 1 < tr.stops.length; i++) {
    const a = tr.stops[i - 1], b = tr.stops[i];
    if (b.stop !== false || a.depSec < 3600 || b.depSec > 82000 || b.depSec - a.depSec < 60 ||
        b.depSec - a.depSec > 1200 || !station(a) || !station(b) || station(a) === station(b)) continue;
    // 五組過站回報從最早一組的前一秒到最晚一組後 60 秒，都要在行駛中。
    // 若已停在下一站，車身不動即可吸收誤點，另以下方中壢案例驗證。
    const from = b.depSec - 80 - 1, to = b.depSec + 100 + 60;
    if (from < tr.stops[0].depSec || to > tr.stops.at(-1).arrSec ||
        tr.stops.some(s => s.stop !== false && s.depSec > s.arrSec && s.depSec >= from && s.arrSec <= to)) continue;
    const dir = lines.map(m => Math.sign(m.get(ctx.traStnKey(b.name)) - m.get(ctx.traStnKey(a.name)))).find(x => x);
    const key = dir + '/' + calibrated;
    if (dir && !examples.has(key)) examples.set(key, { dir, tr, a, b });
  }
  if (examples.size === 4) break;
}
assert.equal(examples.size, 4, '需有兩方向各一班區間車及其他車種的真實過站車次');
const midnight = Date.parse(schedule.date + 'T00:00:00+08:00');
ctx.tzOffsetSec = () => 28800;
ctx.Date = { now: () => midnight + ctx.state.simSec * 1000, parse: Date.parse };
ctx.performance = { now: ctx.Date.now };
{
  const stops=[{arrSec:55500},{depSec:81000}];
  const now=midnight+900000, src=86400+790;
  const previous=ctx.state.wallDay;
  ctx.state.wallDay=schedule.date;
  const accept=()=>ctx.traOpeningService(stops,src,now,125);
  assert(!accept(),'沒有前夜名冊時不可套用');
  stops._rosterDay=schedule.date; stops._noPrevWrap=false;
  assert(accept(),'來源及首開時間都落在同一班次內');
  assert(!ctx.traOpeningService(stops,src,now+1300000,125),'到達終點後不得在缺報時重新出現');
  assert(!ctx.traOpeningService(stops,-60,now,125),'不可沿用下一日班次');
  stops._noPrevWrap=true;
  assert(!accept(),'昨夜未開行');
  stops._noPrevWrap=false;stops._rosterDay='other';
  assert(!accept(),'過期名冊');
  ctx.state.wallDay=previous;
}
Object.assign(ctx.state, { stnInfoMap: stations, mode: 'sched', schedSystems: [{ id: 'tra_sched', live: true }] });
const reset = runInContext(`() => {
  _traLiveStationObs.clear(); _easedShift.clear(); _blockHold.clear(); _traGateEp.on = false;
  _traGateEp.ep = 0; _traGateEp.at = 0; liveActive.memo = null;
}`, ctx);
// 跨夜途中已超過表定終到。缺報時不應把未清的誤點當成準點，往前加速。
{
  const no='3297', stops=[['隆田',84420,84480],['善化',85080,85140],['臺南',86460,86460]]
    .map(([name,arrSec,depSec])=>({name,arrSec,depSec,stop:true}));
  const t={train:no,sys:'tra_sched',_rday:schedule.date,stops};
  function series(when,idx,delay,limit,skip=0) {
    reset();ctx.state.live=null;ctx.state.trains=[t];
    for(let k=0;k<=limit;k++) {
      if(k===skip && k)continue;
      ctx.state.simSec=when+k*60;
      const row={no,sta:station(stops[idx]),status:2,delay};
      ctx.applyTraLivePayload({at:new Date(ctx.Date.now()).toISOString(),trains:[k?{...row,no:'other'}:row]});
      if(k)assert(!ctx.state.live.obs.has(no),'缺列時不可補出站況');
    }
    return ctx.state.live.carry.has(no);
  }
  assert(series(95160,0,174,16),'02:26 隆田晚 174 分，缺報 16 分鐘仍未到推算終點');
  assert(series(95160,0,174,29),'03:00 前沿用');
  assert(!series(95160,0,174,30),'終到後不再延用');
  assert(!series(95160,2,174,16),'終點回報不延長');
  assert(!series(95160,0,250,16),'扣回誤點早於始發不延長');
  // 來源常在表定終到那一刻把仍誤點的車除列。最後一筆在表定終到前、誤點 15 分：推算終到 00:16。
  assert(series(86340,0,15,6),'表定終到已過、依誤點還沒到終點時繼續沿用');
  assert(series(86340,0,15,16),'推算終到前沿用');
  assert(!series(86340,0,15,18),'推算終到後不再沿用');
  assert(!series(85500,0,5,6),'行程內缺列仍只沿用五分鐘');
}
for (const { dir, tr, a, b } of examples.values()) {
  const no = String(tr.train);
  const start = () => {
    reset();
    ctx.state.trains = [tr]; ctx.state.live = null;
    tr._rday = schedule.date;
  };
  const send = (s, at, delay = 1, status = 2) => {
    ctx.state.simSec = at;
    ctx.applyTraLivePayload({ at: new Date(ctx.Date.now()).toISOString(), trains: [{ no, sta: station(s), status, delay }] });
    return ctx.state.live.obs.get(no);
  };
  const tick = sec => { ctx.state.simSec = sec; return ctx.liveDelaySec(tr); };
  // 前一輪準點，突然收到五分鐘誤點。占用狀態不應影響該車誤點。
  const savedPhysical=ctx.window.railIslandPhysical, savedPos=ctx.trainPosAt;
  for (const occupied of [true,false]) {
    let checked=0;
    ctx.trainPosAt=(train,s)=>({train,s});
    ctx.window.railIslandPhysical={protectTracks:{occupiedAt(train,p,now) {
      checked++;
      assert.equal(p.s,now-300);
      return occupied;
    }}};
    const at=a.depSec+50;
    start(); send(a,at-60,0); tick(at-60);
    assert.equal(tick(at-1),0);
    send(a,at,5);
    assert.equal(tick(at),300, "位置立即採用五分鐘誤點");
    assert.equal(checked,0, "不可為了選股查詢而改變本車時鐘");
    assert.equal(ctx.state.live.map.get(no),5);
  }
  ctx.window.railIslandPhysical=savedPhysical; ctx.trainPosAt=savedPos;
  if (ctx.traCalOf(tr).under) {
    // 同班次短暫缺列的五分鐘內，沿用上一次的站碼和整分。不能額外加回 29 秒或製造換站。
    const at = a.depSec + 240;
    const missed = sec => {
      ctx.state.simSec = sec;
      ctx.applyTraLivePayload({ at: new Date(ctx.Date.now()).toISOString(),
        trains: [{ no: 'other', sta: station(a), delay: 0, status: 2 }] });
      assert(!ctx.state.live.obs.has(no));
    };
    start(); send(a, at, 4);
    assert.equal(tick(at), 240);
    for (let dt = 60; dt <= 300; dt += 60) {
      missed(at + dt);
      assert(ctx.state.live.carry.has(no));
      assert.equal(tick(at + dt), 240);
    }
    start(); send(a, at, 4); tick(at); missed(at + 60);
    assert.equal(tick(at + 150), 240, '缺列沿用在兩包之間維持 90 秒（同 App）');
    assert.equal(tick(at + 151), 0, '超過 90 秒沒有新包就回到班表');
    start(); send(a, at, 4); tick(at);
    for (let dt = 60; dt <= 300; dt += 60) missed(at + dt);
    missed(at + 360);
    assert(!ctx.state.live.carry.has(no));
    assert.equal(tick(at + 360), 0, '缺列超時後即回到班表');
    start(); send(a, at, 4); tick(at); missed(at + 60);
    tr._rday = 'next';
    assert.equal(tick(at + 60), 0, '上個營運日的暫存誤點不得套給同號車');
    start(); send({ name: '未知站' }, at, 4);
    assert.equal(tick(at), 240, '同日 TDX 已提供誤點，無法比對站號也不加秒');
    missed(at + 60);
    assert.equal(tick(at + 60), 240, '無法比對站號的舊回報，缺列時也只沿用 TDX 分鐘數');
    start(); send(a, at, 4); tick(at); missed(at + 60); tick(at + 60);
    send(a, at + 120, 0);
    assert(!ctx.state.live.carry.has(no), '收到準點回報就解除沿用');
    assert.equal(tick(at + 120), 0, '準點回報即刻生效');
  }
  for (const [lag, expected] of [[-80, -29], [7, -14], [27, 0], [47, 14], [100, 29]]) {
    start();
    const at = b.depSec + 60 + lag;
    const prior = at - 60;
    send(a, prior); assert.equal(tick(prior), 60);
    tick(at - 1);
    const obs = send(b, at);
    assert.equal(obs.passSec, expected);
    assert.equal(ctx.state.live.map.get(no), 1);
    let old = 60;
    for (let i = 0; i <= 60; i++) {
      const sec = tick(at + i);
      assert.equal(Math.round(sec / 60), 1, '不得改變顯示的整分');
      assert.equal(sec, 60, '過站推測秒數不得移動本車時鐘');
      assert.equal(tick(at + i), sec, '同一格內定位應一致');
      old = sec;
    }
    assert.equal(old, 60);
    const repeat = send(b, at + 60);
    assert.equal(repeat.passSec, expected, '重複資料不重新推算通過時間');
    assert.equal(repeat.passAt, midnight + 1000 * at, '重複資料不能續期');
    assert.equal(tick(at + 300), old);
    tick(at + 301);
    assert.equal(tick(at + 360), 60, '過期前後皆維持官方整分');
  }
  // 先從一分回到準點，再於同一站增加誤點。
  const onTime=b.depSec+27;
  start(); send(a,onTime-60,1); tick(onTime-60);
  assert.ok(send(b,onTime,0).anchored);
  assert.equal(tick(onTime),0);
  assert.equal(send(b,onTime+60,1).snapToken,0,'同一站續報不重用換站標記');
  assert.equal(tick(onTime+60),60,'續報也須立即反映晚一分鐘');
  assert.equal(tick(onTime+61),60);
  const eventT = b.depSec + 60 + 47;
  start(); ctx.IS_NATIVE_APP = true; send(a, eventT - 60);
  assert.equal(send(b, eventT).passSec, null, '舊原生橋接不啟用不停靠站的秒數修正');
  ctx.IS_NATIVE_APP = false;
  start(); assert.equal(send(b, eventT).passSec, null, '首輪不能冒充換站');
  start(); send(a, eventT - 20); assert.equal(send(b, eventT, 1, 1).passSec, null, '非離站資料');
  start(); send(a, eventT - 20); assert.equal(send(b, b.depSec + 241).passSec, null, '過站偏離過大');
  start(); send(a, eventT - 160); assert.equal(send(b, eventT).passSec, null, '中斷後不推定首次通過');
  start(); send(a, eventT - 120);
  ctx.applyTraLivePayload({ at: new Date(midnight + 1000 * (eventT - 60)).toISOString(), trains: [] });
  assert.equal(send(b, eventT).passSec, null, '缺一輪直接放棄');
  start(); send(a, eventT + 60); assert.equal(send(b, eventT).passSec, null, '不能使用時間倒退的快照');
  start(); send(b, eventT - 30); assert.equal(send(a, eventT).passSec, null, '不接受逆站序');
  start(); send(a, eventT - 30); send(b, eventT);
  assert.equal(send(b, eventT - 1).passAt, midnight + 1000 * eventT, '舊快照不能覆寫較新的狀態');
  const t = b.depSec + 60 + 7;
  start(); send(a, t - 60); assert.equal(send(b, t).passSec, -14);
  send(a, t - 60, 4);
  assert.equal(ctx.state.live.map.get(no), 1, '晚到的舊列不能蓋掉官方誤點');
  const again = send(b, t + 60);
  assert.equal(again.passSec, -14, '退序後的同站通報不能重算過站秒數');
  assert.equal(again.passAt, midnight + t * 1000, '退序後同站通報不能續期');
  start(); send(a, eventT - 20); tr._rday = 'next'; assert.equal(send(b, eventT).passSec, null, '跨營運日');
  start(); send(a, eventT - 20); b._plannedDwell = true;
  assert.equal(send(b, eventT).passSec, null, '預排待避不套用'); delete b._plannedDwell;
  start(); send(a, eventT - 20); send(b, eventT);
  assert.equal(send(b, eventT + 60, 2).passSec, null, '誤點變動時不可沿用舊修正');
  start(); send(a, b.depSec - 80, 0); tick(b.depSec - 80); tick(b.depSec - 1);
  send(b, b.depSec, 0); tick(b.depSec);
  assert.equal(tick(b.depSec + 40), 0, '準點回報不另推測秒數');
  assert(Math.round(tick(b.depSec + 40) / 60) === 0);
  assert.equal(ctx.liveDelaySec({ ...tr, sys: 'thsr_sched' }), 0, '高鐵同號不得套用');
  console.log('通過', dir > 0 ? '里程遞增' : '里程遞減', no, a.name, '→', b.name);
}

// 12/21 的 1008 次。收到平鎮過站回報時，車身已在中壢，不能因調整秒數而倒退或提早離站。
{
  reset();
  const no = '1008', stops = [['埔心', 26220, 26220], ['平鎮', 26487, 26487], ['中壢', 26580, 26700], ['內壢', 26910, 26970]]
    .map(([name, arrSec, depSec], i) => ({ name, arrSec, depSec, stop: i !== 1 }));
  const t = { train: no, sys: 'tra_sched', _rday: schedule.date, carName: '區間快', stops };
  ctx.state.trains = [t]; ctx.state.live = null;
  const at = stops[1].depSec + 60 + 100;
  for (let sec = at - 60; sec <= stops[2].depSec + 89 + 1; sec++) {
    ctx.state.simSec = sec;
    if (sec === at - 60 || sec === at) {
      ctx.applyTraLivePayload({ at: new Date(ctx.Date.now()).toISOString(),
        trains: [{ no, sta: station(stops[sec === at ? 1 : 0]), delay: 1, status: 2 }] });
      if (sec === at) assert.equal(ctx.state.live.obs.get(no).passSec, 29);
    }
    const delay = ctx.liveDelaySec(t);
    assert.equal(delay, 60, '中壢不額外吸收 29 秒');
    assert.equal(ctx.liveDelaySec(t), delay, '同一格不可重複抵扣');
    if (sec >= at && sec <= stops[2].depSec + 60)
      assert(sec - delay >= stops[2].arrSec && sec - delay <= stops[2].depSec, '晚一分鐘時仍在中壢月台');
    if (sec > stops[2].depSec + 60) assert(sec - delay > stops[2].depSec, '不得延後離站');
  }
  console.log('通過 1008 平鎮過站回報時已停中壢，按更正時間離站');
}

// 在月台邊界兩側下修，含舊版閉塞殘值，皆應立即反映。
const longStop = s => s.stop !== false && s.depSec - s.arrSec >= 120 && s.depSec < 85000 && station(s);
const train = schedule.trains.find(t => t.stops.slice(1, -1).some(longStop));
const tr = { ...train, sys: 'tra_sched', _rday: schedule.date };
const stop = tr.stops.slice(1, -1).find(longStop);
const setHold = runInContext('(t, h) => _blockHold.set(blockKeyOf(t), h)', ctx);
function reduceDelay(s, at, hold = 0) {
  reset();
  ctx.state.trains = [tr]; ctx.state.live = null;
  if (hold) setHold(tr, hold);
  const report = (sec, delay) => {
    ctx.state.simSec = sec;
    ctx.applyTraLivePayload({ at: new Date(ctx.Date.now()).toISOString(),
      trains: [{ no: String(tr.train), sta: station(s), status: 2, delay }] });
    return ctx.liveDelaySec(tr);
  };
  assert.equal(report(at - 1, 4), 240);
  return report(at, 3);
}
assert.equal(reduceDelay(stop, stop.arrSec + 250), 180, '兩種偏移都停在同一月台，立即換到新時鐘');
assert.equal(reduceDelay(stop, stop.arrSec + 250, 45), 180, '舊的閉塞秒數不可影響在站時鐘');
assert.equal(reduceDelay(stop, stop.depSec + 200), 180, '下修後已離站，不得再停在月台');
assert.equal(reduceDelay(stop, stop.arrSec + 230), 180, '同車已實報後站且校正後在站，立即採用實報');
{
  const i = tr.stops.indexOf(stop);
  const dwell = tr.stops[i] = { ...stop, stop: false, _plannedDwell: true };
  assert.equal(reduceDelay(dwell, dwell.arrSec + 250), 180, '推估待避不提供月台停站時間');
  assert.equal(reduceDelay(dwell, dwell.depSec + 200), 180, '推估待避的離站時刻也不可拿來抵扣');
  assert.equal(reduceDelay(dwell, dwell.arrSec + 250, 45), 180, '舊的待避秒數不影響誤點下修');
  tr.stops[i] = stop;
}
const origin = tr.stops[0], before = origin.arrSec - 90;
assert.equal(reduceDelay(origin, before), 180, '尚未出現的始發車可同步最新誤點');
// 只有明示在站才可蓋過該日的時鐘。更正為離站後解除，不留額外秒數。
{
  reset();
  ctx.state.trains = [tr]; ctx.state.live = null;
  const no = String(tr.train);
  const report=(sec, status) => {
    ctx.state.simSec = sec;
    ctx.applyTraLivePayload({ at: new Date(ctx.Date.now()).toISOString(),
      trains: [{ no, sta: station(stop), status, delay: 3 }] });
    return ctx.liveDelaySec(tr);
  };
  const sec = stop.depSec + 180 + 90;
  assert.equal(report(sec,1),270, '明示仍在月台，不得按表畫在站外');
  assert.equal(report(sec+60,1),330, '後續仍在站，持續採用');
  assert.equal(report(sec+120,2),180, '收到離站，立即採用當輪誤點');
  tr._rday = 'next';
  assert.equal(ctx.liveDelaySec(tr),0, '同號異日不能沿用');
  tr._rday = schedule.date;
}
console.log('通過', tr.train, origin.name, '始發前、', stop.name, '停站中及進出站邊界');

// 12/17 田中案例，保留當時的時刻以免滾動班表改變考題。前一站長停遇到大幅下修。
{
  reset();
  const no='2223', stops=[['員林',70300,70360],['社頭',70590,71280],['田中',71580,71700],['二水',72000,72060]]
    .map(([name,arrSec,depSec])=>({name,arrSec,depSec,stop:true}));
  const t={train:no,sys:'tra_sched',_rday:schedule.date,carName:'區間車',stops};
  ctx.state.trains=[t]; ctx.state.live=null;
  for (let sec=71520;sec<=72001;sec++) {
    ctx.state.simSec=sec;
    if (sec%60===0) {
      const delay=sec<71700?13:sec<71940?4:5;
      ctx.applyTraLivePayload({at:new Date(ctx.Date.now()-30000).toISOString(),
        trains:[{no,sta:station(stops[sec<71940?1:2]),delay,status:2}]});
      assert.equal(ctx.state.live.map.get(no),delay);
    }
    const at=sec-ctx.liveDelaySec(t);
    if (sec===71700) assert.equal(at,71700-4*60,'社頭從晚 13 分下修至 4 分，直接採當輪 TDX 時鐘');
    if (sec===72000) assert.equal(at,71700,'田中 19:55 加五分鐘');
    if (sec===72001) assert.equal(at,71701,'20:00:01 才開始離開田中');
  }
}

// 連續幀收到換站加兩分鐘。官方誤點確實更新，已在路上的列車不應被整列倒回。
for (const {tr,a,b} of examples.values()) {
  reset();
  const t={...tr,_rday:schedule.date}, no=String(t.train);
  ctx.state.trains=[t]; ctx.state.live=null;
  const sec=b.depSec+180+20;
  for (const [time,s,delay] of [[sec-60,a,1],[sec,b,3]]) {
    ctx.state.simSec=time;
    ctx.applyTraLivePayload({at:new Date(ctx.Date.now()).toISOString(),trains:[{no,sta:station(s),delay,status:2}]});
    if (delay===1) {
      ctx.liveDelaySec(t);
      ctx.state.simSec=sec-1;
      assert.equal(ctx.liveDelaySec(t),60);
    }
  }
  assert.equal(ctx.state.live.obs.get(no).anchored,true);
  assert.equal(ctx.state.live.map.get(no),3);
  const correction=ctx.liveDelaySec(t);
  assert.equal(correction,180,'換站時立即採用晚三分鐘的回報');
  assert.equal(ctx.liveDelaySec(t),correction,'同一幀重讀不可重套換站偏移');
}
