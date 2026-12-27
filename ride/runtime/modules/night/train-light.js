// 本車照在外面的光與車底的暗。做法跟車頭燈一樣：加在窗外每個材質裡，照每一點真正的位置與朝向算，
// 所以路堤的斜坡、月台、橋面、隧道壁都自己對得上，底下沒有東西的地方就沒有光。
// 只有車外視角在畫的時候才算，列車在哪裡由 outside/glow.mjs 每格交過來。省電畫質不載。
;(() => {
  "use strict";
  const fog0 = Object.getOwnPropertyDescriptor(Object.prototype, "fog");
  if (!fog0?.set || new URLSearchParams(location.search).get("quality") === "low") return;
  const N = 20, K = N + 1; // 列車沿著軌道切成幾段；後面六格放整體的數字
  const S = { n: N, train: null, mats: 0, plain: 0, skip: 0, error: null };
  // 每一格：軌道偏離「車頭到車尾那條直線」多少、高度、離車頭多遠、斜率（再加 8×橋的比例 0～63，在橋上越往橋面下越照不到）
  // 接著是 起點＋直線長、直線方向＋每公尺幾格、側向＋最左、上方＋最右（都是相機座標）、窗光強度＋車身半寬＋窗高＋車底暗部、窗戶表換算＋暗部半寬＋車頭前面多留幾公尺
  const D = new Float32Array((K + 6) * 4), U = { tlN: { value: D }, tlT: { value: null } };
  const quit = e => { if (S.error) return; S.error = String(e?.stack || e); D[K * 4 + 3] = 0; console.warn("[窗光] 停用：" + S.error); };
  const HEAD = `uniform vec4 tlN[${K + 6}];uniform sampler2D tlT;\n`;
  const body = flat => `
  if(tlN[${K}].w>0.){
   vec4 tlO=tlN[${K}],tlA=tlN[${K + 1}],tlB=tlN[${K + 2}],tlU=tlN[${K + 3}];
   vec3 tlq=-vViewPosition-tlO.xyz;float tla=dot(tlq,tlA.xyz),tlb=dot(tlq,tlB.xyz);
   if(tla>0.&&tla<tlO.w&&tlb>tlB.w&&tlb<tlU.w){
    vec4 tlP=tlN[${K + 4}],tlZ=tlN[${K + 5}];
    float tlf=tla*tlA.w;int tli=int(tlf);tlf-=float(tli);vec4 tlm=tlN[tli],tln=tlN[tli+1];
    vec2 tlk=floor((vec2(tlm.w,tln.w)+4.)*.125);tlm.w-=8.*tlk.x;tln.w-=8.*tlk.y;tln=mix(tlm,tln,tlf);
    float tld=tlb-tln.x,tlc=inversesqrt(1.+tln.w*tln.w),tls=tln.w*tlc,tlx=abs(tld)*tlc,tly=dot(tlq,tlU.xyz)-tln.y;
    float tlz=(tln.z+tld*tls)*tlZ.x+tlZ.y,tlw=tlx-tlP.y,tlh=tlP.z-tly,tlg=mix(1.,smoothstep(-3.2,-1.25,tly),mix(tlk.x,tlk.y,tlf)/63.);
    outgoingLight*=1.-tlP.w*(1.-smoothstep(.34,1.,tlx*tlZ.z))*smoothstep(-1.4,-.7,tly)*(1.-smoothstep(.25,.5,tly))*smoothstep(-.6,1.2,min(tlz,1.-tlz)/tlZ.x-tlZ.w);
    if(tlP.x>0.&&tlw>0.&&tlg>0.){
     float tlr=tlw*tlw+tlh*tlh+1.,tll=sqrt(tlr);vec3 tlv=((tlA.xyz*tls-tlB.xyz*tlc)*sign(tld)*tlw+tlU.xyz*tlh)/tll;
     float tle=${flat ? "smoothstep(0.,.03,min(tlz,1.-tlz))*.5" : "dot(textureLod(tlT,vec2(tlz,.5),0.),max(1.-abs(clamp(log2(.35+.42*tll),0.,3.)-vec4(0.,1.,2.,3.)),0.))"};
     vec3 tlc3=diffuseColor.rgb*vec3(1.,.93,.82)*tlP.x*tle*tlg*tlw/tlr*max(dot(normal,tlv)*.85+.15,0.)*(1.-smoothstep(4.,9.,tlw));
     outgoingLight+=tlc3/(1.+1.8*max(tlc3.r,tlc3.g)); // 白色欄杆貼著窗也不會比車窗還亮
    }
   }
  }`, BODY = body(false), PLAIN = body(true);
  const AT = "#include <opaque_fragment>", seen = new WeakSet();
  function paint(m) {
    seen.add(m);
    if (!(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial)) return;
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (sh, r) {
      before.call(this, sh, r);
      // 複製出來的材質（高架站挖開的地面）會連原本加過的一起帶過來，再加一次就編不過
      if (sh.fragmentShader.includes("tlN[") || sh.fragmentShader.split(AT).length !== 2) { S.skip++; return; }
      // 地面一次用到十幾張貼圖，手機最多十六張；再加就超過的，改成不分窗格的一片光
      const maps = (sh.fragmentShader.match(/uniform\s+(?:\w+p\s+)?sampler\w+\s+[^;]+/g) || []).join().split(",").filter(Boolean).length + (m.map ? 1 : 0) + (m.alphaMap ? 1 : 0) + 1, full = maps > 15;
      if (full) S.plain++;
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = HEAD + sh.fragmentShader.replace(AT, () => (full ? PLAIN : BODY) + "\n" + AT);
    };
    m.customProgramCacheKey = () => key + "|tl";
    m.needsUpdate = true;
    S.mats++;
  }
  const cover = o => {
    if (o.name === "本車外觀") return; // 自己的車身與轉向架不照
    if (o.isMesh && o.material) for (const m of [].concat(o.material)) if (!seen.has(m)) paint(m);
    for (const c of o.children) cover(c);
  };
  function world(sc, cam) {
    if (sc.__tw3?.scan === 0 && sc.__tw3.n >= 0) cover(sc); // 跟夜景、陽光同一格加，才只編譯一次
    const t = S.train; D[K * 4 + 3] = 0;
    if (!t || t.scene !== sc) return;
    const v = cam.matrixWorldInverse.elements, o = t.o, a = t.a;
    for (let i = 0, k = K * 4; i < 3; i++, k++) {
      D[k] = v[i] * o[0] + v[i + 4] * o[1] + v[i + 8] * o[2] + v[i + 12];
      D[k + 4] = v[i] * a[0] + v[i + 8] * a[1];
      D[k + 8] = v[i + 8] * a[0] - v[i] * a[1];
      D[k + 12] = v[i + 4];
    }
    D[K * 4 + 3] = t.length;
  }
  // 掛在陽光後面：每個新場景都會先設 fog
  Object.defineProperty(Object.prototype, "fog", {
    configurable: true, enumerable: false, get: fog0.get,
    set(v) {
      fog0.set.call(this, v);
      if (this?.isScene !== true || this.__tl) return;
      this.__tl = true;
      const ds = Object.getOwnPropertyDescriptor(this, "onBeforeRender"), prev = ds?.get?.call(this);
      if (!prev) return;
      const mine = function (renderer, sc, cam, rt) {
        prev.call(this, renderer, sc, cam, rt);
        if (!S.error && this.fog) try { world(this, cam); } catch (e) { quit(e); }
      };
      Object.defineProperty(this, "onBeforeRender", { configurable: true, get: () => mine, set: ds.set });
    }
  });
  const sun = window.RideSunlight, early = sun?.early; // 下一段路預先編譯時也一起加
  if (early) sun.early = o => { early(o); if (!S.error) try { cover(o); } catch (e) { quit(e); } };
  window.RideTrainLight = { state: S, data: D, at: K * 4, uniforms: U };
})();
