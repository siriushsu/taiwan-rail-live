// 天空和高度霧共用顏色。開泛光時兩者都在線性空間，合成時才轉 ACES，直出畫面則已轉好色。
export function setAirColor(U, fog, day, dusk, hdr) {
  const base = U.hzH, sun = U.hzZ;
  const shade = (c, dark, bright) => c + dark + (bright - dark) * day;
  const tint = (c, warm) => c + (warm - c) * dusk;
  if (hdr) {
    base.x = tint(shade(fog.r, -.004, -.107), .29);
    base.y = tint(shade(fog.g, -.004, -.074), .19);
    base.z = tint(shade(fog.b, -.003, -.022), .27);
    sun.x = tint(shade(fog.r, -.004, .264), 1.14);
    sun.y = tint(shade(fog.g, -.004, .048), .36);
    sun.z = tint(shade(fog.b, -.003, .011), .12);
    return;
  }
  base.x = tint(shade(fog.r, .033, .205), .635);
  base.y = tint(shade(fog.g, .051, .151), .55);
  base.z = tint(shade(fog.b, .078, .084), .645);
  sun.x = tint(shade(fog.r, .033, .405), 1.);
  sun.y = tint(shade(fog.g, .051, .252), .685);
  sun.z = tint(shade(fog.b, .078, .111), .415);
}

export const AIR_GLSL = `
// 積分高度霧以外，斜看數公里的低地有一層較濃的水氣。越接近山稜、近景與俯視時越淡。
vec4 landAir(float distanceM, float vertical, float elevation, float layer, float facing, vec4 farColor, vec3 sunColor) {
  float low = 1. - smoothstep(80., 1050., elevation);
  float path = smoothstep(420., 2700., distanceM) * (1. - smoothstep(.22, .63, abs(vertical)));
  float k = path * (.14 + .68 * low) * smoothstep(.06, .46, farColor.b);
  float thickness = farColor.w * distanceM * clamp(layer, 0., 4.) * (1. + k);
  float s = max(0., facing); s *= s;
  return vec4(mix(farColor.rgb, sunColor, s * (.55 + .45 * s)), 1. - exp(-thickness));
}
`;

export function shadeHorizon(mat, U, mainCamera) {
  mat.uniforms.airFar = { value: U.hzH };
  mat.uniforms.airSun = { value: U.hzZ };
  // 同一份天空材質還會在更新環境貼圖時被立方相機拿去畫。那裡要保留原有的入射光。
  mat.uniforms.airView = { value: false };
  mat.onBeforeRender = (_, scene, camera) => { mat.uniforms.airView.value = camera === mainCamera; };
  // three 的上方是 y，地面和原生著色器使用 z 朝上。兩個向量一起換軸保持夾角。
  mat.fragmentShader = `uniform vec4 airFar, airSun; uniform bool airView;
vec3 landSky(vec3 ray, vec3 sun, vec3 farColor, vec3 sunColor) {
  float s = max(0., dot(ray, sun)); s *= s;
  vec3 horizon = mix(farColor, sunColor, s * (.55 + .45 * s));
  #ifdef TONE_MAPPING
    vec3 upper = mix(vec3(.018, .032, .085), vec3(.26, .54, .87), smoothstep(-.14, .16, sun.z));
  #else
    vec3 upper = mix(vec3(.0015, .003, .012), vec3(.032, .165, .64), smoothstep(-.14, .16, sun.z));
  #endif
  return mix(horizon, upper, 1. - exp(-6.2 * max(0., ray.z)));
}
` + mat.fragmentShader.replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
if (airView && d.y < .235) {
  float band = (1. - smoothstep(.035, .235, d.y)) * (1. - wLook.y)${mat.uniforms.uTwilight ? ' * (1. - .87 * uTwilight)' : ''};
  float disc = smoothstep(.9975, .99994, dot(d, uSun)) * smoothstep(-.09, .03, uSun.y);
  float moon = smoothstep(.998, .9999, dot(d, uMoon)) * uNight;
  vec3 skyBand = landSky(d.xzy, uSun.xzy, airFar.rgb, airSun.rgb);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, skyBand, band * (1. - max(disc, moon)));
}`);
}
