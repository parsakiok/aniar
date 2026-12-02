import type { Account, Category, CollectionName, Entity, Party, Product, Purchase, Sale, Settings, Snapshot, StockMovement, Transaction } from '../types'

export type NewEntity<T extends Entity> = Omit<T, 'id' | 'businessId' | 'createdAt' | 'updatedAt'> & { id?: string }

/** رابط Repository؛ پیاده‌سازی آینده Supabase همین رابط را رعایت می‌کند. */
export interface Repository<T extends Entity> {
  list(): Promise<T[]>
  get(id: string): Promise<T | null>
  create(data: NewEntity<T>): Promise<T>
  update(id: string, patch: Partial<Omit<T, 'id' | 'businessId' | 'createdAt'>>): Promise<T>
  remove(id: string): Promise<void>
}

export interface SettingsRepository {
  get(): Promise<Settings>
  save(patch: Partial<Omit<Settings, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>>): Promise<Settings>
}

export interface Repositories {
  accounts: Repository<Account>
  categories: Repository<Category>
  transactions: Repository<Transaction>
  products: Repository<Product>
  movements: Repository<StockMovement>
  parties: Repository<Party>
  sales: Repository<Sale>
  purchases: Repository<Purchase>
  settings: SettingsRepository
}

export type BackupData = Omit<Snapshot, never> & { format: 'anyar-backup'; version: 1; exportedAt: string }

export interface DataProvider {
  readonly name: 'local' | 'supabase'
  /** توضیح قابل نمایش برای کاربر درباره محل ذخیره‌سازی */
  readonly storageNote: string
  readonly repos: Repositories
  loadSnapshot(): Promise<Snapshot>
  /** اجرای چند نوشتن به‌صورت اتمیک (در صورت خطا همه برگردانده می‌شوند) */
  batch<R>(fn: () => Promise<R>): Promise<R>
  subscribe(listener: () => void): () => void
  exportAll(): Promise<BackupData>
  importAll(data: unknown): Promise<void>
  clearAll(): Promise<void>
  readonly collections: readonly CollectionName[]
}
