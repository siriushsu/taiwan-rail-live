#!/usr/bin/env python3
# 台鐵跟車的實錄聲音 → audio/tra/*.mp3（網站與 App 共用同一份）。
# 用法：python scripts/build_tra_sound.py <放 C0384、C0411、C0420 音軌的資料夾> <輸出資料夾>
#   音軌＝ffmpeg -i C0xxx.MP4 -map 0:a:0 C0xxx.wav（48 kHz 雙聲道）。需要 numpy、scipy、ffmpeg（libmp3lame）。
# 素材：2026-10-16 臺南自錄。只取沒有廣播與說話的段落；秒數改了要同步改 index.html 的 TRA_SND 長度。
import os, subprocess, sys, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt
SRC, OUT = sys.argv[1], sys.argv[2]; SR = 48000
def load(n):
    sr, x = wavfile.read(f'{SRC}/{n}.wav'); assert sr == SR
    return sosfiltfilt(butter(2, 45, 'high', fs=SR, output='sos'), x.astype(np.float64) / 32768, axis=0)
def cut(x, a, b): return x[int(a*SR):int(b*SR)].copy()
def lp(x, f): return sosfiltfilt(butter(2, f, 'low', fs=SR, output='sos'), x, axis=0)
def fade(x, i, o):
    n, m = int(i*SR), int(o*SR)
    if n: x[:n] *= np.sin(np.linspace(0, np.pi/2, n))[:, None]
    if m: x[-m:] *= np.cos(np.linspace(0, np.pi/2, m))[:, None]
    return x
def xf(a, b, s):  # 等功率交疊
    n = int(s*SR); t = np.linspace(0, np.pi/2, n)[:, None]
    return np.concatenate([a[:-n], a[-n:]*np.cos(t) + b[:n]*np.sin(t), b[n:]])
def even(x, k=.7, win=6):  # 拉平慢速的音量起伏，循環才不會忽大忽小
    p = (x**2).mean(1); n = int(win*SR); c = np.cumsum(np.concatenate([[0], np.pad(p, n//2, mode='reflect')]))
    r = np.sqrt((c[n:n+len(p)] - c[:len(p)]) / n); return x * ((np.median(r)/r)**k)[:, None]
def lufs(x):
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:
        wavfile.write(t.name, SR, (np.clip(x, -1, 1)*32767).astype(np.int16))
        e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', t.name, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float([l for l in e.splitlines() if l.strip().startswith('I:')][-1].split()[1])
def save(name, x):
    x = x * min(1, .89/np.abs(x).max())
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:
        wavfile.write(t.name, SR, (x*32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '112k', f'{OUT}/{name}.mp3'], check=True)
    print(f'{name:7s} {len(x)/SR:8.4f}s {lufs(x):6.1f} LUFS 峰值 {20*np.log10(np.abs(x).max()):5.1f} dB {os.path.getsize(f"{OUT}/{name}.mp3")/1024:5.0f} KB')
os.makedirs(OUT, exist_ok=True)
c384, c411, c420 = load('C0384'), load('C0411'), load('C0420')
# 行駛：C0420 0.3–18.7 接 26.2–59.0（跳過中間的喀聲與雜音）；頭尾交疊，檔案長度剛好一圈
body = xf(even(cut(c420, .3, 18.7)), even(cut(c420, 26.2, 59.0)), 1.2)
n = int(1.2*SR); t = np.linspace(0, np.pi/2, n)[:, None]
run = np.concatenate([body[-n:]*np.cos(t) + body[:n]*np.sin(t), body[n:-n]])
G = 10**((-21 - lufs(run))/20)  # 跟原本的車聲 loop 同樣 -21 LUFS；發車與進站用同一個增益，保留錄到的大小變化
save('run', run*G)
save('depart', fade(cut(c411, 5.9, 44.0)*G, .3, 0))        # 尾端由播放器交疊到行駛
save('arrive', fade(cut(c420, 91.4, 115.55)*G, 0, .8))
horn = fade(cut(c384, 6.97, 8.75), .01, .8); save('horn', lp(horn*(.6/np.abs(horn).max()), 1800)*.35)      # 壓悶、壓小聲＝從車內聽
meet = fade(cut(c384, 11.45, 15.5), .5, 1.0); save('meet', lp(meet*(.7/np.abs(meet).max()), 2500)*.6)
