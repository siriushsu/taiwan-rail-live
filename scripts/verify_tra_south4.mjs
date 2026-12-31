// 南段車站逐場景驗收。從實際 Three.js 軌頂與止衝擋取樣，分別跑駕駛和列車模式。
// node --no-warnings scripts/verify_tra_south4.mjs [--csv 路徑] [--oblique 斜交量測表路徑] [tra-pingtung ...]
import fs from 'node:fs';
import {open,journey,trio,data,slice,REACH,value,dirIds} from './check_drive_platforms.mjs';
import {southYard} from '../ride/tra/runtime/trip/south-yard.mjs';

const stations=new Set('4050 4080 4100 4120 4150 4170 4200 4270 4272 4300 4310 4330 4460 5070 5090 5120 5130 5190'.split(' '));
const rows=[],errors=[],visits=new Set(),covered=new Map();
function report(key,way,count,missing,conflict=[]) {
  const row=[...key,way,count,missing.join(' '),conflict.join(' ')];
  rows.push(row);
  if(!count||missing.length||conflict.length)errors.push(row);
}
function trackMeshes(list) {
  const meshes=[];
  for(const g of list)if(g.name==='section')g.traverseVisible(m=>{
    if(m.isMesh&&m.name==='rail')meshes.push(m);
  });
  return meshes;
}
// 斜交專用線的半截面距離會放大，須乘回兩股夾角餘弦。每十公尺量一次實體網格。
const oblique=[];
function checkOblique(t,home,meshes,key) {
  const rev=t.id.endsWith('-b');
  const path=t.southBranches.find(p=>p.way===967673970);
  const {cuts}=slice(meshes,t,home,85,5,-3,3);
  const sign=rev?-1:1;
  for(let n=-60;n<=10;n+=10){
   const x=sign*n,h=t.style.crossSection(home+x),u=p=>-(p.x-h.x)*h.sn-(p.z-h.z)*h.cs,d=p=>(p.x-h.x)*h.cs-(p.z-h.z)*h.sn;
   const j=path.findIndex(p=>u(p)*sign<=0);if(j<=0)throw Error('南州斜軌未覆蓋斷面 '+x);
   const a=path[j-1],b=path[j],r=-u(a)/(u(b)-u(a)),at=d(a)+(d(b)-d(a))*r,c=Math.abs(u(a)-u(b))/Math.hypot(d(a)-d(b),u(a)-u(b));
   const widths=[];for(const [l,q]of cuts[(REACH+x)/5].sort((a,b)=>a[0]-b[0])){
    if(Math.abs(l-at)>1.5)continue;const last=widths.at(-1);if(last&&last[1]+.003>=l)last[1]=Math.max(last[1],q);else widths.push([l,q])
   }
   if(widths.length!==2)throw Error(JSON.stringify({x,at,widths}));
   const [[f,g],[m,z]]=widths,center=(f+g+m+z)/4,gauge=c*(m-g);
   if(Math.abs(center-at)>.07||Math.abs(gauge-1.067)>.015)throw Error(JSON.stringify({center,at,gauge}));
   oblique.push([...key,x,...[at,Math.acos(c)*180/Math.PI,center,gauge,(g-f)*c,(z-m)*c].map(v=>v.toFixed(4))]);
  }
}

function checkBranches(t,key,meshes) {
  // 廠內股道轉彎近直角，應沿各軌本身切面量，不能套用與幹線平行的軌距。
  const vertices=new Map();
  for(const m of meshes) {
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=Math.floor(x);
      if(!vertices.has(k))vertices.set(k,[]);
      vertices.get(k).push([x,y,z]);
    }
  }
  const contains=(x,y,z)=>{
    for(let k=Math.floor(x-.015);k<=Math.floor(x+.015);k++){
      if(vertices.get(k)?.some(([u,v,w])=>Math.hypot(x-u,y-v,z-w)<.015))return true;
    }
    return false;
  };
  for(const branch of t.southBranches) {
    const bad=[];
    for(const p of branch)for(const d of [-.6015,-.5335,.5335,.6015]) {
      if(!contains(p.x+p.cs*d,p.y+.002,p.z-p.sn*d))bad.push(p.s.toFixed(1)+'/'+d);
    }
    report(key,branch.way,branch.length*4,bad);
  }
}

for(const id of dirIds.filter(v=>/^tra-(west-south|pingtung|south-link|shalun)-/.test(v))) {
  const last=data(id).legs.length-1;
  const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for(const game of [true,false]){
    const q=process.env.RAIL_TEST_QUALITY;
    const params=q?'&phone78=0'+(q==='low'||q==='full'?'&quality='+q:''):'';
    const p=open((game?url:url.replace('&drive=1',''))+params,game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for(let i=0;i<=last;i++) {
      const t=p.trip(i);
      if(!stations.has(t.a.code)&&!stations.has(t.b.code))continue;
      const {list,draw}=await p.build(t,{rails:true});
      const paths=southYard(t),decks=paths.length?await p.build(t,{detail:true}):[];
      const wanted=new Map(),found=new Map();
      for(const q of paths)if(q.stop)wanted.set(q.way,q.stop===3?2:1);
      for(const q of t.southPosts||[])wanted.set(q.way,1+(wanted.get(q.way)||0));
      for(const end of [0,1]) {
        const st=end?t.b:t.a;
        if(!stations.has(st.code))continue;
        const key=[id,i,end,st.name,game?'開車遊戲':'列車模式'],home=end*t.length;
        const current=paths.filter(q=>q.end===end);
        const spans=new Map();
        for(const shift of [-450,450,-80,80,0]) {
          draw(home+shift);
          const count=new Map();
          for(const group of list)group.traverseVisible(m=>{
            const way=m.userData?.bufferWay;
            if(way&&m.name==='line-end'&&m.geometry.attributes.position.count>=180)count.set(way,(count.get(way)||0)+1);
          });
          for(const [way,n]of count)found.set(way,Math.max(n,found.get(way)||0));
          const meshes=trackMeshes(list);
          if(!shift&&!meshes.length)errors.push([...key,'未載入鋼軌']);
          if(!shift&&((st.code==='5070')||(st.code==='4270'&&(id.includes('west-south')||id==='tra-shalun-a')))){
            if(!t.southBranches?.length)errors.push([...key,'轉彎側線未載入']);
            else {
              checkBranches(t,key,meshes);
              if(st.code==='5070')checkOblique(t,home,meshes,key);
            }
          }
          if(current.length&&shift%450===0)spans.set(shift,slice(meshes,t,home+shift,100,2,-12,2).cuts);
        }
        visits.add(key.join('/'));
        if(!covered.has(st.code))covered.set(st.code,new Set());
        covered.get(st.code).add(id.slice(-1)+game);
        if(!current.length)continue;
        const platform=slice(decks[end],t,home,100,2).cuts,edge=end?t.style.to:t.style.from;
        for(const path of current) {
          let total=0;const miss=[],conflict=[];
          for(let x=Math.ceil((path[0][0]+1-home)/2)*2;home+x<path.at(-1)[0]-1;x+=2) {
            const s=home+x,j=path.findIndex(q=>q[0]>=s),a=path[j-1],b=path[j],u=(s-a[0])/(b[0]-a[0]);
            const d=a[1]+(b[1]-a[1])*u-(t.stationOffset?.(s)??0),h=(a[2]||0)*(1-u)+(b[2]||0)*u;
            const shift=Math.abs(x)<=225?0:450*Math.sign(x);
            const bars=spans.get(shift)[(REACH+x-shift)/2]||[];
            if(![-.5675,.5675].every(v=>bars.some(([l,r,y])=>Math.abs(y-h)<.09&&l-.07<d+v&&d+v<r+.07)))miss.push(x);
            if(platform[(REACH+x)/2]?.some(([l,r,y])=>Math.abs(edge.h-y)<.09&&r-l>.16&&l<d+1.35&&r>d-1.35))conflict.push(x);
            total++;
          }
          report(key,path.way,total,miss,conflict);
        }
      }
      for(const [way,n]of wanted)if((found.get(way)||0)<n)errors.push([id,i,game,way,'止衝擋',n,found.get(way)||0]);
    }
  }
  console.log(id,'累計場景',visits.size,'補線',rows.length,'異常',errors.length);
}
if(!visits.size||!rows.length)throw Error('未執行測試');
// 即使補線資料被整段刪掉，也不能讓驗收因為沒有讀到該股而直接過關。
const expected={'tra-pingtung-a':70,'tra-pingtung-b':70,'tra-shalun-a':6,'tra-shalun-b':16,
  'tra-south-link-a':24,'tra-south-link-b':24,'tra-west-south-a':202,'tra-west-south-b':158};
for(const [id,total] of Object.entries(expected)){
  if(!dirIds.includes(id))continue;
  const measured=rows.filter(row=>row[0]===id).length;
  if(measured!==total)errors.push([id,'補線段數不符',measured,total]);
}
if(Object.keys(expected).every(id=>dirIds.includes(id))){
  if(visits.size!==144||new Set(rows.map(row=>row[5])).size!==87||oblique.length!==64)errors.push(['場景、圖徵或斜軌斷面數不符']);
  for(const code of stations)if(covered.get(code)?.size!==4)errors.push([code,'未跑齊兩模式雙向']);
}
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff路線,站間序,到站,站名,模式,圖徵,取樣數,異常,月台衝突m\n'+rows.map(v=>v.join(',')).join('\n')+'\n');
if(oblique.length)console.log('南州斜交軌距實測',oblique.length,'個斷面');
if(value('--oblique'))fs.writeFileSync(value('--oblique'),'\ufeff路線,站間,到站,站名,模式,里程,預測支線軌心,軌向與本線夾角,實測軌心,法向軌距,左軌軌頂寬,右軌軌頂寬\n'+oblique.map(v=>v.join(',')).join('\n')+'\n');
if(errors.length){for(const row of errors)console.error(row.join(','));process.exitCode=1;}
