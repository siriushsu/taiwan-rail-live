;
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.get("tw2") === "0" || Q.get("tw1") === "0") return;
  const d0 = Object.getOwnPropertyDescriptor(Object.prototype, "fog");
  if (!d0 || !d0.set) return;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const sm = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const lin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const rgb = (h) => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
  const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  // 只記得、不抓住：離站後的場景要能被回收，不然坐得越久留得越多
  const SC = [];
  const alive = () => {
    const L = [];
    for (let i = 0; i < SC.length; i++) {
      const sc = SC[i].deref();
      if (sc) L.push(sc);
      else SC.splice(i--, 1);
    }
    return L;
  };
  const S = { on: true, scenes: 0, cabins: 0, glass: 0, frames: 0, error: null };
  const C = {
    fog: { day: 11321304, dusk: 16761493, rain: 11254472, night: 1451329, mist: 13225424, over: 11779268 },
    sky: { day: 13953535, dusk: 11056589, rain: 11651548, night: 7836106 },
    gnd: { day: 11576214, dusk: 12423560, night: 4801643 },
    sun: { day: 16772561, dusk: 16760712, rain: 15265279, night: 8627951 }
  };
  function look1(P2) {
    const { N, W, D, cloud, rain, fog } = P2;
    const g = rgb, over = Math.max(cloud * 0.8, rain);
    let fogC = lerp3(g(C.fog.day), g(C.fog.dusk), W);
    fogC = lerp3(fogC, g(C.fog.over), over * (1 - N));
    fogC = lerp3(fogC, g(C.fog.night), N);
    fogC = lerp3(fogC, lerp3(g(C.fog.mist), g(C.fog.night), N * 0.85), fog * 0.8);
    let fogD = mix(mix(58e-5, 75e-5, W), 135e-5, rain);
    fogD = mix(fogD, 94e-5, N);
    fogD *= 1 + fog * 7 + cloud * 0.25;
    let hemi = lerp3(g(C.sky.day), g(C.sky.dusk), W);
    hemi = lerp3(hemi, g(C.sky.rain), over);
    hemi = lerp3(hemi, g(C.sky.night), N);
    let gnd = lerp3(g(C.gnd.day), g(C.gnd.dusk), W);
    gnd = lerp3(gnd, g(C.gnd.night), N);
    const hemiI = mix(mix(mix(1.96, 1.67, W), 1.94, over * 0.6), 0.66, N) * mix(1, 0.92, fog);
    let sunC = lerp3(g(C.sun.day), g(C.sun.dusk), W);
    sunC = lerp3(sunC, g(C.sun.rain), over);
    sunC = lerp3(sunC, g(C.sun.night), N);
    const sunI = mix(mix(mix(2.6, 2.89, W) * mix(0.55, 1, D + W), 0.38, over), 0.21, N) * (1 - fog * 0.55);
    return { fogC, fogD, hemi, gnd, hemiI, sunC, sunI };
  }
  const C2 = {
    fog: { day: 11125214, gold: 16757370, blue: 0x7480a4, eve: 3426170, deep: 396058, over: 10989496, cloudy: 11845836, rain: 9345702, heavy: 7305862, mist: 0xbcc5cb, bmist: 0x5d6a7c, nmist: 2765381, nrain: 3029072, nover: 4864822 },
    hemi: { day: 13953535, gold: 16765864, blue: 0x98a8cc, eve: 8163532, deep: 4084368, over: 12109008, rain: 10398392 },
    gnd: { day: 11576214, gold: 12882042, blue: 0x666f80, eve: 4210794, deep: 2763852 },
    sun: { day: 16772561, gold: 16754784, blue: 11839712, night: 8627951, over: 14870770 }
  };
  function phases(P2) {
    const el = P2.el, cloud = P2.cloud, rain = P2.rain;
    const over = Math.max(cloud * 0.85, rain);
    const gold = sm(-1.5, 2, el) * (1 - sm(9, 24, el)) * (1 - 0.8 * over);
    const am = P2.az != null && P2.az < 180 ? 1 : 0;
    const blue = sm(-16, -6, el) * (1 - sm(-3, 1.5, el));
    const N = 1 - sm(-12, -4, el);
    const deep = sm(-12, -30, el);
    const D = sm(0, 22, el);
    return { el, over, gold, blue, N, deep, D, cloud, rain, fog: P2.fog, am };
  }
  function look2(P2) {
    const g = rgb, F = phases(P2), { over, gold, blue, N, deep, D, cloud, rain, fog, am } = F;
    const GF = am ? 15389364 : C2.fog.gold, GH = am ? 16770756 : C2.hemi.gold, GS = am ? 16766106 : C2.sun.gold;
    const cl = sm(0.2, 0.6, cloud), ov = sm(0.6, 0.95, cloud), hv = sm(0.45, 0.95, rain);
    let fogC = lerp3(g(C2.fog.day), g(GF), gold);
    fogC = lerp3(fogC, g(C2.fog.cloudy), cl * (1 - ov) * 0.8);
    fogC = lerp3(fogC, g(C2.fog.over), ov * 0.9);
    fogC = lerp3(fogC, g(C2.fog.rain), sm(0.03, 0.4, rain));
    fogC = lerp3(fogC, g(C2.fog.heavy), hv);
    fogC = lerp3(fogC, g(C2.fog.blue), blue * (1 - 0.5 * over));
    fogC = lerp3(fogC, lerp3(g(C2.fog.eve), g(C2.fog.deep), deep), N);
    fogC = lerp3(fogC, g(C2.fog.nover), N * Math.max(cl * 0.55, ov * 0.9) * (1 - sm(0.03, 0.5, rain)));
    fogC = lerp3(fogC, g(C2.fog.nrain), N * sm(0.03, 0.5, rain) * 0.8);
    // 霧色跟著天光走：日出日落偏暖，太陽下山後轉暗，不能一直是白天的白。
    let mist = lerp3(g(C2.fog.mist), g(GF), gold * 0.4);
    mist = lerp3(lerp3(mist, g(C2.fog.bmist), blue), g(C2.fog.nmist), N);
    const mistK = sm(0, 0.7, fog) * 0.95;
    fogC = lerp3(fogC, mist, mistK);
    let fogD = mix(58e-5, am ? 95e-5 : 7e-4, gold) * (1 + 0.5 * cl + 1.4 * ov);
    fogD = mix(fogD, mix(11e-4, 42e-4, hv), sm(0.03, 0.4, rain));
    fogD = mix(fogD, mix(95e-5, 12e-4, deep) * (1 - 0.3 * (1 - cl)) * (1 + 0.9 * ov), N * (1 - sm(0.03, 0.4, rain)));
    // 霧自己的濃度跟雲、雨疊加而不相乘：濃霧看得到約四百公尺，靄只讓遠處變淡。
    const mistD = 45e-4 * Math.pow(fog, 1.5);
    fogD = Math.hypot(fogD, mistD);
    let hemi = lerp3(g(C2.hemi.day), g(GH), gold * 0.7);
    hemi = lerp3(hemi, g(C2.hemi.over), Math.max(ov, cl * 0.5));
    hemi = lerp3(hemi, g(C2.hemi.rain), sm(0.03, 0.5, rain));
    hemi = lerp3(hemi, g(C2.hemi.blue), blue);
    hemi = lerp3(hemi, lerp3(g(C2.hemi.eve), g(C2.hemi.deep), deep), N);
    let gnd = lerp3(g(C2.gnd.day), g(C2.gnd.gold), gold);
    gnd = lerp3(gnd, g(C2.gnd.blue), blue);
    gnd = lerp3(gnd, lerp3(g(C2.gnd.eve), g(C2.gnd.deep), deep), N);
    let hemiI = mix(1.96, 1.75, gold) * (1 - 0.08 * cl - 0.2 * ov) * (1 - 0.3 * hv);
    hemiI = mix(hemiI, 1.25, blue);
    hemiI = mix(hemiI, mix(0.8, 0.2, deep), N) * mix(1, 0.9, fog);
    let sunC = lerp3(g(C2.sun.day), g(GS), gold);
    sunC = lerp3(sunC, g(C2.sun.over), over);
    sunC = lerp3(sunC, g(C2.sun.blue), blue);
    sunC = lerp3(sunC, g(C2.sun.night), N);
    let sunI = mix(2.6 * mix(0.6, 1, D), 3.1, gold) * (1 - 0.5 * cl) * (1 - 0.85 * ov) * (1 - 0.55 * sm(0.03, 0.4, rain));
    sunI = mix(sunI, 0.35, blue * (1 - gold));
    sunI = mix(sunI, mix(0.2, 0.12, deep), N) * (1 - fog * 0.6);
    const skyNight = N * mix(0.9, 1, deep);
    const skyTw = clamp(Math.max(gold * 0.9, blue)) * (1 - 0.7 * over) * (1 - N * 0.6);
    const skyCloud = Math.max(cl * 0.5, ov * 0.95, rain > 0.02 ? mix(0.85, 1, hv) : 0);
    return { fogC, fogD, mistD, mistK, hemi, gnd, hemiI, sunC, sunI, skyNight, skyTw, skyCloud, F };
  }
  const d1 = { set: d0.set, get: d0.get };
  Object.defineProperty(Object.prototype, "fog", {
    configurable: true,
    enumerable: false,
    get: d1.get,
    set(v) {
      d1.set.call(this, v);
      if (this && this.isScene === true) hook(this);
    }
  });
  function hook(sc) {
    if (sc.__tw2) return;
    sc.__tw2 = { kind: null, n: -1 };
    S.scenes++;
    SC.push(new WeakRef(sc));
    const ds = Object.getOwnPropertyDescriptor(sc, "onBeforeRender");
    if (!ds || !ds.get) return;
    const inner = ds.get.call(sc);
    const mine = function(r, s, cam, rt) {
      inner.call(this, r, s, cam, rt);
      try {
        apply(this, cam, rt, r);
      } catch (e) {
        if (!S.error) {
          S.error = String(e && e.message || e);
          console.warn("[tw2] 停用：" + S.error);
        }
      }
    };
    Object.defineProperty(sc, "onBeforeRender", { configurable: true, get() {
      return mine;
    }, set: ds.set });
  }
  const live = () => {
    const R = window.RideEnv;
    return S.on && R && R.state.on && !R.state.manual && R.look && Number.isFinite(R.look.N);
  };
  let stamp = -1, L1 = null, L2 = null, P = null;
  // 沿用 TW1 的列車時刻、位置與天氣，日夜光影關閉時只退回原乘車配色。
  const island = window.__islandLight = {
    enabled: Q.get("twilight") !== "0", sunlight: true, active: false,
    mode: "auto", strength: 0, frames: 0, sky: 0, error: null
  };
  let mapWindow;
  try {
    if (parent !== window && parent.location.origin === location.origin) mapWindow = parent;
  } catch { /* 跨來源嵌入不讀取外頁 */ }

  // 線性 RGB。天光和直射光分開，背光的山、軌枕與車身仍保留冷色。
  const dawn = {
    fog: [1, .56, .325], sky: [.64, .76, 1], ground: [.51, .344, .28],
    sun: [1, .535, .194], window: [1, .615, .32], room: { r: .82, g: .875, b: 1 }
  };
  const dusk = {
    fog: [.44, .28, .38], sky: [.57, .61, 1], ground: [.41, .28, .26],
    sun: [1, .36, .145], window: [1, .356, .194], room: { r: .80, g: .688, b: .886 }
  };
  // 天空球 14 度高那一圈的平均色。雲底、雲緣和晴空的顏色跟天空球的算式相同，雲量取方位平均。
  function skyMean(look) {
    const n = look.skyNight, t = look.skyTw, r = look.skyCloud, cover = .58 + .36 * r, lit = .18 - .07 * r;
    let clear = lerp3([.044, .212, .481], [.083, .126, .256], t);
    clear = lerp3(lerp3(clear, [.088, .126, .17], r), [.003, .008, .032], n);
    const air = lerp3(look.fogC, clear, .73);
    const base = lerp3(lerp3([.29, .37, .53], [.26, .266, .331], t), [.105, .139, .18], r);
    const edge = lerp3(lerp3([1.12, 1.03, .91], [1.26, .76, .47], t), [.63, .696, .732], r);
    return lerp3(air, lerp3(base, edge, lit).map(v => v * (1 - .96 * n)), cover);
  }
  function twilight(p, look, env) {
    const { el, az, cloud, fog, rain, tod } = p;
    const k = clamp(Number.isFinite(env.k) ? env.k : 0), am = look.F.am;
    const low = sm(-4, 1, el) * (1 - sm(7, 18, el));
    const dry = (1 - sm(0, .02, rain)) * (1 - sm(.04, .55, fog)) * (1 - sm(.50, .99, cloud));
    island.sunlight = mapWindow?.railIslandSunlight?.enabled !== false;
    const follow = island.enabled && island.sunlight;
    const t = follow ? low * dry : 0;
    // 雲量與地面能見度分開。雨霧、夜色和隧道仍由原本的天氣與遮蔽權重接手。
    const air = follow ? (1 - sm(.02, .24, rain)) * (1 - sm(0, .22, fog)) * sm(-4, 2, el) : 0;
    look.fogD *= mix(1, mix(.54, .38, sm(.35, .95, cloud)), air);
    // 太陽在地平線下時空氣一樣透，一兩公里外的山還看得出樹；遠處淡成背後那片天的顏色，不是單一的紫。
    const under = 1 - sm(-4, 2, el), plain = (1 - sm(.02, .24, rain)) * (1 - sm(0, .22, fog));
    look.fogD *= mix(1, mix(.7, .37, sm(.2, .95, cloud)), under * plain);
    look.fogD *= mix(1, .68, (1 - under) * plain * sm(.5, .95, cloud)); // 白天只是陰，不是起霧，兩公里外的山還看得到綠
    look.fogC = lerp3(look.fogC, skyMean(look), under * (.35 + .5 * look.skyCloud) * (1 - look.mistK));
    look.hemiI *= mix(1, .87, air);
    look.air = air;
    island.frames++;
    island.el = el;
    island.az = az;
    island.tod = tod;
    island.k = k;
    island.rain = rain;
    island.cloud = cloud;
    island.fog = fog;
    island.mode = low > 0 ? (am ? "dawn" : "dusk") : el <= -4 ? "night" : "day";
    island.strength = t * k;
    island.active = island.strength > 0;
    if (!island.active) return;

    // world 和 cabin 會各自帶入 k，只改當幀目標，避免重繪反射時累乘。
    const c = am ? dawn : dusk;
    const direct = t * sm(-.8, 2, el);
    look.fogC = lerp3(look.fogC, c.fog, t);
    look.fogD *= mix(1, .86, t);
    look.hemi = lerp3(look.hemi, c.sky, t);
    look.hemiI *= mix(1, am ? .64 : .43, t);
    look.gnd = lerp3(look.gnd, c.ground, t);
    look.sunC = lerp3(look.sunC, c.sun, t);
    look.sunI = mix(look.sunI, am ? 3.25 : 2.92, direct);
    look.island = c;
  }

  // 沿用雲密度、雲層朝日面取樣和日輪，只換天空散射和雲底、雲緣色。
  // 保留 TW3 加入夜景所用的 billow 和星點標記。
  function twilightSky(material) {
    if (!island.enabled || !material?.uniforms || material.uniforms.islandLight) return;
    const fs = material.fragmentShader;
    const ray = "varying vec3 ray;";
    const clouds = "highlight=mix(highlight,vec3(.63,.696,.732),rain);";
    if (!fs?.includes(ray) || !fs.includes(clouds)) {
      island.error = "找不到天空球色彩標記";
      return;
    }
    const color = `
  if(islandLight.x>0.){
    float ilT=islandLight.x, ilAM=islandLight.y;
    float ilFacing=max(0.,dot(d,solar));
    float ilLight=pow(ilFacing,7.);
    vec3 ilTop=mix(vec3(.031,.051,.17),vec3(.036,.161,.416),ilAM);
    vec3 ilMid=mix(vec3(.466,.172,.123),vec3(.758,.39,.284),ilAM);
    vec3 ilAir=mix(ilTop,ilMid,exp(-9.*max(0.,y-.038)));
    ilAir=mix(ilAir,horizon,exp(-24.*y));
    vec3 ilGlow=mix(vec3(1.,.235,.065),vec3(1.,.458,.121),ilAM);
    ilAir+=ilGlow*(.38*ilLight+.46*pow(ilFacing,88.));
    air=mix(air,ilAir,ilT);
    warm=mix(warm,ilGlow,ilT*.72);
    vec3 ilShadow=mix(vec3(.162,.073,.074),vec3(.226,.241,.381),ilAM);
    vec3 ilRim=mix(vec3(.94,.306,.201),vec3(1.08,.608,.334),ilAM);
    base=mix(base,ilShadow+ilGlow*(.072*ilLight),ilT);
    highlight=mix(highlight,ilRim+ilGlow*(.56*ilLight),ilT);
  }
  `;
    material.uniforms.islandLight = { value: new Float32Array(2) };
    material.fragmentShader = fs.replace(ray, "uniform vec2 islandLight;\n" + ray)
      .replace(clouds, clouds + color);
    material.needsUpdate = true;
    island.sky++;
  }
  // 天空也在霧裡。貼地的霧層厚約四百公尺，視線越平穿過的霧越長，
  // 山、樹和大樓才會跟背後的天空淡成同一個顏色，不會剩一片白色剪影。
  function fogSky(material) {
    const fs = material?.fragmentShader, ray = "varying vec3 ray;";
    const end = "gl_FragColor=vec4(mix(air,horizon,deep47),1.);";
    if (!material?.uniforms || !fs?.includes(ray) || !fs.includes(end)) {
      S.error ??= "找不到天空的霧接點";
      return;
    }
    material.uniforms.mistVeil = { value: 0 };
    material.fragmentShader = fs.replace(ray, "uniform float mistVeil;\n" + ray).replace(end, `
  if(mistVeil>0.){
    float mistPath=mistVeil/max(y,.02);
    air=mix(air,horizon*(1.+.14*y),1.-exp(-mistPath*mistPath));
  }
  ` + end);
    material.needsUpdate = true;
  }
  function frame() {
    const now = performance.now();
    if (stamp === now) return;
    stamp = now;
    P = window.RideEnv.look;
    L1 = look1(P);
    L2 = look2(P);
    twilight(P, L2, window.RideEnv.state);
    S.frames++;
  }
  function apply(sc, camera, target, renderer) {
    if (!live()) {
      if (sc.__tw2.rain) sc.__tw2.rain.mesh.visible = false;
      island.active = false;
      island.strength = 0;
      return;
    }
    frame();
    if (sc.fog) {
      world(sc);
      mistOut(sc);
      drawRain(sc, camera, target, renderer);
      return;
    }
    cabin(sc);
  }
  const add3 = (c, a, b, k) => c.setRGB(Math.max(0, c.r + (b[0] - a[0]) * k), Math.max(0, c.g + (b[1] - a[1]) * k), Math.max(0, c.b + (b[2] - a[2]) * k));
  const PL = /* @__PURE__ */ new WeakMap();
  // 雨滴落在軌道周圍的三維空間。只在球外循環，轉頭不更新種子、落點或速度。
  const rainLib = new URL("../../three.js", document.currentScript.src).href;
  let rainThree, rainLoad;
  function makeRain(T) {
    let seed = 41417;
    const next = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
    const count = matchMedia("(pointer: coarse)").matches ? 10500 : 18000;
    const drops = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      // 前段是一般落雨，後段是隨雨勢漸入、受陣風影響的密雨。
      const n = i * 4;
      drops[n] = next(); drops[n + 1] = next(); drops[n + 2] = next();
      drops[n + 3] = next() + (i >= count * .39 ? 1 : 0);
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
    g.setIndex([0,1,2,0,2,3]);
    g.setAttribute("seedRain", new T.InstancedBufferAttribute(drops, 4));
    g.instanceCount = count;
    const mat = new T.ShaderMaterial({
      uniforms: {
        elapsedRain: { value: 0 }, intensityRain: { value: 0 }, squall: { value: 0 },
        trainVelocity: { value: new T.Vector3() }, rainViewport: { value: new T.Vector2() }
      },
      transparent: true, depthWrite: false, depthTest: true, toneMapped: false,
      vertexShader: `
        attribute vec4 seedRain;
        uniform float elapsedRain, intensityRain, squall;
        uniform vec3 trainVelocity;
        uniform vec2 rainViewport;
        varying vec3 rainUV;
        void main() {
          float r = fract(seedRain.w);
          float blown = step(1., seedRain.w);
          float gust = .74 * elapsedRain + 1.08 * seedRain.z;
          // 公尺與秒。每滴有不同終端速度與微弱側風。雨群不跟視線旋轉。
          vec3 fall = vec3(.63 + .32 * r, -5.4 - 4.0 * r, .24 - .4 * seedRain.x);
          fall += blown * vec3(2.65 + 1.1 * r, -1.4, -.95);
          vec3 pos = 32. * seedRain.xyz + elapsedRain * fall;
          pos.x += blown * 2.38 * sin(gust);
          fall.x += blown * 1.76 * cos(gust);
          vec3 delta = mod(pos - cameraPosition + 16., 32.) - 16.;
          float d = length(delta);
          float fade = smoothstep(2.65,4.10,d) * (1. - smoothstep(10.,15.9,d));
          if (blown > .5) {
            float band = sin((pos.x + pos.z)*.393 - elapsedRain*1.84);
            fade *= squall * (.69 + .31 * band);
          }
          vec3 eye = mat3(viewMatrix) * delta;
          if (eye.z > -.55 || fade < .001) {
            gl_Position = vec4(2.,2.,2.,1.);
            rainUV = vec3(0.);
            return;
          }
          // 以列車相對速度投影短曝光的首尾。遠方的雨較淡，近側高速經過時降低單滴亮度。
          vec3 v = mat3(viewMatrix) * (fall - trainVelocity);
          vec4 clip = projectionMatrix * vec4(eye,1.);
          vec4 end = projectionMatrix * vec4(eye + v * (.010 + .008 * seedRain.y + .004 * blown),1.);
          vec2 span = .5 * rainViewport * (end.xy / max(end.w,.1) - clip.xy / clip.w);
          float px = max(length(span),.001);
          vec2 dir = span / px;
          float halfWidth = clamp(.63 + (.27 + .46*r) * rainViewport.y / (d*130.), .72, 1.48);
          float halfLength = clamp(.5 * px, .95, rainViewport.y * .016);
          vec2 offset = position.y * halfLength * dir + position.x * halfWidth * vec2(dir.y,-dir.x);
          clip.xy += offset * (2. / rainViewport) * clip.w;
          gl_Position = clip;
          float strength = (.085 + .158 * r) * min(1., 8.6 / d) * inversesqrt(max(1.,px/18.));
          rainUV = vec3(position.xy, strength * intensityRain * fade);
        }
      `,
      fragmentShader: `
        varying vec3 rainUV;
        void main() {
          float soft = 1. - smoothstep(.02,1.,abs(rainUV.x));
          float tail = smoothstep(-1.,.23,rainUV.y) * (1. - smoothstep(.42,1.,rainUV.y));
          gl_FragColor = vec4(.73,.80,.85,rainUV.z * soft * tail);
        }
      `
    });
    const mesh = new T.Mesh(g, mat);
    mesh.name = "rideRain";
    mesh.frustumCulled = false;
    mesh.renderOrder = 90;
    return { mesh, u: mat.uniforms, count };
  }
  let rainOrigin;
  function rainTime(localTime) {
    // 停站時行車里程可鎖定，雨仍沿著同班旅程的時間流動。
    const ride = mapWindow?.RideTransport?.snapshot();
    if (ride?.frame?.contentWindow !== window || !Number.isFinite(ride.sec)) return localTime;
    rainOrigin ??= Math.floor(ride.sec / 1800) * 1800;
    return ride.sec - rainOrigin;
  }
  function drawRain(sc, camera, target, renderer) {
    const sky = sc.__tw1?.sky;
    if (!sky || !camera?.isPerspectiveCamera) return;
    const c = sc.__tw2;
    // 洞口的遮蔽值在外側 12 公尺開始增加，到洞口時為 0.352。
    // 空中的雨先退，玻璃殘水沿用車窗原先的消退時間。
    const env = window.RideEnv.state;
    const strength = P.rain < .02 || camera.up.y < 0 ? 0 :
      (1 - sm(.015, .352, env.cover || 0)) * clamp(env.k) * Math.sqrt(P.rain);
    if (!(strength > .001)) {
      if (c.rain) c.rain.mesh.visible = false;
      return;
    }
    if (!rainThree) {
      if (!rainLoad) rainLoad = import(rainLib).then(lib => { rainThree = lib; })
        .catch(e => { S.error = String(e); console.warn("[雨景]", e); });
      return;
    }
    if (!c.rain) {
      c.rain = makeRain(rainThree);
      sc.add(c.rain.mesh);
    }
    const field = c.rain, u = field.u, v = u.trainVelocity.value;
    const t = sky.material.uniforms.clock.value;
    // 沿軌道求車速。水面反射、轉頭、靠向側窗與切換座位都不改變列車速度。
    const trip = window.core90?.trip;
    const motion = trip?.clock(t);
    v.set(0, 0, 0);
    if (motion?.v > 0 && motion.v < 396) {
      const offset = window.tail90?.rear ? window.tail90.len :
        window.views19?.current === "salon" ? window.rideDoors?.offset || 0 : 0;
      const s = motion.s - offset;
      v.subVectors(trip.at(s + 10), trip.at(s - 10)).setLength(motion.v / 3.6);
    }
    field.mesh.visible = true;
    u.elapsedRain.value = rainTime(t);
    u.squall.value = sm(.72, .95, P.rain);
    field.mesh.geometry.instanceCount = u.squall.value ? field.count : Math.ceil(field.count * .39);
    u.intensityRain.value = strength * (1 - .33 * L2.F.N);
    const size = u.rainViewport.value;
    if (target) size.set(target.width, target.height);
    else renderer.getDrawingBufferSize(size);
  }
  // 在洞裡、深處照明已經退掉時，看得到的是洞外。那時 k 還是 0，霧要自己先接上，不然出洞前是晴天、一出洞才起霧。
  function outward() {
    const R = window.RideEnv.state;
    return (1 - clamp(R.k)) * (1 - sm(0, .5, R.deep || 0));
  }
  function mistOut(sc) {
    const out = L2.mistD > 0 && sc.__tw1?.sky ? outward() : 0;
    if (!(out > 0)) return;
    const f = sc.fog, c = f.color, w = out * L2.mistK, m = L2.fogC;
    c?.setRGB(mix(c.r, m[0], w), mix(c.g, m[1], w), mix(c.b, m[2], w));
    // 一幀會畫好幾次（水面反射、鏡子），取較大值才不會越疊越濃。
    if (f.density != null) f.density = Math.max(f.density, L2.mistD * (clamp(window.RideEnv.state.k) + out));
  }
  function world(sc) {
    const p = sc.__tw1;
    if (!p || !p.sky) return;
    const R = window.RideEnv.state, k = clamp(Number.isFinite(R.k) ? R.k : 0);
    const w2 = sc.__tw2;
    if (w2.plN !== sc.children.length) {
      w2.plN = sc.children.length;
      w2.pl = sc.children.filter((o) => o.isPointLight);
    }
    for (const o of w2.pl) {
      let q = PL.get(o);
      if (!q) PL.set(o, q = { b: o.intensity, w: null });
      if (q.w !== o.intensity) q.b = o.intensity;
      o.intensity = q.w = q.b * (1 - 0.6 * L2.F.N * k);
    }
    if (!p.sky.__tw2) hookSky(p.sky);
    if (k <= 0) return;
    const u = p.sky.material.uniforms;
    u.night.value = clamp(u.night.value + (L2.skyNight - P.N) * k);
    if (u.twilight) u.twilight.value = clamp(u.twilight.value + (L2.skyTw - P.W) * k);
    const f = sc.fog;
    if (f.color) add3(f.color, L1.fogC, L2.fogC, k);
    if (f.density != null) f.density = Math.max(0, f.density + (L2.fogD - L1.fogD) * k);
    if (p.hemi) {
      add3(p.hemi.color, L1.hemi, L2.hemi, k);
      add3(p.hemi.groundColor, L1.gnd, L2.gnd, k);
      p.hemi.intensity = Math.max(0, p.hemi.intensity + (L2.hemiI - L1.hemiI) * k);
    }
    if (p.sun) {
      const tun = 1 - sm(0.5, 1, R.deep || 0);
      add3(p.sun.color, L1.sunC, L2.sunC, k);
      p.sun.intensity = Math.max(0, p.sun.intensity + (L2.sunI - L1.sunI) * tun * k);
    }
  }
  function hookSky(m) {
    twilightSky(m.material);
    fogSky(m.material);
    m.__tw2 = 1;
    const u = m.material.uniforms, ub = m.onBeforeRender;
    m.onBeforeRender = function(...a) {
      ub && ub.apply(this, a);
      const on = live() && L2;
      if (u.islandLight) {
        u.islandLight.value[0] = on ? island.strength : 0;
        u.islandLight.value[1] = L2?.F.am || 0;
      }
      if (u.mistVeil) u.mistVeil.value = on ? 400 * L2.mistD * (clamp(window.RideEnv.state.k) + outward()) : 0;
      if (!on) return;
      u.night.value = L2.skyNight;
      if (u.twilight) u.twilight.value = L2.skyTw;
      const want = Math.max(u.rain.value, L2.skyCloud);
      if (want !== u.rain.value) {
        if (u.rain.__keep == null) u.rain.__keep = u.rain.value;
        u.rain.value = want;
        m.material.uniformsNeedUpdate = true;
      }
    };
  }
  const DRIVERLESS = /^mrt-(BR|Y)-/.test(Q.get("line") || "");
  const WARM = rgb(16756848), DAYC = rgb(16774112);
  function cabin(sc) {
    const c = sc.__tw2;
    if (c.n !== sc.children.length) {
      c.n = sc.children.length;
      c.post = void 0;
      c.hemi = null;
      c.dirs = [];
      c.sun = null;
      c.bh = c.bs = null;
      for (const k2 of Object.keys(c)) if (/^bd\d/.test(k2)) c[k2] = null;
      for (const o of sc.children) {
        if (o.isHemisphereLight && !c.hemi) c.hemi = o;
        else if (o.isDirectionalLight) c.dirs.push(o);
      }
      if (c.hemi && !c.kind) {
        c.kind = "cabin";
        S.cabins++;
      }
    }
    if (c.post === void 0) {
      c.post = null;
      for (const o of sc.children) {
        const m = o.material;
        if (m && m.uniforms && m.uniforms.windowEye && m.uniforms.picture && m.uniforms.rain) c.post = m;
      }
      if (c.post) post(c.post);
    }
    if (c.post) return postFrame(c.post);
    if (!c.hemi) return;
    const R = window.RideEnv.state, k = clamp(Number.isFinite(R.k) ? R.k : 0), F = L2.F;
    const night = F.N * k, day = F.D * (1 - F.N) * k * (1 - 0.6 * F.over), gold = F.gold * k;
    const base = (o, key) => {
      const b = c[key] || (c[key] = {}), cur = [o.intensity, o.color.r, o.color.g, o.color.b];
      if (!b.w || cur.some((x, i) => x !== b.w[i])) b.v = cur;
      return b.v;
    };
    const done = (o, key) => {
      c[key].w = [o.intensity, o.color.r, o.color.g, o.color.b];
    };
    const h = c.hemi, hb = base(h, "bh"), w = gold > night ? rgb(F.am ? 16771272 : 16765088) : rgb(16773596), wt = Math.max(0.35 * night, 0.5 * gold);
    const cabV = !DRIVERLESS && (window.ride && ride.state && ride.state.view) !== "salon", dim = cabV ? 1 - 0.62 * night : 1 - 0.2 * night;
    h.intensity = hb[0] * (1 + 0.12 * day) * dim * (1 - 0.1 * F.blue * k);
    h.color.setRGB(mix(hb[1], w[0], wt), mix(hb[2], w[1], wt), mix(hb[3], w[2], wt));
    if (L2.island) h.color.lerp(L2.island.room, .34 * island.strength);
    done(h, "bh");
    if (!c.sun && c.dirs.length) c.sun = c.dirs.reduce((a, b) => a.intensity <= b.intensity ? a : b);
    const sun = c.sun;
    if (sun) {
      const warm = L2.island ? lerp3(WARM, L2.island.window, island.strength) : WARM;
      const sb = base(sun, "bs"), tgt = lerp3(DAYC, warm, gold), t = Math.max(gold, day * 0.5);
      sun.color.setRGB(mix(sb[1], tgt[0], t), mix(sb[2], tgt[1], t), mix(sb[3], tgt[2], t));
      sun.intensity = sb[0] * (cabV ? 1 - 0.75 * night : 1 - night) * (1 + 0.8 * day) + 2.4 * gold * (1 - night);
      done(sun, "bs");
    }
    for (const o of c.dirs) if (o !== sun) {
      const key = "bd" + c.dirs.indexOf(o), b = base(o, key);
      o.intensity = b[0] * (cabV ? 1 - 0.7 * night : 1);
      done(o, key);
    }
    if (c.glassN !== c.n) {
      c.glassN = c.n;
      c.glass = [];
      sc.traverse((o) => {
        const m = o.material;
        if (m && m.uniforms && m.uniforms.room135 && m.uniforms.shade135) {
          glass(m);
          c.glass.push(m);
        }
      });
    }
    for (const m of c.glass) if (m.uniforms.tw2n) m.uniforms.tw2n.value = cabV ? -0.35 * night : night * (1 - 0.3 * F.fog);
  }
  const GL_OLD = "gl_FragColor=vec4((e*.59+vec3(.025,.079,.124))*shade135,.102+.23*a+.15*frame);";
  const GL_NEW = "gl_FragColor=vec4((e*mix(.59,.82,tw2n)+vec3(.025,.079,.124)*(1.-tw2n))*shade135,.102+.23*a+.15*frame+tw2n*(.2+.18*a));";
  function glass(m) {
    if (m.__tw2) return;
    m.__tw2 = 1;
    const fs = m.fragmentShader;
    if (typeof fs !== "string" || !fs.includes(GL_OLD)) return;
    m.uniforms.tw2n = { value: 0 };
    m.fragmentShader = fs.replace("uniform float shade135;", "uniform float shade135;uniform float tw2n;").replace(GL_OLD, GL_NEW);
    m.needsUpdate = true;
    S.glass++;
  }
  const PW_OLD = "wet=(drop(glassUV,34.,.74)+drop(glassUV,71.,.056)*.61)*clean;";
  const PS_OLD = `if(rain>0.){
   vec2 q=vec2(tex.x*435.+tex.y*23.,tex.y*13.+clock*7.);
   color+=(1.-cover47)*.074*step(.98,hash(floor(q)))*(1.-abs(fract(q.y)*2.-1.));
  }`;
  // 玻璃上的匯流只隨窗面與時間變化。水珠前端聚集，尾端變窄，經過雨刷區時一起消退。
  // 讀原車的轉軸和橡膠條。各車的鉸鏈位置不同，不能把刷痕固定在螢幕上。
  const wiperSets = new WeakMap();
  function findWipers(cab) {
    const arms = [];
    cab.sc.traverse(o => {
      if (!o.isGroup || !o.children.length || o.children.length > 2 || arms.length === 2) return;
      const blade = o.children[0], p = blade.geometry?.attributes?.position;
      if (!blade.isMesh || !p || ![174,194,232,290].includes(p.count)) return;
      // 合批後的桿件為每圓柱 58 點，扁平膠條車型用長方體。以兩端的實際位置決定掃幅。
      const j = p.count === 174 ? 58 : p.count === 290 ? 174 : 116;
      let x1=p.getX(j+10), x2=p.getX(j), y1=p.getY(j+10), y2=p.getY(j);
      if (p.count === 194) { x1=p.getX(j+4); y1=y2=(p.getY(j)+p.getY(j+12))/2; }
      const side = Math.sign(x2);
      x1*=side; x2*=side;
      if (!(x2>.40 && x2<1.25 && x1>.025 && x1<x2*.45 && y2>.015 && y2<.24 &&
          y1>-.01 && y1<.14 && !o.rotation.x && !o.rotation.y && Math.abs(o.position.x)>.08)) return;
      const slope = Math.atan2(y2-y1,x2-x1);
      const shape = [Math.hypot(x1,y1),Math.hypot(x2,y2),slope,y1*Math.cos(slope)-x1*Math.sin(slope)];
      const rest = p.count===194 ? -.022 : p.count===290 ? (o.position.y<-.35 ? 0 : -.34) :
        o.name?.startsWith("wiper") ? 0 : p.count===232 && o.position.y<-.32 ? -.127 : -.126;
      const span = p.count===194 ? 1.29 : p.count===290 ? 1.68 :
        o.name?.startsWith("wiper") ? 1.10 : p.count===232 && o.position.y<-.32 ? 1.68 : 1.64;
      arms.push({o,side,shape,rest,span,project:o.matrixWorld.clone(),inverse:o.normalMatrix.clone()});
    });
    return arms;
  }
  function wipeFrame(u,rain,t,cover) {
    const flow=u.washFlow.value, cab=window.mm2gl?.cab;
    flow[3]=0;
    if (!cab?.cam || !cab.sc || u.windowEye.value.z<=0 || !u.glass.value || !rain) return;
    const id=window.ride?.state?.fleet39?.id;
    let bank=wiperSets.get(cab.sc);
    if (!bank || bank.id!==id || bank.arms.some(a=>!a.o.parent)) {
      bank={id,arms:findWipers(cab)};
      wiperSets.set(cab.sc,bank);
    }
    if (!bank.arms.length) return;
    // 行程暫停時同步凍結。只控制刷臂，不改列車、車門、里程或發車時鐘。
    const hz=mix(2.85,5.5,sm(.35,1,rain))+.42*flow[0];
    const dt=t-bank.last;
    bank.last=t;
    bank.cycle=dt>=0&&dt<1 ? (bank.cycle+dt*hz)%(2*Math.PI) : 0;
    const phase=bank.cycle;
    flow[1]=phase; flow[2]=hz;
    const cam=cab.cam;
    cam.updateWorldMatrix(true,false);
    for (const arm of bank.arms) {
      const {o,side,rest,span,shape,project,inverse}=arm;
      let visible=true;
      for(let a=o;a;a=a.parent) if(!a.visible){ visible=false; break; }
      if (!visible) continue;
      const range=span*(1-sm(.02,.64,cover));
      o.rotation.z=side*(rest+range*.5*(1-Math.cos(phase)));
      o.updateMatrix();
      o.updateWorldMatrix(true,true);
      // 將鉸鏈所在平面投影到目前視角，再反算每個窗面像素距離軸心的位置。
      project.makeRotationZ(-o.rotation.z).premultiply(o.matrixWorld)
        .premultiply(cam.matrixWorldInverse).premultiply(cam.projectionMatrix);
      const a=project.elements;
      inverse.set(a[0]*side,a[4],a[12],a[1]*side,a[5],a[13],a[3]*side,a[7],a[15]);
      if (Math.abs(inverse.determinant())<1e-6 || range<.05) continue;
      const n=flow[3]++;
      u["washMap"+n].value.set(inverse.invert().elements);
      const p=u["washBar"+n].value;
      p.set(shape); p[2]+=rest;
      u.washRange.value[n]=range;
    }
  }
  const runnels = `
  uniform vec4 washFlow, washBar0, washBar1;
  uniform vec2 washRange;
  uniform mat3 washMap0, washMap1;
  // 以膠條在軸心平面的角度求最近一次通過時間，正反兩趟都算。
  // 細小水滴在乾淨的扇面逐步重新落下，先前的大水痕不會立即回來。
  float wiped(mat3 plane, vec4 blade, float span, vec2 xy, float speed, float burst) {
    vec3 h=plane*vec3(xy*2.-1.,1.);
    if(h.z<=.00001) return 0.;
    vec2 q=h.xy/h.z;
    float r=length(q);
    if(r<blade.x-.01||r>blade.y+.01) return 0.;
    float theta=atan(q.y,q.x)-blade.z-asin(clamp(blade.w/r,-1.,1.));
    if(theta<0.||theta>span) return 0.;
    float at=acos(clamp(1.-2.*theta/span,-1.,1.));
    float age=min(mod(washFlow.y-at,6.283185),mod(washFlow.y+at,6.283185))/washFlow.z;
    float edge=smoothstep(blade.x-.01,blade.x+.005,r)*(1.-smoothstep(blade.y-.005,blade.y+.01,r));
    return edge*(1.-.79*smoothstep(.035,1.85-.63*burst-.49*speed,age));
  }
  // 打在玻璃上的新水珠。撞擊後短暫攤開，風壓把水跡往後推，停車時往下滑。
  vec3 splash(vec2 pane, float speed, float t, float gust) {
    vec2 grid=pane*vec2(42.,34.);
    vec2 id=floor(grid);
    float seed=hash(id+11.74);
    float cycle=t*(.63+.43*seed)+14.6*seed;
    float age=fract(cycle);
    float key=hash(id+floor(cycle)*.738);
    vec2 local=fract(grid)-(.25+.50*vec2(key,hash(id+floor(cycle)*.73+9.)));
    float side=smoothstep(.04,.92,abs(pane.x));
    vec2 air=vec2(speed*sign(pane.x)*(.14+1.12*side),mix(-.61,.48,speed)*(1.-side)-.1);
    local-=air*(age*age*.12+.04*age);
    vec2 axis=normalize(air+vec2(.01,.001));
    vec2 uv=vec2(dot(local,vec2(axis.y,-axis.x)),dot(local,axis));
    uv.y/=1.05+speed*(.65+side*1.5);
    float radius=(.022+.048*seed)*(.72+.28*smoothstep(.0,.063,age));
    vec2 b=uv/radius;
    float life=smoothstep(0.,.026,age)*(1.-smoothstep(.24,.94,age));
    life*=smoothstep(.88-.50*speed-.23*gust,.97-.50*speed-.23*gust,key);
    return vec3(b,1.)*(1.-smoothstep(.57,1.26,length(b)))*life;
  }

  vec3 runnel(vec2 uv,float freq,float t){
    vec2 p=uv*vec2(aspect,1.)*freq;
    float lane=floor(p.x);
    float key=hash(vec2(lane,14.17));
    p.y+=t*(.58+key*.94)+key*32.;
    vec2 id=floor(p);
    float a=hash(id+15.);
    float y=fract(p.y)-.18;
    float x=fract(p.x)-(.18+.64*hash(id+46.));
    float flow=uv.y*32.+lane;
    x+=.026*sin(flow)+.013*sin(flow*2.31+key);
    float width=.016+.033*a;
    vec2 bead=vec2(x,y*.65)/width;
    float head=1.-smoothstep(.62,1.27,length(bead));
    float fade=(1.-smoothstep(.08,.29+.44*a,y))*smoothstep(-.01,.045,y);
    float dx=x/(width*(.20+.24*fade));
    float stream=fade*(1.-smoothstep(.3,1.48,abs(dx)));
    vec3 water=vec3(bead,1.)*head+vec3(dx*.63,.07,.39)*stream;
    return water*smoothstep(.32,.77,a);
  }
`;
  const wetRain = `
   float burst=smoothstep(.72,.95,rain);
   float speed=washFlow.x;
   vec2 paneUV=(glassUV-.5)*vec2(aspect,1.);
   float wipedNow=0.;
   if(washFlow.w>.5){
     wipedNow=wiped(washMap0,washBar0,washRange.x,tex,speed,burst);
     if(washFlow.w>1.5)wipedNow=max(wipedNow,wiped(washMap1,washBar1,washRange.y,tex,speed,burst));
     clean=1.-wipedNow;
   }
   float side=smoothstep(.04,1.1,abs(paneUV.x));
   vec2 drift=vec2(-sign(paneUV.x)*side*speed*.18/aspect,speed*.13*(1.-side));
   vec2 slide=glassUV+drift*(paneUV.y+.34);
   vec3 beads=drop(slide,48.,.58)*(.91-.46*speed)+drop(glassUV,97.,.072)*(.32+.27*speed);
   vec3 fresh=splash(paneUV,speed,rainTime2,burst);
   wet=tw2r*(beads*clean+fresh*(.51+speed)*sqrt(clean));
   if(burst>0.){
     vec3 flow=runnel(slide,10.,rainTime2)+.68*runnel(slide+.27,17.,rainTime2*.68);
     wet+=burst*((.85-.49*speed)*flow+.36*drop(slide,29.,1.87))*clean*clean;
   }
`;
  function post(m) {
    const fs = m.fragmentShader;
    if (typeof fs !== "string" || !fs.includes(PW_OLD) || !fs.includes(PS_OLD) || !fs.includes("uniform float night,rain,twilight,clock;")) {
      S.postSkip = 1;
      return;
    }
    if (m.uniforms.cover47) m.uniforms.cover47 = { value: m.uniforms.cover47.value };
    // 僅處理窗外的合成畫面。車內、儀表及字幕由各自的場景繪製。
    const film = "color+=vec3(.006,.009,.013);";
    if (fs.includes(film)) m.uniforms.islandContrast = { value: new Float32Array(2) };
    m.uniforms.tw2r = { value: 1 };
    for (const key of ["washFlow","washBar0","washBar1","washMap0","washMap1","washRange"]) {
      m.uniforms[key] = {value: new Float32Array(key.startsWith("washMap") ? 9 : key==="washRange" ? 2 : 4)};
    }
    m.uniforms.rainTime2 = { value: 0 };
    m.fragmentShader = fs.replace("uniform float night,rain,twilight,clock;", "uniform float night,rain,twilight,clock,tw2r,rainTime2;")
      .replace("vec3 drop(", runnels + "vec3 drop(")
      .replace("p.y+=clock*speed", "p.y+=rainTime2*speed")
      .replace(PW_OLD, wetRain).replace(PS_OLD, "");
    m.needsUpdate = true;
    if (m.uniforms.islandContrast) {
      m.fragmentShader = "uniform vec2 islandContrast;\n" + m.fragmentShader.replace(film, film + `
  float air = islandContrast.x * (1.-deep47);
  float sunset = islandContrast.y * (1.-deep47);
  float light = dot(color, vec3(.2126,.7152,.0722));
  vec3 vivid = color + (color-light) * (.105*air+.16*sunset);
  // 暮光時為向光面留暖色，保留暗處的冷色。
  vivid *= 1. + .045*air + vec3(.118,.052,.008)*sunset;
  color = max(vec3(0.), vivid - vec3(.008,.010,.012)*air - .010*sunset);
`);
    }
    S.post = 1;
  }
  function postFrame(m) {
    const R = window.RideEnv.state, k = clamp(Number.isFinite(R.k) ? R.k : 0), rain = P.rain < 0.02 ? 0 : P.rain, u = m.uniforms;
    if (!u.tw2r) return;
    if (u.islandContrast) {
      u.islandContrast.value[0] = L2.air * k;
      u.islandContrast.value[1] = island.strength * (L2.F.am ? .52 : 1);
    }
    if (u.cover47) u.cover47.value = sm(0.352001, 1, R.cover || 0);
    u.rain.value = rain;
    u.tw2r.value = mix(.30, .85, sm(.12, .97, rain));
    if (rain) {
      const speed=window.core90?.trip?.clock?.(u.clock.value)?.v || 0;
      u.washFlow.value[0]=.77*sm(2,90,speed)+.23*sm(80,265,speed);
      u.rainTime2.value = rainTime(u.clock.value);
      wipeFrame(u,rain,u.rainTime2.value,R.cover || 0);
    } else u.washFlow.value[3]=0;
  }
  window.RideEnv2 = { v: 2, state: S, get scenes() {
    return alive();
  }, get look() {
    return L2;
  }, off() {
    S.on = false;
  }, onAgain() {
    S.on = true;
  } };
})();
