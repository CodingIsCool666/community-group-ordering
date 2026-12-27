import { create } from 'zustand';
import { CartLine, CartSelection, CartState, buildLineId } from '../cart';

type CartActions = {
  addLine: (payload: {
    itemId: string;
    quantity: number;
    note?: string;
    selections: CartSelection[];
  }) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  removeLine: (lineId: string) => void;
  clear: () => void;
};

export const useCartStore = create<CartState & CartActions>((set) => ({
  lines: [],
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
        return {
          lines: state.lines.map((line) =>
            line.lineId === lineId
              ? { ...line, quantity: line.quantity + quantity }
              : line,
          ),
        };
      }
      return { lines: [...state.lines, { ...baseLine, lineId }] };
    }),
  updateQuantity: (lineId, quantity) =>
    set((state) => ({
      lines: state.lines
        .map((line) =>
          line.lineId === lineId ? { ...line, quantity: Math.max(1, quantity) } : line,
        )
        .filter((line) => line.quantity > 0),
    })),
  removeLine: (lineId) =>
    set((state) => ({
      lines: state.lines.filter((line) => line.lineId !== lineId),
    })),
  clear: () => set({ lines: [] }),
}));
