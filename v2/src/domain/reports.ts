import type { Snapshot } from '../types'
import { addDays, jalaliMonthRange, weekRange } from '../lib/jalali'

export interface Period {
  from: string
  to: string
}
export const inPeriod = (date: string, p: Period): boolean => date >= p.from && date <= p.to

export type PeriodKey = 'today' | 'yesterday' | 'week' | 'month' | 'prevMonth' | 'custom'
export function resolvePeriod(key: PeriodKey, today: string, custom?: Period): Period {
  switch (key) {
    case 'today':
      return { from: today, to: today }
    case 'yesterday': {
      const y = addDays(today, -1)
      return { from: y, to: y }
    }
    case 'week':
      return weekRange(today)
    case 'month':
      return jalaliMonthRange(today)
    case 'prevMonth': {
      const first = jalaliMonthRange(today).from
      return jalaliMonthRange(addDays(first, -1))
    }
    default:
      return custom ?? { from: today, to: today }
  }
}

export interface ProfitSummary {
  salesRevenue: number // فروش خالص (بدون مالیات)
  salesTax: number
  cogs: number
  grossProfit: number
  otherIncome: number
  expenses: number
  consumption: number // مصرف مواد و ضایعات
  netProfit: number
  purchasesTotal: number // اطلاعاتی؛ هزینه محسوب نمی‌شود
  salesCount: number
  purchasesCount: number
  txCount: number
  totalIncome: number // فروش خالص + سایر درآمدها
  totalExpense: number // هزینه‌ها + مصرف
}

/**
 * روش محاسبه سود (تعهدی):
 * سود خالص = (فروش − بهای تمام‌شده) + سایر درآمدها − هزینه‌های عملیاتی − مصرف/ضایعات موجودی
 * خرید کالا هزینه نیست (دارایی انبار است)، انتقال بین حساب‌ها نه درآمد است نه هزینه.
 */
export function profitSummary(s: Snapshot, p: Period): ProfitSummary {
  const sales = s.sales.filter((x) => inPeriod(x.date, p))
  const purchases = s.purchases.filter((x) => inPeriod(x.date, p))
  const txs = s.transactions.filter((t) => inPeriod(t.date, p))
  const salesRevenue = sales.reduce((a, x) => a + x.total - x.tax, 0)
  const salesTax = sales.reduce((a, x) => a + x.tax, 0)
  const cogs = sales.reduce((a, x) => a + x.cogs, 0)
  const otherIncome = txs.filter((t) => t.kind === 'income').reduce((a, t) => a + t.amount, 0)
  const expenses = txs.filter((t) => t.kind === 'expense').reduce((a, t) => a + t.amount, 0)
  const consumption = s.movements
    .filter((m) => inPeriod(m.date, p) && (m.type === 'consume' || (m.type === 'adjust' && m.qty < 0)))
    .reduce((a, m) => a + m.value, 0)
  const grossProfit = salesRevenue - cogs
  return {
    salesRevenue,
    salesTax,
    cogs,
    grossProfit,
    otherIncome,
    expenses,
    consumption,
    netProfit: grossProfit + otherIncome - expenses - consumption,
    purchasesTotal: purchases.reduce((a, x) => a + x.total, 0),
    salesCount: sales.length,
    purchasesCount: purchases.length,
    txCount: txs.filter((t) => ['income', 'expense', 'transfer'].includes(t.kind)).length + sales.length + purchases.length,
    totalIncome: salesRevenue + otherIncome,
    totalExpense: expenses + consumption,
  }
}

export interface DayPoint {
  date: string
  income: number
  expense: number
  profit: number
  sales: number
}
export function dailySeries(s: Snapshot, from: string, days: number): DayPoint[] {
  const out: DayPoint[] = []
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i)
    const r = profitSummary(s, { from: d, to: d })
    out.push({ date: d, income: r.totalIncome, expense: r.totalExpense, profit: r.netProfit, sales: r.salesRevenue })
  }
  return out
}
