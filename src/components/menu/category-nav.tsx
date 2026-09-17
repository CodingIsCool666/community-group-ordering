'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from '@/components/language-provider';
import { cn } from '@/lib/utils';

type Category = { id: string; name: string };

export function CategoryNav({ categories }: { categories: Category[] }) {
  const t = useTranslations();
  const navRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string | undefined>(categories[0]?.id);

  useEffect(() => {
    let frame = 0;
    const updateActiveCategory = () => {
      frame = 0;
      // The mobile nav is sticky; desktop sections sit beneath the site header.
      const marker = Math.max(112, (navRef.current?.getBoundingClientRect().bottom ?? 0) + 16);
      let current: string | undefined = categories[0]?.id;
      for (const category of categories) {
        const section = document.getElementById(`category-${category.id}`);
        if (section && section.getBoundingClientRect().top <= marker) current = category.id;
      }
      // Short final sections cannot always reach the sticky header.
      if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = categories.at(-1)?.id;
      }
      setActiveId(current);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateActiveCategory);
    };
    scheduleUpdate();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [categories]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const active = scroller?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!scroller || !active) return;
    const bounds = scroller.getBoundingClientRect();
    const chip = active.getBoundingClientRect();
    const offset = chip.left < bounds.left
      ? chip.left - bounds.left - 4
      : chip.right > bounds.right ? chip.right - bounds.right + 4 : 0;
    if (offset) {
      scroller.scrollTo({
        left: scroller.scrollLeft + offset,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  }, [activeId]);

  return (
    <nav
      ref={navRef}
      aria-label={t('Categories')}
      className="sticky top-[calc(72px+env(safe-area-inset-top))] z-20 -mx-4 border-b border-slate-200 bg-[var(--bg)] px-4 lg:static lg:mx-0 lg:px-0"
    >
      <div ref={scrollerRef} className="flex gap-2 overflow-x-auto overscroll-x-contain px-1 py-3">
        {categories.map((category) => {
          const active = activeId === category.id;
          return (
            <a
              key={category.id}
              href={`#category-${category.id}`}
              aria-current={active ? 'location' : undefined}
              className={cn(
                'menu-category-chip inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 text-base font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]',
                active
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-[var(--primary)] hover:bg-blue-50 hover:text-[var(--primary)]',
              )}
            >
              <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full bg-current transition-opacity', active ? 'opacity-100' : 'opacity-30')} />
              {category.name}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
