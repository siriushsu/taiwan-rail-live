// 把停車點修正套到已打包的股道檔；重跑不會再改。封包重建時由 pack_metro_physical_network 自動執行。
import fs from 'node:fs';
import {applyMetroStopPositions} from './lib/metro_stop_positions.mjs';
const root=new URL('../',import.meta.url),file=new URL('rail-3d/physical/metro-network.json',root),pack=JSON.parse(fs.readFileSync(file));
const report=applyMetroStopPositions(pack,root);
if(report.moved.length||report.addedWays.length)fs.writeFileSync(file,JSON.stringify(pack));
for(const r of report.moved)console.log(r.key,r.station,`沿行進方向移 ${r.movedM} m`,r.evidence,r.nodeId);
console.log({addedWays:report.addedWays,moved:report.moved.length});
