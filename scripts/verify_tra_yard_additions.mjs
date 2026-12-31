// 從列車模式和駕駛遊戲的實際 section 量補線兩根鋼軌的軌頂，另量月台是否穿軌與止衝擋。
import fs from 'node:fs';
import {open,journey,trio,data,slice,REACH,value,dirIds} from './check_drive_platforms.mjs';
import {westRails} from '../ride/tra/runtime/trip/west-rails.mjs';
import {yards} from '../ride/tra/runtime/trip/north-data.mjs';

// 舊驗收逐列保留。南樹林、新富、北新竹改用同圖徵完整場線時，重算原範圍的橫距。
// 全長及場外車擋另由 verify_tra_north_yards.mjs 驗證。
function reference(t,old) {
 const st=old.end?t.b:t.a, line=yards[t.id+'/'+st.code]?.find(([way])=>way===old.way);
 if(!line)return old;
 const [way,stop,points]=line, path=points.map(([x,d])=>[x+old.end*t.length,d]);
 return Object.assign(path,{way,stop,end:old.end});
}
const rows=[],bad=[];
let checked=0;
function at(path,s){
 if(s<path[0][0]||s>path.at(-1)[0])return null;
 const j=Math.max(1,path.findIndex(p=>p[0]>=s)), a=path[j-1],b=path[j];
 return a[1]+(s-a[0])*(b[1]-a[1])/(b[0]-a[0]);
}
for(const id of dirIds.filter(x=>x.startsWith('tra-'))){
 const last=data(id).legs.length-1;
 const focus=Array.from({length:last+1},(_,i)=>i).filter(i=>westRails({id,i,length:1}).length||id==='tra-west-north-a'&&!i||id==='tra-west-north-b'&&i===last);
 if(!focus.length)continue;
 for(const i of focus)checked+=westRails({id,i,length:1}).length;
 const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
 for(const game of [true,false]){
 const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
 for(const i of focus){
  const t=p.trip(i),{list,draw}=await p.build(t,{rails:true}),decks=await p.build(t,{detail:true}),paths=westRails(t).map(q=>reference(t,q));
  const wanted=new Map(),found=new Map();
  for(const q of paths)if(q.stop)wanted.set(q.way,q.stop===3?2:1);
  for(const way of t.undergroundYards?.['0900']?.ways??[])wanted.set(way,1);
  for(const end of [0,1]){
   const s=end*t.length,st=end?t.b:t.a,e=end?t.style.to:t.style.from;
   const current=paths.filter(p=>p.end===end);
   if(!current.length&&st.code!=='0900')continue;
   for(const u of [s-385,s+385,s]){
    draw(u);
    const count=new Map();
    for(const g of list)g.traverseVisible(m=>{
     const way=m.userData?.bufferWay;
     if(m.name==='line-end'&&way&&m.geometry.attributes.position.count>=180)count.set(way,(count.get(way)??0)+1);
    });
    for(const [k,v]of count)found.set(k,Math.max(found.get(k)??0,v));
   }
   // 站場常有完全不經站心的短軌，往兩端再走 350 m 檢查接軌，不能只看月台中間。
   const spans=new Map();
   for(const y of [-350,350,0]){
    draw(s+y);
    const mesh=[];
    for(const g of list)if(g.name==='section')g.traverseVisible(m=>{if(m.name==='rail'&&m.isMesh)mesh.push(m)});
    spans.set(y,slice(mesh,t,s+y,98,2,-.14).cuts);
   }
   const platform=slice(decks[end],t,s,98,2).cuts;
   for(const path of current){
    let total=0,miss=[],conflict=[];
    for(let x=-520;x<=520;x+=2){
     const y=at(path,s+x);if(y==null||s+x-path[0][0]<1||path.at(-1)[0]-s-x<1)continue;
     const d=y-(t.stationOffset?.(s+x)??0),j=(REACH+x)/2,shift=Math.abs(x)<=190?0:Math.sign(x)*350;
     total++;
     const bars=spans.get(shift)[j-shift/2].filter(([l,r,h])=>Math.abs(h)<.08);
     const ok=[-.5675,.5675].every(a=>bars.some(([l,u])=>d+a>l-.07&&d+a<u+.07));
     if(!ok)miss.push(x);
     if(platform[j]?.some(([l,r,h])=>Math.abs(e.h-h)<.09&&r-l>.16&&l<d+1.35&&r>d-1.35))conflict.push(x);
    }
    const row=[id,i,end,st.name,game?'開車遊戲':'列車模式',path.way??'',at(path,s)?.toFixed(2)??"",Math.round(path[0][0]-s),Math.round(path.at(-1)[0]-s),total,miss.join(' '),conflict.join(' ')];
    rows.push(row);
    if(!total||miss.length||conflict.length)bad.push(row);
   }
  }
  for(const [k,v] of wanted)if((found.get(k)??0)<v)bad.push([id,i,game,k,'車擋',v,found.get(k)??0]);
 }
 }
}
console.log('量測',rows.length,'異常',bad.length);
if(rows.length!==2*checked)throw Error('補線數與兩模式應有段數不符');
if(bad.length){for(const row of bad)console.error(row.join(','));process.exitCode=1;}
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff路線,站間序,到站,站名,模式,圖徵,未偏移橫距m,起點m,終點m,斷面數,異常里程m,月台衝突m\n'+rows.map(r=>r.join(',')).join('\n')+'\n');
