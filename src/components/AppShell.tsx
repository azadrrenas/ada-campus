'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowLeftRight, BarChart3, LayoutDashboard, LogOut, MapPin, Menu, Package, PackageMinus, PackagePlus,
  Settings, ShoppingCart, SlidersHorizontal, Tags, Truck, Undo2, Users, X, Warehouse,
} from 'lucide-react';
import { useT } from '@/i18n/client';
import { can, type Permission, type Role } from '@/lib/permissions';
import { LanguageSwitcher } from './LanguageSwitcher';

const NAV: { href: string; key: string; icon: React.ComponentType<{ className?: string }>; perm: Permission }[] = [
  { href: '/dashboard', key: 'nav.dashboard', icon: LayoutDashboard, perm: 'dashboard.view' },
  { href: '/products', key: 'nav.products', icon: Package, perm: 'catalog.view' },
  { href: '/categories', key: 'nav.categories', icon: Tags, perm: 'catalog.view' },
  { href: '/suppliers', key: 'nav.suppliers', icon: Truck, perm: 'catalog.view' },
  { href: '/locations', key: 'nav.locations', icon: MapPin, perm: 'catalog.view' },
  { href: '/movements', key: 'nav.movements', icon: ArrowLeftRight, perm: 'movements.view' },
  { href: '/receiving', key: 'nav.receiving', icon: PackagePlus, perm: 'stock.post' },
  { href: '/issuing', key: 'nav.issuing', icon: PackageMinus, perm: 'stock.post' },
  { href: '/returns', key: 'nav.returns', icon: Undo2, perm: 'stock.post' },
  { href: '/adjustments', key: 'nav.adjustments', icon: SlidersHorizontal, perm: 'movements.view' },
  { href: '/low-stock', key: 'nav.lowStock', icon: AlertTriangle, perm: 'stock.view' },
  { href: '/purchase-orders', key: 'nav.purchaseOrders', icon: ShoppingCart, perm: 'po.view' },
  { href: '/reports', key: 'nav.reports', icon: BarChart3, perm: 'reports.view' },
  { href: '/users', key: 'nav.users', icon: Users, perm: 'users.manage' },
  { href: '/settings', key: 'nav.settings', icon: Settings, perm: 'settings.view' },
];

export function AppShell({ role, userName, logout, children }: { role: Role; userName: string; logout: () => Promise<void>; children: React.ReactNode }) {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((n) => can(role, n.perm));

  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
      {items.map(({ href, key, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + '/');
        return (
          <Link key={href} href={href} onClick={() => setOpen(false)}
            className={clsx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
              active ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800 hover:text-white')}>
            <Icon className="h-4 w-4 shrink-0" />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
  const brand = (
    <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-5">
      <Warehouse className="h-6 w-6 text-brand-400" />
      <div className="leading-tight">
        <p className="text-sm font-semibold text-white">Ada Campus Stores</p>
        <p className="text-[11px] text-slate-400">{t('app.tagline')}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 lg:fixed lg:inset-y-0 lg:flex">{brand}{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-slate-900">
            <button className="absolute right-3 top-4 text-slate-300" onClick={() => setOpen(false)} aria-label={t('common.close')}><X className="h-5 w-5" /></button>
            {brand}{nav}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="btn-ghost lg:hidden !p-2" onClick={() => setOpen(true)} aria-label={t('common.menu')}><Menu className="h-5 w-5" /></button>
          <div className="hidden text-sm text-slate-500 sm:block lg:hidden" />
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitcher />
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-medium text-slate-800">{userName}</p>
              <p className="text-xs text-slate-500">{t(`role.${role}`)}</p>
            </div>
            <form action={logout}>
              <button type="submit" className="btn-secondary !px-2.5" title={t('auth.logout')}><LogOut className="h-4 w-4" /><span className="hidden md:inline">{t('auth.logout')}</span></button>
            </form>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
