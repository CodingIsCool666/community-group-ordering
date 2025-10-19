'use client';

import { useRef } from 'react';
import Link from 'next/link';

type NavLink = {
  href: string;
  label: string;
};

type MobileNavProps = {
  links: NavLink[];
  buttonLabel: string;
  navLabel: string;
};

const HAMBURGER_BAR_CLASS =
  'block h-0.5 w-5 rounded-full bg-current transition-transform duration-150 ease-out';

export default function MobileNav({ links, buttonLabel, navLabel }: MobileNavProps) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  const handleLinkClick = () => {
    const details = detailsRef.current;
    if (details) {
      details.open = false;
    }
  };

  return (
    <details ref={detailsRef} className="relative md:hidden">
      <summary
        className="btn btn-ghost h-10 w-10 cursor-pointer rounded-full px-0 text-slate-600"
        aria-label={buttonLabel}
      >
        <span className="sr-only">{buttonLabel}</span>
        <span
          aria-hidden="true"
          className="flex h-full w-full flex-col items-center justify-center gap-1"
        >
          <span className={HAMBURGER_BAR_CLASS}></span>
          <span className={HAMBURGER_BAR_CLASS}></span>
          <span className={HAMBURGER_BAR_CLASS}></span>
        </span>
      </summary>
      <nav
        className="absolute right-0 mt-2 min-w-[200px] rounded-[var(--radius)] border border-slate-200 bg-white p-2 shadow-[var(--shadow-soft)]"
        aria-label={navLabel}
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="block rounded-[calc(var(--radius)/1.5)] px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            onClick={handleLinkClick}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
