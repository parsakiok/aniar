import { ArrowLeftRight, BarChart3, Bell, Boxes, FileText, HandCoins, LayoutDashboard, Package, Receipt, Settings, ShoppingBasket, ShoppingCart, TrendingDown, TrendingUp, Truck, Users, Wallet, Wheat, type LucideIcon } from 'lucide-react'

export interface NavItem { to: string; label: string; icon: LucideIcon }
export interface NavGroup { title: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { title: 'نمای کلی', items: [{ to: '/', label: 'داشبورد', icon: LayoutDashboard }] },
  {
    title: 'مالی',
    items: [
      { to: '/income', label: 'درآمدها', icon: TrendingUp },
      { to: '/expenses', label: 'هزینه‌ها', icon: TrendingDown },
      { to: '/transactions', label: 'تراکنش‌ها', icon: ArrowLeftRight },
      { to: '/accounts', label: 'حساب‌ها', icon: Wallet },
    ],
  },
  {
    title: 'انبار',
    items: [
      { to: '/inventory', label: 'موجودی انبار', icon: Boxes },
      { to: '/products', label: 'کالاها', icon: Package },
      { to: '/materials', label: 'مواد اولیه', icon: Wheat },
    ],
  },
  {
    title: 'عملیات',
    items: [
      { to: '/sales', label: 'فروش', icon: ShoppingCart },
      { to: '/purchases', label: 'خرید', icon: ShoppingBasket },
      { to: '/customers', label: 'مشتریان', icon: Users },
      { to: '/suppliers', label: 'تأمین‌کنندگان', icon: Truck },
      { to: '/debts', label: 'بدهی و طلب', icon: HandCoins },
    ],
  },
  {
    title: 'سیستم',
    items: [
      { to: '/reports', label: 'گزارش‌ها', icon: BarChart3 },
      { to: '/notifications', label: 'اعلان‌ها', icon: Bell },
      { to: '/settings', label: 'تنظیمات', icon: Settings },
    ],
  },
]
export const BOTTOM: NavItem[] = [
  { to: '/', label: 'داشبورد', icon: LayoutDashboard },
  { to: '/sales', label: 'فروش', icon: ShoppingCart },
  { to: '/purchases', label: 'خرید', icon: ShoppingBasket },
  { to: '/inventory', label: 'انبار', icon: Boxes },
]
export { Receipt, FileText }
