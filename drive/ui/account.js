// 通行證那一頁，和我的紀錄裡通往它的那一行。
import { account, check, listen, ready, signIn, signOut } from '../core/account.js';
import { GROUPS } from '../data/unlocks.js';
import { VEHICLES, byId } from '../data/vehicles.js';
import { t } from '../i18n/index.js';
import { h, bits, picture } from './menu.js';
import { boot, inApp, post } from '../core/app.js';

const STORES = [['App Store', 'https://apps.apple.com/tw/app/id6792673516'], ['Google Play', 'https://play.google.com/store/apps/details?id=tw.railisland.app']];
const EARN = GROUPS.reduce((n, g) => n + g.cars.length, 0);   // 要靠玩解鎖的有幾款
const COVER = ['tengyun', 'ck101', 'shay31'];   // 這頁在介紹通行證，只放老蒸汽機車，不拿現役車和觀光列車當招牌

// 登入狀態變了就重畫這一塊，鍵盤焦點留在裡面
function live(el, content) {
  el.dataset.account = '';
  el.paint = () => { const held = el.contains(document.activeElement); el.replaceChildren(...content().flat().filter(Boolean)); if (held) el.focus(); };
  el.paint();
  return el;
}
listen(() => { for (const el of document.querySelectorAll('[data-account]')) el.paint(); });

const say = (key, props = null) => h('p', props, bits(t(`account.${key}`)));
const button = (key, onclick) => h('button', { type: 'button', class: 'dm-back', disabled: !!account.busy, onclick }, t(`account.${key}`));
const wrong = () => account.error && say(account.error, { class: 'dm-oops', role: 'alert' });

function who() {
  const { user, pass, asking, stuck, kept } = account, name = user.displayName || user.email;
  return [
    name && h('p', { class: 'dm-who' }, h('b', null, name), user.displayName && user.email && h('small', null, user.email)),
    ...(asking ? [say('asking')] : pass === null ? [say('unknown'), button('retry', check)]
      : pass ? [h('h2', null, t('account.on')), say(stuck ? 'stuck' : kept ? 'kept' : 'saving')]
        : [h('h2', null, t('account.none')), say('none.d'), button('again', check)]),
    h('div', { class: 'dm-out' }, button('out', signOut), say('out.d', { class: 'dm-note' })), wrong(),
  ];
}
// 放在 App 裡：登入和通行證都開 App 自己的頁
const ask = (type, look = 'dm-back') => h('button', { type: 'button', class: look, onclick: () => post({ type }) }, t(`app.${type}`));
function desk() {
  const { user, pass, stuck, kept } = account;
  if (!pass) return [ask('pass', 'dm-go')];
  return [h('h2', null, t('account.on')), ...(user ? [say(stuck ? 'stuck' : kept ? 'kept' : 'saving')] : [h('p', null, bits(t('app.local'))), ask('login')])];
}
const doors = (then) => h('div', { class: 'dm-doors' }, ['google', window.RAIL_APPLE_LOGIN && 'apple'].filter(Boolean).map((name) => button(name, () => signIn(name).then(then ?? (() => {})))));
/** 別的頁要人登入時放的：lead 一句為什麼，then 登入視窗關了之後 */
export const signHere = (app, lead, then) => (inApp ? [h('p', null, lead), ask('login')] : app !== null ? [say('inside')] : account.loaded ? [h('p', null, lead), doors(then), wrong()] : [say('down')]).filter(Boolean);
function door(app) {
  if (inApp) return desk();
  if (account.user) return who();
  if (app !== null) return [say('inside')];
  if (account.down) return [say('down'), button('retry', ready)];
  if (!account.loaded) return [say('loading')];
  return [say('have'), doors(), wrong()];
}

/** app：在別的 App 裡打開的時候是那個 App 的名字，不是就 null */
export function accountPage(app) {
  if (app === null && !inApp) ready();
  const gift = (key, n) => h('div', null, h('dt', null, t(`account.gift.${key}`)), h('dd', null, bits(t(`account.gift.${key}.d`, { n }))));
  return [
    h('section', { class: 'dm-hard dm-pass' }, h('div', { class: 'dm-cover' }, COVER.map((id) => picture(byId(id)))), h('dl', null, gift('cars', VEHICLES.length), gift('log'), gift('music'))),
    live(h('section', { class: 'dm-sign', role: 'status', tabindex: '-1' }), () => door(app)),
    live(h('div', null), () => [
      !account.pass && h('p', { class: 'dm-note dm-mid' }, bits(t('account.free', { n: EARN }))),
      // 舊版 App 開頁時沒給車庫的車，在那裡開不了，就不提
      h('p', { class: 'dm-note dm-mid' }, bits(t(inApp && !boot.garage ? 'account.after.app' : 'account.after', { n: VEHICLES.length - EARN }))),
      !account.pass && !inApp && h('p', { class: 'dm-links dm-buy' }, h('span', null, t('account.buy')), h('span', null, STORES.map(([name, href]) => h('a', { href, target: '_blank', rel: 'noopener' }, name)))),
    ]),
  ];
}
/** 我的紀錄最上面那一行：紀錄存在哪裡 */
export const accountLine = (onclick) => live(h('button', { type: 'button', class: 'dm-back dm-other dm-where', onclick }), () => account.pass
  ? [h('span', null, `${t('account.on')}・${t(!account.user ? 'app.local.short' : account.stuck ? 'account.stuck.short' : account.kept ? 'account.kept' : 'account.saving')}`)] : bits(t('account.records')));
