"""Blender 5.2.1 -b --factory-startup -t 6 --python build_tw.py -- c301 ...
不給 ID 時建置 tw_specs 裡全部的款。FLEET_RENDER=0 只匯出資產；FLEET_SAMPLES 調 Cycles 品質。
輸出到本目錄 models/<id>/，格式與 fleet-v1 相同（export_model 沿用同一份），之後用 finalize_tw.py 產 catalog.json 與縮圖。
"""
import sys,json,time
from pathlib import Path
OUT=Path(__file__).resolve().parent;sys.path.insert(0,str(OUT))
from tw_specs import S
import blender_parts as p
from tw_models import BUILDERS
import tw_classic  # 經典退役車另放一檔，匯入時登記進 S 與 BUILDERS
import tw_steam  # 蒸汽機車三款同上
import tw_extra  # 11/09 補進車庫的 12 款同上
import tw_ck101  # 懸賞兌換品 CK101 同上
import tw_freight  # 台鐵貨車六種同上
import tw_sugar  # 台糖五分車：只給地圖用，不進車庫
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(S)
refs={m['id']:m for m in json.load(open(OUT/'catalog-source.json'))};results=[]
for id in args:
 s=S[id];start=time.monotonic()
 print('FLEET_MODEL_BEGIN '+id,flush=True)
 p.reset(s);BUILDERS[id](s)
 m=p.export_model(s,OUT/'models'/id,refs[id]);results.append({'id':id,'seconds':round(time.monotonic()-start,2),'triangles':m['mesh']['triangleCount']})
 (OUT/'latest-build-progress.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
print('FLEET_BUILD_DONE '+str(len(results)),flush=True)
