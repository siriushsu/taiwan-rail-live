// 林鐵的分道可當成任務、自由駕駛起訖，也能在營運車次中途連續折返。
import assert from 'node:assert/strict';
import {ride} from './check_drive_trips.mjs';
import {byId} from '../drive/data/vehicles.js';
import {crossovers} from './hsr_station_fix_yards.mjs';
import {ridePlan,openLines} from '../drive/core/journey.js';
import {buildRun,listServices} from '../drive/core/services.js';
import {MISSIONS} from '../drive/core/missions.js';
import {SHUT} from '../drive/core/stopping.js';
import {compile} from '../ride/all/runtime/trip/c15m-model.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
const env = {window:{}};
vm.runInNewContext(fs.readFileSync(new URL('../ride/all/runtime/catalog.js',import.meta.url),'utf8'), env);
const {catalog}=env.window;
for(const dirId of ['afr-main-1-a','afr-main-3-b','afr-main-2-a']){
  const mission=dirId==='afr-main-2-a' ? MISSIONS.find(m=>m.config.dirId===dirId) : null;
  const service=mission?null:(await listServices({dirId,date:'2026-12-24'})).find(s=>s.legs.some(l=>l.dirId.startsWith('afr-main-2')));
  const options=mission?{mission}:{service,from:service.fromStop,to:service.toStop};
  const forks=new Set();
  const result=await ride(dirId,byId(mission?.config.vehicleId??service.vehicleId),{...options,watch(s){
    const name=s.toStop<s.leg.span*.5?s.leg.to:s.leg.from;
    if(!SHUT.test(name))return;
    assert.equal(s.doors,'closed');
    if(s.v===0 && Math.min(Math.abs(s.toStop), Math.abs(s.toStop-s.leg.span)) < s.tolerance) {
      assert.equal(s.doorSide,null);
      forks.add(name);
    }
  }});
  assert.deepEqual(result.bad,[]);assert.equal(forks.size,2);
  console.log(dirId,service?.no??mission.id,result.legs,'段',...forks,'未開門');
  if(!service)continue;
  const vehicle=byId(service.vehicleId);
  const run=await buildRun({mode:'service',service,dirId,vehicleId:vehicle.id,date:'2026-12-24'});
  const plan=ridePlan(run,await openLines(run,vehicle),vehicle);
  const tr=compile(plan,catalog,new URLSearchParams({line:plan.parts[0].line,stop:plan.parts[0].first}));
  for(const l of tr.legs)for(const [station,time] of [[l.a,-4],[l.b,l.run+4]]) {
    if(SHUT.test(station.name))assert.equal(l.clock(time).door,0,station.name);
  }
}
// 每個實際走過的正線岔尖只響一次。北上 593871135 的兩段共用同一節點。
for(const dir of ['a','b']){
  const id='thsr-main-'+dir;
  const t=JSON.parse(fs.readFileSync(new URL('../drive/data/track/'+id+'.json',import.meta.url)));
  const seen=new Set();
  for(const [way,a,b,c,d,e,f,flip] of crossovers){
    const s=dir==='a'?t.stations[a].m+(flip?c:b):t.stations[d].m+(flip?f:e);
    const hits=t.turnouts.filter(([m])=>Math.abs(m-s)<1);
    assert.equal(hits.length,1,id+' '+way);
    seen.add(hits[0][0]);
  }
  assert.equal(seen.size,dir==='a'?35:34);
  // 板橋南端進出站道岔以外，依鐵道局圖 3-4 有兩組渡線，兩股經過不同的岔尖。
  const center=t.stations.find(s=>s.code==='1010').m;
  const south=t.turnouts.filter(([m])=>{
    const d=(m-center)*(dir==='a'?1:-1);
    return d>350 && d<2300;
  });
  const expected=dir==='a'?[[2,1850,-1],[2,2010,1]]:[[8,27042,1],[8,27390,-1]];
  assert.deepEqual(south,expected.map(([i,ds,sign])=>[Math.round(t.stations[i].m+ds),sign]));
  for(const s of t.stations.filter(s=>['板橋','左營'].includes(s.name)))assert.equal(s.side,'right');
  console.log(id,seen.size,'處正線岔尖');
}

// 圖 3-4 配線與航照對照值。兩股以南下行進方向列出，北上反讀。
// [南下站間,起,迄,北上站間,起,迄,南下軌,北上軌,南下是否從北上股併入]
const approach=[
  [2,1756,1850,8,27296,27390,'966445954','111449035',1],
  [2,2010,2104,8,27042,27136,'966445954','111449035',0],
  [5,25452,25548,5,35304,35400,'603958453','603958454',1], // 苑裡北側
  [5,25632,25730,5,35122,35220,'603958453','603958454',0], // 苑裡南側
  [7,968,1066,3,23548,23646,'197639107','197638303',0], // 彰化南端
  [7,23476,23574,3,1036,1134,'197649654','197649646',1], // 雲林北端
  [8,802,900,2,32076,32174,'197649652','197649648',0], // 雲林南端
  [9,852,950,1,61378,61476,'197654510','197654513',1], // 嘉義南端
  [9,26474,26572,1,35756,35854,'197658087','197658084',1], // 官田北側
  [9,61382,61480,1,848,946,'197663365','119335392',1], // 台南北端
  [10,768,866,0,30440,30538,'197665131','197614583',0], // 台南南端
  [10,20166,20266,0,11040,11140,'197665128','197665134',1], // 燕巢分歧前
];
// 場景與前段時刻表測試分別模擬 fetch，待行車測試完成再載入。
const {open,journey,trio}=await import('./check_drive_platforms.mjs');
const {vertices}=await import('./lib/ride_rail_vertices.mjs');
// 固定值另外驗兩股的身分與斜接方向。其餘既有渡線也逐段檢查鋼軌是否完整。
const measured=approach.map(([i,u,v,j,p,q,a,b,flip])=>{
  const row=crossovers.find(([,leg,lo])=>leg===i && lo===u);
  assert.deepEqual(row?.slice(1),[i,u,v,j,p,q,flip]);
  return row;
});
const all=crossovers.map(row=>{
  const [way,i,u,v,j,p,q,flip]=row;
  return [...(approach[measured.indexOf(row)]??[i,u,v,j,p,q,null,null,flip]),way];
});
let cuts=0,points=0,peak=0;
for(const rev of [false,true]) {
  const id='thsr-main-'+(rev?'b':'a');
  const legs=new Map();
  for(const [i,u,v,j,p,q,a,b,flip,way] of all) {
    const leg=rev?j:i;
    if(!legs.has(leg))legs.set(leg,[]);
    legs.get(leg).push(rev?[p,q,b,a,flip,way]:[u,v,a,b,flip,way]);
  }
  for(const mode of ['ride','drive']) {
    const page=mode==='ride'?open('?line='+id+'&stop=0',null)
      :(await journey([{dirId:id,first:0,last:10}],trio(id)[0].v)).page;
    for(const [leg,ends] of legs) {
      const t=page.trip(leg), {list,draw}=await page.build(t,{rails:true});
      for(const [lo,hi,own,other,fromOther,way] of ends) {
        draw((lo+hi)/2);
        const distance=vertices(list);
        for(let s=lo;s<=hi;s+=2) {
          const a=t.style.crossSection(s);
          // 南港分洞的對股高度另按共用道床修整，取實際場景使用的斷面。
          const sides=t.pair134(s,a,t.style.neighbors(s,a))
            .filter(n=>n.delta>2 && n.delta<14 && Math.abs(n.y-a.y)<1.5);
          const adjacent=sides[0];
          assert(adjacent,id+' '+leg+' '+s+' 缺鄰股');
          if(own){
            assert.equal(t.style.at(s).way,own);
            assert.equal(adjacent.type.way,other);
            assert(adjacent.delta>3.5 && adjacent.delta<8 && Math.abs(a.y-adjacent.y)<.2,id+' '+s+' 對股間距或高度不合');
          }
          // 桃園站前 706622448 自 199775244 分出，洞內可見鄰股隨之改變。
          // 斜軌仍依原正線走向，直到兩股分洞模型合併。
          const track=way===593876979?sides.find(n=>n.type.way!=='706622448')??adjacent:adjacent;
          const q=fromOther?(hi-s)/(hi-lo):(s-lo)/(hi-lo);
          for(const [k,b] of [[0,adjacent],[q,track],[1,adjacent]]) {
            const x=a.x+(b.x-a.x)*k, y=a.y+(b.y-a.y)*k, z=a.z+(b.z-a.z)*k;
            const angle=Math.atan2((1-k)*a.sn+k*b.sn,(1-k)*a.cs+k*b.cs);
            for(const center of [-.7515,.7515]) for(const edge of [-.034,.034]) {
              const d=center+edge, err=distance(x+Math.cos(angle)*d,y+.002,z-Math.sin(angle)*d);
              assert(err<.012,[id,mode,leg,s,'缺軌頂',k,d,err].join(' '));
              peak=Math.max(peak,err);
              points++;
            }
          }
          cuts++;
        }
      }
    }
  }
}
console.log('高鐵兩模式雙向',all.length,'段渡線',cuts,'斷面',points,'點，最大偏差',Math.ceil(peak*1e6)/1000,'mm');
