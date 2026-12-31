// 開列車的遊戲手把：有些手把與轉接器的扳機放著不碰也回報推到底，螢幕上的把手不能自己跑；
// 搖桿歪著的時候，滑鼠、鍵盤一動就聽滑鼠、鍵盤的；真的去推搖桿要有反應。假的手把跑真的 ui/controls.js，不開瀏覽器。
// 用法：node scripts/check_drive_pad.mjs   有一項不對離開碼就是 1。
const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : k === 'matches' ? false : stub()), apply: () => stub(), construct: () => stub(), set: () => true });
process.removeAllListeners('warning');
const page = new EventTarget(), frames = [], errors = [], must = (ok, text) => { if (!ok) errors.push(text); };
let now = 1000, pads = [];
const install = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
install('window', globalThis); install('performance', { now: () => now });
install('addEventListener', page.addEventListener.bind(page)); install('removeEventListener', page.removeEventListener.bind(page));
install('requestAnimationFrame', (f) => frames.push(f)); install('cancelAnimationFrame', () => { frames.length = 0; });
install('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); install('ResizeObserver', class { observe() {} disconnect() {} });
install('localStorage', { getItem: () => null, setItem() {} }); install('navigator', { languages: ['zh-TW'], getGamepads: () => pads });
install('document', { hidden: false, hasFocus: () => true, documentElement: stub(), createElement: stub, createElementNS: stub, addEventListener() {} });
const { createControls } = await import('../drive/ui/controls.js'), { byId } = await import('../drive/data/vehicles.js');

const pad = (mapping, axes) => ({ mapping, axes, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
const run = (sec) => { for (const end = now + sec * 1000; now < end;) { now += 1000 / 60; for (const f of frames.splice(0)) f(now); } };
const board = (config, ...list) => { pads = list; const c = createControls({ vehicle: byId('emu400'), everyday: !config.real, ...config }); c.mount(stub()); c.reset({ rolling: true }); run(0.2); return c; };
const key = (code, type = 'keydown') => page.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code }));
const near = (a, b) => Math.abs(a - b) < 0.06;

for (const [name, config] of [['標準', { simple: true }], ['實車', { real: true }]]) {
  // 不照標準排的手把：第 4 軸是扳機，放著是 -1；連軟體模擬的、四軸都歪著的也有
  for (const [what, axes] of [['扳機放著是 -1', [0, 0, 0, -1, -1, 0]], ['扳機放著是 1', [0, 0, 0, 1, 1, 0]], ['搖桿歪一邊', [0, -1, 0, 0]], ['搖桿歪另一邊', [0, 1, 0, 0]]]) {
    const c = board(config, pad('', axes));
    for (const [bind, value] of [['power', 0.6], ['power', 0], ['brake', 0.6], ['brake', 0]]) {
      const got = c.hand.pull(bind, value); c.hand.drop(bind); run(2);
      must(near(c.input[bind], got), `${name}・${what}：滑鼠把 ${bind} 拉到 ${got}，2 秒後自己變成 ${c.input[bind]}`);
    }
    c.destroy();
  }
  // 標準排法：推搖桿有反應，放開停住；停住之後用滑鼠拉，不會被帶走；搖桿放開再推，還是有反應
  { const p = pad('standard', [0, 0, 0, 0]), c = board(config, p), last = () => c.input.power - c.input.brake;
    p.axes[1] = p.axes[3] = -1; run(0.5); const first = last(); must(Math.abs(first) > 0.1, `${name}：推搖桿沒反應`);
    c.hand.pull('brake', 0.6); c.hand.drop('brake'); const held = c.input.brake; run(2);
    must(near(c.input.brake, held), `${name}：搖桿還推著，滑鼠拉好的煞車從 ${held} 變成 ${c.input.brake}`);
    p.axes[1] = p.axes[3] = 0; run(0.1); p.axes[1] = p.axes[3] = 1; run(0.5); must(!near(c.input.brake, held), `${name}：放開再推沒反應`);
    c.destroy(); }
  // 搖桿歪著的時候按鍵盤
  { const p = pad('standard', [0, 0, 0, 0]), c = board(config, p); p.axes[1] = p.axes[3] = -1; run(1);
    key('KeyS'); key('KeyS', 'keyup'); const { power, brake } = c.input; run(2);
    must(near(c.input.power, power) && near(c.input.brake, brake), `${name}：按完鍵盤，把手自己從 ${power - brake} 走到 ${c.input.power - c.input.brake}`); c.destroy(); }
}
console.log(errors.length ? errors.map((e) => '✗ ' + e).join('\n') : '✓ 遊戲手把：放著不碰不會搶把手，真的去推有反應');
process.exitCode = errors.length ? 1 : 0;
