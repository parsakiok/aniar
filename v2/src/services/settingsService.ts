import type { Settings } from '../types'
import { Check } from '../lib/validation'
import type { Ctx } from './context'
import { downloadText } from '../lib/csv'

export function settingsService(ctx: Ctx) {
  return {
    async save(patch: Partial<Settings>): Promise<Settings> {
      new Check()
        .that(patch.businessName === undefined || !!patch.businessName.trim(), 'businessName', 'نام کسب‌وکار را وارد کنید.')
        .that(patch.taxRate === undefined || (Number.isFinite(patch.taxRate) && patch.taxRate >= 0 && patch.taxRate <= 100), 'taxRate', 'نرخ مالیات باید بین ۰ تا ۱۰۰ باشد.')
        .that(patch.logo === undefined || patch.logo.length < 400_000, 'logo', 'حجم لوگو زیاد است (حداکثر حدود ۳۰۰ کیلوبایت).')
        .done()
      return ctx.p.repos.settings.save(patch)
    },
  }
}

export function backupService(ctx: Ctx) {
  return {
    async exportJson(): Promise<string> {
      return JSON.stringify(await ctx.p.exportAll(), null, 2)
    },
    async download(today: string) {
      downloadText(`anyar-backup-${today}.json`, await this.exportJson(), 'application/json')
    },
    async restore(text: string) {
      let data: unknown
      try {
        data = JSON.parse(text)
      } catch {
        throw new Error('فایل انتخاب‌شده JSON معتبر نیست.')
      }
      await ctx.p.importAll(data)
    },
    reset: () => ctx.p.clearAll(),
  }
}
