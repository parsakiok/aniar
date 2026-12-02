import { useMemo, useState } from 'react'
import { SelectField, DateField } from '../../components/ui/Form'
import { resolvePeriod, type Period, type PeriodKey } from '../../domain/reports'
import { todayIso } from '../../lib/jalali'

export const PERIOD_LABEL: Record<PeriodKey | 'all', string> = {
  all: 'همه زمان‌ها', today: 'امروز', yesterday: 'دیروز', week: 'هفته جاری', month: 'ماه جاری', prevMonth: 'ماه قبل', custom: 'بازه دلخواه',
}

export function usePeriodFilter(initial: PeriodKey | 'all' = 'month', allowAll = true) {
  const [key, setKey] = useState<PeriodKey | 'all'>(initial)
  const [from, setFrom] = useState<string | null>(todayIso())
  const [to, setTo] = useState<string | null>(todayIso())
  const period: Period | null = useMemo(() => {
    if (key === 'all') return null
    return resolvePeriod(key, todayIso(), { from: from ?? '0000-01-01', to: to ?? '9999-12-31' })
  }, [key, from, to])
  const ui = (
    <>
      <SelectField label="بازه زمانی" value={key} onChange={(e) => setKey(e.target.value as PeriodKey | 'all')}>
        {(Object.keys(PERIOD_LABEL) as (PeriodKey | 'all')[]).filter((k) => allowAll || k !== 'all').map((k) => <option key={k} value={k}>{PERIOD_LABEL[k]}</option>)}
      </SelectField>
      {key === 'custom' && (
        <>
          <DateField label="از تاریخ" value={from} onChange={setFrom} />
          <DateField label="تا تاریخ" value={to} onChange={setTo} />
        </>
      )}
    </>
  )
  return { period, ui, key }
}
export const within = (date: string, p: Period | null): boolean => !p || (date >= p.from && date <= p.to)
