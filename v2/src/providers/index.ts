import type { DataProvider } from '../repositories/types'
import { createBrowserProvider } from './localProvider'

/**
 * انتخاب Data Provider بر اساس VITE_DATA_PROVIDER.
 * فعلاً فقط «local» پیاده‌سازی شده است. اتصال Supabase پس از راه‌اندازی دیتابیس توسط مالک پروژه
 * به‌صورت یک پیاده‌سازی جدید از همان رابط DataProvider اضافه می‌شود (docs/SUPABASE_PLAN.md).
 */
export function createProvider(): DataProvider {
  const wanted = import.meta.env.VITE_DATA_PROVIDER ?? 'local'
  if (wanted !== 'local') {
    console.warn(`[AnYar] Data provider «${wanted}» هنوز پیاده‌سازی نشده؛ از ذخیره‌سازی محلی استفاده می‌شود.`)
  }
  return createBrowserProvider()
}
