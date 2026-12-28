#!/usr/bin/env python3
# 月台上有多少人（ride/runtime/modules/people/real/flow.mjs）用的北捷每站每小時平均進出站人次。
# 來源：臺北市資料大平臺「臺北捷運每日分時各站OD流量統計資料」（臺北大眾捷運股份有限公司，data.gov.tw/dataset/128506，政府資料開放授權條款第1版），每月一個 CSV。
# 用法：python3 scripts/build_trtc_flow.py 下載的.csv
# 資料的特性：環狀線的站只有轉進北捷路網的進站數，沒有出站數；大坪林、景安、頭前庄的出站寫成 G大坪林、O景安、O頭前庄；板橋分成 BL板橋、Y板橋。
import collections, csv, datetime, json, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
off = json.load(open(root / 'data/tw_daytype.json', encoding='utf8'))
ALIAS = {'大橋頭站': '大橋頭', 'G大坪林': '大坪林', 'O景安': '景安', 'O頭前庄': '頭前庄', 'BL板橋': '板橋'}
total, days, kinds = collections.Counter(), [set(), set()], {}
with open(sys.argv[1], encoding='utf-8-sig', newline='') as f:
    rows = csv.reader(f)
    assert next(rows) == ['日期', '時段', '進站', '出站', '人次']
    for date, hour, a, b, n in rows:
        if date not in kinds:
            kinds[date] = int(date in off or datetime.date.fromisoformat(date).weekday() > 4)
            days[kinds[date]].add(date)
        k, n, hour = kinds[date], int(n), int(hour)
        if n:
            total[ALIAS.get(a, a), k, 0, hour] += n
            total[ALIAS.get(b, b), k, 1, hour] += n
names = sorted({k[0] for k in total})
out = {'source': '臺北市資料大平臺「臺北捷運每日分時各站OD流量統計資料」', 'month': min(kinds)[:7], 'days': [len(d) for d in days],
       'rows': '每站四列：平日進站、平日出站、假日進站、假日出站；每列 24 小時，每小時平均人次',
       'stations': {s: [[round(total[s, k, way, h] / len(days[k])) for h in range(24)] for k in (0, 1) for way in (0, 1)] for s in names}}
to = root / 'ride/runtime/modules/people/real/trtc-flow.json'
to.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('"stations":{', '"stations":{\n').replace(']],"', ']],\n"') + '\n', encoding='utf8')
print(to.relative_to(root), len(names), '站', out['month'], '平日', out['days'][0], '天、假日', out['days'][1], '天')
