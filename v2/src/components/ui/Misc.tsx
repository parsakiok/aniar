import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="spacer" />
      {actions && <div className="row no-print">{actions}</div>}
    </div>
  )
}
export function Card({ title, icon: Icon, actions, children, flush, className = '' }: { title?: string; icon?: LucideIcon; actions?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={`card ${flush ? 'flush' : ''} ${className}`}>
      {title && (
        <div className="card-title" style={flush ? { padding: '14px 16px 0' } : undefined}>
          {Icon && <Icon size={18} color="var(--accent)" />}
          <h3>{title}</h3>
          <div className="spacer" />
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}
export function StatCard({ label, value, hint, icon: Icon, tone }: { label: string; value: ReactNode; hint?: string; icon?: LucideIcon; tone?: 'pos' | 'neg' | 'warn' }) {
  return (
    <div className="card stat">
      <div className="label">{Icon && <Icon size={15} />}{label}</div>
      <div className={`value num ${tone ?? ''}`}>{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  )
}
export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="ico"><Icon size={26} /></div>
      <h3>{title}</h3>
      {text && <p style={{ margin: 0, maxWidth: 420 }}>{text}</p>}
      {action}
    </div>
  )
}
export function Badge({ tone, children }: { tone?: 'success' | 'warning' | 'danger'; children: ReactNode }) {
  return <span className={`badge ${tone ?? ''}`}>{children}</span>
}
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { key: T; label: string }[] }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((i) => (
        <button key={i.key} role="tab" aria-selected={value === i.key} className={`tab ${value === i.key ? 'active' : ''}`} onClick={() => onChange(i.key)}>{i.label}</button>
      ))}
    </div>
  )
}
