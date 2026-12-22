import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export function ignoredRuntimeAssets(rules,files){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rail-assets-gate-'));
 try{
  execFileSync('git',['init','-q',dir]);fs.writeFileSync(path.join(dir,'.gitignore'),rules);
  const r=spawnSync('git',['-c','core.excludesFile=/dev/null','check-ignore','--no-index','-z','--stdin'],{cwd:dir,input:files.join('\0')+'\0',encoding:'utf8'});
  if(![0,1].includes(r.status))throw Error(r.stderr||'無法判讀出貨排除規則');
  return r.stdout.split('\0').filter(Boolean);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
export function verifyRuntimeAssets(){
 const tracked=execFileSync('git',['ls-files','-z','--','rail-3d','landscape-web'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean),importedMjs=new Set();
 // 首頁直接載入的腳本與樣式（根目錄那些）。它們 import 的模組也要出貨，不限 3D／地景資料夾。
 const page=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="(?:\.\/)?([\w./-]+\.(?:js|css))"/g)].map(m=>m[1]);
 const entries=['index.html',...page.filter(f=>f.endsWith('.js'))];
 // 資產目錄也留有原型用的 path.mjs；只要求頁面／模組實際引用的 mjs 出貨。
 for(const file of [...entries,...tracked.filter(f=>/\.(?:m?js)$/.test(f))]){
  const source=fs.readFileSync(path.join(root,file),'utf8');
  for(const match of source.matchAll(/(?:import\s*\(\s*|from\s*)['"](\.{1,2}\/[^'"]+\.mjs)['"]/g))importedMjs.add(path.relative(root,path.resolve(root,path.dirname(file),match[1])));
  if(file===entries.at(-1))page.push(...importedMjs);
 }
 const files=[...new Set([...page,...tracked.filter(f=>/\.(?:js|css|json|gltf|glb|bin|gz|png|jpe?g|webp|ktx2?|wasm)$/.test(f)||importedMjs.has(f))])];
 if(files.length<100||!files.includes('rail-3d.js')||!files.includes('incident-near.mjs')||!files.includes('rail-3d/environment/sun.mjs')||!files.includes('landscape-web/engine/shared/fetch-v.mjs'))throw Error('runtime 資產清單不完整');
 for(const file of files)if(!fs.existsSync(path.join(root,file)))throw Error('runtime 缺檔：'+file);
 const rules=fs.readFileSync(path.join(root,'.assetsignore'),'utf8'),missing=ignoredRuntimeAssets(rules,files);
 if(missing.length)throw Error('runtime 被 .assetsignore 排除：'+missing.join('、'));
 // 反向對照：移除白名單，就必須抓到曾在正式站回 404 的日夜模組。
 const mutant=rules.replace(/^!rail-3d\/environment\/sun\.mjs\r?\n/m,'');
 if(!ignoredRuntimeAssets(mutant,files).includes('rail-3d/environment/sun.mjs'))throw Error('日夜模組排除規則的反向對照失效');
 // 同一族（2026-11-17 v1117a）：新地景 engine 的 .mjs 被 *.mjs 排除，正式站 404、新地景退回舊地景。
 const landscapeMjs=files.filter(f=>f.startsWith('landscape-web/')&&f.endsWith('.mjs'));
 const mutant2=rules.replace(/^!landscape-web\/\*\*\/\*\.mjs\r?\n/m,'');
 if(!ignoredRuntimeAssets(mutant2,files).includes('landscape-web/engine/shared/fetch-v.mjs'))throw Error('新地景模組排除規則的反向對照失效');
 // 同一族（2026-12-23 v1223b）：根目錄的回報模組被 *.mjs 排除，正式站的回報表單一律顯示抓不到定位。
 const mutant3=rules.replace(/^!\/incident-near\.mjs\r?\n/m,'');
 if(!ignoredRuntimeAssets(mutant3,files).includes('incident-near.mjs'))throw Error('回報模組排除規則的反向對照失效');
 console.log(`  ✓ ${files.length} 個頁面與 3D runtime 資產均可出貨（新地景 .mjs ${landscapeMjs.length} 個）；日夜、新地景、回報模組排除反向對照通過`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))verifyRuntimeAssets();
