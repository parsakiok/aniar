import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowLeftRight, Banknote, Boxes, Coins, HandCoins, Package, Receipt, ShoppingBasket, ShoppingCart, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, StatCard, Card, Empty, Badge } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { accountBalance } from '../../domain/ledger'
import { dailySeries, profitSummary, resolvePeriod } from '../../domain/reports'
import { openInvoices, partyBalance } from '../../domain/parties'
import { addDays, formatJalali, todayIso, toJalali } from '../../lib/jalali'
import { toPersianDigits } from '../../lib/digits'
import { productRows } from '../inventory/stock'
import { formatQty } from '../../lib/units'
import { formatNumber } from '../../lib/money'

const tick = (iso: string) => { const [y, m, d] = iso.split('-').map(Number) as [number, number, number]; const j = toJalali(y, m, d); return toPersianDigits(`${j.jm}/${j.jd}`) }

export default function DashboardPage() {
  const { snap, money } = useData()
  const nav = useNavigate()
  const today = todayIso()
  const t = useMemo(() => profitSummary(snap, { from: today, to: today }), [snap, today])
  const series = useMemo(() => dailySeries(snap, addDays(today, -13), 14), [snap, today])
  const wk = useMemo(() => { const w = resolvePeriod('week', today); const prev = { from: addDays(w.from, -7), to: addDays(w.from, -1) }; return [{ name: 'هفته قبل', ...pick(profitSummary(snap, prev)) }, { name: 'این هفته', ...pick(profitSummary(snap, w)) }] }, [snap, today])
  const mo = useMemo(() => { const m = resolvePeriod('month', today); const p = resolvePeriod('prevMonth', today); return [{ name: 'ماه قبل', ...pick(profitSummary(snap, p)) }, { name: 'این ماه', ...pick(profitSummary(snap, m)) }] }, [snap, today])
  const cash = snap.accounts.filter((a) => !a.archived && a.type === 'cash').reduce((s, a) => s + accountBalance(a, snap.transactions), 0)
  const accounts = snap.accounts.filter((a) => !a.archived && a.type !== 'cash').reduce((s, a) => s + accountBalance(a, snap.transactions), 0)
  const rows = useMemo(() => productRows(snap).filter((r) => !r.p.archived), [snap])
  const stockValue = rows.reduce((s, r) => s + r.value, 0)
  const low = rows.filter((r) => r.level === 'low' || (r.level === 'out' && r.p.minStock > 0))
  const recvable = snap.parties.filter((p) => p.kind === 'customer').reduce((s, p) => s + Math.max(0, partyBalance(p, snap.sales, snap.purchases, snap.transactions).balance), 0)
  const payable = snap.parties.filter((p) => p.kind === 'supplier').reduce((s, p) => s + Math.max(0, partyBalance(p, snap.sales, snap.purchases, snap.transactions).balance), 0)
  const overdue = openInvoices('sale', snap.sales, snap.transactions).filter((i) => i.dueDate && i.dueDate < today).length
  const lastTx = [...snap.transactions].filter((x) => ['income', 'expense', 'transfer'].includes(x.kind)).sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1)).slice(0, 5)
  const lastSales = [...snap.sales].sort((a, b) => b.number - a.number).slice(0, 5)
  const lastPur = [...snap.purchases].sort((a, b) => b.number - a.number).slice(0, 5)
  const empty = snap.accounts.length === 0 && snap.products.length === 0

  const chartMoney = (v: unknown) => formatNumber(Number(v) * (snap.settings.currency === 'rial' ? 10 : 1), 0)
  return (
    <>
      <PageHeader title={`سلام، ${snap.settings.businessName}`} subtitle="خلاصه وضعیت کسب‌وکار شما" />
      {empty && (
        <div className="card" style={{ marginBottom: 14 }}>
          <Empty icon={Coins} title="برای شروع، سه قدم ساده" text="۱) یک حساب بسازید (مثلاً صندوق) ۲) کالاها یا مواد اولیه را تعریف کنید ۳) اولین فروش یا هزینه را ثبت کنید. داشبورد با داده‌های واقعی شما پر می‌شود."
            action={<div className="row"><Button variant="primary" onClick={() => nav('/accounts')}>ساخت حساب</Button><Button onClick={() => nav('/products')}>تعریف کالا</Button></div>} />
        </div>)}
      <Card title="اقدام سریع" className="no-print">
        <div className="row">
          <Button variant="primary" onClick={() => nav('/sales')}><ShoppingCart size={16} />ثبت فروش</Button>
          <Button onClick={() => nav('/purchases')}><ShoppingBasket size={16} />ثبت خرید</Button>
          <Button onClick={() => nav('/income')}><TrendingUp size={16} />ثبت درآمد</Button>
          <Button onClick={() => nav('/expenses')}><TrendingDown size={16} />ثبت هزینه</Button>
          <Button onClick={() => nav('/products')}><Package size={16} />افزودن کالا</Button>
          <Button onClick={() => nav('/transactions')}><ArrowLeftRight size={16} />انتقال وجه</Button>
        </div>
      </Card>
      <h3 style={{ margin: '20px 0 10px' }}>امروز</h3>
      <div className="grid stats">
        <StatCard icon={TrendingUp} label="درآمد امروز" value={money(t.totalIncome)} tone="pos" hint="فروش خالص + سایر درآمدها" />
        <StatCard icon={TrendingDown} label="هزینه امروز" value={money(t.totalExpense)} tone={t.totalExpense ? 'neg' : undefined} />
        <StatCard icon={Coins} label="سود امروز" value={money(t.netProfit)} tone={t.netProfit < 0 ? 'neg' : 'pos'} />
        <StatCard icon={ShoppingCart} label="فروش امروز" value={money(t.salesRevenue)} />
        <StatCard icon={Receipt} label="تعداد تراکنش‌ها" value={toPersianDigits(t.txCount)} />
      </div>
      <h3 style={{ margin: '20px 0 10px' }}>وضعیت کلی</h3>
      <div className="grid stats">
        <StatCard icon={Banknote} label="موجودی صندوق" value={money(cash)} />
        <StatCard icon={Wallet} label="موجودی سایر حساب‌ها" value={money(accounts)} />
        <StatCard icon={Boxes} label="ارزش موجودی کالا" value={money(stockValue)} />
        <StatCard icon={HandCoins} label="طلب از مشتریان" value={money(recvable)} tone={recvable ? 'warn' : undefined} hint={overdue ? `${toPersianDigits(overdue)} فاکتور دیرکرد` : undefined} />
        <StatCard icon={HandCoins} label="بدهی به تأمین‌کنندگان" value={money(payable)} tone={payable ? 'neg' : undefined} />
        <StatCard icon={AlertTriangle} label="کالاهای کم‌موجود" value={toPersianDigits(low.length)} tone={low.length ? 'warn' : undefined} />
      </div>
      <div className="grid cols-2" style={{ marginTop: 20 }}>
        <Card title="روند ۱۴ روز اخیر">
          <div className="chart-box"><ResponsiveContainer><AreaChart data={series} margin={{ left: 0, right: 8, top: 8 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="date" tickFormatter={tick} stroke="var(--muted)" fontSize={11} /><YAxis tickFormatter={chartMoney} stroke="var(--muted)" fontSize={11} width={64} orientation="right" />
            <Tooltip formatter={(v) => chartMoney(v)} labelFormatter={(l) => formatJalali(String(l))} contentStyle={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, direction: 'rtl' }} /><Legend />
            <Area name="درآمد" dataKey="income" stroke="#3ddc84" fill="#3ddc8433" /><Area name="هزینه" dataKey="expense" stroke="#f2555a" fill="#f2555a22" /><Area name="سود" dataKey="profit" stroke="#0090ff" fill="#0090ff22" /></AreaChart></ResponsiveContainer></div>
        </Card>
        <Card title="فروش روزانه">
          <div className="chart-box"><ResponsiveContainer><BarChart data={series} margin={{ left: 0, right: 8, top: 8 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="date" tickFormatter={tick} stroke="var(--muted)" fontSize={11} /><YAxis tickFormatter={chartMoney} stroke="var(--muted)" fontSize={11} width={64} orientation="right" />
            <Tooltip formatter={(v) => chartMoney(v)} labelFormatter={(l) => formatJalali(String(l))} contentStyle={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, direction: 'rtl' }} /><Bar name="فروش" dataKey="sales" fill="#2e9e5b" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Card>
        <Card title="مقایسه هفته"><Compare data={wk} fmt={chartMoney} /></Card>
        <Card title="مقایسه ماه"><Compare data={mo} fmt={chartMoney} /></Card>
      </div>
      <div className="grid cols-2" style={{ marginTop: 14 }}>
        <Card title="آخرین تراکنش‌ها" actions={<Link to="/transactions" className="muted">همه</Link>}>
          {lastTx.length === 0 ? <p className="muted">هنوز تراکنشی ثبت نشده.</p> : <div className="list">{lastTx.map((x) => <div className="list-item" key={x.id}><div><strong>{x.title}</strong><div className="muted" style={{ fontSize: '.76rem' }}>{formatJalali(x.date)}</div></div><div className="spacer" /><strong className={`num ${x.kind === 'income' ? 'pos' : x.kind === 'expense' ? 'neg' : ''}`}>{money(x.amount)}</strong></div>)}</div>}
        </Card>
        <Card title="هشدار موجودی" actions={<Link to="/inventory" className="muted">انبار</Link>}>
          {low.length === 0 ? <p className="muted">همه اقلام در وضعیت مناسب‌اند.</p> : <div className="list">{low.slice(0, 6).map((r) => <div className="list-item" key={r.p.id}><strong>{r.p.name}</strong><div className="spacer" /><span className="num muted">{formatQty(r.qty, r.p)}</span><Badge tone={r.level === 'out' ? 'danger' : 'warning'}>{r.level === 'out' ? 'تمام شده' : 'کم‌موجود'}</Badge></div>)}</div>}
        </Card>
        <Card title="آخرین فروش‌ها" actions={<Link to="/sales" className="muted">همه</Link>}>
          {lastSales.length === 0 ? <p className="muted">فروشی ثبت نشده.</p> : <div className="list">{lastSales.map((x) => <div className="list-item" key={x.id}><span className="num">#{toPersianDigits(x.number)}</span><span className="muted num">{formatJalali(x.date)}</span><div className="spacer" /><strong className="num">{money(x.total)}</strong></div>)}</div>}
        </Card>
        <Card title="آخرین خریدها" actions={<Link to="/purchases" className="muted">همه</Link>}>
          {lastPur.length === 0 ? <p className="muted">خریدی ثبت نشده.</p> : <div className="list">{lastPur.map((x) => <div className="list-item" key={x.id}><span className="num">#{toPersianDigits(x.number)}</span><span className="muted num">{formatJalali(x.date)}</span><div className="spacer" /><strong className="num">{money(x.total)}</strong></div>)}</div>}
        </Card>
      </div>
    </>
  )
}
const pick = (r: ReturnType<typeof profitSummary>) => ({ income: r.totalIncome, expense: r.totalExpense, profit: r.netProfit })
function Compare({ data, fmt }: { data: { name: string; income: number; expense: number; profit: number }[]; fmt: (v: unknown) => string }) {
  return (
    <div className="chart-box" style={{ height: 220 }}><ResponsiveContainer><BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="name" stroke="var(--muted)" fontSize={11} /><YAxis tickFormatter={fmt} stroke="var(--muted)" fontSize={11} width={64} orientation="right" />
      <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, direction: 'rtl' }} /><Legend />
      <Bar name="درآمد" dataKey="income" fill="#3ddc84" radius={[4, 4, 0, 0]} /><Bar name="هزینه" dataKey="expense" fill="#f2555a" radius={[4, 4, 0, 0]} /><Bar name="سود" dataKey="profit" fill="#0090ff" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
  )
}
