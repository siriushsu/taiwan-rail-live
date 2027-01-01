import {cabMotion} from './cab-motion.mjs'
import {compile} from './c15m-model.mjs'
import {createFeed,steer} from './feed.mjs'
import {around,dress,lay} from './joint.mjs'
import {createConvoy} from '../fleet/convoy.mjs'
import {bore} from '../fleet/lanes.mjs'
import {stockOf,salonOf} from './stock.mjs'
import {ports} from './ports.mjs'
import {sea} from './sea.mjs'

const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function local(path,prefix){
 const url=new URL(window.tainanGround?.file(path)??path,document.baseURI) // 臺南段看切換前的地面線時換檔（ground/tainan.js）
 if(url.origin!==location.origin||url.pathname.startsWith('/api/'))throw Error('試乘只讀同源資料')
 const r=await fetch(url)
 if(!r.ok)throw Error(path+' '+r.status)
 const text=await r.text()
 if(!text.startsWith(prefix))throw Error('資料格式 '+path)
 return JSON.parse(text.slice(prefix.length).replace(/;\s*$/,''))
}
function curve(id){
 return Promise.all((window.curve90?.dirsFor(id)||[]).map(dir=>new Promise((ok,fail)=>{
  const tag=document.createElement('script')
  tag.src=dir+id+'.js'
  tag.onload=()=>{tag.remove();ok()}
  tag.onerror=()=>{tag.remove();fail(Error('曲線 '+id))}
  document.head.appendChild(tag)
 })))
}
// 換線車站沒有共用路徑（joints.js）時的接法：兩份試乘地景可能採用不同股道，只在相鄰段的站區讓新場景接續來車股道。
// 限制在交界附近，沿線里程與地圖資料不改。保存取樣座標，不把上一景的物件帶走。
function approach(old,reverse,reach){
 const sign=old.reverse23===reverse?1:-1
 const samples=[]
 for(let x=-320;x<=reach;x+=2)samples.push(old.position(old.length+sign*x).slice(0,3))
 const {d,h,w,side,cap,front,back,source,spec}=old.style.to
 const station={d,h,w,cap,side:side*sign,source}
 if(spec)station.spec={...spec,side:side*sign}
 if(front!=null&&back!=null)Object.assign(station,{front,back})
 return {samples,station}
}
// hold 公尺以內完全照來車的股道走，要涵蓋停車時的車頭。
function connect(n,join,hold){
 const base=n.position,points=n.points,pts=join.samples,span=Math.min(n.length*.45,Math.max(360,hold+250))
 hold=Math.max(18,Math.min(hold,span-90))
 const delta=pts[160].map((v,j)=>v-base(0)[j])
 if(Math.hypot(...delta)>45||span<65)return
 const ease=t=>t*t*(3-2*t)
 function corrected(p){
  const x=p[3]
  if(x>=span||x<=-320)return p
  const q=p.slice(),u=(x+320)/2,i=Math.max(0,Math.min(pts.length-2,Math.floor(u)))
  const blend=x< -245?ease((x+320)/75):x<hold?1:1-ease(Math.min(1,(x-hold)/72))
  const fade=x<=0?1:1-ease(x/span)
  for(let j=0;j<3;j++){
   const linear=p[j]+delta[j]*fade
   q[j]=blend?linear+(pts[i][j]+(pts[i+1][j]-pts[i][j])*(u-i)-linear)*blend:linear
  }
  return q
 }
 n.position=x=>corrected(base(x))
 n.points=(a,b)=>points(a,b).map(corrected)
 return join.station
}
// 列車在地圖上瞬移（誤點更新、跳段）時，先留住現在的畫面再淡出，景物不硬切。
let film=null
function cover(ms=420){
 const world=document.getElementById('world')
 // 剛從月台走上來、或正要走下去時，畫面由月台那一頁畫，這裡的畫布藏著，拍下來是黑的
 if(!world||document.hidden||!window.ride?.state||window.RideWindow?.veil)return
 window.ride.paint23()
 const k=Math.min(1,1280/world.width),c=film?.isConnected?film:document.createElement('canvas')
 c.width=Math.round(world.width*k);c.height=Math.round(world.height*k)
 c.getContext('2d').drawImage(world,0,0,c.width,c.height)
 c.style.cssText='pointer-events:none;transition:none;opacity:1'
 world.after(c);film=c
 requestAnimationFrame(()=>requestAnimationFrame(()=>{c.style.transition=`opacity ${ms}ms linear`;c.style.opacity='0'}))
 clearTimeout(c.timer23);c.timer23=setTimeout(()=>c.remove(),ms+400)
}
function runtime(model,q,done,fail,feed,road,pathOf){
 let {legs,parts,entry,t,group,train,destination}=model
 // 地圖餵資料時，現在該在哪個站間、哪一秒都由地圖決定。
 // lead：從月台上車時，這一頁原本的那個站間（見 board），開走以後就沒有了
 let lead=null,slip=0
 const clip=sec=>Math.max((lead||legs[0]).a.depSec+(lead||legs[0]).start,Math.min(legs.at(-1).b.arrSec+legs.at(-1).hold,sec))
 const legAt=sec=>lead&&sec<lead.b.arrSec+lead.hold?lead:legs.find(l=>sec<l.b.arrSec+l.hold)||legs.at(-1)
 const within=(l,sec)=>Math.max(l.start,Math.min(l.run+l.hold,clip(sec)-l.a.depSec))
 // 街景從車頭所在的那一段備起。地圖停車點比站界早的車站，從車頭過站界的那一刻算。
 const onto=(l,time)=>{let u=time;while(u<l.run&&l.clock(u).s<0)u++;return u}
 let settling=null,landing=false
 let following=null
 let seekTo=null,seeking=false,step=entry,active,correction=0,expires=0,retiring=false,carry=0,previous=null
 const stats={jumps:0,hard:0,waits:0,preps:[],swaps:[],retired:0,error:null}
 // 同車的時速錶刻度沿用整趟旅次的速度範圍。
 const top=()=>Math.max(road?.top||0,...legs.map(l=>l.clock(l.fromPause+l.span/2).v)),scale23=top()
 let mate=null // 要在這一站下車：同一個站間在背後另備一份月台用的（見 twin）
 const next=()=>seekTo?.leg??mate??legs[step.index+1]
 const skip=new Set(q.get('s21skip')?.split(',').filter(Boolean).map(Number))
 let initialBook=window.rideVoice50.rides[entry.line]
 const routeFor=id=>window.catalog.find(x=>x.id===id)
 const bookOf=id=>local('book/'+id+'.js','globalThis.rideVoice50=').then(b=>b.rides[id])
 const calling=l=>legs.find(x=>x.index>=l.index&&x.b.stop)
 const memory=()=>{const m=window.mm2gl?.renderers?.[0]?.info.memory,s=window.ride?.state;return m?[m.geometries,m.textures]:s&&[s.nGeometry,s.nTextures]}
 async function resources(P){
  const l=P?next():entry,id=l.line
  // 下一個停靠站在別條線上：站名錄音記在那條線的資料裡
  const far=calling(l)?.line,calls=far&&far!==id?await bookOf(far).catch(()=>null):null
  if(active?.route.id===id)return {...active,step:l,calls}
  const [path,physical,book,_,houses]=await Promise.all([
   pathOf(id),
   local('physical/'+id+'.js','window.railPhysical='),
   !P&&initialBook?initialBook:bookOf(id),
   curve(id),
   !window.house90Data?null:!P&&q.get('line')===id?{...window.house90Data}:local('modules/houses/data/r/'+id+'.js','globalThis.house90Data='),
   id.slice(0,-2)===entry.line.slice(0,-2)?null:ports(entry.line,local)
  ])
  if(physical.id!==id||!Array.isArray(path)||!book)throw Error('缺少線路 '+id)
  initialBook=null
  const route=routeFor(id)
  route.p=path
  if(houses){
   if(!P&&q.get('line')!==id)for(const k of Object.keys(window.house90Data))delete window.house90Data[k]
   Object.assign(window.house90Data,houses)
  }
  const data={step:l,route,rails:physical,book,calls,houses}
  if(!P)active=data
  return data
 }
 function bind(n,data){
  const l=data.step
  if(l.line!==n.id||l.leg!==n.i)throw Error('站間不符 '+l.key)
  // 換線車站與線路端點走共用路徑：前後兩個場景的本線、月台、旁邊的股道都在同一個位置
  const ends=around(window.rideRoutes.joints,legs,l.index),hold=l.A+60
  let station=null
  lay(n,ends)
  n.scene23=ends.id
  data.physical={...data.rails}
  if(!ends.head&&!seeking&&l.index===step.index+1&&step.part!==l.part)station=connect(n,approach(window.core90.trip,l.reverse,Math.max(120,hold+80)),hold)
  // 主程式排好月台之後才讀這個欄位，讀的時候一起換上
  Object.defineProperty(n,'platform23',{configurable:true,get:()=>dress(n,ends,l.seat)||station})
  const target=legs.find(v=>v.index>=l.index&&v.b.stop)||legs.at(-1)
  const names=legs.filter(v=>v.index>=l.index&&v.b.stop).map(v=>v.b.name)
  Object.defineProperties(n,{s90a:{configurable:true,get:()=>l.A},s90b:{configurable:true,get:()=>l.B},end23:{configurable:true,get:()=>l.A+target.distance+target.M-l.distance}})
  return Object.assign(n,{next23:target.b.name,following23:names[1],last23:destination,leg23:l,clock:u=>motion(l,u),duration:l.run,reverse23:l.reverse})
 }
 function voice({route,book,calls,step:l}){
  // 枋野、新馬沒有錄音：不交給車包，當成不念
  const announce=book.announce?.filter(x=>x.file&&x.leg===l.leg&&l.b.stop&&!(route.id===entry.line&&skip.has(l.leg)))
  // 離站時念下一個停靠站，中間通過的站不算；從通過站開出不念。
  const to=l.a.stop&&calling(l)
  const depart={[l.leg]:to&&(to.line===l.line?book:calls)?.announce?.find(x=>x.leg===to.leg)}
  window.rideVoice50.rides={[route.id]:{...book,announce,depart}}
  const pick=document.getElementById('line')
  if(pick)pick.value=route.id
 }
 // 車速照實際走的快慢：停著等是 0，起步加速時比行駛曲線慢，追回落後時比較快
 function motion(l,time){
  const p=l.clock(time),k=following?following.rate:feed?feed.pace():1
  return k!==1&&l===step?{...p,v:p.v*k}:p
 }
 function where(){
  const elapsed=window.core90?.t??t,{s,v,door}=motion(step,elapsed)
  const {part,line,index,leg,run,A,M,a,next:stop,key}=step
  return {part,line,index,leg,key,t:elapsed,s,v,door,run,x:(s-A)/M,sec:a.depSec+elapsed,next:stop,readyNext:canSwap(),meters:step.distance+s-A}
 }
 function sync(sec,rate=null){
  if(feed||seeking||!Number.isFinite(sec))return false
  // 待避只停車身，不暫停環境、時鐘或旅客操作。放行後沿用同一站間。
  following=rate==null?null:{sec,rate}
  correction=Math.max(-.18,Math.min(.18,(sec-where().sec)*.42))
  expires=performance.now()+480
  return true
 }
 function advance(time,dt){
  const end=step.run+step.hold
  // 終點：地圖的時刻停在到站那一秒，車門照樣要開完
  if(step===legs.at(-1)&&!seekTo&&time>=step.run)return Math.min(end,time+Math.max(0,dt))
  // 時間一律照地圖。走到站間盡頭就等換景。
  if(feed){
   slip=Math.max(0,slip-Math.max(0,dt)*.2) // 開晚了的那幾秒慢慢追回來
   return Math.max(step.start,within(step,feed.me())-slip)
  }
  const allowed=following?following.sec-step.a.depSec:null
  if(allowed!==null&&allowed>=step.start&&allowed<=end){
   carry=0
   return allowed
  }
  const x=time+Math.max(0,dt)*(performance.now()<expires?1+correction:1)
  carry=Math.max(0,Math.min(dt,x-end))
  return Math.min(x,end)
 }
 function canSwap(){
  const p=window.N90
  if(settling&&!landing)return false
  return !!(p?.ready&&!p.dead&&next()&&p.key===next().key&&p.leg===next().leg&&p.line===next().line)
 }
 let misses=0,again=0
 async function prepare(build){
  const d=next()
  if(!d||retiring||stats.error||!seekTo&&performance.now()<again)return
  if(window.N90){
   if(window.N90.key!==d.key)throw Error('陳舊預備槽')
   return window.N90
  }
  const P=window.N90={key:d.key,part:d.part,line:d.line,leg:d.leg,start23:onto(d,seekTo?.t??d.start),t0:performance.now()}
  try{
   await build(P)
   P.ms=performance.now()-P.t0
   stats.preps.push({key:d.key,ms:P.ms})
   misses=0
   return P
  }catch(e){
   if(seekTo){stats.error=String(e);window.core90.play(false);fail(e);throw e}
   // 下一段沒備好（多半是手機訊號斷了一下，少抓到一個檔案）：車照樣走，這一份丟掉，隔一會再備一次。
   // 停住整趟車的話，錶還指著高速、畫面卻永遠不動，網路回來也救不回來。
   again=performance.now()+Math.min(10,2**++misses)*1000
   P.early=null
   if(window.N90===P)await discard(P)
   throw e
  }
 }
 function commit(p,data){
  if(next()?.key!==p.key||p.key!==data.step.key)throw Error('行程順序不符')
  const old=active
  retiring=true
  previous=seeking?null:window.ride.trip.eye23
  if(old.route!==data.route){
   delete old.route.p
   if(window.curve90Data)delete window.curve90Data[old.route.id]
   if(old.houses)for(const key of Object.keys(old.houses))if(!Object.hasOwn(data.houses,key))delete window.house90Data[key]
  }
  const from=step
  active=data;step=data.step
  if(lead){slip=feed&&!seeking?Math.max(0,within(step,feed.me())-step.start):0;lead=previous=null}
  const arrival=feed?within(step,feed.me())-slip:seekTo?.t??step.start+carry;seekTo=null
  const event={from:from.key,to:step.key,at:performance.now(),before:memory(),early:p.early?.left!=null,turn:from.turn,hard:seeking}
  stats.swaps.push(event)
  queueMicrotask(()=>{event.during=memory();window.trip23.refresh?.();window.mm1?.tick(true)})
  return arrival
 }
 // 要在這一站下車（見 modules/seat/seat.js）：先備好，停妥以後 land 換過去。build 是車包原本的 prep90
 async function twin(build){
  while(retiring||seeking||(window.N90&&!window.N90.ready&&!stats.error))await raf()
  if(window.N90)await discard(window.N90)
  mate=step
  return build()
 }
 function land(){
  if(!mate||!canSwap())return false
  window.ride.swap23();mate=null
  window.core90.t=window.core90.trip.duration
  return true
 }
 async function untwin(){const p=window.N90;mate=null;if(p&&p.key===step.key){while(!p.ready&&!p.dead&&!stats.error)await raf();if(window.N90===p)await discard(p)}}
 // 預備好的場景不是要去的地方就丟掉
 async function discard(stale){
  while(stale.early&&stale.early.left==null)await raf()
  stale.dead=true;stale.retire?.();window.N90=null;window.V90=null
  if(stale.line!==step.line){
   delete routeFor(stale.line).p
   if(window.curve90Data)delete window.curve90Data[stale.line]
   if(active.houses){
    for(const key of Object.keys(window.house90Data))if(!Object.hasOwn(active.houses,key))delete window.house90Data[key]
    Object.assign(window.house90Data,active.houses)
   }
  }
 }
 const elsewhere=(stale,leg,at)=>stale.key!==leg.key||Math.floor(leg.clock(onto(leg,at)).s/2000)!==Math.floor(leg.clock(stale.start23).s/2000)
 // 畫面換到地圖現在的位置。同一站間直接換；跨站間時原本的畫面照走，等新場景備妥才換。
 function settle(){return settling??=move().finally(()=>{settling=null})}
 async function move(){
  const core=window.core90
  while(!window.ride?.state||core.changing)await raf()
  const stay=()=>{
   if(legAt(clip(feed.goal()))!==step)return false
   feed.land();core.t=within(step,feed.me());return true
  }
  for(;;){
   if(stay()){
    // 準備別處的場景時地圖又跳回這個站間：備的那份用不上，換成下一站間的，不然開到盡頭換不了景
    const p=window.N90
    if(!p||p.key===next()?.key)return
    while(!p.ready&&!p.dead&&!stats.error&&stay())await raf()
    if(stats.error)throw Error(stats.error)
    if(!p.ready&&!p.dead)continue
    if(window.N90===p)await discard(p)
    window.prep90()
    return
   }
   const leg=legAt(clip(feed.goal()))
   seeking=true;stats.hard++
   try{
    while(retiring||(window.N90&&!window.N90.ready&&!stats.error))await raf()
    if(stats.error)throw Error(stats.error)
    const at=within(leg,feed.goal())
    if(window.N90&&elsewhere(window.N90,leg,at))await discard(window.N90)
    seekTo={leg,t:at}
    await window.prep90()
    // 準備期間地圖又走到別的站間，重來一次
    if(legAt(clip(feed.goal()))!==leg)continue
    landing=true;cover();feed.land();seekTo.t=within(leg,feed.me())
    if(!canSwap())throw Error('目標站間尚未就緒')
    window.ride.swap23()
    await raf()
    return
   }finally{seekTo=null;seeking=landing=false}
  }
 }
 const listen=()=>feed.on(()=>cover(),({leap,run,fresh})=>{
  if(run)road.follow(run)
  if(leap)settle().catch(e=>console.error(e))
  // 暫停時主程式不重畫。鄰車的資料與車身是陸續到的，到齊之前由這裡補畫
  else if(feed.paused&&(fresh||window.meet90?.pending)&&!seeking&&!settling&&window.ride?.state&&!window.core90.changing)window.ride.paint23()
 })
 if(feed)listen()
 async function seek(sec){
  if(seeking)throw Error('正在對位')
  const leg=sec<=legs.at(-1).b.depSec&&(lead&&legAt(sec)===lead?lead:legs.find(l=>sec>=l.a.depSec+l.start&&(sec<l.b.arrSec+l.hold||l===legs.at(-1))))
  if(!Number.isFinite(sec)||!leg)throw RangeError('超出營運時間')
  const core=window.core90,playing=core.playing
  following=null;seeking=true;correction=carry=0;stats.hard++
  core.play(false);core.cut('seek')
  try{
   const at=sec-leg.a.depSec
   if(leg===step)core.t=at
   else{
    while(retiring||(window.N90&&!window.N90.ready&&!stats.error))await raf()
    if(stats.error)throw Error(stats.error)
    if(window.N90&&elsewhere(window.N90,leg,at))await discard(window.N90)
    seekTo={leg,t:at}
    await window.prep90()
    if(!canSwap())throw Error('目標站間尚未就緒')
    window.ride.swap23()
   }
   await raf()
   if(step!==leg)throw Error('對位未完成')
   return where()
  }finally{seekTo=null;seeking=false;if(playing&&!stats.error)core.play(true)}
 }
 function retired(){
  const event=stats.swaps.at(-1)
  stats.retired++
  requestAnimationFrame(()=>requestAnimationFrame(()=>{event.after=memory();retiring=false}))
 }
 let orientCab=group.startsWith('tra-')&&!q.has('drive')&&!q.has('seat')&&!window.sleighRide?cabMotion():null
 // 折返保留乘客座向。轉轍兩側的切線誤差依離開距離逐步歸零。
 function orient(cam,n,state){
  sea(n,state.s)
  orientCab?.(cam,n,state)
  if(previous){
   const delta=previous.clone().multiply(cam.quaternion.clone().invert())
   n.join23=delta;previous=null
  }
  if(n.join23){
   const f=Math.min(1,Math.max(0,(state.s-n.s90a)/32))
   if(f===1)delete n.join23
   else cam.quaternion.premultiply(n.join23.clone().slerp(cam.quaternion.clone().identity(),f*f*(3-2*f)))
  }
  // 靠窗與車外在這個函式之後才接手。若保存最後畫出的方向，過站時
  // 會再套一次側窗角度，切回車頭也得多走 32 m 才會回正。
  n.eye23??=cam.quaternion.clone()
  n.eye23.copy(cam.quaternion)
 }
 function scheduled(){
  const k=legs.filter(l=>l.index>=step.index&&l!==legs[lead?.index]&&l.b.stop)
  if(lead)k.unshift(lead)
  return (k.length?k:[legs.at(-1)]).map(l=>({name:l.b.name,s:l.distance+l.M}))
 }
 // 從月台上車：畫面留在這一站，行程換成坐上的那班車。這個站間已經蓋好，里程與行駛秒數照原本的，
 // 只把時刻接到那班車到站的時候；下一個站間起，時刻、股道、車款都是它的。回傳 false 就是接不上。
 function board(m,f,r){
  const n=window.core90.trip,k=m.legs.findIndex(l=>l.a.stop&&l.line===step.line&&l.leg===step.leg+1)
  if(k<0||seeking||retiring||stats.error||window.N90)return false
  const l=m.legs[k],stop=l.a,wait=stop.depSec-stop.arrSec,late=Math.min(4,wait/2)
  l.start=-late
  lead={...step,index:k-1,part:l.part,key:'platform',a:{...step.a,arrSec:stop.arrSec-step.run,depSec:stop.arrSec-step.run},b:stop,dwell:wait,hold:wait-late,distance:l.distance-step.M,turn:false,toPause:0,next:m.legs.slice(k).find(x=>x.b.stop)?.b.name||m.destination}
  model=m;feed=f;road=r;({legs,parts,group,train,destination}=m)
  step=lead;active={...active,step,calls:null};following=null;correction=carry=0
  if(group.startsWith('tra-'))orientCab??=cabMotion()
  if(feed)listen()
  Object.assign(n,{leg23:lead,sceneLeg23:lead,next23:stop.name,following23:lead.next,last23:destination})
  Object.defineProperty(n,'end23',{configurable:true,get:()=>lead?lead.B:n.length})
  if(feed)window.core90.t=within(step,feed.me())
  return true
 }
 const api={scale23,scheduled,board,twin,land,untwin,get top23(){return top()},get seeking(){return seeking},seek,train,destination,get distance(){return model.distance},group,initial:onto(entry,t),legs,feed,road,createConvoy,bore,
  settled:()=>settling||settle(),stats,bind,resources,voice,prepare,where,canSwap,commit,retired,advance,orient,sync,
  syncLocal(v){return sync(step.a.depSec+v)},
  wait(){stats.waits++},
  get part(){return step.part},get step(){return step},get next(){return next()},get local(){return step.leg-parts[step.part].first},
  stations(l){const p=parts[step.part];return l.stations.slice(p.first,p.last+2)},
  async mounted(){
   while(!window.ride?.state||window.core90.changing)await raf()
   window.core90.through=true
   try{
    const requested=['1','2','3'].includes(q.get('mm1'))&&q.get('mm2')!=='0'&&q.get('scr21')!=='0'
    const start=performance.now()
    if(requested){
     for(;;){
      const m=window.mm1
      if(typeof m?.tick==='function'){
       m.tick(true)
       const screen=m.screen
       // 右上角縮圖不建立 3D 螢幕，等到同一場景的旅次標題和版面都已更新。
       if(screen&&!screen.active&&screen.scene23===window.mm2gl?.cab?.sc?.uuid&&screen.main23&&
          document.body.classList.contains('s22corner')&&!m.stats?.err&&
          // 橫式手機的車窗太矮，放不下儀表時一樣用角落縮圖。
          (screen.why==='可見範圍內無合用儀表'||!screen.why&&(window.ride.state.rear90?q.get('scr22tail')==null||q.get('scr22tail')==='0':window.ride.state.view!=='pano')))break
       if(screen?.active&&screen.cur&&screen.paints>0&&document.body.classList.contains('a21keys')){
        window.ride.paint23()
        await raf()
        if(m.screen.active&&m.screen.cur)break
       }
       if(screen?.why&&/車尾：退回/.test(screen.why))break
      }
      if(performance.now()-start>10000)throw Error('車上螢幕未就緒 '+(m?.screen?.why||m?.stats?.err||''))
      await raf()
     }
    }
    window.trip23.refresh?.()
    if(q.get('run')==='1')window.core90.play(true)
    window.ride.paint23()
    document.documentElement.classList.remove('s23loading')
    done(where())
   }catch(e){fail(e)}
  }
 }
 return api
}
export async function install(q,plan){
 let accept,done,fail,used=false
 const ready=new Promise((ok,no)=>{done=ok;fail=no}),given=new Promise(ok=>{accept=ok})
 ready.catch(e=>{
  const el=document.getElementById('boot')
  if(el){el.hidden=false;el.textContent='試乘暫時無法開始　'+e.message}
 })
 const gate=document.createElement('style')
 gate.textContent='body.a21keys #mm1.shut,body.a21keys #mm1open.shut{transition:none!important;opacity:0!important;visibility:hidden!important}html.s23loading body>:not(#boot):not(script):not(style){filter:opacity(0)!important}html.s23loading #boot,html.s23loading #boot *{pointer-events:none!important}html.s23loading #boot{visibility:visible!important;display:grid!important;opacity:1!important;z-index:2147483647!important}'
 document.head.append(gate)
 document.documentElement.classList.add('s23loading')
 const portal=window.trip23={ready,load(plan){
  if(used)return Promise.reject(Error('每個旅次只上車一次'))
  used=true;accept(plan);return ready
 }}
 // 地圖或 App 餵資料的入口，格式見 feed.mjs 檔首。
 const ears=new Set(),tell=e=>{for(const f of ears)try{f(e)}catch(x){console.error(x)}}
 let feed=null
 window.rideFeed={v:1,
  open(p){const f=createFeed();f.take(p);return portal.load({...p.plan,feed:f})},
  push(p){feed?.take(p)},
  settled:()=>portal.settled(),
  leave(reason){tell({type:'leave',reason})},
  on(fn){ears.add(fn);return()=>ears.delete(fn)}
 }
 ready.then(at=>tell({type:'ready',at}),e=>tell({type:'error',message:String(e?.message||e)}))
 try{
  if(plan)portal.load(plan)
  const trip=await given
  const paths=new Map()
  const pathOf=id=>{if(!paths.has(id))paths.set(id,local('lines/'+id+'.js','window.railPath=').catch(e=>{paths.delete(id);throw e}));return paths.get(id)}
  async function survey(trip,at){
   // 停車點照這班車的長度算
   if(window.stop90)window.stop90.own=trip.feed?trip.feed.run().len:trip.len
   const model=compile(trip,window.catalog,at);let road=null
   if(trip.feed){
    road=steer(model,await Promise.all(model.parts.map(p=>pathOf(p.line))),window.rideRoutes.joints)
    road.follow(trip.feed.run())
   }
   // 車包照 group 挑車款，先換成這班車的；鄰車要的是原本的路線，另外留著。
   const line=model.group,stock=trip.feed?stockOf(trip.feed.run(),line):salonOf(trip.salon)
   if(stock?.home)model.group=stock.home
   return {model,road,line,stock}
  }
  const {model,road,line,stock}=await survey(trip,q);feed=trip.feed||null
  // 乘客座位表照畫面上這節車廂的車款，不是照路線的代表車。
  // EMU700 的座位跟 EMU800 排法一樣，用同一張表；沒有對到表的車款會整節沒有人。
  const seatsOf=id=>id==='emu700'?'emu800':id
  // 有另做客室的那幾款，底子坐的是固定假人，不會跟乘客模組說「這節車可以上人」；給座位表時一起說。
  globalThis.passengerCar78=stock?.salon?()=>{RailCrowd135.seats135([]);return stock.coach.table(stock.salon,line)}:trip=>trip.fleet39?.id?{id:seatsOf(trip.fleet39.id)}:undefined
  if(stock?.home){
   q.set('unit',stock.unit)
   history.replaceState(null,'',location.pathname+'?'+q)
  }
  const api=runtime(model,q,done,fail,feed,road,pathOf)
  Object.assign(api,{line,stock})
  if(stock?.body){ // 標示寫車包的車款名，換成這班車真正的
   const label=document.getElementById('fleetLabel'),fix=()=>{const t=label.textContent,u=t.replace(stock.unit.toUpperCase(),stock.body.toUpperCase());if(u!==t)label.textContent=u}
   if(label){fix();new MutationObserver(fix).observe(label,{childList:true,characterData:true,subtree:true})}
  }
  Object.defineProperties(portal,Object.getOwnPropertyDescriptors(api))
  // 從月台上車（手機，見 modules/seat/seat.js）：收下那班車的開場包，同一頁接著開
  window.rideFeed.board=async p=>{
   const f=createFeed();f.take(p)
   const own={...p.plan,start:undefined,feed:f},head=own.parts[0],s=await survey(own,{get:k=>k==='line'?head.line:k==='stop'?head.first:q.get(k)})
   if(!api.board(s.model,f,s.road))return null
   feed=f
   const {train,destination,group,legs}=s.model
   Object.assign(portal,{train,destination,group,legs,feed:f,road:s.road,scale23:api.top23,line:s.line,stock:s.stock})
   portal.refresh?.()
   return {unit:s.stock?.unit||null}
  }
  return portal
 }catch(e){fail(e);throw e}
}
