import { useMemo, useState } from 'react'
import { ArchiveRestore, Package, Pencil, Plus, Trash2, Wheat } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Empty, Badge } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { CheckField, SelectField, TextField } from '../../components/ui/Form'
import { ConfirmDialog } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { formatQty, unitLabel } from '../../lib/units'
import { ItemForm } from './ItemForm'
import { LEVEL_LABEL, LEVEL_TONE, productRows, type ProductRow } from './stock'
import type { ItemKind } from '../../types'

export default function ItemsPage({ kind }: { kind: ItemKind }) {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [archived, setArchived] = useState(false)
  const [form, setForm] = useState<ProductRow | 'new' | null>(null)
  const [del, setDel] = useState<ProductRow | null>(null)
  const isMat = kind === 'material'
  const Icon = isMat ? Wheat : Package
  const rows = useMemo(() => productRows(snap).filter((r) => r.p.kind === kind && (archived || !r.p.archived) && (!cat || r.p.categoryId === cat) && (!q.trim() || `${r.p.name} ${r.p.sku} ${r.p.barcode}`.includes(q.trim()))), [snap, kind, archived, cat, q])
  const catName = (id: string | null) => snap.categories.find((c) => c.id === id)?.name ?? '—'
  const cols: Column<ProductRow>[] = [
    { key: 'name', header: 'نام', sort: (r) => r.p.name, render: (r) => <div><strong>{r.p.name}</strong>{r.p.archived && <> <Badge>بایگانی</Badge></>}{r.p.sku && <div className="muted ltr" style={{ fontSize: '.72rem' }}>{r.p.sku}</div>}</div> },
    { key: 'cat', header: 'دسته‌بندی', render: (r) => catName(r.p.categoryId) },
    { key: 'unit', header: 'واحد', render: (r) => unitLabel(r.p) },
    { key: 'qty', header: 'موجودی', sort: (r) => r.qty, render: (r) => <span className="num">{formatQty(r.qty, r.p)}</span> },
    { key: 'lvl', header: 'وضعیت', render: (r) => <Badge tone={LEVEL_TONE[r.level]}>{LEVEL_LABEL[r.level]}</Badge> },
    { key: 'buy', header: 'قیمت خرید', end: true, sort: (r) => r.p.buyPrice, render: (r) => <span className="num">{money(r.p.buyPrice, false)}</span> },
    ...(isMat ? [] : [{ key: 'sell', header: 'قیمت فروش', end: true, sort: (r: ProductRow) => r.p.sellPrice, render: (r: ProductRow) => <span className="num">{money(r.p.sellPrice, false)}</span> }]),
    { key: 'avg', header: 'قیمت تمام‌شده', end: true, render: (r) => <span className="num">{money(r.avg, false)}</span> },
    { key: 'val', header: 'ارزش موجودی', end: true, sort: (r) => r.value, render: (r) => <strong className="num">{money(r.value)}</strong> },
    { key: 'act', header: '', end: true, render: (r) => (
      <div className="actions">
        {r.p.archived ? <Button size="sm" variant="ghost" icon aria-label="بازیابی" onClick={() => void svc.inventory.restore(r.p.id)}><ArchiveRestore size={15} /></Button> : <>
          <Button size="sm" variant="ghost" icon aria-label="ویرایش" onClick={() => setForm(r)}><Pencil size={15} /></Button>
          <Button size="sm" variant="ghost" icon aria-label="حذف" onClick={() => setDel(r)}><Trash2 size={15} color="var(--danger)" /></Button></>}
      </div>) },
  ]
  return (
    <>
      <PageHeader title={isMat ? 'مواد اولیه' : 'کالاها'} subtitle={isMat ? 'مواد مصرفی مثل قهوه، شیر و شکر — با مدیریت وزن' : 'کالاهای قابل فروش'}
        actions={<Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />{isMat ? 'افزودن ماده' : 'افزودن کالا'}</Button>} />
      <div className="toolbar">
        <TextField className="search" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام، کد یا بارکد…" />
        <SelectField label="دسته‌بندی" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">همه</option>{snap.categories.filter((c) => c.kind === 'product').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
        <CheckField label="نمایش بایگانی‌شده‌ها" checked={archived} onChange={setArchived} />
      </div>
      <div className="card flush">
        <DataTable columns={cols} rows={rows} rowKey={(r) => r.p.id} defaultSort={{ key: 'name', dir: 'asc' }}
          empty={<Empty icon={Icon} title={isMat ? 'ماده اولیه‌ای ثبت نشده' : 'کالایی ثبت نشده'} text="با افزودن کالا، موجودی انبار و قیمت تمام‌شده خودکار محاسبه می‌شود." action={<Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />افزودن</Button>} />} />
      </div>
      {form && <ItemForm kind={kind} item={form === 'new' ? undefined : form.p} onClose={() => setForm(null)} />}
      {del && <ConfirmDialog danger title="حذف کالا" confirmLabel="حذف" message={<>«{del.p.name}» حذف شود؟ اگر گردش موجودی یا فاکتور دارد، به‌جای حذف بایگانی می‌شود.</>} onClose={() => setDel(null)}
        onConfirm={async () => { const r = await svc.inventory.remove(del.p.id); toast.success(r === 'archived' ? 'بایگانی شد.' : 'حذف شد.') }} />}
    </>
  )
}
