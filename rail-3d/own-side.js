// 自己設計的車的側面小圖：現成的車用 livery-paint.js 的 drawTrain 畫，自己設計的車體沒有現成輪廓，直接把車體從側面拍下來。
import { tailor } from './train-dress.js';
import { unpack } from './train-spec.js';

const LANE = 3.9, ROW = 9;                            // 一列圖的高度（公尺）；一排最多幾節
/** T 是呼叫端的 three；most：只畫前幾節。排不下就換行 */
export function drawSide(T, canvas, design, most = 0) {
  const { buildTrain } = tailor(T), W = canvas.clientWidth || 316, dpr = Math.min(3, devicePixelRatio || 1), train = buildTrain(unpack(design), { lod: 1, most: most || undefined }), rows = [];
  train.items.forEach((it, i) => { const n = Math.ceil(train.items.length / Math.ceil(train.items.length / ROW)); (rows[i / n | 0] ??= []).push(it); });
  const span = r => r[0].x + r[0].c.L / 2 - r.at(-1).x + r.at(-1).c.L / 2 + .3, wide = Math.max(...rows.map(span)), H = Math.round(W * LANE / wide), scene = new T.Scene(), cam = new T.OrthographicCamera(-wide / 2, wide / 2, LANE / 2, -LANE / 2, .1, 80), shot = document.createElement('canvas');
  const r = new T.WebGLRenderer({ canvas: shot, antialias: true, alpha: true, preserveDrawingBuffer: true }), sun = new T.DirectionalLight('#fff', 2.6); r.setPixelRatio(1); r.setSize(W * dpr, H * dpr, false);
  sun.position.set(4, 12, 11); scene.add(new T.HemisphereLight('#fff', '#a59c88', 2), sun, train.root);
  for (const it of train.items) for (const m of it.c.materials) { m.metalness = Math.min(m.metalness, .1); m.clearcoat = 0; }   // 沒有環境可以反射，金屬會變黑
  canvas.width = W * dpr; canvas.height = H * dpr * rows.length; canvas.style.height = H * rows.length + 'px';
  const g = canvas.getContext('2d'); cam.up.set(0, 0, 1);
  rows.forEach((row, k) => { const x = row[0].x + row[0].c.L / 2 + .15 - wide / 2; cam.position.set(x, 40, LANE / 2 + train.items[0].c.geometry.boundingBox.min.z - .1); cam.lookAt(x, 0, cam.position.z); r.render(scene, cam); g.drawImage(shot, 0, k * H * dpr); });
  train.dispose(); r.dispose(); r.forceContextLoss();
}
