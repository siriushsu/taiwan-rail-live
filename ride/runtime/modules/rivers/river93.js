// 河水。圖磚裡的河只是一片跟著地形起伏的地面，這裡替它補上真正的水：河床順著水流挖出河道，再鋪一片水面。
// 水位由 scripts/build_ride_rivers.mjs 整條河一起算，只會往下游降，跨圖磚也接得上。
// 資料在 river93/ 與 shore/，一檔是南北 20 公里，開到那裡才下載；對不上圖磚內容的就照原樣畫。
(() => {
  const load = window.loadRideResource;
  if (window.river93 || !load || typeof CompressionStream !== 'function' || new URLSearchParams(location.search).get('river93') === '0') return;
  const HOME = document.currentScript.src, files = new Map(), levels = new Map(), brooks = new Map();
  const S = window.river93 = { tiles: 0, skipped: 0, sheets: 0, tris: 0, levels };
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const pipe = (data, way) => new Response(new Blob([data]).stream().pipeThrough(way));
  const band = (n, dir) => {
    const url = new URL(dir + n + '.json', HOME).href;
    if (!files.has(url)) files.set(url, fetch(url).then(r => r.ok ? r.json() : {}).catch(() => (files.delete(url), {})));
    return files.get(url);
  };

  // 橋面在圖磚裡記的是離地高，照原本的河床算好的。河床一改，過河的橋會跟著拱起或陷下去：改多少就從離地高扣回多少，橋面留在原來的高度
  function spans(rest, was, now) {
    const diff = now.map((h, k) => h - was[k]); if (!diff.some(d => Math.abs(d) > .05)) return rest;
    const at = (x, y) => { const u = Math.max(0, Math.min(63.999999, x / 80)), v = Math.max(0, Math.min(63.999999, y / 80)), i = u | 0, j = v | 0, k = i + j * 65, a = u - i, b = v - j; return (diff[k] * (1 - a) + diff[k + 1] * a) * (1 - b) + (diff[k + 65] * (1 - a) + diff[k + 66] * a) * b; };
    return rest.replace(/\[-[\d.]+(?:,-?[\d.]+){6,}\]/g, row => {
      const q = JSON.parse(row); let deck = false, moved = false;
      if ((q.length - 1) % 3) return row; for (let i = 3; i < q.length; i += 3) if (q[i] >= 12) deck = true; if (!deck) return row; // 12（1.2 公尺）以上才是橋
      for (let i = 1; i < q.length; i += 3) { if (q[i] < 0 || q[i] > 5120 || q[i + 1] < 0 || q[i + 1] > 5120) return row; const d = at(q[i], q[i + 1]) * 10; if (Math.abs(d) > .4) { q[i + 2] = Math.max(Math.min(q[i + 2], 12), Math.round((q[i + 2] - d) * 100) / 100); moved = true; } }
      return moved ? JSON.stringify(q) : row;
    });
  }

  // 貼地的馬路會跟著挖過的河床沉到水裡。產生器替這些路段算好橋面（scripts/ride-roads/wet.mjs），照列號換上；擋到馬路的房子也一起調；圖磚內容不同就不換
  function lanes(rest, plan, size = rest.length) {
    if (!plan) return rest;
    if (plan[0] !== size) return S.lanesSkipped = (S.lanesSkipped || 0) + 1, rest;
    const d = JSON.parse('[0,0' + rest), rows = d[3], now = new Map(plan[1].map(([n, ...r]) => [n, r]));
    d[3] = rows.flatMap((r, n) => now.get(n) || [r]); S.lanes = (S.lanes || 0) + now.size;
    for (const [n, h] of plan[2]) if (h) d[2][n][0] = h; else d[2][n] = d[2][n].map((v, i) => i > 1 ? v + 40000 : v); // 擋到馬路的房子：降到橋下，或搬到畫不到的遠處（列數不能變）
    return JSON.stringify(d).slice(4);
  }

  // 車包種樹只看地類，河水補進來以後岸邊會有樹整棵站在水裡。落地前比一次水位，在水面下的不種。
  // 沒有水位的小河只畫在沿線的細地面圖上，比 20 公尺一格的地類還窄，另外照 shore/ 查（scripts/build_ride_shores.mjs：乾、濕交替的長度，2 公尺一格）
  const brook = runs => {
    const ends = []; let k = 0; for (const n of runs) ends.push(k += n);
    return (x, y) => { // 落在第幾段；奇數段是水
      if (!(x >= 0 && x < 1280 && y >= 0 && y < 1280)) return false;
      const q = (x >> 1) + (y >> 1) * 640; let a = 0, b = ends.length;
      while (a < b) { const m = a + b >> 1; if (ends[m] > q) b = m; else a = m + 1; }
      return a < ends.length && (a & 1) === 1;
    };
  };
  function shore() {
    const h = globalThis.house90; if (!h?.trees || h.shore93) return;
    h.shore93 = true; const trees = h.trees;
    h.trees = function(u, rows, tile) {
      trees.apply(this, arguments);
      const W = levels.get(tile?.id), narrow = brooks.get(tile?.id); if (!W && !narrow || u.shore93) return;
      u.shore93 = true;
      const wet = (x, y, z) => {
        if (narrow?.(x, -z)) return true; if (!W) return false;
        const a = Math.min(63.99999, Math.max(0, x / 20)), b = Math.min(63.99999, Math.max(0, -z / 20)), k = (a | 0) + (b | 0) * 65, r = a % 1, s = b % 1;
        return y < (r + s <= 1 ? W[k] * (1 - r - s) + W[k + 1] * r + W[k + 65] * s : W[k + 66] * (r + s - 1) + W[k + 65] * (1 - r) + W[k + 1] * (1 - s)) - .05; // 沒有水是 NaN，比較恆為否
      };
      for (const k of ['plant', 'herb']) if (u[k]) { const f = u[k]; u[k] = function(x, y, z) { if (wet(x, y, z)) return void (S.trees = (S.trees || 0) + 1); return f.apply(this, arguments); }; }
    };
  }

  // 高爾夫練習場在公開地圖裡沒寫鋪面，圖磚記成硬地，遠看偏青。這幾格改記成草皮：[第幾格、往後連續幾格…]
  const TURF = { E230_N2160: [2066, 2, 2130, 4, 2195, 5, 2261, 5, 2327, 5, 2393, 5, 2459, 4, 2524, 3], E262_N2165: [4048, 3, 4104, 13, 4167, 13, 4181, 1], E262_N2166: [7, 13, 21, 1, 75, 9, 143, 5, 211, 2] };
  function turf(id, text) {
    const runs = TURF[id]; if (!runs) return text;
    const a = text.indexOf(']') + 2, b = text.indexOf(']', a) + 1, L = JSON.parse(text.slice(a, b));
    for (let i = 0; i < runs.length; i += 2) for (let k = runs[i]; k < runs[i] + runs[i + 1]; k++) if ((L[k] & 63) === 7) L[k]++; // 7 硬地、8 草皮，上面兩個位元是記號
    return text.slice(0, a) + JSON.stringify(L) + text.slice(b);
  }

  async function fix(id) {
    shore();
    const n = +id.split('_N')[1] >> 4, [file, small] = await Promise.all([band(n, 'river93/'), band(n, 'shore/')]), packed = file[id], plan = file.路?.[id], table = window.__railTerrain;
    if (small[id] && !brooks.has(id)) brooks.set(id, brook(small[id]));
    if (!packed && !plan && !TURF[id] || !table?.[id]) return;
    const save = async t => { const zip = new Uint8Array(await pipe(turf(id, t), new CompressionStream('gzip')).arrayBuffer()); let s = ''; for (let i = 0; i < zip.length; i += 16384) s += String.fromCharCode(...zip.subarray(i, i + 16384)); table[id] = btoa(s); };
    const [text, buf] = await Promise.all([pipe(bytes(table[id]), new DecompressionStream('gzip')).text(), packed && pipe(bytes(packed), new DecompressionStream('deflate-raw')).arrayBuffer()]);
    if (!packed) { const cut = text.indexOf(']', text.indexOf(']') + 1); return void await save(text.slice(0, cut + 1) + lanes(text.slice(cut + 1), plan)); }
    const b = new Uint8Array(buf), cut = text.indexOf(']', text.indexOf(']') + 1), [H, L] = JSON.parse(text.slice(0, cut + 1) + ']');
    let sum = 2166136261, p = 4;
    for (let k = 0; k < 4225; k++) sum = Math.imul(sum ^ L[k], 16777619);
    if (sum >>> 0 !== ((b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3]) >>> 0)) return void S.skipped++;
    const next = () => { let x = 0, s = 0, c; do { c = b[p++]; x |= (c & 127) << s; s += 7; } while (c & 128); return x & 1 ? -(x + 1) / 2 : x / 2; };
    const code = new Uint8Array(4225), W = new Float32Array(4225).fill(NaN), edge = [];
    const ground = () => H.map((h, k) => !L[k] && h < 95 ? -1.2 : Math.max(.67, h * .1)), was = ground(); // 車包拿圖磚算地面高的規則
    for (let k = 0; k < 4225;) { const n = next(), c = b[p++]; code.fill(c, k, k + n); k += n; }
    for (let k = 0, w = 0; k < 4225; k++) {
      const c = code[k];
      if (!c) { if (L[k] === 0 && H[k] >= 95) L[k] = 1; continue; } // 沒算到的池塘與小溝維持原本的水色
      if (c > 5) H[k] = L[k] = 0; // 海平面的水：沉到海面下，露出車包那片有倒影的海面
      if (c === 7) continue;
      if (c > 2) W[k] = (w += next()) / 10;
      if (c === 6) { edge.push(k); continue; } // 河水在這裡淡出，接到海面
      if (c === 5) { H[k] += next(); if (!L[k]) L[k] = 35; continue; } // 岸坡。圖磚標成水面的要改地類，不然低於 9.5 公尺的會被車包沉到海平面
      if (c > 2) H[k] = w - next(); else H[k] += next();
      L[k] = c & 1 ? 34 : 35;
      if (H[k] < 7 && c > 2 && H[k] < w) H[k] = L[k] = 0; // 太低的河底交給車包沉到海面下
    }
    await save('[' + JSON.stringify(H) + ',' + JSON.stringify(L) + lanes(spans(text.slice(cut + 1), was, ground()), plan, text.length - cut - 1));
    W.kind = L;
    W.edge = new Set(edge);
    levels.set(id, W);
    S.tiles++;
  }
  window.loadRideResource = node => {
    const id = /\/tiles\/([\w-]+)\.js$/.exec(node.src)?.[1], done = node.onload;
    if (id) node.onload = () => fix(id).catch(e => console.warn('河水', id, e)).then(done);
    return load(node);
  };

  // 車包會在離眼睛近的河床上畫一層會動的水色，有了真的水面就不需要；借 bed92 的記號關掉
  const g90 = window.ground90, wrap = g90?.wrap;
  if (wrap) g90.wrap = function(mat, tile) {
    const m = wrap.apply(this, arguments);
    if (m && levels.has(tile?.id)) {
      const f = m.userData.bed92 ??= new Uint8Array(4225), L = tile.data[1], W = levels.get(tile.id);
      for (let k = 0; k < 4225; k++) if (L[k] % 64 > 33 && L[k] % 64 < 36 || !L[k] && W[k] === W[k] && !W.edge.has(k)) f[k] = 34;
    }
    return m;
  };

  const VERT = `attribute float deep;varying vec3 vP;varying float vD;
void main(){vD=deep;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  // 光線、天色與霧跟車包的海面同一組數值；倒影只算天空，不另外畫一遍風景
  const FRAG = `uniform float night,rain,twilight,clock,cover47,thick;uniform vec3 solar,horizon;varying vec3 vP;varying float vD;
float hash(vec2 q){vec3 r=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
float n(vec2 u){vec2 q=floor(u),a=fract(u);a=a*a*(3.-2.*a);return mix(mix(hash(q),hash(q+vec2(1,0)),a.x),mix(hash(q+vec2(0,1)),hash(q+vec2(1,1)),a.x),a.y);}
void main(){
 vec3 ray=vP-cameraPosition;float dist=length(ray);ray/=dist;
 vec2 uv=mat2(.94,-.34,.34,.94)*vP.xz;
 float near=1.-smoothstep(48.,185.,dist),calm=1.-smoothstep(120.,700.,dist);
 float wind=n(uv*.047+clock*vec2(.05,.02)),low=n(uv*vec2(.34,.9)+vec2(.11,.43)*clock+wind);
 float ripple=n(uv*vec2(.88,3.1)-clock*vec2(.04,.9)+low*1.13),fine=near>0.?n(uv*vec2(2.6,7.6)+clock*vec2(.51,1.3)+wind*1.56):.5;
 vec2 slope=vec2((low-.5)*.05+(ripple-.5)*.03,(low-.5)*.04+(ripple-.5)*.06+(fine-.5)*.05*near)*(mix(.45,1.2,wind)+.5*rain)*mix(.35,1.,calm);
 vec3 N=normalize(vec3(slope.x,1.,slope.y)),R=reflect(ray,N);
 float up=max(R.y,0.);
 vec3 sky=mix(vec3(.044,.212,.481),vec3(.083,.126,.256),twilight);
 sky=mix(sky,vec3(.088,.126,.17),rain);sky=mix(sky,vec3(.4,.45,.5),cover47*.35);sky=mix(sky,vec3(.003,.008,.032),night);
 sky=mix(horizon,sky,1.-exp(-up*4.2));
 vec3 light=(1.-night*.94)*(1.-rain*.31)*mix(vec3(1.),vec3(.62,.4,.42),twilight);
 vec3 body=mix(vec3(.034,.082,.082),vec3(.075,.14,.126),wind)*light;
 float fres=pow(1.-max(dot(-ray,N),0.),4.);
 vec3 col=mix(body,sky,clamp(.13+fres*.65,.16,.76));
 float spec=clamp(dot(R,solar),0.,1.);
 col+=mix(vec3(1.,.91,.79),vec3(1.,.52,.24),twilight)*(pow(spec,900.)*2.4+pow(spec,84.)*.13)*(1.-night)*(1.-rain);
 float f=thick*thick*(dist>800.?6.4e5*pow(dist/800.,.85):dist*dist);
 // 岸邊水淺，透出河床
 gl_FragColor=vec4(mix(horizon,col,exp(-f)),smoothstep(-.02,.35,vD)*.97);
 #include <colorspace_fragment>
}`;
  const mats = new WeakMap(), seaOf = scene => scene.children.find(o => o.isMesh && o.material.uniforms?.water47 && o.material.uniforms.reflection);
  // 岸坡露出水面的地方，車包用水色接上旁邊的海。頁面會先後建兩個場景，車包讓岸坡一律跟最後建的那片海，
  // 不是同一個場景的話水色與倒影就停在開場的樣子；改跟自己場景的那片
  function follow(mat, sea) {
    if (!sea || mat.userData.sea93) return;
    mat.userData.sea93 = true;
    const compile = mat.onBeforeCompile;
    mat.onBeforeCompile = function(sh) {
      compile.apply(this, arguments);
      if (sh.uniforms.reproject53) for (const k of ['night', 'rain', 'twilight', 'clock', 'solar', 'horizon', 'reproject']) sh.uniforms[k + '53'] = sea.material.uniforms[k];
    };
  }
  function paint(scene) {
    if (mats.has(scene)) return mats.get(scene);
    const sea = seaOf(scene);
    if (!sea) return null;
    const u = sea.material.uniforms, uniforms = { thick: { value: 0 } };
    for (const k of ['night', 'rain', 'twilight', 'clock', 'cover47', 'solar', 'horizon']) uniforms[k] = u[k];
    const m = new sea.material.constructor({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true });
    m.name = 'river93';
    mats.set(scene, m);
    return m;
  }
  // 河床：水邊是濕的深砂，越高越乾越淺
  const lin = h => [h >> 16, h >> 8 & 255, h & 255].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const WET = lin(0x857d69), DRY = lin(0xb1a78c);
  function sand(color, W, Y, L) {
    for (let k = 0; k < 4225; k++) {
      const c = L[k];
      if (c !== 34 && c !== 35 && (c || W[k] !== W[k] || W.edge.has(k))) continue;
      const x = W[k] === W[k] ? Math.min(1, Math.max(0, (Y(k) - W[k]) / 1.5)) : 1, a = x * x * (3 - 2 * x), q = .91 + .12 * (k * 421 % 97) / 97;
      color.setXYZ(k, ...WET.map((v, i) => (v + (DRY[i] - v) * a) * q));
    }
  }
  // 一塊場景要掛上去之前：替裡面每一塊圖磚鋪水面。只鋪有水的格子，岸線由水面跟地面相交自然形成
  S.block = (block, scene) => {
    const sea = seaOf(scene);
    for (const t of block.children) {
      for (const o of t.children) if (o.name === 'ground' && o.isMesh) follow(o.material, sea);
      const W = levels.get(t.name), ground = W && t.children.find(o => o.name === 'ground' && !o.isInstancedMesh), pos = ground?.geometry.attributes.position;
      if (!pos || pos.count < 4225 || t.children.some(o => o.name === 'river93')) continue;
      const mat = paint(scene), Y = k => pos.getY(k), at = new Int32Array(4225).fill(-1), P = [], D = [], I = [];
      if (!mat) return;
      const put = k => { if (at[k] < 0) { at[k] = P.length / 3; P.push(k % 65 * 20, W[k], -(k / 65 | 0) * 20); D.push(W.edge.has(k) ? 0 : W[k] - Y(k)); } return at[k]; };
      const flat = k => k % 65 < 64 && W[k] === W[k + 1] && W[k] === W[k + 65] && W[k] === W[k + 66] && [k, k + 1, k + 65, k + 66].every(a => !W.edge.has(a) && W[a] > Y(a) + .6);
      for (let k = 0; k < 4160; k++) {
        if (k % 65 === 64) continue;
        if (flat(k)) { // 平的大片水面，一列併成一塊
          const a = k;
          while (flat(k + 1) && W[k + 1] === W[a]) k++;
          I.push(...[a, k + 1, a + 65, a + 65, k + 1, k + 66].map(put));
          continue;
        }
        for (const q of [[k, k + 1, k + 65], [k + 65, k + 1, k + 66]]) if (q.some(a => W[a] > Y(a)) && q.every(a => W[a] === W[a])) I.push(...q.map(put));
      }
      sand(ground.geometry.attributes.color, W, Y, W.kind);
      if (!I.length) continue;
      const G = ground.geometry, A = pos.constructor, g = new G.constructor();
      g.setAttribute('position', new A(new Float32Array(P), 3));
      g.setAttribute('deep', new A(new Float32Array(D), 1));
      g.setIndex(I);
      const m = new ground.constructor(g, mat);
      m.name = 'river93';
      m.renderOrder = -1;
      m.onBeforeRender = (r, s) => { mat.uniforms.thick.value = s.fog?.density ?? 0; };
      t.add(m);
      m.updateMatrixWorld(true);
      S.sheets++;
      S.tris += I.length / 3;
    }
  };
})();
