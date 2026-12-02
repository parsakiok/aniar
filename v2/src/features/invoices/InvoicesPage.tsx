import { useMemo, useState } from 'react'
import { Eye, Pencil, Plus, Printer, ShoppingBasket, ShoppingCart, Trash2 } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Empty, Badge, StatCard } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { SelectField, TextField } from '../../components/ui/Form'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { formatJalali } from '../../lib/jalali'
import { toPersianDigits } from '../../lib/digits'
import { formatQty, unitLabel } from '../../lib/units'
import { usePeriodFilter, within } from '../common/PeriodFilter'
import { InvoiceForm } from './InvoiceForm'
import type { Purchase, Sale } from '../../types'

type Inv = Sale | Purchase

export default function InvoicesPage({ kind }: { kind: 'sale' | 'purchase' }) {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const isSale = kind === 'sale'
  const { period, ui } = usePeriodFilter('month')
  const [q, setQ] = useState('')
  const [party, setParty] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState<Inv | 'new' | null>(null)
  const [view, setView] = useState<Inv | null>(null)
  const [del, setDel] = useState<Inv | null>(null)
  const partyName = (id: string | null) => snap.parties.find((p) => p.id === id)?.name ?? (isSale ? 'مشتری متفرقه' : '—')
  const all: Inv[] = isSale ? snap.sales : snap.purchases
  const paidOf = (i: Inv) => snap.transactions.filter((t) => t.invoiceId === i.id).reduce((s, t) => s + t.amount, 0)

  const rows = useMemo(() => all.filter((i) => within(i.date, period) && (!party || i.partyId === party) &&
    (!status || (status === 'paid' ? paidOf(i) >= i.total : paidOf(i) < i.total)) && (!q.trim() || String(i.number) === q.trim() || partyName(i.partyId).includes(q.trim()) || i.note.includes(q.trim()))),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [all, period, party, status, q, snap.transactions])
  const total = rows.reduce((s, i) => s + i.total, 0)
  const profit = isSale ? (rows as Sale[]).reduce((s, i) => s + i.total - i.tax - i.cogs, 0) : 0

  const cols: Column<Inv>[] = [
    { key: 'no', header: 'شماره', sort: (i) => i.number, render: (i) => <span className="num">{toPersianDigits(i.number)}</span> },
    { key: 'date', header: 'تاریخ', sort: (i) => i.date, render: (i) => <span className="num">{formatJalali(i.date)}</span> },
    { key: 'party', header: isSale ? 'مشتری' : 'تأمین‌کننده', render: (i) => partyName(i.partyId) },
    { key: 'items', header: 'اقلام', render: (i) => <span className="muted">{toPersianDigits(i.lines.length)} ردیف</span> },
    { key: 'total', header: 'مبلغ', end: true, sort: (i) => i.total, render: (i) => <strong className="num">{money(i.total)}</strong> },
    ...(isSale ? [{ key: 'profit', header: 'سود', end: true, render: (i: Inv) => { const p = i.total - (i as Sale).tax - (i as Sale).cogs; return <span className={`num ${p < 0 ? 'neg' : 'pos'}`}>{money(p, false)}</span> } }] : []),
    { key: 'st', header: 'وضعیت', render: (i) => { const p = paidOf(i); return p >= i.total ? <Badge tone="success">تسویه</Badge> : p > 0 ? <Badge tone="warning">بخشی پرداخت</Badge> : <Badge tone="danger">پرداخت‌نشده</Badge> } },
    { key: 'act', header: '', end: true, render: (i) => (
      <div className="actions">
        <Button size="sm" variant="ghost" icon aria-label="مشاهده" onClick={(e) => { e.stopPropagation(); setView(i) }}><Eye size={15} /></Button>
        <Button size="sm" variant="ghost" icon aria-label="ویرایش" onClick={(e) => { e.stopPropagation(); setForm(i) }}><Pencil size={15} /></Button>
        <Button size="sm" variant="ghost" icon aria-label="حذف" onClick={(e) => { e.stopPropagation(); setDel(i) }}><Trash2 size={15} color="var(--danger)" /></Button>
      </div>) },
  ]
  const Icon = isSale ? ShoppingCart : ShoppingBasket
  return (
    <>
      <PageHeader title={isSale ? 'فروش' : 'خرید'} subtitle={isSale ? 'ثبت فروش، کاهش خودکار موجودی و محاسبه سود' : 'ثبت خرید، افزایش خودکار موجودی و بدهی تأمین‌کننده'}
        actions={<Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />{isSale ? 'ثبت فروش' : 'ثبت خرید'}</Button>} />
      <div className="grid stats" style={{ marginBottom: 14 }}>
        <StatCard icon={Icon} label={`جمع ${isSale ? 'فروش' : 'خرید'} (فیلتر فعلی)`} value={money(total)} hint={`${toPersianDigits(rows.length)} فاکتور`} />
        {isSale && <StatCard label="سود ناخالص" value={money(profit)} tone={profit < 0 ? 'neg' : 'pos'} hint="فروش خالص − بهای تمام‌شده" />}
      </div>
      <div className="toolbar">
        <TextField className="search" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} placeholder="شماره فاکتور یا نام…" />
        {ui}
        <SelectField label={isSale ? 'مشتری' : 'تأمین‌کننده'} value={party} onChange={(e) => setParty(e.target.value)}><option value="">همه</option>{snap.parties.filter((p) => p.kind === (isSale ? 'customer' : 'supplier')).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>
        <SelectField label="وضعیت" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">همه</option><option value="paid">تسویه‌شده</option><option value="open">باقی‌مانده دارد</option></SelectField>
      </div>
      <div className="card flush"><DataTable columns={cols} rows={rows} rowKey={(i) => i.id} onRowClick={setView} defaultSort={{ key: 'no', dir: 'desc' }}
        empty={<Empty icon={Icon} title={`${isSale ? 'فروشی' : 'خریدی'} ثبت نشده`} text={isSale ? 'پس از تعریف کالا و حساب، اولین فروش را ثبت کنید.' : 'پس از تعریف کالا، اولین خرید را ثبت کنید.'} action={<Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />ثبت</Button>} />} /></div>
      {form && <InvoiceForm kind={kind} invoice={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {view && <InvoiceView kind={kind} inv={view} onClose={() => setView(null)} />}
      {del && <ConfirmDialog danger title="حذف فاکتور" confirmLabel="حذف" message={<>فاکتور شماره {toPersianDigits(del.number)} حذف شود؟ موجودی کالا و دریافت/پرداخت اولیه آن برگردانده می‌شود.</>} onClose={() => setDel(null)}
        onConfirm={async () => { try { await (isSale ? svc.invoices.removeSale(del.id) : svc.invoices.removePurchase(del.id)); toast.success('حذف شد.') } catch (e) { toast.error(e instanceof Error ? e.message : 'خطا') } }} />}
    </>
  )
}

function InvoiceView({ kind, inv, onClose }: { kind: 'sale' | 'purchase'; inv: Inv; onClose: () => void }) {
  const { snap, money } = useData()
  const isSale = kind === 'sale'
  const s = inv as Sale
  const party = snap.parties.find((p) => p.id === inv.partyId)
  const paid = snap.transactions.filter((t) => t.invoiceId === inv.id).reduce((a, t) => a + t.amount, 0)
  return (
    <Modal size="wide" title={`${isSale ? 'فاکتور فروش' : 'فاکتور خرید'} شماره ${toPersianDigits(inv.number)}`} onClose={onClose}
      footer={<><Button onClick={() => window.print()}><Printer size={16} />چاپ / ذخیره PDF</Button><Button variant="primary" onClick={onClose}>بستن</Button></>}>
      <div className="stack">
        <div className="row"><div><strong style={{ fontSize: '1.1rem' }}>{snap.settings.businessName}</strong>{snap.settings.ownerName && <div className="muted">{snap.settings.ownerName}</div>}</div><div className="spacer" /><div className="num">تاریخ: {formatJalali(inv.date)}</div></div>
        <div>{isSale ? 'مشتری' : 'تأمین‌کننده'}: <strong>{party?.name ?? '—'}</strong> {party?.phone && <span className="muted num">({toPersianDigits(party.phone)})</span>}</div>
        <div className="table-wrap"><table className="table"><thead><tr><th>کالا</th><th>مقدار</th><th className="end">قیمت واحد</th><th className="end">تخفیف</th><th className="end">جمع</th></tr></thead>
          <tbody>{inv.lines.map((l, i) => { const p = snap.products.find((x) => x.id === l.productId); return (
            <tr key={i}><td data-label="کالا">{p?.name ?? '—'}</td><td data-label="مقدار" className="num">{p ? formatQty(l.qty, p) : l.qty}</td><td data-label="قیمت واحد" className="end num">{money(l.unitPrice, false)}{p && <span className="muted"> / {unitLabel(p)}</span>}</td>
              <td data-label="تخفیف" className="end num">{money(l.discount, false)}</td><td data-label="جمع" className="end num">{money(l.net, false)}</td></tr>) })}</tbody></table></div>
        <dl className="kv" style={{ maxWidth: 380, marginInlineStart: 'auto', width: '100%' }}>
          <dt>تخفیف فاکتور</dt><dd className="num">{money(inv.discount)}</dd>
          {isSale && s.tax > 0 && <><dt>مالیات ({toPersianDigits(s.taxRate)}٪)</dt><dd className="num">{money(s.tax)}</dd></>}
          <dt>مبلغ نهایی</dt><dd className="num">{money(inv.total)}</dd>
          <dt>پرداخت‌شده تا امروز</dt><dd className="num">{money(paid)}</dd>
          <dt>باقی‌مانده</dt><dd className={`num ${inv.total - paid > 0 ? 'warn' : ''}`}>{money(inv.total - paid)}</dd>
          {inv.dueDate && inv.total - paid > 0 && <><dt>سررسید</dt><dd className="num">{formatJalali(inv.dueDate)}</dd></>}
        </dl>
        {inv.note && <p className="muted">توضیحات: {inv.note}</p>}
      </div>
    </Modal>
  )
}
