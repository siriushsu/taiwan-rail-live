export const SH_ITEMS = {
  hb: "港內水：底色改成深灰綠（原本離岸近＝淺水青藍）、不混衛星影像的亮色（漁船、浮筏的白斑），浪照海、只是更平",
  lk: "內陸水（湖、池、魚塭、河）：底色壓暗、照影像的色相；浪長加到 9 m；風吹過的一片一片明暗（反光有變化）；岸邊倒影變暗；池與池之間粗糙度不同",
  amb: "夜間城市環境光：天光（光害）與被路燈照亮的地面反射，照到牆、樹、地面；強度跟鏡頭所在城市的光害（cityGlow）走。只改半球光的顏色與強度，每像素不多算",
  pool: "路燈光圈：每盞大小、亮度不同；燈色跟那一盞路燈（光點）同一色（鈉燈、暖白、白光）；中心亮、外圈長尾，相鄰的連成一條亮帶",
  gamb: "夜間地面光：照夜燈圖（道路的燈）在路旁、廣場、地標周圍鋪一層柔光，不再只靠建物腳印（m82r 之後高雄蓬萊、大義一帶變暗的原因）",
  haze: "夜間城市光害霧：城市裡的霧濃一點、顏色是光害色，遠處一層暖灰、近景不變；拉遠（3～8 km）漸回原本"
};
export const SH_TIER = {
  hb: { lo: "全做（只換常數，每像素多 1 次 mix）", mid: "同 lo", hi: "同 lo" },
  lk: { lo: "只換底色與浪長（手機原本走海的畫法：池子是淺水青藍、70 m 長浪）", mid: "＋風吹明暗（每個水面像素多 1 次雜訊）＋岸邊倒影變暗（用既有的池子遮罩，0 次取樣）", hi: "＋倒影看對岸（多 1 次遮罩取樣）＋池與池粗糙度不同（多 1 次雜訊）" },
  amb: { lo: "全做（0 每像素成本）", mid: "同 lo", hi: "同 lo" },
  pool: { lo: "只有燈色與亮度變化（大小不變＝填像素不變；光圈頂點多 1 次取樣）", mid: "＋大小變化（面積平均不變）＋中心亮外圈長尾", hi: "＋整體放大 1.35 倍（面積約 1.8 倍，相鄰連成一片）" },
  gamb: { lo: "不畫", mid: "2 次夜燈圖取樣（只在晚上、地面、離鏡頭 2.5 km 內）", hi: "4 次取樣（較圓）" },
  haze: { lo: "全做（0 每像素成本）", mid: "同 lo", hi: "同 lo" }
};
export const SH_ALL = Object.keys(SH_ITEMS);
export function parseShade(params, coarse = false) {
  const raw = (params.has("sh3") ? params.get("sh3") : "all").split(",").map((s) => s.trim()).filter(Boolean), on = {};
  for (const k of SH_ALL) on[k] = raw.includes("all") ? !raw.includes("-" + k) : raw.includes(k);
  const qs = params.get("sh3q"), q = qs === "lo" ? 1 : qs === "mid" ? 2 : qs === "hi" ? 3 : coarse ? 1 : 3;
  if (q < 2) on.gamb = false;
  const any = SH_ALL.some((k) => on[k]);
  const num = (k, d) => {
    const v = params.get("sh3" + k);
    return v != null && v !== "" && isFinite(+v) ? +v : d;
  };
  return { on, q, any, num, key: any ? "-sh3" + SH_ALL.filter((k) => on[k]).join("") + q : "" };
}
const rep = (src, a, b) => {
  if (!src.includes(a)) throw Error("水面夜景線（sh3）著色器對不上：" + a.slice(0, 70));
  return src.replace(a, b);
};
const f = (x) => (+x).toFixed(4);
export function shadeGroundPatch(sh, S, { riverOn = false, nightFar = false } = {}) {
  const { on, q, num } = S;
  if (!on.hb && !on.lk && !(on.gamb && nightFar)) return;
  let s = sh.fragmentShader;
  s = rep(s, "float wat = max(smoothstep(-.8, .9, sd), smoothstep(.4, .62, pond));", "float wat = max(smoothstep(-.8, .9, sd), smoothstep(.4, .62, pond));\n  float sRefl = 1.;");
  if (on.hb || on.lk) {
    let pre = "\n    float sInl = 1. - smoothstep(-.8, .9, sd);   // 內陸水（跟第 21 包的 inl 同一條式子）\n";
    if (on.hb) pre += `    { // sh3 hb：港內水（tHarbor）＝海的畫法、但當成中等水深（港區有浚深，不是淺灘的青藍），往灰綠偏、彩度降；影像只拿色相、亮度封頂（漁船、浮筏不會變白斑）
      float sHb = harbor * (1. - sInl);
      vec3 hbC = mix(mix(vec3(.035, .17, .19), vec3(.006, .04, .085), ${f(num("hbd", 0.85))}), vec3(${f(num("hbr", 0.032))}, ${f(num("hbg", 0.055))}, ${f(num("hbb", 0.04))}), ${f(num("hbm", 0.25))});
      vec3 hbS = sat * min(1., ${f(num("hbs", 0.055))} / max(dot(sat, vec3(.3, .5, .2)), .001));
      wc = mix(wc, mix(hbC, hbS, .25), sHb); calm = mix(calm, max(calm, .2), sHb); }
`;
    if (on.lk) {
      pre += `    float sLk = sInl * (1. - smoothstep(${f(num("lkv0", 0.12))}, ${f(num("lkv1", 0.2))}, dot(sat, vec3(.3, .5, .2))));   // 河床、河道（影像亮度高：礫灘、沙洲）不算：維持正式的樣子；湖、池、魚塭的水面影像暗（亮度 < .12）
    vec3 lkC = mix(vec3(.03, .045, .026), sat * 1.6, .45); lkC *= min(1., ${f(num("lkl", riverOn ? 0.085 : 0.06))} / max(dot(lkC, vec3(.3, .5, .2)), .001));   // sh3 lk：內陸水底色（照影像色相、亮度封頂；電腦這份是自發光的底色）
    wc = mix(wc, lkC, sLk); calm = mix(calm, ${f(num("lkc", 0.6))}, sLk);
`;
      if (q >= 2) pre += `    float sWind = smoothstep(.3, .75, gN(P / ${f(num("lkw", 38))} + vec2(uTime * .012, -uTime * .008)).x);   // 風吹過的一片一片（cat's paw）：浪大一點、反光碎一點
    calm = mix(calm, calm * mix(${f(num("lkw0", 0.2))}, ${f(num("lkw1", 3.2))}, sWind), sLk);
`;
    }
    s = rep(s, "    vec2 grad = vec2(0.); float lost = 0.;", pre + "    vec2 grad = vec2(0.); float lost = 0.;");
    if (on.lk) {
      s = riverOn ? rep(s, "L = mix(70., 3.2, inl) * pow(.42, fi)", `L = mix(70., ${f(num("lkL", 9))}, sLk) * pow(.42, fi)`) : rep(s, "L = 70. * pow(.42, fi)", `L = mix(70., ${f(num("lkL", 9))}, sLk) * pow(.42, fi)`);
      let post = "";
      if (q >= 2) post += `    gRough = mix(gRough, gRough + .05 * sWind, sLk * wat);
    sRefl = mix(1., 1. - ${f(num("lkd", 0.55))} * (1. - smoothstep(.62, .97, pond)), sLk * wat);   // 岸邊那一圈（池子遮罩的邊）倒影是岸上的樹與堤，反光暗一點
`;
      if (q >= 3) post += `    { vec2 hv = vW.xz - cameraPosition.xz; vec2 hd = normalize(vec2(hv.x, -hv.y) + 1e-4);   // 往鏡頭反方向（對岸）看 28 m 是不是岸：是的話這裡映的是岸上的東西
      float far2 = 1. - smoothstep(.2, .85, texture2D(tMask, clamp((vL + hd * ${f(num("lkb", 28))}) / uSize, .001, .999)).g);
      sRefl *= mix(1., 1. - .5 * far2, sLk * wat);
      gRough = mix(gRough, gRough + .14 * smoothstep(.45, .8, gN(P / 38. + 71.3).x), sLk * wat); }   // 池與池粗糙度不同（有打水車的池子不像鏡子）
`;
      if (post) s = rep(s, "  }\n  diffuseColor.rgb = gCol;", post + "  }\n  diffuseColor.rgb = gCol;");
      if (q >= 2) s = rep(s, "#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n  material.specularColor *= sRefl; material.specularF90 *= sRefl;");
    }
  }
  if (on.gamb && nightFar) {
    const taps = q >= 3 ? "g = (texture2D(tNightR, nuv + d).r + texture2D(tNightR, nuv - d).r + texture2D(tNightR, nuv + vec2(d.x, -d.y)).r + texture2D(tNightR, nuv - vec2(d.x, -d.y)).r) * .25;" : "g = (texture2D(tNightR, nuv + d).r + texture2D(tNightR, nuv - d).r) * .5;";
    s = rep(s, "#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (uNight > 0. && uSize < 2000.) { float gF = 1. - smoothstep(${f(num("gad0", 900))}, ${f(num("gad1", 2500))}, dist);
    if (gF > 0.) { vec2 nuv = (vL + uNightRo.xy) / uNightRo.z, d = vec2(${f(num("gar", 9))}) / uNightRo.z; float g = 0.; ${taps}
      totalEmissiveRadiance += vec3(1., .74, .5) * ${f(num("gak", 0.15))} * g * g * gF * (1. - wat) * (1. - smoothstep(.3, .7, foot)) * uNight; } }`);
  }
  sh.fragmentShader = s;
}
const AMB = { sky: null, gnd: null };
export function shadeAmb(S, hemi, base, night, U) {
  if (!S.on.amb || !base) return;
  if (!AMB.sky) {
    AMB.sky = hemi.color.clone().setRGB(0.55, 0.58, 0.63);
    AMB.gnd = hemi.color.clone().setRGB(0.8, 0.78, 0.74);
  }
  const u0 = S.num("ambu", 0.15), k = night * (u0 + (1 - u0) * U);
  hemi.intensity = base.i + S.num("ambk", 0.1) * k;
  hemi.color.copy(base.c).lerp(AMB.sky, Math.min(1, k * 1.2));
  hemi.groundColor.copy(base.g).lerp(AMB.gnd, Math.min(1, k * 1.2));
}
export function hazeFactor(S, night, U, dist) {
  if (!S.on.haze) return 1;
  const t = Math.min(1, Math.max(0, (dist - 3e3) / 5e3)), fade = 1 - t * t * (3 - 2 * t);
  return 1 + S.num("hzk", 2.5) * night * (0.3 + 0.7 * U) * fade;
}
export const poolHash = (x, y) => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
export function poolScale(S, x, y) {
  if (S.q < 2) return 1;
  const h = poolHash(x * 0.71 + 3.3, y * 1.37 + 9.1), v = 0.78 + 0.44 * h;
  return v * (S.q >= 3 ? S.num("plz", 1.35) : 1);
}
export function poolShaders(S, LAMP_RGB_GLSL) {
  const big = S.q >= 3 ? S.num("plz", 1.35) : 1, kk = 1 / big;
  return {
    vertexShader: `varying vec2 vQ; varying vec3 vC; varying float vF; varying float vB; uniform float uFog;
uniform sampler2D tNightR; uniform vec3 uNightRo; uniform float uNightK;
${LAMP_RGB_GLSL}
void main(){ vQ = uv * 2. - 1.; vec2 road = instanceColor.xy; float tone = instanceColor.z;
  if (uNightK > .5) { vec2 nu = (road + uNightRo.xy) / uNightRo.z; if (nu.x > 0. && nu.y > 0. && nu.x < 1. && nu.y < 1.) { vec2 ng = texture2D(tNightR, nu).rg; if (ng.r > .1) tone = ng.g; } }
  vec2 o = instanceMatrix[3].xz; float h = fract(sin(dot(o, vec2(12.9898, 78.233))) * 43758.5453);
  vC = lampRGB(tone) * vec3(1., .96, .92); vB = mix(.72, 1.25, h);
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); float d = -mv.z; vF = exp(-d * d * uFog * uFog); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uNight; uniform float uK; varying vec2 vQ; varying vec3 vC; varying float vF; varying float vB;
void main(){ float r2 = dot(vQ, vQ); if (r2 > 1.) discard; float a = (1. - r2); a *= a;${S.q >= 2 ? `
  a *= .42 + .9 * exp(-r2 * 7.) * ${f(kk)};   // 中心亮、外圈長尾` : ""}
  gl_FragColor = vec4(vC * a * uK * vB * uNight * vF, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
  };
}
