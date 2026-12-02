# برنامه اتصال Supabase (فاز بعد — توسط مالک پروژه)

فعلاً **هیچ اتصالی به Supabase وجود ندارد** و هیچ کلیدی در کد نیست.

۱. ساخت پروژه Supabase و اجرای بازبینی‌شده‌ی `docs/supabase-schema.proposed.sql`.
۲. تنظیم `.env` (از روی `.env.example`): `VITE_DATA_PROVIDER=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. فایل `.env` هرگز commit نمی‌شود.
۳. پیاده‌سازی `SupabaseDataProvider` از رابط `DataProvider` (`src/repositories/types.ts`): هر Repository یک جدول؛ `batch()` با RPC/transaction؛ `subscribe()` با Realtime.
۴. اضافه‌کردن `AuthProvider` (ورود/ثبت‌نام/نقش‌ها) و Protected Routes؛ `businessId` از عضویت کاربر می‌آید.
۵. مهاجرت داده: «پشتیبان JSON» فعلی با یک اسکریپت import به جدول‌ها منتقل می‌شود.
۶. تغییر در صفحات لازم نیست؛ فقط `providers/index.ts` و Serviceهای احتمالی (مثلاً RPC فاکتور).
