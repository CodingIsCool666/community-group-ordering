import { isCartLine, type CartLine } from '@/lib/cart';

export const ORDER_EDIT_SESSION_KEY = 'gather-order-edit-v1';

export type OrderEditSession = {
  version: 1;
  orderId: string;
  eventId: string;
  token: string;
  pickupCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  shareWithGroup: boolean;
  lines: CartLine[];
  startedAt: number;
};

export const isOrderEditSession = (
  value: unknown,
): value is OrderEditSession => {
  if (!value || typeof value !== 'object') return false;
  const session = value as Partial<OrderEditSession>;
  return (
    session.version === 1 &&
    typeof session.orderId === 'string' &&
    typeof session.eventId === 'string' &&
    typeof session.token === 'string' &&
    typeof session.pickupCode === 'string' &&
    typeof session.customerName === 'string' &&
    typeof session.customerEmail === 'string' &&
    typeof session.customerPhone === 'string' &&
    typeof session.notes === 'string' &&
    typeof session.shareWithGroup === 'boolean' &&
    Array.isArray(session.lines) &&
    session.lines.every(isCartLine) &&
    typeof session.startedAt === 'number'
  );
};

export const readOrderEditSession = (): OrderEditSession | null => {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.sessionStorage.getItem(ORDER_EDIT_SESSION_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as unknown;
    return isOrderEditSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
};
