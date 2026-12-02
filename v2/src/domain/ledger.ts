import type { Account, Transaction, TxKind } from '../types'

export const INFLOW_KINDS: TxKind[] = ['income', 'sale_receipt', 'customer_payment']
export const OUTFLOW_KINDS: TxKind[] = ['expense', 'purchase_payment', 'supplier_payment']

/** اثر یک تراکنش روی موجودی یک حساب مشخص */
export function effectOnAccount(t: Transaction, accountId: string): number {
  if (t.kind === 'transfer') {
    if (t.fromAccountId === accountId) return -t.amount
    if (t.toAccountId === accountId) return t.amount
    return 0
  }
  if (t.accountId !== accountId) return 0
  if (INFLOW_KINDS.includes(t.kind)) return t.amount
  if (OUTFLOW_KINDS.includes(t.kind)) return -t.amount
  return 0
}

export function accountBalance(a: Account, txs: Transaction[]): number {
  return txs.reduce((s, t) => s + effectOnAccount(t, a.id), a.openingBalance)
}
export function accountBalances(accounts: Account[], txs: Transaction[]): Map<string, number> {
  return new Map(accounts.map((a) => [a.id, accountBalance(a, txs)]))
}

export const KIND_LABEL: Record<TxKind, string> = {
  income: 'درآمد',
  expense: 'هزینه',
  transfer: 'انتقال',
  sale_receipt: 'دریافت از فروش',
  purchase_payment: 'پرداخت بابت خرید',
  customer_payment: 'دریافت طلب',
  supplier_payment: 'پرداخت بدهی',
}
