'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CartLine } from '@/lib/cart';

export type ItemAvailability = Record<string, number | null>;

export const cartItemQuantity = (lines: CartLine[], itemId: string) =>
  lines.reduce((total, line) => total + (line.itemId === itemId ? line.quantity : 0), 0);

export const availableToAdd = (
  availability: ItemAvailability | null,
  lines: CartLine[],
  itemId: string,
) => {
  const remaining = availability?.[itemId];
  if (remaining === null) return Number.MAX_SAFE_INTEGER;
  if (remaining === undefined) return 0;
  return Math.max(0, remaining - cartItemQuantity(lines, itemId));
};

export const findUnavailableItem = (availability: ItemAvailability, lines: CartLine[]) =>
  lines.find((line) => {
    const remaining = availability[line.itemId];
    return remaining === undefined ||
      (remaining !== null && cartItemQuantity(lines, line.itemId) > remaining);
  })?.itemId;

const parseAvailability = (value: unknown): ItemAvailability => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid availability');
  const entries = Object.entries(value);
  if (!entries.every(([, count]) => count === null ||
    (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0))) {
    throw new Error('Invalid availability');
  }
  return Object.fromEntries(entries);
};

export function useAvailability(eventId?: string | null, initial?: ItemAvailability | null) {
  const [snapshot, setSnapshot] = useState({
    eventId,
    data: initial ?? null,
    failed: false,
  });
  const request = useRef<{
    eventId: string;
    controller: AbortController;
    result: Promise<ItemAvailability | null>;
  } | null>(null);

  const refresh = useCallback(async (): Promise<ItemAvailability | null> => {
    if (!eventId) return null;
    if (request.current?.eventId === eventId) return request.current.result;
    request.current?.controller.abort();
    const controller = new AbortController();
    const result = (async () => {
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(eventId)}/availability`, {
          cache: 'no-store', signal: controller.signal,
        });
        if (!response.ok) throw new Error('Availability request failed');
        const body: unknown = await response.json();
        const data = parseAvailability((body as { data?: unknown } | null)?.data);
        if (controller.signal.aborted) return null;
        setSnapshot({ eventId, data, failed: false });
        return data;
      } catch {
        if (!controller.signal.aborted) {
          setSnapshot((previous) => ({
            eventId, data: previous.eventId === eventId ? previous.data : null, failed: true,
          }));
        }
        return null;
      } finally {
        if (request.current?.controller === controller) request.current = null;
      }
    })();
    request.current = { eventId, controller, result };
    return result;
  }, [eventId]);

  useEffect(() => {
    setSnapshot({ eventId, data: initial ?? null, failed: false });
    void refresh();
    const refreshVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const timer = window.setInterval(refreshVisible, 15_000);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
      request.current?.controller.abort();
      request.current = null;
    };
  }, [eventId, initial, refresh]);

  const current = snapshot.eventId === eventId ? snapshot : null;
  return {
    availability: current?.data ?? null,
    ready: Boolean(current?.data) && !current?.failed,
    failed: current?.failed ?? false,
    refresh,
  };
}
