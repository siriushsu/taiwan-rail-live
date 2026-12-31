// node --no-warnings scripts/verify_tra_platform_length.mjs [--csv 路徑]
// 固定追蹤原先 55 站次，另將現行整份班表依停靠站和線路核對，通過與辦客分列。
// 長度用地圖的 actual 編組，兩端機車不計入旅客車廂。遊戲車模另用 verify_tra_berth_doors 實測。
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {tripMaker} from './lib/ride-map-day.mjs';
import {formationFor} from '../rail-3d/integration/formations.js';
import {berthHead} from '../ride/tra/runtime/trip/feed.mjs';
import {haltAt} from '../drive/core/track.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(root+p,'utf8'), json=p=>JSON.parse(read(p));
const make=tripMaker(root), schedule=json('data/tra_schedule_dense.json'), special=json('data/tra_special_trains.json');
const win={window:{},URLSearchParams,location:{search:''}};
for(const f of ['stops90-data','stop90']) vm.runInNewContext(read('ride/tra/runtime/modules/stopping/'+f+'.js'),win);
const view=win.window.stop90;
const lines=new Map(), byStation=new Map();
const norm=name=>name.replace(/臺/g,'台').replace(/\s|\(.*?\)|-環島/g,'');
const service=schedule.trains.map(()=>[]);
for(const [day,indices] of Object.entries(schedule.dates)) for(const i of indices) service[i].push(day);
let matched=0;
for(const [j,t] of schedule.trains.entries()) {
  const {legs}=make({no:t.train,stops:t.stops.map(p=>[p.name,p.arrSec,p.depSec,p.stop!==false,p._plannedDwell])});
  assert(legs.length,'沒有站間 '+t.train);
  assert.equal(legs.length+1,t.stops.length,t.train+' 班表站數不同');
  const stockId=special.rollingStock.find(r=>r.carNames.includes(t.carName))?.id;
  const branchId=special.branchLines.find(b=>t.stops.some(p=>b.matchStations.includes(p.name)))?.id;
  const runs=service[j].map(day=>{
    const namedId=special.namedTrains.find(m=>(m.trainNosByDate?m.trainNosByDate[day]||[]:m.trainNos).includes(t.train))?.id;
    const f=formationFor({systemId:'tra_sched',trainNo:t.train,carName:t.carName,typeName:t.typeName,stockId,branchId,namedId},'actual');
    const len=+f.lengths.reduce((a,b)=>a+b,0).toFixed(3);
    // PP 是兩端機車加十二節旅客車廂。用車型資料核對，避免把一般客車當機車。
    const pp=f.lengths.length===14&&f.lengths[0]===17.4&&f.lengths.at(-1)===17.4;
    return {no:t.train,len,day,pp};
  });
  const seen=new Set();
  for(const [i,{line,leg}] of legs.entries()) for(const end of [0,1]) {
    const k=leg+end,key=line+'/'+k,p=t.stops[i+end];
    if(!lines.has(line))lines.set(line,json('drive/data/track/'+line+'.json'));
    const station=lines.get(line).stations[k];
    assert.equal(norm(p.name),norm(station.name),key+' '+t.train);
    // 換線站前後兩條路徑都驗，同線相連的兩個站間只算一次。
    const which=key+'/'+(i+end);
    if(seen.has(which))continue;
    seen.add(which);
    if(!byStation.has(key))byStation.set(key,{pass:0,calls:0,runs:new Map()});
    const q=byStation.get(key);
    if(p.stop===false){q.pass+=runs.length;continue;}
    q.calls+=runs.length;
    matched+=runs.length;
    for(const run of runs)q.runs.set(run.len+'/'+run.pp,run);
  }
}

const list=read('scripts/fixtures/tra-platform-length-1230.csv').trim().split('\n').slice(1).map(row=>row.split(','));
assert.equal(list.length,55);
assert.equal(new Set(list.map(r=>r.slice(0,2).join('/'))).size,55);
const results=[],outside=[];
for(const [id,k0,code,name,back,front,max,lo,hi] of list) {
  const k=+k0,key=id+'/'+k,track=lines.get(id),st=track.stations[k],q=byStation.get(key);
  assert.equal(code,st.code,key);
  assert.equal(name,st.name,key);
  const runs=[...q.runs.values()].sort((a,b)=>b.len-a.len),longest=runs[0];
  const pf=view.platform(id,k);
  if(!pf)assert.equal(code,'5170',key+' 意外失去客運月台');
  assert.equal(!!st.platform,!!pf,key+' 兩模式有無月台不一致');
  if(pf)for(const i of [0,1]) assert(Math.abs(st.platform[i]-st.m-pf[i])<.1,key+' 月台範圍不同');
  let clearance=Infinity,over=0,offset=0;
  for(const {len,no,pp} of runs) {
    const head=view.stopFor(id,k,len),game=haltAt(st,track.spare,len);
    assert(Math.abs(game-head)<.1,key+' 停點不同');
    // 車窗跟隨地圖時要再驗一次投影。跨過 60 m 時，月台位移要與 dress 的可移範圍相同。
    for(const d of [-120,-60,0,60,120]) {
      const row=[id,k], projected=len/2+d, move=Math.abs(d)>60?d:0;
      assert.equal(berthHead(row,false,len,projected,move,view),projected,key+' 通過車被挪動');
      const aligned=berthHead(row,true,len,projected,move,view);
      if(!pf){assert.equal(aligned,projected,key+' 無月台站被挪動');continue;}
      const room=view.room(...row);
      const shift=move&&room?Math.max(room[0],Math.min(room[1],move)):move;
      const left=aligned-shift-len-pf[0], right=pf[1]+shift-aligned;
      assert(Math.min(left,right)+(pp?17.4:0)>=-.01,key+' 跟車時客車超界 '+no+' '+d);
    }
    if(!pf)continue;
    const rear=head-len;
    over=Math.max(over,pf[0]-rear,head-pf[1]);
    const margin=Math.min(rear-pf[0],pf[1]-head)+(pp?17.4:0);
    clearance=Math.min(clearance,margin);
    if(margin<-.01) outside.push([key,name,no,len,margin]);
    if(len===longest.len)offset=head-len/2;
  }
  const status=!pf?'運轉停車，無客運月台':!runs.length?'無辦客班次':clearance<-.01?'客車超界':over>0?'兩端機車分攤，客車靠台':clearance<5?'車身入台，餘裕不足 5 m':'車身入台，前後各留 5 m';
  results.push([id,k,code,name,back,front,max,lo,hi,q.calls,q.pass,longest?.no,longest?.day,longest?.len,pf?.[0],pf?.[1],offset.toFixed(2),over.toFixed(2),Number.isFinite(clearance)?clearance.toFixed(2):'',status]);
}
const n=process.argv.indexOf('--csv');
if(n>0)fs.writeFileSync(process.argv[n+1],'\ufeff方向,序,站碼,站名,原後長,原前長,原最大列長,原後缺,原前缺,辦客站次,通過站次,最長例車次,服務日,最長辦客列長,月台起,月台迄,列車中心偏移,車端最多探出,最小客車餘裕,核對結果\n'+results.map(r=>r.join(',')).join('\n')+'\n');
console.log(schedule.dateRange,schedule.trains.length,'筆班表，含換線',matched,'站次');
console.log(Object.fromEntries([...new Set(results.map(r=>r.at(-1)))].map(s=>[s,results.filter(r=>r.at(-1)===s).length])));
assert.deepEqual(outside,[]);
