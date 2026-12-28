// 蓋站體用的實體零件與材質。每個零件都是封閉的體積、面朝外，所以背面一律不畫；反光取自站內拍下的兩顆環景，照站廳的外框校正位置。
// 座標：s 沿線、j 離本線月台邊、h 離月台面。
import { picture } from './dress.mjs';

const V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export const area = P => P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const within = (P, x, y) => { let c = false; for (let i = 0, k = P.length - 1; i < P.length; k = i++) { const p = P[i], q = P[k], b = p[1], e = q[1]; if (b > y !== e > y && x < (q[0] - p[0]) * (y - b) / (e - b) + p[0]) c = !c; } return c; }; // 鋪地板時一秒叫幾百萬次，這兩個都不拆陣列、不留零碎物件，手機才不會在載入時衝高
export const away = (P, x, y) => { let d = 1e18; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], a = p[0], b = p[1], u = q[0] - a, v = q[1] - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))), m = a + u * t - x, n = b + v * t - y; d = Math.min(d, m * m + n * n); } return Math.sqrt(d); };

export function solids(T, W) {
  const sets = new Map(), v = new T.Vector3(), w = new T.Vector3(), c = new T.Color(), e1 = new T.Vector3(), e2 = new T.Vector3(), zero = W(0, 0, 0, new T.Vector3()).clone(), into = n => sets.get(n) || sets.set(n, { P: [], N: [], C: [], U: [], L: [], I: [] }).get(n);
  const put = (S, p, n, tile, k, tan) => { W(p[0], p[1], p[2], v).sub(zero); S.P.push(v.x, v.y, v.z); S.L.push(p[0], p[1], p[2]); S.N.push(...n); S.C.push(c.r * k, c.g * k, c.b * k); S.U.push(...tan ? [(p[0] * tan[0] + p[1] * tan[1]) / tile, p[2] / tile] : [p[0] / tile, p[1] / tile]); };
  const tris = (S, at, list, n) => { // 依法線決定繞向
    const g = i => new T.Vector3().fromArray(S.P, (at + i) * 3); for (const [a, b, d] of list) { const p = g(a); e1.copy(g(b)).sub(p); e2.copy(g(d)).sub(p); e1.cross(e2); if (e1.lengthSq() < 1e-12) continue; const l = S.L.slice((at + a) * 3, (at + a) * 3 + 3); W(l[0] + n[0] * .01, l[1] + n[1] * .01, l[2] + n[2] * .01, w).sub(zero).sub(p); S.I.push(at + a, ...(e1.dot(w) > 0 ? [at + b, at + d] : [at + d, at + b])); } };
  // 一片凸多邊形；n 是朝外的方向（可以每個頂點一個）
  const face = (pts, n, { set = 'paint', c: hex = '#ffffff', tile = 1, k = 1, uv } = {}) => { const S = into(set), at = S.P.length / 3, many = Array.isArray(n[0]), m = many ? n[0] : unit(n); c.set(hex); const tan = Math.abs(m[2]) > .8 ? null : unit([-m[1], m[0], 0]); pts.forEach((p, i) => { put(S, p, many ? n[i] : m, tile, k[i] ?? k, tan); if (uv) S.U.splice(-2, 2, ...uv[i]); }); tris(S, at, pts.slice(2).map((_, i) => [0, i + 1, i + 2]), many ? unit([0, 1, 2].map(k => n.reduce((a, q) => a + q[k], 0))) : m); };
  // 水平的一片，外形任意、可以有洞
  const sheet = (outer, holes, h, up, { set = 'paint', c: hex = '#ffffff', tile = 1, k = 1 } = {}) => { const A = p => new T.Vector2(p[0], p[1]), o = area(outer) > 0 ? outer : [...outer].reverse(), H = holes.map(q => area(q) < 0 ? q : [...q].reverse()), S = into(set), at = S.P.length / 3, n = [0, 0, up ? 1 : -1]; c.set(hex); for (const p of [o, ...H].flat()) put(S, [p[0], p[1], h], n, tile, k); tris(S, at, T.ShapeUtils.triangulateShape(o.map(A), H.map(q => q.map(A))), n); };
  const box = (s0, s1, j0, j1, h0, h1, o = {}) => { const a = Math.min(s0, s1), b = Math.max(s0, s1), d = Math.min(j0, j1), e = Math.max(j0, j1), no = o.skip || ''; if (!no.includes('b')) face([[a, d, h0], [b, d, h0], [b, e, h0], [a, e, h0]], [0, 0, -1], o); if (!no.includes('t')) face([[a, d, h1], [b, d, h1], [b, e, h1], [a, e, h1]], [0, 0, 1], o.top || o); face([[a, d, h0], [b, d, h0], [b, d, h1], [a, d, h1]], [0, -1, 0], o); face([[a, e, h0], [b, e, h0], [b, e, h1], [a, e, h1]], [0, 1, 0], o); face([[a, d, h0], [a, e, h0], [a, e, h1], [a, d, h1]], [-1, 0, 0], o); face([[b, d, h0], [b, e, h0], [b, e, h1], [b, d, h1]], [1, 0, 0], o); };
  // 側面輪廓（x 往前、y 往上）沿 t 拉成實體；at(x, t) 給平面位置，paint(nx, ny, i) 給每一面的材質
  const prism = (prof, at, t0, t1, o, paint) => { const P = area(prof) > 0 ? prof : [...prof].reverse(), a = Math.min(t0, t1), b = Math.max(t0, t1), g = (p, t) => [...at(p[0], t), p[1]], O = at(0, 0), X = V([...at(1, 0), 0], [...O, 0]), Y = V([...at(0, 1), 0], [...O, 0]);
    for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < 1e-4) continue; const nx = dy / l, ny = -dx / l, m = paint?.(nx, ny, p, q); if (m === null) continue; face(dx < 0 ? [g(q, a), g(q, b), g(p, b), g(p, a)] : [g(p, a), g(q, a), g(q, b), g(p, b)] /* 彎道上會扭：上下兩面切同一條對角線，薄板才不會互相穿過去 */, [X[0] * nx, X[1] * nx, ny], m || o); }
    if (o.side === null) return; const tri = T.ShapeUtils.triangulateShape(P.map(p => new T.Vector2(p[0], p[1])), []); for (const [t, s] of [[a, -1], [b, 1]]) { const m = o.side || o, S = into(m.set || 'paint'), k = S.P.length / 3, n = [Y[0] * s, Y[1] * s, 0]; c.set(m.c || '#ffffff'); for (const p of P) put(S, g(p, t), n, m.tile || 1, m.k ?? 1, unit([-n[1], n[0], 0])); tris(S, k, tri, n); } };
  // 樓板：直的站整片切三角形；彎的站沿線一段一段切成梯形
  // 開口互相重疊、碰到牆邊都算得對：先在所有轉角與交點切開，再逐塊看在不在洞裡
  const tile = (P, holes, h, up, o, bent, spin) => {
    if (bent == null) { /* 沒說彎不彎就自己量：哪個方向中間凸出 1.2 公分以上 */ const [A9, B9] = [0, 1].map(z => [Math.min(...P.map(p => p[z])), Math.max(...P.map(p => p[z]))]), bow = z => { const L = z ? B9 : A9, m = z ? (A9[0] + A9[1]) / 2 : (B9[0] + B9[1]) / 2, q = [0, .25, .5, .75, 1].map(t => { const x = L[0] + (L[1] - L[0]) * t; return W(...z ? [m, x] : [x, m], h, new T.Vector3()); }); return q.some((p, i) => Math.hypot(p.x - q[0].x - (q[4].x - q[0].x) * i / 4, p.z - q[0].z - (q[4].z - q[0].z) * i / 4) > .012); }; spin = bow(1); bent = spin || bow(0); }
    if (!bent && (!holes.length || holes.length < 2 && holes[0].every(p => within(P, ...p)))) return sheet(P, holes, h, up, o); const E9 = [P, ...holes].flatMap(q => q.map((a, i) => [a, q[(i + 1) % q.length]])).filter(e => Math.abs(e[0][0] - e[1][0]) > 1e-6), xs = [P, ...holes].flatMap(q => q.map(p => p[0])), x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), at = (e, x) => e[0][1] + (e[1][1] - e[0][1]) * (x - e[0][0]) / (e[1][0] - e[0][0]);
    if (bent) for (let x = Math.ceil(x0 / 3) * 3; x < x1; x += 3) xs.push(x);
    E9.forEach((e, i) => { for (let k = i + 1; k < E9.length; k++) { const g = E9[k], a = Math.max(Math.min(e[0][0], e[1][0]), Math.min(g[0][0], g[1][0])), b = Math.min(Math.max(e[0][0], e[1][0]), Math.max(g[0][0], g[1][0])); if (b - a < 1e-3) continue; const u = at(e, a) - at(g, a), v = at(e, b) - at(g, b); if (u * v < -1e-9) xs.push(a + (b - a) * u / (u - v)); } }); xs.sort((a, b) => a - b);
    const strips = []; for (let i = 1; i < xs.length; i++) { const a = xs[i - 1], b = xs[i], m = (a + b) / 2; if (b - a < 1e-4) continue; const c = E9.filter(e => (e[0][0] < m) !== (e[1][0] < m)).sort((p, q) => at(p, m) - at(q, m)); let from = null; for (let k = 0; k + 1 < c.length; k++) { const y = (at(c[k], m) + at(c[k + 1], m)) / 2, on = at(c[k + 1], m) - at(c[k], m) < 1e-5 ? !!from : within(P, m, y) && !holes.some(q => within(q, m, y)); if (on && !from) from = c[k]; const last = k + 2 === c.length; if (from && (!on || last)) { const to = on ? c[k + 1] : c[k]; if (bent && spin) strips.push([a, b, at(from, a), at(from, b), at(to, a), at(to, b)]); else face([[a, at(from, a), h], [b, at(from, b), h], [b, at(to, b), h], [a, at(to, a), h]], [0, 0, up ? 1 : -1], o); from = null; } } }
    // 斜著擺又是彎的站：每一條的側邊在現場是弧線，左右兩條要用同一組頂點，不然接縫會漏光
    if (!strips.length) return; const key = x => Math.round(x * 1e3), side = new Map(); for (const [a, b, c, d, e, f] of strips) for (const [x, ...y] of [[a, c, e], [b, d, f]]) { const l = side.get(key(x)) || side.set(key(x), []).get(key(x)); l.push(...y); for (let g = Math.ceil(y[0] / 3) * 3; g < y[1]; g += 3) l.push(g); }
    for (const [a, b, c, d, e, f] of strips) { const on = (x, y0, y1) => [y0, ...[...new Set(side.get(key(x)))].filter(y => y > y0 + 1e-4 && y < y1 - 1e-4).sort((p, q) => p - q), y1].map(y => [x, y, h]), l9 = on(a, c, e), r9 = on(b, d, f); /* 窄的長條在彎道上會彎成弓形，從中間扇形切會折疊：沿兩邊的頂點往前接 */ for (let i = 0, k = 0; i < l9.length - 1 || k < r9.length - 1;) { const left = k === r9.length - 1 || i < l9.length - 1 && l9[i + 1][1] <= r9[k + 1][1], q = left ? l9[i + 1] : r9[k + 1]; if (Math.hypot(q[0] - (left ? l9[i] : r9[k])[0], q[1] - (left ? l9[i] : r9[k])[1]) > 1e-5) face([l9[i], r9[k], q], [0, 0, up ? 1 : -1], o); left ? i++ : k++; } }
  };
  // 直立的多邊形柱：外牆朝外，上下可以省
  const post = (outline, h0, h1, o = {}, { top = true, bottom = false, inward = false } = {}) => { const P = area(outline) > 0 ? outline : [...outline].reverse(), z = inward ? -1 : 1; P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = [(q[1] - p[1]) * z, (p[0] - q[0]) * z, 0]; if (Math.hypot(...n) > 1e-4) face([[...p, h0], [...q, h0], [...q, h1], [...p, h1]], n, o); }); if (top) sheet(P, [], h1, true, o.top || o); if (bottom) sheet(P, [], h0, false, o); };
  // 圓管：沿折線走，轉角接起來
  const pipe = (pts, r, o = {}, seg = 8, squash = 1) => { let last; const R = pts.map((p, i) => { const a = i ? unit(V(p, pts[i - 1])) : null, b = i < pts.length - 1 ? unit(V(pts[i + 1], p)) : null, d = unit(a && b ? [a[0] + b[0], a[1] + b[1], a[2] + b[2]] : a || b), m = a && b ? 1 / Math.max(.5, d[0] * b[0] + d[1] * b[1] + d[2] * b[2]) : 1, off = (v, n) => { const e = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return unit(v.map((c, q) => c - n[q] * e)); }, x = last = last ? off(a ? off(last, a) : last, d) : Math.hypot(d[0], d[1]) > .05 ? unit([-d[1], d[0], 0]) : [1, 0, 0], y = [x[1] * d[2] - x[2] * d[1], x[2] * d[0] - x[0] * d[2], x[0] * d[1] - x[1] * d[0]]; return Array.from({ length: seg }, (_, k) => { const t = (k + .5) / seg * Math.PI * 2, n = [0, 1, 2].map(q => x[q] * Math.cos(t) + y[q] * Math.sin(t)); return { n, p: [0, 1, 2].map(q => p[q] + (x[q] * Math.cos(t) + y[q] * Math.sin(t) * squash * m) * r) }; }); });
    for (let i = 1; i < R.length; i++) for (let k = 0; k < seg; k++) { const q = [R[i - 1][k], R[i - 1][(k + 1) % seg], R[i][(k + 1) % seg], R[i][k]]; face(q.map(e => e.p), q.map(e => e.n), o); } for (const [i, k] of [[0, 1], [R.length - 1, R.length - 2]]) face(R[i].map(e => e.p), V(pts[i], pts[k]), o); };
  // 任意曲面：頂點、各頂點的朝外方向、四邊形
  const mesh = (V9, N9, Q9, { set = 'paint', c: hex = '#ffffff', tile = 1, k } = {}) => { const S = into(set), at = S.P.length / 3; c.set(hex); V9.forEach((p, i) => put(S, p, N9[i], tile, k ? k[i] : 1, null)); for (const q of Q9) tris(S, at, [[q[0], q[1], q[2]], [q[0], q[2], q[3]]], unit([0, 1, 2].map(k => q.reduce((a, i) => a + N9[i][k], 0)))); };
  const build = (mats, name) => { const g = new T.Group(); g.name = name; g.position.copy(zero); for (const [n, S] of sets) { const G = new T.BufferGeometry(); for (const [a, l, d] of [['position', S.P, 3], ['sjh', S.L, 3], ['nrm', S.N, 3], ['color', S.C, 3], ['uv', S.U, 2]]) G.setAttribute(a, new T.Float32BufferAttribute(l, d)); G.setIndex(S.I); const m = new T.Mesh(G, mats[n]); m.name = 'concourse ' + n; m.renderOrder = n === 'glass' ? 3 : 0; g.add(m); } return g; };
  return { face, sheet, tile, box, prism, post, pipe, mesh, build, zero };
}

// ── 材質 ── k0：正看的反光，kf：貼著看的反光，lod：反光有多糊，metal：多像金屬
const KINDS = {
  floor: { k0: .055, kf: .75, lod: 2, style: 1 }, stone: { k0: .06, kf: .4, lod: 3 }, wall: { k0: .075, kf: .8, lod: 1.9, style: 2 }, rib: { k0: .1, kf: .6, lod: 3.6, style: 3 }, paint: { k0: .035, kf: .4, lod: 3 },
  panel: { k0: .05, kf: .16, lod: 4, style: 4 }, strip: { k0: .24, kf: .7, lod: 2.6, metal: .7, style: 5 }, egg: { style: 6 }, coffer: { style: 7 }, fins: { style: 8 },
  enamel: { k0: .07, kf: .8, lod: 1.4, style: 9 }, bronze: { k0: .16, kf: .34, lod: 3.6, metal: .25, style: 10 }, alloy: { k0: .5, kf: .85, lod: 3, metal: .8, style: 9 },
  steel: { k0: .55, kf: .9, lod: 2.8, metal: .7 }, rubber: { k0: .035, kf: .5, lod: 3 }, glass: { k0: .1, kf: .85, lod: 1, glass: true }, lamp: { lamp: true }, sky: { sky: true },
  print: { k0: .055, kf: .55, lod: 2 }, // 印在板子或玻璃上的畫面
  mural: { k0: .06, kf: .55, lod: 1.8, style: 11 }, // 小磁磚拼的大牆：一塊磁磚是貼圖上的一格
};
// 同一平面上疊了兩種花色會閃：依材質與深淺給固定的前後，深色、金屬、有字的在前，差不到兩公釐。只動深度，畫面位置不變
const SINK = { floor: 6, stone: 5, wall: 5, brick: 5, foil: 5, mural: 4, rib: 4, egg: 4, coffer: 4, fins: 4, panel: 3, strip: 3, paint: 2, enamel: 1, bronze: 1, alloy: 1, steel: 1, rubber: 1 };
export const sink = (n, c) => (SINK[n] || 0) * 2e-5 + (SINK[n] ? 1.5e-4 * (c[0] * .3 + c[1] * .5 + c[2] * .2) : 0);
export const rank = n => SINK[n] ? { SINK: (SINK[n] * 2e-5).toFixed(6) } : {}, BACK = '\n#ifdef SINK\ngl_Position.z-=projectionMatrix[3][2]*(SINK+1.5e-4*dot(color.rgb,vec3(.3,.5,.2)));\n#endif\n';
const VERT = 'attribute vec3 sjh,nrm;varying vec3 P,N,C;varying vec2 U;void main(){P=sjh;N=nrm;C=color;U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);' + BACK + '}';
export const FRAG = `varying vec3 P,N,C;varying vec2 U;uniform sampler2D map,lights;uniform samplerCube roomA,roomB;uniform vec3 eye,atA,atB,lo,hi;uniform vec4 field;uniform mat3 turn;uniform vec2 level;uniform float ready,night,cell;uniform vec4 tile9;
vec3 look(samplerCube m,vec3 at,vec3 r,float lod){vec3 a=vec3(lo.xy,P.z<level.x-.3?0.:lo.z),t3=((step(0.,r)*(hi-a)+a)-P)/(r+vec3(1e-5));float t=max(.4,min(t3.x,min(t3.y,t3.z)));vec3 c=textureLod(m,turn*(P+r*t-at),lod).rgb;return any(isnan(c))||any(isinf(c))?vec3(0.):c;}
float hash(vec2 p){p=mod(p,vec2(289.));return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// 縫：x 離縫中心多遠、w 縫寬、f 一個像素多大；遠了自動變淡，不會閃
float seam(float x,float w,float f){return clamp((w*.5+f*.5-abs(x))/f,0.,1.)*min(1.,w/f);}
float near0(float x,float a){return (fract(x/a+.5)-.5)*a;}
void main(){
#ifdef LAMP
gl_FragColor=vec4(C*mix(5.,1.,ready),1.);
#else
#ifdef SKY
gl_FragColor=vec4(mix(C,vec3(.007,.012,.022),night),1.);
#else
vec3 n=normalize(N),e=eye-P,v=normalize(e);vec4 t=texture2D(map,U);vec3 base=C*t.rgb;float gloss=1.,cut=0.;
float L,hall=step(level.x-.12,P.z),lm=texture2D(lights,(P.xy+n.xy*.5-field.xy)*field.zw).r,up=P.z-level.x,down=level.y-P.z;
if(hall>.5){L=n.z>.5?.12+.86*lm:n.z<-.5?.30+.34*lm:(.14+.62*lm+.20*exp(-max(down,0.)*1.5))*(1.-.42*exp(-max(up,0.)*4.5)-.30*exp(-max(down,0.)*6.));if(n.z>.5&&up>.02)L=max(L,.62);}
else{L=n.z>.5?.74:n.z<-.5?.34:(.52+.07*abs(n.x)+.16*smoothstep(3.,level.x,P.z))*(1.-.38*exp(-max(P.z,0.)*3.6));}
#if STYLE==1
{vec2 q=P.xy,f=max(fwidth(q),vec2(1e-4)),id=floor(q/cell+.5);vec2 d=vec2(near0(q.x+cell*.5,cell),near0(q.y+cell*.5,cell));cut=max(seam(d.x,.007,f.x),seam(d.y,.007,f.y));float a=hash(id),far=1.-smoothstep(.25,.9,max(f.x,f.y)/cell);
float pick9=step(1.-tile9.a,noise(id*.21)*.62+hash(id+11.)*.38+.12*step(.3,tile9.a))*step(.001,tile9.a);base=mix(base,tile9.rgb,pick9*max(far,.35));base*=1.+(a-.5)*.2*far+(noise(q*.55)-.5)*.14+(noise(q*2.7)-.5)*.05*far;base*=mix(vec3(1.),vec3(1.03,1.,.95),hash(id+5.)*far);
float edge9=1.-smoothstep(.006,.03,max(f.x,f.y));vec2 b=smoothstep(.018,.0,abs(d))*sign(d)*edge9;n=normalize(vec3(b*.10+(vec2(hash(id+1.),hash(id+2.))-.5)*.011*far+(vec2(noise(q*9.),noise(q*9.+7.))-.5)*.006*far,1.));gloss=(.55+.6*noise(q*.8+3.))*(.8+.4*a);base=mix(base,C*.36,cut);}
#endif
#if STYLE==2||STYLE==3
{float side9=step(abs(n.z),.5);/* 朝上朝下的面沒有左右，硬算方向會除以零、整片變黑 */vec3 g=side9>.5?normalize(vec3(-n.y,n.x,0.)):vec3(1.,0.,0.);float x=dot(P,g),z=up,W=1.2;vec2 f=max(vec2(fwidth(x),fwidth(z)),vec2(1e-4));float dz=z>0.?min(min(abs(z-.14),abs(z-1.08)),min(abs(z-2.02),abs(z-2.4))):abs(near0(z,.95)),row=z>0.?step(1.08,z)+step(2.02,z)+step(2.4,z):floor(z/.95),dx=near0(x+mod(row,2.)*.6*step(z,0.),W);vec2 id=vec2(floor((x+mod(row,2.)*.6*step(z,0.))/W),row);
float far=1.-smoothstep(.1,.5,f.x);cut=max(seam(dx,.012,f.x),seam(dz,.010,f.y)*side9);base*=1.+(hash(id)-.5)*.09+(noise(vec2(x,z)*vec2(1.6,.8))-.5)*.05;
vec2 b=(vec2(hash(id+3.),hash(id+9.))-.5)*.016+(vec2(noise(vec2(x,z)*.9+id*3.),noise(vec2(x,z)*.9+id*3.+9.))-.5)*.018;b.x+=smoothstep(.03,.006,abs(dx))*sign(dx)*.16*(1.-smoothstep(.008,.035,f.x));
#if STYLE==3
float r=x/.11*6.2832,rf=1.-smoothstep(.12,.34,f.x/.11);b.x+=cos(r)*.26*rf;base*=1.-.34*(.5-.5*sin(r))*rf-.17*(1.-rf);
#endif
n=normalize(n+g*b.x+vec3(0,0,1)*b.y);base=mix(base,vec3(.030,.032,.034),cut*.88);}
#endif
#if STYLE==4
{vec2 q=P.xy,a=vec2(1.2,.6),f=max(fwidth(q),vec2(1e-4)),id=floor(q/a),d=vec2(near0(q.x,a.x),near0(q.y,a.y));float fm=max(f.x,f.y);cut=max(seam(d.x,.010,f.x),seam(d.y,.010,f.y));base*=1.+(hash(id)-.5)*.11;vec2 h=(fract(q/.03)-.5)*.03;float in9=step(.06,abs(d.x))*step(.06,abs(d.y));float dot9=smoothstep(.0068+f.x*.5,.0068-f.x*.5,length(h))*(1.-smoothstep(.008,.022,fm));base*=1.-in9*mix(.13,dot9*.7,1.-smoothstep(.008,.022,fm));vec2 b=smoothstep(.03,.0,abs(d))*sign(d)*.2*(1.-smoothstep(.008,.035,fm))+(vec2(hash(id+3.),hash(id+6.))-.5)*.03;n=normalize(vec3(b,-1.));base=mix(base,vec3(.02),cut*.9);}
#endif
#if STYLE==5
{vec2 q=P.xy,f=max(fwidth(q),vec2(1e-4));float w=.2,i=floor(q.y/w),d=near0(q.y,w),dx=near0(q.x+mod(i,2.)*1.5,3.);float far=1.-smoothstep(.2,.7,f.y/w);cut=max(seam(d,.026,f.y),seam(dx,.008,f.x));base*=1.+(hash(vec2(i,floor((q.x+mod(i,2.)*1.5)/3.)))-.5)*.2;float c=fract(q.y/w)-.5;n=normalize(vec3((hash(vec2(i,1.))-.5)*.02,c*.16*far,-1.));base=mix(base,vec3(.012),cut);}
#endif
#if STYLE==11
{vec2 q=U*vec2(textureSize(map,0)),f=max(fwidth(q),vec2(1e-4)),d=.5-abs(fract(q)-.5),id=floor(q);float far=1.-smoothstep(.25,.7,max(f.x,f.y));cut=max(1.-smoothstep(.05,.05+f.x,d.x),1.-smoothstep(.05,.05+f.y,d.y))*far;base=mix(base,vec3(.16,.155,.145)*(.4+dot(base,vec3(.5))),cut*.7);n=normalize(n+vec3(-n.y,n.x,0.)*(hash(id)-.5)*.05*far+vec3(0.,0.,(hash(id+7.)-.5)*.05*far));}
#endif
#if STYLE==9||STYLE==10
L=mix(.24,.94,smoothstep(-.85,.95,n.z))*(hall>.5?.5+.55*lm:1.)*(1.-.5*exp(-max(hall>.5?up:P.z,0.)*3.2));
#if STYLE==10
{float a=noise(P.xy*4.+P.z*2.3),b=noise(vec2(P.x+P.y,P.z)*13.);base*=.72+.42*a+.22*b;gloss=.6+.8*a;}
#endif
#endif
#if STYLE==6||STYLE==7
{vec3 d=-v;d.z=max(d.z,.02);float A=STYLE==6?.15:1.2,B=STYLE==6?.022:.13,D=STYLE==6?.13:.30;vec2 q=fract(P.xy/A)*A,f=max(fwidth(P.xy),vec2(1e-4));float fr=smoothstep(.28,.75,max(f.x,f.y)/A);
float bar=max(max(smoothstep(B+f.x,B,q.x),smoothstep(A-f.x,A,q.x)),max(smoothstep(B+f.y,B,q.y),smoothstep(A-f.y,A,q.y)));
#if STYLE==6
vec2 p9=vec2(near0(P.x,1.2),near0(P.y,1.2));bar=max(bar,max(seam(p9.x-.011,.075,f.x),seam(p9.y-.011,.075,f.y)));
#endif
vec2 to=(vec2(d.x>0.?A:B,d.y>0.?A:B)-q)/(d.xy+vec2(1e-5));float ts=min(to.x<0.?1e3:to.x,to.y<0.?1e3:to.y),tz=D/d.z;vec3 back;
#if STYLE==6
vec2 pq=P.xy+d.xy*(D+.5)/d.z;back=vec3(.012,.013,.014)+vec3(.030)*smoothstep(.62,.66,noise(pq*vec2(.35,2.4)));
#else
vec2 pq=P.xy+d.xy*tz,ce=fract(pq/A)-vec2(.5+B/A*.5);back=C*L*.62;float spot=smoothstep(.075,.055,length(ce));back=mix(back,vec3(1.)*mix(4.,1.,ready),spot);
#endif
vec3 side=C*L*mix(STYLE==6?.62:.8,STYLE==6?.05:.45,clamp(ts/tz,0.,1.))*(to.x<to.y?1.:.82),in9=ts<tz?side:back;float open9=clamp(1.-D*(abs(d.x)+abs(d.y))/(d.z*A),0.,1.),o=B/A*2.;
vec3 sum=C*L*mix(o+(STYLE==6?.10:0.),1.,0.)+(1.-o)*mix(C*L*(STYLE==6?.20:.6),back,open9);gl_FragColor=vec4(mix(mix(in9,C*L,bar),sum,fr),1.);}
#elif STYLE==8
{vec3 d=-v;d.z=max(d.z,.02);float G=.6,x=P.x/G;float sx=d.x>0.?1.:-1.,k=d.x>0.?ceil(x):floor(x);vec3 col=vec3(.004,.007,.006);float fr=smoothstep(.3,.9,fwidth(P.x)/G);
for(int i=0;i<5;i++){float tt=((k+sx*float(i))*G-P.x)/(abs(d.x)<1e-3?1e-3*sx:d.x),z=tt*d.z,y=P.y+tt*d.y,m9=mod(k+sx*float(i),2.)*.6,ar=.34*(1.-pow(abs(sin((y+m9)*2.618)),.9));if(z>.95)break;if(z>=ar){float ed=smoothstep(.05,.0,z-ar);col=C*L*(mix(.9,.16,clamp((z-ar)*1.5,0.,1.))+.5*ed);break;}}
gl_FragColor=vec4(mix(col,C*L*.42,fr),1.);}
#else
float f=pow(1.-clamp(dot(v,n),0.,1.),5.),k=(K0+(KF-K0)*f)*ready*gloss*(1.-cut);vec3 r=reflect(-v,n);float w=smoothstep(-14.,14.,P.x);
vec3 g=vec3(0.);if(w<.999)g+=look(roomA,atA,r,LOD)*(1.-w);if(w>.001)g+=look(roomB,atB,r,LOD)*w;
#ifdef GLASS
float edge=step(.9,abs(n.z));gl_FragColor=vec4(mix(C*L,g,ready*.8),mix(clamp(.10+.75*f,0.,.8),.7,edge));
#else
vec3 col=base*L;col=mix(col,g*mix(vec3(1.),C,METAL),clamp(k,0.,1.));gl_FragColor=vec4(col,1.);
#endif
#endif
#endif
#endif
#include <colorspace_fragment>
}`;
const num = x => Number(x).toFixed(4);
export function materials(T, { maps, tile, cell, lights, field, box, level, color }) {
  const white = picture(T, 4, 4, (x, a, b) => { x.fillStyle = '#fff'; x.fillRect(0, 0, a, b); }), dark = () => { const t = new T.WebGLCubeRenderTarget(4); return t.texture; }, blank = dark();
  const accent = new T.Color(tile?.[0] || '#000'), U = { tile9: { value: new T.Vector4(accent.r, accent.g, accent.b, tile?.[1] || 0) }, lights: { value: lights }, field: { value: new T.Vector4(...field) }, roomA: { value: blank }, roomB: { value: blank }, eye: { value: new T.Vector3() }, atA: { value: new T.Vector3() }, atB: { value: new T.Vector3() }, lo: { value: new T.Vector3(...box[0]) }, hi: { value: new T.Vector3(...box[1]) }, turn: { value: new T.Matrix3() }, level: { value: new T.Vector2(...level) }, ready: { value: 0 }, night: { value: 0 }, cell: { value: cell } };
  const M = {}; for (const [n, k] of Object.entries(KINDS)) { const D = { K0: num(k.k0 || 0), KF: num(k.kf || 0), LOD: num(k.lod || 0), METAL: num(k.metal || 0), STYLE: k.style || 0 }; for (const [a, b] of [['glass', 'GLASS'], ['lamp', 'LAMP'], ['sky', 'SKY']]) if (k[a]) D[b] = 1; Object.assign(D, rank(n)); M[n] = new T.ShaderMaterial({ name: 'concourse ' + n, uniforms: { ...U, map: { value: maps[n] || white } }, defines: D, vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, side: T.FrontSide, transparent: !!k.glass, depthWrite: !k.glass }); }
  return { M, U, dispose() { for (const m of Object.values(M)) { m.uniforms.map.value.dispose(); m.dispose(); } lights.dispose(); blank.dispose(); } };
}
// 站內環景：蓋好以後拍一次，招牌的圖讀完再拍一次
export function probes(T, { scene, world, U, spots, size = 256, skip }) {
  const o = world(0, 0, 0, new T.Vector3()).clone(), x = world(1, 0, 0, new T.Vector3()).clone().sub(o), y = world(0, 1, 0, new T.Vector3()).clone().sub(o); x.y = y.y = 0; x.normalize(); y.normalize(); U.turn.value.set(x.x, y.x, 0, 0, 0, 1, x.z, y.z, 0);
  const cams = spots.map(p => { const t = new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), c = new T.CubeCamera(.1, 300, t); world(...p, c.position); return { t, c }; }); const dusk = new T.Color('#3d4448'); let turn = 0, next = 0, start = 0; const blank = U.roomA.value;
  U.atA.value.set(...spots[0]); U.atB.value.set(...spots[1]);
  return { step(now, renderer) { start ||= now; if (turn > 3 || now < next) return; if (turn === 2 && now - start < 5000) return; const { t, c } = cams[turn % 2], off = []; for (const q of scene.children) if (q.visible && skip(q)) { q.visible = false; off.push(q); } const was = [U.ready.value, U.roomA.value, U.roomB.value], sky = scene.background; scene.background = dusk; // 開口外沒畫出來的地方當成暗處，不要把天空映在站內的牆上
     U.ready.value = 0; U.roomA.value = U.roomB.value = blank; try { c.updateMatrixWorld(true); c.update(renderer, scene); } finally { [U.ready.value, U.roomA.value, U.roomB.value] = was; scene.background = sky; for (const q of off) q.visible = true; } U[turn % 2 ? 'roomB' : 'roomA'].value = t.texture; if (turn % 2) U.ready.value = 1; turn++; next = now + 120; }, dispose() { for (const q of cams) q.t.dispose(); } };
}
