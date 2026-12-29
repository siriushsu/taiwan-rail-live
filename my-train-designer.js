// 機務段的「自己設計一列」：選車頭、車身、塗裝、編組與標誌，右邊每一張小圖都是現在這列換上去的樣子。點到才載入。
// 車體在 rail-3d/train-body.js，有哪些樣子、怎麼搭配在 rail-3d/train-spec.js。存檔走 ctx.host，改一下就存一次；標誌那一頁跟現成車款共用 my-train-workshop.js。
import * as T from './rail-3d/vendor/three.module.js';
import { createStudio } from './rail-3d/garage-shade.js';
import { finishMaterial } from './rail-3d/garage-finish.js';
import { PATTERNS, swatch } from './rail-3d/livery-paint.js';
import { COLORS, SETS, STYLES } from './rail-3d/livery-styles.js';
import { tailor } from './rail-3d/train-dress.js';
import { AREAS, BASE, CAB, CARS, CHINS, DECKS, FORMS, LAMPS, LONGEST, NOSES, RANGE, SKINS, TONES, TOYS, WINDOWS, belts, cabOf, fast, hooded, loft, masks, modelFor, noses, only, pack, panes, tidy, unpack } from './rail-3d/train-spec.js';
import { vehicleOf } from './drive/core/consist.js';
import { createCabin } from './my-train-cabin.js';

const { buildTrain, lettering, badge } = tailor(T, finishMaterial);
const { min, max, abs, sin, cos, PI } = Math, clamp = (v, a, b) => min(b, max(a, v)), copy = v => JSON.parse(JSON.stringify(v));
// ── 從哪一種車開始：每一種都是一類車的共同長相，不照某一款畫 ──
const P = (body, band, roof, face, more = {}) => ({ body, band, roof, face, second: '#F2EEDC', line: null, skirt: '#5F6569', door: 'body', seat: '#35618E', ...more });
export const STARTS = [
  ['近郊通勤', { skin: 'steel', beltH: .30, paint: P('#C3C9CC', '#8DC63F', '#B4BCBF', '#1A1E21') }],
  ['海岸特急', { cab: { tone: 'teal', grip: 'pistol' }, nose: 'arc', lamp: 'eye', mask: 'glass', win: 'ribbon', doors: 2, leaves: 1, L: 9.6, H: 3.4, belt: 'smile', chin: 'cover', skirt: true, cars: ['seat', 'diner', 'view'], paint: P('#F1F2EF', '#3E9AA8', '#B4BCBF', '#232E48', { seat: '#2E7F8C' }) }],
  ['山線特急', { cab: { desk: 'wide', dash: 'mix', tone: 'red', chair: 'high' }, nose: 'rake', lamp: 'bar', win: 'big', doors: 2, leaves: 1, L: 9.6, H: 3.4, belt: 'none', chin: 'cover', skirt: true, pattern: 1, cars: ['view', 'view'], paint: P('#F2EEDC', 'body', '#4A5054', '#2F5D50', { second: '#2F5D50', line: '#D2AC48', seat: '#A8553A' }) }],
  ['高速列車', { rail: 'hsr', nose: 'long', lamp: 'pod', mask: 'glass', win: 'small', doors: 2, leaves: 1, L: 9.6, H: 3.3, beltH: .18, beltZ: 1.5, chin: 'cover', skirt: true, cars: ['seat', 'seat', 'seat'], paint: P('#F1F2EF', '#1E6EC4', '#F1F2EF', '#1A1E21', { seat: '#4E5F78' }) }],
  ['普通車', { nose: 'flat', lamp: 'round', pane: 'two', mask: 'none', doors: 2, leaves: 1, section: 'round', belt: 'none', topLamp: true, chin: 'open', pattern: 6, cars: ['seat', 'seat'], paint: P('#1E6EC4', 'body', '#A9AFB1', '#1E6EC4', { second: '#F1F2EF', seat: '#2F6B4F' }) }],
  ['支線柴油車', { nose: 'knee', lamp: 'round', pane: 'two', mask: 'none', doors: 2, leaves: 1, L: 8, ac: 1, power: 'diesel', belt: 'vee', beltH: .22, chin: 'guard', cars: [], paint: P('#F2EEDC', '#D42A35', '#8E9396', '#D42A35', { seat: '#2F6B4F' }) }],
  ['機車頭列車', { kind: 'loco', nose: 'knee', lamp: 'round', pane: 'two', mask: 'none', doors: 2, leaves: 1, topLamp: true, belt: 'vee', chin: 'guard', cars: ['bag', 'seat', 'seat'], paint: P('#EC7838', '#F2EEDC', '#B4BCBF', '#1A1E21') }],
  ['夜行寢台', { cab: { dash: 'dome', face: 'cream', tone: 'wood', grip: 'wood', glow: 'amber', toys: ['watch'] }, kind: 'loco', nose: 'round', lamp: 'round', pane: 'two', mask: 'none', doors: 1, leaves: 1, section: 'round', topLamp: true, belt: 'none', pattern: 9, chin: 'guard', cars: ['sleep', 'sleep', 'view'], paint: P('#232E48', 'body', '#4A5054', '#1A1E21', { second: '#D2AC48', seat: '#7A2B38' }) }],
  ['雙層區間車', { cab: { desk: 'wide', dash: 'screens', tone: 'teal', chair: 'high' }, deck: 2, nose: 'brow', doors: 2, chin: 'cover', beltH: .2, L: 9.4, cars: ['dbl', 'dbl'], paint: P('#3E9AA8', '#F2EEDC', '#4A5054', '#1A1E21') }, 1],
  ['雙層高速列車', { rail: 'hsr', deck: 2, nose: 'short', lamp: 'eye', mask: 'glass', win: 'small', doors: 1, leaves: 1, L: 9.6, chin: 'cover', skirt: true, beltH: .3, beltZ: 1.5, cars: ['dbl', 'dbl', 'dbl'], paint: P('#C3C9CC', '#232E48', '#8E9396', '#1A1E21') }, 1],
  ['機車頭拉雙層車', { cab: { desk: 'wide', dash: 'mix', tone: 'grey', chair: 'high' }, kind: 'loco', nose: 'knee', lamp: 'bar', mask: 'glass', doors: 2, chin: 'buffer', beltH: .26, cars: ['dbl', 'dbl', 'dbl'], paint: P('#D42A35', '#F1F2EF', '#5F6569', '#1A1E21') }, 1],
  ['大圓窗柴聯車', { nose: 'bubble', lamp: 'bar', win: 'big', doors: 2, power: 'diesel', L: 8.6, chin: 'cover', cars: ['seat'], paint: P('#F1F2EF', '#8DC63F', '#4A5054', '#1A1E21') }, 1],
  ['粗框車頭', { nose: 'flat', mask: 'ring', pane: 'door', lamp: 'bar', win: 'ribbon', doors: 2, leaves: 1, power: 'diesel', belt: 'none', cars: ['seat'], paint: P('#F1F2EF', '#232E48', '#8E9396', '#1A1E21') }, 1],
  ['展望室特急', { cab: { desk: 'flat', dash: 'dome', face: 'white', tone: 'wood', grip: 'wood' }, nose: 'lounge', lamp: 'round', mask: 'glass', win: 'big', doors: 2, leaves: 1, L: 9.6, belt: 'none', chin: 'cover', pattern: 1, cars: ['diner', 'seat'], paint: P('#F2EEDC', 'body', '#8E9396', '#7A2B30', { second: '#7A2B30', seat: '#A8553A' }) }, 1],
  ['高山電力機車', { kind: 'loco', form: 'croc', topLamp: true, belt: 'wrap', chin: 'buffer', doors: 2, leaves: 1, win: 'big', cars: ['seat', 'dome', 'tail'], paint: P('#2F5D50', '#D2AC48', '#8E9396', '#1A1E21', { seat: '#8C3B32' }) }, 1],
  ['觀光柴油機車', { cab: { tone: 'wood', face: 'cream', grip: 'wood', glow: 'amber' }, kind: 'loco', form: 'center', power: 'diesel', topLamp: true, belt: 'wrap', chin: 'buffer', doors: 1, leaves: 1, win: 'tall', cars: ['open', 'view', 'open', 'tail'], paint: P('#D42A35', '#F2EEDC', '#8E9396', '#1A1E21') }, 1],
].map(([name, d, land = 0]) => ({ name, land, d: tidy({ ...BASE, ...d }) }));
// ── 整套駕駛室：先挑一套，再一樣一樣換。機車頭的把手固定是電門加兩支軔閥，套上去不變 ──
const KITS = [
  ['圓錶老車', { desk: 'flat', dash: 'dials', face: 'cream', stick: 'two', grip: 'pistol', chair: 'plain', tone: 'sand', glow: 'amber', toys: ['watch', 'card'] }],
  ['通勤電車', { desk: 'flat', dash: 'mix', face: 'black', stick: 'two', grip: 'bar', chair: 'plain', tone: 'grey', glow: 'white', toys: ['cup'] }],
  ['高速列車', { desk: 'wrap', dash: 'glass', face: 'black', stick: 'set', grip: 'bar', chair: 'high', tone: 'dark', glow: 'white', toys: [] }],
  ['特急列車', { desk: 'wrap', dash: 'screens', face: 'black', stick: 'set', grip: 'pistol', chair: 'high', tone: 'teal', glow: 'blue', toys: ['charm'] }],
  ['歐洲寬台', { desk: 'wide', dash: 'dome', face: 'white', stick: 'two', grip: 'ball', chair: 'high', tone: 'mint', glow: 'white', toys: ['plant'] }],
  ['單把手', { desk: 'wide', dash: 'screens', face: 'black', stick: 'one', grip: 'bar', chair: 'high', tone: 'red', glow: 'amber', toys: ['cup', 'cat'] }],
  ['站著開的機車', { desk: 'stand', dash: 'dials', face: 'white', stick: 'two', grip: 'ball', chair: 'round', tone: 'mint', glow: 'green', toys: ['watch'] }],
  ['木紋觀光車', { desk: 'flat', dash: 'dome', face: 'cream', stick: 'two', grip: 'wood', chair: 'round', tone: 'wood', glow: 'amber', toys: ['watch', 'plant'] }],
];
const LANDS = ['台灣、日本', '歐洲'], TABS = [['start', '範本'], ['head', '車頭'], ['body', '車身'], ['paint', '塗裝'], ['cars', '編組'], ['cab', '駕駛室'], ['sign', '標誌']];
const TURNS = [['front', '正面'], ['side', '側面'], ['back', '後面'], ['top', '車頂']];
const HEAD = ['nose', 'rake', 'bow', 'pane', 'mask', 'lamp', 'topLamp', 'chin'], SIDE = ['win', 'doors', 'leaves', 'deck', 'section', 'skin', 'skirt', 'ac', 'power', 'form', 'L', 'H', 'seat'], SPOT = { seat: 'seat', face: 'mask', skirt: 'skirt' };   // SPOT：上色的那一區在哪裡
const SOFT = Object.keys(CARS).filter(t => !['sleep', 'bag', 'open'].includes(t));   // 有座椅可以換色的車廂
const NUMBER = ['doors', 'leaves', 'ac', 'deck'], NOLINE = [3, 9, 16];   // 漸層、細線、圓點沒有描邊
const PARTS = { dbody: 'body', droof: 'roof', dface: 'face', dband: 'band', ddoor: 'door', dskirt: 'skirt', cseat: 'seat' };
/** 新的一列從這個樣子開始 */
export const firstDesign = () => ({ design: pack(STARTS[0].d), modelId: modelFor(STARTS[0].d) });

// ── 攝影棚：大畫面跟小圖各一個 ──
function studio(canvas, ratio, shadow) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(ratio); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = !!shadow; r.shadowMap.type = T.PCFSoftShadowMap;
  const s = new T.Scene(), env = createStudio(r); s.environment = env.texture; s.add(new T.HemisphereLight('#e6efff', '#938670', 1.75));
  const key = new T.DirectionalLight('#fff5e6', 3); key.position.set(9, -12, 18); key.castShadow = !!shadow; key.shadow.mapSize.set(shadow || 1, shadow || 1); key.shadow.bias = -.0002; key.shadow.normalBias = .03; s.add(key, key.target); const fill = new T.DirectionalLight('#d7e8ff', 1.5); fill.position.set(-7, 5, 8); s.add(fill);
  return { r, s, key, dispose() { s.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); }); env.dispose?.(); r.dispose(); r.forceContextLoss(); } };
}
function track() {
  const g = new T.Group(), mk = (color, geo, x, y, z) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: .9 })); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; };
  mk('#CFCFC2', new T.PlaneGeometry(600, 600), 0, 0, -.42); mk('#98968A', new T.BoxGeometry(400, 4.4, .16), 0, 0, -.33);
  const ties = new T.InstancedMesh(new T.BoxGeometry(.26, 3.0, .12), new T.MeshStandardMaterial({ color: '#B9B7AA', roughness: .95 }), 440), m4 = new T.Matrix4(); ties.receiveShadow = true; for (let i = 0; i < 440; i++) ties.setMatrixAt(i, m4.makeTranslation((i - 220) * .72, 0, -.21)); g.add(ties);
  for (const y of [-.99, .99]) mk('#8A6A55', new T.BoxGeometry(400, .10, .15), 0, y, -.075).material.metalness = .4;
  return g;
}

/** ctx：機務段給的 { host, tr, esc, dialog, lite, closeIcon, row, fresh, markImage, makeSign, onClose }。row() 是這一股，fresh() 重讀存檔再回傳這一股 */
export function openDesigner(ctx) {
  const { host, tr, esc, lite } = ctx, id = ctx.row().id, root = document.createElement('div');
  root.className = 'td'; root.innerHTML = `<canvas class="td-gl" aria-label="${esc(tr('你設計的列車，可以轉、移動、拉近，點車體選要改的地方'))}"></canvas><div class="td-view" role="group" aria-label="${esc(tr('看哪裡'))}"></div>
    <p class="td-hint"></p><section class="md-frame design on" aria-label="${esc(tr('設計'))}"></section>`;
  ctx.dialog.append(root);
  const $ = s => root.querySelector(s), frame = $('.md-frame'), canvas = $('.td-gl');
  let d = unpack(ctx.row().design), tab = 'start', land = 0, group = 0, area = 'body', at = 0, trial = null, steelWas = null, past = [], closed = false;
  const snap = () => { const r = ctx.fresh(); return { design: r.design, name: r.name, look: r.look }; };
  let last = snap();
  /** 排在高鐵上的車只能留在高鐵 */
  const bound = () => !ctx.row().parked && ctx.row().modelId === '700t';

  // ── 舞台 ──
  const main = studio(canvas, min(lite ? 1.5 : 2, devicePixelRatio || 1), lite ? 0 : 2048), cam = new T.PerspectiveCamera(26, 1, .5, 400); cam.up.set(0, 0, 1);
  main.s.add(track()); main.s.fog = new T.Fog('#dfe1d6', 60, 150); main.s.background = new T.Color('#dfe1d6');
  let train = null, letters = null, plate = null, moved = false, focusAt = 0;
  const look = { a: -.62, e: .17, dist: 17, x: 0, y: 0, z: 1.75 }, want = { ...look }, eye = { zoom: 1, whole: false };
  // 選到的那一節：地上框起來
  const mark = new T.Group(), ink = new T.MeshBasicMaterial({ color: '#2A4A73' }); for (let i = 0; i < 4; i++) mark.add(new T.Mesh(new T.BoxGeometry(1, 1, .05), ink)); mark.visible = false; main.s.add(mark); let blink = 0;
  function ring(i, stay) {
    const it = train.items[i], l = it.c.L + .2, w = 5.2; [[0, w / 2, l, .09], [0, -w / 2, l, .09], [l / 2, 0, .09, w + .09], [-l / 2, 0, .09, w + .09]].forEach(([x, y, a, b], k) => { const m = mark.children[k]; m.position.set(x, y, 0); m.scale.set(a, b, 1); });
    mark.position.set(it.x, 0, -.21); mark.visible = true; clearTimeout(blink); if (!stay) blink = setTimeout(() => { if (closed) return; mark.visible = tab === 'cars'; if (tab === 'cars') ring(at, true); wake(); }, 1300); wake();
  }
  /** 這個設定改的是哪一節：機車頭拉的客車，門窗要看客車 */
  function whichCar(key) {
    const find = f => { const i = train.items.findIndex((q, k) => k && f(q.type)); return i < 0 ? 0 : i; };
    if (key === 'power') { const i = train.items.findIndex(q => q.panto); return d.kind === 'loco' || d.power !== 'wire' || i < 0 ? 0 : i; }
    if (d.kind !== 'loco' || ['form', 'L', 'H'].includes(key) || key === 'section' && !hooded(d)) return 0;
    if (['win', 'doors', 'deck'].includes(key)) return find(t => ['seat', 'dbl'].includes(t));
    if (key === 'seat') return find(t => SOFT.includes(t));
    return ['leaves', 'ac', 'skin', 'skirt', 'section'].includes(key) ? find(t => CARS[t] && t !== 'open') : 0;
  }
  // ── 駕駛室：點到那一頁才載入，跟列車輪流用同一張畫布 ──
  let cabin = null, cabinState = ''; const seated = () => tab === 'cab' && !!cabin?.ready;
  const cabFor = x => vehicleOf({ modelId: modelFor(x), design: pack(x), name: ctx.row().name }).cab;   // 跟開出去坐的是同一間
  async function enter() {
    if (cabinState === 'wait') return; if (cabin) { if (await cabin.show(cabFor(d))) wake(); return; } cabinState = 'wait';
    try { cabin = await createCabin(main.r, tiny.r); cabinState = ''; if (closed) { cabin.dispose(); return; } await cabin.show(cabFor(d)); if (tab === 'cab') draw(); }
    catch (e) { console.warn('[designer] cab', e); cabinState = 'fail'; if (!closed && tab === 'cab') draw(); }
  }
  /** 怎麼看的提示：動過一次就收起來，列車跟駕駛室各提示一次 */
  const told = {}, finger = matchMedia('(pointer:coarse)').matches; function hint() { const inCab = tab === 'cab', el = $('.td-hint'); el.hidden = !!told[inCab] || inCab && !cabin?.ready; el.textContent = tr(inCab ? (finger ? '一指轉頭，兩指拉近' : '拖曳轉頭，滾輪拉近') : finger ? '一指轉動，兩指移動與拉近，點車體選要改的地方' : '左鍵拖曳轉動，右鍵拖曳移動，滾輪拉近，點車體選要改的地方'); }
  const focus = () => (tab === 'cars' ? at : tab === 'body' ? whichCar('win') : 0), front = () => tab === 'head' || tab === 'sign';
  /** 名字、車號、頭牌，加上試色與打到一半的字 */
  function wear() {
    const s = sign.now(ctx.row()), x = trial ? { ...d, paint: { ...d.paint, [trial.area]: trial.hex } } : d;
    train.wear(x); letters.write({ ...s, paint: x.paint, pattern: d.pattern }); plate.show(s.mark ? ctx.markImage(s.mark) : null, s.mark); wake();
  }
  function rebuild(lod = 0) {
    const i = focusAt, x = train?.items[i]?.x; drop(); train = buildTrain(d, { lod }); main.s.add(train.root); const head = train.items[0]; letters = lettering(head.mesh, head.c); plate = badge(head.mesh, head.c.mark); wear();
    at = clamp(at, 0, train.items.length - 1); const q = train.items[i]; if (q && x !== undefined) { want.x += q.x - x; look.x += q.x - x; } if (!moved) aim(false); if (tab === 'cars') ring(at, true); wake();
  }
  function drop() { if (!train) return; main.s.remove(train.root); letters.dispose(); plate.dispose(); train.dispose(); train = null; }
  const fit = l => max(l * .62 / Math.tan(Math.atan(Math.tan(cam.fov * PI / 360) * canvas.clientWidth / canvas.clientHeight)), 13);
  /** 把鏡頭帶到現在這一頁在改的地方。turn＝連方向一起轉 */
  function aim(turn = true) {
    if (!train) return; focusAt = clamp(focus(), 0, train.items.length - 1); const it = train.items[focusAt], whole = eye.whole, tall = it.c.H > 3.8 ? .3 : 0;
    want.x = whole ? train.total * .11 : it.x + (front() ? 2.6 : 0); want.y = 0; want.dist = whole ? fit(train.total * .8) : fit((front() ? 6.6 : 10.4) + tall * 3); want.z = whole ? 1.4 : 1.75 + tall;
    if (turn) { moved = false; eye.zoom = 1; want.e = .17; face(whole ? -1.05 : { head: -.52, sign: -.46, body: -1.24, cars: at === 0 ? -.8 : -1.2 }[tab] ?? -.72); } wake();
  }
  /** 轉到某個方向，走近的那一邊 */
  function face(a) { want.a = a + Math.round((want.a - a) / (2 * PI)) * 2 * PI; }
  /** 改了哪裡就讓那裡看得到。本來就在畫面裡就不動鏡頭，尊重自己調過的視角 */
  function show(key) {
    const head = HEAD.includes(key); if (!head && !SIDE.includes(key)) return; const i = whichCar(key), it = train.items[i], x = it.x + (head ? it.c.L * .42 : 0), spot = new T.Vector3(x, 0, key === 'power' && d.power === 'wire' ? it.c.H + .4 : 1.7);
    place(want); const q = spot.clone().project(cam), ahead = cam.position.x - x > 1 || !head, near = cam.position.distanceTo(spot) < 60, seen = abs(q.x) < .82 && abs(q.y) < .86 && q.z < 1; place(look);
    if (seen && ahead && near) return; focusAt = i; want.x = it.x + (head ? 2.6 : 0); want.y = 0; want.z = 1.75; eye.whole = false; eye.zoom = 1; want.dist = fit(head ? 6.6 : 10.4); if (!ahead) face(-.52); else if (!head && abs(sin(want.a)) < .35) face(-1.24); wake();
  }
  let frames = 0; function wake() { if (!frames && !closed) requestAnimationFrame(tick); frames = 40; }
  function tick() {
    if (closed) return; if (seated()) { render(); requestAnimationFrame(tick); return; } let far = 0; for (const k of Object.keys(want)) { const g = want[k] - look[k]; look[k] += g * .16; far = max(far, abs(g)); }
    render(); frames = far > .002 ? 20 : frames - 1; if (frames > 0) requestAnimationFrame(tick); else frames = 0;
  }
  function render() {
    if (seated() !== wide) size(); if (wide && cabin.draw(...room)) return;
    const r = place(look), half = clamp(r * .5, 8, 30); main.s.fog.near = r * 1.7; main.s.fog.far = r * 4.5; main.key.target.position.set(look.x, 0, 0); main.key.position.set(look.x + 9, -12, 18);
    if (!lite) { Object.assign(main.key.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 60 }); main.key.shadow.camera.updateProjectionMatrix(); } main.r.render(main.s, cam);
  }
  /** 把相機放到某個視角。貼近地面時不鑽進地裡，靠近時不鑽進車裡 */
  function place(v) {
    let r = clamp(v.dist * eye.zoom, 3.4, 190), p; const e = max(v.e, Math.asin(clamp((.10 - v.z) / r, -1, 1))), c = cos(e), spot = q => [v.x + cos(v.a) * q * c, v.y + sin(v.a) * q * c, v.z + sin(e) * q];
    for (let k = 0; k < 60; k++) { p = spot(r); if (!train?.items.some(it => abs(p[0] - it.x) < it.c.L / 2 + .55 && abs(p[1]) < 2.0 && p[2] < it.c.H + .8)) break; r += .3; }
    cam.position.set(...p); cam.lookAt(v.x, v.y, v.z); cam.updateMatrixWorld(); return r;
  }
  let wide = false, room = [1, 1, 1, 1];   // 看駕駛室時畫面鋪到面板底下，中心還是留在露出來的那一塊
  function size() {
    const box = root.getBoundingClientRect(), f = frame.getBoundingClientRect(), under = f.width > box.width * .8, w = under ? box.width : f.left - box.left, h = under ? f.top - box.top + 14 : box.height; if (w < 1 || h < 1) return;
    wide = seated(); room = [w, h, wide ? box.width : w, wide && under ? h + 24 : h]; canvas.style.width = room[2] + 'px'; canvas.style.height = room[3] + 'px'; main.r.setSize(room[2], room[3], false); cam.aspect = w / h; cam.updateProjectionMatrix(); $('.td-hint').style.bottom = (under ? f.height + 8 : 16) + 'px'; aim(false);
  }
  const watcher = new ResizeObserver(size);
  // 一指或左鍵拖曳＝轉；兩指或右鍵拖曳＝移動；兩指開合或滾輪＝拉近，往手指的位置靠；點一下車＝選那裡
  const touch = new Map(); let grip = null, tap = null;
  const span = () => train.total / 2 + 8, zoomTo = z => clamp(z, 3.4 / want.dist, max(2.2, fit(train.total) * 1.5 / want.dist));
  function shift(dx, dy) { const k = 2 * want.dist * eye.zoom * Math.tan(cam.fov * PI / 360) / canvas.clientHeight, s = sin(want.a), c = cos(want.a), e = sin(want.e); want.x = clamp(want.x + (dx * s - dy * c * e) * k, -span(), span()); want.y = clamp(want.y + (-dx * c - dy * s * e) * k, -9, 9); want.z = clamp(want.z + dy * cos(want.e) * k, .2, 7); }
  function zoomAt(z, x, y) { const n = zoomTo(z), b = canvas.getBoundingClientRect(), dx = x - b.left - b.width / 2, dy = y - b.top - b.height / 2, k = 1 - n / eye.zoom; shift(-dx * k, -dy * k); eye.zoom = n; }
  function touched() { if (tab !== 'cab') moved = true; told[tab === 'cab'] = true; hint(); wake(); }
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); if (root.contains(document.activeElement)) document.activeElement.blur(); canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); grip = null; tap = touch.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
  canvas.addEventListener('pointermove', e => {
    const p = touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 7) tap = null; touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (tap) return;
    if (seated()) { if (touch.size === 1) cabin.turn(dx, dy); else { const [a, b] = [...touch.values()], q = Math.hypot(a.x - b.x, a.y - b.y); if (grip) cabin.zoom(grip.q / max(20, q)); grip = { q }; } touched(); return; }
    if (touch.size === 1) { if (e.buttons & 6 || e.shiftKey) shift(dx, dy); else { want.a -= dx * .0085; want.e = clamp(want.e + dy * .006, -.22, 1.5); } }
    else { const [a, b] = [...touch.values()], now = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, q: Math.hypot(a.x - b.x, a.y - b.y) }; if (grip) { shift(now.x - grip.x, now.y - grip.y); zoomAt(eye.zoom * grip.q / max(20, now.q), now.x, now.y); } grip = now; }
    touched();
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { touch.delete(e.pointerId); grip = null; if (n === 'pointerup' && tap && performance.now() - tap.t < 500) press(e.clientX, e.clientY); tap = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); const u = e.deltaMode ? 24 : 1; if (seated()) cabin.zoom(Math.exp(clamp(e.deltaY * u, -240, 240) * (e.ctrlKey ? .01 : .0016))); else if (!e.ctrlKey && abs(e.deltaX) > abs(e.deltaY)) shift(-e.deltaX * u, 0); else zoomAt(eye.zoom * Math.exp(clamp(e.deltaY * u, -240, 240) * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); touched(); }, { passive: false });
  /** 點車體：塗裝頁＝選那一塊上色；編組頁＝選那一節；其他頁＝翻到改那個地方的那一頁 */
  const ray = new T.Raycaster();
  function press(x, y) {
    if (tab === 'cab') return;
    const b = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), cam); const hit = ray.intersectObjects(train.root.children, false)[0]; if (!hit) return;
    const i = train.items.findIndex(it => it.mesh === hit.object), it = train.items[i], lx = (hit.point.x - it.x) * (it.turn ? -1 : 1), m = hit.object.material[hit.face.materialIndex]?.name;
    if (tab === 'paint') { area = areas().some(([a]) => a === PARTS[m]) ? PARTS[m] : 'body'; trial = null; wear(); draw(); $('.dd-areas')?.scrollIntoView({ block: 'nearest' }); ring(i); return; }
    if (it.role === 'mid' || tab === 'cars') { tab = 'cars'; at = i; } else { tab = lx > it.c.neck - .1 || d.kind === 'loco' ? 'head' : 'body'; at = 0; }
    const far = eye.whole || abs(it.x - want.x) > it.c.L * .7; if (far) { eye.whole = false; if (moved) { want.x = it.x; want.y = 0; } else aim(); } focusAt = i; draw(); ring(i, tab === 'cars'); wake();
  }

  // ── 小圖：用同一套車體即時畫，遠看版就夠 ──
  const TW = 192, TH = 128, tiny = studio(document.createElement('canvas'), 1, lite ? 0 : 1024), tcam = new T.PerspectiveCamera(22, TW / TH, .5, 200), flat = new T.OrthographicCamera(-1, 1, 1, -1, .5, 100); for (const c of [tcam, flat]) c.up.set(0, 0, 1); Object.assign(tiny.key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
  const SHOT = { nose: [-.86, 13.5, 2.5, 1.85], car: [-.66, 21, .6, 1.75], face: [-.42, 12.5, 3.1, 1.85], low: [-.52, 9.5, 3.9, 1.0], side: [-1.45, 15.5, 0, 1.75], mid: [-1.2, 19, 0, 1.75] };
  let queue = [], timer = 0;
  function shoot(q) {
    const t = buildTrain(q.x, { lod: 1 }), it = t.items[q.pick ?? 0]; if (!q.strip) for (const o of t.items) if (o !== it) t.root.remove(o.mesh); tiny.s.add(t.root); let c = tcam;
    if (q.strip) { const { h, w } = q, half = t.total / 2 + .5, up = half * h / w; tiny.r.setSize(w, h, false); c = flat; Object.assign(flat, { left: -half, right: half, top: up, bottom: -up }); flat.updateProjectionMatrix(); flat.position.set(0, -40, 2.1); flat.lookAt(0, 0, 2.1); tiny.key.castShadow = false; }
    else { const [a, dist, x, z] = SHOT[q.shot]; tiny.r.setSize(TW, TH, false); t.root.position.x = -it.x; tcam.position.set(x + cos(a) * dist, sin(a) * dist, z + dist * .15); tcam.lookAt(x, 0, z); tiny.key.castShadow = !lite; }
    tiny.r.render(tiny.s, c); const g = q.to.getContext('2d'); q.to.width = tiny.r.domElement.width; q.to.height = tiny.r.domElement.height; g.drawImage(tiny.r.domElement, 0, 0); tiny.s.remove(t.root); t.dispose();
  }
  let round = 0;
  function pump() { const mine = ++round; clearTimeout(timer); timer = setTimeout(function go() { if (closed || mine !== round) return; const end = performance.now() + 14; do { const q = queue.shift(); if (!q) { root.dataset.thumbs = 'done'; return; } if (q.cab) { (q.to.isConnected ? cabShot(q) : Promise.resolve()).then(() => { timer = setTimeout(go, 0); }); return; } if (q.to.isConnected) shoot(q); } while (performance.now() < end); timer = setTimeout(go, 0); }, 120); }
  const SHOTS = { form: 'car', deck: 'car', nose: 'nose', mask: 'face', lamp: 'face', chin: 'low', win: 'side', belt: 'car', skin: 'side' };
  /** 駕駛室的小圖：每一張都是現在這間換上那一樣。畫過的留著，換回來不用重畫 */
  const cabPics = new Map(), put = (from, to) => { to.width = from.width; to.height = from.height; to.getContext('2d').drawImage(from, 0, 0); return to; };
  async function cabShot({ cab, to, whole, id }) { try { await cabin.shot(cab, to, whole); to.dataset.id = id; cabPics.set(id, put(to, document.createElement('canvas'))); if (cabPics.size > 90) cabPics.delete(cabPics.keys().next().value); } catch (e) { console.warn('[designer] cab picture', e); } }
  function cabThumbs() {
    if (!cabin?.ready) return;
    for (const c of frame.querySelectorAll('.td-pics canvas')) {
      const [key, v] = c.dataset.pic.split(':'), whole = key === 'chair', cab = cabFor({ ...d, cab: { ...(key === 'kit' ? KITS[v][1] : { ...d.cab, [key]: v }), toys: [] } }), id = cab + whole; if (c.dataset.id === id) continue;
      const was = cabPics.get(id); if (was) { put(was, c); c.dataset.id = id; } else queue.push({ cab, to: c, whole, id });
    }
    pump();
  }
  function thumbs() {
    root.dataset.thumbs = ''; queue = []; if (tab === 'cab') { cabThumbs(); return; } const small = { ...d, cars: [] }, some = d.cars.some(c => CARS[c]);
    for (const c of frame.querySelectorAll('.td-pics canvas,.td-strip canvas,.dd-pats canvas')) {
      const { pic, pat, dye, strip } = c.dataset;
      if (pat !== undefined || dye !== undefined) { const s = dye !== undefined ? SETS[dye] : null, p = s ? { ...d.paint, ...s[1] } : d.paint, k = swatch(+(s ? s[2] : pat), p.body, p.second || '#F2EEDC', 192, 60, p.line || null); c.width = 192; c.height = 60; c.getContext('2d').drawImage(k, 0, 0, 192, 60); continue; }
      if (strip !== undefined) { const w = c.parentElement.clientWidth * 2, wide = min(w, 2400); queue.unshift({ x: copy(d), to: c, strip: true, w: wide, h: Math.round(148 * wide / w) }); continue; }
      const [key, v] = pic.split(':'), val = NUMBER.includes(key) ? +v : v;
      if (key === 'start') queue.push({ x: { ...STARTS[v].d, cars: [] }, to: c, shot: 'car' });
      else if (key === 'type') queue.push({ x: { ...d, cars: ['seat', v] }, to: c, pick: 2, shot: 'mid' });
      else { const coach = d.kind === 'loco' && some && ['win', 'skin', 'deck'].includes(key); queue.push({ x: tidy({ ...copy(small), [key]: val, ...(key === 'skin' && val !== 'paint' && d.skin === 'paint' ? { paint: { ...d.paint, body: '#C3C9CC' } } : {}), ...(coach ? { cars: ['seat', (key === 'deck' ? val : whichDeck()) === 2 ? 'dbl' : 'seat'] } : {}) }), to: c, pick: coach ? 2 : 0, shot: d.kind !== 'loco' && key === 'win' ? 'side' : SHOTS[key] }); }
    }
    pump();
  }

  // ── 面板 ──
  const btn = (a, k, inner, on, more = '') => `<button type="button" data-a="${a}" data-k="${esc(k)}" ${on === undefined ? '' : `aria-pressed="${!!on}"`} ${more}>${inner}</button>`;
  const sec = (title, body, small = '') => `<div class="dd-sec"><h3 class="md-sec">${esc(title)}${small ? `<small>${esc(small)}</small>` : ''}</h3>${body}</div>`, say = text => `<p class="md-lead">${esc(tr(text))}</p>`;
  const pics = (key, set) => `<div class="td-pics">${Object.entries(set).map(([k, n]) => btn('set', `${key}:${k}`, `<canvas data-pic="${key}:${k}"></canvas>${esc(tr(n.name ?? n))}`, String(key === 'deck' ? whichDeck() : d[key]) === k)).join('')}</div>`;
  const pick = (key, list) => `<div class="td-pick">${list.map(([k, n]) => btn('set', `${key}:${k}`, esc(n), String(d[key]) === String(k))).join('')}</div>`, words = (key, list) => pick(key, list.map(([k, n]) => [k, tr(n)]));
  const slide = (key, name) => `<label class="td-row">${esc(tr(name))}<input type="range" data-s="${key}" min="${RANGE[key][0]}" max="${RANGE[key][1]}" step="any" value="${d[key]}"></label>`;
  const has = kinds => d.kind !== 'loco' || d.cars.some(c => kinds.includes(c)), whichDeck = () => (d.kind === 'loco' ? (d.cars.includes('dbl') && !d.cars.includes('seat') ? 2 : 1) : d.deck);
  const areas = () => AREAS.filter(([a]) => ({ second: d.pattern > 0, line: d.pattern > 0 && !NOLINE.includes(d.pattern), band: d.belt !== 'none', face: d.mask !== 'none' && !hooded(d), skirt: d.skirt || d.chin === 'cover', seat: has(SOFT) })[a] ?? true);
  const locked = by => !!by && !ctx.row().earned[by];
  const yesNo = [[false, '不裝'], [true, '裝一組']];
  const VIEWS = {
    start: () => sec(tr('從一種車開始'), `<div class="dd-groups">${LANDS.map((n, i) => btn('land', i, esc(tr(n)), i === land)).join('')}</div><div class="td-pics two">${STARTS.map((s, i) => (s.land === land && (!bound() || fast(s.d)) ? btn('start', i, `<canvas data-pic="start:${i}"></canvas>${esc(tr(s.name))}`) : '')).join('')}</div>`),
    head: () => (d.kind === 'loco' ? sec(tr('機車外形'), pics('form', FORMS)) : '') + (hooded(d) ? sec(tr('車頂頭燈'), words('topLamp', yesNo)) + sec(tr('車頭下方'), pics('chin', only(CHINS, ['cover'])))
      : sec(tr('車頭形狀'), pics('nose', noses(d))) + sec(tr('調整'), slide('rake', '前後傾') + (loft(d) ? '' : slide('bow', '圓弧'))) + (loft(d) ? '' : sec(tr('前窗'), words('pane', Object.entries(panes(d))))) + sec(tr('面罩'), pics('mask', masks(d))) + sec(tr('車燈'), pics('lamp', LAMPS))
      + (loft(d) ? '' : sec(tr('車頂頭燈'), words('topLamp', yesNo)) + sec(tr('車頭下方'), pics('chin', CHINS)))),
    body: () => {
      const loco = d.kind === 'loco', some = has(Object.keys(CARS)), own = has(['seat', 'dbl']);
      return (loco && !some ? say('這一列沒有客車。到「編組」加一節客車，就可以選車窗、車門和樓層。') : '')
        + (own ? sec(tr('樓層'), pics('deck', DECKS)) + sec(tr('車窗'), pics('win', only(WINDOWS, ['view']))) + sec(tr(loco ? '客車每側的門' : '每側的門'), pick('doors', [1, 2, 3, 4].map(n => [n, n])) + words('leaves', [[1, '單開'], [2, '對開']])) : some ? say('這幾節車的車窗和車門是固定的。加一節座車或雙層車，就可以選。') : '')
        + sec(tr('表面'), pics('skin', only(SKINS, some ? [] : ['flute']))) + (hooded(d) && !some ? '' : sec(tr('車頂'), words('section', [['flat', '方肩'], ['round', '圓頂'], ...(d.deck === 2 ? [] : [['tilt', '上窄下寬']])]) + (some ? words('ac', [[0, '沒有冷氣'], [1, '一台'], [2, '兩台'], [3, '三台']]) : '')))
        + sec(tr('尺寸'), slide('L', '長度') + slide('H', '高度')) + (bound() ? '' : sec(tr('動力'), words('power', [['wire', '集電弓'], ['diesel', '柴油']]))) + (some ? sec(tr('車側裙板'), words('skirt', [[false, '不裝'], [true, '裝上']])) : '');
    },
    paint: () => {
      const have = areas(); if (!have.some(([a]) => a === area)) { area = 'body'; trial = null; } const cur = trial?.hex ?? d.paint[area] ?? '', from = STYLES.slice(0, group).reduce((n, [, l]) => n + l.length, 0), seen = a => { const c = trial?.area === a ? trial.hex : d.paint[a]; return c === 'body' ? d.paint.body : c; }, own = /^#/.test(cur) && !COLORS.some(([c]) => c === cur), part = tr(have.find(([a]) => a === area)[1]), why = trial && COLORS.find(([c]) => c === trial.hex);
      return sec(tr('整套配色'), `<div class="dd-groups">${STYLES.map(([n], i) => btn('group', i, esc(tr(n)), i === group)).join('')}</div><div class="dd-pats">${STYLES[group][1].map(([n], i) => (from + i ? btn('dye', from + i, `<canvas data-dye="${from + i}"></canvas>${esc(tr(n))}`) : '')).join('')}</div>`)
        + sec(tr('分區上色'), `<div class="dd-areas">${have.map(([a, n]) => btn('area', a, `<i ${seen(a) ? `style="background:${seen(a)}"` : 'class="no"'}></i>${esc(tr(n))}`, a === area)).join('')}</div><div class="dd-pal" role="group" aria-label="${esc(tr('{part}的顏色', { part }))}">
          ${area === 'line' ? btn('ink', '', `<i class="no"></i><small>${esc(tr('不畫'))}</small>`, !cur, 'class="txt"') : ''}${['door', 'band', 'face'].includes(area) ? btn('ink', 'body', `<i style="background:${d.paint.body}"></i><small>${esc(tr('同車身'))}</small>`, cur === 'body', 'class="txt"') : ''}
          ${COLORS.map(([c, n, by]) => btn('ink', c, `<i style="background:${c}"></i>${locked(by) ? sign.lockIcon : ''}`, cur === c && !trial, `class="${locked(by) ? 'lock' : ''} ${trial?.hex === c ? 'try' : ''}" title="${esc(tr(n))}" aria-label="${esc(tr(n))}"`)).join('')}
          <label class="own" aria-pressed="${own}" title="${esc(tr('自己調'))}"><i ${own ? `style="background:${cur}"` : ''}></i><input type="color" data-own value="${/^#/.test(cur) ? cur.toLowerCase() : '#7fb4dc'}" aria-label="${esc(tr('自己調一個顏色'))}"></label></div>${why ? `<p class="md-note">${esc(sign.lockNote(why))}</p>` : ''}`)
        + sec(tr('色帶'), pics('belt', belts(d)) + (d.belt === 'none' ? '' : slide('beltZ', '高低') + slide('beltH', '粗細'))) + sec(tr('車身圖案'), `<div class="dd-pats">${PATTERNS.map((n, i) => btn('pattern', i, `<canvas data-pat="${i}"></canvas>${esc(tr(n))}`, d.pattern === i)).join('')}</div>`);
    },
    cars: () => {
      const it = train.items[at], mid = it.role === 'mid', n = train.items.length, types = only(CARS, d.kind === 'loco' && at === n - 1 ? [] : ['tail']), pc = v => (v * 100).toFixed(2) + '%';
      return sec(tr('整列 {count} 節', { count: n }), `<div class="td-strip"><div style="width:${max(326, train.total * 9)}px"><canvas data-strip></canvas>${train.items.map((q, i) => btn('at', i, '', i === at, `aria-label="${esc(tr('第 {n} 節', { n: i + 1 }))}" style="left:${pc((q.x - q.c.L / 2 + train.total / 2 + .4) / (train.total + 1))};width:${pc((q.c.L + .2) / (train.total + 1))}"`)).join('')}</div></div>
        <div class="td-ops">${btn('add', '', esc(tr('加一節')), undefined, n >= LONGEST ? 'disabled' : '')}${btn('drop', '', esc(tr('拿掉')), undefined, mid ? '' : 'disabled')}${btn('move', -1, esc(tr('往前')), undefined, mid && at > 1 ? '' : 'disabled')}${btn('move', 1, esc(tr('往後')), undefined, mid && at < d.cars.length ? '' : 'disabled')}</div>`)
        + (mid ? sec(tr('第 {n} 節是哪一種', { n: at + 1 }), `<div class="td-pics">${Object.entries(types).map(([k, name]) => btn('type', k, `<canvas data-pic="type:${k}"></canvas>${esc(tr(name))}`, d.cars[at - 1] === k)).join('')}</div>`) : say(it.turn ? '最後一節是同款車頭。點畫面上任何一節車廂，或點上面的小圖，就能換那一節。' : '第一節是車頭。點畫面上任何一節車廂，或點上面的小圖，就能換那一節。'))
        + (fast(d) && ctx.row().parked ? sec(tr('跑在哪裡'), words('rail', [['tra', '台鐵的路線'], ['hsr', '高鐵的路線']])) : '') + sign.figures(pack(d), modelFor(d));
    },
    cab: () => {
      if (cabinState === 'fail') return say('駕駛室的畫面載不出來。連上網路再打開這一頁試試。'); if (!cabin?.ready) return say('正在打開駕駛室。');
      const c = cabOf(d), loco = d.kind === 'loco', row = (key, set, words = false) => (words ? `<div class="td-pick">${Object.entries(set).map(([k, n]) => btn('fit', `${key}:${k}`, esc(tr(n)), c[key] === k)).join('')}</div>` : `<div class="td-pics">${Object.entries(set).map(([k, n]) => btn('fit', `${key}:${k}`, `<canvas data-pic="${key}:${k}"></canvas>${esc(tr(n))}`, c[key] === k)).join('')}</div>`);
      const same = k => Object.entries(KITS[k][1]).every(([a, v]) => (a === 'toys' ? true : a === 'stick' && loco ? true : c[a] === v));
      return sec(tr('整套樣式'), `<div class="td-pics two">${KITS.map(([n], i) => btn('kit', i, `<canvas data-pic="kit:${i}"></canvas>${esc(tr(n))}`, same(i))).join('')}</div>`)
        + sec(tr('操縱台'), row('desk', CAB.desk)) + sec(tr('儀表台'), row('dash', CAB.dash)) + sec(tr('錶面'), row('face', CAB.face, true))
        + sec(tr('配色'), `<div class="dd-areas">${Object.entries(CAB.tone).map(([k, n]) => btn('fit', `tone:${k}`, `<i style="background:linear-gradient(90deg,${TONES[k].wall} 50%,${TONES[k].desk} 50%)"></i>${esc(tr(n))}`, c.tone === k)).join('')}</div>`)
        + (loco ? '' : sec(tr('怎麼操作'), row('stick', CAB.stick, true))) + sec(tr('握把'), row('grip', CAB.grip, true)) + sec(tr('椅子'), row('chair', CAB.chair)) + sec(tr('晚上的燈光'), row('glow', CAB.glow, true))
        + sec(tr('台上擺的東西'), `<div class="dd-groups">${Object.entries(TOYS).map(([k, n]) => btn('toy', k, esc(tr(n)), c.toys.includes(k))).join('')}</div>`, tr('最多三樣'));
    },
    sign: () => sign.sign({ ...ctx.row(), state: 'home' }),
  };
  let shown = '';
  function draw() {
    if (closed) return; const y = shown === tab ? frame.querySelector('.md-fb')?.scrollTop : 0, sx = frame.querySelector('.td-strip')?.scrollLeft, on = document.activeElement, keep = frame.contains(on) ? Object.entries(on.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('') : '';
    const kept = new Map([...frame.querySelectorAll('canvas')].map(c => { const { id, ...k } = c.dataset; return [JSON.stringify(k), c]; }));
    frame.innerHTML = `<div class="md-fh"><b>${esc(tr('設計'))}</b><div class="md-nav"><button type="button" data-a="close" aria-label="${esc(tr('回列車資料'))}">${ctx.closeIcon}</button></div></div><div class="dd-tabs td-tabs" role="tablist">${TABS.map(([k, n]) => btn('tab', k, esc(tr(n)), undefined, `role="tab" aria-selected="${k === tab}"`)).join('')}</div>
      <div class="md-fb">${VIEWS[tab]()}</div><div class="md-ff"><button class="md-btn navy" type="button" data-a="close">${esc(tr('完成'))}</button><button class="md-btn line" type="button" data-a="dice">${esc(tr('隨機'))}</button><button class="md-btn line" type="button" data-a="undo" ${past.length ? '' : 'disabled'}>${esc(tr('復原'))}</button></div>`;
    for (const c of frame.querySelectorAll('canvas')) { const k = kept.get(JSON.stringify(c.dataset)); if (k) c.replaceWith(k); }
    frame.querySelector('.md-fb').scrollTop = y || 0; if (keep) frame.querySelector(keep)?.focus({ preventScroll: true });
    const strip = frame.querySelector('.td-strip'); if (strip) { strip.scrollLeft = sx ?? 9999; const b = strip.querySelectorAll('button')[at]; if (b && (b.offsetLeft < strip.scrollLeft || b.offsetLeft + b.offsetWidth > strip.scrollLeft + strip.clientWidth)) strip.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - strip.clientWidth / 2; } shown = tab;
    hint(); if (tab === 'cab') { $('.td-view').innerHTML = cabin?.ready ? `<div class="md-seg">${btn('sit', '', esc(tr('駕駛座')), !cabin.view.whole)}${btn('sit', 1, esc(tr('整間')), cabin.view.whole)}</div><div class="md-seg">${btn('light', '', esc(tr('白天')), !cabin.view.night)}${btn('light', 1, esc(tr('晚上')), cabin.view.night)}</div>` : ''; mark.visible = false; enter(); thumbs(); wake(); return; }
    $('.td-view').innerHTML = `<div class="md-seg">${btn('view', '', esc(tr('近看')), !eye.whole)}${btn('view', 1, esc(tr('整列')), eye.whole)}</div><div class="md-seg">${TURNS.map(([k, n]) => btn('turn', k, esc(tr(n)))).join('')}</div>`; mark.visible = false; if (tab === 'cars') ring(at, true); thumbs();
  }

  // ── 改東西：改一下存一次。上一步的樣子留著給「復原」 ──
  /** 存檔跟上一次比，有變就記一步 */
  function commit() { const now = snap(); if (JSON.stringify(now) !== JSON.stringify(last)) { past.push(last); if (past.length > 60) past.shift(); last = now; } }
  function store(light) { if (!host.setDesign(id, { ...ctx.row().design, ...pack(d) })) { d = unpack(ctx.fresh().design); light = false; } commit(); if (light) wear(); else rebuild(); draw(); }
  function change(fn, { light = false, key = '' } = {}) { trial = null; fn(d); tidy(d); store(light); if (key) show(key); }
  function undo() { const was = past.pop(), r = ctx.row(); if (!was) return; trial = null; if (was.name !== r.name) host.setName(id, was.name); if (was.look !== r.look) host.setLook(id, was.look); host.setDesign(id, was.design); last = snap(); d = unpack(last.design); sign.leave(); rebuild(); draw(); }
  /** 編組動過之後，鏡頭跟著選到的那一節 */
  function follow() { if (eye.whole) return; if (moved) { focusAt = at; want.x = train.items[at].x; want.y = 0; wake(); } else aim(); }
  const far = (a, b) => { const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), p = n(a), q = n(b); return p.reduce((t, v, i) => t + abs(v - q[i]), 0); };
  function dice() {
    const any = a => a[Math.floor(Math.random() * a.length)], hsr = bound(), loco = !hsr && Math.random() < .3, quick = Math.random() < .5, dye = any(SETS.slice(1)), nose = any(Object.keys(NOSES).filter(n => (loco ? !['long', 'short', 'lounge'].includes(n) : quick ? !['flat', 'knee'].includes(n) : !['long', 'short', 'lounge'].includes(n)))), sleek = quick && !loco, two = Math.random() < .28, form = loco && Math.random() < .35 ? any(['center', 'croc']) : 'box';
    return tidy({ ...copy(BASE), kind: loco ? 'loco' : 'emu', form, rail: hsr ? 'hsr' : 'tra', deck: two && !loco ? 2 : 1, nose, rake: .8 + Math.random() * .4, bow: .8 + Math.random() * .4, win: any(['square', 'big', 'ribbon', 'small', 'tall', 'port']), doors: sleek || loco ? 2 : any([2, 3, 4]), leaves: sleek || loco ? 1 : 2, L: sleek ? 9.6 : 8.4 + Math.random() * .8, H: sleek ? 3.35 : 3.45 + Math.random() * .15, mask: any(['none', 'glass', 'full', 'ring']), pane: ['flat', 'knee'].includes(nose) || loco ? any(['one', 'two', 'door']) : 'one', lamp: any(Object.keys(LAMPS)), topLamp: loco || (!sleek && Math.random() < .3), chin: sleek ? 'cover' : loco ? any(['guard', 'buffer']) : any(['open', 'guard', 'buffer']), skirt: sleek, section: any(['flat', 'round', 'tilt']), skin: loco || dye[2] ? 'paint' : any(['paint', 'steel', 'flute']), belt: dye[2] ? 'none' : any(['wrap', 'vee', 'smile']), beltH: .1 + Math.random() * .18, power: hsr || Math.random() < .8 ? 'wire' : 'diesel', pattern: dye[2], ac: loco || sleek ? 2 : any([1, 2]),
      paint: { ...P('#F1F2EF', '#D42A35', '#B4BCBF', '#1A1E21'), ...dye[1], ...(dye[1].band === 'body' && !dye[2] ? { band: '#F2EEDC' } : {}), ...(Math.random() < .5 ? {} : { face: '#1A1E21' }) }, cab: { ...any(KITS)[1], toys: Object.keys(TOYS).filter(() => Math.random() < .2).slice(0, 3) }, cars: Array.from({ length: any([2, 3, 4]) }, () => (two && Math.random() < .8 ? 'dbl' : any(Object.keys(only(CARS, loco ? [] : ['open', 'tail']))))) });
  }
  const jump = (to, more = {}) => { at = 0; change(() => { d = to; }); if (!eye.whole) aim(!moved); };
  const ACT = {
    close: () => close(),
    tab(k) { tab = k; trial = null; if (sign.leave() || shown === 'paint') wear(); if (k !== 'cars') at = 0; aim(); draw(); },
    view(k) { eye.whole = !!k; aim(); draw(); },
    // 正面看車頭、後面看車尾，側面跟上面看現在這一節
    turn(k) {
      const end = train.items.at(-1), it = train.items[focusAt]; face({ front: 0, side: -PI / 2, back: PI, top: -PI / 2 }[k]); want.e = { top: 1.45, side: .06 }[k] ?? .10; want.y = 0; want.z = 1.75;
      if (k === 'front' || k === 'back') { eye.whole = false; want.x = k === 'front' ? train.items[0].x + 2.6 : end.x - end.c.L * .29; want.dist = fit(6.6); eye.zoom = 1; } else if (!eye.whole) { want.x = it.x; want.dist = fit(10.4); eye.zoom = 1; } moved = true; draw(); wake();
    },
    group(k) { group = +k; draw(); }, land(k) { land = +k; draw(); }, area(k) { area = k; if (trial) { trial = null; wear(); } draw(); show(SPOT[k]); },
    at(k) { at = +k; eye.whole = false; follow(); draw(); },
    // 駕駛室：換椅子就退到後面看，換燈色就關燈看
    kit: k => { cabin.from(false); cabin.view.night = false; change(x => { x.cab = copy(KITS[k][1]); }, { light: true }); },
    fit(k) { const [key, v] = k.split(':'); cabin.from(key === 'chair'); if (['glow', 'tone'].includes(key)) cabin.view.night = key === 'glow'; change(x => { x.cab = { ...x.cab, [key]: v }; }, { light: true }); },
    toy(k) { cabin.from(false); change(x => { const on = cabOf(x).toys; x.cab = { ...x.cab, toys: on.includes(k) ? on.filter(t => t !== k) : [...on, k].slice(-3) }; }, { light: true }); },
    sit(k) { cabin.from(!!k); draw(); }, light(k) { cabin.view.night = !!k; draw(); },
    start: k => jump(copy(STARTS[k].d)), dice: () => jump(dice()), undo,
    set(k) {
      const [key, v] = k.split(':'); change(x => {
        const old = x[key]; x[key] = v === 'true' ? true : v === 'false' ? false : NUMBER.includes(key) ? +v : v;
        if (key === 'deck') x.cars = x.cars.map(c => (v === '2' && c === 'seat' ? 'dbl' : v === '1' && c === 'dbl' ? 'seat' : c));
        if (key === 'skin' && v !== 'paint' && old === 'paint') { steelWas = x.paint.body; x.paint.body = '#C3C9CC'; } if (key === 'skin' && v === 'paint' && steelWas) { x.paint.body = steelWas; steelWas = null; }
        if (key === 'mask' && v !== 'none' && [x.paint.body, 'body'].includes(x.paint.face)) x.paint.face = '#1A1E21';   // 跟車身同色的面罩看不出來
      }, { key });
    },
    dye: k => change(x => { const [, p, pattern] = SETS[k]; x.paint = { ...x.paint, line: null, ...p }; x.pattern = pattern; x.skin = 'paint'; if (p.band === 'body') x.belt = 'none'; }),
    // 圖案色跟車身太像就看不出圖案
    pattern: k => change(x => { x.pattern = +k; if (+k) x.belt = 'none'; const p = x.paint; if (+k && far(p.second, p.body) < 90) p.second = ['#232E48', '#F2EEDC', p.band].find(c => /^#/.test(c) && far(c, p.body) >= 90); }),
    ink(k) {
      if (locked(COLORS.find(([c]) => c === k)?.[2])) { trial = { area, hex: k }; wear(); draw(); show(SPOT[area]); return; }
      change(x => { x.paint[area] = k || null; }, { light: area !== 'door' }); show(SPOT[area]);   // 車門另外上色要重做車體
    },
    add() { change(x => { const i = clamp(at, 0, x.cars.length), c = x.cars[i - 1] ?? x.cars[0] ?? (x.deck === 2 ? 'dbl' : 'seat'); x.cars.splice(i, 0, c === 'tail' ? 'seat' : c); at = i + 1; }); follow(); },
    drop() { change(x => { x.cars.splice(at - 1, 1); }); follow(); },
    move(k) { change(x => { const i = at - 1, j = i + +k; [x.cars[i], x.cars[j]] = [x.cars[j], x.cars[i]]; at = j + 1; }); follow(); },
    type(k) { change(x => { x.cars[at - 1] = k; }); follow(); },
  };
  // 標誌頁跟現成車款同一套，這裡只換掉「重畫」與「看哪裡」
  const sign = ctx.makeSign({
    $, row: ctx.row, redraw: () => draw(), restage: () => wear(), refresh: ({ frame: again = true } = {}) => { commit(); wear(); if (again) draw(); },
    look(kind) { if (kind === 'side') { moved = false; eye.whole = false; face(-1.24); want.x = train.items[0].x + train.items[0].c.sign.x; want.y = 0; want.z = 1.6; want.dist = fit(7.4); wake(); } else if (kind === 'mark' && tab === 'sign') aim(); },
  });
  root.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return; const { a, k } = b.dataset; if (ACT[a]) ACT[a](k); else sign.act(a, k); });
  // 拉桿與選色器：拖的時候只換 3D，放開才存
  let sliding = 0;
  root.addEventListener('input', e => {
    e.stopPropagation(); const { s } = e.target.dataset;
    if (s) { d[s] = +e.target.value; if (!sliding) sliding = requestAnimationFrame(() => { sliding = 0; if (closed) return; rebuild(lite ? 1 : 0); show(s); }); }
    else if ('own' in e.target.dataset) { trial = null; d.paint[area] = e.target.value.toUpperCase(); wear(); } else if (e.target.dataset.a && !e.isComposing) sign.field('input', e.target);
  });
  root.addEventListener('change', e => { e.stopPropagation(); if (e.target.dataset.s) { cancelAnimationFrame(sliding); sliding = 0; tidy(d); store(false); } else if ('own' in e.target.dataset) store(false); else if (e.target.dataset.a) sign.field('change', e.target); });
  root.addEventListener('compositionend', e => { e.stopPropagation(); if (e.target.dataset.a) sign.field('input', e.target); });
  root.addEventListener('focusin', e => { e.stopPropagation(); if (e.target.matches('input[data-a]')) sign.field('focus', e.target); });
  const onLost = e => { e.preventDefault(); if (!closed) close(); }; canvas.addEventListener('webglcontextlost', onLost);

  /** 離開：借用的車款跟著設計走（換了動力或編組，排班與駕駛台要換成對得上的那一款） */
  function close() {
    if (closed) return; closed = true; canvas.removeEventListener('webglcontextlost', onLost); cancelAnimationFrame(sliding); clearTimeout(timer); clearTimeout(blink); watcher.disconnect(); cabin?.dispose(); drop(); main.dispose(); tiny.dispose(); root.remove();
    const r = ctx.fresh(), m = modelFor(unpack(r?.design)); if (r?.id === id && r.modelId !== m) host.setModel(id, m); ctx.onClose();
  }
  rebuild(); draw(); size(); aim(); Object.assign(look, want); watcher.observe(root); render();
  return {
    close, get row() { return id; },
    // 測試用
    test: { get d() { return d; }, get train() { return train; }, get view() { return { ...want, zoom: eye.zoom, tab, at, area, moved, trial }; }, look, cam, starts: STARTS, dice, set(x) { change(() => { d = tidy({ ...copy(BASE), ...x }); }); }, settle() { Object.assign(look, want); render(); }, shoot(v) { Object.assign(want, v); moved = true; Object.assign(look, want); render(); } },
  };
}
