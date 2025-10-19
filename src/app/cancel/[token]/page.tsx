import Link from 'next/link';
import {
  isCancellableStatus,
  isEventCancellable,
  loadOrderForCancel,
} from '@/lib/orders/cancel';
import { CancelClient } from './cancel-client';

type PageProps = {
  params: Promise<{ token: string }>;
};

const CancelMessage = ({
  title,
  description,
}: {
  title: string;
  description: string;
}) => (
  <main className="container mx-auto w-full max-w-screen-sm px-4 pb-24 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
    <section className="card space-y-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        Cancel order
      </p>
      <h1 className="text-3xl font-semibold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-600">{description}</p>
      <div className="pt-2">
        <Link
          href="/"
          className="btn btn-ghost inline-flex w-full justify-center rounded-full border-slate-300 text-slate-700 hover:bg-slate-50"
        >
          Back to home
        </Link>
      </div>
    </section>
  </main>
);

export default async function CancelPage({ params }: PageProps) {
  const { token } = await params;
  if (!token) {
    return (
      <CancelMessage
        title="Link expired"
        description="We could not verify this cancellation link. Please use the latest email."
      />
    );
  }

  try {
    const order = await loadOrderForCancel(token);
    if (!order) {
      return (
        <CancelMessage
          title="Order not found"
          description="This cancellation link may have expired or the order was already removed."
        />
      );
    }

    if (order.status === 'CANCELLED') {
      return (
        <CancelMessage
          title="Already cancelled"
          description="This order has already been cancelled. If you still need assistance, contact the kitchen team."
        />
      );
    }

    if (!isCancellableStatus(order.status) || !isEventCancellable(order.event)) {
      return (
        <CancelMessage
          title="Order can no longer be cancelled"
          description="Your order is being prepared or ready for pickup. Reach out to the kitchen directly if you need help."
        />
      );
    }

    return (
      <main className="container mx-auto w-full max-w-screen-sm px-4 pb-24 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
        <CancelClient token={token} />
      </main>
    );
  } catch (error) {
    console.error('[cancel] page load failed', error);
    return (
      <CancelMessage
        title="Something went wrong"
        description="We are unable to load your order right now. Please try again in a moment."
      />
    );
  }
}
