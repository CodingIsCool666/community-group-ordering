import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  OrderStatusConflictError,
  buildCancelSummary,
  doesPickupCodeMatch,
  finalizeOrderCancellation,
  isCancellableStatus,
  isEventCancellable,
  loadOrderForCancel,
} from '@/lib/orders/cancel';
import { RESTAURANT_NAME } from '@/lib/config';
import { sendOrderCancellationEmail } from '@/lib/email';
import { broadcastKitchenEvent } from '@/lib/realtime';

const requestSchema = z.object({
  token: z.string().uuid(),
  pickupCode: z.preprocess(
    (value) => (typeof value === 'number' ? String(value) : value),
    z
      .string()
      .trim()
      .min(1, 'Pickup code required.')
      .max(10, 'Pickup code too long.')
      .regex(/^\d+$/, 'Pickup code must be numeric.'),
  ),
});

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_ATTEMPTS = 4;

const defaultGetClientIp = (request: Request) =>
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
  request.headers.get('forwarded') ??
  'unknown';

const defaultDeps = {
  loadOrderForCancel,
  doesPickupCodeMatch,
  isEventCancellable,
  isCancellableStatus,
  finalizeOrderCancellation,
  broadcastKitchenEvent,
  checkRateLimit,
  buildCancelSummary,
  sendOrderCancellationEmail,
  getClientIp: defaultGetClientIp,
};

type ConfirmDeps = typeof defaultDeps;
type ConfirmResult = {
  status: number;
  body: Record<string, unknown>;
  orderId?: string;
  eventId?: string;
  alreadyCancelled?: boolean;
};

export const processConfirmRequest = async (
  deps: ConfirmDeps,
  payload: z.infer<typeof requestSchema>,
): Promise<ConfirmResult> => {
  const order = await deps.loadOrderForCancel(payload.token);
  if (!order) {
    return {
      status: 400,
      body: { error: 'Order not cancellable.' },
    };
  }

  if (!deps.doesPickupCodeMatch(order, payload.pickupCode)) {
    return {
      status: 400,
      body: { error: 'Incorrect pickup code.' },
    };
  }

  if (order.status === 'CANCELLED') {
    return {
      status: 200,
      body: { ok: true, alreadyCancelled: true },
      orderId: order.id,
      eventId: order.event_id ?? undefined,
      alreadyCancelled: true,
    };
  }

  if (!deps.isEventCancellable(order.event)) {
    return {
      status: 409,
      body: { error: 'Order not cancellable.' },
    };
  }

  if (!deps.isCancellableStatus(order.status)) {
    return {
      status: 409,
      body: { error: 'Order not cancellable.' },
    };
  }

  const result = await deps.finalizeOrderCancellation(order, payload.token);
  const summary = deps.buildCancelSummary(order);

  if (result.eventId) {
    try {
      await deps.broadcastKitchenEvent(result.eventId, {
        orderId: order.id,
        status: 'CANCELLED',
      });
    } catch (error) {
      console.error('[cancel] realtime notify failed', error);
    }
  }

  if (order.customer_email) {
    const eventTitle = order.event?.name ?? RESTAURANT_NAME;
    try {
      await deps.sendOrderCancellationEmail({
        customerName: order.customer_name ?? 'Guest',
        customerEmail: order.customer_email,
        eventTitle,
        pickupWindow: summary.pickupWindow,
        pickupLocation: summary.pickupLocation,
        totalCents: summary.totalCents,
        cancelledAt: result.cancelledAt,
      });
    } catch (emailError) {
      console.error('[cancel] cancellation email failed', emailError);
    }
  }

  return {
    status: 200,
    body: { ok: true },
    orderId: order.id,
    eventId: result.eventId,
  };
};

export const createConfirmHandler =
  (deps: ConfirmDeps = defaultDeps) =>
  async (request: Request) => {
    let parsed:
      | ReturnType<typeof requestSchema.safeParse>
      | { success: false; error: unknown };
    try {
      const body = await request.json();
      parsed = requestSchema.safeParse(body);
    } catch {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }

    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }

    const ip = deps.getClientIp(request);
    const rateKey = `cancel:confirm:${ip}:${parsed.data.token}`;
    const rate = deps.checkRateLimit(rateKey, RATE_LIMIT_ATTEMPTS, RATE_LIMIT_WINDOW_MS);
    if (!rate.ok) {
      const retryAfterSeconds = Math.ceil(rate.retryAfterMs / 1000);
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.max(retryAfterSeconds, 1)) },
        },
      );
    }

    try {
      const result = await processConfirmRequest(deps, parsed.data);
      if (result.alreadyCancelled) {
        console.info('[cancel] already cancelled', {
          orderId: result.orderId,
          eventId: result.eventId,
        });
      } else if (result.orderId) {
        console.info('[cancel] confirmed', {
          orderId: result.orderId,
          eventId: result.eventId,
        });
      }

      return NextResponse.json(result.body, { status: result.status });
    } catch (error) {
      if (error instanceof OrderStatusConflictError) {
        return NextResponse.json(
          { error: 'Order not cancellable.' },
          { status: 409 },
        );
      }
      console.error('[cancel] confirm failed', error);
      return NextResponse.json(
        { error: 'Unable to cancel order.' },
        { status: 500 },
      );
    }
  };

export const POST = createConfirmHandler();
