// 臺南新舊站雙向、兩模式，含月台外側停靠班次。量可見網格，不用站間的 tracks（供閉塞邏輯判斷單雙線）。
// node --no-warnings scripts/verify_tainan_yard.mjs [--csv 檔名]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {open,journey,trio,slice,REACH,CUT,value} from './check_drive_platforms.mjs';
import {tainan} from '../drive/core/track.js';
const output = [], rows = [];
for(const [dir,k,no,arr,dep,ground,way,side] of [
  ['a',30,null,0,0,true,152086608,1], ['b',15,null,0,0,true,1176543136,-1],
  ['a',30,null,0,0,false,1102288954,-1], ['b',15,'116',595,597,false,1102288955,-1],
  ['a',30,'3717',null,567,false,1102288952,1], ['b',15,'3158',591,599,false,1102288953,1],
]) {
  const id='tra-west-south-'+dir, v=trio(id)[0].v, first=arr===null?k:k-1;
  tainan.ground=ground;
  const {url,plan}=await journey([{dirId:id,first,last:k}],v);
  const at=plan.stops[k-first];
  if(no){
    plan.serviceNo=no;
    const delta=dep*60-at.depSec;
    for(const station of plan.stops) {station.arrSec+=delta;station.depSec+=delta}
    if(arr!==null){
      const shift=arr*60-at.arrSec;
      at.arrSec=arr*60;
      plan.stops[0].arrSec+=shift;
      plan.stops[0].depSec+=shift;
    }
  }
  for (const drive of [true,false]){
    const p=open(drive?url:url.replace('&drive=1',''),drive?plan:{...plan,train:no??'all-stations'});
    for(let i=first;i<=k;i++){
      const t=p.trip(i-first), inbound=i!==k,s=inbound?t.length:0, e=inbound?t.style.to:t.style.from;
      const label=[ground?'地面':'地下',id,drive?'開車遊戲':'列車模式',no??'一般',t.a.name,t.b.name];
      assert.equal(t.tainan.surface,ground);
      assert.equal(t.style.at(s).way,String(way),label.join(' '));
      assert.equal(e.side,side);
      const {list,draw}=await p.build(t,{rails:true});
      draw(s);
      const rails=list.filter(o=>o.name==='section'&&o.visible);
      const {cuts}=slice(rails,t,s,35,CUT,-.05);
      const decks=await p.build(t,{detail:true}), deck=slice(decks[+inbound],t,s,35).cuts;
      let n=0,peak=0;
      for(let x=-96;x<=96;x+=2){
        const ci=Math.round((x+REACH)/CUT), centers=t.tainan.widths(s+x);
        assert.equal(centers.length,ground?3:4,label.join(' '));
        assert.ok(centers.every((d,j)=>!j||d-centers[j-1]>3.2),centers.join(','));
        // 每股軌距 1067 mm，鋼軌頭寬 68 mm。兩邊都要量到。
        const top=cuts[ci].filter(([l,r,h])=>Math.abs(h)<.033&&r-l<.135);
        const gap=Math.max(...centers.flatMap(d=>[-.5675,.5675].map(a=>Math.min(...top.map(([l,r])=>Math.abs((l+r)/2-d-a))))));
        const spans=[];
        for(const [l,r,h]of deck[ci].filter(([l,r,h])=>Math.abs(h-e.h)<.1).sort((a,b)=>a[0]-b[0])){
          if(spans.length&&l<=spans.at(-1)[1]+.09)spans.at(-1)[1]=Math.max(spans.at(-1)[1],r);
          else spans.push([l,r]);
        }
        const platforms=spans.filter(([l,r])=>r-l>1.6);
        if (x===0) console.log(...label,centers.map(c=>c.toFixed(1)).join(' '),platforms.map(([l,r])=>l.toFixed(1)+'~'+r.toFixed(1)).join(' '));
        rows.push([...label,way,side===1?'右':'左',x,centers.length,centers.map(c=>c.toFixed(3)).join(' / '),gap.toFixed(4),platforms.map(([l,r])=>l.toFixed(2)+'~'+r.toFixed(2)).join(' / ')]);
        if(gap>.095||platforms.length!==2||centers.some(d=>platforms.some(([l,r])=>d>=l-1.43&&d<=r+1.43)))output.push(rows.at(-1));
        peak=Math.max(gap,peak);n++;
      }
    }
  }
}
const file=value('--csv');
if(file)fs.writeFileSync(file,'\ufeff時期,方向,模式,車次,起站,到站,本車股道圖徵,開門側,相對站心m,股數,各股相對本車橫距m,軌頂最大偏差m,月台左右緣m\n'+rows.map(r=>r.join(',')).join('\n')+'\n');
console.log(rows.length,'個斷面，異常',output.length);
if(output.length){console.error(output[0]);process.exitCode=1;}
