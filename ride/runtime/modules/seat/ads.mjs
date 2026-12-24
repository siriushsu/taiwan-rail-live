// 站廳的廣告看板：每一面有代號，照 ads.json 換圖；沒有指定的放軌島自己的圖。
import { FONT } from './dress.mjs';
const RATIO = { wide: 2, tall: 2 / 3, pillar: .5, screen: .56 };

export async function createAds({ T, info, lite = false }) {
  const url = new URL('ads.json', import.meta.url), book = await fetch(url).then(r => r.ok ? r.json() : {}).catch(() => ({})), px = lite ? 512 : 900, made = new Map(), faces = new Map();
  const rules = (book.boards || []).map(b => ({ ...b, test: new RegExp('^' + b.match.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$') })), house = book.house?.length ? book.house : [{}];
  const load = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(Error('看板圖載入失敗 ' + src)); i.src = new URL(src, url); });
  const cover = (x, i, X, Y, w, h, ax = .5, ay = .5) => { const k = Math.max(w / i.width, h / i.height), a = w / k, b = h / k; x.drawImage(i, (i.width - a) * ax, (i.height - b) * ay, a, b, X, Y, w, h); };
  const text = (x, t, X, Y, size, color, weight = 700, most = 1e4, gap = 0) => { x.font = `${weight} ${size}px ${FONT}`; if ('letterSpacing' in x) x.letterSpacing = gap + 'px'; let w = x.measureText(t).width; if (w > most) { x.font = `${weight} ${size * most / w}px ${FONT}`; w = most; } x.fillStyle = color; x.fillText(t, X, Y); if ('letterSpacing' in x) x.letterSpacing = '0px'; return w; };
  // 站牌樣子的軌島海報：上面是畫面，下面白底黑字的站名，一條色帶
  function poster(x, w, h, kind, o, img) {
    const wide = kind === 'wide', bar = Math.round(wide ? h * .24 : w * (kind === 'pillar' ? .5 : .4)), top = h - bar, u = wide ? h * .24 : bar;
    x.fillStyle = '#1b4d5c'; x.fillRect(0, 0, w, h); if (img) cover(x, img, 0, 0, w, top, o.x ?? .5, o.y ?? .5);
    x.fillStyle = '#fdfcf7'; x.fillRect(0, top, w, bar); x.fillStyle = o.color || '#0f7a5a'; x.fillRect(0, top, w, Math.max(3, u * .07));
    x.textBaseline = 'middle'; x.textAlign = 'left'; const pad = u * .26;
    if (wide) { const a = text(x, o.title || '軌島', pad, top + u * .54, u * .5, '#17202a', 800); text(x, o.line || '一張會動的台灣鐵道地圖', pad * 2 + a, top + u * .56, u * .24, '#40505c', 500, w - a - pad * 3 - u * 1.5); x.textAlign = 'right'; text(x, '軌島', w - pad, top + u * .42, u * .27, '#17202a', 800); text(x, 'railisland.tw', w - pad, top + u * .72, u * .15, '#40505c', 500); }
    else { text(x, o.title || '軌島', pad, top + u * .34, u * .3, '#17202a', 800, w - pad * 2); text(x, o.line || '一張會動的台灣鐵道地圖', pad, top + u * .6, u * .125, '#40505c', 500, w - pad * 2); text(x, '軌島 railisland.tw', pad, top + u * .82, u * .1, '#7a868e', 600, w - pad * 2); }
  }
  function draw(tex, kind, o, plain) {
    const c = tex.image, x = c.getContext('2d'); const paint = img => { if (plain) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); if (img) cover(x, img, 0, 0, c.width, c.height); } else poster(x, c.width, c.height, kind, o, img); tex.needsUpdate = true; };
    paint(null); const src = o[kind] || o.img; if (src) load(src).then(paint).catch(e => console.warn('[月台] 看板', e.message));
  }
  function art(kind, o, plain) {
    const key = kind + JSON.stringify(o); if (made.has(key)) return made.get(key);
    const r = RATIO[kind], c = document.createElement('canvas'); c.width = Math.round(r > 1 ? px : px * .8 * r); c.height = Math.round(c.width / r); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = new T.MeshBasicMaterial({ map: t, toneMapped: false }); m.name = 'concourse ad'; made.set(key, m); draw(t, kind, o, plain); return m;
  }
  let n = [...(info.code || info.name)].reduce((a, c) => a + c.charCodeAt(0), 0);
  const order = { wide: 0, tall: 1, pillar: 2, screen: 3 };
  return {
    face(slot) { const r = rules.find(r => r.test.test(slot.id)), m = r ? art(slot.kind, { img: r.img, [slot.kind]: r[slot.kind] }, true) : art(slot.kind, house[(n++ + order[slot.kind]) % house.length], false); faces.set(slot.id, slot); return m; },
    set(id, img) { const s = faces.get(id); if (!s?.mesh) return false; s.mesh.material = art(s.kind, { img }, true); return true; },
    dispose() { for (const m of made.values()) { m.map.dispose(); m.dispose(); } }
  };
}
