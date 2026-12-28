// 遠山。車窗包裡的山是 80 公尺一格的素面，只畫到四公里；這裡替它加上森林與岩壁，
// 再用兩種更粗的高程接到四十五公里外，花東看得到中央山脈，阿里山看得到玉山。只加料，不改車窗包。
;(() => {
  "use strict";
  const fog0 = Object.getOwnPropertyDescriptor(Object.prototype, "fog");
  if (!fog0?.set || new URLSearchParams(location.search).get("far") === "0") return;
  const DATA = new URL("data/", document.currentScript.src).href;
  const S = { on: true, mats: 0, skip: 0, plain: 0, waits: 0, files: 0, bytes: 0, builds: 0, tris: 0, trees: 0, ms: 0, slice: 0, error: null };
  const quit = e => { if (S.error) return; S.error = String(e?.stack || e); S.on = false; console.warn("[遠山] 停用：" + S.error); };
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [0, 1, 2].map(i => mix(a[i], b[i], t));

  // ───────── 森林的底紋 ─────────
  // 一張可以連續平鋪的圖：紅＝樹冠高低，綠藍＝樹冠兩個方向的傾斜，透明度＝不規則的斑塊。
  // 256 點＝190 公尺看樹冠，放大六倍看一片一片的林相與岩壁。
  const SIDE = 256, WIDE = 190;
  function canopy() {
    const h = new Float32Array(SIDE * SIDE), out = new Uint8Array(SIDE * SIDE * 4);
    let seed = 7919;
    const next = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296), at = (x, y) => (y & 255) * SIDE + (x & 255);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
      const cx = (i + next()) * 8, cy = (j + next()) * 8, r = 4 + 4.4 * next() ** 1.6, top = .45 + .55 * next();
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const q = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
        if (q < 1) { const k = at(x, y); h[k] = Math.max(h[k], top * (1 - q * .75)); }
      }
    }
    const blot = new Float32Array(SIDE * SIDE);
    for (let n = 4, a = .5; n <= 64; n *= 2, a *= .55) {
      const g = Float32Array.from({ length: n * n }, next), w = SIDE / n;
      for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
        const i = x / w | 0, j = y / w | 0, s = v => v * v * (3 - 2 * v), u = s(x / w - i), v = s(y / w - j), q = (a, b) => g[(b % n) * n + a % n];
        blot[y * SIDE + x] += a * mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v);
      }
    }
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
      const k = at(x, y);
      out[k * 4] = 255 * h[k];
      out[k * 4 + 1] = clamp(128 - 210 * (h[at(x + 1, y)] - h[at(x - 1, y)]), 0, 255);
      out[k * 4 + 2] = clamp(128 - 210 * (h[at(x, y + 1)] - h[at(x, y - 1)]), 0, 255);
      out[k * 4 + 3] = clamp(255 * (.5 + 1.7 * (blot[k] - .53)), 0, 255);
    }
    return out;
  }
  let T = null, tex = { value: null };
  import(new URL("three.js", document.baseURI).href).then(m => {
    T = m;
    const t = tex.value = new T.DataTexture(canopy(), SIDE, SIDE);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  }).catch(quit);

  // ───────── 著色 ─────────
  const sky = { value: [0, 0, 0] }, veil = { value: 0 };
  // 霧的濃淡跟陽光模組同一條曲線（八百公尺外大約跟距離成正比），樹、房子和山才會一起淡。這裡多做的是淡成哪個顏色。
  const FOG = `
  #ifdef USE_FOG
   vec3 frV=normalize(frP-cameraPosition);float frD=length(frP-cameraPosition);
   float frQ=vFogDepth/800.,frL=fogDensity*fogDensity*vFogDepth*vFogDepth;
   if(frQ>1.)frL=fogDensity*fogDensity*6.4e5*pow(frQ,.85);
   vec3 frG=vec3(0.);FRSUN
   // 山越高，背後的天空越不像地平線，霧也跟著淡成那一圈的天色。
   // 起霧時天空是越低越濃，山被霧吃掉時照同一條式子，才會淡成它正後方的天空，不會變成一片比天空亮的白影。
   float frM=1.-exp(-frL*(1.+3.*frG.r)),frU=frVeil/max(frV.y,.02);
   vec3 frB=mix(frSky,fogColor*(1.+.14*max(frV.y,0.)),1.-exp(-frU*frU));
   vec3 frT=mix(fogColor,frB,max(.85*smoothstep(.02,.24,frV.y)*smoothstep(900.,2400.,frD),smoothstep(.6,.97,frM)*smoothstep(.02,.1,frV.y)*smoothstep(450.,1000.,frD)));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,frT+frG,frM);
  #endif`;
  const SUN = `
   vec3 slV=-normalize(vViewPosition);float slS=max(0.,1.-length(slV-slSun));slS*=slS;slS*=slS;
   frG=slGlow*pow(max(dot(slV,slSun),0.),7.)+slHalo*slS*(.37+.54*slS*slS*slS);`;
  const HEAD = "varying vec3 frP,frN;uniform sampler2D frTex;uniform vec4 frO;uniform vec3 frSky;uniform float frVeil;\n";
  // 森林：樹冠、一片一片的林相，海拔越高越偏冷杉的藍綠；坡度夠陡才露岩。低處的平地維持原本的田野色。
  const WOOD = `
  vec3 frBump=vec3(0.);
  float frHigh=smoothstep(40.,170.,frP.y),frW=frP.y>1.?max(frHigh,.25):0.,frBare=0.;
  FRWHERE
  if(frW>0.){
   // 高度往一邊斜著帶，陡坡剛好順著那個方向時紋理會被拉成刷痕，那一面就改往另一邊帶。
   vec2 frI2=vec2(.43,-.31)*frP.y,frU=frP.xz+frI2;
   vec4 frA=mix(texture2D(frTex,(frU+frO.xy)/${WIDE}.),texture2D(frTex,(frP.xz-frI2+frO.xy)/${WIDE}.),smoothstep(.02,.14,dot(frN.xz,vec2(.43,-.31)))),frB=texture2D(frTex,mat2(.8,.6,-.6,.8)*(frU+frO.zw)/${WIDE * 6}.);
   // 陡壁：岩層是橫的、裂縫是直的，岩帶之間的窄階長樹。阿里山的塔山就是這樣一層一層的灰白砂岩。
   float frSteep=1.-frN.y,frRock=0.;vec3 frStone=vec3(.045,.055,.040);
   if(frSteep>.26){
    float frX=dot(frP.xz+frO.zw,vec2(.8,.6));
    vec4 frI=texture2D(frTex,vec2(frX/1300.+frB.g*.05,frP.y/190.+(frB.a-.5)*.12)),frJ=texture2D(frTex,vec2(frX/170.+frP.y/900.,frP.y/520.));
    float frK=frI.a*.62+frI.r*.38;
    frRock=smoothstep(0.,.12,frSteep-.49+(frK-.5)*.5+(frA.a-.5)*.18+(frJ.a-.5)*.14+(.45-frA.r)*.3)*frHigh;
    frStone=mix(vec3(.040,.050,.035),vec3(.158,.176,.128),clamp((frK-.5)*1.5+(frJ.a-.5)*.7+(frJ.r-.45)*.5+.42,0.,1.)*mix(.4,1.,smoothstep(.36,.56,frSteep)));
   }
   // 崩塌的裸坡：有紋理的岩，邊緣和裡面零星長回一些樹。
   float frScar=smoothstep(.30,.95,frBare+(frB.a-.5)*.9+(frA.a-.5)*.5)*step(.01,frBare);
   float frL=clamp((frP.y-12.)/210.,0.,1.);
   vec3 frWood=mix(diffuseColor.rgb,vec3(.145,.190,.075)-frL*vec3(.111,.105,.045),frHigh);
   frWood*=mix(.42,1.40,frA.r)*mix(vec3(.80,.91,.88),vec3(1.24,1.10,.80),frB.a)*mix(vec3(1.),vec3(.84,.93,1.),smoothstep(1500.,2600.,frP.y));
   frStone=mix(frStone,vec3(.172,.206,.142)*mix(.42,1.05,frA.a*.55+frB.g*.45)*mix(.8,1.1,frA.r),frScar);frRock=max(frRock,frScar);
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(frWood,frStone,frRock),frW);
   frBump=(vec3(frA.g-.5,0.,frA.b-.5)*.9*(1.-frRock*(1.-.75*frScar))+vec3(frB.g-.5,0.,frB.b-.5)*.9)*frW;
  }`;
  // 地形磚只在離軌道八百公尺內種樹，再遠是素面。照頂點色認出林地，離鏡頭越遠越換成跟遠山同一套森林，兩邊才接得起來。
  const TREES = `
  { vec2 frC=vColor.rb/max(vColor.g,.001);
    float frF=max(1.-smoothstep(.03,.08,abs(frC.x-.755)+abs(frC.y-.31)),.8*(1.-smoothstep(.03,.08,abs(frC.x-.791)+abs(frC.y-.241))));
    // 林地到裸坡之間的內插色也算進來，交界才不會留一圈黃邊。平的裸地（河床、空地）不動。
    float frS=clamp(dot(frC-vec2(.755,.31),vec2(.245,.45))/.2625,0.,1.),frZ=length(vViewPosition);
    float frE=(1.-smoothstep(.03,.07,length(frC-vec2(.755,.31)-frS*vec2(.245,.45))))*smoothstep(.05,.12,1.-frN.y);
    frBare=frS*frE;frF=max(frF,frE);
    frW=max(frF*smoothstep(170.,620.,frZ),smoothstep(.4,.75,frBare)*smoothstep(60.,220.,frZ))*(1.-smoothstep(.305,.34,vColor.g));frHigh=max(frHigh,frF); }`;
  // 樹影：每七公尺一棵，兩排錯開，海拔高的尖、低的圓。
  const LINE = `
  { float frX=frT.x/7.,frY=frT.y*1.94-.94,frK=smoothstep(1300.,1900.,frP.y),frM=0.;
    // 一棵樹在畫面上不到兩三個像素時畫成一條平均高度的樹線，不然會變成一排半透明的直條。
    float frI=fwidth(frX),frR=smoothstep(.28,.55,frI),frE=.06+.36*min(frI,.4)+.5*min(fwidth(frY),.5);
    // 朝著鏡頭伸過來的山脊，那一排樹是側著看的，會變成山壁上一條深色直線，不畫。
    float frC=smoothstep(.30,.55,abs(dot(normalize(frP-cameraPosition),normalize(cross(dFdx(frP),dFdy(frP))))));
    for(int i=0;i<2;i++){ float c=floor(frX)+float(i)*19.,q=fract(sin(c*12.99)*4375.5),h=.42+.58*q,x=abs(fract(frX)-.5)*2.;
      float top=mix(h*mix(sqrt(max(0.,1.-x*x*.8)),1.-x*.8,frK),.6,frR);
      frM=max(frM,smoothstep(-frE,frE,top-frY)); frX+=.5; }
    diffuseColor.a*=frM*frC*smoothstep(560.,860.,frZ)*(1.-smoothstep(2600.,3300.,frZ));
    if(diffuseColor.a<.02)discard;
    diffuseColor.rgb=mix(vec3(.034,.085,.030),vec3(.029,.079,.030),frK)*(.84+.3*clamp(frY,0.,1.)); }`;
  const BUMP = "\n if(frW>0.)normal=normalize(normal+mat3(viewMatrix)*frBump);";
  const COLOR = "#include <color_fragment>", DUST = "#include <alphamap_fragment>", NORMAL = "#include <normal_fragment_maps>", FOGS = "#include <fog_fragment>";
  // 自己的深度範圍：八百公尺到六十公里。畫完就清掉深度，近處照常蓋在上面。
  const DEEP = `
  gl_Position.z=gl_Position.w*1.0270270-1621.6216;`;
  const land = { value: [0, 0, 0, 0] };
  function coat(m, kind) {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey(), put = kind === "ground" ? DUST : COLOR;
    m.onBeforeCompile = function (sh, r) {
      before.call(this, sh, r);
      let fs = sh.fragmentShader, vs = sh.vertexShader;
      // 陽光模組已經把霧換成自己的一段，兩種寫法都認得。
      const a = fs.indexOf("vec3 slV=-normalize(vViewPosition)"), lit = a > 0;
      const maps = (fs.match(/uniform sampler2D\w*\s+[^;]+/g) || []).join().split(",").filter(Boolean).length + !!m.map + 1;
      // 手機一個材質最多十六張貼圖，留一張給窗光。已經掛滿的地面磚不加森林，只換霧，才不會跟鄰磚有接縫。
      const full = maps <= 14;
      if ((!full && kind !== "ground") || fs.split(put).length !== 2 || fs.split(NORMAL).length !== 2 || (!lit && fs.split(FOGS).length !== 2)) { S.skip++; return; }
      if (!full) S.plain++;
      const mist = FOG.replace("FRSUN", lit ? SUN : "");
      if (lit) {
        const i = fs.lastIndexOf("#ifdef USE_FOG", a), tail = "gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+slA,fogFactor);", j = fs.indexOf("#endif", fs.indexOf(tail, a)) + 6;
        fs = fs.slice(0, i) + mist.trim() + fs.slice(j);
      } else fs = fs.replace(FOGS, () => mist);
      if (kind === "line") fs = "varying vec2 frT;varying float frZ;\n" + fs.replace(put, () => put + LINE);
      else if (full) fs = fs.replace(put, () => put + WOOD.replace("FRWHERE", kind === "ground" ? TREES : "")).replace(NORMAL, () => NORMAL + BUMP);
      if (kind === "far") fs = fs.replace("void main() {", "void main() {\n if(length(frP-cameraPosition)<3000.)discard;");
      vs = vs.replace("#include <begin_vertex>", "#include <begin_vertex>\n frP=(modelMatrix*vec4(position,1.)).xyz;frN=normalize(mat3(modelMatrix)*normal);");
      if (kind === "line") vs = "varying vec2 frT;varying float frZ;\n" + vs.replace("#include <project_vertex>", "#include <project_vertex>\n frT=uv;frZ=length(mvPosition.xyz);");
      if (kind === "far") vs = vs.replace("#include <project_vertex>", "#include <project_vertex>" + DEEP);
      sh.vertexShader = "varying vec3 frP,frN;\n" + vs; sh.fragmentShader = (full ? HEAD : HEAD.replace("uniform sampler2D frTex;", "")) + fs;
      Object.assign(sh.uniforms, { ...(full && { frTex: tex }), frO: land, frSky: sky, frVeil: veil });
    };
    m.customProgramCacheKey = () => key + "|far-" + kind;
    m.needsUpdate = true;
    S.mats++;
  }
  // 天空球 14 度高那一圈的平均色，算式跟天空球相同，雲量取方位平均。
  function high(sc) {
    const u = sc.__tw1?.sky?.material.uniforms, f = sc.fog?.color;
    if (!u || !f) return;
    const v = k => u[k]?.value || 0, n = v("night"), t = v("twilight"), r = v("rain"), il = u.islandLight?.value || [0, 0], am = il[1], c = u.tw3c?.value || [0, 0, 0], s = u.tw3s?.value || [0, 0, 0, 0];
    const fog = [f.r, f.g, f.b], cover = .58 + .36 * r, lit = .18 - .07 * r;
    let clear = mix3([.044, .212, .481], [.083, .126, .256], t);
    clear = mix3(mix3(clear, [.088, .126, .17], r), [.003, .008, .032], n);
    let air = mix3(fog, clear, .73), base = mix3(mix3([.29, .37, .53], [.26, .266, .331], t), [.105, .139, .18], r),
      edge = mix3(mix3([1.12, 1.03, .91], [1.26, .76, .47], t), [.63, .696, .732], r);
    if (il[0] > 0) {
      air = mix3(air, mix3(mix3([.031, .051, .17], [.036, .161, .416], am), mix3([.466, .172, .123], [.758, .39, .284], am), .16), il[0]);
      base = mix3(base, mix3([.162, .073, .074], [.226, .241, .381], am), il[0]);
      edge = mix3(edge, mix3([.94, .306, .201], [1.08, .608, .334], am), il[0]);
    }
    air = air.map((x, i) => x + v("tw3e") * [.010, .026, .085][i] * .52);
    const cloud = mix3(base, edge, lit).map((x, i) => x * (1 - .96 * n) + c[i] * s[2] * .7), out = mix3(air, cloud, cover), d = v("deep47");
    for (let i = 0; i < 3; i++) sky.value[i] = mix(out[i], fog[i], d);
    veil.value = v("mistVeil");
  }

  // ───────── 四公里外的山 ─────────
  // 高程檔只抓附近幾塊，全車共用。畫什麼由相機位置決定：從前後三個點往外掃，被更前面的山擋住的不畫。
  const tiles = new Map();
  let index = null, shape = null, job = null, last = null, seen = 0;
  const unpack = async (url, cells) => {
    const r = await fetch(url);
    if (!r.ok) throw Error("遠山高程 " + r.status);
    const b = await r.arrayBuffer(); S.files++; S.bytes += b.byteLength;
    const o = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    const m = cells + 1, n = m * m, z = new Int16Array(n);
    for (let k = 0; k < n; k++) {
      const g = o[k] | o[n + k] << 8, v = g >> 1 ^ -(g & 1), i = k % m, l = i ? z[k - 1] : 0, u = k >= m ? z[k - m] : 0;
      z[k] = v + (i && k >= m ? l + u - z[k - m - 1] : l || u);
    }
    return z;
  };
  function need(E, N) {
    if (!index) { index = {}; fetch(DATA + "index.json").then(r => r.json()).then(o => { for (const k in o) o[k].set = new Set(o[k].list); index = o; seen++; }).catch(e => { S.note = String(e); }); return; }
    for (const [k, R] of [["a", 14500], ["b", 45000]]) {
      const g = index[k]; if (!g) continue;
      const w = g.step * g.cells;
      for (let y = Math.floor((N - R) / w); y * w < N + R; y++) for (let x = Math.floor((E - R) / w); x * w < E + R; x++) {
        const id = k + x + "_" + y;
        if (!g.set.has(x + "_" + y) || tiles.has(id)) continue;
        if (Math.hypot(Math.max(0, x * w - E, E - (x + 1) * w), Math.max(0, y * w - N, N - (y + 1) * w)) > R) continue;
        tiles.set(id, null);
        unpack(DATA + id + ".bin", g.cells).then(z => { tiles.set(id, z); seen++; }).catch(e => { tiles.delete(id); S.waits++; if (S.waits > 6) { index = {}; job = null; S.note = String(e); } }); // 抓不到或瀏覽器太舊：只少掉最遠的山
      }
    }
  }
  // 格點高程（公尺）。沒有檔的地方是海或還沒到。
  function grid(k) {
    const { cells: n, unit } = index[k], rows = new Map();
    let X = 1e9, Y = 1e9, z = null;
    return (i, j) => {
      const x = Math.floor(i / n), y = Math.floor(j / n);
      if (x !== X || y !== Y) {
        const id = x * 1024 + (X = x, Y = y);
        z = rows.get(id);
        if (z === undefined) rows.set(id, z = tiles.get(k + x + "_" + y) || null);
      }
      return z ? z[(j - y * n) * (n + 1) + i - x * n] * unit : 0;
    };
  }
  const NEAR = 1300, SWAP = 14000, END = 45000, DROP = .87 / 12742000;
  function* carve(E, N, y, dx, dy, reach) {
    const mark = { a: new Set(), b: new Set() }, key = (i, j) => i * 65536 + j, at = { a: grid("a"), b: grid("b") };
    for (const f of [0, 1, -.6]) {
      const e = E + dx * reach * f, n = N + dy * reach * f, eye = y + 25;
      for (let q = 0; q < 720; q++) {
        const s = Math.sin(q * Math.PI / 360), c = Math.cos(q * Math.PI / 360);
        let top = -9;
        for (let d = NEAR; d < END;) {
          const k = d < SWAP ? "a" : "b", g = index[k].step, x = (e + s * d) / g, z = (n + c * d) / g, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
          const node = at[k], h = (node(i, j) * (1 - u) + node(i + 1, j) * u) * (1 - v) + (node(i, j + 1) * (1 - u) + node(i + 1, j + 1) * u) * v;
          if (h > 1) {
            const a = (h - eye - d * d * DROP) / d;
            if (a > top - .006) { mark[k].add(key(i, j)); if (d > SWAP - 900 && k === "a") { const G = index.b.step; mark.b.add(key(Math.floor((e + s * d) / G), Math.floor((n + c * d) / G))); } }
            if (a > top && d > 3400) top = a;
          }
          d += g * .8;
        }
        if (q % 20 === 19) yield;
      }
    }
    const P = [], M = [], C = [], I = [];
    for (const k of ["a", "b"]) {
      const g = index[k].step, node = at[k], id = new Map(), all = new Set();
      let n = 0;
      for (const v of mark[k]) for (const o of [0, 65536, -65536, 1, -1]) all.add(v + o);
      const vert = (i, j) => {
        const w = key(i, j); let r = id.get(w);
        if (r !== undefined) return r;
        const h = node(i, j), x = i * g - E, z = j * g - N, sx = node(i + 1, j) - node(i - 1, j), sz = node(i, j + 1) - node(i, j - 1), l = Math.hypot(sx, 2 * g, sz);
        const L = clamp((h - 12) / 210), F = .95 + .05 * Math.sin(i * g * .006 - j * g * .007);
        id.set(w, r = P.length / 3);
        P.push(x, h - (x * x + z * z) * DROP, -z); M.push(-sx / l, 2 * g / l, sz / l);
        C.push((.207 - .142 * L) * F, (.253 - .13 * L) * F, (.105 - .041 * L) * F);
        return r;
      };
      for (const v of all) {
        const i = Math.floor(v / 65536), j = v - i * 65536, d = Math.hypot((i + .5) * g - E, (j + .5) * g - N);
        if (d < NEAR || (k === "a" ? d > SWAP + 600 : d < SWAP - 1400)) continue;
        if (Math.max(node(i, j), node(i + 1, j), node(i, j + 1), node(i + 1, j + 1)) < 1) continue;
        const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), e = vert(i, j + 1);
        I.push(a, b, e, e, b, c);
        if (++n % 900 === 0) yield;
      }
    }
    return { P: new Float32Array(P), M: new Float32Array(M), C: new Float32Array(C), I: new Uint32Array(I), E, N };
  }
  // 每格最多做一點點，寧可晚幾格到。
  const chores = [];
  function chore() {
    const c = chores[0];
    if (!c) return false;
    const t0 = performance.now();
    let r;
    do r = c.it.next(); while (!r.done && performance.now() - t0 < 2);
    const dt = performance.now() - t0; S.slice = Math.max(S.slice, dt); c.ms = (c.ms || 0) + dt;
    if (r.done) { chores.shift(); S.line = c.ms; c.end(r.value); }
    return true;
  }
  function work(E, N, y) {
    need(E, N);
    if (!index?.a) return;
    if (!job) {
      const d = last ? Math.hypot(E - last.E, N - last.N) : 1e9;
      if (last && last.seen === seen && d < last.reach * .8) return;
      if ([...tiles.values()].includes(null)) return; // 等這一批都到了再建，不要每到一塊就重建一次
      const quick = last && d < 4e3 ? d / Math.max(.5, (performance.now() - last.t) / 1000) : 0, reach = quick > 25 ? 1800 : 700;
      last = { E, N, seen, t: performance.now(), reach, dx: last && d > 1 && d < 1e6 ? (E - last.E) / d : .7, dy: last && d > 1 && d < 1e6 ? (N - last.N) / d : .7 };
      job = { it: carve(E, N, y, last.dx, last.dy, reach), t: 0 };
    }
    const t0 = performance.now();
    let r;
    do r = job.it.next(); while (!r.done && performance.now() - t0 < 2);
    const dt = performance.now() - t0; job.t += dt; S.slice = Math.max(S.slice, dt);
    if (r.done) { S.ms = job.t; job = null; S.builds++; S.tris = r.value.I.length / 3; shape = r.value; shape.n = S.builds; }
  }

  // ───────── 掛進場景 ─────────
  const known = new WeakSet();
  const ready = m => !window.RideSunlight || window.RideSunlight.state.error || String(m.customProgramCacheKey()).includes("|sl");
  // 這段路的原點（TWD97）：地形磚的名字帶著磚號，跟它在場景裡的位置相減就是。
  function origin(group) {
    for (const o of group.children) {
      const q = /^E(-?\d+)_N(-?\d+)$/.exec(o.name);
      if (q) return [q[1] * 1280 - o.position.x, q[2] * 1280 + o.position.z];
    }
    return null;
  }
  // 近處稜線上的樹：山脊兩側都往下掉的地方，沿著脊立一排樹影，天際線才不會是一條光滑的線。
  // 八百公尺內原本就種了樹，靠近時淡掉。
  const TALL = 17;
  function* crest(g, r, o) {
    const H = new Map(), key = (i, j) => i * 65536 + j, put = (x, z, y) => {
      const i = (x + o[0]) / 80, j = (o[1] - z) / 80, a = Math.round(i), b = Math.round(j);
      if (Math.abs(i - a) < .01 && Math.abs(j - b) < .01 && y > 45) H.set(key(a, b), y);
    };
    const p = r.geometry.attributes.position.array;
    for (let k = 0; k < p.length; k += 3) { put(p[k], p[k + 2], p[k + 1]); if (k % 6000 === 0) yield; }
    for (const t of g.children) {
      const m = /^E-?\d+_N-?\d+$/.test(t.name) && t.children.find(c => c.name === "ground"), q = m && m.geometry.attributes.position.array, c = m && m.geometry.attributes.color.array;
      if (q) for (let y = 0; y < 65; y += 4) for (let x = 0; x < 65; x += 4) {
        const k = (y * 65 + x) * 3, v = c[k + 1] || 1;
        if (Math.abs(c[k] / v - .755) + Math.abs(c[k + 2] / v - .31) < .05 || Math.abs(c[k] / v - .791) + Math.abs(c[k + 2] / v - .241) < .05) put(q[k] + t.position.x, q[k + 2] + t.position.z, q[k + 1]);
      }
      yield;
    }
    const P = [], N = [], T = [], L = [], next = new Map(), long = new Set();
    let n = 0;
    const ridge = (k, a) => { const h = H.get(k), u = H.get(k + a), v = H.get(k - a); return h !== undefined && u !== undefined && v !== undefined && 2 * h - u - v > (a === 1 || a === 65536 ? 24 : 34); };
    for (const [k, h] of H) {
      if (++n % 1500 === 0) yield;
      for (const [d, a] of [[65536, 1], [1, 65536], [65535, 65537]]) { // 只沿著網格真的有的邊，走另一條對角線樹會浮在空中
        // 沿著懸崖往下的山脊（42 度以上）不種，遠看會是岩壁上一條深色斜線。
        if (!H.has(k + d) || Math.abs(H.get(k + d) - h) > (d === 65535 ? 102 : 72) || !ridge(k, a) || !ridge(k + d, a)) continue;
        L.push([k, k + d]);
        for (const [q, w] of [[k, k + d], [k + d, k]]) next.has(q) ? next.get(q).push(w) : next.set(q, [w]);
      }
    }
    // 接起來不到四個格點的零星樹列不畫，山頂上孤伶伶一小撮會像皇冠。
    const been = new Set();
    for (const k of next.keys()) {
      if (been.has(k)) continue;
      const S = [k]; been.add(k);
      for (const q of S) for (const w of next.get(q)) if (!been.has(w)) { been.add(w); S.push(w); }
      if (S.length > 3) for (const q of S) long.add(q);
    }
    n = 0;
    for (const [k, m] of L) {
      if (++n % 1500 === 0) yield;
      if (!long.has(k)) continue;
      const i = Math.floor(k / 65536), I = Math.floor(m / 65536), x = i * 80 - o[0], z = o[1] - (k - i * 65536) * 80, X = I * 80 - o[0], Z = o[1] - (m - I * 65536) * 80,
        h = H.get(k), l = Math.hypot(X - x, Z - z), u = (Math.imul(k, 2654435761) >>> 20), S = [], at = (f, y) => S.push([x + (X - x) * f, h + (H.get(m) - h) * f - y, z + (Z - z) * f, u + l * f]);
      // 一排樹的頭尾那三十公尺慢慢沒入地面，才不會像一道牆直直切斷。
      const head = next.get(k).length < 2, tail = next.get(m).length < 2;
      at(0, head ? TALL + 4 : 0); if (head) at(30 / l, 0); if (tail) at(1 - 30 / l, 0); at(1, tail ? TALL + 4 : 0);
      for (let q = 1; q < S.length; q++) {
        const [a, b, c, e] = S[q - 1], [A, B, C, E] = S[q];
        P.push(a, b - 16, c, A, B - 16, C, A, B + TALL, C, a, b - 16, c, A, B + TALL, C, a, b + TALL, c);
        T.push(e, 0, E, 0, E, 1, e, 0, E, 1, e, 1);
        for (let w = 0; w < 6; w++) N.push(0, 1, 0);
      }
    }
    return { P, N, T };
  }
  // 這兩份材質全車共用。離站時整段路的材質會被回收，它們留著，下一站才不用重新編譯。
  let range = null, line = null;
  const keep = m => { m.dispose = () => {}; return m; };
  const wrap = (v, w) => ((v % w) + w) % w;
  function find(sc) {
    for (const g of sc.children) {
      if (known.has(g) || !g.children?.length) continue;
      const r = g.children.find(o => o.name === "ridges" && o.isMesh);
      if (!r) { if (g.children.length > 3) known.add(g); continue; }
      if (!dress(g, r)) continue;
      known.add(g);
      const o = origin(g);
      if (!o) continue;
      const F = sc.__far ??= { mesh: null, n: 0, wait: [] }; F.o = o; F.kin = r;
      chores.push({ it: crest(g, r, o), end: v => {
        if (!g.parent || !v.P.length) return;
        const G = r.geometry.constructor, B = Object.getPrototypeOf(r.geometry.attributes.position.constructor), q = new G();
        q.setAttribute("position", new B(new Float32Array(v.P), 3)); q.setAttribute("normal", new B(new Float32Array(v.N), 3)); q.setAttribute("uv", new B(new Float32Array(v.T), 2));
        const t = new r.constructor(q, line ??= keep(new r.material.constructor({ transparent: true, depthWrite: false, side: 2 })));
        t.name = "farTrees"; t.visible = false; t.renderOrder = 3; g.add(t); t.updateMatrixWorld(); F.trees = t; F.wait.push(t); S.trees = v.P.length / 18;
      } });
    }
  }
  const TILE = /^E-?\d+_N-?\d+$/;
  // 這一塊地的遠山和地形磚一起加料，任何一份材質還沒輪到陽光模組就下一格再來。
  function dress(g, r) {
    if (!tex.value) return false;
    const list = [[r.material, "ridge"]];
    for (const o of g.children) if (TILE.test(o.name)) { const m = o.children.find(c => c.name === "ground")?.material; if (m) list.push([m, "ground"]); }
    if (!list.every(([m]) => m.userData.far || ready(m))) return false;
    for (const [m, kind] of list) if (!m.userData.far) { m.userData.far = 1; coat(m, kind); }
    return true;
  }
  function hang(sc, F) {
    const r = F.kin, G = r.geometry.constructor, A = r.geometry.attributes.position.constructor;
    if (!shape || F.n === shape.n) return;
    if (!shape.g) {
      const g = shape.g = new G(), B = Object.getPrototypeOf(A);
      g.setAttribute("position", new B(shape.P, 3)); g.setAttribute("normal", new B(shape.M, 3)); g.setAttribute("color", new B(shape.C, 3)); g.setIndex(new B(shape.I, 1));
      shape.P = shape.M = shape.C = shape.I = null;
    }
    if (!F.mesh) {
      F.mesh = new r.constructor(shape.g, range ??= keep(new r.material.constructor({ vertexColors: true })));
      F.mesh.name = "farRidges"; F.mesh.frustumCulled = false; F.mesh.renderOrder = -4.5; F.mesh.visible = false;
      F.mesh.onAfterRender = q => q.clearDepth();
      F.wait.push(F.mesh); sc.add(F.mesh);
    }
    // 換下來的那份要還給顯示卡；別段路若還在用，下次畫到會自己再上傳。
    if (F.mesh.geometry !== shape.g) F.mesh.geometry.dispose();
    F.mesh.geometry = shape.g; F.mesh.position.set(shape.E - F.o[0], 0, F.o[1] - shape.N); F.mesh.updateMatrixWorld(); F.n = shape.n;
  }
  function world(sc, cam, renderer) {
    find(sc);
    const F = sc.__far;
    if (!F || !cam.isPerspectiveCamera) return;
    high(sc);
    const o = land.value;
    o[0] = wrap(F.o[0], WIDE); o[1] = -wrap(F.o[1], WIDE); o[2] = wrap(F.o[0], 1e5); o[3] = -wrap(F.o[1], 1e5);
    const p = cam.matrixWorld.elements;
    if (cam.near > .03) { if (!chore()) work(F.o[0] + p[12], F.o[1] - p[14], Math.max(0, p[13])); hang(sc, F); }
    // 新的山先在背景編好著色器再露面，畫面才不會頓一下。
    for (const m of F.wait.splice(0)) {
      const go = () => { m.userData.on = true; };
      if (globalThis.ready90 && !m.material.userData.far) ready90.wait(m, { scene: sc }).then(go); else if (renderer.compileAsync && !m.material.userData.far) renderer.compileAsync(m, cam, sc).then(go, go); else go();
    }
    for (const m of [range, line]) if (m && !m.userData.far && tex.value && ready(m)) { m.userData.far = 1; coat(m, m === range ? "far" : "line"); }
    // 隧道深處外面全黑，不用畫。
    const out = !(sc.fog.density > .008);
    for (const m of [F.mesh, F.trees]) if (m) m.visible = out && !!m.userData.on && !!m.material.userData.far;
  }
  // 後製的角落陰影用固定的近平面 0.105 公尺換算距離。車外視角會把近平面推遠，一公里外的山就被當成幾十公尺，
  // 畫滿一條條像皺紋的陰影。這裡讓它知道真正的近平面，遠處就不畫；近處的陰影跟原本一樣。
  const lens = { value: 1 };
  function crease(sc) {
    const m = sc.children[0]?.material;
    if (!m?.uniforms?.ao90px || !m.uniforms.zBuffer || m.uniforms.frLens) return;
    m.uniforms.frLens = lens;
    m.fragmentShader = "uniform float frLens;\n" + m.fragmentShader.replace("if(z>132.)", "if(z*frLens>132.)").replace("smoothstep(68.,131.,z)", "smoothstep(68.,131.,z*frLens)");
    m.needsUpdate = true;
  }
  Object.defineProperty(Object.prototype, "fog", {
    configurable: true, enumerable: false, get: fog0.get,
    set(v) {
      fog0.set.call(this, v);
      if (this?.isScene !== true || this.__farHook) return;
      this.__farHook = 1;
      const ds = Object.getOwnPropertyDescriptor(this, "onBeforeRender"), prev = ds?.get?.call(this);
      if (!prev) return;
      const mine = function (renderer, sc, cam, rt) {
        prev.call(this, renderer, sc, cam, rt);
        try { if (!this.fog) crease(this); else { if (cam.isPerspectiveCamera && cam.far > 4400) lens.value = cam.near / .105; S.on ? world(this, cam, renderer) : high(this); } } catch (e) { quit(e); }
      };
      Object.defineProperty(this, "onBeforeRender", { configurable: true, get: () => mine, set: ds.set });
    }
  });
  // 換到下一段路之前會先編譯好材質，山和地面也要趕在那時候加料。那時一次只送來一個物件，不能等整塊地都到齊：
  // 等不到就會全部留到換過去的那一格才編譯，畫面頓一下。還沒露面，先後加料看不出接縫。
  const sun = window.RideSunlight, KIND = { ridges: "ridge", ground: "ground", farRidges: "far", farTrees: "line" };
  if (sun) { const early = sun.early; sun.early = o => { early(o); if (S.on && tex.value) try { o.traverse(q => {
    const m = q.isMesh && q.material, kind = Object.hasOwn(KIND, q.name) && KIND[q.name];
    if (!kind || !m.customProgramCacheKey || m.userData.far || !ready(m) || kind === "ground" && !TILE.test(q.parent?.name)) return;
    m.userData.far = 1; coat(m, kind);
  }); } catch (e) { quit(e); } }; }
  window.RideFar = { state: S, tiles, sky, need, carve, canopy, crest, get shape() { return shape; }, off() { S.on = false; } };
})();
