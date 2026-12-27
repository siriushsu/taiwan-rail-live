// 程式編好了還不夠：顯示卡要到第一次真的畫出來，才替「這個程式配這種畫布」準備畫法，一種 25～95 毫秒。
// 下一站的新畫法若留到換場景那一格一起準備，畫面會停半秒左右。這裡先各畫一個小三角形，分散在換場景之前。
const HALF = 1016, REST = 12, SLOW = 40;
let off = false;
const kinds = new Set(), canvases = new Map(), ready = new WeakMap(), noop = () => {
};
// 主畫面的畫布有沒有多重取樣要看畫質，記下實際用過的。只有主畫面帶深度貼圖，河面倒影沒有。
export function watch(renderer) {
  if (renderer.draws90) return;
  renderer.draws90 = true;
  const set = renderer.setRenderTarget;
  renderer.setRenderTarget = function(t, ...rest) {
    if (t?.depthTexture && t.texture.type === HALF) kinds.add(t.samples);
    return set.call(this, t, ...rest);
  };
}
// 從某個物件往上找到自訂類別鏈的第 skip 層：屬性取最底層，幾何要留在事件類別之上。
function base(o, skip = 0) {
  const chain = [];
  for (let C = o.constructor; C !== Function.prototype; C = Object.getPrototypeOf(C)) chain.push(C);
  return chain.at(-1 - skip);
}
const layout = (g) => Object.entries(g.attributes).map(([k, a]) => k + a.itemSize + a.array?.constructor.name + a.normalized).join();
const plain = (g) => !Object.keys(g.morphAttributes).length && Object.values(g.attributes).every((a) => a.isBufferAttribute && !a.isInstancedBufferAttribute && a.array);
// 頂點格式一樣，只留三個點
function tiny(g) {
  const small = new (base(g, 1))();
  for (const [k, a] of Object.entries(g.attributes)) {
    const array = new a.array.constructor(3 * a.itemSize);
    array.set(a.array.subarray(0, array.length));
    const b = new (base(a))(array, a.itemSize, a.normalized);
    b.gpuType = a.gpuType;
    small.setAttribute(k, b);
  }
  return small;
}
// 河面倒影的畫布固定沒有多重取樣，只要不是整段都在地下就會用到。
function under(trip) {
  if (!trip?.kind) return false;
  for (let s = 0; s <= trip.length; s += 20) if (trip.kind(s) !== 2) return false;
  return true;
}
// 每畫一種就 yield 一次，呼叫端決定隔多久再畫下一種。
function* draws({ renderer, scene, camera, Target, trip }, part) {
  const use = new Set(under(trip) ? kinds : [...kinds, 0]);
  const cam = new camera.constructor();
  // 小畫布全程共用，預備中途取消也不會留下沒回收的
  for (const samples of use) if (!canvases.has(samples)) canvases.set(samples, new Target(1, 1, { type: HALF, samples }));
  cam.layers.mask = -1;
  // 不是透視鏡頭，lean.js 就不會拿它當真的鏡頭去重算遠近
  cam.isPerspectiveCamera = false;
  const list = [];
  (part || scene).traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine) && !o.lean90 && o.geometry?.attributes.position && o.material && plain(o.geometry)) list.push(o);
  });
  for (const o of list) for (const m of [o.material].flat()) {
    const p = renderer.properties.get(m).currentProgram;
    if (!p || !m.visible || m.transmission > 0) continue;
    const key = [layout(o.geometry), !!o.isInstancedMesh, !!o.instanceColor, m.blending, m.transparent, m.premultipliedAlpha, m.side].join("|");
    if (!ready.has(p)) ready.set(p, new Set());
    for (const samples of use) {
      const k = samples + key;
      if (ready.get(p).has(k)) continue;
      ready.get(p).add(k);
      once(renderer, scene, cam, canvases.get(samples), o, m);
      yield;
    }
  }
}
// 用真的場景畫，燈光與霧才對得上；其他東西、背景、影子和別的模組掛的事件，這一次都不要。
function once(renderer, scene, cam, target, o, m) {
  const small = tiny(o.geometry), { children, matrixWorldAutoUpdate } = scene, was = renderer.getRenderTarget(), shadow = renderer.shadowMap, { autoUpdate, needsUpdate } = shadow;
  const twin = Object.create(o, Object.fromEntries(Object.entries({ geometry: small, material: m, visible: true, frustumCulled: false, children: [], onBeforeRender: noop, onAfterRender: noop, castShadow: false }).map(([k, value]) => [k, { value, writable: true }])));
  const lights = [], keep = ["onBeforeRender", "onAfterRender", "background", "overrideMaterial"].map((k) => [k, Object.getOwnPropertyDescriptor(scene, k)]);
  scene.traverseVisible((x) => {
    if (x.isLight) lights.push(x);
  });
  try {
    for (const [k] of keep) Object.defineProperty(scene, k, { configurable: true, enumerable: true, writable: true, value: k.startsWith("on") ? noop : null });
    scene.children = [...lights, twin];
    scene.matrixWorldAutoUpdate = false;
    shadow.autoUpdate = shadow.needsUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
  } finally {
    renderer.setRenderTarget(was);
    Object.assign(shadow, { autoUpdate, needsUpdate });
    scene.matrixWorldAutoUpdate = matrixWorldAutoUpdate;
    scene.children = children;
    for (const [k, d] of keep) if (d) Object.defineProperty(scene, k, d);
    else delete scene[k];
    small.dispose();
  }
}
// 離換場景還久時，一種一種慢慢來：剛才那一種讓畫面慢了，就多隔幾格。快到了就每格一種，換過去之後就不用了。
// 這只是提前準備，出錯就不再做，不影響換場景。
export function* spread(v, left, part) {
  const work = draws(v, part);
  while (!off && left() >= 0) {
    try {
      if (work.next().done) return;
    } catch (e) {
      off = true;
      console.warn("[預先畫] 停用：" + (e?.stack || e));
      return;
    }
    let worst = 0, last = performance.now(), rest = left() > 10 ? 3 : 1;
    for (let i = 0; i < rest; i++) {
      yield "wait";
      const now = performance.now();
      worst = Math.max(worst, now - last);
      last = now;
      if (i === 2 && worst > SLOW) rest += REST;
    }
  }
}
