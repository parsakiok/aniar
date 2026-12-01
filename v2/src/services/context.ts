import type { DataProvider } from '../repositories/types'
import type { Snapshot } from '../types'
import { stockByProduct } from '../domain/inventory'
import { accountBalance } from '../domain/ledger'
import { ValidationError } from '../lib/validation'
import { formatMoney } from '../lib/money'

export interface Ctx {
  p: DataProvider
  load(): Promise<Snapshot>
}
export function makeCtx(p: DataProvider): Ctx {
  return { p, load: () => p.loadSnapshot() }
}

/** پس از تغییر، موجودی هیچ حسابی نباید منفی شود (مگر در تنظیمات مجاز شده باشد) */
export async function assertAccountsNonNegative(ctx: Ctx, accountIds: (string | null)[]): Promise<void> {
  const s = await ctx.load()
  if (s.settings.allowNegativeAccounts) return
  for (const id of new Set(accountIds.filter(Boolean) as string[])) {
    const a = s.accounts.find((x) => x.id === id)
    if (!a) continue
    const bal = accountBalance(a, s.transactions)
    if (bal < 0) throw new ValidationError({ accountId: `موجودی حساب «${a.name}» کافی نیست (${formatMoney(bal, s.settings.currency)}).` })
  }
}

/** پس از تغییر، موجودی هیچ کالایی نباید منفی شود (مگر در تنظیمات مجاز شده باشد) */
export async function assertStockNonNegative(ctx: Ctx, productIds: string[]): Promise<void> {
  const s = await ctx.load()
  if (s.settings.allowNegativeStock) return
  const stock = stockByProduct(s.movements)
  for (const id of new Set(productIds)) {
    const st = stock.get(id)
    if (st && st.qty < 0) {
      const name = s.products.find((p) => p.id === id)?.name ?? ''
      throw new ValidationError({ lines: `موجودی «${name}» کافی نیست.` })
    }
  }
}
