import type { Account, AccountType } from '../types'
import { Check } from '../lib/validation'
import type { Ctx } from './context'

export interface AccountInput {
  name: string
  type: AccountType
  openingBalance: number
  note?: string
}

function validate(i: AccountInput, existing: Account[], selfId?: string) {
  const name = i.name?.trim()
  new Check()
    .that(!!name, 'name', 'نام حساب را وارد کنید.')
    .that(!existing.some((a) => a.id !== selfId && !a.archived && a.name === name), 'name', 'حسابی با این نام وجود دارد.')
    .that(['cash', 'bank', 'card', 'wallet', 'business', 'personal'].includes(i.type), 'type', 'نوع حساب نامعتبر است.')
    .that(Number.isSafeInteger(i.openingBalance), 'openingBalance', 'موجودی اولیه باید عدد صحیح باشد.')
    .done()
}

export function accountService(ctx: Ctx) {
  const r = ctx.p.repos.accounts
  return {
    async create(i: AccountInput): Promise<Account> {
      validate(i, await r.list())
      return r.create({ name: i.name.trim(), type: i.type, openingBalance: i.openingBalance, note: i.note ?? '', archived: false })
    },
    async update(id: string, i: AccountInput): Promise<Account> {
      validate(i, await r.list(), id)
      return r.update(id, { name: i.name.trim(), type: i.type, openingBalance: i.openingBalance, note: i.note ?? '' })
    },
    /** حذف امن: اگر حساب تراکنش دارد بایگانی می‌شود، وگرنه حذف می‌شود */
    async remove(id: string): Promise<'deleted' | 'archived'> {
      const s = await ctx.load()
      const used = s.transactions.some((t) => t.accountId === id || t.fromAccountId === id || t.toAccountId === id) || s.sales.some((x) => x.accountId === id) || s.purchases.some((x) => x.accountId === id)
      if (used) {
        await r.update(id, { archived: true })
        return 'archived'
      }
      await r.remove(id)
      return 'deleted'
    },
    async restore(id: string) {
      await r.update(id, { archived: false })
    },
  }
}
