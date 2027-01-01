import {createRouteRuntime} from './route-runtime.js';import {makePath} from '../integration/train-path.js';
import {formationFor} from '../integration/formations.js';
export function createMetroPhysicalMotion(pack,profiles){
 const geometry=createRouteRuntime(pack,profiles),lines=new WeakMap(),cache=new Map(),extras=new Map(),held=new Map();let frame=0;
 // swaps：把第幾段換成另一條路徑（同站的另一股），end 是只走到第幾段為止。不給就是這條線這個方向的預設股道。
 function routeFor(ln,direction,swaps){const base=ln._sys+':'+ln.id+':'+direction,record=pack.routes[base];if(!record)return null;const key=swaps?base+'|'+JSON.stringify(swaps):base;if(cache.has(key))return cache.get(key);
  const route=geometry.route(swaps?record.pathIds.slice(0,swaps.end).map((id,i)=>swaps[i]??id):record.pathIds,ln._sys,ln.color,record.loop?{loop:true}:{prefixM:220,suffixM:220});
  // 終端的 stop_position 可能是車頭停車點。以完整編組推估停車中心，
  // 沿既有股道預留車身，不把末節車廂放到車止外，也不在到站時改成號碼。
  const spec=formationFor({systemId:ln._sys,routeId:ln.id,airportService:'express'},'actual'),half=(spec?.lengths.reduce((a,b)=>a+b,0)||0)/2+2;
  const offsets=record.loop?route.offsets:route.offsets.map(s=>Math.max(half,Math.min(route.path.length-half,s)));
  const value={record,route,offsets,half};cache.set(key,value);return value;
 }
 // 同方向有兩股月台的站（pack 的 berths）：官方資料沒有月台別，只能照「哪一股空著」推。一台車選定就不換股，直到開走。
 // 每畫一格先叫一次 beginFrame；上一格沒出現的車不算佔著。到站後收掉的車留著紀錄，再發車時從同一股開走。
 function beginFrame(){frame++;for(const [key,h]of held)if(h.side==='out'&&h.frame<frame-1)held.delete(key);}
 function berthed(ln,direction,plain,local,{id,to}){const {record,offsets,half}=plain,swaps={},unit=String(id).replace(/:trip\d+$/,'');
  for(const b of record.berths){const gone=local-b.at;if(gone<=-1||gone>=1)continue;
   // ending：只有開到這一站為止的車換到這一股，其餘照預設股道走。
   if(b.ending&&to!==(direction===1?record.startIndex+b.at:record.endIndex-b.at))continue;
   const side=gone>=0&&b.tracks.some(t=>t.out!=null)?'out':'in',k=side==='in'?b.at-1:b.at,lengthM=offsets[k+1]-offsets[k],s=side==='in'?(gone+1)*lengthM:gone*lengthM;
   // 車頭還沒到分岔點就先不選，選得愈晚，前一班愈可能已經開走。
   if(side==='in'&&s+half+30<(b.tracks[0].forkM??lengthM-half))continue;
   const key=b.place+'|'+unit,m=side==='in'?s-lengthM:s,here=[...held].filter(([k,o])=>k!==key&&o.place===b.place),holder=t=>here.find(([,o])=>o.track===t.id&&o.frame>=frame-1&&!o.clear)?.[1];
   // 官方在站上換掉車號、或到站車快停妥就先放出下一班時，新編號其實是同一台車，要沿用那一股。
   // 舊編號是不是真的不見了，下一格才知道；還在的話就重新選。
   let h=held.get(key),heir;const again=h?.heir&&held.get(h.heir)?.frame>=h.frame;if(again)h=null;else if(h?.heir)held.delete(h.heir);
   if(!h||h.frame<frame-1){heir=here.find(([,o])=>o.frame>=frame-1&&b.tracks.find(t=>t.id===o.track)?.[side]!=null&&(side==='out'&&m<1&&o.side==='in'&&o.m>-15||!again&&o.frame<frame&&Math.abs(o.m-m)<60));if(heir)h=heir[1];}
   let track=h&&b.tracks.find(t=>t.id===h.track);if(track&&h.frame<frame-1&&holder(track))track=null;
   if(track?.[side]==null){const usable=b.tracks.filter(t=>t[side]!=null),short=b.short&&to!=null&&to!==(direction===1?record.endIndex:record.startIndex);
    const first=h||side==='in'?null:short?b.short:here.find(([,o])=>o.frame<frame-1)?.[1].track;if(first)usable.sort((a,c)=>(c.id===first)-(a.id===first));
    // 兩股都有車時：還沒開的先留在開不出去的那一股，或停進到站車還沒到的那一股；到站的停進最早來、會先開走的那台後面。
    track=usable.find(t=>!holder(t))||(side==='out'?gone<.001&&b.tracks.find(t=>t.out==null&&!holder(t))||usable.find(t=>holder(t).far)
     :usable.find(t=>t.id===here.find(([,o])=>o.side==='out'&&!o.clear)?.[1].track))||usable[0];
    for(const [k,o]of here)if(o.track===track.id&&o.frame<frame-1)held.delete(k);}
   held.set(key,{place:b.place,track:track.id,side,m,heir:heir?.[0],far:side==='in'&&s+half+30<lengthM-half,clear:side==='out'&&s-half>(track.mergeM??half),frame});
   if(track[side]==null){const back=pack.routes[ln._sys+':'+ln.id+':'+-direction],o=back.berths.find(o=>o.place===b.place),end=routeFor(ln,-direction,{[o.at-1]:o.tracks.find(t=>t.id===track.id).in});return {...end,chainageM:end.offsets[o.at]};}
   if(track.in!=null)swaps[b.at-1]=track.in;if(track.out!=null)swaps[b.at]=track.out;if(b.ending)swaps.end=b.at;
  }return Object.keys(swaps).length?routeFor(ln,direction,swaps):plain;
 }
 // 近景畫軌道用：兩個方向的預設股道以外，這條線的車也會走到的那幾段（直達車的通過線、第二月台股、渡線）。
 function sidings(ln){const name=ln._sys+':'+ln.id;if(extras.has(name))return extras.get(name);const seen=new Set(),ids=new Set(),out=[];
  for(const d of [1,-1]){const r=routeFor(ln,d);if(!r)continue;for(const e of r.route.edges)seen.add(e.resource);
   for(const s of Object.values(r.record.services||{}))for(const id of Object.values(s))ids.add(id);
   for(const b of r.record.berths||[])for(const t of b.tracks)for(const id of [t.in,t.out])if(id!=null)ids.add(id);}
  for(const id of ids){const r=geometry.route([id],ln._sys,ln.color),drawingRanges=[];
   r.edges.forEach((e,i)=>{if(seen.has(e.resource))return;seen.add(e.resource);const a=r.path.d[i],b=r.path.d[i+1],last=drawingRanges.at(-1);if(last&&last[1]===a)last[1]=b;else drawingRanges.push([a,b]);});
   if(drawingRanges.length)out.push({...r,drawingRanges});}
  extras.set(name,out);return out;
 }
 // options：service＝車種（機捷直達車走內側股道）；id＝車輛編號、to＝終點站序，給有兩股月台的站選股。都不給就是預設股道。
 function sample(ln,pos,direction,options={}){if(!pos||pos.physical||Math.abs(direction)!==1)return pos;const plain=routeFor(ln,direction);if(!plain)return pos;const {record}=plain;
  let line=lines.get(ln);if(!line){line=makePath(ln.shape.map(p=>[p[1],p[0]]),ln.loop);lines.set(ln,line);}let progress=pos.progress;
  if(!Number.isFinite(progress)){const hit=line.locate([pos.lon,pos.lat]);if(!hit||hit.error>3)return pos;let i=0;const last=ln.stations.length-1;while(i<(record.loop?last:last-1)&&ln.stations[i+1].d*1000<hit.s)i++;const a=ln.stations[i].d*1000,b=i===last?line.length:ln.stations[i+1].d*1000;progress=i+Math.max(0,Math.min(1,(hit.s-a)/(b-a||1)));}
  if(!record.loop&&(progress<record.startIndex||progress>record.endIndex))return pos;
  // 環線最後一站之後仍有一段，progress 可介於 n-1 與 n；逆行由同一條閉環反向索引。
  const n=ln.stations.length,local=record.loop?((direction*(progress-record.stationIndices[0])%n)+n)%n:direction===1?progress-record.startIndex:record.endIndex-progress,service=record.services?.[options.service];
  const selected=options.id!=null&&record.berths?berthed(ln,direction,plain,local,options):service?routeFor(ln,direction,service):plain,{route,offsets}=selected,i=Math.min(offsets.length-2,Math.floor(local)),f=local-i;
  const chainageM=selected.chainageM??offsets[i]+(offsets[i+1]-offsets[i])*f,p=route.path.at(Math.max(0,Math.min(route.path.length,chainageM)));
  return {...pos,lat:p.coordinate[1],lon:p.coordinate[0],physical:true,route,chainageM,railDirection:1,assignmentBasis:'inferred'};
 }
 return {sample,geometry,routeFor,beginFrame,sidings};
}
