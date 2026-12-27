'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';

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
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const navId = useId();

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  useEffect(() => {
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('keyup', handleKeyUp);
    return () => document.removeEventListener('keyup', handleKeyUp);
  }, []);

  const handleLinkClick = () => {
    setIsOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative md:hidden">
      <button
        type="button"
        className="btn btn-ghost h-12 w-12 cursor-pointer rounded-full px-0 text-slate-600"
        aria-expanded={isOpen}
        aria-controls={navId}
        aria-label={buttonLabel}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="sr-only">{buttonLabel}</span>
        <span
          aria-hidden="true"
          className="flex h-full w-full flex-col items-center justify-center gap-1.5"
        >
          <span className={HAMBURGER_BAR_CLASS}></span>
          <span className={HAMBURGER_BAR_CLASS}></span>
          <span className={HAMBURGER_BAR_CLASS}></span>
        </span>
      </button>
      <nav
        id={navId}
        className={`absolute right-0 mt-3 min-w-[200px] rounded-[var(--radius)] border border-slate-200 bg-white p-2 shadow-[var(--shadow-soft)] ${
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        } transition-opacity duration-150 ease-out`}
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
    </div>
  );
}
