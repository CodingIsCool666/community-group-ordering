import Image from 'next/image';
import { useState } from 'react';
import { dishIllustration } from './dish-illustration';
import { Plus } from 'lucide-react';
import type { MenuItem } from '@/lib/menu';
import { formatCurrency } from '@/lib/utils';
import type { Translator } from './menu-helpers';

export function MenuItemCard({ item, orderingEnabled, availabilityReady, soldOut, inCart, onSelect, t }: {
  item: MenuItem;
  orderingEnabled: boolean;
  availabilityReady: boolean;
  soldOut: boolean;
  inCart: boolean;
  onSelect: () => void;
  t: Translator;
}) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const photo = item.image_url !== failedPhoto ? item.image_url : null;
  const illustration = !photo && dishIllustration(item.name);
  const disabled = !orderingEnabled || !availabilityReady || soldOut || inCart;
  const status = !orderingEnabled ? t('Ordering closed') : soldOut ? t('Sold out') :
    !availabilityReady ? t('Availability unavailable') : inCart ? t('In your cart') : null;
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-label={t('Choose {{item}}', { item: item.name })}
      aria-describedby={`${item.id}-price${status ? ` ${item.id}-status` : ''}`}
      className="menu-dish-card group relative flex w-full items-start gap-3.5 py-5 text-left disabled:cursor-not-allowed sm:items-center sm:gap-5 sm:py-6"
    >
      {(photo || illustration) && (
        <span className="relative size-[clamp(3.5rem,19vw,6.75rem)] shrink-0 overflow-hidden rounded-2xl group-disabled:opacity-65">
          {photo ? (
            <Image src={photo} alt="" fill className="object-cover" sizes="108px" onError={() => setFailedPhoto(photo)} />
          ) : (
            <span
              aria-hidden="true"
              className="block size-full bg-[url(/dish-illustrations.webp)] bg-size-[300%_300%] bg-no-repeat"
              style={{ backgroundPosition: illustration || undefined }}
            />
          )}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-2 [overflow-wrap:anywhere]">
        <span data-dish-name className="text-[1.0625rem] leading-snug font-semibold text-slate-900 sm:text-lg">{item.name}</span>
        {item.description && <span className="line-clamp-3 text-[.9375rem] leading-relaxed text-slate-600">{item.description}</span>}
        <span className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 sm:min-h-7">
          <span id={`${item.id}-price`} className="mr-11 font-semibold tabular-nums group-disabled:mr-0 sm:mr-0">{formatCurrency(item.price_cents)}</span>
          {status && <span id={`${item.id}-status`} className="rounded-full bg-slate-100 px-2.5 py-1 text-sm font-semibold text-slate-600">{status}</span>}
        </span>
      </span>
      {!disabled && (
        <span aria-hidden="true" className="menu-add-icon absolute right-0 bottom-5 grid sm:static size-11 shrink-0 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary)] group-hover:bg-[var(--primary)] group-hover:text-white">
          <Plus size={22} />
        </span>
      )}
    </button>
  );
}
