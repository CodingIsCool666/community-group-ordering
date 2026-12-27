'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, ChefHat, LayoutDashboard, LogOut, Utensils } from 'lucide-react';
import { logoutAction } from '@/app/admin/login/actions';
import { useTranslations } from '@/components/language-provider';

const sections = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/menu', label: 'Menu', icon: Utensils },
  { href: '/admin/events', label: 'Events', icon: CalendarDays },
  { href: '/kitchen', label: 'Kitchen', icon: ChefHat },
];

export function StaffNavigation() {
  const t = useTranslations();
  const current = usePathname().replace(/^\/admin\/admin(?=\/|$)/, '/admin');
  return (
    <div className="no-print mb-6 flex items-center justify-between gap-2 sm:mb-8">
      <nav
        aria-label={t('Operations Console')}
        className="glass flex min-w-0 flex-1 items-stretch rounded-[26px] p-1 sm:flex-none sm:gap-1 sm:rounded-full"
      >
        {sections.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={current === href ? 'page' : undefined}
            className="flex min-h-11 flex-auto flex-col items-center justify-center gap-1 rounded-[22px] px-1 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-white/80 aria-[current=page]:bg-[var(--tint)] aria-[current=page]:text-[var(--primary)] sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-sm"
          >
            <Icon size={18} aria-hidden />
            {t(label)}
          </Link>
        ))}
      </nav>
      <form action={logoutAction}>
        <button type="submit" className="btn btn-ghost min-w-11 px-0 text-sm sm:px-4" aria-label={t('Sign out')}>
          <LogOut size={17} aria-hidden />
          <span className="hidden sm:inline">{t('Sign out')}</span>
        </button>
      </form>
    </div>
  );
}
