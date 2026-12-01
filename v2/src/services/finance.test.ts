import { describe, expect, it } from 'vitest'
import { D, mkAccount, setup } from '../test/helpers'
import { accountBalance } from '../domain/ledger'
import { profitSummary } from '../domain/reports'
import { ValidationError } from '../lib/validation'

const base = { time: '10:00', method: 'cash' as const, categoryId: null }

describe('income / expense / transfer', () => {
  it('computes account balance from opening + flows', async () => {
    const { svc } = setup()
    const a = await mkAccount(svc, 'صندوق', 1_000_000)
    await svc.transactions.create({ ...base, kind: 'income', title: 'فروش', amount: 500_000, date: D, accountId: a.id })
    await svc.transactions.create({ ...base, kind: 'expense', title: 'اجاره', amount: 200_000, date: D, accountId: a.id })
    const s = await svc.load()
    expect(accountBalance(a, s.transactions)).toBe(1_300_000)
  })

  it('transfers are neither income nor expense', async () => {
    const { svc } = setup()
    const a = await mkAccount(svc, 'صندوق', 1_000_000)
    const b = await mkAccount(svc, 'بانک', 0)
    await svc.transactions.transfer({ amount: 400_000, date: D, time: '10:00', fromAccountId: a.id, toAccountId: b.id })
    const s = await svc.load()
    expect(accountBalance(a, s.transactions)).toBe(600_000)
    expect(accountBalance(b, s.transactions)).toBe(400_000)
    const r = profitSummary(s, { from: D, to: D })
    expect(r.totalIncome).toBe(0)
    expect(r.totalExpense).toBe(0)
    expect(r.netProfit).toBe(0)
    expect(r.txCount).toBe(1)
  })

  it('blocks overdraft and same-account transfer', async () => {
    const { svc } = setup()
    const a = await mkAccount(svc, 'صندوق', 100)
    await expect(svc.transactions.create({ ...base, kind: 'expense', title: 'x', amount: 101, date: D, accountId: a.id })).rejects.toBeInstanceOf(ValidationError)
    await expect(svc.transactions.transfer({ amount: 10, date: D, time: '10:00', fromAccountId: a.id, toAccountId: a.id })).rejects.toBeInstanceOf(ValidationError)
    expect((await svc.load()).transactions).toHaveLength(0) // rollback
  })

  it('validates form input', async () => {
    const { svc } = setup()
    const a = await mkAccount(svc)
    const bad = { ...base, kind: 'income' as const, title: ' ', amount: 0, date: '2026-13-40', accountId: a.id }
    const err = await svc.transactions.create(bad).catch((e) => e)
    expect(err).toBeInstanceOf(ValidationError)
    expect(Object.keys(err.errors).sort()).toEqual(['amount', 'date', 'title'])
    await expect(svc.transactions.create({ ...bad, title: 'x', amount: 10.5, date: D })).rejects.toThrow()
  })

  it('edit and delete keep balances consistent', async () => {
    const { svc } = setup()
    const a = await mkAccount(svc, 'صندوق', 0)
    const t = await svc.transactions.create({ ...base, kind: 'income', title: 'x', amount: 1000, date: D, accountId: a.id })
    await svc.transactions.update(t.id, { ...base, kind: 'income', title: 'x', amount: 2500, date: D, accountId: a.id })
    expect(accountBalance(a, (await svc.load()).transactions)).toBe(2500)
    await svc.transactions.remove(t.id)
    expect(accountBalance(a, (await svc.load()).transactions)).toBe(0)
  })

  it('safe delete archives used accounts', async () => {
    const { svc } = setup()
    const a = await mkAccount(svc)
    expect(await svc.accounts.remove(a.id)).toBe('deleted')
    const b = await mkAccount(svc, 'دوم')
    await svc.transactions.create({ ...base, kind: 'income', title: 'x', amount: 1, date: D, accountId: b.id })
    expect(await svc.accounts.remove(b.id)).toBe('archived')
  })
})

describe('categories', () => {
  it('rejects duplicates, bad color, and deleting used categories', async () => {
    const { svc } = setup()
    const a = await mkAccount(svc)
    const c = await svc.categories.create({ kind: 'expense', name: 'جدید', color: '#112233' })
    await expect(svc.categories.create({ kind: 'expense', name: 'جدید', color: '#112233' })).rejects.toThrow()
    await expect(svc.categories.create({ kind: 'expense', name: 'x', color: 'red' })).rejects.toThrow()
    await svc.transactions.create({ ...base, kind: 'expense', title: 'x', amount: 5, date: D, accountId: a.id, categoryId: c.id })
    await expect(svc.categories.remove(c.id)).rejects.toThrow(/استفاده شده/)
  })
})
