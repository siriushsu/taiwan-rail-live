// 只印了一面的牌子：車窗視角看不到背面，月台上看得到，把同一張圖貼到背面。
// 牌子有多厚從外框量：由背後往牌面打一條線，先碰到的那一面就是背面
const wait = ms => new Promise(r => setTimeout(r, ms));
// 從背面看，前後站的方向相反：下緣那條的兩個站名對調，箭頭留在原位
function swapped(T, map) {
  const im = map.image, w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const y0 = Math.round(h * .775), H = h - y0 - 2, d = x.getImageData(0, y0, w, H).data, base = [d[w * 8], d[w * 8 + 1], d[w * 8 + 2]], ink = i => { for (let y = 0; y < H; y++) { const q = (y * w + i) * 4; if (Math.abs(d[q] - base[0]) + Math.abs(d[q + 1] - base[1]) + Math.abs(d[q + 2] - base[2]) > 90) return true; } return false; };
  const runs = []; for (let i = 2; i < w - 2; i++) if (ink(i)) { const l = runs.at(-1); if (l && i - l[1] < w * .014) l[1] = i; else runs.push([i, i]); }
  const mid = runs.find(l => l[0] < w / 2 && l[1] > w / 2 - 4) || [w / 2, w / 2], L = runs.filter(l => l[1] < mid[0]), R = runs.filter(l => l[0] > mid[1]); if (L.length < 2 || R.length < 2) return map; // 起訖站只有一邊
  const a = [L[1][0] - 3, L.at(-1)[1] + 3], b = [R[0][0] - 3, R.at(-2)[1] + 3], put = ([p, q], at) => x.drawImage(im, p, y0, q - p, H, at, y0, q - p, H); x.fillStyle = `rgb(${base})`; x.fillRect(a[0], y0, a[1] - a[0], H); x.fillRect(b[0], y0, b[1] - b[0], H); put(b, a[0]); put(a, b[1] - (a[1] - a[0]));
  const t = new T.CanvasTexture(c); for (const k of ['colorSpace', 'flipY', 'wrapS', 'wrapT', 'minFilter', 'magFilter', 'anisotropy', 'generateMipmaps']) t[k] = map[k]; t.repeat.copy(map.repeat); t.offset.copy(map.offset); return t;
}
export async function backSigns({ T, scene, hall, alive = () => true }) {
  const ray = new T.Raycaster(); ray.layers.enableAll();
  const thick = (c, n, solid) => { ray.set(c.clone().addScaledVector(n, -.6), n); ray.far = .62; const h = ray.intersectObjects(solid, false)[0]; return h ? .6 - h.distance : 0; };
  if (hall) {
    const root = hall, art = root.children.find(m => / art$/.test(m.name)); if (!art?.material.map) return true; // 地下站的牌子本來就兩面都有字
    root.updateWorldMatrix(true, true);
    const solid = root.children.filter(m => / body$/.test(m.name)), quads = [];
    for (const m of [art, ...root.children.filter(m => m.name === '月台 背面')]) { const p = m.geometry.attributes.position; for (let i = 0; i + 3 < p.count; i += 4) { const q = [0, 1, 2, 3].map(k => new T.Vector3().fromBufferAttribute(p, i + k)), c = q.reduce((a, b) => a.add(b), new T.Vector3()).multiplyScalar(.25), n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize(); quads.push({ m, i, q, c, n }); } }
    const P = [], U = [], I = [], uv = art.geometry.attributes.uv, spin = new T.Matrix3().getNormalMatrix(art.matrixWorld); let work = 0;
    for (const a of quads) {
      if (a.m !== art || quads.some(b => b !== a && b.n.dot(a.n) < -.9 && b.c.distanceTo(a.c) < .5)) continue;
      const n = a.n.clone().applyMatrix3(spin).normalize(), t = thick(a.c.clone().applyMatrix4(art.matrixWorld), n, solid) + .008, b = P.length / 3;
      for (const [k, w] of [[1, 0], [0, 1], [3, 2], [2, 3]]) { const p = a.q[k]; P.push(p.x - a.n.x * t, p.y - a.n.y * t, p.z - a.n.z * t); U.push(uv.getX(a.i + w), uv.getY(a.i + w)); }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3); if (++work % 3 === 0) { await wait(16); if (!alive() || !root.parent) return true; }
    }
    if (!I.length) return true;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const o = new T.Mesh(g, art.material); o.name = '月台牌 背面'; o.layers.mask = art.layers.mask; root.add(o); o.updateWorldMatrix(false, false); return true;
  }
  let some = false; const turn = new T.Matrix4().makeRotationY(Math.PI), M = new T.Matrix4(), c = new T.Vector3(), n = new T.Vector3();
  const list = []; scene.traverse(o => { if (o.name === 'rail-names' && o.isInstancedMesh && !o.userData.back9) list.push(o); });
  for (const o of list) {
    const solid = o.parent.children.filter(m => m.name === 'rail-frames'); if (!solid.length) continue; o.updateWorldMatrix(true, false);
    const b = new T.InstancedMesh(o.geometry, Object.assign(o.material.clone(), { map: swapped(T, o.material.map) }), o.count); b.name = '月台牌 背面'; b.layers.mask = o.layers.mask; b.frustumCulled = false; o.userData.back9 = true;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const W = o.matrixWorld.clone().multiply(M); c.setFromMatrixPosition(W); n.setFromMatrixColumn(W, 2).normalize(); const t = thick(c, n, solid) + .008, L = n.clone().transformDirection(o.matrixWorld.clone().invert()); b.setMatrixAt(i, new T.Matrix4().makeTranslation(-L.x * t, -L.y * t, -L.z * t).multiply(M).multiply(turn)); }
    o.parent.add(b); some = true;
  }
  // 捷運通用月台吊著的海報：四點一張。背面的左右對調，畫面才不會反過來
  const posters = []; scene.traverse(o => { if (o.name === 'platform/posters' && !o.isInstancedMesh && o.geometry.index && !o.userData.back9) posters.push(o); });
  for (const o of posters) {
    o.userData.back9 = true; o.updateWorldMatrix(true, false);
    const solid = o.parent.children.filter(m => m.name === 'platform' && m.isInstancedMesh), at = o.geometry.attributes.position, uv = o.geometry.attributes.uv, ix = o.geometry.index, P = [], U = [], I = [];
    for (let q = 0; q + 5 < ix.count; q += 6) {
      const six = [0, 1, 2, 3, 4, 5].map(k => ix.getX(q + k)), four = [...new Set(six)]; if (four.length !== 4) continue;
      const v = four.map(k => new T.Vector3().fromBufferAttribute(at, k)), pt = k => v[four.indexOf(k)]; n.copy(pt(six[1])).sub(pt(six[0])).cross(new T.Vector3().copy(pt(six[2])).sub(pt(six[0]))).normalize(); if (Math.abs(n.y) > .3) continue;
      c.copy(v[0]).add(v[1]).add(v[2]).add(v[3]).multiplyScalar(.25); const t = thick(c.clone().applyMatrix4(o.matrixWorld), n.clone().transformDirection(o.matrixWorld), solid) + .008, b = P.length / 3;
      v.forEach((a, k) => { const w = v.reduce((x, e, m) => m !== k && Math.abs(e.y - a.y) < .05 ? m : x, k); P.push(a.x - n.x * t, a.y - n.y * t, a.z - n.z * t); U.push(uv.getX(four[w]), uv.getY(four[w])); });
      for (const k of [0, 2, 1, 3, 5, 4]) I.push(b + four.indexOf(six[k]));
    }
    if (!I.length) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const b = new T.Mesh(g, o.material); b.name = '月台牌 背面'; b.layers.mask = o.layers.mask; o.parent.add(b); some = true;
  }
  return some;
}
