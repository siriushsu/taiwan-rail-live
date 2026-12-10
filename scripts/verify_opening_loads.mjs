import assert from 'node:assert/strict';
import { createOpeningFarLoads } from '../landscape-web/opening-far-loads.mjs';
import { tileWorkerPool } from '../landscape-web/opening-tile-workers.mjs';

// 移動鏡頭時取消尚未開始的遠景。已經解碼中的每一組仍正常完成。
for (const moved of [false, true]) {
  const opening = { done: false };
  const active = new Map(), started = [];
  const queue = createOpeningFarLoads(opening, id => {
    started.push(id);
    assert.ok(active.size < 8);
    return new Promise(resolve => active.set(id, resolve));
  });
  for (let id = 0; id < 84; id++) queue.waiting.set(id, [id]);
  queue.drain();
  assert.equal(active.size, 8);
  if (moved) queue.waiting.clear();
  opening.done = true;
  assert.equal(queue.finished, false);
  while (active.size) {
    const [id, finish] = active.entries().next().value;
    active.delete(id);
    finish();
    await Promise.resolve();
  }
  assert.equal(started.length, moved ? 8 : 84);
  assert.ok(queue.finished);
}
assert.equal(createOpeningFarLoads(null, () => {}), null);

function fixture(opening, openingSize = 1) {
  const workers = [], waiting = new Map(), errors = [];
  function makeWorker() {
    const worker = {
      sent: [], stopped: 0,
      postMessage(task) {
        if (task.invalid) throw new Error('clone');
        this.sent.push(task.id);
      },
      reply(id) { this.onmessage({ data: { id } }); },
      terminate() { this.stopped++; },
    };
    workers.push(worker);
    return worker;
  }
  const pool = tileWorkerPool(3, makeWorker, opening, waiting, ({data}) => {
    waiting.get(data.id).ok(data.id);
    waiting.delete(data.id);
  }, e => errors.push(e), openingSize);
  const send = (slot, id, invalid = false) => new Promise((ok, no) => {
    pool.post(slot, {id, invalid}, {ok, no});
  });
  return { workers, waiting, errors, pool, send };
}

// 鏡頭先移動，舊工作的回覆仍交給原本的請求，新工作使用各自的槽。
{
  const {workers, waiting, pool, send} = fixture(true);
  const first = send(2, 1), second = send(1, 2);
  assert.equal(workers.length, 1);
  workers[0].reply(1);
  assert.equal(await first, 1);
  pool.retire();
  assert.equal(workers[0].stopped, 0);
  const next = send(2, 3);
  workers[0].reply(3);
  assert.ok(waiting.has(3));
  workers[0].reply(2);
  assert.equal(await second, 2);
  assert.equal(workers[0].stopped, 1);
  workers[1].reply(3);
  assert.equal(await next, 3);
  pool.retire();
  assert.equal(workers[0].stopped, 1);
}

// 某個 Worker 出錯只拒絕它負責的工作；同一個槽可重建，傳送失敗也不留下 pending。
{
  const {workers, waiting, errors, pool, send} = fixture(true);
  const first = send(1, 1);
  pool.retire();
  const second = send(0, 2);
  workers[0].onerror({message: 'lost'});
  await assert.rejects(first, /lost/);
  assert.deepEqual([...waiting.keys()], [2]);
  workers[1].reply(2);
  await second;
  const broken = send(0, 3);
  workers[1].onmessageerror({});
  await assert.rejects(broken);
  const retry = send(0, 4);
  workers[2].reply(4);
  await retry;
  await assert.rejects(send(0, 5, true), /clone/);
  assert.equal(waiting.size, 0);
  assert.equal(errors.length, 2);
}
// 兩個開場 Worker 依照圖磚位置分工，各自完成手上的工作後才釋放。
{
  const { workers, pool, send } = fixture(true, 2);
  const first = send(8, 1), second = send(7, 2), third = send(2, 3);
  assert.deepEqual(workers.map(w => w.sent), [[1, 3], [2]]);
  pool.retire();
  workers[1].reply(2);
  await second;
  assert.deepEqual(workers.map(w => w.stopped), [0, 1]);
  const next = send(7, 4);
  workers[0].reply(3);
  workers[0].reply(1);
  assert.deepEqual(await Promise.all([first, third]), [1, 3]);
  assert.deepEqual(workers.map(w => w.stopped), [1, 1, 0]);
  workers[2].reply(4);
  assert.equal(await next, 4);
}

assert.equal(fixture(false).workers.length, 3);
console.log('開場遠景並行上限、鏡位移動、工作程序交接、故障重試與一般入口均通過。');

// 影片覆蓋畫面時，只允許離屏目標寫入像素。接下來可見的第一幀要用原始大小與剪裁範圍。
{
  const { createBloom } = await import('../landscape-web/engine/shared/night-bloom.mjs');
  const passes = [];
  let target = null, scissor = [10, 11, 120, 130], scissorTest = true;
  const renderer = {
    info: { autoReset: true, reset() {} },
    getDrawingBufferSize: size => size.set(2880, 1800),
    getScissor: rect => rect.set(...scissor),
    getScissorTest: () => scissorTest,
    setScissor(x, y, w, h) { scissor = typeof x === 'object' ? x.toArray() : [x, y, w, h]; },
    setScissorTest(value) { scissorTest = value; },
    setRenderTarget(value) { target = value; },
    render() { passes.push(target ? [target.width, target.height] : [scissorTest, ...scissor]); },
  };
  const bloom = createBloom(renderer);
  for (const initiallyClipped of [false, true]) {
    renderer.setScissorTest(initiallyClipped);
    bloom.warm(() => bloom.render({}, {}, 1));
    assert.deepEqual(passes.splice(0), [[16, 16], [8, 8], [4, 4], [4, 4], [true, 0, 0, 0, 0]]);
    bloom.render({}, {}, 1);
    assert.deepEqual(passes.splice(0), [[2880, 1800], [1440, 900], [720, 450], [720, 450], [initiallyClipped, 10, 11, 120, 130]]);
  }
}
console.log('開場離屏暖機與揭幕後的全解析度光暈均通過。');
