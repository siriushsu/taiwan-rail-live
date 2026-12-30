// 沿用 A7 控件尺寸與視覺。跟車期間由外殼控制時鐘，進度只能讀取。
const $=id=>document.getElementById(id)
export function mount(){
 const core=window.core90,api=window.trip23,stats=api.stats
 const css=document.createElement('style')
 css.textContent=`
 #note,#nextStop,#left,#seek{display:none!important}
 #l90title{font-size:12px;display:block}
 #l90next{font-size:18px;line-height:1.45;display:block;letter-spacing:.02em}
 #l90left{position:static;font-size:12px;border-radius:8px;padding:4px 8px;background:var(--paper);border:1px solid var(--line);color:var(--ink-strong);font-weight:600;line-height:1.4;white-space:nowrap;box-shadow:0 1px 0 var(--line)}
 #l90bar{position:relative;flex:1 1 auto;min-width:150px;height:44px;margin:0 6px;touch-action:none;cursor:pointer;pointer-events:auto}
 #l90bar .rail{position:absolute;left:9px;right:9px;top:12px;height:4px;border-radius:2px;background:var(--line)}
 #l90bar .fill{position:absolute;left:9px;top:12px;height:4px;border-radius:2px;background:var(--red)}
 #l90bar .tick{position:absolute;top:8px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--paper);border:2px solid var(--navy)}
 #l90bar .tick.past{background:var(--red);border-color:var(--red)}
 #l90bar .name{position:absolute;top:23px;transform:translateX(-50%);font-size:11px;line-height:1.2;white-space:nowrap;color:var(--ink-strong);pointer-events:none}
 #l90bar .name.edge0{transform:none}#l90bar .name.edge1{transform:translateX(-100%)}
 #l90bar .name.off,#l90bar .tick.off{visibility:hidden}
 #l90bar .name.now{color:var(--red);font-weight:800}
 #l90bar .knob{position:absolute;top:5px;width:18px;height:18px;margin-left:-9px;border-radius:50%;box-sizing:border-box;background:var(--red);border:2.5px solid var(--paper);box-shadow:0 0 0 1px var(--red-deep)}
 #l90end{position:fixed;inset:0;z-index:5;display:grid;place-items:center;background:rgba(20,29,49,.6);padding:20px}
 #l90end[hidden]{display:none}
 #l90end>div{max-width:420px;width:100%;background:var(--paper);color:var(--ink);border:1.5px solid var(--hd);border-radius:10px;box-shadow:0 2px 0 var(--line),0 4px 12px rgba(20,29,49,.3);padding:0 20px 18px;overflow:hidden}
 #l90end h2{font-size:18px;letter-spacing:.08em;margin:0 -20px 12px;padding:9px 20px;background:var(--hd);color:var(--hd-ink)}#l90end p{font-size:13px;color:var(--muted);margin:0 0 14px;line-height:1.55}
 #l90end .row{display:flex;flex-wrap:wrap;gap:8px}#l90end button,#l90end a{min-height:46px;background:var(--paper);color:var(--navy);border:2px solid var(--navy);border-radius:8px;box-shadow:var(--sh-navy)}
 #l90end button.go{background:var(--red);color:var(--on-red);border-color:var(--red);box-shadow:var(--sh-red)}
 @media(max-width:660px){#l90next{font-size:15px}#l90title{font-size:11px}#l90bar .name{font-size:10px}}
 /* 直向窄螢幕：進度條自成一排，按鈕排在下一排，不擠掉「清單」「更多」 */
 @media(max-width:560px){#controls{flex-wrap:wrap;row-gap:0}#l90bar{order:-1;flex:1 0 100%;min-width:0;margin:0 0 2px}}
 `
 document.head.appendChild(css)
 const bar=document.querySelector('#nextStop').parentElement
 const title=document.createElement('small');title.id='l90title'
 const next=document.createElement('strong');next.id='l90next'
 bar.append(title,next)
 const left=document.createElement('span');left.id='l90left';$('left').after(left)
 const track=document.createElement('div');track.id='l90bar';track.setAttribute('role','slider');track.setAttribute('aria-label','全線進度')
 $('seek').after(track)
 const step=$('step');step.textContent='下一站'
 const end=document.createElement('div');end.id='l90end';end.hidden=true;document.body.appendChild(end)

 track.setAttribute('role','progressbar')
 track.setAttribute('aria-label','本班行程')
 track.style.cssText='cursor:default;pointer-events:none'
 for(const id of ['reverse','step','refineOption','choose','storyList'])if($(id))$(id).style.display='none'
 for(const id of ['system','line','segment'])if($(id))$(id).disabled=true
 $('play').onclick=()=>core.play(!core.playing)
 const pos=x=>'calc(9px + '+x+' * (100% - 18px))'
 let legs,distance,train,destination,dist,stops,fill,knob,names
 // 這班車的站名與進度條。從月台上車時，同一頁會換成坐上的那班車，要重畫
 function plot(){
  ({legs,distance,train,destination}=api)
  dist=[0,...legs.map(l=>(l.distance+l.M)/distance)]
  stops=[legs[0].a,...legs.map(l=>l.b)]
  track.innerHTML='<div class="rail"></div><div class="fill"></div><div class="knob"></div>'
  fill=track.querySelector('.fill');knob=track.querySelector('.knob')
  names=stops.map((x,i)=>{
   if(!x.stop)return
   const tick=document.createElement('div'),name=document.createElement('div')
   tick.className='tick';name.className='name'+(i===0?' edge0':i===legs.length?' edge1':'')
   tick.style.left=name.style.left=pos(dist[i])
   name.textContent=x.name
   track.insertBefore(tick,knob);track.append(name)
   return {name,tick}
  })
 }
 plot()
 let shownX=null,last=-1,lastT=NaN,lastView
 function layout(){
  const i=api.step.index,W=track.clientWidth-18,used=[]
  const nx=stops.findIndex((x,j)=>x.stop&&j>i)
  names.forEach(e=>{if(e){e.name.hidden=true;e.tick.hidden=true}})
  for(const j of new Set([nx,0,legs.length,i,...stops.keys()])){
   const e=names[j];if(!e)continue
   const p=dist[j]*W,w=e.name.textContent.length*(innerWidth<=660?10:11)+6
   const l=p-(j===0?0:j===legs.length?w:w/2),r=l+w
   if(l< -5||r>W+5||used.some(([a,b])=>l<b&&a<r))continue
   e.name.hidden=e.tick.hidden=false
   e.name.classList.toggle('now',j===nx)
   e.tick.classList.toggle('past',j<=i)
   used.push([l,r])
  }
 }
 addEventListener('resize',layout)
 function where(){
  const w=api.where(),l=api.step
  return {...w,x:w.meters/distance,c:{A:l.A,L:l.B,r:l.run,s:t=>l.clock(t).s}}
 }
 window.line90stats=stats
 window.line90={where,stats,dwell:()=>api.step.dwell,get plan(){return {train,legs}}}
 function refresh(){
  if(!window.ride?.state||core.changing)return
  if(legs!==api.legs){plot();shownX=null;last=-1;lastT=NaN}
  const w=where(),l=api.step
  if(!api.seeking&&!window.N90&&api.next)window.prep90().catch(e=>console.error(e))
  const sleigh=window.sleighRideView
  if(last===w.index&&lastT===w.t&&lastView===sleigh)return
  lastView=sleigh
  if(last!==w.index){
   last=w.index;layout()
   title.textContent=sleigh ? sleigh.title(destination) : core.line.line+' '+train+' 次 往 '+destination
  }
  lastT=w.t
  const x=Math.round(w.x*1e4)/1e4 // 不到 0.1 px 的變化不寫，免得每格重排版面
  if(x!==shownX){shownX=x;knob.style.left=pos(x);fill.style.width='calc('+x+' * (100% - 18px))';track.setAttribute('aria-valuenow',Math.round(x*100))}
  const at=w.t>=l.run&&l.b.stop,finish=at&&!api.next,turn=l.turn&&w.t>=l.run-l.toPause||l.fromPause&&w.t<l.fromPause
  const technical=(w.t<0&&!l.a.stop)||(w.t>=l.run&&!l.b.stop&&l.dwell>0)
  const txt=sleigh ? sleigh.status(at?l.b.name:w.t<0?l.a.name:w.next,at||w.t<0,finish) : technical?'待避 '+(w.t<0?l.a.name:l.b.name):finish?'終點 '+l.b.name:turn?'折返 '+(l.turn&&w.t>=l.run-l.toPause?l.b.name:l.a.name):at?'停靠 '+l.b.name:w.t<0&&l.a.stop?'停靠 '+l.a.name:'下一站 '+w.next
  if(next.textContent!==txt)next.textContent=txt
  const target=legs.find(x=>x.index>=l.index&&x.b.stop)||legs.at(-1)
  const waiting=at||w.t<0
  const meters=finish||turn||waiting?'':Math.round(target.distance+target.M-w.meters).toLocaleString('en-US')
  const label=sleigh?sleigh.distance(meters,waiting,finish):
    finish?'已抵達':turn?'換向中':waiting?'停站中':'距下一站 '+meters+' m'
  if(left.textContent!==label)left.textContent=label
 }
 window.trip23.refresh=refresh
 function frame(){refresh();requestAnimationFrame(frame)}
 api.mounted().then(frame)
}
