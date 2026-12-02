# انیار (AnYar) — نسخه ۲

سیستم مدیریت کسب‌وکار کوچک: حسابداری سبک، فروش، خرید، انبار (با وزن)، مشتری/تأمین‌کننده، بدهی/طلب و گزارش‌ها.
فارسی، RTL، تقویم شمسی، تیره/روشن، ریسپانسیو.

> **وضعیت داده:** فعلاً بدون دیتابیس؛ داده‌ها فقط در `localStorage` همین مرورگر ذخیره می‌شوند (نه ابری). Supabase بعداً وصل می‌شود: `docs/SUPABASE_PLAN.md`.

## اجرا
```bash
cd v2
npm install
npm run dev        # توسعه
npm run check      # typecheck + lint + test + build
```
Stack: React 19 · TypeScript · Vite · React Router · Recharts · Lucide · Vazirmatn · Vitest.

## ساختار
`src/domain` (منطق مالی خالص) · `src/services` · `src/repositories` · `src/providers` · `src/features/*` · `src/components/ui` · `docs/`

معماری و محدودیت‌ها: `docs/ARCHITECTURE.md`. این پوشه جدا از نسخه قدیمی (`index.html` در ریشه مخزن) است و به آن وابسته نیست.
