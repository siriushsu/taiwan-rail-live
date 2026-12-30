// 捷運／輕軌停車中心對到該方向自己的月台中點。
// 緣由：選股道時沒有把離站距離算進成本，有些站被接到道岔節點上（離月台 40–110 m）。
// 依據逐站寫在下表：way＝OSM 月台多邊形，node＝OSM stop_position，at＝空照圖量到的站體中點（經度,緯度）；快照在 fixtures/metro-platforms-osm.json。
// 只搬停車節點：不改軌道座標、不改 pathIds、不動班表。新節點落在原線段上。
import fs from 'node:fs';
import {createRouteRuntime} from '../../rail-3d/physical/route-runtime.js';
import {platformShapes,platformsBeside} from './metro_platforms.mjs';

// 2026-12-25：列車視角早就停在月台中點，地圖還停在官方站點座標沿線投影的位置。官方站間距離也支持月台的才列進來；
// 不支持的 14 站地圖不動，改移列車視角（sync_ride_metro_stops 的 FOLLOW）。
const MOVED_1225=[
 ['mrt:BR','六張犁',{1:'way/194237493','-1':'way/194237498'}],
 ['mrt:BR','大安',{1:'way/877544943','-1':'way/877544944'}],
 ['mrt:BR','忠孝復興',{1:'way/877544945','-1':'way/877544946'}],
 ['mrt:BR','南京復興',{1:'way/861206848','-1':'way/861206849'}],
 ['mrt:BR','港墘',{1:'way/1168339025','-1':'way/1168339026'}],
 ['mrt:BR','內湖',{1:'way/877544951','-1':'way/877544950'}],
 ['mrt:R','象山',{1:'way/810653337','-1':'way/810653337'}],
 ['mrt:R','信義安和',{1:'way/1054529717','-1':'way/1054529717'}],
 ['mrt:R','大安',{1:'way/1054526756','-1':'way/1054526756'}],
 ['mrt:R','大安森林公園',{1:'way/1228832809','-1':'way/1228832809'}],
 ['mrt:R','東門',{1:'way/1058245569','-1':'way/1058245569'}],
 ['mrt:R','中正紀念堂',{1:'way/194618311','-1':'way/194618311'}],
 ['mrt:R','台大醫院',{1:'way/1228832806','-1':'way/1228832806'}],
 ['mrt:R','台北車站',{1:'way/741259905','-1':'way/741259905'}],
 ['mrt:R','芝山',{1:'way/88191526','-1':'way/88191526'}],
 ['mrt:R','竹圍',{1:'way/194611495','-1':'way/194611497'}],
 ['mrt:R','淡水',{1:'way/1168339031','-1':'way/1168339031'}],
 ['mrt:G','大坪林',{1:'way/1054531296','-1':'way/1054531296'}],
 ['mrt:G','景美',{1:'way/1054531297','-1':'way/1054531297'}],
 ['mrt:G','萬隆',{1:'way/1054531298','-1':'way/1054531298'}],
 ['mrt:G','台電大樓',{1:'way/1228832783','-1':'way/1228832783'}],
 ['mrt:G','古亭',{1:'way/1054531301','-1':'way/1339038748'}],
 ['mrt:G','中正紀念堂',{1:'way/194618330','-1':'way/194618330'}],
 ['mrt:G','小南門',{1:'way/1228832765','-1':'way/1228832765'}],
 ['mrt:G','北門',{1:'way/194585056','-1':'way/194585045'}],
 ['mrt:G','中山',{1:'way/877532223','-1':'way/877532223'}],
 ['mrt:G','松江南京',{1:'way/861206851','-1':'way/861206852'}],
 ['mrt:G','南京復興',{1:'way/861206850','-1':'way/861206850'}],
 ['mrt:G','台北小巨蛋',{1:'way/1054529714','-1':'way/1054529714'}],
 ['mrt:G','南京三民',{1:'way/1054529713','-1':'way/1054529713'}],
 ['mrt:G','松山',{1:'way/877532216','-1':'way/877532216'}],
 ['mrt:O_XINZHUANG','頂溪',{1:'way/1228832770','-1':'way/1228832770'}],
 ['mrt:O_XINZHUANG','古亭',{1:'way/1054531301','-1':'way/1339038748'}],
 ['mrt:O_XINZHUANG','東門',{1:'way/1038743831','-1':'way/1038743831'}],
 ['mrt:O_XINZHUANG','松江南京',{1:'way/861206847','-1':'way/861206847'}],
 ['mrt:O_XINZHUANG','頭前庄',{1:'way/1316259124','-1':'way/1316259124'}],
 ['mrt:O_XINZHUANG','丹鳳',{1:'way/1228832794','-1':'way/1228832794'}],
 ['mrt:O_XINZHUANG','迴龍',{1:'way/1228832748','-1':'way/1228832748'}],
 ['mrt:O_LUZHOU','頂溪',{1:'way/1228832770','-1':'way/1228832770'}],
 ['mrt:O_LUZHOU','古亭',{1:'way/1054531301','-1':'way/1339038748'}],
 ['mrt:O_LUZHOU','東門',{1:'way/1038743831','-1':'way/1038743831'}],
 ['mrt:O_LUZHOU','松江南京',{1:'way/861206847','-1':'way/861206847'}],
 ['mrt:BL','頂埔',{1:'way/1168339043','-1':'way/1168339043'}],
 ['mrt:BL','永寧',{1:'way/1168339044','-1':'way/1168339044'}],
 ['mrt:BL','土城',{1:'way/1228833713','-1':'way/1228833713'}],
 ['mrt:BL','新埔',{1:'way/1316259122','-1':'way/1316259122'}],
 ['mrt:BL','忠孝復興',{1:'way/806177088','-1':'way/806177088'}],
 ['mrt:BL','忠孝敦化',{1:'way/1071347686','-1':'way/1071347686'}],
 ['mrt:BL','永春',{1:'way/877532226','-1':'way/877532226'}],
 ['mrt:BL','後山埤',{1:'way/877532228','-1':'way/877532228'}],
 ['mrt:BL','南港展覽館',{1:'way/770797773','-1':'way/770797773'}],
 ['mrt:Y','大坪林',{1:'way/198159388','-1':'way/198159388'}],
];
// 2026-12-25 第二批：地圖跟列車視角差 3–10 m 的站，以及兩邊都停在官方座標、但國土測繪空照圖或官方站間距離支持月台的站。
const MOVED_1225B=[
 ['mrt:BR','動物園',{1:'way/790260409','-1':'way/790260410'}],
 ['mrt:BR','木柵',{1:'way/790260407','-1':'way/790260408'}],
 ['mrt:BR','萬芳社區',{1:'way/194633996','-1':'way/194633993'}],
 ['mrt:BR','辛亥',{1:'way/194634018','-1':'way/194634001'}],
 ['mrt:BR','科技大樓',{1:'way/790260396','-1':'way/790260395'}],
 ['mrt:BR','劍南路',{1:'way/1168339027','-1':'way/1168339028'}],
 ['mrt:BR','西湖',{1:'way/877544949','-1':'way/877544949'}],
 ['mrt:BR','東湖',{1:'way/877544956','-1':'way/877544957'}],
 ['mrt:BR','南港軟體園區',{1:'way/877544958','-1':'way/877544959'}],
 ['mrt:R','台北101/世貿',{1:'way/1054529716','-1':'way/1054529716'}],
 ['mrt:R','雙連',{1:'way/194618328','-1':'way/194618328'}],
 ['mrt:R','民權西路',{1:'way/194618331','-1':'way/194618331'}],
 ['mrt:R','劍潭',{1:'way/88191532','-1':'way/88191532'}],
 ['mrt:R','石牌',{1:'way/88191528','-1':'way/88191528'}],
 ['mrt:R','奇岩',{1:'way/88191524','-1':'way/88191524'}],
 ['mrt:R','北投',{1:'way/265143068','-1':'way/265143888'}],
 ['mrt:R','關渡',{1:'way/793277478','-1':'way/793277477'}],
 ['mrt:R','紅樹林',{1:'way/656513539','-1':'way/656513535'}],
 ['mrt:G_XBT','小碧潭',{1:'way/1168327849','-1':'way/1168327849'}],
 ['mrt:G','新店區公所',{1:'way/197826404','-1':'way/197826403'}],
 ['mrt:G','公館',{1:'way/194235723','-1':'way/194235723'}],
 ['mrt:O_XINZHUANG','景安',{1:'way/1228832790','-1':'way/1228832790'}],
 ['mrt:O_XINZHUANG','永安市場',{1:'way/1228832773','-1':'way/1228832773'}],
 ['mrt:O_XINZHUANG','中山國小',{1:'way/1168339040','-1':'way/1168339040'}],
 ['mrt:O_XINZHUANG','先嗇宮',{1:'way/1316259123','-1':'way/1316259123'}],
 ['mrt:O_LUZHOU','景安',{1:'way/1228832790','-1':'way/1228832790'}],
 ['mrt:O_LUZHOU','永安市場',{1:'way/1228832773','-1':'way/1228832773'}],
 ['mrt:O_LUZHOU','中山國小',{1:'way/1168339040','-1':'way/1168339040'}],
 ['mrt:O_LUZHOU','徐匯中學',{1:'way/1228832797','-1':'way/1228832797'}],
 ['mrt:BL','海山',{1:'way/1569306516','-1':'way/1569306516'}],
 ['mrt:BL','善導寺',{1:'way/877532236','-1':'way/877532236'}],
 ['mrt:BL','忠孝新生',{1:'way/772602546','-1':'way/772602546'}],
 ['mrt:BL','國父紀念館',{1:'way/877532237','-1':'way/877532237'}],
 ['mrt:BL','市政府',{1:'way/877532238','-1':'way/877532238'}],
 ['mrt:BL','昆陽',{1:'way/438167562','-1':'way/438167562'}],
 ['mrt:Y','橋和',{1:'way/1228832738','-1':'way/1228832738'}],
 // 中和沒有月台圖資：國土測繪空照圖（2024）量到站體長 110 m、取中點；官方站間距離推出來的位置只差 4 m。
 ['mrt:Y','中和',{1:'at/121.495669,25.002310','-1':'at/121.495669,25.002310'}],
 ['mrt:Y','中原',{1:'way/1228832735','-1':'way/1228832735'}],
 ['mrt:Y','新埔民生',{1:'way/1228832732','-1':'way/1228832731'}],
 ['mrt:Y','頭前庄',{1:'way/1228832730','-1':'way/1228832729'}],
 ['krtc:KO','鳳山國中',{1:'way/1316259127','-1':'way/1316259127'}],
 ['krtc:KR','橋頭糖廠',{1:'way/1316259255','-1':'way/1316259255'}],
 ['krtc:C','美術館',{1:'way/1064387179','-1':'way/1064387179'}],
 ['krtc:C','真愛碼頭',{1:'way/488045302','-1':'way/488045302'}],
 ['tymc:A','新北產業園區站',{1:'way/1228832801','-1':'way/1228832805'}],
 ['tymc:A','新莊副都心站',{1:'way/1228832760','-1':'way/1228832789'}],
 ['tymc:A','林口站',{1:'way/1228832776','-1':'way/1228832802'}],
 ['tymc:A','機場旅館站',{1:'way/1228832728','-1':'way/1228832728'}],
 ['tymc:A','桃園體育園區站',{1:'way/1228832772','-1':'way/1228832772'}],
 ['ntdlrt:V','淡江大學',{1:'way/863548388','-1':'way/863548387'}],
 ['ntdlrt:VB','淡江大學',{1:'way/863548388','-1':'way/863548387'}],
 ['ntalrt:K','新和國小',{1:'way/1525901126','-1':'way/1525901124'}],
 ['sanying:LB','永吉公園',{1:'way/1569306509','-1':'way/1569306508'}],
 ['sanying:LB','陶瓷老街',{1:'way/1569306511','-1':'way/1569306511'}],
 // 新北投的月台在 OSM 分成前後兩塊。
 ['mrt:R_XBT','新北投',{1:'way/265150041+way/806156114','-1':'way/265150041+way/806156114'}],
 // 這兩個終點站原本少了停車節點以外的正線，車停在月台前。
 ['krtc:KR','岡山車站',{1:'way/1316259258','-1':'way/1316259257'}],
 ['sanying:LB','鶯桃福德',{1:'way/1569306501','-1':'way/1569306500'}],
];
export const STOP_TARGETS=[
 ['mrt:BR','中山國中',{1:'way/790262637','-1':'way/790262636'}],
 ['mrt:BR','葫洲',{1:'way/877544954','-1':'way/877544955'}],
 ['mrt:R','廣慈/奉天宮',{1:'node/12244967782','-1':'node/12244967781'}],
 ['mrt:R','忠義',{1:'way/265758566','-1':'way/265758565'}],
 ['mrt:O_XINZHUANG','民權西路',{1:'way/1054526759','-1':'way/1054526759'}],
 ['mrt:O_LUZHOU','民權西路',{1:'way/1054526759','-1':'way/1054526759'}],
 ['mrt:O_LUZHOU','蘆洲',{1:'way/1228832747','-1':'way/1228832747'}],
 ['mrt:BL','南港',{1:'way/877532229','-1':'way/877532229'}],
 ['mrt:Y','十四張',{1:'way/1228832742','-1':'way/1228832741'}],
 ['tymc:A','三重站',{1:'way/1168339042','-1':'way/1168339042'}],
 ['tymc:A','山鼻站',{'-1':'way/1228832816'}],
 ['tymc:A','領航站',{1:'way/1228832766','-1':'way/1228832798'}],
 ['ntdlrt:V','紅樹林',{1:'way/655301801','-1':'way/655301801'}],
 ['ntdlrt:VB','紅樹林',{1:'way/655301801','-1':'way/655301801'}],
 ['ntdlrt:V','崁頂',{'-1':'way/863543217'}],
 ['ntdlrt:VB','淡水漁人碼頭',{1:'way/1329828441'}],
 ['ntalrt:K','十四張',{'-1':'way/1271030661'}],
 // 耕莘安康院區與高雄大順路段的上下行月台錯開。每個方向各取一座，避免誤用另一向的月台。
 ['ntalrt:K','耕莘安康院區',{1:'way/1514040543','-1':'way/1514040536'}],
 ['krtc:C','愛河之心',{1:'way/1064387185','-1':'way/1226936336'}],
 ['krtc:C','新上國小',{1:'way/1226936337','-1':'way/1226936338'}],
 ['krtc:C','大順民族',{1:'way/1226936339','-1':'way/1226936340'}],
 ['krtc:C','灣仔內(大順鼎山)',{1:'way/1226936342','-1':'way/1226936343'}],
 ['krtc:C','高雄高工',{1:'way/1226936347','-1':'way/1226936348'}],
 ['krtc:C','樹德家商',{1:'way/1226936349','-1':'way/1226936351'}],
 ['krtc:C','聖功醫院',{1:'way/1226936354','-1':'way/1226936355'}],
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
 ...MOVED_1225,...MOVED_1225B,
];
// 站點標記跟著地圖停車點走的站，取兩個方向的中間。
// 不列：兩方向月台前後錯開的站（標記不可能兩邊都對）、環線起站籬仔內（里程固定從 0 算），以及標記本來就在 3 m 內的站。
export const MARKER_STATIONS=[...MOVED_1225,...MOVED_1225B].map(([line,station])=>[line,station]).concat([
 ['mrt:BR','南港展覽館'],['mrt:BR','中山國中'],['mrt:BR','葫洲'],['mrt:R','廣慈/奉天宮'],['mrt:R','忠義'],['mrt:O_XINZHUANG','民權西路'],['mrt:O_LUZHOU','民權西路'],['mrt:O_LUZHOU','蘆洲'],['mrt:BL','南港'],['mrt:Y','十四張'],
 ['tymc:A','老街溪站'],['tymc:A','三重站'],['tymc:A','領航站'],['ntdlrt:V','紅樹林'],['ntdlrt:VB','紅樹林'],['ntdlrt:V','崁頂'],['ntalrt:K','安康'],['sanying:LB','橫溪'],
 ['krtc:C','光榮碼頭'],['krtc:C','聯合醫院'],['krtc:C','鼓山區公所站'],['krtc:C','凱旋二聖站'],['krtc:C','臺鐵美術館'],
]);
const read=(root,p)=>JSON.parse(fs.readFileSync(new URL(p,root)));
const routeOf=(runtime,r,sys)=>runtime.route(r.pathIds,sys,'#000',r.loop?{loop:true}:{prefixM:220,suffixM:220});
// 執行期會在 way 上掛 _path 快取，量測一律用淺複本，不寫回封包。
const runtimeOf=pack=>createRouteRuntime({...pack,ways:pack.ways.map(({_path,...w})=>w)});

// 月台前的正線沒打包進來的站，依共用節點接回原 way。
export function addMissingStationWays(pack,root){
 const added=[];
 for(const [file,system] of [['hongshulin-lrt-osm-1224','ntdlrt'],['tamsui-osm-1225','mrt'],['gangshan-osm-1225','krtc'],['yingtao-osm-1225','sanying']])for(const w of read(root,`scripts/fixtures/${file}.json`).elements){
  if(pack.ways.some(p=>p.id===String(w.id)))continue;
  pack.ways.push({id:String(w.id),system,tags:w.tags,nodes:w.nodes.map(String),coordinates:w.geometry.map(p=>[p.lon,p.lat])});added.push(w.id);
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
  if(evidence.startsWith('at/')){const hit=route.path.locate(evidence.slice(3).split(',').map(Number),route.offsets[index]);if(hit.error>3)throw Error('量到的位置不在股道旁：'+key+' '+station+' '+hit.error);targetM=hit.s;}
  else if(evidence.startsWith('node/')){const hit=route.path.locate(nodes.get(evidence),route.offsets[index]);if(hit.error>1.5)throw Error('停車節點不在這條股道上：'+evidence);targetM=hit.s;}
  else{ // 「a+b」是同一座月台畫成前後兩塊，取整座的中點
   const at=evidence.split('+').map(id=>{const p=platformsBeside(route.path,route.offsets[index],platforms.filter(p=>p.id===id))[0];if(!p)throw Error('股道旁找不到月台：'+key+' '+station+' '+id);return p;});
   targetM=at.length<2?at[0].centerM:(Math.min(...at.map(p=>p.centerM-p.lengthM/2))+Math.max(...at.map(p=>p.centerM+p.lengthM/2)))/2;}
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
// 標記的沿線里程 d：兩個方向的停車點各自投到路線線形上取平均。官方座標 lat／lon 不改。
export function markerTargets(motion,lines){
 return MARKER_STATIONS.map(([key,station])=>{
  const ln=lines.get(key),st=ln.stations.find(s=>s.name===station),at=[1,-1].map(dir=>alongShapeKm(ln.shape,stopIn(motion,ln,dir,station).coordinate,st.d));
  const km=(at[0]+at[1])/2;
  return {key,station,from:st.d,to:km<.001?0:+km.toFixed(4),spreadM:Math.abs(at[0]-at[1])*1000};
 });
}
function stopIn(motion,ln,dir,station){const r=motion.routeFor(ln,dir),path=r.route.path,s=r.offsets[r.record.stationNames.indexOf(station)];return {path,s,coordinate:path.at(s).coordinate};}
// 終點站的官方線形有的只畫到官方站點座標，比月台短，標記會被夾在線尾：沿兩條股道把線形補到停車點。
// 起點往外補時整條線的里程一起加。
export function extendShapesToStops(motion,lines){
 const added=[];
 for(const [key,station] of MARKER_STATIONS){
  const ln=lines.get(key),i=ln.stations.findIndex(s=>s.name===station);if(i>0&&i<ln.stations.length-1)continue;
  const end=i?ln.shape.at(-1):ln.shape[0],E=[end[1],end[0]],sides=[1,-1].map(dir=>{const t=stopIn(motion,ln,dir,station),from=t.path.locate(E,t.s).s,c=t.path.at(from).coordinate,out=(dir>0)===(i>0)?t.s-from:from-t.s;return {...t,from,out,off:[E[0]-c[0],E[1]-c[1]]};});
  const outM=(sides[0].out+sides[1].out)/2;if(outM<=1)continue;
  const n=Math.ceil(outM/10),points=Array.from({length:n},(_,k)=>sides.map(t=>{const c=t.path.at(t.from+(t.s-t.from)*(k+1)/n).coordinate;return [c[1]+t.off[1],c[0]+t.off[0]];})).map(([a,b])=>[+((a[0]+b[0])/2).toFixed(6),+((a[1]+b[1])/2).toFixed(6)]);
  if(i)ln.shape.push(...points);else ln.shape.unshift(...points.reverse());
  const km=alongShapeKm(i?ln.shape.slice(-n-1):ln.shape.slice(0,n+1),i?points.at(-1).toReversed():E,outM/1000);
  if(!i)for(const s of ln.stations)s.d=+(s.d+km).toFixed(4);
  if(ln.shapeLen)ln.shapeLen=+(ln.shapeLen+km).toFixed(4);
  added.push({key,station,outM:+outM.toFixed(1),km:+km.toFixed(4)});
 }
 return added;
}
// 線形的里程算法要跟 index.html 的 ensureCum 相同（haversine、半徑 6371 km），只在原里程前後 300 m 內找。
function alongShapeKm(shape,[lon,lat],nearKm){
 const R=6371,rad=Math.PI/180,hav=(a,b)=>{const x=Math.sin((b[0]-a[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((b[1]-a[1])*rad/2)**2;return 2*R*Math.asin(Math.sqrt(x));},kx=Math.cos(lat*rad);
 let d=0,best=[Infinity,nearKm];
 for(let i=1;i<shape.length;i++){const a=shape[i-1],b=shape[i],len=hav(a,b),ux=(b[1]-a[1])*kx,uy=b[0]-a[0],f=Math.max(0,Math.min(1,(((lon-a[1])*kx)*ux+(lat-a[0])*uy)/(ux*ux+uy*uy||1))),s=d+len*f,e=Math.hypot((lon-a[1])*kx-ux*f,lat-a[0]-uy*f);if(Math.abs(s-nearKm)<=.3&&e<best[0])best=[e,s];d+=len;}
 return best[1];
}
