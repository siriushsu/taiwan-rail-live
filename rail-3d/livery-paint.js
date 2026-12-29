// 塗裝：車模的部位分成五區各自上色，車身可以再疊一種圖案。這裡只有資料與公式，車庫的 3D（livery.js）、
// 側面小圖和開列車的車外（ride/tra/runtime/modules/outside/wear.mjs）共用，畫出來才會一樣。
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };

export const AREAS = [['body', '車身'], ['second', '圖案色'], ['line', '細線'], ['band', '腰帶'], ['roof', '車頂'], ['face', '車頭']];
export const PATTERNS = ['素色', '上下雙色', '斜切', '漸層', '波浪', '飄帶', '直帶', '窗帶', '窗帶加裙邊', '細線', '三色帶', '披掛', '長弧', '上揚', '折線', '斜條', '圓點'];
// 車款 → 區域 → [部位名…]，第一個部位的原廠色當這一區的代表色。沒列的區域這款車沒有。
const HOOD = { body: ['hdbody', '#ec7838'], band: ['hdwhite', '#f2eedc'] }, HOOD2 = { ...HOOD, roof: ['hdgrey', '#9aa3a7'] };
const GE = { body: ['georange', '#ec7838'], band: ['gecream', '#f2eedc'], roof: ['geroof', '#8e979b'] };
const AFR = { body: ['afred', '#e43a36'], band: ['hdwhite', '#f2eedc'] };
export const PARTS = {
  emu500: { body: ['e5stain', '#bac4c7'], band: ['e5blue', '#2a5cb4'], roof: ['e5roof', '#6e5a4c'], face: ['e5frame', '#76695a'] },
  emu700: { body: ['e7stain', '#c2c8cb'], band: ['e7blue', '#1f4fa8', 'e7orange'], roof: ['e7roof', '#a9b0b3'], face: ['e7white', '#e3e6e4'] },
  emu800: { body: ['e8silver', '#bfc6ca'], band: ['e8yellow', '#f7c600', 'e8blue'], roof: ['e8roof', '#a9afb2'] },
  emu900: { body: ['e9silver', '#c3c9cc'], band: ['e9green', '#8dc63f'], roof: ['e9roof', '#b4bbbe'], face: ['e9black', '#14181b'] },
  emu3000: { body: ['body', '#f1f2ef'], band: ['emu3seam', '#9da3a6', 'accent', 'emu3red'], face: ['emu3mask', '#25292e'] },
  temu1000: { body: ['t1white', '#eef0ec'], band: ['t1orange', '#ef7d22'], roof: ['t1roof', '#c9cdcb'], face: ['t1black', '#15191c'] },
  temu2000: { body: ['t2white', '#f0f1ef'], band: ['t2red', '#d42a35'], roof: ['t2roof', '#c9cdcb'], face: ['t2black', '#15191c'] },
  emu100: { body: ['e10cream', '#e6d48e'], band: ['e10ochre', '#c4842a'], roof: ['e10roof', '#9c9a94'], face: ['e10red', '#f0603a'] },
  emu600: { body: ['e5stain', '#bac4c7'], band: ['e5blue', '#2a5cb4'], roof: ['e5roof', '#6e5a4c'], face: ['e5frame', '#76695a'] },
  emu800r: { body: ['e8silver', '#bfc6ca'], band: ['e8yellow', '#f7c600', 'e8blue'], roof: ['e8roof', '#a9afb2'] },
  emu1200: { body: ['e12white', '#eeeeea'], band: ['e12red', '#b8323f'], roof: ['e12roof', '#aeb0b3'], face: ['e12orange', '#ee6a3c'] },
  haifeng: { body: ['e5tour', '#92ddd2', 'e5pale', 'e5g5', 'e5g4', 'e5g3'], band: ['e5g0', '#cdf0e8', 'e5g1', 'e5g2', 'e5line'], roof: ['e5hood', '#d9dcdc'] },
  shanlan: { body: ['e5tour', '#d4e264', 'e5pale', 'e5g5', 'e5g4', 'e5g3'], band: ['e5g0', '#edf0bc', 'e5g1', 'e5g2', 'e5line'], roof: ['e5hood', '#d9dcdc'] },
  dr2700: { body: ['d27stain', '#c0c6c9', 'd27flute'], band: ['d27bronze', '#7a5e44'], roof: ['d27roof', '#5a463c'] },
  dr1000: { body: ['dstain', '#bcc2c3'], band: ['dorange', '#ee5a22'], roof: ['droof', '#5e6266'], face: ['dyellow', '#f8c000'] },
  dr3100: { body: ['dstain', '#bcc2c3'], band: ['dorange', '#ee5a22'], roof: ['droof', '#5e6266'], face: ['dyellow', '#f8c000'] },
  '700t': { body: ['t7white', '#e9eae4'], band: ['t7orange', '#eb7a26'], roof: ['t7skirt', '#5f6569'], face: ['t7canopy', '#1a2128'] },
  e200: GE, e300: GE, e400: GE, r100: HOOD, r20: HOOD2, r150: HOOD2, blue: { ...HOOD, body: ['hdbody', '#232e48'] },
  r200: { body: ['r2navy', '#173660'], band: ['r2white', '#f2f3f1'] },
  e500: { body: ['e5orange', '#f06a2e'], band: ['e5dark', '#2e3236'], roof: ['e5roof', '#9faab6'] },
  e1000: { body: ['e1silver', '#cdd3d5'], band: ['e1orange', '#ee6a2c', 'e1red'], face: ['e1black', '#15191c'] },
  mingri: { body: ['mblack', '#15181d'], band: ['morange', '#d2441a'], roof: ['geroof', '#8e979b'] },
  ct273: { body: ['stblack', '#101314'], band: ['white', '#f0ecd9'], face: ['stplate', '#c22a26'] },
  ck124: { body: ['stblack', '#101314'], band: ['stline', '#e4b73a'] }, dt668: { body: ['stblack', '#101314'], band: ['stband', '#7e5236'] },
  r180: HOOD2, dhl100: { ...HOOD, roof: ['hdlight', '#c9ced0'] },
  dl25: AFR, dl38: AFR, dl39: AFR, dl45: AFR,
  juguang: { body: ['georange', '#ec7838'], band: ['gecream', '#f2eedc', 'jgwhite'], roof: ['jgroof', '#b4b9bb'] },
  fuxing: { body: ['fxblue', '#1e6ec4'], band: ['fxwhite', '#edf0ee'], roof: ['fxroof', '#b4b9bb'] },
  bluecoach: { body: ['hdbody', '#232e48'], band: ['hdwhite', '#f2eedc'], roof: ['bcroof', '#b8b1a3'] },
  ppcoach: { body: ['e1silver', '#cdd3d5'], band: ['e1orange', '#ee6a2c', 'e1red'], roof: ['e1roof', '#aeb5b8'] },
  mingricoach: { body: ['mblack', '#15181d'], band: ['morange', '#d2441a'], roof: ['fpkac', '#a9b0b3'] },
  alicoach: { body: ['afred', '#e43a36'], band: ['alicream', '#e2dccc'] },
};
const baseId = id => id.replace(/-mid$/, '');
export const partsOf = (id, area) => { const p = PARTS[baseId(id)]?.[area]; return p ? [p[0], ...p.slice(2)] : []; };
export const stockOf = (id, area) => PARTS[baseId(id)]?.[area]?.[1] ?? null;
const BARE = new Set([3, 9, 16]);          // 這幾種圖案沒有分界可以描細線
export const areasOf = d => AREAS.filter(([a]) => a === 'second' ? d.pattern > 0 : a === 'line' ? d.pattern > 0 && !BARE.has(d.pattern) : PARTS[d.model]?.[a]);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 圖案鋪在哪裡用三個數說：h 高度（0～1）、x 沿車長（以車身高為單位，車頭那邊是正的）、k 半車長（同單位）。nose 這一節有沒有車頭；e、f 是 h、x 的柔化寬度，g 往外多長多少（畫分界的細線用） */
function cover(m, h, x, k, nose, e, f, g) {
  const under = (v, at, w) => 1 - step(at - w, at + w, v), band = (v, at, half, w) => step(at - half - w, at - half + w, v) * under(v, at + half, w), s = k - x, slant = x - (h - .5) * .8;
  switch (m) {
    case 1: return under(h, .4 + g, e);
    case 2: return Math.max(1 - under(slant, .46 * k - g, f), band(slant, .3 * k, .05 * k + g, f));
    case 3: return 1 - step(.02, .95, h);
    case 4: return under(h, .34 + .1 * Math.sin(x / k * 9.42478) + g, e);
    case 5: { const y = .2 + .52 * step(-.95, .95, -x / k); return Math.max(band(h, y, .075 + g, e), band(h, y + .15, .022, e)); }
    case 6: return band(h, .36, .05 + g, e);
    case 7: return band(h, .61, .2 + g, e);
    case 8: return Math.max(band(h, .61, .2 + g, e), under(h, .13 + g, e));
    case 9: return Math.max(band(h, .27, .013, e), band(h, .33, .013, e), band(h, .39, .013, e), band(h, .9, .013, e));
    case 10: return band(h, .42, .04, e);
    case 11: return nose ? under(h, .1 + 1.25 * Math.exp(-Math.max(s - .7, 0) / 1.1) + g, e) * under(s, 1.5 * k + g, f) : 0;
    case 12: return under(h, .1 + (nose ? .95 * (1 - clamp(s / (2 * k), 0, 1)) ** 2.4 : 0) + g, e);
    case 13: return band(h, .3 + (nose ? .4 * (1 - step(.5, 3, s)) : 0), .065 + g, e);
    case 14: { const low = band(h, .25, .07 + g, e), t = x - (h - .455) * .9 - .3 * k; return nose ? Math.max(low * under(t, .2 + g, f), band(h, .68, .07 + g, e) * (1 - under(t, -.2 - g, f)), band(t, 0, .2 + g, f) * band(h, .465, .285 + g, e)) : low; }
    case 15: { const t = s + h * .7; return Math.max(band(t, 2.1, .24 + g, f), band(t, 2.75, .15 + g, f), band(t, 3.2, .09 + g, f), band(t, 3.5, .04 + g, f)); }
    case 16: { const c = .1, a = h / c, b = x / c, row = (Math.floor(a) + .5) * c, r = .66 * (1 - row / .8), d = Math.hypot(a - Math.floor(a) - .5, b - Math.floor(b) - .5); return r > 0 ? 1 - step(r - .12, r + .12, d) : 0; }
  }
  return 0;
}
const EDGE = .024;          // 分界細線多寬
const place = (x, z, { half, lo, hi }) => [(z - lo) / (hi - lo), x / (hi - lo), half / (hi - lo)];
/** 圖案在車身這一點蓋多少（0～1）。x 沿車長、z 高度，公尺；half 半車長、lo／hi 車身上下緣 */
export const mask = (mode, x, z, box, e = .012, nose = true) => { const [h, u, k] = place(x, z, box); return cover(mode, h, u, k, nose, e, e * k, 0); };
/** 細線在這一點蓋多少。先塗細線再塗圖案，露出來的就是分界那一圈 */
export const edge = (mode, x, z, box, e = .012, nose = true, wide = EDGE) => { const [h, u, k] = place(x, z, box); return mode === 10 ? step(.22 - e, .22 + e, h) * (1 - step(.3 - e, .3 + e, h)) : BARE.has(mode) ? 0 : cover(mode, h, u, k, nose, e, e * k, wide); };
/** shader 版的同一套公式。k 是負的代表這一節沒有車頭；e、f 要在分支外先算好（livSoft），不然三角形的邊上會讀到亂數、畫出細線 */
export const MASK = `
float livUnder(float v,float at,float e){return 1.-smoothstep(at-e,at+e,v);}
float livBand(float v,float at,float w,float e){return smoothstep(at-w-e,at-w+e,v)*livUnder(v,at+w,e);}
float livSoft(float v){return clamp(fwidth(v),.004,.12);}
float livCover(float m,float h,float x,float kk,float e,float f,float g){
 float k=abs(kk),s=k-x,slant=x-(h-.5)*.8;bool nose=kk>0.;
 if(m<1.5)return livUnder(h,.4+g,e);
 if(m<2.5)return max(1.-livUnder(slant,.46*k-g,f),livBand(slant,.3*k,.05*k+g,f));
 if(m<3.5)return 1.-smoothstep(.02,.95,h);
 if(m<4.5)return livUnder(h,.34+.1*sin(x/k*9.42478)+g,e);
 if(m<5.5){float y=.2+.52*smoothstep(-.95,.95,-x/k);return max(livBand(h,y,.075+g,e),livBand(h,y+.15,.022,e));}
 if(m<6.5)return livBand(h,.36,.05+g,e);
 if(m<7.5)return livBand(h,.61,.2+g,e);
 if(m<8.5)return max(livBand(h,.61,.2+g,e),livUnder(h,.13+g,e));
 if(m<9.5)return max(max(livBand(h,.27,.013,e),livBand(h,.33,.013,e)),max(livBand(h,.39,.013,e),livBand(h,.9,.013,e)));
 if(m<10.5)return livBand(h,.42,.04,e);
 if(m<11.5)return nose?livUnder(h,.1+1.25*exp(-max(s-.7,0.)/1.1)+g,e)*livUnder(s,1.5*k+g,f):0.;
 if(m<12.5)return livUnder(h,.1+(nose?.95*pow(1.-clamp(s/(2.*k),0.,1.),2.4):0.)+g,e);
 if(m<13.5)return livBand(h,.3+(nose?.4*(1.-smoothstep(.5,3.,s)):0.),.065+g,e);
 if(m<14.5){float low=livBand(h,.25,.07+g,e),t=x-(h-.455)*.9-.3*k;return nose?max(max(low*livUnder(t,.2+g,f),livBand(h,.68,.07+g,e)*(1.-livUnder(t,-.2-g,f))),livBand(t,0.,.2+g,f)*livBand(h,.465,.285+g,e)):low;}
 if(m<15.5){float t=s+h*.7;return max(max(livBand(t,2.1,.24+g,f),livBand(t,2.75,.15+g,f)),max(livBand(t,3.2,.09+g,f),livBand(t,3.5,.04+g,f)));}
 vec2 c=vec2(h,x)/.1,d=fract(c)-.5;float r=.66*(1.-(floor(c.x)+.5)*.1/.8),w=max(.12,max(e,f)*8.);return r>0.?1.-smoothstep(r-w,r+w,length(d)):0.;}
vec2 livPick(float m,float h,float x,float k,float e,float f){
 return vec2(livCover(m,h,x,k,e,f,0.),m>9.5&&m<10.5?livBand(h,.26,.04,e):(m>2.5&&m<3.5)||(m>8.5&&m<9.5)||m>15.5?0.:livCover(m,h,x,k,e,f,${EDGE}));}
`;
/** 機務段的車模用：livAt 是車模座標（x 沿車長、z 高度），livBox 是半車長與車身上下緣，livNose 這一節有沒有車頭。圓點沿車長還要扣掉橫向的位置，平的車頭上才是圓的 */
export const GLSL = `varying vec3 livAt;uniform vec3 livB,livC;uniform float livMode,livLine,livNose;uniform vec3 livBox;${MASK}
vec3 livCoat(vec3 p){float t=livBox.z-livBox.y,h=(livAt.z-livBox.y)/t,x=(livAt.x-(livMode>15.5?abs(livAt.y):0.))/t;vec2 k=livPick(livMode,h,x,livBox.x/t*(livNose>.5?1.:-1.),livSoft(h),livSoft(x));return mix(mix(p,livC,k.y*livLine),livB,k.x);}
`;

export const colorAt = (d, id, area) => {
  const c = d.paint?.[area];
  if (area === 'band' && c === 'body') return colorAt(d, id, 'body');
  if (area === 'second') return c || stockOf(d.model, 'band') || '#F2EEDC';
  return c || stockOf(id, area);
};
/** 寫在這個底色上看得清楚的字色 */
export const inkOn = hex => { const [r, g, b] = rgb(hex).map(v => (v / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b > .32 ? '#1A1E21' : '#F7F4EA'; };

/** 車身的字用什麼顏色。x、z 是字的中心，wide 是字寬。字壓到兩種顏色時多一圈反色的邊 */
export function inkFor(d, id, box, x, z, wide, nose = true) {
  const body = colorAt(d, id, 'body') || '#888888', two = colorAt(d, id, 'second'), at = []; if (!d.pattern) return { ink: inkOn(body), rim: null };
  for (let i = -6; i <= 6; i++) for (let j = -.08; j < .09; j += .02) at.push(mask(d.pattern, x + i / 12 * wide, z + j * wide, box, .012, nose));
  const k = at.reduce((a, b) => a + b, 0) / at.length, ink = inkOn(k > .5 ? two : body); return { ink, rim: k > .04 && k < .96 && inkOn(body) !== inkOn(two) ? (ink === '#1A1E21' ? '#F7F4EA' : '#1A1E21') : null };
}

/** 名字與車號寫在 640×128 的貼圖上，太長就整串縮小 */
export function writeName(canvas, text, no, { ink, rim }) {
  const g = canvas.getContext('2d'), FONT = '-apple-system,"PingFang TC","Noto Sans TC",sans-serif'; g.clearRect(0, 0, 640, 128); g.fillStyle = ink; g.strokeStyle = rim || ink; g.lineWidth = 12; g.lineJoin = 'round'; g.textBaseline = 'middle'; const put = (t, x, y) => { if (rim) g.strokeText(t, x, y); g.fillText(t, x, y); };
  g.font = `900 78px ${FONT}`; const a = g.measureText(text).width; g.font = `700 50px ${FONT}`; const b = no ? g.measureText(no).width : 0, gap = text && no ? 26 : 0, k = Math.min(1, 620 / (a + b + gap)), x = (640 - (a + b + gap) * k) / 2;
  g.save(); g.translate(x, 64); g.scale(k, k); g.font = `900 78px ${FONT}`; put(text, 0, 2); g.font = `700 50px ${FONT}`; if (no) put(no, a + gap, 12); g.restore();
}

// ── 側面小圖 ──
/** 一小塊車身：底色疊細線和圖案，圖很小所以細線畫粗一點。給圖案按鈕和側面小圖用 */
export function swatch(mode, a, b, w, h, line = null, nose = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), A = rgb(a), B = rgb(b), C = line && rgb(line), box = { half: w / h * 1.3, lo: 0, hi: 2.6 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = [((x + .5) / w * 2 - 1) * box.half, (1 - (y + .5) / h) * 2.6, box, .03, nose], k = mode ? mask(mode, ...at) : 0, l = mode && C ? edge(mode, ...at, .06) : 0, i = (y * w + x) * 4;
    for (let j = 0; j < 3; j++) { const v = C ? A[j] + (C[j] - A[j]) * l : A[j]; im.data[i + j] = v + (B[j] - v) * k; } im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
/** 整列的側面圖：cars 是 [{id, kind:'loco'|'head'|'tail'|'coach'}…]，一列排不下就換行；wide 整張的寬、most 一輛最寬幾點 */
export function drawTrain(canvas, d, cars, wide = canvas.clientWidth || 316, most = 56) {
  const dpr = Math.min(3, devicePixelRatio || 1), W = wide, gap = 3, per = Math.min(cars.length, cars.length > 9 ? 7 : cars.length), cw = Math.min(most, (W - gap * (per - 1)) / per), ch = Math.max(15, cw * .36), rowsN = Math.ceil(cars.length / per), RH = ch + 12;
  canvas.width = W * dpr; canvas.height = rowsN * RH * dpr; canvas.style.height = rowsN * RH + 'px';
  const g = canvas.getContext('2d'); g.scale(dpr, dpr);
  cars.forEach((car, i) => {
    const row = Math.floor(i / per), x = (i % per) * (cw + gap), y = row * RH + 3, body = colorAt(d, car.id, 'body'), band = colorAt(d, car.id, 'band'), roof = colorAt(d, car.id, 'roof') ?? '#8e979b', face = colorAt(d, car.id, 'face');
    const nose = car.kind === 'head' || car.kind === 'loco' ? -1 : car.kind === 'tail' ? 1 : 0, r = car.kind === 'loco' ? 2 : 5;
    g.save(); g.beginPath(); g.roundRect(x, y, cw, ch, nose < 0 ? [r, 1.5, 1.5, 2] : nose > 0 ? [1.5, r, 2, 1.5] : 1.5); g.clip();
    g.save(); if (nose < 0) { g.translate(x + cw, y); g.scale(-1, 1); } else g.translate(x, y);
    g.drawImage(swatch(d.pattern || 0, body, colorAt(d, car.id, 'second'), Math.round(cw * 2), Math.round(ch * 2), colorAt(d, car.id, 'line'), !!nose), 0, 0, cw, ch); g.restore();
    g.fillStyle = roof; g.fillRect(x, y, cw, ch * .13);
    if (d.paint?.band !== 'body') { g.fillStyle = band; g.fillRect(x, y + ch * .66, cw, ch * .13); }
    g.fillStyle = '#22333C'; const n = car.kind === 'loco' ? 2 : 5, p = cw / (n + 1); for (let k = 0; k < n; k++) g.fillRect(x + p * (k + .62), y + ch * .26, p * .76, ch * .28);
    if (nose && face && car.kind !== 'loco') { g.fillStyle = face; g.fillRect(nose < 0 ? x : x + cw - ch * .2, y + ch * .16, ch * .2, ch * .5); }
    g.restore(); g.fillStyle = '#2F363A'; for (const k of [.2, .8]) for (const o of [-2.6, 2.6]) { g.beginPath(); g.arc(x + cw * k + o, y + ch + 2.6, 2, 0, 7); g.fill(); }
  });
}
