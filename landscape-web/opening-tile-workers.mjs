export function tileWorkerPool(size, makeWorker, opening, waiting, receive, report, openingSize = 1) {
  const slots = new Array(size), first = new Array(Math.min(size, openingSize));

  function stop(entry) {
    if (entry.group[entry.slot] !== entry) return;
    entry.group[entry.slot] = null;
    entry.worker.terminate();
  }

  function stopWhenDrained(entry) {
    if (!opening && entry.group === first && !entry.ids.size) stop(entry);
  }

  function retire() {
    opening = false;
    for (const entry of first) if (entry) stopWhenDrained(entry);
  }

  function create(group, slot) {
    const worker = makeWorker(), entry = { group, slot, worker, ids: new Set() };
    worker.onmessage = event => {
      if (!entry.ids.delete(event.data.id)) return;
      receive(event);
      stopWhenDrained(entry);
    };
    worker.onerror = worker.onmessageerror = event => {
      if (group[slot] !== entry) return;
      const error = new Error(event.message || '圖磚工作程序回傳失敗');
      for (const id of entry.ids) {
        waiting.get(id)?.no(error);
        waiting.delete(id);
      }
      entry.ids.clear();
      stop(entry);
      if (group === first) retire();
      report(error);
    };
    return entry;
  }

  if (!opening) for (let i = 0; i < size; i++) slots[i] = create(slots, i);
  function post(hash, message, pending) {
    const group = opening ? first : slots, slot = hash % group.length;
    const entry = group[slot] ??= create(group, slot), id = message.id;
    entry.ids.add(id);
    waiting.set(id, pending);
    try {
      entry.worker.postMessage(message);
    } catch (error) {
      waiting.delete(id);
      entry.ids.delete(id);
      stopWhenDrained(entry);
      throw error;
    }
  }
  return { post, retire, get opening() { return opening; } };
}
