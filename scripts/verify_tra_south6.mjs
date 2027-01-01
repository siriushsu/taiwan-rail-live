// 站場實際網格，兩方向、兩模式。南州站心斜股另見 verify_tra_south4，渡線兩端另見 verify_tra_south5。
// node --no-warnings scripts/verify_tra_south6.mjs --csv /tmp/south6.csv
import fs from 'node:fs';
import {open,journey,trio,data,slice,REACH,value,dirIds} from './check_drive_platforms.mjs';

const stations=['4050','4100','4120','4200','4270','4272','4290','4300','4330','5070','5120','5190'];
const outputs=[],failures=[],visits=new Set(),directions=new Set();
const ids=dirIds.filter(id=>/^tra-(west-south|pingtung|south-link|shalun)-/.test(id));
for(const id of ids){
  const last=data(id).legs.length-1,{url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  const north=id.endsWith('-b');
  for(const game of [true,false]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for(let i=0;i<=last;i++){
      const t=p.trip(i);
      if(![t.a,t.b].some(st=>stations.includes(st.code)))continue;
      const {list,draw}=await p.build(t,{rails:true});
      for(const end of [0,1]){
        const {code,name}=end?t.b:t.a,home=t.length*end;
        if(!stations.includes(code))continue;
        const key=[code,name,id,i,end?'到':'發',game?'駕駛':'列車'];
        visits.add(key.join('/'));directions.add([code,north,game].join('/'));
        const report=(what,way,n,bad=[])=>{
          const row=[...key,what,way,n,bad.join(' ')];
          outputs.push(row);
          if(!n||bad.length)failures.push(row);
        };
        const seen=new Map(),samples=new Map();
        let table;
        for(const shift of t.endSidings?.length?[-280,280,0]:[0]){
          draw(home+shift);
          const meshes=[],counts=new Map();
          for(const g of list)g.traverseVisible(m=>{
            if(g.name==='section'&&m.isMesh&&m.name==='rail')meshes.push(m);
            if(m.name==='fangliao-turntable'&&!shift)table=m.userData.turntable;
            const way=m.userData?.bufferWay;
            if(m.name==='line-end'&&way)counts.set(way,(counts.get(way)||0)+1);
          });
          for(const [way,n]of counts)seen.set(way,Math.max(n,seen.get(way)||0));
          const cut=slice(meshes,t,home+shift,88,2,-3,3).cuts;
          for(let x=-210;x<=210;x+=2)samples.set(x+shift,cut[(REACH+x)/2]);
        }
        function has(x,d,h=0){
          return [-.5675,.5675].every(v=>samples.get(x)?.some(([l,r,y])=>l-.06<d+v&&d+v<r+.06&&Math.abs(y-h)<.1));
        }
        const gaps=[];
        for(let x=-100;x<=100;x+=10)if(!has(x,0))gaps.push(x);
        // 沙崙為盡頭，只驗營運方向，另表列出越過圖面末端的車尾空間。
        if(code==='4272'){
          const missing=gaps.filter(x=>north?x>=0:x<=0);
          report('向長榮大學本線','',11,missing);
          const beyond=Array.from({length:7},(_,j)=>(north?-1:1)*(40+j*10));
          const still=beyond.filter(x=>has(x,0));
          report('圖示終端外 7 處仍有軌頂的里程 m（含長車留設）',still.join(' / '),beyond.length);
        }else report('本車股道','',21,gaps);
        if(code==='5120'){
          const path=t.surfaceRails.find(p=>p.way===101917171);
          const [s,d]=path.at(north?-1:0),f=t.style.crossSection(s);
          const a=f.x+d*f.cs,b=f.z-d*f.sn;
          const bad=[];
          if(!table||table.radius<10||table.radius>10.3)bad.push('轉盤網格');
          else if(Math.abs(Math.hypot(a-table.x,b-table.z)-table.radius)>.01)bad.push('盤緣');
          if(path.stop||seen.has(path.way))bad.push('入盤車擋');
          if(seen.get(1054705378)!==1)bad.push('短股車擋');
          if(!has(north?90:-90,north?37.57:-37.52))bad.push('缺進盤線');
          report('枋寮進盤及短股','101917171 / 1054705378',4,bad);
        }
        const wanted={
          '5070':[1054690458,1436786008],'4100':[1061049121,1061049415],
          '4200':north?[1061049288]:[1061049294,1061049288],
          '4330':[1228836680,1228836681],'4120':north?[]:[1061049189,1061049192]
        }[code]||[];
        for(const way of wanted){
          const link=t.endSidings?.find(p=>p.way===way);
          const bad=[];let total=0;
          if(!link)bad.push('無線形');
          if(seen.get(way)!==1)bad.push('止衝擋數量'+(seen.get(way)||0));
          if(link){
            const {line,front}=link;
            const from=line[0][0]-home,to=line.at(-1)[0]-home;
            if(['5070','4100'].includes(code)||way===1061049288){
              const [s,d,h=0]=line.at(front?-1:0);
              const connected=t.yardRails1221(s).filter(p=>Math.abs(p.delta-d)<.002&&Math.abs(p.rise-h)<.002);
              if(connected.length!==2)bad.push('岔尖'+connected.length);
            }
            for(let x=2*Math.ceil((Math.max(-410,from)+1)/2);x<Math.min(410,to)-1;x+=2){
              const j=line.findIndex(p=>p[0]>=home+x),[a,d,h=0]=line[j-1],[b,e,k=0]=line[j],u=(home+x-a)/(b-a);
              total++;
              if(!has(x,d+(e-d)*u-(t.stationOffset?.(home+x)??0),h+(k-h)*u))bad.push(x);
            }
          }
          report('側線及車擋',way,total,bad);
        }
        if(code==='4200'){
          if(north){
            const outer=t.yardRails1221(home-298).filter(q=>Math.abs(q.delta+13.7)<.35);
            report('永康站南端盡頭股不重複',161507832,outer.length,outer.length===1&&outer[0].path.way===161507832&&has(-298,outer[0].delta)?[]:['短股']);
            const both=t.yardRails1221(home+50).filter(q=>q.delta<-33&&q.delta>-34);
            const join=t.yardRails1221(home+52.02).filter(q=>q.delta<-33&&q.delta>-34);
            const good=both.length===2&&Math.abs(both[0].delta-both[1].delta)>.12&&both.every(q=>has(50,q.delta))&&
              join.length===2&&Math.abs(join[0].delta-join[1].delta)<.002;
            report('永康北上 +50 m 分股及 +52.02 m 共點','1061049292 / 161507829',2,good?[]:['岔尖']);
          }else{
            // -80 m 在實際岔出點下游約 29 公分。軌頂在這裡重疊，須逐線查兩側軌面。
            const split=t.yardRails1221(home-80).filter(q=>q.path.way===1061049291||q.path.way===161507829);
            const found=split.length===2&&split.every(q=>has(-80,q.delta))&&Math.abs(split[0].delta-split[1].delta)<.06;
            report('永康南下 −80 m 相鄰軌頂','1061049291 / 161507829',split.length,found?[]:['軌頂']);
            for(const x of [-107.50,-80.29,-52.73,144.58]){
              const at=t.yardRails1221(home+x),tip=at.find(q=>q.path.way===161507829);
              const peers=tip?at.filter(q=>Math.abs(q.delta-tip.delta)<.002&&Math.abs(q.rise-tip.rise)<.002):[];
              report('永康外股共點 '+x,161507829,peers.length,peers.length===(x===-52.73?3:2)?[]:['共點數']);
            }
          }
        }
        if(code==='4270'&&id==='tra-west-south-a'){
          const pair=t.yardRails1221(home+60).filter(q=>q.delta<-8&&q.delta>-10);
          const ok=pair.length===2&&pair.every(q=>has(60,q.delta))&&Math.abs(pair[0].delta-pair[1].delta)>.9;
          report('中洲南下 +60 m 雙股軌頂','365319131 / 92204062',pair.length,ok?[]:['軌頂']);
        }
      }
    }
  }
  console.log(id,'到發場景',visits.size,'檢查',outputs.length,'異常',failures.length);
}
if(!visits.size||ids.length===8&&(visits.size!==96||directions.size!==stations.length*4))throw Error('未跑齊兩模式雙向');
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff站碼,站名,路線,站間序,到發,模式,檢查項目,圖徵或里程,檢查數量,異常\n'+outputs.map(a=>a.join(',')).join('\n')+'\n');
if(failures.length){
  for(const row of failures)console.error(row.join(','));
  process.exitCode=1;
}
