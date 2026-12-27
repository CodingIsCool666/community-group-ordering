export const isSchemaCacheError = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;

  const record = error as { code?: string; message?: string };
  const code = record.code ?? '';
  const message = record.message ?? '';

  return code === 'PGRST205' || message.includes('schema cache');
};
