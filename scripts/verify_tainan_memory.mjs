// 台南地面鐵道重播的驗收（ship_web 會跑）。判準與門檻讀 scripts/tainan_memory_config.mjs；沒帶 --date 時是 2026-09-12，判準與輸出照舊。
// 用法：node scripts/verify_tainan_memory.mjs [--date YYYY-MM-DD] [--data-only] [--dir <目錄>]
//   --data-only  只驗資料：snapshot、uncertainty、source-*.json 與編組規則。不驗這個目錄的封存雜湊、網格檔、頁面程式與主站入口、
//                街廓與鐵路幾何（那些要等封存與頁面整合）。已封存的其他日期照樣驗雜湊。
//   --dir        改驗另一個目錄（突變測試用的副本）；判準仍照 --date 的設定。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {configFor,dateFromArgv,knownDates,generationConfigSha256} from './tainan_memory_config.mjs';
const cfg=configFor(dateFromArgv()),V=cfg.verify,DATA_ONLY=process.argv.includes('--data-only'),dirAt=process.argv.indexOf('--dir');
if(dirAt>0&&!process.argv[dirAt+1])throw Error('--dir 要接目錄');
const dir=dirAt>0?path.resolve(process.argv[dirAt+1]):cfg.outDir,read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const {makePath,distanceM,formationPoses}=await import(pathToFileURL(path.join(dir,'vendor/train-path.js')).href);
// 網格改存 .bin.gz（傳輸量），雜湊仍是解壓後的原始 .bin，所以封存內容逐 byte 不變。
const archivedIn=d=>f=>fs.existsSync(path.join(d,f))?fs.readFileSync(path.join(d,f)):zlib.gunzipSync(fs.readFileSync(path.join(d,f+'.gz'))),archived=archivedIn(dir);
function checkIntegrity(d){
 if(!fs.existsSync(path.join(d,'integrity.json')))throw Error(path.relative(cfg.root,d)+' 還沒有 integrity.json（封存後才驗得過；只驗資料請加 --data-only）');
 const integrity=JSON.parse(fs.readFileSync(path.join(d,'integrity.json'),'utf8')),arc=archivedIn(d);
 for(const [file,hash] of Object.entries(integrity.files))assert.equal(crypto.createHash('sha256').update(arc(file)).digest('hex'),hash,'封存檔案被改寫：'+file);
 const onDisk=[];(function visit(p){for(const e of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,e.name);if(e.isDirectory())visit(f);else if(e.name!=='integrity.json')onDisk.push(path.relative(d,f).replace(/\.gz$/,''));}})(d);
 assert.deepEqual(onDisk.sort(),Object.keys(integrity.files).sort(),'封存目錄與雜湊清單不一致');
 return integrity;
}
// 驗別的日期時，已封存的日期（9/12）也一併重算雜湊，確認沒被動到。
const sealedUnchanged=knownDates().filter(d=>d!==cfg.date&&configFor(d).sealed).map(d=>(checkIntegrity(configFor(d).outDir),d));
const integrity=DATA_ONLY?null:checkIntegrity(dir),data=read('snapshot.json'),sources=read('source-schedule.json'),paths=data.routes.map(r=>makePath(r.coordinates));
// 列車網格（fleet/catalog.json）：每個封存編組都要有逐輛規則、輛數與班表一致、每輛網格的近遠兩檔都已封存。
// 重播頁開機時同樣檢查輛數，不符就整頁打不開，所以這裡要先擋。排法與 replay.js 的 arrange() 相同：各車 pitchM 首尾相接、以編組中心置中。
const fleet=read('fleet/catalog.json');
// 集電弓車（*-ep、*-tep）的網格把集電弓放在 -X 端，編組表的 flip 以此為準（取最高點下 5 cm 內的頂點＝集電弓頂；冷氣頂至少低 10 cm）；新自強號的集電弓在轉向架正上方（x≈-6.9，運轉手冊 4.1.1）。
if(!DATA_ONLY)for(const [id,m] of Object.entries(fleet.meshes).filter(([id])=>/-t?ep$/.test(id)))for(const k of ['near','far']){const v=new Float32Array(new Uint8Array(archived('fleet/'+m[k].file)).buffer);let top=-Infinity;for(let i=2;i<v.length;i+=10)top=Math.max(top,v[i]);const xs=[];for(let i=2;i<v.length;i+=10)if(v[i]>top-.05)xs.push(v[i-2]);const cx=xs.reduce((a,x)=>a+x,0)/xs.length;assert.ok(cx<-1,'集電弓不在網格的 -X 端：'+id+' '+k+' x='+cx.toFixed(2));if(id==='emu3000-ep')assert.ok(Math.abs(cx+6.9)<.7,'新自強號集電弓不在轉向架上方：'+k+' x='+cx.toFixed(2));}
const arranged=tr=>{const rule=fleet.formations[tr.formation.id];assert.ok(rule&&rule.cars.length===tr.formation.parts.length,'缺少編組規則或輛數與班表不符：'+tr.formation.id);const cars=rule.listedFor&&tr.direction!==rule.listedFor?rule.cars.slice().reverse().map(c=>({mesh:c.mesh,flip:!c.flip})):rule.cars;const parts=cars.map(c=>{const m=fleet.meshes[c.mesh];assert.ok(m&&m.pitchM>0,'編組引用了不存在的網格：'+c.mesh);if(integrity)for(const k of ['near','far'])assert.ok(integrity.files['fleet/'+m[k]?.file],'網格未封存：'+c.mesh+' '+k);return {mesh:c.mesh,flip:c.flip,lengthM:m.pitchM,offsetM:0};});let front=parts.reduce((a,c)=>a+c.lengthM,0)/2;for(const c of parts){c.offsetM=front-c.lengthM/2;front-=c.lengthM;}return parts;};
assert.equal(data.date,cfg.date);assert.equal(data.trains.length,V.trains);assert.equal(new Set(data.trains.map(t=>t.id)).size,V.trains);
const nDir=d=>data.trains.filter(t=>t.direction===d).length;assert.ok(data.trains.every(t=>t.direction==='北上'||t.direction==='南下'),'方向只能是北上或南下');
if(V.directions){assert.equal(nDir('北上'),V.directions.北上);assert.equal(nDir('南下'),V.directions.南下);}else assert.ok(nDir('北上')>0&&nDir('南下')>0,'兩個方向都要有班次');
assert.equal(data.trains.filter(t=>t.serviceDate===cfg.previous).length,V.overnight);
assert.ok(data.rails.length>30);assert.ok(data.rails.every(r=>r.tags.railway==='rail'&&!r.tags.construction&&!r.tags.tunnel));
for(const tr of data.trains){assert.ok(sources.trains.some(s=>s.serviceDate===tr.serviceDate&&s.train===tr.train));const shown=arranged(tr);
 for(const [i,span] of tr.spans.entries()){
  assert.ok(span.start>=0&&span.start+span.s.length-1<=86399);assert.ok(span.s.length>0);
  const route=paths[span.route];for(const [j,s] of span.s.entries()){assert.ok(Number.isFinite(s)&&s>=0&&s<=route.length);if(j)assert.ok(s>=span.s[j-1]-.001,'里程不能倒退：'+tr.train);}
  if(i){const last=tr.spans[i-1];if(span.start===last.start+last.s.length-1)assert.ok(distanceM(route.at(span.s[0]).coordinate,paths[last.route].at(last.s.at(-1)).coordinate)<.02,'路段切換跳位：'+tr.train);}
  for(const s of [span.s[0],span.s[Math.floor(span.s.length/2)],span.s.at(-1)]){assert.ok(formationPoses(route,s,1,tr.formation.parts),'編組落在未知路徑：'+tr.train);assert.ok(formationPoses(route,s,1,shown),'真實比例編組落在未知路徑：'+tr.train);}
 }
}
// 任意日期更新都不得讓歷史頁改去讀取網站的可變資料／API。
if(!DATA_ONLY){
 for(const name of ['replay.js','vendor/train-path.js','vendor/mesh.js']){const code=fs.readFileSync(path.join(dir,name),'utf8');assert.ok(!/(?:\.\.\/)+(?:data|rail-3d)|\/api\//.test(code),name+' 依賴可變的正式資料');}
}
const uncertainty=read('uncertainty.json');assert.equal(uncertainty.date,data.date);if(V.uncertaintyIntervals!=null)assert.equal(uncertainty.intervals.length,V.uncertaintyIntervals);
for(const i of uncertainty.intervals){assert.ok(i.start>=0&&i.end<=86399&&i.end>=i.start);assert.equal(i.trains.length,2);assert.ok(i.trains.every(id=>data.trains.some(t=>t.id===id)));}
// ── 街廓與鐵路（scene.js、city.js、railway.js、city/）：封存資料解得開、數量對得上、兩個日期共用同一份，
// 而且沒有任何東西伸進列車會經過的空間。頁面的幾何在這裡用同一支程式建出來量，淨空的寬與高直接量列車網格（最寬、最高的那一輛）。
const cityModel=DATA_ONLY?null:await (async()=>{
 const ok=(c,m)=>assert.ok(c,'街廓：'+m),SHARED=['scene.js','city.js','railway.js','city/model.json','city/city.bin'];
 for(const f of SHARED)ok(integrity.files[f],'封存清單缺 '+f);
 for(const d of knownDates().filter(d=>d!==cfg.date)){const other=path.join(configFor(d).outDir,'integrity.json');if(!fs.existsSync(other))continue;const o=JSON.parse(fs.readFileSync(other,'utf8')).files;for(const f of SHARED)ok(o[f]===integrity.files[f],'兩個日期的 '+f+' 不同（'+d+'）');}
 for(const f of ['scene.js','city.js','railway.js'])ok(!/(?:\.\.\/)+(?:data|rail-3d)|\/api\/|https?:/.test(fs.readFileSync(path.join(dir,f),'utf8')),f+' 依賴封存目錄以外的資料');
 for(const f of ['roads.js','surroundings'])ok(!fs.existsSync(path.join(dir,f)),'已被 city/ 取代的 '+f+' 還在');
 const M=read('city/model.json'),bin=archived('city/city.bin');ok(M.schema===1&&M.byteLength===bin.length&&M.sha256===crypto.createHash('sha256').update(bin).digest('hex'),'city.bin 與 model.json 不符');
 const load=f=>import(pathToFileURL(path.join(dir,f)).href),{decodeCity,readTile,buildTile}=await load('city.js'),{buildRailway,RAIL_Z}=await load('railway.js'),THREE=await load('vendor/three.module.js');
 // Node 沒有 canvas：貼圖只要拿得到物件就好，不看內容
 const ctx=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true}),had=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
 const sx=111320*Math.cos(data.origin[1]*Math.PI/180),world=p=>[(p[0]-data.origin[0])*sx,(p[1]-data.origin[1])*111320],rail=buildRailway(THREE,{data,world,model:M,solidMaterial:new THREE.MeshBasicMaterial()});globalThis.document=had;
 // 列車會走的線：routes 落在畫面範圍內的部分，依 20 公尺格建索引
 const R=20,grid=new Map(),inBox=p=>p[0]>=cfg.bounds[0]&&p[0]<=cfg.bounds[2]&&p[1]>=cfg.bounds[1]&&p[1]<=cfg.bounds[3];
 for(const r of data.routes)for(let i=1;i<r.coordinates.length;i++){if(!inBox(r.coordinates[i]))continue;const a=world(r.coordinates[i-1]),b=world(r.coordinates[i]),n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/10)||1,keys=new Set();for(let k=0;k<=n;k++){const x=Math.floor((a[0]+(b[0]-a[0])*k/n)/R),y=Math.floor((a[1]+(b[1]-a[1])*k/n)/R);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)keys.add((x+u)+','+(y+v));}for(const k of keys){if(!grid.has(k))grid.set(k,[]);grid.get(k).push([a,b]);}}
 const dist=(x,y)=>{let d=1e9;for(const [a,b] of grid.get(Math.floor(x/R)+','+Math.floor(y/R))||[]){const vx=b[0]-a[0],vy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/(vx*vx+vy*vy||1)));d=Math.min(d,Math.hypot(x-a[0]-t*vx,y-a[1]-t*vy));}return d;};
 let wide=0,tall=0;for(const m of Object.values(fleet.meshes)){const v=new Float32Array(new Uint8Array(archived('fleet/'+m.far.file)).buffer);for(let i=0;i<v.length;i+=10){wide=Math.max(wide,Math.abs(v[i+1]));tall=Math.max(tall,v[i+2]);}}
 const HALF=wide+.02,LOW=RAIL_Z+.06,HIGH=RAIL_Z+tall+.1,hits=[];let tested=0;ok(wide>1.3&&wide<1.7&&tall>3.6&&tall<4.6,'列車網格的寬或高不對：'+wide+'、'+tall);
 // 三角形面上每 0.4 公尺取一點，落在車寬與車高以內就算侵入
 const scan=(g,ox,oy,k,name)=>{const P=g.attributes.position,I=g.index,n=I?I.count:P.count,at=i=>{const j=I?I.getX(i):i;return[P.getX(j)*k+ox,P.getY(j)*k+oy,P.getZ(j)*k];};for(let i=0;i<n;i+=3){const a=at(i),b=at(i+1),c=at(i+2);if(Math.max(a[2],b[2],c[2])<LOW||Math.min(a[2],b[2],c[2])>HIGH)continue;const near=Math.min(dist(a[0],a[1]),dist(b[0],b[1]),dist(c[0],c[1])),L=Math.max(Math.hypot(b[0]-a[0],b[1]-a[1]),Math.hypot(c[0]-a[0],c[1]-a[1]),Math.hypot(c[0]-b[0],c[1]-b[1]));if(near>HALF+L)continue;tested++;const s=Math.min(60,Math.ceil(Math.max(L,Math.abs(a[2]-b[2]),Math.abs(a[2]-c[2]))/.4)||1);
  out:for(let u=0;u<=s;u++)for(let v=0;v<=s-u;v++){const p=a.map((q,d)=>q+(b[d]-q)*u/s+(c[d]-q)*v/s);if(p[2]>LOW&&p[2]<HIGH&&dist(p[0],p[1])<HALF){hits.push(name+'@'+p.map(v=>v.toFixed(1)).join(','));break out;}}}};
 rail.group.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&(o.name==='tainan-platforms'||o.name==='people'||o.name.startsWith('rail-')))scan(o.geometry,0,0,1,o.name);});
 const tiles=decodeCity(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.length),M),count={blocks:0,buildings:0,trees:0};
 const poke=[],deckPts=[];for(const d of M.decks)for(let i=3;i<d.p.length;i+=3){const [ax,ay,az,bx,by,bz]=d.p.slice(i-3,i+3),l=Math.hypot(bx-ax,by-ay)||1,n=Math.ceil(l/2),h=d.w/2-.3;for(let k=0;k<=n;k++)for(const o of [-h,0,h]){const r=k/n,z=az+(bz-az)*r;if(z>.3)deckPts.push([ax+(bx-ax)*r-(by-ay)/l*o,ay+(by-ay)*r+(bx-ax)/l*o,z]);}}
 const open=(x,y)=>rail.stationBox(x,y)||M.crossings.some(c=>Math.hypot(x-c.x,y-c.y)<c.w/2+14);
 for(const t of tiles){const D=readTile(t,M.unitM);count.blocks+=D.blocks.length;count.buildings+=D.buildings.length;count.trees+=D.trees.length;ok(D.buildings.every(b=>b.p.length>=3&&b.h>b.b&&b.h<200),'房子的高度或輪廓不對');
  // 橋面中線與兩側（內縮 0.3 公尺）每 2 公尺取一點，該處不得有比橋面底還高的房子
  for(const b of D.buildings)if(deckPts.some(([x,y,z])=>{const u=x-t.x,v=y-t.y;if(b.h<z-1.2||b.b>z||Math.abs(u-b.p[0][0])>120||Math.abs(v-b.p[0][1])>120)return false;let c=false;for(let i=0,j=b.p.length-1;i<b.p.length;j=i++){const p=b.p[i],q=b.p[j];if((p[1]>v)!==(q[1]>v)&&u<(q[0]-p[0])*(v-p[1])/(q[1]-p[1])+p[0])c=!c;}return c;}))poke.push((b.p[0][0]+t.x).toFixed(0)+','+(b.p[0][1]+t.y).toFixed(0));
  if(!D.rail.length)continue;const g=buildTile(THREE,t,true,{unit:M.unitM,tileM:M.tileM,plain:[0,0],shine:[0,0],open}).solid.geometry(THREE);if(g)scan(g,t.x,t.y,1,'街塊 '+t.x+','+t.y);t.read=null;}
 ok(!poke.length,'有房子從橋面穿出來（'+poke.length+' 棟）：'+poke.slice(0,8).join('；'));
 for(const k of Object.keys(count))ok(count[k]===M.counts[k],k+' 解出 '+count[k]+'，model.json 記 '+M.counts[k]);
 ok(M.counts.traced+M.counts.osm+M.counts.infill===M.counts.buildings,'三種來源的房子加起來不等於總數');
 ok(tested>1000,'淨空檢查幾乎沒有量到東西：'+tested);ok(!hits.length,'有東西伸進列車經過的空間（'+hits.length+' 處）：'+hits.slice(0,12).join('；'));
 const about=fs.readFileSync(path.join(dir,'index.html'),'utf8'),infill=M.counts.infill/M.counts.buildings;ok(/國土測繪中心/.test(about)&&/OpenStreetMap contributors/.test(about)&&/示意的街屋，約占全部房子的七成/.test(about)&&infill>.65&&infill<.75,'「關於這一天」的來源標示或示意街屋的比例不對（實際 '+(infill*100).toFixed(0)+'%）');
 const replay=fs.readFileSync(path.join(dir,'replay.js'),'utf8');ok(/from '\.\/scene\.js'/.test(replay)&&/window\.tainanMemory=\{[^}]*\benv\b/.test(replay)&&/\(\)=>RAIL_Z\)/.test(replay),'replay.js 沒有接上場景模組，或列車沒有放在軌面高度');
 return{...M.counts,tiles:tiles.length,crossings:M.crossings.length,decks:M.decks.length,clearanceHalfM:+HALF.toFixed(2),clearanceTriangles:tested};
})();
// ── 實測重播（timing＝observed 的日期）：設計文件第 7 節的判準。逐站時刻與原始資料、重點車的錨點、物理可行性、單線雙向、
// 時間軸、停站、股道占用。只讀這個目錄與設定檔，不讀 .cache，也不讀主站 index.html：車種極速是 build 凍結在
// timingSource.speedCaps 的值，主站日後調整極速表，已封存的一天不該跟著變紅。每條斷言的訊息都以「實測重播：」開頭。
function checkObserved(){
 const ok=(c,m)=>assert.ok(c,'實測重播：'+m),SL=cfg.singleLine,norm=n=>String(n).replace(/台/g,'臺'),U=uncertainty;
 const hms=x=>[Math.floor(x/3600),Math.floor(x%3600/60),x%60].map(n=>String(n).padStart(2,'0')).join(':'),hm=x=>hms(x).slice(0,5);
 const byId=new Map(data.trains.map(t=>[t.id,t])),byNo=(no,day)=>data.trains.find(t=>t.train===String(no)&&t.serviceDate===day),stopOf=(t,n)=>t?.stops.find(s=>norm(s.name)===norm(n));
 const inside=p=>p[0]>=cfg.bounds[0]&&p[0]<=cfg.bounds[2]&&p[1]>=cfg.bounds[1]&&p[1]<=cfg.bounds[3],pairOf=(i,a,b)=>i.trains.length===2&&i.trains.includes(a)&&i.trains.includes(b);
 const TS=data.timingSource,SO=read('source-observations.json');
 // 1. 頂層欄位；重建參數要與 tainan_actuals.py 的 P 相同（第 4 段照這組參數從原始列重算錨點）
 ok(data.defaultSec===cfg.defaultSec,'defaultSec 應為 '+cfg.defaultSec+'，實為 '+data.defaultSec);
 ok(TS&&['tdx-historical','d1'].includes(TS.primary)&&Number.isInteger(TS.histRows)&&Number.isInteger(TS.d1Rows)&&TS.calibration?.stopErrSec&&Array.isArray(TS.scheduledTrains),'timingSource 欄位不完整');
 const RP={A_off_d1:32,dep_bias:30,min_dwell:20,max_incons:900,hold_flag_s:90};
 for(const [k,v] of Object.entries(RP))ok(TS.calibration.params?.[k]===v,'timingSource 記的重建參數 '+k+' 應為 '+v);
 // 車種極速的凍結表：build 當下從主站 index.html 的 PERF_RULES／PERF_BY_TYPE（resolvePerf）依 (carName, typeName) 凍結，第 5 段照班次的
 // carName／typeName 查它。對應方式與原本即時讀 resolvePerf 相同（範圍內只有台鐵，高鐵與 DR1000 的判斷皆為否）。
 const SC=TS.speedCaps,classKey=(carName,typeName)=>JSON.stringify([carName??'',typeName??'']);
 ok(SC&&typeof SC.source==='string'&&/^[0-9a-f]{64}$/.test(SC.indexSha256)&&Array.isArray(SC.caps)&&SC.caps.length>0,'timingSource.speedCaps 欄位不完整');
 ok(SC.caps.every(c=>typeof c.carName==='string'&&typeof c.typeName==='string'&&Number.isFinite(c.capKmh)&&c.capKmh>0)&&new Set(SC.caps.map(c=>classKey(c.carName,c.typeName))).size===SC.caps.length,'timingSource.speedCaps.caps 有重複的車種，或極速不是正數');
 const capOfClass=new Map(SC.caps.map(c=>[classKey(c.carName,c.typeName),c.capKmh]));
 // 2. 逐站時刻：欄位齊全、不倒退；表定時刻與停靠／通過逐站等於 source-schedule 的原始項目；整班沒有實測的車，停靠站照表定（通過站的時刻是剖面回填）
 const schedOf=new Map(sources.trains.map(s=>[s.serviceDate+':'+s.train,s])),fileSha=new Map(data.sources.filter(s=>s.file).map(s=>[s.file,s.sha256]));
 ok(sources.date===cfg.date&&sources.trains.length===data.trains.length&&data.trains.every(t=>schedOf.has(t.serviceDate+':'+t.train)),'source-schedule 的班次與 snapshot 不一致');
 for(const s of sources.schedules)ok(fileSha.get(s.file)===s.sha256,'source-schedule 記的班表雜湊與 snapshot.sources 不符：'+s.file);
 ok(fileSha.get('index.html')===SC.indexSha256,'timingSource.speedCaps 記的 index.html 雜湊與 snapshot.sources 不符');
 // 設定檔的來源紀錄：snapshot.sources 記的是產生資料所用的設定欄位的雜湊（不是整個檔）。照快照記的欄位名單重算，要等於目前設定檔的值；
 // 不符＝產生資料的設定改了而快照沒有重建。verify 的門檻、主站入口與註解不在欄位名單內，改了不影響。
 const CR=data.sources.filter(s=>s.config==='scripts/tainan_memory_config.mjs');
 ok(CR.length===1&&CR[0].date===cfg.date&&Array.isArray(CR[0].fields)&&CR[0].fields.length>0&&CR[0].fields.every(f=>typeof f==='string')&&!CR[0].fields.includes('verify')&&/^[0-9a-f]{64}$/.test(CR[0].sha256),'snapshot.sources 沒有（或有多筆）設定檔的欄位雜湊紀錄，或欄位不對');
 ok(generationConfigSha256(cfg.date,CR[0].fields)===CR[0].sha256,'snapshot.sources 記的設定欄位雜湊與目前的 tainan_memory_config.mjs 不符（產生資料所用的設定改了，快照沒有重建）');
 const scheduled=new Set(TS.scheduledTrains),KEYS='name,arrSec,depSec,stop,schedArrSec,schedDepSec,src,holdSec',srcCount={obs:0,interp:0,est:0,sched:0};
 for(const tr of data.trains){const raw=schedOf.get(tr.serviceDate+':'+tr.train),off=tr.serviceDate===cfg.previous?-86400:0;let prev=-Infinity;
  ok((tr.timing==='observed'||tr.timing==='scheduled')&&(tr.timing==='scheduled')===scheduled.has(tr.id),'timing 與 timingSource.scheduledTrains 不一致：'+tr.train);
  ok(tr.stops.length>0,'沒有逐站時刻：'+tr.train);
  for(const s of tr.stops){const at=tr.train+' '+s.name,r=raw.stops.find(x=>norm(x.name)===norm(s.name));
   // end：起點站、終點站，照 source-schedule 的第一站、最後一站。起點的紀錄是看板佔位，重建只用它的誤點分鐘推開車時刻，
   // 這一列記推定（est）：推定只出現在起點，起點也不得記實測。
   const end=norm(s.name)===norm(raw.stops[0].name)?'origin':norm(s.name)===norm(raw.stops.at(-1).name)?'terminal':undefined;
   ok(Object.keys(s).join()===KEYS+(end?',end':'')&&s.end===end,'停站欄位不對（end 要照 source-schedule 的起訖站）：'+at);
   ok(Object.hasOwn(srcCount,s.src)&&(s.src==='sched')===(tr.timing==='scheduled')&&(s.src==='est'?end==='origin':end!=='origin'||s.src!=='obs'),
    'src 不對（只有整班沒有實測的車是 sched；推定只在起點，起點不記實測）：'+at);srcCount[s.src]++;
   ok(Number.isInteger(s.arrSec)&&Number.isInteger(s.depSec)&&prev<=s.arrSec&&s.arrSec<=s.depSec,'到離站時刻倒退：'+at);prev=s.depSec;
   ok(r&&s.stop===(r.stop!==false)&&s.schedArrSec===Math.round(r.arrSec+off)&&s.schedDepSec===Math.round(r.depSec+off),'表定時刻或停靠／通過與 source-schedule 不符：'+at);
   ok(Math.abs(s.holdSec-Math.max(0,(s.depSec-s.arrSec)-(s.schedDepSec-s.schedArrSec)))<=1,'holdSec 不是比表定多停的秒數：'+at);
   if(tr.timing==='scheduled'&&s.stop)ok(s.arrSec===s.schedArrSec&&s.depSec===s.schedDepSec,'整班沒有實測的車，停靠站沒有照表定：'+at);}}
 // 3. 原始觀測列：每班一筆、逐列標來源與檔案、檔案雜湊與 snapshot.sources 相同；標成實測（obs）的站一定有那一站的原始列
 const obsOf=new Map(SO.trains.map(t=>[t.trainId,t])),ID=new Map(data.stations.map(s=>[s.id,s.name])),rowCount={};
 ok(SO.date===cfg.date&&SO.trains.length===data.trains.length&&data.trains.every(t=>obsOf.get(t.id)?.train===t.train&&obsOf.get(t.id).serviceDate===t.serviceDate),'source-observations 的班次與 snapshot 不一致');
 for(const f of SO.files)ok(fileSha.get(f.file)===f.sha256,'source-observations 記的原始檔雜湊與 snapshot.sources 不符：'+f.file);
 for(const t of SO.trains)for(const r of t.rows)if(r.source==='tdx-historical')ID.set(r.StationID,r.StationName);
 const rowStation=r=>norm(r.source==='d1'?ID.get(r.sta)??'#'+r.sta:r.StationName);
 for(const tr of data.trains){const rows=obsOf.get(tr.id).rows;
  for(const r of rows){ok((r.source==='tdx-historical'||r.source==='d1')&&SO.files.some(f=>f.file==='.cache/'+r.file),'觀測列沒標來源，或來源檔不在 files：'+tr.train);
   ok((r.source==='d1'?r.train_no:r.TrainNo)===tr.train,'觀測列的車次不對：'+tr.train);rowCount[r.source]=(rowCount[r.source]||0)+1;}
  for(const s of tr.stops)if(s.src==='obs'||s.src==='est')ok(rows.some(r=>rowStation(r)===norm(s.name)),'標成實測或推定的站沒有原始觀測列：'+tr.train+' '+s.name);}
 // 3b. 實測時刻的精度：標成實測（obs）的到站／通過時刻，與 source-observations 裡該班該站那次到訪的第一筆紀錄相差不得超過
 //     anchorToleranceSec。換算與 tainan_actuals.py 的 A 錨點相同：秒級歷史取 SrcUpdateTime（依 SrcUpdateTime、UpdateTime 排序，連續同站的列
 //     合成一次到訪）；沒有歷史列的站用 D1，取最早一列的 obs_at−32 秒。起站不比（起站的紀錄是看板佔位，重建只用它的延誤給離站）。
 //     同一站的歷史列被別站的列隔成兩段以上（例：中洲→保安→中洲→保安），分不出哪一段才是真的到站：重建把這種站當作沒有可用的紀錄，
 //     由前後站內插（tainan_actuals.py 的 split_stations）。這裡從原始列重算，這種站不得標實測，每一站都列在輸出的 b1.split。只看資料本身，不認車次。
 const day0=Date.parse(cfg.date+'T00:00:00+08:00')/1000,secOf=iso=>Date.parse(iso)/1000-day0,TOL=V.anchorToleranceSec;
 const b1={tolSec:TOL,checked:0,maxAbsSec:0,worst:null,split:[]},b1Bad=[],b1Split=[];
 for(const tr of data.trains){if(tr.timing!=='observed')continue;
  const rows=obsOf.get(tr.id).rows,origin=norm(schedOf.get(tr.serviceDate+':'+tr.train).stops[0].name),runs=new Map(),d1=new Map();
  const H=rows.filter(r=>r.source==='tdx-historical').map(r=>({n:norm(r.StationName),s:secOf(r.SrcUpdateTime),u:secOf(r.UpdateTime)})).sort((a,b)=>a.s-b.s||a.u-b.u);
  for(let i=0,j;i<H.length;i=j+1){j=i;while(j+1<H.length&&H[j+1].n===H[i].n)j++;if(!runs.has(H[i].n))runs.set(H[i].n,[]);runs.get(H[i].n).push(H[i].s);}
  for(const r of rows)if(r.source==='d1'){const n=rowStation(r),t=secOf(r.obs_at)-RP.A_off_d1;if(!d1.has(n)||t<d1.get(n))d1.set(n,t);}
  for(const [n,f] of runs)if(f.length>1){const s=tr.stops.find(x=>norm(x.name)===n);b1.split.push({train:tr.train,station:s?s.name:n,src:s?s.src:null,first:f.map(x=>hms(Math.round(x))).join('／')});if(s?.src==='obs')b1Split.push(tr.train+' '+s.name);}
  for(const s of tr.stops){const n=norm(s.name);if(s.src!=='obs'||n===origin||runs.get(n)?.length>1)continue;
   const firsts=runs.get(n)||(d1.has(n)?[d1.get(n)]:null);ok(firsts,'標成實測的站找不到可比的原始紀錄：'+tr.train+' '+s.name);
   const dev=s.arrSec-firsts[0];b1.checked++;
   const row={train:tr.train,station:s.name,stop:s.stop,arr:hms(s.arrSec),first:hms(Math.round(firsts[0])),devSec:Math.round(dev)};
   if(Math.abs(dev)>b1.maxAbsSec){b1.maxAbsSec=Math.round(Math.abs(dev));b1.worst=row;}
   if(Math.abs(dev)>TOL)b1Bad.push(row);}}
 ok(b1.checked>0,'實測時刻精度判準沒有比到任何一站（判準失明）');
 ok(!b1Split.length,'紀錄被別站隔開的站不得標實測（'+b1Split.length+' 站）：'+b1Split.join('；'));
 ok(!b1Bad.length,'標成實測的到站／通過時刻與原始紀錄相差超過 '+TOL+' 秒（'+b1Bad.length+' 列）：'+b1Bad.map(r=>r.train+' '+r.station+' '+r.arr+'／紀錄 '+r.first+'（'+r.devSec+' 秒）').join('；'));
 // 4. 重點車：照 tainan_actuals.py 的錨點規則，從原始列重算範圍內每個實測錨點，與重建時刻相差不得超過門檻
 const anchors={};
 for(const no of V.markedTrains){const m=cfg.marks.find(x=>x.train===no),tr=byNo(no,m?.serviceDate);ok(tr,'找不到重點車 '+no);
  const rows=obsOf.get(tr.id).rows,first=norm(schedOf.get(tr.serviceDate+':'+tr.train).stops[0].name),obs=new Map(),list=[];
  // 分鐘級 D1：A＝obs_at−32 秒，首見延誤取最早一列，離站延誤取 delay_max 的最大值
  for(const r of rows.filter(r=>r.source==='d1').map(r=>({...r,t:secOf(r.obs_at)})).sort((a,b)=>a.t-b.t)){const n=rowStation(r),o=obs.get(n);
   if(o)o.dDep=Math.max(o.dDep,r.delay_max);else obs.set(n,{src:'d1',A:r.t-RP.A_off_d1,dFirst:r.delay,dDep:r.delay_max});}
  // 秒級歷史（同站以歷史為準）：連續同站的列合成一次到訪，取第一次到訪；A＝第一列 SrcUpdateTime，離站延誤取最後一列
  const H=rows.filter(r=>r.source==='tdx-historical').map(r=>({...r,s:secOf(r.SrcUpdateTime),u:secOf(r.UpdateTime)})).sort((a,b)=>a.s-b.s||a.u-b.u),seen=new Set(),split=new Set();
  for(let i=0,j;i<H.length;i=j+1){j=i;while(j+1<H.length&&H[j+1].StationID===H[i].StationID)j++;const n=norm(H[i].StationName);if(seen.has(n)){split.add(n);continue;}seen.add(n);obs.set(n,{src:'hist',A:H[i].s,dFirst:H[i].DelayTime,dDep:H[j].DelayTime});}
  for(const n of split)obs.delete(n);   // 紀錄被別站隔開的站沒有可用的紀錄，歷史與 D1 都不取（tainan_actuals.py 的 split_stations）
  for(const s of tr.stops){const o=obs.get(norm(s.name));if(!o)continue;const cand=s.schedDepSec+Math.max(0,60*o.dDep-RP.dep_bias);
   if(norm(s.name)===first){list.push({station:s.name,kind:'D-origin',src:o.src,anchor:cand,field:'depSec'});continue;}
   const dev=o.A-(s.schedArrSec+60*o.dFirst);if(Math.abs(dev)>RP.max_incons){list.push({station:s.name,kind:'A',src:o.src,anchor:o.A,dropped:Math.round(dev)});continue;}
   list.push({station:s.name,kind:'A',src:o.src,anchor:o.A,field:'arrSec'});
   if(s.stop)list.push({station:s.name,kind:'D',src:o.src,anchor:Math.max(o.A+RP.min_dwell,cand),field:'depSec'});
   else if(cand-o.A>=RP.hold_flag_s)list.push({station:s.name,kind:'D',src:o.src,anchor:Math.max(o.A,cand),field:'depSec'});}
  const used=list.filter(a=>a.field);ok(used.length>0,no+' 在範圍內沒有實測錨點');
  for(const a of used){a.recon=stopOf(tr,a.station)[a.field];a.diff=+(a.recon-a.anchor).toFixed(1);ok(Math.abs(a.diff)<=V.anchorToleranceSec,no+' 在'+a.station+'的 '+a.kind+' 錨點與重建時刻差 '+a.diff+' 秒（上限 '+V.anchorToleranceSec+'）');}
  anchors[no]={maxAbsDiffSec:Math.max(...used.map(a=>Math.abs(a.diff))),list:list.map(a=>({station:a.station,kind:a.kind,src:a.src,anchor:hms(Math.round(a.anchor)),...(a.field?{recon:hms(a.recon),diffSec:a.diff}:{dropped:'inconsistent',devSec:a.dropped})}))};}
 // 5. 物理可行性：每秒里程差換算的點速不得超過車種極速（第 1 段檢查過的凍結表）。容差只給取樣的進位：里程存到 1 mm，一秒差分最多差 1 mm/s＝0.0036 km/h。
 const EPS_KMH=.004,speed={};let worst={over:-Infinity};
 for(const tr of data.trains){const cap=capOfClass.get(classKey(tr.carName,tr.typeName));ok(cap!==undefined,'timingSource.speedCaps 沒有這個車種的極速：'+tr.train+' '+tr.carName+'／'+tr.typeName);let v=0;
  for(const sp of tr.spans)for(let j=1;j<sp.s.length;j++)v=Math.max(v,(sp.s[j]-sp.s[j-1])*3.6);
  ok(v<=cap+EPS_KMH,'點速超過車種極速：'+tr.train+' '+v.toFixed(3)+' > '+cap+' km/h');
  if(v-cap>worst.over)worst={over:v-cap,train:tr.train,kmh:+v.toFixed(2),capKmh:cap};
  const f=speed[tr.formation.id]||=({caps:new Set(),v:[]});f.caps.add(cap);f.v.push(v);}
 const median=xs=>{const s=[...xs].sort((a,b)=>a-b),k=s.length>>1;return s.length%2?s[k]:(s[k-1]+s[k])/2;};
 const speedByFormation=Object.fromEntries(Object.entries(speed).map(([id,f])=>[id,{trains:f.v.length,capKmh:[...f.caps],minKmh:+Math.min(...f.v).toFixed(1),p50Kmh:+median(f.v).toFixed(1),maxKmh:+Math.max(...f.v).toFixed(1)}]));
 // 股道幾何：路段每一小段對上 snapshot.rails 的 way（座標逐點相同）；車身＝中心前後各半個車長（取 max(編組長, 車輛目錄節距加總)，
 // 與 replay.js 排車身的長度相同），換算成每條 way 上的沿線區間。同一秒落在兩段路段時取前一段（與 replay.js 的 spans.find 相同）。
 const key=c=>c[0].toFixed(7)+','+c[1].toFixed(7),railSeg=new Map();
 for(const r of data.rails){const C=r.coordinates;let u=0;for(let i=0;i+1<C.length;i++){const L=distanceM(C[i],C[i+1]),a=key(C[i]),b=key(C[i+1]);railSeg.set(a+'|'+b,{way:r.id,u0:u,u1:u+L});railSeg.set(b+'|'+a,{way:r.id,u0:u+L,u1:u});u+=L;}}
 const routeSeg=data.routes.map(r=>r.coordinates.slice(1).map((c,k)=>railSeg.get(key(r.coordinates[k])+'|'+key(c))??null));
 // 畫面內（任一端點在範圍內）的小段都要對得上；畫面外的路段只是取樣窗的延伸，snapshot.rails 本來就不收。
 const inView=data.routes.map(r=>r.coordinates.slice(1).map((c,k)=>inside(c)||inside(r.coordinates[k])));
 const segTotal=inView.reduce((n,r)=>n+r.filter(Boolean).length,0),segMissing=routeSeg.reduce((n,r,ri)=>n+r.filter((x,k)=>!x&&inView[ri][k]).length,0);
 ok(segTotal>0&&segMissing===0,'畫面內的路段有 '+segMissing+'／'+segTotal+' 小段對不上 snapshot.rails 的 way，股道判準看不到那些地方');
 const lenOf=new Map(data.trains.map(t=>{const f=fleet.formations[t.formation.id];return [t.id,Math.max(t.formation.lengthM,f.cars.reduce((a,c)=>a+fleet.meshes[c.mesh].pitchM,0))];}));
 const body=(ri,s,L)=>{const P=paths[ri],s0=Math.max(0,s-L/2),s1=Math.min(P.length,s+L/2),out=new Map();
  for(let k=P.at(s0).index;k<=Math.min(P.at(s1).index,routeSeg[ri].length-1);k++){const g=routeSeg[ri][k],a=P.d[k],b=P.d[k+1],x0=Math.max(s0,a),x1=Math.min(s1,b);if(!g||x1-x0<.01)continue;
   const f=x=>g.u0+(g.u1-g.u0)*(x-a)/(b-a),p=f(x0),q=f(x1),w=out.get(g.way);if(w){w[0]=Math.min(w[0],p,q);w[1]=Math.max(w[1],p,q);}else out.set(g.way,[Math.min(p,q),Math.max(p,q)]);}
  return out;};
 const active=Array.from({length:86400},()=>[]);
 for(const tr of data.trains){let last=-1;for(const sp of tr.spans)for(let j=0;j<sp.s.length;j++){const t=sp.start+j;if(t<=last)continue;last=t;active[t].push({tr,ri:sp.route,s:sp.s[j]});}}
 // 6. 單線雙向：從逐站時刻重算各子區間（相鄰兩站）的占用，推回起點、起點的依據、終點、反向班次與兩班重點車的身分
 const ord=n=>SL.stations.indexOf(norm(n)),subName=k=>SL.stations[k]+'—'+SL.stations[k+1],single=data.singleLine;
 const uses=data.trains.map(tr=>{const S=tr.stops,u=[];for(let i=0;i+1<S.length;i++){const x=ord(S[i].name),y=ord(S[i+1].name);if(x<0||y<0||Math.abs(x-y)!==1)continue;
  u.push({sub:Math.min(x,y),dir:y>x?'南下':'北上',start:S[i].depSec,end:S[i+1].arrSec,leave:S[i+1].depSec,to:S[i+1].name});}return {tr,u};}).filter(x=>x.u.length);
 for(const x of uses)ok(x.u.every(u=>u.dir===x.tr.direction),'子區間的行進方向與班次方向不符：'+x.tr.train);
 // 單線期間（snapshot 記的 fromSec～toSec）：永康—保安每一段相鄰站間，同一秒不得有兩個方向的列車都在站間（離開前一站之後、到達下一站之前；
 // 停在站內不算）。這是 singleLine.note「站與站之間同一時間只有一個方向的列車，對向列車在車站交會」的判準，放在起點斷言之前：
 // 起點算錯、或逐站時刻改到對向列車在站間相遇時，由這一條先報。
 // 正向對照：以整段永康—保安計（離開區間第一站到抵達最後一站），單線期間同時在區間內的對向列車要至少一組，而且每一組在重疊期間
 // 一直隔著同一座車站（兩班的位置之間始終有那座站，或兩班同時停在那座站），列在輸出的 stationGaps.sectionPairs；一組都沒有＝判準看不到對向列車。
 const entry=x=>Math.min(...x.u.map(u=>u.start)),exit=x=>Math.max(...x.u.map(u=>u.end));
 const posOf=(x,t)=>{for(const u of x.u)if(u.start<t&&t<u.end)return u.sub+.5;for(const s of x.tr.stops){const k=ord(s.name);if(k>=0&&s.arrSec<=t&&t<=s.depSec)return k;}return null;};
 const gapHits=[];let gapSec=0;
 for(let t=single.fromSec;t<=single.toSec;t++){gapSec++;const by=new Map();
  for(const x of uses)for(const u of x.u)if(u.start<t&&t<u.end){if(!by.has(u.sub))by.set(u.sub,[]);by.get(u.sub).push({x,dir:u.dir});}
  for(const [k,list] of by)if(new Set(list.map(e=>e.dir)).size>1)gapHits.push(hms(t)+' '+subName(k)+' '+list.map(e=>e.x.tr.train+e.dir).join('／'));}
 ok(gapSec>0&&!gapHits.length,'單線期間有對向列車同時在同一段站間（'+gapHits.length+' 秒）：'+gapHits.slice(0,5).join('；'));
 const sectionPairs=[];
 for(let i=0;i<uses.length;i++)for(let j=i+1;j<uses.length;j++){const A=uses[i],B=uses[j];if(A.u[0].dir===B.u[0].dir)continue;
  const o0=Math.max(entry(A),entry(B),single.fromSec),o1=Math.min(exit(A),exit(B),single.toSec);if(o0>=o1)continue;
  let at=null,unknownSec=0;
  for(let t=o0;t<=o1;t++){const p=posOf(A,t),q=posOf(B,t);if(p==null||q==null){unknownSec++;continue;}
   const here=new Set();for(let k=Math.ceil(Math.min(p,q));k<=Math.floor(Math.max(p,q));k++)here.add(k);at=at?new Set([...at].filter(k=>here.has(k))):here;}
  sectionPairs.push({trains:A.tr.train+'/'+B.tr.train,span:hms(o0)+'–'+hms(o1),meetAt:at?[...at].map(k=>SL.stations[k]):[],unknownSec});}
 ok(sectionPairs.length>0,'單線期間整段區間內沒有任何一組對向列車同時在段內，站間判準看不到對向列車（正向對照失明）');
 ok(sectionPairs.every(p=>p.meetAt.length>0&&p.unknownSec===0),'對向列車同時在區間內，卻沒有一直隔著同一座車站：'+JSON.stringify(sectionPairs.filter(p=>!p.meetAt.length||p.unknownSec)));
 const overlaps=[];for(let i=0;i<uses.length;i++)for(let j=i+1;j<uses.length;j++)for(const a of uses[i].u)for(const b of uses[j].u){
  if(a.sub!==b.sub||a.dir===b.dir)continue;const o0=Math.max(a.start,b.start),o1=Math.min(a.end,b.end);
  if(o0<o1)overlaps.push({sub:a.sub,A:uses[i].tr,B:uses[j].tr,start:o0,end:o1,endBy:a.end<=b.end?{tr:uses[i].tr,station:a.to}:{tr:uses[j].tr,station:b.to}});}
 const late=overlaps.filter(o=>o.end>SL.officialSec),lastEnd=late.length?Math.max(...late.map(o=>o.end)):SL.officialSec,fromSec=Math.ceil(lastEnd/60)*60,LO=late.find(o=>o.end===lastEnd);
 ok(single.fromSec===fromSec&&single.officialSec===SL.officialSec&&single.section.join()===SL.section.join(),'單線起點應為 '+hms(fromSec)+'（官方封鎖後最後一組對向重疊 '+hms(lastEnd)+' 結束的下一個整分），實為 '+hms(single.fromSec));
 const lo=single.basis?.lastOverlap;
 ok(LO&&lo&&lo.sub===subName(LO.sub)&&lo.end===lastEnd&&[...lo.trainIds].sort().join()===[LO.A.id,LO.B.id].sort().join()&&lo.endBy.trainId===LO.endBy.tr.id&&norm(lo.endBy.station)===norm(LO.endBy.station)&&stopOf(LO.endBy.tr,LO.endBy.station).arrSec===lo.end,
  'singleLine.basis.lastOverlap 與重算的最後一組對向重疊不符');
 // 官方封鎖之後的對向重疊，每一組都要標成單線不明（時段從官方封鎖或重疊開始起算，涵蓋到重疊結束）
 for(const o of late)ok(U.intervals.some(i=>i.reason==='single-line-unresolved'&&pairOf(i,o.A.id,o.B.id)&&i.start<=Math.max(o.start,SL.officialSec)&&o.end<=i.end),'官方封鎖後的對向重疊沒有標成單線不明：'+o.A.train+'/'+o.B.train+' '+subName(o.sub)+' '+hms(o.start)+'–'+hms(o.end));
 // 終點＝最後一班離開單線區間的時刻；反向＝起點時仍在區間內或之後才進入、而且不在封鎖後重疊名單裡的南下列車
 const lastExit=uses.reduce((b,x)=>!b||exit(x)>exit(b)?x:b,null),south=uses.filter(x=>x.u[0].dir==='南下'),lastSouth=south.reduce((b,x)=>!b||entry(x)>entry(b)?x:b,null);
 const toSec=Math.max(...lastExit.u.map(u=>u.leave)),pair=new Set(late.flatMap(o=>[o.A.id,o.B.id])),revIds=south.filter(x=>exit(x)>fromSec&&!pair.has(x.tr.id)).sort((a,b)=>entry(a)-entry(b)).map(x=>x.tr.id);
 ok(single.toSec===toSec,'單線終點應為 '+hms(toSec)+'，實為 '+hms(single.toSec));
 ok(single.reversed.map(r=>r.trainId).join()===revIds.join(),'反向行駛的班次應為 '+revIds.map(id=>byId.get(id).train)+'，實為 '+single.reversed.map(r=>r.train));
 ok(data.trains.filter(t=>t.mark).length===cfg.marks.length,'重點車的數量不對');
 for(const m of cfg.marks){const t=byNo(m.train,m.serviceDate),want=m.mark==='last-ground'?lastExit.tr:m.mark==='last-south'?lastSouth.tr:null;
  ok(t&&t.mark===m.mark&&want===t,'重點車身分與逐站時刻不符：'+m.mark+' 設定 '+m.train+'，重算 '+want?.train+'，snapshot 裡 '+m.train+' 的 mark 是 '+(t?.mark??'（沒有）'));}
 // 反向的車：時段涵蓋它在區間內的時間；車身只蓋北上那組 way（不碰南下那組），而且停過臺南的西正線月台；
 // 例外是 snapshot.stationTracks 記的同站換股（在站內等對向車、改停同站另一股）：那一站停站前後 MOVE_SEC 秒內、離站 MOVE_M 公尺內，
 // 車身可以蓋到南下那組 way（換過去的那股、進出它的道岔與推估渡線）；在臺南換股的，改成要停過換過去的那股。
 // 換線的渡線一律在畫面外（畫面內就得標不確定），始發／終到站要對得上班表；走法經過的轉轍 OSM 都有（推估渡線的轉轍另計在 turnouts.inferred）
 // way id 在 snapshot.rails 是字串、在設定裡是數字，一律轉字串比。對照組：平常（官方封鎖前）的南下列車要蓋得到南下那組 way，否則這條檢查是空的。
 const southWays=new Set(SL.ways.south.map(String)),platformWay=String(SL.tainanPlatformWay),reversed=[];let southControl=0;
 const moves=data.stationTracks?.moves||[],MOVE_SEC=180,MOVE_M=800,stationXY=new Map(data.stations.map(s=>[norm(s.name),[s.lon,s.lat]]));
 const movedAt=(tr,t,p)=>moves.find(m=>m.trainId===tr.id&&m.arrSec-MOVE_SEC<=t&&t<=m.depSec+MOVE_SEC&&distanceM(p,stationXY.get(norm(m.station)))<=MOVE_M);
 for(let t=0;t<SL.officialSec;t+=60)for(const a of active[t])if(a.tr.direction==='南下'&&[...body(a.ri,a.s,lenOf.get(a.tr.id)).keys()].some(w=>southWays.has(w)))southControl++;
 ok(southControl>0,'南下那組 way 對不上任何平常的南下列車（設定的 way 清單或比對方式錯了）');
 for(const r of single.reversed){const tr=byId.get(r.trainId),x=uses.find(x=>x.tr===tr),stops=schedOf.get(tr.serviceDate+':'+tr.train).stops;let n=0,platform=false,movedSec=0;
  ok(x&&tr.direction==='南下'&&r.startSec<=entry(x)&&exit(x)<=r.endSec,r.train+' 的反向時段沒有涵蓋它在單線區間內的時間');
  const atTainan=moves.filter(m=>m.trainId===tr.id&&norm(m.station)===norm('臺南'));
  for(let t=Math.max(0,r.startSec);t<=Math.min(86399,r.endSec);t++){const a=active[t].find(a=>a.tr===tr);if(!a)continue;n++;const mv=movedAt(tr,t,paths[a.ri].at(a.s).coordinate);let onSouth=false;
   for(const w of body(a.ri,a.s,lenOf.get(tr.id)).keys()){if(southWays.has(w)&&mv)onSouth=true;else ok(!southWays.has(w),r.train+' 反向期間車身蓋到南下那組股道 '+w+'（'+hms(t)+'）');
    if(w===platformWay||atTainan.some(m=>w===m.to.way&&m.arrSec<=t&&t<=m.depSec))platform=true;}
   if(onSouth)movedSec++;}
  ok(n>0&&platform,r.train+' 反向期間沒有停過臺南的西正線月台 '+platformWay+(atTainan.length?'或換股換過去的 '+atTainan.map(m=>m.to.way).join('、'):''));
  for(const end of ['start','end']){const c=r.crossovers?.[end];
   ok(c&&(c.kind==='crossover'?!inside([c.lon,c.lat])&&c.inView===false:c.kind==='origin'?end==='start'&&norm(c.station)===norm(stops[0].name):c.kind==='terminus'&&end==='end'&&norm(c.station)===norm(stops.at(-1).name)),
    r.train+' 的'+(end==='start'?'進入':'離開')+'反向位置在畫面內，或起訖站對不上班表');}
  ok(r.turnouts?.total>0&&r.turnouts.allCanTurn===true,r.train+' 的反向走法經過 OSM 沒有的轉轍');
  ok(!(r.turnouts.inferred>0)||moves.some(m=>m.trainId===tr.id&&m.inferredCrossovers.length>0),r.train+' 的反向走法經過推估渡線，stationTracks 卻沒有它的換股');
  const where=c=>c.kind==='crossover'?c.segment+' 渡線（畫面外）':(c.kind==='origin'?'始發 ':'終到 ')+c.station+(c.inView?'（畫面內）':'（畫面外）');
  reversed.push({train:r.train,from:hms(r.startSec),to:hms(r.endSec),drawnSec:n,enter:where(r.crossovers.start),leave:where(r.crossovers.end),turnouts:r.turnouts.total,...(movedSec&&{stationMoveSec:movedSec})});}
 const times=[...single.note.matchAll(/(\d{1,2}):(\d{2})/g)].map(m=>m[0].padStart(5,'0'));
 ok(times.includes(hm(fromSec))&&times.includes(hm(SL.officialSec))&&times.every(x=>x===hm(fromSec)||x===hm(SL.officialSec)),'singleLine.note 的時刻只能是官方封鎖與單線起點：'+times.join('、'));
 ok(!single.note.includes('實測'),'singleLine.note 不寫「實測」：單線前後的時段是依到站紀錄推算的');
 // 7. 時間軸：官方事項照設定；單線那一列在起點、依據同上；觀測類每一列的時刻＝那一班在那一站的到／離站，文字由範本套車次、不含時刻
 const E=data.events,TIME=/\d{1,2}\s*[:：]\s*\d{2}/;
 ok(Array.isArray(E)&&E.length===cfg.officialEvents.length+1+cfg.observedEvents.length&&new Set(E.map(e=>e.id)).size===E.length,'時間軸的列數或 id 不對');
 ok(E.every((e,i)=>!i||E[i-1].t<=e.t),'時間軸沒有照時刻排序');
 for(const e of E){ok(Number.isInteger(e.t)&&['official','observed','inferred'].includes(e.kind)&&typeof e.text==='string'&&e.text&&!TIME.test(e.text),'時間軸列的欄位不對，或文字含時刻：'+e.id);
  if('train' in e)ok(data.trains.some(t=>t.train===e.train),'時間軸的 train 要與 trains[].train 相同：'+e.id);}
 for(const o of cfg.officialEvents){const e=E.find(x=>x.id===o.id);ok(e&&e.t===o.t&&e.text===o.text&&e.kind==='official','官方事項與設定不符：'+o.id);}
 const sl=E.find(e=>e.id==='single-line-start');
 ok(sl&&sl.t===fromSec&&sl.kind==='inferred'&&sl.text===SL.section.join('—')+'改單線雙向'&&sl.ref?.basis==='last-opposing-overlap'&&JSON.stringify(sl.ref.lastOverlap)===JSON.stringify(lo),'時間軸的單線雙向那一列要在起點、kind＝inferred、依據與 singleLine.basis 相同');
 const trace=[];
 for(const d of cfg.observedEvents){const e=E.find(x=>x.id===d.id),t=byNo(d.train,d.serviceDate),s=stopOf(t,d.station);ok(e&&t&&s,'時間軸缺「'+d.id+'」或找不到那一班那一站');
  // 只有到站／通過的實測時刻標實測（起站除外）；離站時刻是表定離站加上誤點分鐘推得，標推定並寫明依據。
  const measured=d.field==='arrSec'&&s.src==='obs'&&norm(s.name)!==norm(schedOf.get(t.serviceDate+':'+t.train).stops[0].name);
  ok(d.follow===undefined||d.follow==='other'&&!!d.other,'時間軸「'+d.id+'」的 follow 只能是 other，而且要有 other');
  ok(e.train===(d.follow==='other'?d.other.train:t.train)&&e.t===s[d.field]&&e.kind===(measured?'observed':'inferred')&&e.ref?.trainId===t.id&&norm(e.ref.station)===norm(s.name)&&e.ref.field===d.field&&e.ref.src===s.src
   &&(d.field!=='depSec'||e.ref.basis==='delay-minutes'),
   '時間軸「'+d.id+'」的時刻不是 '+d.train+' 在'+d.station+'的 '+d.field+'，或跟的車、kind／來源不對（離站時刻要標推定、依據 delay-minutes）');
  let text=d.text.replace('{train}',t.train);
  if(d.wait){const c=data.trains.filter(u=>u!==t&&u.direction===d.wait.direction).map(u=>({u,x:stopOf(u,d.wait.at)})).filter(({x})=>x&&x.arrSec>=s.arrSec&&x.arrSec<=s.depSec);
   ok(c.length===1&&e.ref.wait?.trainId===c[0].u.id,'時間軸「'+d.id+'」等的車要是停站期間唯一到站的'+d.wait.direction+'車：'+c.map(x=>x.u.train));text=text.replace('{wait}',c[0].u.train);}
  if(d.other){const u=byNo(d.other.train,d.other.serviceDate),x=stopOf(u,d.station);ok(x&&x.arrSec<=e.t&&e.t<=x.depSec&&e.ref.other?.trainId===u.id,'時間軸「'+d.id+'」交會時刻不在對方停站時間內');text=text.replace('{other}',u.train);}
  ok(e.text===text,'時間軸「'+d.id+'」的文字與範本不符：'+e.text);
  if(d.claim==='last-departure')ok(data.trains.every(u=>u===t||!(stopOf(u,d.station)?.depSec>e.t)),'時間軸「'+d.id+'」不是最後一班離開'+d.station);
  if(d.claim==='last-section-exit')ok(t===lastExit.tr&&e.t===toSec&&uses.every(x=>x.u.every(u=>u.leave<=e.t)),'時間軸「'+d.id+'」不是最後一班離開單線區間');
  trace.push(d.id+'＝'+t.train+' '+s.name+' '+d.field+' '+hms(e.t)+'（'+s.src+'，'+e.kind+(d.follow==='other'?'，車次欄記 '+d.other.train:'')+'）');}
 // 時間軸的說明與報導連結（verify.eventNotes 指的檔，以事件 id 對應）：每一列都有說明、說明裡不放網址；連結是 https，
 // 欄位只有媒體名稱、標題、網址與報導日期。說明只放在這個檔，snapshot 的時間軸不帶 desc／links。
 const NF=cfg.verify?.eventNotes;
 if(NF){const N=read(NF),notes=N?.notes,LINK=JSON.stringify(['date','outlet','title','url']);
  ok(N&&N.schema===1&&N.date===cfg.date&&notes&&typeof notes==='object'&&!Array.isArray(notes),NF+' 的 schema、date 或 notes 不對');
  ok(Object.keys(notes||{}).every(id=>E.some(e=>e.id===id)),NF+' 有時間軸沒有的事件');
  ok(E.every(e=>!('desc' in e)&&!('links' in e)),'snapshot 的時間軸不該帶 desc／links（說明只放在 '+NF+'）');
  for(const e of E){const n=notes?.[e.id];
   ok(n&&typeof n.desc==='string'&&n.desc.trim()!==''&&!/https?:\/\//.test(n.desc),'時間軸「'+e.id+'」缺說明，或說明裡有網址');
   ok(n&&(n.links===undefined||Array.isArray(n.links)&&n.links.length>0&&n.links.every(l=>JSON.stringify(Object.keys(l).sort())===LINK&&/^https:\/\/\S+$/.test(l.url)&&l.outlet&&l.title&&/^\d{4}-\d{2}-\d{2}$/.test(l.date))),'時間軸「'+e.id+'」的報導連結欄位不齊');}
  trace.push(NF+'：'+Object.keys(notes||{}).length+' 列說明、'+Object.values(notes||{}).reduce((k,n)=>k+(n.links?.length||0),0)+' 則報導連結');}
 // 8. 不確定時段：判準欄位、每段有 reason；build 列出的單線解不掉時段都在裡面
 if(cfg.ambiguity)ok(U.criterion===cfg.ambiguity.criterion,'uncertainty.json 的 criterion 應為 '+cfg.ambiguity.criterion);
 for(const i of U.intervals)ok(['track-overlap','single-line-unresolved'].includes(i.reason),'不確定時段缺 reason 或 reason 不認得：'+(i.trainNos||i.trains));
 for(const u of single.unresolved)ok(U.intervals.some(i=>i.reason==='single-line-unresolved'&&pairOf(i,...u.trains)&&i.start<=u.start&&u.end<=i.end),'build 列出的單線解不掉時段沒有進 uncertainty.json：'+u.trainNos+' '+hms(u.start));
 // 9. 停站：畫面內的站（大橋、臺南、保安），停站 2 秒以上的，到站到離站之間每一秒的位置（照 replay.js 取路段）與到站那一秒相差 ≤1 m，
 //    而且停在站附近（≤300 m）。路段常在到站那一秒切換，所以量座標、不量單一路段的里程。
 const stationAt=new Map(data.stations.map(s=>[norm(s.name),[s.lon,s.lat]])),posAt=(tr,t)=>{const sp=tr.spans.find(sp=>t>=sp.start&&t<sp.start+sp.s.length);return sp?paths[sp.route].at(sp.s[t-sp.start]).coordinate:null;};
 let dwellChecked=0,dwellSkipped=0,dwellMove=0,dwellDist=0;
 for(const tr of data.trains)for(const s of tr.stops){const p=stationAt.get(norm(s.name));if(!p||s.depSec-s.arrSec<2)continue;
  const pts=[];for(let t=s.arrSec;t<=s.depSec;t++)pts.push(posAt(tr,t));const n=pts.filter(Boolean).length;if(!n){dwellSkipped++;continue;}
  ok(n===pts.length,'停站期間有幾秒不在畫面內：'+tr.train+' '+s.name);
  const mv=Math.max(...pts.map(q=>distanceM(q,pts[0]))),d=distanceM(pts[0],p);dwellChecked++;dwellMove=Math.max(dwellMove,mv);dwellDist=Math.max(dwellDist,d);
  ok(mv<=1,'停站時車沒有停住：'+tr.train+' '+s.name+' 動了 '+mv.toFixed(2)+' m');ok(d<=300,'停站位置離站太遠：'+tr.train+' '+s.name+' '+d.toFixed(0)+' m');}
 ok(dwellChecked>0,'畫面內沒有任何可檢查的停站（停站檢查失明）');
 // 10. 股道占用（畫面內逐秒、整天）：兩車車身在同一條 way 上的沿線區間重疊＝車身重疊；官方封鎖之後，對向兩車車身蓋到同一條 way
 //     ＝同一條線上對向。兩種都要落在含這兩班的不確定時段內。反過來，每個 track-overlap 時段裡兩車至少有一秒共用同一條 way。
 const covered=(a,b,t)=>U.intervals.some(i=>i.start<=t&&t<=i.end&&pairOf(i,a,b)),groups=new Map(),sharedSec=new Map();let bodySec=0,oppSec=0;
 for(let t=0;t<86400;t++){const A=active[t];if(A.length<2)continue;const B=A.map(a=>body(a.ri,a.s,lenOf.get(a.tr.id)));
  for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){const ways=[];let ovl=-Infinity;
   for(const [w,a] of B[i]){const b=B[j].get(w);if(!b)continue;ways.push(w);ovl=Math.max(ovl,Math.min(a[1],b[1])-Math.max(a[0],b[0]));}
   if(!ways.length)continue;const ids=[A[i].tr.id,A[j].tr.id].sort(),k=ids.join('|');if(!sharedSec.has(k))sharedSec.set(k,[]);sharedSec.get(k).push(t);
   const isBody=ovl>0,isOpp=A[i].tr.direction!==A[j].tr.direction&&t>=SL.officialSec;if(!isBody&&!isOpp)continue;
   if(isBody)bodySec++;if(isOpp)oppSec++;
   const cov=covered(ids[0],ids[1],t),kinds=[...(isBody?['body']:[]),...(isOpp?['opposing']:[])];if(!groups.has(k))groups.set(k,[]);const list=groups.get(k),g=list.at(-1);
   if(g&&g.end===t-1&&g.covered===cov){g.end=t;g.maxOverlapM=Math.max(g.maxOverlapM,ovl);for(const w of ways)g.ways.add(w);for(const x of kinds)g.kinds.add(x);}
   else list.push({ids,start:t,end:t,covered:cov,maxOverlapM:ovl,ways:new Set(ways),kinds:new Set(kinds)});}}
 const all=[...groups.values()].flat().sort((a,b)=>a.start-b.start),uncovered=all.filter(g=>!g.covered),nameOf=g=>g.ids.map(id=>byId.get(id).train).join('/');
 // 正向對照：bodySec＞0（真的量到車身重疊）、oppSec＞0（封鎖後量到對向兩班同一秒共用 way）。有同站換股的日子，換股就是為了讓同站不再重疊、
 // 交會的對向車各停一股，兩個都可以是 0；改用三個對照：
 //  (1) 鬼影：每 60 秒取一次，每班車和它自己 1 秒後的車身比，行進或停著都一定蓋到同一條 way 且沿線重疊——量得到才算 active／body 看得到車身；
 //  (2) 單線：官方封鎖之後，至少一條 way 先後有兩個方向的列車經過（單線上對向列車走同一條線，只是錯開時間）——量得到才算方向與 way 對得上；
 //  (3) 反事實：下面 10b 的每一筆換股，等的那班在重疊期間都停在換股前那股（不換就會疊）。
 let ghostSec=0;const lateDirs=new Map();
 if(data.stationTracks){for(let t=0;t<86399;t+=60)for(const a of active[t]){const b=active[t+1].find(x=>x.tr===a.tr);if(!b)continue;const P=body(a.ri,a.s,lenOf.get(a.tr.id)),Q=body(b.ri,b.s,lenOf.get(a.tr.id));
 if([...P].some(([w,x])=>{const y=Q.get(w);return y&&Math.min(x[1],y[1])-Math.max(x[0],y[0])>0;}))ghostSec++;}
  for(let t=SL.officialSec;t<86400;t+=5)for(const a of active[t])for(const w of body(a.ri,a.s,lenOf.get(a.tr.id)).keys())(lateDirs.get(w)||lateDirs.set(w,new Set()).get(w)).add(a.tr.direction);}
 const bothWays=[...lateDirs].filter(([,d])=>d.size>1).map(([w])=>w);
 ok(data.stationTracks?ghostSec>0&&bothWays.length>0:bodySec>0&&oppSec>0,'占用檢查沒有找到任何車身重疊（'+bodySec+' 秒；鬼影對照 '+ghostSec+' 次）或封鎖後的對向共用股道（'+oppSec+' 秒；封鎖後兩個方向都走過的 way '+bothWays.length+' 條），判準失明');
 ok(uncovered.length===0,'有沒標記的股道重疊：'+uncovered.slice(0,5).map(g=>nameOf(g)+' '+hms(g.start)+'–'+hms(g.end)+' '+[...g.kinds]+' way '+[...g.ways]).join('；'));
 for(const i of U.intervals.filter(i=>i.reason==='track-overlap'))ok((sharedSec.get([...i.trains].sort().join('|'))||[]).some(t=>i.start<=t&&t<=i.end),'track-overlap 時段裡兩車從沒共用同一條 way（不符 '+U.criterion+' 判準）：'+i.trainNos+' '+hms(i.start));
 // 10b. 同站換股（snapshot.stationTracks，設定有 restation 的日子才有）：每一筆換股都要
 //   ・理由成立：等的那班在同一站的停站時段與它重疊（逐站時刻），而且重疊期間那班的車身停在換股前那股（不換就會重疊）；
 //   ・真的畫在換過去的那股：停站期間每一秒車身蓋到 to.way、不碰 from.way；
 //   ・用到的推估渡線都在 crossovers 清單與 snapshot.rails 裡（tags.inferred=yes），rails 裡沒有清單外的推估股道。
 //   正向對照：設定有 restation 就至少要有一筆換股。
 const ST=data.stationTracks,stationMoves=[],inferredRails=data.rails.filter(r=>r.tags.inferred==='yes').map(r=>String(r.id));
 if(cfg.restation)ok(ST&&ST.moves.length>0,'設定有同站換股，snapshot 卻沒有 stationTracks 或一筆換股都沒有（判準失明）');
 ok(inferredRails.every(id=>ST?.crossovers.some(x=>x.id===id)),'snapshot.rails 有清單外的推估股道：'+inferredRails.filter(id=>!ST?.crossovers.some(x=>x.id===id)).join('、'));
 for(const m of ST?.moves||[]){const tr=byId.get(m.trainId),o=byId.get(m.waitedFor.trainId),s=stopOf(tr,m.station),q=stopOf(o,m.station);
  ok(s&&q&&s.arrSec===m.arrSec&&s.depSec===m.depSec&&q.arrSec===m.waitedFor.arrSec&&q.depSec===m.waitedFor.depSec&&s.arrSec<=q.depSec&&q.arrSec<=s.depSec,'換股的停站時段與逐站時刻不符，或兩班沒有同時在站：'+m.train+'／'+m.waitedFor.train+' '+m.station);
  ok(m.from.way!==m.to.way&&m.inferredCrossovers.every(id=>ST.crossovers.some(x=>x.id===id)&&inferredRails.includes(id)),'換股的股道或推估渡線不對：'+m.train+' '+m.station);
  let dwell=0,onTo=0,onFrom=0,blocked=0;
  for(let t=m.arrSec;t<=m.depSec;t++){const a=active[t].find(a=>a.tr===tr);if(!a)continue;dwell++;const ws=body(a.ri,a.s,lenOf.get(tr.id));if(ws.has(m.to.way))onTo++;if(ws.has(m.from.way))onFrom++;}
  for(let t=Math.max(m.arrSec,q?.arrSec??0);t<=Math.min(m.depSec,q?.depSec??-1);t++){const b=active[t].find(a=>a.tr===o);if(b&&body(b.ri,b.s,lenOf.get(o.id)).has(m.from.way))blocked++;}
  ok(dwell>0&&onTo===dwell&&onFrom===0,'換股的班次停站時沒有停在換過去的那股：'+m.train+' '+m.station+'（'+onTo+'／'+dwell+' 秒在 '+m.to.way+'、'+onFrom+' 秒碰到 '+m.from.way+'）');
  ok(blocked>0,'換股的理由不成立：'+m.waitedFor.train+' 和 '+m.train+' 同時在'+m.station+'的期間，沒有停在換股前那股 '+m.from.way+'（不換也不會疊）');
  stationMoves.push({train:m.train,station:m.station,span:hms(m.arrSec)+'–'+hms(m.depSec),from:m.from.way,to:m.to.way,waitedFor:m.waitedFor.train,dwellSec:dwell,blockedSec:blocked,inferred:m.inferredCrossovers.length});}
 const byReason={};for(const i of U.intervals)byReason[i.reason]=(byReason[i.reason]||0)+1;
 return {stops:srcCount,observationRows:rowCount,scheduledTrains:TS.scheduledTrains.map(id=>byId.get(id).train),anchors,
  speed:{epsKmh:EPS_KMH,worst:{train:worst.train,kmh:worst.kmh,capKmh:worst.capKmh},byFormation:speedByFormation},
  singleLine:{from:hms(fromSec),to:hms(toSec),lastOverlap:LO.A.train+'/'+LO.B.train+' '+subName(LO.sub)+' 到 '+hms(lastEnd),lateOverlapsMarked:late.length,reversed,
   stationGaps:{checkedSec:gapSec,opposingInGapSec:gapHits.length,sectionPairs}},
  b1,events:trace,dwell:{checked:dwellChecked,notInView:dwellSkipped,maxMoveM:+dwellMove.toFixed(3),maxStationDistM:Math.round(dwellDist)},
  occupancy:{routeSegments:segTotal,bodyOverlapSec:bodySec,opposingSharedWaySec:oppSec,...(ST&&{ghostControl:ghostSec,bothDirectionWaysAfterClosure:bothWays,stationMoves}),groups:all.map(g=>({trains:nameOf(g),span:hms(g.start)+'–'+hms(g.end),kinds:[...g.kinds],ways:[...g.ways],maxOverlapM:+g.maxOverlapM.toFixed(1),covered:g.covered}))},
  uncertainty:{criterion:U.criterion,intervals:U.intervals.length,byReason}};
}
const observed=cfg.timing==='observed'?checkObserved():null;
// 主站入口放最後。新日期的入口要等使用者看過頁面才加：設定 verify.entry 為 null＝還沒加，完整模式印一行明講略過，其餘判準照驗；
// 設成 {id, cl} 就檢查主站 index.html 有沒有這個入口（有哪個鍵就查哪個）。
let entry=null;
if(!DATA_ONLY){
 if(V.entry===null){entry='not-added';console.log('【略過主站入口檢查】'+cfg.date+' 的入口尚未加入主站（tainan_memory_config.mjs 的 verify.entry 為 null）；加入口的 commit 要同時把它設成 {id, cl}。');}
 else{const e=V.entry,want=[...(e?.id?['id="'+e.id+'"']:[]),...(e?.cl?['data-cl="'+e.cl+'"']:[])];assert.ok(want.length,'verify.entry 要設成 null 或 {id, cl}');
  const index=fs.readFileSync(path.join(cfg.root,'index.html'),'utf8');for(const m of want)assert.ok(index.includes(m),'主站沒有這個重播的入口：'+m);}
}
const summary={trains:data.trains.length,routes:paths.length,samples:data.trains.reduce((n,t)=>n+t.spans.reduce((a,s)=>a+s.s.length,0),0),directions:['北上','南下'],overnight:V.overnight};
const extra={...(sealedUnchanged.length&&{sealedUnchanged}),...(entry&&{entry}),...(observed&&{observed})};
if(DATA_ONLY)console.log(JSON.stringify({mode:'data-only',date:cfg.date,...summary,continuity:'pass',...extra}));
else console.log(JSON.stringify({files:Object.keys(integrity.files).length,...summary,integrity:'pass',continuity:'pass',city:cityModel,...extra}));
