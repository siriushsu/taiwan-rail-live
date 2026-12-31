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
export async function picture(T, url, clear) {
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
