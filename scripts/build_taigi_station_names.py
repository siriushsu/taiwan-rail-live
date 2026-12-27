#!/usr/bin/env python3
"""產生 data/taigi_station_names.json(軌島各系統站名 → 台羅＋辭典詞條編號),
並把用得到的官方錄音原檔下載到 assets/taigi-stations/<詞條編號>.mp3。

來源:教育部《臺灣台語常用詞辭典》附錄「火車線站名」「捷運線站名」
      https://sutian.moe.edu.tw/zh-hant/huliok/
授權:創用 CC 姓名標示-禁止改作 3.0 臺灣(文字與音檔)。音檔只能原樣播放,不剪接、不變速、不混音;
      下載下來的檔案內容一個 byte 都不動,只改檔名。

用法:python3 scripts/build_taigi_station_names.py [快取目錄]
  快取目錄放抓下來的附錄頁(預設 .cache/sutian-huliok,被 git 忽略);要重抓就刪掉它。
  音檔已經在的不會重抓;辭典改了錄音要更新時,刪掉 assets/taigi-stations/ 裡那幾個檔再跑。
比對規則:只對同一個系統的站名。同樣的字在不同地方唸法可能不同(辭典裡台鐵景美 Kíng-bí、
北捷景美 Kíng-bué/Kíng-bé),所以不准隨便借其他系統的同名站;准借的只有 BORROW_FROM 列的兩種,
借來的那筆第 3 欄標 1。
"""
import collections, html, http.client, json, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, ".cache", "sutian-huliok")
BASE = "https://sutian.moe.edu.tw"
AUDIO_PREFIX = "/media/senn/mp3/imtong/"
AUDIO_DIR = os.path.join(ROOT, "assets", "taigi-stations")
NOTICE = """這個資料夾的 mp3 是教育部《臺灣台語常用詞辭典》附錄「火車線站名」「捷運線站名」的官方錄音。
來源:https://sutian.moe.edu.tw/zh-hant/huliok/
著作權:中華民國教育部
授權:創用 CC 姓名標示-禁止改作 3.0 臺灣 https://creativecommons.org/licenses/by-nd/3.0/tw/
檔案內容與辭典網站提供的原檔完全相同,只把檔名改成辭典的詞條編號(<編號>.mp3,
詞條頁在 https://sutian.moe.edu.tw/zh-hant/su/<編號>/)。請勿剪接、變速、混音或做其他改作。
由 scripts/build_taigi_station_names.py 下載。
"""
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
# (附錄頁編號, 路線名, 對應的軌島系統)
ROUTES = [
    ("113", "西部幹線——山線", "tra_sched"), ("114", "西部幹線——海線", "tra_sched"), ("115", "西部幹線——屏東線", "tra_sched"),
    ("116", "東部幹線", "tra_sched"), ("117", "南迴線", "tra_sched"), ("118", "支線——平溪線", "tra_sched"),
    ("206", "支線——深澳線", "tra_sched"), ("205", "支線——六家線", "tra_sched"), ("119", "支線——內灣線", "tra_sched"),
    ("120", "支線——集集線", "tra_sched"), ("204", "支線——沙崙線", "tra_sched"), ("121", "阿里山林業鐵路", "afr_sched"),
    ("145", "臺北捷運文湖線", "mrt"), ("146", "臺北捷運淡水信義線", "mrt"), ("152", "臺北捷運松山新店線", "mrt"),
    ("147", "臺北捷運中和新蘆線", "mrt"), ("148", "臺北捷運板南線", "mrt"), ("196", "新北捷運環狀線", "mrt"),
    ("155", "高雄捷運紅線", "krtc"), ("156", "高雄捷運橘線", "krtc"), ("199", "高雄輕軌", "krtc"),
    ("197", "桃園機場捷運", "tymc"), ("198", "臺中捷運綠線", "tmrt"), ("200", "淡海輕軌", "ntdlrt"), ("201", "安坑輕軌", "ntalrt"),
]
ALIAS = {"二萬平": "二萬坪"}   # 軌島寫法 → 辭典寫法
# 辭典沒有替這兩個系統列站名,准它們借同名站:
#   高鐵:站名就是所在縣市的地名,跟台鐵同名站是同一個詞(雲林沒有同名台鐵站,辭典也只有「雲林縣」,不借)。
#   三鶯線:頂埔跟板南線頂埔、鶯歌車站跟台鐵鶯歌是同一個地方。
BORROW_FROM = {"thsr_sched": ["tra_sched"], "sanying": ["mrt", "tra_sched"]}
# 照當地讀音改播軌島合成音的站:站名 → [台羅, 合成音代號]。音檔在 drive/audio/announce/nan/suisiann-<代號>.m4a,跟開列車的報站同一份。
#   彰化:附錄的站名主音是 Tsiang-huà、又唸作 Tsiong-huà,官方錄音念前者;同一部辭典的彰化市、彰化縣只收 Tsiong-huà。
LOCAL_READING = {"彰化": ["Tsiong-huà", "changhua"]}
STATION_ROWS_WITHOUT_GLOSS = {"動物園"}  # 辭典釋義欄沒寫「站名」但確實是站


def get(url, cache):
    if os.path.exists(cache) and os.path.getsize(cache) > 5000:
        return open(cache, encoding="utf-8").read()
    last = None
    for wait in (0, 6, 20, 45):
        time.sleep(wait)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                text = r.read().decode("utf-8", "replace")
            open(cache, "w", encoding="utf-8").write(text)
            time.sleep(1.0)
            return text
        except Exception as e:  # 這個站偶爾 TLS 逾時,重試就好
            last = e
    raise last


def is_mp3(head, size):
    return size >= 1500 and (head[:3] == b"ID3" or (len(head) > 1 and head[0] == 0xFF and (head[1] & 0xE0) == 0xE0))


def fetch_audio(needed):
    """needed: {詞條編號: 辭典網站上的音檔路徑}。同一條連線連續抓(這個站新連線常逾時),已經有的跳過。"""
    os.makedirs(AUDIO_DIR, exist_ok=True)
    conn, got, kept = None, 0, 0
    for su, upath in sorted(needed.items()):
        dest = os.path.join(AUDIO_DIR, f"{su}.mp3")
        if os.path.exists(dest):
            with open(dest, "rb") as f:
                if is_mp3(f.read(4), os.path.getsize(dest)):
                    kept += 1
                    continue
        last = None
        for attempt in range(6):
            try:
                if conn is None:
                    conn = http.client.HTTPSConnection("sutian.moe.edu.tw", timeout=10)
                conn.request("GET", upath, headers={"User-Agent": UA})
                r = conn.getresponse()
                body = r.read()
                if r.status != 200 or not is_mp3(body[:4], len(body)):
                    raise IOError(f"HTTP {r.status}, {len(body)} bytes, 不像 mp3")
                with open(dest + ".part", "wb") as f:
                    f.write(body)
                os.replace(dest + ".part", dest)
                got += 1
                break
            except Exception as e:
                last = e
                try:
                    conn.close()
                except Exception:
                    pass
                conn = None
                time.sleep(1 + attempt * 2)
        else:
            sys.exit(f"✗ 音檔 {su}({upath})抓不下來:{last}")
        time.sleep(0.05)
    with open(os.path.join(AUDIO_DIR, "LICENSE.txt"), "w", encoding="utf-8") as f:
        f.write(NOTICE)
    have = {n for n in os.listdir(AUDIO_DIR) if n.endswith(".mp3")}
    extra = sorted(have - {f"{su}.mp3" for su in needed})
    size = sum(os.path.getsize(os.path.join(AUDIO_DIR, n)) for n in have)
    print(f"✓ {AUDIO_DIR}:需要 {len(needed)} 個,新抓 {got}、原本就有 {kept};資料夾共 {len(have)} 個 mp3、{size / 1e6:.1f} MB")
    if extra:
        print(f"  資料夾裡有 {len(extra)} 個用不到的檔:{extra[:8]}")


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def scrape():
    os.makedirs(CACHE, exist_ok=True)
    rows = []
    for rid, rname, sysid in ROUTES:
        page, total, got = 1, None, 0
        while True:
            s = get(f"{BASE}/zh-hant/huliok/{rid}/?iahbe={page}&pitsoo=100", os.path.join(CACHE, f"{rid}_{page}.html"))
            m = re.search(r"有\s*(\d+)\s*筆", s)
            if m:
                total = int(m.group(1))
            parts = s.split('<table class="table d-md-none')[1:]
            for p in parts:
                p = p.split("</table>")[0]
                name = re.search(r"<th>詞目</th>\s*<td>(.*?)</td>", p, re.S)
                su = re.search(r'href="/zh-hant/su/(\d+)/"', p)
                tl = re.search(r"<th>音讀</th>\s*<td>(.*?)<(?:button|/td)", p, re.S)
                au = re.search(r'data-src="\[&quot;([^&]+)&quot;', p)
                gloss = re.search(r"<th>釋義</th>\s*<td>(.*?)</td>", p, re.S)
                rows.append(dict(route=rname, sys=sysid, name=clean(name.group(1)) if name else "", su=int(su.group(1)) if su else 0,
                                 tl=clean(tl.group(1)) if tl else "", audio=au.group(1) if au else "", gloss=clean(gloss.group(1)) if gloss else ""))
            got += len(parts)
            if not parts or total is None or got >= total:
                break
            page += 1
        if total is None or got != total:
            sys.exit(f"✗ {rname}:網站宣告 {total} 筆,抓到 {got} 筆")
    return rows


def norm(n):
    return re.sub(r"[（(].*?[)）]", "", n.replace("臺", "台").strip())


def keys(n):
    k = [norm(n)]
    if "/" in n:
        k.append(norm(n.split("/")[0]))
    if norm(n) in ALIAS:
        k.append(ALIAS[norm(n)])
    for suf in ("車站", "站"):
        if norm(n).endswith(suf) and len(norm(n)) > len(suf) + 1:
            k.append(norm(n)[: -len(suf)])
    return k


def main():
    rows = [r for r in scrape() if "站名" in r["gloss"] or r["name"] in STATION_ROWS_WITHOUT_GLOSS]
    bad = [r["name"] for r in rows if not (r["tl"] and r["su"] and r["audio"].startswith(AUDIO_PREFIX) and r["audio"].endswith(".mp3"))]
    if bad:
        sys.exit(f"✗ 這些詞條缺台羅、編號或音檔:{bad[:10]}")
    own = collections.defaultdict(dict)
    for r in rows:
        for k in keys(r["name"]):
            own[r["sys"]].setdefault(k, r)
    rail = json.load(open(os.path.join(ROOT, "i18n", "stations.json"), encoding="utf-8"))["systems"]
    out, stat, missing, needed = {}, collections.Counter(), {}, {}
    for sysid, names in rail.items():
        table = {}
        for n in names:
            hit = next((own[sysid][k] for k in keys(n) if k in own.get(sysid, {})), None)
            borrowed = 0
            for other in ([] if hit else BORROW_FROM.get(sysid, [])):
                hit = next((own[other][k] for k in keys(n) if k in own[other]), None)
                if hit:
                    borrowed = 1
                    break
            if not hit:
                missing.setdefault(sysid, []).append(n)
                stat["無"] += 1
                continue
            if n in LOCAL_READING:
                stat["當地讀音"] += 1
                table[n] = LOCAL_READING[n]
                continue
            stat["借用" if borrowed else "同系統"] += 1
            needed[hit["su"]] = hit["audio"]
            table[n.replace("臺", "台")] = [hit["tl"], hit["su"]] + ([1] if borrowed else [])
        out[sysid] = table
    doc = {
        "source": "教育部《臺灣台語常用詞辭典》附錄:火車線站名、捷運線站名",
        "sourceUrl": BASE + "/zh-hant/huliok/",
        "license": "CC BY-ND 3.0 TW",
        "licenseUrl": "https://creativecommons.org/licenses/by-nd/3.0/tw/",
        "audioBase": "./assets/taigi-stations/",
        "voiceBase": "./drive/audio/announce/nan/suisiann-",
        "fetched": time.strftime("%Y-%m-%d"),
        "fields": "站名(台): [台羅, 辭典詞條編號(音檔＝audioBase＋編號＋.mp3), 1=借自其他系統的同名站(見產生腳本的 BORROW_FROM)];編號是文字的站改播軌島合成音(voiceBase＋代號＋.m4a，見 LOCAL_READING)",
        "systems": out,
    }
    path = os.path.join(ROOT, "data", "taigi_station_names.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"✓ {path}:{dict(stat)}")
    for sysid, names in missing.items():
        print(f"  對不上 {sysid}: {'、'.join(names)}")
    fetch_audio(needed)


if __name__ == "__main__":
    main()
