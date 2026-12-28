// 河水兩件事，都在地面著色器裡做，不動圖磚與地形：
// 一、圖磚的海岸線會沿河道畫進內陸，河口段被當成海（深藍、有白浪），跟上游的河在橋下硬接。伸進陸地的那幾段改畫成河，近出海口才漸漸變成海。
// 二、水面跟岸邊本來是同一個平面。順著視線往下找低 DROP 公尺的水面，先碰到對岸的就畫成岸壁。
import * as T from './engine/vendor/three.module.js';

const WEST = 138240, SOUTH = 2414080, WIDE = 220160, TALL = 389120;   // inland-water.png 的範圍，同 scripts/build_landscape_inland_water.mjs
const DROP = 2.4, TINT = .5;
const tInland = { value: new T.TextureLoader().load(new URL('./inland-water.png', import.meta.url).href) };
tInland.value.generateMipmaps = false;
tInland.value.minFilter = T.LinearFilter;

// 河口段的海跟上游的河是兩塊相鄰的面，交界各只蓋到一半；把兩邊加起來算，接縫才不會露出一條地面
const GLSL = `uniform sampler2D tInland;
float riverCover(float sd, float pond, float river) { return max(pond, river * (clamp(.5 + sd / 8., 0., 1.) + pond)); }
float riverAt(vec3 q, float range) { return min(1., q.g + clamp(.5 + (q.b * 255. - 128.) / 127. * range / 8., 0., 1.)); }
float riverWater(float sd, float pond, float river) { return max(max(smoothstep(-.8, .9, sd), smoothstep(.4, .62, pond)), smoothstep(.58, .74, riverCover(sd, pond, river)) * river); }
`;
const swap = (s, from, to) => {
  if (!s.includes(from)) throw Error('河水著色器對不上：' + from.slice(0, 60));
  return s.replaceAll(from, to);
};

// 要排在其他水面補丁後面，它們各自的式子才都換得到
export function riverGround(sh) {
  sh.uniforms.tInland = tInland;
  let s = GLSL + sh.fragmentShader;
  if (s.includes('1. - smoothstep(-.8, .9, sd)')) s = swap(s, '1. - smoothstep(-.8, .9, sd)', 'max(1. - smoothstep(-.8, .9, sd), river)');
  s = swap(s, 'float wat = max(smoothstep(-.8, .9, sd), smoothstep(.4, .62, pond));', `float river = sd > -6. ? textureLod(tInland, (vec2(vW.x, -vW.z) + uSeaOrigin + vec2(${245760 - WEST}., ${2498560 - SOUTH}.)) / vec2(${WIDE}., ${TALL}.), 0.).r * (1. - smoothstep(.05, .45, harbor)) : 0.;
  float wat = riverWater(sd, pond, river), wetK = riverCover(sd, pond, river);
  float sunk = smoothstep(.5, .9, wat) * max(smoothstep(.4, .62, pond), river) * (1. - smoothstep(.02, .2, harbor)) * (1. - smoothstep(1.2, 3., pxm));
  if (sunk > .01 && uSize < 2000.) {
    vec3 ray = (vW - cameraPosition) / dist;
    vec2 go = vec2(ray.x, -ray.z) * ${DROP} / max(-ray.y, .12);
    float wall = 0., high = 0.;
    for (int i = 1; i < 3; i++) {
      vec3 q = textureLod(tMask, clamp((vL + go * float(i) * .5) / uSize, .001, .999), 0.).rgb;
      high = wall; wall = 1. - riverWater((q.b * 255. - 128.) / 127. * uRange, q.g, river);
    }
    wall *= sunk;
    land = mix(land, vec3(.135, .118, .085) * (.45 + .75 * high) * (.8 + .4 * gN(P / 2.3).x), wall);
    wat *= 1. - wall;
  }`);
  s = swap(s, 'float openWater = (1. - smoothstep(.05, .45, harbor)) * (1. - smoothstep(.01, .35, pond));', 'float openWater = (1. - smoothstep(.05, .45, harbor)) * (1. - smoothstep(.01, .35, pond)) * (1. - river);');
  s = swap(s, 'float waveMix = ', 'opn = mix(opn, smoothstep(2500., 5000., dist), river);\n    float waveMix = ');
  s = swap(s, 'float depth = clamp(sd / 150., 0., 1.), calm = mix(.3, 1., smoothstep(4., 140., sd))', 'float depth = clamp(sd / 150., 0., 1.) * (1. - river), calm = mix(.3, 1., smoothstep(4., 140., sd) * (1. - river))');
  s = swap(s, 'foam = (1. - smoothstep(0., 3.4, sd))', 'foam = (1. - river) * (1. - smoothstep(0., 3.4, sd))');
  // 河色幾乎全取自衛星影像，從上面看跟砂地分不開：水面帶一點藍綠，影像亮的礫石灘不動
  s = swap(s, '    float foam = 0.;', `    float satL = dot(sat, vec3(.3, .5, .2));
    wc = mix(wc, vec3(.030, .080, .092) * (.7 + 2.4 * satL), ${TINT} * max(1. - smoothstep(-.8, .9, sd), river) * (1. - smoothstep(.16, .30, satL)));
    float foam = 0.;`);
  if (s.includes('uFsSea * smoothstep(40., 150., sd)')) s = swap(s, 'uFsSea * smoothstep(40., 150., sd)', 'uFsSea * smoothstep(40., 150., sd) * (1. - river)');
  if (s.includes('smoothstep(.62, .97, pond)')) s = swap(s, 'smoothstep(.62, .97, pond)', 'smoothstep(.62, .97, wetK)');
  // 水面映對岸的那段，河口也要認得自己是水
  s = s.replace(/texture2D\(tMask, (clamp\(\(vL \+ hd \* [\d.]+\) \/ uSize, \.001, \.999\))\)\.g/, (_, uv) => `riverAt(texture2D(tMask, ${uv}).rgb, uRange)`);
  sh.fragmentShader = s;
}
