// 大張貼圖先在背景解碼好再交給顯示卡。拿 <img> 直接上傳，瀏覽器會在要畫的那一格當場解碼，三千像素寬的站名字圖在手機上要停一兩百毫秒，
// 解開的圖還會一直留在記憶體。這裡上傳完就放掉，跟地面的圖同一種做法；圖的內容一樣。
// 這樣做出來的貼圖沒有 image.src，要認是哪一張圖就看 userData.url。
const HOW = { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" };
// 舊瀏覽器會悄悄不理「上下顛倒」這個要求，先拿兩個點試一次
const able = (async () => {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  c.width = 1;
  c.height = 2;
  g.fillRect(0, 0, 1, 1);
  const b = await createImageBitmap(c, HOW);
  g.clearRect(0, 0, 1, 2);
  g.drawImage(b, 0, 0);
  return g.getImageData(0, 1, 1, 1).data[3] === 255;
})().catch(() => false);
// iPhone 與 Safari 這樣解，全透明的地方底色會被塗黑，縮小時字邊會發黑：有透明的圖（clear）只在 Chrome 系這樣做，其他照舊
const keeps = "userAgentData" in navigator;
async function open(T, url, clear) {
  if ((!clear || keeps) && await able) try {
    const r = await fetch(url);
    if (!r.ok) throw Error(r.status);
    const pic = await createImageBitmap(await r.blob(), HOW), t = new T.Texture(pic);
    t.flipY = false;
    t.userData.url = url;
    t.onUpdate = () => {
      pic.close();
      t.onUpdate = null;
    };
    return t;
  } catch {
  }
  const img = new Image();
  img.src = url;
  await img.decode();
  const t = new T.Texture(img);
  t.userData.url = url;
  return t;
}

// 每一站的地板、天花板是同一張圖，這段的終點站又是下一段的起點站。各拿各的就每站重解一次、重傳一次，iPhone 每張停五六十毫秒，
// 記憶體也佔兩份。給了 low（畫質低，跟著它改的設定只有一種）就共用顯示卡上那一份：各人拿到自己的貼圖物件，最後一個放掉才真的刪。
// 圖上傳完就關掉了，中間要是先刪會傳不回來，所以先放掉的也留到最後一起刪。
const kept = new Map();
export async function picture(T, url, clear, low) {
  if (low === undefined) return open(T, url, clear);
  const key = url + "|" + !!low, now = globalThis.lean90?.renderer;
  let e = kept.get(key);
  if (!e || now && e.renderer && e.renderer !== now) kept.set(key, e = { n: 0, gone: [], first: open(T, url, clear) });
  if (now) e.renderer ??= now;
  e.n++;
  const leave = () => {
    if (--e.n) return;
    if (kept.get(key) === e) kept.delete(key);
    for (const drop of e.gone.splice(0)) drop();
  };
  let first;
  try {
    first = await e.first;
  } catch (x) {
    leave();
    throw x;
  }
  const t = new T.Texture(first.image), drop = t.dispose;
  t.source = first.source;
  t.flipY = first.flipY;
  t.userData.url = url;
  t.onUpdate = () => {
    first.onUpdate?.();
    t.onUpdate = null;
  };
  // 內容不會變，第二個人說「要上傳」時不必真的再傳一次
  Object.defineProperty(t, "needsUpdate", { set(v) {
    if (v !== true) return;
    t.version++;
    if (!t.source.version) t.source.needsUpdate = true;
  } });
  let left = false;
  t.dispose = () => {
    if (left) return;
    left = true;
    e.gone.push(() => drop.call(t));
    leave();
  };
  return t;
}
