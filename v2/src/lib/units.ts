import type { Product, UnitKey } from '../types'
import { mulDiv } from './money'
import { formatNumber } from './money'
import { toLatinDigits } from './digits'

interface UnitInfo {
  label: string
  /** تعداد واحد پایه در یک واحد اصلی (کیلوگرم = ۱۰۰۰ گرم) */
  factor: number
  base: string
  sub?: { label: string; factor: number } // زیرواحد قابل ورود (گرم/میلی‌لیتر)
}

export const UNITS: Record<UnitKey, UnitInfo> = {
  piece: { label: 'عدد', factor: 1, base: 'عدد' },
  pack: { label: 'بسته', factor: 1, base: 'بسته' },
  carton: { label: 'کارتن', factor: 1, base: 'کارتن' },
  kg: { label: 'کیلوگرم', factor: 1000, base: 'گرم', sub: { label: 'گرم', factor: 1 } },
  g: { label: 'گرم', factor: 1, base: 'گرم' },
  l: { label: 'لیتر', factor: 1000, base: 'میلی‌لیتر', sub: { label: 'میلی‌لیتر', factor: 1 } },
  ml: { label: 'میلی‌لیتر', factor: 1, base: 'میلی‌لیتر' },
  m: { label: 'متر', factor: 1, base: 'متر' },
  custom: { label: 'واحد اختصاصی', factor: 1, base: 'واحد' },
}

export const unitLabel = (p: Pick<Product, 'unit' | 'customUnit'>): string =>
  p.unit === 'custom' ? p.customUnit || 'واحد' : UNITS[p.unit].label

export const unitFactor = (unit: UnitKey): number => UNITS[unit].factor

/** تبدیل مقدار واحد اصلی (مثلاً 0.25 کیلو) به واحد پایه (۲۵۰ گرم). عدد صحیح برمی‌گرداند. */
export function toBaseQty(mainQty: number, unit: UnitKey): number {
  return Math.round(mainQty * unitFactor(unit))
}
export const fromBaseQty = (base: number, unit: UnitKey): number => base / unitFactor(unit)

export const gramsToKg = (g: number): number => g / 1000
export const kgToGrams = (kg: number): number => Math.round(kg * 1000)

/** مبلغ برای مقدار پایه با قیمت هر واحد اصلی. مثال: ۳۰۰٬۰۰۰ در کیلو × ۲۵۰ گرم = ۷۵٬۰۰۰ */
export function priceForQty(pricePerMainUnit: number, baseQty: number, unit: UnitKey): number {
  return mulDiv(pricePerMainUnit, baseQty, unitFactor(unit))
}

/** نمایش مقدار پایه به‌صورت خوانا: ۲٫۵ کیلوگرم یا ۲۵۰ گرم */
export function formatQty(baseQty: number, p: Pick<Product, 'unit' | 'customUnit'>): string {
  const info = UNITS[p.unit]
  if (info.factor === 1) return `${formatNumber(baseQty)} ${unitLabel(p)}`
  if (Math.abs(baseQty) < info.factor && info.sub) return `${formatNumber(baseQty)} ${info.sub.label}`
  return `${formatNumber(baseQty / info.factor)} ${info.label}`
}

/** ورودی اعشاری کاربر (ارقام فارسی/لاتین؛ ممیز ٫ یا .) */
export function parseDecimal(input: string): number | null {
  const s = toLatinDigits(input).replace(/٫/g, '.').replace(/[,٬،\s]/g, '')
  if (s === '' || !/^(\d+\.?\d*|\.\d+)$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}
