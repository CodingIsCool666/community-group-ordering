import { z } from 'zod';

export const minimumQuantitySchema = z.preprocess((value) => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') return value.trim() ? Number(value) : null;
  return value;
}, z.number().int().min(1).max(2147483647).nullable());
