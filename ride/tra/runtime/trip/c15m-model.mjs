// 行程只存班表與站間索引。相鄰站間共用交界速度與停點，不把路線字尾當成車頭方向。
const norm=name=>({'左營(舊城)':'左營','新城 (太魯閣)':'新城','臺北-環島':'臺北'}[name]||name)
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
const assert=(ok,why)=>{if(!ok)throw Error('trip23 '+why)}
export function compile(plan,catalog,q){
 const {parts,stops,train}=plan
 assert(Array.isArray(parts)&&parts.length&&Array.isArray(stops)&&stops.length>=2&&train!=null,'缺少行程')
 const shenmu=q.get('trip23turn')!=='0'&&parts.some((p,i)=>{
  const b=parts[i+1]?.line
  return (p.line==='afr-main-3-a'&&b==='afr-shenmu-a')||(p.line==='afr-shenmu-b'&&b==='afr-main-3-b')
 })
 const legs=[],sys=parts[0].line.split('-')[0],cols=new Map(catalog.map(l=>[l.id,l]))
 assert(['tra','afr'].includes(sys),'非台鐵或林鐵')
 for(const [part,p] of parts.entries()){
  const l=cols.get(p.line),S=l?.stations
  assert(l&&l.id.startsWith(sys+'-')&&Number.isInteger(p.first)&&Number.isInteger(p.last)&&p.first>=0&&p.first<=p.last&&p.last+1<S.length,'線別或段號 '+part)
  assert(norm(p.from)===norm(S[p.first].name)&&norm(p.to)===norm(S[p.last+1].name),'接入或離開站 '+part)
  for(let leg=p.first;leg<=p.last;leg++){
   const index=legs.length,a=stops[index],b=stops[index+1],run=b?.arrSec-a?.depSec
   assert(a&&b&&norm(a.name)===norm(S[leg].name)&&norm(b.name)===norm(S[leg+1].name),'站序 '+index)
   for(const x of [a,b])assert(Number.isFinite(x.arrSec)&&Number.isFinite(x.depSec)&&x.depSec>=x.arrSec&&typeof x.stop==='boolean','到開秒數／停通 '+x.name)
   assert(run>0&&(leg!==p.last||p.stop===b.stop),'行車秒數或停靠旗標 '+index)
   legs.push({index,part,serviceNo:plan.serviceNo??train,line:l.id,leg,key:[index,part,l.id,leg].join(':'),a,b,run,s:S[leg].s,len:S[leg+1].s-S[leg].s,reverse:/^afr-main-2-/.test(l.id)||shenmu&&/^afr-shenmu-/.test(l.id)})
  }
 }
 assert(stops.length===legs.length+1,'站數不符')
 const turn=x=>sys==='afr'&&(/^第[一二]分道$/.test(x.name)||shenmu&&x.name==='神木')
 let distance=0
 for(const [i,l] of legs.entries()){
  const prev=legs[i-1],next=legs[i+1]
  // 台鐵換線車站前後兩個場景是同一座月台，停點照來的那條線；林鐵換線一律停站點
  const offset=(k,x,shared)=>turn(x)||shared&&sys==='afr'?0:shared&&k===l.leg?prev.B-prev.len:(globalThis.stop90?.at?.(l.line,k)??0)
  l.A=offset(l.leg,l.a,prev&&prev.part!==l.part)
  l.B=l.len+offset(l.leg+1,l.b,next&&next.part!==l.part)
  l.M=l.B-l.A
  assert(l.M>0,'無效站距 '+i)
  l.distance=distance;distance+=l.M
  l.turn=turn(l.b)
  l.dwell=next?l.b.depSec-l.b.arrSec:Math.max(4,l.b.depSec-l.b.arrSec)
  l.hold=next?l.dwell-Math.min(4,l.dwell/2):l.dwell
  l.fromPause=turn(l.a)?.75:0;l.toPause=l.turn?.75:0
  l.span=l.run-l.fromPause-l.toPause
  assert(l.span>0,'無折返時間')
  l.avg=l.M/l.span
  l.next=stops.slice(i+1).find(x=>x.stop)?.name||stops.at(-1).name
 }
 // 速度兩端用相鄰站間較慢的平均速。中段巡航值由速度積分等於站距反解。
 for(const [i,l] of legs.entries()){
  const prev=legs[i-1],next=legs[i+1]
  l.start=prev?prev.hold-prev.dwell:l.a.arrSec-l.a.depSec
  l.v0=prev?.v1??0;l.v1=!next||l.b.stop||l.dwell>0||l.turn?0:Math.min(l.avg,next.avg)
  const d=Math.min(l.span*.42,Math.max(3,1.6*l.avg/(sys==='afr'?.35:.78)))
  const v=(l.M-d*(l.v0+l.v1)/2)/(l.span-d)
  const ramp=(u,w)=>u*w+(v-w)*u*u/(2*d)
  // 枋野是號誌站，試乘及自選段落也只停車，不開門。
  const boardA=l.a.stop&&l.a.name!=='枋野',boardB=l.b.stop&&l.b.name!=='枋野'
  l.clock=t=>{
   const h=Math.max(0,Math.min(l.span,t-l.fromPause)),k=l.span-h
   const x=h<d?ramp(h,l.v0):k<d?l.M-ramp(k,l.v1):ramp(d,l.v0)+v*(h-d)
   const speed=h<d?l.v0+(v-l.v0)*h/d:k<d?l.v1+(v-l.v1)*k/d:v
   const door=t<0&&boardA?smooth((-t-.4)/Math.min(2.4,Math.max(.1,-l.start-.4))):
    t>l.run&&boardB?smooth((t-l.run-.4)/Math.min(2.4,Math.max(.1,l.hold-.4))):0
   return {s:l.A+x,v:speed*3.6,door}
  }
 }
 const start=plan.start??{part:0,leg:parts[0].first,t:0}
 let entry=legs.find(l=>l.part===start.part&&l.leg===start.leg),t=start.t??0
 assert(entry&&entry.line===q.get('line')&&entry.leg===Number(q.get('stop')),'入口 line、stop 與 start 不符')
 assert(Number.isFinite(t)&&t>=entry.start&&t<=entry.run+entry.dwell,'入口時間越界')
 if(t>entry.run+entry.hold&&legs[entry.index+1]){t-=entry.run+entry.dwell;entry=legs[entry.index+1]}
 return {legs,parts,train:String(train),entry,t,distance,group:parts[0].line.slice(0,-2),origin:stops[0].name,destination:stops.at(-1).name}
}
