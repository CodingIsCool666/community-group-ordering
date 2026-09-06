'use client';

import { useEffect, useState } from 'react';
import type { PublicGroupActivity } from '@/lib/group-activity';

const POLL_INTERVAL_MS = 30_000;

type GroupActivityRequestState = {
  activity: PublicGroupActivity | null;
  isLoading: boolean;
  hasRefreshError: boolean;
};

type ActivityResponse = {
  data?: unknown;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonNegativeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const parseActivity = (
  value: unknown,
  expectedEventId: string,
): PublicGroupActivity | null => {
  if (!isRecord(value)) return null;
  if (value.eventId !== expectedEventId || typeof value.eventName !== 'string') {
    return null;
  }
  if (
    !isNonNegativeNumber(value.orderCount) ||
    !isNonNegativeNumber(value.dishCount) ||
    !isNonNegativeNumber(value.sharedOrderCount) ||
    !Array.isArray(value.orders) ||
    !isRecord(value.itemCounts)
  ) {
    return null;
  }

  const orders = value.orders.flatMap((order) => {
    if (!isRecord(order) || typeof order.firstName !== 'string') return [];
    if (!Array.isArray(order.items)) return [];

    const items = order.items.flatMap((item) => {
      if (
        !isRecord(item) ||
        (item.itemId !== null && typeof item.itemId !== 'string') ||
        typeof item.name !== 'string' ||
        !isNonNegativeNumber(item.quantity)
      ) {
        return [];
      }
      return [{
        itemId: item.itemId,
        name: item.name,
        quantity: item.quantity,
      }];
    });

    if (items.length === 0) return [];
    return [{ firstName: order.firstName, items }];
  });

  const itemCounts = Object.fromEntries(
    Object.entries(value.itemCounts).flatMap(([itemId, count]) => {
      if (
        !isRecord(count) ||
        !isNonNegativeNumber(count.quantity) ||
        !isNonNegativeNumber(count.orderCount)
      ) {
        return [];
      }
      return [[itemId, {
        quantity: count.quantity,
        orderCount: count.orderCount,
      }]];
    }),
  );

  return {
    eventId: value.eventId,
    eventName: value.eventName,
    orderCount: value.orderCount,
    dishCount: value.dishCount,
    sharedOrderCount: value.sharedOrderCount,
    orders,
    itemCounts,
  };
};

export const useGroupActivityState = (
  eventId?: string | null,
  initialActivity?: PublicGroupActivity | null,
): GroupActivityRequestState => {
  const [state, setState] = useState<GroupActivityRequestState>(() => ({
    activity: initialActivity ?? null,
    isLoading: Boolean(eventId && !initialActivity),
    hasRefreshError: false,
  }));

  useEffect(() => {
    const safeInitialActivity = eventId
      ? parseActivity(initialActivity, eventId)
      : null;
    setState({
      activity: safeInitialActivity,
      isLoading: Boolean(eventId && !safeInitialActivity),
      hasRefreshError: false,
    });

    if (!eventId) return;

    let disposed = false;
    let requestInFlight = false;
    let activeController: AbortController | null = null;

    const refresh = async () => {
      if (disposed || requestInFlight || document.visibilityState === 'hidden') {
        return;
      }

      requestInFlight = true;
      activeController = new AbortController();
      setState((current) => ({
        ...current,
        isLoading: current.activity === null,
      }));

      try {
        const response = await fetch(
          `/api/events/${encodeURIComponent(eventId)}/activity`,
          {
            signal: activeController.signal,
          },
        );
        if (!response.ok) {
          throw new Error('Unable to refresh group activity.');
        }

        const payload = (await response.json()) as ActivityResponse;
        const nextActivity = parseActivity(payload.data, eventId);
        if (!nextActivity) {
          throw new Error('Invalid group activity response.');
        }

        if (!disposed) {
          setState({
            activity: nextActivity,
            isLoading: false,
            hasRefreshError: false,
          });
        }
      } catch (error) {
        if (!disposed && !(error instanceof DOMException && error.name === 'AbortError')) {
          setState((current) => ({
            ...current,
            isLoading: false,
            hasRefreshError: true,
          }));
        }
      } finally {
        requestInFlight = false;
        activeController = null;
      }
    };

    if (!safeInitialActivity) {
      void refresh();
    }
    const pollId = window.setInterval(refresh, POLL_INTERVAL_MS);

    return () => {
      disposed = true;
      window.clearInterval(pollId);
      activeController?.abort();
    };
  }, [eventId, initialActivity]);

  return state;
};

export const useGroupActivity = (
  eventId?: string | null,
  initialActivity?: PublicGroupActivity | null,
): PublicGroupActivity | null =>
  useGroupActivityState(eventId, initialActivity).activity;
