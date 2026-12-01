/** تمام مبالغ پولی به‌صورت عدد صحیح «تومان» ذخیره می‌شوند. مقدار کالا در کوچک‌ترین واحد پایه (گرم/میلی‌لیتر/عدد). */
export type ID = string
export type ISODate = string // yyyy-mm-dd (میلادی)

export interface Entity {
  id: ID
  businessId: ID
  createdAt: string
  updatedAt: string
}

export type AccountType = 'cash' | 'bank' | 'card' | 'wallet' | 'business' | 'personal'
export interface Account extends Entity {
  name: string
  type: AccountType
  openingBalance: number
  note: string
  archived: boolean
}

export type CategoryKind = 'income' | 'expense' | 'product' | 'purchase' | 'business'
export interface Category extends Entity {
  kind: CategoryKind
  name: string
  color: string
  icon: string
  description: string
  sort: number
}

export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'online' | 'other'

export type TxKind =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'sale_receipt' // دریافت وجه فروش (حرکت حساب؛ درآمد محسوب نمی‌شود)
  | 'purchase_payment' // پرداخت وجه خرید (حرکت حساب؛ هزینه محسوب نمی‌شود)
  | 'customer_payment' // دریافت طلب از مشتری
  | 'supplier_payment' // پرداخت بدهی به تأمین‌کننده

export interface Transaction extends Entity {
  kind: TxKind
  title: string
  amount: number
  date: ISODate
  time: string // HH:mm
  accountId: ID | null // حساب اثرگذار (درآمد/هزینه/دریافت/پرداخت)
  fromAccountId: ID | null // فقط انتقال
  toAccountId: ID | null // فقط انتقال
  categoryId: ID | null
  method: PaymentMethod
  note: string
  partyId: ID | null // مشتری یا تأمین‌کننده
  invoiceId: ID | null // فروش یا خرید مرتبط
}

export type UnitKey = 'piece' | 'pack' | 'carton' | 'kg' | 'g' | 'l' | 'ml' | 'm' | 'custom'
export type ItemKind = 'product' | 'material'
export interface Product extends Entity {
  kind: ItemKind
  name: string
  sku: string
  barcode: string
  categoryId: ID | null
  unit: UnitKey // واحد اصلی نمایش (kg => پایه گرم، l => پایه میلی‌لیتر)
  customUnit: string
  minStock: number // واحد پایه
  buyPrice: number // قیمت خرید هر واحد اصلی
  sellPrice: number // قیمت فروش هر واحد اصلی
  note: string
  archived: boolean
}

export type MovementType = 'opening' | 'purchase' | 'sale' | 'consume' | 'adjust' | 'return'
export interface StockMovement extends Entity {
  productId: ID
  type: MovementType
  qty: number // علامت‌دار، واحد پایه
  value: number // ارزش ورودی‌ها (تومان). برای خروجی‌ها = بهای تمام‌شده ثبت‌شده
  date: ISODate
  refId: ID | null
  note: string
  seq: number
}

export interface Party extends Entity {
  kind: 'customer' | 'supplier'
  name: string
  phone: string
  address: string
  note: string
  openingBalance: number // مانده اولیه (مشتری: طلب ما؛ تأمین‌کننده: بدهی ما)
  archived: boolean
}

export interface InvoiceLine {
  productId: ID
  qty: number // واحد پایه
  unitPrice: number // قیمت هر واحد اصلی
  discount: number // تخفیف ردیف (تومان)
  net: number // مبلغ خالص ردیف
  cost?: number // فقط فروش: بهای تمام‌شده
}

interface InvoiceBase extends Entity {
  number: number
  partyId: ID | null
  date: ISODate
  lines: InvoiceLine[]
  discount: number
  total: number
  paid: number
  accountId: ID | null
  method: PaymentMethod
  dueDate: ISODate | null
  note: string
}
export interface Sale extends InvoiceBase {
  taxRate: number
  tax: number
  cogs: number
}
export type Purchase = InvoiceBase

export type Currency = 'toman' | 'rial'
export interface Settings extends Entity {
  businessName: string
  ownerName: string
  logo: string // data URL
  currency: Currency
  theme: 'dark' | 'light'
  taxEnabled: boolean
  taxRate: number
  allowNegativeStock: boolean
  allowNegativeAccounts: boolean
  notify: { lowStock: boolean; debtsDue: boolean; sales: boolean; purchases: boolean; transactions: boolean }
  nextSaleNumber: number
  nextPurchaseNumber: number
}

export interface Snapshot {
  settings: Settings
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  products: Product[]
  movements: StockMovement[]
  parties: Party[]
  sales: Sale[]
  purchases: Purchase[]
}

export const COLLECTIONS = [
  'accounts',
  'categories',
  'transactions',
  'products',
  'movements',
  'parties',
  'sales',
  'purchases',
] as const
export type CollectionName = (typeof COLLECTIONS)[number]
