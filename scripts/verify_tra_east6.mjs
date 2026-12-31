// node --no-warnings scripts/verify_tra_east6.mjs [--out /tmp/tra-east6]
// 比對花蓮南端調車場及兩條渡線。使用兩個車包的實際軌道網格與盡頭模型。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {vertices} from './lib/ride_rail_vertices.mjs';
import {open,journey,trio,data,value} from './check_drive_platforms.mjs';

const saves=value('--out'),errors=[],runs=[];
if(saves)fs.mkdirSync(saves,{recursive:true});
for(const id of ['tra-north-link-a','tra-north-link-b','tra-taitung-a','tra-taitung-b']){
  const northern=id.startsWith('tra-north-link-'),up=id.endsWith('-a');
  const i=northern===up?0:data(id).legs.length-1;
  const {url,plan}=await journey([{dirId:id,first:0,last:data(id).legs.length-1}],trio(id)[0].v);
  for(const game of [true,false]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    const t=p.trip(i),at=i?t.length:0;
    assert.equal((i?t.b:t.a).code,'7000');
    const {list,draw}=await p.build(t,{rails:true});
    draw(at);
    const tag=[id,i,game?'開車':'列車'],checks=[],stops=[],pieces=new Map(),miss=[];
    const expected=[1342634771,1342634769,593615789];
    if(northern)expected.push(1342634772);
    if(northern||!up)expected.push(593232397);
    if(!up)expected.push(1342634776);
    if(northern&&up)expected.push(593232411);
    if(!northern&&up)expected.push(593232396);
    const trails=t.surfaceRails.filter(line=>expected.includes(line.way)&&
      (line.way!==593232396||line.stop===1));
    assert.deepEqual(trails.map(v=>v.way).sort(),expected.sort());
    for(const line of trails){
      const south=up?line[0]:line.at(-1),north=up?line.at(-1):line[0];
      assert(line.every(([s],j)=>!j||s>line[j-1][0]));
      if(line.stop){
        const s=south[0]+(up?1:-1),h=t.style.crossSection(south[0]);
        assert.equal(line.stop,up?1:2);
        draw(s);
        let posts=0;
        for(const group of list)group.traverseVisible(m=>{
          if(!m.isMesh||m.name!=='line-end'||m.userData.bufferWay!==line.way)return;
          const pos=m.geometry.attributes.position;
          if(pos.count>=180&&Math.hypot(pos.getX(0)-h.x-south[1]*h.cs,pos.getZ(0)-h.z+south[1]*h.sn)<1.7)posts++;
        });
        if(posts!==1)errors.push([...tag,line.way,'車擋',posts]);
        stops.push([line.way,south[0]-at,south[1],posts]);
      }
      for(const [s,d,y=0] of line.stop?[north]:[south,north]){
        const h=t.style.crossSection(s);
        const other=[[0,0,'本線'],...t.style.neighbors(s,h).map(v=>[v.delta,v.y-h.y,v.type.way]),
          ...t.yardRails1221(s,h).filter(r=>r.path!==line).map(r=>[r.delta,r.rise??0,r.path.way??'車包'])];
        const [gap,peer]=other.map(([v,z,w])=>[Math.hypot(v-d,z-y),w]).sort((a,b)=>a[0]-b[0])[0];
        checks.push([line.way,s-at,d,peer,gap]);
        if(gap>.001)errors.push([...tag,line.way,'接點',s-at,d,peer,gap]);
      }
      for(let s=line[0][0];s<=line.at(-1)[0];s+=2){
        const k=Math.floor(s/128);
        if(!pieces.has(k))pieces.set(k,[]);
        pieces.get(k).push([line,s]);
      }
    }
    let cuts=0;
    for(const [k,points] of pieces){
      draw(k*128+64);
      const hit=vertices(list);
      for(const [line,s] of points){
        const h=t.style.crossSection(s),r=t.yardRails1221(s,h).find(r=>r.path===line);
        if(!r){errors.push([...tag,line.way,'缺軌心',s]);continue;}
        const near=d=>hit(h.x+h.cs*d,h.y+.002+r.rise,h.z-h.sn*d);
        const a=near(r.delta-.5675),b=near(r.delta+.5675);
        if(a>.09||b>.09)miss.push([line.way,s-at,a,b]);
        cuts++;
      }
    }
    if(miss.length)errors.push([...tag,'軌頂',miss.length,miss.slice(0,5)]);
    runs.push({id,i,game,cuts,checks,stops,miss});
    console.log(...tag,'軌頂切面',cuts,'岔接點',checks.length,'車擋',stops.length,'軌頂缺口',miss.length);
  }
}
if(saves)fs.writeFileSync(saves+'/south.json',JSON.stringify(runs,null,2));
assert.equal(runs.length,8);
// 臺東四股。四端在車包縮放、站心投影後的橫距略異。用站外 100 m 的
// 第一次實測認股，再檢查實際股道延續、匯入的共點及鋼軌網格。
const taitung=[];
for(const id of ['tra-south-link-a','tra-south-link-b','tra-taitung-a','tra-taitung-b']){
  const south=id.startsWith('tra-south-link-'),up=id.endsWith('-a'),sign=up?1:-1;
  const last=data(id).legs.length-1,i=south===up?last:0;
  const {url,plan}=await journey([{dirId:id,first:0,last}],trio(id)[0].v);
  for(const game of [true,false]){
    const p=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
    const t=p.trip(i),at=i?t.length:0;
    assert.equal((i?t.b:t.a).code,'6000');
    const {list,draw}=await p.build(t,{rails:true});
    const tag=[id,i,game?'開車':'列車'],checks=[],miss=[],pieces=new Map();
    draw(at);
    const s0=Math.round((at+sign*100)/2)*2,lines=t.yardRails1221(s0);
    const target=up?(south?[-18.04,-21.94,-25.26,-30.37]:[-21.91,-25.8,-29.04,-35.17]):[36.27,40.17,43.49,49.57];
    const ways=[598401990,598401991,598401955,598401956];
    for(const [j,d] of target.entries()){
      const found=lines.filter(l=>Math.abs(l.delta-d)<.3);
      assert.equal(found.length,1,tag+' 站端'+ways[j]);
      const line=found[0].path;
      assert(line.every(([s],j)=>!j||s>line[j-1][0]));
      const end=up?line.at(-1):line[0];
      const distance=sign*(end[0]-at);
      const min=up?[233,259,541,767]:[187,231,768,539];
      assert(distance>=min[j],tag+' 截斷 '+ways[j]);
      // 臺東線南下 990/991 透過共用短股接 992。另直接驗證短股的三個接點。
      const extra=(!up&&!south&&j===1)?[linesAtFork(t,at)]:[];
      for(const path of [line,...extra]){
        const end=up?path.at(-1):path[0];
        const s=end[0],here=t.yardRails1221(s),own=here.find(v=>v.path===path);
        assert(own,tag+' 線尾沒有可用軌心 '+ways[j]);
        const gap=Math.min(...here.filter(v=>v.path!==path).map(v=>Math.hypot(v.delta-own.delta,v.rise-own.rise)));
        checks.push([ways[j],s-at,own.delta,gap]);
        if(gap>.001)errors.push([...tag,ways[j],'臺東接點',s-at,gap]);
        const a=Math.ceil(Math.min(s,s0)/2)*2,b=Math.floor(Math.max(s,s0)/2)*2;
        for(let u=a;u<=b;u+=2){
          if(u<path[0][0]||u>path.at(-1)[0])continue;
          const k=Math.floor(u/128);
          if(!pieces.has(k))pieces.set(k,[]);
          pieces.get(k).push([path,u]);
        }
      }
    }
    let cuts=0;
    for(const [k,points] of pieces){
      draw(k*128+64);
      const hit=vertices(list);
      for(const [path,s] of points){
        const h=t.style.crossSection(s),r=t.yardRails1221(s,h).find(q=>q.path===path);
        if(!r){miss.push([s-at,'缺軌心']);continue;}
        const near=d=>hit(h.x+h.cs*d,h.y+.002+r.rise,h.z-h.sn*d);
        const a=near(r.delta-.5675),b=near(r.delta+.5675);
        if(a>.09||b>.09)miss.push([s-at,r.delta,a,b]);
        cuts++;
      }
    }
    if(miss.length)errors.push([...tag,'臺東軌頂',miss.length,miss.slice(0,4)]);
    taitung.push({id,i,game,cuts,checks,miss});
    console.log(...tag,'軌頂切面',cuts,'岔接點',checks.length,'軌頂缺口',miss.length);
  }
}
function linesAtFork(t,at){
  const candidates=t.yardRails1221(at-248).filter(r=>r.delta>17&&r.delta<21);
  assert.equal(candidates.length,1);
  return candidates[0].path;
}
assert.equal(taitung.length,8);
if(saves)fs.writeFileSync(saves+'/taitung.json',JSON.stringify(taitung,null,2));
if(errors.length){console.error(JSON.stringify(errors));process.exitCode=1;}
