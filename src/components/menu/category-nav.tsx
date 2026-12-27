'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from '@/components/language-provider';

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
      const navBottom = navRef.current?.getBoundingClientRect().bottom ?? 0;
      let current: string | undefined = categories[0]?.id;
      for (const category of categories) {
        const section = document.getElementById(`category-${category.id}`);
        if (section && section.getBoundingClientRect().top <= navBottom + 24) current = category.id;
      }
      // Several short sections can share the same final scroll position.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        const target = categories.find(category => window.location.hash === `#category-${category.id}`);
        const section = target && document.getElementById(`category-${target.id}`);
        if (target && section && section.getBoundingClientRect().top >= navBottom) {
          current = target.id;
        } else if (window.scrollY > 0) {
          current = categories.at(-1)?.id;
        }
      }
      setActiveId(current);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateActiveCategory);
    };
    scheduleUpdate();
    window.addEventListener('hashchange', scheduleUpdate);
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', scheduleUpdate);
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
      className="menu-categories glass sticky z-20 rounded-full"
    >
      <div ref={scrollerRef} className="flex gap-1 overflow-x-auto overscroll-x-contain rounded-full p-1 [scrollbar-width:none]">
        {categories.map((category) => {
          const active = activeId === category.id;
          return (
            <a
              key={category.id}
              href={`#category-${category.id}`}
              aria-current={active ? 'location' : undefined}
              className="menu-category-chip inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-2.5 sm:px-4 text-[.9375rem] font-semibold text-slate-600 hover:bg-slate-100 focus-visible:-outline-offset-2"
            >
              {category.name}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
