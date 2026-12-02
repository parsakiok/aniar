import { LocalDataProvider, MemoryStorage } from '../providers/localProvider'
import { createServices } from '../services'

export function setup() {
  const provider = new LocalDataProvider(new MemoryStorage())
  const svc = createServices(provider)
  return { provider, svc }
}
export const D = '2026-12-01'
export async function mkAccount(svc: ReturnType<typeof setup>['svc'], name = 'صندوق', opening = 1_000_000) {
  return svc.accounts.create({ name, type: 'cash', openingBalance: opening })
}
