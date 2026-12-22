// 用實際派車組合檢查舊重疊邊附近的替代進路。輸入是 {原邊號: 現行邊號或以 | 分隔的分段}。
// node scripts/audit_tra_route_alternatives.mjs index.json > routes.json
// 一列結果只是有向幾何候選，還要核對車長、停靠、電化、實際車序和車身占用才能採用。
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {withCoastDispatch,withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';

const resource=(a,b)=>JSON.stringify([a,b].sort());

export function auditAlternatives(index,pack,plans,runtime=createRouteRuntime(pack,null)) {
  const edges=new Map(), targets=new Map(), byResource=new Map(), legs=new Map(), groups=new Map();
  for (const way of pack.ways) if (way.system==='tra_sched') {
    for (let i=1;i<way.nodes.length;i++)
      edges.set(way.id+':'+(i-1),resource(way.nodes[i-1],way.nodes[i]));
  }
  const result=Object.fromEntries(Object.keys(index).map(id=>[id,{paths:[],options:[]}]));
  for (const [id,segments] of Object.entries(index)) {
    const forbidden=new Set();
    for (const segment of segments.split('|')) {
      const key=edges.get(segment);
      if (!key) throw Error('無法對回現行股道 '+segment);
      forbidden.add(key);
      if (!byResource.has(key)) byResource.set(key,new Set());
      byResource.get(key).add(id);
    }
    targets.set(id,forbidden);
  }
  function leg(id) {
    if (!legs.has(id)) {
      const {nodeIds:nodes}=runtime.unfold(id), keys=new Set(), hit=new Set();
      for (let j=1;j<nodes.length;j++) {
        const key=resource(nodes[j-1],nodes[j]);
        keys.add(key);
        for (const edge of byResource.get(key)||[]) hit.add(edge);
      }
      for (const edge of hit) result[edge].paths.push(id);
      legs.set(id,{nodes,keys,hit,from:nodes[0],to:nodes.at(-1)});
    }
    return legs.get(id);
  }
  // 只比對派車表中真的連續出現的組合，不把各站不同車次的進路自由排列。
  for (const [key,plan] of Object.entries(plans)) {
    if (!key.startsWith('tra_sched:')) continue;
    const stops=JSON.parse(plan.stopSignature).map(row=>row[0].split(':').at(-1)), ids=plan.pathIds;
    if (stops.length!==ids.length+1) throw Error('站序不符 '+key);
    for (let i=0;i<ids.length;i++) {
      for (let len=1;len<=4 && i+len<=ids.length;len++) {
        const unit=ids.slice(i,i+len), names=stops.slice(i,i+len+1);
        if (new Set(names).size!==names.length || (len>1 && !runtime.joinable(unit.at(-2),unit.at(-1)))) break;
        const from=leg(unit[0]).from, to=leg(unit.at(-1)).to;
        const tag=JSON.stringify([from,names,to]), route=unit.join('→');
        if (!groups.has(tag)) groups.set(tag,new Map());
        const variants=groups.get(tag);
        if (!variants.has(route)) variants.set(route,{unit,from,to,names:names.join('→'),examples:[]});
        variants.get(route).examples.push({n:key.split(':')[1],prev:ids[i-1],next:ids[i+len]});
      }
    }
  }
  const fits=(u,v)=>u==null || v==null || runtime.joinable(u,v);
  for (const group of groups.values()) {
    if (group.size<2) continue;
    for (const [before,a] of group) for (const [after,b] of group) {
      // 前後同段可縮短比較範圍，避免把同一條替代進路列好幾次。
      if (a.unit[0]===b.unit[0] || a.unit.at(-1)===b.unit.at(-1)) continue;
      const hit=new Set(a.unit.flatMap(id=>[...leg(id).hit]));
      if (!hit.size) continue;
      const nodes=b.unit.flatMap((id,i)=>leg(id).nodes.slice(i?1:0));
      if (new Set(nodes).size!==nodes.length) continue;
      const connects=e=>fits(e.prev,b.unit[0]) && fits(b.unit.at(-1),e.next);
      const witness=a.examples.find(e=>e.prev!=null && e.next!=null && connects(e)) || a.examples.find(connects);
      if (!witness) continue;
      for (const edge of hit) {
        if (b.unit.some(id=>[...targets.get(edge)].some(k=>leg(id).keys.has(k)))) continue;
        result[edge].options.push({names:a.names,from:a.from,to:a.to,before,after,
          referenceA:witness.n,referenceB:b.examples[0].n,prev:witness.prev??null,next:witness.next??null});
      }
    }
  }
  return result;
}
export function auditCurrentPlans(index) {
  const read=file=>JSON.parse(readFileSync(file,'utf8'));
  const base=new URL('../rail-3d/physical/',import.meta.url);
  const pack=withVerifiedSidings(withDirectionalTracks(read(new URL('network.json',base))));
  const runtime=createRouteRuntime(pack,null);
  const {plans}=withCoastDispatch(read(new URL('dispatch.json',base)),pack,runtime);
  return auditAlternatives(index,pack,plans,runtime);
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(auditCurrentPlans(JSON.parse(readFileSync(process.argv[2],'utf8')))));
}
