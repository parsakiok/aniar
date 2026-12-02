import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { formatMoney, groupDigits, parseMoney } from '../../lib/money'
import { toLatinDigits, toPersianDigits } from '../../lib/digits'
import { isoToJalali, jalaliToIso, todayIso } from '../../lib/jalali'
import { UNITS, parseDecimal } from '../../lib/units'
import type { Currency, UnitKey } from '../../types'
import { Button } from './Button'

interface FieldProps { label?: string; error?: string; help?: string; required?: boolean; children: (id: string) => ReactNode; className?: string }
export function Field({ label, error, help, required, children, className = '' }: FieldProps) {
  const id = useId()
  return (
    <div className={`field ${error ? 'invalid' : ''} ${className}`}>
      {label && <label htmlFor={id}>{label}{required && <span className="req"> *</span>}</label>}
      {children(id)}
      {error ? <span className="err" role="alert">{error}</span> : help ? <span className="help">{help}</span> : null}
    </div>
  )
}

type CommonProps = { label?: string; error?: string; help?: string; required?: boolean }
export function TextField({ label, error, help, required, className, ...rest }: CommonProps & InputHTMLAttributes<HTMLInputElement>) {
  return <Field label={label} error={error} help={help} required={required} className={className}>{(id) => <input id={id} className="input" aria-invalid={!!error} {...rest} />}</Field>
}
export function SelectField({ label, error, help, required, className, children, ...rest }: CommonProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return <Field label={label} error={error} help={help} required={required} className={className}>{(id) => <select id={id} className="select" aria-invalid={!!error} {...rest}>{children}</select>}</Field>
}
export function TextAreaField({ label, error, help, className, ...rest }: CommonProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <Field label={label} error={error} help={help} className={className}>{(id) => <textarea id={id} className="textarea" {...rest} />}</Field>
}
export function CheckField({ label, checked, onChange, help }: { label: string; checked: boolean; onChange: (v: boolean) => void; help?: string }) {
  return (
    <div className="field">
      <label className="checkbox"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></label>
      {help && <span className="help">{help}</span>}
    </div>
  )
}

/** ورودی پول؛ مقدار را به‌صورت عدد صحیح تومان برمی‌گرداند */
export function MoneyField({ label, value, onChange, currency, error, help, required, placeholder, disabled }: { label?: string; value: number | null; onChange: (v: number | null) => void; currency: Currency; error?: string; help?: string; required?: boolean; placeholder?: string; disabled?: boolean }) {
  const shown = (v: number | null) => (v === null ? '' : toPersianDigits(groupDigits(currency === 'rial' ? v * 10 : v)).replace(/,/g, '٬'))
  const [text, setText] = useState(shown(value))
  useEffect(() => {
    const parsed = parseMoney(text, currency)
    if (parsed !== value && !(value === null && text === '')) setText(shown(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, currency])
  return (
    <Field label={label} error={error} help={help} required={required}>
      {(id) => (
        <div className="input-wrap">
          <input id={id} className="input has-suffix num" inputMode="numeric" autoComplete="off" disabled={disabled} placeholder={placeholder ?? '۰'} aria-invalid={!!error} value={text}
            onChange={(e) => {
              const raw = toLatinDigits(e.target.value).replace(/[^\d]/g, '')
              if (raw === '') { setText(''); onChange(null); return }
              const v = parseMoney(raw, currency)
              setText(toPersianDigits(groupDigits(Number(raw))).replace(/,/g, '٬'))
              onChange(v)
            }} />
          <span className="suffix">{currency === 'rial' ? 'ریال' : 'تومان'}</span>
        </div>
      )}
    </Field>
  )
}

/** ورودی تاریخ شمسی (yyyy/mm/dd)؛ مقدار ISO میلادی می‌دهد */
export function DateField({ label, value, onChange, error, required, help }: { label?: string; value: string | null; onChange: (iso: string | null) => void; error?: string; required?: boolean; help?: string }) {
  const show = (v: string | null) => (v ? toPersianDigits(isoToJalali(v)) : '')
  const [text, setText] = useState(show(value))
  const [bad, setBad] = useState(false)
  useEffect(() => {
    if (value !== jalaliToIso(text)) { setText(show(value)); setBad(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <Field label={label} error={error ?? (bad ? 'تاریخ شمسی معتبر نیست (مثال: ۱۴۰۵/۰۹/۱۰)' : undefined)} required={required} help={help}>
      {(id) => (
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          <input id={id} className="input num" dir="ltr" style={{ textAlign: 'center' }} inputMode="numeric" placeholder="۱۴۰۵/۰۱/۰۱" value={text} aria-invalid={!!error || bad}
            onChange={(e) => {
              const t = e.target.value
              setText(t)
              if (t.trim() === '') { setBad(false); onChange(null); return }
              const iso = jalaliToIso(t)
              setBad(!iso)
              if (iso) onChange(iso)
            }} />
          <Button size="sm" onClick={() => { const t = todayIso(); setText(show(t)); setBad(false); onChange(t) }}>امروز</Button>
        </div>
      )}
    </Field>
  )
}

/**
 * ورودی مقدار کالا. مقدار را در واحد پایه (گرم/میلی‌لیتر/عدد) برمی‌گرداند.
 * برای کیلوگرم/لیتر می‌توان زیرواحد (گرم/میلی‌لیتر) را هم انتخاب کرد.
 */
export function QtyField({ label, value, onChange, unit, unitName, error, help }: { label?: string; value: number | null; onChange: (base: number | null) => void; unit: UnitKey; unitName: string; error?: string; help?: string }) {
  const info = UNITS[unit]
  const [sub, setSub] = useState(false)
  const factor = sub && info.sub ? info.sub.factor : info.factor
  const fmt = (base: number | null) => (base === null ? '' : toPersianDigits(String(Number((base / factor).toFixed(3)))).replace('.', '٫'))
  const [text, setText] = useState(fmt(value))
  useEffect(() => {
    const n = parseDecimal(text)
    const cur = n === null ? null : Math.round(n * factor)
    if (cur !== value && !(value === null && text === '')) setText(fmt(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, unit])
  const unitLabelShown = sub && info.sub ? info.sub.label : unitName
  return (
    <Field label={label} error={error} help={help}>
      {(id) => (
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          <div className="input-wrap" style={{ flex: 1 }}>
            <input id={id} className="input has-suffix num" inputMode="decimal" autoComplete="off" placeholder="۰" aria-invalid={!!error} value={text}
              onChange={(e) => {
                const t = e.target.value
                setText(t)
                if (t.trim() === '') return onChange(null)
                const n = parseDecimal(t)
                onChange(n === null || n < 0 ? null : Math.round(n * factor))
              }} />
            <span className="suffix">{unitLabelShown}</span>
          </div>
          {info.sub && (
            <Button size="sm" aria-label="تغییر واحد" onClick={() => {
              const next = !sub
              setSub(next)
              const f = next && info.sub ? info.sub.factor : info.factor
              setText(value === null ? '' : toPersianDigits(String(Number((value / f).toFixed(3)))).replace('.', '٫'))
            }}>{sub ? info.sub.label : info.label}</Button>
          )}
        </div>
      )}
    </Field>
  )
}

export const money = formatMoney
