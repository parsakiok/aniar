import { useState } from 'react'
import { useData } from '../../app/context'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { MoneyField, QtyField, SelectField, TextAreaField, TextField } from '../../components/ui/Form'
import { useToast } from '../../components/ui/Toast'
import { todayIso } from '../../lib/jalali'
import { UNITS } from '../../lib/units'
import { stockByProduct } from '../../domain/inventory'
import { useFormErrors } from '../finance/forms'
import type { ItemKind, Product, UnitKey } from '../../types'

export function ItemForm({ kind, item, onClose }: { kind: ItemKind; item?: Product; onClose: () => void }) {
  const { snap, svc } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const [name, setName] = useState(item?.name ?? '')
  const [sku, setSku] = useState(item?.sku ?? '')
  const [barcode, setBarcode] = useState(item?.barcode ?? '')
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? '')
  const [unit, setUnit] = useState<UnitKey>(item?.unit ?? (kind === 'material' ? 'kg' : 'piece'))
  const [customUnit, setCustomUnit] = useState(item?.customUnit ?? '')
  const [minStock, setMinStock] = useState<number | null>(item?.minStock ?? 0)
  const [buyPrice, setBuyPrice] = useState<number | null>(item?.buyPrice ?? null)
  const [sellPrice, setSellPrice] = useState<number | null>(item?.sellPrice ?? null)
  const [openingQty, setOpeningQty] = useState<number | null>(0)
  const [note, setNote] = useState(item?.note ?? '')
  const unitName = unit === 'custom' ? customUnit || 'واحد' : UNITS[unit].label
  const hasMovements = !!item && (stockByProduct(snap.movements).get(item.id) !== undefined)
  const cur = snap.settings.currency
  async function submit() {
    try {
      const input = { kind, name, sku, barcode, categoryId: categoryId || null, unit, customUnit, minStock: minStock ?? 0, buyPrice: buyPrice ?? 0, sellPrice: sellPrice ?? 0, openingQty: item ? undefined : openingQty ?? 0, note }
      if (item) await svc.inventory.update(item.id, input)
      else await svc.inventory.create(input, todayIso())
      toast.success('ذخیره شد.')
      onClose()
    } catch (e) { handle(e) }
  }
  return (
    <Modal size="wide" title={`${item ? 'ویرایش' : 'افزودن'} ${kind === 'material' ? 'ماده اولیه' : 'کالا'}`} onClose={onClose} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={submit}>ذخیره</Button></>}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField label="نام" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <TextField label="کد کالا" dir="ltr" value={sku} onChange={(e) => setSku(e.target.value)} error={errors.sku} />
        <SelectField label="دسته‌بندی" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">بدون دسته‌بندی</option>{snap.categories.filter((c) => c.kind === 'product').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <TextField label="بارکد" dir="ltr" value={barcode} onChange={(e) => setBarcode(e.target.value)} help="برای اتصال اسکنر در نسخه‌های بعد" />
        <SelectField label="واحد اندازه‌گیری" value={unit} onChange={(e) => setUnit(e.target.value as UnitKey)} error={errors.unit}>
          {(Object.keys(UNITS) as UnitKey[]).filter((u) => !['g', 'ml'].includes(u) || unit === u).map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}
        </SelectField>
        {unit === 'custom' ? <TextField label="نام واحد اختصاصی" value={customUnit} onChange={(e) => setCustomUnit(e.target.value)} error={errors.customUnit} /> : <div />}
        <MoneyField label={`قیمت خرید (هر ${unitName})`} value={buyPrice} onChange={setBuyPrice} currency={cur} error={errors.buyPrice} />
        <MoneyField label={`قیمت فروش (هر ${unitName})`} value={sellPrice} onChange={setSellPrice} currency={cur} error={errors.sellPrice} />
        <QtyField label="حداقل موجودی (هشدار)" value={minStock} onChange={setMinStock} unit={unit} unitName={unitName} error={errors.minStock} />
        {!item ? <QtyField label="موجودی اولیه" value={openingQty} onChange={setOpeningQty} unit={unit} unitName={unitName} error={errors.openingQty} help="ارزش آن با قیمت خرید محاسبه می‌شود" />
          : <div className="help" style={{ alignSelf: 'end' }}>{hasMovements ? 'موجودی را از «تعدیل موجودی» یا خرید/فروش تغییر دهید.' : ''}</div>}
        <TextAreaField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
