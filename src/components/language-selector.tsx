'use client';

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
    <label className={className}>
      <span className="sr-only">{t('Language selector')}</span>
      <select
        value={locale}
        onChange={handleChange}
        className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 hover:border-slate-400"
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
