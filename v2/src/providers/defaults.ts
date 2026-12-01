import type { Category, CategoryKind, Settings } from '../types'
import { nowIso } from '../lib/id'

export const DEFAULT_BUSINESS_ID = 'local-business'

export function defaultSettings(): Settings {
  const now = nowIso()
  return {
    id: 'settings',
    businessId: DEFAULT_BUSINESS_ID,
    createdAt: now,
    updatedAt: now,
    businessName: 'کسب‌وکار من',
    ownerName: '',
    logo: '',
    currency: 'toman',
    theme: 'dark',
    taxEnabled: false,
    taxRate: 10,
    allowNegativeStock: false,
    allowNegativeAccounts: false,
    notify: { lowStock: true, debtsDue: true, sales: false, purchases: false, transactions: false },
    nextSaleNumber: 1,
    nextPurchaseNumber: 1,
  }
}

const PRESETS: Record<CategoryKind, [string, string][]> = {
  income: [['فروش متفرقه', '#3ddc84'], ['سایر درآمدها', '#2fbf71']],
  expense: [
    ['خرید کالا', '#e5484d'], ['اجاره', '#f76b15'], ['حقوق', '#ffb224'], ['قبوض', '#d6409f'], ['حمل‌ونقل', '#8e4ec6'],
    ['تجهیزات', '#3e63dd'], ['تعمیرات', '#12a594'], ['بازاریابی', '#0090ff'], ['هزینه‌های متفرقه', '#8b8d98'],
  ],
  product: [['عمومی', '#8b8d98']],
  purchase: [['عمومی', '#8b8d98']],
  business: [['عمومی', '#8b8d98']],
}

export function defaultCategories(): Category[] {
  const now = nowIso()
  const out: Category[] = []
  ;(Object.keys(PRESETS) as CategoryKind[]).forEach((kind) => {
    PRESETS[kind].forEach(([name, color], i) => {
      out.push({ id: `cat-${kind}-${i + 1}`, businessId: DEFAULT_BUSINESS_ID, createdAt: now, updatedAt: now, kind, name, color, icon: 'tag', description: '', sort: i })
    })
  })
  return out
}
