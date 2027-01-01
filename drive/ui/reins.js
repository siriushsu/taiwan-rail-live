// 聖誕老人雪橇的操作：右手一條韁繩、左手拋禮物，代替三顆踏板。
// 韁繩往上放是快跑、往下拉是停下，放手彈回中間滑行。手指在上半還是下半就算哪一邊，用按的、用拉的都行。
const SVG = 'http://www.w3.org/2000/svg', MID = 38;        // 繩子離面板左邊幾 px
const NEAR = 5;                                            // 離正中間不到幾 px，兩邊都不算
const make = (tag, more, ...kids) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(more)) e.setAttribute(k, v); e.append(...kids); return e; };

const HAND = `<path class="dr-sleeve" d="M-17 24h34l9 220h-52z"/><rect class="dr-fur" x="-23" y="13" width="46" height="17" rx="8.5"/>
<path class="dr-mitt" d="M-20-4Q-20-21 0-21T20-4V8q0 9-9 9h-22q-9 0-9-9z"/><path class="dr-seam" d="M-6-11v9M4-12v10M13-10v8"/><path class="dr-mitt dr-thumb" d="M-19 3q-9-5-5-13 5-6 11 0l8 9q3 6-3 9-6 2-11-5z"/>`;
/** 拋禮物的圖：綁緞帶的盒子，蝴蝶結中間一顆鈴 */
export const GIFT = `<svg class="dr-gift" viewBox="0 0 72 76" aria-hidden="true"><g class="dr-swing"><path class="dr-box" d="M11 38h50v32q0 3-3 3H14q-3 0-3-3z"/><path class="dr-lid" d="M7 26h58v13H7z"/>
<path class="dr-band" d="M31 26h10v47H31z"/><path class="dr-bow" d="M36 24Q12 27 14 12 21 1 36 24zM36 24q24 3 22-12Q51 1 36 24z"/><circle class="dr-gold" cx="36" cy="25" r="8"/><path class="dr-slot" d="M29 26h14M36 26v5"/></g></svg>`;

/** go、brake：上半與下半那兩顆。grab(id, side)：哪一根手指要哪一邊，side 是 go、brake 或 null（抓著沒出力），放手是 undefined；回傳 false 是現在不能動 */
export function createReins(go, brake, grab) {
  const el = document.createElement('div'), hand = make('g', {}), line = ['dr-under', 'dr-cord', 'dr-cord dr-twist'].map((c) => make('path', { class: c }));
  const art = make('svg', { class: 'dr-art', 'aria-hidden': 'true' }, ...line, hand), calm = matchMedia('(prefers-reduced-motion: reduce)');
  hand.innerHTML = HAND;
  el.className = 'dc-reins';
  el.append(art, go, brake);

  let tall = 0, held = null, at = 0, drawn = '', since = 0;   // at：手套的位置，-1 最上面、1 最下面
  const size = new ResizeObserver(() => { tall = el.clientHeight; drawn = ''; });
  size.observe(el);
  const reach = () => Math.min(tall * 0.23, 48), side = (y) => (Math.abs(y) < NEAR ? null : y < 0 ? 'go' : 'brake');
  const pull = (e) => { const r = el.getBoundingClientRect(); held.y = e.clientY - (r.top + r.bottom) / 2; return grab(e.pointerId, side(held.y)); };

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (held || e.button) return;
    held = { id: e.pointerId, y: 0 };
    if (pull(e) === false) { held = null; return; }
    try { el.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
  });
  // 拉著繩子時手指滑到面板外面也算抓著，放手才算放
  el.addEventListener('pointermove', (e) => { if (held?.id === e.pointerId) pull(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => { if (held?.id === e.pointerId) { held = null; grab(e.pointerId); } });
  el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  return {
    el,
    stop: () => size.disconnect(),
    get id() { return held?.id; },
    drop() { held = null; },
    /** 每格叫一次。lean：-1 全力跑、0 滑行、1 全力停；go 是不是正在抖韁繩 */
    draw(lean, running, dt) {
      if (!tall) return;
      const far = reach(), to = held && side(held.y) ? Math.max(-1, Math.min(1, held.y / far)) : lean;
      at += (to - at) * (calm.matches ? 1 : 1 - Math.exp(-dt / 0.06));
      since = running && !calm.matches ? since + dt : 0;
      // 往上放，繩子鬆鬆地晃；往下拉就繃直
      const y = tall / 2 + at * far, loose = Math.max(0, -at) * 11, w = since ? Math.cos(since * 11) : 1, a = (loose * w).toFixed(1), key = `${y.toFixed(1)} ${a}`;
      if (key === drawn) return;
      drawn = key;
      const d = `M${MID}-6C${MID + +a} ${(y * 0.3).toFixed(1)} ${MID - a} ${(y * 0.66).toFixed(1)} ${MID} ${y.toFixed(1)}`;
      for (const p of line) p.setAttribute('d', d);
      hand.setAttribute('transform', `translate(${MID} ${y.toFixed(1)})`);
    },
  };
}
