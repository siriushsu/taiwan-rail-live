#!/usr/bin/env node
// node scripts/verify_ride_tra_platform_scene.mjs [tra-yilan-b ...]
// 順著列車的每一公尺斷面，核對月台、鄰股、雨棚、柱子和吊牌。一般與精細用同一套幾何，另測輕量。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {loadCab, loadPlatforms, readYards, readMapYards, readJoints, variants} from './lib/ride-map-yards.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const cab = loadCab(root), scene = loadPlatforms(root, {scene:true});
const routes = {yards1221:readYards(root), yardsMap:readMapYards(root + 'ride/tra/yards-map.js')};
const read = file => fs.readFileSync(root + 'ride/' + file, 'utf8');
const route = JSON.parse(read('tra/routes.js').split(' = ')[1].replace(/;\s*$/, '')).routes;
const pack = read('tra/packs/' + route['tra-west-north-a'].pack + '.js');
const station = read('runtime/modules/station/ride-st6.js');
function part(src, start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a);
  assert(a >= 0 && b > a, '找不到 ' + start);
  return src.slice(a, b);
}
// 保留原車包月台、屋頂範圍和車站模組實際產出的物件尺寸，只有繪圖換成記錄座標。
class Kit {
  static all = [];
  bands = []; boxes = []; pipes = []; beams = []; I = [];
  constructor() { Kit.all.push(this); }
  band(...args) { this.bands.push(args); }
  box(...args) { this.boxes.push(args); }
  pipe(...args) { this.pipes.push(args); }
  beam(...args) { this.beams.push(args); }
  face() {}
  card() {}
  put() { return 0; }
  mesh() { return null; }
}
// 支線與小站另外照實景畫（branch.js），畫布換成空的，其餘照原碼跑。
const blank = new Proxy(() => {}, {get: (_, k) => k === Symbol.toPrimitive ? () => 0 : blank, set: () => true, apply: () => blank});
const w = {Kit, Math, console, window:{}, document:{createElement: () => ({getContext: () => blank})}};
w.T = {CanvasTexture: class { dispose() {} }, MeshLambertMaterial: class {}, DoubleSide: 2, SRGBColorSpace: ''};
vm.createContext(w);
vm.runInContext(read('runtime/modules/station/branch.js'), w);
vm.runInContext([
  part(station, 'function lineOf(t, e)', '// 原本的鋪面每公尺一列'),
  part(pack, 'function aw(n,t)', 'function cA(n,t,'),
  'function canopy(c,e){const _=c.length-1,f=c[_].s-c[0].s,r=e.s,A=false,p=e.spec.stationType==="halt";let ',
  part(pack, 'B=Math.ceil(1.94*_/f)', ',L=A?-3.08:'),
  ';return [C[0],C.at(-1)].map(r=>Math.fround(r.s/3)*3)}',
  part(station, 'const mix = ', 'const hash = '),
  part(station, 'function around(t,', '// ───────────────────────── 收起'),
  part(station, 'const nearest = ', '// 對側股道出了月台'),
  part(station, 'function islandEdge(', 'function overTra(job)'),
  `function underground(t,e,c,LOW) {
    const spec=e.spec,d=e.d,line={at:s=>({s})},pave={geometry:c};
    const widths=rows=>rows.map(r=>[Math.fround(r.s/3)*3,r.width]);`,
  part(station, 'const W = widths(pave.geometry, d), step = LOW ? 8', 'const [s0, s1] = [rows[0].s'),
  'return {near:[rows,r=>[d],r=>[r.edge??r.wall]],far:[rows,r=>[r.opp-1.78],r=>[r.back]]}}',
  `function measure(t,e,c,LOW) {
    const W=c.map(r=>[Math.fround(r.s/3)*3,r.width]), line=lineOf(t,e);
    const job={t,e,line,undo:[],add(){}},spec=e.spec,d=e.d,h=e.h,frames={},pave={},slab=null,solid=()=>()=>true,RANK=[],names={material:{map:true}};
    const dice=()=>()=>.5,halt=S=>{Kit.all.length=0;const m=window.RideBranch.build(job,S,{...halt.o,T,Kit,rgb,LOW,FINE:!LOW,dice,nearest,lambert(){},plain(){},basic(){},deckMap(){}});return m&&{...m,kits:Kit.all.slice()};};
    const branch=(job,o)=>{const S=window.RideBranch.site(spec);if(!S)return null;if(S.keep)return 'keep';halt.o=o;return halt(S);};
    const pu={getY:()=>0},rgb=()=>0,LIT=[],roof=canopy(c,e);`,
  part(station, 'const rows = job.rows = W.filter', '// 屋頂底面'),
  part(station, '// 月台後側：島式', '// 販賣機與回收桶'),
  'return {island,across:across&&!mine,X,floor,kit,deck,own}}'
].join('\n'), w);

const ids = process.argv.length > 2 ? process.argv.slice(2) : cab.ids;
for (const id of ids) assert(cab.ids.includes(id), '沒有台鐵路線 ' + id);
const jobs = ids.flatMap(line => cab.lines.get(line).stations.slice(1).map((_, i) => ({line, i})));
const other = variants(cab, readJoints(root)).filter(v => ids.includes(v.line));
let stops = 0, sections = 0, islands = 0, across = 0, rods = 0, feet = 0, posts = 0, buffers = 0, bad = 0, halts = 0, faced = 0, parts = 0; const missing = [];
// 每隔 3 或 6 公尺生成的帶狀鋪面，在中間位置要逐公尺內插。
function span([rows,a,b],s) {
  let l=0, u=rows.length-1;
  while (u-l>1) { const m=(l+u)>>1; if (rows[m].s<s) l=m; else u=m; }
  const q=rows[l],r=rows[u],x=(s-q.s)/(r.s-q.s),at=f=>f(q)[0]*(1-x)+f(r)[0]*x;
  return [at(a),at(b)];
}
for (const {line,i,ends} of [...jobs,...other]) {
  const {trip:t,stops:table} = scene(line,i,routes,ends);
  const offset = table.leg(line,i);
  for (const e of [t.style.from,t.style.to]) {
    const c=w.aw(t,e), to=e===t.style.to, under=t.kind(e.s)===2;
    const fail=(s,kind)=>{ if (++bad<=(+process.env.MAX||10)) console.error(line,i,e.spec.name,s.toFixed(2),kind); };
    assert(c.length>=6, t.scene23+' 月台消失');
    stops++;
    if (to && ['1194','4272','7120'].includes(t.b.code)) {
      buffers++;
      if (!(t.terminalEnd1221>=Math.max(c.at(-1).s,t.length+offset.b)+7.99 && t.terminalEnd1221%2===0)) fail(e.s,'終點車擋在車頭或月台內');
    } else if (!to && ['1194','4272'].includes(t.a.code)) {
      buffers++;
      if (!(t.terminalStart1221<=Math.min(c[0].s,offset.a-table.len(line))-7.99 && t.terminalStart1221%2===0)) fail(e.s,'起點車擋在車尾或月台內');
    }
    // 與 around / overTra 相同，地下只取同層的鄰股。
    const tracks=c.map(r=>[...t.style.neighbors(r.s,r).filter(v=>Math.abs(v.y-r.y)<(under?1.6:4.5)).map(v=>v.delta),...(t.yardSpans1221?.(r.s,r)??[])].map(x=>x*e.side));
    for (const low of [false,true]) {
      const m=under?w.underground(t,e,c,low):w.measure(t,e,c,low), edge=m.island&&m.floor.bands[0];
      if (edge) islands++;
      let prev;
      for (const [j,r] of c.entries()) {
        sections++;
        if (under) {
          const back=span(m.near,r.s)[1], [a,b]=span(m.far,r.s);
          if (tracks[j].some(v=>v>1.2 && v-back<1.58 || Math.max(v-a,b-v)<1.58)) fail(r.s,'地下月台侵入同層鄰軌');
          continue;
        }
        const back=edge?span(edge,r.s)[1]:r.wall;
        if (!(back>=r.wall-.005 && back<=r.wall+1.36)) fail(r.s,'島式月台背面脫離原鋪面');
        if (Math.abs(prev-back)>.25) fail(r.s,'月台外緣突變');
        prev=back;
        for (const v of tracks[j]) if (v>1.2 && v-back<1.7) fail(r.s,'月台侵入鄰軌');
        if (m.across && r.s>=m.X[0].s && r.s<=m.X.at(-1).s) {
          const a=span(m.floor.bands.at(-2),r.s)[0], b=span(m.floor.bands.at(-1),r.s)[1];
          if (a-b<2 || tracks[j].some(v=>Math.max(v-a,b-v)<1.58)) fail(r.s,'對側月台過窄或穿軌');
        }
      }
      if (m.own?.kits) {
        halts++; const S=w.window.RideBranch.site(e.spec); if (m.own.opp) faced++; else if (S.L||S.both) fail(e.s,'對面月台沒畫出來');
        for (const r of m.own.miss) if (!low) missing.push(`${line} ${e.spec.name} ${r}`);
        // 照實景畫的東西都不准伸進任何一股軌道的車輛範圍
        const near=(s,J0,J1,K0,K1,what)=>{ parts++; if (K1<.15||K0>4.25) return; const r=t.style.crossSection(s), rails=[0,...[...t.style.neighbors(s,r).filter(v=>Math.abs(v.y-r.y)<3).map(v=>v.delta),...(t.yardSpans1221?.(s,r)??[])].map(x=>x*e.side)]; if (rails.some(v=>Math.max(v-J1,J0-v)<1.58)) fail(s,what+' 伸進軌道 '+J0.toFixed(2)); };
        const at=(f,r)=>typeof f==='function'?f(r):f;
        for (const k of m.own.kits) {
          for (const [s,J,K,[l,h,b]] of k.boxes) for (const x of [s-l/2,s+l/2]) near(x,J-b/2,J+b/2,K-h/2,K+h/2,'方塊');
          for (const [s,pts] of k.pipes) for (const [x,J,K,R] of pts) near(s-x,J-R,J+R,K-R,K+R,'圓管');
          for (const [rows,a,b] of k.bands) for (const r of rows) { const A=at(a,r),B=at(b,r); if (A&&B) near(r.s,Math.min(A[0],B[0]),Math.max(A[0],B[0]),Math.min(A[1],B[1]),Math.max(A[1],B[1]),'帶狀面'); }
        }
      }
      if (!m.across || !m.deck.bands.length) continue;
      across++;
      const roof=m.deck.bands[0];
      for (const [s,J,K,[l,h,width],color] of m.kit.boxes) {
        if (J>=0) continue;
        const rod=color===0x50585b, foot=color===0x6a767c, post=color===0xaeb7ba;
        if (!(rod||foot||post)) continue;
        if (rod) rods++; else if (foot) feet++; else posts++;
        for (const x of [s-l/2,s+l/2]) {
          const clear=(rows,[a,b])=>x>=rows[0].s && x<=rows.at(-1).s && J-width/2>=b && J+width/2<=a;
          if ((rod||post) && !clear(roof[0],span(roof,x))) fail(s,'站牌或支柱懸在雨棚外');
          if ((foot||post) && !clear(m.X,[span(m.floor.bands.at(-2),x)[0],span(m.floor.bands.at(-1),x)[1]])) fail(s,'椅腳或支柱超出月台');
        }
      }
    }
  }
}
if (missing.length) console.log('清單上有、這一股旁邊放不下的月台：\n  '+missing.join('\n  '));
console.log(`台鐵 ${ids.length} 方向，${jobs.length} 站間、${other.length} 種接續，${stops} 座起訖月台、${sections} 個斷面、${islands} 組島式外緣、${across} 組對面雨棚、${posts} 根柱、${rods} 根吊桿、${feet} 個椅腳、${buffers} 個車擋、${halts} 座照實景畫的支線小站（${faced} 座有對面月台、${parts} 個零件），異常 ${bad} 處`);
assert(stops && sections && (ids.length<cab.ids.length || (buffers && rods && feet && posts && islands && across)),'檢查未執行');
if (bad) process.exitCode=1;
