// 合成資料只測契約，不用來宣稱真實準確率。真實回放另存報告。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../ntm-live-model.js',import.meta.url),'utf8');
const mutation=process.env.NTM_MODEL_MUTATION;
const mutations={
  identity:["primary===lineId && Number(row.routeId)===ROUTES[lineId].route",'true'],
  clock:['step=obs.dir;', 'step=obs.dir;arrival+=60;'],
  continuity:['const old=sample(previous,now),ideal=', 'const old=null,ideal='],
  stale:['now-at <= TTL','now-at <= 1800'],
  duplicate:['at<=previous.at','at<previous.at'],
  pending:['if(obs.si===origin){','if(false){'],
  sourceAnchor:['nextCall:!t.pending && t.sourceCall.arrivalEpoch>=now-30','nextCall:false'],
  terminalRunIn:['step*(end.progress-old)>1e-8','false'],
  trunkSwitch:['const onTrunk=','const onTrunk=false&&'],
  trunkConfirm:['previous.lines?.[car]===obs.lineId','true'],
  hold:['hold(trains,at,now);',''],
  holdLimit:['HOLD = 600','HOLD = 6000'],
  berths:['BERTHS = 2','BERTHS = 9'],
  passed:['trains.delete(car);continue;',''],
  relocate:['if(!joins && (!stale || arriving))continue;','if(!joins)continue;'],
  staleTrunk:['(stale || previous.lines','(previous.lines'],
  arriving:['(!stale || arriving)','(!stale)'],
  pendingFreshness:['const atOrigin=obs.si===(obs.dir>0?0:ROUTES[obs.lineId].codes.length-1);','const atOrigin=false;'],
};
const ctx={};
let code=source;
if(mutation){const pair=mutations[mutation];assert(pair&&code.includes(pair[0]));code=code.replace(...pair);}
vm.runInNewContext(code,ctx);
const api=ctx.NtmLiveModel;
let checks=0;
function test(name,run){run();checks++;console.log('PASS '+name);}
const at=1790729000;
function packet(line,si,dir,seconds,car='212'){
  const route=api.ROUTES[line],feed=route.feed,groups=Array.from({length:feed==='ankeng'?2:6},()=>({}));
  const gi=feed==='ankeng'?(dir>0?0:1):(dir>0?(si<9?0:line==='V'?1:2):(si<9?5:line==='V'?3:4));
  groups[gi][route.codes[si]]={routeId:route.route,timeRouteId:route.route,time:seconds,carNum:car};
  return {gpsData:groups};
}
const get=(model,feed='ankeng',now=at)=>api.system(model,feed,now)?.trains[0];
test('上下行標準站間秒各自正確，停站 30 秒不併入行車',()=>{
  assert.equal(api.run('K',4,5),180);assert.equal(api.run('K',5,4),170);
  for(const dir of [1,-1]){const m={};api.update(m,'ankeng',packet('K',4,dir,60),at,at);
    const t=get(m),c=t.calls[0],next=t.calls[1];
    assert.equal(c.arrivalEpoch,at+60);assert.equal(c.departureEpoch,at+90);
    assert.equal(next.arrivalEpoch,c.departureEpoch+api.run('K',4,4+dir));
    assert.equal(api.sample(t,at+75),4);
  }
});
test('來源時間是錨點；接收延遲不重新起算',()=>{
  const m={};api.update(m,'ankeng',packet('K',4,1,100),at,at+45);
  assert.equal(get(m).calls[0].arrivalEpoch,at+100);
});
test('匿名預告保留看板，不創造車號、不帶動其他車',()=>{
  const m={},p=packet('K',4,1,60,'');api.update(m,'ankeng',p,at,at);
  assert.equal(api.rows('ankeng',p).length,1);assert.equal(api.system(m,'ankeng',at).trains.length,0);
});
test('共線的另一支線倒數不得繼承前車車號',()=>{
  const p={gpsData:[{V08:{routeId:4,timeRouteId:3,time:60,time3:60,time4:660,carNum:'105'}},{},{},{},{},{}]};
  assert.equal(api.rows('danhai',p,true).length,2);
  assert(api.rows('danhai',p,true).every(r=>r.car===null));
  p.gpsData[0].V08.timeRouteId=4;p.gpsData[0].V08.time=660;
  assert.equal(api.rows('danhai',p,true).find(r=>r.lineId==='VB').car,'105');
  assert.equal(api.rows('danhai',p,true).find(r=>r.lineId==='V').car,null);
});
test('同批快取、倒序封包不能續命或改軌跡',()=>{
  const m={};api.update(m,'ankeng',packet('K',4,1,100),at,at);
  const before=JSON.stringify(m);
  assert.equal(api.update(m,'ankeng',packet('K',5,1,100),at,at+20),false);
  assert.equal(api.update(m,'ankeng',packet('K',3,1,100),at-1,at+20),false);
  assert.equal(JSON.stringify(m),before);
});
test('過期及未來封包拒收；官方這批沒列到的車照原軌跡繼續開，不冒充剛更新',()=>{
  for(const time of [at-151,at+6,NaN])assert.equal(api.update({},'ankeng',packet('K',4,1,60),time,at),false);
  const m={};api.update(m,'ankeng',packet('K',4,1,60),at,at);
  api.update(m,'ankeng',packet('K',5,1,60,'213'),at+100,at+100);
  const t=api.system(m,'ankeng',at+151).trains.find(t=>t.publicLabel==='212');
  assert(t,'缺訊不刪車');assert.equal(t.sourceAt,at);assert.notEqual(t.nextCall.basis,'official');
  assert(api.sample(t,at+151)>4);
});
test('同車短暫漏列仍維持原身分與軌跡',()=>{
  const m={};api.update(m,'ankeng',packet('K',4,1,60),at,at);
  const old=get(m);api.update(m,'ankeng',{gpsData:[{},{}]},at+55,at+55);
  const next=get(m,'ankeng',at+60);
  assert.equal(next.vehicleId,old.vehicleId);assert.equal(next.sourceAt,at);
});
test('反覆回報到站不重置既有到站時間，不每批多加停站',()=>{
  const m={};api.update(m,'ankeng',packet('K',3,1,10),at,at);
  const initial=get(m).calls[0].arrivalEpoch;
  api.update(m,'ankeng',packet('K',3,1,0),at+20,at+20);
  assert.equal(get(m,'ankeng',at+20).calls[0].arrivalEpoch,initial);
  assert.equal(get(m,'ankeng',at+20).calls[1].arrivalEpoch,initial+30+api.run('K',3,4));
});
test('起點倒數不是發車指令，待發車沒有虛構的後續到站事件',()=>{
  for(const dir of [1,-1])for(const seconds of [0,1,4,180]){
    const m={},origin=dir>0?0:8;api.update(m,'ankeng',packet('K',origin,dir,seconds),at,at);
    const t=get(m);assert.equal(t.calls.length,1);assert.equal(t.calls[0].departureEpoch,null);
    assert.equal(api.sample(t,at+149),origin);
  }
});
test('凍結正倒數不能藉名冊逾期重新冒充新車',()=>{
  const m={};for(const offset of [0,55,110,165,220])api.update(m,'ankeng',packet('K',4,1,100),at+offset,at+offset);
  assert.equal(get(m,'ankeng',at+220).sourceAt,at,'凍結的倒數不算新資料');
  api.update(m,'ankeng',packet('K',4,1,99),at+221,at+221);
  assert.equal(get(m,'ankeng',at+221).sourceAt,at+221);
});
test('起點非零秒值反覆回報仍是待發，不可當行車倒數凍結而丟失車號',()=>{
  for(const line of ['V','VB','K'])for(const dir of [1,-1])for(const seconds of [2,4,180]){
    const m={},feed=api.ROUTES[line].feed,origin=dir>0?0:api.ROUTES[line].codes.length-1;
    for(const offset of [0,55,110,165,220]){
      api.update(m,feed,packet(line,origin,dir,seconds),at+offset,at+offset);
      const t=get(m,feed,at+offset);assert(t,'新批次仍確認的待發車不能消失');
      assert.equal(t.sourceAt,at+offset);assert(t.pending);assert.equal(t.calls.length,1);
      assert.equal(t.calls[0].departureEpoch,null);assert.equal(api.sample(t,at+offset+149),origin);
    }
    assert.equal(api.system(m,feed,at+371),null,'整份來源逾期仍必須退場');
  }
});
test('換批次起點連續、雙向不倒退，校正速度有上限',()=>{
  for(const dir of [1,-1]){
    const m={};api.update(m,'ankeng',packet('K',4,dir,100),at,at);
    const old=get(m),now=at+30,p=api.sample(old,now);
    api.update(m,'ankeng',packet('K',4,dir,5),now,now);
    const t=get(m,'ankeng',now);assert.equal(api.sample(t,now),p);
    for(let i=1;i<t.trajectory.length;i++){
      const a=t.trajectory[i-1],b=t.trajectory[i];assert(dir*(b.progress-a.progress)>=-1e-8);
      if(Math.abs(b.progress-a.progress)>1e-8)assert(b.epoch>a.epoch);
    }
    assert.equal(t.quality.source,'ntm-constrained');
  }
});
test('同車矛盾列不任選；保留上一筆有效軌跡',()=>{
  const m={};api.update(m,'ankeng',packet('K',4,1,60),at,at);
  const p=packet('K',5,1,100);Object.assign(p.gpsData[1],packet('K',3,-1,30).gpsData[1]);
  api.update(m,'ankeng',p,at+55,at+55);
  assert.equal(get(m,'ankeng',at+55).sourceAt,at);
});
test('官方倒數與動畫時鐘分離；平順追趕不能延後官方 ETA',()=>{
  for(const line of ['V','VB','K'])for(const dir of [1,-1]){
    const feed=api.ROUTES[line].feed,m={};
    api.update(m,feed,packet(line,4,dir,100),at,at);
    const prior=get(m,feed),now=at+30,old=api.sample(prior,now);
    api.update(m,feed,packet(line,4,dir,5),now,now);
    const t=get(m,feed,now);
    assert.equal(api.sample(t,now),old,'不能為了對準 ETA 瞬移');
    assert(t.calls[0].arrivalEpoch>now+5,'此案例須真的觸發動畫追趕延遲');
    assert.equal(t.nextCall.arrivalEpoch,now+5);
    assert.equal(t.nextCall.stationIndex,4);assert.equal(t.nextCall.basis,'official');
    assert.equal(t.sourceCall.arrivalEpoch,now+5);
    assert.notEqual(get(m,feed,now+36).nextCall.basis,'official','已過官方到站窗不能繼續冒充即時');
  }
});
test('反覆到站保留動畫歷史，但跟車卡仍對準這一批的官方到站站點',()=>{
  const m={};api.update(m,'ankeng',packet('K',3,1,10),at,at);
  const original=get(m).calls[0].arrivalEpoch;
  for(const offset of [20,40,60]){
    api.update(m,'ankeng',packet('K',3,1,0),at+offset,at+offset);
    const t=get(m,'ankeng',at+offset);
    assert.equal(t.calls[0].arrivalEpoch,original,'重複 0 秒不是新的到站事件');
    assert.equal(t.nextCall.stationIndex,3);assert.equal(t.nextCall.arrivalEpoch,at+offset);
    assert.equal(t.nextCall.basis,'official');
  }
});
test('官方時間不從接收時刻重算，也不因凍結或矛盾資料續命',()=>{
  const m={};api.update(m,'ankeng',packet('K',4,1,100),at,at+25);
  assert.equal(get(m,'ankeng',at+25).nextCall.arrivalEpoch,at+100);
  api.update(m,'ankeng',packet('K',4,1,100),at+50,at+50);
  assert.equal(get(m,'ankeng',at+50).sourceCall.sourceAt,at);
  api.update(m,'ankeng',packet('K',4,-1,40),at+60,at+60);
  assert.equal(get(m,'ankeng',at+60).sourceCall.sourceAt,at);
  assert.equal(get(m,'ankeng',at+151).sourceAt,at);
});
test('終點保留至資料逾期；跳過待發批次也可在同站折返',()=>{
  const m={};api.update(m,'ankeng',packet('K',8,1,0),at,at);
  assert.equal(api.sample(get(m),at+60),8);
  const id=get(m).vehicleId;
  api.update(m,'ankeng',packet('K',7,-1,140),at+55,at+55);
  const t=get(m,'ankeng',at+55);assert.equal(t.direction,1);assert.equal(t.vehicleId,id);
  assert.equal(api.sample(t,at+55),8);
});
test('異支線只可在共用終點換線，不能從 V11 跳至 V26',()=>{
  const m={};api.update(m,'danhai',packet('V',10,1,0,'110'),at,at);
  api.update(m,'danhai',packet('VB',11,-1,0,'110'),at+55,at+55);
  assert.equal(get(m,'danhai',at+55).lineId,'V');
  const shared={};api.update(shared,'danhai',packet('V',0,-1,0,'110'),at,at);
  api.update(shared,'danhai',packet('VB',1,1,120,'110'),at+55,at+55);
  assert.equal(get(shared,'danhai',at+55).lineId,'VB');
  assert.equal(api.sample(get(shared,'danhai',at+55),at+55),0);
});
test('官方說已到終點、畫面還差一截：把剩下的路開完再折返，不停在站外也不中途消失',()=>{
  // 沿用上一輪的列扣掉經過秒數會變成 0 秒＝已到站（2026-12-29 三個終點站一早上 11 次）。
  for(const [line,si,dir]of [['V',0,-1],['VB',0,-1],['V',10,1],['VB',11,1],['K',0,-1],['K',8,1]]){
    const feed=api.ROUTES[line].feed,m={},id=`${line}${dir}`;
    api.update(m,feed,packet(line,si,dir,60),at,at);
    const now=at+25,before=api.sample(get(m,feed,now),now);
    assert(Math.abs(before-si)>.15,id+'：此案例畫面須還沒到站');
    api.update(m,feed,packet(line,si,dir,0),now,now);
    let q=api.sample(get(m,feed,now),now);assert.equal(q,before,id+'：不能瞬移');
    for(let t=now;t<=now+55;t+=5){const p=api.sample(get(m,feed,t),t);assert(dir*(p-q)>=-1e-8,id+'：不能倒退');q=p;}
    assert.equal(q,si,id+'：要開到終點');
    // 下一批改報在同一站待發：同一台車接著折返，中間沒有不見。
    const later=now+55;api.update(m,feed,packet(line,si,-dir,0),later,later);
    const t=get(m,feed,later);assert(t.pending,id+'：要認得它在待發');
    assert.equal(t.direction,dir>0?1:2);assert.equal(api.sample(t,later),si);
  }
});
test('共線段上官方連兩批改報另一條線：同一台車原地接著開；只報錯一批、過了分岔都不認',()=>{
  for(const dir of [1,-1])for(const [from,to]of [['V','VB'],['VB','V']]){
    const m={},si=4;api.update(m,'danhai',packet(from,si,dir,40,'110'),at,at);
    const id=get(m,'danhai').vehicleId,once=at+20,now=at+75;
    api.update(m,'danhai',packet(to,si,dir,20,'110'),once,once);
    assert.equal(get(m,'danhai',once).lineId,from,'只報一批先不換');
    const back=JSON.parse(JSON.stringify(m));api.update(back,'danhai',packet(from,si+dir,dir,60,'110'),now,now);
    assert.equal(get(back,'danhai',now).lineId,from);assert.equal(get(back,'danhai',now).sourceAt,now,'改回來就照原線接著開');
    const before=api.sample(get(m,'danhai',now),now);
    api.update(m,'danhai',packet(to,si+dir,dir,60,'110'),now,now);
    const t=get(m,'danhai',now);
    assert.equal(t.lineId,to);assert.equal(t.vehicleId,id);assert.equal(api.sample(t,now),before,'不能瞬移');
    assert.equal(t.destinationStationIndex,dir>0?api.ROUTES[to].codes.length-1:0);
  }
  const m={};api.update(m,'danhai',packet('V',9,1,40,'110'),at,at);
  for(const offset of [20,40])api.update(m,'danhai',packet('VB',9,1,40,'110'),at+offset,at+offset);
  assert.equal(get(m,'danhai',at+40).lineId,'V','V10 與 V28 不是同一站');
});
// 2026-12-31 起：官方暫時沒列的車不收（當天下午實錄，到終點後不見又冒出來淡海 75 次、安坑 48 次）。
const empty={danhai:{gpsData:[{},{},{},{},{},{}]},ankeng:{gpsData:[{},{}]}};
const quiet=(m,feed,from,to)=>{for(let t=from;t<=to;t+=55)api.update(m,feed,empty[feed],t,t);};
test('到終點後官方沒列：留在月台等，列成下一班就同一台接著開；等太久才收',()=>{
  for(const [line,si,dir]of [['V',0,-1],['VB',0,-1],['V',10,1],['VB',11,1],['K',0,-1],['K',8,1]]){
    const feed=api.ROUTES[line].feed,m={},id=`${line}${dir}`;
    api.update(m,feed,packet(line,si,dir,0),at,at);quiet(m,feed,at+55,at+495);
    for(let t=at+5;t<=at+495;t+=5)assert.equal(api.sample(m.feeds[feed].trains[0],t),si,id+'：要一直停在月台');
    const waited=JSON.parse(JSON.stringify(m)),name=get(m,feed,at+495).vehicleId;
    api.update(m,feed,packet(line,si,-dir,0),at+550,at+550);
    const t=get(m,feed,at+550);assert(t.pending,id);assert.equal(t.vehicleId,name);assert.equal(t.direction,dir>0?1:2);
    quiet(waited,feed,at+550,at+770);assert.equal(api.system(waited,feed,at+770).trains.length,0,id+'：等太久要收');
  }
});
test('起站等發車、半路上官方都沒列：等發車的留在原地，半路的照推估開到終點，中間不倒退',()=>{
  const wait={};api.update(wait,'ankeng',packet('K',0,1,0),at,at);quiet(wait,'ankeng',at+55,at+385);
  assert.equal(api.sample(get(wait,'ankeng',at+400),at+400),0);
  for(const dir of [1,-1]){
    const m={},dest=dir>0?8:0;api.update(m,'ankeng',packet('K',4,dir,60),at,at);let q=api.sample(get(m),at);const end=get(m).trajectory.at(-1).epoch;
    for(let t=at;t<=end+60;t+=5){if((t-at)%55===0&&t>at)api.update(m,'ankeng',empty.ankeng,t,t);
      const x=get(m,'ankeng',t);assert(x,'半路不能不見');const p=api.sample(x,t);assert(dir*(p-q)>=-1e-8);q=p;}
    assert.equal(q,dest);
  }
});
test('終點月台停不下時，先收最久沒被列出的那台；剛被列出的都留著',()=>{
  const m={};['201','202','203'].forEach((car,i)=>api.update(m,'ankeng',packet('K',8,1,0,car),at+i*55,at+i*55));
  assert.equal(api.system(m,'ankeng',at+110).trains.length,3);
  quiet(m,'ankeng',at+165,at+165);
  assert.deepEqual([...api.system(m,'ankeng',at+165).trains].map(t=>t.publicLabel).sort(),['202','203']);
});
test('沒被列出的車擋在半路，官方有列的車要開過去時才收',()=>{
  const lone={},m={};
  for(const x of [lone,m]){api.update(x,'ankeng',packet('K',6,1,200,'201'),at,at);quiet(x,'ankeng',at+55,at+165);}
  api.update(lone,'ankeng',empty.ankeng,at+190,at+190);
  api.update(m,'ankeng',packet('K',6,1,5,'202'),at+190,at+190);
  assert.equal(get(lone,'ankeng',at+190).publicLabel,'201');
  assert.deepEqual([...api.system(m,'ankeng',at+190).trains].map(t=>t.publicLabel),['202']);
});
test('留著的車再被列出：離太遠就從官方位置重新開始；共線段改線、從起站開出都原地接',()=>{
  const far={};api.update(far,'ankeng',packet('K',8,1,0),at,at);quiet(far,'ankeng',at+55,at+165);
  api.update(far,'ankeng',packet('K',3,-1,60),at+220,at+220);
  const t=get(far,'ankeng',at+220);assert.equal(t.sourceAt,at+220);assert.equal(t.direction,1);
  assert(Math.abs(api.sample(t,at+220)-3)<1);
  const m={};api.update(m,'danhai',packet('VB',0,1,0,'110'),at,at);quiet(m,'danhai',at+55,at+165);
  api.update(m,'danhai',packet('V',1,1,40,'110'),at+220,at+220);
  const n=get(m,'danhai',at+220);assert.equal(n.lineId,'V');assert.equal(api.sample(n,at+220),0,'從月台開出去，不能瞬移到半路');
});
test('正要進終點、官方已列成下一班：先開進月台再接，不瞬移',()=>{
  const m={};api.update(m,'ankeng',packet('K',7,1,100),at,at);quiet(m,'ankeng',at+55,at+165);
  const now=at+220,before=api.sample(get(m,'ankeng',now),now);assert(before>7&&before<8);
  api.update(m,'ankeng',packet('K',8,-1,0),now,now);
  assert.equal(api.sample(get(m,'ankeng',now),now),before);
  let last=before;for(let k=now;k<=now+165;k+=5){if(k>now&&(k-now)%55===0)api.update(m,'ankeng',packet('K',8,-1,0),k,k);const p=api.sample(get(m,'ankeng',k),k);assert(p>=last-1e-8);last=p;}
  const t=get(m,'ankeng',now+165);assert.equal(last,8);assert(t.pending);assert.equal(t.direction,1);
});
test('車號跨來源不相撞、跨午夜不中斷',()=>{
  const m={};api.update(m,'ankeng',packet('K',4,1,60,'110'),at,at);
  api.update(m,'danhai',packet('V',4,1,60,'110'),at,at);
  assert.notEqual(get(m).vehicleId,get(m,'danhai').vehicleId);
  const n={};api.update(n,'ankeng',packet('K',4,1,60,'110'),at+86400,at+86400);
  assert.equal(get(m).vehicleId,get(n,'ankeng',at+86400).vehicleId);
});
// 淡海官網 2026-12 起改給逐車 cars；Worker 用 ntm_cars_compat.mjs 轉回 gpsData，網頁與 App 共用同一份。
const {danhaiCompat}=await import('./ntm_cars_compat.mjs');
const recorded=JSON.parse(fs.readFileSync(new URL('./fixtures/danhai-cars-1229.json',import.meta.url),'utf8')).packets;
test('淡海新格式（逐車）：實錄兩輪轉換後，官方每台車都在、同線同向、位置在官方那兩站之間',()=>{
  const m={},raw={};
  for(const p of recorded){const t=Date.parse(p.at)/1000;api.update(raw,'danhai',p.src,t,t);api.update(m,'danhai',danhaiCompat(p.src,t),t,t);}
  assert.equal((api.system(raw,'danhai',Date.parse(recorded[1].at)/1000)?.trains||[]).length,0,'對照：不轉換就一台都認不出來');
  const p=recorded[1],now=Date.parse(p.at)/1000,by=new Map(api.system(m,'danhai',now).trains.map(t=>[t.publicLabel,t]));
  let seen=0;
  for(const c of p.src.cars){
    const line=c.color==='green'?'V':'VB',codes=api.ROUTES[line].codes,si=codes.indexOf(c.station),dir=c.direction==='up'?1:-1;
    if(c.stale||si===(dir>0?0:codes.length-1)) continue; // 端點還沒開的車由班表決定何時出現
    const t=by.get(c.carNum); assert(t,`少了 ${c.carNum}`); seen++;
    assert.equal(t.lineId,line); assert.equal(t.direction,dir>0?2:1);
    assert(Math.abs(api.sample(t,now)-(si-dir*.5))<=.75,`${c.carNum} 不在 ${c.prev_station}～${c.station} 之間`);
  }
  assert(seen>=8);
});
test('淡海轉換：沿用上一輪的車要扣掉經過的秒數；共線站同時給兩線倒數；官網改回舊格式就原樣放行',()=>{
  const car=(x)=>({carNum:'201',color:'blue',direction:'up',station:'V05',prev_station:'V04',time:80,drivingTime:'08:00',last_seen_ts:at,stale:false,...x});
  const g=danhaiCompat({cars:[car(),car({carNum:'202',color:'green',station:'V03',time:20})]},at).gpsData;
  assert.equal(g[0].V05.time,80); assert.equal(g[0].V05.carNum,'201'); assert.equal(g[0].V05.time4,80);
  assert(g[0].V05.time3>20,'另一線下一班也要有倒數');
  assert.equal(danhaiCompat({cars:[car({stale:true})]},at+30).gpsData[0].V05.time,50);
  const old=packet('V',4,1,60); assert.equal(danhaiCompat(old,at),old);
  assert.equal(danhaiCompat(null,at),null);
});
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('網站、原生 App 都載入逐車模型',()=>{
  assert(html.includes('<script src="./ntm-live-model.js"></script>'));
  assert(fs.readFileSync(new URL('../app/scripts/prepare-web.mjs',import.meta.url),'utf8').includes("'ntm-live-model.js'"));
});
console.log(`${checks}/${checks} NTM model contracts passed`);
