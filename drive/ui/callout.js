// 確認呼喚：把前方最近的一樣東西喊出來。同一樣只算一次，沒有可喊的回 null。
import { t, stationName } from '../i18n/index.js';

const SEE = 800, STATION = 1200;

export function createCallout() {
  const done = new Set();
  return ({ m, phase, signal, limit, leg, toStop }) => {
    const seen = [];
    const add = (key, dist, reach, what, word) => { if (dist > 0 && dist < reach && !done.has(key)) seen.push({ key, dist, text: t('call.say', { what, word }) }); };
    if (signal) add(`${Math.round(signal.m)} ${signal.aspect}`, signal.dist, SEE, t(`call.${signal.kind}`), t(`call.${signal.aspect}`));
    else if (/dwell|closing/.test(phase)) add(`start ${leg.index}`, 1, SEE, t('call.start'), t('call.ok'));
    if (limit.next) add(`limit ${Math.round((m + limit.next.dist) / 10)}`, limit.next.dist, SEE, t('hud.limit'), limit.next.kmh);
    if (!/dwell|closing/.test(phase)) add(`stop ${leg.index}`, toStop, STATION, stationName(leg.to), t(leg.stops ? 'call.stop' : 'call.pass'));
    const near = seen.sort((a, b) => a.dist - b.dist)[0];
    if (!near) return null;
    done.add(near.key);
    return near.text;
  };
}
