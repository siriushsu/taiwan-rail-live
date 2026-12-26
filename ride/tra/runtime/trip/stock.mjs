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
// 區間車的班表沒有寫是哪一款電聯車，照路線的代表車。代表車是對號列車的東部幹線改用 EMU800，與地圖一致。
const EXPRESS=/^tra-(south-link|taitung|north-link)$/,LOCAL=['emu800','tra-west-south']
export function stockOf(run,group){
 if(!run||!/^tra-/.test(group))return null
 const spec=formationFor({systemId:'tra_sched',carName:run.car,typeName:run.type,trainNo:run.train,stockId:run.stock,branchId:run.branch,namedId:run.named},'actual')
 const [unit,home,salon=unit]=SALON[spec.id]||(EXPRESS.test(group)?LOCAL:[])
 if(!unit)return null
 const room=[coach,lounge].find(m=>m.CARS[salon])
 return room?{unit,home,salon,coach:room}:{unit,home}
}
// 開列車自己挑車款，行程裡只給客室的代號
export const salonOf=id=>{const room=[coach,lounge].find(m=>m.CARS[id]);return room?{salon:id,coach:room}:null}
