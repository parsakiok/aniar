import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { useData } from '../../app/context'
import { Button } from '../../components/ui/Button'
import { Empty, Tabs } from '../../components/ui/Misc'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/Form'
import { useToast } from '../../components/ui/Toast'
import { useFormErrors } from '../finance/forms'
import type { Category, CategoryKind } from '../../types'

const KINDS: { key: CategoryKind; label: string }[] = [
  { key: 'income', label: 'درآمد' }, { key: 'expense', label: 'هزینه' }, { key: 'product', label: 'کالا' }, { key: 'purchase', label: 'خرید' }, { key: 'business', label: 'کسب‌وکار' },
]
const COLORS = ['#3ddc84', '#2e9e5b', '#12a594', '#0090ff', '#3e63dd', '#8e4ec6', '#d6409f', '#e5484d', '#f76b15', '#ffb224', '#8b8d98']

export function CategoriesManager() {
  const { snap, svc } = useData()
  const toast = useToast()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [edit, setEdit] = useState<Category | 'new' | null>(null)
  const [del, setDel] = useState<Category | null>(null)
  const list = snap.categories.filter((c) => c.kind === kind).sort((a, b) => a.sort - b.sort)
  return (
    <div className="stack">
      <div className="row"><Tabs value={kind} onChange={setKind} items={KINDS} /><div className="spacer" /><Button variant="primary" onClick={() => setEdit('new')}><Plus size={16} />دسته‌بندی جدید</Button></div>
      {list.length === 0 ? <Empty icon={Tag} title="دسته‌بندی‌ای وجود ندارد" /> : (
        <div className="list">
          {list.map((c, i) => (
            <div className="list-item" key={c.id}>
              <i className="dot" style={{ background: c.color, width: 14, height: 14 }} /><strong>{c.name}</strong><span className="muted">{c.description}</span><div className="spacer" />
              <Button size="sm" variant="ghost" icon aria-label="بالا" disabled={i === 0} onClick={() => void svc.categories.move(c.id, -1)}><ArrowUp size={15} /></Button>
              <Button size="sm" variant="ghost" icon aria-label="پایین" disabled={i === list.length - 1} onClick={() => void svc.categories.move(c.id, 1)}><ArrowDown size={15} /></Button>
              <Button size="sm" variant="ghost" icon aria-label="ویرایش" onClick={() => setEdit(c)}><Pencil size={15} /></Button>
              <Button size="sm" variant="ghost" icon aria-label="حذف" onClick={() => setDel(c)}><Trash2 size={15} color="var(--danger)" /></Button>
            </div>))}
        </div>)}
      {edit && <CategoryForm kind={kind} cat={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
      {del && <ConfirmDialog danger title="حذف دسته‌بندی" confirmLabel="حذف" message={<>«{del.name}» حذف شود؟</>} onClose={() => setDel(null)}
        onConfirm={async () => { try { await svc.categories.remove(del.id); toast.success('حذف شد.') } catch (e) { toast.error(e instanceof Error ? e.message : 'خطا') } }} />}
    </div>
  )
}

function CategoryForm({ kind, cat, onClose }: { kind: CategoryKind; cat?: Category; onClose: () => void }) {
  const { svc } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const [name, setName] = useState(cat?.name ?? '')
  const [color, setColor] = useState(cat?.color ?? COLORS[0]!)
  const [description, setDescription] = useState(cat?.description ?? '')
  async function submit() {
    try {
      const input = { kind, name, color, description, sort: cat?.sort }
      if (cat) await svc.categories.update(cat.id, input)
      else await svc.categories.create(input)
      toast.success('ذخیره شد.')
      onClose()
    } catch (e) { handle(e) }
  }
  return (
    <Modal size="narrow" title={cat ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'} onClose={onClose} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={submit}>ذخیره</Button></>}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField label="نام" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <div className="field"><span className="lbl">رنگ</span><div className="swatches">{COLORS.map((c) => <button type="button" key={c} aria-label={c} className={`swatch ${c === color ? 'sel' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />)}</div></div>
        <TextField label="توضیحات" value={description} onChange={(e) => setDescription(e.target.value)} />
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
