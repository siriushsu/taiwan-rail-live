// 陽光。太陽低的時候，向陽面暖、背陽面冷，朝太陽看過去的空氣也比較亮。所有畫質都有。
// 精細畫質另外加光束、泛光和自動曝光。只改窗外，不碰駕駛室與車廂。
;(() => {
  "use strict";
  const fog0 = Object.getOwnPropertyDescriptor(Object.prototype, "fog");
  if (!fog0?.set) return;
  const S = { on: true, mats: 0, skip: 0, posts: 0, passes: 0, error: null };
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const quit = e => { if (S.error) return; S.error = String(e?.stack || e); S.on = false; console.warn("[陽光] 停用：" + S.error); };

  // ───────── 窗外的材質 ─────────
  const U = {
    slSun: { value: [0, 1, 0] },   // 太陽方向（相機座標）
    slSide: { value: [1, 0, 0] },  // 太陽的水平方向（相機座標）
    slWarm: { value: [1, 1, 1] }, slCool: { value: [1, 1, 1] },
    slGlow: { value: [0, 0, 0] }, slHalo: { value: [0, 0, 0] }, slK: { value: 0 }
  };
  // 線性 RGB。glow 是暮光天空在地平線加的光，與天空球同色同量，遠山才會融進天空。
  const DAWN = { warm: [1.30, 1.06, .76], cool: [.72, .82, .98], glow: [.38, .174, .046] };
  const DUSK = { warm: [1.32, 1.05, .72], cool: [.68, .79, .95], glow: [.38, .089, .025] };
  const NOON = { warm: [1.10, 1.02, .92], cool: [.86, .93, 1.08] };

  const LIGHT = "#include <lights_fragment_begin>", FOG = "#include <fog_fragment>";
  const HEAD = "uniform vec3 slSun,slSide,slWarm,slCool,slGlow,slHalo;uniform float slK;\n";
  const SIDES = `
  #if defined( RE_IndirectDiffuse )
  irradiance*=mix(vec3(1.),mix(slCool,slWarm,smoothstep(-.7,.9,dot(geometryNormal,slSide))),slK);
  #endif`;
  const AIR = `
  #ifdef USE_FOG
   // 兩項跟天空球畫朝陽側與日輪外圈的算式相同。
   vec3 slV=-normalize(vViewPosition);float slS=max(0.,1.-length(slV-slSun));slS*=slS;slS*=slS;
   vec3 slA=slGlow*pow(max(dot(slV,slSun),0.),7.)+slHalo*slS*(.37+.54*slS*slS*slS);
   #ifdef FOG_EXP2
   // 八百公尺外改成大約跟距離成正比，山、樹、房子才會一層比一層淡，不會過一公里突然全白。遠山模組用同一條。
   float slQ=vFogDepth/800.;
   float fogFactor=1.-exp(-fogDensity*fogDensity*6.4e5*(slQ>1.?pow(slQ,.85):slQ*slQ)*(1.+3.*slA.r));
   #else
   float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
   #endif
   gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+slA,fogFactor);
  #endif`;
  // 影子只算到列車附近。越靠近範圍邊緣越淡，房子和高架橋的長影子才不會被切成一直線。
  const PARS = "#include <shadowmap_pars_fragment>", EDGE = `
#ifdef USE_SHADOWMAP
float slShadow(sampler2D m,vec2 s,float k,float b,float r,vec4 c){vec2 e=abs(c.xy/c.w-.5);return getShadow(m,s,k*(1.-smoothstep(.34,.49,max(e.x,e.y))),b,r,c);}
#define getShadow slShadow
#endif
`;
  const seen = new WeakSet();
  function paint(m) {
    seen.add(m);
    if (!(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial)) return;
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (sh, r) {
      before.call(this, sh, r);
      const fs = sh.fragmentShader;
      if (fs.split(LIGHT).length !== 2 || fs.split(FOG).length !== 2) { S.skip++; return; }
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = HEAD + fs.replace(PARS, () => PARS + EDGE).replace(LIGHT, () => LIGHT + SIDES).replace(FOG, () => AIR);
    };
    m.customProgramCacheKey = () => key + "|sl";
    m.needsUpdate = true;
    S.mats++;
  }
  const cover = root => root.traverse(o => {
    if (o.isMesh && o.material) for (const m of [].concat(o.material)) if (!seen.has(m)) paint(m);
  });
  function world(sc, cam) {
    // 夜景模組剛掃過新材質的那一格一起改，才只編譯一次。
    if (sc.__tw3?.scan === 0 && sc.__tw3.n >= 0) cover(sc);
    const F = window.RideEnv2?.look?.F, sun = sc.__tw1?.sun;
    U.slK.value = 0; U.slGlow.value.fill(0); U.slHalo.value.fill(0);
    if (!S.on || !F || !sun) return;
    const clear = clamp(window.RideEnv.state.k) * (1 - sm(0, .12, F.rain)) * (1 - sm(.04, .55, F.fog)) * (1 - sm(.5, .99, F.cloud)),
      low = clear * sm(-4, 1, F.el) * (1 - sm(9, 24, F.el)), day = .55 * clear * sm(9, 24, F.el), k = U.slK.value = low + day;
    if (!(k > 0)) return;
    const c = F.am ? DAWN : DUSK, t = low / k, sky = sc.__tw1.sky?.material.uniforms, w = sky?.twilight?.value || 0,
      glow = window.__islandLight?.strength || 0, halo = .65 * clear * (1 - F.N);
    for (let i = 0; i < 3; i++) {
      U.slWarm.value[i] = NOON.warm[i] + (c.warm[i] - NOON.warm[i]) * t;
      U.slCool.value[i] = NOON.cool[i] + (c.cool[i] - NOON.cool[i]) * t;
      U.slGlow.value[i] = c.glow[i] * glow;
      U.slHalo.value[i] = halo * [1, .89 - .37 * w, .68 - .45 * w][i];
    }
    const a = sun.matrixWorld.elements, b = sun.target.matrixWorld.elements, v = cam.matrixWorldInverse.elements;
    const d = [a[12] - b[12], a[13] - b[13], a[14] - b[14]];
    const turn = (x, y, z, out) => {
      const l = Math.hypot(x, y, z) || 1;
      for (let i = 0; i < 3; i++) out[i] = (v[i] * x + v[i + 4] * y + v[i + 8] * z) / l;
    };
    turn(d[0], d[1], d[2], U.slSun.value);
    turn(d[0], 0, d[2], U.slSide.value);
  }

  // ───────── 精細畫質的後製 ─────────
  const level = () => { try { return parent.RideQuality.level(); } catch { /* 單獨開啟 */ } };
  const fine = () => level() === "fine";
  // 陰影的粗細與反鋸齒在搭好場景時就定了。換了畫質當場跟上，不必等到下一站；輕量的車包沒開陰影，要下次上車。
  let picture = null;
  function fit(sun, rt) {
    const now = level();
    if (!now || !sun?.castShadow) return;
    const { shadow } = sun, size = now === "fine" ? 2048 : 1024, samples = now === "fine" ? 4 : 0;
    if (shadow.mapSize.x !== size) { shadow.mapSize.setScalar(size); shadow.map?.dispose(); shadow.map = null; }
    // 這一格正畫在上面，畫完才能換。
    if (rt && rt.texture === picture && rt.samples !== samples) queueMicrotask(() => { if (rt.samples !== samples) { rt.samples = samples; rt.dispose(); } });
  }
  const P = { slLight: { value: null }, slEye: { value: null }, slOn: { value: 0 } };
  const ANCHOR = "float dist=length((tex-sunUV.xy)*vec2(aspect,1.));", TEX = "varying vec2 tex;";
  const MIX = `if(slOn>0.){
   vec2 slP=1./vec2(textureSize(slLight,0));
   vec4 slL=.25*(texture2D(slLight,uv+slP*vec2(1.,.5))+texture2D(slLight,uv+slP*vec2(-.5,1.))+texture2D(slLight,uv+slP*vec2(-1.,-.5))+texture2D(slLight,uv+slP*vec2(.5,-1.)));
   color=(color+slL.rgb+mix(vec3(1.,.74,.44),vec3(1.,.60,.31),twilight)*slL.a)*mix(1.,texture2D(slEye,vec2(.5)).r,slOn);
  }
  `;
  let T = null, gear = null;
  import(new URL("three.js", document.baseURI).href).then(m => { T = m; }).catch(quit);
  const film = sc => sc.children.find(o => o.material?.uniforms?.windowEye && o.material.uniforms.picture)?.material;

  class Gear {
    constructor() {
      const rt = (o = {}) => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, ...o });
      this.bright = rt({ generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
      this.light = rt();
      this.eyes = [rt(), rt()];
      // 月台視角會略過近平面小於 .03 的鏡頭。
      this.cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 10); this.cam.position.z = 1;
      // 不另建場景：天氣模組會把每個新場景都當成車窗場景掛上去。
      this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
      this.last = 0;
      const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({
        uniforms, fragmentShader: "varying vec2 tex;" + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: "varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}"
      });
      const u = () => ({ value: null });
      this.u = { picture: u(), zBuffer: u(), px: { value: new T.Vector2() }, cut: { value: 1 } };
      // 亮部留給泛光；透明度記「這裡看得到多亮的天空」，留給光束。
      this.first = pass(this.u, `
        uniform sampler2D picture,zBuffer;uniform vec2 px;uniform float cut;
        void main(){
          vec3 sum=vec3(0.);float w=0.,sky=0.;
          for(int i=0;i<4;i++){
            vec2 q=tex+px*(vec2(float(i&1),float(i>>1))*2.-1.);
            vec3 c=clamp(texture2D(picture,q).rgb,0.,6.);
            float l=dot(c,vec3(.2126,.7152,.0722)),k=1./(1.+l),z=.105/(1.-texture2D(zBuffer,q).x*(1.-.105/4700.));
            sum+=c*k;w+=k;sky+=smoothstep(3600.,4300.,z)*min(l,1.4);
          }
          vec3 c=sum/w;float m=max(c.r,max(c.g,c.b));
          gl_FragColor=vec4(c*smoothstep(cut,cut*2.4,m),sky*.25);
        }`);
      this.v = { bright: { value: this.bright.texture }, sun: { value: new T.Vector4() }, aspect: { value: 1 }, size: { value: new T.Vector2() } };
      this.second = pass(this.v, `
        uniform sampler2D bright;uniform vec4 sun;uniform float aspect;uniform vec2 size;
        float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
        void main(){
          vec3 b=vec3(0.);float w=0.;
          for(int i=0;i<6;i++){
            float l=float(i),k=exp(-.34*l);vec2 e=.75*exp2(l)/size;
            b+=k*.25*(textureLod(bright,tex+e,l).rgb+textureLod(bright,tex-e,l).rgb
              +textureLod(bright,tex+vec2(e.x,-e.y),l).rgb+textureLod(bright,tex+vec2(-e.x,e.y),l).rgb);
            w+=k;
          }
          float s=0.;
          if(sun.z>0.){
            vec2 d=(sun.xy-tex)*.96;float n=0.,j=grain(gl_FragCoord.xy);
            for(int i=0;i<26;i++){
              float t=(float(i)+j)/26.,k=1.-.4*t;vec2 q=tex+d*t,r=(q-sun.xy)*vec2(aspect,1.);
              s+=k*textureLod(bright,q,1.).a*exp(-dot(r,r)*5.);n+=k;
            }
            float r=length((tex-sun.xy)*vec2(aspect,1.));
            s*=sun.z*(exp(-r*2.1)+.10)/n;
          }
          gl_FragColor=vec4(b/w*sun.w,s/(1.+1.7*s));
        }`);
      // 眼睛適應明暗的速度：變亮時快一點，變暗時慢一點。
      this.e = { picture: this.u.picture, was: u(), key: { value: new T.Vector4() }, dt: { value: 0 } };
      this.third = pass(this.e, `
        uniform sampler2D picture,was;uniform vec4 key;uniform float dt;
        void main(){
          float s=0.,w=0.;
          for(int y=0;y<7;y++)for(int x=0;x<10;x++){
            vec2 q=(vec2(float(x),float(y))+.5)/vec2(10.,7.);float k=exp(-4.*dot(q-.5,q-.5));
            s+=k*log(clamp(dot(texture2D(picture,q).rgb,vec3(.2126,.7152,.0722)),0.,4.)+.006);w+=k;
          }
          float now=clamp(pow(key.x/exp(s/w),key.w),key.y,key.z),old=texture2D(was,vec2(.5)).r;
          gl_FragColor=vec4(old>0.?mix(old,now,1.-exp(-dt*(now<old?1.5:.8))):now,exp(s/w),0.,1.);
        }`);
    }
    draw(renderer, material, target) {
      this.quad.material = material;
      renderer.setRenderTarget(target); renderer.render(this.quad, this.cam);
    }
    run(renderer, post) {
      const u = post.uniforms, a = u.picture.value, w = a.image.width, h = a.image.height, F = window.RideEnv2.look.F,
        x = Math.max(8, w >> 2), y = Math.max(8, h >> 2), now = performance.now(), dt = (now - this.last) / 1e3;
      for (const rt of [this.bright, this.light]) if (rt.width !== x || rt.height !== y) rt.setSize(x, y);
      this.last = now;
      this.u.picture.value = a; this.u.zBuffer.value = u.zBuffer.value; this.u.px.value.set(1 / w, 1 / h);
      this.v.size.value.set(x, y); this.v.aspect.value = u.aspect.value;
      // 太陽稍微出了畫面，光束還會照進來，再遠就沒有。
      const s = u.sunUV.value, out = Math.max(0, Math.abs(s.x - .5) - .5, Math.abs(s.y - .5) - .5),
        low = 1 - .72 * sm(12, 40, F.el), N = F.N, open = clamp(window.RideEnv.state.k);
      this.v.sun.value.set(s.x, s.y, u.showSun.value * (1 - sm(0, .3, out)) * low * sm(-3, 1, F.el) * (1 - N) *
        (1 - sm(.02, .3, F.rain)) * (1 - .7 * sm(.3, .9, F.cloud)) * (1 - u.deep47.value) * .85, .20 + .22 * N);
      this.u.cut.value = .85 - .55 * N;
      // key：正常天色的平均亮度、最暗與最亮的倍率、適應的程度。
      this.e.key.value.set(.165, .80, 1 + .34 * (1 - N * open), .35);
      this.e.dt.value = dt > 1.5 ? 99 : dt;
      this.e.was.value = this.eyes[0].texture;
      const old = renderer.getRenderTarget(), auto = renderer.autoClear;
      renderer.autoClear = false;
      this.draw(renderer, this.first, this.bright);
      this.draw(renderer, this.second, this.light);
      this.draw(renderer, this.third, this.eyes[1]);
      renderer.setRenderTarget(old); renderer.autoClear = auto;
      this.eyes.reverse();
      P.slLight.value = this.light.texture; P.slEye.value = this.eyes[0].texture;
      S.passes++;
    }
  }
  function finish(renderer, sc) {
    P.slOn.value = 0;
    const c = sc.__sl;
    if (c.n !== sc.children.length) { c.n = sc.children.length; c.post = film(sc); }
    const m = c.post;
    if (!m) return;
    picture = m.uniforms.picture.value;
    if (!S.on || !T || !window.RideEnv2?.look || !fine()) return;
    if (!m.uniforms.slOn) {
      if (![ANCHOR, TEX].every(s => m.fragmentShader.split(s).length === 2)) return quit("後製著色器的接點變了");
      Object.assign(m.uniforms, P);
      m.fragmentShader = m.fragmentShader.replace(TEX, "uniform sampler2D slLight,slEye;uniform float slOn;" + TEX).replace(ANCHOR, MIX + ANCHOR);
      m.needsUpdate = true;
      S.posts++;
    }
    (gear ||= new Gear()).run(renderer, m);
    P.slOn.value = 1;
  }

  // 每個新場景都會先設 fog。排在天空、天氣與夜景之後，讀到的是當格最後的太陽與霧。
  Object.defineProperty(Object.prototype, "fog", {
    configurable: true, enumerable: false, get: fog0.get,
    set(v) {
      fog0.set.call(this, v);
      if (this?.isScene !== true || this.__sl) return;
      this.__sl = { n: -1, post: null };
      const ds = Object.getOwnPropertyDescriptor(this, "onBeforeRender"), prev = ds?.get?.call(this);
      if (!prev) return;
      const mine = function (renderer, sc, cam, rt) {
        prev.call(this, renderer, sc, cam, rt);
        if (S.error) return;
        try { if (this.fog) { fit(this.__tw1?.sun, rt); world(this, cam); } else finish(renderer, this); } catch (e) { P.slOn.value = 0; quit(e); }
      };
      Object.defineProperty(this, "onBeforeRender", { configurable: true, get: () => mine, set: ds.set });
    }
  });
  window.RideSunlight = { early: o => { if (!S.error) cover(o); }, state: S, uniforms: U, post: P, get gear() { return gear; } };
})();
