// 捷運／輕軌停車點守門：不准停在道岔上；已對過月台的站，列車中心要在該方向月台中點、整列車在股道內；
// 12-25 那批連站點標記也要在兩方向停車點的中間。
// 用法：node scripts/verify_metro_stop_positions.mjs [metro-network.json]
import fs from 'node:fs';
import {createMetroPhysicalMotion} from '../rail-3d/physical/metro-motion.js';
import {formationFor} from '../rail-3d/integration/formations.js';
import {MARKER_STATIONS,STOP_TARGETS,addMissingStationWays,extendShapesToStops,markerTargets,stopTargets} from './lib/metro_stop_positions.mjs';
import {loadLines} from './report_metro_stop_platforms.mjs';
const root=new URL('../',import.meta.url),pack=JSON.parse(fs.readFileSync(process.argv[2]||new URL('rail-3d/physical/metro-network.json',root))),failures=[];
let stops=0;
for(const [key,r] of Object.entries(pack.routes)){
 const nodes=[...r.pathIds.map(id=>pack.paths[id].from),pack.paths[r.pathIds.at(-1)].to];
 nodes.forEach((id,i)=>{stops++;if(pack.nodeTags[id]?.railway==='switch')failures.push(`${key} ${r.stationNames[i]} 停在道岔節點 ${id}`);});
}
if(addMissingStationWays(pack,root).length)failures.push('紅樹林輕軌站或淡水站少了到月台的正線');
const motion=createMetroPhysicalMotion(pack),lines=new Map(loadLines(root).map(l=>[l._sys+':'+l.id,l]));
const targets=stopTargets(pack,root),expected=STOP_TARGETS.reduce((n,[,,d])=>n+Object.keys(d).length,0);
if(targets.length!==expected)failures.push(`只檢查到 ${targets.length}／${expected} 個停車點`);
let worst=0;
for(const t of targets){
 const [sys,id,dir]=t.key.split(':'),ln=lines.get(sys+':'+id),{route,offsets}=motion.routeFor(ln,+dir),half=formationFor({systemId:sys,routeId:id,airportService:'express'},'actual').lengths.reduce((a,b)=>a+b,0)/2;
 const stopM=offsets[t.index],off=Math.abs(stopM-t.targetM);worst=Math.max(worst,off);
 if(off>1)failures.push(`${t.key} ${t.station} 離月台中點 ${off.toFixed(1)} m（${t.evidence}）`);
 if(!route.loop&&(stopM-half<0||stopM+half>route.path.length))failures.push(`${t.key} ${t.station} 車身超出股道`);
}
const markers=markerTargets(motion,lines);
for(const m of markers){const off=Math.abs(m.to-m.from)*1000;if(off>1)failures.push(`${m.key} ${m.station} 站點標記離停車點 ${off.toFixed(1)} m（重跑 scripts/fix_metro_stop_positions.mjs）`);}
for(const x of extendShapesToStops(motion,lines))failures.push(`${x.key} ${x.station} 線形比停車點短 ${x.outM} m，標記會被夾在線尾`);
if(markers.length!==MARKER_STATIONS.length)failures.push('站點標記沒有全部檢查到');
if(failures.length){console.error(`捷運停車點驗收失敗（${failures.length} 項）`);for(const f of failures)console.error('- '+f);process.exit(1);}
console.log(`捷運停車點驗收通過：${stops} 個停車點都不在道岔上；${targets.length} 個對過月台的停車點最大偏差 ${worst.toFixed(2)} m；${markers.length} 個站點標記跟停車點同一處`);
