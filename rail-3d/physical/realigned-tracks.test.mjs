// 內壢、平鎮改到臨時軌、康樂往知本改彎道之後：實體股道、派車、選股與 2D 畫線都要在新位置，拆掉的那股不能再出現。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPhysicalMotion} from './motion.js';
import {createOvertakeSidings} from './overtake-sidings.js';
import {withDirectionalTracks} from './directional-tracks.js';
import {withVerifiedSidings} from './verified-sidings.js';
import {retiredPaths} from './realigned-tracks.js';
import {distanceM} from '../integration/train-path.js';

const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)));
const source=read('network.json'), dispatch=read('dispatch.json'), directed=withDirectionalTracks(source), pack=withVerifiedSidings(directed);
const was=new Map(directed.ways.map(w=>[w.id,w])), now=new Map(pack.ways.map(w=>[w.id,w]));
const moved=['736723268','997334742','194146301','808215982','757859911','757859912','757859914','757859913','736723269'];
const off=(p,line)=>{ let best=Infinity; const k=Math.cos(p[1]*Math.PI/180); for (let i=1;i<line.length;i++) { const [a,b]=[line[i-1],line[i]], x=(b[0]-a[0])*k, y=b[1]-a[1], t=Math.max(0,Math.min(1,((p[0]-a[0])*k*x+(p[1]-a[1])*y)/(x*x+y*y||1))); best=Math.min(best,distanceM(p,[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])); } return best; };

test('改線的股道真的換了位置，兩端與編號不變',()=>{
  for (const id of moved) {
    const a=was.get(id), b=now.get(id), at=new Map(b.nodes.map((n,i)=>[n,b.coordinates[i]]));
    assert.ok(a.nodes.every(n=>at.has(n)),id+' 少了原本的節點');
    assert.deepEqual(b.nodes.filter(n=>a.nodes.includes(n)),a.nodes,id+' 節點順序變了');
    assert.ok(Math.max(...a.nodes.map((n,i)=>distanceM(a.coordinates[i],at.get(n))))>3,id+' 沒有移動');
  }
  assert.equal(directed.ways.every((w,i)=>pack.ways[i].id===w.id),true); // 股道索引照舊，後面才是補上的
});

test('線形平順，兩條正線不會貼在一起',()=>{
  for (const id of moved) {
    const c=now.get(id).coordinates, k=Math.cos(24.95*Math.PI/180), from=now.get(id).nodes.findIndex(n=>/:r\d+$/.test(n)), to=now.get(id).nodes.findLastIndex(n=>/:r\d+$/.test(n));
    for (let i=Math.max(1,from);i<Math.min(to,c.length-1);i++) {
      const u=[(c[i][0]-c[i-1][0])*k,c[i][1]-c[i-1][1]], v=[(c[i+1][0]-c[i][0])*k,c[i+1][1]-c[i][1]];
      assert.ok(Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]))*180/Math.PI<6,`${id} 第 ${i} 點轉折太急`);
    }
  }
  const gap=(a,b)=>{ const A=now.get(a), n=A.nodes.map((x,i)=>/:r\d+$/.test(x)?Math.min(...b.map(id=>off(A.coordinates[i],now.get(id).coordinates))):null).filter(x=>x!==null); return Math.min(...n); };
  assert.ok(gap('194146301',['736723268'])>3.1);
  assert.ok(gap('757859913',['757859912','757859911','808215982'])>3.1);
});

test('每一條經過的進出路徑仍然接得起來，長度等於實際走的距離',()=>{
  let n=0;
  for (const [id,p] of Object.entries(pack.paths)) {
    if (!p.walk?.some(([w])=>moved.includes(pack.ways[w].id))) continue;
    let node=p.from, m=0; n++;
    for (const [w,s,k] of p.walk) { const way=pack.ways[w], a=k<0?s+1:s; assert.equal(way.nodes[a],node,id+' 斷在 '+way.id); for (let i=a;i!==a+k;i+=Math.sign(k)) m+=distanceM(way.coordinates[i],way.coordinates[i+Math.sign(k)]); node=way.nodes[a+k]; }
    assert.equal(node,p.to,id); assert.ok(Math.abs(m-p.lengthM)<.11,`${id} ${m} ${p.lengthM}`);
  }
  assert.ok(n>40);
});

test('拆掉的股道：不畫、沒有班次、選股也選不到',()=>{
  assert.equal(now.get('525149324').system,'retired');
  assert.deepEqual(Object.keys(dispatch.plans).filter(k=>dispatch.plans[k].pathIds.some(id=>retiredPaths[id])),[]);
  for (const [gone,kept] of Object.entries(retiredPaths)) {
    const a=directed.paths[gone], b=directed.paths[kept], end=n=>n.replace(/^estimated:tra_sched:內壢:.*$/,'1812742374');
    assert.deepEqual([end(a.from),end(a.to)],[b.from,b.to],`${gone} 換成 ${kept} 起訖不同`);
  }
  const g=createPhysicalMotion(source,{entries:{}},dispatch).geometry, sidings=createOvertakeSidings(pack,dispatch,g);
  const plan=Object.values(dispatch.plans).find(p=>{ const n=JSON.parse(p.stopSignature).map(x=>x[0]); return n.includes('tra_sched:內壢') && n.indexOf('tra_sched:中壢')<n.indexOf('tra_sched:內壢'); });
  const names=JSON.parse(plan.stopSignature).map(x=>x[0].slice(10)), k=names.indexOf('內壢');
  const nodes=sidings.stationRoutes({ids:plan.pathIds,names,w:k}).map(r=>r.node);
  assert.deepEqual([...new Set(nodes)],['1812742374']);
});

test('2D 畫線跟實體股道同一個位置',()=>{
  const line=read('../../data/tra.json').lines.find(l=>l.name.startsWith('縱貫線北段')), shape=line.shape.map(([y,x])=>[x,y]);
  for (const id of ['736723268','757859911','757859912','808215982']) {
    const w=now.get(id); w.nodes.forEach((n,i)=>{ if (/:r\d+$/.test(n)) { const p=w.coordinates[i], d=off(p,shape.filter(q=>distanceM(p,q)<1500)); assert.ok(d<1||(id==='736723268'&&p[0]>121.2609&&d<5),`${id} ${n} 離畫線 ${d.toFixed(1)} m`); } });
  }
  for (const s of ['內壢','平鎮']) assert.ok(line.stations.some(x=>x.name===s&&off([x.lon,x.lat],shape)<10),s+' 站不在線上');
});

// 康樂往知本：2025-09 切換到東南側的改彎道新線。只有一股單線，車與 2D 畫線都要在新位置。
const bend=['85729873','146741701','146741789','146741763','146741917'];
test('康樂往知本在改彎道後的位置，單線接得起來、2D 畫線一致',()=>{
  const shape=read('../../data/tra.json').lines.find(l=>l.name.startsWith('南迴線')).shape.map(([y,x])=>[x,y]);
  let far=0;
  for (const id of bend) {
    const a=was.get(id), b=now.get(id), at=new Map(b.nodes.map((n,i)=>[n,b.coordinates[i]]));
    assert.deepEqual(b.nodes.filter(n=>a.nodes.includes(n)),a.nodes,id+' 節點順序變了');
    a.nodes.forEach((n,i)=>{ far=Math.max(far,distanceM(a.coordinates[i],at.get(n))); });
    b.nodes.forEach((n,i)=>{ if (/:r\d+$/.test(n)) { const p=b.coordinates[i]; assert.ok(off(p,shape.filter(q=>distanceM(p,q)<1500))<1,`${id} ${n} 不在畫線上`); } });
  }
  assert.ok(far>20&&far<26,`最大位移 ${far.toFixed(1)} m`); // 正射影像量到最多約 23 m
  const old=directed.paths[20568], p=pack.paths[20568];
  assert.ok(Math.abs(old.lengthM-p.lengthM-8.6)<.2,`${old.lengthM} → ${p.lengthM}`);
  // 新線彎道半徑約 690 m：每個折點的轉角換算成半徑不得小於 500 m。
  const c=bend.flatMap((id,k)=>now.get(id).coordinates.slice(k?1:0)), k=Math.cos(22.74*Math.PI/180);
  const line=c.filter((q,i)=>i===0||distanceM(q,c[i-1])>.5), end=line.findIndex(q=>q[0]===at0('316342436')[0]);
  for (let i=1;i<end;i++) { const u=[(line[i][0]-line[i-1][0])*k,line[i][1]-line[i-1][1]], v=[(line[i+1][0]-line[i][0])*k,line[i+1][1]-line[i][1]], turn=Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])); assert.ok(turn*180/Math.PI<2.5,`第 ${i} 點轉折 ${(turn*180/Math.PI).toFixed(1)}°`); }
});
const at0=n=>{ const w=now.get('146741917'); return w.coordinates[w.nodes.indexOf(n)]; };

// 現場沒有的渡線：不畫，也沒有車、沒有可走的路徑會經過。
test('現場沒有的渡線不留在任何還在用的路徑裡',()=>{
  const gone=new Set(pack.ways.flatMap((w,i)=>w.system==='retired'?[i]:[]));
  for (const id of ['808104270','809638530','809638531','839062667','797575907','576375141']) assert.equal(now.get(id).system,'retired',id);
  assert.deepEqual(Object.entries(pack.paths).filter(([,p])=>p.system==='tra_sched'&&p.walk?.some(([w])=>gone.has(w))).map(([id])=>id),[]);
  for (const id of ['824','1739','21079','21166','5242']) assert.equal(pack.paths[id].system,'tra_sched',id);
});
