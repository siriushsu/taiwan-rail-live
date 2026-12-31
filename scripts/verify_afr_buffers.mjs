// 車擋隨所在軌段載入。由各站兩側接近，量出場景內有幾何的實物，每股依可見的最大同時數合併。
// 兩條獨立短軌的兩端都要有車擋。神木第二股為依影像估計，其餘為 OSM buffer_stop。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {open,journey,trio,data,value} from './check_drive_platforms.mjs';
const ends={
 "360": [
  550543649,
  840968352
 ],
 "361": [
  321233588,
  1061049328,
  1061049329,
  1061049330,
  1061049331,
  1061049347,
  1061049351,
  1061049352,
  1061049353,
  1061049354,
  1061049332,
  1061049333,
  1061049334,
  1061049335,
  1061049336,
  1061049337,
  1061049338,
  1061049339,
  1061049340,
  1061049341,
  1061049341,
  1061049342,
  1061049342,
  1061049343,
  1061049344,
  1061049346
 ],
 "362": [],
 "363": [
  1587003598,
  1216098253,
  1216098247
 ],
 "365": [
  1216098256,
  1216098258,
  1216098260
 ],
 "366": [],
 "367": [],
 "368": [],
 "369": [],
 "370": [
  444296753,
  444296755,
  444512749,
  444512750,
  1055461798
 ],
 "371": [],
 "372": [
  1216098265
 ],
 "373": [],
 "374": [
  1216098266,
  789792696
 ],
 "375": [
  746106061
 ],
 "376": [
  1216098267
 ],
 "377": [
  789792698,
  "shenmu-2"
 ],
 "378": [
  1138466091,
  462911102,
  1138466095,
  1138466096,
  1138466098,
  1138466099
 ],
 "379": [],
 "380": [],
 "381": [
  229516472,
  1227470394,
  1227470395,
  1227470396,
  1227470397
 ]
};
const rows=[];
for(const game of [false,true]){
 const largest=new Map();
 for(const a of ['main-1','main-2','main-3','shenmu','zhaoping','zhushan'])for(const d of ['a','b']){
  const id='afr-'+a+'-'+d,v=trio(id)[0].v,last=data(id).legs.length-1;
  const {url,plan}=await journey([{dirId:id,first:0,last}],v);
  const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
  for(let i=0;i<=last;i++){
   const t=p.trip(i), {list,draw}=await p.build(t,{rails:true});
   for(const s of new Set([0,Math.min(180,t.length),Math.max(t.length-180,0),t.length])){
    draw(s);
    const counts=new Map();
    for(const g of list)g.traverseVisible(o=>{
      if(o.name!=='line-end')return;
      const way=o.userData.bufferWay, v=o.geometry.attributes.position;
      assert.ok(way&&v.count>=180&&v.array.every(Number.isFinite),id+' '+i+' '+way);
      counts.set(way,(counts.get(way)??0)+1);
    });
    for(const [way,n]of counts)largest.set(way,Math.max(n,largest.get(way)??0));
    rows.push([game?'開車遊戲':'列車模式',id,i,t.a.name,t.b.name,s.toFixed(1),[...counts.values()].reduce((a,b)=>a+b,0),[...counts].map(([k,v])=>k+(v>1?'×'+v:'')).join(' / ')]);
   }
  }
 }
 const actual=[...largest].flatMap(([k,n])=>Array(n).fill(k)).sort(),expected=Object.values(ends).flat().sort();
 console.log(game?'開車遊戲':'列車模式',actual.length,'座止衝擋',expected.filter(x=>!actual.includes(x)));
 assert.deepEqual(actual,expected);
}
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff模式,方向,站間序,起站,到站,取樣里程m,可見實體數,所在股道\n'+rows.map(r=>r.join(',')).join('\n')+'\n');
