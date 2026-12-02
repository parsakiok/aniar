import type { Product, StockMovement } from '../types'
import { priceForQty, unitFactor } from '../lib/units'

export interface StockState {
  qty: number
  value: number
}

export const sortMovements = (m: StockMovement[]): StockMovement[] =>
  [...m].sort((a, b) => (a.date === b.date ? a.seq - b.seq : a.date < b.date ? -1 : 1))

export function stockOf(movements: StockMovement[]): StockState {
  let qty = 0
  let value = 0
  for (const m of movements) {
    qty += m.qty
    value += m.qty >= 0 ? m.value : -m.value
  }
  return { qty, value }
}

export function stockByProduct(movements: StockMovement[]): Map<string, StockState> {
  const map = new Map<string, StockMovement[]>()
  for (const m of movements) {
    const arr = map.get(m.productId)
    if (arr) arr.push(m)
    else map.set(m.productId, [m])
  }
  const out = new Map<string, StockState>()
  for (const [id, arr] of map) out.set(id, stockOf(arr))
  return out
}

/** بهای تمام‌شده خروج مقدار qty (مثبت) با میانگین موزون موجودی فعلی */
export function costOfOutflow(product: Product, state: StockState, qty: number): number {
  if (qty <= 0) return 0
  if (state.qty > 0) {
    if (qty >= state.qty) return state.value
    return Math.round((qty * state.value) / state.qty)
  }
  return priceForQty(product.buyPrice, qty, product.unit)
}

export function avgCostPerMainUnit(product: Product, state: StockState): number {
  if (state.qty <= 0) return product.buyPrice
  return Math.round((state.value / state.qty) * unitFactor(product.unit))
}

export type StockLevel = 'out' | 'low' | 'ok'
export function stockLevel(product: Product, state: StockState): StockLevel {
  if (state.qty <= 0) return 'out'
  if (product.minStock > 0 && state.qty <= product.minStock) return 'low'
  return 'ok'
}
