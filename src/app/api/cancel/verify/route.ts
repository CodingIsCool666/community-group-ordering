import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  buildCancelSummary,
  buildVerifiedOrderEditDetails,
  doesPickupCodeMatch,
  isCancellableStatus,
  isEventCancellable,
  loadOrderForCancel,
} from '@/lib/orders/cancel';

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
const RATE_LIMIT_ATTEMPTS = 6;

const defaultGetClientIp = (request: Request) =>
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
  request.headers.get('forwarded') ??
  'unknown';

const defaultDeps = {
  loadOrderForCancel,
  isCancellableStatus,
  isEventCancellable,
  doesPickupCodeMatch,
  buildCancelSummary,
  buildVerifiedOrderEditDetails,
  checkRateLimit,
  getClientIp: defaultGetClientIp,
};

type VerifyDeps = typeof defaultDeps;
type VerifyResult = {
  status: number;
  body: Record<string, unknown>;
  summary?: ReturnType<typeof buildCancelSummary>;
};

export const processVerifyRequest = async (
  deps: VerifyDeps,
  payload: z.infer<typeof requestSchema>,
): Promise<VerifyResult> => {
  const order = await deps.loadOrderForCancel(payload.token);
  if (!order) {
    return {
      status: 400,
      body: { error: 'Order not cancellable.' },
    };
  }

  if (!deps.isCancellableStatus(order.status) || !deps.isEventCancellable(order.event)) {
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

  const summary = deps.buildCancelSummary(order);
  const editDetails = deps.buildVerifiedOrderEditDetails(order);
  return {
    status: 200,
    body: { data: summary, edit: editDetails },
    summary,
  };
};

export const createVerifyHandler =
  (deps: VerifyDeps = defaultDeps) =>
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
    const rateKey = `cancel:verify:${ip}:${parsed.data.token}`;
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
      const result = await processVerifyRequest(deps, parsed.data);
      if (result.summary) {
        console.info('[cancel] verify ok', {
          orderId: result.summary.orderId,
          eventId: result.summary.eventId,
        });
      }
      return NextResponse.json(result.body, { status: result.status });
    } catch (error) {
      console.error('[cancel] verify failed', error);
      return NextResponse.json(
        { error: 'Unable to verify order.' },
        { status: 500 },
      );
    }
  };

export const POST = createVerifyHandler();
