import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHash, timingSafeEqual } from 'node:crypto';

const ADMIN_COOKIE = 'admin_session';

const getAdminPasscode = () => {
  const passcode = process.env.ADMIN_PASSCODE;
  if (!passcode) {
    throw new Error('ADMIN_PASSCODE is not configured.');
  }
  return passcode;
};

const deriveSessionToken = (passcode: string) => {
  return createHash('sha256')
    .update(passcode)
    .update(process.env.SUPABASE_SERVICE_ROLE_KEY ?? '')
    .digest('hex');
};

export const isAdminSession = async () => {
  const cookieStore = await cookies();
  const stored = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!stored) return false;

  const expected = deriveSessionToken(getAdminPasscode());
  try {
    return timingSafeEqual(Buffer.from(stored), Buffer.from(expected));
  } catch {
    return false;
  }
};

export const assertAdminSession = async () => {
  if (!(await isAdminSession())) {
    redirect('/admin/login');
  }
};

export const createAdminSession = async () => {
  const cookieStore = await cookies();
  const token = deriveSessionToken(getAdminPasscode());
  cookieStore.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
};

export const destroyAdminSession = async () => {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
};

export const verifyAdminPasscode = (attempt: string) => {
  const expected = deriveSessionToken(getAdminPasscode());
  const attemptToken = deriveSessionToken(attempt);
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(attemptToken));
  } catch {
    return false;
  }
};

