// 糖鐵的車款。車包借林鐵柴油機車那一款的底子，機車、駕駛室與客車換成糖鐵自己的。
import * as coach from '../../../runtime/modules/salon/open-car.mjs'
const LOCO={tschitachi:'日立柴油機車',tscdiema:'德馬 B 型柴油機車',tsc346:'346 號蒸汽機車'}
export function sugarStock(group){
 if(!/^tsc-/.test(group))return null
 const asked=new URLSearchParams((window.frameElement?.src||location.href).split('?')[1]).get('body'),body=LOCO[asked]?asked:'tschitachi'
 coach.CARS.tscopen.name=LOCO[body]+'與觀光客車'
 return {unit:'alishan-dl',salon:'tscopen',coach,body}
}
