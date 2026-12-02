import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Menu, Moon, Sun, Triangle } from 'lucide-react'
import { useData } from '../app/context'
import { BOTTOM, NAV } from './nav'
import { buildNotifications } from '../domain/notifications'
import { todayIso } from '../lib/jalali'
import { formatJalaliLong } from '../lib/jalali'
import { toPersianDigits } from '../lib/digits'
import { Button } from '../components/ui/Button'

export function AppShell() {
  const { snap, svc } = useData()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => setOpen(false), [loc.pathname])
  const count = useMemo(() => buildNotifications(snap, todayIso()).filter((n) => n.severity !== 'info').length, [snap])
  const dark = snap.settings.theme === 'dark'

  return (
    <div className="shell">
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="منوی اصلی">
        <div className="brand">
          <div className="brand-mark"><Triangle size={20} /></div>
          <div><b>انیار</b><small>{snap.settings.businessName}</small></div>
        </div>
        {NAV.map((g) => (
          <div className="nav-group" key={g.title}>
            <div className="nav-title">{g.title}</div>
            {g.items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <i.icon size={18} />
                <span>{i.label}</span>
                {i.to === '/notifications' && count > 0 && <span className="badge-dot">{toPersianDigits(count)}</span>}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="spacer" />
        <div className="muted" style={{ padding: 16, fontSize: '.72rem' }}>نسخه ۲٫۰ — ذخیره‌سازی محلی مرورگر</div>
      </aside>
      <div className="main">
        <header className="topbar">
          <Button variant="ghost" icon className="menu-btn" aria-label="باز کردن منو" onClick={() => setOpen(true)}><Menu size={20} /></Button>
          <strong className="muted" style={{ fontWeight: 500 }}>{formatJalaliLong(todayIso())}</strong>
          <div className="spacer" />
          <Button variant="ghost" icon aria-label="تغییر تم" onClick={() => void svc.settings.save({ theme: dark ? 'light' : 'dark' })}>{dark ? <Sun size={19} /> : <Moon size={19} />}</Button>
          <Button variant="ghost" icon aria-label="اعلان‌ها" onClick={() => nav('/notifications')} style={{ position: 'relative' }}>
            <Bell size={19} />
            {count > 0 && <span className="badge-dot" style={{ position: 'absolute', top: 2, insetInlineEnd: 2 }}>{toPersianDigits(count)}</span>}
          </Button>
        </header>
        <main className="content"><Outlet /></main>
      </div>
      <nav className="bottom-nav" aria-label="ناوبری سریع">
        {BOTTOM.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}><i.icon size={20} /><span>{i.label}</span></NavLink>
        ))}
        <button onClick={() => setOpen(true)} aria-label="بیشتر"><Menu size={20} /><span>بیشتر</span></button>
      </nav>
    </div>
  )
}
