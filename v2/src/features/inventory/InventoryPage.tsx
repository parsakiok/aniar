import { useMemo, useState } from 'react'
import { AlertTriangle, Boxes, MinusCircle, PlusCircle, Scale, Wallet } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, StatCard, Empty, Badge, Tabs } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { SelectField, TextField } from '../../components/ui/Form'
import { formatQty } from '../../lib/units'
import { formatJalali } from '../../lib/jalali'
import { toPersianDigits } from '../../lib/digits'
import { sortMovements } from '../../domain/inventory'
import { AdjustForm } from './AdjustForm'
import { LEVEL_LABEL, LEVEL_TONE, productRows, type ProductRow } from './stock'
import type { MovementType, StockMovement } from '../../types'

const MOVE_LABEL: Record<MovementType, string> = { opening: 'موجودی اولیه', purchase: 'خرید', sale: 'فروش', consume: 'مصرف مواد', adjust: 'تعدیل', return: 'برگشت' }

export default function InventoryPage() {
  const { snap, money } = useData()
  const [tab, setTab] = useState<'stock' | 'history'>('stock')
  const [q, setQ] = useState('')
  const [onlyLow, setOnlyLow] = useState('')
  const [adjust, setAdjust] = useState<{ id?: string; mode: 'consume' | 'increase' | 'decrease' } | null>(null)
  const [pf, setPf] = useState('')
  const [tf, setTf] = useState('')

  const all = useMemo(() => productRows(snap).filter((r) => !r.p.archived), [snap])
  const rows = all.filter((r) => (!q.trim() || r.p.name.includes(q.trim())) && (!onlyLow || (onlyLow === 'low' ? r.level !== 'ok' : r.p.kind === onlyLow)))
  const totalValue = all.reduce((s, r) => s + r.value, 0)
  const lowCount = all.filter((r) => r.level !== 'ok' && (r.level === 'low' || r.p.minStock > 0)).length
  const pname = (id: string) => snap.products.find((p) => p.id === id)

  const cols: Column<ProductRow>[] = [
    { key: 'name', header: 'نام', sort: (r) => r.p.name, render: (r) => <div><strong>{r.p.name}</strong> <span className="muted" style={{ fontSize: '.74rem' }}>{r.p.kind === 'material' ? 'ماده اولیه' : 'کالا'}</span></div> },
    { key: 'qty', header: 'موجودی', sort: (r) => r.qty, render: (r) => <span className="num">{formatQty(r.qty, r.p)}</span> },
    { key: 'min', header: 'حداقل', render: (r) => <span className="num muted">{r.p.minStock ? formatQty(r.p.minStock, r.p) : '—'}</span> },
    { key: 'lvl', header: 'وضعیت', render: (r) => <Badge tone={LEVEL_TONE[r.level]}>{LEVEL_LABEL[r.level]}</Badge> },
    { key: 'avg', header: 'قیمت تمام‌شده', end: true, render: (r) => <span className="num">{money(r.avg, false)}</span> },
    { key: 'val', header: 'ارزش', end: true, sort: (r) => r.value, render: (r) => <strong className="num">{money(r.value)}</strong> },
    { key: 'act', header: '', end: true, render: (r) => (
      <div className="actions">
        <Button size="sm" onClick={() => setAdjust({ id: r.p.id, mode: 'consume' })}>مصرف</Button>
        <Button size="sm" variant="ghost" onClick={() => setAdjust({ id: r.p.id, mode: 'increase' })}>تعدیل</Button>
      </div>) },
  ]
  const moves = useMemo(() => sortMovements(snap.movements).reverse().filter((m) => (!pf || m.productId === pf) && (!tf || m.type === tf)), [snap.movements, pf, tf])
  const mcols: Column<StockMovement>[] = [
    { key: 'date', header: 'تاریخ', render: (m) => <span className="num">{formatJalali(m.date)}</span> },
    { key: 'p', header: 'کالا', render: (m) => pname(m.productId)?.name ?? '—' },
    { key: 't', header: 'نوع', render: (m) => <Badge>{MOVE_LABEL[m.type]}</Badge> },
    { key: 'q', header: 'مقدار', render: (m) => { const p = pname(m.productId); return <strong className={`num ${m.qty >= 0 ? 'pos' : 'neg'}`}>{m.qty >= 0 ? '+' : '-'}{p ? formatQty(Math.abs(m.qty), p) : toPersianDigits(Math.abs(m.qty))}</strong> } },
    { key: 'v', header: 'ارزش', end: true, render: (m) => <span className="num">{money(m.value)}</span> },
    { key: 'n', header: 'توضیح', render: (m) => <span className="muted">{m.note}</span> },
  ]
  return (
    <>
      <PageHeader title="موجودی انبار" subtitle="موجودی لحظه‌ای، ارزش و گردش کالا"
        actions={<><Button onClick={() => setAdjust({ mode: 'decrease' })}><MinusCircle size={16} />کاهش</Button><Button onClick={() => setAdjust({ mode: 'increase' })}><PlusCircle size={16} />افزایش</Button><Button variant="primary" onClick={() => setAdjust({ mode: 'consume' })}><Scale size={16} />ثبت مصرف مواد</Button></>} />
      <div className="grid stats" style={{ marginBottom: 14 }}>
        <StatCard icon={Wallet} label="ارزش کل موجودی" value={money(totalValue)} />
        <StatCard icon={Boxes} label="تعداد اقلام" value={toPersianDigits(all.length)} />
        <StatCard icon={AlertTriangle} label="کم‌موجود / تمام‌شده" value={toPersianDigits(lowCount)} tone={lowCount ? 'warn' : undefined} />
      </div>
      <div className="row" style={{ marginBottom: 14 }}><Tabs value={tab} onChange={setTab} items={[{ key: 'stock', label: 'موجودی' }, { key: 'history', label: 'گردش موجودی' }]} /></div>
      {tab === 'stock' ? (
        <>
          <div className="toolbar">
            <TextField className="search" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام کالا…" />
            <SelectField label="فیلتر" value={onlyLow} onChange={(e) => setOnlyLow(e.target.value)}><option value="">همه</option><option value="low">فقط کم‌موجود</option><option value="product">کالاها</option><option value="material">مواد اولیه</option></SelectField>
          </div>
          <div className="card flush"><DataTable columns={cols} rows={rows} rowKey={(r) => r.p.id} defaultSort={{ key: 'name', dir: 'asc' }}
            empty={<Empty icon={Boxes} title="کالایی در انبار نیست" text="از بخش «کالاها» یا «مواد اولیه» اقلام انبار را تعریف کنید." />} /></div>
        </>
      ) : (
        <>
          <div className="toolbar">
            <SelectField label="کالا" value={pf} onChange={(e) => setPf(e.target.value)}><option value="">همه</option>{snap.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>
            <SelectField label="نوع گردش" value={tf} onChange={(e) => setTf(e.target.value)}><option value="">همه</option>{(Object.keys(MOVE_LABEL) as MovementType[]).map((t) => <option key={t} value={t}>{MOVE_LABEL[t]}</option>)}</SelectField>
          </div>
          <div className="card flush"><DataTable columns={mcols} rows={moves} rowKey={(m) => m.id} empty={<Empty icon={Boxes} title="گردشی ثبت نشده" />} /></div>
        </>
      )}
      {adjust && <AdjustForm productId={adjust.id} mode={adjust.mode} onClose={() => setAdjust(null)} />}
    </>
  )
}
