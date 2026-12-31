// 選車卡上的小圖：把車庫的車模（雪橇用地圖的）各拍一張側前方，存成 drive/img/train/<車>.webp（透明底）。換了車模就重跑。
// NODE_PATH=<有 playwright 的 node_modules> node scripts/build_drive_thumbs.mjs <已經開著的站，例 http://127.0.0.1:9612> [只拍這幾款…]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'drive/img/train'), [site, ...only] = process.argv.slice(2);
const { chromium } = createRequire(path.join(process.env.NODE_PATH ?? ROOT, 'x.js'))('playwright');
const { VEHICLES } = await import(path.join(ROOT, 'drive/data/vehicles.js'));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'rail-3d/assets/blender-map-v1/manifest.json')));
const own = (id) => fs.existsSync(path.join(ROOT, `rail-3d/assets/garage-blender-v1/${id}.json`));
const { XMAS_SLEIGH, assembleFormation } = await import(path.join(ROOT, 'rail-3d/integration/formations.js'));
// 山海號、平原號在地圖上就是鳴日號那組車（rail-3d/integration/formations.js），拍同一台機車
const SAME = { shanhai: 'mingri', pingyuan: 'mingri' };
// 雪橇用地圖的模型，照地圖的間距排好；鹿腳是另一塊，跟鹿身放同一個位置
const sleigh = () => {
  const spot = ({ mesh, offsetM, bodyShiftM }) => { const { min, max } = manifest.meshes[mesh]; return offsetM + bodyShiftM - (min[0] + max[0]) / 2; };
  const [team, sled] = assembleFormation(XMAS_SLEIGH, manifest).parts;
  return [[team.mesh, spot(team)], ['xmas-sleigh-legs-0', spot(team)], [sled.mesh, spot(sled)]].map(([id, x]) => [id, manifest.meshes[id], x]);
};
// CR381A 的車模還沒匯入車庫：在分支 claude/tw-fleet-classics 的 tw-classics-v1，大檔要用那邊的 build_tw.py 重建。要重拍就設 CR381A=<放 c381a.model.json 的資料夾>
const guest = process.env.CR381A;
// 這款車由哪幾塊模型組成：[模型, 地圖模型的資料, 擺在哪]。沒有外觀模型的回 null
const partsOf = (id) => id === 'xmas-sleigh' ? sleigh() : own(SAME[id] ?? id) || (guest && id === 'cr381a') ? [[SAME[id] ?? id]] : manifest.meshes[id] ? [[id, manifest.meshes[id]]] : null;
const PAGE = `<!doctype html><canvas id="c"></canvas><script type="module">
import * as THREE from '/rail-3d/vendor/three.module.js';
import { loadGarageModel } from '/rail-3d/garage-model.js';
const W = 520, H = 220, r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(2); r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, W / H, 1, 400); cam.up.set(0, 0, 1);
scene.add(new THREE.HemisphereLight('#eef4ff', '#a39a80', 1.9));
for (const [color, power, at] of [['#fff5e6', 3.1, [9, -10, 14]], ['#d7e8ff', 1.4, [12, 6, 6]]]) { const l = new THREE.DirectionalLight(color, power); l.position.set(...at); scene.add(l); }
const studio = new THREE.Scene(); studio.background = new THREE.Color(.34, .38, .42);
for (const [at, size, k] of [[[9, -8, 11], [8, 3], 4.8], [[-9, 5, 7], [7, 4], 2.8], [[0, 1, 14], [9, 5], 3.6]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 1); studio.add(m); }
scene.environment = new THREE.PMREMGenerator(r).fromScene(studio, .07, .1, 60).texture;
window.shoot = async (parts) => {
  const all = [], car = new THREE.Group(), whole = new THREE.Box3();
  for (const [id, meta] of parts) all.push(await loadGarageModel(id, undefined, meta));   // 一塊一塊載，重跑才會逐位元一樣
  all.forEach((a, i) => { const m = new THREE.Mesh(a.geometry, a.materials); m.position.x = parts[i][2] ?? 0; car.add(m); whole.union(a.geometry.boundingBox.clone().translate(m.position)); });
  const mid = whole.getCenter(new THREE.Vector3()), size = whole.getSize(new THREE.Vector3()); car.position.set(-mid.x, -mid.y, -whole.min.z); scene.add(car); car.updateMatrixWorld();
  // 車頭朝右前方；整台塞進畫面，底下對齊，每款看起來一樣大的是車高，不是車長
  const { x: L, y: B, z: Z } = size, yaw = 57 * Math.PI / 180, dir = new THREE.Vector3(Math.sin(yaw) * .82, -Math.cos(yaw), .24).normalize(), corners = [];
  for (const x of [-L / 2, L / 2]) for (const y of [-B / 2, B / 2]) for (const z of [0, Z]) corners.push(new THREE.Vector3(x, y, z));
  const aim = new THREE.Vector3(0, 0, Z * .5); let d = 200, box;
  for (let i = 0; i < 40; i++) {
    cam.position.copy(aim).addScaledVector(dir, d); cam.lookAt(aim); cam.updateMatrixWorld(); box = new THREE.Box2();
    for (const p of corners) box.expandByPoint(new THREE.Vector2().copy(p.clone().project(cam)));
    const mid = box.getCenter(new THREE.Vector2()), right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), k = d * Math.tan(8 * Math.PI / 180);
    aim.addScaledVector(right, mid.x * k * W / H).addScaledVector(up, mid.y * k); const s = box.getSize(new THREE.Vector2()); d *= Math.max(s.x, s.y) / 1.93;
  }
  r.render(scene, cam); scene.remove(car); const url = c.toDataURL('image/webp', .86); all.forEach((a) => a.dispose()); return url;
};
window.ok = true;
</script>`;
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true }), page = await b.newPage();
await page.route('**/drive/__thumbs', (q) => q.fulfill({ contentType: 'text/html', body: PAGE }));
if (guest) {
  const meta = JSON.parse(fs.readFileSync(path.join(guest, 'c381a.model.json'))), body = gzipSync(fs.readFileSync(path.join(guest, meta.mesh.file))); meta.mesh.file = 'cr381a.bin.gz';
  await page.route('**/garage-blender-v1/cr381a.*', (q) => q.fulfill(q.request().url().endsWith('.json') ? { json: meta } : { body }));
}
await page.goto(`${site}/drive/__thumbs`); await page.waitForFunction(() => window.ok);
let bytes = 0, missing = [];
for (const v of [...VEHICLES, { id: 'tschitachiq' }, { id: 'tscdiemaw' }]) {   // 橋頭塗裝的日立、烏樹林塗裝的德馬不是另一款車，只多拍一張
  if (only.length && !only.includes(v.id)) continue;
  const parts = partsOf(v.id);
  if (!parts) { missing.push(v.id); continue; }   // 沒有外觀模型的不放圖
  const url = await page.evaluate((parts) => window.shoot(parts), parts), data = Buffer.from(url.split(',')[1], 'base64');
  fs.writeFileSync(path.join(OUT, `${v.id}.webp`), data); bytes += data.length;
}
await b.close();
console.log(`${(bytes / 1024).toFixed(0)} KB；沒拍：${missing.join('、') || '無'}`);
