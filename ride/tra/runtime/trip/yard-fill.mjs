import {fill} from './yard-fill-data.mjs';
/** 加上站外場線。手工補過的同一股只補了一段時，接成一條。 */
export function yardFill(t, lines) {
  const more = fill[t.id + '/' + t.i];
  if (!more) return lines;
  const out = [...lines], touch = (p, q) => Math.abs(p[0] - q[0]) < 2.1 && Math.abs(p[1] - q[1]) < .4;
  for (const [way, stop, points] of more) {
    const path = points.map(p => [...p]), k = out.findIndex(q => +q.way === way && (touch(q.at(-1), path[0]) || touch(path.at(-1), q[0]))), old = out[k];
    if (!old) { out.push(Object.assign(path, {way, stop})); continue; }
    const after = touch(old.at(-1), path[0]), joined = after ? [...old, ...path.filter(p => p[0] > old.at(-1)[0] + .1)] : [...path.filter(p => p[0] < old[0][0] - .1), ...old];
    out[k] = Object.assign(joined, {...Object.fromEntries(Object.entries(old).filter(([key]) => isNaN(key))), stop: after ? (old.stop & 1) | (stop & 2) : (old.stop & 2) | (stop & 1)});
  }
  return out;
}
