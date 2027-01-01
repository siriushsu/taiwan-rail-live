// 登入、通行證、開車紀錄存進帳號。跟首頁同一個帳號，在首頁登入過這裡就認得；沒登入過的人不載 Firebase。
import { openAll } from './unlock.js';
import { inApp, boot, call, hear } from './app.js';

const SDK = 'https://www.gstatic.com/firebasejs/12.16.0/firebase-';
const HOME = 'trainmap-account-uid';                       // 首頁也用這個記「這台裝置登入的是誰」
const PASS = 'railisland.drive.pass';                      // 上次問到有通行證：{ uid, at }
const TRUST = 7 * 864e5, ASK = 36e5, AGAIN = 6e4;          // 連不上時上次的答案算幾天；多久之內不必再問；被雲端擋下時隔多久才再問

/** loaded：登入的程式載好了、知道有沒有登入。pass：null 是還沒問到。kept：紀錄上次存進帳號的時間 */
export const account = { loaded: false, user: null, pass: false, asking: false, busy: '', error: '', kept: 0, stuck: false, down: false };
const ears = new Set();
/** f(這次有沒有換了什麼會影響選單的：'pass' 通行證、'data' 別台的紀錄進來了) */
export const listen = (f) => { ears.add(f); return () => ears.delete(f); };
const tell = (what) => { for (const f of [...ears]) f(what); };
const store = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* 存不了就下次再問 */ } };
const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
function last(uid) {
  try { const x = JSON.parse(load(PASS)); return x.uid === uid && Date.now() - x.at < TRUST ? x : null; } catch { return null; }
}

let fb, auth, db, progress, booting, putting, more = false, askedAt = 0, again = 0;

function hold(pass) {
  const was = account.pass;
  account.pass = pass;
  openAll(!!pass);
  tell(!!was !== !!pass ? 'pass' : undefined);
}

/** 開頁時呼叫一次。登入過的人先照上次問到的，過幾秒再到背景確認 */
export function start(p) {
  progress = p;
  if (inApp) { hear('account', settle); return settle(boot.account); }
  const uid = load(HOME);
  if (!uid) return;
  if (last(uid)) hold(true);
  setTimeout(ready, 3000);
  addEventListener('online', () => { if (account.down) ready(); else if (account.pass === null) check(); else if (account.stuck) keep(); });
}

// 放在 App 裡：登入與通行證都由 App 說，這裡不載 Firebase
function settle({ uid = null, pass = false } = {}) {
  if (account.loaded && account.pass === pass && (account.user?.uid ?? null) === uid) return;
  Object.assign(account, { loaded: true, user: uid ? { uid } : null, kept: 0, stuck: false, error: '' });
  hold(pass);
  keep();
}

/** 要看別台的紀錄才對的那一頁打開了，就不等那三秒 */
export const hurry = () => { if (!inApp && load(HOME)) ready(); };

async function modules() {
  if (window.RAIL_FIREBASE_TEST_MODULES) return window.RAIL_FIREBASE_TEST_MODULES;
  const all = await Promise.all([...['app', 'auth', 'firestore-lite'].map((x) => import(`${SDK}${x}.js`)), import('../../firebase-config.js')]);
  return Object.assign({}, ...all);
}
/** 載登入用的程式，回來時已經知道有沒有登入。登入視窗要在按下去的那一刻打開，所以畫登入鈕之前先叫這個 */
export const ready = () => booting ??= (async () => {
  account.down = false;
  fb = await modules();
  const app = fb.initializeApp(window.RAIL_FIREBASE_CONFIG);
  auth = fb.getAuth(app);
  db = fb.getFirestore(app);
  auth.languageCode = document.documentElement.lang;
  await new Promise((done) => fb.onAuthStateChanged(auth, (user) => { account.loaded = true; arrive(user); done(); }));
})().catch((e) => { console.warn('account', e); booting = null; account.down = true; tell(); });

function arrive(user) {
  account.user = user;
  Object.assign(account, { kept: 0, stuck: false, error: '' });
  if (!user) { store(PASS, null); return hold(false); }
  store(HOME, user.uid);
  const seen = last(user.uid);
  hold(seen ? true : null);
  if (seen && Date.now() - seen.at < ASK) keep(); else check();
}

// 問這個帳號有沒有通行證。問不到時照舊，只有明確說沒有才收回
async function ask() {
  const { user } = account;
  account.asking = true; askedAt = Date.now(); tell();
  try {
    const token = await fb.getIdToken(user);
    const answer = await fetch(new URL('../../api/plus-status', import.meta.url), { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
    if (!answer.ok) throw new Error(`plus-status ${answer.status}`);
    const { active, environment } = await answer.json(), pass = active === true && environment !== 'sandbox';
    if (account.user !== user) return;
    store(PASS, pass ? JSON.stringify({ uid: user.uid, at: Date.now() }) : null);
    account.asking = false;
    hold(pass);
  } catch (e) { console.warn('account', e); }
  if (account.user === user) { account.asking = false; tell(); }
}

/** 問不到就隔一分鐘再問，問到為止：新裝置第一次登入剛好遇到伺服器忙，不必自己重來 */
export const check = () => ask().then(() => {
  clearTimeout(again);
  if (account.user && account.pass === null) again = setTimeout(check, AGAIN);
  return keep();
});

/** 把紀錄存進帳號，別台的也拿回來。開完一趟、環島停好一站叫一次；沒有通行證就什麼都不做 */
export function keep() {
  if (!account.user || !account.pass) return null;
  if (putting) { more = true; return putting; }
  return putting = (inApp ? send : put)(account.user).catch((e) => { console.warn('account', e); account.stuck = true; }).then(() => {
    putting = null;
    tell();
    if (more) { more = false; return keep(); }
  });
}
async function put(user, retried) {
  const ref = fb.doc(db, 'users', user.uid, 'data', 'drive'), before = JSON.stringify(progress.data());
  try {
    await fb.runTransaction(db, async (tx) => {
      const seen = await tx.get(ref);
      if (account.user !== user) throw new Error('left');  // 等的時候登出了，別把這台的紀錄記到他名下
      const all = progress.link(user.uid, seen.exists() ? seen.data().items ?? [] : []);
      if (!all) throw new Error('storage');
      const at = Date.now();
      if (!all.same) tx.set(ref, { version: 1, kind: 'drive', revision: at, clientUpdatedAt: at, items: all.items, tombstones: [], updatedAt: fb.serverTimestamp() });
    });
  } catch (e) {
    // 雲端認的是伺服器記的那份資格，會過期；再問一次就會更新
    if (e.code !== 'permission-denied' || retried || Date.now() - askedAt < AGAIN) throw e;
    await ask();
    if (account.user !== user || !account.pass) return;
    return put(user, true);
  }
  Object.assign(account, { kept: Date.now(), stuck: false });
  if (JSON.stringify(progress.data()) !== before) tell('data');
}

// 放在 App 裡：讀寫由 App 代勞。寫的時候帶著讀到的版本，中間被別台改過就拿新的那份再併一次
async function send(user) {
  const before = JSON.stringify(progress.data());
  let seen = await call('cloud', { op: 'get' });
  for (let left = 4; ; left--) {
    if (account.user !== user) throw new Error('left');
    const all = progress.link(user.uid, seen.items ?? []);
    if (!all) throw new Error('storage');
    if (all.same) break;
    if (!left) throw new Error('busy');
    const at = Date.now(), answer = await call('cloud', { op: 'put', base: seen.revision ?? null, revision: at, items: all.items });
    if (!answer.stale) break;
    seen = answer;
  }
  Object.assign(account, { kept: Date.now(), stuck: false });
  if (JSON.stringify(progress.data()) !== before) tell('data');
}

/** 登入的憑證，領點數時給伺服器認人。拿不到都算一時領不到；只有舊版 App（開頁時沒給 photo）不會回答，連著網還等不到就丟 'app'（請人更新） */
export const token = async () => {
  if (!inApp) return fb.getIdToken(account.user);
  const asked = call('token');
  return (await (boot.photo ? asked : Promise.race([asked, new Promise((_, no) => setTimeout(() => no(new Error(navigator.onLine === false ? 'net' : 'app')), 8000))]))).token;
};

/** 'google' 或 'apple'。要在按鈕的 click 裡直接叫，前面不能等別的，瀏覽器才准開視窗 */
export async function signIn(name) {
  const provider = name === 'apple' ? new fb.OAuthProvider('apple.com') : new fb.GoogleAuthProvider();
  if (name === 'apple') { provider.addScope('email'); provider.addScope('name'); }
  Object.assign(account, { busy: name, error: '' }); tell();
  try { await fb.signInWithPopup(auth, provider); }
  catch (e) {
    console.warn('account', e);
    if (!/popup-closed|cancelled|user-cancel/.test(e.code)) account.error = /popup-blocked/.test(e.code) ? 'blocked' : 'failed';
  }
  account.busy = ''; tell();
}

/** 登出前把剛開的先存好。紀錄留在這台裝置 */
export async function signOut() {
  account.busy = 'out'; tell();
  await Promise.race([keep(), new Promise((done) => setTimeout(done, 4000))]);
  try { await fb.signOut(auth); store(HOME, null); } catch (e) { console.warn('account', e); account.error = 'failed'; }
  account.busy = ''; tell();
}
