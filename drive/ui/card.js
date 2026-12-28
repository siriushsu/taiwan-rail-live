// 挑戰的成績分享圖，直式 4:5。上面是停好的車（車窗頁的 RideBerth.photo），下面是琺瑯站名牌，評等是一面圓牌。
import { t, lang, stationName, stationAlias, pickText } from '../i18n/index.js';
import { dateText } from './menu.js';

const W = 1080, H = 1350, SMALL = matchMedia('(pointer: coarse)').matches ? 0.8 : 1;   // 手機拍小一點，顯示卡的記憶體才夠
const NAVY = '#26497E', INK = '#1E2C40', PAPER = '#FFFDF6', FRAME = '#99958A', EDGE = '#767061', MUTED = '#6B5F4A';
const TONE = { you: ['#D23C2A', '#A92C1D'], jia: [NAVY, '#1A345C'], yi: ['#1B8F4D', '#126537'], bing: ['#B8741C', '#8A5512'], ding: ['#6B6658', '#4C483E'] };
const FONT = '-apple-system, "PingFang TC", "Noto Sans TC", sans-serif';

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** berth 車窗頁的 RideBerth；station、from 站名原文；versus 跟真車比（duty.js 算的），沒有就不寫；say 評語。拍不到車回傳 null */
export async function drawCard({ berth, station, from, vehicle, date, no, versus, result, say }) {
  const shot = await berth?.photo?.(W * SMALL, H * SMALL);
  if (!shot) return null;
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
  write(`${t('menu.title')}・${t('assist.duty')}`, 146, 115, 27, 600, PAPER, { gap: 1.5 });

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

  const told = t('card.replay', { d: dateText(date), no }) + (versus ? t(`card.${versus.word}`, { n: versus.n }) : '');
  write(told, 107, 1029, fit(told, 31, 600, 866), 600, MUTED);

  const total = String(Math.round(result.total * 10) / 10);
  write(t('card.points'), write(total, 97, 1204, 164, 800, INK, { gap: -7 }) + 14, 1204, 44, 700, NAVY);

  const items = ['stop', 'time', 'smooth', 'rules'].map((k) => [t(`result.${k}`), result.items[k]]).filter(([, n]) => Number.isFinite(n));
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
  const [color, dark] = TONE[result.grade], cx = left ? 218 : 856, cy = 822, disc = (r, fill) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = fill; g.fill(); };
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
  const grade = t(`score.grade.${result.mark}`), more = lang === 'zh-TW' ? [...grade.slice(1)] : [];
  if (more.length) {
    write(grade[0], cx - 26, cy + 38, 104, 800, color, { align: 'center', bold: 2 });
    more.forEach((s, i) => write(s, cx + 55, cy + 19 + (i - (more.length - 1) / 2) * 52, 52, 800, color, { align: 'center', bold: 1 }));
  } else { const big = fit(grade, 136, 800, 156); write(grade, cx, cy + big * 0.36, big, 800, color, { align: 'center', bold: big > 100 ? 2 : 0 }); }

  const blob = await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.92));
  return blob && new File([blob], `railisland-${date.replaceAll('-', '')}-${no}.jpg`, { type: 'image/jpeg' });
}
