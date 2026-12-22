// 高捷錄音原作 buddhabeats，https://freesound.org/s/171192/ ，CC BY 3.0。素材已剪接與重排。
// 工作執行緒每半窗讀一次列車時間，兩聲道共用對齊位置。僅保留兩個重疊窗，不預先混完整站間。
const ramp=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a)))
const bound=(x,a,b)=>x<a?a:x>b?b:x
export class Engine66{
 constructor(sr){
  this.sr=sr
  this.h=Math.round(sr*1024/48000)
  this.W=this.h*2
  this.win=Float32Array.from({length:this.W},(_,i)=>.5-.5*Math.cos(i*Math.PI/this.h))
  this.output=[new Float32Array(this.W),new Float32Array(this.W)]
  this.cursor=this.h
  this.clips=[]
  this.prev=new Int32Array(10).fill(-1)
  this.seen=new Int32Array(10).fill(-5)
  this.count=0
  this.key=''
  this.cruise=[]
  this.t=0
  this.rate=1
  this.delta=0
  this.on=false
  this.amp=0
  this.peak=0
  this.frames=0
 }
 add(i,left,right){this.clips[i]=[left,right]}
 config({key,D,V,rate=1,t,lead=5.6,stay=6},force=false){
  const changed=this.key!==key||this.D!==D||this.rate!==rate||!this.on||force
  if(changed||Math.abs(t-this.t)>.105*rate){
   this.prev.fill(-1)
   this.t=t
   this.delta=0
   // 尋位時讓舊半窗自然收尾。若已淡到靜音，清空兩窗，避免帶出上一站。
   if(this.amp===0){
    this.output[0].fill(0);this.output[1].fill(0)
    this.cursor=this.h
   }
   this.resets=(this.resets||0)+1
  }else this.delta=bound((t-this.t)*2,-.05*rate,.05*rate)
  if(this.key!==key||this.D!==D){
   this.key=key;this.D=D;this.V=V;this.cruise.length=0
   let seed=1987
   for(let i=0;i<key.length;i++)seed=(Math.imul(seed,31)+key.charCodeAt(i))>>>0
   const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
   let last=-20
   for(let x=-7;x<D+2;){
    const L=3+random()*2
    let start
    for(let j=0;j<20;j++){
     start=random()*(18.18-L)
     if(Math.abs(start-last)>3)break
    }
    this.cruise.push({x,L,start})
    last=start;x+=L-.9
   }
   this.offset=1.1*random()
  }
  this.lead=lead;this.stay=stay;this.rate=rate;this.on=true
 }
 grain(id,p,g,slot=id){
  if(!(g>1e-9))return
  const [l,r]=this.clips[id],h=this.h,W=this.W,outL=this.output[0],outR=this.output[1]
  const high=l.length-W,mid=bound(Math.round(p*this.sr),0,high)
  let at=mid
  const ref=this.prev[slot]+h
  // 先稀疏比相位，再單樣本微調。以左右和的正規化互相關選一個共同偏移。
  if(this.seen[slot]===this.count-1&&ref>=h&&ref+h<=l.length){
   const radius=Math.floor(this.sr*.01455)
   const lo=Math.max(0,mid-radius),hi=Math.min(high,mid+radius)
   if(ref>=lo&&ref<=hi)at=ref
   else{
    let best=-Infinity
    for(let step=8;step>=1;step/=8){
     const a=step===8?lo:Math.max(lo,at-8),b=step===8?hi:Math.min(hi,at+8)
     for(let k=a;k<=b;k+=step){
      let dot=0,power=1e-12
      for(let i=0;i<h;i+=8){
       const v=l[k+i]+r[k+i]
       dot+=v*(l[ref+i]+r[ref+i]);power+=v*v
      }
      const score=dot/Math.sqrt(power)
      if(score>best){best=score;at=k}
     }
    }
   }
  }
  this.prev[slot]=at;this.seen[slot]=this.count
  const a=Math.sqrt(g)
  for(let i=0;i<W;i++){
   const z=a*this.win[i]
   outL[i]+=l[at+i]*z;outR[i]+=r[at+i]*z
  }
 }
 hop(){
  const h=this.h
  for(let c=0;c<2;c++){
   const a=this.output[c]
   a.copyWithin(0,h);a.fill(0,h)
  }
  this.count++;this.cursor=0
  const t=this.t,D=this.D,V=this.V,B=D-V,s=this.sr
  const v=this.profile?this.profile(t):Math.max(0,Math.min(t,V,D-t))
  const f=v*5.32,fast=V*5.32>98
  const exit=ramp(t,-.25,.15)
  const up=fast?ramp(f,84,98):ramp(t,V-.8,V+.6)
  const down=fast?ramp(f,90,82):ramp(t,B-.5,B+.7)
  const cruise=t<V+1?up:1-down
  if(t<B)this.grain(3,.23+Math.min(v,98.5/5.32),(1-up)*exit)
  if(cruise>0&&t>0)for(let j=0;j<this.cruise.length;j++){
   const {x,L,start}=this.cruise[j],dt=t-x
   if(dt<0)break
   if(dt<L)this.grain(4,start+dt,cruise*Math.min(1,dt/.9,(L-dt)/.9),4+4*(j&1))
  }
  if(t>B-.5){
   const top=ramp(f,44,50),bottom=1-ramp(f,27,33)
   this.grain(5,.8+(86-Math.min(86,f))/4.6,top*down)
   if(t>=B){
    this.grain(3,.23+v,Math.max(0,1-top-bottom)*1.188502,9)
    this.grain(6,7.5+(t<D?-f/3.96:t-D),bottom*(1-ramp(t-D,1.6,2.2)))
   }
  }
  if(t<.45){
   this.grain(2,t+1.55+this.offset,(1-exit)*ramp(t,-.75,-.45))
   // 兩段提示音一秒讀一秒。關門素材第 4.822 秒的鎖舌對齊 t = -0.6。
   // 最後一聲延續到起步後，與牽引聲自然交疊。
   const phase=t+5.422
   const gain=ramp(phase,0,.40)
   this.grain(0,t+9.9,1-gain)
   this.grain(1,phase,gain*(1-ramp(phase,5.665,5.835)))
  }
  if(t>D){
   // 片頭有 0.599 秒環境，第一聲約為 D+1.949。第四聲至 D+5.775。
   const z=t-D,phase=z-1.35
   this.grain(7,phase,ramp(phase,0,.35)*(1-ramp(z,5.82,6)))
  }
 }
 read(l,r){
  if(!this.on&&this.amp===0)return
  const sr=this.sr,step=(this.rate+this.delta)/sr
  let n=0
  while(n<l.length){
   if(this.cursor>=this.h)this.hop()
   const length=Math.min(this.h-this.cursor,l.length-n)
   const a=this.output[0],b=this.output[1]
   for(let j=0;j<length;j++){
    this.amp=bound(this.amp+(this.on?1:-1)/(sr*.012),0,1)
    // 換段前的最後 20 毫秒逐樣本收至零，避免切到下一份門口環境時跳階。
    const level=this.amp*bound((this.D+this.stay-this.t-(j+1)*step)/.020,0,1)
    l[n]=a[this.cursor]*level;r[n]=b[this.cursor]*level
    this.peak=Math.max(this.peak,Math.abs(l[n]),Math.abs(r[n]))
    n++;this.cursor++
   }
   this.t+=length*step
  }
  this.frames+=l.length
 }
}
if(typeof AudioWorkletProcessor!=='undefined'){
 class Motor66 extends AudioWorkletProcessor{
  constructor(){
   super()
   const e=this.e=new Engine66(sampleRate)
   this.remaining=8
   this.port.onmessage=({data:m})=>{
    if(m.clip!=null){
     e.add(m.clip,m.l,m.r)
     if(!--this.remaining)this.port.postMessage({ready:true})
    }else if(m.off)e.on=false
    else if(m.end)this.end=true
    else if(!this.remaining)e.config({...m,t:m.t+bound(currentTime-m.at,0,.08)*m.rate},m.seek)
   }
  }
  process(inputs,outputs){
   if(this.end)return false
   const e=this.e
   if(!this.remaining&&(e.on||e.amp)){
    e.read(outputs[0][0],outputs[0][1])
    if(e.frames-e.last>sampleRate/4||!e.last||e.amp===0){
     this.port.postMessage({frames:e.frames,peak:e.peak,t:e.t,resets:e.resets,key:e.key,on:e.on})
     e.last=e.frames;e.peak=0
    }
   }
   return true
  }
 }
 registerProcessor('rail-island-krtc',Motor66)
}
