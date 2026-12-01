import type { Snapshot } from '../types'
import { stockByProduct, stockLevel } from './inventory'
import { openInvoices } from './parties'
import { daysBetween } from '../lib/jalali'

export interface AppNotification {
  id: string
  kind: 'lowStock' | 'debtsDue' | 'sales' | 'purchases' | 'transactions'
  severity: 'danger' | 'warning' | 'info'
  title: string
  detail: string
  link: string
}

export function buildNotifications(s: Snapshot, today: string): AppNotification[] {
  const out: AppNotification[] = []
  const n = s.settings.notify
  if (n.lowStock) {
    const stock = stockByProduct(s.movements)
    for (const p of s.products.filter((x) => !x.archived)) {
      const st = stock.get(p.id) ?? { qty: 0, value: 0 }
      const lvl = stockLevel(p, st)
      if (lvl === 'out' && p.minStock > 0) out.push({ id: `stock-${p.id}`, kind: 'lowStock', severity: 'danger', title: `«${p.name}» تمام شده`, detail: 'موجودی صفر یا منفی است', link: '/inventory' })
      else if (lvl === 'low') out.push({ id: `stock-${p.id}`, kind: 'lowStock', severity: 'warning', title: `«${p.name}» کم‌موجود است`, detail: 'موجودی به حداقل رسیده یا کمتر است', link: '/inventory' })
    }
  }
  if (n.debtsDue) {
    const name = (id: string) => s.parties.find((p) => p.id === id)?.name ?? '—'
    for (const i of openInvoices('sale', s.sales, s.transactions)) {
      if (i.dueDate && i.dueDate <= today) {
        const late = daysBetween(i.dueDate, today)
        out.push({ id: `due-s-${i.id}`, kind: 'debtsDue', severity: late > 0 ? 'danger' : 'warning', title: `سررسید طلب از ${name(i.partyId)}`, detail: late > 0 ? `${late} روز گذشته` : 'امروز', link: '/debts' })
      }
    }
    for (const i of openInvoices('purchase', s.purchases, s.transactions)) {
      if (i.dueDate && i.dueDate <= today) {
        const late = daysBetween(i.dueDate, today)
        out.push({ id: `due-p-${i.id}`, kind: 'debtsDue', severity: late > 0 ? 'danger' : 'warning', title: `سررسید بدهی به ${name(i.partyId)}`, detail: late > 0 ? `${late} روز گذشته` : 'امروز', link: '/debts' })
      }
    }
  }
  const recent = (d: string) => daysBetween(d, today) <= 1
  if (n.sales) for (const x of s.sales.filter((x) => recent(x.date)).slice(-5)) out.push({ id: `sale-${x.id}`, kind: 'sales', severity: 'info', title: `فروش شماره ${x.number}`, detail: 'ثبت شد', link: '/sales' })
  if (n.purchases) for (const x of s.purchases.filter((x) => recent(x.date)).slice(-5)) out.push({ id: `pur-${x.id}`, kind: 'purchases', severity: 'info', title: `خرید شماره ${x.number}`, detail: 'ثبت شد', link: '/purchases' })
  if (n.transactions) for (const x of s.transactions.filter((x) => recent(x.date) && ['income', 'expense', 'transfer'].includes(x.kind)).slice(-5)) out.push({ id: `tx-${x.id}`, kind: 'transactions', severity: 'info', title: x.title, detail: 'تراکنش ثبت شد', link: '/transactions' })
  const rank = { danger: 0, warning: 1, info: 2 }
  return out.sort((a, b) => rank[a.severity] - rank[b.severity])
}
