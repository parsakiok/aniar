import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Bell, Info, OctagonAlert } from 'lucide-react'
import { useData } from '../../app/context'
import { PageHeader, Empty, Card } from '../../components/ui/Misc'
import { buildNotifications } from '../../domain/notifications'
import { todayIso } from '../../lib/jalali'

export default function NotificationsPage() {
  const { snap } = useData()
  const list = useMemo(() => buildNotifications(snap, todayIso()), [snap])
  const icon = { danger: <OctagonAlert size={18} color="var(--danger)" />, warning: <AlertTriangle size={18} color="var(--warning)" />, info: <Info size={18} color="var(--accent)" /> }
  return (
    <>
      <PageHeader title="اعلان‌ها" subtitle="هشدارها از داده‌های واقعی محاسبه می‌شوند. نوع اعلان‌ها در تنظیمات قابل تغییر است." />
      <Card flush>
        {list.length === 0 ? <Empty icon={Bell} title="اعلان فعالی ندارید" text="کم‌موجودی کالا، سررسید بدهی/طلب و رویدادهای مهم اینجا نمایش داده می‌شود." /> : (
          <div className="list" style={{ padding: '4px 16px' }}>
            {list.map((n) => (
              <Link key={n.id} to={n.link} className="list-item">
                <div className="ico-box">{icon[n.severity]}</div>
                <div><strong>{n.title}</strong><div className="muted" style={{ fontSize: '.8rem' }}>{n.detail}</div></div>
              </Link>))}
          </div>)}
      </Card>
    </>
  )
}
