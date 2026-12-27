'use client';

import { useCallback } from 'react';
import { cn } from '@/lib/utils';

type ExportCsvButtonProps = {
  filename: string;
  rows: (string | number)[][];
  className?: string;
  label?: string;
};

export const ExportCsvButton = ({
  filename,
  rows,
  className,
  label = 'Export CSV',
}: ExportCsvButtonProps) => {
  const handleClick = useCallback(() => {
    if (!rows.length) {
      return;
    }

    const csvBody = rows
      .map((row) =>
        row
          .map((value) => {
            const normalized = String(value);
            const escaped = normalized.replaceAll('"', '""');
            return `"${escaped}"`;
          })
          .join(','),
      )
      .join('\n');

    const csv = `\uFEFF${csvBody}`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();

    URL.revokeObjectURL(url);
  }, [filename, rows]);

  return (
    <button
      type="button"
      className={cn(
        'no-print inline-flex items-center rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100',
        className,
      )}
      onClick={handleClick}
    >
      {label}
    </button>
  );
};
