import { cookies } from 'next/headers';
import {
  DEFAULT_LOCALE,
  Locale,
  createTranslator,
  isLocale,
  translate,
  type TranslationParams,
} from './index';

export const getRequestLocale = async (): Promise<Locale> => {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get('lang')?.value;
  if (isLocale(cookieValue)) {
    return cookieValue;
  }
  return DEFAULT_LOCALE;
};

export const getTranslator = async () => createTranslator(await getRequestLocale());

export const translateServer = async (key: string, params?: TranslationParams) =>
  translate(await getRequestLocale(), key, params);
