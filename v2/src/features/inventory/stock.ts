import type { Product, Snapshot } from '../../types'
import { avgCostPerMainUnit, stockByProduct, stockLevel, type StockLevel } from '../../domain/inventory'

export interface ProductRow { p: Product; qty: number; value: number; avg: number; level: StockLevel }
export function productRows(s: Snapshot): ProductRow[] {
  const m = stockByProduct(s.movements)
  return s.products.map((p) => {
    const st = m.get(p.id) ?? { qty: 0, value: 0 }
    return { p, qty: st.qty, value: st.value, avg: avgCostPerMainUnit(p, st), level: stockLevel(p, st) }
  })
}
export const LEVEL_LABEL = { out: 'تمام‌شده', low: 'کم‌موجود', ok: 'موجود' } as const
export const LEVEL_TONE = { out: 'danger', low: 'warning', ok: 'success' } as const
