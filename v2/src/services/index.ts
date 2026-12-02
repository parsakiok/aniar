import type { DataProvider } from '../repositories/types'
import { makeCtx } from './context'
import { accountService } from './accountService'
import { categoryService } from './categoryService'
import { transactionService } from './transactionService'
import { inventoryService } from './inventoryService'
import { partyService } from './partyService'
import { invoiceService } from './invoiceService'
import { backupService, settingsService } from './settingsService'

export function createServices(provider: DataProvider) {
  const ctx = makeCtx(provider)
  return {
    provider,
    load: ctx.load,
    accounts: accountService(ctx),
    categories: categoryService(ctx),
    transactions: transactionService(ctx),
    inventory: inventoryService(ctx),
    parties: partyService(ctx),
    invoices: invoiceService(ctx),
    settings: settingsService(ctx),
    backup: backupService(ctx),
  }
}
export type Services = ReturnType<typeof createServices>
