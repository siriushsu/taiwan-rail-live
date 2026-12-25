// 把停車點修正套到已打包的股道檔，再把站點標記的沿線里程對上去；重跑不會再改。
// 封包重建時停車點由 pack_metro_physical_network 自動執行；重抓線形（build_tdx）後要再跑這支，標記才會跟上。
import fs from 'node:fs';
import {createMetroPhysicalMotion} from '../rail-3d/physical/metro-motion.js';
import {applyMetroStopPositions,extendShapesToStops,markerTargets} from './lib/metro_stop_positions.mjs';
import {LINE_FILES,loadLines} from './report_metro_stop_platforms.mjs';
const root=new URL('../',import.meta.url),file=new URL('rail-3d/physical/metro-network.json',root),pack=JSON.parse(fs.readFileSync(file));
const report=applyMetroStopPositions(pack,root);
if(report.moved.length||report.addedWays.length)fs.writeFileSync(file,JSON.stringify(pack));
for(const r of report.moved)console.log(r.key,r.station,`沿行進方向移 ${r.movedM} m`,r.evidence,r.nodeId);
console.log({addedWays:report.addedWays,moved:report.moved.length});
const lines=new Map(loadLines(root).map(l=>[l._sys+':'+l.id,l])),motion=createMetroPhysicalMotion(pack),extended=extendShapesToStops(motion,lines);
const markers=markerTargets(motion,lines).filter(m=>Math.abs(m.to-m.from)>.00005);
for(const m of markers)lines.get(m.key).stations.find(s=>s.name===m.station).d=m.to;
for(const sys of new Set([...extended,...markers].map(m=>m.key.split(':')[0]))){
 const path=new URL(`data/${LINE_FILES[sys]}.json`,root),text=fs.readFileSync(path,'utf8'),data=JSON.parse(text),tail=text.endsWith('\n')?'\n':'';
 if(JSON.stringify(data)+tail!==text)throw Error(path.pathname+' 不是壓縮格式，改寫會動到別的地方');
 data.lines=data.lines.map(l=>{const {_sys,...line}=lines.get(sys+':'+l.id);return line;});
 fs.writeFileSync(path,JSON.stringify(data)+tail);
}
for(const x of extended)console.log(x.key,x.station,`線形往外補 ${x.outM} m`);
for(const m of markers)console.log(m.key,m.station,`標記里程 ${m.from} → ${m.to} km（${((m.to-m.from)*1000).toFixed(1)} m；兩方向相差 ${m.spreadM.toFixed(1)} m）`);
console.log({extended:extended.length,markers:markers.length});
