// 開場同時播放影片。限制同時解碼地形與貼圖的遠景塊，保留此次鏡位要求的每一塊。
export function createOpeningFarLoads(opening, start) {
  if (!opening) return null;
  const waiting = new Map();
  let active = 0;
  function drain() {
    for (const [id, tile] of waiting) {
      if (active >= 8) break;
      waiting.delete(id);
      active++;
      start(...tile).finally(() => {
        active--;
        drain();
      });
    }
  }
  return {
    waiting,
    drain,
    get idle() { return !active && !waiting.size; },
    get finished() { return opening.done && !active && !waiting.size; },
  };
}
