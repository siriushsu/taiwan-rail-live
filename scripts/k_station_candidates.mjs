// 印出某班車在某站的站內進出候選（overtake-sidings.stationRoutes），與被擋下的原因。
// 用法：node scripts/k_station_candidates.mjs <車次> <站名> [<車次> <站名> ...]
import {readFileSync} from 'node:fs';
import {createPhysicalMotion} from '../rail-3d/physical/motion.js';
import {createOvertakeSidings} from '../rail-3d/physical/overtake-sidings.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)));
const source=read('../rail-3d/physical/network.json'), dispatch=read('../rail-3d/physical/dispatch.json');
const info=read('../data/tra_station_info.json');
const pack=withVerifiedSidings(withDirectionalTracks(source));
const motion=createPhysicalMotion(source,{entries:{}},dispatch), sidings=createOvertakeSidings(pack,dispatch,motion.geometry);
const args=process.argv.slice(2);
for (let a=0;a<args.length;a+=2) {
  const [train,station]=[args[a],args[a+1]];
  const keys=Object.keys(dispatch.plans).filter(k=>k.startsWith('tra_sched:'+train+':'));
  for (const key of keys) {
    const plan=dispatch.plans[key], sig=JSON.parse(plan.stopSignature);
    const names=sig.map(s=>s[0]), w=names.indexOf('tra_sched:'+station);
    if (w<0) continue;
    const coords=names.map(n=>{const s=info[n.slice(10)];return s?[s.lon,s.lat]:null;});
    const debug=[];
    const list=sidings.stationRoutes({ids:plan.pathIds,names,coords,w,debug});
    console.log(train,station,key.slice(0,40),'原',plan.pathIds.slice(w-1,w+2).join(','));
    for (const c of list) console.log('  候選',c.ids.slice(w-1,w+2).join(','),'停點',c.node);
    if (debug.length) console.log('  擋下',JSON.stringify(debug.slice(0,30)));
  }
}
