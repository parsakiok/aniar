import type { Party, Purchase, Sale, Transaction } from '../types'

export interface PartyBalance {
  invoiced: number
  paid: number
  opening: number
  balance: number // مثبت: مشتری به ما بدهکار است / ما به تأمین‌کننده بدهکاریم
}

export function partyBalance(p: Party, sales: Sale[], purchases: Purchase[], txs: Transaction[]): PartyBalance {
  const isCustomer = p.kind === 'customer'
  const invoiced = (isCustomer ? sales : purchases)
    .filter((i) => i.partyId === p.id)
    .reduce((s, i) => s + i.total, 0)
  const payKinds = isCustomer ? ['sale_receipt', 'customer_payment'] : ['purchase_payment', 'supplier_payment']
  const paid = txs.filter((t) => t.partyId === p.id && payKinds.includes(t.kind)).reduce((s, t) => s + t.amount, 0)
  return { invoiced, paid, opening: p.openingBalance, balance: p.openingBalance + invoiced - paid }
}

export interface OpenInvoice {
  id: string
  number: number
  partyId: string
  kind: 'sale' | 'purchase'
  date: string
  dueDate: string | null
  total: number
  paid: number
  remaining: number
}

/** فاکتورهای باز (مانده > ۰). پرداخت‌ها با invoiceId به فاکتور تخصیص یافته‌اند. */
export function openInvoices(kind: 'sale' | 'purchase', invoices: (Sale | Purchase)[], txs: Transaction[]): OpenInvoice[] {
  const payKinds = kind === 'sale' ? ['sale_receipt', 'customer_payment'] : ['purchase_payment', 'supplier_payment']
  const paidBy = new Map<string, number>()
  for (const t of txs) {
    if (t.invoiceId && payKinds.includes(t.kind)) paidBy.set(t.invoiceId, (paidBy.get(t.invoiceId) ?? 0) + t.amount)
  }
  return invoices
    .filter((i) => i.partyId)
    .map((i) => {
      const paid = paidBy.get(i.id) ?? 0
      return {
        id: i.id,
        number: i.number,
        partyId: i.partyId as string,
        kind,
        date: i.date,
        dueDate: i.dueDate,
        total: i.total,
        paid,
        remaining: i.total - paid,
      }
    })
    .filter((i) => i.remaining > 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
}
