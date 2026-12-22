// 離線盤點現有渡線與尚待查證的道岔連接段。輸入為實際採用的路網，完全不改派車資料。
// node --no-warnings scripts/audit_rail_crossovers.mjs --out output/crossovers
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {distanceM} from '../rail-3d/integration/train-path.js';
import {withDirectionalTracks,withCoastDispatch} from '../rail-3d/physical/directional-tracks.js';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';

function unit(a,b) {
  const x=(b[0]-a[0])*Math.cos(a[1]*Math.PI/180), y=b[1]-a[1];
  const norm=Math.hypot(x,y);
  return norm?[x/norm,y/norm]:[0,0];
}
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1];
const cosine=degrees=>Math.cos(degrees*Math.PI/180);
const round=x=>Math.round(100*x)/100;

// 先沿拓撲消去僅供描線的點，保留有岔路及已有轉轍器標記的接點。
// 兩端必須各有可直行的軌道，且同向、具橫向間距。這只是一份人工複核清單。
export function scanCrossovers(pack,dispatch,system) {
  const nodes=new Map(), links=[], explicit=new Set(), used=new Set(), planned=new Set();
  const node=(id,xy)=>{
    if (!nodes.has(id)) nodes.set(id,{id,xy,links:[],tag:pack.nodeTags[id]?.railway});
    return nodes.get(id);
  };
  const pid=new Set(Object.values(dispatch.plans).flatMap(plan=>plan.pathIds));
  // 每條邊都有車走過，仍可能是兩班車分別使用，沒有一條路徑走完全段。
  const traversals=new Map();
  for (const [id,p] of Object.entries(pack.paths)) for (const [wi,start,count] of p.walk) {
    if (pack.ways[wi].system!==system) continue;
    if (!traversals.has(+id)) traversals.set(+id,[]);
    for (let j=0;j<Math.abs(count);j++) {
      const key=wi+':'+(start+j*Math.sign(count));
      traversals.get(+id).push(key);
      used.add(key);
      if (pid.has(+id)) planned.add(key);
    }
  }
  const index=new Map();
  for (const [id,keys] of traversals) {
    keys.forEach((k,i)=>{
      if (!index.has(k)) index.set(k,[]);
      index.get(k).push({id,i,keys});
    });
  }
  pack.ways.forEach((w,wi)=>{
    if (w.system!==system) return;
    if (w.tags.service==='crossover') explicit.add(w.id);
    for (let j=0;j+1<w.nodes.length;j++) {
      const a=node(w.nodes[j],w.coordinates[j]), b=node(w.nodes[j+1],w.coordinates[j+1]);
      const key=wi+':'+j, link={w,key,a,b,length:distanceM(a.xy,b.xy)};
      a.links.push(link); b.links.push(link); links.push(link);
    }
  });
  const other=(edge,n)=>edge.a===n?edge.b:edge.a;
  const junction=n=>n.links.length!==2 || n.tag==='switch' || n.tag==='buffer_stop';
  const axis=(n,edge)=>{
    const dirs=n.links.filter(e=>e!==edge).map(e=>unit(n.xy,other(e,n).xy));
    let best=-cosine(12), direction;
    for (const a of dirs) for (const b of dirs) if (dot(a,b)<best) {
      best=dot(a,b);
      direction=unit([0,0],[a[0]-b[0],a[1]-b[1]]);
    }
    return direction;
  };
  const seen=new Set(), rows=[], tagged=new Set();
  function walk(start,edge) {
    if (seen.has(edge)) return;
    const path=[], coords=[start.xy];
    let end=start;
    do {
      path.push(edge); seen.add(edge);
      end=other(edge,end); coords.push(end.xy);
      if (junction(end)) break;
      edge=end.links.find(e=>!seen.has(e));
    } while (edge);
    const length=path.reduce((sum,e)=>sum+e.length,0);
    const names=[...new Set(path.map(e=>e.w.id))];
    const labels=names.filter(n=>explicit.has(n));
    labels.forEach(id=>tagged.add(id));
    const a=axis(start,path[0]), b=axis(end,path.at(-1)), ab=unit(start.xy,end.xy);
    const side=v=>Math.abs(v[0]*ab[1]-v[1]*ab[0])*distanceM(start.xy,end.xy);
    const delta=a&&b?Math.min(side(a),side(b)):0;
    const candidate=a && b && Math.abs(dot(a,b))>cosine(12) && length>=15 && length<=250 &&
      delta>=2.5 && delta<=24 && Math.abs(dot(a,ab))>cosine(30) && Math.abs(dot(b,ab))>cosine(30);
    const checked=names.some(n=>n.startsWith('nlsc-') && n.includes('-xo'));
    if (!labels.length && !checked && !candidate) return;
    const complete=new Set();
    for (const {id,i,keys} of index.get(path[0].key)||[]) {
      if ([1,-1].some(sign=>path.every((e,j)=>keys[i+sign*j]===e.key))) complete.add(id);
    }
    rows.push({type:'Feature',geometry:{type:'LineString',coordinates:coords},properties:{
      system,source:checked?'正射補線':labels.length?'路網標記':'幾何待查',
      from:start.id,to:end.id,ways:names.join('|'),tagged:labels.join('|'),lengthM:round(length),
      lateralM:a&&b?round(delta):null,degreeA:start.links.length,degreeB:end.links.length,
      powered:[...new Set(path.map(e=>e.w.tags.electrified||'unknown'))].join('|'),
      covered:path.every(e=>used.has(e.key)),dispatch:path.every(e=>planned.has(e.key)),
      completePaths:[...complete].join('|'),plannedPaths:[...complete].filter(id=>pid.has(id)).join('|')
    }});
  }
  for (const n of nodes.values()) if (junction(n)) for (const e of n.links) walk(n,e);
  for (const e of links) if (!seen.has(e)) walk(e.a,e);
  if (links.length!==seen.size || tagged.size!==explicit.size) throw Error(system+' 有未盤點的軌道或渡線標記');
  const switches=[...nodes.values()].filter(n=>n.tag==='switch'||n.links.length>=3)
    .map(n=>({system,id:n.id,lon:n.xy[0],lat:n.xy[1],degree:n.links.length,tag:n.tag||'',
      ways:[...new Set(n.links.map(e=>e.w.id))].join('|')}));
  return {rows,switches,stats:{system,ways:pack.ways.filter(w=>w.system===system).length,edges:seen.size,
    switches:switches.length,taggedWays:tagged.size,
    bySource:Object.fromEntries(['路網標記','正射補線','幾何待查'].map(k=>[k,rows.filter(r=>r.properties.source===k).length]))}};
}

function saveCSV(path,rows) {
  const cols=Object.keys(rows[0]);
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  writeFileSync(path,'\ufeff'+[cols,...rows.map(r=>cols.map(k=>r[k]))].map(r=>r.map(quote).join(',')).join('\n')+'\n');
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const out=process.argv[2]==='--out'?process.argv[3]:null;
  if (!out) throw Error('請以 --out 指定報告目錄');
  const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
  const pack=withVerifiedSidings(withDirectionalTracks(read('rail-3d/physical/network.json')));
  const dispatch=withCoastDispatch(read('rail-3d/physical/dispatch.json'),pack,createRouteRuntime(pack,null));
  const stations=Object.values(read('data/tra_station_info.json'));
  const metro=read('rail-3d/physical/metro-network.json');
  const results=[[pack,dispatch],[metro,{plans:metro.routes}]].flatMap(([network,plans])=>
    [...new Set(network.ways.map(w=>w.system))].map(s=>scanCrossovers(network,plans,s)));
  const features=results.flatMap(r=>r.rows);
  for (const {properties:p,geometry:g} of features) {
    const a=g.coordinates[0],b=g.coordinates.at(-1), mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    let closest=Infinity;
    if (p.system==='tra_sched') for (const s of stations) {
      const d=distanceM(mid,[s.lon,s.lat]);
      if (d<closest) {closest=d;p.nearest=s.name;p.distanceM=round(d);}
    }
    Object.assign(p,{lonA:a[0],latA:a[1],lonB:b[0],latB:b[1]});
  }
  mkdirSync(out,{recursive:true});
  saveCSV(join(out,'渡線與待核對連接段.csv'),features.map(f=>f.properties));
  saveCSV(join(out,'道岔與分歧點.csv'),results.flatMap(r=>r.switches));
  writeFileSync(join(out,'渡線與待核對連接段.geojson'),JSON.stringify({type:'FeatureCollection',features})+'\n');
  const stats=results.map(r=>r.stats);
  writeFileSync(join(out,'盤點統計.json'),JSON.stringify(stats,null,2)+'\n');
  console.table(stats.map(({bySource,...s})=>({...s,...bySource})));
}
