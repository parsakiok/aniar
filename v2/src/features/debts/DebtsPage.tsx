import { useMemo, useState } from 'react'
import { HandCoins, Trash2 } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Empty, Badge, StatCard, Tabs } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { DateField, MoneyField, SelectField, TextField } from '../../components/ui/Form'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { openInvoices, partyBalance, type OpenInvoice } from '../../domain/parties'
import { daysBetween, formatJalali, todayIso } from '../../lib/jalali'
import { toPersianDigits } from '../../lib/digits'
import { METHOD_LABEL, useFormErrors } from '../finance/forms'
import type { PaymentMethod, Party } from '../../types'

export default function DebtsPage() {
  const { snap, money } = useData()
  const [tab, setTab] = useState<'sale' | 'purchase'>('sale')
  const [q, setQ] = useState('')
  const [pay, setPay] = useState<{ party: Party; inv: OpenInvoice | null } | null>(null)
  const [hist, setHist] = useState<Party | null>(null)
  const isSale = tab === 'sale'
  const today = todayIso()
  const open = useMemo(() => openInvoices(tab, isSale ? snap.sales : snap.purchases, snap.transactions), [tab, isSale, snap])
  const parties = useMemo(() => snap.parties.filter((p) => p.kind === (isSale ? 'customer' : 'supplier') && (!q.trim() || p.name.includes(q.trim())))
    .map((p) => ({ p, b: partyBalance(p, snap.sales, snap.purchases, snap.transactions), inv: open.filter((i) => i.partyId === p.id) })).filter((r) => r.b.balance > 0), [snap, isSale, q, open])
  const total = parties.reduce((s, r) => s + r.b.balance, 0)
  const overdue = open.filter((i) => i.dueDate && i.dueDate < today).reduce((s, i) => s + i.remaining, 0)
  return (
    <>
      <PageHeader title="بدهی و طلب" subtitle="مانده حساب‌ها از فاکتورها و پرداخت‌های واقعی محاسبه می‌شود" />
      <div className="row" style={{ marginBottom: 14 }}><Tabs value={tab} onChange={setTab} items={[{ key: 'sale', label: 'طلب از مشتریان' }, { key: 'purchase', label: 'بدهی به تأمین‌کنندگان' }]} /></div>
      <div className="grid stats" style={{ marginBottom: 14 }}>
        <StatCard icon={HandCoins} label={isSale ? 'جمع طلب‌ها' : 'جمع بدهی‌ها'} value={money(total)} tone={total > 0 ? (isSale ? 'warn' : 'neg') : undefined} />
        <StatCard label="سررسید گذشته" value={money(overdue)} tone={overdue > 0 ? 'neg' : undefined} />
      </div>
      <div className="toolbar"><TextField className="search" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام…" /></div>
      {parties.length === 0 ? <div className="card"><Empty icon={HandCoins} title={isSale ? 'طلبی وجود ندارد' : 'بدهی‌ای وجود ندارد'} text="فروش یا خرید نسیه که ثبت کنید، مانده‌ها اینجا نمایش داده می‌شوند." /></div> : (
        <div className="stack">
          {parties.map(({ p, b, inv }) => {
            const openingLeft = b.balance - inv.reduce((s, i) => s + i.remaining, 0)
            return (
              <div className="card stack" key={p.id} style={{ gap: 10 }}>
                <div className="row">
                  <strong>{p.name}</strong>{p.phone && <span className="muted num ltr">{toPersianDigits(p.phone)}</span>}
                  <div className="spacer" />
                  <strong className={`num ${isSale ? 'warn' : 'neg'}`}>{money(b.balance)}</strong>
                  <Button size="sm" variant="ghost" onClick={() => setHist(p)}>تاریخچه پرداخت</Button>
                  <Button size="sm" variant="primary" onClick={() => setPay({ party: p, inv: inv[0] ?? null })}>{isSale ? 'ثبت دریافت' : 'ثبت پرداخت'}</Button>
                </div>
                <div className="list">
                  {inv.map((i) => {
                    const late = i.dueDate ? daysBetween(i.dueDate, today) : 0
                    return (
                      <div className="list-item" key={i.id}>
                        <span className="num">فاکتور {toPersianDigits(i.number)}</span><span className="muted num">{formatJalali(i.date)}</span>
                        {i.dueDate && <Badge tone={late > 0 ? 'danger' : late === 0 ? 'warning' : undefined}>{late > 0 ? `${toPersianDigits(late)} روز دیرکرد` : `سررسید ${formatJalali(i.dueDate)}`}</Badge>}
                        <div className="spacer" /><span className="muted num">از {money(i.total, false)}</span><strong className="num">{money(i.remaining)}</strong>
                        <Button size="sm" onClick={() => setPay({ party: p, inv: i })}>{isSale ? 'دریافت' : 'پرداخت'}</Button>
                      </div>)
                  })}
                  {openingLeft > 0 && <div className="list-item"><span>مانده اولیه (قبل از انیار)</span><div className="spacer" /><strong className="num">{money(openingLeft)}</strong><Button size="sm" onClick={() => setPay({ party: p, inv: null })}>{isSale ? 'دریافت' : 'پرداخت'}</Button></div>}
                </div>
              </div>)
          })}
        </div>
      )}
      {pay && <PayForm kind={tab} party={pay.party} inv={pay.inv} open={open.filter((i) => i.partyId === pay.party.id)} onClose={() => setPay(null)} />}
      {hist && <PayHistory kind={tab} party={hist} onClose={() => setHist(null)} />}
    </>
  )
}

function PayForm({ kind, party, inv, open, onClose }: { kind: 'sale' | 'purchase'; party: Party; inv: OpenInvoice | null; open: OpenInvoice[]; onClose: () => void }) {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const isSale = kind === 'sale'
  const accounts = snap.accounts.filter((a) => !a.archived)
  const [invId, setInvId] = useState(inv?.id ?? '')
  const cur = open.find((i) => i.id === invId)
  const bal = partyBalance(party, snap.sales, snap.purchases, snap.transactions)
  const limit = cur ? cur.remaining : bal.balance - open.reduce((s, i) => s + i.remaining, 0)
  const [amount, setAmount] = useState<number | null>(inv?.remaining ?? null)
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')
  const [date, setDate] = useState<string | null>(todayIso())
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [note, setNote] = useState('')
  async function submit() {
    try {
      const input = { invoiceId: invId || null, partyId: party.id, amount: amount ?? 0, accountId, date: date ?? '', method, note }
      await (isSale ? svc.invoices.receive(input) : svc.invoices.payOut(input))
      toast.success(isSale ? 'دریافت ثبت شد.' : 'پرداخت ثبت شد.')
      onClose()
    } catch (e) { handle(e) }
  }
  return (
    <Modal title={`${isSale ? 'دریافت از' : 'پرداخت به'} ${party.name}`} onClose={onClose} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={submit} disabled={accounts.length === 0}>ثبت</Button></>}>
      {accounts.length === 0 ? <div className="alert warn">ابتدا یک حساب بسازید.</div> : (
        <div className="form-grid">
          <SelectField className="full" label="مربوط به" value={invId} onChange={(e) => { setInvId(e.target.value); const c = open.find((i) => i.id === e.target.value); setAmount(c ? c.remaining : null) }} error={errors.invoiceId}>
            {open.map((i) => <option key={i.id} value={i.id}>فاکتور {toPersianDigits(i.number)} — مانده {money(i.remaining)}</option>)}
            {limit > 0 && <option value="">مانده اولیه — {money(limit)}</option>}
          </SelectField>
          <MoneyField label="مبلغ" required value={amount} onChange={setAmount} currency={snap.settings.currency} error={errors.amount} help={`حداکثر: ${money(limit)}`} />
          <SelectField label="حساب" value={accountId} onChange={(e) => setAccountId(e.target.value)} error={errors.accountId}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</SelectField>
          <DateField label="تاریخ" required value={date} onChange={setDate} error={errors.date} />
          <SelectField label="روش" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>{(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}</SelectField>
          <TextField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      )}
    </Modal>
  )
}

function PayHistory({ kind, party, onClose }: { kind: 'sale' | 'purchase'; party: Party; onClose: () => void }) {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const [del, setDel] = useState<string | null>(null)
  const kinds = kind === 'sale' ? ['sale_receipt', 'customer_payment'] : ['purchase_payment', 'supplier_payment']
  const rows = snap.transactions.filter((t) => t.partyId === party.id && kinds.includes(t.kind)).sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1))
  const numOf = (id: string | null) => (kind === 'sale' ? snap.sales : snap.purchases).find((i) => i.id === id)?.number
  return (
    <Modal size="wide" title={`تاریخچه پرداخت‌های ${party.name}`} onClose={onClose}>
      {rows.length === 0 ? <Empty icon={HandCoins} title="پرداختی ثبت نشده" /> : (
        <div className="table-wrap"><table className="table"><thead><tr><th>تاریخ</th><th>مربوط به</th><th>روش</th><th className="end">مبلغ</th><th /></tr></thead>
          <tbody>{rows.map((t) => (
            <tr key={t.id}><td data-label="تاریخ" className="num">{formatJalali(t.date)}</td><td data-label="مربوط به">{t.invoiceId ? `فاکتور ${toPersianDigits(numOf(t.invoiceId) ?? '')}` : 'مانده اولیه'}</td><td data-label="روش">{METHOD_LABEL[t.method]}</td><td data-label="مبلغ" className="end num">{money(t.amount)}</td>
              <td className="end">{t.kind.endsWith('_payment') && t.kind !== 'purchase_payment' ? <Button size="sm" variant="ghost" icon aria-label="حذف پرداخت" onClick={() => setDel(t.id)}><Trash2 size={15} color="var(--danger)" /></Button> : <span className="muted" style={{ fontSize: '.74rem' }}>در فاکتور</span>}</td></tr>))}</tbody></table></div>
      )}
      {del && <ConfirmDialog danger title="حذف پرداخت" confirmLabel="حذف" message="این پرداخت حذف شود؟ مانده حساب دوباره محاسبه می‌شود." onClose={() => setDel(null)}
        onConfirm={async () => { try { await svc.invoices.removePayment(del); toast.success('حذف شد.') } catch (e) { toast.error(e instanceof Error ? e.message : 'خطا') } }} />}
    </Modal>
  )
}
