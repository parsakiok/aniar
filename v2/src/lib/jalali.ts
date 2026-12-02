import { toLatinDigits, toPersianDigits } from './digits'

const div = (a: number, b: number) => Math.trunc(a / b)
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178]

function jalCal(jy: number) {
  const bl = BREAKS.length
  const gy = jy + 621
  let leapJ = -14
  let jp = BREAKS[0] as number
  let jump = 0
  for (let i = 1; i < bl; i++) {
    const jm = BREAKS[i] as number
    jump = jm - jp
    if (jy < jm) break
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4)
    jp = jm
  }
  let n = jy - jp
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4)
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ++
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150
  const march = 20 + leapJ - leapG
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33
  let leap = mod(mod(n + 1, 33) - 1, 4)
  if (leap === -1) leap = 4
  return { leap, gy, march }
}
function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752
  return d
}
function d2g(jdn: number) {
  let j = 4 * jdn + 139361631
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908
  const i = div(mod(j, 1461), 4) * 5 + 308
  const gd = div(mod(i, 153), 5) + 1
  const gm = mod(div(i, 153), 12) + 1
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6)
  return { gy, gm, gd }
}
function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy)
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1
}
function d2j(jdn: number) {
  const gy = d2g(jdn).gy
  let jy = gy - 621
  const r = jalCal(jy)
  const jdn1f = g2d(gy, 3, r.march)
  let k = jdn - jdn1f
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }
    k -= 186
  } else {
    jy -= 1
    k += 179
    if (r.leap === 1) k += 1
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 }
}

export interface JDate { jy: number; jm: number; jd: number }
export const toJalali = (gy: number, gm: number, gd: number): JDate => d2j(g2d(gy, gm, gd))
export function toGregorian(jy: number, jm: number, jd: number) {
  return d2g(j2d(jy, jm, jd))
}
export function isLeapJalali(jy: number): boolean {
  return jalCal(jy).leap === 0
}
export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31
  if (jm <= 11) return 30
  return isLeapJalali(jy) ? 30 : 29
}
export function isValidJalali(jy: number, jm: number, jd: number): boolean {
  return jy >= 1200 && jy <= 1600 && jm >= 1 && jm <= 12 && jd >= 1 && jd <= jalaliMonthLength(jy, jm)
}

export const JALALI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']

const pad = (n: number) => String(n).padStart(2, '0')

/** ISO میلادی -> رشته شمسی yyyy/mm/dd (لاتین) */
export function isoToJalali(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const j = toJalali(y, m, d)
  return `${j.jy}/${pad(j.jm)}/${pad(j.jd)}`
}
export const formatJalali = (iso: string): string => (iso ? toPersianDigits(isoToJalali(iso)) : '—')
export function formatJalaliLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const j = toJalali(y, m, d)
  return toPersianDigits(`${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`)
}
/** رشته شمسی (ارقام فارسی/لاتین؛ جداکننده / یا -) -> ISO میلادی. نامعتبر => null */
export function jalaliToIso(input: string): string | null {
  const m = toLatinDigits(input.trim()).match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/)
  if (!m) return null
  const jy = Number(m[1]), jm = Number(m[2]), jd = Number(m[3])
  if (!isValidJalali(jy, jm, jd)) return null
  const g = toGregorian(jy, jm, jd)
  return `${g.gy}-${pad(g.gm)}-${pad(g.gd)}`
}

export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
export function nowTime(now: Date = new Date()): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`
}
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const dt = new Date(y, m - 1, d + days)
  return todayIso(dt)
}
export function daysBetween(a: string, b: string): number {
  const pa = a.split('-').map(Number) as [number, number, number]
  const pb = b.split('-').map(Number) as [number, number, number]
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000)
}
/** شروع/پایان ماه شمسی که iso در آن است */
export function jalaliMonthRange(iso: string): { from: string; to: string } {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const j = toJalali(y, m, d)
  const s = toGregorian(j.jy, j.jm, 1)
  const e = toGregorian(j.jy, j.jm, jalaliMonthLength(j.jy, j.jm))
  return { from: `${s.gy}-${pad(s.gm)}-${pad(s.gd)}`, to: `${e.gy}-${pad(e.gm)}-${pad(e.gd)}` }
}
export function jalaliYearRange(iso: string): { from: string; to: string } {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const j = toJalali(y, m, d)
  const s = toGregorian(j.jy, 1, 1)
  const e = toGregorian(j.jy, 12, jalaliMonthLength(j.jy, 12))
  return { from: `${s.gy}-${pad(s.gm)}-${pad(s.gd)}`, to: `${e.gy}-${pad(e.gm)}-${pad(e.gd)}` }
}
/** شنبه = شروع هفته */
export function weekRange(iso: string): { from: string; to: string } {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const dow = new Date(y, m - 1, d).getDay() // 0=یکشنبه
  const offset = (dow + 1) % 7 // شنبه=0
  const from = addDays(iso, -offset)
  return { from, to: addDays(from, 6) }
}
