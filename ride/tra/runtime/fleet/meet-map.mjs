// 地圖餵資料時的鄰車。有哪幾班、在哪裡、走哪一股都由 convoy.mjs 照地圖算，這裡只負責車身與資訊列。
import * as T from '../three.js'
import {formationFor,assembleFormation} from './models/formations.js'
import {commuterOf} from '../trip/stock.mjs'
// 資訊列上的專車車種
const SPECIAL={blue:'藍皮解憂號',haifeng:'海風號',shanlan:'山嵐號',mingri:'E405＋黑橘客車',e500:'環島之星'}
const GRID=5,FRONT=900,BEHIND=420,GONE=8000
// 車身跨站間沿用，換景時搬到新場景
const pool=new Map()
// last 是正在走的站間，ready 是預先備好的下一個
let last=null,ready=null
const up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),mid=new T.Vector3()

// 車種對照規則與地圖相同，再換成實車節距
async function build(run,root,{manifest,names}){
 const tr={run,built:false,group:null,seen:performance.now()}
 pool.set(run.no,tr)
 const man=await manifest(),line=globalThis.trip23.line
 const spec=formationFor({systemId:'tra_sched',carName:run.car,typeName:run.type,trainNo:run.train,stockId:run.stock,branchId:run.branch,namedId:run.named},'actual')
 // 專車（藍皮、鳴日、海風、山嵐、環島之星）沒有自己的編成表：節數照編組排，車身另外指定
 const local=spec.id==='emu800'&&commuterOf(run.train),known=!!man.models[spec.id],look=known?(local&&local!=='emu800'?local:undefined):spec.id,plain=assembleFormation(known?spec:{...spec,id:'e200'},man),model=globalThis.train136?.dimensions?.(plain,line)??plain
 const made=await globalThis.train136?.make({model:model.id,look,line,name:names[model.id]||model.id,trainNo:run.train,type:run.type,destination:String(run.to).replace(/^臺/,'台'),reverse:!!model.reverse,express:/自強|莒光/.test(run.type),rooms:last?.still,
  widthM:model.widthM,lengthM:model.lengthM,countBasis:model.countBasis,cars:model.parts.map(p=>({mesh:p.mesh,lengthM:p.lengthM,bodyLengthM:p.bodyLengthM,flip:!!p.flip}))})
 if(!made)throw Error('沒有車身 '+model.id)
 if(pool.get(run.no)!==tr){made.dispose();return}
 made.size?.(model,model.parts)
 const g=new T.Group();g.name='鄰車 '+run.train;g.visible=false
 made.cars.forEach(c=>{c.object.matrixAutoUpdate=false;c.object.visible=false;g.add(c.object)})
 Object.assign(tr,{model,made,group:g,built:true,label:names[look||model.id]||SPECIAL[look]||(known?(look||model.id).toUpperCase():null)});(last?.root||root).add(g)
}
const drop=(no,tr)=>{pool.delete(no);tr.made?.dispose();tr.group?.removeFromParent()}

// ride.still：看的人站在月台上的里程，沒有本車（見 runtime/modules/seat/trains.mjs）
export function mount(scene,trip,old,kit,ride=globalThis.trip23){
 const {feed}=ride,leg=trip.leg23,st=trip.style,state=globalThis.meet90
 const root=new T.Group();root.name='鄰車';scene.add(root)
 const cuts=new Map(),cut=i=>{let c=cuts.get(i);if(!c)cuts.set(i,c=st.crossSection(i*GRID));return c}
 const o=trip.position(0),E=o[0]-cut(0).x,N=o[1]+cut(0).z
 // 本線以外畫出來的股道：實體鄰股與站場側線，橫距以右側為正，id 是它的折線
 const rails=r=>{
  const h=cut(r/GRID),out=[]
  for(const n of st.neighbors(r,h)||[])if(n.type.gauge===1067||n.type.gauge==null)out.push({lat:(n.x-h.x)*h.cs-(n.z-h.z)*h.sn,dy:n.y-h.y,id:n.path})
  for(const n of trip.yardRails1221?.(r,h)||[])out.push({lat:n.delta,dy:n.rise||0,id:n.path})
  return out
 }
 const here={length:trip.length,end:st.trackEnd,rails,bored:r=>trip.kind(r)===2?ride.bore(st.boreOffset?.(r)):null,
  section:r=>{const c=Number.isInteger(r/GRID)?cut(r/GRID):st.crossSection(r);return {E:E+c.x,N:N-c.z,cs:c.cs,sn:c.sn}}}
 const convoy=ride.createConvoy(here)
 if(ride.step!==leg)ready={leg,here,convoy}
 function place(r,lat,dy,to){
  const i=Math.floor(r/GRID),p=cut(i),q=cut(i+1),u=r/GRID-i,cs=p.cs+(q.cs-p.cs)*u,sn=p.sn+(q.sn-p.sn)*u
  return to.set(p.x+(q.x-p.x)*u+cs*lat,p.y+(q.y-p.y)*u+dy,p.z+(q.z-p.z)*u-sn*lat)
 }
 // 換景那一刻要用到的投影先算好，一格算一班
 const warm=(after,others)=>{const c=others.find(c=>!after.done?.has(c.run));if(c){(after.done??=new WeakSet()).add(c.run);after.convoy.lane(c.run)}}
 let live=false,checked=0,busy=false,said=null
 const update=s=>{
  // 預先備好的場景還沒輪到它
  if(ride.step!==leg)return null
  if(!live){
   live=true
   if(last&&last.leg.index===leg.index-1)convoy.adopt(last.convoy)
   else if(last&&last.leg.index===leg.index+1)convoy.adopt(last.convoy,-convoy.length)
   last?.convoy.release()
   last={leg,convoy,root,still:ride.still!=null}
   for(const tr of pool.values())if(tr.group)root.add(tr.group)
  }
  const t=performance.now(),others=feed.others(t),after=ready?.leg.index===leg.index+1&&ready
  if(after){convoy.extend(after.here);warm(after,others)}
  const own={run:feed.run(),sec:leg.a.depSec+s.t,hold:feed.hold(),still:ride.still}
  const {bodies,me,keep}=convoy.step(feed.at(t),own,others),head=me?me[0]:trip.clock(s.t).s,eye=s.s??head,rear=!!s.rear90
  feed.near.clear()
  let nose=null,best=400
  const drawn=new Set()
  for(const c of bodies){
   const far=Math.max(0,c.a-eye,eye-c.b)
   if(rear?c.b<eye-FRONT||c.a>eye+BEHIND:c.b<eye-BEHIND||c.a>eye+FRONT)continue
   // 停在側線等本車的，地圖上怎麼跳都還停在那裡，不必淡接
   if(!c.wait&&(rear?c.a<eye+30:c.b>eye-30))feed.near.set(c.key,far)
   const tr=pool.get(c.key)
   if(!tr?.built)continue
   drawn.add(c.key);tr.group.visible=true
   const {model,made}=tr,mirror=c.way,half=model.lengthM/2+7,halt=ride.still==null?[-half,half,trip.length-half,trip.length+half]:[ride.still-half,ride.still+half,ride.still-half,ride.still+half]
   let at=(c.front+c.rear)/2+mirror*model.lengthM/2
   model.parts.forEach((p,i)=>{
    const L=p.lengthM,m=at-mirror*L/2,v=.35*L,o=made.cars[i].object;at-=mirror*L
    const la=c.lat(m+v),lb=c.lat(m-v)
    // 隧道另一孔、月台牆後面的車看不見；前後轉向架有一個離開本線走廊的車廂也不畫
    if(!c.inside(m+v)||!c.inside(m-v)||c.rock(m)){o.visible=false;return}
    place(m+v,la,c.dy(m+v),a);place(m-v,lb,c.dy(m-v),b)
    z.subVectors(a,b).normalize().multiplyScalar(p.flip?-mirror:mirror);x.crossVectors(up,z).normalize();y.crossVectors(z,x)
    o.matrix.makeBasis(x,y,z).setPosition(mid.lerpVectors(a,b,.5));o.matrixWorldNeedsUpdate=true;o.visible=true;o.userData.rail=[m,p.flip?-mirror:mirror]
   })
   made.update({night:s.night?1:0,rain:Math.min(1,s.rain||0),tunnel:trip.light47??+(trip.kind(eye)===2),shade:.38+.62*Math.max(0,Math.min(1,s.cover47??1)),eye,halt})
   // 對向行駛中的車頭位置，給風切聲用
   if(c.way<0&&c.v>1&&Math.abs(c.front-eye)<best){best=Math.abs(c.front-eye);nose=c.front}
  }
  for(const [no,tr] of pool)if(tr.group&&!drawn.has(no))tr.group.visible=false
  // 還沒看到的車先把車身備好，一次一班，近的先
  if(t-checked>400&&!busy){
   checked=t
   const list=[...keep.values()].sort((p,q)=>p.d-q.d)
   for(const {run} of list){const tr=pool.get(run.no);if(tr)tr.seen=t}
   for(const [no,tr] of pool)if(t-tr.seen>GONE&&(tr.built||tr.failed))drop(no,tr)
   const next=list.find(v=>!pool.has(v.run.no))
   // 還有車身沒備好：暫停時要繼續補畫
   state.pending=!!next
   if(next){busy=true;build(next.run,root,kit).catch(e=>{console.warn('鄰車車身',e);const tr=pool.get(next.run.no);if(tr)tr.failed=true}).finally(()=>{busy=false})}
  }
  caption(bodies,head,own.run.len,eye,trip.clock(s.t).v/3.6)
  state.bodies=bodies;state.convoy=convoy;state.trip=trip
  return nose
 }
 // 資訊列：對向約 15 秒前出現、車尾通過 3 秒後收掉；同向在並排與快要並排時顯示
 function caption(bodies,head,len,eye,speed){
  let text=null,soon=Infinity
  for(const c of bodies){
   const way=c.way>0,rate=way?Math.abs(speed-c.v):speed+c.v,gap=Math.max(0,c.a-head,head-len-c.b)
   if(c.lat((c.a+c.b)/2)==null)continue
   let show
   if(!way&&rate>3)show=(c.front-eye)/rate<15&&(c.rear-eye)/rate>-3
   else show=gap===0||rate>1&&c.b>head-len&&gap/rate<15
   const when=way?gap:Math.max(0,c.front-eye)
   if(!show||when>=soon)continue
   soon=when
   const kind=!way?'交會':c.v<1||speed<1?'待避':'超越',tr=pool.get(c.key),first=`${kind}　${c.run.train} 次　往${c.run.to}`,model=tr?.label
   text=model?[`${first}　${String(c.run.type).replace('區間快','區間快車')}　${model}`,`${first}　${model}`,first]:[first]
  }
  const h=kit.hudLine()
  if(!h)return
  const key=text?text[0]+'|'+innerWidth+'x'+innerHeight:null
  if(key!==said){said=key;h.style.opacity=text?'1':'0';h.style.display=text?'':'none'}
  if(key&&h.dataset.key!==key){h.dataset.key=key;kit.fitHud(h,text)}
 }
 update.plan={destination:old?.plan?.destination||null,a9:true,train:ride.train,encounters:[]}
 update.dispose=()=>scene.remove(root)
 state.map=pool
 return update
}
