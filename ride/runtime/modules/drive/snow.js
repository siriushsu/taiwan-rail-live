// 開聖誕老人的雪橇時下雪。雪花跟列車視角的雪橇同一份（tra/runtime/sleigh-model.mjs），別的車不載也不畫。
// 雪花在鏡頭前後一個方盒裡循環，照列車的方向迎面來，轉頭看也不會跟著轉。隧道裡沒有雪。
// 跑得越快，雪花拉成越長的線；下雨時雨絲也一樣。
(() => {
  'use strict';
  const w = window, cast = w.RailCrowd135, here = document.currentScript.src;
  if (!cast) return;
  const EYE = 2.72;                       // 雪花的方盒以軌面為底、坐著的眼睛高度為準
  const seen = new WeakMap();             // 場景 → { 天光, 日光 }
  let snow = null, loading = null, light = null, seconds = 0, stamp = 0;
  const LINE = {from:14, blur:.0108, rain:.016, most:.075, full:95};   // 每秒幾公尺起拉線、每快 1 公尺多長；雨絲長度的上限（畫面高的幾成）平常多少、最快多少、車速到多少用滿
  const wanted = () => w.DriveCab?.now?.id === 'xmas-sleigh';

  function load(T) {
    loading ??= import(new URL('../../../tra/runtime/sleigh-model.mjs', here).href).then(({snowfall}) => {
      light = Object.fromEntries(['sky', 'ground', 'sun', 'lamp', 'lampA', 'lampB'].map(k => [k, {value:new T.Vector3()}]));
      light.lampA.value.y = light.lampB.value.y = -1e4;   // 駕駛台的提燈照不到外面
      const made = snowfall(T, light, matchMedia('(pointer:fine)').matches ? 4200 : 2400), {points} = made, size = points.onBeforeRender;
      points.matrixAutoUpdate = points.matrixWorldAutoUpdate = false;
      points.onBeforeRender = (r, scene, camera) => {
        size(r);
        const {trip} = w.core90, e = camera.matrixWorld.elements, y = trip.angle(w.ride.state.s);
        points.matrixWorld.makeRotationY(y).setPosition(e[12], e[13] - EYE, e[14]);
        shine(scene);
      };
      snow = made;
    }).catch(e => console.warn('[drive-snow]', e));
  }
  // 一般列車的雨絲到時速六十左右就不再變長；雪橇沒有車頂，把那個上限跟著車速放寬
  function pour(rain, v) {
    if (!rain) return;
    const {material} = rain.mesh, {uniforms} = material;
    if (!uniforms.rainReach) {
      uniforms.rainReach = {value:LINE.rain};
      material.vertexShader = material.vertexShader.replace('rainViewport.y * .016', 'rainViewport.y * rainReach').replace('uniform vec2 rainViewport;', 'uniform vec2 rainViewport; uniform float rainReach;');
      material.needsUpdate = true;
    }
    uniforms.rainReach.value = LINE.rain + (LINE.most - LINE.rain)*Math.min(1, Math.max(0, v - LINE.from)/LINE.full);
  }
  // 合成畫面那一層的車窗玻璃：水珠、霧邊，和找不到真雨刷時代畫的那一對。雪橇是露天的，開雪橇時當作沒有玻璃
  const known = new WeakMap();
  function unglaze() {
    for (const scene of w.RideEnv2?.scenes || []) {
      const n = scene.children.length;
      if (known.get(scene) === n) continue;
      known.set(scene, n);
      const glass = scene.children.find(o => o.material?.uniforms?.windowEye)?.material.uniforms.glass;
      if (!glass || known.has(glass)) continue;
      known.set(glass, 1);
      let on = glass.value;
      Object.defineProperty(glass, 'value', {get:() => wanted() ? 0 : on, set:v => { on = v; }});
    }
  }
  // 天光與日光是畫的當下才定下來的
  function shine(scene) {
    let s = seen.get(scene);
    if (!s?.hemi) { s = {}; scene.traverse(o => { if (o.isHemisphereLight) s.hemi ??= o; else if (o.isDirectionalLight) s.sun ??= o; }); seen.set(scene, s); }
    const set = (u, {r, g, b}, k) => u.value.set(r*k, g*k, b*k);
    if (s.hemi) { set(light.sky, s.hemi.color, s.hemi.intensity*.92); set(light.ground, s.hemi.groundColor, s.hemi.intensity*.62); }
    if (s.sun) set(light.sun, s.sun.color, s.sun.intensity*.5);
  }

  w.RailCrowd135 = Object.create(cast, {install:{enumerable:true, configurable:true, writable:true, value(three, trip, outside, ...rest) {
    const draw = cast.install(three, trip, outside, ...rest);
    return state => {
      draw?.(state);
      const now = performance.now(), dt = w.core90?.playing ? Math.min(.1, (now - stamp)/1000) : 0;
      stamp = now;
      if (!wanted()) { snow?.points.removeFromParent(); return; }
      unglaze();
      if (!snow) return load(three);
      if (snow.points.parent !== outside) outside.add(snow.points);
      const env = w.RideEnv?.state;
      seconds += dt;
      const v = (state.v || 0)/3.6;
      snow.update(seconds, dt, v, env?.k ?? 1, 1, Math.max(0, v - LINE.from)*LINE.blur);
      pour(outside.__tw2?.rain, v);
    };
  }}});
})();
