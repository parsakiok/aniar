import { useState } from 'react'
import { useData } from '../../app/context'
import { Modal } from '../../components/ui/Modal'
import { Button } from '../../components/ui/Button'
import { DateField, MoneyField, SelectField, TextAreaField, TextField } from '../../components/ui/Form'
import { useToast } from '../../components/ui/Toast'
import { nowTime, todayIso } from '../../lib/jalali'
import { ValidationError } from '../../lib/validation'
import type { Account, AccountType, PaymentMethod, Transaction } from '../../types'

export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: 'نقدی', card: 'کارت', transfer: 'انتقال بانکی', online: 'آنلاین', other: 'سایر' }
export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = { cash: 'صندوق / نقد', bank: 'بانک', card: 'کارت', wallet: 'کیف پول', business: 'حساب کسب‌وکار', personal: 'حساب شخصی' }

export function useFormErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const toast = useToast()
  const handle = (e: unknown) => {
    if (e instanceof ValidationError) {
      setErrors(e.errors)
      if (e.errors._) toast.error(e.errors._)
    } else toast.error(e instanceof Error ? e.message : 'خطای ناشناخته')
  }
  return { errors, setErrors, handle }
}

export function TxForm({ kind, tx, onClose }: { kind: 'income' | 'expense'; tx?: Transaction; onClose: () => void }) {
  const { snap, svc } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const accounts = snap.accounts.filter((a) => !a.archived || a.id === tx?.accountId)
  const cats = snap.categories.filter((c) => c.kind === kind).sort((a, b) => a.sort - b.sort)
  const [title, setTitle] = useState(tx?.title ?? '')
  const [amount, setAmount] = useState<number | null>(tx?.amount ?? null)
  const [date, setDate] = useState<string | null>(tx?.date ?? todayIso())
  const [time, setTime] = useState(tx?.time ?? nowTime())
  const [accountId, setAccountId] = useState(tx?.accountId ?? accounts[0]?.id ?? '')
  const [categoryId, setCategoryId] = useState(tx?.categoryId ?? '')
  const [method, setMethod] = useState<PaymentMethod>(tx?.method ?? 'cash')
  const [note, setNote] = useState(tx?.note ?? '')
  const [busy, setBusy] = useState(false)
  const isIncome = kind === 'income'

  async function submit() {
    setBusy(true)
    try {
      const input = { kind, title, amount: amount ?? 0, date: date ?? '', time, accountId, categoryId: categoryId || null, method, note }
      if (tx) await svc.transactions.update(tx.id, input)
      else await svc.transactions.create(input)
      toast.success(tx ? 'تغییرات ذخیره شد.' : isIncome ? 'درآمد ثبت شد.' : 'هزینه ثبت شد.')
      onClose()
    } catch (e) {
      handle(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={`${tx ? 'ویرایش' : 'ثبت'} ${isIncome ? 'درآمد' : 'هزینه'}`} onClose={onClose}
      footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" disabled={busy} onClick={submit}>ذخیره</Button></>}>
      {accounts.length === 0 ? (
        <div className="alert warn">برای ثبت تراکنش ابتدا یک حساب (مثلاً «صندوق») بسازید. از صفحه «حساب‌ها» اقدام کنید.</div>
      ) : (
        <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void submit() }}>
          <TextField className="full" label="عنوان" required value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder={isIncome ? 'مثلاً: فروش متفرقه' : 'مثلاً: قبض برق'} />
          <MoneyField label="مبلغ" required value={amount} onChange={setAmount} currency={snap.settings.currency} error={errors.amount} />
          <SelectField label={isIncome ? 'حساب مقصد' : 'حساب پرداخت‌کننده'} value={accountId} onChange={(e) => setAccountId(e.target.value)} error={errors.accountId}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </SelectField>
          <DateField label="تاریخ" required value={date} onChange={setDate} error={errors.date} />
          <TextField label="ساعت" type="time" dir="ltr" value={time} onChange={(e) => setTime(e.target.value)} error={errors.time} />
          <SelectField label="دسته‌بندی" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} error={errors.categoryId}>
            <option value="">بدون دسته‌بندی</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
          <SelectField label="روش پرداخت" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
          </SelectField>
          <TextAreaField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" hidden />
        </form>
      )}
    </Modal>
  )
}

export function TransferForm({ onClose, fromId }: { onClose: () => void; fromId?: string }) {
  const { snap, svc } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const accounts = snap.accounts.filter((a) => !a.archived)
  const [from, setFrom] = useState(fromId ?? accounts[0]?.id ?? '')
  const [to, setTo] = useState(accounts.find((a) => a.id !== (fromId ?? accounts[0]?.id))?.id ?? '')
  const [amount, setAmount] = useState<number | null>(null)
  const [date, setDate] = useState<string | null>(todayIso())
  const [note, setNote] = useState('')
  async function submit() {
    try {
      await svc.transactions.transfer({ amount: amount ?? 0, date: date ?? '', time: nowTime(), fromAccountId: from, toAccountId: to, note })
      toast.success('انتقال وجه ثبت شد.')
      onClose()
    } catch (e) {
      handle(e)
    }
  }
  return (
    <Modal title="انتقال وجه بین حساب‌ها" onClose={onClose} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={submit}>انتقال</Button></>}>
      {accounts.length < 2 ? (
        <div className="alert warn">برای انتقال وجه حداقل به دو حساب نیاز دارید.</div>
      ) : (
        <div className="form-grid">
          <SelectField label="از حساب" value={from} onChange={(e) => setFrom(e.target.value)} error={errors.fromAccountId}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</SelectField>
          <SelectField label="به حساب" value={to} onChange={(e) => setTo(e.target.value)} error={errors.toAccountId}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</SelectField>
          <MoneyField label="مبلغ" required value={amount} onChange={setAmount} currency={snap.settings.currency} error={errors.amount} />
          <DateField label="تاریخ" required value={date} onChange={setDate} error={errors.date} />
          <TextAreaField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="full help">انتقال بین حساب‌ها نه درآمد حساب می‌شود و نه هزینه.</div>
        </div>
      )}
    </Modal>
  )
}

export function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { snap, svc } = useData()
  const toast = useToast()
  const { errors, handle } = useFormErrors()
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'cash')
  const [opening, setOpening] = useState<number | null>(account?.openingBalance ?? 0)
  const [note, setNote] = useState(account?.note ?? '')
  async function submit() {
    try {
      const input = { name, type, openingBalance: opening ?? 0, note }
      if (account) await svc.accounts.update(account.id, input)
      else await svc.accounts.create(input)
      toast.success('حساب ذخیره شد.')
      onClose()
    } catch (e) {
      handle(e)
    }
  }
  return (
    <Modal title={account ? 'ویرایش حساب' : 'حساب جدید'} onClose={onClose} footer={<><Button onClick={onClose}>انصراف</Button><Button variant="primary" onClick={submit}>ذخیره</Button></>}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <TextField label="نام حساب" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="مثلاً: صندوق فروشگاه" />
        <SelectField label="نوع حساب" value={type} onChange={(e) => setType(e.target.value as AccountType)}>{(Object.keys(ACCOUNT_TYPE_LABEL) as AccountType[]).map((t) => <option key={t} value={t}>{ACCOUNT_TYPE_LABEL[t]}</option>)}</SelectField>
        <MoneyField label="موجودی اولیه" value={opening} onChange={setOpening} currency={snap.settings.currency} error={errors.openingBalance} help="موجودی حساب در لحظه شروع استفاده از انیار" />
        <TextAreaField className="full" label="توضیحات" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
