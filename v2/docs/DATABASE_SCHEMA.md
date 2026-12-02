# طرح پیشنهادی دیتابیس (PostgreSQL / Supabase)

> این فقط **طرح پیشنهادی** است و هنوز روی هیچ دیتابیسی اجرا نشده. فایل SQL: `docs/supabase-schema.proposed.sql`.

| جدول | متناظر با | نکات |
|---|---|---|
| businesses | — | مالک، نام، تنظیمات (JSONB) |
| business_members | — | user_id، business_id، role (owner/admin/accountant/staff) |
| accounts | Account | `opening_balance bigint` |
| categories | Category | kind، color، sort |
| transactions | Transaction | kind، amount bigint، accounts، party_id، invoice_id |
| products | Product | unit، min_stock، buy/sell price |
| stock_movements | StockMovement | qty (علامت‌دار)، value، ref_id |
| parties | Party | customer/supplier، opening_balance |
| sales / sale_lines | Sale | cogs، tax، total |
| purchases / purchase_lines | Purchase | total، paid |

- همه مبالغ `bigint` (تومان)، مقدار کالا `bigint` (واحد پایه).
- همه جدول‌ها `business_id` دارند و RLS بر اساس عضویت در `business_members` است.
- ثبت فاکتور (فروش/خرید) باید در یک تابع SQL (RPC) انجام شود تا اتمیک باشد.
