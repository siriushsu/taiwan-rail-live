// 從主畫面留下的深度圖判斷「有沒有露出來」：水面附近的低處、對向列車的車頭。
// 只給 Safari 用。別的瀏覽器直接請顯示卡數（beginQuery、endQuery），Safari 的 endQuery 會讓整頁停住：
// 它拿著畫布的鎖去配置一個小物件，這時剛好輪到整理記憶體的話，整理的那一邊也在等同一把鎖，兩邊就一直等下去。
//
// 做法：把畫面切成 32 點見方的小格，每格把裡面的深度全部看過一遍，只留「有沒有」，隔兩三格再讀回來。
//   level          低處是指比這個高度還低，公尺
//   cards          [{at, wide, high, tell}]，正對鏡頭的一片，沒被擋住的話 tell(true)。每格重給，最多兩片
//   look(…)        主畫面剛畫完時問。hurry：正省著不畫倒影，低處一露出來就要知道；不然隔久一點問就好
//   read(gl, now)  看到低處沒有：{seen, at}，還沒有新的答案就是 null
const BLOCK = 32, EVERY = 2, SLOW = 12, WAIT = 2, MOST = 2, BUSY = 4, REACH = 2700; // REACH：水面最遠鋪到幾公尺
export const BLIND = /AppleWebKit\//.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent);
export const sight = globalThis.sight90 = { on: BLIND, cards: [], asked: 0 };
const queue = [], idle = [];
let kit = null, last = -9, bytes = new Uint32Array(0);

function build(target, plane) {
  const small = new target.constructor(1, 1, { depthBuffer: false, minFilter: 1003, magFilter: 1003 }), Vector4 = target.viewport.constructor;
  const uniforms = { depth: { value: null }, area: { value: new Vector4() }, size: { value: new Vector4() }, low: { value: new Vector4() }, box: { value: [new Vector4(), new Vector4()] }, near: { value: new Vector4() } };
  const quad = new plane.constructor(new plane.geometry.constructor(2, 2), new plane.material.constructor({
    uniforms, depthTest: false, depthWrite: false, blending: 0, toneMapped: false,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform highp sampler2D depth;uniform highp vec4 area,size,low,box[2],near;
void main(){
 ivec2 a=ivec2(gl_FragCoord.xy)*${BLOCK},b=min(a+${BLOCK},ivec2(area.zw));a=max(a,ivec2(area.xy));
 vec3 hit=vec3(0.);
 for(int y=a.y;y<b.y;y++)for(int x=a.x;x<b.x;x++){
  highp float d=texelFetch(depth,ivec2(x,y),0).x;highp vec2 p=vec2(x,y)+.5;
  if(dot(low,vec4(p*size.xy-1.,min(d,near.z)*2.-1.,1.))<0.)hit.x=1.;
  if(d>=near.x&&p.x>box[0].x&&p.x<box[0].y&&p.y>box[0].z&&p.y<box[0].w)hit.y=1.;
  if(d>=near.y&&p.x>box[1].x&&p.x<box[1].y&&p.y>box[1].z&&p.y<box[1].w)hit.z=1.;
 }
 gl_FragColor=vec4(hit,1.);
}` }));
  quad.frustumCulled = false;
  return { small, quad, uniforms };
}
// 那一片在畫面上的範圍（點）與深度。在鏡頭後面或整片在畫面外就是 null
function frame({ at, wide, high }, camera, W, H) {
  const v = at.clone().applyMatrix4(camera.matrixWorldInverse), p = camera.projectionMatrix.elements, z = -v.z;
  if (z <= camera.near) return null;
  const X = (x) => ((p[0] * x + p[8] * v.z + p[12]) / z * .5 + .5) * W, Y = (y) => ((p[5] * y + p[9] * v.z + p[13]) / z * .5 + .5) * H;
  const b = [X(v.x - wide / 2), X(v.x + wide / 2), Y(v.y - high / 2), Y(v.y + high / 2)];
  return b[1] > 0 && b[0] < W && b[3] > 0 && b[2] < H ? { b, z: (p[10] * v.z + p[14]) / z * .5 + .5 } : null;
}
// render 是還沒被包過的畫法，plane 借來拿類別。level 不是數字就只問那幾片
export function look(renderer, render, camera, plane, level, now, hurry) {
  const target = renderer.getRenderTarget(), wet = Number.isFinite(level), { width: W, height: H } = target;
  const cards = sight.cards.slice(0, MOST).map((c) => ({ c, f: frame(c, camera, W, H) })).filter((x) => x.f);
  if (now - last < (hurry || cards.length ? EVERY : SLOW) || queue.length >= BUSY || !wet && !cards.length) return;
  kit ??= build(target, plane);
  if (globalThis.ready90?.(kit.quad) === false) return;
  last = now;
  const { small, quad, uniforms: u } = kit, w = Math.ceil(W / BLOCK), h = Math.ceil(H / BLOCK), s = target.scissorTest ? target.scissor : null;
  const e = camera.projectionMatrix.clone().invert().premultiply(camera.matrixWorld).elements;
  u.depth.value = target.depthTexture;
  u.size.value.set(2 / W, 2 / H, 0, 0);
  s ? u.area.value.set(s.x, s.y, s.x + s.z, s.y + s.w) : u.area.value.set(0, 0, W, H);
  // 畫面上的一點換回場景的高度，扣掉 level；小於零就是低處
  wet ? u.low.value.set(e[1] - level * e[3], e[5] - level * e[7], e[9] - level * e[11], e[13] - level * e[15]) : u.low.value.set(0, 0, 0, 1);
  for (let i = 0; i < MOST; i++) cards[i] ? u.box.value[i].set(...cards[i].f.b) : u.box.value[i].set(0, 0, 0, 0);
  const p = camera.projectionMatrix.elements;
  u.near.value.set(cards[0]?.f.z ?? 2, cards[1]?.f.z ?? 2, (p[14] / REACH - p[10]) * .5 + .5, 0);
  if (small.width !== w || small.height !== h) small.setSize(w, h);
  const gl = renderer.getContext(), buffer = idle.pop() ?? gl.createBuffer();
  renderer.setRenderTarget(small);
  render.call(renderer, quad, camera);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  renderer.setRenderTarget(target);
  queue.push({ buffer, n: w * h, wet, cards: cards.map((x) => x.c), at: now, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) });
  sight.asked++;
}
export function read(gl, now) {
  let out = null;
  while (queue.length && now - queue[0].at >= WAIT && gl.getSyncParameter(queue[0].sync, gl.SYNC_STATUS) === gl.SIGNALED) {
    const { buffer, n, wet, cards, at, sync } = queue.shift();
    gl.deleteSync(sync);
    if (bytes.length !== n) bytes = new Uint32Array(n);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    idle.push(buffer);
    let all = 0;
    for (const x of bytes) all |= x;
    cards.forEach((c, i) => c.tell(!!(all & 0xff00 << i * 8)));
    if (wet) out = { seen: !!(all & 0xff), at };
  }
  return out;
}
