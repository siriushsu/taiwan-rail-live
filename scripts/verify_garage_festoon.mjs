// 聖誕燈光列車（xmas-emu3000）的燈串與車模約定。不開瀏覽器。
// 1. 亮度公式：rail-3d/garage-festoon.js 對 rail-3d/garage-festoon-vectors.json（對照值由 Python 照規格另寫一遍產生，App 移植時對同一份）。
// 2. 車模：三節的底車頂點與 EMU3000 逐位元組相同、底車材質順序不動（車門、車燈照舊）；長寬不超出底車、最高 4.5（電車線在 4.73）；
//    燈串材質名是 festoon0–3（每節四路都有）與 festoon＋大寫字母（恆亮，可有可無：出貨版只有頭車車長的號誌燈）。
// 3. 接線：用正式的 loadGarageModel／createConsist／lightFestoon——燈串材質帶標記與自己的發光色、灰階（沒入庫）材質不帶；
//    編組三節、車長與 EMU3000 相同；釘住時鐘後 emissiveIntensity 就是對照值；沒入庫不亮；其他車款沒有燈串。
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dir=path.join(root,'rail-3d/assets/garage-blender-v1');
const realFetch=globalThis.fetch;
globalThis.fetch=async(url,opts)=>{const u=new URL(String(url));if(u.protocol!=='file:')return realFetch(url,opts);
 try{return new Response(fs.readFileSync(fileURLToPath(u)));}catch{return new Response('missing',{status:404});}};
const load=f=>import(pathToFileURL(path.join(root,'rail-3d',f)).href);
const F=await load('garage-festoon.js'),{loadGarageModel,createConsist}=await load('garage-model.js');
const failures=[],fail=m=>failures.push(m),near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;

// 1. 公式
const ref=JSON.parse(fs.readFileSync(path.join(root,'rail-3d/garage-festoon-vectors.json')));
let vectors=0,moving=0;
for(const v of ref.vectors){const got=F.festoonLevels(v.t,v.period);vectors++;
 if(got.length!==5||!got.every((x,i)=>near(x,v.levels[i])))fail(`亮度 t=${v.t} ${v.period}：${got.map(x=>x.toFixed(6))} ≠ ${v.levels}`);
 if(new Set(v.levels.slice(0,4).map(x=>x.toFixed(4))).size>1)moving++;}
for(const v of ref.still){const got=F.festoonLevels(v.t,v.period,true);vectors++;if(!got.every((x,i)=>near(x,v.levels[i])))fail(`減少動態 ${v.period}：${got} ≠ ${v.levels}`);}
if(vectors<40||moving<20)fail(`對照值太少：${vectors} 筆、四路不同亮的 ${moving} 筆`);
for(const [name,want] of [['festoon0',0],['festoon3',3],['festoonS',4],['festoonW',4],['lamp',-1],['festoon',-1],['festoon12',-1],['xmasred',-1]])
 if(F.festoonChannel(name)!==want)fail(`材質名 ${name} 應是第 ${want} 路，得到 ${F.festoonChannel(name)}`);

// 2. 車模
const read=id=>{const meta=JSON.parse(fs.readFileSync(path.join(dir,id+'.json'))),raw=gunzipSync(fs.readFileSync(path.join(dir,id+'.bin.gz')));return{meta,raw};};
const TOP=4.5;let bulbs=0;
for(const [id,baseId] of [['xmas-emu3000','emu3000'],['xmas-emu3000-mid','emu3000-mid'],['xmas-emu3000-tail','emu3000']]){
 const {meta,raw}=read(id),base=read(baseId),n=base.meta.mesh.vertexCount*24,bg=base.meta.mesh.drawGroups,g=meta.mesh.drawGroups;
 if(createHash('sha256').update(raw.subarray(0,n)).digest('hex')!==base.meta.mesh.sha256)fail(id+' 的底車頂點跟 '+baseId+' 不同');
 if(JSON.stringify(g.slice(0,bg.length))!==JSON.stringify(bg))fail(id+' 的底車材質順序或範圍變了');
 if(JSON.stringify(meta.doors)!==JSON.stringify(base.meta.doors)||JSON.stringify(meta.pantograph)!==JSON.stringify(base.meta.pantograph))fail(id+' 的車門／集電弓資料跟底車不同');
 const b=meta.bounds,bb=base.meta.bounds;
 for(const k of [0,1])if(!near(b.min[k],bb.min[k],1e-5)||!near(b.max[k],bb.max[k],1e-5))fail(`${id} 的${k?'寬':'長'}超出底車：${b.min[k]}..${b.max[k]} / ${bb.min[k]}..${bb.max[k]}`);
 if(!near(b.min[2],bb.min[2],1e-5)||b.max[2]>TOP+1e-6||b.max[2]<bb.max[2])fail(`${id} 的高度 ${b.min[2]}..${b.max[2]}（上限 ${TOP}）`);
 const added=g.slice(bg.length),channels=new Set();
 for(const x of added){const c=F.festoonChannel(x.name);
  if(x.name.startsWith('festoon')!==(c>=0)||(c>=0)!==(x.lightingRole==='festoon'))fail(`${id} 的 ${x.name} 名稱與 lightingRole 不一致`);
  if(c>=0){channels.add(c);if(c<4)bulbs+=x.count/3;}else if(!x.name.startsWith('xmas'))fail(`${id} 多出不認得的材質 ${x.name}`);}
 for(const c of [0,1,2,3])if(!channels.has(c))fail(`${id} 少了第 ${c} 路燈`);
}

// 3. 接線
const primary=await loadGarageModel('xmas-emu3000'),meta=read('xmas-emu3000').meta;
const lit=primary.materials.filter(m=>m.userData.festoon!==undefined),want=meta.mesh.drawGroups.filter(g=>g.name.startsWith('festoon'));
if(lit.length!==want.length||!lit.length)fail(`頭車燈串材質 ${lit.length} 份，車模有 ${want.length} 組`);
for(const m of lit){const g=want.find(x=>x.name===m.name);if(!g||!m.emissive.toArray().every((v,i)=>near(v,g.color[i],1e-6))||m.emissiveIntensity!==0)fail('燈串發光色不是燈泡自己的顏色：'+m.name);}
if(primary.lockedMaterials.some(m=>m.userData.festoon!==undefined||m.emissive?.getHex()))fail('沒入庫的灰階材質不該帶燈串');
const consist=await createConsist('xmas-emu3000',primary),plainHead=await loadGarageModel('emu3000'),plain=await createConsist('emu3000',plainHead);
if(consist.cars.map(c=>c.id).join()!=='xmas-emu3000,xmas-emu3000-mid,xmas-emu3000-tail'||!consist.cars[2].flip)fail('編組應是頭車、中間車、掉頭的尾車：'+consist.cars.map(c=>c.id));
if(!near(consist.length,plain.length,1e-6)||consist.cars.some((c,i)=>!near(c.length,plain.cars[i].length,1e-6)||!near(c.car.scale.x,plain.cars[i].car.scale.x,1e-9)||!near(c.offset,plain.cars[i].offset,1e-6)))fail('車長、比例或每節位置跟 EMU3000 不同');
const bodies=consist.cars.map(c=>c.body);
F.setFestoonClock(()=>7.77);consist.update(true);
if(!F.lightFestoon(bodies,'night'))fail('入庫的車沒有找到燈串');
const expect=ref.vectors.find(v=>v.t===7.77&&v.period==='night').levels;let seen=0;
for(const body of bodies)for(const m of body.material){const c=m.userData.festoon;if(c===undefined)continue;seen++;if(!near(m.emissiveIntensity,expect[c]))fail(`${m.name} 亮度 ${m.emissiveIntensity} ≠ ${expect[c]}`);}
if(seen<12)fail('三節車上找到的燈串材質只有 '+seen+' 份（每節四路跑馬燈，至少 12 份）');
F.lightFestoon(bodies,'night',false);if(bodies.some(b=>b.material.some(m=>m.userData.festoon!==undefined&&m.emissiveIntensity!==0)))fail('關燈後燈串還亮著');
consist.update(false);if(F.lightFestoon(bodies,'night'))fail('沒入庫的車不該有燈串');
plain.update(true);if(F.lightFestoon(plain.cars.map(c=>c.body),'night'))fail('EMU3000 原版不該有燈串');
F.setFestoonClock(null);
consist.dispose();plain.dispose();primary.dispose();plainHead.dispose();
if(failures.length){console.error(failures.join('\n'));process.exit(1);}
console.log(`PASS 燈串亮度 ${vectors} 筆對照值（${moving} 筆四路不同亮）、三節車模底車與 EMU3000 相同且不超出長寬與限高（跑馬燈燈泡三角形 ${bulbs}）、燈串材質 ${seen} 份照時鐘亮、沒入庫與原版不亮。`);
