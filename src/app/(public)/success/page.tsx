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
  const fallbackEventName =
    typeof params?.eventName === 'string' ? params.eventName : undefined;
  const fallbackPickupWindow =
    typeof params?.pickupWindow === 'string' ? params.pickupWindow : undefined;

  return (
    <main className="page-shell max-w-2xl py-8 sm:py-12">
      <SuccessDetails
        pickupCode={pickupCode}
        fallbackEventName={fallbackEventName}
        fallbackPickupWindow={fallbackPickupWindow}
      />
    </main>
  );
}
