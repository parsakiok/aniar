import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { useApp } from './context'
import { AppShell } from '../layouts/AppShell'
import { Button } from '../components/ui/Button'

const Dashboard = lazy(() => import('../features/dashboard/DashboardPage'))
const TxPage = lazy(() => import('../features/finance/TxPage'))
const TransactionsPage = lazy(() => import('../features/finance/TransactionsPage'))
const AccountsPage = lazy(() => import('../features/finance/AccountsPage'))
const InventoryPage = lazy(() => import('../features/inventory/InventoryPage'))
const ItemsPage = lazy(() => import('../features/inventory/ItemsPage'))
const InvoicesPage = lazy(() => import('../features/invoices/InvoicesPage'))
const PartiesPage = lazy(() => import('../features/parties/PartiesPage'))
const DebtsPage = lazy(() => import('../features/debts/DebtsPage'))
const ReportsPage = lazy(() => import('../features/reports/ReportsPage'))
const NotificationsPage = lazy(() => import('../features/settings/NotificationsPage'))
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'))

const Loading = () => <div className="empty">در حال بارگذاری…</div>

export function App() {
  const { snap, error, reload } = useApp()
  if (error)
    return (
      <div className="empty" style={{ minHeight: '100vh' }}>
        <h2>خطا در بارگذاری داده‌ها</h2>
        <p style={{ maxWidth: 480 }}>{error}</p>
        <Button variant="primary" onClick={() => void reload()}>تلاش مجدد</Button>
      </div>
    )
  if (!snap) return <Loading />
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="income" element={<TxPage kind="income" />} />
          <Route path="expenses" element={<TxPage kind="expense" />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="accounts" element={<AccountsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="products" element={<ItemsPage kind="product" />} />
          <Route path="materials" element={<ItemsPage kind="material" />} />
          <Route path="sales" element={<InvoicesPage kind="sale" />} />
          <Route path="purchases" element={<InvoicesPage kind="purchase" />} />
          <Route path="customers" element={<PartiesPage kind="customer" />} />
          <Route path="suppliers" element={<PartiesPage kind="supplier" />} />
          <Route path="debts" element={<DebtsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<div className="empty"><h2>صفحه پیدا نشد</h2></div>} />
        </Route>
      </Routes>
    </Suspense>
  )
}
