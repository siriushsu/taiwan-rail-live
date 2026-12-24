import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withDirectionalTracks,withCoastDispatch} from './directional-tracks.js';
import {withVerifiedSidings} from './verified-sidings.js';
import {createRouteRuntime} from './route-runtime.js';
import {createPhysicalMotion} from './motion.js';

const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
const source=read('network.json'), dispatch=read('dispatch.json'), pack=withDirectionalTracks(source);
const profiles={entries:{}}, motion=createPhysicalMotion(source,profiles,dispatch), g=motion.geometry;
assert.notEqual(pack,source);
assert.equal(withDirectionalTracks(pack),pack);
assert.equal(pack.ways.length,source.ways.length+1);
const changed=new Set(Object.keys(pack.paths).filter(id=>pack.paths[id]!==source.paths[id]).map(Number));
assert.equal(changed.size,43);
for (const id of changed) {
  const route=g.unfold(id);
  assert.equal(String(route.nodeIds[0]),route.from);
  assert.equal(String(route.nodeIds.at(-1)),route.to);
  assert.ok(Math.abs(route.lengthM-route.path.length)<1e-5);
}
// 新舊資料混載時應保留整組原路徑。
const stale={...source,paths:{...source.paths,319:{...source.paths[319],lengthM:1}}};
assert.equal(withDirectionalTracks(stale),stale);

// 比對三段雙線的兩個方向。正負號是 OSM 節點序，每一股都要有實際派車。
// 另核對所有被替換路徑的前後接點，包含換掉停車節點的 320→4622 等組合。
const directions=new Map([
  ['109806489',1],['109806490',1],['796686558',1],
  ['133059611',-1],['372059091',1],['700495282',-1],
  ['81151555',-1],['81151569',-1],['575059356',-1],['575070551',-1],
  ['132937577',1],['446145914',1],['801832761',1],['801832763',1],['801832767',1],['801832777',1]
]);
const seen=new Set();
for (const [key,{pathIds}] of Object.entries(dispatch.plans)) {
  if (!key.startsWith('tra_sched:')) continue;
  for (const [i,id] of pathIds.entries()) {
    const previous=pathIds[i-1];
    if (i && (changed.has(previous)||changed.has(id))) assert.ok(g.joinable(previous,id),previous+'→'+id);
    for (const [wi,,n] of pack.paths[id].walk) {
      const way=pack.ways[wi].id;
      if (!directions.has(way)) continue;
      seen.add(way);
      assert.equal(Math.sign(n),directions.get(way),key+' / '+way);
    }
  }
}
assert.deepEqual(seen,new Set(directions.keys()));

// 台鐵南迴線的雙線只到中間兩個道岔。逐段比對所有派車和選股候選的
// 站端節點、兩端單線和中間股道，避免把單線的一部分一起分到旁邊。
const original=createRouteRuntime(source,null);
const left=g.unfold(19475), right=g.unfold(19512);
const east='5518827611', west='5518713353';
const middle=(p,a,b)=>p.edges.slice(p.nodeIds.indexOf(a),p.nodeIds.indexOf(b)).map(e=>e.resource);
const inner=new Set(middle(left,west,east));
assert.ok(inner.size>50);
assert.ok(middle(right,east,west).length>50);
assert.ok(!middle(right,east,west).some(e=>inner.has(e)));
// 300 m 編組在中央隧道錯車時各有其股；進出兩端道岔仍須承認單線占用。
function body(route,s) {
  const d=route.path.d;
  return new Set(route.edges.filter((_,i)=>d[i+1]>s-150 && d[i]<s+150).map(e=>e.resource));
}
function overlap(a,sa,b,sb) {
  const other=body(b,sb);
  return [...body(a,sa)].some(e=>other.has(e));
}
for (const [s,joint] of [[1400,true],[7500,false],[21500,true]]) {
  const transit=g.unfold(19511);
  const at=transit.path.locate(left.path.at(s).coordinate).s;
  assert.equal(overlap(left,s,transit,at),joint);
}
const doubleIds=[];
for (const [id,p] of Object.entries(source.paths)) {
  if (!p.walk.some(([wi])=>['81151555','575059356'].includes(source.ways[wi].id))) continue;
  doubleIds.push(id);
  const old=original.unfold(id), now=g.unfold(id), nodes=old.nodeIds;
  const forward=nodes.indexOf(west)<nodes.indexOf(east);
  const [a,b,template]=forward?[west,east,left]:[east,west,right];
  assert.ok(nodes.indexOf(a)>0 && nodes.indexOf(b)<nodes.length-1);
  assert.deepEqual(now.nodeIds.slice(0,now.nodeIds.indexOf(a)+1),nodes.slice(0,nodes.indexOf(a)+1));
  assert.deepEqual(now.nodeIds.slice(now.nodeIds.indexOf(b)),nodes.slice(nodes.indexOf(b)));
  assert.deepEqual(middle(now,a,b),middle(template,a,b));
  assert.equal(new Set(now.nodeIds).size,now.nodeIds.length);
}
assert.equal(doubleIds.length,21);
// 兩種方向同時更新，任一股模板失效時兩邊都不能只改一半。
const incompatible={...source,paths:{...source.paths,19512:undefined}};
const partial=withDirectionalTracks(incompatible);
for (const id of doubleIds) assert.equal(partial.paths[id],incompatible.paths[id]);

// 臺東始發列車的第一幀和站間都走北上那股，不用等待下一次站內選路。
const stops=JSON.parse(dispatch.plans['tra_sched:4521:36000:47820'].stopSignature).map(
  ([name,arrSec,depSec])=>({name:name.slice('tra_sched:'.length),arrSec,depSec,stop:depSec>arrSec}));
const tr={sys:'tra_sched',train:'4521',stops};
for (const t of [stops[0].arrSec,(stops[0].depSec+stops[1].arrSec)/2]) {
  const p=motion.sample(tr,t);
  assert.ok(p.route.edges.some(e=>e.wayId==='700495282'));
  assert.ok(!p.route.edges.some(e=>e.wayId==='372059091'));
}

// 模擬先顯示平面圖再載入高程，沿用同一條 route 查詢 82.9 m 渡線兩端。
const route=g.route([319],'tra_sched','#000');
const i=route.edges.findIndex(e=>e.wayId==='337350439');
assert.ok(i>0);
assert.equal(route.elevation(route.path.d[i]+1),null);
Object.assign(profiles.entries,read('display-profiles.json').entries);
const levels=read('level-profiles.json').entries;
for (const [id,p] of Object.entries(profiles.entries)) p.level=levels[id];
for (const mode of ['terrain','flat']) for (const s of [route.path.d[i],route.path.d[i+1]]) {
  const l=route.elevation(s-.001,mode), r=route.elevation(s+.001,mode);
  assert.ok(Number.isFinite(l)&&Number.isFinite(r)&&Math.abs(l-r)<.001);
}


// 日南北上與苑裡南下不得再於站外共用七公里正線，站內共用仍要算入。
// 日南北端的渡線改到實際位置後，84、85 只差渡線附近那幾點，兩者仍是同一條走法。
const rinan=new Set(['2218236245','255865546','2218236241','260872422','2218236212','2218236243','2218236239']);
for (const [id,ref] of [[1061,20079],[85,84],[87,86]]) {
  assert.equal(pack.paths[id].from,source.paths[id].from);
  assert.equal(pack.paths[id].to,source.paths[id].to);
  const kept=n=>!n.includes('-xo') && !/:r\d+$/.test(n) && (id!==85 || !rinan.has(n)); // :r 是改線補的折點
  assert.deepEqual(g.unfold(id).nodeIds.filter(kept),original.unfold(ref).nodeIds.filter(kept));
}
assert.deepEqual(g.unfold(85).nodeIds,g.unfold(84).nodeIds);
const sharedM=(u,v)=>{
  const edges=new Set(v.edges.map(e=>e.edgeId));
  return u.edges.reduce((s,e,j)=>s+(edges.has(e.edgeId)?u.path.d[j+1]-u.path.d[j]:0),0);
};
assert.ok(sharedM(original.unfold(1061),original.unfold(84))>7100);
for (const id of [84,85,86,87]) {
  const shared=sharedM(g.unfold(1061),g.unfold(id));
  assert.ok(shared>20 && shared<240);
}
const unmapped=withDirectionalTracks({...source,paths:{...source.paths,20079:undefined}});
for (const id of [1061,85,87]) assert.equal(unmapped.paths[id],source.paths[id]);

for (const id of [1054,20368,20369,20370,20371,20372,20373]) {
  const path=g.unfold(id);
  assert.equal(path.from,original.unfold(id).from);
  assert.equal(path.to,original.unfold(id).to);
  assert.equal(new Set(path.nodeIds).size,path.nodeIds.length);
  assert.ok(path.edges.some(e=>e.wayId==='211886390'));
  assert.ok(!path.edges.some(e=>e.wayId==='211886383'));
  // 同一月台起迄的支路仍共用站端，日南最遠 615 m、苑裡最遠 265 m。
  const other=new Set(g.unfold(84).edges.map(e=>e.edgeId));
  path.edges.forEach((e,j)=>{
    if (other.has(e.edgeId)) assert.ok(path.path.d[j+1]<=616 || path.path.length-path.path.d[j]<=265);
  });
}
const updated=withCoastDispatch(dispatch,pack,g);
assert.equal(withCoastDispatch(dispatch,unmapped,g),dispatch);
for (const [key,p] of Object.entries(dispatch.plans)) {
  const next=updated.plans[key], i=p.pathIds.indexOf(71);
  if (!key.startsWith('tra_sched:') || i<1 || ![79,20734].includes(p.pathIds[i+1])) {
    assert.equal(next,p);
    continue;
  }
  assert.equal(next.stopSignature,p.stopSignature);
  const ids=p.pathIds.slice();
  ids.splice(i,2,72,p.pathIds[i+1]===79?84:86);
  assert.deepEqual(next.pathIds,ids);
  for(let j=i;j<=i+2;j++) assert.ok(g.joinable(ids[j-1],ids[j]));
}
assert.ok(updated.plans['tra_sched:2517:31320:40020'].pathIds.includes(84));
assert.ok(updated.plans['tra_sched:6509:30000:75780'].pathIds.includes(86));
// 產品用的是照空照圖重描後的路網，長度與走法都跟這裡的不同，改派仍要成立。
const product=withVerifiedSidings(pack), traced=withCoastDispatch(dispatch,product,createRouteRuntime(product,profiles));
for (const [key,p] of Object.entries(updated.plans)) if (p!==dispatch.plans[key] && p.pathIds.includes(72)) assert.deepEqual(traced.plans[key].pathIds,p.pathIds);
