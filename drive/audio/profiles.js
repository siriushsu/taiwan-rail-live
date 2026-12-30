// 車種 → 聲音設定。各車系的數字在 cars/，欄位說明在 cars/base.js
import { COMMON } from './cars/base.js'
import * as metro from './cars/metro.js'
import * as emu from './cars/emu.js'
import * as loco from './cars/loco.js'
import * as steam from './cars/steam.js'

const all = part => Object.assign({}, ...[metro, emu, loco, steam].map(m => m[part]))
const KNOWN = all('KNOWN'), KIND = all('KIND'), CAR = all('CAR'), SAME = all('SAME')
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

// 聽得到的前兩節車：[離車頭幾公尺, 音量]
const axles = (car, base) => [0, 1].flatMap(i => [0.15, 0.85].flatMap((at, j) => {
  const m = car * (i + at), amp = [1, 0.5, 0.36, 0.2][i * 2 + j]
  return base ? [[m - base / 2, amp], [m + base / 2, amp]] : [[m, amp]]
}))

export function profileFor(vehicle = {}) {
  const { id, kind, system, vmaxKmh = 100, lengthM = 20, cars = 1 } = vehicle, twin = SAME[id] || id
  const p = { ...COMMON, ...(KIND[kind] || KIND.emu), ...KNOWN[twin], ...CAR[twin], ...CAR[id] }
  const own = axles(clamp(lengthM / cars, 8, 25), p.base)
  // 車長開始關門時的遊戲提示，台鐵與高鐵共用合成鈴聲。
  const platformBell = !vehicle.freight && (system === 'tra' || system === 'thsr')
  return { tunnel: +(kind === 'metro'), platformBell, ...p, ref: vmaxKmh / 3.6, axles: p.axles || own, coachAxles: p.coach && own }
}
