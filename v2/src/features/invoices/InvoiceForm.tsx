import { useMemo, useState } from 'react'
import { Plus, Trash2, UserPlus } from 'lucide-react'
import { useData } from '../../app/context'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { DateField, Field, MoneyField, QtyField, SelectField, TextAreaField } from '../../components/ui/Form'
import { useToast } from '../../components/ui/Toast'
import { calcInvoice, lineGross } from '../../domain/invoice'
import { addDays, todayIso } from '../../lib/jalali'
import { formatQty, unitLabel } from '../../lib/units'
import { useFormErrors, METHOD_LABEL } from '../finance/forms'
import { productRows } from '../inventory/stock'
import { PartyForm } from '../parties/PartiesPage'
import { ValidationError } from '../../lib/validation'
import type { PaymentMethod, Purchase, Sale } from '../../types'

interface L { key: number; productId: string; qty: number | null; unitPrice: number | null; discount: number | null }
let k = 0

export function InvoiceForm({ kind, invoice, onClose }: { kind: 'sale' | 'purchase'; invoice?: Sale | Purchase; onClose: () => void }) {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const { errors, handle, setErrors } = useFormErrors()
  const isSale = kind === 'sale'
  const rows = useMemo(() => productRows(snap).filter((r) => !r.p.archived || invoice?.lines.some((l) => l.productId === r.p.id)), [snap, invoice])
  const parties = snap.parties.filter((p) => p.kind === (isSale ? 'customer' : 'supplier') && (!p.archived || p.id === invoice?.partyId))
  const accounts = snap.accounts.filter((a) => !a.archived || a.id === invoice?.accountId)
  const taxRate = isSale ? (invoice ? (invoice as Sale).taxRate : snap.settings.taxEnabled ? snap.settings.taxRate : 0) : 0

  const [partyId, setPartyId] = useState(invoice?.partyId ?? '')
  const [date, setDate] = useState<string | null>(invoice?.date ?? todayIso())
  const [lines, setLines] = useState<L[]>(invoice
    ? invoice.lines.map((l) => ({ key: ++k, productId: l.productId, qty: l.qty, unitPrice: l.unitPrice, discount: l.discount }))
    : [{ key: ++k, productId: '', qty: null, unitPrice: null, discount: 0 }])
  const [discount, setDiscount] = useState<number | null>(invoice?.discount ?? 0)
  const [paid, setPaid] = useState<number | null>(invoice?.paid ?? 0)
  const [accountId, setAccountId] = useState(invoice?.accountId ?? accounts[0]?.id ?? '')
  const [method, setMethod] = useState<PaymentMethod>(invoice?.method ?? 'cash')
  const [due, setDue] = useState<string | null>(invoice?.dueDate ?? addDays(todayIso(), 30))
  const [note, setNote] = useState(invoice?.note ?? '')
  const [newParty, setNewParty] = useState(false)
  const [busy, setBusy] = useState(false)

  const calc = lines.map((l) => {
    const r = rows.find((x) => x.p.id === l.productId)
    const net = r && l.qty && l.unitPrice !== null ? lineGross(r.p, { qty: l.qty, unitPrice: l.unitPrice }) - (l.discount ?? 0) : 0
    return { r, net }
  })
  const totals = calcInvoice(calc.map((c) => ({ net: c.net })), discount ?? 0, taxRate)
  const remaining = totals.total - (paid ?? 0)

  const setLine = (key: number, patch: Partial<L>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  function pickProduct(key: number, id: string) {
    const r = rows.find((x) => x.p.id === id)
    setLine(key, { productId: id, qty: null, unitPrice: r ? (isSale ? r.p.sellPrice : r.p.buyPrice) : null })
  }

  async function submit() {
    setBusy(true)
    setErrors({})
    try {
      const input = {
        partyId: partyId || null, date: date ?? '', discount: discount ?? 0, paid: paid ?? 0, accountId: (paid ?? 0) > 0 ? accountId || null : null, method,
        dueDate: remaining > 0 ? due : null, note,
        lines: lines.map((l) => ({ productId: l.productId, qty: l.qty ?? 0, unitPrice: l.unitPrice ?? 0, discount: l.discount ?? 0 })),
      }
      if (isSale) {
        if (invoice) await svc.invoices.updateSale(invoice.id, input)
        else await svc.invoices.createSale(input)
      } else if (invoice) await svc.invoices.updatePurchase(invoice.id, input)
      else await svc.invoices.createPurchase(input)
      toast.success(`${isSale ? 'فروش' : 'خرید'} ثبت شد.`)
      onClose()
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.errors)
      handle(e)
    } finally { setBusy(false) }
  }

  return (
    <Modal size="wide" title={`${invoice ? 'ویرایش' : 'ثبت'} ${isSale ? 'فروش' : 'خرید'}${invoice ? ` شماره ${invoice.number}` : ''}`} onClose={onClose}
      footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" disabled={busy || rows.length === 0} onClick={submit}>ذخیره فاکتور</Button></>}>
      {rows.length === 0 ? <div className="alert warn">ابتدا حداقل یک کالا یا ماده اولیه تعریف کنید.</div> : (
        <div className="stack">
          {errors.lines && <div className="alert danger" role="alert">{errors.lines}</div>}
          <div className="form-grid">
            <Field label={isSale ? 'مشتری' : 'تأمین‌کننده'} error={errors.partyId} help={isSale ? 'برای فروش نسیه الزامی است' : 'برای خرید نسیه الزامی است'}>
              {(id) => (
                <div className="row" style={{ flexWrap: 'nowrap' }}>
                  <select id={id} className="select" value={partyId} onChange={(e) => setPartyId(e.target.value)}><option value="">{isSale ? 'مشتری متفرقه' : 'بدون تأمین‌کننده'}</option>{parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  <Button icon aria-label="افزودن سریع" onClick={() => setNewParty(true)}><UserPlus size={16} /></Button>
                </div>)}
            </Field>
            <DateField label="تاریخ" required value={date} onChange={setDate} error={errors.date} />
          </div>
          <div className="line-editor">
            {lines.map((l, i) => {
              const c = calc[i]!
              return (
                <div className="line-row" key={l.key}>
                  <SelectField label={i === 0 ? 'کالا' : undefined} value={l.productId} onChange={(e) => pickProduct(l.key, e.target.value)} aria-label="کالا">
                    <option value="">انتخاب کالا…</option>
                    {rows.map((r) => <option key={r.p.id} value={r.p.id}>{r.p.name}{isSale ? ` — موجودی: ${formatQty(r.qty, r.p)}` : ''}</option>)}
                  </SelectField>
                  {c.r ? <QtyField key={c.r.p.id} label={i === 0 ? 'مقدار' : undefined} value={l.qty} onChange={(v) => setLine(l.key, { qty: v })} unit={c.r.p.unit} unitName={unitLabel(c.r.p)} />
                    : <div className="field"><span className="lbl">{i === 0 ? 'مقدار' : ''}</span><input className="input" disabled placeholder="ابتدا کالا" /></div>}
                  <MoneyField label={i === 0 ? `قیمت واحد${c.r ? ` (هر ${unitLabel(c.r.p)})` : ''}` : undefined} value={l.unitPrice} onChange={(v) => setLine(l.key, { unitPrice: v })} currency={snap.settings.currency} />
                  <MoneyField label={i === 0 ? 'تخفیف ردیف' : undefined} value={l.discount} onChange={(v) => setLine(l.key, { discount: v })} currency={snap.settings.currency} />
                  <div className="total num">{money(c.net, false)}</div>
                  <Button variant="ghost" icon aria-label="حذف ردیف" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 size={16} color="var(--danger)" /></Button>
                </div>
              )
            })}
            <div><Button size="sm" onClick={() => setLines((ls) => [...ls, { key: ++k, productId: '', qty: null, unitPrice: null, discount: 0 }])}><Plus size={15} />افزودن ردیف</Button></div>
          </div>
          <div className="form-grid">
            <MoneyField label="تخفیف کل فاکتور" value={discount} onChange={setDiscount} currency={snap.settings.currency} error={errors.discount} />
            <div className="card" style={{ background: 'var(--surface-2)' }}>
              <dl className="kv">
                <dt>جمع ردیف‌ها</dt><dd className="num">{money(totals.subtotal)}</dd>
                <dt>تخفیف</dt><dd className="num">{money(totals.discount)}</dd>
                {taxRate > 0 && <><dt>مالیات ({taxRate}٪)</dt><dd className="num">{money(totals.tax)}</dd></>}
                <dt>مبلغ نهایی</dt><dd className="num" style={{ color: 'var(--accent)' }}>{money(totals.total)}</dd>
              </dl>
            </div>
            <div className="stack" style={{ gap: 6 }}>
              <MoneyField label={isSale ? 'مبلغ دریافت‌شده' : 'مبلغ پرداخت‌شده'} value={paid} onChange={setPaid} currency={snap.settings.currency} error={errors.paid} />
              <div><Button size="sm" onClick={() => setPaid(totals.total)}>تسویه کامل</Button></div>
            </div>
            <div className="field"><span className="lbl">باقی‌مانده ({isSale ? 'طلب از مشتری' : 'بدهی به تأمین‌کننده'})</span><div className={`num ${remaining > 0 ? 'warn' : ''}`} style={{ fontWeight: 700, paddingTop: 8 }}>{money(Math.max(0, remaining))}</div></div>
            {(paid ?? 0) > 0 && <>
              <SelectField label={isSale ? 'حساب دریافت‌کننده' : 'حساب پرداخت‌کننده'} value={accountId} onChange={(e) => setAccountId(e.target.value)} error={errors.accountId}>
                {accounts.length === 0 && <option value="">ابتدا حساب بسازید</option>}{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </SelectField>
              <SelectField label="روش پرداخت" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>{(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}</SelectField>
            </>}
            {remaining > 0 && <DateField label="تاریخ سررسید" value={due} onChange={setDue} error={errors.dueDate} />}
            <TextAreaField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      )}
      {newParty && <PartyForm kind={isSale ? 'customer' : 'supplier'} onClose={() => setNewParty(false)} onSaved={(p) => setPartyId(p.id)} />}
    </Modal>
  )
}
