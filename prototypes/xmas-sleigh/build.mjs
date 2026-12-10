// 聖誕老人雪橇的地圖網格。
// 正式：node prototypes/xmas-sleigh/build.mjs
//   照 SLEIGH_VARIANT 那一款寫 rail-3d/assets/blender-map-v1/xmas-sleigh-*.bin，並把網格登記進同目錄 manifest.json 的 meshes
//   （不進 models：models 每一款都要有車庫模型，scripts/verify_garage_facing.mjs 會逐款載入）。
//   編組（哪幾節、每節長度、腳的換格）寫在 rail-3d/integration/formations.js 的 XMAS_SLEIGH；換款後照這支印出來的那行改，
//   scripts/verify_xmas_sleigh.mjs 會比對兩邊對不對得上。
// 比較：node prototypes/xmas-sleigh/build.mjs --compare  → prototypes/xmas-sleigh/out/<款>/（三款小樣，不進版控）
import {buildVariant,VARIANTS,LEG_FRAMES} from './sleigh-model.mjs';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// 上地圖的款式（a／b／c，見 sleigh-model.mjs 的 VARIANTS）。換款只改這裡，再照印出來的 XMAS_SLEIGH 改 formations.js。
export const SLEIGH_VARIANT = 'c';

const HERE = path.dirname(fileURLToPath(import.meta.url)),ROOT = path.resolve(HERE,'../..');
const GAP = .16;   // integration/formations.js assembleFormation 的車間距（頭尾車各扣一邊、中間車兩邊）
const compare = process.argv.includes('--compare');
const sha = buf => createHash('sha256').update(buf).digest('hex');
const lengthOf = (L,i,n) => +(L + (i === 0 || i === n - 1 ? GAP : 2 * GAP) - (n === 1 ? GAP : 0)).toFixed(4);

if (compare) {
 const OUT = path.join(HERE,'out'),fragment = {meshes:{},formations:{}};
 for (const id of Object.keys(VARIANTS)) {
  const built = buildVariant(id,{lantern:true}),dir = path.join(OUT,id);mkdirSync(dir,{recursive:true});
  for (const p of built) {const file = `xmas-sleigh-${id}-${p.part}.bin`,buf = Buffer.from(p.data.buffer);writeFileSync(path.join(dir,file),buf);
   fragment.meshes[`xmas-sleigh-${id}-${p.part}`] = {file:`${id}/${file}`,sha256:sha(buf),byteLength:buf.length,vertexCount:p.data.length / 10,min:p.min,max:p.max};}
  const cars = VARIANTS[id].cars.map(c => built.find(b => b.part === c));
  fragment.formations[id] = {lengths:cars.map((p,i) => lengthOf(p.max[0] - p.min[0],i,cars.length)),tris:cars.reduce((a,p) => a + p.tris,0) + (cars.some(p => p.part === 'team') ? built.find(b => b.part === 'legs-0').tris * cars.filter(p => p.part === 'team').length : 0)};
  console.log(id,JSON.stringify(fragment.formations[id]));
 }
 writeFileSync(path.join(OUT,'fragment.json'),JSON.stringify(fragment,null,1));
 process.exit(0);
}

const DIR = path.join(ROOT,'rail-3d/assets/blender-map-v1'),built = buildVariant(SLEIGH_VARIANT,{lantern:true}),meshes = {};
for (const p of built) {
 const id = 'xmas-sleigh-' + p.part,file = id + '.bin',buf = Buffer.from(p.data.buffer,p.data.byteOffset,p.data.byteLength);
 writeFileSync(path.join(DIR,file),buf);
 meshes[id] = {file,sha256:sha(buf),byteLength:buf.length,vertexCount:p.data.length / 10,min:[...p.min],max:[...p.max],
  source:{generator:'prototypes/xmas-sleigh/build.mjs',variant:SLEIGH_VARIANT},appearance:'procedural-xmas-sleigh'};
 console.log(id,'三角形',p.tris,'位元組',buf.length);
}
// manifest.json 是 Python json.dump(indent=2, ensure_ascii=False) 寫的（0.0 這種浮點），照同一個寫法回寫才不會整檔換格式。
const MERGE = `
import json,sys
p=sys.argv[1];m=json.load(open(p,encoding='utf-8'));new=json.loads(sys.stdin.read())
for k in [k for k in m['meshes'] if k.startswith('xmas-sleigh-')]: del m['meshes'][k]
m['meshes'].update(new)
open(p,'w',encoding='utf-8').write(json.dumps(m,indent=2,ensure_ascii=False)+'\\n')`;
execFileSync('python3',['-c',MERGE,path.join(DIR,'manifest.json')],{input:JSON.stringify(meshes)});
const cars = VARIANTS[SLEIGH_VARIANT].cars,parts = cars.map(c => built.find(b => b.part === c));
const lengths = parts.map((p,i) => lengthOf(p.max[0] - p.min[0],i,parts.length));
const tris = parts.reduce((a,p) => a + p.tris,0) + built.find(b => b.part === 'legs-0').tris * cars.filter(c => c === 'team').length;
console.log(`款式 ${SLEIGH_VARIANT}：${cars.join('＋')}，每列畫 ${tris} 個三角形（身體＋一格腳），腳 ${LEG_FRAMES} 格＋站立`);
console.log('formations.js 的 XMAS_SLEIGH 要是：');
console.log(JSON.stringify({parts:cars.map(c => 'xmas-sleigh-' + c),lengths,widthM:parts[0].widthM,legFrames:LEG_FRAMES}));
