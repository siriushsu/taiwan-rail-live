import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'), read=f=>fs.readFileSync(path.join(root,f));
const {gunzipSync:browserGunzip}=await import('data:text/javascript;base64,'+read('rail-3d/vendor/fflate-gunzip.js').toString('base64'));
const box={matchMedia(){return {matches:false,addEventListener(){}};},window:{addEventListener(){}},document:{addEventListener(){}}};vm.createContext(box);
vm.runInContext(read('train-garage-catalog.js').toString(),box);vm.runInContext(read('train-garage.js').toString(),box);
const catalog=box.window.RailGarageCatalog,{collection,goals}=box.TrainGarage,ids=Object.keys(catalog);
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const redeem=ids.filter(id=>goals[id].metric==='redeem'),passport=ids.length-redeem.length;
assert(ids.length===82&&redeem.length===20&&JSON.stringify(ids.slice().sort())===JSON.stringify(Object.keys(goals).sort()),'82 款車型（含 20 款兌換，CK101 與 EMU900 救援綠是蓋章送的、不列價格；聖誕燈光列車是限時兌換）與規則應一一對應');
let bytes=0;
for(const id of ids){
 const meta=JSON.parse(read('rail-3d/assets/garage-blender-v1/'+id+'.json')),zip=read('rail-3d/assets/garage-blender-v1/'+id+'.bin.gz'),raw=gunzipSync(zip);bytes+=zip.length;
 assert(meta.mesh.vertexCount*24===raw.length,'網格長度 '+id);
 assert(Buffer.from(browserGunzip(zip)).equals(raw),'舊瀏覽器無損解壓 '+id);
 assert(createHash('sha256').update(raw).digest('hex')===meta.mesh.sha256,'原始 Blender 雜湊 '+id);
 assert(meta.mesh.drawGroups.every(g=>g.start>=0&&g.count>0&&g.start+g.count<=meta.mesh.vertexCount),'材質範圍 '+id);
 assert(fs.existsSync(path.join(root,catalog[id].thumbnail)),'缩圖 '+id);
 assert(catalog[id].sources.length>0&&catalog[id].sources.every(s=>/^https?:\/\//.test(s.url)),'來源 '+id);
 const goal=goals[id];
 // 點數兌換：規則檔沒列價格就不出現；列了照價格寫、還沒換到；換到的（帳本 items）不看價格照樣入庫。
 if(goal.metric==='redeem'){
  const base={rides:[],coll:{stock:new Set(),named:new Set(),branch:new Set(),at:{}},stationCount:0};
  assert(goal.item==='train:'+id&&!collection(base,catalog).some(r=>r.id===id),'沒價格不出現 '+id);
  const sale=collection({...base,itemPrices:{[goal.item]:150}},catalog).find(r=>r.id===id);
  assert(sale&&!sale.owned&&sale.goal.need===150&&sale.rule.id===goal.item,'有價格才出現、照價格 '+id);
  assert(collection({...base,items:[goal.item]},catalog).find(r=>r.id===id)?.owned===true,'換到的照樣入庫 '+id);
  continue;
 }
 for(const n of [goal.need-1,goal.need]){
  const snapshot={rides:[],coll:{stock:new Set(),named:new Set(),branch:new Set(),at:{}},stationCount:0};
  if(goal.metric==='rides')snapshot.rides=Array.from({length:n},()=>({}));
  if(goal.metric==='km')snapshot.rides=[{km:n}];
  if(goal.metric==='stations')snapshot.stationCount=n;
  if(goal.metric==='branches')snapshot.coll.branch=new Set(Array.from({length:n},(_,i)=>String(i)));
  const row=collection(snapshot,catalog).find(r=>r.id===id);
  assert(row.owned===(n>=goal.need)&&row.now===n,'門檻上下界 '+id);
 }
}
const empty={rides:[],coll:{stock:new Set(),named:new Set(),branch:new Set(),at:{}},stationCount:0};
assert(collection(empty,catalog).every(r=>!r.owned),'空白護照不可自動收藏');
const legacy={...empty,coll:{...empty.coll,stock:new Set(['taroko']),at:{'stock|taroko':'2026-08-02'}}};
const row=collection(legacy,catalog).find(r=>r.id==='temu1000');assert(row.owned&&row.date==='2026-08-02'&&row.now===0,'舊章無需重新完成里程碑');
const full={rides:Array.from({length:100},()=>({km:100})),coll:{...empty.coll,branch:new Set(['1','2','3','4'])},stationCount:100};
const all=collection(full,catalog);assert(all.length===passport&&all.every(r=>r.owned),passport+' 款護照車款全部可由護照解鎖');
const html=read('index.html').toString(),prep=read('app/scripts/prepare-web.mjs').toString();
for(const f of ['train-garage.js','train-garage.css','train-garage-catalog.js'])assert(html.includes('./'+f)&&prep.includes("'"+f+"'"),'首頁與 App 接線 '+f);
// 英日文：車名與出處標籤曾直接顯示中文(2026-09-19 修)。兩道：字典每條都有 en/ja(en 不得含漢字)，
// 以及顯示端每次讀 model.name／source.label 都先過 tr()/t()——字典補齊但顯示端沒過翻譯，畫面照樣是中文。
const i18nBox={window:{}};vm.createContext(i18nBox);
for(const f of ['i18n/translations.js','i18n/content-translations.js'])vm.runInContext(read(f).toString(),i18nBox);
const msgs=i18nBox.window.RAIL_I18N_MESSAGES,han=/[㐀-鿿]/;let names=0;
for(const id of ids)for(const text of [catalog[id].name,...catalog[id].sources.map(s=>s.label)]){
 if(!han.test(text))continue;names++;
 assert(msgs.en[text]&&!han.test(msgs.en[text]),'車庫英文漏譯 '+id+'：'+text);
 assert(msgs.ja[text],'車庫日文漏譯 '+id+'：'+text);
}
// collection() 裡 `?.name || model.name` 是 row.label 的來源，畫面上一律 tr(row.label)，不算顯示端。
const rawReads=(raw,fn)=>{const src=raw.replace('?.name || model.name','');return [...src.matchAll(/(?:row\.model|model|r\.model)\.name|source\.label/g)].filter(m=>!src.slice(0,m.index).endsWith(fn+'(')).length;};
const garageSrc=read('train-garage.js').toString(),toast=html.match(/msgs\.push\(t\('車庫入庫[^\n]*/)?.[0]||'';
assert(toast,'找不到車庫入庫通知那一行');
assert(rawReads(garageSrc,'tr')===0,'train-garage.js 有車名／出處沒過 tr() 就上畫面');
assert(rawReads(toast,'t')===0,'車庫入庫通知的車名沒過 t()');
// 正向對照：拿掉一個 tr() 必須被抓到，否則上面兩條是恆真。
assert(rawReads(garageSrc.replace('tr(row.model.name)','row.model.name'),'tr')===1,'顯示端檢查沒有牙齒');
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))if(!/src=|type="(?:module|application)/.test(m[1]))new vm.Script(m[2]);
console.log(`PASS ${ids.length} 款 Blender 原始網格／材質／來源、${passport*2} 個門檻邊界、${redeem.length} 款點數兌換（沒價格不出現、照價格、換到入庫）、舊章帶入、零進度與全部可解鎖、首頁與 App 接線、${names} 條車名與出處英日文且顯示端都過翻譯。壓縮 ${Math.round(bytes/1024/1024)} MB。`);
