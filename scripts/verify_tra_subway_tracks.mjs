// 臺鐵地下站的軌頂及月台。數量取自配線、車站資料和 OSM 圖徵，不讀車包的股數欄。
// node --no-warnings scripts/verify_tra_subway_tracks.mjs [--csv 檔案] [--part 1/4]
import fs from 'node:fs';
import {open,journey,trio,data,slice,REACH,value,dirIds} from './check_drive_platforms.mjs';
const limit={
 '0900':[4,2],'0980':[7,3],'0990':[4,2],'1000':[5,2],'1010':[3,2],'1020':[5,2],
 '4220':[4,2],'4350':[2,2],'4360':[2,2],'4370':[4,2],'4380':[2,2],'4390':[2,2],
 '4400':[4,2],'4410':[2,2],'4420':[2,2],'4430':[2,2],'4440':[4,2],'6200':[2,2]
};
const output=[],failed=[];
for(const id of dirIds.filter(id=>/^tra-(west-south|west-north|pingtung|taitung)-/.test(id))){
 const last=data(id).legs.length-1,{url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
 for(const game of [true,false]){
  const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'});
  for(let i=0;i<=last;i++){
   const stations=data(id).stations;
   if(!limit[stations[i].code]&&!limit[stations[i+1].code])continue;
   const t=p.trip(i),{list,draw}=await p.build(t,{rails:true}),decks=await p.build(t,{detail:true});
   for(const end of [0,1]){
    const st=end?t.b:t.a,at=end?t.length:0,e=end?t.style.to:t.style.from;
    if(!limit[st.code])continue;
    const [n,k]=limit[st.code];
    draw(at);
    const rails=[];
    for(const g of list)if(g.name==='section')g.traverseVisible(m=>{if(m.name==='rail'&&m.isMesh)rails.push(m)});
    const a=slice(rails,t,at,80,2,-.06).cuts,b=slice(decks[end],t,at,80,2).cuts;
    const name=[id,i,st.code,st.name,end?'到':'發',game?'開車遊戲':'列車模式'];
    const errors=[];
    for(let x=-Math.min(144,2*Math.floor((e.back-6)/2));x<=Math.min(144,e.front-6);x+=2){
     const cut=(REACH+x)/2;
     const merge=(arr,gap)=>{const r=[];for(const [l,u] of arr.sort((a,b)=>a[0]-b[0])){
      if(r.length&&l<=r.at(-1)[1]+gap)r.at(-1)[1]=Math.max(r.at(-1)[1],u);
      else r.push([l,u]);
     }return r};
     const bars=merge(a[cut].filter(([l,u,h])=>Math.abs(h)<.04),.007).filter(([l,u])=>u-l>.042&&u-l<.115).map(([l,u])=>(l+u)/2);
     const centers=bars.flatMap(l=>bars.some(u=>Math.abs(u-l-1.135)<.055)?[l+.5675]:[]);
     const platforms=merge(b[cut].filter(([l,u,h])=>Math.abs(h-e.h)<.1),.09).filter(([l,u])=>u-l>1.45);
     const issue=[centers.length!==n?'股數':'',bars.length!==n*2?'鋼軌':'',platforms.length!==k?'月台':'',
       centers.some(c=>platforms.some(([a,b])=>c>=a-1.43&&c<=b+1.43))?'侵入月台':'',
       !platforms.some(([l,r])=>Math.abs((e.side>0?l:-r)-e.d)<.17)?'開門側':''].filter(Boolean).join('、');
     const row=[...name,x,n,k,bars.length,centers.length,platforms.length,centers.map(c=>c.toFixed(2)).join(' / '),platforms.map(([a,b])=>a.toFixed(2)+'~'+b.toFixed(2)).join(' / '),issue||'通過'];
     output.push(row);if(issue)errors.push(row);
    }
    if(errors.length){console.error(errors.length,errors[0].join(' '));failed.push(...errors)}
   }
  }
 }
 console.log(id,output.length,failed.length);
}
const csv=value('--csv');
if(csv)fs.writeFileSync(csv,'\ufeff路徑,站間序,站碼,站名,到發,模式,相對站心m,應有股數,客運月台數,軌頂數,實測股數,月台數,軌心橫距m,鋪面邊緣橫距m,檢查\n'+output.map(r=>r.join(',')).join('\n')+'\n');
if(failed.length||!output.length)process.exitCode=1;
