// 直接檢查出貨派車表與完整來源節點走法，再用產品行車剖面驗收改動站段。
import fs from'node:fs';import assert from'node:assert/strict';import crypto from'node:crypto';import{restorePhysicalRoutes}from'./lib/restore_physical_routes.mjs';import{computeProfiles,readPassObs}from'./build_run_profiles.mjs';import{createPhysicalMotion,physicalTrainKey,physicalStopSignature}from'../rail-3d/physical/motion.js';import{stationKey}from'../rail-3d/physical/timing.js';import{distanceM}from'../rail-3d/integration/train-path.js';
const read=f=>JSON.parse(fs.readFileSync(f)),net=read(process.env.NETWORK||'rail-3d/physical/network.json'),dispatch=read(process.env.DISPATCH||'rail-3d/physical/dispatch.json'),proof=read('scripts/fixtures/remaining-routes-0913.json');assert.equal(crypto.createHash('sha256').update(JSON.stringify(net.ways)).digest('hex'),proof.waysSha256,'本批不得橫移或新造來源股道');for(const[k,p]of Object.entries(proof.afterPlans))assert.deepEqual(dispatch.plans[k],p,'已驗收的進路或模板保護退回 '+k);
const{g,paths}=restorePhysicalRoutes(net);for(const[id,p]of Object.entries(proof.newPaths)){assert.deepEqual(net.paths[id],p,'已驗收路徑被改寫 '+id);assert.equal(p.fromGroup,p.system+':'+(g.trackGroups.get(p.from)||p.from));assert.equal(p.toGroup,p.system+':'+(g.trackGroups.get(p.to)||p.to));}
const baseline={...dispatch,plans:{...dispatch.plans}};for(const[k,p]of Object.entries(proof.beforePlans)){if(p)baseline.plans[k]=p;else delete baseline.plans[k];}
// 「原派車表」是 2026-09-13 修復前那一份的停車節點（釘在 fixture.sourceStops），不從現行派車表倒推：後續修復（F1／F2）把別班搬走後，倒推出來的集合會少掉當時真的用過的節點。
const sourceStops=new Set(proof.sourceStops);assert(sourceStops.size>700,'原派車表停車節點集不得縮水');for(const c of proof.changes)if(c.toNode)assert(sourceStops.has(c.toNode),'不得拿未被原派車表使用的股道冒充月台');
const schedule=read('data/tra_schedule_dense.json');computeProfiles({indexPath:'index.html',schedule,track:read('data/tra.json'),passObs:readPassObs('data/tra_pass_obs.json')});const profiles=read('rail-3d/physical/display-profiles.json'),levels=read('rail-3d/physical/level-profiles.json');for(const[id,p]of Object.entries(profiles.entries))p.level=levels.entries[id];const motion=createPhysicalMotion(net,profiles,dispatch),oldMotion=createPhysicalMotion(net,profiles,baseline),changed=new Set(proof.changes.map(c=>c.key));let inherited=0,samples=0,boundaries=0,forward=0,backward=0,maxJump=0;const seen=new Set(),live=new Set(),protectedSeen=new Set(),retimed=[];
// 同一班車在窗內有兩版時刻：台鐵 2026-10-03 起改點（官方逐日檔一路到 11/23 都是新版）。406 首站樹林到站早 5 分、
// 1136／1192 在埔心早 30 秒開，起訖不變所以派車鍵相同；1248／1254 到基隆晚 1 分，鍵跟著變。派車表只存 09-13 驗收的那一版，
// 改點版由產品以 retimed 沿用同一套驗收過的股道（站序、停靠型態相同，時間用今天的、不帶待避），並回報沿用的是哪把鍵（sourceKey）。
// 這裡由閘門自己用車次、站序、停靠型態認出名冊車的改點版（rosterOf），再要求產品回報的正是那把鍵：改點版照樣走下面改動車班
// 那套檢查、照樣計入分母——舊版滾出窗外之後，分母靠改點版撐住。不拿產品回報的鍵來對名冊：產品退回借別班路徑時
// （1248 借 1128 在汐止走回 09-13 前的舊股道），那樣對會把它當成未改車班、拿去跟同樣退步的舊派車表比而照綠（2026-09-26 複審）。
// 派車表沒有的中途站（2026-10 起的平鎮）3D 綁定當作不存在（plan-binding.js）⇒ 名冊比對與進出站檢查都用拿掉那些站之後的站序。
// 站集由閘門自己從派車表算，同樣不取產品回報的站序。
const knownStations=new Set(Object.entries(dispatch.plans).filter(([k])=>k.startsWith('tra_sched:')).flatMap(([,p])=>JSON.parse(p.stopSignature).map(s=>s[0])));
const bound=tr=>({...tr,stops:tr.stops.filter((s,i,a)=>!i||i===a.length-1||knownStations.has(stationKey('tra_sched',s.name)))});
const retimedAtStop=(plan,full)=>{if(!plan)return false;const tr=bound(full),was=JSON.parse(plan.stopSignature),now=JSON.parse(physicalStopSignature(tr));return was.length===now.length&&was.every((s,i)=>s[0]===now[i][0])&&tr.stops.some((s,i)=>s.stop!==false&&(was[i][1]!==now[i][1]||was[i][2]!==now[i][2]));};
const samePattern=(plan,full)=>{const tr=bound(full);return JSON.parse(plan.stopSignature).every((s,i,a)=>!i||i===a.length-1||(tr.stops[i].stop!==false)===(s[2]>s[1]));};
// 受保護模板（例如每天跑的 127）改點時一樣認回原鍵，才不會被當成「窗裡一班都不剩」。
const named=[...changed,...proof.protectedTemplates],rosterOf=tr=>{const k=physicalTrainKey(tr);return named.includes(k)?k:named.find(c=>c.split(':')[1]===String(tr.train)&&retimedAtStop(dispatch.plans[c],tr)&&samePattern(dispatch.plans[c],tr))||k;};
// 借用模板、而模板來源正是 09-13 刻意改派的那幾班（beforePlans）⇒ 這班「跟著修法走」是預期結果，不是被動換軌；
// 不比對舊路徑，改走改動車班那套檢查（無額外 hold、道岔不倒車、進出站不跳），但不計入改動名冊分母。protectedTemplates 那幾班照舊逐條比對舊路徑，不享這個豁免。
// 起因：2026-09-18 重抓台鐵班表進來 6 班中秋加開（5xxx 次），全數借用修過的模板，舊判準把新車當成「未改車班」而紅。
// 「改點版」＝站序、停靠型態都跟名冊計畫相同、只有停站時刻不同（同 rosterOf 的 samePattern、plan-binding.js 的 sameStopPattern）。
// 同鍵但停靠型態變了不算改點版：產品照設計改借模板（route-template），這裡走下面改動車班那套檢查。2026-12-05 的 406 增停新城就是這種
// （79234fded 班表窗推進到 12/7 收進來；其餘日子的 406 照樣是 retimed，仍由這裡驗）。
// 接力借（route-template-chain，2026-09-29 起）任何一截借的是 beforePlans 那幾班，同樣算跟著修法走：那一截換成修過的股道，交接站前後的
// 鄰截也會跟著換成接得上的另一班。起因：2026-12-12 的 6588（新烏日→花蓮）樹林以東借 234，前一截因此從 6030 換成 6032。
for(const tr of schedule.trains){const r=motion.record(tr),old=oldMotion.record(tr),key=rosterOf(tr),inh=!changed.has(key)&&!proof.protectedTemplates.includes(key)&&(r?.bindingBasis==='route-template'&&r.sourceKey in proof.beforePlans||r?.bindingBasis==='route-template-chain'&&r.sourceKeys.some(k=>k in proof.beforePlans));live.add(key);if(changed.has(key)&&retimedAtStop(dispatch.plans[key],tr)&&samePattern(dispatch.plans[key],tr)){assert.equal(r?.bindingBasis,'retimed','名冊車的改點版要沿用驗收過的股道 '+key);assert.equal(r.sourceKey,key,'改點版要沿用自己那份名冊計畫 '+key);assert.deepEqual(r.plan.pathIds,dispatch.plans[key].pathIds,'改點版不得換股道 '+key);retimed.push(tr.train);}if(inh)inherited++;if(!changed.has(key)&&!inh){if(old){assert(r,'未改車班失去綁定 '+key);assert.deepEqual(r.plan.pathIds,old.plan.pathIds,'未改車班因模板變更被動換軌 '+key);}if(proof.protectedTemplates.includes(key))protectedSeen.add(key);continue;}assert(r&&old,'改動車班必須能綁定 '+key);if(!inh)seen.add(key);assert(!r.plan.holds.some(h=>h.arrival||h.departure),'不得用額外 hold 掩蓋互穿');const ids=r.plan.pathIds,stops=bound(tr).stops;assert.equal(ids.length,stops.length-1,'綁定的路徑段數要等於拿掉派車表沒有的站之後的站間數 '+key);
for(let i=1;i<ids.length;i++){const a=paths[ids[i-1]],b=paths[ids[i]];assert.equal(a.to,b.from);if(old.plan.pathIds[i-1]===ids[i-1]&&old.plan.pathIds[i]===ids[i])continue;assert(g.canTurn(a.nodeIds.at(-2),a.to,b.nodeIds[1],g.edges.get(a.edgeIds.at(-1)),g.edges.get(b.edgeIds[0])),'道岔不得倒車 '+key);for(const t of[stops[i].arrSec,stops[i].depSec]){const p=motion.sample(tr,t-.001),q=motion.sample(tr,t+.001);if(!p||!q)continue;const jump=distanceM([p.lon,p.lat],[q.lon,q.lat]);maxJump=Math.max(maxJump,jump);assert(jump<1,'進出站跳躍 '+key);boundaries++;if(q.lat>p.lat)forward++;if(q.lat<p.lat)backward++;}}
for(const c of proof.changes.filter(c=>c.key===key)){let prev=null;for(let t=Math.ceil(c.from);t<=c.to;t++){const p=motion.sample(tr,t);if(!p)continue;assert(p.physical);for(const mode of['flat','terrain'])assert(Number.isFinite(p.route.elevation(p.chainageM,mode)));if(prev)assert(distanceM([p.lon,p.lat],[prev.lon,prev.lat])<70,'每秒位移異常 '+key);prev=p;samples++;}}
}
// protectedTemplates 的分母取「今天班表窗裡還在的那幾班」：其中 6841／6801／6835 是七堵→新烏日的專開車，
// 只在 09-09 起那個窗的特定日期跑，2026-09-18 重抓後已不在窗內，寫死 4 會讓出貨鏈隨日期浮動被擋。
assert.equal(seen.size,changed.size,'改動名冊分母不得縮水：'+[...changed].filter(k=>!seen.has(k)).join('、'));assert(forward>0&&backward>0);const protectedLive=proof.protectedTemplates.filter(k=>live.has(k)).length;assert(protectedLive>=1,'受保護模板在今天的班表窗裡一班都不剩——這層檢查已失明，要換樣本');assert.equal(protectedSeen.size,protectedLive);console.log({trains:seen.size,inherited,protectedLive,changes:proof.changes.length,samples,boundaries,forward,backward,maxBoundaryJumpM:maxJump,protectedCount:protectedSeen.size,retimedVariants:retimed.join(' ')});
