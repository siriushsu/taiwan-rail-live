// 地圖的站序用當前路段索引。螢幕文字、停靠與剩餘距離以整趟旅次時鐘為準。
export function location23(api,line,g) {
 const w=api.where(),l=api.step,a=api.local,s=line.stations[w.leg].s+w.s
 const atEnd=w.t>=l.run,finished=atEnd&&!api.next
 const technical=w.t<0&&!l.a.stop||atEnd&&!l.b.stop&&l.dwell>0
 const turning=l.turn&&w.t>=l.run-l.toPause||l.fromPause>0&&w.t<l.fromPause
 const atStop=w.t<0&&l.a.stop||atEnd&&l.b.stop
 const title=technical?'待避':finished?'終點站':turning?'折返':atStop?'停靠中':'下一站'
 const inbound=technical?atEnd:turning?l.turn&&w.t>=l.run-l.toPause:atEnd
 const current=title==='下一站'?null:(inbound?l.b:l.a).name
 const upcoming=api.scheduled().slice(0,4).map(row=>({name:row.name,left:Math.max(0,row.s-w.meters)}))
 const first=upcoming[0]??{name:api.destination,left:0}
 let target=inbound?a+1:a
 if(!current){
  let i=l.index
  while(i<api.legs.length-1&&api.legs[i].part===l.part&&!api.legs[i].b.stop)i++
  target=api.legs[i].part===l.part?a+1+i-l.index:-1
 }
 const rows=current&&(!inbound||!l.b.stop)?upcoming:upcoming.slice(1)
 g.call={s,index:a+1,target}
 return {s,sim:null,train:null,atNow:false,key:l.key,title,current,next:w.next,
  main:current||w.next,left:first.left,rows:finished?[]:rows,destination:api.destination}
}

// 螢幕上的時速與到站是從駕駛台的儀表圖抄來的。換了駕駛台要改抄新的那一張：同尺寸的圖裡排第幾張，兩邊一樣。
function twin(old,scene,atlas){
 const all=root=>{const out=[];root.traverse(o=>{for(const m of [].concat(o.material||[])){
  const image=(m.map||m.emissiveMap)?.image
  if(image?.getContext&&image.width===atlas.width&&image.height===atlas.height&&!out.includes(image))out.push(image)
 }});return out}
 return all(scene)[all(old).indexOf(atlas)]
}

// 只搬目前可見的螢幕。隱藏網格與舊支架先卸下，避免 A7 回收共用的畫布材質。
export function move23(S,meshes,spots,scene,frame){
 const old=S.cab
 if(!old||old===scene)return
 S.moving23=scene.uuid
 const spot=spots[S.key],saved=S.active&&meshes[S.key]
 const parent=saved&&(saved.parent===old?scene:scene.children[old.children.indexOf(saved.parent)])
 const atlas=parent&&spot?.atlas&&twin(old,scene,spot.atlas)
 const mesh=frame&&frame===S.frame23&&parent&&spot&&!spot.fail&&(!spot.atlas||atlas)&&saved.userData.surf&&saved
 for(const m of S.all){
  if(m===mesh)continue
  const foot=m.userData.stand
  if(foot){foot.removeFromParent();foot.geometry.dispose();foot.material.dispose()}
  m.removeFromParent();m.geometry.dispose()
 }
 for(const k of Object.keys(spots))delete spots[k]
 for(const k of Object.keys(meshes))delete meshes[k]
 S.all.length=0
 S.cab=scene;S.scene23=scene.uuid;S.last=-Infinity;S.why=''
 if(!mesh){S.key='';S.cur=null;S.active=false;S.frame23=null;return}
 parent.add(mesh)
 const foot=mesh.userData.stand
 if(foot)parent.add(foot)
 parent.updateWorldMatrix?.(true,false)
 mesh.updateMatrixWorld(true)
 foot?.updateMatrixWorld(true)
 S.key=S.key.replace('|'+old.uuid+'|','|'+scene.uuid+'|')
 S.cur=mesh.userData.surf;S.active=true
 S.all.push(mesh);meshes[S.key]=mesh;spots[S.key]={...spot,hitObj:parent,...(atlas&&{atlas})}
 S.paint23()
 S.last=-Infinity // 新駕駛台的儀表下一格才畫好，再抄一次
}
