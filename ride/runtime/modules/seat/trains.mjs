// 月台前後的列車。台鐵交給車窗的鄰車擺放器（站在月台上的人沒有本車），捷運照地圖給的站間位置擺。
// 停妥後開門：在車身的著色器裡把車門往兩側推開，露出車廂內部。車身跟本車外觀同一份的，開門用 tra/runtime/modules/outside/form-doors.mjs；以下的 HEAD、SHIFT 只給還是貼圖車身的（林鐵、環島之星）。
import { planDoors } from '../drive/own-doors.js';
import { hangDoors } from '../../../tra/runtime/modules/outside/form-doors.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const DOOR_H = 1.87;

const HEAD = `
uniform mat4 projectionMatrix;uniform float open137,side137[16];float deep137;uniform vec3 eye137[16];uniform vec4 doors137[16],more137[16];uniform float half137,ends137[16];uniform vec3 seat137;uniform vec4 hole137;uniform float real137[16];uniform vec2 span137[16]; // 哪幾扇門後面有真的車廂：一段前後範圍

// 離這節車廂最近的門多遠；一側最多八扇（台中捷運有五扇）
float near137(float z,int i){float g=9.;for(int k=0;k<4;k++)g=min(g,min(abs(z-doors137[i][k]),abs(z-more137[i][k])));return g;}
vec3 room137(vec3 p,vec3 d,float s,float F,float lit,int car){
 float C=F+2.12,W=half137;
 float tw=(-s*W-p.x)/d.x,ty=(d.y<0.?F-p.y:C-p.y)/d.y,t=min(tw,ty);
 vec3 h=p+d*t,c;
 float tb=(-s*(W-.46)-p.x)/d.x;vec3 b=p+d*tb;
 float gap=near137(b.z,car);
 if(tb<t&&gap>.92&&b.y<F+.45&&b.y>F){c=seat137*(b.y>F+.36?1.:.34);t=tb;h=b;}
 else if(t==tw){
  float y=h.y-F,g=near137(h.z,car);
  bool door=g<.66;
  c=vec3(.70,.72,.71);
  if(door&&y<1.9)c=vec3(.60,.63,.64)*(abs(g)<.014?.45:1.);
  if(!door&&y<.98)c=seat137*.86;
  bool pane=door?(g<.52&&g>.1&&y>.82&&y<1.66):(y>1.0&&y<1.78);
  if(pane)c=mix(vec3(.47,.60,.68),vec3(.012,.018,.03),lit);
 }else if(d.y<0.){c=vec3(.23,.245,.25);if(abs(h.x)>W-.46)c*=.6;}
 else{c=vec3(.66,.67,.66);c+=vec3(.95,.95,.88)*smoothstep(.13,.10,abs(abs(h.x)-.62));}
 // 車廂端牆：高鐵的門緊鄰車端，沒有這面牆會看穿到隔壁車的外殼
 float te=(sign(d.z)*ends137[car]-p.z)/d.z;
 if(te>0.&&te<t){t=te;vec3 e=p+d*te;c=abs(e.x)<.44&&e.y<F+1.95?vec3(.52,.55,.57):vec3(.70,.72,.71);}
 deep137=min(t,2.3/max(.02,abs(d.x)));
 float shade=exp(-t*.06)*mix(.72,1.06,lit);
 return c*shade;
}
vec2 leaf137(vec2 at,out float room){
 room=0.;vec2 u=(at*1024.-vec2(466.,222.))/vec2(232.,360.);
 int i=int(flag136.x+.5);
 if(open137<.002||int(flag136.y+.5)!=4||u.x<0.||u.x>1.||u.y<0.||u.y>1.||at136.x*side137[i]<=0.)return at;
 float x=u.x*2.-1.,gap=open137*.94;
 if(abs(x)<gap){room=1.;return at;}
 x-=sign(x)*gap;
 return vec2((466.+232.*(.5+.5*x))/1024.,at.y);
}
void main(){
 // 門洞裡改露出真的車廂（見 cabin.mjs）：從門洞看進去才看得到的車身內側都不畫。real137 不到 1 是正在淡進來，畫的那一層先留著，深度讓開
 {int i=int(flag136.x+.5);if(real137[i]>0.){vec3 e=eye137[i],d=at136-e;float t=(side137[i]*half137-e.x)/d.x;vec3 c=e+d*t;if(t>0.&&t<.985&&c.z>span137[i].x&&c.z<span137[i].y&&c.y>hole137.x-.06&&c.y<hole137.y+.06)discard;}}
 // 門扇後面還貼著一層車身板，開門時把門洞範圍內的挖掉
 if(open137>.002&&int(flag136.y+.5)!=4&&at136.y>hole137.x&&at136.y<hole137.y){int i=int(flag136.x+.5);if(at136.x*side137[i]>hole137.w&&near137(at136.z,i)<hole137.z)discard;}
 gl_FragDepth=gl_FragCoord.z;`;

// 沿車長挪門窗：門附近整塊平移，門與門之間均勻伸縮，車頭車尾不動
const SHIFT = `uniform vec4 own137[16],slot137[16];uniform float long137[16];
float shift137(float z,int i){
 float p=-long137[i],q=0.,e=long137[i];
 for(int k=0;k<5;k++){
  bool end=k>3||own137[i][k]>90.;float a=end?e:own137[i][k]-.74,o=end?0.:slot137[i][k]-own137[i][k];
  if(z<a||end)return mix(q,o,clamp((z-p)/max(.01,a-p),0.,1.));
  if(z<a+1.48)return o;
  p=a+1.48;q=o;
 }
 return 0.;
}
void main(){
 vec3 at137=position;at137.z+=shift137(position.z,int(tag136.x+.5));`;

// 圖資上，月台背側那股離本線幾公尺（本站<上一站）。只記光看停車點會認錯的站：台北的第二月台離得近，會畫到第一月台背側；其他幾站的股道斜著靠過來，車進站前會先被當成在另一座
const BACK = { '1000<0990': 10.4, '3450<3430': 13.1, '4440<4430': 16.8, '5100<5090': 12.6, '6240<6230': 12.6, '7100<7090': 15.3 };
export async function createTrains({ T, kind, trip, end, scene, world, wide = end.w, twin = false, decks = null /* 臺鐵：每座月台的範圍與兩邊的股道 */, across = 0, stack = 0, hall = null /* 對向軌道疊在上面或下面那一層 */ }) {
  const load = p => import(new URL(p, document.baseURI));
  const { layout, resolve, cars136 } = await load('fleet/c137/sizes.mjs'), { openings } = await load('fleet/c137/fleet.mjs');
  const doorsOf = part => part.form ? part.form.empty ? [] : [...part.form.doors].sort((a, b) => a - b) : (part.ext ? openings(part) : layout(part)).doors;
  const list = [];           // 給聲音與下一班資訊用：每班離站中心多遠、多快、車門開多少
  const lift = end.side * (end.d + end.w / 2);

  // ── 車門 ──
  // 車身是 Blender 模型的：門扇真的往旁邊推。slots 是車門要挪去對哪裡
  function hang(made) {
    const { parts, slots } = made, k = parts.find(p => p.form.leaf && !p.form.empty)?.form; if (!k) return { set() {} };
    const plan = slots ? parts.map((p, i) => doorsOf(p).map((own, n) => ({ own, z: slots[i][n], open: true }))) : planDoors(parts, parts.map(() => 0), null), door = hangDoors(T, made.form, parts, plan, { real: true }), { u } = door, update = made.lod.update;
    Object.assign(made, { sill: k.base, top: k.doorY[1], skin: k.leaf.x, door: k.dw / 2, half: Math.max(.9, k.dw / 2), gates: slots || parts.map(doorsOf) }); u.move137.value = slots ? 1 : 0; door.wear();
    made.lod.update = cam => { update(cam); if (u.open137.value > .002) made.cars.forEach((c, i) => u.eye137.value[i].copy(eye.setFromMatrixPosition(cam.matrixWorld)).applyMatrix4(inv.multiplyMatrices(made.lod.matrixWorld, c.object.matrix).invert())); };
    return { real: u.real137.value, span: u.span137.value, set(open, way, right) { u.open137.value = open; if (open > 0) made.cars.forEach((c, i) => { u.side137.value[i] = Math.sign(axis.setFromMatrixColumn(c.object.matrix, 0).dot(right) * way) || 1; }); } };
  }
  const eye = new T.Vector3(), inv = new T.Matrix4(), axis = new T.Vector3();
  function fit(made) {
    if (made.doors137) return made.doors137;
    if (made.form) return made.doors137 = hang(made);
    let mesh = null; made.lod ||= made.cars[0].object.parent?.getObjectByName('train136');
    made.lod?.traverse(o => { if (!mesh && o.isMesh && o.material?.uniforms?.pose) mesh = o; });
    if (!mesh) return null;
    const mat = mesh.material, u = mat.uniforms, n = 16;
    const body = mat.fragmentShader, a = 'void main(){', b = 'vec4 src=read136(pixel136);', c = ' float fog=1.-exp(';
    if (body.split(a).length !== 2 || body.split(b).length !== 2 || body.split(c).length !== 2) { console.warn('[月台] 車身著色器不同，車門不開'); return made.doors137 = { set() {} }; }
    u.open137 = { value: 0 }; u.side137 = { value: new Float32Array(n) }; u.half137 = { value: (made.parts[0].width || 2.85) / 2 - .09 };
    u.eye137 = { value: Array.from({ length: n }, () => new T.Vector3()) }; u.real137 = { value: new Float32Array(n) }; u.span137 = { value: Array.from({ length: n }, () => new T.Vector2()) };
    u.ends137 = { value: Float32Array.from({ length: n }, (_, i) => made.parts[i] ? Math.max((made.parts[i].lengthM || 20) / 2 - .5, ...doorsOf(made.parts[i]).map(z => Math.abs(z) + .62)) : 99) };
    const four = rows => ({ value: Array.from({ length: n }, (_, i) => new T.Vector4(...[0, 1, 2, 3].map(k => rows[i]?.[k] ?? 99))) }), own = made.parts.map(doorsOf);
    u.doors137 = four(made.slots || own); u.more137 = four(own.map(d => made.slots ? [] : d.slice(4)));
    { // 門扇那幾片在車身上的範圍：下緣、上緣、半寬、離中線多遠。車窗也是同一種片，看貼圖位置分（跟 leaf137 同一格）；算進去的話，門會挖得比門板寬，兩側車身跟著不見
      const { position: p, tag136: t, uv } = mesh.geometry.attributes, leaf = i => { const x = uv.getX(i) * 1024 - 466, y = uv.getY(i) * 1024 - 222; return x > -1 && x < 233 && y > -1 && y < 361; }, e = [9, -9, 0, 9]; let big = 9, some = false; for (let i = 0; i < p.count && !some; i++) some = Math.round(t.getY(i)) === 4 && leaf(i);
      for (let i = 0; i < p.count; i++) if (Math.round(t.getY(i)) === 4 && (!some || leaf(i))) { const near = Math.min(...own[Math.round(t.getX(i))].map(z => Math.abs(p.getZ(i) - z))); e[0] = Math.min(e[0], p.getY(i)); e[1] = Math.max(e[1], p.getY(i)); if (near < .9) e[2] = Math.max(e[2], near); else big = Math.min(big, near); e[3] = Math.min(e[3], Math.abs(p.getX(i))); }
      if (!e[2] && big < 1.3) e[2] = big; made.half = Math.max(.9, e[2]); // 文湖線的門一扇兩米寬
      made.sill = e[0]; made.top = e[1]; made.skin = e[3]; made.door = e[2]; made.gates = made.slots || own;
      u.hole137 = { value: new T.Vector4(e[0] + .01, e[1] - .01, e[2] - .02, e[3] - .3) };
    }
    const q = made.parts[0], warm = q.ext && (q.hsr || q.drawn || q.id.startsWith('temu')); // 座椅的顏色跟車窗裡看到的一致（fleet/c137/paint.mjs 的車內那格）
    u.seat137 = { value: new T.Color(q.x ? '#725a54' : q.d ? '#21594c' : q.ext && q.metro ? q.band : warm ? '#7d4c54' : kind === 'metro' ? '#4a6fa5' : '#2f5f8d') };
    mat.fragmentShader = body.replace(a, HEAD).replace(b, 'float room;vec4 src=read136(leaf137(pixel136,room));' + (body.includes('open90') ? 'if(room>.5&&open90[int(flag136.x+.5)]>.5)discard;' : '')) /* 那一節有立體的客室：門洞直接露出來 */
      .replace(c, ` if(room>.5){
  int car=int(flag136.x+.5);float real=at136.z>span137[car].x&&at136.z<span137[car].y?real137[car]:0.;if(real>=1.)discard;float base=at136.y-(1.-(pixel136.y*1024.-222.)/360.)*${DOOR_H.toFixed(2)};
  result=room137(at136,normalize(at136-eye137[car]),side137[car],base,max(night,tunnel),car);if(real>0.)deep137=3.3/max(.02,abs(normalize(at136-eye137[car]).x));
  // 門洞的深度換成車廂裡的深度，走進去的人才不會被門面切掉；最多推到對面車身之前，不然會看到對面那片車身的內側
  gl_FragDepth=min(.999999,gl_FragCoord.z+.5*projectionMatrix[3][2]*gl_FragCoord.w*(1./(1.+deep137/length(at136-eye137[car]))-1.));
 }${c}`);
    if (made.slots) {
      const [top, main] = mat.vertexShader.split(a);
      u.own137 = four(own); u.slot137 = u.doors137; u.long137 = { value: Float32Array.from({ length: n }, (_, i) => (made.parts[i]?.lengthM || 20) / 2) };
      mat.vertexShader = top + SHIFT + main.replace(/\bposition\b/g, 'at137');
    }
    mat.needsUpdate = true;
    const was = mesh.onBeforeRender;
    mesh.onBeforeRender = function (r, sc, cam) {
      was.apply(this, arguments);
      if (u.open137.value > .002) for (let i = 0; i < made.cars.length; i++) u.eye137.value[i].copy(eye.setFromMatrixPosition(cam.matrixWorld)).applyMatrix4(inv.multiplyMatrices(mesh.matrixWorld, u.pose.value[i]).invert());
    };
    return made.doors137 = { real: u.real137.value, span: u.span137.value, set(open, way, right) { // way：車門在本線橫向的哪一側
      u.open137.value = open;
      if (open > 0) made.cars.forEach((c, i) => { axis.setFromMatrixColumn(c.object.matrix, 0); u.side137.value[i] = Math.sign(axis.dot(right) * way) || 1; });
    } };
  }
  // 車停在緊鄰月台的股道才朝這邊開門；中間還隔著一股的，靠的是另一座月台
  const beside = lat => (lat - lift) * end.side < 0 ? Math.abs(lat) < 1 : Math.abs(lat * end.side - 2 * end.d - wide) < 1.3; // 另一側要真的貼著月台邊才算，隔一段空地的是別座月台
  const right = new T.Vector3(); { const a = trip.angle(end.s); right.set(Math.cos(a), 0, -Math.sin(a)); }
  const swing = (since, left) => ease((since - .9) / 1.9) * (1 - ease((3.4 - left) / 1.9));

  // ── 台鐵 ──
  async function rail() {
    const [{ createFeed }, { mount }, { createConvoy, prepare }, { bore }, { createRuler, tm2 }] = await Promise.all(['trip/feed.mjs', 'fleet/meet-map.mjs', 'fleet/convoy.mjs', 'fleet/lanes.mjs', 'trip/track.mjs'].map(load));
    const feed = createFeed(), run = { no: '#月台', train: '', type: '', to: '', len: 0, track: { xy: [121, 24, 121.001, 24], m: [0, 100] }, t: [-1e9, 1e9], c: [0, 0] };
    let man = null, calls = new Map();
    // 地下的島式月台：背後那一股也看得到，列車視角原本把隧道裡的別股都收掉
    const back9 = decks?.some(q => q.track.some(t => Math.abs(t.j - t.g * end.d - end.d - wide) < .3)); // 月台再窄，平面圖上背側有股道就要畫（美術館寬 4.9 公尺）
    const far = end.spec?.stationType === 'underground' && (wide > 5 || back9) ? end.side * (2 * end.d + wide) : 0,
      room9 = far && back9 ? Math.min(5, ...decks.flatMap(q => q.track.map(t => (t.j - t.g * end.d + end.d) - Math.abs(far))).filter(v => v > 1).map(v => v - 1)) : 1.4, // 圖資把背側那股畫得比平面圖遠（板橋一公尺半、鳳山四公尺），車也要看得到；再過去是別座月台的股道
      hole = off => { const r = bore(off); return far ? [Math.min(r[0], far - (far < 0 ? room9 : 1.4)), Math.max(r[1], far + (far > 0 ? room9 : 1.4))] : r; };
    const ride = { feed, step: trip.leg23, group: window.trip23.group, train: null, createConvoy, bore: hole, still: end.s };
    const kit = { names: {}, hudLine: () => null, fitHud() {}, manifest: () => man ??= fetch(new URL('fleet/models/manifest.json', document.baseURI)).then(r => r.json()) };
    // 緊鄰月台背後的是哪一股：圖資的間距跟畫出來的月台寬常常對不上，光看距離會把車壓在月台上，或把別座月台的車當成這一座的。
    // 改從會停這站的車裡找最靠近的那一股，在站內貼著月台邊擺平，出站 40 公尺內接回原來的位置；更外側的是別座月台，不畫也不能搭
    const hold = r => 1 - clamp((Math.abs(r - end.s) - end.cap) / 40), gap = far * end.side, at0 = Math.round(end.s / 10), seen = new WeakMap(), back = BACK[`${trip.b?.code}<${trip.a?.code}`]; let inner = back ?? Infinity, ruler = null;
    const nearer = l => { if (l > 2 * end.d + 2.5 && l < Math.min(inner, gap + 2.6)) inner = l; }; // 月台再窄也有兩米多，比這更近的不會是月台背後
    // 圖資的股道跟站房平面對不齊時，別班車會開進月台裡：在站內改走離它最近的那一股；只有一座單邊月台的（海端），靠月台的是待避線：排在那一股的停到月台邊，同時通過的那班走外側的正線。股道會慢慢斜過去，所以沿著月台逐點看
    const lanes9 = (decks || []).flatMap(q => q.track.map(t => t.j - t.g * end.d + end.d)).filter(c => Math.abs(c) > 1), turn9 = new WeakMap();
    const hit9 = (r, l) => decks.some(q => r > q.s[0] && r < q.s[1] && l - end.d > q.j[0] - 1.4 && l - end.d < q.j[1] + 1.4), rim9 = 2 * end.d + wide, out9 = lanes9.filter(c => c > rim9 + .3), next9 = l => l > back + 3 && out9.length > 0 /* 比月台背側那股還外面：隔壁月台的 */, to9 = l => Math.abs(l - rim9) < 1.3 && !lanes9.some(c => Math.abs(c - l) < 2) ? rim9 * end.side /* 平面圖沒記到的股道，但本來就貼著這座月台的背側，不用挪 */ : Math.abs(l) < 1.4 || !lanes9.length ? 0 : (next9(l) ? out9 : lanes9).reduce((a, c) => Math.abs(c - l) < Math.abs(a - l) ? c : a) * end.side;
    const slack9 = l => Math.abs(l - rim9) >= 1.3 && Math.abs(l - rim9) < 1.6 && lanes9.some(c => Math.abs(c - rim9) < .3); // 平面圖上貼著月台背側的那股，圖資畫得遠一點點（南港差一公尺半）：照平面圖
    const edge9 = (r, l) => hit9(r, l) || slack9(l) || Math.abs(l - back) < 1 || next9(l); // 只知道停在哪一點、還沒進站的車
    const clear9 = (run, convoy) => {
      if (!decks || turn9.has(run)) return turn9.get(run); const lane = convoy.lane(run), L = []; let hit = false; if (!lane) return;
      for (let r = -Math.min(end.cap, 200); r <= Math.min(end.cap, 200); r += 10) { const v = lane.at(Math.round((end.s + r) / 10)); if (v == null) continue; const l = v * end.side; L.push(l); hit ||= hit9(r, l); }
      if (!L.length) return; const l = L.sort((a, b) => a - b)[L.length >> 1], to = hit || slack9(l) ? to9(l) : undefined; turn9.set(run, to); return to;
    };
    // 圖資上沒有壓到、車窗把那一股畫得比較靠外（瑞穗），車還是會擦到月台：改看畫出來的位置再查一次
    const push9 = new WeakMap(), shove9 = (run, lat) => {
      if (!decks || push9.has(run)) return push9.get(run); const L = []; let hit = false;
      for (let r = -Math.min(end.cap, 200); r <= Math.min(end.cap, 200); r += 20) { const v = lat(end.s + r); if (v == null) continue; L.push(v * end.side); hit ||= hit9(r, L.at(-1)); }
      if (!L.length) return; const l = L.sort((a, b) => a - b)[L.length >> 1], to = hit || slack9(l) ? to9(l) : undefined; push9.set(run, to); return to;
    };
    let aboard = null; const put9 = new WeakMap(); // aboard：正坐著、要在這一站下車的那班。put9：移過股道的車現在在哪一股，車廂照這個決定開哪一側的門
    const berth = (here, last) => {
      const convoy = createConvoy(here, last), laneOf = run => { let l = seen.get(run); if (l === undefined) { l = convoy.lane(run)?.at(at0) ?? null; l = l == null ? 0 : l * end.side; seen.set(run, l); } return l; };
      ruler ||= createRuler(convoy.axis, end.s - Math.max(260, end.cap + 60), end.s + Math.max(260, end.cap + 60)); if (!far && !decks) return convoy;
      return Object.create(convoy, { step: { value(now, own, cars) {
        const out = convoy.step(now, own, cars);
        if (far) for (const c of cars) if (calls.get(c.run.no)?.stop) nearer(laneOf(c.run));
        const mine9 = decks && aboard && out.bodies.find(b => b.run.no === aboard), l9 = mine9 ? laneOf(mine9.run) : 0, swap9 = Math.abs(l9) < 1.4 ? null : () => to9(l9), solo9 = decks && !lanes9.length && out.bodies.find(b => Math.abs(laneOf(b.run)) > 1.4 && clear9(b.run, convoy) === 0 && Math.abs((b.a + b.b) / 2 - end.s) < 400); // 剛下車的那班在地圖上停別股：它停到腳下這一股，本線上的車改走它空出來的那一股
        for (const b of out.bodies) {
          const l = laneOf(b.run), { lat, dy } = b; put9.delete(b.run); if (decks && aboard && b.run.no === aboard) { put9.set(b.run, 0); b.lat = r => lat(r) == null ? null : 0; b.dy = () => 0; continue; } const to = solo9 && b !== solo9 ? -laneOf(solo9.run) * end.side : swap9 && Math.abs(l) < 1.4 ? swap9() : clear9(b.run, convoy) ?? shove9(b.run, lat); if (to !== undefined) { put9.set(b.run, to); b.lat = r => { const v = lat(r); return v == null ? v : v + (to - v) * hold(r); }; continue; }
          if (!far || !(l > 2 * end.d + 2.5)) continue;
          if (inner < 1e9 ? l < inner + .8 : Math.abs(l - gap) < 2.6) { b.lat = r => { const v = lat(r); return v == null ? v : v + (far - v) * hold(r); }; b.dy = r => dy(r) * (1 - hold(r)); }
          else if (inner < 1e9) { const move = far - inner * end.side; b.lat = r => { const v = lat(r); return v == null ? v : v + move; }; b.inside = () => false; }
        }
        return out;
      } } });
    };
    ride.createConvoy = berth;
    const update = mount(scene, trip, null, kit, ride), state = window.meet90;
    // 停站的起訖：行車資料裡里程不變的那一段。有的站（平鎮）切成好幾小段，前後要接起來，不然門來不及開
    const rest = (r, i) => i >= 0 && i < r.t.length - 1 && Math.abs(r.c[i + 1] - r.c[i]) < .5, till = (r, i) => { while (rest(r, i)) i++; return r.t[i]; };
    const pause = (r, sec) => { if (sec < r.t[0]) return [sec - 99, till(r, 0)]; /* 從這站發車的，開車前就停在這裡了 */ for (let i = 0; i < r.t.length - 1; i++) if (sec >= r.t[i] - .01 && sec <= r.t[i + 1] && rest(r, i)) { let a = i; while (rest(r, a - 1)) a--; return [r.t[a], till(r, i)]; } return null; };
    let some = false;
    return {
      push(p, t) { calls = new Map((p.next || []).map(n => [n.key, n])); feed.take({ ...p, own: { sec: p.at, run } }, t); some = true; },
      frame(st, now) {
        list.length = 0; if (!some) return;
        update({ t: 0, s: end.s, night: st.night, rain: st.rain, cover47: st.cover47 });
        const secs = new Map(feed.others().map(c => [c.run.no, c]));
        for (const b of state.bodies || []) {
          const tr = state.map.get(b.key), mid = (b.a + b.b) / 2, lat = b.lat(clamp(mid, b.a, b.b)) ?? 0, c = secs.get(b.key), still = c && pause(b.run, c.sec + b.shift);
          let open = 0, halt = null; // halt：停妥幾秒了
          if (still && calls.get(b.key)?.stop && Math.abs(mid - end.s) < end.cap + 30 && beside(lat)) { halt = c.sec + b.shift - still[0]; open = swing(halt, c.hold ? 99 : still[1] - c.sec - b.shift); }
          if (tr?.built && tr.group.visible) fit(tr.made)?.set(open, Math.sign(lift - lat), right);
          if (tr?.built && b.key === this.hidden) tr.group.visible = false;
          list.push({ key: b.key, s: mid - end.s, a: b.a - end.s, b: b.b - end.s, len: b.b - b.a, v: b.v, way: b.way, lat, open, halt, metro: false });
        }
      },
      // 本線那班車停妥時，離鏡頭最近一節車廂的中心：乘客照這節車廂的門排隊
      stopFor(n, s = 0) {
        const tr = state.map?.get(n.key), r = tr?.run; if (!tr?.built || !state.convoy) return undefined;
        const i = r.t.findIndex((t, k) => k < r.t.length - 1 && Math.abs(r.c[k + 1] - r.c[k]) < .5 && Math.abs(t - n.sec) < 90); if (i < 0) return undefined;
        const e = state.convoy.ends(r, r.t[i]); if (!e) return undefined;
        const way = Math.sign(e[0] - e[1]); let x = (e[0] + e[1]) / 2 + way * tr.model.lengthM / 2, best = null;
        for (const p of tr.model.parts) { const m = x - way * p.lengthM / 2; x -= way * p.lengthM; if (best == null || Math.abs(m - end.s - s) < Math.abs(best - end.s - s)) best = m; }
        return best + (window.rideDoors?.offset ?? Math.min(32, trip.length * .08));
      },
      // 停妥的車，各車門離站中心多遠
      doorsAt(key) {
        const tr = state.map?.get(key); if (!tr?.built) return []; const out = [], q = trip.at(end.s), a = trip.angle(end.s), dir = [-Math.sin(a), -Math.cos(a)];
        tr.made.cars.forEach((c, i) => { c.object.updateWorldMatrix(true, false); for (const z of doorsOf(tr.made.parts[i])) { eye.set(0, 0, z).applyMatrix4(c.object.matrixWorld); out.push((eye.x - q.x) * dir[0] + (eye.z - q.z) * dir[1]); } }); return out;
      },
      // 停在或經過這個位置（經緯度）的車，要不要列出來。只有地下的島式月台要分：月台背後更外側的、對面隔著牆的都看不到；有平面圖的站，停在別座月台的照列（會寫明是另一座）
      here(xy, stop) {
        const x = far && ruler?.locate(...tm2(...xy)); if (!x) return true;
        const l = x.d * end.side, [a, b] = hole(trip.style.boreOffset?.(end.s)); if (decks && stop) { nearer(l); return true; } if (l < 0) return trip.kind?.(end.s) !== 2 || x.d > a - .5 && x.d < b + .5;
        if (stop) nearer(l); return l <= Math.min(inner + .8, gap + 2.6);
      },
      // 停在這個位置的車，靠的是不是這座月台。判斷跟 berth、beside 一致；車已經在場景裡（key）就照畫的那一股
      ours(xy, key) {
        const at = decks && this.berthOf(key); if (at != null) return beside(at);
        const x = ruler?.locate(...tm2(...xy)); if (!x) return true;
        const l = x.d * end.side; if (decks && edge9(x.r - end.s, l)) { return beside(to9(l)); } return far && l > 2 * end.d + 2.5 ? inner < 1e9 ? l < inner + .8 : Math.abs(l - gap) < 2.6 : beside(x.d);
      },
      // 停在這個位置的車，靠的那座月台平常停哪幾個鄰站開過來的車（站名）。沒有的是空的，沒有平面圖的站不知道，回 null
      from(xy, key) {
        const x = ruler?.locate(...tm2(...xy)), at = this.berthOf(key); if (!decks || !x) return null;
        let l = (at ?? x.d) * end.side; if (at == null && edge9(x.r - end.s, l)) l = to9(l) * end.side;
        const gap = q => Math.min(...q.track.map(t => Math.abs(t.j - t.g * end.d + end.d - l))), most = Math.min(2.4, Math.max(1.3, Math.min(...decks.map(gap)) + .3)); // 隔得越遠，圖資跟平面圖差越多（南港差兩公尺）；夾在兩座月台中間的股道兩座都算
        return decks.filter(q => gap(q) < most).flatMap(q => (q.from || []).filter(c => decks.find(o => o.from?.includes(c)) === q)).map(c => { for (const r of window.catalog) { const s = r.stations.find(s => s.code === c); if (s) return s.name; } }).filter(Boolean);
      },
      // 停在哪一股：還沒靠近不知道（undefined），停的是別座月台回 null
      latOf: n => { const b = state.bodies?.find(b => b.key === n.key); if (!b) return undefined; const lat = b.lat(clamp(end.s, b.a, b.b)); return lat != null && beside(lat) ? lat : null; },
      over: n => { const b = state.bodies?.find(b => b.key === n.key), lat = b?.lat(clamp(end.s, b.a, b.b)); return lat == null ? null : lat * end.side < 1; }, // 跟本線同一側的股道（不在這座月台背後）；還沒靠近不知道，回 null
      get state() { return state; }, feed, hidden: null, set aboard(key) { aboard = key; }, madeOf: key => { const tr = state.map?.get(key); return tr?.built ? tr.made : null; },
      // 停妥時在哪一股（離本線多遠）：還在進站、還沒過道岔就先知道
      berthOf: key => { const b = state.bodies?.find(b => b.key === key); return b ? put9.get(b.run) ?? state.convoy?.lane?.(b.run)?.at(at0) ?? null : null; },
      // 還有多遠才停妥（順著本線方向）
      toGo(key) {
        const b = state.bodies?.find(b => b.key === key), r = b?.run, n = calls.get(key); if (!r || !n || !state.convoy) return 0;
        const i = r.t.findIndex((t, k) => k < r.t.length - 1 && Math.abs(r.c[k + 1] - r.c[k]) < .5 && Math.abs(t - n.sec) < 90), e = i >= 0 && state.convoy.ends(r, r.t[i]); return e ? (e[0] + e[1]) / 2 - (b.a + b.b) / 2 : 0;
      }
    };
  }

  // ── 捷運 ──
  async function metro() {
    const { stockFor } = await load('fleet/stock90.js'), group = trip.id.slice(0, -2), route = window.catalog.find(r => r.id === trip.id), stops = route.stations, here = window.core90.leg + 1, N = stops.length;
    const ring = stops[0].name === stops.at(-1).name ? stops.at(-1).s - stops[0].s : 0; // 環狀線一圈多長
    const root = new T.Group(); root.name = '月台列車'; scene.add(root);
    const GRID = 5, cuts = new Map(), cut = i => { let c = cuts.get(i); if (!c) cuts.set(i, c = trip.style.crossSection(i * GRID)); return c; };
    const beside = new Map(), other = i => { let v = beside.get(i); if (v === undefined) {
      const h = cut(i), all = (trip.style.neighbors(i * GRID, h) || []).map(n => ({ lat: (n.x - h.x) * h.cs - (n.z - h.z) * h.sn, dy: n.y - h.y, g: n.type?.gauge })).filter(n => (n.g === 1435 || n.g === 1880) && (stack ? n.dy * stack > 9 && Math.abs(n.lat) < 2.4 : Math.abs(n.lat) > 2.4 && Math.abs(n.dy) < 2));
      v = all.sort((a, b) => Math.abs(a.lat) - Math.abs(b.lat))[0] || null;
      if (across) { const k = v ? 1 - clamp((Math.abs(i * GRID - end.s) - end.cap) / 60) : 1, lat = -end.side * across; v = { lat: lat * k + (v?.lat ?? 0) * (1 - k), dy: (v?.dy ?? 0) * (1 - k) }; } // 兩側月台的站：對向車停在對面月台邊
      beside.set(i, v); } return v; };
    // 高鐵站中間有兩股給通過的車走，外側兩股靠月台。由站中心往兩頭，一格一格跟著同一股走
    const four = /^thsr/.test(group), afr = group.startsWith('afr-'), mid0 = Math.round(end.s / GRID), lanes = new Map();
    const tracks = i => { const h = cut(i); return (trip.style.neighbors(i * GRID, h) || []).filter(n => n.type?.gauge === (afr ? 762 : 1435)).map(n => ({ lat: (n.x - h.x) * h.cs - (n.z - h.z) * h.sn, dy: n.y - h.y })).filter(n => Math.abs(n.dy) < 2).sort((a, b) => Math.abs(a.lat) - Math.abs(b.lat)); };
    const laneOf = (way, pass) => { const n = tracks(mid0).length; return n < 3 ? way > 0 ? 0 : 1 : way > 0 ? +pass : pass ? 2 : 3; }; // 0 是本線，其餘由近到遠
    function lane(k, i) {
      if (!k) return { lat: 0, dy: 0 };
      let m = lanes.get(k); if (!m) lanes.set(k, m = new Map([[mid0, tracks(mid0)[k - 1] || null]]));
      if (!m.get(mid0)) return null;
      for (const d of [Math.sign(i - mid0)]) for (let j = mid0; j !== i;) { const was = m.get(j); j += d; if (m.has(j)) continue; const near = [{ lat: 0, dy: 0 }, ...tracks(j)].reduce((a, b) => Math.abs(b.lat - was.lat) < Math.abs(a.lat - was.lat) ? b : a); m.set(j, Math.abs(near.lat - was.lat) < 1 ? near : { lat: was.lat, dy: was.dy }); }
      return m.get(i);
    }
    const far = Math.min(trip.style.trackEnd ?? 1e9, end.s + 760), back = end.s - 760, berth9 = [end.s - end.cap, end.s + end.cap, end.s - end.cap, end.s + end.cap]; // 月台的起迄，新車身的車側照這段打光
    const a = new T.Vector3(), b = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), up = new T.Vector3(0, 1, 0), mid = new T.Vector3();
    const place = (r, way, to, k) => {
      const i = Math.floor(r / GRID), p = cut(i), q = cut(i + 1), u = r / GRID - i; let lat = 0, dy = 0;
      if (four || afr ? k : way < 0) { const m = four || afr ? lane(k, i) : other(i), n = four || afr ? lane(k, i + 1) : other(i + 1); if (!m || !n) return false; lat = m.lat + (n.lat - m.lat) * u; dy = m.dy + (n.dy - m.dy) * u; }
      const cs = p.cs + (q.cs - p.cs) * u, sn = p.sn + (q.sn - p.sn) * u;
      to.set(p.x + (q.x - p.x) * u + cs * lat, p.y + (q.y - p.y) * u + dy, p.z + (q.z - p.z) * u - sn * lat); return true;
    };
    // 停妥時列車中心離站中心多遠（車頭停在停車點上），a 方向為正。林鐵不管幾節都停在月台正中央
    const rest = group.startsWith('afr-') ? 0 : (window.stop90?.at?.(trip.id, here) ?? 0), pool = new Map(), spare = []; let source = () => [], busy = false, still = null; // still：有人正要走進去的那班車，最後一次停妥時的樣子
    const stock = stockFor(group, window.catalog.find(r => r.id === trip.id)?.color);
    const real = stock ? null : (await load('fleet/models/formations.js')).formationFor({ systemId: /^thsr/.test(group) ? 'thsr_sched' : 'afr_sched', carName: '', trainNo: '', branchId: group }, 'actual'); // 高鐵與林鐵照編成表
    const row = (id, more, lengths) => ({ id, reverse: false, ...more, parts: lengths.map((L, k, all) => ({ mesh: null, kind: k ? k === all.length - 1 ? 'rear' : 'car' : 'front', lengthM: L, bodyLengthM: L, flip: k === all.length - 1 })) });
    const sized = spec => window.train136.dimensions(spec, group) ?? spec, ahead = way => trip.id.endsWith('-a') === way > 0; // 往目錄的 a 方向
    const model = sized(real ? row(real.id, { widthM: real.widthM, lengthM: real.lengths.reduce((a, b) => a + b, 0), countBasis: real.countBasis }, real.lengths) : row('metro', { stock, widthM: stock.width, lengthM: stock.length, countBasis: 'timetable' }, stock.lengths));
    // 機捷直達車五節（四客一行李），往台北時行李車領頭
    // 高雄輕軌：從這一站開出去是二期路段的，本車那一頁坐的是 Citadis（車包照 a 方向第幾段分，前 13 段是一期），月台上開來的也要是同一款
    const second = group === 'krtc-C' ? sized(row('citadis', { stock, widthM: stock.width, lengthM: stock.length, countBasis: 'timetable' }, stock.lengths)) : null, phase2 = way => { const g = trip.id.endsWith('-a') ? here : N - 1 - here; return ((ahead(way) ? g : g - 1) + N - 1) % (N - 1) >= 13; };
    const express = {}, modelOf = (v, way) => second && phase2(way) ? second : !v.express ? model : express[way] ||= sized(row('airportexpress', { reverse: !ahead(way), stock: { ...stock, lengths: Array(5).fill(stock.lengths[0]), length: 5 * stock.lengths[0] }, widthM: stock.width, lengthM: 5 * stock.lengths[0], countBasis: 'timetable' }, Array(5).fill(stock.lengths[0])));
    // 林鐵的機車留在下山那一端推，過一次之字形折返就換成在前面拉
    const push = way => real?.id === 'dl25' && ahead(way) === !/main-2|shenmu/.test(group);
    const nudgeOf = m => rest ? rest - m.lengthM / 2 : 0, toward = way => twin || across < 0 ? 1 : way; // 島式月台兩側的門畫在同一處，對向車也停在那裡
    // 月台門的中心離站中心多遠。北捷有公用的門位表，機捷看月台自己的紀錄，通用月台從門柱量（一扇門的兩根柱子相距 1.84 公尺）
    const fence = (() => {
      const q = trip.at(end.s), a = trip.angle(end.s), dir = [-Math.sin(a), -Math.cos(a)];
      const own = hall && window.station91?.models?.[trip.b.code]?.doors;
      if (own?.length) { // 整座轉過方向擺的月台，門位是照月台自己的前後記的
        const e = hall.matrixWorld.elements, flip = Math.abs(hall.quaternion.w) < .9999 && e[8] * dir[0] + e[10] * dir[1] < 0; return flip ? own.map(x => -x).sort((x, y) => x - y) : own;
      }
      const m = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3(), posts = new Set();
      scene.traverseVisible(o => { if (!o.isInstancedMesh || o.name !== 'platform') return; o.updateWorldMatrix(true, false);
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld).decompose(at, turn, size); if (Math.abs(size.x - .14) > .01 || Math.abs(size.z - .14) > .01 || size.y < 1) continue;
          const s = (at.x - q.x) * dir[0] + (at.z - q.z) * dir[1], c = trip.at(end.s + s), b = trip.angle(end.s + s), w = ((at.x - c.x) * Math.cos(b) - (at.z - c.z) * Math.sin(b)) * end.side - end.d; if (w > -.2 && w < .4 && Math.abs(s) < 120) posts.add(Math.round(s * 100) / 100); } });
      const all = [...posts].sort((x, y) => x - y); return all.flatMap((x, i) => Math.abs(all[i + 1] - x - 1.84) < .04 ? [(x + all[i + 1]) / 2] : []);
    })();
    const centers = (r, k) => window.rideDoors?.centers?.(r, k) ?? (fence.length ? fence.map(x => k * (x - rest + r)).sort((x, y) => x - y) : null);
    // 車身外觀的門距跟這條線月台門、地面標線、乘客走的門位差幾十公分。算出每節車廂的門該在哪裡，畫車身時把門與窗沿車長挪過去
    const measure = async model => {
      const known = resolve(model.id, group, model.parts.length), cars = await window.train136.parts?.({ model: model.id, line: group, count: model.parts.length }) || known && cars136(known, model.parts.length);
      if (cars) { cars.forEach((p, i) => Object.assign(model.parts[i], { lengthM: p.lengthM, bodyLengthM: p.bodyLengthM, flip: p.flip })); model.lengthM = cars.reduce((a, p) => a + p.lengthM, 0); }
      return cars;
    };
    const cars = await measure(model); if (second) await measure(second);
    const slots = (() => {
      const at = centers(0, 1); if (!rest || !at || !cars) return null; // 支線三節車沒有細修過的車身，照原樣
      let head = 0;
      const out = cars.map(p => { const m = head - p.lengthM / 2, own = doorsOf(p), k = p.flip ? -1 : 1; head -= p.lengthM; return at.filter(x => Math.abs(x - m) < p.lengthM / 2).map(x => (x - m) * k).sort((x, y) => x - y).filter((x, n, all) => all.length === own.length && Math.abs(x - own[n]) < 1.6); });
      return out.every((v, n) => v.length === doorsOf(cars[n]).length && (cars[n].form || v.length <= 4)) ? out : null;
    })();
    async function build(v, model) {
      const used = spare.findIndex(m => m.to === v.term && m.model === model);
      let made = used >= 0 ? spare.splice(used, 1)[0] : null;
      if (!made) {
        made = await window.train136.make({ model: model.id, line: group, name: model.id, trainNo: v.no || v.key, type: real ? /^thsr/.test(group) ? '高鐵' : '林鐵' : '捷運', destination: v.term, reverse: !!model.reverse, express: false, rooms: true, widthM: model.widthM, lengthM: model.lengthM, countBasis: model.countBasis,
          cars: model.parts.map(p => ({ mesh: p.mesh, lengthM: p.lengthM, bodyLengthM: p.bodyLengthM, flip: !!p.flip })) });
        if (!made) throw Error('沒有這款車身 ' + model.id);
        made.size?.(model, model.parts); made.to = v.term; made.model = model; made.slots = model.id === 'airportexpress' ? null : slots;
        made.group = new T.Group(); made.cars.forEach(c => { c.object.matrixAutoUpdate = false; c.object.visible = false; made.group.add(c.object); });
      } else made.rest?.(v.no || v.key);
      root.add(made.group); return made;
    }
    const opposite = () => (four ? lane(laneOf(-1, false), mid0) : other(mid0))?.lat ?? null;
    const travel = (L, run, left) => { const r = Math.max(run, 2 * Math.sqrt(L) + 2), h = clamp(r - left, 0, r), k = Math.max(1, 4 * L / (r * r)), d = (r - Math.sqrt(Math.max(0, r * r - 4 * L / k))) / 2, o = L / (r - d), p = Math.min(h, r - h), x = p < d ? o * p * p / d / 2 : o * (p - d / 2); return h > r / 2 ? L - x : x; };
    const drop = (k, c) => { pool.delete(k); if (!c.made) return; c.made.group.removeFromParent(); for (const q of c.made.cars) q.object.visible = false; c.made.rest?.(); spare.push(c.made); while (spare.length > 2) spare.shift().dispose(); };
    return {
      push() {}, set source(f) { source = f; },
      frame(st, now, dt) {
        list.length = 0;
        const seen = new Set(); let rows = source();
        if (this.pin) { const v = rows.find(v => v.key === this.pin); if (v?.at != null) still = v; else if (still?.key === this.pin) rows = rows.filter(r => r !== v).concat(still); } else still = null; // 人還沒走進去，車不會先開走
        for (const v of rows) {
          // 官方給的是到站時間。離站還有幾秒，就照這段的加速、巡航、煞車倒推人車在哪裡
          const way = v.dir === 'a' ? 1 : -1, where = n => stops[way > 0 ? n : N - 1 - n]?.s;
          const far0 = v.at != null ? where(v.at) : v.frac != null ? where(v.k) + (where(v.k + 1) - where(v.k)) * v.frac : where(v.k) + way * travel(Math.abs(where(v.to ?? v.k + 1) - where(v.k)), v.run, v.left), s = ring ? ((far0 - stops[here].s + ring * 1.5) % ring + ring) % ring - ring / 2 : far0 - stops[here].s;
          // 林鐵是單線，兩個方向停在同一股。月台上已經有車在等會車時（奮起湖），反方向的才走旁邊那一股
          const met = afr && way < 0 && (pool.get(v.key)?.met ?? rows.some(o => o.dir === 'a' && o.at != null && !o.ends && Math.abs(stops[o.at]?.s - stops[here].s) < 1));
          const line = four ? laneOf(way, v.pass) : +!!met, lat = four || afr ? lane(line, mid0)?.lat : way > 0 ? 0 : other(mid0)?.lat;
          if (!Number.isFinite(s) || Math.abs(s) > 1500 || lat == null) continue;
          let c = pool.get(v.key); seen.add(v.key);
          if (!c) {
            pool.set(v.key, c = { v: 0, way, met, made: null, first: true, model: modelOf(v, way) });
            // 林鐵到了終點，同一列車換車次開回去：車身與開著的車門接著用，不要閃一下重蓋
            const was = afr && v.at != null && [...pool.values()].find(q => q !== c && q.made && Math.abs(q.shown) < 3 && !!q.met === !!met && !rows.some(o => pool.get(o.key) === q)); if (was) { c.made = was.made; c.since = was.since; c.seen = true; was.made = null; }
          }
          // 本車那一頁已經停妥了，月台這邊的時刻卻慢幾秒：同一班車先照本車停好、開門，等這邊的時刻也到站了再接回去
          const dock = this.dock?.key === v.key ? this.dock : null; if (dock) { if (!c.held) c.first = true; c.held = now; } else if (c.held && (v.at != null || now - c.held > 30)) c.held = 0;
          const at = v.at != null && Math.abs(s) < 60 || !!c.held, shown = (at ? 0 : s) + toward(way) * nudgeOf(c.model), speed = c.first ? 0 : Math.abs(shown - (c.shown ?? shown)) / Math.max(dt, .001);
          c.v += (speed - c.v) * (1 - Math.exp(-dt / .25)); c.shown = shown; c.first = false;
          if (at) { c.since ??= c.seen ? now : now - 9; c.left = v.at != null ? v.secondsLeft : 99; } else { c.since = c.shut = null; c.seen = true; }
          if (at && this.pin !== v.key) { if (c.left < 3.4) c.shut ??= now + c.left; if (c.shut != null) c.left = Math.min(c.left, c.shut - now); } // 即時資料把離站時刻往後挪：車門開始關了就關到底，不再打開
          c.open = c.since != null ? Math.max(swing(now - c.since, c.left ?? 99), dock?.door || 0) : 0;
          const half = c.model.lengthM / 2, near = Math.abs(shown) < 760 + half;
          if (near && !c.made && !c.failed && !busy) { busy = true; build(v, c.model).then(m => { if (pool.get(v.key) === c) c.made = m; else spare.push(m); }).catch(e => { c.made = null; c.failed = true; console.warn('[月台] 車身', e); }).finally(() => { busy = false; }); }
          list.push({ key: v.key, s: shown, a: shown - half, b: shown + half, len: half * 2, v: c.v, way, lat, open: c.open, halt: c.since != null ? now - c.since : null, metro: true, apart: way < 0 && !!stack });
          if (!c.made) continue;
          let head = end.s + shown + way * half, any = false;
          const parts = c.model.parts, turn = push(way);
          parts.forEach((_, n) => {
            const k = turn ? parts.length - 1 - n : n, q = parts[k], L = q.lengthM, m = head - way * L / 2, w = .35 * L, o = c.made.cars[k].object; head -= way * L;
            if (m + w > far || m - w < back || !place(m + way * w, way, a, line) || !place(m - way * w, way, b, line)) { o.visible = false; return; }
            z.subVectors(a, b).normalize().multiplyScalar(q.flip !== turn ? -1 : 1); x.crossVectors(up, z).normalize(); y.crossVectors(z, x);
            o.matrix.makeBasis(x, y, z).setPosition(mid.lerpVectors(a, b, .5)); o.matrixWorldNeedsUpdate = true; o.visible = any = true; o.userData.rail = [m, q.flip !== turn ? -way : way];
          });
          c.made.group.visible = any && v.key !== this.hidden;
          c.made.update({ night: st.night ? 1 : 0, rain: clamp(st.rain || 0), tunnel: 0, shade: .38 + .62 * clamp(st.cover47 ?? 1), halt: berth9 });
          if (any) fit(c.made)?.set(c.open, Math.sign(lift - lat) * (lat * end.side < -1 || across < 0 && lat ? -1 : 1), right); // 隔著本線的對向車，門開在它自己月台那一側
        }
        for (const [k, c] of pool) if (!seen.has(k)) drop(k, c);
      },
      // 本線停在站上的車：停了幾秒、還有幾秒開
      berth(way) { for (const c of pool.values()) if (c.way === way && c.since != null) return c; return null; },
      // 乘客程式只排車頭那節車廂的門。往後挪整數節，讓上下車出現在離鏡頭最近的車廂
      stopFor(n, s = 0) {
        const all = k => window.rideDoors.centers(rest, k), per = window.rideDoors && slots?.[0].length; if (!per) return null;
        const c = all(toward(n.own ? 1 : -1)), own = all(1), mid = i => (c[i] + c[i + per - 1]) / 2; let best = 0;
        for (let i = 0; i + per <= c.length; i += per) if (Math.abs(mid(i) - s) < Math.abs(mid(best) - s)) best = i;
        return end.s + rest + c[best] - own[own.length - per];
      },
      over: n => n.own || (afr ? !pool.get(n.key)?.met : (opposite() ?? 0) * end.side < 0),
      latOf: n => n.own ? 0 : stack ? null : afr ? lane(+!!pool.get(n.key)?.met, mid0)?.lat ?? 0 : opposite(),
      // 對向的車停在哪裡：下一層（或上一層）看不到，回 null；沒有對向的軌道就不知道。地下站同一層沒有對向軌的（西門、東門、公館），就是在另一層
      facing: () => stack || end.spec?.stacked ? null : opposite() ?? undefined, // null：上下疊的站，對向在另一層
      gates: way => window.rideDoors?.centers?.(rest, toward(way)) || [],
      // 停妥的車，各車門離站中心多遠
      doorsAt(key) {
        const c = pool.get(key); if (!c?.made) return []; if (c.made.slots) return centers(rest, toward(c.way));
        const out = [], q = trip.at(end.s), a = trip.angle(end.s), dir = [-Math.sin(a), -Math.cos(a)];
        c.made.cars.forEach((car, i) => { if (!car.object.visible || !c.made.parts[i]) return; car.object.updateWorldMatrix(true, false); for (const z of doorsOf(c.made.parts[i])) { mid.set(0, 0, z).applyMatrix4(car.object.matrixWorld); out.push((mid.x - q.x) * dir[0] + (mid.z - q.z) * dir[1]); } }); return out;
      },
      // 走得進去的地方：車門跟月台門都開著的那一段的正中間。車門跟月台門對不上的不走，免得穿過門柱
      // 車身半寬
      half: key => (pool.get(key)?.made?.parts[0].width || 2.85) / 2,
      pass(key) {
        const all = this.doorsAt(key), c = pool.get(key); if (!fence.length || c?.made?.slots) return all;
        const ok = all.flatMap(d => { const g = fence.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a); return Math.abs(g - d) < 1 ? [(Math.max(d - .65, g - .85) + Math.min(d + .65, g + .85)) / 2] : []; });
        return ok.length ? ok : all;
      },
      // 停妥以後在 s 的車門，對不對得到月台門
      meets: (key, s) => !fence.length || !!pool.get(key)?.made?.slots || fence.some(g => Math.abs(g - s) < 1),
      pool, root, fence, hidden: null, madeOf: key => pool.get(key)?.made || null,
      toGo(key) { const c = pool.get(key); return c && c.since == null ? toward(c.way) * nudgeOf(c.model) - (c.shown ?? 0) : 0; }
    };
  }
  const core = kind === 'tra' ? await rail() : await metro();
  // ── 走進車廂用（見 cabin.mjs） ──
  // 離 s 最近的車門：門檻中央在世界的位置。rest 是車還在進站時，算它停妥以後的位置；ok 是只要哪些門
  function gate(key, s, rest = false, ok = null) {
    const made = core.madeOf(key); if (!made || !made.sill && !fit(made) || made.sill == null) return null;
    const more = rest ? core.toGo?.(key) ?? 0 : 0; let best = null, r = end.s - more; // 沿著軌道量，車還在彎道上也算得準
    made.cars.forEach((c, i) => { if (!made.gates[i] || !c.object.visible) return; c.object.updateWorldMatrix(true, false); // 還沒擺上軌道的車廂不算
      for (const z of made.gates[i]) { const p = new T.Vector3(0, made.sill, z).applyMatrix4(c.object.matrixWorld); for (let n = 0; n < 8; n++) { const q = trip.at(r), a = trip.angle(r), d = -(p.x - q.x) * Math.sin(a) - (p.z - q.z) * Math.cos(a); r += d; if (Math.abs(d) < .005) break; } const at = r - end.s + more; if (ok && !ok(at)) continue; if (!best || Math.abs(at - s) < Math.abs(best.s - s)) best = { s: at, z, car: i, p, more }; } });
    return best;
  }
  // 回傳露得出車廂的那幾扇門（世界座標）。
  // 車門洞裡露出多少真的車廂（0–1）。真的車廂只有一節多，near(世界座標) 決定哪幾扇門後面看得到它，其餘的門照舊用畫的
  function reveal(key, k, near) {
    const made = core.madeOf(key), show = made?.doors137, p = new T.Vector3(); if (!show?.real) return;
    // 幾節連在一起的車，從門洞看進去會看到隔壁那一節的車身：露得出來的門先全部找出來，每一節都照這幾扇門讓開
    const l = k ? made.cars.flatMap((c, i) => { if (!made.gates?.[i]) return []; c.object.updateWorldMatrix(true, false); return made.gates[i].map(z => new T.Vector3(0, made.sill, z).applyMatrix4(c.object.matrixWorld)).filter(q => near(p.copy(q))); }) : [];
    made.cars.forEach((c, i) => { show.real[i] = l.length ? k : 0; if (!l.length) return; const z = l.map(q => c.object.worldToLocal(p.copy(q)).z); show.span[i].set(Math.min(...z) - made.half, Math.max(...z) + made.half); });
    return l;
  }
  return Object.assign(core, { list, doorsOf, gate, reveal });
}
