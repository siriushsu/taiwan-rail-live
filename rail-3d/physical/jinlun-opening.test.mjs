import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createPhysicalMotion,physicalTrainKey,physicalStopSignature} from './motion.js';
import {initialContacts} from './track-clearance.js';

const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
const pack=read('network.json'), dispatch=read('dispatch.json');

// 金崙兩班對向長停，開頁前 15 分鐘的預排起點仍在進站途中。
// 使用實體進出站路徑，不依賴當期車次名冊或指定改走哪一股。
for (const minute of [5,10]) test(`金崙 15:${String(minute).padStart(2,'0')} 首開時兩列長停車分股，之後保持原股`,()=>{
  const plans={...dispatch.plans};
  function make(train,names,pathIds,start,arr,dep,end,length,delay) {
    const stops=names.map((name,i)=>({name,arrSec:[start,arr,end][i],depSec:[start,dep,end][i],stop:true}));
    const tr={sys:'tra_sched',train,stops,length,delay,_rday:'2026-12-17'};
    plans[physicalTrainKey(tr)]={pathIds,stopSignature:physicalStopSignature(tr),departureHolds:[0,0,0]};
    return tr;
  }
  const trains=[
    make('甲',['太麻里','金崙','瀧溪'],[20082,6581],53160,54000,57720,58554,97,0),
    make('乙',['瀧溪','金崙','太麻里'],[20636,20083],53265,53640,57600,58260,160,2)
  ];
  const m=createPhysicalMotion(pack,{entries:{}},{...dispatch,plans});
  const shift=t=>t.delay*60, length=t=>t.length;
  const obs=new Map(trains.map(t=>[t.train,{day:t._rday,delay:t.delay,status:2,stopIndex:1}]));
  const now=15*3600+minute*60;
  const schedule=trains.map(t=>structuredClone(m.record(t).schedule));
  const contacts=sec=>initialContacts(trains,t=>{
    const p=m.sample(t,sec,{officialDelaySec:shift(t)});
    assert.ok(p?.physical && p.dwell && p.stopIndex===1);
    return p;
  },length).size;
  assert.equal(contacts(now),2,'原進路的車身須確實相交');
  m.planStationTracks(trains,now,shift,true,undefined,length,obs,()=>false);
  assert.equal(contacts(now),0,'首幀前應已分股');
  const selected=trains.map(t=>m.record(t).plan);
  m.planStationTracks(trains,now+30,shift,true,undefined,length,obs,()=>false);
  assert.equal(contacts(now+30),0);
  trains.forEach((t,i)=>{
    assert.equal(m.record(t).plan,selected[i]);
    assert.deepEqual(m.record(t).schedule,schedule[i]);
  });
});
