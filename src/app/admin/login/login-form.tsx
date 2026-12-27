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
      className="btn btn-primary min-h-12 w-full"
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
          className="block text-sm font-semibold text-slate-700"
        >
          {t('Admin passcode')}
        </label>
        <input
          id="passcode"
          name="passcode"
          type="password"
          required
          className="input"
          autoComplete="current-password"
          aria-invalid={Boolean(state.error)}
          aria-describedby={state.error ? 'passcode-error' : undefined}
          placeholder={t('Enter passcode')}
        />
      </div>
      {state?.error && (
        <p id="passcode-error" role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      <SubmitButton idleLabel={t('Enter dashboard')} pendingLabel={t('Signing in...')} />
    </form>
  );
}
