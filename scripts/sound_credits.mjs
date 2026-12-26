// 列車聲音的錄音標注。唯一來源是 drive/audio/bank.js 的 CREDITS，這裡只排版：資料來源頁的清單、ride/credits.txt 的「列車聲音」那一段。
// 兩處都由 build_aeo_pages.mjs 寫檔、--check 比對；錄音有增減就重跑它，不要直接改那兩處。
import { CREDITS } from '../drive/audio/bank.js';

const CC = 'https://creativecommons.org/';
export function licenseUrl(name) {
  if (name === 'CC0 1.0') return `${CC}publicdomain/zero/1.0/`;
  if (name === 'Public Domain Mark 1.0') return `${CC}publicdomain/mark/1.0/`;
  const hit = /^CC (BY|BY-SA) (\d\.\d)$/.exec(name);
  if (!hit) throw new Error(`錄音標注有不認識的授權：${name}`);
  return `${CC}licenses/${hit[1].toLowerCase()}/${hit[2]}/`;
}

// 資料來源頁：一位錄音者一列。人名與標題照原文，不翻譯；自錄的寫在這一段的說明裡，不列在這裡
export function soundCreditRows(escapeHtml) {
  const authors = new Map();
  for (const credit of Object.values(CREDITS)) if (credit.url) authors.set(credit.author, [...authors.get(credit.author) || [], credit]);
  return [...authors].map(([author, credits]) => `<div class="fact-row"><div class="fact-label" translate="no">${escapeHtml(author)}</div><div class="fact-value"><ul class="credit-list">${credits.map(c => `<li><a translate="no" href="${escapeHtml(c.url)}">${escapeHtml(c.title)}</a>${c.license ? ` · <a href="${licenseUrl(c.license)}">${c.license}</a>` : ''}</li>`).join('')}</ul></div></div>`).join('\n    ');
}

// ride/credits.txt：每一段錄音一節，四語的說明各一行
const HEAD = '列車聲音 / Train sounds', NEXT = '乘客動作 / Passenger motion';
export function withSoundCredits(text) {
  const one = value => Array.isArray(value) ? value.join(' / ') : value;
  const list = Object.values(CREDITS).map(c => [one(c.author), `“${one(c.title)}”`, ...(c.url ? [c.url] : []), ...(c.license ? [`${c.license} · ${licenseUrl(c.license)}`] : []), ...c.note].join('\n'));
  const from = text.indexOf(`${HEAD}\n`), to = text.indexOf(`${NEXT}\n`);
  if (to < 0) throw new Error(`ride/credits.txt 找不到「${NEXT}」`);
  return `${text.slice(0, from < 0 ? to : from)}${HEAD}\n\n${list.join('\n\n')}\n\n${text.slice(to)}`;
}
