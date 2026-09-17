import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { MinimumQuantityError } from '@/lib/minimum-quantity';
import {
  editOrder,
  editOrderSchema,
  OrderEditConflictError,
  type EditOrderInput,
} from '@/lib/orders/edit';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_ATTEMPTS = 6;

const defaultGetClientIp = (request: Request) =>
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
  request.headers.get('forwarded') ??
  'unknown';

const defaultDeps = {
  editOrder,
  checkRateLimit,
  getClientIp: defaultGetClientIp,
};

type EditDeps = typeof defaultDeps;

export const processEditRequest = async (
  deps: EditDeps,
  orderId: string,
  payload: EditOrderInput,
) => ({
  status: 200,
  body: await deps.editOrder(orderId, payload),
});

export const createEditHandler =
  (deps: EditDeps = defaultDeps) =>
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }

    const parsed = editOrderSchema.safeParse(body);
    if (!parsed.success) {
      const message =
        parsed.error.issues[0]?.message || 'Check your order details and try again.';
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const { id } = await context.params;
    const ip = deps.getClientIp(request);
    const rate = deps.checkRateLimit(
      `order:edit:${ip}:${parsed.data.token}`,
      RATE_LIMIT_ATTEMPTS,
      RATE_LIMIT_WINDOW_MS,
    );
    if (!rate.ok) {
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(Math.max(Math.ceil(rate.retryAfterMs / 1000), 1)),
          },
        },
      );
    }

    try {
      const result = await processEditRequest(deps, id, parsed.data);
      console.info('[orders] edited', { orderId: id });
      return NextResponse.json(result.body, { status: result.status });
    } catch (error) {
      if (error instanceof MinimumQuantityError) {
        return NextResponse.json(
          { error: error.message, errorKey: error.errorKey, errorParams: error.errorParams },
          { status: 400 },
        );
      }
      if (error instanceof OrderEditConflictError) {
        return NextResponse.json({ error: error.message }, { status: 409 });
      }
      const message =
        error instanceof Error ? error.message : 'Unable to edit order.';
      console.error('[orders] edit failed', error);
      return NextResponse.json({ error: message }, { status: 400 });
    }
  };

export const PUT = createEditHandler();
