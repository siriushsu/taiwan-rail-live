import * as T from './engine/vendor/three.module.js';
import { T2_FAR } from './engine/shared/tree2.mjs';

const TAU=Math.PI*2, V=T.Vector3;
function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// 六種枝梢和一種遠景整冠。小葉沿分枝長出，內層陰暗，梢端透光。
// 留一格白色給實體枝幹，整組林木共用同一張含 mipmap 的圖。
export function sprays() {
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d'), rnd=random(883);
  for(let tile=0;tile<8;tile++){
    c.save();
    c.translate(tile%4*256,(tile>>2)*256);
    c.beginPath();c.rect(4,4,248,248);c.clip();
    if(tile===7){
      c.fillStyle='white';c.fillRect(0,0,256,256);
    }else{
      const crown=tile===6, n=crown?49:24+tile;
      const shoots=[];
      for(let j=0;j<n;j++){
        const a=j*2.4, r=Math.sqrt((j+.5)/n)*(.83+.23*rnd());
        const x=128+Math.cos(a)*r*(crown?95:92), y=126+Math.sin(a)*r*(crown?90:80);
        shoots.push({x,y,r,z:rnd()*.43-.28*r-y/350});
        c.strokeStyle='#534438';c.lineWidth=1.6;
        c.beginPath();c.moveTo(128,crown?213:225);
        c.quadraticCurveTo(128+(x-128)*.29,190+rnd()*28,x,y);c.stroke();
      }
      shoots.sort((a,b)=>a.z-b.z);
      for(const {x,y,r,z} of shoots){
        const size=(crown?26:28)*(1.23-.28*r+.40*rnd());
        const shade=120+z*106+121*rnd();
        for(let k=0;k<(crown?42:33);k++){
          const a=rnd()*TAU, d=Math.sqrt(rnd())*size;
          const h=crown?5+rnd()*7:4+rnd()*8;
          const lum=Math.round(Math.min(255,Math.max(42,shade+69*rnd()-Math.sin(a)*48)));
          c.fillStyle='rgb('+lum+','+lum+','+Math.floor(lum*.90)+')';
          c.beginPath();
          c.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d*.82,h,h*(.39+.39*rnd()),a+.9*rnd(),0,TAU);
          c.fill();
        }
      }
    }
    c.restore();
  }
  return new T.CanvasTexture(canvas);
}

// 單位沿用地景圖磚的冠幅半徑與樹高比例。分岔點和枝梢都在樹的局部座標，
// 同一棵樹跨鏡位仍有相同的樹形、朝向和枝序，僅縮減葉簇、側枝數。
// pine：針葉樹，單一直幹，枝條一層層往外下垂，越往樹梢越短。
export function treeShape(variant,lod,pine=false) {
  const rnd=random(721+variant*333), pos=[], normal=[], rgb=[], uv=[], wind=[], bud=[], idx=[];
  function vertex(p,n,r,g,b,u,v,w,from) {
    pos.push(p.x,p.y,p.z); bud.push(from.x,from.y,from.z); normal.push(n.x,n.y,n.z); rgb.push(r,g,b);uv.push(u,v);wind.push(w);
    return wind.length-1;
  }
  // bud：這個頂點還沒長出來時的位置。葉叢收在自己的中心，枝幹收成一條線；keep 是一開始就在的枝幹，給它當時的兩端。
  function stem(p,q,r,t,sides,keep) {
    const dir=q.clone().sub(p).normalize(), u=new V(0,0,1).cross(dir).normalize(),v=dir.clone().cross(u);
    const base=wind.length;
    for(let i=0;i<sides;i++){
      const a=TAU*i/sides, n=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
      const l=(.76+.21*Math.sin(i*4.2)+.17*Math.cos(q.y*8));
      const s=p.clone().addScaledVector(n,r), e=q.clone().addScaledVector(n,t);
      vertex(s,n,.083*l,.058*l,.039*l,.875,.25,-1,keep?keep[0].clone().addScaledVector(n,r):p);
      vertex(e,n,.12*l,.087*l,.059*l,.875,.25,-1,keep?keep[1].clone().addScaledVector(n,t):q);
      const k=base+i*2, m=base+(i+1)%sides*2;
      idx.push(k,m,k+1,m,m+1,k+1);
    }
  }
  function clump(p,a,w,h,lean,tile,lum,root=p,w0=0) {
    const dx=Math.cos(a), dz=Math.sin(a), offset=wind.length;
    for(const y of [-1,1]) for(const x of [-1,1]){
      const at=w=>new V(p.x-dz*w*x+dx*lean*y,p.y+h*y,p.z+dx*w*x+dz*lean*y), q=at(w), o=at(w0||w);
      // 葉面用樹冠朝外的法線，避免交錯的兩面在逆光下呈現硬直折線。
      const n=new V(o.x-.25*p.x,.47+(o.y-.75)*.72+.25*y,o.z-.25*p.z).normalize();
      const l=lum*(.93+.23*y);
      vertex(q,n,l*(1+.07*y),l,l*.96,(tile%4+.5+.5*x)/4,1-((tile>>2)+.5-.5*y)/2,y>0?1:.14,w0?o:root);
    }
    idx.push(offset,offset+1,offset+2,offset+1,offset+3,offset+2);
  }
  // 一片下垂的枝條：上緣貼著樹幹，枝梢朝外朝下。圖集裡枝條的根部在下緣，所以貼圖上下顛倒。
  function bough(y,a,r,drop,w,tile,lum) {
    const dx=Math.cos(a), dz=Math.sin(a), offset=wind.length;
    for(const v of [1,-1]) for(const x of [-1,1]){
      const out=v>0?.04:r, half=v>0?w*.62:w;
      const n=new V(dx-dz*x*.5,.62,dz+dx*x*.5).normalize(), l=lum*(v>0?.86:1.3);
      vertex(new V(dx*out-dz*half*x,y-(v>0?0:drop),dz*out+dx*half*x),n,l*.86,l*.97,l*.98,(tile%4+.5+.5*x)/4,1-((tile>>2)+.5+.5*v)/2,v>0?.06:.7,new V(0,y,0));
    }
    idx.push(offset,offset+2,offset+1,offset+1,offset+2,offset+3);
  }
  if(pine) {
    const n=[42,22,8][lod], top=1.56+.1*rnd(), low=.02+.12*rnd(), base=rnd()*TAU, wide=1.02+.14*rnd();
    stem(new V(0,-.17,0),new V(0,low+.5,0),.082,.05,[7,4,3][lod]);
    if(lod<2) stem(new V(0,low+.5,0),new V(0,top-.03,0),.05,.008,[5,3][lod]);
    for(let j=0;j<n;j++){
      const f=(j+.5*rnd())/n, r=wide*(.14+.86*Math.pow(1-f,.86))*(.84+.26*rnd());
      const w=r*[.6,.76,.96][lod]+.06, drop=[.36,.42,.56][lod]*(.62+.38*(1-f))*(.88+.24*rnd());
      bough(Math.min(top,low+drop*.8+(top-low-drop*.8)*(f+.5/n)),base+j*2.4+.3*rnd(),r,drop,w,Math.floor(6*rnd()),.78+.34*f+.22*rnd());
    }
    // 樹梢收成尖的，不留一個平頂。
    for(let j=0;j<(lod<2?3:2);j++) bough(top+.07,base+j*TAU/(lod<2?3:2),.13,.3,.12,j,1.12);
    const geo=new T.BufferGeometry();
    for(const [key,data,stride] of [['position',pos,3],['normal',normal,3],['color',rgb,3],['uv',uv,2],['leafFlex',wind,1],['bud',bud,3]])
      geo.setAttribute(key,new T.Float32BufferAttribute(data,stride));
    geo.setIndex(idx);
    return geo;
  }
  const bend=.08+.17*rnd(), breadth=.92+.12*rnd(), base=rnd()*TAU, height=1.44+.21*rnd();
  const axis=y=>new V(y*bend+.039*Math.sin(y*7),y,.075*Math.sin(y*4));
  if(lod===2) {
    // 遠景使用交錯斜面。相機移動時不朝向鏡頭旋轉。
    const n=6;
    for(let i=0;i<n;i++){
      const a=base+2.4*i,d=.51*(1-i/n),p=axis(.61+.53*i/n);
      p.x+=Math.cos(a)*d;p.z+=Math.sin(a)*d;
      clump(p,a,breadth*(.69+rnd()*.11),.50+.15*rnd(),.27,6,.83+.43*i/n);
    }
    stem(axis(-.18),axis(.69),.085,.037,3);
  }else{
    const near=lod===0;
    const foot=axis(-.17), crotch=axis(.31), fork=axis(.68);
    // 最近的那種樹從「少枝葉」的樣子長起：主枝兩種共用，多出來的小枝葉從主枝上長出來。
    stem(foot,crotch,.117,.063,near?7:4,near&&[foot,crotch]);
    stem(crotch,fork,.067,.04,near?6:3,near&&[crotch,fork]);
    stem(fork,axis(1.15),.046,.014,near?5:3,near&&[fork,axis(1.15)]);
    if(near) for(let j=0;j<5;j++){
      const a=base+j*2.4;
      stem(axis(.18),new V(.22*Math.sin(a),-.115,.22*Math.cos(a)),.066,.039,4);
    }
    const n=9+variant%3;
    for(let j=0;j<n;j++){
      const f=j/(n-1), a=base+j*2.4+.42*rnd();
      const r=breadth*(.43+.31*rnd())*Math.sqrt(1-f*f);
      const y=.64+(height-.86)*f+.17*rnd();
      const out=new V(Math.cos(a),0,Math.sin(a)), side=new V(-out.z,0,out.x);
      const start=axis(.26+f*.63), p=axis(y).addScaledVector(out,r);
      const mid=start.clone().lerp(p,.54), was=mid.clone();mid.y-=.054;
      const tone=.84+.42*f+.41*rnd(), tile=Math.floor(6*rnd());
      if(near){
        stem(start,mid,.037,.023,4,j%2===0&&[start,was]);
        stem(mid,p,.026,.012,3,j%2===0&&[was,p]);
      }else if(j%2===0) stem(start,p,.036,.012,3);
      clump(p,a,near?.44:.54,.34,.14,tile,tone,p,near?.54:0);
      clump(p,a+1.47,.42,.32,-.11,(tile+1)%6,tone*.91,p,near?.42:0);
      if(near) for(const sign of [-1,1]){
        const q=p.clone().addScaledVector(side,.25*sign).addScaledVector(out,.088);
        q.y+=.036*Math.sin(j*3.7+sign);
        stem(mid,q,.018,.008,3);
        clump(q,a+sign*.84,.31,.24,.128,(tile+2+sign)%6,tone*1.12,p);
        const tip=q.clone().addScaledVector(side,.085*sign).addScaledVector(out,.082);
        tip.y+=.13;
        clump(tip,a+sign*.22,.21,.18,.13,(tile+4+sign)%6,tone*1.32,p);
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,stride] of [['position',pos,3],['normal',normal,3],['color',rgb,3],['uv',uv,2],['leafFlex',wind,1],['bud',bud,3]])
    geo.setAttribute(key,new T.Float32BufferAttribute(data,stride));
  geo.setIndex(idx);
  return geo;
}

// 同一根枝梢的位置交給樹冠、影子和另一張畫布的列車遮擋。grow：葉叢長出來多少，0＝收在 bud、1＝長滿。
const bend = `
vec3 branchPosition(vec3 p, vec3 bud, float grow, mat4 tree, float flex, float seconds) {
  p = mix(bud, p, grow);
  if(flex > 0.) {
    vec3 pt = (tree * vec4(p, 1.)).xyz;
    float gust = sin(dot(pt.xz, vec2(.34, .18)) - seconds * 1.63) + .32 * sin(pt.z * 1.27 + seconds * 2.04);
    p.xz += vec2(-.013, .007) * flex * gust;
  }
  return p;
}`;

function branchMaterial(map, time) {
  const common = { map, alphaTest: .39, side: T.DoubleSide };
  const mat = new T.MeshStandardMaterial({ ...common, vertexColors: true, roughness: .9 });
  const depth = new T.MeshDepthMaterial({ ...common, depthPacking: T.RGBADepthPacking });
  function wind(sh) {
    sh.uniforms.uBranchTime = time;
    sh.vertexShader = `uniform float uBranchTime; attribute float leafFlex, aGrow; attribute vec3 bud;
${bend}
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed = branchPosition(position, bud, aGrow, instanceMatrix, leafFlex, uBranchTime);`);
  }
  depth.onBeforeCompile = wind;
  mat.onBeforeCompile = sh => {
    wind(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      if(leafFlex < 0.) vColor.rgb = color;
      else {
        float l = dot(vColor.rgb, vec3(.2126,.7152,.0722));
        float k = .5 + .5 * instanceMatrix[0].x / max(.001, length(instanceMatrix[0].xyz));
        vColor.rgb = mix(vColor.rgb, l * mix(vec3(.36,1.29,.64), vec3(.69,1.39,.31), k), .34);
      }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb /= max(.4, diffuseColor.a);
        if(vMapUv.x < .75 || vMapUv.y > .5) {
          float spray = sampledDiffuseColor.g / max(.4, diffuseColor.a);
          diffuseColor.rgb *= mix(vec3(.61,.73,.87), vec3(1.24,1.14,.97), smoothstep(.34,.94,spray));
        }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if(vMapUv.x < .75 || vMapUv.y > .5) normal = normalize(vNormal);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= 1.65;`);
  };
  return { mat, depth };
}

// 遠樹用同一顆多面體。aPine 是 1 的那幾棵收成圓錐；沒有這個屬性的圖磚讀到 0，維持原樣。
export function pineFar(mat) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function(sh, r) {
    before.call(this, sh, r);
    sh.vertexShader = 'attribute float aPine;\n' + sh.vertexShader.replace('#include <project_vertex>', `
  if(aPine > .5) transformed.xz *= mix(1.16, .1, clamp((position.y - .12) / 1.4, 0., 1.));
#include <project_vertex>`);
  };
  mat.customProgramCacheKey = () => key + '-pine';
}

// 最外圈的精細樹收成遠樹的顏色，越近越回到自己的顏色；數值是在交界的距離拍同一片林子的兩種畫法，比平均色得來。
const EDGE = [.97, 1.25, 1];
const ramp = (a, b, x) => (x = Math.min(1, Math.max(0, (x - a) / (b - a))), x * x * (3 - 2 * x));

// 由原有的空間索引決定近樹名單、藏起被替換的遠樹，保留圖磚的日夜色彩。
// 只在近景確實有樹時建立共用葉片圖集，移動時重用固定容量的實例緩衝。
export function createCanopy(scene, source, range, coarse, time, addNight) {
  const cap = source.instanceMatrix.count, groups = [];
  const stats = { trees: 0, cap, triangles: 0, draws: 0, radius: 0, updates: 0 };
  const far = coarse ? 3 : 6, kinds = far + 3;
  // 由近到遠：[這一層從幾公尺開始長, 第一個樹形的編號]，再近兩成就長滿。換層不一刀切：新的一層把葉叢慢慢長出來，舊的同時收回去。
  const levels = coarse ? [[170, 0], [Infinity, far]] : [[120, 0], [290, 3], [Infinity, far]], last = levels.length - 1;
  let version = -1, material, depth;
  const pines = source.userData.pine;
  source.visible = false;
  function prepare(pine) {
    if (!material) {
      ({ mat: material, depth } = branchMaterial(sprays(), time));
      addNight(material);
    }
    for (let i = 0; i < kinds; i++) {
      const geo = treeShape(i % 3, i >= far ? 2 : coarse || i >= 3 ? 1 : 0, pine);
      const nt = new T.InstancedBufferAttribute(new Int8Array(cap * 4), 4, true);
      geo.setAttribute('aNT', nt.setUsage(T.DynamicDrawUsage));
      geo.setAttribute('aGrow', new T.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(T.DynamicDrawUsage));
      const mesh = new T.InstancedMesh(geo, material, cap);
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name = (pine ? 'canopy-pine-' : 'canopy-') + i;
      mesh.customDepthMaterial = depth;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      groups.push(mesh);
    }
  }
  function update() {
    if (version === source.instanceMatrix.version && stats.trees === source.count) return;
    version = source.instanceMatrix.version;
    if (source.count && !material) prepare(false);
    // 針葉樹那組接在闊葉後面，畫面上第一次出現針葉樹才建立。
    if (groups.length === kinds && pines.subarray(0, source.count).includes(1)) prepare(true);
    for (const m of groups) m.count = 0;
    const A = source.instanceMatrix.array, C = source.instanceColor.array;
    const { aT2O, aNT } = source.geometry.attributes, O = aT2O.array;
    const c = range.c.value;
    stats.radius = range.r.value;
    stats.trees = source.count;
    // 樹密的地方精細樹範圍很小。最外圈那種樹會來不及長就要換掉，範圍縮到換層距離以內就整個跳過它；最近那層要留在 out 長滿的距離以內。
    const R = stats.radius, near = Math.min(levels[0][0], coarse ? Infinity : R * .92);
    const grown = (v, d) => v < 0 ? 0 : v === last ? 1 : v || coarse ? Math.max((1 - d / levels[v][0]) / .2, 1 - (R / levels[v][0] - 1) / .12) : (1 - d / near) / .2;
    stats.draws = stats.triangles = 0;
    stats.updates++;
    for (let j = 0; j < source.count; j++) {
      // 以圖磚內的落點選樹形；移動場景原點時種子不變。
      const k = j * 16, l = j * 3, x = A[k+12]+O[l], y = A[k+13]+O[l+1], z = A[k+14]+O[l+2];
      const seed = (Math.imul(Math.round(A[k+12]*50), 173) + Math.round(-A[k+14]*50)) >>> 0;
      const d = Math.hypot(x-c.x, y-c.y, z-c.z), pine = pines[j] ? kinds : 0, t = d / R;
      const out = 1 - ramp(.92, 1, t), edge = ramp(.4, 1, t);   // out：跟 tree2.mjs 的 t2Far 同一段，遠樹在著色器裡縮，這裡長
      const put = (first, grow) => {
        const m = groups[first + seed % 3 + pine], idx = m.count++, n = idx * 16, B = m.instanceMatrix.array, G = m.geometry.attributes;
        for (let p = 0; p < 16; p++) B[n+p] = A[k+p];
        B[n+12] = x; B[n+13] = y; B[n+14] = z;
        for (let p = 0; p < 3; p++) m.instanceColor.array[idx*3+p] = C[l+p] * (1 + (EDGE[p] - 1) * edge);
        for (let p = 0; p < 4; p++) G.aNT.array[idx*4+p] = aNT.array[j*4+p];
        G.aGrow.array[idx] = grow;
      };
      for (let v = last; v >= 0; v--) {
        const own = grown(v, d);
        if (own <= 0) continue;
        // 闊葉樹最近那種是從次近的樣子長起，換手當下兩者相同，不用兩種疊著畫
        const next = v === 1 && !coarse && !pine ? +(d <= near) : grown(v - 1, d);
        if (next < 1) put(levels[v][1], out * ramp(0, .8, own) * (1 - ramp(.4, 1, next)));
      }
    }
    for (const m of groups) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aNT, m.geometry.attributes.aGrow]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, m.count * a.itemSize);
        a.needsUpdate = true;
      }
      stats.draws++;
      stats.triangles += m.count * m.geometry.index.count / 3;
    }
  }
  function dispose() {
    for (const m of groups) {
      scene.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    groups.length = 0;
    material?.map.dispose();
    material?.dispose();
    depth?.dispose();
    material = depth = null;
    source.visible = true;
  }
  return { groups, stats, time, range, bend, far: T2_FAR, update, dispose };
}
