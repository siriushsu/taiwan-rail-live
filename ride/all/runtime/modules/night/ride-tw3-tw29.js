;
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.get("tw3") === "0" || Q.get("tw2") === "0" || Q.get("tw1") === "0") return;
  const d0 = Object.getOwnPropertyDescriptor(Object.prototype, "fog");
  if (!d0 || !d0.set) return;
  const LINE = Q.get("line") || "";
  const LOW = Q.get("quality") === "low";
  const DRIVERLESS = /^mrt-(BR|Y)-/.test(LINE);
  const URBAN = /^(mrt|tmrt|krtc|tymc|ntmc|lrt|klrt)-/.test(LINE) ? 1 : /^(tra-west|tra-north|thsr)/.test(LINE) ? 0.55 : 0.25;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const sm = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const lin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const rgb = (h) => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
  const S = { on: true, scenes: 0, mats: 0, kinds: {}, sky: 0, rod: 0, ri: 0, frames: 0, error: null, low: LOW };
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
  const U = {
    tw3a: { value: [0, 0, 0, 0] },
    tw3s: { value: 0 },
    // x 車頭燈、y 窗燈、z 遠光（照得遠）、w 車站補光；路燈由街道模組照
    tw3hp: { value: [0, 0, 0] },
    // 車頭燈位置（相機座標）
    tw3hd: { value: [0, 0, -1] }
    // 車頭燈方向（相機座標）
  };
  const SKY = { tw3e: { value: 0 }, tw3s: { value: [0, 0, 0, 0] }, tw3m: { value: [-0.93, 0.25, 0.12] }, tw3c: { value: [0, 0, 0] } };
  {
    const m = SKY.tw3m.value, l = Math.hypot(...m);
    for (let i = 0; i < 3; i++) m[i] /= l;
  }
  Object.defineProperty(Object.prototype, "fog", {
    configurable: true,
    enumerable: false,
    get: d0.get,
    set(v) {
      d0.set.call(this, v);
      if (this && this.isScene === true) hook(this);
    }
  });
  function hook(sc) {
    if (sc.__tw3) return;
    sc.__tw3 = { n: -1, scan: 0 };
    S.scenes++;
    SC.push(new WeakRef(sc));
    const ds = Object.getOwnPropertyDescriptor(sc, "onBeforeRender");
    if (!ds || !ds.get) return;
    const inner = ds.get.call(sc);
    const mine = function(r, s, cam, rt) {
      const w = this.__tw3;
      if (!r.__tw3c) early(r);
      unDim(w);
      inner.call(this, r, s, cam, rt);
      try {
        apply(this, cam);
      } catch (e) {
        if (!S.error) {
          S.error = String(e && e.message || e);
          console.warn("[tw3] 停用：" + S.error);
        }
      }
      w.depth = (w.depth || 0) + 1;
    };
    Object.defineProperty(sc, "onBeforeRender", { configurable: true, get() {
      return mine;
    }, set: ds.set });
    const da = Object.getOwnPropertyDescriptor(sc, "onAfterRender");
    if (!da || "value" in da) {
      const prev = sc.onAfterRender;
      sc.onAfterRender = function(...a) {
        const w = this.__tw3;
        w.depth = Math.max(0, (w.depth || 0) - 1);
        const f = w.dimF;
        unDim(w);
        if (w.depth > 0 && f) doDim(w, f);
        return prev && prev.apply(this, a);
      };
    }
  }
  function unDim(w) {
    if (w.restore) {
      for (const [o, v] of w.restore) o.intensity = v;
      w.restore = null;
    }
    w.dimF = 0;
  }
  function doDim(w, f) {
    if (!w.pl || !w.pl.length) return;
    unDim(w);
    w.restore = [];
    w.dimF = f;
    for (const o of w.pl) {
      w.restore.push([o, o.intensity]);
      o.intensity *= f;
    }
    S.pl = 1;
  }
  const live = () => {
    const R = window.RideEnv;
    return S.on && R && R.state.on && !R.state.manual && R.look && Number.isFinite(R.look.N) && window.RideEnv2 && RideEnv2.look;
  };
  let stamp = -1, F = null;
  function frame() {
    const now = performance.now();
    if (stamp === now) return;
    stamp = now;
    S.frames++;
    const P = RideEnv.look, F2 = RideEnv2.look.F, R = RideEnv.state;
    const k = clamp(Number.isFinite(R.k) ? R.k : 0);
    const el = P.el, N = F2.N;
    const late = sm(-13, -26, el);
    const cloud = P.cloud || 0, rain = P.rain || 0, fog = P.fog || 0;
    const clear = (1 - sm(0.15, 0.7, cloud)) * (1 - sm(0.03, 0.3, rain)) * (1 - sm(0.3, 0.8, fog));
    F = { k, el, N, late, cloud, rain, fog, clear, view: window.ride && ride.state && ride.state.view };
    const pano = F.view !== "salon";
    const beam = window.DriveScene?.beam ?? 1;
    U.tw3a.value[0] = (pano ? 1 : 0) * [0, 1, 1.6][beam] * N * k * (LOW ? 1.6 : 2) * (1 - 0.35 * sm(0.3, 1, fog));
    U.tw3a.value[1] = N * k * mix(0.55, 1, late);
    U.tw3a.value[2] = +(beam === 2);
    U.tw3a.value[3] = N * k;
    const hour = (Number.isFinite(P.tod) ? P.tod : 43200) / 3600;
    U.tw3s.value = hour < 6 ? 0.15 : hour < 10 ? 0.15 + 0.18 * (hour - 6) : hour < 21 ? 0.9 : hour < 23 ? 0.9 - 0.36 * (hour - 21) : 0.18;
    SKY.tw3s.value[0] = N * clear * mix(0.6, 1, late);
    SKY.tw3s.value[1] = N * clear * late;
    SKY.tw3s.value[2] = N * mix(0.5, 1, URBAN) * (1 - 0.3 * sm(0.3, 1, rain)) * (1 - clear);
    SKY.tw3s.value[3] = N * URBAN * mix(0.6, 1, 1 - clear);
    const cc = rgb(URBAN > 0.5 ? 7232080 : 5131868);
    for (let i = 0; i < 3; i++) SKY.tw3c.value[i] = cc[i] * 0.55;
  }
  function apply(sc, cam) {
    if (!live()) return;
    frame();
    if (sc.fog) return world(sc, cam);
    cabin(sc);
  }
  const EVE = rgb(2241642), HB = rgb(7375064);
  function world(sc, cam) {
    const w = sc.__tw3;
    // 途中換上新地塊時數量可能剛好不變，所以也看最後一個物件；晚一步加料，著色器就會在行車中編兩次
    const last = sc.children[sc.children.length - 1];
    if (w.n !== sc.children.length || w.last !== last || ++w.scan > 45) {
      w.n = sc.children.length;
      w.last = last;
      w.scan = 0;
      scan(sc);
    }
    const e = cam.matrixWorld.elements;
    const own = window.RideOutside?.on && window.RideOutside.own;
    if (own) w.hw = own.lamp();
    else if (cam.far > 4400 || !w.hw) {
      let fx = -e[8], fz = -e[10];
      const l = Math.hypot(fx, fz) || 1;
      fx /= l;
      fz /= l;
      const yaw = window.ride && ride.state && Number.isFinite(ride.state.yaw) ? ride.state.yaw : 0;
      if (yaw) {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const x = fx * c - fz * s, z = fx * s + fz * c;
        fx = x;
        fz = z;
      }
      w.hw = { p: [e[12] + fx * 1.5, e[13] - 1.3, e[14] + fz * 1.5], d: [fx, -0.035, fz] };
    }
    const v = cam.matrixWorldInverse.elements, hp = w.hw.p, hd = w.hw.d;
    U.tw3hp.value[0] = v[0] * hp[0] + v[4] * hp[1] + v[8] * hp[2] + v[12];
    U.tw3hp.value[1] = v[1] * hp[0] + v[5] * hp[1] + v[9] * hp[2] + v[13];
    U.tw3hp.value[2] = v[2] * hp[0] + v[6] * hp[1] + v[10] * hp[2] + v[14];
    const dx = v[0] * hd[0] + v[4] * hd[1] + v[8] * hd[2], dy = v[1] * hd[0] + v[5] * hd[1] + v[9] * hd[2], dz = v[2] * hd[0] + v[6] * hd[1] + v[10] * hd[2], dl = Math.hypot(dx, dy, dz) || 1;
    U.tw3hd.value[0] = dx / dl;
    U.tw3hd.value[1] = dy / dl;
    U.tw3hd.value[2] = dz / dl;
    w.pl = sc.__tw2 && sc.__tw2.pl;
    const dim = 1 - 0.45 * F.late * F.N * F.k;
    if (dim < 1) doDim(w, dim);
    const p = sc.__tw1;
    SKY.tw3e.value = 0;
    if (!p || !p.sky) return;
    sky(p.sky.material);
    const u = p.sky.material.uniforms, eve = F.N * (1 - F.late) * F.k * (1 - 0.6 * sm(0.3, 1, F.cloud));
    SKY.tw3e.value = F.N * (1 - F.late) * (1 - 0.6 * sm(0.3, 1, F.cloud));
    if (eve > 0) {
      if (p.hemi) {
        const t = 0.35 * eve;
        p.hemi.intensity *= 1 + 0.9 * eve;
        p.hemi.color.setRGB(mix(p.hemi.color.r, HB[0], t), mix(p.hemi.color.g, HB[1], t), mix(p.hemi.color.b, HB[2], t));
      }
      const f = sc.fog;
      if (f && f.color) {
        const t = 0.45 * eve;
        f.color.setRGB(mix(f.color.r, EVE[0], t), mix(f.color.g, EVE[1], t), mix(f.color.b, EVE[2], t));
      }
    }
  }
  const RI = /* @__PURE__ */ new WeakSet();
  function riHook(g) {
    if (RI.has(g)) return;
    RI.add(g);
    const d = Object.getOwnPropertyDescriptor(g, "value");
    try {
      if (d && d.get && d.configurable) Object.defineProperty(g, "value", { configurable: true, enumerable: d.enumerable, get() {
        const v = d.get.call(g);
        return Math.max(+v || 0, S.on ? U.tw3a.value[1] * 0.95 : 0);
      }, set: d.set });
      else if (d && "value" in d && d.writable) {
        let b = d.value;
        Object.defineProperty(g, "value", { configurable: true, enumerable: true, get() {
          return Math.max(+b || 0, S.on ? U.tw3a.value[1] * 0.95 : 0);
        }, set(v) {
          b = v;
        } });
      } else {
        S.riSkip = 1;
        return;
      }
      S.ri++;
    } catch (e) {
      S.riSkip = 1;
    }
  }
  // 每段路各是一個場景。等換過去才加料，整批著色器會在那一格重編、卡住畫面，所以預先編譯時就先加好
  function early(r) {
    const compile = r.__tw3c = r.compile;
    r.compile = function(o, cam, sc) {
      if (sc && sc.fog && live()) {
        scan(o);
        window.RideSunlight?.early(o);
      }
      return compile.apply(this, arguments);
    };
  }
  const PATCHED = /* @__PURE__ */ new WeakSet();
  const STN = /platform|月台|站|側式月台|rail-paving|rail-slab|canopy|hall/;
  function scan(sc) {
    sc.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      for (const m of [].concat(o.material)) {
        if (PATCHED.has(m)) continue;
        PATCHED.add(m);
        if (!(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial)) continue;
        const name = (o.name || "") + "<" + (o.parent && o.parent.name || "");
        if (LOW && /vegetation/.test(name)) continue;
        patch(m, STN.test(name) ? "stn" : "");
      }
    });
  }
  const HEAD = `
  vec3 tw3E=vec3(0.);
  if(tw3a.x>0.){
   vec3 tw3D=-vViewPosition-tw3hp;float tw3l=length(tw3D);vec3 tw3L=tw3D/max(tw3l,.001);
   float tw3c=smoothstep(.905,.988,dot(tw3L,tw3hd))*(1.-smoothstep(.02,.11,tw3L.y-tw3hd.y));
   float tw3f=tw3a.x*tw3c/(1.+tw3l*tw3l*mix(.007,.0016,tw3a.z))*(1.-smoothstep(mix(40.,90.,tw3a.z),mix(110.,240.,tw3a.z),tw3l));
   outgoingLight+=diffuseColor.rgb*vec3(1.,.93,.8)*tw3f*(.25+.75*max(dot(normal,-tw3L),0.));
  }`;
  const FACADE = `
  tw3E+=glassRatio*paneLight*vec3(.94,.4,.08)*tw3a.y*.2;`;
  // 店面：招牌燈箱與店裡的燈；tw3s 是還開著的店比例，深夜只剩少數。36～43 是廠房與老街樓上、64 起是高樓，都不是店面
  const SHOP = `
  if(slot44>=12.&&slot44<64.&&(slot44<36.||slot44>=44.)&&tw3s>.01){
   float tw3o=step(fract(slot44*.618034+.21),tw3s),tw3y=uv54.y;
   vec3 tw3p=pow(max(sampledDiffuseColor.rgb,0.),vec3(.4545));
   tw3E+=tw3o*tw3a.w*(tw3p*step(.7,tw3y)*.78+(tw3p*vec3(.62,.5,.34)+vec3(.13,.095,.05))*step(.1,tw3y)*step(tw3y,.69));
  }`;
  // 沒有貼圖的牆當成遠方大樓畫亮窗；近處的房子都有貼圖，素面的只剩牆腳、燈桿與護欄，不畫
  const WALL = `
  float tw3v=smoothstep(230.,310.,length(vViewPosition));
  if(tw3a.y>0.&&tw3v>0.){
   vec3 tw3n=normalize((vec4(normal,0.)*viewMatrix).xyz);
   if(abs(tw3n.y)<.35){
    vec2 tw3t=normalize(vec2(-tw3n.z,tw3n.x));
    float tw3face=floor(dot(vWall90.xz,tw3n.xz)*.5);
    vec2 tw3g=vec2(dot(vWall90.xz,tw3t)/3.1,vWall90.y/3.2);
    vec2 tw3id=floor(tw3g),tw3q=fract(tw3g);
    float tw3h=fract(sin(dot(tw3id+tw3face*vec2(7.1,3.3),vec2(41.3,17.9)))*4375.85);
    float tw3w=step(.2,tw3q.x)*step(tw3q.x,.8)*step(.28,tw3q.y)*step(tw3q.y,.78)*step(.52,tw3h)*tw3v;
    vec3 tw3k=mix(vec3(1.,.66,.3),vec3(.72,.82,1.),step(.9,tw3h));
    outgoingLight=mix(outgoingLight,outgoingLight*.35,tw3w*tw3a.y*.6);
    tw3E+=tw3w*tw3k*tw3a.y*(.22+.18*fract(tw3h*13.));
   }
  }`;
  const STATION = `
  outgoingLight+=diffuseColor.rgb*vec3(1.,.88,.7)*tw3a.w*.55;`;
  const AFTER = `
  #ifdef FOG_EXP2
  gl_FragColor.rgb+=tw3E*(1.-.7*(1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth)));
  #else
  gl_FragColor.rgb+=tw3E;
  #endif`;
  function patch(m, tag) {
    const orig = m.onBeforeCompile, key0 = m.customProgramCacheKey ? m.customProgramCacheKey() : String(orig);
    let kind = tag;
    m.onBeforeCompile = function(sh, r) {
      orig && orig.call(this, sh, r);
      let fs = sh.fragmentShader;
      S.compiles = (S.compiles || 0) + 1;
      if (fs.includes("tw3a") || fs.split("#include <opaque_fragment>").length !== 2) {
        S.skipShader = (S.skipShader || 0) + 1;
        return;
      }
      let add = HEAD;
      if (fs.includes("paneLight") && fs.includes("glassRatio")) {
        add += FACADE;
        if (fs.includes("float slot44") && fs.includes("vec2 uv54")) add += SHOP, sh.uniforms.tw3s = U.tw3s, fs = "uniform float tw3s;\n" + fs;
        kind = "facade";
        if (sh.uniforms.riNight) riHook(sh.uniforms.riNight);
      } else if (fs.includes("varying vec3 vWall90")) {
        add += WALL;
        kind = "wall";
      }
      if (tag === "stn") add += STATION;
      sh.uniforms.tw3a = U.tw3a;
      sh.uniforms.tw3hp = U.tw3hp;
      sh.uniforms.tw3hd = U.tw3hd;
      fs = "uniform vec4 tw3a;uniform vec3 tw3hp,tw3hd;\n" + fs.replace("#include <opaque_fragment>", () => add + "\n#include <opaque_fragment>");
      fs = fs.split("#include <fog_fragment>").length === 2 ? fs.replace("#include <fog_fragment>", () => "#include <fog_fragment>" + AFTER) : fs.replace("#include <opaque_fragment>", () => "outgoingLight+=tw3E;\n#include <opaque_fragment>");
      sh.fragmentShader = fs;
      S.kinds[kind || "lit"] = (S.kinds[kind || "lit"] || 0) + 1;
    };
    m.customProgramCacheKey = () => key0 + "|tw3" + tag;
    m.needsUpdate = true;
    S.mats++;
  }
  const SK_CLOUD = "vec3 billow=mix(base,highlight,clamp(.72-dens*.68+(f-f2)*6.5+s*.43,0.,1.))*(1.-night*.96);";
  const SK_STAR = "air+=night*smoothstep(.9991,1.,hash(floor(d.xy*430.)))*smoothstep(.11,.4,y)*.26;";
  function sky(m) {
    if (m.__tw3) return;
    m.__tw3 = 1;
    const fs = m.fragmentShader;
    if (typeof fs !== "string" || fs.split(SK_CLOUD).length !== 2 || fs.split(SK_STAR).length !== 2) {
      S.skySkip = 1;
      return;
    }
    Object.assign(m.uniforms, SKY);
    m.fragmentShader = fs.replace("uniform float night,rain,twilight,clock;", "uniform float night,rain,twilight,clock,tw3e;uniform vec4 tw3s;uniform vec3 tw3m,tw3c;").replace(SK_CLOUD, "air+=tw3e*vec3(.010,.026,.085)*(.35+.65*exp(-y*3.));" + SK_CLOUD + "billow+=tw3c*tw3s.z*(.55+.6*clamp(.8-dens*.45+(f-f2)*4.,0.,1.))*(.35+.65*smoothstep(.0,.5,dens));").replace(SK_STAR, "float tw3o=1.-min(1.,dens*1.42)*smoothstep(.012,.14,y);" + SK_STAR.replace("air+=night*", "air+=night*mix(1.,tw3o,step(.001,tw3s.z+tw3s.x))*") + "air+=tw3s.y*tw3o*smoothstep(.996,1.,hash(floor(d.xz/max(.08,d.y)*110.+3.7)))*smoothstep(.06,.3,y)*.42;float tw3md=length(d-tw3m);air+=tw3s.x*tw3o*(vec3(1.,.97,.88)*(1.-smoothstep(.017,.021,tw3md))*1.4+vec3(.05,.06,.085)*exp(-tw3md*7.));air+=tw3c*tw3s.w*exp(-y*7.)*.5;");
    m.needsUpdate = true;
    S.sky++;
  }
  let POST = null;
  const PA0 = "vec3 wet=vec3(0.);";
  const PA1 = "float clean=1.-sector*(.68+.32*(1.-smoothstep(.0,1.2,abs(theta-sweep))));";
  const PA2 = "clean=1.-arc*(.78+.22*(1.-smoothstep(.0,.6,abs(a-3.14159*(.192+.361*phase)))));";
  const PA3 = "vec4 scene53=texture2D(picture,uv);vec3 color=scene53.rgb*occlusion(uv,scene53.a);";
  const PU = "uniform float cab,showSun,glass;";
  function rod(m) {
    if (m.__tw3) return;
    m.__tw3 = 1;
    const fs = m.fragmentShader;
    if (typeof fs !== "string" || [PA0, PA1, PA2, PA3, PU].some((x) => fs.split(x).length !== 2)) {
      S.rodSkip = 1;
      return;
    }
    m.uniforms.tw3w = { value: 0 };
    m.fragmentShader = fs.replace(PU, "uniform float cab,showSun,glass,tw3w;").replace(PA0, PA0 + "float tw3rod=9.;").replace(PA1, PA1 + "float tw3bl=length(b);tw3rod=cab>.5?abs(theta-sweep)*tw3bl+step(tw3bl,.25)+step(.75,tw3bl)+step(theta,.27):9.;").replace(PA2, PA2 + "tw3rod=abs(a-3.14159*(.192+.361*phase))*len+step(len,.17)+step(.74,len);").replace(PA3, PA3 + "float tw3rc=(1.-smoothstep(.008,.012,tw3rod))*min(tw3w,1.),tw3rr=smoothstep(.009,.012,tw3rod)*(1.-smoothstep(.012,.017,tw3rod))*min(tw3w,1.);color=mix(color,vec3(.015,.017,.02),tw3rc*.95)+vec3(.17,.18,.19)*tw3rr;");
    m.needsUpdate = true;
    S.rod = 1;
  }
  function cabin(sc) {
    const c = sc.__tw3;
    if (c.n !== sc.children.length) {
      c.n = sc.children.length;
      c.glass = [];
      c.post = null;
      sc.traverse((o) => {
        const m = o.material;
        if (m && m.uniforms && m.uniforms.room135 && m.uniforms.shade135) c.glass.push(m);
        if (m && m.uniforms && m.uniforms.windowEye && m.uniforms.clock) c.post = m;
      });
      if (c.post) POST = c.post;
    }
    const k = F.k, night = F.N * k, salon = F.view === "salon";
    for (const m of c.glass) {
      const u = m.uniforms.tw2n;
      if (!u) continue;
      if (!salon && DRIVERLESS) u.value = -0.15 * night;
      else if (u.value > 0) u.value *= mix(0.5, 1, F.late);
    }
    if (c.post) {
      rod(c.post);
      const u = c.post.uniforms;
      if (u.tw3w) u.tw3w.value = !u.washFlow?.value[3] && u.rain && u.rain.value > 0.01 && F.rain >= 0.02 ? 1 : 0;
    }
  }
  window.RideEnv3 = { v: 1, state: S, get scenes() {
    return alive();
  }, uniforms: U, sky: SKY,
    // 高鐵預備段先裝上首幀會用的地景材質。沿用同一份掃描規則和去重記錄，不提前改燈光。
    prepareSurface(sc) {
      if (sc?.userData?.early90 && sc.__tw3 && sc.fog && live()) scan(sc);
    }, get look() {
    return F;
  }, off() {
    S.on = false;
    U.tw3a.value.fill(0);
    SKY.tw3s.value.fill(0);
  } };
})();
