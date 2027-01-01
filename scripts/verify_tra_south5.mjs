// 加祿兩端共點、南州斜交及南部盡頭軌。逐場景從實際 Three.js rail 與止衝擋網格讀值。
// node --no-warnings scripts/verify_tra_south5.mjs [--csv /tmp/tra-south5.csv]
import fs from 'node:fs';
import {open,journey,trio,data,slice,REACH,value,dirIds} from './check_drive_platforms.mjs';

const checks=[],errors=[],visits=new Set();
const stations=['5070','5130','5120','4200','4330','4120','4270'];
const joins=[
  [1078425807,1078425812,1],[1078425807,1078425813,1],[1078425808,1078425813,1],
  [1078425808,1078425814,1],[1078425809,1078425814,1],[1078425809,1078425811,1],
  [1054738488,1078425812,2],[1054738488,574743825,1],[1078425812,574743825,1],
  [1054738487,574743825,1],[1078425815,574743825,1],[574744635,574743825,1],
  [574743826,574743825,1],[1271030653,574743825,1],[1271030654,1271030653,1],
  [1328393273,574743825,1],[1328393272,1328393273,1]
];
const ids=dirIds.filter(id=>/^tra-(west-south|pingtung|south-link|shalun)-/.test(id));
for(const id of ids){
  const last=data(id).legs.length-1, {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for(const game of [true,false]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for(let i=0;i<=last;i++){
      const t=p.trip(i);
      if(![t.a,t.b].some(st=>stations.includes(st.code)))continue;
      const {list,draw}=await p.build(t,{rails:true});
      for(const end of [0,1]){
        const {code,name}=end?t.b:t.a,at=end*t.length;
        if(!stations.includes(code))continue;
        const key=[code,name,id,i,end?'到':'發',game?'駕駛':'列車'];
        visits.add([code,id.at(-1),game].join('/'));
        const seen=new Map(),cuts=new Map();
        let tables=0;
        const sample=shift=>{
          draw(at+shift);
          const entries=[],total=new Map();
          for(const g of list)g.traverseVisible(m=>{
            if(g.name==='section'&&m.isMesh&&m.name==='rail')entries.push(m);
            if(m.name==='fangliao-turntable')tables++;
            const k=m.userData?.bufferWay;
            if(k&&m.name==='line-end'&&m.geometry.attributes.position.count>=180)total.set(k,1+(total.get(k)||0));
          });
          for(const [way,n]of total)seen.set(way,Math.max(n,seen.get(way)||0));
          const bars=slice(entries,t,at+shift,85,2,-2,2).cuts;
          for(let x=-200;x<=200;x+=2)cuts.set(x+shift,bars[(REACH+x)/2]);
        };
        const has=(x,d)=>[-.5675,.5675].every(v=>cuts.get(x)?.some(([a,b])=>a-.055<d+v&&b+.055>d+v));
        const report=(what,way,n,bad=[])=>{
          const row=[...key,what,way,n,bad.join(' ')];
          checks.push(row);
          if(!n||bad.length)errors.push(row);
        };
        if(code==='5130'){
          for(const shift of [-1000,-800,-400,400,800,1000])sample(shift);
          sample(0);
          const paths=t.surfaceRails.filter(path=>path.end===end);
          const one=way=>{
            const match=paths.filter(p=>p.way===way);
            if(match.length!==1)throw Error(key+' 圖徵 '+way+' 有 '+match.length+' 段');
            return match[0];
          };
          for(const [a,b,n]of joins){
            const line=one(b),found=one(a).filter(([s,d])=>line.some(([u,g])=>Math.abs(s-u)<1e-5&&Math.abs(d-g)<1e-5));
            report('接軌',a+' / '+b,found.length,found.length===n?[]:['應為'+n]);
          }
          for(const path of paths){
            let total=0;const missing=[];
            for(let x=Math.ceil((path[0][0]+1-at)/2)*2;at+x<path.at(-1)[0]-1;x+=2){
              const j=path.findIndex(p=>p[0]>=at+x),[s,d]=path[j-1],[u,g]=path[j];
              if(!has(x,d+(g-d)*(at+x-s)/(u-s)))missing.push(x);
              total++;
            }
            report('雙軌頂',path.way,total,missing);
          }
          for(const x of [-100,-90,-80,0,100]){
            const yard=t.yardRails1221(at+x).filter(p=>Math.abs(p.delta)>32&&Math.abs(p.delta)<36);
            report('外側線無重複 '+x+' m',1054738488,yard.length,yard.length===1&&yard[0].path.way===1054738488?[]:[x]);
          }
        }else sample(0);
        if(code==='4270'){
          const [x,d]=id==='tra-shalun-a'?[12,-4.31]:id==='tra-shalun-b'?[-12,31.44]:id.endsWith('-a')?[12,-13.37]:[-12,26.12];
          const joined=t.yardRails1221(at+x).filter(q=>Math.abs(q.delta-d)<.003&&Math.abs(q.rise)<.01);
          report('渡線接軌','365319131 / 365090877',joined.length,joined.length===2&&has(x,d)?[]:[x]);
          const [s,g,h]=id==='tra-shalun-a'?[74,0,0]:id==='tra-shalun-b'?[-74.98,26.4,-.3]:
            id.endsWith('-a')?(end?[74.86,-8.29,0]:[74,-8.3,0]):[-76,end?19.9984:19.99333333,.05];
          const ties=t.yardRails1221(at+s).filter(q=>Math.abs(q.delta-g)<.002&&Math.abs(q.rise-h)<.002);
          // 沙崙線往沙崙方向接本車線，另外五種站景都接站場線。
          const n=id==='tra-shalun-a'?1:2;
          report('渡線另端','365319131 / 92204062',ties.length,ties.length===n&&has(2*Math.round(s/2),g)?[]:[s]);
          if(id==='tra-west-south-a'){
            // 交叉處的兩根內側鋼軌太近，原 70 m 配對器會漏計。直接讀四個軌頂。
            const left=t.yardRails1221(at+60).filter(q=>-10<q.delta&&q.delta<-8);
            const valid=left.length===2&&Math.abs(left[0].delta-left[1].delta)>.9&&left.every(q=>has(60,q.delta));
            report('渡線交叉 +60 m','365319131 / 92204062',left.length,valid?[]:[60]);
          }
        }
        if(code==='4120'){
          if(id.endsWith('-a'))sample(400);
          const south=id.endsWith('-a');
          // 下面的橫距是離線路檔那條線幾公尺，本車改走正線的路段要扣掉
          const off=x=>t.stationOffset?.(at+x)??0;
          const joined=(x,d,ways)=>{
            const tracks=t.yardRails1221(at+x).filter(q=>Math.abs(q.delta+off(x)-d)<.002&&Math.abs(q.rise)<.002);
            const missing=ways.filter(way=>!tracks.some(q=>q.path.way===way));
            report('接軌 '+x+' m',ways.join(' / '),tracks.length,missing);
          };
          if(south){
            joined(176,33.87,[1061049207,1061049228]);
            joined(200,32.805,[1061049228,1061049206]);
            for(const x of [190,220,250]){
              const tracks=t.yardRails1221(at+x).filter(q=>30<q.delta+off(x)&&q.delta+off(x)<35);
              // +200 到 +244.83 另有 1061049206 盡頭股，兩條都應存在且各一條。
              const expected=x===220?[1061049228,1061049206]:[1061049228];
              const ok=tracks.length===expected.length&&expected.every(way=>tracks.some(q=>q.path.way===way&&has(x,q.delta)));
              report('外側線逐股 '+x+' m',expected.join(' / '),tracks.length,ok?[]:[x]);
            }
          }else{
            joined(30,36.425,[1061049223,1061049192]);
            joined(72,32.2,[1061049223,1061049243]);
            joined(132,25.58,[1061049243,1061049213]);
            const split=t.yardRails1221(at+60).filter(q=>q.path.way===1061049223||q.path.way===1061049243);
            const distinct=[...new Set(split.map(q=>q.delta.toFixed(3)))];
            report('岔尖前仍有兩股','1061049223 / 1061049243',distinct.length,distinct.length===2&&has(60,32.415)&&has(60,33.407)?[]:[60]);
          }
        }
        if(code==='5070'){
          const branch=t.southBranches.find(p=>p.way===967673970),a=branch[0];
          const s=at+(id.endsWith('-a')?48.49:-48.66),f=t.style.crossSection(s);
          const joined=t.yardRails1221(s).filter(p=>Math.hypot(f.x+p.delta*f.cs-a.x,f.z-p.delta*f.sn-a.z)<.002);
          report('專用線岔尖',branch.way,joined.length,joined.length===1?[]:['非單一接點']);
        }
        if(code==='5120'){
          // 遠側為進盤股，實拍證實只有靠月台短股有止衝擋。
          report('枋寮轉盤進盤口',101917171,tables,tables===1&&!seen.has(101917171)?[]:['轉盤缺失、重複或入口被堵住']);
        }
        const wayCounts={
          '4270':[],
          '5130':[[1078425811,2],[1078425813,2],[1078425814,2],[1328393272,1],[1271030654,1]],
          '5070':[[967673963,1],[967673964,1],[967673965,1],[967673966,1],[1054641871,1]],
          '5120':[[1054705378,1],[1054705375,1],[1054705374,1],[1054705377,1]],
          '4120':[[1061049206,1],[1061049213,1]],
          '4200':[[1061049291,1],[1061049292,1]],'4330':[[1228836679,2]]
        };
        for(const [way,count]of wayCounts[code])report('止衝擋',way,seen.get(way)||0,seen.get(way)===count?[]:['應為'+count]);
      }
    }
  }
  console.log(id,'檢查',checks.length,'異常',errors.length);
}
if(!checks.length)throw Error('未執行測試');
if(ids.length===8&&visits.size!==stations.length*4)throw Error('未跑齊兩模式雙向');
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff站碼,站名,線別,站間序,到發,模式,項目,圖徵,檢查次數,異常\n'+checks.map(row=>row.join(',')).join('\n')+'\n');
if(errors.length){for(const row of errors)console.error(row.join(','));process.exitCode=1;}
