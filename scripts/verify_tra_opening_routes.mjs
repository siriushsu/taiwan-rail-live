import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPhysicalMotion,physicalTrainKey,physicalStopSignature} from '../rail-3d/physical/motion.js';
import {createTrackClearance,commonRuns} from '../rail-3d/physical/track-clearance.js';
// 執行 node --test scripts/verify_tra_opening_routes.mjs。
// 固定 2026 年 12 月當日的局部班表、車長和已選進路，避免依賴日更資料或外部服務。
// 由正式路網建立內部進路和局部派車表，省略非目標站與完整加減速曲線。
// 這裡核對首開選路、初始校正及保護條件，實際秒數另由逐秒重播檢驗。
const pack=JSON.parse(readFileSync(new URL('../rail-3d/physical/network.json',import.meta.url)));
const dispatch={plans:{}};

function train(no,len,delay,paths,points){
 const stops=points.map(([name,arrSec,depSec=arrSec])=>({name,arrSec,depSec,stop:arrSec!==depSec||name==='七堵'&&points.length===2}));
 const tr={train:String(no),len,delay,stops,sys:'tra_sched',carName:'區間車',_rday:'2026-12-18'};
 dispatch.plans[physicalTrainKey(tr)]={pathIds:paths,departureHolds:stops.map(()=>0),officialDelaySec:0,stopSignature:physicalStopSignature(tr)};
 return tr;
}

const lengthOf=tr=>tr.len, offset=tr=>tr.delay*60;
const qidu=d=>[
 train(1221,160,1,[350,380],[['八堵',57690,57720],['七堵',57960,58080],['百福',58290,58320]]),
 train(1208,160,0,[1488,1538],[['百福',58020,58050],['七堵',58320,58380],['八堵',58590,58620]]),
 train(179,245.7,d===14?0:1,[385],[['七堵',57840],['百福',58043]]),
 train(4208,160,d===14?0:2,[1498,1536],[['百福',57300,57330],['七堵',57600,57900],['八堵',58170,58200]]),
 ...(d===14?[train(1025,160,0,[385],[['七堵',58440],['百福',58655]])]:[]),
 train(273,168.39,0,[342,385],[['八堵',d===14?58486:58473],['七堵',58620,58740],['百福',d===14?58910:58922]])
];
const jinlun=()=>[
 train(6685,160,2,[20636,20083],[['瀧溪',53265],['金崙',53640,57600],['太麻里',58260,58560]]),
 train(5898,97,0,[20082,6581],[['太麻里',53040,53160],['金崙',54000,57720],['瀧溪',58554]]),
 train(3028,200,2,[6296,6587],[['太麻里',52560,52980],['金崙',53580,53700],['瀧溪',54030,54060]]),
 train(422,245.7,0,[6296,6587],[['太麻里',55684],['金崙',56094],['瀧溪',56401]]),
 train(708,177,0,[6296,6587],[['太麻里',56700,56760],['金崙',57360,57480],['瀧溪',58020,58080]])
];
const gangshan=()=>[
 train(3161,160,15,[21922,21923],[['路竹',39780,39810],['岡山',40260,40560],['橋頭',40830,40860]]),
 train(3178,160,0,[20978,20979],[['橋頭',40680,40710],['岡山',40980,41400],['路竹',41820,41880]])
];
const guanshan=()=>[
 train(6672,160,2,[2020,20547,20551],[['池上',47280],['海端',47748],['關山',48133],['瑞和',48547]]),
 train(421,245.7,0,[1850,1853,1859],[['瑞源',47616],['瑞和',47695],['關山',47918],['海端',48106]])
];
const jian=()=>[
 train(6677,80,2,[20851,20852,2264],[['平和',64784],['志學',64946],['吉安',65259],['花蓮',65520]]),
 train(4550,160,2,[3807,20511],[['花蓮',64500],['吉安',64800,64860],['志學',65400,65610]])
];
// 使用固定的同方向進路當作可用範例，不隨每日派車表換日。
// 這三班不在本次開頁名冊內，不會挪動對向列車。
train(1203,160,0,[352,385],[['八堵',50730,50760],['七堵',51000,51060],['百福',51270,51300]]);
train(445,245.7,0,[21129,21369],[['瀧溪',63992],['金崙',64320,64680],['太麻里',65280,65430]]);
train(3137,160,0,[5116,5129],[['路竹',28320,28350],['岡山',28800,29280],['橋頭',29550,29580]]);
const occupied=station=>station==='金崙'
  ? train('已占側線',160,0,[21129,21369],[['瀧溪',53000],['金崙',53500,55300],['太麻里',56000]])
  : train('已占月台',160,0,[5116,5129],[['路竹',40560,40590],['岡山',41040,41400],['橋頭',41610]]);
const blockers=new Map(['金崙','岡山'].map(station=>[station,{...occupied(station),_crowdV:1}]));
const stationCases=[
  [14,58200,'七堵',qidu(14),[352,385]],
  [20,58200,'七堵',qidu(20),[352,385]],
  [17,54300,'金崙',jinlun(),[21129,21369]],
  [17,54600,'金崙',jinlun(),[21129,21369]],
  [19,41100,'岡山',gangshan(),[5116,5129]]
];
const collision=(p,q,a,b)=>commonRuns(p.route,q.route).some(r=>{
  const x=p.chainageM-r.a, y=r.same?q.chainageM-r.b:r.endB-q.chainageM;
  return Math.max(0,x-a.len/2,y-b.len/2)<Math.min(r.endA-r.a,x+a.len/2,y+b.len/2);
});
function checkMove(geo,original,moved) {
  const ends=ids=>[geo.unfold(ids[0]).nodeIds[0],geo.unfold(ids[1]).nodeIds.at(-1)];
  assert.deepEqual(ends(original),ends(moved),'前後站的端點不可改');
  assert.equal(geo.joinable(...moved),true,'中間站進出端應能同向銜接');
  assert.notEqual(geo.unfold(original[0]).nodeIds.at(-1),geo.unfold(moved[0]).nodeIds.at(-1),'須換到另一股');
}
for(const [day,now,station,input,want] of stationCases) {
  test(`12/${day} ${now} 秒開頁，${station} ${input[0].train} 與 ${input[1].train} 分股及淨空`,()=>{
    const m=createPhysicalMotion(pack,{entries:{}},dispatch);
    for(const mode of ['首開','反序','第三車','缺報',station==='七堵'?'已錯身':'對方先開']) {
      // 每次以全新的列車物件及時間重設，避免上次的預排留在名冊。
      m.planStationTracks([],now-1800,offset,true);
      const trains=structuredClone(input),[a,b]=trains;
      let t=now;
      if(mode==='已錯身') t+=100;
      if(mode==='第三車'){
        if(station==='七堵') trains.find(tr=>tr.train==='179').delay=4;
        else trains.push(structuredClone(blockers.get(station)));
      }
      if(mode==='反序') trains.reverse();
      for(const tr of trains) tr._rday='2026-12-'+day;
      // 3161 原已預排待避，只有進站時占用才可以還原。
      if(station==='岡山') m.record(a).sidings=[{stopIndex:1}];
      if(mode==='對方先開'){
        const stop=m.record(b).schedule[1];
        stop.depSec=stop.arrSec+30;
      }
      // 只注入局部站序內的回報，1208 首包位於範圍外的汐止。
      const obs=new Map();
      if(mode!=='缺報') for(const [tr,sta,index] of station==='七堵'?[[a,'0930',1]]:
        station==='金崙'?[[a,'5210',1],[b,'5210',1]]:[[a,'4300',0],[b,'4310',1]]) {
        obs.set(tr.train,{status:2,sta,delay:tr.delay,stopIndex:index,day:tr._rday});
      }
      const snapshot=()=>JSON.stringify([trains,[...obs],trains.map(tr=>m.record(tr).schedule)]);
      const before=snapshot(),paths=trains.map(tr=>m.record(tr).plan.pathIds.slice());
      const step=s=>m.planStationTracks(trains,s,offset,true,undefined,lengthOf,obs,()=>false);
      const hit=()=>{
        for(let s=now;s<now+180;s++){
          const p=m.sample(a,s-offset(a)),q=m.sample(b,s-offset(b));
          assert.ok(p?.physical && q?.physical,'兩班均需可見');
          if(collision(p,q,a,b)) return true;
        }
        return false;
      };
      const allow=mode==='首開'||mode==='反序';
      if(allow) assert.equal(hit(),true,'未重建前兩班應有實際共邊');
      step(t);
      if(allow) {
        checkMove(m.geometry,paths[trains.indexOf(a)],want);
        assert.equal(hit(),false,'分股後站間和停站不得同股重疊');
      }
      for(const at of [t,t+1]){
        if(at!==t)step(at);
        assert.deepEqual(trains.map(tr=>m.record(tr).plan.pathIds),trains.map((tr,i)=>tr===a&&allow?want:paths[i]),mode);
        assert.equal(snapshot(),before,mode+'不可更動時刻或站況');
      }
    }
  });
}
// 開頁前半分鐘的回報站已是下一個密化通過點。只允許校正推算的顯示時計。
// 兩邊原始誤點均保留，第三車或有未經過的辦客／待避都不能跨過。
for(const [day,now,init,sta,delta]of [[18,48000,guanshan(),'6050',-133],[19,65100,jian(),'6250',-159]]) {
  test(`12/${day} ${init[0].stops[2].name} ${init[0].train} 的首包通過校正與保護`,()=>{
    const c={...init[0],train:'中途占用',_crowdV:1,delay:1};
    const plans={...dispatch.plans,[physicalTrainKey(c)]:dispatch.plans[physicalTrainKey(init[0])]};
    const m=createPhysicalMotion(pack,{entries:{}},{plans});
    const cases=['首開','反序','上輪連續','晚到車','原地重報','在站','已定位','已推進','回報跨日','無對方回報',
      '通過點有停靠','通過點已待避','第三車','錯誤時間','對向非同段','對方在站','拒絕校正'];
    if(day===18) cases.push('對向辦客','對向待避');
    for(const mode of cases) {
      const trains=structuredClone(init),[a,b]=trains;
      for(const tr of trains)tr._rday='2026-12-'+day;
      if(mode==='反序')trains.reverse();
      if(mode==='第三車')trains.push({...c,_rday:a._rday});
      trains.forEach(tr=>assert.ok(m.record(tr),mode));
      const reports=new Map();
      for(const tr of [a,b]) {
        const i=tr===a?2:day===18?0:1;
        const eventSec=tr.stops[i].depSec;
        reports.set(tr.train,{stopIndex:i,status:2,sta:tr===b&&day===18?'6030':sta,
          delay:tr.delay,day:tr._rday,eventSec,elapsedSec:now-eventSec-offset(tr)-30});
      }
      const r=reports.get(a.train),q=reports.get(b.train);
      if(mode==='原地重報')r.repeated=true;
      if(mode==='在站')r.status=1;
      if(mode==='已定位')r.anchored=true;
      if(mode==='已推進')r.advance=true;
      if(mode==='回報跨日')r.day='2026-12-17';
      if(mode==='無對方回報')reports.delete(b.train);
      if(mode==='通過點有停靠')a.stops[2].stop=true;
      if(mode==='通過點已待避')a.stops[2]._plannedDwell=true;
      if(mode==='對向辦客')b.stops[1].stop=true;
      if(mode==='對向待避')b.stops[1]._plannedDwell=true;
      if(mode==='錯誤時間')r.eventSec++;
      if(mode==='對向非同段')b.stops.at(-1).name='其他';
      if(mode==='對方在站')q.status=1;
      const pass=[],attempts=[],guard=createTrackClearance(),holds=new Map(),prev=new Map();
      const groups=new Map([[0,trains.map(tr=>({tr,key:tr.train,h:0}))]]);
      const current=(tr,s)=>m.sample(tr,s-offset(tr));
      const frame=(s,dt)=>guard(groups,s,dt,offset,m.sample,lengthOf,holds,prev,new Set(),120,true);
      const snapshot=()=>JSON.stringify([trains,[...reports],trains.map(tr=>[m.record(tr).schedule,m.record(tr).plan.pathIds])]);
      const before=snapshot();
      if(mode==='上輪連續')frame(now-1,0);
      frame(now,Number(mode==='上輪連續'));
      guard.resolveFirstReport(trains,now,offset,m.sample,current,lengthOf,reports,holds,prev,tr=>tr.train,
        {missing:()=>false,late:mode==='晚到車',pass:(tr,d)=>{
          attempts.push([tr.train,d]);
          if(mode==='拒絕校正')return false;
          pass.push([tr.train,d]);return true;
        }});
      const ok=mode==='首開'||mode==='反序';
      assert.deepEqual(attempts,ok||mode==='拒絕校正'?[[a.train,delta]]:[],mode);
      assert.deepEqual(pass,ok?[[a.train,delta]]:[],mode);
      assert.equal(holds.size,0,mode+'不得額外扣車');
      assert.equal(snapshot(),before,mode+'不得更動原始時間或進路');
      if(ok) {
        const p=m.sample(a,now-pass[0][1]);
        assert.equal(r.delay*60-delta,day===18?253:279);
        assert.equal(p.stopIndex,r.stopIndex);
        assert.equal(collision(p,current(b,now),a,b),false);
      }
    }
  });
}
