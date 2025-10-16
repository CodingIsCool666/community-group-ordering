'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { importMenuAction, type MenuImportState } from './actions';
import { useTranslations } from '@/components/language-provider';

type MenuImportFormat = 'yaml' | 'csv' | 'json';

const initialState: MenuImportState = {};

const SubmitButton = ({
  idleLabel,
  pendingLabel,
}: {
  idleLabel: string;
  pendingLabel: string;
}) => {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="inline-flex h-12 items-center justify-center rounded-md bg-slate-900 px-6 font-semibold text-white shadow hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-60"
      disabled={pending}
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
};

export default function MenuImportForm() {
  const t = useTranslations();
  const [state, formAction] = useActionState(importMenuAction, initialState);
  const [format, setFormat] = useState<MenuImportFormat>('yaml');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  useEffect(() => {
    if (state?.success) {
      setSelectedFileName(null);
    }
  }, [state?.success]);

  const summary = state?.summary;

  const formatOptions = useMemo(
    () => [
      { label: t('YAML / JSON'), value: 'yaml' as MenuImportFormat },
      { label: t('CSV'), value: 'csv' as MenuImportFormat },
    ],
    [t],
  );

  return (
    <form className="space-y-6" action={formAction}>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <label className="text-sm font-semibold uppercase tracking-wide text-slate-600">
            {t('Menu format')}
          </label>
          <div className="flex flex-wrap gap-3">
            {formatOptions.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${
                  format === option.value
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name="format"
                  value={option.value}
                  checked={format === option.value}
                  onChange={() => setFormat(option.value)}
                />
                {option.label}
              </label>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <label
            htmlFor="file"
            className="text-sm font-semibold uppercase tracking-wide text-slate-600"
          >
            {t('Upload file')}
          </label>
          <input
            id="file"
            name="file"
            type="file"
            accept={format === 'csv' ? '.csv' : '.yaml,.yml,.json'}
            className="w-full rounded-md border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-600"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                setSelectedFileName(file.name);
                const ext = file.name.split('.').pop()?.toLowerCase();
                if (ext === 'csv') setFormat('csv');
                if (ext === 'yaml' || ext === 'yml' || ext === 'json') setFormat('yaml');
              } else {
                setSelectedFileName(null);
              }
            }}
          />
          {selectedFileName && (
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {t('Loaded: {{file}}', { file: selectedFileName })}
            </p>
          )}
        </div>
      </div>
      <div className="space-y-3">
        <label
          htmlFor="contents"
          className="text-sm font-semibold uppercase tracking-wide text-slate-600"
        >
          {t('Or paste menu text')}
        </label>
        <textarea
          id="contents"
          name="contents"
          rows={12}
          className="w-full rounded-md border border-slate-200 bg-white px-4 py-3 font-mono text-sm text-slate-800 shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
          placeholder={t('Paste YAML, JSON, or CSV menu...')}
        />
      </div>
      {state?.error && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.error}
        </div>
      )}
      {summary && (
        <div className="space-y-2 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <p className="font-semibold">{t('Menu changes applied')}</p>
          <ul className="space-y-1">
            <li>
              {t('Categories: {{created}} new / {{updated}} updated / {{removed}} removed', {
                created: summary.categories.created,
                updated: summary.categories.updated,
                removed: summary.categories.removed,
              })}
            </li>
            <li>
              {t('Items: {{created}} new / {{updated}} updated / {{removed}} removed', {
                created: summary.items.created,
                updated: summary.items.updated,
                removed: summary.items.removed,
              })}
            </li>
            <li>
              {t('Options: {{created}} new / {{updated}} updated / {{removed}} removed', {
                created: summary.options.created,
                updated: summary.options.updated,
                removed: summary.options.removed,
              })}
            </li>
            <li>
              {t('Option values: {{created}} new / {{updated}} updated / {{removed}} removed', {
                created: summary.values.created,
                updated: summary.values.updated,
                removed: summary.values.removed,
              })}
            </li>
          </ul>
        </div>
      )}
      <div className="flex items-center justify-end">
        <SubmitButton pendingLabel={t('Importing...')} idleLabel={t('Import menu')} />
      </div>
    </form>
  );
}
