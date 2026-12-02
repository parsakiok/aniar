import type { Snapshot } from '../../types'
import { inPeriod, profitSummary, type Period } from '../../domain/reports'
import { accountBalance, KIND_LABEL } from '../../domain/ledger'
import { stockLevel } from '../../domain/inventory'
import { openInvoices, partyBalance } from '../../domain/parties'
import { addDays, formatJalali, jalaliMonthRange, jalaliYearRange, todayIso, weekRange } from '../../lib/jalali'
import { formatQty } from '../../lib/units'
import { productRows } from '../inventory/stock'

export type ReportKey = 'income' | 'expense' | 'profit' | 'sales' | 'purchases' | 'inventory' | 'lowstock' | 'accounts' | 'transactions' | 'receivables' | 'payables' | 'daily' | 'weekly' | 'monthly' | 'yearly'
export const REPORT_LABEL: Record<ReportKey, string> = {
  income: 'گزارش درآمد', expense: 'گزارش هزینه', profit: 'سود و زیان', sales: 'گزارش فروش', purchases: 'گزارش خرید', inventory: 'گزارش موجودی', lowstock: 'کالاهای کم‌موجود',
  accounts: 'گزارش حساب‌ها', transactions: 'گزارش تراکنش‌ها', receivables: 'طلب از مشتریان', payables: 'بدهی به تأمین‌کنندگان', daily: 'گزارش روزانه', weekly: 'گزارش هفتگی', monthly: 'گزارش ماهانه', yearly: 'گزارش سالانه',
}
export interface Filters { period: Period | null; categoryId: string; accountId: string; productId: string; customerId: string; supplierId: string }
export type ColType = 'text' | 'money' | 'num'
export interface Report {
  title: string
  columns: { label: string; type: ColType }[]
  rows: (string | number)[][]
  summary: { label: string; value: number; money: boolean }[]
}

const ok = (d: string, p: Period | null) => !p || inPeriod(d, p)

export function buildReport(key: ReportKey, s: Snapshot, f: Filters): Report {
  const title = REPORT_LABEL[key]
  const cat = (id: string | null) => s.categories.find((c) => c.id === id)?.name ?? '—'
  const acc = (id: string | null) => s.accounts.find((a) => a.id === id)?.name ?? '—'
  const party = (id: string | null) => s.parties.find((p) => p.id === id)?.name ?? '—'
  const sum = (n: number[]) => n.reduce((a, b) => a + b, 0)

  switch (key) {
    case 'income':
    case 'expense': {
      const t = s.transactions.filter((x) => x.kind === key && ok(x.date, f.period) && (!f.categoryId || x.categoryId === f.categoryId) && (!f.accountId || x.accountId === f.accountId)).sort((a, b) => (a.date < b.date ? 1 : -1))
      return { title, columns: [{ label: 'تاریخ', type: 'text' }, { label: 'عنوان', type: 'text' }, { label: 'دسته‌بندی', type: 'text' }, { label: 'حساب', type: 'text' }, { label: 'مبلغ', type: 'money' }],
        rows: t.map((x) => [formatJalali(x.date), x.title, cat(x.categoryId), acc(x.accountId), x.amount]), summary: [{ label: 'جمع', value: sum(t.map((x) => x.amount)), money: true }, { label: 'تعداد', value: t.length, money: false }] }
    }
    case 'transactions': {
      const t = s.transactions.filter((x) => ok(x.date, f.period) && (!f.categoryId || x.categoryId === f.categoryId) && (!f.accountId || x.accountId === f.accountId || x.fromAccountId === f.accountId || x.toAccountId === f.accountId)).sort((a, b) => (a.date < b.date ? 1 : -1))
      return { title, columns: [{ label: 'تاریخ', type: 'text' }, { label: 'نوع', type: 'text' }, { label: 'عنوان', type: 'text' }, { label: 'حساب', type: 'text' }, { label: 'مبلغ', type: 'money' }],
        rows: t.map((x) => [formatJalali(x.date), KIND_LABEL[x.kind], x.title, x.kind === 'transfer' ? `${acc(x.fromAccountId)} ⟵ ${acc(x.toAccountId)}` : acc(x.accountId), x.amount]), summary: [{ label: 'تعداد', value: t.length, money: false }] }
    }
    case 'sales': {
      const t = s.sales.filter((x) => ok(x.date, f.period) && (!f.customerId || x.partyId === f.customerId) && (!f.productId || x.lines.some((l) => l.productId === f.productId))).sort((a, b) => b.number - a.number)
      return { title, columns: [{ label: 'شماره', type: 'num' }, { label: 'تاریخ', type: 'text' }, { label: 'مشتری', type: 'text' }, { label: 'مبلغ', type: 'money' }, { label: 'بهای تمام‌شده', type: 'money' }, { label: 'سود', type: 'money' }],
        rows: t.map((x) => [x.number, formatJalali(x.date), x.partyId ? party(x.partyId) : 'متفرقه', x.total, x.cogs, x.total - x.tax - x.cogs]),
        summary: [{ label: 'جمع فروش', value: sum(t.map((x) => x.total)), money: true }, { label: 'جمع سود ناخالص', value: sum(t.map((x) => x.total - x.tax - x.cogs)), money: true }, { label: 'تعداد فاکتور', value: t.length, money: false }] }
    }
    case 'purchases': {
      const t = s.purchases.filter((x) => ok(x.date, f.period) && (!f.supplierId || x.partyId === f.supplierId) && (!f.productId || x.lines.some((l) => l.productId === f.productId))).sort((a, b) => b.number - a.number)
      return { title, columns: [{ label: 'شماره', type: 'num' }, { label: 'تاریخ', type: 'text' }, { label: 'تأمین‌کننده', type: 'text' }, { label: 'مبلغ', type: 'money' }, { label: 'پرداخت اولیه', type: 'money' }],
        rows: t.map((x) => [x.number, formatJalali(x.date), x.partyId ? party(x.partyId) : '—', x.total, x.paid]), summary: [{ label: 'جمع خرید', value: sum(t.map((x) => x.total)), money: true }, { label: 'تعداد فاکتور', value: t.length, money: false }] }
    }
    case 'inventory':
    case 'lowstock': {
      const r = productRows(s).filter((x) => !x.p.archived && (!f.productId || x.p.id === f.productId) && (!f.categoryId || x.p.categoryId === f.categoryId) && (key === 'inventory' || (x.level !== 'ok')))
      return { title, columns: [{ label: 'نام', type: 'text' }, { label: 'موجودی', type: 'text' }, { label: 'حداقل', type: 'text' }, { label: 'قیمت تمام‌شده', type: 'money' }, { label: 'ارزش موجودی', type: 'money' }],
        rows: r.map((x) => [x.p.name, formatQty(x.qty, x.p), x.p.minStock ? formatQty(x.p.minStock, x.p) : '—', x.avg, x.value]), summary: [{ label: 'ارزش کل', value: sum(r.map((x) => x.value)), money: true }, { label: 'تعداد اقلام', value: r.length, money: false }] }
    }
    case 'accounts': {
      const a = s.accounts.filter((x) => !f.accountId || x.id === f.accountId)
      const bal = a.map((x) => accountBalance(x, s.transactions))
      return { title, columns: [{ label: 'حساب', type: 'text' }, { label: 'موجودی اولیه', type: 'money' }, { label: 'موجودی فعلی', type: 'money' }], rows: a.map((x, i) => [x.name, x.openingBalance, bal[i] ?? 0]), summary: [{ label: 'جمع موجودی', value: sum(bal), money: true }] }
    }
    case 'receivables':
    case 'payables': {
      const isR = key === 'receivables'
      const open = openInvoices(isR ? 'sale' : 'purchase', isR ? s.sales : s.purchases, s.transactions).filter((i) => !(isR ? f.customerId : f.supplierId) || i.partyId === (isR ? f.customerId : f.supplierId))
      const ps = s.parties.filter((p) => p.kind === (isR ? 'customer' : 'supplier') && (!(isR ? f.customerId : f.supplierId) || p.id === (isR ? f.customerId : f.supplierId))).map((p) => ({ p, b: partyBalance(p, s.sales, s.purchases, s.transactions) })).filter((x) => x.b.balance > 0)
      return { title, columns: [{ label: isR ? 'مشتری' : 'تأمین‌کننده', type: 'text' }, { label: 'جمع فاکتورها', type: 'money' }, { label: 'پرداخت‌شده', type: 'money' }, { label: 'مانده', type: 'money' }, { label: 'نزدیک‌ترین سررسید', type: 'text' }],
        rows: ps.map(({ p, b }) => { const due = open.filter((i) => i.partyId === p.id && i.dueDate).map((i) => i.dueDate as string).sort()[0]; return [p.name, b.invoiced, b.paid, b.balance, due ? formatJalali(due) : '—'] }),
        summary: [{ label: isR ? 'جمع طلب‌ها' : 'جمع بدهی‌ها', value: sum(ps.map((x) => x.b.balance)), money: true }, { label: 'تعداد', value: ps.length, money: false }] }
    }
    case 'profit': {
      const p = f.period ?? { from: '0000-01-01', to: '9999-12-31' }
      const r = profitSummary(s, p)
      const rows: [string, number][] = [['فروش خالص (بدون مالیات)', r.salesRevenue], ['بهای تمام‌شده کالای فروخته‌شده', -r.cogs], ['سود ناخالص', r.grossProfit], ['سایر درآمدها', r.otherIncome], ['هزینه‌های عملیاتی', -r.expenses], ['مصرف مواد و ضایعات', -r.consumption], ['سود خالص', r.netProfit]]
      return { title, columns: [{ label: 'شرح', type: 'text' }, { label: 'مبلغ', type: 'money' }], rows, summary: [{ label: 'سود خالص', value: r.netProfit, money: true }, { label: 'خرید کالا (اطلاعاتی؛ هزینه نیست)', value: r.purchasesTotal, money: true }, { label: 'مالیات فروش (مال دولت)', value: r.salesTax, money: true }] }
    }
    default: {
      const p = f.period ?? jalaliYearRange(todayIso())
      const buckets: Period[] = []
      let cur = key === 'weekly' ? weekRange(p.from).from : key === 'monthly' ? jalaliMonthRange(p.from).from : key === 'yearly' ? jalaliYearRange(p.from).from : p.from
      while (cur <= p.to && buckets.length < 400) {
        const b = key === 'daily' ? { from: cur, to: cur } : key === 'weekly' ? weekRange(cur) : key === 'monthly' ? jalaliMonthRange(cur) : jalaliYearRange(cur)
        buckets.push(b)
        cur = addDays(b.to, 1)
      }
      const rows = buckets.map((b) => { const r = profitSummary(s, b); return [b.from === b.to ? formatJalali(b.from) : `${formatJalali(b.from)} تا ${formatJalali(b.to)}`, r.totalIncome, r.totalExpense, r.netProfit, r.salesCount] })
      const tot = profitSummary(s, p)
      return { title, columns: [{ label: 'دوره', type: 'text' }, { label: 'درآمد (فروش + سایر)', type: 'money' }, { label: 'هزینه (+ مصرف)', type: 'money' }, { label: 'سود خالص', type: 'money' }, { label: 'تعداد فروش', type: 'num' }],
        rows, summary: [{ label: 'جمع درآمد', value: tot.totalIncome, money: true }, { label: 'جمع هزینه', value: tot.totalExpense, money: true }, { label: 'سود خالص', value: tot.netProfit, money: true }] }
    }
  }
}
export { stockLevel }
