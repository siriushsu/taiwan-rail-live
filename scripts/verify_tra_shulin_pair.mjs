// node scripts/verify_tra_shulin_pair.mjs
// 以本地站場資料配合固定的相對到離時刻。只在本程序內取出選路函式，未改動模組檔或路網。
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=new URL('../rail-3d/physical/', import.meta.url).href
function moduleData(filename,extra=x=>x){
 const code=extra(fs.readFileSync(filename,'utf8')).replaceAll("from './","from '"+dir).replaceAll("from '../","from '"+dir+"../");
 return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
}
const read=name=>JSON.parse(fs.readFileSync(new URL(dir+name+'.json')));
const {withDirectionalTracks}=await import(dir+'directional-tracks.js'),{withVerifiedSidings}=await import(dir+'verified-sidings.js'),{createRouteRuntime}=await import(dir+'route-runtime.js'),{createOvertakeSidings}=await import(dir+'overtake-sidings.js'),{makeTopology}=await import(dir+'topology.js')
const directed=withDirectionalTracks(read('network'))
const pack=withVerifiedSidings(directed),geometry=createRouteRuntime(pack,null),sidings=createOvertakeSidings(pack,read('dispatch'),geometry)
const p=geometry.unfold(21971), {ways}=pack,nodes={}
for(const w of ways)w.nodes.forEach((n,k)=>nodes[n]=w.coordinates[k])
const graph=makeTopology({nodes,nodeTags:pack.nodeTags,systemByWay:Object.fromEntries(ways.map(w=>[w.id,w.system])),ways})
assert.equal(p.from,geometry.unfold(532).from)
assert.equal(p.to,geometry.unfold(1344).from)
assert.ok(p.terminalOnly)
assert.ok(geometry.joinable(524,21971))
assert.equal(p.nodeIds.length,new Set(p.nodeIds).size)
for(let i=1;i<p.nodeIds.length-1;i++){
 const [a,b,c]=p.nodeIds.slice(i-1,i+2)
 assert.ok(graph.canTurn(a,b,c,graph.edges.get(p.edges[i-1].edgeId),graph.edges.get(p.edges[i].edgeId)),b)
}
const limits=JSON.parse(fs.readFileSync(new URL('../data/tra_track_sections.json',import.meta.url)))
assert.ok(p.lengthM<=limits.pairs['樹林|浮洲'].maxPathM)
console.log('拓撲與站間長度上限通過', p.nodeIds.length,p.lengthM)
const {createStationTrackPlanner}=await moduleData(new URL(dir+'station-tracks.js'),s=>s.replace('return planStationTracks;', 'return shulinPair;'))
function fixture(guard=sidings,geo=geometry){
 const rec=(name,w,names,pathIds,times,half=80)=>{
  const schedule=times.map(([arrSec,depSec])=>({arrSec,depSec})), {arrSec:arr,depSec:dep}=schedule[w]
  const r={routeFrom:0,plan:{pathIds},reversals:[],stops:times.map(x=>({stop:true})),schedule}
  return {tr:{train:name,r},w,meta:{names:names.map(k=>'tra_sched:'+k),half,locked:new Set()},r,t:0,early:arr,late:dep,arr,dep}
 }
 const a=rec('始發',0,['樹林','南樹林','山佳'],[541,548],[[90,750],[905,905],[1030,1070]])
 const b=rec('終到',2,['板橋','浮洲','樹林'],[524,532],[[-90,-60],[180,180],[450,690]])
 const c=rec('通過',1,['浮洲','樹林','南樹林'],[529,541],[[480,480],[626,626],[727,727]],137.4)
 c.r.stops[1].stop=false
 const d=rec('北上',1,['南樹林','樹林','浮洲'],[1337,1348],[[520,520],[690,750],[930,930]])
 const e=rec('前班',0,['樹林','浮洲'],[1344],[[-330,-30],[150,150]])
 const list=[a,b,c,d,e]
 const sample=(tr,t)=>{
  if(tr.skip)return null
  let k=tr.r.schedule.findIndex((s,i)=>s.depSec<=t&&t<tr.r.schedule[i+1]?.arrSec)
  if(k<0)return null
  let f=(t-tr.r.schedule[k].depSec)/(tr.r.schedule[k+1].arrSec-tr.r.schedule[k].depSec)
  return {segmentIndex:k,f:tr.fake??f,chainageM:0,route:{offsets:[0,0,0]}}
 }
 const pair=createStationTrackPlanner({geometry:geo,sample,sidings:guard})
 function call(){
  const pick=(peers,{avoidRes,avoidNodes})=>sidings.origin({ids:a.r.plan.pathIds,names:a.meta.names,half:a.meta.half,arr:a.arr,avoidRes,avoidNodes,guarded:true})
  return pair(a,list.slice(1),list,pick)
 }
 return {a,b,c,d,e,list,rec,call}
}
function verify(name,change,success=false){
 let f=fixture()
 change(f)
 const before=JSON.stringify(f.list)
 const result=f.call()
 assert.equal(JSON.stringify(f.list),before)
 assert.equal(!!result,success,name)
 if(result){assert.deepEqual(result.move.ids,[544,548]);assert.deepEqual(result.ids,[524,21971])}
 console.log('PASS',name)
}
verify('三車衝突且北咽喉淨空',f=>{},true)
verify('反向車正在北咽喉',({d})=>{d.t=375})
verify('北上進路未知',({d})=>{d.tr.skip=true})
verify('前班尚在第三月台',({e})=>{e.tr.fake=.015})
verify('前班車尾未離開道岔',({e})=>{e.tr.fake=.036})
verify('前班尚未發車但兩車占用時窗完全分離',({e})=>{
 e.r.schedule[0].depSec=60;e.r.schedule[1].arrSec=240;e.dep=60;e.late=60
},true)
verify('最外共同邊的前班車尾未能及時清空',({e})=>{
 e.r.schedule[0].depSec=375;e.r.schedule[1].arrSec=555;e.dep=375;e.late=375
})
verify('前班位置未知',({e})=>{e.tr.skip=true})
verify('第三月台另有出發班',({list,rec})=>list.push(rec('第三車',0,['樹林','浮洲'],[1344],[[390,610],[805,805]])))
verify('另一北上正線共用咽喉',({list,rec})=>list.push(rec('北上',1,['南樹林','樹林','浮洲'],[20957,20958],[[150,150],[390,390],[570,570]])))
verify('同側終到另有停靠',({list,b})=>list.push(structuredClone(b)))
verify('始發相鄰股另有占用',({list,rec})=>list.push(rec('外側',1,['浮洲','樹林','南樹林'],[532,544],[[370,370],[470,470],[540,540]])))
verify('終到已離開浮洲',({b})=>{b.t=180})
verify('終到已鎖股',({b})=>b.meta.locked.add(2))
verify('相鄰股已鎖',({b})=>b.meta.locked.add(1))
verify('相鄰段無法銜接',({b})=>{b.r.plan.pathIds[0]=541})
verify('始發方向相反',({a})=>{a.r.plan.pathIds[0]=1344})
verify('尚無通過車壓到兩班停留',({c})=>{c.arr=c.dep=700})
verify('通過車改停站',({c})=>{c.r.stops[1].stop=true})
verify('終到切段',({b})=>{b.r.cuts={1:[{}]}})
verify('TDX 已證實終到',({b})=>{b.station=true})
verify('預測窗已有離站可能',({b})=>{b.early-=181})
verify('前方已有改道',({b})=>{b.r.approach={w:1}})

// 版本不符時，不能嘗試展開缺失或不屬於本方案的進路。
for(const kind of ['缺路','版本占號','缺渡線','停點漂移','非電化','幾何斷裂','里程漂移']){
 const input={...directed,paths:{...directed.paths},ways:directed.ways.slice()}
 const i=input.ways.findIndex(x=>x.id==='849808696')
 assert.ok(i>=0)
 const w=input.ways[i]
 if(kind==='缺路') delete input.paths[1344]
 if(kind==='版本占號') input.paths[21971]={...input.paths[532],walk:[]}
 if(kind==='缺渡線') input.ways[i]={...w,id:'other'}
 if(kind==='停點漂移') input.paths[1344]={...input.paths[1344],from:'other'}
 if(kind==='非電化') input.ways[i]={...w,tags:{...w.tags,electrified:'no'}}
 if(kind==='幾何斷裂') input.ways[i]={...w,coordinates:w.coordinates.map(([x,y])=>[x+.002,y])}
 if(kind==='里程漂移') {
  const j=input.ways.findIndex(x=>x.id==='849808694'), side=input.ways[j]
  input.ways[j]={...side,coordinates:side.coordinates.map(([x,y],k)=>[x+(k===2?.002:0),y])}
 }
 const unavailable=withVerifiedSidings(input)
 assert.ok(!unavailable.paths[21971]?.terminalOnly,kind)
 const geo={joinable(){assert.fail('不應測試異版進路')},unfold(){assert.fail('不應解碼異版進路')}}
 const guard=createOvertakeSidings(unavailable,{},geo)
 assert.equal(fixture(guard,geo).call(),null)
 console.log('PASS',kind)
}
