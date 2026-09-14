import { create } from 'zustand';
import {
  CartLine,
  CartSelection,
  CartState,
  buildLineId,
  createScopedCartSnapshot,
  reconcileScopedCartSnapshot,
} from '../cart';

const STORAGE_PREFIX = 'gather-scoped-cart-v1';

const canUseStorage = () => {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
};

const getStorageKey = (eventId: string | null) =>
  eventId ? `${STORAGE_PREFIX}:${encodeURIComponent(eventId)}` : null;

const readScopedLines = (eventId: string | null) => {
  const storageKey = getStorageKey(eventId);
  if (!canUseStorage() || !storageKey) return [];
  try {
    return reconcileScopedCartSnapshot(
      window.localStorage.getItem(storageKey),
      eventId,
    );
  } catch {
    return [];
  }
};

const writeScopedLines = (eventId: string | null, lines: CartLine[]) => {
  const storageKey = getStorageKey(eventId);
  if (!canUseStorage() || !eventId || !storageKey) return;
  try {
    window.localStorage.setItem(
      storageKey,
      createScopedCartSnapshot(eventId, lines),
    );
  } catch {
    // Storage can fail in private browsing or constrained webviews.
  }
};

type CartActions = {
  eventId: string | null;
  hydrated: boolean;
  scopeEvent: (eventId: string | null | undefined) => void;
  addLine: (payload: {
    itemId: string;
    quantity: number;
    note?: string;
    selections: CartSelection[];
  }) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  removeLine: (lineId: string) => void;
  replaceLines: (eventId: string, lines: CartLine[]) => void;
  clear: () => void;
};

export const useCartStore = create<CartState & CartActions>((set) => ({
  eventId: null,
  hydrated: false,
  lines: [],
  scopeEvent: (eventId) =>
    set((state) => {
      const nextEventId = eventId ?? null;
      if (state.hydrated && state.eventId === nextEventId) return state;
      return {
        eventId: nextEventId,
        hydrated: true,
        lines: readScopedLines(nextEventId),
      };
    }),
  addLine: ({ itemId, quantity, note, selections }) =>
    set((state) => {
      const baseLine: Omit<CartLine, 'lineId'> = {
        itemId,
        quantity,
        note,
        selections,
      };
      const lineId = buildLineId(baseLine);
      const existing = state.lines.find((line) => line.lineId === lineId);
      if (existing) {
        const lines = state.lines.map((line) =>
          line.lineId === lineId
            ? { ...line, quantity: line.quantity + quantity }
            : line,
        );
        writeScopedLines(state.eventId, lines);
        return {
          lines,
        };
      }
      const lines = [...state.lines, { ...baseLine, lineId }];
      writeScopedLines(state.eventId, lines);
      return { lines };
    }),
  updateQuantity: (lineId, quantity) =>
    set((state) => {
      const lines = state.lines
        .map((line) =>
          line.lineId === lineId ? { ...line, quantity: Math.max(1, quantity) } : line,
        )
        .filter((line) => line.quantity > 0);
      writeScopedLines(state.eventId, lines);
      return { lines };
    }),
  removeLine: (lineId) =>
    set((state) => {
      const lines = state.lines.filter((line) => line.lineId !== lineId);
      writeScopedLines(state.eventId, lines);
      return { lines };
    }),
  replaceLines: (eventId, lines) =>
    set(() => {
      writeScopedLines(eventId, lines);
      return {
        eventId,
        hydrated: true,
        lines,
      };
    }),
  clear: () =>
    set((state) => {
      writeScopedLines(state.eventId, []);
      return { lines: [] };
    }),
}));
