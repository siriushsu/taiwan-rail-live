// 直接驗成品與固定 DEM。可傳入另一份 level-profiles.json 做改前對照。
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openRailDem} from './lib/local_rail_dem.mjs';
import {COVER, gradeOf} from './lib/tunnel_rail_grade.mjs';
import {makePath, distanceM} from '../rail-3d/integration/train-path.js';
import {PORTAL_DEPTH} from '../rail-3d/integration/tunnel-portals.js';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';

const root=new URL('../',import.meta.url);
const physical=name=>fileURLToPath(new URL('rail-3d/physical/'+name,root));
const read=file=>JSON.parse(readFileSync(file));
const {entries}=read(process.argv[2]??physical('level-profiles.json'));
const runtime=createRouteRuntime(read(physical('network.json')),{
  entries:Object.fromEntries(Object.entries(entries).map(([id,level])=>[id,{level}]))
});
const issues=[];
const check=(ok,message)=>{if(!ok) issues.push(message);};

// 同時鎖定地形與平面模式的完整剖面。基準為修正前已核對的人工覆蓋、
// 棚洞及都市地下化段，換路網時須重新核對實體股道。
// 平面高度的洞口端點接在地面（露天段下限為 0），地形剖面未變。
const controls=[
  ['桃園二甲',105198023,'57c32fd543742438'], ['桃園二甲',197206568,'c3a79959d1fd843a'],
  ['桃園二乙',197206566,'accf514097732fa6'], ['桃園二乙',105198006,'048af9454ab4e258'],
  ['山佳',206973035,'8dbc7c7f436034ad'], ['山佳',207285347,'9901ce435d3c63c8'],
  ['內灣明隧',1488756155,'a4b23c6992949f90'], ['集集第二',1547904804,'9b2b71b657558c27'],
  ['內獅',870547751,'8e384f1322f541b2'], ['大竹三號',146741824,'4655c6bba91c1ff6'],
  ['高捷紅線',911443379,'306ea15d834c6489'],
  ['臺北地下化',615600484,'16c590f78ebd29b2'], ['臺北地下化',615600485,'2846bad25f9dd559']
];
for(const [name,id,expected] of controls){
  const e=entries[id];
  const hash=createHash('sha256').update(JSON.stringify([e.distances,e.terrainValues,e.flatOffsets])).digest('hex');
  check(e.kind==='tunnel' && e.boreKind==='subsurface' && hash.startsWith(expected),name+' '+id+' 分類或高度改變');
}

// 獨立列樣本，不從估高器讀取名單。頭份、更新的淺丘無法同時滿足
// 全額覆土及洞外不入土，仍須驗證洞內軌頂位置。
const samples=[
  ['新城',[207560618,207560622]], ['寶山四甲',[188615644,199778763]],
  ['頭份四號',[199779605,199779606]], ['員林三號',[408637657,408637662]],
  ['員林四號',[408637675,408637644]], ['更新',[194072833,194073509]], ['富山',[146741711]]
];
const dem=openRailDem(root);
try {
  for(const [name,ids] of samples){
    for(const id of ids){
      const way=runtime.wayById.get(String(id)), path=makePath(way.coordinates);
      const {kind,distances:d,terrainValues:z}=entries[id], label=name+' '+id;
      check(kind==='tunnel' && d.length>2 && d.length===z.length,label+' 洞身缺少內插點');
      for(let i=1;i<d.length;i++){
        // 兩端各取至小數第六位，升幅允許一個末位單位。
        check(Math.abs(z[i]-z[i-1])<=gradeOf(way.system)*(d[i]-d[i-1])+1e-6,label+' 超坡 @'+d[i]);
      }
      let peak=-Infinity,min=Infinity,core=Infinity,exposed=0;
      for(let s=PORTAL_DEPTH;s<=path.length-PORTAL_DEPTH;s++){
        const ground=await dem.ground(path.at(s).coordinate);
        const depth=ground-runtime.levelAt(id,s).terrainHeightM;
        const rail=depth-.65; // map3d.js 的地形模式軌頂
        peak=Math.max(peak,depth);
        min=Math.min(min,rail);
        if(Math.min(s,path.length-s)>=path.length/3) core=Math.min(core,rail);
        if(rail<=0) exposed++;
      }
      console.log(label,'洞門內最小軌頂覆土',min.toFixed(3),'中段',core.toFixed(3),'露出樣點',exposed);
      check(Number.isFinite(core) && core>0,label+' 中段軌頂露出');
      // 兩端地差超過坡限能吸收的高差。員三低口保留已知缺口，逐米樣本
      // 只准減少。員四的 1.2 m 取自修後較淺股道向下取至分米，非工程淨空。
      const known=id===408637657?17:id===408637662?12:0;
      check(exposed<=known,label+' 洞門內露出範圍擴大');
      if(name==='員林四號') check(min>=1.2,label+' 洞門內覆土過薄');
      if(name!=='頭份四號' && name!=='更新') check(peak>=COVER,label+' 全洞未達覆土目標');
    }
    if(ids.length===2){
      const [a,b]=ids.map(id=>runtime.wayById.get(String(id)).coordinates);
      for(const i of [0,-1]){
        const j=distanceM(a.at(i),b[0])<distanceM(a.at(i),b.at(-1))?0:-1;
        const diff=entries[ids[0]].terrainValues.at(i)-entries[ids[1]].terrainValues.at(j);
        check(Math.abs(diff)<2,name+' 雙股洞口高差超過合拱門檻');
      }
    }
  }
} finally {dem.close();}

// 基準剖面在這三段的最大坡差，向上取至 0.001‰。依行車方向含出口
// 引道，兩端再多查 20 m。折線的二階差分只會在節點及其 ±20 m 轉折。
const bends=[
  ['更新 a',8617,194072833,0,35.386],
  ['更新 b',8698,194073509,145,14.565],
  ['富山',20630,146741711,220,28.705],
];
for(const [name,pid,id,approach,limit] of bends) {
  const route=runtime.route([pid],'tra_sched'), {edges,path}=route;
  const i=edges.findIndex(e=>e.wayId===String(id)), j=edges.findLastIndex(e=>e.wayId===String(id));
  if (i<0) throw Error('找不到檢查股道 '+id);
  const start=path.d[i]-20, end=path.d[j+1]+approach+20;
  const h=s=>route.level(s).terrainHeightM;
  const change=s=>50*Math.abs(h(s-20)-2*h(s)+h(s+20));
  let worst=Math.max(change(start),change(end));
  for (let n=0;n<edges.length;n++) {
    if (path.d[n+1]<start-20 || path.d[n]>end+20) continue;
    const {a,b,wayId}=edges[n];
    for (const d of entries[wayId].distances) {
      if (d<Math.min(a,b)||d>Math.max(a,b)) continue;
      const knot=path.d[n]+Math.abs(d-a);
      for (const s of [knot-20,knot,knot+20]) {
        if (s<start||s>end) continue;
        worst=Math.max(worst,change(s));
      }
    }
  }
  console.log(name,'最大 20 m 坡差',worst.toFixed(4),'‰');
  check(worst<=limit,name+' 接坡折角變陡');
}
if(issues.length) throw Error(issues.join('\n'));
console.log('短隧道剖面與人工、地下化對照通過；員林三號低口仍有已知露出。');
