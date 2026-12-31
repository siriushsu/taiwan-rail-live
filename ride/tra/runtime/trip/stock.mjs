// 這班車的車廂與駕駛室用哪一款。車種對照與地圖畫車用同一份，車外看到什麼車，坐進去就是什麼車。
import {formationFor} from '../fleet/models/formations.js'
import * as coach from '../../../runtime/modules/salon/coach.mjs'
import * as lounge from '../../../runtime/modules/salon/lounge.mjs'
// 地圖的車款 → [車內模型, 車包把這款車歸在哪條路線, 內裝跟模型不同時另外指定]。車包只肯把車款交給它登記的那條路線。
const SALON={
 emu3000:['emu3000','tra-mountain'],
 temu2000:['temu2000','tra-taitung'],
 temu1000:['temu1000','tra-taitung'],
 e1000:['pp-e1000','tra-mountain'],
 dr3100:['dr3100','tra-north-link'],
 e200:['e200-chukuang','tra-coast'],
 // 枋寮－臺東的藍皮普快跟莒光號共用底子，內裝另外做
 blue:['e200-chukuang','tra-coast','blue'],
 dr1000:['dr1000','tra-neiwan'],
 // 海風號、山嵐號由 EMU500 改造，客室是沙發與面窗座位，見 lounge.mjs
 haifeng:['emu500','tra-liujia','haifeng'],
 shanlan:['emu500','tra-liujia','shanlan'],
}
// 區間車的班表沒有寫是哪一款電聯車。先照車次查運用表，跟地圖卡、開列車同一份；列兩款的取第一款，也跟開列車一樣。
// EMU600 沒有另做車廂，用同一系列的 EMU500，標示與車外照 EMU600。
const models=await fetch(new URL('../../../../data/tra_special_trains.json',import.meta.url)).then(r=>r.json())
 .then(d=>new Map(d.commuterStock.groups.flatMap(g=>g.trains.map(no=>[String(no),g.models[0].toLowerCase()])))).catch(()=>new Map())
const COMMUTER={emu500:['emu500','tra-liujia'],emu600:['emu500','tra-liujia'],emu700:['emu700','tra-west-north'],emu800:['emu800','tra-west-south'],emu900:['emu900','tra-yilan']}
// 表上沒有的用 EMU800，跟地圖、月台與鄰車畫出來的車身一致。
const LOCAL=['emu800','tra-west-south'],DIESEL=/^tra-(pingxi|shenao|jiji|neiwan)$/
// 旁邊的車、進月台的車也查同一份表：在月台上看到哪一款，坐進去就是哪一款
export const commuterOf=no=>models.get(String(no))||null
export function stockOf(run,group){
 if(!run||!/^tra-/.test(group))return null
 const spec=formationFor({systemId:'tra_sched',carName:run.car,typeName:run.type,trainNo:run.train,stockId:run.stock,branchId:run.branch,namedId:run.named},'actual')
 const known=SALON[spec.id]?null:models.get(String(run.train))
 const [unit,home,salon=unit]=SALON[spec.id]||COMMUTER[known]||(spec.id==='emu800'&&!DIESEL.test(group)?LOCAL:[])
 if(!unit)return null
 if(known==='emu600')return{unit,home,body:known}
 const room=[coach,lounge].find(m=>m.CARS[salon])
 return room?{unit,home,salon,coach:room}:{unit,home}
}
// 開列車自己挑車款，行程裡只給客室的代號
export const salonOf=id=>{const room=[coach,lounge].find(m=>m.CARS[id]);return room?{salon:id,coach:room}:null}
