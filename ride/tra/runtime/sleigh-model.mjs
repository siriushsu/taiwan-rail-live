// 雪橇前景。地圖 C 款的兩頭鹿和八格跑步、站立共用原始網格，局部前方為 -Z。
const SCALE=.68, LEAD=5.78, STRIDE=.52
const VERMILION=0xc8322c, OXBLOOD=0x8e2420, RED=0xd23a33, STRAP=0xa82b27
const BRASS=0xe0b04a, GOLD=0xe8bf55, GILT=0xffdc78, CREAM=0xffedab, PINE=0x2f6b45

async function deer(name){
 const url=new URL('../../../rail-3d/assets/blender-map-v1/xmas-sleigh-'+name+'.bin',import.meta.url)
 const response=await fetch(url,{mode:'same-origin'})
 if(!response.ok)throw Error('雪橇網格載入失敗 '+name)
 const bin=await response.arrayBuffer()
 if(bin.byteLength!==(name==='team'?575280:61680))throw Error('雪橇網格版本不符 '+name)
 // 原始網格末端兩個退化三角形只用於地圖編組外框。
 return new Float32Array(bin,0,bin.byteLength/4-60)
}
const srgb=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4
function shade(out,r,g,b,x,y,z,metal){
 // 烤入固定柔光，避免視角切換時依賴場景中的光源數量。
 const n=Math.max(0,-.42*x+.76*y+.49*z)
 const glow=(.68+.15*y+.35*n),shine=metal*Math.max(0,-.31*x+.52*y+.795*z)**18
 out.push(r*glow+shine,g*glow+shine*.89,b*glow+shine*.65)
}
function packed(T,positions,colors){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return g
}
function legs(data){
 const coords=new Float32Array(data.length*3/10)
 for(let i=0,j=0;i<data.length;i+=10){
  coords[j++]=-data[i+1]*SCALE
  coords[j++]=data[i+2]*SCALE
  coords[j++]=-LEAD-data[i]*SCALE
 }
 return coords
}
function tones(data){
 const colors=[]
 for(let i=0;i<data.length;i+=10){
  shade(colors,srgb(data[i+6]),srgb(data[i+7]),srgb(data[i+8]),-data[i+4],data[i+5],-data[i+3],.21*data[i+9])
 }
 return colors
}
function carriage(T){
 // 前擋板、兩側捲邊與燈飾合成一個靜態網格。
 const points=[],colors=[],vec=(...p)=>new T.Vector3(...p)
 function add(g,hex,metal=0){
  const p=g.getAttribute('position'),q=g.getAttribute('normal'),idx=g.index
  const r=srgb((hex>>16&255)/255),green=srgb((hex>>8&255)/255),b=srgb((hex&255)/255)
  for(let i=0,len=idx?.count??p.count;i<len;i++){
   const j=idx?idx.getX(i):i
   points.push(p.getX(j),p.getY(j),p.getZ(j))
   shade(colors,r,green,b,q.getX(j),q.getY(j),q.getZ(j),metal)
  }
  g.dispose()
 }
 function tube(path,r,col,metal=0,n=14){
  const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)))
  add(new T.TubeGeometry(curve,n,r,7,false),col,metal)
 }
 function orb(p,scale,col,metal=0){
  add(new T.SphereGeometry(1,10,6).scale(...scale).translate(...p),col,metal)
 }
 function ring(x,y,z,r,d,c){
  add(new T.TorusGeometry(r,d,6,28).translate(x,y,z),c,.45)
 }
 const sweep=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
 function strip(l,r,color){
  const list=[]
  for(let i=1;i<l.length;i++)list.push(...l[i-1],...r[i-1],...l[i],...l[i],...r[i-1],...r[i])
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(list,3))
  g.computeVertexNormals()
  add(g,color)
 }
 const bow=sweep(28,u=>{
  const x=u*2-1,b=x*x
  return [1.17*x,1.39+.33*b+.07*Math.cos(x*Math.PI*2),-2.16+.43*b]
 })
 const edge=(y,z=0)=>bow.map(([x,h,t])=>[x,h+y,t+z])
 strip(edge(-.79),bow,VERMILION)
 strip(edge(-.106,.008),edge(-.036,.008),OXBLOOD)
 tube(bow,.052,GOLD,.55,32)
 tube(edge(.019,.04),.012,CREAM,.2,32)
 tube(edge(-.105,.012),.012,BRASS,.4,32)
 tube(edge(-.42,.008),.021,GOLD,.44,28)
 for(let i=1;i<28;i+=2){
  const [x,y,z]=bow[i]
  orb([x,y-.203,z+.012],[.025,.025,.02],GOLD,.5)
 }
 for(const s of [-1,1]){
  const side=sweep(20,u=>[s*(1.17+.08*Math.sin(Math.PI*u)),1.79-.34*u+.21*Math.sin(1.5*Math.PI*u),-1.73+2.04*u])
  strip(side.map(([x,y,z])=>[x,.59,z]),side,OXBLOOD)
  tube(side,.062,GOLD,.53,24)
  tube(side.map(([x,y,z])=>[x-s*.015,y-.13,z]),.032,RED,0,21)
  const scroll=sweep(28,u=>{
   const a=u*Math.PI*2.1-.25,r=.24-.19*u
   return [s*(1.06+r*Math.cos(a)),1.86+r*Math.sin(a),-1.729+.024*u]
  })
  tube(scroll,.043,GOLD,.48,28)
  orb(scroll.at(-1),[.053,.053,.053],GILT,.36)
  // 駕駛視角能看見後腿。挽繩由外側繞行，接到原本腹帶和胸帶上的黃銅扣。
  const sideX=s>0?.25:0
  const horse=(x,y,h)=>[s*(.8+y)*SCALE,h*SCALE,-LEAD-(sideX+x)*SCALE]
  const buckle=horse(-.57,1.035,2.29)
  const [u,h,d]=buckle
  const loop=(dy,dz)=>[u+s*.025,h+dy,d+dz]
  const reins=[[s*.465,2.305,-.21],[s*.54,1.93,-1.26],[s*.63,1.53,-2.08],
   [s*.922,1.403,-3.12],[s*1.164,1.405,-4.17],loop(-.055,.37),loop(-.04,.01)]
  tube(reins,.036,STRAP,0,27)
  tube(reins.map(([x,y,z])=>[x+.011*s,y+.029,z]),.01,RED,0,27)
  tube([[s*.74,1.24,-2],[s*1.04,1.09,-3.23],[s*1.212,1.17,-4.38],loop(-.125,.21),loop(-.091,.006)],.033,RED,0,21)
  tube([horse(-.05,.652,2.16),horse(-.24,.847,2.18),loop(-.027,-.046)],.064,STRAP,0,5)
  tube([horse(1.32,.48,2.55),horse(1.02,.695,2.46),horse(.14,.9,2.42),loop(.077,-.03)],.046,RED,0,10)
  add(new T.TorusGeometry(.109,.023,7,19).rotateY(-s*.48).translate(...buckle),GOLD,.52)
  tube([loop(-.051,.16),loop(-.047,.077)],.043,BRASS,.3,3)
  orb(horse(-.05,.712,2.16),[.048,.055,.05],GILT,.5)
  // 銅套、導環。
  const supportY=1.53
  ring(s*.63,supportY,-2.07,.09,.02,GOLD)
  tube([[s*.63,supportY-.06,-2.04],[s*.63,1.29,-2]],.025,BRASS,.4,3)
  for(const x of [0,.065])tube([[s*(.562+x*.1),1.865-x,-1.39-x*2],[s*(.568+x*.1),1.836-x,-1.45-x*2]],.039,GILT,.35,3)
  // 側燈的琥珀玻璃、銅框與把手。
  const x=s*.997,z=-1.736
  function lathe(profile,color,metal){
   const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),10)
   add(g.translate(x,0,z),color,metal)
  }
  lathe([[.01,1.48],[.046,1.5],[.037,1.83],[.12,1.855],[.12,1.89],[.076,1.91]],BRASS,.32)
  lathe([[.069,1.89],[.095,2.105],[.077,2.14]],CREAM,.48)
  lathe([[.086,2.102],[.14,2.12],[.14,2.14],[.051,2.22],[.025,2.23],[.025,2.25],[0,2.26]],GOLD,.54)
  ring(x,2.256,z,.045,.009,BRASS)
  for(let k=0;k<5;k++){
   const a=k*2*Math.PI/5
   tube([[x+.076*Math.cos(a),1.89,z+.076*Math.sin(a)],[x+.1*Math.cos(a),2.12,z+.1*Math.sin(a)]],.009,0x8d5e2d,.1,2)
  }
  // 兩片冬青和漿果。
  for(const k of [-1,1]){
   const leaf=new T.SphereGeometry(1,8,5).scale(.128,.045,.034).rotateZ(k*s*.58).translate(x+s*k*.117,1.78,z+.078)
   add(leaf,PINE,.08)
  }
  for(const [a,b] of [[-.054,.01],[.053,.02],[0,-.065]])orb([x+a,1.754+b,z+.122],[.059,.059,.06],RED,.18)
 }
 // 內飾中央的琺瑯八芒星。
 const y=1.295,z=-2.087
 orb([0,y,z],[.226,.226,.033],OXBLOOD)
 ring(0,y,z+.029,.222,.025,GOLD)
 ring(0,y,z+.03,.179,.007,GILT)
 const star=sweep(16,u=>{
  const r=u*16%2?.052:u*16%4?.101:.161,a=u*Math.PI*2
  return [Math.sin(a)*r,y+Math.cos(a)*r,z+.04]
 })
 for(let i=0;i<16;i++){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,y,z+.088,...star[i+1],...star[i]],3))
  g.computeVertexNormals()
  add(g,i%2?GOLD:CREAM,.45)
 }
 return packed(T,points,colors)
}

export async function buildSleigh(T){
 const [team,stand,...cycle]=await Promise.all(['team','legs-stand',...Array.from({length:8},(_,i)=>'legs-'+i)].map(deer))
 const group=new T.Group()
 group.name='sleigh'
 const paint=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide,fog:false})
 function put(geometry,name){
  const mesh=new T.Mesh(geometry,paint)
  mesh.name=name
  group.add(mesh)
  return mesh
 }
 const sled=put(carriage(T),'bow')
 // C 款末端兩條舊挽繩各為 6×5×2 個三角形，由上方可見，乘坐角度改由兩側接扣。
 const bodyData=team.subarray(0,team.length-2*6*5*2*3*10)
 const body=put(packed(T,legs(bodyData),tones(bodyData)),'team')
 const still=legs(stand),steps=cycle.map(legs)
 const feet=put(packed(T,still,tones(stand)),'legs')
 // 每幀重用同一塊頂點緩衝，只更新腿部。原始八格保持一圈 520 毫秒。
 const pos=feet.geometry.getAttribute('position')
 pos.setUsage(T.DynamicDrawUsage)
 const out=pos.array
 let last=-1
 function update(seconds,speedMS){
  const v=Math.abs(speedMS)||0,run=v>.08?Math.min(1,v/1.9):0
  const phase=((seconds/STRIDE)%1+1)%1
  if(run){
   const q=phase*8,i=Math.floor(q),w=q-i,a=steps[i],b=steps[(i+1)%8]
   for(let j=0;j<out.length;j++)out[j]=still[j]+run*(a[j]+w*(b[j]-a[j])-still[j])
   pos.needsUpdate=true
  }else if(last!==0){
   out.set(still)
   pos.needsUpdate=true
  }
  last=run
  const angle=phase*Math.PI*2
  body.position.y=run*.013*Math.sin(2*angle)
  sled.rotation.z=run*.002*Math.sin(angle)
  sled.position.y=run*.009*Math.sin(2*angle-.47)
 }
 return {group,update}
}
