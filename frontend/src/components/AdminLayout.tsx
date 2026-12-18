import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { PageRoute } from '../types/store';

interface AdminLayoutProps {
  title: string;
  subtitle: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ title, subtitle, headerActions, children }) => {
  const { route, navigate, logoutAdmin, adminRole, setAdminRole } = useStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems: { route: PageRoute; icon: string; label: string; ownerOnly?: boolean }[] = [
    { route: 'admin-dashboard', icon: 'dashboard', label: 'Dashboard & Reports' },
    { route: 'admin-products', icon: 'inventory_2', label: 'Products, Variants & Cats' },
    { route: 'admin-orders', icon: 'local_shipping', label: 'Orders, Payments & Ship' },
    { route: 'admin-customers', icon: 'group', label: 'Customers, Consult & PoD' },
    { route: 'admin-cms', icon: 'campaign', label: 'Coupons, CMS & SEO' },
    { route: 'admin-settings', icon: 'settings', label: 'Settings & Backups', ownerOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.ownerOnly || adminRole === 'Owner');

  const SidebarContent = (
    <>
      <div className="flex flex-col gap-6">
        <button
          type="button"
          onClick={() => navigate('admin-dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="w-9 h-9 rounded-full bg-light-primary-container flex items-center justify-center text-light-primary shrink-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              wb_sunny
            </span>
          </span>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface whitespace-nowrap">Astro Logical™</span>
            <span className="font-label text-label-sm text-light-primary whitespace-nowrap">Studio Admin (17 Modules)</span>
          </div>
        </button>

        <nav className="flex flex-col gap-1" aria-label="Admin Navigation">
          {visibleNav.map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  navigate(item.route);
                }}
                className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 font-label text-label-lg text-left transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-2">
        <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3 flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-light-on-surface-variant">Active Access Role</span>
          <select
            value={adminRole}
            onChange={(e) => {
              const nextRole = e.target.value as 'Owner' | 'Support Staff';
              setAdminRole(nextRole);
              if (nextRole === 'Support Staff' && route === 'admin-settings') {
                navigate('admin-dashboard');
              }
            }}
            aria-label="Switch Admin Role"
            className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-label text-label-sm"
          >
            <option value="Owner">Owner (Full Access)</option>
            <option value="Support Staff">Support Staff (Restricted)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => navigate('home')}
          className="rounded-lg border border-light-outline-variant px-3.5 py-2 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low text-center"
        >
          View Storefront
        </button>

        <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3.5 flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-light-on-surface">
              {adminRole === 'Owner' ? 'Maniesh RK' : 'Operations Desk'}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">{adminRole}</span>
          </div>
          <button
            type="button"
            onClick={logoutAdmin}
            aria-label="Sign out"
            className="text-light-on-surface-variant hover:text-error"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              logout
            </span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-light-surface-container-low text-light-on-surface">
      <aside className="hidden lg:flex w-68 shrink-0 min-h-screen bg-light-surface border-r border-light-outline-variant p-5 flex-col justify-between gap-6">
        {SidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-space-black/50" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-68 bg-light-surface h-full p-5 flex flex-col justify-between gap-6 border-r border-light-outline-variant overflow-y-auto">
            {SidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="min-h-20 py-3 bg-light-surface border-b border-light-outline-variant px-4 md:px-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open Admin Menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-light-outline-variant text-light-on-surface"
            >
              <span className="material-symbols-outlined text-title-md">menu</span>
            </button>
            <div>
              <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
              <p className="font-body text-body-md text-light-on-surface-variant">{subtitle}</p>
            </div>
          </div>
          {headerActions && <div className="flex flex-wrap items-center gap-3 shrink-0">{headerActions}</div>}
        </header>

        <main className="p-4 md:p-8 flex flex-col gap-6">{children}</main>
      </div>
    </div>
  );
};
