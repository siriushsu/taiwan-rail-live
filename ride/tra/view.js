// 只允許封表內的路線和方向。地圖傳入站序、時刻與天氣，不能指定程式來源。
(() => {
  // 畫質由地圖頁決定。單獨開啟時沒有這個物件，照車包原本的設定。
  let quality;
  try { quality = parent.RideQuality?.attach(window); } catch {}
  const input = new URLSearchParams(location.search);
  const line = input.get('line') || '';
  const group = line.slice(0, -2);
  const { shared, settings, routes } = window.rideRoutes;
  if (!/^tra-[a-z-]+-[ab]$/.test(line) || !Object.hasOwn(routes, line)) {
    window.rideFailed = true;
    location.replace(new URL('../../../', document.baseURI));
    return;
  }
  const q = new URLSearchParams({ ...shared, ...settings[line], line });
  for (const key of ['stop','tw1at','tw1lat','tw1lon','tw1wx','externalPlan','train90','date90','time90','run','s21clock',...(input.has('drive') ? ['drive','unit'] : [])]) {
    if (input.has(key)) q.set(key, input.get(key));
  }
  if (input.get('view') === 'salon') q.set('view', 'salon');
  for (const key of ['trees', 'twilight']) if (input.get(key) === '0') q.set(key, '0');
  const ground = input.get('tainan') === 'ground'; // 臺南段：預設是現在的地下線，ground＝2026-10-17 切換前的地面線
  if (ground) q.set('tainan', 'ground');
  // 地圖已在跟車朗讀。車包只播放報站與提示音，避免另起同一則故事。
  if (window.frameElement?.closest('#en1Ride')) q.set('story50', '0');
  const sleigh = q.get('externalPlan')==='1' && /^xmas-sleigh\/\d{4}-\d{2}-\d{2}\/\d+$/.test(q.get('train90'));
  if (sleigh) {
    window.sleighRide = true; // rail-sound.js 據此改放雪橇鈴
    q.set('meet90','0');
    q.set('voice50','0');
  }
  for (const [key, value] of Object.entries(quality?.params || {})) q.set(key, value);
  // 月台視角：停在站上看車，不開車也不播報。手機的月台放在列車視角的外框裡，上車後同一頁接著開：會車與報站留著，由 seat.js 先壓住
  if (/^[a-z]+$/.test(input.get('seat') || '')) for (const [key, value] of Object.entries({seat:input.get('seat'), story50:'0', ...window.frameElement?.closest('#en1Ride') ? {} : {meet90:'0', voice50:'0'}})) q.set(key, value);
  history.replaceState(null, '', location.pathname + '?' + q);
  const route = routes[line];
  const on = Object.fromEntries([...q].map(([k,v]) => [k,v === '1']));
  window.a14 = { any:true, on, applied:route.applied.slice(), skipped:route.skipped.slice() };
  if (route.fine) (window.fine90 ??= {}).applied = route.fine;
// 站場附加線位由 OpenStreetMap（© OpenStreetMap contributors, ODbL）同軌距、共節點及接續至車擋的股道投影而來。
// 枋寮沿正線記錄有號股距，林邊只在兩條已繪軌道之間插入原本缺少的中股。
// 另由 scripts/build_ride_map_yards.mjs 補上地圖路網有、這裡沒有的股道：[補畫折線, 要換掉的原有側線序號]。
// 主程式包較晚才寫入原有側線，所以在建立場景時合併。原有側線排在前面，old 是它們的數量。
// 臺南地面版的一側一島與地下版的雙島使用不同軌心，不能沿用對方的股距。
// s 均為目前站間的公尺數；舊 747411514 與 152086608 共用南北端兩個岔尖。
function tainanTracks(t) {
 const {home,surface,south,outside,across}=t.tainan, st=t.style
 const near=st.neighbors, dir=south?1:-1
 const at=(s,h=st.crossSection(s))=>near(s,h).find(v=>v.type.way===(surface?(south?"1176543136":"152086608"):(south?"1102288955":"1102288954")))
 const paths=[], origin=2*Math.floor(home/2), start=origin+(surface?(south?-472:-230):-400), end=origin+(surface?(south?228:468):400)
 const point=(j,s,x)=>(paths[j]??=[]).push([s,x])
 const outer=!!t.stationOffset?.(home)
 for(let s=start;s<=end;s+=2){
  const v=at(s), shift=t.stationOffset?.(s)??0
  if(surface){
   const x=(s-home)*dir
   // 取當下已平滑的對向線為基準。兩端保留共點，避免直接用三個節點畫直線穿進島式月台。
   const gap=v?.delta??(x<0?5.4:4.6), f=Math.min(1,(s-start)/(south?104:52),(end-s)/(south?52:104))
   const between=Math.max(0,gap-Math.min(4.05,gap))*f
   point(0,s,south?between:gap-between)
  }else{
   const opposite=(v?.delta??(4.29-shift))+shift
   point(0,s,opposite)
   if(outside(s)||outside(s-2)||outside(s+2))point(1,s,outer?0:outside(s))
   if(across(s)||across(s-2)||across(s+2))point(2,s,opposite+across(s))
  }
 }
 if(surface){
  // 舊線兩向分開取高，曾令站內兩股高差超過兩公尺。以本段軌頂為準，在站外漸接。
  st.neighbors=(s,h)=>{
   const list=near(s,h), f=Math.max(0,Math.min(1,(s-start+100)/100,(end+100-s)/100))
   if(!f)return list
   const y=(h?.y??st.crossSection(s).y)
   return list.map(v=>v.type.way===(south?"1176543136":"152086608")?{...v,y:v.y+(y-v.y)*f}:v)
  }
 }
 // 洞內原本只會畫同一孔內的近鄰。站場範圍三條鄰股統一由下方鋪軌，保留其他站間的股道。
 const value=(p,s)=>{
  const i=(s-p[0][0])/2,j=Math.floor(i)
  if(i<0||i>p.length-1)return null
  return p[j][1]+((p[j+1]?.[1]??p[j][1])-p[j][1])*(i-j)
 }
 function widths(s){
  const offset=t.stationOffset?.(s)??0
  const ds=paths.map(p=>value(p,s)).filter(Number.isFinite).map(x=>x-offset)
  if(surface){const v=at(s);if(v)ds.push(v.delta)}
  return [0,...ds].sort((a,b)=>a-b)
 }
 Object.assign(t.tainan,{paths,start,end,widths,outer})
 if(!surface){
  t.stationSpan=(s,old)=>{
   if(s<start||s>end)return old
   const d=widths(s),lo=Math.min(old.lo,d[0]),hi=Math.max(old.hi,d.at(-1))
   return {...old,lo,hi,shift:(lo+hi)/2,extra:(hi-lo)/2}
  }
 }
 return paths
}
// 臺鐵地下站。圖徵依 a 向由左至右排序；股距是月台中段的橫斷面。
// [軌心, 本車序號 a/b, 月台兩側股序（-1 為外側牆）, 兩端收束距離, 站外相接的主軌組]。
// 每端的接續以 OSM 共節點辨識。站模和地圖的站心不同，岔尖里程按月台淨空平順銜接，並非竣工樁號。
const subwayYards={
 // 基隆 533464243/245、525611070/061，兩組頭端股各自成對合流。
 "0900":[[-8.6,0,4.65,12.9],[1,2],[[0,1],[2,3]],[242,300],[0,0,1,1]],
 // 南港 871809212/213/214、710692152、194118010、710692153、194118030
 "0980":[[-26.85,-20.3,-5.9,0,13.4,19.55,33.7],[3,6],[[1,2],[3,4],[5,6]],[590,636],[0,0,0,0,0,1,1]],
 // 松山 574543350、194118031、23403470、574543348
 "0990":[[-11.6,0,4.15,16.85],[1,3],[[0,1],[2,3]],[342,334],[0,0,1,1]],
 // 臺北 542501100 通過線，615600485、194118018、615600486、615600484
 "1000":[[-5.7,0,10.36,15.46,28.35],[1,3],[[1,2],[3,4]],[472,372],[-1,0,0,1,1]],
 // 萬華 194118017、194118025、633685393
 "1010":[[0,11.1,16.7],[0,2],[[0,1],[2,-1]],[268,282],[0,0,1]],
 // 板橋 633685396、194118035、111449037 通過線、633685395、633685394
 "1020":[[-14.54,0,5.05,11.78,25.51],[1,3],[[0,1],[3,4]],[282,294],[0,0,1,1,1]],
 // 美術館 623460872、576403132、595516459、623460871
 "4370":[[-8.45,0,5,15.13],[1,2],[[0,1],[2,3]],[294,248],[0,0,1,1]],
 // 高雄 603070840、595516455、595516466、603070841
 "4400":[[0,12.75,16.71,32.61],[0,2],[[0,1],[2,3]],[298,318],[0,0,1,1]],
 // 鳳山 633617154、595516467、574405403、633617153
 "4440":[[-16.75,0,6.65,26.28],[1,2],[[0,1],[2,3]],[414,328],[0,0,1,1]]
}
function undergroundTracks(t){
 const paths=[], st=t.style, dir=t.id.endsWith("-a")?1:-1
 for(const [station,home] of [[t.a,0],[t.b,t.length]]){
  const code=station.code, pair=({"4350":7.76,"4360":7.67,"4380":4.18,"4390":4.18,"4410":5.05,"4420":5.06,"4430":4.97,"6200":6.8})[code]
  const layout=subwayYards[code]??(pair&&[[0,pair],[0,1],[[-1,0],[1,-1]],[296,296],[0,1]])
  if(!layout||st.at(home).kind!==2)continue
  const [center,own,decks,ends,group]=layout, keelung=code==="0900"
  const ways=[533464243,533464245,525611070,525611061]
  // 松山往北有 2A、2B 兩股，照本車實際走的那一股當基準
  const seen=code==="0990"?[574543350,194118031,23403470,574543348].indexOf(+st.at(home).way):-1
  const here=keelung?ways.indexOf(+st.at(home).way):seen>=0?seen:own[dir===1?0:1]
  if(here<0)continue
  const origin=2*Math.round(home/2), start=origin-ends[dir===1?0:1], end=origin+ends[dir===1?1:0]
  const key=decks.findIndex(q=>q.includes(here))
  // 基隆各班車依實際選股換基準。兩方向均由月台頭算到站外，末端不使軌道穿過站房。
  if(keelung){
   if(dir>0)t.terminalStart1221=start
   else t.terminalEnd1221=end
  }
  const widths=s=>{
   const x=(s-origin)*dir, extent=ends[x<0?0:1]
   const shoulder=keelung?82:Math.min(extent-72,code==="0980"?250:code==="4400"?202:code==="1020"?184:code==="4370"?184:code==="0990"?220:180)
   // 臺北兩島的股道在距站心約 280 m 合流。獨立通過線還會延伸，兩組長度不能混用。
   const throat=code==="1000"?280:extent
   const blend=keelung&&x<=0?0:Math.min(1,Math.max(0,(Math.abs(x)-shoulder)/(throat-shoulder)))
   const w=blend*blend*(3-2*blend)
   let width=4.6
   if(pair||blend>0){
    const other=st.neighbors(s,st.crossSection(s)).find(v=>v.type.kind===2&&v.type.gauge===1067&&v.delta>2.5&&v.delta<40)
    if(other)width=other.delta
    else if(pair)width=pair
   }
   return center.map((v,i)=>pair?(i-here)*width*dir:dir*((v-center[here])*(1-w)+(group[i]-group[here])*width*w))
  }
  const profile={code,home,start,end,here,key,decks,widths,ways:keelung?ways:null}
  ;(t.undergroundYards??={})[code]=profile
  const tracks=center.map(()=>[])
  for(let s=start;s<=end;s+=2){
   const offset=t.stationOffset?.(s)??0
   widths(s).forEach((d,j)=>{if(j!==here)tracks[j].push([s,d+offset])})
  }
  paths.push(...tracks.filter(p=>p.length))
 }
 if(paths.length){
  const ranges=Object.values(t.undergroundYards)
  t.undergroundAt=s=>ranges.find(v=>s>=v.start&&s<=v.end)
  const old=t.stationSpan
  t.stationSpan=(s,span)=>{
   const yard=t.undergroundAt(s)
   if(!yard)return old?.(s,span)??span
   const ds=yard.widths(s),lo=Math.min(span.lo,...ds),hi=Math.max(span.hi,...ds)
   return {...span,lo,hi,shift:(lo+hi)/2,extra:(hi-lo)/2}
  }
 }
 return paths
}
function yard1221(t){
 // 月台按編組與停點表延伸過。盡頭式股道的車擋也要留在月台與整列車之外，
 // 里程對齊車包的兩公尺斷面；地圖、列車與停車點都不移動。
 if(t.b?.code==="7120"||t.b?.code==="1194"||t.b?.code==="4272"){
  const e=t.style.to,head=t.s90b??(t.length+(window.stop90?.at(t.id,t.i+1)??0))
  t.terminalEnd1221=2*Math.ceil((Math.max(e.s+e.front,head)+8)/2)
 }
 if(t.a?.code==="1194"||t.a?.code==="4272"){
  const e=t.style.from,len=window.stop90?.own??window.stop90?.len(t.id)??0
  const tail=(t.s90a??window.stop90?.at(t.id,t.i)??0)-len
  t.terminalStart1221=2*Math.floor((Math.min(e.s-e.back,tail)-8)/2)
 }
 // 換線車站與線路端點的中心線不同，補畫資料另有一份（scene23，見 runtime/trip/joint.mjs）
 const key=t.id+"/"+t.i,map=globalThis.rideRoutes?.yardsMap
 let more=map?.[t.scene23]??map?.[key]
 // 龍泉西側。OSM 1467263379 從集集線岔出，接 409912950 的中間節點，再沿 409912952 彎離。
 // 濁水往集集為正向，里程以龍泉軌心為零。正線端貼合平滑後的軌心，側線畫到地圖補線的 60 m 橫距。
 if(/^tra-jiji-[ab]$/.test(t.id)&&(t.a?.code==="3433"||t.b?.code==="3433")){
  const home=t.b.code==="3433"?t.length:0,sign=t.id.endsWith("-a")?1:-1
  const joint=[-151.78,-4.313],branch=[
   [[-182.9,0],joint],
   [[-164.01,-4.508],joint,[-133.73,-4.167],[-115.49,-4.333],[-104.15,-5.226],[-91.25,-7.287],
    [-78.89,-10.48],[-66.14,-14.57],[-54.32,-19.318],[-41.97,-25.86],[-30.17,-33.87],[-16.57,-44.404],[-3.99,-56.151],[-.37,-60]]
  ].map(p=>(sign>0?p:p.reverse()).map(([s,d])=>[home+sign*s,sign*d]))
  more=[(more?.[0]??[]).concat(branch),more?.[1]]
 }
 const tn=t.tainan&&tainanTracks(t)
 let data=globalThis.rideRoutes?.yards1221?.[key]??[]
 if(more)data=data.filter((_,i)=>!more[1]?.includes(i))
 if(t.originalYards)data=t.originalYards(data)
 const old=data.length
 if(more)data=data.concat(more[0])
 // 相對原軌的橫距要換成新本線的橫距。已經成為本線的鄰股不重複畫。
 if(t.stationOffset){
  const near=t.style.neighbors
  t.style.neighbors=(s,h)=> {
   const d=t.stationOffset(s),list=near(s,h)
   return Math.abs(d)>2?list.filter(p=>Math.abs(p.delta)>1.9):list
  }
 }
 // 道岔兩端接到現有的兩股。圖資的投影位置與平滑過的軌道相差數十公分，
 // 同一斷面附近有軌心時採用實際橫距，避免留下斷口。
 if(t.crossings){
  const edge=(s,d)=>{
   const offset=t.stationOffset?.(s)??0,h=t.style.crossSection(s)
   let best=d,gap=1.5
   for(const q of [offset,...t.style.neighbors(s,h).map(p=>p.delta+offset)]){
    if(Math.abs(q-d)<gap){best=q;gap=Math.abs(q-d)}
   }
   return [s,best]
  }
  data=data.concat(t.crossings.map(([,a,b,l,r])=>[edge(a,l),edge(b,r)]))
 }
 const underground=undergroundTracks(t)
 if(t.alignSurface)data=t.alignSurface(data)
 if(t.surfaceRails?.length){
  // 和平、臺東等站有庫股超出一般站間場景的最後一塊，載入到末端所在的 128 m 分塊。
  for(const path of t.surfaceRails){
   const limit=128*Math.ceil(path.at(-1)[0]/128)
   if(t.style.trackEnd<limit)t.style.trackEnd=limit
  }
  data=data.concat(t.surfaceRails)
 }
 if(underground.length)data=data.concat(underground)
 if(tn)data=data.concat(tn)
 // 本車改走另一條正線、跟原線分開很遠的地方，照實際位置重新投影；數量不變，old 才對得上
 if(t.restation)data=data.map(v=>t.restation(v)??[[-9e5,0],[-9e5+1,0]])
 if(data.length)bind(data,0,1,true,true,old)
 if(more?.[0].length||t.surfaceRails?.length){
  // 樹、草與房屋只查本線和鄰股的位置（傳入的斷面沒有 x），一併回報補畫股道，避免長在軌道上。
  const near=t.style.neighbors,type={kind:0,gauge:1067}
  t.style.neighbors=(s,h)=>{
   const list=near(s,h)
   if(!h||h.x!==undefined)return list
   const c=t.style.crossSection(s)
   return list.concat(t.yardSpans1221(s,c).map(delta=>({s,delta,x:c.x+delta*c.cs,y:c.y,z:c.z-delta*c.sn,cs:c.cs,sn:c.sn,path:more,type})))
  }
 }
 const stop=[t.a,t.b].find(s=>s?.code==="5120"||s?.code==="5090")
 // 林邊北上已由 yardsMap 接好同一股，南下另有一段依鄰股距離定位。
 if(stop&&(stop.code==='5120'||t.id==='tra-pingtung-a')&&/^tra-(pingtung|south-link)-[ab]$/.test(t.id)){
  const fang=stop.code==="5120",rev=t.id.endsWith("-b")
  bind({"F":[[[-232.5217,-0.0],[-200.7521,2.2931],[-120.2568,9.4874],[-69.1033,12.7202],[-0.0908,13.0307],[51.6266,15.5041],[87.4759,14.872],[131.5641,11.7387],[160.2367,9.9196],[190.9256,8.3989],[224.9616,6.7121],[251.5631,8.0974],[280.8313,5.9667],[305.2798,4.5509],[334.0914,2.9814],[363.4342,1.5235],[410.7774,-0.0]],[[-584.1953,-6.719],[-443.705,-5.6856],[-367.8619,-4.1594],[-314.7888,-4.0543],[-216.7446,-5.5264],[-204.9707,-5.634],[-130.1905,-4.5609],[-0.2452,-5.1657],[114.4125,-5.0274],[141.504,-4.5706],[179.0666,-5.0239],[193.1774,-5.7665],[209.0674,-6.3508],[229.407,-6.2362],[253.2884,-5.4961],[270.5798,-6.0613],[285.3204,-6.8726],[309.7934,-6.579],[339.5805,-6.1384],[364.0889,-5.9415],[389.1226,-6.0299],[477.4552,-5.8559],[488.6007,-5.1337],[514.0306,-5.5841],[535.0661,-3.9335],[585.3167,0.0]],[[-281.7389,-0.0],[-216.7446,-5.5264]],[[-61.4382,-21.3508],[9.2242,-28.3944],[58.5084,-27.758],[109.9599,-28.8381],[141.9869,-28.9036],[167.4043,-30.1293],[209.2551,-30.3188],[240.0855,-30.012],[256.3511,-29.298],[281.1994,-27.4505],[293.1028,-25.2991],[315.3413,-20.803],[347.5214,-16.2962],[388.1413,-10.9822],[409.2598,-8.405],[450.2532,-9.5696],[488.6007,-5.1337]],[[-172.2898,-8.0729],[-122.1435,-14.9552],[-95.9166,-19.2414],[-61.4382,-21.3508],[-41.5711,-21.2545],[11.2726,-20.483],[61.8651,-20.4158],[90.3772,-20.1361],[123.5387,-20.3391],[142.1702,-20.8548],[188.6199,-21.4421],[233.3622,-20.764],[273.6509,-16.6895],[288.645,-16.9463],[313.8683,-16.0464],[347.5214,-16.2962]],[[-204.9707,-5.634],[-172.2898,-8.0729],[-102.1115,-11.9507],[-70.7356,-14.6887],[-0.3037,-14.9174],[64.7875,-13.8926],[113.0845,-13.7227],[123.6025,-13.7413],[150.9353,-13.9641],[186.9564,-14.6858],[217.0868,-13.7735],[237.3184,-12.7542],[260.6391,-12.0053],[287.2792,-11.5264],[311.6373,-10.4978],[341.5789,-9.3934],[409.2598,-8.405]],[[410.7774,-0.0],[477.4552,-5.8559]],[[514.0306,-5.5841],[609.1436,-4.0967],[762.2931,-4.1675]]],"A":[[[-204.8093,1],[-204.0,0.9897],[-196.0,0.8978],[-188.0,0.8211],[-180.0,0.7562],[-172.0,0.7006],[-164.0,0.6523],[-156.0,0.6101],[-148.0,0.5728],[-140.0,0.5396],[-132.0,0.51],[-124.0,0.4833],[-116.0,0.4591],[-108.0,0.4371],[-100.0,0.417],[-92.0,0.3986],[-84.0,0.3817],[-76.9286,0.3678],[-76.0,0.3676],[-68.0,0.3657],[-60.0,0.3638],[-52.0,0.3619],[-44.0,0.3601],[-36.0,0.3582],[-28.0,0.3564],[-20.0,0.3545],[-12.0,0.3527],[-4.0,0.3509],[-1.3757,0.3503],[0.3142,0.3503],[4.0,0.3507],[12.0,0.3513],[20.0,0.352],[28.0,0.3527],[36.0,0.3534],[44.0,0.3541],[52.0,0.3548],[60.0,0.3554],[68.0,0.3561],[76.0,0.3568],[84.0,0.3575],[92.0,0.3581],[100.0,0.3588],[108.0,0.3595],[116.0,0.3601],[124.0,0.3608],[132.0,0.3614],[140.0,0.3621],[148.0,0.3628],[148.0692,0.3628],[156.0,0.3693],[164.0,0.376],[172.0,0.383],[180.0,0.3902],[188.0,0.3976],[196.0,0.4052],[204.0,0.4131],[212.0,0.4213],[220.0,0.4297],[228.0,0.4384],[231.8679,0.4427],[236.0,0.4553],[244.0,0.4816],[252.0,0.511],[260.0,0.5439],[268.0,0.5812],[276.0,0.6236],[284.0,0.6724],[292.0,0.7291],[300.0,0.7959],[308.0,0.8755],[316.0,0.9721],[318.0263,1]]],"B":[[[-318.1454,0],[-315.0,0.0078],[-307.0,0.0275],[-299.0,0.0471],[-291.0,0.0666],[-283.0,0.0859],[-275.0,0.105],[-267.0,0.124],[-259.0,0.1429],[-251.0,0.1616],[-243.0,0.1802],[-236.4911,0.1952],[-235.0,0.1982],[-227.0,0.2135],[-219.0,0.2284],[-211.0,0.2427],[-203.0,0.2566],[-195.0,0.27],[-187.0,0.283],[-179.0,0.2956],[-171.0,0.3079],[-163.0,0.3197],[-156.9725,0.3284],[-155.0,0.3324],[-147.0,0.3487],[-139.0,0.3649],[-131.0,0.3812],[-123.0,0.3974],[-115.0,0.4136],[-107.0,0.4298],[-99.0,0.4461],[-91.0,0.4623],[-83.0,0.4785],[-75.0,0.4947],[-67.0,0.5109],[-59.0,0.5271],[-51.0,0.5433],[-43.0,0.5594],[-35.0,0.5756],[-27.0,0.5918],[-19.0,0.608],[-11.0,0.6241],[-3.0,0.6403],[0.2286,0.6468],[1.5854,0.6514],[5.0,0.6452],[13.0,0.6302],[21.0,0.6147],[29.0,0.5986],[37.0,0.582],[45.0,0.5647],[53.0,0.5468],[61.0,0.5281],[69.0,0.5088],[77.0,0.4886],[85.0,0.4676],[93.0,0.4457],[101.0,0.4229],[109.0,0.399],[117.0,0.3741],[123.4265,0.3533],[125.0,0.3498],[133.0,0.331],[141.0,0.3102],[149.0,0.2871],[157.0,0.2611],[165.0,0.2318],[173.0,0.1985],[181.0,0.1603],[189.0,0.116],[197.0,0.0642],[205.0,0.0025],[205.2819,0.0001],[205.293,0]]]}[fang?"F":rev?"B":"A"],stop===t.a?0:t.length,fang&&rev?-1:1,fang,false)
 }
 // 道岔附近兩股還沒分到一般股距，車包選的架線柱位可能正好踩在岔出的鋼軌上。
 // 本線的斷面已帶著鄰股，與補畫股道一起檢查。兩組接觸線可共用一座支柱。
 const batches1221=new WeakMap()
 // 這個里程旁邊同高的 1067 軌距股道，離本線幾公尺
 const beside1228=new Map()
 t.yardTracks1228=s=>{
  let list=beside1228.get(s)
  if(!list){
   const st=t.style,h=st.crossSection(s),lat=v=>(v.x-h.x)*h.cs-(v.z-h.z)*h.sn
   list=t.undergroundAt?.(s)?t.undergroundAt(s).widths(s).filter(x=>Math.abs(x)>.1):t.tainan&&s>=t.tainan.start&&s<=t.tainan.end?t.tainan.widths(s).filter(x=>Math.abs(x)>.1):(t.yardSpans1221?.(s)??[]).concat(st.neighbors(s,h).filter(q=>Math.abs(q.y-h.y)<1.5&&(q.type?.gauge??1067)===1067).map(lat)).filter(Number.isFinite)
   beside1228.set(s,list)
  }
  return list
 }
 // 站場三股以上並排的地方用一座跨股門架，不再一股一根桿。月台旁、高架和隧道裡照舊。
 const gantries1228=new Map()
 function gantry1228(s){
  if(gantries1228.has(s))return gantries1228.get(s)
  let plan=null
  const st=t.style,station=t.railStationAt?t.railStationAt(s):Math.abs(s)<st.from.cap?st.from:Math.abs(s-t.length)<st.to.cap?st.to:null
  if(!station&&t.kind(s)===0){
   const all=[0].concat(t.yardTracks1228(s)).filter(x=>Math.abs(x)<26).sort((a,b)=>a-b)
   let i=all.indexOf(0),a=i,b=i
   while(a>0&&all[a]-all[a-1]<7.5&&all[b]-all[a-1]<24)a--
   while(b<all.length-1&&all[b+1]-all[b]<7.5&&all[b+1]-all[a]<24)b++
   // 道岔剛分開、還靠在一起的兩股只算一股
   const tracks=all.slice(a,b+1).filter((x,k,list)=>x===0||Math.abs(x)>1.5&&(!k||x-list[k-1]>1.5))
   const h=st.crossSection(s)
   // 柱子要讓開旁邊所有的股道，含高鐵與高低差不大的別條線
   const near=[0].concat(t.yardTracks1228(s),st.neighbors(s,h).filter(q=>Math.abs(q.y-h.y)<4.8).map(q=>(q.x-h.x)*h.cs-(q.z-h.z)*h.sn))
   const stand=(from,way)=>[2.7,2.4,3.1,3.6].map(d=>from+way*d).find(x=>near.every(v=>Math.abs(v-x)>2.1))
   const left=stand(all[a],-1),right=stand(all[b],1)
   if(tracks.length>2&&left!==undefined&&right!==undefined){
    plan={frame:{x:h.x,y:h.y,z:h.z,cs:h.cs,sn:h.sn,s},gantry:{left,right,tracks}}
   }
  }
  gantries1228.set(s,plan)
  return plan
 }
 t.yardGantry1228=gantry1228
 t.yardMast1221=(post,width,batch)=>{
  const wide1228=globalThis.RideWayside?.state.on&&gantry1228(post.s)
  if(wide1228){
   const h=wide1228.frame,at=(post.x-h.x)*h.cs-(post.z-h.z)*h.sn
   if(at>wide1228.gantry.left&&at<wide1228.gantry.right&&Math.abs(post.y-h.y)<1.5)return wide1228
  }
  const s=post.s,clear=1.97,extra=t.yardSpans1221?.(s,post.next?post:undefined)??[]
  if(!extra.length&&batches1221.get(batch)?.s!==s&&!post.next?.some(v=>Math.abs(v.delta-width)<clear&&Math.abs(v.y-post.y)<4.8))return null
  const st=t.style,h=post.next?post:st.crossSection(s),lat=v=>(v.x-h.x)*h.cs-(v.z-h.z)*h.sn
  const offset=lat(post),dot=post.cs*h.cs+post.sn*h.sn
  if(!Number.isFinite(dot)||Math.abs(dot)<.5)return null
  const requested=offset+width*dot
  if(batches1221.get(batch)?.s!==s)batches1221.set(batch,{s,posts:[]})
  const {posts}=batches1221.get(batch)
  const reused=new Set()
  const share=x=>{
   const px=offset+x*dot,old=posts.find(v=>Math.abs(v.px-px)<.4&&Math.abs(v.y-post.y)<.5)
   if(old==null){posts.push({px,x:post.x+x*post.cs,z:post.z-x*post.sn,y:post.y});return x}
   // 兩股不平行時，相同橫距的兩點會前後錯開。把橫臂末端接到共柱的實際位置。
   const dx=old.x-post.x,dz=old.z-post.z,shared=dx*post.cs-dz*post.sn,along=dx*post.sn+dz*post.cs
   if(Math.abs(along)>.08)for(const y of [5.257,6.56])
    batch.add(post,Math.atan2(post.sn,post.cs),shared,y,along/2,.11,.09,Math.abs(along)+.08,"#6b6c71")
   reused.add(shared)
   return shared
  }
  const single=x=>{
   const result=[share(x)]
   result.shared=reused.size>0
   return result
  }
  const tracks=[0].concat(extra,(post.next??st.neighbors(s,h)).filter(q=>Math.abs(q.y-h.y)<4.8).map(lat))
  if(!tracks.some(x=>Math.abs(x-requested)<clear))return single(width)
  const station=t.railStationAt?t.railStationAt(s):Math.abs(s)<st.from.cap?st.from:Math.abs(s-t.length)<st.to.cap?st.to:null
  const axes=tracks.flatMap(x=>[x-clear,x+clear])
  if(station)axes.push(station.side*(station.d+station.w+.4))
  // 依站房實體屋簷在沿線的投影，保留側向空間。
  const edges={
   "tra-mountain-a":["3350",49,70,-1,9.04],
   "tra-west-south-a":["4190",-28,20,-1,6.5],
   "tra-taitung-a":["6240",-31,-26,1,14.85],
   "tra-taitung-b":t.i<=2?["6240",38,45,-1,5.6]:["6170",-12,12,-1,6.5]
  }[t.id]
  const at=edges&&(t.a?.code===edges[0]?s:t.b?.code===edges[0]?s-t.length:NaN)
  const blocked=edges&&at>=edges[1]&&at<=edges[2]
  const open=x=>!(blocked&&x*edges[3]>=edges[4])&&tracks.every(p=>Math.abs(p-x)>clear-1e-6)&&(!station||x*station.side<station.d-.32||x*station.side>station.d+station.w+.32)
  const choices=axes.filter(open).map(x=>(x-offset)/dot)
  const score=x=>Math.abs(x-width)+(x*width>0?0:1.5)+Math.max(0,Math.abs(x)-4.6)*3
  choices.sort((a,b)=>score(a)-score(b))
  const first=choices[0]
  if(Math.abs(first)<=4.6)return single(first)
  const other=choices.filter(x=>x*first<0).sort((a,b)=>Math.abs(a)-Math.abs(b))[0]
  if(!Number.isFinite(first))return null
  const cantilever=!Number.isFinite(other)
  const bridge=cantilever?[share(first)]:[share(first),share(other)]
  bridge.reach={posts:bridge.map(x=>({x,shared:reused.has(x)})),tip:cantilever?-Math.sign(first)*.32:null}
  bridge.render=add=>{
   const [first,other=-Math.sign(first)*.32]=bridge
   const z=(first+other)/2,w=Math.abs(other-first),n=Math.ceil(w/1.8)
   for(const x of bridge)if(!reused.has(x)){
    add(x,3.19,cantilever?.32:.225,8.18,cantilever?.36:.22,"#646868")
    add(x,.02,.39,.7,.52,"#8c8881")
   }
   if(reused.size<2){
   add(z,6.58,w+.27,.15,.15,"#6b6c71")
   add(z,7.11,w+.27,.14,.14,"#6b6c71")
   const dx=(other-first)/n
   for(let i=0;i<n;i++)add(first+(i+.5)*dx,6.845,Math.hypot(dx,.53),.056,.072,"#777677",Math.atan(.53/dx)*(i%2?1:-1))
   }
   add(0,5.85,.068,1.48,.09,"#514136")
   for(let i=0;i<4;i++)add(0,5.53+i*.078,.19,.038,.12,"#514136")
  }
  return bridge
 }
 function bind(paths,home,sign,f,generic,old=paths.length){
 const st=t.style,otherLimit=t.yardLimit1221,otherDraw=t.turn1221
 const min=paths.reduce((m,p)=>Math.min(m,p[0][0]),Infinity),max=paths.reduce((m,p)=>Math.max(m,p.at(-1)[0]),-Infinity)
 // 折線在 x 的橫距（k=1）或與本線的高度差（k=2，省略就是同高）。
 function value(points,x,k=1){
  if(x<points[0][0]-1e-7||x>points[points.length-1][0]+1e-7)return null
  x=Math.max(points[0][0],Math.min(points[points.length-1][0],x))
  let i=1,hi=points.length-1
  while(i<hi){const j=(i+hi)>>1;if(x>points[j][0])i=j+1;else hi=j}
  const u=points[i-1],v=points[i],b=u[k]??0
  return b+((v[k]??0)-b)*(x-u[0])/(v[0]-u[0])
 }
 function section(s,h){
  const x=(s-home)*sign
  if(x<min-1e-7||x>max+1e-7)return null
  const other=!f&&(h.next??st.neighbors(s,h)).find(p=>p.delta>1.45&&p.type.gauge===1067)
  if(!f&&!other)return null
  const gap=f?sign:(other.x-h.x)*h.cs-(other.z-h.z)*h.sn
  const shift=generic?(t.stationOffset?.(s)??0):0
  // 場線只在部分斷面出現。一次求出兩列，保留索引以便辨認相同股道。
  const ds=[],hs=[],limit=paths.length-(t.crossings?.length??0)-(tn?.length??0)
  for(let i=0;i<paths.length;i++){
   const path=paths[i],d=value(path,x)
   let delta=d==null?null:d*gap-shift
   // 既有長股已改作本線。保留真正的渡線和接入本線的岔尖。
   if(delta!=null&&Math.abs(shift)>1.8&&Math.abs(delta)<1.8&&i<limit&&!underground.includes(path)&&!t.tainan?.paths.includes(path))delta=null
   ds.push(delta)
   hs.push(i<old||delta==null?0:value(path,x,2))
  }
  return {ds,gap,dy:f?0:other.y-h.y,hs,shift}
 }
 const otherSpans=t.yardSpans1221,otherRails=t.yardRails1221
 // 同 yardSpans1221，多附上是哪一條折線（鄰車分股要認得前後兩格是同一條股道）、與本線的高度差 rise（車要站在鋼軌上）
 t.yardRails1221=(s,h)=>{
  const v=section(s,h||st.crossSection(s)),here=[]
  v?.ds.forEach((delta,i)=>{if(Number.isFinite(delta))here.push({delta,path:paths[i],rise:f?v.hs[i]:v.dy*delta/v.gap})})
  return otherRails?here.concat(otherRails(s,h)):here
 }
 t.yardSpans1221=(s,h)=>{
  const values=section(s,h||st.crossSection(s)),here=[]
  if(values)for(const d of values.ds)if(Number.isFinite(d))here.push(d)
  return otherSpans?here.concat(otherSpans(s,h)):here
 }
 t.yardLimit1221=(s,side,h)=>{
  const v=section(s,h||st.crossSection(s))
  let d=otherLimit?.(s,side,h)??Infinity
  // 改走別股的站，貼在本線上的那條是本車自己這一股的岔尖，不擋月台
  if(v)for(const x of v.ds)if(x!=null&&x*side>0&&!(v.shift&&Math.abs(x)<1.2))d=Math.min(d,x*side)
  return d
 }
  const mix=(x,y,z)=>x+(y-x)*z
  const sample=(u,v,z)=>({s:mix(u.s,v.s,z),x:mix(u.x,v.x,z),y:mix(u.y,v.y,z),z:mix(u.z,v.z,z),sn:mix(u.sn,v.sn,z),cs:mix(u.cs,v.cs,z)})
 const joins=[...new Set(paths.flatMap(p=>p.map(v=>home+sign*v[0])))].sort((a,b)=>a-b)
 const short=paths.map(p=>p[p.length-1][0]-p[0][0]<12)
 // 補畫股道的兩頭：後面沒有另一條補畫折線接著的，股道之間的碎石在 FADE 公尺內收成主程式那樣的路肩與草坡（比補畫的高 0.43 m），兩邊接得起來。
 const FADE=14,meet=(v,p,i)=>paths.some((q,k)=>q!==p&&k>=old&&!short[k]&&(Math.abs(q[i?0:q.length-1][0]-v[0])<2.5&&Math.abs(q[i?0:q.length-1][1]-v[1])<.6||q[0][0]<v[0]-2&&q[q.length-1][0]>v[0]+2&&Math.abs(value(q,v[0])-v[1])<.6))
 // 併進主程式股道的那一頭（on），跟另一條補畫股道之間的碎石接著由主程式那一股連下去，只有對著主程式股道的那一側要收；兩條一起併進去的，之間也要收。
 const main=s=>[0,...st.neighbors(s,st.crossSection(s)).map(v=>v.delta)]
 const tips=paths.map((p,j)=>j<old?[]:[p[0],p[p.length-1]].filter((v,i)=>!meet(v,p,i)).map(v=>({at:v[0],on:main(home+sign*v[0]).some(d=>Math.abs(d-v[1])<.6)})))
 const fading=(j,s,all)=>Math.max(0,...tips[j].filter(v=>all||!v.on).map(v=>1-Math.abs((s-home)*sign-v.at)/FADE))
 // 獨立橋的橋面：相鄰的股道併成同一片，[左, 右, 左（下一斷面）, 右（下一斷面）]。
 const strips=(list,half,gap)=>{
  const out=[]
  for(const [x,y]of [...list].sort((m,n)=>m[0]+m[1]-n[0]-n[1])){
   const last=out[out.length-1]
   if(last&&(x+y-last[1]-last[3])/2<gap-half){last[1]=Math.max(last[1],x+half);last[3]=Math.max(last[3],y+half)}
   else out.push([x-half,x+half,y-half,y+half])
  }
  return out
 }
 // 有補畫股道的站間，路基與橋面只鋪在股道之間，由這一股的高度斜接到下一股，不會蓋住高度不同的鄰股。
 // list 是原有側線與補畫股道，rails 與 lift 是主程式已畫的股道（第一股是本線）和它們相對本線的高度差。
 const formation=(a,b,list,rails,lift,bed,side,deck)=>{
  const half=deck?2.19:1.63,top=deck?-.47:-.43,station=[a,b].map(o=>Math.min(Math.abs(o.s-home),Math.abs(o.s-home-t.length)))
  const all=[...list,...rails.map((v,j)=>({v,h:lift[j],rail:true}))].sort((m,n)=>m.v[0]+m.v[1]-n.v[0]-n.v[1])
  // 原有側線與本線同一片；其餘間距在 wide 以內才相連，車站旁放寬到隔著一座月台的寬度。
  const joined=list.filter(o=>o.old).flatMap(o=>o.v),lo=Math.min(0,...joined)-.01,hi=Math.max(0,...joined)+.01
  const wide=station.map(v=>deck?station[0]<200?14:7.25:9+4*Math.max(0,Math.min(1,(450-v)/100)))
  // 邊線：[斷面 a 的橫距, 斷面 b 的橫距, 斷面 a 的高度, 斷面 b 的高度]
  const edge=(o,way,w=[half,half])=>[o.v[0]+way*w[0],o.v[1]+way*w[1],o.h[0]+top,o.h[1]+top]
  // span 的左右高度差在兩個斷面必須相同。兩緣升降不一樣的面（扭轉）改給會跟著斷面換值的高度，
  // 四個角都落在斷面上，前後兩格才不會留縫。
  let end=0
  const ends=[a,b].map((o,j)=>({...o,get y(){end=j;return o.y}})),level=(p,q)=>Math.abs(p-q)<1e-6?p:{valueOf:()=>end?q:p}
  const face=(L,R,color,batch=side,dy=0,from=130,to=300)=>batch.span(ends,[L[0],level(L[2]+dy,L[3]+dy),from],[R[0],level(R[2]+dy,R[3]+dy),to],color,[L[1],R[1]])
  const plate=(L,R)=>{face(L,R,"#a7a69e");face(L,R,"#615f58",side,-.77)}
  // 盡頭線的端面：和兩側一樣的草坡，從路基邊緣斜到坡腳。沒有這一面，從外面看過去邊坡只剩一層皮。
  // x、y 是斷面 j 上的兩點 [橫距, 高度]；corner 是側坡的坡腳橫距，這時只補兩面坡之間的轉角。
  const bottom=-Math.min(6,Math.max(.9,a.y,b.y)+.65)
  const tip=(j,x,y,corner)=>{
   const h=[a,b][j],foot=Math.min(bottom,x[1]-.4,y[1]-.4),s=h.s+(j*2-1)*(top-bottom)*1.4,out=st.crossSection(s),bend=corner!=null
   const long=(Math.max(x[1],y[1])-foot)*1.4>=4
   const pair=[{...h,get y(){end=0;return h.y}},{...out,s,get y(){end=1;return h.y}}]
   bed.span(pair,[x[0],level(x[1],foot),long?380:130],[bend?corner:y[0],bend?foot:level(y[1],foot),long?510:300],long?grass(j):soil(1),[x[0],y[0]])
  }
  // 股道之間是碎石，往下成了邊坡就漸漸轉成草色，和主程式的草坡相接
  const soil=u=>"#"+[[230,228],[221,250],[202,158]].map(([p,q])=>Math.round(mix(p,q,Math.round(u*8)/8)).toString(16)).join("")
  // 露在外側的長坡：跟主程式草坡同一個色調。一格只能一個顏色，深淺只差一點點，差大了會看出方塊
  const grass=i=>{
   const p=a.s*.31+i*.8,v=.5+.5*Math.sin(p+1.7*Math.sin(p*.37+i*.5))
   return "#"+[[186,206],[203,223],[110,130]].map(([x,y])=>Math.round(mix(x,y,v)).toString(16)).join("")
  }
  if(deck)for(const o of list)plate(edge(o,-1),edge(o,1))
  for(const o of list)for(const j of [0,1])if(o.cut?.[j])tip(j,...[-1,1].map(way=>[edge(o,way)[j],edge(o,way)[j+2]]))
  for(let k=0;k<=all.length;k++){
   const A=all[k-1],B=all[k]
   if(A&&B){
    const gap=[0,1].map(j=>B.v[j]-A.v[j]),mean=(gap[0]+gap[1])/2
    const inner=Math.min(...A.v)>=lo&&Math.max(...B.v)<=hi,w=gap.map(v=>Math.min(half,v/2)),L=edge(A,1,w),R=edge(B,-1,w)
    if(mean<=2*half||!inner&&A.rail&&B.rail)continue
    if(deck&&(inner||mean<wide[0])){plate(L,R);continue}
    // 地面：間距或高低差愈大，中間愈往下凹；凹到兩側邊坡交會的深度，就各走各的邊坡。
    // 主程式的股道自己有草坡，比補畫的股道高時一律交給草坡。
    // 剖面五個點：兩緣、兩側路肩、最低點。只看斷面自己的數值，前後兩格共用同一個斷面，接起來才會連續。
    const sink=[],free=[],drop=v=>v<.62?v*.67/.62:.67+(v-.62)/1.4
    const cut=[0,1].map(j=>{
     const g=R[j]-L[j]||1e-6,e=R[j+2]-L[j+2],m=Math.min(.62,g/2),x=Math.max(m,Math.min(g-m,(g-1.4*e)/2))
     const fa=A.fade?.[j]??0,fb=B.fade?.[j]??0,fade=inner?0:A.rail||B.rail?Math.max(fa,fb):Math.max(A.lone?.[j]??0,B.lone?.[j]??0,Math.min(fa,fb)),fall=v=>Math.max(0,drop(v)-.43*fade)
     sink[j]=inner?0:Math.max(fade,Math.min(1,Math.max((gap[j]-wide[j])/2,(Math.abs(e)-.6)/.6)))
     free[j]=x>m&&x<g-m
     return [0,Math.min(.62,x),x,g-Math.min(.62,g-x),g].map(d=>[d,mix(L[j+2]+e*d/g,Math.max(L[j+2]-Math.max(fall(d),-e*d/g),R[j+2]-Math.max(fall(g-d),e*(g-d)/g)),sink[j]),130+170*d/g])
    })
    if(!deck&&(Math.min(...sink)<1||!free.every(Boolean)&&!(A.h[0]>B.h[0]?A:B).rail)){
     const deep=(sink[0]+sink[1])/2,at=i=>[L[0]+cut[0][i][0],L[1]+cut[1][i][0],cut[0][i][1],cut[1][i][1]],tone=(i,v)=>mix((cut[0][i][2]+cut[1][i][2])/2,v,deep)
     for(const j of [0,1])if(A.cut?.[j]||B.cut?.[j])for(let i=0;i<4;i++)tip(j,[at(i)[j],at(i)[j+2]],[at(i+1)[j],at(i+1)[j+2]])
     if(!deep)face(L,R,soil(0),bed)
     else for(let i=0;i<4;i++)face(at(i),at(i+1),soil(i%3?deep:0),bed,0,tone(i,i<2?130:300),tone(i+1,i<2?300:130))
     continue
    }
   }
   for(const [o,way]of [[A,1],[B,-1]]){
    if(!o||o.rail)continue
    const E=edge(o,way)
    if(deck){face(E,[E[0],E[1],E[2]-.77,E[3]-.77],"#afa99e");continue}
    const S=[E[0]+way*.62,E[1]+way*.62,E[2]-.67,E[3]-.67]
    const foot=Math.min(-Math.min(6,Math.max(.9,a.y,b.y)+.65),S[2]-.4),run=o.old?0:(S[2]-foot)*1.4
    const slope=[S[0]+way*run,S[1]+way*run,foot,foot+S[3]-S[2]]
    if(o.old){face(E,S,"#968a72");face(S,slope,"#817761")}
    else{
     // 這一批的紋理是道碴與水泥，整片拉開會變成平綠；長坡分成幾條，各貼沒有深淺帶的那一段（380～510）
     const n=Math.max(1,Math.round(run/2)),at=i=>S.map((v,k)=>mix(v,slope[k],i/n))
     face(E,S,soil(0),bed)
     if(run<4)face(S,slope,soil(1),bed)
     else for(let i=0;i<n;i++)face(at(i),at(i+1),grass(i),bed,0,i%2?510:380,i%2?380:510)
    }
    for(const j of [0,1])if(o.cut?.[j]){
     tip(j,[E[j],E[j+2]],[S[j],S[j+2]])
     tip(j,[S[j],S[j+2]],[S[j],S[j+2]],slope[j])
    }
   }
  }
 }
 // 高架處離本線與鄰股都在 7.25 m 以上、這一段又沒有經過月台的補畫股道，畫成另一座橋；其餘與主橋面相連。
 const bridges=paths.map(()=>[])
 const ownBridge=(j,s)=>{
  const far=x=>{
   const d=t.kind(x)===1?value(paths[j],(x-home)*sign):null
   return d!=null&&[0,...st.neighbors(x,st.crossSection(x)).map(v=>v.delta)].every(v=>Math.abs(v-d)>7.25)
  }
  if(!far(s))return false
  const hit=bridges[j].find(v=>s>=v[0]&&s<=v[1])
  if(hit)return hit[2]
  let l=s,r=s
  while(far(l-4))l-=4
  while(far(r+4))r+=4
  const lone=![st.from,st.to].some((q,k)=>{
   const m=q.s??(k?t.length:0)
   return r>m-(q.back??q.cap??0)-20&&l<m+(q.front??q.cap??0)+20
  })
  bridges[j].push([l,r,lone])
  return lone
 }
 // 這一股到斷面 s 就沒有了，而且 3 m 內沒有別股可接
 const stub=(j,v,s,way,rails)=>{
  const x=(s+way*.2-home)*sign
  if(value(paths[j],x)!=null)return false
  const center=v.ds[j]
  for(const d of rails)if(d!=null&&Math.abs(d-center)<=3)return false
  for(let k=0;k<paths.length;k++){
   if(k!==j&&v.ds[k]!=null&&Math.abs(v.ds[k]-center)<=3)return false
   const d=value(paths[k],x)*v.gap
   if(d&&Math.abs(d-center)<=3)return false
  }
  return true
 }
 const draw=(a,b,wire,bed,side,rail)=>{
  const p=section(a.s,a),q=section(b.s,b)
  if(!p||!q||!p.ds.some((v,i)=>v!=null&&q.ds[i]!=null))return false
  const protectedRails=[[0,0]],lift=[[0,0]]
  if(!f)protectedRails.push([p.gap,q.gap])
  if(generic){
   const first=a.next??st.neighbors(a.s,a),last=b.next??st.neighbors(b.s,b)
   for(const v of first){
    const u=last.find(n=>n.path===v.path)
    if(!u||v.type.kind===2||Math.abs(v.delta)<1.45||Math.abs(u.delta)<1.45||Math.hypot(v.x-u.x,v.z-u.z)>7)continue
    protectedRails.push([(v.x-a.x)*a.cs-(v.z-a.z)*a.sn,(u.x-b.x)*b.cs-(u.z-b.z)*b.sn])
    lift.push([v.y-a.y,u.y-b.y])
   }
  }
  const ordinary=protectedRails.length
  // 僅地面站場有連續路基，兩端既有橋梁保留橋下淨空。
  if(t.kind((a.s+b.s)/2)===1){
   // 新增高架股道沿已繪主股或側股接入橋面。橋下面保留淨空。
   const records=[],apart=[]
   for(let j=0;j<paths.length;j++)if(p.ds[j]!=null&&q.ds[j]!=null){
    const record=[p.ds[j],q.ds[j]]
    record.h=[p.hs[j],q.hs[j]]
    ;(j>=old&&ownBridge(j,a.s)?apart:records).push(record)
   }
   for(const [l,r,u,v] of strips(apart,2.19,7.25)){
    const own=apart.filter(o=>o[0]>l&&o[0]<r),lifted=k=>own.reduce((sum,o)=>sum+o.h[k],0)/(own.length||1)
    const m=own.length?{...a,y:a.y+lifted(0)}:a,n=own.length?{...b,y:b.y+lifted(1)}:b
    const face=(x,y,z,w,c,x1=x,z1=z)=>side.span([m,n],[x,y],[z,w],c,[x1,z1])
    face(l,-.47,r,-.47,"#a7a69e",u,v)
    face(l,-1.24,r,-1.24,"#615f58",u,v)
    for(const [x,y]of [[l,u],[r,v]])face(x,-.47,x,-1.24,"#afa99e",y,y)
    // 與主線橋墩同樣每 32 m 一座，落到地面以下。
    if(a.s%32===0){
     const c=(l+r)/2,foot=-Math.max(.9,m.y)-1.6,e=sample(m,n,Math.min(1,1.6/(b.s-a.s)))
     for(const x of [c-.8,c+.8])side.span([m,e],[x,-1.24],[x,foot],"#a9a59b",[x,x])
     for(const h of [m,e])side.span([{...h,y:h.y-1.24},{...h,y:h.y+foot}],[c-.8,0],[c+.8,0],"#9d998f")
    }
   }
   if(old<paths.length)formation(a,b,records.map(o=>({v:o,h:o.h})),protectedRails,lift,side,side,true)
   else for(const direction of [-1,1]){
    const offsets=records.filter(v=>direction*(v[0]+v[1])>0)
    if(!offsets.length)continue
    const start=direction*2.22
    const end=k=>direction*Math.max(2.22,...offsets.map(v=>direction*v[k]+2.19))
    const L=end(0),R=end(1)
    const face=(x,y,z,w,c,u=x,v=z)=>side.span([a,b],[x,y],[z,w],c,[u,v])
    face(start,-.47,L,-.47,"#a7a69e",start,R)
    face(L,-.47,L,-1.24,"#afa99e",R,R)
    face(start,-1.24,L,-1.24,"#615f58",start,R)
   }
  }
  if(f&&t.kind((a.s+b.s)/2)===0&&old<paths.length){
   const list=[]
   for(let j=0;j<paths.length;j++)if(p.ds[j]!=null&&q.ds[j]!=null&&!short[j])list.push({v:[p.ds[j],q.ds[j]],h:[p.hs[j],q.hs[j]],old:j<old,fade:[fading(j,a.s,1),fading(j,b.s,1)],lone:[fading(j,a.s),fading(j,b.s)],cut:[p,q].map((v,k)=>stub(j,v,[a,b][k].s,k*2-1,protectedRails.map(r=>r[k])))})
   if(list.length)formation(a,b,list,protectedRails,lift,bed,side,false)
  }else if(f&&t.kind((a.s+b.s)/2)===0){
   const hull=v=>[Math.min(0,...v.ds)-1.63,Math.max(0,...v.ds)+1.63]
   const [l,r]=hull(p),[u,v]=hull(q),edge=Math.min(generic?6:15,Math.max(.9,a.y,b.y)+.65)
   bed.span([a,b],[l,-.43,0],[r,-.43,869],"#a39e8f",[u,v])
   for(const [x,y]of [[l,u],[r,v]]){
    const spread=x<0?-.62:.62
    side.span([a,b],[x,-.43],[x+spread,-1.1],"#968a72",[y,y+spread])
    side.span([a,b],[x+spread,-1.1],[x+spread,-edge],"#817761",[y+spread,y+spread])
   }
  }
  drawStock(a,b,p,q,protectedRails,ordinary,bed,side,rail)
 }
 // 大型場區有上百條折線。把軌頂與路基分開，避免整個場景擠在單一編譯函式內。
 const drawStock=(a,b,p,q,protectedRails,ordinary,bed,side,rail)=>{
  for(let i=0;i<paths.length;i++){
   const x=p.ds[i],y=q.ds[i]
   if(x==null||y==null)continue
   const rise=(h,v)=>v?{...h,y:h.y+v}:h
   const m=rise(a,f?p.hs[i]:p.dy*x/p.gap),n=rise(b,f?q.hs[i]:q.dy*y/q.gap),pair=[m,n]
   const span=(batch,u,z,v,w,color,x1=u,y1=v)=>batch.span(pair,[u,z,0],[v,w,869],color,[x1,y1])
   const mid=(x+y)/2
   let l=x-1.64,r=x+1.64,l1=y-1.64,r1=y+1.64
   for(let j=0;j<protectedRails.length;j++){
    const [h,k]=protectedRails[j],edge=j<ordinary&&(!f||generic)?2.05:1.64
    if((h+k)/2<mid){l=Math.max(l,h+edge);l1=Math.max(l1,k+edge)}
    else{r=Math.min(r,h-edge);r1=Math.min(r1,k-edge)}
   }
   if(r>l&&r1>l1){
    span(bed,l,-.262,r,-.262,f?"#d2cec3":"#c3c2c0",l1,r1)
    for(const [u,v]of [[l,l1],[r,r1]])span(side,u,-.262,u,f?-.94:-.66,"#90897c",v,v)
    const start=Math.ceil(a.s)
    for(let j=start;j+.18<b.s;j++){
     const k=(j-a.s)/(b.s-a.s),e=k+.18/(b.s-a.s)
     const L=Math.max(mix(l,l1,k),mix(x,y,k)-1.08),R=Math.min(mix(r,r1,k),mix(x,y,k)+1.08)
     if(R>L)side.span([sample(m,n,k),sample(m,n,e)],[L,-.178],[R,-.178],"#918a81")
    }
   }
   // 道岔交會處裁掉已畫鋼軌佔用的範圍。兩股只有共節點才收為同一股。
   for(const off of [-.5675,.5675]){
    const u=x+off,v=y+off,cuts=[0,1],guards=[]
    for(const [h,k]of protectedRails)for(const d of [-.5675,.5675]){
     const A=h+d-u,B=k+d-v
     if(Math.min(A,B)>.07||Math.max(A,B)<-.07)continue
     guards.push([A,B])
     for(const edge of [-.07,-.002,0,.002,.07])if((A-edge)*(B-edge)<0)cuts.push((edge-A)/(B-A))
    }
    cuts.sort((a,b)=>a-b)
    for(let j=1;j<cuts.length;j++){
     const l=cuts[j-1],r=cuts[j],P=mix(u,v,l),Q=mix(u,v,r)
     if(r-l<1e-6)continue
     let x0=P-.034,x1=P+.034,y0=Q-.034,y1=Q+.034
     for(const [A,B]of guards){
      const c=mix(A,B,l),d=mix(A,B,r)
      if(c+d>0){x1=Math.min(x1,P+c-.036);y1=Math.min(y1,Q+d-.036)}
      else{x0=Math.max(x0,P+c+.036);y0=Math.max(y0,Q+d+.036)}
     }
     if(x1<=x0&&y1<=y0)continue
     if(x1<x0)x0=x1=x0<P?x0:x1
     if(y1<y0)y0=y1=y0<Q?y0:y1
     const h=guards.length?[sample(m,n,l),sample(m,n,r)]:pair
     rail.span(h,[x0,.002],[x1,.002],"#e7e3d6",[y0,y1])
     for(const [sx,sy]of [[x0,y0],[x1,y1]])rail.span(h,[sx,.002],[sx,-.178],"#775340",[sy,sy])
    }
   }
   if(!generic&&f&&(i===1||i===paths.length-1)){
    const edge=i===1?min:max
    if(Math.abs((a.s-home)*sign-edge)<1e-6||Math.abs((b.s-home)*sign-edge)<1e-6){
     const u=Math.abs((a.s-home)*sign-edge)<1e-6?m:n
     for(const [z,w] of [[.25,"#695c4c"],[.68,"#bb5238"]]){
      const p={...u,y:u.y+z},q={...u,y:u.y+z+(z<.5?.43:.19)}
      side.span([p,q],[mid-.88,0],[mid+.88,0],w)
     }
    }
   }
   protectedRails.push([x,y])
  }
 }
 t.turn1221=(a,b,wire,bed,side,rail)=>{
  if(otherDraw?.(a,b,wire,bed,side,rail))return true
  if(b.s<=joins[0]||a.s>=joins[joins.length-1])return false
  let l=a
  let low=0,high=joins.length
  while(low<high){const m=(low+high)>>1;if(joins[m]<=a.s)low=m+1;else high=m}
  for(let i=low;i<joins.length;i++){
   const s=joins[i]
   if(s<=a.s+1e-7)continue
   if(s>=b.s-1e-7)break
   const m=sample(a,b,(s-a.s)/(b.s-a.s))
   draw(l,m,wire,bed,side,rail)
   l=m
  }
  draw(l,b,wire,bed,side,rail)
  return !!t.undergroundAt?.((a.s+b.s)/2)||!!tn&&!t.tainan.surface&&a.s>=t.tainan.start&&b.s<=t.tainan.end
 }
}
}
function keepTra1221(t){
 // 環島幹線已電化。只補本線雙向列車實際行駛、缺電力標記的 OSM way，
 // 使同一股出現在對向畫面的鄰線時也有電車線。保留明示非電化及其他側線。
 // 清單來自 physical 兩方向的 runs，重建與核對用 scripts/verify_ride_tra_power.mjs。
 const missing={
  "tra-west-north": "1061049131 1061049445 1061049447 633685393 633685395 710692152 830088709",
  "tra-mountain": "1553579165 926199441",
  "tra-coast": "106915429 1214414569 1214414570 1553579165 198611896 211870602 211870608 211870609 211886405 211886410 401195743 729710118 796686557 841983987",
  "tra-west-south": "1061049217 1061049286 1061049289 1061049290 1168322976 1228832683 1228832701 1228836683 1228836688 161507827 161507828 161507832 213099737 628285541 628285542 628285543 628285544 736724330",
  "tra-south-link": "1061049302 1061049304 1175180551 1175182364 1175182366 1175182370 574743824 575070562 598401966 598599927 870548881",
  "tra-taitung": "1095607774 1175155639 1175155640 1175155647 1175170150 598401966 646361655 646361661 684291154 746106051 801832758 801832768 893102354 963147082",
  "tra-north-link": "1263202666 1263202667 1263202668 1263202686 598634600 598635176 621898432 871816767",
  "tra-yilan": "1061049314 1342590459 1366217823 1366217824 313511063 593001213 666458107 694420234 694420235 694420238 710700933 710700934 710700935 710700936 806156104",
 }[t.id.slice(0,-2)]
 if(missing){
  const wired=new Set(missing.split(' '))
  t.physical.types=t.physical.types.map(v=>v.power==null&&wired.has(v.way)?{...v,power:'contact_line'}:v)
 }
 yard1221(t)
 // 街道的平交道照這一段的線形鋪（street.js rails90），場景原點當鑰匙，只留最近幾段
 const lines=globalThis.rails90??=new Map
 if(t.position)lines.set(t.position(0).slice(0,2).join(),t)
 if(lines.size>4)lines.delete(lines.keys().next().value)
 const k=t.id+"/"+t.i,ranges=({"tra-mountain-a/1":[[2200,2760,14,"194146307","26547680"]],"tra-mountain-a/7":[[1308,1808,49,"479817561","26547688"]],"tra-mountain-a/8":[[2370,2556,53,"442254426","26547677"]],"tra-mountain-b/13":[[4148,4336,13,"26547677","442254426"]],"tra-mountain-b/14":[[788,1288,17,"26547688","479817561"]],"tra-mountain-b/20":[[3146,3766,48,"26547680","194146307"]],"tra-pingtung-a/2":[[1260,1576,0,"595516467","574405403"]],"tra-pingtung-b/17":[[144,460,20,"574405403","595516467"]],"tra-taitung-b/6":[[60,726,9,"549750562","74928729"]],"tra-west-south-a/42":[[192,282,172,"576403132","595516459"]],"tra-west-south-a/43":[[1284,1408,172,"576403132","595516459"]],"tra-west-south-a/44":[[246,284,172,"576403132","595516459"]],"tra-west-south-b/0":[[630,666,0,"595516459","576403132"]],"tra-west-south-b/1":[[370,496,0,"595516459","576403132"]],"tra-west-south-b/2":[[818,906,0,"595516459","576403132"]],"tra-yilan-a/14":[[1228,1318,58,"194064884","194064882"]],"tra-yilan-a/16":[[1524,3420,72,"107096201","194060810"]],"tra-yilan-a/18":[[4118,4192,85,"107096260","194060017"],[4220,4456,85,"107096260","194060017"]],"tra-yilan-a/22":[[620,640,105,"193630412","193939740"]],"tra-yilan-b/3":[[3912,3942,22,"193939740","193630412"]],"tra-yilan-b/7":[[942,1172,38,"194060017","107096260"],[1204,1276,38,"194060017","107096260"]],"tra-yilan-b/9":[[1980,3876,54,"194060810","107096201"]],"tra-yilan-b/11":[[3400,3490,68,"194064882","194064884"]],"tra-north-link-a/5":[[818,3658,32,"197175334","178547501"]],"tra-north-link-b/6":[[4158,7030,44,"178547501","197175334"]],"tra-mountain-a/6":[[9008,9142,47,"479986429","26547691"]],"tra-mountain-b/15":[[1730,1868,18,"26547691","479986429"]],"tra-coast-a/10":[[660,740,30,"25367792","211870538"]],"tra-coast-b/6":[[4522,4602,31,"211870538","25367792"]],"tra-pingtung-a/3":[[104,1280,0,"595516467","574405403"]],"tra-pingtung-a/4":[[110,1018,0,"595516467","574405403"]],"tra-pingtung-b/15":[[2768,3678,20,"574405403","595516467"]],"tra-pingtung-b/16":[[178,1354,20,"574405403","595516467"]],"tra-taitung-a/19":[[1544,2212,34,"74928729","549750562"]],"tra-taitung-a/20":[[60,2412,34,"74928729","549750562"]],"tra-taitung-b/5":[[3768,6120,9,"549750562","74928729"]],"tra-west-south-a/39":[[1242,1970,172,"576403132","595516459"]],"tra-west-south-a/40":[[86,1050,172,"576403132","595516459"]],"tra-west-south-a/41":[[86,1504,172,"576403132","595516459"]],"tra-west-south-b/3":[[184,1604,0,"595516459","576403132"]],"tra-west-south-b/4":[[86,1052,0,"595516459","576403132"]],"tra-west-south-b/5":[[88,816,0,"595516459","576403132"]],"tra-taitung-a/0":[[1770,1794,44,"372059091","700495282"]],"tra-taitung-b/25":[[6322,6346,43,"372059091","700495282"]],"tra-south-link-a/4":[[13106,17526,15,"81151569","575070551"],[17938,17978,16,"81151563","575070553"],[18856,19450,18,"81151552","575070557"]],"tra-south-link-b/6":[[3714,4308,18,"81151552","575070557"],[5186,5226,16,"81151563","575070553"],[5638,10058,15,"81151569","575070551"]],"tra-west-north-a/7":[[3672,3690,127,"365993923","365993922"],[4520,4614,21,"194118020","194118029"]],"tra-west-north-b/28":[[512,548,98,"194118029","194118020"]]})[k]||[],joints=({"tra-west-north-a/9":[[828,834,24,"23403470","194118022",[4.5156,4.5475,4.5798,4.6124]],[2150,2258,25,"194118022","194118021",[5.1131,5.0869,5.0597,5.0318,5.0033,4.9748,4.9463,4.918,4.8899,4.8622,4.8352,4.8091,4.7841,4.7605,4.7384,4.718,4.6993,4.6823,4.6672,4.6539,4.6426,4.6332,4.6259,4.6208,4.6177,4.6167,4.6177,4.6209,4.6261,4.6333,4.6426,4.6537,4.6664,4.6806,4.6959,4.7121,4.7291,4.7467,4.7646,4.7827,4.8008,4.8186,4.8361,4.8531,4.8693,4.8845,4.8987,4.9115,4.9228,4.9325,4.9403,4.946,4.9495,4.9508,4.9499]],[5662,5724,26,"194118021","194118023",[3.0531,3.0577,3.0631,3.0693,3.0764,3.0844,3.0935,3.1036,3.1148,3.127,3.1403,3.1546,3.17,3.1864,3.2039,3.2224,3.2417,3.2618,3.2826,3.304,3.3259,3.3482,3.3708,3.3934,3.416,3.4383,3.4602,3.4815,3.502,3.5216,3.5403,3.558]]],"tra-west-north-b/26":[[686,750,92,"615600482","194118011",[3.5567,3.5401,3.5226,3.5041,3.4847,3.4644,3.4433,3.4218,3.3998,3.3777,3.3556,3.3336,3.3119,3.2906,3.2699,3.2497,3.2303,3.2118,3.1941,3.1774,3.1618,3.1473,3.1338,3.1214,3.11,3.0996,3.0904,3.0821,3.0749,3.0686,3.0632,3.0586,3.0547]],[4152,4260,93,"194118011","194118012",[4.953,4.9525,4.9498,4.9447,4.9376,4.9285,4.9176,4.9051,4.8912,4.8762,4.8601,4.8432,4.8256,4.8076,4.7893,4.771,4.7527,4.7348,4.7174,4.7006,4.6847,4.6699,4.6565,4.6446,4.6345,4.6265,4.6204,4.6165,4.6146,4.6148,4.6172,4.6216,4.6282,4.6368,4.6475,4.6602,4.6748,4.6912,4.7094,4.7294,4.7511,4.7743,4.799,4.8249,4.8518,4.8794,4.9075,4.9358,4.9643,4.9928,5.0213,5.0494,5.0768,5.1031,5.1281]],[5576,5582,94,"194118012","194118031",[4.538,4.5119,4.486,4.4605]]]})[k]||[]
 const mouths=({"tra-west-south-a/29":[[754,762,142,143]],"tra-west-south-b/14":[[3146,3156,29,30]],"tra-west-north-a/1":[[1076,1078,4,5]],"tra-west-north-a/12":[[1716,1718,27,28],[1752,1754,28,29]],"tra-west-north-a/15":[[1614,1618,33,34],[1468,1470,32,33]],"tra-west-north-b/20":[[230,232,86,87],[376,380,87,88]],"tra-west-north-b/23":[[800,802,92,92],[764,766,91,92]],"tra-west-north-b/34":[[730,732,112,112]],"tra-mountain-a/1":[[2118,2122,13,14]],"tra-mountain-a/3":[[2334,2336,29,30]],"tra-mountain-a/4":[[320,324,35,36],[650,654,36,37]],"tra-mountain-a/6":[[706,708,44,45],[8056,8058,45,46]],"tra-mountain-a/8":[[2816,2818,53,54]],"tra-mountain-b/13":[[3886,3888,12,13],[3874,3876,11,12]],"tra-mountain-b/15":[[2814,2816,19,20]],"tra-mountain-b/17":[[3486,3490,26,27],[3818,3822,27,28]],"tra-mountain-b/18":[[3274,3276,33,34],[4244,4246,34,35]],"tra-coast-a/10":[[658,660,29,30],[740,742,30,31]],"tra-coast-b/6":[[4602,4604,31,31],[4520,4522,30,31]],"tra-pingtung-a/4":[[1016,1018,0,1]],"tra-pingtung-b/15":[[2766,2768,19,20]],"tra-south-link-a/4":[[208,212,2,3]],"tra-south-link-b/6":[[22952,22956,9,10]],"tra-taitung-a/16":[[1644,1648,19,20],[3952,3956,20,21]],"tra-taitung-a/17":[[1938,1942,23,24]],"tra-taitung-a/19":[[1542,1544,33,34]],"tra-taitung-b/6":[[726,728,9,10]],"tra-taitung-b/8":[[2884,2888,18,19],[1738,1742,16,17]],"tra-taitung-b/9":[[1620,1622,21,22],[3924,3928,22,23]],"tra-north-link-a/5":[[774,778,31,32],[3866,3872,32,33]],"tra-north-link-a/7":[[1302,1304,39,40],[11616,11618,40,40]],"tra-north-link-a/8":[[174,176,44,45],[1800,1802,45,46]],"tra-north-link-a/10":[[566,568,59,60],[400,402,58,59]],"tra-north-link-b/1":[[5316,5320,13,14],[5484,5486,14,15]],"tra-north-link-b/3":[[1924,1926,29,30],[3544,3546,30,31]],"tra-north-link-b/4":[[1492,1494,35,36],[11806,11808,36,37]],"tra-north-link-b/6":[[3942,3946,43,44],[7040,7044,44,45]],"tra-yilan-a/12":[[2342,2344,44,45],[1576,1580,43,44],[2484,2488,45,46]],"tra-yilan-a/13":[[1744,1746,50,51],[2160,2164,51,52]],"tra-yilan-a/14":[[814,816,57,58],[1516,1518,58,59]],"tra-yilan-a/18":[[3632,3634,82,83],[4494,4498,85,86],[4880,4884,88,89],[3364,3366,81,82],[4030,4034,84,85],[5002,5004,89,90],[4858,4860,87,88]],"tra-yilan-a/20":[[3094,3098,100,101]],"tra-yilan-a/22":[[338,342,104,105],[1932,1934,106,107],[2342,2344,107,107],[3800,3804,116,117],[3948,3950,117,118],[918,922,105,106]],"tra-yilan-a/23":[[2956,2958,119,120],[3256,3258,120,121],[3908,3912,123,124],[4290,4292,124,124]],"tra-yilan-b/2":[[798,800,2,3],[1176,1180,3,4]],"tra-yilan-b/3":[[2614,2616,20,21],[4212,4214,22,23],[590,592,7,8],[736,740,8,9],[2202,2204,19,20],[3630,3634,21,22]],"tra-yilan-b/5":[[498,502,25,26]],"tra-yilan-b/7":[[516,518,37,37],[900,902,38,38],[1756,1760,40,41],[394,398,36,37],[1358,1362,38,39],[2024,2026,41,42],[538,542,37,38]],"tra-yilan-b/11":[[3198,3200,67,68],[3900,3902,68,69]],"tra-yilan-b/12":[[2822,2826,72,73],[2404,2406,71,72]],"tra-yilan-b/13":[[1242,1244,77,78],[2324,2326,79,79],[1098,1100,76,77],[2008,2012,78,79]]})[k]||[]
 const st=t.style,base=st.boreOffset
 // 同一孔的雙線隧道，兩股間距偶爾超過主程式的上限，對向軌會斷一小段。前後都畫得出來（或就在洞口）的短缺口，自動當成同一孔接起來。
 // 地下站的站場（undergroundAt）自己有斷面，站場到雙線隧道之間的缺口也算。
 const covered=s=>base(s)||t.undergroundAt?.(s)||ranges.some(([a,b])=>s>=a&&s<=b)||joints.some(([a,b])=>s>=a&&s<=b)
 const wide1=k==="tra-north-link-a/5"||k==="tra-north-link-b/6"?10.5:k==="tra-west-south-a/40"||k==="tra-west-south-b/4"?9.5:8.5
 const wideAt=s=>Object.values(t.undergroundYards??{}).some(y=>s>y.start-200&&s<y.end+200)?Math.max(9.5,wide1):wide1
 // 兩股離不到 7 公尺，中間放不下兩孔各自的壁，一定是同一孔，缺口多長都接。
 // 接不起來就是真的分成兩孔。鄰股在哪裡離開這一孔記在 forks1228，車站程式在那裡開一個洞口，免得鋼軌插進牆裡。
 t.forks1228=null
 const forks=(from,to)=>{
  for(const s of to-from<100?[]:[from,to]){
   const h=st.crossSection(s),v=st.neighbors(s,h).find(v=>v.type.kind===2&&v.type.gauge===1067&&Math.abs(v.delta)>2.5&&Math.abs(v.delta)<7&&Math.abs(v.y-h.y)<.8)
   if(v)(t.forks1228??=[]).push({s,d:v.delta,dir:s===from?1:-1})
  }
 }
 const close=(from,to,far=false)=>{
  const add=[]
  for(let s=from;s<=to;s+=2){
   const h=st.crossSection(s),a=st.at(s)
   const v=st.neighbors(s,h).filter(v=>v.type.kind===2&&v.type.gauge===1067&&v.type.layer===a.layer&&Math.abs(v.delta)>2.15&&Math.abs(v.delta)<(far?7:wideAt(s))&&Math.abs(v.y-h.y)<.8&&v.cs*h.cs+v.sn*h.sn>.99).sort((p,q)=>Math.abs(p.delta)-Math.abs(q.delta))[0]
   if(!v)return forks(from,to)
   const index=t.physical.parallel.indexOf(v.path),last=add[add.length-1]
   if(last&&last[2]===index&&last[3]===a.way&&last[4]===v.type.way)last[1]=s
   else add.push([s,s,index,a.way,v.type.way])
  }
  ranges.push(...add)
 }
 for(let s=-256,seen=null,gap=null;s<=t.length+1024;s+=2){
  const inside=t.kind(s)===2&&st.at(s).gauge===1067
  if(!inside||covered(s)){
   if(gap!==null&&(seen||inside))close(gap,s-2,s-gap>(seen&&inside?200:40))
   gap=null;seen=inside
  }else gap??=s
 }
 if(!ranges.length&&!joints.length&&!mouths.length)return
 const seams=new Map()
 for(const mark of mouths){
  const [a,b,left,right]=mark
  const end=(s,i)=>{
   const h=st.crossSection(s)
   return st.neighbors(s,h).find(v=>v.path===t.physical.parallel[i]&&v.type.gauge===1067&&v.delta>((k==="tra-yilan-a/22"&&a===918||k==="tra-yilan-b/3"&&a===3630)?2.07:2.5)&&v.delta<(k.startsWith("tra-coast-")?6.6:5.85)&&Math.abs(v.y-h.y)<.3&&v.cs*h.cs+v.sn*h.sn>.98)
  }
  const p=end(a,left),q=end(b,right)
  if(!p||!q||Math.abs(p.delta-q.delta)>.55||Math.hypot(q.x-p.x,q.z-p.z)>b-a+.45||Math.abs(q.y-p.y)>.4)continue
  const part=(s,v)=>seams.set(s,{...v,s,rail1221:v.delta>5.85||v.delta<2.15,splice1221:mark,type:{...v.type,kind:t.kind(s+1)}})
  part(a,p);part(b,q)
  for(let s=a+2;s<b;s+=2){
   const m={...p},len=Math.hypot(p.cs+q.cs,p.sn+q.sn)
   for(const key of ['x','y','z','delta'])m[key]=p[key]+(q[key]-p[key])*(s-a)/(b-a)
   m.cs=(p.cs+q.cs)/len;m.sn=(p.sn+q.sn)/len
   part(s,m)
  }
 }
 const choose=(s,h,list,pad)=>{
  const a=st.at(s)
  // 兩個方向的本線資料同一股（same）的地方，另一股是 fill_ride_parallels.mjs 補的（bore）才有得選
  if(a.kind!==2||a.gauge!==1067||st.same(s)&&!list.some(v=>v.type.bore))return
  for(const [start,end,index,main,other] of ranges){
   if(s<start-pad||s>end+pad||a.way!==main)continue
   const q=list.find(v=>v.path===t.physical.parallel[index]&&v.type.way===other)
   const wide=q&&Math.abs(q.delta)
   if(q&&q.type.kind===2&&q.type.gauge===1067&&a.layer===q.type.layer&&wide>2.15&&wide<wideAt(s)&&Math.abs(q.y-h.y)<.8&&q.cs*h.cs+q.sn*h.sn>.99)return {...q,rail1221:true}
  }
  for(const joint of joints){
   const [start,end,index,left,right,offset]=joint
   if(s<start||s>end)continue
   const v=list.find(q=>q.path===t.physical.parallel[index]&&q.type.way===left||q.path===t.physical.parallel[index+1]&&q.type.way===right)
   if(v)return {...v,splice1221:joint}
   if(list.length||s<=start||s>=end)continue
   const u=(s-start)*.5,i=Math.floor(u),delta=offset[i]+(offset[i+1]-offset[i])*(u-i)
   const p=t.physical.parallel[index],type=t.physical.types[p[p.length-1][4]]
   return {s,x:h.x+h.cs*delta,y:h.y,z:h.z-h.sn*delta,cs:h.cs,sn:h.sn,delta,path:p,type,splice1221:joint}
  }
 }
 const boreOffset=s=>{
  // 對向軌比本線晚幾公尺才算進洞時，洞口還是同一個，牆從洞口就要照兩股開
  const orig=base(s)||t.kind(s)===2&&seams.get(2*Math.round(s/2))?.delta||0
  if(orig||!ranges.some(([a,b])=>s>=a-32&&s<=b+32)&&!joints.some(([a,b])=>s>=a&&s<=b))return orig
  const h=st.crossSection(s)
  return choose(s,h,st.neighbors(s,h),32)?.delta||orig
 }
 // 地面挖洞與鄰車看不看得見，主程式各自問 style 這一孔多寬
 if(ranges.some(([,,i])=>t.physical.parallel[i]?.some(v=>t.physical.types[v[4]].bore)))st.boreOffset=boreOffset
 t.rail1221=(s,h,list)=>{
  const q=seams.get(s)||choose(s,h,list,0)
  return q?[q,...list.filter(v=>v.path!==q.path)]:list
 }
 return {style:{boreOffset}}
}
  window.rideRoutes.rail1221=keepTra1221
  function script(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = src;
      tag.async = false;
      tag.onload = resolve;
      tag.onerror = () => reject(Error('載入失敗 ' + src));
      document.head.appendChild(tag);
    });
  }
  // 單獨試乘時按目錄時間逐站停靠，地圖的實際車次由 trip23.load 傳入。
  function demoPlan(selected, stop, q) {
    const stations = selected.stations;
    let sec = 36000;
    const stops = stations.map(({name,duration}, i) => {
      const arrSec = sec;
      const depSec = sec + (i && i < stations.length - 1 ? 20 : 0);
      sec = depSec + (duration || 0);
      return { name, arrSec, depSec, stop:true };
    });
    return {train:q.get('train90'), stops, start:{part:0, leg:stop, t:0},
      parts:[{line:selected.id,first:0,last:stops.length-2,
        from:stops[0].name,to:stops.at(-1).name,stop:true}]};
  }
  // 開列車時沒有地圖告訴車窗現在在哪。太陽照這一段起站的經緯度算，冬天的南部才不會早十分鐘天黑。
  async function whereabouts() {
    const { placeAt } = await import('../../drive/core/weather.js');
    const tell = () => {
      const { line, leg } = window.core90, at = placeAt(line.p, line.stations[leg].s);
      if (at) window.RideEnv?.set({ pos: { lon:at[0], lat:at[1] } });
    };
    window.RideDrive.on('ready', tell);
    window.RideDrive.on('leg', () => setTimeout(tell, 1000)); // 換線時線路資料晚一步才換
  }
  async function boot() {
    const selected = catalog.find(r => r.id === line);
    const stop = Number(q.get('stop'));
    if (!Number.isInteger(stop) || stop < 0 || stop >= selected.stations.length-1) throw Error('站序錯誤');
    const label = document.createElement('p');
    label.id = 'fleetLabel';
    document.getElementById('choose').after(label);

    // 全線沿用同一份動捕和人物模型，在車包建立乘客前載入。
    await Promise.all([script('../../runtime/modules/people/cast.js'), script('book/' + line + '.js'),
      ...['near', 'calm'].map(name => import(`../runtime/modules/motion/${name}.js`).catch(e => console.warn(e))), // near：蓋第一塊場景就用得到，等車包自己載會太晚；calm：背後備車時切小塊做
      script('modules/ground/trees.js').catch(e => console.warn(e)), ...route.preload.map(src => script(src.replace('{line}', line)))]);
    if (ground) await script('ground/tainan.js');
    await script('../../runtime/modules/rivers/river93.js').catch(e => console.warn(e)); // 要排在山坡（slopes.js）後面
    const trip = await import('./runtime/trip/c15m-ride.mjs');
    const boarding = trip.install(q, q.get('externalPlan') === '1' ? null : demoPlan(selected,stop,q));
    if (q.has('drive')) {
      await script('../../runtime/modules/drive/drive.js');
      whereabouts().catch(e => console.warn(e));
    }
    await boarding;
    await (window.RideDrive?.pack ?? script)('../packs/' + route.pack + '.js');
    // 只續播因分頁隱藏而暫停的這一趟。回到地圖時保留的預載車廂必須靜音停駛。
    let resumeRide = null;
    const pauseOnHide = document.onvisibilitychange;
    document.onvisibilitychange = () => {
      const core = window.core90;
      if (document.hidden) {
        if (core?.playing) resumeRide = core;
        pauseOnHide?.call(document);
        return;
      }
      const wasPlaying = resumeRide;
      resumeRide = null;
      if (core && wasPlaying === core && !core.playing && !window.frameElement?.inert) core.play(true);
    };
    if (document.hidden) document.onvisibilitychange();
    const through = await import('./runtime/trip/c15m-fallback-ui.mjs');
    through.mount();
    const screens = await import('./runtime/trip/c15m-display.mjs');
    await screens.mount(1);
    await window.trip23.ready;
    if (sleigh) {
      const m=await import('./runtime/sleigh.mjs');
      await m.mount();
    }
  }
  window.startRide = () => boot().catch(e => {
    window.rideFailed = true;
    document.getElementById('boot').textContent = '列車視角載入失敗';
    console.error(e);
  });
})();
