#!/usr/bin/env python3
"""python3 scripts/build_emu500_sound.py 原始錄音.wav drive/audio/bank
需 numpy、scipy、ffmpeg。把 stdout 的素材表放進 drive/audio/bank.js 的 CLIPS。
雪国のロマン，2023.5.25 2521次 走行音 白沙屯~苑裡，剪輯及濾波後沿用 CC BY-SA 4.0。
https://commons.wikimedia.org/wiki/File:2023.5.25_2521次_走行音_白沙屯~苑裡.wav
https://creativecommons.org/licenses/by-sa/4.0/
"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

source, out = map(Path, sys.argv[1:])
if hashlib.sha1(source.read_bytes()).hexdigest() != '68d7b70ad13e5af5d106953de0fedf62bc72af49':
    sys.exit('需使用 Commons 上 EM527 的原始 WAV，轉檔後的時間軸可能不同。')
out.mkdir(parents=True, exist_ok=True)
sr, pcm = wavfile.read(source, mmap=True)
SR = 32000


def cut(a, b, low=40):
    x = pcm[round(a*sr):round(b*sr)].astype(float)/32768
    y = signal.resample_poly(x, SR, sr, axis=0)[:round((b-a)*SR)]
    return signal.sosfiltfilt(signal.butter(3, low, 'high', fs=SR, output='sos'), y, axis=0)


def join(a, b, seconds):
    n = round(seconds*SR)
    theta = np.linspace(0, np.pi/2, n)[:, None]
    return np.concatenate([a[:-n], a[-n:]*np.cos(theta) + b[:n]*np.sin(theta), b[n:]])


def fade(y, seconds=.04):
    ramp = np.sin(np.linspace(0, np.pi/2, round(SR*seconds)))[:, None]**2
    y[:len(ramp)] *= ramp
    y[-len(ramp):] *= ramp[::-1]
    return y


def save(name, layer, y, **meta):
    stem = 'emu500-' + name + '-bysa'
    if not np.isfinite(y).all() or abs(y).max() > .95:
        sys.exit('音量異常 ' + stem)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac',
                    str(y.shape[1]), '-i', '-', '-codec:a', 'libmp3lame', '-q:a', '5',
                    '-map_metadata', '-1', str(out / (stem + '.mp3'))],
                   input=y.astype('<f4').tobytes(), check=True)
    props = dict(file=stem+'.mp3', layer=layer, sec=round(len(y)/SR, 4), chan=y.shape[1], **meta)
    fields = [k+': '+json.dumps(v).replace('"', "'") for k, v in props.items()]
    print("  '"+stem+"': { "+', '.join(fields)+", from: 'em527-2521' },")


# 在頻譜上讀取齒輪嚙合聲主峰。依 122 齒、直徑 0.86 m 換算估計車速。
# 低速減速段的主峰被其他聲音蓋住，只用能追到的區間，尾端由合成接手。
HZ_PER_MPS = 122 / (.86 * np.pi)
# 新埔離站後、報站前的 0～11 km/h，與通霄離站報站結束後的片段銜接。
EARLY = [(258.6, 0), (259.2, 17), (260, 48), (261, 89), (262, 133), (262.2, 141)]
UP = [(630.4, 163), (633, 269), (634, 310), (635, 350), (638, 473), (641, 577),
      (643, 657), (645, 729), (647, 804), (649, 882), (651, 951), (653, 1011),
      (655, 1064), (657, 1111), (658.5, 1146)]
DOWN = [(816.5, 1327), (817, 1322), (819, 1302), (820, 1277), (821, 1236),
        (822, 1183), (823, 1128), (825, 1016), (827, 905), (829, 793), (830.2, 739)]
STEADY = [(797.5, 1345), (801, 1341), (804, 1339), (807, 1335), (810, 1331)]


def speed_map(points, offset=0):
    return [[round(t-points[0][0]+offset, 3), round(hz/HZ_PER_MPS, 2)] for t,hz in points]


def separate(points):
    # 先取出固定的變流器載波及隨轉速變化的窄頻主峰，避免在滑行時仍有加速聲。
    # 原錄音軌道接縫的衝擊很大，控制短時間峰值，交給引擎按實際位置觸發碰撞。
    t0, t1 = points[0][0], points[-1][0]
    y = cut(t0, t1, 65)
    opts = dict(fs=SR, nperseg=8192, noverlap=8192-512)
    f, t, z = signal.stft(y.mean(1), **opts)
    gear = np.interp(t+t0, *zip(*points))
    k = f < 1600
    def line(hz, width):
        return np.exp(-.5*((f[k, None]-hz)/width)**2)
    mask = np.maximum(np.maximum(line(gear, 11), line(gear*9/14, 9)), line(1080, 6))
    if points is EARLY:
        mask = np.maximum(mask, line(gear*2, 12))
    if points is UP or points is EARLY:
        mask = np.maximum(mask, line(960, 53) * np.clip((636-t0-t)/1.5, 0, 1))
    motor = np.zeros_like(z)
    motor[k] = z[k]*mask*np.clip((f[k, None]-180)/45, 0, 1)
    tone = signal.istft(motor, **opts)[1][:len(y), None]
    roll = y-tone
    for band, cap in [(tone, .012), (roll, .075)]:
        rms = np.sqrt(np.maximum(0, signal.fftconvolve((band**2).mean(1),
                                                       np.hanning(3201)/1600, mode='same')))
        band /= np.maximum(1, rms[:, None]/cap)
    return fade(tone), fade(roll, .015)


def motor(name, sound, table, pull):
    # Track 照原音量播放。每半秒量一次 RMS，記下主峰所在的車速。
    ts = np.arange(.25, len(sound)/SR-.24, .5)
    levels = []
    for t in ts:
        y = sound[round((t-.25)*SR):round((t+.25)*SR)]
        v = np.interp(t, *zip(*table))
        levels.append([round(float(v), 2), round(float(10*np.log10((y*y).mean())), 1)])
    save(name, 'motor', sound, map=[table], pull=pull, level=sorted(levels))


first, slow = separate(EARLY)
rise, start = separate(UP)
fall, stop = separate(DOWN)
# 交叉淡化處用前後兩側的平均加速度。直接接上相鄰的兩點，會在短短 0.12 秒
# 裡跳升 0.66 m/s，讓 Track 誤以為車子沒跟上錄音、短暫切回合成音。
rise_map = speed_map(EARLY)[:-2] + speed_map(UP, len(first)/SR-.08)[1:]
motor('up', join(first, rise, .08), rise_map, 1)
motor('down', fall, speed_map(DOWN), -1)
_, cruise = separate(STEADY)
# 四個獨立片段之間留 0.1 秒間隔，讓 Bed 在片段末尾換聲。
gap = np.zeros((SR//10, 2))
parts = [(slow, EARLY), (start, UP), (stop, DOWN), (cruise, STEADY)]
runs = []
pieces = []
for part, marks in parts:
    if pieces:
        pieces.append(gap)
    runs.append(speed_map(marks, sum(map(len, pieces))/SR))
    pieces.append(part)
combined = np.concatenate(pieces)
speed, level = [], []
for (a, _), table in zip(parts, runs):
    blocks = a.reshape(-1, SR//10, 2)
    speed.extend(np.interp(table[0][0]+np.arange(len(blocks))*.1+.05, *zip(*table)))
    level.extend(10*np.log10((blocks**2).mean((1, 2))))
measured = [[v, round(float(np.median(np.asarray(level)[abs(np.asarray(speed)-v)<1])), 1)]
            for v in range(0, 31, 2)]
save('roll', 'roll', combined, map=runs, level=measured)

# 同一節車廂停在通霄，交叉淡化成環。中間有腳步聲的片段避開。
for name, a, b in [('room', 548.8, 554.0), ('open', 576, 584)]:
    y = cut(a, b)
    n = len(y)//2
    save(name, 'room', join(y[n:], y[:n], .6))

# 門的兩次警示音都保留，只縮中間的等待。鎖扣在 598.29 秒，對齊關門第 3 秒。
opening = join(cut(564.36, 565.66, 140), cut(566.04, 567.84, 140), .10)
closing = join(cut(592.90, 594.14, 140), cut(594.59, 595.83, 140), .12)
closing = join(closing, cut(597.53, 599.03, 140), .12)
save('doors', 'shot', np.concatenate([fade(opening, .09), gap, fade(closing, .09)]),
     hits=[[0, 3], [3.1, 3.74]], lock=3)
