import { useMemo, useState } from 'react'
import { ArchiveRestore, Pencil, Plus, Trash2, Truck, Users } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Empty, Badge, StatCard } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { CheckField, MoneyField, TextAreaField, TextField } from '../../components/ui/Form'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { useFormErrors } from '../finance/forms'
import { partyBalance, type PartyBalance } from '../../domain/parties'
import { formatJalali } from '../../lib/jalali'
import { toPersianDigits } from '../../lib/digits'
import type { Party } from '../../types'

export function PartyForm({ kind, party, onClose, onSaved }: { kind: 'customer' | 'supplier'; party?: Party; onClose: () => void; onSaved?: (p: Party) => void }) {
  const { snap, svc } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const [name, setName] = useState(party?.name ?? '')
  const [phone, setPhone] = useState(party?.phone ?? '')
  const [address, setAddress] = useState(party?.address ?? '')
  const [note, setNote] = useState(party?.note ?? '')
  const [opening, setOpening] = useState<number | null>(party?.openingBalance ?? 0)
  const isC = kind === 'customer'
  async function submit() {
    try {
      const input = { kind, name, phone, address, note, openingBalance: opening ?? 0 }
      const saved = party ? await svc.parties.update(party.id, input) : await svc.parties.create(input)
      toast.success('ذخیره شد.')
      onSaved?.(saved)
      onClose()
    } catch (e) { handle(e) }
  }
  return (
    <Modal title={`${party ? 'ویرایش' : 'افزودن'} ${isC ? 'مشتری' : 'تأمین‌کننده'}`} onClose={onClose} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={submit}>ذخیره</Button></>}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField label="نام" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <TextField label="شماره تلفن" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
        <TextField className="full" label="آدرس" value={address} onChange={(e) => setAddress(e.target.value)} />
        <MoneyField label={isC ? 'طلب قبلی از مشتری (مانده اولیه)' : 'بدهی قبلی به تأمین‌کننده (مانده اولیه)'} value={opening} onChange={setOpening} currency={snap.settings.currency} error={errors.openingBalance} help="فقط اگر قبل از استفاده از انیار مانده‌ای دارید" />
        <TextAreaField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}

export default function PartiesPage({ kind }: { kind: 'customer' | 'supplier' }) {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const isC = kind === 'customer'
  const [q, setQ] = useState('')
  const [onlyDebt, setOnlyDebt] = useState(false)
  const [archived, setArchived] = useState(false)
  const [form, setForm] = useState<Party | 'new' | null>(null)
  const [del, setDel] = useState<Party | null>(null)
  const [detail, setDetail] = useState<Party | null>(null)

  const rows = useMemo(() => snap.parties.filter((p) => p.kind === kind && (archived || !p.archived) && (!q.trim() || `${p.name} ${p.phone}`.includes(q.trim())))
    .map((p) => ({ p, b: partyBalance(p, snap.sales, snap.purchases, snap.transactions) }))
    .filter((r) => !onlyDebt || r.b.balance > 0), [snap, kind, q, onlyDebt, archived])
  const totalBal = rows.reduce((s, r) => s + r.b.balance, 0)
  const cols: Column<{ p: Party; b: PartyBalance }>[] = [
    { key: 'name', header: 'نام', sort: (r) => r.p.name, render: (r) => <div><strong>{r.p.name}</strong>{r.p.archived && <> <Badge>بایگانی</Badge></>}</div> },
    { key: 'phone', header: 'تلفن', render: (r) => <span className="num ltr">{r.p.phone ? toPersianDigits(r.p.phone) : '—'}</span> },
    { key: 'inv', header: isC ? 'جمع خرید' : 'جمع خرید از او', end: true, sort: (r) => r.b.invoiced, render: (r) => <span className="num">{money(r.b.invoiced, false)}</span> },
    { key: 'paid', header: isC ? 'پرداخت‌شده' : 'پرداخت‌ ما', end: true, render: (r) => <span className="num">{money(r.b.paid, false)}</span> },
    { key: 'bal', header: 'مانده حساب', end: true, sort: (r) => r.b.balance, render: (r) => <strong className={`num ${r.b.balance > 0 ? (isC ? 'warn' : 'neg') : ''}`}>{money(r.b.balance)}</strong> },
    { key: 'act', header: '', end: true, render: (r) => (
      <div className="actions">
        {r.p.archived ? <Button size="sm" variant="ghost" icon aria-label="بازیابی" onClick={(e) => { e.stopPropagation(); void svc.parties.restore(r.p.id) }}><ArchiveRestore size={15} /></Button> : <>
          <Button size="sm" variant="ghost" icon aria-label="ویرایش" onClick={(e) => { e.stopPropagation(); setForm(r.p) }}><Pencil size={15} /></Button>
          <Button size="sm" variant="ghost" icon aria-label="حذف" onClick={(e) => { e.stopPropagation(); setDel(r.p) }}><Trash2 size={15} color="var(--danger)" /></Button></>}
      </div>) },
  ]
  const Icon = isC ? Users : Truck
  return (
    <>
      <PageHeader title={isC ? 'مشتریان' : 'تأمین‌کنندگان'} subtitle={isC ? 'اطلاعات تماس، سابقه خرید و مانده حساب' : 'اطلاعات تماس، سابقه خرید و بدهی'}
        actions={<Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />{isC ? 'مشتری جدید' : 'تأمین‌کننده جدید'}</Button>} />
      <div className="grid stats" style={{ marginBottom: 14 }}><StatCard icon={Icon} label={isC ? 'جمع طلب از مشتریان (فیلتر فعلی)' : 'جمع بدهی به تأمین‌کنندگان (فیلتر فعلی)'} value={money(totalBal)} tone={totalBal > 0 ? (isC ? 'warn' : 'neg') : undefined} /></div>
      <div className="toolbar">
        <TextField className="search" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام یا تلفن…" />
        <CheckField label={isC ? 'فقط بدهکاران' : 'فقط طلبکاران'} checked={onlyDebt} onChange={setOnlyDebt} />
        <CheckField label="نمایش بایگانی‌شده‌ها" checked={archived} onChange={setArchived} />
      </div>
      <div className="card flush"><DataTable columns={cols} rows={rows} rowKey={(r) => r.p.id} onRowClick={(r) => setDetail(r.p)} defaultSort={{ key: 'name', dir: 'asc' }}
        empty={<Empty icon={Icon} title={isC ? 'مشتری‌ای ثبت نشده' : 'تأمین‌کننده‌ای ثبت نشده'} action={<Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />افزودن</Button>} />} /></div>
      {form && <PartyForm kind={kind} party={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {del && <ConfirmDialog danger title="حذف" confirmLabel="حذف" message={<>«{del.name}» حذف شود؟ اگر فاکتور یا پرداختی دارد، به‌جای حذف بایگانی می‌شود.</>} onClose={() => setDel(null)}
        onConfirm={async () => { const r = await svc.parties.remove(del.id); toast.success(r === 'archived' ? 'بایگانی شد.' : 'حذف شد.') }} />}
      {detail && <PartyDetail party={detail} onClose={() => setDetail(null)} />}
    </>
  )
}

function PartyDetail({ party, onClose }: { party: Party; onClose: () => void }) {
  const { snap, money } = useData()
  const isC = party.kind === 'customer'
  const b = partyBalance(party, snap.sales, snap.purchases, snap.transactions)
  const invoices = (isC ? snap.sales : snap.purchases).filter((i) => i.partyId === party.id).sort((a, c) => (a.date < c.date ? 1 : -1))
  const payKinds = isC ? ['sale_receipt', 'customer_payment'] : ['purchase_payment', 'supplier_payment']
  const pays = snap.transactions.filter((t) => t.partyId === party.id && payKinds.includes(t.kind)).sort((a, c) => (a.date < c.date ? 1 : -1))
  return (
    <Modal size="wide" title={party.name} onClose={onClose}>
      <div className="stack">
        <dl className="kv">
          <dt>تلفن</dt><dd className="num">{party.phone ? toPersianDigits(party.phone) : '—'}</dd>
          <dt>آدرس</dt><dd>{party.address || '—'}</dd>
          <dt>مانده اولیه</dt><dd className="num">{money(b.opening)}</dd>
          <dt>جمع فاکتورها</dt><dd className="num">{money(b.invoiced)}</dd>
          <dt>جمع پرداخت‌ها</dt><dd className="num">{money(b.paid)}</dd>
          <dt>مانده حساب</dt><dd className={`num ${b.balance > 0 ? 'warn' : ''}`}>{money(b.balance)}</dd>
        </dl>
        <h3>فاکتورها</h3>
        {invoices.length === 0 ? <p className="muted">فاکتوری ثبت نشده.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>شماره</th><th>تاریخ</th><th className="end">مبلغ</th><th className="end">پرداخت اولیه</th></tr></thead>
            <tbody>{invoices.map((i) => <tr key={i.id}><td data-label="شماره" className="num">{toPersianDigits(i.number)}</td><td data-label="تاریخ" className="num">{formatJalali(i.date)}</td><td data-label="مبلغ" className="end num">{money(i.total)}</td><td data-label="پرداخت اولیه" className="end num">{money(i.paid)}</td></tr>)}</tbody></table></div>)}
        <h3>پرداخت‌ها</h3>
        {pays.length === 0 ? <p className="muted">پرداختی ثبت نشده.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>تاریخ</th><th>عنوان</th><th className="end">مبلغ</th></tr></thead>
            <tbody>{pays.map((t) => <tr key={t.id}><td data-label="تاریخ" className="num">{formatJalali(t.date)}</td><td data-label="عنوان">{t.title}</td><td data-label="مبلغ" className="end num">{money(t.amount)}</td></tr>)}</tbody></table></div>)}
      </div>
    </Modal>
  )
}
