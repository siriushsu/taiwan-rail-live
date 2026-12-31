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

// 神木站整建後影片，門在谷側，山側恢復會車股。末端依圖徵與站棚長度估位。
// 入口第二支轉轍器在 2381222252 和 10218891945 之間，與折返分歧分開。
const shenmuSpur = [['shenmu-2',[[-86,0],[-76,1.7],[-67,2.9],[14.8,2.9]],'*']];
fork('main-3',5340.06,0,shenmuSpur);
fork('shenmu',0,1522.12,shenmuSpur);

// 沼平西南方 10607651057—10607651058。沼平線回程實走渡線，祝山線直行。
const zhaoping = [
  [776137491,[[-89,3.5],[-77.4,4.7],[-69.7,6.3],[-58.1,5.7],[-43,5.4],[34.2,5.7],[56.4,4.8],[64.3,4.3],[81.9,2.6],[97.8,0]],'','*'],
  [1137994870,[[-116.4,0],[-89,3.5]],'*','776137491'],
  [1137994871,[[-69.7,6.3],[-61.5,7.6],[-52.8,8.6],[-41.1,9.5],[-26.7,10.3],[23.2,10.5],[34,9.4],[44.7,7.4],[56.4,4.8]],'776137491','776137491']
];
add('zhaoping-a',1206.9,1,[
  [776137491,[[-2,5.57],[34.1,5.65],[56.3,4.86],[64,4.3],[81.7,2.6],[97.7,0]],'776137491','*'],
  [1137994871,[[-69.7,6.3],[-61.5,7.6],[-52.8,8.6],[-41.1,9.5],[-26.7,10.3],[23,10.5],[33.9,9.4],[44.6,7.4],[56.3,4.86]],'776137491','776137491']
]);
add('zhaoping-b',0,1,[
  [229516472,[[-97.7,0],[-81.9,2.6],[-64,4.3],[-56.4,4.86],[-34.2,5.65],[2,5.56]],'*','229543909'],
  [1137994871,[[-56.3,0],[-44.7,-2.1],[-34,-3.7],[-23.2,-4.9],[26.6,-5.2],[42.3,-4.4],[53.1,-3.2],[63.3,-1.9],[72.7,0]],'*','*']
]);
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
// 沼平站北端兩條延伸軌在 10607651053 同一點合流，再往祝山方向延伸。
// 嘉義 550543649 經 2181107954 至 7846946898。
// 祝山 229516472 經 2381045572 至 2381045567，彎入站棚。
const tails = {
  '360': [[12.141,193014.7706,2597595.0409],[65.541,192979.5668,2597554.8885]],
  '374': [[77.367,229154.2082,2602063.9815]],
  '375': [[26.503,228543.3236,2601238.3587],[48.686,228524.068,2601227.346],
          [70.35,228506.6783,2601214.4258],[95.215,228492.1476,2601194.248]],
  // 阿里山延伸至 2381221948，往機庫的後段在下方 yards 接續。
  '378': [[56.325,229984.1243,2600731.4762],[72.858,229970.0092,2600722.8688],
          [87.156,229956.7869,2600717.4273],[101.678,229942.994,2600712.8837],[115.309,229929.6122,2600710.2885]],
  '381': [[11.38,231925.383,2600777.427],[55.736,231940.589,2600735.759]]
};
function buildEnds(root,write) {
  let changed=0;
  for(const [line,dir,code,station] of [['main-1','a','360',0],['main-1','b','360',63205.49],
                                      ['main-1','a','374',63200.54],['main-1','b','374',0],
                                      ['main-2','a','374',0],['main-2','b','374',1322.47],
                                      ['main-2','a','375',1322.47],['main-2','b','375',0],
                                      ['main-3','a','375',0],['main-3','b','375',5340.11],
                                      ['shenmu','a','378',1522.12],['shenmu','b','378',0],
                                      ['zhaoping','a','378',0],['zhaoping','b','378',1212.73],
                                      ['zhushan','a','378',0],['zhushan','b','378',6063.87],
                                      ['zhushan','a','381',6066.38],['zhushan','b','381',0]]) {
    const id='afr-'+line+'-'+dir, f=root+'/ride/all/runtime/modules/curves/data/js/'+id+'.js';
    const src=fs.readFileSync(f,'utf8'), at=src.lastIndexOf('={')+1;
    assert(at>0 && src.endsWith(';\n'));
    const d=JSON.parse(src.slice(at,-2)), sign=station===0?-1:1;
    const end=sign===1?-1:0;
    const p=d.p.filter(q=>(q[3]-station)*sign<=0), base=p.at(end);
    assert.equal(base[3],station);
    const tail=tails[code].map(([m,x,y])=>[x,y,base[2],+(station+m*sign).toFixed(3),base[4]]);
    const [a,b]=[base,...tail].slice(-2), dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
    d.p=sign===1?p.concat(tail):tail.reverse().concat(p);
    d.ends[sign===1?1:0]=[dx,dy].map(v=>+(v/length*sign).toFixed(7));
    const result=src.slice(0,at)+JSON.stringify(d)+';\n';
    if(result!==src){changed++;if(write)fs.writeFileSync(f,result);}
  }
  for(const dir of ['a','b']){
    const f=root+'ride/all/runtime/modules/curves/data/js/afr-zhaoping-'+dir+'.js';
    const src=fs.readFileSync(f,'utf8'),at=src.lastIndexOf('={')+1,d=JSON.parse(src.slice(at,-2));
    const up=dir==='a',sign=up?1:-1,station=up?1206.9:0;
    const p=d.p.filter(q=>(q[3]-station)*sign<=0),base=p.at(up?-1:0);
    const extra=(up?[[60.1,231025.85,2601325.52]]:[[34.2,231021.63,2601299.34],[56.4,231028.93,2601320.30],[81.9,231037.39,2601344.23]])
      .concat([[97.8,231041.70,2601359.72],[143.7,231062.32,2601401.1]])
      .map(([s,x,y])=>[x,y,base[2],+(station+sign*s).toFixed(2),base[4]]);
    const [a,b]=extra.slice(-2),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    d.p=up?p.concat(extra):extra.reverse().concat(p);
    d.ends[up?1:0]=[dx,dy].map(v=>+(sign*v/len).toFixed(7));
    const out=src.slice(0,at)+JSON.stringify(d)+';\n';
    if(src!==out){changed++;if(write)fs.writeFileSync(f,out)}
  }
  return changed;
}

// 車包仍可向站外取樣地形。只在建立辦客股鋼軌、道床及枕木時用實際末端做最後一個斷面。
// 其餘鄰股與站場岔道仍以各自的圖徵為準。
function forestRailEnd(t,limits) {
  const left=limits[t.a.code], right=limits[t.b.code];
  if (!left && !right) return null;
  const point=s=>({s,...t.style.crossSection(s)});
  return [left&&point(-left),right&&point(t.length+right)];
}
function forestRailPair(pair,stop) {
  if(!stop)return pair;
  const [a,b]=pair,[start,end]=stop;
  if(start&&a.s<start.s)return b.s<=start.s?null:[start,b];
  if(end&&b.s>end.s)return a.s>=end.s?null:[a,end];
  return pair;
}

// 各條調車線不一定沿主線里程方向延伸。以同一站的 TWD97 基點與共節點建平面圖。
// 欄位為 way、兩端止衝擋位元（1 起、2 迄）、相對東北坐標、接既有股道的節點。
// 基點供座標差使用，不是列車停車標。© OpenStreetMap 貢獻者，ODbL。
export const yards={
  '361':[194284.035,2598398.4,[
    [321233588,2,[[-17.59,-15.78,'1061049327'],[-32.01,-25.43],[-87.57,-49.7],[-117.55,-62.8],[-131.41,-69.23],[-139.12,-74.47],[-144.76,-80.85],[-150.76,-89],[-154.83,-99.06],[-157.43,-108.32],[-157.96,-110.22],[-162.4,-125.94],[-165.16,-132.4],[-175.64,-148.36],[-188.08,-161.33],[-201.59,-177.28],[-218.89,-191.57],[-233.45,-201.23],[-329.61,-243.77],[-371.52,-263.41],[-386.61,-268.89],[-407.41,-274.4],[-421.52,-277.43],[-433.58,-279.65],[-446.82,-283.74],[-470.59,-293.76],[-563.83,-333.14]]],
    [321233589,0,[[-395.01,-217.95],[-402.64,-226.6],[-410.32,-234.28],[-419.33,-244.54],[-428.54,-255.03],[-435.2,-262.63],[-444.61,-273.4],[-459.39,-285.85],[-470.59,-293.76]]],
    [1061049328,2,[[-451.27,-296.16],[-443.86,-293.77],[-412.38,-280.5]]],
    [1061049329,2,[[-434.28,-285.45],[-451.27,-296.16],[-453.95,-297.68]]],
    [1061049330,2,[[-407.41,-274.4],[-434.28,-285.45],[-453.68,-293.44]]],
    [1061049331,2,[[-32.01,-25.43],[-75.82,-54.71]]],
    [1061049347,2,[[-41.77,-26.44,'1061049327'],[-158.88,-78.04],[-184.4,-90.03],[-352.95,-192.41],[-395.01,-217.95],[-510.24,-287.93],[-535.42,-305.86]]],
    [1061049351,2,[[-340.771,-181.19,'550543649'],[-351.653,-184.648],[-355.337,-186.462],[-362.713,-186.732],[-376.771,-190.189],[-392.625,-195.666],[-405.927,-201.828],[-451.264,-229.54]]],
    [1061049352,2,[[-355.337,-186.462],[-361.27,-188.665],[-370.579,-192.384],[-377.764,-196.155],[-382.712,-199.801],[-391.848,-206.312],[-402.338,-214.079]]],
    [1061049353,2,[[-377.764,-196.155],[-391.15,-202.56],[-403.189,-209.502]]],
    [1061049354,2,[[-361.27,-188.665],[-369.511,-190.893],[-386.922,-197.615],[-404.925,-206.705]]],
    [1061049348,0,[[-61.22,-28.06,'1061049350'],[-45.62,-20.34],[107.71,46.96,'1061049350']]],
    [1061049349,0,[[-49.55,-18.2,'1061049350'],[88.77,42.63,'1061049350']]],
    [1061049332,2,[[-158.88,-78.04],[-166.35,-83.7],[-179.42,-97.47],[-190.89,-108.94],[-197.7,-116.54],[-210.22,-127.26],[-224.77,-137.56]]],
    [1061049333,2,[[-190.89,-108.94],[-226.67,-132.37]]],
    [1061049334,2,[[-179.42,-97.47],[-229.88,-129.15]]],
    [1061049335,2,[[-419.33,-244.54],[-432.27,-253.29],[-526.54,-310.63],[-559.17,-324.3]]],
    [1061049336,2,[[-428.54,-255.03],[-501.22,-299.75]]],
    [1061049337,2,[[-402.64,-226.6],[-522.78,-300.52],[-530.89,-305.94],[-538.28,-310.63],[-548.6,-316.88]]],
    [1061049338,2,[[-410.32,-234.28],[-418.86,-240.68],[-493.22,-286.75],[-514.33,-298.41],[-526.63,-306.25]]],
    [1061049339,2,[[-435.2,-262.63],[-481.54,-293.63],[-488.27,-297.89],[-564.77,-330.36]]],
    [1061049340,2,[[-201.59,-177.28],[-210.42,-182.31],[-223.14,-188.23],[-265.87,-206.03]]],
    [1061049341,3,[[-237.72,-181.54],[-260.4,-193.68]]],
    [1061049342,3,[[-233.14,-175.22],[-261.93,-191.08]]],
    [1061049343,2,[[-171.81,-128.07],[-181.61,-134.85],[-193.62,-140.6]]],
    [1061049344,2,[[-157.43,-108.32],[-168.49,-123.33],[-171.81,-128.07],[-174.55,-131.96],[-183.48,-139.34],[-189.8,-142.86]]],
    [1061049345,0,[[-446.7,-278.54],[-402.12,-257.81],[-336.38,-228.89],[-287.62,-207.44],[-250.26,-191.8],[-227.74,-180.51],[-210.38,-168.87],[-190.04,-153.41],[-173.06,-137],[-163.96,-124.23],[-157.96,-110.22]]],
    [1061049346,2,[[-459.39,-285.85],[-446.7,-278.54],[-415.37,-254.53]]],
  ]],
  '363':[204415.33,2602566.275,[
    [1216098250,0,[[236.37,-1.72],[212.73,-0.84],[190.94,1.23],[174.01,3.81],[122.25,14.52],[106.49,17.72],[95.38,20.25],[82.1,22.07],[71.11,21.44],[59.92,19.19,'1061049417']]],
    [1216098252,0,[[118.46,78.04,'871803296'],[120.1,65.11],[123.64,52.53],[131.72,37.38],[143.38,22.08],[155.77,11.42],[174.01,3.81]]],
    [1587003599,0,[[236.37,-1.72],[248.38,-2.166]]],
    [1587003598,2,[[248.38,-2.166],[269.321,-2.939]]],
    [1216098253,2,[[190.94,1.23],[164.56,13.41],[150.62,25.69],[138.75,40.57],[130.84,56.04],[128.04,66.46]]],
    [1061049418,0,[[82.1,22.07],[62.22,17.05],[-70.95,-34.73],[-83.48,-35.94,'1061049417']]],
    [1061049419,0,[[106.49,17.72],[92.83,18.44],[80.17,18.41],[61.15,13.81],[-58.93,-33.37],[-70.95,-34.73]]],
    [1216098248,0,[[-58.93,-33.37],[-45.7,-32.16],[61.79,10.3],[81.21,14.48],[97.99,15.47],[122.25,14.52]]],
    [1216098249,0,[[-45.7,-32.16],[-30.26,-29.73],[81.21,14.48]]],
    [1216098247,2,[[25.77,13.56,'871803296'],[56.17,27],[88.62,46.69]]],
  ]],
  '370':[218800,2600200,[
    [444512749,2,[[67.525,86.452,'460846810'],[74.07,90.391],[86.751,103.565],[117.926,130.154]]],
    [444512750,2,[[74.07,90.391],[85.686,97.233],[121.699,127.489]]],
    [1055461798,2,[[-37.806,-12.56,'1549651571'],[-46.469,-28.278],[-49.504,-33.62],[-52.741,-38.065]]]
  ]],
  '372':[224800,2598800,[
    [1216098265,2,[[40.149,55.228,'1216098264'],[49.953,66.119],[64.897,73.214]]]
  ]],
  // 沼平西南方接水山線。過 4863304124 為步道，13260172360 也無止衝擋標誌。
  '379':[230800,2601100,[
    [776137491,0,[[155.285,97.852,'776137491'],[136.41,95.086],[118.21,93.316],[103.399,90.6],[91.507,86.983],[81.881,82.123],[72.12,75.624],[64.123,67.074],[58.055,57.636],[54.612,49.047],[51.894,39.782],[49.032,29.985],[44.926,21.541],[39.648,15.036],[24.6,2.642],[16.92,-5.034]]],
    [1445275772,0,[[51.894,39.782],[48.124,30.761],[44.584,25.251],[36.269,16.126]]]
  ]],
  '378':[229900,2600600,[
    [462911102,2,[[29.6122,110.2885],[15.238,106.333],[-5.705,93.449],[-21.144,80.292],[-32.394,68.214],[-40.613,54.893],[-53.199,29.506],[-55.319,25.234],[-57.992,19.922],[-106.88,-77.23]]],
    [1138466095,2,[[29.6122,110.2885],[15.603,104.704],[-4.727,91.975],[-19.349,78.695],[-29.2,66.77],[-36.008,54],[-51.807,16.846],[-59.671,1.442],[-101.246,-80.028]]],
    [1138466096,2,[[-55.319,25.234],[-56.563,19.212],[-57.92,12.314],[-103.9,-78.707]]],
    [1138466097,0,[[-57.92,12.314],[-59.671,1.442]]],
    [1138466098,2,[[-53.199,29.506],[-62.102,23.616],[-77.129,12.717],[-84.92,6.15],[-91.918,-2.744],[-100.262,-17.915],[-142.167,-101.201]]],
    [1138466099,2,[[-62.102,23.616],[-71.328,13.23],[-78.086,.482]]]
  ]],
  '376':[228572.48,2600682.665,[
    [1216098267,2,[[12.29,30.8,'1216098267'],[16.59,18.8],[20.51,11.67],[26.26,6.16],[34.73,2.18],[57.86,-2.94]]],
    [548361506,0,[[34.73,2.18],[26.18,2.73],[17.85,0.04],[10.21,-5.81],[0.66,-15.16,'548361502']]],
  ]]
};

function stationYards(t,style,graphs) {
  if(!t.at)return []; // 駕駛靜態資料重建只需要停車點。
  const [east,north]=t.position(0);
  const yards=[];
  const stations=[[t.a,0],[t.b,t.length]];
  // 祝山車不停沼平，水山線岔道仍須在通過時出現。
  if(t.id.startsWith('afr-zhushan-')&&t.style.forestRails?.some(([way])=>way===776137491)){
    stations.push([{code:'379'},(t.id.endsWith('-a')?1206.9:4857)-t.a.s]);
  }
  for(const [stop,s]of stations) {
    const graph=graphs[stop.code];
    if(!graph)continue;
    const [E,N,edges]=graph,shared=new Map();
    const cells=[];
    // 用離節點最近的路基取標高，直角轉向的軌道仍依原平面走，不把它壓扁到本線上。
    const length=stop.code==='361'?720:250;
    for(let m=2*Math.round((s-length)/2);m<=s+250;m+=2){
      const a=style.crossSection(m);
      cells.push({...a,s:m});
    }
    if(stop.code==='361' && t.id.endsWith('-b')) {
      for(let m=cells.at(-1).s+2;m<=s+length;m+=2)cells.push({...style.crossSection(m),s:m});
    }
    const locate=([u,v,way])=>{
      const key=u+','+v;
      if(shared.has(key))return shared.get(key);
      let x=E+u-east,z=north-N-v;
      let best=Infinity,point;
      for(const q of cells){
        const d=(q.x-x)**2+(q.z-z)**2;
        if(d<best){best=d;point=q}
      }
      // 將兩端接到既有平滑軌道實際畫出的斷面。
      if(way) {
        let near=Infinity;
        for(const q of cells){
          if(Math.abs(q.s-point.s)>20)continue;
          const other=style.at(q.s).way===way?q:style.neighbors(q.s,q).find(n=>n.type.way===way);
          if(!other)continue;
          const d=(other.x-x)**2+(other.z-z)**2;
          if(d<near){near=d;point={...other,s:q.s}}
        }
        if(way==='776137491'&&t.id.startsWith('afr-zhushan-')){
          const grid=style.forestRails.find(([id])=>id===776137491)[1];
          const [m,d]=grid.at(t.id.endsWith('-a')?0:-1),a=style.crossSection(m);
          x=a.x+a.cs*d;z=a.z-a.sn*d;point={s:m,y:a.y};
        }else if(near<(way==='1549651571'?16:9)){
          // 奮起湖庫線在進、出站車包的平滑接點最多差 3.07 m。
          x=point.x;z=point.z;
        }
      }
      // 庫線與正線共用 2381221948，連同曲線平滑後的橫移也要相符。
      if(stop.code==='378'&&u===29.6122&&v===110.2885){
        const m=s+(s===0?-1:1)*115.309,a=style.crossSection(m);
        x=a.x;z=a.z;point={s:m,y:a.y};
      }
      const out={x,z,y:point.y,s:point.s};
      shared.set(key,out);
      return out;
    };
    for(const [way,ends,nodes]of edges){
      const path=[],p=nodes.map(locate);
      for(let j=1;j<p.length;j++){
        const a=p[j-1],b=p[j],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2);
        for(let k=j===1?0:1;k<=steps;k++){
          const at=key=>a[key]+(b[key]-a[key])*k/steps;
          path.push({x:at('x'),z:at('z'),y:at('y'),s:Math.max(-160,Math.min(2*Math.round(t.length/2)+160,2*Math.round(at('s')/2)))});
        }
      }
      for(let i=0;i<path.length;i++){
        const a=path[i-1]||path[i],b=path[i+1]||path[i],l=Math.hypot(a.x-b.x,a.z-b.z);
        path[i].cs=(a.z-b.z)/l;
        path[i].sn=(a.x-b.x)/l;
      }
      yards.push({way,path,firstStop:!!(ends&1),lastStop:!!(ends&2)});
    }
  }
  return yards;
}

function yardSections(paths,sections) {
  const out=new Map();
  for(const {path}of paths){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      if(a.s<sections[0].s||a.s>=sections.at(-1).s)continue;
      if(!out.has(a.s))out.set(a.s,[]);
      out.get(a.s).push([a,b]);
    }
  }
  return out;
}

// 二萬平 809152960 只有一座辦客木台，在中股 746106063 東側。兩個外股
// 分別通往三角線和觀景台。保留兩側會車軌，兩方向客運在同一地點停車。
// 控制點由 TWD97 平面位置量至共同道岔。里程沿上山方向，套回下山既有站距。
function erwanping(root,write) {
  let changed=0;
  function set(file,body) {
    if(fs.readFileSync(file,'utf8')===body)return;
    changed++;
    if(write)fs.writeFileSync(file,body);
  }
  const round=v=>+v.toFixed(4);
  const core=[[2431.95,228582.93,2600731.59],[2447.33,228581.49,2600716.10],
    [2459.65,228579.34,2600703.91],[2502.56,228565.47,2600662.70],[2553.29,228547.11,2600615.63]];
  const interp=(points,s,i=0)=>{
    while(i<points.length-2&&points[i+1][0]<s)i++;
    const [u,x,y]=points[i], [v,X,Y]=points[i+1], k=(s-u)/(v-u);
    return [x+(X-x)*k,y+(Y-y)*k];
  };
  const runtime=root+'ride/all/runtime/',file=runtime+'catalog.js';
  set(file,fs.readFileSync(file,'utf8').replace('"code":"376","s":2462.5,','"code":"376","s":2502.56,'));
  const routes=fs.readFileSync(file,'utf8');
  const updated=routes
   .replace(/("code":"377","s":)(0|5340\.06|1522\.12)(?=[,}])/g,(_,prefix,s)=>prefix+(s==='0'?29.2:+(+s-29.2).toFixed(2)));
  set(file,updated);
  const pack=fs.readFileSync(root+'ride/all/routes.js','utf8').match(/"afr-main-3-a":\{"pack":"(\w+)"/)[1];
  const heights=Object.fromEntries([...fs.readFileSync(root+'ride/all/packs/'+pack+'.js','utf8').matchAll(/"(afr-main-3-[ab])":(\[[0-9,]+\])/g)].map(([,id,h])=>[id,JSON.parse(h)]));
  for(const up of [true,false]){
    const id='afr-main-3-'+(up?'a':'b');
    function asset(dir) {
      const f=runtime+dir+'/'+id+'.js',src=fs.readFileSync(f,'utf8'),pos=src.lastIndexOf('=')+1;
      const obj=JSON.parse(src.slice(pos,-2));
      return {obj,save:()=>set(f,src.slice(0,pos)+JSON.stringify(obj)+';\n')};
    }
    const line=asset('lines'),curve=asset('modules/curves/data/js'),physical=asset('physical');
    const raw=line.obj,d=curve.obj,{types,runs,parallel}=physical.obj;
    const [lo,hi]=up?[2415.24,2590.29]:[2749.77,2924.87];
    if(parallel.length===2 && runs.filter(r=>types[r[2]].way==='746106063').length===2){
      // 上下山原始測線全長相差 5 cm，站外接點各自沿用本方向的里程。
      if(!up&&parallel[1].at(-1)[3]===2924.82){
        parallel[1].at(-1)[3]=d.parallel[1].at(-1)[3]=hi;
        physical.save();curve.save();
      }
      continue;
    }
    const prior=raw.map(([x,y,z,s])=>[s,x,y,z]);
    const typeslot=way=>{const i=types.findIndex(o=>+o.way===way);assert(i>=0);return i};
    const toUp=m=>up?m:5340.06-m;
    const points=prior.filter(p=>toUp(p[0])<2431.94||toUp(p[0])>2553.30).map(([m,x,y])=>[toUp(m),x,y]);
    points.push(...core);
    points.sort((a,b)=>a[0]-b[0]);
    // 兩端銜接原車包已平滑的曲線，避免在轉轍處橫移突跳。
    for(const rows of [d.p,d.c,raw]) for(const q of rows){
      const s=toUp(q[3]),w=Math.min(1,(s-2415.3)/16,(2571-s)/17);
      if(w<=0)continue;
      const next=interp(points,s);
      if(rows!==raw)for(let i=1;i<=5;i++){
        const a=interp(points,s-i),b=interp(points,s+i);
        for(const k of [0,1])next[k]+=(a[k]+b[k]-2*interp(points,s)[k])*(6-i)/36;
      }
      for(const k of [0,1])q[k]=round(q[k]*(1-w)+next[k]*w);
    }
    // 原兩個外股均保留，沿上山方向以右為正。五個分岔點共用相同斷面。
    const east=[[2431.95,0],[2450.17,-3.65],[2463,-4.95],[2497.84,-5.78],[2505,-5.88],[2547,-6.5],[2564,-5.1],[2579,-3.4],[2590.29,0]];
    const west=[[2415.24,0],[2431.95,2.8],[2445,4.2],[2460,4.55],[2502.56,4.67],[2541,3.5],[2553.29,0]];
    const axis=d.p.map(([x,y,z,s])=>[s,x,y,z]);
    const height=(p,s)=>interp(p.map(q=>[q[0],q[3],0]),s)[0];
    for(const [i,offset]of [east,west].entries()){
      const L=offset[0][0],R=offset.at(-1)[0],n=Math.ceil((R-L)/1.8);
      const rows=Array.from({length:n+1},(_,idx)=>{
        const u=L+(R-L)*(up?idx:n-idx)/n, m=!up&&i===1&&idx===n?hi:round(toUp(u));
        const [x,y]=interp(axis,m),[a,b]=interp(axis,m-2),[c,e]=interp(axis,m+2);
        const dx=c-a,dy=e-b,z=interp(offset,u)[0]*(up?1:-1)/Math.hypot(dx,dy);
        const way=typeslot(i?809152958:u<2450.17?1216098267:548361502);
        return [round(x+dy*z),round(y-dx*z),round(height(axis,m)),m,way];
      });
      parallel[i]=rows.map(([x,y,,m,k])=>[x,y,round(height(prior,m)),m,k]);
      d.parallelSource[i]=rows.length;
      d.parallel[i]=rows;
    }
    const i=runs.findIndex(r=>r[0]===lo), j=runs.findIndex(r=>r[1]===hi);
    assert(i>=0&&j>=i);
    runs.splice(i,j-i+1,[lo,hi,typeslot(746106063),0]);
    const group=runs.filter(r=>types[r[2]].way==='746106063');
    assert.equal(group.length,2);
    // 保留站外單線與站內多股的界線。以站內股型做重建完成判斷。
    d.source={n:raw.length,sum:raw.reduce((v,[x,y,,s],i)=>v+(x+y+heights[id][i]*.01+s),0)};
    physical.save();curve.save();line.save();
  }
  return changed;
}

export function install(src) {
  for(const [dir,side]of [['a',-1],['b',1]]) {
    const key='"afr-main-3-'+dir+'":[{name:', i=src.indexOf(key);
    if(i<0)continue;
    const end=src.indexOf(']',i),part=src.slice(i,end);
    const spec='code:"376",en:"Erwanping",side:'+side+',h:.35,d:1.11,w:2.4,back:35,front:35,layout:"island"';
    src=src.slice(0,i)+part.replace(/code:"376",en:"Erwanping"[^}]*/,spec)+src.slice(end);
  }

  // 神木兩向共用谷側月台。進站左開、離站右開。
  for(const line of ['main-3-a','main-3-b','shenmu-a','shenmu-b']){
    const marker='"afr-'+line+'":[{name:',i=src.indexOf(marker);
    if(i<0)continue;
    const end=src.indexOf(']',i),part=src.slice(i,end);
    const side=['main-3-a','shenmu-b'].includes(line)?-1:1;
    const spec='code:"377",en:"Shenmu",side:'+side+',h:.52,d:1.18,w:3,back:37,front:37,layout:"side"';
    src=src.slice(0,i)+part.replace(/code:"377",en:"Shenmu"[^}]*/,spec)+src.slice(end);
  }
  if (src.includes('"afr-zhaoping-b":[{name:')) {
    const marker='let F=6635827,B=6517378,k=15038001,E=2702147;';
    assert(src.includes(marker));
    src=src.replace(/\/\*afr-deck\*\/[\s\S]*?\/\*afr-deck-end\*\//,'');
    // 沼平東側木棧道的寬度受第三股限制，回程車窗另一側還要看得到站房月台。
    src=src.replace(/("afr-zhaoping-b":\[\{name:[^}]+?code:"379",en:"Zhaoping",side:-1,h:\.35,d:1\.1,w:)[\d.]+/,(_,tag)=>tag+'1.55');
    src=src.replace(marker,marker+`/*afr-deck*/
if(d.code==="379"){
  D.extraPlatforms=1;
  const up=t.id.endsWith("-a");
  for(let j=-37;j<37;j++) {
    const m=e.s+j+.5,sec=t.style.crossSection(m);
    const adj=t.style.neighbors(m,sec)[0];
    const x=adj?.delta??(5.57-.006*Math.abs(j));
    const width=up?1.55:3, start=x+1.18;
    const slope=Math.atan2(t.at(m+.5).y-t.at(m-.5).y,1);
    const box=(u,y,w,h,c)=>L(P,m,u*e.side,y,w,h,1.07,c,0,0,slope);
    box(start+width/2,-.29,width,.5,0x857b69);
    box(start+width/2,-.035,width,.07,0xbda987);
    box(start+.19,.005,.08,.01,0xe4bd59);
  }
}/*afr-deck-end*/`);
  }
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
  const limits=JSON.stringify(Object.fromEntries(Object.entries({...tails,'377':[[44]]}).map(([code,rows])=>[code,rows.at(-1)[0]])));
  const patch = tag + '\n' + yardSections + '\nconst yardPairs=yardSections(t.style.forestYards,e1);' + '\n' + forestRailEnd + '\n' + forestRailPair + '\nconst railEnd=forestRailEnd(t,'+limits+');\n' + forestLinks + '\n' + drawForestLinks + '\nconst forestExtra=forestLinks(t,e1,'+existing+');\n' + stop;
  const marker='b.crossSection=';
  assert.equal(src.split(marker).length,2);
  const init='/*afr-yard*/b.forestRails=('+forestGrid+')(n,'+JSON.stringify(table).replace('{','{ ')+'),/*afr-yard-end*/';
  const graph=Object.fromEntries(Object.entries(yards).filter(([code])=>code==='378'||code==='379'?Object.keys(table).some(k=>/^afr-(shenmu|zhaoping|zhushan)-/.test(k)):table['afr-main-'+(code==='376'?'3':'1')+'-a']));
  const yard='/*afr-map*/Object.defineProperty(b,"forestYards",{get(){return this.yardCache??=('+stationYards+')(n,b,'+JSON.stringify(graph)+')}}),/*afr-map-end*/';
  const invoke='/*afr-draw*/for(const pair of yardPairs.get('+call.slice(3,5)+'[0].s)||[])n1(pair,0,r.at(Y),0,true,null,0,0);/*afr-draw-end*/';
  return (src.slice(0,target)+patch+src.slice(target))
    .replace(/\/\*afr-map\*\/[\s\S]*?\/\*afr-map-end\*\//,'')
    .replace(/\/\*afr-draw\*\/[\s\S]*?\/\*afr-draw-end\*\//,'')
    .replace('b.boreOffset=',()=>yard+'b.boreOffset=')
    .replace(bound(call),()=>bound(call)+invoke)
    .replace(marker,()=>init+marker);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const write=process.argv.includes('--write'),root=fileURLToPath(new URL('../',import.meta.url));
  const {changed,total}=repack(root,[['ride/all/packs',/^afr-/]],install,write);
  console.log(changed,'個林鐵車包'+(write?'已更新':'待更新')+'，共',total,'包');
  const ends=buildEnds(root,write)+erwanping(root,write);
  console.log(ends,'個林鐵端點'+(write?'已更新':'待更新'));
  if(!write&&(changed||ends))process.exitCode=1;
}
