// 12/19 富里→東竹→東里。固定通過時刻輸入，以免每週換表失去測例。
// 只測同向排序，所以將後車兩端通過時間當成這段的進出邊界。另以相反里程重測。
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInContext} from 'node:vm';
import {makeSandbox,readTrackSections} from './build_run_profiles.mjs';

const read=name=>JSON.parse(readFileSync('data/'+name+'.json'));
const stations=read('tra_station_info'), tracks=read('tra_overtake_tracks').stations;
const ctx=makeSandbox('index.html');
ctx.lines=read('tra').lines;
const sections=readTrackSections('data/tra_track_sections.json');

function check(reverse,mode) {
  const names=['富里','東竹','東里'];
  if (reverse) names.reverse();
  function sample(train,times) {
    return {train,sys:'tra_sched',typeName:'其他',carName:'電車(專)',stops:names.map((name,i)=>({
      name,lat:stations[name].lat,lon:stations[name].lon,arrSec:times[i],depSec:times[i],stop:i!==1
    }))};
  }
  const slow=sample('L',[58260,58884,59400]),fast=sample('F',[58714,58895,59073]);
  ctx.trains=[slow,fast];
  ctx.state.trackSections=mode==='double'?{...sections,'東竹|東里':{tracks:2}}:sections;
  ctx.tracks=mode==='no-track'?{}:tracks;
  runInContext('clearPlannedOvertakes(trains); assignSchedShapePathsFor(trains,lines)',ctx);
  const st=slow.stops[1];
  st.arrSec=st.depSec=58884;
  fast.stops[1].arrSec=fast.stops[1].depSec=58895;
  if (mode==='stopping') st.stop=true;
  if (mode==='infeasible') slow.stops[2].arrSec=slow.stops[2].depSec=59100;
  if (mode==='no-pass') fast.stops[2].arrSec=fast.stops[2].depSec=59500;
  const times=()=>ctx.trains.flatMap(t=>t.stops.filter(s=>s.stop).map(s=>[s.arrSec,s.depSec]));
  const fixed=times();
  const stats=runInContext('planSameDirectionOvertakes(trains,null,state.trackSections,tracks)',ctx);
  assert.deepEqual(times(),fixed);
  if (mode==='pass') {
    assert.equal(stats.planned,1);
    assert.equal(st._overtakeRef.tr,fast);
    assert.equal(st._overtakeRef.originalArrival,58884);
    assert.ok(st.arrSec<58884 && st.arrSec>58260 && st.depSec===58925);
    assert.ok(slow.stops[0].rp && st.rp && st.rp!==slow.stops[0].rp);
    runInContext('clearPlannedOvertakes(trains)',ctx);
    assert.ok(!st._overtakeRef && !st._plannedDwell);
  } else assert.equal(stats.planned,0);
  assert.deepEqual([st.arrSec,st.depSec],[58884,58884]);
}
for (const reverse of [false,true]) {
  for (const mode of ['pass','no-track','double','stopping','infeasible','no-pass']) check(reverse,mode);
}
console.log('東竹兩方向的進出順序、時刻保留、取消與不成立條件均通過');
