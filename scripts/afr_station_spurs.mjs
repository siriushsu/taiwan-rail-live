// node scripts/afr_station_spurs.mjs [--write]
// © OpenStreetMap contributors，ODbL。站端分岔、留置線與鄰線的接點見 docs/rail-second-afr.md。
// 點列為原始股道投影到行車軌跡的里程與右向橫距（公尺），兩端按場景 2 m 格位取整。
// 符號 * 表本車，@ 為車包舊站場股，其餘為 way 編號。未標示的遠端留在場景之外或為盡頭。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {repack} from './patch_ride_third_rail.mjs';

export const branches = {};
function add(id, origin, dir, rows) {
  const out = branches['afr-'+id] ??= [];
  for (const [way, points, first = '', last = ''] of rows) {
    const p = points.map(([s,x]) => [+(origin + dir*s).toFixed(2),dir*x]);
    if (dir < 0) p.reverse();
    assert(p.every(([s],i) => !i || s>p[i-1][0]));
    out.push([way,p,...(dir<0?[last,first]:[first,last])]);
  }
}

// 竹崎 11267644532—11267644533 連兩條站內股，非往河側的三角線。
add('main-1-a',14094.69,1,[[1216098251,[[28,3.5],[49.5,4.9]],'@1061049420','1061049417']]);
add('main-1-b',49113,1,[[1216098251,[[-48.9,0],[-28,3.2]],'*','@1061049420']]);

const zhangnaoliao = [
  [1216098256,[[-124.9,-26.1],[-103.8,-16.6],[-97.6,-15],[-35.6,-10.9],[-9.6,-10.7],[6.5,-8.1],[21.2,-7.8],[49.7,-2.9],[69,0]],'','*'],
  [1216098257,[[-97.6,-15],[-76.6,-16.3],[-34.2,-15.8],[-9,-14.1],[7.4,-11.5],[21.2,-7.8]],'1216098256','1216098256'],
  [1216098258,[[-13.7,-7.4],[-2.5,-6.6],[6.5,-8.1]],'','1216098256'],
  [1216098260,[[82.8,0],[92.5,2.4],[107.5,4.1],[126,6.9],[134.6,7.6]],'*']
];
add('main-1-a',23061.06,1,zhangnaoliao);
add('main-1-b',40146.44,-1,zhangnaoliao);

// 奮起湖三條留置線原先只畫月台長度的平行直段，按兩條辦客股各自重投影。
add('main-1-a',45724.76,1,[
  [444296753,[[-167.8,-5],[-141,-3.3],[-104.9,-3.1],[-59,-3],[-25.8,-3.2],[0,-3.3],[26.4,-3.5],[39,-2.6],[53.2,0]],'','*'],
  [444296755,[[-168,-8.5],[-141,-6.1],[-87.6,-9.7],[-59.7,-10.4],[-22.9,-11.4],[25.9,-6.3],[30.8,-4.8],[39,-2.6]],'','444296753'],
  [1055461800,[[-82.4,-5.9],[-25.2,-6.2],[-1.3,-6.3],[30.8,-4.8]],'1055461799','444296755'],
  [1055461799,[[-104.9,-3.1],[-82.4,-5.9],[-59.7,-10.4]],'444296753','444296755']
]);
add('main-1-b',17477.22,1,[
  [444296753,[[-54.8,1.8],[-41.4,7.1],[-27.5,9.4],[0,9.6],[39.4,9.3],[70.3,8.8],[105.3,4.2],[140.6,3.3],[167.5,5]],'1549651571'],
  [444296755,[[-41.4,7.1],[-32,10.6],[-27.1,12.2],[22.2,17.6],[59,16.4],[89.9,14.2],[140.6,6.1],[167.7,8.5]],'444296753'],
  [1055461800,[[-32,10.6],[.5,12.7],[24.5,12.4],[49.2,12.1],[84,11.6]],'444296755','1055461799'],
  [1055461799,[[59,16.4],[84,11.6],[105.3,4.2]],'444296755','444296753']
]);

// 分道與神木的兩個站間共用一段折返軌。以進站視角分別量出離站線、另一側進站線。
// 不把兩支首尾連成穿越路線。遠離本線後僅保留站場內可見的一段。
function fork(id, start, end, rows) {
  add(id+'-a',start,start===0?-1:1,rows);
  add(id+'-b',end,end===0?-1:1,rows);
}
const tail = [789792696,[[-14.8,0],[0,3.1],[34,3.7],[75.4,3.2]],'*'];
fork('main-1',63200.54,0,[
  [789792697,[[-181.2,28.8],[-163.6,16.6],[-134.2,13.8],[-98.8,16.7],[-77.1,10.3],[-57.8,5.3],[-42.3,4.1],[-26.7,0]],'','*'],tail
]);
fork('main-2',0,1322.47,[
  [1216098278,[[-166.6,-22.4],[-146.2,-14.1],[-120,-15.6],[-99.4,-17.2],[-79.3,-10.5],[-57.8,-5.1],[-26.7,0]],'','*'],tail
]);
fork('main-2',1322.47,0,[[809152961,[[-103.2,-26.6],[-54.4,-6.2],[-36.5,0]],'','*']]);
fork('main-3',0,5340.11,[[789792697,[[-110.7,29.7],[-90.4,16.3],[-71.1,11],[-36.5,0]],'','*']]);
fork('main-3',5340.06,0,[[573029765,[[-237.2,31.9],[-214.1,19.5],[-199.2,12.2],[-177.9,10.5],[-151.4,11.5],[-133.5,11],[-122.3,6.4],[-102.9,0]],'','*']]);
fork('shenmu',0,1522.12,[[871803298,[[-214.8,-30.6],[-204.6,-18.1],[-147.5,-11.6],[-141.6,-12.2],[-133.2,-11.1],[-116.4,-4.8],[-102.9,0]],'','*']]);

// 二萬平兩條既有站線中間的第三股。兩個方向本車所在股不同。
add('main-3-a',2462.50,1,[[746106063,[[-30.6,0],[-15.3,3],[-2.4,4.7],[42.5,5.8],[93,6.3]],'*','746106063']]);
add('main-3-b',2837.50,1,[[746106063,[[-50.7,0],[0,4.6],[43.1,4.2],[55.5,3.4],[70.8,2]],'*','1216098267']]);

// 沼平西南方 10607651057—10607651058。沼平線回程實走渡線，祝山線直行。
const zhaoping = [
  [776137491,[[-211.8,20.7],[-205.6,13.3],[-200.8,7.8],[-191,4.7],[-178.9,4.5],[-141.8,5.4],[-125.3,5.6],[-107.1,4.8],[-89,3.5],[-77.4,4.7],[-69.7,6.3],[-58.1,5.7],[-43,5.4],[34.2,5.7],[56.4,4.8],[64.3,4.3],[81.9,2.6],[97.8,0]],'','*'],
  [1137994870,[[-116.4,0],[-89,3.5]],'*','776137491'],
  [1137994871,[[-69.7,6.3],[-61.5,7.6],[-52.8,8.6],[-41.1,9.5],[-26.7,10.3],[23.2,10.5],[34,9.4],[44.7,7.4],[56.4,4.8]],'776137491','776137491']
];
add('zhushan-a',1206.9,1,zhaoping);
add('zhushan-b',4857,-1,zhaoping);

// 祝山進站左側是新月台，四條調車股在右側逐股分岔，終點均為盡頭。
// https://www.youtube.com/watch?v=l-O9hsnrcAY&t=1704s
// 站中心以後由 buildEnds 補上辦客軌，四條側線按沿曲線的長度與垂距換算。
const zhushan = [
  [1227470394,[[-70.6,0],[-60,2.1],[-10.7,2.2],[0,2.5],[55.2,2.44]],'*'],
  [1227470395,[[-60,2.1],[-53.5,3.6],[-10.8,5.2],[0,5.5],[55.2,5.01]],'1227470394'],
  [1227470396,[[-53.5,3.6],[-48.1,5.5],[-9.9,8.4],[0,8.8],[48.2,8.11]],'1227470395'],
  [1227470397,[[-48.1,5.5],[-39,8.3],[-17.1,11.4],[0,12.1],[47.7,11.23]],'1227470396']
];
add('zhushan-a',6066.38,1,zhushan);
add('zhushan-b',0,-1,zhushan);

// 阿里山第 1 股為三條客運線共用。運安會 664 次事實報告圖 1.13-2 的七股排列
// 與 OSM 共節點一致。場景在站心外沿切線延伸，庫端以第 1 股作基準重算橫距。
const alishan = [
  [1138466090,[[-102,0],[-88,1.4],[-74,2.3],[-58,2.6],[59.4,3.5]],'*','1138466089'],
  [1138466089,[[-74,2.3],[-62.1,5.1],[-51.9,6.5],[46.2,6.4],[52.9,5.6],[59.4,3.5],[68.8,0]],'1138466090','*'],
  [1138466091,[[-51.9,6.5],[-45.3,8.8],[-37.7,10.2],[65,10.9],[75.2,9.8],[83.6,6.1]],'1138466089'],
  [1138466092,[[-62.1,5.1],[-51.5,9.4],[-42.9,12.9],[-35.5,14.3],[63.7,14.3],[67.9,13.4],[72.2,11.9],[75.2,9.8]],'1138466089','1138466091'],
  [1138466093,[[-51.5,9.4],[-43.4,14.9],[-36.6,17.1],[-30.3,17.7],[59.7,17.8],[63.5,16.9],[68.1,14.9],[72.2,11.9]],'1138466092','1138466092'],
  [1138466094,[[-43.4,14.9],[-36.5,19.1],[-30.5,20.9],[44.5,21.7],[55.1,21.9],[62.9,19.5],[68.1,14.9]],'1138466093','1138466093']
];
for(const [id,length] of [['zhushan',6063.87],['zhaoping',1212.73],['shenmu',1522.12]]) {
  const main=id==='shenmu';
  const other=main?[229543909,[[82.7,0],[96.9,7.2],[118.7,22.6]],'*']
                  :[229543911,[[82.7,0],[91.7,-4.5],[97.4,-7.4],[110.9,-16.6],[131,-26.8]],'*'];
  add(id+'-a',main?length:0,main?-1:1,[...alishan,other]);
  add(id+'-b',main?0:length,main?1:-1,[...alishan,other]);
}

// 每條鋼軌端點都接到同一個 2 m 斷面，既有鄰軌按實際顯示位置收束。
function forestGrid(trip, links) {
  // 鋼軌與山坡建立先後不定。先按本次站間的起點產生同一組 2 m 斷面。
  const rows=[];
  for(const [way,points,start,end] of links[trip.id]||[]) {
    const grid=points.map(([s,x])=>[2*Math.round((s-trip.a.s)/2),x]);
    if(grid.at(-1)[0]>=-250 && grid[0][0]<=trip.length+250)rows.push([way,grid,start,end]);
  }
  return rows.length?rows:null;
}
function forestLinks(trip, sections, old) {
  const rows = trip.style.forestRails;
  if (!rows) return null;
  const byS = new Map();
  for (const [way,grid,start,end] of rows) {
    const lo = grid[0][0], hi = grid.at(-1)[0];
    if (hi < sections[0].s || lo > sections.at(-1).s) continue;
    let j = 1;
    for (const a of sections) {
      const s = a.s;
      if (s < lo || s > hi) continue;
      while (s > grid[j][0]) j++;
      const [u,x] = grid[j-1], [v,y] = grid[j], d = x + (y-x)*(s-u)/(v-u);
      const target = s === lo ? start : s === hi ? end : '';
      let q;
      if (target === '*') q = a;
      else if (target.startsWith('@')) q = old?.get(s)?.find(o => o.way === target.slice(1))?.q;
      else if (target) q = a.next.find(n => n.type.way === target);
      if (!q) q = {s,x:a.x+a.cs*d,y:a.y,z:a.z-a.sn*d,cs:a.cs,sn:a.sn,delta:d};
      if (!byS.has(s)) byS.set(s,[]);
      byS.get(s).push({way,q,d});
    }
  }
  return byS.size ? byS : null;
}

function drawForestLinks(rows, section, draw, kind, type) {
  const a = rows.get(section[0].s), b = rows.get(section[1].s);
  if (!a || !b) return;
  for (const {way,q,d} of a) {
    const to = b.find(o => o.way === way);
    if (!to) continue;
    const side = Math.sign(d || to.d);
    draw([q,to.q],kind,type,-side,true,null,-side,side);
  }
}

// 站心之外還有辦客股，車頭、車尾與月台也用同一條曲線。只延伸 curve90.p 的
// 取樣控制點，不改時刻表路線、站距或停車目標。端點按 TWD97 二度分帶座標。
// 嘉義 550543649 經 2181107954 至 7846946898。
// 祝山 229516472 經 2381045572 至 2381045567，彎入站棚。
const tails = {
  '360': [[12.141,193014.7706,2597595.0409],[65.541,192979.5668,2597554.8885]],
  '381': [[11.38,231925.383,2600777.427],[55.736,231940.589,2600735.759]]
};
function buildEnds(root,write) {
  let changed=0;
  for(const [line,dir,code,station] of [['main-1','a','360',0],['main-1','b','360',63205.49],
                                      ['zhushan','a','381',6066.38],['zhushan','b','381',0]]) {
    const id='afr-'+line+'-'+dir, f=root+'/ride/all/runtime/modules/curves/data/js/'+id+'.js';
    const src=fs.readFileSync(f,'utf8'), at=src.lastIndexOf('={')+1;
    assert(at>0 && src.endsWith(';\n'));
    const d=JSON.parse(src.slice(at,-2)), sign=station===0?-1:1;
    const end=sign===1?-1:0;
    const p=d.p.filter(q=>(q[3]-station)*sign<=0), base=p.at(end);
    assert.equal(base[3],station);
    const tail=tails[code].map(([m,x,y])=>[x,y,base[2],+(station+m*sign).toFixed(3),base[4]]);
    const [a,b]=tail, dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
    d.p=sign===1?p.concat(tail):tail.reverse().concat(p);
    d.ends[sign===1?1:0]=[dx,dy].map(v=>+(v/length*sign).toFixed(7));
    const result=src.slice(0,at)+JSON.stringify(d)+';\n';
    if(result!==src){changed++;if(write)fs.writeFileSync(f,result);}
  }
  return changed;
}

// 車包仍可向站外取樣地形。只在建立辦客股鋼軌、道床及枕木時用實際末端做最後一個斷面。
// 其餘鄰股與站場岔道仍以各自的圖徵為準。
function forestRailEnd(t,limits) {
  const left=limits[t.a.code], right=limits[t.b.code];
  if (!left && !right) return null;
  const s=left?-left:t.length+right;
  return {s,first:!!left,tip:{s,...t.style.crossSection(s)}};
}
function forestRailPair(pair,stop) {
  if (!stop) return pair;
  const [a,b]=pair, {s,first,tip}=stop;
  if (first) return a.s>=s?pair:b.s<=s?null:[tip,b];
  return b.s<=s?pair:a.s>=s?null:[a,tip];
}

export function install(src) {
  // 只改靠月台的固定本車股，不把相鄰留置線當作辦客股。
  for (const [dir,side] of [['a',-1],['b',1]]) {
    const at=src.indexOf('"afr-zhushan-'+dir+'":[{name:');
    if(at<0)continue;
    const end=src.indexOf(']',at), text=src.slice(at,end);
    const key=/(code:"381",en:"Zhushan",side:)-?1,/;
    assert(key.test(text));
    src=src.slice(0,at)+text.replace(key,(_,prefix)=>prefix+side+',')+src.slice(end);
  }
  // 梨園寮已有含道岔的 physical，移除舊版手畫的同一股，避免出現兩條鄰軌。
  src = src.replace(/const spurs1221=(\{[^\n]+?\})\[/, (_,raw) => {
    const rows = JSON.parse(raw);
    for(const k of Object.keys(rows)) {
      rows[k] = rows[k].filter(([id]) => id !== '813657042');
      if (!rows[k].length) delete rows[k];
    }
    return 'const spurs1221=' + JSON.stringify(rows) + '[';
  });
  src=src.replace(/\/\*afr-yard\*\/[\s\S]*?\/\*afr-yard-end\*\//,'');
  const either = ['n1(f1,A1,r.at(Y),r.thirdSide(Y),!1,h1,t1,r1);','n1(u1,h1,r.at(Y),r.thirdSide(Y),!1,p1,$,r1);'];
  const bound = call => {
    const section=call.slice(3,5);
    return 'const mainPair=forestRailPair('+section+',railEnd);if(mainPair)'+call.replace('n1('+section+',','n1(mainPair,');
  };
  for(const c of either)src=src.replace(bound(c),c);
  const [call] = either.filter(x=>src.includes(x));
  assert(call && src.split(call).length===2);
  const idx = src.lastIndexOf('function n1(',src.indexOf(call));
  assert(idx>0);
  const tag = '/*afr-links*/', stop = '/*afr-end*/';
  if(src.includes(tag)) src = src.slice(0,src.indexOf(tag)) + src.slice(src.indexOf(stop)+stop.length);
  else {
    const [section,kind] = call.slice(3).split(',');
    src = src.replace(call,call+'if(forestExtra)drawForestLinks(forestExtra,'+section+',n1,'+kind+',r.at(Y));');
  }
  const target = src.lastIndexOf('function n1(',src.indexOf(call));
  assert(target>0);
  src=src.replace(call,bound(call));
  const existing = src.includes('const spurs1221=') ? 'branches1221' : 'null';
  const table = Object.fromEntries(Object.entries(branches).filter(([k])=>src.includes('"'+k+'"')));
  const limits=JSON.stringify(Object.fromEntries(Object.entries(tails).map(([code,rows])=>[code,rows.at(-1)[0]])));
  const patch = tag + '\n' + forestRailEnd + '\n' + forestRailPair + '\nconst railEnd=forestRailEnd(t,'+limits+');\n' + forestLinks + '\n' + drawForestLinks + '\nconst forestExtra=forestLinks(t,e1,'+existing+');\n' + stop;
  const marker='b.crossSection=';
  assert.equal(src.split(marker).length,2);
  const init='/*afr-yard*/b.forestRails=('+forestGrid+')(n,'+JSON.stringify(table).replace('{','{ ')+'),/*afr-yard-end*/';
  return (src.slice(0,target)+patch+src.slice(target)).replace(marker,()=>init+marker);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const write=process.argv.includes('--write'),root=fileURLToPath(new URL('../',import.meta.url));
  const {changed,total}=repack(root,[['ride/all/packs',/^afr-/]],install,write);
  console.log(changed,'個林鐵車包'+(write?'已更新':'待更新')+'，共',total,'包');
  const ends=buildEnds(root,write);
  console.log(ends,'個林鐵端點'+(write?'已更新':'待更新'));
  if(!write&&(changed||ends))process.exitCode=1;
}
