export function parseTg(params, coarse) {
  const T = coarse ? { c: 2, s: 0, d: 0 } : { c: 2, s: 1, d: 2 }, rec = coarse ? { c: 1, s: 1, d: 1 } : { c: 3, s: 2, d: 3 };
  if (params.get("tg") === "1") Object.assign(T, rec);
  else if (params.get("tg") === "0") Object.assign(T, { c: 0, s: 0, d: 0 });
  for (const [k, p, max] of [["c", "tgc", 3], ["s", "tgs", 2], ["d", "tgd", 3]]) if (params.has(p)) T[k] = Math.max(0, Math.min(max, Math.round(+params.get(p) || 0)));
  const dm = /(?:\d{4}-)?(\d{1,2})-\d{1,2}$/.exec(params.get("date") || "");
  T.month = dm ? Math.min(12, Math.max(1, +dm[1])) : new Date(Date.now() + 8 * 36e5).getUTCMonth() + 1;
  T.any = T.c + T.s + T.d > 0;
  T.gKey = T.s || T.d ? `-tg${T.s}${T.d}${T.d >= 2 ? "m" + T.month : ""}` : "";
  T.tKey = T.c ? `-tgc${T.c}` : "";
  return T;
}
import { LAND_CLASSES } from "./fx3.mjs";
const LC_RES = LAND_CLASSES.indexOf("residential").toFixed(1);
const TG_SEASON = [
  null,
  [0.3, 0.3, 0, 0.18],
  [0.15, 0.33, 0, 0.3],
  [0.06, 0.17, 0, 0.55],
  [0.04, 0.03, 0, 0.71],
  [0.04, 0, 0.1, 0.64],
  [0.1, 0, 0.4, 0.28],
  [0.3, 0.2, 0.15, 0.13],
  [0.08, 0.25, 0, 0.45],
  [0.04, 0.05, 0.04, 0.65],
  [0.08, 0, 0.35, 0.35],
  [0.4, 0, 0.15, 0.23],
  [0.62, 0.02, 0, 0.14]
];
const tgSeasonK = (m) => {
  const S = TG_SEASON[m] || TG_SEASON[12];
  let a = 0;
  return S.map((v) => (a += v).toFixed(3));
};
const needIn = (src, a, b, what) => {
  if (!src.includes(a)) throw Error(`樹與地面線（${what}）對不上：${a.slice(0, 60)}`);
  return src.replace(a, b);
};
export function tgWrapTree(mat, T) {
  if (!T.c) return;
  const ob = mat.onBeforeCompile, k0 = mat.customProgramCacheKey();
  mat.onBeforeCompile = function(sh, r) {
    ob.call(this, sh, r);
    tgTreePatch(sh, T);
  };
  mat.customProgramCacheKey = () => k0 + T.tKey;
}
function tgTreePatch(sh, T) {
  let v = sh.vertexShader, f = sh.fragmentShader;
  const ride = f.includes("varying float vTF"), gate = ride ? " * (1. - vTF)" : "";
  v = needIn(v, "#include <common>", "#include <common>\nvarying vec3 vTgP;", "樹 頂點");
  v = needIn(v, "#include <color_vertex>", `#include <color_vertex>
#ifdef USE_INSTANCING
  { vec3 tgO = instanceMatrix[3].xyz; float tgK = fract(sin(dot(tgO.xz, vec2(12.9898, 78.233))) * 43758.5453), tgK2 = fract(tgK * 7.13 + .21);
    vTgP = position + vec3(tgK * 31.7, tgK2 * 17.3, tgK * 5.1);   // 每棵樹的雜訊位移不同（同一個花紋不會每棵都一樣）
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
    vColor.rgb *= mix(vec3(1.07, 1.02, .84), vec3(.9, 1., 1.07), tgK2) * (.92 + .16 * tgK);
#endif
  }
#else
  vTgP = position;
#endif`, "樹 顏色");
  v = needIn(v, "#include <beginnormal_vertex>", `#include <beginnormal_vertex>
  { vec3 tgD = position - vec3(0., .8, 0.); tgD.y /= tgD.y > 0. ? .72 : .36; objectNormal = normalize(tgD); }`, "樹 法線");
  if (T.c >= 2) {
    f = needIn(f, "#include <common>", `#include <common>
varying vec3 vTgP;
${T.c >= 3 ? `float tgH3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float tgN3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(tgH3(i), tgH3(i + vec3(1., 0., 0.)), f.x), mix(tgH3(i + vec3(0., 1., 0.)), tgH3(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(tgH3(i + vec3(0., 0., 1.)), tgH3(i + vec3(1., 0., 1.)), f.x), mix(tgH3(i + vec3(0., 1., 1.)), tgH3(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }` : `float tgS3(vec3 p){ return .5 + .5 * sin(p.x * 2.3 + sin(p.z * 1.7) * 1.4) * sin(p.y * 2.9 + sin(p.x * 1.9) * 1.2) * sin(p.z * 2.6 + sin(p.y * 2.1) * 1.3); }   // 便宜的葉叢花紋（6 個 sin、0 次雜湊）`}`, "樹 片段");
    f = needIn(f, "#include <color_fragment>", `#include <color_fragment>
  float tgFd = (1. - smoothstep(.12, .45, length(fwidth(vTgP)) * 2.4))${gate}, tgH = .5, tgA = 1.;${T.c >= 3 ? `
  float tgF2 = 1. - smoothstep(.06, .16, length(fwidth(vTgP)) * 7.3);   // 導數（fwidth、dFdx）都在分支外取：分支裡取在手機 GPU 上是未定義行為` : ""}
  if (tgFd > .001) { ${T.c >= 3 ? `float n1 = tgN3(vTgP * 2.4), n2 = tgN3(vTgP * 7.3 + 3.1), f2 = tgF2;
    tgH = n1 * .5 + n2 * .08 * f2; tgA = (.74 + .38 * smoothstep(0., .7, abs(n1 * 2. - 1.))) * (1. + .36 * (n2 - .5) * f2);   // 凹凸＝葉團；顏色：葉團之間的凹縫暗一點（billow 柔邊）＋葉級的斑駁` : `float n1 = tgS3(vTgP * 1.6); tgH = n1 * .5; tgA = .7 + .6 * n1;`}
    diffuseColor.rgb *= mix(1., tgA, tgFd); }`, "樹 葉叢");
    f = needIn(f, "#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  vec3 tgFn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); float tgFace = abs(dot(tgFn, normalize(vViewPosition)));   // 面跟視線的夾角（側對的面導數會爆掉，留下深色細刺）
  { float tgBh = tgH * tgFd * smoothstep(.12, .35, tgFace);   // 不包分支（tgFd＝0 時 tgBh＝常數、法線不變）
    vec3 tgSx = dFdx(-vViewPosition), tgSy = dFdy(-vViewPosition), tgR1 = cross(tgSy, normal), tgR2 = cross(normal, tgSx); float tgDet = dot(tgSx, tgR1);
    normal = normalize(abs(tgDet) * normal - sign(tgDet) * (dFdx(tgBh) * tgR1 + dFdy(tgBh) * tgR2) + 1e-6);${T.c >= 3 ? `
    // 輪廓：圓滑法線幾乎垂直視線的地方（樹冠邊緣）照雜訊剪掉一些，輪廓變成不規則的葉叢
    float tgRim = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    if (tgFd > .35 && (tgRim > .8 + .6 * (tgH - .29) || tgFace < .15)) discard;   // 側對的面也丟（車頭車窗原型線 1d 同一招）
` : ""} }`, "樹 凹凸");
  }
  sh.vertexShader = v;
  sh.fragmentShader = f;
}
export function tgGroundPatch(sh, T, opt = {}) {
  if (!T.s && !T.d) return;
  let f = sh.fragmentShader;
  const need = (a, b, w) => {
    f = needIn(f, a, b, w);
  };
  const ride = f.includes("uniform float uRideNear;"), farmD = T.d >= 2 && opt.land;
  need("varying vec3 vW; varying vec2 vL;", `varying vec3 vW; varying vec2 vL;
float tgWet = 0., tgFarmK = 0.; vec3 tgBmp = vec3(0.);${T.s >= 2 ? `
vec4 tgCub(float v){ vec4 n = vec4(1., 2., 3., 4.) - v, s = n * n * n; float x = s.x, y = s.y - 4. * s.x, z = s.z - 4. * s.y + 6. * s.x; return vec4(x, y, z, 6. - x - y - z) / 6.; }
vec3 tgBic(sampler2D t, vec2 uv, vec2 ts){ vec2 c = uv * ts - .5, fx = fract(c); c -= fx; vec4 xc = tgCub(fx.x), yc = tgCub(fx.y);
  vec4 o = c.xxyy + vec2(-.5, 1.5).xyxy, s = vec4(xc.xz + xc.yw, yc.xz + yc.yw); o = (o + vec4(xc.yw, yc.yw) / s) / ts.xxyy;
  vec3 a = textureLod(t, o.xz, 0.).rgb, b = textureLod(t, o.yz, 0.).rgb, cc = textureLod(t, o.xw, 0.).rgb, d = textureLod(t, o.yw, 0.).rgb;
  float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w); return mix(mix(d, cc, sx), mix(b, a, sx), sy); }` : ""}`, "地面 全域");
  if (T.s) {
    const sm = /vec3 sat = texture2D\(tSat, uvS(, [^;]*?)?\)\.rgb;/.exec(f);
    if (!sm) throw Error("樹與地面線（地面 影像取樣）對不上：vec3 sat = texture2D(tSat, uvS…).rgb;");
    need(sm[0], `vec2 tgUv = uvS + gN(P / 19. + 7.3).yz * (2.2 / uSat.y);
  vec3 sat = texture2D(tSat, tgUv${sm[1] || ""}).rgb;${T.s >= 2 ? `
  { vec2 tgTs = vec2(textureSize(tSat, 0)); float tgPx = max(length(dFdx(vL)), length(dFdy(vL))) / (uSat.y / tgTs.x);   // 每像素幾個影像格
    if (tgPx < .9) sat = mix(tgBic(tSat, tgUv, tgTs), sat, smoothstep(.45, .9, tgPx)); }` : ""}`, "地面 影像取樣");
  }
  if (T.d) {
    need("  vec3 pave = ", `  { float tgF = (1. - smoothstep(250., 900., dist)) * (uSize < 2000. ? 1. : 0.)${ride ? " * (1. - uRideNear * (1. - smoothstep(90., 170., dist)))" : ""};
    if (tgF > .001) { vec3 tq = gN(P / 1.4 + 11.3); float tv1 = 1. - smoothstep(.25, .7, pxm / 1.4), td = (tq.x - .5) * tv1;${T.d >= 3 ? `
      vec3 tq2 = gN(P / .45 + 5.7); float tv2 = 1. - smoothstep(.25, .7, pxm / .45); td += (tq2.x - .5) * tv2 * .7;
      tgBmp = vec3(-(tq.y * tv1 * .05 / 1.4 + tq2.y * tv2 * .03 / .45), 0., tq.z * tv1 * .05 / 1.4 + tq2.z * tv2 * .03 / .45) * tgF;` : ""}
      float hd = 1. - clamp(foot * 1.5, 0., 1.); tgBmp *= hd;
      land *= 1. + td * mix(.22, .36, veg) * tgF * hd;
      land = mix(land, land * vec3(1.16, 1.08, .8), veg * smoothstep(.6, .85, can + (tq.x - .5) * .45) * .4 * tgF * hd);   // 枯黃斑：跟著既有的 can（樹冠／草地雜訊）走
    } }
  vec3 pave = `, "地面 草叢土塊");
    if (T.d >= 3) need("normal = normalize(mix(normal, normalize(mat3(viewMatrix) * gNrm), wat));", "normal = normalize(mix(normal, normalize(mat3(viewMatrix) * gNrm), wat));\nnormal = normalize(normal + mat3(viewMatrix) * tgBmp * (1. - wat));", "地面 起伏");
  }
  if (farmD) {
    const K = tgSeasonK(T.month);
    need("vec3 lCol(float c,", `// 樹與地面線：農地近景（田格跟第 121 包的色差同一套：fy、flx、fid、pr）
// 週期線照像素大小淡出（moire1204）：週期約 3.5 個像素寬以前就退成平均，不等到 Nyquist 附近才淡（折成斜網紋）
float tgGr(float x, float per, float w, float px){ return lLine((fract(x / per + .5) - .5) * per, w, px) * (1. - smoothstep(per * .1, per * .28, px)); }
vec3 tgFarm(vec3 g, vec2 Q, float fy, float flx, float fh, vec2 fid, float pr, float px, float ang, vec3 land, vec3 satL){
  float fc = 1. - smoothstep(6., 14., px); if (fc < .001) return g; float fd = 1. - smoothstep(.8, 2.5, px);   // fc：田中心影像色（遠一點也用）；fd：田的種類與細節（近處）
  vec2 cell = vec2(fract((Q.x + fh * 97.) / flx) * flx, fract(Q.y / 30.) * 30.); float edge = min(min(cell.x, flx - cell.x), min(cell.y, 30. - cell.y));
  // 整塊田一個顏色：取田中心的影像（mip 1＝20 m 平均）
  vec2 Pc = gRot(vec2((fid.x + .5) * flx - fh * 97., (fy + .5) * 30.), ang); vec3 sc = texture2D(tSat, (Pc - uNoise + uSat.x) / uSat.y, 1.).rgb; sc = sc * 3.1 / (1. + sc * 2.3);
  vec3 base = g * mix(vec3(1.), clamp(sc / max(land, vec3(.004)), vec3(.6), vec3(1.6)), .75 * fc);
  if (fd < .001) { tgFarmK = max(tgFarmK, fc); return base; }
  float n7 = gN(Q / .9 + fid * 3.7).x, fine = 1. - smoothstep(.2, .7, px), rowP = .3 + .06 * gH(fid + 2.3);
  // 稻列（沿田的長邊）：列寬約 0.12 m，比像素細時退成平均覆蓋率
  float rowL = tgGr(Q.y, rowP, .12, px), rowCov = mix(.4, rowL, 1. - smoothstep(.06, .18, px));
  vec3 green = base * vec3(.85, 1.12, .78), soil = lTint(vec3(.12, .095, .07), satL, .35) * (.85 + .3 * n7 * fine);
  vec3 c = base; float wet = 0.;
  if (pr < ${K[0]}) { c = mix(soil, base * vec3(1.08, .98, .82), .55) * (1. - .16 * lGrid(Q.y, rowP, .06, px)); }   // 休耕：土色、殘株列
  else if (pr < ${K[1]}) {   // 剛插秧：水面＋一點一點的秧苗（0.3 × 0.25 m）
    float dots = tgGr(Q.y, rowP, .1, px) * tgGr(Q.x, .25, .1, px), cov = mix(.12, dots, 1. - smoothstep(.05, .15, px));
    float sk = pow(1. - clamp(normalize(cameraPosition - vW).y, 0., 1.), 3.);   // 斜看時水面映天空（越平越亮）
    vec3 water = mix(mix(vec3(.05, .065, .068), base * .5, .35), vec3(.2, .25, .29), .2 + .55 * sk); c = mix(water, green * 1.1, cov); wet = 1. - cov; }
  else if (pr < ${K[2]}) { c = base * vec3(1.1, 1.06, .82) * (.94 + .12 * rowCov); }   // 熟成：黃綠、密
  else if (pr < ${K[3]}) { c = mix(base * vec3(.55, .62, .58), green, .55 + .45 * rowCov); wet = (1. - rowCov) * .35; }   // 生長中：稻列之間看得到一點水
  else { float fur = fract(Q.y / 1.1), band = smoothstep(.2, .3, fur) * (1. - smoothstep(.62, .72, fur)), bandV = 1. - smoothstep(.11, .31, px);   // 旱田：畦（作物）與溝（土）
    c = mix(soil, green * .95, mix(.5, band, bandV)); }
  c *= .92 + .16 * n7 * fine;
  // 田埂：田與田之間約 0.6 m 的草埂（兩塊田各畫一半），比像素細時變淡
  float ridge = lLine(edge, .6, px); c = mix(c, lTint(vec3(.06, .085, .035), satL, .4) * (.9 + .2 * n7), ridge * .9); wet *= 1. - ridge;
  tgWet = max(tgWet, wet * fd); tgFarmK = max(tgFarmK, fc);
  return mix(base, c, fd); }
// 住宅區（OSM residential；ESA 都市 urban 不用，見呼叫處）裡離建物 14 m 以上的地方不鋪柏油水泥拼塊（鄉下的住宅區多邊形常把田、空地、菜園包進去）：畫成土、草。建物遮罩上下左右各取一次
//   土色只跟低頻影像 satL（約 80 m）的色調走，不混 10 m 影像 land：街廓裡 10 m 影像的像素多半是屋頂與屋影，又跟 OSM 腳印對不齊，混進來就是建物四周一圈深色暈（12-04 八斗子）。
//   草（veg）照舊看 10 m 影像：屋頂與屋影不綠，不會被當成草。
vec3 tgOpen(vec3 g, vec2 P, float px, vec3 land, vec3 satL, float veg, vec3 lawn, float mott){
  float nk = 1. - smoothstep(4., 8., px); if (nk < .001) return g;
  vec2 uv = (P - uNoise) / uSize; float r = 14. / uSize, b = max(max(texture2D(tMask, uv + vec2(r, 0.)).r, texture2D(tMask, uv - vec2(r, 0.)).r), max(texture2D(tMask, uv + vec2(0., r)).r, texture2D(tMask, uv - vec2(0., r)).r));
  float ok = (1. - smoothstep(.05, .35, b)) * nk;
  vec3 open = lTint(vec3(.13, .11, .085), satL, .5) * (1. + .25 * mott);
  open = mix(open, lawn * mix(vec3(1.), land / max(lLum(land), .004) * lLum(lawn), .3), smoothstep(.3, .5, veg));
  return mix(g, open, ok); }
vec3 lCol(float c,`, "地面 農地函式");
    need("g *= 1. - .12 * lGrid(Q.y, .8, .3, px);", "g *= 1. - .12 * lGrid(Q.y, .8, .3, px) * (uLandV > 1.5 ? smoothstep(1.5, 6., px) : 1.);", "地面 舊田列");
    need("g *= mix(vec3(1.), tv * (.92 + .16 * gH(fid + 5.1)), .75 * (1. - smoothstep(12., 30., px))); } }", "g *= mix(vec3(1.), tv * (.92 + .16 * gH(fid + 5.1)), .75 * (1. - smoothstep(12., 30., px)));\n        g = tgFarm(g, Q, fy, flx, fh, fid, pr, px, ang, land, satL); } }", "地面 農地呼叫");
    need("  if (wat > .001) {", "  gRough = mix(gRough, .07, tgWet * landW);   // 樹與地面線：有水的田反光\n  if (wat > .001) {", "地面 水田粗糙度");
    need("  return mix(g, lawn * vec3(.85, .95, .85), pl); }", `  g = mix(g, lawn * vec3(.85, .95, .85), pl);
  // 只給 OSM 住宅區（residential）。ESA 都市（urban）不畫土色（brown-1204）：市區街廓之間建物腳印沒涵蓋的空地（永和、萬華、信義、高雄實測）整片也是這一類，畫成土色＝整片裸地；
  //   urban 照原本的柏油水泥拼塊混 30% 影像（fx3.mjs 的 lCol）。鄉下 urban 聚落邊的空地會少一點土色，取捨見交接
  if (abs(c - ${LC_RES}) < .5) g = tgOpen(g, P, px, land, satL, veg, lawn, mott);
  return g; }`, "地面 住宅區空地");
    if (opt.farm) need("float fRough = .96, fW = texture2D(tFarm, uvM).r;", "float fRough = .96, fW = texture2D(tFarm, uvM).r * (1. - tgFarmK * landW);", "地面 farm.png 讓開");
  }
  sh.fragmentShader = f;
}
