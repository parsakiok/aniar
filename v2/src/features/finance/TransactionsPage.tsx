import { useMemo, useState } from 'react'
import { ArrowLeftRight, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Empty, Badge } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { SelectField, TextField } from '../../components/ui/Form'
import { ConfirmDialog } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { formatJalali } from '../../lib/jalali'
import { toPersianDigits } from '../../lib/digits'
import { INFLOW_KINDS, KIND_LABEL } from '../../domain/ledger'
import { usePeriodFilter, within } from '../common/PeriodFilter'
import { METHOD_LABEL, TransferForm, TxForm } from './forms'
import type { Transaction, TxKind } from '../../types'

export default function TransactionsPage() {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const { period, ui } = usePeriodFilter('month')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<TxKind | ''>('')
  const [acc, setAcc] = useState('')
  const [form, setForm] = useState<{ t?: Transaction; kind: 'income' | 'expense' | 'transfer' } | null>(null)
  const [del, setDel] = useState<Transaction | null>(null)
  const accName = (id: string | null) => snap.accounts.find((a) => a.id === id)?.name ?? '—'

  const rows = useMemo(() => snap.transactions.filter((t) => within(t.date, period) && (!kind || t.kind === kind) &&
    (!acc || t.accountId === acc || t.fromAccountId === acc || t.toAccountId === acc) && (!q.trim() || `${t.title} ${t.note}`.includes(q.trim()))), [snap.transactions, period, kind, acc, q])

  const cols: Column<Transaction>[] = [
    { key: 'date', header: 'تاریخ', sort: (t) => t.date + t.time, render: (t) => <span className="num">{formatJalali(t.date)} <span className="muted">{toPersianDigits(t.time)}</span></span> },
    { key: 'kind', header: 'نوع', render: (t) => <Badge tone={t.kind === 'transfer' ? undefined : INFLOW_KINDS.includes(t.kind) ? 'success' : 'danger'}>{KIND_LABEL[t.kind]}</Badge> },
    { key: 'title', header: 'عنوان', sort: (t) => t.title, render: (t) => <strong>{t.title}</strong> },
    { key: 'acc', header: 'حساب', render: (t) => t.kind === 'transfer' ? `${accName(t.fromAccountId)} ← ${accName(t.toAccountId)}`.replace('←', '⟵') : accName(t.accountId) },
    { key: 'method', header: 'روش', render: (t) => METHOD_LABEL[t.method] },
    { key: 'amount', header: 'مبلغ', end: true, sort: (t) => t.amount, render: (t) => <strong className={`num ${t.kind === 'transfer' ? '' : INFLOW_KINDS.includes(t.kind) ? 'pos' : 'neg'}`}>{t.kind === 'transfer' ? '' : INFLOW_KINDS.includes(t.kind) ? '+' : '-'}{money(t.amount)}</strong> },
    { key: 'act', header: '', end: true, render: (t) => {
      if (t.kind === 'sale_receipt' || t.kind === 'purchase_payment') return <span title="بخشی از فاکتور است"><Lock size={15} className="muted" /></span>
      if (t.kind === 'customer_payment' || t.kind === 'supplier_payment') return <span className="muted" style={{ fontSize: '.75rem' }}>از «بدهی و طلب»</span>
      return (
        <div className="actions">
          {t.kind !== 'transfer' && <Button size="sm" variant="ghost" icon aria-label="ویرایش" onClick={() => setForm({ t, kind: t.kind as 'income' | 'expense' })}><Pencil size={15} /></Button>}
          <Button size="sm" variant="ghost" icon aria-label="حذف" onClick={() => setDel(t)}><Trash2 size={15} color="var(--danger)" /></Button>
        </div>
      )
    } },
  ]
  return (
    <>
      <PageHeader title="تراکنش‌ها" subtitle="تاریخچه کامل ورودی، خروجی و انتقال بین حساب‌ها"
        actions={<>
          <Button onClick={() => setForm({ kind: 'transfer' })}><ArrowLeftRight size={16} />انتقال وجه</Button>
          <Button onClick={() => setForm({ kind: 'expense' })}><Plus size={16} />هزینه</Button>
          <Button variant="primary" onClick={() => setForm({ kind: 'income' })}><Plus size={16} />درآمد</Button>
        </>} />
      <div className="toolbar">
        <TextField className="search" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} placeholder="عنوان یا توضیحات…" />
        {ui}
        <SelectField label="نوع" value={kind} onChange={(e) => setKind(e.target.value as TxKind | '')}><option value="">همه</option>{(Object.keys(KIND_LABEL) as TxKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</SelectField>
        <SelectField label="حساب" value={acc} onChange={(e) => setAcc(e.target.value)}><option value="">همه</option>{snap.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</SelectField>
      </div>
      <div className="card flush">
        <DataTable columns={cols} rows={rows} rowKey={(t) => t.id} defaultSort={{ key: 'date', dir: 'desc' }}
          empty={<Empty icon={ArrowLeftRight} title="تراکنشی پیدا نشد" text="پس از ثبت درآمد، هزینه، فروش یا خرید، تراکنش‌ها اینجا نمایش داده می‌شوند." />} />
      </div>
      {form && form.kind !== 'transfer' && <TxForm kind={form.kind} tx={form.t} onClose={() => setForm(null)} />}
      {form && form.kind === 'transfer' && <TransferForm onClose={() => setForm(null)} />}
      {del && <ConfirmDialog danger title="حذف تراکنش" confirmLabel="حذف" message={<>«{del.title}» حذف شود؟</>} onClose={() => setDel(null)}
        onConfirm={async () => { try { await svc.transactions.remove(del.id); toast.success('حذف شد.') } catch (e) { toast.error(e instanceof Error ? e.message : 'خطا') } }} />}
    </>
  )
}
