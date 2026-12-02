import { describe, expect, it } from 'vitest'
import { formatMoney, parseMoney, mulDiv } from './money'
import { priceForQty, toBaseQty, formatQty, parseDecimal, kgToGrams, gramsToKg } from './units'
import { isoToJalali, jalaliToIso, isValidJalali, formatJalaliLong, addDays, weekRange, jalaliMonthRange, daysBetween } from './jalali'
import { toCsv } from './csv'

describe('money', () => {
  it('formats toman and rial with Persian digits', () => {
    expect(formatMoney(1234567)).toBe('۱٬۲۳۴٬۵۶۷ تومان')
    expect(formatMoney(1500, 'rial')).toBe('۱۵٬۰۰۰ ریال')
    expect(formatMoney(-5000, 'toman', false)).toBe('-۵٬۰۰۰')
  })
  it('parses Persian/Latin input safely', () => {
    expect(parseMoney('۱٬۲۰۰٬۰۰۰')).toBe(1200000)
    expect(parseMoney('1,500')).toBe(1500)
    expect(parseMoney('12.5')).toBeNull()
    expect(parseMoney('abc')).toBeNull()
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('15000', 'rial')).toBe(1500)
  })
  it('mulDiv rounds with integers', () => {
    expect(mulDiv(100, 1, 3)).toBe(33)
    expect(mulDiv(200, 1, 3)).toBe(67)
  })
})

describe('weight math', () => {
  it('prices 250g of a 300,000/kg item as 75,000', () => {
    expect(priceForQty(300000, 250, 'kg')).toBe(75000)
  })
  it('converts kg <-> g exactly', () => {
    expect(kgToGrams(0.25)).toBe(250)
    expect(kgToGrams(1.234)).toBe(1234)
    expect(gramsToKg(1500)).toBe(1.5)
    expect(toBaseQty(2.5, 'kg')).toBe(2500)
    expect(toBaseQty(3, 'piece')).toBe(3)
  })
  it('formats quantity readable', () => {
    expect(formatQty(250, { unit: 'kg', customUnit: '' })).toBe('۲۵۰ گرم')
    expect(formatQty(2500, { unit: 'kg', customUnit: '' })).toBe('۲٫۵ کیلوگرم')
    expect(formatQty(4, { unit: 'custom', customUnit: 'سبد' })).toBe('۴ سبد')
  })
  it('parses decimals', () => {
    expect(parseDecimal('۰٫۲۵')).toBe(0.25)
    expect(parseDecimal('1.5')).toBe(1.5)
    expect(parseDecimal('x')).toBeNull()
  })
})

describe('jalali', () => {
  it('converts known dates', () => {
    expect(isoToJalali('2026-03-21')).toBe('1405/01/01')
    expect(isoToJalali('2024-03-20')).toBe('1403/01/01')
    expect(isoToJalali('2026-12-01')).toBe('1405/09/10')
    expect(isoToJalali('2025-03-20')).toBe('1403/12/30')
  })
  it('round-trips', () => {
    expect(jalaliToIso('1405/09/10')).toBe('2026-12-01')
    expect(jalaliToIso('۱۴۰۵/۰۱/۰۱')).toBe('2026-03-21')
    for (const iso of ['2020-02-29', '2000-01-01', '2031-12-31', '2026-06-15']) expect(jalaliToIso(isoToJalali(iso))).toBe(iso)
  })
  it('validates', () => {
    expect(isValidJalali(1403, 12, 30)).toBe(true) // کبیسه
    expect(isValidJalali(1404, 12, 30)).toBe(false)
    expect(isValidJalali(1405, 7, 31)).toBe(false)
    expect(jalaliToIso('1405/13/01')).toBeNull()
    expect(jalaliToIso('garbage')).toBeNull()
  })
  it('formats long', () => expect(formatJalaliLong('2026-12-01')).toBe('۱۰ آذر ۱۴۰۵'))
  it('ranges', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-12-01', '2026-12-11')).toBe(10)
    expect(jalaliMonthRange('2026-12-01')).toEqual({ from: '2026-11-22', to: '2026-12-21' })
    const w = weekRange('2026-12-01') // سه‌شنبه
    expect(w.from).toBe('2026-11-28') // شنبه
    expect(w.to).toBe('2026-12-04')
  })
})

describe('csv', () => {
  it('escapes and adds BOM', () => {
    const c = toCsv(['a', 'b'], [['x,y', 'he said "hi"'], [1, 2]])
    expect(c.startsWith('﻿')).toBe(true)
    expect(c).toContain('"x,y","he said ""hi"""')
  })
})
