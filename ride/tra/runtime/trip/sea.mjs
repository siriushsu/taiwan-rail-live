// 引道往下進洞、進去以後軌道低過海平面時，車包畫在 0.36 公尺的海面會橫在隧道裡。
// 車包自己只收掉「洞口就低於海面」那幾處的海面；這裡補「洞口還高、進去才低」的：走在引道上就把海面壓到隧道底下。
// 車包每格都會把海面放回原位，不用還原。
const SEA=.36,LOW=1.08,DEEP=30,CUT=640,INSIDE=240,EDGE=420 // EDGE：車包的線路資料往站間兩端外多帶這麼長
const spots=new WeakMap(),planes=new WeakMap()
function find(n){
 const {runs,types}=n.physical,out=[],lo=Math.max(-EDGE,runs[0][0]-n.a.s),hi=Math.min(n.length+EDGE,runs.at(-1)[1]-n.a.s)
 let under=types[runs[0][2]].kind===2
 for(const [from,,k] of runs){
  const now=types[k].kind===2
  if(now===under)continue
  under=now
  const at=from-n.a.s,way=now?1:-1,inside=at+way*INSIDE
  if(Math.min(at,inside)<lo||Math.max(at,inside)>hi)continue
  if(n.position(at)[2]>=LOW&&n.position(inside)[2]<SEA)out.push([at,way])
 }
 return out
}
export function sea(n,s){
 if(!spots.has(n))spots.set(n,n.physical?.runs?.length?find(n):[])
 if(!spots.get(n).some(([at,way])=>(at-s)*way<CUT&&(s-at)*way<INSIDE))return
 const scene=globalThis.lean90?.scene;if(!scene)return
 let plane=planes.get(scene)
 if(plane?.parent!==scene)planes.set(scene,plane=scene.children.find(o=>o.isMesh&&o.material.uniforms?.water47&&o.material.uniforms.reflection))
 if(plane)plane.position.y=SEA-DEEP
}
