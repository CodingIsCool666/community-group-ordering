'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { loginAction, type LoginState } from './actions';
import { useTranslations } from '@/components/language-provider';

const initialState: LoginState = {};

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
      className="inline-flex h-11 items-center justify-center rounded-md bg-slate-900 px-6 font-medium text-white shadow hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-60"
      disabled={pending}
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
};

type Props = {
  nextPath?: string;
};

export default function LoginForm({ nextPath = '/admin' }: Props) {
  const t = useTranslations();
  const [state, formAction] = useActionState(loginAction, initialState);

  return (
    <form className="space-y-4" action={formAction}>
      <input type="hidden" name="next" value={nextPath} />
      <div className="space-y-2">
        <label
          htmlFor="passcode"
          className="text-sm font-semibold uppercase tracking-wide text-slate-600"
        >
          {t('Admin passcode')}
        </label>
        <input
          id="passcode"
          name="passcode"
          type="password"
          required
          className="w-full rounded-md border border-slate-200 bg-white px-4 py-3 text-base shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
          placeholder={t('Enter passcode')}
        />
      </div>
      {state?.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      <SubmitButton idleLabel={t('Enter dashboard')} pendingLabel={t('Signing in...')} />
    </form>
  );
}
