// 車窗上的雨水。每顆水珠都在玻璃平面上落下、合併、變重後流動，被雨刷刮走。
// 折射直接取窗外畫面，所以白天看得到倒立的天空，晚上看得到燈光。
(() => {
  "use strict";
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const hyp = (a, b) => Math.sqrt(a * a + b * b);
  const S = { on: true, error: null, ms: 0, drops: 0, segs: 0, steps: 0 };
  // 水珠數量與圖的大小跟著車窗畫質走。觸控裝置螢幕小，最多用到標準；單獨開車窗頁沒有分級。
  const level = window.rideQuality?.loaded || "fine", tier = level === "light" ? level :
    level === "fine" && !matchMedia("(pointer: coarse)").matches ? level : "standard";
  const SIZE = {
    fine: { front: [8000, 2600], side: [3200, 1500], cell: .012, room: 512, beads: 760, ground: 1 },
    standard: { front: [3000, 900], side: [1500, 700], cell: .018, room: 256, beads: 420, ground: 1 },
    light: { front: [1400, 450], side: [700, 350], cell: .024, room: 128, beads: 300, ground: 0 }
  }[tier];
  let T = null;

  // ───────────────────────── 玻璃上的水 ─────────────────────────
  // 座標是玻璃平面上的公尺。u 向右（側窗為往車尾），v 向上。半徑是看得到的水珠大小。
  class Water {
    constructor(w, h, cap, segCap, { wrap = false, cell = .012, wetCell = .012, mask = null } = {}) {
      Object.assign(this, { w, h, cap, segCap, wrap, cell, mask });
      const f = () => new Float32Array(cap);
      this.x = f(); this.y = f(); this.r = f(); this.vx = f(); this.vy = f();
      this.st = f(); this.th = f(); this.age = f(); this.seed = f(); this.lay = f(); this.gate = f();
      this.move = new Uint8Array(cap); this.live = new Uint8Array(cap);
      this.nc = Math.ceil(w / cell); this.nr = Math.ceil(h / cell) + 1;
      this.head = new Int32Array(this.nc * this.nr).fill(-1);
      this.next = new Int32Array(cap).fill(-1); this.prev = new Int32Array(cap).fill(-1); this.at = new Int32Array(cap).fill(-1);
      this.free = new Int32Array(cap); this.nf = cap; for (let i = 0; i < cap; i++) this.free[i] = cap - 1 - i;
      this.n = 0; this.top = 0;
      const g = () => new Float32Array(segCap);
      this.sx = g(); this.sy = g(); this.sl = g(); this.sa = g(); this.sr = g(); this.sage = g().fill(9); this.slife = g().fill(1);
      this.sk = 0;
      this.mw = Math.ceil(w / wetCell); this.mh = Math.ceil(h / wetCell); this.wetCell = wetCell;
      this.wet = new Float32Array(this.mw * this.mh); this.film0 = new Float32Array(this.mw * this.mh);
      this.film1 = new Float32Array(this.mw * this.mh);
      this.pix = new Uint8Array(this.mw * this.mh * 4); this.pix4 = new Uint32Array(this.pix.buffer);
      this.owe = 0; this.turn = 0; this.seedN = 90917;
      this.rmax = .012;
    }
    rnd() { return ((this.seedN = Math.imul(this.seedN, 1664525) + 1013904223 >>> 0) / 4294967296); }
    key(x, y) {
      let a = Math.floor(x / this.cell), b = Math.floor(y / this.cell);
      if (this.wrap) a = ((a % this.nc) + this.nc) % this.nc; else a = a < 0 ? 0 : a >= this.nc ? this.nc - 1 : a;
      b = b < 0 ? 0 : b >= this.nr ? this.nr - 1 : b;
      return b * this.nc + a;
    }
    link(i) {
      const k = this.key(this.x[i], this.y[i]), h = this.head[k]; this.at[i] = k; this.next[i] = h; this.prev[i] = -1;
      if (h >= 0) this.prev[h] = i; this.head[k] = i;
    }
    unlink(i) {
      const n = this.next[i], p = this.prev[i]; if (p >= 0) this.next[p] = n; else this.head[this.at[i]] = n; if (n >= 0) this.prev[n] = p;
    }
    relink(i) { if (this.key(this.x[i], this.y[i]) !== this.at[i]) { this.unlink(i); this.link(i); } }
    kill(i) { if (!this.live[i]) return; this.unlink(i); this.live[i] = 0; this.move[i] = 0; this.free[this.nf++] = i; this.n--; }
    inside(x, y) {
      if (y < 0 || y >= this.h) return false;
      if (!this.wrap && (x < 0 || x >= this.w)) return false;
      return !this.mask || !!this.mask.at(x, y);
    }
    add(x, y, r, st = 1, th = 0, age = 0) {
      if (this.wrap) x = ((x % this.w) + this.w) % this.w;
      if (!this.inside(x, y)) return -1;
      // 滿了就先讓最小的靜止水珠消失，不然大水珠會進不來。
      if (!this.nf) {
        let k = -1;
        for (let t = 0; t < 8; t++) {
          const j = Math.floor(this.rnd() * this.cap); if (this.live[j] && !this.move[j] && (k < 0 || this.r[j] < this.r[k])) k = j;
        } if (k < 0 || this.r[k] >= r) return -1;
        this.kill(k);
      }
      const i = this.free[--this.nf];
      this.live[i] = 1; this.move[i] = 0; this.n++; if (i >= this.top) this.top = i + 1;
      this.x[i] = x; this.y[i] = y; this.r[i] = r; this.vx[i] = this.vy[i] = 0; this.st[i] = st; this.th[i] = th;
      this.age[i] = age; this.seed[i] = this.rnd(); this.lay[i] = 0; this.gate[i] = this.rnd() * 9;
      this.link(i); return i;
    }
    seg(x0, y0, x1, y1, r, life) {
      const i = this.sk; this.sk = (this.sk + 1) % this.segCap;
      const dx = x1 - x0, dy = y1 - y0;
      this.sx[i] = (x0 + x1) * .5; this.sy[i] = (y0 + y1) * .5; this.sl[i] = hyp(dx, dy); this.sa[i] = Math.atan2(dy, dx); this.sr[i] = r;
      this.sage[i] = 0; this.slife[i] = life;
    }
    // 碰到鄰近的水珠就併成一顆。流動中的把靜止的吃進來。
    join(i, reach = .82) {
      let hit = 0; const { x, y, r, w } = this;
      const R = r[i] * Math.sqrt(this.st[i]) + this.rmax, c = this.cell, a0 = Math.floor((x[i] - R) / c), a1 = Math.floor((x[i] + R) / c),
        b0 = Math.max(0, Math.floor((y[i] - R) / c)), b1 = Math.min(this.nr - 1, Math.floor((y[i] + R) / c));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const aa = this.wrap ? ((a % this.nc) + this.nc) % this.nc : a; if (aa < 0 || aa >= this.nc) continue;
        for (let j = this.head[b * this.nc + aa], nx; j >= 0; j = nx) {
          nx = this.next[j]; if (j === i) continue;
          let dx = x[j] - x[i]; if (this.wrap) { if (dx > w / 2) dx -= w; else if (dx < -w / 2) dx += w; }
          const dy = y[j] - y[i], d = hyp(dx, dy), lim = (r[i] + r[j]) * reach; if (d > lim) continue;
          const vi = r[i] ** 3, vj = r[j] ** 3, v = vi + vj, k = vj / v, big = vj > vi && !this.move[i];
          if (this.move[i] && !this.move[j]) { r[i] = Math.cbrt(v); this.kill(j); hit++; continue; }
          if (this.move[j] && !this.move[i]) { r[j] = Math.cbrt(v); this.kill(i); return 9; }
          // 兩顆都停著：重心移到中間，沿連線方向拉長，形狀沿用較大的那顆。
          const m = Math.min(vi, vj) / Math.max(vi, vj), th = Math.atan2(dy, dx) - Math.PI / 2;
          x[i] += dx * k; y[i] += dy * k; if (this.wrap) x[i] = ((x[i] % w) + w) % w;
          if (big) { this.seed[i] = this.seed[j]; this.st[i] = this.st[j]; this.th[i] = this.th[j]; this.age[i] = this.age[j]; }
          const pull = .55 * Math.sqrt(m) + .1; this.st[i] = mix(this.st[i], 1 + pull, clamp(m * 1.6 + .08));
          this.th[i] = m > .12 ? th : this.th[i];
          r[i] = Math.cbrt(v); this.kill(j); this.relink(i); hit++;
        }
      }
      return hit;
    }
    // e：{rate 每秒每平方公尺落下的水珠, big 大滴比例, g 重力, air(x,y,out) 風, limit 開始流動的半徑, scale 大小, evap}
    step(dt, e) {
      const { x, y, r, vx, vy, st, th, age, live, move, gate, lay } = this;
      S.steps++;
      // 落下
      this.owe += e.rate * this.w * this.h * dt; let n = Math.min(400, Math.floor(this.owe)); this.owe -= Math.floor(this.owe);
      while (n-- > 0) {
        const a = this.rnd(), b = this.rnd(); let q;
        if (a < e.big * .22) q = mix(3.1, 5.0, b * b); else if (a < .22 + e.big * .32) q = mix(1.75, 3.1, b); else q = mix(.85, 1.75, b);
        const px = this.rnd() * this.w, py = this.rnd() * this.h,
          i = this.add(px, py, q * .001 * e.scale, 1 + .3 * this.rnd() * this.rnd(), this.rnd() * 6.28);
        if (i < 0) continue;
        const f = e.air(px, py), s = hyp(f[0], f[1]);
        if (s > .25) { st[i] = 1 + Math.min(1.1, s * .32) * (.4 + .6 * this.rnd()); th[i] = Math.atan2(f[1], f[0]) - Math.PI / 2; }
        this.join(i);
      }
      // 流動
      const lim = e.limit, L2 = lim * lim, bottom = .004, turn = this.turn = (this.turn + 1) % 3;
      for (let i = 0; i < this.top; i++) {
        if (!live[i]) continue;
        age[i] += dt; if (!move[i] && i % 3 !== turn) continue;   // 停著的水珠分三批看
        const f = e.air(x[i], y[i]), fx = f[0], fy = f[1] - e.g, F = hyp(fx, fy) + 1e-6, R2 = r[i] * r[i] * F / L2;
        if (!move[i]) {
          if (R2 > 1 + .5 * this.seed[i] && age[i] > .06) { move[i] = 1; gate[i] = this.rnd() * 2; lay[i] = 0; }
          else { if (r[i] < e.evapR) { r[i] -= e.evap * dt * 3; if (r[i] < .0004) this.kill(i); } continue; }
        }
        // 走走停停：每顆各有節奏，水越多越順。
        gate[i] -= dt; if (gate[i] < 0) { gate[i] = (.08 + .5 * this.rnd()) / (1 + .6 * R2); lay[i] = this.rnd(); }
        const go = R2 > 2.6 ? 1 : lay[i] < .22 ? .06 : .45 + .75 * lay[i];
        const sp = Math.min(e.vmax, e.v0 * (R2 - .55) * Math.sqrt(F)) * go,
          wob = Math.sin(y[i] * 210 + this.seed[i] * 60) * .16 + Math.sin(x[i] * 170 + this.seed[i] * 90) * .14 + (lay[i] - .5) * .34;
        if (sp <= 0) { move[i] = 0; vx[i] = vy[i] = 0; st[i] = Math.min(st[i], 1.35); continue; }
        const ux = fx / F, uy = fy / F, tx = (ux - uy * wob) * sp, ty = (uy + ux * wob) * sp, k = 1 - Math.exp(-dt * 16);
        vx[i] += (tx - vx[i]) * k; vy[i] += (ty - vy[i]) * k;
        const v = hyp(vx[i], vy[i]), steps = Math.min(5, 1 + Math.floor(v * dt / .006)), h = dt / steps;
        const x0 = x[i], y0 = y[i]; let dead = 0;
        for (let q = 0; q < steps; q++) {
          x[i] += vx[i] * h; y[i] += vy[i] * h;
          if (this.wrap) x[i] = ((x[i] % this.w) + this.w) % this.w;
          if (!this.inside(x[i], y[i]) || y[i] < bottom) { dead = 1; break; }
          this.relink(i); this.join(i, .9);
        }
        if (dead) { this.kill(i); continue; }
        const d = v * dt; th[i] = Math.atan2(vy[i], vx[i]) - Math.PI / 2;
        st[i] += (1.18 + Math.min(1.25, v * 1.5) - st[i]) * (1 - Math.exp(-dt * 9));
        // 水痕：先是一條薄水，再縮成一串小珠。
        if (d > 0 && Math.abs(x[i] - x0) < .2) {
          this.seg(x0, y0, x[i], y[i], r[i] * (.5 + .12 * Math.sin(age[i] * 23)), e.trail * (.7 + .6 * this.seed[i]));
          const chance = d / (r[i] * 3.4) * e.beads;
          if (this.rnd() < chance) {
            const q = r[i] * mix(.18, .42, this.rnd()), off = (this.rnd() - .5) * r[i] * .5, back = r[i] * st[i] * 1.05,
              i2 = this.add(x[i] - ux * back - uy * off, y[i] - uy * back + ux * off, q, 1 + this.rnd() * .5, th[i]);
            if (i2 >= 0) { r[i] = Math.cbrt(Math.max(1e-12, r[i] ** 3 - q ** 3)); age[i2] = 1; }
          }
          r[i] -= r[i] * d * e.shed;
        }
        if (r[i] < lim * .3) { move[i] = 0; vx[i] = vy[i] = 0; }
      }
      while (this.top && !live[this.top - 1]) this.top--;
      for (let i = 0; i < this.segCap; i++) if (this.sage[i] < 9) this.sage[i] += dt;
      const W = this.wet, a = this.film0, b = this.film1, up = 1 - Math.exp(-dt * e.veil), fade = Math.exp(-dt * e.filmFade);
      for (let i = 0; i < W.length; i++) { W[i] += (e.wetMax - W[i]) * up; a[i] *= fade; b[i] *= fade; }
    }
    // 刷條從 (c0,d0) 掃到 (c1,d1)：c 是刷條中心，d 是刷條方向，half 是半長。掃到的水收進刷條前緣。
    wipe(c0, d0, c1, d1, half, which, take) {
      const { x, y, r } = this, pad = .003, cx = (c0[0] + c1[0]) / 2, cy = (c0[1] + c1[1]) / 2,
        R = half + hyp(c1[0] - c0[0], c1[1] - c0[1]) / 2 + .02, R2 = R * R;
      const test = (px, py) => {
        const ax = px - c0[0], ay = py - c0[1], bx = px - c1[0], by = py - c1[1], s0 = d0[0] * ay - d0[1] * ax,
          s1 = d1[0] * by - d1[1] * bx;
        if (s0 * s1 > 0 && Math.abs(s1) > pad && Math.abs(s0) > pad) return -9;
        const k = Math.abs(s0) / (Math.abs(s0) + Math.abs(s1) + 1e-9), al = mix(d0[0] * ax + d0[1] * ay, d1[0] * bx + d1[1] * by, k);
        return Math.abs(al) <= half ? al : -9;
      };
      for (let i = 0; i < this.top; i++) if (this.live[i]) {
        const dx = x[i] - cx, dy = y[i] - cy; if (dx * dx + dy * dy > R2) continue;
        const a = test(x[i], y[i]); if (a > -8) { take(a, r[i] ** 3); this.kill(i); }
      }
      for (let i = 0; i < this.segCap; i++) if (this.sage[i] < this.slife[i]) {
        const dx = this.sx[i] - cx, dy = this.sy[i] - cy; if (dx * dx + dy * dy < R2 && test(this.sx[i], this.sy[i]) > -8) this.sage[i] = 9;
      }
      const q = this.wetCell, a0 = Math.max(0, Math.floor((cx - R) / q)), a1 = Math.min(this.mw - 1, Math.ceil((cx + R) / q)),
        b0 = Math.max(0, Math.floor((cy - R) / q)), b1 = Math.min(this.mh - 1, Math.ceil((cy + R) / q)),
        film = which ? this.film1 : this.film0;
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (test((a + .5) * q, (b + .5) * q) > -8) {
        const k = b * this.mw + a; this.wet[k] = 0; film[k] = 1;
      }
    }
    clear() {
      for (let i = 0; i < this.top; i++) if (this.live[i]) this.kill(i); this.sage.fill(9); this.wet.fill(0); this.film0.fill(0);
      this.film1.fill(0);
    }
  }

  // ───────────────────────── 繪製 ─────────────────────────
  const common = `
    uniform sampler2D soft; uniform vec2 softSize, screen; uniform float glow, dim;
    float h1(vec2 q){vec3 r=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
    vec3 seen(vec2 uv,float lod){return textureLod(soft,clamp(uv,vec2(.002),vec2(.998)),lod).rgb;}
    // 晚上的燈在水珠裡是一個個小亮點，不能跟背景一起糊掉。
    vec3 spark(vec2 uv,float lod){return glow*2.6*max(vec3(0.),seen(uv,max(0.,lod-2.6))-.34);}
  `;
  const dropVS = `
    attribute vec4 iA, iB; uniform vec2 screen, sheet; uniform float least, flat1; uniform vec4 rods[4]; uniform vec3 eye;
    varying float hid; varying vec2 q; varying vec4 look; varying vec2 mid; varying vec3 ax; varying float px;
    void main(){
      float r=iA.z, st=iA.w, th=iB.x; look=vec4(iB.y,iB.z,iB.w,1.);
      vec4 cc=flat1>.5?vec4(iA.xy/sheet*2.-1.,0.,1.):projectionMatrix*(modelViewMatrix*vec4(iA.xy,0.,1.));
      if(r<=0.||cc.w<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
      float ppm=flat1>.5?screen.y/sheet.y:projectionMatrix[1][1]*screen.y*.5/cc.w; px=r*ppm;
      float grow=max(1.,least/max(px,1e-4)); look.w=1./(grow*grow); r*=grow; px*=grow;
      float a=cos(th), b=sin(th); q=position.xy*1.3;
      vec2 e=q*vec2(r/sqrt(st),r*sqrt(st)); vec2 p=iA.xy+vec2(a*e.x-b*e.y,b*e.x+a*e.y);
      gl_Position=flat1>.5?vec4(p/sheet*2.-1.,0.,1.):projectionMatrix*(modelViewMatrix*vec4(p,0.,1.));
      mid=cc.xy/cc.w*.5+.5; ax=vec3(a,b,st);
      // 刷臂離玻璃幾公分，從眼睛看過去會落在這顆水珠後面嗎？
      hid=0.;
      if(flat1<.5){
        vec2 b2=iA.xy+(iA.xy-eye.xy)*(.030/max(eye.z,.2));
        for(int k=0;k<4;k++){
          vec2 o=rods[k].xy,d=rods[k].zw-o; float t=clamp(dot(b2-o,d)/max(dot(d,d),1e-6),0.,1.);
          hid=max(hid,smoothstep(.013,.006,length(b2-o-d*t)));
        }
      }
    }`;
  // 輪廓不是正圓：越大越歪，流動中的前端圓、尾端收窄。g 是折射方向，靠邊的斜率最大。
  const shape = `
    varying float hid; varying vec2 q; varying vec4 look; varying vec2 mid; varying vec3 ax; varying float px;
    float bead(out vec2 g,out vec2 s,out float r){
      float seed=look.x, kind=look.z, th=atan(q.y,q.x), big=smoothstep(2.2,6.,px);
      float w=1.+big*(.10*sin(2.*th+seed*41.)+.075*sin(3.*th+seed*87.)+.04*sin(5.*th+seed*23.));
      float tail=kind>.5&&kind<1.5?1.-.34*smoothstep(-.1,-1.1,q.y):1.;
      s=vec2(q.x/(w*tail),q.y/w); r=length(s); float aa=max(fwidth(r),.02);
      float bend=.34*r+.66*r*r*r; vec2 n=r>1e-3?s/r*bend:vec2(0.);
      g=vec2(ax.x*n.x-ax.y*n.y,ax.y*n.x+ax.x*n.y);
      return 1.-smoothstep(1.-aa,1.+aa*.35,r);
    }
  `;
  const dropFS = common + shape + `
    void main(){
      vec2 g,s; float r, cover=bead(g,s,r), kind=look.z; if(cover<.004)discard;
      // 平凸水珠看到的是上下左右顛倒的廣角窗外。
      float lod=clamp(log2(softSize.y*.55/max(px,1.)),0.,6.), up=g.y;
      vec2 to=mid-g*vec2(.40*screen.y/screen.x,.46); vec3 col=seen(to,lod)+spark(to,lod);
      col*=1.+.10*(1.-r);
      float rim=smoothstep(.62,1.,r); col*=1.-rim*(.50+.30*up)*mix(.55,1.,smoothstep(1.4,3.6,px));
      vec3 sky=seen(vec2(mid.x,.93),6.);
      col+=sky*(.16*smoothstep(.25,.85,-up)*(1.-rim)+.42*smoothstep(.30,.0,length(s-vec2(-.30,.42)))*smoothstep(2.6,6.,px));
      float a=cover*look.w*look.y*(kind>.1&&kind<.4?1.-.92*hid:1.);
      col*=1.-.80*hid*(1.-.35*smoothstep(.3,.9,-up));
      if(kind>1.5){col=mix(seen(mid-g*vec2(.05,.05),2.5),col,.35)*(1.-.18*rim);a*=.62;}
      gl_FragColor=vec4(col*dim,a);
      #include <colorspace_fragment>
    }`;
  // 側窗用：紅綠記折射方向，藍記明暗，透明度記覆蓋。
  const mapFS = shape + `
    void main(){
      vec2 g,s; float r, cover=bead(g,s,r); if(cover<.004)discard;
      float rim=smoothstep(.62,1.,r),
        lit=.62*(1.+.10*(1.-r))*(1.-rim*(.50+.30*g.y))+.16*smoothstep(.30,0.,length(s-vec2(-.30,.42)))*smoothstep(2.6,6.,px);
      float a=cover*look.w*look.y; if(look.z>1.5){g*=.42;lit=.60*(1.-.20*rim*step(0.,g.y))+.10*smoothstep(.05,.34,-g.y);a*=.74;}
      gl_FragColor=vec4(g*.5+.5,lit,a);
    }`;
  const filmVS = `varying vec2 p; varying vec4 clip, axes; varying vec3 inside;
    vec2 scr(vec3 v){vec4 c=projectionMatrix*(modelViewMatrix*vec4(v,1.));return c.xy/max(c.w,.02);}
    uniform vec3 uDir, vDir; uniform vec2 screen;
    void main(){p=uv;inside=(modelMatrix*vec4(position,1.)).xyz;clip=projectionMatrix*(modelViewMatrix*vec4(position,1.));
      vec2 k=vec2(screen.x/screen.y,1.), o=scr(position);
      axes=vec4(normalize((scr(position+uDir*.01)-o)*k+1e-6),normalize((scr(position+vDir*.01)-o)*k+1e-6));
      gl_Position=clip;}`;
  const filmFS = common + `
    varying vec2 p; varying vec4 clip, axes; uniform sampler2D wetMap; uniform vec2 size; uniform vec4 sheetK;
    float vn(vec2 x){
      vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);
    }
    #ifdef SIDE
    uniform sampler2D beads; uniform float shift, roomK; uniform samplerCube room; uniform vec3 roomAt, roomLo, roomHi; varying vec3 inside;
    // 車內倒影：把車廂當成長方盒子，算出反射後打到哪面牆，再去查環景。
    vec3 mirrored(){
      vec3 d=normalize(inside-cameraPosition), R=vec3(-d.x,d.yz); R=mix(R,vec3(1e-4),vec3(lessThan(abs(R),vec3(1e-4))));
      vec3 t=max((roomHi-inside)/R,(roomLo-inside)/R);
      float F=.17+.60*pow(1.-abs(d.x),4.); return textureLod(room,inside+R*min(t.x,min(t.y,t.z))-roomAt,1.).rgb*F*roomK;
    }
    #else
    uniform vec4 arm0, arm1;
    float line1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(vec2(i,3.7)),h1(vec2(i+1.,3.7)),f);}
    // 刷條經過後的薄水：沿刮的方向有細紋，隔半秒破成斑塊消失。
    vec2 fan(vec4 arm,vec2 at,float f,out float k){
      vec2 d=at-arm.xy; float r; vec2 dir;
      if(arm.w>.5){float c=clamp(d.x/arm.z,-1.,1.);r=d.y-arm.z*sqrt(1.-c*c);dir=vec2(0.,1.);}
      else{r=length(d);dir=d/max(r,1e-3);}
      float tear=vn(at*95.)*.6+vn(at*37.)*.4;
      k=smoothstep(tear*.62,tear*.62+.34,f);
      float s=line1(r*310.)*.55+line1(r*118.)*.45-.5, wave=line1(r*47.)-.5;
      return dir*(s*1.1+wave*.6)*k;
    }
    #endif
    void main(){
      vec2 uv=clip.xy/clip.w*.5+.5, at=p;
      #ifdef SIDE
      at.x+=shift;
      #endif
      vec4 m=texture2D(wetMap,at/size); float wet=m.r, film=0., streak=0.; vec2 off=vec2(0.);
      #ifndef SIDE
      float ka,kb; off=fan(arm0,at,m.g,ka)+fan(arm1,at,m.b,kb); film=max(ka,kb); streak=off.x+off.y;
      #endif
      float patchy=vn(at*vec2(26.,17.))*.5+vn(at*vec2(71.,49.))*.5;
      float haze=wet*(.62+.55*patchy);
      // 大雨時水成片流過：x 強度、y 時間、zw 流向。
      vec2 along=normalize(sheetK.zw+1e-4), cross1=vec2(-along.y,along.x), f0=vec2(dot(at,cross1)*31.,dot(at,along)*7.5-sheetK.y*4.4);
      float k0=vn(f0+vn(f0*.6)*1.3), k1=vn(f0*vec2(2.1,1.7)+vec2(5.,-sheetK.y*2.6));
      vec2 pour=(cross1*(k0-.5)+along*(k1-.5)*.6)*sheetK.x*wet; float ridge=smoothstep(.55,.80,k0*.65+k1*.35)*sheetK.x*wet;
      vec3 col=seen(uv+off*.0024+pour*.019,.2+2.6*wet+.7*sheetK.x*wet); float a=clamp(haze*.36+film*.34+sheetK.x*wet*.50,0.,.95);
      col*=1.+.16*ridge-.10*sheetK.x*wet*smoothstep(.45,.2,k0);
      col*=1.+film*(streak*.62+.05);
      // 太小而沒有逐顆模擬的水霧珠，位置固定在玻璃上。
      float cell=.0062; vec2 g=at/cell, id=floor(g), l=fract(g)-.5; float key=h1(id+17.3), k2=h1(id+91.7);
      vec2 c=(vec2(h1(id+5.1),h1(id+44.9))-.5)*.62; float fw=max(fwidth(g.x),fwidth(g.y)), rad=mix(.11,.27,k2*k2);
      float show=smoothstep(key*.95,key*.95+.08,wet)*step(key,.8)*(1.-smoothstep(.45,.95,fw)), dd=length(l-c),
        dot0=(1.-smoothstep(rad-fw*.6,rad+fw*.6,dd))*show*min(1.,rad*rad*9./(fw*fw+1e-4));
      vec3 lens=seen(uv+vec2(0.,(l.y-c.y)/rad*-.30-.02),4.5)*(1.-.32*smoothstep(-.2,1.,(l.y-c.y)/rad));
      col=mix(col,lens,dot0*.8); a=max(a,dot0*.86);
      #ifdef SIDE
      vec4 b=texture2D(beads,at/size);
      if(b.a>.01){
        vec2 n=(b.rg/b.a)*2.-1.; vec2 e=(axes.xy*n.x+axes.zw*n.y)*vec2(screen.y/screen.x,1.);
        vec3 d=(seen(uv-e*.44,4.6)+spark(uv-e*.44,4.6))*(b.b/b.a)/.62; float k=smoothstep(.04,.62,b.a);
        d+=seen(vec2(uv.x,.94),6.)*.34*smoothstep(.12,.8,-n.y);
        col=mix(col,d,k); a=max(a,k*.97);
      }
      #endif
      gl_FragColor=vec4(col*dim,a);
      #include <colorspace_fragment>
      #ifdef SIDE
      vec3 r=roomK>.001?linearToOutputTexel(vec4(mirrored(),1.)).rgb:vec3(0.); float k=clamp(max(r.r,max(r.g,r.b)),0.,1.);
      gl_FragColor=vec4(gl_FragColor.rgb*a*(1.-k)+r,1.-(1.-a)*(1.-k));
      #endif
    }`;

  // ───────────────────────── 窗外 ─────────────────────────
  // 雨天的天空：雲連成一片，壓低明暗差，不露藍天。
  const keep = m => { m.__glass = 1; };
  const SKY = "float dens=smoothstep(.444-rain*.232,.684-rain*.098,f);", SKY2 = "vec3 billow=mix(base,highlight,";
  const pallK = { value: 0 };
  function overcast(m) {
    if (m.__glass || !m.fragmentShader?.includes(SKY) || !m.fragmentShader.includes(SKY2)) return; keep(m); m.uniforms.pallK = pallK;
    m.fragmentShader = "uniform float pallK;\n" + m.fragmentShader.replace(
      SKY, SKY + "float pall=smoothstep(.12,.62,rain)*pallK; dens=mix(dens,.74+.26*smoothstep(.2,.75,f),pall);"
    )
        .replace("billow+=tw3c*tw3s.z*(", "billow+=mix(tw3c,vec3(dot(tw3c,vec3(.3333)))*vec3(.90,.97,1.12),.6*pall)*tw3s.z*mix(1.,mix(.78,.34,smoothstep(0.,.4,y)),pall)*(")
        .replace(
        SKY2,
        "vec3 slate=mix(base,highlight,.47+.10*smoothstep(0.,.5,y)); base=mix(base,slate*.80,.80*pall); highlight=mix(highlight,slate*1.17,.80*pall);" + SKY2
      );
    m.needsUpdate = true;
  }
  // 濕地面：由深度還原每個像素的位置和朝向。朝上的面變深，越往遠處看越像鏡子。
  const WET = {}, MARK = "color+=vec3(.006,.009,.013);", SCENE = "vec3 color=scene53.rgb*occlusion(uv,scene53.a);";
  const wetHead = `
    uniform sampler2D wetSoft; uniform mat4 wetWorld, wetProj, wetInv; uniform vec3 wetUp; uniform vec4 wetK, wetHaze;
    float wetN(vec2 x){
      vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    vec3 wetAt(vec2 a,float z){vec4 f=wetInv*vec4(a*2.-1.,1.,1.);return f.xyz*(z/-f.z);}
    vec3 wetGround(vec3 color,vec2 at,vec3 raw){
      float z=eyeZ(at); if(!(z<900.))return color; vec2 tx=1./vec2(textureSize(picture,0)), sx=vec2(tx.x,0.), sy=vec2(0.,tx.y);
      vec3 P=wetAt(at,z), V=normalize(P);
      // 物件邊緣的深度會跳，兩側各看一次，取比較連續的那一側。
      float zl=eyeZ(at-sx), zr=eyeZ(at+sx), zd=eyeZ(at-sy), zu=eyeZ(at+sy);
      vec3 X=cross(abs(zr-z)<abs(z-zl)?wetAt(at+sx,zr)-P:P-wetAt(at-sx,zl),abs(zu-z)<abs(z-zd)?wetAt(at+sy,zu)-P:P-wetAt(at-sy,zd));
      float big=length(X);
      if(!(big>1e-12))return color; vec3 N=X/big;
      float level=smoothstep(.82,.975,dot(N,wetUp)), c=max(.015,-dot(V,wetUp)); if(!(level>.001)||c<=.0151)return color;
      vec3 W=(wetWorld*vec4(P,1.)).xyz; float near=1.-smoothstep(8.,46.,z);
      // 草地和泥土會吸水，只變深；水泥、柏油和道床才會反光。草用調色前的顏色比例認，樹蔭下很暗的草地才認得出來。
      float grass=smoothstep(.02,.16,(raw.g-max(raw.r*.97,raw.b))/max(raw.g,1e-4)),
        soil=(1.-night)*smoothstep(.00,.13,(color.r-color.b)/max(max(color.r,color.b),.004)), soft1=max(grass,.8*soil);
      // 遠處的積水分不出一塊一塊。
      float shape=wetN(W.xz*.31)*.5+wetN(W.xz*.95+9.)*.32+wetN(W.xz*3.1+4.)*.18,
        pool=mix(smoothstep(.50,.74,shape),.24,smoothstep(16.,80.,z))*(1.-.85*soft1);
      // 積水上的漣漪：每格一圈一圈往外散。
      vec2 tilt=vec2(0.);
      if(near>.01){
        for(int k=0;k<2;k++){
          vec2 g=W.xz*(k==0?3.1:4.7)+float(k)*17.3,id=floor(g),l=fract(g)-.5;
          float h=hash(id+3.1),t=fract(wetK.y*(1.1+.7*h)+h*7.),r=length(l),w=sin((r-t*.52)*44.)*smoothstep(.09,0.,abs(r-t*.52))*(1.-t);
          tilt+=l/max(r,.02)*w;
        }tilt*=near*wetK.z;
      }
      vec3 up=normalize(wetUp+mix(.055,.012,pool)*(.12+.88*near)*((wetN(W.xz*7.)-.5)*vec3(1.,0.,0.)+(wetN(W.xz*7.+31.)-.5)*vec3(0.,0.,1.))+.10*vec3(tilt.x,0.,tilt.y)*(.25+.75*pool));
      vec3 R=reflect(V,up); vec4 q=wetProj*vec4(R,0.); vec2 to=q.w>1e-3?q.xy/q.w*.5+.5:vec2(.5,.98); to=clamp(to,vec2(.01),vec2(.99));
      float rough=mix(1.,.30,pool), lod=mix(3.6,1.2,pool);
      vec3 mirror=textureLod(wetSoft,to,lod).rgb*.5+textureLod(
        wetSoft, min(to+vec2(0.,.045*rough),.99), lod+.6
      ).rgb*.3+textureLod(wetSoft,min(to+vec2(0.,.12*rough),.99),lod+1.3).rgb*.2;
      float F=.02+.98*pow(1.-c,5.), shine=F*mix(.40,.72,pool)*(1.-.86*soft1)*(1.-.85*grass)*(1.-.68*smoothstep(45.,240.,z));
      vec3 soaked=color*mix(.70,.86,soft1);
      vec3 lit=mix(soaked,mirror,clamp(shine,0.,.80));
      // 近處雨點打在地上：一小圈往外散再消失。
      if(near>.01&&wetK.z>.1){vec2 g=W.xz*6.5,id=floor(g),l=fract(g)-.5;float t0=wetK.y*(2.6+hash(id)*1.7)+hash(id+2.)*9.,n0=floor(t0),t=fract(t0),h=hash(id+n0*.71),r=length(l-(vec2(hash(id+n0+4.),hash(id+n0+8.))-.5)*.6);
        lit+=.10*near*step(1.-.22*wetK.z-.20*wetHaze.a,h)*(1.-t)*(smoothstep(.06,.0,abs(r-t*.24))+.8*smoothstep(.07,.0,r)*step(t,.3))*(1.-.7*soft1);}
      return mix(color,lit,level*wetK.x*(1.-cover47));
    }
  `;
  function soak(m) {
    if (m.__glass || ![MARK, SCENE, "float eyeZ(vec2 p)"].every((s) => m.fragmentShader?.includes(s)) || !m.uniforms.windowEye) return;
    keep(m);
    Object.assign(m.uniforms, WET);
    m.fragmentShader = m.fragmentShader
      .replace(/ void main\(\)\{/, wetHead + " void main(){")
      .replace("if(rain>.01&&glass>0.){", "if(rain>.01&&glass>0.&&wetK.w<.5){")
      .replace(
      SCENE,
      SCENE + "if(wetHaze.a>.001){float hz=eyeZ(uv);color=mix(color,wetHaze.rgb,(1.-cover47)*.86*(1.-exp(-min(hz,2500.)*.0062*wetHaze.a)));}"
    ).replace(MARK, MARK + "if(wetK.x>.001)color=wetGround(color,uv,scene53.rgb);");
    m.needsUpdate = true;
  }

  // 折射用的窗外：後製完的窗外再畫一份到小圖，做出由清楚到模糊的多層。兩張輪流，濕地面倒影才讀得到上一格。
  class Outside {
    constructor() {
      const make = () => new T.WebGLRenderTarget(
        8, 8,
        {
          type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false
        }
      );
      // 不另建場景：天氣模組會把每個新場景都當成車窗場景掛上去。
      this.pair = [make(), make()]; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mats = new WeakMap();
      this.last = { value: this.pair[1].texture };
      this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.size = new T.Vector2();
      Object.assign(
        WET,
        {
          wetSoft: { value: this.pair[0].texture }, wetWorld: { value: new T.Matrix4() }, wetProj: { value: new T.Matrix4() },
          wetInv: { value: new T.Matrix4() }, wetUp: { value: new T.Vector3(0, 1, 0) }, wetK: { value: new T.Vector4() },
          wetHaze: { value: new T.Vector4() }
        }
      );
    }
    get rt() { return this.pair[0]; }
    draw(renderer, post) {
      let m = this.mats.get(post);
      if (!m || m.src !== post.fragmentShader) {
        // 板南線、松山新店線的後製沒有另存原始畫面，直接再讀一次。
        const fs = post.fragmentShader, raw = fs.includes("vec4 scene53=") ? "scene53.rgb" : "texture2D(picture,uv).rgb"; m?.mat.dispose();
        m = {
          src: fs,
          mat: new T.ShaderMaterial({
            uniforms: { ...post.uniforms, glass: { value: 0 }, wetSoft: this.last }, vertexShader: post.vertexShader,
            fragmentShader: fs.replace(
              MARK,
              "if(!(color.r+color.g+color.b<1e4))color=vec3(0.);" + MARK + `color+=min(max(vec3(0.),${raw}-mix(1.05,.62,night))*mix(.42,.95,night),vec3(4.));`
            ),
            depthTest: false, depthWrite: false, toneMapped: false
          })
        };
        this.mats.set(post, m);
      }
      const s = renderer.getDrawingBufferSize(this.size), w = Math.max(64, Math.round(s.x / 2)), h = Math.max(64, Math.round(s.y / 2)),
        [now, back] = this.pair;
      for (const rt of this.pair) if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      this.last.value = now.texture; this.quad.material = m.mat;
      const old = renderer.getRenderTarget(), auto = renderer.autoClear;
      renderer.autoClear = false; renderer.setRenderTarget(back); renderer.render(this.quad, this.cam); renderer.setRenderTarget(old);
      renderer.autoClear = auto;
      this.pair = [back, now]; WET.wetSoft.value = back.texture;
    }
  }

  // 車廂環景。燈光明顯變了才重拍，一格只拍一面。
  class Room {
    constructor() {
      this.rt = new T.WebGLCubeRenderTarget(
        SIZE.room, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }
      );
      this.cams = new T.CubeCamera(.05, 60, this.rt); this.cams.coordinateSystem = T.WebGLCoordinateSystem;
      this.cams.updateCoordinateSystem(); this.next = 6; this.key = "";
      const v = () => ({ value: new T.Vector3() });
      this.u = { room: { value: this.rt.texture }, roomAt: v(), roomLo: v(), roomHi: v(), roomK: { value: 0 } };
    }
    step(renderer, sc, eye, key, hide) {
      if (key !== this.key || this.u.roomAt.value.distanceTo(eye) > 1.2) {
        this.key = key; this.next = 0; this.u.roomAt.value.copy(eye); this.cams.position.copy(eye); this.cams.updateMatrixWorld(true);
        // 倒影是把環景貼在車廂牆面上，坐在牆前面的人會被拉長變形，所以拍的時候不拍乘客。
        this.people = []; sc.traverse(o => { if (o.geometry?.attributes.blWeight) this.people.push(o); });
      }
      if (this.next > 5) return;
      hide = [...hide, ...this.people]; const G = window.mm2gl, was = G.cab, seen = hide.map(m => m.visible), old = renderer.getRenderTarget(), auto = renderer.autoClear,
        c = renderer.getClearColor(new T.Color()), al = renderer.getClearAlpha();
      hide.forEach(m => { m.visible = false; }); this.rt.texture.generateMipmaps = this.next === 5; renderer.autoClear = true;
      renderer.setClearColor(0, 1); renderer.setRenderTarget(this.rt, this.next); renderer.render(sc, this.cams.children[this.next]);
      renderer.setRenderTarget(old); renderer.setClearColor(c, al); renderer.autoClear = auto; G.cab = was;
      hide.forEach((m, i) => { m.visible = seen[i]; }); this.next++;
    }
  }

  // 一片玻璃的繪圖資料：水珠與水痕共用一個實例緩衝，所有同類的窗共用。
  class Sheet {
    constructor(water, outside, side) {
      this.water = water; this.side = side; const cap = water.cap + water.segCap + 240;
      this.a = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
      this.b = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
      const g = this.geo = new T.InstancedBufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute("iA", this.a); g.setAttribute("iB", this.b); g.instanceCount = 0;
      this.map = new T.DataTexture(water.pix, water.mw, water.mh, T.RGBAFormat); this.map.magFilter = this.map.minFilter = T.LinearFilter;
      this.map.wrapS = this.map.wrapT = water.wrap ? T.RepeatWrapping : T.ClampToEdgeWrapping; this.map.needsUpdate = true;
      const V = (x, y) => ({ value: new T.Vector2(x, y) }), n = x => ({ value: x }),
        u = this.u = {
          soft: WET.wetSoft, softSize: V(8, 8), screen: V(8, 8), sheet: V(water.w, water.h), dim: n(1), glow: n(0),
          least: n(side ? .7 : .9), flat1: n(+!!side), rods: n(Array.from({ length: 4 }, () => new T.Vector4(-9, -9, -9, -9))),
          eye: n(new T.Vector3(0, 0, 1))
        };
      const blend = { transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false };
      this.drop = new T.ShaderMaterial({ uniforms: u, vertexShader: dropVS, fragmentShader: side ? mapFS : dropFS, ...blend });
      const share = {
        soft: u.soft, softSize: u.softSize, screen: n(new T.Vector2(8, 8)), dim: u.dim, glow: u.glow, wetMap: n(this.map),
        size: V(water.w, water.h), sheetK: n(new T.Vector4())
      };
      this.fu = share;
      if (side) {
        // 所有側窗共用一段會循環的玻璃；水珠畫進貼圖，窗再多也只畫一次。
        const k = SIZE.beads, w = Math.round(k * water.w), h = Math.round(k * water.h);
        this.rt = new T.WebGLRenderTarget(
          w, h,
          {
            generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false,
            wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8
          }
        );
        u.screen.value.set(w, h); this.all = new T.Mesh(g, this.drop); this.all.frustumCulled = false;
        this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        share.beads = n(this.rt.texture); Object.assign(share, room.u);
      } else Object.assign(share, { arm0: n(new T.Vector4(-9, -9, 1, 0)), arm1: n(new T.Vector4(-9, -9, 1, 0)) });
      this.blend = blend; this.meshes = []; this.films = [];
    }
    film(uDir, vDir, shift = 0) {
      const m = new T.ShaderMaterial({
        uniforms: { ...this.fu, uDir: { value: uDir }, vDir: { value: vDir }, shift: { value: shift } },
        defines: this.side ? { SIDE: 1 } : {}, vertexShader: filmVS, fragmentShader: filmFS, ...this.blend,
        ...(this.side ? { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor } : {})
      });
      this.films.push(m); return m;
    }
    // 把水的狀態寫進繪圖緩衝：水痕在下，水珠在上，刷條前緣的水最後。
    pack(blades) {
      const w = this.water, A = this.a.array, B = this.b.array, W0 = w.w, room = A.length - 8, wrap = w.wrap; let k = 0;
      const put = (k, x, y, r, st, th, seed, al, kind) => {
        A[k] = x; A[k + 1] = y; A[k + 2] = r; A[k + 3] = st; B[k] = th; B[k + 1] = seed; B[k + 2] = al; B[k + 3] = kind; return k + 4;
      };
      // 側窗的玻璃左右相接，壓在接縫上的要兩邊各畫一次。
      const both = (k, x, y, r, st, th, seed, al, kind) => {
        k = put(k, x, y, r, st, th, seed, al, kind); if (!wrap || k >= room) return k; const e = r * Math.sqrt(st) * 1.4;
        return x < e ? put(k, x + W0, y, r, st, th, seed, al, kind) : x > W0 - e ? put(k, x - W0, y, r, st, th, seed, al, kind) : k;
      };
      for (let i = 0; i < w.segCap; i++) {
        const g = w.sage[i] / w.slife[i]; if (g >= 1 || k >= room) continue;
        const wide = w.sr[i] * (1 - .72 * g), half = w.sl[i] * .5 + wide * .6;
        k = both(k, w.sx[i], w.sy[i], Math.sqrt(wide * half), Math.max(1, half / wide), w.sa[i] - Math.PI / 2, .5, 1 - g * g, 2);
      }
      this.segs = k >> 2;
      for (let i = 0; i < w.top; i++) {
        if (!w.live[i] || k >= room) continue;
        // 剛打到玻璃時先攤開，再縮回成一顆。
        const t = w.age[i], hit = t < .16 ? 1 + .55 * Math.sin(Math.PI * t / .16) * (1 - t / .16) : 1;
        k = both(k, w.x[i], w.y[i], w.r[i] * hit, w.st[i], w.th[i], w.seed[i], t < .16 ? .62 + 2.4 * t : 1, w.move[i]);
      }
      if (blades) for (const b of blades) if (b.now && b.go) for (let i = 0; i < b.ridge.length && k < room; i++) {
        const v = b.ridge[i]; if (v < 2e-9) continue;
        const p = b.now, z = Math.sin(i * 12.9898) * 43758.5453, j = z - Math.floor(z),
          l = ((i + .2 + .6 * j) / b.ridge.length * 2 - 1) * p.half, r = Math.min(.0056, Math.cbrt(v)) * (.62 + .7 * j * j),
          o = b.go * (r * .55 + .003);
        k = put(
          k, p.c[0] + p.d[0] * l - p.d[1] * o, p.c[1] + p.d[1] * l + p.d[0] * o, r * 1.2, 1.5 + 1.5 * (1 - j),
          Math.atan2(p.d[1], p.d[0]) - Math.PI / 2, j, .94, .25
        );
      }
      this.geo.instanceCount = k >> 2;
      for (const q of [this.a, this.b]) { q.clearUpdateRanges(); q.addUpdateRange(0, k); q.needsUpdate = true; }
      const P = w.pix4, W = w.wet, a = w.film0, b = w.film1;
      for (let i = 0; i < W.length; i++) P[i] = W[i] * 255 | (a[i] * 255 | 0) << 8 | (b[i] * 255 | 0) << 16 | 0xff000000;
      this.map.needsUpdate = true;
    }
    paint(renderer) {
      const old = renderer.getRenderTarget(), auto = renderer.autoClear, c = renderer.getClearColor(new T.Color()),
        al = renderer.getClearAlpha();
      renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.render(this.all, this.cam);
      renderer.setRenderTarget(old); renderer.setClearColor(c, al); renderer.autoClear = auto;
    }
    dispose() {
      for (const m of this.meshes) m.removeFromParent(); this.geo.dispose(); this.drop.dispose(); for (const m of this.films) m.dispose();
      this.map.dispose(); this.rt?.dispose();
    }
  }

  // ───────────────────────── 找出玻璃 ─────────────────────────
  // 由車窗倒影用的網格取平面。回傳每一片的位置、朝向與三角形（各自網格的座標）。
  function panes(sc, done) {
    const out = []; sc.updateMatrixWorld(true);
    // 三鶯線是另一套車廂，玻璃是貼了反光圖的普通半透明平面。
    let own = false; sc.traverse(o => { if (o.material?.uniforms?.room135) own = true; });
    const pane = o => own ? o.material?.uniforms?.room135 : o.material?.isMeshBasicMaterial && o.material.transparent && o.material.map && !o.isInstancedMesh && o.geometry.attributes.position.count <= 64;
    sc.traverse(o => {
      if (!o.isMesh || done.has(o) || !pane(o)) return;
      done.add(o);
      const p = o.geometry.attributes.position, ix = o.geometry.index?.array, n = (ix ? ix.length : p.count) / 3, by = new Map(),
        a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), nw = new T.Vector3(),
        nm = new T.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let t = 0; t < n; t++) {
        const id = [0, 1, 2].map(k => ix ? ix[t * 3 + k] : t * 3 + k); a.fromBufferAttribute(p, id[0]); b.fromBufferAttribute(p, id[1]);
        c.fromBufferAttribute(p, id[2]);
        const N = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a)), area = N.length() / 2;
        if (area < 1e-6) continue; N.normalize();
        nw.copy(N).applyMatrix3(nm).normalize(); const flip = (Math.abs(nw.z) > .5 ? nw.z : nw.x) < 0;
        if (flip) { N.negate(); nw.negate(); }
        const d = N.dot(a), key = [N.x, N.y, N.z].map(v => v.toFixed(2)).join() + "|" + d.toFixed(2);
        let q = by.get(key); if (!q) by.set(key, q = { mesh: o, N: N.clone(), W: nw.clone(), d, area: 0, tri: [] }); q.area += area;
        q.tri.push(a.clone(), b.clone(), c.clone());
      }
      for (const q of by.values()) {
        const w = new T.Box3().setFromPoints(q.tri.map(v => v.clone().applyMatrix4(o.matrixWorld))); q.box = w;
        q.kind = Math.abs(q.W.z) > .6 ? "front" : Math.abs(q.W.x) > .8 ? "side" : ""; out.push(q);
      }
    });
    // 前窗只有一面，大致在眼前一公尺多。儀表的蓋玻璃和車廂兩端的小窗都不算。
    const f = out.filter(q => q.kind === "front" && q.area > .5 && q.box.min.z > -1.8 && q.box.max.z < -.9).sort((a, b) => b.area - a.area)[0];
    return out.filter(q => q === f || (q.kind === "side" && Math.abs(q.box.min.x) > 1.05 && q.area > .02));
  }
  function mask(pane, U, V, O, w, h, cell = .02) {
    const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), m = new Uint8Array(nx * ny), P = pane.tri.map(v => {
      const d = v.clone().sub(O); return [d.dot(U), d.dot(V)];
    });
    for (let t = 0; t < P.length; t += 3) {
      const [A, B, C] = [P[t], P[t + 1], P[t + 2]], D = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(D) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]) / cell)),
        x1 = Math.min(nx - 1, Math.floor(Math.max(A[0], B[0], C[0]) / cell)),
        y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]) / cell)),
        y1 = Math.min(ny - 1, Math.floor(Math.max(A[1], B[1], C[1]) / cell));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const X = (i + .5) * cell, Y = (j + .5) * cell, s = ((X - A[0]) * (C[1] - A[1]) - (Y - A[1]) * (C[0] - A[0])) / D,
          q = ((B[0] - A[0]) * (Y - A[1]) - (B[1] - A[1]) * (X - A[0])) / D;
        if (s > -.03 && q > -.03 && s + q < 1.03) m[j * nx + i] = 1;
      }
    }
    return { at: (x, y) => {
      const i = Math.floor(x / cell), j = Math.floor(y / cell); return i >= 0 && j >= 0 && i < nx && j < ny && m[j * nx + i];
    } };
  }

  // ───────────────────────── 雨刷 ─────────────────────────
  // 玻璃座標（公尺，左下角為原點，x 另以車中心為準）。角度 0 向右、90 向上。
  // 一般型整支繞軸轉。link 是雙連桿，刷條一路保持同一方向。
  const deg = Math.PI / 180;
  const both = (l, r, s, back) => [{ x: l, ...s }, back ? { x: r, ...s, rest: 180 - s.rest, end: 180 - s.end } : { x: r, ...s }];
  const WIPERS = {
    // 台鐵 EMU800、EMU900 與普悠瑪：兩支同方向平行擺，平時貼著下緣朝右。
    emu800: both(-.66, .30, { y: -.05, r0: .16, r1: .82, rest: 6, end: 116 }),
    temu2000: both(-.95, .02, { y: -.03, r0: .20, r1: .92, rest: 5, end: 98 }),
    // EMU500：軸在駕駛側車窗上方，刷條往下垂。DR1000：駕駛側一支雙連桿。
    emu500: [{ x: -.77, y: 1.09, r0: .40, r1: .98, rest: 246, end: 298 }],
    dr1000: [{ link: 1, x: -.70, y: -.06, arm: .48, half: .25, lift: 0, lean: 90, rest: 140, end: 42 }],
    // 北捷高運量：左右窗各一支，軸在窗下緣中間。C381 左右對稱收在外側，C371 兩支都朝左收，C321 都朝右收。
    c381: both(-.92, .915, { y: -.05, r0: .24, r1: .88, rest: 120, end: 52 }, true),
    c371: both(-.92, .91, { y: -.05, r0: .24, r1: .86, rest: 116, end: 56 }),
    c321: both(-.90, .94, { y: .03, r0: .22, r1: .80, rest: 66, end: 116 }),
    // 高捷、機捷：左右窗各一支雙連桿。高捷同方向擺，機捷左右對稱、收在靠車門的內側。
    "krtc-siemens": both(-.93, .98, { link: 1, y: -.10, arm: .56, half: .35, lift: 0, lean: 90, rest: 56, end: 124 }),
    "tymc-commuter": both(-.90, .91, { link: 1, y: -.08, arm: .52, half: .31, lift: 0, lean: 90, rest: 55, end: 125 }, true),
    // 文湖線與高鐵 700T：只有一支，軸在下緣正中，雙連桿讓刷條一路直立。
    bt370: [{ link: 1, x: 0, y: -.10, arm: .56, half: .32, lift: 0, lean: 90, rest: 130, end: 50 }],
    "thsr-700t": [{ link: 1, x: 0, y: -.05, arm: .60, half: .36, lift: -.06, lean: 90, rest: 156, end: 24 }],
    // 中捷、環狀線：一支，軸在車窗下方偏左，收起來時刷條貼平下緣。
    "tmrt-green": [{ x: -.46, y: -.10, r0: .30, r1: 1.02, skew: -15, rest: 15, end: 100 }],
    // 輕軌：一支大型雙連桿。淡海、安坑收在左邊，高雄收在右邊。
    "danhai-lrt": [{ link: 1, x: 0, y: -.05, arm: .74, half: .44, lift: -.10, lean: 90, rest: 144, end: 36 }],
    "klrt-urbos3": [{ link: 1, x: 0, y: -.05, arm: .74, half: .44, lift: -.10, lean: 90, rest: 36, end: 144 }],
    // 阿里山柴油車沒查到實車照片，照駕駛室模型原本的軸心、長度與擺幅。
    "alishan-dl": both(-.724, .724, { y: .266, r0: .12, r1: .726, rest: 0, end: 94 }, true)
  };
  WIPERS.emu900 = WIPERS.emu800; WIPERS.y100 = WIPERS["tmrt-green"]; WIPERS["ankeng-lrt"] = WIPERS["danhai-lrt"];

  let dark, metal, rubber;
  class Blade {
    constructor(spec) { Object.assign(this, { s: spec, ridge: new Float32Array(56), last: null, now: null, go: 0 }); }
    // 刷條中心、方向與半長（玻璃座標）
    pose(t) {
      const s = this.s, a = mix(s.rest, s.end, t) * deg, ca = Math.cos(a), sa = Math.sin(a);
      if (s.link) {
        const l = s.lean * deg;
        return { a, c: [s.px + s.arm * ca, s.py + s.arm * sa + s.lift], d: [Math.cos(l), Math.sin(l)], half: s.half };
      }
      const mid = (s.r0 + s.r1) / 2, k = (s.skew || 0) * deg;
      return { a, c: [s.px + mid * ca, s.py + mid * sa], d: [Math.cos(a + k), Math.sin(a + k)], half: (s.r1 - s.r0) / 2 };
    }
    // 外形：軸座、漸縮的臂、彈簧段、刷條骨架與膠條。z 負向是車外。
    model() {
      const mat = (color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness, transparent: true });
      dark ??= mat(0x14171a, .52, .25); metal ??= mat(0x3a4045, .38, .55); rubber ??= mat(0x07080a, .9, 0);
      const s = this.s, g = new T.Group(), arm = this.arm = new T.Group(), bar = this.bar = new T.Group(); g.add(arm, bar);
      const add = (to, geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) => {
        const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.frustumCulled = false; m.renderOrder = -25;
        to.add(m); return m;
      };
      const taper = (l, a, b, d) => {
        const q = new T.Shape([new T.Vector2(0, -a / 2), new T.Vector2(l, -b / 2), new T.Vector2(l, b / 2), new T.Vector2(0, a / 2)]);
        return new T.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 1 });
      };
      const len = s.link ? s.arm : (s.r0 + s.r1) / 2, half = s.link ? s.half : (s.r1 - s.r0) / 2;
      add(arm, new T.CylinderGeometry(.021, .025, .034, 20), dark, 0, 0, -.030, Math.PI / 2);
      add(arm, new T.CylinderGeometry(.0095, .0095, .012, 6), metal, 0, 0, -.052, Math.PI / 2);
      add(arm, taper(len * .34, .026, .019, .009), dark, 0, 0, -.046);
      add(arm, taper(len * .69, .015, .010, .006), dark, len * .31, 0, -.043);
      add(arm, new T.CylinderGeometry(.0052, .0052, len * .24, 8), metal, len * .20, 0, -.034, 0, Math.PI / 2);
      if (s.link) {
        // 第二根連桿與刷條座：兩根臂平行，刷條才不會跟著轉。
        this.rod = add(g, taper(len, .011, .010, .006), dark);
        this.cap = add(g, new T.CylinderGeometry(.014, .016, .026, 16), dark, 0, 0, -.030, Math.PI / 2);
        add(bar, taper(.13, .022, .020, .007), dark, -s.lift - .095, 0, -.037);
      }
      add(bar, taper(half * .62, .013, .008, .006), dark, 0, 0, -.034);
      const b2 = add(bar, taper(half * .62, .013, .008, .006), dark, 0, 0, -.034); b2.rotation.z = Math.PI;
      for (const k of [-1, 1]) {
        const f = add(bar, taper(half * .36, .010, .007, .005), dark, k * half * .62, 0, -.027); f.rotation.z = k > 0 ? 0 : Math.PI;
        const e = add(bar, taper(half * .28, .009, .007, .005), dark, k * half * .62, 0, -.027); e.rotation.z = k > 0 ? Math.PI : 0;
        add(bar, new T.CylinderGeometry(.005, .005, .012, 8), metal, k * half * .62, 0, -.030, Math.PI / 2);
      }
      add(bar, new T.BoxGeometry(.026, .017, .012), metal, 0, 0, -.036);
      add(bar, new T.BoxGeometry(half * 1.98, .0085, .006), dark, 0, 0, -.019);
      add(bar, new T.BoxGeometry(half * 2, .0045, .014), rubber, 0, 0, -.010);
      this.group = g; return g;
    }
    place() {
      const p = this.now, s = this.s; this.arm.position.set(s.px, s.py, 0); this.arm.rotation.z = p.a;
      this.bar.position.set(p.c[0], p.c[1], 0); this.bar.rotation.z = Math.atan2(p.d[1], p.d[0]);
      if (this.rod) {
        const x = s.px - p.d[0] * .068, y = s.py - p.d[1] * .068; this.rod.position.set(x, y, -.040); this.rod.rotation.z = p.a;
        this.cap.position.set(x, y, -.030);
      }
      this.group.traverse(o => { if (o !== this.group) o.updateMatrix(); }); this.group.updateMatrixWorld(true);
    }
  }

  // ───────────────────────── 主控 ─────────────────────────
  const rigs = new WeakMap(); let outside, room, front, side, cyc = 0, lastT = null, idle = 1e3, dry = true;
  const env = () => window.RideEnv,
    film = s => s.children.find(o => o.material?.uniforms?.windowEye && o.material.uniforms.picture)?.material;
  // 一趟車會換好幾段，每段各有一組場景。以正在畫的那一組為準。
  let post = null, ran = null, cabin = null;
  function pick(tex) {
    if (!tex || post?.uniforms.picture.value === tex) return tex ? post : null;
    for (const s of RideEnv2.scenes) { const m = film(s); if (m?.uniforms.picture.value === tex) return post = m; }
    return null;
  }
  // 換段時舊駕駛室由頁面回收。裝上去的先拆下來，水留著接續。
  function leave() {
    for (const q of [front, side]) if (q) {
      const s = q.sheet;
      for (const m of s.meshes) {
        m.removeFromParent(); m.traverse(o => { if (o.geometry && o.geometry !== s.geo) o.geometry.dispose(); });
      }
      for (const m of s.films) m.dispose();
      s.meshes.length = s.films.length = 0;
    }
    rigs.delete(cabin);
  }
  // 同一班車旅程的時間：停站時里程不動，雨照樣下。
  let origin;
  const rainClock = t => {
    let r;
    try {
      r = (window.parent.RideTransport || window.opener?.RideTransport)?.snapshot?.();
    } catch {} if (r?.frame?.contentWindow !== window || !Number.isFinite(r.sec)) return t;
    origin ??= Math.floor(r.sec / 1800) * 1800; return r.sec - origin;
  };

  const TILE = 2.56;
  function build(sc) {
    // 車廂內裝第一次進車內才建立，所以內容有增加就再掃一次，只處理新的玻璃。
    const id = ride.state.fleet39?.id, rig = rigs.get(sc) || { id, blades: [], sides: [], f: null, done: new WeakSet() },
      list = panes(sc, rig.done);
    const f = list.find(q => q.kind === "front"), sides = list.filter(q => q.kind === "side"); rig.n = sc.children.length;
    if (f && !rig.f) {
      const inv = new T.Matrix4().copy(f.mesh.matrixWorld).invert(), R = new T.Vector3(1, 0, 0).transformDirection(inv),
        up = new T.Vector3(0, 1, 0).transformDirection(inv), N = f.N.clone(), V = up.addScaledVector(N, -up.dot(N)).normalize(),
        U = R.addScaledVector(N, -R.dot(N)).normalize();
      let u0 = 9, u1 = -9, v0 = 9, v1 = -9;
      for (const p of f.tri) {
        const u = p.dot(U), v = p.dot(V); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      }
      u0 -= .01; v0 -= .01; u1 += .01; v1 += .01;
      const O = new T.Vector3().addScaledVector(U, u0).addScaledVector(V, v0).addScaledVector(N, f.d), w = u1 - u0, h = v1 - v0;
      if (!front || front.id !== id || Math.abs(front.water.w - w) > .002) {
        front?.sheet.dispose(); const water = new Water(w, h, ...SIZE.front, { wetCell: SIZE.cell, mask: mask(f, U, V, O, w, h) });
        front = { id, water, fresh: true, sheet: new Sheet(water, outside) };
      }
      const base = new T.Matrix4().makeBasis(U, V, N).setPosition(O);
      rig.f = { base, back: new T.Matrix4().multiplyMatrices(f.mesh.matrixWorld, base).invert(), w, h, u0, v0, mesh: f.mesh };
      const put = (o, off, order) => {
        o.matrixAutoUpdate = false; o.matrix.copy(base).multiply(new T.Matrix4().makeTranslation(0, 0, off)); o.frustumCulled = false;
        o.renderOrder = order; f.mesh.add(o); o.updateMatrixWorld(true); front.sheet.meshes.push(o); return o;
      };
      const g = new T.PlaneGeometry(w, h); g.translate(w / 2, h / 2, 0); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
      put(new T.Mesh(g, front.sheet.film(new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0))), -.004, -30);
      put(new T.Mesh(front.sheet.geo, front.sheet.drop), -.006, -20);
      arms(sc, rig, put);
    }
    if (sides.length) {
      const y0 = -.77, h = 1.36;
      if (!side) {
        const water = new Water(TILE, h, ...SIZE.side, { wrap: true, cell: TILE / 214, wetCell: TILE / 128 });
        side = { water, fresh: true, sheet: new Sheet(water, outside, true) };
      }
      // 水放在窗框外緣，窗框的厚度才會自然擋在前面。三種深度是量各型車廂得到的。
      for (const q of sides) {
        const M = q.mesh.matrixWorld, n = q.tri.length, P = new Float32Array(n * 3), uv = new Float32Array(n * 2), w = new T.Vector3(),
          out = Math.sign(q.box.min.x + q.box.max.x),
          deep = q.mesh === rig.f?.mesh ? .018 : sides.some(o => o.mesh === q.mesh && o.box.min.x * q.box.min.x < 0) ? .088 : .05,
          off = q.N.clone().multiplyScalar(deep * out * Math.sign(q.W.x));
        q.tri.forEach((v, i) => {
          w.copy(v).applyMatrix4(M); uv[i * 2] = w.z; uv[i * 2 + 1] = w.y - y0; w.copy(v).add(off).toArray(P, i * 3);
        });
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3));
        g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.computeBoundingSphere();
        const inv = new T.Matrix4().copy(M).invert(),
          m = new T.Mesh(
            g,
            side.sheet.film(
              new T.Vector3(0, 0, 1).transformDirection(inv), new T.Vector3(0, 1, 0).transformDirection(inv), out < 0 ? 1.13 : 0
            )
          );
        m.renderOrder = -30; q.mesh.add(m); m.updateMatrixWorld(true); side.sheet.meshes.push(m); rig.sides.push(m);
      }
    }
    rigs.set(sc, rig); return rig;
  }

  // 原車的雨刷是細桿，軸心貼著前窗。保留轉軸群組給別的模組讀，只把桿子藏起來換成這裡的外形。
  // 用頂點數認：前四個是一般畫質，後四個是輕量畫質。
  const ROD = [174, 194, 232, 290, 120, 158, 160, 200];
  function arms(sc, rig, put) {
    const f = rig.f, old = rig.old = [], c = new T.Vector3();
    sc.traverse(o => {
      if (o.isGroup && o.children.length && o.children.length <= 2 && ROD.includes(o.children[0].geometry?.attributes?.position?.count) && Math.abs(c.setFromMatrixPosition(o.matrixWorld).applyMatrix4(f.back).z) < .3) old.push(o);
    });
    for (const s of WIPERS[rig.id] || []) {
      const b = new Blade({ ...s, px: s.x - f.u0, py: s.y }); rig.blades.push(b); put(b.model(), -.006, 0);
      b.now = b.last = b.pose(.5 - .5 * Math.cos(cyc)); b.place();
    }
    if (rig.blades.length) for (const o of old) for (const m of o.children) m.visible = false;
  }

  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  let sight, eyeM;
  const seen = m => shown(m.parent) && sight.intersectsObject(m);
  function frame(sc, renderer, cam) {
    const P = post; if (!P || !window.ride?.state || !env()?.look) return;
    if (cabin !== sc) { if (cabin) leave(); cabin = sc; }
    const old = rigs.get(sc), rig = old && old.n === sc.children.length && old.view === ride.state.view && old.salon === window.RideSalon?.state?.id ? old : build(sc),
      t = rainClock(P.uniforms.clock.value), look = env().look, rain = look.rain > .02 ? look.rain : 0,
      view = window.views19?.current || ride.state.view, rear = !!window.tail90?.rear;
    rig.view = ride.state.view; rig.salon = window.RideSalon?.state?.id;
    const t0 = performance.now(), cover = env().state.cover || 0, speed = window.core90?.trip?.clock?.(P.uniforms.clock.value)?.v || 0,
      falling = rain * (1 - sm(.015, .352, cover));
    // 沒在畫面裡的那片玻璃先停著，轉過去再接著算。
    sight ??= new T.Frustum();
    sight.setFromProjectionMatrix((eyeM ??= new T.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const cabF = front && rig.f && view !== "salon" && shown(rig.f.mesh), useF = cabF && seen(front.sheet.meshes[0]),
      useS = side && rig.sides.some(seen);
    // 換段時鐘會重來，水照樣接著流；拉時間軸才重新開始。
    let dt = lastT === null || ran === P ? t - lastT : 0;
    if (lastT === null || dt < 0 || dt > 1) { cyc = dt = 0; for (const q of [front, side]) if (q) q.fresh = true; } lastT = t; ran = P;
    // 開列車的雨刷鈕（cab-kit.js 放在 RideGlass.wiper）：0 是關，開著就至少刷那麼快，沒下雨、在隧道裡也照刷。車窗裡沒有這顆鈕，照雨量
    const gear = window.RideGlass.wiper, sweep = rear || gear === 0 ? 0 : Math.max(gear || 0, rain);
    idle = rain || gear && sweep ? 0 : idle + dt;
    // 天黑或在隧道裡，車內燈會映在側窗上，不下雨也一樣。
    const dark = Math.max(P.uniforms.night.value, cover), mirror = useS && view === "salon" ? sm(.08, .5, dark) : 0,
      films = [...(front?.sheet.meshes || []), ...(side?.sheet.meshes || [])];
    room.u.roomK.value = mirror;
    for (const m of front?.sheet.meshes || []) m.visible = idle < 40;
    for (const m of side?.sheet.meshes || []) m.visible = idle < 40 || mirror > 0;
    if (idle < 40) dry = false;
    else if (!dry) { dry = true; if (side) { side.water.clear(); side.sheet.pack(); side.sheet.paint(renderer); } }
    if (mirror > 0) {
      const x = rig.sides.filter(shown).map(m => m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld).x);
      room.u.roomLo.value.set(Math.min(-1.1, ...x), -1.5, -22); room.u.roomHi.value.set(Math.max(1.1, ...x), .62, 3);
      room.step(
        renderer, sc, new T.Vector3().setFromMatrixPosition(cam.matrixWorld),
        rig.id + Math.round(P.uniforms.night.value * 3) + Math.round(cover * 2), films
      );
    }
    const e = forward(rain, falling, speed, rear), z = sideways(rain, falling, speed, rear);
    // 玻璃第一次露面時先跑幾秒，不會從乾的開始。
    const run = (q, set, more) => {
      let all = dt;
      if (q.fresh) {
        q.fresh = false; q.water.clear(); q.water.seedN = 90917; all = falling ? 3.4 : 0;
      } for (let n = Math.ceil(all / .034), i = 0; i < n; i++) { q.water.step(all / n, set); more?.(all / n); }
    };
    if (idle < 40) { if (useF) run(front, e, d => wipers(rig, d, sweep, speed, gear ? 0 : cover)); if (useS) run(side, z); }
    const s = renderer.getDrawingBufferSize(outside.size), show = (useF || useS) && idle < 40;
    if (show) {
      for (const q of [useF && front, useS && side]) if (q) {
        const u = q.sheet.fu;
        u.sheetK.value.set(
          sm(.70, 1, falling) * (q === front ? 1 : .6), t % 600,
          ...(q === front ? [0, rear ? -1 : mix(-1, 1, sm(20, 90, speed))] : [(rear ? -1 : 1) * Math.pow(speed / 78, 1.4), -1])
        );
        u.glow.value = P.uniforms.night.value; u.screen.value.copy(s); u.softSize.value.set(outside.rt.width, outside.rt.height);
        if (!q.sheet.side) q.sheet.u.screen.value.copy(s); q.sheet.pack(q === front ? rig.blades : null);
        q.sheet.rt && q.sheet.paint(renderer);
      }
    }
    rig.blades.forEach((b, i) => {
      b.place(); const R = front.sheet.u.rods.value, p = b.now, s = b.s; if (i > 1) return;
      R[i * 2].set(p.c[0] - p.d[0] * p.half, p.c[1] - p.d[1] * p.half, p.c[0] + p.d[0] * p.half, p.c[1] + p.d[1] * p.half);
      R[i * 2 + 1].set(
        s.px, s.py, s.px + (s.link ? s.arm : (s.r0 + s.r1) / 2) * Math.cos(p.a), s.py + (s.link ? s.arm : (s.r0 + s.r1) / 2) * Math.sin(p.a)
      );
    });
    if (useF) front.sheet.u.eye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rig.f.back);
    WET.wetK.value.w = cabF ? 1 : 0;
    S.drops = (useF ? front.water.n : 0) + (useS ? side.water.n : 0); S.segs = front?.sheet.segs;
    S.ms = mix(S.ms, performance.now() - t0, .1); S.view = view; S.useF = useF; S.useS = useS;
  }
  const wind = [0, 0];
  // 前窗：正中間是迎風點，水往外往上散。車速越高打得越密、水珠越小就開始跑。
  function forward(rain, falling, kmh, rear) {
    const a = rear ? 0 : Math.pow(kmh / 100, 1.7), W = front?.water || { w: 2, h: 1 }, cx = W.w / 2, cy = W.h * .3;
    return {
      rate: falling * (rear ? 240 : mix(520, 3300, sm(0, 110, kmh))), big: .35 + .65 * falling, scale: 1.5, g: 1, limit: .0056, v0: .10,
        vmax: .85, trail: .75, beads: .75, shed: .35, evap: .0011, evapR: .0021,
      veil: .25 + 1.5 * falling, wetMax: falling > .01 ? clamp(.35 + .8 * falling) : 0, filmFade: 3.4,
      air: (x, y) => { wind[0] = a * 2.1 * (x - cx) / 1.3; wind[1] = a * 2.0 * Math.max(-.12, (y - cy) / .7); return wind; }
    };
  }
  // 側窗：停車時直直往下流，車越快越往車尾斜，最後幾乎橫著跑。
  function sideways(rain, falling, kmh, rear) {
    const a = Math.pow(kmh / 78, 1.55) * (rear ? -1 : 1);
    return {
      rate: falling * mix(300, 400, sm(0, 120, kmh)), big: .5 + .5 * falling + .5 * sm(60, 200, kmh), scale: 2.15, g: 1, limit: .0070,
        v0: .085, vmax: 1.15, trail: 1.5, beads: 1, shed: .22, evap: .0010, evapR: .0026,
      veil: .2 + 1.1 * falling, wetMax: falling > .01 ? clamp(.25 + .6 * falling) : 0, filmFade: 3,
      air: (x, y) => {
        wind[0] = a * (1 + .16 * Math.sin(y * 23 + x * 7)); wind[1] = Math.abs(a) * .06 * Math.sin(x * 19 + y * 11); return wind;
      }
    };
  }
  function wipers(rig, dt, rain, kmh, cover) {
    if (!rig.blades.length) return;
    const on = rain > 0 && cover < .5, hz = mix(3.0, 6.4, sm(.3, 1, rain)) + .35 * sm(20, 200, kmh);
    if (rig.rest > 0) { rig.rest -= dt; if (on && rig.rest <= 0) cyc = 1e-6; }
    else if (on || cyc > 0) {
      cyc += dt * hz;
      if (cyc >= Math.PI * 2) { cyc = on ? cyc - Math.PI * 2 : 0; if (on && rain < .4) { cyc = 0; rig.rest = mix(3.2, .4, rain / .4); } }
    }
    const k = .5 - .5 * Math.cos(cyc), back = cyc > Math.PI, W = front.water;
    for (const [i, b] of rig.blades.entries()) {
      const p = b.pose(k), q = b.last; b.last = b.now = p; const dir = Math.sign(b.s.end - b.s.rest) * (back ? -1 : 1), n = b.ridge.length;
      if (b.go && b.go !== dir) turn(b, W);
      b.go = cyc > 0 ? dir : 0;
      if (q && (q.a !== p.a)) W.wipe(q.c, q.d, p.c, p.d, p.half, i, (al, v) => {
        const j = Math.min(n - 1, Math.max(0, Math.floor((al / p.half * .5 + .5) * n))); b.ridge[j] = Math.min(1.6e-7, b.ridge[j] + v * .6);
      });
      // 刷條前緣的水往低處與外端流，邊走邊漏。
      for (let j = 0; j < n; j++) b.ridge[j] *= Math.exp(-dt * 1.5);
      front.sheet.fu["arm" + i]?.value.set(b.s.px, b.s.py + (b.s.link ? b.s.lift : 0), b.s.link ? b.s.arm : 1, b.s.link ? 1 : 0);
    }
  }
  // 折返時，刷條推著的水留在邊上成一排水珠。
  function turn(b, W) {
    const p = b.now, n = b.ridge.length;
    for (let j = 0; j < n; j++) {
      const v = b.ridge[j]; b.ridge[j] = 0; if (v < 6e-9) continue;
      const r = Math.min(.0052, Math.cbrt(v) * .9), l = ((j + W.rnd()) / n * 2 - 1) * p.half, o = b.go * (.004 + .008 * W.rnd()),
        i = W.add(
          p.c[0] + p.d[0] * l - p.d[1] * o, p.c[1] + p.d[1] * l + p.d[0] * o, r, 1.4 + W.rnd(), Math.atan2(p.d[1], p.d[0]) - Math.PI / 2, .3
        );
      if (i >= 0) W.join(i);
    }
  }

  // 出錯就整組拆掉，交還原本的玻璃與雨刷，車窗照常開。
  function quit(e) {
    S.error = String(e?.stack || e); console.error("[玻璃] 停用：" + S.error);
    try {
      for (const o of rigs.get(cabin)?.old || []) for (const m of o.children) m.visible = true;
      WET.wetK.value.set(0, 0, 0, 0); WET.wetHaze.value.w = pallK.value = 0; leave();
    } catch {}
  }
  function wrap(sc, name, after) {
    const ds = Object.getOwnPropertyDescriptor(sc, name), prev = ds?.get ? ds.get.call(sc) : sc[name]; let busy = false;
    const mine = function (...a) {
      const v = prev?.apply(this, a);
      if (S.on && !S.error && !busy) { busy = true; try { after.apply(this, a); } catch (e) { quit(e); } busy = false; }
      return v;
    };
    if (ds?.get) Object.defineProperty(sc, name, { configurable: true, get: () => mine, set: ds.set }); else sc[name] = mine;
  }
  let wetFor = 0, wetLast = 0, wetRan = null;
  function world(renderer, sc, cam) {
    if (!pick(renderer.getRenderTarget()?.texture)) return;
    WET.wetWorld.value.copy(cam.matrixWorld); WET.wetProj.value.copy(cam.projectionMatrix);
    WET.wetInv.value.copy(cam.projectionMatrixInverse); WET.wetUp.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
    const wet = env()?.look?.rain || 0, h = sm(.74, 1, wet), F = sc.fog.color; pallK.value = sm(.01, .12, wet);
    WET.wetHaze.value.set(F.r, F.g, F.b, h);
    const drops = sc.__tw2?.rain?.mesh; // 雨滴由 ride-tw2 掛上。用名字找的話，每格都要翻遍整個場景
    if (drops?.visible) drops.material.uniforms.intensityRain.value *= 1.75;
    for (const o of sc.children) if (o.material?.uniforms?.solar && o.material.fragmentShader) overcast(o.material);
  }
  function washed(renderer) {
    const P = post; if (!env()?.look) return;
    const t = rainClock(P.uniforms.clock.value), rain = env().look.rain > .02 ? env().look.rain : 0,
      dt = wetRan === P ? Math.abs(t - wetLast) : 0;
    wetLast = t; wetRan = P;
    wetFor = rain ? sm(.02, .28, rain) : Math.max(0, wetFor - dt / 90);
    WET.wetK.value.set(wetFor * SIZE.ground, t % 1000, sm(.05, .9, rain), WET.wetK.value.w);
    if (rain || idle < 40 || wetFor > 0) outside.draw(renderer, P);
  }
  const known = new WeakSet();
  (function find() {
    requestAnimationFrame(find); if (!T || !window.RideEnv2) return;
    const cab = window.mm2gl?.cab?.sc; if (cab) meet(cab);
    for (const sc of RideEnv2.scenes) if (sc && !known.has(sc)) {
      const m = film(sc);
      if (m) {
        known.add(sc); wrap(sc, "onBeforeRender", () => soak(m)); wrap(sc, "onAfterRender", r => { if (m === post) washed(r); });
      }
      else if (sc.fog) { known.add(sc); wrap(sc, "onBeforeRender", world); }
    }
  })();
  // 駕駛室與車廂的玻璃。mm2-hook 在新車廂第一次要畫之前也會叫這裡，第一格就有
  function meet(sc) {
    if (!T || !window.RideEnv2 || known.has(sc)) return;
    known.add(sc); wrap(sc, "onBeforeRender", (r, s, c) => { if (window.mm2gl?.cab?.sc === sc) frame(sc, r, c); });
  }
  const ready = import(new URL("three.js", document.baseURI).href).then(m => {
    T = m; outside = new Outside(); room = new Room();
  }).catch(e => { S.on = false; S.error = String(e); });
  window.RideGlass = {
    v: 5, state: S, ready, meet, get front() { return front; }, get side() { return side; }, get cycle() { return cyc / Math.PI / 2; }
  };
})();
