// 開聖誕老人的雪橇按「拋禮物」：一個禮物拋出去，拖著星光飛到路邊。有人在等就落在他們腳邊，沒有就落在軌道旁，落下時炸開一把星星。
// 外殼按下去叫一次 DriveScene.toss({side, id, dist, deck, tight})：side 往哪一邊（1 右、-1 左），id 與 dist 是路邊那一處的人、在幾公尺外，deck 是旁邊就是月台，tight 是在隧道裡。別的車不會叫到。
(() => {
  'use strict';
  const w = window, api = w.DriveScene, tail = w.tail90;
  if (!api || !tail) return;
  const MOST = 8, SPARKS = 260;        // 同時幾個禮物、幾點星光
  const START = {x:1.15, y:2.5, ahead:2.2};   // 從手邊出去：離中線、離軌面、比眼睛往前，公尺
  const KEEP = 25;                     // 落地的禮物，車過了幾公尺才收
  const TAKE = {least:1.15, most:5};   // 飛幾秒
  const WRAP = [[0xc8322c, 0xf2c14e], [0x2f6b45, 0xf6efe0], [0x27506f, 0xf2c14e], [0xf6efe0, 0xc8322c], [0x7a3b86, 0xf6efe0]];   // 包裝紙、緞帶
  const STAR = [[1, .82, .36], [1, .96, .84], [1, .5, .42], [.55, .9, .62]];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a)*k;

  let T = null, loading = null, kit = null, wait = [], stamp = 0, count = 0, land = null;
  const out = [], sparks = [];

  // 盒子、十字緞帶、蝴蝶結併成一片，明暗直接畫在頂點上：上面亮、側面暗
  function box([paper, ribbon]) {
    const at = [], color = [], put = (g, hex) => {
      const c = new T.Color(hex), flat = g.index ? g.toNonIndexed() : g, {position:p, normal:n} = flat.attributes;
      for (let i = 0; i < p.count; i++) {
        const k = .7 + .3*n.getY(i) + .1*n.getX(i);
        at.push(p.getX(i), p.getY(i), p.getZ(i)); color.push(c.r*k, c.g*k, c.b*k);
      }
      g.dispose(); if (flat !== g) flat.dispose();
    };
    put(new T.BoxGeometry(.62, .5, .56), paper);
    put(new T.BoxGeometry(.13, .512, .574), ribbon);
    put(new T.BoxGeometry(.634, .512, .12), ribbon);
    for (const s of [-1, 1]) put(new T.TorusGeometry(.1, .034, 6, 12).scale(1, .72, 1).rotateZ(s*.5).translate(s*.105, .33, 0), ribbon);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(at, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    return g;
  }
  function build() {
    const paint = new T.MeshBasicMaterial({vertexColors:true}), g = new T.BufferGeometry(), ways = {at:3, tint:4};
    for (const [k, n] of Object.entries(ways)) { const a = new T.BufferAttribute(new Float32Array(SPARKS*n), n); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k === 'at' ? 'position' : k, a); }
    const glow = new T.ShaderMaterial({transparent:true, depthWrite:false, toneMapped:false, fog:false, blending:T.AdditiveBlending, uniforms:{height:{value:800}},
      vertexShader:`attribute vec4 tint; uniform float height; varying vec4 vC;
void main() { vec4 e = modelViewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*e; vC = vec4(tint.rgb, min(1., tint.a*2.)); gl_PointSize = tint.a > 0. ? clamp(.34*tint.a*projectionMatrix[1][1]*height/max(-e.z, .1), 2.5, height*.05) : 0.; }`,
      // 四角星：中間一點，十字拉長
      fragmentShader:`varying vec4 vC; void main() { vec2 q = abs(gl_PointCoord - .5)*2.; float k = max(0., 1. - length(q)*1.6)*.9 + max(0., 1. - q.x)*max(0., 1. - q.y*9.) + max(0., 1. - q.y)*max(0., 1. - q.x*9.);
if (k < .02) discard; gl_FragColor = vec4(vC.rgb, min(1., k)*vC.a);
#include <colorspace_fragment>
}`});
    for (const m of [paint, glow]) m.userData.persist = true;   // 地景換段時不要連它一起收掉
    const stars = new T.Points(g, glow);
    Object.assign(stars, {name:'禮物的星光', frustumCulled:false, renderOrder:21});
    stars.onBeforeRender = r => { const to = r.getRenderTarget(); glow.uniforms.height.value = to ? to.height : r.domElement.height; };
    kit = {paint, stars, boxes:WRAP.map(box)};
  }

  // 軌道上 s 公尺、離中線 x、離軌面 y 的那一點。右邊是正的
  const a = {x:0, y:0, z:0};
  function spot(trip, s, x, y) {
    Object.assign(a, (({x, y, z}) => ({x, y, z}))(trip.at(s)));
    const b = trip.at(s + 2), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    return {x:a.x - dz/l*x, y:a.y + y, z:a.z + dx/l*x, fx:dx/l, fz:dz/l};
  }
  function spark(p, v, life, size) {
    if (sparks.length >= SPARKS) sparks.shift();
    sparks.push({p, v, life, age:0, size, c:STAR[Math.floor(Math.random()*STAR.length)]});
  }
  function burst(p, forward, v, n) {
    for (let i = 0; i < n; i++) {
      const t = Math.random()*Math.PI*2, up = 1.5 + Math.random()*4.5, r = 1 + Math.random()*3.4;
      spark([p.x, p.y + .3, p.z], [Math.cos(t)*r + forward.fx*v, up, Math.sin(t)*r + forward.fz*v], .7 + Math.random()*.7, .7 + Math.random()*.6);
    }
  }

  function throwing({side = 1, id, dist, deck, tight}, trip, s, v) {
    const who = id && api.folkAt?.(id), n = count++;
    let far = null, x = side*(deck ? 3.4 : tight ? 2 : id ? 7 : 6 + 2*Math.random()), y = deck ? 1.35 : .3, end = 16 + .2*v;
    if (who) {
      // 沿著軌道找那個人在幾公尺外、離中線多遠
      let to = s + 60;
      for (let i = 0; i < 8; i++) { const p = spot(trip, to, 0, 0), d = (who.x - p.x)*p.fx + (who.z - p.z)*p.fz; to += clamp(d, -200, 200); if (Math.abs(d) < .3) break; }
      const p = spot(trip, to, 0, 0), off = -(who.x - p.x)*p.fz + (who.z - p.z)*p.fx;
      if (to > s + 12 && Math.abs(off) < 40) { far = to - 1; x = off - Math.sign(off)*1.1; y = who.y - p.y + .25; end = clamp(.6*v, 14, 45); }
    }
    if (far === null && dist > 12) { far = s + dist; end = clamp(.6*v, 14, 45); }
    const take = far === null ? 1.35 : clamp((far - s - end)/Math.max(v, 14), TAKE.least, TAKE.most);
    const mesh = new T.Mesh(kit.boxes[n%WRAP.length], kit.paint);
    mesh.name = '禮物'; mesh.frustumCulled = false;
    out.push({mesh, trip, from:s + (api.eyeAhead ?? 0) + START.ahead, to:far ?? s + v*take + end, x0:Math.sign(x || 1)*START.x, x, y, high:1.5 + .7*take, take, age:0, shed:0, spin:[2 + Math.random()*3, 3 + Math.random()*3], stay:far !== null, down:false});
    if (out.length > MOST) drop(out.shift());
  }
  const drop = g => g.mesh.removeFromParent();

  function run(scene, camera, state) {
    const now = performance.now(), dt = w.core90.playing ? Math.min(.1, (now - stamp)/1000) : 0, {trip} = w.core90, {s} = state, v = (state.v || 0)/3.6;
    stamp = now;
    if (land !== trip) { out.splice(0).forEach(drop); sparks.length = 0; land = trip; }   // 換到下一個站間，原點不同了
    if (!wait.length && !out.length && !sparks.length) { kit?.stars.removeFromParent(); return; }
    if (!kit) build();
    for (const o of wait.splice(0)) throwing(o, trip, s, v);
    if (kit.seen !== scene) { kit.seen = scene; kit.sky = null; scene.traverse(o => { if (o.isHemisphereLight) kit.sky ??= o; }); }
    kit.paint.color.setScalar(clamp(.4 + .3*(kit.sky?.intensity ?? 1), .5, 1.1));   // 跟著天色暗，晚上仍看得到
    for (const g of [...out]) {
      g.age += dt;
      const k = Math.min(1, g.age/g.take), p = spot(trip, mix(g.from, g.to, k), mix(g.x0, g.x, k**.8), mix(START.y, g.y, k) + g.high*4*k*(1 - k)), {mesh} = g;
      if (mesh.parent !== scene) scene.add(mesh);
      mesh.position.set(p.x, p.y, p.z);
      if (!g.down) {
        mesh.rotation.set(g.age*g.spin[0], g.age*g.spin[1], 0);
        mesh.scale.setScalar(mix(.4, 1.15, clamp(g.age/.35)));
        const going = (g.to - g.from)/g.take;
        for (g.shed += dt; g.shed > .035; g.shed -= .035) spark([p.x, p.y, p.z], [p.fx*going*.9 + Math.random() - .5, .3 + Math.random()*.8, p.fz*going*.9 + Math.random() - .5], .55 + Math.random()*.35, .45 + Math.random()*.4);
      }
      if (k >= 1 && !g.down) {
        g.down = true;
        mesh.rotation.set(0, g.spin[1], 0);
        burst(p, p, g.stay ? 0 : v*.85, 34);
        if (!g.stay) { drop(g); out.splice(out.indexOf(g), 1); }
      } else if (g.down && g.to < s - KEEP) { drop(g); out.splice(out.indexOf(g), 1); }
    }
    const {position:at, tint} = kit.stars.geometry.attributes;
    for (let i = sparks.length - 1; i >= 0; i--) if ((sparks[i].age += dt) > sparks[i].life) sparks.splice(i, 1);
    for (let i = 0; i < SPARKS; i++) {
      const q = sparks[i];
      if (!q) { tint.setW(i, 0); continue; }
      q.v[1] -= 5.5*dt;
      for (let j = 0; j < 3; j++) q.p[j] += q.v[j]*dt;
      at.setXYZ(i, ...q.p);
      tint.setXYZW(i, ...q.c, q.size*(1 - (q.age/q.life)**2));
    }
    at.needsUpdate = tint.needsUpdate = true;
    if (kit.stars.parent !== scene) scene.add(kit.stars);
  }

  const {light} = tail;
  tail.light = function(lamp, camera, tangent, exposure, state) {
    if (T) { try { run(lamp.parent, camera, state); } catch (e) { console.warn('[禮物]', e); T = null; } }
    return light.apply(this, arguments);
  };
  api.toss = o => {
    if (wait.length < MOST) wait.push(o ?? {});
    loading ??= import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(e => console.warn('[禮物]', e));
  };
})();
