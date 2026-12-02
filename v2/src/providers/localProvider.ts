import { COLLECTIONS } from '../types'
import type { CollectionName, Entity, Settings, Snapshot } from '../types'
import type { BackupData, DataProvider, NewEntity, Repositories, Repository } from '../repositories/types'
import { newId, nowIso } from '../lib/id'
import { DEFAULT_BUSINESS_ID, defaultCategories, defaultSettings } from './defaults'

export interface StorageAdapter {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** حافظه موقت برای تست یا وقتی localStorage در دسترس نیست */
export class MemoryStorage implements StorageAdapter {
  private m = new Map<string, string>()
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
}

const PREFIX = 'anyar:v2:'
const SETTINGS_KEY = PREFIX + 'settings'
const SEEDED_KEY = PREFIX + 'seeded'

export class StorageError extends Error {}

/**
 * ذخیره‌سازی محلی مرورگر (localStorage).
 * ⚠️ این داده‌ها فقط روی همین مرورگر هستند؛ همگام‌سازی سرور/ابری نیستند و با پاک‌کردن اطلاعات مرورگر از بین می‌روند.
 */
export class LocalDataProvider implements DataProvider {
  readonly name = 'local' as const
  readonly storageNote = 'ذخیره‌سازی محلی مرورگر — فقط روی همین دستگاه، بدون همگام‌سازی ابری'
  readonly collections = COLLECTIONS
  readonly repos: Repositories
  private listeners = new Set<() => void>()
  private batchDepth = 0
  private dirty = false

  constructor(private storage: StorageAdapter = new MemoryStorage()) {
    if (!this.storage.getItem(SEEDED_KEY)) this.seed()
    const repo = <T extends Entity>(name: CollectionName) => this.makeRepo<T>(name)
    this.repos = {
      accounts: repo('accounts'),
      categories: repo('categories'),
      transactions: repo('transactions'),
      products: repo('products'),
      movements: repo('movements'),
      parties: repo('parties'),
      sales: repo('sales'),
      purchases: repo('purchases'),
      settings: {
        get: async () => this.readSettings(),
        save: async (patch) => {
          const next: Settings = { ...this.readSettings(), ...patch, updatedAt: nowIso() }
          this.write(SETTINGS_KEY, next)
          this.emit()
          return next
        },
      },
    }
  }

  private seed() {
    this.write(PREFIX + 'categories', defaultCategories())
    this.write(SETTINGS_KEY, defaultSettings())
    this.storage.setItem(SEEDED_KEY, '1')
  }

  private read<T>(key: string, fallback: T): T {
    const raw = this.storage.getItem(key)
    if (!raw) return fallback
    try {
      return JSON.parse(raw) as T
    } catch {
      throw new StorageError(`داده ذخیره‌شده «${key}» خراب است.`)
    }
  }
  private write(key: string, value: unknown) {
    try {
      this.storage.setItem(key, JSON.stringify(value))
    } catch {
      throw new StorageError('ذخیره‌سازی ناموفق بود (حافظه مرورگر پر یا مسدود است).')
    }
  }
  private readSettings(): Settings {
    return { ...defaultSettings(), ...this.read<Partial<Settings>>(SETTINGS_KEY, {}) }
  }
  private emit() {
    if (this.batchDepth > 0) {
      this.dirty = true
      return
    }
    this.listeners.forEach((l) => l())
  }

  private makeRepo<T extends Entity>(name: CollectionName): Repository<T> {
    const key = PREFIX + name
    const all = () => this.read<T[]>(key, [])
    return {
      list: async () => all(),
      get: async (id) => all().find((x) => x.id === id) ?? null,
      create: async (data: NewEntity<T>) => {
        const now = nowIso()
        const item = { businessId: DEFAULT_BUSINESS_ID, createdAt: now, updatedAt: now, ...data, id: data.id ?? newId() } as unknown as T
        this.write(key, [...all(), item])
        this.emit()
        return item
      },
      update: async (id, patch) => {
        const list = all()
        const i = list.findIndex((x) => x.id === id)
        if (i < 0) throw new StorageError('رکورد پیدا نشد.')
        const next = { ...list[i], ...patch, id, updatedAt: nowIso() } as T
        list[i] = next
        this.write(key, list)
        this.emit()
        return next
      },
      remove: async (id) => {
        this.write(key, all().filter((x) => x.id !== id))
        this.emit()
      },
    }
  }

  async loadSnapshot(): Promise<Snapshot> {
    const s = { settings: this.readSettings() } as Snapshot
    for (const c of COLLECTIONS) (s as unknown as Record<string, unknown>)[c] = this.read(PREFIX + c, [])
    return s
  }

  async batch<R>(fn: () => Promise<R>): Promise<R> {
    const keys = [...COLLECTIONS.map((c) => PREFIX + c), SETTINGS_KEY]
    const backup = keys.map((k) => [k, this.storage.getItem(k)] as const)
    this.batchDepth++
    try {
      const r = await fn()
      return r
    } catch (e) {
      for (const [k, v] of backup) {
        if (v === null) this.storage.removeItem(k)
        else this.storage.setItem(k, v)
      }
      this.dirty = true
      throw e
    } finally {
      this.batchDepth--
      if (this.batchDepth === 0 && this.dirty) {
        this.dirty = false
        this.listeners.forEach((l) => l())
      }
    }
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async exportAll(): Promise<BackupData> {
    const snap = await this.loadSnapshot()
    return { format: 'anyar-backup', version: 1, exportedAt: nowIso(), ...snap }
  }

  async importAll(data: unknown): Promise<void> {
    const d = data as Partial<BackupData> | null
    if (!d || d.format !== 'anyar-backup' || d.version !== 1) throw new StorageError('فایل پشتیبان معتبر نیست.')
    for (const c of COLLECTIONS) if (!Array.isArray(d[c])) throw new StorageError(`بخش «${c}» در فایل پشتیبان وجود ندارد.`)
    await this.batch(async () => {
      for (const c of COLLECTIONS) this.write(PREFIX + c, d[c])
      this.write(SETTINGS_KEY, { ...defaultSettings(), ...(d.settings ?? {}) })
      this.emit()
    })
  }

  async clearAll(): Promise<void> {
    await this.batch(async () => {
      for (const c of COLLECTIONS) this.storage.removeItem(PREFIX + c)
      this.storage.removeItem(SETTINGS_KEY)
      this.storage.removeItem(SEEDED_KEY)
      this.seed()
      this.emit()
    })
  }
}

export function createBrowserProvider(): LocalDataProvider {
  try {
    const k = PREFIX + 'probe'
    localStorage.setItem(k, '1')
    localStorage.removeItem(k)
    return new LocalDataProvider(localStorage)
  } catch {
    return new LocalDataProvider(new MemoryStorage())
  }
}
