import { useRef, useState } from 'react'
import { Cloud, Download, KeyRound, ShieldAlert, Upload, Users } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Card, Tabs } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { CheckField, SelectField, TextField } from '../../components/ui/Form'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { todayIso } from '../../lib/jalali'
import { CategoriesManager } from './CategoriesManager'
import { useFormErrors } from '../finance/forms'
import type { Settings } from '../../types'

type Tab = 'profile' | 'general' | 'finance' | 'notify' | 'categories' | 'data' | 'future'

export default function SettingsPage() {
  const { snap, svc } = useData()
  const [tab, setTab] = useState<Tab>('profile')
  const toast = useToast()
  const { errors, handle, setErrors } = useFormErrors()
  const s = snap.settings
  const [name, setName] = useState(s.businessName)
  const [owner, setOwner] = useState(s.ownerName)
  const [tax, setTax] = useState(String(s.taxRate))
  const file = useRef<HTMLInputElement>(null)
  const restoreRef = useRef<HTMLInputElement>(null)
  const [restoreText, setRestoreText] = useState<string | null>(null)
  const [reset, setReset] = useState(false)
  const [resetWord, setResetWord] = useState('')

  const save = async (patch: Partial<Settings>, msg = 'ذخیره شد.') => {
    try { setErrors({}); await svc.settings.save(patch); toast.success(msg) } catch (e) { handle(e) }
  }
  const onLogo = (f: File | undefined) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return toast.error('فقط فایل تصویر انتخاب کنید.')
    const r = new FileReader()
    r.onload = () => void save({ logo: String(r.result) }, 'لوگو ذخیره شد.')
    r.readAsDataURL(f)
  }
  const N = s.notify
  return (
    <>
      <PageHeader title="تنظیمات" subtitle={svc.provider.storageNote} />
      <div className="row" style={{ marginBottom: 16 }}><Tabs value={tab} onChange={setTab} items={[
        { key: 'profile', label: 'پروفایل و کسب‌وکار' }, { key: 'general', label: 'نمایش' }, { key: 'finance', label: 'مالی' }, { key: 'notify', label: 'اعلان‌ها' },
        { key: 'categories', label: 'دسته‌بندی‌ها' }, { key: 'data', label: 'داده و پشتیبان' }, { key: 'future', label: 'حساب کاربری و اشتراک' }]} /></div>

      {tab === 'profile' && (
        <Card title="اطلاعات کسب‌وکار">
          <div className="form-grid">
            <TextField label="نام کسب‌وکار" value={name} onChange={(e) => setName(e.target.value)} error={errors.businessName} />
            <TextField label="نام مالک / مدیر" value={owner} onChange={(e) => setOwner(e.target.value)} />
            <div className="field full"><span className="lbl">لوگو</span>
              <div className="row">{s.logo ? <img src={s.logo} alt="لوگو" style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 10, background: 'var(--surface-2)' }} /> : <span className="muted">لوگویی انتخاب نشده</span>}
                <Button size="sm" onClick={() => file.current?.click()}><Upload size={14} />انتخاب تصویر</Button>{s.logo && <Button size="sm" variant="danger" onClick={() => void save({ logo: '' }, 'لوگو حذف شد.')}>حذف</Button>}
                <input ref={file} type="file" accept="image/*" hidden onChange={(e) => onLogo(e.target.files?.[0])} /></div>
              {errors.logo && <span className="err">{errors.logo}</span>}
            </div>
          </div>
          <div className="row" style={{ marginTop: 16 }}><Button variant="primary" onClick={() => void save({ businessName: name, ownerName: owner })}>ذخیره</Button></div>
        </Card>)}

      {tab === 'general' && (
        <Card title="نمایش">
          <div className="form-grid">
            <SelectField label="واحد پول نمایش" value={s.currency} onChange={(e) => void save({ currency: e.target.value as Settings['currency'] })} help="مبالغ داخلی به تومان ذخیره می‌شوند؛ ریال فقط نمایش ×۱۰ است.">
              <option value="toman">تومان</option><option value="rial">ریال</option></SelectField>
            <SelectField label="پوسته" value={s.theme} onChange={(e) => void save({ theme: e.target.value as Settings['theme'] })}><option value="dark">تیره</option><option value="light">روشن</option></SelectField>
            <div className="field"><span className="lbl">تقویم و قالب تاریخ</span><div className="alert info">تقویم شمسی — قالب ۱۴۰۵/۰۹/۱۰</div></div>
          </div>
        </Card>)}

      {tab === 'finance' && (
        <Card title="تنظیمات مالی">
          <div className="stack">
            <CheckField label="مالیات بر ارزش افزوده در فروش فعال باشد" checked={s.taxEnabled} onChange={(v) => void save({ taxEnabled: v })} />
            {s.taxEnabled && <div className="row"><div style={{ width: 160 }}><TextField label="نرخ مالیات (٪)" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} error={errors.taxRate} /></div><Button style={{ marginTop: 22 }} onClick={() => void save({ taxRate: Number(tax) })}>ثبت نرخ</Button></div>}
            <CheckField label="اجازه موجودی منفی برای کالا" checked={s.allowNegativeStock} onChange={(v) => void save({ allowNegativeStock: v })} help="در حالت پیش‌فرض فروش بیش از موجودی مسدود است." />
            <CheckField label="اجازه موجودی منفی برای حساب‌ها" checked={s.allowNegativeAccounts} onChange={(v) => void save({ allowNegativeAccounts: v })} help="در حالت پیش‌فرض برداشت بیش از موجودی حساب مسدود است." />
          </div>
        </Card>)}

      {tab === 'notify' && (
        <Card title="اعلان‌ها">
          <div className="stack">
            <CheckField label="کم‌موجودی کالا" checked={N.lowStock} onChange={(v) => void save({ notify: { ...N, lowStock: v } })} />
            <CheckField label="سررسید بدهی و طلب" checked={N.debtsDue} onChange={(v) => void save({ notify: { ...N, debtsDue: v } })} />
            <CheckField label="فروش‌های اخیر" checked={N.sales} onChange={(v) => void save({ notify: { ...N, sales: v } })} />
            <CheckField label="خریدهای اخیر" checked={N.purchases} onChange={(v) => void save({ notify: { ...N, purchases: v } })} />
            <CheckField label="تراکنش‌های اخیر" checked={N.transactions} onChange={(v) => void save({ notify: { ...N, transactions: v } })} />
          </div>
        </Card>)}

      {tab === 'categories' && <Card title="مدیریت دسته‌بندی‌ها"><CategoriesManager /></Card>}

      {tab === 'data' && (
        <div className="stack">
          <div className="alert warn"><ShieldAlert size={16} style={{ verticalAlign: 'middle' }} /> داده‌های فعلی فقط در حافظه همین مرورگر ذخیره می‌شوند و با پاک‌کردن اطلاعات مرورگر از بین می‌روند. مرتب پشتیبان بگیرید.</div>
          <Card title="پشتیبان‌گیری و بازیابی">
            <div className="row">
              <Button variant="primary" onClick={() => void svc.backup.download(todayIso()).then(() => toast.success('فایل پشتیبان دانلود شد.'))}><Download size={16} />دانلود پشتیبان (JSON)</Button>
              <Button onClick={() => restoreRef.current?.click()}><Upload size={16} />بازیابی از فایل</Button>
              <input ref={restoreRef} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setRestoreText(await f.text()) }} />
            </div>
            <p className="muted" style={{ marginBottom: 0 }}>بازیابی، تمام داده‌های فعلی را با محتوای فایل جایگزین می‌کند.</p>
          </Card>
          <Card title="پاک‌سازی کامل"><p className="muted" style={{ marginTop: 0 }}>همه حساب‌ها، تراکنش‌ها، کالاها و فاکتورها حذف می‌شود. این کار برگشت‌پذیر نیست (پیش از آن پشتیبان بگیرید).</p><Button variant="danger" onClick={() => setReset(true)}>پاک‌سازی همه داده‌ها</Button></Card>
        </div>)}

      {tab === 'future' && (
        <div className="stack">
          <div className="alert info">این بخش‌ها هنوز فعال نیستند و به اتصال دیتابیس (Supabase) نیاز دارند. فقط معماری آن‌ها آماده شده است.</div>
          <div className="grid cols-3">
            {[{ i: KeyRound, t: 'ورود و ثبت‌نام', d: 'ورود، خروج، بازیابی رمز، نشست و مسیرهای محافظت‌شده' }, { i: Users, t: 'کاربران، نقش‌ها و چند کسب‌وکار', d: 'مالک، مدیر، حسابدار، کارمند و جداسازی داده‌ی هر کسب‌وکار' }, { i: Cloud, t: 'اشتراک، لایسنس و همگام‌سازی ابری', d: 'نسخه رایگان/حرفه‌ای و محدودیت کاربر/کسب‌وکار' }].map((x) => (
              <div className="card stack" key={x.t} style={{ opacity: .75 }}><x.i size={22} color="var(--accent)" /><strong>{x.t}</strong><span className="muted">{x.d}</span><Button disabled>به‌زودی</Button></div>))}
          </div>
        </div>)}

      {restoreText !== null && <ConfirmDialog danger title="بازیابی از پشتیبان" confirmLabel="جایگزین کن" message="تمام داده‌های فعلی با محتوای فایل جایگزین می‌شوند. ادامه می‌دهید؟" onClose={() => setRestoreText(null)}
        onConfirm={async () => { try { await svc.backup.restore(restoreText); toast.success('داده‌ها بازیابی شد.') } catch (e) { toast.error(e instanceof Error ? e.message : 'خطا در بازیابی') } }} />}
      {reset && (
        <Modal size="narrow" title="پاک‌سازی کامل" onClose={() => { setReset(false); setResetWord('') }}
          footer={<><Button onClick={() => { setReset(false); setResetWord('') }}>انصراف</Button><Button variant="dangerSolid" disabled={resetWord !== 'پاک'} onClick={async () => { await svc.backup.reset(); setReset(false); setResetWord(''); toast.success('همه داده‌ها پاک شد.') }}>پاک‌سازی</Button></>}>
          <TextField label="برای تأیید، کلمه «پاک» را بنویسید" value={resetWord} onChange={(e) => setResetWord(e.target.value)} />
        </Modal>)}
    </>
  )
}
