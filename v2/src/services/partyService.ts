import type { Party } from '../types'
import { Check } from '../lib/validation'
import type { Ctx } from './context'

export interface PartyInput {
  kind: 'customer' | 'supplier'
  name: string
  phone?: string
  address?: string
  note?: string
  openingBalance?: number
}

export function partyService(ctx: Ctx) {
  const r = ctx.p.repos.parties
  const check = (i: PartyInput, all: Party[], selfId?: string) =>
    new Check()
      .that(!!i.name?.trim(), 'name', 'نام را وارد کنید.')
      .that(!all.some((p) => p.id !== selfId && p.kind === i.kind && !p.archived && p.name === i.name.trim()), 'name', 'این نام قبلاً ثبت شده است.')
      .that(!i.phone?.trim() || /^[0-9+\-\s()]{5,20}$/.test(i.phone.trim()), 'phone', 'شماره تلفن نامعتبر است.')
      .that(i.openingBalance === undefined || (Number.isSafeInteger(i.openingBalance) && i.openingBalance >= 0), 'openingBalance', 'مانده اولیه نامعتبر است.')
      .done()
  return {
    async create(i: PartyInput): Promise<Party> {
      check(i, await r.list())
      return r.create({ kind: i.kind, name: i.name.trim(), phone: i.phone?.trim() ?? '', address: i.address ?? '', note: i.note ?? '', openingBalance: i.openingBalance ?? 0, archived: false })
    },
    async update(id: string, i: PartyInput): Promise<Party> {
      check(i, await r.list(), id)
      return r.update(id, { name: i.name.trim(), phone: i.phone?.trim() ?? '', address: i.address ?? '', note: i.note ?? '', openingBalance: i.openingBalance ?? 0 })
    },
    async remove(id: string): Promise<'deleted' | 'archived'> {
      const s = await ctx.load()
      const used = s.sales.some((x) => x.partyId === id) || s.purchases.some((x) => x.partyId === id) || s.transactions.some((t) => t.partyId === id)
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
