// 每次讀到下一段資料就重設逾時計時。讀完整個回應才交給圖磚的解析或檢核。
async function fetchBody(url, init, stallMs, prepare) {
  const controller = new AbortController();
  let timer;
  function arm() {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(Error(`${url} ${stallMs / 1000} 秒沒有進度`)), stallMs);
  }
  arm();
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const reader = response.body?.getReader();
    const sink = prepare(response);
    if (reader) while (true) {
      arm();
      const { done, value } = await reader.read();
      if (done) break;
      sink.write(value);
    }
    return sink.finish();
  } finally {
    clearTimeout(timer);
  }
}

const NULL_BODY = new Set([101, 204, 205, 304]);
export function readTileResponse(url, init, stallMs) {
  return fetchBody(url, init, stallMs, response => {
    const chunks = [];
    return {
      write(part) { chunks.push(part); },
      finish() {
        const body = NULL_BODY.has(response.status) ? null : new ReadableStream({
          start(controller) {
            for (const part of chunks) controller.enqueue(part);
            controller.close();
          }
        });
        return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
      }
    };
  });
}

export function readTileBuffer(url, expectedBytes, stallMs) {
  return fetchBody(url, undefined, stallMs, response => {
    const chunks = [];
    // 優先依烘焙清單寫入固定大小緩衝。太大的宣告長度改按實際收到的資料配置。
    const exact = response.ok && Number.isSafeInteger(expectedBytes) && expectedBytes >= 0 && expectedBytes <= 64 * 1024 * 1024
      ? new Uint8Array(expectedBytes) : null;
    let length = 0;
    return {
      write(part) {
        const offset = length;
        length += part.byteLength;
        if (!response.ok) return;
        if (exact) {
          if (length <= exact.length) exact.set(part, offset);
        } else chunks.push(part);
      },
      finish() {
        if (!response.ok || (expectedBytes != null && length !== expectedBytes)) return { response, length, buffer: null };
        if (exact) return { response, length, buffer: exact.buffer };
        const first = chunks[0];
        if (chunks.length === 1 && first.byteOffset === 0 && first.byteLength === first.buffer.byteLength) {
          return { response, length, buffer: first.buffer };
        }
        const joined = new Uint8Array(length);
        let offset = 0;
        for (const part of chunks) {
          joined.set(part, offset);
          offset += part.byteLength;
        }
        return { response, length, buffer: joined.buffer };
      }
    };
  });
}
