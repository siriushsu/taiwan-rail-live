// 從列車模式和駕駛遊戲的實際 section 量補線兩根鋼軌的軌頂，另量月台是否穿軌與止衝擋。
import fs from 'node:fs';
import {open,journey,trio,data,slice,REACH,value,dirIds} from './check_drive_platforms.mjs';
import {centralYard} from '../ride/tra/runtime/trip/central-yard.mjs';
import {tops} from './lib/rail_top_cuts.mjs';
const rows=[],bad=[],posts=[];
// 固定驗收範圍，不能由「本次程式有沒有傳回股道」來決定是否驗它。
// 各站間依序是新增折線數、車擋實見數。兩種模式分開跑。
const expected={
 'tra-chengzhui-a':{0:[1,2]},
 'tra-chengzhui-b':{0:[0,2]},
 'tra-coast-a':{2:[2,2],3:[2,2],4:[5,0],5:[5,0],6:[1,0],7:[1,0],9:[0,3],10:[1,3],11:[0,1],12:[0,1],15:[0,2],16:[12,5]},
 'tra-coast-b':{0:[14,5],1:[3,2],4:[1,1],5:[1,1],6:[0,3],7:[0,3],9:[1,0],10:[1,0],11:[4,0],12:[4,0],13:[2,2],14:[3,2],15:[1,0]},
 'tra-jiji-a':{0:[1,0],1:[2,0],2:[2,0],3:[0,0],4:[2,2],5:[10,5]},
 'tra-jiji-b':{0:[10,5],1:[2,2],2:[0,0],3:[2,0],4:[2,0]},
 'tra-mountain-a':{2:[1,1],3:[1,1],4:[0,1],5:[1,1],6:[1,0],7:[1,0],8:[1,0],18:[16,9],19:[16,9],20:[4,2],21:[14,5]},
 'tra-mountain-b':{0:[15,5],1:[4,2],2:[15,8],3:[15,8],13:[1,0],14:[1,0],15:[1,0],16:[1,1],17:[0,1],18:[1,1],19:[1,1]},
 'tra-west-south-a':{0:[12,3],4:[0,1],5:[0,1],6:[0,2],7:[1,4],8:[1,2],9:[0,1],10:[1,2],11:[1,1]},
 'tra-west-south-b':{33:[0,1],34:[0,2],35:[0,1],36:[0,1],37:[2,3],38:[2,2],39:[0,1],40:[0,1],44:[11,3]},
};
let seams=0;
let checked=0;
function at(path,s,k=1){
 if(s<path[0][0]||s>path.at(-1)[0])return null;
 const j=Math.max(1,path.findIndex(p=>p[0]>=s)), a=path[j-1],b=path[j];
 return a[k]+(s-a[0])*(b[k]-a[k])/(b[0]-a[0]);
}
for(const id of dirIds.filter(x=>expected[x])){
 const last=data(id).legs.length-1;
 const focus=Object.keys(expected[id]).map(Number);
 for(const i of focus)checked+=expected[id][i][0];
 const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
 for(const game of [true,false]){
 const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
 for(const i of focus){
  const t=p.trip(i),{list,draw}=await p.build(t,{rails:true}),decks=await p.build(t,{detail:true}),paths=centralYard(t);
  const wanted=new Map(),found=new Map();
  const want=(k,n)=>wanted.set(k,(wanted.get(k)??0)+n);
  for(const q of paths)if(q.stop)want(q.way,q.stop===3?2:1);
  for(const q of t.centralPosts??[])want(q.way,1);
  const [lines,stops]=expected[id][i];
  if(paths.length!==lines || [...wanted.values()].reduce((u,v)=>u+v,0)!==stops)bad.push([id,i,game,'補線或車擋數量錯誤']);
  for(const end of [0,1]){
   const s=end*t.length,st=end?t.b:t.a,e=end?t.style.to:t.style.from;
   const current=paths.filter(p=>p.end===end);
   if(st.code==='3433' || (id==='tra-coast-a'&&st.code==='3360') || (id==='tra-jiji-a'&&st.code==='3430')) {
    draw(s);
    const sections=list.filter(g=>g.name==='section');
    const points=st.code==='3433' ? [[0,-60.395],[7,-67.866],[16,-79.345]]
      : st.code==='3430' ? [[-.001,-4.5682],[0,-4.5682],[.001,-4.5682]]
      : [[-.1,12.55],[0,12.554],[.1,12.558],[1.169,12.6],[1.171,12.6]];
    const sign=st.code==='3433'&&id.endsWith('-b')?-1:1;
    for(const [x,d]of points){
     const bars=tops(t,s+x*sign,sections);
     if(![-.5675,.5675].every(o=>bars.some(([b])=>Math.abs(b-d*sign-o)<.06)))bad.push([id,i,game,st.name,'接縫',x,d]);
     seams++;
    }
   }
   if(!current.length&&!t.centralPosts?.some(q=>q.end===end))continue;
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
   if(!current.length)continue;
   const spans=new Map();
   for(const y of [-350,350,0]){
    draw(s+y);
    const mesh=[];
    for(const g of list)if(g.name==='section')g.traverseVisible(m=>{if(m.name==='rail'&&m.isMesh)mesh.push(m)});
    spans.set(y,slice(mesh,t,s+y,240,2,-1.3).cuts);
   }
   const platform=slice(decks[end],t,s,240,2).cuts;
   for(const path of current){
    let total=0,miss=[],conflict=[];
    for(let x=-520;x<=520;x+=2){
     const y=at(path,s+x);if(y==null||s+x-path[0][0]<1||path.at(-1)[0]-s-x<1)continue;
     const d=y-(t.stationOffset?.(s+x)??0),j=(REACH+x)/2,shift=Math.abs(x)<=190?0:Math.sign(x)*350;
     total++;
     const bars=spans.get(shift)[j-shift/2].filter(([l,r,h])=>Math.abs(h-at(path,s+x,2))<.08);
     const ok=[-.5675,.5675].every(a=>bars.some(([l,u])=>d+a>l-.07&&d+a<u+.07));
     if(!ok)miss.push(x);
     if(platform[j]?.some(([l,r,h])=>Math.abs(e.h-h)<.09&&r-l>.16&&l<d+1.35&&r>d-1.35))conflict.push(x);
    }
    const row=[id,i,end,st.name,game?'開車遊戲':'列車模式',path.way??'',at(path,s)?.toFixed(2)??"",Math.round(path[0][0]-s),Math.round(path.at(-1)[0]-s),total,miss.join(' '),conflict.join(' ')];
    rows.push(row);
    if(!total||miss.length||conflict.length)bad.push(row);
   }
  }
  for(const [k,v] of wanted) {
   const actual=found.get(k)??0,rec=[id,i,game?'開車遊戲':'列車模式',k,v,actual];
   posts.push(rec);
   if(actual!==v)bad.push(['車擋',...rec]);
  }
 }
 }
}
console.log('量測',rows.length,'車擋',posts.reduce((z,p)=>z+p[5],0),'接縫',seams,'異常',bad.length);
if(!rows.length&&!posts.length)throw Error('沒有建立任何中部場景');
if(rows.length!==2*checked)throw Error('補線數與兩模式應有段數不符');
if(bad.length){for(const row of bad)console.error(row.join(','));process.exitCode=1;}
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff路線,站間序,到站,站名,模式,圖徵,未偏移橫距m,起點m,終點m,斷面數,異常里程m,月台衝突m\n'+rows.map(r=>r.join(',')).join('\n')+'\n');
if(value('--csv'))fs.writeFileSync(value('--csv').replace(/\.csv$/,'')+'-posts.csv','\ufeff路線,站間序,模式,圖徵,車擋數,場景實見\n'+posts.map(r=>r.join(',')).join('\n')+'\n');
