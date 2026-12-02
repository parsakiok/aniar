import type { ItemKind, MovementType, Product, StockMovement, UnitKey } from '../types'
import { Check, isIsoDate, isNonNegInt } from '../lib/validation'
import { priceForQty, UNITS } from '../lib/units'
import { costOfOutflow, stockOf } from '../domain/inventory'
import { assertStockNonNegative, type Ctx } from './context'

export interface ProductInput {
  kind: ItemKind
  name: string
  sku?: string
  barcode?: string
  categoryId: string | null
  unit: UnitKey
  customUnit?: string
  minStock: number
  buyPrice: number
  sellPrice: number
  openingQty?: number // فقط هنگام ایجاد
  note?: string
}

export interface AdjustInput {
  productId: string
  /** مقدار علامت‌دار به واحد پایه. مثبت: افزایش، منفی: کاهش */
  qty: number
  type: Extract<MovementType, 'adjust' | 'consume' | 'return'>
  date: string
  note?: string
}

export function inventoryService(ctx: Ctx) {
  const products = ctx.p.repos.products
  const movements = ctx.p.repos.movements

  async function nextSeq(): Promise<number> {
    const all = await movements.list()
    return all.reduce((m, x) => Math.max(m, x.seq), 0) + 1
  }

  function validate(i: ProductInput, all: Product[], selfId?: string) {
    const name = i.name?.trim()
    new Check()
      .that(!!name, 'name', 'نام کالا را وارد کنید.')
      .that(!all.some((p) => p.id !== selfId && !p.archived && p.name === name && p.kind === i.kind), 'name', 'کالایی با این نام وجود دارد.')
      .that(!i.sku?.trim() || !all.some((p) => p.id !== selfId && p.sku === i.sku?.trim()), 'sku', 'این کد کالا تکراری است.')
      .that(i.unit in UNITS, 'unit', 'واحد نامعتبر است.')
      .that(i.unit !== 'custom' || !!i.customUnit?.trim(), 'customUnit', 'نام واحد اختصاصی را وارد کنید.')
      .that(isNonNegInt(i.minStock), 'minStock', 'حداقل موجودی نامعتبر است.')
      .that(isNonNegInt(i.buyPrice), 'buyPrice', 'قیمت خرید نامعتبر است.')
      .that(isNonNegInt(i.sellPrice), 'sellPrice', 'قیمت فروش نامعتبر است.')
      .that(i.openingQty === undefined || isNonNegInt(i.openingQty), 'openingQty', 'موجودی اولیه نامعتبر است.')
      .done()
  }

  return {
    async create(i: ProductInput, date: string): Promise<Product> {
      validate(i, await products.list())
      return ctx.p.batch(async () => {
        const p = await products.create({
          kind: i.kind, name: i.name.trim(), sku: i.sku?.trim() ?? '', barcode: i.barcode?.trim() ?? '', categoryId: i.categoryId, unit: i.unit,
          customUnit: i.customUnit?.trim() ?? '', minStock: i.minStock, buyPrice: i.buyPrice, sellPrice: i.sellPrice, note: i.note ?? '', archived: false,
        })
        if (i.openingQty && i.openingQty > 0) {
          await movements.create({
            productId: p.id, type: 'opening', qty: i.openingQty, value: priceForQty(i.buyPrice, i.openingQty, i.unit), date,
            refId: null, note: 'موجودی اولیه', seq: await nextSeq(),
          })
        }
        return p
      })
    },
    async update(id: string, i: ProductInput): Promise<Product> {
      validate(i, await products.list(), id)
      return products.update(id, {
        kind: i.kind, name: i.name.trim(), sku: i.sku?.trim() ?? '', barcode: i.barcode?.trim() ?? '', categoryId: i.categoryId, unit: i.unit,
        customUnit: i.customUnit?.trim() ?? '', minStock: i.minStock, buyPrice: i.buyPrice, sellPrice: i.sellPrice, note: i.note ?? '',
      })
    },
    /** حذف امن: اگر کالا گردش (غیر از موجودی اولیه) دارد بایگانی می‌شود */
    async remove(id: string): Promise<'deleted' | 'archived'> {
      const all = (await movements.list()).filter((m) => m.productId === id)
      const s = await ctx.load()
      const inInvoice = [...s.sales, ...s.purchases].some((x) => x.lines.some((l) => l.productId === id))
      if (inInvoice || all.some((m) => m.type !== 'opening')) {
        await products.update(id, { archived: true })
        return 'archived'
      }
      await ctx.p.batch(async () => {
        for (const m of all) await movements.remove(m.id)
        await products.remove(id)
      })
      return 'deleted'
    },
    async restore(id: string) {
      await products.update(id, { archived: false })
    },
    /** تعدیل / مصرف مواد / برگشت. کاهش با میانگین موزون قیمت محاسبه می‌شود. */
    async adjust(i: AdjustInput): Promise<StockMovement> {
      const p = await products.get(i.productId)
      new Check()
        .that(!!p, 'productId', 'کالا را انتخاب کنید.')
        .that(Number.isSafeInteger(i.qty) && i.qty !== 0, 'qty', 'مقدار باید عددی غیر صفر باشد.')
        .that(isIsoDate(i.date), 'date', 'تاریخ نامعتبر است.')
        .that(i.type !== 'consume' || i.qty < 0, 'qty', 'مصرف باید مقدار منفی (کاهش) باشد.')
        .done()
      const product = p as Product
      return ctx.p.batch(async () => {
        const state = stockOf((await movements.list()).filter((m) => m.productId === product.id))
        const value = i.qty > 0 ? priceForQty(product.buyPrice, i.qty, product.unit) : costOfOutflow(product, state, -i.qty)
        const m = await movements.create({
          productId: product.id, type: i.type, qty: i.qty, value, date: i.date, refId: null,
          note: i.note ?? (i.type === 'consume' ? 'مصرف مواد' : 'تعدیل موجودی'), seq: await nextSeq(),
        })
        await assertStockNonNegative(ctx, [product.id])
        return m
      })
    },
  }
}
