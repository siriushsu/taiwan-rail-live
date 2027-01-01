// 直通進別條線時的隧道洞口。車包只帶起站那條線自己的洞口與洞頂山體，少了這一份，隧道到了下一條線就是一根浮著的管子。
// 資料由 scripts/patch_ride_ports.mjs 從各車包集合起來；車包查不到自己的表時來這裡找（同一支程式接的）。
let loading=null
// home：起站那條線。它的表在車包裡，這裡的拿掉，免得同一段改兩次
export function ports(home,local){
 return loading??=local('modules/tunnel/ports.js','globalThis.ports134=').then(data=>{
  for(const d of ['-a','-b'])delete data.open[home.slice(0,-2)+d]
  const plain={}
  globalThis.ports134={
   rows:data.rows,twins:data.twins,
   // 平溪線的車包用比較早的寫法，一列就是一座兩頭開口的隧道；長隧道拆成兩頭各 180 公尺
   plain:k=>plain[k]??=data.rows[k]?.flatMap(j=>{
    const row=(start,end)=>({id:j.id,dir:j.id.slice(-1),i:j.i,n:j.n,start,end,profile:{...j.profile,relief:j.profile.relief||12}})
    return j.end-j.start<=400?[row(j.start,j.end)]:j.ports.map(p=>p.sign>0?row(p.s,p.s+180):row(p.s-180,p.s))
   }),
   open:(route,rails)=>data.open[route.id]?outdoors(rails,data.open[route.id]):rails
  }
 }).catch(e=>{loading=null;console.warn(e)}) // 少了洞口還是能開
}
// 圖資標成隧道、實際是明線的幾小段改回明線，鄰軌一起改。跟車包裡 open134 的做法相同
function outdoors(t,spans){
 if(!Array.isArray(t?.runs))return t
 const types=t.types.slice(),map=new Map()
 const flip=k=>{
  if(!map.has(k)){types.push({...t.types[k],kind:0,layer:null,open134:1});map.set(k,types.length-1)}
  return map.get(k)
 }
 const under=k=>t.types[k]?.kind===2
 const runs=t.runs.map(r=>under(r[2])&&spans.some(([a,b])=>r[0]<b+1&&r[1]>a-1)?Object.assign(r.slice(),{2:flip(r[2])}):r)
 const parallel=t.parallel.map(line=>{
  const out=line.slice()
  for(let k=0;k<line.length;k++){
   if(!under(line[k][4]))continue
   let e=k
   while(e+1<line.length&&under(line[e+1][4]))e++
   const a=line[k][3],b=line[e][3]
   if(spans.some(([x,y])=>a>=x-30&&b<=y+30&&b>=x-3&&a<=y+3))for(let q=k;q<=e;q++)out[q]=Object.assign(line[q].slice(),{4:flip(line[q][4])})
   k=e
  }
  return out
 })
 return {...t,types,runs,parallel}
}
