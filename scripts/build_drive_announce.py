#!/usr/bin/env python3
"""開列車遊戲的車內廣播：六種語言的錄音對照表 drive/data/announce.json，與台語、客語、提示語的檔案 drive/audio/announce/。

  uv run --with numpy python scripts/build_drive_announce.py --native <原生 App 專案> --hakka <客語錄音所在的原生 App 專案> --cache <暫存夾>
  uv run --with numpy python scripts/build_drive_announce.py --prompt ja-soon <錄音.wav>    提示語去頭尾靜音、統一音量、轉檔
  python3 scripts/build_drive_announce.py --check                                          對照表與本機檔一致嗎，不連網路
  python3 scripts/build_drive_announce.py --check --hakka <客語錄音所在的原生 App 專案>       另核對 App 的客語站名與檔名

國英日韓的站名句放在圖磚站，這裡只量長度與切點，檔案不進 repo。台語照抄 App 的合成站名；客語由四縣腔「某某站」原檔轉檔。

announce.json：lines 是每個方向依站序的錄音代號；stations 是每站的 zh [下一站長度, 「快到了」那檔的站名段結束]、nan 與 hak [檔名, 長度]、
en [下一站長度, 到站長度]、ja 與 ko [下一站長度, 站名段開始]；prompts 是提示語長度。單位都是秒，缺哪種語言就沒有那個鍵。"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import importlib.util
import itertools
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
BOOK, SOUND = ROOT / 'drive/data/announce.json', ROOT / 'drive/audio/announce'
TILES = 'https://tiles.railisland.tw/rail-follow/'
SR = 24000
# 站名裡帶括號副名的，廣播只念主站名
ALIAS = {'新城 (太魯閣)': '新城', '左營(舊城)': '左營'}
# 提示語跟站名之間停頓太短，程式分不出來，看波形與頻譜定的切點（秒）
CUTS = {
    'ja': {'tra_sched/pinghe': .605},
    'ko': {'mrt/jingan': .875, 'mrt/yongning': 1.09, 'ntalrt/xinhe-elementary-school': .94, 'mrt/xinzhuang': .8, 'mrt/sanhe-junior-high-school': .815, 'tra_sched/dawu': .93, 'tra_sched/wuri': .875,
           'thsr_sched/tainan': .86, 'tra_sched/linnei': 1.3, 'tymc/linkou-station': .83},
}
HAKKA = ['-metadata', 'artist=客家委員會「臺灣客語語音資料庫」語音合成；軌島調整音量並轉檔', '-metadata', 'comment=https://speech.hakka.gov.tw/']
SUISIANN = ['-metadata', 'artist=軌島 AI 合成語音 · Guā-hâng TTS (Ryan Jelinek), Suí-siann (意傳科技／王秀容)',
            '-metadata', 'comment=https://huggingface.co/Ryanjelly/gua-hang-taigi-tts',
            '-metadata', 'copyright=CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/']
TAGS = {'nan': SUISIANN, 'hak': HAKKA}


def load(path):
    return json.loads(Path(path).read_text())


# ── 每個方向依站序的錄音代號 ──
def lines():
    rides, codes, out, missing = {}, {}, {}, []
    for path in ROOT.glob('ride/**/runtime/book/*.js'):
        text = path.read_text()
        rides.update(json.loads(text[text.index('{'):text.rindex('}') + 1])['rides'])
    folder = {}
    for ride, data in rides.items():
        for row in data['announce']:
            if row['file']:
                folder[ride] = row['file'].split('/')[0]
                if codes.setdefault((folder[ride], row['station']), row['file'][:-4]) != row['file'][:-4]:
                    raise ValueError(f'同一系統的 {row["station"]} 有兩個代號')
    for path in sorted(ROOT.glob('drive/data/track/*.json')):
        track = load(path)
        if 'stations' not in track:
            continue
        out[track['id']] = [codes.get((folder[track['id']], s['name'])) for s in track['stations']]
        missing += [(folder[track['id']], s['name']) for s, c in zip(track['stations'], out[track['id']]) if not c]
    names = {}
    for (system, name), code in codes.items():
        names.setdefault(code, (system, name))
    return out, names, sorted(set(missing))


def plain(name):
    return ALIAS.get(name, name).replace('臺', '台')


# ── 量波形 ──
def pcm(path):
    import numpy as np
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, np.float32)


def pauses(clip, least=6):
    """5 毫秒一格。回傳出聲的第一格、最後一格，與中間每一段靜音 [起, 迄)；不到 20 毫秒的小雜音不算出聲。"""
    import numpy as np
    level = 20 * np.log10(np.sqrt((clip[:len(clip) // 120 * 120].reshape(-1, 120) ** 2).mean(1)) + 1e-6)
    loud = level > -42
    for on, group in itertools.groupby(range(len(loud)), key=loud.tolist().__getitem__):
        idx = list(group)
        if on and len(idx) < 4 and max(level[idx]) < -30:
            loud[idx] = False
    at = loud.nonzero()[0]
    return int(at[0]), int(at[-1]), [(int(a) + 1, int(b)) for a, b in zip(at, at[1:]) if b - a > least]


def soon_end(clip):
    """「○○站，快到了」的站名段在幾秒結束。後半句每站都是同一段錄音，用它的長度反過來核對。"""
    _, last, gaps = pauses(clip)
    a, b = max(gaps, key=lambda g: g[1] - g[0])
    if not (76 <= b - a <= 116 and 128 <= last - b <= 136):
        raise ValueError(f'停頓 {(b - a) / 200}、快到了 {(last - b) / 200} 秒')
    return round((a + 36) / 200, 3)          # 站名收乾淨之後再留 0.18 秒


def name_start(clip, code, lang):
    """「次は、○○です」「다음 역은 ○○입니다」的站名段從幾秒開始，切在停頓裡。"""
    if code in CUTS[lang]:
        return CUTS[lang][code]
    first, _, gaps = pauses(clip)
    lo, hi = {'ja': (56, 150), 'ko': (125, 205)}[lang]
    near = sorted((g for g in gaps if lo <= g[0] - first <= hi), key=lambda g: g[0] - g[1])
    if not near or near[0][1] - near[0][0] < 16 or (len(near) > 1 and near[1][1] - near[1][0] > (near[0][1] - near[0][0]) / 2):
        raise ValueError(f'分界不明 {[(round(a / 200, 3), round(b / 200, 3)) for a, b in gaps]}')
    a, b = near[0]
    return round(max((a + b) / 2, b - 10) / 200, 3)      # 站名第一個音之前最多留 0.05 秒


def seconds(path):
    return round(float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)])), 3)


def loudness(raw):
    """(LUFS, 真峰值)。單站不到 1 秒，重複到 3 秒以上再量。"""
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                         input=raw * (int(3.2 * SR * 4 / len(raw)) + 1), stderr=subprocess.PIPE, check=True).stderr
    stats = json.loads(log[log.rindex(b'{'):log.rindex(b'}') + 1])
    return float(stats['input_i']), float(stats['input_tp'])


def encode(src, out, tags=()):
    """去掉頭尾靜音（各留 0.03、0.05 秒），調到 -16 LUFS、真峰值 -0.5 dBTP 以下，轉成 24 kHz 單聲道 AAC。"""
    clip = pcm(src)
    first, last, _ = pauses(clip)
    raw = clip[max(0, first - 6) * 120:(last + 11) * 120].tobytes()
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp, gain, limit = out.with_suffix('.tmp.m4a'), -16 - loudness(raw)[0], 0.72
    for _ in range(12):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af',
                        f'volume={gain:.2f}dB,aresample=96000,alimiter=limit={limit:.4f}:attack=2:release=18:level=false:latency=true',
                        '-ar', str(SR), '-c:a', 'aac', '-b:a', '48k', '-movflags', 'faststart', *tags, str(tmp)], input=raw, check=True)
        level, peak = loudness(pcm(tmp).tobytes())
        if abs(level + 16) <= .6 and peak <= -.5:
            tmp.replace(out)
            return
        gain += -16 - level
        if peak > -.5:
            limit *= 10 ** ((-1.5 - peak) / 20)
    raise ValueError(f'{out.name} 音量調不到位 {level} LUFS {peak} dBTP')


def fetch(cache, folder, code):
    """圖磚站的錄音，只抓一次；沒有這一站就回 None。"""
    path, none = cache / folder / f'{code}.m4a', cache / folder / f'{code}.404'
    if path.exists() or none.exists():
        return path if path.exists() else None
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with urllib.request.urlopen(urllib.request.Request(f'{TILES}{folder}/{code}.m4a', headers={'User-Agent': 'Mozilla/5.0'}), timeout=30) as res:
            path.write_bytes(res.read())
        return path
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
        none.touch()


def measure(cache, code):
    """國英日韓一站的長度與切點，缺哪種就不放那個鍵。"""
    out, wrong = {}, []
    get = lambda folder: fetch(cache, folder, code)
    zh, soon, en, arrive = get('announce/zh_pulcherrima'), get('announce/zh_pulcherrima/soon'), get('announce/en_sulafat'), get('arrival/en_sulafat')
    try:
        if zh and soon:
            out['zh'] = [seconds(zh), soon_end(pcm(soon))]
    except ValueError as e:
        wrong.append(('zh', code, str(e)))
    if en and arrive:
        out['en'] = [seconds(en), seconds(arrive)]
    for lang, voice in (('ja', 'ja_sadachbia'), ('ko', 'ko_sulafat')):
        path = get(f'announce/{voice}')
        try:
            if path:
                out[lang] = [seconds(path), name_start(pcm(path), code, lang)]
        except ValueError as e:
            wrong.append((lang, code, str(e)))
    return out, wrong


def taigi(native):
    """{(系統, 站名): 檔名代號}，查法跟 App 的到站廣播一樣：辭典站名用詞條編號，所以北捷景美與台鐵景美各念各的。"""
    table = {(system, name): f'suisiann-{row[1]}' for system, rows in load(ROOT / 'data/taigi_station_names.json')['systems'].items() for name, row in rows.items()}
    for system, rows in load(native / 'shared/taigi-stations/suisiann.json')['systems'].items():
        for name, row in rows.items():
            table.setdefault((system, name), f'suisiann-{row[1]}')
    return table


def hakka(root):
    """{(系統, 站名): 檔名代號}，只收已經錄好「某某站」的。讀稿一字不差的站可以共用，例如機捷的「三重站」與北捷的「三重」。"""
    spec = importlib.util.spec_from_file_location('hakka_stations', root / 'scripts/hakka/stations.py')
    source = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(source)
    raw, rows = root / 'build/hakka/raw/F', [(code, source.line(text), places) for code, text, _, places in source.jobs()]
    ready, said = {code for code, _, _ in rows if (raw / f'{code}.wav').exists()}, {}
    for code, text, _ in rows:
        if code in ready:
            said.setdefault(text, code)
    return {(system, plain(name)): code if code in ready else said[text] for code, text, places in rows if text in said for system, name in places}


def build(args):
    direction, names, missing = lines()
    hak, raw = hakka(args.hakka), args.hakka / 'build/hakka/raw/F'
    absent = [code for code, (system, name) in names.items() if (system, plain(name)) not in hak]
    if absent:
        raise SystemExit('缺少客語原檔：' + '、'.join(absent))
    with ThreadPoolExecutor(6) as pool:
        measured = dict(zip(names, pool.map(lambda code: measure(args.cache, code), names)))
    wrong = [w for _, bad in measured.values() for w in bad]
    if wrong:
        raise SystemExit('分界不明，看過波形後寫進 CUTS：\n' + '\n'.join(' '.join(w) for w in wrong))
    nan = taigi(args.native)
    stations, jobs, lack = {}, {}, {}
    for old in (SOUND / 'nan', SOUND / 'hak'):
        shutil.rmtree(old, ignore_errors=True)
        old.mkdir(parents=True)
    for code, (system, name) in sorted(names.items()):
        row, key = stations.setdefault(code, {}), plain(name)
        file = nan.get((system, key))
        if file:
            shutil.copyfile(args.native / f'shared/taigi-stations/{file}.m4a', SOUND / f'nan/{file}.m4a')
        said = hak.get((system, key))
        if said:
            jobs[raw / f'{said}.wav'] = SOUND / f'hak/{said}.m4a'
        row.update(measured[code][0], nan=file, hak=said)
        for lang in ('zh', 'nan', 'hak', 'en', 'ja', 'ko'):
            if not row.get(lang):
                lack.setdefault(lang, []).append(f'{system}/{name}')
    for key, src in (('hak-next', raw / 'next.wav'), ('hak-soon', args.hakka / 'shared/hakka-stations/arriving.m4a')):
        if src.exists():
            jobs[src] = SOUND / f'prompt/{key}.m4a'
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda job: encode(*job, HAKKA), jobs.items()))
    for row in stations.values():
        for lang in ('nan', 'hak'):
            file = row.pop(lang)
            if file:
                row[lang] = [file, seconds(SOUND / f'{lang}/{file}.m4a')]
    write(direction, {code: {k: row[k] for k in ('zh', 'nan', 'hak', 'en', 'ja', 'ko') if k in row} for code, row in stations.items()})
    print(len(direction), '個方向、', len(stations), '個站名；沒有錄音代號：', missing)
    for lang, rows in lack.items():
        print(lang, '缺', len(rows), '、'.join(rows))


def write(direction, stations):
    """一站一行，改了哪一站看得出來。"""
    row = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    block = lambda rows: '{\n' + ',\n'.join(f'{row(k)}:{row(v)}' for k, v in rows.items()) + '\n}'
    prompts = {path.stem: seconds(path) for path in sorted((SOUND / 'prompt').glob('*.m4a'))}
    BOOK.write_text(f'{{"v":1,"lines":{block(direction)},\n"stations":{block(stations)},\n"prompts":{row(prompts)}}}\n')


def check(native_hakka=None):
    book, bad = load(BOOK), []
    direction, names, _ = lines()
    want = lambda ok, text: ok or bad.append(text)
    want(book['v'] == 1 and book['lines'] == direction, '路線方向或站序跟 drive/data/track、ride 的報站資料對不上')
    want(set(book['stations']) == {c for row in direction.values() for c in row if c}, '站名表跟路線用到的代號對不上')
    want({'hak-next', 'hak-soon', 'nan-next', 'nan-soon', 'zh-soon'} <= book['prompts'].keys(), '車內廣播缺少提示語')
    numbers = load(ROOT / 'data/taigi_station_names.json')['systems']
    recorded = load(native_hakka / 'shared/hakka-stations/hakka_stations.json')['systems'] if native_hakka else None
    for code, row in book['stations'].items():
        want(set(row) == {'zh', 'nan', 'hak', 'en', 'ja', 'ko'}, f'{code} 報站應有六種語言，實際有 {list(row)}')
        for lang in ('zh', 'en', 'ja', 'ko'):
            if lang in row:
                size, mark = row[lang]
                want(0.8 < size < 9 and 0.3 < mark < 9 and (lang not in ('ja', 'ko') or mark < size - .3), f'{code} {lang} 的秒數不合理 {row[lang]}')
        system, name = names[code]
        entry = numbers.get(system, {}).get(plain(name))
        want(not entry or row.get('nan', [''])[0] == f'suisiann-{entry[1]}', f'{code} 的台語不是 {name} 的錄音')
        if recorded is not None:
            entry = recorded.get(system, {}).get(plain(name))
            want(entry and row.get('hak', [''])[0] == entry[0], f'{code} 的客語與 App 的 {name} 對不上')
    files = {f'prompt/{key}.m4a': sec for key, sec in book['prompts'].items()}
    files.update({f'{lang}/{row[lang][0]}.m4a': row[lang][1] for row in book['stations'].values() for lang in ('nan', 'hak') if lang in row})
    disk = {str(p.relative_to(SOUND)) for p in SOUND.rglob('*.m4a')}
    want(disk == set(files), f'檔案跟對照表對不上：{sorted(disk ^ set(files))[:8]}')
    with ThreadPoolExecutor(8) as pool:
        for (file, sec), real in zip(files.items(), pool.map(lambda f: seconds(SOUND / f) if f in disk else None, files)):
            want(real is None or abs(real - sec) < .002, f'{file} 長 {real} 秒，表上寫 {sec}')
    print('\n'.join(bad) if bad else f'車內廣播：{len(direction)} 個方向、{len(names)} 個站名、{len(files)} 個檔一致')
    return bool(bad)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--prompt', nargs=2, metavar=('鍵', '錄音'))
    for name in ('--native', '--hakka', '--cache'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    if args.check:
        raise SystemExit(check(args.hakka))
    if args.prompt:
        encode(args.prompt[1], SOUND / f'prompt/{args.prompt[0]}.m4a', TAGS.get(args.prompt[0][:3], ['-metadata', 'artist=軌島 AI 合成語音']))
        if BOOK.exists():
            write(load(BOOK)['lines'], load(BOOK)['stations'])
    elif args.native and args.hakka and args.cache:
        build(args)
    else:
        parser.error('要給 --native、--hakka、--cache，或 --prompt，或 --check')
