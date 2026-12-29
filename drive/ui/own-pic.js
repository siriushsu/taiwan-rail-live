// 選單上自製列車的小圖。原廠樣子的用現成那張；換過塗裝的畫側面；車體也是自己設計的，照現成那些圖的鏡位（scripts/build_drive_thumbs.mjs）拍一張。
import { h } from './menu.js';
import { carsOf } from '../core/consist.js';

const W = 520, H = 220, made = new Map();
let line = Promise.resolve(), studio = null, waiting = 0;

function open(T, { tailor }, { unpack }) {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(), room = new T.Scene(), cam = new T.PerspectiveCamera(16, W / H, 1, 400), gen = new T.PMREMGenerator(r);
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(W, H, false); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
  cam.up.set(0, 0, 1); room.background = new T.Color(.34, .38, .42); scene.add(new T.HemisphereLight('#eef4ff', '#a39a80', 1.9));
  for (const [color, power, at] of [['#fff5e6', 3.1, [9, -10, 14]], ['#d7e8ff', 1.4, [12, 6, 6]]]) { const l = new T.DirectionalLight(color, power); l.position.set(...at); scene.add(l); }
  for (const [at, size, k] of [[[9, -8, 11], [8, 3], 4.8], [[-9, 5, 7], [7, 4], 2.8], [[0, 1, 14], [9, 5], 3.6]]) { const m = new T.Mesh(new T.PlaneGeometry(...size), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 1); room.add(m); }
  scene.environment = gen.fromScene(room, .07, .1, 60).texture; gen.dispose();
  const { buildTrain } = tailor(T);
  return {
    // 車頭朝右前方；整台塞進畫面，底下對齊
    shoot(design) {
      const train = buildTrain(unpack(design), { most: 1 }), box = new T.Box3().setFromObject(train.root), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), corners = [];
      train.root.position.set(-mid.x, -mid.y, -box.min.z); scene.add(train.root); train.root.updateMatrixWorld(true);
      for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [0, 1]) corners.push(new T.Vector3(x * size.x, y * size.y, z * size.z));
      const yaw = 57 * Math.PI / 180, dir = new T.Vector3(Math.sin(yaw) * .82, -Math.cos(yaw), .24).normalize(), aim = new T.Vector3(0, 0, size.z * .5); let d = 200;
      for (let i = 0; i < 40; i++) {
        cam.position.copy(aim).addScaledVector(dir, d); cam.lookAt(aim); cam.updateMatrixWorld();
        const seen = new T.Box2(); for (const p of corners) { const q = p.clone().project(cam); seen.expandByPoint(new T.Vector2(q.x, q.y)); }
        const c = seen.getCenter(new T.Vector2()), s = seen.getSize(new T.Vector2()), k = d * Math.tan(8 * Math.PI / 180);
        aim.addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), c.x * k * W / H).addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), c.y * k); d *= Math.max(s.x, s.y) / 1.93;
      }
      r.render(scene, cam); scene.remove(train.root); train.dispose();
      return r.domElement.toDataURL('image/webp', .86);
    },
    close() { scene.environment.dispose(); r.dispose(); r.forceContextLoss(); },
  };
}
async function draw({ design, modelId }) {
  if (design.body) {
    studio ??= open(...await Promise.all([import('../../ride/tra/runtime/three.js'), import('../../rail-3d/train-dress.js'), import('../../rail-3d/train-spec.js')]));
    return studio.shoot(design);
  }
  const { drawTrain } = await import('../../rail-3d/livery-paint.js'), c = document.createElement('canvas');
  drawTrain(c, { ...design, model: modelId }, carsOf({ modelId, design }).slice(0, 3), 260, 90);
  return c.toDataURL();
}
/** 一台一台拍，拍完最後一台就把顯示卡的記憶體還回去；同一個樣子只拍一次 */
function shot(mine) {
  const key = JSON.stringify([mine.modelId, mine.design]);
  if (!made.has(key)) {
    waiting++;
    made.set(key, line = line.then(() => new Promise((done) => setTimeout(done))).then(() => draw(mine)).catch((e) => (console.warn('own-pic', e), null)).finally(() => { if (!--waiting && studio) { studio.close(); studio = null; } }));
  }
  return made.get(key);
}

const stock = (id) => `img/train/${id}.webp`;
export function ownPicture({ mine }) {
  const d = mine.design, plain = !d || !d.body && !d.pattern && !Object.keys(d.paint ?? {}).length, img = h('img', { class: `dm-pic${plain ? '' : d.body ? ' dm-pic-own' : ' dm-pic-side'}`, alt: '', width: W, height: H, ...(plain && { src: stock(mine.modelId) }) });
  if (!plain) shot(mine).then((url) => { if (!url) img.classList.remove('dm-pic-side', 'dm-pic-own'); img.src = url ?? stock(mine.modelId); });
  return img;
}
