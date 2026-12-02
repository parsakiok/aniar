import { useMemo, useState } from 'react'
import { ArchiveRestore, ArrowLeftRight, History, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Empty, Badge, StatCard } from '../../components/ui/Misc'
import { Button } from '../../components/ui/Button'
import { TextField, CheckField } from '../../components/ui/Form'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { accountBalance, effectOnAccount, KIND_LABEL } from '../../domain/ledger'
import { formatJalali } from '../../lib/jalali'
import { AccountForm, ACCOUNT_TYPE_LABEL, TransferForm } from './forms'
import type { Account } from '../../types'

export default function AccountsPage() {
  const { snap, svc, money } = useData()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [form, setForm] = useState<Account | 'new' | null>(null)
  const [del, setDel] = useState<Account | null>(null)
  const [hist, setHist] = useState<Account | null>(null)
  const [transfer, setTransfer] = useState<Account | 'any' | null>(null)

  const list = useMemo(() => snap.accounts.filter((a) => (showArchived || !a.archived) && (!q.trim() || a.name.includes(q.trim()))), [snap.accounts, showArchived, q])
  const total = snap.accounts.filter((a) => !a.archived).reduce((s, a) => s + accountBalance(a, snap.transactions), 0)
  return (
    <>
      <PageHeader title="حساب‌ها" subtitle="صندوق، بانک، کارت و کیف پول"
        actions={<><Button onClick={() => setTransfer('any')}><ArrowLeftRight size={16} />انتقال وجه</Button><Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />حساب جدید</Button></>} />
      <div className="grid stats" style={{ marginBottom: 14 }}><StatCard icon={Wallet} label="مجموع موجودی حساب‌ها" value={money(total)} tone={total < 0 ? 'neg' : undefined} /></div>
      <div className="toolbar">
        <TextField className="search" label="جستجو" value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام حساب…" />
        <CheckField label="نمایش حساب‌های بایگانی‌شده" checked={showArchived} onChange={setShowArchived} />
      </div>
      {list.length === 0 ? (
        <div className="card"><Empty icon={Wallet} title="هنوز حسابی ندارید" text="برای شروع، یک حساب مثل «صندوق» یا «بانک» بسازید و موجودی اولیه‌اش را وارد کنید." action={<Button variant="primary" onClick={() => setForm('new')}><Plus size={16} />ساخت اولین حساب</Button>} /></div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {list.map((a) => {
            const bal = accountBalance(a, snap.transactions)
            return (
              <div className="card stack" key={a.id} style={{ gap: 10, opacity: a.archived ? .6 : 1 }}>
                <div className="row">
                  <div className="ico-box"><Wallet size={18} color="var(--accent)" /></div>
                  <div><strong>{a.name}</strong><div className="muted" style={{ fontSize: '.76rem' }}>{ACCOUNT_TYPE_LABEL[a.type]}</div></div>
                  <div className="spacer" />{a.archived && <Badge>بایگانی</Badge>}
                </div>
                <div className={`num ${bal < 0 ? 'neg' : ''}`} style={{ fontSize: '1.3rem', fontWeight: 700 }}>{money(bal)}</div>
                <div className="row" style={{ gap: 4 }}>
                  <Button size="sm" onClick={() => setHist(a)}><History size={14} />تاریخچه</Button>
                  {!a.archived && <Button size="sm" onClick={() => setTransfer(a)}><ArrowLeftRight size={14} />انتقال</Button>}
                  <div className="spacer" />
                  {a.archived ? <Button size="sm" variant="ghost" icon aria-label="بازیابی" onClick={() => void svc.accounts.restore(a.id)}><ArchiveRestore size={15} /></Button> : <>
                    <Button size="sm" variant="ghost" icon aria-label="ویرایش" onClick={() => setForm(a)}><Pencil size={15} /></Button>
                    <Button size="sm" variant="ghost" icon aria-label="حذف" onClick={() => setDel(a)}><Trash2 size={15} color="var(--danger)" /></Button></>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {form && <AccountForm account={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {transfer && <TransferForm fromId={transfer === 'any' ? undefined : transfer.id} onClose={() => setTransfer(null)} />}
      {del && <ConfirmDialog danger title="حذف حساب" confirmLabel="حذف" message={<>حساب «{del.name}» حذف شود؟ اگر تراکنشی دارد، حذف نمی‌شود و به‌جای آن بایگانی می‌شود تا تاریخچه حفظ شود.</>} onClose={() => setDel(null)}
        onConfirm={async () => { const r = await svc.accounts.remove(del.id); toast.success(r === 'archived' ? 'حساب بایگانی شد.' : 'حساب حذف شد.') }} />}
      {hist && <History_ account={hist} onClose={() => setHist(null)} />}
    </>
  )
}

function History_({ account, onClose }: { account: Account; onClose: () => void }) {
  const { snap, money } = useData()
  const rows = useMemo(() => {
    const txs = snap.transactions.filter((t) => effectOnAccount(t, account.id) !== 0).sort((a, b) => (a.date + a.time + a.createdAt).localeCompare(b.date + b.time + b.createdAt))
    let run = account.openingBalance
    const out = txs.map((t) => { const e = effectOnAccount(t, account.id); run += e; return { t, e, run } })
    return out.reverse()
  }, [snap.transactions, account])
  return (
    <Modal size="wide" title={`تاریخچه «${account.name}»`} onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>موجودی اولیه: <span className="num">{money(account.openingBalance)}</span></p>
      {rows.length === 0 ? <Empty icon={History} title="تراکنشی ثبت نشده" /> : (
        <div className="table-wrap"><table className="table"><thead><tr><th>تاریخ</th><th>نوع</th><th>عنوان</th><th className="end">مبلغ</th><th className="end">مانده</th></tr></thead>
          <tbody>{rows.map(({ t, e, run }) => (
            <tr key={t.id}><td data-label="تاریخ" className="num">{formatJalali(t.date)}</td><td data-label="نوع">{KIND_LABEL[t.kind]}</td><td data-label="عنوان">{t.title}</td>
              <td data-label="مبلغ" className={`end num ${e >= 0 ? 'pos' : 'neg'}`}>{e >= 0 ? '+' : ''}{money(e)}</td><td data-label="مانده" className="end num">{money(run)}</td></tr>))}</tbody></table></div>
      )}
    </Modal>
  )
}
