import { NextResponse } from 'next/server';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { RESTAURANT_TZ } from '@/lib/config';
import { formatPhoneNumber, normalizePhoneNumber } from '@/lib/phone';

const getCurrentMonthRange = () => {
  const now = new Date();
  const year = Number(formatInTimeZone(now, RESTAURANT_TZ, 'yyyy'));
  const month = Number(formatInTimeZone(now, RESTAURANT_TZ, 'MM'));
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const monthStartLocal = `${year}-${String(month).padStart(2, '0')}-01T00:00:00`;
  const nextMonthStartLocal = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00`;

  return {
    monthStartIso: fromZonedTime(monthStartLocal, RESTAURANT_TZ).toISOString(),
    nextMonthStartIso: fromZonedTime(nextMonthStartLocal, RESTAURANT_TZ).toISOString(),
  };
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = typeof body?.phone === 'string' ? body.phone : '';
    const digits = normalizePhoneNumber(phone);
    if (digits.length !== 10) {
      return NextResponse.json(
        { error: 'Enter a 10-digit phone number.' },
        { status: 400 },
      );
    }

    const formatted = formatPhoneNumber(digits);
    const { monthStartIso, nextMonthStartIso } = getCurrentMonthRange();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabase = getSupabaseServiceClient() as any;
    const { data, error } = await supabase
      .from('orders')
      .select(
        `
        id,
        created_at,
        pickup_code,
        total_cents,
        customer_phone,
        customer_name,
        order_items (
          id,
          qty,
          unit_price_cents,
          item_name_snapshot,
          order_item_options (
            id,
            label_snapshot
          )
        ),
        event:order_events!inner (
          name,
          pickup_start,
          pickup_end,
          pickup_location,
          status
        )
      `,
      )
      .or(`customer_phone.eq.${formatted},customer_phone.eq.${digits}`)
      .gte('created_at', monthStartIso)
      .lt('created_at', nextMonthStartIso)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      throw error;
    }

    return NextResponse.json({ orders: data ?? [] });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to find orders.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
