import type { Category, CategoryKind } from '../types'
import { Check, ValidationError } from '../lib/validation'
import type { Ctx } from './context'

export interface CategoryInput {
  kind: CategoryKind
  name: string
  color: string
  icon?: string
  description?: string
  sort?: number
}

export function categoryService(ctx: Ctx) {
  const r = ctx.p.repos.categories
  const check = (i: CategoryInput, all: Category[], selfId?: string) =>
    new Check()
      .that(!!i.name?.trim(), 'name', 'نام دسته‌بندی را وارد کنید.')
      .that(!all.some((c) => c.id !== selfId && c.kind === i.kind && c.name === i.name.trim()), 'name', 'این دسته‌بندی قبلاً ساخته شده است.')
      .that(/^#[0-9a-fA-F]{6}$/.test(i.color), 'color', 'رنگ نامعتبر است.')
      .done()
  return {
    async create(i: CategoryInput) {
      const all = await r.list()
      check(i, all)
      const sort = i.sort ?? all.filter((c) => c.kind === i.kind).length
      return r.create({ kind: i.kind, name: i.name.trim(), color: i.color, icon: i.icon ?? 'tag', description: i.description ?? '', sort })
    },
    async update(id: string, i: CategoryInput) {
      check(i, await r.list(), id)
      return r.update(id, { name: i.name.trim(), color: i.color, icon: i.icon ?? 'tag', description: i.description ?? '', sort: i.sort ?? 0 })
    },
    /** حذف امن: اگر دسته‌بندی در جایی استفاده شده باشد حذف نمی‌شود */
    async remove(id: string) {
      const s = await ctx.load()
      const n =
        s.transactions.filter((t) => t.categoryId === id).length + s.products.filter((p) => p.categoryId === id).length
      if (n > 0) throw new ValidationError(`این دسته‌بندی در ${n} رکورد استفاده شده است. ابتدا آن‌ها را به دسته‌بندی دیگری منتقل کنید.`)
      await r.remove(id)
    },
    async move(id: string, dir: -1 | 1) {
      const all = (await r.list()).sort((a, b) => a.sort - b.sort)
      const c = all.find((x) => x.id === id)
      if (!c) return
      const same = all.filter((x) => x.kind === c.kind)
      const i = same.findIndex((x) => x.id === id)
      const o = same[i + dir]
      if (!o) return
      await ctx.p.batch(async () => {
        await r.update(c.id, { sort: o.sort })
        await r.update(o.id, { sort: c.sort })
      })
    },
  }
}
