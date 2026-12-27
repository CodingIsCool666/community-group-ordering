'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ShoppingBag, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';
import type { MenuCategory, MenuItem } from '@/lib/menu';
import { cn, formatCurrency } from '@/lib/utils';
import { type CartSelection, calculateCartSubtotal, getScopedCartLines } from '@/lib/cart';
import { useCartStore } from '@/lib/state/cart-store';
import Button from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { useTranslations } from '@/components/language-provider';
import { StickyFooterPortal } from '@/components/layout/StickyFooterPortal';
import { CategoryNav } from './category-nav';
import { CartContent } from './cart-content';
import { MenuComposer } from './menu-composer';
import { MenuItemCard } from './menu-item-card';
import { type ComposerState, type Translator, useMediaQuery } from './menu-helpers';
import { type ItemAvailability, availableToAdd, useAvailability } from './use-availability';
import './menu.css';

type MenuClientProps = {
  menu: MenuCategory[];
  orderingEnabled: boolean;
  eventId?: string | null;
  initialAvailability?: ItemAvailability | null;
};

const CartBar = ({ subtotal, itemCount, visible, onOpenCart, t }: {
  subtotal: number;
  itemCount: number;
  visible: boolean;
  onOpenCart: () => void;
  t: Translator;
}) => {
  if (!itemCount) return null;
  return (
    <StickyFooterPortal>
      <div className={cn('app-footer-fixed pointer-events-none justify-center px-4 pb-4 pt-2 lg:hidden', visible ? 'flex' : 'hidden')}>
        <button
          type="button"
          onClick={onOpenCart}
          className="menu-cart-pill pointer-events-auto flex min-h-14 w-full max-w-sm items-center gap-3 rounded-full px-5 py-3.5 text-[1.0625rem] font-semibold text-white"
        >
          <ShoppingBag className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t('View cart')} · <span key={itemCount} className="menu-value-update inline-block">{itemCount}</span></span>
          <span className="ml-auto tabular-nums">{formatCurrency(subtotal)}</span>
          <ChevronUp size={19} aria-hidden="true" />
        </button>
      </div>
    </StickyFooterPortal>
  );
};

export const MenuClient = ({ menu, orderingEnabled, eventId, initialAvailability }: MenuClientProps) => {
  const [composer, setComposer] = useState<ComposerState>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 64rem)');
  const t = useTranslations();
  const addLine = useCartStore((store) => store.addLine);
  const lines = useCartStore((store) => getScopedCartLines(store, eventId));
  const scopeEvent = useCartStore((store) => store.scopeEvent);
  const { availability, ready, failed, refresh } = useAvailability(eventId, initialAvailability);
  const liveRegionRef = useRef<HTMLDivElement | null>(null);
  const itemCount = lines.reduce((count, line) => count + line.quantity, 0);
  const subtotal = useMemo(() => calculateCartSubtotal(menu, { lines }), [menu, lines]);
  const categories = useMemo(() => menu.map((category) => ({
    ...category,
    items: (category.items ?? []).filter((item) => item.active),
  })), [menu]);
  const visibleCategories = useMemo(() => categories.filter((category) => category.items.length > 0), [categories]);
  const hasItems = visibleCategories.length > 0;

  // MenuPage keys this component by event, so each new window starts with closed sheets.
  // Scope the cart before the first interaction without undoing a tap during hydration.
  useLayoutEffect(() => {
    scopeEvent(eventId);
  }, [eventId, scopeEvent]);

  useEffect(() => {
    if (isDesktop) setCartSheetOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!liveRegionRef.current) return;
    liveRegionRef.current.textContent = itemCount ? t(
      'Cart updated. {{count}} {{itemsLabel}}, subtotal {{total}}.', {
        count: itemCount,
        itemsLabel: itemCount === 1 ? t('item') : t('items'),
        total: formatCurrency(subtotal),
      },
    ) : '';
  }, [itemCount, subtotal, t]);

  const handleAddLine = ({ item, quantity, note, selections }: {
    item: MenuItem;
    quantity: number;
    note?: string;
    selections: CartSelection[];
  }) => {
    const cartState = useCartStore.getState();
    if (!orderingEnabled || !ready || !eventId || !cartState.hydrated || cartState.eventId !== eventId) return false;
    const currentLines = getScopedCartLines(cartState, eventId);
    if (quantity < 1 || quantity > availableToAdd(availability, currentLines, item.id)) {
      toast.error(availability?.[item.id] === 0 ? t('Sold out') :
        t('The available quantity for {{item}} is already in your cart.', { item: item.name }));
      return false;
    }
    addLine({ itemId: item.id, quantity, note, selections });
    return true;
  };

  const showCartBar = !isDesktop && itemCount > 0 && !cartSheetOpen && !composerOpen;
  const cartProps = {
    menu, orderingEnabled, eventId, t, availability,
    availabilityReady: ready,
    refreshAvailability: refresh,
  };

  return (
    <>
      <div aria-live="polite" aria-atomic="true" className="sr-only" ref={liveRegionRef} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,32%)] lg:gap-10">
        <div className="min-w-0 space-y-8">
          {hasItems ? (
            <>
              <CategoryNav categories={visibleCategories} />
              {orderingEnabled && !ready && (
                <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                  <p>{failed ? t('We could not check item availability. Please try again.') : t('Checking availability')}</p>
                  {failed && <Button variant="outline" size="sm" onClick={() => void refresh()}>{t('Try again')}</Button>}
                </div>
              )}
              {categories.map((category) => (
                <section
                  key={category.id}
                  id={`category-${category.id}`}
                  aria-labelledby={`category-heading-${category.id}`}
                  className="menu-section space-y-4"
                >
                  <h2 id={`category-heading-${category.id}`} className="text-[1.375rem] leading-snug font-bold text-slate-900 sm:text-2xl">{category.name}</h2>
                  {category.items.length ? (
                    <div className="divide-y divide-slate-200 rounded-3xl bg-white px-4 shadow-[var(--shadow-soft)] sm:px-5">
                      {category.items.map((item) => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          orderingEnabled={orderingEnabled}
                          availabilityReady={ready && availability?.[item.id] !== undefined}
                          soldOut={availability?.[item.id] === 0}
                          inCart={ready && availableToAdd(availability, lines, item.id) === 0}
                          onSelect={() => {
                            setComposer({ item, categoryName: category.name });
                            setComposerOpen(true);
                          }}
                          t={t}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                      {t('Items for this category are coming soon.')}
                    </div>
                  )}
                </section>
              ))}
            </>
          ) : (
            <Card className="text-center" padding="lg">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{t('Menu updates')}</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">{t('Dishes will appear here soon')}</h2>
              <p className="mt-3 text-sm text-slate-600">
                {t('We are refreshing the menu. Check back shortly or')}{' '}
                <Link href="/events" className="font-semibold text-slate-900 underline">{t('browse upcoming pickup windows')}</Link>.
              </p>
            </Card>
          )}
        </div>
        {isDesktop && (
          <aside className="relative min-w-0">
            <div className="sticky top-[calc(var(--header-height)+.5rem)]">
              <Card className="max-h-[calc(100dvh-var(--header-height)-1.5rem)] overflow-y-auto" padding="md">
                <CartContent {...cartProps} layout="drawer" />
              </Card>
            </div>
          </aside>
        )}
      </div>
      <MenuComposer
        composer={composer}
        open={composerOpen}
        maxQuantity={composer ? availableToAdd(availability, lines, composer.item.id) : 0}
        availabilityReady={ready}
        soldOut={Boolean(composer && availability?.[composer.item.id] === 0)}
        orderingEnabled={orderingEnabled}
        onClose={() => setComposerOpen(false)}
        onAdd={handleAddLine}
        isDesktop={isDesktop}
        t={t}
      />
      {!isDesktop && (
        <Dialog animate className="menu-dialog" open={cartSheetOpen} onClose={() => setCartSheetOpen(false)} title={t('Your cart')} variant="bottom">
          <CartContent {...cartProps} layout="sheet" onClose={() => setCartSheetOpen(false)} />
        </Dialog>
      )}
      <CartBar subtotal={subtotal} itemCount={itemCount} visible={showCartBar} onOpenCart={() => setCartSheetOpen(true)} t={t} />
    </>
  );
};
