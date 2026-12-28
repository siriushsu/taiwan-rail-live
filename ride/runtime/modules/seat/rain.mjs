// 月台的雨夜：地面映出燈管、站名牌與人影，簷口外的雨絲被月台的燈照亮。
// 精細畫質把場景倒過來再畫一次當倒影；其他畫質只算燈管那幾道光。
export function createRain({ T, scene, world, end, me, eave, lamps, roof, wide }) {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const fine = () => { try { return parent.RideQuality.level() === 'fine'; } catch { return false; } };
  const v3 = () => new T.Vector3(), O = v3(), A = v3(), B = v3(), N = v3(), q = v3();
  const U = {
    rnMap: { value: null }, rnMat: { value: new T.Matrix4() }, rnInv: { value: new T.Matrix4() }, rnCam: { value: new T.Matrix4() },
    rnO: { value: O }, rnA: { value: A }, rnB: { value: B }, rnN: { value: N },
    rnK: { value: new T.Vector4() },                       // 開多少、時間、雨量、有沒有倒影圖
    rnLit: { value: 0 }, rnOut: { value: Math.max(0, -eave[0]) },
    rnW: { value: new T.Vector4(wide, lamps[0], lamps[1], roof) } // 月台寬、兩排燈管離月台邊多遠、燈管多高
  };
  const S = { on: true, error: null, mirrors: 0, night: 0 };

  // ── 地面 ──
  const HEAD = `
  uniform sampler2D rnMap;uniform mat4 rnMat,rnInv,rnCam;uniform vec3 rnO,rnA,rnB,rnN;uniform vec4 rnK,rnW;uniform float rnLit,rnOut;
  float rnFloor=0.,rnDim=1.;
  float rnn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  vec3 rnRay(vec2 uv){vec4 e=rnInv*vec4(uv*2.-1.,1.,1.);vec3 d=e.xyz/e.w;return d/-d.z;}
  vec3 rnAt(vec2 uv){return rnRay(uv)*eyeZ(uv);}
  // 一整排燈管照過來的光：離得越遠越暗，背著燈的面更暗。
  float rnTube(vec3 q,vec3 n,float j){vec2 l=vec2(j-q.y,rnW.w-q.z);float d=dot(l,l);return (.42+.58*max(0.,dot(n.yz,l)/sqrt(d+.02)))/(1.+.105*d);}
  vec3 platformFloor(vec3 color,vec2 uv){
    float z=eyeZ(uv);if(z>95.){rnDim=mix(1.,.46,rnK.x*rnLit);return color;}
    vec3 d=rnRay(uv),Pv=d*z;
    vec3 W=(rnCam*vec4(Pv,1.)).xyz-rnO,V=normalize(mat3(rnCam)*d);
    float h=dot(W,rnN),s=dot(W,rnA),j=dot(W,rnB);
    float inside=smoothstep(-rnOut-.5,-rnOut,j)*smoothstep(-rnOut-.5,-rnOut,rnW.x-j)*smoothstep(-1.3,-.6,h)*(1.-smoothstep(5.8,6.6,h))*(1.-smoothstep(70.,95.,z));
    if(rnLit>.001){
      vec2 px=1.5/vec2(textureSize(zBuffer,0));
      vec3 a=rnAt(uv+vec2(px.x,0.))-Pv,b=Pv-rnAt(uv-vec2(px.x,0.)),c=rnAt(uv+vec2(0.,px.y))-Pv,e=Pv-rnAt(uv-vec2(0.,px.y));
      vec3 n=normalize(mat3(rnCam)*cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)),q=vec3(s,j,h);n=vec3(dot(n,rnA),dot(n,rnB),dot(n,rnN));
      float I=rnTube(q,n,rnW.y)+rnTube(q,n,rnW.z),bright=max(color.r,max(color.g,color.b));
      // 本身會發光的燈管、看板不再加暗。
      rnDim=mix(1.,mix(.46,1.,max(inside,1.-smoothstep(8.,40.,z))),rnK.x*rnLit);
      vec3 lamp=mix(vec3(.80,.84,.92),vec3(1.02,1.04,1.03)*(.34+1.42*I),inside);
      color*=mix(vec3(1.),mix(lamp,vec3(1.),smoothstep(.85,1.6,bright)),rnK.x*rnLit);
    }
    float on=(1.-smoothstep(.022+.0006*z,.05+.0014*z+.00003*s*s,abs(h)))*smoothstep(-.02,.06,j)*smoothstep(-.02,.06,rnW.x-j)*step(V.y,-.004);
    if(on<.01)return color;
    rnFloor=on;
    // 靠月台邊被風吹進來的雨比較濕，中間是鞋底帶進來的水，一塊一塊。
    float edge=min(j,rnW.x-j),near=1.-smoothstep(5.,34.,z);
    vec2 P=vec2(s,j);
    float patchy=rnn(P*.42+3.)*.55+rnn(P*1.3+11.)*.30+rnn(P*4.1)*.15;
    float blown=1.-smoothstep(.3,3.4,edge+1.1*(patchy-.5));
    float wet=rnK.z*clamp(mix(.30,1.,blown)*.75+smoothstep(.46,.70,patchy)*.55,0.,1.);
    float c=clamp(-V.y,0.,1.),F=.04+.96*pow(1.-c,5.);
    // 地磚不是鏡子：微微起伏，把倒影拉成直的一道。
    vec2 bump=(vec2(rnn(P*7.),rnn(P*7.+19.))-.5)*mix(.030,.012,wet)*near+(vec2(rnn(P*.9+5.),rnn(P*.9+23.))-.5)*.010;
    vec3 up=normalize(rnN+rnA*bump.x+rnB*bump.y),R=reflect(V,up),lit=vec3(0.);
    if(rnK.w>.5){
      vec4 t=rnMat*vec4(W+rnO+rnA*bump.x*3.+rnB*bump.y*3.,1.);vec2 m=t.xy/t.w;
      float len=mix(.115,.038,wet)*(.35+.65*near),lod=mix(2.6,.9,wet),w=0.,g=hash(gl_FragCoord.xy);
      for(int i=0;i<9;i++){
        float k=(float(i)+g)/4.5-1.,a=exp(-2.4*k*k);
        lit+=a*min(textureLod(rnMap,clamp(m+vec2(0.,k*len),vec2(.002),vec2(.998)),lod+1.1*abs(k)).rgb,vec3(7.));w+=a;
      }
      lit/=w;
    }else{
      // 視線反射到燈管那個高度，看離燈管多近。
      float t=rnW.w/max(dot(R,rnN),.02),x=j+dot(R,rnB)*t,r=.16+.05*t*mix(1.6,.6,wet);
      vec2 y=(x-rnW.yz)/r;lit=vec3(1.,.95,.86)*3.2*.11/r*(exp(-y.x*y.x)+exp(-y.y*y.y));
    }
    float shine=F*mix(.70,1.25,wet)+.115*wet;
    color*=1.-.34*wet*(1.-.4*F);
    return mix(color,color*(1.-min(shine,.75))+lit*shine,on*rnK.x);
  }
  `;
  const AT = 'vec3 color=scene53.rgb*occlusion(uv,scene53.a);', OLD = 'if(wetK.x>.001)color=wetGround(', DIST = 'float dist=length((tex-sunUV.xy)*vec2(aspect,1.));', MAIN = /void main\(\)\s*\{/;
  let film = null;
  function patch() {
    for (const sc of window.RideEnv2?.scenes || []) for (const o of sc.children) {
      const m = o.material; if (!m?.uniforms?.windowEye || !m.uniforms.picture || m.uniforms.rnK) continue;
      if (m.fragmentShader.split(AT).length !== 2 || m.fragmentShader.split(DIST).length !== 2 || !MAIN.test(m.fragmentShader)) return quit('後製著色器的接點變了');
      if (m.fragmentShader.split(OLD).length !== 2) continue; // 濕地面還沒接上，下一格再來
      Object.assign(m.uniforms, U);
      m.fragmentShader = m.fragmentShader.replace(MAIN, x => HEAD + x).replace(AT, AT + 'if(rnK.x>.001)color=platformFloor(color,uv);').replace(DIST, 'if(rnDim<1.)color*=mix(rnDim,1.,smoothstep(.35,.9,max(color.r,color.g)));' + DIST).replace(OLD, 'if(wetK.x>.001&&rnFloor<.5)color=wetGround(');
      m.needsUpdate = true; film = m;
    }
  }

  // ── 倒影 ──
  let map = null; const back = new T.PerspectiveCamera(), clip = new T.Vector4(), plane = new T.Plane(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), hide = [];
  function mirror(renderer, cam, draw, into) {
    const w = Math.max(16, into.width >> 1), h = Math.max(16, into.height >> 1);
    map ||= new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    if (map.width !== w || map.height !== h) map.setSize(w, h);
    const at = v3().setFromMatrixPosition(cam.matrixWorld), high = q.copy(at).sub(O).dot(N); if (high < .05) return false;
    const look = v3().set(0, 0, -1).transformDirection(cam.matrixWorld), top = v3().set(0, 1, 0).transformDirection(cam.matrixWorld);
    back.position.copy(at).addScaledVector(N, -2 * high); back.up.copy(top.reflect(N)); back.lookAt(q.copy(back.position).add(look.reflect(N)));
    back.near = cam.near; back.far = cam.far; back.updateMatrixWorld(); back.projectionMatrix.copy(cam.projectionMatrix);
    U.rnMat.value.copy(bias).multiply(back.projectionMatrix).multiply(back.matrixWorldInverse);
    // 月台面以下的東西不能出現在倒影裡：把近平面斜切在月台面上。
    plane.setFromNormalAndCoplanarPoint(N, q.copy(O).addScaledVector(N, .012)).applyMatrix4(back.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = back.projectionMatrix.elements, cx = (Math.sign(clip.x) + p[8]) / p[0], cy = (Math.sign(clip.y) + p[9]) / p[5];
    clip.multiplyScalar(2 / (clip.x * cx + clip.y * cy - clip.z + clip.w * (1 + p[10]) / p[14]));
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w; back.projectionMatrixInverse.copy(back.projectionMatrix).invert();
    const old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; hide.length = 0;
    for (const o of scene.children) if (/^E\d+_N\d+$/.test(o.name)) for (const c of o.children) if (c.visible && /^(vegetation|ground|street)$/.test(c.name)) { c.visible = false; hide.push(c); }
    if (rain) { rain.visible = false; }
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(map); renderer.clear();
    draw.call(renderer, scene, back);
    renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh; for (const c of hide) c.visible = true;
    if (rain) rain.visible = S.rainy > .01;
    U.rnMap.value = map.texture; S.mirrors++; return true;
  }

  // ── 簷口外被燈照亮的雨絲 ──
  let rain = null;
  const look = { uniforms: { t: { value: 0 }, k: { value: 0 }, O: U.rnO, A: U.rnA, B: U.rnB, N: U.rnN, W: U.rnW, eave: { value: new T.Vector2(...eave) }, eye: { value: v3() } } };
  function curtain() {
    const n = 2600, g = new T.InstancedBufferGeometry(), r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new T.InstancedBufferAttribute(r, 4)); g.instanceCount = n;
    rain = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: look.uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false,
      vertexShader: `attribute vec4 seed;uniform float t;uniform vec3 O,A,B,N,eye;uniform vec4 W;uniform vec2 eave;varying float a;varying vec2 x;
      void main(){
        // 簷口滴下來的水珠佔一小部分，其餘是外面的雨。
        float drip=step(.93,seed.w),far=step(.5,fract(seed.w*37.)),dir=far*2.-1.,start=mix(eave.x,eave.y,far);
        float s=(seed.x-.5)*56.,out1=mix(pow(seed.y,1.4)*7.5+.1,.02,drip),j=start+dir*out1;s=mix(s,floor(s/.42)*.42,drip);
        float v=mix(8.5+2.*seed.y,5.,drip),top1=mix(7.,3.9,drip),h=top1-mod(t*v+seed.z*(top1+2.5),top1+2.5);
        vec3 fall=normalize(-N+dir*-B*.10+A*.05),p=O+A*s+B*j+N*h;
        float d=distance(p,eye),len=mix(.34,.16,drip),wide=max(.0026,d*.00080);
        vec3 side=normalize(cross(fall,p-eye));
        x=position.xy;
        // 離哪一排燈管近就跟著亮，太高太低都照不到。
        vec2 lamp=vec2(j-W.y,j-W.z);float hh=h-W.w,I=1./(1.+.06*(lamp.x*lamp.x+hh*hh))+1./(1.+.06*(lamp.y*lamp.y+hh*hh));
        a=I*mix(1.,1.6,drip)*smoothstep(.6,2.,d)*(1.-smoothstep(20.,34.,d))*min(1.,.0032/wide*1.6);
        gl_Position=projectionMatrix*viewMatrix*vec4(p-fall*len*(position.y-.5)+side*position.x*wide,1.);
      }`,
      fragmentShader: 'uniform float k;varying float a;varying vec2 x;void main(){gl_FragColor=vec4(vec3(1.,.96,.88)*a*k*(1.-x.x*x.x)*4.*x.y*(1.-x.y),1.);}'
    }));
    rain.name = '月台雨絲'; rain.frustumCulled = false; rain.renderOrder = 5; scene.add(rain);
  }

  // ── 燈管：入夜以後要比牆面亮很多，泛光才認得出來 ──
  const tubes = [];
  function light(n) {
    if (!tubes.length) scene.traverse(o => { if (o.isMesh && o.name === 'platform-dress glow' && o.material.isMeshBasicMaterial) tubes.push(o.material); });
    for (const m of tubes) m.color.setScalar(1 + 3.2 * n);
  }

  function quit(e) { if (S.error) return; S.error = String(e?.stack || e); S.on = false; U.rnK.value.x = 0; if (rain) rain.visible = false; console.warn('[月台雨夜] 停用：' + S.error); }
  function frame(t) {
    if (S.error) return;
    const F = window.RideEnv2?.look?.F; if (!F) return;
    if (!film) patch();
    const wet = sm(.02, .4, F.rain), night = clamp(F.N), up = 1 - sm(.3, 2.6, Math.abs(me.y)), k = S.on ? Math.max(night, wet) * up : 0; S.night = night; S.rainy = wet * night; U.rnLit.value = S.on && up ? night : 0; // up：下樓時月台的燈光效果慢慢退掉
    world(me.s, 0, 0, O); world(me.s + 8, 0, 0, A); world(me.s - 8, 0, 0, q); A.sub(q).normalize(); world(me.s, 1, 0, B).sub(O).normalize(); N.crossVectors(A, B); if (N.y < 0) N.negate(); N.normalize();
    U.rnK.value.set(k, t % 1000, wet, U.rnK.value.w); light(S.on ? night : 0);
    if (S.on && S.rainy > .01 && !rain) curtain();
    if (rain) { rain.visible = S.on && S.rainy * up > .01; look.uniforms.t.value = t % 1000; look.uniforms.k.value = .9 * S.rainy * up; look.uniforms.eye.value.setFromMatrixPosition(window.lean90.camera.matrixWorld); }
  }
  // 主畫面畫之前先畫倒影，天氣與光線模組最後讀到的才是真正的鏡頭。
  function before(renderer, cam, draw) {
    const into = renderer.getRenderTarget(); if (!into || S.error) return;
    U.rnInv.value.copy(cam.projectionMatrixInverse); U.rnCam.value.copy(cam.matrixWorld);
    try { U.rnK.value.w = U.rnK.value.x > .01 && fine() && mirror(renderer, cam, draw, into) ? 1 : 0; } catch (e) { quit(e); }
  }
  return { frame, before, state: S, uniforms: U };
}
