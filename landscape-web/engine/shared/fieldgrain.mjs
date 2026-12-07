export function parseFg(params, coarse) {
  const on = !coarse && params.get("fg") !== "0";
  return { on, key: on ? "-fg1" : "" };
}
const needIn = (src, a, b, what) => {
  if (!src.includes(a)) throw Error(`田紋線（${what}）對不上：${a.slice(0, 70)}`);
  return src.replace(a, b);
};
export function fgGroundPatch(sh, FG, opt = {}) {
  if (!FG.on || !opt.farmD) return;
  let f = sh.fragmentShader;
  for (const a of [
    "vec3 g = lTint(vec3(.065, .085, .03), satL, .8)",
    "vec3 lf = land * clamp(lg * 1.35 / max(lLum(land), 1e-3), .55, 1.); g = mix(g, lf, .45);",
    "vec3 tv = pr < .16 ? vec3(1.42, 1.13, .9) : pr < .3 ? vec3(.8, .9, .97) : pr < .52 ? vec3(1.16, 1.1, .8) : pr < .78 ? vec3(.84, .95, .8) : vec3(1.);",
    "g *= mix(vec3(1.), tv * (.92 + .16 * gH(fid + 5.1)), .75 * (1. - smoothstep(12., 30., px)));",
    "vec3 base = g * mix(vec3(1.), clamp(sc / max(land, vec3(.004)), vec3(.6), vec3(1.6)), .75 * fc);"
  ]) if (!f.includes(a)) throw Error("田紋線（照抄的田底色）對不上：" + a.slice(0, 70));
  const need = (a, b, w) => {
    f = needIn(f, a, b, w);
  };
  need("float tgWet = 0., tgFarmK = 0.;", "float tgWet = 0., tgFarmK = 0., fgV = 0., fgA = 0.; vec4 fgDP = vec4(0.);", "全域");
  need("pxm = max(length(dFdx(P)), length(dFdy(P)));", "pxm = max(length(dFdx(P)), length(dFdy(P))); fgDP = vec4(dFdx(P), dFdy(P));", "導數");
  need(
    "float n7 = gN(Q / .9 + fid * 3.7).x, fine = 1. - smoothstep(.2, .7, px), rowP = .3 + .06 * gH(fid + 2.3);",
    `float n7 = gN(Q / .9 + fid * 3.7).x, fine = 1. - smoothstep(.2, .7, px), rowP = .3 + .06 * gH(fid + 2.3);
  // 田紋線 1204（一）：近處的田底色改成整塊一色。原本 base＝g×（田中心影像÷這個像素的影像），但 g 裡只混了 45% 的影像（fx3 lCol 農地），
  //   除下去等於把 10 m 影像（含 tgs 推歪）與 main.js 的 can 樹冠雜訊「反過來」疊回田裡＝一塊塊暗斑。這裡改用低頻影像 satL（約 80 m）算同一條式子，
  //   田跟田的差別仍來自田中心影像 sc；照田細節 fd 淡入（遠處 fd＝0，跟現在一樣）。0 次取樣、約 25 個算術
  vec3 fgL3 = satL * 3.1 / (1. + satL * 2.3), fg0 = lTint(vec3(.065, .085, .03), satL, .8);
  vec3 fgT = pr < .16 ? vec3(1.42, 1.13, .9) : pr < .3 ? vec3(.8, .9, .97) : pr < .52 ? vec3(1.16, 1.1, .8) : pr < .78 ? vec3(.84, .95, .8) : vec3(1.);
  fgT = mix(vec3(1.), fgT * (.92 + .16 * gH(fid + 5.1)), .75);
  vec3 fgB = mix(fg0, fgL3 * clamp(lLum(fg0) * 1.35 / max(lLum(fgL3), 1e-3), .55, 1.), .45) * fgT * mix(vec3(1.), clamp(sc / max(fgL3, vec3(.004)), vec3(.6), vec3(1.6)), .75);
  // 亮度對齊：原本 base 是「田中心影像÷每個像素的影像」，影像（與 can 樹冠雜訊）有起伏時平均會偏亮（1/x 是凸函數），綠的田偏得多（can 只疊在植生上）；
  //   實拍量到近處田平均暗約 4～12%、偏藍一點（sRGB），補一個跟田中心綠度走的增益（試兩輪定的），遠近接起來不會一圈暗
  float fgVg = smoothstep(.05, .2, (sc.g - max(sc.r, sc.b)) / (sc.r + sc.g + sc.b + .002));
  base = mix(base, fgB * (1.1 + .08 * fgVg) * vec3(1.02, 1.01, .97), fd);
  // 田紋線 1204（二）：沿田長邊的條紋（列束、機械行走帶、長條帶），照兩個方向的像素大小各自淡出
  vec2 fgAl = vec2(cos(ang), sin(ang)), fgAc = vec2(-fgAl.y, fgAl.x);
  float pxA = max(length(vec2(dot(fgAc, fgDP.xy), dot(fgAc, fgDP.zw))), 1e-4), pxL = max(length(vec2(dot(fgAl, fgDP.xy), dot(fgAl, fgDP.zw))), 1e-4);
  float vA = (1. - smoothstep(.06, .15, pxA)) * (1. - smoothstep(2.4, 6., pxL)), vB = (1. - smoothstep(.18, .45, pxA)) * (1. - smoothstep(6., 15., pxL)), vM = (1. - smoothstep(.45, 1.1, pxA)) * (1. - smoothstep(10., 25., pxL)), vC = (1. - smoothstep(1.4, 3.2, pxA)) * (1. - smoothstep(28., 70., pxL));
  float fgS = 0.; fgV = max(vA, vM * .6);
  if (vC > .001) { vec2 fo = fid * vec2(7.31, 3.17) + rowP * 13.;
    // 第二版（fgb）：低頻明暗帶（長條帶、行走帶）振幅降到約三成以下；作物列與畦改成細而清楚的週期線（稻列約 .27 m、旱作畦約 1 m），沿列方向斷續
    fgS = (gN(vec2(Q.x / 70., Q.y / 5.5) + fo).x - .5) * .05 * vC;
    if (vM > .001) fgS += (gN(vec2(Q.x / 25., Q.y / 1.5) + fo * 1.7).x - .5) * .24 * vM;
    if (vB > .001) { float rw = .9 + .25 * gH(fid + 6.6);
      fgS += sin(Q.y * 6.2832 / rw + gH(fid + 1.7) * 6.2832) * .045 * vB * (.45 + gN(vec2(Q.x / 11., Q.y / 4.) + fo * 1.7).x); }
    if (vA > .001) { float rw2 = .24 + .06 * gH(fid + 2.9);
      fgS += sin(Q.y * 6.2832 / rw2 + gH(fid + 8.1) * 6.2832) * .055 * vA * (.4 + gN(vec2(Q.x / 2.5, Q.y / 1.5) + fo * 2.3).x)
           + (gN(vec2(Q.x / 6., Q.y / .42) + fo * 2.3).x - .5) * .08 * vA; }
    float swW = 1.9 + .8 * gH(fid + 3.3), vSw = 1. - smoothstep(swW * .15, swW * .32, pxA);
    if (vSw > .001) fgS += sin(Q.y * 6.2832 / swW + gH(fid + 4.4) * 6.2832) * .02 * vSw * step(.4, gH(fid + 12.7)) * (.5 + gN(vec2(Q.x / 31., fid.x * 3.1 + fid.y)).x);
    // 每塊田強弱不同；影像很亮又不綠（溫室、曬穀場、水泥地、農舍）不畫
    float lgr = (land.g - max(land.r, land.b)) / (land.r + land.g + land.b + .002);
    fgS *= (.55 + .9 * gH(fid + 9.1)) * (1. - smoothstep(.3, .45, lLum(land)) * (1. - smoothstep(.03, .12, lgr))); }`,
    "田紋"
  );
  need(
    "c = mix(soil, base * vec3(1.08, .98, .82), .55) * (1. - .16 * lGrid(Q.y, rowP, .06, px)); }",
    `c = mix(soil, base * vec3(1.08, .98, .82), .55);
    { float sl = lGrid(Q.y, rowP, .07, px), brk = smoothstep(.3, .62, gN(vec2(Q.x / .55, Q.y / rowP) + fid * 5.3).x);
      c = mix(c * (1. - .1 * sl), c * vec3(1.2, 1.12, .9), sl * brk * .7); }
    fgA = 1.; }`,
    "休耕"
  );
  need("c = mix(water, green * 1.1, cov); wet = 1. - cov; }", "c = mix(water, green * 1.1, cov); wet = 1. - cov; fgA = .35; }", "剛插秧");
  need("{ c = base * vec3(1.1, 1.06, .82) * (.94 + .12 * rowCov); }", "{ c = base * vec3(1.1, 1.06, .82) * (.94 + .12 * rowCov); fgA = .6; }", "熟成");
  need("c = mix(base * vec3(.55, .62, .58), green, .55 + .45 * rowCov); wet = (1. - rowCov) * .35; }", "c = mix(base * vec3(.55, .62, .58), green, .55 + .45 * rowCov); wet = (1. - rowCov) * .35; fgA = .75; }", "生長中");
  need("c = mix(soil, green * .95, mix(.5, band, bandV)); }", "c = mix(soil, green * .95, mix(.5, band, bandV)); fgA = .85; }", "旱田");
  need("  c *= .92 + .16 * n7 * fine;", "  c *= (.92 + .16 * n7 * fine * (1. - .5 * fgV)) * (1. + fgA * fgS);", "套用");
  need("land *= 1. + td * mix(.22, .36, veg) * tgF * hd;", "land *= 1. + td * mix(.22, .36, veg) * tgF * hd * (1. - .65 * fgV * tgFarmK);", "草叢減量");
  sh.fragmentShader = f;
}
