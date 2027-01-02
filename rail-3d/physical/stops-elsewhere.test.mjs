import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createPhysicalMotion} from './motion.js';

const read = file => JSON.parse(readFileSync(new URL(file,import.meta.url)));
const pack = read('network.json'), dispatch = read('dispatch.json');
const load = train => {
  const plan=Object.entries(dispatch.plans).find(([key])=>key.startsWith('tra_sched:'+train+':'))[1];
  const stops=JSON.parse(plan.stopSignature).map(([name,arrSec,depSec])=>({
    name:name.slice('tra_sched:'.length),arrSec,depSec,stop:arrSec!==depSec
  }));
  return {train,stops,sys:'tra_sched',carName:'區間車',_rday:'today'};
};

// 2B＝way 395582867、2A＝194089096。播放到這班停站（通過）那一刻，看它被放到哪一股。
// 1148 在汐止等 270 通過、4152 等 410（上一站選股時會連帶換汐止的股）、1180 是一般停靠；270、410 是超車的那一班。
for (const [no,others,way] of [['1148',['270','4131','119'],'395582867'],['4152',['410','4113','113'],'395582867'],['1180',[],'194089096'],
  ['270',['1148','4131','119'],'194089096'],['410',['4152','4113','113'],'194089096']])
  test(`汐止北上 ${no} 走派車表那一股，不為了別班可能晚到改走中正線`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), tr=load(no), trains=[tr,...others.map(load)];
    const w=tr.stops.findIndex(s=>s.name==='汐止'), {arrSec,depSec}=tr.stops[w], mid=(arrSec+depSec)/2;
    for (let sec=arrSec-1200;sec<=mid;sec+=10) motion.planStationTracks(trains,sec,()=>0,true,undefined,()=>200,null);
    assert.equal(motion.geometry.unfold(motion.record(tr).plan.pathIds[w]).edges[0].wayId,way);
  });

// 松山 2A＝way 23403470、2B＝574543348。4162 等 418 通過、128 等 438 通過，停 2B；超車的與一般停靠的（1180）走 2A。
for (const [no,others,way] of [['4162',['418'],'574543348'],['418',['4162'],'23403470'],['128',['438'],'574543348'],['438',['128'],'23403470'],['1180',[],'23403470']])
  test(`松山北上 ${no} 走派車表那一股`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), tr=load(no), trains=[tr,...others.map(load)];
    const w=tr.stops.findIndex(s=>s.name==='松山'), {arrSec,depSec}=tr.stops[w], mid=(arrSec+depSec)/2;
    for (let sec=arrSec-1200;sec<=mid;sec+=10) motion.planStationTracks(trains,sec,()=>0,true,undefined,()=>200,null);
    assert.equal(motion.geometry.unfold(motion.record(tr).plan.pathIds[w]).edges[0].wayId,way);
  });

// 瑞芳往臺北：2A＝way 975957768（一般停靠）、1B＝313511063（待避與始發）。播放時本來就照派車表，不必登記 stopsElsewhere。
for (const [no,others,way] of [['4103',['4703'],'975957768'],['4703',['4103'],'313511063'],['207',['4135'],'975957768'],['4137',['207'],'975957768'],['4241',[],'975957768'],['4023',[],'313511063'],['1183',[],'313511063']])
  test(`瑞芳往臺北 ${no} 走派車表那一股`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), tr=load(no), trains=[tr,...others.map(load)];
    const w=tr.stops.findIndex(s=>s.name==='瑞芳'), {arrSec,depSec}=tr.stops[w], mid=(arrSec+depSec)/2;
    for (let sec=arrSec-1200;sec<=mid;sec+=10) motion.planStationTracks(trains,sec,()=>0,true,undefined,()=>200,null);
    assert.equal(motion.geometry.unfold(motion.record(tr).plan.pathIds[w]).edges[0].wayId,way);
  });
