import type { InvoiceLine, Product } from '../types'
import { mulDiv } from '../lib/money'
import { priceForQty } from '../lib/units'

export interface LineInput {
  productId: string
  qty: number // پایه
  unitPrice: number // هر واحد اصلی
  discount: number
}

export function lineGross(product: Pick<Product, 'unit'>, l: Pick<LineInput, 'qty' | 'unitPrice'>): number {
  return priceForQty(l.unitPrice, l.qty, product.unit)
}
export function lineNet(product: Pick<Product, 'unit'>, l: LineInput): number {
  return lineGross(product, l) - l.discount
}

export interface InvoiceTotals {
  subtotal: number
  discount: number
  taxable: number
  tax: number
  total: number
}
export function calcInvoice(lines: Pick<InvoiceLine, 'net'>[], discount: number, taxRate: number): InvoiceTotals {
  const subtotal = lines.reduce((s, l) => s + l.net, 0)
  const taxable = Math.max(0, subtotal - discount)
  const tax = taxRate > 0 ? mulDiv(taxable, taxRate, 100) : 0
  return { subtotal, discount, taxable, tax, total: taxable + tax }
}
