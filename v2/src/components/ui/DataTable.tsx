import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from './Button'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sort?: (row: T) => string | number
  end?: boolean
  footer?: ReactNode
}
interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  empty?: ReactNode
  pageSize?: number
  defaultSort?: { key: string; dir: 'asc' | 'desc' }
  footer?: boolean
}
export function DataTable<T>({ columns, rows, rowKey, onRowClick, empty, pageSize = 50, defaultSort, footer }: Props<T>) {
  const [sort, setSort] = useState(defaultSort ?? null)
  const [limit, setLimit] = useState(pageSize)
  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    if (!col?.sort) return rows
    const f = col.sort
    return [...rows].sort((a, b) => {
      const x = f(a), y = f(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fa')
      return sort.dir === 'asc' ? r : -r
    })
  }, [rows, sort, columns])
  if (rows.length === 0 && empty) return <>{empty}</>
  const visible = sorted.slice(0, limit)
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`${c.sort ? 'sortable' : ''} ${c.end ? 'end' : ''}`} aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  onClick={c.sort ? () => setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: 'asc' })) : undefined}>
                  <span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                    {c.header}
                    {sort?.key === c.key && (sort.dir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={rowKey(r)} className={onRowClick ? 'clickable' : ''} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {columns.map((c) => (
                  <td key={c.key} data-label={c.header} className={c.end ? 'end' : ''}>{c.render(r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer && (
            <tfoot>
              <tr>{columns.map((c) => <td key={c.key} data-label={c.footer ? c.header : ''} className={c.end ? 'end' : ''}>{c.footer ?? ''}</td>)}</tr>
            </tfoot>
          )}
        </table>
      </div>
      {sorted.length > limit && (
        <div className="row" style={{ justifyContent: 'center', padding: 12 }}>
          <Button size="sm" onClick={() => setLimit((l) => l + pageSize)}>نمایش بیشتر ({sorted.length - limit} مورد دیگر)</Button>
        </div>
      )}
    </>
  )
}
