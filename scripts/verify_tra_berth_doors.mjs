// node --no-warnings scripts/verify_tra_berth_doors.mjs [tra-...] [--part 1/6] [--csv /tmp/doors.csv]
// 與地面月台實際網格交叉比對。車頭與車尾在短月台外時，仍逐一保留、量測車門。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {open,journey,trio,data,slice,measure,dirIds,value} from './check_drive_platforms.mjs';
import {VEHICLES} from '../drive/data/vehicles.js';
import {SHUT} from '../drive/core/stopping.js';
import {CARS} from '../ride/tra/runtime/modules/outside/cars.mjs';
import {cars136} from '../ride/tra/runtime/fleet/c137/sizes.mjs';
import {loadForm,tintOf} from '../ride/tra/runtime/modules/outside/form-data.mjs';
import {berthDoors,wide,table} from '../ride/runtime/modules/drive/own-doors.js';

const local=globalThis.fetch;
globalThis.fetch=async url=>String(url).endsWith('.bin')?new Response(fs.readFileSync(url)):local(url);
const rows=[],bad=[];
let count=0;
for(const id of dirIds.filter(id=>id.startsWith('tra-'))) {
  const last=data(id).legs.length-1;
  for(const choice of trio(id)) {
    // 通用長度壓力測試會取到 R200 貨運編組。客門必須用對應的客車車身和停點。
    const v=choice.v.freight?VEHICLES.find(q=>q.id===choice.v.id):choice.v;
    const kind=choice.v.freight?'借用客車':choice.kind;
    // 最短選項是沒有客門的聖誕雪橇。
    const kit=CARS[v.id]??CARS[v.rideUnit];
    if(v.id==='xmas-sleigh')continue;
    assert(!v.freight);
    assert(kit,v.id);
    const parts=cars136(kit.model,kit.n),tint=kit.form?tintOf(await loadForm(kit.form),kit.tint):kit.tint;
    let length=0;
    const mids=parts.map(p=>{
      if(tint)Object.assign(p,typeof tint==='function'?tint(p):tint);
      length+=p.lengthM;
      return length-p.lengthM/2;
    });
    const {url,plan}=await journey([{dirId:id,first:0,last}],v);
    for(const game of [true,false]) {
      const page=open(game?url:url.replace('&drive=1',''),game?plan:{...plan,train:'all-stations'},{lineEnds:true});
      for(let i=0;i<=last;i++) {
        const t=page.trip(i),ends=await page.build(t);
        for(const [half,st] of [t.a,t.b].entries()) {
          if(SHUT.test(st.name))continue;
          const at=half*t.length,deck=half?t.style.to:t.style.from,way=t.reverse23?-1:1;
          const stop=(half?t.stopB:t.stopA)-at,{cuts,R}=slice(ends[half],t,at);
          const D=measure({t,at,cut:cuts,R,head:stop,way,car:{length:1,cars:[]},door:deck.side});
          const layout=berthDoors(t,parts,mids,null,half),tex=table(parts,layout);
          assert(Number.isFinite(half?t.s90b:t.s90a));
          let active=0;
          count++;
          for(const [j,doors]of layout.entries())for(const [k,d]of doors.entries()) {
            const slot=4*(j*1024+Math.floor((d.own+16)*32));
            assert.equal(tex[slot+2]<0,d.open);
            const x=stop-way*d.at,h=wide(parts[j])/2;
            const on=[-h,0,h].every(dx=>x+dx>=D.from-.01&&x+dx<=D.to+.01);
            const row=[id,i,game?'駕駛':'列車',st.code,st.name,half?'到':'發',v.id,kind,j+1,k+1,
              x.toFixed(3),h.toFixed(3),D.from,D.to,+on,+d.open];
            rows.push(row);
            if(d.open)active++;
            if(d.open!==on)bad.push(row);
          }
          if(!active)bad.push([id,i,half,v.id,st.name,'無門可開']);
        }
      }
    }
  }
}
if(value('--csv'))fs.writeFileSync(value('--csv'),'\ufeff方向,站間,模式,站碼,站名,到發,車種,編組,車廂,門序,門中心m,門半寬,月台後端,月台前端,門框在範圍內,開門\n'+rows.map(r=>r.join(',')).join('\n')+'\n');
console.log(count,'個月台端點',rows.length,'個門位',bad.length,'異常');
if(bad.length){console.log(bad.slice(0,5));process.exitCode=1;}
