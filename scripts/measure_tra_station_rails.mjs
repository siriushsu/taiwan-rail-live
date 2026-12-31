// 量列車視角和開車遊戲真正建出的 rail mesh。每股有兩個約 68 mm 的軌頂，中心距 1.135 m。
// node --no-warnings scripts/measure_tra_station_rails.mjs --out /tmp/tra-rails [--part 1/4] [tra-west-north-a ...]
import fs from 'node:fs';
import { open, journey, trio, data, dirIds, slice, REACH, value } from './check_drive_platforms.mjs';
const save=value('--out');
fs.mkdirSync(save,{recursive:true});
function pairs(cut) {
  const bands=[];
  for(const [l,r,h] of cut.sort((a,b)=>a[0]-b[0])){
    const last=bands.at(-1);
    if(last && l<last[1]+.004 && Math.abs(h-last[2])<.006) last[1]=Math.max(last[1],r);
    else bands.push([l,r,h]);
  }
  const bars=bands.filter(([a,b])=>b-a>.048&&b-a<.095);
  // 岔口兩股間的內側鋼軌也可能剛好相隔一個軌距。每根只能計入一股。
  const found=[], used=new Set();
  for(const bar of bars) {
    if(used.has(bar)) continue;
    const [l,r,h]=bar;
    const mate=bars.find(other=>!used.has(other)&&Math.abs((other[0]+other[1]-l-r)/2-1.135)<.055&&Math.abs(h-other[2])<.06);
    if(mate) {
      used.add(bar); used.add(mate);
      const center=(l+r+mate[0]+mate[1])/4;
      if(!found.some(([d])=>Math.abs(center-d)<.12))found.push([+center.toFixed(2),+h.toFixed(2)]);
    }
  }
  return found;
}
for(const id of dirIds.filter(x=>x.startsWith('tra-'))){
 const last=data(id).legs.length-1, {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
 const out=[];
 for(const game of (process.argv.includes('--quick')?[true]:[true,false])){
  const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
  for(let i=0;i<=last;i++){
   const t=p.trip(i), {list,draw}=await p.build(t,{rails:true});
   for(const end of [0,1]){
    const at=t.length*end, {code,name}=end?t.b:t.a;
    draw(at);
    const rails=[];
    for(const o of list)if(o.name==='section')o.traverseVisible(m=>{if(m.isMesh&&m.name==='rail')rails.push(m)});
    const {cuts}=slice(rails,t,at,370,5,-6,6);
    const sampled=[];
    for(let x=-100;x<=100;x+=10){
     const s=at+x, [E,N]=t.position(s),h=t.style.crossSection(s);
     const built=pairs(cuts[(REACH+x)/5]);
     sampled.push([x,+E.toFixed(2),+N.toFixed(2),+h.cs.toFixed(5),+h.sn.toFixed(5),built]);
    }
    const row={id,i,end,code,name,game,way:t.style.at(at).way,style:t.style.at(at).kind,ds:t.yardTracks1228?.(at),sampled};
    out.push(row);
    if(process.env.SHOW)console.log(name,end,row.way,sampled[10][5],row.ds?.map(x=>+x.toFixed(1)));
   }
  }
 }
 fs.writeFileSync(save+'/'+id+'.json',JSON.stringify(out));
 console.log(id,out.length);
}
