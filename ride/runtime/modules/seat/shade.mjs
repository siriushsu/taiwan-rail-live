// 月台與站廳的光影：車包把場景畫進貼圖、調色以前，用那張圖與深度補上物體貼著地面的影子、牆角的暗、磨亮地磚的倒影與燈具的光暈。
// 只看畫好的畫面與深度，所以每一座車站都適用，不必改車站的模型與材質。
// 精細畫質全部都做；標準畫質取樣減半、不做倒影；順暢與輕量不做。太慢時自己退一級。
export function createShade({ T, renderer: r, floors, polished, seats = [], scene, world }) {
  const S = { level: 0, error: null, ms: null }, gl = r.getContext();
  const wanted = () => { try { const l = parent.RideQuality.level(); return l === 'fine' ? 2 : l === 'standard' ? 1 : 0; } catch { return 1; } };
  let cap = 2, B = null; // cap：這台裝置跑得動的上限
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new T.Scene(), tri = new T.BufferGeometry();
  tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new T.Mesh(tri); quad.frustumCulled = false; stage.add(quad);

  const space = `varying vec2 at;uniform highp sampler2D depth;uniform vec4 fit;uniform float tall;uniform vec2 px;uniform vec3 up;uniform vec2 clip;
    float far9(vec2 p){return clip.x*clip.y/(clip.y-texture2D(depth,p).x*(clip.y-clip.x));}
    vec3 ray(vec2 p){return vec3(p*fit.xy+fit.zw,-1.);} // 投影只有縮放與平移，不必整個矩陣乘一遍
    vec3 spot(vec2 p){p=(floor(p/px)+.5)*px;return ray(p)*far9(p);} // 對準深度的那一格，平面才推得平
    vec2 cell(vec2 p){return (floor(p/px-.25)+.5)*px;} // 縮一半的取樣點剛好在兩格交界，先選定一格，朝向才不會算壞
    vec2 seen(vec3 p){return (p.xy/-p.z-fit.zw)/fit.xy;}
    float grain(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}
    // 由深度推回表面朝向：上下左右各取變化小的那一側，物體邊緣才不會推錯
    vec3 facing(vec2 p,vec3 P){vec3 a=spot(p+vec2(px.x,0.))-P,b=P-spot(p-vec2(px.x,0.)),c=spot(p+vec2(0.,px.y))-P,d=P-spot(p-vec2(0.,px.y));return normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));}`;
  const make = (uniforms, body, defines = {}) => new T.ShaderMaterial({ uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;' + body });
  const U = { depth: { value: null }, fit: { value: new T.Vector4() }, tall: { value: 1 }, px: { value: new T.Vector2() }, up: { value: new T.Vector3() }, clip: { value: new T.Vector2() }, tone: { value: null } };

  function build(level, w, h) {
    drop();
    const rich = level === 2, half = [Math.ceil(w / 2), Math.ceil(h / 2)], small = [Math.ceil(w / 4), Math.ceil(h / 4)], tiny = [Math.ceil(w / 14), Math.ceil(h / 14)];
    const paper = (s, more) => new T.WebGLRenderTarget(s[0], s[1], { depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...more });
    const fine = { type: T.HalfFloatType }, main = paper([w, h], fine), dim = [paper(half, fine), paper(half, fine)], glow = [paper(small, fine), paper(small, fine), paper(tiny, fine), paper(tiny, fine)], sheen = rich ? [paper(half, fine), paper(half, fine)] : [];
    const tone = U.tone;
    const dusk = make({ ...U }, space + `
      void main(){
        vec2 here=cell(at);float raw=texture2D(depth,here).x;if(raw>=1.){gl_FragColor=vec4(1.,1.,clip.y,1.);return;}
        vec3 P=spot(here);float z=-P.z;vec3 n=facing(here,P);P+=n*(.004+z*.0012);
        float turn=grain(gl_FragCoord.xy)*6.2832,shift=grain(gl_FragCoord.yx+7.);
        // 四周的遮蔽：近的一圈看柱腳與接縫，遠的一圈看牆角與樓梯下
        float sum=0.;
        for(int i=0;i<TAPS;i++){
          float k=(float(i)+.5+.4*shift)/float(TAPS),a=turn+float(i)*2.39996,R=mod(float(i),2.)<.5?.42:1.7;
          vec2 o=vec2(cos(a),sin(a))*sqrt(k)*min(R*tall*.5/z,.22);o.x*=px.x/px.y;
          vec3 v=spot(at+o)-P;float d2=dot(v,v),f=max(0.,1.-d2/(R*R));
          sum+=max(0.,dot(v,n)-.008-z*.0012)/sqrt(d2+.0004)*f;
        }
        float dark=1.-clamp(sum/float(TAPS)*2.5,0.,.82);
        // 頭頂的燈往下照：從地面往上看，近處有東西擋著就是影子
        float lie=max(0.,dot(n,up)),shade=0.;vec3 e=normalize(cross(up,vec3(.31,.2,.93))),e2=cross(up,e);
        if(lie>.6&&z<34.)for(int i=0;i<STEPS;i++){
          float k=(float(i)+.35+.65*shift)/float(STEPS),t=.03+1.15*k*k,a=turn+float(i)*2.4;
          vec3 q=P+up*t+(e*cos(a)+e2*sin(a))*t*.42;
          vec2 s=seen(q);if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)continue;
          vec3 v=spot(s)-P;float h=dot(v,up),off=length(v-up*h);shade+=step(.035+z*.003,h)*max(0.,1.-off/(.14+h*.6))*max(0.,1.-h/1.5);
        }
        shade=1.-clamp(shade/float(STEPS)*2.2,0.,.6)*lie;
        float away=smoothstep(26.,60.,z);gl_FragColor=vec4(mix(dark,1.,away),mix(shade,1.,smoothstep(20.,34.,z)),far9(here),1.);
      }`, { TAPS: rich ? 16 : 8, STEPS: rich ? 8 : 4 });
    // 抹平雜點，不越過物體的邊緣
    const soft = (more = '') => make({ ...U, src: { value: null }, way: { value: new T.Vector2() } }, space + `uniform sampler2D src;uniform vec2 way;
      void main(){float z=far9(cell(at));vec4 s=texture2D(src,at);float w=1.;for(int i=1;i<=4;i++)for(int k=-1;k<=1;k+=2){vec2 p=at+way*float(i*k);float d=abs(far9(cell(p))-z),g=exp(-float(i*i)*.085)*max(0.,1.-d/(.05+z*.03));s+=texture2D(src,p)*g;w+=g;}gl_FragColor=s/w;${more}}`);
    // 陰影的那張：b 存著遠近，取樣點又剛好在格子中央，讀一次就夠
    const calm = make({ src: { value: null }, way: { value: new T.Vector2() } }, `varying vec2 at;uniform highp sampler2D src;uniform vec2 way;
      void main(){vec4 s=texture2D(src,at);float z=s.z,w=1.,k9=1./(.05+z*.03);vec2 t=s.xy;for(int i=1;i<=4;i++)for(int k=-1;k<=1;k+=2){vec3 q=texture2D(src,at+way*float(i*k)).xyz;float g=exp(-float(i*i)*.085)*max(0.,1.-abs(q.z-z)*k9);t+=q.xy*g;w+=g;}gl_FragColor=vec4(t/w,z,1.);}`);
    const bright = make({ src: tone, px: { value: new T.Vector2(1 / w, 1 / h) } }, `varying vec2 at;uniform sampler2D src;uniform vec2 px;
      vec3 one(vec2 p){vec3 c=min(texture2D(src,p).rgb,1.);float l=dot(c,vec3(.3,.59,.11));return c*smoothstep(.86,1.,max(l,max(c.r,max(c.g,c.b))*.93));}
      void main(){gl_FragColor=vec4((one(at+px*vec2(-1.,-1.))+one(at+px*vec2(1.,-1.))+one(at+px*vec2(-1.,1.))+one(at+px*vec2(1.,1.)))*.25,1.);}`);
    const spread = make({ src: { value: null }, way: { value: new T.Vector2() } }, `varying vec2 at;uniform sampler2D src;uniform vec2 way;
      void main(){vec3 c=texture2D(src,at).rgb*.2;c+=(texture2D(src,at+way*1.4).rgb+texture2D(src,at-way*1.4).rgb)*.235;c+=(texture2D(src,at+way*3.3).rgb+texture2D(src,at-way*3.3).rgb)*.115;c+=(texture2D(src,at+way*5.2).rgb+texture2D(src,at-way*5.2).rgb)*.05;gl_FragColor=vec4(c,1.);}`);
    // 磨亮的地磚：順著反射方向找畫面上已經有的東西
    const gloss = rich && make({ ...U, src: tone, floors: { value: new T.Vector2() }, eye: { value: 0 } }, space + `uniform sampler2D src;uniform vec2 floors;uniform float eye;
      void main(){
        gl_FragColor=vec4(0.);vec2 here=cell(at);if(texture2D(depth,here).x>=1.)return;
        vec3 P=spot(here);float z=-P.z,high=eye+dot(P,up);if(z>48.||min(abs(high-floors.x),abs(high-floors.y))>.09)return;
        vec3 n=facing(here,P);if(dot(n,up)<.97)return;
        vec3 V=normalize(P),R=reflect(V,up);float g=grain(gl_FragCoord.xy);
        R=normalize(R+(up*(g-.5)+cross(up,V)*(grain(gl_FragCoord.yx+3.)-.5)*.35)*.035);
        float t=.1+.12*g,was=0.;bool hit=false;vec2 s;
        for(int i=0;i<34;i++){
          vec3 q=P+R*t;if(q.z>-.05)break;s=seen(q);if(s.x<=0.||s.x>=1.||s.y<=0.||s.y>=1.)break;
          float gap=-q.z-far9(s);if(gap>.0&&gap<.22+t*.11){hit=true;break;}
          was=t;t+=.09+t*.135;if(t>40.)break;
        }
        if(!hit)return;
        for(int i=0;i<5;i++){float m=(was+t)*.5;s=seen(P+R*m);if(-(P+R*m).z-far9(s)>0.)t=m;else was=m;}
        s=seen(P+R*t);vec2 e=smoothstep(vec2(0.),vec2(.09,.14),s)*smoothstep(vec2(0.),vec2(.09,.14),1.-s);
        float k=e.x*e.y*smoothstep(40.,10.,t)*smoothstep(48.,24.,z);
        gl_FragColor=vec4(texture2D(src,s).rgb*k,k);
      }`);
    const end = make({ src: tone, dim: { value: dim[0].texture }, near: { value: glow[0].texture }, wide: { value: glow[2].texture }, sheen: { value: sheen[0]?.texture || null }, ...U, floors: { value: new T.Vector2() }, shine: { value: 0 } }, space + `uniform sampler2D src,dim,near,wide,sheen;uniform vec2 floors;uniform float shine;
      void main(){
        vec4 raw=texture2D(src,at);vec3 c=raw.rgb;vec2 d=texture2D(dim,at).xy;float l=dot(c,vec3(.3,.59,.11));
        #ifdef RICH
        if(shine>0.){vec4 m=texture2D(sheen,at);if(m.a>.004){float g=1.-max(0.,dot(-normalize(spot(at)),up));float f=(.05+.42*pow(g,4.))*shine*m.a;c=mix(c,m.rgb/m.a,f);}}
        #endif
        float lit=smoothstep(.9,1.,l)*.75,k=mix(d.x*d.y,1.,lit); // 自己會亮的燈與看板不吃影子
        c*=pow(vec3(k),vec3(1.7,1.6,1.5));
        c+=texture2D(near,at).rgb*.05+texture2D(wide,at).rgb*.05;
        gl_FragColor=vec4(c,raw.a);
      }`, rich ? { RICH: 1 } : {});
    B = { level, w, h, main, dim, glow, sheen, half, small, tiny, dusk, calm, soft: gloss && soft(), bright, spread, gloss, end, all: [main, ...dim, ...glow, ...sheen, dusk, calm, bright, spread, end] }; if (gloss) B.all.push(gloss, B.soft);
  }
  // 椅子底下：頭頂的燈照不到，地上一片柔柔的暗。位置本來就知道，直接畫比從畫面推更準
  if (seats.length) {
    const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 at;void main(){vec2 e=1.-smoothstep(vec2(.35),vec2(1.),abs(at));gl_FragColor=vec4(.05,.06,.08,e.x*e.y*.42);}' }), seats.length), a = new T.Vector3(), b = new T.Vector3(), M = new T.Matrix4();
    seats.forEach((q, i) => { const y = q.floor || 0, on = q.world || world; on(q.s, q.j, y + .01, a); on(q.s + .5, q.j, y + .01, b); M.makeRotationY(-Math.atan2(b.z - a.z, b.x - a.x)).scale(b.set(.95, 1, .95)); m.setMatrixAt(i, M.setPosition(a)); });
    m.name = '椅子的影子'; m.frustumCulled = false; scene.add(m);
  }
  function drop() { for (const x of B?.all || []) x.dispose(); B = null; }

  function pass(draw, mat, into, set) {
    if (set) for (const k in set) { const u = mat.uniforms[k]; if (u.value?.isVector2 && Array.isArray(set[k])) u.value.set(...set[k]); else u.value = set[k]; }
    quad.material = mat; r.setRenderTarget(into); draw.call(r, stage, lens);
  }
  // from：車包剛畫好場景的那張貼圖
  function render(draw, from, cam, level) {
    if (!B || B.w !== from.width || B.h !== from.height || B.level !== level) build(level, from.width, from.height);
    const { main, dim, glow, sheen, half, small, tiny } = B, shadow = r.shadowMap.autoUpdate, clear = r.autoClear;
    try {
      r.shadowMap.autoUpdate = false; r.autoClear = false; U.tone.value = from.texture;
      U.depth.value = from.depthTexture; { const e = cam.projectionMatrix.elements; U.fit.value.set(2 / e[0], 2 / e[5], (e[8] - 1) / e[0], (e[9] - 1) / e[5]); U.tall.value = e[5]; } U.px.value.set(1 / B.w, 1 / B.h); U.clip.value.set(cam.near, cam.far);
      U.up.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
      pass(draw, B.dusk, dim[0]); pass(draw, B.calm, dim[1], { src: dim[0].texture, way: [1 / half[0], 0] }); pass(draw, B.calm, dim[0], { src: dim[1].texture, way: [0, 1 / half[1]] });
      const shine = B.gloss ? polished() : 0;
      if (shine) { pass(draw, B.gloss, sheen[0], { floors: floors(), eye: cam.getWorldPosition(new T.Vector3()).y }); pass(draw, B.soft, sheen[1], { src: sheen[0].texture, way: [1.3 / half[0], 0] }); pass(draw, B.soft, sheen[0], { src: sheen[1].texture, way: [0, 2 / half[1]] }); }
      pass(draw, B.bright, glow[0]); pass(draw, B.spread, glow[1], { src: glow[0].texture, way: [1 / small[0], 0] }); pass(draw, B.spread, glow[0], { src: glow[1].texture, way: [0, 1 / small[1]] });
      pass(draw, B.spread, glow[3], { src: glow[0].texture, way: [1 / tiny[0], 0] }); pass(draw, B.spread, glow[2], { src: glow[3].texture, way: [0, 1 / tiny[1]] });
      pass(draw, B.end, main, { shine });
    } finally { r.setRenderTarget(from); r.shadowMap.autoUpdate = shadow; r.autoClear = clear; }
    return main.texture;
  }
  const fits = from => from?.depthTexture && from.texture;
  // 這台裝置多做這些要多久，太慢就退一級。人走上月台以前量
  function gauge(draw, from, cam) {
    if (!fits(from)) return; const px = new Float32Array(4), S9 = S.ms = [], back = r.getRenderTarget();
    const one = level => { let best = 1e9; for (let i = 0; i < 7; i++) { const t = performance.now(); render(draw, from, cam, level); r.setRenderTarget(B.dim[0]); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); if (i) best = Math.min(best, performance.now() - t); } return best; };
    try { for (cap = wanted(); cap; cap--) { const t = one(cap); S9.push(+t.toFixed(1)); if (t < 4.5) break; } } finally { r.setRenderTarget(back); }
    if (!cap) drop();
  }
  Object.defineProperty(S, 'cap', { get: () => cap, set: v => cap = v }); // 最多做到哪一級
  return Object.assign(S, { gauge, dispose: drop,
    // 回傳加好光影的貼圖；這台裝置不做就回傳 null
    draw(draw, from, cam) {
      const level = S.error || !fits(from) ? 0 : Math.min(cap, wanted()); S.level = level; if (!level) { if (B) drop(); return null; }
      try { return render(draw, from, cam, level); } catch (e) { S.error = String(e?.stack || e); drop(); console.warn('[月台] 光影停用', e); return null; }
    } });
}
