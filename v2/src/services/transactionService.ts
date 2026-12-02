import type { PaymentMethod, Transaction } from '../types'
import { Check, ValidationError, isIsoDate, isPosInt, isTime } from '../lib/validation'
import { assertAccountsNonNegative, type Ctx } from './context'

export interface TxInput {
  kind: 'income' | 'expense'
  title: string
  amount: number
  date: string
  time: string
  accountId: string
  categoryId: string | null
  method: PaymentMethod
  note?: string
}
export interface TransferInput {
  amount: number
  date: string
  time: string
  fromAccountId: string
  toAccountId: string
  note?: string
}

const METHODS: PaymentMethod[] = ['cash', 'card', 'transfer', 'online', 'other']
const LOCKED: Transaction['kind'][] = ['sale_receipt', 'purchase_payment']

export function transactionService(ctx: Ctx) {
  const r = ctx.p.repos.transactions

  async function validateTx(i: TxInput) {
    const s = await ctx.load()
    const acc = s.accounts.find((a) => a.id === i.accountId)
    const cat = i.categoryId ? s.categories.find((c) => c.id === i.categoryId) : null
    new Check()
      .that(!!i.title?.trim(), 'title', 'عنوان را وارد کنید.')
      .that(isPosInt(i.amount), 'amount', 'مبلغ باید عددی صحیح و بزرگ‌تر از صفر باشد.')
      .that(isIsoDate(i.date), 'date', 'تاریخ نامعتبر است.')
      .that(isTime(i.time), 'time', 'ساعت نامعتبر است.')
      .that(!!acc && !acc.archived, 'accountId', 'حساب را انتخاب کنید.')
      .that(!i.categoryId || (!!cat && cat.kind === i.kind), 'categoryId', 'دسته‌بندی نامعتبر است.')
      .that(METHODS.includes(i.method), 'method', 'روش پرداخت نامعتبر است.')
      .done()
  }

  return {
    async create(i: TxInput): Promise<Transaction> {
      await validateTx(i)
      return ctx.p.batch(async () => {
        const t = await r.create({
          kind: i.kind, title: i.title.trim(), amount: i.amount, date: i.date, time: i.time, accountId: i.accountId,
          fromAccountId: null, toAccountId: null, categoryId: i.categoryId, method: i.method, note: i.note ?? '', partyId: null, invoiceId: null,
        })
        if (i.kind === 'expense') await assertAccountsNonNegative(ctx, [i.accountId])
        return t
      })
    },
    async update(id: string, i: TxInput): Promise<Transaction> {
      const old = await r.get(id)
      if (!old || old.kind !== i.kind) throw new ValidationError('تراکنش پیدا نشد.')
      await validateTx(i)
      return ctx.p.batch(async () => {
        const t = await r.update(id, {
          title: i.title.trim(), amount: i.amount, date: i.date, time: i.time, accountId: i.accountId, categoryId: i.categoryId, method: i.method, note: i.note ?? '',
        })
        await assertAccountsNonNegative(ctx, [old.accountId, i.accountId])
        return t
      })
    },
    async transfer(i: TransferInput): Promise<Transaction> {
      const s = await ctx.load()
      const from = s.accounts.find((a) => a.id === i.fromAccountId)
      const to = s.accounts.find((a) => a.id === i.toAccountId)
      new Check()
        .that(isPosInt(i.amount), 'amount', 'مبلغ باید عددی صحیح و بزرگ‌تر از صفر باشد.')
        .that(isIsoDate(i.date), 'date', 'تاریخ نامعتبر است.')
        .that(isTime(i.time), 'time', 'ساعت نامعتبر است.')
        .that(!!from && !from.archived, 'fromAccountId', 'حساب مبدأ را انتخاب کنید.')
        .that(!!to && !to.archived, 'toAccountId', 'حساب مقصد را انتخاب کنید.')
        .that(i.fromAccountId !== i.toAccountId, 'toAccountId', 'حساب مبدأ و مقصد نباید یکی باشند.')
        .done()
      return ctx.p.batch(async () => {
        const t = await r.create({
          kind: 'transfer', title: `انتقال از ${from?.name} به ${to?.name}`, amount: i.amount, date: i.date, time: i.time, accountId: null,
          fromAccountId: i.fromAccountId, toAccountId: i.toAccountId, categoryId: null, method: 'transfer', note: i.note ?? '', partyId: null, invoiceId: null,
        })
        await assertAccountsNonNegative(ctx, [i.fromAccountId])
        return t
      })
    },
    async remove(id: string): Promise<void> {
      const t = await r.get(id)
      if (!t) return
      if (LOCKED.includes(t.kind)) throw new ValidationError('این تراکنش بخشی از یک فاکتور است؛ فاکتور را ویرایش یا حذف کنید.')
      await ctx.p.batch(async () => {
        await r.remove(id)
        await assertAccountsNonNegative(ctx, [t.accountId, t.fromAccountId, t.toAccountId])
      })
    },
  }
}
