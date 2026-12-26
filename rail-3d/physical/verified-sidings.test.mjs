import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPhysicalMotion} from './motion.js';
import {createOvertakeSidings} from './overtake-sidings.js';
import {bareTracks,recentred,withVerifiedSidings} from './verified-sidings.js';
import {centred} from './realigned-tracks.js';
import {createRouteRuntime} from './route-runtime.js';
import {withDirectionalTracks} from './directional-tracks.js';
import {distanceM} from '../integration/train-path.js';
import {formationFor} from '../integration/formations.js';

const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
const source=read('network.json'), dispatch=read('dispatch.json');
const directed=withDirectionalTracks(source), pack=withVerifiedSidings(directed);
const limits=read('../../data/tra_track_sections.json').pairs;
assert.notEqual(pack,source);
assert.equal(withVerifiedSidings(pack),pack);
assert.equal(source.ways[2985].nodes.length,38);
assert.equal(source.nodeTags['11582436129'].railway,'buffer_stop');
assert.ok(!source.paths[21735] && !source.paths[21736]);
const collision={...source,paths:{...source.paths,21736:{}}};
assert.equal(withVerifiedSidings(collision),collision);
const newer={...source,paths:{...source.paths,21925:{}}};
const kept=withVerifiedSidings(newer);
assert.equal(kept.paths[21925],newer.paths[21925]);
assert.ok(!kept.paths[21924] && !kept.ways.some(w=>w.id==='nlsc-1025-linfengying-xo-in'));
const profiles={entries:{}}, motion=createPhysicalMotion(source,profiles,dispatch);
const g=motion.geometry, sidings=createOvertakeSidings(pack,dispatch,g);
const previous=createRouteRuntime(directed,null);
// 道岔插入正線之後，舊路徑的起訖、順序與方向必須保留。兩方向都核對，並保留原本的方向修正。
const signs=new Set();
const relaid={84:'rinan-xo-n',85:'rinan-xo-n',20729:'rinan-xo-n',1795:'taitung-xo-n',1797:'taitung-xo-n',20788:'taitung-xo-n',20789:'taitung-xo-n',20791:'taitung-xo-n',20792:'taitung-xo-n',4614:'changhua-xo-s',1126:'zhunan-xo-n',
  824:'miaoli-xo-n',1739:'miaoli-xo-n',21079:'changhua-xo-s',21166:'changhua-xo-s'};
// 渡線原本畫偏、換到正確位置的：樹林、和仁、中壢、富岡、埔心、三坑、西勢；清水往臺中港改走月台東側直接上正線的接軌。
const moved={1347:'shulin-xo-n1',538:'shulin-xo-n2',3722:'heren-xo-n1',4265:'heren-xo-n1',20101:'heren-xo-n1',4282:'heren-xo-n2',20078:'zhongli-xo-s2',
  707:'fugang-xo-1',1255:'puxin-xo-s',20294:'puxin-xo-s',20300:'puxin-xo-s',333:'sankeng-xo-1',1544:'sankeng-xo-2',5242:'xishi-xo-n',928:'qingshui-n'};
for (const [id,name] of Object.entries(relaid)) relaid[id]='nlsc-1222-'+name;
for (const [id,name] of Object.entries(moved)) relaid[id]='nlsc-1223-'+name;
// 改走另一條正線的既有路徑，值是兩站之間應該走的那一股。
const rerouted={352:'194095481',354:'194095481',380:'194095458',1504:'194095477',20918:'773909568'};
// 龍井往沙鹿端：待避股的接軌 2023 年底改到站內側。值是新接法併在一起的那一點。
const longjing={260:'nlsc-1223-longjing-n:b',898:'nlsc-1223-longjing-n:b',20720:'nlsc-1223-longjing-n:b',20758:'nlsc-1223-longjing-n:b',
  894:'11391494257',20142:'11391494257',20756:'11391494257',20757:'11391494257'};
// 整股補上的側線與渡線，端點插在既有正線上；改線區段另外補了新線形的折點（realigned-tracks.js），長度可差到 3.2 m（太麻里往知本十公里，原線一路小鋸齒，拉順後累計短 3.1 m）。
// 這幾股原圖把彎道畫寬了，照空照改直之後短得多：康樂往知本、龍井往大肚、大甲往清水、新營兩端。
const rebent={85729873:8.7,101322681:6.3,27527328:5.2,100978354:4.3,461912851:4.3};
const bend=n=>/:r\d+$/.test(n), slack=ids=>ids.some(bend) ? Math.max(3.2,...ids.filter(bend).map(n=>rebent[n.split(':r')[0]] || 0)) : 0;
const placeOf=(p,n)=>{ const w=p.ways.find(w=>w.nodes.includes(n)); return w.coordinates[w.nodes.indexOf(n)]; };
// 停車點移到月台中間的幾站（recentred），起訖在那幾點的路徑長短差就是停車點移動的距離。
// 停車點沿股道挪到月台中央的（centred）也一樣；挪動時掠過的節點，路徑會多走到或少走到。
const slid=new Set(centred.map(([,stop])=>stop));
const passed=new Set(centred.flatMap(([id,stop])=>{ const [a,b]=[directed,pack].map(p=>p.ways.find(w=>w.id===id)?.nodes), side=(l,n)=>Math.sign(l.indexOf(n)-l.indexOf(stop)); return a ? a.filter(n=>n!==stop && side(a,n)!==side(b,n)) : []; }));
const stopShift=p=>[p.from,p.to].filter(n=>recentred[n] || slid.has(n)).reduce((s,n)=>s+distanceM(placeOf(directed,n),placeOf(pack,n)),0);
const added=n=>String(n).startsWith('nlsc-') || n==='estimated:tra_sched:大林:518370765:3' || bend(n);
for (const [id,p] of Object.entries(directed.paths)) {
  if (p===pack.paths[id] || relaid[id] || rerouted[id] || longjing[id] || pack.paths[id].terminalOnly) continue; // 玉里三條終到車的路徑改停第一月台，在最後一節另外驗
  const prior=previous.unfold(id), changed=g.unfold(id);
  if (!changed.nodeIds.some(added)) continue;
  // 礁溪待避股北端併回正線的那一點（11582436129）是補在正線上的，舊路徑沒有。
  const near=[...prior.nodeIds,...changed.nodeIds].some(n=>slid.has(n)), same=n=>!near || !passed.has(n) && !slid.has(n);
  assert.deepEqual([changed.from,changed.to],[prior.from,prior.to],id);
  assert.deepEqual(changed.nodeIds.filter(n=>!added(n) && same(n) && (n!=='11582436129' || prior.nodeIds.includes(n))),prior.nodeIds.filter(same),id);
  // 台東、玉里的停點還原到合併前的位置（splitMergedStops），路徑本來就差 0.10 m、0.50 m，跟插點無關。
  const merged={2083:.105,2084:.105,20093:.105,20531:.5,21107:.5,21109:.5}[id];
  assert.ok(Math.abs(prior.path.length-changed.path.length)<stopShift(prior)+(slack(changed.nodeIds) || merged || .01),id);
  changed.edges.forEach((e,i)=>{ if (added(changed.nodeIds[i])) signs.add(Math.sign(e.b-e.a)); });
}
assert.deepEqual(signs,new Set([-1,1]));
// 站端渡線改到實際位置的既有路徑：起訖不變、全長差不到 0.7 m（經過改線區段的另計），只換渡線附近幾點，其餘節點順序照舊。
for (const [id,crossover] of Object.entries(relaid)) {
  const prior=previous.unfold(id), now=g.unfold(id), was=new Set(prior.nodeIds), is=new Set(now.nodeIds);
  assert.deepEqual([now.from,now.to],[prior.from,prior.to]);
  assert.ok(Math.abs(prior.path.length-now.path.length)<stopShift(prior)+(now.nodeIds.some(bend) ? 4 : .7),id);
  const dropped=prior.nodeIds.filter(n=>!is.has(n)).length;
  assert.ok(dropped<=(id==='20078' ? 15 : 5),`${id} ${dropped}`); // 中壢那條往埔心方向移了 600 m
  assert.deepEqual(now.nodeIds.filter(n=>was.has(n)),prior.nodeIds.filter(n=>is.has(n)));
  assert.deepEqual([...new Set(now.edges.map(e=>e.wayId).filter(w=>w.includes('-xo') || w===crossover))],[crossover]);
}
// 龍井：起訖不變、長度差不到半公尺，不再走拆掉的那截，改從站內側的道岔接回正線；拆掉的那截也不留在圖上。
for (const [id,joint] of Object.entries(longjing)) {
  const prior=previous.unfold(id), now=g.unfold(id);
  assert.deepEqual([now.from,now.to],[prior.from,prior.to]);
  assert.ok(Math.abs(prior.path.length-now.path.length)<.5,id);
  assert.ok(now.nodeIds.includes(joint) && now.nodeIds.includes('1169739542'),id);
}
for (const n of ['3450845779','3450845780','3450845782','3450845783']) assert.ok(!pack.ways.some(w=>w.nodes.includes(n)),n);
// 改走另一條正線的：起訖不變、不經補上的渡線、每一段都是原路網既有的邊，長度差在 25 m 內，並且真的走在指定的那一股。
{
  const original=new Set(directed.ways.map(w=>w.id));
  for (const [id,main] of Object.entries(rerouted)) {
    const prior=previous.unfold(id), now=g.unfold(id);
    assert.deepEqual([now.from,now.to],[prior.from,prior.to]);
    assert.ok(Math.abs(prior.path.length-now.path.length)<25,id);
    assert.ok(now.edges.every(e=>original.has(e.wayId)),id);
    assert.ok(!prior.edges.some(e=>e.wayId===main) && now.edges.some(e=>e.wayId===main),id);
    assert.equal(new Set(now.nodeIds).size,now.nodeIds.length,id);
  }
}
const addedPaths=pack.extensions.slice(directed.extensions.length).flatMap(e=>Object.entries(e.overtakePaths));
// 停車位置組合：只重組既有的邊，起點與終點各取自兩條既有進路，整條都是其中一條走過的邊。
{
  const linked=id=>[[22029,22086],[22100,22106],[22153,22156],...[22165,22175,22179,22183,22211,22220,22225].map(n=>[n,n])]
    .some(([a,b])=>Number(id)>=a && Number(id)<=b);
  const combos=addedPaths.filter(([id])=>linked(id));
  assert.ok(combos.length>50);
  const known=new Map();
  for (const [id,p] of Object.entries(pack.paths)) if (p.system==='tra_sched' && !linked(id)) {
    const u=g.unfold(id); u.edges.forEach((x,i)=>known.set(x.resource+'|'+u.nodeIds[i],1));
  }
  const ends=new Set();
  for (const [id] of combos) {
    const u=g.unfold(id);
    assert.ok(u.edges.every((x,i)=>known.has(x.resource+'|'+u.nodeIds[i])),id);
    assert.equal(new Set(u.nodeIds).size,u.nodeIds.length,id);
    const key=u.from+'>'+u.to;
    assert.ok(!ends.has(key),id); ends.add(key);
    assert.ok(!Object.entries(pack.paths).some(([k,p])=>!linked(k) && p.system==='tra_sched' && p.from===u.from && p.to===u.to),id);
  }
}
for (const [id,pair] of addedPaths) {
  const u=g.unfold(id);
  assert.equal(u.nodeIds[0],u.from);
  assert.equal(u.nodeIds.at(-1),u.to);
  assert.ok(Math.abs(u.lengthM-u.path.length)<1e-5);
  assert.ok(u.path.length<=limits[pair.map(s=>s.replaceAll('台','臺')).sort().join('|')].maxPathM);
}
// 正線增加道岔後，兩個方向都要走完同一組邊。
const forward=g.unfold(8606), backward=g.unfold(8707);
assert.deepEqual(forward.nodeIds,backward.nodeIds.slice().reverse());
assert.ok(forward.nodeIds.includes('11582436129'));
const stationInfo=read('../../data/tra_station_info.json');
// 林鳳營 2B 的渡線只供這個方向的進站及出站段，不能把整段正線當成雙向。
const triple=['隆田','林鳳營','柳營'];
const request={
  ids:[5600,5624],names:triple.map(s=>'tra_sched:'+s),w:1,half:130,
  coords:triple.map(s=>[stationInfo[s].lon,stationInfo[s].lat]),
  avoidNodes:new Set(['4573433800']),avoidRes:new Set(sidings.body(5600,5624,130))
};
assert.deepEqual(sidings.reroute(request).ids,[21924,21925]);
const extension=pack.extensions.at(-1), permit=extension.yieldWrongWay[21924];
for (const change of [{leg:'out'},{before:'柳營',after:'隆田'}]) {
  const altered={...extension,yieldWrongWay:{...extension.yieldWrongWay,21924:{...permit,...change}}};
  const wrong={...pack,extensions:[...pack.extensions.slice(0,-1),altered]};
  assert.equal(createOvertakeSidings(wrong,dispatch,g).reroute(request),null);
}
const load=train=>{
  const plan=Object.entries(dispatch.plans).find(([key])=>key.startsWith('tra_sched:'+train+':'))[1];
  const stops=JSON.parse(plan.stopSignature).map(([name,arrSec,depSec])=>({
    ...stationInfo[name.slice('tra_sched:'.length)],name:name.slice('tra_sched:'.length),arrSec,depSec,stop:arrSec!==depSec
  }));
  return {train,stops,sys:'tra_sched',carName:'區間車'};
};
for (const [station,slow,fast,main,side,passing=main] of [
  ['龜山','4162','218',[8696,8698],[21918,21919]],
  ['頭城','272','410',[8704,8706],[21935,21936]],
  ['礁溪','4007','203',[8604,8606],[20942,21735]],
  ['林鳳營','3138','1006',[5602,5624],[21939,21925]],
  ['林鳳營','3148','178',[5600,5624],[21924,21925]],
  ['岡山','3151','161',[5116,5129],[22022,20977],[5116,5128]],
  ['永康','3777','179',[5033,5058],[21926,21927]],
  ['竹南','1158','280',[1744,1126],[22091,1124]],
  ['瑞芳','4744','4248',[1677,1693],[21976,1698]],
  ['宜蘭','4193','223',[8587,8597],[21937,21938]],
  ['田中','2153','131',[4650,20393],[21929,21943],[4650,20395]],
  ['田中','2193','165',[4645,20393],[21941,21943],[4650,20395]],
  ['大山','2538','180',[1106,1117],[21921,1115]],
  ['羅東','4033','1',[8563,8567],[21933,21934]],
  ['蘇澳新','554','256',[19544,4096],[19546,20176]],
  ['頭城','653','477',[8609,8612],[21990,21036]],
  ['新營','554','132',[5631,20339],[21991,21992]],
  ['善化','3162','118',[5584,5586],[21993,21994]],
  ['苗栗','2224','182',[5351,1740],[21995,1737]]
]) {
  const a=load(slow), b=load(fast), w=a.stops.findIndex(s=>s.name===station), i=b.stops.findIndex(s=>s.name===station);
  const at=b.stops[i].arrSec;
  assert.ok(a.stops[w].arrSec<at && at<a.stops[w].depSec);
  const tracks=(tr,j)=>motion.record(tr).plan.pathIds.slice(j-1,j+1);
  assert.deepEqual(tracks(a,w),main);
  assert.deepEqual(tracks(b,i),passing);
  // 在同股停靠與通過的兩班，一組從時刻表待避綁定，另一組從即時預估窗發現衝突。
  const planned=load(slow);
  planned.stops[w]._ttYield={by:[b],peers:[b]};
  assert.deepEqual(tracks(planned,w),side);
  // 進路聯鎖在車頭到最後一個分歧點前才選股，逐幀推進到快車到站。
  let changed=0;
  for (let sec=a.stops[w-1].arrSec-75;sec<=at;sec+=10) changed+=motion.planStationTracks([a,b],sec,()=>0,true);
  assert.ok(changed>=1,station);
  // 岡山有兩股可待避：預排與逐幀看到的同時在站車不同，挑到的可以不同股，但都要避開快車進路。
  assert.deepEqual(tracks(a,w),{岡山:[21922,21923]}[station] || side);
  assert.deepEqual(tracks(b,i),passing);
  assert.ok(motion.sample(a,at).dwell);
  const ids=motion.record(a).plan.pathIds;
  for (let j=Math.max(1,w-1);j<=Math.min(w+1,ids.length-1);j++) assert.ok(g.joinable(ids[j-1],ids[j]));
  const occupied=new Set(passing.flatMap(id=>g.unfold(id).edges.map(e=>e.resource)));
  for (const ids of [side,tracks(a,w)]) assert.ok(sidings.body(ids[0],ids[1],137.4).every(e=>!occupied.has(e)));
}
// 猴硐往三貂嶺：正線旁三股側線都沒有月台。要上下客的慢車改停第二月台（瑞芳端走對向正線進站、三貂嶺端渡線回正線），
// 不停的快車走正線越過；車站待避影片也是這樣走。
{
  const slow=load('4706'), fast=load('402'), w=slow.stops.findIndex(s=>s.name==='猴硐'), i=fast.stops.findIndex(s=>s.name==='猴硐');
  const tracks=(tr,j)=>motion.record(tr).plan.pathIds.slice(j-1,j+1);
  const at=fast.stops[i].arrSec, main=[1693,1718], side=[22229,22231], bare=[21736,20936];
  assert.ok(slow.stops[w].stop && !fast.stops[i].stop && slow.stops[w].arrSec<at && at<slow.stops[w].depSec);
  assert.ok(sidings.bareStop(g.unfold(bare[0]).to) && !sidings.bareStop(g.unfold(side[0]).to) && !sidings.bareStop(g.unfold(main[0]).to));
  const planned=load('4706');
  planned.stops[w]._ttYield={by:[fast],peers:[fast]};
  assert.deepEqual(tracks(planned,w),side);
  assert.deepEqual([tracks(slow,w),tracks(fast,i)],[main,main]);
  for (let sec=slow.stops[w-1].arrSec-75;sec<=at;sec+=10) motion.planStationTracks([slow,fast],sec,()=>0,true);
  assert.deepEqual([tracks(slow,w),tracks(fast,i)],[side,main]);
  const body=new Set(sidings.body(...main,137.4));
  assert.ok(side.flatMap(id=>g.unfold(id).edges).every(e=>!body.has(e.resource)));
}
// 玉里 4553 讓 447：派車表把 4553 排在沒有月台的股，實際停第一月台（車窗影片；官方逐分回報每天都是兩班都停、447 先開）。
{
  const slow=load('4553'), fast=load('447'), w=slow.stops.findIndex(s=>s.name==='玉里'), i=fast.stops.findIndex(s=>s.name==='玉里');
  const stop=(tr,j)=>g.unfold(motion.record(tr).plan.pathIds[j-1]).to, at=fast.stops[i].arrSec;
  assert.ok(slow.stops[w].stop && fast.stops[i].stop && slow.stops[w].arrSec<at && fast.stops[i].depSec<slow.stops[w].depSec);
  assert.ok(sidings.bareStop(stop(slow,w)));
  for (let sec=slow.stops[w-1].arrSec-75;sec<=at;sec+=10) motion.planStationTracks([slow,fast],sec,()=>0,true);
  assert.deepEqual([stop(slow,w),stop(fast,i)],['12183049780','9267198385']);
}
// 玉里第三股的兩段都在已打包路網上，不需逆向例外。舊股道的站外起訖點也要對上。
const yuli=sidings.reroute({
  ids:[4017,21063],w:1,half:137.4,names:['三民','玉里','東里'].map(s=>'tra_sched:'+s),
  coords:['三民','玉里','東里'].map(s=>[stationInfo[s].lon,stationInfo[s].lat]),
  avoidNodes:new Set(['9267198386']),avoidRes:new Set(sidings.body(4017,21063,137.4))
});
assert.deepEqual(yuli.ids,[21920,21109]);
assert.equal(yuli.node,'12183049780');
assert.ok(g.joinable(21920,21109));
assert.ok(!extension.yieldWrongWay[21920] && !extension.yieldWrongWay[21109]);

const display=read('display-profiles.json').entries, levels=read('level-profiles.json').entries;
for (const [id,p] of Object.entries(display)) p.level=levels[id];
Object.assign(profiles.entries,display);
const joints=[[21736,'nlsc-1024-houtong-link',2],[21735,'194081466',1]];
for (const id of [...addedPaths.map(([id])=>id),...Object.keys(relaid)]) for (const {wayId} of g.unfold(id).edges) {
  if (wayId.includes('-xo') || ['nlsc-1221-ruifang-3','nlsc-1222-hanben-w-s','nlsc-1222-hanben-e-n','nlsc-1222-tongxiao-4n','nlsc-1223-qingshui-n'].includes(wayId)) joints.push([id,wayId,2]);
}
const crossed=new Set(joints.slice(2).map(x=>x[1]));
assert.equal(crossed.size,70);
for (const id of ['huatan-xo-n','huatan-xo-s','nangang-xo-e','changhua-xo-s','zhunan-xo-n','zhunan-xo-s1','zhunan-xo-s2','rinan-xo-n','taitung-xo-n',
  'hanben-xo-s1','hanben-w-s','hanben-xo-n2','hanben-e-n','ruisui-xo-s','tongxiao-xo-n','tongxiao-4n','fulong-xo-w','fulong-xo-e1','dali-xo-s1','tainan-xo-s2']) assert.ok(crossed.has('nlsc-1222-'+id),id);
for (const id of ['yilan-xo-s2','suaoxin-xo-s',...Object.values(moved)]) assert.ok(crossed.has('nlsc-1223-'+id),id);
function checkElevation(route,i,count) {
  assert.ok(i>0 && i+count<=route.edges.length);
  for (const mode of ['terrain','flat']) for (let k=i;k<i+count;k++) {
    const s=route.path.d[k], l=route.elevation(s-.001,mode), r=route.elevation(s+.001,mode);
    assert.ok(Number.isFinite(l)&&Number.isFinite(r)&&Math.abs(l-r)<.001);
  }
}
for (const [id,way,count] of joints) {
  const route=g.route([id],'tra_sched','#000');
  checkElevation(route,route.edges.findIndex(e=>e.wayId===way),count);
}

// 龜山中間股跨過新停點，頭城南端反向走接線。前後站不動，進站終點與
// 出站起點都要落在已核對的同一停點。接線內部與兩端均檢查兩種高程。
for (const [main,side,way,edges,stop,coordinate] of [
  [[8696,8698],[21918,21919],'nlsc-1024-guishan-mid',37,
    'estimated:tra_sched:龜山:nlsc-1024-guishan-mid:16',[121.86873068,24.90506514]],
  [[8704,8706],[21935,21936],'nlsc-1020-toucheng-s',10,
    'estimated:tra_sched:頭城:194075775:2',[121.82222898291779,24.85905305643076]]
]) {
  const route=g.route(side,'tra_sched','#000');
  const [incoming,outgoing]=side.map(id=>g.unfold(id));
  assert.equal(incoming.from,previous.unfold(main[0]).from);
  assert.equal(outgoing.to,previous.unfold(main[1]).to);
  assert.equal(incoming.to,stop);
  assert.equal(outgoing.from,stop);
  assert.deepEqual(incoming.coordinates.at(-1),coordinate);
  assert.deepEqual(outgoing.coordinates[0],coordinate);
  assert.deepEqual(pack.inferredStops.find(s=>s.id===stop)?.coordinate,coordinate);
  const i=route.edges.findIndex(e=>e.wayId===way);
  assert.equal(route.edges.filter(e=>e.wayId===way).length,edges);
  checkElevation(route,i,edges+1);
}

// 南靖南下中間股只允許在核對兩端占用窗後成對替換。12/14 的 3197 次
// 在這裡待避 115 次，兩端的水上、後壁停點都不動。
{
  const names=['水上','南靖','後壁'].map(s=>'tra_sched:'+s);
  const main=[4952,4953], side=[21966,21967], half=137.4;
  const request={ids:main,names,w:1,half,avoidNodes:new Set(['2027787081']),
    avoidRes:new Set(sidings.body(...main,half))};
  const legal=sidings.reroute({...request,allowPath:()=>true});
  assert.deepEqual(legal,{ids:side,changed:[1],node:'3285339262'});
  assert.equal(g.unfold(side[0]).from,g.unfold(main[0]).from);
  assert.equal(g.unfold(side[1]).to,g.unfold(main[1]).to);
  assert.ok(g.joinable(...side));
  const through=new Set(main.flatMap(id=>g.unfold(id).edges.map(e=>e.resource)));
  assert.ok(sidings.body(...side,half).every(e=>!through.has(e)));
  assert.equal(sidings.reroute(request),null);
  for (const denied of side) assert.equal(sidings.reroute({...request,allowPath:(_,id)=>id!==denied}),null);
  const busy=new Set([...request.avoidRes,...sidings.body(...side,half)]);
  assert.equal(sidings.reroute({...request,avoidRes:busy,allowPath:()=>true}),null);
  assert.equal(sidings.reroute({...request,names:names.slice().reverse(),allowPath:()=>true}),null);

  const slow=load('3197'), rapid=load('115');
  const w=slow.stops.findIndex(s=>s.name==='南靖'), i=rapid.stops.findIndex(s=>s.name==='南靖');
  const r=motion.record(slow), other=motion.record(rapid), before=structuredClone(r.schedule);
  assert.deepEqual(r.plan.pathIds.slice(w-1,w+1),main);
  motion.planStationTracks([slow,rapid],slow.stops[w-1].arrSec-75,()=>0,true);
  assert.deepEqual(r.plan.pathIds.slice(w-1,w+1),side);
  assert.deepEqual(other.plan.pathIds.slice(i-1,i+1),main);
  assert.deepEqual(r.schedule,before);
  const pos=motion.sample(slow,rapid.stops[i].arrSec);
  assert.ok(pos.dwell);
  assert.deepEqual([pos.lon,pos.lat],g.unfold(20345).coordinates.at(-1));
}

// 大甲長停超過一小時，必須在台中港以前看到稍後的終到、始發與對向車。
{
  const trains=['6630','2533','2540','2612','2614','2621'].map(load);
  const a=trains[0],r=motion.record(a),w=a.stops.findIndex(s=>s.name==='大甲');
  const before=r.plan.pathIds, clock=JSON.stringify(r.schedule);
  assert.deepEqual(before.slice(w-1,w+1),[21810,1021]);
  const t=a.stops[w-1].arrSec-60;
  motion.planStationTracks(trains,t,()=>0,true);
  const ids=r.plan.pathIds;
  assert.deepEqual(ids.slice(w-1,w+1),[21945,1011]);
  assert.equal(JSON.stringify(r.schedule),clock);
  for (let j=w-1;j<=w+1;j++) assert.ok(g.joinable(ids[j-1],ids[j]));
  const body=new Set(sidings.body(21945,1011,137.4));
  for (const train of trains.slice(1)) {
    const j=train.stops.findIndex(s=>s.name==='大甲');
    const path=motion.record(train).plan.pathIds;
    for (const id of [path[j-1],path[j]]) if (id!=null) {
      assert.ok(g.unfold(id).edges.every(e=>!body.has(e.resource)));
    }
  }
}

// 太麻里只借新側線兩端的接頭，不能穿過非電化的停點。相反方向與任一站名不符都不可用。
{
  const names=['知本','太麻里','金崙'].map(name=>'tra_sched:'+name);
  const request={ids:[6288,6294],names,coords:names.map(n=>{const v=stationInfo[n.slice(10)];return [v.lon,v.lat]}),w:1,half:130,avoidNodes:new Set(['9267198336','9267198334','9267198335']),
    avoidRes:new Set(sidings.body(6288,6294,130))};
  const result=sidings.reroute(request);
  assert.deepEqual(result.ids,[21946,21947]);
  const edges=result.ids.flatMap(id=>g.unfold(id).edges);
  assert.deepEqual(edges.filter(e=>e.wayId==='179533237').map(e=>e.edgeId),['179533237:7','179533237:0']);
  assert.ok(g.joinable(20568,21946) && g.joinable(21946,21947) && g.joinable(21947,6581));
  assert.equal(sidings.reroute({...request,names:names.slice().reverse()}),null);
  assert.equal(sidings.reroute({...request,names:[names[0],names[1],'tra_sched:大武']}),null);
  const ways=pack.ways.map(w=>w.id==='1175179823'?{...w,tags:{...w.tags,electrified:'no'}}:w);
  assert.equal(createOvertakeSidings({...pack,ways},dispatch,g).reroute(request),null);
}

// 同一條單線進站，兩條北上股分開，站內合流。不能把北上車導入龍港南行線。
{
  const names=['新埔','白沙屯','龍港'].map(s=>'tra_sched:'+s);
  const request={ids:[1091,1100],names,w:1,half:137.4,avoidNodes:new Set(['9212474319']),
    avoidRes:new Set(sidings.body(1091,1100,80))};
  assert.equal(sidings.reroute(request),null);
  const move=sidings.reroute({...request,passLongStay:true});
  assert.deepEqual(move.ids,[1090,21949]);
  assert.ok(g.joinable(...move.ids));
  const side=new Set(sidings.body(1091,1100,80));
  assert.ok(sidings.body(...move.ids,137.4).every(e=>!side.has(e)));
  assert.deepEqual(g.unfold(21949).nodeIds.slice(2),g.unfold(1100).nodeIds.slice(2));
  const opposing=new Set(g.unfold(58).edges.map(e=>e.resource));
  assert.ok(g.unfold(21949).edges.every(e=>!opposing.has(e.resource)));
  assert.equal(sidings.reroute({...request,passLongStay:true,names:names.slice().reverse()}),null);
}
{
  const request={ids:[21946,21947,6581],names:['知本','太麻里','金崙','瀧溪'].map(s=>'tra_sched:'+s),
    w:2,half:80,maxSpan:2,avoidNodes:new Set([pack.paths[21947].to]),avoidRes:new Set(sidings.body(21947,6581,80))};
  const move=sidings.reroute(request);
  assert.deepEqual(move.ids,[21946,21948,6587]);
  assert.ok(g.joinable(21946,21948) && g.joinable(21948,6587) && g.joinable(6587,6591));
  assert.deepEqual(g.unfold(21947).nodeIds.slice(0,-2),g.unfold(21948).nodeIds.slice(0,-2));
}

// 中壢兩股均需使用兩端橫渡線。北上主線仍共用同一組軌道資源。
for (const [arr,dep] of [[21955,21956],[21958,21959]]) {
  const names=['內壢','中壢','埔心'].map(s=>'tra_sched:'+s);
  const request={ids:[612,620],names,w:1,half:80,maxSpan:2,
    coords:names.map(n=>{const v=stationInfo[n.slice(10)];return [v.lon,v.lat]}),
    avoidNodes:new Set([pack.paths[612].to]),avoidRes:new Set(sidings.body(612,620,80))};
  assert.equal(sidings.reroute(request),null);
  const move=sidings.reroute({...request,allowPath:(k,id)=>id===[arr,dep][k]});
  assert.deepEqual(move?.ids,[arr,dep]);
  assert.ok(g.joinable(arr,dep) && g.joinable(arr,dep+1));
  assert.equal(pack.paths[arr].from,pack.paths[612].from);
  assert.equal(pack.paths[dep].to,pack.paths[620].to);
  const north=new Set([1257,1269].flatMap(id=>g.unfold(id).edges.map(e=>e.resource)));
  for (const id of [arr,dep]) {
    const path=g.unfold(id);
    assert.equal(new Set(path.edges.map(e=>e.wayId).filter(w=>w.startsWith('nlsc-1221-zhongli-xo-'))).size,1);
    assert.ok(path.edges.some(e=>north.has(e.resource)));
  }
  assert.equal(sidings.body(arr,dep,80).some(e=>north.has(e)),arr===21955);
}

// 逐股用途表寫明可待避、但原圖進不去或出不來的停車股。有派車的那個方向可以改走，另一個方向不行；
// 前後站的停點不動，與原本那一股在站內不共用軌道。
for (const [stops,arr,dep] of [
  [['彰化','花壇','大村'],22014,22015],
  [['南靖','後壁','新營'],22016,22017],
  [['豐富','苗栗','南勢'],22018,22019],
  [['嘉北','嘉義','水上'],22020,4941],
  [['林內','二水','田中'],22021,3080],
  [['路竹','岡山','橋頭'],22022,20977],
  [['內壢','桃園','鳳鳴'],20461,22023],
  [['南科','新市','永康'],5028,5042],
  [['台北','萬華','板橋'],499,514],
  [['台北','萬華','板橋'],507,514],
  [['暖暖','四腳亭','瑞芳'],20491,22024],
  [['花壇','彰化','成功'],21249,22026],
  [['瑞源','鹿野','山里'],22025,22028],
  [['瑞源','鹿野','山里'],22027,22028],
  [['汐止','汐科','南港'],21167,22087],
  [['汐止','汐科','南港'],21167,22088],
  [['八堵','七堵','百福'],352,385],
  [['八堵','七堵','百福'],354,390],
  [['造橋','竹南','崎頂'],22091,1124],
  [['崎頂','竹南','談文'],32,22092],
  [['崎頂','竹南','談文'],30,22093],
  [['台中港','大甲','日南'],981,1011],
  // 用途表、正射影像或官方回報證實同向越行的各站：現場有第二股，原圖整股漏畫、少接一頭或少一條渡線。
  [['太麻里','知本','康樂'],22094,22096],
  [['太麻里','知本','康樂'],22095,22097],
  [['鎮安','林邊','佳冬'],22107,22108],
  [['鎮安','林邊','佳冬'],22110,22111],
  [['清水','沙鹿','龍井'],22113,22115],
  [['清水','沙鹿','龍井'],22124,22126],
  [['清水','沙鹿','龍井'],20753,20757],
  [['龍井','沙鹿','清水'],22118,22122],
  [['龍井','沙鹿','清水'],22130,22134],
  [['鳳林','南平','林榮新光'],22136,22138],
  [['大山','後龍','龍港'],22139,22140],
  [['豐田','壽豐','平和'],22141,22142],
  [['鳳林','萬榮','光復'],22143,22144],
  [['鳳林','萬榮','光復'],22146,22147],
  [['南平','鳳林','萬榮'],22149,22150],
  [['南平','鳳林','萬榮'],22151,22152],
  [['礁溪','四城','宜蘭'],22159,22161],
  [['宜蘭','四城','礁溪'],22163,22164],
  [['雙溪','貢寮','福隆'],22168,22170],
  [['福隆','貢寮','雙溪'],22173,22174],
  [['和平','漢本','武塔'],22176,22177],
  [['和平','漢本','武塔'],22180,22181],
  [['武塔','漢本','和平'],22184,22186],
  [['武塔','漢本','和平'],22189,22191],
  [['富源','瑞穗','三民'],20516,22194],
  [['富源','瑞穗','三民'],20518,22199],
  [['新埔','通霄','苑裡'],22200,22201],
  [['新埔','通霄','苑裡'],22204,22205],
  [['苑裡','通霄','新埔'],22207,22210],
  [['東竹','東里','玉里'],22212,22214],
  [['東竹','東里','玉里'],22213,22216],
  [['貢寮','福隆','石城'],22218,22219],
  [['大溪','大里','石城'],22221,22222],
  [['談文','大山','後龍'],41,48],
  [['大富','光復','萬榮'],22226,22227],
  [['瑞芳','猴硐','三貂嶺'],22229,22231],
  [['猴硐','瑞芳','四腳亭'],1781,22247],
  [['東里','玉里','三民'],22232,22234]
]) {
  const names=stops.map(s=>'tra_sched:'+s), stop=g.unfold(arr).to;
  const mains=Object.values(dispatch.plans).flatMap(p=>{
    const at=JSON.parse(p.stopSignature).map(x=>x[0]), i=at.indexOf(names[1]);
    return i>0&&at[i-1]===names[0]&&at[i+1]===names[2]?[[p.pathIds[i-1],p.pathIds[i]]]:[];
  }).filter(([a,b])=>g.unfold(a).from===g.unfold(arr).from&&g.unfold(b).to===g.unfold(dep).to&&g.unfold(a).to!==stop);
  assert.ok(mains.length,stops.join('>'));
  const coords=stops.map(n=>{const v=stationInfo[n]??stationInfo[n.replaceAll('台','臺')];return [v.lon,v.lat]});
  const allowPath=(k,id)=>id===[arr,dep][k];
  const move=mains.map(ids=>({ids,r:sidings.reroute({ids,names,coords,w:1,half:80,allowPath,
    avoidNodes:new Set([g.unfold(ids[0]).to]),avoidRes:new Set(sidings.body(...ids,80))})})).find(x=>x.r);
  assert.deepEqual(move?.r.ids,[arr,dep],stops.join('>'));
  assert.equal(move.r.node,stop);
  assert.ok(g.joinable(arr,dep));
  const main=new Set(sidings.body(...move.ids,80));
  assert.ok(sidings.body(arr,dep,80).every(e=>!main.has(e)));
  assert.equal(sidings.reroute({ids:move.ids,names:names.slice().reverse(),w:1,half:80,allowPath,
    avoidNodes:new Set([g.unfold(move.ids[0]).to]),avoidRes:main}),null);
}

// 登記會把一條進路鎖成只有那一組前後站能用。平常派車在別處也走的編號不能登記，要另外編號，否則那一站的換股會整批失效。
for (const [key,plan] of Object.entries(dispatch.plans)) {
  if (!key.startsWith('tra_sched:')) continue;
  const at=JSON.parse(plan.stopSignature).map(x=>x[0].slice(10));
  plan.pathIds.forEach((id,i)=>{
    const only=pack.extensions.map(e=>e.yieldWrongWay?.[id]).find(Boolean);
    if (!only) return;
    const w=only.leg==='in' ? i+1 : i;
    assert.deepEqual([at[w-1],at[w],at[w+1]],[only.before,only.station,only.after],`${key} ${id}`);
  });
}
// 這兩條渡線只補在地圖上，目前沒有進路經過。
for (const id of ['nlsc-1222-hsinchu-xo-n','nlsc-1222-zhunan-xo-s3']) assert.equal(pack.ways.filter(w=>w.id===id).length,1,id);

// 待避進出段只能在站場附近跨到對向正線；離兩端停點各 1.5 km 以外仍走對向正線，就是接錯了母路徑。
// 對向正線＝沒有 service 標記、派車 20 次以上，而且同方向不到 2% 的 way。
{
  const uses=new Map();
  for (const plan of Object.values(dispatch.plans)) for (const id of plan.pathIds) for (const [w,,n] of pack.paths[id]?.walk||[]) {
    const u=uses.get(w)||[0,0]; u[n>0?0:1]++; uses.set(w,u);
  }
  const middle=id=>{
    const u=g.unfold(id), L=u.path.length; let k=0, m=0;
    for (const [w,,n] of pack.paths[id].walk) {
      const from=u.path.d[k], to=u.path.d[k+=Math.abs(n)], c=uses.get(w)||[0,0], total=c[0]+c[1];
      if (!pack.ways[w].tags?.service && total>=20 && c[n>0?0:1]/total<=.02) m+=Math.max(0,Math.min(to,L-1500)-Math.max(from,1500));
    }
    return m;
  };
  assert.ok(middle(1684)>2000);                       // 對照：原圖這條四腳亭→瑞芳整段走往臺北的正線
  // 東里往玉里平常走西正線，前面展望影片裡同方向也有走東正線的班次，兩股都登記。
  // 瑞芳往猴硐第二月台只能從瑞芳端渡線走對向正線進站（往宜蘭的區間車停第二月台待避）。
  const bothWays=new Set([22214,22215,22216,22217,1696,1709,1711,22229,22232,...Array.from({length:6},(_,i)=>22239+i)].map(String));
  for (const [id] of addedPaths) assert.ok(bothWays.has(id) ? middle(id)>1000 : middle(id)===0,id);
}
// 3238 在花壇停靠，154 晚到彰化，兩列車原先都預定用 5091246537。
// 改走另一股只需借用已核對的北上出站段，南下與靜態派車不套用這個例外。
{
  const a=load('3238'), b=load('154');
  const w=a.stops.findIndex(s=>s.name==='彰化'), i=b.stops.findIndex(s=>s.name==='彰化');
  const r=motion.record(a), times=JSON.stringify(r.schedule);
  const tracks=(tr,j)=>motion.record(tr).plan.pathIds.slice(j-1,j+1);
  assert.deepEqual(tracks(a,w),[5305,4826]);
  assert.deepEqual(tracks(b,i),[5311,4826]);
  const reports=new Map([
    [a.train,{stopIndex:w-1,status:2,delay:0,sta:'3370'}],
    [b.train,{stopIndex:i-5,status:2,delay:5,sta:'3410'}]
  ]);
  const t=a.stops[w].depSec-1110;
  const plan=trains=>motion.planStationTracks(trains,t,tr=>tr===b?598:0,true,undefined,
    tr=>tr===a?160:245.7,reports);
  // 145 從追分南下，20:53 到彰化。它會反向使用新進路的短邊，這時不能讓 3238 改股。
  const c=load('145'), south=c.stops.findIndex(s=>s.name==='彰化');
  assert.deepEqual(tracks(c,south),[20783,4618]);
  const cross=g.unfold(20783).edges.find(e=>e.edgeId==='1553579166:0');
  const alternative=g.unfold(20184), out=alternative.edges[2];
  assert.deepEqual([cross.resource,cross.a,cross.b],[out.resource,out.b,out.a]);
  // 進路聯鎖以逐邊時間占用判斷：145 反向用短邊的時段與 3238 出站錯開時可以改股，重疊時不行。
  // 只要求 3238 留在原股、改到 20184 出站或換到旁邊的 103544837（22057，跟 145 的進路完全錯開）、145 與 154 進路不動，且 3238 從到站到下一站，車身逐 2 秒都不與 145 共用任何一邊。
  plan([a,b,c]);
  assert.ok([4826,20184,22057].includes(tracks(a,w)[1]));
  assert.deepEqual(tracks(c,south),[20783,4618]);
  assert.deepEqual(tracks(b,i),[5311,4826]);
  const touch=(x,y,sec)=>{
    const p=motion.sample(x,sec,{officialDelaySec:x===b?598:0}), q=motion.sample(y,sec,{officialDelaySec:y===b?598:0});
    if (!p?.route || !q?.route) return false;
    const body=(u,half)=>new Set(u.route.edges.filter((e,k)=>u.route.path.d[k]<u.chainageM+half && u.route.path.d[k+1]>u.chainageM-half).map(e=>e.resource));
    const B=body(q,y===a?80:122.85);
    return [...body(p,x===a?80:122.85)].some(e=>B.has(e));
  };
  for (let sec=a.stops[w].arrSec;sec<=a.stops[w+1].arrSec;sec+=2) assert.ok(!touch(a,c,sec),'3238×145 '+sec);
  assert.equal(JSON.stringify(r.schedule),times);
  assert.equal(pack.paths[5303].from,pack.paths[5305].from);
  assert.equal(pack.paths[20184].to,pack.paths[4826].to);
  for (let j=w-1;j<=w+1;j++) assert.ok(g.joinable(r.plan.pathIds[j-1],r.plan.pathIds[j]));
  assert.deepEqual(alternative.edges.slice(0,4).map(e=>e.edgeId),
    ['747411523:1','747411523:0','1553579166:0','796686557:0']);
  assert.equal(alternative.nodeIds[4],'7899645072');
  const occupied=[5311,4826].map(g.unfold);
  const avoidNodes=new Set(occupied.flatMap(p=>p.nodeIds));
  const avoidRes=new Set(occupied.flatMap(p=>p.edges.map(e=>e.resource)));
  assert.ok(sidings.body(5303,20184,80).every(e=>!avoidRes.has(e)));
  const names=['花壇','彰化','成功'].map(s=>'tra_sched:'+s);
  const request={ids:[5305,4826],names,w:1,half:80,maxSpan:2,avoidNodes,avoidRes};
  assert.equal(sidings.reroute(request),null);
  const allowPath=(k,id)=>id===[5303,20184][k];
  assert.deepEqual(sidings.reroute({...request,allowPath})?.ids,[5303,20184]);
  assert.equal(sidings.reroute({...request,allowPath,names:names.slice().reverse()}),null);
  assert.equal(sidings.reroute({...request,allowPath,
    avoidRes:new Set([...avoidRes,alternative.edges[0].resource])}),null);
}

// 枋寮兩個方向使用電車線連通的同一月台，保留各自的加祿停點。
// 站外 7464077660 回到單線，不能把兩條進路整段當作獨立股道。
for (const [ids,peers,stations,expected] of [
  [[8912,20098],[6611,11168],['東海','枋寮','加祿'],[21226,21964]],
  [[6611,11168],[8912,20098],['加祿','枋寮','東海'],[21965,21229]]
]) {
  const names=stations.map(s=>'tra_sched:'+s),coords=stations.map(n=>[stationInfo[n].lon,stationInfo[n].lat]);
  const avoidNodes=new Set(peers.flatMap(i=>g.unfold(i).nodeIds));
  const avoidRes=new Set(peers.flatMap(i=>g.unfold(i).edges.map(e=>e.resource)));
  const move=sidings.reroute({ids,w:1,names,coords,avoidNodes,avoidRes,half:123});
  assert.deepEqual(move?.ids,expected);
  assert.ok(g.joinable(...expected));
  assert.equal(pack.paths[expected[0]].from,pack.paths[ids[0]].from);
  assert.equal(pack.paths[expected[1]].to,pack.paths[ids[1]].to);
  assert.ok(sidings.body(...expected,123).every(e=>!avoidRes.has(e)));
  assert.ok(expected.flatMap(id=>pack.paths[id].walk).every(([wi])=>pack.ways[wi].tags.electrified==='contact_line'));
  assert.ok(expected.some(id=>g.unfold(id).nodeIds.includes('7464077660')));
}
assert.deepEqual(g.unfold(21964).nodeIds,[...g.unfold(21228).nodeIds].reverse());

// 金崙第四股。進站沿既有 21034 反向走到同一停點，出站只借側線末端道岔接回南下正線。
{
  const names=['太麻里','金崙','瀧溪'].map(s=>'tra_sched:'+s);
  const peers=[6296,6587,6184,6190,21032,21033];
  const avoidNodes=new Set(peers.flatMap(i=>g.unfold(i).nodeIds));
  const avoidRes=new Set(peers.flatMap(i=>g.unfold(i).edges.map(e=>e.resource)));
  const request={ids:[6296,6587],names,w:1,maxSpan:2,half:88.5,avoidNodes,avoidRes};
  const open={...request,jinlun:true};
  const expected=[21981,21982];
  assert.deepEqual(sidings.reroute(open)?.ids,expected);
  assert.equal(sidings.reroute(request),null);
  assert.equal(sidings.reroute({...open,names:['tra_sched:太麻里','tra_sched:知本','tra_sched:瀧溪']}),null);
  assert.equal(sidings.reroute({...open,names:names.slice().reverse(),ids:[6184,6190]}),null);
  assert.equal(sidings.reroute({...open,avoidNodes:new Set(),avoidRes:new Set()}),null);
  assert.equal(pack.paths[21981].from,pack.paths[6296].from);
  assert.equal(pack.paths[21982].to,pack.paths[6587].to);
  assert.equal(pack.paths[21981].to,'estimated:tra_sched:金崙:1175180549:2');
  assert.deepEqual(g.unfold(21981).nodeIds,g.unfold(21034).nodeIds.slice().reverse());
  assert.ok(g.joinable(21981,21982) && g.joinable(21982,6591));
  assert.ok(g.joinable(6184,6190) && g.joinable(21032,21033));
  assert.deepEqual(pack.paths[21982].walk.slice(0,3).map(([wi,i,n])=>[pack.ways[wi].id,i,n]),
    [['1175180549',2,-3],['1175180548',8,1],['81151560',4,2]]);
  assert.ok(sidings.body(...expected,88.5).every(e=>!avoidRes.has(e)));
  for (const id of ['1175180549','1175180548']) {
    const changed={...pack,ways:pack.ways.map(w=>w.id===id?{...w,tags:{...w.tags,electrified:'no'}}:w)};
    assert.equal(createOvertakeSidings(changed,dispatch,g).reroute(open),null);
  }
}

// 龜山 2B 外股供北上區間車停靠。2A 是兩個方向共用的同一條中線，
// 南下僅能經北、南渡線使用。兩個方向的 37 段不可各畫出一條新軌。
{
  const local=[8617,8619], pass=[21968,21969], south=[21918,21919];
  const mid='nlsc-1024-guishan-mid';
  const route=pair=>g.route(pair,'tra_sched','#000');
  const a=route(local), b=route(pass), c=route(south);
  const edges=r=>r.edges.filter(e=>e.wayId===mid);
  assert.equal(edges(b).length,37);
  assert.deepEqual(edges(b).map(e=>[e.resource,e.a,e.b]),
    edges(c).reverse().map(e=>[e.resource,e.b,e.a]));
  assert.deepEqual(c.edges.filter(e=>e.wayId.startsWith('nlsc-1221-guishan-xo')).map(e=>e.wayId),
    ['nlsc-1221-guishan-xo-in','nlsc-1221-guishan-xo-out']);
  assert.ok([...pass,...south].flatMap(id=>pack.paths[id].walk)
    .every(([wi])=>pack.ways[wi].tags.electrified==='contact_line'));
  assert.equal(g.unfold(pass[0]).from,g.unfold(local[0]).from);
  assert.equal(g.unfold(pass[1]).to,g.unfold(local[1]).to);
  const before=g.unfold(local[0]).to;
  assert.equal(before,'6375463511');
  assert.notEqual(before,g.unfold(pass[0]).to);
  checkElevation(b,b.edges.findIndex(e=>e.wayId===mid),38);
  // 245.7m 與 160m 全車均需容納在分流點內，兩端另留至少 35m。
  for (const [r,pair,other,half] of [[a,local,b,80],[b,pass,a,122.85]]) {
    const busy=new Set(other.edges.map(e=>e.resource));
    assert.ok(sidings.body(...pair,half+35).every(e=>!busy.has(e)));
    const d=r.path.d, pos=r.offsets[1];
    const free=r.edges.map((e,k)=>busy.has(e)?Math.max(d[k]-pos,pos-d[k+1]):Infinity);
    assert.ok(Math.min(...free)>half+35);
  }
  const names=['外澳','龜山','大溪'].map(s=>'tra_sched:'+s);
  const req={ids:local,names,w:1,half:122.85,passGuishan:true,allowPath:()=>true,maxSpan:2,
    avoidNodes:new Set([before]),avoidRes:new Set(a.edges.map(e=>e.resource))};
  assert.deepEqual(sidings.reroute(req)?.ids,pass);
  assert.equal(sidings.reroute({...req,passGuishan:false}),null);
  assert.equal(sidings.reroute({...req,names:names.slice().reverse()}),null);
  assert.equal(sidings.reroute({...req,allowPath:(_,id)=>id!==21969}),null);
  assert.equal(sidings.reroute({...req,avoidRes:new Set([...req.avoidRes,...sidings.body(...south,80)])}),null);
  const slow=load('4235'), fast=load('439'), opp=load('4162'), peer=load('218');
  const index=tr=>tr.stops.findIndex(s=>s.name==='龜山');
  const pair=tr=>motion.record(tr).plan.pathIds.slice(index(tr)-1,index(tr)+1);
  slow.stops[index(slow)]._ttYield={by:[fast],peers:[fast]};
  opp.stops[index(opp)]._ttYield={by:[peer],peers:[peer]};
  const at=fast.stops[index(fast)-1].arrSec-75;
  const plan=trains=>motion.planStationTracks(trains,at,tr=>tr===opp?31200:0,true,undefined,
    tr=>tr===fast?245.7:160,new Map());
  const schedules=()=>[slow,fast,opp].map(tr=>JSON.stringify(motion.record(tr).schedule));
  const initial=schedules();
  assert.deepEqual(pair(slow),local);
  assert.deepEqual(pair(fast),local);
  assert.deepEqual(pair(opp),south);
  // 原股空著就不換；慢車停在原股、對向車停在第二股時兩邊都會碰到（23 秒對 16 秒），取碰得短的。對向車都不動。
  plan([slow,fast,opp]);
  assert.deepEqual(pair(fast),pass);
  assert.deepEqual(pair(opp),south);
  plan([slow,fast]);
  assert.deepEqual(pair(fast),pass);
  assert.deepEqual(pair(slow),local);
  assert.deepEqual(schedules(),initial);
  const free=createPhysicalMotion(source,profiles,dispatch), alone=load('439');
  free.planStationTracks([alone,opp],at,tr=>tr===opp?31200:0,true,undefined,tr=>tr===alone?245.7:160);
  assert.deepEqual(free.record(alone).plan.pathIds.slice(index(alone)-1,index(alone)+1),local);
}

// 竹南另股只准即時查完對向所有占用後成對使用。離站仍用原有進路。
{
  const pair=[21970,20948], main=[1744,1126], sidetrack=[22091,1124];
  const names=['造橋','竹南','崎頂'].map(n=>'tra_sched:'+n);
  const req={ids:main,names,w:1,half:137.4,avoidNodes:new Set([g.unfold(main[0]).to]),
    avoidRes:new Set(sidings.body(...main,137.4))};
  assert.ok(g.joinable(...pair));
  assert.equal(g.unfold(pair[0]).from,g.unfold(main[0]).from);
  assert.equal(g.unfold(pair[1]).to,g.unfold(main[1]).to);
  assert.equal(g.unfold(pair[0]).to,'2050106968');
  assert.deepEqual(sidings.reroute(req)?.ids,sidetrack);
  const permit=(_,id)=>pair.includes(id);
  assert.deepEqual(sidings.reroute({...req,allowPath:permit})?.ids,pair);
  assert.equal(sidings.reroute({...req,names:names.slice().reverse(),allowPath:permit}),null);
  assert.equal(sidings.reroute({...req,allowPath:(_,id)=>id===21970}),null);
  assert.equal(sidings.reroute({...req,allowPath:permit,avoidRes:new Set([...req.avoidRes,...sidings.body(...pair,137.4)])}),null);
  assert.ok(sidings.body(...pair,137.4).every(e=>!req.avoidRes.has(e)));
  const reverse=new Set([30,819].flatMap(id=>g.unfold(id).edges.map(e=>e.resource)));
  assert.ok(g.unfold(21970).edges.some(e=>reverse.has(e.resource)));
}

// 新竹車尾和進站車頭可以在兩個時刻之間先碰上。只有能從千甲接到第三月台，
// 前站尚未離開且沒有其他列車占用候選股，才可採用這條已派過的進路。
{
  // 1257 依公開用途停第二月台，平常跟 1777 不同股；這裡固定成同停第三月台，才驗得到讓位。
  const key=Object.keys(dispatch.plans).find(k=>k.startsWith('tra_sched:1257:')), plan=dispatch.plans[key];
  const here=JSON.parse(plan.stopSignature).findIndex(([n])=>n==='tra_sched:新竹');
  const pathIds=plan.pathIds.with(here-2,773).with(here-1,808).with(here,1);
  const motion=createPhysicalMotion(source,profiles,{...dispatch,plans:{...dispatch.plans,[key]:{...plan,pathIds}}});
  const testBranch=(at,other,delay=0,curve=true)=>{
    const branch=load('1777'), main=load('1257'), traffic=[branch,main];
    if(other) traffic.push(other);
    // 用固定測試曲線模擬最後 60 秒慢行 80 m，並以同時刻等速跑法作反例。
    if(curve) Object.assign(branch.stops.at(-2),{
      rpDep:80220,rpOff:0,rpSegKm:1.377,
      rp:{obs:true,L:1377,T:240,xs:[0,180,240],ys:[0,1297,1377],h:[180,60],m:[0,2,0]}
    });
    const last=()=>motion.record(branch).plan.pathIds.at(-1);
    assert.equal(last(),808);
    const times=JSON.stringify(motion.record(branch).schedule);
    motion.planStationTracks(traffic,at,t=>t===other?16020:t===branch?delay:0,true,
      undefined,t=>t===branch?80:160,undefined,()=>false);
    assert.equal(JSON.stringify(motion.record(branch).schedule),times);
    return last();
  };
  assert.equal(testBranch(80100),20604);
  assert.equal(testBranch(80100,null,0,false),808);
  // 候選股被 1755 占用時不可選 20604；進路聯鎖可改選其他同起訖的空股。
  assert.notEqual(testBranch(80100,load('1755')),20604);
  assert.equal(testBranch(80100,null,120),808);
  // 已離開前站：進路聯鎖允許在車頭到分歧點前（含 35 m 餘裕）換股，位置與時刻不變（時刻已在 testBranch 內核對）。
  assert.ok([808,20604].includes(testBranch(80230)));
  assert.ok(g.joinable(14191,20604));
  assert.equal(g.unfold(20604).to,'3306984108');
  assert.ok(g.route([20604],'tra_sched',null,{suffixM:250}).path.length-g.unfold(20604).path.length>137.4);
}

// 瑞芳後站第三月台。原圖標非電化，實際有電車線，往宜蘭的電聯車也在這裡待避。
{
  const names=['四腳亭','瑞芳','猴硐'].map(n=>'tra_sched:'+n), pair=[21976,1698];
  const a=g.unfold(21976),b=g.unfold(1698), key='nlsc-1221-ruifang-3';
  assert.ok(sidings.ruifangThird && g.joinable(...pair) && g.joinable(1670,21976) && g.joinable(1698,1718));
  assert.equal(a.from,g.unfold(1677).from);
  assert.equal(b.to,g.unfold(1693).to);
  assert.equal(a.to,'3195078997');
  assert.equal(a.to,b.from);
  assert.equal(pack.nodeTags[a.to].railway,'stop');
  for (const id of [key,'975957766','975957769']) assert.equal(g.wayById.get(id).tags.electrified,'contact_line');
  // 停車點離兩端道岔夠遠：進站端是接軌那一股的尾端，出站端是 3195078999。
  const link=a.edges.findLastIndex(e=>e.wayId===key);
  assert.ok(link>0 && a.path.length-a.path.d[link+1]>30+35 && b.path.d[b.nodeIds.indexOf('3195078999')]>30+35);
  const old=withVerifiedSidings({...directed,paths:{...directed.paths,21976:{}}});
  assert.ok(!createOvertakeSidings(old,dispatch,createRouteRuntime(old,null)).ruifangThird);
  const route=g.route(pair,'tra_sched','#000');
  assert.equal(new Set(route.nodeIds).size,route.nodeIds.length);
  assert.ok(!g.unfold(20699).edges.some(e=>route.edges.some(other=>other.resource===e.resource)));
  const allowed=(k,id)=>id===pair[k];
  const request={ids:[1677,1693],names,w:1,half:30,maxSpan:2,allowPath:allowed,
    avoidNodes:new Set(['2044482381']),avoidRes:new Set(sidings.body(1677,1693,80))};
  assert.deepEqual(sidings.reroute(request).ids,pair);
  for (const edit of [{names:names.slice().reverse()},{allowPath:()=>false},
      {avoidNodes:new Set(['2044482381',a.to])},{ids:[1677,21736]}])
    assert.equal(sidings.reroute({...request,...edit}),null);
}

// 大林第三月台。南北端取 OSM 518370763 兩端垂直投影於電化待避股，
// 原站點投影約 −33.9、+216.0 m。160 m 編組停在中點時各餘約 45 m。
{
  const enter=g.unfold(21977), exit=g.unfold(21978), pair=[21977,21978];
  const n=enter.to,old='9055085766',way='518370765';
  assert.ok(sidings.dalin && g.joinable(...pair));
  assert.equal(g.wayById.get(way).tags.electrified,'contact_line');
  assert.equal(exit.from,n);
  assert.equal(enter.from,g.unfold(4791).from);
  assert.equal(exit.to,g.unfold(4795).to);
  assert.equal(enter.nodeIds.at(-2),old);
  assert.equal(exit.nodeIds[1],'5056618074');
  assert.deepEqual({...pack.paths[4792],lengthM:0},{...directed.paths[4792],lengthM:0}); // 走法不變，只有停車點往月台中間移
  assert.equal(g.unfold(20405).from,old);
  assert.equal(pack.nodeTags[n].railway,'stop');
  const offset=enter.path.length-previous.unfold(4792).path.length;
  assert.ok(Math.abs(offset-91.05)<.001 && offset+33.9>80+35 && 216-offset>80+35);
  assert.ok(enter.path.length-enter.path.d[enter.nodeIds.indexOf('5056618072')]>80+35);
  assert.ok(exit.path.d[exit.nodeIds.indexOf('5056618075')]>80+35);
  const prior=g.route([4792,20405],'tra_sched',null), moved=g.route(pair,'tra_sched',null);
  assert.deepEqual(moved.nodeIds,prior.nodeIds);
  assert.deepEqual(moved.edges.map(e=>e.resource),prior.edges.map(e=>e.resource));
  assert.equal(new Set(moved.nodeIds).size,moved.nodeIds.length);
  assert.ok(Math.abs(moved.path.length-prior.path.length)<.001);
  const names=['石龜','大林','民雄'].map(s=>'tra_sched:'+s);
  const req={ids:[4791,4795],names,w:1,half:80,maxSpan:2,dalinPlatform:true,
    allowPath:(k,id)=>id===pair[k],avoidNodes:new Set(['9055085765']),
    avoidRes:new Set(sidings.body(4791,4798,122.85))};
  assert.deepEqual(sidings.reroute(req).ids,pair);
  for (const change of [{half:81},{half:79},{ids:[4791,4798]},{ids:[4792,20405]},
      {names:[...names].reverse()},{dalinPlatform:false},{avoidNodes:new Set([n,'9055085765'])},
      {allowPath:()=>false},{avoidRes:new Set([...req.avoidRes,exit.edges[0].resource])}])
    assert.equal(sidings.reroute({...req,...change}),null);
}

// 六站補上的同向待避進路：原進路起點與下一站終點不變，新路徑沒有折返或重走，轉折角在道岔可通過的範圍。
// 非相鄰兩點（索引差 >4）相距 <15 m 且行進方向相反（點積 < -0.5）視為折返。
function noFold(u) {
  const c=u.coordinates, k=Math.cos(c[0][1]*Math.PI/180)*111320, xy=c.map(([x,y])=>[x*k,y*110574]);
  assert.equal(new Set(u.nodeIds).size,u.nodeIds.length);
  for (let i=0;i<xy.length-1;i++) for (let j=i+5;j<xy.length-1;j++) {
    if (Math.hypot(xy[i][0]-xy[j][0],xy[i][1]-xy[j][1])>=15) continue;
    const a=[xy[i+1][0]-xy[i][0],xy[i+1][1]-xy[i][1]], b=[xy[j+1][0]-xy[j][0],xy[j+1][1]-xy[j][1]];
    assert.ok((a[0]*b[0]+a[1]*b[1])/(Math.hypot(...a)*Math.hypot(...b)||1)>=-.5,u.from+'>'+u.to);
  }
  let max=0;
  for (let i=1;i<xy.length-1;i++) {
    const a=[xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]], b=[xy[i+1][0]-xy[i][0],xy[i+1][1]-xy[i][1]];
    const na=Math.hypot(...a), nb=Math.hypot(...b);
    // 原後壁進路在 4573481148 有 0.16 m 的既有微折，短於 1 m 的邊不計轉折角。
    if (na>1 && nb>1) max=Math.max(max,Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1])/na/nb)))*180/Math.PI);
  }
  return max;
}
for (const [station,main,side,stop,maxTurn] of [
  ['頭城',[8609,8612],[21990,21036],'estimated:tra_sched:頭城:194075775:2',12],
  ['新營',[5631,20339],[21991,21992],'6985420604',12],
  ['善化',[5584,5586],[21993,21994],'12183049807',9],
  ['苗栗',[5351,1740],[21995,1737],'2945424852',11],
  ['新埔',[1089,1091],[21996,20384],'9212474321',10],
  ['林鳳營',[5613,5624],[21997,21925],'estimated:tra_sched:林鳳營:518251125:6',8],
  ['和平',[3762,10882],[3764,21999],'estimated:tra_sched:和平:685611976:2',10]
]) {
  const [a,b]=side.map(id=>g.unfold(id)), [m0,m1]=main.map(id=>g.unfold(id));
  assert.equal(a.from,m0.from,station);
  assert.equal(b.to,m1.to,station);
  assert.equal(a.to,stop,station);
  assert.equal(b.from,stop,station);
  assert.ok(g.joinable(...side),station);
  assert.ok(Math.abs(a.lengthM-a.path.length)<1e-5 && Math.abs(b.lengthM-b.path.length)<1e-5,station);
  for (const u of [a,b]) assert.ok(noFold(u)<maxTurn,station);
  const route=g.route(side,'tra_sched',null);
  assert.ok(noFold(route)<maxTurn,station);
}
// 後到站的車換股時，由站內候選（stationRoutes）提供同起訖的另一組進出段。
// 林鳳營：隆田改停估計停點（5613 起）時，同樣能換進 2B。
for (const [train,station,side,before] of [['2542','新埔',[21996,20384]],['3138','林鳳營',[21997,21925],5613],['4133','和平',[3764,21999]]]) {
  const plan=Object.entries(dispatch.plans).find(([key])=>key.startsWith('tra_sched:'+train+':'))[1];
  const names=JSON.parse(plan.stopSignature).map(s=>s[0]), w=names.indexOf('tra_sched:'+station);
  const coords=names.map(n=>{const v=stationInfo[n.slice(10)];return v?[v.lon,v.lat]:null;});
  const ids=plan.pathIds.slice();
  if (before) {
    ids[w-1]=before;
    ids[w-2]=Number(Object.keys(pack.paths).find(id=>pack.paths[id].to===pack.paths[before].from && pack.paths[id].from===pack.paths[ids[w-2]].from));
    assert.ok(g.joinable(ids[w-2],before),station);
  }
  const list=sidings.stationRoutes({ids,names,coords,w});
  assert.ok(list.some(c=>c.ids[w-1]===side[0] && c.ids[w]===side[1]),station);
  const reversed=sidings.stationRoutes({ids,names:names.map((n,k)=>k===w-1?'tra_sched:苑裡':n),coords,w});
  assert.ok(!reversed.some(c=>c.ids[w-1]===side[0]),station);
}
// 七堵 2A 往百福直走東正線：起訖與原圖相同、前後可接，不碰北行 1488 的任何節點。
{
  const u=g.unfold(380), old=directed.paths[380];
  assert.equal(u.from,old.from);
  assert.equal(u.to,old.to);
  assert.ok(g.joinable(350,380) && g.joinable(380,420));
  assert.ok(u.path.length<=old.lengthM);
  noFold(u);
  const north=new Set(g.unfold(1488).nodeIds);
  assert.ok(u.nodeIds.every(n=>!north.has(n)));
  assert.ok(u.edges.some(e=>e.wayId==='391706268'));
}
// 新埔 12B 在東股 4036446771→4036446770 邊內北行 155 m（邊長 175.06 m 的 0.8854），秋茂園平交道南側。
// 只換既有試點，不另拆母邊；進站段仍在新埔|通霄股道表上限內。
{
  const host=pack.ways.find(w=>w.id==='401195762'), i=host.nodes.indexOf('nlsc-1222-xinpu-xo:b'), south=host.nodes.indexOf('4036446771');
  const kept=host.nodes.filter(n=>!bend(n)), j=kept.indexOf(host.nodes[i]);
  assert.deepEqual([kept[j-1],kept[j+1]],['4036446770','4036446771']);
  assert.equal(host.nodes.filter(n=>n.startsWith('nlsc-1222-xinpu-xo:')).length,1);
  const leg=host.coordinates.slice(i,south+1).reduce((s,c,k,a)=>k ? s+distanceM(a[k-1],c) : 0,0);
  assert.ok(Math.abs(leg-155.56)<.1);
  assert.ok(distanceM(host.coordinates[i],[120.694549766,24.536602106])<1); // 正線照空照重描後，岔位仍在量到的地方
  const u=g.unfold(21996);
  assert.ok(Math.abs(u.lengthM-(5781.7605-103))<3); // 通霄停車點挪到月台中央，近了 103 公尺
  assert.ok(u.lengthM<=limits['新埔|通霄'].maxPathM);
}
// 和平 1A 北出：由 1A 停點經 1A 北端斜接回西正線，終點與原 10882 相同（漢本 2074603441）。
// 不接 11395954492，引上線 11395954491 與東正線往西正線的 1228832680 保留。
{
  const u=g.unfold(21999), old=g.unfold(10882);
  assert.equal(u.from,'estimated:tra_sched:和平:685611976:2');
  assert.equal(u.to,'2074603441');
  assert.equal(u.to,old.to);
  assert.ok(Math.abs(u.lengthM-4233.6688)<.001);
  assert.ok(u.lengthM<=limits['和平|漢本'].maxPathM);
  const at=u.nodeIds.indexOf('nlsc-1222-heping-xo:a');
  assert.deepEqual(u.nodeIds.slice(at-2,at+3),['11395954487','11395954488','nlsc-1222-heping-xo:a','nlsc-1222-heping-xo:b','11395954493']);
  assert.ok(!u.nodeIds.includes('11395954492') && !u.nodeIds.includes('11395954491'));
  assert.ok(pack.ways.some(w=>w.id==='1228832680'));
  for (const id of [3764,20689]) assert.ok(g.joinable(id,21999));
  assert.ok(g.joinable(21999,10892));
}
// 玉里第一月台與兩月台間停留側線、臺東第一與第二月台間兩股，在 OSM 2026-07-02 被併成同一停車點。
// 分開後停車點只屬於月台那一股；進出第一月台的每條路徑在站內全程走 646361650。
{
  const stop='12183049780', owners=id=>pack.ways.filter(w=>w.nodes.includes(id)).map(w=>w.id);
  assert.deepEqual(owners(stop),['646361650']);
  assert.deepEqual(owners('12183049784'),['598401966']);
  assert.ok(pack.ways.find(w=>w.id==='646361663').nodes.includes('osm-split-yuli-646361663:3'));
  assert.ok(pack.ways.find(w=>w.id==='598401965').nodes.includes('osm-split-taitung-598401965:4'));
  assert.deepEqual(pack.ways.find(w=>w.id==='646361650').coordinates[8],[121.3116488,23.3316842]);
  assert.deepEqual(pack.ways.find(w=>w.id==='598401966').coordinates[5],[121.1224992,22.7934859]);
  const ends=Object.entries(pack.paths).filter(([,p])=>p.to===stop||p.from===stop).map(([id])=>Number(id)).sort((a,b)=>a-b);
  assert.deepEqual(ends,[4018,4030,20530,20531,21107,21109,21221,21920,21953,22232,22234,22235,22243,22244]);
  for (const id of ends) {
    // 停點往三民那一側在 646361650 上有 8 段，往東里那一側 1 段。
    const u=g.unfold(id), into=u.to===stop, k=u.edges.some(e=>e.wayId==='608962089')?8:1, edges=into?u.edges.slice(-k):u.edges.slice(0,k);
    assert.ok(edges.every(e=>e.wayId==='646361650'),id);
    assert.ok(!u.edges.some(e=>e.wayId==='646361663'),id);
  }
  // 4018 與 21920 走法相同；原本沿 663 的三條只給終到車，不算成另一股，也不供中途換股。
  assert.deepEqual(pack.paths[4018].walk,pack.paths[21920].walk);
  for (const id of [4018,4030,20530]) assert.equal(pack.paths[id].terminalOnly,true);
  assert.ok(!pack.paths[21920].terminalOnly && !pack.paths[21109].terminalOnly);
  assert.ok(g.joinable(21920,21109) && g.joinable(21920,21953));
  for (const id of [4018,4030,20530]) for (const out of [20531,21107,21109,21953]) assert.ok(g.joinable(id,out));
  for (const id of [4018,4030,20530]) assert.ok(!g.joinable(id,1955));
  // 中途換股不再經併點從 663 跨到 650；三民來的過站車在玉里只剩第一月台 21920 與 2A 兩種停法。
  const plan=dispatch.plans['tra_sched:472:21600:47160'], sig=JSON.parse(plan.stopSignature), names=sig.map(s=>s[0]);
  const w=names.indexOf('tra_sched:玉里'), coords=names.map(n=>{const s=stationInfo[n.slice(10)];return s?[s.lon,s.lat]:null;});
  const list=sidings.stationRoutes({ids:plan.pathIds,names,coords,w});
  assert.ok(list.every(c=>![4018,4030,20530].includes(c.ids[w-1])));
  assert.ok(list.every(c=>c.node==='9267198386'||c.ids[w-1]===21920));
  for (const id of [20651,20652]) assert.ok(g.unfold(id).lengthM<=limits['康樂|臺東'].maxPathM);
  assert.ok(Math.abs(g.unfold(21109).lengthM-6719.506185107344)<.001);
  // 第一月台停車時車身只在 650：長度取模型給 6676 的編組（與 motion.js lengthOf 同一個來源）。
  // 進站側（車尾在停點北方）用整列長，出站兩方向各驗：往東里依模型車身置中取半列，往三民用整列長。
  const t6676=read('../../data/tra_schedule_dense.json').trains.find(t=>t.train==='6676');
  const L=formationFor({systemId:'tra_sched',trainNo:'6676',carName:t6676.carName,typeName:t6676.typeName},'actual').lengths.reduce((a,b)=>a+b,0);
  assert.ok(L>=150);
  const ways=(id,from,to)=>{const u=g.unfold(id), d=u.path.d; return u.edges.filter((e,i)=>d[i+1]>from && d[i]<to).map(e=>e.wayId);};
  const behind=(id,m)=>{const n=g.unfold(id).path.length; return ways(id,n-m,n);};
  for (const id of [21920,4018,4030,20530]) {
    assert.deepEqual([...new Set(behind(id,L))],['646361650'],id);
    for (const out of [20531,21107,21109,21953]) assert.deepEqual([...new Set([...behind(id,L/2),...ways(out,0,L/2)])],['646361650'],id+'>'+out);
  }
  assert.deepEqual([...new Set(ways(21221,0,L))],['646361650']);
}
// 枋野第 3 股：只接既有 575057766 與停點 9266053947，兩向各一組，站外段沿原進出路徑、不新增幾何。
{
  const stop='9266053947';
  for (const [inId,outId,from,to] of [[21983,21984,'9266053944','5518827620'],[21985,21986,'9266053954','9266053944']]) {
    const a=g.unfold(inId), b=g.unfold(outId);
    assert.deepEqual([a.from,a.to,b.from,b.to],[from,stop,stop,to]);
    assert.ok(g.joinable(inId,outId));
    assert.ok(a.edges.slice(-5).every(e=>e.wayId==='575057766') && b.edges.slice(0,5).every(e=>e.wayId==='575057766'));
    for (const u of [a,b]) assert.equal(new Set(u.nodeIds).size,u.nodeIds.length);
  }
  assert.ok(Math.abs(g.unfold(21983).lengthM-6956.2531)<.001 && Math.abs(g.unfold(21985).lengthM-23175.8685)<.001);
  assert.ok(g.unfold(21983).lengthM<=limits['枋山|枋野'].maxPathM && g.unfold(21986).lengthM<=limits['枋山|枋野'].maxPathM);
  assert.ok(g.unfold(21984).lengthM<=limits['大武|枋野'].maxPathM && g.unfold(21985).lengthM<=limits['大武|枋野'].maxPathM);
  const plan=dispatch.plans['tra_sched:411:19380:45780'], names=JSON.parse(plan.stopSignature).map(s=>s[0]);
  const w=names.indexOf('tra_sched:枋野'), coords=names.map(n=>{const s=stationInfo[n.slice(10)];return s?[s.lon,s.lat]:null;});
  assert.ok(sidings.stationRoutes({ids:plan.pathIds,names,coords,w}).some(c=>c.node===stop && c.ids[w-1]===21983 && c.ids[w]===21984));
}
// 雙溪北口：貢寮來車停東正線 1B，北出經北口渡線回西正線往牡丹；原 2045693898 道岔不共用。
{
  const a=g.unfold(21987), b=g.unfold(21988);
  assert.deepEqual([a.from,a.to,b.from,b.to],['289130773','2045693855','2045693855','6985098598']);
  assert.ok(g.joinable(21987,21988) && g.joinable(21988,8657));
  assert.deepEqual(b.nodeIds.slice(0,5),['2045693855','2045693898','nlsc-1222-shuangxi-xo:a','nlsc-1222-shuangxi-xo:b','2045693949']);
  assert.ok(a.lengthM<=limits['貢寮|雙溪'].maxPathM && b.lengthM<=limits['牡丹|雙溪'].maxPathM);
  assert.ok(Math.abs(a.lengthM-5402.3564)<3 && Math.abs(b.lengthM-3241.5318)<3); // 兩側正線重描後各差不到 1 公尺
  for (const u of [a,b]) assert.equal(new Set(u.nodeIds).size,u.nodeIds.length);
  for (const [w,x] of [['194060012',['2045694002','2045693898']],['194060018',['2045693949','289131177']]]) {
    const host=pack.ways.find(v=>v.id===w), i=host.nodes.findIndex(n=>n.startsWith('nlsc-1222-shuangxi-xo'));
    assert.deepEqual([host.nodes[i-1],host.nodes[i+1]],x);
  }
}
// 臺東第三月台外股：既有停點 12183049786 接上 6215／1791 的站外段，鄰站端點不變。
{
  const a=g.unfold(21989), b=g.unfold(22001);
  assert.deepEqual([a.from,a.to,b.from,b.to],[pack.paths[6215].from,'12183049786','12183049786',pack.paths[1791].to]);
  assert.ok(g.joinable(21989,22001));
  assert.ok(a.lengthM<=limits['康樂|臺東'].maxPathM && b.lengthM<=limits['山里|臺東'].maxPathM);
  assert.ok(a.edges.slice(-2).every(e=>e.wayId==='598401992') && b.edges[0].wayId==='598401992');
  for (const u of [a,b]) assert.equal(new Set(u.nodeIds).size,u.nodeIds.length);
  const plan=dispatch.plans['tra_sched:301:23400:39540'], names=JSON.parse(plan.stopSignature).map(s=>s[0]);
  const w=names.indexOf('tra_sched:台東'), coords=names.map(n=>{const s=stationInfo[n.slice(10)];return s?[s.lon,s.lat]:null;});
  assert.ok(sidings.stationRoutes({ids:plan.pathIds,names,coords,w}).some(c=>c.node==='12183049786' && c.ids[w-1]===21989 && c.ids[w]===22001));
}
// 瑞穗北上慢車停第 1 月台：沿站南既有斜接入 801832770，鄰站端點同 3530／3540；只登錄三民→瑞穗→富源。
{
  const a=g.unfold(22002), b=g.unfold(22003);
  assert.deepEqual([a.from,a.to,b.from,b.to],[pack.paths[3530].from,'7499989228','7499989228',pack.paths[3540].to]);
  assert.ok(g.joinable(22002,22003));
  assert.ok(a.lengthM<=limits['三民|瑞穗'].maxPathM && b.lengthM<=limits['富源|瑞穗'].maxPathM);
  assert.ok(a.edges.some(e=>e.wayId==='1436761443') && a.edges.at(-1).wayId==='801832770' && b.edges[0].wayId==='801832770');
  assert.deepEqual(extension.yieldWrongWay[22002],{before:'三民',station:'瑞穗',after:'富源',leg:'in'});
  const plan=dispatch.plans['tra_sched:4521:36000:47820'], names=JSON.parse(plan.stopSignature).map(s=>s[0]);
  const w=names.indexOf('tra_sched:瑞穗'), coords=names.map(n=>{const s=stationInfo[n.slice(10)];return s?[s.lon,s.lat]:null;});
  assert.ok(sidings.stationRoutes({ids:plan.pathIds,names,coords,w}).some(c=>c.node==='7499989228' && c.ids[w-1]===22002 && c.ids[w]===22003));
}
// 只沿既有邊補的成對進出段：停點、可接、無重複節點、只走原路網的 way（或既有補線）、不超過股道表，
// 而且派車表的計畫在這一站能換到這組進出段。
const originalWays=new Set(directed.ways.map(w=>w.id));
function pairedLegs(inId,outId,stop,[before,station,after],plan,known=[]) {
  const a=g.unfold(inId), b=g.unfold(outId), key=s=>s.replaceAll('台','臺');
  assert.deepEqual([a.to,b.from],[stop,stop]);
  assert.ok(g.joinable(inId,outId));
  for (const u of [a,b]) {
    assert.equal(new Set(u.nodeIds).size,u.nodeIds.length);
    assert.ok(u.edges.every(e=>originalWays.has(e.wayId) || known.includes(e.wayId)));
  }
  assert.ok(a.lengthM<=limits[[before,station].map(key).sort().join('|')].maxPathM);
  assert.ok(b.lengthM<=limits[[station,after].map(key).sort().join('|')].maxPathM);
  const p=dispatch.plans[plan], names=JSON.parse(p.stopSignature).map(s=>s[0]);
  const w=names.indexOf('tra_sched:'+station), coords=names.map(n=>{const s=stationInfo[n.slice(10)];return s?[s.lon,s.lat]:null;});
  assert.deepEqual(names.slice(w-1,w+2),[before,station,after].map(s=>'tra_sched:'+s));
  assert.ok(sidings.stationRoutes({ids:p.pathIds,names,coords,w}).some(c=>c.node===stop && c.ids[w-1]===inId && c.ids[w]===outId));
}
// 二水三股源泉往田中：進站沿 20576（540 新補，541、542 用既有 20576／20574），出站接 3085 其餘段。
for (const [inId,outId,stop] of [[22008,22009,'estimated:tra_sched:二水:628285540:1'],[20576,22010,'estimated:tra_sched:二水:628285541:1'],[20574,22011,'estimated:tra_sched:二水:628285542:1']]) {
  assert.deepEqual([g.unfold(inId).from,g.unfold(outId).to],[pack.paths[20576].from,pack.paths[3085].to]);
  assert.deepEqual(extension.yieldWrongWay[outId],{before:'源泉',station:'二水',after:'田中',leg:'out'});
  pairedLegs(inId,outId,stop,['源泉','二水','田中'],'tra_sched:2702:20520:25920');
}
// 猴硐 618、623 兩股瑞芳來車：進站沿 21736 站外段與側線連接，出站沿既有 20938／20937。
for (const [inId,outId,stop] of [[22012,20938,'estimated:tra_sched:猴硐:197122618:0'],[22013,20937,'estimated:tra_sched:猴硐:197122623:0']]) {
  assert.equal(g.unfold(inId).from,pack.paths[21736].from);
  assert.deepEqual(extension.yieldWrongWay[inId],{before:'瑞芳',station:'猴硐',after:'三貂嶺',leg:'in'});
  pairedLegs(inId,outId,stop,['瑞芳','猴硐','三貂嶺'],'tra_sched:4128:18300:30180',['nlsc-1024-houtong-link']);
}
// 沒有月台的股：清單裡每一條都在路網裡；要上下客的車換股時不停進去，連帶改到的下一站也一樣。
{
  const ways=new Set(pack.ways.map(w=>w.id));
  for (const [station,list] of Object.entries(bareTracks)) for (const id of list) assert.ok(ways.has(id),station+' '+id);
  const node=(ids,k)=>pack.paths[ids[k-1]].to, seen=new Set();
  let moved=0;
  for (const plan of Object.values(dispatch.plans)) {
    const names=JSON.parse(plan.stopSignature).map(x=>x[0]), ids=plan.pathIds;
    if (!names[0].startsWith('tra_sched:')) continue;
    const coords=names.map(n=>{const k=n.slice('tra_sched:'.length), v=stationInfo[k]??stationInfo[k.replaceAll('台','臺')]; return v&&[v.lon,v.lat];});
    for (let w=1;w<ids.length;w++) {
      const key=[names[w-1],names[w],names[w+1],ids[w-1],ids[w],ids[w+1]].join();
      if (seen.has(key)) continue;
      seen.add(key);
      const r=sidings.reroute({ids,names,coords,w,half:80,avoidNodes:new Set([node(ids,w)]),avoidRes:new Set(sidings.body(ids[w-1],ids[w],80)),fixed:[],boards:()=>true});
      if (!r) continue;
      moved++;
      for (const k of [w,w+1]) if (node(r.ids,k)!==node(ids,k)) assert.ok(!sidings.bareStop(node(r.ids,k)),names[k]+' '+r.ids.slice(w-1,w+2));
    }
  }
  assert.ok(moved>500,String(moved));
}
// 板橋第二月台兩股：最長 245.7 m 的列車停妥後，頭尾離兩端岔口都還有 40 公尺以上（12 號岔拉開到 3.2 公尺約需 38 公尺），不碰到隔壁股的車。
for (const [stop,way] of [['9748939621','633685394'],['9748939622','633685395']]) {
  const w=pack.ways.find(w=>w.id===way), at=n=>w.nodes.indexOf(n), ends=[at('5981539713'),at('5981539708')].sort((a,b)=>a-b), k=at(stop);
  assert.ok(ends[0]>=0 && ends[0]<k && k<ends[1],stop);
  const run=(a,b)=>{let n=0; for (let i=a;i<b;i++) n+=distanceM(w.coordinates[i],w.coordinates[i+1]); return n;};
  const before=run(ends[0],k), after=run(k,ends[1]);
  assert.ok(Math.min(before,after)>245.7/2+40,`${stop} ${before} ${after}`);
}
// 七堵—八堵有好幾條正線，兩方向派車走不同股，不能當單線要停站車等；金崙—太麻里只有一條線，每一組都共用。
{
  const shared=(a,b)=>{const x=new Set(g.unfold(a).edges.map(e=>e.resource)), y=g.unfold(b).edges; return y.filter(e=>x.has(e.resource)).length/Math.min(x.size,y.length);};
  const pairs=(a,b)=>sidings.pairPaths('tra_sched:'+a,'tra_sched:'+b).flatMap(x=>sidings.pairPaths('tra_sched:'+b,'tra_sched:'+a).map(y=>shared(x,y)));
  assert.ok(Math.min(...pairs('七堵','八堵'))<.2);
  assert.ok(Math.min(...pairs('金崙','太麻里'))>.5);
}

// 南港第三月台：只給在南港終到或始發的車當備用，一路開過去的車選不到。
{
  const names=['汐科','南港','松山'].map(n=>'tra_sched:'+n), at=[121.6069,25.0533], third=[22252,22253,22254,22255,22256,22257];
  const routes=(ids,from,to,w)=>sidings.stationRoutes({ids,names:names.slice(from,to),coords:[null,at,null].slice(from,to),w}).flatMap(r=>r.ids);
  const end=routes([21236],0,2,1), start=routes([451],1,3,0), past=routes([21236,451],0,3,1);
  assert.deepEqual(third.filter(id=>end.includes(id)),[22252,22253]);
  assert.deepEqual(third.filter(id=>start.includes(id)),[22254,22256]);
  assert.ok(third.every(id=>!past.includes(id) && sidings.spare(id)));
}
