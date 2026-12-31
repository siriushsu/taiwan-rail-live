// node --no-warnings scripts/verify_tra_east5.mjs [--out /tmp/tra-east5] [tra-north-link- ...]
import fs from 'node:fs';
import {listServices,buildRun} from '../drive/core/services.js';
import {openLines,rideUrl,ridePlan} from '../drive/core/journey.js';
import {byId} from '../drive/data/vehicles.js';
import {vertices} from './lib/ride_rail_vertices.mjs';
import {open,journey,trio,data,dirIds,value} from './check_drive_platforms.mjs';
import {depot,existingEnds} from '../ride/tra/runtime/trip/east-depot.mjs';

// 運安會 R169 報告圖 1.1-1 北端 23 條盡頭股，海側往山側。順序再以國土測繪正射交叉核對。
const hallEnds=[1352895850,593232496,593232494,593232491,870561418,1352895840,1352895842,
  1352895843,1352895844,1352895845,1352895846,1352895847,1352895848,1352895849,1352895863,
  1352895861,1352895859,1352895860,1352622174,1352622173,1352622176,1352622171,1352895856];
const out=value('--out'), bad=[], checked=[];
if(out)fs.mkdirSync(out,{recursive:true});
const ids=dirIds.filter(id=>/^tra-(taitung|north-link|yilan|shenao)-[ab]$/.test(id));
if(!ids.length)throw Error('未指定東部路線');
for(const id of ids){
  const last=data(id).legs.length-1, {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for(const game of [true,false]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    for(let i=0;i<=last;i++){
      const key=id+'/'+i, t=p.trip(i), hualien=t.a.code==='7000'?0:t.b.code==='7000'?t.length:null;
      const ends=existingEnds[key]??[];
      if(hualien===null&&!ends.length)continue;
      const {list,draw}=await p.build(t,{rails:true});
      const tag=[key,game?'駕駛':'列車'],rows=[],miss=[];
      draw(0);
      for(const [way,end,last,x,d]of ends){
        const s=t.length*end+x+(last?-1:1);
        const r=t.eastPosts?.find(b=>b.way===way&&Math.abs(b.s-s)<.08);
        if(!r){bad.push([...tag,'既有股未對上',way,s]);continue;}
        rows.push([way,r.s,d,r.p]);
      }
      const tracks=new Set(depot[id.at(-1)].map(r=>r[0]));
      const paths=hualien===null?[]:t.surfaceRails.filter(p=>tracks.has(p.way));
      const pieces=new Map();
      if(hualien!==null){
        if(paths.length!==94||new Set(paths.map(p=>p.way)).size!==94)bad.push([...tag,'庫線重複或缺漏',paths.length]);
        const up=id.endsWith('-a'),dir=up?1:-1,end=up?-1:0;
        const ordered=paths.filter(p=>(p.stop&(up?2:1)) && (p.at(end)[0]-hualien)*dir>1000)
          .sort((a,b)=>dir*(b.at(end)[1]-a.at(end)[1])).map(p=>p.way);
        if(String(ordered)!==String(hallEnds))bad.push([...tag,'庫區北端股序',ordered]);
        for(const path of paths){
          if(path.stop&1)rows.push([path.way,path[0][0]+1,path[0][1]]);
          if(path.stop&2)rows.push([path.way,path.at(-1)[0]-1,path.at(-1)[1]]);
          for(let s=path[0][0];s<=path.at(-1)[0];s+=2){
            const k=Math.floor(s/128);
            if(!pieces.has(k))pieces.set(k,[]);
            pieces.get(k).push([path,s]);
          }
        }
      }
      let cuts=0;
      for(const [k,points]of pieces){
        draw(k*128+64);
        const hit=vertices(list);
        for(const [path,s]of points){
          const h=t.style.crossSection(s),line=t.yardRails1221(s,h).find(r=>r.path===path);
          if(!line){bad.push([...tag,path.way,s,'缺軌心']);continue;}
          const near=d=>hit(h.x+h.cs*d,h.y+.002+line.rise,h.z-h.sn*d);
          const a=near(line.delta-.5675),b=near(line.delta+.5675);
          if(a>.09||b>.09)miss.push([path.way,s-hualien,line.delta,a,b]);
          cuts++;
        }
      }
      if(miss.length)bad.push([...tag,'軌頂',miss.length,miss.slice(0,6)]);
      const stops=[];
      for(const [way,s,d,point]of rows){
        draw(s);
        let found=0;
        for(const group of list)group.traverseVisible(m=>{
          if(!m.isMesh||m.name!=='line-end'||m.userData?.bufferWay!==way)return;
          const pos=m.geometry.attributes.position;
          if(pos.count<180)return;
          // 同一圖徵可有兩端止衝擋。按實際立柱位置核對，另一端即便可見也不能代算。
          if(point&&Math.hypot(pos.getX(0)-point.x,pos.getZ(0)-point.z)>1.7)return;
          found++;
        });
        if(!found)bad.push([...tag,'缺止衝擋',way,s]);
        stops.push([way,s,d,found]);
      }
      checked.push({id,i,game,cuts,stops,miss});
      console.log(...tag,'軌頂',cuts,'未配對',miss.length,'車擋',stops.length,'異常',bad.length);
    }
  }
}
// 遊戲會按車型重算通過時刻。使用實際排班流程及車型，另取列車模式的原表比對。
// 排班讀取路網時也會取文字檔，測試平台預設只支援本地 JSON。
const gui=[],date='2026-12-30',localFetch=globalThis.fetch;
globalThis.fetch=async url=>String(url).startsWith('file:') && fs.existsSync(new URL(url))
  ?new Response(fs.readFileSync(new URL(url))):localFetch(url);
for(const id of ids.filter(k=>k.startsWith('tra-yilan-'))){
  const north=id.endsWith('a');
  const services=await listServices({dirId:id,date});
  for(const no of north?['4171','217','4191','273','4235','439','4023']:['408','4128']){
    const service=services.find(r=>r.no===no);
    const run=await buildRun({mode:'service',service,dirId:id,date});
    const vehicle=byId(run.vehicleId),lines=await openLines(run,vehicle),{url}=rideUrl(run,lines,vehicle);
    const middle=['217','273','439'].includes(no);
    const first=service.legs.findIndex(l=>l.dirId===id&&l.legIndex===service.fromStop);
    const legs=service.legs.slice(first);
    if(first<0||legs.length!==run.legs.length||legs.some((l,k)=>run.legs[k].to!==l.to))throw Error(no+' 行程不一致');
    for(const game of [true,false]){
      const plan=ridePlan(game?run:{...run,legs},lines,vehicle);
      if(!game){
        plan.train=no;
        delete plan.serviceNo;
      }
      const start=plan.stops.findIndex(s=>s.name==='龜山')-1;
      if(start<0)throw Error(no+' 未經龜山');
      const arr=plan.stops[start+1].arrSec;
      const p=open(game?url:url.replace('&drive=1',''),plan,{lineEnds:true});
      for(const i of [0,1]){
        const t=p.trip(start+i), s=i?0:t.length, side=(i?t.style.from:t.style.to).side;
        const tag=[id,no,i,game?'駕駛':'列車'];
        const {list,draw}=await p.build(t,{rails:true});
        draw(s);
        const stop=plan.stops[start+1].stop;
        const boundary=t.clock(i?0:t.duration),door=t.clock(i?-3:t.duration+3).door;
        if(stop?(boundary.v!==0||door<=.9):(boundary.v<=0||door!==0))bad.push([...tag,'停通或車門',boundary.v,door]);
        if(side!==(north&&!middle?1:-1))bad.push([...tag,'靠台側',side]);
        const hit=vertices(list), misses=[];
        for(let x=Math.round(s/2)*2-96;x<=s+96;x+=2){
          const h=t.style.crossSection(x), neighbors=t.style.neighbors(x,h), yard=t.yardRails1221(x,h);
          if(neighbors.length+yard.length!==2)misses.push([x,'股數',neighbors.length+yard.length+1]);
          if(middle){
            if(!neighbors.some(n=>n.delta<=-5)||!neighbors.some(n=>n.delta>=3))misses.push([x,'外股或對向正線']);
            for(const r of [h,...neighbors])for(const d of [-.5675,.5675]){
              const gap=hit(r.x+d*r.cs,r.y+.002,r.z-d*r.sn);
              if(gap>.09)misses.push([x,d,gap]);
            }
          }
        }
        if(misses.length)bad.push([...tag,'軌頂或股數',misses.length,misses.slice(0,5)]);
        const d=t.stationOffset?.(s)??0;
        if(d!==(middle?8.4:0))bad.push([...tag,'進路',d]);
        gui.push({id,no,i,game,arr,side,d,door,speed:boundary.v,misses});
      }
    }
  }
}
globalThis.fetch=localFetch;
if(gui.length)console.log('龜山進出站',gui.length,'場景，異常',bad.length);
if(out)fs.writeFileSync(out+'/checks.json',JSON.stringify({bad,checked,gui}));
console.log('檢查',checked.length,'場景，車擋',checked.reduce((a,b)=>a+b.stops.length,0),'軌頂',checked.reduce((a,b)=>a+b.cuts,0),'異常',bad.length);
if(bad.length){console.error(JSON.stringify(bad.slice(0,15)));process.exitCode=1;}
