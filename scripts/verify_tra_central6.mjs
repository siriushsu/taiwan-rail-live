// node scripts/verify_tra_central6.mjs [--csv 中部實測.csv] [--stations 中部18站兩向鋼軌.csv]
// 白沙屯兩座島式月台的五股及站南工務線，后里、二水沿本車股的法向切面複測。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {open,journey,trio,data,slice,REACH,value} from './check_drive_platforms.mjs';
import {tops} from './lib/rail_top_cuts.mjs';

const cases=[
  ['tra-coast-a',[4,5],'2150'],['tra-coast-b',[11,12],'2150'],
  ['tra-mountain-a',[7,8],'3220'],['tra-mountain-b',[13,14],'3220'],
  ['tra-west-south-b',[37,38],'3430']
];
const rows=[];
let scenes=0,positions=0,maxStep=0;
for(const [id,legs,code] of cases){
  const last=data(id).legs.length-1,south=id.endsWith('-a'),sign=south?-1:1;
  const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for(const game of [true,false]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for(const i of legs){
      const t=p.trip(i),end=+(t.b.code===code),home=end*t.length,st=end?t.b:t.a;
      assert.equal(st.code,code);
      const {draw,list}=await p.build(t,{rails:true}),e=end?t.style.to:t.style.from;
      const label=id+'/'+i+' '+(game?'開車':'列車')+' '+st.name;
      const barsAt=x=>{
        const s=home+x;
        draw(s);
        const bars=tops(t,s,list.filter(g=>g.name==='section')).map(v=>v[0]).sort((a,b)=>a-b);
        rows.push([id,i,game?'開車':'列車',st.name,end?'到':'發',x,t.style.at(s).way,e.side,bars.length,bars.map(q=>q.toFixed(3)).join(' ')]);
        return bars;
      };
      scenes++;
      if(code==='2150'){
        assert.equal(e.side,1,label+' 右側第一月台');
        assert.equal(String(t.style.at(home).way),south?'401195743':'747411530',label);
        const deck=await p.build(t,{detail:true});
        const edges=slice(deck[end],t,home,145,2).cuts[REACH/2];
        for(const d of [2.5,south?17.2:-7.8])assert(edges.some(([l,r])=>l<=d&&r>=d),label+' 月台 '+d);
        for(const x of [-140,-100,-80,-60,-25,0,30,70,100,130,250,300,350,410,505,530,550]){
          const bars=barsAt(sign*x);
          const count=x<-40?6:x<390?5:3;
          assert.equal(bars.length,2*count,label+' 北向里程 '+x+'m '+bars);
          if(!x){
            const expected=south?[-3.87,0,9.66,14.31,23.53]:[-13.88,-4.656,0,9.656,13.52];
            for(const [j,d] of expected.entries()){
              assert(Math.abs((bars[j*2]+bars[j*2+1])/2-d)<.04,label+' 第 '+j+' 軌心 '+d);
              assert(Math.abs(bars[j*2+1]-bars[j*2]-1.135)<.03,label+' 鋼軌');
            }
          }
        }
        let prev;
        for(let x=-292;x<=575;x+=.5){
          const s=home+sign*x,xy=t.position(s);
          if(prev){
            const d=Math.abs(Math.hypot(xy[0]-prev[0],xy[1]-prev[1])-.5);
            maxStep=Math.max(maxStep,d);
            assert(d<.045,label+' 車體跳動 '+x+' '+d);
            positions++;
          }
          prev=xy;
        }
      }else{
        const way=code==='3220'?1583112220:1228832685,path=t.surfaceRails.find(v=>v.way===way);
        assert(path,label+' 未載入 '+way);
        // 轍叉處相鄰兩根鋼軌的頂面合在一起，無法由合併頂面辨認兩根軌心。
        // 切開未合併的三角面，逐端點、折點、段中量軌頂。
        assert.equal(path.length,4,label+' 渡線折點');
        const samples=[path[0]];
        for(let j=1;j<path.length;j++){
          samples.push(path[j].map((u,k)=>(u+path[j-1][k])/2),path[j]);
        }
        for(const [s,d,h=0] of samples){
          barsAt(s-home);
          const mesh=[];
          for(const g of list)if(g.name==='section')g.traverseVisible(m=>{if(m.name==='rail'&&m.isMesh)mesh.push(m)});
          const spans=slice(mesh,t,s,70,2,-1.3).cuts[REACH/2];
          for(const delta of [-.5675,.5675]){
            assert(spans.some(([l,r,y])=>d+delta>=l-.01&&d+delta<=r+.01&&Math.abs(h-y)<.08),
              label+' 渡線 '+way+' '+s+' '+d);
          }
        }
      }
    }
  }
}
assert.equal(scenes,20);
console.log('中部雙模式',scenes,'個場景，軌頂切面',rows.length,'，位移',positions,'步，最大步幅誤差',maxStep.toFixed(4),'m');
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff方向,站間,模式,車站,場景,相對里程m,本車股,開門側,可分辨軌頂數,可分辨軌頂橫距m\n'+rows.map(r=>r.join(',')).join('\n')+'\n');

// 跨線車站分別取各條路線，端點站只量實際有車進出的一側。
if(value('--stations')){
  const ids=new Set('2170 3436 2150 2200 2210 2260 3160 3180 3220 3330 3350 3410 3420 3430 3432 3434 3450 3470'.split(' '));
  const result=[],seen=new Set();
  for(const route of ['coast','mountain','jiji','west-south','chengzhui'])for(const dir of ['a','b']){
    const id='tra-'+route+'-'+dir,last=data(id).legs.length-1;
    const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
    for(const game of [true,false]){
      const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
      for(let i=0;i<=last;i++){
        const t=p.trip(i); if(!ids.has(t.a.code)&&!ids.has(t.b.code))continue;
        const {list,draw}=await p.build(t,{rails:true})
        for(const [end,v] of [t.a,t.b].entries()){
          if(!ids.has(v.code))continue;
          seen.add([v.code,game,dir].join('.'));
          const home=end*t.length;
          for(const x of [-100,-80,-50,-30,0,30,50,80,100]){
            const s=home+x;draw(s);const rails=tops(t,s,list.filter(g=>g.name==='section'));
            result.push([v.code,v.name,id,i,game?'開車遊戲':'列車模式',end?'到':'發',x,t.style.at(s).way,(end?t.style.to:t.style.from).side,rails.length,rails.map(n=>n[0].toFixed(3)).sort((a,b)=>a-b).join(' ')]);
          }
        }
      }
    }
  }
  if(seen.size!==ids.size*4)throw Error('少了方向或模式');
  assert.equal(result.length,1368,'中部兩向斷面筆數');
  const pairs=new Map();
  for(const [code,name,id,i,mode,end,x,...values] of result){
   const key=[code,id,i,end,x].join('/');
   if(mode==='開車遊戲')pairs.set(key,values);
   else assert.deepEqual(values,pairs.get(key),name+' 兩種模式的鋼軌、行駛股或開門側不同 '+key);
  }
  assert.equal(pairs.size,684);
  console.log('中部 18 站兩模式',result.length,'個切面，逐對比對',pairs.size,'組相同');
  fs.writeFileSync(value('--stations'),'\ufeff站碼,站名,路線,站間,模式,場景,相對停點m,本車股,停車側,可分辨軌頂數,可分辨軌頂橫距m\n'+result.map(r=>r.join(',')).join('\n')+'\n');
}
