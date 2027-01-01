// 開列車的登入與通行證：假的 Firebase、假的 plus-status，跑真的 core/account.js、progress.js、cloud.js。
// 用法：node scripts/check_drive_account.mjs   有一項不對離開碼就是 1。
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const errors = [], must = (ok, text) => { if (!ok) errors.push(text); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const memory = (seed = {}) => { const box = new Map(Object.entries(seed)); return { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k), box }; };
const file = (url) => fs.readFileSync(fileURLToPath(String(url)), 'utf8');
const pause = (ms = 5) => new Promise((done) => setTimeout(done, ms));
globalThis.window = globalThis;
globalThis.location = { search: '?lang=en' };
globalThis.document = { documentElement: { lang: 'zh-TW' } };
globalThis.addEventListener = () => {};
console.warn = () => {};

// 雲端：一份文件、可以擋下、可以在交易中間插隊
const cloud = { docs: {}, deny: false, writes: 0, between: null };
let hear, answer = { active: true, environment: 'production' }, asked = 0, status = 200;
const denied = () => Object.assign(new Error('denied'), { code: 'permission-denied' });
globalThis.RAIL_FIREBASE_TEST_MODULES = {
  initializeApp: () => ({}), getAuth: () => ({}), getFirestore: () => ({}), getIdToken: async (u) => `token-${u.uid}`, serverTimestamp: () => 'now',
  onAuthStateChanged: (_, f) => { hear = f; f(globalThis.signedIn ?? null); },
  doc: (_, ...path) => path.join('/'), GoogleAuthProvider: class {}, OAuthProvider: class { addScope() {} },
  signInWithPopup: async () => { if (globalThis.refuse) throw Object.assign(new Error(), { code: globalThis.refuse }); hear({ uid: 'a', email: 'a@example.com' }); },
  signOut: async () => hear(null),
  runTransaction: async (_, work) => {
    if (cloud.deny) throw denied();
    for (;;) {
      const sets = [], seen = {};
      await work({ get: async (ref) => { seen[ref] = cloud.docs[ref]; await cloud.between?.(); return { exists: () => ref in cloud.docs && seen[ref] !== undefined, data: () => JSON.parse(seen[ref]) }; }, set: (ref, x) => sets.push([ref, JSON.stringify(x)]) });
      if (Object.keys(seen).some((ref) => cloud.docs[ref] !== seen[ref])) continue;   // 別人先寫了就重來
      for (const [ref, x] of sets) { cloud.docs[ref] = x; cloud.writes++; }
      return;
    }
  },
};
globalThis.fetch = async (url) => {
  if (String(url).endsWith('/api/plus-status')) { asked++; return { ok: status === 200, status, json: async () => answer }; }
  return { ok: true, json: async () => JSON.parse(file(url)), text: async () => file(url) };
};

const load = (f, tag = '') => import(new URL(`../drive/${f}${tag}`, import.meta.url));
Object.defineProperty(globalThis, 'localStorage', { value: memory(), configurable: true, writable: true });
const [{ createProgress, KEY }, { status: garage, openAll }, { default: WORDS }, { default: MUSIC }, { createBook }, { createLedger }, { ahead, begin, reach, starts, stint }] = await Promise.all(['core/progress.js', 'core/unlock.js', 'i18n/account.js', 'i18n/music.js', 'core/free.js', 'core/catchup.js', 'core/ring.js'].map((f) => load(f)));

const stop = (from, to, more) => ({ dirId: 'tra-pingxi-a', from, to, stops: true, complete: true, error: 0.1, late: 0, length: 1000, total: 85, points: 85, grade: 'jia', ...more });
const run = (stops, m, { car = 'dr1000', gap = null, task, greet } = {}) => [{ stops, distance: m, assist: 'easy', failed: false, total: 80, grade: 'yi', points: 80, gap, greet: { list: greet ? [{ id: greet, kind: 'crossing', name: greet }] : [] }, ...(task && { mission: { state: 'won' } }) }, { vehicleId: car, dirId: 'tra-pingxi-a', taskId: task }];

// 零、關掉速限開的：停過的站、公里、趟數照算；評等不蓋掉原本的，也不算拿過優。之後照速限開一次就換成那次的，再低也換
{
  const p = createProgress({ storage: memory() }), free = (...x) => { const [r, m] = run(...x); return [{ ...r, loose: true }, m]; }, ab = () => p.best('tra-pingxi-a', 'A', 'B');
  p.record(...free([stop('A', 'B', { points: 99, total: 99, grade: 'you' })], 1000));
  must(p.totals().runs === 1 && p.totals().km === 1 && ab().halt, '關掉速限開的，趟數、公里或停過的站沒算到');
  must(!ab().you && p.line('tra-pingxi-a', 5).score === null && p.line('tra-pingxi-a', 5).done === 1, '關掉速限開的，評等進了紀錄');
  p.record(...run([stop('A', 'B', { points: 0, total: 0 })], 10));
  must(!ab().loose && ab().points === 0, '照速限開的沒有換掉關掉速限那次');
  p.record(...run([stop('A', 'B', { points: 60, total: 60 })], 10)); p.record(...free([stop('A', 'B', { points: 99, total: 99, grade: 'you' })], 10));
  must(ab().points === 60 && !ab().you, '關掉速限開的蓋掉了原本的最佳');
}

// 一、兩台各開各的，輪流同步幾次，里程與次數剛好相加，兩邊收斂到同一份
{
  const [p, q] = [createProgress({ storage: memory() }), createProgress({ storage: memory() })];
  p.record(...run([stop('A', 'B')], 1000.4, { greet: 'x1', task: 'daily 2026-12-20', gap: 50 }));
  p.record(...run([stop('B', 'C', { points: 40, total: 40 })], 500));
  q.record(...run([stop('B', 'C', { points: 90, total: 90, grade: 'you' })], 2000, { greet: 'x1', task: 'daily 2026-12-20', gap: 30 }));
  let items = [];
  const turn = (one) => { const all = one.link('u', items); if (!all.same) items = JSON.parse(JSON.stringify(all.items)); return all.same; };
  for (const one of [p, q, p, q, p, p, q]) turn(one);
  must(turn(p) && turn(q), '都同步過了，再同步一次不該又寫雲端');
  for (const [name, one] of [['第一台', p], ['第二台', q]]) {
    const d = one.data();
    must(d.runs === 3 && d.totalM === 3500 && same(d.vehicles, { dr1000: { runs: 3, m: 3500 } }), `${name}的里程與次數不是兩台相加：${d.runs} 趟 ${d.totalM} m`);
    must(d.greets.x1.n === 2, `${name}的招呼次數應該是 2，現在 ${d.greets.x1.n}`);
    must(d.legs['tra-pingxi-a|B>C'].points === 90 && d.legs['tra-pingxi-a|B>C'].you && d.legs['tra-pingxi-a|A>B'], `${name}沒有留下比較好的那次`);
    must(d.tasks['daily 2026-12-20'].gap === 30, `${name}的今日任務應該留差最少秒的那次`);
  }
  p.record(...run([stop('C', 'D')], 700)); q.record(...run([stop('D', 'E')], 300));
  for (const one of [p, q, p]) turn(one);
  must(p.data().totalM === 4500 && q.data().totalM === 4500 && p.data().runs === 5, `接著再開也要對：${p.data().totalM}、${q.data().totalM}`);
  // 網頁資料被清掉的手機拿得回來，也不會重複算
  const r = createProgress({ storage: memory() });
  turn(r); must(r.data().totalM === 4500 && Object.keys(r.data().legs).length === 4, '清掉之後拿不回來');
  r.record(...run([stop('A', 'B')], 100)); turn(r); turn(p);
  must(p.data().totalM === 4600 && p.data().runs === 6, '第三台開的沒有加進來');
  // 裝置很多時併起來，總和不變
  let many = items;
  for (let i = 0; i < 60; i++) { const x = createProgress({ storage: memory() }); x.record(...run([stop('A', 'B')], 10)); const all = x.link('u', many); many = all.items; }
  const y = createProgress({ storage: memory() }); y.link('u', many);
  must(many.length <= 45 && new Set(many.map((e) => e.id)).size === many.length && y.data().totalM === 4600 + 600 && y.data().runs === 66, `裝置併起來之後總和變了：${many.length} 列 ${y.data().totalM} m`);
  // 雲端那份壞掉一列，不能讓遊戲壞掉
  const z = createProgress({ storage: memory() }); z.record(...run([stop('A', 'B')], 10));
  z.link('u', [{ id: 'legs', value: '{壞的', updatedAt: 1 }, { id: 'd:zz', value: '7', updatedAt: 1 }]);
  must(z.data().runs === 1 && z.data().legs['tra-pingxi-a|A>B'], '雲端有壞掉的列時，本機紀錄不見了');
}

// 二、換帳號：上一個人的收到旁邊，回來還在，兩個人不混
{
  const store = memory(), p = createProgress({ storage: store });
  p.record(...run([stop('A', 'B')], 1000));
  must(!('cloud' in JSON.parse(store.getItem(KEY))), '沒登入的人，存檔不該多東西');
  p.link('dad', []); p.link('kid', []);
  must(p.data().runs === 0, '另一個帳號登入，看到了上一個人的紀錄');
  p.record(...run([stop('B', 'C')], 50)); p.link('kid', []);
  p.link('dad', []);
  must(p.data().runs === 1 && p.data().totalM === 1000 && !p.data().legs['tra-pingxi-a|B>C'], '換回原本的帳號，紀錄不對');
  p.link('kid', []); must(p.data().totalM === 50, '第二個帳號的紀錄沒有留著');
}

// 首頁刪帳號：存進過那個帳號的紀錄從這台拿掉，不會跑進下一個登入的人；別人的與沒登入的人的不動
{
  const forget = new Function('localStorage', 'uid', `${/function driveForget[\s\S]*?\n}/.exec(file(new URL('../index.html', import.meta.url)))[0]}; driveForget(uid)`);
  const store = memory(), p = createProgress({ storage: store });
  p.record(...run([stop('A', 'B')], 1000)); forget(store, 'dad'); must(store.getItem(KEY), '沒存進過帳號的紀錄被刪掉了');
  p.link('dad', []); p.link('kid', []); p.record(...run([stop('B', 'C')], 50)); store.setItem(`${KEY}.bad`, store.getItem(`${KEY}:uid:dad`));
  forget(store, 'dad'); must(![...store.box].some(([k, x]) => `${k}${x}`.includes('dad')) && createProgress({ storage: store }).data().totalM === 50, '刪帳號之後還留著，或刪到別人的');
  forget(store, 'kid'); const next = createProgress({ storage: store }), all = next.link('new', []);
  must(!next.data().runs && !next.data().totalM && !JSON.stringify(all.items).includes('tra-pingxi-a'), '刪掉的帳號的紀錄跑進下一個人的帳號');
}

// 每個模式自己的紀錄（環島、一直開、一格電、後面有自強號、追回誤點）：以前只存在那台裝置，現在跟著存檔進帳號，舊的一起補
{
  const FREE = 'railisland.drive.free', BACK = 'railisland.drive.catchup', copy = (x) => JSON.parse(JSON.stringify(x));
  const at = (name, way = 'ccw') => starts(way).find((x) => x.at === name) ?? starts(way)[0], go = (state, n) => { for (let i = 0; i < n; i++) state = reach(state, { at: stint(state).end, f: 1, m: 100000, sec: 3600 }).state; return state; };
  const device = ({ free, back, ...rest }) => { const store = memory({ ...(free && { [FREE]: JSON.stringify({ v: 1, ...free }) }), ...(back && { [BACK]: JSON.stringify({ v: 1, ...back }) }), ...rest }), p = createProgress({ storage: store }), book = createBook(p); return { store, p, book, ledger: createLedger(book) }; };
  let items = [];
  const turn = ({ p }) => { const all = p.link('u', copy(items)); if (!all.same) items = copy(all.items); return all.same; };
  const far = go(begin('ccw', at('臺北')), 4), near = go(begin('ccw', at('臺北')), 1), seen = (d, scene, key) => d.book.get(scene, key);

  // 兩台都開了很久才更新：電腦的環島走得遠，手機的圈數、最佳各有各的
  const pc = device({ free: { ring: { now: far, laps: { n: 1 } }, spark: { x: { n: 5, m: 9000, car: 'c371' } }, chase: { a: { n: 2, m: 10, car: 'emu500' } } }, back: { sec: 100, even: 1, runs: 2, last: { no: '1', date: '2026-12-30', due: 9 } } });
  const phone = device({ free: { ring: { now: near, laps: { n: 2 } }, spark: { x: { n: 5, m: 9500, car: 'c381' } }, chase: { b: { n: 1, m: 20, car: 'emu500' } } }, back: { sec: 50, even: 0, runs: 1, last: { no: '2', date: '2026-12-31', due: 9 } } });
  must(seen(pc, 'ring', 'now')?.at === far.at && pc.ledger.read().sec === 100, '沒登入的人更新之後，原本的環島或追回誤點不見了');
  for (const d of [phone, pc, phone, pc]) turn(d);
  must(turn(pc) && turn(phone), '模式的紀錄都同步過了，不該又寫雲端');
  for (const [name, d] of [['電腦', pc], ['手機', phone]]) {
    must(seen(d, 'ring', 'now')?.at === far.at, `${name}的環島不是走得比較遠的那份：${seen(d, 'ring', 'now')?.at}`);
    must(seen(d, 'ring', 'laps')?.n === 3, `${name}的環島圈數應該是 3，現在 ${seen(d, 'ring', 'laps')?.n}`);
    must(seen(d, 'spark', 'x')?.m === 9500 && seen(d, 'chase', 'a') && seen(d, 'chase', 'b'), `${name}的最佳紀錄沒有併好`);
    const { sec, even, runs, last } = d.ledger.read(); must(sec === 150 && even === 1 && runs === 3 && last?.no === '2', `${name}的追回誤點不對：${sec} 秒 ${even} 次 ${runs} 趟，上一趟 ${last?.no}`);
  }
  // 手機接著開，電腦看得到；追回誤點也接著加
  phone.book.set('ring', 'now', go(seen(phone, 'ring', 'now'), 2)); phone.ledger.add({ got: 30, even: true, last: { no: '3', date: '2027-01-01', due: 9 } });
  turn(phone); turn(pc);
  must(seen(pc, 'ring', 'now')?.gone === 6 && pc.ledger.read().sec === 180 && pc.ledger.read().last.no === '3', '手機接著開的沒有到電腦');
  // 重新開始一圈：別台還停在舊的那圈，不能蓋回來
  pc.book.set('ring', 'now', go({ ...begin('cw', at('臺北', 'cw')), turn: (seen(pc, 'ring', 'now').turn ?? 0) + 1 }, 1));
  for (const d of [pc, phone, pc]) turn(d);
  must(seen(pc, 'ring', 'now')?.way === 'cw' && seen(phone, 'ring', 'now')?.way === 'cw', '重新開始的那圈被舊的蓋掉了');
  // 開完一圈：別台不能又回到快開完的時候
  let end = seen(phone, 'ring', 'now'); while (!end.done) end = go(end, 1);
  phone.book.set('ring', 'now', end); phone.book.set('ring', 'laps', { n: 4 });
  for (const d of [phone, pc, phone]) turn(d);
  must(seen(pc, 'ring', 'now')?.done && seen(pc, 'ring', 'laps').n === 4 && seen(phone, 'ring', 'laps').n === 4, '開完的那圈在別台又變成還沒開完，或圈數多算');
  // 剛開完舊的一圈（以前存的，沒有記第幾次），別台還在路上的要留著
  must(ahead({ ...far, done: true }, near) === near && ahead(near, { ...far, done: true }) === near, '還在路上的環島被開完的蓋掉');
  must(ahead(near, { way: 'ccw' }) === near && ahead({ way: 'ccw' }, near) === near, '壞掉的環島紀錄蓋掉好的');
  // 一直開：最後開的那台
  pc.book.set('roam', 'now', { dirId: 'a', stop: 1, car: 'x', at: 100 }); turn(pc); phone.book.set('roam', 'now', { dirId: 'b', stop: 2, car: 'x', at: 200 });
  for (const d of [phone, pc, phone]) turn(d);
  must(seen(pc, 'roam', 'now')?.dirId === 'b' && seen(phone, 'roam', 'now')?.dirId === 'b', '一直開沒有接到最後開的地方');
  // 清掉網頁資料的那台拿得回來
  const wiped = device({}); turn(wiped); must(seen(wiped, 'ring', 'laps')?.n === 4 && wiped.ledger.read().sec === 180, '清掉之後環島或追回誤點拿不回來');

  // 還開著舊版的分頁存了一次：舊版不認得的欄位會掉，雲端與圈數不能跟著少
  const raw = JSON.parse(pc.store.getItem(KEY)); delete raw.free; pc.store.setItem(KEY, JSON.stringify(raw));
  const again = { ...pc, p: createProgress({ storage: pc.store }) }; again.book = createBook(again.p); again.ledger = createLedger(again.book);
  for (const d of [again, phone, again]) turn(d);
  must(seen(again, 'ring', 'laps')?.n === 4 && seen(phone, 'ring', 'laps')?.n === 4 && phone.ledger.read().sec === 180 && seen(again, 'roam', 'now')?.dirId === 'b', '舊版分頁存過之後，圈數或追回誤點少了');
  // 舊版的裝置把雲端那一列拿掉了，這台還在就補得回去
  items = items.filter((e) => e.id !== 'free'); turn(phone); const late = device({}); turn(late); must(seen(late, 'roam', 'now')?.dirId === 'b', '雲端少了那一列就補不回去');
  // 雲端那一列壞掉
  const odd = device({ free: { ring: { now: near } } }); odd.p.link('u', [{ id: 'free', value: '{"ring":{"now":{"way":"ccw"}}}', updatedAt: 1 }]); must(seen(odd, 'ring', 'now')?.at === near.at, '雲端的環島壞掉，本機的也不見了');

  // 換帳號、刪帳號：不會跑到下一個人那裡
  const home = device({ free: { ring: { now: far, laps: { n: 1 } } }, back: { sec: 9, even: 0, runs: 1, last: null } });
  home.p.link('dad', []); home.p.link('kid', []);
  const reload = () => { const p = createProgress({ storage: home.store }), book = createBook(p); return { p, book, ledger: createLedger(book) }; };
  must(!reload().book.get('ring', 'now') && !reload().ledger.read().runs, '換了帳號，看到上一個人的環島');
  home.p.link('dad', []); must(reload().book.get('ring', 'now')?.at === far.at && reload().ledger.read().sec === 9, '換回原本的帳號，環島不見了');
  const forget = new Function('localStorage', 'uid', `${/function driveForget[\s\S]*?\n}/.exec(file(new URL('../index.html', import.meta.url)))[0]}; driveForget(uid)`);
  const gone = device({ free: { ring: { now: far } }, back: { sec: 9, even: 0, runs: 1, last: null } }); gone.p.link('dad', []); forget(gone.store, 'dad');
  const next = createProgress({ storage: gone.store }); must(!createBook(next).get('ring', 'now') && !createLedger(createBook(next)).read().runs, '刪帳號之後，環島或追回誤點還留著');
}

// 三、通行證：全部能開，到期只收回沒拿到的
{
  const p = createProgress({ storage: memory() });
  must(garage(p).owned === 16 && !garage(p).open('emu3000'), '沒有通行證應該是 16 款');
  openAll(true);
  const all = garage(p);
  must(all.owned === 77 && all.open('emu3000') && all.near === null && all.order.length === 0, '通行證應該 77 款全開');
  const got = p.record(...run(Array.from({ length: 12 }, (_, i) => stop(`s${i}`, `t${i}`)), 1000, { car: 'emu500' }));
  must(got.newCars.length === 0, '通行證期間不該說「拿到新車」');
  must(!Object.keys(p.data().cars).includes('emu3000'), '通行證開的車不能算成自己拿到的');
  const mine = Object.keys(p.data().cars).length; openAll(false);
  must(garage(p).owned === 16 + mine && !garage(p).open('emu3000'), '到期之後，靠玩拿到的車要留著');
}

// 四、登入流程
const HOME = 'trainmap-account-uid', PASS = 'railisland.drive.pass';
let visit = 0;
async function open(seed, signedIn) {
  Object.assign(cloud, { docs: {}, deny: false, writes: 0, between: null });
  globalThis.localStorage = memory(seed); globalThis.signedIn = signedIn; globalThis.refuse = ''; asked = 0; status = 200; answer = { active: true, environment: 'production' };
  const { setTimeout: later } = globalThis, p = createProgress({ storage: localStorage }), mod = await load('core/account.js', `?visit=${++visit}`);
  let booted = false;
  globalThis.setTimeout = (f, ms) => (ms >= 3000 ? (booted = true, 0) : later(f, ms));
  mod.start(p);
  globalThis.setTimeout = later;
  return { p, ...mod, booted };
}
const U = { uid: 'a', email: 'a@example.com' }, fresh = (at = Date.now()) => ({ [HOME]: 'a', [PASS]: JSON.stringify({ uid: 'a', at }) });
{
  const a = await open({});
  must(!a.booted && !a.account.pass, '沒登入過的人不該載登入的程式');
  await a.ready(); must(a.account.loaded && a.account.user === null, '載好之後應該知道沒登入');
  a.p.record(...run([stop('A', 'B')], 10)); must(a.keep() === null && !cloud.writes, '沒登入不能寫雲端');
  await a.signIn('google'); await pause();
  must(a.account.pass === true && localStorage.getItem(HOME) === 'a' && cloud.writes === 1 && a.account.kept, '登入之後要認出通行證、存好紀錄、讓首頁也認得');
  const doc = JSON.parse(cloud.docs['users/a/data/drive']);
  must(same(Object.keys(doc).sort(), ['clientUpdatedAt', 'items', 'kind', 'revision', 'tombstones', 'updatedAt', 'version']) && doc.kind === 'drive', '雲端文件的欄位跟規則不合');
  a.p.record(...run([stop('B', 'C')], 10)); await a.keep(); must(cloud.writes === 2, '開完一趟要存');
  await a.keep(); must(cloud.writes === 2, '沒變就不必再寫');
  await a.signOut();
  must(!a.account.user && !a.account.pass && !localStorage.getItem(HOME) && !localStorage.getItem(PASS) && a.p.data().runs === 2, '登出要收回通行證，紀錄留在這台');
  globalThis.refuse = 'auth/popup-closed-by-user'; await a.signIn('google'); must(!a.account.error && !a.account.busy, '自己關掉登入視窗不算錯誤');
  globalThis.refuse = 'auth/popup-blocked'; await a.signIn('google'); must(a.account.error === 'blocked', '被擋下要說');
}
{
  const a = await open(fresh(), U);
  must(a.account.pass === true && a.booted, '一小時內問過，開頁就要直接能用');
  await a.ready(); await pause(); must(asked === 0 && a.account.kept, '剛問過不必再問');
  const b = await open(fresh(Date.now() - 2 * 864e5), U);
  status = 503; await b.ready(); await pause(); must(asked === 1 && b.account.pass === true, '伺服器出問題，不能把通行證收回');
  const c = await open(fresh(Date.now() - 2 * 864e5), U);
  answer = { active: false, environment: null }; await c.ready(); await pause(); must(c.account.pass === false && !localStorage.getItem(PASS), '明確說沒有才收回');
  const d = await open(fresh(Date.now() - 8 * 864e5), U);
  must(d.account.pass === false, '超過七天沒確認過，不能只看這台記的');
  const { setTimeout: later } = globalThis, waiting = [];
  globalThis.setTimeout = (f, ms) => (ms >= 6e4 ? (waiting.push(f), 0) : later(f, ms));
  status = 503; await d.ready(); await pause(); must(d.account.pass === null && !cloud.writes, '問不到就是還不知道');
  must(waiting.length === 1, '問不到要排下一次再問');
  status = 200; await waiting.pop()?.(); await pause(); globalThis.setTimeout = later;
  must(d.account.pass === true && cloud.writes === 1 && !waiting.length, '伺服器恢復之後要自己認出通行證，也不再一直問');
  const e = await open({ ...fresh(), [HOME]: 'b' }); must(e.account.pass === false, '首頁換了人，不能沿用上一個人的通行證');
  const f = await open({ [HOME]: 'a' }, U); answer = { active: true, environment: 'sandbox' }; await f.ready(); await pause(); must(f.account.pass === false, '測試環境的資格不算');
}
{
  // 雲端擋下來：重新確認一次再存；還是不行就留在本機，不影響遊戲
  const a = await open(fresh(Date.now() - 6e5), U);
  a.p.record(...run([stop('A', 'B')], 10)); cloud.deny = true;
  await a.ready(); await pause(); must(asked === 1 && a.account.stuck && a.account.pass === true && a.p.data().runs === 1, '存不進去要標示還沒存，通行證與紀錄都不動');
  cloud.deny = false; await a.keep(); must(!a.account.stuck && cloud.writes === 1, '之後要能補存');
  // 等雲端回應時又開完一趟、別台先寫了一筆
  a.p.record(...run([stop('B', 'C')], 10));
  const other = createProgress({ storage: memory() }); other.record(...run([stop('X', 'Y')], 70));
  cloud.between = () => { cloud.between = null; const ref = 'users/a/data/drive', doc = JSON.parse(cloud.docs[ref]); doc.items = other.link('a', doc.items).items; cloud.docs[ref] = JSON.stringify(doc); a.p.record(...run([stop('C', 'D')], 10)); a.keep(); };
  await a.keep(); await pause();
  const seen = createProgress({ storage: memory() }); seen.link('a', JSON.parse(cloud.docs['users/a/data/drive']).items);
  must(a.p.data().runs === 4 && seen.data().runs === 4 && seen.data().totalM === 100, `兩邊同時存，少了或多了：這台 ${a.p.data().runs} 趟、雲端 ${seen.data().runs} 趟`);
  // 存到一半登出，換另一個人
  a.p.record(...run([stop('D', 'E')], 10)); cloud.between = () => { cloud.between = null; globalThis.leave(); };
  const before = cloud.writes; globalThis.leave = () => globalThis.RAIL_FIREBASE_TEST_MODULES.signOut(); await a.keep(); must(cloud.writes === before, '登出之後不能再寫到前一個人的雲端');
}

// 五、四語文字：都寫齊、程式用到的都有、沒有用不到的；有歌的歌單都有名字
for (const [key, row] of Object.entries({ ...WORDS, ...MUSIC })) must(row.length === 4 && row.every((x) => x.trim()), `${key} 四語沒有寫齊`);
const code = ['drive/ui/account.js', 'drive/ui/menu.js'].map((f) => file(new URL(`../${f}`, import.meta.url))).join('\n');
for (const key of Object.keys(WORDS)) { const short = key.replace(/^account\.(gift\.)?/, '').replace(/\.d$/, ''); must(new RegExp(`['.]${short.replace('.', '\\.')}['.]`).test(code) || ['blocked', 'failed'].includes(short), `${key} 沒有人用`); }
const { pools, families } = JSON.parse(file(new URL('../data/music.json', import.meta.url)));
for (const p of pools.filter((x) => x.tracks.length)) must(MUSIC[`music.list.${p.id}`]?.[0] === p.zh, `歌單 ${p.id} 沒有名字，或跟首頁不一樣`);
for (const f of families) must(MUSIC[`music.family.${f.id}`]?.[0] === f.zh, `歌單分類 ${f.id} 沒有名字`);
// 六、規則、刪帳號都認得這份文件
const rules = file(new URL('../firestore.rules', import.meta.url)), worker = file(new URL('../worker.js', import.meta.url));
must(rules.match(/'mytrains', 'drive', 'depot'\]/g)?.length === 4 && rules.match(/kind != 'drive' \|\| request\.resource\.data\.items\.size\(\) <= 60\b/g)?.length === 2, 'firestore.rules 沒有放行開車紀錄');
must(/for \(const kind of \['mytrains', 'drive', 'depot'\]\)/.test(worker), 'worker.js 刪帳號沒有刪開車紀錄');

if (errors.length) { console.log(`FAIL 開列車的登入與通行證：${errors.length} 項不對\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log('開列車的登入與通行證檢查通過：兩台相加、換帳號、到期、登入登出、存不進去、同時存、四語與規則都對');
process.exit(0);
