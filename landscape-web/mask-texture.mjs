// 地表遮罩只使用不透明、未標記色彩空間的 8 位元 RGB。其他圖片沿用瀏覽器貼圖載入器。
function plainMask(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 45 || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a ||
      view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452 ||
      view.getUint8(24) !== 8 || view.getUint8(25) !== 2) return false;
  const w = view.getUint32(16), h = view.getUint32(20);
  if (!w || !h || w > 1024 || h > 1024) return false;
  for (let p = 33; p + 12 <= view.byteLength;) {
    const size = view.getUint32(p), type = view.getUint32(p + 4);
    if (size > view.byteLength - p - 12) return false;
    if (type === 0x49454e44) return p + 12 === view.byteLength;
    if (type !== 0x49444154 && type !== 0x70485973) return false; // IDAT、pHYs
    p += size + 12;
  }
  return false;
}

// WebGL 的 R/RG 紋理取樣會自動在缺少的顏色通道填 0、alpha 填 1。
// 逐色值判斷，每張都保留原有大小；把圖片的頂列放到貼圖頂列。
export function packMask(rgba, width, height) {
  let green = 0, blue = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    green |= rgba[i + 1];
    blue |= rgba[i + 2];
    if (blue) break;
  }
  const channels = blue ? 4 : green ? 2 : 1;
  const data = new Uint8Array(width * height * channels);
  for (let y = 0; y < height; y++) {
    let src = y * width * 4, dst = (height - 1 - y) * width * channels;
    if (channels === 4) {
      data.set(rgba.subarray(src, src + width * 4), dst);
    } else for (let x = 0; x < width; x++, src += 4) {
      data[dst++] = rgba[src];
      if (channels === 2) data[dst++] = rgba[src + 1];
    }
  }
  return { data, width, height, channels };
}

export async function decodeMask(buffer) {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function' || !plainMask(buffer)) return {};
  let bitmap, canvas;
  try {
    bitmap = await createImageBitmap(new Blob([buffer], { type: 'image/png' }));
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    return packMask(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  } catch {
    return {};
  } finally {
    bitmap?.close();
    if (canvas) canvas.width = 0;
  }
}
