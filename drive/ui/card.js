// 成績分享圖，直式 4:5。上面是停好的車（車窗頁的 RideBerth.photo），拍不到就用選單上的車款圖；下面是琺瑯站名牌，評等是一面圓牌。
import { t, lang, stationName, stationAlias, pickText } from '../i18n/index.js';
import { h, dateText, seconds } from './menu.js';
import { amount } from './rank.js';
import { boot, call, inApp, onIOS, post } from '../core/app.js';

const W = 1080, H = 1350, touch = () => matchMedia('(pointer: coarse)').matches;
const NAVY = '#26497E', INK = '#1E2C40', PAPER = '#FFFDF6', FRAME = '#99958A', EDGE = '#767061', MUTED = '#6B5F4A';
const TONE = { you: ['#D23C2A', '#A92C1D'], jia: [NAVY, '#1A345C'], yi: ['#1B8F4D', '#126537'], bing: ['#B8741C', '#8A5512'], ding: ['#6B6658', '#4C483E'] };
const FONT = '-apple-system, "PingFang TC", "Noto Sans TC", sans-serif';

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// 沒有停在月台邊的車可以拍：天空、地面，加上選單那張車款圖
async function stand(vehicle) {
  const pic = document.createElement('canvas'), g = pic.getContext('2d'), car = await image(`img/train/${vehicle.id}.webp`), wide = 1180, tall = wide * car.height / car.width, sky = g.createLinearGradient(0, 0, 0, 700);
  pic.width = W; pic.height = H;
  sky.addColorStop(0, '#5F86B4'); sky.addColorStop(1, '#D9E4EA');
  g.fillStyle = sky; g.fillRect(0, 0, W, 700);
  g.fillStyle = '#B9B29F'; g.fillRect(0, 700, W, H);
  g.fillStyle = '#A29A86'; g.fillRect(0, 700, W, 5);
  g.drawImage(car, (W - wide) / 2, 768 - tall, wide, tall);
  return { pic, side: -1 };
}

/**
 * berth 車窗頁的 RideBerth；station、from 站名原文；title 標頭寫哪一種玩法；told 站名下面那一行；big 左下的大字，數字在前、單位在後；say 評語。
 * items 各項分數 { stop, time … }，rows 沒有分項的改寫這幾行 [[名稱, 值]]；mark、grade 評等與它的大類，medal 沒有評等的改寫這幾個字；no 檔名的尾巴
 */
export async function drawCard({ berth, station, from, vehicle, date, no, title, told, big, say, items: marks = {}, rows = [], mark, grade: tone, medal }) {
  const scale = touch() ? 0.8 : 1;                        // 手機拍小一點，顯示卡的記憶體才夠
  const shot = await berth?.photo?.(W * scale, H * scale).catch((e) => console.warn(e)) || await stand(vehicle);
  const [alias, icon] = await Promise.all([stationAlias(station).catch(() => ''), image('/apple-touch-180.png')]);
  const c = document.createElement('canvas'), g = c.getContext('2d'), left = shot.side > 0;   // 月台在左、車在右的站，圓牌放左邊才不會蓋住車頭
  c.width = W; c.height = H;
  c.lang = lang;

  const font = (size, weight) => { g.font = `${weight} ${size}px ${FONT}`; };
  const width = (text, size, weight, gap = 0) => { font(size, weight); return g.measureText(text).width + gap * [...text].length; };
  const fit = (text, size, weight, max, gap = 0) => { while (size > 12 && width(text, size, weight, gap * size) > max) size--; return size; };
  /** gap 是字距，要一個字一個字畫。回傳畫到哪裡 */
  const write = (text, x, y, size, weight, color, { align = 'left', gap = 0, bold = 0 } = {}) => {
    const long = width(text, size, weight, gap);
    x -= align === 'right' ? long : align === 'center' ? long / 2 : 0;
    g.fillStyle = g.strokeStyle = color; g.lineWidth = bold; g.lineJoin = 'round';
    const put = (s, at) => { g.fillText(s, at, y); if (bold) g.strokeText(s, at, y); };
    if (gap) for (const s of text) { put(s, x); x += g.measureText(s).width + gap; } else { put(text, x); x += long; }
    return x;
  };
  const box = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const shade = (y0, y1, ...stops) => { const s = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([k, color]) => s.addColorStop(k, color)); return s; };
  const shadow = (color, blur, y) => { g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetY = y; };
  const flat = () => shadow('transparent', 0, 0);

  g.drawImage(shot.pic, 0, 0, W, H);
  g.fillStyle = shade(0, 360, [0, 'rgba(14,22,38,.62)'], [0.6, 'rgba(14,22,38,.46)'], [1, 'rgba(14,22,38,0)']);
  g.fillRect(0, 0, W, 360);

  // 左上角
  shadow('rgba(0,0,0,.3)', 18, 6);
  box(42, 38, 88, 88, 20, EDGE);
  flat();
  box(44, 40, 84, 84, 18, FRAME); box(50, 46, 72, 72, 12, '#FDFDFB');
  g.drawImage(icon, 24, 32, 134, 62, 51, 66, 70, 32.4);
  write(t('card.brand'), 146, 76, 42, 800, PAPER, { gap: lang === 'zh-TW' || lang === 'ja' ? 6 : 0 });
  const head = `${t('menu.title')}・${title}`;
  write(head, 146, 115, fit(head, 27, 600, 860, 1.5 / 27), 600, PAPER, { gap: 1.5 });

  // 評語
  shadow('rgba(8,14,26,.55)', 14, 3);
  write(say, 44, 214, fit(say, 66, 800, 992), 800, PAPER);
  flat();

  // 站名牌
  shadow('rgba(8,14,26,.45)', 50, 22);
  box(36, 814, 1008, 504, 42, EDGE);
  flat();
  box(40, 818, 1000, 496, 38, FRAME);
  box(53, 831, 974, 470, 25, shade(831, 1301, [0, '#FFFFFF'], [0.6, '#FBFAF4'], [1, '#EFEDE2']));
  g.save();
  g.beginPath(); g.roundRect(53, 831, 974, 470, 25); g.clip();
  g.fillStyle = NAVY; g.fillRect(53, 1231, 974, 70);
  g.restore();

  // 站名放不下就縮小，羅馬字換到下一行
  const name = stationName(station), x = left ? 405 : 105, max = left ? 570 : 590, wide = /^[\x20-\u024f]+$/.test(name) ? 0 : 0.12;
  const also = alias && alias !== name ? alias : '';
  if (width(name, 124, 800, wide * 124) + 26 + width(also, 38, 600) <= max) write(also, write(name, x, 964, 124, 800, NAVY, { gap: wide * 124, bold: 2 }) + 12, 964, 38, 600, NAVY);
  else {
    write(name, x, also ? 932 : 950, fit(name, 92, 800, max, wide / 3), 800, NAVY, { gap: wide / 3 * fit(name, 92, 800, max, wide / 3), bold: 2 });
    write(also, x, 978, fit(also, 32, 600, max), 600, NAVY);
  }

  write(told, 107, 1029, fit(told, 31, 600, 866), 600, MUTED);

  const [, sum, unit] = /^([\d.:]+)\s*(.*)$/.exec(big), room = 420 - 14 - width(unit, 44, 700);
  write(unit, write(sum, 97, 1204, fit(sum, 164, 800, room, -7 / 164), 800, INK, { gap: -7 }) + 14, 1204, 44, 700, NAVY);

  rows.slice(0, 4).forEach(([k, v], i, all) => {
    const y = 1205 - 44 * (all.length - 1 - i), long = width(v, 29, 800);
    write(k, 547, y, fit(k, 29, 600, 416 - long), 600, NAVY);
    write(v, 977, y, 29, 800, INK, { align: 'right' });
  });
  const items = ['stop', 'time', 'smooth', 'greet', 'rules'].map((k) => [t(`result.${k}`), marks[k]]).filter(([, n]) => Number.isFinite(n)).slice(0, 4);
  const col = Math.max(...items.map(([k]) => width(k, 29, 600))), bar = 547 + col + 16, end = 901;
  items.forEach(([k, n], i) => {
    const y = 1195 - 40 * (items.length - 1 - i);
    write(k, 547, y + 10, 29, 600, NAVY);
    box(bar, y - 6, end - bar, 12, 6, '#D9D5C6');
    if (n > 0) box(bar, y - 6, Math.max(12, (end - bar) * n / 100), 12, 6, NAVY);
    write(String(Math.round(n)), 977, y + 10, 29, 800, INK, { align: 'right' });
  });

  // 底列：起訖、車款、網址，太長一起縮
  const ends = [stationName(from), name], car = pickText(vehicle.name), site = 'railisland.tw/drive', parts = [ends[0], ends[1], car, site];
  let size = 30;
  while (size > 16 && parts.reduce((sum, s) => sum + width(s, size, 700), 102 + 56) > 894) size--;
  const y = 1266 + size * 0.36, a = write(ends[0], 93, y, size, 700, PAPER) + 14, b = write(ends[1], a + 88, y, size, 700, PAPER);
  g.beginPath(); g.moveTo(a, 1266); g.lineTo(a + 62, 1266); g.lineWidth = 3.4; g.stroke();
  g.beginPath(); g.moveTo(a + 74, 1266); g.lineTo(a + 58, 1259); g.lineTo(a + 58, 1273); g.fill();
  const last = 987 - width(site, size, 600);
  write(site, last, y, size, 600, PAPER);
  write(car, (b + last) / 2, y, size, 700, PAPER, { align: 'center' });

  // 評等圓牌
  const [color, dark] = TONE[tone] ?? TONE.jia, cx = left ? 218 : 856, cy = 822, disc = (r, fill) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = fill; g.fill(); };
  shadow('rgba(8,14,26,.42)', 32, 10);
  disc(146, dark);
  flat();
  disc(142, PAPER); disc(134, color); disc(92, PAPER);
  /** 沿著圓寫一圈。r 是字腳離圓心多遠，under 是寫在下半圈 */
  const ring = (text, r, gap, under) => {
    const size = fit(text, 25, 700, 300, gap / 25), long = width(text, size, 700, gap) - gap, turn = under ? -1 : 1;
    let at = -long / 2;
    g.fillStyle = PAPER;
    for (const s of text) {
      const w = g.measureText(s).width, angle = turn * (at + w / 2) / r;
      g.save(); g.translate(cx, cy); g.rotate(angle); g.fillText(s, -w / 2, under ? r : -r); g.restore();
      at += w + gap;
    }
  };
  ring(`${t('card.brand')} ${t('menu.title')}`, 110, lang === 'zh-TW' ? 7 : 2);
  ring(date.replaceAll('-', '.'), 125, 3, true);
  // 甲上上：甲寫大，上上直排在右邊
  const grade = medal ?? t(`score.grade.${mark}`), more = lang === 'zh-TW' && !medal ? [...grade.slice(1)] : [];
  if (more.length) {
    write(grade[0], cx - 26, cy + 38, 104, 800, color, { align: 'center', bold: 2 });
    more.forEach((s, i) => write(s, cx + 55, cy + 19 + (i - (more.length - 1) / 2) * 52, 52, 800, color, { align: 'center', bold: 1 }));
  } else { const big = fit(grade, 136, 800, 156); write(grade, cx, cy + big * 0.36, big, 800, color, { align: 'center', bold: big > 100 ? 2 : 0 }); }

  const blob = await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.92));
  return blob && new File([blob], `railisland-${date.replaceAll('-', '')}-${no}.jpg`, { type: 'image/jpeg' });
}

/** 一趟開完，圖上寫什麼：今日任務與本週挑戰寫大家在比的那個數字，其他寫總分。task 是那一題，tallied 是拉把手的題目算出來的成績 */
export function wording({ config, run, vehicle, result, last, versus, task, tallied, say }) {
  const n = result.stops.filter((s) => s.stops && s.complete).length, date = run.duty ?? config.date ?? run.date;
  const [told, big] = run.duty ? [t('card.replay', { d: dateText(date), no: run.no }) + (versus ? t(`card.${versus.word}`, { n: versus.n }) : '')]
    : tallied ? [t(/^(fast|water)$/.test(task.kind) ? 'week.sum.quick' : `week.sum.${task.kind}`, { n: tallied.marks.length }), amount(task.kind, tallied.score)]
    : task && Number.isFinite(result.gap) ? [t('today.sum', { n }), t('board.sec', { s: seconds(result.gap) })]
    : [`${dateText(date)}・${t('free.stops', { n })}・${(result.distance / 1000).toFixed(1)} km`];
  return {
    station: last.to, from: run.legs[0].from, vehicle, date, say, told, big: big ?? `${Math.round(result.total * 10) / 10} ${t('card.points')}`, items: result.items, mark: result.mark, grade: result.grade,
    title: run.duty ? t('assist.duty') : task ? titleOf(task) : t(`assist.${result.assist}`), no: run.duty ? run.no : task?.id ?? vehicle.id,
  };
}
const titleOf = (task) => (task.id === 'weekly' ? `${t('mission.weekly.t')}・${t(`week.t.${task.kind}`)}` : t('mission.daily.t'));
/** 自由模式的：story 是 ui/free.js 算好的結算。大字寫開了幾公里，圓牌寫另一個數字 */
export function tale({ config, run, vehicle, last, story }) {
  const [big, medal] = story.big.endsWith('km') ? [story.big, story.sub] : [story.sub, story.big], date = config.date ?? run.date;
  return {
    station: story.to ?? last.to, from: story.from ?? run.legs[0].from, vehicle, date, say: story.why ?? story.title, told: `${dateText(date)}・${t('free.tag')}`, big, medal,
    rows: story.rows?.[1], title: config.week ? titleOf(config.week) : t(`${config.free}.t`), no: config.week ? 'weekly' : config.free,
  };
}

// ── 成績頁上的分享。share：{ text, url, card 正在做的圖 }；圖做不出來、舊版 App 收不了圖，就照舊給文字 ──
const base64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(file); });
function download(file) {
  const a = h('a', { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
export async function send(share, button) {
  const file = await share.card;
  if (file && inApp && boot.photo) return post({ type: 'photo', name: file.name, data: await base64(file) });
  if (inApp) return post({ type: 'share', text: share.text, url: share.url });
  if (file && touch() && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  if (file) download(file);
  else if (navigator.share) return navigator.share({ text: share.text, url: share.url }).catch(() => {});
  await navigator.clipboard.writeText(`${share.text} ${share.url}`);
  button.textContent = t(file ? 'result.saved' : 'result.copied');
}
// 收得了圖但不會自己存的 App：iPhone 的分享面板裡就有「儲存影像」，Android 的沒有，不放這顆
const keeps = !inApp || boot.save || (boot.photo && onIOS);
async function save(share, button) {
  const file = await share.card;
  if (!file) return;
  if (!inApp) return download(file);
  const data = await base64(file);
  if (!boot.save) return post({ type: 'photo', name: file.name, data });
  button.textContent = await call('photo', { name: file.name, data, save: true }).then(() => t('card.saved'), (e) => t(e.message === 'denied' ? 'card.denied' : 'card.unsaved'));
}
const button = (key, share, act, main) => h('button', { type: 'button', class: main ? 'dm-back dm-main' : 'dm-back', onclick: (e) => act(share, e.currentTarget) }, t(key));
/** 分享、下載兩顆鈕 */
export function shareButtons(share, main) {
  const keep = share.card && keeps && button('card.save', share, save);
  share.card?.then((file) => { if (!file && keep) keep.remove(); });
  return [button(share.card && (!inApp || boot.photo) ? 'card.share' : share.label ?? 'result.share', share, send, main), keep];
}
/** 任務開完：圖直接放在成績下面。friend 是傳給朋友比的那段文字 */
export function cardBox(share, friend) {
  const img = h('img', { alt: '', width: W, height: H }), box = h('section', { class: 'dm-card' }, img, h('div', null, shareButtons(share, true), friend && button(friend.label, friend, send)));
  share.card?.then((file) => { if (file) Object.assign(img, { src: URL.createObjectURL(file), alt: t('card.alt') }); else img.remove(); });
  return box;
}
