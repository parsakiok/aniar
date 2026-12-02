import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Button'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'narrow' | 'normal' | 'wide'
}
export function Modal({ title, onClose, children, footer, size = 'normal' }: Props) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const first = ref.current?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea')
    first?.focus()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      prev?.focus?.()
    }
  }, [onClose])
  return (
    <div className="modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal ${size === 'wide' ? 'wide' : size === 'narrow' ? 'narrow' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="modal-head">
          <h2 id={id} style={{ flex: 1 }}>{title}</h2>
          <Button variant="ghost" icon size="sm" onClick={onClose} aria-label="بستن"><X size={18} /></Button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

interface ConfirmProps {
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void | Promise<void>
  onClose: () => void
}
export function ConfirmDialog({ title, message, confirmLabel = 'تأیید', danger, onConfirm, onClose }: ConfirmProps) {
  return (
    <Modal
      title={title}
      size="narrow"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>انصراف</Button>
          <Button variant={danger ? 'dangerSolid' : 'primary'} onClick={async () => { await onConfirm(); onClose() }}>{confirmLabel}</Button>
        </>
      }
    >
      <div>{message}</div>
    </Modal>
  )
}
