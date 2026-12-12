// 和陰影補丁一樣，在 esbuild 重印之後套用，換版時每個錨點必須只對到一次。
const ground = [
  // 風浪沿同一組 TM2 座標傳遞。地表雜訊仍照原來的 20.48 km 循環，避免改變田地、樹影與內陸水。
  ['const shared = { uTime:', 'const shared = { uSeaOrigin: { value: new THREE.Vector2() }, uTime:'],
  ['const drawFrame = () => {', 'const drawFrame = () => {\n  shared.uSeaOrigin.value.set(origin.e - 245760, origin.n - 2498560);'],
  ['uniform vec2 uNoise; uniform float uRange;', 'uniform vec2 uNoise; uniform vec2 uSeaOrigin; uniform float uRange;'],
  ['harbor = texture2D(tHarbor, uvM).r;', `harbor = texture2D(tHarbor, uvM).r;
  // 第一級遠景遮罩沒有外框，夾邊會把最外面 10 m 畫成同一個離岸距離。
  // 沿法線分量足夠大的方向補回半格，排除內陸水域及飽和的遠海。
  if (uSize == 5120. && abs(sd) < 80. && pond < .01) {
    vec2 halfCell = .5 / vec2(textureSize(tMask, 0));
    vec2 edge = clamp(uvM, halfCell, 1. - halfCell), d = edge - uvM;
    if (any(notEqual(d, vec2(0.)))) {
      float gap = length(d) * uSize;
      float delta = (coreM.b - textureLod(tMask, edge + 2. * d, 0.).b) * (.5 * 255. / 127.) * uRange;
      delta *= smoothstep(.8, .9, abs(delta) / max(.0001, gap));
      sd += clamp(delta, -1.5 * gap, 1.5 * gap);
    }
  } else if (uSize == 1280. && abs(sd) < 5. && pond < .01) {
    // 近岸只平順海水距離，不模糊建物與池塘。邊緣沒有鄰格資料，兩公尺內退回原值。
    vec2 r = vec2(1.6, -1.6) / uSize, border = min(vL, uSize - vL);
    float avg = textureLod(tMask, uvM + r.xx, 0.).b + textureLod(tMask, uvM - r.xx, 0.).b
              + textureLod(tMask, uvM + r, 0.).b + textureLod(tMask, uvM - r, 0.).b;
    float delta = (avg * .25 - coreM.b) * (255. / 127.) * uRange;
    sd += clamp(delta, -.85, .85) * .72 * (1. - smoothstep(2., 5., abs(sd))) * smoothstep(0., 2., min(border.x, border.y));
  }`],
  ["  float wat = max(smoothstep(-.8, .9, sd), smoothstep(.4, .62, pond));\n  vec3 gNrm =", `  if (sd > -45. && sd < 1. && vW.y < 8. && pond < .01 && harbor < .12) {
    float shore = smoothstep(-45., -16., sd) * (1. - smoothstep(3., 8., vW.y)) * (1. - smoothstep(.01, .12, harbor)) * (1. - veg) * (1. - foot);
    vec2 sandP = vec2(vW.x, -vW.z) + uSeaOrigin;
    float sandLum = dot(sat, vec3(.3, .5, .2));
    float wetEdge = smoothstep(-9., -.5, sd);
    float grain = (gN(sandP / 2.8).x - .5) * (1. - smoothstep(.7, 3., pxm)) + (gN(sandP / 11.3).x - .5);
    vec3 shingle = vec3(1.045, 1., .94) * (.145 + .28 * clamp(sandLum, .09, .43)) * (1. + .17 * grain - .32 * wetEdge);
    land = mix(land, shingle, .78 * shore * smoothstep(.075, .16, sandLum));
  }
  float wat = max(smoothstep(-.8, .9, sd), smoothstep(.4, .62, pond));
  vec3 gNrm =`],
  ['    float depth = clamp(sd / 150.', `    vec2 waveP = sd <= -.8 ? P : vec2(vW.x, -vW.z) + uSeaOrigin;
    float openWater = (1. - smoothstep(.05, .45, harbor)) * (1. - smoothstep(.01, .35, pond));
    float waveMix = smoothstep(0., 5., sd) * openWater;
    float seaLight = dot(sat, vec3(.3, .5, .2));
    vec3 seaSat = sat * mix(1., min(1., .20 / max(.001, seaLight)), waveMix);
    float depth = clamp(sd / 150.`],
  // 河湖、遠海、港池有各自的光照補丁。讓它們先套完，再限制海面影像裡的白浪亮度。
  ['  };\n  m.customProgramCacheKey = () => "land-ground-2"', '    sh.fragmentShader = fxRep(sh.fragmentShader, "wc = mix(wc, sat * 2.2,", "wc = mix(wc, seaSat * 2.2,");\n  };\n  m.customProgramCacheKey = () => "land-ground-2"'],
  ['vec2 q = gRot(P, ang) / L', 'vec2 q = gRot(waveP, ang) / L'],
  ['    float foam = (1. - smoothstep(0., 3.4, sd)) * smoothstep(.56, .9, gN(P / 1.6 + vec2(uTime * .25, 0.)).x + .3 * sin(sd * 1.4 - uTime * 1.3)) * step(0., sd) * (1. - smoothstep(.15, .6, harbor));',
    `    float foam = 0.;
    if (sd > -.65 && sd < 3.4 && harbor < .6) {
      float detail = 1. - smoothstep(.45, 2.4, pxm), froth = .20;
      if (detail > 0.) froth = mix(.20, smoothstep(.56, .9, gN(waveP / 1.6 + vec2(uTime * .25, 0.)).x + .3 * sin(sd * 1.4 - uTime * 1.3)), detail);
      foam = (1. - smoothstep(0., 3.4, sd)) * froth * smoothstep(-.65, .65, sd) * (1. - smoothstep(.15, .6, harbor));
    }
    if (sd > 1. && sd < 32. && openWater > .01 && pxm < 3.) {
      float shelf = smoothstep(1., 5., sd) * (1. - smoothstep(12., 32., sd));
      float swell = gN(waveP / 15. + vec2(uTime * .048, 0.)).x;
      float spray = gN(waveP / 2.85 + vec2(0., uTime * .15)).x;
      float crest = sin(sd * .53 + uTime * 1.14 + (swell - .5) * 2.8 + (spray - .5) * 1.1);
      foam += smoothstep(.45, .985, crest) * shelf * openWater * (.025 + .29 * spray) * smoothstep(.25, .70, .65 * swell + .35 * spray) * (1. - smoothstep(.7, 3., pxm));
    }`],
];
const tile = [
  ['function innerSkirts(mesh, h, n, step, skirt) {', 'function innerSkirts(mesh, h, n, step, skirt, coast) {'],
  ['const g = (n - 1) / 4, lines = [];\n  for (let c = 1;', 'const g = (n - 1) / 4, lines = coast ? coastSkirtLines(mesh, coast, step) : [];\n  if (!coast) for (let c = 1;'],
  ['add = lines.length * n * 2', 'add = lines.reduce((v, l) => v + (l.points?.length ?? n) * 2, 0)'],
  ['mesh.idx.length + lines.length * (n - 1) * 6', 'mesh.idx.length + (add / 2 - lines.length) * 6'],
  ['for (let k = 0; k < n; k++) {\n      const x = L.x ?? k, y = L.y ?? k,', 'for (let k = 0; k < (L.points?.length ?? n); k++) {\n      const p = L.points?.[k] ?? k, x = L.x ?? p, y = L.y ?? p,'],
  ['const g = (n - 1) / 4, force = cells ?', 'const coast = !cells && step === 40 ? coastCuts(h, n) : null;\n    const g = (n - 1) / 4, force = cells ?'],
  ["T(\"err\", () => rtinErrors(h, n, null, force))", "T(\"err\", () => rtinErrors(h, n, null, coast?.force ?? force, false, !coast))"],
  ['mesh: cells ? innerSkirts(mesh, h, n, step, skirt) : mesh', 'mesh: cells || coast ? innerSkirts(mesh, h, n, step, skirt, coast) : mesh'],
];
// 海岸的加密只指定必留點，外框仍照原來的誤差抽稀。
const terrain = [
  ['force = null, midOnly = false)', 'force = null, midOnly = false, lockEdges = true)'],
  ['if (force) {\n    const max = n - 1, blocked', 'if (force && lockEdges) {\n    const max = n - 1, blocked'],
];

export function patchLandscapeCoast(file, src) {
  const edits = file === 'main.js' ? ground : file === 'tile.worker.js' ? tile : file === 'shared/terrain.mjs' ? terrain : null;
  if (!edits) return src;
  for (const [old, replacement] of edits) {
    if (src.split(old).length !== 2) throw Error(file + ' 海岸處理入口對不到：' + old);
    src = src.replace(old, () => replacement);
  }
  return file === 'tile.worker.js' ? 'import { coastCuts, coastSkirtLines } from "../coast.mjs";\n' + src : src;
}
