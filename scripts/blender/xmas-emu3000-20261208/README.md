# 聖誕燈光列車（xmas-emu3000）車模

底車是車庫資產 `emu3000`、`emu3000-mid`，裝飾用 numpy 直接長三角形接在後面，不經 Blender 建模。
底車的頂點與材質順序一個位元組都不動（車門、車燈、集電弓照舊），`scripts/verify_garage_festoon.mjs` 會驗。

## 重產順序

```bash
PY=~/Applications/Blender-5.2.1.app/Contents/Resources/5.2/python/bin/python3.13   # 任何有 numpy 的 Python 都可以
B=~/Applications/Blender-5.2.1.app/Contents/MacOS/Blender

$PY scripts/blender/xmas-emu3000-20261208/build_xmas.py          # 三節車庫資產＋登記型錄與地圖 manifest 的 models
$PY scripts/blender/xmas-emu3000-20261208/festoon_vectors.py     # 亮度對照值（公式有改才要跑）
$B -b --factory-startup -t 6 --python scripts/blender/xmas-emu3000-20261208/render_xmas.py -- --thumb --glow 1.2   # 型錄縮圖
$B -b -t 1 --factory-startup --python scripts/import_blender_map.py -- --models xmas-emu3000                       # 地圖 LOD 三份
node scripts/verify_garage_festoon.mjs && node scripts/verify_garage_assets.mjs && node scripts/verify_3d_assets.mjs
```

## 檔案

- `xmas_geo.py`：幾何小工具（車削、管、圓角盒、蝴蝶結、燈泡、對底車打光線找屋頂肩線與裙擺）。
- `build_xmas.py`：三節車的裝飾。座標是車庫資產的模型座標（+X 車頭、+Z 上、輪底 0）。
  - `--variant paint|full|lights`：`paint`（預設，12-09 選定出貨）是聖誕彩繪＋車頂跑馬燈＋戴帽車長；`full` 是 12-08 的滿版；`lights` 只有跑馬燈＋車長。試產加 `--out <資料夾>`，不寫進資產、不登記型錄。
  - 長寬不准超出底車（車庫用包圍盒定比例與置中），高度上限 `TOP = 4.50`（電車線在 4.73）。
  - 燈串材質名 `festoon0`–`festoon3` 是四路跑馬燈，`festoon`＋大寫字母是恆亮；亮度由 `rail-3d/garage-festoon.js` 每一幀寫進去。
- `festoon_vectors.py`：照規格另寫一遍亮度公式，產 `rail-3d/garage-festoon-vectors.json`（網頁閘門與 App 移植共用）。
- `render_xmas.py`：Cycles 預覽與縮圖；`--asset`、`--train`、`--cam` 看單節或整列。
