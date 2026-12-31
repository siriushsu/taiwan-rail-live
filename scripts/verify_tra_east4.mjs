// node --no-warnings scripts/verify_tra_east4.mjs [--out /tmp/tra-east] [tra-south-link- ...]
// 每條路線實際建立列車、開車場景，畫到站心才取可見的軌頂。保留兩端、兩方向以及所有側線量測。
import fs from 'node:fs';
import {vertices} from './lib/ride_rail_vertices.mjs';
import assert from 'node:assert/strict';
import {open,journey,trio,data,dirIds,slice,REACH,value} from './check_drive_platforms.mjs';

const stations = new Set('6000 7000 7130 7190 7200 7250 7300 7360 6110 6160 6240 7060 7290 7336 6250 7160 7120 7230 7040 6070 6220 7332 6020 7030 7350 6050 7050 7070 7140'.split(' '));
const save=value('--out');
if(save)fs.mkdirSync(save,{recursive:true});
const hits=new Set(),errors=[];
let total=0, buffers=0, westCuts=0;
const westSpurs={
  6000:[598401928,598401929,598401952,598401953,598401988],
  7060:[1228832625,1228832626,1228832627,1228832628,1228832629]
};
const stopWays={
  6000:[598401928,598401929],7000:[1342634765],
  7060:[1228832625,1228832626,1228832627,1228832628,1228832659],7120:[1175165223,1175165224],
  7190:[519526791,593001240,593001243,593001244,593001245,593001245],
  7290:[1061049126,1061049126],7360:[1316259136,1316259137,1316259138]
};
// 兩條 68 mm 鋼軌，中心距 1.135 m。交叉或道岔若只剩部分軌頂則另記，不補算整股。
function railsAt(cut){
  const bands=[];
  for(const [l,r,h] of cut.sort((a,b)=>a[0]-b[0])){
    const last=bands.at(-1);
    if(last && l<last[1]+.004 && Math.abs(h-last[2])<.006)last[1]=Math.max(last[1],r);
    else bands.push([l,r,h]);
  }
  const bars=bands.filter(([l,r])=>r-l>.048&&r-l<.095);
  const centers=[];
  for(const [l,r,h] of bars){
    const mate=bars.find(([u,v,k])=>Math.abs((u+v-l-r)/2-1.135)<.055&&Math.abs(h-k)<.06);
    if(!mate)continue;
    const d=(l+r+mate[0]+mate[1])/4;
    if(!centers.some(x=>Math.abs(x-d)<.12))centers.push(+d.toFixed(3));
  }
  return centers;
}
const selected=dirIds.filter(id=>/^tra-(south-link|taitung|north-link|shenao|yilan|pingxi)-[ab]$/.test(id));
assert(selected.length,'未指定有效的東部路線');
for(const id of selected){
  const last=data(id).legs.length-1, {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  const out=[];
  for(const game of [true,false]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for(let i=0;i<=last;i++){
      const t=p.trip(i);
      if(![t.a,t.b].some(st=>stations.has(st.code)))continue;
      const {list,draw}=await p.build(t,{rails:true});
      for(const end of [0,1]){
        const {code,name}=end?t.b:t.a, at=end*t.length;
        if(!stations.has(code))continue;
        const tag=[id,i,name,end?'到':'發',game?'開車':'列車'].join(' ');
        hits.add([code,id.at(-1),game].join('/'));
        total++;
        draw(at);
        const rails=[];
        for(const o of list)if(o.name==='section')o.traverseVisible(m=>{if(m.isMesh&&m.name==='rail')rails.push(m)});
        const {cuts}=slice(rails,t,at,360,2,-6,6);
        const sample=x=>railsAt(cuts[(REACH+x)/2]);
        const row={id,i,end,code,name,game,way:t.style.at(at).way,sampled:[]};
        for(let x=-100;x<=100;x+=10){
          const [e,n]=t.position(at+x),h=t.style.crossSection(at+x);
          row.sampled.push([x,e,n,h.cs,h.sn,sample(x)]);
        }
        const center=row.sampled[10][5],stops=[];
        for(const q of t.surfaceRails||[]){
          if(q.stop&1)stops.push([q.way,q[0][0]-at,q[0][1]]);
          if(q.stop&2)stops.push([q.way,q.at(-1)[0]-at,q.at(-1)[1]]);
        }
        row.stops=stops.filter(([,s])=>Math.abs(s)<900);
        out.push(row);
        if(!center.length)errors.push([tag,'站心無軌頂']);
        const expected={7130:18,7190:11,7200:4,7250:3,7300:4,7360:7}[code];
        if(expected && center.length!==expected)errors.push([tag,'站心',center,expected]);
        if(code==='7060'||code==='6000'){
          const ids=code==='7060'?[1228832625,1228832626,1228832627]:[598401928,598401929];
          for(const way of ids){
            const lane=t.yardRails1221(at).filter(r=>r.path.way===way);
            if(lane.length!==1 || !center.some(d=>Math.abs(d-lane[0].delta)<.12))
              errors.push([tag,'西側盡頭股未畫到站心',way]);
          }
        }
        if(code==='7000'){
          // 593232403 與 593232404 在岔口接近一個軌距，內側軌頂互裁。
          // 報表仍列一般完整配對值，另外檢查岔前兩股和站心四條軌頂的可見部分。
          const branch=t.yardRails1221(at).filter(r=>[593232403,593232404].includes(r.path.way));
          if(branch.length!==2)errors.push([tag,'花蓮場線未到站心',branch.length]);
          const cut=cuts[REACH/2];
          for(const {path,delta} of branch)for(const off of [-.5675,.5675]){
            const d=delta+off;
            if(!cut.some(([l,r,h])=>l<d+.015 && r>d-.015 && Math.abs(h)<.05))
              errors.push([tag,'花蓮交叉軌頂',path.way,d]);
          }
          const x=id.endsWith('-a')?-40:40, fork=sample(x);
          for(const {path,delta} of t.yardRails1221(at+x)){
            if([593232403,593232404,1342634765].includes(path.way)&&!fork.some(d=>Math.abs(d-delta)<.2))
              errors.push([tag,'花蓮岔前軌頂',path.way,x,delta]);
          }
        }
        if(code==='6000'){
          const decks=await p.build(p.trip(i),{detail:true});
          const surface=slice(decks[end],t,at,40,2).cuts, height=(end?t.style.to:t.style.from).h;
          const [l,r]=id==='tra-taitung-a'?[-20,32]:[-17,35];
          for(let s=-120;s<=120;s+=2){
            const a=sample(s).filter(x=>x>l&&x<r);
            const floors=surface[(REACH+s)/2].filter(([l,r,h])=>Math.abs(h-height)<.05);
            if(!floors.length || a.some(d=>floors.some(([l,r])=>r>d-1.35&&l<d+1.35)))
              errors.push([tag,'臺東月台與客用股淨距',s,a]);
            if(a.length!==6 || a.some((d,j)=>j&&d-a[j-1]<3))errors.push([tag,'臺東客用股',s,a]);
          }
        }
        if(stopWays[code]){
          const ids=stopWays[code];
          const actual=row.stops.map(([w])=>w).filter(w=>ids.includes(w)).sort();
          if(ids.join()!==actual.join())errors.push([tag,'車擋資料',actual,ids]);
          // 每次畫到盡頭所在區塊，再讀可見的止衝擋模型。兩端車擋須同時在場。
          const counts=new Map();
          for(const [way,s] of row.stops){
            if(!ids.includes(way))continue;
            draw(at+s);
            const visible=new Map();
            for(const g of list)g.traverseVisible(m=>{
              const w=m.userData?.bufferWay;
              if(m.isMesh&&m.name==='line-end'&&ids.includes(w)&&m.geometry.attributes.position.count>=180)
                visible.set(w,(visible.get(w)??0)+1);
            });
            for(const [w,n] of visible)counts.set(w,Math.max(n,counts.get(w)??0));
          }
          row.buffers=[...counts].flatMap(([w,n])=>Array(n).fill(w)).sort();
          if(ids.join()!==row.buffers.join())errors.push([tag,'車擋模型',row.buffers,ids]);
          buffers+=row.buffers.length;
        }
        if(westSpurs[code]){
          // 站外長股有一段不在站心切面的里程範圍，沿全股每 2 m 載入兩側軌頂。
          const batches=new Map();
          for(const way of westSpurs[code]){
            const paths=t.surfaceRails.filter(q=>q.way===way);
            if(paths.length!==1){errors.push([tag,'西側場線重複或缺漏',way,paths.length]);continue;}
            const path=paths[0];
            for(let s=2*Math.ceil(path[0][0]/2);s<=path.at(-1)[0];s+=2){
              const k=Math.floor((s-at)/180);
              if(!batches.has(k)){draw(at+(k+.5)*180);batches.set(k,vertices(list));}
              const hit=batches.get(k), h=t.style.crossSection(s);
              const line=t.yardRails1221(s,h).find(q=>q.path===path);
              const near=d=>hit(h.x+h.cs*d,h.y+.002+(line.rise??0),h.z-h.sn*d)<.09;
              if(!line||!near(line.delta-.5675)||!near(line.delta+.5675))
                errors.push([tag,'西側場線軌頂',way,s-at]);
              westCuts++;
            }
          }
        }
      }
    }
  }
  if(save)fs.writeFileSync(save+'/'+id+'.json',JSON.stringify(out));
  console.log(id,out.length,'場景',errors.length,'項異常');
}
if(selected.length===12){
  for(const code of stations)for(const d of ['a','b'])for(const game of [true,false]){
    const key=[code,d,game].join('/');
    if(!hits.has(key))errors.push([key,'缺場景']);
  }
}
if(save)fs.writeFileSync(save+'/issues.json',JSON.stringify(errors,null,2));
console.log(total,'場景，方向與模式組合',hits.size,'車擋',buffers,'西側斷面',westCuts,'異常',errors.length);
if(errors.length){ console.error(errors.slice(0,16));process.exitCode=1; }
