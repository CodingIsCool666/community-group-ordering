'use client';

import { ChevronRight, Menu, X } from 'lucide-react';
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

export default function MobileNav({ links, buttonLabel, navLabel }: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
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

  const handleLinkClick = () => {
    setIsOpen(false);
  };

  return (
    <div
      ref={wrapperRef}
      className="relative min-[52.5rem]:hidden"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
      onKeyDown={(event) => {
        if (isOpen && event.key === 'Escape') {
          setIsOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="glass grid size-11 place-items-center rounded-full transition-transform active:scale-95"
        aria-expanded={isOpen}
        aria-controls={navId}
        aria-label={buttonLabel}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
      </button>
      <nav
        id={navId}
        inert={!isOpen}
        className={`glass absolute right-0 mt-2 w-56 origin-top-right rounded-3xl p-2 transition duration-200 ease-out ${
          isOpen ? 'scale-100 opacity-100' : 'invisible scale-95 opacity-0'
        }`}
        aria-label={navLabel}
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="site-link w-full justify-between"
            onClick={handleLinkClick}
          >
            {link.label}
            <ChevronRight aria-hidden="true" size={16} className="text-slate-500" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
