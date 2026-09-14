import { Metadata } from 'next';
import SuccessDetails from '@/components/success/success-details';

export const metadata: Metadata = {
  title: 'Order confirmed',
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SuccessPage({ searchParams }: Props) {
  const params = await searchParams;
  const pickupCode =
    typeof params?.code === 'string' ? params.code.trim() : undefined;
  const orderId =
    typeof params?.orderId === 'string' ? params.orderId.trim() : undefined;
  const fallbackEventName =
    typeof params?.eventName === 'string' ? params.eventName : undefined;
  const fallbackPickupWindow =
    typeof params?.pickupWindow === 'string' ? params.pickupWindow : undefined;
  const fallbackPickupStart =
    typeof params?.pickupStart === 'string' ? params.pickupStart : undefined;
  const fallbackPickupEnd =
    typeof params?.pickupEnd === 'string' ? params.pickupEnd : undefined;
  const updated = params?.updated === '1';

  return (
    <main className="container mx-auto w-full max-w-screen-md px-4 pb-24 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
      <SuccessDetails
        pickupCode={pickupCode}
        orderId={orderId}
        fallbackEventName={fallbackEventName}
        fallbackPickupWindow={fallbackPickupWindow}
        fallbackPickupStart={fallbackPickupStart}
        fallbackPickupEnd={fallbackPickupEnd}
        updated={updated}
      />
    </main>
  );
}
