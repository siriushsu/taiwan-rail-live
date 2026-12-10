# 聖誕島參考方向小樣（2026-12-09）

舊方向（整座台灣照實際地形縮小、環島鐵路照實際線形，場景 `xmas-2026`）在 12-08 23:55 暫停：島相對列車太大、海岸與山脊太碎、滿島小光點不夠精緻可愛。
這裡是三個「參考方向」的粗版，只用來給使用者挑方向，**不是出貨碼，沒有接進正式場景**。挑定之前不往 `xmas-2026` 做。

| 檔 | 是什麼 |
|---|---|
| `kit.js` | 共用零件：番薯形輪廓（26 個岸邊點磨圓）、七座山、黏土島、分層木片島（合成高度場切等高線）、六個招牌小物（101 聖誕樹、85 大樓＋愛河、萬金聖殿、鵝鑾鼻燈塔、阿里山神木＋小火車、日月潭）、廟、拼板舟、漁船、繞島軌道（海堤、小鐵橋、燈串）、燈泡與光暈 |
| `dir-a.js` | 方向 A「海上小島」：海面台座、黏土島、海堤軌道繞島，經過龜山島、綠島、蘭嶼 |
| `dir-b.js` | 方向 B「站前廣場的聖誕島」：紅磚老站房、騎樓街屋、攤販、機車、燈柱燈串；廣場中央圓台座上放縮小的同一座島 |
| `dir-c.js` | 方向 C「分層木雕島」：構圖同 A，島是 9 層照等高線切的木片，半透明的海，燈泡掛在層緣 |
| `shot.mjs` | 截圖：無視窗 Chrome 開真的網頁車庫，把 `dir-<方向>.js` 當成 `xmas-2026` 的場景模組送進去（只改送給瀏覽器的回應，不改檔） |

尺寸：車庫裡三節 EMU3000 編組長 12.86 單位（車寬 1.25）；A、C 的島長 46（約 3.6 倍），台面約 65×82；B 的島縮成 0.33 倍（長約 24）當擺設，列車照原比例。

拍圖（輸出到 `tmp/xmas-island-1208/directions/`）：

```
node prototypes/xmas-directions/shot.mjs a A-overview-night:night:0:overview A-follow-night:night:1:follow A-overview-sunset:sunset:0:overview
node prototypes/xmas-directions/shot.mjs b B-overview-night:night:0:overview B-follow-night:night:1:follow
node prototypes/xmas-directions/shot.mjs c C-overview-night:night:0:overview C-follow-night:night:1:follow
```

場景模組在瀏覽器裡的路徑是 `/rail-3d/garage-scenes/xmas-2026.js` 與 `/rail-3d/garage-scenes/xmas-proto-kit.js`（`shot.mjs` 改寫回應），所以 `kit.js` 裡 three 的 import 照場景模組的相對路徑寫。
各方向的評估在 `docs/bounty/lanes/xmas-island-1208-handoff.md` 的「十一」。
