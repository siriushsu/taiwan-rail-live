// 本車的車門。車身原本是整片關著的，開門全在著色器裡做：門扇往旁邊推，門洞露出車廂。
// 外觀的門距跟月台門差幾十公分到一公尺多，月台鏡頭開著的時候把門與窗沿車長挪過去；車廂裡的椅子和乘客跟著同一張表挪。
// 關著門又沒有挪的時候，用的是車身原本那份材質。
// 月台鏡頭與車外視角（outside.js）都用這裡開門：改過的材質一輛車只做一份，門位表一站一張，誰在畫就換成誰的。
import { layout } from '../../../tra/runtime/fleet/c137/sizes.mjs';
import { openings } from '../../../tra/runtime/fleet/c137/fleet.mjs';
import { hangDoors } from '../../../tra/runtime/modules/outside/form-doors.mjs';

const N = 16, STEP = 32, W = N * 2 * STEP, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const wide = p => p.form ? p.form.dw : p.ext ? openings(p).dw : p.doors;
/** 每扇門在車廂裡的位置（z，由小到大）。柴聯車每組的尾車做好後又轉了半圈 */
export const doorsOf = p => p.form ? p.form.empty ? [] : [...p.form.doors].sort((a, b) => a - b) : (p.ext ? openings(p) : layout(p)).doors.map(z => z * (p.ext && p.diesel && p.i % 3 === 2 && !p.last ? -1 : 1)).sort((a, b) => a - b);

/** 這一站的月台門離停妥的車頭幾公尺；沒有月台門的路線回 null */
export function gatesOf(trip, half = 1) {
  const halt = window.stop90, k = trip.i + half, fixed = halt?.at?.(trip.id, k) ?? 0;
  // 月台門固定在原來的站心。借車停車點改變後，從新車頭量到同一扇月台門。
  const head = halt?.head?.(trip.id, k) ?? fixed;
  const at = window.rideDoors?.centers?.(0, 1);
  if (at) return at.map(x => head - fixed - x).sort((a, b) => a - b);
  const d = { s: half }; window.regionalStation78?.(trip, d);
  return d.gap78 ? d.gap78.map(x => head - x).sort((a, b) => a - b) : null;
}

// 使用原本的門扇配對上限，再檢查左右門框都落在可上客區。台鐵也有客車長於短月台。
// 即使未載入月台門資料，鋪面外的門也要保持關閉。
export function berthDoors(trip, parts, mids, gates, half = 1) {
  const plan = planDoors(parts, mids, gates), halt = window.stop90;
  if (trip.id?.startsWith('tra-')) {
    // 依停妥車頭及該站間的月台位置計算，包含反向推進、換線和跟車月台位移。
    // 保留整列外觀。沒有鋪面的門不開，也不能安排乘客從該處上下車。
    const deck = half ? trip.style.to : trip.style.from;
    const stop = (half ? trip.s90b : trip.s90a) ?? trip.clock(half ? trip.duration : 0).s;
    const way = trip.reverse23 ? -1 : 1;
    const center = deck.s ?? (half ? trip.length : 0);
    for (const [i, doors] of plan.entries()) for (const d of doors) {
      const at = stop - way * d.at - center, edge = wide(parts[i]) / 2 + .2;
      if (at - edge < -deck.back || at + edge > deck.front) d.open = false;
    }
    return plan;
  }
  if (!halt?.guest) return plan;
  const k = trip.i + half, head = halt.head(trip.id, k);
  const [back, front] = halt.platform(trip.id, k);
  for (const [i, doors] of plan.entries()) {
    const radius = wide(parts[i]) / 2 + .2;
    for (const d of doors) {
      const stationM = head - d.at;
      if (stationM - radius < back || stationM + radius > front) d.open = false;
    }
  }
  return plan;
}

// 依序配對：門和月台門數目不同時，挑加起來挪最少的一組，配不到的門就不開
function pair(own, gates) {
  if (own.length > gates.length) { const back = pair(gates, own); return own.map((_, i) => { const j = back.indexOf(i); return j < 0 ? null : j; }); }
  let best = null, cost = 1e9; const pick = (i, from, sum, list) => { if (sum >= cost) return; if (i === own.length) { best = list; cost = sum; return; } for (let j = from; j <= gates.length - own.length + i; j++) pick(i + 1, j + 1, sum + Math.abs(own[i] - gates[j]), [...list, j]); };
  pick(0, 0, 0, []); return best;
}
/** 每節車廂的每扇門：own 原本在哪裡、z 挪到哪裡、at 離車頭幾公尺、off 跟月台門還差多少、open 開不開（別條線的車開過來，對不到月台門或要挪太遠的就關著） */
export function planDoors(parts, mids, gates) {
  return parts.map((p, i) => {
    const f = p.flip ? -1 : 1, half = wide(p) / 2, L = p.bodyLengthM / 2, lo = -L + half + .08, hi = L - (p.nose || 0) - half - .08;
    const own = doorsOf(p), mine = gates?.filter(x => Math.abs(x - mids[i]) < p.lengthM / 2).map(x => (mids[i] - x) * f).sort((a, b) => a - b), to = gates && pair(own, mine);
    return own.map((z, k) => { const g = !gates ? z : to[k] == null ? null : mine[to[k]], slot = g == null ? z : gates ? clamp(g, lo, hi) : z; const off = g == null ? null : Math.abs(slot - g); return { own: z, z: slot, at: mids[i] - f * slot, off, open: g != null && !(off > .25) && Math.abs(slot - z) < 3 }; });
  });
}
// 門附近整塊平移，門與門之間均勻伸縮，車頭不動。一格四個數：往哪裡挪、挪完的位置退回去多少、離門邊多遠（負的在門洞裡）
export function table(parts, plan) {
  const a = new Float32Array(W * N * 4);
  for (const [i, p] of parts.entries()) {
    const L = p.bodyLengthM / 2, half = wide(p) / 2, h = half + .06, live = plan[i].filter(d => d.open), knots = [[-L, -L], ...live.flatMap(d => [[d.own - h, d.z - h], [d.own + h, d.z + h]]), [L - (p.nose || 0), L - (p.nose || 0)]];
    const read = (x, from, to) => { if (x <= knots[0][from] || x >= knots.at(-1)[from]) return 0; const k = knots.findIndex(q => q[from] >= x), A = knots[k - 1], B = knots[k]; return A[to] + (B[to] - A[to]) * (x - A[from]) / Math.max(1e-4, B[from] - A[from]) - x; };
    for (let x = 0; x < W; x++) { const z = (x + .5) / STEP - N, o = (i * W + x) * 4; a[o] = read(z, 0, 1); a[o + 1] = read(z, 1, 0); a[o + 2] = Math.min(9, ...live.map(d => Math.abs(z - d.own) - half)); }
  }
  return a;
}
export const READ = `uniform highp sampler2D slide137;uniform float move137,open137,side137[16];
vec4 slide9(float z,int i){float x=clamp((z+${N}.)*${STEP}.-.5,0.,${W - 2}.),k=floor(x);return mix(texelFetch(slide137,ivec2(int(k),i),0),texelFetch(slide137,ivec2(int(k)+1,i),0),x-k);}
`;
// 門扇：開到哪裡就把貼圖推到哪裡，空出來的那一段是門洞
const LEAF = `uniform float one137,wide137;uniform vec3 hole137;
vec2 leaf137(vec2 at,vec4 way,out float room,out float slid){
 room=0.;slid=0.;vec2 u=(at*1024.-vec2(466.,222.))/vec2(232.,360.);
 if(open137<.002||int(flag136.y+.5)!=4||u.x<0.||u.x>1.||u.y<0.||u.y>1.||way.z>.05||at136.x*side137[int(flag136.x+.5)]<=0.)return at;
 float x=u.x;
 if(one137>.5){x-=open137*.97;if(x<0.){room=1.;return at;}}
 else{float v=x*2.-1.,gap=open137*.94;if(abs(v)<gap){room=1.;return at;}x=.5+.5*(v-sign(v)*gap);}
 slid=(u.x-x)*wide137*sign(at136.x);
 return vec2((466.+232.*x)/1024.,at.y);
}
`;
// 沒有立體車廂的時候（遠的車廂、省電畫質），門洞裡用畫的：地板、天花板與燈、對面的牆、椅子和門
export const ROOM = `uniform float half137;uniform mat4 projectionMatrix;
vec3 inside137(vec3 p,vec3 d,float s,float F,float dark,int i,out float deep){
#ifdef KIT137
 vec3 wall=wall90,sill=sill90,cloth=cloth90,ground=floor90,lid=ceil90;
#else
 vec3 wall=vec3(.80,.80,.78),sill=wall,cloth=vec3(.10,.10,.11),ground=vec3(.05,.052,.058),lid=vec3(.82);
#endif
 float C=F+2.12,tw=(-s*half137-p.x)/(abs(d.x)<1e-4?-s*1e-4:d.x),ty=d.y<0.?(F-p.y)/min(d.y,-1e-4):(C-p.y)/max(d.y,1e-4),t=min(tw,ty),tb=tw*(abs(p.x)+half137-.46)/(abs(p.x)+half137);
 vec3 h=p+d*t,b=p+d*tb,c;vec3 view=mix(haze90*.72,vec3(.02,.025,.035),dark);
 if(tb<t&&slide9(b.z,i).z>.17&&b.y<F+.45&&b.y>F){c=b.y>F+.36?cloth:cloth*.35;t=tb;}
 else if(t==tw){float y=h.y-F,g=slide9(h.z,i).z;bool door=g<0.;
  c=door?mix(wall,vec3(.45),.5)*(g>-.03?.4:1.):y<.98?cloth*.8:wall;if(!door&&y<.4)c=sill*.5;
  if(door?(g<-.14&&y>.82&&y<1.66):(g>.2&&y>1.&&y<1.78))c=view;}
 else if(d.y<0.)c=ground*(abs(h.x)>half137-.46?.5:1.);
 else c=lid+vec3(1.4)*smoothstep(.13,.10,abs(abs(h.x)-.5));
 deep=min(t,2.3/max(.02,abs(d.x)));
 return c*(hemiSky90*.13+sunCol90*.03+vec3(1.,.965,.9)*mix(.2,.6,dark))*exp(-t*.06);
}
`;

const dressed = new WeakMap(); // 本車外觀 → 改過的材質
/** half：0 是出發站、1 是到達站；end 是那一站的月台 */
export function createDoors({ T, own, trip, half = 1, end = half ? trip.style.to : trip.style.from, gates = gatesOf(trip, half) }) {
  const off = why => ({ ok: false, why, list: [], set() {}, align() {}, dispose() {} });
  const lod = own?.train?.cars[0]?.object.parent?.children.find(o => o.isLOD), body = lod?.children[0], glass = own?.root.getObjectByName('車窗玻璃'), { parts, mids } = own || {};
  if (!body?.material.uniforms) return off('沒有本車外觀');
  const plan = berthDoors(trip, parts, mids, gates, half), list = plan.flatMap((c, i) => c.filter(d => d.open).map(d => ({ at: d.at, car: i, wide: wide(parts[i]), off: d.off, z: d.z }))).sort((a, b) => a.at - b.at);
  if (!list.length) return off(gates ? '車門對不到月台門' : '這款車沒有車門');
  // 門扇那幾片在車身上的範圍：下緣、上緣、離中線多遠
  const { position: P, tag136: tag, uv } = body.geometry.attributes, e = [9, -9, 9], form = own.form;
  if (form) for (const p of parts) { const k = p.form; if (k.leaf && !k.empty) { e[0] = Math.min(e[0], k.doorY[0]); e[1] = Math.max(e[1], k.doorY[1]); e[2] = Math.min(e[2], k.leaf.x); } } // Blender 車身：門的尺寸寫在檔案裡
  else for (let v = 0; v < P.count; v++) { const x = uv.getX(v) * 1024, y = uv.getY(v) * 1024; if (Math.round(tag.getY(v)) !== 4 || x < 465 || x > 699 || y < 221) continue; e[0] = Math.min(e[0], P.getY(v)); e[1] = Math.max(e[1], P.getY(v)); e[2] = Math.min(e[2], Math.abs(P.getX(v))); }
  if (e[1] < e[0]) return off('車身上找不到車門');
  const data = table(parts, plan);

  const kit = body.material.fragmentShader.includes('cut90('), low = !own.cabin, dw = Math.max(...parts.map((p, i) => plan[i].length ? wide(p) : 0)), skin = dressed.get(own) ?? dress9(), u = skin.u;
  function dress9() {
    const made = form ? hangDoors(T, form, parts, plan) : painted(), drop = own.dispose;
    dressed.set(own, made); inside(made.u);
    own.dispose = function () { dressed.delete(own); made.dispose(); return drop.apply(this, arguments); };
    return made;
  }
  // 照片貼圖的車身
  function painted() {
  const map = new T.DataTexture(table(parts, plan), W, N, T.RGBAFormat, T.FloatType); map.needsUpdate = true;
  const u = { slide137: { value: map }, move137: { value: 0 }, open137: { value: 0 }, side137: { value: new Float32Array(N) } }, uniforms = Object.assign(body.material.uniforms, u, { one137: { value: dw < 1.06 ? 1 : 0 }, wide137: { value: dw }, hole137: { value: new T.Vector3(e[0] + .01, e[1] - .01, e[2] - .3) }, half137: { value: e[2] - .08 } });
  const swap = (s, a, b) => { if (s.split(a).length !== 2) throw Error('車門：車身材質對不上 ' + a.slice(0, 40)); return s.replace(a, () => b); };
  const MAIN = 'void main(){', SRC = 'vec4 src=read136(pixel136);', DOOR = 'if(mode==4||mode==5){', AT = 'varying vec3 face136,where136,at136,pigment136,flag136;';
  function dress(m) {
    let f = m.fragmentShader, v = m.vertexShader;
    // 以下全部改用「車身原本的位置」算，門窗、縫線、灰塵才會跟著挪
    f = swap(f, AT, AT + READ + 'vec3 own137;').replace(/\bat136\b/g, 'own137').replace('where136,own137,', 'where136,at136,');
    f = swap(f, MAIN, (LEAF + ROOM).replace(/\bat136\b/g, 'own137') + MAIN + `
 int car137=int(flag136.x+.5);own137=at136;own137.z+=move137*slide9(at136.z,car137).y;vec4 way137=slide9(own137.z,car137);float room137,slid137;
#ifdef LOW137
 gl_FragDepth=gl_FragCoord.z;
#endif
 // 門扇後面還貼著一層車身板與門框，門洞範圍內的挖掉
 if(open137>.002&&int(flag136.y+.5)!=4&&own137.y>hole137.x&&own137.y<hole137.y&&way137.z<-.02&&own137.x*side137[car137]>hole137.z)discard;`);
    f = swap(f, SRC, `vec4 src=read136(leaf137(pixel136,way137,room137,slid137));if(room137>.5&&(open90[car137]>.5||look90.x*own137.x<0.))discard;${kit ? '\n if(slid137!=0.)cut9.y=cut90(own137.z+slid137,car137).y;' : ''}`);
    f = swap(f, DOOR, `
#ifdef GLASS90
 if(room137>.5)discard;else
#else
 if(room137>.5){float deep137;result=inside137(own137,-normalize(look90),sign(own137.x),hole137.x+.01,dark,car137,deep137);
#ifdef LOW137
  gl_FragDepth=min(.999999,gl_FragCoord.z+.5*projectionMatrix[3][2]*gl_FragCoord.w*(1./(1.+deep137/length(look90))-1.)); // 門洞的深度換成車廂裡的深度，走進去的人才不會被門面切掉
#endif
 }else if(open137>.002&&own137.y>hole137.x&&dot(face136,cameraPosition-where136)<0.){ // 從門洞看進去看得到車頭外殼的背面，當成車內的牆
#ifdef KIT137
  result=wall90;
#else
  result=vec3(.8);
#endif
  result*=(hemiSky90*.13+sunCol90*.03+vec3(1.,.965,.9)*mix(.2,.6,dark))*.7;
 }else
#endif
 ${DOOR}`);
    const [top, main] = v.split(MAIN); v = top + READ + MAIN + '\n vec3 at137=position;at137.z+=move137*slide9(position.z,int(tag136.x+.5)).x;' + main.replace(/\bposition\b/g, 'at137');
    return new T.ShaderMaterial({ name: m.name + ' 開門', uniforms, vertexShader: v, fragmentShader: f, defines: { ...m.defines, ...kit && { KIT137: 1 }, ...low && { LOW137: 1 } }, side: m.side, transparent: m.transparent, depthWrite: m.depthWrite, blending: m.blending, blendSrc: m.blendSrc, blendDst: m.blendDst });
  }
  // 平常用原本的材質，挪門或開門才換上
  const skins = [body, glass].filter(Boolean).map(mesh => { const was = mesh.onBeforeRender, plain = mesh.material, fit = dress(plain); mesh.onBeforeRender = function () { was.apply(this, arguments); fit.uniformsNeedUpdate = true; }; return { mesh, was, plain, fit }; });
  let on = false; const wear = go => { const next = go || u.open137.value > 0 || u.move137.value > 0; if (next === on) return; on = next; for (const s of skins) s.mesh.material = on ? s.fit : s.plain; };
  return { u, wear, dispose() { for (const s of skins) { s.mesh.onBeforeRender = s.was; s.fit.dispose(); } map.dispose(); } };
  }

  // 立體車廂：牆、椅子、乘客跟著同一張表挪。新自強的車廂在車門那裡是一片牆，開門時一起挖開
  function inside(u) {
  const seen = new WeakSet(), cabin = own.cabin, frame = cabin?.frame;
  function follow() {
    for (const [i, r] of cabin.rooms) for (const o of r.children) { const m = o.material; if (seen.has(m)) continue; seen.add(m);
      Object.assign(m.uniforms, u, { car137: { value: i } });
      const rider = m.vertexShader.includes('who9'), head = READ + 'uniform int car137;';
      m.vertexShader = head + (rider ? m.vertexShader.replace('vec4 w4=', () => 'p.z+=move137*slide9(a.z,car137).x;vec4 w4=') : m.vertexShader.replace('vec4(position,1.)', () => 'vec4(position+vec3(0.,0.,move137*slide9(position.z,car137).x),1.)'));
      if (!kit && !rider) m.fragmentShader = head + m.fragmentShader.replace(MAIN, () => `${MAIN}\n if(open137>.002&&abs(at9.x)>1.3&&at9.x*side137[car137]>0.&&at9.y>${(e[0] + .02).toFixed(3)}&&at9.y<${(e[1] - .02).toFixed(3)}&&slide9(at9.z,car137).z<-.02)discard;`);
      m.needsUpdate = true; }
  }
  if (cabin) { cabin.frame = function () { const live = frame.apply(this, arguments); follow(); return live; }; follow(); }
  }

  const right = new T.Vector3(), axis = new T.Vector3(), a = trip.angle(end.s ?? (half ? trip.length : 0)); right.set(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(end.side);
  const mine = () => { if (skin.by === data) return; skin.by = data; const map = u.slide137.value; map.image.data.set(data); map.needsUpdate = true; };
  return { ok: true, list, plan, single: dw < 1.06, wide: dw, aligned: !!gates, floor: e[0], get now() { return u.open137.value; },
    set(open) { mine(); u.open137.value = open > .002 ? Math.min(1, open) : 0; if (open > 0) own.train.cars.forEach((c, i) => { u.side137.value[i] = Math.sign(axis.setFromMatrixColumn(c.object.matrix, 0).dot(right)) || 1; }); skin.wear(); },
    align(go) { mine(); u.move137.value = go && gates ? 1 : 0; skin.wear(); },
    /** 先把開門用的材質換上，讓外面先編好著色器；做完要換回來 */
    wear(go) { skin.wear(go); },
    dispose() { if (skin.by !== data) return; u.open137.value = u.move137.value = 0; skin.wear(); } // 材質留給下一站，車身丟掉時才一起丟
  };
}
