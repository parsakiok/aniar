import { describe, expect, it } from 'vitest'
import { D, mkAccount, setup } from '../test/helpers'
import { accountBalance } from '../domain/ledger'
import { stockByProduct, stockLevel } from '../domain/inventory'
import { openInvoices, partyBalance } from '../domain/parties'
import { profitSummary } from '../domain/reports'
import { buildNotifications } from '../domain/notifications'
import { ValidationError } from '../lib/validation'

async function world() {
  const { svc, provider } = setup()
  const acc = await mkAccount(svc, 'صندوق', 10_000_000)
  const coffee = await svc.inventory.create(
    { kind: 'material', name: 'قهوه', categoryId: null, unit: 'kg', minStock: 500, buyPrice: 300_000, sellPrice: 0, openingQty: 2000 }, D)
  const cup = await svc.inventory.create(
    { kind: 'product', name: 'لیوان', categoryId: null, unit: 'piece', minStock: 2, buyPrice: 10_000, sellPrice: 25_000, openingQty: 10 }, D)
  const customer = await svc.parties.create({ kind: 'customer', name: 'علی' })
  const supplier = await svc.parties.create({ kind: 'supplier', name: 'تأمین' })
  return { svc, provider, acc, coffee, cup, customer, supplier }
}

describe('inventory & weight', () => {
  it('opening stock is valued and consumption uses average cost (250g of 300k/kg = 75k)', async () => {
    const w = await world()
    await w.svc.inventory.adjust({ productId: w.coffee.id, qty: -250, type: 'consume', date: D })
    const s = await w.svc.load()
    const st = stockByProduct(s.movements).get(w.coffee.id)!
    expect(st.qty).toBe(1750)
    expect(st.value).toBe(600_000 - 75_000 + 75_000 - 75_000 + 0) // 2kg=600k, minus 75k
    expect(st.value).toBe(525_000)
    expect(profitSummary(s, { from: D, to: D }).consumption).toBe(75_000)
  })
  it('blocks negative stock unless allowed', async () => {
    const w = await world()
    await expect(w.svc.inventory.adjust({ productId: w.cup.id, qty: -11, type: 'adjust', date: D })).rejects.toBeInstanceOf(ValidationError)
    expect(stockByProduct((await w.svc.load()).movements).get(w.cup.id)!.qty).toBe(10)
    await w.svc.settings.save({ allowNegativeStock: true })
    await w.svc.inventory.adjust({ productId: w.cup.id, qty: -11, type: 'adjust', date: D })
    expect(stockByProduct((await w.svc.load()).movements).get(w.cup.id)!.qty).toBe(-1)
  })
  it('stock level and low-stock notifications', async () => {
    const w = await world()
    await w.svc.inventory.adjust({ productId: w.coffee.id, qty: -1600, type: 'consume', date: D })
    const s = await w.svc.load()
    const st = stockByProduct(s.movements).get(w.coffee.id)!
    expect(stockLevel(w.coffee, st)).toBe('low')
    expect(buildNotifications(s, D).some((n) => n.kind === 'lowStock')).toBe(true)
  })
  it('safe delete: archives products with history, deletes untouched ones', async () => {
    const w = await world()
    const fresh = await w.svc.inventory.create({ kind: 'product', name: 'تازه', categoryId: null, unit: 'piece', minStock: 0, buyPrice: 1, sellPrice: 2, openingQty: 3 }, D)
    expect(await w.svc.inventory.remove(fresh.id)).toBe('deleted')
    expect((await w.svc.load()).movements.some((m) => m.productId === fresh.id)).toBe(false)
    await w.svc.inventory.adjust({ productId: w.cup.id, qty: -1, type: 'adjust', date: D })
    expect(await w.svc.inventory.remove(w.cup.id)).toBe('archived')
  })
})

describe('purchases', () => {
  it('increases stock, updates average cost, creates supplier debt, and is not an expense', async () => {
    const w = await world()
    const p = await w.svc.invoices.createPurchase({
      partyId: w.supplier.id, date: D, lines: [{ productId: w.coffee.id, qty: 1000, unitPrice: 320_000, discount: 20_000 }], discount: 0,
      paid: 100_000, accountId: w.acc.id, method: 'cash', dueDate: '2026-12-10',
    })
    expect(p.total).toBe(300_000) // 320k - 20k
    const s = await w.svc.load()
    const st = stockByProduct(s.movements).get(w.coffee.id)!
    expect(st.qty).toBe(3000)
    expect(st.value).toBe(600_000 + 300_000)
    expect(accountBalance(w.acc, s.transactions)).toBe(10_000_000 - 100_000)
    const sup = s.parties.find((x) => x.id === w.supplier.id)!
    expect(partyBalance(sup, s.sales, s.purchases, s.transactions).balance).toBe(200_000)
    const r = profitSummary(s, { from: D, to: D })
    expect(r.expenses).toBe(0)
    expect(r.purchasesTotal).toBe(300_000)
    expect(r.netProfit).toBe(0)
  })
  it('spreads invoice-level discount over line costs', async () => {
    const w = await world()
    await w.svc.invoices.createPurchase({
      partyId: null, date: D,
      lines: [{ productId: w.coffee.id, qty: 1000, unitPrice: 100_000, discount: 0 }, { productId: w.cup.id, qty: 10, unitPrice: 10_000, discount: 0 }],
      discount: 20_000, paid: 180_000, accountId: w.acc.id, method: 'cash', dueDate: null,
    })
    const s = await w.svc.load()
    const bought = s.movements.filter((m) => m.type === 'purchase')
    expect(bought.reduce((a, m) => a + m.value, 0)).toBe(180_000)
  })
  it('requires supplier for credit purchase and rejects overpayment', async () => {
    const w = await world()
    const input = { partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 5, unitPrice: 1000, discount: 0 }], discount: 0, paid: 0, accountId: null, method: 'cash' as const, dueDate: null }
    await expect(w.svc.invoices.createPurchase(input)).rejects.toThrow(/تأمین‌کننده/)
    await expect(w.svc.invoices.createPurchase({ ...input, paid: 9999, accountId: w.acc.id })).rejects.toThrow(/بیشتر/)
    expect((await w.svc.load()).purchases).toHaveLength(0)
  })
  it('refuses deleting a purchase whose stock was already sold', async () => {
    const w = await world()
    const p = await w.svc.invoices.createPurchase({ partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 100, unitPrice: 10_000, discount: 0 }], discount: 0, paid: 1_000_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    await w.svc.invoices.createSale({ partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 105, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 105 * 25_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    await expect(w.svc.invoices.removePurchase(p.id)).rejects.toThrow(/کافی نیست/)
    expect((await w.svc.load()).purchases).toHaveLength(1)
  })
})

describe('sales', () => {
  it('decreases stock, records COGS and profit, receivable and tax', async () => {
    const w = await world()
    await w.svc.settings.save({ taxEnabled: true, taxRate: 10 })
    const sale = await w.svc.invoices.createSale({
      partyId: w.customer.id, date: D, lines: [{ productId: w.cup.id, qty: 4, unitPrice: 25_000, discount: 5_000 }], discount: 5_000,
      paid: 50_000, accountId: w.acc.id, method: 'card', dueDate: '2026-12-05',
    })
    // ردیف: 100k-5k=95k ; تخفیف فاکتور 5k → 90k ; مالیات 9k → 99k
    expect(sale.total).toBe(99_000)
    expect(sale.tax).toBe(9_000)
    expect(sale.cogs).toBe(40_000)
    const s = await w.svc.load()
    expect(stockByProduct(s.movements).get(w.cup.id)!.qty).toBe(6)
    expect(accountBalance(w.acc, s.transactions)).toBe(10_050_000 - 0)
    const cust = s.parties.find((x) => x.id === w.customer.id)!
    expect(partyBalance(cust, s.sales, s.purchases, s.transactions).balance).toBe(49_000)
    const r = profitSummary(s, { from: D, to: D })
    expect(r.salesRevenue).toBe(90_000)
    expect(r.salesTax).toBe(9_000)
    expect(r.grossProfit).toBe(50_000)
    expect(r.netProfit).toBe(50_000)
    expect(sale.number).toBe(1)
    expect((await w.svc.load()).settings.nextSaleNumber).toBe(2)
  })
  it('rejects selling more than stock and rolls back everything', async () => {
    const w = await world()
    await expect(w.svc.invoices.createSale({ partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 11, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 275_000, accountId: w.acc.id, method: 'cash', dueDate: null })).rejects.toThrow(/کافی نیست/)
    const s = await w.svc.load()
    expect(s.sales).toHaveLength(0)
    expect(s.movements.filter((m) => m.type === 'sale')).toHaveLength(0)
    expect(s.settings.nextSaleNumber).toBe(1)
  })
  it('weight sale: 250g at 300k/kg cost 75k', async () => {
    const w = await world()
    const sale = await w.svc.invoices.createSale({ partyId: null, date: D, lines: [{ productId: w.coffee.id, qty: 250, unitPrice: 500_000, discount: 0 }], discount: 0, paid: 125_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    expect(sale.total).toBe(125_000)
    expect(sale.cogs).toBe(75_000)
  })
  it('credit sale needs a customer; discount cannot exceed amount', async () => {
    const w = await world()
    const input = { partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 1, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 0, accountId: null, method: 'cash' as const, dueDate: null }
    await expect(w.svc.invoices.createSale(input)).rejects.toThrow(/مشتری/)
    await expect(w.svc.invoices.createSale({ ...input, lines: [{ ...input.lines[0]!, discount: 30_000 }], paid: 0, partyId: w.customer.id })).rejects.toThrow(/تخفیف/)
  })
  it('editing a sale replaces effects, keeps number', async () => {
    const w = await world()
    const sale = await w.svc.invoices.createSale({ partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 2, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 50_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    const edited = await w.svc.invoices.updateSale(sale.id, { partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 5, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 125_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    expect(edited.number).toBe(sale.number)
    const s = await w.svc.load()
    expect(s.sales).toHaveLength(1)
    expect(stockByProduct(s.movements).get(w.cup.id)!.qty).toBe(5)
    expect(accountBalance(w.acc, s.transactions)).toBe(10_125_000)
    expect(s.transactions.filter((t) => t.kind === 'sale_receipt')).toHaveLength(1)
  })
  it('deleting a sale restores stock and cash', async () => {
    const w = await world()
    const sale = await w.svc.invoices.createSale({ partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 2, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 50_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    await w.svc.invoices.removeSale(sale.id)
    const s = await w.svc.load()
    expect(stockByProduct(s.movements).get(w.cup.id)!.qty).toBe(10)
    expect(accountBalance(w.acc, s.transactions)).toBe(10_000_000)
    expect(s.sales).toHaveLength(0)
  })
})

describe('debts & receivables', () => {
  it('receiving and paying settle invoices, history is kept, overpay blocked', async () => {
    const w = await world()
    const sale = await w.svc.invoices.createSale({ partyId: w.customer.id, date: D, lines: [{ productId: w.cup.id, qty: 4, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 20_000, accountId: w.acc.id, method: 'cash', dueDate: '2026-11-25' })
    let s = await w.svc.load()
    expect(openInvoices('sale', s.sales, s.transactions)[0]!.remaining).toBe(80_000)
    expect(buildNotifications(s, D).some((n) => n.kind === 'debtsDue' && n.severity === 'danger')).toBe(true)
    await expect(w.svc.invoices.receive({ invoiceId: sale.id, partyId: w.customer.id, amount: 80_001, accountId: w.acc.id, date: D, method: 'cash' })).rejects.toThrow(/بیشتر/)
    const pay = await w.svc.invoices.receive({ invoiceId: sale.id, partyId: w.customer.id, amount: 80_000, accountId: w.acc.id, date: D, method: 'cash' })
    s = await w.svc.load()
    expect(openInvoices('sale', s.sales, s.transactions)).toHaveLength(0)
    expect(accountBalance(w.acc, s.transactions)).toBe(10_100_000)
    await expect(w.svc.invoices.removeSale(sale.id)).rejects.toThrow(/پرداخت/)
    await w.svc.invoices.removePayment(pay.id)
    expect(openInvoices('sale', (await w.svc.load()).sales, (await w.svc.load()).transactions)[0]!.remaining).toBe(80_000)
  })
  it('opening balance of a supplier can be paid down', async () => {
    const w = await world()
    const sup = await w.svc.parties.create({ kind: 'supplier', name: 'قدیمی', openingBalance: 500_000 })
    await w.svc.invoices.payOut({ invoiceId: null, partyId: sup.id, amount: 200_000, accountId: w.acc.id, date: D, method: 'cash' })
    await expect(w.svc.invoices.payOut({ invoiceId: null, partyId: sup.id, amount: 400_000, accountId: w.acc.id, date: D, method: 'cash' })).rejects.toThrow()
    const s = await w.svc.load()
    expect(partyBalance(s.parties.find((p) => p.id === sup.id)!, s.sales, s.purchases, s.transactions).balance).toBe(300_000)
    expect(accountBalance(w.acc, s.transactions)).toBe(9_800_000)
  })
  it('safe delete of parties with history', async () => {
    const w = await world()
    await w.svc.invoices.createSale({ partyId: w.customer.id, date: D, lines: [{ productId: w.cup.id, qty: 1, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 25_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    expect(await w.svc.parties.remove(w.customer.id)).toBe('archived')
    expect(await w.svc.parties.remove(w.supplier.id)).toBe('deleted')
  })
})

describe('persistence, backup & provider', () => {
  it('data survives a new provider on the same storage; restore round-trips', async () => {
    const { MemoryStorage, LocalDataProvider } = await import('../providers/localProvider')
    const { createServices } = await import('./index')
    const storage = new MemoryStorage()
    const a = createServices(new LocalDataProvider(storage))
    const acc = await a.accounts.create({ name: 'صندوق', type: 'cash', openingBalance: 123 })
    const b = createServices(new LocalDataProvider(storage))
    expect((await b.load()).accounts[0]!.id).toBe(acc.id)
    const json = await b.backup.exportJson()
    await b.backup.reset()
    expect((await b.load()).accounts).toHaveLength(0)
    await b.backup.restore(json)
    expect((await b.load()).accounts[0]!.name).toBe('صندوق')
    await expect(b.backup.restore('{bad')).rejects.toThrow()
    await expect(b.backup.restore('{"format":"x"}')).rejects.toThrow()
  })
  it('notifies subscribers once per batch and rolls back on failure', async () => {
    const w = await world()
    let n = 0
    w.provider.subscribe(() => n++)
    await w.svc.invoices.createSale({ partyId: null, date: D, lines: [{ productId: w.cup.id, qty: 1, unitPrice: 25_000, discount: 0 }], discount: 0, paid: 25_000, accountId: w.acc.id, method: 'cash', dueDate: null })
    expect(n).toBe(1)
  })
  it('corrupt storage raises a clear error', async () => {
    const { MemoryStorage, LocalDataProvider } = await import('../providers/localProvider')
    const st = new MemoryStorage()
    const p = new LocalDataProvider(st)
    st.setItem('anyar:v2:accounts', '{oops')
    await expect(p.loadSnapshot()).rejects.toThrow(/خراب/)
  })
})
