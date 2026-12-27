'use server';

import { redirect } from 'next/navigation';
import {
  createAdminSession,
  destroyAdminSession,
  verifyAdminPasscode,
  isAdminSession,
} from '@/lib/auth';
import { translateServer } from '@/lib/i18n/server';

export type LoginState = {
  error?: string;
};

export const loginAction = async (_: LoginState, formData: FormData) => {
  const passcode = String(formData.get('passcode') ?? '');
  const nextPath = String(formData.get('next') ?? '/admin');

  if (!passcode) {
    return { error: await translateServer('Enter the admin passcode.') };
  }

  if (!verifyAdminPasscode(passcode)) {
    return { error: await translateServer('That passcode is not correct.') };
  }

  await createAdminSession();
  redirect(nextPath);
};

export const logoutAction = async () => {
  if (await isAdminSession()) {
    await destroyAdminSession();
  }
  redirect('/');
};
