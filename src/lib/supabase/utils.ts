export const isSchemaCacheError = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;

  const record = error as { code?: string; message?: string };
  const code = record.code ?? '';
  const message = record.message ?? '';

  return code === 'PGRST205' || message.includes('schema cache');
};

export const isMissingColumnError = (error: unknown, column?: string) => {
  if (!error || typeof error !== 'object') return false;

  const record = error as { code?: string; message?: string };
  const code = record.code ?? '';
  const message = (record.message ?? '').toLowerCase();
  const normalizedColumn = column?.toLowerCase();

  if (code !== '42703' && !message.includes('does not exist')) {
    return false;
  }

  if (!normalizedColumn) {
    return true;
  }

  return message.includes(normalizedColumn);
};
