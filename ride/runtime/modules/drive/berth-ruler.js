// 月台上的停車尺：貼在停車點旁邊的一條標示，零的位置就是車頭該停的地方。綠色是前後 30 公分，黃色到容許範圍，再外面是紅的。
// 車頭現在在哪裡由指標指出來，再拉一條線到軌道上：車頭比尺遠，光用眼睛對會看得比實際準。
const FINE = .3, INK = '#1d2226', PAPER = '#f3f0e5', TONE = { good: '#2b9a5f', near: '#e9b72f', far: '#cf4b36' };
const FONT = '"Helvetica Neue", "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", sans-serif';
const WORDS = [['停車位置', '#fff', 512], ['30', INK, 128], ['1 m', INK, 192], ['2 m', INK, 192], ['3 m', INK, 192], ['4 m', INK, 192]];

export function createRuler(T) {
  const root = new T.Group(), board = new T.Group(), hand = new T.Group(), arrow = new T.Group();
  root.name = '停車尺';
  root.matrixAutoUpdate = false;
  root.add(board, hand);
  hand.add(arrow);
  const paint = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false, fog: false });
  const ink = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const own = [paint, ink];

  // 字只畫一次，每個字一格
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d'), at = {};
  sheet.width = 1024; sheet.height = 256;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let x = 0, y = 0;
  for (const [text, color, wide] of WORDS) {
    if (x + wide > 1024) { x = 0; y += 128; }
    g.fillStyle = color;
    g.font = `700 ${text.length > 3 ? 108 : 104}px ${FONT}`;
    g.fillText(text, x + wide / 2, y + 68, wide - 8);
    at[text] = [x / 1024, 1 - (y + 128) / 256, (x + wide) / 1024, 1 - y / 256, wide / 128];
    x += wide;
  }
  ink.map = new T.CanvasTexture(sheet);
  ink.map.colorSpace = T.SRGBColorSpace;
  ink.map.anisotropy = 8;
  own.push(ink.map);

  // 指標旁邊的公分牌
  const card = document.createElement('canvas'), c = card.getContext('2d');
  card.width = 256; card.height = 112;
  const face = new T.CanvasTexture(card);
  face.colorSpace = T.SRGBColorSpace;
  const tag = new T.Mesh(new T.PlaneGeometry(.32, .14), new T.MeshBasicMaterial({ map: face, transparent: true, toneMapped: false, fog: false }));
  tag.renderOrder = 6;
  const pole = new T.Mesh(new T.CylinderGeometry(.006, .006, 1, 8), new T.MeshBasicMaterial({ color: INK, toneMapped: false, fog: false }));
  // 從車頭拉過來的線：越靠近軌道中間越淡
  const line = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -.5), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { tint: { value: new T.Color() } },
    vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 tint;varying vec2 at;void main(){float x=abs(at.x*2.-1.),core=1.-smoothstep(.16,.24,x);gl_FragColor=vec4(mix(tint,vec3(1.),core*.55),max(core,.34*(1.-x)*(1.-x))*smoothstep(0.,.45,1.-at.y+.12));}',
  }));
  line.renderOrder = 5;
  hand.add(tag, pole, line);
  own.push(face, tag.geometry, tag.material, pole.geometry, pole.material, line.geometry, line.material);

  for (const m of [paint, ink, tag.material]) m.color.setScalar(.8);   // 不吃場景的光，純白會比月台亮

  let made = [], shape = null, shown = null;
  // 一片一片的色塊疊成一個模型：[左, 右, 裡, 外, 高, 顏色]
  function slabs(list) {
    const P = [], C = [], tint = new T.Color();
    for (const [l, r, n, f, up, color] of list) {
      tint.set(color);
      for (const [a, b] of [[l, n], [l, f], [r, f], [l, n], [r, f], [r, n]]) { P.push(a, up, b); C.push(tint.r, tint.g, tint.b); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    made.push(geo);
    return new T.Mesh(geo, paint);
  }
  function words(list) {
    const P = [], U = [];
    for (const [text, mid, n, f] of list) {
      const [u0, v0, u1, v1, ratio] = at[text], half = (f - n) * ratio / 2;
      for (const [a, b, u, v] of [[-half, n, u0, v1], [-half, f, u0, v0], [half, f, u1, v0], [-half, n, u0, v1], [half, f, u1, v0], [half, n, u1, v1]]) { P.push(mid + a, .003, b); U.push(u, v); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    made.push(geo);
    const mesh = new T.Mesh(geo, ink);
    mesh.renderOrder = 1;
    return mesh;
  }

  return {
    root,
    /** 照這一站重做。side 月台在哪一側、wide 尺多寬、back／ahead 停車點前後各多長、tol 容許範圍、upright 貼在玻璃上、reach 尺的內緣離軌道中心幾公尺 */
    fit({ side, wide, back, ahead, tol, upright, reach }) {
      const key = [side, wide, back, ahead, tol, upright].join();
      line.scale.set(.07, 1, reach);
      if (key === shape?.key) return;
      for (const geo of made) geo.dispose();
      made = []; board.clear(); arrow.clear();
      shape = { key, side, back, ahead, tol };
      // 站在月台上看，車往前是右手邊（月台在右側）或左手邊
      const k = wide / .42, l = side > 0 ? -back : -ahead, r = side > 0 ? ahead : back, e = .012 * k, edge = .075 * k, cut = (a, b) => [Math.max(l, a), Math.min(r, b)];
      const list = [[l - e, r + e, -e, wide + e, 0, INK], [l, r, 0, wide, .001, PAPER]];
      for (const [a, b, color] of [[l, -tol, TONE.far], [-tol, -FINE, TONE.near], [-FINE, FINE, TONE.good], [FINE, tol, TONE.near], [tol, r, TONE.far]]) { const [m, n] = cut(a, b); if (n > m) list.push([m, n, 0, edge, .002, color]); }
      for (let i = Math.ceil(l * 10); i <= r * 10; i++) { const big = !(i % 10), t = (big ? .006 : .0035) * k ** .5; if (i) list.push([i / 10 - t, i / 10 + t, edge, edge + (big ? .1 : i % 5 ? .045 : .07) * k, .002, INK]); }
      const from = .2 * k, to = .39 * k, sign = [-FINE, FINE];
      list.push([sign[0], sign[1], .185 * k, wide - .015 * k, .002, TONE.good], [-.008, .008, 0, .185 * k, .0025, INK]);
      const text = [['停車位置', 0, .215 * k, .375 * k]];
      for (const i of [1, 2, 3, 4]) for (const s of [-1, 1]) if (s * i > l + .12 && s * i < r - .12) text.push([i + ' m', s * i, from, to]);
      board.add(slabs(list), words(text));
      const tip = [[0, edge * .5], [.05 * k, edge * 1.9], [.05 * k, .185 * k], [-.05 * k, .185 * k], [-.05 * k, edge * 1.9]];
      for (const [grow, up, color] of [[1.32, .006, '#fff'], [1, .008, INK]]) {
        const s = new T.ShapeGeometry(new T.Shape(tip.map(([a, b]) => new T.Vector2(a * grow, -(edge * 1.5 + (b - edge * 1.5) * grow))))).rotateX(-Math.PI / 2).translate(0, up, 0);
        const m = new T.Mesh(s, new T.MeshBasicMaterial({ color, toneMapped: false, fog: false, side: T.DoubleSide }));
        made.push(s, m.material);
        arrow.add(m);
      }
      board.rotation.x = arrow.rotation.x = upright ? Math.PI / 2 : 0;
      shape.lift = upright ? .06 : .13;
    },
    /** 指標指到差幾公尺（正＝超過）。cam 給了，公分牌就轉過去面對它 */
    point(off, cam) {
      const { side, back, ahead, tol, lift } = shape, size = Math.abs(off), tone = size < FINE + .005 ? 'good' : size <= tol ? 'near' : 'far';
      hand.position.x = side * Math.max(-back, Math.min(ahead, off));
      // 還沒開到尺的範圍，線就先不拉
      line.visible = off >= -back && off <= ahead;
      const text = size < .995 ? Math.round(size * 100) + ' cm' : size.toFixed(size < 9.95 ? 1 : 0) + ' m';
      if (text + tone !== shown) {
        shown = text + tone;
        line.material.uniforms.tint.value.set(TONE[tone]);
        c.clearRect(0, 0, 256, 112);
        for (const [color, inset] of [['#fff', 0], [TONE[tone], 7]]) { c.fillStyle = color; c.beginPath(); c.roundRect(inset, inset, 256 - inset * 2, 112 - inset * 2, 20 - inset); c.fill(); }
        c.fillStyle = tone === 'near' ? INK : '#fff';
        c.font = `700 66px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(text, 128, 60, 224);
        face.needsUpdate = true;
      }
      pole.scale.y = lift; pole.position.y = lift / 2;
      tag.position.y = lift + .07;
      if (cam) tag.quaternion.copy(root.quaternion).invert().multiply(cam.quaternion);
    },
    dispose() { root.removeFromParent(); for (const x of [...own, ...made]) x.dispose(); },
  };
}
