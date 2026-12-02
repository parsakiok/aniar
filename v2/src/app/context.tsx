import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createProvider } from '../providers'
import { createServices, type Services } from '../services'
import type { Snapshot } from '../types'
import { formatMoney } from '../lib/money'
import { ToastProvider } from '../components/ui/Toast'

interface Ctx {
  svc: Services
  snap: Snapshot | null
  error: string | null
  reload: () => Promise<void>
}
const AppCtx = createContext<Ctx | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const svc = useMemo(() => createServices(createProvider()), [])
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setSnap(await svc.load())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در خواندن داده‌ها')
    }
  }, [svc])

  useEffect(() => {
    void reload()
    return svc.provider.subscribe(() => void reload())
  }, [svc, reload])

  useEffect(() => {
    if (snap) document.documentElement.dataset.theme = snap.settings.theme
  }, [snap])

  return (
    <AppCtx.Provider value={{ svc, snap, error, reload }}>
      <ToastProvider>{children}</ToastProvider>
    </AppCtx.Provider>
  )
}

export function useApp() {
  const c = useContext(AppCtx)
  if (!c) throw new Error('AppProvider missing')
  return c
}
/** داده‌ها (فقط پس از بارگذاری اولیه در دسترس است؛ App تضمین می‌کند) */
export function useData(): { snap: Snapshot; svc: Services; money: (n: number, unit?: boolean) => string } {
  const { snap, svc } = useApp()
  if (!snap) throw new Error('snapshot not ready')
  const cur = snap.settings.currency
  return { snap, svc, money: (n, unit = true) => formatMoney(n, cur, unit) }
}
