import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, StatCard, Empty, Badge } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { SelectField, TextField } from '../../components/ui/Form'
import { ConfirmDialog } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { formatJalali } from '../../lib/jalali'
import { toPersianDigits } from '../../lib/digits'
import { usePeriodFilter, within } from '../common/PeriodFilter'
import { METHOD_LABEL, TxForm } from './forms'
import type { Transaction } from '../../types'

export default function TxPage({ kind }: { kind: 'income' | 'expense' }) {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const isIncome = kind === 'income'
  const { period, ui } = usePeriodFilter('month')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [acc, setAcc] = useState('')
  const [editing, setEditing] = useState<Transaction | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Transaction | null>(null)

  const catOf = (id: string | null) => snap.categories.find((c) => c.id === id)
  const accOf = (id: string | null) => snap.accounts.find((a) => a.id === id)
  const rows = useMemo(
    () =>
      snap.transactions
        .filter((t) => t.kind === kind && within(t.date, period) && (!cat || t.categoryId === cat) && (!acc || t.accountId === acc) &&
          (!q.trim() || `${t.title} ${t.note}`.includes(q.trim()))),
    [snap.transactions, kind, period, cat, acc, q],
  )
  const total = rows.reduce((s, t) => s + t.amount, 0)
  const cols: Column<Transaction>[] = [
    { key: 'date', header: 'تاریخ', render: (t) => <span className="num">{formatJalali(t.date)} <span className="muted">{toPersianDigits(t.time)}</span></span>, sort: (t) => t.date + t.time },
    { key: 'title', header: 'عنوان', render: (t) => <div><strong>{t.title}</strong>{t.note && <div className="muted" style={{ fontSize: '.76rem' }}>{t.note}</div>}</div>, sort: (t) => t.title },
    { key: 'cat', header: 'دسته‌بندی', render: (t) => { const c = catOf(t.categoryId); return c ? <span className="row" style={{ gap: 6 }}><i className="dot" style={{ background: c.color }} />{c.name}</span> : <span className="muted">—</span> }, sort: (t) => catOf(t.categoryId)?.name ?? '' },
    { key: 'acc', header: 'حساب', render: (t) => accOf(t.accountId)?.name ?? '—' },
    { key: 'method', header: 'روش', render: (t) => <Badge>{METHOD_LABEL[t.method]}</Badge> },
    { key: 'amount', header: 'مبلغ', end: true, sort: (t) => t.amount, render: (t) => <strong className={`num ${isIncome ? 'pos' : 'neg'}`}>{money(t.amount)}</strong>, footer: <strong className="num">{money(total)}</strong> },
    { key: 'act', header: '', end: true, render: (t) => (
      <div className="actions">
        <Button size="sm" variant="ghost" icon aria-label="ویرایش" onClick={(e) => { e.stopPropagation(); setEditing(t) }}><Pencil size={15} /></Button>
        <Button size="sm" variant="ghost" icon aria-label="حذف" onClick={(e) => { e.stopPropagation(); setDeleting(t) }}><Trash2 size={15} color="var(--danger)" /></Button>
      </div>) },
  ]
  return (
    <>
      <PageHeader title={isIncome ? 'درآمدها' : 'هزینه‌ها'} subtitle={isIncome ? 'درآمدهای متفرقه (فروش کالا از بخش «فروش» ثبت می‌شود)' : 'هزینه‌های عملیاتی (خرید کالا از بخش «خرید» ثبت می‌شود)'}
        actions={<Button variant="primary" onClick={() => setEditing('new')}><Plus size={17} />{isIncome ? 'ثبت درآمد' : 'ثبت هزینه'}</Button>} />
      <div className="grid stats" style={{ marginBottom: 14 }}>
        <StatCard icon={isIncome ? TrendingUp : TrendingDown} label={`جمع ${isIncome ? 'درآمد' : 'هزینه'} (فیلتر فعلی)`} value={money(total)} tone={isIncome ? 'pos' : 'neg'} hint={`${toPersianDigits(rows.length)} مورد`} />
      </div>
      <div className="toolbar">
        <TextField className="search" label="جستجو" placeholder="عنوان یا توضیحات…" value={q} onChange={(e) => setQ(e.target.value)} />
        {ui}
        <SelectField label="دسته‌بندی" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">همه</option>{snap.categories.filter((c) => c.kind === kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
        <SelectField label="حساب" value={acc} onChange={(e) => setAcc(e.target.value)}><option value="">همه</option>{snap.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</SelectField>
      </div>
      <div className="card flush">
        <DataTable columns={cols} rows={rows} rowKey={(t) => t.id} defaultSort={{ key: 'date', dir: 'desc' }} footer={rows.length > 0}
          empty={<Empty icon={isIncome ? TrendingUp : TrendingDown} title={`${isIncome ? 'درآمدی' : 'هزینه‌ای'} پیدا نشد`} text="فیلترها را تغییر دهید یا مورد جدیدی ثبت کنید." action={<Button variant="primary" onClick={() => setEditing('new')}><Plus size={16} />ثبت</Button>} />} />
      </div>
      {editing && <TxForm kind={kind} tx={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog danger title="حذف تراکنش" confirmLabel="حذف" message={<>«{deleting.title}» به مبلغ {money(deleting.amount)} حذف شود؟ موجودی حساب دوباره محاسبه می‌شود.</>} onClose={() => setDeleting(null)}
          onConfirm={async () => { try { await svc.transactions.remove(deleting.id); toast.success('حذف شد.') } catch (e) { toast.error(e instanceof Error ? e.message : 'خطا') } }} />
      )}
    </>
  )
}
