import assert from 'node:assert/strict';
import {scanCrossovers} from './audit_rail_crossovers.mjs';
const nodes={a:[121,24],b:[121.001,24],c:[121.002,24],d:[121,24.00005],e:[121.0016,24.00005],
  f:[121.002,24.00005],x:[121.0013,24.000025],g:[121.001,24.0008]};
const way=(id,ns,service,system='tra_sched')=>({id,nodes:[...ns],coordinates:[...ns].map(n=>nodes[n]),system,tags:{service}});
for (const reverse of [true,false]) {
  const ways=[way('1','abc'),way('2','def'),way('3',reverse?'exb':'bxe'),
    way('4','bg','crossover'),way('5','de','siding','thsr_sched')];
  const pack={ways,paths:{5:{walk:[[2,1,-2]]}},nodeTags:{}};
  const {rows,stats}=scanCrossovers(pack,{plans:{p:{pathIds:[5]}}},'tra_sched');
  assert.equal(stats.edges,7);
  assert.equal(stats.taggedWays,1);
  const guess=rows.find(r=>r.properties.ways==='3');
  assert.equal(guess.properties.source,'幾何待查');
  assert.ok(guess.properties.covered && guess.properties.dispatch);
  assert.equal(guess.properties.plannedPaths,'5');
  // 兩段分別走過，不可標成同一進路直通。
  pack.paths={5:{walk:[[2,0,1]]},6:{walk:[[2,1,-1]]}};
  const split=scanCrossovers(pack,{plans:{p:{pathIds:[5,6]}}},'tra_sched')
    .rows.find(r=>r.properties.ways==='3').properties;
  assert.ok(split.covered && split.dispatch);
  assert.equal(split.completePaths,'');
  assert.equal(split.plannedPaths,'');
  assert.ok(guess.properties.lateralM>5 && guess.properties.lateralM<6);
  assert.ok(!rows.some(r=>r.properties.ways==='5'));
}
console.log('兩方向渡線、分段、異系統及標記完整性檢查通過');
