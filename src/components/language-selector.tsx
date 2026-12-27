'use client';

import { ChevronDown, Globe2 } from 'lucide-react';
import { ChangeEvent } from 'react';
import { useLanguage, useTranslations } from './language-provider';
import { Locale, SUPPORTED_LOCALES, getLabelForLocale } from '@/lib/i18n';

type LanguageSelectorProps = {
  className?: string;
};

export default function LanguageSelector({ className }: LanguageSelectorProps) {
  const { locale, setLocale } = useLanguage();
  const t = useTranslations();

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextLocale = event.target.value as Locale;
    if (SUPPORTED_LOCALES.includes(nextLocale)) {
      setLocale(nextLocale);
    }
  };

  return (
    <label className={`glass relative has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ring)] inline-flex h-11 w-11 sm:w-auto items-center justify-center gap-2 rounded-full sm:px-4 ${className ?? ''}`}>
      <Globe2 size={19} aria-hidden="true" />
      <span aria-hidden="true" className="hidden text-sm font-semibold sm:inline">{getLabelForLocale(locale)}</span>
      <ChevronDown size={14} aria-hidden="true" className="hidden sm:block" />
      <span className="sr-only">{t('Language selector')}</span>
      <select
        value={locale}
        onChange={handleChange}
        className="absolute inset-0 -m-px h-[calc(100%+2px)] w-[calc(100%+2px)] appearance-none rounded-full opacity-0"
      >
        {SUPPORTED_LOCALES.map((value) => (
          <option key={value} value={value}>
            {getLabelForLocale(value)}
          </option>
        ))}
      </select>
    </label>
  );
}
