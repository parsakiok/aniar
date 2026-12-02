import { useMemo, useState } from 'react'
import { BarChart3, Download, Printer } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, StatCard, Empty } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { SelectField } from '../../components/ui/Form'
import { toCsv, downloadText } from '../../lib/csv'
import { todayIso, formatJalali } from '../../lib/jalali'
import { formatNumber } from '../../lib/money'
import { toPersianDigits } from '../../lib/digits'
import { usePeriodFilter } from '../common/PeriodFilter'
import { REPORT_LABEL, buildReport, type ReportKey } from './builders'

export default function ReportsPage() {
  const { snap, money } = useData()
  const cur = snap.settings.currency
  const [key, setKey] = useState<ReportKey>('profit')
  const { period, ui } = usePeriodFilter('month')
  const [categoryId, setCategory] = useState('')
  const [accountId, setAccount] = useState('')
  const [productId, setProduct] = useState('')
  const [customerId, setCustomer] = useState('')
  const [supplierId, setSupplier] = useState('')
  const report = useMemo(() => buildReport(key, snap, { period, categoryId, accountId, productId, customerId, supplierId }), [key, snap, period, categoryId, accountId, productId, customerId, supplierId])

  const exportCsv = () => {
    const mult = cur === 'rial' ? 10 : 1
    const rows = report.rows.map((r) => r.map((v, i) => (report.columns[i]?.type === 'money' ? Number(v) * mult : v)))
    const head = report.columns.map((c) => (c.type === 'money' ? `${c.label} (${cur === 'rial' ? 'ریال' : 'تومان'})` : c.label))
    downloadText(`anyar-${key}-${todayIso()}.csv`, toCsv(head, rows))
  }
  const cell = (v: string | number, t: string) => (t === 'money' ? money(Number(v), false) : t === 'num' ? toPersianDigits(v) : String(v))
  const showCat = ['income', 'expense', 'transactions', 'inventory', 'lowstock'].includes(key)
  const showAcc = ['income', 'expense', 'transactions', 'accounts'].includes(key)
  const showProd = ['sales', 'purchases', 'inventory', 'lowstock'].includes(key)
  const catKind = ['inventory', 'lowstock'].includes(key) ? 'product' : key === 'income' ? 'income' : 'expense'
  const noPeriod = ['inventory', 'lowstock', 'accounts', 'receivables', 'payables'].includes(key)

  return (
    <>
      <PageHeader title="گزارش‌ها" subtitle="خروجی CSV (قابل‌باز در اکسل) و چاپ / ذخیره PDF"
        actions={<><Button onClick={exportCsv} disabled={report.rows.length === 0}><Download size={16} />خروجی CSV</Button><Button onClick={() => window.print()}><Printer size={16} />چاپ / PDF</Button></>} />
      <div className="toolbar no-print">
        <SelectField label="نوع گزارش" value={key} onChange={(e) => setKey(e.target.value as ReportKey)}>{(Object.keys(REPORT_LABEL) as ReportKey[]).map((k) => <option key={k} value={k}>{REPORT_LABEL[k]}</option>)}</SelectField>
        {!noPeriod && ui}
        {showCat && <SelectField label="دسته‌بندی" value={categoryId} onChange={(e) => setCategory(e.target.value)}><option value="">همه</option>{snap.categories.filter((c) => c.kind === catKind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>}
        {showAcc && <SelectField label="حساب" value={accountId} onChange={(e) => setAccount(e.target.value)}><option value="">همه</option>{snap.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</SelectField>}
        {showProd && <SelectField label="کالا" value={productId} onChange={(e) => setProduct(e.target.value)}><option value="">همه</option>{snap.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>}
        {['sales', 'receivables'].includes(key) && <SelectField label="مشتری" value={customerId} onChange={(e) => setCustomer(e.target.value)}><option value="">همه</option>{snap.parties.filter((p) => p.kind === 'customer').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>}
        {['purchases', 'payables'].includes(key) && <SelectField label="تأمین‌کننده" value={supplierId} onChange={(e) => setSupplier(e.target.value)}><option value="">همه</option>{snap.parties.filter((p) => p.kind === 'supplier').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>}
      </div>
      <div className="stack">
        <div className="muted">
          <strong style={{ color: 'var(--text)' }}>{snap.settings.businessName}</strong> — {report.title}
          {period && !noPeriod && <> — از {formatJalali(period.from)} تا {formatJalali(period.to)}</>}
        </div>
        <div className="grid stats">{report.summary.map((x) => <StatCard key={x.label} label={x.label} value={x.money ? money(x.value) : formatNumber(x.value)} tone={x.money && x.value < 0 ? 'neg' : undefined} />)}</div>
        <div className="card flush">
          {report.rows.length === 0 ? <Empty icon={BarChart3} title="داده‌ای برای این گزارش نیست" text="بازه زمانی یا فیلترها را تغییر دهید." /> : (
            <div className="table-wrap"><table className="table"><thead><tr>{report.columns.map((c) => <th key={c.label} className={c.type === 'text' ? '' : 'end'}>{c.label}</th>)}</tr></thead>
              <tbody>{report.rows.map((r, i) => <tr key={i}>{r.map((v, j) => { const c = report.columns[j]!; return <td key={j} data-label={c.label} className={`${c.type === 'text' ? '' : 'end num'} ${c.type === 'money' && Number(v) < 0 ? 'neg' : ''}`}>{cell(v, c.type)}</td> })}</tr>)}</tbody></table></div>
          )}
        </div>
        {key === 'profit' && <p className="muted" style={{ fontSize: '.8rem' }}>روش محاسبه: سود خالص = (فروش خالص − بهای تمام‌شده) + سایر درآمدها − هزینه‌های عملیاتی − مصرف/ضایعات موجودی. خرید کالا هزینه نیست و انتقال بین حساب‌ها درآمد یا هزینه حساب نمی‌شود.</p>}
      </div>
    </>
  )
}
