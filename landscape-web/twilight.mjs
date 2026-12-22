import { solarTimeMs, sunPosition } from '../rail-3d/environment/sun.mjs';

function smooth(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// 地景座標是東、上、南。太陽與地圖使用同一天、同一分鐘和同一個觀景位置。
// 關閉日夜光影時 center 為空，沿用引擎固定的午後光線。
export function localSun(dir, center, ymd, hour, weather) {
  if (!center) return 0;
  const date = ymd.map(n => String(n).padStart(2, '0')).join('-');
  const utc = solarTimeMs(date, hour * 3600);
  if (!Number.isFinite(utc + center.lat + center.lng)) return 0;
  const { azimuth, elevation } = sunPosition(utc, center.lat, center.lng);
  const az = azimuth * Math.PI / 180, el = elevation * Math.PI / 180;
  dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));

  // 低於地平線約八度時回到夜空。跟車雨霧由原有天氣層接手。
  const low = smooth(-.145, .01, dir.y) * (1 - smooth(.095, .31, dir.y));
  return low * (1 - smooth(0, .04, weather.x)) * (1 - smooth(.04, .45, weather.y));
}

// setTime 會先重設這些值，再按本次晨昏強度調色；不在逐幀送繪時累乘。
export function applyTwilight(k, dir, sun, hemi, scene, renderer, fogBase) {
  sun.userData.twilight = k;
  if (!k) return;
  const am = dir.x >= 0;
  const blend = (c, r, g, b) => c.setRGB(c.r + k * (r - c.r), c.g + k * (g - c.g), c.b + k * (b - c.b));
  blend(sun.color, 1, am ? .55 : .36, am ? .245 : .145);
  const strength = (am ? 3.25 : 2.92) * smooth(-.021, .07, dir.y);
  sun.intensity += k * (strength - sun.intensity);
  blend(hemi.color, am ? .64 : .57, am ? .72 : .61, 1);
  blend(hemi.groundColor, .41, .28, .26);
  hemi.intensity += k * ((am ? .51 : .39) - hemi.intensity);
  scene.environmentIntensity += k * ((am ? .80 : .69) - scene.environmentIntensity);
  renderer.toneMappingExposure += k * ((am ? .98 : 1.09) - renderer.toneMappingExposure);
  // 只換底色，保留夜間城市光照亮的霧。
  scene.fog.color.sub(fogBase);
  blend(fogBase, am ? .79 : .44, am ? .48 : .28, am ? .36 : .38);
  scene.fog.color.add(fogBase);
}

// 在雨雲之前繪製晨霞和日輪，環境反射與主視角讀取同一張天空。
export function shadeTwilightSky(mat) {
  mat.uniforms.uTwilight = { value: 0 };
  mat.fragmentShader = `
uniform float uTwilight;
vec3 twilightSky(vec3 d, vec3 s) {
  float am = step(0., s.x), y = max(d.y, 0.), cs = clamp(dot(d, s), 0., 1.);
  vec3 top = mix(vec3(.032,.052,.175), vec3(.045,.157,.414), am);
  vec3 middle = mix(vec3(.44,.169,.267), vec3(.685,.316,.246), am);
  vec3 horizon = mix(vec3(.78,.26,.124), vec3(1.15,.48,.15), am);
  vec3 c = mix(top, middle, exp(-9. * max(0., y - .04)));
  c = mix(c, horizon, exp(-25. * y)) * (.49 + .51 * cs);
  float radius = length(d - s);
  float disk = 1. - smoothstep(.0056, .0076, radius);
  c += vec3(1.,.39,.103) * (.51 * pow(cs,7.) + .88 * pow(cs,88.) + .86 * pow(cs,820.));
  c += (vec3(1.,.68,.26) * (.73 * exp(-radius*48.) + .82 * exp(-radius*183.)) +
        disk * vec3(12.,9.,5.)) * smoothstep(-.015, .008, s.y);
  return c;
}
` + mat.fragmentShader.replace('gl_FragColor = vec4(c, 1.);', `
  if (uTwilight > 0.) c = mix(c, twilightSky(d, uSun), uTwilight);
  gl_FragColor = vec4(c, 1.);`);
}
