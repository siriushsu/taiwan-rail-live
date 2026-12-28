#!/usr/bin/env node
// 停在側線上的車：做出列車視角沒有現成車身檔的那幾款（程式畫的機車、電聯車與貨車），一款一個 .bin；並從列車視角的車殼材質產生 skin.mjs。
// 電力機車、柴聯車、EMU500／800／900 直接用列車視角的車身檔，不在這裡。都放在 ride/runtime/modules/parked/。
//   node scripts/build_ride_parked_models.mjs [--raw <資料夾>] [--check] [skin 或車款…]
// 程式畫的車貼圖要在瀏覽器裡畫，--raw 是倒出來的資料夾（一款一個 .json）；沒給就沿用原檔裡那張。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {DRAWN, WAGONS} from './lib/parked-cars.mjs';
import {Mesh} from './lib/parked-mesh.mjs';
import {wagon} from './lib/parked-wagons.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = ROOT + '/ride/runtime/modules/parked/', RIDE = ROOT + '/ride/tra/runtime/', url = f => new URL('file://' + encodeURI(RIDE + f));
const args = process.argv.slice(2), at = args.indexOf('--raw'), RAW = at < 0 ? null : args.splice(at, 2)[1], check = args.includes('--check'), want = args.filter(a => a !== '--check');
globalThis.location ??= {search: ''}; globalThis.window ??= globalThis; globalThis.document ??= {createElement: () => ({getContext: () => new Proxy({}, {get: () => () => {}, set: () => true})})};
const T = await import(url('three.js')); fs.mkdirSync(OUT, {recursive: true}); let bad = 0;
const put = (f, s) => { if (!check) return fs.writeFileSync(OUT + f, s); if (!fs.existsSync(OUT + f) || !Buffer.from(s).equals(fs.readFileSync(OUT + f))) { bad++; console.log('紅 ' + f + ' 跟重產的不一樣'); } };

// ── 材質 ──
const VERTEX = `
uniform float step29;uniform vec4 self29;attribute vec4 spot,face,tint;
#ifdef MAP29
attribute vec2 uv28;varying vec2 uv29;
#endif
varying vec3 face136,where136,at136,pigment136,flag136,look90;varying float shade9;
void main(){
 vec3 at=spot.xyz*step29;float m=mod(spot.w,128.);where136=(modelMatrix*vec4(at,1.)).xyz;face136=normalize(mat3(modelMatrix)*face.xyz);at136=at;look90=transpose(mat3(modelMatrix))*(cameraPosition-where136);
#ifdef MAP29
 uv29=uv28;
#endif
 flag136=vec3(self29.y,mod(m,64.),step(63.5,m));pigment136=tint.rgb;shade9=tint.a;gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
}`;
async function skin() {
  const {createForm} = await import(url('modules/outside/form.mjs')), form = createForm(T, {data: {step: 1, kinds: {x: {lods: []}}}, parts: [{i: 0, cab: true, floor: 1}], uniforms: {}, body: {onBeforeRender() {}}, low: false, lite: false, to: '', run: {}}); let f = form.solid.fragmentShader;
  for (const n of ['REAL9', 'BOTH9']) f = f.replace(new RegExp('#ifdef ' + n + '\\n[\\s\\S]*?#endif\\n', 'g'), ''); // 只有會開門、會進站的車才用到的段落
  const swap = (a, b) => { if (f.split(a).length !== 2) throw Error('列車的車殼材質改了，這一段對不上：' + a.slice(0, 60)); f = f.replace(a, () => b); }, cut = (a, b, c = '') => { const i = f.indexOf(a), j = f.indexOf(b, i); if (i < 0 || j < 0) throw Error('列車的車殼材質改了，找不到：' + (i < 0 ? a : b).slice(0, 60)); f = f.slice(0, i) + c + f.slice(j); };
  cut('uniform mat4 pose[16];', 'varying vec3 face136', `uniform mat4 modelMatrix;uniform vec4 weather,self29,dust29; // self29：舊的程度、這一節的編號、車窗中心高、窗高的一半。dust29：流下來的水泥灰、煤灰的顏色與濃度
#ifdef MAP29
uniform sampler2D map29;varying vec2 uv29;
#endif
#ifdef SIGN29
uniform sampler2D sign29;uniform vec4 board29[2]; // 車號另外畫一張：上半蓋掉貼圖上的號碼燈箱，下半蓋掉車側的號碼
#endif
`);
  cut('fine90,open90[16];', 'varying vec3 look90;', '_x90;\n'); swap('run90,_x90', 'run90');
  cut('uniform highp sampler2D holes90;', '// 車身看到的四周', `// 停著的車裡面沒有人、沒開燈：照視線算碰到的對側車窗、長椅、天花板與地板
vec3 cabin90(vec3 at,vec3 d,float dark){
 vec3 p=vec3(1.36*sign(at.x),at.y,at.z),day=hemiSky90*.13+sunCol90*.03,view=mix(haze90*.72,vec3(.02,.025,.035),dark);
 float best=2.72/max(1e-4,abs(d.x));vec3 q=p+d*best;
 vec3 col=mix(vec3(.62,.61,.58),vec3(.16,.2,.3),step(1.55,q.y)*step(q.y,2.02))*day;
 col=mix(view*(.75+.5*n90(vec2(q.z*.6,q.y*1.3))),col,smoothstep(-.01,.01,box90(vec2(abs(fract(q.z/1.42)-.5)*1.42-.36,q.y-self29.z),vec2(.52,self29.w),.1)));
 if(d.y>0.){float t=(3.15-p.y)/d.y;if(t<best){best=t;col=vec3(.6)*day;}}
 if(d.y<0.){float t=(1.15-p.y)/d.y;if(t<best){best=t;col=vec3(.06)*day;}}
 return col*(1.-.3*smoothstep(0.,6.,best));
}
// 舊：褪色、煤灰、從接縫往下流的鏽。self29.x 是 0 到 1，剛洗過的車接近 0。鏽與灰的地方不反光
float matte29=0.;
vec3 coat29(vec3 hue,vec3 at,vec3 n,int mode){
 float a=self29.x,y=at.y,u=at.z+at.x*.6+self29.y*17.;
 if(dust29.w>0.){float s=n90(vec2(u*5.3,y*.32+3.))*.6+n90(vec2(u*21.,y*.7))*.4,k=dust29.w*(smoothstep(.36,.72,s)*(.35+.65*smoothstep(1.,3.1,y))+.55*smoothstep(.55,.95,n.y));hue=mix(hue,dust29.rgb,clamp(k,0.,.9));matte29=max(matte29,k);}
 if(a<.02)return hue;
 float iron=mode==2||mode==3||mode==15?1.:0.,gray=dot(hue,vec3(.3,.59,.11)),sun=smoothstep(1.2,3.4,y);
 hue=mix(hue,vec3(gray)*vec3(1.1,1.,.9)+.03*a,(.32+.18*sun)*a);
 float soot=n90(vec2(u*.55,y*.8+4.))*.6+n90(vec2(u*2.3,y*.6))*.4;hue*=mix(1.,.62,smoothstep(.42,.85,soot)*(.55+.45*sun)*min(1.,a*1.4));
 float fine=n90(vec2(u*13.,y*12.)),mid=n90(vec2(u*4.1+9.,y*3.6)),grit=n90(vec2(u*47.,y*43.)),sill=1.-smoothstep(1.25,2.,y+mid*.5),lid=smoothstep(3.,3.5,y),lo=.8-.3*sill-.16*lid+.2*(1.-a);
 float chip=smoothstep(lo,lo+.1,fine*.5+mid*.36+grit*.14),edge=smoothstep(lo-.07,lo,fine*.5+mid*.36+grit*.14)-chip;
 float col=n90(vec2(u*15.,floor(u*2.)*3.1)),from=1.7+1.9*n90(vec2(floor(u*15.)*.37,2.)),drip=smoothstep(.66+.16*(1.-a),.92,col)*smoothstep(from,from-.12,y)*smoothstep(from-1.5,from-.15,y);
 float rust=clamp(chip*.95+drip*.6*a,0.,1.)*mix(1.,.55,iron);
 hue=mix(hue,hue*vec3(.72,.62,.5)+vec3(.02,.01,.004),edge*.6); // 鏽斑外圈的水漬
 hue=mix(hue,mix(vec3(.2,.074,.027),vec3(.07,.03,.018),n90(vec2(u*21.,y*17.))),rust*.88);
 hue=mix(hue,vec3(.2,.17,.135),(.08+.2*(1.-smoothstep(.5,1.7,y)))*a);
 matte29=clamp(max(matte29,rust)+a*.72+soot*.2*a,0.,1.);return hue;
}
`);
  cut(' int car=int(flag136.x+.5),mode=int(flag136.y+.5);', 'bool pane=', ` int mode=int(flag136.y+.5);
#ifdef MAP29
 vec4 ink29=texture2D(map29,uv29);
#ifdef SIGN29
 for(int i=0;i<2;i++){vec2 q=(uv29-board29[i].xy)/board29[i].zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)ink29=vec4(texture2D(sign29,vec2(q.x,q.y*.5+.5*float(i))).rgb,1.);}
#endif
 if(mode==17&&ink29.a<.5)mode=6;
#endif
`);
  f = f.replaceAll('pose[car]', 'modelMatrix').replaceAll('y*body9.x', 'y'); swap('bool hull=', 'bool hull=mode==17||mode==18||'); cut(' // 天黑或在地下', ' incident*=mask;');
  swap('vec3 hue9=pow(pigment136,vec3(2.2));', `vec3 hue9=pow(pigment136,vec3(2.2));
#ifdef MAP29
 if(mode==17)hue9=pow(ink29.rgb,vec3(2.2));else if(mode==18)hue9=mix(hue9,pow(ink29.rgb,vec3(2.2)),ink29.a);
#endif
 if(!pane&&mode!=7&&mode!=8)hue9=coat29(hue9,at136,n,mode);`);
  cut('#ifdef COAT9', 'float mask='); cut(' else if(mode==16)', ' else if(mode==9)', ' else if(mode==16)result=pigment*light*.5+incident*.08;\n'); cut(' else if(mode==9)', ' else if(mode==7||mode==8)', ' else if(mode==9)result=vec3(.006)+incident*(.03+.6*rim);\n');
  cut('bool lit=', '\n', 'if(r>1.)discard;bool lit=false;'); swap('clamp(f*(1.+.9*wet90),0.,.85)', 'clamp(f*(1.-matte29)*(1.+.9*wet90),0.,.85)'); swap('+.075*pow(lobe,42.))*facing;', '+.075*pow(lobe,42.))*facing*(1.-matte29);');
  swap(' else if(mode==2||mode==15||mode==11)', ' else if(mode==2||mode==15||mode==11||mode==18)');
  cut('#ifdef GLASS90', ' if(wet90>0.){float k=min(1.,drop90.z)*(hull', ' if(pane&&self29.x>.05)result=mix(result,vec3(.21,.185,.145)*light,self29.x*(.3+.45*n90(at136.zy*vec2(2.3,3.1)+self29.y*5.)));\n if(pane)result*=1.-.6*dark;\n'); // 久沒擦的玻璃蒙一層灰；夜裡車內沒有燈，窗戶不會比車身亮
  for (const w of ['pose', 'berth9', 'body9', 'sign9', 'halt9', 'lamp9', 'open90', 'seats90', 'car=', 'car]', 'holes90']) if (f.includes(w)) throw Error('停放車的材質還留著 ' + w);
  const text = s => '`' + s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';
  put('skin.mjs', `// 由 scripts/build_ride_parked_models.mjs 從列車的車殼材質（ride/tra/runtime/modules/outside/form.mjs）產生，請勿手改。\nexport const vertexShader = ${text(VERTEX)};\nexport const fragmentShader = ${text(f)};\n`);
  console.log('材質', (f.length / 1024).toFixed(1) + 'KB');
}

// ── 程式畫的機車與電聯車 ──
const KEEP = {1: 3, 2: 0, 4: 17, 5: 17, 6: 0, 7: 7, 8: 8, 9: 1, 10: 10, 12: 2, 13: 6};   // 列車視角的表面代號 → 車殼材質的
const srgb = v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
async function drawn(id) {
  const [car, nth] = DRAWN[id], {build136} = await import(url('fleet/c137/parts.mjs')), {cars136, resolve} = await import(url('fleet/c137/sizes.mjs')), {CARS, bogiesOf} = await import(url('modules/outside/cars.mjs')), kit = CARS[car], parts = cars136(resolve(kit.model, 'tra', 4), 4, false);
  for (const p of parts) Object.assign(p, typeof kit.tint === 'function' ? kit.tint(p) : kit.tint || {}, {bare: true}); const c = parts[nth]; c.i = 0; const {geo, rows} = build136([c], false), {position: P, normal: N, color136: K, uv: U, tag136: G} = geo.attributes, mesh = new Mesh();
  for (let i = 0; i < P.count; i++) {
    const mode = Math.round(G.getY(i)), tex = G.getZ(i) > .5, y = P.getY(i); let tint = [K.getX(i), K.getY(i), K.getZ(i)].map(srgb), m = KEEP[mode] ?? (y > 1.24 ? 0 : 2); if (tex) m = 17; else if (mode === 4 || mode === 5) m = 6; if (m === 7 || m === 8) tint = [U.getX(i) * 255, U.getY(i) * 255, 0].map(Math.round);
    mesh.vertex([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], tint, m, tex ? [U.getX(i), U.getY(i)] : [0, 0]);
  }
  mesh.faces = [Array.from(rows[0]), Array.from(rows[1])]; if (Math.max(...mesh.p.map(p => p[1])) > 4.6) mesh.fold(); mesh.smooth([0, 1, 10]); mesh.split(2.4); mesh.shade(.36); const g = bogiesOf(c);
  return {mesh, info: {id, L: +(c.bodyLengthM).toFixed(3), width: +c.width.toFixed(3), glass: [2.4, .4], gear: {z: g.z, R: g.R, axle: g.axle, rail: g.rail, three: !!g.three}}, map: await picture(id)};
}
async function picture(id) {
  if (!RAW) { const s = zlib.gunzipSync(fs.readFileSync(OUT + id + '.bin')), n = s.readUInt32LE(0), h = JSON.parse(s.subarray(4, 4 + n)), [a, l] = h.parts.at(-1); return new Uint8Array(s.subarray(4 + n + a, 4 + n + a + l)); }
  // 貼圖存成亮度與色度兩張，合回一張；透明的地方是玻璃
  const r = JSON.parse(fs.readFileSync(path.join(RAW, id + '.json'))), Y = Buffer.from(r.light, 'base64'), K = Buffer.from(r.chroma, 'base64'), n = r.n, o = Buffer.alloc(n * n * 4), sharp = (await import('sharp')).default;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, l = Y[i * 2], q = ((y >> 1) * (n >> 1) + (x >> 1)) * 2, cb = K[q] - 128, cr = K[q + 1] - 128; for (const [k, v] of [l + 1.402 * cr, l - .344 * cb - .714 * cr, l + 1.772 * cb, Y[i * 2 + 1]].entries()) o[i * 4 + k] = Math.max(0, Math.min(255, v)); }
  return new Uint8Array(await sharp(o, {raw: {width: n, height: n, channels: 4}}).webp({quality: 84, alphaQuality: 80}).toBuffer());
}
function freight(id) { const mesh = new Mesh(), L = wagon(T, mesh, id); mesh.split(3.4); mesh.shade(.3); return {mesh, info: {id, L, width: 2.7, trucks: id === 'ck3' ? [2.05, -2.05] : [L / 2 - 2.05, 2.05 - L / 2]}}; }

const all = want.length ? want : ['skin', ...Object.keys(DRAWN), ...WAGONS];
for (const id of all) {
  if (id === 'skin') { await skin(); continue; }
  const {mesh, info, map} = DRAWN[id] ? await drawn(id) : freight(id), {bytes, faces, count} = mesh.pack({...info, height: +Math.max(...mesh.p.map(p => p[1])).toFixed(2)}, map); put(id + '.bin', bytes); console.log(id.padEnd(9), '長', info.L.toFixed(2), '高', Math.max(...mesh.p.map(p => p[1])).toFixed(2), '面', faces.join('+'), '頂點', count, (bytes.length / 1024).toFixed(0) + 'KB');
}
if (bad) process.exit(1);
