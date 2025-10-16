import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Order confirmed',
};

type Props = {
  searchParams: Promise<{ orderId?: string; code?: string }>;
};

export default async function SuccessPage({ searchParams }: Props) {
  const params = await searchParams;
  const pickupCode = params?.code ?? '';
  const orderId = params?.orderId ?? '';
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-6 py-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-500">
        Thank you
      </p>
      <h1 className="text-3xl font-bold text-slate-900">Order confirmed</h1>
      {pickupCode ? (
        <p className="text-sm text-slate-600">
          Show pickup code{' '}
          <span className="inline-flex items-center justify-center rounded-full bg-slate-900 px-3 py-1 font-mono text-sm font-semibold tracking-widest text-white">
            {pickupCode}
          </span>{' '}
          when you arrive.
        </p>
      ) : orderId ? (
        <p className="text-sm text-slate-600">
          Your order reference is{' '}
          <span className="font-mono font-semibold">{orderId.slice(0, 8)}</span>.
        </p>
      ) : (
        <p className="text-sm text-slate-600">Your order is on the way to the kitchen.</p>
      )}
      <div className="flex flex-col gap-2">
        <Link href="/menu" className="rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white">
          Keep browsing
        </Link>
        <Link href="/events" className="text-sm font-semibold text-slate-700 underline">
          View upcoming events
        </Link>
      </div>
    </main>
  );
}
