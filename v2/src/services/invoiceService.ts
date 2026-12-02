import type { InvoiceLine, PaymentMethod, Purchase, Sale, Transaction } from '../types'
import { Check, ValidationError, isIsoDate, isNonNegInt, isPosInt } from '../lib/validation'
import { calcInvoice, lineGross } from '../domain/invoice'
import { costOfOutflow, stockOf } from '../domain/inventory'
import { openInvoices, partyBalance } from '../domain/parties'
import { addDays } from '../lib/jalali'
import { newId } from '../lib/id'
import { assertAccountsNonNegative, assertStockNonNegative, type Ctx } from './context'

export interface LineIn {
  productId: string
  qty: number // پایه
  unitPrice: number
  discount: number
}
export interface InvoiceInput {
  partyId: string | null
  date: string
  lines: LineIn[]
  discount: number
  paid: number
  accountId: string | null
  method: PaymentMethod
  dueDate: string | null
  note?: string
}
export interface PaymentInput {
  invoiceId: string | null // null => پرداخت از مانده اولیه
  partyId: string
  amount: number
  accountId: string
  date: string
  time?: string
  method: PaymentMethod
  note?: string
}

type Kind = 'sale' | 'purchase'
const initId = (invoiceId: string) => `${invoiceId}:init`

export function invoiceService(ctx: Ctx) {
  const { repos } = ctx.p
  const txRepo = repos.transactions
  const movRepo = repos.movements

  async function nextSeq() {
    return (await movRepo.list()).reduce((m, x) => Math.max(m, x.seq), 0) + 1
  }

  async function validateCommon(kind: Kind, i: InvoiceInput, ignoreInvoiceId?: string) {
    const s = await ctx.load()
    const party = i.partyId ? s.parties.find((p) => p.id === i.partyId) : null
    const check = new Check()
      .that(isIsoDate(i.date), 'date', 'تاریخ نامعتبر است.')
      .that(i.lines.length > 0, 'lines', 'حداقل یک ردیف کالا اضافه کنید.')
      .that(!i.partyId || (!!party && party.kind === (kind === 'sale' ? 'customer' : 'supplier')), 'partyId', kind === 'sale' ? 'مشتری نامعتبر است.' : 'تأمین‌کننده نامعتبر است.')
      .that(isNonNegInt(i.discount), 'discount', 'تخفیف نامعتبر است.')
      .that(isNonNegInt(i.paid), 'paid', 'مبلغ پرداخت‌شده نامعتبر است.')
      .that(i.dueDate === null || isIsoDate(i.dueDate), 'dueDate', 'تاریخ سررسید نامعتبر است.')
    const lines: InvoiceLine[] = []
    i.lines.forEach((l, idx) => {
      const p = s.products.find((x) => x.id === l.productId)
      check
        .that(!!p, 'lines', `ردیف ${idx + 1}: کالا انتخاب نشده است.`)
        .that(Number.isSafeInteger(l.qty) && l.qty > 0, 'lines', `ردیف ${idx + 1}: مقدار باید بزرگ‌تر از صفر باشد.`)
        .that(isNonNegInt(l.unitPrice), 'lines', `ردیف ${idx + 1}: قیمت نامعتبر است.`)
        .that(isNonNegInt(l.discount), 'lines', `ردیف ${idx + 1}: تخفیف نامعتبر است.`)
      if (p && l.qty > 0 && isNonNegInt(l.unitPrice)) {
        const gross = lineGross(p, l)
        check.that(l.discount <= gross, 'lines', `ردیف ${idx + 1}: تخفیف از مبلغ ردیف بیشتر است.`)
        lines.push({ productId: l.productId, qty: l.qty, unitPrice: l.unitPrice, discount: l.discount, net: gross - l.discount })
      }
    })
    check.done()
    const taxRate = kind === 'sale' && s.settings.taxEnabled ? s.settings.taxRate : 0
    const t = calcInvoice(lines, i.discount, taxRate)
    new Check()
      .that(i.discount <= t.subtotal, 'discount', 'تخفیف فاکتور از جمع بیشتر است.')
      .that(i.paid <= t.total, 'paid', 'مبلغ پرداخت‌شده از مبلغ کل بیشتر است.')
      .that(i.paid === 0 || !!s.accounts.find((a) => a.id === i.accountId && !a.archived), 'accountId', 'حساب را انتخاب کنید.')
      .that(i.paid >= t.total || !!i.partyId, 'partyId', kind === 'sale' ? 'برای فروش نسیه مشتری را انتخاب کنید.' : 'برای خرید نسیه تأمین‌کننده را انتخاب کنید.')
      .done()
    void ignoreInvoiceId
    return { lines, totals: t, taxRate }
  }

  async function writeInitialPayment(kind: Kind, id: string, i: InvoiceInput, number: number) {
    if (i.paid <= 0) return
    await txRepo.create({
      id: initId(id), kind: kind === 'sale' ? 'sale_receipt' : 'purchase_payment',
      title: `${kind === 'sale' ? 'دریافت فروش' : 'پرداخت خرید'} شماره ${number}`, amount: i.paid, date: i.date, time: '12:00',
      accountId: i.accountId, fromAccountId: null, toAccountId: null, categoryId: null, method: i.method, note: '', partyId: i.partyId, invoiceId: id,
    })
  }

  async function removeEffects(id: string) {
    for (const m of (await movRepo.list()).filter((x) => x.refId === id)) await movRepo.remove(m.id)
    await txRepo.remove(initId(id))
  }

  async function createSale(i: InvoiceInput, existing?: Sale): Promise<Sale> {
    return ctx.p.batch(async () => {
      if (existing) await removeEffects(existing.id)
      const { lines, totals, taxRate } = await validateCommon('sale', i)
      const s = await ctx.load()
      const id = existing?.id ?? newId()
      const number = existing?.number ?? s.settings.nextSaleNumber
      let cogs = 0
      const outLines: InvoiceLine[] = []
      for (const l of lines) {
        const product = s.products.find((p) => p.id === l.productId)!
        const state = stockOf((await movRepo.list()).filter((m) => m.productId === l.productId))
        const cost = costOfOutflow(product, state, l.qty)
        cogs += cost
        outLines.push({ ...l, cost })
        await movRepo.create({ productId: l.productId, type: 'sale', qty: -l.qty, value: cost, date: i.date, refId: id, note: `فروش شماره ${number}`, seq: await nextSeq() })
      }
      await assertStockNonNegative(ctx, lines.map((l) => l.productId))
      const sale = {
        id, number, partyId: i.partyId, date: i.date, lines: outLines, discount: i.discount, total: totals.total, paid: i.paid, accountId: i.paid > 0 ? i.accountId : null,
        method: i.method, dueDate: i.paid >= totals.total ? null : i.dueDate, note: i.note ?? '', taxRate, tax: totals.tax, cogs,
      }
      const saved = existing ? await repos.sales.update(id, sale) : await repos.sales.create(sale)
      if (!existing) await repos.settings.save({ nextSaleNumber: number + 1 })
      await writeInitialPayment('sale', id, i, number)
      await assertAccountsNonNegative(ctx, [])
      return saved
    })
  }

  async function createPurchase(i: InvoiceInput, existing?: Purchase): Promise<Purchase> {
    return ctx.p.batch(async () => {
      if (existing) await removeEffects(existing.id)
      const { lines, totals } = await validateCommon('purchase', i)
      const s = await ctx.load()
      const id = existing?.id ?? newId()
      const number = existing?.number ?? s.settings.nextPurchaseNumber
      // تخفیف کل فاکتور به نسبت مبلغ ردیف‌ها روی بهای تمام‌شده توزیع می‌شود
      let remaining = i.discount
      const subtotal = totals.subtotal
      for (let k = 0; k < lines.length; k++) {
        const l = lines[k]!
        const share = k === lines.length - 1 ? remaining : subtotal === 0 ? 0 : Math.round((i.discount * l.net) / subtotal)
        remaining -= share
        await movRepo.create({ productId: l.productId, type: 'purchase', qty: l.qty, value: Math.max(0, l.net - share), date: i.date, refId: id, note: `خرید شماره ${number}`, seq: await nextSeq() })
      }
      const purchase = {
        id, number, partyId: i.partyId, date: i.date, lines, discount: i.discount, total: totals.total, paid: i.paid, accountId: i.paid > 0 ? i.accountId : null,
        method: i.method, dueDate: i.paid >= totals.total ? null : i.dueDate, note: i.note ?? '',
      }
      const saved = existing ? await repos.purchases.update(id, purchase) : await repos.purchases.create(purchase)
      if (!existing) await repos.settings.save({ nextPurchaseNumber: number + 1 })
      for (const l of lines) await repos.products.update(l.productId, { buyPrice: l.unitPrice })
      await writeInitialPayment('purchase', id, i, number)
      await assertAccountsNonNegative(ctx, [i.accountId])
      await assertStockNonNegative(ctx, lines.map((l) => l.productId))
      return saved
    })
  }

  async function remove(kind: Kind, id: string) {
    await ctx.p.batch(async () => {
      const txs = (await txRepo.list()).filter((t) => t.invoiceId === id && t.id !== initId(id))
      if (txs.length) throw new ValidationError('برای این فاکتور پرداخت جداگانه ثبت شده است. ابتدا آن پرداخت‌ها را حذف کنید.')
      const affected = (await movRepo.list()).filter((m) => m.refId === id).map((m) => m.productId)
      await removeEffects(id)
      await (kind === 'sale' ? repos.sales : repos.purchases).remove(id)
      await assertAccountsNonNegative(ctx, (await repos.accounts.list()).map((a) => a.id))
      await assertStockNonNegative(ctx, affected)
    })
  }

  async function pay(kind: Kind, i: PaymentInput): Promise<Transaction> {
    const s = await ctx.load()
    const party = s.parties.find((p) => p.id === i.partyId)
    const label = kind === 'sale' ? 'مشتری' : 'تأمین‌کننده'
    new Check()
      .that(!!party && party.kind === (kind === 'sale' ? 'customer' : 'supplier'), 'partyId', `${label} نامعتبر است.`)
      .that(isPosInt(i.amount), 'amount', 'مبلغ باید عددی صحیح و بزرگ‌تر از صفر باشد.')
      .that(isIsoDate(i.date), 'date', 'تاریخ نامعتبر است.')
      .that(!!s.accounts.find((a) => a.id === i.accountId && !a.archived), 'accountId', 'حساب را انتخاب کنید.')
      .done()
    const payKinds = kind === 'sale' ? ['sale_receipt', 'customer_payment'] : ['purchase_payment', 'supplier_payment']
    let limit: number
    if (i.invoiceId) {
      const inv = openInvoices(kind, kind === 'sale' ? s.sales : s.purchases, s.transactions).find((x) => x.id === i.invoiceId)
      if (!inv) throw new ValidationError({ invoiceId: 'این فاکتور مانده‌ای ندارد.' })
      limit = inv.remaining
    } else {
      const paidOpening = s.transactions.filter((t) => t.partyId === i.partyId && !t.invoiceId && payKinds.includes(t.kind)).reduce((a, t) => a + t.amount, 0)
      limit = (party?.openingBalance ?? 0) - paidOpening
    }
    if (i.amount > limit) throw new ValidationError({ amount: `مبلغ از مانده (${limit.toLocaleString('fa-IR')}) بیشتر است.` })
    return ctx.p.batch(async () => {
      const t = await txRepo.create({
        kind: kind === 'sale' ? 'customer_payment' : 'supplier_payment', title: `${kind === 'sale' ? 'دریافت از' : 'پرداخت به'} ${party?.name}`, amount: i.amount,
        date: i.date, time: i.time ?? '12:00', accountId: i.accountId, fromAccountId: null, toAccountId: null, categoryId: null, method: i.method,
        note: i.note ?? '', partyId: i.partyId, invoiceId: i.invoiceId,
      })
      if (kind === 'purchase') await assertAccountsNonNegative(ctx, [i.accountId])
      return t
    })
  }

  async function removePayment(id: string) {
    const t = await txRepo.get(id)
    if (!t || !['customer_payment', 'supplier_payment'].includes(t.kind)) throw new ValidationError('پرداخت پیدا نشد.')
    await ctx.p.batch(async () => {
      await txRepo.remove(id)
      await assertAccountsNonNegative(ctx, [t.accountId])
    })
  }

  return {
    createSale: (i: InvoiceInput) => createSale(i),
    updateSale: async (id: string, i: InvoiceInput) => {
      const old = await repos.sales.get(id)
      if (!old) throw new ValidationError('فروش پیدا نشد.')
      return createSale(i, old)
    },
    removeSale: (id: string) => remove('sale', id),
    createPurchase: (i: InvoiceInput) => createPurchase(i),
    updatePurchase: async (id: string, i: InvoiceInput) => {
      const old = await repos.purchases.get(id)
      if (!old) throw new ValidationError('خرید پیدا نشد.')
      return createPurchase(i, old)
    },
    removePurchase: (id: string) => remove('purchase', id),
    receive: (i: PaymentInput) => pay('sale', i),
    payOut: (i: PaymentInput) => pay('purchase', i),
    removePayment,
    defaultDueDate: (date: string) => addDays(date, 30),
    partyBalance: async (partyId: string) => {
      const s = await ctx.load()
      const p = s.parties.find((x) => x.id === partyId)
      return p ? partyBalance(p, s.sales, s.purchases, s.transactions) : null
    },
  }
}
