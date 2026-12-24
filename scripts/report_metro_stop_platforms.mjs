// 量每個捷運／輕軌站兩個方向的停車中心，離 OSM 月台中點沿軌道差多少。
// 月台來源：scripts/fixtures/metro-platforms-osm.json（Overpass 快照，ODbL）。
// 用法：node scripts/report_metro_stop_platforms.mjs [metro-network.json] [--json 輸出檔] [--min 公尺]
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createMetroPhysicalMotion} from '../rail-3d/physical/metro-motion.js';
import {formationFor} from '../rail-3d/integration/formations.js';
import {platformShapes,platformsBeside} from './lib/metro_platforms.mjs';

const read=p=>JSON.parse(fs.readFileSync(p));
export const LINE_FILES={mrt:'trtc',krtc:'krtc',tymc:'tymc',tmrt:'tmrt',ntdlrt:'ntdlrt',ntalrt:'ntalrt',sanying:'sanying'};
export function loadLines(root=new URL('../',import.meta.url)){
 return Object.entries(LINE_FILES).flatMap(([sys,f])=>read(new URL(`data/${f}.json`,root)).lines.map(l=>({...l,_sys:sys})));
}
export function measure(pack,lines,platforms){
 const motion=createMetroPhysicalMotion(pack),rows=[];
 for(const ln of lines)for(const dir of [1,-1]){
  const r=motion.routeFor(ln,dir);if(!r)continue;
  const spec=formationFor({systemId:ln._sys,routeId:ln.id,airportService:'express'},'actual'),trainM=spec.lengths.reduce((a,b)=>a+b,0),n=r.record.stationNames.length;
  for(let i=0;i<n;i++){if(r.record.loop&&i===n-1)continue;
   const stopM=r.offsets[i],near=platformsBeside(r.route.path,stopM,platforms),best=near[0]||null,ids=r.record.pathIds,nodeId=i<ids.length?pack.paths[ids[i]].from:pack.paths[ids.at(-1)].to;
   rows.push({sys:ln._sys,line:ln.id,dir,station:r.record.stationNames[i],index:i,nodeId:String(nodeId),trainM,stopM,coordinate:r.route.path.at(stopM).coordinate,offM:best?stopM-best.centerM:null,overhangM:best?Math.max(0,best.fromM-(stopM-trainM/2),stopM+trainM/2-best.toM):null,platform:best,others:near.slice(1)});
  }
 }
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2),jsonAt=args.indexOf('--json'),minAt=args.indexOf('--min'),file=args[0]&&!args[0].startsWith('--')?args[0]:'rail-3d/physical/metro-network.json',min=minAt>=0?+args[minAt+1]:0;
 const rows=measure(read(file),loadLines(),platformShapes(read('scripts/fixtures/metro-platforms-osm.json')));
 if(jsonAt>=0)fs.writeFileSync(args[jsonAt+1],JSON.stringify(rows,null,1));
 const known=rows.filter(r=>r.platform);
 for(const r of known.filter(r=>Math.abs(r.offM)>=min).sort((a,b)=>Math.abs(b.offM)-Math.abs(a.offM)))console.log(`${r.sys}:${r.line}:${r.dir}\t${r.station}\t差 ${r.offM.toFixed(1)} m\t車身超出月台 ${r.overhangM.toFixed(1)} m\t月台 ${r.platform.lengthM.toFixed(0)} m／車長 ${r.trainM.toFixed(0)} m\t${r.platform.id}`);
 console.log(`共 ${rows.length} 個停車點；OSM 有月台可比的 ${known.length} 個，沒有的 ${rows.length-known.length} 個`);
}
