import { useState } from 'react'
import { useData } from '../../app/context'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { DateField, QtyField, SelectField, TextField } from '../../components/ui/Form'
import { useToast } from '../../components/ui/Toast'
import { todayIso } from '../../lib/jalali'
import { formatQty, unitLabel } from '../../lib/units'
import { useFormErrors } from '../finance/forms'
import { productRows } from './stock'

type Mode = 'consume' | 'increase' | 'decrease'
const LABEL: Record<Mode, string> = { consume: 'ثبت مصرف مواد', increase: 'افزایش موجودی (تعدیل)', decrease: 'کاهش موجودی (ضایعات/تعدیل)' }

export function AdjustForm({ productId, mode: initial = 'consume', onClose }: { productId?: string; mode?: Mode; onClose: () => void }) {
  const { snap, svc } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const rows = productRows(snap).filter((r) => !r.p.archived)
  const [pid, setPid] = useState(productId ?? rows[0]?.p.id ?? '')
  const [mode, setMode] = useState<Mode>(initial)
  const [qty, setQty] = useState<number | null>(null)
  const [date, setDate] = useState<string | null>(todayIso())
  const [note, setNote] = useState('')
  const cur = rows.find((r) => r.p.id === pid)
  async function submit() {
    try {
      const q = qty ?? 0
      await svc.inventory.adjust({ productId: pid, qty: mode === 'increase' ? q : -q, type: mode === 'consume' ? 'consume' : 'adjust', date: date ?? '', note: note || undefined })
      toast.success('ثبت شد.')
      onClose()
    } catch (e) { handle(e) }
  }
  return (
    <Modal title={LABEL[mode]} onClose={onClose} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={submit} disabled={rows.length === 0}>ثبت</Button></>}>
      {rows.length === 0 ? <div className="alert warn">ابتدا کالا یا ماده اولیه تعریف کنید.</div> : (
        <div className="form-grid">
          <SelectField className="full" label="کالا / ماده" value={pid} onChange={(e) => { setPid(e.target.value); setQty(null) }} error={errors.productId}>
            {rows.map((r) => <option key={r.p.id} value={r.p.id}>{r.p.name} — موجودی: {formatQty(r.qty, r.p)}</option>)}
          </SelectField>
          <SelectField label="نوع عملیات" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
            {(Object.keys(LABEL) as Mode[]).map((m) => <option key={m} value={m}>{LABEL[m]}</option>)}
          </SelectField>
          <DateField label="تاریخ" required value={date} onChange={setDate} error={errors.date} />
          {cur && <QtyField key={cur.p.id} label="مقدار" value={qty} onChange={setQty} unit={cur.p.unit} unitName={unitLabel(cur.p)} error={errors.qty ?? errors.lines} help="مثلاً برای کیلوگرم می‌توانید ۲۵۰ گرم یا ۰٫۲۵ کیلو وارد کنید." />}
          <TextField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="full help">هزینه کاهش موجودی با میانگین موزون قیمت خرید محاسبه می‌شود و در گزارش سود، «مصرف/ضایعات» به‌حساب می‌آید.</div>
        </div>
      )}
    </Modal>
  )
}
