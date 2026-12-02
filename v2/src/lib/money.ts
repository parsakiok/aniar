import type { Currency } from '../types'
import { toLatinDigits, toPersianDigits } from './digits'

/** ضرب/تقسیم امن عدد صحیح؛ نتیجه گرد می‌شود (نیم‌به‌بالا). */
export function mulDiv(a: number, b: number, d: number): number {
  if (d === 0) return 0
  return Math.round((a * b) / d)
}

export function groupDigits(n: number): string {
  const s = Math.abs(Math.trunc(n)).toString()
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** نمایش پول. مقدار ذخیره‌شده تومان است؛ در حالت ریال ×۱۰. */
export function formatMoney(toman: number, currency: Currency = 'toman', withUnit = true): string {
  const v = currency === 'rial' ? toman * 10 : toman
  const sign = v < 0 ? '-' : ''
  const body = toPersianDigits(groupDigits(v)).replace(/,/g, '٬')
  return `${sign}${body}${withUnit ? (currency === 'rial' ? ' ریال' : ' تومان') : ''}`
}

/** تبدیل ورودی کاربر (ارقام فارسی/لاتین و جداکننده) به عدد صحیح تومان. نامعتبر => null */
export function parseMoney(input: string, currency: Currency = 'toman'): number | null {
  const cleaned = toLatinDigits(input).replace(/[,٬،\s]/g, '')
  if (cleaned === '') return null
  if (!/^\d+$/.test(cleaned)) return null
  const n = Number(cleaned)
  if (!Number.isSafeInteger(n)) return null
  return currency === 'rial' ? Math.round(n / 10) : n
}

export function formatNumber(n: number, maxFraction = 3): string {
  const r = Number(n.toFixed(maxFraction))
  const [i = '0', f] = String(Math.abs(r)).split('.')
  return `${r < 0 ? '-' : ''}${toPersianDigits(groupDigits(Number(i))).replace(/,/g, '٬')}${f ? '٫' + toPersianDigits(f) : ''}`
}
