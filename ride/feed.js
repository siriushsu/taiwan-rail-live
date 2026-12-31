// 台鐵列車視角的地圖端：把這一刻的本車與附近每一班車整理成純資料，讓車窗照著地圖畫。
// 資料格式寫在 ride/tra/runtime/trip/feed.mjs 檔首；App 由原生端照同一份格式送。
(() => {
  'use strict';
  if (window.RideFeed) return;
  const BACK=420, FORE=1080, LEFT=700, STEP=5, LEAD=180;   // 秒
  const BOX=9000, SLICES=10;                              // 附近的範圍（公尺），名冊分幾次掃完
  const engine=()=>window.railIslandPhysical, plain=(s,t)=>t;
  const idOf=tr=>String(tr.train)+(tr.stops._prevNight ? '*' : '');
  const counts=tr=>tr.sys==='tra_sched' && tr.stops?.length>1 && !tr._cancelled && !tr.cancelled && !tr.loop &&
    !tr.xmasSleigh && !isPlayTrain(tr);

  // 聖誕老人雪橇只當本車，不算在別班車的鄰車裡
  const rides=tr=>counts(tr) || tr.xmasSleigh===true && tr.stops?.length>1;

  // 這班車此刻的班表秒，已扣誤點與跟車落後的秒數，與地圖畫車（trainPos）用的是同一個時鐘；不在地圖上回 null。
  // 始發前在地圖上停在月台等開車，秒數照樣倒數。
  // ahead＝月台視角快轉時，比地圖時刻多走了幾秒
  function clock(tr,r,ahead=0) {
    if (!ahead && traLFHidden(tr)) return null;
    const late=liveDelaySec(tr), raw=state.simSec+ahead-late, s=r.schedule, own=traOriginWaitT(tr,raw,late), lag=traFollowSec(tr,ahead ? undefined : own);
    const shown=schedWrapT(tr.stops,own-lag,r.maxHold);
    if (shown<s[0].arrSec || shown>s.at(-1).depSec) return null;
    return Math.max(s[0].arrSec-LEAD,Math.min(shown,schedWrapT(tr.stops,raw-lag,r.maxHold)));
  }
  // 行車資料是照哪一份派車與行駛曲線取的；地圖改派股道或重算曲線就要重取
  const basis=r=>[r,r.plan,r.meet,r.approach,r.cuts];
  const alike=(a,b)=>!!a && a.every((x,i)=>x===b[i]);
  const at=(s,t)=>{ let i=0; while (i<s.length-2 && s[i+1].arrSec<=t) i++; return i; };

  // 取一段時間的位置，前後都取到整個站間。每取幾點就讓出一次，不佔住畫面。
  function* trace(car,r,now,legs) {
    const {tr}=car, s=r.schedule, ids=r.plan.pathIds, n=ids.length, here=at(s,now);
    const first=at(s,now-BACK), last=Math.max(at(s,now+FORE),Math.min(n-1,here+legs));
    const a=Math.max(0,first-1), b=Math.min(n,last+2), t=[], c=[];
    const line=engine().geometry.route(ids.slice(a,b),tr.sys,tr.color||'#547466',{prefixM:a?0:250,suffixM:b<n?0:250});
    let k=0;
    function put(sec) {
      if (t.length && sec<t.at(-1)+.01) return;
      // 取樣會換掉這班車目前的線形快取，用完放回去
      const keep=[r.activeRoute,r.routeFrom,r.routeTo], p=engine().sample(tr,sec,{wrap:plain});
      if (p) {
        const m=p.chainageM-p.route.offsets[p.segmentIndex-r.routeFrom]+line.offsets[p.segmentIndex-a];
        t.push(sec); c.push(Math.max(c.at(-1)??0,m));
      }
      [r.activeRoute,r.routeFrom,r.routeTo]=keep;
    }
    put(s[first].arrSec);
    for (let i=first;i<=last;i++) {
      const stops=[];
      // 派車表沒有、中途照停的站
      for (const x of r.cuts?.[i]||[]) stops.push(tr.stops[x.k].arrSec,tr.stops[x.k].depSec);
      for (let sec=s[i].depSec;sec<s[i+1].arrSec;sec+=STEP) {
        while (stops.length && stops[0]<sec) put(stops.shift());
        put(sec);
        if (++k%10===0) yield;
      }
      put(s[i+1].arrSec); put(s[i+1].depSec);
    }
    const xy=new Array(line.coordinates.length*2);
    line.coordinates.forEach((p,i)=>{xy[i*2]=p[0];xy[i*2+1]=p[1];});
    const sp=specialOf(tr);
    return {first:!first,last:last===n-1,run:{no:car.no,train:String(tr.train),type:tr.typeName,car:tr.carName,to:tr.stops.at(-1).name,
      len:tr.xmasSleigh ? 0 : engine().formationLengthM(tr),over:tr.xmasSleigh || undefined,named:sp?.named?.id,stock:sp?.stock?.id,branch:sp?.branch?.id,track:{xy,m:line.path.d},t,c}};
  }

  // 某一站停在哪裡（經緯度），k 為班表第幾站。算過就記著，改派股道才重算
  const places=new WeakMap();
  function place(tr,k) {
    const r=engine()?.record?.(tr); if (!r) return null;
    const b=basis(r), had=places.get(tr); if (had?.k===k && alike(had.b,b)) return had.xy;
    const keep=[r.activeRoute,r.routeFrom,r.routeTo], s=tr.stops[k]; let xy=null;
    try { const p=engine().sample(tr,(s.arrSec+s.depSec)/2,{wrap:plain}); if (p) xy=[p.lon,p.lat]; } catch {}
    [r.activeRoute,r.routeFrom,r.routeTo]=keep; places.set(tr,{k,b,xy}); return xy;
  }

  // 一個車窗頁一份。只記住送過什麼，畫面與計時都在車窗那邊。
  // spot＝月台視角：沒有本車，以車站 {lon,lat} 為中心，送附近每一班車。keep：正坐著、要在這裡下車的那班
  function open(tr,spot) {
    if (spot ? !engine()?.record : !rides(tr) || !engine()?.record?.(tr)) return null;
    const me=spot ? {} : {no:idOf(tr),tr,legs:3,d:-1}, cars=new Map();
    let part=0, job=null, now=null, sim=null, listed=new Set(), ahead=0;
    // 終點站的到與離是同一秒，過了那一秒地圖就不畫了。人還沒下車的那班多停 STAY 秒；不在這段時間回 null
    const STAY=90, over=o=>{ if (!spot?.keep || o!==spot.keep) return null; const end=engine().record(o)?.schedule.at(-1).depSec, d=end==null ? -1 : ((state.simSec+ahead-liveDelaySec(o)-end)%86400+86400)%86400; return d>=0 && d<STAY ? end+d : null; };

    function due(car) {
      const r=engine().record(car.tr);
      if (!r) return null;
      car.sec=clock(car.tr,r,ahead);
      if (car.sec==null) { if (car!==me && over(car.tr)==null) return null; car.sec=r.schedule.at(-1).depSec; }
      const b=basis(r), s=r.schedule;
      if (alike(car.bad,b)) return null;
      if (car.run && alike(car.basis,b)) {
        const need=Math.max(car.sec+LEFT,car.legs ? s[Math.min(s.length-1,at(s,car.sec)+car.legs)].arrSec : 0);
        if ((car.first || car.sec>=car.run.t[0]+30) && (car.last || need<=car.run.t.at(-1))) return null;
      }
      return {car,b,it:trace(car,r,car.sec,car.legs||0)};
    }
    function pick() {
      let v=spot ? null : due(me);
      if (v) return v;
      for (const car of [...cars.values()].sort((x,y)=>x.d-y.d)) if ((v=due(car))) return v;
      return null;
    }
    function scan() {
      const p=spot || trainPos(tr,state.simSec);
      if (!p) return;
      const kx=111195*Math.cos(p.lat*Math.PI/180);
      for (let i=part;i<state.trains.length;i+=SLICES) {
        const o=state.trains[i];
        if (o===tr || !counts(o)) continue;
        const no=idOf(o), q=no!==me.no && trainPos(o,state.simSec+ahead);
        const d=q?.physical ? Math.hypot((q.lon-p.lon)*kx,(q.lat-p.lat)*111195) : over(o)!=null ? 0 : Infinity;
        if (d>BOX) { if (cars.get(no)?.tr===o) cars.delete(no); continue; }
        const car=cars.get(no);
        if (car?.tr===o) car.d=d; else cars.set(no,{no,tr:o,d});
      }
      part=(part+1)%SLICES;
    }
    // 整份名冊掃一輪。平常每包只掃一小份，跳時間後要先掃完，旁邊的車才不會晚到
    function look() { for (let i=0;i<SLICES;i++) scan(); }
    // 做一點準備工作，最多花 ms 毫秒；都備妥回 true
    function work(ms) {
      const end=performance.now()+ms;
      for (;;) {
        job??=pick();
        if (!job) return true;
        let x;
        try { x=job.it.next(); } catch(e) { x={failed:true}; console.warn('行車資料',job.car.no,e); }
        if (x.failed) { job.car.bad=job.b; job=null; }
        else if (x.done) {
          const {car,b}=job, r=engine().record(car.tr);
          // 取到一半又改派就重來
          if (r && alike(b,basis(r))) { Object.assign(car,x.value,{basis:b}); if (car.last && spot?.keep===car.tr) { const {t,c}=car.run; t.push(t.at(-1)+STAY); c.push(c.at(-1)); } }
          job=null;
        }
        if (performance.now()>=end) return false;
      }
    }
    // 班表鐘停住：待避中等前車時，誤點每秒跟著長，班表秒不動。
    // 完全不動的隔一包就認得出來；一秒退一格的要隔久一點才看得出來
    function state1(car,sec) {
      const stuck=(m,least)=>!!m && now-m.now>=least && now-m.now<5 && sec-m.sec>-.1 && sec-m.sec<.2*(now-m.now), m=car.mark;
      if (!m || now-m.now>=.8 || now<m.now) { car.hold=stuck(m,.8); car.mark={now,sec}; }
      // 始發前在月台上等開車，地圖上的車一動也不動，秒數卻照樣倒數，不能當成停住
      const still=stuck(car.prev,.15), p=car===me && !(sec<engine().record(tr)?.schedule[0].arrSec) ? traFollowPace(tr) : null;
      car.prev={now,sec};
      // 本車直接問地圖：停著等是 0；起步加速比 1 慢、追回落後比 1 快，讓車窗照同樣的快慢接下去
      if (p!=null) return p<.003 ? {sec,hold:true} : Math.abs(p-1)>.02 ? {sec,pace:Math.round(p*1000)/1000} : {sec};
      return car.hold || still ? {sec,hold:true} : {sec};
    }
    return {
      work, look,
      get own() { return me.run; },
      // 本車備妥、名冊掃過一輪
      prepare(ms) { if (!cars.size) look(); return work(ms) && !!spot || !!me.run; },
      set ahead(v) { ahead=v; },
      // 換到新的車窗頁：全部重送
      reset() { me.sent=null; for (const car of cars.values()) car.sent=null; },
      // 這一刻的行駛包。most＝這次最多附幾班新的行車資料
      packet(rate,most=2) {
        // 跨午夜時地圖時刻歸零，送出的時刻接著往上加
        let step=sim==null ? 0 : state.simSec-sim;
        if (step<-43200) step+=86400; else if (step>43200) step-=86400;
        now=now==null ? state.simSec : now+step; sim=state.simSec;
        scan();
        const r=!spot && engine().record(tr), sec=r && clock(tr,r,ahead);
        const own=spot ? null : state1(me,sec??me.run.t.at(-1)), list=[], runs={}, on=new Set();
        if (own && me.sent!==me.run) own.run=me.sent=me.run;
        // 停在往前的那個時刻時照那時另外排一次位，附近的車才不會疊在一起；快轉那幾秒車子一閃而過，用不著
        const read=a=>new Map([...cars.values()].map(car=>{ const v=car.run && engine().record(car.tr); return [car,v && clock(car.tr,v,a)]; }));
        const secs=ahead && rate<4 ? traLFLook(ahead,()=>read(0)) : read(ahead);
        for (const car of [...cars.values()].sort((x,y)=>x.d-y.d)) {
          const t=secs.get(car) ?? over(car.tr);
          if (t==null || t===false || t>car.run.t.at(-1)+1) continue;
          if (car.sent!==car.run) { if (most-->0) runs[car.no]=car.sent=car.run; else if (!car.sent) continue; }
          list.push({no:car.no,...state1(car,t)}); on.add(car.no);
        }
        for (const no of listed) if (!on.has(no) && cars.has(no)) cars.get(no).sent=null;
        listed=on;
        return {v:1,at:now+ahead,rate,own,cars:list,runs};
      }
    };
  }
  window.RideFeed=Object.freeze({open,place,pending:()=>!engine()?.record}); // pending：股道資料還沒載好
})();
