// A9 meet90：試乘中遇到的每一班車都照班表與派車資料。外觀用正式站 blender-map-v1 車模與 formations.js 編組。
// mount90(scene,trip,old) 取代 Y37 的示意對向車（old），回傳每格呼叫的 update(st)→對向車車頭在本車里程上的位置或 null。
// 位置一律經過 trip.style.crossSection／neighbors（路徑函式），不寫死座標；curve90 換路徑後照樣跟著走。
import * as T from '../three.js'
import * as S from './service.mjs'
import {formationFor,assembleFormation} from './models/formations.js'
import {stockFor,carGeometry} from './stock90.js'
import {aside,bore,createGrid,STEP} from './lanes.mjs'
import {facing,REACH} from '../../../runtime/modules/passing/facing.mjs'
import {doorsOf} from '../../../runtime/modules/passing/doors.mjs'
import {queue} from '../../../runtime/modules/passing/queue.mjs'
const BASE=new URL('./',import.meta.url)
const q=new URLSearchParams(location.search)
const DRIVE=q.get('drive')==='1' // 開列車：停在月台的車會開門
// 列車模型與編組的載入設定。
// 機捷直達往臺北時行李車領頭（fleet.mjs carList 的 rev）與環境圖路徑。預設開，train136=0 關，train136=y71 退回 Y71 四型（./y71/）。
// 頁面已有別人裝好的 train136 就不覆蓋。沒有型號的車（make 回 null）照原本畫。
if(q.get('train136')!=='0'&&!globalThis.train136){try{const [m,{dressed}]=await Promise.all([import('./c137/train136.mjs'),import('../modules/outside/dressed.mjs')]);globalThis.train136=dressed(m)}catch(e){console.warn('A9 載入正式車身失敗，改用內建車模',e)}}
const state=globalThis.meet90||(globalThis.meet90={})
const json=async u=>{const r=await fetch(new URL(u,BASE));if(!r.ok)throw Error('A9 載入失敗 '+u+' '+r.status);return r.json()}
let manifestP=null
const geoCache=new Map()
// 每個網格只下載一次；換線時釋放不用的，最多留 8 份。
async function meshGeometry(id,Lt,sy,groundZ){
 const key=id+'|'+Lt.toFixed(3)+'|'+sy.toFixed(4)
 if(geoCache.has(key)){const e=geoCache.get(key);geoCache.delete(key);geoCache.set(key,e);return e}
 const man=await manifestP,meta=man.meshes[id]
 const r=await fetch(new URL('models/'+meta.file,BASE));if(!r.ok)throw Error('車模 '+id+' '+r.status)
 const buf=await r.arrayBuffer();if(buf.byteLength!==meta.byteLength)throw Error('車模長度不符 '+id)
 const f=new Float32Array(buf),n=f.length/10
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),win=new Float32Array(n)
 // 正式車模是縮短的 Q 版（約 9 m）。不整節等比拉長：車頭車尾兩端與轉向架照寬度比例（k）維持原形，
 // 只拉長中段車身；轉向架整組平移到真實位置（距車端約 15.5%），寬度收進車身內。
 const x0=meta.min[0],Lm=meta.max[0]-x0,H=meta.max[2]-groundZ,k=sy
 let E=.14*Lm;if(Lt-2*E*k<=0)E=0
 const mid=E?(Lt-2*E*k)/(Lm-2*E):Lt/Lm
 const mapX=u=>E&&u<E?u*k:E&&u>Lm-E?Lt-(Lm-u)*k:E*k+(u-E)*mid
 // 轉向架：三個頂點都在 27% 車高以下、長度不到 20% 車模長的三角形；前後各一群，取重心平均當轉向架中心。
 const bog=new Uint8Array(n/3),acc=[[0,0],[0,0]]
 for(let t=0;t<n/3;t++){
  let lo=true,mn=1e9,mx=-1e9,cx=0
  for(let j=0;j<3;j++){const o=(t*3+j)*10;if(f[o+2]-groundZ>.27*H)lo=false;const u=f[o]-x0;mn=Math.min(mn,u);mx=Math.max(mx,u);cx+=u/3}
  if(!lo||mx-mn>.2*Lm||cx<.08*Lm||cx>.92*Lm)continue
  const side=cx<Lm/2?0:1;bog[t]=side+1;acc[side][0]+=cx;acc[side][1]++
 }
 const bc=acc.map(a=>a[1]?a[0]/a[1]:null),bt=[.155*Lt,Lt-.155*Lt]
 const srgb=v=>Math.pow(v,2.2)
 let lampZ=-1e9,signZ=-1e9
 for(let i=0;i<n;i++){
  const o=i*10,u=f[o]-x0,b=bog[(i/3)|0]
  let z,yk=k,nzk=E&&u>=E&&u<=Lm-E?mid:k
  if(b&&bc[b-1]!=null){z=bt[b-1]+(u-bc[b-1])*k;yk=k*.86;nzk=k}else z=mapX(u)
  // 車模 +X 前、+Y 左、+Z 上 → 車廂座標 x 左、y 上、z 前。
  pos[i*3]=f[o+1]*yk;pos[i*3+1]=(f[o+2]-groundZ)*k;pos[i*3+2]=z-Lt/2
  const nx=f[o+4]/yk,ny=f[o+5]/k,nz=f[o+3]/nzk,l=Math.hypot(nx,ny,nz)||1
  nor[i*3]=nx/l;nor[i*3+1]=ny/l;nor[i*3+2]=nz/l
  // 車模頂點色是 sRGB 數值（正式站同一份），轉線性再交給 Lambert，避免整車發白、玻璃變淺藍。
  col[i*3]=srgb(f[o+6]);col[i*3+1]=srgb(f[o+7]);col[i*3+2]=srgb(f[o+8])
  const h=(f[o+2]-groundZ)/H
  if(h>.26&&h<.4)lampZ=Math.max(lampZ,pos[i*3+2])
  if(h>.66&&h<.78)signZ=Math.max(signZ,pos[i*3+2])
 }
 // 側窗玻璃：與正式站 prepareWindowLighting 同一判準（高光澤、深色、面朝側面）；再壓暗成深色玻璃。
 for(let i=0;i<n;i+=3){
  let ok=true
  // 另一種：車頭車型（DR1000、EMU800 頭車、太魯閣、普悠瑪、E1000、DR3100、E200、DL25）側窗是米白色面（約 1.00／0.95／0.79），一樣當窗。
  for(let j=i;j<i+3;j++){const o=j*10;if(!(f[o+9]>.78&&f[o+6]<.2&&f[o+7]<.35&&f[o+8]<.4)&&!(f[o+6]>.95&&f[o+7]>.9&&f[o+8]>.7&&f[o+8]<.85)){ok=false;break}}
  if(!ok)continue
  const o=i*10,ax=f[o+10]-f[o],ay=f[o+11]-f[o+1],az=f[o+12]-f[o+2],bx=f[o+20]-f[o],by=f[o+21]-f[o+1],bz=f[o+22]-f[o+2]
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
  if(Math.abs(ny)<Math.hypot(nx,ny,nz)*.75)continue
  win[i]=win[i+1]=win[i+2]=1
  for(let j=i;j<i+3;j++){col[j*3]=.012;col[j*3+1]=.02;col[j*3+2]=.026}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3))
 g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('win',new T.BufferAttribute(win,1))
 g.computeBoundingSphere()
 const e={g,tris:n/3,lampZ:lampZ>-1e8?lampZ:Lt/2,signZ:signZ>-1e8?signZ:Lt/2,height:H*k}
 geoCache.set(key,e)
 while(geoCache.size>8){const [kk,v]=geoCache.entries().next().value;v.g.dispose();geoCache.delete(kk)}
 return e
}
// 材質：Lambert＋頂點色，吃場景同一組燈與霧；夜間側窗自發光，雨天車身略暗、反光降低。
const night={value:0},wet={value:0},shade={value:1},lit={value:0}
let bodyMat=null
function material(){
 if(bodyMat)return bodyMat
 bodyMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 bodyMat.onBeforeCompile=sh=>{
  sh.uniforms.night90=night;sh.uniforms.wet90=wet;sh.uniforms.shade90=shade;sh.uniforms.lit90=lit
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float win;varying float vWin90;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWin90=win;')
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float night90;uniform float wet90;uniform float shade90;uniform float lit90;varying float vWin90;')
   .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=(1.-.18*wet90)*shade90;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vWin90*max(night90,lit90)*vec3(1.,.84,.6)*.42;')
 }
 return bodyMat
}
// 遠景用的盒狀車廂：12 個三角形，同色。
let boxGeo=null
const boxMat=new T.MeshLambertMaterial({color:0xb8bec4})
function box(){if(!boxGeo){boxGeo=new T.BoxGeometry(1,1,1);boxGeo.translate(0,.5,0)}return boxGeo}
// 目的地顯示：一張 256×64 的字圖，站牌配色。
function signTexture(text,express){
 const c=document.createElement('canvas');c.width=256;c.height=64
 const x=c.getContext('2d');x.fillStyle='#060a0e';x.fillRect(0,0,256,64)
 x.fillStyle=express?'#ff9a3c':'#ffd36b';x.font='600 34px "PingFang TC","Noto Sans TC",system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle'
 x.fillText(text,128,34)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
// 頭燈兩白、尾燈兩紅合成一次送繪。
let dotTex=null
function dot(){if(dotTex)return dotTex;const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'#fff');g.addColorStop(.45,'#fff');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,32,32);dotTex=new T.CanvasTexture(c);return dotTex}
const lampMat=new T.PointsMaterial({vertexColors:true,size:.34,sizeAttenuation:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
// 車廂間的貫通道（風擋）：深灰盒，一班一次送繪。
const gangMat=new T.MeshLambertMaterial({color:0x2a2e31})
const NAMES={emu3000:'EMU3000',temu1000:'TEMU1000 太魯閣',temu2000:'TEMU2000 普悠瑪',e1000:'E1000 推拉式',dr3100:'DR3100',e200:'E200＋莒光客車',dr1000:'DR1000',emu500:'EMU500',emu600:'EMU600',emu700:'EMU700',emu800:'EMU800 代表',emu900:'EMU900',
 '700t':'700T',dl25:'柴油機車＋阿里山號客車'} // 林鐵機車號不分班（C137 車身取 DL39 外廓），只寫車種
const KIND={tra_sched:1}
// 機捷直達車：TDX 時刻表的停站型態（連續兩個停站是 臺北車站–新北產業園區、新北產業園區–長庚醫院、長庚醫院–機場第一航廈 其一）。
const EXPRESS_PAIRS=new Set(['0-2','2-7','7-11'])
function airportExpress(G,t){if(G.group!=='tymc-A')return false;for(let k=1;k<t.st.length;k++){const a=t.st[k-1][0],b=t.st[k][0];if(EXPRESS_PAIRS.has(Math.min(a,b)+'-'+Math.max(a,b)))return true}return false}
function vehicleFor(G,t){
 // 捷運、輕軌：沒有正式車模也沒有車號，車身用試乘頁原本的通用對向車（stock90.js，有窗有門），節數、車長、車寬照該線編組、色帶換線色；HUD 標「班表推算」。
 if(G.sys==='metro'){const stock=stockFor(String(state.routeId||'').replace(/-[ab]$/,''),t.color);return stock?{metro:true,spec:{id:'metro',stock,color:t.color}}:{}}
 const sys=G.sys==='tra'?'tra_sched':G.sys==='thsr'?'thsr_sched':'afr_sched'
 const v={systemId:sys,carName:t.k,trainNo:t.n,branchId:G.group.replace(/^tra-/,'')}
 return {v,spec:formationFor(v,'actual')}
}
// HUD：併進試乘頁左上資訊區（#rideTop50），排在「距下一站」那一列下面，一行、不擋擋風玻璃，不用按關閉。
// 找不到 #rideTop50（別版入口頁）才退回固定在左上。hud90=0 整個不顯示。
let hud=null
const unseen=new Map() // 就在眼前、卻整列沒畫的同向車：車次 → 最後一格的時刻
function hudLine(){
 if(hud?.isConnected)return hud
 if(q.get('hud90')==='0')return null
 hud=document.createElement('div');hud.id='meet90';hud.setAttribute('role','status')
 const top=document.getElementById('rideTop50')
 hud.style.cssText='font-size:12px;line-height:1.4;padding:4px 8px;border-radius:6px;border:1.5px solid var(--gold);background:var(--paper);color:var(--ink-strong);font-weight:700;box-shadow:0 1px 0 var(--line);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:fit-content;max-width:100%;min-width:0;pointer-events:none;opacity:0;transition:opacity .35s'
 if(top){hud.style.gridColumn='1 / -1';hud.style.gridRow='3';hud.style.justifySelf='start';top.appendChild(hud)}
 else{hud.style.position='fixed';hud.style.zIndex='2';hud.style.left='var(--pad,16px)';hud.style.top='calc(var(--pad,16px) + 96px)';hud.style.maxWidth='min(310px,44vw)';document.body.appendChild(hud)}
 return hud
}
// 出現與收掉的時間：以相機所在的車端為準（車尾視角時 A13 傳進來的 st.s 是車尾里程）。
// 對向：對方車頭到相機前約 15 秒出現，對方車尾通過相機後 3 秒收掉；同向超越、站內待避相對速度小，最多留 60 秒。
function hudWindow(tr,off){
 const e=tr.e,vc=Math.max(+e.vRel||0,0)/3.6,len=tr.model.lengthM
 if(vc>3){const a=e.T+off/vc;return [a-15,a+len/vc+3]}
 return [e.T-15,e.T+Math.min(60,(len+off)/Math.max(vc,.5))+3]
}
// 由長到短的幾種寫法；放不下就換下一種，車次與目的地永遠留著，車種、車型放得下才加。
// 捷運、輕軌車身名（C137 型號 → 資訊條短名）；同線另有他型的標「代表」（型號表：板南 C321／C341、淡水信義 C301／C381、
// 文湖 APM256／VAL256、高雄輕軌一期／二期）。
const M137={krtc:'高捷電聯車',br:'APM 256',yellow:'環狀線電聯車',danhai:'行武者號',caf:'Urbos 3',citadis:'Citadis X05',airport:'1000 型普通車',express:'2000 型直達車',tmrt:'中捷電聯車',c371:'C371',c321:'C321',c341:'C341',c301:'C301',c381:'C381'}
const REP137=new Set(['c321','c381','br','caf'])
function hudFor(tr,Tn,off=0){
 const e=tr.e,[a,b]=hudWindow(tr,off)
 if(!(Tn>=a&&Tn<=b))return null
 // 捷運、輕軌沒有官方車次：用「起站發車時分＋起站」當班次（班表可查），車身寫型號短名；長到短三種，最短仍留班次與目的地。
 if(tr.model.stock){
  const r=tr.t.st[0],dep=r?S.hhmm(r[2]??r[1]):'',org=String(tr.t.o||'').replace(/(?<!車)站$/,''),m=tr.custom?.meta?.model
  const body=m?(M137[m]||m)+(REP137.has(m)?' 代表':''):'通用車身'
  return [`${e.kind}　${dep} ${org}發　往${tr.t.d}　${body}（班表推算）`,`${e.kind}　${dep} 發　往${tr.t.d}　${body}`,`${e.kind}　${dep} 發　往${tr.t.d}`]
 }
 const head=`${e.kind}${e.est?'（推估）':''}　${tr.t.n} 次　往${tr.t.d}`,model=(NAMES[tr.model.id]||tr.model.id)+(tr.model.countBasis==='estimated'?'（推估）':'')
 return [`${head}　${tr.t.ty.replace('區間快','區間快車')}　${model}`,`${head}　${model}`,head]
}
// 資訊條可用寬度：同一高度有右上控制列（#tools）就到它左邊 8 px，否則到畫面右緣留 8 px。
function fitHud(h,list){
 h.style.maxWidth='none';h.textContent=list[0]
 const r=h.getBoundingClientRect(),t=document.getElementById('tools')?.getBoundingClientRect()
 const right=t&&t.width&&t.top<r.bottom&&t.bottom>r.top?t.left-8:innerWidth-8
 h.style.maxWidth=Math.max(120,right-r.left)+'px'
 for(const x of list){h.textContent=x;if(h.scrollWidth<=h.clientWidth+1)break}
 h.title=list[0]
}
export async function prepare(routeId,i){
 const g=routeId.slice(0,-2)
 manifestP??=json('models/manifest.json')
 state.G=state.G?.group===g?state.G:await json('data/'+g+'.json')
 const date=q.get('date90')||undefined,time=q.get('time90')
 const sec=time?time.split(':').reduce((a,x,k)=>a+(+x)*[3600,60,1][k],0):undefined
 const train=q.get('train90')||state.train||undefined
 let pick=S.pickTrain(state.G,routeId,i,{date,sec,train})
 if(!pick&&train)pick=S.pickTrain(state.G,routeId,i,{date,sec})
 state.pick=pick
 if(pick)state.train=pick.t.n
 return pick
}
export async function mount90(scene,trip,old){
 if(globalThis.seatTrip?.(trip)||q.get('meet90')!=='1'&&!globalThis.trip23?.feed?.run().over)return old
 // 台鐵由地圖餵行車資料時，鄰車照地圖畫，不讀班表。
 if(globalThis.trip23?.feed)return (await import('./meet-map.mjs')).mount(scene,trip,old,{names:NAMES,hudLine,fitHud,manifest:()=>manifestP??=json('models/manifest.json')})
 const pick=state.pick&&state.pick.seg&&state.routeId===trip.id&&state.i===trip.i?state.pick:(state.routeId=trip.id,state.i=trip.i,await prepare(trip.id,trip.i))
 if(!pick){console.info('A9：本站間在選定日期查無班次，不排會車');return ()=>null}
 const G=state.G,seg=pick.seg,s0=G.stations[seg.from].s,s1=G.stations[seg.to].s
 // 捷運、輕軌：metro90=0 時走試乘頁原本的對向車。
 if(G.sys==='metro'&&q.get('metro90')==='0')return old
 const list=S.encounters(G,pick,{pad:25})
 state.encounters=list
 const others=[...new Set(list.map(e=>e.train))].map(n=>G.trains.find(t=>t.n===n&&S.runsOn(G,t,pick.date)))
 const own=s=>(s-s0)/(s1-s0)*trip.length
 const singleSeg=S.singleTrack(G,seg.from,seg.to)===true||G.sys==='afr'
 const root=new T.Group();root.name='A9 班表會車';scene.add(root);state.root=root
 // 每班：編組、車廂網格（細節＋遠景盒）、燈與目的地牌。
 const trains=[]
 for(const t of others){
  if(!t)continue
  const e=list.find(x=>x.train===t.n)
  const {spec}=vehicleFor(G,t)
  if(!spec)continue
  const man=await manifestP
  // 機捷直達：五節（四客一行李），型號明給 airportexpress；往臺北（dir -1）行李車領頭（C137 快照的 reverse）。
  const express=spec.id==='metro'&&airportExpress(G,t)
  const st=express?{...spec.stock,lengths:Array(5).fill(spec.stock.lengths[0]),length:5*spec.stock.lengths[0]}:spec.stock
  const assembled=spec.id==='metro'?{id:express?'airportexpress':'metro',reverse:express&&t.dir<0,stock:st,widthM:st.width,lengthM:st.length,countBasis:'timetable',color:spec.color,parts:st.lengths.map((L,k,a)=>({mesh:null,kind:k===0?'front':k===a.length-1?'rear':st.tram&&k%2?'articulation':'car',lengthM:L,bodyLengthM:L,flip:k===a.length-1}))}:assembleFormation(spec,man)
  // Y71「節距與車寬」：組好編組後換成實車節距（八節 EMU800 165 m、六節 C381 141.42 m）；沒有型號的原樣回傳。
  const model=globalThis.train136?.dimensions?.(assembled,G.group)??assembled
  const cars=model.parts.map(p=>({p,meta:man.meshes[p.mesh]}))
  trains.push({t,e,model,cars,built:false,group:null,dir:t.dir*seg.dir})
 }
 // A17 stop90：停站時車頭停在停點表的停點（不是站點）。window.stop90 不存在（stop90=0）時位移 0＝現況。
 // 行駛中在前後兩站的位移之間按里程比例內插，出站、進站不跳。位移沿該車行車方向量，換到本車里程時同向加、對向減。
 const stopCache=new Map()
 function stopOff(tr,j,len){
  const S9=globalThis.stop90;if(!S9||j==null)return 0
  const key=tr.t.n+'|'+j
  if(!stopCache.has(key)){let v=0;try{const dirId=tr.t.dir>0?G.routes.a:G.routes.b,k=S9.index(dirId,G.stations[j].name);v=k==null||k<0?0:+S9.stopFor(dirId,k,len)||0}catch(e){v=0};stopCache.set(key,v)}
  return stopCache.get(key)
 }
 function stopShift(tr,p,len){
  if(!globalThis.stop90)return 0
  let off
  if(p.dwell)off=stopOff(tr,p.at,len)
  else{const a=G.stations[p.from]?.s,b=G.stations[p.to]?.s,u=a===b?0:Math.max(0,Math.min(1,(p.s-a)/(b-a)));off=stopOff(tr,p.from,len)*(1-u)+stopOff(tr,p.to,len)*u}
  return (tr.dir>0?1:-1)*off*(trip.length/Math.abs(s1-s0||1))
 }
 async function build(tr){
  if(tr.built||tr.building)return
  tr.building=true
  const g=new T.Group();g.name='A9 '+tr.t.n
  // 換模接口（Y71 train136）：globalThis.train136.make(spec) 有回傳就整班改用它的車身，本模組只負責擺位。介面見 README「換模接口」。
  const maker=q.get('train136')!=='0'&&globalThis.train136?.make
  if(maker){
   const spec={model:tr.model.id,line:G.group,name:NAMES[tr.model.id]||tr.model.id,trainNo:tr.t.n,type:tr.t.ty,destination:tr.t.d.replace(/^臺/,'台'),reverse:!!tr.model.reverse,doors:DRIVE,express:/自強|莒光|高鐵/.test(tr.t.ty),
    widthM:tr.model.widthM,lengthM:tr.model.lengthM,countBasis:tr.model.countBasis,cars:tr.cars.map(c=>({mesh:c.p.mesh,lengthM:c.p.lengthM,bodyLengthM:c.p.bodyLengthM,flip:!!c.p.flip}))}
   try{const r=await maker(spec);if(r&&r.cars?.length===tr.cars.length){tr.custom=r;r.size?.(tr.model,tr.cars.map(c=>c.p));r.cars.forEach(c=>{c.object.matrixAutoUpdate=false;g.add(c.object)});root.add(g);tr.group=g;tr.built=true;return}}catch(e){console.warn('A9 train136 換模失敗，改用內建車模',e)}
  }
  const mat=material()
  // 同一網格同一縮放共用一個 InstancedMesh：一班車細節最多兩到三次送繪。
  const kinds=new Map()
  for(const [k,c] of tr.cars.entries()){
   if(tr.model.stock){const key=c.p.kind;if(!kinds.has(key))kinds.set(key,{stock:tr.model.stock,kind:key,Lt:c.p.lengthM,cars:[]});kinds.get(key).cars.push(k);continue}
   if(!c.meta)continue
   const sy=tr.model.widthM/(c.meta.max[1]-c.meta.min[1])
   const key=c.p.mesh+'|'+c.p.bodyLengthM.toFixed(3)
   if(!kinds.has(key))kinds.set(key,{mesh:c.p.mesh,Lt:c.p.bodyLengthM,sy,ground:c.p.groundAnchorZ,cars:[]})
   kinds.get(key).cars.push(k)
  }
  tr.inst=[]
  for(const K of kinds.values()){
   const e=K.stock?carGeometry(K.stock,K.kind,K.Lt):await meshGeometry(K.mesh,K.Lt,K.sy,K.ground),{g:geo,tris}=e
   const m=new T.InstancedMesh(geo,mat,K.cars.length);m.frustumCulled=false;m.count=0
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   for(let i=0;i<K.cars.length;i++)m.setColorAt(i,white)
   g.add(m);tr.inst.push({m,cars:K.cars,tris,e})
  }
  lampMat.map??=dot()
  tr.gang=new T.InstancedMesh(box(),gangMat,Math.max(1,tr.cars.length-1));tr.gang.name='貫通道';tr.gang.frustumCulled=false;tr.gang.count=0;g.add(tr.gang)
  const far=new T.InstancedMesh(box(),tr.model.color?new T.MeshLambertMaterial({color:new T.Color(tr.model.color).lerp(new T.Color(0xd8dde0),.55)}):boxMat,tr.cars.length);far.frustumCulled=false;far.count=0;for(let i=0;i<tr.cars.length;i++)far.setColorAt(i,white);g.add(far);tr.far=far
  {const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));geo.setAttribute('color',new T.BufferAttribute(new Float32Array([1,.96,.86,1,.96,.86,1,.16,.1,1,.16,.1]),3))
   tr.lamps=new T.Points(geo,lampMat);tr.lamps.frustumCulled=false;g.add(tr.lamps)}
  const express=/自強|莒光|高鐵/.test(tr.t.ty)
  tr.signTex=signTexture(tr.t.d.replace(/^臺/,'台'),express)
  tr.sign=new T.Mesh(new T.PlaneGeometry(1.1,.28),new T.MeshBasicMaterial({map:tr.signTex,toneMapped:false}))
  g.add(tr.sign)
  root.add(g);tr.group=g;tr.built=true
 }
 const white=new T.Color(1,1,1),tint=new T.Color(1,1,1)
 const c0=new T.Vector3(),c1=new T.Vector3(),fwd=new T.Vector3(),left=new T.Vector3(),up=new T.Vector3(0,1,0),m4=new T.Matrix4(),tmp=new T.Vector3()
 // 本車里程 s 上，指定側（+1 右、-1 左）的股道中心。每 2 m 取一次那一側畫出來的股道（鄰股與站場側線），由 facing.mjs 找一條接得起來的走。
 // 換股時橫向位置用 smoothstep 長緩和，長度至少 60 m，且讓偏離本線切線不超過 2 度（約 43 倍橫移量，上限 600 m）。車身各節再用前後轉向架兩點定向。
 // 單線站間：停站等候的對向車所在那一股，試乘場景沒有實體股道時不畫（不畫在空地上），站名記在 meet90.noSiding 給人查。
 state.noSiding=new Set();const noSiding=j=>{const n=G.stations[j]?.name;if(n)state.noSiding.add(n)}
 const LANE_STEP=2,LANE_A=-1400,lanes=new Map()
 // 同方向的車（開列車給 e.passes：在哪幾站跟本車並排、哪幾站是它先到；service.mjs 的 e.same 只說同不同方向）：平常走本線，前後兩站沿真的接得上的股道讓開，不必平移到月台上
 const END=trip.style.trackEnd??trip.length+200
 const bored=s=>trip.kind(s)===2?bore(trip.style.boreOffset?.(s)):null
 const nums=new Map(),num=p=>nums.get(p)??(nums.set(p,'n'+nums.size),nums.get(p)) // path 是整條折線，直接轉成字串當編號，換站第一格會卡
 function rails(s){
  const c=trip.style.crossSection(s),out=[]
  for(const n of trip.style.neighbors(s,c)||[])if(n.type.gauge===1067||n.type.gauge==null)out.push({lat:(n.x-c.x)*c.cs-(n.z-c.z)*c.sn,dy:n.y-c.y,id:num(n.path)})
  for(const n of trip.yardRails1221?.(s,c)||[])out.push({lat:n.delta,dy:n.rise||0,id:n.path})
  return out
 }
 const across=s=>{const ours=trip.ours?.(s);return ours?.length?rails(s).filter(x=>!ours.some(d=>Math.abs(x.lat-d)<1.2)):rails(s)} // 對向車挑得到的股道
 const grid=createGrid({rails,bored}) // 整段共用，不必每班車重掃一次股道
 // 某一刻的車身在本車里程上的 [低, 高]
 function span(tr,u){const p=S.position(G,tr.t,u);if(!p)return null;const len=tr.model.lengthM,a=own(p.s)+stopShift(tr,p,len),b=a-(tr.dir>0?1:-1)*len;return [Math.min(a,b),Math.max(a,b)]}
 const sure=j=>trip.ours?.(j===seg.from?0:trip.length).length // 知道誰等在側線的站，空出等的那一列就好
 // 前後兩站要空出來的那一段：停著的車身。long 是那一站停著的車多長
 function zoneOf(tr,j,long,first){const {a=0,b=0}=globalThis.stop90?.leg(trip.id,trip.i)??{},at=[j===seg.from?a:trip.length+b,own(G.stations[j].s)+stopOff(tr,j,tr.model.lengthM)];if(first&&sure(j))at.splice(first.includes(j)?0:1,1)
  const z=[j===seg.from?Math.max(-130,Math.min(...at)-long-30):Math.min(...at)-long-30,Math.max(...at)+30]
  // 側線短的站，等的那列車尾還壓在道岔上：從兩股分開的地方算起
  if(first&&sure(j)){const w=[first.includes(seg.from),first.includes(seg.to)],near=s=>Math.abs(trip.passing(s,w))<3;while(z[0]<at[0]-60&&near(z[0]))z[0]+=10;while(z[1]>at[0]+10&&near(z[1]))z[1]-=10}
  return z}
 function route(tr,ban){
  const {at,first}=tr.e.passes,waits=[first.includes(seg.from),first.includes(seg.to)],line=trip.passing&&(s=>trip.passing(s,waits)),mine=globalThis.stop90?.own||tr.model.lengthM,its=tr.model.lengthM,ends=[seg.from,seg.to].sort((p,q)=>own(G.stations[p].s)-own(G.stations[q].s))
  // 班表上沒有並排的站也讓開，誤點時才不會撞在一起；真的沒有別股可走就照走本線
  const long=j=>first.includes(j)?its:mine
  const zones=ends.map(j=>({j,must:at.includes(j),z:zoneOf(tr,j,sure(j)?long(j):Math.max(mine,its),first)}))
  let use=zones,w=aside(grid,use.map(q=>q.z),ban,line)
  if(w.dead.some(Boolean)){use=zones.map((q,i)=>w.dead[i]?{...q,z:zoneOf(tr,q.j,long(q.j),first)}:q);w=aside(grid,use.map(q=>q.z),ban,line)}
  if(use.some((q,i)=>w.dead[i]&&!q.must)){use=use.filter((q,i)=>!w.dead[i]||q.must);if(!use.length)return null;w=aside(grid,use.map(q=>q.z),ban,line)}
  // 為了隔壁沒有並排的站，害它在並排的這一站走不到該走的那一股：隔壁的不管
  const must=use.filter(q=>q.must)
  if(line&&must.length&&must.length<use.length){const v=aside(grid,must.map(q=>q.z),ban,line),far=zs=>Math.max(...use.map((q,i)=>q.must?zs.stray[zs===v?must.indexOf(q):i]:0));if(!v.dead.some(Boolean)&&far(v)+1<far(w)){use=must;w=v}}
  // 讓不開的那一站不畫，一直到兩站中間；隧道裡看不見的，出了隧道再畫
  const mid=(zones[0].z[1]+zones[1].z[0])/2,shut=use.filter((q,i)=>w.dead[i]).map(q=>{const far=q.j===ends[1];let e=mid;while(trip.kind(e)===2&&e>-1400&&e<END)e+=far?-10:10;return far?[e,Infinity]:[-Infinity,e]})
  return {...w,shut,cost:shut.length*1e3+w.gap}
 }
 const placed=[] // 已經排好走哪一股的同向車
 function besides(tr){
  // 接下來會跟哪些車同時開到同一段：[車, 橫距]
  const met=new Map(),others=trains.filter(o=>o!==tr&&!o.away&&(o.dir<0||placed.includes(o)))
  for(let u=clock;u<clock+1800;u+=3){
   const p=span(tr,u);if(!p||p[1]<-1400||p[0]>END)continue
   for(const o of others){const q=span(o,u);if(!q)continue
    for(let k=Math.ceil((Math.max(p[0],q[0],-1400)-40)/STEP);k*STEP<Math.min(p[1],q[1],END)+40;k++)if(!met.get(k)?.has(o)){const r=railAt(k*STEP,o.dir<0?1:o,new T.Vector3());if(!r.hidden)met.set(k,(met.get(k)??new Map()).set(o,-r.lat))}}
  }
  placed.push(tr)
  const free=route(tr),hit=new Set();if(!free)return null
  for(const [k,m] of met)for(const [o,lat] of m){const q=free.at(k*STEP);if(!q.rock&&Math.abs(q.lat-lat)<2.9)hit.add(o)}
  if(!hit.size)return free
  const round=route(tr,k=>met.has(k)?[...met.get(k).values()]:null)
  if(round&&round.cost<=free.cost+3)return round
  // 要硬併過去才繞得開：還沒看到的對向車就拿掉。已經看得到的不能在眼前不見，還是繞；真的沒有路，這班就不畫
  if([...hit].some(o=>o.dir>0||near(o))){if(round&&round.shut.length<=free.shut.length)return round;tr.away=true;return null}
  for(const o of hit)o.away=true
  return free
 }
 const near=o=>{const p=span(o,clock);return !!p&&p[1]>eye0-450&&p[0]<eye0+900}
 function lane(side){
  if(lanes.has(side))return lanes.get(side)
  const same=typeof side==='object',way=same?besides(side):null
  const n=Math.ceil(((same?END:trip.length+400)-LANE_A)/LANE_STEP)+1,lat=new Float32Array(n),dy=new Float32Array(n),real=new Uint8Array(n),hidden=new Uint8Array(n),path=new Array(n).fill(null)
  if(same)for(let k=0;k<n;k++){
   const s=LANE_A+k*LANE_STEP,p=way?.at(s)
   if(side.away||p?.rock||way?.shut.some(([a,b])=>s>=a&&s<=b))hidden[k]=1
   else if(p&&p.id!==0){const q=rails(s).find(x=>x.id===p.id)??p;lat[k]=-q.lat;dy[k]=q.dy}
   real[k]=1
  }else{
   // 高度照畫出來的鋼軌。那一側沒有股道的地方不畫：平移出去會開在月台或草地上。
   const S0=k=>LANE_A+k*LANE_STEP,K=s=>Math.round((s-LANE_A)/LANE_STEP),key=i=>[trip.id,i,side].join('/'),lead=state.lead?.key===key(trip.i)?state.lead.lat:null
   // 單線站：會車的那一股有時在左邊。右邊沒有一股貫通整站時，那一端改走左邊。前後只有一邊是單線的站，雙線那一段走到左邊那股斷掉為止，再回到右邊
   const lone=(a,b)=>!!G.stations[a]&&!!G.stations[b]&&S.singleTrack(G,a,b)===true,has=(s,d)=>across(s).some(x=>x.lat*d>2.6&&Math.abs(x.lat)<40),through=(e,d)=>[-80,-40,0,40,80].every(m=>has(e+m,d))
   const other=[[0,seg.from-seg.dir,seg.from,1],[trip.length,seg.to,seg.to+seg.dir,-1]].map(([e,a,b,d])=>{
    if(!singleSeg&&!lone(a,b)||through(e,side)||!through(e,-side))return -1
    if(singleSeg)return Infinity
    let r=0;while(r<trip.length/2&&has(e+d*r,-side))r+=20;return r})
   const sideAt=k=>{const s=S0(k),far=s>trip.length/2,d=far?trip.length-s:s,r=other[+far];return r<0||d>r+40?side:d<r?-side:0}
   const run=facing(Array.from({length:n},(_,k)=>across(S0(k)).filter(x=>x.lat*sideAt(k)>2.6&&Math.abs(x.lat)<40).map(x=>({path:x.id,lat:x.lat,dy:x.dy}))),{dark:k=>trip.kind(S0(k))===2,pin:lead==null?null:[K(0),lead]})
   const end=run[K(trip.length)];if(end)state.lead={key:key(trip.i+1),lat:end.lat}
   for(let k=0;k<n;k++){const p=run[k];if(p){lat[k]=-p.lat;dy[k]=p.dy;real[k]=1;path[k]=p.path}else hidden[k]=1}
   // 兩條折線之間斷開不到 30 m、橫向又接得起來：前後兩端線性補上
   for(let k=1;k<n;k++){
    if(real[k]||!real[k-1])continue
    let e=k;while(e<n&&!real[e]&&e-k<15)e++
    if(e<n&&real[e]&&Math.hypot(lat[e]-lat[k-1],dy[e]-dy[k-1])<=REACH)for(let j=k;j<e;j++){const u=(j-k+1)/(e-k+1);lat[j]=lat[k-1]*(1-u)+lat[e]*u;dy[j]=dy[k-1]*(1-u)+dy[e]*u;real[j]=1;hidden[j]=0}
    k=e-1
   }
  }
  // 緩和：相鄰兩點橫向差 > 0.15 m 視為換股或跳點。每個跳點加一段修正量，修正量在跳點兩側各半段內以 smoothstep 歸零，
  // 多個跳點的修正量直接相加，重疊也保持連續。
  const raw=lat.slice(),rawY=dy.slice()
  for(let k=0;k+1<n;k++){
   if(hidden[k]||hidden[k+1])continue
   const D=raw[k+1]-raw[k],DY=rawY[k+1]-rawY[k];if(Math.abs(D)<=(path[k]&&path[k]===path[k+1]?.3:.15)&&Math.abs(DY)<=.15)continue // 同一條折線的道岔本來就斜
   const Lm=Math.min(600,Math.max(60,43*Math.abs(D))),[h0,h1]=(way?.room(LANE_A+k*LANE_STEP,Math.abs(D))??[Lm/2,Lm/2]).map(x=>Math.round(x/LANE_STEP))
   const a=Math.max(0,k-h0),b=Math.min(n-1,k+1+h1)
   for(let j=a;j<=b;j++){
    if(hidden[j])continue
    const u=(j-a)/Math.max(1,b-a),w=u*u*(3-2*u)
    if(j<=k){lat[j]+=D*w;dy[j]+=DY*w}else{lat[j]-=D*(1-w);dy[j]-=DY*(1-w)}
   }
  }
  const L={lat,dy,real,hidden,n};lanes.set(side,L);return L
 }
 function railAt(s,side,out){
  const L=lane(side),x=(s-LANE_A)/LANE_STEP,k=Math.max(0,Math.min(L.n-2,Math.floor(x))),u=Math.max(0,Math.min(1,x-k))
  const c=trip.style.crossSection(s),d=trip.style.crossSection(s+1)
  fwd.set(d.x-c.x,d.y-c.y,d.z-c.z).normalize();left.crossVectors(up,fwd).normalize()
  // 隧道內沒有鄰股資料：不畫（可能是分離隧道，畫了會穿岩壁）。
  if(L.hidden[k]||L.hidden[k+1]){out.real=false;out.hidden=true;return out}
  const lat=L.lat[k]*(1-u)+L.lat[k+1]*u,dy=L.dy[k]*(1-u)+L.dy[k+1]*u
  out.set(c.x+left.x*lat,c.y+dy,c.z+left.z*lat);out.real=!!(L.real[k]&&L.real[k+1]);out.hidden=false;out.lat=lat;out.dy=dy;return out
 }
 state.railAt=railAt // 離線檢查（geom.mjs 量偏斜）用
 let budget={tris:0,calls:0},clock=0,eye0=0,laid=false,last=NaN
 // 開列車：對向車前後隔開（passing/queue.mjs）。單線看它所在與前方那一段
 const coming=DRIVE?trains.filter(tr=>tr.dir<0):[],lone=(tr,p)=>(p.dwell?[[p.at,p.at-1],[p.at,p.at+1]]:[[p.from,p.to],[p.to,2*p.to-p.from]]).some(([a,b])=>G.stations[a]&&G.stations[b]&&S.singleTrack(G,a,b)===true)
 const spot=(tr,u)=>{const p=S.position(G,tr.t,u);if(!p)return null;const a=own(p.s)+stopShift(tr,p,tr.model.lengthM);return {lo:a,hi:a+tr.model.lengthM,v:Math.abs(p.v),lone:lone(tr,p)}}
 const update=st=>{
  // 本車在試乘頁的行車秒數若與班表不同（合版頁沒有改 catalog），按比例換算回班表時間，會車地點不變。
  const t=st.t,Tn=clock=pick.dep+t*(pick.run>0&&trip.duration>0?pick.run/trip.duration:1)
  // 隧道與棚下跟場景同一個曝光（cover47：1 露天、0 洞內），夜色、雨天用同一格的天氣。
  night.value=st.night?1:0;wet.value=Math.min(1,st.rain||0);shade.value=.38+.62*Math.max(0,Math.min(1,st.cover47??1))
  boxMat.color.setRGB(.72*shade.value,.75*shade.value,.77*shade.value);lit.value=0
  const eye=st.s??trip.clock(t).s
  // 車窗透光只看夜間與本車在隧道內（kind 2）；cover47 在捷運頁語意不同，白天高架會被誤判成洞內（12-17 環狀線截圖車窗發黃）。
  lit.value=trip.light47??+(trip.kind(eye)===2) // 進出洞口時跟窗外一起漸變
  // 車尾視角（A13 st.rear90）：看的是身後，視窗前後對調、出發站後方延到 1200 m（A13 原本的副本補丁併進來）。
  const rear=!!st.rear90,back0=rear?-1200:-160,backMid=rear?-1200:-120
  let nose=null,best=Infinity,hudText=null
  const camOff=Math.max(0,trip.clock(t).s-eye)
  // 同向車一開始就排好走哪一股，要拿掉的對向車才不會開到眼前才不見
  eye0=eye;if(!laid){laid=true;for(const tr of trains)if(tr.e.passes)lane(tr)}
  // 剛換到這一段：換過來之前就在眼前、卻沒畫的同向車，這一段也不畫，才不會忽然冒出來
  if(!(Math.abs(Tn-last)<3))for(const tr of trains)if(tr.e.passes&&Math.abs(Tn-unseen.get(tr.t.n))<3)tr.away=true
  last=Tn
  // 先挑最近的兩班畫，其餘不建網格。
  const live=[],lags=queue(coming,Tn,eye,spot)
  for(const tr of trains){
   const by=lags.get(tr)??0
   const p=!tr.away&&S.position(G,tr.t,Tn-by)
   if(!p){if(tr.group)tr.group.visible=false;continue}
   const len=tr.model.lengthM,sNose=own(p.s)+stopShift(tr,p,len)
   // 車身沿本車里程鋪：對向車車頭朝本車（尾端在更遠處），同向車在本車同方向。
   const back=tr.dir>0?-1:1
   const sTail=sNose+back*len
   const lo=Math.min(sNose,sTail),hi=Math.max(sNose,sTail)
   if(hi<back0||lo>(tr.e.passes?END:trip.length+160)||(rear?hi<eye-900||lo>eye+420:hi<eye-420||lo>eye+900)){if(tr.group)tr.group.visible=false;continue}
   // 排序：正在相遇（±25 秒）的優先，其次是前方近的；已在身後的排後面。同時只畫兩班（有同向車在旁邊時三班），避免被停在站上的車佔掉名額。
   const d=Math.max(0,lo-eye,eye-hi)+((rear?lo>eye+30:hi<eye-30)?300:0),now=Math.abs(Tn-tr.e.T)<25?0:1
   live.push({tr,p,by,sNose,back,d,key:now*1e6+d})
  }
  live.sort((a,b)=>a.key-b.key)
  budget={tris:0,calls:0}
  // 誤點跟預想的不一樣，兩車還是疊到時：同向車疊到的那幾節不畫
  const most=live.some(L=>L.tr.e.passes)?3:2,ownBack=eye-(globalThis.stop90?.own||0),clash=(k,mid,len,lat)=>{
   if(Math.abs(lat)<2.6&&mid+len/2>ownBack&&mid-len/2<eye+1)return true
   return live.slice(0,most).some((M,m)=>{if(m===k||M.tr.away||!M.tr.built||M.tr.e.passes&&m>k)return false
    const [lo,hi]=[M.sNose,M.sNose+M.back*M.tr.model.lengthM].sort((p,q)=>p-q);if(mid+len/2<lo||mid-len/2>hi)return false
    const r=railAt(mid,M.tr.e.passes?M.tr:1,new T.Vector3()),hit=!r.hidden&&Math.abs(r.lat-lat)<2.6;if(hit&&M.tr.e.passes)live[k].under=true;return hit})
  }
  // 兩班合計最多 7 節細節網格（約 56,000 三角形），近的先用。
  let detailLeft=7
  for(const [k,L] of live.entries()){
   const tr=L.tr
   if(k>=most||tr.away){if(tr.group)tr.group.visible=false;continue}
   if(!tr.built){build(tr);continue}
   tr.group.visible=true
   // 台鐵、高鐵、林鐵靠左行駛（對向在本車右側）；捷運、輕軌靠右（對向在左側，圓山截圖本車在右股）。
   const side=tr.e.passes?tr:(tr.dir<0?1:-1)*(G.sys==='metro'?-1:1),reach=tr.e.passes?END-20:trip.length+200
   if(tr.custom){
    // 換模：每節給一個矩陣（車廂座標 x 左、y 上、z 朝該節自己的車端；原點在車廂中心、軌面高），看不到的節 visible=false。
    const len0=tr.model.lengthM/2+7;let off=0;for(const [ci,c] of tr.cars.entries()){const len=c.p.lengthM,mid=L.sNose+L.back*(off+len/2);off+=len;const o=tr.custom.cars[ci].object,pv=.35*len
     const a=railAt(mid+pv,side,new T.Vector3()),b=railAt(mid-pv,side,new T.Vector3())
     if(singleSeg&&!(a.real&&b.real)&&rear&&mid<eye-5){const c=trip.style.crossSection(mid+pv),d2=trip.style.crossSection(mid-pv);a.set(c.x,c.y,c.z);b.set(d2.x,d2.y,d2.z);a.real=b.real=true}
     if(singleSeg&&L.p.dwell&&!(a.real&&b.real)&&mid>=backMid)noSiding(L.p.at)
     if(mid<backMid||mid>reach||a.hidden||b.hidden||singleSeg&&!(a.real&&b.real)||tr.e.passes&&clash(k,mid,len,(a.lat+b.lat)/2)){o.visible=false;continue}
     const z=new T.Vector3().subVectors(a,b).normalize().multiplyScalar(L.back>0?-1:1);if(c.p.flip)z.multiplyScalar(-1)
     const x=new T.Vector3().crossVectors(up,z).normalize(),y=new T.Vector3().crossVectors(z,x)
     o.matrix.makeBasis(x,y,z).setPosition(new T.Vector3().lerpVectors(a,b,.5));o.matrixWorldNeedsUpdate=true;o.visible=L.seen=true;o.userData.rail=[mid,(L.back>0?-1:1)*(c.p.flip?-1:1)]}
    tr.custom.update?.({night:night.value,rain:wet.value,tunnel:lit.value,shade:shade.value,eye,halt:[-len0,len0,trip.length-len0,trip.length+len0],...(DRIVE&&{gate:doorsOf(trip,tr,L.p,Tn-L.by,tr.custom.cars,L.by>5?undefined:state.gate?.(tr.t))})})
    if(tr.dir<0&&!L.p.dwell){const d=Math.abs(L.sNose-eye);if(d<best&&d<400){best=d;nose=L.sNose}}
    continue
   }
   let offset=0,detailed=0,shown=0
   tr.inst.forEach(x=>x.m.count=0);tr.far.count=0;tr.gang.count=0;let prevEnd=null
   const counts=new Map()
   for(const [ci,c] of tr.cars.entries()){
    const len=c.p.lengthM,mid=L.sNose+L.back*(offset+len/2);offset+=len
    const piv=.35*len
    // 試乘只鋪到出發站前 140 m、到達站後 230 m；超出的車廂不畫。
    if(mid<backMid||mid>reach)continue
    const a=railAt(mid+piv,side,new T.Vector3()),b=railAt(mid-piv,side,new T.Vector3())
    if(a.hidden||b.hidden||tr.e.passes&&clash(k,mid,len,(a.lat+b.lat)/2))continue
    // 單線站間：只在有實體鄰股（站內側線）的地方畫，不在單線上平移出一條假股道。
    // 車尾視角：單線上本車已駛過的那段（相機後方）沒有鄰股時，對向車沿本線股道離開，不在出站處消失。
    if(singleSeg&&!(a.real&&b.real)&&rear&&mid<eye-5){const c=trip.style.crossSection(mid+piv),d2=trip.style.crossSection(mid-piv);a.set(c.x,c.y,c.z);b.set(d2.x,d2.y,d2.z);a.real=b.real=true}
    if(singleSeg&&!(a.real&&b.real)){if(L.p.dwell&&mid>=backMid)noSiding(L.p.at);continue}
    c0.lerpVectors(a,b,.5)
    fwd.subVectors(a,b).normalize()
    // 車頭方向：車廂 z 軸朝車頭。對向車的車頭朝本車里程遞減方向。
    const z=tmp.copy(fwd).multiplyScalar(L.back>0?-1:1)
    if(c.p.flip)z.multiplyScalar(-1)
    const x=new T.Vector3().crossVectors(up,z).normalize(),y=new T.Vector3().crossVectors(z,x)
    m4.makeBasis(x,y,z).setPosition(c0)
    const dist=Math.abs(mid-eye)
    // 隧道內（kind 2）的車廂另外壓暗，與洞壁同一個亮度帶；露天照場景曝光。
    tint.setScalar(trip.kind(mid)===2?.3:1)
    const inst=tr.inst.find(I=>I.cars.includes(ci))
    // 捷運、輕軌通用車每節約 500 三角形，全部畫細節、不佔台鐵的節數額度。
    const near=inst&&(tr.model.stock?dist<1500:dist<260&&detailed<5&&detailLeft>0)
    // 前一節車尾與這一節車頭之間補貫通道。
    if(near&&prevEnd===ci-1){const gs=L.sNose+L.back*(offset-len),gp=railAt(gs,side,new T.Vector3());if(!gp.hidden){const gm=new T.Matrix4().makeBasis(x,y,z).setPosition(gp).multiply(new T.Matrix4().makeScale(1.25,2.15,1.1).setPosition(0,.95,0));tr.gang.setMatrixAt(tr.gang.count++,new T.Matrix4().copy(gm))}}
    if(near)prevEnd=ci
    if(near){if(!tr.model.stock)detailLeft--
     const n=counts.get(inst)||0;inst.m.setMatrixAt(n,m4);inst.m.setColorAt(n,tint);counts.set(inst,n+1);detailed++;budget.tris+=inst.tris
    }else{
     const s=new T.Matrix4().makeScale(tr.model.widthM*.97,3.55,len-.4)
     tr.far.setColorAt(tr.far.count,tint);tr.far.setMatrixAt(tr.far.count++,m4.clone().multiply(s));budget.tris+=12
    }
    shown++;L.seen=true
    if(ci===0||ci===tr.cars.length-1){
     // 頭燈在行進前端、尾燈在後端，高度與前緣取自該節車模本身（車模 +z 朝該節自己的車端：首節＝車頭，翻轉的末節＝車尾）。
     // 目的地牌貼在首節車頭前窗上緣，不再浮在車頂。
     const lead=ci===0,ge=inst?.e,lz=ge?ge.lampZ:len*.5,sz=ge?ge.signZ:len*.5,hh=ge?ge.height:3.5
     const end=c0.clone().addScaledVector(z,lz+.03)
     const lat=x.clone().multiplyScalar(.62)
     const arr=tr.lamps.geometry.attributes.position,o=lead?0:2
     const h=hh*.33
     arr.setXYZ(o,end.x+lat.x,end.y+h,end.z+lat.z);arr.setXYZ(o+1,end.x-lat.x,end.y+h,end.z-lat.z);arr.needsUpdate=true
     if(lead){tr.sign.position.copy(c0).addScaledVector(z,sz+.05).addScaledVector(y,hh*.72);tr.sign.lookAt(tr.sign.position.clone().add(z))}
    }
   }
   for(const [I,n] of counts){I.m.count=n;I.m.instanceMatrix.needsUpdate=true;I.m.instanceColor.needsUpdate=true}
   tr.far.instanceMatrix.needsUpdate=true;tr.far.instanceColor.needsUpdate=true;tr.gang.instanceMatrix.needsUpdate=true
   tr.lamps.visible=shown>0;tr.sign.visible=shown>0
   budget.calls+=counts.size+(tr.far.count?1:0)+(tr.gang.count?1:0)+(shown?2:0);budget.tris+=tr.gang.count*12
   // 對向且行駛中的才交給風切聲：回傳車頭在本車里程上的位置。
   if(tr.dir<0&&!L.p.dwell){const d=Math.abs(L.sNose-eye);if(d<best&&d<400){best=d;nose=L.sNose}}
  }
  // 整列都被另一班同向車蓋住的，這一段就不再畫，那一班開走時才不會忽然冒出來，也不佔名額
  for(const {tr,under,seen} of live)if(under&&!seen)tr.away=true
  for(const tr of trains)if(tr.e.passes){const p=span(tr,Tn);if(p&&p[1]>eye-130&&p[0]<eye+270&&!live.some(L=>L.tr===tr&&L.seen))unseen.set(tr.t.n,Tn);else unseen.delete(tr.t.n)}
  // HUD 與畫幾班無關：所有班次照時間窗判斷，取最早進窗的一班。
  // 單線站間只報站內交會；派車與時刻表矛盾（兩班同時在單線上）時車不畫，HUD 也不報。
  for(const tr of trains){if(tr.away||singleSeg&&tr.e.station==null)continue;const x=hudFor(tr,Tn,camOff);if(x){hudText=x;break}}
  state.budget=budget
  {const h=hudLine();if(h){h.style.opacity=hudText?'1':'0';h.style.display=hudText?'':'none'
   const key=hudText?hudText[0]+'|'+innerWidth+'x'+innerHeight:null
   if(key&&h.dataset.key!==key){h.dataset.key=key;fitHud(h,hudText)}}}
  return nose
 }
 update.plan={destination:old?.plan?.destination||null,a9:true,train:pick.t.n,encounters:list}
 update.dispose=()=>{scene.remove(root);trains.forEach(tr=>tr.custom?.dispose?.());trains.forEach(tr=>{tr.signTex?.dispose();tr.sign?.geometry.dispose();tr.sign?.material.dispose();tr.lamps?.geometry.dispose()})}
 // 預先建最早兩班的網格，避免會車當下才下載。
 trains.slice(0,2).forEach(build)
 return update
}
export function modelId(t){const G=state.G;return G?vehicleFor(G,t).spec?.id:null}
export {rideLayer90} from './hook90.mjs'
import {rideLayer90} from './hook90.mjs'
// 頁面搬到 c1-local-a9 後，地景與語音檔仍從原 Y64 鐵路頁的資料夾讀。
export function resources90(s,base,strict=true){
 const B=JSON.stringify(base)
 const rules=[[/new URL\("plots\/"\+([\w$]+),location\.href\)/g,(m,a)=>'new URL("plots/"+'+a+','+B+')'],
  [/(zh_pulcherrima\/"\+[\w$]+\.file),location\.href\)/g,(m,a)=>a+','+B+')'],
  [/new URL\("fronts\/"\+([\w$.]+)\+"\.dat",location\.href\)/g,(m,a)=>'new URL("fronts/"+'+a+'+".dat",'+B+')']]
 for(const [re,f] of rules){let n=0;s=s.replace(re,(...x)=>{n++;return f(...x)});if(n>1||strict&&n!==1)throw Error('資源路徑比對 '+n+' '+re)}
 return s
}
export async function trial(script,line,stop,home){
 const pick=state.pick||await prepare(line,stop)
 // 行車秒數以該班班表為準：這一趟（以及同一車次往後各站間）改用班表的有效行車時間。
 if(pick){
  const G=state.G,route=window.catalog.find(r=>r.id===line)
  const runs=route.stations.map((_,k)=>{const p=S.pickTrain(G,line,k,{date:pick.date,train:pick.t.n});return p?p.run:null})
  window.catalog=window.catalog.map(r=>r.id!==line?r:{...r,stations:r.stations.map((st,k)=>runs[k]?{...st,duration:runs[k]}:st)})
  state.runs=runs
 }
 const url=new URL(script.src)
 if(url.origin!==location.origin)throw Error('只可用本機試乘頁')
 const r=await fetch(url);if(!r.ok)throw Error('試乘主程式 '+r.status)
 let text=rideLayer90(await r.text(),new URL('meet90.js',BASE).href)
 text=home?resources90(text,new URL(home,location.href).href,false):resources90(text,new URL('../../../c1-local-y64/c1-street-y56/rural/',location.href).href)
 const src=URL.createObjectURL(new Blob([text],{type:'text/javascript'}))
 script.dataset.file=url.href
 script.src=src
 script.onload=script.onerror=()=>URL.revokeObjectURL(src)
 document.body.appendChild(script)
}
