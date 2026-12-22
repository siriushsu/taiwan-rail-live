// node scripts/verify_landscape_twilight.mjs
// 只讀專案內模組。驗證光線數值與著色器組裝，實際 WebGL 編譯及像素另由瀏覽器驗收。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from '../landscape-web/engine/vendor/three.module.js';
import { NIGHT_SKY_GLSL, NIGHT_SKY_GLOW_GLSL } from '../landscape-web/engine/shared/night-sky.mjs';
import { applyTwilight, localSun, shadeTwilightSky } from '../landscape-web/twilight.mjs';
import { shadeRainSky } from '../landscape-web/follow-rain.mjs';
import { shadeHorizon } from '../landscape-web/atmosphere.mjs';
import { sunPosition } from '../rail-3d/environment/sun.mjs';
import { createWenhuMaterial } from '../rail-3d/assets/wenhu-v1/wenhu.js';
import { installTrainLighting, sampleTrainSun, setTrainSun } from '../rail-3d/integration/train-lighting.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-9, a + ' 與預期 ' + b + ' 不符');
const coast = { lat: 22.50545, lng: 120.95858 };
const places = [coast, { lat: 25.04, lng: 121.53 }, { lat: 22.63, lng: 120.30 }];
const winter = [2026,12,19], clear = { x: 0, y: 0 };
const dir = new THREE.Vector3();

// 獨立以 UTC 算出台北時間，避免本機時區、曆日或跨午夜循環出錯。
for (const center of places) for (const hour of [-1,0,6.8,12,16.92,24,30.8]) {
  localSun(dir, center, winter, hour, clear);
  const utc = Date.UTC(2026,11,18,16) + (Math.round(hour*3600) + 86400) % 86400 * 1000;
  const ref = sunPosition(utc, center.lat, center.lng);
  close(dir.length(), 1);
  close(Math.asin(dir.y)*180/Math.PI, ref.elevation);
  close((Math.atan2(dir.x,-dir.z)*180/Math.PI+360)%360, ref.azimuth);
}
let samples = 0;
for (const center of places) for (const date of [[2026,3,20],[2026,6,21],[2026,9,20],winter]) {
  let last = 0;
  const peaks = [];
  for (let minute=0; minute<1440; minute++) {
    const k = localSun(dir, center, date, minute/60, clear);
    assert.ok(k>=0 && k<=1 && Math.abs(k-last)<.05, '晨昏強度每分鐘應平滑變化');
    if (minute===0 || minute===720) assert.equal(k,0);
    if (k===1 && last!==1) peaks.push(Math.sign(dir.x));
    last = k;
    samples++;
  }
  assert.deepEqual(peaks,[1,-1], '每日東方晨光、西方暮色各一段');
}
console.log('通過台北時區、跨午夜、三地四季與晨昏方向，共', samples, '個逐分鐘樣本');

const dawn = 6.8, dusk = 16.92;
const weight = (hour,weather=clear) => localSun(dir, coast, winter, hour, weather);
assert.equal(weight(dawn),1);
const east = dir.clone();
for (const weather of [{x:.02,y:0},{x:0,y:.23}]) {
  const k = weight(dawn,weather);
  assert.ok(k>0 && k<1);
}
for (const weather of [{x:.3,y:0},{x:0,y:.8}]) assert.equal(weight(dawn,weather),0);
assert.ok(dir.equals(east), '天氣不應移動太陽');
dir.set(0,1,0);
assert.equal(localSun(dir,null,winter,dawn,clear),0);
assert.deepEqual(dir.toArray(),[0,1,0], '關閉日夜光影時保留引擎方向');

const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight();
function draw(hour, weather=clear) {
  // 與 setTime 相同，每次先重置基礎色、曝光和環境光，重用燈光物件。
  const k = weight(hour,weather);
  sun.color.setRGB(1,1,1); sun.intensity=2;
  hemi.color.setRGB(1,1,1); hemi.groundColor.setRGB(.4,.4,.4); hemi.intensity=.5;
  const fog = new THREE.Color(.34,.4,.5), scene = {fog:{color:fog.clone().addScalar(.03)},environmentIntensity:.9};
  const renderer = {toneMappingExposure:1};
  applyTwilight(k,dir,sun,hemi,scene,renderer,fog);
  assert.equal(sun.userData.twilight,k);
  scene.fog.color.clone().sub(fog).toArray().forEach(v=>close(v,.03));
  return [sun.color.g,hemi.color.g,fog.r,renderer.toneMappingExposure,scene.environmentIntensity,sun.intensity];
}
const morning = draw(dawn), evening = draw(dusk);
assert.ok(morning[0]>evening[0] && morning[1]>evening[1] && morning[2]>evening[2]);
for (const sample of [draw(12),draw(23),draw(dusk,{x:.2,y:.7})]) assert.deepEqual(sample,[1,1,.34,1,.9,2]);
assert.deepEqual(draw(dawn),morning, '離開夜間和雨霧後能恢復晨光');
console.log('通過天氣衰減、關閉日照、色溫、城市霧光與恢復檢查');

const engine = read('landscape-web/engine/main.js'), site = read('landscape-web/site.js');
assert.match(read('index.html'), /sunlightOn:\s*\(\)\s*=>\s*sunlightEnabled/);
// trees 是引擎的圖磚取樣密度，退回原樹只切換近景樹冠。
assert.ok(read('index.html').includes("if (LANDSCAPE_Q.get('trees') === '0') extra.canopy = '0'"));
assert.ok(engine.includes('const canopyOn = params.get("canopy") !== "0";'));
assert.match(site,/sunlightOn\(\)\s*\?\s*map\.getCenter\(\)/);
assert.match(engine,/localSun\(sunDir,\s*H\.sunCenter\(\),\s*twDate\(\),\s*h,\s*skyMat\.uniforms\.wLook\.value\)/);
assert.ok(engine.indexOf('applyLight(FX2,') >= 0 && engine.indexOf('applyTwilight(twilight.value') > engine.indexOf('applyLight(FX2,'));

// 僅執行引擎的天空材質組裝段，讓上游變更插入點或套用順序時，離線測試也會失敗。
const start = engine.indexOf('const skyMat = new THREE.ShaderMaterial(');
const end = engine.indexOf('let skyNightProg',start);
assert.ok(start>=0 && end>start, '找不到天空材質的組裝段落');
const SKY_GLSL = engine.match(/const SKY_GLSL = \x60([^\x60]+)\x60;/)?.[1];
assert.ok(SKY_GLSL);
for (const enabled of [true,false]) for (const NSKY of [true,false]) for (const fog of [true,false]) {
  const params = new URLSearchParams(enabled?'':'twilight=0');
  const {skyMat,skyDayFS,skyNightFS} = runInNewContext(engine.slice(start,end)+'\n;({skyMat,skyDayFS,skyNightFS})',{
    THREE, params, SKY_GLSL, NSKY, NIGHT_SKY_GLSL, NIGHT_SKY_GLOW_GLSL,
    sunDir:dir, moonDir:null, moonSun:null, FX2:{fog}, FX2U:{}, camera:null,
    shadeTwilightSky, shadeRainSky, shadeHorizon
  });
  assert.equal(skyMat.uniforms.uTwilight?.value, enabled?0:undefined);
  assert.ok(skyMat.uniforms.wLook);
  assert.equal(skyDayFS!==skyNightFS,NSKY);
  for (const fs of [skyDayFS,skyNightFS]) {
    assert.equal(fs.includes('nightSky(c, d,'),NSKY);
    assert.equal(fs.includes('airView'),fog);
    assert.ok(fs.includes('vec3 clouds=mix'));
    if (!enabled) { assert.doesNotMatch(fs,/uTwilight|twilightSky/); continue; }
    assert.equal(fs.split('uniform float uTwilight;').length,2);
    const effect = fs.indexOf('twilightSky(d, uSun)');
    assert.ok(effect>fs.indexOf('void main()') && effect<fs.indexOf('vec3 clouds=mix'));
    if (fog) assert.match(fs,/float band = [^;]*uTwilight/);
  }
}
console.log('通過晨昏、夜空與高度霧八種組合，含停用後的原版天空');

assert.match(site,/ground\.sun\.twilight\s*=\s*sun\.userData\.twilight/);
const train = createWenhuMaterial(THREE);
installTrainLighting(train,THREE);
assert.match(train.fragmentShader,/if\(trainTwilight>0\.\)/);
assert.ok(train.fragmentShader.indexOf('if(trainTwilight') < train.fragmentShader.indexOf('lit=mix(lit,body*shade,exposure)'));
const light = {};
sampleTrainSun(light,sun,[1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,1]);
light.twilight = sun.userData.twilight;
for (const source of [light,null,light,{...light,twilight:0},light]) {
  setTrainSun([train],source,dir);
  assert.equal(train.uniforms.trainTwilight.value,source===light?1:0);
  if (!source) assert.equal(train.uniforms.trainSun.value.w,-1);
}
console.log('通過列車受光、隧道混合順序、離開地景及重啟檢查');
