// A17 stop90 執行期：停點表的唯一讀取口（主程式包補丁、line90 進度條、meet90 對向車、tail90 車尾都從這裡讀）。
// 先載入 stops90-data.js（window.stops90data，由 table.mjs 產生）。網址 stop90=0 時不建立 window.stop90，主程式包也不會被補丁。
// 位移 off：車頭停點相對站點的距離（公尺），沿「該方向的行車方向」量，正＝往前。站點、站體、看板、月台都不動。
;(()=>{
 if(new URLSearchParams(location.search).get('stop90')==='0')return
 const D0=window.stops90data,q=new URLSearchParams(location.search)
 if(!D0)throw Error('stop90：停點表 stops90-data.js 未載入')
 // plat91（月台接回／示意延伸）開著且 stops91-data.js 已載入時，改讀 plat91 版停點表；讀取時才判斷，與載入順序無關
 const data=()=>(q.get('plat91')!=='0'&&window.stops91data)||D0
 const off=(id,k)=>{const d=data()[id];const v=d?.off?.[k];return Number.isFinite(v)?v:0}
 window.stop90={
  version:'A17-1217',
  get data(){return data()},
  // 第 i 段（第 i 站→第 i+1 站）：出發停點 a、到站停點 b（相對各自站點）
  leg:(id,i)=>({a:off(id,i),b:off(id,i+1)}),
  // 第 k 站的車頭停點位移；abs：該方向里程（站點里程＋位移）
  at:off,
  abs:(id,k)=>{const L=window.catalog?.find(x=>x.id===id);return L?L.stations[k].s+off(id,k):null},
  // 示意月台要補到的總長（0＝不補）；實際資料的月台一律 0
  ext:(id,k)=>{const v=data()[id]?.ext?.[k];return Number.isFinite(v)?v:0},
  // 停點表用的列車長（與 tail90.js 車型表同源）
  len:id=>data()[id]?.len??null,
  // 其他長度的列車（meet90 的對向車、同向車）用同一套規則算車頭停點：月台夠長→前端往內 m；只多一點→置中；比車短→對齊前端
  stopFor:(id,k,len)=>{const d=data()[id],p=d?.pf?.[k];if(!p||!(len>0))return off(id,k);const m=d.m??0,P=p[0]+p[1];return P>=len+2*m?p[1]-m:P>=len?p[1]-(P-len)/2:p[1]},
  // 第 k 站月台範圍 [後端, 前端]（相對站點，沿行車方向；已含示意補長）
  platform:(id,k)=>{const p=data()[id]?.pf?.[k];return p?[-p[0],p[1]]:null},
  // 站名 → 該方向站序（臺／台視為同字）；找不到回 -1
  index:(id,name)=>{const L=window.catalog?.find(x=>x.id===id),n=s=>String(s).replace(/臺/g,'台');return L?L.stations.findIndex(x=>n(x.name)===n(name)):-1},
 }
})()
