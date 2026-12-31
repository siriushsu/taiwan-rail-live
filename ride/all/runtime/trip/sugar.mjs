// 糖鐵的車款。車包借林鐵柴油機車那一款的底子，機車、駕駛室與客車換成糖鐵自己的。
import * as coach from '../../../runtime/modules/salon/open-car.mjs'
import * as railcar from '../../../runtime/modules/salon/victory-car.mjs'
const LOCO={tschitachi:'日立柴油機車',tscdiema:'德馬 B 型柴油機車',tsc346:'346 號蒸汽機車',tscvictory:''}
// 各線平常跑的車，沒列的是日立
const USUAL={'tsc-wushulin':'tscdiema','tsc-xinying':'tscvictory'}
export function sugarStock(group){
 if(!/^tsc-/.test(group))return null
 const asked=new URLSearchParams((window.frameElement?.src||location.href).split('?')[1]).get('body'),body=asked in LOCO?asked:USUAL[group.replace(/-[ab]$/,'')]||'tschitachi'
 if(body==='tscvictory')return {unit:'alishan-dl',salon:body,coach:railcar,body}
 coach.CARS.tscopen.name=LOCO[body]+'與觀光客車'
 return {unit:'alishan-dl',salon:'tscopen',coach,body}
}
