// 台鐵、阿里山林鐵與台糖溪湖線、橋頭線。依車廂目錄核對雙向站序，再按相鄰站辨識實際路線。
(() => {
  'use strict';
  const Q = new URLSearchParams(location.search);
  if (Q.get('ridesys') === '0' || (Q.get('ridetra') === '0' && Q.get('rideafr') === '0')) return;
  const groups = {
  "tra_sched": {
    "tra-west-north": "基隆|三坑|八堵|七堵|百福|五堵|汐止|汐科|南港|松山|臺北|萬華|板橋|浮洲|樹林|南樹林|山佳|鶯歌|鳳鳴|桃園|內壢|中壢|平鎮|埔心|楊梅|富岡|新富|北湖|湖口|新豐|竹北|北新竹|新竹|三姓橋|香山|崎頂|竹南",
    "tra-mountain": "竹南|造橋|豐富|苗栗|南勢|銅鑼|三義|泰安|后里|豐原|栗林|潭子|頭家厝|松竹|太原|精武|臺中|五權|大慶|烏日|新烏日|成功|彰化",
    "tra-coast": "竹南|談文|大山|後龍|龍港|白沙屯|新埔|通霄|苑裡|日南|大甲|臺中港|清水|沙鹿|龍井|大肚|追分|彰化",
    "tra-west-south": "彰化|花壇|大村|員林|永靖|社頭|田中|二水|林內|石榴|斗六|斗南|石龜|大林|民雄|嘉北|嘉義|水上|南靖|後壁|新營|柳營|林鳳營|隆田|拔林|善化|南科|新市|永康|大橋|臺南|保安|仁德|中洲|大湖|路竹|岡山|橋頭|楠梓|新左營|左營(舊城)|內惟|美術館|鼓山|三塊厝|高雄",
    "tra-pingtung": "高雄|民族|科工館|正義|鳳山|後庄|九曲堂|六塊厝|屏東|歸來|麟洛|西勢|竹田|潮州|崁頂|南州|鎮安|林邊|佳冬|東海|枋寮",
    "tra-south-link": "枋寮|加祿|內獅|枋山|枋野|大武|瀧溪|金崙|太麻里|知本|康樂|臺東",
    "tra-taitung": "臺東|山里|鹿野|瑞源|瑞和|關山|海端|池上|富里|東竹|東里|玉里|三民|瑞穗|富源|大富|光復|萬榮|鳳林|南平|林榮新光|豐田|壽豐|平和|志學|吉安|花蓮",
    "tra-north-link": "花蓮|北埔|景美|新城 (太魯閣)|崇德|和仁|和平|漢本|武塔|南澳|東澳|永樂|蘇澳新",
    "tra-yilan": "蘇澳|蘇澳新|新馬|冬山|羅東|中里|二結|宜蘭|四城|礁溪|頂埔|頭城|外澳|龜山|大溪|大里|石城|福隆|貢寮|雙溪|牡丹|三貂嶺|猴硐|瑞芳|四腳亭|暖暖|八堵",
    "tra-neiwan": "北新竹|千甲|新莊|竹中|上員|榮華|竹東|橫山|九讚頭|合興|富貴|內灣",
    "tra-liujia": "竹中|六家",
    "tra-pingxi": "三貂嶺|大華|十分|望古|嶺腳|平溪|菁桐",
    "tra-shenao": "瑞芳|海科館|八斗子",
    "tra-jiji": "二水|源泉|濁水|龍泉|集集|水里|車埕",
    "tra-shalun": "中洲|長榮大學|沙崙",
    "tra-chengzhui": "追分|成功"
  },
  "afr_sched": {
    "afr-main-1": "嘉義|北門|鹿麻產|竹崎|樟腦寮|獨立山|梨園寮|交力坪|水社寮|奮起湖|多林|十字路|屏遮那|第一分道",
    "afr-main-2": "第一分道|第二分道",
    "afr-main-3": "第二分道|二萬平|神木",
    "afr-zhushan": "阿里山|對高岳|祝山",
    "afr-shenmu": "神木|阿里山",
    "afr-zhaoping": "阿里山|沼平"
  },
  "tsc_sched": {
    "tsc-xihu": "溪湖|草埔",
    "tsc-qiaotou": "花卉中心|捷運橋頭糖廠",
    "tsc-wushulin": "烏樹林|新頂埤",
    "tsc-xinying": "新營|中興|火燒店",
    "tsc-suantou": "蒜頭|故宮南院"
  }
};
  /* END CATALOG */

  const aliases = new Map([['左營','左營(舊城)'], ['新城','新城 (太魯閣)'], ['臺北-環島','臺北']]);
  const maps = new Map();
  function getEdges(sys) {
    if (maps.has(sys)) return maps.get(sys);
    const edges = new Map();
    for (const [id,list] of Object.entries(groups[sys])) {
      const names = list.split('|');
      for (let i=0; i<names.length-1; ++i) {
        const a = names[i], b = names[i+1];
        edges.set(a+'|'+b, {line:id+'-a', leg:i});
        edges.set(b+'|'+a, {line:id+'-b', leg:names.length-2-i});
      }
    }
    maps.set(sys, edges);
    return edges;
  }

  // 純資料投影。地圖的 segLn、待避同伴等可能帶循環參照，不送入 iframe。
  function seasonal(tr) {
    if (tr?.sys !== 'tra_sched' || tr.xmasSleigh !== true) return false;
    const t=tr._sleighTrip, xs=state.xmasSleigh;
    return !!t && !!xs && t.day===xs.day && xs.day===xmasSleighDay() && Number.isInteger(t.n) &&
      xs.recs[t.n]===tr && xs.trips[t.n]===t && tr.train==='xmas-sleigh/'+t.day+'/'+t.n;
  }
  function make(tr) {
    if (!tr || !groups[tr.sys] || tr.loop || tr._cancelled ||
        tr.mine===true || (tr.xmasSleigh && !seasonal(tr)) ||
        !Array.isArray(tr.stops) || tr.stops.length<2 ||
        !['string','number'].includes(typeof tr.train) || (!tr.xmasSleigh && !(tr.sys==='tsc_sched' ? /^[A-Z]+\d+$/ : tr.sys==='afr_sched' ? /^(ZS)?\d+$/ : /^\d+$/).test(String(tr.train)))) return null;
    const edges = getEdges(tr.sys);
    const parts = [], stops = [];
    let prev;
    for (const s of tr.stops) {
      if (!s || typeof s.name!=='string' || !s.name || s.name.includes('|') ||
          !Number.isFinite(s.arrSec) || !Number.isFinite(s.depSec) ||
          s.arrSec>s.depSec || typeof s.stop!=='boolean' ||
          (!s.stop && s.arrSec!==s.depSec && !s._plannedDwell)) return null;
      const {name,arrSec,depSec,stop} = s;
      const key = tr.sys==='tra_sched' ? (aliases.get(name) || name) : name;
      if (stops.length) {
        const a = stops[stops.length-1], edge = edges.get(prev+'|'+key);
        if (!edge || a.depSec>=arrSec) return null;
        const p = parts[parts.length-1];
        if (p && p.line===edge.line && p.last+1===edge.leg) {
          p.last=edge.leg; p.to=name; p.stop=stop;
        } else {
          parts.push({line:edge.line,first:edge.leg,last:edge.leg,from:a.name,to:name,stop});
        }
      }
      stops.push({name,arrSec,depSec,stop});
      prev=key;
    }
    return {train:String(tr.train),parts,stops};
  }

  // i 是地圖 trainSeg 的站序。到站停留歸前段，瞬間通過歸下一段。
  function at(plan,i,dwell=false) {
    if (!plan || !Array.isArray(plan.stops) || !Array.isArray(plan.parts) ||
        !Number.isInteger(i) || i<0 || i>=plan.stops.length) return null;
    const s=plan.stops[i];
    const index=(i>0 && (i===plan.stops.length-1 || (dwell && (s.stop || s.arrSec<s.depSec)))) ? i-1 : i;
    let j=index;
    for (let part=0;part<plan.parts.length;part++) {
      const {line,first,last}=plan.parts[part], count=last-first+1;
      if (j<count) return {part,line,leg:first+j,index};
      j-=count;
    }
    return null;
  }

  // sec 已由外殼扣除即時誤點及阻擋，並用原地圖 schedWrapT 處理跨夜。
  function pos(plan,sec) {
    const s=plan?.stops;
    if (!Number.isFinite(sec) || !Array.isArray(s) || s.length<2 ||
        sec<s[0].arrSec || sec>s[s.length-1].depSec) return null;
    let lo=0, hi=s.length;
    while (hi-lo>1) {
      const m=(lo+hi)>>1;
      if (s[m].arrSec<=sec) lo=m; else hi=m;
    }
    const dwell=sec<=s[lo].depSec && (s[lo].stop || s[lo].arrSec<s[lo].depSec);
    const p=at(plan,lo,dwell);
    if (!p) return null;
    const dep=s[p.index].depSec;
    return {...p,t:sec-dep,sec,run:s[p.index+1].arrSec-dep,dwell};
  }

  // 兩站之間沿途的車站，頭尾都含；走站數最少的那條線
  function between(sys,a,b) {
    const edges=getEdges(sys), next=new Map(), from=new Map(), key=n=>aliases.get(n)||n;
    a=key(a); b=key(b);
    for (const e of edges.keys()) { const [x,y]=e.split('|'); if (!next.has(x)) next.set(x,[]); next.get(x).push(y); }
    from.set(a,null);
    for (const x of from.keys()) { if (x===b) break; for (const y of next.get(x)||[]) if (!from.has(y)) from.set(y,x); }
    if (!from.has(b)) return null;
    const path=[]; for (let x=b;x!==null;x=from.get(x)) path.unshift(x);
    return path;
  }

  window.S21Trips=Object.freeze({make,at,pos,seasonal,between,keyOf:n=>aliases.get(n)||n});
})();

// 山海號、平原號在地圖上只記大站，一圈接一圈沒有終點。上車時把此刻這一程（臺北到枋寮，或枋寮到臺北）
// 補滿沿途車站，當成一班普通的車交給車窗。這班車不放進名冊，其他列車的時刻、股道與待避都不受影響。
(() => {
  'use strict';
  if (!window.S21Trips) return;
  const DAY=86400, cache=new WeakMap(), owner=new WeakMap(), key=n=>window.S21Trips.keyOf(n);
  function build(tr) {
    const api=window.S21Trips, whole=tr.stops, apex=tr.loopApexIdx, at=new Map();
    const lines=state.systems?.find(s=>s.id===tr.sys)?._track?.lines;
    if (!lines || !(apex>0) || !(whole[0].depSec>whole[0].arrSec)) return null;
    for (const o of state.trains) if (o.sys===tr.sys && !o.loop && !isPlayTrain(o)) for (const s of o.stops) if (!at.has(key(s.name))) at.set(key(s.name),s);
    const trips=[];
    for (const [a,b] of [[0,apex],[apex,whole.length-1]]) {
      const way=[];
      for (let i=a;i<=b;i++) {
        const {name,lat,lon,arrSec,depSec,stop}=whole[i];
        if (i>a) {
          const names=api.between(tr.sys,whole[i-1].name,name);
          if (!names) return null;
          for (const n of names.slice(1,-1)) {
            const s=at.get(key(n)); if (!s) return null;
            way.push({name:s.name,lat:s.lat,lon:s.lon,arrSec,depSec:arrSec,stop:false});
          }
        }
        // 折返站的停靠算在下一程的開頭
        way.push({name,lat,lon,arrSec,depSec:i===b ? arrSec : depSec,stop:stop!==false});
      }
      const base={sys:tr.sys,train:tr.train,typeName:tr.typeName,carName:tr.carName,color:tr.color,loopName:tr.loopName};
      assignSchedShapePathsFor([{...base,stops:way}],lines);
      // 一圈 12 小時，同一程一天跑兩次。跨午夜的那次照一般夜車寫成超過 86400 秒
      for (const k of [0,1]) {
        const d=k*tr.loopSec, shift=way[0].arrSec+d>=DAY ? d-DAY : d;
        // 站間長度與地圖同樣取示意線形，不用實體股道的上限
        const stops=way.map(s=>({...s,arrSec:s.arrSec+shift,depSec:s.depSec+shift,physKm:undefined}));
        assignRunProfiles(stops,resolvePerf(tr),null,null,null,null);
        const trip={...base,stops}; owner.set(trip,tr); trips.push(trip);
      }
    }
    return trips;
  }
  const tripsOf=tr => {
    const s=tr.stops, line=s[0].segLn, mark=s[1].arrSec;
    let c=cache.get(tr);
    if (c?.stops!==s || c.line!==line || c.mark!==mark) cache.set(tr,c={stops:s,line,mark,trips:build(tr)});
    return c.trips||[];
  };
  // 地圖時刻 sec 時正在跑的那一程，以及它在那一程的班表秒
  function find(tr,sec) {
    sec=(sec%DAY+DAY)%DAY;
    for (const trip of tripsOf(tr)) for (const t of [sec,sec+DAY])
      if (t>=trip.stops[0].arrSec && t<trip.stops.at(-1).arrSec) return {trip,sec:t};
    return null;
  }
  const trip=(tr,sec=state.simSec) => find(tr,sec-lag(tr))?.trip || null;
  // 地圖也照這一程的實體股道畫，與車窗在同一個位置
  function pos(tr,sec) {
    const f=find(tr,sec);
    return f && window.railIslandPhysical?.sample(f.trip,f.sec,{wrap:(s,t)=>t}) || null;
  }

  // ── 讓真車 ──
  // 真車的時刻與股道完全不看這兩班，由這兩班自己讓：停在有空股的站，算好一路開到下一個有空股的站都不會跟真車搶同一段軌道才開。
  // 等掉的秒數記成落後（lag），跟真車被前車擋住時是同一個量，地圖、面板與車窗都照它扣；沒事就加速追回，不會開得比班表早。
  // BEHIND／MEET＝跟同向、對向的車至少隔幾秒，愈久以後的事愈不準，最多再加 VAGUE 秒；STAY＝要停下來等的那一股至少空這麼久；LOOK＝往前看幾秒；STOP＝晚了的時候大站最少停幾秒；GAP＝車頭離前車幾公尺；
  // LEAD＝始發車提前幾秒停在月台；DODGE＝真車幾秒內要用這一股就讓開；TRIES＝每次最多推演幾段。
  const BEHIND=40, MEET=20, STAY=600, LOOK=1500, STOP=30, GAP=20, LEAD=180, DODGE=60, TRIES=200, VAGUE=60, LATE=60;
  const runs=new Map(), pairs=new Map(), zones=new WeakMap(), tails=new Map();
  let names=null;
  const P=() => window.railIslandPhysical, len=id => traLFLen(P(),id);
  const apart=(a,b) => (a-b+129600)%DAY-43200;   // 兩個地圖時刻差幾秒，跨午夜也對
  const next=(trips,i) => trips.findIndex(o => (o.stops[0].arrSec-trips[i].stops.at(-1).arrSec)%DAY===0);
  // 班表曲線：第 k 段走到幾成是離站後第幾秒、以及反過來
  function curve(tr,r,k) {
    const a=r.stopIndexes?.[k] ?? k, b=r.stopIndexes?.[k+1] ?? k+1, s=tr.stops[a], span=r.stops[k+1].arrSec-r.stops[k].depSec;
    let p=s.rp, km=0;
    for (let q=a;q<b;q++) if (tr.stops[q].rp===p) km+=tr.stops[q].rpSegKm; else p=null;
    if (!p || !(km>0)) return {time:f => span*f, part:t => span>0 ? t/span : 1};
    return {time:f => Math.max(0,Math.min(span,s.rpDep+profProgToTime(p,(s.rpOff+f*km*1000)/p.L)-s.depSec)),
      part:t => Math.max(0,Math.min(1,(profTimeToProg(p,s.depSec+t-s.rpDep)*p.L-s.rpOff)/(km*1000)))};
  }
  const clock=(tr,r,k,m) => m<=0 ? r.schedule[k].depSec : r.schedule[k].depSec+curve(tr,r,k).time(Math.min(1,m/len(r.plan.pathIds[k])));
  // 真車車身中心走到第 j 段段首後 m 公尺處的班表秒；正好是停著的位置時，out 取離站、否則取到站
  function passes(tr,r,j,m,out) {
    const ids=r.plan.pathIds, sc=r.schedule;
    while (m<0 && j) m+=len(ids[--j]);
    while (m>=len(ids[j]) && j<ids.length-1) m-=len(ids[j++]);
    if (m<=0) return out ? sc[j].depSec : sc[j].arrSec-(j ? 0 : LEAD);
    if (m>=len(ids[j])) return out ? sc.at(-1).depSec : sc.at(-1).arrSec;
    return clock(tr,r,j,m);
  }
  // 起站停著時後半個車身在路徑外面：往後延伸的那段軌道當成另一條路徑，回傳它的代號
  function tail(id) {
    const k='後'+id; if (tails.has(k)) return k;
    const r=P().geometry.route([id],'tra_sched',null,{prefixM:250}), n=r.path.d.findIndex(d => d>=r.offsets[0]-.01);
    tails.set(k,{edges:r.edges.slice(0,n),path:{d:r.path.d.slice(0,n+1),length:r.path.d[n]}}); return k;
  }
  // 兩條路徑共用的軌道，a 上的 a0～a1 公尺就是 b 上的 b0～b1 公尺；up＝同方向
  function shared(a,b) {
    const k=a+'|'+b; let v=pairs.get(k); if (v) return v;
    const A=tails.get(a) || P().geometry.unfold(a), B=tails.get(b) || P().geometry.unfold(b), m=traLFEdges(B), da=A.path.d, db=B.path.d; v=[];
    A.edges.forEach((e,j) => {
      const n=m.get(e.edgeId); if (n===undefined) return;
      const up=(e.b>e.a)===(B.edges[n].b>B.edges[n].a), q=v.at(-1);
      if (q && q.up===up && Math.abs(q.a1-da[j])<.01 && Math.abs(up ? q.b1-db[n] : q.b0-db[n+1])<.01) { q.a1=da[j+1]; if (up) q.b1=db[n+1]; else q.b0=db[n]; }
      else v.push({up,a0:da[j],a1:da[j+1],b0:db[n],b1:db[n+1]});
    });
    pairs.set(k,v); return v;
  }
  // 共用的軌道，頭尾再接上岔口兩條腿還沒拉開的那一截：軌道不同，車身照樣會擦到。跟真車的排位用同一張表（index.html traLFFoul）
  function near(a,b) {
    const k=a+'~'+b; let v=pairs.get(k); if (v) return v;
    const A=tails.get(a) || P().geometry.unfold(a), B=tails.get(b) || P().geometry.unfold(b), m=traLFEdges(B), foul=traLFFoul(P()), l=shared(a,b).slice(); v=[];
    const at=(R,j,f) => { const e=R.edges[j], d=R.path.d; return d[j]+(e.b>e.a ? f : 1-f)*(d[j+1]-d[j]); };
    A.edges.forEach((e,j) => { for (const z of foul.get(e.edgeId) || []) {
      const n=m.get(z.id); if (n===undefined) continue;
      const x=[at(A,j,z.lo),at(A,j,z.hi)].sort((p,q) => p-q), y=[at(B,n,z.lo2),at(B,n,z.hi2)].sort((p,q) => p-q);
      l.push({up:((e.b>e.a)===(B.edges[n].b>B.edges[n].a))!==z.flip,a0:x[0],a1:x[1],b0:y[0],b1:y[1]});
    } });
    for (const z of l.sort((p,q) => p.a0-q.a0)) {
      const q=v.at(-1); if (q && q.up===z.up && z.a0<=q.a1+.5 && z.b0<=q.b1+.5 && z.b1>=q.b0-.5) Object.assign(q,{a1:Math.max(q.a1,z.a1),b0:Math.min(q.b0,z.b0),b1:Math.max(q.b1,z.b1)}); else v.push({...z});
    }
    pairs.set(k,v); return v;
  }
  // 另一班環島列車佔著 b 這條路徑，會不會碰到 id 的 lo～hi 公尺；起站往後延伸的那段，只有靠起站的半個車身才算
  const held=(id,b,lo,hi) => near(id,b).find(q => q.a1>lo && q.a0<hi && (!tails.has(b) || q.b1>tails.get(b).path.length-64));
  // 每一站有哪些真車、是它的第幾站
  function roster() {
    if (names?.list===state.trains) return names.at;
    const at=new Map();
    for (const tr of state.trains) {
      if (tr.sys!=='tra_sched' || tr.loop || isPlayTrain(tr)) continue;
      P().record(tr)?.stops.forEach((s,i) => { const k=key(s.name), l=at.get(k); if (l) l.push([tr,i]); else at.set(k,[[tr,i]]); });
    }
    names={list:state.trains,at}; return at;
  }
  // 真車的班表秒加多少是這一程的時間軸：[最早,最晚,半個車長]。被擋住的車可能追回來，所以有兩個值；今天不會再出現的回 null。
  // 有官方誤點的時候再前後各放寬 LATE 秒：誤點一改就是一分鐘，真車會當場挪位置
  function shift(E,tr,r) {
    let v=E.shift.get(tr); if (v!==undefined) return v;
    // 正好在這一秒跑完的車，下一秒的站位裡已經沒有它，此刻還停在終點
    const half=P().formationLengthM(tr)/2, last=_traLF.b.has(tr) ? null : _traLF.a.get(tr), b=last || _traLF.b.get(tr), sc=r.schedule, at=last && !_traLF.flat ? E.at-1 : E.at;
    if (tr._cancelled || tr.cancelled) v=null;
    else if (b) v=[at-Math.max(b.t,b.x),at-Math.min(b.t,b.x),half];
    else if (_traLF.hidden.some(F => F.tr===tr)) v=[E.at-sc[0].depSec,E.at-sc[0].depSec,half];
    else if (tr.stops._prevNight) v=null; // 昨晚跨夜過來的班已經開完
    else {
      let d=E.at-E.sim+liveDelaySec(tr);
      if (sc[0].arrSec+d<E.at-LEAD) d+=DAY;
      v=[d,d,half];
    }
    if (v && _traLF.on && !E.close) { v[0]-=LATE; v[1]+=LATE; }
    E.shift.set(tr,v); return v;
  }
  // 接下來會用到第 k 段這條路徑的真車（同一次推演裡每條路徑只查一次）
  function foes(E,o,k,id) {
    const memo=o.i+'|'+k+'|'+id, had=E.foes.get(memo); if (had) return had;
    const out=[], seen=new Set(), at=roster(); E.foes.set(memo,out);
    for (const n of [o.r.stops[k].name,o.r.stops[k+1].name]) for (const [tr,i] of at.get(key(n)) || []) {
      const r=P().record(tr), v=r && shift(E,tr,r); if (!v || r.schedule[i].depSec+v[1]<E.own-600 || r.schedule[i].arrSec+v[0]>E.own+2*LOOK) continue;
      for (const j of [i-1,i]) {
        const b=r.plan.pathIds[j]; if (b===undefined) continue;
        let c=zones.get(r.plan); if (!c) zones.set(r.plan,c=new Map());
        let z=c.get(j+'|'+id); if (z && seen.has(z)) continue;
        if (!z) c.set(j+'|'+id,z=near(id,b).map(q => {
          const when=(a,out) => { const x=q.up ? q.b0+a-q.a0 : q.b1-a+q.a0; return passes(tr,r,j,out ? x+v[2] : x-v[2],out); };
          return {tr,...q,when,in0:when(q.a0),out0:when(q.a0,true),in1:when(q.a1),out1:when(q.a1,true)};
        }));
        seen.add(z); for (const q of z) out.push({z:q,e:v[0],l:v[1]});
      }
    }
    return out;
  }
  // 本車第 k 段照 at(s)（車身中心到 s 公尺的時刻）開，lo～hi 公尺之間會不會跟真車搶：會＝null（E.by 是哪一班、E.wait 要再晚幾秒才行、E.m 從哪裡開始）；
  // 不會＝到段尾要再慢幾秒才不會追上前車
  function clash(E,o,k,id,at,lo,hi,half) {
    let late=0;
    const no=(tr,more,m) => { E.by=tr; E.wait=Math.max(5,more); E.m=m; return null; };
    for (const b of E.other) { const q=held(id,b,lo,hi); if (q) return no(null,15,q.a0); }
    for (const {z,e,l} of foes(E,o,k,id)) {
      const a0=Math.max(z.a0,lo), a1=Math.min(z.a1,hi); if (a1-a0<1) continue;
      const out0=(a0>z.a0 ? z.when(a0,true) : z.out0)+l, in1=(a1<z.a1 ? z.when(a1) : z.in1)+e, t=at(a0-half), gap=(z.up ? BEHIND : MEET)+(E.close ? 0 : Math.min(VAGUE,Math.max(0,t-E.own)*.1));
      if (!z.up) { if (t>=out0+gap || at(a1+half)+gap<=in1) continue; return no(z.tr,out0+gap-t,z.a0); }
      if (t>=out0+gap || a0>z.a0 && out0<=E.own) { late=Math.max(late,(a1<z.a1 ? z.when(a1,true) : z.out1)+l+BEHIND-at(a1-half)); continue; }
      if (at(a0+half)+gap<=(a0>z.a0 ? z.when(a0) : z.in0)+e && at(a1+half)+gap<=in1) continue;
      return no(z.tr,out0+gap-t,z.a0);
    }
    return late;
  }
  // 從第 k 段 s0 公尺處、時刻 t0、速度 v0 開到段尾（rest＝在那裡停 stay 秒）：回傳到達時刻，會跟真車搶就回 null
  function go(E,o,k,id,off,{t0,s0,v0},rest,stay,L) {
    E.tries++; E.wait=15; E.m=NaN;
    const n=len(id), sc=o.r.schedule[k].depSec+off, c=curve(o.trip,o.r,k), {cap,acc,brake,half}=L, up=(cap*cap-v0*v0)/(2*acc), down=cap*cap/(2*brake); let extra=0;
    const run=d => d<=0 ? 0 : d<=up ? (Math.sqrt(v0*v0+2*acc*d)-v0)/acc : (cap-v0)/acc+(d-up)/cap;
    const reach=s => Math.max(t0+run(s-s0)+(rest ? cap/(2*brake)*Math.max(0,1-(n-s)/down) : 0)+extra*(s-s0)/Math.max(1,n-s0),sc+c.time(s/n));
    const at=s => s<=s0 ? t0-(v0>0 ? (s0-s)/cap : 0) : s<=n ? reach(s) : reach(n)+(rest ? stay+Math.sqrt(2*(s-n)/acc) : (s-n)/cap);
    for (let i=0;i<4;i++) {
      const late=clash(E,o,k,id,at,s0-half,n,half);
      if (late===null || (extra+=late)>300) return null;
      if (late<1) return reach(n);
    }
    return null;
  }
  // 時刻 t 以後，第 k 段這條路徑的 lo～hi 公尺要到什麼時候才有真車要用；現在就有人用＝-1。brief＝只看當下
  function busy(E,o,k,id,lo,hi,t,brief) {
    let u=Infinity; const use=(i,x) => { if (x+10>t && (!brief || i-20<=t)) u=Math.min(u,i-20<=t ? -1 : i); };
    if (E.other.some(b => held(id,b,lo,hi))) return -1;
    for (const {z,e,l} of foes(E,o,k,id)) if (Math.min(z.a1,hi)-Math.max(z.a0,lo)>.5) use(z.when(z.up ? Math.max(z.a0,lo) : Math.min(z.a1,hi))+e,z.when(z.up ? Math.min(z.a1,hi) : Math.max(z.a0,lo),true)+l);
    return u;
  }
  // 停在 c 這一股，要到什麼時候才有真車要用
  function until(E,c,t,half) {
    const u=Math.min(busy(E,c.p,c.j,c.b,0,half+5,t),c.a===undefined ? Infinity : busy(E,c.o,c.k,c.a,len(c.a)-half-5,len(c.a),t,c.hop));
    if (c.j) return u;
    const id=tail(c.b), n=tails.get(id).path.length; return Math.min(u,busy(E,c.p,0,id,n-half-5,n,t));
  }
  // 第 w 站可以停的每一股：第 o 程第 k 段走 a 進站、第 p 程第 j 段走 b 出站，set＝選它要換掉哪幾段；第一個是現行的
  function berths(o,w) {
    const n=o.ids.length, list=P().stationRoutes(o.trip,w,o.ids);
    if (!w) return list.map(c => ({set:[[o,0,c.ids[0]]],p:o,j:0,b:c.ids[0]}));
    if (w<n) return list.filter(c => c.next===list[0].next).map(c => ({set:[[o,w-1,c.ids[w-1]],[o,w,c.ids[w]]],o,k:w-1,a:c.ids[w-1],p:o,j:w,b:c.ids[w]}));
    // 折返：進站停哪一股，下一程就從同一股開出。臺北到站與開車的股接不起來，到站後換到另一邊月台（hop）
    const p=o.turn, all=list.flatMap(c => P().stationRoutes(p.trip,0,p.ids).map(d => ({set:[[o,n-1,c.ids[n-1]],[p,0,d.ids[0]]],o,k:n-1,a:c.ids[n-1],p,j:0,b:d.ids[0],
      hop:!shared(c.ids[n-1],d.ids[0]).some(q => q.a1>len(c.ids[n-1])-30)}))), same=all.filter(c => !c.hop);
    return same.length ? same : all;
  }
  // 往前看：從這裡開下去要在哪裡停、停到什麼時候，才能一路不跟真車搶。回傳接下來要停的站 {i,k}；LOOK 秒內都不必停＝null
  function look(L,E) {
    const S=[], ctx=new Map();
    const open=i => { let o=ctx.get(i); if (!o) { const trip=L.trips[i], r=P().record(trip); ctx.set(i,o={i,trip,r,ids:r.plan.pathIds.slice(),get turn() { return open(next(L.trips,i)); }}); } return o; };
    // 往前第 q 段：第 o 程的第 k 段，那一程的班表秒加 off 是現在的時間軸
    const seg=q => {
      while (S.length<=q) {
        const g=S.at(-1); if (!g) { S.push({o:open(L.i),k:L.k,off:0}); continue; }
        S.push(g.k+1<g.o.ids.length ? {o:g.o,k:g.k+1,off:g.off} : {o:g.o.turn,k:0,off:g.off+g.o.r.schedule.at(-1).arrSec-g.o.turn.r.schedule[0].arrSec});
      }
      return S[q];
    };
    const put=set => { for (const [o,j,id] of set) o.ids[j]=id; };
    // 換股不能動到車身已經壓著的地方
    const fits=(q,c) => {
      const g=S[0], old=g.o.ids[g.k]; if (q || old===c.a) return true;
      const z=shared(old,c.a)[0]; return !!z && z.up && z.a0<1 && z.b0<1 && z.a1>L.m+L.half+30;
    };
    // 開進第 q 段段尾那一站：每一股幾時到（t）、幾時起有真車要用（u），空得最久的在前
    const stops=(q,from) => {
      const g=seg(q), l=[];
      for (const c of berths(g.o,g.k+1)) {
        if (!fits(q,c)) continue;
        const t=go(E,g.o,g.k,c.a,g.off,from,true,c.hop ? 0 : STOP,L), u=t===null ? -1 : until(E,c,t,L.half);
        if (u>=t+MEET && u>0) l.push({q,c,t,u});
      }
      return l.sort((x,y) => y.u-x.u);
    };
    // 從第 q 段開頭照 from 開：回傳接下來要停的那一站，[]＝不必停，null＝怎麼開都會搶
    const plan=(q,from) => {
      const legs=[]; let w=q, f=from, wait=15, must=null;
      for (;;w++) { // 先一路不停，開到要停的大站或會搶的地方
        const g=seg(w); legs.push(f); if (f.t0>=E.own+LOOK) return [];
        const last=g.k+1===g.o.ids.length; if (last || g.o.r.stops[g.k+1].stop!==false) { must=(last ? g.o.turn.r.schedule[0].depSec-g.o.turn.r.schedule[0].arrSec+g.o.r.schedule.at(-1).arrSec : g.o.r.schedule[g.k+1].depSec)+g.off; break; }
        const t=go(E,g.o,g.k,g.o.ids[g.k],g.off,f,false,0,L); if (t===null) { wait=E.wait; break; }
        f={t0:t,s0:0,v0:L.cap};
      }
      for (let n=w;n>=q && E.tries<TRIES;n--) for (const x of stops(n,legs[n-q])) { // 再由遠到近找停得久、或停一下還走得掉的站
        if (x.u>=x.t+STAY) return [x];
        const keep=x.c.set.map(([o,j]) => [o,j,o.ids[j]]); put(x.c.set);
        for (let t=n===w && must!==null ? Math.max(x.t+STOP,must) : x.t+5;t+MEET<=x.u && E.tries<TRIES;t+=E.wait) if (plan(n+1,{t0:t,s0:0,v0:0})) return [x];
        put(keep);
      }
      E.wait=wait; return null;
    };
    // 選定的股寫回去，並記下佔著哪幾段（另一班環島列車要避開）
    const settle=(n,set) => {
      for (const [o,j,id] of set || []) if (o.r.plan.pathIds[j]!==id) { const ids=o.r.plan.pathIds.slice(); ids[j]=id; o.r.plan={...o.r.plan,pathIds:ids}; o.r.activeRoute=null; }
      seg(n); L.held=S.slice(0,n+1).map(g => g.o.r.plan.pathIds[g.k]); L.held.push(L.k ? S[0].o.r.plan.pathIds[L.k-1] : tail(L.held[0]));
    };
    const stopAt=x => { settle(x.q+1,x.c.set); const g=S[x.q+1]; return {i:g.o.i,k:g.k}; };
    const s0=open(L.i).r.schedule[L.k], stay=s0.depSec-s0.arrSec, rest=L.m ? 0 : Math.max(0,s0.depSec-L.x); // 還在大站停靠的，停完才開
    const from={t0:E.own+(L.lag>0 && stay>STOP ? rest*STOP/stay : rest),s0:L.m,v0:L.v};
    // 離真車太近、照寬鬆的間隔走不了：停著的繼續等，跑著的先到最近一個空得夠久的站拉開距離，都不行才貼近一點開
    const refuge=f => {
      if (!L.m && !L.v) return until(E,berths(S[0].o,L.k)[0],E.own,L.half)>=E.own+STAY/2 ? [] : null;
      for (let q=0;f && f.t0<E.own+LOOK;q++) {
        const g=seg(q), x=stops(q,f).find(x => x.u>=x.t+STAY); if (x) return [x];
        const t=g.k+1===g.o.ids.length || g.o.r.stops[g.k+1].stop!==false ? null : go(E,g.o,g.k,g.o.ids[g.k],g.off,f,false,0,L);
        f=t===null ? null : {t0:t,s0:0,v0:L.cap};
      }
      return null;
    };
    // 停著的這一股，開走以前不能有真車要用
    const sit=() => L.m || L.v || until(E,berths(seg(0).o,L.k)[0],E.own,L.half)>=from.t0+MEET;
    let got=sit() ? plan(0,from) : null;
    if (!got && !E.close) {
      Object.assign(E,{close:true,tries:0,shift:new Map(),foes:new Map()}); got=refuge(from);
      if (got && !got.length) { L.by=E.by; L.ok=true; settle(0); return {i:L.i,k:L.k}; }
      got ||= sit() ? plan(0,from) : null;
    }
    L.by=got && !got.length ? null : E.by; L.ok=!!got;
    if (got) { if (got.length) return stopAt(got[0]); settle(S.length-1); return null; }
    const here=L.m || L.v ? [] : berths(S[0].o,L.k).map(c => ({c,u:until(E,c,E.own,L.half)})), soon=E.own+DODGE;
    // 停著等的這一股有真車臨時要用、又還開不走：換到同一站空得最久的那一股
    if (here.some(x => x.u>=soon)) {
      settle(0,here[0].u<soon ? here.reduce((a,b) => b.u>a.u+DODGE ? b : a).c.set : null); return {i:L.i,k:L.k};
    }
    // 找不到萬全的停法：停在站上，或停在會搶的那段軌道前面（站外），看哪裡能等得久
    let best=null, f=from;
    for (let q=0;f;q++) {
      const g=seg(q), id=g.o.ids[g.k], big=g.k+1===g.o.ids.length || g.o.r.stops[g.k+1].stop!==false;
      for (const x of stops(q,f)) if (!best || x.u-x.t>best.u-best.t) best=x;
      const t=go(E,g.o,g.k,id,g.off,f,big,big ? STOP : 0,L), m=E.m-L.half-GAP;
      if (t===null && m>(q ? L.half : L.m+L.v*L.v/(2*L.brake))) { const u=busy(E,g.o,g.k,id,m-L.half-5,m+L.half,f.t0); if (u>0 && (!best || u-f.t0>best.u-best.t)) best={q,m,t:f.t0,u}; }
      f=t===null || big ? null : {t0:t,s0:0,v0:L.cap};
    }
    if (best?.m) { settle(best.q); const g=S[best.q]; return {i:g.o.i,k:g.k,m:best.m}; }
    if (best) return stopAt(best);
    settle(0); return here.length ? {i:L.i,k:L.k} : L.lim;
  }
  // 這條路徑（或畫車用的整段路線）上每一列真車的車身：從第幾公尺到第幾公尺，岔口另一條腿上會擦到的也算
  function bodies(occ,{edges,path:{d}}) {
    const out=[];
    edges.forEach((e,j) => { for (const z of occ.get(e.edgeId) || []) { const w=d[j+1]-d[j], up=e.b>e.a; out.push([d[j]+(up ? z.lo : 1-z.hi)*w,d[j]+(up ? z.hi : 1-z.lo)*w]); } });
    return out;
  }
  // 真車之外，再加上另一班環島列車的車身
  function both(occ,L,now) {
    const m=new Map(occ);
    for (const o of runs.values()) {
      const p=o!==L && o.t0!==null && Math.abs(apart(now,o.t0))<=11 && P().sample(o.trips[o.i],o.x,{wrap:(s,t)=>t}); if (!p) continue;
      const d=p.route.path.d, a=p.chainageM-o.half, b=p.chainageM+o.half;
      p.route.edges.forEach((e,j) => {
        const w=d[j+1]-d[j], u=Math.max(0,(a-d[j])/w), v=Math.min(1,(b-d[j])/w), up=e.b>e.a;
        if (v>u) m.set(e.edgeId,[...(m.get(e.edgeId) || []),{lo:up ? u : 1-v,hi:up ? v : 1-u}]);
      });
    }
    return m;
  }
  // 車頭前方最近的車離幾公尺
  function ahead(L,occ) {
    let i=L.i, k=L.k, s=L.m+L.half, gone=0;
    while (gone<900) {
      const ids=P().record(L.trips[i]).plan.pathIds, n=len(ids[k]), best=Math.min(...bodies(occ,P().geometry.unfold(ids[k])).filter(z => z[1]>s).map(z => Math.max(0,z[0]-s)));
      if (best<Infinity) return gone+best;
      gone+=Math.max(0,n-s); s=Math.max(0,s-n);
      if (++k===ids.length) { i=next(L.trips,i); k=0; }
    }
    return Infinity;
  }
  // 有沒有車壓在身上或在岔口擦到（照地圖畫的車身比）。官方誤點一更新，真車可能當場挪過來
  function hit(L,occ) {
    const p=P().sample(L.trips[L.i],L.x,{wrap:(s,t)=>t});
    return !!p && bodies(occ,p.route).some(z => Math.min(z[1],p.chainageM+L.half)-Math.max(z[0],p.chainageM-L.half)>.01);
  }
  // 往前開 h 秒
  function move(L,h,clear) {
    const trip=L.trips[L.i], r=P().record(trip), sc=r.schedule, own=L.x+L.lag+h, lim=k => L.lim && L.lim.i===L.i && L.lim.k===k;
    const set=(k,m,x) => { L.k=k; L.m=m; L.x=x; L.lag=own-x; };
    if (!L.m && L.x<sc[L.k].depSec) { // 大站停靠：晚了就少停
      const d=sc[L.k].depSec-sc[L.k].arrSec; L.v=0;
      set(L.k,0,Math.min(sc[L.k].depSec,own,L.x+h*(L.lag>0 && d>STOP ? d/STOP : 1))); return;
    }
    if (!L.m && (own<L.x || lim(L.k) && !L.lim.m)) { L.v=0; set(L.k,0,L.x); return; }
    // 到下一個要停的地方還有幾公尺
    let left=-L.m, stop=null;
    for (let k=L.k;left<1500 && stop===null;) {
      if (lim(k) && L.lim.m) { left+=L.lim.m; stop=-1; break; }
      left+=len(r.plan.pathIds[k++]); if (k===r.plan.pathIds.length || r.stops[k].stop!==false || lim(k) && !L.lim.m) stop=k;
    }
    const room=Math.max(0,Math.min(stop===null ? Infinity : left,clear-GAP));
    L.v=Math.min(L.v+L.acc*h,L.cap,Math.sqrt(2*L.brake*room));
    let ds=Math.min(L.v*h,room), k=L.k, m=L.m+ds;
    while (k<r.plan.pathIds.length && m>=len(r.plan.pathIds[k])-.05) { if (k+1===stop && ds>=left-.05) { m=0; k++; break; } m-=len(r.plan.pathIds[k]); k++; }
    if (k===r.plan.pathIds.length) { // 到折返站，接著開下一程
      const i=next(L.trips,L.i), x=P().record(L.trips[i]).schedule[0].arrSec, was=sc.at(-1).arrSec; L.i=i; L.v=0; L.k=0; L.m=0; L.x=x; L.lag=own-was; return;
    }
    m=Math.max(0,m);
    const x=m ? clock(trip,r,k,m) : sc[k].arrSec;
    if (x<=own) { if (!m && (stop===k)) L.v=0; set(k,m,x); return; }
    // 追上班表了：照班表的曲線走
    k=L.k; while (k<r.plan.pathIds.length-1 && sc[k+1].arrSec<=own) k++;
    m=own<=sc[k].depSec ? 0 : curve(trip,r,k).part(own-sc[k].depSec)*len(r.plan.pathIds[k]);
    let gone=m-L.m; for (let j=L.k;j<k;j++) gone+=len(r.plan.pathIds[j]);
    L.v=gone/h; set(k,m,own);
  }
  // 這一刻的時間對照：own＝這一程的時間軸、at＝真車那份站位（b）的時刻、sim＝同一刻的地圖時刻；h＝離那份站位還有幾秒
  const moment=(L,h) => ({own:L.x+L.lag,at:L.x+L.lag+h,sim:_traLF.t0+(_traLF.flat ? 0 : 1),tries:0,shift:new Map(),foes:new Map(),other:[...runs.values()].filter(o => o!==L && o.t0!==null && Math.abs(apart(_traLF.t0,o.t0))<=11).flatMap(o => o.held)});
  // 剛開頁或跳了時間：照班表的位置放得下、接下來也不會搶就放那裡，否則停到附近有空股的站
  function place(L,sim) {
    const f=find(L.tr,sim); if (!f) return false;
    const i=L.trips.indexOf(f.trip), r=P().record(f.trip), sc=r.schedule, own=f.sec; let k=0; while (k<r.plan.pathIds.length-1 && sc[k+1].arrSec<=own) k++;
    const part=t => curve(f.trip,r,k).part(Math.max(0,t-sc[k].depSec))*len(r.plan.pathIds[k]);
    Object.assign(L,{i,k,m:part(own),v:part(own+1)-part(own),x:own,lag:0,lim:null,held:[],look:10});
    const E=moment(L,_traLF.flat ? 0 : 1), o={i,trip:f.trip,r,ids:r.plan.pathIds.slice()};
    if (L.m && busy(E,o,k,o.ids[k],L.m-L.half-5,L.m+L.half,own)>own || !L.m && until(E,berths(o,k)[0],own,L.half)>own) { L.lim=look(L,E); if (L.ok) return true; }
    park(L,E); return true;
  }
  // 停到離現在位置最近、空得夠久或之後走得掉的站；都沒有就挑空得最久的
  function park(L,E) {
    const {i,k,m}=L, trip=L.trips[i], r=P().record(trip), n=r.plan.pathIds.length, ids=r.plan.pathIds.slice(), o={i,trip,r,ids}, list=[];
    const put=x => {
      const l=ids.slice(), t=r.schedule[x.w].depSec; for (const [,j,id] of x.c.set) l[j]=id;
      r.plan={...r.plan,pathIds:l}; r.activeRoute=null;
      Object.assign(L,{k:x.w,m:0,v:0,x:t,lag:E.own-t,lim:{i,k:x.w},held:x.w ? l.slice(x.w-1,x.w+1) : [l[0],tail(l[0])],look:0});
    };
    for (let w=0,d=-m-ids.slice(0,k).reduce((a,id) => a+len(id),0);w<n;d+=len(ids[w++])) if (Math.abs(d)<30000) list.push({w,d:Math.abs(d)});
    let best=null, q=0;
    for (const x of list.sort((x,y) => x.d-y.d)) for (const c of berths(o,x.w)) {
      const u=until(E,c,E.own-15,L.half), y={...x,c,u}; if (!best || u>best.u) best=y;
      if (u>=E.own+STAY) return put(y);
      if (u>=E.own+DODGE && q++<6) { put(y); Object.assign(E,{close:false,tries:0,shift:new Map(),foes:new Map()}); L.lim=look(L,E); if (L.ok) return; r.plan={...r.plan,pathIds:ids}; }
    }
    put(best);
  }
  // 地圖每排一次真車的位置，接著排這兩班（index.html stepBlockHolds）
  function step() {
    const now=_traLF.t0, on=now!=null, lead=_traLF.flat ? 0 : 1; let occ=null, moved=null;
    const taken=list => { const m=new Map(); for (const F of list || []) for (const [id,z] of F.on || []) { const l=m.get(id); if (l) l.push(z); else m.set(id,[z]); } return m; };
    for (const tr of state.trains) {
      if (!tr.loop || tr.sys!=='tra_sched') continue;
      const trips=tripsOf(tr); if (!on || !trips.length || !trips.every(o => P()?.record(o))) { runs.delete(tr); continue; }
      let L=runs.get(tr);
      if (L?.trips!==trips) { const p=resolvePerf(tr); runs.set(tr,L={tr,trips,half:P().formationLengthM(tr)/2,cap:p.v/3.6,acc:p.a/3.6,brake:p.b/3.6,t0:null,held:[]}); for (const o of trips) P().record(o); }
      const since=L.t0===null ? -1 : apart(now,L.t0);
      if (since===0 && L.flat===_traLF.flat && L.seen===_traLF.b) continue;
      L.seen=_traLF.b;
      // 同一秒裡真車又重排了一次（收到新包、暫停時即時資料過期）：退回那一秒的開頭重排
      if (since>=0 && since<1-1e-6 && !L.flat && L.s0) { Object.assign(L,L.s0); L.ahead=0; }
      const jump=!(since>=0 && since<=11);
      if (jump) { if (!place(L,now)) { runs.delete(tr); continue; } L.a=L.b=L.lag; L.ahead=0; }
      if (!occ) { occ=taken(_traLF.last); moved=lead && _traLF.moved ? taken(_traLF.moved) : null; }
      const all=both(occ,L,now);
      // b 比地圖時刻早排 lead 秒；上一輪已經排到的秒數扣掉
      let h=(jump ? 0 : since-L.ahead)+lead; L.a=lead ? L.b : null; L.ahead=lead; L.t0=now; L.flat=_traLF.flat;
      // 這一刻有真車當場挪了位置、正好壓在身上：現在就讓開，不等下一秒
      for (let d;h>1e-6;h-=d) {
        d=Math.min(1,lead && h>1+1e-6 ? h-1 : h);
        // 走到 t0 了：a 記的是這一刻，之後才是多排的那一秒
        if (lead && Math.abs(h-1)<1e-6) { if (moved && hit(L,moved)) { park(L,moment(L,h)); L.hits=(L.hits||0)+1; } L.a=L.lag; L.s0={i:L.i,k:L.k,m:L.m,x:L.x,v:L.v,lag:L.lag}; }
        L.look-=d;
        const halt=!L.m && L.lim && L.lim.i===L.i && L.lim.k===L.k;
        if (L.look<=0) {
          L.lim=look(L,moment(L,h)); L.look=halt ? 5 : 10;
          // 前面換了一股，這一段的長度會差幾公尺：車留在原地，班表秒照新的長度重算
          if (L.m) { const t=L.trips[L.i], x=clock(t,P().record(t),L.k,L.m); L.lag+=L.x-x; L.x=x; if (lead && h<=1) L.a=L.lag; }
        }
        const {i,k,m,x,lag}=L; move(L,d,ahead(L,all));
        // 臺北到站後要換過去的那一股還有真車：先停在到站的地方
        if (L.i!==i && hit(L,all)) Object.assign(L,{i,k,m,x,lag:lag+d,v:0});
      }
      if (hit(L,all)) { park(L,moment(L,0)); L.a=null; L.hits=(L.hits||0)+1; }
      L.b=L.lag; L.a??=L.b;
    }
  }
  // 畫面比自己的班表慢幾秒
  function lag(tr) {
    const L=runs.get(owner.get(tr) || tr); if (!L || L.t0===null) return 0;
    const u=apart(state.simSec,L.t0);
    return u>=0 && u<=2 ? L.a+(L.b-L.a)*Math.min(1,u) : 0;
  }
  // 班表秒此刻一秒走幾秒（見 traFollowPace）
  function pace(tr) { const L=runs.get(owner.get(tr) || tr); return L && L.t0!==null ? Math.max(0,1-(L.b-L.a)) : null; }
  window.S21Loop=Object.freeze({trip,pos,trips:build,step,lag,pace,runs});
})();

// 地圖保存完整車次，試乘只收同一營運日的指向、停站與到開秒。
(() => {
  'use strict';
  const options = new URLSearchParams(location.search);
  if (options.get('ridesys') === '0' || !window.S21Trips) return;
  const accepts = sys => sys === 'tra_sched' && options.get('ridetra') !== '0' ||
    sys === 'afr_sched' && options.get('rideafr') !== '0' || sys === 'tsc_sched' && options.get('ridetsc') !== '0';
  const stopEnabled = options.get('s21dwell') !== '0' && options.get('s21clock') !== '0';
  const minHold = 9, closeTime = 4;
  // 台鐵照地圖行車：位置、速度與鄰車都由 feed.js 逐刻送進車窗。
  const feeds = new WeakMap();
  let feedError = null;
  if (options.get('ridetra') !== '0') {
    const script = document.createElement('script');
    script.src = new URL('./feed.js', document.currentScript?.src || location.href).href;
    script.onerror = () => { feedError = Error('行車資料程式載入失敗'); };
    document.head.appendChild(script);
  }
  const fed = tr => tr.sys === 'tra_sched';
  // 地圖在始發站提前擺車的秒數，與 index.html 的 TRA_ORIGIN_LEAD_SEC 相同。
  const lead = tr => fed(tr) && !tr.xmasSleigh && !tr.stops._prevNight ? 180 : 20;
  function stopWindow(arrival, departure, earliest, terminal = false) {
    const missing = Math.max(0, minHold - (departure - arrival));
    // 時間寬裕時在原發車秒回到班表。短站間先保留行車時間，剩餘借出站初段。
    const arrive = terminal ? arrival : Math.min(arrival, Math.max(earliest, arrival - missing));
    const leave = Math.max(departure, arrive + minHold);
    return { arrive, leave, hold: leave - arrive };
  }
  // 既有明列到開時刻的班次，只有中途載客且不足一次開關的站才另建一份。
  function fullStops(stops) {
    if (!stopEnabled || !stops.some((s,j) => j && j+1 < stops.length && s.stop && s.depSec-s.arrSec < minHold)) return stops;
    return stops.map((s,j) => {
      if (!s.stop || !j || j+1 === stops.length || s.depSec - s.arrSec >= minHold) return s;
      const h = stopWindow(s.arrSec, s.depSec, stops[j-1].depSec + 1);
      return {...s,arrSec:h.arrive,depSec:h.leave};
    });
  }
  const catalog = new WeakMap();
  const api = window.S21Trips;
  // 臺南段看哪一份：現在的地下線，或 2026-10-17 切換前的地面線（車窗頁帶 tainan=ground）。這個分頁選了就一直用，新開的網頁回到地下線
  const GROUND = 'railisland.ride.tainan', FIRST = { 'tra-west-south-a':29, 'tra-west-south-b':14 }; // 兩份不一樣的是連續兩段站間：大橋－臺南－保安
  const viaTainan = plan => !!plan?.parts.some(p => p.first <= FIRST[p.line] + 1 && p.last >= FIRST[p.line]);
  window.RideTainan = {
    passes: tr => viaTainan(getPlan(tr)),
    get ground() { try { return !!sessionStorage.getItem(GROUND); } catch (e) { return false; } },
    set ground(on) { try { if (on) sessionStorage.setItem(GROUND,'1'); else sessionStorage.removeItem(GROUND); } catch (e) {} },
  };
  const surface = plan => window.RideTainan.ground && viaTainan(plan);
  function link(m, plan, date) {
    const q = new URLSearchParams({line:m.line, stop:m.leg, externalPlan:'1', train90:plan.train});
    if (date) q.set('date90',date);
    const two = x => String(Math.floor(x)).padStart(2,'0');
    q.set('time90',[m.sec / 3600,m.sec / 60 % 60,m.sec % 60].map(two).join(':'));
    const initial = typeof LANDSCAPE_Q !== 'undefined' ? LANDSCAPE_Q : new URLSearchParams(location.search);
    for (const option of ['trees', 'twilight']) if (initial.get(option) === '0') q.set(option, '0');
    if (surface(plan)) q.set('tainan','ground');
    return (/^(afr|tsc)-/.test(m.line) ? './ride/all/view/?' : './ride/tra/view/?') + q;
  }
  function getPlan(tr) {
    const old = catalog.get(tr);
    if (old && old.stops === tr.stops && old.count === tr.stops.length) return old.plan;
    const plan = api.make(tr);
    if (plan) plan.stops=fullStops(plan.stops);
    // 搜尋未發車的班次會落在發車前 20 秒，台鐵在始發站提前三分鐘上地圖。只延伸行程副本的首站等候，不改原圖。
    if (plan) {
      const first=plan.stops[0], from=lead(tr)>20 ? first.arrSec-lead(tr) : first.depSec-20;
      if (first.stop && first.arrSec>from) plan.stops[0]={...first,arrSec:Math.max(0,from)};
    }
    if (plan) catalog.set(tr, {stops:tr.stops, count:tr.stops.length, plan});
    return plan;
  }
  function seconds(tr,sec) {
    const late=blockRunDelay(tr), t=schedWrapT(tr.stops,sec-late-blockHoldSec(tr),0);
    // 始發就誤點的車，在地圖上照樣停在月台等開車
    const from=tr.stops[0].arrSec-lead(tr);
    return fed(tr) && late>0 && t<from && t+late>=from ? from : t;
  }
  // S23 在停靠末段把畫面交給發車段。入口路徑也須用當下實際載入的那條線。
  function startAt(plan,sec) {
    const p = api.pos(plan,sec);
    if (!p || !p.dwell || p.t < p.run || p.index+2 >= plan.stops.length) return p;
    const stop = plan.stops[p.index+1], left = stop.depSec-sec;
    if (left >= Math.min(4,(stop.depSec-stop.arrSec)/2)) return p;
    const next = api.at(plan,p.index+1);
    return { ...p, ...next, t:-left, run:plan.stops[next.index+1].arrSec-stop.depSec };
  }
  function map(tr,sec = state.simSec) {
    if (tr.loop) tr = window.S21Loop.trip(tr,sec);
    if (!tr || !accepts(tr.sys) || tr._cancelled || tr.mine || (tr.xmasSleigh && !api.seasonal(tr))) return null;
    const plan = getPlan(tr);
    if (!plan) return null;
    const p = startAt(plan, seconds(tr,sec));
    // 留站截止仍供已在車上的旅次對位，旅客抵達後不再接受新上車。
    if (!p || p.sec >= plan.stops.at(-1).arrSec) return null;
    const term = tr.stops.at(-1).name;
    return {...p,term,next:nextStopInfo(tr,p.sec)?.name || term,dir:p.line.at(-1),k:p.leg};
  }
  // 地圖保留兩秒才結算完乘。在這段空窗內，無車位仍是終點，不應回到首站。
  function returnToMap(tr) {
    if (!state.playing && !state.clockAtNow) syncTimeUI();
    if (state.followTrain !== tr || tr.loop) return; // 環島車到折返站接著開下一程
    if (tr.xmasSleigh) { xmasSleighFollowTick(); return; }
    const last = tr.stops.at(-1);
    if (followDisplaySec(tr) < last.arrSec) return;
    updateFollowPanel(tr);
    const status = document.getElementById('fpStatus');
    if (status) { status.textContent = t('已抵達終點'); status.classList.remove('run'); }
    if (state.followLock) recenterTo(last.lat, last.lon);
    window.S21Rail.holdEnd = current => {
      const delta = followDisplaySec(tr) - last.arrSec;
      if (current !== tr || !(delta >= 0 && delta <= 2)) {
        delete window.S21Rail.holdEnd;
        return false;
      }
      setFollowStatus('arrived', '已抵達終點');
      if (state.followLock) recenterTo(last.lat, last.lon);
      return true;
    };
    window.S21Rail.holdEnd(tr);
  }
  function target(picked, {SYNC}) {
    const m = map(picked);
    if (!m) return null;
    const tr = picked.loop ? window.S21Loop.trip(picked) : picked;
    const plan = getPlan(tr);
    // 連續跟隨的跨夜回放仍屬起行日。另點前夜班次或手動改時照地圖的營運日判斷。
    // 地圖先過午夜、車身還在前一晚時，保留這班出發日。清晨另點前一班仍取前一日。
    const crossed = !state.clockAtNow && state.followWrapStops===tr.stops && !tr.stops._prevNight &&
      (state.rideReplayStops===tr.stops || (!state.followTimeJumped && state.followStartEff<86400)) &&
      (m.sec>=86400 || schedWrapT(tr.stops,state.simSec,0)>=86400);
    const date = tr._sleighTrip?.day || (crossed && (tr._rday||tr.stops._rosterDay)) ||
      (tr.sys === 'tra_sched' && traRunDay(tr)) || tr._rday || state.wallDay || '';
    const key = ['trip23',tr.sys,date,plan.train,tr.stops[0].depSec,plan.parts[0].line,plan.parts[0].first,tr.stops.length,surface(plan) ? 'ground' : ''].join(':');
    const label = tr.xmasSleigh ? '聖誕老人雪橇 往 '+m.term : tr.loopName ? tr.loopName + ' ' + tr.train + ' 次 往 ' + m.term : (tr.sys === 'tsc_sched' ? '台糖五分車 ' + trainDisplayNo(tr) : (tr.sys === 'afr_sched' ? '阿里山林鐵 ' : '台鐵 ') + trainDisplayNo(tr) + (/^ZS/.test(tr.train) ? '' : ' 次')) + ' 往 ' + m.term;
    // 等候載入器的時間仍算在地圖班表內，於送出前重新定位。
    let opened = false, loaded = false, error = null, feed = null, sent = 0, asked = 0;
    const mapRate = () => state.playing ? state.speedMult*SCHED_K : 0;
    const ready = w => {
      if (!w.trip23?.load) return false;
      if (!opened && fed(tr)) {
        if (!window.RideFeed) { error ??= feedError; return false; }
        asked ||= performance.now();
        // 車廂有時比地圖的股道資料先載好。不等它就開，會當成沒有行車資料，坐進那條路線的代表車
        if (window.RideFeed.pending?.() && performance.now()-asked < 20000) return false;
        feed ??= window.RideFeed.open(tr);
        if (feed && !feed.prepare(8)) return false;
      }
      if (opened && feed && !loaded) {
        feed.work(6);
        if (performance.now()-sent>200) { sent = performance.now(); w.rideFeed.push(feed.packet(mapRate())); }
      }
      if (!opened) {
        opened = true;
        const now = startAt(plan,seconds(tr,state.simSec));
        // 頁面已依被點到的站間啟動。若等載入器時跨站，用原段進場再接續。
        const {part,leg,t} = now?.index === m.index ? now : m;
        const trip = {...plan,start:{part,leg,t}};
        if (feed) feeds.set(w,feed);
        Promise.resolve().then(() => feed ? w.rideFeed.open({...feed.packet(mapRate(),99),plan:trip}) : w.trip23.load(trip))
          .then(() => w.trip23.ready).then(() => { loaded = true; })
          .catch(e => { error = e; });
      }
      return loaded && (!tr.xmasSleigh || w.sleighRideView?.ready) && !!w.core90?.line && !w.core90.changing && !!w.ride?.state;
    };
    // 從月台上車（手機）：不另開車窗，把這班車的行程交給月台那一頁接著開。ahead：月台快轉過，比地圖時刻多幾秒
    async function adopt(w,ahead) {
      if (!fed(tr)) return w.trip23.board?.(plan);
      const f = !tr.xmasSleigh && w.rideFeed?.board && window.RideFeed?.open(tr), rate = mapRate();
      if (!f || !!surface(plan) !== (new URLSearchParams(w.location.search).get('tainan') === 'ground')) return null;
      f.ahead = ahead;
      for (const end = performance.now()+4000; !f.prepare(6);) { if (performance.now()>end) return null; await new Promise(requestAnimationFrame); }
      const got = await w.rideFeed.board({...f.packet(rate,99),plan});
      if (got) { feeds.set(w,f); f.boarding = setInterval(() => { try { f.work(3); } catch (e) {} }, 60); setTimeout(() => clearInterval(f.boarding), 3e4); }
      return got;
    }
    return {key,kind:'trip23',train:tr,label,m,url:link(m,plan,date),ready,adopt,get failure(){return error;},
      onReady(w,rec) {
        rec.onMapBack = () => returnToMap(picked);
        rec.hard = rec.jumps = 0;
        rec.drift = [];
        if (feeds.has(w)) { follow(w,rec,feeds.get(w)); return; }
        const ride = w.trip23, end = plan.stops.at(-1).depSec;
        let prev = -1, recent = m.sec, far = null, seeking = false;
        // 換線的里程原點不同。兩個時刻都換成全程累計公尺後再比較。
        function drift() {
          let scheduled = rec.serviceSec();
          if (scheduled < recent-43200) scheduled += 86400;
          recent = Math.max(plan.stops[0].arrSec,Math.min(end,scheduled));
          const p = ride.where(), x = api.pos(plan,recent);
          if (!p || !x) return null;
          const l = ride.legs[x.index];
          const dM = p.meters - (l.distance + l.clock(x.t).s - l.A);
          const eS = p.sec - recent;
          return {p,x,dM,eS,over:Math.abs(eS)>SYNC.hardSec || Math.abs(dM)>SYNC.hardM};
        }
        // 只在本班新一輪即時回報跨過完整站間時提早遮住車窗。index 沿全程遞增，換線不歸零。
        let lastSource = state.live?.srcMs, lastIndex = m.index;
        function crossedSegment(d) {
          return state.clockAtNow && tr.sys==='tra_sched' && state.rideReplayStops!==tr.stops &&
            tr._crowdV==null && tr._rday && state.live?.obs?.get(String(tr.train))?.day===tr._rday &&
            Math.abs(d.p.index-d.x.index)>1 && Math.abs(d.dM)>SYNC.hardM && Math.abs(d.eS)>SYNC.hardSec &&
            liveActive();
        }
        async function align(immediate=false) {
          if (seeking || ride.seeking || !rec.live) return;
          seeking = true;
          try {
            // 即時位置大幅修正時，兩地之間並沒有可供播放的行駛軌跡。
            // 保留原始校時及地圖時鐘，只在換段時讓車窗淡出。
            const relocate = rec.train?.sys==='tra_sched' && state.rideReplayStops!==rec.train.stops;
            const jump = async () => {
              if (!rec.live || rec.seeking || rec.paused) return;
              const current = drift();
              if (!current?.over || (immediate && !crossedSegment(current))) return;
              rec.hard++;
              await ride.seek(recent);
            };
            if (relocate) await rec.relocate(jump);
            else { rec.hard++; await ride.seek(recent); }
          } catch (e) {
            rec.onReadyErr = String(e);
          } finally {
            seeking = false;
            far = null;
            if (!rec.live) w.core90.play(false);
          }
        }
        function frame() {
          if (!rec.live) return;
          w.requestAnimationFrame(frame);
          if (rec.seeking || rec.paused || ride.seeking || seeking || w.core90.changing || rec.onReadyErr) return;
          rec.traffic(rec.mapSec());
          const diff = drift();
          if (!diff) return;
          const {p,x,eS,dM,over} = diff;
          const now = performance.now();
          const src = state.live?.srcMs;
          const newReport = Number.isFinite(lastSource) && src>lastSource && Math.abs(x.index-lastIndex)>1;
          lastSource = src;
          lastIndex = x.index;
          if (over) {
            far ??= now;
            if (newReport && crossedSegment(diff)) { align(true); return; }
            if (now-far>SYNC.hardHoldMs) { align(); return; }
          } else far = null;
          ride.sync(recent,rec.trackRate);
          if (recent >= plan.stops.at(-1).arrSec) rec.terminal = 'arrived';
          const tick = Math.floor((now-rec.real0)/1000);
          if (tick === prev) return;
          prev = tick;
          rec.drift.push({t:tick,part:p.part,line:p.line,mapLine:x.line,mapLeg:x.leg,rideLeg:p.leg,
            scheduled:recent,rideSec:p.sec,eS:+eS.toFixed(3),dM:+dM.toFixed(2),mode:over?'far':'trip23'});
          if (rec.drift.length>900) rec.drift.shift();
        }
        rec.seekTo = async sec => {
          await rec.waitFor(() => !seeking && !ride.seeking && !w.core90.changing);
          w.core90.play(false);
          await ride.seek(sec);
          if (!rec.live) return;
          far = null; recent = sec;
          ride.refresh?.();
          w.ride?.paint23?.();
        };
        rec.snapDone = (async () => {
          // 載入要好幾秒，地圖上的車照樣往前開。趁上車畫面還在先對時，不然進場後只能每秒多走 0.18 秒慢慢追。
          const initial=rec.warm || rec.paused ? null : drift();
          if (rec.warm || rec.paused || rec.trackRate===0 || (initial && (initial.over || Math.abs(initial.eS)>.75))) {
            w.core90.play(false);
            await ride.ready;
            if (!rec.live) return;
            // 再上車時，十幾秒的空檔就可能跨過折返點。先對齊，再讓乘客看見畫面。
            const diff=drift(), at=startAt(plan,recent);
            if (!diff || !at) throw Error('行程位置未就緒');
            if (diff.p.index!==at.index || Math.abs(diff.eS)>((rec.paused || rec.trackRate===0) ? .001 : .75) || diff.over ||
                (diff.p.t<0)!==(at.t<0) || (diff.p.t>=diff.p.run)!==(at.t>=at.run)) {
              rec.resumeSeek={from:diff.p.sec,to:recent};
              await ride.seek(recent);
              if (!rec.live) return;
              ride.refresh?.();
              w.ride?.paint23?.();
            }
            w.core90.play(!rec.paused);
          }
          frame();
        })().catch(e => { rec.onReadyErr = String(e); });
      }};
    // 車窗照地圖走：這裡只推進地圖、送出這一刻的行車資料，補間與換景都在車窗那邊。
    function follow(w,rec,feed) {
      const ride = w.trip23, core = w.core90, last = plan.stops.at(-1);
      const rate = () => rec.sim0==null ? mapRate() : rec.paused || rec.seeking ? 0 : rec.rate;
      let sent = 0, pace = null, tick = -1;
      function send(most) {
        sent = performance.now(); pace = rate();
        const p = feed.packet(pace,most);
        w.rideFeed.push(p);
        return p.own.sec;
      }
      // 停住車窗，把地圖這一刻的本車與鄰車都備妥，再對到位
      async function arrive() {
        core.play(false);
        // 預載之後旁邊的車早就換了一批；名冊先掃完，才不會進了車窗才冒出來。App 內嵌的那一份每包都帶齊，沒有這一步
        feed.look?.();
        for (const end=performance.now()+3000; rec.live && !feed.work(12) && performance.now()<end;) await new Promise(requestAnimationFrame);
        if (!rec.live) return;
        send(99);
        await w.rideFeed.settled();
        if (!rec.live) return;
        ride.refresh?.();
        w.ride?.paint23?.();
      }
      if (rec.same) { clearInterval(feed.boarding); feed.ahead = 0; }
      function frame() {
        if (!rec.live) return;
        w.requestAnimationFrame(frame);
        if (rec.seeking || rec.onReadyErr) return;
        if (!rec.paused) rec.traffic(rec.mapSec());
        feed.work(3);
        // 倍速或暫停一變就馬上送，不等下一包
        if (performance.now()-sent<200 && rate()===pace) return;
        const sec = send(), p = ride.where();
        if (rec.sim0!=null && sec>=last.arrSec) rec.terminal = 'arrived';
        const now = Math.floor((sent-rec.real0)/1000), x = api.pos(plan,Math.max(plan.stops[0].arrSec,Math.min(last.depSec,sec)));
        if (now===tick || !p || !x) return;
        tick = now;
        rec.drift.push({t:now,part:p.part,line:p.line,mapLine:x.line,mapLeg:x.leg,rideLeg:p.leg,
          scheduled:sec,rideSec:p.sec,eS:+(p.sec-sec).toFixed(3),mode:'feed'});
        if (rec.drift.length>900) rec.drift.shift();
      }
      rec.seekTo = arrive;
      rec.snapDone = (async () => {
        await ride.ready;
        await arrive();
        if (!rec.live) return;
        core.play(!rec.paused);
        frame();
      })().catch(e => { rec.onReadyErr = String(e); });
    }
  }
  // 這班車每一段的線別、段號與到站停幾秒，跟 c15m-model.mjs 排的同一份。手機的月台頁照它排出同一批乘客
  function legs(tr) {
    const plan = getPlan(tr); if (!plan) return null;
    const all = plan.parts.flatMap(({line,first,last}) => Array.from({length:last-first+1}, (_,k) => ({line, leg:first+k})));
    return all.map((l,i) => { const s = plan.stops[i+1], dwell = s.depSec-s.arrSec; return {...l, dwell:i+1 < all.length ? dwell : Math.max(4,dwell)}; });
  }
  window.S21Rail = {accepts,link,map,target,legs,line:tr=>getPlan(tr)?.parts[0]?.line || ''};
})();

// 高鐵入口沿用地圖正在跟隨的班次，校正後的離站秒、速度曲線和名冊日皆由地圖供應。
(() => {
  'use strict';
  const Q = new URLSearchParams(location.search);
  if (Q.get('ridesys') === '0' || Q.get('ridehsr') === '0') return;

  const norm = name => String(name).replace(/臺/g, '台');
  const names = '南港 台北 板橋 桃園 新竹 苗栗 台中 彰化 雲林 嘉義 台南 左營'.split(' ');
  const N = names.length;
  const plans = new WeakMap();

  // 只替被點到的班次建立索引。以起訖站序決定方向，時間和里程都是該班自己的。
  function plan(tr) {
    if (tr?.sys !== 'thsr_sched' || tr.train == null || tr.loop || !Array.isArray(tr.stops)) return null;
    const s = tr.stops, prev = plans.get(tr);
    if (prev?.stops === s && prev.idx.length === s.length) return prev;
    if (s.length < 2 || s.length > N) return null;
    const line = s[0].segLn || state.trackLines?.find(l => l.sys === tr.sys && l.id === 'THSR');
    if (line?.stations?.length !== N || line.stations.some((a, j) =>
        norm(a.name) !== names[j] || !Number.isFinite(a.d) || (j && a.d <= line.stations[j-1].d))) return null;
    const stops = s.map(a => names.indexOf(norm(a.name)));
    if (stops.includes(-1)) return null;
    const dir = stops[0] < stops.at(-1) ? 'a' : 'b';
    const idx = stops.map(i => dir === 'a' ? i : N - 1 - i);
    if (idx.some((x,j) => j && x <= idx[j-1])) return null;
    const distances = line.stations.map(a => a.d);
    if (dir === 'b') distances.reverse();
    const calls = new Set(idx.filter((_,j) => s[j].stop !== false));
    const termIdx = idx.at(-1);
    const skip = [];
    for (let k = idx[0]; k < termIdx; k++) if (!calls.has(k+1)) skip.push(k);
    const p = { stops:s, idx, dir, distances, calls, termIdx, skip };
    plans.set(tr,p);
    return p;
  }

  // map 的 k、frac、q、nextIdx、termIdx 全是沿當前方向、以零為起點的全線站序。
  // 先沿這班車的跑段內插里程，再拆成物理站間。通過站不切開地圖的加減速曲線。
  function map(tr, sec = state.simSec) {
    const p = plan(tr);
    if (!p || !Number.isFinite(sec)) return null;
    const { stops:s, idx, dir, distances:d, calls, termIdx } = p;
    const tm = schedWrapT(s, sec, 3600);
    const physical = window.railIslandPhysical?.sample?.(tr, sec, {wrap:schedWrapT});
    const g = physical === undefined ? trainSeg(tr, sec) : physical;
    if (!g) return null;
    const i = g.stopIndex ?? g.i, start = idx[i];
    if (start == null) return null;
    const to = idx[i+1] ?? start;
    const f = g.dwell ? 0 : g.f;
    if (!Number.isFinite(f)) return null;
    const along = d[start] + (d[to] - d[start]) * Math.max(0, Math.min(1, f));
    let k = start;
    while (k < to && (dir === 'a' ? along >= d[k+1] : along <= d[k+1])) k++;
    k = Math.min(k, termIdx - 1);
    const frac = Math.max(0, Math.min(1, (along-d[k])/(d[k+1]-d[k])));
    const next = nextStopInfo(tr, tm);
    const nextIdx = next ? idx[s.indexOf(next.stop)] : termIdx;
    const atStation = g.dwell && calls.has(start);
    // 取同一班跑段的速度，不使用每一物理站間都會先煞停的示意曲線。
    let v21=0;
    if(!g.dwell && start!==to){
      const dt=(g.rawTime??tm)-s[i].depSec < .25 ? .2 : -.2;
      const probe=physical ? window.railIslandPhysical.sample(tr,sec+dt,{wrap:schedWrapT}) : trainSeg(tr,sec+dt);
      if(probe && (probe.stopIndex??probe.i)===i && Number.isFinite(probe.f))
        v21=Math.min(300,Math.abs((probe.f-f)*(d[to]-d[start])/dt)*3600);
    }
    return {
      sys:'thsr', id:'main', dir, N, k, frac, q:k+frac, termIdx, nextIdx,
      no:String(tr.train), term:s.at(-1).name, next:next?.name || s.at(-1).name, nextSec:next?.at ?? null,
      skip: !calls.has(k+1), passed: !calls.has(k), atStation, terminal:atStation && start === termIdx,
      hold:atStation ? s[i].depSec-s[i].arrSec : null, secondsLeft:atStation ? Math.max(0, s[i].depSec - (g.rawTime ?? tm)) : null,
      src:physical ? 'physical' : 'timetable', km:along, v21
    };
  }

  function target(tr, {clockOf, SYNC, follow}) {
    const m = map(tr);
    if (!m) return null;
    const p = plan(tr), id = 'thsr-main-' + m.dir;
    const roster = state.schedSystems?.find(x => x.id === tr.sys)?.data;
    const date = String(tr._rday || roster?._schedDay || roster?.date || state.wallDay || '')
      .replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
    const t = schedWrapT(tr.stops, state.simSec, 3600);
    const two = n => String(Math.floor(n)).padStart(2,'0');
    const q = new URLSearchParams({line:id, stop:m.k, at:0});
    const initial = typeof LANDSCAPE_Q !== 'undefined' ? LANDSCAPE_Q : new URLSearchParams(location.search);
    for (const option of ['trees', 'twilight']) if (initial.get(option) === '0') q.set(option, '0');
    q.set('s21clock', Q.get('s21clock') === '0' ? '0' : '1');
    if (Q.get('s21dwell')==='0') q.set('s21dwell','0');
    q.set('s21term',String(m.termIdx)); q.set('s21from',String(p.idx[0]));
    if (p.skip.length) q.set('s21skip', p.skip.join(','));
    if (date) q.set('date90', date);
    q.set('train90', m.no);
    q.set('time90', [t/3600,t/60%60,t%60].map(two).join(':'));
    const label = '高鐵 ' + m.no + ' 次 往 ' + m.term;
    const key = ['hsr', id, date, m.no, tr.stops[0].depSec, p.idx.join('.')].join(':');
    const onReady = (w, rec) => {
      if (w.core90.line.stations.some((s,j) => norm(s.name) !== names[m.dir === 'a' ? j : N-1-j]))
        throw Error('高鐵試乘站序不符');
      // 共用跟車器的班表識別與終點截止時間；實際位置始終由原班次計算。
      const trip = tr.stops.flatMap((s,j) => [p.idx[j],s.depSec]);
      return follow(w, rec, {tr:trip}, m, {clockOf, SYNC, map2ride:(_,sec) => map(tr, sec)});
    };
    return { key, kind:'hsr', m, label, title:label, url:'./ride/all/view/?'+q,
      ready:w => w.core90?.line && w.ride?.state && !w.core90.changing && w.line90,
      onReady, follow:onReady };
  }
  window.S21HSR = { target, map };
})();

// 地圖的捷運／輕軌跟車入口。只讀目前選中的那一班，路線資源由試乘框按需取得。
(() => {
  'use strict';
  const options = new URLSearchParams(location.search);
  if (options.get('ridesys') === '0') return;
  const enabled = options.get('ridemetro') !== '0';

  const rows = {
    KR: ['krtc', '高雄捷運紅線'],
    KO: ['krtc', '高雄捷運橘線'],
    C: ['krtc', '高雄環狀輕軌'],
    A: ['tymc', '機場捷運'],
    TG: ['tmrt', '台中捷運綠線'],
    V: ['ntdlrt', '淡海輕軌綠山線'],
    VB: ['ntdlrt', '淡海輕軌藍海線'],
    K: ['ntalrt', '安坑輕軌'],
    LB: ['sanying', '三鶯線'],
  };
  const accepts = l => enabled && l && Object.hasOwn(rows, l.id) && rows[l.id][0] === freqSysIdOf(l);
  const lineId = m => m.sys + '-' + m.id + '-' + m.dir;
  function link(m, f) {
    const q = new URLSearchParams({line:lineId(m), stop:m.k, at:0});
    q.set('s21clock', options.get('s21clock') === '0' ? '0' : '1');
    if (!stopEnabled) q.set('s21dwell','0');
    if (Number.isInteger(m.termIdx)) q.set('s21term', String(m.termIdx));
    if (m.express) q.set('unit', 'tymc-express');
    // A9 的班次編號只傳給會車層，不對使用者顯示。缺少這班時仍由 A9 按時刻選取。
    if (f?.tr) {
      const {ln, tr} = f;
      q.set('s21from', String(m.dir === 'a' || (ln.loop && tr[0] === 0) ? tr[0] : m.N-1-tr[0]));
      if (!ln.loop) {
        const stops = new Set(tr.filter((_, j) => j % 2 === 0));
        const skip = [];
        for (let k = 0; k < m.termIdx; k++) {
          const end = m.dir === 'a' ? k + 1 : m.N - 2 - k;
          if (!stops.has(end)) skip.push(k);
        }
        if (skip.length) q.set('s21skip', skip.join(','));
      }
      const day = Object.keys(ln.times?.sets || {}).find(key => ln.times.sets[key] === ln._tt);
      const index = ln._tt.indexOf(tr);
      const two = n => String(Math.floor(n)).padStart(2, '0');
      const hm = two(tr[1] / 3600) + two(tr[1] / 60 % 60);
      if (ln._ttServiceDay) q.set('date90', ln._ttServiceDay);
      if (day && index >= 0) q.set('train90', m.id + (m.dir === 'a' ? '下' : '上') + hm + '#' + day[0] + index);
      const sec = freqTrainTime(tr, state.simSec) ?? tr[1];
      q.set('time90', [sec / 3600, sec / 60 % 60, sec % 60].map(two).join(':'));
    }
    const initial = typeof LANDSCAPE_Q !== 'undefined' ? LANDSCAPE_Q : new URLSearchParams(location.search);
    for (const option of ['trees', 'twilight']) if (initial.get(option) === '0') q.set(option, '0');
    return './ride/all/view/?' + q;
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // 地圖時刻一律保留。只在已選列車的試乘時鐘上補足開、關門各一次。
  const stopEnabled = options.get('s21dwell') !== '0' && options.get('s21clock') !== '0';
  const minHold = 9, closeTime = 4;
  function stopWindow(arrival, departure, earliest, terminal = false) {
    const missing = Math.max(0, minHold - (departure - arrival));
    // 時間寬裕時在原發車秒回到班表。短站間先保留行車時間，剩餘借出站初段。
    const arrive = terminal ? arrival : Math.min(arrival, Math.max(earliest, arrival - missing));
    const leave = Math.max(departure, arrive + minHold);
    return { arrive, leave, hold: leave - arrive };
  }
  // 既有明列到開時刻的班次，只有中途載客且不足一次開關的站才另建一份。
  function fullStops(stops) {
    if (!stopEnabled || !stops.some((s,j) => j && j+1 < stops.length && s.stop && s.depSec-s.arrSec < minHold)) return stops;
    return stops.map((s,j) => {
      if (!s.stop || !j || j+1 === stops.length || s.depSec - s.arrSec >= minHold) return s;
      const h = stopWindow(s.arrSec, s.depSec, stops[j-1].depSec + 1);
      return {...s,arrSec:h.arrive,depSec:h.leave};
    });
  }
  // Core 的 progress 在兩次回報間可以剛好跨過整數。即使沒收到「停靠」
  // 那一幀，也要在同一個停點收車。離站以這班車最近一批的軌跡為準。
  function observedClock(pos) {
    let held, ahead, last, previous, speed=0;
    return (x,train,now)=>{
      const limit=(['C','V','VB','K'].includes(x.id)?55:90)/3.6;
      const dt=last?clamp(now-last,0,.25):0;
      last=now;
      const at=Number.isInteger(x.q)&&x.atStation;
      const target=previous ? Math.floor(previous.q)+1 : x.q;
      const left=previous && (pos(previous.k+1)-pos(previous.k))*(1-previous.frac);
      const cross=previous && target<=x.q && left<=limit*dt+.0001;
      if(!held && (cross||!previous&&at)){
        const j=cross?target:x.q;
        held={j,arr:now,leave:now+minHold};
        ahead=null;
      }
      if(held){
        const {j,arr}=held,terminal=j===x.termIdx;
        const index=k=>x.dir==='a'?k:x.N-1-k;
        const events=train?.trajectory||[];
        const leave=events.find(p=>p.progress===index(j)&&p.stateAfter==='running'&&p.epoch>=arr);
        if(!terminal && leave && now<held.leave-closeTime){
          const next=events.find(p=>p.progress===index(j+1)&&p.epoch>leave.epoch);
          const latest=next && next.epoch-(pos(j+1)-pos(j))/limit-.1;
          const depart=Math.min(leave.epoch,latest??Infinity);
          held.leave=Math.max(arr+minHold,depart);
          // 有明確到站時間且原速度過高時，用前站的多餘停秒攤平，仍保留開關門。
          ahead=depart<leave.epoch ? {j,dep:held.leave,arr:next.epoch} : null;
        }
        const left=Math.max(0,held.leave-now);
        if(left>0||terminal||!ahead && x.q<=j){
          const out=!terminal && (!j||left<=closeTime);
          speed=0;
          return previous={...x,k:out?j:j-1,q:j,frac:out?0:1,terminal,atStation:true,
            hold:held.leave-arr,age:now-arr,secondsLeft:left,v21:0};
        }
        held=null;
      }
      if(!previous)return previous=x;
      const k=previous.k,span=pos(k+1)-pos(k);
      if(!dt||!(span>0))return previous;
      // 若軌跡換批，不因回撥而倒車，也不瞬移到前方月台。
      if(ahead && ahead.j!==k)ahead=null;
      const plan=ahead ? clamp((now-ahead.dep)/Math.max(.01,ahead.arr-ahead.dep),0,1) : 0;
      const before=previous.frac,delta=clamp(Math.max(x.q-k,plan)-before,0,Math.min(1-1e-8-before,limit*dt/span));
      const frac=before+Math.max(0,delta);
      speed+=Math.min(1,dt*4)*(delta*span*3.6/dt-speed);
      return previous={...x,k,frac,q:k+frac,v21:speed,atStation:false,terminal:false};
    };
  }
  function metroClock(ln, tr, dir, pos) {
    const calls = [], n = ln.stations.length, loop = !!ln.loop;
    const limit = (['C','V','VB','K'].includes(ln.id) ? 55 : ln.id === 'A' ? 100 : 90) / 3.6;
    const idx = (k,j) => loop && !k ? (j ? n : 0) : dir === 'a' ? k : n-1-k + Number(loop);
    for (let j=0; j<tr.length; j+=2) {
      const k=idx(tr[j],j), dep=tr[j+1], prev=calls.at(-1);
      if (!prev) { calls.push({k,dep,arrive:dep,leave:dep,hold:0}); continue; }
      const span=dep-prev.dep, move=Math.min(span,runBetween(ln,tr[j-2],tr[j]) || span);
      const distance=pos(k)-pos(prev.k);
      const orig=metroProfileFor(ln,tr[j-2],tr[j],move);
      // 跳站時分界依地圖的真實里程。通過站前後走同一條速度曲線。
      const cuts=[];
      if(!loop && k>prev.k+1){
        const S=ln.stations, from=S[tr[j-2]].d, to=S[tr[j]].d;
        for(let r=prev.k;r<=k;r++) cuts.push((S[dir==='a'?r:n-1-r].d-from)/(to-from));
      }
      const t0=prev.leave;
      const floor=distance/limit;
      const h=stopWindow(prev.dep+move,dep,t0+floor+Math.min(9, Math.max(0,dep-t0-floor)),j+2===tr.length);
      const run=h.arrive-t0;
      // 原梯形能照用時保留。極短段是地圖已回退等速的資料，改成有首尾緩坡的梯形。
      // 借下一段的時間在出站後漸進還回。平滑曲線兩端斜率皆為 0，
      // 速度倍率峰值 1+1.5*late/settle，只有整段仍在速度預算內才使用。
      const late=t0-prev.dep, settle=Math.min(30,run/2);
      const gain=1+1.5*late/settle;
      const repay=late>0 && orig && orig.vc*distance/orig.L*move/(run+late)*gain<=limit;
      const span21=repay ? run+late : run;
      const scale=orig ? distance/orig.L * move/span21 : 0;
      const reuse=orig && orig.vc*scale <= limit;
      const ramp=Math.min(run*.25, Math.max(0,run-floor), Math.max(5,Math.min(12,distance/run*.7)));
      const lead=move-run;
      const tail=Math.min(55,run);
      const pass=cuts.length && orig && !late && lead>=0 &&
        orig.vc*distance/orig.L*(1+1.5*lead/tail)<=limit;
      const peak=pass ? orig.vc*distance/orig.L*(1+1.5*lead/tail) : reuse ? orig.vc*scale*(repay?gain:1) : distance/(run-ramp);
      const sample=t=>{
        t=clamp(t,0,run);
        if(pass){
          const u=clamp((t-run+tail)/tail,0,1);
          const time=t+lead*u*u*(3-2*u);
          const factor=1+6*u*(1-u)*lead/tail;
          const speed=Math.max(0,Math.min(orig.vc,orig.a*time,orig.b*(move-time)))*distance/orig.L*factor;
          return [profTimeToProg(orig,time),speed];
        }
        if(reuse){
          const u=repay?Math.min(1,t/settle):0;
          const time=(t+late*u*u*(3-2*u))*move/span21;
          const factor=1+6*u*(1-u)*late/settle;
          const speed=Math.max(0,Math.min(orig.vc,orig.a*time,orig.b*(move-time)))*scale*factor;
          return [profTimeToProg(orig,time),speed];
        }
        const e=Math.min(t,run-t);
        const v=ramp>0 ? Math.min(1,e/ramp) : 1;
        const d=e<ramp ? peak*e*v/2 : peak*(e-ramp/2);
        return [t>run/2 ? 1-d/distance : d/distance,peak*v];
      };
      calls.push({k,dep,t0,...h,run,distance,peak,limit,sample,cuts,from:prev.k});
    }
    return calls;
  }
  function boardClock(calls, now, x, pos) {
    let i=1;
    while(i+1<calls.length && now>=calls[i].leave)i++;
    const node=calls[i], a=node.from,b=node.k, age=now-node.arrive;
    if(age>=0){
      const left=Math.max(0,node.leave-now), terminal=b===x.termIdx;
      const outgoing=!terminal && left<=closeTime;
      return {...x,k:outgoing?b:b-1,frac:outgoing?0:1,q:b,atStation:true,
        terminal,hold:node.hold,age,secondsLeft:left,v21:0,shift:Math.max(0,now-node.dep)};
    }
    const [progress,v]=node.sample(now-node.t0);
    let k=a,frac=progress;
    if(node.cuts.length){
      const c=node.cuts;
      while(k+1<b && progress>=c[k+1-a])k++;
      frac=clamp((progress-c[k-a])/(c[k+1-a]-c[k-a]),0,1);
    }
    return {...x,k,frac,q:k+frac,atStation:false,terminal:false,secondsLeft:null,
      skip:k+1!==b,passed:k!==a,v21:v*3.6};
  }

  // 與 freqTrainPosRaw 共用班表秒差、行駛秒和梯形運動曲線。跨越未列停靠站時，
  // 先算形狀線上的里程，再拆回該物理站間，避免把每站間都當成等長。
  function timed(ln, tr, simSec, i) {
    const raw = freqTrainTime(tr, simSec);
    if (raw == null) return null;
    const S = ln.stations, n = S.length, end = tr.length - 2;
    const direction = ln.loop ? klrtBoardRoute(ln, tr, 0)?.direction : Math.sign(tr[end] - tr[0]);
    if (!direction) return null;
    // nextSec 是同一筆 freqTrainInfoAt 加回 shift 的發車秒，沿用該次讀數。
    const next = S.findIndex(s => s.name === i.nextName);
    let j = 2;
    while (j < end && tr[j] !== next) j += 2;
    if (tr[j] !== next) return null;
    const from = tr[j - 2], to = tr[j], span = tr[j + 1] - tr[j - 1];
    const move = Math.min(span, runBetween(ln, from, to) || span);
    const elapsed = clamp(span + raw - i.nextSec, 0, span);
    const serviceSec=tr[j-1]+elapsed;
    const profile = metroProfileFor(ln, from, to, move);
    const ratio = elapsed >= move ? 1 : profile ? profTimeToProg(profile, elapsed) : elapsed / move;
    const idx = k => ln.loop && !k && direction < 0 ? n : k;
    let a = idx(from), b = ln.loop && !to ? (direction > 0 ? n : 0) : to;
    if (Math.abs(from - to) > 1 && !ln.loop && ratio < 1) {
      const d = S[from].d + (S[to].d - S[from].d) * ratio;
      while (a + direction !== to && (d - S[a + direction].d) * direction >= 0) a += direction;
      b = a + direction;
      const f = clamp((d - S[a].d) / (S[b].d - S[a].d), 0, 1);
      return { serviceSec, p: a + direction * f, direction, next, skip: b !== to, passed: a !== from };
    }
    return { serviceSec, p: a + (b - a) * ratio, direction, next, at: ratio === 1, secondsLeft: span - elapsed };
  }
  function map(ln, f, i, simSec) {
    if (!i.pos) return null;
    const S = ln.stations, N = S.length + Number(!!ln.loop);
    const sample = f.tr ? timed(ln, f.tr, simSec, i) : {
      direction: i.routeDirection || (i.pos.direction === 2 ? 1 : i.pos.direction === 1 ? -1 : 0),
      p: i.pos.progress, at: i.pos.atStation, next: S.findIndex(s => s.name === i.nextName)
    };
    if (!sample?.direction || !Number.isFinite(sample.p)) return null;
    const dir = sample.direction > 0 ? 'a' : 'b';
    const index = p => dir === 'a' ? p : N - 1 - p;
    const q = clamp(index(sample.p), 0, N - 1), k = Math.min(N - 2, Math.floor(q));
    const term = f.tr ? f.tr.at(-2) : S.findIndex(s => s.name === i.termName);
    const termIdx = ln.loop && term === 0 ? N - 1 : term < 0 ? N - 1 : index(term);
    return { id: ln.id, sys: rows[ln.id][0], dir, k, q, N, frac: q - k, termIdx,
      term: i.termName || S[term]?.name, next: i.nextName, nextSec: i.nextSec, no: i.officialNo || '',
      nextIdx: ln.loop && sample.next === 0 ? N - 1 : index(sample.next),
      atStation: !!sample.at, secondsLeft: sample.secondsLeft, serviceSec: sample.serviceSec,
      skip: !!sample.skip, passed: !!sample.passed, express: !!f.tr && tymcKindOf(ln, f.tr) === 'exp',
      terminal: !!(i.terminalDisplay || i.terminalArrived || q >= termIdx),
      src: i.source || (f.core ? 'core' : 'timetable') };
  }
  function target(f, m, deps) {
    const trip = f.tr ? f.ln._ttServiceDay + ':' + freqTripKey(f.ln, f.tr) : String(f.vehicleId);
    const dest = m.id === 'C' ? (m.dir === 'a' ? '順行' : '逆行') : '往 ' + m.term;
    const label = rows[m.id][1] + (m.express ? ' 直達車' : '') + (m.no ? ' ' + m.no + ' 號車' : '') + ' ' + dest;
    return { key: 'metro:' + lineId(m) + ':' + trip, kind: 'metro', m, label, url: link(m, f),
      ready: w => w.core90?.line && w.ride?.state && !w.core90.changing && w.line90,
      onReady: (w, rec) => follow(w, rec, f, m, deps) };
  }

  // 試乘引擎仍負責繪圖、聲音、建段與切換。班表有實際行駛秒時，直接用其連續
  // 里程反解原曲線時間，避免把跳站誤當成停車，或拿示意行駛秒一路累積誤差。
  function follow(w, rec, f, initial, { map2ride, clockOf, SYNC }) {
    const core = w.core90, line = core.line, S = line.stations, end = S.length - 2;
    if (line.id !== lineId(initial) || S.length !== initial.N) throw Error('試乘站序不符');
    const clocks = S.slice(1).map((_, j) => clockOf(w, line, j));
    const pos = j => S[j].s + clocks[Math.min(end, j)].off(j);
    const schedule = rec.replayHit || f;
    const calls = stopEnabled && schedule.ln && schedule.tr ? metroClock(schedule.ln,schedule.tr,initial.dir,pos) : null;
    let actual=initial, arrivalAt=null, arrived=null;
    const sync = value => { if (core.sync21) core.sync21(value); else core.t = value; };
    const start = w.tm90?.st ?? -4;
    let last = -1, far = 0, prev = performance.now(), lastMap = 0, m = initial, waiting = false;
    rec.hard = rec.jumps = 0; rec.drift = [];
    let observed=stopEnabled && f.core && w.ride?.swap21 ? observedClock(pos) : null;
    const controlled = stopEnabled && (!!f.tr || !!observed) && !!w.ride?.swap21;
    w.drive21=controlled;
    rec.driven21=controlled;
    if (controlled) w.draw21=(trip,t,value)=>{
      if (trip.i!==core.leg || !rec.live) return value;
      const through=!m.atStation && ((t<=0 && m.passed) || (t>=trip.duration && m.skip));
      const age=m.atStation && Number.isFinite(m.age) ? Math.min(m.age,m.terminal?4:m.secondsLeft,4) : null;
      const door=age==null ? value.door : trip.clock(-Math.max(0,age)).door;
      return {...value, v:m.atStation?0:m.v21??value.v,door:through?0:door};
    };
    const distance = x => pos(x.k) + x.frac * (pos(x.k + 1) - pos(x.k));
    const ridePos = () => S[core.leg].s + clocks[core.leg].s(clamp(core.t, 0, clocks[core.leg].r));
    const time = x => {
      const c = clocks[x.k];
      if (stopEnabled && x.atStation && Number.isFinite(x.age)) {
        if (x.frac === 0) return -Math.min(closeTime, x.secondsLeft);
        const elapsed = x.age; // 終點的門開了就留著，乘客隨時下得了車
        return c.r + clamp(elapsed,0,Math.max(.25,w.dw90()-.3));
      }
      if (x.q >= x.termIdx) return c.r + .1;
      if (x.atStation) return x.secondsLeft == null ? start - .1 : -Math.min(-start + .1, x.secondsLeft);
      return c.t(c.A + x.frac * (c.L - c.A));
    };
    // 區間終點的里程和下一段起點相同，但保留在進站段，不能發往下一站。
    function refresh(now) {
      const sec = rec.mapSec(now);
      let x = map2ride(f, sec);
      // 班表只存在到最後一秒。畫格跨過終點時完成進站，保留同一終點畫面。
      if (!x && f.tr && m.nextIdx === m.termIdx && m.q >= m.termIdx - 1) {
        const over = (sec - f.tr.at(-1) + 172800) % 86400;
        if (over < 3600 || rec.terminal === 'arrived') {
          x = { ...m, q: m.termIdx, k:m.termIdx-1,frac:1, serviceSec:f.tr.at(-1), atStation: true, terminal: true };
        }
      }
      if (!x || lineId(x) !== line.id) { rec.terminal = x ? 'changed' : 'lost'; return false; }
      actual=x;
      if(observed) {
        x=observed(x,f.lastRecord?.train,Date.now()/1000);
      } else if (calls && Number.isFinite(x.serviceSec)) {
        const at=x.serviceSec;
        if (x.terminal && x.q>=x.termIdx) {
          arrivalAt ??= sec; arrived ??= at;
        }
        const elapsed=arrivalAt==null ? 0 : (sec-arrivalAt+86400)%86400;
        x=boardClock(calls,arrived==null?at:arrived+elapsed,x,pos);
      } else if (stopEnabled && x.terminal && x.atStation) {
        arrivalAt ??= sec;
        const age=(sec-arrivalAt+86400)%86400;
        const hold=Math.max(minHold,x.hold||0);
        x={...x,age,hold,secondsLeft:Math.max(0,hold-age),v21:0};
      } else if (stopEnabled && x.atStation && x.hold != null) {
        const age=x.hold-x.secondsLeft;
        if (x.q>0 && x.secondsLeft>closeTime) x={...x,k:Math.round(x.q)-1,frac:1};
        x={...x,age};
      }
      if (x.q >= x.termIdx && x.termIdx > 0) { x.k = x.termIdx - 1; x.frac = 1; }
      m = x; lastMap = now; rec.terminal = x.q >= x.termIdx ? 'arrived' : null;
      return true;
    }
    function display() {
      const d = w.document, next = d.getElementById('l90next'), left = d.getElementById('l90left');
      const title = d.getElementById('l90title');
      const dest = m.id === 'C' ? (m.dir === 'a' ? '順行' : '逆行') : '往 ' + m.term;
      const header = line.line + (m.express ? ' 直達車 ' : ' ') + dest;
      if (title && title.textContent !== header) title.textContent = header;
      const done = m.q >= m.termIdx;
      const nextIdx=w.core90.trip?.s21?.nextIdx??m.nextIdx;
      const nextName=S[nextIdx]?.name||m.next;
      const name = done ? '終點 ' + m.term : m.atStation ? '停靠 ' + S[Math.round(m.q)].name : '下一站 ' + nextName;
      if (next && next.textContent !== name) next.textContent = name;
      if (left && S[nextIdx] && (m.skip || m.passed || done || m.atStation)) {
        const label = done ? '已抵達' : m.atStation ? '停站中' :
          '距下一站 ' + Math.round(Math.max(0, pos(nextIdx) - distance(m))).toLocaleString('en-US') + ' m';
        if (left.textContent !== label) left.textContent = label;
      }
    }
    function swap() {
      if (core.leg >= end) return;
      const j = core.leg + 1;
      if (!w.N90 && !waiting) {
        waiting = true;
        w.prep90(j).catch(e => {
          rec.prepError = String(e);
          if (w.N90?.leg === j && !w.N90.ready) w.N90 = null; // 沒備好的丟掉，隔一會再備一次
          return new Promise(r => setTimeout(r, 2000));
        }).finally(() => { waiting = false; });
      }
      const ready = w.N90?.leg === j && w.N90.ready;
      if (controlled) {
        if (ready) w.ride.swap21(m.k===j?time(m):0);
        else sync(clocks[j-1].r+(m.atStation?Math.min(3.4,w.dw90()-.3):0));
      } else sync(clocks[j - 1].r + (ready ? w.dw90() + .05 : .1));
    }
    function snap() {
      if (m.atStation && m.k===core.leg-1 && m.q===core.leg) { core.t=-Math.min(closeTime,m.secondsLeft||closeTime); return 'same'; }
      if (m.k === core.leg) { core.t = time(m); return 'same'; }
      if (m.k === core.leg + 1) { swap(); return 'next'; }
      rec.jumps++;
      w.ride.jump90(m.k, time(m));
      return 'jump';
    }
    rec.seekTo = async () => {
      if (rec.hit?.tr) { f=rec.hit; observed=null; }
      arrivalAt=arrived=null; far=0;
      if (!refresh(performance.now())) throw Error('找不到指定站間');
      await rec.jump(m.k,time(m));
      prev=performance.now();
      display();
    };
    refresh(prev);
    const before = ridePos() - distance(m);
    // 暫停時內頁不會自然越過站界。重上車即使只隔一站也必須主動換段。
    rec.snap0 = { before: Math.round(before), how: rec.paused?'paused':snap(), after: Math.round(ridePos() - distance(m)) };
    rec.snapDone = rec.paused ? rec.seekTo() : new Promise(ok => {
      function check() {
        if (!rec.live) return ok();
        if (!core.changing && m.atStation && core.leg===m.q && m.k===core.leg-1) { core.t=-Math.min(closeTime,m.secondsLeft||closeTime);return ok(); }
        if (!core.changing && core.leg === m.k) { core.t = time(m); rec.snap0.after = Math.round(ridePos() - distance(m)); return ok(); }
        w.requestAnimationFrame(check);
      }
      check();
    });
    display();
    // A7 在內頁自己的 rAF 每幀重寫距離，可能晚於外殼。通過站與停靠站
    // 分開時，讓同一畫格最後顯示的仍是當班資訊，舊的讀數不留到下一幀。
    const skips = calls?.some(c => c.from != null && c.k > c.from + 1);
    const labels=(skips || initial.express || initial.sys==='thsr') && w.MutationObserver
      ? new w.MutationObserver(()=>{ if(rec.live)display(); else labels.disconnect(); }) : null;
    if(labels)for(const id of ['l90title','l90next','l90left']){
      const el=w.document.getElementById(id);
      if(el)labels.observe(el,{childList:true});
    }
    function frame() {
      if (!rec.live) { labels?.disconnect(); return; }
      w.requestAnimationFrame(frame);
      if (rec.seeking || rec.paused || core.changing || !w.ride?.state) return;
      const now = performance.now(), dt = clamp((now - prev) / 1000, 0, .1);
      prev = now;
      if (f.tr || observed || now - lastMap >= 80) {
        if (!refresh(now)) { if (core.playing) core.play(false); return; }
      }
      if (!core.playing && rec.terminal !== 'arrived') core.play(true);
      const j = core.leg, c = clocks[j], t = time(m), dM = ridePos() - distance(m);
      const e = j === m.k ? core.t - t : j === m.k - 1 ? Math.min(0, core.t - c.r) - Math.max(0, t) :
        j === m.k + 1 ? Math.max(0, core.t) + Math.max(0, clocks[m.k].r - t) : j < m.k ? -1000 : 1000;
      let mode = 'run';
      if (Math.abs(dM) > SYNC.hardM || Math.abs(e) > SYNC.hardSec) {
        mode = 'far'; far ||= now;
        if (now - far > SYNC.hardHoldMs) { rec.hard++; snap(); far = 0; }
      } else {
        far = 0;
        if (m.k > j) { mode = 'depart'; swap(); }
        else if (m.k < j) { mode = 'wait'; sync(m.atStation && m.q===j ? -Math.min(closeTime,m.secondsLeft||closeTime) : Math.min(core.t, start)); }
        else if (m.q >= m.termIdx) { mode = 'end'; sync(t); }
        else if (m.atStation) { mode = 'hold'; sync(t); }
        else if (calls||observed) sync(t);
        else if (f.tr) {
          // 部分輕軌只有站時刻，沒有獨立的停站秒。車頭到停點前、後各一公尺
          // 內留在月台，跳站或高速通過時不介入，地圖班次與時刻照舊。
          const approach = !m.skip && c.L - c.s(t) < 1 && c.r - t < 1.5;
          const leave = !m.passed && c.s(t) - c.A < 1 && t < 1.5;
          if (approach || leave) { mode = 'platform'; sync(approach ? c.r + .1 : -.1); }
          else sync(t);
        }
        else {
          // 即時軌跡可能換批。只調整速度，不讓抖動的倒數把試乘往回拉。
          mode = 'trim';
          sync(Math.min(c.r + .1, core.t + dt * clamp(-e / SYNC.tau, -SYNC.maxRate, SYNC.maxRate)));
        }
      }
      display();
      if (stopEnabled) {
        const delta=ridePos()-distance(actual);
        rec.station21={dM:delta,eS:e,mode,station:m.atStation?S[Math.round(m.q)]?.name:null,left:m.secondsLeft,hold:m.hold,v:m.v21,age:m.age};
      }
      const sec = Math.floor((now - rec.real0) / 1000);
      if (sec !== last) {
        last = sec;
        rec.drift.push({t:sec, mapLeg:m.k, mapSt:m.atStation ? Math.round(m.q) : null, frac:+m.frac.toFixed(4),
          rideLeg:j, rideT:+core.t.toFixed(2), dM:Math.round(dM), eS:+e.toFixed(2), mode, age:Math.round(now-lastMap)});
        if (rec.drift.length > 900) rec.drift.shift();
      }
    }
    w.requestAnimationFrame(frame);
  }
  function handles(tr) {
    return tr.sys === 'thsr_sched' ? !!window.S21HSR : !!window.S21Rail?.accepts(tr.sys);
  }
  function scheduled(tr, deps) {
    if (tr.sys === 'thsr_sched') return window.S21HSR.target(tr, { ...deps, follow });
    return window.S21Rail.target(tr, deps);
  }
  function names() {
    const result = enabled ? Object.values(rows).map(v => v[1]) : [];
    if (window.S21HSR) result.push('台灣高鐵');
    if (handles({sys:'tra_sched'})) result.push('台鐵');
    if (handles({sys:'afr_sched'})) result.push('阿里山林鐵');
    if (handles({sys:'tsc_sched'})) result.push('台糖溪湖線', '台糖橋頭線', '台糖烏樹林線', '台糖新營線', '台糖蒜頭線');
    return result;
  }
  window.RideSystems = { stops:{minHold,stopWindow,fullStops,metroClock,boardClock,observedClock}, timed, get names() { return names(); }, accepts, map, link, target, handles, scheduled };
})();


// 各系統共用切換、聲音及回到地圖的操作。
(() => {
  'use strict';
  const metro = {BR:'文湖線', R:'淡水信義線', R_XBT:'新北投支線', G:'松山新店線',
    G_XBT:'小碧潭支線', O_XINZHUANG:'中和新蘆線（迴龍）', O_LUZHOU:'中和新蘆線（蘆洲）', BL:'板南線', Y:'環狀線'};
  const systems = window.RideSystems;
  const SYNC = { maxRate: 0.15, tau: 6, hardSec: 25, hardM: 400, hardHoldMs: 2000 };
  // ═════════ 北捷：地圖上的那班車 → 試乘的路線、方向、站、段內比例 ═════════
  // 地圖端此刻這班車的資訊（跟網站 updateFreqFollowCamera 同一條路徑；坐車時地圖停畫，這裡照樣算得出來）
  function info(f, simSec) {
    try {
      if (f.vehicleId != null) {
        const now = Date.now() / 1000;
        const rec = f.core ? metroCoreFollowRecordWithGrace(f, now) : trtcOfficialFollowRecord(f, now);
        if (!rec) return null;
        return f.core ? metroCoreVehicleInfo(rec) : trtcOfficialVehicleInfo(rec.ln, rec.vehicle, now);
      }
      if (f.tr) return freqTrainInfoAt(f.ln, f.tr, simSec);
    } catch (e) { return null; }
    return null;
  }
  const lineOf = (f, i) => (i && i.ln) || f.ln || null;
  function progressOf(ln, i) {
    const p = i && i.pos; if (!p) return null;
    if (Number.isFinite(p.progress)) return p.progress;
    const S = ln.stations, lat = p.lat ?? i.lat, lon = p.lon ?? i.lon; let best = null;
    for (let k = 0; k < S.length - 1; k++) {
      const ax = S[k].lon, ay = S[k].lat, bx = S[k + 1].lon, by = S[k + 1].lat, dx = bx - ax, dy = by - ay;
      const u = Math.max(0, Math.min(1, ((lon - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(ax + u * dx - lon, ay + u * dy - lat); if (!best || d < best.d) best = { d, q: k + u };
    }
    return best && best.q;
  }
  // 方向：終點是地圖站序最後一站＝試乘 a；第一站＝b；區間車看終點（再不行看下一站）在前還是在後
  function dirOf(ln, i, q) {
    const S = ln.stations, term = i.termName, nx = i.nextName;
    if (term === S.at(-1).name) return 'a'; if (term === S[0].name) return 'b';
    const kt = S.findIndex(s => s.name === term); if (kt >= 0 && q != null && Math.abs(kt - q) > 1e-6) return kt > q ? 'a' : 'b';
    const k = S.findIndex(s => s.name === nx); if (k >= 0 && q != null && Math.abs(k - q) > 1e-6) return k > q ? 'a' : 'b';
    return null;
  }
  function map2ride(f, simSec) {
    const i = info(f, simSec); if (!i) return null;
    const ln = lineOf(f, i);
    if (systems?.accepts(ln)) return systems.map(ln, f, i, simSec);
    if (!ln || !Object.hasOwn(metro, ln.id) || freqSysIdOf(ln) !== 'mrt') return null;
    // 北捷班表與地圖共用站間曲線。沿彎道走的座標若投影到兩站連線，
    // 可能在發車數十秒後仍落在月台。即時車有觀測位置，仍以觀測為準。
    const plan = f.tr && !metroLiveOn(ln) ? systems.timed(ln, f.tr, simSec, i) : null;
    const p = plan?.p ?? progressOf(ln, i); if (p == null) return null;
    const dir = f.tr ? (f.tr[0] < f.tr.at(-2) ? 'a' : 'b') : dirOf(ln, i, p); if (!dir) return null;
    const S = ln.stations, N = S.length, q = dir === 'a' ? p : (N - 1) - p;
    const k = Math.max(0, Math.min(N - 2, Math.floor(q + 1e-9))), frac = Math.max(0, Math.min(1, q - k));
    const tk = S.findIndex(s => s.name === i.termName), term = tk < 0 ? null : dir === 'a' ? tk : N - 1 - tk; // 終點在試乘站序的第幾站
    const atStation = plan ? !!plan.at : !!(i.pos && i.pos.atStation) || frac < 0.002 || frac > 0.998;
    return { id: ln.id, dir, k, frac, q, N, termIdx: term, term: i.termName, next: i.nextName, nextSec: i.nextSec, no: i.officialNo || '',
      atStation, secondsLeft: plan?.secondsLeft, terminal: !!(i.terminalDisplay || i.terminalArrived), src: i.source || (f.core ? 'core' : f.tr ? 'timetable' : '') };
  }
  function metroTarget(f) {
    const m = map2ride(f, state.simSec); if (!m) return null;

    if (m.sys) return systems.target(f, m, { map2ride, clockOf, SYNC });
    // 行程保留跨營運日的完整時間軸，地圖車號仍用原班次鍵。
    const through = f.tr && freqThroughTrip(f.ln, f.tr);
    const rideHit = through && through !== f.tr ? { ...f, tr: through } : f;
    const q = new URLSearchParams({line:'mrt-' + m.id + '-' + m.dir, stop:m.k});
    // 全程南下沿本線進北投 2 月台。區間班從北投 3 月台發車，跟車途中也保留起站。
    if (m.id === 'R' && m.dir === 'b' && (rideHit.tr ? m.N - 1 - rideHit.tr[0] === 6 : m.term === '大安')) q.set('beitouStart', '1');
    // 開到北投為止的區間車進 3 月台
    if (m.id === 'R' && m.dir === 'a' && (rideHit.tr ? rideHit.tr.at(-2) === 21 : m.term === '北投')) q.set('beitouEnd', '1');
    // 地圖會整理網址，沿用開站時保留的退回開關。
    const initial = typeof LANDSCAPE_Q !== 'undefined' ? LANDSCAPE_Q : new URLSearchParams(location.search);
    for (const option of ['trees', 'twilight']) if (initial.get(option) === '0') q.set(option, '0');
    const key = f.vehicleId ?? (f.tr && freqTripKey(f.ln, f.tr)) ?? f.k;
    return { key: 'metro:' + m.id + ':' + m.dir + ':' + key, kind:'metro', m, rideHit,
      label: metro[m.id] + (m.no ? ' ' + m.no + ' 號車' : '') + ' 往 ' + m.term,
      url: './ride/view/?' + q,
      ready: w => w.core90 && w.core90.line && w.ride && w.ride.state && !w.core90.changing && w.line90,
      onReady: (w, rec) => metroFollow(w, rec, rideHit, m) };
  }

  // ── 試乘的行車曲線（與試乘 line90.js legClock 同式；捷運 k0＝1），用來把「地圖段內比例」換成試乘段內時間
  function clockOf(w, line, i) {
    const off = k => (w.stop90 && w.stop90.at && w.stop90.at(line.id, k)) ?? 0;
    const a = line.stations[i], b = line.stations[i + 1], L0 = b.s - a.s;
    const k0 = line.id.startsWith('thsr-') ? .61 : line.system.includes('捷運') ? 1 : .73;
    const r = Math.ceil(Math.max(a.duration || L0 / 13, 2 * Math.sqrt(L0 / k0) + 2));
    const A = off(i), L = L0 + off(i + 1), M = L - A, k = Math.max(k0, 4 * M / (r * r)), d = (r - Math.sqrt(Math.max(0, r * r - 4 * M / k))) / 2, o = M / (r - d);
    const s = h => { const p = Math.min(h, r - h), g = Math.max(0, Math.min(1, p / d)), v = p < d ? o * d * g * g / 2 : o * (p - d / 2); return A + (h > r / 2 ? M - v : v); };
    const t = x => { if (x <= A) return 0; if (x >= L) return r; let lo = 0, hi = r; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; s(m) < x ? lo = m : hi = m; } return (lo + hi) / 2; };
    return { L, r, s, t, A, off };
  }

  // 北捷在表定發車前保留完整關門時段；沒有發車秒的即時車等實際移動再放行。
  function metroFollow(w, rec, f, m0) {
    const core = w.core90, line = core.line, st = line.stations, N = st.length;
    // 地圖追時、月台停留要保留播報。手動跳轉與大幅重定位仍用 core.t 標記跳播。
    const sync = value => {
      if (value === core.t) return;
      if (core.sync21) core.sync21(value);
      else core.t = value;
    };
    const TM = () => w.tm90 || { st: -4, hold: 4 };
    const C = []; for (let i = 0; i < N - 1; i++) C.push(clockOf(w, line, i));
    const dwellOf = leg => (w.line90 && w.line90.dwell ? w.line90.dwell(leg) : TM().hold - TM().st);
    const switchT = leg => C[leg].r + dwellOf(leg) + TM().st; // core.t 到這裡試乘引擎就換下一段（與 live94 同一個觸發點）
    rec.drift = []; rec.hard = 0; rec.terminal = null;
    let m = m0, mAt = performance.now(), lastSec = -1, badSince = 0, fading = false, holdT = null, pending = null;
    // 地圖的位置 → 試乘的目標（段、段內時間、絕對里程）
    const target = m => {
      if (m.atStation) { const j = m.frac > 0.5 ? m.k + 1 : m.k; return { station: j, S: st[j].s + C[Math.min(j, N - 2)].off(j) }; }
      const c = C[m.k], x = c.A + m.frac * (c.L - c.A);
      return { leg: m.k, t: c.t(x), S: st[m.k].s + x };
    };
    const rideNow = () => { const leg = core.leg, c = C[leg], t = core.t; return { leg, t, S: st[leg].s + c.s(Math.max(0, Math.min(c.r, t))) }; };
    function lagSec(g, rn) {
      if (g.station != null) {
        const j = g.station;
        if (rn.leg === j - 1) return rn.t >= C[j - 1].r ? 0 : rn.t - C[j - 1].r;
        if (rn.leg === j) return rn.t <= 0 ? 0 : rn.t;
        return rn.leg < j - 1 ? -1e3 : 1e3;
      }
      if (rn.leg === g.leg) return (rn.t < 0 && g.t <= 0.5) ? 0 : rn.t - g.t;
      if (rn.leg === g.leg - 1) return -(Math.max(0, C[rn.leg].r - rn.t) + (g.t - TM().st)); // 試乘落後一段：還要跑完上一段＋本段發車到目標
      if (rn.leg === g.leg + 1) return (C[g.leg].r - g.t) + (rn.t - TM().st);               // 試乘超前一段
      return rn.leg < g.leg ? -1e3 : 1e3;
    }
    // 行程按表定終點秒暫停時，車包最後一幀可能還在煞車。只收齊末站最後兩秒的減速尾端。
    rec.finishMetro = () => {
      const c = C[core.leg];
      if (!core.changing && core.leg + 1 === m.termIdx && core.t >= c.r - 2 && core.t < c.r) sync(c.r);
    };
    const platformTime = () => m.secondsLeft != null ? Math.max(TM().st, -m.secondsLeft) : TM().st - 0.5;
    function snap(g) {
      const leg = g.station != null ? Math.min(g.station, N - 2) : g.leg;
      const t = g.station != null ? (g.station > N - 2 ? C[N - 2].r + 0.5 : platformTime()) : g.t;
      holdT = null;
      if (leg === core.leg) { core.t = t; return Promise.resolve('same'); }
      if (leg === core.leg + 1 && w.prep90) {
        const from = core.leg; pending = { leg, t };
        return w.prep90(leg).then(() => new Promise(ok => {
          if (core.leg === from && !core.changing) core.t = switchT(from) + 0.05;
          const k = () => { if (!rec.live && !rec.warmOk) return ok('gone'); if (core.leg === leg && !core.changing) { core.t = pending.t; pending = null; ok('next'); } else w.requestAnimationFrame(k); };
          w.requestAnimationFrame(k);
        })).catch(() => { pending = null; try { w.ride.jump90(leg, t); } catch (e) { core.t = t; } return 'jump'; });
      }
      rec.jumps = (rec.jumps || 0) + 1;
      try { w.ride.jump90(leg, t); } catch (e) { core.t = t; }
      return Promise.resolve('jump');
    }
    rec.seekTo = async () => {
      await rec.waitFor(() => !pending && !fading);
      f=rec.hit;
      const x=map2ride(f,rec.mapSec());
      if (!x || x.dir!==m0.dir) throw Error('找不到指定站間');
      m=x; mAt=performance.now();
      badSince=0; holdT=null;
      const g=target(m);
      const leg=g.station==null?g.leg:Math.min(g.station,(m.termIdx??N-1)-1);
      const t=g.station==null?g.t:g.station===leg?platformTime():C[leg].r+.5;
      await rec.jump(leg,t);
      retitle();
    };
    rec.snap0 = {before:Math.round(rideNow().S-target(m).S)};
    rec.snapDone = (rec.same ? Promise.resolve('same') : rec.paused ? rec.seekTo() : snap(target(m))).then(how => {
      rec.snap0.how = how || 'paused';
      rec.snap0.after = Math.round(rideNow().S-target(m).S);
    });
    const poll = setInterval(() => { if (!rec.live) return clearInterval(poll); if (rec.seeking || rec.paused) return; const x = map2ride(f, rec.mapSec()); if (x) { m = x; mAt = performance.now(); } else if (!rec.terminal) rec.terminal = 'lost'; }, 100);
    let last = performance.now();
    const frame = () => {
      if (!rec.live) return;
      const now = performance.now(); // 用地圖這一頁的時鐘（試乘框 rAF 的時間戳是另一個起點）
      w.requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (rec.seeking || rec.paused || core.changing || !w.ride || !w.ride.state || fading || pending) return;
      // 地圖這班車到終點（區間車的終點或最後一站）：試乘到站就停住，不再往前開
      const endIdx = m.termIdx != null ? m.termIdx : N - 1;
      const g = target(m), rn = rideNow();
      const e = lagSec(g, rn), dM = rn.S - g.S;
      let mode = 'run', rate = 0;
      if (w.RideSeat?.leaving) rec.easy = now + 6e4; // 剛從月台接著開：車等下一站間備好才走，晚的那幾秒慢慢追，不跳過去
      if (rn.leg >= endIdx - 1 && rn.t >= C[rn.leg].r) { mode = 'end'; sync(Math.min(core.t, switchT(rn.leg) - 0.3)); }
      else if ((Math.abs(e) > SYNC.hardSec || Math.abs(dM) > SYNC.hardM) && !(rec.easy > now)) {
        mode = 'far'; if (!badSince) badSince = now;
        if (now - badSince > SYNC.hardHoldMs) { badSince = 0; hardSync(); }
      } else {
        badSince = 0;
        if (g.station != null) {
          // 車包換段後先關門才起步。按本班當下的秒數放行，暫停、切倍率與跨午夜都不吃掉關門時間。
          const left = m.secondsLeft == null ? Infinity : daySec(m.nextSec - rec.mapSec(now) + 43200) - 43200;
          const closing = g.station < endIdx && left <= -TM().st;
          if (rn.leg === g.station - 1 && rn.t >= C[rn.leg].r) {
            mode = closing ? 'depart' : 'hold';
            if (closing && rn.t >= C[rn.leg].r + 5) sync(switchT(rn.leg));
            else sync(Math.min(core.t, switchT(rn.leg) - 1));
          } else if (rn.leg === g.station && rn.t <= 0) {
            if (closing) { mode = 'depart'; holdT = null; }
            else { mode = 'hold'; holdT ??= platformTime(); sync(Math.min(core.t, holdT)); }
          } else if (rn.leg === g.station - 1) { mode = 'catch'; rate = Math.max(-SYNC.maxRate, Math.min(SYNC.maxRate, -e / SYNC.tau)); }
        } else {
          holdT = null;
          // 地圖已開車、試乘還在上一站停靠：讓試乘引擎自己換段發車（不跳）
          if (rn.leg === g.leg - 1 && rn.t >= C[rn.leg].r) { mode = 'depart';
            // 地圖已經發車時，讓剛停妥的車先完成開門和站名播報，保留關門段的時間。
            if (rn.t >= C[rn.leg].r + 5 && core.t < switchT(rn.leg)) core.t = switchT(rn.leg);
          }
          else if (rn.t > 0 && rn.t < C[rn.leg].r) { mode = 'trim'; rate = Math.max(-SYNC.maxRate, Math.min(SYNC.maxRate, -e / SYNC.tau)); }
        }
        if (g.station != null && rn.leg === g.station && rn.t > 0 && rn.t < C[rn.leg].r) { mode = 'trim'; rate = -SYNC.maxRate; } // 試乘先開走了：放慢等地圖
        if (rate) sync(core.t + rate * dt * rec.rate); // 速度修正：試乘這一格多走（或少走）rate 倍的時間
      }
      const sec = Math.floor((now - rec.real0x) / 1000);
      if (sec !== lastSec) { lastSec = sec;
        rec.drift.push({ t: sec, mapLeg: g.leg ?? null, mapSt: g.station ?? null, frac: +m.frac.toFixed(3), rideLeg: rn.leg, rideT: +rn.t.toFixed(1), dM: Math.round(dM), eS: +e.toFixed(2), rate: +rate.toFixed(3), mode, age: Math.round(now - mAt) });
        if (rec.drift.length > 900) rec.drift.shift();
        retitle();
      }
    };
    rec.real0x = performance.now();
    async function hardSync() {
      rec.hard++;
      const g0 = target(m), leg0 = g0.station != null ? Math.min(g0.station, N - 2) : g0.leg;
      if (leg0 === core.leg || leg0 === core.leg + 1) { fading = true; rec.soft = (rec.soft || 0) + 1; try { await snap(g0); } catch (e) {} fading = false; return; } // EN3：不淡出
      fading = true;
      const o = document.getElementById('en1Ride'); o && o.classList.remove('show');
      await new Promise(r => setTimeout(r, 650));
      if (!rec.live) return;
      if (!rec.seeking) try { await snap(target(m)); } catch (e) {}
      await new Promise(r => setTimeout(r, 400));
      o && rec.live && o.classList.add('show'); fading = false;
    }
    // 試乘頁的標題寫地圖那班車的終點（區間車不寫成整條線的終點）
    const retitle = () => {
      try { if (w.RideBoards) w.RideBoards.dest = m.term; // 車廂裡的到站顯示器也寫同一個終點
        const d = w.document, el = d.getElementById('l90title'); if (!el) return;
        const want = `${line.line} 往 ${m.term || st.at(-1).name}`; if (el.textContent !== want) el.textContent = want; } catch (e) {}
    };
    w.requestAnimationFrame(frame);
  }

  function target() {
    if (typeof state === 'undefined' || !state.ready) return null;
    const tr = state.followTrain;
    if (tr) return systems?.handles(tr) ? systems.scheduled(tr, {clockOf, SYNC}) : null;
    return state.freqFollow ? metroTarget(state.freqFollow) : null;
  }
  // 車廂裡的乘客照官方逐車擁擠度坐。只認正在搭的這一班，對不到就回 null，不拿別班頂替。
  window.rideCrowd78 = line => {
    const f = state.freqFollow, m = f && map2ride(f, state.simSec);
    if (!m || line !== [m.sys || 'mrt', m.id, m.dir].join('-') || Math.abs(state.simSec - nowSecOfDay()) > 120) return null;
    if (m.sys === 'tymc') { // 桃捷分五級，官網的 4、5 同色；沒有車號，用班次認
      const cars = f.tr && tymcCrowdCars(f.ln, f.tr);
      return cars && { line, no: freqTripKey(f.ln, f.tr), at: state.tymcCrowd.sourceAt * 1000, cars: cars.map(v => Math.min(4, v)) };
    }
    const cars = !m.sys && m.no && freqCrowdCars();
    return cars ? { line, no: String(m.no), at: state.trtcOfficialBoard.receivedAt, cars } : null;
  };
  const rideState = { backAt:null };
  const css = document.createElement('style');
  css.textContent = `
  .en1-board{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:44px;margin-top:8px;border-radius:var(--r-pill,999px);
    border:2px solid var(--red,#D23C2A);background:var(--red,#D23C2A);color:var(--paper,#FFFDF6);font:inherit;font-weight:800;font-size:calc(14px * var(--uis,1));cursor:pointer;letter-spacing:.04em}
  .en1-board:hover{filter:brightness(1.06)}.en1-board[hidden]{display:none!important}
  .en1-board svg{width:16px;height:16px;flex:none}
  .en1-row{display:flex;gap:6px;margin-top:8px}.en1-row .en1-board{flex:1;margin-top:0;min-width:0}
  .en1-drive{display:flex;align-items:center;justify-content:center;flex:none;min-height:44px;box-sizing:border-box;padding:0 12px;border-radius:var(--r-pill,999px);
    border:2px solid var(--red,#D23C2A);color:var(--red,#D23C2A);background:none;font-weight:800;font-size:calc(14px * var(--uis,1));text-decoration:none;letter-spacing:.04em}
  .en1-board[hidden]+.en1-drive,.follow-panel.fp-min .en1-row{display:none}
  @media (max-width:768px){.en1-row .en1-board svg{display:none}.en1-row>*{letter-spacing:0;white-space:nowrap}.en1-drive{padding:0 10px}}
  .follow-panel.fp-min .en1-board{display:none!important}
  #en1Ride{position:fixed;inset:0;z-index:2147480000;pointer-events:none}
  #en1Ride.on{pointer-events:auto}
  #en1Ride:not(.on):not(.off):not(.pre):not(.host){visibility:hidden;transform:translateX(-110%)}
  #en1Ride .shade{position:absolute;inset:0;background:#0d1b28;opacity:0}
  #en1Ride.dim .shade{opacity:1}
  #en1Ride iframe{position:absolute;inset:0;width:100%;height:100%;border:0;opacity:0;pointer-events:none;background:#0d1b28;
    clip-path:inset(var(--en1-box,0px 0px 0px 0px round 0px));transition:opacity .36s ease,clip-path .36s cubic-bezier(.3,0,.2,1)}
  #en1Ride.show iframe{opacity:1;pointer-events:auto;clip-path:inset(0px 0px 0px 0px round 0px)}
  #en1Ride.host iframe{opacity:1;clip-path:none;transition:none}#en1Ride.host iframe.cut{opacity:0}#en1Ride.host .shade{opacity:1}
  #en1Ride.off iframe{transition-duration:.28s}
  #en1Ride iframe.next{opacity:0!important;pointer-events:none!important}
  #en1Ride.at-once iframe{transition:none}
  #en1Ride.carry iframe{background:transparent}#en1Ride.carry .shade{opacity:0!important}#en1Ride.carry #en1Pill,#en1Ride.hush #en1Pill{display:none}
  #en1Ride .veil{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:min(320px,86vw);padding:16px 22px;border-radius:10px;border:1.5px solid var(--line,#C9B98F);
    background:var(--paper,#FFFDF6);color:var(--ink,#3A3226);box-shadow:0 2px 0 var(--line,#C9B98F),0 4px 12px rgba(20,29,49,.28);text-align:center;opacity:0;transition:opacity .3s;pointer-events:none}
  #en1Ride.relocating .veil{opacity:1;pointer-events:auto}
  #en1Ride.relocating .veil{z-index:4;transition-duration:.15s}
  #en1Ride.relocating iframe{opacity:0;pointer-events:none;transition-duration:.18s}
  #en1Ride.relocating .shade{opacity:1;transition:none}
  @media(prefers-reduced-motion:reduce){#en1Ride iframe{transition:opacity .2s linear}#en1Ride .veil{transition:none}}
  #en1Ride .veil .lbl{font-size:12px;letter-spacing:.2em;color:var(--muted,#6B5F4A);font-weight:700}
  #en1Ride .veil b{display:block;font-size:19px;margin:4px 0 8px}
  #en1Ride .veil .bar{height:4px;border-radius:4px;background:var(--line,#C9B98F);overflow:hidden}
  #en1Ride .veil .bar i{display:block;height:100%;width:30%;background:var(--red,#D23C2A);animation:en1bar 1.1s ease-in-out infinite}
  @keyframes en1bar{0%{transform:translateX(-100%)}100%{transform:translateX(340%)}}
  #en1Pill{position:absolute;left:var(--en1-x,50%);top:max(var(--en1-y,14px),calc(env(safe-area-inset-top,0px) + 8px));transform:translateX(-50%);display:flex;align-items:center;gap:10px;width:max-content;max-width:min(440px,calc(100vw - 24px));
    box-sizing:border-box;padding:4px 5px 4px 16px;border-radius:10px;border:1px solid var(--line,#C9B98F);background:var(--paper,#FFFDF6);color:var(--ink,#3A3226);
    box-shadow:0 2px 0 var(--line,#C9B98F),0 4px 12px rgba(20,29,49,.2);font:700 14px/1.3 var(--font,"PingFang TC",sans-serif);opacity:0;visibility:hidden;transition:opacity .2s,visibility .2s}
  #en1Ride.on:not(.show):not(.relocating) #en1Pill{opacity:1;visibility:visible;pointer-events:auto}
  #en1Pill i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--red,#D23C2A);animation:en1dot 1s ease-in-out infinite alternate}
  @keyframes en1dot{to{opacity:.25}}
  #en1Pill small{display:block;margin-top:1px;color:var(--muted,#6B5F4A);font-weight:500;font-size:11px;letter-spacing:0}
  #en1Pill button{flex:none;min-height:44px;padding:0 16px;border:0;border-left:1px solid var(--line,#C9B98F);background:transparent;color:var(--red,#D23C2A);font:inherit;cursor:pointer}
  body.en1-covered .eq i,body.en1-covered .badge :is(.live,.mlive)::before{animation-play-state:paused}
  body.en1-fly #overlay,body.en1-fly .maplibregl-control-container,body:is(.en1-fly,.en1-wait) :is(#viewDock,#tabbar,#mapActions>*),
  body:is(.en1-fly,.en1-wait) .stage>:not(#map):not(#overlay):not(#skyTint):not(#veil):not(#toasts):not(#mapActions){opacity:0!important;pointer-events:none!important;transition:opacity .25s!important}
  #en1Ride #rxTools{transition:opacity .3s,visibility .3s}#en1Ride:not(.show) #rxTools{opacity:0}
  @media(prefers-reduced-motion:reduce){#en1Pill i{animation:none}}
  #en1Back{position:absolute;left:50%;top:10px;min-height:44px;padding:0 16px 0 12px;border-radius:999px;
    border:2px solid var(--paper,#FFFDF6);background:rgba(13,27,40,.82);color:#fff;font:700 15px/1 system-ui,"PingFang TC",sans-serif;display:flex;align-items:center;gap:6px;cursor:pointer;opacity:0;transition:opacity .3s}
  #en1Ride.show #en1Back{opacity:1}#en1Ride:not(.show) #en1Back{pointer-events:none}
  #rideNote{display:block;margin-top:10px}
  #en1Ride .veil button{margin-top:10px;min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--line,#C9B98F);background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}
  `;
  document.head.appendChild(css);

  const warning = '模擬畫面，載入沿線風景會使用行動數據。';
  const failure = '暫時無法載入列車視角，請稍後再試。';
  const locating = '正在更新列車位置';
  const L10N = { en: { [locating]:'Updating train position', '請先結束地圖上的乘車紀錄。':'Finish recording your ride first.', [warning]:'Simulated view. Loading scenery uses data.', [failure]:'Train view could not load. Please try again later.', '列車視角': 'Train view', '列車視角：換成這班車的車窗視角': 'Train view: switch to the window view of this train', '開車：自己駕駛這班車': 'Drive: take the controls of this train', '回地圖': 'Back to map', '正在進入列車視角': 'Opening train view', '取消': 'Cancel' },
    ja: { [locating]:'列車の位置を更新中', '請先結束地圖上的乘車紀錄。':'乗車記録を先に終了してください。', [warning]:'風景はイメージです。読み込みには通信量がかかります。', [failure]:'列車視点を読み込めません。しばらくしてからもう一度お試しください。', '列車視角': '列車視点', '列車視角：換成這班車的車窗視角': '列車視点：この列車の車窓に切り替え', '開車：自己駕駛這班車': '運転：この列車を自分で運転', '回地圖': '地図に戻る', '正在進入列車視角': '列車視点を準備中', '取消': 'キャンセル' },
    ko: { [locating]:'열차 위치 업데이트 중', '請先結束地圖上的乘車紀錄。':'탑승 기록을 먼저 종료하세요.', [warning]:'시뮬레이션 화면입니다. 풍경을 불러올 때 데이터가 사용됩니다.', [failure]:'열차 시점을 불러올 수 없습니다. 잠시 후 다시 시도하세요.', '列車視角': '열차 시점', '列車視角：換成這班車的車窗視角': '열차 시점: 이 열차의 창밖 풍경으로 전환', '開車：自己駕駛這班車': '운전: 이 열차를 직접 운전', '回地圖': '지도로 돌아가기', '正在進入列車視角': '열차 시점 여는 중', '取消': '취소' } };
  const T = s => { try { const lg = typeof I18N_LANG !== 'undefined' ? I18N_LANG : 'zh-TW'; if (lg === 'zh-TW') return s; const m = typeof I18N_MESSAGES !== 'undefined' && I18N_MESSAGES[lg] && I18N_MESSAGES[lg][s]; return typeof m === 'string' ? m : (L10N[lg] && L10N[lg][s]) || (lg === 'ko' && L10N.en[s]) || s; } catch (e) { return s; } };
  // 搭乘時會隱藏選線視窗，錄音與圖資出處另列在地圖既有的資料來源清單。
  const landscape = document.getElementById('landscapeDataCredit');
  if (landscape) {
    const item = document.createElement('li');
    const label = document.createElement('span'), credit = document.createElement('a');
    const links = { en:'Recordings, data and licenses', ja:'録音・データの出典とライセンス', ko:'녹음 및 자료 출처와 라이선스' };
    label.className = 'd';
    credit.href = './ride/credits.txt';
    credit.target = '_blank';
    credit.rel = 'noopener noreferrer';
    const translate = () => {
      label.textContent = T('列車視角');
      credit.textContent = links[I18N_LANG] || '錄音、圖資來源與授權';
    };
    translate();
    item.append(label, credit);
    landscape.after(item);
    new MutationObserver(translate).observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });
  }
  const ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h10a1.5 1.5 0 0 1 1.5 1.5v6.5A2.5 2.5 0 0 1 12 13H4a2.5 2.5 0 0 1-2.5-2.5V4A1.5 1.5 0 0 1 3 2.5Zm.5 2v3.5h9V4.5Zm1 6.2a.9.9 0 1 0 0 .01Zm7 0a.9.9 0 1 0 0 .01ZM4 14.5l1.2-1.5M12 14.5l-1.2-1.5" fill="currentColor" stroke="currentColor" stroke-width=".8"/></svg>';
  function mkBtn(id) {
    const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'en1-board'; b.hidden = true;
    b.innerHTML = ICON + '<span></span>'; relabel(b);
    const stop = e => e.stopPropagation();
    b.addEventListener('pointerdown', stop); b.addEventListener('touchstart', stop, { passive: true });
    b.addEventListener('click', async e => { e.stopPropagation(); e.preventDefault(); unlockAudio(); if (closing) await closing; const t = target(); if (t) board(t, 'button'); });
    return b;
  }
  function relabel(b) { const sp = b.querySelector('span'), w = T('列車視角'), a = T('列車視角：換成這班車的車窗視角'); if (sp.textContent !== w) sp.textContent = w; if (b.getAttribute('aria-label') !== a) b.setAttribute('aria-label', a); driveText(b); }
  function driveText(b) {
    const d = b.nextElementSibling; if (!d?.matches('.en1-drive')) return;
    const go = ({ en:'Drive', ja:'運転する', ko:'직접 운전' })[document.documentElement.lang] || '開車', say = T('開車：自己駕駛這班車'); if (d.textContent !== go) d.textContent = go; if (d.getAttribute('aria-label') !== say) d.setAttribute('aria-label', say); }

  // 地圖此刻把這班車畫在哪、多快、是不是停在站上。捷運與輕軌沒有現成的車速，留最近幾秒的位置（placeButtons 每 0.25 秒記一次），用差值算
  const trail = { key:null, at:[] };
  function metroPos() { const i = info(state.freqFollow, state.simSec), p = i?.pos, lat = p?.lat ?? i?.lat, lon = p?.lon ?? i?.lon; return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null; }
  function track(t) {
    const p = metroPos(), s = state.simSec, last = trail.at.at(-1);
    if (!p || trail.key !== t.key || (last && s < last.s)) { trail.key = t.key; trail.at = []; }
    if (!p || last?.s === s) return;
    trail.at.push({ ...p, s });
    while (trail.at.length > 2 && trail.at[0].s < s - 3) trail.at.shift();
  }
  function placed(t) {
    try {
      const tr = state.followTrain;
      if (tr) { const p = trainPos(tr, state.simSec); return p && { lat:p.lat, lon:p.lon, halt:p.dwell ?? !!followDwellOf(tr, followDisplaySec(tr)), kmh:followSpeedKmh(tr) }; }
      track(t);
      const p = metroPos(), was = trail.at[0], now = trail.at.at(-1), kmh = was && now.s > was.s ? haversineKm(was, now) / (now.s - was.s) * 3600 : null;
      return p && { ...p, kmh, halt:!!t.m.atStation && !(kmh > 3) };
    } catch (e) { return null; }
  }

  // 聖誕老人雪橇、山海號、平原號不在官方班表裡，開車頁查不到：把這一趟的停站表一起交過去（drive/core/special.js），回傳它是哪一款車
  const LOOPS = { 8888:'shanhai', 8889:'pingyuan' };
  function handTrip(tr) {
    const vehicleId = tr?.xmasSleigh ? 'xmas-sleigh' : tr?.sys === 'tra_sched' && LOOPS[tr.train];
    if (!vehicleId) return null;
    const stops = (tr.loop ? window.S21Loop.trip(tr) : tr)?.stops.map(({ name, arrSec, depSec, stop }) => ({ name, arrSec, depSec, stop }));
    try { sessionStorage.setItem('railisland.drive.special', JSON.stringify({ vehicleId, sys:tr.sys, stops })); } catch (e) {}
    return vehicleId;
  }
  // 「開車」：到開車頁接手這班車要帶的網址參數，路線、站序與車次沿用列車視角算好的
  function driveQuery() {
    const t = target(); if (!t) return null;
    const ride = new URL(t.url, location.href).searchParams, no = ride.get('train90');
    const sec = ride.get('time90')?.split(':').reduce((a, b) => a * 60 + +b, 0) ?? state.simSec;   // 誤點的車，班表走到的時刻跟現在不同
    const q = new URLSearchParams({ line: ride.get('line'), stop: ride.get('stop'), sec: Math.round(sec) });
    if (ride.has('tainan')) q.set('tainan', ride.get('tainan'));
    const special = handTrip(state.followTrain);
    if (special) { q.set('special', special); q.set('car', special); } else if (/^\d+$/.test(no)) q.set('no', no);
    const p = placed(t), f = t.m.frac ?? t.m.t / t.m.run;
    if (p) {                                               // 開車頁從地圖此刻畫的這個位置、這個速度接著開
      q.set('from', 'map'); q.set('at', p.lon.toFixed(6) + ',' + p.lat.toFixed(6));
      if (Number.isFinite(f)) q.set('f', Math.max(0, Math.min(1, f)).toFixed(4));
      if (p.halt) q.set('halt', 1); else if (p.kmh != null) q.set('kmh', Math.round(p.kmh));
      const late = state.followTrain?.sys === 'tra_sched' && typeof liveDelaySec === 'function' ? liveDelaySec(state.followTrain) : 0;   // 台鐵誤點中的車：晚幾秒一起帶過去
      if (late >= 60) q.set('late', Math.round(late));
    }
    return q;
  }
  function driveLink() {
    const a = document.createElement('a'); a.className = 'en1-drive'; a.href = './drive/';
    const stop = e => e.stopPropagation();
    a.addEventListener('pointerdown', stop); a.addEventListener('touchstart', stop, { passive: true });
    a.addEventListener('click', e => {
      e.stopPropagation();
      if (loadRiding()) { e.preventDefault(); showToast(T('請先結束地圖上的乘車紀錄。')); return; }   // 開車會離開這一頁，跟列車視角裡的「開車」同一個規則
      const q = driveQuery();
      if (q) a.href = './drive/?' + q;
      try { sessionStorage.setItem('railisland.drive.map', location.href); } catch (e) {}   // 開完「回地圖」回到這班車
    });
    return a;
  }
  function boardRow(id, card, after) {
    const row = document.createElement('div'), b = mkBtn(id); row.className = 'en1-row';
    row.append(b, driveLink());
    if (after) after.after(row); else card.appendChild(row);
    return b;
  }

  const base = document.currentScript?.src || location.href;
  let flightAsked = false;
  function needFlight() {
    if (flightAsked) return;
    flightAsked = true;
    const s = document.createElement('script'); s.src = new URL('./flight.js', base).href; s.fetchPriority = 'high'; // 不排在圖磚後面
    document.head.append(s);
  }
  let btnC, btnF, btnS;
  function sleighButton(fp) {
    const card=fp.querySelector('[data-sleigh-card]');
    if (!card) return;
    if (!btnS?.isConnected) {
      btnS=boardRow('sleighRide',card,card.querySelector('[data-sl-sub]'));
      btnS.querySelector('svg').remove();
    }
    const text = ({en:'Santa’s view', ja:'サンタの視点', ko:'산타 시점'})[document.documentElement.lang] || '聖誕老人視角';
    if (btnS.getAttribute('aria-label')!==text) {
      btnS.querySelector('span').textContent = text;
      btnS.setAttribute('aria-label',text);
    }
    driveText(btnS);
    const hide = riding || !window.S21Rail.map(state.followTrain);
    if (btnS.hidden !== hide) btnS.hidden=hide;
  }
  function placeButtons() {
    if (typeof state === 'undefined' || !state.ready) return;
    needFlight();
    const fp = document.getElementById('followPanel');
    if (fp && !fp.hidden && state.followTrain && systems?.handles(state.followTrain)) {
      if (state.followTrain.xmasSleigh) {
        if (btnF && !btnF.hidden) btnF.hidden=true;
        sleighButton(fp);
        return;
      }
      if (!btnF?.isConnected) {
        btnF = boardRow('en1BoardF', fp, document.getElementById('fpInc') || fp.querySelector('.fp-next'));
      }
      const hide = riding || !(state.followTrain.sys === 'thsr_sched' ? window.S21HSR : window.S21Rail).map(state.followTrain);
      if (btnF.hidden !== hide) btnF.hidden = hide;
      relabel(btnF);
    } else if (btnF && !btnF.hidden) btnF.hidden = true;
    const fc = document.getElementById('freqCard');
    if (!fc || fc.hidden || !state.ready) return;
    if (state.followTrain || !state.freqFollow) { if (btnC) btnC.hidden = true; return; }
    if (!btnC?.isConnected) {
      btnC = boardRow('en1BoardC', fc, document.getElementById('fcInc') || fc.querySelector('.fc-next'));
    }
    const t = !riding && target();
    btnC.hidden = !t;
    if (t) track(t);
    relabel(btnC);
  }
  setInterval(placeButtons, 250);

  // ── 地圖暫停：坐車時主地圖 tick 直接 return（比照車庫打開時的做法），回地圖再 armTick
  let riding = false, blending = false; // 溶接那一下兩層都看得到，地圖不能先停
  const origTick = window.tick;
  // 等車窗載入的時候，地圖每畫一格都在跟載入搶主執行緒與顯示卡。本來就畫不順的裝置，鏡頭落地後改成隔幾秒才畫一格，
  // 蓋著的車窗自己也少畫，先把車窗載完；對好位時補一格，溶接完才交還。畫得順的裝置照常畫。
  const lull = { on:false, slow:0, last:0, at:0, go:null,
    begin() { lull.on = true; lull.at = 0; window.RideQuality?.rest(250); },
    end() { const { go } = lull; if (lull.on) window.RideQuality?.rest(0); lull.on = false; lull.go = null; return go; } };
  window.tick = function (now) {
    if (riding && !blending) return;
    if (!lull.on) {
      lull.slow += ((now - lull.last > 45) - lull.slow) * .1; // 最近十來格有多少格慢過 45 毫秒
      if (cur && !riding && !cur.warm && !cur.tSeat && lull.slow > .5 && performance.now() - cur.t0 > FLY_MS) lull.begin();
    }
    lull.last = now;
    if (!lull.on) return origTick(now);
    if (now - lull.at < 3000) { armTick(); return; }
    lull.at = now; lull.go?.();
    origTick(now); cur?.flight?.step();
    lull.go = window.RideFlight?.still(); // 這一格已經排進去了，之後圖磚載到也先不畫
  };

  let ov = null, ifr = null, cur = null;
  //   所以在地圖頁的真實點擊裡先建一個 AudioContext 並 resume，試乘框裡 new AudioContext() 一律拿到這一個（已解鎖），
  //   試乘頁接到喇叭的節點實際接到這一趟的 bus；回地圖時 bus 斷開＋暫停，聲音立刻停。
  const AC = window.AudioContext || window.webkitAudioContext;
  let actx = null, realDest = null, sink = null, idleT = 0;
  // 故事沿用地圖上的朗讀偏好，進站提示音與播報跟它同步。音樂沿用播放器的淡入、壓低與儲存。
  const trainVolumeKey = 'trainmap-ride-train-volume';
  const arrivalVolumeKey = 'trainmap-ride-announcement-volume';
  const deviceVolume = document.body.classList.contains('music-volume-unavailable');
  const TOP = { train: 2 }; // 車廂環境音可以調到兩倍，其他最多原本的大小
  function readLevel(key, top = 1) {
    try {
      const raw = localStorage.getItem(key);
      if (/^[0-9]{1,3}$/.test(raw) && raw <= top * 100) return Number(raw) / 100;
    } catch {}
    return 1;
  }
  let trainVolume = readLevel(trainVolumeKey, TOP.train), arrivalVolume = readLevel(arrivalVolumeKey);
  function mixLevel(key) {
    if (key === 'train') return trainVolume;
    if (key === 'voice' && deviceVolume) return arrivalVolume;
    if (key === 'voice') return window.RailStoriesUI?.ride?.settings().volume ?? 1;
    if (key === 'music') return Number(document.getElementById('musicVol')?.value ?? 50) / 100;
  }
  function syncRideSound(f, immediate = false) {
    if (!f?.__bus) return;
    for (const [key, node] of [['voice', f.__voice], ['train', f.__train]]) {
      const gain = node.gain, value = mixLevel(key);
      if (!immediate && node.mixLevel === value) continue;
      node.mixLevel = value;
      const now = actx.currentTime;
      const from = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(immediate ? value : from, now);
      if (!immediate) gain.linearRampToValueAtTime(value, now + 0.018);
    }
    hear(f);
  }
  function notifyMix() {
    syncRideSound(ifr);
    window.dispatchEvent(new CustomEvent('ride-mix-change'));
  }
  window.RideMix = {
    get: mixLevel,
    top: key => TOP[key] || 1,
    set(key, level) {
      if (!Number.isFinite(level)) return;
      const pct = Math.round(Math.max(0, Math.min(TOP[key] || 1, level)) * 100);
      if (key === 'voice' && deviceVolume) {
        arrivalVolume = pct / 100;
        try { localStorage.setItem(arrivalVolumeKey, String(pct)); } catch {}
        notifyMix();
      } else if (key === 'voice') {
        window.RailStoriesUI?.ride?.setVolume(pct / 100);
      } else if (key === 'music') {
        const music = document.getElementById('musicVol');
        if (!music || music.disabled) return;
        music.value = String(pct);
        music.dispatchEvent(new Event('input', {bubbles:true}));
      } else if (key === 'train') {
        trainVolume = pct / 100;
        try { localStorage.setItem(trainVolumeKey, String(pct)); } catch {}
        notifyMix();
      }
    }
  };
  window.addEventListener('rail-story-volume', notifyMix);
  document.getElementById('musicVol')?.addEventListener('input', notifyMix);

  let running = () => actx.state === 'running';
  function makeAudio() {
    if (actx || !AC) return;
    actx = new AC(); realDest = actx.destination;
    sink = actx.createGain(); // 沒在坐車時試乘頁新接的聲音都接到這個沒接喇叭的節點
    Object.defineProperty(actx, 'destination', { configurable: true, get: () => { const f = ifr || pre?.f || warm?.f; return f?.__pack || f?.__train || sink; } });
    actx.close = () => Promise.resolve(); // 試乘頁的探測會 close；共用的這個不能被關
    // 預載時還沒有點擊，喇叭一定沒放行。先讓車窗以為可以出聲，它才會照「預設有聲」把聲音接好，按下入口那一刻才真的響。
    let proto = AC.prototype, real = null;
    while (proto && !(real = Object.getOwnPropertyDescriptor(proto, 'state'))) proto = Object.getPrototypeOf(proto);
    if (!real) return;
    running = () => real.get.call(actx) === 'running';
    Object.defineProperty(actx, 'state', { configurable: true, get: () => cur ? real.get.call(actx) : 'running' });
  }
  function unlockAudio(e) {
    if (!AC || (e && !e.isTrusted)) return;
    try {
      makeAudio();
      if (!running()) actx.resume().catch(() => {});
      clearTimeout(idleT); idleT = setTimeout(() => { if (!cur && running()) actx.suspend().catch(() => {}); }, 4000);
    } catch (err) {}
  }
  const CAP = Float32Array.from({ length: 2001 }, (_, i) => { const x = (i - 1000) / 500, y = Math.abs(x); return y <= .8 ? x : Math.sign(x) * (.8 + .18 * Math.tanh((y - .8) / .18)); });
  // 車窗頁的音訊處理節點算外層的，音訊暫停期間才不會留著整個車窗頁。訊息埠也由外層先拿一次、留在節點上：
  // 沒人留著的話瀏覽器會先丟掉，下一則訊息進來再重建，就變成車窗頁的
  const Worklet = window.AudioWorkletNode && class extends AudioWorkletNode { constructor(...a) { super(...a); this.held = this.port; } };
  function shareAudio(f) {
    let w; try { w = f.contentWindow; } catch (e) { return; }
    if (!actx || !w || w.__en3audio) return; w.__en3audio = 1;
    if (!f.__bus) {
      f.__bus = actx.createGain();
      f.__busOn = false;
      f.__voice = actx.createGain();
      f.__train = actx.createGain();
      f.__voice.connect(f.__bus);
      // 放大後太高的峰值在這裡壓圓，才不會破音。八成以下原樣通過；曲線只收 -1～1，所以先除以 2
      const half = new GainNode(actx, { gain: .5 }); f.__cap = new WaveShaperNode(actx, { curve: CAP });
      f.__train.connect(half); half.connect(f.__cap); f.__cap.connect(f.__bus);
      // 車包自己的聲音獨立一路，真車聲音接手後才關得掉。雪橇沒有車門與馬達，這一路不接喇叭，只留 rail-sound.js 的鈴聲
      f.__pack = actx.createGain();
      if (!/xmas-sleigh/.test(f.src)) f.__pack.connect(f.__train);
      syncRideSound(f, true);
    }
    w.rideVoiceDestination = f.__voice;
    w.rideTrainDestination = f.__train;
    const give = function () { return actx; };
    try { give.prototype = w.AudioContext && w.AudioContext.prototype; } catch (e) {}
    w.AudioContext = give; w.webkitAudioContext = give;
    w.AudioWorkletNode = Worklet && function (...a) { const n = new Worklet(...a); (f.__motors ||= []).push(n); return n; };
  }
  // 真車聲音坐上車、開著車聲才載；載不到就一直是車包原本的聲音
  let real = null;
  function hear(f) {
    if (!trainVolume || !f.__busOn) return;
    real ||= import(new URL('./ride-sound.js', base).href).catch(e => { real = null; console.warn('[列車視角] 真車聲音讀不到', e); });
    real.then(m => { if (m && f === ifr && f.__busOn) (f.__ear ||= m.listen(f, actx))?.on(); });
  }
  function audioOn(f) { if (!actx || !f) return; clearTimeout(idleT); try { if (f.__bus && !f.__busOn) { syncRideSound(f, true); f.__bus.connect(realDest); } f.__busOn = true; } catch (e) {} if (!running()) actx.resume().catch(() => {}); hear(f); }
  function audioOff(f) {
    if (!actx || !f) return;
    const on = f.__busOn; f.__ear?.off(!cur);
    const cut = () => { if (f.__busOn) return; try { if (f.__bus) f.__bus.disconnect(); } catch (e) {} if (!cur) actx?.suspend().catch(() => {}); };
    f.__busOn = false;
    if (!cur) f.__ear = null;
    if (on) setTimeout(cut, 60); else cut(); // 真車聲音與車包的短音都要約 30 毫秒收完；沒收完就暫停，會爆音，也會留著整個車窗頁
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && riding && cur?.live && ifr?.__busOn && !ifr.inert) audioOn(ifr);
  });
  // 車廂的馬達聲跑在共用的聲音裡，沒停下來，收掉的車廂就整個留在記憶體（一次約 700 MB）。
  // 收車窗前先送結束訊號。聲音暫停著收不到，所以讓它再跑一下收尾；一個車窗都不剩時真的關掉，下次上車再建
  function hush(f) {
    for (const n of f.__motors?.splice(0) || []) try { n.port.postMessage({ end:true }); n.disconnect(); } catch (e) {}
    try { f.src = 'about:blank'; } catch (e) {} f.remove();
    if (!actx || cur) return;
    const old = actx, last = !ifr && !pre && !warm; clearTimeout(idleT); if (last) actx = realDest = sink = null;
    old.resume().catch(() => {});
    setTimeout(() => { if (last) try { AC.prototype.close.call(old).catch(() => {}); } catch (e) {} else if (!cur) old.suspend().catch(() => {}); }, 400);
  }
  const WARM_MS = 120000;
  let warm = null; // { f, key, at, timer }
  function dropWarm() { if (!warm) return; const f = warm.f; clearTimeout(warm.timer); warm = null; audioOff(f); try { f.__bus && f.__bus.disconnect(); } catch (e) {} hush(f); rest(); }

  // ── 預載：跟車穩定後先把車窗備好藏著，按下去只剩對位與溶接。同時最多一個，換車或停止跟車就丟掉。
  let pre = null, seating = null, missing = 0; // pre：{ f, key, t, at }；seating：背景對位中的 promise
  const skip = new Map(); // 載入失敗的班次隔一陣子再試
  let hosted = null; // 手機的月台那一頁，也放在這個外框裡（見 RideTransport.host）
  const rest = () => { if (ov && !cur && !closing) ov.className = hosted ? 'host' : pre || warm ? 'pre' : ''; };
  function removeFrame(f) { audioOff(f); hush(f); }
  function dropPre() { if (!pre) return; const f = pre.f; pre = null; removeFrame(f); rest(); }
  // 省流量、行動網路、記憶體小的裝置與手機不在背景載車窗，按下才載。
  function roomy() {
    const c = navigator.connection;
    if (c && (c.saveData || c.type === 'cellular' || /(^|-)[23]g$/.test(c.effectiveType || ''))) return false;
    return !(navigator.deviceMemory < 4) && !matchMedia('(pointer: coarse)').matches;
  }
  let calm = { sig:'', at:0 };
  function steady(key) {
    const m = M?.raw, now = performance.now(), land = window.railIslandLandscapeWeb;
    if (!m || document.hidden || state.ambient || state._transition || now - (state._interactAt || 0) < 1200) { calm.at = now; return false; }
    const sig = [key, m.getZoom().toFixed(2), m.getPitch().toFixed(0)].join();
    if (sig !== calm.sig) { calm = { sig, at:now }; return false; }
    // 地景圖磚還在排的時候先讓它載，一直排不完（有圖磚載不到）就不等了。
    const busy = land?.active && (!land.revealed || land.api?.()?.pending?.() > 0);
    return now - calm.at > (busy ? 9000 : 1500);
  }
  // 上方那排字的譯文。中文介面不載；中途換語言時，留著的車窗也一起換。
  let labels = null;
  function labelFrames() {
    if (!labels) {
      if (typeof I18N_LANG === 'undefined' || I18N_LANG === 'zh-TW') return;
      labels = new Promise(done => {
        const s = document.createElement('script'); s.src = new URL('./labels.js', base).href; s.onload = done;
        s.onerror = () => { labels = null; };
        document.head.append(s);
      });
    }
    labels.then(() => { for (const f of document.querySelectorAll('#en1Ride iframe')) try { window.RideLabels.mount(f); } catch (e) {} });
  }
  new MutationObserver(labelFrames).observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });
  function makeFrame(t) {
    const f = document.createElement('iframe'); f.title = T('列車視角'); f.allow = 'autoplay; fullscreen';
    ensureOverlay().insertBefore(f, ov.querySelector('.veil'));
    let src = t.url; try { const ps = window.RideBridge?.params?.(); if (ps) src += '&' + ps; } catch (e) {}
    f.addEventListener('load', () => {
      const d = f.contentDocument; // 連不上時瀏覽器換成跨來源的錯誤頁，讀不到內容
      if (!d || (d.URL !== 'about:blank' && d.contentType === 'text/plain')) f.loadError = '試乘頁載入失敗';
      else labelFrames();
    });
    f.src = src;
    hookFrame(f);
    return f;
  }
  // 瀏覽器的錯誤頁是跨來源的，連讀屬性都會丟例外，一樣算載入失敗。
  const broken = f => { try { return f.loadError || (f.contentWindow.rideFailed ? '試乘頁回報失敗' : ''); } catch (e) { return '試乘頁載入失敗'; } };
  async function preload(t, f) {
    try { makeAudio(); } catch (e) {}
    const job = pre = { key:t.key, t, f:f || makeFrame(t), at:performance.now() };
    job.f.inert = true; job.f.classList.toggle('next', !!cur); rest();
    const w = () => job.f.contentWindow;
    for (;;) {
      if (pre !== job) return; // 按下去由 enterRide 接手，或換了車
      let ok = false; try { ok = t.ready(w()); } catch (e) {}
      if (ok) break;
      if (broken(job.f) || t.failure || !RideQuality.waiting(w(), job.at, 45000)) {
        skip.set(t.key, performance.now() + 60000); dropPre(); return;
      }
      await sleep(100);
    }
    try { w().core90.play(false); } catch (e) {}
    if (!cur) actx?.suspend().catch(() => {});
    pre = null;
    warm = { f:job.f, key:job.key, at:performance.now(), timer:null, leg:null };
  }
  // 跨站時借上車那一套對位流程先走一遍，留在月台外等的車窗才不會停在好幾站以前。
  function seatWarm(t) {
    const box = warm, rec = { key:t.key, label:t.label, warm:true, live:true, real0:performance.now() };
    return seating = (async () => {
      try {
        const w = box.f.contentWindow;
        prepareTransport(rec, t);
        w.core90.play(true); // 換到下一站間要在播放中才會推進，對好就停
        t.onReady(w, rec);
        const ok = await Promise.race([rec.snapDone.then(() => !rec.onReadyErr), sleep(12000)]);
        if (ok) box.leg = t.m.k; else box.bad = (box.bad || 0) + 1;
      } catch (e) { box.bad = (box.bad || 0) + 1; }
      rec.live = false;
      try { box.f.contentWindow.core90.play(false); } catch (e) {}
      box.at = performance.now();
      seating = null;
    })();
  }
  let staged = null; // 月台視角先備好的那班車（見 RideTransport.stage）
  // 車廂內的畫面第一次畫要半秒，換到下一段站間又要半秒。人走向車門時才做就會頓，所以備車時先各跑一遍
  async function prime(box, t) {
    const leg = t.leg ?? null;
    if (box.primed || box.priming) return; box.priming = true;
    const w = box.f.contentWindow, frames = async n => { while (n-- && warm === box) await new Promise(ok => { const s = setTimeout(ok, 200); requestAnimationFrame(() => { clearTimeout(s); ok(); }); }); };
    for (let i = 0; warm === box && i < 40; i++) { try { if (w.views19.select(t.view || 'salon')) break; } catch (e) {} await sleep(50); }
    await frames(4);
    const core = w.core90, ready = () => { try { return !core.changing && core.leg === (leg ?? core.leg) && !!w.ride.state; } catch (e) { return false; } };
    try {
      if (leg != null && warm === box) { const st = w.tm90?.st ?? -4; if (core.leg !== leg) w.ride.jump90(leg, st); else core.t = st; } // 停在這一站、還沒開車
      for (let i = 0; warm === box && i < 160 && !ready(); i++) await sleep(50);
      if (warm === box) { core.play(true); await frames(5); if (warm === box) core.play(false); }
    } catch (e) {}
    box.priming = false; box.primed = true;
    if (cur && warm === box) box.f.__rest = Infinity; // 還坐在別班車上：備好就先不畫
  }
  let awake = null;
  function tend() {
    if (staged || window.RidePlatform?.current) return; // 人在月台上，備哪班車由月台決定
    if (cur || riding || closing || seating || typeof state === 'undefined' || !state.ready) return;
    if (!state.followTrain && !state.freqFollow) { dropPre(); dropWarm(); return; }
    const able = roomy();
    if (!able && !warm && !pre) return;
    const t = target();
    if (t) missing = 0; else if (!missing) missing = performance.now();
    if (!t && performance.now() - missing < 8000) return; // 即時資料偶爾斷一下，不急著丟掉
    if (pre && pre.key !== t?.key) dropPre();
    if (warm && warm.key !== t?.key) dropWarm();
    if (!t || !able || pre || document.hidden || !state.playing) return;
    // 第一次用聲音要先叫醒音效裝置，整頁停 0.17 秒。先問一次有哪些裝置，在背景就叫醒了
    if (!actx) awake ||= navigator.mediaDevices?.enumerateDevices?.().catch(() => {}) || true;
    if (!warm) { if (!(skip.get(t.key) > performance.now()) && steady(t.key)) preload(t); return; }
    if (warm.bad > 2) { skip.set(t.key, performance.now() + 60000); dropWarm(); return; }
    // 同一站間隔一陣子也對一次，沿線的樓房與樹才是車子現在這一段的。
    if (warm.leg !== t.m.k || performance.now() - warm.at > 20000)
      (window.requestIdleCallback || setTimeout)(() => { if (!cur && !seating && warm?.key === t.key) { const now = target(); if (now?.key === warm.key) seatWarm(now); } }, { timeout:1500 });
  }
  setInterval(tend, 700);

  function ensureOverlay() {
    if (ov) return ov;
    ov = document.createElement('div'); ov.id = 'en1Ride';
    ov.innerHTML = '<div class="shade"></div><div class="veil" role="status"><div class="lbl" id="en1Lbl0"></div><b id="en1Lbl"></b><div class="bar"><i></i></div><small id="rideNote"></small></div>' +
      '<div id="en1Pill" role="status"><i></i><span><span id="en1PillText"></span><small></small></span><button type="button" id="en1Cancel"></button></div>' +
      '<button id="en1Back" type="button"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span></span></button>';
    document.body.appendChild(ov);
    ov.querySelector('#en1Back').onclick = () => exitRide('button');
    ov.querySelector('#en1Cancel').onclick = () => exitRide('cancel');
    return ov;
  }
  function localize() {
    ov.querySelector('#en1PillText').textContent = T('正在進入列車視角'); ov.querySelector('#en1Pill small').textContent = T(warning);
    ov.querySelector('#en1Cancel').textContent = T('取消');
    ov.querySelector('#en1Back span').textContent = T('回地圖'); ov.querySelector('#en1Back').setAttribute('aria-label', T('回地圖'));
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const daySec = sec => sec<0 ? (sec%86400+86400)%86400 : sec%86400;
  const changed = () => window.dispatchEvent(new Event('ridetransportchange'));

  // 捷運班表只存站序與發車秒。到站沿用地圖同一段的行駛秒，跳站不補假停靠。
  function metroStops({ln,tr}) {
    const stops=[];
    for(let j=0;j<tr.length;j+=2){
      const dep=tr[j+1],run=j && runBetween(ln,tr[j-2],tr[j]);
      const arr=run ? Math.min(dep,tr[j-1]+run) : dep;
      stops.push({name:ln.stations[tr[j]].name,arr,dep,stop:true});
    }
    return stops;
  }
  // 官方即時車可能只有一段觀測，沒有完整行程。只在乘客選擇跳段時才交給
  // 同線、同向、同終點的班表車；時刻相近不代表同車，介面需明示模擬。
  function replayFor(hit,m) {
    const observed=hit.core ? hit.lastRecord : trtcOfficialFollowRecord(hit,Date.now()/1000);
    const ln=observed?.ln;
    if (!ln?._tt || ln.id!==m.id) return null;
    const key=observed.vehicle?.tripKey;
    let best=null;
    for(const raw of ln._tt) {
      const tr=freqThroughTrip(ln,raw);
      const dir=ln.loop ? klrtBoardRoute(ln,tr,0)?.direction : Math.sign(tr.at(-2)-tr[0]);
      if (dir!==(m.dir==='a'?1:-1)) continue;
      const idx=(i,j)=>ln.loop && i===0 ? (j?m.N-1:0) : dir>0?i:m.N-1-i;
      if(idx(tr.at(-2),1)!==m.termIdx || idx(tr[0],0)>m.q) continue;
      // 即時車的車包沒有通過站清單，不用不同停站方式的班次替換。
      let j=2;
      while(j<tr.length && idx(tr[j],j)<m.q) j+=2;
      if(j>=tr.length || (m.sys && tr.length/2!==m.termIdx-idx(tr[0],0)+1)) continue;
      const a=idx(tr[j-2],j-2),b=idx(tr[j],j);
      const sec=tr[j-1]+(tr[j+1]-tr[j-1])*(m.q-a)/(b-a);
      const exact=!!key && trtcLocalTripKey(raw)===key;
      const gap=exact ? -1 : Math.abs(daySec(sec-state.simSec+43200)-43200);
      if (!best || gap<best.gap) best={ln,tr:raw,gap,sec,exact};
    }
    return best;
  }
  function prepareTransport(rec,t) {
    rec.kind=t.kind;
    rec.train=t.train || state.followTrain;
    rec.hit=t.rideHit || state.freqFollow;
    rec.sys=rec.train?.sys || t.m.sys || 'mrt';
    rec.paused=!state.playing;
    rec.rate=1;
    rec.next=t.m.next;
    if (rec.train) {
      rec.stops=rec.train.stops.map(s=>({name:s.name,arr:s.arrSec,dep:s.depSec,stop:s.stop!==false}));
    } else {
      let schedule=rec.hit;
      if (!schedule.tr) {
        const match=replayFor(schedule,t.m);
        if (match) {
          rec.replayHit=schedule={ln:match.ln,tr:match.tr};
          rec.approximate=!match.exact;
          rec.offset=match.sec-state.simSec;
        }
      }
      rec.stops=schedule.tr ? metroStops({ln:schedule.ln,tr:freqThroughTrip(schedule.ln,schedule.tr)}) : [];
    }
    rec.start=rec.stops[0]?.arr;
    rec.end=rec.stops.at(-1)?.arr;
    rec.mapSec=(now=performance.now())=>rec.sim0==null?state.simSec:
      daySec(rec.sim0+(rec.paused || rec.seeking?0:(now-rec.real0)/1000*rec.rate));
    // 乘車時停止繪製地圖，仍要推進同一套股道占用。分段補算，避免跨過連續判定的時間上限。
    const train=rec.train;
    const physicalRide=train?.sys==='tra_sched' && !train.xmasSleigh;
    const held=()=>physicalRide &&
      !!window.railIslandPhysical?.protectTracks?.active?.has(blockKeyOf(train));
    rec.trackRate=held()?0:null;
    rec.traffic=(sec,force=false)=>{
      if (rec.sim0==null || rec.seeking) return;
      if (state.mode!=='sched' || !state.trains) {
        rec.trackRate=null;
        if (force) state.simSec=sec;
        return;
      }
      let dt=sec-_blockSim;
      if (dt < -43200) dt+=86400;
      if (!force && dt>=0 && dt<(rec.trackRate>0 ? .016 : .2)) return;
      // 背景分頁被凍結時，班表回放從最後安全位置續行。即時車則以恢復時的資料重新定位。
      if (_blockSim!=null && dt>8) {
        if (state.clockAtNow) {
          // 即時乘車回到前景時，與地圖共用補算，不清掉還在等待前車的秒數。
          alignLiveClock(sec);
          rec.trackRate=held()?0:null;
          return;
        }
        rec.sim0=daySec(rec.sim0-dt);
        sec=_blockSim;
        dt=0;
      }
      const prior=physicalRide && blockHoldSec(train), elapsed=dt;
      if (_blockSim!=null) {
        while (dt>1) {
          state.simSec=daySec(_blockSim+1);
          updateBlockHolds();
          dt-=1;
        }
      }
      state.simSec=sec;
      updateBlockHolds();
      // 站間的前車限速和共用股道都可能增扣時間，跟在前車後面落後的秒數會再追回。只用實際放行量驅動車身。
      if (physicalRide && elapsed>.001) {
        const added=blockHoldSec(train)-prior, pace=1-added/elapsed;
        // 追回時也照地圖那一刻的位置走。放行量遠大於追回上限的是誤點更新，留給下面的對位處理。
        if (held() || added>.00001 || (added<-.00001 && pace<TRA_LF_RATE+.05)) {
          // 首幀間隔極短，閉塞二分搜尋留下的微秒誤差不表示已放行。
          rec.trackRate=elapsed-added<.0001 || pace<.002 ? 0 : Math.min(held() ? 1 : TRA_LF_RATE,pace);
        } else rec.trackRate=null;
      }
    };
    rec.seekClock=sec=>{
      rec.sim0=daySec(sec);
      setSimSec(rec.sim0);
      state.rideReplayStops=train ? train.stops : (rec.replayHit || rec.hit).tr;
      if (state.mode!=='sched') return sec;
      // 跳段只清除離開那一段的等候，改用目標時刻的前後車重新建立閉塞。
      restartRideBlocks();
      if (!physicalRide) return sec;
      rec.trackRate=held()?0:null;
      return Math.max(rec.start,sec-blockHoldSec(train));
    };
    rec.serviceSec=()=>{
      let sec=rec.mapSec();
      if(rec.train) {
        // 指定跳段走班表時間，不重扣前一段的等候。待避期間只使用已確認的安全時刻。
        if(physicalRide || state.rideReplayStops!==rec.train.stops) {
          if (rec.trackRate!=null) sec=state.simSec;
          sec-=blockRunDelay(rec.train)+blockHoldSec(rec.train);
        }
      }
      else if(rec.replayHit) sec+=rec.offset;
      else if(rec.hit.tr) sec-=metroShiftSec(rec.hit.ln,rec.hit.tr);
      // 以本班起訖中點為參考，保留 24:xx 的連續秒數，倒回 23:xx 時同樣成立。
      return sec+86400*Math.round(((rec.start+rec.end)/2-sec)/86400);
    };
    rec.relocate=async jump=>{
      if (rec!==cur || !riding) return jump();
      const frame=ifr;
      ov.querySelector('#en1Lbl0').textContent=T(locating);
      ov.querySelector('#rideNote').textContent='';
      ov.classList.add('relocating');
      audioOff(frame);
      try {
        // 切換前等實際淡出完成，背景分頁可能暫停繪製。
        await new Promise(requestAnimationFrame);
        await Promise.allSettled(frame.getAnimations().map(a=>a.finished));
        if (rec!==cur) return;
        const ok=await Promise.race([jump().then(()=>true),sleep(25000)]);
        if (!ok) throw Error('列車位置更新逾時');
        if (rec!==cur) return;
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      } catch (e) {
        if (rec===cur) { exitRide('alignment-failed'); showToast(T(failure),{wrap:true}); }
        throw e;
      } finally {
        if (rec===cur) {
          ov.classList.remove('relocating');
          if (!rec.paused && !rec.seeking) audioOn(frame);
        }
      }
    };
    rec.waitFor=async predicate=>{
      while(rec.live && !predicate()) await new Promise(requestAnimationFrame);
      if (!rec.live) throw Error('已下車');
    };
    rec.jump=async (leg,at)=>{
      const w=ifr.contentWindow,c=w.core90;
      await rec.waitFor(()=>!c.changing);
      c.play(false);
      c.cut('seek');
      if (c.leg!==leg) {
        w.ride.jump90(leg,at);
        await rec.waitFor(()=>!c.changing && c.leg===leg && !!w.ride?.state);
      }
      c.play(false);
      c.t=at;
      await new Promise(requestAnimationFrame);
    };
  }
  const seekable = rec => rec.stops.length>1 && rec.end>rec.start;
  function snapshot(){
    const r=cur;
    if (!r) return null;
    const {key,label,kind,sys,train,hit,start,end,stops}=r;
    const sec=stops.length?Math.max(start,Math.min(end,r.request?.sec??r.serviceSec())):state.simSec;
    const next=stops.find(s=>s.stop && s.dep>sec)?.name || stops.at(-1)?.name || r.next;
    return {key,label,kind,sys,train,hit,ready:riding,frame:ifr,waiting:r.trackRate===0,playing:!r.paused,rate:r.rate,live:state.clockAtNow,
      seekable:!!seekable(r),seeking:!!r.seeking,approximate:!!r.approximate,start,end,sec,stops,next};
  }
  // 車包的倍率按鈕依序切換 1、2、4、8。沿用它來同步行車、馬達和播報。
  function engineRate(w, value) {
    const b=w.document.getElementById('rate');
    if (!b) return false;
    for (let i=0; i<3 && parseFloat(b.textContent)!==value; i++) b.click();
    return parseFloat(b.textContent)===value;
  }
  async function rate(value) {
    const rec=cur;
    if (!riding || !rec || rec.seeking || ![1,2,4].includes(value)) return false;
    if (value===rec.rate) return true;
    if (!seekable(rec) || loadRiding() || photoRide) return false;
    // 即時名冊沒有未來位置。快轉和跳站同樣先對到班表，再從當前秒數接續。
    if ((state.clockAtNow || rec.replayHit) && !await replayHere(rec,snapshot().sec)) return false;
    if (rec!==cur || rec.seeking || !engineRate(ifr.contentWindow,value)) return false;
    const now=performance.now();
    rec.sim0=rec.mapSec(now); rec.real0=now; rec.rate=value;
    alignPlayback(rec);
    return true;
  }
  function alignPlayback(rec) {
    const w=ifr.contentWindow, c=w.core90;
    if (rec.paused || rec.seeking) { audioOff(ifr); c.play(false); }
    else { c.play(true); audioOn(ifr); }
    rec.traffic(rec.mapSec(),true);
    w.RideEnv?.set({rate:rec.paused || rec.seeking ? 0 : rec.rate,clock:{sec:state.simSec}});
    window.RideBridge?.sync?.();
    changed();
  }
  function replayHere(rec,sec) {
    if (rec.trackRate==null || !rec.train) return seek(sec);
    // 當前正在等車時，切換時鐘要保留已建立的前後車順序與等候量。
    rec.sim0=daySec(sec+blockHoldSec(rec.train));
    rec.real0=performance.now();
    setSimSec(rec.sim0);
    state.rideReplayStops=rec.train.stops;
    alignPlayback(rec);
    return true;
  }
  function play(on) {
    const rec=cur;
    if (!riding || !rec || (rec.paused===!on)) return;
    if (!on && state.clockAtNow && !seekable(rec)) return;
    const sec=snapshot().sec;
    rec.sim0=rec.mapSec(); rec.real0=performance.now(); rec.paused=!on;
    setPlaying(!!on);
    if (!on && state.clockAtNow) return replayHere(rec,sec);
    if (!on && sec >= rec.end) rec.finishMetro?.();
    alignPlayback(rec);
  }
  // 每個 iframe 同時只能換一段。連續拖曳只留最後一筆，不讓舊請求重開音訊、
  // 推進時鐘或覆蓋新班次。離車時就算尚在等圖資，也立刻解除呼叫端的等待。
  function seek(sec) {
    const rec=cur;
    if (!rec || !riding || !Number.isFinite(sec) || !seekable(rec)) return Promise.resolve(false);
    rec.request?.done(false);
    const result=new Promise(done=>{rec.request={sec:Math.min(rec.end,Math.max(rec.start,sec)),done};});
    if (!rec.seeking) runSeeks(rec);
    return result;
  }
  async function runSeeks(rec) {
    rec.seeking=true; rec.trackRate=null;
    audioOff(ifr);
    try {
      const c=ifr.contentWindow.core90;
      c.play(false); c.cut('seek');
      while (cur===rec && rec.request) {
        const job=rec.request;
        const target=rec.seekClock(job.sec);
        if(rec.replayHit) {
          rec.hit=state.freqFollow=rec.replayHit;
          rec.replayHit=null; rec.approximate=false;
          const trip=metroTarget(rec.hit);
          if(!trip) throw Error('無對應的班次');
          rec.hit=trip.rideHit || rec.hit;
          rec.key=trip.key; rec.label=trip.label;
        }
        rec.terminal=job.sec>=rec.end?'arrived':null;
        changed();
        if (cur!==rec) return;
        const ok=await Promise.race([rec.seekTo(target).then(()=>true),sleep(25000)]);
        if (cur!==rec) return;
        if (!ok) throw Error('行程對位逾時');
        if (job!==rec.request) continue;
        rec.request=null; // 跳到終點也照樣開門，停住由控制列處理（explore.js 的 update）
        rec.real0=performance.now();
        rec.seeking=false;
        alignPlayback(rec);
        job.done(true);
        return;
      }
    } catch(e) {
      if (cur!==rec) return;
      rec.onReadyErr=String(e);
      exitRide('seek-failed');
      showToast(T(failure),{wrap:true});
    }
  }
  const relays = typeof RIDE_RELAY !== 'undefined', lite = relays && RIDE_LITE; // App 的車窗外殼沒有地圖，不用交接
  let closing=null;
  // 從車窗裡接手正在坐的這班車：先收掉車窗上的字再抄一格畫面，位置與天氣一起留給開車頁當第一格。back 是回到這裡用的網址
  async function driveSeat(back) {
    const s=snapshot(),w=s.frame.contentWindow,{line,leg}=w.core90,special=handTrip(s.train),no=new URLSearchParams(w.location.search).get('train90');
    const q=new URLSearchParams({line:line.id,stop:leg,sec:Math.round(s.sec)});
    if (special) q.set('special',special); else if (/^\d+$/.test(no)) q.set('no',no);
    const car=special||w.core90.trip?.fleet39?.id;
    if (new URLSearchParams(w.location.search).get('tainan')==='ground') q.set('tainan','ground');
    if (car) q.set('car',car);   // 正坐著哪一款車，駕駛台才不會換了樣子
    q.set('from','ride');
    const at=w.ride?.state,tidy=w.document.createElement('style');
    tidy.textContent='#rideTop50,#controls,#secondary50,#l90bar,#l90left,#mm1,#views19,#storyCaption,#a21zoom{opacity:0!important;transition:opacity .18s!important}';
    w.document.head.append(tidy);
    await new Promise(done=>setTimeout(done,190));
    const ticket={frame:await shoot(w),s:at?.s,v:at?.v,tunnel:!!at?.cover47,sight:at&&sightOf(at),back,title:s.label,weather:w.RideEnv?.state?.wx};
    for (const frame of [ticket.frame,null]) try { sessionStorage.setItem('railisland.drive.handover',JSON.stringify({...ticket,frame})); break; } catch {}
    return {q,undo:()=>tidy.remove()};
  }
  // 駕駛室鏡頭往下看幾度、往右看幾度、看多寬，下一頁要把這張畫面對到它的鏡頭上
  function sightOf({view,aspect,panoHalf,pitch,yaw}) {
    if (view!=='pano') return null;
    const x=Math.min(1,Math.max(0,(aspect-.57)/.78));
    return {dip:.052-pitch,yaw:yaw-(.18+.115*(1-x*x*(3-2*x))),half:Math.max(panoHalf,.66/aspect)};
  }
  // 車窗畫完就清掉，要在同一格裡抄；省電時隔格才畫，抄到空的就等下一格
  function shoot(w) {
    return new Promise(done=>{
      const start=performance.now(),timer=setTimeout(()=>done(null),900);
      w.requestAnimationFrame(function grab(){
        try {
          const from=[...w.document.querySelectorAll('canvas')].reduce((a,b)=>a.width*a.height>b.width*b.height?a:b);
          const k=Math.min(1,1600/Math.max(from.width,from.height)),to=document.createElement('canvas');
          to.width=Math.round(from.width*k); to.height=Math.round(from.height*k);
          const pen=to.getContext('2d');
          pen.drawImage(from,0,0,to.width,to.height);
          if (pen.getImageData(0,0,to.width,to.height).data.some((x,i)=>i%4<3&&x>8)) { clearTimeout(timer); return done(to.toDataURL('image/jpeg',.8)); }
          if (performance.now()-start<700) w.requestAnimationFrame(grab);
        } catch { done(null); }
      });
    });
  }
  window.RideDrive=Object.freeze({map:driveQuery,seat:driveSeat,shot:shoot,
    // App 從月台上車的車廂換去開車：記下這班車，回來由 ride/app/platform/?resume=1 接著坐
    keep(){ const eyes=cur?.frame.contentWindow.views19; relay({lite:true,say:'',view:eyes?.choice||eyes?.current,off:!!document.getElementById('srOff')}); sessionStorage.setItem('railisland.app.seat',sessionStorage.getItem('trainmap-ride-relay')); sessionStorage.removeItem('trainmap-ride-relay'); }});
  // 地圖跟著 hit 這班車、時刻是 sec 的話，車窗要開哪一份。at 是人在哪一站，leg 就是從這一站開出去的那一段
  function aim(hit,sec,at,next) {
    const was=[state.followTrain,state.freqFollow,state.simSec,state.clockAtNow]; let t=null;
    state.followTrain=hit.train || null; state.freqFollow=hit.train ? null : hit;
    if (sec!=null) { state.simSec=daySec(sec); state.clockAtNow=false; }
    try { t=target(); } catch (e) {} finally { [state.followTrain,state.freqFollow,state.simSec,state.clockAtNow]=was; }
    if (t?.m.N && !next) {
      const m=t.m,S=hit.ln?.stations,n=S?.length,back=m.dir==='b'; let k=m.k;
      while (S && k<m.N && S[(back?n-1-k+Number(!!hit.ln.loop):k)%n]?.name!==at) k++;
      if (!S || k===m.N) k=m.atStation ? m.k+Number(m.frac>.5) : m.k+1;
      t.leg=Math.min(k,m.N-2); t.url=t.url.replace(/([?&]stop=)\d+/,'$1'+t.leg);
    }
    return t;
  }
  window.RideTransport=Object.freeze({snapshot,shell:ensureOverlay,seek,play,rate,
    canEnter:()=>!!target(),
    takes:x=>!!x && (x.stops ? !!systems?.handles(x) : !!systems?.accepts(x) || Object.hasOwn(metro,x.id) && freqSysIdOf(x)==='mrt'),
    unlock:()=>unlockAudio(), // 從月台上車：聲音要在按下去那一刻解鎖
    // 班表上的這班捷運，這一刻坐進去時車是不是停在這一站。只有發車時刻的線，停靠時段照列車視角自己補的那一份
    berthed({ln,tr},sec,name){
      const x=map2ride({ln,tr},sec); if(!x) return false;
      const S=ln.stations,n=S.length,back=x.dir==='b',at=k=>S[(back?n-1-k+Number(!!ln.loop):k)%n];
      if(!x.sys||!Number.isFinite(x.serviceSec)) return x.atStation && at(Math.round(x.q))?.name===name;
      const all=ln.loop?ln.loopLen:S.at(-1).d,pos=k=>{const i=back?n-1-k+Number(!!ln.loop):k,d=i===n?all:S[i].d;return (back?all-d:d)*1000;};
      return systems.stops.metroClock(ln,tr,x.dir,pos).some(c=>at(c.k)?.name===name && c.arrive<=x.serviceSec && x.serviceSec<c.leave);
    },
    // 月台上的車快進站了，先在背後把那班車的車廂備好。hit 同地圖跟車的寫法，sec 是月台上的時刻；不帶 hit 就收掉
    // at 是人在哪一站：只蓋從這一站開出去的那一段。now 是已經要上車了：不必再慢慢來
    // next 是人還坐在別班車上，先備好放空的下一班；view 是等一下要坐的位置
    stage(hit,sec,{at,now,next,view='salon'}={}){
      if (!hit) { staged=null; dropPre(); dropWarm(); return ''; }
      if (cur && !next || closing || seating) return '';
      const t=aim(hit,sec,at,next); if (!t) return '';
      staged=t.key;
      if (next) { t.view=view; window.RideQuality?.calm(5000); }
      if (view!=='front') t.url+='&view=salon'; // 走進車門看到的是車廂內，不先畫駕駛室
      if (pre && pre.key!==t.key) dropPre();
      if (warm && warm.key!==t.key) dropWarm();
      if (warm) { prime(warm, t); return warm.primed===true ? 'ready' : 'loading'; }
      if (!pre && !(skip.get(t.key)>performance.now())) preload(t);
      return pre ? 'loading' : '';
    },
    roomy,
    // 手機的月台那一頁也放在這個外框裡：外框搬動會整頁重載，一開始就放對地方，上車時同一頁才能接著開
    host() {
      ensureOverlay(); try { makeAudio(); } catch (e) {}
      const f=hosted=document.createElement('iframe'); f.allow='autoplay; fullscreen'; f.inert=f.waited=true;
      ov.insertBefore(f,ov.querySelector('.veil')); hookFrame(f); rest(); return f;
    },
    // 下車後同一頁接著當月台：剛收起來的那一頁不丟，留在外框裡
    keep(f) {
      if (!f || cur || closing || warm?.f!==f) return null;
      clearTimeout(warm.timer); warm=null; hosted=f; f.inert=true; rest(); return f;
    },
    unhost(f) { if (hosted===f) hosted=null; if (f!==ifr) { removeFrame(f); rest(); } },
    // f 這一頁接著開 hit 這班車：同一條線、同一個方向，開出去的就是這一頁的下一站間。接得上就把班次交代給它
    async adopt(f,hit,sec,at,ahead) {
      const t=!cur && !closing && aim(hit,sec,at), w=f.contentWindow; if (!t) return false;
      try {
        const a=new URL(t.url,location.href), q=a.searchParams;
        if (a.pathname!==w.location.pathname || t.kind==='trip23' && !t.adopt) return false;
        const own=Object.fromEntries(['unit','date90','train90','time90'].map(k => [k,q.get(k)]));
        if (t.adopt) { const got=await t.adopt(w,ahead); if (got) w.RideSeat.serve({...own,...got}); return !!got; }
        if (!t.m.N || q.get('line')!==new URLSearchParams(w.location.search).get('line') || t.leg!==w.core90.leg+1) return false;
        w.rideService?.(q);
        w.RideSeat.serve(own); return true;
      } catch (e) { console.warn('[月台] 接著開',e); return false; }
    },
    // door：從月台走進車門。車廂在月台畫面底下備好、對好位置，等 door.gate() 說人走到門口了才露出來，中間不飛鏡頭也不淡入
    // covered：畫面上還蓋著上一班車的最後一格，不用先飛到車頭
    async enter(view,door,covered){
      if (closing) await closing;
      const t=!cur && target();
      staged=null;
      if (t && !door && /salon|left|right/.test(view)) t.url+='&view=salon'; // 坐車廂的先畫車廂
      return !!(t && await board(t,'transport',view,door,covered));
    },
    mark,
    // way 1 從車門口走進來、-1 走到車門口。回傳眼睛在月台的哪個位置，月台那邊照著接
    door(way,o){ const w=riding && ifr?.contentWindow; try { if (way===1) w.RideWindow.go(); const b=w.RideWindow.berth(); if (o && b) w.RideWindow.walk({ way, side:b.side, ...o }); return b; } catch (e) { return null; } },
    exit:covered=>exitRide('transport', covered),
    // 同一班車換一份沿線資料，要重新上車。只載一個系統的那一頁沒有地圖可回，整頁重開
    async again(){
      if (lite) return reopen({ lite:true, say:boarding(cur?.label) });
      if (window.RailRide) return RailRide.realign(); // App 的外殼
      exitRide('transport');
      return this.enter();
    },
    transfer:lite ? transfer : null,
    home:lite ? stop => goHome(false, stop) : null,
    // 放空從車上、月台換到「看群車」「跟一班車」：先換回完整地圖，再從那裡開始。跟一班車就跟剛才坐的那一班
    map:lite ? kind => reopen({ lite:false, start:{ kind, who:kind === 'follow' ? mark().who : null }, say:T('回地圖') }) : null,
    platform:relays ? toPlatform : null
  });
  // 車窗、行程與天色共用同一個可暫停的時鐘。地圖停畫期間仍更新環境橋接。
  setInterval(() => { if (riding && cur) cur.traffic(cur.mapSec(),true); },1000);
  // ── 記憶體較小的手機，地圖加上車窗會超過系統給一個網頁的上限，整頁被收掉重開 ──
  // 上車時先記下這班車。真的被收掉，重開的那一頁只載這個系統（index.html 的 RIDE_LITE），自動接回同一班；
  // 之後這台手機（RideQuality.lite）上車就直接換成那一頁。下車，或換到別的系統，再重開一次。
  const lineAt = f => f.ln || (f.core ? metroCoreLineForId(f.systemId, f.lineId) : trtcOfficialLineForId(f.lineId));
  const spot = i => i?.pos && [i.pos.lat ?? i.lat, i.pos.lon ?? i.lon];
  // 重開後怎麼認出同一班：台鐵、高鐵、林鐵用車次，捷運用班次或官方編號，另外記終點和位置備用。
  // 台鐵、高鐵另外帶著完乘進度（同 index.html 的 photoOrigin）。只載一個系統的那一頁不蓋章，回完整地圖才判定。
  const PROGRESS = ['followTimeJumped', 'followStartEff', '_lapAcc', '_lapPrev', '_followSpeedSaved', '_preFollowSpd'], NEVER = 1e9;
  function passenger() {
    const tr = state.followTrain, f = state.freqFollow;
    if (tr) {
      if (isMyTrain(tr)) return null;
      const progress = Object.fromEntries(PROGRESS.map(k => [k, state[k]])), was = lite && RIDE_RELAY.who;
      if (lite) progress.followStartEff = was?.train === String(tr.train) ? was.progress.followStartEff : NEVER;
      return { sys:tr.sys, train:String(tr.train), dep:tr.stops[0].depSec, progress };
    }
    const ln = f && lineAt(f); if (!ln) return null;
    const i = info(f, state.simSec);
    return { sys:freqSysIdOf(ln), line:ln.id, core:!!f.core, id:f.vehicleId, trip:f.tr && freqTripKey(ln, f.tr), plan:!!f.tr && state.rideReplayStops === f.tr, k:f.k, term:i?.termName, at:spot(i) };
  }
  // 找得到就跟回去。官方名冊晚幾秒才到，先等；等太久（late）就改用時刻表上最近的一班。
  function recognise(p, late) {
    if (p.train) {
      const same = state.trains.filter(o => o.sys === p.sys && String(o.train) === p.train);
      const tr = same.find(o => o.stops[0].depSec === p.dep) || same[0];
      if (!tr) return false;
      setFollow(tr, false, true, { keepNow:true });
      Object.assign(state, p.progress, lite && { followStartEff:NEVER });
      return state.followTrain === tr;
    }
    const ln = [...state.lines || [], ...state.decoLines || []].find(l => l.id === p.line && freqSysIdOf(l) === p.sys);
    if (!ln) return false;
    const live = [
      ...(metroCoreItemsForLine(ln) || []).map(v => ({ ln, core:true, systemId:v.systemId, vehicleId:v.vehicleId })),
      ...(trtcOfficialItemsForLine(ln) || []).map(v => ({ ln, vehicleId:v.vehicleId }))
    ], timed = (ln._tt || []).map(tr => ({ ln, tr }));
    const far = h => {
      const i = info({ ...h, lineId:ln.id }, state.simSec), q = spot(i);
      return q && p.at && i.termName === p.term ? Math.hypot((q[0] - p.at[0]) * 111000, (q[1] - p.at[1]) * 101000) : Infinity;
    };
    const nearest = list => list.map(h => [far(h), h]).filter(x => x[0] < 2000).sort((a, b) => a[0] - b[0])[0]?.[1];
    const hit = p.id != null ? live.find(h => String(h.vehicleId) === String(p.id) && !!h.core === p.core) || nearest(live) :
      p.trip ? timed.find(h => freqTripKey(ln, h.tr) === p.trip) : p.k != null ? { ln, k:p.k } : null;
    const found = hit || (late && nearest(timed));
    if (found) setFreqFollow(found);
    if (p.plan && found?.tr) state.rideReplayStops = found.tr; // 上車時已改照表定走，換頁後不要又套回即時誤點
    return !!found && !!state.freqFollow;
  }
  // 現在跟哪班車、時鐘、地圖看哪裡
  function mark() {
    const m = M.raw, c = M.getCenter(), who = passenger();
    const home = lite ? { ...RIDE_RELAY.home, at:who?.at || [c.lat, c.lng] } : { group:state.group, at:[c.lat, c.lng], zoom:M.getZoom(), pitch:m.getPitch(), bearing:m.getBearing(),
      sel:[...(state.mode === 'sched' ? state.schedSel : state.freqSel) || []] };
    return { who, home, clock:{ live:!!state.clockAtNow, sec:state.simSec, speed:state.speedMult, playing:!!state.playing } };
  }
  function relay(more) {
    const now = mark(), o = state._preAmbient;
    // 放空換過車：回完整地圖要回到放空前的樣子；還在車上換頁就把那一份帶著走
    const zen = o?.mark && { mark:o.mark, stay:o.stay, seat:o.seat, style:o.style, on:!!state.ambient && /^(train|platform)$/.test(state.ambientStyle) };
    try {
      sessionStorage.setItem('trainmap-ride-relay', JSON.stringify({ at:Date.now(), url:location.href, sys:now.who?.sys, ...now, ...more,
        ...(zen && (more.lite ? { zen } : zen.stay ? {} : zen.mark)) }));
      return true;
    } catch (e) { return false; }
  }
  let leaving = false;
  // 換頁上車時蓋著的那張月台畫面：先透一點點，讓底下的車廂畫好，再淡開
  async function lift() {
    const pic = document.getElementById('ridePic'), P = window.RidePlatform;
    if (pic) Object.assign(pic.style, { display:'block', opacity:.985 });
    document.documentElement.classList.remove('ride-cover');
    if (!pic) return;
    try { await P.smooth(); await P.melt(pic, 0, 280); } finally { pic.remove(); }
  }
  // 直接重新整理會留在同一個程序，舊頁還沒回收就疊上新頁，所以繞經 ride/relay/ 換一個程序。
  // 先確認連得上再換頁，不然在隧道裡會掉到瀏覽器的錯誤頁：上車連不上就留在地圖，下車與換車等連上再走。
  async function reopen(more) {
    if (leaving || !relay(more)) return false;
    leaving = true;
    rideCover(more.say, more.door);
    const held = typeof holdTraTraffic === 'function' && holdTraTraffic(); // 算好的台鐵車流帶過去，下一頁不用重算
    while (!await fetch('./ride/relay/', { cache:'no-store', signal:AbortSignal.timeout(8000) }).then(r => r.ok, () => false)) {
      if (!lite) {
        leaving = false;
        sessionStorage.removeItem('trainmap-ride-relay');
        document.documentElement.classList.remove('ride-cover');
        showToast(T(failure), { wrap:true });
        return true;
      }
      await sleep(2000);
    }
    await Promise.race([held, sleep(3000)]);
    relay(more); // 等了一會兒，時刻與位置重記一次
    sessionStorage.removeItem('trainmap-ride-quality-live'); // 換了程序，舊頁的 pagehide 可能比新頁開好還晚；先清掉，才不會被當成當掉
    location.replace('./ride/relay/');
    return true;
  }
  const boarding = label => T('正在進入列車視角') + (label ? '\n' + label : '');
  // 下車：換回完整地圖，還是跟著同一班車
  function goHome(failed, stop) { // stop：從哪一座月台回地圖
    if (window.RIDE_APP) return RIDE_APP.leave(failed && 'platform');
    reopen({ lite:false, failed, stop, say:T('回地圖') });
  }
  // 車窗裡換到別的系統
  function transfer(sys, key, tour, view, door) {
    // 在完整地圖上換路線會切到「全台」，下車後也照這樣
    const home = { ...RIDE_RELAY.home, group:'all', sel:[] };
    return reopen({ lite:true, sys, who:null, home, swap:{ key, tour, view }, say:door ? '' : boarding(), door });
  }
  // 記憶體較小的手機：走上月台、從車上走回月台也各換一頁，前一個場景當場還給手機。換不了就回傳 false，由月台照原本的方式開
  function toPlatform(id, sys, say, off, to) {
    if (matchMedia('(pointer:fine)').matches || !lite && !window.RideQuality?.lite) return false;
    if (cur) cur.traffic(cur.mapSec(), true);
    reopen({ lite:true, sys, say, door:off && { pic:off.pic, soft:off.soft, wide:off.wide }, platform:{ id, s:off?.s, look:off?.look, turn:off?.turn, since:off?.since, to:to && { turn:to.turn, ahead:to.ahead, want:to.want, at:to.at, left:to.left } }, ...(off ? {} : { who:null }) });
    return true;
  }
  // 兩個車廂網址是不是同一班車。時刻與天氣進場後還會再對一次，不用比
  const sameRide = (...urls) => { const [a, b] = urls.map(url => { const u = new URL(url, location.href); for (const k of [...u.searchParams.keys()]) if (/^(time90|tw1)/.test(k)) u.searchParams.delete(k); return u.href; }); return a === b; };
  async function resume(r) {
    // 從月台走上車的：地圖還在備資料，車廂同時先載。當掉重開的不搶著載
    const early = lite && r.src && r.door && !r.crash && !r.platform && !r.swap ? makeFrame({ url:r.src }) : null;
    if (early) { early.inert = early.waited = true; ov.className = 'pre'; } // 有人在等，照原本的節奏載，不要當成背後備車
    const until = async (ok, ms) => {
      for (const t0 = performance.now();; await sleep(30)) {
        const t = performance.now() - t0; let v = null;
        try { v = ok(t); } catch (e) {}
        if (v || t > ms) return v;
      }
    };
    await until(() => state.ready && state.wallDay, 60000); // 日期晚一拍才有，太早上車，班次代號會少了日期
    const c = r.clock;
    if (!c.live) {
      setSimSec(c.sec + (r.crash && c.playing ? (Date.now() - r.at) / 1000 * c.speed : 0));
      setSpeed(c.speed);
    }
    setPlaying(c.playing);
    if (r.zen) state._preAmbient = { mark:r.zen.mark, stay:r.zen.stay, seat:r.zen.seat, style:r.zen.style };
    if (r.swap) {
      await until(() => window.RideExplore, 10000);
      await window.RideExplore.arrive(r.swap);
    } else {
      const found = r.who && await until(t => recognise(r.who, t > 12000), 20000);
      if (!lite) {
        if (found) M.raw.jumpTo({ pitch:r.home.pitch, bearing:r.home.bearing });
        if (r.stop && !r.failed && await until(() => window.RidePlatform, 10000)) RidePlatform.show(r.stop);
        if (r.failed) { howtoYieldToWidget(); showToast(T(failure), { wrap:true }); }
        if (r.start && await until(() => window.ZenMenu, 10000)) ZenMenu.start(r.start.kind, r.start.who && (() => recognise(r.start.who, true)));
        return;
      }
      if (r.platform) {
        await until(() => window.RidePlatform, 10000);
        if (await window.RidePlatform?.arrive(r.platform, r.door?.pic)) { if (r.zen?.on && await until(() => window.ZenMenu, 10000)) ZenMenu.start('platform'); return; }
      }
      const t = found && await until(target, 10000);
      if (early && t && sameRide(r.src, t.url)) pre = { key:t.key, t, f:early, at:performance.now() };
      else if (early) removeFrame(early);
      if (t && !r.door && /salon|left|right/.test(r.view)) t.url += '&view=salon'; // 坐車廂的先畫車廂
      if (t) await board(t, 'relay', r.view, r.door && { eye:r.door.eye, gate:async () => {} });
      if (cur && r.door) await until(() => !document.documentElement.classList.contains('ride-cover'), 3000);
      if (cur && r.zen?.on) window.RideExplore?.arrive({ tour:true });
      if (cur && r.off) window.RidePlatform?.onboard(); // 開完車坐回來，「下車」還在
      if (cur && r.door) window.RidePlatform?.aboard(); // 從月台上的車：接著從車門口走進去，並留著「下車」
    }
    await sleep(1000); // 按取消或載入失敗時，exitRide 自己會帶著對的理由回地圖，讓它先走
    if (!cur) goHome(true);
  }
  if (relays && RIDE_RELAY) resume(RIDE_RELAY);

  // 進場途中出了沒料到的錯，也要把地圖還給乘客。
  const board = (t, how, view, door, covered) => enterRide(t, how, view, door, covered).catch(e => {
    console.warn('[列車視角]', e);
    if (cur) { exitRide('load-failed'); showToast(T(failure), { wrap:true }); }
  });
  const FLY_MS = 950;
  // 膠囊放在地圖框的上緣中央；車窗從地圖框的範圍展開到整個視窗。
  function placePill() {
    const r = document.getElementById('map').getBoundingClientRect(), st = ov.style;
    st.setProperty('--en1-x', Math.round(Math.max(0, r.left) + Math.min(innerWidth, r.width) / 2) + 'px');
    st.setProperty('--en1-y', Math.round(Math.max(0, Math.min(innerHeight - 90, r.top)) + 14) + 'px');
  }
  function frameBox(flight) {
    const r = flight?.active && flight.box(), px = v => Math.max(0, Math.round(v)) + 'px';
    ov.style.setProperty('--en1-box', r ? [px(r.top), px(innerWidth - r.right), px(innerHeight - r.bottom), px(r.left), 'round 12px'].join(' ') : '0px 0px 0px 0px round 0px');
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && cur && !riding) { e.preventDefault(); e.stopImmediatePropagation(); exitRide('esc'); } }, true);
  async function enterRide(t, how, view, door, covered) {
    if (riding || cur || closing || leaving || ov?.classList.contains('on')) return;
    if (relays && (!lite || door) && how !== 'relay' && !matchMedia('(pointer:fine)').matches && passenger()) {
      const next = { lite:true, say:door?.pic ? '' : boarding(t.label), view, door:door && { eye:door.eye, pic:door.pic, soft:door.soft, wide:door.wide, zoom:door.zoom }, src:door && [t.url, window.RideBridge?.params?.()].filter(Boolean).join('&') };
      if (door?.same) { if (!lite) relay({ ...next, crash:true }); }
      else if (!window.RideQuality?.lite) relay({ ...next, crash:true });
      else if (await reopen(next)) { if (door && leaving) await new Promise(() => {}); return; } // 正在換頁：月台留著車門口那張畫面等它換過去
    }
    document.documentElement.dataset.ride = ''; // 蓋著地圖等的時候，改由膠囊說話
    unlockAudio();
    const rec = { key: t.key, how, t0: performance.now(), wall0: Date.now(), url: t.url, label: t.label, same: door?.same ? 1 : 0 }; // same：月台那一頁直接接著開
    if (rec.same) { dropWarm(); dropPre(); door.same.title = T('列車視角'); door.same.removeAttribute('aria-hidden'); door.same.removeAttribute('tabindex'); warm = { f:door.same, key:t.key, at:performance.now(), timer:null, leg:null }; hosted = null; }
    prepareTransport(rec,t);
    cur = rec; rideState.backAt = null;
    // 坐雪橇時播放器換成聖誕歌，回地圖再接回原本的音樂。要在點擊那一拍開始放，瀏覽器才放行
    if (rec.carols = !!rec.train?.xmasSleigh) musicSceneOpened(true);
    ensureOverlay(); localize();
    ov.inert = false;
    rec.zoomBefore = M.getZoom();
    ov.querySelector('#en1Lbl').textContent = t.label;
    const w = () => ifr && ifr.contentWindow;
    const reuse = warm && warm.key === t.key && warm.f.isConnected && (rec.same || !window.RideQuality?.stale(warm.f.contentWindow));
    if (warm && !reuse) dropWarm();
    rec.warm = !!reuse;
    rec.dir = t.m.dir;
    const joined = !reuse && pre?.key === t.key ? pre : null; // 預載到一半就按，接著等同一個
    if (pre && !joined) dropPre();
    pre = null;
    const fly = () => { if (!lite && !door && !covered && !document.documentElement.classList.contains('ride-cover')) rec.flight ||= window.RideFlight?.start(rec, { view:() => rec.frame?.contentWindow, ms:FLY_MS, idle:() => lull.on }) || null; };
    fly();
    placePill();
    ov.className = rec.same ? 'on show at-once' : door ? 'on hush' : 'on';
    if (door) setTimeout(() => { if (cur === rec) ov.classList.remove('hush'); }, 1e4); // 從月台走進車廂的人眼前已經是車廂，等太久才說正在載入
    document.body.classList.add('en1-wait'); // 不飛鏡頭時也只留地圖、列車與膠囊
    const guard = setInterval(() => {
      if (cur !== rec || riding) clearInterval(guard);
      else if (target()?.key !== rec.key) { clearInterval(guard); exitRide('target-changed'); }
      else {
        placePill(); // 等待途中可能轉橫或改視窗大小
        if (!rec.tReady) fly(); // 剛開頁就按，飛鏡頭的程式或地景可能晚一點才到
      }
    }, 150);
    if (reuse) {
      // 留著的試乘框：不載入。先對好位置（跨站時載入下一段），再淡入蓋過地圖
      ifr = rec.frame = warm.f; clearTimeout(warm.timer); warm = null;
      ifr.inert = false; ifr.classList.remove('next'); ifr.__rest = 0; ifr.rush = !rec.same; // 背後切小塊做到一半的，趕快做完
      shareAudio(ifr);
      changed();
      if (seating) await Promise.race([seating, sleep(3000)]);
      if (cur !== rec) return;
      const now = target(); if (now?.key === rec.key) t = now; // 等背景對位的空檔車子又走了一段
      try { engineRate(w(),rec.rate); w().core90.play(!rec.paused); } catch (e) {}
    } else {
      ifr = rec.frame = joined ? joined.f : makeFrame(t);
      ifr.inert = false; ifr.classList.remove('next'); ifr.rush = !!joined && !ifr.waited;
      shareAudio(ifr);
      changed();
      const loader = joined ? joined.t : t; // 行程只能送進車包一次，接手時沿用原本那一份的進度
      rec.loader = loader;
      // 車窗好了，再把還沒編的著色器趁蓋著的時候編完，最多等 4 秒
      const settled = f => { if (!rec.tLinks) { rec.tLinks = performance.now(); if (lull.on) window.RideQuality?.rest(Infinity); } return (f.ready90?.rush?.(40) ?? true) || performance.now() - rec.tLinks > 4000; };
      const ready = () => { try { return loader.ready(w()) && settled(w()); } catch (e) { return false; } };
      while (cur === rec && !ready()) {
        if (broken(ifr) || loader.failure || !RideQuality.waiting(w(), rec.tLinks ?? rec.t0, 45000)) { // 中階手機第一次載入要將近 30 秒
          rec.onReadyErr = String(loader.failure || broken(ifr) || '行程載入逾時');
          exitRide('load-failed');
          showToast(T(failure), {wrap:true});
          return;
        }
        await sleep(rec.tLinks ? 0 : 50);
      }
      if (cur !== rec) return;
      if (joined) { const now = target(); if (now?.key === rec.key) t = now; }
      try { const lv = w().live94; if (lv && lv.seek && !state.clockAtNow && Math.abs(lv.simSec - state.simSec) > 0.5) { rec.seek = +(state.simSec - lv.simSec).toFixed(2); lv.seek(state.simSec); } } catch (e) {}
    }
    rec.tReady = performance.now() - rec.t0;
    if (lull.on) window.RideQuality?.rest(100);
    window.RideBridge?.sync?.();
    rec.real0 = performance.now(); rec.live = true;
    if (t.onReady) { try { t.onReady(w(), rec); } catch (e) { rec.onReadyErr = String(e && e.stack || e); } }
    if (rec.snapDone && !rec.onReadyErr) {
      try {
        const settled = await Promise.race([rec.snapDone.then(() => true), sleep(25000)]); // 上車途中誤點才到，車會退回前面的站間，重備那一段要十秒上下
        if (!settled) rec.onReadyErr = '行程對位逾時';
      } catch (e) { rec.onReadyErr = String(e); }
    }
    if (cur === rec && rec.onReadyErr) {
      exitRide(reuse ? 'resume-failed' : 'alignment-failed');
      showToast(T(failure), { wrap:true });
      return;
    }
    // 從月台走進車門的人，一開始就在車廂裡
    for (let i = 0; view && cur === rec && i < (/rear|outside/.test(view) ? 10 : covered ? 160 : 40); i++) { try { if (w().views19.select(view)) break; } catch (e) {} await sleep(50); }
    rec.tSeat = performance.now() - rec.t0;
    if (lull.on) { lull.at = 0; window.RideQuality?.rest(0); }
    if (door?.eye && !door.carry && cur === rec) try { const b = w().RideWindow.berth(), side = b?.side || w().core90.trip.style.to.side || 1; w().RideWindow.walk({ side, way:1, hold:true, ...door.eye }); } catch (e) {}
    // 車子現在這一段的沿線要蓋好才露面，不然會先看到上一段的，再整片換掉。等的時候車窗先不畫，時間都讓給沿線；最多等 0.7 秒
    const from = performance.now(), paving = () => cur === rec && rec.frame.rush && w().pave90 && performance.now() - from < 700;
    let left = reuse ? 3 : 6;
    while (cur === rec && (left > 0 || paving())) {
      if (paving()) {
        window.RideQuality?.rest(Infinity);
        while (paving()) await sleep(8);
        window.RideQuality?.rest(0);
        left = 2; // 蓋好以後要重新畫過才露面
      }
      await new Promise(requestAnimationFrame);
      left--;
    }
    rec.frame.rush = false;
    if (door && cur === rec) await door.gate(ifr);
    // 等鏡頭落在車頭再溶接，兩邊的方向與地平線才對得上
    while (cur === rec && rec.flight?.active && rec.flight.k < .985) await new Promise(requestAnimationFrame);
    if (cur !== rec) return;
    riding = blending = true; rec.sim0 = state.simSec; rec.real0=performance.now();
    placeBack(); frameBox(rec.flight); ov.className = door?.carry ? 'on show carry' : door ? 'on show at-once' : 'on show'; // carry：畫面還由月台那一頁畫，這裡只浮出上面的字和按鈕
    rec.tShown = performance.now() - rec.t0;
    setTimeout(() => {
      if (cur !== rec) return;
      blending = false; ov.classList.add('dim'); const go = lull.end(); if (rec.flight) rec.flight.hold(go); else rec.go = go || window.RideFlight?.still(); // 地圖停畫
      document.body.classList.remove('en1-wait'); document.body.classList.add('en1-covered');
      lift();
    }, door && lite ? 0 : 400); // 還蓋著那張畫面，不用等淡入
    try { ifr.focus(); } catch (e) {}
    alignPlayback(rec);
    if (!door) window.RidePlatform?.onboard?.(); // 從地圖上車的人，到站也能下車走上月台
    return true;
  }
  // 動態島、瀏海與底部橫條的寬度，由外層量好送進車窗：內層框架不一定讀得到，轉向後也要跟著換邊。App 另有自己的數字（ride/app/map.js 的 RideEdges）。
  const EDGES = ['top', 'right', 'bottom', 'left'];
  let ruler = null, edges = [0, 0, 0, 0];
  function sendEdges() {
    if (!ov) return;
    if (!ruler) {
      ruler = document.createElement('span');
      ruler.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;' + EDGES.map(k => `padding-${k}:var(--safe-area-inset-${k},env(safe-area-inset-${k},0px))`).join(';');
      ov.append(ruler);
    }
    const cs = getComputedStyle(ruler), seen = EDGES.map(k => parseFloat(cs.getPropertyValue('padding-' + k)) || 0), px = edges = window.RideEdges?.(seen) || seen;
    for (const f of ov.querySelectorAll('iframe')) {
      let st; try { st = f.contentDocument.documentElement.style; } catch (e) { continue; }
      EDGES.forEach((k, i) => { const v = px[i] + 'px'; if (st.getPropertyValue('--edge-' + k) !== v) st.setProperty('--edge-' + k, v); });
    }
  }
  function hookEdges(d) {
    const swap = () => { for (const s of d.querySelectorAll('style')) if (s.textContent.includes('env(safe-area-inset-'))
      s.textContent = s.textContent.replace(/env\(safe-area-inset-(top|right|bottom|left)[^)]*\)/g, 'var(--edge-$1,0px)'); };
    const s = d.createElement('style'); s.textContent = '#mm1,#mm1open{margin-right:max(0px,calc(var(--edge-right,0px) - 12px))}'; // 橫拿時小地圖固定離螢幕邊 12 px
    d.head.append(s);
    swap(); sendEdges();
    new d.defaultView.MutationObserver(swap).observe(d.head, { childList:true }); // 小地圖和視角鈕的樣式比較晚到
  }
  window.addEventListener('resize', sendEdges);
  function hookFrame(f) {
    // 試乘頁自己的「選路線」、跳站、換向、暫停、倍速、拖進度條、終點換向都不顯示（會讓試乘離開地圖那班車）；
    // 交會卡（#meet90）也藏起來；縮小地圖的「回地圖」改成回到這一頁的地圖
    const tryHook = () => {
      let d; try { d = f.contentDocument; } catch (e) { return; }
      if (!d || !d.head || d.__en1 || d.URL === 'about:blank') return; d.__en1 = 1; // EN3：初始的 about:blank 不算（舊版會勾到它就停止輪詢）
      shareAudio(f);
      const s = d.createElement('style'); s.textContent = '#weather,#tw1Follow,#route,#menu,#step,#reverse,#play,#rate,#l90end,#meet90,#mm1map,#mini95map{display:none!important}#mm1 .row{grid-template-columns:1fr 1fr!important}#l90bar{pointer-events:none!important}@media(max-width:560px) and (orientation:portrait){  body.s22ride.clear #rideTop50{grid-template-areas:"info ." "caption caption"}  body.s22ride.clear #info50{flex-direction:column;align-items:flex-start;min-width:0;min-height:48px}  body.s22ride.clear #info50 #hint{max-width:100%}}';
      d.head.appendChild(s);
      d.addEventListener('click', e => { const a = e.target.closest && e.target.closest('#mini95map,#mm1map'); if (a && ifr === f) { e.preventDefault(); e.stopPropagation(); exitRide('mini'); } }, true);
      // 整頁重開後還沒有點擊，喇叭放行要等乘客碰一下車窗
      d.addEventListener('pointerup', () => { if (ifr === f && f.__busOn && !running()) actx.resume().catch(() => {}); }, true);
      d.addEventListener('keydown', e => { if (ifr === f && !d.querySelector('dialog[open]') && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exitRide('esc'); } }, true);
    };
    const iv = setInterval(() => { if (!f.isConnected) return clearInterval(iv); tryHook(); let d; try { d = f.contentDocument; } catch (e) {} if (d && d.__en1 && d.readyState !== 'loading') { clearInterval(iv); hookEdges(d); } }, 20);
  }
  function exitRide(how, covered = false) { // covered：上面已經蓋著一張畫面，不用等車窗淡出
    const rec = cur; if (!rec) return closing || Promise.resolve();
    if (window.RIDE_APP && riding && !/failed|transport/.test(how)) { RIDE_APP.leave(); return Promise.resolve(); }
    const t1 = performance.now();
    const sim=rec.mapSec(t1);
    const wasRiding = riding;
    rec.request?.done(false);
    const flight = rec.flight;
    rec.go?.(); lull.end()?.();
    // 停格那一格下一拍才畫，而對位這時已解除。時速、里程與車門先固定在乘客最後看到的，淡出途中才不會跳回車窗自己的示意值。
    let core = null, thaw = null;
    try {
      const w = ifr.contentWindow, draw = w.draw21; core = w.core90;
      const last = wasRiding && draw?.(core.trip, core.t, core.trip.clock(core.t));
      if (last) { w.draw21 = () => last; thaw = () => { w.draw21 = draw; }; }
    } catch (e) {}
    try { core.play(false); } catch (e) {}
    cur = null; rec.live = false; blending = false;
    if (rec.carols) musicSceneClosed();
    document.body.classList.remove('en1-wait', 'en1-covered');
    if (!lite) document.documentElement.classList.remove('ride-cover'); // 點分享的網址進來，載到一半就取消
    if (relays && /failed/.test(how)) howtoYieldToWidget(); // 第一次來的人會跳說明卡，別壓住失敗的提示
    if (riding) {
      riding = false;
      rec.traffic(sim,true);
      syncTimeUI();
      try { rec.onMapBack?.(); } catch (e) { rec.backUIError = String(e); }
      delete rec.onMapBack;
      state.t0 = 0; // 下一拍重新起算 dt，不把坐車那段當成一幀補上
      try { armTick(); } catch (e) {}
    }
    const f = ifr; ifr = null; if (f) f.rush = false;
    audioOff(f); // 聲音立刻停
    if (f) { f.blur(); f.inert = true; }
    ov.inert = true;
    // 地圖先站到車頭現在的位置，車窗再淡出，最後把鏡頭拉回按下去之前的樣子。
    if (wasRiding) { flight?.seat(); frameBox(flight); }
    ov.className = wasRiding ? 'off show' : 'off';
    const frames = async n => { while (n--) await new Promise(ok => { const t = setTimeout(ok, 120); requestAnimationFrame(() => { clearTimeout(t); ok(); }); }); };
    closing = (async () => {
      if (wasRiding) await frames(2);
      rec.tBack = performance.now() - t1; rec.backHow = how; rec.simBack = state.simSec;
      ov.className = 'off';
      const mapCanvas = M.raw?.getCanvas?.();
      if (mapCanvas?.isConnected) mapCanvas.focus({ preventScroll: true });
      rec.home = flight ? flight.leave(wasRiding ? { ms:620, delay:60 } : { ms:480 }).then(() => { rec.tHome = performance.now() - t1; rec.zoomBack = M.getZoom(); }) : null;
      if (!flight) rec.zoomBack = M.getZoom();
      await sleep(wasRiding && !covered ? 290 : 0);
      thaw?.();
      const able = roomy(), good = f && !pre && !warm && !rec.onReadyErr && !/failed/.test(how); // 下一班已經備好，這一班就不留
      let busy = true; try { busy = !!(f.contentWindow.core90?.changing || f.contentWindow.trip23?.seeking); } catch (e) {}
      if (good && !rec.seeking && !busy && (wasRiding || (able && (rec.tReady || rec.warm)))) {
        try { f.contentWindow.core90.play(false); } catch (e) {}
        warm = { f, key: rec.key, at: performance.now(), leg:null, timer: able ? null : setTimeout(dropWarm, WARM_MS) };
      } else if (good && !wasRiding && able && rec.loader && !rec.tReady && how !== 'target-changed') preload(rec.loader, f); // 只是取消：載到一半的留著繼續備
      else if (f) { if (/failed/.test(how)) skip.set(rec.key, performance.now() + 60000); removeFrame(f); }
      closing = null;
      rest();
    })();
    if (lite) setTimeout(() => { if (!cur && !window.RidePlatform?.current) goHome(/failed/.test(how)); }, how === 'transport' ? 900 : 0); // 換車會先下車再上車，等一下
    changed();
    return closing;
  }
  // 回地圖鈕擺位：避開試乘頁所有看得到的控件；原位置仍不擋就不動，每 500 ms 檢查一次
  function obstacles(d) {
    const out = [];
    for (const el of d.querySelectorAll('button,a,select,input,#rideTop50,#note,#nextStop,#info50,#controls,#tools,#hint,#storyCaption,#l90bar,#l90left,[id^=mini95],#mm1,#mm1open')) {
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const cs = d.defaultView.getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < .05) continue;
      out.push(r);
    }
    return out;
  }
  function placeBack() {
    if (!ov || !ifr || !riding) return;
    sendEdges(); // 有的手機轉向後才更新數字，比 resize 晚
    let d; try { d = ifr.contentDocument; } catch (e) { return; } if (!d) return;
    const b = ov.querySelector('#en1Back'), off = ov.querySelector('#srOff:not([hidden])'), own = b.offsetWidth, W = innerWidth, H = innerHeight, bw = own + (off ? off.offsetWidth + 8 : 0), bh = b.offsetHeight, ob = obstacles(d), m = 8, [et, er, eb, el] = edges;
    const free = (x, y) => x >= el + 4 && y >= et + 4 && x + bw <= W - er - 4 && y + bh <= H - eb - 4 && !ob.some(r => x < r.right + m && x + bw > r.left - m && y < r.bottom + m && y + bh > r.top - m);
    const mini = ob.filter(r => r.left > W / 2 && r.top < H / 3).reduce((a, r) => Math.max(a, r.bottom), 0);
    const lx = el + 12, rx = W - er - bw - 12, cand = [[(W - bw) / 2, et + 10], [rx, mini + 10], [lx, H * .42], [rx, H * .42], [(W - bw) / 2, et + 60]];
    for (let yy = et + 10; yy < H - bh; yy += 24) cand.push([lx, yy], [rx, yy]);
    const was = rideState.backAt;
    const c = (was && free(was.x, was.y) && [was.x, was.y]) || cand.find(([x, y]) => free(x, y)) || cand[0];
    const L = Math.round(c[0]) + 'px', T = Math.round(c[1]) + 'px';
    if (b.style.left !== L || b.style.top !== T) { b.style.left = L; b.style.top = T; }
    if (off) { off.style.left = Math.round(c[0]) + own + 8 + 'px'; off.style.top = T; if (off.dataset.at === L + T) off.classList.add('set'); off.dataset.at = L + T; } // 從月台上來的人多一顆「下車」，排在旁邊。剛上車時其他控件還在陸續出現，位置不再變了才露面
    rideState.backAt = { x: Math.round(c[0]), y: Math.round(c[1]), w: bw, h: bh, clear: free(c[0], c[1]) };
  }
  setInterval(placeBack, 500);
})();

;(() => {
  'use strict'
  const TYPE = 'railisland:ride-env', V = 1
  const clamp = x => Math.max(0, Math.min(1, x))
  const wx = { frame: null, body: null, tried: 0, pending: false }

  const ok = () => typeof state !== 'undefined' && state && state.ready
  const date = () => (typeof todayStr === 'function' ? todayStr('Asia/Taipei') : new Date(Date.now() + 288e5).toISOString().slice(0, 10))
  function where() {
    const trainPos = window.RideWeather?.position(); if (trainPos) return trainPos;
    try { if (typeof followLocation !== 'undefined' && followLocation && Number.isFinite(followLocation.lat) && (state.followTrain || state.freqFollow)) return { lon: followLocation.lon, lat: followLocation.lat } } catch (e) {}
    try { const c = M.getCenter(); return { lon: c.lng, lat: c.lat } } catch (e) { return null }
  }
  async function fetchWx() {
    const now = Date.now()
    if (wx.pending || now < wx.tried + 120e3 || (wx.frame && now < wx.frame.at + 1020e3)) return
    wx.pending = true; wx.tried = now
    try {
      const r = await fetch(typeof apiUrl === 'function' ? apiUrl('api/weather') : '/api/weather')
      const body = r.ok ? await r.json() : null, f = body && window.MyTrainPlan && MyTrainPlan.weatherFrame(body)
      if (f && (!wx.frame || f.at >= wx.frame.at)) { wx.frame = f; wx.body = body; send(false) }
    } catch (e) { /* 下一輪再取 */ } finally { wx.pending = false }
  }
  function cloudAt(lon, lat) {
    const o = wx.body && wx.body.obs; if (!o || !Array.isArray(o.rows)) return null
    const f = o.fields || [], iLon = f.indexOf('lon'), iLat = f.indexOf('lat'), iW = f.indexOf('weather'), kx = 111.32 * Math.cos(lat * Math.PI / 180)
    let best = null, bd = 1600
    for (const r of o.rows) { if (typeof r[iW] !== 'string') continue; const d = ((r[iLon] - lon) * kx) ** 2 + ((r[iLat] - lat) * 110.57) ** 2; if (d < bd) { bd = d; best = r[iW] } }
    if (best == null) return null
    const c = best.startsWith('晴') ? 0 : best.startsWith('多雲') ? .55 : best.startsWith('陰') ? .95 : .6
    return { cloud: c, text: best, rainText: best.includes('雨') }
  }
  function weather(p = where()) {
    if (!p || !wx.frame || !window.MyTrainPlan) return null
    if (Date.now() - wx.frame.at > 1800e3) return null // 超過半小時沒更新就不算（同網站）
    const a = MyTrainPlan.weatherAt(wx.frame, p.lon, p.lat, true), c = cloudAt(p.lon, p.lat)
    let rain = a.rain ? a.amount : 0, cloud = c ? c.cloud : 0
    if (!rain && c && c.rainText) rain = .25 // 測站說有雨、雷達沒到 20 dBZ：毛毛雨
    if (rain) cloud = Math.max(cloud, .9)
    return { rain: +rain.toFixed(3), fog: +clamp(a.fog).toFixed(3), cloud, text: c ? c.text : '', at: new Date(wx.frame.at).toISOString(), src: 'cwa' }
  }
  function snapshot(jump = false) {
    if (!ok()) return null
    const current=window.RideTransport?.snapshot()
    const rate = current?.ready ? Number(current.playing && !current.seeking)*current.rate :
      state.playing ? (state.speedMult || 1) * (typeof SCHED_K === 'number' && state.mode === 'sched' ? SCHED_K : 1) : 0
    return { type: TYPE, v: V, clock: { date: date(), sec: +state.simSec.toFixed(2), rate, jump: !!jump, now: !!state.clockAtNow }, weather: window.RideWeather ? RideWeather.pick(weather()) : weather(), pos: where() }
  }
  const frames = () => document.querySelector('#en1Ride.host') ? [] : [...document.querySelectorAll('#en1Ride iframe')].map(f => { try { return f.contentWindow } catch (e) { return null } }).filter(Boolean)
  function send(jump, to) {
    const m = snapshot(jump); if (!m) return
    for (const w of to ? [to] : frames()) try { w.postMessage(m, location.origin) } catch (e) {}
  }
  addEventListener('message', e => { if (e.origin === location.origin && frames().includes(e.source) && e.data && e.data.type === TYPE + '-hello') send(true, e.source) })
  // 撥鐘偵測：每 250 ms 比「地圖時鐘走了多少」與「真實時間 × 倍速」；差 30 秒以上＝撥動
  let s0 = null, w0 = 0, nextTick = 0
  setInterval(() => {
    if (!ok() || !document.querySelector('#en1Ride iframe')) return // 背景備好的車窗也要先拿到天氣，不然進場後才變天
    const now = performance.now(), sim = state.simSec
    if (s0 != null) {
      let d = sim - s0; if (d < -43200) d += 86400; if (d > 43200) d -= 86400
      const expect = (now - w0) / 1000 * (state.playing ? (state.speedMult || 1) : 0)
      if (Math.abs(d - expect) > 30) { send(true); nextTick = now + 5000 }
    }
    s0 = sim; w0 = now
    if (now >= nextTick) { nextTick = now + 5000; fetchWx(); send(false) }
  }, 250)
  function params() {
    const m = snapshot(); if (!m) return ''
    const s = m.clock.sec, hh = String(s / 3600 | 0).padStart(2, '0'), mm = String((s / 60 | 0) % 60).padStart(2, '0'), ss = String(Math.floor(s % 60)).padStart(2, '0')
    const q = new URLSearchParams({ tw1at: `${m.clock.date}T${hh}:${mm}:${ss}` })
    if (m.weather) q.set('tw1wx', `rain:${m.weather.rain},fog:${m.weather.fog},cloud:${m.weather.cloud}`)
    if (m.pos) { q.set('tw1lat', m.pos.lat.toFixed(4)); q.set('tw1lon', m.pos.lon.toFixed(4)) }
    return q.toString()
  }
  if (typeof RIDE_RELAY !== 'undefined' && RIDE_RELAY?.platform) fetchWx(); // 直接開到月台：先抓天氣，揭開時就是現在的天色
  window.RideBridge = { params, sync:()=>send(true), date, weather:p=>{ fetchWx(); const w=weather(p); return window.RideWeather ? RideWeather.pick(w) : w } }
})()

;(() => {
  'use strict';
  const O = location.origin;
  function now() {
    if (window.RIDE_APP) return RIDE_APP.music; // 配樂由 App 放
    try {
      const m = typeof state !== 'undefined' && state && state.music;   // state 是網站頂層 let，不在 window 上
      const ok = !!(m && m.audio && document.getElementById('musicBtn'));
      if (!ok) return { ok: false, playing: false, title: '' };
      // 放空會重排待播清單，當前歌曲仍在播放。
      const src = typeof mplCurrentSrc === 'function' ? mplCurrentSrc() : (m.list && m.list[m.idx]);
      let title = '';
      try { title = typeof mplTrackName === 'function' ? mplTrackName(src) : (typeof musicLabel === 'function' ? musicLabel(src) : ''); } catch (e) {}
      return { ok: true, playing: !!(m.enabled && !m.audio.paused), title: String(title || '') };
    } catch (e) { return { ok: false, playing: false, title: '' }; }
  }
  let last = '';
  function push(force) {
    const s = now(), k = JSON.stringify(s);
    if (!force && k === last) return;
    last = k;
    for (const f of document.querySelectorAll('#en1Ride iframe')) { try { f.contentWindow.postMessage({ a21: 'music', ...s }, O); } catch (e) {} }
  }
  addEventListener('message', e => {
    if (e.origin !== O || e.source !== document.querySelector('#en1Ride iframe')?.contentWindow) return;
    const d = e.data; if (!d || !d.a21) return;
    if (d.a21 === 'cmd') {
      if (window.RIDE_APP) { RIDE_APP.post({ type:'music', op:d.op }); return; }
      const id = d.op === 'toggle' ? 'musicBtn' : d.op === 'next' ? 'musicNextBtn' : null;
      const b = id && document.getElementById(id);
      if (b) b.click();
      setTimeout(() => push(true), 60); setTimeout(() => push(true), 900);
    } else if (d.a21 === 'hello') push(true);
  });
  let beat = 0;
  setInterval(() => { if (document.querySelector('#en1Ride.on iframe')) push(++beat % 4 === 0); }, 500);   // 有變就送；沒變每 2 秒也送一次（車上螢幕超過 8 秒沒收到就當作沒有音樂）
})();
