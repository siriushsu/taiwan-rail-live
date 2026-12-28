// 開列車挑了聖誕老人的雪橇：車外用跟觀光視角同一個模型，照行車里程擺在軌道上方。
import { buildSleigh } from '../../sleigh-model.mjs';
export function createSled({ T, touch }) {
  const { group, update, seen, aim } = buildSleigh(T, { flakes: touch ? 1000 : 1800 }), eye = new T.Vector3(), ahead = new T.Vector3(), beam = { p: [0, 0, 0], d: [0, -.035, 0] }; let shown = false, clock = 0; group.name = 'sleighTeam'; group.rotation.order = 'YXZ';
  return { key: 'xmas-sleigh', root: group,
    place(scene, n, st, dt) {
      if (group.parent !== scene) scene.add(group); if (!shown) seen(shown = true);
      const w = n.reverse23 ? -1 : 1, p = n.at(st.s), q = n.at(st.s + w * 6), x = q.x - p.x, z = q.z - p.z; group.position.set(p.x, p.y, p.z); group.rotation.set(Math.atan2(q.y - p.y, 6), Math.atan2(-x, -z), 0);
      clock += dt; const env = window.RideEnv?.state; update(clock, Math.abs(st.v || 0) / 3.6, { open: env?.k ?? 1, heavy: env?.wx?.rain > .02 ? 1 : .7, fly: 0 });
    },
    draw(cam) { group.updateMatrixWorld(); cam.getWorldDirection(ahead); group.worldToLocal(eye.copy(cam.position).addScaledVector(ahead, 12)); eye.y += 2; aim(eye); },
    lamp() { const a = group.rotation.y, x = -Math.sin(a), z = -Math.cos(a), p = group.position; beam.p = [p.x + x * 2.4, p.y + 1.7, p.z + z * 2.4]; beam.d = [x, -.035, z]; return beam; },
    leave() { if (shown) seen(shown = false); group.removeFromParent(); }, dispose() { this.leave(); group.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); } };
}
