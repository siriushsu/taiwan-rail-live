(() => {
  'use strict';
  const T = window.RideTransport, guide = window.RideGuide;
  if (!T || !guide) return;
  const $ = id => document.getElementById(id);
  const tx = (zh,en,ja,ko) => ({en,ja,ko})[I18N_LANG] || zh;
  const style = document.createElement('link');
  style.rel='stylesheet'; style.href='./ride/explore.css'; document.head.append(style);
  const driveStyle=document.createElement('style');
  driveStyle.textContent=`
    #rxTools #rxDrive{position:relative!important;color:#fffdf6;background:var(--red);border-color:var(--red-deep);box-shadow:var(--shadow-red);font-weight:900}
    #rxTools #rxDrive svg{width:20px;height:20px}
    #rxTip{position:absolute;right:0;top:calc(100% + 12px);padding:9px 14px;border-radius:var(--r-m);background:var(--navy);color:var(--on-navy);box-shadow:0 4px 14px #071e3340;animation:rx-tip .3s ease-out}
    #rxTip::before{content:"";position:absolute;right:24px;bottom:100%;border:8px solid transparent;border-top:0;border-bottom-color:var(--navy)}
    @keyframes rx-tip{from{opacity:0;transform:translateY(-6px)}}
    @media(hover:hover){#rxTools #rxDrive:hover{background:var(--red);filter:brightness(1.08)}}
    @media(max-width:900px),(max-height:520px){#rxTools #rxShuffle{color:var(--navy);background:var(--paper);border-color:var(--line);box-shadow:var(--shadow-1)}}
    @media(max-width:560px){#rxTools #rxDrive{position:absolute!important;top:calc(100% + 6px);left:0;right:0;padding:0 6px;font-size:calc(14px * var(--uis))}}
    #en1Ride.rx-away>:not(iframe){opacity:0!important;transition:opacity .18s!important}
    @media(prefers-reduced-motion:reduce){#rxTip{animation:none}}`;
  document.head.append(driveStyle);
  function el(tag,cls,text) {
    const e=document.createElement(tag);
    if (cls) e.className=cls;
    if (text) e.textContent=text;
    return e;
  }
  const icon = d => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const shuffle = icon('M16 3h5v5M4 20 21 3M16 21h5v-5M15 15l6 6M4 4l5 5');
  const tripIcon = icon('M5 3v18M3 5h4M3 12h4M3 19h4M11 5h10M11 12h10M11 19h7');
  const shareIcon = icon('M7 17 17 7M9 7h8v8');
  const driveIcon = icon('M4 21h16v-3a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2zM11 16l3-7M18 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z');
  let title, driveLabel, shareLabel, tripLabel, guideLabel, randomLabel, progress, forbid, unavailable, approx;
  function labels(){
    title=tx('列車視角','Train view','列車視点','열차 시점');
    driveLabel=tx('開車','Drive','運転する','직접 운전');
    shareLabel=tx('分享','Share','共有','공유');
    tripLabel=tx('行程','Trip','行程','여정');
    guideLabel=tx('推薦路段','Scenic rides','おすすめ','추천 구간');
    randomLabel=tx('隨機換車','Random train','別の列車へ','무작위 환승');
    progress=tx('拖曳行程','Seek within trip','乗車位置を移動','여정 이동');
    forbid=tx('請先結束地圖上的乘車紀錄。','Finish recording your ride first.','乗車記録を先に終了してください。','탑승 기록을 먼저 종료하세요.');
    unavailable=tx('找不到可搭乘的班次，請換一段。','No service found. Choose another ride.','ほかの区間をお選びください。','다른 구간을 선택하세요.');
    approx=tx('暫停或跳段後，改用同方向的班表模擬。','Pausing or seeking switches to a scheduled train in this direction.','一時停止や移動で同じ方向の時刻表再生に切り替わります。','일시 정지나 이동 시 같은 방향의 시간표로 재생합니다.');
  }
  labels();
  const fmt = (sec,seconds=true) => {
    const parts=[Math.floor(sec/3600)%24,Math.floor(sec/60)%60,Math.floor(sec)%60];
    return (sec>=86400?'+1 ':'')+parts.slice(0,seconds?3:2).map(x=>String(x).padStart(2,'0')).join(':');
  };
  const station=(s,name)=>stationName(name,s.hit?.ln?._sys||s.sys);
  const nextAt=(s,sec)=>s.stops.find(x=>x.stop && x.dep>=sec) || s.stops.at(-1);
  const readout=(s,sec)=>`${fmt(sec)} · ${station(s,nextAt(s,sec)?.name||s.next)}`;
  const sheet=el('dialog');
  sheet.id='rxSheet'; sheet.setAttribute('aria-labelledby','rxTitle');
  sheet.innerHTML=`
    <div class="rx-head"><h2 id="rxTitle"></h2>
      <button id="rxClose" aria-label="${tx('關閉','Close','閉じる','닫기')}">${icon('M5 5l14 14M19 5 5 19')}</button></div>
    <div class="rx-tabs">
      <button data-tab="trip">${tx('本班行程','Journey','行程','여정')}</button>
      <button data-tab="guide">${guideLabel}</button>
      <button data-tab="settings">${tx('跟車設定','Controls','設定','설정')}</button>
    </div>
    <div class="rx-summary">
      <div class="rx-clock"><span id="rxStatus"></span><time id="rxClock"></time></div>
      <input type="range" aria-label="${progress}" id="rxRange" step="1">
      <div class="rx-actions"><button id="rxPrev">${icon('M6 5v14M18 5l-9 7 9 7z')}${tx('上一站','Previous','前の駅','이전 역')}</button>
      <button id="rxPlay"></button><button id="rxNext">${tx('下一站','Next','次の駅','다음 역')}${icon('M18 5v14M6 5l9 7-9 7z')}</button></div>
      <div class="rx-rate"><span>${tx('播放速度','Speed','再生速度','재생 속도')}</span>
        <button data-rate="1">1×</button><button data-rate="2">2×</button><button data-rate="4">4×</button></div>
      <div id="rxHint"></div>
    </div>
    <div id="rxBody"></div><div id="rxMessage" role="status"></div>
    <div class="rx-foot"><button id="rxRandom">${shuffle}${randomLabel}</button><button id="rxAmbient"></button></div>`;
  const toast=el('div'); toast.id='rxLoad'; toast.hidden=true; toast.setAttribute('role','status');
  document.body.append(sheet,toast);
  const list=$('rxBody'), range=$('rxRange'), play=$('rxPlay');
  const weather=el('div');weather.id='rxWeather';window.RideWeather?.mount(weather);
  const quality=el('div');window.RideQuality?.mount(quality);
  const row=el('button','ms-row');
  row.dataset.act='rideGuide'; row.dataset.close='1';
  row.append(el('span','',`${title} · ${guideLabel}`),el('span','chev','›'));
  document.querySelector('#moreBody [data-act=help]')?.after(row);
  const modes=()=>tx('群車、跟車、列車視角','Hotspots, follow, train view','群列車・追跡・列車視点','열차 군집, 따라가기, 열차 시점');
  if ($('ambientStyleBtn')) $('ambientStyleBtn').title=modes();
  let tab, busy=false, toastTimer, tripRows=[], tripCar=null, drag=null, rail=null, playing=null;
  let tour=null, selected=null;
  const ambientLabel=()=>tour?tx('離開放空','Exit ambient mode','鑑賞モードを終了','멍하니 보기 종료'):tx('放空模式','Ambient mode','鑑賞モード','멍하니 보기');
  const waitingText=()=>tx('等候前車通過','Waiting for the train ahead','先行列車の通過待ち','앞 열차가 지나가기를 기다리는 중');
  let waitingFrame=null, ended=0;
  function note(text,ms=2600) {
    clearTimeout(toastTimer);
    if (sheet.open) { $('rxMessage').textContent=text; return; }
    toast.textContent=text; toast.hidden=!text;
    if(ms) toastTimer=setTimeout(()=>{toast.hidden=true;},ms);
  }
  function langChanged(){
    labels();
    row.firstChild.textContent=title+' · '+guideLabel;
    $('ambientStyleBtn').title=modes();
    $('rxClose').setAttribute('aria-label',tx('關閉','Close','閉じる','닫기'));
    const buttons=sheet.querySelectorAll('[data-tab]');
    buttons[0].textContent=tx('本班行程','Journey','行程','여정');
    buttons[1].textContent=guideLabel;
    buttons[2].textContent=tx('跟車設定','Controls','設定','설정');
    $('rxRandom').lastChild.textContent=randomLabel;
    $('rxPrev').lastChild.textContent=tx('上一站','Previous','前の駅','이전 역');
    $('rxNext').firstChild.textContent=tx('下一站','Next','次の駅','다음 역');
    range.setAttribute('aria-label',progress);
    sheet.querySelector('.rx-rate span').textContent=tx('播放速度','Speed','再生速度','재생 속도');
    if ($('rxOpen')) {
      $('rxDrive').querySelector('span').textContent=driveLabel;
      $('rxShare').querySelector('span').textContent=$('rxShare').title=shareLabel;
      $('rxShare').setAttribute('aria-label',shareLabel);
      $('rxOpen').querySelector('span').textContent=tripLabel;
      $('rxOpen').title=tripLabel;
      $('rxOpen').setAttribute('aria-label',tripLabel);
      const back=tx('回地圖','Back to map','地図に戻る','지도로 돌아가기');
      $('en1Back').querySelector('span').textContent=back;
      $('en1Back').setAttribute('aria-label',back);
      $('rxShuffle').title=randomLabel;
      $('rxShuffle').setAttribute('aria-label',randomLabel);
    }
    rail=null;
    if (sheet.open)open(tab);
  }
  function tools(){
    if ($('rxTools') || !$('en1Back')) return;
    const box=el('div');box.id='rxTools';
    box.innerHTML=`<button id="rxDrive">${driveIcon}<span>${driveLabel}</span></button>
      <button id="rxShuffle" title="${randomLabel}" aria-label="${randomLabel}">${shuffle}</button>
      <button id="rxShare" title="${shareLabel}" aria-label="${shareLabel}">${shareIcon}<span>${shareLabel}</span></button>
      <button id="rxOpen" aria-label="${tripLabel}" title="${tripLabel}" aria-haspopup="dialog" aria-controls="rxSheet">${tripIcon}<span>${tripLabel}</span></button>`;
    box.append($('en1Back'));$('en1Ride').append(box);
    const zen=el('button');zen.id='rxZen';zen.onclick=toggleAmbient;
    const bound=el('div');bound.id='rxBound';
    $('en1Ride').append(bound,zen);
    $('rxDrive').onclick=drive;
    $('rxShare').onclick=share;
    if(window.RIDE_APP&&!RIDE_RELAY.home.app.drive)$('rxDrive').style.display='none'; // 舊版 App 接不了從月台上車後的「開車」
    $('rxOpen').onclick=()=>open('trip');
    $('rxShuffle').onclick=()=>tour?nextRide():change();
  }
  // 換車的畫面上寫接下來坐哪一班。還沒坐過車就先把外框建好
  function heading([no,way]){
    T.shell();tools();
    $('rxBound').replaceChildren(el('small','',no),el('b','',way));
  }
  // 這一刻坐在哪：系統.車次（捷運寫路線和第幾段）.時刻，跟著現在的後面加 now。
  function seatOf(s){
    const {line,leg}=s.frame.contentWindow.core90;
    return [...(s.train?[s.train.sys,s.train.train]:[line.id,leg]),Math.round(state.simSec),...(s.live?['now']:[])].join('.');
  }
  // 分享：別人點開就坐在這班車上。官方即時的捷運車再帶識別碼，才會是同一台。
  function share(){
    const s=T.snapshot();
    if(!s?.ready)return;
    const seat=seatOf(s)+(s.live&&s.hit?.core?'.'+s.hit.vehicleId:'');
    shareLink(PUBLIC_SHARE_BASE+'?join='+encodeURIComponent(seat).replace(/%3A/g,':'),
      tx(`我正在搭${s.label}，點連結一起坐`,'Ride this train with me','この列車に一緒に乗りませんか','이 열차에 같이 타요'),
      ()=>note(tx('已複製分享連結','Link copied','リンクをコピーしました','링크를 복사했습니다')));
  }
  // 開車：換玩家開正在坐的這班車。帶走現在的畫面與天氣，和回到這裡用的網址。
  async function drive(){
    const s=T.snapshot();
    if(busy||!s?.ready||s.seeking)return;
    if(loadRiding())return note(forbid);
    if(window.RIDE_APP)return RIDE_APP.post({type:'drive'}); // App 備好帳號與紀錄，再叫 RailRide.drive()
    busy=true;
    const here=location.href,back=new URL('./?aboard='+encodeURIComponent(seatOf(s)),here).href,shell=document.getElementById('en1Ride').classList;
    shell.add('rx-away');                                  // 先收掉按鈕和名牌再抄畫面，下一頁才接得上
    const {q,undo}=await window.RideDrive.seat(back);
    if(state.music?.enabled&&!state.music.audio.paused)try{localStorage.setItem('drive.music','1');}catch{}   // 正在放音樂就帶過去
    hinted();
    // 手機往回滑也回到這班車；瀏覽器把整頁留著的話，就接著坐、網址放回原樣
    addEventListener('pageshow',()=>{history.replaceState(history.state,'',here);shell.remove('rx-away');undo();busy=false;},{once:true});
    history.replaceState(history.state,'',back);
    location.href='./drive/?'+q;
  }
  // 第一次坐了十幾秒，指一下「開車」。
  const HINT='railisland.drive.hint';
  let rode=0,told=true;
  try{told=!!localStorage.getItem(HINT);}catch{}
  function hinted(){told=true;try{localStorage.setItem(HINT,'1');}catch{}}
  function offer(s){
    const b=$('rxDrive');
    if(!b)return;
    if(told||tour||!s.playing||sheet.open||++rode<40)return;
    hinted();
    const tip=el('span','',tx('這班車可以換你開！','You can drive this train!','この列車、運転できます！','이 열차, 직접 운전할 수 있어요!'));
    tip.id='rxTip';b.append(tip);
    setTimeout(()=>tip.remove(),7000);
  }
  // 從開車頁回來，或點了別人分享的網址（guest）：網址記著是哪班，地圖備好就接著坐。原本跟著現在的，車已經收班才回到那一刻。
  async function resume(guest,line,at,clock,live,...id){
    if(guest)rideCover(tx('正在進入列車視角','Boarding the train','列車視点に入っています','열차 시점으로 들어가는 중'));
    while(!state.ready)await new Promise(r=>setTimeout(r,200));
    if(state.group!=='all')selectGroup(GROUPS.find(g=>g.id==='all'),true);
    for(let i=0;i<30&&at.startsWith('xmas-sleigh')&&!state.xmasSleigh.recs.length;i++)await new Promise(r=>setTimeout(r,200));   // 雪橇的行程開機後才排出來
    const metro=metroAt(line,+at,+clock);
    let car=null;
    // 剛開頁：台鐵等第一份誤點，捷運等官方名冊，才知道車真正在哪、是哪一台
    for(let i=0;guest&&live&&i<30;i++){
      const cars=id.length&&metroCoreItemsForLine(lineOf(line))||[],v=cars.find(v=>String(v.vehicleId)===id.join('.'));
      if(v)car={ln:lineOf(line),core:true,systemId:v.systemId,vehicleId:v.vehicleId};
      if(id.length?cars.length:line!=='tra_sched'||state.livePolled)break;
      await new Promise(r=>setTimeout(r,200));
    }
    const follow=hit=>{
      if(hit)setFreqFollow(hit);
      else for(const tr of [...state.trains,...(state.xmasSleigh?.recs||[])].filter(x=>x.sys===line&&String(x.train)===at)){
        setFollow(tr,false,false,{keepNow:true});
        if(T.canEnter())break;
      }
      return T.canEnter();
    };
    if(!live||!(car&&follow(car))&&!follow(metro)){setSimSec(+clock);follow(metro);}
    if(guest&&!T.canEnter()){
      jumpToNow();document.documentElement.classList.remove('ride-cover');
      howtoYieldToWidget();
      showToast(tx('這班車今天沒有開','This train is not running today','この列車は本日運転していません','이 열차는 오늘 운행하지 않습니다'),{wrap:true});
      return;
    }
    if(!await T.enter())return;
    // 換頁之後還沒碰過畫面，有的瀏覽器先不出聲
    const {frame}=T.snapshot(),wake=()=>frame.__voice?.context.resume();
    for(const d of [document,frame.contentDocument])for(const type of ['touchend','click'])d.addEventListener(type,wake,{capture:true,once:true});
  }
  // 捷運沒有車次：同方向、那個時刻最靠近那一段的一班。
  const lineOf=id=>[...state.decoLines||[],...state.lines].find(l=>l._sys+'-'+l.id===id.slice(0,-2));
  function metroAt(id,leg,clock){
    const up=id.endsWith('a'),ln=lineOf(id),n=ln?.stations.length;
    const place=i=>up?i:ln.loop?(n-i)%n:n-1-i;
    let best=null,apart=Infinity;
    for(const tr of ln?._tt||[])for(let j=0;j+2<tr.length;j+=2){
      const a=place(tr[j]),next=place(tr[j+2]),b=ln.loop&&next===(a+1)%n?a+1:next;
      if(leg<a||leg>=b||ln.loop&&b-a>1)continue;
      const off=Math.abs(((tr[j+1]+(tr[j+3]-tr[j+1])*(leg-a+.5)/(b-a)-clock)%86400+129600)%86400-43200);
      if(off<apart){apart=off;best={ln,tr};}
    }
    return best;
  }
  function guideList(){
    list.append(el('p','rx-desc',tx('搭乘當天班表的列車，從推薦路段出發。放空模式會自動換車。','Start at the selected stop on today’s timetable. Ambient mode switches trains for you.','当日の時刻表で区間を再生します。鑑賞モードでは自動で別の列車に乗り換えます。','오늘 시간표에 맞춰 탑승합니다. 멍하니 보기에서는 자동으로 환승합니다.')));
    const row=(item,i)=>{
      const b=el('button','rx-recommend'), copy=el('span','rx-copy');
      b.dataset.route=item.key;
      b.style.setProperty('--rx-color',({tra_sched:'#4281a3',thsr_sched:'#e47731',afr_sched:'#c43535',tsc_sched:'#B07A2E',mrt:'#258572'})[item.sys]||item.color||'#9363a5');
      copy.append(el('span','rx-route',`${item.lineName} · ${item.title}`),
        el('b','',item.stops||`${stationName(item.from,item.sys)} → ${stationName(item.to,item.sys)}`),
        el('span','rx-reason',item.reason));
      b.append(el('span','rx-number',String(i+1).padStart(2,'0')),copy,el('span','','›'));
      b.onclick=()=>item.href?location.assign(item.href):change(item.key);
      list.append(b);
    };
    const rides=guide.list;
    rides.forEach(row);
    list.append(el('p','rx-desc',tx('下面這條只運甘蔗，不載客。台糖沒有公布時刻，這裡是示意，每年冬天到初春製糖時才有車跑。','The line below carries only sugar cane. Taiwan Sugar publishes no timetable, so times are illustrative. Trains run only in the winter milling season.','下の路線はサトウキビ専用で、旅客は乗れません。時刻は公表されておらず、ここではイメージです。列車が走るのは冬から早春の製糖期だけです。','아래 노선은 사탕수수만 나르며 승객은 탈 수 없어요. 시각표가 공개되지 않아 예시로 보여 드려요. 겨울부터 초봄 제당철에만 열차가 다녀요.')));
    guide.extras.forEach((item,i)=>row(item,rides.length+i));
  }
  // 這一站還能轉哪些線，算法和地圖的跟車卡同一支
  function transfers(s,i,name){
    try{
      const ln=s.hit?.ln,at=s.train?s.train.stops[i]:ln?.stations.find(x=>x.name===name);
      return at?(s.train?transferRoutesForStop(s.train,at):transferRoutesForMetro(ln,at)).map(transferRouteLabel):[];
    }catch{return [];}
  }
  function buildTrip(s){
    tripRows=[];
    list.style.setProperty('--rx-route',s.hit?.ln?.color||s.frame.contentWindow.core90?.line?.color||'var(--navy)');
    s.stops.forEach((x,i)=>{
      if (!x.stop) return;
      const b=el('button','rx-stop'),copy=el('span','rx-name'),wait=el('em'),change=transfers(s,i,x.name);
      copy.append(el('b','',station(s,x.name)));
      if(change.length)copy.append(el('small','',tx('轉 ','Change: ','乗換 ','환승 ')+change.join(tx('、',', ','・',', '))));
      b.append(el('i'),copy,wait,el('time','',fmt(x.arr,false)));
      b.onclick=()=>seek(x.arr);
      b.dataset.sec=x.arr;
      tripRows.push({b,x,wait}); list.append(b);
    });
    tripRows[0]?.b.classList.add('rx-first');tripRows.at(-1)?.b.classList.add('rx-end');
    if(tripRows.length>1){tripCar=el('i','rx-car');list.append(tripCar);}else tripCar=null;
    const now=el('button','',tx('回地圖看現在','Live map','現在の地図に戻る','현재 지도로 돌아가기'));
    now.id='rxNow';now.onclick=()=>leave('now');list.append(now);
    range.disabled=!s.seekable;
    if(s.seekable) bounds(range,s);
    playing=null;
  }
  function open(which){
    if (busy) return;
    const s=T.snapshot();
    if (s&&!s.ready) return;
    tab=s?which:'guide';
    sheet.querySelector('.rx-tabs').hidden=!s;
    for(const b of sheet.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed',String(tab===b.dataset.tab));
    sheet.querySelector('.rx-summary').hidden=tab!=='trip';
    $('rxTitle').textContent=s?title:`${guideLabel} · ${guide.list.length+guide.extras.length}`;
    $('rxMessage').textContent='';
    $('rxAmbient').textContent=ambientLabel();
    $('rxAmbient').setAttribute('aria-pressed',String(!!tour));
    list.replaceChildren();
    if (tab==='guide') guideList();
    if (tab==='trip') buildTrip(s);
    if (tab==='settings') settings(s);
    if (!sheet.open) sheet.showModal();
    list.scrollTop=sheet.scrollTop=0;
    if (tab==='trip') {
      updateTrip(s);
      const focus=list.querySelector('[aria-current=true]');
      if(focus) list.scrollTop=Math.max(0,focus.offsetTop-55);
    }
  }
  function updateTrip(s) {
    const sec=drag===range?+range.value:s.sec;
    const next=nextAt(s,sec);
    $('rxStatus').textContent=station(s,next?.name||s.next)||s.label;
    $('rxClock').textContent=fmt(sec);
    if (drag!==range && s.seekable) range.value=sec;
    if (s.seekable) range.setAttribute('aria-valuetext',readout(s,sec));
    const at=tripRows.findIndex(a=>a.x===next);
    tripRows.forEach(({x,b,wait},i)=>{
      b.classList.toggle('rx-past',x.dep<sec);
      const left=Math.ceil((x.arr-sec)/60);
      const text=left>0?left<100?tx(`${left} 分`,`${left} min`,`${left} 分`,`${left}분`):'':x.dep>sec&&i<tripRows.length-1?tx('停靠中','At stop','停車中','정차 중'):'';
      if(wait.textContent!==text)wait.textContent=text;
      if (i===at) b.setAttribute('aria-current','true'); else b.removeAttribute('aria-current');
    });
    if(tripCar){ // 列車現在在哪兩站之間
      const {i,f}=window.RideStrip.spot(tripRows.map(r=>r.x),sec),mid=r=>r.b.offsetTop+r.b.offsetHeight/2,a=mid(tripRows[i]),b=tripRows[i+1]?mid(tripRows[i+1]):a;
      tripRows.forEach((r,n)=>r.b.classList.toggle('rx-from',n===i));
      tripCar.style.transform=`translateY(${Math.round(a+(b-a)*f)}px)`;
    }
    $('rxPrev').disabled=!s.seekable||!tripRows.some(a=>a.x.arr<sec-.5);
    $('rxNext').disabled=!s.seekable||!tripRows.some(a=>a.x.arr>sec+.5);
    play.disabled=!s.seekable&&s.live;
    for (const button of sheet.querySelectorAll('[data-rate]')) {
      button.disabled=!s.seekable||s.seeking;
      button.setAttribute('aria-pressed',String(s.rate===Number(button.dataset.rate)));
    }
    if (playing!==s.playing) {
      playing=s.playing;
      play.innerHTML=icon(playing?'M8 5v14m8-14v14':'M6 4v16l13-8z');
      play.setAttribute('aria-label',playing?tx('暫停','Pause','一時停止','일시 정지'):tx('播放','Play','再生','재생'));
    }
    $('rxHint').textContent=s.waiting?waitingText():!s.seekable?tx('這班車沒有完整時刻表。','No full timetable for this train.','時刻表がありません。','전체 시간표가 없습니다.'):
      s.approximate?approx:s.live?tx('暫停、跳段或快轉會切換到班表模擬。','Pause, seek or change speed to use the timetable.','一時停止・移動・早送りで時刻表再生になります。','정지, 이동 또는 배속 시 시간표로 재생합니다.'):s.rate>1?
      tx('快轉使用班表模擬，部分播報可能略過。','Fast playback follows the timetable and may skip announcements.','早送りは時刻表再生になり、一部の放送を省略します。','배속 재생 시 시간표로 전환되며 일부 안내가 생략될 수 있습니다.'):
      tx('班表模擬 · 拖曳時間軸或點站名跳到該站','Timetable · Drag or tap a stop to jump','時刻表再生 · バーか駅名で移動','시간표 재생 · 막대를 끌거나 역을 선택하세요');
  }
  function seek(sec) {
    if (loadRiding()) return note(forbid);
    if(tour) {tour.until=null; tour.elapsed=tour.over=0;}
    selected=null;
    return T.seek(sec);
  }
  function step(dir){
    const s=T.snapshot(); if(!s) return;
    const row=(dir===1?tripRows:tripRows.slice().reverse()).find(a=>(a.x.arr-s.sec)*dir>.5);
    if(row)seek(row.x.arr);
  }
  async function setRate(value) {
    if(loadRiding())return note(forbid);
    const ok=await T.rate(value);
    if(ok&&sheet.open)$('rxMessage').textContent='';
    if(!ok&&T.snapshot()?.ready)note(tx('請等列車就緒再調整速度。','Wait for the train to load.','列車の準備をお待ちください。','열차 준비를 기다려 주세요.'));
  }
  for(const b of sheet.querySelectorAll('[data-rate]')) b.onclick=()=>setRate(+b.dataset.rate);
  $('rxPrev').onclick=()=>step(-1); $('rxNext').onclick=()=>step(1);
  play.onclick=async()=>{
    const s=T.snapshot();if(!s||loadRiding()) return note(forbid);
    if (!s.playing && s.sec>=s.end) await seek(s.start);
    if (T.snapshot()?.frame===s.frame) T.play(!s.playing);
  };
  $('rxClose').onclick=()=>sheet.close();
  $('rxRandom').onclick=()=>tour?nextRide():change();
  for(const b of sheet.querySelectorAll('[data-tab]')) b.onclick=()=>open(b.dataset.tab);
  sheet.onclick=e=>{
    if(e.target!==sheet) return;
    const r=sheet.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close();
  };
  sheet.addEventListener('close',()=>{if(!sheet.open){drag=null;tripRows=[];}});
  sheet.addEventListener('keydown',e=>e.stopPropagation());

  function details(s,extra){
    const controls=el('div','rx-links');
    if (s.train && !isPlayTrain(s.train)) {
      const fav=el('button');fav.id='rxFav';
      const paint=()=>{
        const on=isFav(String(s.train.train),s.train.sys);
        fav.textContent=t(on?'移除最愛':'加入最愛');
        fav.setAttribute('aria-pressed',String(on));
      };
      paint();fav.onclick=()=>{toggleFav(s.train);paint();};
      controls.append(fav);
    }
    if (s.sys==='tra_sched'){
      const intro=el('button','',t('站介紹')); intro.id='rxIntro';
      intro.setAttribute('aria-pressed',String(state.stnIntro));
      intro.onclick=()=>{
        $('introBtn').click();
        intro.setAttribute('aria-pressed',String(state.stnIntro));
        showIntro(T.snapshot());
      };
      controls.append(intro);
    }
    if (s.train) {
      const chart=el('canvas'); chart.id='rxSpark';
      chart.setAttribute('aria-label',t('全程速度曲線'));
      const toggle=el('button','',t('全程速度曲線'));
      chart.hidden=true;
      toggle.setAttribute('aria-pressed','false');
      toggle.onclick=()=>{
        chart.hidden=!chart.hidden;
        toggle.setAttribute('aria-pressed',String(!chart.hidden));
        syncSettings();
      };
      controls.append(toggle);
      extra.append(controls,chart);
    } else extra.append(controls);
  }
  let introKey;
  function showIntro(s){
    const st=state.stnIntro && s?.sys==='tra_sched' && s.stops.find(x=>x.stop&&s.sec>=x.arr && s.sec<x.dep);
    if (st===introKey)return;
    introKey=st;
    $('rxStation')?.remove();
    if(!st)return;
    const text=stationIntroText(st.name);
    if (!text)return;
    const box=el('aside');box.id='rxStation';
    box.append(el('b','',station(s,st.name)));
    const body=el('div');body.innerHTML=text;
    box.append(body);$('en1Ride').append(box);
    box.onclick=()=>box.remove();
  }
  function showLevel(input,value) {
    const percent=Math.max(0,Math.min(+input.max,Math.round(value*100)));
    const text=percent+'%';
    if(input.valueAsNumber!==percent)input.value=String(percent);
    if(input.getAttribute('aria-valuetext')===text)return;
    input.setAttribute('aria-valuetext',text);
    input.style.setProperty('--rx-level',percent/input.max*100+'%');
    input.nextElementSibling.textContent=text;
  }
  function syncLevels(){
    const levels=$('rxLevels');
    if(!levels)return;
    for(const input of levels.querySelectorAll('input')){
      const key=input.dataset.mix;
      if(window.RideMix)showLevel(input,window.RideMix.get(key));
      else if(key==='music')showLevel(input,Number($('musicVol').value)/100);
    }
  }
  window.addEventListener('ride-mix-change',syncLevels);
  function volumes(){
    const levels=el('div');
    levels.id='rxLevels';
    levels.setAttribute('role','group');
    levels.setAttribute('aria-labelledby','rxLevelsTitle');
    const title=el('b','',tx('音量','Volume','音量','음량'));
    title.id='rxLevelsTitle';
    const deviceVolume=document.body.classList.contains('music-volume-unavailable');
    const head=el('div','rx-level-head');
    head.append(title);
    if(window.RideMix&&!deviceVolume){
      const hint=el('span','',tx('語音包含到站播報和故事','Voice covers announcements and stories','音声は駅のアナウンスと物語が対象です','음성은 도착 안내 방송과 이야기에 적용됩니다'));
      hint.id='rxVoiceInfo';
      head.append(hint);
    }
    levels.append(head);
    for(const [key,id,label,name] of [
      ['voice','rxVoiceVol',tx('語音','Voice','音声','음성'),tx('語音音量','Voice volume','音声の音量','음성 음량')],
      ['music','rxVol',tx('音樂','Music','音楽','음악'),tx('音樂音量','Music volume','音楽の音量','음악 음량')],
      ['train','rxTrainVol',tx('車廂環境音','Train','走行音','열차 소리'),tx('車廂環境音音量','Train volume','走行音の音量','열차 소리 음량')]
    ]){
      if((!window.RideMix&&key!=='music')||(key==='music'&&deviceVolume))continue;
      const row=el('label','rx-volume'),input=el('input'),readout=el('span','rx-percent');
      Object.assign(input,{id,type:'range',min:'0',max:String(100*(window.RideMix?.top?.(key)??1)),step:'1'});
      input.dataset.mix=key;
      input.setAttribute('aria-label',name);
      if(key==='voice')input.setAttribute('aria-describedby',deviceVolume?'rxDeviceVolume':'rxVoiceInfo');
      readout.setAttribute('aria-hidden','true');
      input.oninput=()=>{
        const value=input.valueAsNumber/100;
        showLevel(input,value);
        if(window.RideMix)window.RideMix.set(key,value);
        else {
          $('musicVol').value=input.value;
          $('musicVol').dispatchEvent(new Event('input',{bubbles:true}));
        }
      };
      row.append(el('span','',label),input,readout);
      levels.append(row);
    }
    if(deviceVolume){
      const hint=el('p','rx-desc',tx(
        '語音只調整播報。音樂和故事請用裝置音量鍵。',
        'Voice adjusts station announcements only. Use your device’s volume buttons for music and stories.',
        '音声は駅のアナウンスのみ調整できます。音楽と物語は端末の音量ボタンで調整してください。',
        '음성은 도착 안내 방송에만 적용됩니다. 음악과 이야기는 기기의 음량 버튼으로 조절하세요.'
      ));
      hint.id='rxDeviceVolume';
      levels.append(hint);
    }
    return levels;
  }
  // 臺南段看哪一份：現在的地下線，或切換前的地面線
  function tainan(s){
    const R=window.RideTainan;
    if(!s.train||!R?.passes(s.train))return;
    const box=el('div','rx-set'),row=el('div','rx-music');
    box.id='rxTainan';
    for(const [ground,label] of [[false,tx('地下線（現在）','Underground (today)','地下線（現在）','지하선(현재)')],[true,tx('地面線（切換前）','Surface (before)','地上線（切替前）','지상선(전환 전)')]]){
      const b=el('button','',label);
      b.setAttribute('aria-pressed',String(R.ground===ground));
      b.onclick=async()=>{
        if(busy||R.ground===ground)return;
        if(loadRiding())return note(forbid);
        busy=true;R.ground=ground;sheet.close();
        try{await T.again();}finally{busy=false;}
      };
      row.append(b);
    }
    box.append(el('b','',tx('臺南路段','Tainan section','台南区間','타이난 구간')),row,el('p','rx-desc',tx(
      '2026 年 10 月 17 日起列車改走地下。地面線是切換前的路線。',
      'Trains moved underground on 17 October 2026. The surface line is the route used before that.',
      '2026年10月17日から列車は地下を走ります。地上線は切替前の路線です。',
      '2026년 10월 17일부터 열차는 지하로 다닙니다. 지상선은 전환 전 노선입니다.')));
    list.append(box);
  }
  function settings(s){
    const stories=el('div'); stories.id='rxStories';
    const music=el('div','rx-set');
    music.innerHTML=`<div class="rx-music"><button id="rxMusic"></button>
      <button id="rxSkip">${tx('下一首','Next song','次の曲','다음 곡')}</button>
      <button id="rxPlaylist">${tx('配樂情境','Playlist','選曲','재생목록')}</button></div>`;
    music.firstElementChild.hidden=!!$('musicCtl')?.hidden;
    music.prepend(volumes());
    tainan(s);
    list.append(weather,quality,music,stories);
    syncLevels();
    $('rxMusic').onclick=()=>$('musicBtn').click();
    $('rxSkip').onclick=()=>$('musicNextBtn').click();
    $('rxPlaylist').onclick=()=>{
      sheet.close();
      $('musicPlModal').classList.add('rx-over');
      $('musicPlBtn').click();
    };
    const extra=el('div','rx-set');
    extra.append(el('b','',tx('跟車資訊','Train details','列車情報','열차 정보')),el('p','rx-desc',s.label));
    details(s,extra);
    const actions=el('div','rx-links');
    for(const id of ['fpBus','fpNotify','fpRide','fpTripShare','tcDelayHist']){
      const source=$(id);
      if(!s.train||!source||source.hidden||source.disabled||source.style.display==='none')continue;
      const b=el('button','',source.textContent.trim().replace(/^↗\s*/, '')+' ↗');
      b.onclick=()=>leave(id);
      actions.append(b);
    }
    if(actions.childElementCount)extra.append(el('p','rx-desc',tx('以下服務在地圖開啟。','These open on the map.','地図で開きます。','지도에서 열립니다.')),actions);
    const end=el('button','rx-end',tx('結束跟車','Stop following','追跡を終了','따라가기 종료'));
    end.onclick=()=>leave('end');
    extra.append(end);list.append(extra);
    window.RideStories?.mount(stories,s);
    syncSettings();
  }
  function syncSettings() {
    const chart=$('rxSpark');
    if (chart&&!chart.hidden) {
      const s=T.snapshot();
      if (s?.train)drawSpark(s.train,s.sec,chart);
    }
    const m=state.music, b=$('rxMusic');
    if(!m||!b)return;
    const active=m.enabled&&!m.audio.paused;
    setText(b,active?tx('暫停音樂','Pause music','音楽停止','음악 정지'):tx('播放音樂','Play music','音楽再生','음악 재생'));
    b.setAttribute('aria-pressed',String(active));
    if(!window.RideMix&&document.activeElement!==$('rxVol'))syncLevels();
  }

  // 跟車只允許同一份班表跳時。原車包的里程尺會自行換段，在地圖內改用時間尺。
  function bounds(input,s){input.min=Math.floor(s.start);input.max=Math.ceil(s.end);}
  function wire(input){
    let pointer=null;
    const clear=()=>{pointer=null;if(drag===input){drag=null;toast.hidden=true;input.rendered=null;}};
    const stop=e=>e.stopPropagation();
    for(const type of ['click','mousedown','keydown','keyup','touchstart','touchmove','touchend'])input.addEventListener(type,stop);
    // iOS 的原生滑桿在滑塊外輕點不一定會移動。手指和滑鼠都用相同的比例換算。
    function preview(e){
      const r=input.getBoundingClientRect();
      const p=Math.max(0,Math.min(1,(e.clientX-r.left-9)/Math.max(1,r.width-18)));
      input.value=Math.round(+input.min+p*(input.max-input.min));
      input.oninput();
    }
    input.onpointerdown=e=>{
      stop(e);
      if(!e.isPrimary||e.button!==0)return;
      e.preventDefault();
      input.focus({preventScroll:true});
      pointer=e.pointerId;
      input.setPointerCapture(pointer);
      preview(e);
    };
    input.onpointermove=e=>{stop(e);if(e.pointerId===pointer)preview(e);};
    input.onpointerup=e=>{
      stop(e);
      if(e.pointerId!==pointer)return;
      preview(e);input.onchange(e);
    };
    input.onpointercancel=e=>{stop(e);if(e.pointerId===pointer)clear();};
    input.onlostpointercapture=e=>{if(e.pointerId===pointer)clear();};
    input.addEventListener('blur',clear);
    input.oninput=()=>{
      const s=T.snapshot();if(!s) return;
      drag=input;
      if(input===range) updateTrip(s);
      else {
        paint(input,s,+input.value);
        note(`${readout(s,+input.value)}${s.approximate?' · '+approx:''}`,0);
      }
    };
    input.onchange=e=>{
      stop(e);clear();
      const s=T.snapshot();
      if (s?.ready && (input===range||input.ownerDocument===s.frame.contentDocument)) seek(+input.value);
    };
  }
  wire(range);
  function paint(input,s,sec){
    const pct=Math.max(0,Math.min(100,(sec-s.start)/(s.end-s.start)*100));
    input.style.setProperty('--done',pct+'%');
    input.setAttribute('aria-valuetext',readout(s,sec));
  }
  // 車上控制跟著網站外觀，縮圖畫布仍由行車光照決定。僅在切換車包或主題時同步。
  function themeControls(d) {
    const theme=document.documentElement.dataset.theme || 'light';
    d.documentElement.dataset.theme=theme; // 車上頁面自己的紙牌與小地圖照這個換色
    d.documentElement.style.setProperty('--rx-tools',($('rxTools')?.offsetWidth??140)+8+'px');
    let css=d.getElementById('rxMapStyle');
    if (css?.dataset.theme===theme) return;
    if (!css) {
      css=d.createElement('style');css.id='rxMapStyle';d.head.append(css);
    }
    css.dataset.theme=theme;
    const root=getComputedStyle(document.documentElement);
    const palette=['paper','line','navy','on-navy','bg-stage','ink-strong','muted','red','warn-ink','shadow-1','font']
      .map(k=>'--rx-'+k+':'+root.getPropertyValue('--'+k)).join(';');
    css.textContent=`
      #mm1,#mm1open,#rideTop50,#controls,#views19{${palette}}
      body #mm1,body #mm1open,#rideTop50 #hint,#rideTop50 #l90left,#rideTop50 #storyCaption,
      body #controls,body #views19{
        background:var(--rx-paper);color:var(--rx-ink-strong);border-color:var(--rx-line);box-shadow:var(--rx-shadow-1);font-family:var(--rx-font)}
      #rideTop50 #scope,#rideTop50 #storyPage{color:var(--rx-muted)}
      #rideTop50 #hint b{color:var(--rx-warn-ink);border-color:var(--rx-line)}
      #rideTop50 #storyCaption>div,#rideTop50 #l90left{color:var(--rx-navy)}
      html.rear90 #rideTop50 #l90next::after{color:var(--rx-navy);border-color:currentColor;background:var(--rx-paper)}
      body #controls #speed{color:var(--rx-ink-strong)}
      #controls button,#views19 button{color:var(--rx-navy);border-radius:8px}
      #controls button:hover,#views19 button:hover{background:var(--rx-bg-stage)}
      #controls button[aria-pressed=true],#views19 button[aria-pressed=true]{color:var(--hd-ink);background:var(--hd);box-shadow:none}
      #controls button:focus-visible,#views19 button:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
      @media(max-width:560px) and (orientation:portrait){
        body.s22ride #views19{background:none;box-shadow:none}}

      /* 上面那一排讓出工具列的寬度；直拿時「開車」在第二排，字幕從它下面開始 */
      @media(min-width:961px) and (min-height:641px){body.s22ride.a21keys #rideTop50{padding-right:var(--rx-tools)}}
      @media(min-width:561px) and (max-width:960px),(min-width:561px) and (max-height:640px){
        body.s22ride.a21keys #rideTop50{grid-template-columns:clamp(168px,24vw,210px) minmax(0,1fr) var(--rx-tools)}}
      @media(max-width:560px) and (orientation:portrait){
        body.s22ride #rideTop50{grid-template-areas:"station tools" "info tools" "caption caption"}
        body.s22ride.clear #rideTop50{grid-template-areas:"info tools" "caption caption"}
        body.s22ride #rideTop50::after{content:"";grid-area:tools;height:98px}
        body.s22ride #info50{flex-wrap:wrap}}

      body #mm1 .hud,body #mm1open{color:var(--rx-ink-strong);text-shadow:none;font-family:var(--rx-font)}
      body #mm1open{border-radius:12px}
      body #mm1 .row>button{font-family:var(--rx-font);font-weight:700;background:var(--rx-paper);color:var(--rx-navy);border-color:var(--rx-line);border-radius:8px}
      body #mm1 .row>button:disabled{opacity:.5}
      body #mm1 .row>button:hover,body #mm1open:hover{background:var(--rx-bg-stage)}
      body #mm1 .row>button[aria-pressed=true],body #mm1 .row>button:active{background:var(--rx-navy);color:var(--rx-on-navy);border-color:var(--rx-navy)}
      body #mm1 .row>button:focus-visible,body #mm1open:focus-visible{outline:2px solid currentColor;outline-offset:-4px}`;
  }
  // 路程條畫在 strip.js；這裡給它跳站的方法，和鍵盤、報讀用的時間滑桿。
  function timeline(s) {
    const d=s.frame.contentDocument;
    if(!d?.getElementById('l90bar'))return;
    const P=window.RidePlatform,alight=(name,dry)=>!!P?.alight?.(name,dry),goal=()=>P?.alight?.goal()||''; // 坐到那一站下車
    if(!s.seekable)return window.RideStrip.sync(s,{alight,goal});
    if(!rail?.isConnected || rail.ownerDocument!==d || rail.stops!==s.stops){
      rail=d.createElement('input');rail.id='rxSeek';rail.type='range';rail.step=1;
      rail.stops=s.stops;rail.setAttribute('aria-label',progress);
      bounds(rail,s);wire(rail);
    }
    window.RideStrip.sync(s,{seek,key:rail,alight,goal,tell:s.ready&&!tour&&!state.ambient&&!d.body.classList.contains('clear')});
    if (drag!==rail && rail.rendered!==Math.floor(s.sec)) {
      rail.rendered=Math.floor(s.sec);rail.value=s.sec;paint(rail,s,s.sec);
    }
  }
  async function leave(action){
    if (busy) return;
    busy=true;
    try{
      sheet.close();
      if (tour) setAmbient(false);
      await T.exit();
      if (action==='now'||action==='end') {
        state._preAmbient=null;
        if(state.followTrain) clearFollow();
        if(state.freqFollow) clearFreqFollow();
        if(action==='now'){jumpToNow();setPlaying(true);}
      } else {restoreAmbient();$(action)?.click();}
    } finally {busy=false;}
  }
  // 推薦路線上車後念一句介紹，接在站名廣播的聲道上，音量和「有聲」開關都跟它。
  // 上車 8 秒內、而且下一則站名廣播前念得完，才開口。抓不到錄音，或中途暫停、靜音、跳段、變速、下車，就不念。
  let opening=null;
  function stopOpening(){
    clearInterval(opening?.timer);
    try{if(opening?.frame)opening.frame.contentWindow.rideVoiceBusy=false;}catch{}
    opening?.gain?.disconnect();
    opening=null;
  }
  function loadOpening(key){
    const stories=window.RailStoriesUI?.ride;
    if(!stories)return;
    const lang=stories.settings().voice;
    stories.close();
    const url='https://tiles.railisland.tw/rail-follow/ride/'+lang+'_'+window.RailStories.defaultVoice(lang)+'/'+key+'.m4a';
    opening={file:fetch(url).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)};
  }
  function playOpening(frame){
    const o=opening,out=frame.__voice,w=frame.contentWindow,until=performance.now()+8000;
    o.frame=frame;
    o.file.then(data=>out.context.decodeAudioData(data)).then(b=>{o.buffer=b;},()=>{if(opening===o)stopOpening();});
    o.timer=setInterval(()=>{
      const s=T.snapshot(),voice=w.ride?.voice;
      const clear=s?.frame===frame&&s.playing&&!s.seeking&&s.rate===1&&
        voice?.playing&&!voice.active&&!voice.muted&&out?.context.state==='running';
      if(o.gain){if(!clear)stopOpening();return;}
      if(s?.frame!==frame||performance.now()>until)return stopOpening();
      if(!o.buffer||!clear||(voice.status!=='not-applicable'&&voice.cue-w.core90.t<o.buffer.duration+1))return;
      const source=out.context.createBufferSource();
      o.gain=out.context.createGain();
      o.gain.gain.value=w.traAnnouncementGain?.(o.buffer)??.89;
      source.buffer=o.buffer;
      source.connect(o.gain).connect(out);
      source.onended=()=>{if(opening===o)stopOpening();};
      source.start();
      w.rideVoiceBusy=true; // 離站播報等這句念完
    },100);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopOpening();});
  // 站名播報與沿線故事不疊在一起：離站那句念完才開始新故事；念到一半的故事在播報開口時停住，播報完接著念。
  function cabVoice(){
    try{return T.snapshot()?.frame?.contentWindow?.ride?.voice;}catch{return null;}
  }
  function announcing(){const v=cabVoice();return !!(v?.active||v?.departing);}
  setInterval(()=>window.RailStoriesUI?.ride?.hold(!!cabVoice()?.active),80);
  // 放空換車：留住上一班車的最後一格，寫上下一班去哪，新車備好才淡掉。抄不到畫面就回傳 null。
  async function lastFrame(item){
    const P=window.RidePlatform,pic=await P?.still(T.snapshot().frame.contentWindow);
    if(!pic)return null;
    const next=bound(item),box=el('div','rx-last'),text=el('p');
    text.append(el('small','',next[0]),el('b','',next[1]));
    box.append(pic,text);box.style.opacity=0;
    $('en1Ride').append(box);document.body.classList.add('rx-swap');
    await P.melt(box,1,300);
    const since=performance.now();
    return {door:()=>({...P.pack(pic),next}),async lift(now){
      if(!now)await new Promise(ok=>setTimeout(ok,Math.max(450,2000-performance.now()+since))); // 下一班去哪要來得及看完
      await P.melt(box,0,now?200:700);
      box.remove();document.body.classList.remove('rx-swap');
    }};
  }
  const bound=item=>[item.lineName,`${stationName(item.from,item.sys)} → ${stationName(item.to,item.sys)}`];
  async function change(key,auto=false) {
    if(busy)return;
    const old=T.snapshot(),eyes=old?.frame.contentWindow.views19,camera=eyes?.choice || eyes?.current || tour?.view || 'front';
    const zen=!!(tour&&auto&&old?.ready);
    // 只載一個系統的頁面（entry.js 的 relay）換到別的系統，要整頁重開
    if(T.transfer&&old&&!loadRiding()){
      const line=lineNow(),item=key?guide.list.find(x=>x.key===key):anyOf(guide.list.filter(x=>x.line!==line));
      if(away(item)){
        busy=true;sheet.close();
        const last=zen?await lastFrame(item):null;
        if(state._preAmbient)if(tour)state._preAmbient.stay=false;else state._preAmbient=null;
        if(await T.transfer(item.sys,key,!!tour,camera,last?.door())===false){last?.lift(true);busy=false;}
        return;
      }
    }
    if(loadRiding()||!state.ready || (key&&!guide.resolve(key))){
      if(tour&&auto)setAmbient(false,true);
      return note(loadRiding()?forbid:unavailable);
    }
    busy=true;
    stopOpening();
    sheet.close();
    const before=tour;
    let last=null;
    try {
      if (state.ambient&&!tour) setAmbient(false);
      if (!tour) state._preAmbient=null; // 自己另外選了車，下車就跟這一班
      const item=zen&&guide.list.find(x=>x.key===key);
      last=item?await lastFrame(item):null;
      const first=!old&&tour&&guide.list.find(x=>x.key===key); // 從月台換過來的第一班：畫面已經蓋住，寫上去哪
      if(first)heading(bound(first));
      // 換車要先停住舊車，車窗頁會順手把控制列叫回來。淡出時整組先收，不讓它閃一下。
      const leaving=item&&!last?old.frame.contentDocument.body.classList:null;
      if(leaving){
        leaving.add('rx-leave');heading(bound(item));
      }
      if(before && tour!==before)return;
      if(old) await T.exit(!!last);
      leaving?.remove('rx-leave');
      if(before && tour!==before)return;
      setSpeed(1);
      const ticket=key?guide.follow(key):guide.followRandom(old);
      if (!ticket||!T.canEnter()) { note(unavailable);return; }
      if(key)loadOpening(key);
      setPlaying(true);
      const ok=await T.enter(camera,null,!!last);
      const s=T.snapshot();
      if(!ok||!s?.ready)return;
      // 換車不換座位。這班車沒有同一個位子，車廂裡的還是坐車廂，其他的看前方
      const views=s.frame.contentWindow.views19;
      if (views && views.choice!==camera && !views.select(camera) && !(/left|right/.test(camera)&&views.select('salon'))) views.select('front');
      selected=key?{frame:s.frame,until:ticket.arrSec}:null;
      if(opening)playOpening(s.frame);
      if(tour) {
        if(state._preAmbient)state._preAmbient.stay=false;
        resetTour(s);
        s.frame.contentDocument.body.classList.toggle('rx-arrive',auto);
        zenApply(s);
      }
    } finally {
      busy=false;
      const here=T.snapshot();
      if(!opening?.frame)stopOpening();
      if(tour && !here?.ready)setAmbient(false,true);
      if(!here){zenDrop();if(!state.ambient)restoreAmbient();}
      last?.lift(!here);
    }
  }
  // 車窗頁 3.8 秒沒動作會在 body 加 clear，只收控制列。放空時連路線圖、示意列和右上按鈕一起收，沿線故事的字幕留著。
  // 自動換上的下一班只先亮出車次與站名（rx-arrive），點風景或動滑鼠才叫回全部。
  const ZEN=`:is(#mm1,#mm1open,#info50){transition:opacity .4s,visibility .4s}
    body.rx-tour:is(.clear,.rx-arrive) :is(#mm1,#mm1open,#info50),body.rx-tour.rx-arrive :is(footer,#views19,#tools){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
    body.rx-tour :is(footer,#views19,#tools){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
    body.rx-leave :is(#rideTop50,#mm1,#mm1open,footer,#views19){opacity:0!important;visibility:hidden!important;transition:none!important}
    body.rx-tour.clear,body.rx-tour.clear *{cursor:none!important}`;
  let zenDoc=null;
  const zenWatch=new MutationObserver(zenSync);
  function zenSync(){
    const c=zenDoc?.body.classList;
    // classList 沒改到東西也會觸發監看，先確認有才移，不然會繞成無窮迴圈。
    if(c?.contains('clear')&&c.contains('rx-arrive'))c.remove('rx-arrive');
    document.body.classList.toggle('rx-clear',!!c?.contains('clear'));
    document.body.classList.toggle('rx-arrive',!!c?.contains('rx-arrive'));
  }
  // 下車後不再指著那一頁，不然整頁的記憶體要等下次上車才放得掉。先同步一次，外層的狀態才會停在下車那一刻。
  function zenDrop(){
    if(!zenDoc)return;
    zenSync();zenWatch.disconnect();zenDoc=null;
  }
  function zenApply(s){
    const d=s.frame.contentDocument, zen=$('rxZen');
    if(zenDoc!==d){
      zenWatch.disconnect();zenDoc=d;
      if(!d.getElementById('rxZenCss')){
        const css=d.createElement('style');css.id='rxZenCss';css.textContent=ZEN;d.head.append(css);
        d.addEventListener('pointerdown',()=>d.body.classList.remove('rx-arrive'),true);
        d.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))d.body.classList.remove('rx-arrive');},true);
      }
      zenWatch.observe(d.body,{attributes:true,attributeFilter:['class']});
      zenSync();
    }
    if(d.body.classList.contains('rx-tour')!==!!tour)d.body.classList.toggle('rx-tour',!!tour);
    if(!zen)return;
    const label=ambientLabel(), bar=d.getElementById('controls')?.getBoundingClientRect();
    if(zen.textContent!==label)zen.textContent=label;
    zen.setAttribute('aria-pressed',String(!!tour));
    if(!bar?.height)return;
    // 控制列左邊有空位就排同一列，手機沒有空位才放到它上面。
    const w=zen.offsetWidth, side=bar.left>=w+20;
    zen.style.left=side?Math.round(bar.left-w-8)+'px':'';
    zen.style.bottom=Math.round(s.frame.clientHeight-(side?(bar.top+bar.bottom+zen.offsetHeight)/2:bar.top-8))+'px';
    // 手機直拿時右上角放不下，分享排在放空鈕旁邊（見 explore.css）
    const share=$('rxShare');
    share.style.setProperty('--x',zen.offsetLeft+w+8+'px');share.style.setProperty('--y',zen.style.bottom);
    share.style.display=isMyTrain(s.train)||window.RIDE_APP&&!navigator.share?'none':''; // 自製列車別人那裡沒有
  }
  function stopTour(){
    if(tour?.next)T.stage(null);
    tour=null;
    document.body.classList.remove('rx-tour');
    zenDoc?.body?.classList.remove('rx-tour','rx-arrive');
  }
  function resetTour(s){
    document.body.classList.add('rx-tour');
    tour.elapsed=tour.over=0;tour.last=performance.now();
    tour.until=selected?.frame===s.frame && selected.until>s.sec ? selected.until:null;
  }
  const lineNow=()=>T.snapshot()?.frame.contentWindow.core90?.line?.id?.slice(0,-2);
  const anyOf=x=>x[Math.floor(Math.random()*x.length)];
  const away=x=>T.transfer&&!state.systems.some(y=>y.id===x.sys);
  // 整頁重開後接著上車
  let first={};
  async function arrive({key,tour:auto,view}){
    if(!auto)return change(key);
    first={item:guide.list.find(x=>x.key===key),view};
    setAmbientStyle('train');setAmbient(true);
    while(busy)await new Promise(ok=>setTimeout(ok,100));
  }
  function pickRide(){
    const current=lineNow();
    if(!tour.queue.length){
      const bag=guide.list.slice();
      while(bag.length)tour.queue.push(bag.splice(Math.floor(Math.random()*bag.length),1)[0]);
    }
    const i=tour.queue.findIndex(x=>x.line!==current&&(current&&away(x)||guide.resolve(x.key)));
    return tour.queue.splice(i<0?0:i,1)[0];
  }
  function nextRide(){
    const next=tour.next||pickRide();
    tour.next=null;
    return change(next.key,true);
  }
  // 電腦在背後先載好下一班；手機記憶體不夠，不先載。
  function prepare(s){
    const now=performance.now();
    if(tour.asked>now)return tour.state;
    tour.asked=now+1000;
    tour.next||=pickRide();
    const ride=guide.resolve(tour.next.key),eyes=s.frame.contentWindow.views19;
    tour.state=ride?T.stage(ride.train?{train:ride.train}:ride.hit,ride.depSec+.1,{next:true,view:eyes?.choice||eyes?.current}):'';
    if(!tour.state)tour.next=null; // 這班載不到，下次換一班試
    return tour.state;
  }
  // 坐滿五分鐘（推薦路線要坐完那一段），到站停好、下一班也備好了才換；沒備好就繼續坐。手機坐到終點。
  const SIT=300;
  function settle(s){
    const left=s.end-s.sec,roomy=T.roomy();
    if(left<=0){
      tour.over||=performance.now();
      if(!roomy||prepare(s)!=='loading'||performance.now()-tour.over>30000)nextRide();
      return;
    }
    if(!roomy||left>90&&(tour.elapsed<SIT-60||tour.until>s.sec+60))return;
    const ready=prepare(s)==='ready';
    if(!ready||tour.elapsed<SIT||tour.until>s.sec)return;
    const stop=T.door();
    if(stop&&(stop.there?stop.since>1:stop.since<-3))nextRide();
  }
  // 正在跟車時開的放空：第一班就坐那一班。上不去（這條線沒有車廂）才隨機挑
  async function boardThis(){
    const item=lineItem();
    busy=true;
    try{
      setSpeed(1);setPlaying(true);
      if(document.body.classList.contains('rx-tour'))heading(item);
      await T.enter('salon');
      const s=T.snapshot();
      if(!s?.ready){if(document.documentElement.classList.contains('ride-cover'))return true;return false;} // 手機正在換頁
      const views=s.frame.contentWindow.views19;
      if(views&&views.choice!=='salon'&&!views.select('salon'))views.select('front');
      if(tour){resetTour(s);zenApply(s);}
      return true;
    }finally{busy=false;}
  }
  function lineItem(){
    const tr=state.followTrain,hit=state.freqFollow;
    if(tr)return [String(tr.train),`${stationName(tr.stops[0].name,tr.sys)} → ${stationName(tr.stops.at(-1).name,tr.sys)}`];
    return ['',hit?.ln?metroLineFullLabel(hit.ln):''];
  }
  function startAmbient(){
    if(tour)return;
    if(loadRiding()) {queueMicrotask(()=>{setAmbient(false);note(forbid);});return;}
    tour={queue:first.item?[first.item]:[],view:first.view};first={};
    const s=T.snapshot();
    if(s?.ready){
      resetTour(s);
      if(s.sec>=s.end)nextRide();
      else if(!s.playing)T.play(true);
    } else if(T.transfer&&window.RidePlatform?.current){ // 手機在月台：車廂是另一頁
      const x=pickRide();T.transfer(x.sys,x.key,true,'salon');
    } else if(!tour.queue.length&&(state.followTrain||state.freqFollow)&&T.canEnter())boardThis().then(ok=>{if(!ok&&tour&&!T.snapshot())nextRide();});
    else nextRide();
  }
  function toggleAmbient(){
    if(loadRiding())return note(forbid);
    sheet.close();
    if(window.ZenMenu)return void(tour?ZenMenu.leave():ZenMenu.start('train'));
    if(tour){setAmbient(false,true);return;}
    setAmbientStyle('train');
    if(!state.ambient)setAmbient(true);
  }
  $('rxAmbient').onclick=toggleAmbient;
  // 讓車內的快捷鍵和按鈕都經過同一條時間軸，不讓車包單獨走時。
  function shortcuts(e) {
    const s=T.snapshot();
    if(tour&&s?.ready&&e.key==='Tab'){
      const w=s.frame.contentWindow;
      w.document.body.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true}));
    }
    if(!s?.ready||sheet.open||window.ZenMenu?.busy||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||
      e.target.closest?.('input,select,textarea,button,[contenteditable]')||
      s.frame.contentDocument.querySelector('dialog[open]')||!$('musicPlModal').hidden)return;
    if(e.key==='Escape') {
      e.preventDefault();e.stopImmediatePropagation();T.exit();return;
    }
    const multiplier={1:1,2:2,3:4}[e.key];
    if(!multiplier&&!['Space','ArrowRight','ArrowLeft'].includes(e.code))return;
    e.preventDefault(); e.stopImmediatePropagation();
    if(e.repeat)return;
    if(multiplier)setRate(multiplier);
    else if(e.code==='Space')play.click();
    else if(s.seekable)seek(s.sec+(e.code==='ArrowRight'?600:-600));
  }
  window.addEventListener('keydown',shortcuts,true);
  function refresh(){
    const s=T.snapshot();
    if (!s){
      rail=drag=selected=null;showIntro(null);toast.hidden=true;
      if(sheet.open&&!sheet.querySelector('.rx-tabs').hidden)sheet.close();
      if(!busy){
        if(tour)setAmbient(false,true);else if(!state.ambient)restoreAmbient();
        zenDrop();
      }
      waitingFrame=null; // 記著上一個車窗，它就放不掉
      return;
    }
    tools();
    if(!s.ready)return;
    s.frame.contentWindow.addEventListener('keydown',shortcuts,true);
    window.RideWeather?.apply(s);
    if (s.seeking&&!sheet.open) note(tx('正在跳段…','Seeking…','移動中…','이동 중…'),0);
    else toast.hidden=true;
    update(s);
  }
  function update(s){
    if (!s?.ready || document.hidden)return;
    themeControls(s.frame.contentDocument);timeline(s);showIntro(s);zenApply(s);offer(s);
    if (s.waiting && waitingFrame!==s.frame && !sheet.open) {
      waitingFrame=s.frame;
      note(waitingText(),4200);
    } else if (!s.waiting && waitingFrame) {
      waitingFrame=null;
      if (toast.textContent===waitingText()) toast.hidden=true;
    }
    if(sheet.open && tab==='trip')updateTrip(s);
    if(sheet.open && tab==='settings')syncSettings();
    if (!tour){
      // 到終點先等車門開好再停住，才下得了車
      if (s.seekable && s.playing && !s.seeking && s.sec>=s.end && !s.live) {
        const door=T.door(), now=performance.now(); ended ||= now;
        if (door?.there && door.since>=3 || now-ended>12e3) T.play(false);
      } else ended=0;
      return;
    }
    const now=performance.now(), dt=Math.min(1,(now-tour.last)/1000);
    tour.last=now;
    if (busy||drag||sheet.open||s.seeking||!s.playing||s.frame.contentDocument.querySelector('dialog[open]'))return;
    tour.elapsed+=dt;
    settle(s);
  }
  window.RideExplore={open,langChanged,arrive,speaking:()=>!!opening||announcing(),startAmbient,stopAmbient:stopTour,next(){if(tour&&!busy)nextRide();},trainLabel:()=>tx('視角：列車','View: Train','視点：列車','시점: 열차')};
  window.addEventListener('ridetransportchange',()=>{
    window.RideStories?.apply(T.snapshot());
    refresh();
  });
  setInterval(()=>update(T.snapshot()),300);
  addEventListener('resize',()=>requestAnimationFrame(()=>update(T.snapshot()))); // 手機轉向時站名馬上重排
  const aboard=RAIL_3D_BOOT_PARAMS.get('aboard');
  if(aboard)resume(false,...aboard.split('.'));
  else if(RIDE_LINK&&RAIL_3D_BOOT_PARAMS.get('join'))resume(true,...RAIL_3D_BOOT_PARAMS.get('join').split('.'));
  if(aboard&&RAIL_3D_BOOT_PARAMS.has('music'))setMusicEnabled(true);   // 開列車的時候在放，回來接著放
})();
