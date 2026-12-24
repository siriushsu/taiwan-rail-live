// 捷運／輕軌停車中心對到該方向自己的月台中點。
// 緣由：選股道時沒有把離站距離算進成本，有些站被接到道岔節點上（離月台 40–110 m）。
// 依據逐站寫在下表：way＝OSM 月台多邊形，node＝OSM stop_position；快照在 fixtures/metro-platforms-osm.json。
// 只搬停車節點：不改軌道座標、不改 pathIds、不動班表。新節點落在原線段上。
import fs from 'node:fs';
import {createRouteRuntime} from '../../rail-3d/physical/route-runtime.js';
import {platformShapes,platformsBeside} from './metro_platforms.mjs';

export const STOP_TARGETS=[
 ['mrt:BR','中山國中',{1:'way/790262637','-1':'way/790262636'}],
 ['mrt:BR','葫洲',{'-1':'way/877544955'}],
 ['mrt:R','廣慈/奉天宮',{1:'node/12244967782','-1':'node/12244967781'}],
 ['mrt:R','忠義',{1:'way/265758566'}],
 ['mrt:O_XINZHUANG','民權西路',{1:'way/1054526759','-1':'way/1054526759'}],
 ['mrt:O_LUZHOU','民權西路',{1:'way/1054526759','-1':'way/1054526759'}],
 ['mrt:O_LUZHOU','蘆洲',{1:'way/1228832747','-1':'way/1228832747'}],
 ['mrt:BL','南港',{1:'way/877532229','-1':'way/877532229'}],
 ['mrt:Y','十四張',{1:'way/1228832742'}],
 ['tymc:A','三重站',{1:'way/1168339042','-1':'way/1168339042'}],
 ['tymc:A','山鼻站',{'-1':'way/1228832816'}],
 ['tymc:A','領航站',{1:'way/1228832766'}],
 ['ntdlrt:V','紅樹林',{1:'way/655301801','-1':'way/655301801'}],
 ['ntdlrt:VB','紅樹林',{1:'way/655301801','-1':'way/655301801'}],
 ['ntdlrt:V','崁頂',{'-1':'way/863543217'}],
 ['ntdlrt:VB','淡水漁人碼頭',{1:'way/1329828441'}],
 ['ntalrt:K','十四張',{'-1':'way/1271030661'}],
 // 以下三站兩個方向的月台前後錯開，各停各的。
 ['ntalrt:K','耕莘安康院區',{1:'way/1514040543','-1':'way/1514040536'}],
 ['krtc:C','愛河之心',{'-1':'way/1226936336'}],
 ['krtc:C','科工館',{1:'way/1226936352','-1':'way/1226936353'}],
 ['ntalrt:K','安康',{1:'way/1517396745','-1':'way/1517396746'}],
 ['sanying:LB','橫溪',{1:'way/1569306522','-1':'way/1569306522'}],
 ['sanying:LB','鶯歌車站',{1:'way/1568277107'}],
 ['krtc:C','籬仔內',{'-1':'way/894471003'}],
 ['krtc:C','光榮碼頭',{1:'way/488045317','-1':'way/488045316'}],
 ['krtc:C','駁二大義',{'-1':'way/503078060'}],
 ['krtc:C','哈瑪星',{1:'way/526535917'}],
 ['krtc:C','鼓山區公所站',{1:'way/631561145'}],
 ['krtc:C','臺鐵美術館',{'-1':'way/985434972'}],
 ['krtc:C','聯合醫院',{1:'way/1064387183'}],
 ['krtc:C','凱旋二聖站',{'-1':'way/894472583'}],
];
const read=(root,p)=>JSON.parse(fs.readFileSync(new URL(p,root)));
const routeOf=(runtime,r,sys)=>runtime.route(r.pathIds,sys,'#000',r.loop?{loop:true}:{prefixM:220,suffixM:220});
// 執行期會在 way 上掛 _path 快取，量測一律用淺複本，不寫回封包。
const runtimeOf=pack=>createRouteRuntime({...pack,ways:pack.ways.map(({_path,...w})=>w)});

// 月台前的正線沒打包進來的站，依共用節點接回原 way。
export function addMissingStationWays(pack,root){
 const added=[];
 for(const w of read(root,'scripts/fixtures/hongshulin-lrt-osm-1224.json').elements){
  if(pack.ways.some(p=>p.id===String(w.id)))continue;
  pack.ways.push({id:String(w.id),system:'ntdlrt',tags:w.tags,nodes:w.nodes.map(String),coordinates:w.geometry.map(p=>[p.lon,p.lat])});added.push(w.id);
 }
 return added;
}
export function stopTargets(pack,root){
 const fixture=read(root,'scripts/fixtures/metro-platforms-osm.json'),platforms=platformShapes(fixture),nodes=new Map(fixture.elements.filter(e=>e.type==='node').map(e=>['node/'+e.id,[e.lon,e.lat]]));
 const runtime=runtimeOf(pack),out=[];
 for(const [line,station,dirs] of STOP_TARGETS)for(const dir of [1,-1]){
  const evidence=dirs[dir],key=line+':'+dir;if(!evidence)continue;
  const record=pack.routes[key],index=record.stationNames.indexOf(station),route=routeOf(runtime,record,line.split(':')[0]);
  if(index<0)throw Error('路線沒有這一站：'+key+' '+station);
  let targetM;
  if(evidence.startsWith('node/')){const hit=route.path.locate(nodes.get(evidence),route.offsets[index]);if(hit.error>1.5)throw Error('停車節點不在這條股道上：'+evidence);targetM=hit.s;}
  else{const p=platformsBeside(route.path,route.offsets[index],platforms.filter(p=>p.id===evidence))[0];if(!p)throw Error('股道旁找不到月台：'+key+' '+station+' '+evidence);targetM=p.centerM;}
  out.push({key,station,index,evidence,route,targetM,fromM:route.offsets[index]});
 }
 return out;
}
export function applyMetroStopPositions(pack,root){
 const addedWays=addMissingStationWays(pack,root),targets=stopTargets(pack,root).filter(t=>Math.abs(t.targetM-t.fromM)>.05);
 if(!targets.length&&!addedWays.length)return {addedWays,moved:[]};
 // 1) 停車中心落在線段中間時插入節點；同一點只插一次。
 const wayIndex=new Map(pack.ways.map((w,i)=>[w.id,i])),insert=new Map(),nodeOf=new Set();
 for(const t of targets){
  const {path,edges,nodeIds}=t.route,at=path.at(t.targetM),i=at.index,near=[i,i+1].find(k=>Math.abs(path.d[k]-t.targetM)<=.05);
  if(near!==undefined){t.nodeId=nodeIds[near];continue;}
  const e=edges[i],edgeIndex=+e.edgeId.split(':').at(-1),f=(t.targetM-path.d[i])/(path.d[i+1]-path.d[i]),frac=e.a<e.b?f:1-f,id=`metro-stop:${e.edgeId}:${Math.round(frac*1e8)}`;
  t.nodeId=id;if(nodeOf.has(id))continue;nodeOf.add(id);
  const wi=wayIndex.get(e.wayId);if(!insert.has(wi))insert.set(wi,[]);insert.get(wi).push({edgeIndex,frac,id});
 }
 for(const [wi,list] of insert){
  list.sort((a,b)=>a.edgeIndex-b.edgeIndex||a.frac-b.frac);const w=pack.ways[wi],nodes=[],coordinates=[],moved=[];let k=0;
  for(let i=0;i<w.nodes.length;i++){moved[i]=nodes.length;nodes.push(w.nodes[i]);coordinates.push(w.coordinates[i]);
   for(;k<list.length&&list[k].edgeIndex===i;k++){const a=w.coordinates[i],b=w.coordinates[i+1],f=list[k].frac;nodes.push(list[k].id);coordinates.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);}}
  // walk 三元組 [way, 起始線段, 帶號段數]：先換成首尾節點，再套新的節點序。
  for(const p of pack.paths)p.walk=p.walk.map(s=>{if(s[0]!==wi)return s;const sign=Math.sign(s[2]),from=sign>0?s[1]:s[1]+1,a=moved[from],b=moved[from+s[2]];return [wi,sign>0?a:a-1,b-a];});
  w.nodes=nodes;w.coordinates=coordinates;
 }
 // 2) 相鄰兩段在新節點重新切開；端點站往外延伸的部分取同一條股道的接續段。
 const runtime=runtimeOf(pack),byKey=new Map(),wayAt=new Map(pack.ways.map((w,i)=>[w.id,i]));for(const t of targets)(byKey.get(t.key)||byKey.set(t.key,[]).get(t.key)).push(t);
 const replaced=new Set();
 for(const [key,list] of byKey){
  const record=pack.routes[key],route=routeOf(runtime,record,key.split(':')[0]),n=record.pathIds.length,edgeCount=route.edges.length,cut=[...record.pathIds.map(id=>pack.paths[id].from),pack.paths[record.pathIds.at(-1)].to];
  const indexNear=(node,s)=>{let best=-1;route.nodeIds.forEach((id,i)=>{if(id===node&&(best<0||Math.abs(route.path.d[i]-s)<Math.abs(route.path.d[best]-s)))best=i;});if(best<0)throw Error('股道上找不到停車節點 '+node);return best;};
  const at=cut.map((node,i)=>indexNear(node,route.offsets[i])),touched=new Set();
  for(const t of list){replaced.add(cut[t.index]);at[t.index]=indexNear(t.nodeId,t.targetM);touched.add(t.index-1).add(t.index);
   if(record.loop&&t.index===0){at[n]=at[0]+edgeCount;touched.add(n-1);}
   pack.nodeTags[t.nodeId]={...(pack.nodeTags[t.nodeId]||{}),railway:'stop',name:t.station,...(t.nodeId.startsWith('metro-stop:')?{_source:'platform-center:'+t.evidence}:{public_transport:'stop_position'})};}
  for(const i of touched){if(i<0||i>=n)continue;const id=record.pathIds[i],walk=[];if(at[i+1]<=at[i])throw Error('停車點順序顛倒：'+key+' '+record.stationNames[i]);
   for(let k=at[i];k<at[i+1];k++){const e=route.edges[k%edgeCount],wi=wayAt.get(e.wayId),index=+e.edgeId.split(':').at(-1),sign=e.a<e.b?1:-1,last=walk.at(-1);
    if(last&&last[0]===wi&&Math.sign(last[2])===sign&&last[1]+last[2]===index)last[2]+=sign;else walk.push([wi,index,sign]);}
   const nodeAt=k=>route.nodeIds[record.loop?k%edgeCount:k];
   pack.paths[id]={...pack.paths[id],from:nodeAt(at[i]),to:nodeAt(at[i+1]),walk};}
 }
 const checked=runtimeOf(pack);
 for(const [key,r] of Object.entries(pack.routes)){for(let i=1;i<r.pathIds.length;i++)if(pack.paths[r.pathIds[i-1]].to!==pack.paths[r.pathIds[i]].from)throw Error('前後股道不連續：'+key+' '+r.stationNames[i]);
  if(byKey.has(key))for(const id of r.pathIds){const p=checked.unfold(id);if(p.nodeIds[0]!==p.from||p.nodeIds.at(-1)!==p.to)throw Error('端點節點不符：'+key);pack.paths[id].lengthM=p.path.length;}}
 // 3) 沒有任何路徑再停的舊推估點拿掉停車標籤，節點留在原線段上。
 const used=new Set(pack.paths.flatMap(p=>[p.from,p.to]));for(const id of replaced)if(!used.has(id)&&pack.nodeTags[id]?._source==='estimated-stop-on-osm-track')delete pack.nodeTags[id];
 return {addedWays,moved:targets.map(({key,station,evidence,fromM,targetM,nodeId})=>({key,station,evidence,movedM:+(targetM-fromM).toFixed(2),nodeId}))};
}
